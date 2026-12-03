/**
 * Écran « Données et analyses » (cahier § 7 point 14 et § 15.4) : les résultats du datamining
 * (`npm run datamining` → public/data/<id>.json) présentés en graphiques. Chaque analyse a sa phrase
 * « Ce que ça veut dire », sa source, sa date d'extraction et ses limites (honnêteté, § 15.4).
 *
 * Version écrite par l'orchestrateur pour la démo, à partir des graphiques de l'agent « Données et analyses,
 * vue assureur » (src/components/graphiques) : cet agent peut la remplacer entièrement par sa version.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Building2, CloudRain, Flame, Layers, MapPin, RefreshCw, Snowflake, TrendingUp } from 'lucide-react'
import { chargerCache } from '../donnees/charger'
import type { DonneesCache, IndicateurTendance } from '../donnees/types'
import { lien } from '../router'
import { useBatiScore } from '../store'
import type { Lettre, Provenance } from '../types'
import { Bouton, Chargeur, cx, Encadre, EnTetePage, LienBouton, PastilleLettre, Segmented } from '../ui'
import CourbeTendance from '../components/graphiques/CourbeTendance'
import CoudeSilhouette from '../components/graphiques/CoudeSilhouette'
import NuageClusters from '../components/graphiques/NuageClusters'
import CarteJumeaux, { distanceTexte } from '../components/graphiques/CarteJumeaux'
import { ColonnesLettres, EchelleScore } from '../components/graphiques/ClassementLettres'
import { BarresPluie, ColonnesDecennies, FriseCatnat } from '../components/graphiques/Catnat'
import { CourbesPrix, EffetsDpe } from '../components/graphiques/ValeurVerte'
import { CadreAnalyse, CeQueCaVeutDire, ChiffreCle, PiedAnalyse, VueTableau } from '../components/graphiques/elements'
import { COULEURS, couleurProfil, nb, nbSigne } from '../components/graphiques/outils'

/** Bilan de la préparation des données (02_preparation.py), présent dans le cache mais hors du type commun. */
interface Preparation {
  climat_annees?: number
  bdnb?: { lignes_brutes: number; doublons: number; lignes: number; dans_1km: number; manquants?: Record<string, number>; taux_dpe_reel?: number; aberrantes_iqr?: Record<string, number> }
  dvf?: { lignes_brutes: number; ventes_appartements: number; aberrantes_iqr: number; dans_1km: number; jointes_dpe: number; annees?: number[] }
}

const SOMMAIRE: Array<{ id: string; titre: string }> = [
  { id: 'analyse-chaleur', titre: 'Chaleur' },
  { id: 'analyse-gel', titre: 'Gel' },
  { id: 'analyse-profils', titre: 'Profils d’immeubles' },
  { id: 'analyse-jumeaux', titre: 'Immeubles jumeaux' },
  { id: 'analyse-classement', titre: 'Classement A–E' },
  { id: 'analyse-catnat', titre: 'Sécheresses' },
  { id: 'analyse-valeur', titre: 'Valeur verte' },
  { id: 'analyse-preparation', titre: 'Préparation' },
]

const LETTRES_VALIDES: Lettre[] = ['A', 'B', 'C', 'D', 'E']
const estLettre = (l: string | null | undefined): l is Lettre => !!l && (LETTRES_VALIDES as string[]).includes(l)

