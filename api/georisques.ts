/**
 * GET /api/georisques?lat=48.8695&lon=2.4311&insee=93048
 * Géologie et risques de l'adresse avec l'API Géorisques v1 (BRGM / ministère de la Transition écologique),
 * gratuite et sans clé. Documentation : https://www.georisques.gouv.fr/doc-api
 *   - /rga?latlon=LON,LAT                    exposition au retrait-gonflement des argiles (corps vide hors zone)
 *   - /gaspar/catnat?code_insee=…            arrêtés de catastrophe naturelle de la commune (pagination)
 *   - /gaspar/risques, /radon, /zonage_sismique, /mvt et /cavites (rayon 1 km)
 * Chaque appel est indépendant : une réponse partielle vaut mieux que rien (les champs absents sont listés).
 * La forme de la réponse est celle du cache public/data/<id>.json (champ « georisques »).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { aujourdHui, codeInsee, coordonnees, recupererJson, repondre, repondreErreur } from './_lib/outils.js'

const BASE = 'https://georisques.gouv.fr/api/v1'

interface Page<T> {
  results?: number
  total_pages?: number
  data?: T[]
}
interface ArreteBrut {
  code_national_catnat?: string
  date_debut_evt?: string
  date_fin_evt?: string
  date_publication_arrete?: string
  date_publication_jo?: string
  libelle_risque_jo?: string
}

/** « 23/07/1988 » → « 1988-07-23 ». */
function dateIso(d?: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d ?? '')
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null
}

function niveauArgile(rga: { codeExposition?: string | number } | null): 'nul' | 'faible' | 'moyen' | 'fort' | null {
  if (rga === null) return 'nul' // corps vide : le point n'est pas dans une zone d'exposition connue
  const code = String(rga.codeExposition ?? '')
  return ({ '3': 'fort', '2': 'moyen', '1': 'faible', '0': 'nul' } as const)[code as '0' | '1' | '2' | '3'] ?? null
}

async function toutesLesPages<T>(url: string, maxPages = 6): Promise<T[]> {
  const lignes: T[] = []
  for (let page = 1; page <= maxPages; page++) {
    const p = await recupererJson<Page<T>>(`${url}&page=${page}&page_size=100`)
    lignes.push(...(p?.data ?? []))
    if (!p || page >= (p.total_pages ?? 1)) break
  }
  return lignes
}

