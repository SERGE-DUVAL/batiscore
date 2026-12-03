/**
 * Géométrie de la vue éclatée « plan technique » (cahier § 6.6).
 *
 * L'immeuble est découpé en PIÈCES : chacune appartient à une couche (couchesImmeuble de contrat.ts) et se déplace
 * d'un décalage linéaire en e (decalageCouche). Les arêtes de chaque pièce sont fusionnées par style (couleur,
 * épaisseur, visibilité avant / après travaux) pour limiter les appels de dessin ; les volumes sont tracés avec
 * EdgesGeometry (cube unitaire mis à l'échelle). Fonctions pures : aucun objet three.js n'est gardé ici.
 *
 * Repère (contrat.ts) : X = largeur (ouest → est), Y = hauteur, Z = profondeur ; façade SUD en Z = +PROFONDEUR/2.
 */
import { BoxGeometry, EdgesGeometry, IcosahedronGeometry } from 'three'
import { generateurDeterministe } from '../../data'
import { a } from '../../engine'
import type { Immeuble, Lot, Scenario, SolutionId } from '../../types'
import {
  COLONNE_EAU,
  decalageCouche,
  EPAISSEUR_DALLE,
  HAUTEUR_ACROTERE,
  HAUTEUR_NIVEAU,
  hauteurImmeuble,
  LARGEUR_IMMEUBLE,
  LARGEUR_LOT,
  NB_COLONNES,
  PROFONDEUR,
  type IdCouche,
  type ZoneTurbulence,
} from '../contrat'

// ---------------------------------------------------------------------------
// Dimensions (mètres)
// ---------------------------------------------------------------------------

export const DIM = {
  /** Demi-largeur et demi-profondeur de l'immeuble. */
  L: LARGEUR_IMMEUBLE / 2,
  P: PROFONDEUR / 2,
  /** Épaisseur du panneau de façade et de l'acrotère. */
  ep: 0.25,
  dalleToit: 0.3,
  isolant: 0.2,
  revetement: 0.12,
  /** Fondations : murs enterrés puis semelles. */
  murEnterre: 1.0,
  semelle: 0.4,
  /** Bloc de sol argileux (coupe du terrain). */
  solX: 9.5,
  solZ0: -7,
  solZ1: 13,
  solFond: -5,
  /** Fosse des fondations dans le bloc de sol. */
  fosseX: 6.3,
  fosseZ: 4.8,
  /** Strates du sol : remblai, argile, marnes. */
  strateArgileHaut: -0.85,
  strateArgileBas: -3.4,
  /** Descente d'eau pluviale (angle sud-ouest). */
  descenteX: -(LARGEUR_IMMEUBLE / 2) - 0.28,
  descenteZ: PROFONDEUR / 2 - 0.45,
} as const

/** Hauteurs du toit pour un immeuble donné. */
export function niveauxToit(b: Pick<Immeuble, 'niveaux'>) {
  const H = hauteurImmeuble(b)
  const dalle = H + DIM.dalleToit
  return {
    H,
    /** Dessus de la dalle de toiture (structure, avec le dernier niveau). */
    dalle,
    isolantHaut: dalle + DIM.isolant,
    revetementHaut: dalle + DIM.isolant + DIM.revetement,
    acrotereHaut: dalle + HAUTEUR_ACROTERE,
  }
}

/** Cote de hauteur : verticale à l'angle nord-est, écartée vers l'est (à droite de l'image en isométrie). */
export const COTE_H = { x: DIM.L + 2.2, z: -DIM.P } as const

/** Profondeur totale des fondations (murs enterrés + semelles). */
export const FOND_FONDATIONS = -(DIM.murEnterre + DIM.semelle)

// ---------------------------------------------------------------------------
// Traits (arêtes fusionnées par style)
// ---------------------------------------------------------------------------

/** accent = menthe, ou rose quand la pièce est « en faute » (zone de turbulence notable). */
export type CouleurTrait = 'menthe' | 'accent' | 'rose' | 'rouge' | 'vert' | 'blanc' | 'selection'
/** avant = visible seulement avant travaux ; apres = visible seulement en mode « Après travaux ». */
export type ModeTrait = 'toujours' | 'avant' | 'apres'

export interface StyleTrait {
  couleur: CouleurTrait
  mode: ModeTrait
  /** Épaisseur en pixels CSS. */
  largeur: number
  opacite: number
  pointille: boolean
}

export interface Trait extends StyleTrait {
  /** Segments : x0 y0 z0 x1 y1 z1, à la suite. */
  segments: Float32Array
}

let ARETES_CUBE: Float32Array | null = null
/** Arêtes d'un cube unitaire centré, calculées une fois avec EdgesGeometry. */
function aretesCube(): Float32Array {
  if (!ARETES_CUBE) {
    const boite = new BoxGeometry(1, 1, 1)
    const aretes = new EdgesGeometry(boite)
    ARETES_CUBE = Float32Array.from(aretes.getAttribute('position').array as ArrayLike<number>)
    boite.dispose()
    aretes.dispose()
  }
  return ARETES_CUBE
}

let ARETES_ICO: Float32Array | null = null
/** Arêtes d'un icosaèdre unitaire (houppier des arbres), avec EdgesGeometry. */
function aretesIcosaedre(): Float32Array {
  if (!ARETES_ICO) {
    const ico = new IcosahedronGeometry(1, 0)
    const aretes = new EdgesGeometry(ico)
    ARETES_ICO = Float32Array.from(aretes.getAttribute('position').array as ArrayLike<number>)
    ico.dispose()
    aretes.dispose()
  }
  return ARETES_ICO
}

/** Un « crayon » : accumule les segments d'un même style. */
export class Crayon {
  readonly s: number[] = []
  readonly style: StyleTrait
  constructor(style: StyleTrait) {
    this.style = style
  }

  seg(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    this.s.push(x0, y0, z0, x1, y1, z1)
  }

  /** Arêtes d'une boîte alignée sur les axes (EdgesGeometry du cube unitaire, mise à l'échelle). */
  boite(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    const u = aretesCube()
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    const cz = (z0 + z1) / 2
    const w = Math.abs(x1 - x0)
    const h = Math.abs(y1 - y0)
    const d = Math.abs(z1 - z0)
    for (let i = 0; i < u.length; i += 3) this.s.push(cx + u[i] * w, cy + u[i + 1] * h, cz + u[i + 2] * d)
  }

  /** Rectangle dans le plan Z = z. */
  rectXY(x0: number, x1: number, y0: number, y1: number, z: number) {
    this.seg(x0, y0, z, x1, y0, z)
    this.seg(x1, y0, z, x1, y1, z)
    this.seg(x1, y1, z, x0, y1, z)
    this.seg(x0, y1, z, x0, y0, z)
  }

  /** Rectangle horizontal à la hauteur y. */
  rectXZ(x0: number, x1: number, z0: number, z1: number, y: number) {
    this.seg(x0, y, z0, x1, y, z0)
    this.seg(x1, y, z0, x1, y, z1)
    this.seg(x1, y, z1, x0, y, z1)
    this.seg(x0, y, z1, x0, y, z0)
  }

