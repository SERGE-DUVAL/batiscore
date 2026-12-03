/**
 * Alerte canicule (cahier § 8 ter, § 7 point 13, critère n° 10).
 * Prévisions à 7 jours de l'immeuble (Open-Meteo, modèle Météo-France), seuils modifiables, bouton
 * « Simuler une canicule » pour la démo, température estimée dans chaque logement, plan canicule
 * (voisins fragiles et binômes, check-list, message WhatsApp, numéros utiles) et lien avec le projet.
 * Le bandeau rouge (components/BandeauCanicule) s'affiche sur tous les écrans pendant un épisode.
 */
import { CircleCheck, CloudOff, Flame, LoaderCircle, Siren, Square, ThermometerSun } from 'lucide-react'
import type { ReactNode } from 'react'
import { reafficherBandeauCanicule } from '../components/canicule/bandeau'
import GraphiquePrevisions from '../components/canicule/GraphiquePrevisions'
import LienProjet from '../components/canicule/LienProjet'
import { jourLePlusChaud, lotArgument, phraseAlerte, temp, tempLogementEpisode, TMAX_REFERENCE } from '../components/canicule/modele'
import PlanCanicule from '../components/canicule/PlanCanicule'
import Seuils from '../components/canicule/Seuils'
import TemperaturesLogements from '../components/canicule/TemperaturesLogements'
import { planParDefaut } from '../engine'
import { dateLongue, jourSemaine } from '../format'
import { useCanicule, useImmeuble, type EtatCanicule } from '../hooks'
import { useBatiScore } from '../store'
import { Badge, BadgeProvenance, Bouton, Card, cx, EnTetePage, Section } from '../ui'

