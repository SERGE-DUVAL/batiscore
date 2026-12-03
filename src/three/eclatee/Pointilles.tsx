/**
 * Lignes pointillées qui relient chaque couche à sa position d'origine (cahier § 6.6).
 * Un seul objet (un appel de dessin) dont les tirets sont recalculés pendant l'animation, dans un tampon
 * réservé une fois pour toutes (pas d'allocation dans useFrame). Les tirets sont ancrés dans l'espace :
 * ils ne « glissent » pas quand les couches s'écartent, l'intervalle se remplit simplement.
 */
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { InterleavedBufferAttribute } from 'three'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { lisser, maintenant, smoothstep, useEtatScene, valeurAnimation } from './etat'
import type { Connecteur, Piece } from './geometrie'
import { COULEURS, materiauTrait, ORDRE } from './materiaux'

const MAX_TIRETS = 2400
const PERIODE = 0.5
const TIRET = 0.28

/** Ajoute les tirets du segment A → B ; renvoie le nouveau nombre de tirets. */
function ajouterTirets(out: Float32Array, n: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
  const dx = bx - ax
  const dy = by - ay
  const dz = bz - az
  const adx = Math.abs(dx)
  const ady = Math.abs(dy)
  const adz = Math.abs(dz)
  if (adx + ady + adz < 0.06) return n
  // Coordonnée de l'axe principal : les tirets sont alignés sur une grille fixe de cet axe
  let c0: number
  let c1: number
  if (ady >= adx && ady >= adz) {
    c0 = ay
    c1 = by
  } else if (adz >= adx) {
    c0 = az
    c1 = bz
  } else {
    c0 = ax
    c1 = bx
  }
  const etendue = c1 - c0
  const lo = Math.min(c0, c1)
  const hi = Math.max(c0, c1)
  for (let k = Math.floor(lo / PERIODE); k * PERIODE < hi; k++) {
    const s0 = Math.max(lo, k * PERIODE)
    const s1 = Math.min(hi, k * PERIODE + TIRET)
    if (s1 - s0 < 0.03) continue
    if (n >= MAX_TIRETS) return n
    const t0 = (s0 - c0) / etendue
    const t1 = (s1 - c0) / etendue
    const i = n * 6
    out[i] = ax + dx * t0
    out[i + 1] = ay + dy * t0
    out[i + 2] = az + dz * t0
    out[i + 3] = ax + dx * t1
    out[i + 4] = ay + dy * t1
    out[i + 5] = az + dz * t1
    n++
  }
  return n
}

export function Pointilles({ pieces, connecteurs }: { pieces: Piece[]; connecteurs: Connecteur[] }) {
  const etat = useEtatScene()
  const objets = useMemo(() => {
    const tampon = new Float32Array(MAX_TIRETS * 6)
    const geometrie = new LineSegmentsGeometry()
    geometrie.setPositions(tampon)
    geometrie.instanceCount = 0
    const materiau = materiauTrait(COULEURS.pointilles, 1.05, 0.6)
    const ligne = new LineSegments2(geometrie, materiau)
    ligne.frustumCulled = false
    ligne.renderOrder = ORDRE.pointilles
    ligne.raycast = () => undefined
    return { tampon, geometrie, materiau, ligne }
  }, [])
  const decalages = useMemo(() => new Map(pieces.map((p) => [p.cle, p.decalage])), [pieces])
  const memo = useRef({ e: -1, fondu: 1, cle: decalages })

  useEffect(
    () => () => {
      objets.geometrie.dispose()
      objets.materiau.dispose()
    },
    [objets],
  )

  useFrame((_, dt) => {
    const e = valeurAnimation(etat.eclatement, maintenant())
    const m = memo.current
    m.fondu = lisser(m.fondu, etat.isolee ? 0.3 : 1, 7, dt)
    objets.materiau.opacity = 0.62 * m.fondu * smoothstep(0, 0.06, e)
    if (Math.abs(e - m.e) < 1e-5 && m.cle === decalages) return
    m.e = e
    m.cle = decalages
    let n = 0
    if (e > 0.002) {
      for (let i = 0; i < connecteurs.length; i++) {
        const c = connecteurs[i]
        const da = decalages.get(c.a)
        const db = decalages.get(c.b)
        if (!da || !db) continue
        n = ajouterTirets(
          objets.tampon,
          n,
          c.pa[0] + da[0] * e,
          c.pa[1] + da[1] * e,
          c.pa[2] + da[2] * e,
          c.pb[0] + db[0] * e,
          c.pb[1] + db[1] * e,
          c.pb[2] + db[2] * e,
        )
      }
    }
    objets.geometrie.instanceCount = n
    const attr = objets.geometrie.getAttribute('instanceStart') as InterleavedBufferAttribute
    attr.data.needsUpdate = true
    objets.ligne.visible = n > 0
  })

  return <primitive object={objets.ligne} />
}
