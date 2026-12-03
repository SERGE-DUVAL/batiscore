/**
 * Calculs partagés des écrans Répartition, Financement et Kit AG (cahier § 5.4, § 5.5 et § 5.6).
 * Ce fichier ne fait qu'APPELER le moteur (engine.ts) et assembler ses résultats pour l'affichage :
 * aucune formule métier n'est réécrite ici.
 */
import { useMemo } from 'react'
import { aides, budget, financementLot, gainConfort, HYPOTHESES, repartition, simulerVote, travauxCollectifs } from '../../engine'
import { useImmeuble } from '../../hooks'
import { lotMaya, useBatiScore } from '../../store'
import type {
  Aides,
  Budget,
  FinancementLot,
  Immeuble,
  Lot,
  ModeRepartition,
  ParamsFinancement,
  Profil,
  ResultatVote,
  SolutionId,
  VoteLot,
} from '../../types'

// ---------------------------------------------------------------------------
// Les 3 modes de répartition
// ---------------------------------------------------------------------------

export interface InfoMode {
  id: ModeRepartition
  nom: string
  /** Le principe en quelques mots. */
  principe: string
  /** Explication en phrases simples. */
  explication: string
}

export const MODES: InfoMode[] = [
  {
    id: 'classique',
    nom: 'Classique',
    principe: 'Selon les tantièmes',
    explication: 'Chacun paie selon ses tantièmes, comme pour les charges habituelles. C’est la règle par défaut.',
  },
  {
    id: 'benefice',
    nom: 'Selon le bénéfice',
    principe: '50 % tantièmes · 50 % confort gagné',
    explication: 'Moitié selon les tantièmes, moitié selon le confort gagné (°C gagnés × surface). Ceux qui gagnent le plus paient un peu plus.',
  },
  {
    id: 'solidaire',
    nom: 'Solidaire et phasé',
    principe: 'Bénéfice, −20 % pour les foyers modestes',
    explication:
      'Comme « selon le bénéfice », avec 20 % de moins pour les foyers modestes qui habitent leur logement. Chaque part reste entre 70 % et 115 % de la part classique. Les appels de fonds suivent les phases du plan.',
  },
]

export function infoMode(id: ModeRepartition): InfoMode {
  return MODES.find((m) => m.id === id) ?? MODES[2]
}

function modeValide(m: unknown): ModeRepartition {
  return m === 'classique' || m === 'benefice' || m === 'solidaire' ? m : 'solidaire'
}

/** Paramètres de financement toujours complets et bornés (le stockage local peut contenir une ancienne valeur). */
export function financementValide(p: Partial<ParamsFinancement> | null | undefined): ParamsFinancement {
  const d = HYPOTHESES.financementDefaut
  const nombre = (x: unknown, defaut: number) => (typeof x === 'number' && Number.isFinite(x) ? x : defaut)
  return {
    partAvancee: Math.min(0.6, Math.max(0, nombre(p?.partAvancee, d.partAvancee))),
    dureeAns: Math.min(7, Math.max(2, nombre(p?.dureeAns, d.dureeAns))),
    taux: Math.min(0.03, Math.max(0, nombre(p?.taux, d.taux))),
  }
}

// ---------------------------------------------------------------------------
// Vote probable d'un lot
// ---------------------------------------------------------------------------

/** Vote probable : « pour » (rapport ≥ 1,5), « hésite » (blocage moyen) ou « contre » (blocage élevé). */
export type Avis = 'pour' | 'hesite' | 'contre'

export function avisVote(v: VoteLot | undefined): Avis {
  if (!v) return 'contre'
  return v.pour ? 'pour' : v.blocage === 'eleve' ? 'contre' : 'hesite'
}

export const LIBELLE_AVIS: Record<Avis, string> = { pour: 'Pour', hesite: 'Hésite', contre: 'Contre' }

export const LIBELLE_BLOCAGE: Record<VoteLot['blocage'], string> = { faible: 'Faible', moyen: 'Moyen', eleve: 'Élevé' }

export const LIBELLE_PROFIL: Record<Profil, string> = {
  retraite: 'Retraité',
  famille: 'Famille',
  bailleur: 'Bailleur',
  jeune_actif: 'Jeune actif',
  investisseur: 'Investisseur',
  couple: 'Couple',
}

