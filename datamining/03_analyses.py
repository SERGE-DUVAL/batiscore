"""
Étape 3 — Analyses et modèles (CRISP-DM : modélisation et évaluation), puis déploiement vers l'application.

1. Tendance climatique 1990-2050 : régression linéaire, pente par décennie, bande d'incertitude entre modèles.
2. Clustering des immeubles (K-means, k entre 3 et 6 choisi par la méthode du coude et le score de silhouette),
   profils nommés, immeubles « jumeaux » de l'immeuble de démonstration (5 plus proches voisins).
3. Classement de vulnérabilité : score BatiScore appliqué à tous les immeubles de la commune.
4. Sécheresse et sinistres : frise des arrêtés CatNat et lien avec les étés secs (corrélation).
5. Valeur verte locale : prix au m² par classe DPE (DVF + BDNB), sinon chiffre national cité.

Sorties : public/data/<adresse>.json (cache de l'application + résultats), docs/figures/*.png.
"""
from __future__ import annotations

import math
from typing import Any

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from scipy import stats  # noqa: E402
from sklearn.cluster import KMeans  # noqa: E402
from sklearn.decomposition import PCA  # noqa: E402
from sklearn.metrics import silhouette_score  # noqa: E402
from sklearn.neighbors import NearestNeighbors  # noqa: E402
from sklearn.preprocessing import StandardScaler  # noqa: E402

from commun import (  # noqa: E402
    ADRESSES,
    FENETRES,
    FIGURES,
    MODELES_CMIP6,
    PREP,
    PUBLIC_DATA,
    RAW,
    REFERENCE,
    aujourd_hui,
    date_extraction,
    distance_m,
    ecrire_json,
    journal,
    lire_json,
    maintenant_iso,
)
from score_batiscore import ISOLATION_PAR_DPE, lettre, score, score_batiment_bdnb  # noqa: E402

# Style des graphiques : sobre, lisible, titres en français
plt.rcParams.update(
    {
        "figure.dpi": 110,
        "savefig.dpi": 160,
        "font.size": 10,
        "axes.titlesize": 12,
        "axes.titleweight": "bold",
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "grid.alpha": 0.25,
        "legend.frameon": False,
    }
)
TEAL, ORANGE, BLEU, ROUGE, GRIS = "#0d9488", "#EE8100", "#3b94f2", "#E63E11", "#64748b"
COULEURS_LETTRES = {"A": "#038141", "B": "#85BB2F", "C": "#FECB02", "D": "#EE8100", "E": "#E63E11"}
PALETTE_CLUSTERS = ["#0d9488", "#EE8100", "#6366f1", "#e11d48", "#a16207", "#0891b2"]
DPE_LETTRES = {1: "A", 2: "B", 3: "C", 4: "D", 5: "E", 6: "F", 7: "G"}


def r1(x: Any, n: int = 1) -> Any:
    if x is None:
        return None
    try:
        if isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
            return None
        return round(float(x), n)
    except Exception:
        return None


def fr(x: float, n: int = 1) -> str:
    """Nombre au format français (virgule décimale, espace fine pour les milliers)."""
    texte = f"{x:,.{n}f}".replace(",", " ").replace(".", ",")
    return texte


# ---------------------------------------------------------------------------
# 1. Climat : indicateurs et tendance
# ---------------------------------------------------------------------------

def analyser_climat(a: dict[str, Any]) -> dict[str, Any] | None:
    p = PREP / f"climat_{a['id']}.csv"
    if not p.exists():
        return None
    df = pd.read_csv(p)
    era5 = df[df["source"] == "ERA5"].set_index("annee")
    modeles = df[df["source"] != "ERA5"]
    if modeles.empty:
        return None
    res: dict[str, Any] = {"modeles": sorted(modeles["source"].unique().tolist()), "indicateurs": {}}
    # Valeurs par échéance (moyenne de la fenêtre pour chaque modèle, puis médiane / min / max entre modèles)
    fenetres = {}
    for nom, (y0, y1) in FENETRES.items():
        sous = modeles[(modeles["annee"] >= y0) & (modeles["annee"] <= y1)]
        par_modele = sous.groupby("source")[["j35", "n20", "gel", "j30", "vague"]].mean()
        fenetres[nom] = {
            ind: {"med": r1(par_modele[ind].median()), "min": r1(par_modele[ind].min()), "max": r1(par_modele[ind].max())}
            for ind in ["j35", "n20", "gel", "j30", "vague"]
        }
        fenetres[nom]["periode"] = f"{y0}-{y1}"
    res["fenetres"] = fenetres
    ref = era5.loc[REFERENCE[0]:REFERENCE[1]] if not era5.empty else pd.DataFrame()
    res["reference_era5"] = {
        "periode": f"{REFERENCE[0]}-{REFERENCE[1]}",
        **({ind: r1(ref[ind].mean(), 2) for ind in ["j35", "n20", "gel", "j30", "vague"]} if not ref.empty else {}),
    }
    recents = era5.loc[2016:2025] if not era5.empty else pd.DataFrame()
    res["recent_era5"] = {"periode": "2016-2025", **({ind: r1(recents[ind].mean(), 2) for ind in ["j35", "n20", "gel"]} if not recents.empty else {})}
    if not era5.empty:
        res["annees_marquantes"] = {
            str(y): {"j35": int(era5.loc[y, "j35"]), "n20": int(era5.loc[y, "n20"]), "tmax": r1(era5.loc[y, "tmax_record"])}
            for y in [2003, 2019, 2020, 2022, 2025]
            if y in era5.index
        }
    # Séries annuelles : observé (ERA5, 1990-2025) puis projeté (médiane, min, max des modèles CMIP6, 2016-2050)
    for ind in ["j35", "n20", "gel"]:
        pivot = modeles.pivot_table(index="annee", columns="source", values=ind)
        med, lo, hi = pivot.median(axis=1), pivot.min(axis=1), pivot.max(axis=1)
        lisse = lambda s: s.rolling(11, center=True, min_periods=5).mean()  # noqa: E731
        med_l, lo_l, hi_l = lisse(med), lisse(lo), lisse(hi)
        annees_proj = pivot.index.to_numpy()
        pente, origine, r, pval, _ = stats.linregress(annees_proj, med.to_numpy())
        pentes_modeles = [stats.linregress(annees_proj, pivot[m].to_numpy()).slope * 10 for m in pivot.columns]
        obs_droite = None
        if not era5.empty:
            obs = era5[ind].dropna()
            if len(obs) > 10:
                ro = stats.linregress(obs.index.to_numpy(), obs.to_numpy())
                obs_droite = {"a": float(ro.slope), "b": float(ro.intercept), "debut": int(obs.index.min()), "fin": int(obs.index.max()),
                              "r2": r1(ro.rvalue ** 2, 3), "p_valeur": float(f"{ro.pvalue:.2g}")}
        toutes = sorted(set(annees_proj.tolist()) | set(era5.index.tolist() if not era5.empty else []))
        res["indicateurs"][ind] = {
            "pente_decennie": r1(pente * 10, 2),
            "pente_decennie_min": r1(min(pentes_modeles), 2),
            "pente_decennie_max": r1(max(pentes_modeles), 2),
            "pente_observee_decennie": r1(obs_droite["a"] * 10, 2) if obs_droite else None,
            "periode_projection": f"{int(annees_proj.min())}-{int(annees_proj.max())}",
            "periode_observation": f"{obs_droite['debut']}-{obs_droite['fin']}" if obs_droite else None,
            "r2": r1(r * r, 3),
            "p_valeur": float(f"{pval:.2g}"),
            "droite": {"a": float(pente), "b": float(origine), "debut": int(annees_proj.min()), "fin": int(annees_proj.max())},
            "droite_obs": obs_droite,
            "serie": [
                {
                    "annee": int(y),
                    "obs": (int(era5.loc[y, ind]) if (not era5.empty and y in era5.index) else None),
                    "med": r1(med.get(y)),
                    "min": r1(lo.get(y)),
                    "max": r1(hi.get(y)),
                    "med_l": r1(med_l.get(y)),
                    "min_l": r1(lo_l.get(y)),
                    "max_l": r1(hi_l.get(y)),
                }
                for y in toutes
            ],
        }
    return res


