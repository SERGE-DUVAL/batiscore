/**
 * Vue éclatée « plan technique » de l'immeuble, avec ses zones de turbulence (cahier § 6.6, critère n° 8).
 *
 * On ouvre l'immeuble comme une maquette : toit soulevé, isolant (absent = pointillés rouges), niveaux écartés,
 * façade sud détachée, colonne d'eau décalée, fondations et bloc de sol argileux, reliés à leur place d'origine
 * par des pointillés ; cotes et lignes d'appel à pastille ; taches lumineuses aux endroits où l'immeuble va céder.
 * Style de la référence reference-vue-eclatee.png : fil de fer menthe et rose sur fond bleu-vert.
 *
 * Toujours chargée via Lazy3D (VueEclateeLazy) pour garder three.js hors du bundle principal.
 */
import { Canvas, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Vector3 } from 'three'
import { SCENARIOS } from '../data'
import type { BatimentBdnb, OrigineBloc } from '../donnees/types'
import { risques } from '../engine'
import type { Annee, Immeuble, Provenance } from '../types'
import { BadgeProvenance, cx, DEFINITIONS, InfoBulle } from '../ui'
import {
  anneeProche,
  cotesImmeuble,
  couchesImmeuble,
  PLAN,
  zonesTurbulence,
  zonesTurbulenceAnnee,
  type IdCouche,
  type PropsVueEclatee,
  type ZoneTurbulence,
} from './contrat'
import { Cadrage } from './eclatee/Cadrage'
import { Cotes } from './eclatee/Cotes'
import { EtiquetteArgile, EtiquetteCouche, EtiquetteIsolant, ValeursNiveau } from './eclatee/Etiquettes'
import { cibler, ContexteHtmlPret, ContexteScene, creerEtatScene, intensiteAffichee, maintenant, smoothstep, useEtatScene } from './eclatee/etat'
import { construireConnecteurs, construirePieces, niveauxToit, placerZone, type Piece, type PlacementZone } from './eclatee/geometrie'
import { textureFond } from './eclatee/materiaux'
import { PieceVue } from './eclatee/Piece'
import { Pointilles } from './eclatee/Pointilles'
import { Tache } from './eclatee/Tache'

interface ZonePlacee {
  zone: ZoneTurbulence
  placement: PlacementZone
}

/** Groupe qui partage l'état « en faute » : la couche, sauf les descentes d'eau pluviale (à part de la colonne). */
function groupeFaute(cle: string, couche: IdCouche): string {
  return cle.startsWith('descente') ? 'descente' : couche
}

function Fond() {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const t = textureFond()
    scene.background = t
    return () => {
      scene.background = null
      t.dispose()
    }
  }, [scene])
  return null
}

interface PropsScene extends PropsVueEclatee {
  zones: ZoneTurbulence[]
  /** Année civile continue (barre des années), si la page la fournit : remplace `annee` (contrat). */
  anneeCivile: number | undefined
}

