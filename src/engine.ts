/**
 * Moteur de calcul de CasaScore (cahier des charges § 5).
 *
 * Fonctions PURES : mêmes entrées → mêmes sorties, aucun accès au réseau, au stockage ou à l'horloge.
 * Toutes les hypothèses chiffrées sont regroupées dans `HYPOTHESES` pour rester transparentes.
 * Principe : risque = danger climatique × exposition × fragilité du bâtiment.
 */
import { CONSEQUENCES, SOLUTION, SOLUTIONS } from './data'
import type {
  Affinage,
  Aides,
  Annee,
  BilanAssureur,
  Budget,
  ConsequenceCalculee,
  Criteres,
  Dpe,
  FinancementLot,
  Immeuble,
  Lettre,
  LigneRepartition,
  Lot,
  ModeRepartition,
  NiveauBlocage,
  ParamsFinancement,
  ResultatVote,
  Risques,
  SolutionId,
  Travaux,
  VoteLot,
} from './types'

// ---------------------------------------------------------------------------
// Hypothèses (toutes les constantes du modèle, en un seul endroit)
// ---------------------------------------------------------------------------

export const HYPOTHESES = {
  // § 5.1 — Score A–E
  poids: { toit: 0.25, facades: 0.2, ventilation: 0.15, environnement: 0.2, avenir: 0.2 },
  seuilsLettres: { A: 20, B: 40, C: 55, D: 70 },
  facadesAvecProtections: 35,
  facadesSansProtections: 62,
  malusVitrageAncien: 8,
  ventilation: { naturelle: 62, simple_flux: 48, hygro: 30 },
  argileAvenir: { faible: 10, moyen: 25, fort: 38 },
  malusColonnesNonIsolees: 8,
  // § 5.2 — Scores par risque
  argileSecheresse: { faible: 18, moyen: 50, fort: 72 },
  // § 4.3 — Gains en canicule : rendement décroissant gain = max × (1 − e^(−somme/max))
  gainMaxEtageCourant: 6.5,
  gainMaxDernierEtage: 11,
  /** Part du gain des protections solaires (volets, films, brise-soleil) selon l'exposition du logement. */
  facteurSolaire: { sud: 1, traversant: 0.5, nord: 0.2 },
  /** Efficacité de l'aération nocturne : pleine si le logement est traversant, réduite sinon. */
  facteurAeration: { sud: 0.7, traversant: 1, nord: 0.7 },
  // § 5.3 — Par logement
  tempBaseCanicule: 27,
  effetIlot: 2,
  effetEtage: 1.5,
  effetToitNonIsole: 4.5,
  effetOrientation: { sud: 1.5, nord: -0.6, traversant: -1 },
  rechauffement: { 2025: 0, 2030: 0.9, 2050: 2.6 },
  tempMinCanicule: 24,
  seuilSurchauffe: 26,
  heuresParDegre: 95,
  consoDpe: { A: 50, B: 90, C: 150, D: 230, E: 300, F: 380, G: 450 },
  prixKwh: 0.16,
  surconsoDernierEtageNonIsole: 0.45,
  surconsoRdc: 0.12,
  reductionChauffageMax: 0.6,
  /** Un toit est considéré « non isolé » sous ce niveau d'isolation (0–100). */
  seuilToitIsole: 50,
  tempInterieureGrandFroid: 19,
  perteFroidDernierEtage: 3.5,
  perteFroidRdc: 1.2,
  perteFroidNordOuVitrage: 0.8,
  /** Perte de ressenti par degré extérieur sous −11 °C. */
  perteFroidParDegre: 0.15,
  tauxGainValeur: 0.05,
  // § 4.4 — Coût de ne rien faire
  coutFondations: 160000,
  probaFondations: { faible: 0.1, moyen: 0.3, fort: 0.45 },
  tauxPerteValeur: 0.05,
  probaPerteValeur: { A: 0.05, B: 0.05, C: 0.2, D: 0.4, E: 0.6, F: 0.6, G: 0.6 },
  coutEtancheiteM2: 95,
  probaEtancheite: { terrasse_bitume: 0.7, tuiles: 0.35, terrasse_claire: 0.2 },
  coutClimatiseur: 1800,
  coutColonneGelee: 18000,
  probaColonneGelee: 0.35,
  probaLoyersPerdus: { A: 0, B: 0, C: 0.02, D: 0.15, E: 0.5, F: 0.9, G: 0.95 },
  horizonAns: 15,
  // § 4.5 — Aides (calcul simplifié, « estimation »)
  tauxMaPrimeRenov: 0.3,
  plafondMaPrimeRenovParLogement: 25000,
  seuilGainMaPrimeRenov: 0.35,
  primeFoyerModeste: 1500,
  tauxCEE: 0.05,
  tauxAidesLocales: 0.05,
  // § 5.4 — Répartition
  partTantiemesModeBenefice: 0.5,
  remiseSolidaire: 0.2,
  bornesSolidaire: { min: 0.7, max: 1.15 },
  // § 5.5 — Vote en AG
  valeurDegre: 350,
  poidsEconomieChauffage: 1.5,
  poidsGainValeur: 0.1,
  poidsInaction: 0.1,
  poidsLoyer: 0.5,
  poidsClimatiseur: 0.5,
  poidsMensualites: 1.2,
  seuilVotePour: 1.5,
  seuilBlocageEleve: 0.8,
  /** Un logement s'équiperait d'un climatiseur s'il dépasse cette température en canicule en 2030, sans travaux. */
  seuilAchatClimatiseur: 30,
  majoriteArticle25: 500,
  // § 5.6 — Financement par l'assureur (valeurs par défaut des curseurs)
  financementDefaut: { partAvancee: 0.4, dureeAns: 5, taux: 0 } as ParamsFinancement,
  // Prix unitaires du catalogue (§ 4.3)
  prix: {
    isolationToitM2: 175,
    coolRoofM2: 28,
    briseSoleilParFenetre: 950,
    cour: 14000,
    colonnes: 6500,
    drainage: 22000,
    vmc: 38000,
    jauges: 3500,
    film: 280,
    ventilateur: 320,
    robinets: 260,
  },
  /** Taille de l'immeuble de référence (les Lilas) pour mettre à l'échelle les prix forfaitaires. */
  logementsReference: 21,
} as const