def figure_tendance(a: dict[str, Any], clim: dict[str, Any], indicateurs: list[str], nom_fichier: str, titre: str) -> str:
    libelles = {"j35": "Jours > 35 °C par an", "n20": "Nuits > 20 °C par an", "gel": "Jours de gel par an"}
    couleurs = {"j35": ORANGE, "n20": ROUGE, "gel": BLEU}
    fig, axes = plt.subplots(1, len(indicateurs), figsize=(5.6 * len(indicateurs), 3.9), squeeze=False)
    for ax, ind in zip(axes[0], indicateurs):
        s = pd.DataFrame(clim["indicateurs"][ind]["serie"])
        c = couleurs[ind]
        sp = s.dropna(subset=["med_l"])
        ax.fill_between(sp["annee"], sp["min_l"], sp["max_l"], color=c, alpha=0.16, lw=0, label="Écart entre modèles (min–max, lissé 11 ans)")
        ax.plot(sp["annee"], sp["med_l"], color=c, lw=2.2, label="Médiane des 7 modèles CMIP6 (lissée)")
        obs = s.dropna(subset=["obs"])
        ax.bar(obs["annee"], obs["obs"], color=GRIS, alpha=0.45, width=0.8, label="Observé (réanalyse ERA5)")
        info = clim["indicateurs"][ind]
        d = info["droite"]
        xs = np.array([d["debut"], d["fin"]])
        signe = "+" if info["pente_decennie"] > 0 else ""
        ax.plot(xs, d["a"] * xs + d["b"], color="#0f172a", lw=1.3, ls="--",
                label=f"Tendance {info['periode_projection']} (modèles) : {signe}{fr(info['pente_decennie'], 1)} j / décennie")
        do = info.get("droite_obs")
        if do:
            xo = np.array([do["debut"], do["fin"]])
            so = "+" if info["pente_observee_decennie"] > 0 else ""
            ax.plot(xo, do["a"] * xo + do["b"], color=GRIS, lw=1.3, ls=":",
                    label=f"Tendance observée {info['periode_observation']} : {so}{fr(info['pente_observee_decennie'], 1)} j / décennie")
        demo = a["demo"].get(ind)
        if demo:
            ax.scatter([2025, 2030, 2050], [demo["2025"], demo["2030"], demo["2050"]], marker="D", s=34, color="#7c3aed", zorder=5,
                       label="Scénario local de la démo (simulé)")
        ax.set_title(libelles[ind])
        ax.set_xlim(1989, 2051)
        ax.set_ylim(bottom=0)
        ax.legend(fontsize=7.5, loc="upper left")
    fig.suptitle(titre, fontsize=12.5, fontweight="bold")
    fig.text(0.01, 0.005, f"Sources : Open-Meteo (Climate API CMIP6 HighResMIP ; Historical Weather API ERA5), extraction du "
             f"{date_extraction(RAW / 'climat' / (a['id'] + '_cmip6.json')) or aujourd_hui()}. Point de grille le plus proche de l'adresse.",
             fontsize=7, color=GRIS)
    fig.tight_layout(rect=(0, 0.03, 1, 0.95))
    chemin = FIGURES / nom_fichier
    fig.savefig(chemin, bbox_inches="tight")
    plt.close(fig)
    return chemin.name


# ---------------------------------------------------------------------------
# 2 et 3. Clustering, immeubles jumeaux et classement de vulnérabilité
# ---------------------------------------------------------------------------

VARIABLES = ["annee_construction", "hauteur_mean_ecrete", "dpe_num", "argile_num", "nb_log_ecrete"]
MATERIAUX = ["béton", "brique", "pierre / meulière"]


def matrice(df: pd.DataFrame, scaler: StandardScaler | None = None) -> tuple[np.ndarray, StandardScaler]:
    num = df[VARIABLES].to_numpy(dtype=float)
    if scaler is None:
        scaler = StandardScaler().fit(num)
    z = scaler.transform(num)
    mats = np.column_stack([(df["materiau"] == m).to_numpy(dtype=float) * 0.8 for m in MATERIAUX])
    return np.hstack([z, mats]), scaler


def nommer_cluster(g: pd.DataFrame, score_moyen: float) -> str:
    """Nom lisible d'un profil : forme, époque, matériau, sol, niveau de vulnérabilité (règles simples, documentées)."""
    annee = g["annee_construction"].median()
    hauteur = g["hauteur_mean"].median()
    nb_log = g["nb_log"].median()
    if annee < 1945:
        epoque = "d’avant-guerre"
    elif annee < 1980:
        epoque = f"des années {int(annee) // 10 % 10}0"
    elif annee < 2000:
        epoque = "des années 80-90"
    else:
        epoque = "récents (après 2000)"
    if hauteur >= 24:
        forme = "Tours"
    elif nb_log >= 30:
        forme = "Grands ensembles"
    elif hauteur < 11:
        forme = "Petits immeubles"
    else:
        forme = "Immeubles"
    materiau = g["materiau"].mode().iat[0]
    mat = {"béton": " en béton", "brique": " en brique", "pierre / meulière": " en pierre ou meulière"}.get(materiau, "")
    toit = ", toit-terrasse" if (g["toit"] == "toit-terrasse").mean() >= 0.4 else ""
    argile = int(round(g["argile_num"].median()))
    sol = {3: "argiles fortes", 2: "argiles moyennes", 1: "argiles faibles", 0: "hors zone argileuse"}[argile]
    vuln = ("très vulnérables" if score_moyen >= 60 else "vulnérables" if score_moyen >= 52 else
            "moyennement exposés" if score_moyen >= 45 else "peu exposés")
    return f"{forme} {epoque}{mat}{toit}, {sol} — {vuln}"


