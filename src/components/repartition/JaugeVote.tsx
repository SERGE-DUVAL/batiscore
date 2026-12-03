/**
 * Jauge des voix en AG (cahier § 5.5) : tantièmes « pour », « hésitants » et « contre » sur 1000,
 * avec le seuil de la majorité de l'article 25 (plus de 500/1000, soit 501).
 */
import { CircleCheck, CircleX } from 'lucide-react'
import { HYPOTHESES } from '../../engine'
import { nombre } from '../../format'
import type { ResultatVote } from '../../types'
import { cx, DEFINITIONS, InfoBulle } from '../../ui'
import { repartitionVoix } from './calculs'

export function StatutVote({ adopte, taille = 'md' }: { adopte: boolean; taille?: 'sm' | 'md' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold text-white shadow-sm transition-colors duration-500',
        taille === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1.5 text-sm',
        adopte ? 'bg-teal-600' : 'bg-red-600',
      )}
    >
      {adopte ? <CircleCheck size={taille === 'sm' ? 13 : 16} /> : <CircleX size={taille === 'sm' ? 13 : 16} />}
      {adopte ? 'Résolution adoptée' : 'Résolution rejetée'}
    </span>
  )
}

export function JaugeVote({ vote, totalTantiemes = 1000, className }: { vote: ResultatVote; totalTantiemes?: number; className?: string }) {
  const v = repartitionVoix(vote)
  const seuil = HYPOTHESES.majoriteArticle25 + 1
  const total = Math.max(1, totalTantiemes)
  const pc = (x: number) => `${Math.max(0, Math.min(100, (x / total) * 100))}%`
  const posSeuil = (seuil / total) * 100
  return (
    <div className={className}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Voix pour</p>
          <p className="font-display text-4xl font-bold leading-none tabular-nums text-slate-900 sm:text-5xl">
            {nombre(vote.pour)}
            <span className="text-lg font-semibold text-slate-400 sm:text-xl"> / {nombre(total)}</span>
          </p>
          <p className="mt-1 flex items-center gap-1 text-sm text-slate-600">
            tantièmes <InfoBulle texte={DEFINITIONS.tantiemes} /> · {vote.nbLotsPour} lot{vote.nbLotsPour > 1 ? 's' : ''} sur {vote.nbLots}
          </p>
        </div>
        <StatutVote adopte={vote.adopte} />
      </div>

      <div className="relative mb-9 mt-5">
        <div
          className="flex h-6 overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={vote.pour}
          aria-label={`Voix pour : ${vote.pour} tantièmes sur ${total}. Majorité de l’article 25 : ${seuil}. ${vote.adopte ? 'Résolution adoptée' : 'Résolution rejetée'}.`}
        >
          <div className="h-full bg-gradient-to-r from-teal-600 to-teal-500 transition-[width] duration-700 ease-out" style={{ width: pc(v.pour) }} />
          <div className="h-full bg-amber-300 transition-[width] duration-700 ease-out" style={{ width: pc(v.hesite) }} />
          <div className="h-full bg-red-400 transition-[width] duration-700 ease-out" style={{ width: pc(v.contre) }} />
        </div>
        {/* Seuil de la majorité */}
        <div className="pointer-events-none absolute -bottom-1.5 -top-1.5 w-[3px] -translate-x-1/2 rounded-full bg-slate-900" style={{ left: `${posSeuil}%` }} aria-hidden />
        <div className="absolute top-full mt-2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap text-xs font-semibold text-slate-800" style={{ left: `${posSeuil}%` }}>
          Majorité : {seuil} <span className="hidden font-normal text-slate-500 sm:inline">(article 25)</span>
          <InfoBulle texte={DEFINITIONS.article25} />
        </div>
        <span className="absolute left-0 top-full mt-2 text-[11px] tabular-nums text-slate-400">0</span>
        <span className="absolute right-0 top-full mt-2 text-[11px] tabular-nums text-slate-400">{total}</span>
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-700">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-600" aria-hidden />
          <strong className="font-semibold">Pour</strong> {v.nbPour} lot{v.nbPour > 1 ? 's' : ''} · {nombre(v.pour)}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300" aria-hidden />
          <strong className="font-semibold">Hésitent</strong> {v.nbHesite} · {nombre(v.hesite)}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" aria-hidden />
          <strong className="font-semibold">Contre</strong> {v.nbContre} · {nombre(v.contre)}
        </li>
      </ul>
    </div>
  )
}
