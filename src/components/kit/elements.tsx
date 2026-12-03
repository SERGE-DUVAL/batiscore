/**
 * Briques du document « Kit AG » : feuille A4 (à l'écran comme à l'impression), titres numérotés,
 * tuiles de chiffres clés et cellules de tableau. Les classes kit-* sont reprises par le style d'impression.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { cx } from '../../ui'

/** Zone utile d'une page A4 imprimée (marges @page de 14 mm × 12 mm), en px CSS (96 px par pouce). */
const LARGEUR_UTILE_PX = ((210 - 2 * 12) / 25.4) * 96
const HAUTEUR_UTILE_PX = ((297 - 2 * 14) / 25.4) * 96
/** Petite réserve pour les arrondis du moteur d'impression. */
const RESERVE_PX = 10

/**
 * Garde-fou d'impression : à l'écran, le contenu d'une feuille a exactement la largeur utile de la page imprimée.
 * On mesure donc sa hauteur (sans les éléments « écran seulement ») et, si elle dépasse la page, on réduit la feuille
 * à l'impression (variable --kit-zoom) pour qu'elle tienne toujours sur une seule page A4.
 */
function useAjustementPage() {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const feuille = ref.current
    const contenu = feuille?.querySelector<HTMLElement>('.kit-contenu')
    const pied = feuille?.querySelector<HTMLElement>('.kit-pied')
    if (!feuille || !contenu || !pied || typeof ResizeObserver === 'undefined') return
    const ajuster = () => {
      // Mesure valable seulement à la largeur de la page imprimée (pas sur un petit écran).
      if (Math.abs(contenu.clientWidth - LARGEUR_UTILE_PX) > 2) return
      let ecranSeul = 0
      contenu.querySelectorAll<HTMLElement>('.no-print').forEach((el) => {
        if (el.parentElement?.closest('.no-print')) return
        const s = window.getComputedStyle(el)
        if (s.display === 'none') return
        ecranSeul += el.getBoundingClientRect().height + (parseFloat(s.marginTop) || 0) + (parseFloat(s.marginBottom) || 0)
      })
      const hauteur = contenu.getBoundingClientRect().height - ecranSeul + pied.getBoundingClientRect().height + (parseFloat(window.getComputedStyle(pied).marginTop) || 0)
      const facteur = Math.min(1, (HAUTEUR_UTILE_PX - RESERVE_PX) / Math.max(1, hauteur))
      feuille.style.setProperty('--kit-zoom', facteur < 0.999 ? facteur.toFixed(3) : '1')
    }
    ajuster()
    const observateur = new ResizeObserver(() => ajuster())
    observateur.observe(contenu)
    return () => observateur.disconnect()
  }, [])
  return ref
}

/** Une page A4 : feuille blanche à l'écran, page imprimée à l'impression (saut de page après). */
export function Feuille({ numero, total, pied, children, className }: { numero: number; total: number; pied: string; children: ReactNode; className?: string }) {
  const ref = useAjustementPage()
  return (
    <article
      ref={ref}
      className={cx(
        'kit-feuille relative mx-auto flex w-full max-w-[210mm] flex-col rounded-xl bg-white px-4 py-5 text-[12.5px] leading-snug text-slate-800 shadow-carte ring-1 ring-slate-200 sm:min-h-[297mm] sm:px-[12mm] sm:py-[13mm]',
        className,
      )}
      aria-label={`Page ${numero} sur ${total}`}
    >
      <div className="flex-1">
        <div className="kit-contenu">{children}</div>
      </div>
      <footer className="kit-pied mt-4 flex items-center justify-between gap-3 border-t border-slate-200 pt-2 text-[10px] text-slate-400">
        <span className="truncate">{pied}</span>
        <span className="shrink-0 tabular-nums">
          Page {numero}/{total}
        </span>
      </footer>
    </article>
  )
}

/** Titre de section numéroté : « 1  Diagnostic climat ». */
export function TitreSection({ numero, children, aside }: { numero?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-end justify-between gap-x-3 gap-y-0.5 border-b-2 border-teal-600 pb-1.5">
      <h2 className="flex min-w-0 items-center gap-2 font-display text-[15px] font-bold leading-tight text-slate-900">
        {numero !== undefined && <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-md bg-teal-600 px-1.5 text-[12px] text-white">{numero}</span>}
        {children}
      </h2>
      {aside && <div className="text-[11px] text-slate-500 sm:shrink-0">{aside}</div>}
    </div>
  )
}

/** Bloc qui ne doit pas être coupé entre deux pages. */
export function Bloc({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('kit-bloc', className)}>{children}</section>
}

/** Tuile de chiffre clé. */
export function Tuile({ libelle, children, detail, ton = 'neutre' }: { libelle: ReactNode; children: ReactNode; detail?: ReactNode; ton?: 'neutre' | 'teal' | 'vert' | 'rouge' }) {
  const tons = {
    neutre: 'bg-slate-50 ring-slate-200',
    teal: 'bg-teal-600 text-white ring-teal-600',
    vert: 'bg-emerald-50 ring-emerald-200',
    rouge: 'bg-red-50 ring-red-200',
  }
  return (
    <div className={cx('kit-bloc rounded-lg px-2.5 py-2 ring-1 ring-inset', tons[ton])}>
      <p className={cx('text-[9.5px] font-semibold uppercase tracking-wide', ton === 'teal' ? 'text-teal-50' : 'text-slate-500')}>{libelle}</p>
      <div className="mt-0.5">{children}</div>
      {detail && <p className={cx('mt-0.5 text-[10px] leading-tight', ton === 'teal' ? 'text-teal-50' : 'text-slate-500')}>{detail}</p>}
    </div>
  )
}

/** Cellule d'en-tête de tableau du document. */
export function Th({ children, droite = false, className }: { children?: ReactNode; droite?: boolean; className?: string }) {
  return (
    <th scope="col" className={cx('px-1.5 py-1.5 text-[9.5px] font-semibold uppercase leading-tight tracking-wide text-slate-500', droite ? 'text-right' : 'text-left', className)}>
      {children}
    </th>
  )
}

/** Cellule de tableau du document (les montants, à droite, ne se coupent jamais). */
export function Td({ children, droite = false, dense = false, className }: { children?: ReactNode; droite?: boolean; dense?: boolean; className?: string }) {
  return (
    <td className={cx('px-1.5 align-top', dense ? 'py-[2px] leading-tight' : 'py-[3px]', droite && 'whitespace-nowrap text-right tabular-nums', className)}>
      {children}
    </td>
  )
}
