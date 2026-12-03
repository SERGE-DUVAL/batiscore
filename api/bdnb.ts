/**
 * GET /api/bdnb?ban_id=93048_5160_00012
 * Le bâtiment à l'adresse, avec l'API ouverte de la Base de Données Nationale des Bâtiments (CSTB),
 * gratuite, sans clé, avec un quota. Documentation : https://api-portail.bdnb.io (API « open »).
 *   1. rel_batiment_groupe_adresse?cle_interop_adr=eq.<identifiant BAN>  → identifiant du bâtiment
 *   2. batiment_groupe_complet?batiment_groupe_id=eq.<id>&select=…        → année, hauteur, DPE, matériaux, emprise
 * L'emprise (geom_groupe, Lambert-93 en mètres) est recentrée sur son centre : la 3D l'extrude à la hauteur réelle.
 * La forme de la réponse est celle du cache public/data/<id>.json (champ « batiment_adresse »).
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { aujourdHui, recupererJson, repondre, repondreErreur, texteParam } from './_lib/outils.js'

const BASE = 'https://api.bdnb.io/v1/bdnb/donnees'
const COLONNES = [
  'batiment_groupe_id', 'libelle_adr_principale_ban', 'code_commune_insee', 'annee_construction', 'hauteur_mean',
  'nb_niveau', 'nb_log', 'usage_principal_bdnb_open', 'usage_niveau_1_txt', 's_geom_groupe', 'surface_emprise_sol',
  'classe_bilan_dpe', 'mat_mur_txt', 'mat_toit_txt', 'type_vitrage', 'type_energie_chauffage',
  'type_installation_chauffage', 'type_ventilation', 'alea_argile', 'alea_radon', 'longitude', 'latitude', 'geom_groupe',
].join(',')

type Point = [number, number]
interface Geometrie {
  type?: string
  coordinates?: unknown
}

/** Anneau extérieur le plus détaillé, recentré sur la moyenne de ses sommets (comme dans le datamining). */
export function empriseLocale(geom: Geometrie | string | null | undefined): Point[] | null {
  let g = geom
  if (typeof g === 'string') {
    try {
      g = JSON.parse(g) as Geometrie
    } catch {
      return null
    }
  }
  if (!g || typeof g !== 'object') return null
  let anneau: Point[] | undefined
  if (g.type === 'Polygon') anneau = (g.coordinates as Point[][])?.[0]
  else if (g.type === 'MultiPolygon') {
    anneau = ((g.coordinates as Point[][][]) ?? []).map((p) => p[0]).sort((x, y) => y.length - x.length)[0]
  }
  if (!anneau || anneau.length < 3) return null
  const cx = anneau.reduce((s, p) => s + p[0], 0) / anneau.length
  const cy = anneau.reduce((s, p) => s + p[1], 0) / anneau.length
  return anneau.map(([x, y]) => [Math.round((x - cx) * 100) / 100, Math.round((y - cy) * 100) / 100])
}

type Ligne = Record<string, unknown>

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const banId = texteParam(req, 'ban_id')
  if (!banId || !/^[0-9AB]{5}_[0-9a-z]{4,5}_[0-9]{5}[a-z0-9_]*$/i.test(banId)) {
    return repondre(res, 400, { erreur: 'Paramètre attendu : ban_id (identifiant d’adresse BAN, ex. 93048_5160_00012).' }, 0)
  }
  try {
    const rel = await recupererJson<Ligne[]>(`${BASE}/rel_batiment_groupe_adresse?cle_interop_adr=eq.${encodeURIComponent(banId)}&limit=10`)
    const id = rel?.[0]?.batiment_groupe_id
    if (typeof id !== 'string') {
      return repondre(res, 404, { erreur: 'Aucun bâtiment de la BDNB n’est rattaché à cette adresse.', source: 'BDNB (CSTB)' }, 0)
    }
    const lignes = await recupererJson<Ligne[]>(
      `${BASE}/batiment_groupe_complet?batiment_groupe_id=eq.${encodeURIComponent(id)}&select=${COLONNES}&limit=1`,
    )
    const b = lignes?.[0]
    if (!b) return repondre(res, 404, { erreur: 'Bâtiment introuvable dans la BDNB.', source: 'BDNB (CSTB)' }, 0)
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null)
    const txt = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
    repondre(
      res,
      200,
      {
        source: 'BDNB — Base de Données Nationale des Bâtiments (CSTB)',
        date: aujourdHui(),
        id,
        adresse_principale: txt(b.libelle_adr_principale_ban),
        annee: num(b.annee_construction),
        hauteur: num(b.hauteur_mean),
        niveaux: num(b.nb_niveau),
        logements: num(b.nb_log),
        usage: txt(b.usage_principal_bdnb_open) ?? txt(b.usage_niveau_1_txt),
        emprise_m2: num(b.s_geom_groupe) ?? num(b.surface_emprise_sol),
        dpe: txt(b.classe_bilan_dpe),
        murs: txt(b.mat_mur_txt),
        toit: txt(b.mat_toit_txt),
        vitrage: txt(b.type_vitrage),
        chauffage: txt(b.type_energie_chauffage),
        ventilation: txt(b.type_ventilation),
        argile: txt(b.alea_argile),
        radon: txt(b.alea_radon),
        emprise_locale_m: empriseLocale(b.geom_groupe as Geometrie | string | null),
      },
      7 * 86400,
    )
  } catch (e) {
    repondreErreur(res, e, 'La BDNB')
  }
}
