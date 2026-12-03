/**
 * Dessin d'une pièce de 1 € ou de 2 € (vue de face), à l'échelle l'une de l'autre :
 * 1 € = couronne dorée et cœur argenté ; 2 € = couronne argentée et cœur doré.
 */
import { useId } from 'react'
import type { IdPiece } from './modele'
import { PIECES } from './modele'

export default function DessinPiece({ valeur, taille = 64 }: { valeur: IdPiece; taille?: number }) {
  const id = useId().replace(/:/g, '')
  const diametre = (taille * PIECES[valeur].diametreMm) / PIECES['2'].diametreMm
  const rCoeur = valeur === '1' ? 16.25 / 23.25 : 18.75 / 25.75
  const couronne = valeur === '1' ? `or-${id}` : `argent-${id}`
  const coeur = valeur === '1' ? `argent-${id}` : `or-${id}`
  const etoiles = Array.from({ length: 12 }, (_, k) => {
    const a = (-60 + (k * 120) / 11) * (Math.PI / 180)
    const r = (1 + rCoeur) / 2 * 50
    return { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) }
  })
  return (
    <svg width={diametre} height={diametre} viewBox="0 0 100 100" aria-hidden className="shrink-0 drop-shadow-sm">
      <defs>
        <radialGradient id={`or-${id}`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#fbe7a1" />
          <stop offset="45%" stopColor="#d6ad4f" />
          <stop offset="100%" stopColor="#9a7424" />
        </radialGradient>
        <radialGradient id={`argent-${id}`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#FBF6EE" />
          <stop offset="50%" stopColor="#c3c8cf" />
          <stop offset="100%" stopColor="#868d97" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="49" fill={`url(#${couronne})`} stroke="#746C62" strokeOpacity="0.45" strokeWidth="1" />
      <circle cx="50" cy="50" r="46" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.2" />
      {etoiles.map((e, i) => (
        <circle key={i} cx={e.x} cy={e.y} r="1.7" fill="#ffffff" fillOpacity="0.55" />
      ))}
      <circle cx="50" cy="50" r={rCoeur * 50} fill={`url(#${coeur})`} stroke="#5C564F" strokeOpacity="0.35" strokeWidth="0.8" />
      <text x="40" y="61" textAnchor="middle" fontSize="30" fontWeight="800" fill="#4A4540" fillOpacity="0.75" fontFamily="Inter, system-ui, sans-serif">
        {valeur}
      </text>
      <text x="40" y="72" textAnchor="middle" fontSize="7" fontWeight="700" fill="#4A4540" fillOpacity="0.7" fontFamily="Inter, system-ui, sans-serif">
        EURO
      </text>
      <path d="M58 38 q6 -4 10 1 q4 6 -2 9 q-6 2 -8 -3 z M60 54 q5 -2 8 2 q1 5 -5 6 q-5 -1 -3 -8 z" fill="#4A4540" fillOpacity="0.22" />
    </svg>
  )
}
