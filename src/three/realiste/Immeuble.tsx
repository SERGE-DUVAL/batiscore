/**
 * L'immeuble construit en code (cahier § 6.1) : un bloc cliquable par logement, dalles et pilastres,
 * fenêtres (instanciées) au sud et au nord, porte d'entrée, toit-terrasse avec acrotère, colonne d'eau sur le pignon,
 * descente d'eau pluviale. Les travaux du plan apparaissent en 1 s en mode « Après travaux » (§ 6.4) :
 * isolant jaune (c1), toit blanc (c2), brise-soleil (c3), colonne isolée (c5).
 */
import { Edges } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { Immeuble, Lot } from '../../types'
import { COLONNE_EAU, HAUTEUR_ACROTERE, HAUTEUR_NIVEAU, LARGEUR_IMMEUBLE, LARGEUR_LOT, PROFONDEUR, hauteurImmeuble, positionLot } from '../contrat'
import { DUREE_TRAVAUX, decale, lisse, rebond, sortieDouce, useLissage, useProgression, type Ambiance } from './outils'
import { materiauRuissellement } from './shaders'
import { textureBeton, textureFacade, textureIsolant, textureToit, textureToitAbime } from './textures'

const DEMI_L = LARGEUR_IMMEUBLE / 2
const DEMI_P = PROFONDEUR / 2
/** Épaisseur des bandeaux de dalle visibles en façade. */
export const EP_BANDEAU = 0.22
/** Débord des dalles et de l'acrotère. */
const SAILLIE = 0.12
/** Jeu entre deux logements (occupé par un pilastre). */
const JEU = 0.03
/** Épaisseur de l'isolant posé sur le toit (c1). */
export const EP_ISOLANT = 0.38
const LARGEUR_EXT = LARGEUR_IMMEUBLE + SAILLIE * 2
const PROFONDEUR_EXT = PROFONDEUR + SAILLIE * 2

const NEUTRE = new THREE.Color('#d8d3cb')

// ---------------------------------------------------------------------------
// Fenêtres : positions communes (fenêtres, brise-soleil, lumières)
// ---------------------------------------------------------------------------

export interface Baie {
  x: number
  y: number
  /** +1 = façade sud, −1 = façade nord. */
  face: 1 | -1
  etage: number
}

/** Porte d'entrée : façade sud, rez-de-chaussée, colonne du milieu, à gauche. */
export const PORTE = { x: -0.95, largeur: 1.5, hauteur: 2.25 }

export function baies(lots: Lot[]): Baie[] {
  const res: Baie[] = []
  for (const lot of lots) {
    const [x] = positionLot(lot)
    const y = lot.etage * HAUTEUR_NIVEAU + 1.62
    for (const face of [1, -1] as const) {
      for (const dx of [-0.95, 0.95]) {
        if (face === 1 && lot.etage === 0 && lot.colonne === 1 && dx < 0) continue // porte d'entrée
        res.push({ x: x + dx, y, face, etage: lot.etage })
      }
    }
  }
  return res
}

// ---------------------------------------------------------------------------
// Structure : socle, bandeaux de dalle, pilastres
// ---------------------------------------------------------------------------

