/**
 * Effets animés des quatre scénarios (cahier § 6.3). Ils s'intensifient avec l'année de la frise :
 * - canicule : ondes de chaleur orange qui montent du toit (et de la cour bétonnée) ;
 * - grand froid : neige, panaches de chaleur qui s'échappent du toit non isolé ;
 * - sécheresse : sol argileux craquelé autour de l'immeuble, fissures en escalier dans les angles ;
 * - orage : pluie rapide (éclairs dans Ciel.tsx, flaques et gouttière qui déborde dans Immeuble.tsx).
 * Rendu « état de l'immeuble » : seules les fissures restent, à leur niveau d'usure (etatImmeuble du contrat).
 * Les effets restent montés et se fondent en ≈ 1 s quand on change de scénario ou qu'on active « Après travaux ».
 * Les particules (≤ 2 300 au total) sont animées dans le GPU : aucune allocation par image.
 */
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { MesureFissure } from '../../types'
import { COUR, LARGEUR_IMMEUBLE, PROFONDEUR, emplacementFissure, type EtatImmeuble } from '../contrat'
import { alea, lisse, useLissage, useProgression, type Ambiance } from './outils'
import { geometrieParticules, materiauFissure, materiauFuite, materiauNeige, materiauOnde, materiauPluie } from './shaders'
import { textureBoue } from './textures'

const DEMI_L = LARGEUR_IMMEUBLE / 2
const DEMI_P = PROFONDEUR / 2

/** Taille en pixels d'un objet de 1 m vu à 1 m (dépend de la hauteur du canvas et du champ de vision). */
function echellePoints(hauteurPx: number, dpr: number, fov: number): number {
  return (hauteurPx * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2))
}

function fovCamera(camera: THREE.Camera): number {
  return (camera as THREE.PerspectiveCamera).fov ?? 40
}

// ---------------------------------------------------------------------------
// Canicule : ondes de chaleur
// ---------------------------------------------------------------------------

const NB_ONDES = 6

