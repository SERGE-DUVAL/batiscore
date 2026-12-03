/**
 * Liste des sources (cahier § 7.3 et critère n° 7) : chaque source avec son producteur, son usage et sa nature
 * (vraie donnée, référence citée ou valeur simulée).
 */
import { BookOpen, ExternalLink } from 'lucide-react'
import { SOURCES } from '../../data'
import type { SourceCitee } from '../../types'
import { Badge, BadgeProvenance } from '../../ui'

function Nature({ s }: { s: SourceCitee }) {
  if (s.nature === 'reel') return <BadgeProvenance p={{ type: 'reel', source: s.producteur }} compact />
  if (s.nature === 'simule') return <BadgeProvenance p={{ type: 'simule', source: s.producteur, detail: 'en attendant l’accès aux données du partenaire' }} compact />
  return <Badge ton="neutre">Référence citée</Badge>
}

export default function ListeSources() {
  return (
    <section aria-labelledby="titre-sources" className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-5">
      <h2 id="titre-sources" className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
        <BookOpen size={18} className="text-teal-600" aria-hidden /> Sources des données
      </h2>
      <p className="mt-1 text-sm text-slate-600">Règle d’or : l’IA ne fabrique jamais un chiffre. Chaque valeur vient d’une de ces sources.</p>
      <ul className="mt-4 grid gap-x-6 gap-y-3 md:grid-cols-2">
        {SOURCES.map((s) => (
          <li key={s.id} className="flex items-start justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                {s.url ? (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded hover:text-teal-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  >
                    {s.nom}
                    <ExternalLink size={12} className="shrink-0 text-slate-400" aria-hidden />
                    <span className="sr-only">(ouvre un nouvel onglet)</span>
                  </a>
                ) : (
                  s.nom
                )}
              </p>
              <p className="text-xs text-slate-500">{s.producteur}</p>
              <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{s.usage}</p>
            </div>
            <div className="shrink-0 pt-0.5">
              <Nature s={s} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
