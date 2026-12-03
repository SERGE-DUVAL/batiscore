/**
 * État global de BatiScore (zustand), sauvegardé dans le localStorage.
 * Le stockage est entouré de try/catch : navigation privée, quota plein ou stockage bloqué
 * ne doivent jamais faire planter la démo (cahier § 3).
 */
import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { ADRESSE_DEMO, IMMEUBLES, IMMEUBLE_DEMO, LOT_MAYA } from './data'
import type { EtapeChargement, EtatEtape } from './donnees/charger'
import type { DonneesReelles, SuggestionAdresse } from './donnees/types'
import { HYPOTHESES, planParDefaut } from './engine'
import type {
  Affinage,
  Annee,
  FormatMessage,
  IdImmeuble,
  MesureFissure,
  ModeRepartition,
  ParamsFinancement,
  Role,
  Scenario,
  SolutionId,
  Ton,
} from './types'

const stockageProtege: StateStorage = {
  getItem(nom) {
    try {
      return window.localStorage.getItem(nom)
    } catch {
      return null
    }
  },
  setItem(nom, valeur) {
    try {
      window.localStorage.setItem(nom, valeur)
    } catch {
      // quota dépassé ou stockage indisponible : on continue sans sauvegarder
    }
  },
  removeItem(nom) {
    try {
      window.localStorage.removeItem(nom)
    } catch {
      // idem
    }
  },
}

export type EtatChargement = 'inactif' | 'en_cours' | 'pret'

/** Locataires du 12 rue des Lilas ayant déjà adhéré au Pacte au début de la démo (lots 3-B, 1-B, 2-B). */
export const ADHESIONS_INITIALES = ['3B', '1B', '2B']

export interface EtatBatiScore {
  // --- Rôle et adresse ---
  role: Role
  /** Texte de l'adresse tapée. */
  saisie: string
  /** Adresse choisie dans les suggestions (géocodée). */
  adresseChoisie: SuggestionAdresse | null
  immeubleId: IdImmeuble
  /** L'adresse est une des 3 adresses de démo. */
  connue: boolean
  /** Interrupteur « Calculer avec les données réelles » (toujours actif pour une adresse inconnue). */
  utiliserReel: boolean

  // --- Vraies données (non sauvegardées : rechargées au démarrage) ---
  donnees: DonneesReelles | null
  chargement: EtatChargement
  etapes: Partial<Record<EtapeChargement, EtatEtape>>

  // --- Diagnostic et 3D ---
  annee: Annee
  scenario: Scenario
  apresTravaux: boolean
  afficherValeurs: boolean
  rotationAuto: boolean
  lotSelectionne: string | null
  affinage: Affinage

  // --- Plan de travaux ---
  travaux: SolutionId[]

  // --- Convaincre, répartition, financement ---
  modeRepartition: ModeRepartition
  avecArgumentaire: boolean
  financement: ParamsFinancement
  ton: Ton
  format: FormatMessage
  lotArgumentaire: string

  // --- Locataires ---
  locataireChoisi: string | null
  adhesions: string[]

  // --- Fissures et canicule ---
  mesuresFissures: MesureFissure[]
  caniculeSimulee: boolean
  seuilsCanicule: { tmin: number; tmax: number; jours: number }

  // --- Kit AG ---
  capture3D: string | null

  // --- Actions ---
  setRole: (r: Role) => void
  choisirAdresse: (p: { saisie: string; adresse: SuggestionAdresse | null; id: IdImmeuble; connue: boolean }) => void
  setUtiliserReel: (v: boolean) => void
  setDonnees: (d: DonneesReelles | null) => void
  setChargement: (c: EtatChargement) => void
  setEtape: (e: EtapeChargement, etat: EtatEtape) => void
  setAnnee: (a: Annee) => void
  setScenario: (s: Scenario) => void
  setApresTravaux: (v: boolean) => void
  setAfficherValeurs: (v: boolean) => void
  setRotationAuto: (v: boolean) => void
  selectionnerLot: (id: string | null) => void
  setAffinage: (a: Partial<Affinage>) => void
  basculerTravail: (id: SolutionId) => void
  setTravaux: (ids: SolutionId[]) => void
  setModeRepartition: (m: ModeRepartition) => void
  setAvecArgumentaire: (v: boolean) => void
  setFinancement: (p: Partial<ParamsFinancement>) => void
  setTon: (t: Ton) => void
  setFormat: (f: FormatMessage) => void
  setLotArgumentaire: (id: string) => void
  setLocataireChoisi: (id: string | null) => void
  adherer: (lotId: string) => void
  ajouterMesure: (m: MesureFissure) => void
  supprimerMesure: (id: string) => void
  setCaniculeSimulee: (v: boolean) => void
  setSeuilsCanicule: (s: Partial<{ tmin: number; tmax: number; jours: number }>) => void
  setCapture3D: (url: string | null) => void
  reinitialiser: () => void
}

