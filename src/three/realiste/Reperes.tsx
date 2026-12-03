/**
 * Repères HTML de la vue réaliste (cahier § 6.2) :
 * - pastilles rouges « ! » qui pulsent sur les points de faille (clic → fiche), vertes « ✓ » une fois corrigées,
 *   ambre pour les fissures mesurées avec le scanner ;
 * - étiquettes des logements : survol, sélection, ou toutes (« Afficher les valeurs de tous les logements ») ;
 * - étiquette de l'emprise réelle du bâtiment (BDNB).
 *
 * Ils sont rendus par React dans un calque posé sur le canvas, et placés à chaque image par projection de
 * leur point 3D (composant <Projection /> dans la scène). Pas de racine React par repère : c'est léger, et
 * fiable même en mode strict. Les clics sur ce calque n'atteignent jamais la scène (ni sélection, ni rotation).
 */
import { useFrame } from '@react-three/fiber'
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { degres } from '../../format'
import type { Lot, Scenario } from '../../types'
import { cx } from '../../ui'
import { HAUTEUR_NIVEAU, PROFONDEUR, positionLot, type FicheFaille, type ValeurLot } from '../contrat'

// ---------------------------------------------------------------------------
// Registre des repères et projection
// ---------------------------------------------------------------------------

export interface Ancre {
  x: number
  y: number
  z: number
  /** Repère posé sur la façade tournée vers la caméra : z devient ±|z| (sud ou nord). */
  face?: boolean
}

export interface Registre {
  ancres: Map<string, Ancre>
  elements: Map<string, HTMLElement>
  derniers: Map<string, { x: number; y: number; visible: boolean }>
}

export function creerRegistre(): Registre {
  return { ancres: new Map(), elements: new Map(), derniers: new Map() }
}

function lier(registre: Registre, id: string, ancre: Ancre) {
  return (el: HTMLElement | null) => {
    if (el) {
      registre.elements.set(id, el)
      registre.ancres.set(id, ancre)
    } else {
      registre.elements.delete(id)
      registre.ancres.delete(id)
    }
    registre.derniers.delete(id)
  }
}

/** À placer dans la scène : déplace les repères HTML sur la projection de leur point 3D. */
export function Projection({ registre }: { registre: Registre }) {
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    const sens = camera.position.z >= 0 ? 1 : -1
    for (const [id, el] of registre.elements) {
      const a = registre.ancres.get(id)
      if (!a) continue
      v.set(a.x, a.y, a.face ? sens * Math.abs(a.z) : a.z).project(camera)
      const visible = v.z > -1 && v.z < 1 && v.x > -1.2 && v.x < 1.2 && v.y > -1.2 && v.y < 1.2
      const x = Math.round(((v.x + 1) / 2) * size.width * 2) / 2
      const y = Math.round(((1 - v.y) / 2) * size.height * 2) / 2
      const d = registre.derniers.get(id)
      if (d && d.x === x && d.y === y && d.visible === visible) continue
      if (d) {
        d.x = x
        d.y = y
        d.visible = visible
      } else {
        registre.derniers.set(id, { x, y, visible })
      }
      el.style.transform = `translate3d(${x}px,${y}px,0)`
      el.style.visibility = visible ? 'visible' : 'hidden'
    }
  })
  return null
}

