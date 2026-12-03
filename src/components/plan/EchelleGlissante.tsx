/**
 * Échelle A–E qui glisse de lettre en lettre (cahier § 7 point 11 : « animation du score D → B »).
 * Le curseur suit le score de l'immeuble (scoreGlobal du moteur) ; la lettre affichée vient de lettre() du moteur,
 * avec les seuils du moteur (HYPOTHESES.seuilsLettres). Le curseur marque une courte pause sur chaque lettre
 * intermédiaire, puis une célébration sobre (onde + quelques confettis) salue la nouvelle note.
 * Tout respecte le réglage système « réduire les animations » (le curseur est alors posé directement).
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { COULEURS_LETTRES, HYPOTHESES, LETTRES, lettre } from '../../engine'
import type { Lettre } from '../../types'
import { cx } from '../../ui'
import { prefereMoinsDeMouvement } from './animation'

const SEUILS = HYPOTHESES.seuilsLettres
/** Bornes de chaque lettre sur l'échelle 0–100 (A, B, C, D, E). */
const BORNES: number[] = [0, SEUILS.A, SEUILS.B, SEUILS.C, SEUILS.D, 100]

/** Couleur du texte sur une pastille (le jaune C demande un texte sombre). */
function encre(l: Lettre): string {
  return l === 'B' || l === 'C' || l === 'D' ? '#2E2B28' : '#ffffff'
}

const NB = LETTRES.length

/** Centre d'une lettre sur l'échelle (0–1) : chaque lettre occupe un cinquième de la largeur. */
function centre(i: number): number {
  return (i + 0.5) / NB
}

/** Score au milieu d'une lettre (pause sur une lettre intermédiaire). */
function milieu(i: number): number {
  return ((BORNES[i] ?? 0) + (BORNES[i + 1] ?? 100)) / 2
}

interface Point {
  /** Position sur l'échelle (0–1). */
  p: number
  /** Score affiché à cette position. */
  s: number
  /** Le curseur marque une pause ici (centre d'une lettre intermédiaire). */
  pause?: boolean
}

/**
 * Trajet du curseur : centre de la lettre de départ → frontière (au seuil exact du moteur) → centre de la lettre
 * suivante (pause) → … → centre de la lettre d'arrivée. Le score affiché suit la position, si bien que la lettre
 * (calculée par lettre(score)) change exactement quand le curseur franchit une frontière.
 */
function trajet(de: number, a: number): Point[] {
  const iDe = LETTRES.indexOf(lettre(de))
  const iA = LETTRES.indexOf(lettre(a))
  const points: Point[] = [{ p: centre(iDe), s: de }]
  if (iDe !== iA && iDe >= 0 && iA >= 0) {
    const pas = iA < iDe ? -1 : 1
    for (let i = iDe; i !== iA; i += pas) {
      const j = i + pas
      // Frontière entre la lettre i et la lettre j, et seuil correspondant du moteur.
      points.push(pas < 0 ? { p: i / NB, s: BORNES[i] ?? 0 } : { p: (i + 1) / NB, s: BORNES[i + 1] ?? 100 })
      if (j !== iA) points.push({ p: centre(j), s: milieu(j), pause: true })
    }
  }
  points.push({ p: centre(iA), s: a })
  return points
}

/** Score à une position donnée du trajet (interpolation entre les points, positions monotones). */
function scoreA(points: Point[], p: number): number {
  for (let k = 0; k < points.length - 1; k++) {
    const x = points[k]
    const y = points[k + 1]
    if (!x || !y) continue
    const dans = (p - x.p) * (p - y.p) <= 0
    if (dans && x.p !== y.p) return x.s + ((y.s - x.s) * (p - x.p)) / (y.p - x.p)
  }
  return points[points.length - 1]?.s ?? 0
}

const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)

interface EtatCurseur {
  pos: number
  score: number
  termine: boolean
}

