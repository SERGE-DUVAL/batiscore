/**
 * Données de démonstration de BatiScore (cahier des charges § 4).
 *
 * ⚠️ Tout ce qui est ici est SIMULÉ, sauf mention contraire : ce sont les valeurs du cahier des charges.
 * Les vraies données publiques (Géorisques, Open-Meteo, BDNB, DVF) sont chargées à part
 * (dossier `src/donnees/`) et viennent remplacer certains champs, avec un badge « Donnée réelle ».
 */
import type {
  Annee,
  ConsequenceId,
  CoproPortefeuille,
  IdImmeuble,
  Immeuble,
  Lettre,
  Lot,
  Orientation,
  Profil,
  Scenario,
  Solution,
  SolutionId,
  SourceCitee,
  Statut,
} from './types'

export const ANNEES: Annee[] = [2025, 2030, 2050]

export const SCENARIOS: Array<{ id: Scenario; nom: string; court: string; emoji: string; couleur: string }> = [
  { id: 'canicule', nom: 'Canicule', court: 'Canicule', emoji: '🔥', couleur: '#EE8100' },
  { id: 'froid', nom: 'Grand froid', court: 'Froid', emoji: '❄️', couleur: '#3b94f2' },
  { id: 'secheresse', nom: 'Sécheresse / fissures', court: 'Fissures', emoji: '🏚', couleur: '#a16207' },
  { id: 'orage', nom: 'Orage / grêle', court: 'Orage', emoji: '⛈', couleur: '#6366f1' },
]

// ---------------------------------------------------------------------------
// § 4.1 — Immeubles de démonstration
// ---------------------------------------------------------------------------

export const IMMEUBLES: Record<IdImmeuble, Immeuble> = {
  lilas: {
    id: 'lilas',
    adresse: '12 rue des Lilas',
    codePostal: '93100',
    commune: 'Montreuil',
    codeInsee: '93048',
    departement: '93',
    lat: 48.869532,
    lon: 2.43109,
    annee: 1965,
    niveaux: 6,
    nbLogements: 21,
    toit: {
      type: 'terrasse_bitume',
      libelle: 'Toit-terrasse bitumé sombre, non isolé',
      // « Non isolé » : on retient 10/100 (étanchéité seule). Cette valeur donne les résultats
      // attendus par le cahier : score ≈ 64 en 2025, bascule en E vers 2039, 6-A à 38,2 °C en 2050.
      isolation: 10,
      sombre: true,
      bitume: true,
      surface: 420,
    },
    prixM2: 5100,
    dpe: 'E',
    argile: 'moyen',
    fissuresExistantes: true,
    ensoleillement: 92,
    ilotChaleur: 78,
    vegetation: 9,
    jours35: { 2025: 6, 2030: 11, 2050: 24 },
    nuits20: { 2025: 9, 2030: 17, 2050: 38 },
    joursGel: { 2025: 22, 2030: 16, 2050: 9 },
    froidExtreme: -11,
    colonnesCalorifugees: false,
    sinistresQuartier: 312,
    protectionsSolaires: false,
    vitrageAncien: true,
    ventilation: 'naturelle',
    nbFenetresSud: 30,
  },
  jaures: {
    id: 'jaures',
    adresse: '45 avenue Jean Jaurès',
    codePostal: '92140',
    commune: 'Clamart',
    codeInsee: '92023',
    departement: '92',
    lat: 48.803061,
    lon: 2.265237,
    annee: 1985,
    niveaux: 4,
    nbLogements: 15,
    toit: {
      type: 'tuiles',
      libelle: 'Toit en tuiles, isolation moyenne',
      isolation: 50,
      sombre: false,
      bitume: false,
      surface: 300,
    },
    prixM2: 5900,
    dpe: 'D',
    argile: 'fort',
    fissuresExistantes: false,
    ensoleillement: 70,
    ilotChaleur: 52,
    vegetation: 24,
    jours35: { 2025: 4, 2030: 8, 2050: 19 },
    nuits20: { 2025: 5, 2030: 11, 2050: 27 },
    joursGel: { 2025: 26, 2030: 19, 2050: 11 },
    froidExtreme: -12,
    colonnesCalorifugees: true,
    sinistresQuartier: 268,
    protectionsSolaires: true,
    vitrageAncien: false,
    ventilation: 'simple_flux',
    nbFenetresSud: 20,
  },
  parc: {
    id: 'parc',
    adresse: '8 rue du Parc',
    codePostal: '78000',
    commune: 'Versailles',
    codeInsee: '78646',
    departement: '78',
    lat: 48.809572,
    lon: 2.140255,
    annee: 2005,
    niveaux: 3,
    nbLogements: 12,
    toit: {
      type: 'terrasse_claire',
      libelle: 'Toit isolé, revêtement clair',
      isolation: 80,
      sombre: false,
      bitume: false,
      surface: 260,
    },
    prixM2: 7200,
    dpe: 'C',
    argile: 'faible',
    fissuresExistantes: false,
    ensoleillement: 55,
    ilotChaleur: 30,
    vegetation: 41,
    jours35: { 2025: 3, 2030: 6, 2050: 15 },
    nuits20: { 2025: 2, 2030: 6, 2050: 18 },
    joursGel: { 2025: 30, 2030: 23, 2050: 14 },
    froidExtreme: -13,
    colonnesCalorifugees: true,
    sinistresQuartier: 141,
    protectionsSolaires: true,
    vitrageAncien: false,
    ventilation: 'hygro',
    nbFenetresSud: 16,
  },
}