  /** Rectangle dans le plan X = x. */
  rectYZ(y0: number, y1: number, z0: number, z1: number, x: number) {
    this.seg(x, y0, z0, x, y0, z1)
    this.seg(x, y0, z1, x, y1, z1)
    this.seg(x, y1, z1, x, y1, z0)
    this.seg(x, y1, z0, x, y0, z0)
  }

  /** Ligne brisée. */
  poly(points: Array<[number, number, number]>) {
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1]
      const q = points[i]
      this.seg(p[0], p[1], p[2], q[0], q[1], q[2])
    }
  }

  /** Tube vertical (conduite) : génératrices + anneaux. */
  cylindre(x: number, z: number, r: number, y0: number, y1: number, cotes: number, anneaux: number[], angle0 = Math.PI / 4) {
    for (let i = 0; i < cotes; i++) {
      const t = angle0 + (i / cotes) * Math.PI * 2
      this.seg(x + Math.cos(t) * r, y0, z + Math.sin(t) * r, x + Math.cos(t) * r, y1, z + Math.sin(t) * r)
    }
    const n = 12
    for (const y of anneaux) {
      for (let i = 0; i < n; i++) {
        const t0 = (i / n) * Math.PI * 2
        const t1 = ((i + 1) / n) * Math.PI * 2
        this.seg(x + Math.cos(t0) * r, y, z + Math.sin(t0) * r, x + Math.cos(t1) * r, y, z + Math.sin(t1) * r)
      }
    }
  }

  /** Icosaèdre (houppier d'arbre). */
  icosaedre(x: number, y: number, z: number, r: number) {
    const u = aretesIcosaedre()
    for (let i = 0; i < u.length; i += 3) this.s.push(x + u[i] * r, y + u[i + 1] * r * 0.9, z + u[i + 2] * r)
  }

  /** Flèche de cote à deux pointes, dans le plan défini par la direction « normale » n (unitaire). */
  fleche(p: [number, number, number], q: [number, number, number], n: [number, number, number], taille = 0.45) {
    this.seg(p[0], p[1], p[2], q[0], q[1], q[2])
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    const dz = q[2] - p[2]
    const l = Math.hypot(dx, dy, dz) || 1
    const ux = dx / l
    const uy = dy / l
    const uz = dz / l
    const k = Math.min(taille, l / 3)
    for (const [o, s] of [
      [p, 1],
      [q, -1],
    ] as Array<[[number, number, number], number]>) {
      for (const c of [1, -1]) {
        this.seg(
          o[0],
          o[1],
          o[2],
          o[0] + s * ux * k + c * n[0] * k * 0.42,
          o[1] + s * uy * k + c * n[1] * k * 0.42,
          o[2] + s * uz * k + c * n[2] * k * 0.42,
        )
      }
    }
  }
}

/** Regroupe des crayons par style ; renvoie les traits non vides. */
class Dessin {
  private readonly crayons = new Map<string, Crayon>()
  crayon(style: Partial<StyleTrait> & Pick<StyleTrait, 'couleur'>): Crayon {
    const s: StyleTrait = { mode: 'toujours', largeur: 1.15, opacite: 1, pointille: false, ...style }
    const cle = `${s.couleur}|${s.mode}|${s.largeur}|${s.opacite}|${s.pointille}`
    let c = this.crayons.get(cle)
    if (!c) {
      c = new Crayon(s)
      this.crayons.set(cle, c)
    }
    return c
  }
  traits(): Trait[] {
    const res: Trait[] = []
    for (const c of this.crayons.values()) if (c.s.length) res.push({ ...c.style, segments: new Float32Array(c.s) })
    return res
  }
}

// ---------------------------------------------------------------------------
// Pièces
// ---------------------------------------------------------------------------

export type Boite = [number, number, number, number, number, number]

export interface Piece {
  /** Clé unique (ex. « niveau-3 », « facade-3 », « colonne-sous-sol »). */
  cle: string
  couche: IdCouche
  /** Niveau suivi (façade, colonne), sinon null. */
  niveau: number | null
  /** Décalage pour un éclatement de 1 (le décalage est linéaire en e). */
  decalage: [number, number, number]
  /** Volume (position assemblée) : cadrage, étiquettes. */
  boite: Boite
  /** Volume sur lequel se posent les zones de turbulence. */
  boiteZones: Boite
  /** Hauteur du « dessus » pour les zones posées à plat (sinon le haut de boiteZones). */
  dessus?: number
  /** Les zones de cette pièce sont des taches face à la caméra (conduites). */
  billboard?: boolean
  traits: Trait[]
  /** Boîtes des faces très transparentes (aussi utilisées pour le survol et le clic). */
  faces: Boite[]
  opaciteFaces: number
}

export interface ParamsGeometrie {
  b: Immeuble
  lots: Lot[]
  scenario: Scenario
  /** Plan de travaux (les éléments « après » n'apparaissent qu'en mode « Après travaux »). */
  travaux: SolutionId[]
  /** Score de risque sécheresse (0–100) de l'année, sans puis avec les travaux. */
  secheresseAvant: number
  secheresseApres: number
  lotSelectionne: string | null
}

const L = DIM.L
const P = DIM.P

function decalage(id: IdCouche, b: Immeuble, niveau?: number): [number, number, number] {
  return decalageCouche(id, b, 1, niveau)
}

/** Couleur des fissures : roses dans le scénario sécheresse, menthe atténué sinon. */
function styleFissures(scenario: Scenario, mode: 'avant' | 'apres'): Partial<StyleTrait> & Pick<StyleTrait, 'couleur'> {
  return scenario === 'secheresse' ? { couleur: 'rose', mode, largeur: 1.6 } : { couleur: 'menthe', mode, largeur: 1.1, opacite: 0.55 }
}

