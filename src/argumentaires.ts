/**
 * Argumentaires de CasaScore (cahier § 7 point 6, § 8 et § 4 bis).
 *
 * - Messages pour convaincre chaque copropriétaire, selon son profil : retraité → santé ; famille → enfants,
 *   valeur, facture ; bailleur → loi Climat et loyer menacé ; rez-de-chaussée → fissures et fondations, sa part
 *   des 160 000 € ; investisseur → valeur et vacance locative ; jeune actif / couple → confort, valeur, mensualité.
 *   3 tons (chaleureux, factuel, direct) × 3 formats (WhatsApp, e-mail avec « Objet : », mot dans la boîte aux
 *   lettres signé par Maya).
 * - Espace locataires « Le Pacte des locataires » : accroche, 5 arguments, message au propriétaire, affiche du hall.
 *
 * Fonctions PURES (aucun accès au réseau, au stockage ni à l'horloge).
 * Règle d'or (§ 4 bis) : aucun chiffre n'est inventé ici. Chaque nombre vient du moteur de calcul (ficheLot,
 * partInaction, consequences, repartition, syntheseImmeuble…) ou des données de l'immeuble. Les seules constantes
 * sont des faits publics cités par le cahier : calendrier de la loi Climat, seuil de 28 °C la nuit,
 * prix d'un climatiseur mobile.
 */
import { LOT_MAYA } from './data'
import {
  acheteraitClimatiseur,
  consequences,
  estDernierEtage,
  ficheLot,
  HYPOTHESES,
  repartition,
  simulerVote,
  syntheseImmeuble,
  travauxCollectifs,
  type FicheLot,
} from './engine'
import { degres, ecartDegres, eur, nombre, pct, pluriel } from './format'
import type {
  Dpe,
  FormatMessage,
  Immeuble,
  Lot,
  ModeRepartition,
  ParamsFinancement,
  Profil,
  ResultatVote,
  Ton,
  Travaux,
  VoteLot,
} from './types'

// ---------------------------------------------------------------------------
// Faits publics cités par le cahier des charges
// ---------------------------------------------------------------------------

/** Loi Climat et Résilience (2021) : année à partir de laquelle un logement ne peut plus être loué, selon son DPE. */
export const INTERDICTION_LOCATION: Partial<Record<Dpe, number>> = { G: 2025, F: 2028, E: 2034 }

/** Au-delà de 28 °C la nuit, le corps ne récupère plus (cahier § 8). */
export const SEUIL_NUIT_RECUPERATION = 28

/** Prix d'un climatiseur mobile, que le locataire n'aura plus besoin d'acheter (cahier § 8). */
export const PRIX_CLIMATISEUR_MOBILE = 400

// ---------------------------------------------------------------------------
// Contexte et chiffres d'un lot
// ---------------------------------------------------------------------------

export interface ContexteArgumentaire {
  /** Immeuble effectif (valeurs de démo + vraies données + affinage). */
  b: Immeuble
  lots: Lot[]
  /** Plan de travaux retenu. */
  travaux: Travaux
  /** Mode de répartition des coûts (part du lot). */
  mode?: ModeRepartition
  /** Financement par l'assureur (mensualité). */
  financement?: ParamsFinancement
  /** Lot de la porteuse du projet (Maya), qui signe les messages. Par défaut : le lot « porteuse », sinon le 3-A. */
  lotExpediteur?: string
}

/** Tous les chiffres d'un lot utilisés dans les messages : ils viennent tous du moteur. */
export interface ChiffresLot {
  fiche: FicheLot
  /** Température en canicule, climat actuel (2025), sans travaux et avec le plan. */
  tempAvant: number
  tempApres: number
  /** Température en canicule en 2050, sans travaux et avec le plan. */
  temp2050: number
  temp2050Apres: number
  /** °C gagnés en canicule (climat actuel). */
  gain: number
  /** Heures de surchauffe par été sans travaux, et heures évitées grâce au plan (climat actuel). */
  heuresAvant: number
  heuresEvitees: number
  /** Température ressentie par grand froid, sans travaux et avec le plan. */
  froidAvant: number
  froidApres: number
  /** Économie de chauffage, en € par an. */
  economieChauffage: number
  valeur: number
  gainValeur: number
  /** Part du coût de ne rien faire (risques pondérés × tantièmes / 1000). */
  partInaction: number
  /** Part du lot dans le montant net des travaux collectifs. */
  part: number
  comptant: number
  mensualite: number
  dureeAns: number
  partAvancee: number
  /** Loyer annuel du logement loué (null s'il n'est pas loué). */
  loyerAnnuel: number | null
  /** Reprise des fondations (k1) : montant si ça arrive, part du lot selon ses tantièmes, prix de la prévention. */
  fondations: { montant: number; partLot: number; prevention: number | null } | null
  dernierEtage: boolean
  /** Le logement finirait par s'équiper d'un climatiseur (plus de 30 °C en canicule en 2030, sans travaux). */
  climatiseur: boolean
  /** Au moins un travail collectif est retenu dans le plan. */
  avecTravaux: boolean
  /** Le plan couvre le risque « loyers perdus » de la loi Climat (isolation du toit retenue). */
  loiClimatCouverte: boolean
}