export const IMMEUBLE_DEMO: IdImmeuble = 'lilas'
export const ADRESSE_DEMO = '12 rue des Lilas, 93100 Montreuil'

/** Adresse complète affichable d'un immeuble. */
export function adresseComplete(b: Pick<Immeuble, 'adresse' | 'codePostal' | 'commune'>): string {
  return `${b.adresse}, ${b.codePostal} ${b.commune}`
}

// ---------------------------------------------------------------------------
// § 4.2 — Habitants
// ---------------------------------------------------------------------------

const LETTRES_COLONNE = ['A', 'B', 'C'] as const

/** Numéro affiché d'un lot : « RDC-A », « 3-B »… */
export function numeroLot(etage: number, colonne: number): string {
  return `${etage === 0 ? 'RDC' : etage}-${LETTRES_COLONNE[colonne]}`
}

/**
 * Tantièmes proportionnels aux surfaces, somme exactement égale à 1000
 * (méthode du plus fort reste).
 */
export function calculerTantiemes(surfaces: number[]): number[] {
  const total = surfaces.reduce((s, x) => s + x, 0)
  const bruts = surfaces.map((s) => (s * 1000) / total)
  const entiers = bruts.map((x) => Math.floor(x))
  let reste = 1000 - entiers.reduce((s, x) => s + x, 0)
  const ordre = bruts
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
  for (let k = 0; reste > 0; k = (k + 1) % ordre.length, reste--) {
    entiers[ordre[k].i] += 1
  }
  return entiers
}

type LotBrut = Omit<Lot, 'id' | 'numero' | 'tantiemes'>

function construireLots(bruts: LotBrut[]): Lot[] {
  const tantiemes = calculerTantiemes(bruts.map((l) => l.surface))
  return bruts.map((l, i) => ({
    ...l,
    id: `${l.etage}${LETTRES_COLONNE[l.colonne]}`,
    numero: numeroLot(l.etage, l.colonne),
    tantiemes: tantiemes[i],
  }))
}

