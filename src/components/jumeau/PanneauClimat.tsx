/**
 * Panneau de la vue « Climat » : scénarios (canicule, grand froid, sécheresse, orage) avec leur risque de l'année
 * choisie et points de faille du scénario (pastilles rouges « ! » de la 3D), qui ouvrent leur fiche.
 */
import { ChevronRight, ScanLine } from 'lucide-react'
import { lien } from '../../router'
import type { FicheFaille } from '../../three/contrat'
import type { Risques, Scenario } from '../../types'
import { BadgeProvenance, cx, LienBouton, Montant } from '../../ui'
import { anneeAffichee } from './calculs'
import OngletsScenario from './OngletsScenario'

export default function PanneauClimat({
  annee,
  scenario,
  onScenario,
  scores,
  failles,
  onOuvrir,
}: {
  annee: number
  scenario: Scenario
  onScenario: (s: Scenario) => void
  scores: Risques
  failles: FicheFaille[]
  onOuvrir: (f: FicheFaille) => void
}) {
  const an = anneeAffichee(annee)
  return (
    <section aria-label="Scénarios climatiques" className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-orange-700">Climat · risques en {an}</p>
      <div className="mt-2">
        <OngletsScenario scenario={scenario} onChange={onScenario} scores={scores} />
      </div>
      <h2 className="mt-4 font-display text-base font-bold text-slate-900">Points de faille</h2>
      <p className="mt-0.5 text-sm text-slate-600">Les pastilles « ! » de la 3D. Cliquez pour voir le coût et la solution.</p>
      {failles.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">Aucun point de faille pour ce scénario.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {failles.map((f) => {
            const mesure = f.id.startsWith('mesure-')
            return (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => onOuvrir(f)}
                  className="group flex w-full items-start gap-3 rounded-xl p-2.5 text-left ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 hover:ring-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <span
                    className={cx(
                      'mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-extrabold text-white shadow-sm transition group-hover:scale-110',
                      f.corrige ? 'bg-emerald-500' : mesure ? 'bg-amber-500' : 'bg-red-600',
                    )}
                    aria-hidden
                  >
                    {f.corrige ? '✓' : '!'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug text-slate-900">
                      {f.titre}
                      {f.corrige && <span className="ml-1.5 text-xs font-semibold text-emerald-700">corrigé</span>}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                      {f.coutSiArrive !== null && (
                        <span>
                          Si ça arrive : <Montant valeur={f.coutSiArrive} className="font-semibold text-red-700" />
                        </span>
                      )}
                      {f.prixSolution !== null && (
                        <span>
                          Solution : <Montant valeur={f.prixSolution} className="font-semibold text-teal-700" />
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block">
                      <BadgeProvenance p={f.provenance} compact />
                    </span>
                  </span>
                  <ChevronRight size={16} className="mt-1 shrink-0 text-slate-400 transition group-hover:translate-x-0.5" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {scenario === 'secheresse' && (
        <LienBouton href={lien('fissures')} variante="secondaire" className="mt-3 w-full" icone={<ScanLine size={16} />}>
          Scanner une fissure
        </LienBouton>
      )}
    </section>
  )
}
