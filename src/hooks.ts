/**
 * Accès simplifié aux données calculées, pour tous les écrans.
 *
 *   const { b, lots, travaux } = useImmeuble()   // immeuble effectif (vraies données + affinage), ses lots, le plan
 *   const ep = useCanicule()                       // prévisions à 7 jours et épisode de canicule (réel ou simulé)
 */
import { useEffect, useMemo, useState } from 'react'
import { IMMEUBLES, LOTS } from './data'
import { chargerDonneesReelles, chargerPrevisions } from './donnees/charger'
import { immeubleEffectif, nbSourcesReelles } from './donnees/fusion'
import type { Previsions } from './donnees/types'
import { appliquerAffinage, indiceConfiance } from './engine'
import { useBatiScore } from './store'
import type { Immeuble, Lot, SolutionId } from './types'

export interface ImmeubleCourant {
  /** Immeuble effectif : valeurs de démo + vraies données (selon l'interrupteur) + précisions de l'utilisateur. */
  b: Immeuble
  /** Immeuble de démonstration d'origine (valeurs du cahier des charges). */
  base: Immeuble
  lots: Lot[]
  /** Plan de travaux retenu. */
  travaux: SolutionId[]
  /** Nombre de sources de vraies données disponibles (0 à 5). */
  nbSources: number
  /** Indice de confiance du diagnostic, en %. */
  confiance: number
  /** Les vraies données remplacent-elles les valeurs de démo dans les calculs ? */
  reelActif: boolean
}

export function useImmeuble(): ImmeubleCourant {
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const donnees = useBatiScore((s) => s.donnees)
  const utiliserReel = useBatiScore((s) => s.utiliserReel)
  const connue = useBatiScore((s) => s.connue)
  const saisie = useBatiScore((s) => s.saisie)
  const affinage = useBatiScore((s) => s.affinage)
  const travaux = useBatiScore((s) => s.travaux)
  return useMemo(() => {
    const base = IMMEUBLES[immeubleId]
    const fusion = immeubleEffectif(base, donnees, { utiliserReel, connue, saisie })
    const b = appliquerAffinage(fusion, affinage)
    // L'affinage garde la provenance : un champ précisé par l'utilisateur est une donnée déclarée.
    if (affinage.dpe && b.provenance) b.provenance = { ...b.provenance, dpe: { type: 'reel', source: 'Déclaré par l’utilisateur' } }
    const nbSources = nbSourcesReelles(donnees)
    return {
      b,
      base,
      lots: LOTS[immeubleId],
      travaux,
      nbSources,
      confiance: indiceConfiance(affinage, nbSources),
      reelActif: utiliserReel || !connue,
    }
  }, [immeubleId, donnees, utiliserReel, connue, saisie, affinage, travaux])
}

/** Lance (une fois) le chargement des vraies données de l'adresse courante. */
export async function lancerChargement(forcer = false): Promise<void> {
  const s = useBatiScore.getState()
  if (s.chargement === 'en_cours' || (s.chargement === 'pret' && s.donnees && !forcer)) return
  const cle = `${s.immeubleId}|${s.saisie}`
  s.setChargement('en_cours')
  const d = await chargerDonneesReelles({
    id: s.immeubleId,
    connue: s.connue,
    adresse: s.adresseChoisie,
    saisie: s.saisie,
    onEtape: (e, etat) => {
      const t = useBatiScore.getState()
      if (`${t.immeubleId}|${t.saisie}` === cle) t.setEtape(e, etat)
    },
  })
  const t = useBatiScore.getState()
  if (`${t.immeubleId}|${t.saisie}` !== cle) return // l'adresse a changé entre-temps
  t.setDonnees(d)
  t.setChargement('pret')
}

// ---------------------------------------------------------------------------
// Alerte canicule (§ 8 ter)
// ---------------------------------------------------------------------------

export interface JourMeteo {
  date: string
  tmax: number | null
  tmin: number | null
  modele: string | null
}

export interface Episode {
  debut: string
  fin: string
  nbJours: number
  tmaxMax: number
  tminMax: number
}

