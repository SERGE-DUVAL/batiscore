/**
 * Panneau « État de l'immeuble en <année> » : l'usure visible de l'année choisie (constatsEtat du contrat 3D),
 * de la plus grave à la plus légère, avec une pastille de gravité, une jauge qui suit la barre des années,
 * une phrase simple et les liens vers le plan de travaux et le scanner de fissures.
 */
import { ArrowRight, ScanLine, ScanSearch, ShieldCheck } from 'lucide-react'
import { lien } from '../../router'
import type { constatsEtat } from '../../three/contrat'
import { cx, LienBouton } from '../../ui'
import type { SolutionId } from '../../types'
import { anneeAffichee, COULEURS_GRAVITE, couleurTexteAnnee, type Gravite } from './calculs'

const FONDS_GRAVITE: Record<Gravite, string> = {
  légère: 'bg-amber-50 text-amber-800 ring-amber-200',
  marquée: 'bg-orange-50 text-orange-800 ring-orange-200',
  grave: 'bg-red-50 text-red-700 ring-red-200',
}

/** Ce que le plan de travaux remet à neuf (mode « Après travaux »). */
function remisANeuf(travaux: SolutionId[]): string | null {
  const t: string[] = []
  if (travaux.includes('c1') || travaux.includes('c2')) t.push('le toit')
  if (travaux.includes('c3')) t.push('la façade sud')
  if (travaux.includes('c5')) t.push('la colonne d’eau')
  if (travaux.includes('c6')) t.push('le pied de façade (drainage)')
  if (t.length === 0) return null
  const liste = t.length === 1 ? t[0] : `${t.slice(0, -1).join(', ')} et ${t[t.length - 1]}`
  return `Le plan de travaux remet à neuf ${liste}.`
}

function phrase(constats: ReturnType<typeof constatsEtat>, an: number, apres: boolean): string {
  if (constats.length === 0) {
    return apres
      ? `Avec le plan de travaux, l’immeuble reste propre en ${an} : rien d’inquiétant à l’œil nu.`
      : `En ${an}, l’immeuble paraît sain à l’œil nu. Faites avancer les années : l’usure apparaît peu à peu.`
  }
  const graves = constats.filter((c) => c.gravite === 'grave').length
  const marquees = constats.filter((c) => c.gravite === 'marquée').length
  if (graves > 0) {
    return `En ${an}, ${graves} usure${graves > 1 ? 's' : ''} grave${graves > 1 ? 's' : ''} : sans travaux, l’immeuble se dégrade vite et les réparations coûtent cher.`
  }
  if (marquees > 0) {
    return `En ${an}, l’usure se voit nettement (${marquees} signe${marquees > 1 ? 's' : ''} marqué${marquees > 1 ? 's' : ''}). C’est le bon moment pour agir.`
  }
  return `En ${an}, l’usure reste légère : les premiers signes apparaissent.`
}

export default function PanneauEtat({
  annee,
  constats,
  usure,
  apres,
  travaux,
  onPointsFaibles,
}: {
  annee: number
  travaux: SolutionId[]
  constats: ReturnType<typeof constatsEtat>
  /** Usure visible moyenne, 0–100. */
  usure: number
  apres: boolean
  onPointsFaibles: () => void
}) {
  const an = anneeAffichee(annee)
  const u = Math.max(0, Math.min(100, Math.round(usure)))
  const neuf = apres ? remisANeuf(travaux) : null
  return (
    <section aria-label={`État de l’immeuble en ${an}`} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">Voir l’état de l’immeuble</p>
          <h2 className="mt-0.5 font-display text-lg font-bold leading-tight text-slate-900">
            État de l’immeuble en <span className="tabular-nums" style={{ color: couleurTexteAnnee(annee) }}>{an}</span>
          </h2>
        </div>
        <div className="shrink-0 text-right" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={u} aria-label={`Usure visible : ${u} sur 100`}>
          <p className="font-display text-2xl font-bold tabular-nums leading-none text-slate-900">
            {u}
            <span className="text-sm font-semibold text-slate-400">/100</span>
          </p>
          <p className="text-[11px] font-semibold text-slate-500">usure visible</p>
        </div>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div className="jm-jauge h-full rounded-full" style={{ width: `${Math.max(2, u)}%`, background: 'linear-gradient(90deg, #f59e0b, #ea580c 55%, #dc2626)' }} />
      </div>

      <p className="mt-3 text-sm leading-relaxed text-slate-700">{phrase(constats, an, apres)}</p>

      {neuf && (
        <p className="mt-2 flex items-start gap-1.5 text-sm font-semibold text-emerald-700">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden /> {neuf}
        </p>
      )}

      <ul className="mt-3 space-y-2" aria-label="Signes d’usure visibles">
        {constats.map((c) => {
          const pctNiveau = Math.round(c.niveau * 100)
          return (
            <li key={c.id} className="rounded-xl p-2.5 ring-1 ring-inset ring-slate-200">
              <div className="flex items-start gap-2.5">
                <span className="mt-1 h-3 w-3 shrink-0 rounded-full shadow-sm" style={{ background: COULEURS_GRAVITE[c.gravite] }} aria-hidden />
                <span className="min-w-0 flex-1 text-sm font-semibold leading-snug text-slate-900">{c.libelle}</span>
                <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset', FONDS_GRAVITE[c.gravite])}>{c.gravite}</span>
              </div>
              <div className="ml-[22px] mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <div className="jm-jauge h-full rounded-full" style={{ width: `${Math.max(3, pctNiveau)}%`, background: COULEURS_GRAVITE[c.gravite] }} />
              </div>
            </li>
          )
        })}
        {constats.length === 0 && (
          <li className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">Aucun signe d’usure visible.</li>
        )}
      </ul>

      <div className="mt-4 flex flex-wrap gap-2">
        <LienBouton href={lien('plan')} taille="sm" iconeDroite={<ArrowRight size={15} />}>
          Voir le plan de travaux
        </LienBouton>
        <LienBouton href={lien('fissures')} variante="secondaire" taille="sm" icone={<ScanLine size={15} />}>
          Scanner une fissure
        </LienBouton>
        <button
          type="button"
          onClick={onPointsFaibles}
          className="inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <ScanSearch size={15} aria-hidden /> Revoir les points faibles
        </button>
      </div>
      <p className="mt-3 text-[11px] leading-snug text-slate-500">
        Illustration pédagogique tirée des scores de risque du moteur et de l’âge de l’immeuble : pas un diagnostic de structure.
      </p>
    </section>
  )
}