function Scene(props: PropsScene) {
  const {
    immeuble: b,
    lots,
    scenario,
    annee,
    apresTravaux,
    travaux,
    lotSelectionne,
    afficherValeurs,
    isometrique,
    rotationAuto,
    coucheIsolee,
    zones,
    anneeCivile,
  } = props
  const etat = useEtatScene()
  const gl = useThree((s) => s.gl)
  const largeur = useThree((s) => s.size.width)
  const compact = largeur < 560

  // Les étiquettes <Html> attendent la première image (voir ContexteHtmlPret)
  const [htmlPret, setHtmlPret] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setHtmlPret(true))
    return () => cancelAnimationFrame(id)
  }, [])

  // Rappels toujours à jour sans recréer les gestionnaires d'événements
  const rappels = useRef(props)
  rappels.current = props

  // Fissures du sol et des angles : horizon le plus proche (la géométrie n'est pas reconstruite à chaque année)
  const anneeEffets: Annee = anneeCivile !== undefined ? anneeProche(anneeCivile) : annee
  const secheresse = useMemo(
    () => ({ avant: risques(b, anneeEffets).secheresse, apres: risques(b, anneeEffets, travaux).secheresse }),
    [b, anneeEffets, travaux],
  )
  const pieces = useMemo<Piece[]>(
    () =>
      construirePieces({
        b,
        lots,
        scenario,
        travaux,
        secheresseAvant: secheresse.avant,
        secheresseApres: secheresse.apres,
        lotSelectionne,
      }),
    [b, lots, scenario, travaux, secheresse, lotSelectionne],
  )
  const connecteurs = useMemo(() => construireConnecteurs(b), [b])
  const definitions = useMemo(() => couchesImmeuble(b), [b])
  const placees = useMemo<ZonePlacee[]>(() => {
    const res: ZonePlacee[] = []
    for (const zone of zones) {
      const placement = placerZone(zone, pieces, b)
      if (placement) res.push({ zone, placement })
    }
    return res
  }, [zones, pieces, b])
  const fautes = useMemo(() => {
    const m = new Map<string, number>()
    for (const { zone, placement } of placees) {
      const g = groupeFaute(placement.cle, zone.couche)
      m.set(g, Math.max(m.get(g) ?? 0, intensiteAffichee(zone)))
    }
    return m
  }, [placees])

  // Survol : nom de la couche ; clic : isoler la couche (les autres s'estompent à 15 %)
  const pointSurvol = useRef(new Vector3())
  const [survol, setSurvol] = useState<IdCouche | null>(null)
  const onSurvol = useCallback(
    (couche: IdCouche, point: Vector3) => {
      pointSurvol.current.copy(point)
      if (etat.survolee !== couche) {
        etat.survolee = couche
        setSurvol(couche)
        gl.domElement.style.cursor = 'pointer'
      }
    },
    [etat, gl],
  )
  const onSurvolFin = useCallback(
    (couche: IdCouche) => {
      if (etat.survolee === couche) {
        etat.survolee = null
        setSurvol(null)
        gl.domElement.style.cursor = ''
      }
    },
    [etat, gl],
  )
  const onClic = useCallback(
    (couche: IdCouche) => {
      rappels.current.onIsolerCouche?.(etat.isolee === couche ? null : couche)
    },
    [etat],
  )
  const onOuvrir = useCallback((zone: ZoneTurbulence) => rappels.current.onOuvrirFiche?.(zone), [])

  // Sur écran tactile, il n'y a pas de « sortie » du survol : on efface l'étiquette après le toucher.
  useEffect(() => {
    const el = gl.domElement
    const fin = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && etat.survolee) {
        etat.survolee = null
        setSurvol(null)
      }
    }
    el.addEventListener('pointerup', fin)
    return () => el.removeEventListener('pointerup', fin)
  }, [gl, etat])

  const t = niveauxToit(b)
  const travauxAffiches = apresTravaux ? travaux : undefined

  return (
    <ContexteHtmlPret.Provider value={htmlPret}>
      <Fond />
      <Cadrage b={b} isometrique={isometrique} pieces={pieces} rotationAuto={rotationAuto} compact={compact} />
      {pieces.map((p) => {
        const zonesPiece = placees.filter((z) => z.placement.cle === p.cle)
        return (
          <PieceVue
            key={p.cle}
            piece={p}
            faute={smoothstep(0.24, 0.42, fautes.get(groupeFaute(p.cle, p.couche)) ?? 0)}
            onSurvol={onSurvol}
            onSurvolFin={onSurvolFin}
            onClic={onClic}
          >
            {zonesPiece.map((z) => (
              <Tache key={z.zone.id} zone={z.zone} placement={z.placement} compact={compact} onOuvrir={onOuvrir} />
            ))}
            {afficherValeurs && p.couche.startsWith('niveau-') && p.niveau !== null && (
              <ValeursNiveau
                b={b}
                lots={lots}
                niveau={p.niveau}
                scenario={scenario}
                annee={annee}
                anneeCivile={anneeCivile}
                travaux={travauxAffiches}
                compact={compact}
              />
            )}
            {p.cle === 'sol' && <EtiquetteArgile b={b} provenance={b.provenance?.argile} compact={compact} />}
            {p.cle === 'isolant' && b.toit.isolation < 50 && (
              <EtiquetteIsolant y={t.dalle} apres={apresTravaux} ajoute={travaux.includes('c1')} compact={compact} />
            )}
          </PieceVue>
        )
      })}
      <Pointilles pieces={pieces} connecteurs={connecteurs} />
      <Cotes b={b} compact={compact} />
      <EtiquetteCouche definitions={definitions} survol={survol} isolee={coucheIsolee} point={pointSurvol} pieces={pieces} />
    </ContexteHtmlPret.Provider>
  )
}