/** Revêtement et étanchéité du toit (avec l'acrotère) : soulevé de +6 m. */
function pieceRevetement(p: ParamsGeometrie): Piece {
  const { b, travaux } = p
  const t = niveauxToit(b)
  const d = new Dessin()
  const base = d.crayon({ couleur: 'menthe' })
  const accent = d.crayon({ couleur: 'accent', largeur: 1.45 })
  const ci = L - DIM.ep
  const pi = P - DIM.ep
  // Acrotère : anneau (boîte extérieure + boîte intérieure)
  base.boite(-L, t.dalle, -P, L, t.acrotereHaut, P)
  base.boite(-ci, t.dalle, -pi, ci, t.acrotereHaut, pi)
  // Couvertine (léger débord) sur le dessus de l'acrotère
  base.rectXZ(-L - 0.08, L + 0.08, -P - 0.08, P + 0.08, t.acrotereHaut + 0.05)
  // Revêtement bitumé + lés d'étanchéité, blancs avec le « cool roof » (c2)
  const coolRoof = a(travaux, 'c2')
  const membrane = coolRoof ? d.crayon({ couleur: 'accent', largeur: 1.45, mode: 'avant' }) : accent
  const blanc = coolRoof ? d.crayon({ couleur: 'blanc', largeur: 1.5, mode: 'apres' }) : null
  for (const c of blanc ? [membrane, blanc] : [membrane]) {
    c.boite(-ci, t.isolantHaut, -pi, ci, t.revetementHaut, pi)
    for (let x = -ci + 0.95; x < ci - 0.2; x += 0.95) c.seg(x, t.revetementHaut, -pi, x, t.revetementHaut, pi)
  }
  // Relevés d'étanchéité contre l'acrotère
  accent.rectXZ(-ci + 0.02, ci - 0.02, -pi + 0.02, pi - 0.02, t.revetementHaut + 0.32)
  // Évacuations d'eau pluviale (2 avaloirs) et sortie de ventilation
  for (const [x, z] of [
    [-ci + 0.6, pi - 0.6],
    [ci - 0.6, -pi + 0.6],
  ]) {
    base.rectXZ(x - 0.22, x + 0.22, z - 0.22, z + 0.22, t.revetementHaut + 0.02)
  }
  base.boite(-1.6, t.revetementHaut, -2.6, -0.8, t.revetementHaut + 0.7, -1.8)
  return {
    cle: 'revetement',
    couche: 'revetement',
    niveau: null,
    decalage: decalage('revetement', b),
    boite: [-L - 0.08, t.dalle, -P - 0.08, L + 0.08, t.acrotereHaut + 0.05, P + 0.08],
    boiteZones: [-ci, t.isolantHaut, -pi, ci, t.revetementHaut, pi],
    traits: d.traits(),
    faces: [
      [-L, t.dalle, -P, L, t.acrotereHaut, P],
      [-ci, t.isolantHaut, -pi, ci, t.revetementHaut, pi],
    ],
    opaciteFaces: 0.07,
  }
}

/** Isolant du toit : soulevé de +4 m ; absent (pointillés rouges) si le toit n'est pas isolé, vert avec c1. */
function pieceIsolant(p: ParamsGeometrie): Piece {
  const { b, travaux } = p
  const t = niveauxToit(b)
  const d = new Dessin()
  const ci = L - DIM.ep
  const pi = P - DIM.ep
  const y0 = t.dalle
  const y1 = t.isolantHaut
  const present = b.toit.isolation >= 50
  const c1 = a(travaux, 'c1')
  const dessinerIsolant = (c: Crayon) => {
    c.boite(-ci, y0, -pi, ci, y1, pi)
    // Symbole d'isolant : zigzag sur les faces sud et est, panneaux sur le dessus
    const pas = 0.32
    for (let x = -ci; x < ci - 1e-6; x += pas) {
      const xm = Math.min(ci, x + pas / 2)
      const xe = Math.min(ci, x + pas)
      c.seg(x, y0, pi, xm, y1, pi)
      c.seg(xm, y1, pi, xe, y0, pi)
    }
    for (let z = -pi; z < pi - 1e-6; z += pas) {
      const zm = Math.min(pi, z + pas / 2)
      const ze = Math.min(pi, z + pas)
      c.seg(ci, y0, z, ci, y1, zm)
      c.seg(ci, y1, zm, ci, y0, ze)
    }
    for (let x = -ci + 1.2; x < ci - 0.2; x += 1.2) c.seg(x, y1, -pi, x, y1, pi)
  }
  if (present) dessinerIsolant(d.crayon({ couleur: 'accent', largeur: 1.3, mode: c1 ? 'avant' : 'toujours' }))
  else d.crayon({ couleur: 'rouge', largeur: 1.6, mode: c1 ? 'avant' : 'toujours', pointille: true }).boite(-ci, y0, -pi, ci, y1, pi)
  if (c1) dessinerIsolant(d.crayon({ couleur: 'vert', largeur: 1.6, mode: 'apres' }))
  return {
    cle: 'isolant',
    couche: 'isolant',
    niveau: null,
    decalage: decalage('isolant', b),
    boite: [-ci, y0, -pi, ci, y1, pi],
    boiteZones: [-ci, y0, -pi, ci, y1, pi],
    traits: d.traits(),
    faces: [[-ci, y0, -pi, ci, y1, pi]],
    opaciteFaces: present ? 0.08 : 0.035,
  }
}

/** Fissure en escalier dans l'angle sud-est du rez-de-chaussée (suit les joints), longueur selon le risque. */
function fissureEscalier(c: Crayon, risque: number) {
  const f = Math.max(0, Math.min(1, (risque - 40) / 50))
  if (f <= 0) return
  const marches = Math.round(3 + 8 * f)
  let x = L - 0.12
  let y = EPAISSEUR_DALLE + 0.05
  const z = P + 0.02
  for (let i = 0; i < marches; i++) {
    c.seg(x, y, z, x, y + 0.22, z)
    y += 0.22
    c.seg(x, y, z, x - 0.3, y, z)
    x -= 0.3
  }
  // Même fissure qui se prolonge sur le pignon est
  let zz = P - 0.12
  let yy = EPAISSEUR_DALLE + 0.05
  for (let i = 0; i < Math.round(marches * 0.6); i++) {
    c.seg(L + 0.02, yy, zz, L + 0.02, yy + 0.22, zz)
    yy += 0.22
    c.seg(L + 0.02, yy, zz, L + 0.02, yy, zz - 0.3)
    zz -= 0.3
  }
}