def analyser_batiments(a: dict[str, Any], clim: dict[str, Any] | None, argile_reelle: str | None) -> dict[str, Any] | None:
    p = PREP / f"bdnb_{a['insee']}.csv"
    if not p.exists():
        return None
    df = pd.read_csv(p)
    if len(df) < 30:
        return None
    demo = a["demo"]
    # Climat réel de la commune (médiane CMIP6, échéance 2025), sinon valeurs simulées de la démo
    if clim:
        j35 = clim["fenetres"]["2025"]["j35"]["med"]
        n20 = clim["fenetres"]["2025"]["n20"]["med"]
        source_climat = "Open-Meteo CMIP6 (médiane, 2016-2035)"
    else:
        j35, n20 = demo["j35"]["2025"], demo["n20"]["2025"]
        source_climat = "valeurs simulées de la démo"
    geo = {"ensoleillement": demo["ensoleillement"], "ilot": demo["ilot"], "vegetation": demo["vegetation"]}

    # --- Score de vulnérabilité de chaque immeuble (règles d'approximation, voir score_batiscore.py)
    df["score"] = [
        score_batiment_bdnb(r.annee_construction, r.dpe_num, r.argile_num, j35=j35, n20=n20, **geo)
        for r in df.itertuples()
    ]
    df["lettre"] = df["score"].map(lettre)
    argile_num_demo = {"fort": 3, "moyen": 2, "faible": 1, "nul": 0}.get(argile_reelle or demo["argile_cahier"], 2)
    s_demo = score(
        isolation_toit=demo["isolation_toit"], ensoleillement=demo["ensoleillement"], protections=demo["protections"],
        vitrage_ancien=demo["vitrage_ancien"], ventilation=demo["ventilation"], ilot=demo["ilot"], vegetation=demo["vegetation"],
        j35=j35, n20=n20, argile_num=argile_num_demo, colonnes_isolees=demo["colonnes_isolees"],
    )["score"]
    pourcentage = float((df["score"] < s_demo).mean() * 100)
    distribution = {l: int((df["lettre"] == l).sum()) for l in "ABCDE"}
    distribution_1km = {l: int(((df["lettre"] == l) & df["dans_1km"]).sum()) for l in "ABCDE"}

    # --- Clustering K-means
    X, scaler = matrice(df)
    inerties, silhouettes = {}, {}
    for k in range(2, 9):
        km = KMeans(n_clusters=k, n_init=10, random_state=42).fit(X)
        inerties[k] = float(km.inertia_)
        silhouettes[k] = float(silhouette_score(X, km.labels_, sample_size=min(2000, len(X)), random_state=42))
    # Choix de k entre 3 et 6 : parmi les k dont la silhouette est à moins de 0,01 de la meilleure,
    # on retient le « coude » (le k après lequel le gain d'inertie chute le plus). Sinon : meilleure silhouette.
    gains = {kk: (inerties[kk - 1] - inerties[kk]) / inerties[kk - 1] for kk in range(3, 9)}
    coude = {kk: gains[kk] - gains[kk + 1] for kk in range(3, 7)}
    meilleure = max(silhouettes[kk] for kk in range(3, 7))
    proches = [kk for kk in range(3, 7) if silhouettes[kk] >= meilleure - 0.01]
    k = max(proches, key=lambda kk: (coude[kk], -kk))
    km = KMeans(n_clusters=k, n_init=20, random_state=42).fit(X)
    df["cluster"] = km.labels_
    profils = []
    for c in range(k):
        g = df[df["cluster"] == c]
        profils.append(
            {
                "id": int(c),
                "n": int(len(g)),
                "annee_mediane": int(g["annee_construction"].median()),
                "hauteur_mediane": r1(g["hauteur_mean"].median()),
                "logements_median": int(g["nb_log"].median()),
                "dpe_median": DPE_LETTRES[int(round(g["dpe_num"].median()))],
                "argile_mediane": int(round(g["argile_num"].median())),
                "part_toit_terrasse": r1((g["toit"] == "toit-terrasse").mean() * 100, 0),
                "materiau_principal": g["materiau"].mode().iat[0],
                "score_moyen": r1(g["score"].mean()),
                "nom": nommer_cluster(g, g["score"].mean()),
            }
        )
    noms = [p["nom"] for p in profils]
    for p_ in profils:
        if noms.count(p_["nom"]) > 1:
            p_["nom"] += f" (groupe {p_['id'] + 1})"

    # Immeuble de démonstration dans l'espace des variables
    demo_row = pd.DataFrame(
        [{
            "annee_construction": demo["annee"],
            "hauteur_mean_ecrete": min((demo["niveaux"] + 1) * 3, df["hauteur_mean_ecrete"].max()),
            "dpe_num": {"A": 1, "B": 2, "C": 3, "D": 4, "E": 5, "F": 6, "G": 7}[demo["dpe"]],
            "argile_num": argile_num_demo,
            "nb_log_ecrete": min(demo["nb_log"], df["nb_log_ecrete"].max()),
            "materiau": "béton",
        }]
    )
    Xd, _ = matrice(demo_row, scaler)
    cluster_demo = int(km.predict(Xd)[0])
    voisins = NearestNeighbors(n_neighbors=5).fit(X)
    dist, idx = voisins.kneighbors(Xd)
    jumeaux = []
    for d_, i in zip(dist[0], idx[0]):
        r = df.iloc[int(i)]
        jumeaux.append(
            {
                "id": r["batiment_groupe_id"],
                "annee": int(r["annee_construction"]),
                "annee_imputee": bool(r["annee_imputee"]),
                "hauteur": r1(r["hauteur_mean"]),
                "niveaux": int(r["nb_niveau"]) if not pd.isna(r["nb_niveau"]) else None,
                "logements": int(r["nb_log"]),
                "dpe": r["classe_bilan_dpe"] if isinstance(r["classe_bilan_dpe"], str) else None,
                "argile": {3: "fort", 2: "moyen", 1: "faible", 0: "nul"}.get(int(r["argile_num"]), "?"),
                "materiau": r["materiau"],
                "toit": r["toit"],
                "distance_m": int(r["dist_m"]),
                "lat": r1(r["latitude"], 5),
                "lon": r1(r["longitude"], 5),
                "similarite": r1(100 * math.exp(-d_ / 2), 0),
                "score": r1(r["score"]),
                "lettre": r["lettre"],
            }
        )
    # Projection 2D (ACP) pour le nuage de points
    pca = PCA(n_components=2, random_state=42).fit(X)
    P = pca.transform(X)
    pd_demo = pca.transform(Xd)[0]
    rng = np.random.default_rng(7)
    echantillon = rng.choice(len(df), size=min(900, len(df)), replace=False)
    points = [[r1(P[i, 0], 2), r1(P[i, 1], 2), int(df["cluster"].iat[i])] for i in sorted(echantillon)]
    jumeaux_xy = [[r1(P[int(i), 0], 2), r1(P[int(i), 1], 2)] for i in idx[0]]

    return {
        "n": int(len(df)),
        "n_1km": int(df["dans_1km"].sum()),
        "variables": ["année de construction", "hauteur", "classe DPE", "exposition aux argiles", "nombre de logements", "matériau des murs"],
        "k": k,
        "regle_k": "coude parmi les k dont la silhouette est à moins de 0,01 de la meilleure (k entre 3 et 6)",
        "coude": [{"k": kk, "inertie": r1(inerties[kk], 0), "silhouette": r1(silhouettes[kk], 3)} for kk in range(2, 9)],
        "profils": profils,
        "cluster_demo": cluster_demo,
        "nom_cluster_demo": profils[cluster_demo]["nom"],
        "jumeaux": jumeaux,
        "acp": {
            "variance_expliquee": [r1(v * 100, 1) for v in pca.explained_variance_ratio_],
            "points": points,
            "demo": [r1(pd_demo[0], 2), r1(pd_demo[1], 2)],
            "jumeaux": jumeaux_xy,
        },
        "classement": {
            "score_demo": r1(s_demo),
            "lettre_demo": lettre(s_demo),
            "pourcentage_moins_vulnerables": r1(pourcentage, 0),
            "distribution": distribution,
            "distribution_1km": distribution_1km,
            "score_median_commune": r1(float(df["score"].median())),
            "source_climat": source_climat,
            "hypotheses": (
                "Isolation du toit estimée d’après la classe DPE ; protections solaires supposées absentes avant 2001 ; "
                "vitrage ancien si construit avant 1975 et DPE E à G ; ventilation naturelle avant 1982, simple flux jusqu’en 2005 ; "
                "colonnes non calorifugées avant 1975 ; ensoleillement, îlot de chaleur et végétation : les mêmes valeurs pour tous "
                "(celles, simulées, de l’adresse de démonstration) : le classement compare les bâtiments à environnement égal."
            ),
        },
        "taux_dpe_reel": r1(float(df["dpe_reel"].mean()) * 100, 0),
        "_df": df,
        "_P": P,
        "_pd": pd_demo,
        "_idx": idx[0],
    }