export function chiffresLot(ctx: ContexteArgumentaire, lot: Lot): ChiffresLot {
  const { b, lots, travaux } = ctx
  const params = ctx.financement ?? HYPOTHESES.financementDefaut
  const f = ficheLot(b, lots, lot, travaux, 2025, ctx.mode ?? 'classique', params)
  const cons = consequences(b, lots, travaux)
  const k1 = cons.find((c) => c.id === 'k1')
  let fondations: ChiffresLot['fondations'] = null
  if (k1 && k1.applicable && k1.montant > 0) {
    // « Sa part des 160 000 € » : répartition du montant selon les tantièmes (mode classique du moteur).
    const partLot = repartition(b, lots, undefined, 'classique', k1.montant).find((r) => r.lotId === lot.id)?.montant ?? 0
    fondations = { montant: k1.montant, partLot, prevention: k1.coutSolution }
  }
  return {
    fiche: f,
    tempAvant: f.tempSans[2025],
    tempApres: f.tempAvec[2025],
    temp2050: f.tempSans[2050],
    temp2050Apres: f.tempAvec[2050],
    gain: f.gain,
    heuresAvant: f.heuresSans,
    heuresEvitees: Math.max(0, f.heuresSans - f.heuresAvec),
    froidAvant: f.froidSans,
    froidApres: f.froidAvec,
    economieChauffage: f.chauffage.economie,
    valeur: f.valeur,
    gainValeur: f.gainValeur,
    partInaction: f.partInaction,
    part: f.part,
    comptant: f.financement.comptant,
    mensualite: f.financement.mensualite,
    dureeAns: params.dureeAns,
    partAvancee: params.partAvancee,
    loyerAnnuel: lot.locataire ? lot.locataire.loyer * 12 : null,
    fondations,
    dernierEtage: estDernierEtage(b, lot),
    climatiseur: acheteraitClimatiseur(b, lot),
    avecTravaux: travauxCollectifs(travaux).length > 0,
    loiClimatCouverte: cons.some((k) => k.id === 'k6' && k.couverte),
  }
}

// ---------------------------------------------------------------------------
// Vote probable en AG (§ 5.5) : sans puis avec l'argumentaire
// ---------------------------------------------------------------------------

export interface VotesProbables {
  sans: ResultatVote
  avec: ResultatVote
}

export function votesProbables(ctx: ContexteArgumentaire): VotesProbables {
  const o = { mode: ctx.mode ?? 'classique', financement: ctx.financement ?? HYPOTHESES.financementDefaut }
  return {
    sans: simulerVote(ctx.b, ctx.lots, ctx.travaux, { ...o, avecArgumentaire: false }),
    avec: simulerVote(ctx.b, ctx.lots, ctx.travaux, { ...o, avecArgumentaire: true }),
  }
}

export type StatutVote = 'pour' | 'hesitant' | 'contre'

/** Pour (rapport bénéfice / effort ≥ 1,5), hésitant (blocage moyen) ou contre (blocage élevé). */
export function statutVote(v: VoteLot | undefined): StatutVote {
  if (!v) return 'contre'
  return v.pour ? 'pour' : v.blocage === 'moyen' ? 'hesitant' : 'contre'
}

export const LIBELLES_VOTE: Record<StatutVote, string> = { pour: 'Pour', hesitant: 'Hésitant', contre: 'Contre' }

// ---------------------------------------------------------------------------
// Profils et angles d'argumentation
// ---------------------------------------------------------------------------

export type Angle = 'sante' | 'famille' | 'bailleur' | 'rdc' | 'investisseur' | 'confort'

export const ANGLES: Record<Angle, { libelle: string; resume: string }> = {
  sante: { libelle: 'Santé', resume: 'La chaleur et la santé' },
  famille: { libelle: 'Enfants, valeur, facture', resume: 'Le sommeil des enfants, la valeur et la facture' },
  bailleur: { libelle: 'Loi Climat, loyer', resume: 'La loi Climat et le loyer menacé' },
  rdc: { libelle: 'Fissures, fondations', resume: 'Les fissures et les fondations' },
  investisseur: { libelle: 'Valeur, vacance locative', resume: 'La valeur du bien et la vacance locative' },
  confort: { libelle: 'Confort, valeur, mensualité', resume: 'Le confort, la valeur et la mensualité' },
}

/** Angle du message selon le profil du lot (cahier § 7, point 6). */
export function angleLot(b: Immeuble, lot: Lot): Angle {
  void b
  if (lot.etage === 0) return 'rdc'
  if (lot.statut === 'bailleur') return lot.profil === 'investisseur' ? 'investisseur' : 'bailleur'
  if (lot.profil === 'retraite') return 'sante'
  if (lot.profil === 'famille') return 'famille'
  return 'confort'
}

function feminin(nom: string): boolean {
  return /^(Mme|Mlle)\b/.test(nom.trim())
}

function plurielNom(nom: string): boolean {
  return /\bet\b/.test(nom) || /^famille\b/i.test(nom.trim())
}

/** Libellé du profil, accordé au nom : « Retraitée » pour Mme Moreau, « Retraités » pour M. et Mme Dubois. */
export function libelleProfil(lot: Pick<Lot, 'profil' | 'nom'>): string {
  const f = feminin(lot.nom)
  const p = /\bet\b/.test(lot.nom)
  const base: Record<Profil, string> = {
    retraite: p ? 'Retraités' : f ? 'Retraitée' : 'Retraité',
    famille: 'Famille',
    bailleur: 'Bailleur',
    jeune_actif: f ? 'Jeune active' : 'Jeune actif',
    investisseur: 'Investisseur',
    couple: 'Couple',
  }
  return base[lot.profil]
}

/** « rez-de-chaussée », « 1er étage », « 6e étage ». */
export function libelleEtage(etage: number): string {
  return etage === 0 ? 'rez-de-chaussée' : etage === 1 ? '1er étage' : `${etage}e étage`
}

/** « Occupant » ou « Loué à Karim ». */
export function libelleStatut(lot: Pick<Lot, 'statut' | 'locataire'>): string {
  if (lot.statut === 'occupant') return 'Occupant'
  return lot.locataire ? `Loué à ${lot.locataire.nom}` : 'Bailleur'
}

