/**
 * Scanner de fissures (cahier § 8 bis) : constantes, photos d'exemple et règles de calcul (fonctions pures).
 *
 * - Échelle : une pièce posée à côté de la fissure (1 € = 23,25 mm ; 2 € = 25,75 mm).
 * - Mesure manuelle : largeur = distance entre les bords de la fissure / distance entre les bords de la pièce × diamètre.
 * - Classement : < 0,2 mm microfissure ; 0,2 à 2 mm fissure ; > 2 mm lézarde (même règle que /api/fissure).
 * - Suivi : alerte si une fissure s'élargit de plus de 0,5 mm en 3 mois au même endroit.
 */
import { EMPLACEMENTS_FISSURE } from '../../three/contrat'
import type { Affinage, MesureFissure } from '../../types'

export type Gravite = MesureFissure['gravite']
export type OrientationFissure = MesureFissure['orientation']
export type MethodeMesure = MesureFissure['methode']
export type IdPiece = '1' | '2'

/** Un point sur la photo, en pixels de l'image analysée. */
export interface Point {
  x: number
  y: number
}

export const PIECES: Record<IdPiece, { libelle: string; court: string; diametreMm: number }> = {
  '1': { libelle: 'Pièce de 1 €', court: '1 €', diametreMm: 23.25 },
  '2': { libelle: 'Pièce de 2 €', court: '2 €', diametreMm: 25.75 },
}

export const SEUIL_MICROFISSURE_MM = 0.2
export const SEUIL_LEZARDE_MM = 2
/** Alerte d'évolution : plus de 0,5 mm d'élargissement… */
export const SEUIL_EVOLUTION_MM = 0.5
/** … en 3 mois au plus. */
export const FENETRE_EVOLUTION_JOURS = 92

/** Classement du cahier : < 0,2 mm microfissure ; de 0,2 à 2 mm fissure ; > 2 mm lézarde. */
export function graviteDe(largeurMm: number): Gravite {
  return largeurMm < SEUIL_MICROFISSURE_MM ? 'microfissure' : largeurMm <= SEUIL_LEZARDE_MM ? 'fissure' : 'lezarde'
}

export const GRAVITES: Record<
  Gravite,
  { libelle: string; conseil: string; detail: string; couleur: string; clair: string; texte: string; anneau: string }
> = {
  microfissure: {
    libelle: 'Microfissure',
    conseil: 'À surveiller',
    detail: 'Moins de 0,2 mm : le plus souvent superficielle (enduit, peinture). Reprenez une photo dans quelques semaines pour voir si elle bouge.',
    couleur: '#4A7259',
    clair: 'bg-emerald-50',
    texte: 'text-emerald-800',
    anneau: 'ring-emerald-200',
  },
  fissure: {
    libelle: 'Fissure',
    conseil: 'À faire surveiller par un professionnel',
    detail: 'De 0,2 à 2 mm : elle peut traduire un mouvement du bâtiment. Signalez-la au syndic et faites-la suivre par un professionnel.',
    couleur: '#B07F22',
    clair: 'bg-amber-50',
    texte: 'text-amber-900',
    anneau: 'ring-amber-200',
  },
  lezarde: {
    libelle: 'Lézarde',
    conseil: 'Expertise de structure recommandée',
    detail: 'Plus de 2 mm : faites venir rapidement un expert en structure (bureau d’études). Prévenez le syndic et votre assureur.',
    couleur: '#B63C2F',
    clair: 'bg-red-50',
    texte: 'text-red-800',
    anneau: 'ring-red-200',
  },
}

export const ORIENTATIONS: Record<OrientationFissure, { libelle: string; piste: string }> = {
  verticale: {
    libelle: 'Verticale',
    piste: 'Souvent un retrait de l’enduit ou un léger mouvement du mur.',
  },
  horizontale: {
    libelle: 'Horizontale',
    piste: 'Peut venir d’une poussée sur le mur ou d’un plancher qui fléchit : à faire vérifier.',
  },
  escalier: {
    libelle: 'En escalier',
    piste: 'Elle suit les joints dans un angle : signe typique d’un sol argileux qui gonfle et se rétracte (sécheresse).',
  },
  oblique: {
    libelle: 'Oblique',
    piste: 'Souvent liée à un tassement du sol sous une partie de l’immeuble.',
  },
}

export const LIBELLES_METHODE: Record<MethodeMesure, string> = {
  ia: 'Analyse IA',
  manuelle: 'Mesure manuelle',
  exemple: 'Photo d’exemple',
}

// ---------------------------------------------------------------------------
// Photos d'exemple (public/exemples/, générées avec Pillow : voir le README)
// ---------------------------------------------------------------------------

