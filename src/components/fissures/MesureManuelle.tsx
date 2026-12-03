/**
 * Mesure manuelle d'une fissure (cahier § 8 bis, point 4) : l'utilisateur touche les deux bords de la pièce,
 * puis les deux bords de la fissure ; largeur = distance fissure / distance pièce × diamètre de la pièce.
 *
 * - Une loupe suit le doigt ou la souris (grossissement fixe en pixels de la photo) pour viser au pixel près.
 * - Sur écran tactile, on vise en glissant le doigt : le point est posé quand on le relève.
 * - Chaque point se déplace ensuite en le faisant glisser ; au clavier, les flèches déplacent le dernier point.
 * - Pour les photos d'exemple, des repères pulsants montrent où viser (mode guidé).
 */
import { Check, RotateCcw, Undo2, WandSparkles } from 'lucide-react'
import { useState, useRef, type KeyboardEvent, type PointerEvent as EvenementPointeur, type ReactNode } from 'react'
import { Bouton, cx } from '../../ui'
import { distance, mm, type Point } from './modele'
import { useLargeur } from './useLargeur'

const TEAL = '#2F5079'
const ORANGE = '#9B3D4A'

export const ETAPES_CLIC: Array<{ titre: string; aide: string }> = [
  { titre: 'Bord gauche de la pièce', aide: 'Visez le bord gauche de la pièce.' },
  { titre: 'Bord droit de la pièce', aide: 'Puis le bord opposé, bien en face : vous mesurez son diamètre.' },
  { titre: 'Un bord de la fissure', aide: 'Visez un bord de la fissure, là où elle est la plus large.' },
  { titre: 'L’autre bord de la fissure', aide: 'Puis l’autre bord, juste en face.' },
]

export interface GuideMesure {
  bordsPiece: [Point, Point]
  bordsFissure: [Point, Point]
}

interface Props {
  src: string
  /** Dimensions de la photo, en pixels. */
  largeur: number
  hauteur: number
  diametreMm: number
  points: Point[]
  onPoints: (p: Point[]) => void
  guide?: GuideMesure | null
  /** Largeur de la fissure calculée (affichée sur la photo). */
  largeurMm?: number | null
}

interface Viseur {
  p: Point
  /** Position dans le cadre, en pixels CSS. */
  cx: number
  cy: number
  tactile: boolean
}

/** Repères d'une paire de points : « mâchoires » de pied à coulisse, trait et étiquette. */
function Paire({
  a,
  b,
  couleur,
  echelle,
  etiquette,
  dessous = false,
}: {
  a: Point
  b?: Point
  couleur: string
  echelle: number
  etiquette?: string | null
  /** Étiquette sous la paire (celle de la fissure), pour ne pas chevaucher celle de la pièce. */
  dessous?: boolean
}) {
  const u = 1 / echelle
  if (!b) {
    return (
      <g>
        <circle cx={a.x} cy={a.y} r={7 * u} fill="none" stroke="#fff" strokeWidth={3.5 * u} />
        <circle cx={a.x} cy={a.y} r={7 * u} fill="none" stroke={couleur} strokeWidth={2 * u} />
        <circle cx={a.x} cy={a.y} r={1.8 * u} fill={couleur} />
      </g>
    )
  }
  const d = distance(a, b) || 1
  const nx = -(b.y - a.y) / d
  const ny = (b.x - a.x) / d
  const m = 9 * u
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const largeurEtiquette = etiquette ? (etiquette.length * 7 + 14) * u : 0
  // l'étiquette se place du côté « haut » de la paire (ou « bas » pour la fissure)
  const sens = (ny > 0 ? -1 : 1) * (dessous ? -1 : 1)
  const ex = mx + nx * sens * 22 * u
  const ey = my + ny * sens * 22 * u
  return (
    <g>
      {[a, b].map((p, i) => (
        <g key={i}>
          <line x1={p.x - nx * m} y1={p.y - ny * m} x2={p.x + nx * m} y2={p.y + ny * m} stroke="#fff" strokeWidth={4.5 * u} strokeLinecap="round" />
          <line x1={p.x - nx * m} y1={p.y - ny * m} x2={p.x + nx * m} y2={p.y + ny * m} stroke={couleur} strokeWidth={2.2 * u} strokeLinecap="round" />
        </g>
      ))}
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fff" strokeWidth={3.5 * u} strokeOpacity={0.85} />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={couleur} strokeWidth={1.6 * u} />
      {etiquette && (
        <g>
          <rect x={ex - largeurEtiquette / 2} y={ey - 10 * u} width={largeurEtiquette} height={20 * u} rx={10 * u} fill={couleur} />
          <text x={ex} y={ey + 4.2 * u} textAnchor="middle" fontSize={12 * u} fontWeight={700} fill="#fff" fontFamily="Inter, system-ui, sans-serif">
            {etiquette}
          </text>
        </g>
      )}
    </g>
  )
}

