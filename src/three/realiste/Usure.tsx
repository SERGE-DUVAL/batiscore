/**
 * Usure visible de l'immeuble, rendu « Voir l'état de l'immeuble » (niveaux : etatImmeuble du contrat) :
 * - peinture et enduit qui s'écaillent (façade sud et pignons, plus tôt en haut, au soleil) ;
 * - remontées d'humidité et salpêtre en pied de façade, traînée sous la descente d'eau ;
 * - coulures noires sous le bandeau du toit et sous les appuis de fenêtres.
 * Les fissures sont dans Effets.tsx, le toit abîmé dans Toiture et la rouille dans ColonneEau (Immeuble.tsx).
 * Chaque usure apparaît en douceur et s'étend avec son niveau (0 → 1).
 */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { Lot } from '../../types'
import { HAUTEUR_NIVEAU, LARGEUR_IMMEUBLE, PROFONDEUR, positionLot, type EtatImmeuble } from '../contrat'
import { PORTE, baies } from './Immeuble'
import { alea, borne01, lisse, useLissage } from './outils'
import { textureCoulures, textureEcaille, textureHumidite } from './textures'

const DEMI_L = LARGEUR_IMMEUBLE / 2
const DEMI_P = PROFONDEUR / 2
/** Face latérale des logements des colonnes A et C (pignons). */
const X_PIGNON = DEMI_L - 0.03
/** Dessus du socle : le mur visible commence ici. */
const Y_SOCLE = 0.31
const AXE_Z = new THREE.Vector3(0, 0, 1)

/** Plan dont la texture se répète tous les `periode` mètres en largeur. */
function planRepete(largeur: number, hauteur: number, periode: number, origineHaut = false): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(largeur, hauteur)
  const uv = g.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (largeur / periode))
  uv.needsUpdate = true
  // origine sur le bord bas (le plan grandit vers le haut) ou sur le bord haut (il grandit vers le bas)
  g.translate(0, origineHaut ? -hauteur / 2 : hauteur / 2, 0)
  return g
}

// ---------------------------------------------------------------------------
// Écailles de peinture
// ---------------------------------------------------------------------------

interface Ecaille {
  p: THREE.Vector3
  n: THREE.Vector3
  sx: number
  sy: number
  rot: number
  /** Niveau d'usure à partir duquel l'écaille apparaît. */
  rang: number
}

function listeEcailles(lots: Lot[], niveaux: number): Ecaille[] {
  const r = alea(4242)
  const res: Ecaille[] = []
  const nMax = Math.max(1, niveaux)
  const sud = new THREE.Vector3(0, 0, 1)
  const est = new THREE.Vector3(1, 0, 0)
  const ouest = new THREE.Vector3(-1, 0, 0)
  for (const lot of lots) {
    const [x] = positionLot(lot)
    const y0 = lot.etage * HAUTEUR_NIVEAU
    const hautEtage = lot.etage / nMax
    // murs pleins de la façade sud, entre et autour des fenêtres : [x0, x1, y0, y1]
    const zones: Array<[number, number, number, number]> = [
      [x - 0.3, x + 0.3, y0 + 0.22, y0 + 2.74],
      [x - 1.93, x - 1.62, y0 + 0.22, y0 + 2.74],
      [x + 1.62, x + 1.93, y0 + 0.22, y0 + 2.74],
      [x - 1.5, x + 1.5, y0 + 0.2, y0 + 0.74],
      [x - 1.5, x + 1.5, y0 + 2.47, y0 + 2.76],
    ]
    const nb = 4 + Math.floor(r() * 3)
    for (let k = 0; k < nb; k++) {
      const [x0, x1, z0, z1] = zones[Math.floor(r() * zones.length)]
      const taille = 0.16 + r() * 0.3
      const sx = Math.min(taille * (0.8 + r() * 0.6), (x1 - x0) * 0.95)
      const sy = Math.min(taille, (z1 - z0) * 0.95)
      const px = x0 + sx / 2 + r() * Math.max(0, x1 - x0 - sx)
      const py = z0 + sy / 2 + r() * Math.max(0, z1 - z0 - sy)
      const rang = borne01(0.06 + r() * 0.8 - 0.16 * hautEtage)
      const rot = (r() - 0.5) * 0.8
      if (py - sy / 2 < Y_SOCLE + 0.05) continue
      if (lot.etage === 0 && Math.abs(px - PORTE.x) < PORTE.largeur / 2 + 0.35 && py < PORTE.hauteur + 0.5) continue
      res.push({ p: new THREE.Vector3(px, py, DEMI_P + 0.006 + res.length * 0.00003), n: sud, sx, sy, rot, rang })
    }
    // pignons est et ouest
    if (lot.colonne === 0 || lot.colonne === 2) {
      const sens = lot.colonne === 2 ? 1 : -1
      for (let k = 0; k < 3; k++) {
        const t = 0.18 + r() * 0.34
        const pz = -DEMI_P + 0.6 + r() * (PROFONDEUR - 1.2)
        const py = y0 + 0.45 + r() * 2.05
        const rang = borne01(0.18 + r() * 0.75 - 0.12 * hautEtage)
        if (py - t / 2 < Y_SOCLE + 0.05) continue
        res.push({
          p: new THREE.Vector3(sens * (X_PIGNON + 0.006 + res.length * 0.00003), py, pz),
          n: sens > 0 ? est : ouest,
          sx: t * (0.8 + r() * 0.6),
          sy: t,
          rot: r() * Math.PI * 2,
          rang,
        })
      }
    }
  }
  return res
}

