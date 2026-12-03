/**
 * Écran « Plan et budget » (cahier § 4.3, § 4.4, § 4.5, § 5.1 et § 7 point 5).
 * - l'accroche « Si ça arrive : 160 000 € — La solution : 25 500 € » et le passage de lettre D → B ;
 * - le phasage en 3 étapes et les solutions en 3 colonnes à cocher (basculerTravail) ;
 * - le budget : total, aides détaillées, net à répartir, et les 4 chiffres pour Maya ;
 * - « Ne rien faire coûte plus cher » : une carte par conséquence et le grand total sur 15 ans.
 * Tous les chiffres viennent du moteur de calcul (src/engine.ts) ; chaque montant porte la mention « estimation ».
 */
import { ArrowRight, Building2, RotateCcw } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { BlocBudget, ChiffresMaya } from '../components/plan/Budget'
import { CORRECTIF_ESTIMATION, nomCourt } from '../components/plan/communs'
import { CarteConsequence, HeroInaction, solutionsManquantes, TotalQuinzeAns } from '../components/plan/Inaction'
import { CarteNote } from '../components/plan/Note'
import { FrisePhases } from '../components/plan/Phases'
import { RecapCollant } from '../components/plan/Recap'
import { ColonnesSolutions } from '../components/plan/Solutions'
import { adresseComplete } from '../data'
import { aides, budget, consequences, ficheLot, lettreImmeuble, phraseAvenir, planParDefaut, scoreGlobal, totalInaction } from '../engine'
import { useImmeuble } from '../hooks'
import { lien } from '../router'
import { lotMaya, useBatiScore } from '../store'
import type { SolutionId } from '../types'
import { Badge, Bouton, EnTetePage, LienBouton, Section } from '../ui'