/** Les 21 lots du 12 rue des Lilas, du rez-de-chaussée au 6e étage. */
const LOTS_LILAS_BRUTS: LotBrut[] = [
  // --- Rez-de-chaussée ---
  {
    nom: 'M. Rossi', etage: 0, colonne: 0, surface: 68, statut: 'occupant', profil: 'retraite', orientation: 'nord',
    revenusModestes: false, age: 67,
    note: 'Grand rez-de-jardin côté nord, peu exposé à la chaleur. Ne voit pas pourquoi payer pour le toit : c’est lui qui risque de bloquer le vote.',
  },
  {
    nom: 'M. Koné', etage: 0, colonne: 1, surface: 33, statut: 'occupant', profil: 'jeune_actif', orientation: 'sud',
    revenusModestes: true, age: 29,
    note: 'Studio acheté il y a deux ans, premier achat, budget serré.',
  },
  {
    nom: 'M. et Mme Lambert', etage: 0, colonne: 2, surface: 64, statut: 'occupant', profil: 'couple', orientation: 'traversant',
    revenusModestes: false,
    note: 'Couple installé depuis 15 ans. Une fissure est apparue sur leur mur de façade l’été dernier.',
  },
  // --- 1er étage ---
  {
    nom: 'Famille Martin', etage: 1, colonne: 0, surface: 52, statut: 'occupant', profil: 'famille', orientation: 'sud',
    revenusModestes: false,
    note: 'Deux enfants de 6 et 9 ans, chambres côté sud.',
  },
  {
    nom: 'M. Ferreira', etage: 1, colonne: 1, surface: 46, statut: 'bailleur', profil: 'bailleur', orientation: 'sud',
    revenusModestes: false,
    locataire: { nom: 'Lucas', situation: 'étudiant en master', loyer: 820, age: 22, rythme: 'etudes' },
    note: 'Propriétaire de trois logements dans l’immeuble (1-B, 4-B et 6-B), tous loués.',
  },
  {
    nom: 'M. et Mme Dubois', etage: 1, colonne: 2, surface: 64, statut: 'occupant', profil: 'retraite', orientation: 'nord',
    revenusModestes: true, age: 72,
    note: 'Couple de retraités, petites pensions. Logement côté cour, plutôt frais.',
  },
  // --- 2e étage ---
  {
    nom: 'Famille Benali', etage: 2, colonne: 0, surface: 52, statut: 'occupant', profil: 'famille', orientation: 'sud',
    revenusModestes: true,
    note: 'Un bébé de 8 mois, qui dort mal dès qu’il fait chaud.',
  },
  {
    nom: 'SCI Horizon', etage: 2, colonne: 1, surface: 46, statut: 'bailleur', profil: 'investisseur', orientation: 'sud',
    revenusModestes: false,
    locataire: { nom: 'Inès et Hugo', situation: 'jeune couple, premier logement à deux', loyer: 960, age: 27, rythme: 'jour' },
    note: 'Société d’investissement, deux logements (2-B et 5-B). Regarde d’abord la rentabilité et la valeur.',
  },
  {
    nom: 'M. Chevalier', etage: 2, colonne: 2, surface: 64, statut: 'bailleur', profil: 'investisseur', orientation: 'traversant',
    revenusModestes: false,
    locataire: { nom: 'Sofia', situation: 'mère de deux enfants', loyer: 1060, age: 38, rythme: 'famille' },
    note: 'Investisseur, habite en province. Craint surtout la vacance locative.',
  },
  // --- 3e étage ---
  {
    nom: 'Maya L.', etage: 3, colonne: 0, surface: 52, statut: 'occupant', profil: 'jeune_actif', orientation: 'sud',
    revenusModestes: false, age: 33, porteuse: true,
    note: 'Porteuse du projet. A très mal vécu la dernière canicule, surveille ses dépenses, manque de temps.',
  },
  {
    nom: 'Mme Diallo', etage: 3, colonne: 1, surface: 46, statut: 'bailleur', profil: 'bailleur', orientation: 'sud',
    revenusModestes: false,
    locataire: { nom: 'Karim', situation: 'infirmier de nuit', loyer: 880, age: 31, rythme: 'nuit' },
    note: 'A hérité du logement, le loue depuis 6 ans. Le loyer complète sa retraite.',
  },
  {
    nom: 'M. et Mme Lefèvre', etage: 3, colonne: 2, surface: 64, statut: 'occupant', profil: 'couple', orientation: 'nord',
    revenusModestes: false,
    note: 'Couple de cadres, souvent en déplacement. Séjour côté cour.',
  },
  // --- 4e étage ---
  {
    nom: 'Famille Haddad', etage: 4, colonne: 0, surface: 52, statut: 'occupant', profil: 'famille', orientation: 'sud',
    revenusModestes: false,
    note: 'Trois enfants, dont un adolescent qui révise dans une chambre plein sud.',
  },
  {
    nom: 'M. Ferreira', etage: 4, colonne: 1, surface: 46, statut: 'bailleur', profil: 'bailleur', orientation: 'sud',
    revenusModestes: false,
    locataire: { nom: 'Awa', situation: 'jeune diplômée, premier emploi', loyer: 855, age: 24, rythme: 'jour' },
    note: 'Propriétaire de trois logements dans l’immeuble (1-B, 4-B et 6-B), tous loués.',
  },
  {
    nom: 'Mme Moreau', etage: 4, colonne: 2, surface: 64, statut: 'occupant', profil: 'retraite', orientation: 'sud',
    revenusModestes: true, age: 81, fragile: true,
    note: '81 ans, vit seule. Sort peu pendant les fortes chaleurs.',
  },
  // --- 5e étage ---
  {
    nom: 'Mme Nguyen', etage: 5, colonne: 0, surface: 52, statut: 'occupant', profil: 'jeune_actif', orientation: 'sud',
    revenusModestes: false, age: 36,
    note: 'Travaille souvent chez elle. A acheté un ventilateur puis un climatiseur mobile.',
  },
  {
    nom: 'SCI Horizon', etage: 5, colonne: 1, surface: 46, statut: 'bailleur', profil: 'investisseur', orientation: 'sud',
    revenusModestes: false,
    locataire: { nom: 'Thomas', situation: 'développeur en télétravail', loyer: 950, age: 34, rythme: 'teletravail' },
    note: 'Société d’investissement, deux logements (2-B et 5-B). Regarde d’abord la rentabilité et la valeur.',
  },
  {
    nom: 'M. et Mme Petit', etage: 5, colonne: 2, surface: 64, statut: 'occupant', profil: 'couple', orientation: 'traversant',
    revenusModestes: false,
    note: 'Jeune couple, envisage de revendre dans cinq ans.',
  },
  // --- 6e étage (sous le toit-terrasse) ---
  {
    nom: 'M. Bernard', etage: 6, colonne: 0, surface: 52, statut: 'occupant', profil: 'retraite', orientation: 'sud',
    revenusModestes: true, age: 78, fragile: true,
    note: '78 ans, juste sous le toit-terrasse. Revenus modestes. A fait un malaise pendant la dernière canicule.',
  },
  {
    nom: 'M. Ferreira', etage: 6, colonne: 1, surface: 46, statut: 'bailleur', profil: 'bailleur', orientation: 'sud',
    revenusModestes: false,
    locataire: { nom: 'Fatou', situation: 'aide-soignante', loyer: 890, age: 41, rythme: 'jour' },
    note: 'Propriétaire de trois logements dans l’immeuble (1-B, 4-B et 6-B), tous loués.',
  },
  {
    nom: 'Famille Roche', etage: 6, colonne: 2, surface: 64, statut: 'occupant', profil: 'famille', orientation: 'sud',
    revenusModestes: false,
    note: 'Un enfant asthmatique : les nuits chaudes déclenchent des crises.',
  },
]