/** Un niveau : dalle + logements en fil de fer (cloisons, fenêtres nord). */
function pieceNiveau(p: ParamsGeometrie, n: number): Piece {
  const { b, lots, travaux, scenario } = p
  const y0 = n * HAUTEUR_NIVEAU
  const yS = y0 + EPAISSEUR_DALLE
  const y1 = y0 + HAUTEUR_NIVEAU
  const d = new Dessin()
  const base = d.crayon({ couleur: 'menthe', opacite: 0.9 })
  const fin = d.crayon({ couleur: 'menthe', largeur: 1, opacite: 0.5 })
  const accent = d.crayon({ couleur: 'accent', largeur: 1.35 })
  // Dalle
  base.boite(-L, y0, -P, L, yS, P)
  // Logements (blocs de 4 m) : murs extérieurs en accent
  for (let c = 0; c < NB_COLONNES; c++) {
    const x0 = -L + c * LARGEUR_LOT
    const x1 = x0 + LARGEUR_LOT
    accent.boite(x0, yS, -P, x1, y1, P)
    // Cloison jour / nuit avec une porte
    const zc = -0.9
    const xp = x0 + 1.4
    fin.seg(x0, yS, zc, xp, yS, zc)
    fin.seg(xp + 0.9, yS, zc, x1, yS, zc)
    fin.seg(xp, yS, zc, xp, yS + 2.1, zc)
    fin.seg(xp + 0.9, yS, zc, xp + 0.9, yS + 2.1, zc)
    fin.seg(xp, yS + 2.1, zc, xp + 0.9, yS + 2.1, zc)
    fin.seg(x0, y1, zc, x1, y1, zc)
    // Fenêtre côté nord
    const xm = (x0 + x1) / 2
    base.rectXY(xm - 0.8, xm + 0.8, y0 + 1.15, y0 + 2.4, -P - 0.01)
    fin.seg(xm, y0 + 1.15, -P - 0.01, xm, y0 + 2.4, -P - 0.01)
  }
  // Dernier niveau : dalle de toiture (structure)
  if (n === b.niveaux) base.boite(-L, y1, -P, L, y1 + DIM.dalleToit, P)
  // Rez-de-chaussée : fissure en escalier et jauges (c8)
  if (n === 0) {
    fissureEscalier(d.crayon(styleFissures(scenario, 'avant')), p.secheresseAvant)
    fissureEscalier(d.crayon(styleFissures(scenario, 'apres')), p.secheresseApres)
    if (a(travaux, 'c8') && p.secheresseAvant >= 40) {
      const v = d.crayon({ couleur: 'vert', mode: 'apres', largeur: 1.6 })
      for (const [x, y] of [
        [L - 0.55, EPAISSEUR_DALLE + 0.45],
        [L - 1.45, EPAISSEUR_DALLE + 1.1],
      ]) {
        v.rectXY(x - 0.22, x + 0.22, y - 0.09, y + 0.09, P + 0.04)
        v.seg(x, y - 0.18, P + 0.04, x, y + 0.18, P + 0.04)
      }
    }
  }
  // Logement sélectionné (contour blanc)
  if (p.lotSelectionne) {
    const lot = lots.find((l) => l.id === p.lotSelectionne)
    if (lot && lot.etage === n) {
      const x0 = -L + lot.colonne * LARGEUR_LOT
      d.crayon({ couleur: 'selection', largeur: 2.2 }).boite(x0 + 0.04, yS + 0.04, -P + 0.04, x0 + LARGEUR_LOT - 0.04, y1 - 0.04, P - 0.04)
    }
  }
  const haut = n === b.niveaux ? y1 + DIM.dalleToit : y1
  return {
    cle: `niveau-${n}`,
    couche: `niveau-${n}`,
    niveau: n,
    decalage: decalage(`niveau-${n}`, b),
    boite: [-L, y0, -P, L, haut, P],
    boiteZones: [-L, y0, -P, L, y1, P],
    dessus: yS,
    traits: d.traits(),
    faces: [
      [-L, y0, -P, L, yS, P],
      [-L, yS, -P, L, y1, P],
    ],
    opaciteFaces: 0.06,
  }
}

/** Panneau de façade sud d'un niveau : fenêtres (accent) et brise-soleil (c3), +3 m vers l'avant. */
function pieceFacade(p: ParamsGeometrie, n: number): Piece {
  const { b, travaux } = p
  const y0 = n * HAUTEUR_NIVEAU
  const y1 = y0 + HAUTEUR_NIVEAU
  const zi = P
  const ze = P + DIM.ep
  const d = new Dessin()
  const base = d.crayon({ couleur: 'menthe', opacite: 0.95 })
  const accent = d.crayon({ couleur: 'accent', largeur: 1.4 })
  const fin = d.crayon({ couleur: 'menthe', largeur: 1, opacite: 0.55 })
  base.boite(-L, y0, zi, L, y1, ze)
  const brise = a(travaux, 'c3') ? d.crayon({ couleur: 'vert', mode: 'apres', largeur: 1.5 }) : null
  for (let c = 0; c < NB_COLONNES; c++) {
    const xm = -L + c * LARGEUR_LOT + LARGEUR_LOT / 2
    if (n === 0 && c === 1) {
      // Porte d'entrée et auvent
      accent.rectXY(xm - 0.75, xm + 0.75, y0 + 0.02, y0 + 2.45, ze + 0.01)
      fin.seg(xm, y0 + 0.02, ze + 0.01, xm, y0 + 2.45, ze + 0.01)
      base.boite(xm - 1.1, y0 + 2.6, ze, xm + 1.1, y0 + 2.72, ze + 0.9)
      continue
    }
    const fx0 = xm - 1.2
    const fx1 = xm + 1.2
    const fy0 = y0 + 0.95
    const fy1 = y0 + 2.5
    accent.rectXY(fx0, fx1, fy0, fy1, ze + 0.01)
    accent.seg(xm, fy0, ze + 0.01, xm, fy1, ze + 0.01)
    // Tableaux (épaisseur du mur) et appui
    for (const [x, y] of [
      [fx0, fy0],
      [fx1, fy0],
      [fx0, fy1],
      [fx1, fy1],
    ]) {
      fin.seg(x, y, zi, x, y, ze)
    }
    base.seg(fx0 - 0.12, fy0 - 0.05, ze + 0.12, fx1 + 0.12, fy0 - 0.05, ze + 0.12)
    // Brise-soleil : lames horizontales devant la fenêtre
    if (brise) {
      const zl0 = ze + 0.22
      const zl1 = ze + 0.5
      for (let k = 0; k < 4; k++) {
        const y = fy0 + 0.22 + k * 0.42
        brise.seg(fx0 - 0.15, y, zl0, fx1 + 0.15, y, zl0)
        brise.seg(fx0 - 0.15, y + 0.05, zl1, fx1 + 0.15, y + 0.05, zl1)
        brise.seg(fx0 - 0.15, y, zl0, fx0 - 0.15, y + 0.05, zl1)
        brise.seg(fx1 + 0.15, y, zl0, fx1 + 0.15, y + 0.05, zl1)
      }
      brise.seg(fx0 - 0.15, fy0 + 0.1, zl0, fx0 - 0.15, fy1 + 0.1, zl0)
      brise.seg(fx1 + 0.15, fy0 + 0.1, zl0, fx1 + 0.15, fy1 + 0.1, zl0)
    }
  }
  return {
    cle: `facade-${n}`,
    couche: 'facade-sud',
    niveau: n,
    decalage: decalage('facade-sud', b, n),
    boite: [-L, y0, zi, L, y1, ze + (n === 0 ? 0.9 : 0.5)],
    boiteZones: [-L, y0, zi, L, y1, ze],
    traits: d.traits(),
    faces: [[-L, y0, zi, L, y1, ze]],
    opaciteFaces: 0.07,
  }
}