def figure_coude(a: dict[str, Any], b: dict[str, Any]) -> str:
    c = pd.DataFrame(b["coude"])
    fig, ax1 = plt.subplots(figsize=(7.2, 3.6))
    ax1.plot(c["k"], c["inertie"], marker="o", color=TEAL, lw=2, label="Inertie intra-classe (méthode du coude)")
    ax1.set_xlabel("Nombre de groupes k")
    ax1.set_ylabel("Inertie", color=TEAL)
    ax2 = ax1.twinx()
    ax2.plot(c["k"], c["silhouette"], marker="s", color=ORANGE, lw=2, label="Score de silhouette")
    ax2.set_ylabel("Silhouette", color=ORANGE)
    ax2.grid(False)
    ax1.axvline(b["k"], color="#0f172a", ls="--", lw=1)
    y0, y1 = ax1.get_ylim()
    ax1.text(b["k"] + 0.08, y0 + (y1 - y0) * 0.08, f"k retenu = {b['k']}", fontsize=9)
    ax1.axvspan(2.7, 6.3, color=GRIS, alpha=0.07)
    lignes = ax1.get_legend_handles_labels()[0] + ax2.get_legend_handles_labels()[0]
    ax1.legend(lignes, [l.get_label() for l in lignes], loc="upper right", fontsize=8)
    ax1.set_title(f"Choix du nombre de profils d’immeubles — {a['commune']}")
    fig.text(0.01, 0.01, "K-means sur 6 variables BDNB standardisées ; zone grisée : k entre 3 et 6 (cahier des charges).", fontsize=7, color=GRIS)
    fig.tight_layout(rect=(0, 0.04, 1, 1))
    chemin = FIGURES / "03_coude_silhouette.png"
    fig.savefig(chemin, bbox_inches="tight")
    plt.close(fig)
    return chemin.name


def figure_clusters(a: dict[str, Any], b: dict[str, Any]) -> str:
    df, P = b["_df"], b["_P"]
    fig, ax = plt.subplots(figsize=(8.4, 6.4))
    for p in b["profils"]:
        m = df["cluster"].to_numpy() == p["id"]
        ax.scatter(P[m, 0], P[m, 1], s=9, alpha=0.45, color=PALETTE_CLUSTERS[p["id"] % 6], label=f"{p['nom']} ({p['n']})")
    j = b["_idx"]
    ax.scatter(P[j, 0], P[j, 1], s=70, facecolors="none", edgecolors="#0f172a", lw=1.4, label="Les 5 immeubles jumeaux")
    ax.scatter([b["_pd"][0]], [b["_pd"][1]], s=260, marker="*", color="#facc15", edgecolors="#0f172a", lw=1.2, zorder=6,
               label=f"{a['nom']} (immeuble de la démo)")
    ve = b["acp"]["variance_expliquee"]
    ax.set_xlabel(f"Axe 1 de l’ACP ({fr(ve[0])} % de la variance)")
    ax.set_ylabel(f"Axe 2 ({fr(ve[1])} %)")
    ax.set_title(f"Profils d’immeubles collectifs à {a['commune']} (K-means, k = {b['k']})")
    ax.legend(fontsize=7.5, loc="upper center", bbox_to_anchor=(0.5, -0.13), ncol=1)
    fig.text(0.01, 0.01, f"Source : BDNB (CSTB), {b['n']} bâtiments résidentiels collectifs, extraction du "
             f"{date_extraction(RAW / 'bdnb' / a['insee'] / 'p000000.json') or aujourd_hui()}.", fontsize=7, color=GRIS)
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    chemin = FIGURES / "04_clusters_jumeaux.png"
    fig.savefig(chemin, bbox_inches="tight")
    plt.close(fig)
    return chemin.name


def figure_classement(a: dict[str, Any], b: dict[str, Any]) -> str:
    df = b["_df"]
    c = b["classement"]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 3.8), gridspec_kw={"width_ratios": [1, 1.25]})
    lettres = list("ABCDE")
    valeurs = [c["distribution"][l] for l in lettres]
    barres = ax1.bar(lettres, valeurs, color=[COULEURS_LETTRES[l] for l in lettres])
    for bar, v in zip(barres, valeurs):
        ax1.text(bar.get_x() + bar.get_width() / 2, v, f"{v}", ha="center", va="bottom", fontsize=9)
    i = lettres.index(c["lettre_demo"])
    barres[i].set_edgecolor("#0f172a")
    barres[i].set_linewidth(2.2)
    ax1.set_title(f"Immeubles de {a['commune']} par lettre")
    ax1.set_ylabel("Nombre d’immeubles")
    ax2.hist(df["score"], bins=30, color=TEAL, alpha=0.75)
    ax2.axvline(c["score_demo"], color=ROUGE, lw=2)
    ax2.text(c["score_demo"] + 0.6, ax2.get_ylim()[1] * 0.9,
             f"{a['nom']}\nscore {fr(c['score_demo'])} — plus vulnérable\nque {fr(c['pourcentage_moins_vulnerables'], 0)} % des immeubles", fontsize=8, color=ROUGE)
    for seuil in (20, 40, 55, 70):
        ax2.axvline(seuil, color=GRIS, lw=0.8, ls=":")
    ax2.set_title("Scores BatiScore 2025 (0 = très bon, 100 = très mauvais)", fontsize=11)
    ax2.set_xlabel("Score 2025")
    fig.text(0.01, 0.01, "Score BatiScore appliqué à chaque immeuble BDNB avec des règles d’approximation (voir méthodologie). "
             "Climat : projections Open-Meteo réelles ; Geominnov : simulé.", fontsize=7, color=GRIS)
    fig.tight_layout(rect=(0, 0.04, 1, 1))
    chemin = FIGURES / "05_classement_vulnerabilite.png"
    fig.savefig(chemin, bbox_inches="tight")
    plt.close(fig)
    return chemin.name


# ---------------------------------------------------------------------------
# 4. CatNat et sécheresse
# ---------------------------------------------------------------------------

