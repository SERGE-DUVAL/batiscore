/**
 * Caméra de la vue éclatée : orthographique en vraie vue isométrique (comme la référence) ou perspective libre,
 * rotation et zoom (OrbitControls). Le cadrage suit l'écartement : l'immeuble reste centré et entier quand il
 * s'ouvre, tout en gardant le zoom choisi par l'utilisateur (facteur relatif).
 */
import { OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { OrthographicCamera as CameraOrtho, PerspectiveCamera as CameraPersp, Vector3 } from 'three'
import { CAMERA, decalageCouche, hauteurImmeuble } from '../contrat'
import type { Immeuble } from '../../types'
import { maintenant, repartirAppels, useEtatScene, valeurAnimation } from './etat'
import { boiteScene, COTE_H, type Boite, type Piece } from './geometrie'

/** Direction de la caméra isométrique : azimut 45°, élévation 35,26° (vraie isométrie). */
const DIRECTION_ISO = new Vector3(1, 1, 1).normalize()
/** Perspective : un peu plus basse, depuis le sud-est (comme le jumeau réaliste). */
const DIRECTION_PERSP = new Vector3(0.95, 0.62, 1.1).normalize()

interface Controles {
  target: Vector3
  update: () => boolean
}

const _boite: Boite = [0, 0, 0, 0, 0, 0]
const _r = new Vector3()
const _u = new Vector3()
const _f = new Vector3()
const _c = new Vector3()
const _cible = new Vector3()
const _delta = new Vector3()
const _dir = new Vector3()

/** Largeur réservée au texte de la cote de hauteur (« H = 21 m »), à droite de la flèche. */
const TEXTE_COTE_H = { normal: 78, compact: 62 }

export function Cadrage({
  b,
  isometrique,
  pieces,
  rotationAuto,
  compact,
}: {
  b: Immeuble
  isometrique: boolean
  pieces: Piece[]
  rotationAuto: boolean
  compact: boolean
}) {
  const etat = useEtatScene()
  const camera = useThree((s) => s.camera)
  const controles = useThree((s) => s.controls) as unknown as Controles | null
  const memo = useRef({ facteur: 1, dernierZoom: 0, derniereDistance: 0 })
  // Cote de hauteur : du sol au-dessus du dernier niveau (qui monte avec l'écartement)
  const hauteurCote = hauteurImmeuble(b)
  const montee = decalageCouche(`niveau-${b.niveaux}`, b, 1)[1]

  // Nouvelle caméra : on la place dans sa direction par défaut et on repart du cadrage automatique.
  useLayoutEffect(() => {
    const dir = camera instanceof CameraOrtho ? DIRECTION_ISO : DIRECTION_PERSP
    const cible = controles?.target ?? new Vector3(0, 8, 0)
    camera.position.copy(cible).addScaledVector(dir, camera instanceof CameraOrtho ? 120 : 70)
    camera.lookAt(cible)
    camera.updateMatrixWorld()
    memo.current = { facteur: 1, dernierZoom: 0, derniereDistance: 0 }
  }, [camera, controles])

  useFrame((state) => {
    if (!controles) return
    const e = valeurAnimation(etat.eclatement, maintenant())
    boiteScene(pieces, e, _boite)
    // Place pour les cotes au-dessus du toit et à droite
    _boite[4] += 1.6
    camera.updateMatrixWorld()
    _r.setFromMatrixColumn(camera.matrixWorld, 0)
    _u.setFromMatrixColumn(camera.matrixWorld, 1)
    _f.setFromMatrixColumn(camera.matrixWorld, 2)
    let minR = Infinity
    let maxR = -Infinity
    let minU = Infinity
    let maxU = -Infinity
    let minF = Infinity
    let maxF = -Infinity
    for (let i = 0; i < 8; i++) {
      _c.set(i & 1 ? _boite[3] : _boite[0], i & 2 ? _boite[4] : _boite[1], i & 4 ? _boite[5] : _boite[2])
      const r = _c.dot(_r)
      const u = _c.dot(_u)
      const f = _c.dot(_f)
      minR = Math.min(minR, r)
      maxR = Math.max(maxR, r)
      minU = Math.min(minU, u)
      maxU = Math.max(maxU, u)
      minF = Math.min(minF, f)
      maxF = Math.max(maxF, f)
    }
    const largeur = Math.max(1, maxR - minR)
    const hauteur = Math.max(1, maxU - minU)
    const { width, height } = state.size
    // Bandeaux réservés : commandes de la page en haut (frise des années, avant/après), légende en bas
    const reserveHaut = compact ? 52 : 68
    const reserveBas = compact ? 60 : 40
    const hauteurUtile = Math.max(80, height - reserveHaut - reserveBas)
    const margeX = compact ? 0.84 : 0.66
    const margeY = 0.92
    const m = memo.current
    // Mètres par pixel à la distance de la cible : sert à descendre l'immeuble sous le bandeau du haut
    let metresParPixel = 0
    let distance = 0
    if (camera instanceof CameraOrtho) {
      const ajuste = Math.min((width * margeX) / largeur, (hauteurUtile * margeY) / hauteur)
      if (m.dernierZoom > 0 && Math.abs(camera.zoom - m.dernierZoom) > 1e-6) {
        m.facteur = Math.min(4, Math.max(0.5, m.facteur * (camera.zoom / m.dernierZoom)))
      }
      camera.zoom = ajuste * m.facteur
      camera.updateProjectionMatrix()
      m.dernierZoom = camera.zoom
      metresParPixel = 1 / camera.zoom
    } else if (camera instanceof CameraPersp) {
      const vfov = (camera.fov * Math.PI) / 180
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect)
      const fracY = (hauteurUtile * margeY) / height
      const ajuste = Math.max(hauteur / 2 / fracY / Math.tan(vfov / 2), largeur / 2 / margeX / Math.tan(hfov / 2)) + (maxF - minF) / 2
      const actuelle = camera.position.distanceTo(controles.target)
      if (m.derniereDistance > 0 && Math.abs(actuelle - m.derniereDistance) > 1e-4) {
        m.facteur = Math.min(4, Math.max(0.5, m.facteur * (m.derniereDistance / actuelle)))
      }
      distance = ajuste / m.facteur
      metresParPixel = (2 * distance * Math.tan(vfov / 2)) / height
    }
    // La cible suit le centre de l'immeuble (caméra et cible bougent ensemble : l'angle de vue ne change pas),
    // décalée pour que l'immeuble se centre dans la zone utile, entre les deux bandeaux
    _cible
      .set(0, 0, 0)
      .addScaledVector(_r, (minR + maxR) / 2)
      .addScaledVector(_u, (minU + maxU) / 2 + ((reserveHaut - reserveBas) / 2) * metresParPixel)
      .addScaledVector(_f, (minF + maxF) / 2)
    _delta.copy(_cible).sub(controles.target)
    controles.target.add(_delta)
    camera.position.add(_delta)
    if (camera instanceof CameraPersp) {
      _dir.copy(camera.position).sub(controles.target).normalize()
      camera.position.copy(controles.target).addScaledVector(_dir, distance)
      m.derniereDistance = distance
    }
    camera.updateMatrixWorld()

    // Boîte de l'immeuble à l'écran (hors bloc de sol) : les lignes d'appel s'alignent juste au-delà
    let gauche = Infinity
    let droite = -Infinity
    let haut = Infinity
    let bas = -Infinity
    for (let k = 0; k < pieces.length; k++) {
      const p = pieces[k]
      if (p.cle === 'sol') continue
      const bx = p.boite
      const ox = p.decalage[0] * e
      const oy = p.decalage[1] * e
      const oz = p.decalage[2] * e
      for (let i = 0; i < 8; i++) {
        _c.set((i & 1 ? bx[3] : bx[0]) + ox, (i & 2 ? bx[4] : bx[1]) + oy, (i & 4 ? bx[5] : bx[2]) + oz).project(camera)
        const sx = ((_c.x + 1) / 2) * width
        const sy = ((1 - _c.y) / 2) * height
        if (sx < gauche) gauche = sx
        if (sx > droite) droite = sx
        if (sy < haut) haut = sy
        if (sy > bas) bas = sy
      }
    }
    // Cote de hauteur (flèche + texte) : obstacle pour les étiquettes de droite
    let droiteCotes = -Infinity
    const hautCote = hauteurCote + montee * e
    for (let i = 0; i < 2; i++) {
      _c.set(COTE_H.x, i ? hautCote : 0, COTE_H.z).project(camera)
      droiteCotes = Math.max(droiteCotes, ((_c.x + 1) / 2) * width)
    }
    const ecran = etat.ecran
    ecran.gauche = gauche
    ecran.droite = droite
    ecran.haut = haut
    ecran.bas = bas
    ecran.droiteCotes = droiteCotes + (compact ? TEXTE_COTE_H.compact : TEXTE_COTE_H.normal)
    ecran.largeur = width
    ecran.hauteur = height
    ecran.pret = true
    // Étiquettes des zones : pas de chevauchement, et jamais sous la légende du bas
    repartirAppels(etat.appels, reserveHaut + 6, height - reserveBas - 4, compact ? 5 : 8)
  })

  return (
    <>
      {isometrique ? (
        <OrthographicCamera makeDefault near={0.1} far={1000} position={[60, 70, 60]} zoom={10} />
      ) : (
        <PerspectiveCamera makeDefault fov={CAMERA.fov} near={0.5} far={2000} position={CAMERA.position} />
      )}
      <OrbitControls
        key={isometrique ? 'iso' : 'perspective'}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.7}
        zoomSpeed={0.8}
        autoRotate={rotationAuto}
        autoRotateSpeed={0.6}
        minPolarAngle={0.12}
        maxPolarAngle={Math.PI * 0.49}
      />
    </>
  )
}
