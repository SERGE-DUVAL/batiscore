/**
 * Textures procédurales de l'usure (« Voir l'état de l'immeuble ») : générées une seule fois, dans un canvas ou
 * pixel par pixel, sans aucun fichier téléchargé, puis gardées en cache pour la session.
 *
 * Principe du « masque de révélation » : un canal ne stocke pas une couleur mais, pour chaque pixel, le moment où le
 * dégât y devient visible, codé « 1 − seuil » (plus c'est clair, plus il apparaît tôt). Le shader compare ce masque au
 * niveau d'usure (0–1) : quand le niveau monte, les fissures s'allongent et s'élargissent depuis leur origine, les
 * coulures descendent, les cloques grossissent… sans jamais apparaître d'un coup.
 */
import * as THREE from 'three'
import { COLONNE_EAU, HAUTEUR_ACROTERE, HAUTEUR_NIVEAU, LARGEUR_IMMEUBLE, PROFONDEUR } from '../contrat'

// ---------------------------------------------------------------------------
// Cotes utiles (mêmes valeurs que src/three/realiste/Immeuble.tsx)
// ---------------------------------------------------------------------------

const DEMI_L = LARGEUR_IMMEUBLE / 2
const DEMI_P = PROFONDEUR / 2

export const COTES = {
  /** Demi-épaisseur des bandeaux de dalle (EP_BANDEAU / 2). */
  demiBandeau: 0.11,
  /** Haut du socle (soubassement gris). */
  socle: 0.31,
  /** Cadre des fenêtres : demi-largeur, demi-hauteur ; appui 0,8 m sous le centre. */
  fenetre: { demiL: 0.61, demiH: 0.79, appui: 0.8, demiAppui: 0.67 },
  /** Largeur développée d'un atlas : façade (12 m) + pignon (9 m). */
  developpe: LARGEUR_IMMEUBLE + PROFONDEUR,
  /** Abscisse développée de la colonne d'eau sur le pignon est (atlas « se »). */
  sColonne: LARGEUR_IMMEUBLE + (DEMI_P - COLONNE_EAU.z),
  /** Abscisse développée de la descente d'eau pluviale sur le pignon ouest (atlas « no ») : z = P/2 − 0,4. */
  sDescente: LARGEUR_IMMEUBLE + (DEMI_P - 0.4 + DEMI_P),
  /** Haut de l'acrotère au-dessus de la dalle du toit (sous la couvertine). */
  acrotere: 0.11 + HAUTEUR_ACROTERE,
}

/** Hauteur couverte par un atlas de façade (jusqu'à la couvertine de l'acrotère). */
export function hauteurAtlas(H: number): number {
  return H + COTES.acrotere + 0.09
}

// ---------------------------------------------------------------------------
// Hasard déterministe et bruits
// ---------------------------------------------------------------------------

/** Générateur pseudo-aléatoire déterministe (mulberry32) : la même usure à chaque chargement. */
export function alea(graine: number): () => number {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function quintique(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10)
}

/** Bruit de valeur périodique : `periode` cellules sur `taille` pixels (la texture se répète sans couture). */
function bruitValeur(taille: number, periode: number, graine: number): Float32Array {
  const r = alea(graine)
  const reseau = new Float32Array(periode * periode)
  for (let i = 0; i < reseau.length; i++) reseau[i] = r()
  const res = new Float32Array(taille * taille)
  const k = periode / taille
  for (let y = 0; y < taille; y++) {
    const fy = y * k
    const iy = Math.floor(fy)
    const sy = quintique(fy - iy)
    const l0 = (iy % periode) * periode
    const l1 = ((iy + 1) % periode) * periode
    for (let x = 0; x < taille; x++) {
      const fx = x * k
      const ix = Math.floor(fx)
      const sx = quintique(fx - ix)
      const c0 = ix % periode
      const c1 = (ix + 1) % periode
      const a = reseau[l0 + c0]
      const b = reseau[l0 + c1]
      const c = reseau[l1 + c0]
      const d = reseau[l1 + c1]
      res[y * taille + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
    }
  }
  return res
}

/** Bruit fractal (somme d'octaves) périodique. */
function fbm(taille: number, periode: number, octaves: number, graine: number): Float32Array {
  const res = new Float32Array(taille * taille)
  let amplitude = 1
  let total = 0
  for (let o = 0; o < octaves; o++) {
    const p = periode * 2 ** o
    if (p > taille) break
    const b = bruitValeur(taille, p, graine + o * 101)
    for (let i = 0; i < res.length; i++) res[i] += b[i] * amplitude
    total += amplitude
    amplitude *= 0.5
  }
  for (let i = 0; i < res.length; i++) res[i] /= total
  return res
}

/** Égalisation d'histogramme : valeurs uniformément réparties sur [0, 1] (seuils prévisibles dans le shader). */
function egaliser(v: Float32Array): Float32Array {
  const n = v.length
  const ordre = new Uint32Array(n)
  for (let i = 0; i < n; i++) ordre[i] = i
  ordre.sort((a, b) => v[a] - v[b])
  const res = new Float32Array(n)
  for (let rang = 0; rang < n; rang++) res[ordre[rang]] = rang / (n - 1)
  return res
}

/** Cellules de Voronoï périodiques : distance au bord de cellule le plus proche (0 sur le bord, ~1 au cœur). */
function cellules(taille: number, nb: number, graine: number): Float32Array {
  const r = alea(graine)
  const sites = new Float32Array(nb * nb * 2)
  for (let i = 0; i < nb * nb; i++) {
    sites[i * 2] = 0.12 + r() * 0.76
    sites[i * 2 + 1] = 0.12 + r() * 0.76
  }
  const res = new Float32Array(taille * taille)
  const k = nb / taille
  for (let y = 0; y < taille; y++) {
    const fy = (y + 0.5) * k
    const cy = Math.floor(fy)
    for (let x = 0; x < taille; x++) {
      const fx = (x + 0.5) * k
      const cx = Math.floor(fx)
      let d1 = 9
      let d2 = 9
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const gx = cx + i
          const gy = cy + j
          const sx = ((gx % nb) + nb) % nb
          const sy = ((gy % nb) + nb) % nb
          const s = (sy * nb + sx) * 2
          const dx = gx + sites[s] - fx
          const dy = gy + sites[s + 1] - fy
          const d = Math.sqrt(dx * dx + dy * dy)
          if (d < d1) {
            d2 = d1
            d1 = d
          } else if (d < d2) d2 = d
        }
      }
      res[y * taille + x] = Math.min(1, (d2 - d1) * 2.2)
    }
  }
  return res
}

