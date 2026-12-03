/**
 * Le sol autour de l'immeuble : terrain, parvis, cour bétonnée (COUR) qui devient pelouse et arbres avec c4,
 * rue, bâtiments voisins façon « maquette blanche », anneau de drainage (c6) et emprise réelle BDNB.
 */
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { BatimentBdnb } from '../../donnees/types'
import { COUR, LARGEUR_IMMEUBLE, PROFONDEUR } from '../contrat'
import { ciblesCouleurs } from './Ciel'
import { decale, lisse, rebond, useProgression, type Ambiance } from './outils'
import { textureAsphalte, textureBeton, textureDalles, texturePelouse, textureSol } from './textures'

const DEMI_L = LARGEUR_IMMEUBLE / 2
const DEMI_P = PROFONDEUR / 2
/** Largeur du parvis autour de l'immeuble. */
const PARVIS = 1.1
/** Distance de l'anneau de drainage aux façades. */
const ECART_DRAINAGE = 1.45
/** Rue au sud de la cour. */
const RUE = { zDebut: COUR.z + COUR.profondeur / 2 + 2.2, largeur: 7.5, trottoir: 2.2 }

// ---------------------------------------------------------------------------
// Terrain, parvis, rue
// ---------------------------------------------------------------------------

function Terrain({ scenario }: { scenario: Ambiance }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const tex = useMemo(() => {
    const t = textureSol().clone()
    t.repeat.set(70, 70)
    t.needsUpdate = true
    return t
  }, [])
  useLayoutEffect(() => {
    mat.current?.color.copy(ciblesCouleurs()[scenario].sol)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useFrame((_, dt) => {
    const m = mat.current
    if (!m) return
    m.color.lerp(ciblesCouleurs()[scenario].sol, 1 - Math.exp(-Math.min(dt, 0.1) * 2.6))
    const humide = scenario === 'orage' ? 0.35 : scenario === 'froid' ? 0.6 : 0.95
    m.roughness += (humide - m.roughness) * 0.05
  })
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <circleGeometry args={[260, 72]} />
      <meshStandardMaterial ref={mat} map={tex} roughness={0.95} metalness={0} />
    </mesh>
  )
}

function Parvis() {
  const tex = useMemo(() => {
    const t = textureBeton().clone()
    t.repeat.set(6, 5)
    t.needsUpdate = true
    return t
  }, [])
  return (
    <mesh position={[0, 0.03, 0]} receiveShadow>
      <boxGeometry args={[LARGEUR_IMMEUBLE + PARVIS * 2, 0.06, PROFONDEUR + PARVIS * 2]} />
      <meshStandardMaterial map={tex} color="#d9d5cd" roughness={0.9} />
    </mesh>
  )
}

function Rue({ scenario }: { scenario: Ambiance }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const asphalte = useMemo(() => {
    const t = textureAsphalte().clone()
    t.repeat.set(60, 2)
    t.needsUpdate = true
    return t
  }, [])
  const tirets = useRef<THREE.InstancedMesh>(null)
  const nbTirets = 40
  const zAxe = RUE.zDebut + RUE.trottoir + RUE.largeur / 2
  useLayoutEffect(() => {
    const m = tirets.current
    if (!m) return
    const o = new THREE.Object3D()
    for (let i = 0; i < nbTirets; i++) {
      o.position.set(-150 + i * 7.5, 0.035, zAxe)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [zAxe])
  useFrame(() => {
    const m = mat.current
    if (!m) return
    const r = scenario === 'orage' ? 0.28 : 0.85
    m.roughness += (r - m.roughness) * 0.05
    m.metalness += ((scenario === 'orage' ? 0.25 : 0) - m.metalness) * 0.05
  })
  return (
    <group>
      {/* trottoir côté immeuble */}
      <mesh position={[0, 0.06, RUE.zDebut + RUE.trottoir / 2]} receiveShadow>
        <boxGeometry args={[300, 0.12, RUE.trottoir]} />
        <meshStandardMaterial color="#cfccc6" roughness={0.9} />
      </mesh>
      {/* chaussée */}
      <mesh position={[0, 0.015, zAxe]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[300, RUE.largeur]} />
        <meshStandardMaterial ref={mat} map={asphalte} color="#6b6f74" roughness={0.85} />
      </mesh>
      <instancedMesh ref={tirets} args={[undefined, undefined, nbTirets]}>
        <boxGeometry args={[3.2, 0.02, 0.16]} />
        <meshStandardMaterial color="#f1f1ee" roughness={0.6} />
      </instancedMesh>
      {/* trottoir d'en face */}
      <mesh position={[0, 0.06, RUE.zDebut + RUE.trottoir + RUE.largeur + RUE.trottoir / 2]} receiveShadow>
        <boxGeometry args={[300, 0.12, RUE.trottoir]} />
        <meshStandardMaterial color="#cfccc6" roughness={0.9} />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Bâtiments voisins (maquette blanche) : ils s'estompent quand ils cachent l'immeuble
// ---------------------------------------------------------------------------

const VOISINS: Array<{ p: [number, number, number]; t: [number, number, number] }> = [
  { p: [-31, 0, -7], t: [12, 11, 14] },
  { p: [32, 0, -9], t: [12, 14, 13] },
  { p: [2, 0, -31], t: [34, 9, 10] },
  { p: [-31, 0, -31], t: [12, 15, 12] },
  { p: [31, 0, -31], t: [12, 8, 12] },
]

function Voisins({ cible }: { cible: [number, number, number] }) {
  const refs = useRef<Array<THREE.Mesh | null>>([])
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), ab: new THREE.Vector3(), ac: new THREE.Vector3() }), [])
  const camera = useThree((s) => s.camera)
  useFrame((_, dt) => {
    tmp.a.copy(camera.position)
    tmp.b.set(cible[0], cible[1], cible[2])
    tmp.ab.subVectors(tmp.b, tmp.a)
    const l2 = tmp.ab.lengthSq()
    for (let i = 0; i < VOISINS.length; i++) {
      const m = refs.current[i]
      if (!m) continue
      const v = VOISINS[i]
      tmp.c.set(v.p[0], v.t[1] / 2, v.p[2])
      tmp.ac.subVectors(tmp.c, tmp.a)
      const u = l2 > 0 ? tmp.ac.dot(tmp.ab) / l2 : 0
      let cache = false
      if (u > 0 && u < 1) {
        const d = tmp.ac.addScaledVector(tmp.ab, -u).length()
        cache = d < Math.max(v.t[0], v.t[2]) * 0.62 + 3
      }
      const mat = m.material as THREE.MeshStandardMaterial
      const vise = cache ? 0.12 : 1
      mat.opacity += (vise - mat.opacity) * (1 - Math.exp(-Math.min(dt, 0.1) * 6))
      mat.depthWrite = mat.opacity > 0.9
      m.castShadow = mat.opacity > 0.9
    }
  })
  return (
    <group>
      {VOISINS.map((v, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m
          }}
          position={[v.p[0], v.t[1] / 2, v.p[2]]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={v.t} />
          <meshStandardMaterial color="#efebe4" roughness={0.92} transparent opacity={1} />
        </mesh>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Cour : dalles de béton, puis pelouse et arbres (c4)
// ---------------------------------------------------------------------------

const ARBRES: Array<[number, number, number]> = [
  [-7.4, 9.2, 1.05],
  [-4.3, 14.3, 0.9],
  [3.3, 9.4, 1],
  [6.4, 14.6, 1.12],
  [8.6, 9.9, 0.85],
]

function Arbre({ x, z, taille, p, retard }: { x: number; z: number; taille: number; p: RefObject<number>; retard: number }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    const groupe = g.current
    if (!groupe) return
    const q = decale(p.current, retard, retard + 0.6)
    groupe.visible = q > 0.002
    const s = Math.max(0.001, rebond(q)) * taille
    groupe.scale.set(s, s, s)
  })
  return (
    <group ref={g} position={[x, 0, z]} visible={false}>
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.2, 2.3, 7]} />
        <meshStandardMaterial color="#7a5a3c" roughness={0.95} />
      </mesh>
      <mesh position={[0, 3.1, 0]} castShadow>
        <icosahedronGeometry args={[1.45, 1]} />
        <meshStandardMaterial color="#4c9a48" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0.75, 2.6, 0.35]} castShadow>
        <icosahedronGeometry args={[0.95, 1]} />
        <meshStandardMaterial color="#5aad52" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[-0.65, 2.75, -0.4]} castShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#3f8a3f" roughness={0.9} flatShading />
      </mesh>
    </group>
  )
}

