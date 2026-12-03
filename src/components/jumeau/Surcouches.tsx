/**
 * Commandes et repères posés sur la 3D : invitation de l'arrivée (« Cliquez sur l'immeuble… »), cible qui pulse,
 * interrupteur Avant / Après travaux et légende des couleurs de la vue Climat.
 */
import { MousePointerClick, ScanSearch } from 'lucide-react'
import { LEGENDES } from '../../three/contrat'
import type { Scenario } from '../../types'
import { cx } from '../../ui'

/** Grande invitation de l'arrivée, qui pulse ; le bouton fait la même chose qu'un clic sur l'immeuble. */
export function InvitationArrivee({ onClick }: { onClick: () => void }) {
  return (
    <div className="jm-flotte pointer-events-none absolute inset-x-2 top-2 z-20 flex justify-center sm:inset-x-3 sm:top-3">
      <div className="jm-appel pointer-events-auto flex max-w-full items-center gap-2 rounded-2xl bg-slate-900/85 py-1.5 pl-3 pr-1.5 text-white ring-1 ring-white/15 backdrop-blur-md sm:gap-3 sm:py-2 sm:pl-4 sm:pr-2">
        <span className="relative hidden h-2.5 w-2.5 shrink-0 sm:block" aria-hidden>
          <span className="absolute inset-0 animate-ping rounded-full bg-[#ff3d7f]" />
          <span className="absolute inset-0 rounded-full bg-[#ff1f5a]" />
        </span>
        <p className="min-w-0 text-[13px] font-semibold leading-snug sm:text-[15px]">
          <span className="sm:hidden">Touchez l’immeuble : ses points faibles</span>
          <span className="hidden sm:inline">Cliquez sur l’immeuble pour voir ses points faibles</span>
        </p>
        <button
          type="button"
          onClick={onClick}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#ff1f5a] px-2.5 py-1.5 text-[13px] font-bold text-white shadow-md transition hover:bg-[#ff3d7f] focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 sm:px-3 sm:py-2 sm:text-sm"
        >
          <ScanSearch size={16} aria-hidden />
          <span className="hidden sm:inline">Voir les points faibles</span>
          <span className="sm:hidden">Voir</span>
        </button>
      </div>
    </div>
  )
}

/** Cible qui pulse au centre de l'immeuble (n'intercepte pas les clics : ils vont à la 3D). */
export function CibleClic() {
  return (
    <div className="pointer-events-none absolute left-1/2 top-[56%] z-[15] h-0 w-0" aria-hidden>
      <span className="jm-cible" />
      <span className="jm-cible jm-cible-2" />
      <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-slate-900 shadow-lg ring-1 ring-black/10">
        <MousePointerClick size={20} />
      </span>
    </div>
  )
}

/** Interrupteur Avant / Après travaux posé sur la 3D. */
export function AvantApres({
  apres,
  onChange,
  possible,
  sombre = false,
}: {
  apres: boolean
  onChange: (v: boolean) => void
  possible: boolean
  sombre?: boolean
}) {
  const base =
    'rounded-xl px-2.5 py-1.5 text-[13px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:px-3 sm:text-sm'
  const inactif = sombre ? 'text-white/75 hover:bg-white/10 hover:text-white' : 'text-slate-700 hover:bg-white'
  return (
    <div
      role="radiogroup"
      aria-label="Avant ou après les travaux"
      className={cx(
        'inline-flex rounded-2xl p-1 shadow-lg ring-1 backdrop-blur-md',
        sombre ? 'bg-[#0E1B2D]/75 ring-white/15' : 'bg-white/90 ring-black/5',
      )}
    >
      <button
        type="button"
        role="radio"
        aria-checked={!apres}
        onClick={() => onChange(false)}
        className={cx(base, !apres ? (sombre ? 'bg-white text-slate-900 shadow' : 'bg-slate-900 text-white shadow') : inactif)}
      >
        Avant<span className="hidden lg:inline"> travaux</span>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={apres}
        disabled={!possible}
        title={possible ? 'Voir l’immeuble avec le plan de travaux' : 'Aucun travail dans le plan pour l’instant'}
        onClick={() => onChange(true)}
        className={cx(base, apres ? 'bg-teal-500 text-white shadow' : inactif, !possible && 'cursor-not-allowed opacity-50')}
      >
        Après<span className="hidden lg:inline"> travaux</span>
      </button>
    </div>
  )
}

/** Légende des couleurs des logements (vue Climat) : posée sur la 3D, ou en carte pleine largeur sous la 3D (mobile). */
export function LegendeCouleurs({ scenario, className, pleineLargeur = false }: { scenario: Scenario; className?: string; pleineLargeur?: boolean }) {
  const leg = LEGENDES[scenario]
  const arrets = leg.arrets.map(([v, c]) => `${c} ${(((v - leg.min) / (leg.max - leg.min)) * 100).toFixed(1)}%`).join(', ')
  return (
    <div
      role="img"
      aria-label={`Légende des couleurs : ${leg.titre}, de ${leg.libelleMin} à ${leg.libelleMax}`}
      className={cx(
        'pointer-events-none rounded-2xl px-3 py-2',
        pleineLargeur ? 'w-full bg-white shadow-carte ring-1 ring-slate-200/80' : 'w-[min(15rem,calc(100vw-6rem))] bg-white/90 shadow-lg ring-1 ring-black/5 backdrop-blur',
        className,
      )}
    >
      <p className="text-[11px] font-semibold leading-tight text-slate-800">{leg.titre}</p>
      <div className="mt-1.5 h-2.5 rounded-full ring-1 ring-black/10" style={{ background: `linear-gradient(90deg, ${arrets})` }} />
      <div className="mt-1 flex justify-between text-[10px] font-semibold tabular-nums text-slate-600">
        <span>{leg.libelleMin}</span>
        <span>{leg.libelleMax}</span>
      </div>
    </div>
  )
}