function provenanceBdnb(reel: BatimentBdnb): Provenance {
  const origine = (reel as BatimentBdnb & { origine?: OrigineBloc }).origine
  return {
    type: origine?.type ?? 'cache',
    source: origine?.source ?? reel.source ?? 'BDNB (CSTB)',
    date: origine?.date ?? reel.date,
    detail: 'Base de données nationale des bâtiments',
  }
}

/** Cartouche du plan (comme sur un plan d'architecte) : dimensions du bâtiment réel selon la BDNB, avec la source. */
function Cartouche({ b, reel }: { b: Immeuble; reel?: BatimentBdnb | null }) {
  const c = cotesImmeuble(b, reel)
  if (!reel || !c.reel || (!c.reel.hauteur && !c.reel.emprise)) return null
  // « Bâtiment réel (BDNB) » + explication, puis les dimensions
  const [tete, ...reste] = c.reel.texte.split(' : ')
  return (
    <div className="absolute bottom-[3.1rem] right-2 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg bg-[#0E1B2D]/60 px-2 py-1 text-[10px] leading-snug text-white/85 ring-1 ring-white/10 backdrop-blur-sm sm:bottom-3 sm:right-3 sm:max-w-[340px] sm:flex-col sm:items-start sm:text-[11px]">
      <p className="font-medium">
        {tete}
        <InfoBulle texte={DEFINITIONS.bdnb} sombre className="mx-0.5 [&_svg]:h-3.5 [&_svg]:w-3.5" />
        {reste.length > 0 && ` : ${reste.join(' : ')}`}
      </p>
      <BadgeProvenance p={provenanceBdnb(reel)} compact className="!px-1.5 !py-0 !text-[9.5px]" />
    </div>
  )
}

const TEXTE_TURBULENCE =
  'Zone de turbulence : l’endroit où l’immeuble va céder dans ce scénario. Plus la tache est grande et rose, plus le risque est fort ; elle pâlit quand les travaux corrigent le problème. Cliquez sur sa pastille pour voir le coût et la solution.'

function TraitLegende({ couleur, pointille = false }: { couleur: string; pointille?: boolean }) {
  return (
    <span
      className="inline-block h-0 w-4 shrink-0 align-middle"
      style={{ borderTop: `2px ${pointille ? 'dashed' : 'solid'} ${couleur}` }}
      aria-hidden
    />
  )
}

function Legende({ isolantAbsent, apresTravaux }: { isolantAbsent: boolean; apresTravaux: boolean }) {
  return (
    <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10px] font-medium text-white/85 sm:bottom-3 sm:left-3 sm:right-auto sm:gap-x-3 sm:text-[11px]">
      <span className="inline-flex items-center gap-1 rounded-full bg-[#0E1B2D]/55 px-1.5 py-0.5 backdrop-blur-sm sm:gap-1.5 sm:px-2">
        <TraitLegende couleur={PLAN.menthe} /> Structure
      </span>
      <span className="inline-flex items-center gap-1 rounded-full bg-[#0E1B2D]/55 px-1.5 py-0.5 backdrop-blur-sm sm:gap-1.5 sm:px-2">
        <TraitLegende couleur={PLAN.rose} /> En faute
      </span>
      {isolantAbsent && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#0E1B2D]/55 px-1.5 py-0.5 backdrop-blur-sm sm:gap-1.5 sm:px-2">
          <TraitLegende couleur="#ff5d6c" pointille /> Isolant absent
        </span>
      )}
      {apresTravaux && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#0E1B2D]/55 px-1.5 py-0.5 backdrop-blur-sm sm:gap-1.5 sm:px-2">
          <TraitLegende couleur={PLAN.vertTravaux} /> Travaux
        </span>
      )}
      <span className="inline-flex items-center gap-1 rounded-full bg-[#0E1B2D]/55 px-1.5 py-0.5 backdrop-blur-sm sm:gap-1.5 sm:px-2">
        <span
          className="inline-block h-3 w-3 shrink-0 rounded-full"
          style={{ background: `radial-gradient(circle, #ffe3f0 0%, ${PLAN.coeur} 35%, ${PLAN.roseClair} 55%, ${PLAN.halo} 72%, transparent 100%)` }}
          aria-hidden
        />
        Zone de turbulence
        <InfoBulle texte={TEXTE_TURBULENCE} sombre className="pointer-events-auto [&_svg]:h-3.5 [&_svg]:w-3.5" />
      </span>
    </div>
  )
}