def analyser_catnat(a: dict[str, Any]) -> dict[str, Any] | None:
    p = PREP / f"catnat_{a['id']}.csv"
    if not p.exists():
        return None
    cat = pd.read_csv(p, parse_dates=["date_debut_evt", "date_fin_evt", "date_publication_arrete", "date_publication_jo"])
    arretes = [
        {
            "debut": r.date_debut_evt.strftime("%Y-%m-%d") if not pd.isna(r.date_debut_evt) else None,
            "fin": r.date_fin_evt.strftime("%Y-%m-%d") if not pd.isna(r.date_fin_evt) else None,
            "arrete": r.date_publication_arrete.strftime("%Y-%m-%d") if not pd.isna(r.date_publication_arrete) else None,
            "jo": r.date_publication_jo.strftime("%Y-%m-%d") if not pd.isna(r.date_publication_jo) else None,
            "type": r.type,
            "secheresse": bool(r.secheresse),
            "code": r.code_national_catnat,
        }
        for r in cat.itertuples()
    ]
    annees_sech: set[int] = set()
    for r in cat[cat["secheresse"]].itertuples():
        if pd.isna(r.annee_debut):
            continue
        fin = int(r.annee_fin) if not pd.isna(r.annee_fin) else int(r.annee_debut)
        annees_sech.update(range(int(r.annee_debut), fin + 1))
    par_decennie = cat.groupby(["decennie", "secheresse"]).size().unstack(fill_value=0)
    decennies = [
        {"decennie": int(d), "secheresse": int(par_decennie.loc[d].get(True, 0)), "autres": int(par_decennie.loc[d].get(False, 0))}
        for d in par_decennie.index
        if not pd.isna(d)
    ]
    res: dict[str, Any] = {
        "total": int(len(cat)),
        "secheresse": int(cat["secheresse"].sum()),
        "par_type": {k: int(v) for k, v in cat["type"].value_counts().items()},
        "annees_secheresse": sorted(annees_sech),
        "par_decennie": decennies,
        "arretes": arretes,
    }
    # Lien avec les étés secs et chauds (historique ERA5)
    pc = PREP / f"climat_{a['id']}.csv"
    if pc.exists():
        clim = pd.read_csv(pc)
        era5 = clim[clim["source"] == "ERA5"].set_index("annee")
        if not era5.empty:
            annees = [y for y in era5.index if 1990 <= y <= 2025]
            x = np.array([1 if y in annees_sech else 0 for y in annees])
            pluie = era5.loc[annees, "pluie_ete"].to_numpy(dtype=float)
            chaleur = era5.loc[annees, "j30"].to_numpy(dtype=float)
            if 0 < x.sum() < len(x):
                r_p, p_p = stats.pointbiserialr(x, pluie)
                r_c, p_c = stats.pointbiserialr(x, chaleur)
                res["lien_climat"] = {
                    "periode": f"{annees[0]}-{annees[-1]}",
                    "n_annees": len(annees),
                    "n_annees_secheresse": int(x.sum()),
                    "correlation_pluie_ete": r1(r_p, 2),
                    "p_pluie": float(f"{p_p:.2g}"),
                    "correlation_jours_30": r1(r_c, 2),
                    "p_chaleur": float(f"{p_c:.2g}"),
                    "pluie_ete_moy_secheresse": r1(pluie[x == 1].mean(), 0),
                    "pluie_ete_moy_autres": r1(pluie[x == 0].mean(), 0),
                    "j30_moy_secheresse": r1(chaleur[x == 1].mean(), 1),
                    "j30_moy_autres": r1(chaleur[x == 0].mean(), 1),
                    "serie": [
                        {"annee": int(y), "pluie_ete": r1(pl, 0), "j30": int(ch), "secheresse": bool(s)}
                        for y, pl, ch, s in zip(annees, pluie, chaleur, x)
                    ],
                }
    return res


def figure_catnat(a: dict[str, Any], c: dict[str, Any]) -> str:
    fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(9.2, 5.6), gridspec_kw={"height_ratios": [1, 1.25]}, sharex=True)
    types = sorted({x["type"] for x in c["arretes"]})
    couleurs = {t: (ORANGE if "Sécheresse" in t else BLEU if "Inondation" in t else GRIS) for t in types}
    for x in c["arretes"]:
        if not x["debut"]:
            continue
        d0 = pd.Timestamp(x["debut"])
        d1 = pd.Timestamp(x["fin"] or x["debut"])
        y = types.index(x["type"])
        ax1.plot([d0.year + d0.dayofyear / 366, d1.year + d1.dayofyear / 366 + 0.05], [y, y], lw=7, color=couleurs[x["type"]], solid_capstyle="butt")
    ax1.set_yticks(range(len(types)))
    ax1.set_yticklabels([t if len(t) < 40 else t[:38] + "…" for t in types], fontsize=8)
    ax1.set_title(f"Arrêtés CatNat à {a['commune']} : {c['total']} depuis 1982, dont {c['secheresse']} sécheresse")
    ax1.grid(axis="y", alpha=0)
    lien = c.get("lien_climat")
    if lien:
        s = pd.DataFrame(lien["serie"])
        ax2.bar(s["annee"], s["pluie_ete"], color=[ORANGE if v else "#cbd5e1" for v in s["secheresse"]], width=0.8)
        ax2.set_ylabel("Pluie de l’été (juin-août), mm")
        ax2.set_title(
            f"Années en sécheresse (orange) : {fr(lien['pluie_ete_moy_secheresse'], 0)} mm de pluie l’été, "
            f"contre {fr(lien['pluie_ete_moy_autres'], 0)} mm (r = {fr(lien['correlation_pluie_ete'], 2)})",
            fontsize=10.5,
        )
    ax2.set_xlim(1981, 2026)
    fig.text(0.01, 0.01, f"Sources : Géorisques (base GASPAR, arrêtés CatNat), extraction du "
             f"{date_extraction(RAW / 'georisques' / a['id'] / 'catnat_p1.json') or aujourd_hui()} ; pluie : Open-Meteo ERA5.", fontsize=7, color=GRIS)
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    chemin = FIGURES / "06_catnat_secheresse.png"
    fig.savefig(chemin, bbox_inches="tight")
    plt.close(fig)
    return chemin.name


# ---------------------------------------------------------------------------
# 5. Prix et valeur verte (DVF + BDNB)
# ---------------------------------------------------------------------------

VALEUR_VERTE_NATIONALE = {
    "source": "Notaires de France, étude « valeur verte » (chiffres cités par le cahier des charges)",
    "texte": "Appartements classés G environ 12 % moins chers que D ; décote F-G d’environ 5 % en petite couronne.",
    "decote_G_vs_D": -12,
    "decote_FG_petite_couronne": -5,
}


