/**
 * Diagnostic (cahier § 5.1, § 5.2 et § 7.3) : grande échelle A–E et phrase sur le score futur, frise 2025 / 2030 / 2050,
 * 4 jauges de risque, 5 critères, indicateurs, « Affiner mon score », données réelles de l'adresse, sources,
 * et le bouton principal « Voir les failles en 3D ».
 * Tous les chiffres viennent du moteur (engine.ts) appliqué à l'immeuble effectif (useImmeuble).
 */
import { ArrowRight, Info, Rotate3d, TriangleAlert } from 'lucide-react'
import { useMemo } from 'react'
import { halo, ORANGE } from '../components/accueil/halo'
import AffinerScore from '../components/diagnostic/AffinerScore'
import CartesCriteres from '../components/diagnostic/CartesCriteres'
import DonneesReelles from '../components/diagnostic/DonneesReelles'
import FriseAnnees from '../components/diagnostic/FriseAnnees'
import Indicateurs from '../components/diagnostic/Indicateurs'
import JaugesRisques from '../components/diagnostic/JaugesRisques'
import ListeSources from '../components/diagnostic/ListeSources'
import { adresseComplete } from '../data'
import { bascule, COULEURS_LETTRES, criteres, HYPOTHESES, phraseAvenir, risques, syntheseImmeuble } from '../engine'
import { useImmeuble } from '../hooks'
import { lien } from '../router'
import { useBatiScore } from '../store'
import { Badge, BarreProgression, BadgeProvenance, DEFINITIONS, EchelleLettres, InfoBulle, LienBouton, Section } from '../ui'

const NOMS_CRITERES: Record<keyof typeof HYPOTHESES.poids, string> = {
  toit: 'toit',
  facades: 'façades',
  ventilation: 'ventilation',
  environnement: 'environnement',
  avenir: 'avenir',
}

