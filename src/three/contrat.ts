/**
 * Contrat partagé du jumeau 3D (cahier § 6) : géométrie, couleurs par scénario, points de faille,
 * couches de la vue éclatée et zones de turbulence. La vue réaliste (Building3D.tsx) et la vue éclatée
 * (VueEclatee.tsx) s'appuient sur ces mêmes définitions : elles montrent donc les mêmes chiffres.
 *
 * Repère de la scène (mètres) : X = largeur (ouest → est), Y = hauteur, Z = profondeur.
 * L'immeuble est centré sur l'origine en X et Z et posé sur le sol (Y = 0).
 * La façade SUD est à Z = +PROFONDEUR/2 (face à la caméra par défaut), la façade NORD à Z = −PROFONDEUR/2.
 */
import { CONSEQUENCES, SOLUTION } from '../data'
import type { BatimentBdnb } from '../donnees/types'
import {
  a,
  chauffage,
  consequences,
  coutSolution,
  estDernierEtage,
  risques,
  tempCanicule,
  tempRessentieFroid,
} from '../engine'
import { degres, eur, jjmm } from '../format'
import type { Affinage, Annee, ConsequenceId, Immeuble, Lot, MesureFissure, Provenance, Scenario, SolutionId } from '../types'

// ---------------------------------------------------------------------------
// Géométrie (§ 6.1)
// ---------------------------------------------------------------------------

/** Un logement = un bloc de 4 m de large, 3 m de haut, 9 m de profondeur. */
export const LARGEUR_LOT = 4
export const HAUTEUR_NIVEAU = 3
export const PROFONDEUR = 9
export const NB_COLONNES = 3
export const LARGEUR_IMMEUBLE = LARGEUR_LOT * NB_COLONNES
export const HAUTEUR_ACROTERE = 0.9
export const EPAISSEUR_DALLE = 0.3

/** Hauteur de l'immeuble au niveau de la dalle du toit (RDC + N étages). */
export function hauteurImmeuble(b: Pick<Immeuble, 'niveaux'>): number {
  return (b.niveaux + 1) * HAUTEUR_NIVEAU
}

/** Centre du bloc d'un logement. */
export function positionLot(lot: Pick<Lot, 'etage' | 'colonne'>): [number, number, number] {
  return [(lot.colonne - 1) * LARGEUR_LOT, lot.etage * HAUTEUR_NIVEAU + HAUTEUR_NIVEAU / 2, 0]
}

/** Colonne d'eau : sur le pignon est, côté sud (visible depuis la caméra par défaut). */
export const COLONNE_EAU = { x: LARGEUR_IMMEUBLE / 2 + 0.45, z: PROFONDEUR / 2 - 1.4, rayon: 0.16, rayonIsole: 0.3 }

/** Cour (au sud de l'immeuble) : zone bétonnée qui devient pelouse + arbres avec c4. */
export const COUR = { x: 0, z: PROFONDEUR / 2 + 7, largeur: LARGEUR_IMMEUBLE + 8, profondeur: 10 }

/** Paramètres de caméra communs. */
export const CAMERA = {
  position: [26, 18, 30] as [number, number, number],
  cible: [0, 8, 0] as [number, number, number],
  distanceMin: 14,
  distanceMax: 80,
  fov: 40,
}

// ---------------------------------------------------------------------------
// Props des composants 3D
// ---------------------------------------------------------------------------

export interface PropsScene3D {
  immeuble: Immeuble
  lots: Lot[]
  scenario: Scenario
  annee: Annee
  /** Afficher l'état après le plan de travaux (transition animée de 1 s). */
  apresTravaux: boolean
  /** Plan de travaux retenu (les effets visibles n'apparaissent que si apresTravaux est vrai). */
  travaux: SolutionId[]
  affinage?: Affinage
  /** Étiquettes de tous les logements (« 6-A · 38,2 °C »). */
  afficherValeurs: boolean
  rotationAuto: boolean
  lotSelectionne: string | null
  onSelectLot?: (id: string | null) => void
  /** Ouvre la fiche d'un point de faille ou d'une zone de turbulence. */
  onOuvrirFiche?: (fiche: FicheFaille) => void
  /** Fissures relevées avec le scanner : une zone s'ajoute à l'endroit indiqué (§ 8 bis). */
  mesuresFissures?: MesureFissure[]
  /** Emprise réelle du bâtiment (BDNB), en mètres, recentrée : dessinée au sol si fournie. */
  batimentReel?: BatimentBdnb | null
  /** Mini-aperçu (accueil, espace locataires) : pas de points de faille, rotation lente, rendu allégé. */
  mini?: boolean
  /** Logement à mettre en avant (espace locataires) : surbrillance + caméra centrée dessus. */
  focusLot?: string | null
  /** Reçoit le canvas WebGL quand il est prêt (capture pour le Kit AG : canvas.toDataURL()). */
  onCanvas?: (canvas: HTMLCanvasElement) => void
  /** Classe CSS du conteneur (hauteur : 70 vh sur ordinateur, 60 vh sur mobile par défaut). */
  className?: string
  /**
   * Année civile continue, de 2025 à 2050 (barre des années « comme un volume »). Si elle est fournie, elle
   * remplace `annee` pour l'intensité des effets, les couleurs des logements et les zones : valeurs interpolées
   * entre les horizons du moteur (voir valeurLotAnnee, zonesTurbulenceAnnee, etatImmeuble).
   */
  anneeContinue?: number
  /**
   * Rendu de la vue réaliste :
   * - 'normal' : l'immeuble tel qu'on le voit dans la rue, propre et bien peint, sans effet climatique ni point
   *   de faille (écran d'arrivée du jumeau) ;
   * - 'etat' : « Voir l'état de l'immeuble » : ses vraies couleurs, avec l'usure de l'année choisie (fissures,
   *   peinture qui s'écaille, humidité, toit abîmé, colonne rouillée…) d'après etatImmeuble() ;
   * - 'scenario' (par défaut) : effets du scénario climatique (canicule, grand froid…) et points de faille.
   */
  rendu?: RenduRealiste
  /** Clic sur l'immeuble (hors logement, point de faille ou commande) : sert à passer à la vue technique. */
  onClicImmeuble?: () => void
}

