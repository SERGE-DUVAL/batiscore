/**
 * Outils communs des graphiques SVG faits main (pages « Données et analyses » et « Vue assureur ») :
 * échelles linéaires, graduations « rondes », tracés de lignes et d'aires, largeur responsive, palette.
 *
 * Palette (validée avec le script de contrôle des couleurs : séparation daltonisme et contraste) :
 * - chaleur orange, nuits chaudes rose foncé, gel bleu glacier : une couleur par indicateur climatique ;
 * - profils d'immeubles : sarcelle, indigo, ambre, rose (lisibles deux à deux, y compris pour les daltoniens) ;
 * - violet réservé à ce qui est SIMULÉ (comme les badges « Simulé » de l'appli) ;
 * - gris pour le contexte (observations, autres catégories), texte toujours en encre ardoise, jamais en couleur de série.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

export const COULEURS = {
  encre: '#0f172a', // slate-900 : valeurs, titres
  encre2: '#334155', // slate-700 : droites de tendance
  texte2: '#475569', // slate-600 : libellés secondaires
  texte3: '#64748b', // slate-500 : graduations (contraste 4,8:1)
  grille: '#e2e8f0', // slate-200 : grille, filet
  axe: '#cbd5e1', // slate-300 : ligne de base
  zone: '#f8fafc', // slate-50 : fond de la zone « projections »
  gris: '#94a3b8', // slate-400 : marques de contexte
  grisClair: '#cbd5e1',
  teal: '#0d9488',
  tealFonce: '#0f766e',
  chaleur: '#ea580c',
  nuits: '#be123c',
  froid: '#2576e6',
  secheresse: '#a16207',
  simule: '#7c3aed',
  etoile: '#f59e0b',
} as const

/** Couleurs des profils d'immeubles (clusters), dans un ordre fixe : la couleur suit le profil, jamais son rang. */
export const COULEURS_PROFILS = ['#0d9488', '#4f46e5', '#d97706', '#e11d48', '#0891b2', '#65a30d'] as const

export function couleurProfil(id: number): string {
  const n = COULEURS_PROFILS.length
  return COULEURS_PROFILS[((id % n) + n) % n]
}

// ---------------------------------------------------------------------------
// Échelles et graduations
// ---------------------------------------------------------------------------

export interface Echelle {
  (v: number): number
  /** Valeur correspondant à une position en pixels. */
  inverse: (px: number) => number
}

/** Échelle linéaire domaine → plage (pixels). Un domaine nul renvoie le milieu de la plage. */
export function echelle(domaine: readonly [number, number], plage: readonly [number, number]): Echelle {
  const [d0, d1] = domaine
  const [r0, r1] = plage
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0)
  const f = ((v: number) => (k === 0 ? (r0 + r1) / 2 : r0 + (v - d0) * k)) as Echelle
  f.inverse = (px: number) => (k === 0 ? d0 : d0 + (px - r0) / k)
  return f
}

/** Pas « rond » (1, 2, 5 × 10^n) pour environ `cible` intervalles. */
export function pasJoli(etendue: number, cible = 5): number {
  if (!(etendue > 0) || !Number.isFinite(etendue)) return 1
  const brut = etendue / Math.max(1, cible)
  const p = Math.pow(10, Math.floor(Math.log10(brut)))
  const m = brut / p
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p
}

/** Domaine arrondi au pas rond, et graduations correspondantes. */
export function domaineJoli(min: number, max: number, cible = 5): { domaine: [number, number]; graduations: number[]; pas: number } {
  let a = Number.isFinite(min) ? min : 0
  let b = Number.isFinite(max) ? max : 1
  if (b < a) [a, b] = [b, a]
  if (b === a) {
    b = a + 1
  }
  const pas = pasJoli(b - a, cible)
  const d0 = Math.floor(a / pas + 1e-9) * pas
  const d1 = Math.ceil(b / pas - 1e-9) * pas
  const graduations: number[] = []
  for (let v = d0; v <= d1 + pas * 1e-6; v += pas) graduations.push(Math.round(v / pas) * pas)
  return { domaine: [d0, d1], graduations, pas }
}

export function borner(x: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, x))
}

// ---------------------------------------------------------------------------
// Tracés
// ---------------------------------------------------------------------------

export type Point = readonly [number, number]

const r1 = (x: number) => Math.round(x * 10) / 10

/** Ligne brisée ; un `null` coupe la ligne (valeur manquante). */
export function cheminLigne(points: ReadonlyArray<Point | null>): string {
  let d = ''
  let enCours = false
  for (const p of points) {
    if (!p) {
      enCours = false
      continue
    }
    d += `${enCours ? 'L' : 'M'}${r1(p[0])},${r1(p[1])}`
    enCours = true
  }
  return d
}

