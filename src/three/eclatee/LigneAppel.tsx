/**
 * Ligne d'appel du plan technique : part d'un point de la scène (petit point blanc), monte en diagonale puis file à
 * l'horizontale jusqu'à une étiquette alignée hors de l'immeuble, à gauche ou à droite. Toutes les étiquettes sont
 * réparties ensemble (etat.appels) pour ne jamais se chevaucher. Positions mises à jour à chaque image, sans rendu React.
 */
import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Vector3, type Group } from 'three'
import type { IdCouche } from '../contrat'
import { lisser, useEtatScene, useHtmlPret, type Appel } from './etat'

const _v = new Vector3()

export interface PropsLigneAppel {
  /** Affichée ou non (une zone trop faible n'a pas d'étiquette). */
  visible: boolean
  compact: boolean
  /** Couche qui porte le point : l'étiquette s'estompe quand une autre couche est isolée. */
  couche?: IdCouche
  /** Clé du contenu : l'étiquette est remesurée quand elle change. */
  cleMesure: string
  /** Point d'attache : pastille (bouton) à gauche du texte si l'étiquette est à droite, et inversement. */
  pastille?: boolean
  /** Côté imposé (sinon : selon la position du point par rapport à l'axe de l'immeuble). */
  coteImpose?: 1 | -1
  children: (cote: 1 | -1) => ReactNode
}