// ---------------------------------------------------------------------------
// Cache
// ---------------------------------------------------------------------------

const cache = new Map<string, THREE.Texture>()

function enCache<T extends THREE.Texture>(cle: string, creer: () => T): T {
  const deja = cache.get(cle)
  if (deja) return deja as T
  const t = creer()
  cache.set(cle, t)
  return t
}

function texturePixels(donnees: Uint8Array, l: number, h: number, repeter: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(donnees, l, h, THREE.RGBAFormat, THREE.UnsignedByteType)
  t.wrapS = t.wrapT = repeter ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

const octet = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))

/**
 * Bruits de l'usure (256 px, se répète) : R et G = bruits fractals égalisés (plaques de peinture, auréoles d'humidité),
 * B = grain fin égalisé, A = petites cellules (écailles de peinture, cristaux de salpêtre).
 */
export function bruitUsure(): THREE.DataTexture {
  return enCache('bruit', () => {
    const n = 256
    const r = egaliser(fbm(n, 4, 5, 11))
    const g = egaliser(fbm(n, 6, 4, 23))
    const b = egaliser(fbm(n, 24, 3, 37))
    const a = cellules(n, 28, 41)
    const donnees = new Uint8Array(n * n * 4)
    for (let i = 0; i < n * n; i++) {
      donnees[i * 4] = octet(r[i])
      donnees[i * 4 + 1] = octet(g[i])
      donnees[i * 4 + 2] = octet(b[i])
      donnees[i * 4 + 3] = octet(a[i])
    }
    return texturePixels(donnees, n, n, true)
  })
}

// ---------------------------------------------------------------------------
// Atlas des façades : fissures (R), coulures noires (G), taches de rouille ou d'eau (B)
// ---------------------------------------------------------------------------

type Canal = 0 | 1 | 2
type Point = [number, number]

function couleurCanal(canal: Canal, v: number): string {
  const x = octet(v)
  return canal === 0 ? `rgb(${x},0,0)` : canal === 1 ? `rgb(0,${x},0)` : `rgb(0,0,${x})`
}

/** Un tracé révélé progressivement : t0 = niveau où il commence à sa racine, t1 = niveau où il atteint sa pointe. */
interface Trace {
  pts: Point[]
  t0: number
  t1: number
  /** Largeur maximale (m) à la racine ; la fissure s'affine vers sa pointe. */
  largeur: number
}

/** Rend un tracé plus naturel : chaque segment est redécoupé avec un léger zigzag. */
function naturel(r: () => number, pts: Point[], amplitude = 0.1): Point[] {
  const res: Point[] = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const l = Math.hypot(x1 - x0, y1 - y0)
    if (l > 0.06) {
      const nx = -(y1 - y0) / l
      const ny = (x1 - x0) / l
      for (const u of [0.35, 0.68]) {
        const d = (r() - 0.5) * l * amplitude
        res.push([x0 + (x1 - x0) * u + nx * d, y0 + (y1 - y0) * u + ny * d])
      }
    }
    res.push(pts[i])
  }
  return res
}

/**
 * Fissure dessinée comme un « champ » : 4 traits superposés de plus en plus fins et de plus en plus clairs
 * (profil en toit), dégradé du départ vers la pointe. Composition « lighten » : chaque canal garde le maximum.
 */
function dessinerTrace(ctx: CanvasRenderingContext2D, canal: Canal, tr: Trace) {
  const n = tr.pts.length
  if (n < 2) return
  const [xa, ya] = tr.pts[0]
  const [xb, yb] = tr.pts[n - 1]
  if (Math.hypot(xb - xa, yb - ya) < 1e-3) return
  const cumul = [0]
  for (let i = 1; i < n; i++) cumul.push(cumul[i - 1] + Math.hypot(tr.pts[i][0] - tr.pts[i - 1][0], tr.pts[i][1] - tr.pts[i - 1][1]))
  const total = cumul[n - 1] || 1
  const N = 4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let k = 1; k <= N; k++) {
    const f = k / N
    const g = ctx.createLinearGradient(xa, ya, xb, yb)
    g.addColorStop(0, couleurCanal(canal, (1 - tr.t0) * f))
    g.addColorStop(1, couleurCanal(canal, (1 - tr.t1) * f))
    ctx.strokeStyle = g
    for (let i = 0; i < n - 1; i++) {
      const u = cumul[i] / total
      ctx.lineWidth = tr.largeur * (1 - 0.62 * u) * ((N - k + 1) / N)
      ctx.beginPath()
      ctx.moveTo(tr.pts[i][0], tr.pts[i][1])
      ctx.lineTo(tr.pts[i + 1][0], tr.pts[i + 1][1])
      ctx.stroke()
    }
  }
}

