/**
 * Barre des années « comme un volume » : curseur continu de 2025 à 2050 (pas de 0,1 an), piste qui se remplit
 * du vert au rouge jusqu'au pouce, graduations cliquables 2025 · 2030 · 2040 · 2050, grande étiquette de l'année,
 * bouton Lecture / Pause et clavier (flèches : ±1 an, Page préc./suiv. : ±5 ans, Début / Fin, Espace : lecture).
 */
import { Pause, Play } from 'lucide-react'
import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { ANNEE_MAX, ANNEE_MIN } from '../../three/contrat'
import { cx } from '../../ui'
import { anneeAffichee, borneAnnee, couleurAnnee, couleurTexteAnnee, DEGRADE_ANNEES, positionAnnee, quantifierAnnee } from './calculs'

const GRADUATIONS = [2025, 2030, 2040, 2050]
const PETITES_GRADUATIONS = [2035, 2045]

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1, 7), 16)
  if (!Number.isFinite(n)) return `rgba(47, 80, 121, ${a})`
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

/** Repère posé sur la barre (ex. l'année où la note de l'immeuble se dégrade). */
export interface RepereAnnee {
  annee: number
  libelle: string
  couleur: string
}

export interface PropsBarreAnnees {
  valeur: number
  onChange: (v: number) => void
  lecture: boolean
  onLecture: () => void
  /** « superposee » : bandeau compact posé sur la 3D ; « carte » : carte pleine largeur sous la 3D (mobile). */
  variante?: 'superposee' | 'carte'
  sombre?: boolean
  /** Ce que montre l'année choisie (« 6e étage : 36,9 °C »), lu par les lecteurs d'écran. */
  detail?: string
  repere?: RepereAnnee | null
  /** Contenu ajouté à droite de la carte (variante « carte »). */
  aDroite?: ReactNode
  className?: string
}

