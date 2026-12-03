/**
 * Façade de l'immeuble logement par logement, aux couleurs du jumeau 3D (mêmes légendes, même calcul :
 * valeurLot du contrat 3D). Elle accompagne la capture 3D dans le Kit AG : on y lit la valeur de chaque logement.
 */
import { degres } from '../../format'
import { LEGENDES, valeurLot } from '../../three/contrat'
import type { Annee, Immeuble, Lot, Scenario, SolutionId } from '../../types'
import { cx } from '../../ui'

/** Texte lisible sur une couleur de fond (noir ou blanc selon la luminance). */
function texteSur(fond: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(fond)
  if (!m) return '#0f172a'
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => {
    const c = parseInt(h, 16) / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return l > 0.36 ? '#0f172a' : '#ffffff'
}

export function texteValeur(scenario: Scenario, v: number): string {
  if (scenario === 'canicule' || scenario === 'froid') return degres(v)
  return `${Math.round(v)}/100`
}

/** Dégradé CSS de la légende d'un scénario. */
export function degradeLegende(scenario: Scenario): string {
  const leg = LEGENDES[scenario]
  const etendue = leg.max - leg.min || 1
  return `linear-gradient(to right, ${leg.arrets.map(([v, c]) => `${c} ${((v - leg.min) / etendue) * 100}%`).join(', ')})`
}

export function LegendeScenario({ scenario, className }: { scenario: Scenario; className?: string }) {
  const leg = LEGENDES[scenario]
  return (
    <div className={cx('text-[10px] text-slate-600', className)}>
      <p className="mb-1 font-semibold text-slate-700">{leg.titre}</p>
      <div className="h-2 rounded-full" style={{ background: degradeLegende(scenario) }} aria-hidden />
      <div className="mt-0.5 flex justify-between tabular-nums">
        <span>{leg.libelleMin}</span>
        <span>{leg.libelleMax}</span>
      </div>
    </div>
  )
}

export function FacadeValeurs({
  b,
  lots,
  scenario,
  annee,
  travaux,
  className,
}: {
  b: Immeuble
  lots: Lot[]
  scenario: Scenario
  annee: Annee
  travaux?: SolutionId[]
  className?: string
}) {
  const parPosition = new Map(lots.map((l) => [`${l.etage}-${l.colonne}`, l]))
  const etages: number[] = []
  for (let e = b.niveaux; e >= 0; e--) etages.push(e)
  const valeurs = lots.map((l) => valeurLot(b, l, scenario, annee, travaux))
  const plusChaud = scenario === 'froid' ? Math.min(...valeurs.map((v) => v.valeur)) : Math.max(...valeurs.map((v) => v.valeur))
  return (
    <div
      className={cx('flex flex-col', className)}
      role="img"
      aria-label={`Façade de l’immeuble : ${LEGENDES[scenario].titre.toLowerCase()} logement par logement, ${annee}${travaux?.length ? ', avec le plan de travaux' : ', sans travaux'}.`}
    >
      <div className="mx-[-4px] h-2 rounded-t bg-slate-600" />
      <div className="grid flex-1 grid-cols-3 gap-[3px] bg-slate-300 p-[3px]">
        {etages.flatMap((e) =>
          [0, 1, 2].map((c) => {
            const lot = parPosition.get(`${e}-${c}`)
            if (!lot) return <div key={`${e}-${c}`} className="rounded-[3px] bg-slate-200" />
            const v = valeurLot(b, lot, scenario, annee, travaux)
            const pire = Math.abs(v.valeur - plusChaud) < 1e-9
            return (
              <div
                key={lot.id}
                className={cx('flex flex-col items-center justify-center rounded-[3px] px-0.5 py-[3px] text-center leading-none', pire && 'ring-2 ring-inset ring-slate-900')}
                style={{ background: v.couleur, color: texteSur(v.couleur) }}
              >
                <span className="text-[8.5px] font-semibold opacity-80">{lot.numero}</span>
                <span className="mt-[2px] font-display text-[11px] font-bold tabular-nums">{texteValeur(scenario, v.valeur)}</span>
              </div>
            )
          }),
        )}
      </div>
      <div className="mx-[-8px] h-1.5 rounded-full bg-slate-500" />
    </div>
  )
}
