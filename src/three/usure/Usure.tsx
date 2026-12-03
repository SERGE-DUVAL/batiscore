/**
 * « Voir l'état de l'immeuble » : les couches d'usure posées sur l'immeuble réaliste (src/three/realiste/Immeuble.tsx).
 *
 * D'après etatImmeuble() (contrat.ts), chaque type d'usure (0–1) se voit comme un vrai dégât sur un immeuble peint :
 * fissures en escalier aux angles et en biais aux coins des fenêtres, peinture qui s'écaille, remontées d'humidité
 * (salpêtre, mousse), coulures noires, toit-terrasse qui cloque et se fissure, colonne d'eau rouillée, sol craquelé.
 *
 * Les dégâts « poussent » : quand le niveau monte (barre des années, mode Après travaux), les fissures s'allongent,
 * les plaques de peinture s'agrandissent… en ≈ 0,8 s, sans apparition brutale. À l'affichage, l'usure grandit depuis
 * zéro (l'immeuble vieillit sous les yeux) ; au masquage, elle s'efface en fondu.
 *
 * Coût : 5 appels de dessin au plus (façades sud+est, façades nord+ouest, toit, sol, colonne), 0 quand l'usure est
 * masquée, aucune ombre portée, aucune allocation dans la boucle d'animation. Textures générées une seule fois
 * (≤ 2048 px, plus légères sur mobile) pendant un temps mort du navigateur ; les réseaux de fissures du sol et du toit
 * sont calculés dans le shader (cellules de Voronoï), sans texture.
 */
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Immeuble, Lot } from '../../types'
import { COLONNE_EAU, HAUTEUR_ACROTERE, LARGEUR_IMMEUBLE, PROFONDEUR, hauteurImmeuble, type EtatImmeuble, type IdUsure } from '../contrat'
import { EP_BANDEAU, EP_ISOLANT, PORTE, baies } from '../realiste/Immeuble'
import { sortieDouce, useProgression } from '../realiste/outils'
import { materiauFacades, materiauRouille, materiauSol, materiauToit } from './materiaux'
import { COTES, SOL, TOIT, atlasFacades, bruitUsure, textureToitUsure, type Fenetre } from './textures'

const DEMI_L = LARGEUR_IMMEUBLE / 2
const DEMI_P = PROFONDEUR / 2
/** Écart entre une couche et la surface qu'elle recouvre (m). */
const ECART = 0.012
/** Débord des dalles et de l'acrotère (Immeuble.tsx : SAILLIE). */
const SAILLIE = 0.12
/** Demi-largeur d'un logement (Immeuble.tsx : LARGEUR_LOT / 2 − JEU). */
const DEMI_MUR_X = DEMI_L - 0.03
/** Rayon de la couche de rouille autour de la colonne d'eau. */
const RAYON_ROUILLE = COLONNE_EAU.rayon * 1.045

// ---------------------------------------------------------------------------
// Niveaux visuels : seuil sous lequel rien ne se voit, puis courbe propre à chaque usure
// ---------------------------------------------------------------------------

const ORDRE: IdUsure[] = ['fissuresFacade', 'peintureEcaillee', 'humidite', 'salissures', 'colonneAbimee', 'toitAbime', 'fissuresSol']

const COURBES: Record<IdUsure, [debut: number, gamma: number]> = {
  fissuresFacade: [0.06, 1.5],
  peintureEcaillee: [0.08, 1.15],
  humidite: [0.06, 1],
  salissures: [0.1, 1.1],
  colonneAbimee: [0.12, 1],
  toitAbime: [0.06, 1.05],
  fissuresSol: [0.06, 1.15],
}

/** Niveau visuel (0–1) d'une usure : rien sous le seuil (un immeuble neuf reste propre), puis une courbe douce. */
export function niveauVisuel(id: IdUsure, niveau: number): number {
  const [debut, gamma] = COURBES[id]
  const v = Number.isFinite(niveau) ? niveau : 0
  const u = Math.max(0, Math.min(1, (v - debut) / (1 - debut)))
  return Math.pow(u, gamma)
}

