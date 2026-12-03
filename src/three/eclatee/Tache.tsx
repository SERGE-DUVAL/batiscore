/**
 * Zone de turbulence (cahier § 6.6) : tache lumineuse posée sur la surface concernée (dégradé radial rose → vert
 * d'eau, contour animé par du bruit, pulsation lente), taille et intensité selon le score de risque ; ligne d'appel
 * terminée par une pastille ronde, alignée hors de l'immeuble et sans chevauchement ; clic → fiche (onOuvrirFiche).
 */
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { PlaneGeometry, type Mesh } from 'three'
import { PLAN, type ZoneTurbulence } from '../contrat'
import { intensiteAffichee, intensiteVisuelle, lisser, smoothstep, useEtatScene } from './etat'
import type { PlacementZone } from './geometrie'
import { LigneAppel } from './LigneAppel'
import { materiauTache, ORDRE } from './materiaux'

const PLAN_UNITE = new PlaneGeometry(1, 1)

/** Graine stable tirée de l'identifiant de la zone (contour différent pour chaque tache). */
function graineDe(id: string): number {
  let h = 7
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973
  return (h % 1000) / 37
}

function arreter(e: ReactPointerEvent | ReactMouseEvent) {
  e.stopPropagation()
}

/** Diamètre de la tache (m) : de 2 à 4,2 fois le rayon de base selon l'intensité. */
export function diametreTache(rayon: number, k: number): number {
  return 2 * rayon * (1 + 1.1 * k)
}

export interface PropsTache {
  zone: ZoneTurbulence
  placement: PlacementZone
  /** Petit écran : lignes d'appel plus courtes, libellés réduits. */
  compact: boolean
  onOuvrir: (zone: ZoneTurbulence) => void
}

export function Tache({ zone, placement, compact, onOuvrir }: PropsTache) {
  const etat = useEtatScene()
  const camera = useThree((s) => s.camera)
  const mesh = useRef<Mesh>(null)
  const materiau = useMemo(() => materiauTache(graineDe(zone.id)), [zone.id])
  const anime = useRef({ intensite: 0, fondu: 1 })

  useEffect(() => () => materiau.dispose(), [materiau])
  useLayoutEffect(() => {
    const [u0, u1, v0, v1] = placement.decoupe
    materiau.uniforms.uDecoupe.value.set(u0, u1, v0, v1)
  }, [materiau, placement])

  useFrame((state, dt) => {
    const m = mesh.current
    if (!m) return
    const u = materiau.uniforms
    u.uTemps.value = state.clock.elapsedTime
    const a = anime.current
    a.intensite = lisser(a.intensite, intensiteAffichee(zone), 2.6, dt)
    const k = intensiteVisuelle(a.intensite)
    u.uIntensite.value = k
    u.uPresence.value = smoothstep(0.03, 0.22, a.intensite)
    const autre = etat.isolee !== null && etat.isolee !== zone.couche
    a.fondu = lisser(a.fondu, autre ? 0.15 : 1, 7, dt)
    u.uOpacite.value = a.fondu
    // Taille selon l'intensité ; sur une surface basse (façade d'un niveau), la tache s'étire en largeur
    const d = diametreTache(zone.rayon, k)
    const dc = placement.decoupe
    // Surface basse (un niveau de 3 m) : la tache s'allonge en largeur pour rester lisible
    const basse = !placement.billboard && dc[3] - dc[2] < 4.5
    const sx = placement.billboard ? d * 0.55 : Math.min(d * (basse ? 1.4 : 1), (dc[1] - dc[0]) * 1.05)
    const sy = placement.billboard ? d * 0.8 : Math.min(d, (dc[3] - dc[2]) * (basse ? 1.6 : 1.2))
    m.scale.set(sx, sy, 1)
    u.uTaille.value.set(sx, sy)
    if (placement.billboard) m.quaternion.copy(camera.quaternion)
  })

  const clic = (ev: ThreeEvent<MouseEvent>) => {
    if (ev.delta > 6) return
    // Seul le cœur de la tache est cliquable (pas les coins transparents du plan)
    const uv = ev.uv
    if (uv && Math.hypot(uv.x - 0.5, uv.y - 0.5) > 0.3) return
    ev.stopPropagation()
    onOuvrir(zone)
  }

  const corrige = zone.corrige
  const forte = !corrige && zone.intensite >= 0.45

  return (
    <group position={placement.position}>
      <mesh
        ref={mesh}
        geometry={PLAN_UNITE}
        material={materiau}
        rotation={placement.rotation}
        renderOrder={ORDRE.taches}
        userData={{ zone: zone.id }}
        onClick={clic}
      />
      <LigneAppel visible={zone.intensite >= 0.04} compact={compact} couche={zone.couche} cleMesure={`${zone.titre}|${compact}|${corrige}`}>
        {(cote) => (
          <button
            type="button"
            aria-label={`Ouvrir la fiche : ${zone.titre}${corrige ? ' (corrigé par les travaux)' : ''}`}
            title="Ouvrir la fiche"
            onPointerDown={arreter}
            onPointerUp={arreter}
            onClick={(e) => {
              e.stopPropagation()
              onOuvrir(zone)
            }}
            className="group flex items-center gap-1.5 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            style={{ flexDirection: cote === 1 ? 'row' : 'row-reverse', pointerEvents: 'auto', cursor: 'pointer' }}
          >
            <span className="relative grid h-5 w-5 shrink-0 place-items-center">
              {forte && <span className="absolute inset-0 animate-onde rounded-full" style={{ background: `${PLAN.coeur}99` }} aria-hidden />}
              <span className="relative grid h-5 w-5 place-items-center rounded-full border-[1.5px] border-white bg-[#192E4D]/80 transition group-hover:scale-110" aria-hidden>
                <span className="h-[6px] w-[6px] rounded-full" style={{ background: corrige ? PLAN.vertTravaux : '#fff' }} />
              </span>
            </span>
            <span
              className={`block w-max text-balance rounded-md px-1.5 py-0.5 font-semibold leading-tight text-white shadow-sm ring-1 ring-white/10 transition group-hover:ring-white/40 ${
                compact ? 'max-w-[118px] text-[10px]' : 'max-w-[210px] text-[12px]'
              }`}
              style={{ background: 'rgba(12, 24, 42, 0.72)', textAlign: cote === 1 ? 'left' : 'right' }}
            >
              {zone.titre}
              {corrige && <span className="block text-[10px] font-semibold text-[#7CFC9A]">corrigé par les travaux</span>}
            </span>
          </button>
        )}
      </LigneAppel>
    </group>
  )
}
