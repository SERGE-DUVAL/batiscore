"""
Étape 2 — Préparation des données (CRISP-DM : préparation).

- Climat : indicateurs annuels par modèle (jours > 35 °C, nuits > 20 °C, jours de gel, jours ≥ 30 °C,
  plus longue vague de chaleur, cumul de pluie de l'été).
- BDNB : doublons, valeurs manquantes (imputation par la médiane du même type de bâtiment),
  valeurs aberrantes (méthode IQR, valeurs écrêtées), variables catégorielles simplifiées.
- DVF : ventes d'appartements nettoyées (une seule vente d'appartement par mutation, bornes, IQR),
  prix au m², distance à l'adresse, jointure spatiale avec la classe DPE de la BDNB.
- CatNat : arrêtés de catastrophe naturelle mis à plat (type, années, décennie).

Sorties dans datamining/raw/prep/ (régénérées à chaque lancement).
"""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from commun import ADRESSES, ANNEES_DVF, MODELES_CMIP6, PREP, RAW, distance_m, ecrire_json, journal, lire_json

DPE_ORDRE = {"A": 1, "B": 2, "C": 3, "D": 4, "E": 5, "F": 6, "G": 7}
ARGILE_ORDRE = {"fort": 3, "moyen": 2, "faible": 1, "nul": 0}


# ---------------------------------------------------------------------------
# Climat
# ---------------------------------------------------------------------------

def plus_longue_serie(masque: np.ndarray) -> int:
    meilleur = courant = 0
    for v in masque:
        courant = courant + 1 if v else 0
        meilleur = max(meilleur, courant)
    return meilleur


def indicateurs_annuels(temps: list[str], tmax: list, tmin: list, pluie: list | None) -> pd.DataFrame:
    df = pd.DataFrame(
        {
            "date": pd.to_datetime(temps),
            "tmax": pd.to_numeric(pd.Series(tmax), errors="coerce"),
            "tmin": pd.to_numeric(pd.Series(tmin), errors="coerce"),
            "pluie": pd.to_numeric(pd.Series(pluie), errors="coerce") if pluie is not None else np.nan,
        }
    )
    df["annee"] = df["date"].dt.year
    df["mois"] = df["date"].dt.month
    lignes = []
    for annee, g in df.groupby("annee"):
        g = g.dropna(subset=["tmax", "tmin"])
        if len(g) < 300:
            continue
        ete = g[g["mois"].isin([6, 7, 8])]
        lignes.append(
            {
                "annee": int(annee),
                "j35": int((g["tmax"] > 35).sum()),
                "n20": int((g["tmin"] > 20).sum()),
                "gel": int((g["tmin"] < 0).sum()),
                "j30": int((g["tmax"] >= 30).sum()),
                "vague": plus_longue_serie((g["tmax"] >= 30).to_numpy()),
                "tmax_record": round(float(g["tmax"].max()), 1),
                "pluie_ete": round(float(ete["pluie"].sum()), 1) if ete["pluie"].notna().any() else np.nan,
            }
        )
    return pd.DataFrame(lignes)


def preparer_climat(a: dict[str, Any]) -> pd.DataFrame | None:
    morceaux = []
    era5 = lire_json(RAW / "climat" / f"{a['id']}_era5.json")
    if era5 and "daily" in era5:
        d = era5["daily"]
        df = indicateurs_annuels(d["time"], d["temperature_2m_max"], d["temperature_2m_min"], d.get("precipitation_sum"))
        df["source"] = "ERA5"
        morceaux.append(df)
    for fichier in (f"{a['id']}_cmip6_hist.json", f"{a['id']}_cmip6.json"):
        cmip = lire_json(RAW / "climat" / fichier)
        if not (cmip and "daily" in cmip):
            continue
        d = cmip["daily"]
        for m in MODELES_CMIP6:
            k_max, k_min, k_pluie = f"temperature_2m_max_{m}", f"temperature_2m_min_{m}", f"precipitation_sum_{m}"
            if k_max not in d:
                continue
            df = indicateurs_annuels(d["time"], d[k_max], d[k_min], d.get(k_pluie))
            df["source"] = m
            morceaux.append(df)
    if not morceaux:
        journal(f"  ⚠ climat indisponible pour {a['nom']}")
        return None
    tout = pd.concat(morceaux, ignore_index=True)
    tout.to_csv(PREP / f"climat_{a['id']}.csv", index=False, encoding="utf-8")
    n_modeles = tout.loc[tout["source"] != "ERA5", "source"].nunique()
    journal(f"  Climat {a['nom']} : {len(tout)} années-modèles ({n_modeles} modèles CMIP6 + ERA5)")
    return tout