// ---------------------------------------------------------------------------
// Géométries
// ---------------------------------------------------------------------------

/** Face développée : 0 sud, 1 est, 2 nord, 3 ouest. Abscisse s croissante vers la droite vu de l'extérieur. */
type Face = 0 | 1 | 2 | 3

function point(face: Face, s: number, ecart: number): [number, number] {
  switch (face) {
    case 0:
      return [s - DEMI_L, ecart]
    case 1:
      return [ecart, DEMI_P - (s - LARGEUR_IMMEUBLE)]
    case 2:
      return [DEMI_L - s, -ecart]
    case 3:
      return [-ecart, s - LARGEUR_IMMEUBLE - DEMI_P]
  }
}

const NORMALES: Record<Face, [number, number, number]> = { 0: [0, 0, 1], 1: [1, 0, 0], 2: [0, 0, -1], 3: [-1, 0, 0] }

/**
 * Plans posés 1,2 cm devant les murs, les bandeaux et l'acrotère, et sur le soubassement. Les fenêtres, les dalles
 * et les pilastres (plus en avant) les cachent naturellement : l'usure ne déborde jamais sur une vitre.
 * Attributs : uv = (s, y) en mètres ; aInfo = (face, zone, suit le toit) — zone 0 mur, 1 bandeau/acrotère,
 * 2 sous la colonne d'eau (rouille), 3 sous la descente d'eau pluviale.
 */
function geometrieFacades(groupe: 'se' | 'no', H: number): THREE.BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const info: number[] = []
  const idx: number[] = []
  const quad = (face: Face, ecart: number, s0: number, s1: number, y0: number, y1: number, zone: number, toit: number) => {
    const base = pos.length / 3
    const coins: Array<[number, number]> = [
      [s0, y0],
      [s1, y0],
      [s1, y1],
      [s0, y1],
    ]
    for (const [s, y] of coins) {
      const [x, z] = point(face, s, ecart)
      pos.push(x, y, z)
      nor.push(...NORMALES[face])
      uv.push(s, y)
      info.push(face, zone, toit)
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  const [facade, pignon]: [Face, Face] = groupe === 'se' ? [0, 1] : [2, 3]
  const L = LARGEUR_IMMEUBLE
  const D = COTES.developpe
  const yMur0 = 0.25
  const yMur1 = H - COTES.demiBandeau
  const yToit = H + COTES.demiBandeau
  const yAcro = H + COTES.acrotere
  const zMur = DEMI_P + ECART
  const xMur = DEMI_MUR_X + ECART
  const zExt = DEMI_P + SAILLIE + ECART
  const xExt = DEMI_L + SAILLIE + ECART
  // façade
  quad(facade, zMur, 0, L, yMur0, yMur1, 0, 0)
  quad(facade, zExt, -SAILLIE, L + SAILLIE, yMur1, yToit, 1, 0)
  quad(facade, zExt, -SAILLIE, L + SAILLIE, yToit, yAcro, 1, 1)
  quad(facade, DEMI_P + 0.13 + ECART, -0.13, L + 0.13, 0, COTES.socle, 0, 0)
  // pignon : bande particulière sous la colonne d'eau (est) ou sous la descente pluviale (ouest)
  const [b0, b1, zone] = groupe === 'se' ? [COTES.sColonne - 0.6, COTES.sColonne + 0.6, 2] : [COTES.sDescente - 0.7, D, 3]
  quad(pignon, xMur, L, b0, yMur0, yMur1, 0, 0)
  quad(pignon, xMur, b0, b1, yMur0, yMur1, zone, 0)
  if (b1 < D) quad(pignon, xMur, b1, D, yMur0, yMur1, 0, 0)
  quad(pignon, xExt, L - SAILLIE, D + SAILLIE, yMur1, yToit, 1, 0)
  quad(pignon, xExt, L - SAILLIE, D + SAILLIE, yToit, yAcro, 1, 1)
  quad(pignon, DEMI_L + 0.13 + ECART, L - 0.13, D + 0.13, 0, COTES.socle, 0, 0)

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 3))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}