function etatInitial() {
  return {
    role: 'coproprietaire' as Role,
    saisie: ADRESSE_DEMO,
    adresseChoisie: null as SuggestionAdresse | null,
    immeubleId: IMMEUBLE_DEMO,
    connue: true,
    utiliserReel: false,
    donnees: null as DonneesReelles | null,
    chargement: 'inactif' as EtatChargement,
    etapes: {} as Partial<Record<EtapeChargement, EtatEtape>>,
    annee: 2025 as Annee,
    scenario: 'canicule' as Scenario,
    apresTravaux: false,
    afficherValeurs: false,
    rotationAuto: false,
    lotSelectionne: null as string | null,
    affinage: {} as Affinage,
    travaux: planParDefaut(IMMEUBLES[IMMEUBLE_DEMO]),
    modeRepartition: 'solidaire' as ModeRepartition,
    avecArgumentaire: true,
    financement: { ...HYPOTHESES.financementDefaut },
    ton: 'chaleureux' as Ton,
    format: 'whatsapp' as FormatMessage,
    lotArgumentaire: '6A',
    locataireChoisi: null as string | null,
    adhesions: [...ADHESIONS_INITIALES],
    mesuresFissures: [] as MesureFissure[],
    caniculeSimulee: false,
    seuilsCanicule: { tmin: 21, tmax: 31, jours: 3 },
    capture3D: null as string | null,
  }
}

export const useBatiScore = create<EtatBatiScore>()(
  persist(
    (set) => ({
      ...etatInitial(),
      setRole: (role) => set({ role }),
      choisirAdresse: ({ saisie, adresse, id, connue }) =>
        set({
          saisie,
          adresseChoisie: adresse,
          immeubleId: id,
          connue,
          utiliserReel: false,
          donnees: null,
          chargement: 'inactif',
          etapes: {},
          travaux: planParDefaut(IMMEUBLES[id]),
          lotSelectionne: null,
          lotArgumentaire: id === 'lilas' ? '6A' : `${IMMEUBLES[id].niveaux}A`,
          locataireChoisi: null,
          affinage: {},
          capture3D: null,
        }),
      setUtiliserReel: (utiliserReel) => set({ utiliserReel }),
      setDonnees: (donnees) => set({ donnees }),
      setChargement: (chargement) => set({ chargement }),
      setEtape: (e, etat) => set((s) => ({ etapes: { ...s.etapes, [e]: etat } })),
      setAnnee: (annee) => set({ annee }),
      setScenario: (scenario) => set({ scenario }),
      setApresTravaux: (apresTravaux) => set({ apresTravaux }),
      setAfficherValeurs: (afficherValeurs) => set({ afficherValeurs }),
      setRotationAuto: (rotationAuto) => set({ rotationAuto }),
      selectionnerLot: (lotSelectionne) => set({ lotSelectionne }),
      setAffinage: (a) => set((s) => ({ affinage: { ...s.affinage, ...a } })),
      basculerTravail: (id) =>
        set((s) => ({ travaux: s.travaux.includes(id) ? s.travaux.filter((x) => x !== id) : [...s.travaux, id] })),
      setTravaux: (travaux) => set({ travaux }),
      setModeRepartition: (modeRepartition) => set({ modeRepartition }),
      setAvecArgumentaire: (avecArgumentaire) => set({ avecArgumentaire }),
      setFinancement: (p) => set((s) => ({ financement: { ...s.financement, ...p } })),
      setTon: (ton) => set({ ton }),
      setFormat: (format) => set({ format }),
      setLotArgumentaire: (lotArgumentaire) => set({ lotArgumentaire }),
      setLocataireChoisi: (locataireChoisi) => set({ locataireChoisi }),
      adherer: (lotId) => set((s) => ({ adhesions: s.adhesions.includes(lotId) ? s.adhesions : [...s.adhesions, lotId] })),
      ajouterMesure: (m) => set((s) => ({ mesuresFissures: [...s.mesuresFissures, m].sort((x, y) => x.date.localeCompare(y.date)) })),
      supprimerMesure: (id) => set((s) => ({ mesuresFissures: s.mesuresFissures.filter((m) => m.id !== id) })),
      setCaniculeSimulee: (caniculeSimulee) => set({ caniculeSimulee }),
      setSeuilsCanicule: (p) => set((s) => ({ seuilsCanicule: { ...s.seuilsCanicule, ...p } })),
      setCapture3D: (capture3D) => set({ capture3D }),
      reinitialiser: () => {
        stockageProtege.removeItem('batiscore-demo')
        set({ ...etatInitial() })
      },
    }),
    {
      name: 'batiscore-demo',
      version: 1,
      storage: createJSONStorage(() => stockageProtege),
      // Les vraies données sont rechargées à chaque visite (elles peuvent avoir changé) et la capture 3D,
      // lourde, est refaite à la demande : on ne les sauvegarde pas.
      partialize: (s) => {
        const { donnees: _d, chargement: _c, etapes: _e, capture3D: _k, ...reste } = s
        return reste
      },
    },
  ),
)

/** Identifiant du lot de Maya dans l'immeuble courant (lot 3-A aux Lilas). */
export function lotMaya(id: IdImmeuble): string {
  return id === 'lilas' ? LOT_MAYA : '2A'
}
