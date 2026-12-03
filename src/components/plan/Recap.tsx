/**
 * Récapitulatif « collant » du plan : il reste visible en bas de l'écran pendant qu'on coche les solutions,
 * pour voir les totaux bouger en direct (position: sticky dans la section des solutions).
 */
import type { ReactNode } from 'react'
import type { Lettre } from '../../types'
import { cx } from '../../ui'
import { MontantAnime, PassageLettres } from './communs'

function Element({ libelle, children, className }: { libelle: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cx('min-w-0', className)}>
      <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-white/60">{libelle}</p>
      <div className="mt-0.5 text-sm font-bold leading-tight sm:text-base">{children}</div>
    </div>
  )
}

export function RecapCollant({
  collectif,
  aides,
  net,
  coutLot,
  prenom,
  lettreAvant,
  lettreApres,
}: {
  collectif: number
  aides: number
  net: number
  coutLot: number | null
  prenom: string
  lettreAvant: Lettre
  lettreApres: Lettre
}) {
  return (
    <div className="pointer-events-none sticky bottom-2 z-30 mt-5 sm:bottom-4" aria-live="polite">
      <div className="pointer-events-auto mx-auto flex max-w-5xl items-center gap-3 rounded-2xl bg-slate-900/95 px-3 py-2.5 text-white shadow-flottant ring-1 ring-white/10 backdrop-blur sm:gap-6 sm:px-5 sm:py-3">
        <Element libelle="Travaux collectifs" className="hidden md:block">
          <MontantAnime valeur={collectif} sombre className="font-display" />
        </Element>
        <Element libelle="Aides" className="hidden md:block">
          <MontantAnime valeur={aides} signe={aides > 0.5 ? '−' : undefined} sombre className="font-display text-lime-300" />
        </Element>
        <Element libelle="Net à répartir">
          <MontantAnime valeur={net} sombre className="font-display text-teal-300" />
        </Element>
        {coutLot !== null && (
          <Element libelle={`Pour ${prenom}`} className="hidden min-[400px]:block">
            <MontantAnime valeur={coutLot} sombre className="font-display" />
          </Element>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-white/60 lg:inline">Note 2025</span>
          <PassageLettres avant={lettreAvant} apres={lettreApres} taille={30} sombre />
        </div>
      </div>
    </div>
  )
}