export function Structure({ niveaux }: { niveaux: number }) {
  const H = (niveaux + 1) * HAUTEUR_NIVEAU
  const mat = useMemo(() => {
    const t = textureBeton().clone()
    t.repeat.set(5, 1)
    t.needsUpdate = true
    return new THREE.MeshStandardMaterial({ color: '#efebe4', map: t, roughness: 0.88 })
  }, [])
  const bandeaux: number[] = []
  for (let n = 1; n <= niveaux + 1; n++) bandeaux.push(n * HAUTEUR_NIVEAU)
  const pilastres: Array<{ x: number; f: number; l: number }> = []
  for (const x of [-DEMI_L, -LARGEUR_LOT / 2, LARGEUR_LOT / 2, DEMI_L]) for (const f of [1, -1]) pilastres.push({ x, f, l: Math.abs(x) === DEMI_L ? 0.24 : 0.18 })
  return (
    <group>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[LARGEUR_IMMEUBLE + 0.26, 0.5, PROFONDEUR + 0.26]} />
        <meshStandardMaterial color="#a19a92" roughness={0.92} />
      </mesh>
      {bandeaux.map((y) => (
        <mesh key={y} position={[0, y, 0]} material={mat} castShadow receiveShadow>
          <boxGeometry args={[LARGEUR_EXT, EP_BANDEAU, PROFONDEUR_EXT]} />
        </mesh>
      ))}
      {pilastres.map(({ x, f, l }) => (
        <mesh key={`${x}:${f}`} position={[x, H / 2, f * (DEMI_P + 0.05)]} material={mat} castShadow receiveShadow>
          <boxGeometry args={[l, H, 0.12]} />
        </mesh>
      ))}
      {[-1, 1].flatMap((sx) =>
        [1, -1].map((sz) => (
          <mesh key={`a${sx}:${sz}`} position={[sx * (DEMI_L + 0.05), H / 2, sz * (DEMI_P - 0.06)]} material={mat} castShadow receiveShadow>
            <boxGeometry args={[0.12, H, 0.24]} />
          </mesh>
        )),
      )}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Logements : un bloc cliquable par lot, couleur du scénario (transition de 1 s)
// ---------------------------------------------------------------------------

interface PropsLogement {
  lot: Lot
  couleur: string
  geo: THREE.BufferGeometry
  carte: THREE.Texture
  survole: boolean
  selectionne: boolean
  enAvant: boolean
  attenue: boolean
  interactif: boolean
  onEntrer: (id: string) => void
  onSortir: (id: string) => void
  onCliquer: (id: string) => void
}

function Logement(p: PropsLogement) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const contour = useRef<THREE.Group>(null)
  const initiale = useRef(p.couleur).current
  const etat = useMemo(() => ({ depart: new THREE.Color(initiale), cible: new THREE.Color(initiale), t0: -2 }), [initiale])
  useLayoutEffect(() => {
    etat.cible.set(p.couleur)
    if (p.attenue) etat.cible.lerp(NEUTRE, 0.72)
    if (mat.current) etat.depart.copy(mat.current.color)
    etat.t0 = -1
  }, [p.couleur, p.attenue, etat])
  useFrame(({ clock }) => {
    const m = mat.current
    if (!m) return
    const t = clock.elapsedTime
    if (etat.t0 === -1) etat.t0 = t
    if (etat.t0 >= 0) {
      const k = lisse((t - etat.t0) / DUREE_TRAVAUX)
      m.color.copy(etat.depart).lerp(etat.cible, k)
      if (k >= 1) etat.t0 = -2
    }
    m.emissive.copy(m.color)
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2)
    let e = 0.16
    if (p.survole) e += 0.3
    if (p.selectionne || p.enAvant) e += 0.12 + 0.2 * pulse
    m.emissiveIntensity = e
    const c = contour.current
    if (c) {
      const vis = p.selectionne || p.enAvant
      c.visible = vis
      if (vis) {
        const s = 1 + 0.015 * pulse
        c.scale.set(1.07 * s, 1.1 * s, 1.035 * s)
      }
    }
  })
  const [x, y, z] = positionLot(p.lot)
  const evenements = p.interactif
    ? {
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          p.onEntrer(p.lot.id)
        },
        onPointerOut: () => p.onSortir(p.lot.id),
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          if (e.delta > 8) return
          p.onCliquer(p.lot.id)
        },
      }
    : {}
  return (
    <group position={[x, y, z]}>
      <mesh geometry={p.geo} castShadow receiveShadow userData={{ lotId: p.lot.id }} {...evenements}>
        <meshStandardMaterial ref={mat} map={p.carte} color={initiale} emissive={initiale} emissiveIntensity={0.16} roughness={0.82} metalness={0} />
      </mesh>
      <group ref={contour} visible={false}>
        <Edges geometry={p.geo} color="#ffffff" lineWidth={2.6} />
      </group>
    </group>
  )
}