function OndesChaleur({ actif, intensite, hautToit, c2, c4 }: { actif: boolean; intensite: number; hautToit: number; c2: boolean; c4: boolean }) {
  const niveau = useLissage(actif ? intensite : 0, 2.2)
  const p2 = useProgression(c2 ? 1 : 0)
  const p4 = useProgression(c4 ? 1 : 0)
  const geo = useMemo(() => new THREE.PlaneGeometry(12.5, 5.5, 28, 10), [])
  const geoCour = useMemo(() => new THREE.PlaneGeometry(13, 3, 24, 6), [])
  const mats = useMemo(
    () =>
      Array.from({ length: NB_ONDES }, (_, i) => {
        const m = materiauOnde(i / NB_ONDES)
        m.blending = THREE.NormalBlending
        return m
      }),
    [],
  )
  const matsCour = useMemo(
    () =>
      [0.25, 0.75].map((ph) => {
        const m = materiauOnde(ph)
        m.blending = THREE.NormalBlending
        return m
      }),
    [],
  )
  const groupe = useRef<THREE.Group>(null)
  const plans = useRef<Array<THREE.Mesh | null>>([])
  const plansCour = useRef<Array<THREE.Mesh | null>>([])

  useFrame(({ clock, camera }) => {
    const g = groupe.current
    if (!g) return
    const t = clock.elapsedTime
    const n = niveau.current
    const toit = n * (1 - lisse(p2.current))
    const cour = n * 0.8 * (1 - lisse(p4.current))
    g.visible = toit > 0.004 || cour > 0.004
    if (!g.visible) return
    const angle = Math.atan2(camera.position.x, camera.position.z)
    for (let i = 0; i < NB_ONDES; i++) {
      const m = plans.current[i]
      if (!m) continue
      const u = (t * 0.1 + i / NB_ONDES) % 1
      m.visible = toit > 0.004
      m.position.set(Math.sin(i * 2.4) * 1.5, hautToit + 0.7 + u * 7.5, Math.cos(i * 1.7) * 1.1)
      m.rotation.set(0, angle + (i % 2 ? 0.3 : -0.3), 0)
      m.scale.set(0.7 + 0.5 * u, 0.8 + 0.4 * u, 1)
      const mat = mats[i]
      mat.uniforms.uTemps.value = t
      mat.uniforms.uOpacite.value = toit * Math.pow(Math.sin(Math.PI * u), 1.4) * 0.46
    }
    for (let i = 0; i < 2; i++) {
      const m = plansCour.current[i]
      if (!m) continue
      const u = (t * 0.13 + i * 0.5) % 1
      m.visible = cour > 0.004
      m.position.set(COUR.x + (i ? 3.5 : -3.5), 0.5 + u * 3.2, COUR.z - 0.5)
      m.rotation.set(0, angle, 0)
      const mat = matsCour[i]
      mat.uniforms.uTemps.value = t
      mat.uniforms.uOpacite.value = cour * Math.pow(Math.sin(Math.PI * u), 1.4) * 0.34
    }
  })

  return (
    <group ref={groupe} visible={false}>
      {mats.map((m, i) => (
        <mesh
          key={i}
          ref={(o) => {
            plans.current[i] = o
          }}
          geometry={geo}
          material={m}
          renderOrder={5}
          frustumCulled={false}
        />
      ))}
      {matsCour.map((m, i) => (
        <mesh
          key={`c${i}`}
          ref={(o) => {
            plansCour.current[i] = o
          }}
          geometry={geoCour}
          material={m}
          renderOrder={5}
          frustumCulled={false}
        />
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Grand froid : neige et fuites de chaleur par le toit
// ---------------------------------------------------------------------------

function Neige({ actif, nombre }: { actif: boolean; nombre: number }) {
  const geo = useMemo(() => geometrieParticules(nombre, 30, 38, 7), [nombre])
  const mat = useMemo(() => materiauNeige(), [])
  const niveau = useLissage(actif ? 1 : 0, 1.8)
  const points = useRef<THREE.Points>(null)
  useFrame(({ clock, size, viewport, camera }) => {
    const p = points.current
    if (!p) return
    const n = niveau.current
    p.visible = n > 0.01
    if (!p.visible) return
    mat.uniforms.uTemps.value = clock.elapsedTime
    mat.uniforms.uOpacite.value = n * 0.95
    mat.uniforms.uEchelle.value = echellePoints(size.height, viewport.dpr, fovCamera(camera))
  })
  return <points ref={points} geometry={geo} material={mat} visible={false} frustumCulled={false} renderOrder={6} />
}

/** Panaches au-dessus du toit (x, z), loin de l'édicule et des ventilations. */
const FUITES: Array<[number, number]> = [
  [-4.4, 2.2],
  [-1.2, -0.3],
  [2.2, 2.6],
  [4.5, -0.4],
  [0.9, 1.0],
  [-2.3, 3.2],
]

function FuitesChaleur({ actif, hautToit, c1 }: { actif: boolean; hautToit: number; c1: boolean }) {
  const niveau = useLissage(actif ? 1 : 0, 2)
  const p1 = useProgression(c1 ? 1 : 0)
  const geo = useMemo(() => new THREE.CylinderGeometry(1.15, 0.32, 3.4, 22, 1, true), [])
  const mats = useMemo(
    () =>
      FUITES.map((_, i) => {
        const m = materiauFuite(i / FUITES.length)
        m.blending = THREE.NormalBlending
        return m
      }),
    [],
  )
  const groupe = useRef<THREE.Group>(null)
  const panaches = useRef<Array<THREE.Mesh | null>>([])
  useFrame(({ clock }) => {
    const g = groupe.current
    if (!g) return
    const t = clock.elapsedTime
    const o = niveau.current * (1 - lisse(p1.current))
    g.visible = o > 0.005
    if (!g.visible) return
    for (let i = 0; i < FUITES.length; i++) {
      const m = panaches.current[i]
      if (!m) continue
      const s = 0.9 + 0.12 * Math.sin(t * 1.3 + i * 1.9)
      m.scale.set(s, 0.85 + 0.2 * Math.sin(t * 0.9 + i), s)
      m.position.y = hautToit + 1.7 * m.scale.y
      mats[i].uniforms.uTemps.value = t
      mats[i].uniforms.uOpacite.value = o * 0.8
    }
  })
  return (
    <group ref={groupe} visible={false}>
      {FUITES.map(([x, z], i) => (
        <mesh
          key={i}
          ref={(m) => {
            panaches.current[i] = m
          }}
          position={[x, hautToit + 1.7, z]}
          geometry={geo}
          material={mats[i]}
          renderOrder={5}
          frustumCulled={false}
        />
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Orage : pluie
// ---------------------------------------------------------------------------

function Pluie({ actif, nombre, densite }: { actif: boolean; nombre: number; densite: number }) {
  const geo = useMemo(() => geometrieParticules(nombre, 30, 38, 11), [nombre])
  const mat = useMemo(() => materiauPluie(), [])
  const niveau = useLissage(actif ? 1 : 0, 2.2)
  const points = useRef<THREE.Points>(null)
  useFrame(({ clock, size, viewport, camera }) => {
    const p = points.current
    if (!p) return
    const n = niveau.current
    p.visible = n > 0.01
    if (!p.visible) return
    geo.setDrawRange(0, Math.round(nombre * densite))
    mat.uniforms.uTemps.value = clock.elapsedTime
    mat.uniforms.uOpacite.value = n * 0.8
    mat.uniforms.uEchelle.value = echellePoints(size.height, viewport.dpr, fovCamera(camera))
  })
  return <points ref={points} geometry={geo} material={mat} visible={false} frustumCulled={false} renderOrder={6} />
}

// ---------------------------------------------------------------------------
// Sécheresse : sol craquelé et fissures en escalier
// ---------------------------------------------------------------------------

interface Trace {
  pts: THREE.Vector3[]
  /** Largeur à la racine (m) ; la fissure s'affine vers sa pointe. */
  largeur: number
  /** Distance déjà parcourue à la racine (branches) : la croissance suit la distance depuis le départ. */
  t0: number
}

/** Ruban (deux sommets par point) avec la distance normalisée aT, révélée progressivement par le shader. */
function ruban(traces: Trace[], normale: THREE.Vector3): THREE.BufferGeometry {
  const pos: number[] = []
  const at: number[] = []
  const bord: number[] = []
  const idx: number[] = []
  const tan = new THREE.Vector3()
  const cote = new THREE.Vector3()
  let distMax = 0.001
  const longueurs = traces.map((tr) => {
    const cum = [0]
    for (let i = 1; i < tr.pts.length; i++) cum.push(cum[i - 1] + tr.pts[i].distanceTo(tr.pts[i - 1]))
    distMax = Math.max(distMax, tr.t0 + cum[cum.length - 1])
    return cum
  })
  traces.forEach((tr, k) => {
    const n = tr.pts.length
    if (n < 2) return
    const cum = longueurs[k]
    const L = Math.max(0.001, cum[n - 1])
    const base = pos.length / 3
    for (let i = 0; i < n; i++) {
      const a = tr.pts[Math.max(0, i - 1)]
      const b = tr.pts[Math.min(n - 1, i + 1)]
      tan.subVectors(b, a).normalize()
      cote.crossVectors(tan, normale).normalize()
      const w = tr.largeur * (1 - 0.7 * (cum[i] / L)) * 0.5
      const p = tr.pts[i]
      pos.push(p.x + cote.x * w, p.y + cote.y * w, p.z + cote.z * w, p.x - cote.x * w, p.y - cote.y * w, p.z - cote.z * w)
      const t = (tr.t0 + cum[i]) / distMax
      at.push(t, t)
      bord.push(1, -1)
      if (i < n - 1) {
        const q = base + i * 2
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2)
      }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1))
  g.setAttribute('aBord', new THREE.Float32BufferAttribute(bord, 1))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}

const Y_SOL = 0.075

/** Fissures du sol : elles partent du pied des murs et s'éloignent de l'immeuble en se ramifiant. */
function fissuresSol(): Trace[] {
  const r = alea(1234)
  const traces: Trace[] = []
  const hx = DEMI_L + 0.2
  const hz = DEMI_P + 0.2
  const perimetre = 4 * (hx + hz)
  const nb = 20
  for (let i = 0; i < nb; i++) {
    let s = ((i + 0.2 + r() * 0.6) / nb) * perimetre
    let x: number
    let z: number
    let nx: number
    let nz: number
    if (s < 2 * hx) {
      x = -hx + s
      z = hz
      nx = 0
      nz = 1
    } else if ((s -= 2 * hx) < 2 * hz) {
      x = hx
      z = hz - s
      nx = 1
      nz = 0
    } else if ((s -= 2 * hz) < 2 * hx) {
      x = hx - s
      z = -hz
      nx = 0
      nz = -1
    } else {
      s -= 2 * hx
      x = -hx
      z = -hz + s
      nx = -1
      nz = 0
    }
    const axe = Math.atan2(nz, nx)
    let ang = axe + (r() - 0.5) * 1.1
    const L = 3.5 + r() * 6.5
    const pts = [new THREE.Vector3(x, Y_SOL, z)]
    const branches: Array<{ x: number; z: number; d: number; ang: number }> = []
    let d = 0
    while (d < L) {
      const pas = 0.3 + r() * 0.35
      ang += (r() - 0.5) * 0.9
      ang = axe + Math.max(-1.1, Math.min(1.1, ang - axe))
      x += Math.cos(ang) * pas
      z += Math.sin(ang) * pas
      d += pas
      pts.push(new THREE.Vector3(x, Y_SOL, z))
      if (d > 1 && r() < 0.13) branches.push({ x, z, d, ang: ang + (r() < 0.5 ? 1 : -1) * (0.6 + r() * 0.5) })
    }
    traces.push({ pts, largeur: 0.24 + r() * 0.12, t0: 0 })
    for (const br of branches) {
      let bx = br.x
      let bz = br.z
      let ba = br.ang
      const bp = [new THREE.Vector3(bx, Y_SOL, bz)]
      const bl = 1.2 + r() * 2.4
      let bd = 0
      while (bd < bl) {
        const pas = 0.25 + r() * 0.3
        ba += (r() - 0.5) * 0.8
        bx += Math.cos(ba) * pas
        bz += Math.sin(ba) * pas
        bd += pas
        bp.push(new THREE.Vector3(bx, Y_SOL, bz))
      }
      traces.push({ pts: bp, largeur: 0.14 + r() * 0.06, t0: br.d })
    }
  }
  return traces
}

/** Fissure en escalier : elle suit les joints, alternant montées et paliers. */
function escalier(r: () => number, depart: THREE.Vector3, axeH: THREE.Vector3, hauteur: number, largeur: number, pasH = 0.3, pasV = 0.22): Trace {
  const p = depart.clone()
  const pts = [p.clone()]
  let v = 0
  while (v < hauteur) {
    const dv = pasV * (0.7 + r() * 0.6)
    v += dv
    p.y += dv
    pts.push(p.clone())
    p.addScaledVector(axeH, pasH * (0.3 + r() * 0.9))
    pts.push(p.clone())
  }
  return { pts, largeur, t0: 0 }
}

interface FacadeFissures {
  normale: THREE.Vector3
  traces: Trace[]
}

/** Fissures des façades : angle sud-est (pignon est et façade sud) et angle sud-ouest (pignon ouest). */
function fissuresFacades(): FacadeFissures[] {
  const r = alea(77)
  const xe = DEMI_L - 0.03 + 0.016
  const zs = DEMI_P + 0.014
  return [
    {
      normale: new THREE.Vector3(1, 0, 0),
      traces: [escalier(r, new THREE.Vector3(xe, 0.36, DEMI_P - 0.3), new THREE.Vector3(0, 0, -1), 4.9, 0.15), escalier(r, new THREE.Vector3(xe, 3.25, DEMI_P - 3.6), new THREE.Vector3(0, 0, -1), 1.6, 0.1)],
    },
    {
      normale: new THREE.Vector3(-1, 0, 0),
      traces: [escalier(r, new THREE.Vector3(-xe, 0.36, DEMI_P - 0.3), new THREE.Vector3(0, 0, -1), 3.4, 0.13)],
    },
    {
      normale: new THREE.Vector3(0, 0, 1),
      traces: [
        escalier(r, new THREE.Vector3(DEMI_L - 0.2, 0.36, zs), new THREE.Vector3(-1, 0, 0), 0.42, 0.12, 0.22, 0.16),
        escalier(r, new THREE.Vector3(DEMI_L - 0.45, 2.42, zs), new THREE.Vector3(1, 0, 0), 0.42, 0.1, 0.18, 0.16),
      ],
    },
  ]
}

/** Petite fissure dessinée là où le scanner en a mesuré une (§ 8 bis). */
function fissureMesuree(m: MesureFissure, graine: number): FacadeFissures | null {
  const e = emplacementFissure(m.emplacement)
  const [x, y, z] = e.position
  const r = alea(graine)
  const largeur = Math.max(0.06, Math.min(0.16, 0.05 + m.largeurMm * 0.03))
  if (y < 0) return null // cave : rien à dessiner à l'extérieur
  if (y < 0.1) {
    // sol (cour)
    const pts: THREE.Vector3[] = []
    let px = x - 1.4
    let pz = z
    for (let i = 0; i < 12; i++) {
      pts.push(new THREE.Vector3(px, Y_SOL + 0.005, pz))
      px += 0.25 + r() * 0.05
      pz += (r() - 0.5) * 0.35
    }
    return { normale: new THREE.Vector3(0, 1, 0), traces: [{ pts, largeur: largeur * 1.6, t0: 0 }] }
  }
  const nord = z < 0
  const zf = (nord ? -1 : 1) * (DEMI_P + 0.015)
  // Dans un angle : la fissure part vers l'intérieur de la façade ; ailleurs : presque verticale, entre deux baies.
  const coin = Math.abs(x) > DEMI_L - 0.5
  const xs = coin ? x - Math.sign(x) * 0.45 : x + 0.12
  const dir = new THREE.Vector3(coin ? -Math.sign(x) : 1, 0, 0)
  return {
    normale: new THREE.Vector3(0, 0, nord ? -1 : 1),
    traces: [escalier(r, new THREE.Vector3(xs, Math.max(0.36, y - 0.6), zf), dir, 1.2, largeur, coin ? 0.18 : 0.06, 0.2)],
  }
}

function Fissures({
  actif,
  sol,
  facade,
  boue: opaciteBoue,
  c6,
  mesures,
}: {
  actif: boolean
  /** Avancée des fissures du sol et des façades (0–1). */
  sol: number
  facade: number
  /** Opacité de la terre craquelée (0–1). */
  boue: number
  c6: boolean
  mesures: MesureFissure[]
}) {
  const p6 = useProgression(c6 ? 1 : 0)
  const niveau = useLissage(actif ? 1 : 0, 1.6)
  const pousseSol = useLissage(actif ? sol : 0, 1.4)
  const pousseFacade = useLissage(actif ? facade : 0, 1.4)
  const voile = useLissage(actif ? opaciteBoue : 0, 1.6)
  const geoSol = useMemo(() => ruban(fissuresSol(), new THREE.Vector3(0, 1, 0)), [])
  const geoFacades = useMemo(() => fissuresFacades().map((f) => ruban(f.traces, f.normale)), [])
  const cleMesures = mesures.map((m) => `${m.id}:${m.emplacement}:${m.largeurMm}`).join('|')
  const geoMesures = useMemo(
    () =>
      mesures
        .map((m, i) => fissureMesuree(m, 500 + i * 17))
        .filter((f): f is FacadeFissures => f !== null)
        .map((f) => ruban(f.traces, f.normale)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cleMesures],
  )
  const matSol = useMemo(() => {
    const m = materiauFissure('#3a2412', 0.95)
    m.side = THREE.DoubleSide
    return m
  }, [])
  const matFacade = useMemo(() => {
    const m = materiauFissure('#1c120b', 1)
    m.side = THREE.DoubleSide
    return m
  }, [])
  const matMesure = useMemo(() => {
    const m = materiauFissure('#24160c', 1)
    m.side = THREE.DoubleSide
    return m
  }, [])
  const boue = useMemo(() => textureBoue(), [])
  const matBoue = useRef<THREE.MeshStandardMaterial>(null)
  const groupe = useRef<THREE.Group>(null)

  useFrame(() => {
    const g = groupe.current
    if (!g) return
    const n = niveau.current
    g.visible = n > 0.005
    if (!g.visible) return
    const reduit = 1 - 0.72 * lisse(p6.current)
    matSol.uniforms.uCroissance.value = pousseSol.current * reduit
    matFacade.uniforms.uCroissance.value = pousseFacade.current * reduit
    matMesure.uniforms.uCroissance.value = n
    if (matBoue.current) matBoue.current.opacity = voile.current * (1 - 0.55 * lisse(p6.current))
  })

  return (
    <group ref={groupe} visible={false}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 1.2]} renderOrder={1}>
        <planeGeometry args={[46, 46]} />
        <meshStandardMaterial ref={matBoue} map={boue} transparent opacity={0} depthWrite={false} roughness={1} />
      </mesh>
      <mesh geometry={geoSol} material={matSol} renderOrder={2} frustumCulled={false} />
      {geoFacades.map((g, i) => (
        <mesh key={i} geometry={g} material={matFacade} renderOrder={2} frustumCulled={false} />
      ))}
      {geoMesures.map((g, i) => (
        <mesh key={`m${i}`} geometry={g} material={matMesure} renderOrder={2} frustumCulled={false} />
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Assemblage
// ---------------------------------------------------------------------------

export function Effets({
  scenario,
  indice,
  usure,
  mini,
  hautToit,
  isolationToit,
  croissanceFissures,
  mesures,
  c1,
  c2,
  c4,
  c6,
}: {
  scenario: Ambiance
  /** Avancée dans le temps : 0 en 2025, 1 en 2030, 2 en 2050 (valeurs intermédiaires possibles). */
  indice: number
  /** Rendu « état de l'immeuble » : niveaux d'usure (fissures du sol et des façades). */
  usure?: EtatImmeuble | null
  mini: boolean
  /** Hauteur du dessus du toit-terrasse (m). */
  hautToit: number
  /** Isolation du toit (0–100) : les fuites de chaleur n'apparaissent que sous 50. */
  isolationToit: number
  /** Avancée des fissures (0–1), issue du score de risque sécheresse. */
  croissanceFissures: number
  mesures: MesureFissure[]
  c1: boolean
  c2: boolean
  c4: boolean
  c6: boolean
}) {
  const facteur = mini ? 0.45 : 1
  const seche = scenario === 'secheresse'
  return (
    <>
      <OndesChaleur actif={scenario === 'canicule'} intensite={0.6 + 0.2 * indice} hautToit={hautToit} c2={c2} c4={c4} />
      <Neige actif={scenario === 'froid'} nombre={Math.round(1100 * facteur)} />
      <FuitesChaleur actif={scenario === 'froid' && isolationToit < 50} hautToit={hautToit} c1={c1} />
      {usure ? (
        <Fissures actif sol={usure.fissuresSol} facade={usure.fissuresFacade} boue={0.75 * usure.fissuresSol} c6={c6} mesures={mesures} />
      ) : (
        <Fissures actif={seche} sol={croissanceFissures} facade={croissanceFissures} boue={0.55 + 0.08 * indice} c6={c6} mesures={mesures} />
      )}
      <Pluie actif={scenario === 'orage'} nombre={Math.round(1200 * facteur)} densite={Math.min(1, 0.7 + 0.15 * indice)} />
    </>
  )
}