function Repere({ registre, id, ancre, plan, children }: { registre: Registre; id: string; ancre: Ancre; plan: number; children: ReactNode }) {
  return (
    <div ref={lier(registre, id, ancre)} className="absolute left-0 top-0" style={{ visibility: 'hidden', zIndex: plan }}>
      <div className="-translate-x-1/2 -translate-y-1/2">{children}</div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Pastilles des points de faille
// ---------------------------------------------------------------------------

function titreCourt(f: FicheFaille): string {
  if (f.id.startsWith('mesure-')) return f.titre.replace('Fissure mesurée : ', 'Fissure ')
  return f.titre
}

function Pastille({ fiche, rang, onOuvrir }: { fiche: FicheFaille; rang: number; onOuvrir?: (f: FicheFaille) => void }) {
  const mesure = fiche.id.startsWith('mesure-')
  const fond = fiche.corrige ? 'bg-emerald-500' : mesure ? 'bg-amber-500' : 'bg-red-600'
  const onde = mesure ? 'bg-amber-400' : 'bg-red-500'
  const libelle = fiche.corrige ? `${fiche.titre} : risque corrigé par le plan de travaux. Ouvrir la fiche.` : `${fiche.titre} : ouvrir la fiche`
  return (
    <button
      type="button"
      aria-label={libelle}
      onClick={() => onOuvrir?.(fiche)}
      className="group pointer-events-auto relative block h-9 w-9 rounded-full focus:outline-none"
    >
      {!fiche.corrige && <span className={cx('absolute inset-0 rounded-full animate-onde', onde)} style={{ animationDelay: `${rang * 0.3}s` }} aria-hidden />}
      <span
        className={cx(
          'relative grid h-9 w-9 place-items-center rounded-full text-base font-extrabold text-white shadow-lg ring-[3px] ring-white transition-transform duration-200 group-hover:scale-110 group-focus-visible:ring-teal-300',
          fond,
          !fiche.corrige && 'animate-pulsation',
        )}
        style={{ animationDelay: `${rang * 0.3}s` }}
        aria-hidden
      >
        {fiche.corrige ? '✓' : '!'}
      </span>
      <span
        className={cx(
          'pointer-events-none absolute left-full top-1/2 ml-2 hidden max-w-[18rem] -translate-y-1/2 truncate whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold shadow-lg sm:block',
          fiche.corrige ? 'bg-emerald-600/95 text-white' : 'bg-slate-900/85 text-white',
          'opacity-90 transition-opacity group-hover:opacity-100',
        )}
        aria-hidden
      >
        {fiche.corrige ? `Corrigé · ${titreCourt(fiche)}` : titreCourt(fiche)}
      </span>
    </button>
  )
}

// ---------------------------------------------------------------------------
// Étiquettes des logements
// ---------------------------------------------------------------------------

/** Valeur affichée d'un logement : « 38,2 °C » (canicule, grand froid) ou « 72/100 » (risque). */
function valeurCourte(v: ValeurLot, scenario: Scenario): string {
  return scenario === 'canicule' || scenario === 'froid' ? degres(v.valeur) : `${Math.round(v.valeur)}/100`
}

/**
 * Étiquette de « Afficher les valeurs de tous les logements » : le numéro au-dessus de la valeur (« 6-A · 38,2 °C »
 * sur deux lignes), assez étroite pour que les trois logements d'un étage restent lisibles côte à côte.
 */
function EtiquetteCompacte({ lot, v, scenario }: { lot: Lot; v: ValeurLot; scenario: Scenario }) {
  return (
    <div className="pointer-events-none select-none rounded-md bg-white/90 px-1 py-[3px] text-center leading-none text-slate-900 shadow ring-1 ring-black/10">
      <span className="block text-[8px] font-semibold text-slate-500 sm:text-[9px]">
        {lot.numero}
        <span className="sr-only"> : </span>
      </span>
      <span className="mt-px block text-[10px] font-bold tabular-nums sm:text-[11px]">{valeurCourte(v, scenario)}</span>
    </div>
  )
}

/** Étiquette du logement survolé ou sélectionné : « 6-A · 38,2 °C ». */
function Etiquette({ couleur, texte, mode }: { couleur?: string; texte: string; mode: 'survol' | 'selection' }) {
  return (
    <div
      className={cx(
        'pointer-events-none flex select-none items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-[13px] font-semibold tabular-nums text-slate-900 shadow-md ring-2',
        mode === 'selection' ? 'ring-teal-500' : 'ring-white',
      )}
    >
      {couleur && <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15" style={{ background: couleur }} aria-hidden />}
      {texte}
    </div>
  )
}

function ancreLot(lot: Lot, forte: boolean): Ancre {
  const [x, y] = positionLot(lot)
  return forte ? { x, y: y + HAUTEUR_NIVEAU * 0.5 + 0.35, z: PROFONDEUR / 2 + 0.4, face: true } : { x, y: y - 0.1, z: PROFONDEUR / 2 + 0.3, face: true }
}

// ---------------------------------------------------------------------------
// Calque complet
// ---------------------------------------------------------------------------

export function CalqueReperes({
  registre,
  failles,
  onOuvrir,
  lots,
  valeurs,
  scenario,
  toutes,
  survol,
  selection,
  emprise,
  sansValeurs = false,
}: {
  registre: Registre
  failles: FicheFaille[]
  onOuvrir?: (f: FicheFaille) => void
  lots: Lot[]
  valeurs: Map<string, ValeurLot>
  scenario: Scenario
  toutes: boolean
  survol: string | null
  selection: string | null
  emprise: { position: [number, number, number]; texte: string } | null
  /** Rendus « normal » et « état » : les étiquettes donnent seulement le numéro du logement. */
  sansValeurs?: boolean
}) {
  const lotSurvol = survol ? lots.find((l) => l.id === survol) : undefined
  const lotSelection = selection ? lots.find((l) => l.id === selection) : undefined
  const vSurvol = lotSurvol ? valeurs.get(lotSurvol.id) : undefined
  const vSelection = lotSelection ? valeurs.get(lotSelection.id) : undefined
  return (
    <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
      {emprise && (
        <Repere registre={registre} id="emprise" ancre={{ x: emprise.position[0], y: emprise.position[1], z: emprise.position[2] }} plan={1}>
          <span className="hidden select-none whitespace-nowrap rounded-full border border-dashed border-teal-700/70 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-teal-800 shadow-sm sm:block">
            {emprise.texte}
          </span>
        </Repere>
      )}
      {toutes &&
        !sansValeurs &&
        lots.map((lot) => {
          const v = valeurs.get(lot.id)
          if (!v || lot.id === survol || lot.id === selection) return null
          return (
            <Repere key={lot.id} registre={registre} id={`lot-${lot.id}`} ancre={ancreLot(lot, false)} plan={10}>
              <EtiquetteCompacte lot={lot} v={v} scenario={scenario} />
            </Repere>
          )
        })}
      {lotSelection && vSelection && (
        <Repere key={`sel-${lotSelection.id}`} registre={registre} id="selection" ancre={ancreLot(lotSelection, true)} plan={90}>
          {sansValeurs ? (
            <Etiquette texte={`Logement ${lotSelection.numero}`} mode="selection" />
          ) : (
            <Etiquette couleur={vSelection.couleur} texte={vSelection.etiquette} mode="selection" />
          )}
        </Repere>
      )}
      {lotSurvol && vSurvol && lotSurvol.id !== selection && (
        <Repere key={`sur-${lotSurvol.id}`} registre={registre} id="survol" ancre={ancreLot(lotSurvol, true)} plan={91}>
          {sansValeurs ? (
            <Etiquette texte={`Logement ${lotSurvol.numero}`} mode="survol" />
          ) : (
            <Etiquette couleur={vSurvol.couleur} texte={vSurvol.etiquette} mode="survol" />
          )}
        </Repere>
      )}
      {failles.map((f, i) => {
        const [x, y, z] = f.position
        // Un point sous le sol (cave) est affiché au pied de la façade sud.
        const ancre: Ancre = y < 0 ? { x, y: 0.7, z: PROFONDEUR / 2 + 0.5 } : { x, y, z }
        return (
          <Repere key={f.id} registre={registre} id={`faille-${f.id}`} ancre={ancre} plan={30 + i}>
            <Pastille fiche={f} rang={i} onOuvrir={onOuvrir} />
          </Repere>
        )
      })}
    </div>
  )
}
