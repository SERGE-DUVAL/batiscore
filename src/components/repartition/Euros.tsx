/**
 * Montant en euros suivi de la mention « estimation » (critère d'acceptation n° 7), avec une hauteur de
 * ligne fixe pour la pastille : elle reste compacte même à côté d'un grand chiffre.
 */
import { eur } from '../../format'
import { cx, Estimation } from '../../ui'

export function MontantEstime({
  valeur,
  className,
  sombre = false,
  suffixe,
}: {
  valeur: number | null | undefined
  className?: string
  sombre?: boolean
  /** Texte collé au montant, ex. « /mois ». */
  suffixe?: string
}) {
  return (
    <span className={cx('whitespace-nowrap tabular-nums', className)}>
      {eur(valeur)}
      {suffixe && <span className="text-[0.7em] font-semibold opacity-80">{suffixe}</span>}
      <Estimation sombre={sombre} className="leading-[14px]" />
    </span>
  )
}
