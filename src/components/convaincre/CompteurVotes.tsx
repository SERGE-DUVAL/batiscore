/**
 * « Votes probables : sans argumentaire / avec CasaScore » en tantièmes (cahier § 7 point 6 et § 5.5),
 * avec la barre de majorité (plus de 500/1000) et la carte des votes logement par logement.
 * Les valeurs sont celles du moteur (simulerVote), animées à l'affichage.
 */
import { CheckCircle2, Users, XCircle } from 'lucide-react'
import { useState } from 'react'
import { LIBELLES_VOTE, statutVote, type StatutVote, type VotesProbables } from '../../argumentaires'
import { HYPOTHESES } from '../../engine'
import type { Lot } from '../../types'
import { cx, DEFINITIONS, InfoBulle, Segmented } from '../../ui'
import { NombreAnime, useNombreAnime } from './NombreAnime'

export const COULEURS_VOTE: Record<StatutVote, { fond: string; texte: string; point: string; badge: string }> = {
  pour: { fond: 'bg-emerald-500', texte: 'text-white', point: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  hesitant: { fond: 'bg-amber-400', texte: 'text-amber-950', point: 'bg-amber-400', badge: 'bg-amber-50 text-amber-900 ring-amber-200' },
  contre: { fond: 'bg-red-500', texte: 'text-white', point: 'bg-red-500', badge: 'bg-red-50 text-red-700 ring-red-200' },
}

function BarreVotes({ pour, total, couleur, libelle }: { pour: number; total: number; couleur: string; libelle: string }) {
  const v = useNombreAnime(pour, 1300)
  const largeur = total > 0 ? Math.max(0, Math.min(100, (v / total) * 100)) : 0
  return (
    <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.round(pour)} aria-label={libelle}>
      <div className={cx('h-full rounded-full', couleur)} style={{ width: `${largeur}%` }} />
    </div>
  )
}

