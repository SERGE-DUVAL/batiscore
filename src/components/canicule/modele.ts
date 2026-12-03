/**
 * Alerte canicule (cahier § 8 ter) : formulations, hypothèses et règles du plan canicule de l'immeuble.
 * Les températures des logements viennent du moteur (tempCanicule) ; ici, on ne fait que les décaler
 * selon l'épisode annoncé et choisir les mots.
 */
import { tempCanicule } from '../../engine'
import { aujourdhuiIso, degres, jourSemaine } from '../../format'
import type { Episode, JourMeteo } from '../../hooks'
import type { Immeuble, Lot, SolutionId } from '../../types'

/** Seuils d'alerte de Paris et de la petite couronne (Météo-France). Ils varient selon le département. */
export const SEUILS_PARIS = { tmin: 21, tmax: 31, jours: 3 } as const

/** Canicule de référence du moteur : 34 °C le jour (les températures de tempCanicule correspondent à cet épisode). */
export const TMAX_REFERENCE = 34

/** Chaque degré dehors au-dessus (ou au-dessous) de la référence ajoute (ou retire) 0,5 °C dans le logement. */
export const DEGRE_INTERIEUR_PAR_DEGRE_EXTERIEUR = 0.5

export const PHRASE_HYPOTHESE =
  'Hypothèse : la température de chaque logement est celle d’une canicule type à 34 °C, plus 0,5 °C par degré de plus annoncé dehors (moins 0,5 °C par degré de moins).'

export const NUMERO_CANICULE_INFO = '0 800 06 66 66'
export const TEL_CANICULE_INFO = 'tel:0800066666'

/** Température : 34 → « 34 °C », 34.5 → « 34,5 °C » (jamais « 34,0 »). */
export function temp(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—'
  const arrondi = Math.round(x * 10) / 10
  return Number.isInteger(arrondi) ? degres(arrondi, 0) : degres(arrondi)
}

/** Écart entre deux dates ISO (AAAA-MM-JJ), en jours. */
export function joursEntre(de: string, a: string): number {
  const d1 = new Date(`${de}T12:00:00`).getTime()
  const d2 = new Date(`${a}T12:00:00`).getTime()
  return Number.isFinite(d1) && Number.isFinite(d2) ? Math.round((d2 - d1) / 86_400_000) : 0
}

/** « à partir d'aujourd'hui (jeudi) », « à partir de demain (vendredi) » ou « à partir de jeudi ». */
export function aPartirDe(debut: string, aujourdhui = aujourdhuiIso()): string {
  const n = joursEntre(aujourdhui, debut)
  const jour = jourSemaine(debut)
  if (n <= 0) return `à partir d’aujourd’hui (${jour})`
  if (n === 1) return `à partir de demain (${jour})`
  return `à partir de ${jour}`
}

/** Phrase d'alerte du cahier : « Canicule prévue à partir de jeudi : 34 °C le jour, 23 °C la nuit ». */
export function phraseAlerte(ep: Episode, aujourdhui = aujourdhuiIso()): string {
  return `Canicule prévue ${aPartirDe(ep.debut, aujourdhui)} : ${temp(ep.tmaxMax)} le jour, ${temp(ep.tminMax)} la nuit`
}