export type RenduRealiste = 'normal' | 'etat' | 'scenario'

export interface PropsVueEclatee extends PropsScene3D {
  /** Écartement des couches, de 0 (assemblé) à 1 (éclaté) : animé en 1,2 s avec easing. */
  eclatement: number
  /** Caméra orthographique isométrique (sinon perspective libre). */
  isometrique: boolean
  /** Couche isolée par un clic (les autres s'estompent à 15 %), ou null. */
  coucheIsolee: IdCouche | null
  onIsolerCouche?: (id: IdCouche | null) => void
}

/** Fiche ouverte au clic sur un point de faille ou une zone de turbulence. */
export interface FicheFaille {
  id: string
  scenario: Scenario
  titre: string
  explication: string
  /** Donnée réelle (ou simulée) qui justifie le point, avec sa provenance. */
  donnee?: string
  provenance?: Provenance
  /** Montant si ça arrive (€), null s'il n'y a pas de coût direct chiffré. */
  coutSiArrive: number | null
  libelleCout?: string
  solution: string
  solutions: SolutionId[]
  /** Prix de la solution (€). */
  prixSolution: number | null
  /** La solution est déjà dans le plan ET le mode « Après travaux » est actif : le risque est corrigé. */
  corrige: boolean
  /** Position du point dans la scène assemblée. */
  position: [number, number, number]
  /** Couche de la vue éclatée qui porte ce point. */
  couche: IdCouche
}

// ---------------------------------------------------------------------------
// Couleurs et valeurs des logements par scénario (§ 6.3)
// ---------------------------------------------------------------------------

function melanger(c1: string, c2: string, t: number): string {
  const p = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  const [r1, g1, b1] = p(c1)
  const [r2, g2, b2] = p(c2)
  const u = Math.max(0, Math.min(1, t))
  const h = (x: number) => Math.round(x).toString(16).padStart(2, '0')
  return `#${h(r1 + (r2 - r1) * u)}${h(g1 + (g2 - g1) * u)}${h(b1 + (b2 - b1) * u)}`
}

/** Interpolation sur une liste d'arrêts de couleur. */
export function degrade(arrets: Array<[number, string]>, v: number): string {
  if (v <= arrets[0][0]) return arrets[0][1]
  for (let i = 1; i < arrets.length; i++) {
    if (v <= arrets[i][0]) {
      const [v0, c0] = arrets[i - 1]
      const [v1, c1] = arrets[i]
      return melanger(c0, c1, (v - v0) / (v1 - v0))
    }
  }
  return arrets[arrets.length - 1][1]
}

export interface Legende {
  titre: string
  min: number
  max: number
  unite: string
  arrets: Array<[number, string]>
  libelleMin: string
  libelleMax: string
}

/** Légendes des couleurs des logements (cahier § 6.3). */
export const LEGENDES: Record<Scenario, Legende> = {
  canicule: {
    titre: 'Température dans le logement en canicule',
    min: 24,
    max: 39,
    unite: '°C',
    arrets: [
      [24, '#7fd6c2'],
      [28, '#f4e37a'],
      [32, '#f59e0b'],
      [35.5, '#dc2626'],
      [39, '#7f1d1d'],
    ],
    libelleMin: '24 °C',
    libelleMax: '39 °C',
  },
  froid: {
    titre: 'Température ressentie par grand froid',
    min: 14.5,
    max: 19,
    unite: '°C',
    arrets: [
      [14.5, '#1e3a8a'],
      [16, '#2f6fd6'],
      [17.5, '#9cc8f5'],
      [19, '#f8fbff'],
    ],
    libelleMin: '14,5 °C',
    libelleMax: '19 °C',
  },
  secheresse: {
    titre: 'Risque de fissure (sol argileux)',
    min: 0,
    max: 100,
    unite: '/100',
    arrets: [
      [0, '#efe4cc'],
      [40, '#d8b98a'],
      [70, '#a8733f'],
      [100, '#5c3417'],
    ],
    libelleMin: 'faible',
    libelleMax: 'fort',
  },
  orage: {
    titre: 'Risque d’infiltration (orage, grêle)',
    min: 0,
    max: 100,
    unite: '/100',
    arrets: [
      [0, '#e2e8f0'],
      [40, '#a5b4fc'],
      [70, '#6366f1'],
      [100, '#312e81'],
    ],
    libelleMin: 'faible',
    libelleMax: 'fort',
  },
}

export interface ValeurLot {
  /** Valeur numérique (°C ou score /100). */
  valeur: number
  /** Texte de l'étiquette, ex. « 6-A · 38,2 °C ». */
  etiquette: string
  couleur: string
}