export const LOTS_LILAS: Lot[] = construireLots(LOTS_LILAS_BRUTS)

// --- Lots des deux autres immeubles : générés de façon déterministe (pas de hasard) ---

const NOMS_GENERIQUES = [
  'Mme Garnier', 'M. Leroy', 'Famille Traoré', 'M. et Mme Fontaine', 'Mme Perrin', 'M. Marchand',
  'Famille Da Silva', 'Mme Renard', 'M. Aubert', 'M. et Mme Collet', 'Mme Bailly', 'Famille Nasri',
  'M. Giraud', 'Mme Poirier', 'M. et Mme Hamel',
]
const LOCATAIRES_GENERIQUES = [
  { nom: 'Chloé', situation: 'professeure des écoles', rythme: 'jour' as const, age: 30 },
  { nom: 'Mehdi', situation: 'chauffeur de bus, horaires décalés', rythme: 'nuit' as const, age: 44 },
  { nom: 'Julie et Sam', situation: 'couple avec un jeune enfant', rythme: 'famille' as const, age: 33 },
  { nom: 'Nora', situation: 'graphiste en télétravail', rythme: 'teletravail' as const, age: 28 },
  { nom: 'Paul', situation: 'étudiant en alternance', rythme: 'etudes' as const, age: 21 },
]
const PROFILS_CYCLE: Profil[] = ['famille', 'couple', 'retraite', 'jeune_actif', 'famille', 'couple']
const ORIENTATIONS_CYCLE: Orientation[] = ['sud', 'traversant', 'nord', 'sud', 'sud', 'traversant']

function genererLots(b: Immeuble, surfacesColonnes: [number, number, number], loyerM2: number): Lot[] {
  const bruts: LotBrut[] = []
  let n = 0
  let nLoc = 0
  for (let etage = 0; etage <= b.niveaux; etage++) {
    for (let colonne = 0; colonne < 3; colonne++) {
      const index = n++
      // Un lot sur trois est loué : la colonne du milieu, sauf au rez-de-chaussée.
      const loue = colonne === 1 && etage > 0
      const statut: Statut = loue ? 'bailleur' : 'occupant'
      const profil: Profil = loue ? (index % 2 === 0 ? 'bailleur' : 'investisseur') : PROFILS_CYCLE[index % PROFILS_CYCLE.length]
      const surface = surfacesColonnes[colonne] + (etage === 0 ? -4 : 0)
      const orientation = ORIENTATIONS_CYCLE[(index + etage) % ORIENTATIONS_CYCLE.length]
      const loc = loue ? LOCATAIRES_GENERIQUES[nLoc++ % LOCATAIRES_GENERIQUES.length] : undefined
      bruts.push({
        nom: NOMS_GENERIQUES[index % NOMS_GENERIQUES.length],
        etage,
        colonne: colonne as 0 | 1 | 2,
        surface,
        statut,
        profil,
        orientation,
        revenusModestes: !loue && index % 5 === 2,
        age: profil === 'retraite' ? 70 + (index % 12) : undefined,
        fragile: profil === 'retraite' && etage === b.niveaux ? true : undefined,
        locataire: loc ? { ...loc, loyer: Math.round((surface * loyerM2) / 10) * 10 } : undefined,
        note: loue
          ? 'Logement loué. Le propriétaire n’habite pas l’immeuble.'
          : profil === 'retraite'
            ? 'Retraité(e), dans l’immeuble depuis longtemps.'
            : profil === 'famille'
              ? 'Famille avec enfants.'
              : profil === 'couple'
                ? 'Couple sans enfant à charge.'
                : 'Jeune actif, premier achat.',
      })
    }
  }
  return construireLots(bruts)
}