/** Aire entre deux bords (haut et bas), par morceaux continus là où les deux sont connus. */
export function cheminAire(haut: ReadonlyArray<Point | null>, bas: ReadonlyArray<Point | null>): string {
  let d = ''
  let segH: Point[] = []
  let segB: Point[] = []
  const fermer = () => {
    if (segH.length > 1) {
      d += `M${segH.map((p) => `${r1(p[0])},${r1(p[1])}`).join('L')}L${[...segB].reverse().map((p) => `${r1(p[0])},${r1(p[1])}`).join('L')}Z`
    }
    segH = []
    segB = []
  }
  const n = Math.min(haut.length, bas.length)
  for (let i = 0; i < n; i++) {
    const h = haut[i]
    const b = bas[i]
    if (h && b) {
      segH.push(h)
      segB.push(b)
    } else {
      fermer()
    }
  }
  fermer()
  return d
}

/** Rectangle arrondi seulement en haut (barre verticale qui part de la ligne de base). */
export function cheminBarre(x: number, y: number, l: number, h: number, rayon = 3): string {
  if (h <= 0 || l <= 0) return ''
  const r = Math.min(rayon, l / 2, h)
  return `M${r1(x)},${r1(y + h)}V${r1(y + r)}Q${r1(x)},${r1(y)} ${r1(x + r)},${r1(y)}H${r1(x + l - r)}Q${r1(x + l)},${r1(y)} ${r1(x + l)},${r1(y + r)}V${r1(y + h)}Z`
}

/** Rectangle arrondi seulement à droite (barre horizontale qui part de la gauche). */
export function cheminBarreH(x: number, y: number, l: number, h: number, rayon = 3): string {
  if (h <= 0 || l <= 0) return ''
  const r = Math.min(rayon, h / 2, l)
  return `M${r1(x)},${r1(y)}H${r1(x + l - r)}Q${r1(x + l)},${r1(y)} ${r1(x + l)},${r1(y + r)}V${r1(y + h - r)}Q${r1(x + l)},${r1(y + h)} ${r1(x + l - r)},${r1(y + h)}H${r1(x)}Z`
}

/** Étoile à 5 branches centrée en (cx, cy). */
export function cheminEtoile(cx: number, cy: number, rayon: number): string {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rayon : rayon * 0.45
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    pts.push(`${r1(cx + r * Math.cos(a))},${r1(cy + r * Math.sin(a))}`)
  }
  return `M${pts.join('L')}Z`
}

/** Losange centré en (cx, cy). */
export function cheminLosange(cx: number, cy: number, rayon: number): string {
  return `M${r1(cx)},${r1(cy - rayon)}L${r1(cx + rayon)},${r1(cy)}L${r1(cx)},${r1(cy + rayon)}L${r1(cx - rayon)},${r1(cy)}Z`
}

// ---------------------------------------------------------------------------
// Mise en page responsive
// ---------------------------------------------------------------------------

/** Largeur (en px) d'un conteneur, mise à jour quand il change de taille. */
export function useLargeur<T extends HTMLElement>(defaut = 640): [RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [largeur, setLargeur] = useState(defaut)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const maj = () => {
      const l = Math.round(el.getBoundingClientRect().width)
      if (l > 0) setLargeur(l)
    }
    maj()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(maj)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, largeur]
}

/**
 * Ferme une bulle quand on touche ailleurs que dans le graphique (sur mobile, la bulle reste affichée
 * après avoir levé le doigt, pour qu'on ait le temps de la lire).
 */
export function useToucherDehors(ref: RefObject<Element | null>, actif: boolean, fermer: () => void): void {
  const rappel = useRef(fermer)
  useLayoutEffect(() => {
    rappel.current = fermer
  })
  useEffect(() => {
    if (!actif) return
    const f = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) rappel.current()
    }
    document.addEventListener('pointerdown', f)
    return () => document.removeEventListener('pointerdown', f)
  }, [ref, actif])
}

/** Position du pointeur dans le repère d'un élément SVG (en px CSS). */
export function positionDans(e: { clientX: number; clientY: number }, el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}

// ---------------------------------------------------------------------------
// Nombres
// ---------------------------------------------------------------------------

const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** Nombre en français avec `dec` décimales au plus (« 1,3 », « 2 584 »). */
export function nb(x: number | null | undefined, dec = 0): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—'
  if (dec === 0) return nf0.format(Math.round(x))
  return x.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: dec })
}

/** Nombre signé : +0,3 / −3,3 (vrai signe moins). */
export function nbSigne(x: number | null | undefined, dec = 1): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—'
  const s = Math.abs(x).toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec })
  return `${x > 0 ? '+' : x < 0 ? '−' : ''}${s}`
}

/** Graduation compacte pour un axe en euros : 150 000 → « 150 k€ ». */
export function euroAxe(x: number): string {
  if (Math.abs(x) >= 1e6) return `${(x / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M€`
  if (Math.abs(x) >= 1e3) return `${nf0.format(x / 1000)} k€`
  return `${nf0.format(x)} €`
}

/** « 2026-12-03 » → « 3 décembre 2026 » (sans planter sur une date absente). */
export function dateTexte(iso: string | null | undefined): string {
  if (!iso) return 'date inconnue'
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}
