/**
 * Jumeau numérique 3D RÉALISTE de l'immeuble (cahier § 6.1 à 6.5).
 *
 * L'immeuble est construit en code à partir des vrais lots : un bloc cliquable par logement (RDC + N étages,
 * 3 colonnes), coloré selon le scénario (même échelle que la légende, transition de 1 s), fenêtres au sud et
 * au nord, porte d'entrée, toit-terrasse avec acrotère, colonne d'eau sur le pignon, cour et rue.
 * Ciel, lumière et effets changent avec le scénario et s'intensifient avec l'année ; le mode « Après travaux »
 * fait apparaître les solutions du plan en 1 s.
 *
 * Trois rendus (prop `rendu` du contrat) : « scenario » (effets climatiques et points de faille, par défaut),
 * « normal » (l'immeuble propre, tel qu'on le voit dans la rue) et « etat » (ses vraies couleurs avec l'usure
 * de l'année d'après etatImmeuble() : couches de src/three/usure, posées sur l'immeuble). Avec `anneeContinue`,
 * couleurs et effets suivent une année civile continue entre 2025 et 2050.
 *
 * Les repères (pastilles, étiquettes) sont du HTML posé sur le canvas et placé à chaque image par projection.
 * Ce fichier n'est chargé que via src/three/Lazy3D.tsx.
 */
import { OrbitControls, useCursor } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { LocateFixed, MousePointerClick } from 'lucide-react'
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react'
import * as THREE from 'three'
import { SCENARIOS } from './data'
import type { BatimentBdnb } from './donnees/types'
import { risques } from './engine'
import {
  AMBIANCES,
  CAMERA,
  anneeProche,
  encadrerAnnee,
  etatImmeuble,
  faillesScenario,
  hauteurImmeuble,
  positionLot,
  valeurLot,
  valeurLotAnnee,
  type EtatImmeuble,
  type PropsScene3D,
  type ValeurLot,
} from './three/contrat'
import { AMBIANCE_NEUTRE, Atmosphere } from './three/realiste/Ciel'
import { Effets } from './three/realiste/Effets'
import { BriseSoleil, ColonneEau, Descente, EP_BANDEAU, Fenetres, Logements, Structure, Toiture } from './three/realiste/Immeuble'
import { filtrerAvertissementsThree, lisse, type Ambiance } from './three/realiste/outils'
import { CalqueReperes, Projection, creerRegistre, type Registre } from './three/realiste/Reperes'
import { Sol, ancreEmprise } from './three/realiste/Sol'
import { CouchesUsure } from './three/usure/Usure'
import type { Immeuble, Lot, MesureFissure, SolutionId } from './types'
import { cx } from './ui'

filtrerAvertissementsThree()

type Controles = ComponentRef<typeof OrbitControls>

/** Avancée dans le temps pour l'intensité des effets : 0 en 2025, 1 en 2030, 2 en 2050 (continue entre les deux). */
function indiceAnnee(anneeCivile: number): number {
  const { avant, t } = encadrerAnnee(anneeCivile)
  return avant === 2025 ? t : 1 + t
}

/**
 * Couleurs de façade des rendus « normal » et « état » : enduit crème, socle plus soutenu au rez-de-chaussée.
 * En rendu « état », l'enduit se ternit un peu avec les salissures (les coulures sont dessinées par les couches d'usure).
 */
const PEINTURE = { etage: new THREE.Color('#f6efe3'), rdc: new THREE.Color('#e4d9c7'), sale: new THREE.Color('#b3a998') }

function couleurFacade(lot: Lot, salissures: number): string {
  const c = (lot.etage === 0 ? PEINTURE.rdc : PEINTURE.etage).clone()
  if (salissures > 0) c.lerp(PEINTURE.sale, 0.22 * salissures)
  return `#${c.getHexString()}`
}

// ---------------------------------------------------------------------------
// Caméra : cadrage automatique (taille du canvas, logement mis en avant) et retour animé
// ---------------------------------------------------------------------------

interface Pose {
  position: THREE.Vector3
  cible: THREE.Vector3
}

/**
 * Cadre un ensemble de points : on cherche (par dichotomie) la distance la plus courte où tous les points
 * projetés tiennent dans le canvas avec ses marges, puis on recentre la cible sur leur projection.
 */
