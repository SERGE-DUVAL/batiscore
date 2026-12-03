/**
 * Vue assureur (cahier § 7 point 15, § 5.6 et § 2) — Sophie, responsable innovation chez un assureur.
 * Elle veut faire agir les assurés AVANT le sinistre.
 *
 * - Portefeuille FICTIF de 25 copropriétés (PORTEFEUILLE_ASSUREUR) : badge « Simulé » partout.
 * - La ligne du 12 rue des Lilas est recalculée en direct par le moteur : score, risques, bilan assureur
 *   (avec le plan de travaux et le financement en cours) et vote simulé en AG.
 * - Aucune formule métier ici : uniquement des appels au moteur et des sommes sur le portefeuille.
 */
import { useMemo, type ReactNode } from 'react'
import { ArrowRight, BadgeCheck, Building, CircleCheck, Handshake, HandCoins, Info, ShieldCheck, Sparkles, Telescope, TrendingUp, Vote } from 'lucide-react'
import { ADRESSE_DEMO, IMMEUBLES, LOTS, PORTEFEUILLE_ASSUREUR } from '../data'
import { bilanAssureur, lettre as lettreDuScore, planParDefaut, risques, scoreGlobal, simulerVote } from '../engine'
import { useImmeuble } from '../hooks'
import { lien, naviguer } from '../router'
import { useBatiScore } from '../store'
import type { Lettre, Provenance, Risques, Scenario } from '../types'
import {
  Badge,
  BadgeProvenance,
  BarreProgression,
  Bouton,
  Card,
  couleurRisque,
  cx,
  DEFINITIONS,
  Encadre,
  EnTetePage,
  Estimation,
  InfoBulle,
  LienBouton,
  Montant,
  PastilleLettre,
  Stat,
} from '../ui'
import { eur, nombre } from '../format'
import { VueTableau } from '../components/graphiques/elements'
import { nb } from '../components/graphiques/outils'
import { BarresRisques, ICONES_RISQUE, nomRisque, NuageRendement, UnitesLettres, type LigneCopro } from '../components/graphiques/Portefeuille'

const PROV_PORTEFEUILLE: Provenance = { type: 'simule', source: 'Portefeuille fictif', detail: '25 copropriétés inventées pour la démonstration' }
const PROV_MOTEUR: Provenance = { type: 'simule', source: 'Moteur CasaScore', detail: 'calcul en direct sur l’immeuble de démonstration' }

/** Clé du moteur (risques) → scénario affiché. */
const SCENARIO_DU_RISQUE: Record<keyof Risques, Scenario> = { chaleur: 'canicule', froid: 'froid', secheresse: 'secheresse', orage: 'orage' }

/** Les sommes d'estimations sont arrondies à la centaine d'euros. */
function arrondi100(x: number): number {
  return Math.round(x / 100) * 100
}

function somme<T>(liste: T[], f: (x: T) => number): number {
  return liste.reduce((s, x) => s + (Number.isFinite(f(x)) ? f(x) : 0), 0)
}

/** Le 12 rue des Lilas recalculé en direct (plan de travaux et financement du parcours en cours). */
function useLilasEnDirect() {
  const imm = useImmeuble()
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const connue = useBatiScore((s) => s.connue)
  const financement = useBatiScore((s) => s.financement)
  const modeRepartition = useBatiScore((s) => s.modeRepartition)
  return useMemo(() => {
    const courant = immeubleId === 'lilas' && connue
    const b = courant ? imm.b : IMMEUBLES.lilas
    const lots = LOTS.lilas
    const planDuParcours = courant && imm.travaux.length > 0
    const travaux = planDuParcours ? imm.travaux : planParDefaut(IMMEUBLES.lilas)
    const score = scoreGlobal(b, 2025)
    const scoreApres = scoreGlobal(b, 2025, travaux)
    const r = risques(b, 2025)
    const cles = Object.keys(r) as Array<keyof Risques>
    const clePrincipale = cles.reduce((m, k) => (r[k] > r[m] ? k : m), cles[0])
    const bilan = bilanAssureur(b, lots, travaux, financement)
    const voteSans = simulerVote(b, lots, travaux, { mode: modeRepartition, financement, avecArgumentaire: false })
    const voteAvec = simulerVote(b, lots, travaux, { mode: modeRepartition, financement, avecArgumentaire: true })
    return {
      courant,
      planDuParcours,
      b,
      score,
      scoreApres,
      lettre: lettreDuScore(score),
      lettreApres: lettreDuScore(scoreApres),
      risques: r,
      principal: SCENARIO_DU_RISQUE[clePrincipale],
      bilan,
      voteSans,
      voteAvec,
      financement,
      nbTravaux: travaux.length,
    }
  }, [imm.b, imm.travaux, immeubleId, connue, financement, modeRepartition])
}

