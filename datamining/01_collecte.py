"""
Étape 1 — Collecte des données publiques réelles (CRISP-DM : compréhension des données).

Pour chacune des 3 adresses de démonstration :
- Base Adresse Nationale (Géoplateforme IGN) : géocodage de l'adresse ;
- geo.api.gouv.fr : fiche de la commune ;
- Géorisques (BRGM / ministère de la Transition écologique) : argiles au point, arrêtés CatNat de la commune,
  radon, sismicité, mouvements de terrain et cavités dans un rayon de 1 km ;
- Open-Meteo : historique quotidien 1990-2025 (réanalyse ERA5) et projections 2016-2050 de 7 modèles CMIP6 ;
- BDNB (CSTB) : le bâtiment à l'adresse, puis tous les bâtiments résidentiels collectifs de la commune ;
- DVF (DGFiP, fichiers géolocalisés Etalab) : les ventes 2021-2025 de la commune.

Tout est enregistré dans datamining/raw/ avec la date d'extraction. Une donnée déjà téléchargée n'est pas
redemandée (relancer ne coûte rien). Si une source ne répond pas, on continue : les étapes suivantes
utilisent ce qui est disponible et le signalent.
Pour tout re-télécharger : supprimer le dossier datamining/raw/ (ou un de ses sous-dossiers).
"""
from __future__ import annotations

import os
import time
from typing import Any

from commun import (
    ADRESSES,
    ANNEES_DVF,
    MODELES_CMIP6,
    RAW,
    ecrire_json,
    journal,
    lire_json,
    maintenant_iso,
    telecharger,
)

GEOPF = "https://data.geopf.fr/geocodage/search"
GEOAPI = "https://geo.api.gouv.fr/communes"
GEORISQUES = "https://georisques.gouv.fr/api/v1"
CLIMAT = "https://climate-api.open-meteo.com/v1/climate"
ARCHIVE = "https://archive-api.open-meteo.com/v1/archive"
BDNB = "https://api.bdnb.io/v1/bdnb/donnees"
DVF = "https://files.data.gouv.fr/geo-dvf/latest/csv"

# Budget de temps pour la pagination BDNB (10 lignes par appel dans l'offre ouverte, 120 appels/min)
BDNB_MAX_MINUTES = float(os.environ.get("BATISCORE_BDNB_MAX_MIN", "12"))
BDNB_PAUSE_S = 0.35

COLONNES_BDNB_COMMUNE = ",".join(
    [
        "batiment_groupe_id", "code_commune_insee", "annee_construction", "hauteur_mean", "nb_niveau", "nb_log",
        "usage_principal_bdnb_open", "classe_bilan_dpe", "mat_mur_txt", "mat_toit_txt", "alea_argile",
        "surface_emprise_sol", "longitude", "latitude",
    ]
)
COLONNES_BDNB_BATIMENT = ",".join(
    [
        "batiment_groupe_id", "libelle_adr_principale_ban", "code_commune_insee", "annee_construction", "hauteur_mean",
        "nb_niveau", "nb_log", "usage_principal_bdnb_open", "usage_niveau_1_txt", "s_geom_groupe", "surface_emprise_sol",
        "classe_bilan_dpe", "mat_mur_txt", "mat_toit_txt", "type_vitrage", "type_energie_chauffage",
        "type_installation_chauffage", "type_ventilation", "alea_argile", "alea_radon", "longitude", "latitude", "geom_groupe",
    ]
)

bilan: dict[str, Any] = {"debut": maintenant_iso(), "sources": {}, "echecs": []}


def noter(source: str, ok: bool, detail: str = "") -> None:
    bilan["sources"].setdefault(source, {"ok": 0, "echec": 0})
    bilan["sources"][source]["ok" if ok else "echec"] += 1
    if not ok:
        bilan["echecs"].append(f"{source} : {detail}")