export const COULEURS_LETTRES: Record<Lettre, string> = {
  A: '#3F8E5F',
  B: '#8DB255',
  C: '#E8B84A',
  D: '#E08A3D',
  E: '#CF4A3B',
}

/** Couleur du texte posé sur chaque lettre : foncé sur les teintes claires (B, C, D), blanc sur A et E (contraste suffisant). */
export const TEXTE_SUR_LETTRE: Record<Lettre, string> = { A: '#FFFFFF', B: '#2E2B28', C: '#2E2B28', D: '#2E2B28', E: '#FFFFFF' }

export const LETTRES: Lettre[] = ['A', 'B', 'C', 'D', 'E']

// ---------------------------------------------------------------------------
// Outils
// ---------------------------------------------------------------------------

export function borner(x: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, x))
}

export function a(travaux: Travaux | undefined, id: SolutionId): boolean {
  if (!travaux) return false
  return travaux instanceof Set ? travaux.has(id) : (travaux as ReadonlyArray<SolutionId>).includes(id)
}

export function listeTravaux(travaux: Travaux | undefined): SolutionId[] {
  if (!travaux) return []
  const set = new Set<SolutionId>(travaux as Iterable<SolutionId>)
  return SOLUTIONS.filter((s) => set.has(s.id)).map((s) => s.id)
}

/** 0 en 2025, 1 en 2030, 2 en 2050. */
export function indiceAnnee(annee: Annee): 0 | 1 | 2 {
  return annee === 2025 ? 0 : annee === 2030 ? 1 : 2
}

export function estDernierEtage(b: Immeuble, lot: Lot): boolean {
  return lot.etage === b.niveaux
}

function toitNonIsole(b: Immeuble): boolean {
  return b.toit.isolation < HYPOTHESES.seuilToitIsole
}

/** Rapport de taille par rapport à l'immeuble de référence (prix forfaitaires). */
function echelle(b: Immeuble): number {
  return b.nbLogements / HYPOTHESES.logementsReference
}

function arrondi(x: number, pas: number): number {
  return Math.round(x / pas) * pas
}

// ---------------------------------------------------------------------------
// Affinage du diagnostic (« Affiner mon score »)
// ---------------------------------------------------------------------------

/** Applique les précisions de l'utilisateur à l'immeuble (sans le modifier). */
export function appliquerAffinage(b: Immeuble, affinage?: Affinage): Immeuble {
  if (!affinage) return b
  let res = b
  if (affinage.dpe && affinage.dpe !== b.dpe) res = { ...res, dpe: affinage.dpe }
  if (affinage.toitSombre && !res.toit.sombre) res = { ...res, toit: { ...res.toit, sombre: true } }
  if (affinage.pasDeVolets && res.protectionsSolaires) res = { ...res, protectionsSolaires: false }
  if (affinage.fissureVisible && !res.fissuresExistantes) res = { ...res, fissuresExistantes: true }
  return res
}

/**
 * Indice de confiance du diagnostic, en % : il augmente avec chaque précision apportée
 * et avec chaque source de données réelle disponible.
 */
export function indiceConfiance(affinage: Affinage | undefined, nbSourcesReelles = 0): number {
  let n = 0
  if (affinage?.dpe) n++
  if (affinage?.toitSombre) n++
  if (affinage?.pasDeVolets) n++
  if (affinage?.fissureVisible) n++
  if (affinage?.fissureMaxMm !== undefined) n++
  return Math.min(95, 50 + 8 * Math.min(n, 4) + 3 * Math.min(Math.max(nbSourcesReelles, 0), 4) + (n > 4 ? 1 : 0))
}

// ---------------------------------------------------------------------------
// § 4.3 — Solutions : prix et pertinence selon l'immeuble
// ---------------------------------------------------------------------------

/** Une solution a-t-elle un sens pour cet immeuble ? (ex. inutile d'isoler un toit déjà isolé) */
export function estApplicable(id: SolutionId, b: Immeuble): boolean {
  switch (id) {
    case 'c1':
      return b.toit.isolation < 70
    case 'c2':
      return b.toit.sombre
    case 'c3':
      return !b.protectionsSolaires
    case 'c5':
      return !b.colonnesCalorifugees
    case 'c7':
      return b.ventilation !== 'hygro'
    default:
      return true
  }
}

export function solutionsApplicables(b: Immeuble): SolutionId[] {
  return SOLUTIONS.filter((s) => estApplicable(s.id, b)).map((s) => s.id)
}

/** Plan par défaut : toutes les solutions pertinentes sauf c7 (§ 4.3). */
export function planParDefaut(b: Immeuble): SolutionId[] {
  return solutionsApplicables(b).filter((id) => id !== 'c7')
}

export interface CoutSolution {
  /** Coût total pour l'immeuble (collectif) ou par logement (geste, individuel). */
  cout: number
  detail: string
  parLogement: boolean
}

export function coutSolution(id: SolutionId, b: Immeuble): CoutSolution {
  const p = HYPOTHESES.prix
  const k = echelle(b)
  switch (id) {
    case 'c1':
      return { cout: b.toit.surface * p.isolationToitM2, detail: `${b.toit.surface} m² × ${p.isolationToitM2} €`, parLogement: false }
    case 'c2':
      return { cout: b.toit.surface * p.coolRoofM2, detail: `${b.toit.surface} m² × ${p.coolRoofM2} €`, parLogement: false }
    case 'c3':
      return {
        cout: b.nbFenetresSud * p.briseSoleilParFenetre,
        detail: `${b.nbFenetresSud} fenêtres × ${p.briseSoleilParFenetre} €`,
        parLogement: false,
      }
    case 'c4':
      return { cout: arrondi(p.cour * k, 100), detail: 'forfait cour + 5 arbres', parLogement: false }
    case 'c5':
      return { cout: arrondi(p.colonnes * k, 100), detail: 'forfait colonnes + câble antigel', parLogement: false }
    case 'c6':
      return { cout: arrondi(p.drainage * k, 100), detail: 'forfait drainage périphérique', parLogement: false }
    case 'c7':
      return { cout: arrondi(p.vmc * k, 100), detail: 'forfait ventilation de l’immeuble', parLogement: false }
    case 'c8':
      return { cout: arrondi(p.jauges * k, 100), detail: 'jauges + visite d’un ingénieur structure', parLogement: false }
    case 'i1':
      return { cout: p.film, detail: 'par logement', parLogement: true }
    case 'i2':
      return { cout: p.ventilateur, detail: 'par logement', parLogement: true }
    case 'i3':
      return { cout: p.robinets, detail: 'par logement', parLogement: true }
    default:
      return { cout: 0, detail: 'gratuit', parLogement: true }
  }
}

