/**
 * Où est la fissure ? Petit schéma de l'immeuble (façade sud, pignon est, cave, cour) avec les emplacements
 * du jumeau 3D (EMPLACEMENTS_FISSURE), et la même liste en boutons (accessible au clavier).
 * La zone de la mesure apparaîtra à cet endroit dans la 3D, en scénario sécheresse.
 */
import { MapPin } from 'lucide-react'
import { EMPLACEMENTS_FISSURE } from '../../three/contrat'
import { cx } from '../../ui'

/** Position des repères sur le schéma (viewBox 0 0 300 200). */
const POSITIONS: Record<string, [number, number]> = {
  'angle-so-rdc': [55, 141],
  'angle-se-rdc': [205, 141],
  'angle-ne-rdc': [245, 123],
  'facade-sud-rdc': [130, 139],
  'facade-sud-1': [92, 108],
  cave: [226, 158],
  cour: [100, 161],
}

function Schema({ valeur, onChange }: { valeur: string; onChange: (id: string) => void }) {
  const fenetres: Array<[number, number]> = []
  for (const y of [38, 68, 98, 128]) for (const x of [70, 121, 172]) fenetres.push([x, y])
  return (
    <svg viewBox="0 0 300 200" className="h-auto w-full" role="img" aria-label="Schéma de l’immeuble : choisissez l’emplacement de la fissure">
      {/* sol, cour et cave */}
      <path d="M0 150 H300" stroke="#A99E8F" strokeWidth="1.5" />
      <path d="M55 150 L205 150 L172 172 L22 172 Z" fill="#E8DDCC" stroke="#D3C6B2" />
      <text x="34" y="190" fontSize="9" fill="#746C62" fontWeight="600">cour</text>
      <path d="M205 150 L245 132 L245 158 L205 176 Z" fill="#F5EDE1" stroke="#746C62" strokeDasharray="3 2" />
      <text x="250" y="170" fontSize="9" fill="#746C62" fontWeight="600">cave</text>
      {/* toit, pignon est et façade sud */}
      <path d="M55 30 L95 12 L245 12 L205 30 Z" fill="#5C564F" />
      <path d="M205 30 L245 12 L245 132 L205 150 Z" fill="#D3C6B2" stroke="#A99E8F" />
      <rect x="55" y="30" width="150" height="120" fill="#FBF6EE" stroke="#A99E8F" />
      {[60, 90, 120].map((y) => (
        <path key={y} d={`M55 ${y} H205 L245 ${y - 18}`} stroke="#E8DDCC" fill="none" />
      ))}
      {fenetres.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="18" height="14" rx="1.5" fill="#C2D7EA" stroke="#98BBDA" strokeWidth="0.8" />
      ))}
      <rect x="121" y="128" width="18" height="22" rx="1.5" fill="#A99E8F" />
      <text x="60" y="27" fontSize="8.5" fill="#FBF6EE" fontWeight="600" dx="4" dy="-6">toit</text>
      <text x="8" y="134" fontSize="9" fill="#746C62" fontWeight="600">RDC</text>
      <text x="8" y="104" fontSize="9" fill="#746C62" fontWeight="600">1er</text>
      <text x="113" y="24" fontSize="8.5" fill="#E8DDCC" fontWeight="600">façade sud</text>
      <text x="211" y="58" fontSize="8.5" fill="#5C564F" fontWeight="600" transform="rotate(-24 211 58)">pignon est</text>

      {EMPLACEMENTS_FISSURE.map((e) => {
        const p = POSITIONS[e.id]
        if (!p) return null
        const actif = e.id === valeur
        return (
          <g key={e.id} className="cursor-pointer" onClick={() => onChange(e.id)} aria-hidden>
            <title>{e.libelle}</title>
            {actif && <circle cx={p[0]} cy={p[1]} r="11" fill="#2F5079" fillOpacity="0.2" className="motion-safe:animate-pulse" />}
            <circle cx={p[0]} cy={p[1]} r="13" fill="transparent" />
            <circle cx={p[0]} cy={p[1]} r={actif ? 6.5 : 5} fill={actif ? '#2F5079' : '#ffffff'} stroke={actif ? '#ffffff' : '#5C564F'} strokeWidth={actif ? 2.2 : 1.6} />
          </g>
        )
      })}
    </svg>
  )
}

export default function ChoixEmplacement({ valeur, onChange }: { valeur: string; onChange: (id: string) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)] sm:items-center">
      <div className="mx-auto w-full max-w-[280px] rounded-xl bg-white p-1 ring-1 ring-inset ring-slate-200">
        <Schema valeur={valeur} onChange={onChange} />
      </div>
      <div role="radiogroup" aria-label="Emplacement de la fissure" className="flex flex-wrap gap-1.5">
        {EMPLACEMENTS_FISSURE.map((e) => {
          const actif = e.id === valeur
          return (
            <button
              key={e.id}
              type="button"
              role="radio"
              aria-checked={actif}
              onClick={() => onChange(e.id)}
              className={cx(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold ring-1 ring-inset transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
                actif ? 'bg-teal-600 text-white ring-teal-600' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50',
              )}
            >
              {actif && <MapPin size={12} aria-hidden />}
              {e.libelle}
            </button>
          )
        })}
      </div>
    </div>
  )
}
