/**
 * Température estimée dans chaque logement pendant l'épisode (cahier § 8 ter) : coupe de l'immeuble,
 * étage par étage, avec les voisins fragiles signalés. Calcul : tempCanicule (climat actuel) décalé de
 * (Tmax de l'épisode − 34) × 0,5 °C. Un interrupteur montre l'effet des travaux du plan.
 */
import { HeartPulse, Info, Thermometer } from 'lucide-react'
import { useState } from 'react'
import type { Episode } from '../../hooks'
import type { Immeuble, Lot, SolutionId } from '../../types'
import { Badge, cx, Estimation, Interrupteur } from '../../ui'
import { CLASSES_CHALEUR, classeChaleur, habitant, PHRASE_HYPOTHESE, temp, tempLogementEpisode, TMAX_REFERENCE } from './modele'

function nomEtage(e: number): string {
  return e === 0 ? 'RDC' : e === 1 ? '1er' : `${e}e`
}

function libelleToit(b: Immeuble): string {
  const t = b.toit?.type
  return t === 'tuiles' ? 'Toit en tuiles' : t === 'terrasse_claire' ? 'Toit-terrasse clair' : t === 'terrasse_bitume' ? 'Toit-terrasse (bitume)' : 'Toit'
}

export default function TemperaturesLogements({
  b,
  lots,
  tmaxEpisode,
  episode,
  travaux,
}: {
  b: Immeuble
  lots: Lot[]
  tmaxEpisode: number
  episode: Episode | null
  travaux: SolutionId[]
}) {
  const [avecTravaux, setAvecTravaux] = useState(false)
  const t = (l: Lot) => tempLogementEpisode(b, l, tmaxEpisode, avecTravaux ? travaux : undefined)
  const temps = new Map(lots.map((l) => [l.id, t(l)]))
  const valeur = (l: Lot) => temps.get(l.id) ?? 0

  const niveaux = Array.from(new Set(lots.map((l) => l.etage))).sort((x, y) => y - x)
  const colonnes = [0, 1, 2] as const
  const max = lots.length ? Math.max(...lots.map(valeur)) : 0
  const plusChauds = lots.filter((l) => Math.abs(valeur(l) - max) < 0.05)
  const auDessus33 = lots.filter((l) => valeur(l) >= 33).length
  const fragiles = lots.filter((l) => l.fragile)
  const contexte = episode ? `${temp(tmaxEpisode)} dehors au plus chaud de l’épisode` : `canicule type à ${temp(TMAX_REFERENCE)} dehors`

  if (lots.length === 0) {
    return <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">Les logements de cet immeuble ne sont pas encore décrits.</p>
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
      {/* Coupe de l'immeuble */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-carte sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-700">
            {avecTravaux ? 'Avec les travaux du plan' : 'Aujourd’hui, sans travaux'} · <span className="font-normal text-slate-500">{contexte}</span>
          </p>
          <Estimation />
        </div>
        <div className="rounded-xl bg-slate-50 p-2 ring-1 ring-inset ring-slate-200 sm:p-3" role="list" aria-label="Température estimée dans chaque logement, étage par étage">
          <div className="mx-auto mb-1.5 flex h-7 items-center justify-center rounded-t-xl bg-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-100" style={{ marginLeft: 44 }}>
            {libelleToit(b)}
          </div>
          <div className="space-y-1.5">
            {niveaux.map((e) => (
              <div key={e} className="grid grid-cols-[38px_repeat(3,minmax(0,1fr))] items-stretch gap-1.5">
                <span className="grid place-items-center text-xs font-bold text-slate-500">{nomEtage(e)}</span>
                {colonnes.map((c) => {
                  const lot = lots.find((l) => l.etage === e && l.colonne === c)
                  if (!lot) return <span key={c} className="rounded-lg border border-dashed border-slate-200" aria-hidden />
                  const v = valeur(lot)
                  const k = classeChaleur(v)
                  return (
                    <div
                      key={c}
                      role="listitem"
                      aria-label={`Logement ${lot.numero}, ${habitant(lot)}${lot.fragile ? ', voisin fragile' : ''} : ${temp(v)} estimés`}
                      title={`${lot.numero} · ${habitant(lot)} : ${temp(v)} (estimation)`}
                      className={cx(
                        'relative min-w-0 rounded-lg px-1.5 py-1.5 transition-colors duration-500 sm:px-2.5',
                        k.fond,
                        k.texte,
                        lot.fragile && 'ring-2 ring-slate-900 ring-offset-1 ring-offset-slate-50',
                      )}
                    >
                      <span className="flex items-center justify-between gap-1 text-[10.5px] font-bold leading-none opacity-90 sm:text-[11px]">
                        {lot.numero}
                        {lot.fragile && <HeartPulse size={13} className="shrink-0" aria-hidden />}
                      </span>
                      <span className="mt-1 block font-display text-[15px] font-bold leading-none tabular-nums sm:text-lg">{temp(v)}</span>
                      <span className="mt-1 block truncate text-[10.5px] leading-none opacity-90 sm:text-[11px]">{habitant(lot)}</span>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-slate-300" style={{ marginLeft: 44 }} aria-hidden />
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] font-semibold text-slate-600" aria-label="Légende des couleurs">
          {[...CLASSES_CHALEUR].reverse().map((c) => (
            <li key={c.libelle} className="flex items-center gap-1.5">
              <span className={cx('h-3 w-3 rounded', c.fond)} aria-hidden />
              {c.libelle}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <HeartPulse size={13} className="text-slate-900" aria-hidden /> voisin fragile
          </li>
        </ul>
      </div>

      {/* Synthèse */}
      <div className="grid gap-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte">
          <Interrupteur
            actif={avecTravaux}
            onChange={setAvecTravaux}
            libelle="Avec les travaux du plan"
            description={travaux.length ? `${travaux.length} solutions retenues : voyez la chaleur baisser.` : 'Aucun travaux retenu pour l’instant.'}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-carte">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Thermometer size={14} aria-hidden /> Le plus chaud
            </p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-red-700">{temp(max)}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {plusChauds.length > 3 ? `${plusChauds.length} logements` : plusChauds.map((l) => l.numero).join(', ')}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-carte">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Thermometer size={14} aria-hidden /> 33 °C et plus
            </p>
            <p className={cx('mt-1 font-display text-2xl font-bold tabular-nums', auDessus33 ? 'text-red-700' : 'text-emerald-700')}>
              {auDessus33}
              <span className="text-sm font-semibold text-slate-500"> / {lots.length}</span>
            </p>
            <p className="mt-0.5 text-xs text-slate-500">logements</p>
          </div>
        </div>
        {fragiles.length > 0 && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <HeartPulse size={16} className="text-red-600" aria-hidden /> Chez les voisins fragiles
            </p>
            <ul className="mt-2 space-y-2">
              {fragiles.map((l) => {
                const v = valeur(l)
                const k = classeChaleur(v)
                return (
                  <li key={l.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate text-slate-700">
                      <strong className="text-slate-900">{habitant(l)}</strong> · {l.numero}
                      {l.age ? `, ${l.age} ans` : ''}
                    </span>
                    <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums', k.fond, k.texte)}>{temp(v)}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        <p className="flex items-start gap-2 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 ring-1 ring-inset ring-slate-200">
          <Info size={15} className="mt-px shrink-0 text-slate-500" aria-hidden />
          <span>
            {PHRASE_HYPOTHESE}{' '}
            {avecTravaux && <Badge ton="teal">avec travaux</Badge>}
          </span>
        </p>
      </div>
    </div>
  )
}