export function Reperes({
  points,
  echelle,
  diametreMm,
  largeurMm,
  cible,
  avecEtiquettes,
}: {
  points: Point[]
  echelle: number
  diametreMm: number
  largeurMm?: number | null
  cible: Point | null
  avecEtiquettes: boolean
}) {
  const u = 1 / echelle
  const etiquettePiece = `${diametreMm.toLocaleString('fr-FR')} mm`
  return (
    <>
      {cible && (
        <g className="motion-safe:animate-pulse">
          <circle cx={cible.x} cy={cible.y} r={15 * u} fill="none" stroke="#fff" strokeWidth={4 * u} strokeOpacity={0.9} />
          <circle cx={cible.x} cy={cible.y} r={15 * u} fill="none" stroke={points.length < 2 ? TEAL : ORANGE} strokeWidth={2 * u} strokeDasharray={`${5 * u} ${4 * u}`} />
          {avecEtiquettes && (
            <text x={cible.x} y={cible.y - 21 * u} textAnchor="middle" fontSize={12 * u} fontWeight={800} fill="#fff" stroke="#2E2B28" strokeWidth={3 * u} paintOrder="stroke" fontFamily="Inter, system-ui, sans-serif">
              ici
            </text>
          )}
        </g>
      )}
      {points[0] && <Paire a={points[0]} b={points[1]} couleur={TEAL} echelle={echelle} etiquette={avecEtiquettes && points[1] ? etiquettePiece : null} />}
      {points[2] && (
        <Paire a={points[2]} b={points[3]} couleur={ORANGE} echelle={echelle} etiquette={avecEtiquettes && points[3] && largeurMm != null ? mm(largeurMm) : null} dessous />
      )}
    </>
  )
}

