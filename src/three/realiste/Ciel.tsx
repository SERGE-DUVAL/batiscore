/**
 * Atmosphère de la scène réaliste (cahier § 6.1 et § 6.3) : ciel en dégradé selon le scénario (AMBIANCES),
 * brouillard, soleil qui porte les ombres (2048 px), soleil visible en canicule et éclairs toutes les 5 s en orage.
 * L'ambiance « neutre » (beau temps) sert aux rendus « normal » et « état de l'immeuble ».
 * Tout change en douceur (≈ 1 s) quand on passe d'une ambiance à l'autre.
 */
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { AMBIANCES } from '../contrat'
import { alea, type Ambiance } from './outils'
import { materiauCiel } from './shaders'
import { textureHalo } from './textures'

interface Reglage {
  /** Position du soleil par rapport au point visé. */
  soleil: [number, number, number]
  ciel: string
  hemi: number
  ambiante: number
  sol: string
  brouillard: [number, number]
}

/** Beau temps, sans effet climatique : rendus « normal » et « état de l'immeuble ». */
export const AMBIANCE_NEUTRE = { cielHaut: '#5b97d1', cielBas: '#dbe9f4', lumiere: '#fff4e3', intensite: 2.2, brouillard: '#d6e4ef' }

function ambianceDe(a: Ambiance) {
  return a === 'neutre' ? AMBIANCE_NEUTRE : AMBIANCES[a]
}

/** Réglages de lumière par ambiance (les couleurs du ciel des scénarios viennent du contrat : AMBIANCES). */
export const REGLAGES: Record<Ambiance, Reglage> = {
  canicule: { soleil: [15, 31, 25], ciel: '#fff1d9', hemi: 0.95, ambiante: 0.22, sol: '#d3c39d', brouillard: [85, 330] },
  froid: { soleil: [-16, 22, 30], ciel: '#e3eeff', hemi: 1.2, ambiante: 0.3, sol: '#f3f6fa', brouillard: [75, 290] },
  secheresse: { soleil: [16, 29, 22], ciel: '#fff0d6', hemi: 0.95, ambiante: 0.22, sol: '#d8bf91', brouillard: [85, 330] },
  orage: { soleil: [6, 30, 16], ciel: '#a9b8cf', hemi: 0.85, ambiante: 0.4, sol: '#5f6b64', brouillard: [50, 220] },
  neutre: { soleil: [14, 30, 24], ciel: '#eaf2ff', hemi: 1.0, ambiante: 0.24, sol: '#b3b996', brouillard: [90, 340] },
}

interface CiblesCouleurs {
  haut: THREE.Color
  bas: THREE.Color
  brouillard: THREE.Color
  lumiere: THREE.Color
  ciel: THREE.Color
  sol: THREE.Color
}

let ciblesCache: Record<Ambiance, CiblesCouleurs> | null = null

/** Couleurs cibles pré-calculées (aucune allocation dans la boucle d'animation). */
export function ciblesCouleurs(): Record<Ambiance, CiblesCouleurs> {
  if (ciblesCache) return ciblesCache
  const res = {} as Record<Ambiance, CiblesCouleurs>
  for (const s of Object.keys(REGLAGES) as Ambiance[]) {
    const a = ambianceDe(s)
    res[s] = {
      haut: new THREE.Color(a.cielHaut),
      bas: new THREE.Color(a.cielBas),
      brouillard: new THREE.Color(a.brouillard),
      lumiere: new THREE.Color(a.lumiere),
      ciel: new THREE.Color(REGLAGES[s].ciel),
      sol: new THREE.Color(REGLAGES[s].sol),
    }
  }
  ciblesCache = res
  return res
}

/** Intensité de l'éclair (0–1) : double flash toutes les 5 secondes. */
export function intensiteEclair(t: number): number {
  const ph = t % 5
  if (ph < 0.07) return 1
  if (ph < 0.13) return 0.18
  if (ph < 0.27) return 0.85 * (1 - (ph - 0.13) / 0.14)
  return 0
}

/** Direction du soleil visible : un peu à gauche du centre, juste au-dessus de l'horizon de la vue par défaut. */
const DIRECTION_DISQUE = new THREE.Vector3(-0.75, 0.087, -0.655).normalize()

