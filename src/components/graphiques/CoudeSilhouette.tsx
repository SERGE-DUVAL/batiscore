/**
 * Choix du nombre de profils k (cahier § 15.3) : méthode du coude (inertie) et score de silhouette,
 * en deux petits graphiques côte à côte (jamais deux échelles sur un même graphique).
 */
import { useCallback, useMemo, useRef, useState, type PointerEvent } from 'react'
import { BulleGraphique } from './elements'
import { borner, cheminLigne, COULEURS, domaineJoli, echelle, nb, positionDans, useLargeur, useToucherDehors } from './outils'

interface PointK {
  k: number
  valeur: number
}

function MiniCourbe({
  points,
  kChoisi,
  titre,
  aide,
  decimales,
  plage,
}: {
  points: PointK[]
  kChoisi: number
  titre: string
  aide: string
  decimales: number
  /** k autorisés (bande grisée). */
  plage: [number, number]
}) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(320)
  const refSvg = useRef<SVGSVGElement>(null)
  const [actif, setActif] = useState<number | null>(null)
  const fermer = useCallback(() => setActif(null), [])
  useToucherDehors(ref, actif !== null, fermer)
  const hauteur = 150
  const m = { g: 44, d: 12, h: 12, b: 24 }
  const geo = useMemo(() => {
    const ks = points.map((p) => p.k)
    const vals = points.map((p) => p.valeur)
    const dy = domaineJoli(Math.min(...vals), Math.max(...vals), 3)
    const x = echelle([Math.min(...ks) - 0.4, Math.max(...ks) + 0.4], [m.g, largeur - m.d])
    const y = echelle(dy.domaine, [hauteur - m.b, m.h])
    return { x, y, ticks: dy.graduations, ks }
  }, [points, largeur, m.g, m.d, m.h, m.b])
  if (points.length < 2) return null
  const pChoisi = points.find((p) => p.k === kChoisi)
  const pActif = actif !== null ? points.find((p) => p.k === actif) : undefined
  const surDeplacement = (e: PointerEvent<SVGSVGElement>) => {
    if (!refSvg.current) return
    const k = Math.round(geo.x.inverse(positionDans(e, refSvg.current).x))
    setActif(borner(k, geo.ks[0], geo.ks[geo.ks.length - 1]))
  }
  return (
    <div ref={ref} className="min-w-0">
      <p className="text-xs font-semibold text-slate-700">{titre}</p>
      <p className="text-[11px] text-slate-500">{aide}</p>
      <div className="relative mt-1">
        <svg
          ref={refSvg}
          width={largeur}
          height={hauteur}
          viewBox={`0 0 ${largeur} ${hauteur}`}
          role="img"
          aria-label={`${titre} selon le nombre de profils k : ${points.map((p) => `k = ${p.k} : ${nb(p.valeur, decimales)}`).join(' ; ')}. k retenu : ${kChoisi}.`}
          className="block"
          style={{ touchAction: 'pan-y' }}
          onPointerMove={surDeplacement}
          onPointerDown={surDeplacement}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActif(null)}
        >
          <rect x={geo.x(plage[0] - 0.4)} y={m.h} width={geo.x(plage[1] + 0.4) - geo.x(plage[0] - 0.4)} height={hauteur - m.b - m.h} fill={COULEURS.zone} />
          {geo.ticks.map((t) => (
            <g key={t}>
              <line x1={m.g} x2={largeur - m.d} y1={geo.y(t)} y2={geo.y(t)} stroke={COULEURS.grille} />
              <text x={m.g - 6} y={geo.y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill={COULEURS.texte3}>
                {nb(t, decimales)}
              </text>
            </g>
          ))}
          {geo.ks.map((k) => (
            <text key={k} x={geo.x(k)} y={hauteur - m.b + 15} textAnchor="middle" fontSize={10.5} fontWeight={k === kChoisi ? 700 : 400} fill={k === kChoisi ? COULEURS.encre : COULEURS.texte3}>
              {k}
            </text>
          ))}
          <path d={cheminLigne(points.map((p) => [geo.x(p.k), geo.y(p.valeur)] as const))} fill="none" stroke={COULEURS.texte2} strokeWidth={2} strokeLinejoin="round" />
          {points.map((p) => (
            <circle key={p.k} cx={geo.x(p.k)} cy={geo.y(p.valeur)} r={p.k === kChoisi ? 6 : 3.5} fill={p.k === kChoisi ? COULEURS.teal : COULEURS.texte2} stroke="#fff" strokeWidth={2} />
          ))}
          {pChoisi && (
            <text x={geo.x(pChoisi.k)} y={geo.y(pChoisi.valeur) - 11} textAnchor="middle" fontSize={11} fontWeight={700} fill={COULEURS.tealFonce} stroke="#fff" strokeWidth={3} paintOrder="stroke">
              k = {pChoisi.k}
            </text>
          )}
          {pActif && <line x1={geo.x(pActif.k)} x2={geo.x(pActif.k)} y1={m.h} y2={hauteur - m.b} stroke={COULEURS.texte2} strokeWidth={1} pointerEvents="none" />}
        </svg>
        {pActif && (
          <BulleGraphique
            x={geo.x(pActif.k)}
            y={geo.y(pActif.valeur)}
            largeur={largeur}
            hauteur={hauteur}
            titre={`k = ${pActif.k} profils${pActif.k === kChoisi ? ' (retenu)' : ''}`}
            lignes={[{ valeur: nb(pActif.valeur, decimales), libelle: titre.toLowerCase() }]}
          />
        )}
      </div>
    </div>
  )
}

export default function CoudeSilhouette({ coude, k, regle }: { coude: Array<{ k: number; inertie: number; silhouette: number }>; k: number; regle?: string }) {
  const valides = coude.filter((c) => Number.isFinite(c.k) && Number.isFinite(c.inertie) && Number.isFinite(c.silhouette))
  if (valides.length < 2) return null
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <MiniCourbe
          points={valides.map((c) => ({ k: c.k, valeur: c.inertie }))}
          kChoisi={k}
          titre="Inertie"
          aide="Plus elle est basse, plus les groupes sont serrés. On cherche le « coude »."
          decimales={0}
          plage={[3, 6]}
        />
        <MiniCourbe
          points={valides.map((c) => ({ k: c.k, valeur: c.silhouette }))}
          kChoisi={k}
          titre="Score de silhouette"
          aide="Plus il est haut, plus les groupes sont bien séparés."
          decimales={3}
          plage={[3, 6]}
        />
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Zone grisée : les valeurs de k testées (entre 3 et 6).{regle ? ` Règle : ${regle}.` : ''}
      </p>
    </div>
  )
}