export function Logements({
  lots,
  couleurs,
  survol,
  selection,
  focus,
  interactif,
  groupeRef,
  onEntrer,
  onSortir,
  onCliquer,
}: {
  lots: Lot[]
  couleurs: Map<string, string>
  survol: string | null
  selection: string | null
  focus: string | null
  interactif: boolean
  groupeRef: RefObject<THREE.Group | null>
  onEntrer: (id: string) => void
  onSortir: (id: string) => void
  onCliquer: (id: string) => void
}) {
  const geo = useMemo(() => new THREE.BoxGeometry(LARGEUR_LOT - JEU * 2, HAUTEUR_NIVEAU - EP_BANDEAU, PROFONDEUR), [])
  const carte = useMemo(() => textureFacade(), [])
  return (
    <group ref={groupeRef}>
      {lots.map((lot) => (
        <Logement
          key={lot.id}
          lot={lot}
          couleur={couleurs.get(lot.id) ?? '#d8d3cb'}
          geo={geo}
          carte={carte}
          survole={survol === lot.id}
          selectionne={selection === lot.id}
          enAvant={focus === lot.id}
          attenue={!!focus && focus !== lot.id}
          interactif={interactif}
          onEntrer={onEntrer}
          onSortir={onSortir}
          onCliquer={onCliquer}
        />
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Fenêtres, porte d'entrée, fenêtres éclairées (grand froid, orage)
// ---------------------------------------------------------------------------

const TEINTES_VITRES: Record<Ambiance, THREE.Color> = {
  neutre: new THREE.Color('#5d7690'),
  canicule: new THREE.Color('#5a6e86'),
  froid: new THREE.Color('#3b4c63'),
  secheresse: new THREE.Color('#5b6a7b'),
  orage: new THREE.Color('#2a3542'),
}
const LUMIERES = ['#ffd48a', '#ffc76e', '#ffe2a6', '#ffb85a', '#fff0c9']

export function Fenetres({ lots, scenario }: { lots: Lot[]; scenario: Ambiance }) {
  const liste = useMemo(() => baies(lots), [lots])
  const n = liste.length
  const verre = useRef<THREE.InstancedMesh>(null)
  const cadre = useRef<THREE.InstancedMesh>(null)
  const appui = useRef<THREE.InstancedMesh>(null)
  const meneau = useRef<THREE.InstancedMesh>(null)
  const lumiere = useRef<THREE.InstancedMesh>(null)
  const matVerre = useRef<THREE.MeshStandardMaterial>(null)
  const matLumiere = useRef<THREE.MeshBasicMaterial>(null)
  const allumees = useLissage(scenario === 'froid' ? 1 : scenario === 'orage' ? 0.8 : 0, 2.2)

  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    let k = 0
    const poser = (m: THREE.InstancedMesh | null, i: number, x: number, y: number, z: number) => {
      if (!m) return
      o.position.set(x, y, z)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    liste.forEach((b, i) => {
      poser(cadre.current, i, b.x, b.y, b.face * DEMI_P)
      poser(verre.current, i, b.x, b.y, b.face * (DEMI_P + 0.012))
      poser(meneau.current, i, b.x, b.y, b.face * (DEMI_P + 0.036))
      poser(appui.current, i, b.x, b.y - 0.8, b.face * (DEMI_P + 0.1))
      poser(lumiere.current, i, b.x, b.y, b.face * (DEMI_P + 0.016))
      if (lumiere.current) {
        // une fenêtre sur quatre reste éteinte, les autres ont des teintes chaudes variées
        const h = (i * 2654435761) >>> 0
        const eteinte = h % 4 === 0
        c.set(eteinte ? '#1d2836' : LUMIERES[(h >>> 3) % LUMIERES.length])
        lumiere.current.setColorAt(i, c)
        k++
      }
    })
    for (const m of [cadre.current, verre.current, meneau.current, appui.current, lumiere.current]) {
      if (!m) continue
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      m.computeBoundingSphere()
    }
    void k
  }, [liste])

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 2.6)
    matVerre.current?.color.lerp(TEINTES_VITRES[scenario], k)
    const a = allumees.current
    if (lumiere.current) lumiere.current.visible = a > 0.01
    if (matLumiere.current) matLumiere.current.opacity = a * 0.95
  })

  return (
    <group>
      <instancedMesh ref={cadre} args={[undefined, undefined, n]} receiveShadow>
        <boxGeometry args={[1.22, 1.58, 0.05]} />
        <meshStandardMaterial color="#f7f7f5" roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={verre} args={[undefined, undefined, n]}>
        <boxGeometry args={[1.06, 1.42, 0.03]} />
        <meshStandardMaterial ref={matVerre} color={TEINTES_VITRES[scenario]} roughness={0.12} metalness={0.35} emissive="#9db4cc" emissiveIntensity={0.08} />
      </instancedMesh>
      <instancedMesh ref={meneau} args={[undefined, undefined, n]}>
        <boxGeometry args={[0.05, 1.42, 0.03]} />
        <meshStandardMaterial color="#f7f7f5" roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={appui} args={[undefined, undefined, n]} castShadow receiveShadow>
        <boxGeometry args={[1.34, 0.07, 0.2]} />
        <meshStandardMaterial color="#d6d1c8" roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={lumiere} args={[undefined, undefined, n]} visible={false}>
        <boxGeometry args={[1.0, 1.36, 0.032]} />
        <meshBasicMaterial ref={matLumiere} color="#ffffff" transparent opacity={0} toneMapped={false} />
      </instancedMesh>
      <Porte />
    </group>
  )
}

function Porte() {
  const yBas = 0.31
  return (
    <group position={[PORTE.x, 0, DEMI_P]}>
      <mesh position={[0, yBas + PORTE.hauteur / 2, 0]}>
        <boxGeometry args={[PORTE.largeur + 0.18, PORTE.hauteur + 0.12, 0.06]} />
        <meshStandardMaterial color="#3f3f46" roughness={0.5} metalness={0.3} />
      </mesh>
      <mesh position={[0, yBas + PORTE.hauteur / 2, 0.02]}>
        <boxGeometry args={[PORTE.largeur - 0.08, PORTE.hauteur - 0.1, 0.03]} />
        <meshStandardMaterial color="#334155" roughness={0.15} metalness={0.4} emissive="#94a3b8" emissiveIntensity={0.06} />
      </mesh>
      <mesh position={[0, yBas + PORTE.hauteur / 2, 0.04]}>
        <boxGeometry args={[0.04, PORTE.hauteur - 0.1, 0.02]} />
        <meshStandardMaterial color="#3f3f46" roughness={0.5} />
      </mesh>
      {/* auvent */}
      <mesh position={[0, yBas + PORTE.hauteur + 0.28, 0.68]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 0.12, 1.36]} />
        <meshStandardMaterial color="#e7e3dc" roughness={0.8} />
      </mesh>
      {/* marche */}
      <mesh position={[0, 0.15, 0.5]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.3, 1.0]} />
        <meshStandardMaterial color="#c9c4bb" roughness={0.9} />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Toit-terrasse : isolant (c1), revêtement sombre → blanc (c2), acrotère, édicule, flaques (orage)
// ---------------------------------------------------------------------------

const FLAQUES: Array<{ x: number; z: number; sx: number; sz: number; r: number }> = [
  { x: -3.6, z: 2.6, sx: 1.7, sz: 0.95, r: 0.35 },
  { x: 1.4, z: 1.2, sx: 1.35, sz: 0.85, r: -0.2 },
  { x: 3.7, z: -1.0, sx: 1.05, sz: 0.7, r: 0.6 },
  { x: 0.3, z: 3.2, sx: 0.85, sz: 0.55, r: 0.1 },
]
const NB_ONDULATIONS = 10

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

export function Toiture({
  b,
  scenario,
  indice,
  c1,
  c2,
  correctionEtancheite,
  usure = 0,
}: {
  b: Immeuble
  scenario: Ambiance
  indice: number
  c1: boolean
  c2: boolean
  /** Nouvelle étanchéité (c1 ou c2 réalisés) : les flaques se résorbent. */
  correctionEtancheite: boolean
  /** Toit abîmé (rendu « état ») : bitume qui cloque et se fissure, flaques stagnantes (0–1). */
  usure?: number
}) {
  const H = hauteurImmeuble(b)
  const p1 = useProgression(c1 ? 1 : 0)
  const p2 = useProgression(c2 ? 1 : 0)
  const isolant = useRef<THREE.Mesh>(null)
  const haut = useRef<THREE.Group>(null)
  const membrane = useRef<THREE.MeshStandardMaterial>(null)
  const flaques = useRef<THREE.Group>(null)
  const ondulations = useRef<Array<THREE.Mesh | null>>([])
  const lueur = useLissage(scenario === 'canicule' && b.toit.sombre ? 0.45 + 0.28 * indice : 0, 2)
  const pluie = scenario === 'orage'
  const eau = useLissage(Math.max(pluie ? (0.8 + 0.18 * indice) * (correctionEtancheite ? 0.28 : 1) : 0, 0.5 * usure), 2)
  const abime = useLissage(usure, 2)
  const degats = useRef<THREE.Mesh>(null)
  const matDegats = useRef<THREE.MeshStandardMaterial>(null)
  const texDegats = useMemo(() => textureToitAbime(), [])
  const couleurs = useMemo(
    () => ({
      origine: new THREE.Color(b.toit.sombre ? '#4a4542' : b.toit.type === 'tuiles' ? '#a8654c' : '#c9ccce'),
      blanc: new THREE.Color('#f5f8fa'),
      lueur: new THREE.Color('#ff4d14'),
    }),
    [b.toit.sombre, b.toit.type],
  )
  const texToit = useMemo(() => {
    const t = textureToit().clone()
    t.repeat.set(4, 3)
    t.needsUpdate = true
    return t
  }, [])
  const texIsolant = useMemo(() => {
    const t = textureIsolant().clone()
    t.repeat.set(12, 1)
    t.needsUpdate = true
    return t
  }, [])
  const matAcrotere = useMemo(() => {
    const t = textureBeton().clone()
    t.repeat.set(6, 1)
    t.needsUpdate = true
    return new THREE.MeshStandardMaterial({ color: '#ece7df', map: t, roughness: 0.88 })
  }, [])
  const matOndulation = useMemo(() => new THREE.MeshBasicMaterial({ color: '#dbeafe', transparent: true, opacity: 0, depthWrite: false }), [])
  const geoOndulation = useMemo(() => new THREE.RingGeometry(0.82, 1, 28), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const q1 = sortieDouce(p1.current)
    const q2 = lisse(p2.current)
    const iso = isolant.current
    if (iso) {
      iso.visible = q1 > 0.002
      iso.scale.y = Math.max(0.001, q1)
      iso.position.y = H + EP_BANDEAU / 2 + (EP_ISOLANT * q1) / 2
    }
    if (haut.current) haut.current.position.y = H + EP_BANDEAU / 2 + EP_ISOLANT * q1
    const m = membrane.current
    if (m) {
      m.color.copy(couleurs.origine).lerp(couleurs.blanc, q2)
      m.emissive.copy(couleurs.lueur)
      m.emissiveIntensity = lueur.current * (0.78 + 0.22 * Math.sin(t * 1.6)) * (1 - q2)
      m.roughness = 0.9 - 0.25 * q2
    }
    const ab = abime.current * (1 - q2)
    if (degats.current) degats.current.visible = ab > 0.01
    if (matDegats.current) matDegats.current.opacity = Math.min(1, ab * 1.15)
    // flaques et ondulations de pluie
    const e = eau.current
    const f = flaques.current
    if (f) {
      f.visible = e > 0.01
      const s = Math.max(0.001, e)
      f.scale.set(1, 1, 1)
      for (let i = 0; i < f.children.length; i++) {
        const c = f.children[i]
        const d = FLAQUES[i]
        if (!d) continue
        c.scale.set(d.sx * s, d.sz * s, 1)
      }
    }
    matOndulation.opacity = 1
    for (let i = 0; i < NB_ONDULATIONS; i++) {
      const o = ondulations.current[i]
      if (!o) continue
      if (e < 0.05 || !pluie) {
        o.visible = false
        continue
      }
      const avance = t * 0.95 + i / NB_ONDULATIONS
      const cycle = Math.floor(avance)
      const u = avance - cycle
      const d = FLAQUES[i % FLAQUES.length]
      const a = hash(cycle * 13.7 + i) * Math.PI * 2
      const r = Math.sqrt(hash(cycle * 7.3 + i * 3.1)) * 0.7
      o.visible = true
      o.position.set(d.x + Math.cos(a) * r * d.sx * e, 0.1, d.z + Math.sin(a) * r * d.sz * e)
      const s = (0.06 + 0.32 * u) * Math.min(1, e + 0.2)
      o.scale.set(s, s, s)
      const mat = o.material as THREE.MeshBasicMaterial
      mat.opacity = (1 - u) * 0.7 * Math.min(1, e)
    }
  })

  const largeurInt = LARGEUR_EXT - 0.5
  const profondeurInt = PROFONDEUR_EXT - 0.5
  const e = 0.25
  const h = HAUTEUR_ACROTERE
  return (
    <group>
      {/* isolant posé sur la dalle (c1) : il soulève tout le complexe d'étanchéité */}
      <mesh ref={isolant} position={[0, H + EP_BANDEAU / 2, 0]} visible={false} castShadow receiveShadow>
        <boxGeometry args={[LARGEUR_EXT - 0.02, EP_ISOLANT, PROFONDEUR_EXT - 0.02]} />
        <meshStandardMaterial color="#ffd24d" map={texIsolant} roughness={0.75} emissive="#f5b301" emissiveIntensity={0.12} />
      </mesh>
      <group ref={haut} position={[0, H + EP_BANDEAU / 2, 0]}>
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <boxGeometry args={[largeurInt, 0.08, profondeurInt]} />
          <meshStandardMaterial ref={membrane} map={texToit} color={couleurs.origine} roughness={0.9} emissive="#ff4d14" emissiveIntensity={0} />
        </mesh>
        {/* toit abîmé (rendu « état ») */}
        <mesh ref={degats} position={[0, 0.082, 0]} rotation-x={-Math.PI / 2} visible={false} receiveShadow>
          <planeGeometry args={[largeurInt, profondeurInt]} />
          <meshStandardMaterial ref={matDegats} map={texDegats} transparent opacity={0} depthWrite={false} roughness={0.95} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
        </mesh>
        {/* acrotère */}
        <mesh position={[0, h / 2, PROFONDEUR_EXT / 2 - e / 2]} material={matAcrotere} castShadow receiveShadow>
          <boxGeometry args={[LARGEUR_EXT, h, e]} />
        </mesh>
        <mesh position={[0, h / 2, -(PROFONDEUR_EXT / 2 - e / 2)]} material={matAcrotere} castShadow receiveShadow>
          <boxGeometry args={[LARGEUR_EXT, h, e]} />
        </mesh>
        <mesh position={[LARGEUR_EXT / 2 - e / 2, h / 2, 0]} material={matAcrotere} castShadow receiveShadow>
          <boxGeometry args={[e, h, PROFONDEUR_EXT - e * 2]} />
        </mesh>
        <mesh position={[-(LARGEUR_EXT / 2 - e / 2), h / 2, 0]} material={matAcrotere} castShadow receiveShadow>
          <boxGeometry args={[e, h, PROFONDEUR_EXT - e * 2]} />
        </mesh>
        {/* couvertine métallique */}
        {[1, -1].map((s) => (
          <mesh key={`cz${s}`} position={[0, h + 0.03, s * (PROFONDEUR_EXT / 2 - e / 2)]}>
            <boxGeometry args={[LARGEUR_EXT + 0.06, 0.06, e + 0.08]} />
            <meshStandardMaterial color="#9ca3af" roughness={0.45} metalness={0.5} />
          </mesh>
        ))}
        {[1, -1].map((s) => (
          <mesh key={`cx${s}`} position={[s * (LARGEUR_EXT / 2 - e / 2), h + 0.03, 0]}>
            <boxGeometry args={[e + 0.08, 0.06, PROFONDEUR_EXT - e * 2]} />
            <meshStandardMaterial color="#9ca3af" roughness={0.45} metalness={0.5} />
          </mesh>
        ))}
        {/* édicule d'accès au toit */}
        <group position={[-3.4, 0, -2.3]}>
          <mesh position={[0, 1.15, 0]} material={matAcrotere} castShadow receiveShadow>
            <boxGeometry args={[2.8, 2.3, 2.3]} />
          </mesh>
          <mesh position={[0, 2.36, 0]} castShadow>
            <boxGeometry args={[3.0, 0.14, 2.5]} />
            <meshStandardMaterial color="#d6d1c8" roughness={0.85} />
          </mesh>
          <mesh position={[0.5, 1.0, 1.16]}>
            <boxGeometry args={[0.9, 1.95, 0.04]} />
            <meshStandardMaterial color="#52525b" roughness={0.6} metalness={0.3} />
          </mesh>
        </group>
        {/* ventilations */}
        {[2.4, 3.3, 4.2].map((x) => (
          <group key={x} position={[x, 0, -2.9]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.15, 0.9, 12]} />
              <meshStandardMaterial color="#b8bcc2" roughness={0.4} metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.94, 0]} castShadow>
              <cylinderGeometry args={[0.26, 0.2, 0.1, 12]} />
              <meshStandardMaterial color="#9aa0a8" roughness={0.4} metalness={0.6} />
            </mesh>
          </group>
        ))}
        {/* flaques d'eau (orage) */}
        <group ref={flaques} visible={false}>
          {FLAQUES.map((d, i) => (
            <mesh key={i} position={[d.x, 0.086, d.z]} rotation={[-Math.PI / 2, 0, d.r]} receiveShadow>
              <circleGeometry args={[1, 32]} />
              <meshStandardMaterial color="#344a5e" roughness={0.05} metalness={0.6} transparent opacity={0.92} polygonOffset polygonOffsetFactor={-1} />
            </mesh>
          ))}
        </group>
        {Array.from({ length: NB_ONDULATIONS }, (_, i) => (
          <mesh
            key={i}
            ref={(m) => {
              ondulations.current[i] = m
            }}
            geometry={geoOndulation}
            material={matOndulation.clone()}
            rotation-x={-Math.PI / 2}
            visible={false}
          />
        ))}
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Colonne d'eau sur le pignon est : gelée en grand froid (glace, stalactites, pulsation), isolée avec c5
// ---------------------------------------------------------------------------

