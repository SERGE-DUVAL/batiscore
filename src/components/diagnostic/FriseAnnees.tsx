/**
 * Frise 2025 / 2030 / 2050 (cahier § 7.3) : la lettre et le score de chaque échéance, l'année choisie
 * (partagée avec le jumeau 3D) et, si l'immeuble change de lettre, le repère de bascule (« E vers 2039 »).
 */
import { ANNEES } from '../../data'
import { COULEURS_LETTRES, lettre, type Bascule } from '../../engine'
import type { Annee } from '../../types'
import { cx, PastilleLettre } from '../../ui'

/** Position horizontale (0–1) d'une année civile sur la frise : 3 colonnes égales, interpolation dans chaque intervalle. */
function position(an: number): number {
  const y = Math.min(2050, Math.max(2025, an))
  return y <= 2030 ? 1 / 6 + ((y - 2025) / 5) * (1 / 3) : 1 / 2 + ((y - 2030) / 20) * (1 / 3)
}

export default function FriseAnnees({
  scores,
  annee,
  onChange,
  bascule,
}: {
  scores: Record<Annee, number>
  annee: Annee
  onChange: (a: Annee) => void
  bascule: Bascule | null
}) {
  const couleurs = ANNEES.map((an) => COULEURS_LETTRES[lettre(scores[an])])
  return (
    <div>
      <div className="relative" role="radiogroup" aria-label="Année de projection du score">
        <div
          aria-hidden
          className="absolute left-[16.67%] right-[16.67%] top-[47px] h-1.5 rounded-full"
          style={{ background: `linear-gradient(90deg, ${couleurs[0]}, ${couleurs[1]} 50%, ${couleurs[2]})` }}
        />
        {bascule && (
          <span
            aria-hidden
            className="absolute top-[43px] h-3.5 w-3.5 -translate-x-1/2 rotate-45 rounded-[3px] bg-white shadow ring-[3px]"
            style={{ left: `${position(bascule.annee) * 100}%`, ['--tw-ring-color' as string]: COULEURS_LETTRES[bascule.vers] }}
          />
        )}
        <div className="relative grid grid-cols-3">
          {ANNEES.map((an) => {
            const actif = an === annee
            const l = lettre(scores[an])
            return (
              <button
                key={an}
                type="button"
                role="radio"
                aria-checked={actif}
                aria-label={`${an} : note ${l}, score ${Math.round(scores[an])} sur 100`}
                onClick={() => onChange(an)}
                className="group flex flex-col items-center rounded-2xl px-1 pb-1.5 pt-0.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                <span className={cx('text-sm font-bold tabular-nums transition-colors', actif ? 'text-slate-900' : 'text-slate-500 group-hover:text-slate-700')}>{an}</span>
                <span className="mt-1.5 grid h-11 place-items-center">
                  <PastilleLettre
                    lettre={l}
                    taille={actif ? 44 : 34}
                    className={cx('shadow-sm ring-4 ring-white transition-all duration-300', actif ? 'shadow-lg' : 'opacity-80 group-hover:opacity-100')}
                  />
                </span>
                <span className={cx('mt-1.5 text-xs tabular-nums', actif ? 'font-semibold text-slate-800' : 'text-slate-500')}>
                  score {Math.round(scores[an])}
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="relative h-6">
        {bascule && (
          <span
            className="absolute top-0.5 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200"
            style={{ left: `${position(bascule.annee) * 100}%` }}
          >
            <span className="h-2 w-2 rotate-45 rounded-[2px]" style={{ background: COULEURS_LETTRES[bascule.vers] }} aria-hidden />
            {bascule.vers} vers {bascule.annee}
          </span>
        )}
      </div>
    </div>
  )
}
