/**
 * Fermeture du bandeau d'alerte canicule, pour la session (sessionStorage).
 * On retient l'épisode fermé : si un autre épisode est annoncé, le bandeau revient.
 */
import { useSyncExternalStore } from 'react'
import type { EtatCanicule } from '../../hooks'

const CLE = 'batiscore-bandeau-canicule-ferme'
const abonnes = new Set<() => void>()

function lire(): string | null {
  try {
    return window.sessionStorage.getItem(CLE)
  } catch {
    return null
  }
}

let ferme: string | null = typeof window === 'undefined' ? null : lire()

function ecrire(v: string | null): void {
  ferme = v
  try {
    if (v === null) window.sessionStorage.removeItem(CLE)
    else window.sessionStorage.setItem(CLE, v)
  } catch {
    // stockage indisponible (navigation privée) : la fermeture vaut pour la page seulement
  }
  abonnes.forEach((f) => f())
}

/** Signature d'un épisode (début, maxima, source). Null s'il n'y a pas d'épisode. */
export function signatureEpisode(c: Pick<EtatCanicule, 'episode' | 'source'>): string | null {
  const e = c.episode
  return e ? `${c.source}|${e.debut}|${e.fin}|${e.tmaxMax}|${e.tminMax}` : null
}

export function fermerBandeauCanicule(signature: string): void {
  ecrire(signature)
}

/** Fait réapparaître le bandeau (par exemple quand on relance la simulation). */
export function reafficherBandeauCanicule(): void {
  if (ferme !== null) ecrire(null)
}

/** Le bandeau de cet épisode a-t-il été fermé pendant la session ? */
export function useBandeauFerme(signature: string | null): boolean {
  const valeur = useSyncExternalStore(
    (f) => {
      abonnes.add(f)
      return () => abonnes.delete(f)
    },
    () => ferme,
    () => null,
  )
  return signature !== null && valeur === signature
}
