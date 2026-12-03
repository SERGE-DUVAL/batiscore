"""
Outils communs du datamining BatiScore : chemins, adresses de démonstration, accès HTTP avec cache.

Règle d'or du projet : aucun chiffre n'est inventé. Toute donnée réelle est téléchargée depuis
une source publique, enregistrée telle quelle dans datamining/raw/ avec sa date d'extraction,
puis réutilisée lors des exécutions suivantes (le cache évite de re-solliciter les API).
"""
from __future__ import annotations

import json
import sys
import time
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

import requests

# La console Windows n'est pas toujours en UTF-8 : on force l'encodage pour les accents.
for flux in (sys.stdout, sys.stderr):
    try:
        flux.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[attr-defined]
    except Exception:
        pass

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_DM = RACINE / "datamining"
RAW = DOSSIER_DM / "raw"
PREP = RAW / "prep"
PUBLIC_DATA = RACINE / "public" / "data"
DOCS = RACINE / "docs"
FIGURES = DOCS / "figures"
RAPPORT = DOCS / "Rapport_Datamining_BatiScore.docx"

for d in (RAW, PREP, PUBLIC_DATA, FIGURES):
    d.mkdir(parents=True, exist_ok=True)

USER_AGENT = "BatiScore-datamining/1.0 (projet etudiant, usage pedagogique)"

# ---------------------------------------------------------------------------
# Les 3 adresses de démonstration (géocodées via la Géoplateforme IGN le 03/12/2026)
# ---------------------------------------------------------------------------
ADRESSES: list[dict[str, Any]] = [
    {
        "id": "lilas",
        "nom": "12 rue des Lilas",
        "adresse": "12 rue des Lilas, 93100 Montreuil",
        "commune": "Montreuil",
        "insee": "93048",
        "departement": "93",
        "lat": 48.869532,
        "lon": 2.43109,
        "ban_id": "93048_5160_00012",
        # Caractéristiques de l'immeuble de démonstration (simulées, cahier des charges § 4.1)
        "demo": {
            "annee": 1965, "niveaux": 6, "nb_log": 21, "dpe": "E", "argile_cahier": "moyen",
            "isolation_toit": 10, "toit_sombre": True, "toit_bitume": True, "protections": False,
            "vitrage_ancien": True, "ventilation": "naturelle", "colonnes_isolees": False,
            "ensoleillement": 92, "ilot": 78, "vegetation": 9, "materiau": "BETON", "toit_terrasse": True,
            "j35": {"2025": 6, "2030": 11, "2050": 24}, "n20": {"2025": 9, "2030": 17, "2050": 38},
            "gel": {"2025": 22, "2030": 16, "2050": 9},
        },
    },
    {
        "id": "jaures",
        "nom": "45 avenue Jean Jaurès",
        "adresse": "45 avenue Jean Jaurès, 92140 Clamart",
        "commune": "Clamart",
        "insee": "92023",
        "departement": "92",
        "lat": 48.803061,
        "lon": 2.265237,
        "ban_id": "92023_4730_00045",
        "demo": {
            "annee": 1985, "niveaux": 4, "nb_log": 15, "dpe": "D", "argile_cahier": "fort",
            "isolation_toit": 50, "toit_sombre": False, "toit_bitume": False, "protections": True,
            "vitrage_ancien": False, "ventilation": "simple_flux", "colonnes_isolees": True,
            "ensoleillement": 70, "ilot": 52, "vegetation": 24, "materiau": "BETON", "toit_terrasse": False,
            "j35": {"2025": 4, "2030": 8, "2050": 19}, "n20": {"2025": 5, "2030": 11, "2050": 27},
            "gel": {"2025": 26, "2030": 19, "2050": 11},
        },
    },
    {
        "id": "parc",
        "nom": "8 rue du Parc",
        "adresse": "8 rue du Parc, 78000 Versailles",
        "commune": "Versailles",
        "insee": "78646",
        "departement": "78",
        # Meilleur résultat de la Base Adresse Nationale : « 8 Rue du Parc de Clagny »
        "lat": 48.809572,
        "lon": 2.140255,
        "ban_id": "78646_2171_00008",
        "demo": {
            "annee": 2005, "niveaux": 3, "nb_log": 12, "dpe": "C", "argile_cahier": "faible",
            "isolation_toit": 80, "toit_sombre": False, "toit_bitume": False, "protections": True,
            "vitrage_ancien": False, "ventilation": "hygro", "colonnes_isolees": True,
            "ensoleillement": 55, "ilot": 30, "vegetation": 41, "materiau": "BETON", "toit_terrasse": True,
            "j35": {"2025": 3, "2030": 6, "2050": 15}, "n20": {"2025": 2, "2030": 6, "2050": 18},
            "gel": {"2025": 30, "2030": 23, "2050": 14},
        },
    },
]

MODELES_CMIP6 = [
    "CMCC_CM2_VHR4", "FGOALS_f3_H", "HiRAM_SIT_HR", "MRI_AGCM3_2_S",
    "EC_Earth3P_HR", "MPI_ESM1_2_XR", "NICAM16_8S",
]