export const LOTS_JAURES: Lot[] = genererLots(IMMEUBLES.jaures, [58, 46, 66], 21)
export const LOTS_PARC: Lot[] = genererLots(IMMEUBLES.parc, [64, 50, 78], 24)

export const LOTS: Record<IdImmeuble, Lot[]> = {
  lilas: LOTS_LILAS,
  jaures: LOTS_JAURES,
  parc: LOTS_PARC,
}

/** Identifiant du lot de Maya (porteuse du projet) dans l'immeuble des Lilas. */
export const LOT_MAYA = '3A'

// ---------------------------------------------------------------------------
// § 4.3 — Catalogue de solutions
// ---------------------------------------------------------------------------

export const SOLUTIONS: Solution[] = [
  {
    id: 'g1', nom: 'Fermer volets et rideaux côté soleil', court: 'Volets fermés le jour', categorie: 'geste',
    description: 'En journée, on ferme tout ce qui est au soleil : la chaleur reste dehors.',
    gainCanicule: 1.5, solaire: true, gainChauffage: 0, aideMPR: false, phase: 1,
  },
  {
    id: 'g2', nom: 'Aérer la nuit (ventilation traversante)', court: 'Aération nocturne', categorie: 'geste',
    description: 'La nuit et tôt le matin, on ouvre des deux côtés pour chasser la chaleur accumulée.',
    gainCanicule: 1, aeration: true, gainChauffage: 0, aideMPR: false, phase: 1,
  },
  {
    id: 'g3', nom: 'Couper et purger l’eau avant une absence en hiver', court: 'Purger avant absence', categorie: 'geste',
    description: 'Avant de partir en hiver, on coupe l’eau et on vide les tuyaux : rien ne peut geler.',
    gainCanicule: 0, gainChauffage: 0, aideMPR: false, phase: 1, precision: 'évite le gel des canalisations',
  },
  {
    id: 'g4', nom: 'Signaler et dater toute fissure (photo)', court: 'Photographier les fissures', categorie: 'geste',
    description: 'Une photo datée avec une pièce de monnaie à côté : on voit tout de suite si la fissure s’élargit.',
    gainCanicule: 0, gainChauffage: 0, aideMPR: false, phase: 1, precision: 'suivi avec le scanner de fissures',
  },
  {
    id: 'i1', nom: 'Film anti-chaleur sur les vitres', court: 'Film anti-chaleur', categorie: 'individuel',
    description: 'Un film posé sur les vitres exposées renvoie une partie du rayonnement solaire.',
    gainCanicule: 1, solaire: true, gainChauffage: 0, aideMPR: false, phase: 1,
  },
  {
    id: 'i2', nom: 'Ventilateur de plafond', court: 'Ventilateur de plafond', categorie: 'individuel',
    description: 'Il brasse l’air et consomme 10 à 20 fois moins qu’un climatiseur.',
    gainCanicule: 0.8, gainChauffage: 0, aideMPR: false, phase: 1, precision: 'ressenti −2 à −3 °C',
  },
  {
    id: 'i3', nom: 'Robinets thermostatiques + joints', court: 'Robinets thermostatiques', categorie: 'individuel',
    description: 'On règle la température pièce par pièce et on supprime les courants d’air des fenêtres.',
    gainCanicule: 0, gainChauffage: 0.08, gainFroid: 0.4, aideMPR: false, phase: 1,
  },
  {
    id: 'c1', nom: 'Isolation du toit-terrasse par l’extérieur', court: 'Isolation du toit', categorie: 'collectif',
    description: 'Un isolant posé sur la dalle du toit, sous une étanchéité neuve : moins de chaleur l’été, moins de pertes l’hiver.',
    gainCanicule: 1.2, gainCaniculeDernierEtage: 4.5, gainChauffage: 0.18, aideMPR: true, phase: 2,
    fourchette: 'marché : 120 à 230 €/m²',
  },
  {
    id: 'c2', nom: 'Revêtement réfléchissant « cool roof »', court: 'Cool roof', categorie: 'collectif',
    description: 'Une peinture blanche spéciale renvoie le rayonnement solaire : le toit chauffe beaucoup moins.',
    gainCanicule: 0.8, gainCaniculeDernierEtage: 2.5, gainChauffage: 0, aideMPR: false, phase: 1,
    fourchette: 'marché : 20 à 35 €/m²',
  },
  {
    id: 'c3', nom: 'Volets et brise-soleil, façade sud', court: 'Brise-soleil façade sud', categorie: 'collectif',
    description: 'Des lames extérieures arrêtent le soleil avant la vitre, sans priver de lumière.',
    gainCanicule: 2.5, solaire: true, gainChauffage: 0.02, gainFroid: 0.2, aideMPR: true, phase: 2,
  },
  {
    id: 'c4', nom: 'Végétaliser la cour + 5 arbres', court: 'Cour végétalisée', categorie: 'collectif',
    description: 'On remplace le béton par de la pleine terre et de l’ombre : la cour devient un îlot de fraîcheur.',
    gainCanicule: 0.7, gainChauffage: 0, aideMPR: false, phase: 2,
  },
  {
    id: 'c5', nom: 'Isoler les colonnes d’eau + câble antigel', court: 'Colonnes d’eau isolées', categorie: 'collectif',
    description: 'Les tuyaux communs sont entourés d’un manchon isolant et d’un câble chauffant : ils ne gèlent plus.',
    gainCanicule: 0, gainChauffage: 0.03, aideMPR: true, phase: 1,
  },
  {
    id: 'c6', nom: 'Drainage et gestion des eaux de pluie en pied d’immeuble', court: 'Drainage en pied d’immeuble', categorie: 'collectif',
    description: 'L’eau est éloignée des fondations et l’humidité du sol reste stable : l’argile bouge moins, les fissures aussi.',
    gainCanicule: 0, gainChauffage: 0, aideMPR: false, phase: 1,
  },
  {
    id: 'c7', nom: 'Ventilation nocturne / VMC hygroréglable', court: 'VMC hygroréglable', categorie: 'collectif',
    description: 'Une ventilation mécanique qui s’adapte à l’humidité et rafraîchit le bâtiment pendant la nuit.',
    gainCanicule: 1.3, gainChauffage: 0.06, aideMPR: true, phase: 3,
  },
  {
    id: 'c8', nom: 'Jauges de suivi des fissures + diagnostic de structure', court: 'Jauges + diagnostic structure', categorie: 'collectif',
    description: 'Des témoins posés sur les fissures et l’avis d’un ingénieur : on sait si ça bouge, et pourquoi.',
    gainCanicule: 0, gainChauffage: 0, aideMPR: false, phase: 1,
  },
]