/** Sol autour de l'immeuble (sous le parvis et la cour, qui le cachent) + deux taches posées sur le parvis. */
function geometrieSol(): THREE.BufferGeometry {
  const pos: number[] = []
  const uv: number[] = []
  const zone: number[] = []
  const idx: number[] = []
  const quad = (x0: number, z0: number, x1: number, z1: number, y: number, z: number) => {
    const base = pos.length / 3
    pos.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0)
    uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    zone.push(z, z, z, z)
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  quad(-SOL.demiX, -SOL.demiZ, SOL.demiX, SOL.demiZ, 0.018, 0)
  // parvis : dessus à 0,06 m
  quad(COLONNE_EAU.x - 0.55, COLONNE_EAU.z - 0.6, COLONNE_EAU.x + 0.55, COLONNE_EAU.z + 0.6, 0.072, 1)
  const xd = -(DEMI_L + 0.2)
  const zd = DEMI_P - 0.4
  quad(xd - 0.75, zd - 0.7, xd + 0.55, Math.min(zd + 0.7, DEMI_P + 1.05), 0.072, 2)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 3).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('aZone', new THREE.Float32BufferAttribute(zone, 1))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}

function geometrieToit(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(TOIT.demiX * 2, TOIT.demiZ * 2)
  g.rotateX(-Math.PI / 2)
  return g
}

// ---------------------------------------------------------------------------
// Composant
// ---------------------------------------------------------------------------

export interface PropsCouchesUsure {
  immeuble: Immeuble
  /** Lots de l'immeuble : positions des fenêtres (mêmes que la vue réaliste). */
  lots: Lot[]
  /**
   * Usure à montrer (etatImmeuble du contrat, à l'année de la barre et selon le mode Après travaux).
   * `null` (autre rendu) : les derniers niveaux sont gardés pendant le fondu de sortie.
   */
  etat: EtatImmeuble | null
  /** Rendu « etat » actif : l'usure pousse depuis zéro à l'apparition et s'efface en fondu au masquage. */
  visible: boolean
  /** Isolant posé sur le toit (c1 réalisé, mode Après travaux) : le dessus du toit et l'acrotère montent de 38 cm. */
  c1?: boolean
  /** Qualité des textures ; par défaut « basse » sur les petits écrans (mobiles). */
  qualite?: 'haute' | 'basse'
}

function petitEcran(): boolean {
  if (typeof window === 'undefined') return false
  return Math.min(window.screen?.width ?? 1280, window.screen?.height ?? 800) < 700 || Math.min(window.innerWidth, window.innerHeight) < 560
}

/** Lancer de rayon désactivé (couches purement visuelles). */
const sansRayon: THREE.Mesh['raycast'] = () => undefined

/** Uniformes d'un matériau de façades (appelé à chaque image : aucune allocation). */
function majFacades(m: ReturnType<typeof materiauFacades>, n: Float32Array, vis: number, decal: number) {
  m.u.uNiv.value.set(n[0], n[1], n[2], n[3])
  m.u.uNiv2.value.set(n[4], vis, 0, 0)
  m.u.uDecalToit.value = decal
}

/** Fenêtres d'une façade (sud 1, nord −1) codées en texte : clé stable même si le tableau des lots change d'identité. */
function cleFenetres(lots: Lot[], face: 1 | -1): string {
  return baies(lots ?? [])
    .filter((b) => b.face === face)
    .map((b) => `${(face === 1 ? b.x + DEMI_L : DEMI_L - b.x).toFixed(3)},${b.y.toFixed(3)},${b.etage}`)
    .join(';')
}

