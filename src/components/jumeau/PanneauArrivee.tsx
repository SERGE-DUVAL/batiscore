/**
 * Panneau de l'arrivée : l'immeuble en quelques chiffres et le mode d'emploi du jumeau en trois gestes
 * (points faibles, barre des années, état de l'immeuble).
 */
import { ArrowRight, Eye, Play, ScanSearch } from 'lucide-react'
import { lettreImmeuble } from '../../engine'
import type { Immeuble } from '../../types'
import { Bouton, PastilleLettre } from '../../ui'

const ETAPES = [
  {
    Icone: ScanSearch,
    titre: 'Ses points faibles',
    texte: 'Un clic sur l’immeuble l’ouvre comme une maquette : les zones qui vont céder s’allument en rouge.',
  },
  {
    Icone: Play,
    titre: 'Le temps qui passe',
    texte: 'Glissez la barre des années de 2025 à 2050 : chaleur, zones à risque et usure évoluent sous vos yeux.',
  },
  {
    Icone: Eye,
    titre: 'Son état, année après année',
    texte: '« Voir l’état de l’immeuble » : fissures, peinture qui s’écaille, humidité… à l’année choisie.',
  },
]

export default function PanneauArrivee({ b, onCommencer }: { b: Immeuble; onCommencer: () => void }) {
  const l2025 = lettreImmeuble(b, 2025)
  const l2050 = lettreImmeuble(b, 2050)
  return (
    <section aria-label="Mode d’emploi du jumeau" className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Le jumeau en 3 gestes</p>
      <ol className="mt-3 space-y-3">
        {ETAPES.map(({ Icone, titre, texte }, i) => (
          <li key={titre} className="flex gap-3">
            <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-100">
              <Icone size={18} aria-hidden />
              <span className="absolute -left-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-slate-900 text-[11px] font-bold text-white">{i + 1}</span>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-900">{titre}</span>
              <span className="block text-sm leading-snug text-slate-600">{texte}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-4 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
        <p className="text-sm font-semibold text-slate-900">{b.adresse}</p>
        <p className="mt-0.5 text-xs text-slate-600">
          Construit en {b.annee} · RDC + {b.niveaux} étages · {b.nbLogements} logements · DPE {b.dpe}
        </p>
        <div className="mt-2.5 flex items-center gap-2 text-xs font-semibold text-slate-600">
          <span>Note climat</span>
          <PastilleLettre lettre={l2025} taille={26} />
          <span>aujourd’hui</span>
          <ArrowRight size={14} className="text-slate-400" aria-hidden />
          <PastilleLettre lettre={l2050} taille={26} />
          <span>en 2050 sans travaux</span>
        </div>
      </div>

      <Bouton className="mt-4 w-full" taille="lg" icone={<ScanSearch size={18} />} onClick={onCommencer}>
        Voir les points faibles
      </Bouton>
    </section>
  )
}