export const SOLUTION: Record<SolutionId, Solution> = Object.fromEntries(SOLUTIONS.map((s) => [s.id, s])) as Record<
  SolutionId,
  Solution
>

export const PHASES: Record<1 | 2 | 3, { titre: string; sousTitre: string }> = {
  1: { titre: 'Phase 1 — Tout de suite', sousTitre: 'Gestes gratuits, petits travaux et urgences peu coûteuses' },
  2: { titre: 'Phase 2 — Les gros travaux', sousTitre: 'Votés en AG, aidés par MaPrimeRénov’ Copropriété' },
  3: { titre: 'Phase 3 — Aller plus loin', sousTitre: 'Pour viser la meilleure note' },
}

// ---------------------------------------------------------------------------
// § 4.4 — Coût de ne rien faire (les montants sont calculés dans engine.ts)
// ---------------------------------------------------------------------------

export interface DefinitionConsequence {
  id: ConsequenceId
  titre: string
  court: string
  description: string
  scenario: Scenario | 'valeur'
  solutions: SolutionId[]
  libelleSolution: string
  source: string
}

export const CONSEQUENCES: DefinitionConsequence[] = [
  {
    id: 'k1',
    titre: 'Reprise des fondations (micropieux) après des fissures dues à la sécheresse',
    court: 'Fondations à reprendre',
    description:
      'Le sol argileux se rétracte à chaque sécheresse. Quand les fissures deviennent structurelles, il faut reprendre les fondations par micropieux.',
    scenario: 'secheresse',
    solutions: ['c6', 'c8'],
    libelleSolution: 'Drainage + jauges et diagnostic de structure',
    source:
      'Micropieux : plus de 100 000 € en moyenne ; le retrait-gonflement des argiles est la 1re cause d’indemnisation catastrophe naturelle sur 10 ans ; 16 500 € en moyenne par sinistre sur une maison (ministère de la Transition écologique).',
  },
  {
    id: 'k2',
    titre: 'Perte de valeur si le DPE de l’immeuble se dégrade d’une classe',
    court: 'Perte de valeur (DPE)',
    description:
      'Un immeuble mal classé se vend moins cher. Une classe de moins au DPE, c’est environ 5 % de valeur en moins en petite couronne.',
    scenario: 'valeur',
    solutions: ['c1', 'c3'],
    libelleSolution: 'Isolation du toit + brise-soleil',
    source:
      'Notaires de France, étude « valeur verte » : appartements classés G environ 12 % moins chers que D ; décote F-G d’environ 5 % en petite couronne.',
  },
  {
    id: 'k3',
    titre: 'Réfection d’urgence de l’étanchéité du toit (chocs thermiques, grêle)',
    court: 'Étanchéité du toit en urgence',
    description:
      'Un bitume sombre, chauffé à 70 °C puis refroidi brutalement par l’orage, se fend. Les infiltrations abîment aussi les logements du dessous.',
    scenario: 'orage',
    solutions: ['c2'],
    libelleSolution: 'Cool roof (et étanchéité refaite avec l’isolation)',
    source: 'Prix de marché d’une réfection d’étanchéité de toit-terrasse (≈ 95 €/m²).',
  },
  {
    id: 'k4',
    titre: 'Climatiseurs achetés appartement par appartement',
    court: 'Climatiseurs individuels',
    description:
      'Sans protection collective, chacun finit par s’équiper : c’est cher, bruyant, et l’air chaud rejeté réchauffe encore la cour.',
    scenario: 'canicule',
    solutions: ['c3'],
    libelleSolution: 'Brise-soleil façade sud',
    source: 'Prix de marché d’un climatiseur posé (≈ 1 800 €), hors électricité.',
  },
  {
    id: 'k5',
    titre: 'Colonne d’eau gelée qui inonde 5 à 8 logements (grand froid)',
    court: 'Colonne d’eau gelée',
    description:
      'Une colonne non isolée gèle pendant une vague de froid, éclate au dégel et inonde les logements qu’elle traverse.',
    scenario: 'froid',
    solutions: ['c5'],
    libelleSolution: 'Isolation des colonnes + câble antigel',
    source:
      'Coût moyen d’un dégât des eaux ≈ 1 250 € (France Assureurs) ; une colonne commune touche plusieurs logements et les parties communes.',
  },
  {
    id: 'k6',
    titre: 'Loyers perdus : logements interdits à la location (loi Climat)',
    court: 'Loyers perdus (loi Climat)',
    description:
      'La loi Climat et Résilience interdit progressivement de louer les logements les plus énergivores : G en 2025, F en 2028, E en 2034.',
    scenario: 'valeur',
    solutions: ['c1'],
    libelleSolution: 'Isolation du toit',
    source: 'Loi Climat et Résilience (2021) : calendrier d’interdiction de location G 2025, F 2028, E 2034.',
  },
]

