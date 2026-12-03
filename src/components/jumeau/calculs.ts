/**
 * Calculs de la page « Jumeau interactif » pour une année civile continue (barre des années 2025 → 2050) :
 * valeurs interpolées entre les horizons du moteur (2025, 2030, 2050). Rien n'est inventé ici : tout vient
 * du moteur de calcul (engine.ts) et du contrat 3D (three/contrat.ts).
 */
import { lettre, risques, scoreAnneeCivile, scoreLot } from '../../engine'
import { ANNEE_MAX, ANNEE_MIN, degrade, encadrerAnnee, valeurLotAnnee, type EtatImmeuble } from '../../three/contrat'
import type { Affinage, Immeuble, Lettre, Lot, Risques, Scenario, SolutionId } from '../../types'

/** Les quatre vues de la page. */
export type Vue = 'immeuble' | 'points-faibles' | 'etat' | 'climat'

/** Vues qui utilisent la vue 3D réaliste (Building3D). */
export type VueRealiste = Exclude<Vue, 'points-faibles'>

export const CLE_RISQUE: Record<Scenario, keyof Risques> = { canicule: 'chaleur', froid: 'froid', secheresse: 'secheresse', orage: 'orage' }

function melange(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** Année ramenée dans la barre (2025–2050) ; une valeur non numérique donne 2025. */
export function borneAnnee(x: number): number {
  if (!Number.isFinite(x)) return ANNEE_MIN
  return Math.min(ANNEE_MAX, Math.max(ANNEE_MIN, x))
}

/** Année au dixième (pas de la barre). */
export function quantifierAnnee(x: number): number {
  return Math.round(borneAnnee(x) * 10) / 10
}

/** Année affichée (entière) : 2037,4 → 2037. */
export function anneeAffichee(x: number): number {
  return Math.round(borneAnnee(x))
}

/** Position (0–1) d'une année sur la barre. */
export function positionAnnee(x: number): number {
  return (borneAnnee(x) - ANNEE_MIN) / (ANNEE_MAX - ANNEE_MIN)
}

/** Couleurs de la barre des années : vert (2025) → jaune → orange → rouge (2050). */
export const ARRETS_ANNEES: Array<[number, string]> = [
  [2025, '#16a34a'],
  [2031, '#84cc16'],
  [2036, '#eab308'],
  [2042, '#f97316'],
  [2050, '#dc2626'],
]
/** Mêmes teintes, assez foncées pour un texte sur fond clair (contraste AA). */
const ARRETS_TEXTE_CLAIR: Array<[number, string]> = [
  [2025, '#15803d'],
  [2031, '#4d7c0f'],
  [2036, '#a16207'],
  [2042, '#c2410c'],
  [2050, '#b91c1c'],
]
/** Mêmes teintes, assez claires pour un texte sur fond sombre. */
const ARRETS_TEXTE_SOMBRE: Array<[number, string]> = [
  [2025, '#4ade80'],
  [2031, '#a3e635'],
  [2036, '#facc15'],
  [2042, '#fb923c'],
  [2050, '#ff5c7a'],
]

export function couleurAnnee(x: number): string {
  return degrade(ARRETS_ANNEES, borneAnnee(x))
}

export function couleurTexteAnnee(x: number, sombre = false): string {
  return degrade(sombre ? ARRETS_TEXTE_SOMBRE : ARRETS_TEXTE_CLAIR, borneAnnee(x))
}

/** Dégradé CSS de toute la barre (la partie remplie en montre le début, jusqu'au pouce). */
export const DEGRADE_ANNEES = `linear-gradient(90deg, ${ARRETS_ANNEES.map(([an, c]) => `${c} ${(positionAnnee(an) * 100).toFixed(1)}%`).join(', ')})`

/** Scores de risque (0–100) pour une année civile, interpolés entre les deux horizons encadrants. */
export function risquesAnnee(b: Immeuble, x: number, travaux?: SolutionId[], affinage?: Affinage): Risques {
  const { avant, apres, t } = encadrerAnnee(borneAnnee(x))
  const ra = risques(b, avant, travaux, affinage)
  const rb = risques(b, apres, travaux, affinage)
  return {
    chaleur: melange(ra.chaleur, rb.chaleur, t),
    froid: melange(ra.froid, rb.froid, t),
    secheresse: melange(ra.secheresse, rb.secheresse, t),
    orage: melange(ra.orage, rb.orage, t),
  }
}

/** Note A–E de l'immeuble pour une année civile. */
export function lettreImmeubleAnnee(b: Immeuble, x: number, travaux?: SolutionId[]): Lettre {
  return lettre(scoreAnneeCivile(b, borneAnnee(x), travaux))
}

/** Note A–E d'un logement pour une année civile (score interpolé entre les horizons). */
export function lettreLotAnnee(b: Immeuble, lot: Lot, x: number, travaux?: SolutionId[]): Lettre {
  const { avant, apres, t } = encadrerAnnee(borneAnnee(x))
  return lettre(melange(scoreLot(b, lot, avant, travaux), scoreLot(b, lot, apres, travaux), t))
}

/** Température dans le logement en canicule, pour une année civile. */
export function tempCaniculeAnnee(b: Immeuble, lot: Lot, x: number, travaux?: SolutionId[]): number {
  return valeurLotAnnee(b, lot, 'canicule', borneAnnee(x), travaux).valeur
}

/** « rez-de-chaussée », « 1er étage », « 6e étage ». */
export function nomEtage(n: number): string {
  return n === 0 ? 'rez-de-chaussée' : `${n}${n === 1 ? 'er' : 'e'} étage`
}

/** Logement le plus chaud du dernier étage en canicule (celui que la phrase clé montre du doigt). */
export function lotLePlusChaud(b: Immeuble, lots: Lot[], x: number): Lot | undefined {
  const dernier = lots.filter((l) => l.etage === b.niveaux)
  let choix: Lot | undefined
  let max = -Infinity
  for (const l of dernier.length ? dernier : lots) {
    const t = tempCaniculeAnnee(b, l, x)
    if (t > max) {
      max = t
      choix = l
    }
  }
  return choix
}

/** Usure visible moyenne (0–100) : une seule jauge pour le panneau « État de l'immeuble ». */
export function usureGlobale(e: EtatImmeuble): number {
  const v = Object.values(e) as number[]
  return v.length ? (v.reduce((s, x) => s + (Number.isFinite(x) ? x : 0), 0) / v.length) * 100 : 0
}

export type Gravite = 'légère' | 'marquée' | 'grave'

export const COULEURS_GRAVITE: Record<Gravite, string> = {
  légère: '#f59e0b',
  marquée: '#ea580c',
  grave: '#dc2626',
}

/** Couleur d'une intensité de zone de turbulence (0–1) : menthe → rose → rouge fluo. */
export function couleurIntensite(i: number): string {
  return degrade(
    [
      [0, '#5fd3b5'],
      [0.3, '#ff9ec0'],
      [0.6, '#ff3d7f'],
      [1, '#ff1f5a'],
    ],
    Math.max(0, Math.min(1, i)),
  )
}

/** Une zone compte comme « active » (tache bien visible) à partir de cette intensité. */
export const SEUIL_ZONE_ACTIVE = 0.3
