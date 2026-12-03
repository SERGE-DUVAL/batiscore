/**
 * Types partagés de CasaScore.
 * Tout le vocabulaire métier est en français, comme l'interface.
 */

export type Lettre = 'A' | 'B' | 'C' | 'D' | 'E'
export type Annee = 2025 | 2030 | 2050
export type Scenario = 'canicule' | 'froid' | 'secheresse' | 'orage'
export type NiveauArgile = 'faible' | 'moyen' | 'fort'
export type Dpe = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'
export type Orientation = 'sud' | 'nord' | 'traversant'
export type Statut = 'occupant' | 'bailleur'
export type Profil = 'retraite' | 'famille' | 'bailleur' | 'jeune_actif' | 'investisseur' | 'couple'
export type Ventilation = 'naturelle' | 'simple_flux' | 'hygro'
export type TypeToit = 'terrasse_bitume' | 'tuiles' | 'terrasse_claire'
export type IdImmeuble = 'lilas' | 'jaures' | 'parc'

export type SolutionId =
  | 'g1' | 'g2' | 'g3' | 'g4'
  | 'i1' | 'i2' | 'i3'
  | 'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'c6' | 'c7' | 'c8'
export type ConsequenceId = 'k1' | 'k2' | 'k3' | 'k4' | 'k5' | 'k6'
export type CategorieSolution = 'geste' | 'individuel' | 'collectif'
export type ModeRepartition = 'classique' | 'benefice' | 'solidaire'
export type NiveauBlocage = 'faible' | 'moyen' | 'eleve'
export type Role = 'coproprietaire' | 'assureur'
export type Ton = 'chaleureux' | 'factuel' | 'direct'
export type FormatMessage = 'whatsapp' | 'email' | 'courrier'

/** Une valeur pour chacune des trois échéances de la frise. */
export type ParAnnee<T> = Record<Annee, T>

/** Liste (ou ensemble) des solutions retenues dans le plan de travaux. */
export type Travaux = ReadonlyArray<SolutionId> | ReadonlySet<SolutionId>

/** D'où vient un chiffre : affiché par les badges « Donnée réelle » / « Simulé » (cahier § 2). */
export interface Provenance {
  /** `reel` = API interrogée en direct ; `cache` = vraie donnée pré-enregistrée ; `simule` = valeur de démonstration. */
  type: 'reel' | 'cache' | 'simule'
  /** Producteur de la donnée, ex. « Géorisques / BRGM ». */
  source: string
  /** Date d'extraction au format ISO (AAAA-MM-JJ), si connue. */
  date?: string
  /** Précision facultative (ex. « médiane de 7 modèles CMIP6 »). */
  detail?: string
}

export interface Toit {
  type: TypeToit
  libelle: string
  /** Niveau d'isolation de 0 (aucune) à 100 (excellente). */
  isolation: number
  /** Revêtement sombre (absorbe la chaleur). */
  sombre: boolean
  /** Étanchéité bitumée (plus sensible aux chocs thermiques et à la grêle). */
  bitume: boolean
  /** Surface en m². */
  surface: number
}

export interface Immeuble {
  id: IdImmeuble
  /** Numéro et voie, ex. « 12 rue des Lilas ». */
  adresse: string
  codePostal: string
  commune: string
  codeInsee: string
  departement: string
  lat: number
  lon: number
  /** Année de construction. */
  annee: number
  /** Nombre d'étages au-dessus du rez-de-chaussée (RDC + 6 → 6). */
  niveaux: number
  nbLogements: number
  toit: Toit
  prixM2: number
  dpe: Dpe
  argile: NiveauArgile
  fissuresExistantes: boolean
  /** Indices Geominnov de 0 à 100 (simulés dans le MVP). */
  ensoleillement: number
  ilotChaleur: number
  /** Part de végétation autour de l'immeuble, en %. */
  vegetation: number
  jours35: ParAnnee<number>
  nuits20: ParAnnee<number>
  joursGel: ParAnnee<number>
  /** Température extérieure d'une vague de froid extrême, en °C (ex. −11). */
  froidExtreme: number
  colonnesCalorifugees: boolean
  /** Coût moyen des sinistres du quartier, en € par an (donnée assureur anonymisée, simulée). */
  sinistresQuartier: number
  protectionsSolaires: boolean
  vitrageAncien: boolean
  ventilation: Ventilation
  /** Nombre de fenêtres de la façade sud (sert au chiffrage des brise-soleil). */
  nbFenetresSud: number
  /** Provenance des champs remplacés par de vraies données (clé = nom du champ). */
  provenance?: Partial<Record<string, Provenance>>
}