/** Tronçon de la colonne d'eau (pignon est), suit son niveau et se décale de +3 m sur le côté. */
function pieceColonne(p: ParamsGeometrie, n: number | 'sous-sol'): Piece {
  const { b, travaux } = p
  const cx = COLONNE_EAU.x
  const cz = COLONNE_EAU.z
  const r = COLONNE_EAU.rayon
  const sousSol = n === 'sous-sol'
  const y0 = sousSol ? FOND_FONDATIONS + 0.2 : n * HAUTEUR_NIVEAU
  const y1 = sousSol ? 0 : n === b.niveaux ? n * HAUTEUR_NIVEAU + HAUTEUR_NIVEAU + 0.6 : n * HAUTEUR_NIVEAU + HAUTEUR_NIVEAU
  const d = new Dessin()
  const base = d.crayon({ couleur: 'menthe', opacite: 0.9 })
  const accent = d.crayon({ couleur: 'accent', largeur: 1.6 })
  accent.cylindre(cx, cz, r, y0, y1, 2, [y0 + 0.08, y1 - 0.08])
  // Manchons aux jonctions
  base.cylindre(cx, cz, r + 0.06, y0, y0 + 0.16, 4, [y0, y0 + 0.16])
  if (sousSol) {
    // Arrivée d'eau en cave + compteur
    accent.seg(cx, y0 + 0.35, cz, L - 1.2, y0 + 0.35, cz)
    base.boite(cx - 0.2, y0 + 0.55, cz - 0.2, cx + 0.2, y0 + 0.9, cz + 0.2)
  } else {
    // Piquage vers le logement + vanne
    const yb = y0 + 1.0
    accent.seg(cx - r, yb, cz, L, yb, cz)
    base.boite(cx - r - 0.2, yb - 0.08, cz - 0.08, cx - r - 0.04, yb + 0.08, cz + 0.08)
    // Collier de fixation
    base.seg(cx, y0 + 2.1, cz - r, L, y0 + 2.1, cz - r)
  }
  if (!b.colonnesCalorifugees && a(travaux, 'c5')) {
    const v = d.crayon({ couleur: 'vert', mode: 'apres', largeur: 1.5 })
    const ri = COLONNE_EAU.rayonIsole
    const anneaux: number[] = []
    for (let y = y0 + 0.1; y < y1 - 0.05; y += 0.6) anneaux.push(y)
    anneaux.push(y1 - 0.05)
    v.cylindre(cx, cz, ri, y0 + 0.1, y1 - 0.05, 6, anneaux, 0)
  }
  const niveauSuivi = sousSol ? null : n
  const [dx] = decalage('colonne', b)
  const dy = sousSol ? decalage('fondations', b)[1] : decalage(`niveau-${n}`, b)[1]
  return {
    cle: sousSol ? 'colonne-sous-sol' : `colonne-${n}`,
    couche: 'colonne',
    niveau: niveauSuivi,
    decalage: [dx, dy, 0],
    boite: [L, y0, cz - 0.35, cx + 0.35, y1, cz + 0.35],
    boiteZones: [cx - 0.3, y0, cz - 0.3, cx + 0.3, y1, cz + 0.3],
    billboard: true,
    traits: d.traits(),
    faces: [[cx - 0.32, y0, cz - 0.32, cx + 0.32, y1, cz + 0.32]],
    opaciteFaces: 0.08,
  }
}

/** Tronçon de la descente d'eau pluviale (angle sud-ouest) : décalé de −3 m de l'autre côté. */
function pieceDescente(p: ParamsGeometrie, n: number): Piece {
  const { b } = p
  const x = DIM.descenteX
  const z = DIM.descenteZ
  const r = 0.1
  const y0 = n * HAUTEUR_NIVEAU
  const t = niveauxToit(b)
  const y1 = n === b.niveaux ? t.acrotereHaut - 0.25 : y0 + HAUTEUR_NIVEAU
  const d = new Dessin()
  const base = d.crayon({ couleur: 'menthe', opacite: 0.9 })
  const accent = d.crayon({ couleur: 'accent', largeur: 1.5 })
  accent.cylindre(x, z, r, n === 0 ? 0.35 : y0, y1, 2, [])
  // Colliers
  base.seg(x + r, y0 + 1.5, z, -L, y0 + 1.5, z)
  if (n === b.niveaux) {
    // Boîte à eau (cuvette) qui reçoit l'eau du toit
    base.boite(x - 0.24, y1, z - 0.24, x + 0.24, y1 + 0.32, z + 0.24)
    accent.seg(x + 0.24, y1 + 0.2, z, -L, y1 + 0.2, z)
  }
  if (n === 0) {
    // Dauphin et regard au pied de la façade
    accent.poly([
      [x, 0.35, z],
      [x - 0.25, 0.12, z],
      [x - 0.45, 0.05, z],
    ])
    base.rectXZ(x - 0.75, x - 0.15, z - 0.3, z + 0.3, 0.02)
  }
  const [dx] = decalage('colonne', b)
  return {
    cle: `descente-${n}`,
    couche: 'colonne',
    niveau: n,
    decalage: [-dx, decalage(`niveau-${n}`, b)[1], 0],
    boite: [x - 0.75, y0, z - 0.3, -L, y1 + (n === b.niveaux ? 0.32 : 0), z + 0.3],
    boiteZones: [x - 0.2, y0, z - 0.2, x + 0.2, y1, z + 0.2],
    billboard: true,
    traits: d.traits(),
    faces: [[x - 0.22, n === 0 ? 0 : y0, z - 0.22, x + 0.22, y1, z + 0.22]],
    opaciteFaces: 0.08,
  }
}

/** Fondations : murs enterrés, semelles, poteaux de la cave ; drainage périphérique avec c6. Descendent de −2 m. */
function pieceFondations(p: ParamsGeometrie): Piece {
  const { b, travaux } = p
  const d = new Dessin()
  const base = d.crayon({ couleur: 'menthe', opacite: 0.85 })
  const accent = d.crayon({ couleur: 'accent', largeur: 1.45 })
  const ym = -DIM.murEnterre
  const yf = FOND_FONDATIONS
  const e = 0.3
  // Murs enterrés (anneau)
  accent.boite(-L, ym, -P, L, 0, P)
  base.boite(-L + e, ym, -P + e, L - e, 0, P - e)
  // Semelles filantes
  accent.boite(-DIM.fosseX, yf, -DIM.fosseZ, DIM.fosseX, ym, DIM.fosseZ)
  base.boite(-L + 0.6, yf, -P + 0.6, L - 0.6, ym, P - 0.6)
  // Dallage de la cave
  base.rectXZ(-L + e, L - e, -P + e, P - e, ym + 0.1)
  // Poteaux et semelles isolées
  for (const x of [-2, 2]) {
    for (const z of [-1.6, 1.6]) {
      base.boite(x - 0.2, ym + 0.1, z - 0.2, x + 0.2, 0, z + 0.2)
      base.boite(x - 0.45, yf, z - 0.45, x + 0.45, ym, z + 0.45)
    }
  }
  // Drainage périphérique (c6) : drain en anneau + regards aux angles
  if (a(travaux, 'c6')) {
    const v = d.crayon({ couleur: 'vert', mode: 'apres', largeur: 1.7 })
    const xd = DIM.fosseX + 0.55
    const zd = DIM.fosseZ + 0.55
    const yd = yf + 0.15
    v.rectXZ(-xd, xd, -zd, zd, yd)
    v.rectXZ(-xd - 0.16, xd + 0.16, -zd - 0.16, zd + 0.16, yd)
    for (const [x, z] of [
      [-xd, -zd],
      [xd, -zd],
      [xd, zd],
      [-xd, zd],
    ]) {
      v.boite(x - 0.3, yd - 0.1, z - 0.3, x + 0.3, 0, z + 0.3)
    }
    v.seg(xd + 0.16, yd, zd, xd + 2.2, yd - 0.3, zd + 1.6)
  }
  return {
    cle: 'fondations',
    couche: 'fondations',
    niveau: null,
    decalage: decalage('fondations', b),
    boite: [-DIM.fosseX, yf, -DIM.fosseZ, DIM.fosseX, 0, DIM.fosseZ],
    boiteZones: [-L, yf, -P, L, 0, P],
    dessus: ym + 0.1,
    traits: d.traits(),
    faces: [
      [-L, ym, -P, L, 0, P],
      [-DIM.fosseX, yf, -DIM.fosseZ, DIM.fosseX, ym, DIM.fosseZ],
    ],
    opaciteFaces: 0.11,
  }
}

