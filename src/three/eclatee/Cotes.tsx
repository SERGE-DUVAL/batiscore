/**
 * Cotes du plan technique (cahier § 6.6) : flèches à deux pointes et textes en <Html> « H = 21 m »,
 * « Largeur 12 m », « Toit 420 m² ». Les cotes du toit suivent le toit soulevé ; la cote de hauteur, à l'angle
 * nord-est, s'allonge avec les niveaux écartés. Les dimensions du bâtiment réel (BDNB) sont dans le cartouche.
 */
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type Ref } from 'react'
import type { Group, InterleavedBufferAttribute } from 'three'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import type { Immeuble } from '../../types'
import { cotesImmeuble, decalageCouche } from '../contrat'
import { lisser, maintenant, useEtatScene, useHtmlPret, valeurAnimation } from './etat'
import { COTE_H, Crayon, DIM, niveauxToit } from './geometrie'
import { COULEURS, materiauTrait, ORDRE } from './materiaux'

/** Écart entre l'arête du toit et sa cote (m). */
const ECART = 1.5

/** Écrit un segment (dans le plan z) dans un tampon ; renvoie l'indice suivant. */
function ecrireSeg(s: Float32Array, i: number, x0: number, y0: number, x1: number, y1: number, z: number): number {
  s[i] = x0
  s[i + 1] = y0
  s[i + 2] = z
  s[i + 3] = x1
  s[i + 4] = y1
  s[i + 5] = z
  return i + 6
}

type Ancrage = 'droite' | 'dessus' | 'dessus-droite'

const TRANSFORMS: Record<Ancrage, string> = {
  droite: 'translate(10px, -50%)',
  dessus: 'translate(-50%, calc(-100% - 6px))',
  'dessus-droite': 'translate(6px, calc(-100% - 4px))',
}

function Etiquette({ texte, ancrage, compact, ref }: { texte: string; ancrage: Ancrage; compact: boolean; ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} style={{ position: 'absolute', left: 0, top: 0, transform: TRANSFORMS[ancrage], pointerEvents: 'none', transition: 'opacity 300ms' }}>
      <div
        className={`whitespace-nowrap rounded-md bg-[#0E1B2D]/55 px-1.5 py-0.5 font-display font-semibold tracking-wide text-[#e8fbf6] ${
          compact ? 'text-[10.5px]' : 'text-[12px]'
        }`}
      >
        {texte}
      </div>
    </div>
  )
}

