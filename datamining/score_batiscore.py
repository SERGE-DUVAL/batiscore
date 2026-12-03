"""
Le score BatiScore (cahier des charges § 5.1), porté en Python pour le classement de vulnérabilité.

Dans l'application, le score utilise les caractéristiques précises de l'immeuble. Ici, pour les milliers
d'immeubles de la BDNB, certaines caractéristiques sont estimées à partir de variables connues (règles
d'approximation documentées ci-dessous). Ce n'est PAS un modèle prédictif : ce sont des règles de calcul.
"""
from __future__ import annotations

POIDS = {"toit": 0.25, "facades": 0.20, "ventilation": 0.15, "environnement": 0.20, "avenir": 0.20}
ARGILE_POINTS = {0: 5, 1: 10, 2: 25, 3: 38}  # nul (hypothèse : 5), faible, moyen, fort
ISOLATION_PAR_DPE = {1: 85, 2: 75, 3: 60, 4: 45, 5: 25, 6: 15, 7: 5}


def lettre(score: float) -> str:
    return "A" if score < 20 else "B" if score < 40 else "C" if score < 55 else "D" if score < 70 else "E"


def borner(x: float) -> float:
    return max(0.0, min(100.0, x))


def score(
    *,
    isolation_toit: float,
    ensoleillement: float,
    protections: bool,
    vitrage_ancien: bool,
    ventilation: str,
    ilot: float,
    vegetation: float,
    j35: float,
    n20: float,
    argile_num: int,
    colonnes_isolees: bool,
    indice_annee: int = 0,
) -> dict[str, float]:
    toit = borner((100 - isolation_toit) * 0.5 + ensoleillement * 0.3)
    facades = borner((35 if protections else 62) + (8 if vitrage_ancien else 0))
    vent = {"naturelle": 62, "simple_flux": 48, "hygro": 30}[ventilation]
    env = borner(ilot * 0.5 + (100 - vegetation) * 0.3)
    avenir = borner(j35 * 1.1 + n20 * 0.6 + ARGILE_POINTS[int(argile_num)] * (1 + 0.25 * indice_annee) + (0 if colonnes_isolees else 8))
    total = toit * POIDS["toit"] + facades * POIDS["facades"] + vent * POIDS["ventilation"] + env * POIDS["environnement"] + avenir * POIDS["avenir"]
    return {"toit": toit, "facades": facades, "ventilation": vent, "environnement": env, "avenir": avenir, "score": total}


def score_batiment_bdnb(annee: float, dpe_num: float, argile_num: int, *, ensoleillement: float, ilot: float,
                        vegetation: float, j35: float, n20: float, indice_annee: int = 0) -> float:
    """Règles d'approximation pour un immeuble de la BDNB (caractéristiques inconnues estimées)."""
    annee = float(annee)
    ventilation = "naturelle" if annee < 1982 else "simple_flux" if annee < 2006 else "hygro"
    return score(
        isolation_toit=ISOLATION_PAR_DPE.get(int(round(dpe_num)), 25),
        ensoleillement=ensoleillement,
        protections=annee >= 2001,
        vitrage_ancien=annee < 1975 and dpe_num >= 5,
        ventilation=ventilation,
        ilot=ilot,
        vegetation=vegetation,
        j35=j35,
        n20=n20,
        argile_num=int(argile_num),
        colonnes_isolees=annee >= 1975,
        indice_annee=indice_annee,
    )["score"]