function lireFenetres(cle: string): Fenetre[] {
  if (!cle) return []
  return cle.split(';').map((t) => {
    const [s, y, etage] = t.split(',').map(Number)
    return { s, y, etage }
  })
}

interface ParamsTextures {
  H: number
  niveaux: number
  sud: string
  nord: string
  basse: boolean
}

/** Textures de l'usure (générées une fois puis gardées en cache pour la session). */
function texturesUsure({ H, niveaux, sud, nord, basse }: ParamsTextures) {
  const bruit = bruitUsure()
  const se = atlasFacades({
    groupe: 'se',
    H,
    niveaux,
    fenetres: lireFenetres(sud),
    porte: { s: PORTE.x + DEMI_L, largeur: PORTE.largeur, hauteur: PORTE.hauteur },
    ppm: basse ? 56 : 88,
  })
  const no = atlasFacades({ groupe: 'no', H, niveaux, fenetres: lireFenetres(nord), porte: null, ppm: basse ? 32 : 48 })
  const toit = textureToitUsure(basse ? 24 : 36)
  return { bruit, se, no, toit }
}

/**
 * Couches d'usure réalistes, à placer dans le groupe de l'immeuble (repère du contrat). Rien n'est créé tant que
 * l'usure n'a jamais été montrée : les textures sont préparées pendant un temps mort du navigateur, puis les
 * matériaux au premier affichage. Masquée : 0 appel de dessin.
 */