/** Rapport bénéfice perçu / effort, lisible (« 1,47 »), ou « — » s'il n'a pas de sens. */
export function texteRatio(r: number | undefined): string {
  if (r === undefined || !Number.isFinite(r)) return '—'
  return r.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ---------------------------------------------------------------------------
// Calcul complet
// ---------------------------------------------------------------------------

export interface LigneLot {
  lot: Lot
  /** Part du reste à charge (mode courant). */
  montant: number
  /** Écart avec la répartition classique. */
  ecart: number
  /** À payer au départ, mensualité… */
  fin: FinancementLot
  /** °C gagnés en canicule grâce aux travaux collectifs (ceux qu'on vote). */
  gain: number
  vote: VoteLot | undefined
  avis: Avis
  estMaya: boolean
}

export interface ResumeMode {
  id: ModeRepartition
  /** Somme des parts (toujours égale au reste à répartir). */
  total: number
  min: number
  max: number
  montants: Record<string, number>
  ecarts: Record<string, number>
  voteAvec: ResultatVote
  voteSans: ResultatVote
}

export interface CalculRepartition {
  b: Immeuble
  lots: Lot[]
  travaux: SolutionId[]
  budget: Budget
  aides: Aides
  /** Reste à répartir : travaux collectifs moins les aides. */
  net: number
  mode: ModeRepartition
  avecArgumentaire: boolean
  financement: ParamsFinancement
  modes: Record<ModeRepartition, ResumeMode>
  /** Une ligne par lot, pour le mode courant. */
  lignes: LigneLot[]
  /** Vote du mode courant, avec ou sans argumentaire selon l'interrupteur. */
  vote: ResultatVote
  /** Total des tantièmes de l'immeuble (1000). */
  totalTantiemes: number
  idMaya: string
  maya: LigneLot | undefined
}

export function calculerRepartition(
  b: Immeuble,
  lots: Lot[],
  travaux: SolutionId[],
  modeDemande: ModeRepartition,
  avecArgumentaire: boolean,
  financementDemande: ParamsFinancement,
  idMaya: string,
): CalculRepartition {
  const mode = modeValide(modeDemande)
  const financement = financementValide(financementDemande)
  const bud = budget(b, travaux)
  const ai = aides(b, lots, travaux)
  const net = Math.max(0, ai.net)
  const collectifs = travauxCollectifs(travaux)

  const resume = (m: ModeRepartition): ResumeMode => {
    const rep = repartition(b, lots, travaux, m, net)
    const montants: Record<string, number> = {}
    const ecarts: Record<string, number> = {}
    for (const r of rep) {
      montants[r.lotId] = r.montant
      ecarts[r.lotId] = r.ecartClassique
    }
    const valeurs = rep.map((r) => r.montant)
    return {
      id: m,
      total: valeurs.reduce((s, x) => s + x, 0),
      min: valeurs.length ? Math.min(...valeurs) : 0,
      max: valeurs.length ? Math.max(...valeurs) : 0,
      montants,
      ecarts,
      voteAvec: simulerVote(b, lots, travaux, { mode: m, financement, avecArgumentaire: true }),
      voteSans: simulerVote(b, lots, travaux, { mode: m, financement, avecArgumentaire: false }),
    }
  }
  const modes: Record<ModeRepartition, ResumeMode> = {
    classique: resume('classique'),
    benefice: resume('benefice'),
    solidaire: resume('solidaire'),
  }
  const courant = modes[mode]
  const vote = avecArgumentaire ? courant.voteAvec : courant.voteSans
  const votes = new Map(vote.lots.map((v) => [v.lotId, v]))
  const lignes: LigneLot[] = lots.map((lot) => {
    const montant = courant.montants[lot.id] ?? 0
    const v = votes.get(lot.id)
    return {
      lot,
      montant,
      ecart: courant.ecarts[lot.id] ?? 0,
      fin: financementLot(montant, financement),
      gain: Math.max(0, gainConfort(b, lot, collectifs)),
      vote: v,
      avis: avisVote(v),
      estMaya: lot.id === idMaya,
    }
  })
  return {
    b,
    lots,
    travaux,
    budget: bud,
    aides: ai,
    net,
    mode,
    avecArgumentaire,
    financement,
    modes,
    lignes,
    vote,
    totalTantiemes: lots.reduce((s, l) => s + l.tantiemes, 0) || 1000,
    idMaya,
    maya: lignes.find((l) => l.estMaya),
  }
}

/** Tous les chiffres de la répartition pour l'immeuble, le plan, le mode et le financement courants. */
export function useCalculRepartition(): CalculRepartition {
  const { b, lots, travaux } = useImmeuble()
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const mode = useBatiScore((s) => s.modeRepartition)
  const avec = useBatiScore((s) => s.avecArgumentaire)
  const financement = useBatiScore((s) => s.financement)
  return useMemo(
    () => calculerRepartition(b, lots, travaux, mode, avec !== false, financement, lotMaya(immeubleId)),
    [b, lots, travaux, mode, avec, financement, immeubleId],
  )
}

/** Tantièmes favorables, hésitants et opposés d'un vote. */
export function repartitionVoix(vote: ResultatVote): { pour: number; hesite: number; contre: number; nbPour: number; nbHesite: number; nbContre: number } {
  let pour = 0
  let hesite = 0
  let contre = 0
  let nbPour = 0
  let nbHesite = 0
  let nbContre = 0
  for (const v of vote.lots) {
    const a = avisVote(v)
    if (a === 'pour') {
      pour += v.tantiemes
      nbPour++
    } else if (a === 'hesite') {
      hesite += v.tantiemes
      nbHesite++
    } else {
      contre += v.tantiemes
      nbContre++
    }
  }
  return { pour, hesite, contre, nbPour, nbHesite, nbContre }
}