/** Valeur affichée et couleur d'un logement pour le scénario, l'année et l'état (avant / après travaux). */
export function valeurLot(b: Immeuble, lot: Lot, scenario: Scenario, annee: Annee, travaux: SolutionId[] | undefined): ValeurLot {
  const leg = LEGENDES[scenario]
  let v: number
  let texte: string
  switch (scenario) {
    case 'canicule':
      v = tempCanicule(b, lot, annee, travaux)
      texte = degres(v)
      break
    case 'froid':
      v = tempRessentieFroid(b, lot, travaux)
      texte = `${degres(v)} ressentis`
      break
    case 'secheresse': {
      // Plus fort en bas de l'immeuble (fondations), qui s'atténue en montant.
      const r = risques(b, annee, travaux).secheresse
      v = Math.round(r * (1 - (lot.etage / Math.max(1, b.niveaux + 1)) * 0.65))
      texte = `risque ${v}/100`
      break
    }
    case 'orage': {
      // Dernier étage (toit) et RDC (eau qui ruisselle) plus touchés.
      const r = risques(b, annee, travaux).orage
      const f = estDernierEtage(b, lot) ? 1 : lot.etage === 0 ? 0.8 : 0.35 + 0.1 * (lot.etage / Math.max(1, b.niveaux))
      v = Math.round(r * f)
      texte = `risque ${v}/100`
      break
    }
  }
  return { valeur: v, etiquette: `${lot.numero} · ${texte}`, couleur: degrade(leg.arrets, v) }
}

/** Ambiance de la scène réaliste par scénario (ciel, lumière). */
export const AMBIANCES: Record<Scenario, { cielHaut: string; cielBas: string; lumiere: string; intensite: number; brouillard: string }> = {
  canicule: { cielHaut: '#f59e0b', cielBas: '#fde7b0', lumiere: '#ffd59a', intensite: 2.4, brouillard: '#f7d9a3' },
  froid: { cielHaut: '#93b4d6', cielBas: '#e8f1fb', lumiere: '#dbe8ff', intensite: 1.1, brouillard: '#dfe9f5' },
  secheresse: { cielHaut: '#d6a35c', cielBas: '#f2e2c2', lumiere: '#ffe2b0', intensite: 2, brouillard: '#ead7b5' },
  orage: { cielHaut: '#1e293b', cielBas: '#475569', lumiere: '#aab6d3', intensite: 0.7, brouillard: '#334155' },
}

// ---------------------------------------------------------------------------
// Emplacements des fissures relevées avec le scanner (§ 8 bis)
// ---------------------------------------------------------------------------

export const EMPLACEMENTS_FISSURE: Array<{ id: string; libelle: string; position: [number, number, number]; couche: IdCouche }> = [
  { id: 'angle-se-rdc', libelle: 'angle sud-est, RDC', position: [LARGEUR_IMMEUBLE / 2, 1.2, PROFONDEUR / 2], couche: 'niveau-0' },
  { id: 'angle-so-rdc', libelle: 'angle sud-ouest, RDC', position: [-LARGEUR_IMMEUBLE / 2, 1.2, PROFONDEUR / 2], couche: 'niveau-0' },
  { id: 'angle-ne-rdc', libelle: 'angle nord-est, RDC', position: [LARGEUR_IMMEUBLE / 2, 1.2, -PROFONDEUR / 2], couche: 'niveau-0' },
  { id: 'facade-sud-rdc', libelle: 'façade sud, RDC', position: [0, 1.6, PROFONDEUR / 2], couche: 'niveau-0' },
  { id: 'facade-sud-1', libelle: 'façade sud, 1er étage', position: [-2, 4.5, PROFONDEUR / 2], couche: 'niveau-1' },
  { id: 'cave', libelle: 'cave / sous-sol', position: [0, -0.8, 0], couche: 'fondations' },
  { id: 'cour', libelle: 'sol de la cour', position: [0, 0.02, PROFONDEUR / 2 + 4], couche: 'sol' },
]

export function emplacementFissure(id: string) {
  return EMPLACEMENTS_FISSURE.find((e) => e.id === id) ?? EMPLACEMENTS_FISSURE[0]
}

// ---------------------------------------------------------------------------
// Vue éclatée : couches (§ 6.6)
// ---------------------------------------------------------------------------

export type IdCouche = 'revetement' | 'isolant' | `niveau-${number}` | 'facade-sud' | 'colonne' | 'fondations' | 'sol'

export interface DefinitionCouche {
  id: IdCouche
  nom: string
  description: string
}

/** Les couches de l'immeuble, de haut en bas. */
export function couchesImmeuble(b: Immeuble): DefinitionCouche[] {
  const niveaux: DefinitionCouche[] = []
  for (let n = b.niveaux; n >= 0; n--) {
    niveaux.push({
      id: `niveau-${n}`,
      nom: n === 0 ? 'Rez-de-chaussée' : `${n}${n === 1 ? 'er' : 'e'} étage`,
      description: `Dalle et logements ${n === 0 ? 'du rez-de-chaussée' : `du ${n}${n === 1 ? 'er' : 'e'} étage`}`,
    })
  }
  return [
    { id: 'revetement', nom: 'Revêtement et étanchéité du toit', description: b.toit.libelle },
    {
      id: 'isolant',
      nom: 'Isolant du toit',
      description: b.toit.isolation < 50 ? 'Absent : le toit n’est pas isolé (pointillés rouges)' : 'Isolant en place',
    },
    ...niveaux,
    { id: 'facade-sud', nom: 'Façade sud', description: 'Fenêtres et protections solaires' },
    { id: 'colonne', nom: 'Colonne d’eau et réseaux', description: b.colonnesCalorifugees ? 'Calorifugée' : 'Non isolée : risque de gel' },
    { id: 'fondations', nom: 'Fondations', description: 'Semelles et murs enterrés' },
    { id: 'sol', nom: 'Sol argileux', description: `Aléa retrait-gonflement : ${b.argile}` },
  ]
}

/**
 * Décalage d'une couche pour un écartement e ∈ [0, 1] (§ 6.6) :
 * revêtement +6 m et isolant +4 m au-dessus du dernier niveau écarté, chaque niveau +1,2 m par niveau,
 * façade sud +3 m vers l'avant (en suivant son niveau), colonne d'eau décalée sur le côté,
 * fondations −2 m, bloc de sol −3,5 m.
 */