function Ecailles({ lots, niveaux, niveau }: { lots: Lot[]; niveaux: number; niveau: RefObject<number> }) {
  const liste = useMemo(() => listeEcailles(lots, niveaux), [lots, niveaux])
  const mesh = useRef<THREE.InstancedMesh>(null)
  const derniere = useRef(-1)
  const o = useMemo(() => new THREE.Object3D(), [])
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textureEcaille(),
        alphaTest: 0.5,
        roughness: 0.95,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    [],
  )
  useFrame(() => {
    const m = mesh.current
    if (!m) return
    const n = niveau.current
    if (Math.abs(n - derniere.current) < 0.002) return
    derniere.current = n
    m.visible = n > 0.01
    if (!m.visible) return
    liste.forEach((e, i) => {
      const k = Math.max(0.0001, lisse((n * 1.12 - e.rang) / 0.14))
      o.position.copy(e.p)
      o.quaternion.setFromUnitVectors(AXE_Z, e.n)
      o.rotateZ(e.rot)
      o.scale.set(e.sx * k, e.sy * k, 1)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, mat, liste.length]} visible={false} receiveShadow frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
    </instancedMesh>
  )
}

// ---------------------------------------------------------------------------
// Remontées d'humidité
// ---------------------------------------------------------------------------

const HAUT_HUMIDITE = 1.5

