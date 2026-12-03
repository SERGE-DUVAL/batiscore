/**
 * « Vous êtes… » : le choix du locataire, en pastilles (prénom + logement), avec une coche pour ceux qui ont
 * déjà adhéré au Pacte. Sur mobile, la rangée défile horizontalement et la pastille choisie reste visible.
 */
import { Check } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Lot } from '../../types'
import { Avatar, cx } from '../../ui'

export default function ChoixLocataire({
  locataires,
  selection,
  adhesions,
  onChoisir,
}: {
  locataires: Lot[]
  selection: string
  adhesions: string[]
  onChoisir: (id: string) => void
}) {
  const refRangee = useRef<HTMLDivElement>(null)

  // Garde la pastille choisie visible dans la rangée (sans faire défiler la page).
  useEffect(() => {
    const rangee = refRangee.current
    const pastille = rangee?.querySelector<HTMLElement>(`[data-lot="${selection}"]`)
    if (!rangee || !pastille || rangee.scrollWidth <= rangee.clientWidth) return
    const gauche = pastille.offsetLeft - (rangee.clientWidth - pastille.offsetWidth) / 2
    rangee.scrollTo({ left: Math.max(0, gauche), behavior: 'smooth' })
  }, [selection])

  return (
    <div>
      <p id="choix-locataire" className="mb-2 text-sm font-semibold text-slate-700">
        Vous êtes…
      </p>
      <div
        ref={refRangee}
        role="radiogroup"
        aria-labelledby="choix-locataire"
        className="-mx-3 flex snap-x gap-2 overflow-x-auto px-3 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {locataires.map((l) => {
          const actif = l.id === selection
          const adhere = adhesions.includes(l.id)
          const nom = l.locataire?.nom ?? l.nom
          return (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={actif}
              data-lot={l.id}
              onClick={() => onChoisir(l.id)}
              aria-label={`${nom}, logement ${l.numero}${adhere ? ', a adhéré au Pacte' : ''}`}
              className={cx(
                'group relative flex shrink-0 snap-start items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2',
                actif
                  ? 'bg-teal-600 text-white shadow-md shadow-teal-900/10'
                  : 'bg-white text-slate-800 ring-1 ring-inset ring-slate-200 hover:ring-teal-300',
              )}
            >
              <span className="relative">
                <Avatar nom={nom} taille={32} className={actif ? 'ring-teal-500' : undefined} />
                {adhere && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-white"
                    aria-hidden
                  >
                    <Check size={10} strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="leading-tight">
                <span className="block whitespace-nowrap text-sm font-semibold">{nom}</span>
                <span className={cx('block text-[11px]', actif ? 'text-teal-50' : 'text-slate-500')}>Logement {l.numero}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
