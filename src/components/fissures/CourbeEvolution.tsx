/**
 * Courbe d'évolution de la largeur d'une fissure (un emplacement), en SVG : zones de classement
 * (microfissure / fissure / lézarde), une étiquette par mesure, et le segment en alerte en rouge.
 */
import { dateFr } from '../../format'
import type { MesureFissure } from '../../types'
import { GRAVITES, graviteDe, mm, SEUIL_LEZARDE_MM, SEUIL_MICROFISSURE_MM, type AlerteEvolution } from './modele'
import { useLargeur } from './useLargeur'

function plafond(x: number): number {
  const pas = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 15, 20, 30, 50, 80]
  return pas.find((p) => p >= x) ?? Math.ceil(x)
}

export default function CourbeEvolution({ mesures, alerte, libelle }: { mesures: MesureFissure[]; alerte: AlerteEvolution | null; libelle: string }) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(520)
  const hauteur = 190
  const m = { g: 44, d: 14, h: 14, b: 30 }
  const l = Math.max(160, largeur)
  const lp = l - m.g - m.d
  const hp = hauteur - m.h - m.b
  const temps = mesures.map((x) => new Date(x.date.length <= 10 ? `${x.date}T12:00:00` : x.date).getTime())
  const t0 = Math.min(...temps)
  const t1 = Math.max(...temps)
  const etendue = t1 - t0
  const xDe = (t: number) => (etendue > 0 ? m.g + 18 + ((t - t0) / etendue) * (lp - 36) : m.g + lp / 2)
  const maxL = Math.max(...mesures.map((x) => x.largeurMm))
  const yMax = plafond(Math.max(0.5, maxL * 1.35))
  const yDe = (v: number) => m.h + hp - (Math.min(v, yMax) / yMax) * hp
  const graduations = [0, yMax / 2, yMax].map((v) => Math.round(v * 100) / 100)
  const zones = [
    { de: 0, a: SEUIL_MICROFISSURE_MM, couleur: '#5F8C70', nom: 'micro' },
    { de: SEUIL_MICROFISSURE_MM, a: SEUIL_LEZARDE_MM, couleur: '#D29F33', nom: 'fissure' },
    { de: SEUIL_LEZARDE_MM, a: Infinity, couleur: '#CF4A3B', nom: 'lézarde' },
  ]
  const points = mesures.map((x, i) => ({ x: xDe(temps[i]), y: yDe(x.largeurMm), mesure: x }))
  const resume = mesures.map((x) => `${mm(x.largeurMm)} le ${dateFr(x.date)}`).join(', ')
  // Ne garder que les dates lisibles (au moins 70 px d'écart)
  let dernierX = -Infinity
  const datesVisibles = new Set<number>()
  points.forEach((p, i) => {
    if (p.x - dernierX >= 70 || i === points.length - 1) {
      datesVisibles.add(i)
      dernierX = p.x
    }
  })

  return (
    <div ref={ref} className="w-full">
      <svg width="100%" height={hauteur} viewBox={`0 0 ${l} ${hauteur}`} role="img" aria-label={`Évolution de la fissure (${libelle}) : ${resume}.`} className="block">
        {zones.map((z) => {
          if (z.de >= yMax) return null
          const y1 = yDe(Math.min(z.a, yMax))
          const y2 = yDe(z.de)
          return (
            <g key={z.nom}>
              <rect x={m.g} y={y1} width={lp} height={Math.max(0, y2 - y1)} fill={z.couleur} fillOpacity={0.08} />
              {y2 - y1 > 16 && (
                <text x={l - m.d - 4} y={y1 + 12} textAnchor="end" fontSize="10.5" fontWeight="600" fill={z.couleur} fillOpacity={0.95}>
                  {z.nom}
                </text>
              )}
            </g>
          )
        })}
        {[SEUIL_MICROFISSURE_MM, SEUIL_LEZARDE_MM].map((s) =>
          s < yMax ? <line key={s} x1={m.g} x2={l - m.d} y1={yDe(s)} y2={yDe(s)} stroke="#746C62" strokeOpacity={0.5} strokeDasharray="4 4" /> : null,
        )}
        {graduations.map((v) => (
          <g key={v}>
            <line x1={m.g - 4} x2={m.g} y1={yDe(v)} y2={yDe(v)} stroke="#A99E8F" />
            <text x={m.g - 7} y={yDe(v) + 3.5} textAnchor="end" fontSize="10.5" fill="#746C62">
              {v.toLocaleString('fr-FR')}
            </text>
          </g>
        ))}
        <text x={4} y={m.h + 4} fontSize="10" fill="#746C62" fontWeight="600">
          mm
        </text>
        <line x1={m.g} x2={m.g} y1={m.h} y2={m.h + hp} stroke="#D3C6B2" />
        <line x1={m.g} x2={l - m.d} y1={m.h + hp} y2={m.h + hp} stroke="#D3C6B2" />

        {points.length > 1 && (
          <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#4A4540" strokeWidth={2} strokeLinejoin="round" />
        )}
        {alerte &&
          (() => {
            const a = points.find((p) => p.mesure.id === alerte.de.id)
            const b = points.find((p) => p.mesure.id === alerte.a.id)
            if (!a || !b) return null
            return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#B63C2F" strokeWidth={3.5} strokeLinecap="round" />
          })()}
        {points.map((p, i) => {
          const g = GRAVITES[graviteDe(p.mesure.largeurMm)]
          const texte = mm(p.mesure.largeurMm)
          const lt = texte.length * 6.3 + 10
          const tx = Math.min(Math.max(p.x, m.g + lt / 2), l - m.d - lt / 2)
          const ty = p.y - 12 < m.h + 6 ? p.y + 20 : p.y - 12
          return (
            <g key={p.mesure.id}>
              <circle cx={p.x} cy={p.y} r={6} fill={g.couleur} stroke="#fff" strokeWidth={2} />
              <rect x={tx - lt / 2} y={ty - 11} width={lt} height={15} rx={7.5} fill="#fff" fillOpacity={0.92} />
              <text x={tx} y={ty} textAnchor="middle" fontSize="11" fontWeight="700" fill="#2E2B28">
                {texte}
              </text>
              {datesVisibles.has(i) && (
                <text x={p.x} y={hauteur - 10} textAnchor="middle" fontSize="10.5" fill="#746C62">
                  {dateFr(p.mesure.date)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