export interface Locataire {
  nom: string
  /** Situation en quelques mots, ex. « infirmier de nuit ». */
  situation: string
  /** Loyer mensuel en €. */
  loyer: number
  age?: number
  /** Particularité utile aux arguments santé. */
  rythme?: 'nuit' | 'teletravail' | 'etudes' | 'famille' | 'jour'
}

export interface Lot {
  id: string
  /** Numéro affiché, ex. « 6-A » ou « RDC-A ». */
  numero: string
  /** Propriétaire, ex. « M. Bernard ». */
  nom: string
  /** 0 = rez-de-chaussée. */
  etage: number
  colonne: 0 | 1 | 2
  /** Surface en m². */
  surface: number
  /** Tantièmes sur 1000. */
  tantiemes: number
  statut: Statut
  profil: Profil
  orientation: Orientation
  revenusModestes: boolean
  locataire?: Locataire
  note: string
  age?: number
  /** Voisin fragile ayant accepté de figurer dans le plan canicule (§ 8 ter). */
  fragile?: boolean
  /** Porteuse du projet (Maya). */
  porteuse?: boolean
}

export interface Solution {
  id: SolutionId
  nom: string
  /** Nom court pour les étiquettes et tableaux. */
  court: string
  categorie: CategorieSolution
  description: string
  /** Gain de température en canicule pour un étage courant, en °C (valeur positive). */
  gainCanicule: number
  /** Gain pour le dernier étage quand il diffère (isolation du toit, cool roof). */
  gainCaniculeDernierEtage?: number
  /** Le gain dépend de l'exposition au soleil du logement (volets, films, brise-soleil). */
  solaire?: boolean
  /** Le gain dépend de la possibilité de créer un courant d'air (aération nocturne). */
  aeration?: boolean
  /** Baisse de la consommation de chauffage, en fraction (0,18 = −18 %). */
  gainChauffage: number
  /** Gain de température ressentie par grand froid, en °C. */
  gainFroid?: number
  /** Éligible à MaPrimeRénov' Copropriété. */
  aideMPR: boolean
  phase: 1 | 2 | 3
  /** Précision affichée sous le gain, ex. « ressenti −2 à −3 °C ». */
  precision?: string
  /** Fourchette de prix de marché, ex. « 120 à 230 €/m² ». */
  fourchette?: string
}

export interface Criteres {
  toit: number
  facades: number
  ventilation: number
  environnement: number
  avenir: number
}

export interface Risques {
  chaleur: number
  froid: number
  secheresse: number
  orage: number
}

/** Précisions apportées par l'utilisateur dans le bloc « Affiner mon score ». */
export interface Affinage {
  dpe?: Dpe
  toitSombre?: boolean
  pasDeVolets?: boolean
  fissureVisible?: boolean
  /** Largeur maximale mesurée par le scanner de fissures, en mm. */
  fissureMaxMm?: number
  /** La fissure suivie s'élargit de plus de 0,5 mm en 3 mois. */
  fissureEvolutive?: boolean
}

export interface Budget {
  /** Travaux collectifs votés en AG, avant aides. */
  collectif: number
  /** Petits travaux chez soi, par logement. */
  individuelParLogement: number
  individuelTotal: number
  total: number
  lignes: Array<{ id: SolutionId; nom: string; cout: number; detail: string; phase: 1 | 2 | 3; categorie: CategorieSolution }>
  parPhase: Record<1 | 2 | 3, number>
}

