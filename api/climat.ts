/**
 * GET /api/climat?lat=48.8695&lon=2.4311
 * Projections climatiques à l'adresse avec l'API Climat d'Open-Meteo (modèles CMIP6 HighResMIP,
 * données corrigées et réduites à ~10 km), gratuite et sans clé.
 * Documentation : https://open-meteo.com/en/docs/climate-api
 *
 * Mêmes indicateurs que le datamining (datamining/03_analyses.py) pour que le direct et le cache concordent :
 *   - 3 des 7 modèles du datamining (européens, haute résolution), températures max. et min. quotidiennes, 2016-2050.
 *     Open-Meteo compte une requête longue comme plusieurs appels (≈ 550 ici contre ≈ 1 300 avec 7 modèles) :
 *     3 modèles laissent de la marge sous la limite gratuite, partagée par les serveurs de Vercel ;
 *   - par an : jours > 35 °C, nuits > 20 °C (Tmin), jours de gel (Tmin < 0 °C), jours ≥ 30 °C, plus longue vague ≥ 30 °C ;
 *   - fenêtres 2025 = 2016-2035, 2030 = 2021-2040, 2050 = 2041-2050 : moyenne par modèle, puis médiane / min / max.
 * La position est arrondie à 0,05° (≈ 5 km, plus fin que la grille de 10 km des données) pour profiter du cache du CDN.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { arrondi, aujourdHui, coordonnees, mediane, recupererJson, repondre, repondreErreur } from './_lib/outils.js'

export const MODELES = ['EC_Earth3P_HR', 'MPI_ESM1_2_XR', 'CMCC_CM2_VHR4'] as const

export const FENETRES: Record<'2025' | '2030' | '2050', [number, number]> = {
  '2025': [2016, 2035],
  '2030': [2021, 2040],
  '2050': [2041, 2050],
}

const INDICATEURS = ['j35', 'n20', 'gel', 'j30', 'vague'] as const
type Indicateur = (typeof INDICATEURS)[number]
type Annuel = Record<Indicateur, number>

/** Indicateurs annuels d'une série quotidienne (années incomplètes ignorées, comme dans le datamining). */
export function indicateursAnnuels(temps: string[], tmax: Array<number | null>, tmin: Array<number | null>): Map<number, Annuel> {
  const parAnnee = new Map<number, { n: number; j35: number; n20: number; gel: number; j30: number; vague: number; serie: number }>()
  for (let i = 0; i < temps.length; i++) {
    const hi = tmax[i]
    const lo = tmin[i]
    if (hi === null || lo === null || hi === undefined || lo === undefined) continue
    const annee = Number(temps[i].slice(0, 4))
    const a = parAnnee.get(annee) ?? { n: 0, j35: 0, n20: 0, gel: 0, j30: 0, vague: 0, serie: 0 }
    a.n++
    if (hi > 35) a.j35++
    if (lo > 20) a.n20++
    if (lo < 0) a.gel++
    if (hi >= 30) {
      a.j30++
      a.serie++
      a.vague = Math.max(a.vague, a.serie)
    } else {
      a.serie = 0
    }
    parAnnee.set(annee, a)
  }
  const res = new Map<number, Annuel>()
  for (const [annee, a] of parAnnee) {
    if (a.n >= 300) res.set(annee, { j35: a.j35, n20: a.n20, gel: a.gel, j30: a.j30, vague: a.vague })
  }
  return res
}

interface ReponseClimat {
  daily?: Record<string, Array<number | null> | string[]> & { time?: string[] }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const c = coordonnees(req)
  if (!c) return repondre(res, 400, { erreur: 'Paramètres attendus : lat et lon.' }, 0)
  const lat = Math.round(c.lat * 20) / 20
  const lon = Math.round(c.lon * 20) / 20
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    start_date: '2016-01-01',
    end_date: '2050-12-31',
    models: MODELES.join(','),
    daily: 'temperature_2m_max,temperature_2m_min',
    timezone: 'Europe/Paris',
  })
  try {
    // Requête lourde (35 ans × 3 modèles) : on laisse un peu plus que les 6 s habituelles.
    const r = await recupererJson<ReponseClimat>(`https://climate-api.open-meteo.com/v1/climate?${params}`, 9000)
    const d = r?.daily
    const temps = (d?.time ?? []) as string[]
    if (!d || !temps.length) throw new Error('réponse sans données quotidiennes')

    const parModele = new Map<string, Map<number, Annuel>>()
    for (const m of MODELES) {
      const hi = d[`temperature_2m_max_${m}`] as Array<number | null> | undefined
      const lo = d[`temperature_2m_min_${m}`] as Array<number | null> | undefined
      if (hi && lo) parModele.set(m, indicateursAnnuels(temps, hi, lo))
    }
    if (!parModele.size) throw new Error('aucun modèle dans la réponse')

    const fenetres: Record<string, Record<string, unknown>> = {}
    for (const [nom, [y0, y1]] of Object.entries(FENETRES)) {
      const moyennes: Record<Indicateur, number[]> = { j35: [], n20: [], gel: [], j30: [], vague: [] }
      for (const annees of parModele.values()) {
        const dansFenetre = [...annees.entries()].filter(([y]) => y >= y0 && y <= y1).map(([, v]) => v)
        if (!dansFenetre.length) continue
        for (const ind of INDICATEURS) moyennes[ind].push(dansFenetre.reduce((s, v) => s + v[ind], 0) / dansFenetre.length)
      }
      const f: Record<string, unknown> = { periode: `${y0}-${y1}` }
      for (const ind of INDICATEURS) {
        f[ind] = { med: arrondi(mediane(moyennes[ind])), min: arrondi(Math.min(...moyennes[ind])), max: arrondi(Math.max(...moyennes[ind])) }
      }
      fenetres[nom] = f
    }

    // Série annuelle médiane (pour une mini-courbe), 2016-2050
    const serie: Array<{ annee: number; j35: number | null; n20: number | null; gel: number | null }> = []
    for (let y = 2016; y <= 2050; y++) {
      const valeurs = [...parModele.values()].map((m) => m.get(y)).filter((v): v is Annuel => !!v)
      serie.push({
        annee: y,
        j35: arrondi(mediane(valeurs.map((v) => v.j35))),
        n20: arrondi(mediane(valeurs.map((v) => v.n20))),
        gel: arrondi(mediane(valeurs.map((v) => v.gel))),
      })
    }

    repondre(
      res,
      200,
      {
        source: 'Open-Meteo Climate API (CMIP6 HighResMIP, données corrigées)',
        detail: `médiane de ${parModele.size} modèles CMIP6`,
        date: aujourdHui(),
        position: { lat, lon },
        modeles: [...parModele.keys()],
        fenetres,
        serie,
      },
      30 * 86400,
    )
  } catch (e) {
    repondreErreur(res, e, 'Open-Meteo (projections climatiques)')
  }
}
