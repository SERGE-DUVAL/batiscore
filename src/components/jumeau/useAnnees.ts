/**
 * Année continue de la barre des années (2025 → 2050) et lecture automatique : le bouton Lecture fait défiler
 * les années en ~10 s ; toucher la barre met la lecture en pause.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ANNEE_MAX, ANNEE_MIN } from '../../three/contrat'
import { quantifierAnnee } from './calculs'

/** Années parcourues par seconde en lecture : 2025 → 2050 en 10 s. */
const VITESSE = (ANNEE_MAX - ANNEE_MIN) / 10

export interface Annees {
  /** Année civile continue, au dixième. */
  annee: number
  /** Changement par l'utilisateur (met la lecture en pause). */
  changer: (v: number) => void
  lecture: boolean
  basculerLecture: () => void
  arreterLecture: () => void
}

export function useAnnees(initiale: number): Annees {
  const [annee, setAnnee] = useState(() => quantifierAnnee(initiale))
  const [lecture, setLecture] = useState(false)
  const derniere = useRef(annee)

  useEffect(() => {
    derniere.current = annee
  }, [annee])

  const changer = useCallback((v: number) => {
    setLecture(false)
    setAnnee(quantifierAnnee(v))
  }, [])
  const basculerLecture = useCallback(() => setLecture((l) => !l), [])
  const arreterLecture = useCallback(() => setLecture(false), [])

  useEffect(() => {
    if (!lecture) return
    // Arrivé en 2050 : on repart de 2025.
    let courant = derniere.current >= ANNEE_MAX - 0.05 ? ANNEE_MIN : derniere.current
    setAnnee(quantifierAnnee(courant))
    let precedent = performance.now()
    let image = 0
    const pas = (t: number) => {
      // Basé sur le temps réel (même si la 3D ralentit les images), borné pour éviter un saut au retour sur l’onglet.
      const dt = Math.min(0.25, Math.max(0, (t - precedent) / 1000))
      precedent = t
      courant = Math.min(ANNEE_MAX, courant + dt * VITESSE)
      setAnnee(quantifierAnnee(courant))
      if (courant >= ANNEE_MAX) {
        setLecture(false)
        return
      }
      image = requestAnimationFrame(pas)
    }
    image = requestAnimationFrame(pas)
    return () => cancelAnimationFrame(image)
  }, [lecture])

  return { annee, changer, lecture, basculerLecture, arreterLecture }
}