function cadrer(points: THREE.Vector3[], dir: THREE.Vector3, aspect: number, marges: { haut: number; bas: number; cote: number }): Pose {
  const cam = new THREE.PerspectiveCamera(CAMERA.fov, aspect, 0.5, 1000)
  const p = new THREE.Vector3()
  const cible = new THREE.Vector3()
  for (const q of points) cible.add(q)
  cible.divideScalar(Math.max(1, points.length))
  const placer = (d: number) => {
    cam.position.copy(cible).addScaledVector(dir, d)
    cam.lookAt(cible)
    cam.updateMatrixWorld()
  }
  const bornes = () => {
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    for (const q of points) {
      p.copy(q).project(cam)
      x0 = Math.min(x0, p.x)
      x1 = Math.max(x1, p.x)
      y0 = Math.min(y0, p.y)
      y1 = Math.max(y1, p.y)
    }
    return { x0, x1, y0, y1 }
  }
  const tient = (d: number) => {
    placer(d)
    const b = bornes()
    return b.x0 >= -1 + marges.cote && b.x1 <= 1 - marges.cote && b.y0 >= -1 + marges.bas && b.y1 <= 1 - marges.haut
  }
  const t = Math.tan(THREE.MathUtils.degToRad(CAMERA.fov) / 2)
  const droite = new THREE.Vector3()
  const haut = new THREE.Vector3()
  let d = 40
  for (let iter = 0; iter < 3; iter++) {
    let lo = 8
    let hi = 140
    for (let k = 0; k < 22; k++) {
      const m = (lo + hi) / 2
      if (tient(m)) hi = m
      else lo = m
    }
    d = hi
    // Recentrage : on déplace la cible du décalage de la projection (dans le plan de l'écran).
    placer(d)
    const b = bornes()
    const cx = (b.x0 + b.x1) / 2
    const cy = (b.y0 + b.y1) / 2 - (marges.bas - marges.haut) / 2
    droite.setFromMatrixColumn(cam.matrixWorld, 0)
    haut.setFromMatrixColumn(cam.matrixWorld, 1)
    cible.addScaledVector(droite, cx * d * t * aspect).addScaledVector(haut, cy * d * t)
  }
  d = THREE.MathUtils.clamp(d, CAMERA.distanceMin + 2, CAMERA.distanceMax - 2)
  return { cible: cible.clone(), position: cible.clone().addScaledVector(dir, d) }
}

function boite(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.Vector3[] {
  const res: THREE.Vector3[] = []
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) res.push(new THREE.Vector3(x, y, z))
  return res
}

function cadrage(H: number, lots: Lot[], focus: string | null, mini: boolean, aspect: number): Pose {
  // Direction de la caméra du contrat (≈ 14° au-dessus de l'horizon : on voit le ciel et le toit).
  const dir = new THREE.Vector3(...CAMERA.position).sub(new THREE.Vector3(...CAMERA.cible)).normalize()
  const a = Math.max(0.3, aspect)
  const lot = focus ? lots.find((l) => l.id === focus) : undefined
  if (lot) {
    const [x, y] = positionLot(lot)
    // Cadre centré sur la façade sud du logement (sa face visible), avec un peu de contexte autour.
    const points = boite(x - 6, x + 6, y - 4.5, y + 4.5, 4.4, 4.6)
    return cadrer(points, dir, a, mini ? { haut: 0.08, bas: 0.08, cote: 0.06 } : { haut: 0.22, bas: 0.2, cote: 0.08 })
  }
  // L'immeuble (avec l'édicule du toit et la colonne d'eau) et le début de la cour (points de faille au sol).
  const points = boite(-6.4, 6.8, 0, H + 2.6, -4.8, 5.4)
  if (!mini) points.push(new THREE.Vector3(-4, 0, 11), new THREE.Vector3(4, 0, 11))
  return cadrer(points, dir, a, mini ? { haut: 0.06, bas: 0.06, cote: 0.08 } : { haut: 0.2, bas: 0.16, cote: 0.1 })
}