function DisqueSoleil({ cible, indice }: { cible: [number, number, number]; indice: number }) {
  const halo = useRef<THREE.Sprite>(null)
  const coeur = useRef<THREE.Sprite>(null)
  const apparition = useRef(0)
  const tex = useMemo(() => textureHalo(), [])
  const pos = useMemo(
    () => new THREE.Vector3(cible[0], cible[1], cible[2]).addScaledVector(DIRECTION_DISQUE, 330),
    [cible],
  )
  useFrame(({ clock }, dt) => {
    apparition.current = Math.min(1, apparition.current + dt * 1.2)
    const a = apparition.current
    const respire = 1 + 0.03 * Math.sin(clock.elapsedTime * 0.8)
    const taille = 1 + indice * 0.14
    if (halo.current) {
      halo.current.scale.setScalar(150 * taille * respire)
      ;(halo.current.material as THREE.SpriteMaterial).opacity = 0.55 * a
    }
    if (coeur.current) {
      coeur.current.scale.setScalar(44 * taille)
      ;(coeur.current.material as THREE.SpriteMaterial).opacity = a
    }
  })
  return (
    <group position={pos}>
      <sprite ref={halo} renderOrder={-9}>
        <spriteMaterial map={tex} color="#ffb347" transparent depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} opacity={0} />
      </sprite>
      <sprite ref={coeur} renderOrder={-8}>
        <spriteMaterial map={tex} color="#fffbe8" transparent depthWrite={false} fog={false} toneMapped={false} opacity={0} />
      </sprite>
    </group>
  )
}

const NB_POINTS_ECLAIR = 18
const NB_POINTS_BRANCHE = 8

/** Éclair dessiné dans le ciel, face à la caméra, à chaque flash. */
function Eclair() {
  const mesh = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const n = NB_POINTS_ECLAIR + NB_POINTS_BRANCHE
    const pos = new Float32Array(n * 2 * 3)
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
    const idx: number[] = []
    const quad = (i: number) => idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    for (let i = 0; i < NB_POINTS_ECLAIR - 1; i++) quad(i)
    for (let i = NB_POINTS_ECLAIR; i < n - 1; i++) quad(i)
    g.setIndex(idx)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6)
    return g
  }, [])
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#e8eeff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  const etat = useMemo(
    () => ({ cycle: -1, avant: new THREE.Vector3(), droite: new THREE.Vector3(), base: new THREE.Vector3(), p: new THREE.Vector3() }),
    [],
  )
  useFrame(({ clock, camera }) => {
    const m = mesh.current
    if (!m) return
    const t = clock.elapsedTime
    const f = intensiteEclair(t)
    m.visible = f > 0.05
    mat.opacity = f
    const cycle = Math.floor(t / 5)
    if (cycle === etat.cycle || f <= 0.05) return
    etat.cycle = cycle
    const r = alea(1000 + cycle * 7919)
    camera.getWorldDirection(etat.avant)
    etat.avant.y = 0
    if (etat.avant.lengthSq() < 1e-6) etat.avant.set(0, 0, -1)
    etat.avant.normalize()
    etat.droite.set(-etat.avant.z, 0, etat.avant.x)
    etat.base.copy(camera.position).addScaledVector(etat.avant, 150).addScaledVector(etat.droite, (r() - 0.5) * 90)
    const attr = geo.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    const haut = 95
    const bas = 6
    let decal = 0
    let bx = 0
    let by = 0
    let bz = 0
    const ecrire = (i: number, x: number, y: number, z: number, largeur: number) => {
      arr[i * 6] = x - etat.droite.x * largeur
      arr[i * 6 + 1] = y
      arr[i * 6 + 2] = z - etat.droite.z * largeur
      arr[i * 6 + 3] = x + etat.droite.x * largeur
      arr[i * 6 + 4] = y
      arr[i * 6 + 5] = z + etat.droite.z * largeur
    }
    for (let i = 0; i < NB_POINTS_ECLAIR; i++) {
      const u = i / (NB_POINTS_ECLAIR - 1)
      decal += (r() - 0.5) * 9
      const x = etat.base.x + etat.droite.x * decal
      const z = etat.base.z + etat.droite.z * decal
      const y = haut + (bas - haut) * u
      ecrire(i, x, y, z, 0.9 * (1 - u * 0.6))
      if (i === 6) {
        bx = x
        by = y
        bz = z
      }
    }
    let d2 = 0
    for (let j = 0; j < NB_POINTS_BRANCHE; j++) {
      const u = j / (NB_POINTS_BRANCHE - 1)
      d2 += 2.5 + r() * 3
      ecrire(NB_POINTS_ECLAIR + j, bx + etat.droite.x * d2, by - u * 26 - r() * 2, bz + etat.droite.z * d2, 0.5 * (1 - u * 0.7))
    }
    attr.needsUpdate = true
  })
  return <mesh ref={mesh} geometry={geo} material={mat} frustumCulled={false} visible={false} renderOrder={-7} />
}