function Cour({ c4 }: { c4: boolean }) {
  const p = useProgression(c4 ? 1 : 0)
  const dalles = useMemo(() => {
    const t = textureDalles().clone()
    t.repeat.set(COUR.largeur / 4, COUR.profondeur / 4)
    t.needsUpdate = true
    return t
  }, [])
  const herbe = useMemo(() => {
    const t = texturePelouse().clone()
    t.repeat.set(5, 4)
    t.needsUpdate = true
    return t
  }, [])
  const pelouse = useRef<THREE.Group>(null)
  const matPelouse = useMemo(
    () => new THREE.MeshStandardMaterial({ map: herbe, color: '#ffffff', roughness: 0.95, transparent: true, opacity: 0 }),
    [herbe],
  )
  useFrame(() => {
    const q = lisse(decale(p.current, 0, 0.55))
    if (pelouse.current) {
      pelouse.current.visible = q > 0.002
      pelouse.current.scale.set(0.35 + 0.65 * q, 1, 0.35 + 0.65 * q)
    }
    matPelouse.opacity = q
    matPelouse.depthWrite = q > 0.98
  })
  const xAllee = -0.95
  const largeurAllee = 2.3
  const zFin = RUE.zDebut
  const gauche = { x0: COUR.x - COUR.largeur / 2 + 0.5, x1: xAllee - largeurAllee / 2 - 0.35 }
  const droite = { x0: xAllee + largeurAllee / 2 + 0.35, x1: COUR.x + COUR.largeur / 2 - 0.5 }
  const z0 = COUR.z - COUR.profondeur / 2 + 0.6
  const z1 = COUR.z + COUR.profondeur / 2 - 0.6
  return (
    <group>
      <mesh position={[COUR.x, 0.025, COUR.z]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[COUR.largeur, COUR.profondeur]} />
        <meshStandardMaterial map={dalles} color="#e3ded4" roughness={0.92} />
      </mesh>
      {/* allée de l'entrée jusqu'à la rue */}
      <mesh position={[xAllee, 0.04, (DEMI_P + zFin) / 2]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[largeurAllee, zFin - DEMI_P]} />
        <meshStandardMaterial color="#efeae0" roughness={0.85} />
      </mesh>
      {/* pelouse (c4) */}
      <group ref={pelouse} position={[0, 0, COUR.z]} visible={false}>
        {[gauche, droite].map((c, i) => (
          <mesh key={i} position={[(c.x0 + c.x1) / 2, 0.05, 0]} rotation-x={-Math.PI / 2} material={matPelouse} receiveShadow>
            <planeGeometry args={[c.x1 - c.x0, z1 - z0]} />
          </mesh>
        ))}
      </group>
      {ARBRES.map(([x, z, t], i) => (
        <Arbre key={i} x={x} z={z} taille={t} p={p} retard={0.1 + i * 0.07} />
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Anneau de drainage (c6)
// ---------------------------------------------------------------------------

function rectangleArrondi(hx: number, hz: number, r: number, n = 6): THREE.Vector3[] {
  const pts: THREE.Vector3[] = []
  const coins: Array<[number, number, number]> = [
    [hx - r, hz - r, 0],
    [-(hx - r), hz - r, Math.PI / 2],
    [-(hx - r), -(hz - r), Math.PI],
    [hx - r, -(hz - r), (3 * Math.PI) / 2],
  ]
  for (const [cx, cz, a0] of coins) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2)
      pts.push(new THREE.Vector3(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r))
    }
  }
  return pts
}

function Drainage({ c6 }: { c6: boolean }) {
  const p = useProgression(c6 ? 1 : 0)
  const groupe = useRef<THREE.Group>(null)
  const matTube = useRef<THREE.MeshStandardMaterial>(null)
  const matTranchee = useRef<THREE.MeshStandardMaterial>(null)
  const { tube, tranchee } = useMemo(() => {
    const hx = DEMI_L + ECART_DRAINAGE
    const hz = DEMI_P + ECART_DRAINAGE
    const courbe = new THREE.CatmullRomCurve3(rectangleArrondi(hx, hz, 0.9), true, 'centripetal')
    const tube = new THREE.TubeGeometry(courbe, 220, 0.14, 10, true)
    const forme = new THREE.Shape()
    const ext = rectangleArrondi(hx + 0.45, hz + 0.45, 1.3)
    forme.setFromPoints(ext.map((v) => new THREE.Vector2(v.x, -v.z)))
    const trou = new THREE.Path()
    trou.setFromPoints(rectangleArrondi(hx - 0.45, hz - 0.45, 0.5).map((v) => new THREE.Vector2(v.x, -v.z)))
    forme.holes.push(trou)
    const tranchee = new THREE.ShapeGeometry(forme, 4)
    tranchee.rotateX(-Math.PI / 2)
    return { tube, tranchee }
  }, [])
  useFrame(({ clock }) => {
    const q = lisse(p.current)
    const g = groupe.current
    if (g) {
      g.visible = q > 0.002
      g.position.y = -0.35 * (1 - q)
    }
    if (matTube.current) matTube.current.emissiveIntensity = (0.55 + 0.25 * Math.sin(clock.elapsedTime * 2.2)) * q
    if (matTranchee.current) matTranchee.current.opacity = 0.85 * q
  })
  return (
    <group ref={groupe} visible={false}>
      <mesh geometry={tranchee} position={[0, 0.075, 0]} receiveShadow>
        <meshStandardMaterial ref={matTranchee} color="#9cc3d9" roughness={0.75} transparent opacity={0} />
      </mesh>
      <mesh geometry={tube} position={[0, 0.16, 0]} castShadow>
        <meshStandardMaterial ref={matTube} color="#0ea5e9" emissive="#38bdf8" emissiveIntensity={0} roughness={0.35} metalness={0.1} />
      </mesh>
      {/* regards de visite aux angles */}
      {[
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([sx, sz], i) => (
        <mesh key={i} position={[sx * (DEMI_L + ECART_DRAINAGE - 0.2), 0.1, sz * (DEMI_P + ECART_DRAINAGE - 0.2)]}>
          <cylinderGeometry args={[0.38, 0.38, 0.06, 18]} />
          <meshStandardMaterial color="#1e3a5f" roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Emprise réelle du bâtiment (BDNB)
// ---------------------------------------------------------------------------

/** Points de l'emprise réelle dans la scène (Lambert-93 recentré : x vers l'est, y vers le nord → X = est, Z = −nord). */
function pointsEmprise(batiment: BatimentBdnb | null | undefined): THREE.Vector3[] | null {
  const pts = batiment?.emprise_locale_m
  if (!pts || pts.length < 3) return null
  const v = pts.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([x, y]) => new THREE.Vector3(x, 0.09, -y))
  return v.length >= 3 ? v : null
}

/**
 * Étiquette de l'emprise réelle : sur le sommet le plus proche du pignon est de l'immeuble
 * (bien visible dans la vue par défaut). Null s'il n'y a pas d'emprise BDNB.
 */
export function ancreEmprise(batiment: BatimentBdnb | null | undefined): { position: [number, number, number]; texte: string } | null {
  const v = pointsEmprise(batiment)
  if (!v || !batiment) return null
  const repere = new THREE.Vector3(11, 0.09, 3)
  let meilleur = v[0]
  for (const p of v) if (p.distanceToSquared(repere) < meilleur.distanceToSquared(repere)) meilleur = p
  const surface = batiment.emprise_m2 ? ` · ${Math.round(batiment.emprise_m2).toLocaleString('fr-FR')} m²` : ''
  return { position: [meilleur.x, 0.5, meilleur.z], texte: `Emprise réelle du bâtiment (BDNB)${surface}` }
}

function EmpriseReelle({ batiment }: { batiment: BatimentBdnb }) {
  const ligne = useMemo(() => {
    const v = pointsEmprise(batiment)
    if (!v) return null
    const geo = new THREE.BufferGeometry().setFromPoints(v)
    const l = new THREE.LineLoop(
      geo,
      new THREE.LineDashedMaterial({ color: '#0f766e', dashSize: 1.1, gapSize: 0.7, transparent: true, opacity: 0.85, depthWrite: false }),
    )
    l.computeLineDistances()
    l.renderOrder = 2
    return l
  }, [batiment])
  if (!ligne) return null
  return <primitive object={ligne} />
}

// ---------------------------------------------------------------------------

export function Sol({
  scenario,
  mini,
  cible,
  c4,
  c6,
  batimentReel,
}: {
  scenario: Ambiance
  mini: boolean
  cible: [number, number, number]
  c4: boolean
  c6: boolean
  batimentReel?: BatimentBdnb | null
}) {
  return (
    <group>
      <Terrain scenario={scenario} />
      <Parvis />
      <Cour c4={c4} />
      <Rue scenario={scenario} />
      {!mini && <Voisins cible={cible} />}
      <Drainage c6={c6} />
      {!mini && batimentReel?.emprise_locale_m && batimentReel.emprise_locale_m.length >= 3 && <EmpriseReelle batiment={batimentReel} />}
    </group>
  )
}
