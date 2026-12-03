/**
 * Largeur d'un élément en pixels CSS, mise à jour quand il change de taille (graphiques SVG en pixels réels :
 * le texte garde la même taille sur mobile et sur ordinateur).
 */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

export function useLargeur<T extends HTMLElement>(initiale = 600): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null)
  const [largeur, setLargeur] = useState(initiale)
  // useLayoutEffect : la vraie largeur est connue avant le premier affichage (pas de saut).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const mesurer = () => {
      const l = el.getBoundingClientRect().width
      if (l > 0) setLargeur((ancienne) => (Math.abs(ancienne - l) > 0.5 ? l : ancienne))
    }
    mesurer()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', mesurer)
      return () => window.removeEventListener('resize', mesurer)
    }
    const obs = new ResizeObserver(mesurer)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return [ref, largeur]
}