export function Atmosphere({
  ambiance: scenario,
  indice,
  mini,
  cible,
  tailleOmbres,
}: {
  ambiance: Ambiance
  /** Avancée dans le temps : 0 en 2025, 1 en 2030, 2 en 2050 (valeurs intermédiaires possibles). */
  indice: number
  mini: boolean
  cible: [number, number, number]
  tailleOmbres: number
}) {
  const scene = useThree((s) => s.scene)
  const ciel = useMemo(() => materiauCiel(), [])
  const soleil = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const ambiante = useRef<THREE.AmbientLight>(null)
  const eclair = useRef<THREE.DirectionalLight>(null)
  const cibleLumiere = useMemo(() => new THREE.Object3D(), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const amb = ambianceDe(scenario)
  const reglage = REGLAGES[scenario]

  // Valeurs de départ = scénario courant (pas de transition au premier affichage).
  useLayoutEffect(() => {
    const c = ciblesCouleurs()[scenario]
    ciel.uniforms.uHaut.value.copy(c.haut)
    ciel.uniforms.uBas.value.copy(c.bas)
    ciel.uniforms.uHorizon.value.copy(c.brouillard)
    const brouillard = new THREE.Fog(c.brouillard.clone(), reglage.brouillard[0], reglage.brouillard[1])
    scene.fog = brouillard
    if (soleil.current) {
      soleil.current.target = cibleLumiere
      soleil.current.color.copy(c.lumiere)
      soleil.current.intensity = amb.intensite
      soleil.current.position.set(cible[0] + reglage.soleil[0], cible[1] + reglage.soleil[1], cible[2] + reglage.soleil[2])
    }
    if (hemi.current) {
      hemi.current.color.copy(c.ciel)
      hemi.current.groundColor.copy(c.sol)
      hemi.current.intensity = reglage.hemi
    }
    return () => {
      scene.fog = null
    }
    // Montage seulement : les changements suivants sont animés dans useFrame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useFrame((state, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 2.6)
    const c = ciblesCouleurs()[scenario]
    const u = ciel.uniforms
    ;(u.uHaut.value as THREE.Color).lerp(c.haut, k)
    ;(u.uBas.value as THREE.Color).lerp(c.bas, k)
    ;(u.uHorizon.value as THREE.Color).lerp(c.brouillard, k)
    const fog = scene.fog as THREE.Fog | null
    if (fog) {
      fog.color.copy(u.uHorizon.value as THREE.Color)
      const brume = scenario === 'canicule' ? 1 - 0.16 * indice : 1
      fog.near += (reglage.brouillard[0] * brume - fog.near) * k
      fog.far += (reglage.brouillard[1] * brume - fog.far) * k
    }
    const f = scenario === 'orage' ? intensiteEclair(state.clock.elapsedTime) : 0
    u.uEclair.value = f * 0.5
    const L = soleil.current
    if (L) {
      L.color.lerp(c.lumiere, k)
      const vise = amb.intensite * (scenario === 'canicule' ? 1 + 0.07 * indice : 1)
      L.intensity += (vise - L.intensity) * k
      tmp.set(cible[0] + reglage.soleil[0], cible[1] + reglage.soleil[1], cible[2] + reglage.soleil[2])
      L.position.lerp(tmp, k)
    }
    const h = hemi.current
    if (h) {
      h.color.lerp(c.ciel, k)
      h.groundColor.lerp(c.sol, k)
      h.intensity += (reglage.hemi + f * 1.6 - h.intensity) * Math.max(k, f > 0 ? 0.6 : 0)
    }
    if (ambiante.current) ambiante.current.intensity += (reglage.ambiante - ambiante.current.intensity) * k
    if (eclair.current) eclair.current.intensity = f * 4.2
  })

  return (
    <>
      <mesh material={ciel} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[460, 32, 16]} />
      </mesh>
      <hemisphereLight ref={hemi} />
      <ambientLight ref={ambiante} intensity={reglage.ambiante} />
      <directionalLight
        ref={soleil}
        castShadow
        shadow-mapSize={[tailleOmbres, tailleOmbres]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-near={1}
        shadow-camera-far={130}
      />
      <primitive object={cibleLumiere} position={cible} />
      <directionalLight ref={eclair} position={[cible[0] - 25, 70, cible[2] - 20]} intensity={0} color="#dbe4ff" />
      {scenario === 'canicule' && <DisqueSoleil cible={cible} indice={indice} />}
      {scenario === 'orage' && !mini && <Eclair />}
    </>
  )
}
