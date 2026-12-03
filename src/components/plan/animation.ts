/**
 * Petites animations des écrans « Plan et budget » et « Après travaux » :
 * compteurs qui glissent vers leur nouvelle valeur et léger éclat quand un total change.
 * Tout respecte le réglage système « réduire les animations ».
 */
import { useEffect, useRef, useState } from 'react'

/** L'utilisateur a demandé moins d'animations (réglage du système). */
export function prefereMoinsDeMouvement(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

interface OptionsAnimation {
  /** Durée du glissement, en millisecondes. */
  duree?: number
  /** Valeur affichée au tout premier rendu (ex. 0 pour un compteur qui démarre de zéro). */
  depart?: number
  /** Attente avant de démarrer, en millisecondes. */
  delai?: number
}

/**
 * Valeur qui glisse en douceur vers sa cible (courbe « ease-out »).
 * Si la cible change en cours de route, l'animation repart de la valeur affichée : pas de saut.
 */
export function useValeurAnimee(cible: number, { duree = 650, depart, delai = 0 }: OptionsAnimation = {}): number {
  const initiale = depart ?? cible
  const [valeur, setValeur] = useState(initiale)
  const courant = useRef(initiale)

  useEffect(() => {
    const de = courant.current
    if (!Number.isFinite(cible) || !Number.isFinite(de) || de === cible || duree <= 0 || prefereMoinsDeMouvement()) {
      courant.current = cible
      setValeur(cible)
      return
    }
    let raf = 0
    let t0 = -1
    const pas = (t: number) => {
      if (t0 < 0) t0 = t
      const u = Math.min(1, (t - t0) / duree)
      const v = u >= 1 ? cible : de + (cible - de) * (1 - Math.pow(1 - u, 3))
      courant.current = v
      setValeur(v)
      if (u < 1) raf = window.requestAnimationFrame(pas)
    }
    const minuteur = window.setTimeout(() => {
      raf = window.requestAnimationFrame(pas)
    }, delai)
    return () => {
      window.clearTimeout(minuteur)
      window.cancelAnimationFrame(raf)
    }
  }, [cible, duree, delai])

  return valeur
}

/** Vrai pendant un court instant après chaque changement de `cle` (pas au premier affichage). */
export function useEclat(cle: unknown, duree = 900): boolean {
  const [actif, setActif] = useState(false)
  const precedente = useRef(cle)
  useEffect(() => {
    if (Object.is(precedente.current, cle)) return
    precedente.current = cle
    setActif(true)
    const t = window.setTimeout(() => setActif(false), duree)
    return () => window.clearTimeout(t)
  }, [cle, duree])
  return actif
}
