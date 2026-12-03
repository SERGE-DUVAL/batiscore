/**
 * Nombre animé (compteurs de votes en tantièmes, adhésions au Pacte) : il glisse de sa valeur précédente
 * vers la nouvelle, avec un ralenti en fin de course. Respecte « réduire les animations ».
 */
import { useEffect, useRef, useState } from 'react'
import { nombre } from '../../format'
import { cx } from '../../ui'

function animationsReduites(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** Valeur animée qui rejoint `cible` en `dureeMs` (départ de 0 au premier affichage). */
export function useNombreAnime(cible: number, dureeMs = 1200, depart = 0): number {
  const sure = Number.isFinite(cible) ? cible : 0
  const [valeur, setValeur] = useState(depart)
  const courant = useRef(depart)
  useEffect(() => {
    if (animationsReduites()) {
      courant.current = sure
      setValeur(sure)
      return
    }
    const de = courant.current
    if (Math.abs(de - sure) < 1e-6) return
    const t0 = performance.now()
    let image = 0
    const pas = (t: number) => {
      const p = Math.min(1, (t - t0) / dureeMs)
      const v = de + (sure - de) * (1 - Math.pow(1 - p, 3))
      courant.current = v
      setValeur(v)
      if (p < 1) image = requestAnimationFrame(pas)
    }
    image = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(image)
  }, [sure, dureeMs])
  return valeur
}

export function NombreAnime({
  valeur,
  format = (v: number) => nombre(v),
  className,
  duree = 1200,
}: {
  valeur: number
  format?: (v: number) => string
  className?: string
  duree?: number
}) {
  const v = useNombreAnime(valeur, duree)
  return <span className={cx('tabular-nums', className)}>{format(v)}</span>
}