export interface ExempleFissure {
  id: 'microfissure' | 'escalier'
  titre: string
  description: string
  /** Fichier dans public/exemples/. */
  fichier: string
  piece: IdPiece
  /** Largeur « vraie » de la fissure sur la photo (sert à vérifier la mesure). */
  largeurVraieMm: number
  /** Dimensions de la photo, en pixels. */
  largeurImage: number
  hauteurImage: number
  /** Bords gauche et droit de la pièce (diamètre horizontal), en pixels de la photo. */
  bordsPiece: [Point, Point]
  /** Bords de la fissure à l'endroit le plus large, en pixels de la photo. */
  bordsFissure: [Point, Point]
  orientation: OrientationFissure
  forme: string
  /** Emplacement proposé dans l'immeuble (EMPLACEMENTS_FISSURE). */
  emplacement: string
}

/**
 * Géométrie relevée au moment de la génération des photos (script Pillow) :
 * - microfissure.jpg : 1 € centré en (381,5 ; 491,5), rayon 139,5 px (12 px/mm) ; fissure de 1,8 px (0,15 mm)
 *   au point (692,2 ; 470,9), quasi verticale ;
 * - fissure-escalier.jpg : 2 € centré en (724 ; 314), rayon 30,9 px (2,4 px/mm) ; fissure de 6,24 px (2,6 mm)
 *   dans le joint vertical centré en x = 658, à y = 308.
 */
export const EXEMPLES: ExempleFissure[] = [
  {
    id: 'microfissure',
    titre: 'Microfissure sur un enduit',
    description: 'Fissure très fine dans la peinture d’un mur, pièce de 1 € à côté.',
    fichier: 'exemples/microfissure.jpg',
    piece: '1',
    largeurVraieMm: 0.15,
    largeurImage: 1200,
    hauteurImage: 900,
    bordsPiece: [
      { x: 242, y: 491.5 },
      { x: 521, y: 491.5 },
    ],
    bordsFissure: [
      { x: 691.3, y: 470.8 },
      { x: 693.1, y: 470.9 },
    ],
    orientation: 'verticale',
    forme: 'Fine et sinueuse, dans l’enduit',
    emplacement: 'facade-sud-1',
  },
  {
    id: 'escalier',
    titre: 'Fissure en escalier dans un angle',
    description: 'Angle de façade en briques : la fissure suit les joints. Pièce de 2 €.',
    fichier: 'exemples/fissure-escalier.jpg',
    piece: '2',
    largeurVraieMm: 2.6,
    largeurImage: 1200,
    hauteurImage: 900,
    bordsPiece: [
      { x: 693.1, y: 314 },
      { x: 754.9, y: 314 },
    ],
    bordsFissure: [
      { x: 654.88, y: 308 },
      { x: 661.12, y: 308 },
    ],
    orientation: 'escalier',
    forme: 'En escalier dans un angle, suit les joints',
    emplacement: 'angle-se-rdc',
  },
]

/** URL d'un fichier de public/ (la base de Vite est « ./ »). */
export function urlPublique(fichier: string): string {
  return `${import.meta.env.BASE_URL}${fichier}`
}

// ---------------------------------------------------------------------------
// Mesure manuelle (règle de trois)
// ---------------------------------------------------------------------------

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

export interface CalculManuel {
  largeurMm: number
  /** Taille d'un pixel de la photo, en mm (précision de la mesure). */
  mmParPixel: number
  distancePiece: number
  distanceFissure: number
}

/** Largeur de la fissure à partir des 4 points (2 bords de la pièce, puis 2 bords de la fissure). */
export function calculManuel(points: Point[], diametreMm: number): CalculManuel | null {
  if (points.length < 4) return null
  const dPiece = distance(points[0], points[1])
  const dFissure = distance(points[2], points[3])
  if (!(dPiece > 4) || !Number.isFinite(dFissure)) return null
  const mmParPixel = diametreMm / dPiece
  return { largeurMm: dFissure * mmParPixel, mmParPixel, distancePiece: dPiece, distanceFissure: dFissure }
}

/** Arrondi d'affichage et d'enregistrement : au centième de millimètre. */
export function arrondiMm(x: number): number {
  return Math.round(x * 100) / 100
}

/** « 2,6 mm », « 0,15 mm ». */
export function mm(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—'
  return `${x.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} mm`
}

/** « +0,7 mm » / « −0,1 mm ». */
export function ecartMm(x: number): string {
  const s = Math.abs(x).toLocaleString('fr-FR', { maximumFractionDigits: 2 })
  return `${x > 0 ? '+' : x < 0 ? '−' : '±'}${s} mm`
}

// ---------------------------------------------------------------------------
// Dates (format local AAAA-MM-JJTHH:MM:SS, trié comme du texte)
// ---------------------------------------------------------------------------

function deuxChiffres(n: number): string {
  return String(n).padStart(2, '0')
}

export function dateLocaleIso(d = new Date()): string {
  return `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}T${deuxChiffres(d.getHours())}:${deuxChiffres(
    d.getMinutes(),
  )}:${deuxChiffres(d.getSeconds())}`
}

function lireDate(iso: string): Date {
  const d = new Date(iso.length <= 10 ? `${iso}T12:00:00` : iso)
  return Number.isNaN(d.getTime()) ? new Date() : d
}

