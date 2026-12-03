/**
 * Formats d'affichage en français : montants « 160 000 € », températures « 38,2 °C », dates « 03/12 ».
 * Les espaces des milliers sont des espaces insécables fines (norme typographique française).
 */

const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Montant arrondi à l'euro : 160000 → « 160 000 € ». */
export function eur(x: number | null | undefined, arrondiA = 1): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—'
  const v = Math.round(x / arrondiA) * arrondiA
  return `${nf0.format(v)} €`
}

/** Montant arrondi à la centaine (pour les grands totaux) : 159 763 → « 159 800 € ». */
export function eurRond(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—'
  const pas = Math.abs(x) >= 10000 ? 100 : Math.abs(x) >= 1000 ? 10 : 1
  return eur(x, pas)
}

/** Montant compact : 160 000 → « 160 k€ », 1 250 000 → « 1,25 M€ ». */
export function eurCompact(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—'
  if (Math.abs(x) >= 1e6) return `${(x / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} M€`
  if (Math.abs(x) >= 1e4) return `${nf0.format(Math.round(x / 1000))} k€`
  return eur(x)
}

/** Nombre entier : 1250 → « 1 250 ». */
export function nombre(x: number | null | undefined, decimales = 0): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—'
  return decimales === 0 ? nf0.format(Math.round(x)) : x.toLocaleString('fr-FR', { maximumFractionDigits: decimales })
}

/** Température : 38.24 → « 38,2 °C ». */
export function degres(x: number | null | undefined, decimales = 1): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—'
  return `${decimales === 1 ? nf1.format(x) : x.toLocaleString('fr-FR', { maximumFractionDigits: decimales })} °C`
}

/** Écart de température signé : −8.2 → « −8,2 °C ». */
export function ecartDegres(x: number): string {
  const s = nf1.format(Math.abs(x))
  return `${x > 0 ? '+' : x < 0 ? '−' : ''}${s} °C`
}

/** Pourcentage : 0.31 → « 31 % ». */
export function pct(fraction: number | null | undefined, decimales = 0): string {
  if (fraction === null || fraction === undefined || !Number.isFinite(fraction)) return '—'
  return `${(fraction * 100).toLocaleString('fr-FR', { maximumFractionDigits: decimales })} %`
}

/** « 2026-12-03 » → « 03/12 » (badge « données en cache du JJ/MM »). */
export function jjmm(iso: string | null | undefined): string {
  if (!iso) return '—'
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  return m ? `${m[3]}/${m[2]}` : iso
}

/** « 2026-12-03 » → « 03/12/2026 ». */
export function dateFr(iso: string | null | undefined): string {
  if (!iso) return '—'
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

/** « 2026-07-16 » → « jeudi ». */
export function jourSemaine(iso: string): string {
  const d = new Date(`${iso}T12:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('fr-FR', { weekday: 'long' })
}

/** « 2026-07-16 » → « jeudi 16 juillet ». */
export function dateLongue(iso: string): string {
  const d = new Date(`${iso}T12:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}

/** Date du jour au format ISO (AAAA-MM-JJ), fuseau local. */
export function aujourdhuiIso(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Accord simple : pluriel(3, 'jour') → « 3 jours ». */
export function pluriel(n: number, mot: string, motPluriel?: string): string {
  const arrondi = Math.round(n * 10) / 10
  return `${nombre(arrondi, 1)} ${Math.abs(arrondi) >= 2 ? (motPluriel ?? `${mot}s`) : mot}`
}