def modele_hedonique(v: pd.DataFrame) -> dict[str, Any] | None:
    """
    Régression hédonique : log(prix au m²) expliqué par la classe DPE du bâtiment (référence D), la surface,
    l'année de vente et la section cadastrale (effet fixe d'emplacement). Moindres carrés ordinaires (numpy),
    erreurs-types classiques. L'effet d'une classe = exp(coefficient) − 1, avec un intervalle de confiance à 95 %.
    """
    v = v.dropna(subset=["prix_m2", "surface", "dpe", "id_parcelle", "annee"]).copy()
    v = v[v["dpe"].isin(list("ABCDEFG"))]
    if len(v) < 300 or (v["dpe"] == "D").sum() < 30:
        return None
    # id_parcelle = code commune (5) + préfixe (3) + section (2) + numéro (4) : la section sert d'emplacement
    v["section"] = v["id_parcelle"].astype(str).str[:10]
    effectifs = v["section"].value_counts()
    v.loc[v["section"].map(effectifs) < 15, "section"] = "autres"
    classes = [c for c in "ABCEFG" if (v["dpe"] == c).sum() >= 20]
    colonnes = [np.ones(len(v))]
    noms = ["constante"]
    for c in classes:
        colonnes.append((v["dpe"] == c).to_numpy(float))
        noms.append(f"dpe_{c}")
    colonnes.append(np.log(v["surface"].to_numpy(float)))
    noms.append("log_surface")
    for an in sorted(v["annee"].unique())[1:]:
        colonnes.append((v["annee"] == an).to_numpy(float))
        noms.append(f"annee_{int(an)}")
    sections = sorted(v["section"].unique())
    for sec in sections[1:]:
        colonnes.append((v["section"] == sec).to_numpy(float))
        noms.append(f"section_{sec}")
    X = np.column_stack(colonnes)
    y = np.log(v["prix_m2"].to_numpy(float))
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    residus = y - X @ beta
    n, k = X.shape
    sigma2 = float(residus @ residus) / (n - k)
    cov = sigma2 * np.linalg.pinv(X.T @ X)
    se = np.sqrt(np.clip(np.diag(cov), 0, None))
    r2 = 1 - float(residus @ residus) / float(((y - y.mean()) ** 2).sum())
    # Même modèle sans le DPE : ce que le DPE ajoute à l'explication des prix
    sans = [i for i, nom in enumerate(noms) if not nom.startswith("dpe_")]
    b2, *_ = np.linalg.lstsq(X[:, sans], y, rcond=None)
    r2_sans = 1 - float(((y - X[:, sans] @ b2) ** 2).sum()) / float(((y - y.mean()) ** 2).sum())
    effets = []
    for c in classes:
        i = noms.index(f"dpe_{c}")
        b, e = float(beta[i]), float(se[i])
        bas, haut = (np.exp(b - 1.96 * e) - 1) * 100, (np.exp(b + 1.96 * e) - 1) * 100
        effets.append({
            "dpe": c, "n": int((v["dpe"] == c).sum()), "effet_pct": r1((np.exp(b) - 1) * 100, 1),
            "ic_bas": r1(bas, 1), "ic_haut": r1(haut, 1), "significatif": bool(bas > 0 or haut < 0),
        })
    effets.append({"dpe": "D", "n": int((v["dpe"] == "D").sum()), "effet_pct": 0.0, "ic_bas": 0.0, "ic_haut": 0.0, "significatif": False})
    effets.sort(key=lambda x: x["dpe"])
    return {
        "n": int(n), "variables": k, "r2": r1(r2, 3), "r2_sans_dpe": r1(r2_sans, 3), "nb_sections": len(sections),
        "elasticite_surface": r1(float(beta[noms.index("log_surface")]), 3), "reference": "D", "effets": effets,
    }


def analyser_dvf(a: dict[str, Any]) -> dict[str, Any] | None:
    p = PREP / f"dvf_{a['insee']}.csv"
    if not p.exists():
        return None
    df = pd.read_csv(p)
    if df.empty:
        return None
    par_annee = []
    for annee, g in df.groupby("annee"):
        g1 = g[g["dans_1km"]]
        par_annee.append(
            {
                "annee": int(annee),
                "n": int(len(g)),
                "mediane": int(round(g["prix_m2"].median())),
                "n_1km": int(len(g1)),
                "mediane_1km": int(round(g1["prix_m2"].median())) if len(g1) else None,
            }
        )
    derniere = max(x["annee"] for x in par_annee)
    d = df[df["annee"] == derniere]
    d1 = d[d["dans_1km"]]
    res: dict[str, Any] = {
        "annee_reference": derniere,
        "prix_m2_median_1km": int(round(d1["prix_m2"].median())) if len(d1) >= 10 else None,
        "n_1km": int(len(d1)),
        "prix_m2_median_commune": int(round(d["prix_m2"].median())),
        "n_commune": int(len(d)),
        "par_annee": par_annee,
        "n_total": int(len(df)),
    }
    # Valeur verte : prix au m² par classe DPE (ventes reliées à un bâtiment ayant un vrai DPE)
    v = df.dropna(subset=["dpe"])
    classes = []
    for cl, g in v.groupby("dpe"):
        classes.append({"dpe": cl, "n": int(len(g)), "mediane": int(round(g["prix_m2"].median()))})
    classes.sort(key=lambda x: x["dpe"])
    fiables = [c for c in classes if c["n"] >= 20]
    ref_d = next((c for c in fiables if c["dpe"] == "D"), None)
    if ref_d:
        for c in fiables:
            c["ecart_vs_D"] = r1((c["mediane"] / ref_d["mediane"] - 1) * 100, 1)
    hedo = modele_hedonique(v)
    if hedo:
        res["valeur_verte"] = {
            "methode": "hedonique",
            "classes": classes,
            "modele": hedo,
            "n_ventes_reliees": int(len(v)),
            "limite": (
                "DPE du bâtiment (BDNB), pas celui de l’appartement vendu ; jointure DVF-BDNB par proximité (≤ 35 m) ; "
                "l’étage, l’état intérieur et l’exposition ne sont pas connus. Effet d’emplacement capté par la section cadastrale."
            ),
            "reference_nationale": VALEUR_VERTE_NATIONALE,
        }
    else:
        res["valeur_verte"] = {
            "methode": "nationale",
            "classes": classes,
            "n_ventes_reliees": int(len(v)),
            "limite": "Trop peu de ventes reliées à une classe DPE dans la commune pour un calcul local fiable : on utilise le chiffre national.",
            "reference_nationale": VALEUR_VERTE_NATIONALE,
        }
    return res


def figure_valeur(a: dict[str, Any], d: dict[str, Any]) -> str:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 3.8))
    s = pd.DataFrame(d["par_annee"])
    ax1.plot(s["annee"], s["mediane"], marker="o", color=TEAL, lw=2, label=f"{a['commune']} (toute la commune)")
    if s["mediane_1km"].notna().any():
        ax1.plot(s["annee"], s["mediane_1km"], marker="s", color=ORANGE, lw=2, label="À moins de 1 km de l’adresse")
    ax1.set_title("Prix médian des appartements (€/m²)")
    ax1.set_xticks(s["annee"])
    ax1.legend(fontsize=8)
    vv = d["valeur_verte"]
    couleurs_dpe = {"A": "#038141", "B": "#4fae32", "C": "#bfd730", "D": "#FECB02", "E": "#f6a81b", "F": "#EE8100", "G": "#E63E11"}
    if vv["methode"] == "hedonique":
        eff = vv["modele"]["effets"]
        xs = np.arange(len(eff))
        brut = {c["dpe"]: c.get("ecart_vs_D") for c in vv["classes"]}
        for x, e in zip(xs, eff):
            ax2.errorbar([x], [e["effet_pct"]], yerr=[[e["effet_pct"] - e["ic_bas"]], [e["ic_haut"] - e["effet_pct"]]],
                         fmt="o", ms=8, color=couleurs_dpe.get(e["dpe"], GRIS), ecolor="#334155", capsize=4, zorder=3)
            if brut.get(e["dpe"]) is not None:
                ax2.scatter([x + 0.22], [brut[e["dpe"]]], marker="x", color=GRIS, s=30, zorder=2)
        ax2.scatter([], [], marker="o", color="#334155", label="À emplacement égal (modèle, IC 95 %)")
        ax2.scatter([], [], marker="x", color=GRIS, label="Écart brut des médianes")
        ax2.axhline(0, color="#0f172a", lw=0.8)
        ax2.set_xticks(xs)
        ax2.set_xticklabels([e["dpe"] for e in eff])
        ax2.set_ylabel("Écart de prix au m² vs classe D (%)")
        ax2.set_title(f"Effet du DPE sur le prix (R² = {fr(vv['modele']['r2'], 2)}, {vv['modele']['n']} ventes)", fontsize=10.5)
        ax2.legend(fontsize=7.5, loc="lower left")
    else:
        cl = [c for c in vv["classes"] if c["n"] >= 5]
        if cl:
            barres = ax2.bar([c["dpe"] for c in cl], [c["mediane"] for c in cl], color=[couleurs_dpe.get(c["dpe"], GRIS) for c in cl])
            for bar, c in zip(barres, cl):
                ax2.text(bar.get_x() + bar.get_width() / 2, c["mediane"], f"n={c['n']}", ha="center", va="bottom", fontsize=7.5)
        ax2.set_title("Prix médian par classe DPE (données locales insuffisantes)", fontsize=10.5)
        ax2.set_ylabel("€/m²")
    fig.text(0.01, 0.01, f"Sources : DVF géolocalisées (DGFiP / Etalab) {s['annee'].min()}-{s['annee'].max()}, ventes d’un seul appartement ; "
             f"DPE : BDNB (CSTB). Extraction du {date_extraction(RAW / 'dvf' / (a['insee'] + '_2025.csv')) or aujourd_hui()}.", fontsize=7, color=GRIS)
    fig.tight_layout(rect=(0, 0.04, 1, 1))
    chemin = FIGURES / "07_prix_valeur_verte.png"
    fig.savefig(chemin, bbox_inches="tight")
    plt.close(fig)
    return chemin.name


