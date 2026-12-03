/**
 * Petite façade de l'immeuble (3 colonnes × N niveaux) : chaque case est un logement, colorée selon
 * l'écart de sa part avec la répartition classique (vert : paie moins, orange : paie plus).
 */
import { eur } from '../../format'
import { degrade } from '../../three/contrat'
import type { Lot } from '../../types'
import { cx } from '../../ui'

/** Couleurs : −30 % (paie nettement moins) → 0 (comme en classique) → +30 % (paie nettement plus). */
const ARRETS: Array<[number, string]> = [
  [-0.3, '#1F3A5F'],
  [-0.12, '#8FA8C4'],
  [0, '#E8DDCC'],
  [0.12, '#D99CA4'],
  [0.3, '#82323E'],
]

export function couleurEcart(ecart: number, reference: number): string {
  if (!reference || !Number.isFinite(ecart) || Math.abs(ecart) < 1) return ARRETS[2][1]
  return degrade(ARRETS, ecart / reference)
}

export function MiniFacade({
  lots,
  niveaux,
  montants,
  ecarts,
  idMaya,
  taille = 'md',
  ariaLabel,
}: {
  lots: Lot[]
  niveaux: number
  montants: Record<string, number>
  ecarts: Record<string, number>
  idMaya?: string
  taille?: 'sm' | 'md'
  ariaLabel: string
}) {
  const parPosition = new Map(lots.map((l) => [`${l.etage}-${l.colonne}`, l]))
  const etages: number[] = []
  for (let e = niveaux; e >= 0; e--) etages.push(e)
  const dims = taille === 'sm' ? 'h-3 w-5' : 'h-[15px] w-6'
  return (
    <div role="img" aria-label={ariaLabel} className="inline-flex shrink-0 flex-col">
      {/* Acrotère du toit-terrasse */}
      <div className="mx-[-3px] h-1.5 rounded-t-[3px] bg-slate-500" />
      <div className="grid grid-cols-3 gap-[3px] bg-slate-300 p-[3px]">
        {etages.flatMap((e) =>
          [0, 1, 2].map((c) => {
            const lot = parPosition.get(`${e}-${c}`)
            if (!lot) return <span key={`${e}-${c}`} className={cx(dims, 'rounded-[2px] bg-slate-200')} />
            const ecart = ecarts[lot.id] ?? 0
            const montant = montants[lot.id] ?? 0
            const reference = montant - ecart
            return (
              <span
                key={lot.id}
                title={`${lot.numero} · ${lot.nom} : ${eur(montant)}${Math.abs(ecart) >= 1 ? ` (${ecart > 0 ? '+' : '−'}${eur(Math.abs(ecart))} par rapport au mode classique)` : ''}`}
                className={cx(dims, 'rounded-[2px] transition-colors duration-500', lot.id === idMaya && 'ring-2 ring-inset ring-slate-900')}
                style={{ background: couleurEcart(ecart, reference) }}
              />
            )
          }),
        )}
      </div>
      {/* Sol */}
      <div className="mx-[-6px] h-1 rounded-full bg-slate-400" />
    </div>
  )
}

/** Légende des couleurs des mini-façades. */
export function LegendeFacade({ libelleMaya = 'le lot de Maya', className }: { libelleMaya?: string | null; className?: string }) {
  const avecMaya = !!libelleMaya
  const pastille = (c: string) => <span className="inline-block h-3 w-4 rounded-[3px]" style={{ background: c }} aria-hidden />
  return (
    <div className={cx('flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600', className)}>
      <span className="inline-flex items-center gap-1.5">
        {pastille(ARRETS[0][1])}
        {pastille(ARRETS[1][1])} paie moins qu’en classique
      </span>
      <span className="inline-flex items-center gap-1.5">{pastille(ARRETS[2][1])} comme en classique</span>
      <span className="inline-flex items-center gap-1.5">
        {pastille(ARRETS[3][1])}
        {pastille(ARRETS[4][1])} paie plus
      </span>
      {avecMaya && (
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-4 rounded-[3px] bg-slate-200 ring-2 ring-inset ring-slate-900" aria-hidden /> {libelleMaya}
        </span>
      )}
    </div>
  )
}