export default function Diagnostic() {
  const { b, base, lots, confiance, nbSources } = useImmeuble()
  const annee = useBatiScore((s) => s.annee)
  const setAnnee = useBatiScore((s) => s.setAnnee)
  const affinage = useBatiScore((s) => s.affinage)
  const connue = useBatiScore((s) => s.connue)
  const utiliserReel = useBatiScore((s) => s.utiliserReel)

  const calc = useMemo(
    () => ({
      synthese: syntheseImmeuble(b, lots, undefined, annee),
      crit: criteres(b, annee),
      r: risques(b, annee, undefined, affinage),
      phrase: phraseAvenir(b),
      bas: bascule(b),
    }),
    [b, lots, annee, affinage],
  )

  const score = calc.synthese.score[annee]
  const l = calc.synthese.lettre[annee]
  const adresse = b.codePostal ? adresseComplete(b) : b.adresse
  const composition = (Object.keys(HYPOTHESES.poids) as Array<keyof typeof HYPOTHESES.poids>)
    .map((k) => `${NOMS_CRITERES[k]} ${Math.round(HYPOTHESES.poids[k] * 100)} %`)
    .join(', ')

  return (
    <div>
      {/* ------------------------------------------------------------------ */}
      {/* Score A–E, phrase sur l'avenir et frise                             */}
      {/* ------------------------------------------------------------------ */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-carte" aria-labelledby="titre-diagnostic">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-48 h-[512px] w-[512px]"
          style={{ background: halo(COULEURS_LETTRES[l], 0.2) }}
        />
        <div className="relative grid gap-7 p-5 sm:p-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">Diagnostic climat</span>
              {!connue ? (
                <Badge ton="teal">Adresse réelle · immeuble type</Badge>
              ) : utiliserReel ? (
                <Badge ton="vert">Données réelles actives</Badge>
              ) : (
                <Badge ton="violet">Scénario de démonstration</Badge>
              )}
            </div>
            <h1 id="titre-diagnostic" className="mt-1.5 text-balance font-display text-2xl font-bold leading-tight text-slate-900 sm:text-[2rem]">
              {adresse}
            </h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-slate-600">
              <span>Immeuble de {b.annee}</span>
              <span className="text-slate-300" aria-hidden>
                ·
              </span>
              <span>RDC + {b.niveaux}</span>
              <span className="text-slate-300" aria-hidden>
                ·
              </span>
              <span>{b.nbLogements} logements</span>
              <span className="text-slate-300" aria-hidden>
                ·
              </span>
              <span className="inline-flex items-center gap-1">
                DPE {b.dpe} <InfoBulle texte={DEFINITIONS.dpe} />
              </span>
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-4">
              <EchelleLettres lettre={l} libelle={`Score climat CasaScore en ${annee}`} />
              <div>
                <p className="font-display text-5xl font-bold leading-none tabular-nums text-slate-900">
                  {Math.round(score)}
                  <span className="text-xl font-semibold text-slate-500">/100</span>
                </p>
                <p className="mt-1.5 text-xs text-slate-500">Score de risque en {annee} · 0 = aucun risque</p>
              </div>
            </div>

            {calc.bas ? (
              <p className="mt-6 flex items-start gap-2.5 rounded-2xl bg-orange-50 p-3.5 text-[15px] font-semibold leading-snug text-orange-950 ring-1 ring-inset ring-orange-200 sm:text-base">
                <TriangleAlert size={20} className="mt-px shrink-0 text-orange-600" aria-hidden />
                {calc.phrase}
              </p>
            ) : (
              <p className="mt-6 flex items-start gap-2.5 rounded-2xl bg-slate-50 p-3.5 text-[15px] font-semibold leading-snug text-slate-800 ring-1 ring-inset ring-slate-200 sm:text-base">
                <Info size={20} className="mt-px shrink-0 text-teal-600" aria-hidden />
                {calc.phrase}
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <LienBouton href={lien('jumeau')} taille="lg" icone={<Rotate3d size={19} aria-hidden />} className="shadow-md shadow-teal-600/20">
                Voir les failles en 3D
              </LienBouton>
              <LienBouton href={lien('plan')} variante="secondaire" taille="lg" iconeDroite={<ArrowRight size={17} aria-hidden />}>
                Voir le plan chiffré
              </LienBouton>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-5 lg:border-l lg:border-slate-100 lg:pl-10">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Le score dans le temps, si on ne fait rien</h2>
              <p className="mt-0.5 text-xs text-slate-500">Choisissez une année : tout le diagnostic se met à jour.</p>
              <div className="mt-4">
                <FriseAnnees scores={calc.synthese.score} annee={annee} onChange={setAnnee} bascule={calc.bas} />
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-inset ring-slate-200">
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-slate-800">Indice de confiance</span>
                <span className="font-display text-lg font-bold tabular-nums text-teal-700">{confiance} %</span>
              </div>
              <BarreProgression valeur={confiance} ariaLabel={`Indice de confiance du diagnostic : ${confiance} %`} />
              <p className="mt-1.5 text-xs text-slate-500">
                {nbSources > 0 ? `${nbSources} source${nbSources > 1 ? 's' : ''} de données réelles. ` : 'Données réelles en cours de chargement. '}
                <a href="#affiner" className="font-semibold text-teal-700 underline-offset-2 hover:underline">
                  Affiner mon score
                </a>
              </p>
            </div>

            <div className="text-xs leading-relaxed text-slate-500">
              <p>
                Risque = danger climatique × exposition × fragilité du bâtiment. Le score combine 5 critères : {composition}.
              </p>
              <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
                Ensoleillement et îlot de chaleur : <BadgeProvenance p={b.provenance?.ilotChaleur} compact />
                Climat futur : <BadgeProvenance p={b.provenance?.jours35} compact />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Risques, critères, indicateurs                                      */}
      {/* ------------------------------------------------------------------ */}
      <Section titre="Les 4 risques de l’immeuble" sousTitre={`En ${annee}, sans travaux : de 0 (aucun risque) à 100 (risque maximal). Chaque risque se voit dans le jumeau 3D.`}>
        <JaugesRisques r={calc.r} b={b} />
      </Section>

      <Section titre="Les 5 critères du score" sousTitre="Chaque critère est noté de 0 (très bon) à 100 (très mauvais), puis pondéré dans le score A–E.">
        <CartesCriteres c={calc.crit} b={b} annee={annee} />
      </Section>

      <Section titre="Indicateurs clés" sousTitre={`Climat à l’adresse vers ${annee}, et ce que cela donne dans les logements.`}>
        <Indicateurs b={b} annee={annee} synthese={calc.synthese} />
      </Section>

      {/* ------------------------------------------------------------------ */}
      {/* Affiner + données réelles                                           */}
      {/* ------------------------------------------------------------------ */}
      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_370px]">
        <div className="lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1">
          <AffinerScore b={b} confiance={confiance} nbSources={nbSources} />
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <DonneesReelles b={b} base={base} annee={annee} />
        </div>
      </div>

      <div className="mt-10">
        <ListeSources />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Appel à l'action                                                    */}
      {/* ------------------------------------------------------------------ */}
      <section className="relative isolate mt-10 overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 px-5 py-7 text-white sm:px-8 sm:py-8">
        <div aria-hidden className="absolute -right-36 -top-40 -z-10 h-96 w-96" style={{ background: halo(ORANGE, 0.25) }} />
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-bold">Voyez où l’immeuble va céder</h2>
            <p className="mt-1.5 text-white/80">
              Canicule, grand froid, fissures, orage : le jumeau 3D montre chaque faille, ce qu’elle coûtera et la solution.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <a
              href={lien('jumeau')}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 font-bold text-teal-800 shadow-lg transition hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-teal-800"
            >
              <Rotate3d size={19} aria-hidden /> Voir les failles en 3D
            </a>
            <a
              href={lien('plan')}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 font-semibold text-white ring-1 ring-inset ring-white/30 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Plan et budget <ArrowRight size={17} aria-hidden />
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