export function decalageCouche(id: IdCouche, b: Pick<Immeuble, 'niveaux'>, e: number, niveauFacade?: number): [number, number, number] {
  const haut = b.niveaux * 1.2
  if (id === 'revetement') return [0, (haut + 6) * e, 0]
  if (id === 'isolant') return [0, (haut + 4) * e, 0]
  if (id === 'facade-sud') return [0, (niveauFacade ?? 0) * 1.2 * e, 3 * e]
  if (id === 'colonne') return [3 * e, 0, 0]
  if (id === 'fondations') return [0, -2 * e, 0]
  if (id === 'sol') return [0, -3.5 * e, 0]
  const n = Number(id.replace('niveau-', ''))
  return [0, (Number.isFinite(n) ? n : 0) * 1.2 * e, 0]
}

/** Courbe d'animation (easing) de l'écartement. */
export function easing(t: number): number {
  const u = Math.max(0, Math.min(1, t))
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
}

/** Durée de l'animation d'écartement, en secondes. */
export const DUREE_ECLATEMENT = 1.2

/** Couleurs du style « plan technique » (référence reference-vue-eclatee.png). */
export const PLAN = {
  fondHaut: '#1F3A5F',
  fondBas: '#2A4D75',
  menthe: '#5fd3b5',
  /** Arêtes « en faute » : rose-rouge fluo (demande : problèmes plus visibles que sur la référence). */
  rose: '#ff3d7f',
  /** Cœur des zones de turbulence : rouge fluo. */
  coeur: '#ff1f5a',
  roseClair: '#ff7fa6',
  halo: '#3fbfa3',
  opaciteFaces: 0.06,
  vertTravaux: '#7CFC9A',
}

/** Dimensions affichées par les cotes (avec la BDNB : les vraies dimensions du bâtiment réel). */
export function cotesImmeuble(b: Immeuble, reel?: BatimentBdnb | null) {
  const hauteur = hauteurImmeuble(b)
  return {
    hauteur,
    largeur: LARGEUR_IMMEUBLE,
    profondeur: PROFONDEUR,
    surfaceToit: b.toit.surface,
    texteHauteur: `H = ${hauteur.toLocaleString('fr-FR')} m`,
    texteLargeur: `Largeur ${LARGEUR_IMMEUBLE} m`,
    texteProfondeur: `Profondeur ${PROFONDEUR} m`,
    texteToit: `Toit ${b.toit.surface.toLocaleString('fr-FR')} m²`,
    reel: reel
      ? {
          hauteur: reel.hauteur,
          emprise: reel.emprise_m2,
          texte: `Bâtiment réel (BDNB) : ${reel.hauteur ? `H = ${reel.hauteur} m` : 'hauteur inconnue'}${reel.emprise_m2 ? ` · emprise ${Math.round(reel.emprise_m2).toLocaleString('fr-FR')} m²` : ''}`,
        }
      : null,
  }
}

// ---------------------------------------------------------------------------
// Points de faille et zones de turbulence (§ 6.2, 6.3 et 6.6)
// ---------------------------------------------------------------------------

function montantConsequence(b: Immeuble, lots: Lot[], id: ConsequenceId) {
  return consequences(b, lots).find((c) => c.id === id)
}

function prix(ids: SolutionId[], b: Immeuble): number {
  return ids.reduce((s, id) => s + coutSolution(id, b).cout, 0)
}

function nomSolutions(ids: SolutionId[]): string {
  return ids.map((id) => SOLUTION[id].court).join(' + ')
}

/** Le risque est corrigé : toutes les solutions correctives sont dans le plan et le mode « après » est actif. */
function corrigePar(ids: SolutionId[], travaux: SolutionId[] | undefined, apres: boolean): boolean {
  return apres && ids.some((id) => a(travaux, id))
}

/**
 * Points de faille du scénario (pastilles « ! » de la vue réaliste, zones de turbulence de la vue éclatée).
 * Tous les montants viennent du moteur de calcul (engine.ts) : rien n'est inventé ici.
 */