export default function MesureManuelle({ src, largeur, hauteur, diametreMm, points, onPoints, guide, largeurMm }: Props) {
  const [cadreRef, largeurAffichee] = useLargeur<HTMLDivElement>(640)
  const [viseur, setViseur] = useState<Viseur | null>(null)
  // Glissement en cours : pose du point suivant, ou déplacement d'un point (avec l'écart entre le doigt et le point).
  const glisse = useRef<{ type: 'placer' | 'deplacer'; index: number; dx: number; dy: number } | null>(null)
  const k = Math.max(0.05, largeurAffichee / largeur) // pixels CSS par pixel de la photo
  const etape = Math.min(points.length, 4)
  const cibles = guide ? [guide.bordsPiece[0], guide.bordsPiece[1], guide.bordsFissure[0], guide.bordsFissure[1]] : null
  const cible = cibles && etape < 4 ? cibles[etape] : null

  function versPhoto(e: EvenementPointeur<HTMLDivElement>): Viseur {
    const r = e.currentTarget.getBoundingClientRect()
    const cx = Math.min(Math.max(e.clientX - r.left, 0), r.width)
    const cy = Math.min(Math.max(e.clientY - r.top, 0), r.height)
    return { p: { x: (cx / r.width) * largeur, y: (cy / r.height) * hauteur }, cx, cy, tactile: e.pointerType !== 'mouse' }
  }

  /** Position d'un point déplacé : sous le doigt, à l'écart près, sans sortir de la photo. */
  function deplace(v: Viseur, g: { dx: number; dy: number }): Point {
    return { x: Math.min(largeur, Math.max(0, v.p.x + g.dx)), y: Math.min(hauteur, Math.max(0, v.p.y + g.dy)) }
  }

  function surAppui(e: EvenementPointeur<HTMLDivElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const v = versPhoto(e)
    if (points.length < 4) {
      // Pendant la pose, chaque appui pose le point suivant, même tout près du précédent :
      // les deux bords d'une microfissure ne sont qu'à 1 ou 2 pixels l'un de l'autre.
      glisse.current = { type: 'placer', index: points.length, dx: 0, dy: 0 }
    } else {
      const rayon = (v.tactile ? 22 : 11) / k
      let index = -1
      let meilleur = Infinity
      points.forEach((q, i) => {
        const d = distance(q, v.p)
        if (d < rayon && d < meilleur) {
          meilleur = d
          index = i
        }
      })
      glisse.current = index >= 0 ? { type: 'deplacer', index, dx: points[index].x - v.p.x, dy: points[index].y - v.p.y } : null
    }
    if (glisse.current) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // capture indisponible : sans conséquence
      }
    }
    const g = glisse.current
    setViseur(g?.type === 'deplacer' ? { ...v, p: points[g.index] } : v)
  }

  function surMouvement(e: EvenementPointeur<HTMLDivElement>) {
    const v = versPhoto(e)
    const g = glisse.current
    if (g?.type === 'deplacer') {
      const q = deplace(v, g)
      onPoints(points.map((r, i) => (i === g.index ? q : r)))
      setViseur({ ...v, p: q })
    } else if (!v.tactile || g) setViseur(v)
  }

  function surRelache(e: EvenementPointeur<HTMLDivElement>) {
    const g = glisse.current
    glisse.current = null
    const v = versPhoto(e)
    if (g?.type === 'placer' && points.length < 4) onPoints([...points, v.p])
    else if (g?.type === 'deplacer') onPoints(points.map((q, i) => (i === g.index ? deplace(v, g) : q)))
    if (v.tactile) setViseur(null)
  }

  function surClavier(e: KeyboardEvent<HTMLDivElement>) {
    if ((e.key === 'Backspace' || e.key === 'Delete') && points.length) {
      e.preventDefault()
      onPoints(points.slice(0, -1))
      return
    }
    const pas = e.shiftKey ? 10 : 1
    const dep: Record<string, [number, number]> = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }
    const d = dep[e.key]
    if (!d || !points.length) return
    e.preventDefault()
    const i = points.length - 1
    onPoints(points.map((q, j) => (j === i ? { x: Math.min(largeur, Math.max(0, q.x + d[0])), y: Math.min(hauteur, Math.max(0, q.y + d[1])) } : q)))
  }

  // Loupe : grossissement exprimé en pixels CSS par pixel de la photo (au moins ×3, et au moins 2 fois l'affichage).
  const zoom = Math.max(3, 2 * k)
  const taille = viseur?.tactile ? 124 : 140
  let loupe: ReactNode = null
  if (viseur) {
    let lx = viseur.tactile ? viseur.cx - taille / 2 : viseur.cx + 24
    let ly = viseur.cy - taille - (viseur.tactile ? 44 : 24)
    if (!viseur.tactile && lx + taille > largeurAffichee - 4) lx = viseur.cx - taille - 24
    lx = Math.min(Math.max(4, lx), Math.max(4, largeurAffichee - taille - 4))
    if (ly < 4) ly = viseur.cy + (viseur.tactile ? 48 : 28)
    const demi = taille / 2 / zoom
    loupe = (
      <div
        className="pointer-events-none absolute z-10 overflow-hidden rounded-full border-[3px] border-white bg-slate-800 shadow-flottant ring-1 ring-slate-900/30"
        style={{ left: lx, top: ly, width: taille, height: taille }}
        aria-hidden
      >
        <svg width={taille} height={taille} viewBox={`${viseur.p.x - demi} ${viseur.p.y - demi} ${demi * 2} ${demi * 2}`}>
          <image href={src} x={0} y={0} width={largeur} height={hauteur} preserveAspectRatio="none" />
          <Reperes points={points} echelle={zoom} diametreMm={diametreMm} largeurMm={largeurMm} cible={cible} avecEtiquettes={false} />
        </svg>
        <span className="absolute left-1/2 top-1/2 h-px w-5 -translate-x-1/2 -translate-y-1/2 bg-white/90 shadow-[0_0_0_1px_rgba(46, 43, 40,.55)]" />
        <span className="absolute left-1/2 top-1/2 h-5 w-px -translate-x-1/2 -translate-y-1/2 bg-white/90 shadow-[0_0_0_1px_rgba(46, 43, 40,.55)]" />
        <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/70 px-1.5 text-[10px] font-bold text-white">×{Math.round(zoom / k)}</span>
      </div>
    )
  }

  return (
    <div>
      {/* Étapes des 4 clics */}
      <ol className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4" aria-label="Les 4 points à placer">
        {ETAPES_CLIC.map((e, i) => {
          const fait = i < etape
          const actif = i === etape
          const piece = i < 2
          return (
            <li
              key={e.titre}
              aria-current={actif ? 'step' : undefined}
              className={cx(
                'flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold ring-1 ring-inset transition',
                actif ? (piece ? 'bg-teal-50 text-teal-900 ring-teal-300' : 'bg-orange-50 text-orange-900 ring-orange-300') : fait ? 'bg-white text-slate-700 ring-slate-200' : 'bg-slate-50 text-slate-500 ring-slate-200',
              )}
            >
              <span
                className={cx(
                  'grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] text-white',
                  fait ? 'bg-emerald-600' : piece ? 'bg-teal-600' : 'bg-orange-600',
                  !fait && !actif && 'opacity-50',
                )}
              >
                {fait ? <Check size={12} strokeWidth={3} /> : i + 1}
              </span>
              <span className="leading-tight">{e.titre}</span>
            </li>
          )
        })}
      </ol>

      <p className="mb-2 min-h-[2.5rem] text-sm text-slate-700" aria-live="polite">
        {etape < 4 ? (
          <>
            <strong className={etape < 2 ? 'text-teal-800' : 'text-orange-800'}>
              {etape + 1}/4 · {ETAPES_CLIC[etape].titre}.
            </strong>{' '}
            {ETAPES_CLIC[etape].aide} <span className="text-slate-500">La loupe vous aide à viser ; sur téléphone, glissez le doigt puis relâchez.</span>
          </>
        ) : (
          <>
            <strong className="text-emerald-700">Les 4 points sont placés.</strong> Faites glisser un repère pour l’ajuster si besoin.
          </>
        )}
      </p>

      <div className="mx-auto" style={{ maxWidth: `min(100%, ${((72 * largeur) / hauteur).toFixed(1)}vh)` }}>
        <div
          ref={cadreRef}
          role="application"
          tabIndex={0}
          aria-label="Photo de la fissure : placez 4 points. Au clavier, les flèches déplacent le dernier point et la touche Retour arrière l’efface."
          className={cx(
            'relative touch-none select-none overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
            etape < 4 ? 'cursor-crosshair' : 'cursor-default',
          )}
          onPointerDown={surAppui}
          onPointerMove={surMouvement}
          onPointerUp={surRelache}
          onPointerCancel={() => {
            glisse.current = null
            setViseur(null)
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse' && !glisse.current) setViseur(null)
          }}
          onKeyDown={surClavier}
        >
          <img src={src} alt="" draggable={false} className="pointer-events-none block h-auto w-full" style={{ aspectRatio: `${largeur} / ${hauteur}` }} />
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${largeur} ${hauteur}`} preserveAspectRatio="none" aria-hidden>
            <Reperes points={points} echelle={k} diametreMm={diametreMm} largeurMm={largeurMm} cible={cible} avecEtiquettes />
          </svg>
          {loupe}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Bouton variante="secondaire" taille="sm" icone={<Undo2 size={15} />} disabled={!points.length} onClick={() => onPoints(points.slice(0, -1))}>
          Annuler le dernier point
        </Bouton>
        <Bouton variante="fantome" taille="sm" icone={<RotateCcw size={15} />} disabled={!points.length} onClick={() => onPoints([])}>
          Recommencer
        </Bouton>
        {guide && (
          <Bouton
            variante="fantome"
            taille="sm"
            className="text-teal-800 hover:bg-teal-50"
            icone={<WandSparkles size={15} />}
            onClick={() => onPoints([guide.bordsPiece[0], guide.bordsPiece[1], guide.bordsFissure[0], guide.bordsFissure[1]])}
          >
            Placer les points pour moi (exemple)
          </Bouton>
        )}
      </div>
    </div>
  )
}
