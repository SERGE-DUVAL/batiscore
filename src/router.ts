/**
 * Navigation par hash (#/diagnostic) : pas de serveur à configurer, et chaque écran a un lien direct
 * (utile pour le QR code de l'affiche des locataires : #/locataires/3B).
 */
import { useSyncExternalStore } from 'react'

export type Route =
  | 'accueil'
  | 'chargement'
  | 'diagnostic'
  | 'jumeau'
  /** Route de travail (non listée dans le stepper) : nouvelle version interactive du jumeau, en construction. */
  | 'jumeau-interactif'
  | 'plan'
  | 'convaincre'
  | 'locataires'
  | 'repartition'
  | 'financement'
  | 'kit-ag'
  | 'apres-travaux'
  | 'fissures'
  | 'canicule'
  | 'donnees'
  | 'assureur'

export const ROUTES: Route[] = [
  'accueil',
  'chargement',
  'diagnostic',
  'jumeau',
  'jumeau-interactif',
  'plan',
  'convaincre',
  'locataires',
  'repartition',
  'financement',
  'kit-ag',
  'apres-travaux',
  'fissures',
  'canicule',
  'donnees',
  'assureur',
]

/** Les étapes du stepper (parcours de la démo, cahier § 7 et critère n° 4). */
export const ETAPES: Array<{ route: Route; libelle: string; court: string }> = [
  { route: 'diagnostic', libelle: 'Diagnostic', court: 'Diag.' },
  { route: 'jumeau', libelle: 'Jumeau 3D', court: '3D' },
  { route: 'plan', libelle: 'Plan & budget', court: 'Plan' },
  { route: 'convaincre', libelle: 'Convaincre', court: 'Convaincre' },
  { route: 'locataires', libelle: 'Locataires', court: 'Locataires' },
  { route: 'repartition', libelle: 'Répartition', court: 'Répartition' },
  { route: 'financement', libelle: 'Financement', court: 'Financement' },
  { route: 'kit-ag', libelle: 'Kit AG', court: 'Kit AG' },
  { route: 'apres-travaux', libelle: 'Après travaux', court: 'Après' },
]

export interface Emplacement {
  route: Route
  /** Morceaux suivant la route : #/locataires/3B → ['3B']. */
  params: string[]
}

function lire(): Emplacement {
  const brut = window.location.hash.replace(/^#\/?/, '')
  const [tete, ...reste] = brut.split('/').filter(Boolean)
  const route = (ROUTES as string[]).includes(tete ?? '') ? (tete as Route) : 'accueil'
  return { route, params: reste.map((p) => decodeURIComponent(p)) }
}

let courant = typeof window === 'undefined' ? { route: 'accueil' as Route, params: [] } : lire()
const abonnes = new Set<() => void>()

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    courant = lire()
    abonnes.forEach((f) => f())
  })
}

/** Écran courant (se met à jour quand le hash change). */
export function useRoute(): Emplacement {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f)
      return () => abonnes.delete(f)
    },
    () => courant,
    () => courant,
  )
}

/** Lien vers un écran : lien('locataires', '3B') → « #/locataires/3B ». */
export function lien(route: Route, ...params: string[]): string {
  return `#/${route}${params.length ? '/' + params.map(encodeURIComponent).join('/') : ''}`
}

/** Change d'écran et remonte en haut de la page. */
export function naviguer(route: Route, ...params: string[]): void {
  const cible = lien(route, ...params)
  if (window.location.hash !== cible) window.location.hash = cible
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
}