export function CouchesUsure(props: PropsCouchesUsure) {
  const { immeuble, lots, visible, qualite } = props
  const parametres: ParamsTextures = {
    H: hauteurImmeuble(immeuble),
    niveaux: immeuble.niveaux,
    sud: cleFenetres(lots, 1),
    nord: cleFenetres(lots, -1),
    basse: qualite ? qualite === 'basse' : petitEcran(),
  }
  const [actif, setActif] = useState(visible)
  if (visible && !actif) setActif(true)

  // Préparation des textures pendant un temps mort, pour que le premier clic sur « Voir l'état » soit immédiat.
  const { H, niveaux, sud, nord, basse } = parametres
  useEffect(() => {
    if (actif || typeof window === 'undefined') return
    const preparer = () => texturesUsure({ H, niveaux, sud, nord, basse })
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preparer, { timeout: 5000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(preparer, 2500)
    return () => window.clearTimeout(id)
  }, [actif, H, niveaux, sud, nord, basse])

  return actif ? <Couches {...props} parametres={parametres} /> : null
}

function Couches({ etat, visible, c1 = false, parametres }: PropsCouchesUsure & { parametres: ParamsTextures }) {
  const { H, niveaux, sud, nord, basse } = parametres

  // Matériaux (les textures viennent du cache)
  const ressources = useMemo(() => {
    const t = texturesUsure({ H, niveaux, sud, nord, basse })
    return {
      se: materiauFacades(t.se.texture, t.bruit, t.se.echelle, H),
      no: materiauFacades(t.no.texture, t.bruit, t.no.echelle, H),
      toit: materiauToit(t.toit, t.bruit, [TOIT.demiX, TOIT.demiZ]),
      sol: materiauSol(t.bruit, [DEMI_L, DEMI_P]),
      rouille: materiauRouille(t.bruit, RAYON_ROUILLE),
    }
  }, [H, niveaux, sud, nord, basse])

  const geometries = useMemo(() => {
    const yBas = 0.3
    const yHaut = H + EP_BANDEAU / 2 + 0.55
    const colonne = new THREE.CylinderGeometry(RAYON_ROUILLE, RAYON_ROUILLE, yHaut - yBas, 20, 1, true)
    colonne.translate(0, (yBas + yHaut) / 2, 0)
    return { se: geometrieFacades('se', H), no: geometrieFacades('no', H), sol: geometrieSol(), toit: geometrieToit(), colonne }
  }, [H])

  // Libération des géométries et matériaux remplacés (les textures restent en cache pour la session).
  useEffect(
    () => () => {
      for (const m of Object.values(ressources)) m.materiau.dispose()
    },
    [ressources],
  )
  useEffect(
    () => () => {
      for (const g of Object.values(geometries)) g.dispose()
    },
    [geometries],
  )

  // Niveaux cibles (mis à jour au rendu ; gardés tels quels si etat est null), niveaux affichés (animés dans useFrame)
  const cibles = useRef(new Float32Array(ORDRE.length))
  useLayoutEffect(() => {
    if (!etat) return
    ORDRE.forEach((id, i) => {
      cibles.current[i] = niveauVisuel(id, etat[id] ?? 0)
    })
  }, [etat])
  const anim = useRef({ niv: new Float32Array(ORDRE.length), vis: 0 })
  const isolant = useProgression(c1 ? 1 : 0)
  const groupe = useRef<THREE.Group>(null)
  const toit = useRef<THREE.Mesh>(null)
  const yToit = H + EP_BANDEAU / 2 + 0.08 + ECART
  const montre = visible && !!etat

  useFrame((_, dt) => {
    const a = anim.current
    const g = groupe.current
    const d = Math.min(dt, 0.1)
    if (montre && a.vis < 0.02) a.niv.fill(0) // l'immeuble « vieillit » sous les yeux
    a.vis += ((montre ? 1 : 0) - a.vis) * (1 - Math.exp(-d * 4.5))
    if (!montre && a.vis < 0.004) a.vis = 0
    if (g) g.visible = a.vis > 0
    if (a.vis <= 0) return
    const k = 1 - Math.exp(-d * 3.6)
    const c = cibles.current
    for (let i = 0; i < a.niv.length; i++) {
      const e = c[i] - a.niv[i]
      a.niv[i] = Math.abs(e) < 1e-4 ? c[i] : a.niv[i] + e * k
    }
    // ORDRE : fissuresFacade, peintureEcaillee, humidite, salissures, colonneAbimee, toitAbime, fissuresSol
    const n = a.niv
    const decal = EP_ISOLANT * sortieDouce(isolant.current ?? 0)
    majFacades(ressources.se, n, a.vis, decal)
    majFacades(ressources.no, n, a.vis, decal)
    ressources.toit.u.uNivT.value.set(n[5], a.vis)
    ressources.sol.u.uNivS.value.set(n[6], a.vis, n[4], n[2])
    ressources.rouille.u.uNivC.value.set(n[4], a.vis)
    if (toit.current) toit.current.position.y = yToit + decal
  })

  // Les couches ne captent aucun clic ni survol : les logements et l'immeuble, juste derrière, les reçoivent.
  return (
    <group ref={groupe} visible={false} name="couches-usure">
      <mesh geometry={geometries.sol} material={ressources.sol.materiau} raycast={sansRayon} renderOrder={1} receiveShadow frustumCulled={false} />
      <mesh geometry={geometries.se} material={ressources.se.materiau} raycast={sansRayon} renderOrder={2} receiveShadow />
      <mesh geometry={geometries.no} material={ressources.no.materiau} raycast={sansRayon} renderOrder={2} receiveShadow />
      <mesh ref={toit} geometry={geometries.toit} material={ressources.toit.materiau} raycast={sansRayon} position={[0, yToit, 0]} renderOrder={2} receiveShadow />
      <mesh
        geometry={geometries.colonne}
        material={ressources.rouille.materiau}
        raycast={sansRayon}
        position={[COLONNE_EAU.x, 0, COLONNE_EAU.z]}
        renderOrder={3}
        receiveShadow
      />
    </group>
  )
}

/** Hauteur du haut de l'acrotère (utile pour cadrer la caméra sur l'immeuble en rendu « etat »). */
export function hautAcrotere(b: Pick<Immeuble, 'niveaux'>): number {
  return hauteurImmeuble(b) + EP_BANDEAU / 2 + HAUTEUR_ACROTERE
}