export default function VueEclatee(props: PropsVueEclatee) {
  const { immeuble: b, lots, scenario, annee, anneeContinue, travaux, apresTravaux, mesuresFissures, className, coucheIsolee, eclatement } = props
  // Année civile continue (barre des années « comme un volume ») : les taches grossissent au fil des années
  const anneeCivile = anneeContinue !== undefined && Number.isFinite(anneeContinue) ? anneeContinue : undefined
  // État animé partagé (une instance par vue) : l'immeuble s'ouvre à l'arrivée
  const [etat] = useState(() => creerEtatScene(apresTravaux))
  const cibleEclatement = Number.isFinite(eclatement) ? Math.max(0, Math.min(1, eclatement)) : 0
  useEffect(() => cibler(etat.eclatement, cibleEclatement, maintenant()), [etat, cibleEclatement])
  useEffect(() => cibler(etat.travaux, apresTravaux ? 1 : 0, maintenant()), [etat, apresTravaux])
  useLayoutEffect(() => {
    etat.isolee = coucheIsolee ?? null
  }, [etat, coucheIsolee])

  const zones = useMemo(
    () =>
      anneeCivile !== undefined
        ? zonesTurbulenceAnnee(b, lots, scenario, anneeCivile, travaux, apresTravaux, mesuresFissures ?? [])
        : zonesTurbulence(b, lots, scenario, annee, travaux, apresTravaux, mesuresFissures ?? []),
    [b, lots, scenario, annee, anneeCivile, travaux, apresTravaux, mesuresFissures],
  )

  // Un clic dans le vide (sans glisser) libère la couche isolée
  const appui = useRef<{ x: number; y: number } | null>(null)
  const rappels = useRef(props)
  rappels.current = props
  const surClicVide = useCallback((e: MouseEvent) => {
    const a = appui.current
    if (a && Math.hypot(e.clientX - a.x, e.clientY - a.y) > 6) return
    if (rappels.current.coucheIsolee) rappels.current.onIsolerCouche?.(null)
  }, [])

  const nomScenario = SCENARIOS.find((s) => s.id === scenario)?.nom ?? scenario
  const actives = zones.filter((z) => intensiteAffichee(z) >= 0.3).length
  const anneeTexte = anneeCivile !== undefined ? Math.round(anneeCivile) : annee
  const description = `Vue éclatée de l’immeuble en style plan technique, ${nomScenario.toLowerCase()} ${anneeTexte}${
    apresTravaux ? ', après travaux' : ''
  } : ${actives} zone${actives > 1 ? 's' : ''} de turbulence. Cliquez sur une couche pour l’isoler, sur une pastille pour ouvrir sa fiche.`

  return (
    <div
      role="group"
      aria-label={description}
      className={cx(
        'relative isolate select-none overflow-hidden rounded-3xl bg-gradient-to-br from-plan-fond to-plan-fond2 shadow-inner',
        className ?? 'h-[60vh] md:h-[70vh]',
      )}
      onPointerDownCapture={(e) => {
        appui.current = { x: e.clientX, y: e.clientY }
      }}
    >
      <Canvas
        flat
        dpr={[1, 2]}
        gl={{ preserveDrawingBuffer: true, antialias: true, powerPreference: 'high-performance' }}
        onCreated={(s) => rappels.current.onCanvas?.(s.gl.domElement)}
        onPointerMissed={surClicVide}
      >
        <ContexteScene.Provider value={etat}>
          <Scene {...props} zones={zones} anneeCivile={anneeCivile} />
        </ContexteScene.Provider>
      </Canvas>
      <Legende isolantAbsent={b.toit.isolation < 50 && !(apresTravaux && travaux.includes('c1'))} apresTravaux={apresTravaux} />
      <Cartouche b={b} reel={props.batimentReel} />
    </div>
  )
}