function allerAuPlan() {
  document.getElementById('plan-canicule')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Bouton « Simuler une canicule » / « Arrêter la simulation », bien visible. */
function BoutonSimulation({ grand = false, surFondSombre = false }: { grand?: boolean; surFondSombre?: boolean }) {
  const simulee = useBatiScore((s) => s.caniculeSimulee)
  const setSimulee = useBatiScore((s) => s.setCaniculeSimulee)
  if (simulee) {
    return (
      <Bouton
        variante="secondaire"
        taille={grand ? 'lg' : 'md'}
        icone={<Square size={grand ? 16 : 14} />}
        onClick={() => setSimulee(false)}
        className={cx(surFondSombre && 'bg-white/95 text-red-800 ring-white hover:bg-white')}
      >
        Arrêter la simulation
      </Bouton>
    )
  }
  return (
    <Bouton
      variante="orange"
      taille={grand ? 'lg' : 'md'}
      icone={<Flame size={grand ? 19 : 16} />}
      onClick={() => {
        reafficherBandeauCanicule()
        setSimulee(true)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }}
      className={cx('bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700', grand && 'shadow-lg shadow-orange-600/20')}
    >
      Simuler une canicule
    </Bouton>
  )
}

function SourcePrevisions({ etat }: { etat: EtatCanicule }) {
  if (etat.source === 'simulation') {
    return <BadgeProvenance p={{ type: 'simule', source: 'démonstration', detail: 'épisode fictif de 4 jours, pour la démonstration' }} />
  }
  if (etat.source === 'prevision') {
    return <BadgeProvenance p={{ type: 'reel', source: etat.libelleSource || 'Open-Meteo · modèle Météo-France', date: etat.date }} />
  }
  return null
}

/** Carte d'état en haut de page : alerte, tout va bien, ou prévisions indisponibles. */
function Etat({ etat }: { etat: EtatCanicule }) {
  const ep = etat.episode
  if (ep) {
    const simulee = etat.source === 'simulation'
    return (
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-red-700 via-red-600 to-orange-700 p-5 text-white shadow-flottant sm:p-7" aria-live="polite">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(circle at 92% 0%, rgba(251,146,60,.55), transparent 42%), radial-gradient(circle at 75% 120%, rgba(252,211,77,.28), transparent 38%)' }}
          aria-hidden
        />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider">
              <Siren size={14} aria-hidden /> Alerte canicule
            </span>
            {simulee && <span className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-bold uppercase tracking-wider">simulation</span>}
          </div>
          <h2 className="mt-3 max-w-3xl font-display text-2xl font-bold leading-tight sm:text-[32px]">{phraseAlerte(ep)}</h2>
          <p className="mt-2 max-w-3xl text-[15px] text-red-50">
            {ep.nbJours} jours de suite, du {dateLongue(ep.debut)} au {dateLongue(ep.fin)}. Avec des nuits à {temp(ep.tminMax)}, les logements ne refroidissent pas : les personnes âgées sont les plus exposées.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Bouton taille="lg" variante="secondaire" className="bg-white text-red-800 ring-white hover:bg-red-50" icone={<ThermometerSun size={18} />} onClick={allerAuPlan}>
              Voir le plan canicule
            </Bouton>
            {simulee && <BoutonSimulation grand surFondSombre />}
          </div>
        </div>
      </section>
    )
  }

  let icone: ReactNode
  let titre: ReactNode
  let texte: ReactNode
  let ton: string
  if (etat.source === 'chargement') {
    icone = <LoaderCircle size={26} className="animate-spin" aria-hidden />
    titre = 'Chargement des prévisions…'
    texte = 'Prévisions à 7 jours pour l’adresse de l’immeuble.'
    ton = 'bg-slate-50 text-slate-700 ring-slate-200'
  } else if (etat.source === 'indisponible') {
    icone = <CloudOff size={26} aria-hidden />
    titre = 'Prévisions indisponibles pour l’instant'
    texte = 'Le service météo ne répond pas. L’alerte reviendra toute seule. Pour la démonstration, simulez une canicule.'
    ton = 'bg-slate-50 text-slate-700 ring-slate-200'
  } else if (etat.source === 'simulation') {
    icone = <ThermometerSun size={26} aria-hidden />
    titre = 'Simulation en cours, mais pas d’alerte avec vos seuils'
    texte = 'Les températures simulées restent sous les seuils choisis. Baissez-les, ou revenez aux seuils de Paris.'
    ton = 'bg-amber-50 text-amber-900 ring-amber-200'
  } else {
    const chaud = jourLePlusChaud(etat.jours)
    icone = <CircleCheck size={26} aria-hidden />
    titre = 'Pas de canicule prévue dans les 7 jours'
    texte = chaud?.tmax != null ? `Jour le plus chaud : ${jourSemaine(chaud.date)}, avec ${temp(chaud.tmax)}. CasaScore surveille les prévisions chaque jour.` : 'CasaScore surveille les prévisions chaque jour.'
    ton = 'bg-emerald-50 text-emerald-900 ring-emerald-200'
  }
  return (
    <section className={cx('flex flex-col gap-4 rounded-3xl p-5 ring-1 ring-inset sm:flex-row sm:items-center sm:p-6', ton)} aria-live="polite">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/80 shadow-sm">{icone}</span>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-xl font-bold leading-tight">{titre}</h2>
        <p className="mt-1 text-sm opacity-90">{texte}</p>
      </div>
      <div className="shrink-0">
        <BoutonSimulation grand />
      </div>
    </section>
  )
}

export default function Canicule() {
  const etat = useCanicule()
  const { b, lots, travaux } = useImmeuble()
  const seuils = useBatiScore((s) => s.seuilsCanicule)
  const lotPrefere = useBatiScore((s) => s.lotArgumentaire)
  const planPropose = travaux.length === 0
  const plan = planPropose ? planParDefaut(b) : travaux
  const tmaxEpisode = etat.episode?.tmaxMax ?? TMAX_REFERENCE
  const lot = lotArgument(lots, lotPrefere)
  const avecPrevisions = etat.source === 'prevision' || etat.source === 'simulation'

  return (
    <div>
      <EnTetePage
        surTitre="Alerte canicule"
        titre="Canicule : prévenir, protéger, s’entraider"
        sousTitre="Les prévisions à 7 jours de l’immeuble, la chaleur estimée dans chaque logement, et un plan simple pour veiller sur les voisins fragiles."
        actions={<BoutonSimulation />}
      />

      <Etat etat={etat} />

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <Card
          titre="Prévisions à 7 jours"
          sousTitre={etat.source === 'simulation' ? 'Simulation : un épisode de 4 jours, comme un vrai.' : 'Températures à l’adresse de l’immeuble.'}
        >
          {etat.jours.length > 0 ? (
            <>
              <GraphiquePrevisions jours={etat.jours} seuils={seuils} episode={etat.episode} />
              <p className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                Source : <SourcePrevisions etat={etat} />
              </p>
            </>
          ) : (
            <div className="grid min-h-[220px] place-items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center">
              <div>
                {etat.source === 'chargement' ? (
                  <LoaderCircle size={26} className="mx-auto animate-spin text-teal-600" aria-hidden />
                ) : (
                  <CloudOff size={26} className="mx-auto text-slate-400" aria-hidden />
                )}
                <p className="mt-2 font-semibold text-slate-700">{etat.source === 'chargement' ? 'Chargement des prévisions…' : 'Prévisions indisponibles'}</p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">Source : Open-Meteo, modèle Météo-France. Pour la démonstration, utilisez « Simuler une canicule ».</p>
              </div>
            </div>
          )}
        </Card>
        <Seuils episode={etat.episode} avecPrevisions={avecPrevisions} />
      </div>

      <Section
        titre={
          <span className="flex flex-wrap items-center gap-2">
            Température estimée dans chaque logement
            {etat.episode && <Badge ton="rouge">pendant l’épisode</Badge>}
          </span>
        }
        sousTitre="Les derniers étages, sous le toit, chauffent le plus. Les voisins fragiles sont entourés."
      >
        <TemperaturesLogements b={b} lots={lots} tmaxEpisode={tmaxEpisode} episode={etat.episode} travaux={plan} />
      </Section>

      <Section
        id="plan-canicule"
        className="scroll-mt-24"
        titre="Plan canicule de l’immeuble"
        sousTitre="Qui appelle qui, les bons gestes, et le message à envoyer aux voisins."
      >
        <PlanCanicule b={b} lots={lots} episode={etat.episode} tempLot={(l) => tempLogementEpisode(b, l, tmaxEpisode)} />
      </Section>

      {lot && (
        <Section titre="Et avec les travaux ?" sousTitre="La canicule d’aujourd’hui sera la norme en 2050. Les travaux protègent durablement.">
          <LienProjet b={b} lot={lot} travaux={plan} planPropose={planPropose} />
        </Section>
      )}
    </div>
  )
}
