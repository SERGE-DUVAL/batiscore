/**
 * Bloc « Affiner mon score » (cahier § 7.3) : DPE déclaré (A à G) et cases « photo » (toit sombre, pas de volets,
 * fissure visible). Chaque précision met à jour le diagnostic et augmente l'indice de confiance.
 */
import { ArrowRight, Camera, ScanLine, SlidersHorizontal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { nombre } from '../../format'
import { lien } from '../../router'
import { useBatiScore } from '../../store'
import type { Dpe, Immeuble } from '../../types'
import { BadgeProvenance, BarreProgression, CaseACocher, cx, DEFINITIONS, InfoBulle } from '../../ui'

const LETTRES_DPE: Dpe[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G']

/** Couleurs officielles de l'étiquette DPE, avec un texte lisible (contraste AA). */
const COULEURS_DPE: Record<Dpe, { fond: string; texte: string }> = {
  A: { fond: '#009C6D', texte: '#0f172a' },
  B: { fond: '#52B153', texte: '#0f172a' },
  C: { fond: '#78BD76', texte: '#0f172a' },
  D: { fond: '#F4E70F', texte: '#0f172a' },
  E: { fond: '#F0B40F', texte: '#0f172a' },
  F: { fond: '#EB8235', texte: '#0f172a' },
  G: { fond: '#D7221F', texte: '#ffffff' },
}

export default function AffinerScore({ b, confiance, nbSources }: { b: Immeuble; confiance: number; nbSources: number }) {
  const affinage = useBatiScore((s) => s.affinage)
  const setAffinage = useBatiScore((s) => s.setAffinage)

  // Petite bulle « +8 points » quand la confiance augmente.
  const precedente = useRef(confiance)
  const [delta, setDelta] = useState<number | null>(null)
  useEffect(() => {
    const d = confiance - precedente.current
    precedente.current = confiance
    if (d === 0) return undefined
    setDelta(d)
    const t = window.setTimeout(() => setDelta(null), 1800)
    return () => window.clearTimeout(t)
  }, [confiance])

  const declare = affinage.dpe
  return (
    <section id="affiner" className="scroll-mt-24 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-5" aria-labelledby="titre-affiner">
      <header className="flex items-start gap-2">
        <span className="mt-0.5 text-teal-600" aria-hidden>
          <SlidersHorizontal size={18} />
        </span>
        <div>
          <h3 id="titre-affiner" className="font-display text-base font-semibold text-slate-900 sm:text-lg">
            Affiner mon score
          </h3>
          <p className="text-sm text-slate-500">Vous connaissez votre immeuble : chaque précision rend le diagnostic plus fiable.</p>
        </div>
      </header>

      {/* DPE */}
      <div className="mt-4">
        <p className="flex items-center gap-1 text-sm font-semibold text-slate-800">
          DPE de l’immeuble <InfoBulle texte={DEFINITIONS.dpe} />
        </p>
        <div role="radiogroup" aria-label="DPE de l’immeuble" className="mt-2 flex flex-wrap items-center gap-1.5">
          {LETTRES_DPE.map((l) => {
            const choisi = declare === l
            const actuel = !declare && b.dpe === l
            return (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={choisi}
                aria-label={`DPE ${l}${actuel ? ' (valeur actuelle)' : ''}`}
                onClick={() => setAffinage({ dpe: choisi ? undefined : l })}
                className={cx(
                  'relative grid h-10 w-10 place-items-center rounded-xl font-display text-base font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2',
                  choisi ? 'scale-110 shadow-md ring-2 ring-slate-900 ring-offset-2' : actuel ? 'ring-2 ring-slate-400 ring-offset-1' : 'opacity-75 hover:opacity-100',
                )}
                style={{ background: COULEURS_DPE[l].fond, color: COULEURS_DPE[l].texte }}
              >
                {l}
              </button>
            )
          })}
          <button
            type="button"
            role="radio"
            aria-checked={!declare}
            onClick={() => setAffinage({ dpe: undefined })}
            className={cx(
              'h-10 rounded-xl px-3 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
              !declare ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
            )}
          >
            Je ne sais pas
          </button>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          {declare ? (
            <>
              DPE déclaré : <strong className="text-slate-700">{declare}</strong>
            </>
          ) : (
            <>
              Valeur utilisée : <strong className="text-slate-700">{b.dpe}</strong>
            </>
          )}
          <BadgeProvenance p={b.provenance?.dpe} compact />
        </p>
      </div>

      {/* Cases photo */}
      <div className="mt-5">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
          <Camera size={15} className="text-slate-500" aria-hidden /> Ce que montrent vos photos
        </p>
        <div className="mt-2.5 space-y-2.5">
          <CaseACocher
            coche={!!affinage.toitSombre}
            onChange={(v) => setAffinage({ toitSombre: v })}
            libelle="Toit sombre"
            description="Bitume, ardoise ou zinc foncé : il absorbe la chaleur."
          />
          <CaseACocher
            coche={!!affinage.pasDeVolets}
            onChange={(v) => setAffinage({ pasDeVolets: v })}
            libelle="Pas de volets"
            description="Ni volets ni stores sur les fenêtres au soleil."
          />
          <CaseACocher
            coche={!!affinage.fissureVisible}
            onChange={(v) => setAffinage({ fissureVisible: v })}
            libelle="Fissure visible"
            description="Sur une façade, un mur porteur ou au sol."
          />
        </div>
      </div>

      {/* Indice de confiance */}
      <div className="mt-5 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold text-slate-800">Indice de confiance</span>
          <span className="relative font-display text-lg font-bold tabular-nums text-teal-700">
            {delta !== null && delta > 0 && (
              <span key={`${confiance}`} className="absolute -top-5 right-0 animate-apparition whitespace-nowrap rounded-full bg-teal-600 px-1.5 py-px text-[10px] font-bold text-white">
                +{delta} pts
              </span>
            )}
            {confiance} %
          </span>
        </div>
        <BarreProgression valeur={confiance} ariaLabel={`Indice de confiance du diagnostic : ${confiance} %`} />
        <p className="mt-1.5 text-xs text-slate-500">
          {nbSources > 0 ? `${nbSources} source${nbSources > 1 ? 's' : ''} de données réelles` : 'Données réelles en cours de chargement'}
          {' · '}chaque précision ajoute des points.
        </p>
      </div>

      {/* Scanner de fissures */}
      <a
        href={lien('fissures')}
        className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-3 text-sm transition hover:bg-amber-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-800" aria-hidden>
          <ScanLine size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-900">Mesurer une fissure avec le scanner</span>
          <span className="block text-xs text-slate-600">
            {affinage.fissureMaxMm !== undefined
              ? `Fissure mesurée : ${nombre(affinage.fissureMaxMm, 2)} mm — le risque « fissures » en tient compte.`
              : 'Une photo avec une pièce de monnaie à côté suffit.'}
          </span>
        </span>
        <ArrowRight size={16} className="shrink-0 text-slate-500" aria-hidden />
      </a>
    </section>
  )
}