export function faillesScenario(
  b: Immeuble,
  lots: Lot[],
  scenario: Scenario,
  annee: Annee,
  travaux: SolutionId[] | undefined,
  apresTravaux: boolean,
  mesures: MesureFissure[] = [],
): FicheFaille[] {
  const H = hauteurImmeuble(b)
  const dernier = lots.filter((l) => l.etage === b.niveaux)
  const tMaxDernier = Math.max(...dernier.map((l) => tempCanicule(b, l, annee)))
  const p = b.provenance ?? {}
  const res: FicheFaille[] = []

  if (scenario === 'canicule') {
    const k3 = montantConsequence(b, lots, 'k3')
    const sol = b.toit.sombre ? (['c2', 'c1'] as SolutionId[]) : (['c1'] as SolutionId[])
    res.push({
      id: 'toit-brulant',
      scenario,
      titre: b.toit.sombre ? 'Toit à ~70 °C en surface' : 'Toit exposé au soleil',
      explication: `${b.toit.libelle}. Au soleil, la surface monte vers 70 °C : la chaleur traverse la dalle et le dernier étage atteint ${degres(tMaxDernier)} en ${annee}.`,
      donnee: `Ensoleillement du toit : ${b.ensoleillement}/100`,
      provenance: p.ensoleillement,
      coutSiArrive: k3?.montant ?? null,
      libelleCout: 'Réfection d’urgence de l’étanchéité',
      solution: nomSolutions(sol),
      solutions: sol,
      prixSolution: prix(sol, b),
      corrige: corrigePar(sol, travaux, apresTravaux),
      position: [0, H + HAUTEUR_ACROTERE + 0.6, 0],
      couche: 'revetement',
    })
    if (!b.protectionsSolaires) {
      const k4 = montantConsequence(b, lots, 'k4')
      res.push({
        id: 'facade-sud',
        scenario,
        titre: 'Façade sud sans protection solaire',
        explication: `Le soleil frappe directement les vitres. ${b.jours35[annee]} jours au-dessus de 35 °C sont attendus vers ${annee} : sans protection, chacun finit par acheter un climatiseur.`,
        donnee: `Jours > 35 °C : ${b.jours35[2025]} (2025) → ${b.jours35[2050]} (2050)`,
        provenance: p.jours35,
        coutSiArrive: k4?.montant ?? null,
        libelleCout: 'Climatiseurs achetés appartement par appartement',
        solution: nomSolutions(['c3']),
        solutions: ['c3'],
        prixSolution: prix(['c3'], b),
        corrige: corrigePar(['c3'], travaux, apresTravaux),
        position: [-LARGEUR_LOT, H * 0.55, PROFONDEUR / 2 + 0.4],
        couche: 'facade-sud',
      })
    }
    res.push({
      id: 'cour-ilot',
      scenario,
      titre: 'Cour bétonnée = îlot de chaleur',
      explication: `Le béton stocke la chaleur le jour et la rend la nuit : les logements ne refroidissent plus. Végétation autour de l’immeuble : ${b.vegetation} %.`,
      donnee: `Îlot de chaleur ${b.ilotChaleur}/100 · végétation ${b.vegetation} %`,
      provenance: p.vegetation,
      coutSiArrive: null,
      libelleCout: 'Nuits sans récupération (santé)',
      solution: nomSolutions(['c4']),
      solutions: ['c4'],
      prixSolution: prix(['c4'], b),
      corrige: corrigePar(['c4'], travaux, apresTravaux),
      position: [COUR.x - 3, 0.6, COUR.z - 1],
      couche: 'sol',
    })
  }

  if (scenario === 'froid') {
    if (!b.colonnesCalorifugees) {
      const k5 = montantConsequence(b, lots, 'k5')
      res.push({
        id: 'colonne-gelee',
        scenario,
        titre: 'Colonne d’eau non isolée',
        explication: `À ${degres(b.froidExtreme, 0)} dehors, l’eau gèle dans la colonne commune, qui éclate au dégel : 5 à 8 logements inondés.`,
        donnee: `Vague de froid extrême : ${degres(b.froidExtreme, 0)} · jours de gel ${b.joursGel[annee]} par an vers ${annee}`,
        provenance: p.joursGel,
        coutSiArrive: k5?.montant ?? null,
        libelleCout: 'Inondation de 5 à 8 logements',
        solution: nomSolutions(['c5']),
        solutions: ['c5'],
        prixSolution: prix(['c5'], b),
        corrige: corrigePar(['c5'], travaux, apresTravaux),
        position: [COLONNE_EAU.x + 0.3, 2.2, COLONNE_EAU.z],
        couche: 'colonne',
      })
    }
    if (b.toit.isolation < 50) {
      const froidDernier = Math.min(...dernier.map((l) => tempRessentieFroid(b, l)))
      // Chauffage perdu par le toit sur 15 ans : économies que l'isolation apporterait (moteur de calcul).
      const perte15 = Math.round(lots.reduce((s, l) => s + chauffage(b, l, ['c1']).economie, 0) * 15)
      res.push({
        id: 'fuite-toit',
        scenario,
        titre: 'Fuite de chaleur par le toit',
        explication: `Le toit n’est pas isolé : la chaleur s’échappe par le haut. Au ${b.niveaux}e étage, on ne ressent que ${degres(froidDernier)} par grand froid.`,
        donnee: `Isolation du toit : ${b.toit.isolation}/100`,
        provenance: p.toit,
        coutSiArrive: perte15,
        libelleCout: 'Chauffage perdu par le toit sur 15 ans',
        solution: nomSolutions(['c1']),
        solutions: ['c1'],
        prixSolution: prix(['c1'], b),
        corrige: corrigePar(['c1'], travaux, apresTravaux),
        position: [LARGEUR_LOT, H + 1.4, -1],
        couche: 'isolant',
      })
    }
    if (b.vitrageAncien) {
      res.push({
        id: 'menuiseries',
        scenario,
        titre: 'Menuiseries anciennes',
        explication: 'Le vitrage ancien laisse passer le froid et l’air : environ 0,8 °C de ressenti en moins dans les logements concernés.',
        donnee: 'Vitrage ancien',
        provenance: p.dpe,
        coutSiArrive: null,
        solution: nomSolutions(['i3', 'c3']),
        solutions: ['i3', 'c3'],
        prixSolution: null,
        corrige: corrigePar(['c3'], travaux, apresTravaux),
        position: [LARGEUR_LOT, HAUTEUR_NIVEAU * 2.5, PROFONDEUR / 2 + 0.3],
        couche: 'facade-sud',
      })
    }
  }

  if (scenario === 'secheresse') {
    const k1 = montantConsequence(b, lots, 'k1')
    res.push({
      id: 'fissure-escalier',
      scenario,
      titre: 'Fissure en escalier dans l’angle',
      explication:
        'Le sol argileux se rétracte à chaque sécheresse : l’angle de l’immeuble s’affaisse et la façade se fissure en escalier, en suivant les joints. Sans action, il faudra reprendre les fondations.',
      donnee: `Sol argileux : aléa ${b.argile}`,
      provenance: p.argile,
      coutSiArrive: k1?.montant ?? null,
      libelleCout: 'Reprise des fondations (micropieux)',
      solution: nomSolutions(['c6', 'c8']),
      solutions: ['c6', 'c8'],
      prixSolution: prix(['c6', 'c8'], b),
      corrige: corrigePar(['c6'], travaux, apresTravaux),
      position: [LARGEUR_IMMEUBLE / 2 + 0.2, 2.4, PROFONDEUR / 2 + 0.2],
      couche: 'niveau-0',
    })
    res.push({
      id: 'sol-retrait',
      scenario,
      titre: 'Sol argileux qui se rétracte',
      explication: `En été, l’argile sèche et se rétracte ; en hiver, elle regonfle. Ce va-et-vient fait bouger les fondations. ${
        b.fissuresExistantes ? 'Des fissures sont déjà visibles.' : ''
      }`,
      donnee: `Aléa retrait-gonflement des argiles : ${b.argile}`,
      provenance: p.argile,
      coutSiArrive: k1 ? Math.round(k1.pondere) : null,
      libelleCout: 'Risque pondéré sur 15 ans (fondations)',
      solution: nomSolutions(['c6']),
      solutions: ['c6'],
      prixSolution: prix(['c6'], b),
      corrige: corrigePar(['c6'], travaux, apresTravaux),
      position: [-LARGEUR_IMMEUBLE / 2 - 1.5, 0.05, PROFONDEUR / 2 + 1.5],
      couche: 'sol',
    })
    for (const m of mesures) {
      const e = emplacementFissure(m.emplacement)
      res.push({
        id: `mesure-${m.id}`,
        scenario,
        titre: `Fissure mesurée : ${m.largeurMm.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} mm`,
        explication: `Relevée le ${jjmm(m.date)} (${m.localisation}) avec le scanner de fissures : ${
          m.gravite === 'lezarde' ? 'lézarde, expertise de structure recommandée' : m.gravite === 'fissure' ? 'fissure à faire surveiller par un professionnel' : 'microfissure à surveiller'
        }.`,
        donnee: `Orientation : ${m.orientation}${m.cause ? ` · ${m.cause}` : ''}`,
        provenance: { type: 'reel', source: m.methode === 'ia' ? 'Scanner de fissures (IA)' : 'Scanner de fissures', date: m.date.slice(0, 10) },
        coutSiArrive: k1?.montant ?? null,
        libelleCout: 'Reprise des fondations si la fissure évolue',
        solution: nomSolutions(['c8']),
        solutions: ['c8'],
        prixSolution: prix(['c8'], b),
        corrige: false,
        position: e.position,
        couche: e.couche,
      })
    }
  }

  if (scenario === 'orage') {
    const k3 = montantConsequence(b, lots, 'k3')
    res.push({
      id: 'etancheite',
      scenario,
      titre: 'Étanchéité fatiguée',
      explication: `${b.toit.bitume ? 'Le bitume sombre, chauffé puis refroidi brutalement par l’orage, se fend.' : 'Les relevés d’étanchéité vieillissent.'} La grêle achève le travail : l’eau s’infiltre au dernier étage.`,
      donnee: b.toit.libelle,
      provenance: p.toit,
      coutSiArrive: k3?.montant ?? null,
      libelleCout: 'Réfection d’urgence de l’étanchéité',
      solution: nomSolutions(['c2', 'c1']),
      solutions: ['c2', 'c1'],
      prixSolution: prix(b.toit.sombre ? ['c2'] : ['c1'], b),
      corrige: corrigePar(['c1', 'c2'], travaux, apresTravaux),
      position: [-LARGEUR_LOT, H + HAUTEUR_ACROTERE + 0.5, PROFONDEUR / 2 - 1],
      couche: 'revetement',
    })
    res.push({
      id: 'gouttieres',
      scenario,
      titre: 'Gouttières qui débordent',
      explication: 'Lors des orages, les descentes d’eau débordent et détrempent le pied de l’immeuble : le sol argileux gonfle, puis se rétracte à la sécheresse suivante.',
      donnee: `Sol argileux : aléa ${b.argile}`,
      provenance: p.argile,
      coutSiArrive: montantConsequence(b, lots, 'k1')?.montant ?? null,
      libelleCout: 'Fondations fragilisées à terme',
      solution: nomSolutions(['c6']),
      solutions: ['c6'],
      prixSolution: prix(['c6'], b),
      corrige: corrigePar(['c6'], travaux, apresTravaux),
      position: [-LARGEUR_IMMEUBLE / 2 - 0.3, 1.2, PROFONDEUR / 2 - 0.5],
      couche: 'colonne',
    })
  }
  return res
}

