/**
 * Carte d'un mode de répartition (cahier § 5.4) : principe, total réparti, mini-façade des écarts,
 * part de Maya, fourchette par lot et vote estimé. Toute la carte est un bouton radio.
 */
import { CircleCheck, HeartHandshake, Scale, ThermometerSun } from 'lucide-react'
import type { ReactNode } from 'react'
import { eur, nombre } from '../../format'
import type { Lot, ModeRepartition } from '../../types'
import { cx, Estimation } from '../../ui'
import type { InfoMode, ResumeMode } from './calculs'
import { MontantEstime } from './Euros'
import { MiniFacade } from './MiniFacade'

const ICONES: Record<ModeRepartition, ReactNode> = {
  classique: <Scale size={18} />,
  benefice: <ThermometerSun size={18} />,
  solidaire: <HeartHandshake size={18} />,
}

export function CarteMode({
  info,
  resume,
  actif,
  onChoisir,
  lots,
  niveaux,
  idMaya,
  nomMaya,
  avecArgumentaire,
}: {
  info: InfoMode
  resume: ResumeMode
  actif: boolean
  onChoisir: () => void
  lots: Lot[]
  niveaux: number
  idMaya: string
  nomMaya: string
  avecArgumentaire: boolean
}) {
  const vote = avecArgumentaire ? resume.voteAvec : resume.voteSans
  const partMaya = resume.montants[idMaya]
  const ecartMaya = resume.ecarts[idMaya] ?? 0
  return (
    <button
      type="button"
      role="radio"
      aria-checked={actif}
      aria-label={`${info.nom} (${info.principe}). Total réparti ${eur(resume.total)}. Vote estimé : ${vote.pour} tantièmes sur 1000, ${vote.adopte ? 'adopté' : 'rejeté'}.`}
      onClick={onChoisir}
      className={cx(
        'group relative flex h-full flex-col rounded-2xl bg-white p-4 text-left shadow-carte transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 sm:p-5',
        actif ? 'ring-2 ring-teal-600' : 'ring-1 ring-slate-200 hover:-translate-y-0.5 hover:ring-teal-300',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl', actif ? 'bg-teal-600 text-white' : 'bg-teal-50 text-teal-700')}>{ICONES[info.id]}</span>
          <div className="min-w-0">
            <p className="font-display text-base font-bold leading-tight text-slate-900 sm:text-lg">{info.nom}</p>
            <p className="text-xs font-medium text-slate-500">{info.principe}</p>
          </div>
        </div>
        {actif ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-teal-600 px-2 py-0.5 text-[11px] font-semibold text-white">
            <CircleCheck size={12} /> Retenu
          </span>
        ) : (
          <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-inset ring-teal-200 group-hover:bg-teal-50">Choisir</span>
        )}
      </div>

      <p className="mt-3 text-[13px] leading-relaxed text-slate-600">{info.explication}</p>

      <div className="mb-4 mt-4 flex items-end justify-between gap-4">
        <div className="min-w-0 space-y-2.5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total réparti</p>
            <MontantEstime valeur={resume.total} className="font-display text-xl font-bold text-slate-900" />
          </div>
          {partMaya !== undefined && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{nomMaya}</p>
              <p className="whitespace-nowrap font-display text-base font-bold tabular-nums text-teal-800">
                {eur(partMaya)}
                {Math.abs(ecartMaya) >= 1 && (
                  <span className={cx('ml-1.5 text-xs font-semibold', ecartMaya > 0 ? 'text-orange-700' : 'text-teal-700')}>
                    {ecartMaya > 0 ? '+' : '−'}
                    {eur(Math.abs(ecartMaya))}
                  </span>
                )}
                <Estimation className="leading-[14px]" />
              </p>
            </div>
          )}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Selon les lots</p>
            <p className="whitespace-nowrap text-sm font-semibold tabular-nums text-slate-700">
              {eur(resume.min)} à {eur(resume.max)}
              <Estimation className="leading-[14px]" />
            </p>
          </div>
        </div>
        <MiniFacade
          lots={lots}
          niveaux={niveaux}
          montants={resume.montants}
          ecarts={resume.ecarts}
          idMaya={idMaya}
          ariaLabel={`Façade du mode ${info.nom} : en vert les lots qui paient moins qu’en classique, en orange ceux qui paient plus.`}
        />
      </div>

      <div
        className={cx(
          'mt-auto flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm transition-colors duration-500',
          vote.adopte ? 'bg-teal-50 text-teal-900' : 'bg-red-50 text-red-900',
        )}
      >
        <span className="font-medium">Vote estimé{avecArgumentaire ? '' : ' (sans argumentaire)'}</span>
        <span className="whitespace-nowrap font-display font-bold tabular-nums">
          {nombre(vote.pour)}/1000 {vote.adopte ? '✓' : '✗'}
        </span>
      </div>
    </button>
  )
}