/** Fissure en escalier : elle suit les joints (montées et paliers), du pied vers le haut. */
function escalier(r: () => number, s0: number, y0: number, sens: number, hauteur: number): Point[] {
  const pts: Point[] = [[s0, y0]]
  let s = s0
  let y = y0
  while (y - y0 < hauteur) {
    y += 0.15 + r() * 0.12
    s += (r() - 0.5) * 0.02
    pts.push([s, y])
    s += sens * (0.07 + r() * 0.2)
    y += (r() - 0.5) * 0.025
    pts.push([s, y])
  }
  return pts
}

/** Fissure en biais (au coin d'une fenêtre) : ligne brisée qui garde un cap moyen. */
function biais(r: () => number, s0: number, y0: number, angle: number, longueur: number): Point[] {
  const pts: Point[] = [[s0, y0]]
  let s = s0
  let y = y0
  let d = 0
  while (d < longueur) {
    const pas = 0.05 + r() * 0.07
    const a = angle + (r() - 0.5) * 1.1
    s += Math.cos(a) * pas
    y += Math.sin(a) * pas
    d += pas
    pts.push([s, y])
  }
  return pts
}

/** Courte ramification qui part d'un point d'une fissure. */
function branche(r: () => number, tr: Trace, angle: number, longueur: number, decalage: number): Trace | null {
  if (tr.pts.length < 6) return null
  const i = Math.floor(tr.pts.length * (0.25 + r() * 0.5))
  const [s, y] = tr.pts[i]
  const u = i / (tr.pts.length - 1)
  const t = tr.t0 + (tr.t1 - tr.t0) * u + decalage
  return { pts: biais(r, s, y, angle, longueur), t0: Math.min(0.97, t), t1: Math.min(0.99, t + 0.18), largeur: tr.largeur * 0.55 }
}

/** Coulure verticale (champ : 1 − seuil, révélée du haut vers le bas), dessinée en 3 formes emboîtées. */
interface Coulure {
  s: number
  yHaut: number
  longueur: number
  largeur: number
  t0: number
  t1: number
  intensite: number
  derive: number
}

function dessinerCoulure(ctx: CanvasRenderingContext2D, canal: Canal, c: Coulure, r: () => number) {
  const n = 7
  const centre: Point[] = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    centre.push([c.s + c.derive * u + (i > 0 ? (r() - 0.5) * c.largeur * 0.3 : 0), c.yHaut - u * c.longueur])
  }
  for (let k = 1; k <= 3; k++) {
    const etroit = (4 - k) / 3
    const f = (k / 3) * c.intensite
    const g = ctx.createLinearGradient(0, c.yHaut, 0, c.yHaut - c.longueur)
    g.addColorStop(0, couleurCanal(canal, (1 - c.t0) * f))
    g.addColorStop(0.82, couleurCanal(canal, (1 - c.t1) * f))
    g.addColorStop(1, couleurCanal(canal, 0))
    ctx.fillStyle = g
    ctx.beginPath()
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const w = (c.largeur * (1 - 0.6 * u) * etroit) / 2
      if (i === 0) ctx.moveTo(centre[i][0] - w, centre[i][1])
      else ctx.lineTo(centre[i][0] - w, centre[i][1])
    }
    for (let i = n; i >= 0; i--) {
      const u = i / n
      const w = (c.largeur * (1 - 0.6 * u) * etroit) / 2
      ctx.lineTo(centre[i][0] + w, centre[i][1])
    }
    ctx.closePath()
    ctx.fill()
  }
}