function allerA(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function provenanceCache(source: string, date: string | undefined, detail?: string): Provenance {
  return { type: 'cache', source, date, detail }
}

/** Part exprimée en % (accepte une fraction 0–1 ou un pourcentage). */
function enPourcent(x: number | null | undefined): number {
  if (x === null || x === undefined || !Number.isFinite(x)) return 0
  return x <= 1 ? x * 100 : x
}

/** Une courbe de tendance avec son petit titre et sa pente. */
function BlocTendance({ titre, ind, couleur, uniteCourte, titreAxe, unitePente }: { titre: string; ind: IndicateurTendance | undefined; couleur: string; uniteCourte: string; titreAxe: string; unitePente: string }) {
  if (!ind || ind.serie.length === 0) {
    return <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">Série « {titre} » indisponible dans le cache.</p>
  }
  return (
    <div className="min-w-0">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-sm font-semibold text-slate-800">{titre}</h3>
        <p className="text-xs text-slate-600">
          Tendance des modèles : <strong style={{ color: couleur }}>{nbSigne(ind.pente_decennie, 2)} {unitePente} par décennie</strong>
          {ind.pente_decennie_min !== undefined && ind.pente_decennie_max !== undefined && (
            <span className="text-slate-500"> (de {nbSigne(ind.pente_decennie_min, 2)} à {nbSigne(ind.pente_decennie_max, 2)} selon le modèle)</span>
          )}
        </p>
      </div>
      <CourbeTendance
        serie={ind.serie}
        droite={ind.droite ?? null}
        droiteObs={ind.droite_obs ?? null}
        couleur={couleur}
        uniteCourte={uniteCourte}
        titreAxe={titreAxe}
        ariaLabel={`${titre} de 1990 à 2050 : observations et projections des modèles climatiques`}
      />
      <VueTableau
        titre={titre}
        colonnes={['Année', 'Observé (ERA5)', 'Médiane des modèles', 'Minimum', 'Maximum']}
        alignDroite={[1, 2, 3, 4]}
        lignes={ind.serie.map((p) => [String(p.annee), p.obs === null || p.obs === undefined ? '—' : nb(p.obs), nb(p.med_l ?? p.med, 1), nb(p.min_l ?? p.min, 1), nb(p.max_l ?? p.max, 1)])}
      />
    </div>
  )
}

function Etiquette({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{children}</span>
}

export default function Donnees() {
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const connue = useBatiScore((s) => s.connue)
  const [etat, setEtat] = useState<{ id: string; cache: DonneesCache | null } | null>(null)
  const [essai, setEssai] = useState(0)
  const [jumeauActif, setJumeauActif] = useState<number | null>(null)
  const [zone, setZone] = useState<'commune' | '1km'>('commune')

  useEffect(() => {
    let annule = false
    chargerCache(immeubleId)
      .then((cache) => {
        if (!annule) setEtat({ id: immeubleId, cache })
      })
      .catch(() => {
        if (!annule) setEtat({ id: immeubleId, cache: null })
      })
    return () => {
      annule = true
    }
  }, [immeubleId, essai])

  if (!etat || etat.id !== immeubleId) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Chargeur texte="Chargement des analyses du datamining…" />
      </div>
    )
  }

  const c = etat.cache
  if (!c) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Encadre ton="attention" titre="Les analyses n’ont pas pu être chargées.">
          <p>Le fichier de résultats du datamining est introuvable ou le réseau est coupé. Les autres écrans fonctionnent normalement.</p>
          <Bouton className="mt-3" variante="secondaire" icone={<RefreshCw size={16} />} onClick={() => setEssai((e) => e + 1)}>
            Réessayer
          </Bouton>
        </Encadre>
      </div>
    )
  }

  const nomDemo = c.adresse.split(',')[0]
  const commune = c.commune.nom
  const ind = c.climat.indicateurs ?? {}
  const bat = c.analyses.batiments
  const catnat = c.georisques.catnat
  const lienClimat = catnat?.lien_climat
  const dvf = c.dvf
  const vv = dvf?.valeur_verte
  const phrases = c.analyses.phrases
  const prep = (c as DonneesCache & { preparation?: Preparation }).preparation
  const classement = bat?.classement
  const ref = c.climat.reference_era5
  const recent = c.climat.recent_era5
  const pClimat = provenanceCache('Open-Meteo', c.dates.climat ?? c.date_extraction)
  const pBdnb = provenanceCache('BDNB · CSTB', c.dates.bdnb ?? c.date_extraction)
  const pGeorisques = provenanceCache('Géorisques · BRGM', c.dates.georisques ?? c.date_extraction)
  const pDvf = provenanceCache('DVF · DGFiP', c.dates.dvf ?? c.date_extraction)

  return (
    <div className="space-y-6 pb-10">
      <EnTetePage
        surTitre="Datamining · démarche CRISP-DM"
        titre="Données et analyses"
        sousTitre={
          <>
            Les vraies données publiques autour du <strong>{nomDemo}</strong> ({commune}) : collectées, nettoyées, croisées et analysées pour
            justifier le score, révéler les tendances et trouver des immeubles comparables.
          </>
        }
        actions={
          <LienBouton href={lien('diagnostic')} variante="secondaire" icone={<ArrowLeft size={16} />}>
            Retour au diagnostic
          </LienBouton>
        }
      />

      {!connue && (
        <Encadre ton="attention" titre="Adresse hors démonstration">
          Votre adresse n’a pas encore son propre datamining : les analyses ci-dessous portent sur <strong>{c.adresse}</strong>, l’adresse de
          démonstration du même type d’immeuble. Pour une nouvelle adresse, il suffit de relancer <code>npm run datamining</code>.
        </Encadre>
      )}

      {/* Chiffres clés */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <ChiffreCle
          libelle="Jours > 35 °C"
          valeur={ind.j35 ? `${nbSigne(ind.j35.pente_decennie, 1)} j / décennie` : '—'}
          detail={ref?.j35 !== undefined && recent?.j35 !== undefined ? `${nb(ref.j35, 1)} par an en ${ref.periode}, déjà ${nb(recent.j35, 1)} sur ${recent.periode}` : 'tendance des modèles 1990-2050'}
          couleur={COULEURS.chaleur}
        />
        <ChiffreCle
          libelle="Immeubles analysés"
          valeur={bat ? nb(bat.n) : '—'}
          detail={bat ? `immeubles collectifs de ${commune}, ${bat.k} profils, 5 jumeaux` : undefined}
          couleur={COULEURS.tealFonce}
        />
        <ChiffreCle
          libelle="Plus vulnérable que"
          valeur={classement ? `${nb(classement.pourcentage_moins_vulnerables)} %` : '—'}
          detail={classement ? `des immeubles de ${commune} (score ${nb(classement.score_demo, 1)}, ${classement.lettre_demo})` : undefined}
          couleur={COULEURS.nuits}
        />
        <ChiffreCle
          libelle="Arrêtés sécheresse"
          valeur={catnat ? nb(catnat.secheresse) : '—'}
          detail={catnat ? `sur ${nb(catnat.total)} catastrophes naturelles reconnues depuis 1982` : undefined}
          couleur={COULEURS.secheresse}
        />
      </div>

      {/* Sommaire */}
      <nav aria-label="Analyses" className="flex w-0 min-w-full gap-2 overflow-x-auto pb-1">
        {SOMMAIRE.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => allerA(s.id)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-teal-50 hover:text-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <span className="grid h-4 w-4 place-items-center rounded-full bg-teal-700 text-[10px] text-white">{i + 1}</span>
            {s.titre}
          </button>
        ))}
      </nav>

      {/* 1. Chaleur */}
      <CadreAnalyse
        id="analyse-chaleur"
        numero={1}
        titre={
          <span className="inline-flex items-center gap-2">
            <Flame size={20} className="text-orange-600" aria-hidden /> Les étés chauffent : jours &gt; 35 °C et nuits &gt; 20 °C
          </span>
        }
        question="Combien de jours de forte chaleur par an, de 1990 à 2050 ? Régression linéaire et bande d’incertitude entre les modèles."
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <BlocTendance titre="Jours au-dessus de 35 °C" ind={ind.j35} couleur={COULEURS.chaleur} uniteCourte="j" titreAxe="jours par an" unitePente="jour(s)" />
          <BlocTendance titre="Nuits au-dessus de 20 °C" ind={ind.n20} couleur={COULEURS.nuits} uniteCourte="n" titreAxe="nuits par an" unitePente="nuit(s)" />
        </div>
        {phrases.tendance_chaleur && <CeQueCaVeutDire className="mt-4">{phrases.tendance_chaleur}</CeQueCaVeutDire>}
        <PiedAnalyse
          source={`Open-Meteo : réanalyse ERA5 (observations depuis 1990) et ${c.climat.modeles.length} modèles climatiques CMIP6 (projections jusqu’en 2050).`}
          date={c.dates.climat ?? c.date_extraction}
          provenance={pClimat}
          limites="Ce sont des projections climatiques (un scénario d’émissions), pas des prévisions météo ni une « prédiction par IA ». Maille d’environ 25 km : l’îlot de chaleur de la rue n’y figure pas. Courbes des modèles lissées sur 11 ans."
        />
      </CadreAnalyse>

      {/* 2. Gel */}
      <CadreAnalyse
        id="analyse-gel"
        numero={2}
        titre={
          <span className="inline-flex items-center gap-2">
            <Snowflake size={20} className="text-blue-600" aria-hidden /> Moins de gel, mais toujours des coups de froid
          </span>
        }
        question="Combien de jours de gel par an ? La baisse ne protège pas des épisodes de grand froid."
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <BlocTendance titre="Jours de gel" ind={ind.gel} couleur={COULEURS.froid} uniteCourte="j" titreAxe="jours de gel par an" unitePente="jour(s)" />
          <div className="grid grid-cols-1 content-start gap-3">
            {ref?.gel !== undefined && <ChiffreCle libelle={`Observé ${ref.periode}`} valeur={`${nb(ref.gel)} j/an`} detail="moyenne des jours de gel (ERA5)" couleur={COULEURS.froid} />}
            {recent?.gel !== undefined && <ChiffreCle libelle={`Observé ${recent.periode}`} valeur={`${nb(recent.gel)} j/an`} detail="les hivers se radoucissent déjà" couleur={COULEURS.froid} />}
          </div>
        </div>
        {phrases.tendance_gel && <CeQueCaVeutDire className="mt-4">{phrases.tendance_gel}</CeQueCaVeutDire>}
        <PiedAnalyse
          source="Open-Meteo : ERA5 et modèles CMIP6, températures minimales quotidiennes."
          date={c.dates.climat ?? c.date_extraction}
          provenance={pClimat}
          limites="Un jour de gel = température minimale sous 0 °C sur la maille du modèle. Les vagues de froid courtes (−10 °C) restent possibles même quand la moyenne baisse."
        />
      </CadreAnalyse>

      {bat && (
        <>
          {/* 3. Profils */}
          <CadreAnalyse
            id="analyse-profils"
            numero={3}
            titre={
              <span className="inline-flex items-center gap-2">
                <Layers size={20} className="text-teal-700" aria-hidden /> {bat.k} profils d’immeubles à {commune}
              </span>
            }
            question={`K-means sur ${bat.variables.length} variables (année, hauteur, DPE, argiles, matériau, logements) : à quel profil appartient l’immeuble ?`}
          >
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
              <NuageClusters
                points={bat.acp.points}
                demo={bat.acp.demo}
                jumeaux={bat.acp.jumeaux}
                detailsJumeaux={bat.jumeaux}
                profils={bat.profils}
                clusterDemo={bat.cluster_demo}
                varianceExpliquee={bat.acp.variance_expliquee}
                nomDemo={nomDemo}
                commune={commune}
                total={bat.n}
              />
              <CoudeSilhouette coude={bat.coude} k={bat.k} regle={bat.regle_k} />
            </div>
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {bat.profils.map((p) => {
                const demo = p.id === bat.cluster_demo
                return (
                  <li key={p.id} className={cx('rounded-2xl p-3.5 ring-1 ring-inset', demo ? 'bg-teal-50 ring-teal-300' : 'bg-slate-50 ring-slate-200')}>
                    <p className="flex items-start gap-2 text-sm font-semibold text-slate-900">
                      <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: couleurProfil(p.id) }} aria-hidden />
                      <span className="min-w-0">{p.nom}</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {nb(p.n)} immeubles · construits vers {p.annee_mediane} · {nb(p.hauteur_mediane)} m · DPE médian {p.dpe_median} · toit-terrasse{' '}
                      {nb(enPourcent(p.part_toit_terrasse))} % · score moyen {nb(p.score_moyen, 1)}/100
                    </p>
                    {demo && <p className="mt-1.5 text-xs font-semibold text-teal-800">Profil du {nomDemo}</p>}
                  </li>
                )
              })}
            </ul>
            {phrases.clusters && <CeQueCaVeutDire className="mt-4">{phrases.clusters}</CeQueCaVeutDire>}
            <PiedAnalyse
              source="Base de Données Nationale des Bâtiments (BDNB, CSTB) : bâtiments résidentiels collectifs de la commune et à moins de 1 km."
              date={c.dates.bdnb ?? c.date_extraction}
              provenance={pBdnb}
              limites={`Classe DPE réelle pour ${nb(enPourcent(bat.taux_dpe_reel))} % des immeubles ; les valeurs manquantes sont remplacées par la médiane des immeubles du même type. Le nuage est une projection sur 2 axes (ACP) : il simplifie un espace à ${bat.variables.length} dimensions.`}
            />
          </CadreAnalyse>

          {/* 4. Jumeaux */}
          <CadreAnalyse
            id="analyse-jumeaux"
            numero={4}
            titre={
              <span className="inline-flex items-center gap-2">
                <MapPin size={20} className="text-amber-600" aria-hidden /> Les 5 immeubles jumeaux
              </span>
            }
            question="Les plus proches voisins dans l’espace des caractéristiques : mêmes problèmes, mêmes solutions."
          >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <CarteJumeaux lat={c.geocodage.lat} lon={c.geocodage.lon} nomDemo={nomDemo} jumeaux={bat.jumeaux} actif={jumeauActif} onActif={setJumeauActif} />
              <ol className="space-y-2">
                {bat.jumeaux.map((j, i) => (
                  <li key={j.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setJumeauActif(i)}
                      onFocus={() => setJumeauActif(i)}
                      onClick={() => setJumeauActif(jumeauActif === i ? null : i)}
                      className={cx(
                        'flex w-full items-center gap-3 rounded-2xl p-3 text-left ring-1 ring-inset transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
                        jumeauActif === i ? 'bg-amber-50 ring-amber-300' : 'bg-white ring-slate-200 hover:bg-slate-50',
                      )}
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-amber-500 text-xs font-bold text-white">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-900">
                          Immeuble de {j.annee}
                          {j.annee_imputee ? ' (année estimée)' : ''} · {j.logements} logements
                        </span>
                        <span className="block text-xs text-slate-600">
                          {nb(j.hauteur)} m, {j.niveaux} niveaux · {j.materiau} · {j.toit} · DPE {j.dpe ?? 'inconnu'} · argiles {j.argile ?? 'inconnues'} · à{' '}
                          {distanceTexte(j.distance_m)}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        {estLettre(j.lettre) && <PastilleLettre lettre={j.lettre} taille={26} />}
                        <Etiquette>{nb(enPourcent(j.similarite))} % similaire</Etiquette>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
            <CeQueCaVeutDire className="mt-4">
              Ces 5 copropriétés ressemblent au {nomDemo} (époque, hauteur, toit, sol, DPE). Elles affrontent les mêmes risques : les contacter,
              c’est partager les devis, les retours d’expérience et convaincre plus vite en AG.
            </CeQueCaVeutDire>
            <PiedAnalyse
              source="BDNB (CSTB) : caractéristiques des bâtiments ; distance calculée à vol d’oiseau."
              date={c.dates.bdnb ?? c.date_extraction}
              provenance={pBdnb}
              limites="La similarité porte sur les caractéristiques connues du bâtiment, pas sur son état réel ni sur la gestion de la copropriété. Les adresses exactes ne sont pas affichées."
            />
          </CadreAnalyse>

          {/* 5. Classement */}
          {classement && (
            <CadreAnalyse
              id="analyse-classement"
              numero={5}
              titre={
                <span className="inline-flex items-center gap-2">
                  <TrendingUp size={20} className="text-rose-600" aria-hidden /> Où se place l’immeuble à {commune} ?
                </span>
              }
              question="Le score CasaScore appliqué à tous les immeubles collectifs de la zone : distribution A–E et rang de l’immeuble."
              actions={
                <Segmented
                  ariaLabel="Zone du classement"
                  taille="sm"
                  valeur={zone}
                  onChange={setZone}
                  options={[
                    { valeur: 'commune', libelle: 'Toute la commune' },
                    { valeur: '1km', libelle: 'À moins de 1 km' },
                  ]}
                />
              }
            >
              <EchelleScore score={classement.score_demo} libelle={nomDemo} mediane={classement.score_median_commune} libelleMediane={`médiane de ${commune}`} />
              <div className="mt-4">
                <ColonnesLettres
                  distribution={zone === 'commune' ? classement.distribution : classement.distribution_1km}
                  lettreMiseEnAvant={classement.lettre_demo}
                  libelleMiseEnAvant={nomDemo}
                  ariaLabel={`Nombre d’immeubles par lettre CasaScore, ${zone === 'commune' ? `à ${commune}` : 'à moins de 1 km'}`}
                />
              </div>
              {phrases.classement && <CeQueCaVeutDire className="mt-4">{phrases.classement}</CeQueCaVeutDire>}
              <PiedAnalyse
                source={`Score CasaScore (§ 5 du cahier) recalculé pour chaque immeuble de la BDNB, climat ${classement.source_climat}.`}
                date={c.dates.bdnb ?? c.date_extraction}
                provenance={pBdnb}
                limites={`Hypothèses quand la donnée manque : ${classement.hypotheses}`}
              />
            </CadreAnalyse>
          )}
        </>
      )}

      {/* 6. CatNat */}
      {catnat && (
        <CadreAnalyse
          id="analyse-catnat"
          numero={6}
          titre={
            <span className="inline-flex items-center gap-2">
              <CloudRain size={20} className="text-amber-700" aria-hidden /> Sécheresses et catastrophes naturelles depuis 1982
            </span>
          }
          question={`Combien d’arrêtés « catastrophe naturelle » à ${commune} ? Les sécheresses reconnues suivent-elles les étés secs ?`}
        >
          <FriseCatnat arretes={catnat.arretes} />
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="min-w-0">
              <h3 className="mb-1 text-sm font-semibold text-slate-800">Arrêtés par décennie</h3>
              <ColonnesDecennies parDecennie={catnat.par_decennie} />
            </div>
            {lienClimat && (
              <div className="min-w-0">
                <h3 className="mb-1 text-sm font-semibold text-slate-800">Pluie de l’été, années avec ou sans sécheresse reconnue</h3>
                <BarresPluie serie={lienClimat.serie} moyenneSecheresse={lienClimat.pluie_ete_moy_secheresse} moyenneAutres={lienClimat.pluie_ete_moy_autres} />
              </div>
            )}
          </div>
          {lienClimat && (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ChiffreCle
                libelle="Pluie d’été, années de sécheresse"
                valeur={`${nb(lienClimat.pluie_ete_moy_secheresse)} mm`}
                detail={`contre ${nb(lienClimat.pluie_ete_moy_autres)} mm les autres années`}
                couleur={COULEURS.secheresse}
              />
              <ChiffreCle
                libelle="Corrélation pluie d’été / sécheresse"
                valeur={nbSigne(lienClimat.correlation_pluie_ete, 2)}
                detail={`p = ${nb(lienClimat.p_pluie, 3)} sur ${lienClimat.n_annees} ans : ${lienClimat.p_pluie < 0.05 ? 'lien significatif' : 'lien non significatif'}`}
                couleur={COULEURS.encre}
              />
              <ChiffreCle
                libelle="Années reconnues en sécheresse"
                valeur={`${lienClimat.n_annees_secheresse} / ${lienClimat.n_annees}`}
                detail={`période ${lienClimat.periode}`}
                couleur={COULEURS.encre}
              />
            </div>
          )}
          {phrases.catnat && <CeQueCaVeutDire className="mt-4">{phrases.catnat}</CeQueCaVeutDire>}
          <PiedAnalyse
            source="Géorisques (BRGM, base GASPAR) : arrêtés de catastrophe naturelle de la commune ; Open-Meteo ERA5 pour la pluie de l’été."
            date={c.dates.historique ?? c.dates.georisques ?? c.date_extraction}
            provenance={pGeorisques}
            limites="Une corrélation n’est pas une preuve de cause : la reconnaissance d’une sécheresse dépend aussi des demandes des communes et des critères de l’État."
          />
        </CadreAnalyse>
      )}

      {/* 7. Valeur verte */}
      {dvf && (
        <CadreAnalyse
          id="analyse-valeur"
          numero={7}
          titre={
            <span className="inline-flex items-center gap-2">
              <Building2 size={20} className="text-teal-700" aria-hidden /> Valeur verte : le DPE pèse-t-il sur les prix ?
            </span>
          }
          question="Prix au m² des appartements vendus sur 5 ans, et écart de prix selon la classe DPE de l’immeuble."
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {dvf.par_annee && dvf.par_annee.length > 0 && (
              <div className="min-w-0">
                <h3 className="mb-1 text-sm font-semibold text-slate-800">Prix médian au m² par année</h3>
                <CourbesPrix parAnnee={dvf.par_annee} commune={commune} />
              </div>
            )}
            {vv?.modele && vv.modele.effets.length > 0 ? (
              <div className="min-w-0">
                <h3 className="mb-1 text-sm font-semibold text-slate-800">Effet de la classe DPE sur le prix (référence : {vv.modele.reference})</h3>
                <EffetsDpe effets={vv.modele.effets} reference={vv.modele.reference} referenceNationaleG={vv.reference_nationale?.decote_G_vs_D ?? null} />
              </div>
            ) : (
              vv?.reference_nationale && (
                <Encadre ton="info" titre="Chiffre national utilisé">
                  {vv.reference_nationale.texte} ({vv.reference_nationale.source})
                </Encadre>
              )
            )}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ChiffreCle
              libelle="Prix médian à moins de 1 km"
              valeur={dvf.prix_m2_median_1km ? `${nb(dvf.prix_m2_median_1km)} €/m²` : '—'}
              detail={`${nb(dvf.n_1km)} ventes en ${dvf.annee_reference} (estimation)`}
              couleur={COULEURS.tealFonce}
            />
            <ChiffreCle
              libelle={`Prix médian à ${commune}`}
              valeur={dvf.prix_m2_median_commune ? `${nb(dvf.prix_m2_median_commune)} €/m²` : '—'}
              detail={`${nb(dvf.n_commune)} ventes (estimation)`}
              couleur={COULEURS.encre}
            />
            {vv?.modele && (
              <ChiffreCle
                libelle="Modèle de prix (hédonique)"
                valeur={`R² = ${nb(vv.modele.r2, 2)}`}
                detail={`${nb(vv.modele.n)} ventes reliées au DPE ; sans le DPE : R² = ${nb(vv.modele.r2_sans_dpe, 2)}`}
                couleur={COULEURS.encre}
              />
            )}
          </div>
          {phrases.valeur_verte && <CeQueCaVeutDire className="mt-4">{phrases.valeur_verte}</CeQueCaVeutDire>}
          <PiedAnalyse
            source="Demandes de valeurs foncières (DVF, DGFiP) : ventes d’appartements sur 5 ans, croisées avec la BDNB pour le DPE."
            date={c.dates.dvf ?? c.date_extraction}
            provenance={pDvf}
            limites={vv?.limite ?? 'Jointure DVF-DPE limitée : le chiffre national des Notaires de France sert de référence.'}
          />
        </CadreAnalyse>
      )}

      {/* 8. Préparation des données */}
      {prep && (
        <CadreAnalyse
          id="analyse-preparation"
          numero={8}
          titre="Comment les données ont été préparées"
          question="Nettoyage (doublons, valeurs manquantes, valeurs aberrantes par la méthode IQR) avant toute analyse."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {prep.bdnb && (
              <>
                <ChiffreCle
                  libelle="Bâtiments BDNB"
                  valeur={nb(prep.bdnb.lignes)}
                  detail={`${nb(prep.bdnb.lignes_brutes)} lignes brutes, ${nb(prep.bdnb.doublons)} doublon(s) retiré(s), ${nb(prep.bdnb.dans_1km)} à moins de 1 km`}
                />
                <ChiffreCle
                  libelle="Valeurs manquantes imputées"
                  valeur={nb(Object.values(prep.bdnb.manquants ?? {}).reduce((s, v) => s + v, 0))}
                  detail="remplacées par la médiane des immeubles du même type"
                />
              </>
            )}
            {prep.dvf && (
              <>
                <ChiffreCle
                  libelle="Ventes d’appartements DVF"
                  valeur={nb(prep.dvf.ventes_appartements)}
                  detail={`${nb(prep.dvf.lignes_brutes)} lignes brutes, ${nb(prep.dvf.aberrantes_iqr)} prix aberrants écartés (IQR)`}
                />
                <ChiffreCle libelle="Ventes reliées au DPE" valeur={nb(prep.dvf.jointes_dpe)} detail={`années ${(prep.dvf.annees ?? []).join(', ')}`} />
              </>
            )}
          </div>
          <PiedAnalyse
            source="Scripts Python du dossier datamining/ (01_collecte, 02_preparation, 03_analyses) ; rapport détaillé dans docs/Rapport_Datamining_BatiScore.docx."
            date={c.genere_le}
            limites="Les données brutes ne sont pas publiées dans le dépôt (taille et licences) : seules les données préparées et les résultats le sont."
          />
        </CadreAnalyse>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <LienBouton href={lien('diagnostic')} variante="secondaire" icone={<ArrowLeft size={16} />}>
          Diagnostic
        </LienBouton>
        <LienBouton href={lien('jumeau')} iconeDroite={<ArrowRight size={16} />}>
          Voir le jumeau 3D
        </LienBouton>
      </div>
    </div>
  )
}
