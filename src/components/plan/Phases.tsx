/**
 * Le phasage du plan en 3 étapes (cahier § 4.3, colonne « Phase » ; § 7 point 5) :
 * le montant de chaque phase vient de budget().parPhase (travaux collectifs + petits travaux de tous les logements).
 */
import { Check } from 'lucide-react'
import { PHASES, SOLUTIONS } from '../../data'
import { estApplicable } from '../../engine'
import type { Budget, Immeuble, SolutionId } from '../../types'
import { cx } from '../../ui'
import { MontantAnime } from './communs'

const NUMEROS = [1, 2, 3] as const

/** « Phase 1 — Tout de suite » → « Tout de suite ». */
function titreCourt(titre: string): string {
  const morceaux = titre.split('—')
  return (morceaux[1] ?? titre).trim()
}

export function FrisePhases({ b, travaux, bud }: { b: Immeuble; travaux: SolutionId[]; bud: Budget }) {
  const retenu = new Set(travaux)
  return (
    <ol className="grid gap-3 md:grid-cols-3" aria-label="Phasage du plan en 3 étapes">
      {NUMEROS.map((n) => {
        const phase = PHASES[n]
        const dePhase = SOLUTIONS.filter((s) => s.phase === n)
        const retenues = dePhase.filter((s) => retenu.has(s.id))
        const collectives = dePhase.filter((s) => s.categorie === 'collectif' && (retenu.has(s.id) || estApplicable(s.id, b)))
        const petites = retenues.filter((s) => s.categorie !== 'collectif').length
        const vide = retenues.length === 0
        return (
          <li
            key={n}
            className={cx(
              'relative flex flex-col rounded-2xl p-4 ring-1 ring-inset transition',
              vide ? 'bg-slate-50 ring-slate-200' : 'bg-white shadow-carte ring-slate-200/80',
            )}
          >
            <div className="flex items-start gap-3">
              <span
                className={cx(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-base font-bold',
                  vide ? 'bg-slate-200 text-slate-500' : 'bg-teal-600 text-white shadow-sm',
                )}
                aria-hidden
              >
                {n}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">Phase {n}</p>
                <p className="font-display text-base font-bold leading-tight text-slate-900">{titreCourt(phase.titre)}</p>
                <p className="mt-0.5 text-xs text-slate-500">{phase.sousTitre}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              {vide ? (
                <span className="text-sm font-semibold text-slate-500">Rien de retenu pour l’instant</span>
              ) : (
                <>
                  <MontantAnime valeur={bud.parPhase[n]} className="font-display text-xl font-bold text-slate-900" />
                  <span className="text-xs text-slate-500">
                    · {retenues.length} solution{retenues.length > 1 ? 's' : ''}
                  </span>
                </>
              )}
            </div>
            {(collectives.length > 0 || petites > 0) && (
              <ul className="mt-2.5 flex flex-wrap gap-1.5">
                {collectives.map((s) => {
                  const ok = retenu.has(s.id)
                  return (
                    <li
                      key={s.id}
                      className={cx(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                        ok ? 'border border-teal-200 bg-teal-50 text-teal-800' : 'border border-dashed border-slate-300 text-slate-500',
                      )}
                      title={ok ? 'Retenu dans le plan' : 'Possible, non retenu'}
                    >
                      {ok && <Check size={11} strokeWidth={3} aria-hidden />}
                      {s.court}
                      {!ok && <span className="sr-only"> (non retenu)</span>}
                    </li>
                  )
                })}
                {petites > 0 && (
                  <li className="inline-flex items-center rounded-full border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    + {petites} geste{petites > 1 ? 's' : ''} et petits travaux
                  </li>
                )}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}