/** Premier épisode d'au moins `nbJours` jours consécutifs avec Tmin ≥ seuilMin et Tmax ≥ seuilMax. */
export function detecterCanicule(jours: JourMeteo[], seuilMin: number, seuilMax: number, nbJours: number): Episode | null {
  let debut = -1
  for (let i = 0; i <= jours.length; i++) {
    const j = jours[i]
    const chaud = !!j && j.tmin !== null && j.tmax !== null && j.tmin >= seuilMin && j.tmax >= seuilMax
    if (chaud && debut < 0) debut = i
    if (!chaud && debut >= 0) {
      if (i - debut >= nbJours) {
        const ep = jours.slice(debut, i)
        return {
          debut: ep[0].date,
          fin: ep[ep.length - 1].date,
          nbJours: ep.length,
          tmaxMax: Math.max(...ep.map((x) => x.tmax as number)),
          tminMax: Math.max(...ep.map((x) => x.tmin as number)),
        }
      }
      debut = -1
    }
  }
  return null
}

function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * Prévisions simulées pour le bouton « Simuler une canicule » : un épisode de 4 jours qui commence
 * le prochain jeudi (34 °C le jour, 23 °C la nuit), comme dans l'exemple du cahier des charges.
 * Si jeudi est trop loin pour que l'épisode tienne dans les 7 jours, il commence le lendemain.
 */
export function previsionsSimulees(aujourdhui = new Date()): JourMeteo[] {
  const d0 = new Date(aujourdhui)
  d0.setHours(12, 0, 0, 0)
  let debutPic = (4 - d0.getDay() + 7) % 7 // 0 = aujourd'hui jeudi
  if (debutPic > 3) debutPic = 1
  const pic = [
    { tmax: 34, tmin: 23 },
    { tmax: 33.5, tmin: 22.5 },
    { tmax: 34.5, tmin: 23.5 },
    { tmax: 32, tmin: 21.5 },
  ]
  const jours: JourMeteo[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(d0)
    d.setDate(d0.getDate() + i)
    const k = i - debutPic
    const t = k < 0 ? { tmax: 28 + k * -0.5, tmin: 18.5 } : k < pic.length ? pic[k] : { tmax: 28.5, tmin: 18 }
    jours.push({ date: iso(d), tmax: t.tmax, tmin: t.tmin, modele: 'Simulation' })
  }
  return jours
}

const cachePrevisions = new Map<string, Promise<Previsions | null>>()

export interface EtatCanicule {
  /** Prévisions à 7 jours (réelles, ou simulées si la simulation est active). */
  jours: JourMeteo[]
  episode: Episode | null
  source: 'prevision' | 'simulation' | 'indisponible' | 'chargement'
  /** Libellé de la source réelle (Open-Meteo, modèle Météo-France). */
  libelleSource?: string
  date?: string
}

/** Prévisions à 7 jours de l'immeuble et épisode de canicule (réel ou simulé). */
export function useCanicule(): EtatCanicule {
  const { b } = useImmeuble()
  const simulee = useBatiScore((s) => s.caniculeSimulee)
  const seuils = useBatiScore((s) => s.seuilsCanicule)
  const [prev, setPrev] = useState<Previsions | null | undefined>(undefined)
  const cle = `${b.lat.toFixed(3)},${b.lon.toFixed(3)}`
  useEffect(() => {
    let actif = true
    if (!cachePrevisions.has(cle)) cachePrevisions.set(cle, chargerPrevisions(b.lat, b.lon, { tmin: 21, tmax: 31, jours: 3 }))
    cachePrevisions.get(cle)!.then((p) => actif && setPrev(p))
    return () => {
      actif = false
    }
  }, [cle, b.lat, b.lon])
  return useMemo(() => {
    if (simulee) {
      const jours = previsionsSimulees()
      return { jours, episode: detecterCanicule(jours, seuils.tmin, seuils.tmax, seuils.jours), source: 'simulation' }
    }
    if (prev === undefined) return { jours: [], episode: null, source: 'chargement' }
    if (prev === null) return { jours: [], episode: null, source: 'indisponible' }
    return {
      jours: prev.jours,
      episode: detecterCanicule(prev.jours, seuils.tmin, seuils.tmax, seuils.jours),
      source: 'prevision',
      libelleSource: prev.source,
      date: prev.date,
    }
  }, [simulee, prev, seuils.tmin, seuils.tmax, seuils.jours])
}