function CameraRig({
  H,
  lots,
  focus,
  mini,
  recentrage,
  controles,
  interagi,
}: {
  H: number
  lots: Lot[]
  focus: string | null
  mini: boolean
  recentrage: number
  controles: RefObject<Controles | null>
  interagi: RefObject<boolean>
}) {
  const camera = useThree((s) => s.camera)
  const largeur = useThree((s) => s.size.width)
  const hauteur = useThree((s) => s.size.height)
  const aspect = Math.round((largeur / Math.max(1, hauteur)) * 5) / 5
  const pose = useMemo(() => cadrage(H, lots, focus, mini, aspect), [H, lots, focus, mini, aspect])
  const anim = useRef({ t: -1, de: new THREE.Vector3(), vers: new THREE.Vector3(), cDe: new THREE.Vector3(), cVers: new THREE.Vector3() })
  const etat = useRef({ premier: true, cibleAppliquee: false, focus: null as string | null, recentrage: 0 })
  const poseCourante = useRef(pose)
  poseCourante.current = pose

  useLayoutEffect(() => {
    const c = controles.current
    const e = etat.current
    if (e.premier) {
      camera.position.copy(pose.position)
      camera.lookAt(pose.cible)
      if (c) {
        c.target.copy(pose.cible)
        c.update()
        e.cibleAppliquee = true
      }
      e.premier = false
      e.focus = focus
      e.recentrage = recentrage
      return
    }
    const demande = e.focus !== focus || e.recentrage !== recentrage
    e.focus = focus
    e.recentrage = recentrage
    // Simple changement de taille du canvas : on ne touche pas à une vue que l'utilisateur a réglée.
    if (!demande && interagi.current) return
    if (demande) interagi.current = false
    const a = anim.current
    a.de.copy(camera.position)
    a.vers.copy(pose.position)
    a.cDe.copy(c ? c.target : pose.cible)
    a.cVers.copy(pose.cible)
    a.t = 0
  }, [pose, focus, recentrage, camera, controles, interagi])

  // Avant la mise à jour des contrôles (priorité −1) : aucune allocation.
  useFrame((_, dt) => {
    const a = anim.current
    const c = controles.current
    if (!c) return
    if (!etat.current.cibleAppliquee) {
      c.target.copy(poseCourante.current.cible)
      etat.current.cibleAppliquee = true
    }
    if (a.t < 0) return
    a.t = Math.min(1, a.t + Math.min(dt, 0.1) / 1.1)
    const k = lisse(a.t)
    camera.position.lerpVectors(a.de, a.vers, k)
    c.target.lerpVectors(a.cDe, a.cVers, k)
    if (a.t >= 1) a.t = -1
  }, -2)

  return null
}

// ---------------------------------------------------------------------------
// Scène
// ---------------------------------------------------------------------------

interface PropsScene {
  b: Immeuble
  lots: Lot[]
  ambiance: Ambiance
  indice: number
  travauxVisibles: SolutionId[]
  couleurs: Map<string, string>
  mesures: MesureFissure[]
  croissance: number
  /** Niveaux d'usure (rendu « etat »), null sinon. */
  usure: EtatImmeuble | null
  /** Couches d'usure montées (un rendu sans climat a été demandé) et visibles (rendu « etat »). */
  couchesUsure: boolean
  usureVisible: boolean
  batimentReel?: BatimentBdnb | null
  rotationAuto: boolean
  lotSelectionne: string | null
  survol: string | null
  lotsInteractifs: boolean
  mini: boolean
  focus: string | null
  recentrage: number
  registre: Registre | null
  onEntrer: (id: string) => void
  onSortir: (id: string) => void
  onSelectLot?: (id: string | null) => void
  onClicImmeuble?: () => void
  onInteraction: () => void
}

