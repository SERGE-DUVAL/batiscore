/**
 * Panneau de la vue « Points faibles » (style plan technique) : bouton « Voir l'état de l'immeuble », scénarios,
 * zones de turbulence de l'année choisie (leur intensité suit la barre des années ; un clic ouvre la fiche)
 * et légende du plan (structure menthe, en faute rose-rouge, zone de turbulence fluo).
 */
import { ArrowRight, CheckCircle2, Eye, ScanLine } from 'lucide-react'
import { lien } from '../../router'
import { PLAN, type FicheFaille, type ZoneTurbulence } from '../../three/contrat'
import type { Risques, Scenario } from '../../types'
import { cx, Montant } from '../../ui'
import { anneeAffichee, couleurIntensite, SEUIL_ZONE_ACTIVE } from './calculs'
import OngletsScenario from './OngletsScenario'

function Trait({ couleur, pointille = false }: { couleur: string; pointille?: boolean }) {
  return <span className="inline-block h-0 w-5 shrink-0" style={{ borderTop: `2px ${pointille ? 'dashed' : 'solid'} ${couleur}` }} aria-hidden />
}

export default function PanneauPointsFaibles({
  annee,
  scenario,
  onScenario,
  scores,
  zones,
  onOuvrir,
  onVoirEtat,
  isolantAbsent,
  apres,
}: {
  annee: number
  scenario: Scenario
  onScenario: (s: Scenario) => void
  scores: Risques
  zones: ZoneTurbulence[]
  onOuvrir: (f: FicheFaille) => void
  onVoirEtat: () => void
  isolantAbsent: boolean
  apres: boolean
}) {
  const an = anneeAffichee(annee)
  const triees = [...zones].sort((a, b) => b.intensite - a.intensite)
  const actives = zones.filter((z) => z.intensite >= SEUIL_ZONE_ACTIVE).length

  return (
    <section
      aria-label="Points faibles de l’immeuble"
      className="overflow-hidden rounded-2xl bg-gradient-to-br from-plan-fond to-plan-fond2 p-4 text-white shadow-carte ring-1 ring-white/10 sm:p-5"
    >
      <button
        type="button"
        onClick={onVoirEtat}
        className="group mb-4 hidden w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left text-slate-900 shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-plan-menthe focus-visible:ring-offset-2 focus-visible:ring-offset-plan-fond lg:flex"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
          <Eye size={20} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[15px] font-bold leading-tight">Voir l’état de l’immeuble en {an}</span>
          <span className="block text-xs text-slate-600">Ses vraies couleurs, avec l’usure de l’année : fissures, peinture, humidité…</span>
        </span>
        <ArrowRight size={18} className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden />
      </button>

      <OngletsScenario scenario={scenario} onChange={onScenario} scores={scores} sombre />

      <div className="mt-4 flex items-baseline justify-between gap-2">
        <h2 className="font-display text-base font-bold leading-tight">Zones de turbulence en {an}</h2>
        <span className="shrink-0 rounded-full bg-[#ff1f5a]/20 px-2 py-0.5 text-xs font-bold tabular-nums text-[#ff7fa6] ring-1 ring-inset ring-[#ff3d7f]/40">
          {actives} active{actives > 1 ? 's' : ''}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-white/65">Elles grossissent au fil des années. Cliquez pour voir le coût et la solution.</p>

      <ul className="mt-3 space-y-2">
        {triees.map((z) => {
          const pctZone = Math.round(z.intensite * 100)
          const c = couleurIntensite(z.intensite)
          const forte = z.intensite >= SEUIL_ZONE_ACTIVE
          return (
            <li key={z.id}>
              <button
                type="button"
                onClick={() => onOuvrir(z)}
                className="group flex w-full items-start gap-3 rounded-xl bg-white/[0.05] p-2.5 text-left ring-1 ring-inset ring-white/10 transition hover:bg-white/[0.1] hover:ring-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-plan-menthe"
              >
                <span className="relative mt-1 grid h-4 w-4 shrink-0 place-items-center" aria-hidden>
                  {forte && !z.corrige && <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ background: c }} />}
                  <span
                    className="relative h-3 w-3 rounded-full"
                    style={{ background: z.corrige ? PLAN.vertTravaux : c, boxShadow: `0 0 10px ${z.corrige ? PLAN.vertTravaux : c}` }}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold leading-snug text-white">{z.titre}</span>
                    <span className="shrink-0 text-xs font-bold tabular-nums" style={{ color: z.corrige ? PLAN.vertTravaux : c }}>
                      {pctZone} %
                    </span>
                  </span>
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
                    <span
                      className="jm-jauge block h-full rounded-full"
                      style={{ width: `${Math.max(2, pctZone)}%`, background: z.corrige ? PLAN.vertTravaux : `linear-gradient(90deg, ${PLAN.menthe}, ${c})` }}
                    />
                  </span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-white/75">
                    {z.corrige ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#7CFC9A]">
                        <CheckCircle2 size={13} aria-hidden /> Corrigé par le plan de travaux
                      </span>
                    ) : (
                      <>
                        {z.coutSiArrive !== null && (
                          <span>
                            Si ça arrive : <Montant valeur={z.coutSiArrive} sombre className="font-semibold text-[#ff9ec0]" />
                          </span>
                        )}
                        {z.prixSolution !== null && (
                          <span>
                            Solution : <Montant valeur={z.prixSolution} sombre className="font-semibold text-plan-menthe" />
                          </span>
                        )}
                      </>
                    )}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
        {triees.length === 0 && <li className="rounded-xl bg-white/[0.05] p-3 text-sm text-white/75">Aucune zone de turbulence pour ce scénario.</li>}
      </ul>

      {scenario === 'secheresse' && (
        <a
          href={lien('fissures')}
          className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-plan-menthe"
        >
          <ScanLine size={16} aria-hidden /> Scanner une fissure
        </a>
      )}

      <div className="mt-4 border-t border-white/10 pt-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/55">Comment lire le plan</p>
        <ul className="grid grid-cols-1 gap-1.5 text-xs text-white/85 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <li className="flex items-center gap-2">
            <Trait couleur={PLAN.menthe} /> Structure saine
          </li>
          <li className="flex items-center gap-2">
            <Trait couleur={PLAN.rose} /> Élément en faute
          </li>
          <li className="flex items-center gap-2">
            <span
              className="inline-block h-3.5 w-5 shrink-0 rounded-full"
              style={{ background: `radial-gradient(circle, #ffe3f0 0%, ${PLAN.coeur} 32%, ${PLAN.roseClair} 55%, ${PLAN.halo} 75%, transparent 100%)` }}
              aria-hidden
            />
            Zone de turbulence (cliquez sa pastille)
          </li>
          {isolantAbsent && (
            <li className="flex items-center gap-2">
              <Trait couleur="#ff5d6c" pointille /> Isolant absent
            </li>
          )}
          {apres && (
            <li className="flex items-center gap-2">
              <Trait couleur={PLAN.vertTravaux} /> Travaux du plan
            </li>
          )}
        </ul>
        <p className={cx('mt-2.5 text-xs text-white/60')}>Astuce : cliquez une couche de la 3D pour l’isoler, cliquez dans le vide pour tout réafficher.</p>
      </div>
    </section>
  )
}
