/**
 * Carte d'un lot sur l'écran « Convaincre » : qui l'habite, son profil, l'angle de son message
 * et son vote probable, sans puis avec l'argumentaire CasaScore.
 */
import { ArrowRight, Baby, Building2, HeartPulse, Scale, Sparkles, TrendingUp, type LucideIcon } from 'lucide-react'
import { ANGLES, LIBELLES_VOTE, libelleEtage, libelleProfil, libelleStatut, statutVote, type Angle, type ChiffresLot } from '../../argumentaires'
import { degres, eur } from '../../format'
import type { Lot, VoteLot } from '../../types'
import { Avatar, cx, Estimation } from '../../ui'
import { COULEURS_VOTE } from './CompteurVotes'

export const ICONES_ANGLE: Record<Angle, LucideIcon> = {
  sante: HeartPulse,
  famille: Baby,
  bailleur: Scale,
  rdc: Building2,
  investisseur: TrendingUp,
  confort: Sparkles,
}

export function PastilleVote({ vote, petit = false }: { vote: VoteLot | undefined; petit?: boolean }) {
  const st = statutVote(vote)
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full font-bold ring-1 ring-inset', petit ? 'px-1.5 py-px text-[10px]' : 'px-2 py-0.5 text-[11px]', COULEURS_VOTE[st].badge)}>
      <span className={cx('h-1.5 w-1.5 rounded-full', COULEURS_VOTE[st].point)} aria-hidden />
      {LIBELLES_VOTE[st]}
    </span>
  )
}

export default function CarteLot({
  lot,
  angle,
  chiffres,
  voteSans,
  voteAvec,
  actif,
  onSelect,
}: {
  lot: Lot
  angle: Angle
  chiffres: ChiffresLot
  voteSans: VoteLot | undefined
  voteAvec: VoteLot | undefined
  actif: boolean
  onSelect: () => void
}) {
  const Icone = ICONES_ANGLE[angle]
  const gain = chiffres.avecTravaux && chiffres.gain >= 0.05
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={actif}
      className={cx(
        'group flex h-full w-full flex-col rounded-2xl border bg-white p-3.5 text-left shadow-carte transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
        actif ? 'border-teal-500 ring-2 ring-teal-500/70' : 'border-slate-200/80 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md',
      )}
    >
      <div className="flex items-start gap-3">
        <Avatar nom={lot.nom} taille={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[15px] font-bold leading-tight text-slate-900">{lot.nom}</p>
          <p className="mt-0.5 text-xs leading-snug text-slate-500">
            <span className="font-semibold text-slate-700">{lot.numero}</span>
            {lot.etage > 0 ? ` · ${libelleEtage(lot.etage)}` : ''} · {libelleStatut(lot)}
          </p>
        </div>
        <span className="shrink-0 rounded-lg bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600" title="Tantièmes">
          {lot.tantiemes}/1000
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">{libelleProfil(lot)}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-200">
          <Icone size={12} aria-hidden />
          {ANGLES[angle].libelle}
        </span>
      </div>

      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">{lot.note}</p>

      <div className="mt-auto pt-3">
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
          <span className="tabular-nums text-slate-700">
            <span className="font-semibold text-orange-600">{degres(chiffres.tempAvant)}</span>
            {gain && (
              <>
                {' '}
                → <span className="font-semibold text-teal-700">{degres(chiffres.tempApres)}</span>
              </>
            )}
          </span>
          {chiffres.mensualite >= 0.5 && (
            <span className="whitespace-nowrap tabular-nums text-slate-500">
              {eur(chiffres.mensualite)}/mois
              <Estimation />
            </span>
          )}
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500" aria-label={`Vote probable : sans argumentaire ${LIBELLES_VOTE[statutVote(voteSans)]}, avec CasaScore ${LIBELLES_VOTE[statutVote(voteAvec)]}`}>
          <span>Vote :</span>
          <PastilleVote vote={voteSans} petit />
          <ArrowRight size={12} aria-hidden className="text-slate-400" />
          <PastilleVote vote={voteAvec} petit />
        </div>
      </div>
    </button>
  )
}