# ---------------------------------------------------------------------------
# Géorisques : CatNat et risques
# ---------------------------------------------------------------------------

def niveau_argile(rga: dict | None) -> str | None:
    if not isinstance(rga, dict):
        return None
    code = str(rga.get("codeExposition", ""))
    return {"3": "fort", "2": "moyen", "1": "faible", "0": "nul"}.get(code)


def preparer_georisques(a: dict[str, Any]) -> dict[str, Any]:
    g = RAW / "georisques" / a["id"]
    lignes = []
    for p in sorted(g.glob("catnat_p*.json")):
        d = lire_json(p, {})
        for x in (d.get("data") or []) if isinstance(d, dict) else []:
            lignes.append(x)
    catnat = pd.DataFrame(lignes)
    if not catnat.empty:
        catnat = catnat.drop_duplicates(subset=["code_national_catnat"])
        for col in ["date_debut_evt", "date_fin_evt", "date_publication_arrete", "date_publication_jo"]:
            catnat[col] = pd.to_datetime(catnat[col], format="%d/%m/%Y", errors="coerce")
        catnat["type"] = catnat["libelle_risque_jo"].fillna("Autre")
        catnat["secheresse"] = catnat["type"].str.contains("Sécheresse|secheresse|Sècheresse", case=False, regex=True)
        catnat["annee_debut"] = catnat["date_debut_evt"].dt.year
        catnat["annee_fin"] = catnat["date_fin_evt"].dt.year
        catnat["decennie"] = (catnat["annee_debut"] // 10 * 10).astype("Int64")
        catnat = catnat.sort_values("date_debut_evt")
        catnat.to_csv(PREP / f"catnat_{a['id']}.csv", index=False, encoding="utf-8")
    rga = lire_json(g / "rga.json")
    radon = lire_json(g / "radon.json", {})
    sism = lire_json(g / "sismicite.json", {})
    mvt = lire_json(g / "mvt_1km.json", {})
    cav = lire_json(g / "cavites_1km.json", {})
    risques = lire_json(g / "risques.json", {})
    detail = []
    try:
        detail = [r["libelle_risque_long"] for r in risques["data"][0]["risques_detail"]]
    except Exception:
        pass
    resume = {
        "argile": niveau_argile(rga),
        "argile_libelle": rga.get("exposition") if isinstance(rga, dict) else None,
        "radon_classe": (radon.get("data") or [{}])[0].get("classe_potentiel") if isinstance(radon, dict) and radon.get("data") else None,
        "sismicite": (sism.get("data") or [{}])[0].get("zone_sismicite") if isinstance(sism, dict) and sism.get("data") else None,
        "mvt_1km": int(mvt.get("results") or 0) if isinstance(mvt, dict) else None,
        "mvt_types": sorted({x.get("type") for x in (mvt.get("data") or []) if isinstance(x, dict) and x.get("type")}) if isinstance(mvt, dict) else [],
        "cavites_1km": int(cav.get("results") or 0) if isinstance(cav, dict) else None,
        "risques_commune": detail,
        "catnat_total": int(len(catnat)),
        "catnat_secheresse": int(catnat["secheresse"].sum()) if not catnat.empty else 0,
    }
    journal(
        f"  Géorisques {a['nom']} : argiles {resume['argile'] or '?'}, {resume['catnat_total']} arrêtés CatNat "
        f"dont {resume['catnat_secheresse']} sécheresse"
    )
    return resume


# ---------------------------------------------------------------------------
# BDNB
# ---------------------------------------------------------------------------

def simplifier_materiau(texte: Any) -> str:
    t = str(texte or "").upper()
    if "BETON" in t or "BÉTON" in t:
        return "béton"
    if "BRIQUE" in t:
        return "brique"
    if "PIERRE" in t or "MEULIERE" in t or "MEULIÈRE" in t:
        return "pierre / meulière"
    if "BOIS" in t:
        return "bois"
    return "autre / inconnu"


def simplifier_toit(texte: Any) -> str:
    t = str(texte or "").upper()
    if "TERRASSE" in t or "BETON" in t or "BÉTON" in t:
        return "toit-terrasse"
    if "TUILE" in t:
        return "tuiles"
    if "ZINC" in t or "ARDOISE" in t or "METAL" in t:
        return "zinc / ardoise"
    return "autre / inconnu"


def periode(annee: float) -> str:
    if pd.isna(annee):
        return "inconnue"
    if annee < 1949:
        return "avant 1949"
    if annee < 1975:
        return "1949-1974"
    if annee < 2001:
        return "1975-2000"
    return "après 2000"


def ecreter_iqr(serie: pd.Series) -> tuple[pd.Series, int]:
    q1, q3 = serie.quantile(0.25), serie.quantile(0.75)
    iqr = q3 - q1
    bas, haut = q1 - 1.5 * iqr, q3 + 1.5 * iqr
    n = int(((serie < bas) | (serie > haut)).sum())
    return serie.clip(lower=bas, upper=haut), n


def preparer_bdnb(a: dict[str, Any]) -> dict[str, Any] | None:
    dossier = RAW / "bdnb" / a["insee"]
    pages = sorted(dossier.glob("p*.json"))
    lignes = []
    for p in pages:
        d = lire_json(p, [])
        if isinstance(d, list):
            lignes.extend(d)
    if not lignes:
        journal(f"  ⚠ BDNB indisponible pour {a['commune']}")
        return None
    df = pd.DataFrame(lignes)
    n_brut = len(df)
    df = df.drop_duplicates(subset=["batiment_groupe_id"])
    n_doublons = n_brut - len(df)
    for col in ["annee_construction", "hauteur_mean", "nb_niveau", "nb_log", "surface_emprise_sol", "longitude", "latitude"]:
        df[col] = pd.to_numeric(df.get(col), errors="coerce")
    df = df.dropna(subset=["longitude", "latitude"])
    manquants_avant = {c: int(df[c].isna().sum()) for c in ["annee_construction", "hauteur_mean", "nb_niveau", "nb_log", "classe_bilan_dpe", "alea_argile"]}

    df["materiau"] = df["mat_mur_txt"].map(simplifier_materiau)
    df["toit"] = df["mat_toit_txt"].map(simplifier_toit)
    # Imputation : médiane du même type de bâtiment (matériau des murs), sinon médiane générale
    df["annee_imputee"] = df["annee_construction"].isna()
    df["annee_construction"] = df["annee_construction"].fillna(df.groupby("materiau")["annee_construction"].transform("median"))
    df["annee_construction"] = df["annee_construction"].fillna(df["annee_construction"].median())
    df["periode"] = df["annee_construction"].map(periode)
    # Hauteur et niveaux : l'un se déduit de l'autre (3 m par niveau), sinon médiane de la même période
    df["hauteur_imputee"] = df["hauteur_mean"].isna()
    df.loc[df["hauteur_mean"].isna() & df["nb_niveau"].notna(), "hauteur_mean"] = df["nb_niveau"] * 3
    df["hauteur_mean"] = df["hauteur_mean"].fillna(df.groupby("periode")["hauteur_mean"].transform("median"))
    df.loc[df["nb_niveau"].isna(), "nb_niveau"] = np.maximum(1, np.round(df["hauteur_mean"] / 3))
    df["nb_log_impute"] = df["nb_log"].isna()
    df["nb_log"] = df["nb_log"].fillna(df.groupby("periode")["nb_log"].transform("median")).fillna(df["nb_log"].median())
    df["surface_emprise_sol"] = df["surface_emprise_sol"].fillna(df.groupby("periode")["surface_emprise_sol"].transform("median"))
    # DPE : ordinal 1 (A) à 7 (G), imputé par la médiane de la même période
    df["dpe_reel"] = df["classe_bilan_dpe"].isin(list(DPE_ORDRE))
    df["dpe_num"] = df["classe_bilan_dpe"].map(DPE_ORDRE)
    df["dpe_num"] = df["dpe_num"].fillna(df.groupby("periode")["dpe_num"].transform("median")).fillna(df["dpe_num"].median()).fillna(5)
    df["dpe_num"] = df["dpe_num"].round().clip(1, 7)
    # Argiles : ordinal 0 (nul) à 3 (fort), imputé par la médiane de la commune
    def code_argile(valeur: Any) -> float:
        t = str(valeur).lower() if isinstance(valeur, str) else ""
        if not t:
            return np.nan
        return 3 if "fort" in t else 2 if "moyen" in t else 1 if "faible" in t else (0 if ("nul" in t or "pas" in t) else np.nan)

    df["argile_num"] = df["alea_argile"].map(code_argile).astype(float)
    df["argile_num"] = df["argile_num"].fillna(df["argile_num"].median()).fillna(1)
    # Valeurs aberrantes (IQR) : écrêtées pour ne pas déformer le clustering
    aberrantes = {}
    for col in ["hauteur_mean", "nb_log", "surface_emprise_sol"]:
        df[f"{col}_ecrete"], aberrantes[col] = ecreter_iqr(df[col])
    df["dist_m"] = distance_m(a["lat"], a["lon"], df["latitude"], df["longitude"])
    df["dans_1km"] = df["dist_m"] <= 1000
    df.to_csv(PREP / f"bdnb_{a['insee']}.csv", index=False, encoding="utf-8")
    stats = {
        "lignes_brutes": n_brut,
        "doublons": n_doublons,
        "lignes": int(len(df)),
        "dans_1km": int(df["dans_1km"].sum()),
        "manquants": manquants_avant,
        "taux_dpe_reel": round(float(df["dpe_reel"].mean()), 3),
        "aberrantes_iqr": aberrantes,
    }
    journal(
        f"  BDNB {a['commune']} : {stats['lignes']} bâtiments ({n_doublons} doublons retirés, "
        f"DPE renseigné pour {stats['taux_dpe_reel'] * 100:.0f} %, {stats['dans_1km']} à moins de 1 km)"
    )
    return stats


# ---------------------------------------------------------------------------
# DVF
# ---------------------------------------------------------------------------

def preparer_dvf(a: dict[str, Any]) -> dict[str, Any] | None:
    morceaux = []
    for annee in ANNEES_DVF:
        p = RAW / "dvf" / f"{a['insee']}_{annee}.csv"
        if p.exists() and p.stat().st_size > 0:
            try:
                morceaux.append(pd.read_csv(p, dtype={"code_commune": str, "id_parcelle": str, "code_departement": str}, low_memory=False))
            except Exception as e:
                journal(f"  ⚠ DVF {p.name} illisible : {e}")
    if not morceaux:
        journal(f"  ⚠ DVF indisponible pour {a['commune']}")
        return None
    df = pd.concat(morceaux, ignore_index=True)
    n_lignes = len(df)
    df = df[df["nature_mutation"] == "Vente"]
    types = df.groupby("id_mutation")["type_local"].agg(lambda s: list(s.dropna()))
    une_seule = types[types.map(lambda t: t.count("Appartement") == 1 and all(x in ("Appartement", "Dépendance") for x in t))]
    appart = df[df["id_mutation"].isin(une_seule.index) & (df["type_local"] == "Appartement")].copy()
    appart = appart.drop_duplicates(subset=["id_mutation"])
    appart["surface"] = pd.to_numeric(appart["surface_reelle_bati"], errors="coerce")
    appart["valeur_fonciere"] = pd.to_numeric(appart["valeur_fonciere"], errors="coerce")
    appart = appart[(appart["surface"] >= 9) & (appart["valeur_fonciere"] >= 15000)]
    appart["prix_m2"] = appart["valeur_fonciere"] / appart["surface"]
    appart = appart[(appart["prix_m2"] >= 1000) & (appart["prix_m2"] <= 25000)]
    appart["date_mutation"] = pd.to_datetime(appart["date_mutation"], errors="coerce")
    appart["annee"] = appart["date_mutation"].dt.year
    # Valeurs aberrantes : IQR par année
    gardes = []
    n_aberrantes = 0
    for _, g in appart.groupby("annee"):
        q1, q3 = g["prix_m2"].quantile(0.25), g["prix_m2"].quantile(0.75)
        iqr = q3 - q1
        ok = g["prix_m2"].between(q1 - 1.5 * iqr, q3 + 1.5 * iqr)
        n_aberrantes += int((~ok).sum())
        gardes.append(g[ok])
    appart = pd.concat(gardes, ignore_index=True) if gardes else appart
    appart["longitude"] = pd.to_numeric(appart["longitude"], errors="coerce")
    appart["latitude"] = pd.to_numeric(appart["latitude"], errors="coerce")
    appart["dist_m"] = distance_m(a["lat"], a["lon"], appart["latitude"], appart["longitude"])
    appart["dans_1km"] = appart["dist_m"] <= 1000

    # Jointure spatiale avec la BDNB : bâtiment collectif le plus proche (≤ 35 m) ayant un vrai DPE
    appart["dpe"] = None
    bdnb_csv = PREP / f"bdnb_{a['insee']}.csv"
    n_joint = 0
    if bdnb_csv.exists():
        from scipy.spatial import cKDTree

        b = pd.read_csv(bdnb_csv)
        b = b[b["dpe_reel"] == True]  # noqa: E712
        ok = appart["latitude"].notna() & appart["longitude"].notna()
        if len(b) and ok.any():
            lat0 = np.radians(a["lat"])
            def xy(lat, lon):
                return np.column_stack([np.asarray(lon) * 111_320 * np.cos(lat0), np.asarray(lat) * 110_540])
            arbre = cKDTree(xy(b["latitude"], b["longitude"]))
            dist, idx = arbre.query(xy(appart.loc[ok, "latitude"], appart.loc[ok, "longitude"]), k=1)
            classes = b["classe_bilan_dpe"].to_numpy()[idx]
            classes = np.where(dist <= 35, classes, None)
            appart.loc[ok, "dpe"] = classes
            n_joint = int(pd.Series(classes).notna().sum())
    colonnes = ["id_mutation", "date_mutation", "annee", "valeur_fonciere", "surface", "nombre_pieces_principales",
                "prix_m2", "longitude", "latitude", "id_parcelle", "dist_m", "dans_1km", "dpe"]
    appart[colonnes].to_csv(PREP / f"dvf_{a['insee']}.csv", index=False, encoding="utf-8")
    stats = {
        "lignes_brutes": int(n_lignes),
        "ventes_appartements": int(len(appart)),
        "aberrantes_iqr": n_aberrantes,
        "dans_1km": int(appart["dans_1km"].sum()),
        "jointes_dpe": n_joint,
        "annees": sorted(int(x) for x in appart["annee"].dropna().unique()),
    }
    journal(
        f"  DVF {a['commune']} : {stats['ventes_appartements']} ventes d'appartements retenues "
        f"({n_aberrantes} aberrantes retirées, {n_joint} reliées à un DPE)"
    )
    return stats


def main() -> None:
    journal("=== 2/4 Préparation des données ===")
    resume: dict[str, Any] = {}
    for a in ADRESSES:
        journal(f"■ {a['adresse']}")
        clim = preparer_climat(a)
        resume[a["id"]] = {
            "climat_annees": int(len(clim)) if clim is not None else 0,
            "georisques": preparer_georisques(a),
            "bdnb": preparer_bdnb(a),
            "dvf": preparer_dvf(a),
        }
    ecrire_json(PREP / "_preparation.json", resume)
    journal("Préparation terminée.")


if __name__ == "__main__":
    main()
