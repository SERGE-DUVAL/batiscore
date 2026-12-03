/**
 * Outils du jumeau 3D réaliste : courbes d'animation, transitions sans allocation dans useFrame,
 * générateur pseudo-aléatoire déterministe (la scène est identique à chaque chargement).
 */
import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import * as THREE from 'three'
import type { Scenario } from '../../types'

/**
 * Ambiance de la scène : un des quatre scénarios climatiques, ou « neutre » (beau temps, sans effet climatique)
 * pour les rendus « normal » et « état de l'immeuble ».
 */
export type Ambiance = Scenario | 'neutre'

/** Durée de la transition « avant → après travaux » (cahier § 6.4). */
export const DUREE_TRAVAUX = 1

export function borne01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x
}

/** Courbe douce (smoothstep). */
export function lisse(t: number): number {
  const u = borne01(t)
  return u * u * (3 - 2 * u)
}

/** Sortie amortie (ease-out cubic). */
export function sortieDouce(t: number): number {
  const u = borne01(t)
  return 1 - (1 - u) * (1 - u) * (1 - u)
}

/** Léger rebond en fin de course (apparition des arbres, des lames…). */
export function rebond(t: number): number {
  const u = borne01(t)
  const c1 = 1.5
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2)
}

/** Fenêtre de progression décalée : utile pour faire apparaître des éléments les uns après les autres. */
export function decale(p: number, debut: number, fin: number): number {
  return borne01((p - debut) / Math.max(1e-6, fin - debut))
}

/**
 * Valeur qui rejoint `cible` à vitesse constante en `duree` secondes.
 * Sans valeur initiale, elle démarre directement sur la cible (pas d'animation au montage).
 */
export function useProgression(cible: number, duree = DUREE_TRAVAUX, initiale?: number): RefObject<number> {
  const v = useRef<number>(initiale ?? cible)
  useFrame((_, dt) => {
    const c = v.current
    if (c === cible) return
    const pas = Math.min(dt, 0.1) / Math.max(0.001, duree)
    v.current = c < cible ? Math.min(cible, c + pas) : Math.max(cible, c - pas)
  })
  return v
}

/** Lissage exponentiel d'une valeur continue (intensités qui suivent la frise des années). */
export function useLissage(cible: number, vitesse = 3, initiale?: number): RefObject<number> {
  const v = useRef<number>(initiale ?? cible)
  useFrame((_, dt) => {
    const c = v.current
    if (c === cible) return
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * vitesse)
    const n = c + (cible - c) * k
    v.current = Math.abs(n - cible) < 1e-4 ? cible : n
  })
  return v
}

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
export function alea(graine: number): () => number {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Couleur three.js à partir d'un code hexadécimal (espace sRGB → linéaire). */
export function couleur(hex: string): THREE.Color {
  return new THREE.Color(hex)
}

let filtreInstalle = false

/**
 * three r183+ signale « THREE.Clock: This module has been deprecated » à chaque création de canvas
 * (horloge interne de @react-three/fiber). Ce message de dépendance n'apporte rien pendant la démo :
 * on le filtre, et on laisse passer tous les autres messages.
 */
export function filtrerAvertissementsThree(): void {
  if (filtreInstalle) return
  filtreInstalle = true
  const precedent = THREE.getConsoleFunction()
  THREE.setConsoleFunction((type, message, ...params) => {
    if (type === 'warn' && typeof message === 'string' && message.includes('Clock: This module has been deprecated')) return
    if (precedent) {
      precedent(type, message, ...params)
      return
    }
    if (type === 'error') console.error(message, ...params)
    else if (type === 'warn') console.warn(message, ...params)
    else console.log(message, ...params)
  })
}