# Fenêtres de calcul des indicateurs futurs (moyennes annuelles)
FENETRES = {"2025": (2016, 2035), "2030": (2021, 2040), "2050": (2041, 2050)}
REFERENCE = (1991, 2020)

ANNEES_DVF = [2021, 2022, 2023, 2024, 2025]


def journal(message: str) -> None:
    print(message, flush=True)


def aujourd_hui() -> str:
    return date.today().isoformat()


def maintenant_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


# ---------------------------------------------------------------------------
# Accès HTTP avec cache disque
# ---------------------------------------------------------------------------
_session: requests.Session | None = None


def session() -> requests.Session:
    global _session
    if _session is None:
        _session = requests.Session()
        _session.headers.update({"User-Agent": USER_AGENT, "Accept": "application/json"})
    return _session


def _meta_path(chemin: Path) -> Path:
    return chemin.with_name(chemin.name + ".meta.json")


def lire_meta(chemin: Path) -> dict[str, Any]:
    m = _meta_path(chemin)
    if m.exists():
        try:
            return json.loads(m.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def date_extraction(chemin: Path) -> str | None:
    meta = lire_meta(chemin)
    return meta.get("date_extraction")


def telecharger(
    chemin: Path,
    url: str,
    params: dict[str, Any] | None = None,
    *,
    headers: dict[str, str] | None = None,
    timeout: float = 60,
    essais: int = 3,
    binaire: bool = False,
    forcer: bool = False,
    accepter_404: bool = False,
) -> Path | None:
    """
    Télécharge `url` vers `chemin` sauf si le fichier existe déjà (cache).
    Retourne le chemin, ou None si la source n'a pas répondu (l'appelant décide quoi faire).
    Une méta-donnée `<fichier>.meta.json` garde l'URL et la date d'extraction.
    """
    if chemin.exists() and chemin.stat().st_size > 0 and not forcer:
        return chemin
    chemin.parent.mkdir(parents=True, exist_ok=True)
    derniere_erreur = ""
    for tentative in range(1, essais + 1):
        try:
            r = session().get(url, params=params, headers=headers, timeout=timeout)
            if r.status_code == 404 and accepter_404:
                return None
            if r.status_code == 429:
                attente = float(r.headers.get("Retry-After", "5") or 5)
                derniere_erreur = f"HTTP 429 : limite de débit de la source ({r.text[:120]})"
                if attente > 120:
                    # Inutile d'insister : la source demande d'attendre longtemps. On abandonne proprement.
                    derniere_erreur += f", nouvel essai possible dans {attente / 60:.0f} min"
                    break
                journal(f"    … limite de débit atteinte, pause de {attente:.0f} s")
                time.sleep(attente)
                continue
            if r.status_code >= 400:
                derniere_erreur = f"HTTP {r.status_code} : {r.text[:160]}"
                if r.status_code < 500:
                    break
                time.sleep(1.5 * tentative)
                continue
            if binaire:
                chemin.write_bytes(r.content)
            else:
                chemin.write_text(r.text, encoding="utf-8")
            _meta_path(chemin).write_text(
                json.dumps(
                    {"url": r.url, "date_extraction": aujourd_hui(), "horodatage": maintenant_iso(), "octets": len(r.content)},
                    ensure_ascii=False,
                    indent=1,
                ),
                encoding="utf-8",
            )
            return chemin
        except requests.RequestException as e:
            derniere_erreur = f"{type(e).__name__} : {e}"
            time.sleep(1.5 * tentative)
    journal(f"    ⚠ échec du téléchargement ({derniere_erreur}) : {url}")
    return None


def lire_json(chemin: Path | None, defaut: Any = None) -> Any:
    if chemin is None or not chemin.exists():
        return defaut
    try:
        texte = chemin.read_text(encoding="utf-8").strip()
        if not texte:
            return defaut
        return json.loads(texte)
    except Exception:
        return defaut


def ecrire_json(chemin: Path, objet: Any, compact: bool = False) -> None:
    chemin.parent.mkdir(parents=True, exist_ok=True)
    if compact:
        chemin.write_text(json.dumps(objet, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    else:
        chemin.write_text(json.dumps(objet, ensure_ascii=False, indent=1), encoding="utf-8")


def adresse(id_: str) -> dict[str, Any]:
    for a in ADRESSES:
        if a["id"] == id_:
            return a
    raise KeyError(id_)


def distance_m(lat1, lon1, lat2, lon2):
    """Distance approchée en mètres (projection équirectangulaire, suffisante à l'échelle d'une commune)."""
    import numpy as np

    lat1 = np.asarray(lat1, dtype=float)
    lon1 = np.asarray(lon1, dtype=float)
    k = 111_320.0
    dx = (np.asarray(lon2, dtype=float) - lon1) * k * np.cos(np.radians((lat1 + np.asarray(lat2, dtype=float)) / 2))
    dy = (np.asarray(lat2, dtype=float) - lat1) * 110_540.0
    return np.sqrt(dx * dx + dy * dy)