/** Tache ronde (auréole) : champ radial « 1 − seuil » qui s'étend avec le niveau. */
function dessinerTache(ctx: CanvasRenderingContext2D, canal: Canal, s: number, y: number, rx: number, ry: number, t0: number, intensite: number) {
  ctx.save()
  ctx.translate(s, y)
  ctx.scale(rx, ry)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, couleurCanal(canal, (1 - t0) * intensite))
  g.addColorStop(0.55, couleurCanal(canal, (1 - t0) * intensite * 0.62))
  g.addColorStop(1, couleurCanal(canal, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, 1, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export interface Fenetre {
  /** Abscisse développée du centre (m). */
  s: number
  /** Hauteur du centre (m). */
  y: number
  etage: number
}

export interface ParamsAtlas {
  /** « se » : façade sud + pignon est ; « no » : façade nord + pignon ouest. */
  groupe: 'se' | 'no'
  /** Hauteur de la dalle du toit. */
  H: number
  niveaux: number
  fenetres: Fenetre[]
  /** Porte d'entrée (façade sud) : abscisse développée du centre et largeur. */
  porte: { s: number; largeur: number; hauteur: number } | null
  /** Résolution (pixels par mètre). */
  ppm: number
}

export interface AtlasFacades {
  texture: THREE.CanvasTexture
  /** Passage des coordonnées (s, y) en mètres aux coordonnées de texture (u, v). */
  echelle: [number, number]
}

function fissuresAtlas(p: ParamsAtlas, r: () => number): Trace[] {
  const res: Trace[] = []
  const pied = COTES.socle + 0.03
  const F = COTES.fenetre
  const ajouter = (tr: Trace) => {
    res.push(tr)
    if (tr.pts.length > 8 && r() < 0.75) {
      const b = branche(r, tr, Math.atan2(1, (r() < 0.5 ? -1 : 1) * (0.6 + r())), 0.25 + r() * 0.35, 0.12)
      if (b) res.push(b)
    }
  }
  const se = p.groupe === 'se'
  const decalage = se ? 0 : 0.08

  // 1. Fissures en escalier qui partent du pied des angles (retrait-gonflement des argiles).
  //    Sur les façades à fenêtres, elles montent vers l'appui de la première fenêtre ; sur les pignons, plus haut.
  const angles: Array<{ s: number; sens: number; t0: number; hauteur: number; largeur: number }> = se
    ? [
        { s: 12.17, sens: 1, t0: 0, hauteur: 2.45, largeur: 0.085 },
        { s: 11.84, sens: -1, t0: 0.04, hauteur: 0.5, largeur: 0.07 },
        { s: 0.16, sens: 1, t0: 0.12, hauteur: 0.46, largeur: 0.065 },
        { s: 20.83, sens: -1, t0: 0.26, hauteur: 2.2, largeur: 0.065 },
      ]
    : [
        { s: 20.83, sens: -1, t0: 0.02, hauteur: 2.45, largeur: 0.08 },
        { s: 12.17, sens: 1, t0: 0.28, hauteur: 1.8, largeur: 0.06 },
        { s: 11.84, sens: -1, t0: 0.2, hauteur: 0.46, largeur: 0.06 },
        { s: 0.16, sens: 1, t0: 0.3, hauteur: 0.46, largeur: 0.06 },
      ]
  for (const a of angles) {
    const tr: Trace = { pts: naturel(r, escalier(r, a.s, pied, a.sens, a.hauteur)), t0: a.t0 + decalage, t1: a.t0 + decalage + 0.42, largeur: a.largeur }
    ajouter(tr)
    // Sur un pignon, la fissure reprend au-dessus du bandeau du 1er étage.
    if (a.hauteur > 1.5 && p.niveaux >= 1) {
      const fin = tr.pts[tr.pts.length - 1]
      const suite: Trace = {
        pts: naturel(r, escalier(r, fin[0] + a.sens * 0.05, HAUTEUR_NIVEAU + COTES.demiBandeau + 0.04, a.sens, 1.7 + r() * 0.8)),
        t0: Math.min(0.95, a.t0 + decalage + 0.3),
        t1: Math.min(0.99, a.t0 + decalage + 0.62),
        largeur: a.largeur * 0.8,
      }
      ajouter(suite)
    }
  }

  // 2. Fissure horizontale au-dessus du socle, près de l'angle le plus touché.
  {
    const s0 = se ? 11.75 : 20.7
    const pts: Point[] = []
    for (let i = 0; i <= 18; i++) pts.push([s0 - i * (se ? 0.17 : 0.2), pied + 0.08 + (r() - 0.5) * 0.05 + i * 0.004])
    res.push({ pts: naturel(r, pts, 0.25), t0: 0.34 + decalage, t1: 0.7 + decalage, largeur: 0.045 })
  }

  // 3. Fissures en biais aux coins des fenêtres : d'abord les étages bas et les fenêtres proches des angles.
  const largeurFacade = LARGEUR_IMMEUBLE
  const candidates = p.fenetres
    .filter((f) => f.s < largeurFacade)
    .map((f) => ({ f, score: f.etage * 1.05 + (Math.min(f.s, largeurFacade - f.s) / (largeurFacade / 2)) * 0.9 + r() * 0.35 }))
    .sort((a, b) => a.score - b.score)
  const N = Math.max(1, candidates.length)
  candidates.forEach(({ f }, rang) => {
    const haut = f.etage >= 3
    if (haut && r() < 0.55) return
    const vers = f.s < largeurFacade / 2 ? -1 : 1 // vers l'angle le plus proche
    const t = (haut ? 0.62 : 0.14) + (haut ? 0.22 : 0.52) * (rang / N) + r() * 0.06 + decalage
    if (t > 0.92) return
    const base = f.etage * HAUTEUR_NIVEAU + COTES.demiBandeau
    const plafond = (f.etage + 1) * HAUTEUR_NIVEAU - COTES.demiBandeau
    const yAppui = f.y - F.appui - 0.05
    const yLinteau = f.y + F.demiH + 0.01
    const bas = Math.max(0.25, yAppui - Math.max(f.etage === 0 ? pied : base, 0) + 0.05)
    // a. sous l'appui, côté angle : vers le bas et vers l'angle
    ajouter({ pts: naturel(r, biais(r, f.s + vers * (F.demiAppui - 0.05), yAppui, vers > 0 ? -0.95 : -2.19, bas * (0.9 + r() * 0.5))), t0: t, t1: t + 0.24, largeur: 0.06 })
    // b. au-dessus du linteau, côté opposé : vers le haut
    ajouter({ pts: naturel(r, biais(r, f.s - vers * F.demiL, yLinteau, vers > 0 ? 2.05 : 1.09, (plafond - yLinteau) * (1.1 + r() * 0.4))), t0: t + 0.07, t1: t + 0.3, largeur: 0.055 })
    // c. plus tard : l'autre coin haut, puis l'autre coin bas
    if (r() < 0.8)
      ajouter({ pts: naturel(r, biais(r, f.s + vers * F.demiL, yLinteau, vers > 0 ? 1.02 : 2.12, (plafond - yLinteau) * (1 + r() * 0.5))), t0: t + 0.2, t1: t + 0.42, largeur: 0.045 })
    if (r() < 0.6)
      ajouter({ pts: naturel(r, biais(r, f.s - vers * (F.demiAppui - 0.05), yAppui, vers > 0 ? -2.25 : -0.89, bas * (0.7 + r() * 0.5))), t0: t + 0.3, t1: t + 0.5, largeur: 0.04 })
  })

  // 4. Au-dessus de la porte d'entrée (linteau), côté façade sud.
  if (p.porte) {
    const yL = COTES.socle + p.porte.hauteur + 0.06
    ajouter({ pts: naturel(r, biais(r, p.porte.s + p.porte.largeur / 2 + 0.05, yL, 0.95, 0.35)), t0: 0.4, t1: 0.65, largeur: 0.05 })
  }

  // 5. Fines fissures éparses sur les pignons et en bas des façades (niveaux élevés seulement).
  for (let i = 0; i < 9; i++) {
    const surPignon = i < 5
    const s = surPignon ? largeurFacade + 0.8 + r() * 7.4 : 0.6 + r() * 10.8
    const y = pied + 0.2 + r() * (surPignon ? 4.6 : 2.2)
    if (!surPignon && p.fenetres.some((f) => Math.abs(f.s - s) < F.demiL + 0.15 && Math.abs(f.y - y) < F.demiH + 0.2)) continue
    const angle = (r() < 0.5 ? 1 : -1) * (0.9 + r() * 0.5) + (r() < 0.5 ? 0 : Math.PI)
    res.push({ pts: naturel(r, biais(r, s, y, angle, 0.35 + r() * 0.6)), t0: 0.55 + r() * 0.3, t1: 0.95, largeur: 0.035 })
  }
  return res
}

function coulures(p: ParamsAtlas, r: () => number): Coulure[] {
  const res: Coulure[] = []
  const F = COTES.fenetre
  const yCouvertine = p.H + COTES.acrotere - 0.02
  // Sous la couvertine de l'acrotère : nombreuses coulures noires de longueurs variées.
  let s = 0.1
  while (s < COTES.developpe - 0.05) {
    const longue = r() < 0.28
    res.push({
      s,
      yHaut: yCouvertine,
      longueur: longue ? 1.6 + r() * 2.6 : 0.35 + r() * 1.1,
      largeur: 0.05 + r() * 0.16,
      t0: r() * 0.32,
      t1: 0.5 + r() * 0.45,
      intensite: 0.55 + r() * 0.45,
      derive: (r() - 0.5) * 0.12,
    })
    s += 0.18 + r() * 0.55
  }
  // Sous les appuis de fenêtres : les « moustaches » aux deux extrémités, et un voile au milieu.
  for (const f of p.fenetres) {
    const y = f.y - F.appui - 0.04
    const t = 0.05 + r() * 0.45 + f.etage * 0.02
    for (const cote of [-1, 1]) {
      res.push({
        s: f.s + cote * (F.demiAppui - 0.08 - r() * 0.06),
        yHaut: y,
        longueur: 0.45 + r() * 1.2,
        largeur: 0.05 + r() * 0.07,
        t0: t + r() * 0.12,
        t1: t + 0.45 + r() * 0.2,
        intensite: 0.62 + r() * 0.38,
        derive: (r() - 0.5) * 0.06,
      })
    }
    res.push({ s: f.s, yHaut: y, longueur: 0.35 + r() * 0.5, largeur: 0.9, t0: t + 0.2, t1: t + 0.6, intensite: 0.42, derive: 0 })
  }
  // Sous les bandeaux des dalles : quelques coulures plus discrètes.
  for (let n = 1; n <= p.niveaux; n++) {
    const y = n * HAUTEUR_NIVEAU - COTES.demiBandeau - 0.01
    const nb = 5 + Math.floor(r() * 5)
    for (let i = 0; i < nb; i++) {
      res.push({
        s: 0.3 + r() * (COTES.developpe - 0.6),
        yHaut: y,
        longueur: 0.25 + r() * 0.9,
        largeur: 0.05 + r() * 0.12,
        t0: 0.28 + r() * 0.45,
        t1: 0.9,
        intensite: 0.45 + r() * 0.35,
        derive: (r() - 0.5) * 0.05,
      })
    }
  }
  return res
}

/**
 * Atlas d'une paire de faces développées (façade de 12 m puis pignon de 9 m, en continuité autour de l'angle).
 * R : fissures · G : coulures noires (salissures) · B : rouille sous la colonne d'eau (« se ») ou traces d'eau
 * sous la descente pluviale (« no »).
 */
export function atlasFacades(p: ParamsAtlas): AtlasFacades {
  const hauteur = hauteurAtlas(p.H)
  const l = Math.min(2048, Math.ceil(COTES.developpe * p.ppm))
  const h = Math.min(2048, Math.ceil(hauteur * p.ppm))
  const cle = `atlas:${p.groupe}:${p.H}:${p.ppm}:${p.porte ? 1 : 0}:${p.fenetres.map((f) => `${f.s.toFixed(2)},${f.y.toFixed(2)}`).join(';')}`
  const texture = enCache(cle, () => {
    const canvas = document.createElement('canvas')
    canvas.width = l
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, l, h)
      // repère en mètres, y vers le haut
      ctx.setTransform(l / COTES.developpe, 0, 0, -h / hauteur, 0, h)
      ctx.globalCompositeOperation = 'lighten'
      const r = alea(p.groupe === 'se' ? 9001 : 9002)
      for (const tr of fissuresAtlas(p, r)) dessinerTrace(ctx, 0, tr)
      for (const c of coulures(p, r)) dessinerCoulure(ctx, 1, c, r)
      // éclaboussures de terre en pied de mur
      const g = ctx.createLinearGradient(0, COTES.socle, 0, COTES.socle + 0.55)
      g.addColorStop(0, couleurCanal(1, 0.5))
      g.addColorStop(1, couleurCanal(1, 0))
      ctx.fillStyle = g
      ctx.fillRect(0, 0, COTES.developpe, COTES.socle + 0.55)
      if (p.groupe === 'se') {
        // rouille sous les colliers de la colonne d'eau
        const sc = COTES.sColonne
        for (let n = 0; n <= p.niveaux; n++) {
          const y = n * HAUTEUR_NIVEAU + 2.56
          const nb = 2 + Math.floor(r() * 2)
          for (let i = 0; i < nb; i++) {
            dessinerCoulure(
              ctx,
              2,
              { s: sc + (r() - 0.5) * 0.4, yHaut: y, longueur: 0.4 + r() * 1.3, largeur: 0.06 + r() * 0.1, t0: r() * 0.4 + n * 0.03, t1: 0.75 + r() * 0.2, intensite: 0.7 + r() * 0.3, derive: (r() - 0.5) * 0.08 },
              r,
            )
          }
        }
        dessinerTache(ctx, 2, sc, COTES.socle + 0.15, 0.45, 0.5, 0.2, 0.9)
      } else {
        // traces d'eau sous la descente pluviale : débordement de la boîte à eau, joints, pied éclaboussé
        const sd = COTES.sDescente
        const yBoite = p.H + 0.7
        for (let i = 0; i < 9; i++) {
          dessinerCoulure(
            ctx,
            2,
            { s: sd + (r() - 0.5) * 0.7, yHaut: yBoite, longueur: 0.8 + r() * 3.2, largeur: 0.08 + r() * 0.2, t0: r() * 0.35, t1: 0.7 + r() * 0.25, intensite: 0.7 + r() * 0.3, derive: (r() - 0.5) * 0.3 },
            r,
          )
        }
        for (let n = 1; n <= p.niveaux; n++) {
          dessinerCoulure(
            ctx,
            2,
            { s: sd + (r() - 0.5) * 0.2, yHaut: n * HAUTEUR_NIVEAU - 0.3, longueur: 0.4 + r() * 0.9, largeur: 0.08 + r() * 0.1, t0: 0.3 + r() * 0.4, t1: 0.95, intensite: 0.8, derive: 0 },
            r,
          )
        }
        dessinerTache(ctx, 2, sd, COTES.socle + 0.2, 0.75, 1.05, 0.05, 1)
        dessinerTache(ctx, 2, sd - 0.35, COTES.socle + 0.1, 0.5, 0.5, 0.25, 0.9)
      }
    }
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.NoColorSpace
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.magFilter = THREE.LinearFilter
    t.generateMipmaps = true
    t.anisotropy = 8
    t.needsUpdate = true
    return t
  })
  return { texture, echelle: [1 / COTES.developpe, 1 / hauteur] }
}