// ---------------------------------------------------------------------------
// Sources affichées dans l'application (§ 4 bis et critère d'acceptation n° 7)
// ---------------------------------------------------------------------------

export const SOURCES: SourceCitee[] = [
  {
    id: 'ban', nom: 'Base Adresse Nationale', producteur: 'IGN / DINUM (Géoplateforme)',
    url: 'https://adresse.data.gouv.fr', usage: 'Adresse → coordonnées, code INSEE', nature: 'reel',
  },
  {
    id: 'georisques', nom: 'Géorisques', producteur: 'BRGM / ministère de la Transition écologique',
    url: 'https://www.georisques.gouv.fr', usage: 'Sol argileux, catastrophes naturelles, autres risques', nature: 'reel',
  },
  {
    id: 'openmeteo', nom: 'Open-Meteo (modèles CMIP6, ERA5, Météo-France)', producteur: 'Open-Meteo',
    url: 'https://open-meteo.com', usage: 'Climat passé, projections 2050, prévisions à 7 jours', nature: 'reel',
  },
  {
    id: 'bdnb', nom: 'Base de Données Nationale des Bâtiments', producteur: 'CSTB',
    url: 'https://bdnb.io', usage: 'Année, hauteur, emprise, DPE du bâtiment', nature: 'reel',
  },
  {
    id: 'dvf', nom: 'Demandes de valeurs foncières (DVF)', producteur: 'DGFiP / data.gouv.fr',
    url: 'https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres/', usage: 'Prix au m² réel du quartier', nature: 'reel',
  },
  {
    id: 'drias', nom: 'DRIAS — trajectoire TRACC', producteur: 'Météo-France',
    url: 'https://www.drias-climat.fr', usage: 'Référence officielle du climat futur (citée, non interrogée)', nature: 'reference',
  },
  {
    id: 'geominnov', nom: 'Geominnov', producteur: 'Geominnov (partenaire)',
    url: 'https://www.geominnov.com', usage: 'Ensoleillement du toit, îlot de chaleur, végétation', nature: 'simule',
  },
  {
    id: 'assureur', nom: 'Sinistres du quartier', producteur: 'Assureur partenaire (anonymisé)',
    url: '', usage: 'Coût moyen des sinistres, portefeuille de la vue assureur', nature: 'simule',
  },
]

// ---------------------------------------------------------------------------
// Vue assureur : portefeuille fictif de 25 copropriétés (déterministe)
// ---------------------------------------------------------------------------