export default function BarreAnnees({
  valeur,
  onChange,
  lecture,
  onLecture,
  variante = 'superposee',
  sombre = false,
  detail,
  repere,
  aDroite,
  className,
}: PropsBarreAnnees) {
  const v = borneAnnee(valeur)
  const p = positionAnnee(v) * 100
  const an = anneeAffichee(v)
  const couleur = couleurAnnee(v)
  const couleurTexte = couleurTexteAnnee(v, sombre)
  const carte = variante === 'carte'
  const hauteurPiste = carte ? 36 : 28
  const animation = useRef(0)
  const idDetail = useId()

  useEffect(() => () => cancelAnimationFrame(animation.current), [])

  /** Glissement doux vers une année (clic sur une graduation). */
  function allerA(cible: number) {
    cancelAnimationFrame(animation.current)
    const depart = v
    const arrivee = borneAnnee(cible)
    const t0 = performance.now()
    const duree = 480
    const pas = (t: number) => {
      const k = Math.min(1, (t - t0) / duree)
      const e = 1 - Math.pow(1 - k, 3)
      onChange(quantifierAnnee(depart + (arrivee - depart) * e))
      if (k < 1) animation.current = requestAnimationFrame(pas)
    }
    animation.current = requestAnimationFrame(pas)
  }

  function clavier(e: KeyboardEvent<HTMLInputElement>) {
    let cible: number
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        cible = Math.floor(v + 1e-6) + 1
        break
      case 'ArrowLeft':
      case 'ArrowDown':
        cible = Math.ceil(v - 1e-6) - 1
        break
      case 'PageUp':
        cible = v + 5
        break
      case 'PageDown':
        cible = v - 5
        break
      case 'Home':
        cible = ANNEE_MIN
        break
      case 'End':
        cible = ANNEE_MAX
        break
      case ' ':
      case 'Enter':
        e.preventDefault()
        onLecture()
        return
      default:
        return
    }
    e.preventDefault()
    cancelAnimationFrame(animation.current)
    onChange(quantifierAnnee(cible))
  }

  const boutonLecture = (
    <button
      type="button"
      onClick={onLecture}
      aria-pressed={lecture}
      aria-label={lecture ? 'Mettre en pause le défilement des années' : `Lecture : faire défiler les années jusqu’en ${ANNEE_MAX}`}
      title={lecture ? 'Pause' : `Lecture : ${ANNEE_MIN} → ${ANNEE_MAX} en 10 secondes`}
      className={cx(
        'relative grid shrink-0 place-items-center rounded-full shadow-md transition duration-150 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        carte ? 'h-11 w-11' : 'h-9 w-9',
        sombre
          ? 'bg-plan-menthe text-[#0E1B2D] focus-visible:ring-plan-menthe focus-visible:ring-offset-[#0E1B2D]'
          : 'bg-slate-900 text-white focus-visible:ring-teal-500',
      )}
    >
      {lecture && <span aria-hidden className={cx('absolute inset-0 animate-ping rounded-full', sombre ? 'bg-plan-menthe/40' : 'bg-slate-900/25')} />}
      {lecture ? (
        <Pause size={carte ? 18 : 15} fill="currentColor" strokeWidth={0} aria-hidden />
      ) : (
        <Play size={carte ? 18 : 15} fill="currentColor" strokeWidth={0} className="translate-x-px" aria-hidden />
      )}
    </button>
  )

  const piste = (
    <div className="relative" style={{ height: hauteurPiste }}>
      {/* Piste visuelle, alignée sur le centre du pouce (24 px : 12 px de chaque côté) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-3 top-1/2 h-2.5 -translate-y-1/2 rounded-full"
        style={{ background: sombre ? 'rgba(255,255,255,.16)' : '#E8DDCC', boxShadow: sombre ? 'inset 0 1px 2px rgba(0,0,0,.35)' : 'inset 0 1px 2px rgba(46, 43, 40,.12)' }}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{
            width: `${p}%`,
            backgroundImage: DEGRADE_ANNEES,
            backgroundSize: `${p > 0.5 ? 10000 / p : 100}% 100%`,
            boxShadow: `0 0 12px ${rgba(couleur, 0.55)}`,
          }}
        />
        {[...GRADUATIONS.slice(1, -1), ...PETITES_GRADUATIONS].map((g) => (
          <span
            key={g}
            className="absolute top-1/2 w-px -translate-y-1/2"
            style={{
              left: `${positionAnnee(g) * 100}%`,
              height: PETITES_GRADUATIONS.includes(g) ? 5 : 8,
              background: g <= v ? 'rgba(255,255,255,.75)' : sombre ? 'rgba(255,255,255,.35)' : 'rgba(46, 43, 40,.22)',
            }}
          />
        ))}
        {repere && repere.annee > ANNEE_MIN && repere.annee < ANNEE_MAX && (
          <span
            className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] ring-2"
            style={{ left: `${positionAnnee(repere.annee) * 100}%`, background: repere.couleur, ['--tw-ring-color' as string]: sombre ? '#0E1B2D' : '#fff' }}
          />
        )}
      </div>
      <input
        type="range"
        min={ANNEE_MIN}
        max={ANNEE_MAX}
        step={0.1}
        value={v}
        onChange={(e) => {
          cancelAnimationFrame(animation.current)
          onChange(quantifierAnnee(Number(e.target.value)))
        }}
        onPointerDown={() => cancelAnimationFrame(animation.current)}
        onKeyDown={clavier}
        className="jm-barre absolute inset-0 h-full w-full"
        style={{ '--jm-pouce': couleur, '--jm-halo': rgba(couleur, 0.3), '--jm-h': `${hauteurPiste}px` } as CSSProperties}
        aria-label={`Année de la projection, de ${ANNEE_MIN} à ${ANNEE_MAX}`}
        aria-valuetext={detail ? `${an} : ${detail}` : String(an)}
        aria-describedby={detail && carte ? idDetail : undefined}
      />
    </div>
  )

  const graduations = (
    <div className="relative mx-3 h-4" aria-hidden>
      {GRADUATIONS.map((g) => {
        const passee = g <= an
        return (
          <button
            key={g}
            type="button"
            tabIndex={-1}
            onClick={() => allerA(g)}
            className={cx(
              'absolute top-0 -translate-x-1/2 rounded px-1 text-[10.5px] font-semibold tabular-nums leading-4 transition',
              sombre ? (passee ? 'text-white/90 hover:text-white' : 'text-white/55 hover:text-white') : passee ? 'text-slate-700 hover:text-slate-900' : 'text-slate-400 hover:text-slate-700',
            )}
            style={{ left: `${positionAnnee(g) * 100}%` }}
          >
            {g}
          </button>
        )
      })}
      {repere && repere.annee > ANNEE_MIN && repere.annee < ANNEE_MAX && carte && (
        <span
          className={cx('pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold leading-4', sombre ? 'text-white' : 'text-slate-700')}
          style={{ left: `${positionAnnee(repere.annee) * 100}%`, transform: 'translate(-50%, 100%)' }}
        >
          {repere.libelle}
        </span>
      )}
    </div>
  )

  if (carte) {
    return (
      <div
        role="group"
        aria-label="Barre des années"
        className={cx(
          'rounded-2xl p-3 shadow-carte ring-1',
          sombre ? 'bg-gradient-to-br from-plan-fond to-plan-fond2 text-white ring-white/10' : 'bg-white text-slate-900 ring-slate-200/80',
          className,
        )}
      >
        <div className="flex items-center gap-3">
          {boutonLecture}
          <div className="min-w-0 flex-1">
            <p className={cx('truncate text-[11px] font-semibold uppercase tracking-wider', sombre ? 'text-white/65' : 'text-slate-500')}>Glissez les années</p>
            <p className="font-display text-[30px] font-bold leading-none tabular-nums tracking-tight" style={{ color: couleurTexte }}>
              {an}
            </p>
          </div>
          {detail && (
            <p id={idDetail} className={cx('max-w-[44%] text-right text-xs font-semibold leading-snug', sombre ? 'text-white/85' : 'text-slate-600')}>
              {detail}
            </p>
          )}
          {aDroite}
        </div>
        <div className="mt-2">
          {piste}
          {graduations}
          {repere && carte && <div className="h-3" aria-hidden />}
        </div>
      </div>
    )
  }

  return (
    <div
      role="group"
      aria-label="Barre des années"
      className={cx(
        'flex items-center gap-2 rounded-2xl py-1.5 pl-1.5 pr-2 shadow-lg ring-1 backdrop-blur-md sm:gap-2.5',
        sombre ? 'bg-[#0E1B2D]/75 text-white ring-white/15' : 'bg-white/90 text-slate-900 ring-black/5',
        className,
      )}
    >
      {boutonLecture}
      <div className="w-[3.7rem] shrink-0 leading-none">
        <span className="block font-display text-[26px] font-bold tabular-nums tracking-tight" style={{ color: couleurTexte }}>
          {an}
        </span>
        <span className={cx('mt-0.5 block text-[10px] font-semibold uppercase tracking-wider', sombre ? 'text-white/60' : 'text-slate-500')}>Année</span>
      </div>
      <div className="min-w-0 flex-1">
        {piste}
        {graduations}
      </div>
    </div>
  )
}