function Humidite({ niveau }: { niveau: RefObject<number> }) {
  const groupe = useRef<THREE.Group>(null)
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textureHumidite(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  )
  // segments de pied de façade : position du centre (x, z), largeur, orientation (angle autour de Y)
  const segments = useMemo(() => {
    const porteG = PORTE.x - PORTE.largeur / 2 - 0.08
    const porteD = PORTE.x + PORTE.largeur / 2 + 0.08
    const g0 = -X_PIGNON
    const res: Array<{ x: number; z: number; l: number; a: number; h: number }> = [
      { x: (g0 + porteG) / 2, z: DEMI_P + 0.007, l: porteG - g0, a: 0, h: HAUT_HUMIDITE },
      { x: (porteD + X_PIGNON) / 2, z: DEMI_P + 0.007, l: X_PIGNON - porteD, a: 0, h: HAUT_HUMIDITE },
      { x: 0, z: -(DEMI_P + 0.007), l: 2 * X_PIGNON, a: Math.PI, h: HAUT_HUMIDITE },
      { x: X_PIGNON + 0.007, z: 0, l: PROFONDEUR, a: Math.PI / 2, h: HAUT_HUMIDITE },
      { x: -(X_PIGNON + 0.007), z: 0, l: PROFONDEUR, a: -Math.PI / 2, h: HAUT_HUMIDITE },
      // éclaboussures sous la descente d'eau (pignon ouest, côté sud)
      { x: -(X_PIGNON + 0.009), z: DEMI_P - 0.4, l: 1.2, a: -Math.PI / 2, h: 2.6 },
    ]
    return res.map((s) => ({ ...s, geo: planRepete(s.l, s.h, 2.6) }))
  }, [])
  useFrame(() => {
    const g = groupe.current
    if (!g) return
    const n = niveau.current
    g.visible = n > 0.01
    if (!g.visible) return
    mat.opacity = Math.min(1, 0.3 + 0.8 * n)
    g.scale.y = 0.4 + 0.75 * n
  })
  return (
    <group ref={groupe} position={[0, Y_SOCLE, 0]} visible={false}>
      {segments.map((s, i) => (
        <mesh key={i} geometry={s.geo} material={mat} position={[s.x, 0, s.z]} rotation-y={s.a} receiveShadow renderOrder={1} />
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Coulures noires
// ---------------------------------------------------------------------------

function Coulures({ lots, H, niveau }: { lots: Lot[]; H: number; niveau: RefObject<number> }) {
  const liste = useMemo(() => baies(lots), [lots])
  const longueurs = useMemo(() => {
    const r = alea(919)
    return liste.map(() => ({ l: 0.55 + r() * 0.6, sx: (r() < 0.5 ? -1 : 1) * (0.95 + r() * 0.25) }))
  }, [liste])
  const appuis = useRef<THREE.InstancedMesh>(null)
  const bandeaux = useRef<THREE.Group>(null)
  const derniere = useRef(-1)
  const o = useMemo(() => new THREE.Object3D(), [])
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textureCoulures(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        roughness: 1,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  )
  const geoAppui = useMemo(() => planRepete(1.15, 1, 1.15, true), [])
  // sous le bandeau du toit, sur les quatre faces
  const yHaut = H - 0.11
  const faces = useMemo(
    () => [
      { x: 0, z: DEMI_P + 0.008, a: 0, geo: planRepete(2 * X_PIGNON, 1.8, 2.2, true) },
      { x: 0, z: -(DEMI_P + 0.008), a: Math.PI, geo: planRepete(2 * X_PIGNON, 1.8, 2.2, true) },
      { x: X_PIGNON + 0.008, z: 0, a: Math.PI / 2, geo: planRepete(PROFONDEUR, 1.8, 2.2, true) },
      { x: -(X_PIGNON + 0.008), z: 0, a: -Math.PI / 2, geo: planRepete(PROFONDEUR, 1.8, 2.2, true) },
    ],
    [],
  )
  useFrame(() => {
    const n = niveau.current
    const visible = n > 0.01
    if (bandeaux.current) {
      bandeaux.current.visible = visible
      bandeaux.current.scale.y = 0.35 + 0.65 * n
    }
    mat.opacity = Math.min(1, 0.25 + 0.85 * n)
    const m = appuis.current
    if (!m) return
    m.visible = visible
    if (!visible || Math.abs(n - derniere.current) < 0.002) return
    derniere.current = n
    liste.forEach((b, i) => {
      const d = longueurs[i]
      o.position.set(b.x, b.y - 0.84, b.face * (DEMI_P + 0.008))
      o.rotation.set(0, b.face === 1 ? 0 : Math.PI, 0)
      o.scale.set(d.sx, Math.max(0.001, d.l * (0.35 + 0.65 * n)), 1)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  })
  return (
    <group>
      <instancedMesh ref={appuis} args={[geoAppui, mat, liste.length]} visible={false} renderOrder={1} frustumCulled={false} />
      <group ref={bandeaux} position={[0, yHaut, 0]} visible={false}>
        {faces.map((f, i) => (
          <mesh key={i} geometry={f.geo} material={mat} position={[f.x, 0, f.z]} rotation-y={f.a} renderOrder={1} />
        ))}
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------

export function Usure({ lots, niveaux, H, etat }: { lots: Lot[]; niveaux: number; H: number; etat: EtatImmeuble | null }) {
  const ecailles = useLissage(etat?.peintureEcaillee ?? 0, 1.8)
  const humidite = useLissage(etat?.humidite ?? 0, 1.8)
  const salissures = useLissage(etat?.salissures ?? 0, 1.8)
  return (
    <group>
      <Ecailles lots={lots} niveaux={niveaux} niveau={ecailles} />
      <Humidite niveau={humidite} />
      <Coulures lots={lots} H={H} niveau={salissures} />
    </group>
  )
}