export function ColonneEau({ b, scenario, c5, rouille = 0 }: { b: Immeuble; scenario: Ambiance; c5: boolean; /** Rouille (rendu « état »), 0–1. */ rouille?: number }) {
  const H = hauteurImmeuble(b)
  const exposee = !b.colonnesCalorifugees
  const p5 = useProgression(c5 ? 1 : 0)
  const gel = useLissage(scenario === 'froid' && exposee ? 1 : 0, 2.4)
  const rouilleL = useLissage(rouille, 2)
  const tuyau = useRef<THREE.Mesh>(null)
  const matTuyau = useRef<THREE.MeshStandardMaterial>(null)
  const glace = useRef<THREE.Group>(null)
  const cable = useRef<THREE.Mesh>(null)
  const stalactites = useRef<THREE.InstancedMesh>(null)
  const yBas = 0.3
  const yHaut = H + EP_BANDEAU / 2 + 0.55
  const longueur = yHaut - yBas
  const couleurs = useMemo(
    () => ({
      metal: new THREE.Color('#a3abb3'),
      rouille: new THREE.Color('#8a4a25'),
      collier: new THREE.Color('#6b7280'),
      collierRouille: new THREE.Color('#5e3018'),
      glace: new THREE.Color('#cdeeff'),
      isole: new THREE.Color('#8d939a'),
      lueur: new THREE.Color('#4fb3ff'),
    }),
    [],
  )
  const matGlace = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#d6f1ff',
        emissive: '#5cc1ff',
        emissiveIntensity: 0.4,
        roughness: 0.15,
        metalness: 0.05,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  )
  const matCollier = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.5, metalness: 0.5 }), [])
  const geoCable = useMemo(() => {
    const pts: THREE.Vector3[] = []
    const tours = Math.max(6, Math.round(longueur / 0.9))
    for (let i = 0; i <= tours * 16; i++) {
      const a = (i / 16) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(a) * 0.315, (i / (tours * 16)) * longueur - longueur / 2, Math.sin(a) * 0.315))
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), tours * 24, 0.025, 5, false)
  }, [longueur])
  // stalactites : 4 sous chaque collier, plus 3 à la fuite (≈ 2,2 m)
  const pointes = useMemo(() => {
    const res: Array<{ y: number; a: number; l: number }> = []
    for (let n = 0; n <= b.niveaux; n++) {
      const y = n * HAUTEUR_NIVEAU + 2.55
      for (let k = 0; k < 4; k++) res.push({ y, a: (k / 4) * Math.PI * 2 + n, l: 0.45 + hash(n * 4 + k) * 0.9 })
    }
    for (let k = 0; k < 3; k++) res.push({ y: 2.0, a: k * 2.1, l: 0.7 + hash(99 + k) * 0.8 })
    return res
  }, [b.niveaux])
  useLayoutEffect(() => {
    const m = stalactites.current
    if (!m) return
    const o = new THREE.Object3D()
    pointes.forEach((p, i) => {
      o.position.set(Math.cos(p.a) * 0.2, p.y - p.l * 0.3, Math.sin(p.a) * 0.2)
      o.scale.set(1, p.l, 1)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [pointes])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const q5 = lisse(p5.current)
    const r = THREE.MathUtils.lerp(COLONNE_EAU.rayon, COLONNE_EAU.rayonIsole, q5)
    if (tuyau.current) tuyau.current.scale.set(r, 1, r)
    const g = gel.current * (1 - q5)
    const ro = rouilleL.current
    const m = matTuyau.current
    if (m) {
      m.color.copy(couleurs.metal).lerp(couleurs.rouille, 0.85 * ro).lerp(couleurs.glace, g).lerp(couleurs.isole, q5)
      m.emissive.copy(couleurs.lueur)
      m.emissiveIntensity = g * (0.35 + 0.3 * (0.5 + 0.5 * Math.sin(t * 3)))
      m.roughness = 0.35 + 0.45 * q5 + 0.45 * ro * (1 - q5)
      m.metalness = 0.55 * (1 - q5) * (1 - g) * (1 - 0.75 * ro)
    }
    matCollier.color.copy(couleurs.collier).lerp(couleurs.collierRouille, ro)
    if (glace.current) glace.current.visible = g > 0.01
    matGlace.opacity = g * 0.88
    matGlace.emissiveIntensity = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 3))
    if (cable.current) {
      cable.current.visible = q5 > 0.01
      cable.current.scale.set(1, Math.max(0.001, q5), 1)
    }
  })

  const x = COLONNE_EAU.x
  const z = COLONNE_EAU.z
  return (
    <group position={[x, 0, z]}>
      <mesh ref={tuyau} position={[0, yBas + longueur / 2, 0]} scale={[COLONNE_EAU.rayon, 1, COLONNE_EAU.rayon]} castShadow>
        <cylinderGeometry args={[1, 1, longueur, 18]} />
        <meshStandardMaterial ref={matTuyau} color="#a3abb3" roughness={0.35} metalness={0.55} emissive="#4fb3ff" emissiveIntensity={0} />
      </mesh>
      {/* coude d'arrivée dans le toit */}
      <mesh position={[-0.25, yHaut, 0]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.14, 0.14, 0.6, 12]} />
        <meshStandardMaterial color="#9aa2aa" roughness={0.4} metalness={0.5} />
      </mesh>
      {/* colliers à chaque étage */}
      {Array.from({ length: b.niveaux + 1 }, (_, n) => (
        <group key={n} position={[0, n * HAUTEUR_NIVEAU + 2.6, 0]}>
          <mesh material={matCollier}>
            <cylinderGeometry args={[0.22, 0.22, 0.09, 14]} />
          </mesh>
          <mesh position={[-0.27, 0, 0]} material={matCollier}>
            <boxGeometry args={[0.36, 0.06, 0.06]} />
          </mesh>
        </group>
      ))}
      {/* câble antigel (c5) */}
      <mesh ref={cable} geometry={geoCable} position={[0, yBas + longueur / 2, 0]} visible={false}>
        <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={0.35} roughness={0.5} />
      </mesh>
      {/* glace */}
      <group ref={glace} visible={false}>
        <mesh position={[0, yBas + longueur / 2, 0]} material={matGlace}>
          <cylinderGeometry args={[0.27, 0.3, longueur, 14, 1, true]} />
        </mesh>
        <mesh position={[0.05, 2.15, 0.12]} material={matGlace} scale={[1, 1.25, 1]}>
          <icosahedronGeometry args={[0.42, 0]} />
        </mesh>
        <instancedMesh ref={stalactites} args={[undefined, matGlace, pointes.length]}>
          <coneGeometry args={[0.075, 1, 6]} />
        </instancedMesh>
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Brise-soleil de la façade sud (c3), étage par étage
// ---------------------------------------------------------------------------

