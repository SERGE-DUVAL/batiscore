/**
 * Bandeau rouge d'alerte canicule (cahier § 8 ter), sous l'en-tête, sur tous les écrans sauf l'accueil :
 * « Canicule prévue à partir de jeudi : 34 °C le jour, 23 °C la nuit » + lien « Plan canicule ».
 * Il apparaît dès qu'un épisode est prévu (prévisions réelles ou simulation), se ferme pour la session,
 * et ne gêne jamais l'appli si les prévisions sont indisponibles (il ne s'affiche simplement pas).
 */
import { ArrowRight, Siren, X } from 'lucide-react'
import { useCanicule } from '../hooks'
import { lien, useRoute, type Route } from '../router'
import { fermerBandeauCanicule, signatureEpisode, useBandeauFerme } from './canicule/bandeau'
import { phraseAlerte } from './canicule/modele'

const SANS_BANDEAU: Route[] = ['accueil', 'chargement']

export default function BandeauCanicule() {
  const { route } = useRoute()
  if (SANS_BANDEAU.includes(route)) return null
  return <Bandeau surPageCanicule={route === 'canicule'} />
}

function Bandeau({ surPageCanicule }: { surPageCanicule: boolean }) {
  const etat = useCanicule()
  const signature = signatureEpisode(etat)
  const ferme = useBandeauFerme(signature)
  if (!etat.episode || signature === null || ferme) return null
  const simulee = etat.source === 'simulation'
  const lienClasse =
    'inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-white px-3 text-sm font-bold text-red-700 shadow-sm transition hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-red-600'

  return (
    <div className="no-print relative z-30 animate-apparition bg-gradient-to-r from-red-700 via-red-600 to-orange-700 text-white shadow-sm" role="alert">
      <div className="mx-auto flex max-w-7xl items-start gap-3 px-3 py-2.5 sm:items-center sm:px-5">
        <span className="relative mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/15 sm:mt-0 sm:h-9 sm:w-9" aria-hidden>
          <span className="absolute inset-0 animate-ping rounded-full bg-white/25 motion-reduce:hidden" style={{ animationIterationCount: 3 }} />
          <Siren size={18} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-4">
          <p className="min-w-0 text-sm font-semibold leading-snug sm:flex-1 sm:text-[15px]">
            {phraseAlerte(etat.episode)}.
            {simulee && (
              <span className="ml-2 inline-block rounded-full bg-white/20 px-2 py-px align-[1px] text-[10.5px] font-bold uppercase tracking-wide">simulation</span>
            )}
          </p>
          {surPageCanicule ? (
            <button
              type="button"
              className={lienClasse}
              onClick={() => document.getElementById('plan-canicule')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              Plan canicule <ArrowRight size={15} aria-hidden />
            </button>
          ) : (
            <a href={lien('canicule')} className={lienClasse}>
              Plan canicule <ArrowRight size={15} aria-hidden />
            </a>
          )}
        </div>
        <button
          type="button"
          onClick={() => fermerBandeauCanicule(signature)}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/90 transition hover:bg-white/15 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label="Fermer l’alerte canicule pour cette session"
          title="Fermer pour cette session"
        >
          <X size={18} aria-hidden />
        </button>
      </div>
    </div>
  )
}
