/**
 * Onglets des 4 scénarios climatiques (SCENARIOS de data.ts), avec le score de risque de l'année choisie
 * (interpolé en continu avec la barre des années). Variante sombre pour la vue technique.
 */
import { SCENARIOS } from '../../data'
import { niveauRisque } from '../../engine'
import type { Risques, Scenario } from '../../types'
import { couleurRisque, cx } from '../../ui'
import { CLE_RISQUE } from './calculs'

export default function OngletsScenario({
  scenario,
  onChange,
  scores,
  sombre = false,
}: {
  scenario: Scenario
  onChange: (s: Scenario) => void
  scores: Risques
  sombre?: boolean
}) {
  return (
    <div role="radiogroup" aria-label="Scénario climatique" className="grid grid-cols-2 gap-2">
      {SCENARIOS.map((s) => {
        const actif = s.id === scenario
        const v = Math.round(scores[CLE_RISQUE[s.id]])
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={actif}
            onClick={() => onChange(s.id)}
            className={cx(
              'group flex min-w-0 items-center gap-2 rounded-2xl px-2.5 py-2 text-left transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
              sombre
                ? actif
                  ? 'bg-white/[0.12] ring-2 ring-[#ff3d7f]'
                  : 'bg-white/[0.04] ring-1 ring-white/10 hover:bg-white/[0.08] hover:ring-white/25'
                : actif
                  ? 'bg-white shadow-carte ring-2'
                  : 'bg-white/70 ring-1 ring-slate-200 hover:bg-white hover:ring-slate-300',
            )}
            style={!sombre && actif ? { boxShadow: `0 0 0 2px ${s.couleur}, 0 4px 16px rgba(46, 43, 40,.08)`, background: `${s.couleur}12` } : undefined}
          >
            <span
              className={cx(
                'grid h-8 w-8 shrink-0 place-items-center rounded-xl text-lg transition group-hover:scale-105',
                sombre ? 'bg-white/10 ring-1 ring-white/15' : 'bg-white shadow-sm ring-1 ring-slate-200',
              )}
              aria-hidden
            >
              {s.emoji}
            </span>
            <span className="min-w-0">
              <span className={cx('block truncate text-sm font-semibold leading-tight', sombre ? 'text-white' : 'text-slate-900')}>{s.nom}</span>
              <span className={cx('mt-1 flex items-center gap-1 whitespace-nowrap text-xs tabular-nums', sombre ? 'text-white/70' : 'text-slate-600')}>
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: couleurRisque(v) }} aria-hidden />
                <span className="sr-only">Risque </span>
                {v}/100 · {niveauRisque(v)}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
