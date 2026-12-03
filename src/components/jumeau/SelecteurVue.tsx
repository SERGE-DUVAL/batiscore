/**
 * Sélecteur des quatre vues du jumeau (toujours visible) : Immeuble · Points faibles · État de l'immeuble · Climat.
 * Pastille qui glisse sous l'onglet actif, compteurs (zones actives, signes d'usure), flèches du clavier.
 */
import { Building2, CloudSun, Eye, ScanSearch, type LucideIcon } from 'lucide-react'
import { useRef, type KeyboardEvent } from 'react'
import { cx } from '../../ui'
import type { Vue } from './calculs'

interface DefinitionVue {
  id: Vue
  libelle: string
  court: string
  aide: string
  Icone: LucideIcon
}

export const VUES: DefinitionVue[] = [
  { id: 'immeuble', libelle: 'Immeuble', court: 'Immeuble', aide: 'L’immeuble tel qu’on le voit dans la rue', Icone: Building2 },
  { id: 'points-faibles', libelle: 'Points faibles', court: 'Points faibles', aide: 'Vue technique éclatée : les zones qui vont céder', Icone: ScanSearch },
  { id: 'etat', libelle: 'État de l’immeuble', court: 'État', aide: 'Ses vraies couleurs, avec l’usure de l’année choisie', Icone: Eye },
  { id: 'climat', libelle: 'Climat', court: 'Climat', aide: 'Canicule, grand froid, sécheresse, orage', Icone: CloudSun },
]

export default function SelecteurVue({
  vue,
  onChange,
  compteurs,
}: {
  vue: Vue
  onChange: (v: Vue) => void
  /** Pastilles chiffrées par vue (ex. nombre de zones actives). */
  compteurs?: Partial<Record<Vue, { n: number; ton: 'rouge' | 'ambre'; titre: string }>>
}) {
  const boutons = useRef<Array<HTMLButtonElement | null>>([])
  const index = Math.max(0, VUES.findIndex((v) => v.id === vue))
  const technique = vue === 'points-faibles'

  function clavier(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    let j = i
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % VUES.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + VUES.length) % VUES.length
    else if (e.key === 'Home') j = 0
    else if (e.key === 'End') j = VUES.length - 1
    else return
    e.preventDefault()
    onChange(VUES[j].id)
    boutons.current[j]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label="Vue du jumeau 3D"
      className={cx(
        'relative grid grid-cols-4 rounded-2xl p-1 ring-1 ring-inset transition-colors duration-500',
        technique ? 'bg-[#163a40] ring-white/10' : 'bg-slate-100 ring-slate-200',
      )}
    >
      <span
        aria-hidden
        className={cx(
          'absolute bottom-1 left-1 top-1 rounded-xl shadow transition-[transform,background-color] duration-300 ease-out',
          technique ? 'bg-gradient-to-br from-plan-fond to-plan-fond2 ring-1 ring-plan-menthe/50' : 'bg-white ring-1 ring-slate-200',
        )}
        style={{ width: 'calc((100% - 0.5rem) / 4)', transform: `translateX(${index * 100}%)` }}
      />
      {VUES.map((v, i) => {
        const actif = v.id === vue
        const c = compteurs?.[v.id]
        return (
          <button
            key={v.id}
            ref={(el) => {
              boutons.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={actif}
            tabIndex={actif ? 0 : -1}
            title={v.aide}
            onClick={() => onChange(v.id)}
            onKeyDown={(e) => clavier(e, i)}
            className={cx(
              'relative z-10 flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11.5px] font-semibold leading-tight transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:flex-row sm:gap-2 sm:px-2 sm:py-2 sm:text-sm',
              actif
                ? technique
                  ? 'text-white'
                  : 'text-slate-900'
                : technique
                  ? 'text-white/65 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900',
            )}
          >
            <span className="relative">
              <v.Icone size={18} aria-hidden className={cx('transition', actif && (technique ? 'text-plan-menthe' : 'text-teal-600'))} />
              {c && c.n > 0 && (
                <span
                  className={cx(
                    'absolute -right-2.5 -top-2 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold leading-none text-white shadow ring-2 sm:hidden',
                    c.ton === 'rouge' ? 'bg-[#ff1f5a]' : 'bg-amber-500',
                    technique ? 'ring-[#163a40]' : 'ring-slate-100',
                  )}
                  title={c.titre}
                >
                  {c.n}
                </span>
              )}
            </span>
            <span className="max-w-full truncate">
              <span className="sm:hidden">{v.court}</span>
              <span className="hidden sm:inline">{v.libelle}</span>
            </span>
            {c && c.n > 0 && (
              <span
                className={cx(
                  'hidden h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold leading-none text-white shadow-sm sm:grid',
                  c.ton === 'rouge' ? 'bg-[#ff1f5a]' : 'bg-amber-500',
                )}
                title={c.titre}
                aria-label={c.titre}
              >
                {c.n}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
