/**
 * Écran « Données et analyses » (cahier § 15, § 4 bis et § 7 point 14).
 *
 * Les résultats du datamining (`npm run datamining`) : vraies données publiques extraites, nettoyées, croisées
 * et analysées pour l'adresse (Open-Meteo CMIP6 et ERA5, BDNB, Géorisques, DVF). Ils sont lus dans le cache
 * `public/data/<id>.json`, que l'application charge pour les 3 adresses de démonstration.
 * Pour chaque graphique : « Ce que ça veut dire », la source, la date d'extraction et les limites (§ 15.4).
 * Adresse inconnue : message clair et résumé des vraies données disponibles, et un exemple complet à ouvrir.
 * Aucun calcul métier ici : on affiche les résultats du datamining tels quels.
 */
import { useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  BrickWall,
  Building,
  ClipboardList,
  CloudRain,
  Database,
  Euro,
  ExternalLink,
  FileText,
  FlaskConical,
  Info,
  Layers,
  ListChecks,
  MapPin,
  RefreshCw,
  Rocket,
  Search,
  Target,
  Telescope,
  ThermometerSun,
  Workflow,
  type LucideIcon,
} from 'lucide-react'
import { IMMEUBLES, SOURCES } from '../data'
import { chargerCache } from '../donnees/charger'
import type { AnalysesBatiments, DonneesCache, DonneesReelles, IndicateurTendance, OrigineBloc } from '../donnees/types'
import { dateFr, nombre } from '../format'
import { lien } from '../router'
import { useBatiScore } from '../store'
import type { IdImmeuble, Lettre, Provenance, SourceCitee } from '../types'
import {
  Badge,
  BadgeProvenance,
  Bouton,
  Card,
  Chargeur,
  cx,
  DEFINITIONS,
  Encadre,
  EnTetePage,
  InfoBulle,
  Interrupteur,
  LienBouton,
  PastilleLettre,
  Segmented,
  Stat,
} from '../ui'
import { BarresPluie, ColonnesDecennies, FriseCatnat, typeCourt } from '../components/graphiques/Catnat'
import CarteJumeaux, { distanceTexte } from '../components/graphiques/CarteJumeaux'
import { ColonnesLettres, EchelleScore } from '../components/graphiques/ClassementLettres'
import CoudeSilhouette from '../components/graphiques/CoudeSilhouette'
import CourbeTendance from '../components/graphiques/CourbeTendance'
import { CadreAnalyse, CeQueCaVeutDire, ChiffreCle, Legende, PiedAnalyse, VueTableau } from '../components/graphiques/elements'
import NuageClusters from '../components/graphiques/NuageClusters'
import { COULEURS, couleurProfil, dateTexte, nb, nbSigne } from '../components/graphiques/outils'
import { CourbesPrix, EffetsDpe } from '../components/graphiques/ValeurVerte'

// ---------------------------------------------------------------------------
// Petits outils de la page
// ---------------------------------------------------------------------------

const IDS_DEMO: IdImmeuble[] = ['lilas', 'jaures', 'parc']

function idDemo(id: string | null | undefined): IdImmeuble | null {
  return IDS_DEMO.find((i) => i === id) ?? null
}

/** Termes techniques sans définition dans le socle (info-bulles « ? »). */
const TERMES = {
  era5: 'ERA5 : la « réanalyse » du centre européen de prévision météo. C’est le climat observé, jour par jour, depuis 1940, reconstitué à partir des mesures.',
  kmeans: 'K-means : un algorithme qui range les immeubles en k groupes d’immeubles qui se ressemblent (année, hauteur, DPE, argile, logements, matériau).',
  acp: 'ACP (analyse en composantes principales) : elle résume les 6 variables en 2 axes, pour pouvoir dessiner le nuage de points sur un écran.',
  silhouette: 'Score de silhouette : il mesure si chaque immeuble est plus proche de son groupe que des autres groupes. Plus il est haut, mieux les groupes sont séparés.',
  hedonique: 'Modèle hédonique : il explique le prix d’un logement par ses caractéristiques (emplacement, surface, année de vente, DPE), pour isoler l’effet de chacune.',
  ic: 'Intervalle de confiance à 95 % : la fourchette où se trouve très probablement le vrai effet. S’il contient 0, l’effet n’est pas démontré.',
  pvaleur: 'p-valeur : la probabilité d’observer un tel résultat par hasard. En dessous de 0,05, on considère le résultat comme significatif.',
  correlation: 'Corrélation (r) : de −1 à +1, elle mesure si deux séries varient ensemble. 0 = aucun lien. Une corrélation n’est pas une preuve de cause.',
} as const

type CleIndicateur = 'j35' | 'n20' | 'gel'

const INDICATEURS: Record<CleIndicateur, { titre: string; court: string; axe: string; unite: string; couleur: string; mot: [string, string] }> = {
  j35: { titre: 'Jours au-dessus de 35 °C', court: 'Jours > 35 °C', axe: 'jours par an au-dessus de 35 °C', unite: 'j', couleur: COULEURS.chaleur, mot: ['jour', 'jours'] },
  n20: { titre: 'Nuits au-dessus de 20 °C', court: 'Nuits > 20 °C', axe: 'nuits par an au-dessus de 20 °C (nuits tropicales)', unite: 'n', couleur: COULEURS.nuits, mot: ['nuit', 'nuits'] },
  gel: { titre: 'Jours de gel', court: 'Jours de gel', axe: 'jours de gel par an (minimum sous 0 °C)', unite: 'j', couleur: COULEURS.froid, mot: ['jour', 'jours'] },
}

function motNombre(v: number, mot: [string, string]): string {
  return Math.abs(v) >= 2 ? mot[1] : mot[0]
}

function texteSignificatif(p: number | null | undefined): string {
  if (p === null || p === undefined || !Number.isFinite(p)) return ''
  if (p < 0.001) return 'tendance significative (p < 0,001)'
  if (p < 0.05) return `tendance significative (p = ${nb(p, 3)})`
  return `pas encore significative seule (p = ${nb(p, 2)})`
}

function forceCorrelation(r: number): string {
  const a = Math.abs(r)
  return a < 0.2 ? 'très faible' : a < 0.4 ? 'faible' : a < 0.7 ? 'modérée' : 'forte'
}

/** « plus vulnérable que 97 % » / « moins vulnérable que 80 % » / « parmi les moins vulnérables ». */
function phraseRang(pctMoins: number, commune: string): string {
  if (!Number.isFinite(pctMoins)) return ''
  if (pctMoins >= 50) return `Plus vulnérable que ${nb(pctMoins)} % des immeubles collectifs de ${commune}`
  if (pctMoins >= 5) return `Moins vulnérable que ${nb(100 - pctMoins)} % des immeubles collectifs de ${commune}`
  return `Parmi les immeubles collectifs les moins vulnérables de ${commune}`
}

const ARGILE_TEXTE: Record<string, string> = { nul: 'nulle', faible: 'faible', moyen: 'moyenne', fort: 'forte' }

function provenanceCache(cache: DonneesCache, source: string, cle: keyof DonneesCache['dates'], detail?: string): Provenance {
  return { type: 'cache', source, date: cache.dates?.[cle] ?? cache.date_extraction, detail }
}

function provenanceDe(o: OrigineBloc | null | undefined): Provenance | null {
  return o ? { type: o.type, source: o.source, date: o.date, detail: o.detail } : null
}