/** Petit générateur pseudo-aléatoire déterministe (même résultat à chaque chargement). */
export function generateurDeterministe(graine: number): () => number {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const COMMUNES_PORTEFEUILLE = [
  'Montreuil', 'Bagnolet', 'Pantin', 'Saint-Denis', 'Aubervilliers', 'Clamart', 'Issy-les-Moulineaux', 'Vanves',
  'Versailles', 'Le Chesnay', 'Vincennes', 'Fontenay-sous-Bois', 'Ivry-sur-Seine', 'Vitry-sur-Seine', 'Créteil',
  'Nanterre', 'Colombes', 'Argenteuil', 'Saint-Ouen', 'Romainville', 'Noisy-le-Sec', 'Bobigny', 'Malakoff',
  'Montrouge', 'Boulogne-Billancourt',
]
const VOIES_PORTEFEUILLE = [
  'rue de la République', 'avenue Gabriel Péri', 'rue Victor Hugo', 'boulevard Jean Jaurès', 'rue des Écoles',
  'rue de Paris', 'avenue de la Résistance', 'rue Pasteur', 'rue du Moulin', 'allée des Tilleuls',
]
const RISQUES_PORTEFEUILLE: Scenario[] = ['canicule', 'secheresse', 'froid', 'orage']

function lettreDepuisScore(score: number): Lettre {
  return score < 20 ? 'A' : score < 40 ? 'B' : score < 55 ? 'C' : score < 70 ? 'D' : 'E'
}

export const PORTEFEUILLE_ASSUREUR: CoproPortefeuille[] = (() => {
  const alea = generateurDeterministe(20261203)
  const copros: CoproPortefeuille[] = []
  // L'immeuble de la démo figure dans le portefeuille (ses chiffres exacts sont recalculés à l'écran).
  copros.push({
    id: 'lilas', nom: '12 rue des Lilas', commune: 'Montreuil', logements: 21, score: 64, lettre: 'D',
    risquePrincipal: 'canicule', montantAvance: 41500, sinistresEvites: 82200, travauxVotes: false,
  })
  for (let i = 1; i < 25; i++) {
    const logements = 8 + Math.floor(alea() * 52)
    const score = Math.round(14 + alea() * 68)
    const risquePrincipal = RISQUES_PORTEFEUILLE[Math.floor(alea() * 100) % 4 === 3 ? 3 : Math.floor(alea() * 3)]
    const expose = score >= 55
    const travauxVotes = alea() < (expose ? 0.3 : 0.55)
    const montantAvance = Math.round((logements * (900 + alea() * 2200)) / 500) * 500
    const sinistresEvites = Math.round((montantAvance * (1.3 + alea() * 1.4)) / 500) * 500
    copros.push({
      id: `c${i}`,
      nom: `${2 + Math.floor(alea() * 96)} ${VOIES_PORTEFEUILLE[Math.floor(alea() * VOIES_PORTEFEUILLE.length)]}`,
      commune: COMMUNES_PORTEFEUILLE[i % COMMUNES_PORTEFEUILLE.length],
      logements,
      score,
      lettre: lettreDepuisScore(score),
      risquePrincipal,
      montantAvance,
      sinistresEvites,
      travauxVotes,
    })
  }
  return copros
})()

// ---------------------------------------------------------------------------
// Choix de l'immeuble pour une adresse tapée (§ 4.1)
// ---------------------------------------------------------------------------

/** Hash déterministe d'une chaîne (djb2). */
export function hashTexte(texte: string): number {
  let h = 5381
  for (let i = 0; i < texte.length; i++) {
    h = ((h << 5) + h + texte.charCodeAt(i)) >>> 0
  }
  return h
}

function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const ORDRE_IMMEUBLES: IdImmeuble[] = ['lilas', 'jaures', 'parc']

/**
 * Associe une adresse tapée à un immeuble de démonstration.
 * - adresse connue (ou proche) → l'immeuble correspondant ;
 * - adresse inconnue → un des 3 immeubles, de façon déterministe (hash modulo 3).
 * Ne lève jamais d'erreur : la démo ne doit pas planter.
 */
export function choisirImmeuble(adresse: string): { id: IdImmeuble; connue: boolean } {
  const n = normaliser(adresse ?? '')
  if (!n) return { id: IMMEUBLE_DEMO, connue: true }
  if (n.includes('lilas') && (n.includes('montreuil') || n.includes('93100') || n.startsWith('12 '))) {
    return { id: 'lilas', connue: true }
  }
  if (n.includes('jaures') && (n.includes('clamart') || n.includes('92140'))) return { id: 'jaures', connue: true }
  if (n.includes('parc') && (n.includes('versailles') || n.includes('78000'))) return { id: 'parc', connue: true }
  return { id: ORDRE_IMMEUBLES[hashTexte(n) % 3], connue: false }
}