/** Ligne de strate légèrement ondulée sur une face verticale du bloc de sol. */
function strate(c: Crayon, y: number, amplitude: number, phase: number) {
  const n = 18
  const X = DIM.solX
  const z0 = DIM.solZ0
  const z1 = DIM.solZ1
  const pts = (f: (t: number) => [number, number, number]) => {
    const res: Array<[number, number, number]> = []
    for (let i = 0; i <= n; i++) res.push(f(i / n))
    return res
  }
  const onde = (t: number, k: number) => y + amplitude * Math.sin(t * Math.PI * 2 * k + phase) + amplitude * 0.5 * Math.sin(t * 17 + phase * 2)
  c.poly(pts((t) => [-X + t * 2 * X, onde(t, 1.5), z1]))
  c.poly(pts((t) => [-X + t * 2 * X, onde(t, 1.3), z0]))
  c.poly(pts((t) => [X, onde(t, 1.2), z1 - t * (z1 - z0)]))
  c.poly(pts((t) => [-X, onde(t, 1.4), z1 - t * (z1 - z0)]))
}

/** Fissures de retrait : sur le dessus du bloc autour de la fosse et en coin sur les faces sud et est. */
function fissuresSol(c: Crayon, risque: number, graine: number) {
  const f = Math.max(0, Math.min(1, (risque - 45) / 45))
  if (risque < 45) return
  const alea = generateurDeterministe(graine)
  const n = 4 + Math.round(f * 6)
  for (let i = 0; i < n; i++) {
    // Départ sur le bord de la fosse, direction vers l'extérieur
    const cote = i % 4
    const u = alea() * 2 - 1
    let x: number
    let z: number
    let dx: number
    let dz: number
    if (cote === 0) {
      x = u * DIM.fosseX
      z = DIM.fosseZ
      dx = u * 0.4
      dz = 1
    } else if (cote === 1) {
      x = DIM.fosseX
      z = u * DIM.fosseZ
      dx = 1
      dz = u * 0.4
    } else if (cote === 2) {
      x = -DIM.fosseX
      z = u * DIM.fosseZ
      dx = -1
      dz = u * 0.4
    } else {
      x = u * DIM.fosseX
      z = -DIM.fosseZ
      dx = u * 0.4
      dz = -1
    }
    const l = Math.hypot(dx, dz)
    dx /= l
    dz /= l
    const longueur = (1.1 + 2.6 * f) * (0.65 + 0.35 * alea())
    const pas = 0.32
    const pts: Array<[number, number, number]> = [[x, 0.01, z]]
    for (let s = pas; s <= longueur; s += pas) {
      const j = (alea() - 0.5) * 0.42
      pts.push([x + dx * s - dz * j, 0.01, z + dz * s + dx * j])
    }
    c.poly(pts)
    // Petite ramification
    if (alea() < 0.5 && pts.length > 3) {
      const o = pts[Math.floor(pts.length / 2)]
      const sgn = alea() < 0.5 ? 1 : -1
      c.poly([o, [o[0] + (dx - dz * sgn) * 0.45, 0.01, o[2] + (dz + dx * sgn) * 0.45], [o[0] + (dx - dz * sgn) * 0.8, 0.01, o[2] + (dz + dx * sgn) * 0.75]])
    }
  }
  // Fissures en coin sur les faces sud et est (coupe du terrain)
  const nf = 3 + Math.round(f * 4)
  for (let i = 0; i < nf; i++) {
    const prof = (0.7 + 1.9 * f) * (0.6 + 0.4 * alea())
    const ouverture = 0.1 + 0.22 * f
    const surSud = i % 2 === 0
    const t = -0.8 + 1.6 * alea()
    const pts1: Array<[number, number, number]> = []
    const pts2: Array<[number, number, number]> = []
    const etapes = 5
    for (let k = 0; k <= etapes; k++) {
      const v = k / etapes
      const y = -prof * v
      const larg = ouverture * (1 - v)
      const j = (alea() - 0.5) * 0.12
      if (surSud) {
        const x = t * (DIM.solX - 1.5)
        pts1.push([x - larg / 2 + j, y, DIM.solZ1 + 0.01])
        pts2.push([x + larg / 2 + j, y, DIM.solZ1 + 0.01])
      } else {
        const z = DIM.solZ0 + 1.5 + (t + 0.8) / 1.6 * (DIM.solZ1 - DIM.solZ0 - 3)
        pts1.push([DIM.solX + 0.01, y, z - larg / 2 + j])
        pts2.push([DIM.solX + 0.01, y, z + larg / 2 + j])
      }
    }
    c.poly(pts1)
    c.poly(pts2)
  }
}

/** Positions des arbres de la cour végétalisée (c4). */
const ARBRES: Array<[number, number]> = [
  [-6.6, 8.6],
  [-3.2, 11.2],
  [0.6, 9.1],
  [4.2, 11.4],
  [6.9, 8.4],
]