/**
 * Zones de turbulence de la vue éclatée (§ 6.6) : mêmes fiches que les points de faille, plus quelques zones
 * propres à la vue en coupe. `intensite` (0–1) dépend du score de risque du scénario et de l'année,
 * et baisse fortement quand les travaux correctifs sont activés.
 */
export interface ZoneTurbulence extends FicheFaille {
  intensite: number
  /** Rayon de base de la tache, en mètres. */
  rayon: number
  /** Orientation de la surface qui porte la tache. */
  face: 'dessus' | 'sud' | 'nord' | 'est' | 'ouest' | 'dessous'
}

export function zonesTurbulence(
  b: Immeuble,
  lots: Lot[],
  scenario: Scenario,
  annee: Annee,
  travaux: SolutionId[] | undefined,
  apresTravaux: boolean,
  mesures: MesureFissure[] = [],
): ZoneTurbulence[] {
  const H = hauteurImmeuble(b)
  const r = risques(b, annee, apresTravaux ? travaux : undefined)
  const cle = { canicule: 'chaleur', froid: 'froid', secheresse: 'secheresse', orage: 'orage' } as const
  const base = r[cle[scenario]] / 100
  const failles = faillesScenario(b, lots, scenario, annee, travaux, apresTravaux, mesures)
  const intensite = (f: FicheFaille, facteur = 1) => Math.max(0, Math.min(1, base * facteur * (f.corrige ? 0.2 : 1)))
  const zones: ZoneTurbulence[] = failles.map((f) => {
    const face: ZoneTurbulence['face'] =
      f.couche === 'revetement' || f.couche === 'isolant' || f.couche === 'sol' ? 'dessus' : f.couche === 'facade-sud' ? 'sud' : f.couche === 'colonne' ? 'est' : 'sud'
    return { ...f, intensite: intensite(f), rayon: f.couche === 'sol' ? 3.2 : 2.2, face }
  })
  // Zones supplémentaires de la vue en coupe
  if (scenario === 'canicule') {
    const tMax = Math.max(...lots.filter((l) => l.etage === b.niveaux).map((l) => tempCanicule(b, l, annee, apresTravaux ? travaux : undefined)))
    const f = zones.find((z) => z.id === 'toit-brulant')
    if (f) {
      zones.push({
        ...f,
        id: 'dernier-etage',
        titre: `Logements du dernier étage : ${degres(tMax)}`,
        explication: `Juste sous le toit, le ${b.niveaux}e étage est le plus exposé : ${degres(tMax)} en canicule vers ${annee}.`,
        position: [0, H - HAUTEUR_NIVEAU / 2, PROFONDEUR / 2],
        couche: `niveau-${b.niveaux}`,
        face: 'sud',
        rayon: 2.6,
        intensite: Math.max(0, Math.min(1, (tMax - 26) / 12)),
      })
    }
  }
  if (scenario === 'secheresse') {
    const f = zones.find((z) => z.id === 'fissure-escalier')
    if (f) {
      zones.push({ ...f, id: 'angles-fondations', titre: 'Angles des fondations', position: [LARGEUR_IMMEUBLE / 2 - 0.5, -0.9, PROFONDEUR / 2 - 0.5], couche: 'fondations', face: 'sud', rayon: 1.8 })
      zones.push({ ...f, id: 'pied-facade', titre: 'Pied de façade', position: [-LARGEUR_LOT, 0.4, PROFONDEUR / 2], couche: 'niveau-0', face: 'sud', rayon: 2 })
    }
  }
  if (scenario === 'orage') {
    const f = zones.find((z) => z.id === 'gouttieres')
    if (f) zones.push({ ...f, id: 'sous-sol', titre: 'Sous-sol humide', position: [0, -1, 0], couche: 'fondations', face: 'dessus', rayon: 2.4 })
  }
  if (scenario === 'froid' && !b.colonnesCalorifugees) {
    const f = zones.find((z) => z.id === 'colonne-gelee')
    if (f) zones.push({ ...f, id: 'colonne-cave', titre: 'Colonne d’eau en cave', position: [COLONNE_EAU.x, -0.6, COLONNE_EAU.z], couche: 'colonne', face: 'est', rayon: 1.4 })
  }
  return zones
}