// ---------------------------------------------------------------------------
// § 5.1 — Score A–E
// ---------------------------------------------------------------------------

/** Les 5 critères, de 0 (très bon) à 100 (très mauvais). */
export function criteres(b: Immeuble, annee: Annee, travaux?: Travaux): Criteres {
  const H = HYPOTHESES
  const i = indiceAnnee(annee)
  const toit = (100 - b.toit.isolation) * 0.5 + b.ensoleillement * 0.3 - (a(travaux, 'c1') ? 50 : 0) - (a(travaux, 'c2') ? 22 : 0)
  const facades =
    (b.protectionsSolaires ? H.facadesAvecProtections : H.facadesSansProtections) +
    (b.vitrageAncien ? H.malusVitrageAncien : 0) -
    (a(travaux, 'c3') ? 40 : 0)
  const ventilation = H.ventilation[b.ventilation] - (a(travaux, 'c7') ? 40 : 0)
  const environnement = b.ilotChaleur * 0.5 + (100 - b.vegetation) * 0.3 - (a(travaux, 'c4') ? 18 : 0)
  const avenir =
    b.jours35[annee] * 1.1 +
    b.nuits20[annee] * 0.6 +
    H.argileAvenir[b.argile] * (1 + 0.25 * i) +
    (b.colonnesCalorifugees ? 0 : H.malusColonnesNonIsolees) -
    (a(travaux, 'c6') ? 18 : 0) -
    (a(travaux, 'c5') ? 6 : 0) -
    (a(travaux, 'c1') ? 10 : 0) -
    (a(travaux, 'c3') ? 8 : 0)
  return {
    toit: borner(toit),
    facades: borner(facades),
    ventilation: borner(ventilation),
    environnement: borner(environnement),
    avenir: borner(avenir),
  }
}

/** Score global de 0 (très bon) à 100 (très mauvais), non arrondi. */
export function scoreGlobal(b: Immeuble, annee: Annee, travaux?: Travaux): number {
  const c = criteres(b, annee, travaux)
  const p = HYPOTHESES.poids
  return c.toit * p.toit + c.facades * p.facades + c.ventilation * p.ventilation + c.environnement * p.environnement + c.avenir * p.avenir
}

/** A < 20 ≤ B < 40 ≤ C < 55 ≤ D < 70 ≤ E. */
export function lettre(score: number): Lettre {
  const s = HYPOTHESES.seuilsLettres
  return score < s.A ? 'A' : score < s.B ? 'B' : score < s.C ? 'C' : score < s.D ? 'D' : 'E'
}

export function lettreImmeuble(b: Immeuble, annee: Annee, travaux?: Travaux): Lettre {
  return lettre(scoreGlobal(b, annee, travaux))
}

/** Score pour n'importe quelle année civile entre 2025 et 2050 (interpolation linéaire entre les échéances). */
export function scoreAnneeCivile(b: Immeuble, anneeCivile: number, travaux?: Travaux): number {
  const y = Math.min(2050, Math.max(2025, anneeCivile))
  if (y <= 2030) {
    const s0 = scoreGlobal(b, 2025, travaux)
    const s1 = scoreGlobal(b, 2030, travaux)
    return s0 + ((s1 - s0) * (y - 2025)) / 5
  }
  const s1 = scoreGlobal(b, 2030, travaux)
  const s2 = scoreGlobal(b, 2050, travaux)
  return s1 + ((s2 - s1) * (y - 2030)) / 20
}

export interface Bascule {
  de: Lettre
  vers: Lettre
  annee: number
}

/** Première année où la lettre de l'immeuble se dégrade par rapport à 2025 (null si elle ne change pas d'ici 2050). */
export function bascule(b: Immeuble, travaux?: Travaux): Bascule | null {
  const de = lettre(scoreGlobal(b, 2025, travaux))
  for (let y = 2026; y <= 2050; y++) {
    const l = lettre(scoreAnneeCivile(b, y, travaux))
    if (LETTRES.indexOf(l) > LETTRES.indexOf(de)) return { de, vers: l, annee: y }
  }
  return null
}

/** « Si on ne fait rien, l'immeuble passera de D à E vers 2039. » */
export function phraseAvenir(b: Immeuble, travaux?: Travaux): string {
  const bas = bascule(b, travaux)
  const sujet = listeTravaux(travaux).length === 0 ? 'Si on ne fait rien, l’immeuble' : 'Avec ce plan, l’immeuble'
  if (bas) return `${sujet} passera de ${bas.de} à ${bas.vers} vers ${bas.annee}.`
  const l = lettre(scoreGlobal(b, 2025, travaux))
  const delta = Math.round(scoreGlobal(b, 2050, travaux) - scoreGlobal(b, 2025, travaux))
  if (delta <= 0) return `${sujet} restera ${l} jusqu’en 2050.`
  return `${sujet} restera ${l} jusqu’en 2050, mais son score se dégradera de ${delta} points.`
}

// ---------------------------------------------------------------------------
// § 5.2 — Scores par risque (0–100), utilisés par la 3D
// ---------------------------------------------------------------------------