/** Fait glisser le curseur de lettre en lettre, avec une pause sur chaque lettre intermédiaire. */
function useTrajet(de: number, a: number, delai: number): EtatCurseur {
  const [etat, setEtat] = useState<EtatCurseur>(() => {
    const t = trajet(de, a)
    return { pos: t[0]?.p ?? 0, score: de, termine: de === a }
  })
  useEffect(() => {
    const points = trajet(de, a)
    const depart = points[0]
    const arrivee = points[points.length - 1]
    if (!depart || !arrivee) return
    if (!Number.isFinite(de) || !Number.isFinite(a) || de === a || prefereMoinsDeMouvement()) {
      setEtat({ pos: arrivee.p, score: a, termine: true })
      return
    }
    setEtat({ pos: depart.p, score: de, termine: false })
    // Les arrêts : départ, centres des lettres intermédiaires, arrivée.
    const arrets = points.filter((pt, i) => i === 0 || i === points.length - 1 || pt.pause)
    const PAUSE = 380
    const troncons = arrets.slice(1).map((fin, k) => {
      const debut = arrets[k] ?? depart
      return { debut, fin, duree: Math.max(700, Math.abs(fin.p - debut.p) * 4200) }
    })
    let raf = 0
    let t0 = -1
    const pas = (t: number) => {
      if (t0 < 0) t0 = t
      let reste = t - t0
      for (let k = 0; k < troncons.length; k++) {
        const tr = troncons[k]
        if (!tr) continue
        if (reste <= tr.duree) {
          const u = ease(reste / tr.duree)
          const pos = tr.debut.p + (tr.fin.p - tr.debut.p) * u
          const score = tr.debut.p === tr.fin.p ? tr.debut.s + (tr.fin.s - tr.debut.s) * u : scoreA(points, pos)
          setEtat({ pos, score, termine: false })
          raf = window.requestAnimationFrame(pas)
          return
        }
        reste -= tr.duree
        if (k < troncons.length - 1) {
          if (reste <= PAUSE) {
            setEtat({ pos: tr.fin.p, score: tr.fin.s, termine: false })
            raf = window.requestAnimationFrame(pas)
            return
          }
          reste -= PAUSE
        }
      }
      setEtat({ pos: arrivee.p, score: a, termine: true })
    }
    const minuteur = window.setTimeout(() => {
      raf = window.requestAnimationFrame(pas)
    }, delai)
    return () => {
      window.clearTimeout(minuteur)
      window.cancelAnimationFrame(raf)
    }
  }, [de, a, delai])
  return etat
}

// ---------------------------------------------------------------------------
// Confettis (une seule salve, discrète)
// ---------------------------------------------------------------------------

const COULEURS_CONFETTIS = ['#8DB255', '#46678E', '#3F8E5F', '#C2717D', '#6F9BC6', '#E7C782']