/** Libellés courts des conséquences, pour les fiches. */
export const LIBELLES_CONSEQUENCES = Object.fromEntries(CONSEQUENCES.map((c) => [c.id, c.court])) as Record<ConsequenceId, string>

/** Texte « Si ça arrive : X € — La solution : Y € » d'une fiche. */
export function resumeFiche(f: FicheFaille): string {
  const cout = f.coutSiArrive !== null ? `Si ça arrive : ${eur(f.coutSiArrive)}` : ''
  const sol = f.prixSolution !== null ? `La solution : ${eur(f.prixSolution)}` : `La solution : ${f.solution}`
  return [cout, sol].filter(Boolean).join(' — ')
}

// ---------------------------------------------------------------------------
// Barre des années (curseur continu 2025 → 2050) et « Voir l'état de l'immeuble »
// ---------------------------------------------------------------------------

export const ANNEE_MIN = 2025
export const ANNEE_MAX = 2050

/** Encadre une année civile entre deux horizons du moteur (2025, 2030, 2050) ; t ∈ [0, 1] entre les deux. */
export function encadrerAnnee(anneeCivile: number): { avant: Annee; apres: Annee; t: number } {
  const v = Math.min(ANNEE_MAX, Math.max(ANNEE_MIN, anneeCivile))
  if (v <= 2030) return { avant: 2025, apres: 2030, t: (v - 2025) / 5 }
  return { avant: 2030, apres: 2050, t: (v - 2030) / 20 }
}

/** Horizon du moteur le plus proche d'une année civile (textes des fiches, panneau du logement). */
export function anneeProche(anneeCivile: number): Annee {
  return anneeCivile < 2027.5 ? 2025 : anneeCivile < 2040 ? 2030 : 2050
}

function melange(x: number, y: number, t: number): number {
  return x + (y - x) * t
}

function borne01(x: number): number {
  return Math.max(0, Math.min(1, x))
}

/** Valeur et couleur d'un logement pour une année civile (interpolées entre les deux horizons encadrants). */
export function valeurLotAnnee(
  b: Immeuble,
  lot: Lot,
  scenario: Scenario,
  anneeCivile: number,
  travaux: SolutionId[] | undefined,
): ValeurLot {
  const { avant, apres, t } = encadrerAnnee(anneeCivile)
  const va = valeurLot(b, lot, scenario, avant, travaux)
  const vb = valeurLot(b, lot, scenario, apres, travaux)
  const v = melange(va.valeur, vb.valeur, t)
  const texte = scenario === 'canicule' ? degres(v) : scenario === 'froid' ? `${degres(v)} ressentis` : `risque ${Math.round(v)}/100`
  return { valeur: v, etiquette: `${lot.numero} · ${texte}`, couleur: degrade(LEGENDES[scenario].arrets, v) }
}

/**
 * Zones de turbulence pour une année civile : l'intensité de chaque zone est interpolée entre les deux horizons
 * encadrants (les taches grossissent au fil de la barre des années) ; les textes sont ceux de l'horizon le plus proche.
 */
