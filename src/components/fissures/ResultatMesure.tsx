/**
 * Résultat d'une mesure de fissure : largeur estimée, classement (microfissure / fissure / lézarde)
 * sur une échelle logarithmique, conseil, et détails de l'analyse (orientation, forme, cause, confiance).
 */
import { Eye, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { BarreProgression, cx } from '../../ui'
import { GRAVITES, graviteDe, mm, SEUIL_LEZARDE_MM, SEUIL_MICROFISSURE_MM, type Gravite } from './modele'

const MIN = 0.05
const MAX = 10

/** Position (0–1) d'une largeur sur l'échelle logarithmique de 0,05 à 10 mm. */
function position(x: number): number {
  const v = Math.min(MAX, Math.max(MIN, x))
  return Math.log(v / MIN) / Math.log(MAX / MIN)
}

export function IconeGravite({ gravite, size = 16 }: { gravite: Gravite; size?: number }) {
  if (gravite === 'microfissure') return <Eye size={size} aria-hidden />
  if (gravite === 'fissure') return <ShieldAlert size={size} aria-hidden />
  return <TriangleAlert size={size} aria-hidden />
}

export function PastilleGravite({ gravite, className }: { gravite: Gravite; className?: string }) {
  const g = GRAVITES[gravite]
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset', g.clair, g.texte, g.anneau, className)}>
      <IconeGravite gravite={gravite} size={13} />
      {g.libelle}
    </span>
  )
}

/** Échelle des 3 classes avec un repère à la largeur mesurée. */
export function EchelleGravite({ largeurMm }: { largeurMm: number }) {
  const p1 = position(SEUIL_MICROFISSURE_MM) * 100
  const p2 = position(SEUIL_LEZARDE_MM) * 100
  const pm = position(largeurMm) * 100
  const g = graviteDe(largeurMm)
  return (
    <div
      role="img"
      aria-label={`Classement : ${GRAVITES[g].libelle.toLowerCase()} (${mm(largeurMm)}). Moins de 0,2 mm : microfissure ; de 0,2 à 2 mm : fissure ; plus de 2 mm : lézarde.`}
    >
      <div className="relative h-3 overflow-visible rounded-full">
        <div className="absolute inset-y-0 left-0 rounded-l-full bg-emerald-400" style={{ width: `${p1}%` }} />
        <div className="absolute inset-y-0 bg-amber-400" style={{ left: `${p1}%`, width: `${p2 - p1}%` }} />
        <div className="absolute inset-y-0 right-0 rounded-r-full bg-red-500" style={{ left: `${p2}%` }} />
        <div className="absolute -top-1.5 h-6 w-1.5 -translate-x-1/2 rounded-full bg-slate-900 ring-2 ring-white transition-all duration-700" style={{ left: `${pm}%` }} />
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] font-semibold text-slate-500">
        <span className="absolute left-0">0,05 mm</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${p1}%` }}>
          0,2
        </span>
        <span className="absolute -translate-x-1/2" style={{ left: `${p2}%` }}>
          2 mm
        </span>
        <span className="absolute right-0">10 mm</span>
      </div>
      <div className="mt-1 grid text-[11px] font-semibold" style={{ gridTemplateColumns: `${p1}fr ${p2 - p1}fr ${100 - p2}fr` }}>
        <span className="truncate text-emerald-700">micro</span>
        <span className="truncate text-center text-amber-800">fissure</span>
        <span className="truncate text-right text-red-700">lézarde</span>
      </div>
    </div>
  )
}

export interface DetailResultat {
  libelle: string
  valeur: ReactNode
}

export default function ResultatMesure({
  largeurMm,
  methode,
  confiance,
  details,
  largeurVraieMm,
  mmParPixel,
}: {
  largeurMm: number
  methode: 'ia' | 'manuelle'
  confiance?: number | null
  details: DetailResultat[]
  /** Photo d'exemple : largeur réelle, pour comparer. */
  largeurVraieMm?: number | null
  /** Mesure manuelle : taille d'un pixel de la photo, en mm. */
  mmParPixel?: number | null
}) {
  const gravite = graviteDe(largeurMm)
  const g = GRAVITES[gravite]
  const ecart = largeurVraieMm != null ? Math.abs(largeurMm - largeurVraieMm) : null
  return (
    <div>
      <div className={cx('rounded-2xl p-4 ring-1 ring-inset sm:p-5', g.clair, g.anneau)}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">Largeur estimée</p>
            <p className="mt-1 font-display text-5xl font-bold leading-none tabular-nums text-slate-900">
              {largeurMm.toLocaleString('fr-FR', { minimumFractionDigits: largeurMm < 1 ? 2 : 1, maximumFractionDigits: 2 })}
              <span className="ml-1.5 text-2xl font-semibold text-slate-600">mm</span>
            </p>
            <p className="mt-1.5 text-xs text-slate-600">
              {methode === 'ia' ? 'Analyse par l’IA' : 'Mesure manuelle (règle de trois)'}
              {mmParPixel ? ` · 1 pixel ≈ ${mmParPixel.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} mm` : ''}
            </p>
          </div>
          <PastilleGravite gravite={gravite} className="px-2.5 py-1 text-sm" />
        </div>
        <p className={cx('mt-3 font-display text-base font-bold', g.texte)}>{g.conseil}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-slate-700">{g.detail}</p>
      </div>

      <div className="mt-4">
        <EchelleGravite largeurMm={largeurMm} />
      </div>

      {(details.length > 0 || confiance != null) && (
        <dl className="mt-4 grid gap-x-5 gap-y-3 sm:grid-cols-2">
          {details.map((d) => (
            <div key={d.libelle} className="min-w-0">
              <dt className="text-xs font-semibold text-slate-500">{d.libelle}</dt>
              <dd className="text-sm font-medium text-slate-800">{d.valeur}</dd>
            </div>
          ))}
          {confiance != null && (
            <div className="min-w-0">
              <dt className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Indice de confiance de l’IA</span>
                <span className={cx('tabular-nums', confiance < 0.5 ? 'text-red-700' : confiance < 0.7 ? 'text-amber-700' : 'text-emerald-700')}>
                  {Math.round(confiance * 100)} %
                </span>
              </dt>
              <dd className="mt-1.5">
                <BarreProgression
                  valeur={confiance * 100}
                  couleur={confiance < 0.5 ? '#B63C2F' : confiance < 0.7 ? '#B07F22' : '#4A7259'}
                  ariaLabel={`Indice de confiance de l’analyse : ${Math.round(confiance * 100)} %`}
                />
              </dd>
            </div>
          )}
        </dl>
      )}

      {largeurVraieMm != null && ecart != null && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-inset ring-slate-200">
          <ShieldCheck size={17} className="mt-0.5 shrink-0 text-teal-700" aria-hidden />
          <span>
            Photo d’exemple : la fissure mesure en réalité <strong>{mm(largeurVraieMm)}</strong>. Écart de votre mesure :{' '}
            <strong className={ecart <= Math.max(0.05, largeurVraieMm * 0.1) ? 'text-emerald-700' : 'text-amber-700'}>{mm(Math.round(ecart * 100) / 100)}</strong>.
          </span>
        </p>
      )}
    </div>
  )
}