def collecter_adresse(a: dict[str, Any]) -> None:
    id_, insee, lat, lon = a["id"], a["insee"], a["lat"], a["lon"]
    journal(f"\n■ {a['adresse']}")

    # 1. Base Adresse Nationale
    p = telecharger(RAW / "ban" / f"{id_}.json", GEOPF, {"q": a["adresse"], "limit": 1, "index": "address"}, timeout=20)
    noter("BAN", p is not None, a["adresse"])
    journal(f"  BAN : {'ok' if p else 'indisponible'}")

    # 2. Commune
    p = telecharger(
        RAW / "commune" / f"{insee}.json",
        f"{GEOAPI}/{insee}",
        {"fields": "nom,code,codesPostaux,population,surface,centre,departement", "format": "json"},
        timeout=20,
    )
    noter("geo.api.gouv.fr", p is not None, insee)

    # 3. Géorisques
    latlon = f"{lon},{lat}"
    g = RAW / "georisques" / id_
    requetes = {
        "rga": (f"{GEORISQUES}/rga", {"latlon": latlon}),
        "risques": (f"{GEORISQUES}/gaspar/risques", {"code_insee": insee}),
        "radon": (f"{GEORISQUES}/radon", {"code_insee": insee}),
        "sismicite": (f"{GEORISQUES}/zonage_sismique", {"code_insee": insee}),
        "mvt_1km": (f"{GEORISQUES}/mvt", {"latlon": latlon, "rayon": 1000, "page": 1, "page_size": 100}),
        "cavites_1km": (f"{GEORISQUES}/cavites", {"latlon": latlon, "rayon": 1000, "page": 1, "page_size": 100}),
    }
    for nom, (url, params) in requetes.items():
        chemin = g / f"{nom}.json"
        p = telecharger(chemin, url, params, timeout=20)
        if p is None and nom == "rga":
            # Point hors zone d'exposition : l'API répond 200 sans contenu. On le note explicitement.
            if not chemin.exists():
                chemin.parent.mkdir(parents=True, exist_ok=True)
        noter("Géorisques", p is not None or (nom == "rga"), f"{nom} {insee}")
    # L'API renvoie un corps vide (HTTP 200) quand le point n'est pas dans une zone d'exposition aux argiles.
    rga = g / "rga.json"
    if not rga.exists() or rga.stat().st_size == 0:
        try:
            import requests

            r = requests.get(f"{GEORISQUES}/rga", params={"latlon": latlon}, timeout=20)
            if r.status_code == 200:
                contenu = r.text.strip() or '{"codeExposition": "0", "exposition": "Pas d\'exposition connue (réponse vide de l\'API)"}'
                rga.write_text(contenu, encoding="utf-8")
                from commun import aujourd_hui

                (g / "rga.json.meta.json").write_text(
                    f'{{"url": "{r.url}", "date_extraction": "{aujourd_hui()}"}}', encoding="utf-8"
                )
        except Exception as e:  # réseau coupé : on garde l'absence
            noter("Géorisques", False, f"rga {e}")
    # Arrêtés CatNat : toutes les pages
    page = 1
    while True:
        p = telecharger(
            g / f"catnat_p{page}.json",
            f"{GEORISQUES}/gaspar/catnat",
            {"code_insee": insee, "page": page, "page_size": 100},
            timeout=25,
        )
        noter("Géorisques", p is not None, f"catnat p{page}")
        d = lire_json(p, {})
        total_pages = int(d.get("total_pages") or 1) if isinstance(d, dict) else 1
        if p is None or page >= total_pages or page >= 20:
            break
        page += 1
    journal(f"  Géorisques : argiles, CatNat ({page} page(s)), radon, sismicité, mouvements de terrain, cavités")

    # 4. Open-Meteo : projections CMIP6 (7 modèles) et historique ERA5
    p = telecharger(
        RAW / "climat" / f"{id_}_cmip6.json",
        CLIMAT,
        {
            # 2016-2050 et 2 variables : l'API compte une requête longue comme plusieurs appels (poids ~1 300 ici).
            # Le passé (1990-2025) vient de l'historique ERA5, plus fiable qu'une simulation pour les années écoulées.
            "latitude": lat, "longitude": lon, "start_date": "2016-01-01", "end_date": "2050-12-31",
            "models": ",".join(MODELES_CMIP6),
            "daily": "temperature_2m_max,temperature_2m_min",
            "timezone": "Europe/Paris",
        },
        timeout=120,
    )
    noter("Open-Meteo Climate", p is not None, id_)
    # Les mêmes modèles sur 1990-2015 (simulation du climat passé) : la tendance est calculée sur 1990-2050
    # avec une série homogène (modèles seulement). Requête séparée pour rester sous la limite horaire de l'API ;
    # si elle échoue, l'analyse se contente de 2016-2050 et le dit.
    ph = telecharger(
        RAW / "climat" / f"{id_}_cmip6_hist.json",
        CLIMAT,
        {
            "latitude": lat, "longitude": lon, "start_date": "1990-01-01", "end_date": "2015-12-31",
            "models": ",".join(MODELES_CMIP6),
            "daily": "temperature_2m_max,temperature_2m_min",
            "timezone": "Europe/Paris",
        },
        timeout=120,
    )
    noter("Open-Meteo Climate", ph is not None, f"{id_} 1990-2015")
    p2 = telecharger(
        RAW / "climat" / f"{id_}_era5.json",
        ARCHIVE,
        {
            "latitude": lat, "longitude": lon, "start_date": "1990-01-01", "end_date": "2025-12-31",
            "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum", "timezone": "Europe/Paris",
        },
        timeout=120,
    )
    noter("Open-Meteo Historical", p2 is not None, id_)
    journal(f"  Open-Meteo : projections CMIP6 {'ok' if p else 'indisponibles'} (1990-2015 : {'ok' if ph else 'indisponible'}), "
            f"historique ERA5 {'ok' if p2 else 'indisponible'}")

    # 5. BDNB : le bâtiment à l'adresse
    rel = telecharger(
        RAW / "bdnb" / f"adresse_{id_}.json",
        f"{BDNB}/rel_batiment_groupe_adresse",
        {"cle_interop_adr": f"eq.{a['ban_id']}", "limit": 10},
        timeout=30,
    )
    rel_json = lire_json(rel, [])
    if rel_json:
        bg = rel_json[0].get("batiment_groupe_id")
        p = telecharger(
            RAW / "bdnb" / f"batiment_{id_}.json",
            f"{BDNB}/batiment_groupe_complet",
            {"batiment_groupe_id": f"eq.{bg}", "select": COLONNES_BDNB_BATIMENT, "limit": 1},
            timeout=30,
        )
        noter("BDNB", p is not None, f"bâtiment {bg}")
        journal(f"  BDNB : bâtiment {bg}")
    else:
        noter("BDNB", False, f"aucun bâtiment pour l'adresse {a['ban_id']}")
        journal("  BDNB : aucun bâtiment trouvé pour cette adresse")

    # 6. DVF : ventes de la commune, 5 dernières années disponibles
    n = 0
    for annee in ANNEES_DVF:
        p = telecharger(
            RAW / "dvf" / f"{insee}_{annee}.csv",
            f"{DVF}/{annee}/communes/{a['departement']}/{insee}.csv",
            timeout=60,
            binaire=True,
            accepter_404=True,
        )
        n += p is not None
        noter("DVF", p is not None, f"{insee} {annee}")
    journal(f"  DVF : {n}/{len(ANNEES_DVF)} années")