export function risques(b: Immeuble, annee: Annee, travaux?: Travaux, affinage?: Affinage): Risques {
  const H = HYPOTHESES
  const i = indiceAnnee(annee)
  const c = criteres(b, annee, travaux)
  const chaleur = (c.toit + c.facades + c.environnement) / 3 + 9 * i
  const froid =
    (100 - b.toit.isolation) * 0.55 +
    (b.colonnesCalorifugees ? 0 : 30) +
    (b.vitrageAncien ? 12 : 0) -
    (a(travaux, 'c1') ? 38 : 0) -
    (a(travaux, 'c5') ? 28 : 0)
  const mm = affinage?.fissureMaxMm
  const bonusFissure = (mm === undefined ? 0 : mm >= 2 ? 10 : mm >= 0.2 ? 5 : 0) + (affinage?.fissureEvolutive ? 5 : 0)
  const secheresse =
    H.argileSecheresse[b.argile] +
    (b.fissuresExistantes ? 15 : 0) +
    10 * i +
    bonusFissure -
    (a(travaux, 'c6') ? 35 : 0) -
    (a(travaux, 'c8') ? 8 : 0) -
    (a(travaux, 'c4') ? 6 : 0)
  const orage =
    40 + (b.toit.bitume ? 22 : 0) + 8 * i - (a(travaux, 'c1') ? 18 : 0) - (a(travaux, 'c6') ? 18 : 0) - (a(travaux, 'c2') ? 8 : 0)
  return { chaleur: borner(chaleur), froid: borner(froid), secheresse: borner(secheresse), orage: borner(orage) }
}

/** Niveau en clair d'un score de risque. */
export function niveauRisque(score: number): 'faible' | 'modéré' | 'élevé' | 'très élevé' {
  return score < 30 ? 'faible' : score < 55 ? 'modéré' : score < 75 ? 'élevé' : 'très élevé'
}

// ---------------------------------------------------------------------------
// § 5.3 — Par logement
// ---------------------------------------------------------------------------

/** Somme brute des gains en canicule des solutions retenues, pour ce logement (avant rendement décroissant). */
export function sommeGainsCanicule(b: Immeuble, lot: Lot, travaux?: Travaux): number {
  const dernier = estDernierEtage(b, lot)
  let somme = 0
  for (const s of SOLUTIONS) {
    if (!a(travaux, s.id)) continue
    let g = dernier && s.gainCaniculeDernierEtage !== undefined ? s.gainCaniculeDernierEtage : s.gainCanicule
    if (s.solaire) g *= HYPOTHESES.facteurSolaire[lot.orientation]
    if (s.aeration) g *= HYPOTHESES.facteurAeration[lot.orientation]
    somme += g
  }
  return somme
}

/** Gain théorique en °C : rendement décroissant, plafonné à 6,5 °C (étage courant) ou 11 °C (dernier étage). */
export function gainTheoriqueCanicule(b: Immeuble, lot: Lot, travaux?: Travaux): number {
  const somme = sommeGainsCanicule(b, lot, travaux)
  if (somme <= 0) return 0
  const max = estDernierEtage(b, lot) ? HYPOTHESES.gainMaxDernierEtage : HYPOTHESES.gainMaxEtageCourant
  return max * (1 - Math.exp(-somme / max))
}

/** Température dans le logement pendant une canicule, en °C. */
export function tempCanicule(b: Immeuble, lot: Lot, annee: Annee, travaux?: Travaux): number {
  const H = HYPOTHESES
  const ratioEtage = b.niveaux > 0 ? lot.etage / b.niveaux : 0
  const sansTravaux =
    H.tempBaseCanicule +
    (b.ilotChaleur / 100) * H.effetIlot +
    ratioEtage * H.effetEtage +
    (estDernierEtage(b, lot) ? ((100 - b.toit.isolation) / 100) * H.effetToitNonIsole : 0) +
    H.effetOrientation[lot.orientation] +
    H.rechauffement[annee]
  const avec = sansTravaux - gainTheoriqueCanicule(b, lot, travaux)
  // Les travaux ne font pas descendre sous 24 °C (et n'augmentent jamais la température).
  return Math.max(Math.min(sansTravaux, H.tempMinCanicule), avec)
}

/** °C gagnés en canicule grâce au plan (par défaut à climat 2025). */
export function gainConfort(b: Immeuble, lot: Lot, travaux?: Travaux, annee: Annee = 2025): number {
  return tempCanicule(b, lot, annee) - tempCanicule(b, lot, annee, travaux)
}

/** Heures de surchauffe par été : (température − 26) × 95. */
export function heuresSurchauffe(temp: number): number {
  return Math.max(0, Math.round((temp - HYPOTHESES.seuilSurchauffe) * HYPOTHESES.heuresParDegre))
}

export interface Chauffage {
  /** Consommation annuelle avant travaux, en kWh. */
  kwh: number
  /** Facture annuelle avant travaux, en €. */
  factureSans: number
  /** Facture annuelle avec le plan, en €. */
  facture: number
  economie: number
  /** Réduction obtenue, en fraction. */
  reduction: number
}

/** Baisse de consommation de chauffage du plan (somme des gains, plafonnée). */
export function reductionChauffage(travaux?: Travaux): number {
  let r = 0
  for (const s of SOLUTIONS) if (a(travaux, s.id)) r += s.gainChauffage
  return Math.min(HYPOTHESES.reductionChauffageMax, r)
}

export function chauffage(b: Immeuble, lot: Lot, travaux?: Travaux): Chauffage {
  const H = HYPOTHESES
  const facteur =
    1 + (estDernierEtage(b, lot) && toitNonIsole(b) ? H.surconsoDernierEtageNonIsole : 0) + (lot.etage === 0 ? H.surconsoRdc : 0)
  const kwh = H.consoDpe[b.dpe as Dpe] * lot.surface * facteur
  const factureSans = kwh * H.prixKwh
  const reduction = reductionChauffage(travaux)
  const facture = factureSans * (1 - reduction)
  return { kwh, factureSans, facture, economie: factureSans - facture, reduction }
}

/** Température ressentie dans le logement pendant la vague de froid extrême de l'immeuble (−11 °C aux Lilas). */
export function tempRessentieFroid(b: Immeuble, lot: Lot, travaux?: Travaux): number {
  const H = HYPOTHESES
  let t = H.tempInterieureGrandFroid
  if (estDernierEtage(b, lot) && toitNonIsole(b) && !a(travaux, 'c1')) t -= H.perteFroidDernierEtage
  if (lot.etage === 0) t -= H.perteFroidRdc
  if (lot.orientation === 'nord' || b.vitrageAncien) t -= H.perteFroidNordOuVitrage
  t -= Math.max(0, -11 - b.froidExtreme) * H.perteFroidParDegre
  for (const s of SOLUTIONS) if (a(travaux, s.id) && s.gainFroid) t += s.gainFroid
  return Math.min(H.tempInterieureGrandFroid, t)
}

