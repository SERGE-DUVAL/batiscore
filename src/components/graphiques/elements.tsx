/**
 * Éléments communs des graphiques : bulle d'information au survol, clés de légende, légende,
 * vue en tableau (le double accessible de chaque graphique) et cadre d'une analyse
 * (titre, « Ce que ça veut dire », source, date d'extraction et limites).
 */
import { AlertTriangle, CalendarDays, ChevronDown, Database, Lightbulb, Table2 } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import type { Provenance } from '../../types'
import { BadgeProvenance, cx } from '../../ui'
import { borner, cheminEtoile, cheminLosange, dateTexte } from './outils'

// ---------------------------------------------------------------------------
// Clés de légende (elles reprennent la forme de la marque : trait pour une ligne, pavé pour une barre…)
// ---------------------------------------------------------------------------

export type FormeCle = 'ligne' | 'tirets' | 'pointilles' | 'aire' | 'barre' | 'point' | 'anneau' | 'losange' | 'etoile'

export function Cle({ forme, couleur, contour }: { forme: FormeCle; couleur: string; contour?: string }) {
  const l = forme === 'barre' ? 10 : forme === 'point' || forme === 'anneau' || forme === 'losange' || forme === 'etoile' ? 14 : 18
  return (
    <svg width={l} height={12} viewBox={`0 0 ${l} 12`} aria-hidden className="shrink-0 overflow-visible">
      {forme === 'ligne' && <line x1={1} y1={6} x2={l - 1} y2={6} stroke={couleur} strokeWidth={2.5} strokeLinecap="round" />}
      {forme === 'tirets' && <line x1={1} y1={6} x2={l - 1} y2={6} stroke={couleur} strokeWidth={2} strokeDasharray="5 3" />}
      {forme === 'pointilles' && <line x1={1} y1={6} x2={l - 1} y2={6} stroke={couleur} strokeWidth={2} strokeDasharray="1.5 3" strokeLinecap="round" />}
      {forme === 'aire' && <rect x={0} y={1} width={l} height={10} rx={2} fill={couleur} fillOpacity={0.22} />}
      {forme === 'barre' && <rect x={1} y={0} width={8} height={12} rx={2} fill={couleur} />}
      {forme === 'point' && <circle cx={7} cy={6} r={4.5} fill={couleur} />}
      {forme === 'anneau' && <circle cx={7} cy={6} r={4.5} fill="#fff" stroke={couleur} strokeWidth={2} />}
      {forme === 'losange' && <path d={cheminLosange(7, 6, 5.5)} fill={couleur} stroke={contour ?? '#fff'} strokeWidth={1.2} />}
      {forme === 'etoile' && <path d={cheminEtoile(7, 6, 6.5)} fill={couleur} stroke={contour ?? '#2E2B28'} strokeWidth={1.2} strokeLinejoin="round" />}
    </svg>
  )
}

export interface ElementLegende {
  forme: FormeCle
  couleur: string
  contour?: string
  libelle: ReactNode
}

