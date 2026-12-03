/**
 * Une pièce de la vue éclatée : ses arêtes fusionnées par style (LineSegments2 + LineMaterial), ses faces très
 * transparentes (survol, clic pour isoler la couche) et les zones de turbulence qu'elle porte.
 * La position suit l'écartement animé ; couleurs et opacités glissent en douceur (useFrame, sans allocation).
 */
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { memo, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Color, type Group, type Vector3 } from 'three'
import type { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import type { IdCouche } from '../contrat'
import { lisser, maintenant, useEtatScene, valeurAnimation } from './etat'
import type { Piece, Trait } from './geometrie'
import { COULEURS, geometrieFaces, materiauFaces, materiauTrait, ORDRE } from './materiaux'

const MENTHE = new Color(COULEURS.menthe)
const ROSE = new Color(COULEURS.rose)

interface ObjetTrait {
  trait: Trait
  ligne: LineSegments2
  materiau: LineMaterial
}

function sansLancerDeRayon() {
  // Les traits ne sont pas cliquables : seules les faces et les taches le sont.
}

function construireObjets(piece: Piece) {
  const traits: ObjetTrait[] = piece.traits.map((trait) => {
    const g = new LineSegmentsGeometry()
    g.setPositions(trait.segments)
    const materiau = materiauTrait(COULEURS[trait.couleur], trait.largeur, trait.opacite, trait.pointille)
    const ligne = new LineSegments2(g, materiau)
    if (trait.pointille) ligne.computeLineDistances()
    ligne.renderOrder = ORDRE.traits
    ligne.raycast = sansLancerDeRayon
    return { trait, ligne, materiau }
  })
  const geoFaces = geometrieFaces(piece.faces)
  const matFaces = materiauFaces(piece.opaciteFaces)
  return { traits, geoFaces, matFaces }
}

export interface PropsPiece {
  piece: Piece
  /** 0 = structure saine, 1 = en faute (arêtes « accent » en rose). */
  faute: number
  onSurvol: (couche: IdCouche, point: Vector3) => void
  onSurvolFin: (couche: IdCouche) => void
  onClic: (couche: IdCouche) => void
  children?: ReactNode
}

function PieceVueBrute({ piece, faute, onSurvol, onSurvolFin, onClic, children }: PropsPiece) {
  const etat = useEtatScene()
  const groupe = useRef<Group>(null)
  const objets = useMemo(() => construireObjets(piece), [piece])
  const anime = useRef({ fondu: 1, surbrillance: 0, faute: faute, couleur: new Color(COULEURS.menthe) })
  const fauteCible = useRef(faute)
  fauteCible.current = faute

  useEffect(
    () => () => {
      for (const o of objets.traits) {
        o.ligne.geometry.dispose()
        o.materiau.dispose()
      }
      objets.geoFaces.dispose()
      objets.matFaces.dispose()
    },
    [objets],
  )

  useFrame((_, dt) => {
    const g = groupe.current
    if (!g) return
    const t = maintenant()
    const e = valeurAnimation(etat.eclatement, t)
    const w = valeurAnimation(etat.travaux, t)
    const dec = piece.decalage
    g.position.set(dec[0] * e, dec[1] * e, dec[2] * e)
    const a = anime.current
    const isolee = etat.isolee
    const cibleFondu = isolee === null || isolee === piece.couche ? 1 : 0.15
    a.fondu = lisser(a.fondu, cibleFondu, 7, dt)
    a.surbrillance = lisser(a.surbrillance, etat.survolee === piece.couche ? 1 : 0, 10, dt)
    a.faute = lisser(a.faute, fauteCible.current, 4, dt)
    a.couleur.copy(MENTHE).lerp(ROSE, a.faute)
    const pulsation = 0.7 + 0.3 * Math.sin(t * 4)
    const traits = objets.traits
    for (let i = 0; i < traits.length; i++) {
      const o = traits[i]
      let op = o.trait.opacite * a.fondu
      if (o.trait.mode === 'avant') op *= 1 - w
      else if (o.trait.mode === 'apres') op *= w
      if (o.trait.couleur === 'selection') op *= pulsation
      o.materiau.opacity = Math.min(1, op * (1 + 0.35 * a.surbrillance))
      o.ligne.visible = op > 0.003
      if (o.trait.couleur === 'accent') o.materiau.color.copy(a.couleur)
      o.materiau.linewidth = o.trait.largeur * (1 + 0.3 * a.surbrillance)
    }
    const renfort = isolee === piece.couche ? 1.8 : 1
    objets.matFaces.opacity = piece.opaciteFaces * a.fondu * renfort * (1 + 1.4 * a.surbrillance)
  })

  const survol = (ev: ThreeEvent<PointerEvent>) => {
    ev.stopPropagation()
    onSurvol(piece.couche, ev.point)
  }
  const clic = (ev: ThreeEvent<MouseEvent>) => {
    // Un glissé (rotation de la vue) n'est pas un clic ; une tache de turbulence touchée a la priorité.
    if (ev.delta > 6) return
    if (ev.intersections.some((i) => i.object.userData.zone)) return
    ev.stopPropagation()
    onClic(piece.couche)
  }

  return (
    <group ref={groupe}>
      {objets.traits.map((o, i) => (
        <primitive key={i} object={o.ligne} />
      ))}
      <mesh
        geometry={objets.geoFaces}
        material={objets.matFaces}
        renderOrder={ORDRE.faces}
        onPointerMove={survol}
        onPointerOut={() => onSurvolFin(piece.couche)}
        onClick={clic}
      />
      {children}
    </group>
  )
}

export const PieceVue = memo(PieceVueBrute)