export default function Assureur() {
  const lilas = useLilasEnDirect()
  const choisirAdresse = useBatiScore((s) => s.choisirAdresse)

  const lignes: LigneCopro[] = useMemo(
    () =>
      PORTEFEUILLE_ASSUREUR.map((c) =>
        c.id === 'lilas'
          ? {
              ...c,
              score: Math.round(lilas.score),
              lettre: lilas.lettre,
              risquePrincipal: lilas.principal,
              logements: lilas.b.nbLogements,
              montantAvance: Math.round(lilas.bilan.montantAvance),
              sinistresEvites: Math.round(lilas.bilan.sinistresEvites),
              direct: true,
            }
          : c,
      ),
    [lilas],
  )

  const k = useMemo(() => {
    const exposes = lignes.filter((c) => c.lettre === 'D' || c.lettre === 'E')
    const votes = lignes.filter((c) => c.travauxVotes)
    const nonVotes = lignes.filter((c) => !c.travauxVotes)
    const avanceTotal = somme(lignes, (c) => c.montantAvance)
    const evitesTotal = somme(lignes, (c) => c.sinistresEvites)
    const avanceVotes = somme(votes, (c) => c.montantAvance)
    const evitesVotes = somme(votes, (c) => c.sinistresEvites)
    return {
      n: lignes.length,
      logements: somme(lignes, (c) => c.logements),
      exposes: exposes.length,
      exposesVotes: exposes.filter((c) => c.travauxVotes).length,
      votes: votes.length,
      nonVotes: nonVotes.length,
      avanceVotes: arrondi100(avanceVotes),
      evitesVotes: arrondi100(evitesVotes),
      ratioVotes: avanceVotes > 0 ? evitesVotes / avanceVotes : null,
      avancePotentiel: arrondi100(somme(nonVotes, (c) => c.montantAvance)),
      evitesPotentiel: arrondi100(somme(nonVotes, (c) => c.sinistresEvites)),
      ratioGlobal: avanceTotal > 0 ? evitesTotal / avanceTotal : null,
      top5: [...lignes].sort((a, b) => b.score - a.score || b.logements - a.logements).slice(0, 5),
    }
  }, [lignes])

  const ouvrirDiagnosticLilas = () => {
    if (!lilas.courant) choisirAdresse({ saisie: ADRESSE_DEMO, adresse: null, id: 'lilas', connue: true })
    naviguer('diagnostic')
  }

  return (
    <div>
      <EnTetePage
        surTitre="Vue assureur · Sophie, responsable innovation"
        titre="Faire agir les assurés avant le sinistre"
        sousTitre={`Votre portefeuille de ${k.n} copropriétés vu par CasaScore : qui est exposé, qui a déjà voté des travaux, et ce que la prévention vous rapporte.`}
        actions={<BadgeProvenance p={PROV_PORTEFEUILLE} />}
      />

      <Encadre ton="juridique" icone={<Info size={18} className="text-violet-600" />} className="mb-5 ring-violet-200">
        <span className="font-semibold">Portefeuille fictif : données simulées.</span> Les {k.n - 1} autres copropriétés, leurs scores et leurs montants sont inventés pour la
        démonstration. Seul le 12 rue des Lilas est recalculé à l’instant par le moteur CasaScore. Tous les montants sont des estimations.
      </Encadre>

      {/* Message clé */}
      <section aria-labelledby="titre-message" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-teal-900 p-5 text-white shadow-flottant sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-teal-500/20 blur-3xl" aria-hidden />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-200">
              <ShieldCheck size={15} aria-hidden /> Le message de CasaScore
            </p>
            <h2 id="titre-message" className="mt-2 font-display text-2xl font-bold leading-tight sm:text-3xl">
              Chaque euro investi en prévention évite {k.ratioGlobal !== null ? nb(k.ratioGlobal, 1) : '—'}{' '}€ de sinistres.
            </h2>
            <p className="mt-1.5 text-xs text-teal-100/80">
              Estimation sur les {k.n} copropriétés du portefeuille fictif, si chacune vote son plan de travaux.
            </p>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-slate-200">
              Mais <strong className="text-white">{k.exposesVotes === 0 ? 'aucune' : k.exposesVotes}</strong> des {k.exposes} copropriétés notées D ou E n’a encore voté de
              travaux. CasaScore leur montre le risque, le plan et le financement, pour qu’elles décident en AG <InfoBulle texte={DEFINITIONS.ag} sombre /> avant le sinistre.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <LienBouton href={lien('financement')} variante="orange" iconeDroite={<ArrowRight size={16} />}>
                Simuler le financement
              </LienBouton>
              <Bouton
                variante="secondaire"
                className="!bg-white/10 !text-white !ring-white/25 hover:!bg-white/20"
                onClick={() => document.getElementById('zoom-lilas')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              >
                Zoom sur le 12 rue des Lilas
              </Bouton>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <Comparaison
              titre={`Déjà engagé : ${k.votes} copropriétés ont voté`}
              avance={k.avanceVotes}
              evites={k.evitesVotes}
              icone={<CircleCheck size={16} className="text-teal-300" aria-hidden />}
            />
            <Comparaison
              titre={`À aller chercher : ${k.nonVotes} copropriétés`}
              avance={k.avancePotentiel}
              evites={k.evitesPotentiel}
              icone={<TrendingUp size={16} className="text-orange-300" aria-hidden />}
            />
          </div>
        </div>
      </section>

      {/* Indicateurs */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat icone={<Building size={14} />} libelle="Copropriétés assurées" valeur={k.n} detail={`${nombre(k.logements)} logements`} provenance={PROV_PORTEFEUILLE} />
        <Stat
          icone={<ShieldCheck size={14} />}
          libelle="Exposées (D ou E)"
          valeur={k.exposes}
          ton="alerte"
          detail={`${nb((k.exposes / Math.max(1, k.n)) * 100)} % du portefeuille`}
          provenance={PROV_PORTEFEUILLE}
        />
        <Stat
          icone={<Vote size={14} />}
          libelle="Ont voté des travaux"
          valeur={
            <>
              {k.votes}
              <span className="text-base font-semibold text-slate-400"> / {k.n}</span>
            </>
          }
          detail={`dont ${k.exposesVotes} parmi les D et E`}
          provenance={PROV_PORTEFEUILLE}
        />
        <Stat
          icone={<HandCoins size={14} />}
          libelle="Montant avancé"
          valeur={<MontantSouple valeur={k.avanceVotes} />}
          detail={`pour les ${k.votes} copropriétés qui ont voté`}
          provenance={PROV_PORTEFEUILLE}
        />
        <Stat
          icone={<BadgeCheck size={14} />}
          libelle="Sinistres évités"
          valeur={<MontantSouple valeur={k.evitesVotes} />}
          ton="bon"
          detail={k.ratioVotes !== null ? `soit ${nb(k.ratioVotes, 1)} € par euro avancé, chez celles qui ont voté` : undefined}
          provenance={PROV_PORTEFEUILLE}
          className="col-span-2 sm:col-span-1"
        />
      </div>

      {/* Graphiques */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card
          className="min-w-0"
          titre="Répartition A–E et travaux votés"
          sousTitre="Une case par copropriété. Les plus exposées n’ont rien voté."
          action={<BadgeProvenance p={PROV_PORTEFEUILLE} compact />}
        >
          <UnitesLettres copros={lignes} idMisEnAvant="lilas" />
          <VueTableau
            titre="Copropriétés par lettre"
            colonnes={['Lettre', 'Copropriétés', 'Travaux votés', 'Pas encore votés']}
            alignDroite={[1, 2, 3]}
            lignes={(['A', 'B', 'C', 'D', 'E'] as const).map((l) => {
              const du = lignes.filter((c) => c.lettre === l)
              const v = du.filter((c) => c.travauxVotes).length
              return [l, du.length, v, du.length - v]
            })}
          />
        </Card>
        <Card
          className="min-w-0"
          titre="Ce que rapporte la prévention"
          sousTitre="Montant avancé et sinistres évités, copropriété par copropriété."
          action={<BadgeProvenance p={PROV_PORTEFEUILLE} compact />}
        >
          <NuageRendement copros={lignes} idMisEnAvant="lilas" />
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            Sinistres évités = risques pondérés des fondations, du toit et des colonnes d’eau (cahier § 5.6). Au-dessus de la diagonale, la prévention coûte moins cher
            que les sinistres.
          </p>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="min-w-0" titre="Top 5 des immeubles à risque" sousTitre="Classés par score climat. À contacter en priorité." icone={<Sparkles size={18} />} action={<BadgeProvenance p={PROV_PORTEFEUILLE} compact />}>
          <ol className="divide-y divide-slate-100">
            {k.top5.map((c, i) => (
              <LigneTop key={c.id} rang={i + 1} c={c} />
            ))}
          </ol>
          <VueTableau
            titre="Portefeuille de copropriétés"
            libelle={`Voir les ${k.n} copropriétés en tableau`}
            colonnes={['Copropriété', 'Commune', 'Logements', 'Score', 'Risque principal', 'Avance (estimation)', 'Sinistres évités (estimation)', 'Travaux']}
            alignDroite={[2, 3, 5, 6]}
            lignes={[...lignes]
              .sort((a, b) => b.score - a.score)
              .map((c) => [
                `${c.nom}${c.direct ? ' (en direct)' : ''}`,
                c.commune,
                c.logements,
                `${c.score} (${c.lettre})`,
                nomRisque(c.risquePrincipal),
                eur(c.montantAvance),
                eur(c.sinistresEvites),
                c.travauxVotes ? 'votés' : 'pas encore',
              ])}
          />
        </Card>
        <Card className="min-w-0" titre="Risque principal" sousTitre={`Le risque le plus fort de chaque copropriété (${k.n}).`} action={<BadgeProvenance p={PROV_PORTEFEUILLE} compact />}>
          <BarresRisques copros={lignes} />
        </Card>
      </div>

      {/* Zoom en direct */}
      <ZoomLilas lilas={lilas} onDiagnostic={ouvrirDiagnosticLilas} />

      {/* Prochaines étapes */}
      <Encadre ton="attention" icone={<Telescope size={18} />} titre="Prochaines étapes avec un assureur partenaire" className="mt-5">
        <ul className="list-disc space-y-1 pl-4">
          <li>
            Remplacer ce portefeuille fictif par les <strong>sinistres réels</strong> de l’assureur (anonymisés).
          </li>
          <li>
            Entraîner alors un <strong>modèle de machine learning supervisé</strong> qui prédit les sinistres de chaque immeuble. Il est exclu de cette démo : il faut d’abord
            ces données.
          </li>
          <li>Brancher les données Geominnov réelles (ensoleillement, îlot de chaleur) et lancer un pilote en Île-de-France.</li>
        </ul>
      </Encadre>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Composants de la page
// ---------------------------------------------------------------------------

/** Montant suivi de « estimation », qui passe à la ligne sur petit écran (le badge, pas le chiffre). */
function MontantSouple({ valeur }: { valeur: number }) {
  return (
    <span>
      <span className="whitespace-nowrap tabular-nums">{eur(valeur)}</span> <Estimation />
    </span>
  )
}

function Comparaison({ titre, avance, evites, icone }: { titre: string; avance: number; evites: number; icone: ReactNode }) {
  const max = Math.max(avance, evites, 1)
  return (
    <div className="rounded-2xl bg-white/[0.07] p-4 ring-1 ring-inset ring-white/10">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
        {icone}
        {titre}
      </p>
      <div className="mt-3 space-y-2.5">
        <div>
          <div className="flex items-baseline justify-between gap-2 text-xs text-slate-300">
            <span>Avancé par l’assureur</span>
            <Montant valeur={avance} sombre className="text-sm font-bold text-white" />
          </div>
          <div className="mt-1 h-2 rounded-full bg-white/10">
            <div className="h-full rounded-full bg-slate-300" style={{ width: `${(avance / max) * 100}%` }} />
          </div>
        </div>
        <div>
          <div className="flex items-baseline justify-between gap-2 text-xs text-slate-300">
            <span>Sinistres évités</span>
            <Montant valeur={evites} sombre className="text-sm font-bold text-white" />
          </div>
          <div className="mt-1 h-2 rounded-full bg-white/10">
            <div className="h-full rounded-full bg-teal-400" style={{ width: `${(evites / max) * 100}%` }} />
          </div>
        </div>
      </div>
    </div>
  )
}

function LigneTop({ rang, c }: { rang: number; c: LigneCopro }) {
  const Icone = ICONES_RISQUE[c.risquePrincipal]
  return (
    <li className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3 md:grid-cols-[auto_auto_minmax(0,1fr)_auto]">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white" aria-label={`Rang ${rang}`}>
        {rang}
      </span>
      <PastilleLettre lettre={c.lettre} taille={34} />
      <div className="min-w-0">
        <p className="truncate font-semibold text-slate-900">
          {c.nom}
          {c.direct && (
            <Badge ton="teal" className="ml-1.5 align-middle">
              en direct
            </Badge>
          )}
        </p>
        <p className="text-xs text-slate-500">
          {c.commune} · {c.logements} logements · score {c.score}/100
        </p>
        <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
          <Icone size={13} className="text-slate-500" aria-hidden />
          {nomRisque(c.risquePrincipal)}
        </p>
      </div>
      <div className="col-start-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 md:col-start-4 md:justify-end">
        <div className="flex flex-col gap-0.5 text-xs text-slate-500 md:items-end">
          <span>
            avance <Montant valeur={c.montantAvance} className="font-semibold text-slate-800" />
          </span>
          <span>
            évite <Montant valeur={c.sinistresEvites} className="font-semibold text-emerald-700" />
          </span>
        </div>
        <Badge ton={c.travauxVotes ? 'vert' : 'rouge'} className="shrink-0">
          {c.travauxVotes ? 'Travaux votés' : 'Rien de voté'}
        </Badge>
      </div>
    </li>
  )
}

type Lilas = ReturnType<typeof useLilasEnDirect>

const LIBELLES_RISQUE: Array<{ cle: keyof Risques; scenario: Scenario }> = [
  { cle: 'chaleur', scenario: 'canicule' },
  { cle: 'froid', scenario: 'froid' },
  { cle: 'secheresse', scenario: 'secheresse' },
  { cle: 'orage', scenario: 'orage' },
]

function ZoomLilas({ lilas, onDiagnostic }: { lilas: Lilas; onDiagnostic: () => void }) {
  const { bilan, voteSans, voteAvec, financement } = lilas
  const ratio = bilan.ratio
  return (
    <section id="zoom-lilas" aria-labelledby="titre-zoom" className="mt-5 scroll-mt-24 rounded-3xl border-2 border-teal-600/30 bg-white p-4 shadow-carte sm:p-6">
      <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Zoom sur une copropriété du portefeuille</p>
          <h2 id="titre-zoom" className="mt-0.5 font-display text-xl font-bold text-slate-900 sm:text-2xl">
            12 rue des Lilas, Montreuil
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Recalculé à l’instant par le moteur CasaScore, avec {lilas.planDuParcours ? 'le plan de travaux et le financement de votre parcours' : 'le plan de travaux par défaut et le financement en cours'}.
          </p>
        </div>
        <Badge ton="teal" icone={<span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-500" aria-hidden />} className="self-start">
          Calcul en direct
        </Badge>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Score et risques */}
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/80">
          <p className="text-sm font-semibold text-slate-800">Score climat 2025</p>
          <div className="mt-2 flex items-center gap-3">
            <PastilleLettre lettre={lilas.lettre as Lettre} taille={48} />
            <ArrowRight size={18} className="text-slate-400" aria-hidden />
            <PastilleLettre lettre={lilas.lettreApres as Lettre} taille={48} />
            <p className="text-sm leading-snug text-slate-600">
              <strong className="font-display text-lg text-slate-900">{nb(lilas.score)}</strong>/100 aujourd’hui
              <br />
              <strong className="font-display text-lg text-slate-900">{nb(lilas.scoreApres)}</strong>/100 après travaux
            </p>
          </div>
          <ul className="mt-4 space-y-2.5">
            {LIBELLES_RISQUE.map(({ cle, scenario }) => {
              const v = lilas.risques[cle]
              const Icone = ICONES_RISQUE[scenario]
              const principal = scenario === lilas.principal
              return (
                <li key={cle}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className={cx('inline-flex items-center gap-1.5', principal ? 'font-bold text-slate-900' : 'text-slate-600')}>
                      <Icone size={13} className="text-slate-500" aria-hidden />
                      {nomRisque(scenario)}
                      {principal && <Badge ton="rouge">risque principal</Badge>}
                    </span>
                    <span className="font-semibold tabular-nums text-slate-800">{nb(v)}/100</span>
                  </div>
                  <BarreProgression valeur={v} couleur={couleurRisque(v)} hauteur={6} ariaLabel={`Risque ${nomRisque(scenario)} : ${nb(v)} sur 100`} />
                </li>
              )
            })}
          </ul>
          <div className="mt-3">
            <BadgeProvenance p={PROV_MOTEUR} compact />
          </div>
        </div>

        {/* Bilan assureur */}
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/80">
          <p className="text-sm font-semibold text-slate-800">Bilan pour l’assureur</p>
          <dl className="mt-2 space-y-2 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <dt className="text-slate-600">Montant avancé ({nb(financement.partAvancee * 100)} %)</dt>
              <dd>
                <Montant valeur={bilan.montantAvance} className="font-display text-lg font-bold text-slate-900" />
              </dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <dt className="text-slate-600">Sinistres évités (15 ans)</dt>
              <dd>
                <Montant valeur={bilan.sinistresEvites} className="font-display text-lg font-bold text-emerald-700" />
              </dd>
            </div>
          </dl>
          {bilan.detail.length > 0 && (
            <ul className="mt-2 space-y-1 border-t border-slate-200 pt-2 text-xs text-slate-600">
              {bilan.detail.map((d) => (
                <li key={d.id} className="flex items-baseline justify-between gap-2">
                  <span>{d.titre}</span>
                  <Montant valeur={d.pondere} className="font-semibold text-slate-800" />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 rounded-xl bg-teal-700 px-3 py-2 text-sm font-semibold leading-snug text-white">
            {ratio > 0
              ? `Chaque euro investi en prévention évite ${nb(ratio, 1)} € de sinistres.`
              : 'Aucun montant avancé avec ce plan : réglez le financement pour voir le retour.'}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Remboursé sur {financement.dureeAns} ans à {nb(financement.taux * 100, 1)} %. La prime d’assurance reste stable.
          </p>
        </div>

        {/* Vote en AG */}
        <div className="flex flex-col rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/80">
          <p className="flex items-center gap-1 text-sm font-semibold text-slate-800">
            Vote simulé en AG <InfoBulle texte={DEFINITIONS.article25} />
          </p>
          <div className="mt-3 space-y-3">
            <LigneVote libelle="Sans argumentaire" pour={voteSans.pour} adopte={voteSans.adopte} />
            <LigneVote libelle="Avec CasaScore" pour={voteAvec.pour} adopte={voteAvec.adopte} />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Tantièmes favorables sur 1000 <InfoBulle texte={DEFINITIONS.tantiemes} />. Il en faut plus de 500. Les argumentaires montrent à chacun ce qu’il gagne.
          </p>
          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <LienBouton href={lien('financement')} taille="sm" iconeDroite={<ArrowRight size={15} />}>
              Régler le financement
            </LienBouton>
            {lilas.courant ? (
              <LienBouton href={lien('diagnostic')} taille="sm" variante="secondaire">
                Voir le diagnostic
              </LienBouton>
            ) : (
              <Bouton taille="sm" variante="secondaire" onClick={onDiagnostic}>
                Ouvrir le diagnostic
              </Bouton>
            )}
          </div>
        </div>
      </div>
      <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-slate-500">
        <Handshake size={14} className="mt-0.5 shrink-0 text-slate-400" aria-hidden />
        <span className="min-w-0">La prochaine AG est le bon moment pour proposer l’avance de l’assureur : la prime reste stable, le risque baisse.</span>
      </p>
    </section>
  )
}

function LigneVote({ libelle, pour, adopte }: { libelle: string; pour: number; adopte: boolean }) {
  const v = Math.max(0, Math.min(1000, pour))
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
        <span className="text-slate-700">{libelle}</span>
        <span className="tabular-nums">
          <strong className="font-display text-lg text-slate-900">{nb(v)}</strong>
          <span className="text-slate-500"> / 1000</span>
        </span>
      </div>
      <div className="relative h-2.5 rounded-full bg-slate-200" role="img" aria-label={`${libelle} : ${nb(v)} tantièmes pour sur 1000, ${adopte ? 'adopté' : 'rejeté'}`}>
        <div className={cx('h-full rounded-full', adopte ? 'bg-teal-600' : 'bg-slate-400')} style={{ width: `${v / 10}%` }} />
        <span className="absolute -top-1 bottom-[-4px] w-0.5 bg-slate-900" style={{ left: '50%' }} aria-hidden />
      </div>
      <p className={cx('mt-1 text-xs font-semibold', adopte ? 'text-emerald-700' : 'text-red-700')}>{adopte ? 'Adopté' : 'Rejeté'}</p>
    </div>
  )
}
