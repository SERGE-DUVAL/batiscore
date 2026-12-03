/**
 * Mini-aperçu 3D de l'accueil (cahier § 7.1) : l'immeuble courant tourne lentement et passe d'un scénario
 * à l'autre (canicule, grand froid, fissures, orage), avec une carte « score A–E » en surimpression.
 * La 3D est chargée en différé (Lazy3D) : la page s'affiche avant three.js.
 */
import { Rotate3d } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { SCENARIOS } from '../../data'
import { lettre, scoreGlobal } from '../../engine'
import { useImmeuble } from '../../hooks'
import { Building3DLazy } from '../../three/Lazy3D'
import type { Scenario } from '../../types'
import { cx, EchelleLettres, PastilleLettre } from '../../ui'

const DUREE_SCENARIO_MS = 5200

/** L'utilisateur a demandé à limiter les animations (réglage du système). */
export function useMouvementReduit(): boolean {
  const [reduit, setReduit] = useState(() => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch {
      return false
    }
  })
  useEffect(() => {
    try {
      const m = window.matchMedia('(prefers-reduced-motion: reduce)')
      const f = () => setReduit(m.matches)
      m.addEventListener('change', f)
      return () => m.removeEventListener('change', f)
    } catch {
      return undefined
    }
  }, [])
  return reduit
}

export default function ApercuJumeau() {
  const { b, lots, travaux } = useImmeuble()
  const reduit = useMouvementReduit()
  const [scenario, setScenario] = useState<Scenario>('canicule')
  const [auto, setAuto] = useState(true)

  useEffect(() => {
    if (!auto || reduit) return
    const t = window.setInterval(() => {
      setScenario((s) => SCENARIOS[(SCENARIOS.findIndex((x) => x.id === s) + 1) % SCENARIOS.length].id)
    }, DUREE_SCENARIO_MS)
    return () => window.clearInterval(t)
  }, [auto, reduit])

  const { l2025, l2050 } = useMemo(() => ({ l2025: lettre(scoreGlobal(b, 2025)), l2050: lettre(scoreGlobal(b, 2050)) }), [b])
  const sc = SCENARIOS.find((s) => s.id === scenario) ?? SCENARIOS[0]

  return (
    <div className="relative">
      {/* Halo derrière la carte */}
      <div aria-hidden className="absolute -inset-3 rounded-[36px] bg-gradient-to-br from-orange-400/30 via-teal-300/10 to-glacier-400/30 blur-2xl" />
      <figure className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-slate-200 to-slate-100 shadow-2xl shadow-black/40 ring-1 ring-white/20">
        {/* La scène est décorative ici : pas d'interaction (le défilement de la page reste libre sur mobile).
            « inert » la retire aussi du clavier et des lecteurs d'écran, même si la 3D affiche un message d'erreur. */}
        <div className="pointer-events-none select-none" inert>
          <Building3DLazy
            mini
            rotationAuto={!reduit}
            immeuble={b}
            lots={lots}
            scenario={scenario}
            annee={2050}
            apresTravaux={false}
            travaux={travaux}
            afficherValeurs={false}
            lotSelectionne={null}
            className="h-[310px] w-full sm:h-[400px] lg:h-[470px]"
          />
        </div>

        {/* Carte score A–E */}
        <div className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] rounded-2xl bg-white/95 p-2.5 shadow-lg ring-1 ring-slate-900/5 sm:left-4 sm:top-4 sm:p-3">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500">Score climat · {b.adresse}</p>
          <EchelleLettres lettre={l2025} compacte className="mt-1.5" libelle={`Score climat de ${b.adresse} aujourd’hui`} />
          <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <PastilleLettre lettre={l2025} taille={18} /> aujourd’hui
            <span className="text-slate-400" aria-hidden>
              →
            </span>
            <PastilleLettre lettre={l2050} taille={18} /> en 2050
          </p>
        </div>

        {/* Étiquette « jumeau 3D » */}
        <div className="absolute right-3 top-3 hidden items-center gap-1.5 rounded-full bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white sm:right-4 sm:top-4 sm:flex">
          <Rotate3d size={13} aria-hidden /> Jumeau 3D · 2050
        </div>

        {/* Scénarios */}
        <figcaption className="absolute inset-x-0 bottom-0 flex flex-wrap justify-center gap-1.5 p-3">
          <span className="sr-only">Scénario affiché : {sc.nom}, climat 2050.</span>
          {SCENARIOS.map((s) => {
            const actif = s.id === scenario
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={actif}
                onClick={() => {
                  setScenario(s.id)
                  setAuto(false)
                }}
                className={cx(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold shadow-sm ring-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400',
                  actif ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white/90 text-slate-700 ring-slate-900/10 hover:bg-white',
                )}
              >
                <span aria-hidden>{s.emoji}</span>
                {s.court}
              </button>
            )
          })}
        </figcaption>
      </figure>
    </div>
  )
}
