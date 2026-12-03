/**
 * Chargement des vraies données (cahier § 4 bis).
 *
 * - Toutes les requêtes passent par les fonctions serverless /api/* (délai maximal ~6 s).
 * - Mode secours : pour les 3 adresses de démo, le cache public/data/<id>.json (vraies réponses enregistrées par
 *   `npm run datamining`) est lu d'abord ; si une API ne répond pas, on garde le cache, sans bruit, avec le badge
 *   « données en cache du JJ/MM ».
 * - Les projections climatiques des adresses de démo viennent toujours du cache (7 modèles CMIP6, calcul lourd).
 * - Adresse inconnue : vraies données si possible ; ce qui manque garde les valeurs simulées (badge « Simulé »).
 * Aucune fonction de ce fichier ne lève d'erreur : la démo ne doit jamais tomber en panne à cause d'une API.
 */
import type { IdImmeuble } from '../types'
import type {
  BatimentBdnb,
  Climat,
  DonneesCache,
  DonneesReelles,
  Dvf,
  Georisques,
  OrigineBloc,
  Previsions,
  SuggestionAdresse,
} from './types'

const DELAI_MS = 6000

/**
 * Développement uniquement : `VITE_SANS_API=1 npx vite` lit les vraies données dans le cache sans interroger
 * Géorisques, la BDNB, DVF ni Open-Meteo (pour ne pas épuiser leurs quotas pendant les tests).
 */
const SANS_API = import.meta.env.VITE_SANS_API === '1'

async function lireJson<T>(url: string, delaiMs = DELAI_MS, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController()
  const minuteur = setTimeout(() => ctrl.abort(), delaiMs)
  try {
    const r = await fetch(url, { ...init, signal: ctrl.signal, headers: { Accept: 'application/json', ...(init?.headers ?? {}) } })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const type = r.headers.get('content-type') ?? ''
    if (!type.includes('json')) throw new Error('réponse non JSON') // ex. `vite preview` sans fonctions /api
    return (await r.json()) as T
  } finally {
    clearTimeout(minuteur)
  }
}

/** URL d'une fonction serverless : /api/<nom>?… */
export function urlApi(nom: string, params: Record<string, string | number | null | undefined> = {}): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  const s = q.toString()
  return `/api/${nom}${s ? `?${s}` : ''}`
}

/** Fichier de cache d'une adresse de démo (null s'il est absent). */
export async function chargerCache(id: IdImmeuble): Promise<DonneesCache | null> {
  try {
    return await lireJson<DonneesCache>(`${import.meta.env.BASE_URL}data/${id}.json`, 10000)
  } catch {
    return null
  }
}

/** Suggestions d'adresses (Base Adresse Nationale). Liste vide si l'API ne répond pas. */
export async function suggererAdresses(q: string, limit = 5): Promise<SuggestionAdresse[]> {
  if (q.trim().length < 3) return []
  try {
    const r = await lireJson<{ suggestions?: SuggestionAdresse[] }>(urlApi('adresse', { q, limit }), 4000)
    return r.suggestions ?? []
  } catch {
    return []
  }
}

/** Prévisions à 7 jours (alerte canicule). null si l'API ne répond pas. */
export async function chargerPrevisions(lat: number, lon: number, seuils: { tmin: number; tmax: number; jours: number }): Promise<Previsions | null> {
  if (SANS_API) return null
  try {
    return await lireJson<Previsions>(urlApi('previsions', { lat, lon, tmin: seuils.tmin, tmax: seuils.tmax, jours: seuils.jours }))
  } catch {
    return null
  }
}

async function tenter<T>(f: () => Promise<T>): Promise<T | null> {
  if (SANS_API) return null
  try {
    return await f()
  } catch {
    return null
  }
}