function defilerVers(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Le cache contient aussi des statistiques de préparation (non typées dans le socle). */
type CacheAvecPreparation = DonneesCache & {
  preparation?: {
    bdnb?: { lignes_brutes?: number; doublons?: number; lignes?: number; manquants?: Partial<Record<string, number>>; aberrantes_iqr?: Partial<Record<string, number>> }
    dvf?: { lignes_brutes?: number; ventes_appartements?: number; aberrantes_iqr?: number; jointes_dpe?: number; annees?: number[] }
  }
}

function nomCourt(cache: DonneesCache): string {
  const id = idDemo(cache.id)
  return id ? IMMEUBLES[id].adresse : (cache.adresse?.split(',')[0] ?? 'L’immeuble')
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

interface Exemple {
  id: IdImmeuble
  cache: DonneesCache | null
  etat: 'chargement' | 'pret' | 'erreur'
  /** true : c'est l'adresse de l'utilisateur (nouvel essai après un échec), pas un exemple. */
  propre: boolean
  /** Adresse saisie au moment du chargement : l'exemple est oublié si l'utilisateur change d'adresse. */
  pour: string
}

export default function Donnees() {
  const donnees = useBatiScore((s) => s.donnees)
  const chargement = useBatiScore((s) => s.chargement)
  const saisie = useBatiScore((s) => s.saisie)
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const connue = useBatiScore((s) => s.connue)
  const [exempleBrut, setExemple] = useState<Exemple | null>(null)
  const exemple = exempleBrut && exempleBrut.pour === saisie ? exempleBrut : null

  const voirExemple = (id: IdImmeuble, propre = false) => {
    setExemple({ id, cache: null, etat: 'chargement', propre, pour: saisie })
    void chargerCache(id).then((c) => {
      setExemple((e) => (e && e.id === id ? { ...e, cache: c, etat: c ? 'pret' : 'erreur' } : e))
      if (c) window.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  if (!donnees && chargement !== 'pret') {
    return (
      <div>
        <EnTetePage surTitre="Datamining · vraies données publiques" titre="Données et analyses" />
        <Card>
          <Chargeur texte="Chargement des vraies données de l’adresse…" />
        </Card>
      </div>
    )
  }

  const cache = exemple?.cache ?? donnees?.cache ?? null
  if (cache) {
    return (
      <Analyses
        cache={cache}
        bandeau={
          exemple?.cache && !exemple.propre ? (
            <Encadre ton="attention" icone={<Info size={18} />} titre={`Exemple : ${cache.adresse}`} className="mb-5">
              <p>Ce sont les analyses d’une adresse de démonstration, pas celles de votre adresse.</p>
              <Bouton variante="secondaire" taille="sm" className="mt-2" icone={<ArrowLeft size={15} />} onClick={() => setExemple(null)}>
                Revenir à mon adresse
              </Bouton>
            </Encadre>
          ) : null
        }
      />
    )
  }
  return (
    <SansAnalyses
      donnees={donnees}
      saisie={saisie}
      exemple={exemple}
      onExemple={(id) => voirExemple(id)}
      echecDemo={connue && !!idDemo(immeubleId)}
      onReessayer={() => voirExemple(immeubleId, true)}
    />
  )
}

// ---------------------------------------------------------------------------
// Adresse avec analyses (les 3 adresses de démonstration)
// ---------------------------------------------------------------------------

function Analyses({ cache, bandeau }: { cache: DonneesCache; bandeau?: ReactNode }) {
  const a = cache.analyses?.batiments
  const commune = cache.commune?.nom ?? 'la commune'
  const nbModeles = cache.climat?.modeles?.length ?? 0
  const serieJ35 = cache.climat?.indicateurs?.j35?.serie ?? []
  const nbEtes = serieJ35.filter((p) => p.obs !== null && p.obs !== undefined).length
  const cat = cache.georisques?.catnat
  const dvf = cache.dvf
  const annees = (cache as CacheAvecPreparation).preparation?.dvf?.annees ?? dvf?.par_annee?.map((p) => p.annee) ?? []

  const sommaire: Array<{ id: string; libelle: string; present: boolean }> = [
    { id: 'climat', libelle: 'Climat', present: !!cache.climat?.indicateurs },
    { id: 'profils', libelle: 'Profils d’immeubles', present: !!a },
    { id: 'classement', libelle: 'Classement', present: !!a?.classement },
    { id: 'catnat', libelle: 'Sécheresse et CatNat', present: !!cat },
    { id: 'jumeaux', libelle: 'Immeubles jumeaux', present: !!a?.jumeaux?.length },
    { id: 'valeur-verte', libelle: 'Valeur verte', present: !!dvf },
  ]
  const presents = sommaire.filter((s) => s.present)
  const numero = (id: string) => presents.findIndex((s) => s.id === id) + 1

  return (
    <div>
      {bandeau}
      <EnTetePage
        surTitre="Datamining · vraies données publiques"
        titre="Données et analyses"
        sousTitre={
          <>
            Ce que disent les vraies données autour du <strong className="font-semibold text-slate-800">{cache.adresse}</strong> : climat, bâtiments, sinistres et prix.
            Elles justifient le score, révèlent les tendances et trouvent des immeubles comparables.
          </>
        }
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
            Extraites le {dateTexte(cache.date_extraction)}
          </span>
        }
      />

      {/* Chiffres clés de la collecte */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icone={<Building size={14} />}
          libelle="Immeubles collectifs"
          valeur={a ? nombre(a.n) : '—'}
          detail={a ? `à ${commune}, dont ${nombre(a.n_1km)} à moins de 1 km` : 'BDNB indisponible'}
          aide={DEFINITIONS.bdnb}
          provenance={provenanceCache(cache, 'BDNB (CSTB)', 'bdnb')}
        />
        <Stat
          icone={<ThermometerSun size={14} />}
          libelle="Modèles climatiques"
          valeur={nbModeles || '—'}
          detail={`CMIP6 de 1990 à 2050, et ${nbEtes || 36} ans observés (ERA5)`}
          aide={DEFINITIONS.cmip6}
          provenance={provenanceCache(cache, 'Open-Meteo', 'climat')}
        />
        <Stat
          icone={<BrickWall size={14} />}
          libelle="Arrêtés CatNat depuis 1982"
          valeur={cat ? cat.total : (cache.georisques?.catnat_total ?? '—')}
          detail={cat ? `dont ${cat.secheresse} pour sécheresse (argiles)` : 'détail indisponible'}
          aide={DEFINITIONS.catnat}
          provenance={provenanceCache(cache, 'Géorisques (BRGM)', 'georisques')}
        />
        <Stat
          icone={<Euro size={14} />}
          libelle="Ventes d’appartements"
          valeur={dvf?.n_total ? nombre(dvf.n_total) : '—'}
          detail={annees.length ? `à ${commune}, de ${annees[0]} à ${annees[annees.length - 1]}` : 'DVF'}
          aide={DEFINITIONS.dvf}
          provenance={provenanceCache(cache, 'DVF (DGFiP)', 'dvf')}
        />
      </div>

      {/* Sommaire */}
      <nav aria-label="Sommaire des analyses" className="defilement-x -mx-1 mt-5 flex gap-2 px-1 pb-1">
        {presents.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => defilerVers(s.id)}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <span className="grid h-5 w-5 place-items-center rounded-full bg-teal-700 text-[11px] font-bold text-white">{i + 1}</span>
            {s.libelle}
          </button>
        ))}
        <button
          type="button"
          onClick={() => defilerVers('methode')}
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <Workflow size={15} className="text-slate-500" aria-hidden />
          Méthode et sources
        </button>
      </nav>

      <div className="mt-5 space-y-6">
        {cache.climat?.indicateurs && <SectionClimat cache={cache} numero={numero('climat')} />}
        {a && <SectionProfils cache={cache} a={a} numero={numero('profils')} />}
        {a?.classement && <SectionClassement cache={cache} a={a} numero={numero('classement')} />}
        {cat && <SectionCatnat cache={cache} numero={numero('catnat')} />}
        {a && a.jumeaux?.length > 0 && <SectionJumeaux cache={cache} a={a} numero={numero('jumeaux')} />}
        {dvf && <SectionValeurVerte cache={cache} numero={numero('valeur-verte')} />}
        {presents.length === 0 && (
          <Encadre ton="attention" titre="Analyses indisponibles">
            Le fichier de données de cette adresse ne contient pas de résultats d’analyse.
          </Encadre>
        )}
      </div>

      <Methode cache={cache} />

      <nav aria-label="Suite de la démonstration" className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <LienBouton href={lien('diagnostic')} variante="secondaire" icone={<ArrowLeft size={16} />}>
          Retour au diagnostic
        </LienBouton>
        <LienBouton href={lien('jumeau')} iconeDroite={<ArrowRight size={16} />}>
          Voir le jumeau 3D
        </LienBouton>
      </nav>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 1. Climat : tendances chaleur et gel avec la bande d'incertitude
// ---------------------------------------------------------------------------

function SectionClimat({ cache, numero }: { cache: DonneesCache; numero: number }) {
  const [cle, setCle] = useState<CleIndicateur>('j35')
  const [voirScenario, setVoirScenario] = useState(false)
  const conf = INDICATEURS[cle]
  const commune = cache.commune?.nom ?? 'la commune'
  const climat = cache.climat
  const ind: IndicateurTendance | undefined = climat?.indicateurs?.[cle]
  const nbModeles = climat?.modeles?.length ?? 0
  const id = idDemo(cache.id)
  const demo = id ? IMMEUBLES[id] : null
  const valeursDemo = demo ? (cle === 'j35' ? demo.jours35 : cle === 'n20' ? demo.nuits20 : demo.joursGel) : null
  const scenario = voirScenario && valeursDemo ? ([2025, 2030, 2050] as const).map((an) => ({ annee: an, valeur: valeursDemo[an] })) : null
  const ref = climat?.reference_era5
  const recent = climat?.recent_era5
  const f2050 = climat?.fenetres?.['2050']
  const fen = f2050?.[cle]
  const phrase = cle === 'gel' ? cache.analyses?.phrases?.tendance_gel : cache.analyses?.phrases?.tendance_chaleur
  const prov = provenanceCache(cache, 'Open-Meteo', 'climat', `${nbModeles} modèles CMIP6 et observations ERA5`)
  const pente = ind?.pente_decennie
  const penteObs = ind?.pente_observee_decennie

  return (
    <CadreAnalyse
      id="climat"
      numero={numero}
      titre="Climat : plus de fortes chaleurs, moins de gel"
      question={
        <>
          Ce que disent {nbModeles} modèles climatiques <InfoBulle texte={DEFINITIONS.cmip6} /> et {ind?.periode_observation ? `les observations ${ind.periode_observation}` : 'les observations'}{' '}
          <InfoBulle texte={TERMES.era5} /> pour {commune}.
        </>
      }
      actions={
        <Segmented<CleIndicateur>
          ariaLabel="Indicateur climatique"
          taille="sm"
          valeur={cle}
          onChange={setCle}
          options={(Object.keys(INDICATEURS) as CleIndicateur[]).map((k) => ({ valeur: k, libelle: INDICATEURS[k].court }))}
        />
      }
    >
      {ind ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="min-w-0">
            <CourbeTendance
              key={cle}
              serie={ind.serie ?? []}
              droite={ind.droite ?? null}
              droiteObs={ind.droite_obs ?? null}
              couleur={conf.couleur}
              uniteCourte={conf.unite}
              titreAxe={conf.axe}
              ariaLabel={`${conf.titre} à ${commune}, de 1990 à 2050 : observations ERA5 jusqu’en ${ind.periode_observation?.slice(-4) ?? '2025'}, médiane et écart de ${nbModeles} modèles CMIP6. Tendance des modèles : ${nbSigne(pente, 1)} ${motNombre(pente ?? 0, conf.mot)} par décennie.`}
              scenario={scenario}
              libelleScenario="Scénario local de la démo (simulé)"
            />
            <Legende
              className="mt-2"
              elements={[
                { forme: 'barre', couleur: COULEURS.gris, libelle: 'Observé chaque année (ERA5)' },
                { forme: 'ligne', couleur: conf.couleur, libelle: 'Médiane des modèles (lissée sur 11 ans)' },
                { forme: 'aire', couleur: conf.couleur, libelle: 'Écart entre modèles (min. – max.)' },
                { forme: 'tirets', couleur: COULEURS.encre2, libelle: `Tendance des modèles ${ind.periode_projection ?? ''}` },
                ...(ind.droite_obs ? [{ forme: 'pointilles' as const, couleur: COULEURS.texte3, libelle: `Tendance observée ${ind.periode_observation ?? ''}` }] : []),
                ...(scenario ? [{ forme: 'losange' as const, couleur: COULEURS.simule, libelle: 'Scénario local de la démo (simulé)' }] : []),
              ]}
            />
            {valeursDemo && (
              <div className="mt-3 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200/80">
                <Interrupteur
                  actif={voirScenario}
                  onChange={setVoirScenario}
                  libelle="Comparer au scénario local de la démo"
                  description="Les valeurs du cahier des charges, utilisées par défaut dans le diagnostic."
                />
                {voirScenario && (
                  <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs leading-relaxed text-slate-600">
                    <BadgeProvenance p={{ type: 'simule', source: 'Scénario de démonstration', detail: 'valeurs du cahier des charges' }} />
                    Ce scénario inclut l’îlot de chaleur de la rue, que ces modèles mondiaux ne voient pas : il est plus chaud. Dans le diagnostic,
                    l’interrupteur « Calculer avec les données réelles » remplace ces valeurs par la médiane des modèles.
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="grid content-start gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {pente !== undefined && (
              <ChiffreCle
                libelle={`Tendance des modèles ${ind.periode_projection ?? ''}`}
                valeur={<Unite valeur={nbSigne(pente, 1)} unite={`${motNombre(pente, conf.mot)} par décennie`} />}
                detail={
                  <>
                    Selon les modèles : {nbSigne(ind.pente_decennie_min, 1)} à {nbSigne(ind.pente_decennie_max, 1)}. {texteSignificatif(ind.p_valeur)}.{' '}
                    <InfoBulle texte={TERMES.pvaleur} />
                  </>
                }
              />
            )}
            {penteObs !== undefined && (
              <ChiffreCle
                libelle={`Tendance observée ${ind.periode_observation ?? ''}`}
                valeur={<Unite valeur={nbSigne(penteObs, 1)} unite={`${motNombre(penteObs, conf.mot)} par décennie`} />}
                detail={`Mesurée (ERA5) : ${texteSignificatif(ind.droite_obs?.p_valeur)}.`}
              />
            )}
            {fen && fen.med !== null && (
              <ChiffreCle
                libelle={`Moyenne ${f2050?.periode ?? '2041-2050'}`}
                valeur={<Unite valeur={nb(fen.med, 1)} unite={`${motNombre(fen.med, conf.mot)} par an`} />}
                detail={
                  <>
                    {nb(fen.min, 1)} à {nb(fen.max, 1)} selon les modèles (moyenne de chaque modèle sur 10 ans : les années extrêmes y pèsent, d’où un chiffre au-dessus de la courbe).
                    {ref && ref[cle] !== undefined ? ` Observé ${ref.periode} : ${nb(ref[cle], 1)}.` : ''}
                    {recent && recent[cle] !== undefined ? ` Observé ${recent.periode} : ${nb(recent[cle], 1)}.` : ''}
                  </>
                }
              />
            )}
          </div>
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Cet indicateur n’est pas disponible pour cette adresse.</p>
      )}

      {phrase && <CeQueCaVeutDire className="mt-5">{phrase}</CeQueCaVeutDire>}
      <PiedAnalyse
        source={
          <>
            Open-Meteo : {nbModeles} modèles climatiques CMIP6 (projet HighResMIP, scénario d’émissions élevé) et observations ERA5 1990-2025, au point de l’adresse.
          </>
        }
        provenance={prov}
        date={cache.dates?.climat ?? cache.date_extraction}
        limites={
          <>
            ce sont des projections de modèles physiques, pas des prévisions ni une « prédiction par IA ». Les modèles sont mondiaux (maille d’environ 10 km après
            correction) : ils ne voient pas l’îlot de chaleur de la rue et sous-estiment déjà les extrêmes observés. Courbes lissées sur 11 ans ; tendance = régression
            linéaire de la médiane {ind?.periode_projection ?? '1990-2050'}
            {ind?.r2 !== undefined ? ` (R² = ${nb(ind.r2, 2)})` : ''}.
          </>
        }
      />
      {ind && (
        <VueTableau
          titre={`${conf.titre} par année à ${commune}`}
          colonnes={['Année', 'Observé (ERA5)', 'Médiane des modèles (lissée)', 'Écart entre modèles']}
          alignDroite={[1, 2, 3]}
          lignes={(ind.serie ?? []).map((p) => [
            p.annee,
            p.obs !== null && p.obs !== undefined ? nb(p.obs) : '—',
            nb(p.med_l, 1),
            p.min_l !== null && p.min_l !== undefined && p.max_l !== null && p.max_l !== undefined ? `${nb(p.min_l, 1)} à ${nb(p.max_l, 1)}` : '—',
          ])}
        />
      )}
    </CadreAnalyse>
  )
}

// ---------------------------------------------------------------------------
// 2. Profils d'immeubles : clustering K-means et ACP
// ---------------------------------------------------------------------------

function SectionProfils({ cache, a, numero }: { cache: DonneesCache; a: AnalysesBatiments; numero: number }) {
  const commune = cache.commune?.nom ?? 'la commune'
  const profils = a.profils ?? []
  const profilDemo = profils.find((p) => p.id === a.cluster_demo)
  const nomDemo = nomCourt(cache)
  const imputes = Number.isFinite(a.taux_dpe_reel) ? Math.max(0, 100 - a.taux_dpe_reel) : null
  const variance = a.acp?.variance_expliquee ?? []
  const varianceTotale = variance.length >= 2 ? (variance[0] + variance[1]) * (variance[0] <= 1 ? 100 : 1) : null

  return (
    <CadreAnalyse
      id="profils"
      numero={numero}
      titre={`${profils.length || a.k} profils d’immeubles à ${commune}`}
      question={
        <>
          {nombre(a.n)} immeubles collectifs regroupés par ressemblance <InfoBulle texte={TERMES.kmeans} /> : où se situe {nomDemo} ?
        </>
      }
    >
      {profilDemo && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl p-4 ring-1 ring-inset ring-slate-200 sm:flex-row sm:items-center" style={{ background: `${couleurProfil(profilDemo.id)}0d` }}>
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl font-display text-lg font-bold text-white"
            style={{ background: couleurProfil(profilDemo.id) }}
            aria-hidden
          >
            {profilDemo.id + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Profil de {nomDemo}</p>
            <p className="font-display text-base font-bold leading-snug text-slate-900 sm:text-lg">{profilDemo.nom}</p>
            <ul className="mt-2 flex flex-wrap gap-1.5 text-xs text-slate-700">
              {[
                `${nombre(profilDemo.n)} immeubles`,
                `construits vers ${profilDemo.annee_mediane}`,
                `${nb(profilDemo.hauteur_mediane)} m de haut`,
                `${nb(profilDemo.logements_median)} logements`,
                `DPE ${profilDemo.dpe_median}`,
                `argile ${['nulle', 'faible', 'moyenne', 'forte'][profilDemo.argile_mediane] ?? '?'}`,
                `${nb(profilDemo.part_toit_terrasse)} % de toits-terrasses`,
                `score moyen ${nb(profilDemo.score_moyen, 1)}`,
              ].map((t) => (
                <li key={t} className="rounded-full bg-white px-2 py-0.5 ring-1 ring-inset ring-slate-200">
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <NuageClusters
        points={a.acp?.points ?? []}
        demo={a.acp?.demo ?? null}
        jumeaux={a.acp?.jumeaux ?? []}
        detailsJumeaux={a.jumeaux ?? []}
        profils={profils}
        clusterDemo={a.cluster_demo}
        varianceExpliquee={variance}
        nomDemo={nomDemo}
        commune={commune}
        total={a.n}
      />

      {a.coude?.length > 1 && (
        <details className="group mt-4 rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/80">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 [&::-webkit-details-marker]:hidden">
            <FlaskConical size={16} className="text-teal-700" aria-hidden />
            Pourquoi {a.k} profils ? La méthode du coude et le score de silhouette
            <InfoBulle texte={TERMES.silhouette} />
            <ArrowRight size={15} className="ml-auto text-slate-400 transition group-open:rotate-90" aria-hidden />
          </summary>
          <div className="mt-3">
            <CoudeSilhouette coude={a.coude} k={a.k} regle={a.regle_k} />
          </div>
        </details>
      )}

      {cache.analyses?.phrases?.clusters && <CeQueCaVeutDire className="mt-5">{cache.analyses.phrases.clusters}</CeQueCaVeutDire>}
      <PiedAnalyse
        source={<>BDNB (CSTB) : {nombre(a.n)} immeubles collectifs de {commune}. Variables : {a.variables?.join(', ')}.</>}
        provenance={provenanceCache(cache, 'BDNB (CSTB)', 'bdnb')}
        date={cache.dates?.bdnb ?? cache.date_extraction}
        limites={
          <>
            regroupement K-means sur des variables centrées-réduites ; les noms des profils sont donnés par nous, d’après leurs valeurs médianes.
            {imputes !== null ? ` ${nb(imputes)} % des DPE manquaient : ils sont complétés par la médiane du même type de bâtiment.` : ''} Le dessin utilise une ACP{' '}
            <InfoBulle texte={TERMES.acp} />
            {varianceTotale !== null ? ` : ses 2 axes gardent ${nb(varianceTotale)} % de l’information` : ''} ; 900 immeubles tirés au hasard sont affichés.
          </>
        }
      />
      <VueTableau
        titre={`Profils d’immeubles de ${commune}`}
        colonnes={['Profil', 'Immeubles', 'Année médiane', 'Hauteur', 'Logements', 'DPE', 'Argile', 'Toits-terrasses', 'Score moyen']}
        alignDroite={[1, 2, 3, 4, 7, 8]}
        lignes={profils.map((p) => [
          `${p.id + 1}. ${p.nom}${p.id === a.cluster_demo ? ' (profil de l’immeuble)' : ''}`,
          nombre(p.n),
          p.annee_mediane,
          `${nb(p.hauteur_mediane)} m`,
          nb(p.logements_median),
          p.dpe_median,
          ['nulle', 'faible', 'moyenne', 'forte'][p.argile_mediane] ?? '?',
          `${nb(p.part_toit_terrasse)} %`,
          nb(p.score_moyen, 1),
        ])}
      />
    </CadreAnalyse>
  )
}

// ---------------------------------------------------------------------------
// 3. Classement de vulnérabilité : distribution A–E et rang
// ---------------------------------------------------------------------------

function SectionClassement({ cache, a, numero }: { cache: DonneesCache; a: AnalysesBatiments; numero: number }) {
  const [zone, setZone] = useState<'commune' | 'proche'>('commune')
  const c = a.classement
  const commune = cache.commune?.nom ?? 'la commune'
  const nomDemo = nomCourt(cache)
  const distribution = (zone === 'commune' ? c.distribution : c.distribution_1km) ?? {}
  const total = Object.values(distribution).reduce((s, v) => s + (v ?? 0), 0)
  const lettreDemo = (['A', 'B', 'C', 'D', 'E'] as const).find((l) => l === c.lettre_demo) ?? null

  return (
    <CadreAnalyse
      id="classement"
      numero={numero}
      titre={`Classement de vulnérabilité à ${commune}`}
      question={`Le score CasaScore calculé pour chacun des ${nombre(a.n)} immeubles collectifs, avec les mêmes règles et les mêmes données réelles de climat et de sol.`}
      actions={
        <Segmented<'commune' | 'proche'>
          ariaLabel="Zone comparée"
          taille="sm"
          valeur={zone}
          onChange={setZone}
          options={[
            { valeur: 'commune', libelle: commune.length > 14 ? 'Commune' : commune },
            { valeur: 'proche', libelle: 'À moins de 1 km' },
          ]}
        />
      }
    >
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/80">
            {lettreDemo && <PastilleLettre lettre={lettreDemo as Lettre} taille={56} />}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">{nomDemo}</p>
              <p className="font-display text-3xl font-bold tabular-nums leading-tight text-slate-900">
                {nb(c.score_demo, 1)}
                <span className="text-base font-semibold text-slate-500"> / 100</span>
              </p>
            </div>
          </div>
          <p className="font-display text-xl font-bold leading-snug text-slate-900">{phraseRang(c.pourcentage_moins_vulnerables, commune)}.</p>
          <p className="text-sm text-slate-600">
            Médiane de {commune} : <strong className="text-slate-900">{nb(c.score_median_commune, 1)}</strong>. Climat retenu : {c.source_climat}.
          </p>
        </div>
        <div className="min-w-0">
          <p className="mb-1 text-[11px] font-medium text-slate-500">
            nombre d’immeubles par lettre · {zone === 'commune' ? `toute la commune (${nombre(total)})` : `à moins de 1 km de l’adresse (${nombre(total)})`}
          </p>
          <ColonnesLettres
            distribution={distribution}
            lettreMiseEnAvant={c.lettre_demo}
            libelleMiseEnAvant={nomDemo}
            ariaLabel={`Nombre d’immeubles par lettre, ${zone === 'commune' ? commune : 'à moins de 1 km'} : ${(['A', 'B', 'C', 'D', 'E'] as const).map((l) => `${l} ${distribution[l] ?? 0}`).join(', ')}. ${nomDemo} est noté ${c.lettre_demo}.`}
          />
          <div className="mt-4">
            <EchelleScore score={c.score_demo} libelle={nomDemo} mediane={c.score_median_commune} libelleMediane={`médiane de ${commune}`} />
          </div>
        </div>
      </div>

      {cache.analyses?.phrases?.classement && <CeQueCaVeutDire className="mt-5">{cache.analyses.phrases.classement}</CeQueCaVeutDire>}
      <PiedAnalyse
        source={
          <>
            score CasaScore (règles de calcul publiques, cahier § 5) appliqué aux immeubles de la BDNB, avec l’argile de Géorisques et le climat d’Open-Meteo. Ce n’est pas
            une prédiction par IA.
          </>
        }
        provenance={provenanceCache(cache, 'BDNB et Géorisques', 'bdnb', 'climat : Open-Meteo')}
        date={cache.dates?.bdnb ?? cache.date_extraction}
        limites={
          <>
            {c.hypotheses} Ce score peut différer d’un point de celui du diagnostic, qui part des caractéristiques déclarées de l’immeuble de démonstration.
          </>
        }
      />
      <VueTableau
        titre="Distribution des lettres"
        colonnes={['Lettre', commune, 'À moins de 1 km']}
        alignDroite={[1, 2]}
        lignes={(['A', 'B', 'C', 'D', 'E'] as const).map((l) => [l, nombre(c.distribution?.[l] ?? 0), nombre(c.distribution_1km?.[l] ?? 0)])}
      />
    </CadreAnalyse>
  )
}

// ---------------------------------------------------------------------------
// 4. Sécheresse et catastrophes naturelles
// ---------------------------------------------------------------------------

function SectionCatnat({ cache, numero }: { cache: DonneesCache; numero: number }) {
  const cat = cache.georisques?.catnat
  const commune = cache.commune?.nom ?? 'la commune'
  if (!cat) return null
  const lien = cat.lien_climat
  const types = Object.entries(cat.par_type ?? {}).sort((x, y) => y[1] - x[1])

  return (
    <CadreAnalyse
      id="catnat"
      numero={numero}
      titre="Sécheresse et catastrophes naturelles"
      question={
        <>
          {cat.total} arrêtés de catastrophe naturelle <InfoBulle texte={DEFINITIONS.catnat} /> à {commune} depuis 1982, dont {cat.secheresse} pour sécheresse : le sol
          argileux se rétracte et fissure les murs <InfoBulle texte={DEFINITIONS.rga} />.
        </>
      }
    >
      <FriseCatnat arretes={cat.arretes ?? []} anneeDebut={1982} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-800">Arrêtés par décennie</h3>
          <p className="mb-2 text-xs text-slate-500">Les sécheresses en bas de chaque colonne.</p>
          <ColonnesDecennies parDecennie={cat.par_decennie ?? []} />
        </div>
        {lien?.serie?.length ? (
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-800">Pluie de l’été (juin à août), {lien.periode}</h3>
            <p className="mb-2 text-xs text-slate-500">En brun, les années reconnues en sécheresse.</p>
            <BarresPluie
              serie={lien.serie}
              moyenneSecheresse={lien.pluie_ete_moy_secheresse}
              moyenneAutres={lien.pluie_ete_moy_autres}
            />
          </div>
        ) : null}
      </div>

      {lien && (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <ChiffreCle
            libelle="Étés des années de sécheresse"
            valeur={<Unite valeur={nb(lien.pluie_ete_moy_secheresse)} unite="mm" />}
            detail={`de pluie en moyenne, contre ${nb(lien.pluie_ete_moy_autres)} mm les autres années.`}
          />
          <ChiffreCle
            libelle="Lien pluie d’été ↔ sécheresse reconnue"
            valeur={`r = ${nbSigne(lien.correlation_pluie_ete, 2)}`}
            detail={
              <>
                Corrélation {forceCorrelation(lien.correlation_pluie_ete)}, {lien.p_pluie < 0.05 ? 'significative' : 'non significative'} (p = {nb(lien.p_pluie, 3)}) sur{' '}
                {lien.n_annees} ans. <InfoBulle texte={TERMES.correlation} />
              </>
            }
          />
          <ChiffreCle
            libelle="Lien jours > 30 °C ↔ sécheresse reconnue"
            valeur={`r = ${nbSigne(lien.correlation_jours_30, 2)}`}
            detail={`Corrélation ${forceCorrelation(lien.correlation_jours_30)}, ${lien.p_chaleur < 0.05 ? 'significative' : 'non significative'} (p = ${nb(lien.p_chaleur, 2)}) : c’est le manque de pluie qui compte le plus.`}
          />
        </div>
      )}

      {cache.analyses?.phrases?.catnat && <CeQueCaVeutDire className="mt-5">{cache.analyses.phrases.catnat}</CeQueCaVeutDire>}
      <PiedAnalyse
        source={<>Géorisques (BRGM) : arrêtés CatNat de la commune depuis 1982 ; pluie et chaleur de l’été : observations ERA5 (Open-Meteo).</>}
        provenance={provenanceCache(cache, 'Géorisques (BRGM)', 'georisques')}
        date={cache.dates?.georisques ?? cache.date_extraction}
        limites={
          <>
            un arrêté est une décision administrative pour toute la commune, pas une mesure du sol de l’immeuble. {lien ? `${lien.n_annees} étés, c’est peu : ` : ''}la
            corrélation est un indice, pas une preuve de cause. Une sécheresse peut être reconnue plusieurs années après.
          </>
        }
      />
      <VueTableau
        titre="Arrêtés de catastrophe naturelle"
        colonnes={['Type', 'Début', 'Fin', 'Arrêté', 'Journal officiel']}
        lignes={(cat.arretes ?? []).map((x) => [typeCourt(x.type), dateFr(x.debut), dateFr(x.fin), dateFr(x.arrete), dateFr(x.jo)])}
      />
      {types.length > 0 && (
        <p className="mt-2 text-xs text-slate-500">
          Par type : {types.map(([t, n]) => `${typeCourt(t)} ${n}`).join(' · ')}.
        </p>
      )}
    </CadreAnalyse>
  )
}

// ---------------------------------------------------------------------------
// 5. Immeubles jumeaux
// ---------------------------------------------------------------------------

function SectionJumeaux({ cache, a, numero }: { cache: DonneesCache; a: AnalysesBatiments; numero: number }) {
  const [actif, setActif] = useState<number | null>(null)
  const jumeaux = a.jumeaux ?? []
  const commune = cache.commune?.nom ?? 'la commune'
  const nomDemo = nomCourt(cache)
  const id = idDemo(cache.id)
  const demo = id ? IMMEUBLES[id] : null
  const argileDemo = cache.georisques?.argile ? ARGILE_TEXTE[cache.georisques.argile] : demo ? ARGILE_TEXTE[demo.argile] : '—'
  const distances = jumeaux.map((j) => j.distance_m).filter((d) => Number.isFinite(d))
  const dMin = distances.length ? Math.min(...distances) : null
  const dMax = distances.length ? Math.max(...distances) : null
  const lettreDe = (l: string | null | undefined): Lettre | null => (['A', 'B', 'C', 'D', 'E'] as const).find((x) => x === l) ?? null
  const phrase =
    dMin !== null && dMax !== null
      ? `Ces ${jumeaux.length} immeubles de ${commune} ressemblent le plus à ${nomDemo} : même époque, même hauteur, même sol. Ils sont à ${distanceTexte(dMin)} à ${distanceTexte(dMax)}. Leurs copropriétés ont les mêmes problèmes : elles peuvent partager devis, artisans et retours d’expérience.`
      : null

  return (
    <CadreAnalyse
      id="jumeaux"
      numero={numero}
      titre={`Les ${jumeaux.length} immeubles jumeaux de ${nomDemo}`}
      question="Les plus proches voisins par leurs caractéristiques (pas par la distance) : année, hauteur, DPE, argile, logements et matériau."
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="min-w-0">
          <CarteJumeaux lat={cache.geocodage?.lat ?? 0} lon={cache.geocodage?.lon ?? 0} nomDemo={nomDemo} jumeaux={jumeaux} actif={actif} onActif={setActif} />
          <p className="mt-1.5 text-center text-[11px] text-slate-500">Position autour de l’adresse (cercles de distance). Survolez un numéro.</p>
        </div>

        <div className="min-w-0">
          {/* Tableau (écran large) */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Immeubles jumeaux et immeuble de la démonstration</caption>
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th scope="col" className="py-2 pr-2 font-semibold">N°</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Distance</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Année</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Hauteur</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Logts</th>
                  <th scope="col" className="py-2 pr-2 font-semibold">
                    DPE <InfoBulle texte={DEFINITIONS.dpe} />
                  </th>
                  <th scope="col" className="py-2 pr-2 font-semibold">Argile</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">Similarité</th>
                  <th scope="col" className="py-2 text-right font-semibold">Score</th>
                </tr>
              </thead>
              <tbody>
                {demo && (
                  <tr className="border-b border-slate-100 bg-amber-50/60">
                    <td className="py-2 pr-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                        <span className="text-amber-500" aria-hidden>★</span>
                        {nomDemo}
                      </span>
                    </td>
                    <td className="py-2 pr-2 text-right text-slate-500">—</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{demo.annee}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">≈ {(demo.niveaux + 1) * 3} m</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{demo.nbLogements}</td>
                    <td className="py-2 pr-2">{demo.dpe}</td>
                    <td className="py-2 pr-2">{argileDemo}</td>
                    <td className="py-2 pr-2 text-right text-slate-500">réf.</td>
                    <td className="py-2 text-right">
                      <CelluleScore score={a.classement?.score_demo} lettre={lettreDe(a.classement?.lettre_demo)} />
                    </td>
                  </tr>
                )}
                {jumeaux.map((j, i) => (
                  <tr
                    key={j.id}
                    onMouseEnter={() => setActif(i)}
                    onMouseLeave={() => setActif(null)}
                    className={cx('border-b border-slate-100 transition', actif === i && 'bg-teal-50')}
                  >
                    <td className="py-2 pr-2">
                      <span className={cx('grid h-6 w-6 place-items-center rounded-full text-xs font-bold text-white', actif === i ? 'bg-teal-700' : 'bg-slate-900')}>{i + 1}</span>
                    </td>
                    <td className="py-2 pr-2 text-right tabular-nums">{distanceTexte(j.distance_m)}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">
                      {j.annee_imputee ? '≈ ' : ''}
                      {j.annee}
                    </td>
                    <td className="py-2 pr-2 text-right tabular-nums">{nb(j.hauteur)} m</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{j.logements}</td>
                    <td className="py-2 pr-2">{j.dpe ?? '—'}</td>
                    <td className="py-2 pr-2">{j.argile ? (ARGILE_TEXTE[j.argile] ?? j.argile) : '—'}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{nb(j.similarite)} %</td>
                    <td className="py-2 text-right">
                      <CelluleScore score={j.score} lettre={lettreDe(j.lettre)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cartes (mobile) */}
          <ul className="space-y-2 sm:hidden">
            {jumeaux.map((j, i) => (
              <li
                key={j.id}
                onClick={() => setActif(actif === i ? null : i)}
                className={cx('flex items-center gap-3 rounded-2xl p-3 ring-1 ring-inset transition', actif === i ? 'bg-teal-50 ring-teal-200' : 'bg-white ring-slate-200')}
              >
                <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white', actif === i ? 'bg-teal-700' : 'bg-slate-900')}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {j.annee_imputee ? '≈ ' : ''}
                    {j.annee} · {nb(j.hauteur)} m · {j.logements} logements
                  </p>
                  <p className="text-xs text-slate-500">
                    à {distanceTexte(j.distance_m)} · DPE {j.dpe ?? '—'} · argile {j.argile ? (ARGILE_TEXTE[j.argile] ?? j.argile) : '—'} · similarité {nb(j.similarite)} %
                  </p>
                </div>
                <CelluleScore score={j.score} lettre={lettreDe(j.lettre)} />
              </li>
            ))}
          </ul>
          {demo && (
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              <span className="text-amber-500" aria-hidden>★</span> Référence : {nomDemo} ({demo.annee}, RDC + {demo.niveaux}, {demo.nbLogements} logements, DPE {demo.dpe}). Ses
              caractéristiques sont celles de l’immeuble de démonstration (simulées) ; l’argile vient de Géorisques. « ≈ » : année complétée par la médiane.
            </p>
          )}
        </div>
      </div>

      {phrase && <CeQueCaVeutDire className="mt-5">{phrase}</CeQueCaVeutDire>}
      <PiedAnalyse
        source={<>BDNB (CSTB) : immeubles collectifs de {commune} ; méthode des 5 plus proches voisins dans l’espace des 6 variables centrées-réduites.</>}
        provenance={provenanceCache(cache, 'BDNB (CSTB)', 'bdnb')}
        date={cache.dates?.bdnb ?? cache.date_extraction}
        limites="la similarité (de 0 à 100 %) dépend des variables choisies : deux immeubles « jumeaux » peuvent différer par l’orientation, l’entretien ou l’isolation, que la BDNB ne décrit pas. Les adresses exactes ne sont pas affichées."
      />
      <VueTableau
        titre="Immeubles jumeaux"
        colonnes={['N°', 'Distance', 'Année', 'Hauteur', 'Logements', 'DPE', 'Argile', 'Matériau', 'Toit', 'Similarité', 'Score']}
        alignDroite={[1, 2, 3, 4, 9, 10]}
        lignes={jumeaux.map((j, i) => [
          i + 1,
          distanceTexte(j.distance_m),
          `${j.annee_imputee ? '≈ ' : ''}${j.annee}`,
          `${nb(j.hauteur)} m`,
          j.logements,
          j.dpe ?? '—',
          j.argile ? (ARGILE_TEXTE[j.argile] ?? j.argile) : '—',
          j.materiau,
          j.toit,
          `${nb(j.similarite)} %`,
          `${nb(j.score, 1)} (${j.lettre})`,
        ])}
      />
    </CadreAnalyse>
  )
}

/** Grand chiffre suivi de son unité en plus petit (« +0,3 jour par décennie »). */
function Unite({ valeur, unite }: { valeur: ReactNode; unite: string }) {
  return (
    <>
      {valeur} <span className="text-base font-semibold text-slate-600">{unite}</span>
    </>
  )
}

function CelluleScore({ score, lettre }: { score: number | null | undefined; lettre: Lettre | null }) {
  return (
    <span className="inline-flex items-center justify-end gap-1.5 tabular-nums">
      <span className="text-sm text-slate-700">{nb(score, 1)}</span>
      {lettre && <PastilleLettre lettre={lettre} taille={22} />}
    </span>
  )
}

// ---------------------------------------------------------------------------
// 6. Valeur verte
// ---------------------------------------------------------------------------

function SectionValeurVerte({ cache, numero }: { cache: DonneesCache; numero: number }) {
  const dvf = cache.dvf
  const commune = cache.commune?.nom ?? 'la commune'
  if (!dvf) return null
  const vv = dvf.valeur_verte
  const modele = vv?.modele
  const ref = vv?.reference_nationale
  const effetG = modele?.effets?.find((e) => e.dpe === 'G')
  const gainR2 = modele ? (modele.r2 - modele.r2_sans_dpe) * 100 : null
  const prov = provenanceCache(cache, 'DVF (DGFiP)', 'dvf', `ventes ${dvf.annee_reference}`)

  return (
    <CadreAnalyse
      id="valeur-verte"
      numero={numero}
      titre="Valeur verte : le DPE change-t-il le prix ?"
      question={
        <>
          Les ventes réelles d’appartements <InfoBulle texte={DEFINITIONS.dvf} /> croisées avec le DPE <InfoBulle texte={DEFINITIONS.dpe} /> des bâtiments.
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-800">Prix au m² des appartements, par année</h3>
          <p className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            Prix médian des ventes. <BadgeProvenance p={prov} compact />
          </p>
          <CourbesPrix parAnnee={dvf.par_annee ?? []} commune={commune} />
        </div>
        <div className="min-w-0">
          <h3 className="flex items-center gap-1 text-sm font-semibold text-slate-800">
            Écart de prix selon le DPE, à emplacement égal <InfoBulle texte={TERMES.hedonique} />
          </h3>
          <p className="mb-2 text-xs text-slate-500">
            Barres : intervalle de confiance à 95 % <InfoBulle texte={TERMES.ic} />. Référence : la classe {modele?.reference ?? 'D'}.
          </p>
          {modele?.effets?.length ? (
            <EffetsDpe effets={modele.effets} reference={modele.reference} referenceNationaleG={ref?.decote_G_vs_D ?? null} />
          ) : (
            <Encadre ton="juridique" titre="Pas assez de ventes reliées à un DPE ici">
              On utilise la référence nationale : {ref?.texte ?? 'appartements classés G environ 12 % moins chers que D (Notaires de France).'}
            </Encadre>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {dvf.prix_m2_median_1km ? (
          <ChiffreCle
            libelle={`Prix médian ${dvf.annee_reference}, à moins de 1 km`}
            valeur={<Unite valeur={nombre(dvf.prix_m2_median_1km)} unite="€/m²" />}
            detail={`${nombre(dvf.n_1km)} ventes. ${commune} : ${nombre(dvf.prix_m2_median_commune)} €/m² (${nombre(dvf.n_commune)} ventes).`}
          />
        ) : dvf.prix_m2_median_commune ? (
          <ChiffreCle libelle={`Prix médian ${dvf.annee_reference}, ${commune}`} valeur={<Unite valeur={nombre(dvf.prix_m2_median_commune)} unite="€/m²" />} detail={`${nombre(dvf.n_commune)} ventes.`} />
        ) : null}
        {effetG && (
          <ChiffreCle
            libelle="Classe G par rapport à D"
            valeur={`${nbSigne(effetG.effet_pct, 1)} %`}
            detail={`Entre ${nbSigne(effetG.ic_bas, 1)} et ${nbSigne(effetG.ic_haut, 1)} % (${nombre(effetG.n)} ventes)${ref ? ` ; référence nationale : ${nbSigne(ref.decote_G_vs_D, 0)} %` : ''}.`}
          />
        )}
        {modele && gainR2 !== null && (
          <ChiffreCle
            libelle="Ce que le DPE explique en plus"
            valeur={<Unite valeur={nbSigne(gainR2, 1)} unite={`${motNombre(gainR2, ['point', 'points'])} de R²`} />}
            detail={`R² du modèle : ${nb(modele.r2, 2)} avec le DPE, ${nb(modele.r2_sans_dpe, 2)} sans. L’emplacement pèse bien plus.`}
          />
        )}
      </div>

      {cache.analyses?.phrases?.valeur_verte && <CeQueCaVeutDire className="mt-5">{cache.analyses.phrases.valeur_verte}</CeQueCaVeutDire>}
      <PiedAnalyse
        source={
          <>
            DVF (DGFiP, data.gouv.fr) : ventes d’appartements {dvf.par_annee?.length ? `${dvf.par_annee[0].annee} à ${dvf.par_annee[dvf.par_annee.length - 1].annee}` : ''} ;
            DPE des bâtiments : BDNB (CSTB) ; {ref?.source ?? 'référence nationale : Notaires de France'}.
            {modele ? ` Modèle : régression du logarithme du prix au m² sur le DPE, la surface, l’année de vente et la section cadastrale (${nombre(modele.n)} ventes, ${modele.nb_sections} sections).` : ''}
          </>
        }
        provenance={prov}
        date={cache.dates?.dvf ?? cache.date_extraction}
        limites={vv?.limite ?? 'le DPE n’est connu que pour une partie des ventes.'}
      />
      <VueTableau
        titre="Prix médian au m² par année"
        libelle="Voir les prix en tableau"
        colonnes={['Année', `${commune} (€/m²)`, 'Ventes', 'À moins de 1 km (€/m²)', 'Ventes à 1 km']}
        alignDroite={[1, 2, 3, 4]}
        lignes={(dvf.par_annee ?? []).map((p) => [p.annee, nombre(p.mediane), nombre(p.n), p.mediane_1km ? nombre(p.mediane_1km) : '—', p.n_1km ? nombre(p.n_1km) : '—'])}
      />
      {modele?.effets?.length ? (
        <VueTableau
          titre="Effets du DPE (modèle hédonique)"
          libelle="Voir les effets du DPE en tableau"
          colonnes={['Classe DPE', 'Ventes', 'Écart avec D', 'Intervalle à 95 %', 'Significatif']}
          alignDroite={[1, 2]}
          lignes={modele.effets.map((e) => [
            e.dpe,
            nombre(e.n),
            `${nbSigne(e.effet_pct, 1)} %`,
            e.dpe === modele.reference ? 'référence' : `${nbSigne(e.ic_bas, 1)} à ${nbSigne(e.ic_haut, 1)} %`,
            e.dpe === modele.reference ? '—' : e.significatif ? 'oui' : 'non',
          ])}
          className="mt-2"
        />
      ) : null}
    </CadreAnalyse>
  )
}

// ---------------------------------------------------------------------------
// Méthode (CRISP-DM), honnêteté, prochaines étapes et sources
// ---------------------------------------------------------------------------

function Methode({ cache }: { cache: DonneesCache | null }) {
  const prep = (cache as CacheAvecPreparation | null)?.preparation
  const b = prep?.bdnb
  const d = prep?.dvf
  const a = cache?.analyses?.batiments
  const etapes: Array<{ icone: LucideIcon; titre: string; texte: string }> = [
    {
      icone: Target,
      titre: 'Comprendre le besoin',
      texte: 'Justifier le score de l’immeuble, révéler les tendances du climat et trouver des immeubles comparables.',
    },
    {
      icone: Search,
      titre: 'Comprendre les données',
      texte: 'Six sources publiques autour de l’adresse : BAN, Géorisques, Open-Meteo (CMIP6 et ERA5), BDNB et DVF, chacune avec sa date d’extraction.',
    },
    {
      icone: ClipboardList,
      titre: 'Préparer',
      texte:
        b && d
          ? `${nombre(b.lignes)} bâtiments nettoyés (${nombre(b.doublons ?? 0)} doublon, DPE manquants complétés par la médiane, valeurs extrêmes écrêtées par la méthode IQR) et ${nombre(d.ventes_appartements)} ventes gardées sur ${nombre(d.lignes_brutes)} lignes DVF.`
          : 'Doublons retirés, valeurs manquantes complétées par la médiane du même type de bâtiment, valeurs aberrantes écartées par la méthode IQR.',
    },
    {
      icone: Brain,
      titre: 'Modéliser',
      texte: 'Régression linéaire pour les tendances, K-means et ACP pour les profils, plus proches voisins pour les jumeaux, modèle hédonique pour la valeur verte.',
    },
    {
      icone: ListChecks,
      titre: 'Évaluer',
      texte: `${a ? `k = ${a.k} choisi par le coude et la silhouette ; ` : ''}p-valeurs des tendances et des corrélations, intervalles de confiance à 95 % pour les prix.`,
    },
    {
      icone: Rocket,
      titre: 'Déployer',
      texte: `Les résultats sont enregistrés dans public/data/${cache?.id ?? '<adresse>'}.json : l’application les lit pour le score, la 3D et cette page.`,
    },
  ]

  return (
    <div id="methode" className="mt-8 scroll-mt-28 space-y-6">
      <section aria-labelledby="titre-methode" className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-6">
        <div className="mb-4 flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-900 text-white" aria-hidden>
            <Workflow size={18} />
          </span>
          <div>
            <h2 id="titre-methode" className="font-display text-lg font-bold text-slate-900 sm:text-xl">
              La méthode : CRISP-DM en 6 étapes
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              La démarche standard du datamining. Commande : <code className="rounded bg-slate-100 px-1 py-0.5 text-[13px] text-slate-800">npm run datamining</code>.
            </p>
          </div>
        </div>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {etapes.map((e, i) => (
            <li key={e.titre} className="flex gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200/80">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-700 text-sm font-bold text-white" aria-hidden>
                {i + 1}
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <e.icone size={15} className="text-teal-700" aria-hidden />
                  {e.titre}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{e.texte}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Encadre ton="juridique" icone={<Info size={18} className="text-slate-600" />} titre="Ce qui est calculé, et ce qui ne l’est pas">
          <p>
            Pas de « prédiction par IA » ici. Les courbes du climat sont des <strong>projections de modèles physiques</strong> (CMIP6). Le score applique des{' '}
            <strong>règles de calcul</strong> publiques. Les profils et les jumeaux viennent d’algorithmes classiques (K-means, plus proches voisins), expliqués ci-dessus.
          </p>
          <p className="mt-2">L’IA de CasaScore ne sert qu’à deux choses : lire les photos de fissures et rédiger les messages. Elle n’invente aucun chiffre.</p>
        </Encadre>
        <Encadre ton="attention" icone={<Telescope size={18} />} titre="Prochaines étapes (hors de cette démo)">
          <ul className="list-disc space-y-1 pl-4">
            <li>
              Données <strong>Geominnov</strong> réelles : ensoleillement du toit, îlot de chaleur et végétation restent simulés (badge « Simulé ») tant que l’accès n’est pas
              ouvert.
            </li>
            <li>
              <strong>Sinistres réels de l’assureur</strong> et un modèle de machine learning supervisé pour prédire les sinistres : il faut d’abord ces données.
            </li>
            <li>Comptes utilisateurs, envoi réel des messages, capteurs connectés (IoT), pilote en Île-de-France.</li>
          </ul>
        </Encadre>
      </div>

      <Sources cache={cache} />

      <div className="flex flex-col gap-3 rounded-3xl bg-slate-900 p-5 text-white sm:flex-row sm:items-center sm:p-6">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10" aria-hidden>
          <FileText size={24} />
        </span>
        <div className="min-w-0">
          <p className="font-display text-lg font-bold">Le rapport complet</p>
          <p className="mt-0.5 text-sm leading-relaxed text-slate-300">
            Méthode, sources, figures et limites dans{' '}
            <code className="rounded bg-white/10 px-1 py-0.5 text-[13px] text-white [overflow-wrap:anywhere]">
              docs/
              <wbr />
              Rapport_Datamining_BatiScore.docx
            </code>
            ,
            généré automatiquement à la fin du datamining. Les figures sont dans <code className="rounded bg-white/10 px-1 py-0.5 text-[13px] text-white">docs/figures/</code>.
          </p>
        </div>
        <BookOpen size={20} className="ml-auto hidden shrink-0 text-slate-400 sm:block" aria-hidden />
      </div>
    </div>
  )
}

const CLE_DATE_SOURCE: Partial<Record<string, keyof DonneesCache['dates']>> = {
  ban: 'ban',
  georisques: 'georisques',
  openmeteo: 'climat',
  bdnb: 'bdnb',
  dvf: 'dvf',
}

function BadgeNature({ s }: { s: SourceCitee }) {
  if (s.nature === 'reel') return <Badge ton="vert">Donnée réelle</Badge>
  if (s.nature === 'reference') return <Badge ton="bleu">Référence citée</Badge>
  return <Badge ton="violet">Simulé</Badge>
}

function Sources({ cache }: { cache: DonneesCache | null }) {
  return (
    <section aria-labelledby="titre-sources" id="sources" className="scroll-mt-28 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-900 text-white" aria-hidden>
          <Database size={18} />
        </span>
        <div>
          <h2 id="titre-sources" className="font-display text-lg font-bold text-slate-900 sm:text-xl">
            Les sources
          </h2>
          <p className="mt-1 text-sm text-slate-600">D’où vient chaque chiffre de CasaScore, et ce qui est encore simulé.</p>
        </div>
      </div>
      <ul className="divide-y divide-slate-100">
        {SOURCES.map((s) => {
          const cle = CLE_DATE_SOURCE[s.id]
          const date = cle && cache ? (cache.dates?.[cle] ?? cache.date_extraction) : null
          return (
            <li key={s.id} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-start sm:gap-4">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                  {s.nom}
                  <BadgeNature s={s} />
                </p>
                <p className="text-sm text-slate-600">
                  {s.producteur} · {s.usage}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-3 text-xs text-slate-500 sm:justify-end">
                {date && <span>extraction : {dateTexte(date)}</span>}
                {s.url && (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-800 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  >
                    {s.url.replace(/^https?:\/\//, '').replace(/\/$/, '').split('/')[0]}
                    <ExternalLink size={12} aria-hidden />
                  </a>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Adresse sans analyses détaillées
// ---------------------------------------------------------------------------

function LigneDonnee({ libelle, valeur }: { libelle: ReactNode; valeur: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <span className="text-slate-500">{libelle}</span>
      <span className="text-right font-semibold text-slate-900">{valeur}</span>
    </div>
  )
}

function CarteSource({
  icone: Icone,
  titre,
  aide,
  provenance,
  children,
}: {
  icone: LucideIcon
  titre: string
  aide?: string
  provenance: Provenance | null
  children: ReactNode
}) {
  return (
    <Card
      titre={
        <span className="flex items-center gap-1.5">
          {titre}
          {aide && <InfoBulle texte={aide} />}
        </span>
      }
      icone={<Icone size={18} />}
    >
      {children}
      <div className="mt-3">
        <BadgeProvenance p={provenance ?? { type: 'simule', source: 'Valeur de démonstration', detail: 'la source n’a pas répondu' }} />
      </div>
    </Card>
  )
}

function SansAnalyses({
  donnees,
  saisie,
  exemple,
  onExemple,
  echecDemo,
  onReessayer,
}: {
  donnees: DonneesReelles | null
  saisie: string
  exemple: Exemple | null
  onExemple: (id: IdImmeuble) => void
  /** Adresse de démonstration dont le fichier de résultats n'a pas pu être lu. */
  echecDemo: boolean
  onReessayer: () => void
}) {
  const adresse = donnees?.adresse?.label ?? (saisie || 'adresse inconnue')
  const g = donnees?.georisques
  const c = donnees?.climat
  const bat = donnees?.batiment
  const dvf = donnees?.dvf
  const rien = !g && !c && !bat && !dvf
  const fen = c?.fenetres

  return (
    <div>
      <EnTetePage
        surTitre="Datamining · vraies données publiques"
        titre="Données et analyses"
        sousTitre={
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={15} className="shrink-0 text-teal-700" aria-hidden />
            {adresse}
          </span>
        }
      />

      {echecDemo ? (
        <Encadre ton="attention" icone={<Info size={18} />} titre="Les résultats du datamining n’ont pas pu être chargés">
          <p>Le fichier de résultats de cette adresse est introuvable, ou le réseau est coupé. Les autres écrans fonctionnent normalement.</p>
          <Bouton
            variante="secondaire"
            taille="sm"
            className="mt-2"
            icone={<RefreshCw size={15} className={exemple?.propre && exemple.etat === 'chargement' ? 'animate-spin' : undefined} />}
            onClick={onReessayer}
            disabled={exemple?.propre === true && exemple.etat === 'chargement'}
          >
            Réessayer
          </Bouton>
          {exemple?.propre && exemple.etat === 'erreur' && <p className="mt-2 text-sm text-red-700">Toujours indisponible. Vérifiez la connexion, puis réessayez.</p>}
        </Encadre>
      ) : (
        <Encadre ton="info" icone={<Info size={18} />} titre="Les analyses détaillées existent pour les 3 adresses de démonstration">
          <p>
            Tendances du climat, profils d’immeubles, immeubles jumeaux et valeur verte demandent plusieurs minutes de calcul. Ils ont été préparés à l’avance pour Montreuil,
            Clamart et Versailles. {rien ? 'Pour votre adresse, les sources publiques n’ont pas répondu : le diagnostic utilise des valeurs simulées.' : 'Pour votre adresse, voici les vraies données publiques trouvées.'}
          </p>
        </Encadre>
      )}

      {!rien && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {g && (
            <CarteSource icone={BrickWall} titre="Sol et catastrophes naturelles" aide={DEFINITIONS.rga} provenance={provenanceDe(g.origine)}>
              <LigneDonnee libelle="Argile (retrait-gonflement)" valeur={g.argile_libelle ?? (g.argile ? ARGILE_TEXTE[g.argile] : '—')} />
              <LigneDonnee
                libelle={
                  <span className="inline-flex items-center gap-1">
                    Arrêtés CatNat <InfoBulle texte={DEFINITIONS.catnat} />
                  </span>
                }
                valeur={g.catnat_total ?? g.catnat?.total ?? '—'}
              />
              <LigneDonnee libelle="dont sécheresse" valeur={g.catnat_secheresse ?? g.catnat?.secheresse ?? '—'} />
              {g.radon_classe && <LigneDonnee libelle="Radon (classe)" valeur={g.radon_classe} />}
            </CarteSource>
          )}
          {c && fen && (
            <CarteSource icone={ThermometerSun} titre="Climat futur" aide={DEFINITIONS.cmip6} provenance={provenanceDe(c.origine)}>
              <table className="w-full text-sm">
                <caption className="sr-only">Projections climatiques par période</caption>
                <thead>
                  <tr className="text-left text-xs text-slate-500">
                    <th scope="col" className="py-1 font-semibold">Période</th>
                    <th scope="col" className="py-1 text-right font-semibold">&gt; 35 °C</th>
                    <th scope="col" className="py-1 text-right font-semibold">Nuits &gt; 20 °C</th>
                    <th scope="col" className="py-1 text-right font-semibold">Gel</th>
                  </tr>
                </thead>
                <tbody>
                  {(['2025', '2030', '2050'] as const).map((an) =>
                    fen[an] ? (
                      <tr key={an} className="border-t border-slate-100">
                        <td className="py-1 text-slate-600">{fen[an].periode}</td>
                        <td className="py-1 text-right font-semibold tabular-nums text-slate-900">{nb(fen[an].j35?.med, 1)}</td>
                        <td className="py-1 text-right font-semibold tabular-nums text-slate-900">{nb(fen[an].n20?.med, 1)}</td>
                        <td className="py-1 text-right font-semibold tabular-nums text-slate-900">{nb(fen[an].gel?.med, 1)}</td>
                      </tr>
                    ) : null,
                  )}
                </tbody>
              </table>
              <p className="mt-1 text-xs text-slate-500">Jours par an, médiane de {c.modeles?.length ?? 'plusieurs'} modèles.</p>
            </CarteSource>
          )}
          {bat && (
            <CarteSource icone={Building} titre="Le bâtiment" aide={DEFINITIONS.bdnb} provenance={provenanceDe(bat.origine)}>
              <LigneDonnee libelle="Année de construction" valeur={bat.annee ?? '—'} />
              <LigneDonnee libelle="Hauteur" valeur={bat.hauteur ? `${nb(bat.hauteur)} m` : '—'} />
              <LigneDonnee libelle="Logements" valeur={bat.logements ?? '—'} />
              <LigneDonnee
                libelle={
                  <span className="inline-flex items-center gap-1">
                    DPE <InfoBulle texte={DEFINITIONS.dpe} />
                  </span>
                }
                valeur={bat.dpe ?? '—'}
              />
              {bat.murs && <LigneDonnee libelle="Murs" valeur={bat.murs.toLowerCase()} />}
            </CarteSource>
          )}
          {dvf && (
            <CarteSource icone={Euro} titre="Prix des ventes" aide={DEFINITIONS.dvf} provenance={provenanceDe(dvf.origine)}>
              <LigneDonnee libelle={`À moins de 1 km (${dvf.annee_reference})`} valeur={dvf.prix_m2_median_1km ? `${nombre(dvf.prix_m2_median_1km)} €/m²` : '—'} />
              <LigneDonnee libelle="Ventes à moins de 1 km" valeur={nombre(dvf.n_1km)} />
              <LigneDonnee libelle="Commune" valeur={dvf.prix_m2_median_commune ? `${nombre(dvf.prix_m2_median_commune)} €/m²` : '—'} />
              <p className="mt-1 text-xs text-slate-500">Prix médian au m² des appartements vendus.</p>
            </CarteSource>
          )}
        </div>
      )}

      {g?.catnat?.arretes?.length ? (
        <Card className="mt-4" titre="Catastrophes naturelles depuis 1982" sousTitre={`${g.catnat.total} arrêtés, dont ${g.catnat.secheresse} pour sécheresse.`} icone={<CloudRain size={18} />}>
          <FriseCatnat arretes={g.catnat.arretes} anneeDebut={1982} />
          <PiedAnalyse
            source="Géorisques (BRGM), arrêtés CatNat de la commune."
            provenance={provenanceDe(g.origine)}
            date={g.origine?.date ?? null}
            limites="un arrêté concerne toute la commune : ce n’est pas une mesure du sol de l’immeuble."
          />
        </Card>
      ) : null}

      {donnees?.indisponibles?.length ? (
        <p className="mt-3 text-xs text-slate-500">Sources qui n’ont pas répondu : {donnees.indisponibles.join(', ')}. Le diagnostic garde des valeurs simulées pour elles.</p>
      ) : null}

      <Card className="mt-5" titre="Voir une analyse complète" sousTitre="Ouvrez les résultats du datamining d’une adresse de démonstration." icone={<Layers size={18} />}>
        <div className="grid gap-2 sm:grid-cols-3">
          {IDS_DEMO.map((id) => {
            const b = IMMEUBLES[id]
            const enCours = exemple?.id === id && !exemple.propre && exemple.etat === 'chargement'
            return (
              <button
                key={id}
                type="button"
                onClick={() => onExemple(id)}
                disabled={enCours}
                className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 text-left ring-1 ring-inset ring-slate-200 transition hover:bg-teal-50 hover:ring-teal-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-60"
              >
                <MapPin size={18} className="shrink-0 text-teal-700" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-slate-900">{b.adresse}</span>
                  <span className="block text-xs text-slate-500">
                    {b.codePostal} {b.commune}
                  </span>
                </span>
                {enCours ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" aria-label="Chargement" /> : <ArrowRight size={16} className="text-slate-400" aria-hidden />}
              </button>
            )
          })}
        </div>
        {exemple?.etat === 'erreur' && !exemple.propre && <p className="mt-2 text-sm text-red-700">Le fichier de cette adresse n’a pas pu être lu. Réessayez.</p>}
      </Card>

      <Methode cache={null} />

      <nav aria-label="Suite de la démonstration" className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <LienBouton href={lien('diagnostic')} variante="secondaire" icone={<ArrowLeft size={16} />}>
          Retour au diagnostic
        </LienBouton>
        <LienBouton href={lien('jumeau')} iconeDroite={<ArrowRight size={16} />}>
          Voir le jumeau 3D
        </LienBouton>
      </nav>
    </div>
  )
}