export function LigneAppel({ visible, compact, couche, cleMesure, pastille = true, coteImpose, children }: PropsLigneAppel) {
  const etat = useEtatScene()
  const htmlPret = useHtmlPret()
  const camera = useThree((s) => s.camera)
  const ancre = useRef<Group>(null)
  const conteneur = useRef<HTMLDivElement>(null)
  const ligne = useRef<SVGPolylineElement>(null)
  const boite = useRef<HTMLDivElement>(null)
  const [cote, setCote] = useState<1 | -1>(1)
  const coteRef = useRef<1 | -1>(1)
  const anime = useRef({ x: NaN, y: NaN, lx: NaN, ly: NaN, ex: NaN, mesure: '', images: 0, largeur: 120, dom: null as HTMLDivElement | null, opacite: -1, contOpacite: null as HTMLDivElement | null })

  // Inscription dans la répartition commune des étiquettes
  const appel = useMemo<Appel>(() => ({ cote: 1, yVoulu: 0, yPlace: 0, hauteur: 24, actif: false }), [])
  useEffect(() => {
    const liste = etat.appels
    liste.push(appel)
    return () => {
      appel.actif = false
      const i = liste.indexOf(appel)
      if (i >= 0) liste.splice(i, 1)
    }
  }, [etat, appel])

  const decalPastille = pastille ? 10 : 0

  useFrame((state, dt) => {
    const g = ancre.current
    const ecran = etat.ecran
    appel.actif = visible && htmlPret && ecran.pret && !!g
    if (!g || !appel.actif) return
    // Estompée quand une autre couche est isolée
    const cont = conteneur.current
    const opacite = etat.isolee !== null && etat.isolee !== couche ? 0.22 : 1
    if (cont && (opacite !== anime.current.opacite || cont !== anime.current.contOpacite)) {
      anime.current.opacite = opacite
      anime.current.contOpacite = cont
      cont.style.opacity = String(opacite)
    }
    const W = state.size.width
    g.updateWorldMatrix(true, false)
    _v.setFromMatrixPosition(g.matrixWorld).project(camera)
    const bx = ((_v.x + 1) / 2) * W
    const by = ((1 - _v.y) / 2) * state.size.height
    const a = anime.current
    // Mesure de l'étiquette (à chaque changement de texte, puis de temps en temps : chargement des polices)
    const el = boite.current
    a.images++
    if (el && (a.mesure !== cleMesure || a.images % 45 === 0) && el.offsetWidth > 0) {
      a.mesure = cleMesure
      a.largeur = el.offsetWidth
      appel.hauteur = el.offsetHeight + (compact ? 3 : 6)
    }
    // Côté : selon la position du point par rapport à l'axe de l'immeuble (un peu à droite du milieu :
    // la façade sud, à gauche en isométrie, porte la plupart des zones)
    const axe = ecran.gauche + (ecran.droite - ecran.gauche) * 0.56
    let c = coteImpose ?? coteRef.current
    if (!coteImpose && bx < axe - 8) c = -1
    else if (!coteImpose && bx > axe + 8) c = 1
    const lw = a.largeur
    const marge = compact ? 8 : 26
    const bord = compact ? 6 : 14
    const droiteObstacles = Math.max(ecran.droite, ecran.droiteCotes)
    // Pas la place de ce côté : on passe de l'autre
    if (!coteImpose && c > 0 && droiteObstacles + marge + lw > W - bord && ecran.gauche - marge - lw >= bord) c = -1
    else if (!coteImpose && c < 0 && ecran.gauche - marge - lw < bord && droiteObstacles + marge + lw <= W - bord) c = 1
    if (c !== coteRef.current) {
      coteRef.current = c
      setCote(c)
    }
    appel.cote = c
    appel.yVoulu = by - (compact ? 16 : 30)
    // Colonne d'étiquettes hors de l'immeuble ; le cadre a le dernier mot (petit écran : l'étiquette mord sur le dessin)
    let px: number
    if (c > 0) {
      px = Math.max(droiteObstacles + marge, bx + 26)
      px = Math.min(px, W - bord - lw + decalPastille)
    } else {
      px = Math.min(ecran.gauche - marge, bx - 26)
      px = Math.max(px, bord + lw - decalPastille)
    }
    const py = appel.yPlace || appel.yVoulu
    const premier = Number.isNaN(a.x)
    a.x = premier ? px : lisser(a.x, px, 10, dt)
    a.y = premier ? py : lisser(a.y, py, 10, dt)
    const rx = a.x - bx
    const ry = a.y - by
    // Coude : diagonale (45° au plus), puis palier horizontal jusqu'à l'étiquette
    const diag = Math.min(Math.abs(ry), Math.max(0, Math.abs(rx) - 18))
    const ex = Math.sign(rx) * diag
    // Écriture dans le DOM seulement si quelque chose a bougé, ou si l'étiquette vient d'apparaître
    const nouveau = el !== a.dom
    if (premier || nouveau || Math.abs(rx - a.lx) > 0.2 || Math.abs(ry - a.ly) > 0.2 || Math.abs(ex - a.ex) > 0.2) {
      const trait = ligne.current
      a.lx = rx
      a.ly = ry
      a.ex = ex
      const fin = rx - Math.sign(rx) * (pastille ? 0 : 3)
      trait?.setAttribute('points', `0,0 ${ex.toFixed(1)},${ry.toFixed(1)} ${fin.toFixed(1)},${ry.toFixed(1)}`)
      if (el) {
        el.style.left = `${rx.toFixed(1)}px`
        el.style.top = `${ry.toFixed(1)}px`
      }
      if (cont && el && trait) {
        a.dom = el
        if (cont.style.visibility !== 'visible') cont.style.visibility = 'visible'
      }
    }
  })

  return (
    <group ref={ancre}>
      {visible && htmlPret && (
        <Html zIndexRange={[30, 10]} style={{ pointerEvents: 'none' }}>
          <div
            ref={conteneur}
            style={{ position: 'absolute', left: 0, top: 0, transition: 'opacity 300ms', visibility: 'hidden' }}
          >
            <svg width={1} height={1} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }} aria-hidden>
              <polyline ref={ligne} points="0,0 0,0 0,0" fill="none" stroke="rgba(236, 255, 249, 0.85)" strokeWidth={1.1} />
              <circle cx={0} cy={0} r={2.4} fill="#fff" />
            </svg>
            <div
              ref={boite}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                transform: cote === 1 ? `translate(-${decalPastille}px, -50%)` : `translate(calc(-100% + ${decalPastille}px), -50%)`,
              }}
            >
              {children(cote)}
            </div>
          </div>
        </Html>
      )}
    </group>
  )
}