# ---------------------------------------------------------------------------
# Bâtiment réel à l'adresse (BDNB) et géométrie
# ---------------------------------------------------------------------------

def batiment_adresse(a: dict[str, Any]) -> dict[str, Any] | None:
    d = lire_json(RAW / "bdnb" / f"batiment_{a['id']}.json", [])
    if not d:
        return None
    b = d[0]
    emprise = None
    geom = b.get("geom_groupe")
    if isinstance(geom, str):
        try:
            import json as _json

            geom = _json.loads(geom)
        except Exception:
            geom = None
    try:
        if geom and geom.get("type") in ("Polygon", "MultiPolygon"):
            anneau = geom["coordinates"][0] if geom["type"] == "Polygon" else max(
                (poly[0] for poly in geom["coordinates"]), key=len
            )
            xs = [p[0] for p in anneau]
            ys = [p[1] for p in anneau]
            cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
            # Lambert-93 (EPSG:2154) est déjà en mètres : on recentre simplement autour du centre de gravité
            emprise = [[round(x - cx, 2), round(y - cy, 2)] for x, y in zip(xs, ys)]
    except Exception:
        emprise = None
    return {
        "id": b.get("batiment_groupe_id"),
        "adresse_principale": b.get("libelle_adr_principale_ban"),
        "annee": b.get("annee_construction"),
        "hauteur": b.get("hauteur_mean"),
        "niveaux": b.get("nb_niveau"),
        "logements": b.get("nb_log"),
        "usage": b.get("usage_principal_bdnb_open") or b.get("usage_niveau_1_txt"),
        "emprise_m2": b.get("s_geom_groupe") or b.get("surface_emprise_sol"),
        "dpe": b.get("classe_bilan_dpe"),
        "murs": b.get("mat_mur_txt"),
        "toit": b.get("mat_toit_txt"),
        "vitrage": b.get("type_vitrage"),
        "chauffage": b.get("type_energie_chauffage"),
        "ventilation": b.get("type_ventilation"),
        "argile": b.get("alea_argile"),
        "radon": b.get("alea_radon"),
        "emprise_locale_m": emprise,
        "date": date_extraction(RAW / "bdnb" / f"batiment_{a['id']}.json"),
    }


# ---------------------------------------------------------------------------
# Phrases « Ce que ça veut dire »
# ---------------------------------------------------------------------------

def phrases(a: dict[str, Any], clim, bat, cat, dvf) -> dict[str, str]:
    p: dict[str, str] = {}
    if clim:
        j = clim["fenetres"]
        ref = clim.get("reference_era5", {})
        p["tendance_chaleur"] = (
            f"À {a['commune']}, les 7 modèles climatiques s’accordent : les fortes chaleurs augmentent. Les jours au-dessus de 35 °C "
            f"passent d’environ {fr(ref.get('j35', 0))} par an (1991-2020, observé) à {fr(j['2050']['j35']['med'])} vers 2041-2050 "
            f"(fourchette {fr(j['2050']['j35']['min'])} à {fr(j['2050']['j35']['max'])} selon les modèles), et les nuits au-dessus de 20 °C "
            f"de {fr(ref.get('n20', 0))} à {fr(j['2050']['n20']['med'])}. Ces modèles mondiaux décrivent le climat de la zone, pas l’îlot de "
            f"chaleur de la rue : en ville, la réalité est plus chaude, c’est ce que Geominnov affinera."
        )
        rec = clim.get("recent_era5", {})
        if rec.get("j35") is not None:
            p["tendance_chaleur"] += (
                f" Indice : sur 2016-2025, on a déjà observé {fr(rec['j35'])} jour(s) > 35 °C par an, quand les modèles en simulent "
                f"{fr(j['2025']['j35']['med'])} pour la période 2016-2035. Les modèles sous-estiment déjà les extrêmes."
            )
        p["tendance_gel"] = (
            f"Les jours de gel reculent ({fr(ref.get('gel', 0), 0)} par an sur 1991-2020, environ {fr(j['2050']['gel']['med'], 0)} vers 2050), "
            f"mais les vagues de froid ne disparaissent pas : une colonne d’eau non isolée reste exposée lors d’un épisode à −10 °C."
        )
    if bat:
        c = bat["classement"]
        p["clusters"] = (
            f"Parmi {bat['n']} immeubles collectifs de {a['commune']}, BatiScore distingue {bat['k']} profils. L’immeuble de la démo "
            f"appartient au profil « {bat['nom_cluster_demo']} ». Ses 5 immeubles jumeaux sont listés : leurs copropriétés ont les mêmes "
            f"problèmes, et peuvent partager leurs solutions."
        )
        pct = c["pourcentage_moins_vulnerables"]
        rang = (
            f"il est plus vulnérable que {fr(pct, 0)} % des immeubles collectifs de {a['commune']}"
            if pct >= 10
            else f"il fait partie des immeubles collectifs les moins vulnérables de {a['commune']}"
        )
        p["classement"] = (
            f"Avec les données réelles de climat et de sol, et à environnement égal, l’immeuble obtient "
            f"{fr(c['score_demo'])} / 100 ({c['lettre_demo']}) : {rang}."
        )
    if cat:
        lien = cat.get("lien_climat")
        texte = (
            f"{a['commune']} a fait l’objet de {cat['total']} arrêtés de catastrophe naturelle depuis 1982, dont {cat['secheresse']} pour "
            f"sécheresse (retrait-gonflement des argiles)."
        )
        if lien:
            texte += (
                f" Les années reconnues en sécheresse ont été plus sèches l’été ({fr(lien['pluie_ete_moy_secheresse'], 0)} mm contre "
                f"{fr(lien['pluie_ete_moy_autres'], 0)} mm) : quand les étés secs se multiplient, les fissures aussi. Corrélation modérée "
                f"(r = {fr(lien['correlation_pluie_ete'], 2)}) sur {lien['n_annees']} ans : un indice, pas une preuve."
            )
        p["catnat"] = texte
    if dvf:
        vv = dvf["valeur_verte"]
        texte = (
            f"En {dvf['annee_reference']}, le prix médian d’un appartement est de {fr(dvf['prix_m2_median_commune'], 0)} €/m² à "
            f"{a['commune']} ({dvf['n_commune']} ventes)"
        )
        if dvf.get("prix_m2_median_1km"):
            texte += f" et de {fr(dvf['prix_m2_median_1km'], 0)} €/m² à moins de 1 km de l’adresse ({dvf['n_1km']} ventes)"
        texte += ". "
        if vv["methode"] == "hedonique":
            m = vv["modele"]
            eff = {e["dpe"]: e for e in m["effets"]}
            cible = next((eff[c] for c in ("G", "F", "E") if c in eff), None)
            if cible:
                signe = "plus cher" if cible["effet_pct"] > 0 else "moins cher"
                texte += (
                    f"À emplacement, surface et année de vente égaux, un appartement dans un immeuble classé {cible['dpe']} se vend "
                    f"{fr(abs(cible['effet_pct']))} % {signe} qu’en D (intervalle de confiance {fr(cible['ic_bas'])} à {fr(cible['ic_haut'])} %"
                    f", {cible['n']} ventes). "
                )
                if not cible["significatif"]:
                    texte += "L’écart n’est pas significatif localement : l’emplacement pèse beaucoup plus que l’étiquette. "
                texte += (
                    f"Le DPE n’ajoute que {fr((m['r2'] - m['r2_sans_dpe']) * 100, 1)} "
                    f"point{'s' if (m['r2'] - m['r2_sans_dpe']) * 100 >= 2 else ''} de R² au modèle : l’emplacement explique bien plus "
                    f"les prix que l’étiquette énergie. L’application garde donc la référence nationale : "
                )
        texte += f"{VALEUR_VERTE_NATIONALE['texte']}"
        p["valeur_verte"] = texte
    return p