// ---------------------------------------------------------------------------
// Toit-terrasse : faïençage (R), cloques (G), rustines (B), traces de flaques (A)
// ---------------------------------------------------------------------------

/** Emprise du revêtement du toit (intérieur de l'acrotère). */
export const TOIT = { demiX: DEMI_L + 0.12 - 0.25 - 0.01, demiZ: DEMI_P + 0.12 - 0.25 - 0.01 }

/** Zones occupées sur le toit (édicule d'accès, ventilations) : pas de cloque ni de flaque dessous. */
const OBSTACLES_TOIT: Array<[number, number, number, number]> = [
  [-4.85, -3.5, -1.95, -1.1],
  [2.0, -3.3, 4.6, -2.5],
]

function surObstacle(x: number, z: number, marge: number): boolean {
  return OBSTACLES_TOIT.some(([x0, z0, x1, z1]) => x > x0 - marge && x < x1 + marge && z > z0 - marge && z < z1 + marge)
}

export function textureToitUsure(ppm = 64): THREE.DataTexture {
  return enCache(`toit:${ppm}`, () => {
    const lx = TOIT.demiX * 2
    const lz = TOIT.demiZ * 2
    const L = Math.ceil(lx * ppm)
    const Hh = Math.ceil(lz * ppm)
    const r = alea(4242)
    // cloques
    const cloques: Array<{ x: number; z: number; rx: number; rz: number; t: number }> = []
    while (cloques.length < 34) {
      const x = (r() - 0.5) * (lx - 0.8)
      const z = (r() - 0.5) * (lz - 0.8)
      if (surObstacle(x, z, 0.4)) continue
      const rx = 0.14 + r() * 0.34
      cloques.push({ x, z, rx, rz: rx * (0.65 + r() * 0.5), t: r() * 0.75 })
    }
    // rustines (réparations anciennes)
    const rustines: Array<{ x: number; z: number; a: number; dx: number; dz: number; t: number }> = []
    while (rustines.length < 7) {
      const x = (r() - 0.5) * (lx - 2)
      const z = (r() - 0.5) * (lz - 2)
      if (surObstacle(x, z, 0.8)) continue
      rustines.push({ x, z, a: (r() - 0.5) * 0.5, dx: 0.35 + r() * 0.55, dz: 0.3 + r() * 0.45, t: 0.15 + r() * 0.55 })
    }
    // flaques (points bas, près des angles et le long de l'acrotère sud)
    const flaques: Array<{ x: number; z: number; rx: number; rz: number; t: number }> = [
      { x: -3.4, z: 2.5, rx: 1.35, rz: 0.8, t: 0.12 },
      { x: 1.5, z: 1.4, rx: 1.0, rz: 0.7, t: 0.3 },
      { x: 3.9, z: 3.1, rx: 0.9, rz: 0.55, t: 0.2 },
      { x: 4.2, z: -0.6, rx: 0.8, rz: 0.6, t: 0.45 },
      { x: -1.2, z: -0.4, rx: 0.7, rz: 0.45, t: 0.55 },
    ]
    // grands polygones (fissures principales) et faïençage fin, déformés par un bruit
    const deformation = fbm(128, 4, 3, 55)
    const zones = fbm(128, 3, 3, 56)
    const echGros = 1.9
    const echFin = 0.42
    const rg = alea(77)
    const rf = alea(78)
    const nxg = Math.ceil(lx / echGros) + 2
    const nzg = Math.ceil(lz / echGros) + 2
    const sg = new Float32Array(nxg * nzg * 2)
    for (let i = 0; i < nxg * nzg; i++) {
      sg[i * 2] = 0.15 + rg() * 0.7
      sg[i * 2 + 1] = 0.15 + rg() * 0.7
    }
    const nxf = Math.ceil(lx / echFin) + 2
    const nzf = Math.ceil(lz / echFin) + 2
    const sf = new Float32Array(nxf * nzf * 2)
    for (let i = 0; i < nxf * nzf; i++) {
      sf[i * 2] = 0.1 + rf() * 0.8
      sf[i * 2 + 1] = 0.1 + rf() * 0.8
    }
    const bord = (x: number, z: number, ech: number, nx: number, nz: number, s: Float32Array) => {
      const fx = x / ech
      const fz = z / ech
      const cx = Math.floor(fx)
      const cz = Math.floor(fz)
      let d1 = 9
      let d2 = 9
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const gx = cx + i
          const gz = cz + j
          if (gx < 0 || gz < 0 || gx >= nx || gz >= nz) continue
          const k = (gz * nx + gx) * 2
          const dx = gx + s[k] - fx
          const dz = gz + s[k + 1] - fz
          const d = Math.sqrt(dx * dx + dz * dz)
          if (d < d1) {
            d2 = d1
            d1 = d
          } else if (d < d2) d2 = d
        }
      }
      return ((d2 - d1) / 2) * ech
    }
    const echantillon = (v: Float32Array, x: number, z: number) => {
      const u = ((((x / 6) % 1) + 1) % 1) * 128
      const w = ((((z / 6) % 1) + 1) % 1) * 128
      return v[(Math.floor(w) % 128) * 128 + (Math.floor(u) % 128)]
    }
    const donnees = new Uint8Array(L * Hh * 4)
    for (let j = 0; j < Hh; j++) {
      const z = -TOIT.demiZ + ((j + 0.5) / Hh) * lz
      for (let i = 0; i < L; i++) {
        const x = -TOIT.demiX + ((i + 0.5) / L) * lx
        const dfx = (echantillon(deformation, x, z) - 0.5) * 0.5
        const dfz = (echantillon(deformation, z + 3.1, x - 1.7) - 0.5) * 0.5
        const xx = x + TOIT.demiX + 1 + dfx
        const zz = z + TOIT.demiZ + 1 + dfz
        // R : fissures (grandes mailles d'abord, puis faïençage par zones)
        const eg = bord(xx, zz, echGros, nxg, nzg, sg)
        const ef = bord(xx, zz, echFin, nxf, nzf, sf)
        const zone = echantillon(zones, x * 0.7, z * 0.7)
        const tg = 0.12 + 0.35 * zone
        const tf = 0.35 + 0.5 * (1 - zone)
        const champG = Math.max(0, 1 - eg / 0.05) * (1 - tg)
        const champF = Math.max(0, 1 - ef / 0.03) * (1 - tf)
        const R = Math.max(champG, champF)
        // G : cloques (dôme dont le rayon visible grandit avec le niveau)
        let G = 0
        for (const c of cloques) {
          const dx = (x - c.x) / c.rx
          const dz = (z - c.z) / c.rz
          const d2 = dx * dx + dz * dz
          if (d2 < 1) G = Math.max(G, (1 - c.t) * (1 - d2))
        }
        // B : rustines (rectangle légèrement tourné, bord net)
        let B = 0
        for (const p of rustines) {
          const ca = Math.cos(p.a)
          const sa = Math.sin(p.a)
          const lx2 = (x - p.x) * ca + (z - p.z) * sa
          const lz2 = -(x - p.x) * sa + (z - p.z) * ca
          const m = Math.min(p.dx - Math.abs(lx2), p.dz - Math.abs(lz2))
          if (m > 0) B = Math.max(B, (1 - p.t) * (0.55 + 0.45 * Math.min(1, m / 0.06)))
        }
        // A : flaques (auréoles qui s'étendent)
        let A = 0
        for (const f of flaques) {
          const bruitBord = (echantillon(deformation, x * 1.7, z * 1.7) - 0.5) * 0.5
          const dx = (x - f.x) / f.rx
          const dz = (z - f.z) / f.rz
          const d = Math.sqrt(dx * dx + dz * dz) + bruitBord
          if (d < 1) A = Math.max(A, (1 - f.t) * (1 - d))
        }
        const k = (j * L + i) * 4
        donnees[k] = octet(R)
        donnees[k + 1] = octet(G)
        donnees[k + 2] = octet(B)
        donnees[k + 3] = octet(A)
      }
    }
    return texturePixels(donnees, L, Hh, false)
  })
}