export function valeurLot(b: Immeuble, lot: Lot): number {
  return lot.surface * b.prixM2
}

/** Gain de valeur : 5 % de la valeur du logement si l'isolation du toit (c1) ou les brise-soleil (c3) sont faits. */
export function gainValeur(b: Immeuble, lot: Lot, travaux?: Travaux): number {
  return a(travaux, 'c1') || a(travaux, 'c3') ? valeurLot(b, lot) * HYPOTHESES.tauxGainValeur : 0
}

/**
 * Score du logement (0–100) : moitié le score de l'immeuble, moitié la situation propre du logement
 * (chaleur en canicule pour 30 %, froid ressenti pour 20 %). Hypothèse CasaScore, non précisée par le cahier.
 */
export function scoreLot(b: Immeuble, lot: Lot, annee: Annee, travaux?: Travaux): number {
  const chaleur = borner(((tempCanicule(b, lot, annee, travaux) - 24) / (39 - 24)) * 100)
  const froid = borner(((19 - tempRessentieFroid(b, lot, travaux)) / (19 - 14.5)) * 100)
  return 0.5 * scoreGlobal(b, annee, travaux) + 0.3 * chaleur + 0.2 * froid
}

export function lettreLot(b: Immeuble, lot: Lot, annee: Annee, travaux?: Travaux): Lettre {
  return lettre(scoreLot(b, lot, annee, travaux))
}

/** Le logement finirait-il par s'équiper d'un climatiseur ? (plus de 30 °C en canicule en 2030, sans travaux) */
export function acheteraitClimatiseur(b: Immeuble, lot: Lot): boolean {
  return tempCanicule(b, lot, 2030) >= HYPOTHESES.seuilAchatClimatiseur
}

// ---------------------------------------------------------------------------
// § 4.3 / § 4.5 — Budget et aides
// ---------------------------------------------------------------------------

export function budget(b: Immeuble, travaux?: Travaux): Budget {
  const lignes: Budget['lignes'] = []
  const parPhase: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 }
  let collectif = 0
  let individuelParLogement = 0
  for (const s of SOLUTIONS) {
    if (!a(travaux, s.id)) continue
    const c = coutSolution(s.id, b)
    lignes.push({ id: s.id, nom: s.nom, cout: c.cout, detail: c.detail, phase: s.phase, categorie: s.categorie })
    if (s.categorie === 'collectif') {
      collectif += c.cout
      parPhase[s.phase] += c.cout
    } else {
      individuelParLogement += c.cout
      parPhase[s.phase] += c.cout * b.nbLogements
    }
  }
  const individuelTotal = individuelParLogement * b.nbLogements
  return { collectif, individuelParLogement, individuelTotal, total: collectif + individuelTotal, lignes, parPhase }
}

/**
 * Aides (calcul simplifié, à présenter comme une estimation) :
 * MaPrimeRénov' Copropriété 30 % des travaux éligibles (plafond 25 000 € par logement)
 * + 1 500 € par foyer modeste occupant, CEE 5 % et aides locales 5 % des travaux collectifs.
 */
export function aides(b: Immeuble, lots: Lot[], travaux?: Travaux, tauxLocal: number = HYPOTHESES.tauxAidesLocales): Aides {
  const H = HYPOTHESES
  const bud = budget(b, travaux)
  let eligible = 0
  for (const s of SOLUTIONS) {
    if (a(travaux, s.id) && s.categorie === 'collectif' && s.aideMPR) eligible += coutSolution(s.id, b).cout
  }
  const assiette = Math.min(eligible, H.plafondMaPrimeRenovParLogement * b.nbLogements)
  const maPrimeRenov = Math.round(assiette * H.tauxMaPrimeRenov)
  const nbFoyersModestes = eligible > 0 ? lots.filter((l) => l.statut === 'occupant' && l.revenusModestes).length : 0
  const primesModestes = nbFoyersModestes * H.primeFoyerModeste
  const cee = Math.round(bud.collectif * H.tauxCEE)
  const locales = Math.round(bud.collectif * tauxLocal)
  const total = Math.min(bud.collectif, maPrimeRenov + primesModestes + cee + locales)
  const gainEnergetique = reductionChauffage(travaux)
  return {
    eligible,
    maPrimeRenov,
    primesModestes,
    nbFoyersModestes,
    cee,
    locales,
    total,
    net: bud.collectif - total,
    gainEnergetique,
    seuilAtteint: gainEnergetique >= H.seuilGainMaPrimeRenov - 1e-9,
  }
}

// ---------------------------------------------------------------------------
// § 4.4 — Coût de ne rien faire
// ---------------------------------------------------------------------------

function sommeCouts(ids: SolutionId[], b: Immeuble): number {
  return ids.filter((id) => estApplicable(id, b)).reduce((s, id) => s + coutSolution(id, b).cout, 0)
}