export interface Aides {
  /** Montant des travaux éligibles à MaPrimeRénov' Copropriété. */
  eligible: number
  maPrimeRenov: number
  primesModestes: number
  nbFoyersModestes: number
  cee: number
  locales: number
  total: number
  /** Travaux collectifs moins les aides : ce qui reste à répartir entre copropriétaires. */
  net: number
  /** Gain énergétique estimé du plan, en fraction (0,31 = 31 %). */
  gainEnergetique: number
  /** Le gain estimé atteint le seuil de 35 % exigé par MaPrimeRénov' Copropriété. */
  seuilAtteint: boolean
}

export interface ConsequenceCalculee {
  id: ConsequenceId
  titre: string
  court: string
  description: string
  /** Scénario 3D auquel la conséquence se rattache. */
  scenario: Scenario | 'valeur'
  /** Montant si ça arrive, en €. */
  montant: number
  detailMontant: string
  /** Probabilité sur 15 ans, de 0 à 1. */
  probabilite: number
  /** Risque pondéré = montant × probabilité. */
  pondere: number
  solutions: SolutionId[]
  libelleSolution: string
  /** Coût de la solution, en € (null quand il est déjà compté dans une autre ligne). */
  coutSolution: number | null
  /** « 1 € de prévention évite X € de dégâts » (null si le coût est inclus ailleurs). */
  ratio: number | null
  /** La solution est-elle retenue dans le plan courant ? */
  couverte: boolean
  source: string
  /** La conséquence concerne-t-elle cet immeuble ? */
  applicable: boolean
}

export interface ParamsFinancement {
  /** Part avancée par l'assureur, de 0 à 0,6. */
  partAvancee: number
  /** Durée du remboursement en années, de 2 à 7. */
  dureeAns: number
  /** Taux annuel, de 0 à 0,03. */
  taux: number
}

export interface FinancementLot {
  montant: number
  avance: number
  /** À payer au départ. */
  comptant: number
  mensualite: number
  nbMois: number
  coutCredit: number
}

export interface VoteLot {
  lotId: string
  beneficeSans: number
  beneficeAvec: number
  effort: number
  /** Rapport bénéfice perçu / effort demandé retenu selon le mode (avec ou sans argumentaire). */
  ratio: number
  pour: boolean
  blocage: NiveauBlocage
  tantiemes: number
}

export interface ResultatVote {
  /** Tantièmes favorables sur 1000. */
  pour: number
  contre: number
  /** Majorité de l'article 25 : plus de 500/1000. */
  adopte: boolean
  nbLotsPour: number
  nbLots: number
  lots: VoteLot[]
}

export interface LigneRepartition {
  lotId: string
  montant: number
  /** Écart avec la répartition classique, en €. */
  ecartClassique: number
}

export interface BilanAssureur {
  montantAvance: number
  sinistresEvites: number
  /** « Chaque euro investi en prévention évite X € de sinistres ». */
  ratio: number
  detail: Array<{ id: ConsequenceId; titre: string; pondere: number }>
}

export interface CoproPortefeuille {
  id: string
  nom: string
  commune: string
  logements: number
  score: number
  lettre: Lettre
  risquePrincipal: Scenario
  montantAvance: number
  sinistresEvites: number
  travauxVotes: boolean
}

export interface SourceCitee {
  id: string
  nom: string
  producteur: string
  url: string
  usage: string
  /** `reel` = vraie donnée (API ou publication officielle) ; `simule` = valeur de démonstration. */
  nature: 'reel' | 'simule' | 'reference'
}

/** Mesure enregistrée par le scanner de fissures (§ 8 bis). */
export interface MesureFissure {
  id: string
  /** Date ISO de la photo. */
  date: string
  largeurMm: number
  /** Emplacement, ex. « angle sud-est, RDC ». */
  localisation: string
  /** Identifiant de l'emplacement 3D (voir EMPLACEMENTS_FISSURE). */
  emplacement: string
  orientation: 'verticale' | 'horizontale' | 'escalier' | 'oblique'
  methode: 'ia' | 'manuelle' | 'exemple'
  confiance?: number
  gravite: 'microfissure' | 'fissure' | 'lezarde'
  cause?: string
  /** Miniature (data URL) pour l'historique et l'annexe du Kit AG. */
  miniature?: string
}
