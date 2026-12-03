/**
 * Chargement paresseux de la 3D (cahier § 3 : React.lazy pour que l'accueil s'affiche vite).
 * Les écrans importent TOUJOURS la 3D depuis ce fichier, jamais directement : three.js reste ainsi
 * dans un morceau (chunk) séparé, téléchargé seulement quand une vue 3D s'affiche.
 *
 * Garde-fou : si la scène plante, on ne casse pas la page. On distingue trois cas
 *  - WebGL vraiment absent (navigateur sans accélération graphique) → message explicite ;
 *  - module 3D non téléchargé (réseau, nouvelle version en ligne) → bouton « Recharger la page » ;
 *  - erreur passagère pendant l'affichage → un nouvel essai automatique, puis bouton « Réessayer ».
 */
import { Component, lazy, Suspense, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react'
import type { PropsScene3D, PropsVueEclatee } from './contrat'

/**
 * React.lazy garde en mémoire un import raté : pour un nouvel essai on recrée donc le composant
 * paresseux (un par numéro d'essai, partagé par toutes les vues 3D de la page).
 */
function paresseuxReessayable<P>(charger: () => Promise<{ default: ComponentType<P> }>) {
  const parEssai = new Map<number, LazyExoticComponent<ComponentType<P>>>()
  return (essai: number) => {
    let composant = parEssai.get(essai)
    if (!composant) {
      composant = lazy(charger)
      parEssai.set(essai, composant)
    }
    return composant
  }
}

const building3D = paresseuxReessayable<PropsScene3D>(() => import('../Building3D'))
const vueEclatee = paresseuxReessayable<PropsVueEclatee>(() => import('./VueEclatee'))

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

/**
 * Teste réellement la présence de WebGL (au lieu de l'accuser de toute erreur).
 * three.js ≥ r163 exige WebGL 2 : un navigateur limité à WebGL 1 ne peut pas afficher la scène.
 */
function webglDisponible(): boolean {
  try {
    const toile = document.createElement('canvas')
    const ctx = toile.getContext('webgl2')
    if (!ctx) return false
    ctx.getExtension('WEBGL_lose_context')?.loseContext() // libère tout de suite ce contexte de test
    return true
  } catch {
    return false
  }
}

function texteErreur(e: unknown): string {
  if (e instanceof Error) return e.message
  return String(e)
}

/** Erreur de téléchargement d'un morceau JS (réseau coupé, ou nouvelle version déployée entre-temps). */
function estErreurDeChargement(e: unknown): boolean {
  return /dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoadError|Loading chunk/i.test(texteErreur(e))
}

/** Erreur de création du contexte graphique (pilote, accélération désactivée, trop de contextes ouverts). */
function estErreurWebGL(e: unknown): boolean {
  return /WebGL|creating .*context|context lost|getContext/i.test(texteErreur(e))
}

interface PropsGardeFou {
  className?: string
  sombre?: boolean
  /** Aperçu décoratif (souvent inerte) : message court, sans bouton. */
  mini?: boolean
  rendre: (essai: number) => ReactNode
}

interface EtatGardeFou {
  erreur: unknown
  essai: number
}

const ESSAIS_AUTOMATIQUES = 1

class GardeFou3D extends Component<PropsGardeFou, EtatGardeFou> {
  state: EtatGardeFou = { erreur: null, essai: 0 }
  private minuteur: number | undefined

  static getDerivedStateFromError(erreur: unknown): Partial<EtatGardeFou> {
    return { erreur: erreur ?? new Error('Erreur inconnue') }
  }

  componentDidCatch(erreur: unknown) {
    console.error('[3D] La vue 3D a planté :', erreur)
    // Erreur passagère (rechargement à chaud, contexte perdu, onglet en arrière-plan…) : on retente une fois tout seul.
    if (this.state.essai < ESSAIS_AUTOMATIQUES && !estErreurDeChargement(erreur) && webglDisponible()) {
      window.clearTimeout(this.minuteur)
      this.minuteur = window.setTimeout(this.reessayer, 900)
    }
  }

  componentWillUnmount() {
    window.clearTimeout(this.minuteur)
  }

  reessayer = () => {
    window.clearTimeout(this.minuteur)
    this.setState((s) => ({ erreur: null, essai: s.essai + 1 }))
  }

  render() {
    const { erreur, essai } = this.state
    if (!erreur) return this.props.rendre(essai)

    const classes = `grid place-items-center rounded-3xl p-6 text-center text-sm ${this.props.sombre ? 'bg-gradient-to-b from-plan-fond to-plan-fond2 text-white/85' : 'bg-slate-100 text-slate-600'} ${this.props.className ?? 'h-[60vh] md:h-[70vh]'}`
    const bouton = `mt-3 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition ${this.props.sombre ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-teal-700 text-white hover:bg-teal-800'}`
    const sansWebGL = !webglDisponible()
    const chargement = estErreurDeChargement(erreur)

    if (this.props.mini) {
      return (
        <div className={classes} role="status">
          <p className="max-w-xs text-xs font-medium opacity-80">
            {sansWebGL ? 'Aperçu 3D indisponible : WebGL 2 est désactivé dans ce navigateur.' : 'Aperçu 3D momentanément indisponible.'}
          </p>
        </div>
      )
    }

    let titre: string
    let conseil: string
    if (sansWebGL) {
      titre = 'La vue 3D ne peut pas s’afficher : WebGL 2 est désactivé ou indisponible dans ce navigateur.'
      conseil = 'Activez l’accélération matérielle (Paramètres du navigateur → Système), ou ouvrez la page dans Chrome, Edge ou Firefox à jour.'
    } else if (chargement) {
      titre = 'Le module 3D n’a pas pu être téléchargé.'
      conseil = 'Vérifiez la connexion puis rechargez la page.'
    } else if (estErreurWebGL(erreur)) {
      titre = 'La carte graphique a interrompu la vue 3D.'
      conseil = 'Fermez les autres onglets 3D puis réessayez.'
    } else {
      titre = 'La vue 3D a rencontré un problème d’affichage.'
      conseil = 'Réessayez : si cela persiste, rechargez la page.'
    }

    return (
      <div className={classes} role="alert">
        <div className="max-w-md">
          <p className="font-semibold">{titre}</p>
          <p className="mt-1 opacity-80">{conseil}</p>
          <p className="mt-1 opacity-70">Tous les chiffres restent disponibles dans les autres écrans.</p>
          {!sansWebGL &&
            (chargement || essai >= 2 ? (
              <button type="button" className={bouton} onClick={() => window.location.reload()}>
                Recharger la page
              </button>
            ) : (
              <button type="button" className={bouton} onClick={this.reessayer}>
                Réessayer
              </button>
            ))}
          {import.meta.env.DEV && (
            <p className="mt-3 break-words font-mono text-[11px] opacity-60">Détail (visible en développement) : {texteErreur(erreur)}</p>
          )}
        </div>
      </div>
    )
  }
}

export function Building3DLazy(props: PropsScene3D) {
  return (
    <GardeFou3D
      className={props.className}
      mini={props.mini}
      rendre={(essai) => {
        const Building3D = building3D(essai)
        return (
          <Suspense fallback={<Attente className={props.className} />}>
            <Building3D {...props} />
          </Suspense>
        )
      }}
    />
  )
}

export function VueEclateeLazy(props: PropsVueEclatee) {
  return (
    <GardeFou3D
      className={props.className}
      sombre
      rendre={(essai) => {
        const VueEclatee = vueEclatee(essai)
        return (
          <Suspense fallback={<Attente className={props.className} sombre />}>
            <VueEclatee {...props} />
          </Suspense>
        )
      }}
    />
  )
}
