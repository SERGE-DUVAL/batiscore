/**
 * GET /api/adresse?q=12 rue des Lilas Montreuil&limit=5
 * Autocomplétion et géocodage avec la Base Adresse Nationale (Géoplateforme IGN, gratuite, sans clé).
 * Documentation : https://geoservices.ign.fr/documentation/services/services-geoplateforme/geocodage
 * Secours : l'ancienne API Adresse (api-adresse.data.gouv.fr), même format GeoJSON.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { aujourdHui, nombreParam, recupererJson, repondre, repondreErreur, texteParam } from './_lib/outils.js'

interface ProprietesBan {
  label?: string
  score?: number
  housenumber?: string
  id?: string
  name?: string
  postcode?: string
  citycode?: string
  city?: string
  context?: string
  type?: string
  street?: string
}
interface ReponseBan {
  features?: Array<{ geometry?: { coordinates?: [number, number] }; properties?: ProprietesBan }>
}

export interface SuggestionAdresse {
  label: string
  /** Numéro et voie, ex. « 12 Rue des Lilas ». */
  voie: string
  codePostal: string
  commune: string
  insee: string
  departement: string
  lat: number
  lon: number
  /** Identifiant BAN (clé d'interopérabilité), utilisé pour retrouver le bâtiment dans la BDNB. */
  banId: string
  type: string
  score: number
}

function departementDe(insee: string, contexte?: string): string {
  const c = contexte?.split(',')[0]?.trim()
  if (c) return c
  return insee.startsWith('97') ? insee.slice(0, 3) : insee.slice(0, 2)
}

function normaliser(r: ReponseBan | null): SuggestionAdresse[] {
  return (r?.features ?? [])
    .map((f) => {
      const p = f.properties ?? {}
      const [lon, lat] = f.geometry?.coordinates ?? [NaN, NaN]
      const insee = p.citycode ?? ''
      return {
        label: p.label ?? '',
        voie: p.name ?? p.label ?? '',
        codePostal: p.postcode ?? '',
        commune: p.city ?? '',
        insee,
        departement: departementDe(insee, p.context),
        lat,
        lon,
        banId: p.id ?? '',
        type: p.type ?? '',
        score: Math.round((p.score ?? 0) * 1000) / 1000,
      }
    })
    .filter((s) => s.label && Number.isFinite(s.lat) && Number.isFinite(s.lon))
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const q = texteParam(req, 'q')
  if (!q || q.length < 3) {
    return repondre(res, 400, { erreur: 'Tapez au moins 3 caractères (paramètre q).' }, 0)
  }
  const limit = Math.min(10, Math.max(1, Math.round(nombreParam(req, 'limit') ?? 5)))
  const params = new URLSearchParams({ q: q.slice(0, 200), limit: String(limit) })
  const urlGeoplateforme = `https://data.geopf.fr/geocodage/search?${params}&index=address`
  const urlSecours = `https://api-adresse.data.gouv.fr/search/?${params}`
  try {
    let source = 'Base Adresse Nationale (Géoplateforme IGN)'
    let r: ReponseBan | null
    try {
      r = await recupererJson<ReponseBan>(urlGeoplateforme)
    } catch {
      r = await recupererJson<ReponseBan>(urlSecours)
      source = 'Base Adresse Nationale (api-adresse.data.gouv.fr)'
    }
    repondre(res, 200, { suggestions: normaliser(r), source, date: aujourdHui() }, 7 * 86400)
  } catch (e) {
    repondreErreur(res, e, 'La Base Adresse Nationale')
  }
}