/** Bloc de sol argileux : coupe du terrain avec strates, fosse des fondations, cour, fissures de retrait. Descend de −3,5 m. */
function pieceSol(p: ParamsGeometrie): Piece {
  const { b, travaux, scenario } = p
  const d = new Dessin()
  const X = DIM.solX
  const z0 = DIM.solZ0
  const z1 = DIM.solZ1
  const yb = DIM.solFond
  const base = d.crayon({ couleur: 'menthe', opacite: 0.75 })
  const strates = d.crayon({ couleur: 'menthe', largeur: 1, opacite: 0.42 })
  const hachures = d.crayon({ couleur: 'menthe', largeur: 1, opacite: 0.26 })
  base.boite(-X, yb, z0, X, 0, z1)
  // Fosse des fondations
  const fx = DIM.fosseX
  const fz = DIM.fosseZ
  const yf = FOND_FONDATIONS
  base.rectXZ(-fx, fx, -fz, fz, 0.005)
  strates.rectXZ(-fx, fx, -fz, fz, yf)
  for (const [x, z] of [
    [-fx, -fz],
    [fx, -fz],
    [fx, fz],
    [-fx, fz],
  ]) {
    strates.seg(x, 0, z, x, yf, z)
  }
  // Strates : remblai / argile / marnes
  strate(strates, DIM.strateArgileHaut, 0.09, 0.4)
  strate(strates, DIM.strateArgileBas, 0.14, 1.7)
  // Hachures de l'argile (faces sud et est, les plus visibles)
  for (let x = -X + 0.45; x < X - 0.3; x += 0.62) {
    hachures.seg(x, DIM.strateArgileBas + 0.25, z1 + 0.005, x + 0.5, DIM.strateArgileHaut - 0.2, z1 + 0.005)
  }
  for (let z = z1 - 0.45; z > z0 + 0.3; z -= 0.62) {
    hachures.seg(X + 0.005, DIM.strateArgileBas + 0.25, z, X + 0.005, DIM.strateArgileHaut - 0.2, z - 0.5)
  }
  // Marnes : petits traits horizontaux
  for (let x = -X + 0.8; x < X - 0.5; x += 1.4) {
    for (const y of [-3.95, -4.5]) hachures.seg(x, y, z1 + 0.005, x + 0.55, y, z1 + 0.005)
  }
  // Cour bétonnée (îlot de chaleur) : rose en canicule, remplacée par pelouse et arbres avec c4
  const xc0 = -X + 1.2
  const xc1 = X - 1.2
  const zc0 = DIM.P + 1.6
  const zc1 = z1 - 0.9
  const c4 = a(travaux, 'c4')
  const cour = d.crayon({ couleur: scenario === 'canicule' ? 'accent' : 'menthe', largeur: 1.3, opacite: scenario === 'canicule' ? 1 : 0.6, mode: c4 ? 'avant' : 'toujours' })
  cour.rectXZ(xc0, xc1, zc0, zc1, 0.01)
  for (let x = xc0 + 2.05; x < xc1 - 0.5; x += 2.05) cour.seg(x, 0.01, zc0, x, 0.01, zc1)
  for (let z = zc0 + 2.0; z < zc1 - 0.5; z += 2.0) cour.seg(xc0, 0.01, z, xc1, 0.01, z)
  if (c4) {
    const v = d.crayon({ couleur: 'vert', mode: 'apres', largeur: 1.4 })
    v.rectXZ(xc0, xc1, zc0, zc1, 0.01)
    const alea = generateurDeterministe(4242)
    for (let i = 0; i < 70; i++) {
      const x = xc0 + 0.3 + alea() * (xc1 - xc0 - 0.6)
      const z = zc0 + 0.3 + alea() * (zc1 - zc0 - 0.6)
      v.seg(x, 0.01, z, x - 0.06, 0.2, z)
      v.seg(x, 0.01, z, x + 0.07, 0.18, z)
    }
    for (const [x, z] of ARBRES) {
      v.seg(x, 0, z, x, 1.5, z)
      v.icosaedre(x, 2.25, z, 0.95)
    }
  }
  // Fissures de retrait (risque sécheresse élevé), plus courtes après travaux
  const graine = b.id.length * 97 + b.annee
  fissuresSol(d.crayon(styleFissures(scenario, 'avant')), p.secheresseAvant, graine)
  fissuresSol(d.crayon(styleFissures(scenario, 'apres')), p.secheresseApres, graine)
  return {
    cle: 'sol',
    couche: 'sol',
    niveau: null,
    decalage: decalage('sol', b),
    boite: [-X, yb, z0, X, c4 ? 3.2 : 0, z1],
    boiteZones: [-X, yb, z0, X, 0, z1],
    dessus: 0,
    traits: d.traits(),
    faces: [[-X, yb, z0, X, 0, z1]],
    opaciteFaces: 0.045,
  }
}

/** Toutes les pièces de l'immeuble, de haut en bas. */
export function construirePieces(p: ParamsGeometrie): Piece[] {
  const { b } = p
  const pieces: Piece[] = [pieceRevetement(p), pieceIsolant(p)]
  for (let n = b.niveaux; n >= 0; n--) pieces.push(pieceNiveau(p, n))
  for (let n = b.niveaux; n >= 0; n--) pieces.push(pieceFacade(p, n))
  for (let n = b.niveaux; n >= 0; n--) pieces.push(pieceColonne(p, n))
  pieces.push(pieceColonne(p, 'sous-sol'))
  for (let n = b.niveaux; n >= 0; n--) pieces.push(pieceDescente(p, n))
  pieces.push(pieceFondations(p), pieceSol(p))
  return pieces
}

// ---------------------------------------------------------------------------
// Lignes pointillées qui relient chaque couche à sa position d'origine
// ---------------------------------------------------------------------------

export interface Connecteur {
  /** Pièce et point (position assemblée) de chaque extrémité. */
  a: string
  pa: [number, number, number]
  b: string
  pb: [number, number, number]
}

/**
 * Pointillés verticaux aux angles, entre deux couches empilées (ils n'apparaissent que quand on éclate),
 * et pointillés horizontaux entre les panneaux de façade / conduites et leur niveau.
 */
export function construireConnecteurs(b: Immeuble): Connecteur[] {
  const res: Connecteur[] = []
  const t = niveauxToit(b)
  const angles = (x: number, z: number): Array<[number, number]> => [
    [-x, -z],
    [x, -z],
    [x, z],
    [-x, z],
  ]
  // Sol ↔ fondations (fond de fouille)
  for (const [x, z] of angles(DIM.fosseX, DIM.fosseZ)) res.push({ a: 'sol', pa: [x, FOND_FONDATIONS, z], b: 'fondations', pb: [x, FOND_FONDATIONS, z] })
  // Fondations ↔ rez-de-chaussée
  for (const [x, z] of angles(L, P)) res.push({ a: 'fondations', pa: [x, 0, z], b: 'niveau-0', pb: [x, 0, z] })
  // Niveaux entre eux
  for (let n = 1; n <= b.niveaux; n++) {
    for (const [x, z] of angles(L, P)) res.push({ a: `niveau-${n - 1}`, pa: [x, n * HAUTEUR_NIVEAU, z], b: `niveau-${n}`, pb: [x, n * HAUTEUR_NIVEAU, z] })
  }
  // Dernier niveau ↔ revêtement (acrotère) et ↔ isolant
  for (const [x, z] of angles(L, P)) res.push({ a: `niveau-${b.niveaux}`, pa: [x, t.dalle, z], b: 'revetement', pb: [x, t.dalle, z] })
  // Façade : panneaux détachés vers l'avant
  for (let n = 0; n <= b.niveaux; n++) {
    const y0 = n * HAUTEUR_NIVEAU
    for (const [x, y] of [
      [-L, y0 + 0.05],
      [L, y0 + 0.05],
      [-L, y0 + HAUTEUR_NIVEAU - 0.05],
      [L, y0 + HAUTEUR_NIVEAU - 0.05],
    ]) {
      res.push({ a: `niveau-${n}`, pa: [x, y, P], b: `facade-${n}`, pb: [x, y, P] })
    }
    // Colonne d'eau : piquage ↔ mur est ; descente : collier ↔ mur ouest
    res.push({ a: `niveau-${n}`, pa: [L, y0 + 1.0, COLONNE_EAU.z], b: `colonne-${n}`, pb: [L, y0 + 1.0, COLONNE_EAU.z] })
    res.push({ a: `niveau-${n}`, pa: [-L, y0 + 1.5, DIM.descenteZ], b: `descente-${n}`, pb: [-L, y0 + 1.5, DIM.descenteZ] })
  }
  res.push({ a: 'fondations', pa: [L - 1.2, FOND_FONDATIONS + 0.55, COLONNE_EAU.z], b: 'colonne-sous-sol', pb: [L - 1.2, FOND_FONDATIONS + 0.55, COLONNE_EAU.z] })
  return res
}

