/**
 * Chargement paresseux de la 3D (cahier § 3 : React.lazy pour que l'accueil s'affiche vite).
 * Les écrans importent TOUJOURS la 3D depuis ce fichier, jamais directement : three.js reste ainsi
 * dans un morceau (chunk) séparé, téléchargé seulement quand une vue 3D s'affiche.
 */
import { Component, lazy, Suspense, type ReactNode } from 'react'
import type { PropsScene3D, PropsVueEclatee } from './contrat'

const Building3D = lazy(() => import('../Building3D'))
const VueEclatee = lazy(() => import('./VueEclatee'))

function Attente({ className, sombre }: { className?: string; sombre?: boolean }) {
  return (
    <div
      className={`grid place-items-center rounded-3xl ${sombre ? 'bg-gradient-to-b from-plan-fond to-plan-fond2 text-white/80' : 'bg-gradient-to-b from-slate-200 to-slate-100 text-slate-500'} ${className ?? 'h-[60vh] md:h-[70vh]'}`}
      role="status"
    >
      <span className="flex items-center gap-2 text-sm font-medium">
        <span className={`h-4 w-4 animate-spin rounded-full border-2 border-t-transparent ${sombre ? 'border-white/70' : 'border-teal-600'}`} />
        Construction du jumeau 3D…
      </span>
    </div>
  )
}

/** Si WebGL est indisponible ou si la scène plante, on affiche un message au lieu de casser la page. */
class GardeFou3D extends Component<{ children: ReactNode; className?: string }, { erreur: boolean }> {
  state = { erreur: false }
  static getDerivedStateFromError() {
    return { erreur: true }
  }
  componentDidCatch(e: unknown) {
    console.error('[3D]', e)
  }
  render() {
    if (this.state.erreur) {
      return (
        <div className={`grid place-items-center rounded-3xl bg-slate-100 p-6 text-center text-sm text-slate-600 ${this.props.className ?? 'h-[60vh] md:h-[70vh]'}`}>
          La vue 3D n’a pas pu s’afficher sur cet appareil (WebGL indisponible). Tous les chiffres restent disponibles dans les autres écrans.
        </div>
      )
    }
    return this.props.children
  }
}

export function Building3DLazy(props: PropsScene3D) {
  return (
    <GardeFou3D className={props.className}>
      <Suspense fallback={<Attente className={props.className} />}>
        <Building3D {...props} />
      </Suspense>
    </GardeFou3D>
  )
}

export function VueEclateeLazy(props: PropsVueEclatee) {
  return (
    <GardeFou3D className={props.className}>
      <Suspense fallback={<Attente className={props.className} sombre />}>
        <VueEclatee {...props} />
      </Suspense>
    </GardeFou3D>
  )
}