def collecter_bdnb_commune(insee: str, commune: str) -> None:
    """Tous les bâtiments résidentiels collectifs de la commune (pagination de 10 lignes, mise en cache page par page)."""
    dossier = RAW / "bdnb" / insee
    dossier.mkdir(parents=True, exist_ok=True)
    fin = dossier / "_complet.json"
    if fin.exists():
        etat = lire_json(fin, {})
        journal(f"  BDNB {commune} : {etat.get('lignes', '?')} bâtiments déjà en cache")
        return
    debut = time.time()
    offset = 0
    lignes = 0
    while True:
        chemin = dossier / f"p{offset:06d}.json"
        deja = chemin.exists()
        p = telecharger(
            chemin,
            f"{BDNB}/batiment_groupe_complet",
            {
                "code_commune_insee": f"eq.{insee}",
                "usage_principal_bdnb_open": "eq.Résidentiel collectif",
                "select": COLONNES_BDNB_COMMUNE,
                "order": "batiment_groupe_id",
                "limit": 10,
                "offset": offset,
            },
            timeout=40,
            essais=4,
        )
        if p is None:
            noter("BDNB", False, f"{insee} offset {offset}")
            journal(f"  BDNB {commune} : arrêt à {lignes} bâtiments (source indisponible), on continue avec ces données")
            break
        page = lire_json(p, [])
        lignes += len(page)
        if len(page) < 10:
            ecrire_json(fin, {"lignes": lignes, "date": maintenant_iso()})
            break
        offset += 10
        if offset % 500 == 0:
            journal(f"    … {commune} : {lignes} bâtiments")
        if not deja:
            time.sleep(BDNB_PAUSE_S)
        if (time.time() - debut) / 60 > BDNB_MAX_MINUTES:
            journal(f"  BDNB {commune} : budget de {BDNB_MAX_MINUTES:.0f} min atteint à {lignes} bâtiments (la suite sera reprise au prochain lancement)")
            break
    noter("BDNB", True, f"{insee} : {lignes} bâtiments")
    journal(f"  BDNB {commune} : {lignes} bâtiments résidentiels collectifs")


def main() -> None:
    journal("=== 1/4 Collecte des données publiques ===")
    for a in ADRESSES:
        collecter_adresse(a)
    journal("\n■ BDNB : bâtiments résidentiels collectifs des communes d'étude")
    for a in ADRESSES:
        collecter_bdnb_commune(a["insee"], a["commune"])
    bilan["fin"] = maintenant_iso()
    ecrire_json(RAW / "_collecte.json", bilan)
    nb_echecs = len(bilan["echecs"])
    journal(f"\nCollecte terminée ({nb_echecs} échec(s) signalé(s), voir datamining/raw/_collecte.json)")


if __name__ == "__main__":
    main()
