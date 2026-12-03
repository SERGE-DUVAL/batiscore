/**
 * Vue assureur — Sophie, responsable innovation chez un assureur (cahier § 1 personas, § 7 point 15, § 5.6).
 * Portefeuille FICTIF de 25 copropriétés (données simulées, PORTEFEUILLE_ASSUREUR) : répartition A–E,
 * montant avancé, sinistres évités, copropriétés ayant voté des travaux, top 5 des immeubles à risque.
 * Le 12 rue des Lilas y figure avec ses chiffres recalculés à l'instant par le moteur (bilanAssureur).
 *
 * Version écrite par l'orchestrateur pour la démo, à partir des graphiques de l'agent « Données et analyses,
 * vue assureur » (src/components/graphiques/Portefeuille) : cet agent peut la remplacer entièrement par sa version.
 */
import { useMemo, type ReactNode } from 'react'
import { ArrowRight, CheckCircle2, Clock3, ShieldCheck, TrendingDown, Users } from 'lucide-react'
import { IMMEUBLES, LOTS, PORTEFEUILLE_ASSUREUR } from '../data'
import { bilanAssureur, lettre, planParDefaut, risques, scoreGlobal } from '../engine'
import { eur } from '../format'
import { useImmeuble } from '../hooks'
import { lien, naviguer } from '../router'
import { useBatiScore } from '../store'
import type { Risques, Scenario } from '../types'
import { Badge, Bouton, cx, Encadre, EnTetePage, Estimation, LienBouton, PastilleLettre } from '../ui'
import { BarresRisques, ICONES_RISQUE, NuageRendement, nomRisque, UnitesLettres, type LigneCopro } from '../components/graphiques/Portefeuille'
import { CadreAnalyse, CeQueCaVeutDire, PiedAnalyse } from '../components/graphiques/elements'
import { nb } from '../components/graphiques/outils'

const ID_DEMO = 'lilas'

/** Risque le plus élevé (les clés du moteur disent « chaleur », les scénarios « canicule »). */
function risquePrincipal(r: Risques): Scenario {
  const valeurs: Array<[Scenario, number]> = [
    ['canicule', r.chaleur],
    ['froid', r.froid],
    ['secheresse', r.secheresse],
    ['orage', r.orage],
  ]
  return valeurs.reduce((a, v) => (v[1] > a[1] ? v : a))[0]
}

function Indicateur({ icone, libelle, valeur, detail, ton = 'neutre' }: { icone: ReactNode; libelle: string; valeur: ReactNode; detail?: ReactNode; ton?: 'neutre' | 'succes' | 'alerte' }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-carte ring-1 ring-slate-200/80">
      <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        <span className={cx('grid h-7 w-7 place-items-center rounded-lg', ton === 'succes' ? 'bg-emerald-50 text-emerald-700' : ton === 'alerte' ? 'bg-red-50 text-red-700' : 'bg-teal-50 text-teal-700')}>{icone}</span>
        {libelle}
      </p>
      <div className="mt-2 font-display text-2xl font-bold leading-tight text-slate-900">{valeur}</div>
      {detail && <p className="mt-1 text-xs leading-snug text-slate-500">{detail}</p>}
    </div>
  )
}

