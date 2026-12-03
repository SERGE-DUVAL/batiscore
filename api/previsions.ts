/**
 * GET /api/previsions?lat=48.8695&lon=2.4311[&tmin=21&tmax=31&jours=3]
 * Prévisions à 7 jours d'Open-Meteo (API Forecast), modèle Météo-France (`meteofrance_seamless`),
 * complété par le modèle européen ECMWF (`ecmwf_ifs025`) au-delà de l'échéance couverte par Météo-France.
 * Documentation : https://open-meteo.com/en/docs/meteofrance-api
 *
 * Seuil canicule (cahier § 8 ter, Paris et petite couronne) : au moins 3 jours consécutifs avec
 * Tmin ≥ 21 °C et Tmax ≥ 31 °C. Les seuils sont des paramètres (ils varient selon le département).
 * Les prévisions changent : le CDN les garde 3 heures seulement.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { arrondi, aujourdHui, coordonnees, nombreParam, recupererJson, repondre, repondreErreur } from './_lib/outils.js'

interface ReponsePrevisions {
  daily?: Record<string, Array<number | null>> & { time?: string[] }
}

export interface JourPrevision {
  date: string
  tmax: number | null
  tmin: number | null
  modele: 'Météo-France' | 'ECMWF' | null
}

export interface EpisodeCanicule {
  debut: string
  fin: string
  nbJours: number
  tmaxMax: number
  tminMax: number
}

/** Premier épisode d'au moins `jours` jours consécutifs au-dessus des deux seuils. */
export function detecterCanicule(jours: JourPrevision[], seuilMin = 21, seuilMax = 31, nbJours = 3): EpisodeCanicule | null {
  let debut = -1
  for (let i = 0; i <= jours.length; i++) {
    const j = jours[i]
    const chaud = !!j && j.tmin !== null && j.tmax !== null && j.tmin >= seuilMin && j.tmax >= seuilMax
    if (chaud && debut < 0) debut = i
    if (!chaud && debut >= 0) {
      if (i - debut >= nbJours) {
        const episode = jours.slice(debut, i)
        return {
          debut: episode[0].date,
          fin: episode[episode.length - 1].date,
          nbJours: episode.length,
          tmaxMax: Math.max(...episode.map((x) => x.tmax as number)),
          tminMax: Math.max(...episode.map((x) => x.tmin as number)),
        }
      }
      debut = -1
    }
  }
  return null
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const c = coordonnees(req)
  if (!c) return repondre(res, 400, { erreur: 'Paramètres attendus : lat et lon.' }, 0)
  const seuilMin = nombreParam(req, 'tmin') ?? 21
  const seuilMax = nombreParam(req, 'tmax') ?? 31
  const nbJours = Math.max(1, Math.min(7, Math.round(nombreParam(req, 'jours') ?? 3)))
  const params = new URLSearchParams({
    latitude: String(arrondi(c.lat, 3)),
    longitude: String(arrondi(c.lon, 3)),
    daily: 'temperature_2m_max,temperature_2m_min',
    models: 'meteofrance_seamless,ecmwf_ifs025',
    forecast_days: '7',
    timezone: 'Europe/Paris',
  })
  try {
    const r = await recupererJson<ReponsePrevisions>(`https://api.open-meteo.com/v1/forecast?${params}`)
    const d = r?.daily
    const temps = d?.time ?? []
    if (!d || !temps.length) throw new Error('réponse sans prévisions quotidiennes')
    const serie = (nom: string) => (d[nom] as Array<number | null> | undefined) ?? []
    const mfMax = serie('temperature_2m_max_meteofrance_seamless')
    const mfMin = serie('temperature_2m_min_meteofrance_seamless')
    const ecMax = serie('temperature_2m_max_ecmwf_ifs025')
    const ecMin = serie('temperature_2m_min_ecmwf_ifs025')
    const jours: JourPrevision[] = temps.map((date, i) => {
      const mf = mfMax[i] != null && mfMin[i] != null
      const ec = ecMax[i] != null && ecMin[i] != null
      return {
        date,
        tmax: arrondi(mf ? mfMax[i] : ec ? ecMax[i] : null),
        tmin: arrondi(mf ? mfMin[i] : ec ? ecMin[i] : null),
        modele: mf ? 'Météo-France' : ec ? 'ECMWF' : null,
      }
    })
    repondre(
      res,
      200,
      {
        source: 'Open-Meteo Forecast API (modèle Météo-France, complété par ECMWF)',
        date: aujourdHui(),
        seuils: { tmin: seuilMin, tmax: seuilMax, jours: nbJours },
        jours,
        canicule: detecterCanicule(jours, seuilMin, seuilMax, nbJours),
      },
      3 * 3600,
    )
  } catch (e) {
    repondreErreur(res, e, 'Open-Meteo (prévisions)')
  }
}