export default function Plan() {
  const { b, lots: lotsBruts, travaux } = useImmeuble()
  const lots = useMemo(() => lotsBruts ?? [], [lotsBruts])
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const mode = useBatiScore((s) => s.modeRepartition)
  const financement = useBatiScore((s) => s.financement)
  const basculerTravail = useBatiScore((s) => s.basculerTravail)
  const setTravaux = useBatiScore((s) => s.setTravaux)

  const d = useMemo(() => {
    const bud = budget(b, travaux)
    const ai = aides(b, lots, travaux)
    const cons = consequences(b, lots, travaux)
    const utiles = cons.filter((c) => c.applicable)
    const tot = totalInaction(cons)
    const lot = lots.find((l) => l.id === lotMaya(immeubleId)) ?? lots.find((l) => l.porteuse) ?? lots[0] ?? null
    const fiche = lot ? ficheLot(b, lots, lot, travaux, 2025, mode, financement) : null
    // L'exemple phare du cahier : les fondations (160 000 € contre 25 500 €) ; sinon le meilleur ratio.
    const vedette =
      utiles.find((c) => c.id === 'k1' && c.coutSolution !== null) ??
      [...utiles].filter((c) => c.ratio !== null).sort((x, y) => (y.ratio ?? 0) - (x.ratio ?? 0))[0] ??
      null
    const defaut = planParDefaut(b)
    return {
      bud,
      ai,
      utiles,
      horsSujet: cons.filter((c) => !c.applicable),
      tot,
      lot,
      fiche,
      vedette,
      estDefaut: defaut.length === travaux.length && defaut.every((id) => travaux.includes(id)),
      lettres: {
        avant2025: lettreImmeuble(b, 2025),
        apres2025: lettreImmeuble(b, 2025, travaux),
        avant2050: lettreImmeuble(b, 2050),
        apres2050: lettreImmeuble(b, 2050, travaux),
      },
      scoreAvant: scoreGlobal(b, 2025),
      scoreApres: scoreGlobal(b, 2025, travaux),
      phraseSans: phraseAvenir(b),
      phraseAvec: phraseAvenir(b, travaux),
    }
  }, [b, lots, travaux, immeubleId, mode, financement])

  /** Ajoute au plan les solutions données (sans retirer celles qui y sont déjà). */
  const ajouter = useCallback(
    (ids: SolutionId[]) => {
      for (const id of ids) if (!useBatiScore.getState().travaux.includes(id)) basculerTravail(id)
    },
    [basculerTravail],
  )
  const revenirAuDefaut = useCallback(() => setTravaux(planParDefaut(b)), [setTravaux, b])
  const voirRisques = useCallback(() => {
    document.getElementById('risques')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const boutonDefaut = (
    <Bouton variante="secondaire" icone={<RotateCcw size={16} />} onClick={revenirAuDefaut} disabled={d.estDefaut} title={d.estDefaut ? 'Le plan par défaut est déjà affiché' : undefined}>
      Revenir au plan par défaut
    </Bouton>
  )

  return (
    <div className={CORRECTIF_ESTIMATION}>
      <EnTetePage
        surTitre="Étape 3 · Plan et budget"
        titre="Agir coûte moins cher que subir"
        sousTitre={
          <>
            Cochez les solutions qui vous conviennent : budget, aides, note et risques se recalculent en direct.{' '}
            <span className="whitespace-nowrap">Tous les montants sont des estimations</span>, à confirmer par devis.
          </>
        }
        actions={
          <>
            {boutonDefaut}
            <LienBouton href={lien('convaincre')} iconeDroite={<ArrowRight size={16} />}>
              Convaincre les copropriétaires
            </LienBouton>
          </>
        }
      />

      {/* 1. L'accroche : « 160 000 € contre 25 500 € » et la note D → B */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        {d.vedette && (
          <HeroInaction
            c={d.vedette}
            nbRisques={d.utiles.length}
            manquantes={solutionsManquantes(d.vedette, b, travaux)}
            onVoirTout={voirRisques}
            onAjouter={ajouter}
          />
        )}
        <CarteNote
          b={b}
          {...d.lettres}
          scoreAvant={d.scoreAvant}
          scoreApres={d.scoreApres}
          phraseSans={d.phraseSans}
          phraseAvec={d.phraseAvec}
          plusieursTravaux={travaux.length > 0}
        />
      </div>

      {/* 2. Le phasage en 3 étapes */}
      <Section titre="Le plan en 3 étapes" sousTitre="On commence par ce qui est gratuit et urgent, puis viennent les gros travaux votés en AG.">
        <FrisePhases b={b} travaux={travaux} bud={d.bud} />
      </Section>

      {/* 3. Les solutions à cocher */}
      <Section
        titre={
          <span className="flex flex-wrap items-center gap-2">
            Choisissez les solutions
            {d.estDefaut ? <Badge ton="teal">Plan par défaut</Badge> : <Badge ton="orange">Plan personnalisé</Badge>}
          </span>
        }
        sousTitre={
          <>
            Pour <span className="inline-flex items-center gap-1 font-medium text-slate-700"><Building2 size={13} aria-hidden /> {adresseComplete(b)}</span>. Cochez ou décochez :
            tous les chiffres de la page suivent.
          </>
        }
      >
        <ColonnesSolutions b={b} travaux={travaux} cons={d.utiles} bud={d.bud} onBasculer={basculerTravail} />
        <RecapCollant
          collectif={d.bud.collectif}
          aides={d.ai.total}
          net={d.ai.net}
          coutLot={d.fiche ? d.fiche.part + d.fiche.individuel : null}
          prenom={d.lot ? nomCourt(d.lot) : ''}
          lettreAvant={d.lettres.avant2025}
          lettreApres={d.lettres.apres2025}
        />
      </Section>

      {/* 4. Le budget et les 4 chiffres pour Maya */}
      <Section titre="Le budget et les aides" sousTitre="Ce que paie la copropriété, ce que paient les aides, et ce que cela change pour chacun.">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <BlocBudget b={b} lots={lots} travaux={travaux} bud={d.bud} ai={d.ai} onAjouter={(id) => ajouter([id])} />
          {d.lot && d.fiche && <ChiffresMaya b={b} lot={d.lot} fiche={d.fiche} mode={mode} financement={financement} />}
        </div>
      </Section>

      {/* 5. Ne rien faire coûte plus cher */}
      <Section
        id="risques"
        className="scroll-mt-20"
        titre="Ne rien faire coûte plus cher"
        sousTitre="Ce qui peut arriver d’ici 15 ans si on ne fait rien, face au prix de la solution. Sources citées sur chaque carte."
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {d.utiles.map((c) => (
            <CarteConsequence key={c.id} c={c} b={b} travaux={travaux} onAjouter={ajouter} vedette={c.id === d.vedette?.id} />
          ))}
        </div>
        {d.horsSujet.length > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            Ne concernent pas cet immeuble : {d.horsSujet.map((c) => c.court.toLowerCase()).join(', ')}.
          </p>
        )}
        <div className="mt-5">
          <TotalQuinzeAns tot={d.tot} net={d.ai.net} nbRisques={d.utiles.length} />
        </div>
      </Section>

      {/* 6. La suite du parcours */}
      <section className="relative isolate mt-10 overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 to-teal-800 p-6 text-white shadow-flottant sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 -z-10 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="lg:max-w-lg">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-100">Prochaine étape</p>
            <h2 className="mt-1 font-display text-2xl font-bold">Convaincre les copropriétaires</h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-teal-50">
              BatiScore prépare un message pour chaque voisin, avec ses propres chiffres : degrés gagnés, mensualité, valeur de son logement.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:shrink-0 lg:flex-nowrap">
            <LienBouton href={lien('convaincre')} variante="secondaire" taille="lg" iconeDroite={<ArrowRight size={18} />}>
              Convaincre les copropriétaires
            </LienBouton>
            <LienBouton href={lien('apres-travaux')} variante="fantome" taille="lg" className="text-white hover:bg-white/10 focus-visible:ring-white">
              Voir l’immeuble après travaux
            </LienBouton>
          </div>
        </div>
      </section>
    </div>
  )
}
