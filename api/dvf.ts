/**
 * GET /api/dvf?insee=93048[&lat=48.8695&lon=2.4311]
 * Prix réel de l'immobilier : ventes d'appartements de la commune, fichiers « DVF géolocalisées »
 * publiés par Etalab sur data.gouv.fr (gratuit, sans clé).
 * Documentation : https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees/
 * Fichier : https://files.data.gouv.fr/geo-dvf/latest/csv/<année>/communes/<département>/<insee>.csv
 *
 * Même nettoyage que le datamining : ventes d'un seul appartement (avec ou sans dépendance), surface ≥ 9 m²,
 * prix entre 1 000 et 25 000 €/m², valeurs aberrantes retirées par la méthode IQR.
 * Résultat : prix médian au m² de la commune et, si la position est donnée, dans un rayon de 1 km.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { ErreurSource, arrondi, aujourdHui, codeInsee, coordonnees, distanceM, mediane, recupererTexte, repondre, repondreErreur } from './_lib/outils.js'

/** Découpe une ligne CSV (gère les champs entre guillemets). */
function decouper(ligne: string): string[] {
  const champs: string[] = []
  let courant = ''
  let guillemets = false
  for (let i = 0; i < ligne.length; i++) {
    const ch = ligne[i]
    if (guillemets) {
      if (ch === '"' && ligne[i + 1] === '"') {
        courant += '"'
        i++
      } else if (ch === '"') guillemets = false
      else courant += ch
    } else if (ch === '"') guillemets = true
    else if (ch === ',') {
      champs.push(courant)
      courant = ''
    } else courant += ch
  }
  champs.push(courant)
  return champs
}

interface Vente {
  prixM2: number
  lat: number
  lon: number
}

/** Ventes d'appartements exploitables d'un fichier DVF géolocalisé. */
export function ventesAppartements(csv: string): Vente[] {
  const lignes = csv.split(/\r?\n/).filter(Boolean)
  if (lignes.length < 2) return []
  const entete = decouper(lignes[0])
  const col = (nom: string) => entete.indexOf(nom)
  const iId = col('id_mutation')
  const iNature = col('nature_mutation')
  const iValeur = col('valeur_fonciere')
  const iType = col('type_local')
  const iSurface = col('surface_reelle_bati')
  const iLon = col('longitude')
  const iLat = col('latitude')
  if ([iId, iNature, iValeur, iType, iSurface].some((i) => i < 0)) return []

  const mutations = new Map<string, { types: string[]; appart?: string[] }>()
  for (let k = 1; k < lignes.length; k++) {
    const c = decouper(lignes[k])
    if (c[iNature] !== 'Vente') continue
    const m = mutations.get(c[iId]) ?? { types: [] }
    const type = c[iType]
    if (type) m.types.push(type)
    if (type === 'Appartement' && !m.appart) m.appart = c
    mutations.set(c[iId], m)
  }
  const ventes: Vente[] = []
  for (const m of mutations.values()) {
    const nbAppart = m.types.filter((t) => t === 'Appartement').length
    if (nbAppart !== 1 || !m.types.every((t) => t === 'Appartement' || t === 'Dépendance') || !m.appart) continue
    const surface = Number(m.appart[iSurface])
    const valeur = Number(m.appart[iValeur])
    if (!(surface >= 9) || !(valeur >= 15000)) continue
    const prixM2 = valeur / surface
    if (prixM2 < 1000 || prixM2 > 25000) continue
    ventes.push({ prixM2, lat: Number(m.appart[iLat]), lon: Number(m.appart[iLon]) })
  }
  // Valeurs aberrantes : méthode IQR
  const tri = ventes.map((v) => v.prixM2).sort((x, y) => x - y)
  if (tri.length >= 8) {
    const q = (p: number) => {
      const pos = (tri.length - 1) * p
      const b = Math.floor(pos)
      return tri[b] + (tri[Math.min(b + 1, tri.length - 1)] - tri[b]) * (pos - b)
    }
    const q1 = q(0.25)
    const q3 = q(0.75)
    const iqr = q3 - q1
    return ventes.filter((v) => v.prixM2 >= q1 - 1.5 * iqr && v.prixM2 <= q3 + 1.5 * iqr)
  }
  return ventes
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const insee = codeInsee(req)
  if (!insee) return repondre(res, 400, { erreur: 'Paramètre attendu : insee (code commune à 5 caractères).' }, 0)
  const c = coordonnees(req)
  const departement = insee.startsWith('97') ? insee.slice(0, 3) : insee.slice(0, 2)
  const anneeCourante = new Date().getFullYear()
  // Les fichiers sont publiés deux fois par an, avec quelques mois de retard : on essaie les années récentes.
  const annees = [anneeCourante - 1, anneeCourante - 2, anneeCourante - 3]
  let derniereErreur: unknown = null
  for (const annee of annees) {
    const url = `https://files.data.gouv.fr/geo-dvf/latest/csv/${annee}/communes/${departement}/${insee}.csv`
    try {
      const ventes = ventesAppartements(await recupererTexte(url, 8000))
      if (ventes.length < 5) {
        derniereErreur = new ErreurSource(url, 404, 'trop peu de ventes')
        continue
      }
      const proches = c ? ventes.filter((v) => Number.isFinite(v.lat) && distanceM(c.lat, c.lon, v.lat, v.lon) <= 1000) : []
      const medProches = proches.length >= 5 ? mediane(proches.map((v) => v.prixM2)) : null
      return repondre(
        res,
        200,
        {
          source: 'DVF géolocalisées (DGFiP, Etalab / data.gouv.fr)',
          date: aujourdHui(),
          annee_reference: annee,
          prix_m2_median_commune: arrondi(mediane(ventes.map((v) => v.prixM2)), -1),
          n_commune: ventes.length,
          prix_m2_median_1km: medProches === null ? null : arrondi(medProches, -1),
          n_1km: proches.length,
        },
        7 * 86400,
      )
    } catch (e) {
      derniereErreur = e
      if (!(e instanceof ErreurSource && e.statut === 404)) break
    }
  }
  if (derniereErreur instanceof ErreurSource && derniereErreur.statut === 404) {
    return repondre(res, 404, { erreur: 'Pas assez de ventes d’appartements publiées pour cette commune.', source: 'DVF' }, 0)
  }
  repondreErreur(res, derniereErreur, 'DVF (data.gouv.fr)')
}