export function consequences(b: Immeuble, lots: Lot[], travaux?: Travaux): ConsequenceCalculee[] {
  const H = HYPOTHESES
  const surfaceTotale = lots.reduce((s, l) => s + l.surface, 0)
  const loyersAnnuels = lots.reduce((s, l) => s + (l.locataire ? l.locataire.loyer * 12 : 0), 0)
  const nbLoues = lots.filter((l) => l.locataire).length
  const euro = (x: number) => Math.round(x).toLocaleString('fr-FR')

  return CONSEQUENCES.map((def) => {
    let montant = 0
    let detailMontant = ''
    let probabilite = 0
    let applicable = true
    let coutSol: number | null = sommeCouts(def.solutions, b)
    switch (def.id) {
      case 'k1':
        montant = arrondi(H.coutFondations * echelle(b), 1000)
        detailMontant = 'reprise en sous-œuvre par micropieux'
        probabilite = H.probaFondations[b.argile]
        break
      case 'k2':
        montant = Math.round(surfaceTotale * b.prixM2 * H.tauxPerteValeur)
        detailMontant = `5 % de la valeur totale, soit ≈ ${euro(arrondi(montant / Math.max(1, lots.length), 100))} € par appartement`
        probabilite = H.probaPerteValeur[b.dpe]
        break
      case 'k3':
        montant = b.toit.surface * H.coutEtancheiteM2
        detailMontant = `${b.toit.surface} m² × ${H.coutEtancheiteM2} € + dégâts dans les logements`
        probabilite = H.probaEtancheite[b.toit.type]
        break
      case 'k4':
        montant = b.nbLogements * H.coutClimatiseur
        detailMontant = `${b.nbLogements} logements × ${euro(H.coutClimatiseur)} € + électricité`
        probabilite = !b.protectionsSolaires ? 0.8 : b.ilotChaleur >= 50 ? 0.5 : 0.3
        break
      case 'k5':
        montant = arrondi(H.coutColonneGelee * echelle(b), 500)
        detailMontant = '5 à 8 logements inondés + parties communes'
        probabilite = b.colonnesCalorifugees ? 0.03 : H.probaColonneGelee
        applicable = !b.colonnesCalorifugees
        break
      case 'k6':
        montant = loyersAnnuels
        detailMontant = `1 an de loyer pour ${nbLoues} logement${nbLoues > 1 ? 's' : ''} loué${nbLoues > 1 ? 's' : ''}`
        probabilite = H.probaLoyersPerdus[b.dpe]
        coutSol = null // déjà compté dans l'isolation du toit
        applicable = nbLoues > 0 && probabilite > 0
        break
    }
    if (coutSol !== null && coutSol <= 0) {
      // Aucune des solutions n'a de sens pour cet immeuble : le risque est déjà traité.
      applicable = false
      coutSol = null
    }
    const pertinentes = def.solutions.filter((id) => estApplicable(id, b))
    const couverte = pertinentes.length === 0 ? true : pertinentes.every((id) => a(travaux, id))
    return {
      id: def.id,
      titre: def.titre,
      court: def.court,
      description: def.description,
      scenario: def.scenario,
      montant,
      detailMontant,
      probabilite,
      pondere: Math.round(montant * probabilite),
      solutions: def.solutions,
      libelleSolution: def.libelleSolution,
      coutSolution: coutSol,
      ratio: coutSol && coutSol > 0 ? montant / coutSol : null,
      couverte,
      source: def.source,
      applicable,
    }
  })
}

export interface TotalInaction {
  brut: number
  pondere: number
  /** Risques pondérés que le plan courant permet d'éviter. */
  pondereCouvert: number
}

export function totalInaction(cons: ConsequenceCalculee[]): TotalInaction {
  const utiles = cons.filter((c) => c.applicable)
  return {
    brut: utiles.reduce((s, c) => s + c.montant, 0),
    pondere: utiles.reduce((s, c) => s + c.pondere, 0),
    pondereCouvert: utiles.filter((c) => c.couverte).reduce((s, c) => s + c.pondere, 0),
  }
}

/** Part du coût de ne rien faire pour un lot : somme des risques pondérés × tantièmes / 1000. */
export function partInaction(b: Immeuble, lots: Lot[], lot: Lot): number {
  return (totalInaction(consequences(b, lots)).pondere * lot.tantiemes) / 1000
}

// ---------------------------------------------------------------------------
// § 5.4 — Répartition des coûts
// ---------------------------------------------------------------------------

/** Arrondit à l'euro en conservant exactement le total (le reste va au plus gros montant). */
function arrondirEnConservant(valeurs: number[], total: number): number[] {
  const arr = valeurs.map((v) => Math.round(v))
  const ecart = Math.round(total) - arr.reduce((s, x) => s + x, 0)
  if (ecart !== 0 && arr.length > 0) {
    let iMax = 0
    for (let i = 1; i < arr.length; i++) if (arr[i] > arr[iMax]) iMax = i
    arr[iMax] += ecart
  }
  return arr
}

/** Répartit `total` proportionnellement aux poids, chaque part restant entre ses bornes. */
function repartirAvecBornes(poids: number[], total: number, min: number[], max: number[]): number[] {
  const n = poids.length
  const fixe: Array<number | null> = new Array(n).fill(null)
  for (let iter = 0; iter < n + 2; iter++) {
    const dejaFixe = fixe.reduce<number>((s, v) => s + (v ?? 0), 0)
    const sommeLibre = poids.reduce((s, p, i) => s + (fixe[i] === null ? p : 0), 0)
    if (sommeLibre <= 0) break
    const k = (total - dejaFixe) / sommeLibre
    let pire = -1
    let pireEcart = 1e-9
    let pireValeur = 0
    for (let i = 0; i < n; i++) {
      if (fixe[i] !== null) continue
      const v = poids[i] * k
      if (v < min[i] && min[i] - v > pireEcart) {
        pire = i
        pireEcart = min[i] - v
        pireValeur = min[i]
      } else if (v > max[i] && v - max[i] > pireEcart) {
        pire = i
        pireEcart = v - max[i]
        pireValeur = max[i]
      }
    }
    if (pire < 0) {
      return poids.map((p, i) => fixe[i] ?? p * k)
    }
    fixe[pire] = pireValeur
  }
  const dejaFixe = fixe.reduce<number>((s, v) => s + (v ?? 0), 0)
  const sommeLibre = poids.reduce((s, p, i) => s + (fixe[i] === null ? p : 0), 0)
  const k = sommeLibre > 0 ? (total - dejaFixe) / sommeLibre : 0
  return poids.map((p, i) => fixe[i] ?? p * k)
}

/**
 * Répartition du montant net entre les lots, selon 3 modes dont la somme vaut toujours `total` :
 * 1. classique : selon les tantièmes ;
 * 2. benefice : 50 % tantièmes + 50 % confort gagné (°C gagnés × surface) ;
 * 3. solidaire : comme 2, −20 % pour les foyers modestes occupants, part bornée entre 70 % et 115 % de la part classique.
 */
