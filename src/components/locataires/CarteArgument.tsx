/**
 * Carte d'un argument pour le locataire (cahier § 8) : une icône, un grand chiffre de son logement,
 * une explication simple et, pour les chiffres issus de données, leur provenance.
 */
import { HandCoins, HeartPulse, KeyRound, PiggyBank, ThermometerSnowflake, TrendingUp, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ArgumentLocataire, IdArgumentLocataire } from '../../argumentaires'
import type { Provenance } from '../../types'
import { BadgeProvenance, cx, Estimation, InfoBulle } from '../../ui'

export type IdCarte = IdArgumentLocataire | 'proprietaire'

const STYLES: Record<IdCarte, { icone: LucideIcon; pastille: string; chiffre: string }> = {
  frais: { icone: ThermometerSnowflake, pastille: 'bg-glacier-100 text-glacier-700', chiffre: 'text-glacier-700' },
  charges: { icone: PiggyBank, pastille: 'bg-emerald-100 text-emerald-700', chiffre: 'text-emerald-700' },
  gratuit: { icone: HandCoins, pastille: 'bg-teal-100 text-teal-700', chiffre: 'text-teal-700' },
  logement: { icone: KeyRound, pastille: 'bg-amber-100 text-amber-800', chiffre: 'text-amber-800' },
  sante: { icone: HeartPulse, pastille: 'bg-rose-100 text-rose-700', chiffre: 'text-rose-700' },
  proprietaire: { icone: TrendingUp, pastille: 'bg-violet-100 text-violet-700', chiffre: 'text-violet-700' },
}

export interface SourceCarte {
  libelle: string
  p: Provenance | undefined
}

export default function CarteArgument({
  id,
  titre,
  chiffre,
  unite,
  montant = false,
  children,
  aide,
  sources = [],
  rang = 0,
}: {
  id: IdCarte
  titre: string
  chiffre: ReactNode
  unite?: string
  montant?: boolean
  children: ReactNode
  /** Info-bulle à côté du titre (définition d'un mot technique : DPE…). */
  aide?: ReactNode
  sources?: SourceCarte[]
  /** Position dans la grille, pour décaler l'apparition. */
  rang?: number
}) {
  const s = STYLES[id]
  const Icone = s.icone
  return (
    <article
      className="flex h-full animate-apparition flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-5"
      style={{ animationDelay: `${rang * 70}ms` }}
    >
      <div className="flex items-center gap-3">
        <span className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-xl', s.pastille)} aria-hidden>
          <Icone size={22} />
        </span>
        <h3 className="flex items-center gap-1 font-display text-[17px] font-bold leading-tight text-slate-900">
          {titre}
          {aide && <InfoBulle texte={aide} />}
        </h3>
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
        <span className={cx('font-display text-[32px] font-bold leading-none tabular-nums', s.chiffre)}>{chiffre}</span>
        {montant && <Estimation className="-ml-1" />}
        {unite && <span className="text-sm font-medium text-slate-500">{unite}</span>}
      </p>
      <div className="mt-2.5 flex-1 text-sm leading-relaxed text-slate-600">{children}</div>
      {sources.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          {sources.map((src) => (
            <span key={src.libelle} className="inline-flex items-center gap-1">
              {src.libelle} <BadgeProvenance p={src.p} compact />
            </span>
          ))}
        </p>
      )}
    </article>
  )
}

/** Raccourci : la carte d'un argument calculé par argumentsLocataire(). */
export function CarteArgumentLocataire({ arg, aide, sources, rang }: { arg: ArgumentLocataire; aide?: ReactNode; sources?: SourceCarte[]; rang?: number }) {
  return (
    <CarteArgument id={arg.id} titre={arg.titre} chiffre={arg.chiffre} unite={arg.unite} montant={arg.montant} aide={aide} sources={sources} rang={rang}>
      {arg.texte}
    </CarteArgument>
  )
}
