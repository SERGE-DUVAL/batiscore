/**
 * Outils communs aux fonctions serverless /api/* (Vercel, Node 22).
 * Les fichiers du dossier _lib ne deviennent pas des routes (préfixe « _ »).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'

/** Identifiant générique envoyé aux API publiques (aucune donnée personnelle). */
export const USER_AGENT = 'BatiScore/1.0 (application de demonstration pedagogique)'

/** Délai maximal d'un appel à une API publique (cahier des charges § 4 bis). */
export const DELAI_MS = 6000

/** Erreur d'une source externe : HTTP en échec, délai dépassé ou réponse illisible. */
export class ErreurSource extends Error {
  url: string
  statut: number
  constructor(url: string, statut: number, message?: string) {
    super(message ?? `La source a répondu ${statut}`)
    this.url = url
    this.statut = statut
  }
}

export function texteParam(req: VercelRequest, nom: string): string | undefined {
  const v = req.query?.[nom]
  const brut = Array.isArray(v) ? v[0] : v
  if (typeof brut !== 'string') return undefined
  const t = brut.trim()
  return t.length ? t : undefined
}

export function nombreParam(req: VercelRequest, nom: string): number | undefined {
  const t = texteParam(req, nom)
  if (t === undefined) return undefined
  const n = Number(t.replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}

/** Latitude / longitude valides pour la France (métropole et outre-mer). */
export function coordonnees(req: VercelRequest): { lat: number; lon: number } | null {
  const lat = nombreParam(req, 'lat')
  const lon = nombreParam(req, 'lon')
  if (lat === undefined || lon === undefined) return null
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null
  return { lat, lon }
}

export function codeInsee(req: VercelRequest): string | undefined {
  const c = texteParam(req, 'insee')
  return c && /^(\d{5}|2[AB]\d{3})$/i.test(c) ? c.toUpperCase() : undefined
}

async function appeler(url: string, accept: string, delaiMs: number, entetes?: Record<string, string>): Promise<Response> {
  let r: Response
  try {
    r = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: accept, ...entetes },
      signal: AbortSignal.timeout(delaiMs),
      redirect: 'follow',
    })
  } catch (e) {
    const nom = (e as Error)?.name
    throw new ErreurSource(url, nom === 'TimeoutError' || nom === 'AbortError' ? 504 : 502, `Source injoignable (${nom ?? 'erreur réseau'})`)
  }
  if (!r.ok) throw new ErreurSource(url, r.status)
  return r
}

/** GET JSON avec délai. Un corps vide renvoie null (cas de l'API Géorisques « argiles » hors zone). */
export async function recupererJson<T = unknown>(url: string, delaiMs = DELAI_MS, entetes?: Record<string, string>): Promise<T | null> {
  const r = await appeler(url, 'application/json', delaiMs, entetes)
  const texte = await r.text()
  if (!texte.trim()) return null
  try {
    return JSON.parse(texte) as T
  } catch {
    throw new ErreurSource(url, 502, 'Réponse illisible (JSON attendu)')
  }
}

export async function recupererTexte(url: string, delaiMs = DELAI_MS): Promise<string> {
  const r = await appeler(url, 'text/csv, text/plain, */*', delaiMs)
  return r.text()
}

/**
 * Réponse JSON. Les succès sont mis en cache 24 h par le CDN de Vercel (les mêmes questions
 * ne re-sollicitent pas les API publiques) ; les erreurs ne sont jamais mises en cache.
 */
export function repondre(res: VercelResponse, statut: number, corps: unknown, cacheSecondes = 86400): void {
  if (statut === 200 && cacheSecondes > 0) {
    res.setHeader('Cache-Control', `public, max-age=300, s-maxage=${cacheSecondes}, stale-while-revalidate=${cacheSecondes * 7}`)
  } else {
    res.setHeader('Cache-Control', 'no-store')
  }
  res.status(statut).json(corps)
}

export function repondreErreur(res: VercelResponse, e: unknown, source: string): void {
  const statut = e instanceof ErreurSource ? (e.statut === 429 ? 429 : e.statut === 504 ? 504 : 502) : 500
  const message =
    statut === 429
      ? `${source} limite le nombre de requêtes : réessayez plus tard.`
      : statut === 504
        ? `${source} n'a pas répondu à temps.`
        : `${source} est indisponible pour le moment.`
  repondre(res, statut, { erreur: message, source }, 0)
}

export function aujourdHui(): string {
  return new Date().toISOString().slice(0, 10)
}

export function mediane(valeurs: number[]): number | null {
  const v = valeurs.filter((x) => Number.isFinite(x)).sort((x, y) => x - y)
  if (!v.length) return null
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}

export function arrondi(x: number | null | undefined, decimales = 1): number | null {
  if (x === null || x === undefined || !Number.isFinite(x)) return null
  if (decimales < 0) {
    const pas = 10 ** -decimales // arrondi à la dizaine, à la centaine…
    return Math.round(x / pas) * pas
  }
  const f = 10 ** decimales
  return Math.round(x * f) / f
}

/** Distance approchée en mètres (projection équirectangulaire, suffisante à l'échelle d'une commune). */
export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const k = 111_320
  const dx = (lon2 - lon1) * k * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180))
  const dy = (lat2 - lat1) * 110_540
  return Math.sqrt(dx * dx + dy * dy)
}

/** Lit le corps JSON d'une requête POST (Vercel le fournit déjà analysé ; on accepte aussi du texte). */
export function corpsJson<T>(req: VercelRequest): T | null {
  const b = req.body as unknown
  if (!b) return null
  if (typeof b === 'string') {
    try {
      return JSON.parse(b) as T
    } catch {
      return null
    }
  }
  return b as T
}