/** « Bonjour M. Bernard », « Bonjour à la famille Roche », « Bonjour à la SCI Horizon ». */
export function bonjour(nom: string): string {
  const n = nom.trim()
  if (/^famille\s+/i.test(n)) return `Bonjour à la famille ${n.replace(/^famille\s+/i, '')}`
  if (/^SCI\s+/i.test(n)) return `Bonjour à la ${n}`
  return `Bonjour ${n}`
}

/** Qui signe les messages : Maya, la porteuse du projet. */
export function expediteur(ctx: Pick<ContexteArgumentaire, 'lots' | 'lotExpediteur'>): { prenom: string; signature: string; numero: string; lotId: string } {
  const lot =
    (ctx.lotExpediteur ? ctx.lots.find((l) => l.id === ctx.lotExpediteur) : undefined) ??
    ctx.lots.find((l) => l.porteuse) ??
    ctx.lots.find((l) => l.id === LOT_MAYA)
  return {
    prenom: 'Maya',
    signature: lot?.porteuse ? lot.nom : 'Maya',
    numero: lot?.numero ?? '3-A',
    lotId: lot?.id ?? LOT_MAYA,
  }
}

/** Phrase sur la loi Climat selon la classe DPE (null si le logement n'est pas concerné). */
function phraseLoiClimat(dpe: Dpe): { chaleureux: string; factuel: string; direct: string; annee: number | null } | null {
  const an = INTERDICTION_LOCATION[dpe]
  if (dpe === 'G') {
    return {
      chaleureux: 'Classé G au DPE, un logement ne peut déjà plus être mis en location depuis 2025 (loi Climat).',
      factuel: 'loi Climat : un logement classé G ne peut plus être mis en location depuis 2025',
      direct: 'Loi Climat : classé G, plus de location possible depuis 2025',
      annee: 2025,
    }
  }
  if (an) {
    return {
      chaleureux: `Classé ${dpe} au DPE, votre logement ne pourra plus être loué à partir de ${an} sans travaux : c’est la loi Climat.`,
      factuel: `loi Climat : un logement classé ${dpe} ne pourra plus être loué à partir de ${an}`,
      direct: `Loi Climat : classé ${dpe}, plus de location possible en ${an}`,
      annee: an,
    }
  }
  if (dpe === 'D') {
    const e = INTERDICTION_LOCATION.E ?? 2034
    return {
      chaleureux: `Classé D au DPE, votre logement ne pourrait plus être loué à partir de ${e} s’il glissait en E (loi Climat).`,
      factuel: `loi Climat : classé D aujourd’hui, le logement ne pourrait plus être loué en ${e} s’il passait en E`,
      direct: `Loi Climat : s’il passe de D à E, plus de location possible en ${e}`,
      annee: e,
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Messages aux copropriétaires
// ---------------------------------------------------------------------------

interface Fait {
  groupe: 'situation' | 'argent'
  chaleureux: string
  factuel: string
  direct: string
}

export interface MessageGenere {
  /** Texte complet, prêt à copier (avec la ligne « Objet : » pour un e-mail). */
  texte: string
  /** Objet de l'e-mail (aussi fourni pour les autres formats). */
  objet: string
  angle: Angle
  chiffres: ChiffresLot
  /** Destinataire, pour la réécriture par l'IA : « M. Bernard, retraité, logement 6-A ». */
  pour: string
}

const d = (x: number) => degres(x)
const e = (x: number) => eur(x)

function duree(ans: number): string {
  return pluriel(ans, 'an')
}

/** Autres logements du même propriétaire (ex. M. Ferreira : 1-B, 4-B et 6-B). */
function autresLotsDuProprietaire(lots: Lot[], lot: Lot): Lot[] {
  if (lot.statut !== 'bailleur') return []
  return lots.filter((l) => l.id !== lot.id && l.nom === lot.nom && l.statut === 'bailleur')
}

function listeNumeros(ls: Lot[]): string {
  const n = ls.map((l) => `le ${l.numero}`)
  return n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} et ${n[n.length - 1]}`
}

/** Les faits d'un message, dans l'ordre de l'argumentation, selon l'angle du lot. */
function faitsDuLot(ctx: ContexteArgumentaire, lot: Lot, c: ChiffresLot, angle: Angle): { accroche: string; faits: Fait[] } {
  const b = ctx.b
  const H = HYPOTHESES.horizonAns
  const loc = lot.locataire
  const note = lot.note ?? ''
  const avecGain = c.avecTravaux && c.gain >= 0.05

  // --- Faits communs (les 4 chiffres obligatoires : °C avant/après, mensualité, gain de valeur, part de l'inaction) ---
  const temp = (sujet: 'vous' | 'locataire'): Fait => {
    const apres = avecGain ? ` Avec les travaux, ce serait ${d(c.tempApres)}.` : ''
    return {
      groupe: 'situation',
      chaleureux:
        sujet === 'locataire' && loc
          ? `Pendant une canicule, il fait ${d(c.tempAvant)} chez ${loc.nom}, et ce sera ${d(c.temp2050)} en 2050.${apres}`
          : c.dernierEtage && angle === 'sante'
            ? `Juste sous le toit, votre logement monte à ${d(c.tempAvant)} pendant une canicule, et ce sera ${d(c.temp2050)} en 2050.${apres}`
            : `Pendant une canicule, votre logement monte à ${d(c.tempAvant)}, et ce sera ${d(c.temp2050)} en 2050.${apres}`,
      factuel: `${sujet === 'locataire' && loc ? `logement loué à ${loc.nom}, en canicule` : 'en canicule'} : ${d(c.tempAvant)} aujourd’hui, ${d(c.temp2050)} en 2050 sans travaux${avecGain ? `, ${d(c.tempApres)} après travaux` : ''}`,
      direct: avecGain
        ? `${sujet === 'locataire' && loc ? `Chez ${loc.nom}` : 'Chez vous'} en canicule : ${d(c.tempAvant)} → ${d(c.tempApres)} (${d(c.temp2050)} en 2050 sans rien faire)`
        : `${sujet === 'locataire' && loc ? `Chez ${loc.nom}` : 'Chez vous'} en canicule : ${d(c.tempAvant)} (${d(c.temp2050)} en 2050)`,
    }
  }
  const mensuel = c.mensualite >= 0.5
  const part: Fait | null =
    c.part > 0
      ? {
          groupe: 'argent',
          chaleureux: mensuel
            ? `Pour vous, cela représenterait environ ${e(c.comptant)} au départ, puis ${e(c.mensualite)} par mois pendant ${duree(c.dureeAns)}, grâce à l’avance de l’assureur.`
            : `Pour vous, cela représenterait environ ${e(c.part)}.`,
          factuel: mensuel
            ? `votre part : environ ${e(c.comptant)} au départ, puis ${e(c.mensualite)} par mois pendant ${duree(c.dureeAns)} (${pct(c.partAvancee)} avancés par l’assureur)`
            : `votre part : environ ${e(c.part)}`,
          direct: mensuel ? `Votre part : ${e(c.comptant)} au départ, puis ${e(c.mensualite)}/mois sur ${duree(c.dureeAns)}` : `Votre part : ${e(c.part)}`,
        }
      : null
  const valeur: Fait | null =
    c.gainValeur > 0
      ? {
          groupe: 'argent',
          chaleureux: /revendre/i.test(note)
            ? `Si vous revendez un jour, l’appartement vaudrait environ ${e(c.gainValeur)} de plus.`
            : `Votre appartement prendrait aussi environ ${e(c.gainValeur)} de valeur.`,
          factuel: `gain de valeur estimé : ${e(c.gainValeur)}`,
          direct: `Valeur de votre appartement : +${e(c.gainValeur)}`,
        }
      : null
  const inaction: Fait = {
    groupe: 'argent',
    chaleureux: `Et ne rien faire coûterait plus cher : votre part des risques sur ${H} ans est d’environ ${e(c.partInaction)}.`,
    factuel: `votre part du coût de l’inaction sur ${H} ans : environ ${e(c.partInaction)}`,
    direct: `Ne rien faire : ${e(c.partInaction)} de risques pour vous sur ${H} ans`,
  }

  // --- Faits propres à certains angles ---
  const froid: Fait | null =
    c.froidApres - c.froidAvant >= 1
      ? {
          groupe: 'situation',
          chaleureux: `Et l’hiver, par grand froid, il fait ${d(c.froidAvant)} ressentis chez vous ; ce serait ${d(c.froidApres)} après travaux.`,
          factuel: `par grand froid : ${d(c.froidAvant)} ressentis, ${d(c.froidApres)} après travaux`,
          direct: `Grand froid : ${d(c.froidAvant)} → ${d(c.froidApres)} ressentis`,
        }
      : null
  const sante: Fait = {
    groupe: 'situation',
    chaleureux: `À ces températures, on dort mal : au-delà de ${SEUIL_NUIT_RECUPERATION} °C la nuit, le corps ne récupère plus.`,
    factuel: `santé : au-delà de ${SEUIL_NUIT_RECUPERATION} °C la nuit, l’organisme ne récupère plus`,
    direct: `Au-delà de ${SEUIL_NUIT_RECUPERATION} °C la nuit, on ne récupère plus`,
  }
  const facture: Fait | null =
    c.economieChauffage >= 1
      ? {
          groupe: 'argent',
          chaleureux: `Côté facture, ce serait environ ${e(c.economieChauffage)} de chauffage en moins chaque année.`,
          factuel: `économie de chauffage : environ ${e(c.economieChauffage)} par an`,
          direct: `Chauffage : −${e(c.economieChauffage)} par an`,
        }
      : null
  const loiTxt = phraseLoiClimat(b.dpe)
  const loi: Fait | null = loiTxt ? { groupe: 'situation', chaleureux: loiTxt.chaleureux, factuel: loiTxt.factuel, direct: loiTxt.direct } : null
  const loyer: Fait | null =
    loc && c.loyerAnnuel
      ? {
          groupe: 'argent',
          chaleureux: `Avec un loyer de ${e(loc.loyer)} par mois, ce sont ${e(c.loyerAnnuel)} par an qui sont en jeu.`,
          factuel: `loyer à protéger : ${e(loc.loyer)} par mois, soit ${e(c.loyerAnnuel)} par an`,
          direct: `Loyer en jeu : ${e(c.loyerAnnuel)} par an`,
        }
      : null
  const autres = autresLotsDuProprietaire(ctx.lots, lot)
  const unSeul = autres.length === 1
  const memeProprietaire: Fait | null = autres.length
    ? {
        groupe: 'situation',
        chaleureux: unSeul
          ? `Votre autre logement (${listeNumeros(autres)}) est dans la même situation : les mêmes travaux le protègent.`
          : `Vos autres logements (${listeNumeros(autres)}) sont dans la même situation : les mêmes travaux les protègent.`,
        factuel: unSeul
          ? `votre autre logement (${listeNumeros(autres)}) est concerné de la même façon`
          : `vos autres logements (${listeNumeros(autres)}) sont concernés de la même façon`,
        direct: `Idem pour ${listeNumeros(autres)}`,
      }
    : null
  const fondations: Fait | null = c.fondations
    ? {
        groupe: 'situation',
        chaleureux: `Si les fondations doivent être reprises, la facture sera d’environ ${e(c.fondations.montant)} pour l’immeuble, dont environ ${e(c.fondations.partLot)} pour vous.${
          c.fondations.prevention ? ` La prévention (drainage et jauges) coûte ${e(c.fondations.prevention)} pour tout l’immeuble.` : ''
        }`,
        factuel: `reprise des fondations, si ça arrive : environ ${e(c.fondations.montant)}, dont ${e(c.fondations.partLot)} pour vous${
          c.fondations.prevention ? ` ; la prévention (drainage + jauges) : ${e(c.fondations.prevention)} pour l’immeuble` : ''
        }`,
        direct: `Fondations à reprendre : ${e(c.fondations.montant)}, dont ${e(c.fondations.partLot)} pour vous${
          c.fondations.prevention ? `. Prévention : ${e(c.fondations.prevention)}` : ''
        }`,
      }
    : null
  const valeurBien: Fait | null =
    c.gainValeur > 0
      ? {
          groupe: 'argent',
          chaleureux: `Votre bien vaut environ ${e(c.valeur)} : les travaux lui ajouteraient environ ${e(c.gainValeur)} de valeur.`,
          factuel: `valeur du bien : environ ${e(c.valeur)} ; gain de valeur estimé : ${e(c.gainValeur)}`,
          direct: `Valeur : +${e(c.gainValeur)} sur un bien d’environ ${e(c.valeur)}`,
        }
      : null
  const vacance: Fait | null = loc
    ? {
        groupe: 'situation',
        chaleureux: `Un logement trop chaud se loue de moins en moins bien : les locataires partent, et chaque mois vide coûte ${e(loc.loyer)}.`,
        factuel: `vacance locative : un logement trop chaud se loue moins bien ; un mois vide = ${e(loc.loyer)} de loyer perdu`,
        direct: `Vacance locative : chaque mois vide = −${e(loc.loyer)}`,
      }
    : null

  const garder = (fs: Array<Fait | null>): Fait[] => fs.filter((f): f is Fait => f !== null)

  switch (angle) {
    case 'sante': {
      const accroche = c.dernierEtage
        ? 'Je pense beaucoup à vous quand il fait très chaud.'
        : 'Les fortes chaleurs sont dangereuses pour la santé, surtout quand le logement ne se rafraîchit plus la nuit.'
      return { accroche, faits: garder([temp('vous'), sante, c.dernierEtage ? froid : null, part, valeur, inaction]) }
    }
    case 'famille': {
      const accroche = /asthm/i.test(note)
        ? 'Les nuits de canicule, les enfants dorment mal, et pour un enfant asthmatique, la chaleur est un vrai risque.'
        : /bébé/i.test(note)
          ? 'Un bébé dort mal dès qu’il fait chaud, vous le savez mieux que moi.'
          : /révise|adolescent/i.test(note)
            ? 'Réviser ou dormir dans une chambre plein sud en pleine canicule, c’est très dur pour les enfants.'
            : 'Les nuits de canicule, les enfants dorment mal.'
      return { accroche, faits: garder([temp('vous'), part, facture, valeur, inaction]) }
    }
    case 'bailleur': {
      const accroche = loc ? `Je vous écris au sujet de votre logement du ${lot.numero}, loué à ${loc.nom}.` : `Je vous écris au sujet de votre logement du ${lot.numero}.`
      return { accroche, faits: garder([loi, temp(loc ? 'locataire' : 'vous'), memeProprietaire, loyer, part, valeur, inaction]) }
    }
    case 'rdc': {
      const argile = `Le sol de l’immeuble est argileux (aléa ${b.argile}) : il se rétracte à chaque sécheresse${b.fissuresExistantes ? ', et des fissures sont déjà apparues' : ''}.`
      const vu = /fissure/i.test(note) ? ` Vous l’avez vu ${plurielNom(lot.nom) ? 'vous-mêmes' : 'vous-même'} avec la fissure sur votre mur.` : ''
      const accroche = `Au rez-de-chaussée, vous êtes au plus près des fondations. ${argile}${vu}`
      return { accroche, faits: garder([fondations, temp('vous'), part, valeur, inaction]) }
    }
    case 'investisseur': {
      const accroche = `Je vous écris au sujet de votre bien du ${lot.numero}${loc ? `, loué à ${loc.nom}` : ''}.`
      return { accroche, faits: garder([valeurBien, vacance, temp(loc ? 'locataire' : 'vous'), loi, memeProprietaire, part, inaction]) }
    }
    default: {
      const accroche = /climatiseur/i.test(note)
        ? 'Je sais que vous avez dû acheter un climatiseur : on peut faire mieux, pour tout l’immeuble.'
        : /budget|premier achat/i.test(note)
          ? 'Je sais que le budget compte, alors j’ai fait les calculs pour vous.'
          : 'Moi, la dernière canicule m’a épuisée, et je ne pense pas être la seule.'
      return { accroche, faits: garder([temp('vous'), part, valeur, inaction]) }
    }
  }
}

function objetEmail(angle: Angle, ton: Ton, c: ChiffresLot, lot: Lot): string {
  const avecGain = c.avecTravaux && c.gain >= 0.05
  const temp = avecGain ? `${d(c.tempAvant)} → ${d(c.tempApres)}` : d(c.tempAvant)
  if (ton === 'factuel') {
    switch (angle) {
      case 'rdc':
        return c.fondations
          ? `Fondations de l’immeuble : ${e(c.fondations.montant)} si ça arrive${c.fondations.prevention ? `, ${e(c.fondations.prevention)} pour l’éviter` : ''}`
          : `Votre logement (${lot.numero}) et le plan de travaux`
      case 'bailleur':
        return `Loi Climat : protéger votre logement loué du ${lot.numero}`
      case 'investisseur':
        return c.gainValeur > 0 ? `Votre bien du ${lot.numero} : +${e(c.gainValeur)} de valeur` : `Votre bien du ${lot.numero} et le plan de travaux`
      default:
        return `Votre logement en canicule : ${temp}`
    }
  }
  if (ton === 'direct') {
    switch (angle) {
      case 'rdc':
        return c.fondations ? `${e(c.fondations.partLot)} pour vous si les fondations cèdent` : `Vote des travaux : votre logement ${lot.numero}`
      case 'bailleur':
      case 'investisseur':
        return c.loyerAnnuel ? `Votre loyer de ${e(c.loyerAnnuel)} par an est en jeu` : `Vote des travaux : votre logement ${lot.numero}`
      default:
        return c.mensualite >= 0.5 ? `Vote des travaux climat : ${temp} pour ${e(c.mensualite)} par mois` : `Vote des travaux climat : ${temp} chez vous`
    }
  }
  switch (angle) {
    case 'sante':
      return 'Moins de chaleur chez vous, les prochains étés'
    case 'famille':
      return 'Des nuits plus fraîches pour vos enfants'
    case 'bailleur':
      return 'Votre logement loué et la loi Climat'
    case 'rdc':
      return 'Les fissures et les fondations de notre immeuble'
    case 'investisseur':
      return `La valeur de votre bien du ${lot.numero}`
    default:
      return 'Un appartement plus frais, sans se ruiner'
  }
}

/** Phrase finale (ce sont des estimations). */
function mentionEstimation(format: FormatMessage): string {
  return format === 'whatsapp' ? '(Chiffres estimés par CasaScore, à confirmer par devis.)' : 'Les montants sont des estimations du diagnostic CasaScore, à confirmer par devis.'
}

/**
 * Message à un copropriétaire, avec les chiffres de son lot (°C avant/après, mensualité, gain de valeur,
 * part du coût de l'inaction), dans le ton et le format choisis. Signé par Maya.
 */
export function messageCopro(ctx: ContexteArgumentaire, lot: Lot, ton: Ton, format: FormatMessage): MessageGenere {
  const c = chiffresLot(ctx, lot)
  const angle = angleLot(ctx.b, lot)
  const exp = expediteur(ctx)
  const { accroche, faits } = faitsDuLot(ctx, lot, c, angle)
  const objet = objetEmail(angle, ton, c, lot)
  const salut = bonjour(lot.nom)
  const emoji = format === 'whatsapp' && ton === 'chaleureux'
  const ag = ton === 'direct' ? 'l’AG' : 'la prochaine assemblée générale (AG)'
  const blocs: string[] = []

  // 1. Ouverture
  if (format === 'whatsapp') {
    if (ton === 'chaleureux') blocs.push(`${salut} 🙂\nC’est ${exp.prenom}, votre voisine du ${exp.numero}.`)
    else if (ton === 'factuel') blocs.push(`${salut},\nJe suis ${exp.prenom}, copropriétaire du ${exp.numero}.`)
    else blocs.push(`${salut}, c’est ${exp.prenom} (${exp.numero}).`)
  } else if (format === 'email') {
    if (ton === 'chaleureux') blocs.push(`${salut},`, `Je me permets de vous écrire : je suis ${exp.prenom}, votre voisine du ${exp.numero}.`)
    else if (ton === 'factuel') blocs.push(`${salut},`, `Je suis ${exp.prenom}, copropriétaire du ${exp.numero}.`)
    else blocs.push(`${salut},`, `C’est ${exp.prenom}, du ${exp.numero}. Je vais droit au but.`)
  } else {
    if (ton === 'direct') blocs.push(`${salut},`, `C’est ${exp.prenom}, du ${exp.numero}.`)
    else blocs.push(`${salut},`, `C’est ${exp.prenom}, votre voisine du ${exp.numero}.`)
  }

  // 2. Corps
  const situation = faits.filter((f) => f.groupe === 'situation')
  const argent = faits.filter((f) => f.groupe === 'argent')
  if (ton === 'chaleureux') {
    blocs.push(
      `Avec quelques voisins, je prépare un projet pour protéger notre immeuble de la chaleur et des autres risques climatiques. Il sera voté à ${ag}. ${accroche}`,
    )
    if (situation.length) blocs.push(situation.map((f) => f.chaleureux).join(' '))
    if (argent.length) blocs.push(argent.map((f) => f.chaleureux).join(' '))
    blocs.push(
      format === 'whatsapp'
        ? `Est-ce que je peux compter sur votre vote ? Je passe volontiers vous en parler${emoji ? ' ☀️' : '.'}`
        : 'Est-ce que je peux compter sur votre vote ? Je passe volontiers vous en parler, quand cela vous arrange.',
    )
  } else if (ton === 'factuel') {
    const lignes = faits.map((f, i) => `– ${f.factuel}${i === faits.length - 1 ? '.' : ' ;'}`)
    blocs.push(
      `Un plan de travaux d’adaptation au climat sera soumis au vote de ${ag}. Voici ce qu’il change pour votre logement (${lot.numero}, ${libelleEtage(lot.etage)}), d’après le diagnostic CasaScore :\n${lignes.join('\n')}`,
    )
    blocs.push('Je reste à votre disposition pour en parler avant l’assemblée.')
  } else {
    blocs.push(`Les travaux climat passent au vote à ${ag} : je compte sur votre voix.\n${faits.map((f) => `• ${f.direct}`).join('\n')}`)
    blocs.push('Vous votez pour ?')
  }
  blocs.push(mentionEstimation(format))

  // 3. Signature
  if (format === 'whatsapp') {
    blocs.push(`${exp.prenom} (${exp.numero})`)
  } else if (format === 'email') {
    const formule = ton === 'chaleureux' ? 'Bien amicalement,' : ton === 'factuel' ? 'Bien cordialement,' : 'Merci,'
    blocs.push(`${formule}\n${exp.signature}\n${ton === 'chaleureux' ? 'Votre voisine' : 'Copropriétaire'} du ${exp.numero} — ${ctx.b.adresse}`)
  } else {
    blocs.push(`${ton === 'direct' ? 'Merci !' : 'Bien à vous,'}\n${exp.prenom}, ${exp.numero}`)
  }

  const corps = blocs.join('\n\n')
  const texte = format === 'email' ? `Objet : ${objet}\n\n${corps}` : corps
  const pour = `${lot.nom}, ${libelleProfil(lot).toLowerCase()}, logement ${lot.numero}`.slice(0, 120)
  return { texte, objet, angle, chiffres: c, pour }
}

/** Sépare la ligne « Objet : … » du reste d'un e-mail (texte modèle ou réécrit par l'IA). */
export function separerObjet(texte: string): { objet: string | null; corps: string } {
  const m = /^\s*Objet\s*:\s*(.+?)\s*(?:\r?\n|$)/i.exec(texte)
  if (!m) return { objet: null, corps: texte.trim() }
  return { objet: m[1].trim(), corps: texte.slice(m[0].length).trim() }
}

// ---------------------------------------------------------------------------
// Espace locataires — « Le Pacte des locataires » (§ 8)
// ---------------------------------------------------------------------------

/** Le locataire est-il un couple (« Inès et Hugo ») ? Accorde les messages au pluriel. */
export function locatairePluriel(lot: Lot): boolean {
  return !!lot.locataire && plurielNom(lot.locataire.nom)
}

export interface AccrocheLocataire {
  prenom: string
  texte: string
  /** Température en canicule aujourd'hui (« l'été dernier ») et en 2050, sans travaux ; et avec le plan. */
  avant: number
  en2050: number
  apres: number
  apres2050: number
}

/** « Karim, l'été dernier il a fait 30,8 °C dans votre logement. En 2050, ce sera 33,4 °C. » */
export function accrocheLocataire(ctx: ContexteArgumentaire, lot: Lot): AccrocheLocataire {
  const c = chiffresLot(ctx, lot)
  const prenom = lot.locataire?.nom ?? lot.nom
  return {
    prenom,
    texte: `${prenom}, l’été dernier il a fait ${d(c.tempAvant)} dans votre logement. En 2050, ce sera ${d(c.temp2050)}.`,
    avant: c.tempAvant,
    en2050: c.temp2050,
    apres: c.tempApres,
    apres2050: c.temp2050Apres,
  }
}

export type IdArgumentLocataire = 'frais' | 'charges' | 'gratuit' | 'logement' | 'sante'

export interface ArgumentLocataire {
  id: IdArgumentLocataire
  titre: string
  /** Chiffre mis en avant sur la carte (« −4,9 °C », « 684 € »). */
  chiffre: string
  /** Petit texte sous le chiffre (« par an »). */
  unite?: string
  /** Le chiffre est un montant : l'interface ajoute la mention « estimation ». */
  montant?: boolean
  texte: string
}

/** Argument « santé », adapté à la situation du locataire (travail de nuit, télétravail, études, famille…). */
function texteSante(lot: Lot, c: ChiffresLot): string {
  const loc = lot.locataire
  const seuil = `Au-delà de ${SEUIL_NUIT_RECUPERATION} °C la nuit, le corps ne récupère plus.`
  const pl = locatairePluriel(lot)
  switch (loc?.rythme) {
    case 'nuit':
      return `Vous travaillez de nuit : vous dormez le jour, aux heures les plus chaudes, dans un logement qui monte à ${d(c.tempAvant)}. ${seuil} Le sommeil de jour devient impossible.`
    case 'teletravail':
      return `Vous travaillez chez vous : ${nombre(c.heuresAvant)} heures d’étuve par été, ce sont autant d’heures de travail en surchauffe. ${seuil}`
    case 'etudes':
      return `Réviser dans un logement à ${d(c.tempAvant)}, c’est perdre en concentration et en sommeil, souvent en pleine période d’examens. ${seuil}`
    case 'famille':
      return `Les enfants supportent mal la chaleur : ils dorment mal et se fatiguent vite. ${seuil} Pour toute la famille, des nuits fraîches changent tout.`
    default:
      return `Après ${pl ? 'vos journées' : 'votre journée'} de travail, il faut des nuits réparatrices. ${seuil} Un logement plus frais, c’est un sommeil qui répare.`
  }
}

/** Les 5 arguments de l'espace locataires (§ 8), avec les chiffres du logement. */
export function argumentsLocataire(ctx: ContexteArgumentaire, lot: Lot): ArgumentLocataire[] {
  const c = chiffresLot(ctx, lot)
  const dpe = ctx.b.dpe
  const loi = phraseLoiClimat(dpe)
  const an = INTERDICTION_LOCATION[dpe]
  const avecGain = c.avecTravaux && c.gain >= 0.05
  const args: ArgumentLocataire[] = [
    {
      id: 'frais',
      titre: 'Un logement plus frais',
      chiffre: avecGain ? ecartDegres(-c.gain) : d(c.tempAvant),
      unite: avecGain ? 'en pleine canicule' : 'en canicule aujourd’hui',
      texte: avecGain
        ? `Votre logement passerait de ${d(c.tempAvant)} à ${d(c.tempApres)} pendant une canicule. C’est ${nombre(c.heuresEvitees)} heures d’étuve en moins chaque été.`
        : `Pendant une canicule, votre logement monte à ${d(c.tempAvant)}. Le plan de travaux de la copropriété peut changer cela.`,
    },
    {
      id: 'charges',
      titre: 'Moins de charges',
      chiffre: eur(c.economieChauffage),
      unite: 'de chauffage en moins par an',
      montant: true,
      texte: `Un immeuble mieux isolé chauffe moins : environ ${e(c.economieChauffage)} d’économies par an. Et plus besoin d’acheter un climatiseur mobile (environ ${e(PRIX_CLIMATISEUR_MOBILE)}).`,
    },
    {
      id: 'gratuit',
      titre: '0 € pour vous',
      chiffre: eur(0),
      unite: 'à payer',
      texte: 'Les travaux des parties communes (toit, façade, cour, colonnes d’eau…) sont payés par les propriétaires, pas par les locataires.',
    },
    {
      id: 'logement',
      titre: 'Vous gardez votre logement',
      chiffre: an ? String(an) : `DPE ${dpe}`,
      unite: an ? 'fin de la location sans travaux' : 'classe énergie de l’immeuble',
      texte:
        dpe === 'G'
          ? 'Sans travaux, un logement classé G ne peut déjà plus être loué depuis 2025 (loi Climat). Les travaux permettent qu’il reste louable.'
          : an
            ? `Sans travaux, un logement classé ${dpe} ne pourra plus être loué en ${an} (loi Climat). ${
                c.loiClimatCouverte ? 'L’isolation du toit prévue dans le plan protège contre ce risque.' : 'Seuls des travaux d’isolation peuvent l’éviter.'
              }`
            : loi
              ? `${loi.chaleureux.replace('votre logement', 'le logement')} Les travaux l’éloignent de ce risque.`
              : `L’immeuble est classé ${dpe} : les travaux le gardent confortable et attractif, pour que vous puissiez y rester.`,
    },
    {
      id: 'sante',
      titre: 'Votre santé',
      chiffre: d(SEUIL_NUIT_RECUPERATION).replace(',0', ''),
      unite: 'la nuit : le seuil à ne pas dépasser',
      texte: texteSante(lot, c),
    },
  ]
  return args
}

/**
 * Message prêt à envoyer du locataire à son propriétaire, avec les chiffres du logement.
 * `adhere` : le locataire a adhéré au Pacte (il le dit dans le message).
 */
export function messageProprietaire(ctx: ContexteArgumentaire, lot: Lot, options: { adhere?: boolean } = {}): string {
  const loc = lot.locataire
  const c = chiffresLot(ctx, lot)
  const pl = locatairePluriel(lot)
  const prenom = loc?.nom ?? 'Votre locataire'
  const avecGain = c.avecTravaux && c.gain >= 0.05
  const loi = phraseLoiClimat(ctx.b.dpe)
  const lignes: string[] = []
  lignes.push(
    `• en canicule, il fait ${d(c.tempAvant)} ${pl ? 'chez nous' : 'chez moi'} aujourd’hui, et ce sera ${d(c.temp2050)} en 2050${avecGain ? ` ; avec les travaux : ${d(c.tempApres)}` : ''} ;`,
  )
  if (c.gainValeur > 0) lignes.push(`• pour vous, environ ${e(c.gainValeur)} de valeur en plus pour le logement ;`)
  if (loi?.annee) lignes.push(`• ${loi.factuel.replace(/^loi Climat : /, '')} sans travaux (loi Climat) ;`)
  if (c.part > 0) {
    lignes.push(
      c.mensualite >= 0.5
        ? `• votre part : environ ${e(c.comptant)} au départ, puis ${e(c.mensualite)} par mois pendant ${duree(c.dureeAns)} (avance de l’assureur).`
        : `• votre part : environ ${e(c.part)}.`,
    )
  }
  // Ponctuation : la dernière ligne se termine par un point.
  const dernier = lignes.length - 1
  lignes[dernier] = lignes[dernier].replace(/ ;$/, '.')
  const intro = `C’est ${prenom}, ${pl ? 'vos locataires' : 'votre locataire'} du ${lot.numero}. La copropriété va voter des travaux pour protéger l’immeuble de la chaleur, et ${pl ? 'nous avons' : 'j’ai'} regardé les chiffres de ${pl ? 'notre' : 'mon'} logement avec CasaScore :`
  const pacte = options.adhere
    ? `${pl ? 'Nous avons' : 'J’ai'} adhéré au Pacte des locataires du ${ctx.b.adresse}.`
    : `${pl ? 'Nous soutenons' : 'Je soutiens'} le Pacte des locataires du ${ctx.b.adresse}.`
  return [
    `${bonjour(lot.nom)},`,
    intro,
    lignes.join('\n'),
    `${pacte} Pourriez-vous voter pour ces travaux à la prochaine assemblée générale ? Merci beaucoup !`,
    '(Chiffres estimés par CasaScore, à confirmer par devis.)',
    prenom,
  ].join('\n\n')
}

export interface TexteAffiche {
  titre: string
  /** Les deux moitiés du titre, pour la mise en page : « Locataires du 12 rue des Lilas » et la question. */
  destinataires: string
  question: string
  sousTitre: string
  /** Température maximale d'un logement en canicule en 2050, sans travaux et avec le plan. */
  max2050: number
  max2050Apres: number
}

/** Affiche du hall : « Locataires du 12 rue des Lilas : votre logement va-t-il tenir l'été 2050 ? Scannez pour voir ». */
export function texteAffiche(ctx: ContexteArgumentaire): TexteAffiche {
  const s = syntheseImmeuble(ctx.b, ctx.lots, ctx.travaux)
  const destinataires = `Locataires du ${ctx.b.adresse}`
  return {
    titre: `${destinataires} : votre logement va-t-il tenir l’été 2050 ?`,
    destinataires,
    question: 'Votre logement va-t-il tenir l’été 2050 ?',
    sousTitre: 'Scannez pour voir',
    max2050: s.tempMaxDernierEtage[2050],
    max2050Apres: s.tempMaxDernierEtageApres[2050],
  }
}