/** Ajoute des mois calendaires (le 3 décembre + 3 mois → le 3 mars). */
export function ajouterMois(iso: string, mois: number): string {
  const d = lireDate(iso)
  const jour = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + mois)
  const dernier = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(jour, dernier))
  return dateLocaleIso(d)
}

export function ecartJours(de: string, a: string): number {
  return (lireDate(a).getTime() - lireDate(de).getTime()) / 86_400_000
}

/** « 3 mois », « 12 jours », « le même jour ». */
export function dureeLisible(jours: number): string {
  if (jours < 1) return 'le même jour'
  if (jours < 45) return `${Math.round(jours)} jour${Math.round(jours) > 1 ? 's' : ''}`
  return `${Math.round(jours / 30.44)} mois`
}

export function nouvelIdMesure(): string {
  return `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

// ---------------------------------------------------------------------------
// Suivi dans le temps
// ---------------------------------------------------------------------------

export function libelleEmplacement(id: string, repli?: string): string {
  return EMPLACEMENTS_FISSURE.find((e) => e.id === id)?.libelle ?? repli ?? id
}

/** Les mesures valides (le stockage local peut contenir des données anciennes ou abîmées). */
export function mesuresValides(mesures: unknown): MesureFissure[] {
  if (!Array.isArray(mesures)) return []
  return mesures.filter(
    (m): m is MesureFissure =>
      !!m && typeof m === 'object' && typeof (m as MesureFissure).id === 'string' && Number.isFinite((m as MesureFissure).largeurMm) && typeof (m as MesureFissure).date === 'string',
  )
}

export interface AlerteEvolution {
  /** Élargissement en mm. */
  deltaMm: number
  jours: number
  de: MesureFissure
  a: MesureFissure
}

export interface GroupeFissure {
  emplacement: string
  libelle: string
  /** Mesures de cet emplacement, de la plus ancienne à la plus récente. */
  mesures: MesureFissure[]
  derniere: MesureFissure
  /** Alerte la plus récente (élargissement de plus de 0,5 mm en 3 mois), ou null. */
  alerte: AlerteEvolution | null
}

/** Alerte la plus récente d'une série triée : pour chaque mesure, on la compare aux mesures des 3 mois précédents. */
export function alerteEvolution(serie: MesureFissure[]): AlerteEvolution | null {
  for (let i = serie.length - 1; i > 0; i--) {
    let meilleure: AlerteEvolution | null = null
    for (let j = i - 1; j >= 0; j--) {
      const jours = ecartJours(serie[j].date, serie[i].date)
      // (demi-journée de tolérance : changement d'heure)
      if (jours > FENETRE_EVOLUTION_JOURS + 0.5) break
      const delta = serie[i].largeurMm - serie[j].largeurMm
      if (delta > SEUIL_EVOLUTION_MM + 1e-9 && (!meilleure || delta > meilleure.deltaMm)) {
        meilleure = { deltaMm: delta, jours: Math.max(0, jours), de: serie[j], a: serie[i] }
      }
    }
    if (meilleure) return meilleure
  }
  return null
}

/** Mesures regroupées par emplacement, l'emplacement mesuré le plus récemment en premier. */
export function groupesParEmplacement(mesures: MesureFissure[]): GroupeFissure[] {
  const parEmplacement = new Map<string, MesureFissure[]>()
  for (const m of mesuresValides(mesures)) {
    const cle = m.emplacement || m.localisation || 'inconnu'
    const liste = parEmplacement.get(cle) ?? []
    liste.push(m)
    parEmplacement.set(cle, liste)
  }
  const groupes: GroupeFissure[] = []
  for (const [emplacement, liste] of parEmplacement) {
    const serie = [...liste].sort((x, y) => x.date.localeCompare(y.date))
    const derniere = serie[serie.length - 1]
    groupes.push({
      emplacement,
      libelle: libelleEmplacement(emplacement, derniere.localisation),
      mesures: serie,
      derniere,
      alerte: alerteEvolution(serie),
    })
  }
  return groupes.sort((x, y) => y.derniere.date.localeCompare(x.derniere.date))
}

/**
 * Précisions transmises au diagnostic (« Affiner mon score ») : fissure visible, largeur maximale actuelle
 * (dernière mesure de chaque emplacement) et fissure évolutive. Sans mesure, on retire largeur et évolution.
 */
export function affinageDepuisMesures(mesures: MesureFissure[]): Partial<Affinage> {
  const groupes = groupesParEmplacement(mesures)
  if (groupes.length === 0) return { fissureMaxMm: undefined, fissureEvolutive: undefined }
  const max = Math.max(...groupes.map((g) => g.derniere.largeurMm))
  return {
    fissureVisible: true,
    fissureMaxMm: arrondiMm(max),
    fissureEvolutive: groupes.some((g) => g.alerte !== null) ? true : undefined,
  }
}