export function Legende({ elements, className }: { elements: ElementLegende[]; className?: string }) {
  return (
    <ul className={cx('flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600', className)}>
      {elements.map((e, i) => (
        <li key={i} className="inline-flex items-center gap-1.5">
          <Cle forme={e.forme} couleur={e.couleur} contour={e.contour} />
          <span>{e.libelle}</span>
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------
// Bulle d'information au survol
// ---------------------------------------------------------------------------

export interface LigneBulle {
  cle?: { forme: FormeCle; couleur: string; contour?: string }
  /** La valeur passe en premier (le lecteur connaît la série, il cherche le chiffre). */
  valeur: ReactNode
  libelle: ReactNode
}

const LARGEUR_MAX_BULLE = 260

/**
 * Bulle positionnée dans un conteneur `relative` : à droite du pointeur s'il y a la place, sinon à gauche,
 * sinon (petit écran) en bandeau sur toute la largeur, au-dessus ou au-dessous du point. Elle ne déborde jamais.
 */
export function BulleGraphique({
  x,
  y,
  largeur,
  hauteur,
  titre,
  lignes,
  note,
}: {
  x: number
  y: number
  largeur: number
  hauteur?: number
  titre: ReactNode
  lignes: LigneBulle[]
  note?: ReactNode
}) {
  const yc = hauteur ? borner(y, 46, Math.max(46, hauteur - 46)) : y
  let style: CSSProperties
  if (x + 14 + LARGEUR_MAX_BULLE <= largeur) style = { left: x + 14, top: yc, transform: 'translateY(-50%)' }
  else if (x - 14 - LARGEUR_MAX_BULLE >= 0) style = { left: x - 14, top: yc, transform: 'translate(-100%, -50%)' }
  else style = y > 120 ? { left: 4, right: 4, top: y - 16, transform: 'translateY(-100%)' } : { left: 4, right: 4, top: y + 18 }
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-30 rounded-xl bg-slate-900/95 px-3 py-2 text-xs text-white shadow-flottant ring-1 ring-white/10"
      style={{ ...style, maxWidth: LARGEUR_MAX_BULLE }}
    >
      <div className="mb-1 font-semibold text-white">{titre}</div>
      <ul className="space-y-0.5">
        {lignes.map((l, i) => (
          <li key={i} className="flex items-center gap-2">
            {l.cle && <Cle forme={l.cle.forme} couleur={l.cle.couleur} contour={l.cle.contour} />}
            <span className="font-display text-[13px] font-bold tabular-nums text-white">{l.valeur}</span>
            <span className="text-slate-300">{l.libelle}</span>
          </li>
        ))}
      </ul>
      {note && <div className="mt-1.5 border-t border-white/10 pt-1.5 text-[11px] leading-snug text-slate-300">{note}</div>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Vue en tableau (accessibilité : chaque graphique a son équivalent lisible sans couleur ni survol)
// ---------------------------------------------------------------------------

export function VueTableau({
  titre,
  colonnes,
  lignes,
  alignDroite = [],
  libelle = 'Voir les données en tableau',
  className,
}: {
  titre: string
  colonnes: ReactNode[]
  lignes: ReactNode[][]
  /** Index des colonnes numériques (alignées à droite). */
  alignDroite?: number[]
  /** Texte du bouton qui déplie le tableau. */
  libelle?: string
  className?: string
}) {
  return (
    <details className={cx('group mt-3 rounded-xl ring-1 ring-inset ring-slate-200', className)}>
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 [&::-webkit-details-marker]:hidden">
        <Table2 size={14} className="text-slate-400" aria-hidden />
        {libelle}
        <ChevronDown size={14} className="ml-auto text-slate-400 transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="max-h-80 overflow-auto border-t border-slate-200">
        <table className="w-full text-xs">
          <caption className="sr-only">{titre}</caption>
          <thead className="sticky top-0 bg-slate-50">
            <tr>
              {colonnes.map((c, i) => (
                <th key={i} scope="col" className={cx('whitespace-nowrap px-3 py-1.5 font-semibold text-slate-600', alignDroite.includes(i) ? 'text-right' : 'text-left')}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={i} className="border-t border-slate-100">
                {l.map((v, j) => (
                  <td key={j} className={cx('px-3 py-1 text-slate-700', alignDroite.includes(j) && 'text-right tabular-nums')}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

// ---------------------------------------------------------------------------
// Cadre d'une analyse
// ---------------------------------------------------------------------------

export function CadreAnalyse({
  id,
  numero,
  titre,
  question,
  actions,
  children,
  className,
}: {
  id: string
  numero?: ReactNode
  titre: ReactNode
  question?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className={cx('scroll-mt-28 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-6', className)}>
      <header className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {numero !== undefined && (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-700 font-display text-base font-bold text-white shadow-sm" aria-hidden>
              {numero}
            </span>
          )}
          <div className="min-w-0">
            <h2 id={`${id}-titre`} className="font-display text-lg font-bold leading-tight text-slate-900 sm:text-xl">
              {titre}
            </h2>
            {question && <p className="mt-1 text-sm text-slate-600">{question}</p>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  )
}

/** « Ce que ça veut dire » : la phrase en français simple qui accompagne chaque graphique. */
export function CeQueCaVeutDire({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('flex gap-3 rounded-2xl bg-teal-50 p-4 ring-1 ring-inset ring-teal-200', className)}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-teal-700 ring-1 ring-teal-200" aria-hidden>
        <Lightbulb size={17} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-teal-800">Ce que ça veut dire</p>
        <p className="mt-0.5 text-[15px] leading-relaxed text-teal-950">{children}</p>
      </div>
    </div>
  )
}

/** Source, date d'extraction et limites d'un graphique (honnêteté, cahier § 15.4). */
export function PiedAnalyse({
  source,
  date,
  limites,
  provenance,
  className,
}: {
  source: ReactNode
  date?: string | null
  limites: ReactNode
  provenance?: Provenance | null
  className?: string
}) {
  return (
    <div className={cx('mt-3 space-y-1.5 text-xs leading-relaxed text-slate-600', className)}>
      <div className="flex gap-2">
        <Database size={14} className="mt-px shrink-0 text-slate-400" aria-hidden />
        <div className="min-w-0">
          <p>
            <strong className="font-semibold text-slate-700">Source :</strong> {source}
          </p>
          {provenance && <BadgeProvenance p={provenance} className="mt-1" />}
        </div>
      </div>
      {date !== undefined && (
        <p className="flex gap-2">
          <CalendarDays size={14} className="mt-px shrink-0 text-slate-400" aria-hidden />
          <span className="min-w-0">
            <strong className="font-semibold text-slate-700">Extraction :</strong> {dateTexte(date)}
          </span>
        </p>
      )}
      <p className="flex gap-2">
        <AlertTriangle size={14} className="mt-px shrink-0 text-amber-500" aria-hidden />
        <span className="min-w-0">
          <strong className="font-semibold text-slate-700">Limites :</strong> {limites}
        </span>
      </p>
    </div>
  )
}

/** Petit chiffre clé à côté d'un graphique. */
export function ChiffreCle({
  valeur,
  libelle,
  detail,
  couleur,
  className,
}: {
  valeur: ReactNode
  libelle: ReactNode
  detail?: ReactNode
  couleur?: string
  className?: string
}) {
  return (
    <div className={cx('rounded-2xl bg-slate-50 p-3.5 ring-1 ring-inset ring-slate-200/80', className)}>
      <p className="text-xs font-semibold text-slate-500">{libelle}</p>
      <p className="mt-0.5 font-display text-2xl font-bold leading-tight" style={{ color: couleur ?? '#2E2B28' }}>
        {valeur}
      </p>
      {detail && <p className="mt-0.5 text-xs leading-snug text-slate-500">{detail}</p>}
    </div>
  )
}