export function repartition(b: Immeuble, lots: Lot[], travaux: Travaux | undefined, mode: ModeRepartition, total: number): LigneRepartition[] {
  const H = HYPOTHESES
  const sommeTantiemes = lots.reduce((s, l) => s + l.tantiemes, 0) || 1
  const classique = lots.map((l) => (total * l.tantiemes) / sommeTantiemes)
  let brut = classique
  if (mode !== 'classique') {
    // Le montant réparti est celui des travaux collectifs : on mesure donc le confort qu'ils apportent.
    const collectifs = travauxCollectifs(travaux)
    const confort = lots.map((l) => Math.max(0, gainConfort(b, l, collectifs)) * l.surface)
    const sommeConfort = confort.reduce((s, x) => s + x, 0)
    const benefice =
      sommeConfort > 0
        ? lots.map((_, i) => H.partTantiemesModeBenefice * classique[i] + (1 - H.partTantiemesModeBenefice) * total * (confort[i] / sommeConfort))
        : classique
    if (mode === 'benefice') {
      brut = benefice
    } else {
      const poids = lots.map((l, i) => benefice[i] * (l.statut === 'occupant' && l.revenusModestes ? 1 - H.remiseSolidaire : 1))
      brut = repartirAvecBornes(
        poids,
        total,
        classique.map((c) => c * H.bornesSolidaire.min),
        classique.map((c) => c * H.bornesSolidaire.max),
      )
    }
  }
  const montants = arrondirEnConservant(brut, total)
  const classiqueArrondi = arrondirEnConservant(classique, total)
  return lots.map((l, i) => ({ lotId: l.id, montant: montants[i], ecartClassique: montants[i] - classiqueArrondi[i] }))
}

// ---------------------------------------------------------------------------
// § 5.6 — Financement par l'assureur
// ---------------------------------------------------------------------------

/** À payer au départ et mensualité d'un lot (formule d'emprunt classique ; à 0 %, capital / nombre de mois). */
export function financementLot(montant: number, params: ParamsFinancement = HYPOTHESES.financementDefaut): FinancementLot {
  const part = borner(params.partAvancee, 0, 1)
  const avance = montant * part
  const comptant = montant - avance
  const nbMois = Math.max(1, Math.round(params.dureeAns * 12))
  const r = params.taux / 12
  const mensualite = avance <= 0 ? 0 : r === 0 ? avance / nbMois : (avance * r) / (1 - Math.pow(1 + r, -nbMois))
  return { montant, avance, comptant, mensualite, nbMois, coutCredit: mensualite * nbMois - avance }
}

/** Côté assureur : sinistres évités (risques pondérés de k1, k3 et k5) comparés au montant avancé. */
export function bilanAssureur(b: Immeuble, lots: Lot[], travaux: Travaux | undefined, params: ParamsFinancement = HYPOTHESES.financementDefaut): BilanAssureur {
  const net = aides(b, lots, travaux).net
  const montantAvance = net * borner(params.partAvancee, 0, 1)
  const cons = consequences(b, lots, travaux).filter((c) => (c.id === 'k1' || c.id === 'k3' || c.id === 'k5') && c.applicable && c.couverte)
  const sinistresEvites = cons.reduce((s, c) => s + c.pondere, 0)
  return {
    montantAvance,
    sinistresEvites,
    ratio: montantAvance > 0 ? sinistresEvites / montantAvance : 0,
    detail: cons.map((c) => ({ id: c.id, titre: c.court, pondere: c.pondere })),
  }
}

// ---------------------------------------------------------------------------
// § 5.5 — Simulation du vote en AG
// ---------------------------------------------------------------------------

/** Ne garde que les travaux collectifs (ceux qui sont votés en AG). */
export function travauxCollectifs(travaux: Travaux | undefined): SolutionId[] {
  return listeTravaux(travaux).filter((id) => SOLUTION[id].categorie === 'collectif')
}

export function niveauBlocage(ratio: number): NiveauBlocage {
  return ratio < HYPOTHESES.seuilBlocageEleve ? 'eleve' : ratio < HYPOTHESES.seuilVotePour ? 'moyen' : 'faible'
}

export interface OptionsVote {
  mode?: ModeRepartition
  financement?: ParamsFinancement
  avecArgumentaire?: boolean
}

/**
 * Pour chaque lot, on compare un bénéfice perçu à l'effort demandé :
 * - sans argumentaire : °C gagnés × 350 + économie de chauffage annuelle × 1,5 ;
 * - avec l'argumentaire CasaScore, on ajoute : gain de valeur × 0,1 + part de l'inaction évitée × 0,1
 *   + loyer annuel protégé × 0,5 + climatiseur évité × 0,5 ;
 * - effort : à payer au départ + mensualité × 12 × 1,2 ;
 * - vote pour si bénéfice / effort ≥ 1,5. Majorité de l'article 25 : plus de 500/1000.
 * Hypothèses CasaScore (non précisées par le cahier) :
 * - seuls les travaux COLLECTIFS (ceux qu'on vote) entrent dans les °C gagnés et l'économie de chauffage perçus :
 *   les gestes gratuits et les petits travaux chez soi se font sans vote ;
 * - un bailleur ne ressent ni la chaleur ni la facture de chauffage de son locataire : sans argumentaire,
 *   son bénéfice perçu est nul.
 */
export function simulerVote(b: Immeuble, lots: Lot[], travaux: Travaux | undefined, options: OptionsVote = {}): ResultatVote {
  const H = HYPOTHESES
  const mode = options.mode ?? 'classique'
  const params = options.financement ?? H.financementDefaut
  const avec = options.avecArgumentaire ?? true
  const net = aides(b, lots, travaux).net
  const rep = repartition(b, lots, travaux, mode, net)
  const cons = consequences(b, lots, travaux)
  const evite = totalInaction(cons).pondereCouvert
  const loyerProtege = cons.some((c) => c.id === 'k6' && c.applicable && c.couverte)
  const climEvite = cons.some((c) => c.id === 'k4' && c.couverte) && a(travaux, 'c3')
  const votes_ = travauxCollectifs(travaux)

  const votes: VoteLot[] = lots.map((lot, i) => {
    const occupe = lot.statut === 'occupant'
    const gain = gainConfort(b, lot, votes_)
    const eco = chauffage(b, lot, votes_).economie
    const beneficeSans = occupe ? gain * H.valeurDegre + eco * H.poidsEconomieChauffage : 0
    const beneficeAvec =
      beneficeSans +
      gainValeur(b, lot, travaux) * H.poidsGainValeur +
      ((evite * lot.tantiemes) / 1000) * H.poidsInaction +
      (lot.locataire && loyerProtege ? lot.locataire.loyer * 12 * H.poidsLoyer : 0) +
      (occupe && climEvite && acheteraitClimatiseur(b, lot) ? H.coutClimatiseur * H.poidsClimatiseur : 0)
    const fin = financementLot(rep[i].montant, params)
    const effort = fin.comptant + fin.mensualite * 12 * H.poidsMensualites
    const benefice = avec ? beneficeAvec : beneficeSans
    const ratio = effort > 0 ? benefice / effort : benefice > 0 ? Number.POSITIVE_INFINITY : 0
    return {
      lotId: lot.id,
      beneficeSans,
      beneficeAvec,
      effort,
      ratio,
      pour: ratio >= H.seuilVotePour,
      blocage: niveauBlocage(ratio),
      tantiemes: lot.tantiemes,
    }
  })
  const pour = votes.filter((v) => v.pour).reduce((s, v) => s + v.tantiemes, 0)
  const totalTantiemes = lots.reduce((s, l) => s + l.tantiemes, 0)
  return {
    pour,
    contre: totalTantiemes - pour,
    adopte: pour > H.majoriteArticle25,
    nbLotsPour: votes.filter((v) => v.pour).length,
    nbLots: lots.length,
    lots: votes,
  }
}

