/**
 * État partagé de la scène éclatée, lu à chaque image (useFrame) sans provoquer de rendu React :
 * - l'écartement affiché, qui rejoint la cible (prop `eclatement`) en 1,2 s avec easing (contrat.ts) ;
 * - la transition avant → après travaux (1 s) ;
 * - la couche isolée et la couche survolée ;
 * - la boîte de l'immeuble à l'écran et les lignes d'appel, réparties sans chevauchement.
 */
import { createContext, useContext } from 'react'
import { DUREE_ECLATEMENT, easing, type IdCouche } from '../contrat'

export interface Animation {
  depart: number
  cible: number
  /** Début de l'animation, en secondes (performance.now() / 1000). */
  t0: number
  duree: number
}

export function maintenant(): number {
  return performance.now() / 1000
}

export function creerAnimation(valeur: number, duree: number): Animation {
  return { depart: valeur, cible: valeur, t0: -1e9, duree }
}

/** Valeur affichée à l'instant t (courbe d'easing du contrat). */
export function valeurAnimation(a: Animation, t: number): number {
  const p = (t - a.t0) / a.duree
  if (p >= 1) return a.cible
  if (p <= 0) return a.depart
  return a.depart + (a.cible - a.depart) * easing(p)
}

export function animationEnCours(a: Animation, t: number): boolean {
  return t - a.t0 < a.duree
}

/**
 * Nouvelle cible. Pendant une animation, un petit changement (curseur qu'on fait glisser) met seulement
 * la cible à jour, sans repartir de zéro : le mouvement reste fluide et suit le doigt.
 */
export function cibler(a: Animation, cible: number, t: number): void {
  if (cible === a.cible) return
  const p = (t - a.t0) / a.duree
  if (p > 0 && p < 1 && Math.abs(cible - a.cible) * easing(p) < 0.05) {
    a.cible = cible
    return
  }
  a.depart = valeurAnimation(a, t)
  a.cible = cible
  a.t0 = t
}

/** Boîte de l'immeuble à l'écran (pixels du canvas), recalculée à chaque image par le cadrage. */
export interface Ecran {
  gauche: number
  droite: number
  haut: number
  bas: number
  /** Bord droit de la cote de hauteur et de son texte : les lignes d'appel de droite passent au-delà. */
  droiteCotes: number
  largeur: number
  hauteur: number
  pret: boolean
}

/** Ligne d'appel d'une zone : côté, hauteur voulue et hauteur attribuée (pixels) après répartition. */
export interface Appel {
  cote: 1 | -1
  yVoulu: number
  yPlace: number
  /** Hauteur de l'étiquette (pixels), pour l'écart minimal entre deux étiquettes. */
  hauteur: number
  actif: boolean
}

export interface EtatScene {
  eclatement: Animation
  /** 0 = avant travaux, 1 = après travaux. */
  travaux: Animation
  isolee: IdCouche | null
  survolee: IdCouche | null
  ecran: Ecran
  appels: Appel[]
}

export function creerEtatScene(apresTravaux: boolean): EtatScene {
  return {
    // L'immeuble s'ouvre à l'arrivée : on part de la vue assemblée.
    eclatement: creerAnimation(0, DUREE_ECLATEMENT),
    travaux: creerAnimation(apresTravaux ? 1 : 0, 1),
    isolee: null,
    survolee: null,
    ecran: { gauche: 0, droite: 0, haut: 0, bas: 0, droiteCotes: 0, largeur: 1, hauteur: 1, pret: false },
    appels: [],
  }
}

const _liste: Appel[] = []
const parHauteur = (p: Appel, q: Appel) => p.yVoulu - q.yVoulu

/**
 * Répartit les étiquettes de chaque côté pour qu'elles ne se chevauchent pas : on les trie par hauteur voulue,
 * on les pousse vers le bas si besoin, puis on remonte celles qui dépasseraient du cadre.
 */
export function repartirAppels(appels: Appel[], haut: number, bas: number, marge: number): void {
  for (let c = -1; c <= 1; c += 2) {
    _liste.length = 0
    for (let i = 0; i < appels.length; i++) if (appels[i].actif && appels[i].cote === c) _liste.push(appels[i])
    if (_liste.length === 0) continue
    _liste.sort(parHauteur)
    let y = -Infinity
    let hPrec = 0
    for (let i = 0; i < _liste.length; i++) {
      const a = _liste[i]
      a.yPlace = Math.max(a.yVoulu, haut + a.hauteur / 2, y + (hPrec + a.hauteur) / 2 + marge)
      y = a.yPlace
      hPrec = a.hauteur
    }
    let limite = Infinity
    let hSuiv = 0
    for (let i = _liste.length - 1; i >= 0; i--) {
      const a = _liste[i]
      a.yPlace = Math.min(a.yPlace, bas - a.hauteur / 2, limite - (hSuiv + a.hauteur) / 2 - marge)
      limite = a.yPlace
      hSuiv = a.hauteur
    }
  }
  _liste.length = 0
}

export const ContexteScene = createContext<EtatScene | null>(null)

/**
 * Les étiquettes <Html> (drei) créent chacune une racine React : on ne les monte qu'après la première image,
 * hors du montage synchrone du canvas (sinon React signale un démontage pendant un rendu en mode strict).
 */
export const ContexteHtmlPret = createContext(false)

export function useHtmlPret(): boolean {
  return useContext(ContexteHtmlPret)
}

export function useEtatScene(): EtatScene {
  const c = useContext(ContexteScene)
  if (!c) throw new Error('useEtatScene doit être utilisé dans la vue éclatée')
  return c
}

/** Lissage exponentiel indépendant du nombre d'images par seconde. */
export function lisser(courant: number, cible: number, vitesse: number, dt: number): number {
  return courant + (cible - courant) * (1 - Math.exp(-vitesse * Math.min(dt, 0.1)))
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Intensité d'une zone à l'écran : un risque corrigé par les travaux ne garde qu'un halo pâle (ni cœur rose, ni arêtes en faute). */
export function intensiteAffichee(zone: { corrige: boolean; intensite: number }): number {
  return zone.corrige ? Math.min(zone.intensite, 0.2) : zone.intensite
}

/** Intensité visuelle d'une zone (0–1) : accentue les écarts entre années et scénarios. */
export function intensiteVisuelle(i: number): number {
  return Math.max(0, Math.min(1, (i - 0.28) / 0.62))
}
