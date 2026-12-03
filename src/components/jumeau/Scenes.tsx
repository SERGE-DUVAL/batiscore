/**
 * Les deux vues 3D du jumeau, avec un fondu enchaîné balayé (~0,9 s) quand on passe de l'une à l'autre :
 * la nouvelle vue se monte au-dessus (invisible), on attend que son canvas soit créé, puis elle se révèle
 * derrière une lisière douce et une ligne de scan ; l'ancienne est ensuite démontée pour libérer le GPU.
 * Un nouveau clic pendant la transition l'annule (la vue du dessous est restée entière : aucun flash).
 *
 * Les vues viennent UNIQUEMENT de src/three/Lazy3D.tsx (three.js reste hors du bundle principal).
 */
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import type { PropsScene3D, PropsVueEclatee } from '../../three/contrat'
import { Building3DLazy, VueEclateeLazy } from '../../three/Lazy3D'
import { cx } from '../../ui'

export type TypeScene = 'realiste' | 'eclatee'

type EtatCouche = 'attente' | 'revele' | 'stable'

interface Couche {
  id: number
  type: TypeScene
  etat: EtatCouche
}

/** Délai entre la création du canvas et le début du fondu (premières images dessinées). */
const DELAI_PRET = 260
/** Si le canvas ne signale rien (WebGL indisponible…), on révèle quand même la couche. */
const DELAI_SECOURS = 7000
/** Durée du fondu (animation CSS jm-revele-*). */
const DUREE_FONDU = 900

export interface PropsScenes {
  /** Vue voulue. */
  type: TypeScene
  realiste: Omit<PropsScene3D, 'className' | 'onCanvas'>
  eclatee: Omit<PropsVueEclatee, 'className' | 'onCanvas'>
  /** Canvas WebGL prêt (capture pour le Kit AG). */
  onCanvas?: (type: TypeScene, canvas: HTMLCanvasElement) => void
  /** La nouvelle vue a fini d'apparaître. */
  onRevelee?: (type: TypeScene) => void
  /** Une vue a été démontée. */
  onRetiree?: (type: TypeScene) => void
  /** Clic franc (sans glisser) sur le canvas de la vue affichée, en pixels dans le cadre. */
  onClicCanvas?: (x: number, y: number) => void
  /** Montrer une onde à l'endroit du clic. */
  ondeAuClic?: boolean
  /** Change à chaque changement de rendu de la vue réaliste : un voile lumineux passe sur la scène. */
  cleVoile?: string
  libelleAttente: Record<TypeScene, string>
  className: string
  /** Surcouches (commandes posées sur la 3D). */
  children?: ReactNode
}