export default function Assureur() {
  const courant = useImmeuble()
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const financement = useBatiScore((s) => s.financement)

  const copros: LigneCopro[] = useMemo(() => {
    // Le 12 rue des Lilas est recalculé par le moteur : avec le plan de l'utilisateur s'il étudie cet immeuble.
    const surLilas = immeubleId === ID_DEMO
    const b = surLilas ? courant.b : IMMEUBLES.lilas
    const lots = surLilas ? courant.lots : LOTS.lilas
    const travaux = surLilas ? courant.travaux : planParDefaut(IMMEUBLES.lilas)
    const score = scoreGlobal(b, 2025)
    const bilan = bilanAssureur(b, lots, travaux, financement)
    return PORTEFEUILLE_ASSUREUR.map((c) =>
      c.id === ID_DEMO
        ? {
            ...c,
            score: Math.round(score),
            lettre: lettre(score),
            risquePrincipal: risquePrincipal(risques(b, 2025)),
            montantAvance: Math.round(bilan.montantAvance),
            sinistresEvites: Math.round(bilan.sinistresEvites),
            direct: true,
          }
        : c,
    )
  }, [courant, immeubleId, financement])

  const t = useMemo(() => {
    const votes = copros.filter((c) => c.travauxVotes)
    const attente = copros.filter((c) => !c.travauxVotes)
    const somme = (l: LigneCopro[], f: (c: LigneCopro) => number) => l.reduce((s, c) => s + f(c), 0)
    const avance = somme(votes, (c) => c.montantAvance)
    const evites = somme(votes, (c) => c.sinistresEvites)
    const aAvancer = somme(attente, (c) => c.montantAvance)
    const evitables = somme(attente, (c) => c.sinistresEvites)
    const logements = somme(copros, (c) => c.logements)
    const top5 = [...copros].sort((a, b) => b.score - a.score).slice(0, 5)
    const exposees = copros.filter((c) => c.lettre === 'D' || c.lettre === 'E').length
    return { votes, attente, avance, evites, aAvancer, evitables, logements, top5, exposees, ratio: avance > 0 ? evites / avance : 0 }
  }, [copros])

  const lilas = copros.find((c) => c.id === ID_DEMO)

  return (
    <div className="space-y-6 pb-10">
      <EnTetePage
        surTitre="Vue assureur · Sophie, responsable innovation"
        titre="Votre portefeuille de copropriétés"
        sousTitre={
          <>
            {copros.length} copropriétés assurées, {nb(t.logements)} logements : où sont les risques, combien avancer pour les travaux de prévention,
            et combien de sinistres cela évite.
          </>
        }
        actions={
          <LienBouton href={lien('financement')} variante="secondaire" iconeDroite={<ArrowRight size={16} />}>
            Le financement côté copropriété
          </LienBouton>
        }
      />

      <Encadre ton="juridique" titre="Portefeuille fictif de démonstration">
        Les 25 copropriétés sont simulées (aucune donnée client). Seul le 12 rue des Lilas est recalculé en direct par le moteur CasaScore, avec le
        plan de travaux et les paramètres de financement choisis dans l’appli. Tous les montants sont des estimations.
      </Encadre>

      {/* Chiffres clés */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Indicateur
          icone={<Users size={16} />}
          libelle="Copropriétés ayant voté des travaux"
          valeur={
            <>
              {t.votes.length} <span className="text-base font-semibold text-slate-500">/ {copros.length}</span>
            </>
          }
          detail={`${t.exposees} copropriétés notées D ou E dans le portefeuille`}
        />
        <Indicateur
          icone={<ShieldCheck size={16} />}
          libelle="Montant avancé"
          valeur={
            <span className="whitespace-nowrap">
              {eur(t.avance)} <Estimation />
            </span>
          }
          detail={`aux ${t.votes.length} copropriétés qui ont voté, remboursé sur 5 ans`}
        />
        <Indicateur
          icone={<TrendingDown size={16} />}
          libelle="Sinistres évités (15 ans)"
          ton="succes"
          valeur={
            <span className="whitespace-nowrap">
              {eur(t.evites)} <Estimation />
            </span>
          }
          detail={t.ratio > 0 ? `1 € avancé évite environ ${nb(t.ratio, 1)} € de sinistres` : undefined}
        />
        <Indicateur
          icone={<Clock3 size={16} />}
          libelle="Encore à déclencher"
          ton="alerte"
          valeur={
            <span className="whitespace-nowrap">
              {eur(t.evitables)} <Estimation />
            </span>
          }
          detail={`de sinistres évitables chez ${t.attente.length} copropriétés, pour ${eur(t.aAvancer)} à avancer (estimation)`}
        />
      </div>

      {/* Top 5 */}
      <CadreAnalyse
        id="assureur-top5"
        numero={1}
        titre="Top 5 des immeubles à risque"
        question="Les copropriétés au score climat le plus élevé, avec leur risque principal : à contacter en priorité."
      >
        <ol className="space-y-2">
          {t.top5.map((c, i) => {
            const Icone = ICONES_RISQUE[c.risquePrincipal]
            return (
              <li
                key={c.id}
                className={cx(
                  'flex flex-col gap-3 rounded-2xl p-3.5 ring-1 ring-inset sm:flex-row sm:items-center',
                  c.direct ? 'bg-teal-50 ring-teal-300' : 'bg-white ring-slate-200',
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-900 text-sm font-bold text-white">{i + 1}</span>
                  <PastilleLettre lettre={c.lettre} taille={34} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {c.nom}, {c.commune}
                      {c.direct && <span className="ml-2 align-middle text-[11px] font-bold uppercase tracking-wide text-teal-700">immeuble de la démo</span>}
                    </p>
                    <p className="text-xs text-slate-600">
                      {c.logements} logements · score climat {nb(c.score)}/100
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <Badge ton="neutre" icone={<Icone size={13} />} className="shrink-0">
                    {nomRisque(c.risquePrincipal)}
                  </Badge>
                  {c.travauxVotes ? (
                    <Badge ton="vert" icone={<CheckCircle2 size={13} />} className="shrink-0">
                      Travaux votés
                    </Badge>
                  ) : (
                    <Badge ton="ambre" icone={<Clock3 size={13} />} className="shrink-0">
                      Pas encore voté
                    </Badge>
                  )}
                  <span className="whitespace-nowrap text-xs text-slate-600">
                    {eur(c.montantAvance)} <Estimation /> {c.travauxVotes ? 'avancés' : 'à avancer'}
                  </span>
                  {c.direct && (
                    <Bouton taille="sm" variante="secondaire" onClick={() => naviguer('diagnostic')} iconeDroite={<ArrowRight size={14} />}>
                      Diagnostic
                    </Bouton>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
        <CeQueCaVeutDire className="mt-4">
          Les 5 immeubles les plus exposés concentrent les sinistres futurs. Leur proposer l’avance des travaux maintenant coûte moins cher que
          d’indemniser fissures, dégâts des eaux et toitures plus tard.
        </CeQueCaVeutDire>
      </CadreAnalyse>

      {/* Répartition A–E */}
      <CadreAnalyse
        id="assureur-lettres"
        numero={2}
        titre="Répartition des copropriétés par lettre CasaScore"
        question="Une case par copropriété, rangée sous sa lettre. Case pleine = travaux votés en AG."
      >
        <UnitesLettres copros={copros} idMisEnAvant={ID_DEMO} />
      </CadreAnalyse>

      {/* Avance contre sinistres évités */}
      <CadreAnalyse
        id="assureur-rendement"
        numero={3}
        titre="Montant avancé contre sinistres évités"
        question="Chaque point est une copropriété. Au-dessus de la diagonale, chaque euro avancé évite plus d’un euro de sinistres."
      >
        <NuageRendement copros={copros} idMisEnAvant={ID_DEMO} />
        {lilas && (
          <CeQueCaVeutDire className="mt-4">
            Pour le 12 rue des Lilas, l’assureur avancerait environ {eur(lilas.montantAvance)} (estimation) et éviterait environ{' '}
            {eur(lilas.sinistresEvites)} de sinistres sur 15 ans (estimation) : la prime peut rester stable.
          </CeQueCaVeutDire>
        )}
      </CadreAnalyse>

      {/* Risques principaux */}
      <CadreAnalyse
        id="assureur-risques"
        numero={4}
        titre="Risque principal des copropriétés"
        question="Combien de copropriétés par risque dominant, et combien ont déjà voté leurs travaux."
      >
        <BarresRisques copros={copros} />
        <PiedAnalyse
          source="Portefeuille simulé (cahier § 7 point 15) ; 12 rue des Lilas calculé par le moteur CasaScore (§ 5.6, bilanAssureur)."
          limites="Données fictives : elles illustrent la méthode, pas un vrai portefeuille. Sinistres évités = risques pondérés couverts par les travaux, sur 15 ans."
        />
      </CadreAnalyse>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <LienBouton href={lien('accueil')} variante="secondaire">
          Accueil
        </LienBouton>
        <LienBouton href={lien('diagnostic')} iconeDroite={<ArrowRight size={16} />}>
          Diagnostic du 12 rue des Lilas
        </LienBouton>
      </div>
    </div>
  )
}