// ---------------------------------------------------------------------------
// Synthèses prêtes à afficher
// ---------------------------------------------------------------------------

export interface FicheLot {
  lot: Lot
  /** Température en canicule sans travaux / avec le plan, aux trois échéances. */
  tempSans: Record<Annee, number>
  tempAvec: Record<Annee, number>
  gain: number
  heuresSans: number
  heuresAvec: number
  froidSans: number
  froidAvec: number
  chauffage: Chauffage
  lettreSans: Lettre
  lettreAvec: Lettre
  valeur: number
  gainValeur: number
  partInaction: number
  /** Part du montant net des travaux collectifs (selon le mode de répartition). */
  part: number
  /** Petits travaux chez soi, à la charge de l'occupant. */
  individuel: number
  financement: FinancementLot
  /** Années nécessaires pour rembourser la part par les économies de chauffage (null si aucune économie). */
  retourAnnees: number | null
}

/** Tous les chiffres d'un lot, pour le panneau 3D, les argumentaires et les tableaux. */
export function ficheLot(
  b: Immeuble,
  lots: Lot[],
  lot: Lot,
  travaux: Travaux | undefined,
  annee: Annee = 2025,
  mode: ModeRepartition = 'classique',
  params: ParamsFinancement = HYPOTHESES.financementDefaut,
): FicheLot {
  const net = aides(b, lots, travaux).net
  const rep = repartition(b, lots, travaux, mode, net)
  const part = rep.find((r) => r.lotId === lot.id)?.montant ?? 0
  const ch = chauffage(b, lot, travaux)
  const t = (an: Annee, tr?: Travaux) => tempCanicule(b, lot, an, tr)
  const individuel = budget(b, travaux).individuelParLogement
  return {
    lot,
    tempSans: { 2025: t(2025), 2030: t(2030), 2050: t(2050) },
    tempAvec: { 2025: t(2025, travaux), 2030: t(2030, travaux), 2050: t(2050, travaux) },
    gain: gainConfort(b, lot, travaux, annee),
    heuresSans: heuresSurchauffe(t(annee)),
    heuresAvec: heuresSurchauffe(t(annee, travaux)),
    froidSans: tempRessentieFroid(b, lot),
    froidAvec: tempRessentieFroid(b, lot, travaux),
    chauffage: ch,
    lettreSans: lettreLot(b, lot, annee),
    lettreAvec: lettreLot(b, lot, annee, travaux),
    valeur: valeurLot(b, lot),
    gainValeur: gainValeur(b, lot, travaux),
    partInaction: partInaction(b, lots, lot),
    part,
    individuel,
    financement: financementLot(part, params),
    retourAnnees: ch.economie > 0 ? (part + individuel) / ch.economie : null,
  }
}

export interface SyntheseImmeuble {
  score: Record<Annee, number>
  lettre: Record<Annee, Lettre>
  scoreApres: Record<Annee, number>
  lettreApres: Record<Annee, Lettre>
  tempMaxDernierEtage: Record<Annee, number>
  tempMaxDernierEtageApres: Record<Annee, number>
  heuresSurchauffeMax: number
  gainMoyen: number
  heuresEvitees: number
  economieChauffage: number
}

/** Chiffres clés de l'immeuble, avant et après le plan. */
export function syntheseImmeuble(b: Immeuble, lots: Lot[], travaux: Travaux | undefined, annee: Annee = 2025): SyntheseImmeuble {
  const annees: Annee[] = [2025, 2030, 2050]
  const parAnnee = <T,>(f: (an: Annee) => T): Record<Annee, T> => ({ 2025: f(2025), 2030: f(2030), 2050: f(2050) })
  const max = (an: Annee, tr?: Travaux) => Math.max(...lots.map((l) => tempCanicule(b, l, an, tr)))
  void annees
  return {
    score: parAnnee((an) => scoreGlobal(b, an)),
    lettre: parAnnee((an) => lettre(scoreGlobal(b, an))),
    scoreApres: parAnnee((an) => scoreGlobal(b, an, travaux)),
    lettreApres: parAnnee((an) => lettre(scoreGlobal(b, an, travaux))),
    tempMaxDernierEtage: parAnnee((an) => max(an)),
    tempMaxDernierEtageApres: parAnnee((an) => max(an, travaux)),
    heuresSurchauffeMax: heuresSurchauffe(max(annee)),
    gainMoyen: lots.reduce((s, l) => s + gainConfort(b, l, travaux, annee), 0) / Math.max(1, lots.length),
    heuresEvitees: lots.reduce(
      (s, l) => s + heuresSurchauffe(tempCanicule(b, l, annee)) - heuresSurchauffe(tempCanicule(b, l, annee, travaux)),
      0,
    ),
    economieChauffage: lots.reduce((s, l) => s + chauffage(b, l, travaux).economie, 0),
  }
}

/** Raccourci : la solution du catalogue. */
export function solution(id: SolutionId) {
  return SOLUTION[id]
}