export function zonesTurbulenceAnnee(
  b: Immeuble,
  lots: Lot[],
  scenario: Scenario,
  anneeCivile: number,
  travaux: SolutionId[] | undefined,
  apresTravaux: boolean,
  mesures: MesureFissure[] = [],
): ZoneTurbulence[] {
  const { avant, apres, t } = encadrerAnnee(anneeCivile)
  const za = zonesTurbulence(b, lots, scenario, avant, travaux, apresTravaux, mesures)
  const zb = zonesTurbulence(b, lots, scenario, apres, travaux, apresTravaux, mesures)
  const ia = new Map(za.map((z) => [z.id, z.intensite]))
  const ib = new Map(zb.map((z) => [z.id, z.intensite]))
  const reference = anneeProche(anneeCivile) === apres ? zb : za
  const autre = reference === zb ? za : zb
  const ids = new Set(reference.map((z) => z.id))
  return [...reference, ...autre.filter((z) => !ids.has(z.id))].map((z) => ({
    ...z,
    intensite: borne01(melange(ia.get(z.id) ?? 0, ib.get(z.id) ?? 0, t)),
  }))
}

/**
 * Usure visible de l'immeuble (« Voir l'état de l'immeuble ») : chaque niveau va de 0 (rien de visible) à 1 (très abîmé).
 * Tirée des scores de risque du moteur (§ 5.2) à l'année choisie, de l'âge du bâtiment et des travaux réalisés :
 * une illustration pédagogique, pas un diagnostic de structure.
 */
export interface EtatImmeuble {
  /** Fissures en escalier aux angles de façade et au-dessus des fenêtres (sol argileux × sécheresse). */
  fissuresFacade: number
  /** Sol craquelé autour de l'immeuble (retrait des argiles). */
  fissuresSol: number
  /** Peinture et enduit qui s'écaillent (soleil sur la façade sud, vieillissement). */
  peintureEcaillee: number
  /** Traces d'humidité, salpêtre et mousses en pied de façade et sous les descentes d'eau (pluies, orages). */
  humidite: number
  /** Toit-terrasse abîmé : bitume qui cloque et se craquelle, flaques. */
  toitAbime: number
  /** Colonne d'eau rouillée (givrée par grand froid). */
  colonneAbimee: number
  /** Coulures noires sous l'acrotère et sous les appuis de fenêtres. */
  salissures: number
}

export type IdUsure = keyof EtatImmeuble

export function etatImmeuble(b: Immeuble, anneeCivile: number, travaux: SolutionId[] | undefined, apresTravaux: boolean): EtatImmeuble {
  const tv = apresTravaux ? travaux : undefined
  const fait = (id: SolutionId) => !!tv && tv.includes(id)
  const { avant, apres, t } = encadrerAnnee(anneeCivile)
  const ra = risques(b, avant, tv)
  const rb = risques(b, apres, tv)
  const chaleur = melange(ra.chaleur, rb.chaleur, t) / 100
  const secheresse = melange(ra.secheresse, rb.secheresse, t) / 100
  const orage = melange(ra.orage, rb.orage, t) / 100
  const progression = borne01((anneeCivile - ANNEE_MIN) / (ANNEE_MAX - ANNEE_MIN))
  // Vieillissement : rien de visible avant 15 ans, usure maximale vers 75 ans.
  const vieux = borne01((anneeCivile - b.annee - 15) / 60)
  const e: EtatImmeuble = {
    fissuresFacade: borne01(1.5 * (secheresse - 0.3) + (b.fissuresExistantes ? 0.15 : 0)),
    fissuresSol: borne01(1.6 * (secheresse - 0.35)),
    peintureEcaillee: borne01(0.55 * chaleur + 0.35 * vieux + 0.2 * progression - 0.2),
    humidite: borne01(1.3 * (orage - 0.35) + 0.25 * vieux),
    toitAbime: borne01((b.toit.bitume ? 0.35 : 0.1) + 0.5 * chaleur * (b.toit.bitume ? 1 : 0.4) + 0.3 * progression - 0.25),
    colonneAbimee: b.colonnesCalorifugees ? 0.1 : borne01(0.35 + 0.4 * vieux + 0.25 * progression),
    salissures: borne01(0.15 + 0.4 * vieux + 0.3 * orage + 0.1 * progression - 0.1),
  }
  // Ce que les travaux remettent à neuf (mode « Après travaux »).
  if (fait('c1') || fait('c2')) {
    e.toitAbime = 0.03
    e.salissures *= 0.5
  }
  if (fait('c3')) e.peintureEcaillee *= 0.15
  if (fait('c5')) e.colonneAbimee = 0.03
  if (fait('c6')) e.humidite *= 0.4
  return e
}

/** Libellés des usures, pour le panneau « État de l'immeuble ». */
export const LIBELLES_USURE: Record<IdUsure, string> = {
  fissuresFacade: 'Fissures en escalier dans les angles de façade',
  fissuresSol: 'Sol craquelé autour de l’immeuble',
  peintureEcaillee: 'Peinture et enduit qui s’écaillent',
  humidite: 'Traces d’humidité en pied de façade',
  toitAbime: 'Toit-terrasse : bitume qui cloque et se fissure',
  colonneAbimee: 'Colonne d’eau rouillée',
  salissures: 'Coulures noires sous l’acrotère',
}

/** Usures visibles (niveau ≥ 0,15), de la plus grave à la plus légère, avec un niveau en clair. */
export function constatsEtat(e: EtatImmeuble): Array<{ id: IdUsure; libelle: string; niveau: number; gravite: 'légère' | 'marquée' | 'grave' }> {
  return (Object.keys(LIBELLES_USURE) as IdUsure[])
    .map((id) => ({ id, libelle: LIBELLES_USURE[id], niveau: e[id], gravite: e[id] >= 0.66 ? ('grave' as const) : e[id] >= 0.38 ? ('marquée' as const) : ('légère' as const) }))
    .filter((c) => c.niveau >= 0.15)
    .sort((x, y) => y.niveau - x.niveau)
}