export function Cotes({ b, compact }: { b: Immeuble; compact: boolean }) {
  const etat = useEtatScene()
  const htmlPret = useHtmlPret()
  const c = cotesImmeuble(b)
  const t = niveauxToit(b)
  const L = DIM.L
  const P = DIM.P
  const dyToit = decalageCouche('revetement', b, 1)[1]
  const dyHaut = decalageCouche(`niveau-${b.niveaux}`, b, 1)[1]
  const yToit = t.acrotereHaut + 0.05

  // Cote du toit (largeur, le long de l'arête nord) : géométrie fixe, dans un groupe qui suit le revêtement soulevé
  const toit = useMemo(() => {
    const cr = new Crayon({ couleur: 'blanc', mode: 'toujours', largeur: 1, opacite: 1, pointille: false })
    const zL = -P - ECART
    cr.fleche([-L, yToit, zL], [L, yToit, zL], [0, 0, -1])
    cr.seg(-L, yToit, -P - 0.15, -L, yToit, zL - 0.35)
    cr.seg(L, yToit, -P - 0.15, L, yToit, zL - 0.35)
    const g = new LineSegmentsGeometry()
    g.setPositions(new Float32Array(cr.s))
    const m = materiauTrait(COULEURS.cote, 1, 0.75)
    const l = new LineSegments2(g, m)
    l.renderOrder = ORDRE.pointilles
    l.raycast = () => undefined
    return { g, m, l }
  }, [L, P, yToit])

  // Cote de hauteur : recalculée quand les niveaux s'écartent
  const hauteur = useMemo(() => {
    const tampon = new Float32Array(16 * 6)
    const g = new LineSegmentsGeometry()
    g.setPositions(tampon)
    const m = materiauTrait(COULEURS.cote, 1, 0.75)
    const l = new LineSegments2(g, m)
    l.frustumCulled = false
    l.renderOrder = ORDRE.pointilles
    l.raycast = () => undefined
    return { tampon, g, m, l }
  }, [])

  useEffect(
    () => () => {
      toit.g.dispose()
      toit.m.dispose()
    },
    [toit],
  )
  useEffect(
    () => () => {
      hauteur.g.dispose()
      hauteur.m.dispose()
    },
    [hauteur],
  )

  const groupeToit = useRef<Group>(null)
  const ancreH = useRef<Group>(null)
  const memo = useRef({ haut: -1, fondu: 1, opacite: 1 })
  const textes = useRef<Array<HTMLDivElement | null>>([null, null, null])
  const attacher = (i: number) => (el: HTMLDivElement | null) => {
    textes.current[i] = el
    if (el) el.style.opacity = String(memo.current.opacite)
  }

  useFrame((_, dt) => {
    const e = valeurAnimation(etat.eclatement, maintenant())
    const m = memo.current
    m.fondu = lisser(m.fondu, etat.isolee ? 0.35 : 1, 7, dt)
    toit.m.opacity = 0.78 * m.fondu
    hauteur.m.opacity = 0.78 * m.fondu
    // Textes des cotes estompés, eux aussi, quand une couche est isolée
    const opacite = etat.isolee ? 0.35 : 1
    if (opacite !== m.opacite) {
      m.opacite = opacite
      for (const el of textes.current) if (el) el.style.opacity = String(opacite)
    }
    if (groupeToit.current) groupeToit.current.position.set(0, dyToit * e, 0)
    const haut = c.hauteur + dyHaut * e
    if (ancreH.current) ancreH.current.position.set(COTE_H.x, haut / 2, COTE_H.z)
    // Flèche réécrite seulement si sa longueur change (écartement, ou autre immeuble)
    if (Math.abs(haut - m.haut) < 1e-5) return
    m.haut = haut
    // Flèche verticale à deux pointes + lignes d'attache, écrites directement dans le tampon (sans allocation)
    const x = COTE_H.x
    const z = COTE_H.z
    const k = 0.55
    const o = k * 0.42
    const s = hauteur.tampon
    let i = ecrireSeg(s, 0, x, 0, x, haut, z)
    i = ecrireSeg(s, i, x, 0, x - o, k, z)
    i = ecrireSeg(s, i, x, 0, x + o, k, z)
    i = ecrireSeg(s, i, x, haut, x - o, haut - k, z)
    i = ecrireSeg(s, i, x, haut, x + o, haut - k, z)
    i = ecrireSeg(s, i, L + 0.15, 0, x + 0.35, 0, z)
    i = ecrireSeg(s, i, L + 0.15, haut, x + 0.35, haut, z)
    hauteur.g.instanceCount = i / 6
    ;(hauteur.g.getAttribute('instanceStart') as InterleavedBufferAttribute).data.needsUpdate = true
  })

  return (
    <>
      <group ref={groupeToit}>
        <primitive object={toit.l} />
        {htmlPret && (
          <>
            {!compact && (
              <group position={[0, yToit, -P - ECART]}>
                <Html zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
                  <Etiquette ref={attacher(0)} texte={c.texteLargeur} ancrage="dessus-droite" compact={compact} />
                </Html>
              </group>
            )}
            <group position={[-L, yToit + 0.5, -P]}>
              <Html zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
                <Etiquette ref={attacher(1)} texte={c.texteToit} ancrage="dessus" compact={compact} />
              </Html>
            </group>
          </>
        )}
      </group>
      <primitive object={hauteur.l} />
      <group ref={ancreH}>
        {htmlPret && (
          <Html zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
            <Etiquette ref={attacher(2)} texte={c.texteHauteur} ancrage="droite" compact={compact} />
          </Html>
        )}
      </group>
    </>
  )
}