function Confettis() {
  const conteneur = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = conteneur.current
    if (!el || prefereMoinsDeMouvement() || typeof el.animate !== 'function') return
    const animations: Animation[] = []
    Array.from(el.children).forEach((enfant, i) => {
      const angle = (i / el.children.length) * Math.PI * 2 + (i % 3) * 0.35
      const distance = 58 + ((i * 37) % 46)
      const dx = Math.cos(angle) * distance
      const dy = Math.sin(angle) * distance * 0.8 - 18
      const rotation = ((i * 73) % 360) - 180
      animations.push(
        (enfant as HTMLElement).animate(
          [
            { transform: 'translate(-50%, -50%) scale(0.4) rotate(0deg)', opacity: 0 },
            { transform: `translate(calc(-50% + ${dx * 0.55}px), calc(-50% + ${dy * 0.55}px)) scale(1) rotate(${rotation / 2}deg)`, opacity: 1, offset: 0.35 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 26}px)) scale(0.9) rotate(${rotation}deg)`, opacity: 0 },
          ],
          { duration: 1300 + ((i * 53) % 400), easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' },
        ),
      )
    })
    return () => animations.forEach((a) => a.cancel())
  }, [])
  return (
    <div ref={conteneur} className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden>
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          className={cx('absolute left-0 top-0 block opacity-0', i % 3 === 0 ? 'h-2 w-2 rounded-full' : 'h-2.5 w-1.5 rounded-sm')}
          style={{ background: COULEURS_CONFETTIS[i % COULEURS_CONFETTIS.length] }}
        />
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// L'échelle
// ---------------------------------------------------------------------------

export function EchelleGlissante({ scoreAvant, scoreApres, delai = 700 }: { scoreAvant: number; scoreApres: number; delai?: number }) {
  const { pos, score, termine } = useTrajet(scoreAvant, scoreApres, delai)
  const courante = lettre(score)
  const lAvant = lettre(scoreAvant)
  const lApres = lettre(scoreApres)
  const progres = LETTRES.indexOf(lApres) < LETTRES.indexOf(lAvant)
  const posAvant = centre(LETTRES.indexOf(lAvant))
  const posApres = centre(LETTRES.indexOf(lApres))

  // Le curseur reste entièrement dans l'échelle, même au tout début ou à la toute fin.
  const gauche = (p: number) => `clamp(30px, ${(p * 100).toFixed(3)}%, calc(100% - 30px))`

  return (
    <div className="select-none">
      <div className="relative pb-9 pt-9">
        {/* Repère « aujourd'hui » (au-dessus de l'échelle) */}
        <div className="absolute top-0 -translate-x-1/2 text-center" style={{ left: gauche(posAvant) }}>
          <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
            Aujourd’hui : {lAvant}
          </span>
        </div>

        {/* Les 5 lettres */}
        <div
          className="relative flex h-12 gap-1 sm:h-14"
          role="img"
          aria-label={`Note de l’immeuble : ${lAvant} aujourd’hui, ${lApres} après les travaux (score ${Math.round(scoreAvant)} puis ${Math.round(scoreApres)} sur 100)`}
        >
          {LETTRES.map((l, i) => {
            const active = l === courante
            return (
              <div
                key={l}
                className={cx(
                  'grid flex-1 place-items-center font-display text-lg font-bold transition-opacity duration-150 sm:text-xl',
                  i === 0 && 'rounded-l-2xl',
                  i === LETTRES.length - 1 && 'rounded-r-2xl',
                  i > 0 && i < LETTRES.length - 1 && 'rounded-md',
                  i === 0 && 'rounded-r-md',
                  i === LETTRES.length - 1 && 'rounded-l-md',
                )}
                style={{ background: COULEURS_LETTRES[l], color: encre(l), opacity: active ? 1 : 0.32 }}
                aria-hidden
              >
                {l}
              </div>
            )
          })}

          {/* Fantôme de la note de départ */}
          <div
            className="pointer-events-none absolute -top-2 bottom-[-8px] w-[60px] -translate-x-1/2 rounded-2xl border-2 border-dashed border-slate-500/60 sm:w-[66px]"
            style={{ left: gauche(posAvant) }}
            aria-hidden
          />

          {/* Le curseur qui glisse */}
          <div className="pointer-events-none absolute -top-3 bottom-[-12px] w-[60px] -translate-x-1/2 sm:w-[66px]" style={{ left: gauche(pos) }} aria-hidden>
            {termine && progres && (
              <>
                <span
                  className="absolute inset-0 rounded-2xl ring-4 motion-safe:animate-[onde_1.6s_ease-out_2]"
                  style={{ '--tw-ring-color': COULEURS_LETTRES[lApres], opacity: 0 } as CSSProperties}
                />
                <Confettis />
              </>
            )}
            <div
              className="relative grid h-full w-full place-items-center rounded-2xl font-display text-4xl font-bold shadow-xl ring-4 ring-white sm:text-[42px]"
              style={{ background: COULEURS_LETTRES[courante], color: encre(courante) }}
            >
              {courante}
            </div>
          </div>
        </div>

        {/* Repère « après travaux » (sous l'échelle), affiché à l'arrivée */}
        {scoreAvant !== scoreApres && (
          <div
            className={cx('absolute bottom-0 -translate-x-1/2 text-center transition-opacity duration-500', termine ? 'opacity-100' : 'opacity-0')}
            style={{ left: gauche(posApres) }}
          >
            <span className="whitespace-nowrap rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">Après travaux : {lApres}</span>
          </div>
        )}
      </div>
      <div className="mt-1 flex justify-between text-[11px] font-medium text-slate-500" aria-hidden>
        <span>A : très bien armé face au climat</span>
        <span>E : très exposé</span>
      </div>
      <p className="mt-3 text-center text-sm text-slate-600">
        Score climat : <strong className="text-slate-900">{Math.round(scoreAvant)}</strong> →{' '}
        <strong className="inline-block min-w-[2ch] tabular-nums text-emerald-700">{Math.round(score)}</strong> sur 100
        <span className="block text-xs text-slate-500">Plus le score est bas, mieux l’immeuble résiste aux canicules, au gel, aux fissures et aux orages.</span>
      </p>
    </div>
  )
}