const NB_LAMES = 5

export function BriseSoleil({ lots, niveaux, c3 }: { lots: Lot[]; niveaux: number; c3: boolean }) {
  const p3 = useProgression(c3 ? 1 : 0)
  const sud = useMemo(() => baies(lots).filter((x) => x.face === 1), [lots])
  const lames = useRef<THREE.InstancedMesh>(null)
  const montants = useRef<THREE.InstancedMesh>(null)
  const derniere = useRef(-1)
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(() => {
    const p = p3.current
    if (p === derniere.current) return
    derniere.current = p
    const ml = lames.current
    const mm = montants.current
    if (!ml || !mm) return
    ml.visible = mm.visible = p > 0.001
    let il = 0
    let im = 0
    const n = Math.max(1, niveaux + 1)
    for (const s of sud) {
      const debut = (s.etage / n) * 0.45
      const q = rebond(decale(p, debut, debut + 0.55))
      const qq = Math.max(0.001, q)
      for (let k = 0; k < NB_LAMES; k++) {
        o.position.set(s.x, s.y - 0.56 + k * 0.3, DEMI_P + 0.12 + 0.3 * qq)
        o.rotation.set(-0.32, 0, 0)
        o.scale.set(Math.max(0.001, decale(q, 0, 0.6)), 1, qq)
        o.updateMatrix()
        ml.setMatrixAt(il++, o.matrix)
      }
      for (const dx of [-0.76, 0.76]) {
        o.position.set(s.x + dx, s.y, DEMI_P + 0.04 + 0.2 * qq)
        o.rotation.set(0, 0, 0)
        o.scale.set(1, qq, qq)
        o.updateMatrix()
        mm.setMatrixAt(im++, o.matrix)
      }
    }
    ml.instanceMatrix.needsUpdate = true
    mm.instanceMatrix.needsUpdate = true
    if (p > 0.001) {
      ml.computeBoundingSphere()
      mm.computeBoundingSphere()
    }
  })
  return (
    <group>
      <instancedMesh ref={lames} args={[undefined, undefined, sud.length * NB_LAMES]} castShadow visible={false} frustumCulled={false}>
        <boxGeometry args={[1.5, 0.045, 0.36]} />
        <meshStandardMaterial color="#bf9161" roughness={0.65} />
      </instancedMesh>
      <instancedMesh ref={montants} args={[undefined, undefined, sud.length * 2]} castShadow visible={false} frustumCulled={false}>
        <boxGeometry args={[0.05, 1.62, 0.42]} />
        <meshStandardMaterial color="#8a6a49" roughness={0.7} />
      </instancedMesh>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Descente d'eau pluviale (pignon ouest) : elle déborde pendant l'orage, sauf avec le drainage (c6)
// ---------------------------------------------------------------------------

export function Descente({ b, scenario, c6, indice }: { b: Immeuble; scenario: Ambiance; c6: boolean; indice: number }) {
  const H = hauteurImmeuble(b)
  const debord = useLissage(scenario === 'orage' && !c6 ? 0.75 + 0.12 * indice : 0, 2)
  const cascade = useMemo(() => materiauRuissellement(), [])
  const flaque = useRef<THREE.Mesh>(null)
  const eclabousse = useRef<THREE.Group>(null)
  const x = -(DEMI_L + 0.2)
  const z = DEMI_P - 0.4
  const yHaut = H + EP_BANDEAU / 2 + HAUTEUR_ACROTERE - 0.1
  useFrame(({ clock }) => {
    const d = debord.current
    cascade.uniforms.uTemps.value = clock.elapsedTime
    cascade.uniforms.uOpacite.value = d * 0.85
    if (eclabousse.current) eclabousse.current.visible = d > 0.01
    if (flaque.current) {
      const s = 0.4 + 1.1 * d
      flaque.current.scale.set(s * 1.6, s, 1)
    }
  })
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, yHaut / 2 + 0.15, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.075, yHaut - 0.3, 10]} />
        <meshStandardMaterial color="#9ca3af" roughness={0.4} metalness={0.55} />
      </mesh>
      {/* boîte à eau */}
      <mesh position={[0, yHaut, 0]} castShadow>
        <boxGeometry args={[0.34, 0.4, 0.34]} />
        <meshStandardMaterial color="#8b929b" roughness={0.45} metalness={0.5} />
      </mesh>
      <group ref={eclabousse} visible={false}>
        <mesh position={[-0.12, yHaut / 2, 0]} material={cascade}>
          <cylinderGeometry args={[0.2, 0.32, yHaut, 12, 1, true]} />
        </mesh>
        <mesh ref={flaque} position={[-0.7, 0.075, 0.35]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[1, 28]} />
          <meshStandardMaterial color="#3a4c5d" roughness={0.06} metalness={0.5} transparent opacity={0.85} polygonOffset polygonOffsetFactor={-1} />
        </mesh>
      </group>
    </group>
  )
}