function aujourdhui(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Étapes affichées sur l'écran de chargement. */
export type EtapeChargement = 'adresse' | 'georisques' | 'climat' | 'batiment' | 'prix'
export type EtatEtape = 'en_cours' | 'reel' | 'cache' | 'simule'

export interface OptionsChargement {
  id: IdImmeuble
  /** Adresse de démo reconnue (cache disponible). */
  connue: boolean
  /** Adresse géocodée choisie dans les suggestions (ou null). */
  adresse: SuggestionAdresse | null
  /** Texte tapé, géocodé ici si aucune suggestion n'a été choisie. */
  saisie?: string
  onEtape?: (etape: EtapeChargement, etat: EtatEtape) => void
}

/** Rassemble toutes les vraies données disponibles pour une adresse. Ne lève jamais d'erreur. */
export async function chargerDonneesReelles(o: OptionsChargement): Promise<DonneesReelles> {
  const signaler = o.onEtape ?? (() => {})
  const indisponibles: string[] = []
  const cache = o.connue ? await chargerCache(o.id) : null
  const dateCache = (cle: keyof DonneesCache['dates']) => cache?.dates?.[cle] ?? cache?.date_extraction ?? ''

  // 1. Adresse
  signaler('adresse', 'en_cours')
  let adresse = o.adresse
  if (!adresse && o.saisie && !o.connue) {
    adresse = (await suggererAdresses(o.saisie, 1))[0] ?? null
  }
  if (!adresse && cache) {
    const g = cache.geocodage
    const [voie, reste] = g.label.split(/ (?=\d{5} )/)
    adresse = {
      label: g.label,
      voie: voie ?? g.label,
      codePostal: reste?.slice(0, 5) ?? '',
      commune: cache.commune?.nom ?? '',
      insee: g.insee,
      departement: g.insee.startsWith('97') ? g.insee.slice(0, 3) : g.insee.slice(0, 2),
      lat: g.lat,
      lon: g.lon,
      banId: g.ban_id,
      type: 'housenumber',
      score: g.score,
    }
  }
  signaler('adresse', adresse ? (o.adresse ? 'reel' : cache ? 'cache' : 'reel') : 'simule')
  if (!adresse) indisponibles.push('Base Adresse Nationale')

  const origineReelle = (source: string, detail?: string): OrigineBloc => ({ type: 'reel', source, date: aujourdhui(), detail })
  const origineCache = (source: string, cle: keyof DonneesCache['dates'], detail?: string): OrigineBloc => ({
    type: 'cache',
    source,
    date: dateCache(cle),
    detail,
  })

  // 2. Les autres sources, en parallèle
  signaler('georisques', 'en_cours')
  signaler('climat', 'en_cours')
  signaler('batiment', 'en_cours')
  signaler('prix', 'en_cours')
  const lat = adresse?.lat
  const lon = adresse?.lon
  const insee = adresse?.insee

  const pGeorisques = (async () => {
    const live = lat !== undefined ? await tenter(() => lireJson<Georisques>(urlApi('georisques', { lat, lon, insee }))) : null
    if (live && live.argile !== undefined) {
      // On garde l'analyse « sécheresses et étés secs » du datamining, que l'API ne calcule pas.
      const lien = cache?.georisques?.catnat?.lien_climat
      const catnat = live.catnat ? { ...live.catnat, ...(lien ? { lien_climat: lien } : {}) } : (cache?.georisques?.catnat ?? null)
      signaler('georisques', 'reel')
      return { ...live, catnat, origine: origineReelle('Géorisques (BRGM)') }
    }
    indisponibles.push('Géorisques')
    if (cache?.georisques) {
      signaler('georisques', 'cache')
      return { ...cache.georisques, origine: origineCache('Géorisques (BRGM)', 'georisques') }
    }
    signaler('georisques', 'simule')
    return null
  })()

  const pClimat = (async () => {
    if (cache?.climat) {
      signaler('climat', 'cache')
      return {
        ...cache.climat,
        origine: origineCache('Open-Meteo, modèles CMIP6', 'climat', `médiane de ${cache.climat.modeles?.length ?? 7} modèles CMIP6`),
      }
    }
    const live = lat !== undefined ? await tenter(() => lireJson<Climat>(urlApi('climat', { lat, lon }), 11000)) : null
    if (live?.fenetres) {
      signaler('climat', 'reel')
      return { ...live, origine: origineReelle('Open-Meteo, modèles CMIP6', live.detail) }
    }
    indisponibles.push('Open-Meteo (climat futur)')
    signaler('climat', 'simule')
    return null
  })()

  const pBatiment = (async () => {
    const banId = adresse?.banId
    const live = banId ? await tenter(() => lireJson<BatimentBdnb>(urlApi('bdnb', { ban_id: banId }))) : null
    if (live?.id) {
      signaler('batiment', 'reel')
      return { ...live, origine: origineReelle('BDNB (CSTB)') }
    }
    indisponibles.push('BDNB')
    if (cache?.batiment_adresse) {
      signaler('batiment', 'cache')
      return { ...cache.batiment_adresse, origine: origineCache('BDNB (CSTB)', 'bdnb') }
    }
    signaler('batiment', 'simule')
    return null
  })()

  const pDvf = (async () => {
    const live = insee ? await tenter(() => lireJson<Dvf>(urlApi('dvf', { insee, lat, lon }), 9000)) : null
    if (live?.prix_m2_median_commune) {
      signaler('prix', 'reel')
      // Le détail par année et la « valeur verte » viennent du datamining (cache) quand il existe.
      return {
        ...(cache?.dvf ?? {}),
        ...live,
        origine: origineReelle('DVF (DGFiP / data.gouv.fr)', `ventes ${live.annee_reference}`),
      }
    }
    indisponibles.push('DVF')
    if (cache?.dvf) {
      signaler('prix', 'cache')
      return { ...cache.dvf, origine: origineCache('DVF (DGFiP / data.gouv.fr)', 'dvf', `ventes ${cache.dvf.annee_reference}`) }
    }
    signaler('prix', 'simule')
    return null
  })()

  const [georisques, climat, batiment, dvf] = await Promise.all([pGeorisques, pClimat, pBatiment, pDvf])
  return { adresse, georisques, climat, batiment, dvf, cache, indisponibles }
}