# ---------------------------------------------------------------------------
# Assemblage du cache de l'application
# ---------------------------------------------------------------------------

def assembler(a: dict[str, Any]) -> dict[str, Any]:
    journal(f"■ {a['adresse']}")
    prep = lire_json(PREP / "_preparation.json", {}).get(a["id"], {})
    geo = prep.get("georisques") or {}
    clim = analyser_climat(a)
    bat = analyser_batiments(a, clim, geo.get("argile"))
    cat = analyser_catnat(a)
    dvf = analyser_dvf(a)
    figures: list[str] = []
    if a["id"] == "lilas":
        if clim:
            figures.append(figure_tendance(a, clim, ["j35", "n20"], "01_tendance_chaleur.png", f"Chaleur à {a['commune']} : observé 1990-2025 et projections jusqu’en 2050"))
            figures.append(figure_tendance(a, clim, ["gel"], "02_tendance_gel.png", f"Gel à {a['commune']} : observé et projeté"))
        if bat:
            figures.append(figure_coude(a, bat))
            figures.append(figure_clusters(a, bat))
            figures.append(figure_classement(a, bat))
        if cat:
            figures.append(figure_catnat(a, cat))
        if dvf:
            figures.append(figure_valeur(a, dvf))
    ban = lire_json(RAW / "ban" / f"{a['id']}.json", {})
    feat = (ban.get("features") or [{}])[0] if isinstance(ban, dict) else {}
    commune = lire_json(RAW / "commune" / f"{a['insee']}.json", {})
    dates = {
        "ban": date_extraction(RAW / "ban" / f"{a['id']}.json"),
        "georisques": date_extraction(RAW / "georisques" / a["id"] / "catnat_p1.json"),
        "climat": date_extraction(RAW / "climat" / f"{a['id']}_cmip6.json"),
        "historique": date_extraction(RAW / "climat" / f"{a['id']}_era5.json"),
        "bdnb": date_extraction(RAW / "bdnb" / a["insee"] / "p000000.json"),
        "dvf": date_extraction(RAW / "dvf" / f"{a['insee']}_2025.csv"),
    }
    sortie: dict[str, Any] = {
        "id": a["id"],
        "adresse": a["adresse"],
        "genere_le": maintenant_iso(),
        "date_extraction": max([d for d in dates.values() if d] or [aujourd_hui()]),
        "dates": dates,
        "geocodage": {
            "label": (feat.get("properties") or {}).get("label"),
            "score": r1((feat.get("properties") or {}).get("score"), 3),
            "lon": ((feat.get("geometry") or {}).get("coordinates") or [a["lon"], a["lat"]])[0],
            "lat": ((feat.get("geometry") or {}).get("coordinates") or [a["lon"], a["lat"]])[1],
            "insee": (feat.get("properties") or {}).get("citycode") or a["insee"],
            "ban_id": (feat.get("properties") or {}).get("id") or a["ban_id"],
        },
        "commune": {
            "nom": commune.get("nom") or a["commune"],
            "insee": a["insee"],
            "population": commune.get("population"),
            "surface_ha": commune.get("surface"),
        },
        "georisques": {**geo, "catnat": cat},
        "climat": clim,
        "batiment_adresse": batiment_adresse(a),
        "dvf": dvf,
        "analyses": {
            "batiments": {k: v for k, v in bat.items() if not k.startswith("_")} if bat else None,
            "phrases": phrases(a, clim, bat, cat, dvf),
            "figures": figures,
        },
        "preparation": {k: v for k, v in prep.items() if k != "georisques"},
    }
    ecrire_json(PUBLIC_DATA / f"{a['id']}.json", sortie, compact=True)
    taille = (PUBLIC_DATA / f"{a['id']}.json").stat().st_size / 1024
    journal(f"  → public/data/{a['id']}.json ({taille:.0f} Ko), {len(figures)} figure(s)")
    return sortie


def figure_comparaison(sorties: list[dict[str, Any]]) -> str | None:
    ok = [s for s in sorties if s.get("climat")]
    if not ok:
        return None
    fig, ax = plt.subplots(figsize=(8.6, 3.8))
    largeur = 0.26
    echeances = ["2025", "2030", "2050"]
    x = np.arange(len(echeances))
    for i, s in enumerate(ok):
        a = next(a for a in ADRESSES if a["id"] == s["id"])
        med = [s["climat"]["fenetres"][e]["j35"]["med"] for e in echeances]
        lo = [s["climat"]["fenetres"][e]["j35"]["min"] for e in echeances]
        hi = [s["climat"]["fenetres"][e]["j35"]["max"] for e in echeances]
        yerr = [np.array(med) - np.array(lo), np.array(hi) - np.array(med)]
        ax.bar(x + (i - 1) * largeur, med, largeur, yerr=yerr, capsize=3, color=PALETTE_CLUSTERS[i], label=f"{a['commune']} — réel (CMIP6)")
        demo = [a["demo"]["j35"][e] for e in echeances]
        ax.scatter(x + (i - 1) * largeur, demo, marker="D", color="#7c3aed", zorder=5, s=24, label="Scénario local simulé" if i == 0 else None)
    ax.set_xticks(x)
    ax.set_xticklabels(["2016-2035 (« 2025 »)", "2021-2040 (« 2030 »)", "2041-2050 (« 2050 »)"])
    ax.set_ylabel("Jours > 35 °C par an")
    ax.set_title("Jours > 35 °C par an : projections réelles et scénario de la démo")
    ax.legend(fontsize=8)
    fig.tight_layout()
    chemin = FIGURES / "08_comparaison_adresses.png"
    fig.savefig(chemin, bbox_inches="tight")
    plt.close(fig)
    return chemin.name


def main() -> None:
    journal("=== 3/4 Analyses et cache de l’application ===")
    sorties = [assembler(a) for a in ADRESSES]
    comp = figure_comparaison(sorties)
    index = {
        "genere_le": maintenant_iso(),
        "adresses": [
            {"id": s["id"], "adresse": s["adresse"], "date_extraction": s["date_extraction"], "figures": s["analyses"]["figures"]}
            for s in sorties
        ],
        "figures_communes": [comp] if comp else [],
        "modeles_cmip6": MODELES_CMIP6,
    }
    ecrire_json(PUBLIC_DATA / "index.json", index)
    journal("Analyses terminées.")


if __name__ == "__main__":
    main()
