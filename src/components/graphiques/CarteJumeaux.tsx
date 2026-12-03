/**
 * Mini-carte des immeubles jumeaux (cahier § 15.3, analyse 2) : positions relatives autour de l'immeuble de la démo,
 * avec des cercles de distance. Aucune tuile de carte téléchargée : tout est dessiné en SVG (la démo marche hors ligne).
 * Survol ou focus d'un jumeau : il est mis en avant ici et dans le tableau (état partagé avec la page).
 */
import type { Jumeau } from '../../donnees/types'
import { cheminEtoile, COULEURS, nb, pasJoli, useLargeur } from './outils'

const M_PAR_DEGRE_LAT = 110574

export function distanceTexte(m: number): string {
  return m >= 1000 ? `${nb(m / 1000, 1)} km` : `${nb(Math.round(m / 10) * 10)} m`
}

export default function CarteJumeaux({
  lat,
  lon,
  nomDemo,
  jumeaux,
  actif,
  onActif,
}: {
  lat: number
  lon: number
  nomDemo: string
  jumeaux: Jumeau[]
  actif: number | null
  onActif: (i: number | null) => void
}) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(320)
  const hauteur = Math.min(Math.max(240, largeur * 0.9), 330)
  const cx = largeur / 2
  const cy = hauteur / 2 + 6
  const kLon = Math.cos((lat * Math.PI) / 180) * 111320
  const pos = jumeaux.map((j) => {
    const dx = Number.isFinite(j.lon) ? (j.lon - lon) * kLon : 0
    const dy = Number.isFinite(j.lat) ? (j.lat - lat) * M_PAR_DEGRE_LAT : 0
    return { dx, dy }
  })
  const dMax = Math.max(300, ...pos.map((p) => Math.hypot(p.dx, p.dy)), ...jumeaux.map((j) => j.distance_m || 0))
  const pas = pasJoli(dMax, 3)
  const nbAnneaux = Math.max(1, Math.ceil(dMax / pas))
  const rayonMax = Math.min(largeur, hauteur) / 2 - 18
  const k = rayonMax / (nbAnneaux * pas)
  const anneaux = Array.from({ length: nbAnneaux }, (_, i) => (i + 1) * pas)

  return (
    <div ref={ref} className="w-full select-none">
      <svg
        width={largeur}
        height={hauteur}
        viewBox={`0 0 ${largeur} ${hauteur}`}
        role="group"
        aria-label={`Position des ${jumeaux.length} immeubles jumeaux autour de ${nomDemo}`}
        className="block"
      >
        <rect x={0} y={0} width={largeur} height={hauteur} rx={16} fill={COULEURS.zone} />
        {anneaux.map((a) => (
          <g key={a}>
            <circle cx={cx} cy={cy} r={a * k} fill="none" stroke={COULEURS.axe} strokeWidth={1} />
            <text x={cx} y={cy - a * k - 4} textAnchor="middle" fontSize={10.5} fill={COULEURS.texte3} stroke={COULEURS.zone} strokeWidth={3} paintOrder="stroke">
              {distanceTexte(a)}
            </text>
          </g>
        ))}
        {/* Nord */}
        <g transform={`translate(${largeur - 22}, 24)`} aria-hidden>
          <path d="M0,-11 L5,4 L0,1 L-5,4 Z" fill={COULEURS.texte2} />
          <text y={16} textAnchor="middle" fontSize={10} fontWeight={700} fill={COULEURS.texte2}>
            N
          </text>
        </g>
        {/* Liens vers l'immeuble actif */}
        {actif !== null && pos[actif] && (
          <line x1={cx} y1={cy} x2={cx + pos[actif].dx * k} y2={cy - pos[actif].dy * k} stroke={COULEURS.encre} strokeWidth={1.5} strokeDasharray="3 3" />
        )}
        <path d={cheminEtoile(cx, cy, 13)} fill={COULEURS.etoile} stroke={COULEURS.encre} strokeWidth={1.5} strokeLinejoin="round" />
        <text x={cx} y={cy + 27} textAnchor="middle" fontSize={11} fontWeight={700} fill={COULEURS.encre} stroke={COULEURS.zone} strokeWidth={3} paintOrder="stroke">
          {nomDemo}
        </text>
        {jumeaux.map((j, i) => {
          const p = pos[i]
          const x = cx + p.dx * k
          const y = cy - p.dy * k
          const estActif = actif === i
          return (
            <g
              key={j.id}
              tabIndex={0}
              role="button"
              aria-label={`Jumeau n° ${i + 1}, à ${distanceTexte(j.distance_m)}, construit en ${j.annee}, similarité ${nb(j.similarite)} %`}
              onMouseEnter={() => onActif(i)}
              onMouseLeave={() => onActif(null)}
              onFocus={() => onActif(i)}
              onBlur={() => onActif(null)}
              onClick={() => onActif(estActif ? null : i)}
              className="cursor-pointer focus:outline-none"
            >
              <circle cx={x} cy={y} r={18} fill="transparent" />
              <circle cx={x} cy={y} r={estActif ? 13 : 10.5} fill={estActif ? COULEURS.tealFonce : COULEURS.encre} stroke="#fff" strokeWidth={2.5} />
              <text x={x} y={y} dy="0.35em" textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#fff" pointerEvents="none">
                {i + 1}
              </text>
              {estActif && (
                <text
                  x={x}
                  y={y + (y > hauteur - 40 ? -22 : 27)}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={700}
                  fill={COULEURS.encre}
                  stroke={COULEURS.zone}
                  strokeWidth={3}
                  paintOrder="stroke"
                  pointerEvents="none"
                >
                  {distanceTexte(j.distance_m)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