// ---------------------------------------------------------------------------
// Zones de turbulence : pièce porteuse, position sur la surface, découpe
// ---------------------------------------------------------------------------

export interface PlacementZone {
  cle: string
  /** Centre de la tache, en position assemblée (repère de la pièce). */
  position: [number, number, number]
  /** Rotation du plan de la tache (plan XY par défaut, normale +Z). */
  rotation: [number, number, number]
  /** Découpe dans le plan de la tache (mètres, autour du centre) : uMin, uMax, vMin, vMax. */
  decoupe: [number, number, number, number]
  billboard: boolean
}

function borne(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

/** Pièce qui porte une zone (la façade et la colonne sont découpées par niveau). */
export function pieceDeZone(z: Pick<ZoneTurbulence, 'couche' | 'position'>, b: Immeuble): string {
  const [x, y] = z.position
  const n = borne(Math.floor(y / HAUTEUR_NIVEAU), 0, b.niveaux)
  if (z.couche === 'facade-sud') return `facade-${n}`
  if (z.couche === 'colonne') {
    if (x < 0) return `descente-${n}`
    return y < 0 ? 'colonne-sous-sol' : `colonne-${n}`
  }
  if (z.couche.startsWith('niveau-')) {
    const k = Number(z.couche.slice(7))
    return `niveau-${Number.isFinite(k) ? borne(k, 0, b.niveaux) : 0}`
  }
  return z.couche
}

/** Pose la tache sur la bonne face de sa pièce (au-dessus, côté sud…) et calcule la découpe à la surface. */
export function placerZone(z: ZoneTurbulence, pieces: Piece[], b: Immeuble): PlacementZone | null {
  const cle = pieceDeZone(z, b)
  const piece = pieces.find((p) => p.cle === cle)
  if (!piece) return null
  const [x0, y0, z0, x1, y1, z1] = piece.boiteZones
  const m = 0.15
  let [px, py, pz] = z.position
  if (piece.billboard) {
    return {
      cle,
      position: [(x0 + x1) / 2, borne(py, y0 + 0.4, y1 - 0.2), (z0 + z1) / 2],
      rotation: [0, 0, 0],
      decoupe: [-99, 99, -99, 99],
      billboard: true,
    }
  }
  const e = 0.04
  // Marges : le cœur de la tache reste sur sa surface ; sur une surface basse (un niveau), elle est centrée en hauteur
  // (sur une face basse, la tache s'étire en largeur : on l'éloigne davantage des bords pour qu'elle reste entière)
  const basse = y1 - y0 <= 4
  const marge = (min: number, max: number, k = 1.1) => Math.min(Math.max(m, (max - min) / 2 - 0.1), z.rayon * k)
  const centrerY = (v: number) => (basse ? (y0 + y1) / 2 : borne(v, y0 + marge(y0, y1), y1 - marge(y0, y1)))
  const bx = (v: number) => borne(v, x0 + marge(x0, x1), x1 - marge(x0, x1))
  const bz = (v: number) => borne(v, z0 + marge(z0, z1), z1 - marge(z0, z1))
  const kV = basse ? 1.6 : 1.1
  const bxV = (v: number) => borne(v, x0 + marge(x0, x1, kV), x1 - marge(x0, x1, kV))
  const bzV = (v: number) => borne(v, z0 + marge(z0, z1, kV), z1 - marge(z0, z1, kV))
  switch (z.face) {
    case 'dessus': {
      px = bx(px)
      pz = bz(pz)
      const y = (piece.dessus ?? y1) + e
      return { cle, position: [px, y, pz], rotation: [-Math.PI / 2, 0, 0], decoupe: [x0 - px, x1 - px, -(z1 - pz), -(z0 - pz)], billboard: false }
    }
    case 'dessous': {
      px = bx(px)
      pz = bz(pz)
      return { cle, position: [px, y0 - e, pz], rotation: [Math.PI / 2, 0, 0], decoupe: [x0 - px, x1 - px, z0 - pz, z1 - pz], billboard: false }
    }
    case 'nord': {
      px = bxV(px)
      py = centrerY(py)
      return { cle, position: [px, py, z0 - e], rotation: [0, Math.PI, 0], decoupe: [-(x1 - px), -(x0 - px), y0 - py, y1 - py], billboard: false }
    }
    case 'est': {
      pz = bzV(pz)
      py = centrerY(py)
      return { cle, position: [x1 + e, py, pz], rotation: [0, Math.PI / 2, 0], decoupe: [-(z1 - pz), -(z0 - pz), y0 - py, y1 - py], billboard: false }
    }
    case 'ouest': {
      pz = bzV(pz)
      py = centrerY(py)
      return { cle, position: [x0 - e, py, pz], rotation: [0, -Math.PI / 2, 0], decoupe: [z0 - pz, z1 - pz, y0 - py, y1 - py], billboard: false }
    }
    default: {
      // sud
      px = bxV(px)
      py = centrerY(py)
      return { cle, position: [px, py, z1 + e], rotation: [0, 0, 0], decoupe: [x0 - px, x1 - px, y0 - py, y1 - py], billboard: false }
    }
  }
}

/** Boîte englobante de la scène pour un éclatement e (cadrage de la caméra). */
export function boiteScene(pieces: Piece[], e: number, cible: Boite): Boite {
  let a0 = Infinity
  let a1 = Infinity
  let a2 = Infinity
  let b0 = -Infinity
  let b1 = -Infinity
  let b2 = -Infinity
  for (const p of pieces) {
    const dx = p.decalage[0]
    const dy = p.decalage[1]
    const dz = p.decalage[2]
    const bx = p.boite
    a0 = Math.min(a0, bx[0] + dx * e)
    a1 = Math.min(a1, bx[1] + dy * e)
    a2 = Math.min(a2, bx[2] + dz * e)
    b0 = Math.max(b0, bx[3] + dx * e)
    b1 = Math.max(b1, bx[4] + dy * e)
    b2 = Math.max(b2, bx[5] + dz * e)
  }
  cible[0] = a0
  cible[1] = a1
  cible[2] = a2
  cible[3] = b0
  cible[4] = b1
  cible[5] = b2
  return cible
}