export default function CompteurVotes({
  votes,
  lots,
  lotMayaId,
  lotSelectionne,
  onSelect,
}: {
  votes: VotesProbables
  lots: Lot[]
  lotMayaId: string
  lotSelectionne: string | null
  onSelect: (id: string) => void
}) {
  const [vue, setVue] = useState<'sans' | 'avec'>('avec')
  const total = lots.reduce((s, l) => s + l.tantiemes, 0) || 1000
  const seuil = HYPOTHESES.majoriteArticle25
  const seuilPct = (seuil / total) * 100
  const resultat = vue === 'avec' ? votes.avec : votes.sans
  const niveaux = Math.max(0, ...lots.map((l) => l.etage))
  const etages = Array.from({ length: niveaux + 1 }, (_, i) => niveaux - i)
  const compte: Record<StatutVote, number> = { pour: 0, hesitant: 0, contre: 0 }
  for (const v of resultat.lots) compte[statutVote(v)]++

  return (
    <section
      className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-carte"
      aria-label="Votes probables en assemblée générale"
    >
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Compteurs */}
        <div className="p-4 sm:p-6">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700">
            <Users size={14} aria-hidden /> Votes probables en AG <InfoBulle texte={DEFINITIONS.ag} />
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200 sm:p-4">
              <p className="text-sm font-semibold text-slate-600">Sans argumentaire</p>
              <p className="mt-1 font-display text-4xl font-bold leading-none text-slate-500 sm:text-5xl">
                <NombreAnime valeur={votes.sans.pour} />
              </p>
              <p className="mt-1 text-xs text-slate-500">
                tantièmes pour, sur {total} <InfoBulle texte={DEFINITIONS.tantiemes} />
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset', votes.sans.adopte ? COULEURS_VOTE.pour.badge : COULEURS_VOTE.contre.badge)}>
                  {votes.sans.adopte ? <CheckCircle2 size={13} aria-hidden /> : <XCircle size={13} aria-hidden />}
                  {votes.sans.adopte ? 'Adopté' : 'Rejeté'}
                </span>
                <span className="text-xs text-slate-500">
                  {votes.sans.nbLotsPour} {votes.sans.nbLotsPour > 1 ? 'lots' : 'lot'} sur {votes.sans.nbLots}
                </span>
              </p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-teal-600 to-teal-700 p-3 text-white shadow-sm sm:p-4">
              <p className="text-sm font-semibold text-teal-50">Avec CasaScore</p>
              <p className="mt-1 font-display text-4xl font-bold leading-none sm:text-5xl">
                <NombreAnime valeur={votes.avec.pour} duree={1600} />
              </p>
              <p className="mt-1 text-xs text-teal-50/90">tantièmes pour, sur {total}</p>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-teal-800">
                  {votes.avec.adopte ? <CheckCircle2 size={13} aria-hidden /> : <XCircle size={13} aria-hidden />}
                  {votes.avec.adopte ? 'Adopté' : 'Rejeté'}
                </span>
                <span className="text-xs text-teal-50/90">
                  {votes.avec.nbLotsPour} {votes.avec.nbLotsPour > 1 ? 'lots' : 'lot'} sur {votes.avec.nbLots}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            <div className="relative">
              <div className="grid grid-cols-[92px_minmax(0,1fr)] items-center gap-2 text-xs font-semibold text-slate-600 sm:grid-cols-[110px_minmax(0,1fr)]">
                <span>Sans</span>
                <BarreVotes pour={votes.sans.pour} total={total} couleur="bg-slate-400" libelle={`Sans argumentaire : ${votes.sans.pour} tantièmes pour sur ${total}`} />
                <span className="text-teal-700">Avec CasaScore</span>
                <BarreVotes pour={votes.avec.pour} total={total} couleur="bg-gradient-to-r from-teal-500 to-emerald-500" libelle={`Avec CasaScore : ${votes.avec.pour} tantièmes pour sur ${total}`} />
              </div>
              {/* Seuil de la majorité de l'article 25 */}
              <div className="pointer-events-none absolute inset-y-[-6px] left-[100px] right-0 sm:left-[118px]" aria-hidden>
                <div className="absolute inset-y-0 border-l-2 border-dashed border-slate-700" style={{ left: `${seuilPct}%` }} />
              </div>
            </div>
            <p className="flex flex-wrap items-center gap-1 pl-[100px] text-xs text-slate-600 sm:pl-[118px]">
              <span className="font-semibold text-slate-800">Majorité : plus de {seuil}/{total}</span>
              <InfoBulle texte={DEFINITIONS.article25} />
            </p>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            Simulation du moteur CasaScore : chaque voisin compare ce qu’il gagne à ce qu’on lui demande de payer. Sans explication, personne ne vote pour. Avec les
            chiffres de <strong className="font-semibold text-slate-800">son</strong> logement, le projet passe.
          </p>
        </div>

        {/* Carte des votes, logement par logement */}
        <div className="border-t border-slate-200 bg-gradient-to-b from-slate-50 to-white p-4 sm:p-6 lg:border-l lg:border-t-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">Carte des votes</p>
            <Segmented
              ariaLabel="Afficher les votes"
              taille="sm"
              valeur={vue}
              onChange={setVue}
              options={[
                { valeur: 'sans', libelle: 'Sans' },
                { valeur: 'avec', libelle: 'Avec CasaScore' },
              ]}
            />
          </div>
          <div className="mx-auto mt-4 w-full max-w-[260px]" role="group" aria-label={`Carte des votes probables par logement, ${vue === 'avec' ? 'avec' : 'sans'} argumentaire`}>
            {/* Toit-terrasse avec acrotère */}
            <div className="mx-[-6px] h-2 rounded-t-md bg-slate-700" aria-hidden />
            <div className="space-y-1 rounded-b-sm bg-slate-200 p-1.5">
              {etages.map((etage) => (
                <div key={etage} className="grid grid-cols-3 gap-1">
                  {[0, 1, 2].map((col) => {
                    const lot = lots.find((l) => l.etage === etage && l.colonne === col)
                    if (!lot) return <span key={col} className="h-8 rounded bg-slate-300/60" aria-hidden />
                    const estMaya = lot.id === lotMayaId
                    const vote = resultat.lots.find((v) => v.lotId === lot.id)
                    const st = statutVote(vote)
                    const c = COULEURS_VOTE[st]
                    const actif = lot.id === lotSelectionne
                    const index = (niveaux - etage) * 3 + col
                    return (
                      <button
                        key={col}
                        type="button"
                        disabled={estMaya}
                        onClick={() => onSelect(lot.id)}
                        aria-label={`${lot.numero}, ${lot.nom}${estMaya ? ' (vous)' : ''} : ${LIBELLES_VOTE[st].toLowerCase()}`}
                        title={`${lot.numero} · ${lot.nom} · ${LIBELLES_VOTE[st]}`}
                        className={cx(
                          'relative h-8 rounded text-[11px] font-bold transition-all duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1',
                          c.fond,
                          c.texte,
                          actif && 'z-10 scale-110 shadow-md ring-2 ring-slate-900 ring-offset-1',
                          estMaya ? 'cursor-default ring-2 ring-inset ring-white/80' : 'hover:brightness-110',
                        )}
                        style={{ transitionDelay: `${index * 25}ms` }}
                      >
                        {estMaya ? 'Vous' : lot.numero}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
            <div className="mx-[-14px] h-1.5 rounded-full bg-emerald-800/70" aria-hidden />
          </div>
          <ul className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-slate-600">
            {(['pour', 'hesitant', 'contre'] as StatutVote[]).map((s) => (
              <li key={s} className="inline-flex items-center gap-1.5">
                <span className={cx('h-2.5 w-2.5 rounded-sm', COULEURS_VOTE[s].point)} aria-hidden />
                {LIBELLES_VOTE[s]} <span className="font-semibold tabular-nums text-slate-800">{compte[s]}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