export function resumerCatnat(bruts: ArreteBrut[]) {
  const vus = new Set<string>()
  const arretes = bruts
    .filter((a) => {
      const cle = a.code_national_catnat ?? JSON.stringify(a)
      if (vus.has(cle)) return false
      vus.add(cle)
      return true
    })
    .map((a) => {
      const type = a.libelle_risque_jo ?? 'Autre'
      return {
        debut: dateIso(a.date_debut_evt),
        fin: dateIso(a.date_fin_evt),
        arrete: dateIso(a.date_publication_arrete),
        jo: dateIso(a.date_publication_jo),
        type,
        secheresse: /s[ée]cheresse/i.test(type),
        code: a.code_national_catnat ?? '',
      }
    })
    .sort((x, y) => String(x.debut).localeCompare(String(y.debut)))

  const parType: Record<string, number> = {}
  const annees = new Set<number>()
  const parDecennie = new Map<number, { decennie: number; secheresse: number; autres: number }>()
  for (const a of arretes) {
    parType[a.type] = (parType[a.type] ?? 0) + 1
    const debut = a.debut ? Number(a.debut.slice(0, 4)) : NaN
    const fin = a.fin ? Number(a.fin.slice(0, 4)) : debut
    if (Number.isFinite(debut)) {
      const dec = Math.floor(debut / 10) * 10
      const ligne = parDecennie.get(dec) ?? { decennie: dec, secheresse: 0, autres: 0 }
      if (a.secheresse) ligne.secheresse++
      else ligne.autres++
      parDecennie.set(dec, ligne)
      if (a.secheresse) for (let y = debut; y <= Math.min(fin, debut + 5); y++) annees.add(y)
    }
  }
  const secheresse = arretes.filter((a) => a.secheresse).length
  return {
    total: arretes.length,
    secheresse,
    par_type: parType,
    annees_secheresse: [...annees].sort((x, y) => x - y),
    par_decennie: [...parDecennie.values()].sort((x, y) => x.decennie - y.decennie),
    arretes,
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const c = coordonnees(req)
  const insee = codeInsee(req)
  if (!c && !insee) {
    return repondre(res, 400, { erreur: 'Paramètres attendus : lat et lon (et/ou insee).' }, 0)
  }
  const latlon = c ? `${c.lon},${c.lat}` : ''
  const taches = {
    rga: c ? recupererJson<{ codeExposition?: string; exposition?: string }>(`${BASE}/rga?latlon=${latlon}`) : Promise.reject(new Error('sans coordonnées')),
    catnat: insee ? toutesLesPages<ArreteBrut>(`${BASE}/gaspar/catnat?code_insee=${insee}`) : Promise.reject(new Error('sans code INSEE')),
    risques: insee
      ? recupererJson<Page<{ risques_detail?: Array<{ libelle_risque_long?: string }> }>>(`${BASE}/gaspar/risques?code_insee=${insee}`)
      : Promise.reject(new Error('sans code INSEE')),
    radon: insee ? recupererJson<Page<{ classe_potentiel?: string }>>(`${BASE}/radon?code_insee=${insee}`) : Promise.reject(new Error('sans code INSEE')),
    sismicite: insee
      ? recupererJson<Page<{ zone_sismicite?: string }>>(`${BASE}/zonage_sismique?code_insee=${insee}`)
      : Promise.reject(new Error('sans code INSEE')),
    mvt: c ? recupererJson<Page<{ type?: string }>>(`${BASE}/mvt?latlon=${latlon}&rayon=1000&page=1&page_size=100`) : Promise.reject(new Error('sans coordonnées')),
    cavites: c ? recupererJson<Page<unknown>>(`${BASE}/cavites?latlon=${latlon}&rayon=1000&page=1&page_size=100`) : Promise.reject(new Error('sans coordonnées')),
  }
  const noms = Object.keys(taches) as Array<keyof typeof taches>
  const resultats = await Promise.allSettled(noms.map((n) => taches[n]))
  const val = Object.fromEntries(noms.map((n, i) => [n, resultats[i]])) as {
    [K in keyof typeof taches]: PromiseSettledResult<Awaited<(typeof taches)[K]>>
  }
  const manquants = noms.filter((n, i) => resultats[i].status === 'rejected')
  if (manquants.length === noms.length) {
    const premier = resultats.find((r) => r.status === 'rejected') as PromiseRejectedResult
    return repondreErreur(res, premier.reason, 'Géorisques')
  }

  const rga = val.rga.status === 'fulfilled' ? val.rga.value : undefined
  const catnat = val.catnat.status === 'fulfilled' ? resumerCatnat(val.catnat.value) : null
  const risques = val.risques.status === 'fulfilled' ? val.risques.value : null
  const radon = val.radon.status === 'fulfilled' ? val.radon.value : null
  const sism = val.sismicite.status === 'fulfilled' ? val.sismicite.value : null
  const mvt = val.mvt.status === 'fulfilled' ? val.mvt.value : null
  const cav = val.cavites.status === 'fulfilled' ? val.cavites.value : null

  repondre(res, 200, {
    source: 'Géorisques (BRGM / ministère de la Transition écologique)',
    date: aujourdHui(),
    manquants,
    argile: rga === undefined ? null : niveauArgile(rga),
    argile_libelle: rga === undefined ? null : rga === null ? 'Pas d’exposition connue (hors zone)' : (rga.exposition ?? null),
    radon_classe: radon?.data?.[0]?.classe_potentiel ?? null,
    sismicite: sism?.data?.[0]?.zone_sismicite ?? null,
    mvt_1km: mvt ? (mvt.results ?? mvt.data?.length ?? 0) : null,
    mvt_types: mvt ? [...new Set((mvt.data ?? []).map((m) => m.type).filter(Boolean))].sort() : [],
    cavites_1km: cav ? (cav.results ?? cav.data?.length ?? 0) : null,
    risques_commune: (risques?.data?.[0]?.risques_detail ?? []).map((r) => r.libelle_risque_long).filter(Boolean),
    catnat_total: catnat?.total ?? null,
    catnat_secheresse: catnat?.secheresse ?? null,
    catnat,
  })
}
