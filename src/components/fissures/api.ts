/**
 * Appel de l'analyse IA : POST /api/fissure { image, piece } (voir api/fissure.ts).
 * Réponse : { mode: 'ia', largeurMm, orientation, forme, cause, confiance, remarque, gravite, aVerifier,
 * pieceVisible, fissureVisible } ou { mode: 'manuel', raison }.
 * Cette fonction ne lève jamais d'erreur : sans réseau, sans clé ou en cas de réponse inattendue,
 * elle renvoie le mode manuel (la démo continue avec la mesure en 4 clics).
 */
import { urlApi } from '../../donnees/charger'
import { graviteDe, type Gravite, type IdPiece, type OrientationFissure } from './modele'

export interface ResultatIA {
  mode: 'ia'
  largeurMm: number
  orientation: OrientationFissure
  forme: string
  cause: string
  /** De 0 à 1. */
  confiance: number
  remarque: string
  gravite: Gravite
  /** Confiance faible, pièce ou fissure non vue : l'appli propose de vérifier à la main. */
  aVerifier: boolean
  pieceVisible: boolean
  fissureVisible: boolean
}

export interface ResultatManuel {
  mode: 'manuel'
  raison: string
}

export type ResultatAnalyse = ResultatIA | ResultatManuel

const DELAI_MS = 45_000
const ORIENTATIONS_VALIDES: OrientationFissure[] = ['verticale', 'horizontale', 'escalier', 'oblique']

function texte(v: unknown, repli = ''): string {
  return typeof v === 'string' ? v.trim() : repli
}

/** Interprète la réponse de /api/fissure (prudemment : elle peut être incomplète). */
export function lireReponse(r: unknown): ResultatAnalyse {
  const o = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>
  if (o.mode === 'ia' && typeof o.largeurMm === 'number' && Number.isFinite(o.largeurMm)) {
    const largeurMm = Math.max(0, o.largeurMm)
    const confiance = typeof o.confiance === 'number' && Number.isFinite(o.confiance) ? Math.max(0, Math.min(1, o.confiance)) : 0
    const orientation = ORIENTATIONS_VALIDES.includes(o.orientation as OrientationFissure) ? (o.orientation as OrientationFissure) : 'oblique'
    const pieceVisible = o.pieceVisible !== false
    const fissureVisible = o.fissureVisible !== false
    return {
      mode: 'ia',
      largeurMm,
      orientation,
      forme: texte(o.forme),
      cause: texte(o.cause),
      confiance,
      remarque: texte(o.remarque),
      // Le classement suit toujours la règle du cahier, quelle que soit la réponse.
      gravite: graviteDe(largeurMm),
      aVerifier: o.aVerifier === true || confiance < 0.5 || !pieceVisible || !fissureVisible,
      pieceVisible,
      fissureVisible,
    }
  }
  return {
    mode: 'manuel',
    raison: texte(o.raison) || 'L’analyse automatique n’a pas pu aboutir : mesurez la fissure à la main (4 clics).',
  }
}

export async function analyserFissure(image: string, piece: IdPiece, signal?: AbortSignal): Promise<ResultatAnalyse> {
  const ctrl = new AbortController()
  const minuteur = window.setTimeout(() => ctrl.abort(), DELAI_MS)
  const relais = () => ctrl.abort()
  signal?.addEventListener('abort', relais)
  try {
    const r = await fetch(urlApi('fissure'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ image, piece }),
      signal: ctrl.signal,
    })
    const type = r.headers.get('content-type') ?? ''
    if (!type.includes('json')) {
      return { mode: 'manuel', raison: 'Analyse automatique indisponible sur cette version de l’appli : mesurez la fissure à la main (4 clics).' }
    }
    const corps: unknown = await r.json()
    if (!r.ok) {
      const erreur = corps && typeof corps === 'object' ? texte((corps as Record<string, unknown>).erreur) : ''
      return { mode: 'manuel', raison: `${erreur || 'L’analyse automatique a échoué.'} Mesurez la fissure à la main (4 clics).` }
    }
    return lireReponse(corps)
  } catch {
    return {
      mode: 'manuel',
      raison: ctrl.signal.aborted && !signal?.aborted
        ? 'L’analyse automatique a pris trop de temps : mesurez la fissure à la main (4 clics).'
        : 'Pas de connexion pour l’analyse automatique : mesurez la fissure à la main (4 clics).',
    }
  } finally {
    window.clearTimeout(minuteur)
    signal?.removeEventListener('abort', relais)
  }
}