/** Libellé court d'un jour du graphique : « auj. », « dem. » ou « sam. ». */
export function jourCourt(iso: string, aujourdhui = aujourdhuiIso()): string {
  const n = joursEntre(aujourdhui, iso)
  if (n === 0) return 'auj.'
  if (n === 1) return 'dem.'
  const d = new Date(`${iso}T12:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('fr-FR', { weekday: 'short' })
}

/** Le jour fait-il partie de l'épisode ? */
export function dansEpisode(iso: string, ep: Episode | null): boolean {
  return !!ep && iso >= ep.debut && iso <= ep.fin
}

/** Jour le plus chaud des prévisions (pour le message « pas de canicule »). */
export function jourLePlusChaud(jours: JourMeteo[]): JourMeteo | null {
  let max: JourMeteo | null = null
  for (const j of jours) if (j.tmax !== null && (max === null || (max.tmax ?? -99) < j.tmax)) max = j
  return max
}

/** Décalage appliqué aux températures des logements pour un épisode dont le maximum de jour est `tmaxEpisode`. */
export function decalageEpisode(tmaxEpisode: number): number {
  return (tmaxEpisode - TMAX_REFERENCE) * DEGRE_INTERIEUR_PAR_DEGRE_EXTERIEUR
}

/** Température estimée dans un logement pendant l'épisode (climat actuel). */
export function tempLogementEpisode(b: Immeuble, lot: Lot, tmaxEpisode: number, travaux?: SolutionId[]): number {
  return tempCanicule(b, lot, 2025, travaux) + decalageEpisode(tmaxEpisode)
}

/** Classe de chaleur d'un logement (couleurs contrastées AA, texte compris). */
export interface ClasseChaleur {
  min: number
  libelle: string
  fond: string
  texte: string
  /** Couleur pleine (légende, graphiques). */
  couleur: string
}

export const CLASSES_CHALEUR: ClasseChaleur[] = [
  { min: 35, libelle: '35 °C et plus', fond: 'bg-red-700', texte: 'text-white', couleur: '#963126' },
  { min: 33, libelle: '33 à 35 °C', fond: 'bg-red-600', texte: 'text-white', couleur: '#B63C2F' },
  { min: 30, libelle: '30 à 33 °C', fond: 'bg-orange-300', texte: 'text-orange-950', couleur: '#D99CA4' },
  { min: 27, libelle: '27 à 30 °C', fond: 'bg-amber-200', texte: 'text-amber-950', couleur: '#EFDCB0' },
  { min: -99, libelle: 'moins de 27 °C', fond: 'bg-emerald-100', texte: 'text-emerald-900', couleur: '#E2EDE5' },
]

export function classeChaleur(t: number): ClasseChaleur {
  return CLASSES_CHALEUR.find((c) => t >= c.min) ?? CLASSES_CHALEUR[CLASSES_CHALEUR.length - 1]
}

// ---------------------------------------------------------------------------
// Plan canicule de l'immeuble
// ---------------------------------------------------------------------------

/** Personne qui habite le logement : le locataire s'il y en a un, sinon le propriétaire occupant. */
export function habitant(lot: Lot): string {
  return lot.locataire?.nom ?? lot.nom
}

/** « M. et Mme Petit », « Julie et Sam » : plusieurs personnes (accord du verbe). */
export function estPluriel(nom: string): boolean {
  return /\set\s/.test(nom)
}

/** Espace insécable après « M. », « Mme »… : « M. Bernard » ne se coupe pas en fin de ligne. */
export function insecable(nom: string): string {
  return nom.replace(/(^|\s)(M\.|Mme|Mlle|Dr) /g, '$1$2\u00a0')
}

/** Quelqu'un vit-il dans le logement ? (un bailleur sans locataire n'y habite pas) */
function habite(lot: Lot): boolean {
  return lot.statut === 'occupant' || !!lot.locataire
}

export interface Binome {
  fragile: Lot
  /** Deux voisins (au plus) qui prennent des nouvelles chaque jour. */
  aidants: Lot[]
}

/**
 * Binômes d'entraide : pour chaque voisin fragile, les deux voisins les plus proches (même étage d'abord,
 * puis les étages voisins), qui habitent l'immeuble et ne sont pas eux-mêmes fragiles.
 * Un même voisin n'aide qu'une personne quand c'est possible.
 */
export function binomes(lots: Lot[]): Binome[] {
  const fragiles = lots.filter((l) => l.fragile)
  const dejaPris = new Set<string>()
  return fragiles.map((f) => {
    const candidats = lots
      .filter((l) => l.id !== f.id && !l.fragile && habite(l))
      .map((l) => ({ l, d: Math.abs(l.etage - f.etage) * 10 + Math.abs(l.colonne - f.colonne) + (dejaPris.has(l.id) ? 100 : 0) }))
      .sort((a, b) => a.d - b.d)
    const aidants = candidats.slice(0, 2).map((c) => c.l)
    aidants.forEach((a) => dejaPris.add(a.id))
    return { fragile: f, aidants }
  })
}

export interface ActionPlan {
  id: string
  titre: string
  detail: string
}

/** Check-list du plan canicule (gestes simples, cahier § 8 ter). */
export const ACTIONS_PLAN: ActionPlan[] = [
  { id: 'volets', titre: 'Fermer volets et rideaux en journée', detail: 'Dès le matin, surtout côté soleil.' },
  { id: 'aeration', titre: 'Aérer la nuit et tôt le matin', detail: 'Ouvrez en grand quand il fait plus frais dehors que dedans.' },
  { id: 'hydratation', titre: 'Boire de l’eau régulièrement', detail: 'Sans attendre d’avoir soif. Pas d’alcool.' },
  { id: 'piece', titre: 'Repérer la pièce la plus fraîche', detail: 'Y passer les heures chaudes, entre 12 h et 18 h.' },
  { id: 'voisins', titre: 'Appeler les voisins fragiles chaque jour', detail: 'Chaque binôme prend des nouvelles, matin et soir.' },
  { id: 'rafraichir', titre: 'Se rafraîchir le corps', detail: 'Douche tiède, linge humide, ventilateur.' },
  { id: 'registre', titre: 'Signaler les personnes isolées à la mairie', detail: 'Le registre canicule permet à la mairie de les appeler.' },
  { id: 'affiche', titre: 'Afficher le plan dans le hall', detail: 'Avec les binômes et les numéros utiles.' },
]

/** Message prêt à envoyer sur le groupe WhatsApp de l'immeuble. */
export function messagePlan({
  adresse,
  episode,
  aujourdhui = aujourdhuiIso(),
  liste,
}: {
  adresse: string
  episode: Episode | null
  aujourdhui?: string
  liste: Binome[]
}): string {
  const lignes: string[] = []
  lignes.push(episode ? `Alerte canicule – ${adresse}` : `Plan canicule – ${adresse}`)
  lignes.push(episode ? `${phraseAlerte(episode, aujourdhui)}.` : 'Si une canicule est annoncée, voici notre plan.')
  lignes.push('')
  lignes.push('Les bons gestes :')
  lignes.push('- Volets fermés en journée, fenêtres ouvertes la nuit.')
  lignes.push('- Buvez de l’eau régulièrement, sans attendre d’avoir soif.')
  lignes.push('- Passez les heures chaudes dans la pièce la plus fraîche.')
  const avecAide = liste.filter((x) => x.aidants.length > 0)
  if (avecAide.length) {
    lignes.push('')
    lignes.push('Voisins à appeler chaque jour :')
    for (const x of avecAide) {
      lignes.push(`- ${habitant(x.fragile)} (${x.fragile.numero}) : ${x.aidants.map((a) => `${habitant(a)} (${a.numero})`).join(' et ')}.`)
    }
  }
  lignes.push('')
  lignes.push('En cas de malaise : appelez le 15.')
  lignes.push(`Canicule Info Service : ${NUMERO_CANICULE_INFO} (appel gratuit).`)
  return lignes.join('\n')
}

/** Logement le plus parlant pour l'argument « avec les travaux » : le lot choisi s'il est fragile, sinon le voisin fragile le plus haut. */
export function lotArgument(lots: Lot[], idPrefere: string): Lot | null {
  const prefere = lots.find((l) => l.id === idPrefere)
  if (prefere?.fragile) return prefere
  const fragiles = lots.filter((l) => l.fragile).sort((a, b) => b.etage - a.etage)
  return fragiles[0] ?? prefere ?? lots[lots.length - 1] ?? null
}
