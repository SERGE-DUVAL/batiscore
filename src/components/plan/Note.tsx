/**
 * Passage de lettre du plan (« D → B ») : lettre de l'immeuble avant / après le plan, en 2025 et en 2050
 * (lettreImmeuble et scoreGlobal du moteur), et la phrase sur le score futur.
 */
import type { Immeuble, Lettre } from '../../types'
import { BadgeProvenance, cx } from '../../ui'
import { NombreAnime, PassageLettres } from './communs'

export function CarteNote({
  b,
  avant2025,
  apres2025,
  avant2050,
  apres2050,
  scoreAvant,
  scoreApres,
  phraseSans,
  phraseAvec,
  plusieursTravaux,
}: {
  b: Immeuble
  avant2025: Lettre
  apres2025: Lettre
  avant2050: Lettre
  apres2050: Lettre
  scoreAvant: number
  scoreApres: number
  phraseSans: string
  phraseAvec: string
  plusieursTravaux: boolean
}) {
  const progres = Math.round(scoreAvant) - Math.round(scoreApres)
  return (
    <section aria-label="La note de l’immeuble avant et après le plan" className="flex h-full flex-col rounded-3xl bg-white p-5 shadow-carte ring-1 ring-slate-200/80 sm:p-6">
      <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">La note de l’immeuble</p>
      <div className="mt-4 flex justify-center">
        <PassageLettres avant={avant2025} apres={apres2025} taille={76} libelleAvant="Aujourd’hui" libelleApres="Avec ce plan" />
      </div>
      <p className="mt-3 text-center text-sm text-slate-600">
        Score climat : <strong className="text-slate-900">{Math.round(scoreAvant)}</strong> →{' '}
        <NombreAnime valeur={scoreApres} format={(v) => String(Math.round(v))} className="font-bold text-emerald-700" /> sur 100
        <span className="block text-xs text-slate-500">Plus c’est bas, mieux c’est{progres > 0 ? ` : ${progres} points de mieux.` : '.'}</span>
      </p>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3.5 py-2.5 ring-1 ring-inset ring-slate-200">
        <div>
          <p className="text-sm font-semibold text-slate-800">En 2050</p>
          <p className="text-[11px] text-slate-500">avec le climat attendu</p>
        </div>
        <PassageLettres avant={avant2050} apres={apres2050} taille={34} />
      </div>

      <div className="mt-4 space-y-1.5 text-sm leading-relaxed">
        <p className="text-slate-700">{phraseSans}</p>
        {plusieursTravaux && <p className={cx('font-semibold', apres2050 <= 'B' ? 'text-emerald-700' : 'text-slate-800')}>{phraseAvec}</p>}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4 text-[11px] text-slate-500">
        <span>Climat futur :</span>
        <BadgeProvenance p={b.provenance?.jours35} />
      </div>
    </section>
  )
}