function Scene({
  b,
  lots,
  ambiance,
  indice,
  travauxVisibles,
  couleurs,
  mesures,
  croissance,
  usure,
  couchesUsure,
  usureVisible,
  batimentReel,
  rotationAuto,
  lotSelectionne,
  survol,
  lotsInteractifs,
  mini,
  focus,
  recentrage,
  registre,
  onEntrer,
  onSortir,
  onSelectLot,
  onClicImmeuble,
  onInteraction,
}: PropsScene) {
  const H = hauteurImmeuble(b)
  const fait = (id: SolutionId) => travauxVisibles.includes(id)
  const centre = useMemo<[number, number, number]>(() => [0, H * 0.45, 0], [H])

  const [survolImmeuble, setSurvolImmeuble] = useState(false)
  useCursor(!!survol || (survolImmeuble && !!onClicImmeuble))
  const cliquer = useCallback((id: string) => onSelectLot?.(id), [onSelectLot])
  const groupeLots = useRef<THREE.Group>(null)

  // Clic sur l'immeuble (hors logement cliquable) : prop onClicImmeuble du contrat.
  const evenementsImmeuble = onClicImmeuble
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          if (e.delta > 8) return
          onClicImmeuble()
        },
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          setSurvolImmeuble(true)
        },
        onPointerOut: () => setSurvolImmeuble(false),
      }
    : {}

  const controles = useRef<Controles>(null)
  const interagi = useRef(false)
  const debut = useCallback(() => {
    interagi.current = true
    onInteraction()
  }, [onInteraction])
  // La cible reste au-dessus du sol et près de l'immeuble (on ne se perd pas en déplaçant la vue).
  const borner = useCallback(() => {
    const c = controles.current
    if (!c) return
    const t = c.target
    const x = THREE.MathUtils.clamp(t.x, -30, 30)
    const y = THREE.MathUtils.clamp(t.y, 0.5, H + 6)
    const z = THREE.MathUtils.clamp(t.z, -30, 30)
    if (x !== t.x || y !== t.y || z !== t.z) t.set(x, y, z)
  }, [H])

  return (
    <>
      <Atmosphere ambiance={ambiance} indice={indice} mini={mini} cible={centre} tailleOmbres={mini ? 1024 : 2048} />
      <Sol scenario={ambiance} mini={mini} cible={centre} c4={fait('c4')} c6={fait('c6')} batimentReel={batimentReel} />

      <group {...evenementsImmeuble}>
        <Structure niveaux={b.niveaux} />
        <Logements
          lots={lots}
          couleurs={couleurs}
          survol={lotsInteractifs ? survol : null}
          selection={mini ? null : lotSelectionne}
          focus={focus}
          interactif={lotsInteractifs}
          groupeRef={groupeLots}
          onEntrer={onEntrer}
          onSortir={onSortir}
          onCliquer={cliquer}
        />
        <Fenetres lots={lots} scenario={ambiance} />
        <Toiture
          b={b}
          scenario={ambiance}
          indice={indice}
          c1={fait('c1')}
          c2={fait('c2')}
          correctionEtancheite={fait('c1') || fait('c2')}
        />
        <ColonneEau b={b} scenario={ambiance} c5={fait('c5')} />
        <BriseSoleil lots={lots} niveaux={b.niveaux} c3={fait('c3')} />
        <Descente b={b} scenario={ambiance} c6={fait('c6')} indice={indice} />
        {/* Usure de l'année (fissures, peinture écaillée, humidité, coulures, toit, colonne, sol) : sans lancer de rayon. */}
        {couchesUsure && <CouchesUsure immeuble={b} lots={lots} etat={usure} visible={usureVisible} c1={fait('c1')} />}
      </group>

      <Effets
        scenario={ambiance}
        indice={indice}
        mini={mini}
        hautToit={H + EP_BANDEAU / 2 + 0.08}
        isolationToit={b.toit.isolation}
        croissanceFissures={croissance}
        mesures={mesures}
        c1={fait('c1')}
        c2={fait('c2')}
        c4={fait('c4')}
        c6={fait('c6')}
      />

      {registre && <Projection registre={registre} />}

      <OrbitControls
        ref={controles}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={CAMERA.distanceMin}
        maxDistance={CAMERA.distanceMax}
        maxPolarAngle={Math.PI / 2 - 0.06}
        minPolarAngle={0.12}
        autoRotate={mini || rotationAuto}
        autoRotateSpeed={mini ? 0.45 : 0.6}
        enablePan={!mini}
        enableZoom={!mini}
        rotateSpeed={0.7}
        zoomSpeed={0.8}
        onStart={debut}
        onChange={borner}
      />
      <CameraRig H={H} lots={lots} focus={focus} mini={mini} recentrage={recentrage} controles={controles} interagi={interagi} />
    </>
  )
}

// ---------------------------------------------------------------------------
// Composant exporté
// ---------------------------------------------------------------------------

