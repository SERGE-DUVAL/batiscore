/**
 * Prévisions à 7 jours (cahier § 8 ter) : pour chaque jour, une barre de la température minimale (la nuit)
 * à la maximale (le jour), les seuils d'alerte en pointillés, et les jours de canicule surlignés.
 */
import { useId } from 'react'
import { aujourdhuiIso, jjmm } from '../../format'
import type { Episode, JourMeteo } from '../../hooks'
import { cx } from '../../ui'
import { useLargeur } from '../fissures/useLargeur'
import { dansEpisode, jourCourt, temp } from './modele'

const ORANGE = '#9B3D4A'
const ROUGE = '#B63C2F'
const BLEU = '#3F6B99'

const f1 = (x: number) => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 })

export default function GraphiquePrevisions({
  jours,
  seuils,
  episode,
}: {
  jours: JourMeteo[]
  seuils: { tmin: number; tmax: number }
  episode: Episode | null
}) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(640)
  const id = useId().replace(/:/g, '')
  const auj = aujourdhuiIso()
  const W = Math.max(280, largeur)
  const H = W < 480 ? 250 : 280
  const ml = 30
  const mr = 6
  const mt = 34
  const mb = 42
  const n = Math.max(1, jours.length)
  const cw = (W - ml - mr) / n
  const bw = Math.max(9, Math.min(18, cw * 0.34))

  const valeurs = jours.flatMap((j) => [j.tmax, j.tmin]).filter((v): v is number => v !== null && Number.isFinite(v))
  const lo = Math.floor(Math.min(seuils.tmin, ...valeurs) - 4)
  const hi = Math.ceil(Math.max(seuils.tmax, ...valeurs) + 3)
  const y = (t: number) => mt + ((hi - t) / Math.max(1, hi - lo)) * (H - mt - mb)
  const cxJour = (i: number) => ml + (i + 0.5) * cw

  // Graduations tous les 5 °C, sauf trop près d'un seuil (affiché en couleur)
  const graduations: number[] = []
  for (let t = Math.ceil(lo / 5) * 5; t <= hi; t += 5) {
    if (Math.abs(t - seuils.tmax) >= 2 && Math.abs(t - seuils.tmin) >= 2) graduations.push(t)
  }

  // Bande de l'épisode
  const i0 = episode ? jours.findIndex((j) => j.date === episode.debut) : -1
  const i1 = episode ? jours.findIndex((j) => j.date === episode.fin) : -1
  const bande = i0 >= 0 ? { x: ml + i0 * cw, w: ((i1 >= i0 ? i1 : jours.length - 1) - i0 + 1) * cw } : null

  const resume = jours
    .map((j) => `${jourCourt(j.date, auj)} ${jjmm(j.date)} : ${j.tmax === null ? 'inconnu' : temp(j.tmax)} le jour, ${j.tmin === null ? 'inconnu' : temp(j.tmin)} la nuit`)
    .join(' ; ')
  const ariaLabel = `Prévisions à ${jours.length} jours. ${resume}. Seuils d’alerte : ${temp(seuils.tmax)} le jour et ${temp(seuils.tmin)} la nuit.${
    episode ? ` Canicule du ${jjmm(episode.debut)} au ${jjmm(episode.fin)}.` : ' Pas de canicule.'
  }`

  return (
    <div>
      <div ref={ref} className="w-full">
        <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="block select-none">
          <defs>
            {jours.map((j, i) => {
              const haut = j.tmax !== null && j.tmax >= seuils.tmax ? ROUGE : '#AD5260'
              const bas = j.tmin !== null && j.tmin >= seuils.tmin ? '#AD5260' : '#6F9BC6'
              return (
                <linearGradient key={j.date} id={`${id}-g${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={haut} />
                  <stop offset="100%" stopColor={bas} />
                </linearGradient>
              )
            })}
          </defs>

          {bande && (
            <g>
              <rect x={bande.x + 2} y={mt - 26} width={bande.w - 4} height={H - mb - mt + 26 + 2} rx={12} fill="#FCF3F1" stroke="#F1C5BE" />
              <text x={bande.x + bande.w / 2} y={mt - 10} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#963126" letterSpacing={0.3}>
                {bande.w > 110 ? `CANICULE · ${episode?.nbJours ?? ''} JOURS` : 'CANICULE'}
              </text>
            </g>
          )}

          {/* Graduations */}
          {graduations.map((t) => (
            <g key={t}>
              <line x1={ml} x2={W - mr} y1={y(t)} y2={y(t)} stroke="#E8DDCC" strokeWidth={1} />
              <text x={ml - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10.5} fill="#746C62">
                {t}°
              </text>
            </g>
          ))}

          {/* Seuils d'alerte */}
          <line x1={ml} x2={W - mr} y1={y(seuils.tmax)} y2={y(seuils.tmax)} stroke={ORANGE} strokeWidth={1.5} strokeDasharray="5 4" />
          <text x={ml - 6} y={y(seuils.tmax) + 3.5} textAnchor="end" fontSize={10.5} fontWeight={800} fill="#82323E">
            {f1(seuils.tmax)}°
          </text>
          <line x1={ml} x2={W - mr} y1={y(seuils.tmin)} y2={y(seuils.tmin)} stroke={BLEU} strokeWidth={1.5} strokeDasharray="5 4" />
          <text x={ml - 6} y={y(seuils.tmin) + 3.5} textAnchor="end" fontSize={10.5} fontWeight={800} fill="#33577E">
            {f1(seuils.tmin)}°
          </text>

          {/* Barres min → max */}
          {jours.map((j, i) => {
            const cx = cxJour(i)
            const today = j.date === auj
            const enEpisode = dansEpisode(j.date, episode)
            if (j.tmax === null || j.tmin === null) {
              return (
                <text key={j.date} x={cx} y={(mt + H - mb) / 2} textAnchor="middle" fontSize={12} fill="#A99E8F">
                  —
                </text>
              )
            }
            const yH = y(j.tmax)
            const yB = y(j.tmin)
            const chaudJour = j.tmax >= seuils.tmax
            const chaudeNuit = j.tmin >= seuils.tmin
            return (
              <g key={j.date}>
                <rect x={cx - bw / 2} y={yH} width={bw} height={Math.max(bw, yB - yH)} rx={bw / 2} fill={`url(#${id}-g${i})`} />
                <circle cx={cx} cy={yH + bw / 2} r={bw / 2 - 2.5} fill="#fff" fillOpacity={0.9} />
                <circle cx={cx} cy={Math.max(yH + bw / 2, yB - bw / 2)} r={bw / 2 - 2.5} fill="#fff" fillOpacity={0.9} />
                <text x={cx} y={yH - 7} textAnchor="middle" fontSize={cw < 52 ? 11 : 12.5} fontWeight={800} fill={chaudJour ? '#963126' : '#82323E'} stroke={enEpisode ? '#FCF3F1' : '#fff'} strokeWidth={3.5} paintOrder="stroke">
                  {f1(j.tmax)}°
                </text>
                <text x={cx} y={Math.max(yH + bw, yB) + 15} textAnchor="middle" fontSize={cw < 52 ? 10.5 : 11.5} fontWeight={700} fill={chaudeNuit ? '#963126' : '#33577E'} stroke={enEpisode ? '#FCF3F1' : '#fff'} strokeWidth={3.5} paintOrder="stroke">
                  {f1(j.tmin)}°
                </text>
                <text x={cx} y={H - mb + 19} textAnchor="middle" fontSize={11.5} fontWeight={today || enEpisode ? 800 : 600} fill={enEpisode ? '#963126' : today ? '#2E2B28' : '#4A4540'}>
                  {jourCourt(j.date, auj)}
                </text>
                <text x={cx} y={H - mb + 33} textAnchor="middle" fontSize={10} fill="#746C62">
                  {jjmm(j.date)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600" aria-hidden>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full" style={{ background: 'linear-gradient(#AD5260, #6F9BC6)' }} />
          Max. le jour, min. la nuit
        </li>
        <li className="flex items-center gap-1.5">
          <span className="w-5 border-t-2 border-dashed" style={{ borderColor: ORANGE }} />
          Seuil jour ({temp(seuils.tmax)})
        </li>
        <li className="flex items-center gap-1.5">
          <span className="w-5 border-t-2 border-dashed" style={{ borderColor: BLEU }} />
          Seuil nuit ({temp(seuils.tmin)})
        </li>
        <li className={cx('flex items-center gap-1.5', !episode && 'opacity-60')}>
          <span className="h-3 w-4 rounded border border-red-200 bg-red-50" />
          Jours de canicule
        </li>
      </ul>
    </div>
  )
}