export default function Scenes({
  type,
  realiste,
  eclatee,
  onCanvas,
  onRevelee,
  onRetiree,
  onClicCanvas,
  ondeAuClic = false,
  cleVoile,
  libelleAttente,
  className,
  children,
}: PropsScenes) {
  const compteur = useRef(1)
  const [couches, setCouches] = useState<Couche[]>(() => [{ id: 0, type, etat: 'stable' }])
  const [prets, setPrets] = useState<ReadonlySet<number>>(() => new Set())
  const [ondes, setOndes] = useState<Array<{ id: number; x: number; y: number }>>([])
  const appui = useRef<{ x: number; y: number } | null>(null)
  const rappels = useRef({ onRevelee, onRetiree, onCanvas, onClicCanvas })
  useEffect(() => {
    rappels.current = { onRevelee, onRetiree, onCanvas, onClicCanvas }
  })

  // Nouvelle vue demandée
  useEffect(() => {
    setCouches((cs) => {
      const haut = cs[cs.length - 1]
      if (haut.type === type) return cs
      // Transition en cours vers l'autre vue : on l'annule (la vue du dessous est intacte).
      if (cs.length > 1) return [{ ...cs[0], etat: 'stable' }]
      return [haut, { id: compteur.current++, type, etat: 'attente' }]
    })
  }, [type])

  const haut = couches[couches.length - 1]
  const hautPret = prets.has(haut.id)

  // Canvas prêt (ou délai de secours) → début du fondu
  useEffect(() => {
    if (haut.etat !== 'attente') return
    const t = window.setTimeout(
      () => setCouches((cs) => cs.map((c) => (c.id === haut.id && c.etat === 'attente' ? { ...c, etat: 'revele' } : c))),
      hautPret ? DELAI_PRET : DELAI_SECOURS,
    )
    return () => window.clearTimeout(t)
  }, [haut.id, haut.etat, hautPret])

  const terminer = useCallback((id: number) => {
    setCouches((cs) => {
      const dessus = cs[cs.length - 1]
      if (dessus.id !== id || (cs.length === 1 && dessus.etat === 'stable')) return cs
      return [{ ...dessus, etat: 'stable' }]
    })
  }, [])

  // Filet de sécurité si l'événement animationend n'arrive pas
  useEffect(() => {
    if (haut.etat !== 'revele') return
    const t = window.setTimeout(() => terminer(haut.id), DUREE_FONDU + 300)
    return () => window.clearTimeout(t)
  }, [haut.id, haut.etat, terminer])

  // Avertit la page : vue apparue, vue démontée
  const precedentes = useRef<Couche[]>(couches)
  useEffect(() => {
    const avant = precedentes.current
    precedentes.current = couches
    for (const c of avant) if (!couches.some((d) => d.id === c.id)) rappels.current.onRetiree?.(c.type)
    const dessus = couches[couches.length - 1]
    const avantDessus = avant.find((c) => c.id === dessus.id)
    if (couches.length === 1 && dessus.etat === 'stable' && avantDessus && avantDessus.etat === 'revele') rappels.current.onRevelee?.(dessus.type)
  }, [couches])

  const signalerPret = useCallback((id: number) => setPrets((p) => (p.has(id) ? p : new Set(p).add(id))), [])

  // Onde au clic : effacée après l'animation
  useEffect(() => {
    if (ondes.length === 0) return
    const t = window.setTimeout(() => setOndes((o) => o.slice(1)), 1300)
    return () => window.clearTimeout(t)
  }, [ondes])

  // Voile lumineux : seulement quand le rendu change dans la même vue réaliste (pas pendant un fondu)
  const [voile, setVoile] = useState(0)
  const cleAvant = useRef(cleVoile)
  useEffect(() => {
    if (cleVoile === cleAvant.current) return
    cleAvant.current = cleVoile
    if (couches.length === 1 && couches[0].type === 'realiste') setVoile((n) => n + 1)
  }, [cleVoile, couches])
  useEffect(() => {
    if (!voile) return
    const t = window.setTimeout(() => setVoile(0), 950)
    return () => window.clearTimeout(t)
  }, [voile])

  function surAppui(e: PointerEvent<HTMLDivElement>) {
    appui.current = { x: e.clientX, y: e.clientY }
  }
  function surClic(e: MouseEvent<HTMLDivElement>) {
    const cible = e.target as HTMLElement
    if (cible.tagName !== 'CANVAS') return
    const a = appui.current
    if (a && Math.hypot(e.clientX - a.x, e.clientY - a.y) > 6) return
    const cadre = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - cadre.left
    const y = e.clientY - cadre.top
    if (ondeAuClic) setOndes((o) => [...o.slice(-2), { id: Date.now() + Math.random(), x, y }])
    rappels.current.onClicCanvas?.(x, y)
  }

  const transition = couches.length > 1 ? haut : null
  const versTechnique = transition?.type === 'eclatee'

  return (
    <div className={cx('relative isolate', className)} onPointerDownCapture={surAppui} onClick={surClic}>
      {couches.map((c, i) => {
        const dessus = i === couches.length - 1
        const interactif = dessus ? c.etat !== 'attente' : haut.etat === 'attente'
        const montrer = (canvas: HTMLCanvasElement) => {
          rappels.current.onCanvas?.(c.type, canvas)
          signalerPret(c.id)
        }
        return (
          <div
            key={c.id}
            className={cx(
              'absolute inset-0',
              c.etat === 'attente' && 'opacity-0',
              c.etat === 'revele' && (c.type === 'eclatee' ? 'jm-revele-haut' : 'jm-revele-bas'),
              !interactif && 'pointer-events-none',
            )}
            style={{ zIndex: i + 1 }}
            inert={!interactif}
            aria-hidden={interactif ? undefined : true}
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget && e.animationName.startsWith('jm-revele')) terminer(c.id)
            }}
          >
            {c.type === 'realiste' ? (
              <Building3DLazy {...realiste} className="h-full w-full" onCanvas={montrer} />
            ) : (
              <VueEclateeLazy {...eclatee} className="h-full w-full" onCanvas={montrer} />
            )}
          </div>
        )
      })}

      {/* Ligne de scan qui suit la lisière du fondu */}
      {transition?.etat === 'revele' && (
        <div key={`scan-${transition.id}`} aria-hidden className="pointer-events-none absolute inset-0 z-[5] overflow-hidden rounded-3xl">
          <div className={cx('jm-scan', versTechnique ? 'jm-scan-haut' : 'jm-scan-bas')} />
        </div>
      )}

      {/* Voile lumineux quand la vue réaliste change de rendu (immeuble → état → climat) */}
      {voile > 0 && (
        <div key={`voile-${voile}`} aria-hidden className="pointer-events-none absolute inset-0 z-[5] overflow-hidden rounded-3xl">
          <div className="jm-voile" />
        </div>
      )}

      {/* Ouverture en cours : retour immédiat au clic */}
      {transition?.etat === 'attente' && (
        <div className="pointer-events-none absolute inset-0 z-[6] grid place-items-center" role="status">
          <span
            className={cx(
              'inline-flex animate-apparition items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-flottant ring-1 backdrop-blur',
              versTechnique ? 'bg-[#0b2328]/85 text-white ring-plan-menthe/40' : 'bg-white/90 text-slate-800 ring-black/5',
            )}
          >
            <span className={cx('h-4 w-4 animate-spin rounded-full border-2 border-t-transparent', versTechnique ? 'border-plan-menthe' : 'border-teal-600')} />
            {libelleAttente[transition.type]}
          </span>
        </div>
      )}

      {ondes.map((o) => (
        <div key={o.id} aria-hidden className="pointer-events-none absolute inset-0 z-[7] overflow-hidden rounded-3xl">
          <span className="jm-onde" style={{ left: o.x, top: o.y }} />
          <span className="jm-onde jm-onde-2" style={{ left: o.x, top: o.y }} />
        </div>
      ))}

      {children}
    </div>
  )
}
