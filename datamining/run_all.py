"""
Pipeline complet du datamining CasaScore (CRISP-DM) : `npm run datamining`.

  1. 01_collecte.py      — données publiques réelles, mises en cache dans datamining/raw/
  2. 02_preparation.py   — nettoyage, imputation, valeurs aberrantes, indicateurs
  3. 03_analyses.py      — tendances, clustering, jumeaux, classement, CatNat, valeur verte
                           → public/data/*.json (cache de l'application) et docs/figures/*.png
  4. 04_rapport_word.py  — docs/Rapport_Datamining_BatiScore.docx

Relancer ne re-télécharge rien : les réponses des API sont réutilisées depuis le cache.
Option : `python datamining/run_all.py --sans-collecte` pour repartir uniquement des données déjà en cache.
"""
from __future__ import annotations

import importlib
import subprocess
import sys
import time
from pathlib import Path

DOSSIER = Path(__file__).resolve().parent
ETAPES = ["01_collecte.py", "02_preparation.py", "03_analyses.py", "04_rapport_word.py"]
MODULES = {"pandas": "pandas", "numpy": "numpy", "sklearn": "scikit-learn", "scipy": "scipy",
           "matplotlib": "matplotlib", "docx": "python-docx", "requests": "requests"}


def verifier_dependances() -> None:
    manquants = []
    for module, paquet in MODULES.items():
        try:
            importlib.import_module(module)
        except ImportError:
            manquants.append(paquet)
    if manquants:
        print("Il manque des librairies Python : " + ", ".join(manquants))
        print("Installez-les avec :  pip install -r datamining/requirements.txt")
        sys.exit(1)


def main() -> None:
    for flux in (sys.stdout, sys.stderr):
        try:
            flux.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[attr-defined]
        except Exception:
            pass
    verifier_dependances()
    etapes = ETAPES[1:] if "--sans-collecte" in sys.argv else ETAPES
    debut = time.time()
    for etape in etapes:
        t0 = time.time()
        r = subprocess.run([sys.executable, str(DOSSIER / etape)], cwd=DOSSIER.parent, env={**__import__("os").environ, "PYTHONIOENCODING": "utf-8"})
        if r.returncode != 0:
            print(f"\n✗ L’étape {etape} a échoué (code {r.returncode}).")
            sys.exit(r.returncode)
        print(f"✓ {etape} ({time.time() - t0:.0f} s)\n", flush=True)
    print(f"Datamining terminé en {time.time() - debut:.0f} s.")
    print("  • Cache de l’application : public/data/*.json")
    print("  • Graphiques : docs/figures/*.png")
    print("  • Rapport : docs/Rapport_Datamining_BatiScore.docx")


if __name__ == "__main__":
    main()