// ---------------------------------------------------------------------------
// Sol craquelé autour de l'immeuble : fissures (R), teinte des plaques (G), seuil d'apparition (B), fissures fines (A)
// ---------------------------------------------------------------------------

/** Emprise de la texture du sol (m), centrée sur l'immeuble. */
export const SOL = { demiX: DEMI_L + 8.5, demiZ: DEMI_P + 8.5 }

export function textureSolUsure(ppm = 28): THREE.DataTexture {
  return enCache(`sol:${ppm}`, () => {
    const lx = SOL.demiX * 2
    const lz = SOL.demiZ * 2
    const L = Math.ceil(lx * ppm)
    const Hh = Math.ceil(lz * ppm)
    const deformation = fbm(128, 4, 3, 61)
    const echantillon = (x: number, z: number) => {
      const u = ((((x / 9) % 1) + 1) % 1) * 128
      const w = ((((z / 9) % 1) + 1) % 1) * 128
      return deformation[(Math.floor(w) % 128) * 128 + (Math.floor(u) % 128)]
    }
    const grille = (ech: number, graine: number) => {
      const nx = Math.ceil(lx / ech) + 2
      const nz = Math.ceil(lz / ech) + 2
      const r = alea(graine)
      const s = new Float32Array(nx * nz * 3)
      for (let i = 0; i < nx * nz; i++) {
        s[i * 3] = 0.1 + r() * 0.8
        s[i * 3 + 1] = 0.1 + r() * 0.8
        s[i * 3 + 2] = r()
      }
      return { ech, nx, nz, s }
    }
    const gros = grille(1.15, 71)
    const fin = grille(0.5, 72)
    const res = { d1: 0, d2: 0, id: 0 }
    const voronoi = (x: number, z: number, g: { ech: number; nx: number; nz: number; s: Float32Array }) => {
      const fx = x / g.ech
      const fz = z / g.ech
      const cx = Math.floor(fx)
      const cz = Math.floor(fz)
      res.d1 = 9
      res.d2 = 9
      res.id = 0
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const gx = cx + i
          const gz = cz + j
          if (gx < 0 || gz < 0 || gx >= g.nx || gz >= g.nz) continue
          const k = (gz * g.nx + gx) * 3
          const dx = gx + g.s[k] - fx
          const dz = gz + g.s[k + 1] - fz
          const d = Math.sqrt(dx * dx + dz * dz)
          if (d < res.d1) {
            res.d2 = res.d1
            res.d1 = d
            res.id = k
          } else if (d < res.d2) res.d2 = d
        }
      }
    }
    const donnees = new Uint8Array(L * Hh * 4)
    for (let j = 0; j < Hh; j++) {
      const z = -SOL.demiZ + ((j + 0.5) / Hh) * lz
      for (let i = 0; i < L; i++) {
        const x = -SOL.demiX + ((i + 0.5) / L) * lx
        const xx = x + SOL.demiX + 1 + (echantillon(x, z) - 0.5) * 0.7
        const zz = z + SOL.demiZ + 1 + (echantillon(z + 4.3, x - 2.9) - 0.5) * 0.7
        voronoi(xx, zz, gros)
        const eGros = ((res.d2 - res.d1) / 2) * gros.ech
        const k = res.id
        // centre de la cellule, en coordonnées de la scène, pour le seuil d'apparition
        const sx = ((Math.floor(k / 3) % gros.nx) + gros.s[k]) * gros.ech - SOL.demiX - 1
        const sz = (Math.floor(k / 3 / gros.nx) + gros.s[k + 1]) * gros.ech - SOL.demiZ - 1
        const qx = Math.max(Math.abs(sx) - DEMI_L, 0)
        const qz = Math.max(Math.abs(sz) - DEMI_P, 0)
        const distance = Math.hypot(qx, qz)
        const hasard = gros.s[k + 2]
        const seuil = Math.max(0.02, Math.min(0.98, (distance - 1.2) / 6.2 + (hasard - 0.5) * 0.16))
        const teinte = 0.25 + hasard * 0.5 + Math.max(0, 1 - eGros / 0.16) * 0.3
        const R = Math.max(0, 1 - eGros / 0.075)
        voronoi(xx * 1.03 + 0.37, zz * 1.03 - 0.21, fin)
        const eFin = ((res.d2 - res.d1) / 2) * fin.ech
        const garde = fin.s[res.id + 2] < 0.55 ? 1 : 0
        const A = Math.max(0, 1 - eFin / 0.045) * garde
        const o = (j * L + i) * 4
        donnees[o] = octet(R)
        donnees[o + 1] = octet(Math.min(1, teinte))
        donnees[o + 2] = octet(seuil)
        donnees[o + 3] = octet(A)
      }
    }
    return texturePixels(donnees, L, Hh, false)
  })
}