export default function Building3D(props: PropsScene3D) {
  const {
    immeuble: b,
    lots,
    scenario,
    annee,
    apresTravaux,
    travaux,
    affinage,
    afficherValeurs,
    rotationAuto,
    lotSelectionne,
    onSelectLot,
    onOuvrirFiche,
    onClicImmeuble,
    mesuresFissures,
    batimentReel,
    className,
    onCanvas,
  } = props
  const mini = props.mini ?? false
  const rendu = props.rendu ?? 'scenario'
  const climat = rendu === 'scenario'
  const anneeCivile = props.anneeContinue !== undefined && Number.isFinite(props.anneeContinue) ? props.anneeContinue : undefined
  const anneeRepere = anneeCivile !== undefined ? anneeProche(anneeCivile) : annee
  const indice = anneeCivile !== undefined ? indiceAnnee(anneeCivile) : annee === 2025 ? 0 : annee === 2030 ? 1 : 2
  const ambiance: Ambiance = climat ? scenario : 'neutre'
  const focus = props.focusLot ?? null
  const travauxVisibles = useMemo(() => (apresTravaux ? travaux : []), [apresTravaux, travaux])

  const valeurs = useMemo(() => {
    const tv = apresTravaux ? travaux : undefined
    const m = new Map<string, ValeurLot>()
    for (const l of lots) m.set(l.id, anneeCivile !== undefined ? valeurLotAnnee(b, l, scenario, anneeCivile, tv) : valeurLot(b, l, scenario, annee, tv))
    return m
  }, [b, lots, scenario, annee, anneeCivile, apresTravaux, travaux])
  const usure = useMemo(
    () => (rendu === 'etat' ? etatImmeuble(b, anneeCivile ?? annee, travaux, apresTravaux) : null),
    [rendu, b, anneeCivile, annee, travaux, apresTravaux],
  )
  // Couches d'usure : montées dès qu'un rendu sans climat est demandé (leurs textures se préparent pendant un temps
  // mort, pour que « Voir l'état » soit immédiat), jamais sur une page qui n'affiche que les scénarios.
  const [couchesUsure, setCouchesUsure] = useState(!mini && !climat)
  if (!mini && !climat && !couchesUsure) setCouchesUsure(true)
  const couleurs = useMemo(() => {
    if (climat) return new Map([...valeurs].map(([id, v]) => [id, v.couleur]))
    return new Map(lots.map((l) => [l.id, couleurFacade(l, usure?.salissures ?? 0)]))
  }, [climat, valeurs, lots, usure])
  const mesures = useMemo(() => mesuresFissures ?? [], [mesuresFissures])
  const failles = useMemo(
    () => (mini || !climat ? [] : faillesScenario(b, lots, scenario, anneeRepere, travaux, apresTravaux, mesures)),
    [mini, climat, b, lots, scenario, anneeRepere, travaux, apresTravaux, mesures],
  )
  const croissance = useMemo(() => {
    let r: number
    if (anneeCivile !== undefined) {
      const { avant, apres, t } = encadrerAnnee(anneeCivile)
      r = risques(b, avant, undefined, affinage).secheresse * (1 - t) + risques(b, apres, undefined, affinage).secheresse * t
    } else {
      r = risques(b, annee, undefined, affinage).secheresse
    }
    return Math.max(0.15, Math.min(1, (r - 30) / 60))
  }, [b, annee, anneeCivile, affinage])

  // Survol des logements : partagé entre la scène (surbrillance, curseur) et le calque des étiquettes.
  const lotsInteractifs = !mini && !!onSelectLot && !(rendu === 'normal' && onClicImmeuble)
  const [survol, setSurvol] = useState<string | null>(null)
  const [aide, setAide] = useState(true)
  const interaction = useCallback(() => setAide(false), [])
  const entrer = useCallback((id: string) => {
    setSurvol(id)
    setAide(false)
  }, [])
  const sortir = useCallback((id: string) => setSurvol((s) => (s === id ? null : s)), [])
  const survolActif = lotsInteractifs ? survol : null

  const registre = useMemo(() => (mini ? null : creerRegistre()), [mini])
  const emprise = useMemo(() => (mini ? null : ancreEmprise(batimentReel)), [mini, batimentReel])
  const [recentrage, setRecentrage] = useState(0)
  const appui = useRef<{ x: number; y: number } | null>(null)

  const amb = climat ? AMBIANCES[scenario] : AMBIANCE_NEUTRE
  const nom = SCENARIOS.find((s) => s.id === scenario)?.nom ?? scenario
  const anneeTexte = anneeCivile !== undefined ? Math.round(anneeCivile) : annee
  const description =
    rendu === 'normal'
      ? 'Jumeau numérique 3D de l’immeuble, tel qu’on le voit dans la rue.'
      : rendu === 'etat'
        ? `Jumeau numérique 3D de l’immeuble : son état en ${anneeTexte}${apresTravaux ? ', après travaux' : ''}.`
        : `Jumeau numérique 3D de l’immeuble : ${nom}, ${anneeTexte}${apresTravaux ? ', après travaux' : ''}.`
  const consigne = mini
    ? ''
    : ` Faites glisser pour tourner, molette ou pincement pour zoomer${lotsInteractifs ? ', cliquez un logement pour voir ses chiffres' : ''}${
        onClicImmeuble ? ', cliquez l’immeuble pour la vue technique' : ''
      }.`
  const texteAide = lotsInteractifs ? 'Glissez pour tourner · cliquez un logement' : onClicImmeuble ? 'Glissez pour tourner · cliquez l’immeuble' : 'Glissez pour tourner'

  return (
    <div
      className={cx('relative isolate overflow-hidden rounded-3xl', className ?? 'h-[60vh] md:h-[70vh]')}
      style={{ background: `linear-gradient(180deg, ${amb.cielHaut} 0%, ${amb.cielBas} 100%)` }}
      role="group"
      aria-roledescription="vue 3D"
      aria-label={description + consigne}
      onPointerDown={(e) => {
        appui.current = { x: e.clientX, y: e.clientY }
      }}
    >
      <Canvas
        shadows="percentage"
        dpr={mini ? [1, 1.5] : [1, 2]}
        camera={{ fov: CAMERA.fov, near: 0.5, far: 1200, position: CAMERA.position }}
        gl={{ preserveDrawingBuffer: true, antialias: true, toneMapping: THREE.NeutralToneMapping }}
        onCreated={({ gl }) => onCanvas?.(gl.domElement)}
        onPointerMissed={(e) => {
          if (mini || e.type !== 'click') return
          // Un glisser (rotation de la vue) qui se termine dans le vide ne désélectionne pas le logement.
          const a = appui.current
          if (a && Math.hypot(e.clientX - a.x, e.clientY - a.y) > 6) return
          onSelectLot?.(null)
        }}
      >
        <Scene
          b={b}
          lots={lots}
          ambiance={ambiance}
          indice={indice}
          travauxVisibles={travauxVisibles}
          couleurs={couleurs}
          mesures={mesures}
          croissance={croissance}
          usure={usure}
          couchesUsure={couchesUsure}
          usureVisible={rendu === 'etat'}
          batimentReel={batimentReel}
          rotationAuto={rotationAuto}
          lotSelectionne={lotSelectionne}
          survol={survolActif}
          lotsInteractifs={lotsInteractifs}
          mini={mini}
          focus={focus}
          recentrage={recentrage}
          registre={registre}
          onEntrer={entrer}
          onSortir={sortir}
          onSelectLot={onSelectLot}
          onClicImmeuble={onClicImmeuble}
          onInteraction={interaction}
        />
      </Canvas>

      {registre && (
        <CalqueReperes
          registre={registre}
          failles={failles}
          onOuvrir={onOuvrirFiche}
          lots={lots}
          valeurs={valeurs}
          scenario={scenario}
          toutes={afficherValeurs && climat}
          survol={survolActif}
          selection={lotSelectionne}
          emprise={emprise}
          sansValeurs={!climat}
        />
      )}

      {!mini && (
        <div className="pointer-events-none absolute bottom-3 right-3 z-[45] flex items-center gap-2">
          {aide && (
            <span className="hidden animate-apparition items-center gap-1.5 rounded-full bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur sm:inline-flex">
              <MousePointerClick size={14} aria-hidden />
              {texteAide}
            </span>
          )}
          <button
            type="button"
            onClick={() => setRecentrage((n) => n + 1)}
            className="pointer-events-auto grid h-9 w-9 place-items-center rounded-full bg-white/90 text-slate-700 shadow-lg ring-1 ring-black/10 backdrop-blur transition hover:bg-white hover:text-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            aria-label="Recentrer la vue"
            title="Recentrer la vue"
          >
            <LocateFixed size={18} aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
