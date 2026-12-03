/**
 * Briques communes aux écrans « Plan et budget » et « Après travaux » : puces, montants animés,
 * passage de lettre (« D → B »), libellés des risques et raisons de non-pertinence des solutions.
 * Aucun calcul métier ici : les chiffres viennent tous du moteur (src/engine.ts).
 */
import { ArrowRight, BrickWall, CloudLightning, Snowflake, Sun, TrendingDown, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { SCENARIOS } from '../../data'
import { eur } from '../../format'
import type { Immeuble, Lettre, Lot, Scenario, SolutionId } from '../../types'
import { cx, Estimation, Montant, PastilleLettre } from '../../ui'
import { useEclat, useValeurAnimee } from './animation'

// ---------------------------------------------------------------------------
// Puces (étiquettes qui peuvent passer à la ligne, contrairement à <Badge>)
// ---------------------------------------------------------------------------

export type TonPuce = 'neutre' | 'chaud' | 'froid' | 'vert' | 'teal' | 'ambre' | 'rouge' | 'sombre'

const TONS_PUCE: Record<TonPuce, string> = {
  neutre: 'bg-slate-100 text-slate-700 ring-slate-200',
  chaud: 'bg-orange-50 text-orange-800 ring-orange-200',
  froid: 'bg-glacier-50 text-glacier-700 ring-glacier-200',
  vert: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  teal: 'bg-teal-50 text-teal-800 ring-teal-200',
  ambre: 'bg-amber-50 text-amber-900 ring-amber-200',
  rouge: 'bg-red-50 text-red-700 ring-red-200',
  sombre: 'bg-white/10 text-white ring-white/20',
}

export function Puce({ ton = 'neutre', icone, children, className, title }: { ton?: TonPuce; icone?: ReactNode; children: ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-4 ring-1 ring-inset', TONS_PUCE[ton], className)}>
      {icone && <span className="shrink-0" aria-hidden>{icone}</span>}
      <span>{children}</span>
    </span>
  )
}

// ---------------------------------------------------------------------------
// Montants animés
// ---------------------------------------------------------------------------

/** Montant en euros qui glisse vers sa nouvelle valeur, avec la mention « estimation ». */
export function MontantAnime({
  valeur,
  className,
  sombre = false,
  sansMention = false,
  signe,
  duree = 650,
  depart,
}: {
  valeur: number | null | undefined
  className?: string
  sombre?: boolean
  sansMention?: boolean
  /** Préfixe affiché devant le montant (ex. « − » pour une aide déduite). */
  signe?: string
  duree?: number
  depart?: number
}) {
  const v = useValeurAnimee(valeur ?? 0, { duree, depart })
  const eclat = useEclat(valeur)
  const absent = valeur === null || valeur === undefined || !Number.isFinite(valeur)
  return (
    <span className={cx('whitespace-nowrap rounded-md transition-colors duration-700', eclat && (sombre ? 'bg-white/15' : 'bg-teal-100/70'), className)}>
      {signe && !absent && signe}
      {absent ? '—' : eur(v)}
      {!sansMention && !absent && <Estimation sombre={sombre} className="leading-[14px]" />}
    </span>
  )
}

/**
 * Classe à poser sur la racine d'un écran : la mention « estimation » des composants partagés (<Montant>,
 * <BarreComparative>) hérite sinon de la hauteur de ligne des gros chiffres et paraît trop haute.
 */
export const CORRECTIF_ESTIMATION = '[&_.inline-block.uppercase]:leading-[14px]'

/** Nombre animé (heures, degrés…), formaté par la fonction donnée. */
export function NombreAnime({ valeur, format, duree = 900, depart, className }: { valeur: number; format: (v: number) => string; duree?: number; depart?: number; className?: string }) {
  const v = useValeurAnimee(valeur, { duree, depart })
  return <span className={className}>{format(v)}</span>
}

// ---------------------------------------------------------------------------
// Passage de lettre : « D → B »
// ---------------------------------------------------------------------------

export function PassageLettres({
  avant,
  apres,
  taille = 44,
  libelleAvant,
  libelleApres,
  sombre = false,
}: {
  avant: Lettre
  apres: Lettre
  taille?: number
  libelleAvant?: ReactNode
  libelleApres?: ReactNode
  sombre?: boolean
}) {
  const avecLibelles = libelleAvant !== undefined || libelleApres !== undefined
  return (
    <div className={cx('flex items-center', taille >= 56 ? 'gap-4' : 'gap-2')} role="img" aria-label={`Note ${avant}, puis ${apres} avec le plan`}>
      <div className="flex flex-col items-center gap-1.5">
        <PastilleLettre lettre={avant} taille={taille} className={cx('shadow-sm', sombre ? 'opacity-80' : 'opacity-90')} />
        {libelleAvant !== undefined && <span className={cx('text-[11px] font-semibold', sombre ? 'text-white/70' : 'text-slate-500')}>{libelleAvant}</span>}
      </div>
      <ArrowRight size={Math.max(14, taille * 0.4)} className={cx('shrink-0', sombre ? 'text-white/60' : 'text-slate-400', avecLibelles && '-mt-6')} aria-hidden />
      <div className="flex flex-col items-center gap-1.5">
        <PastilleLettre lettre={apres} taille={taille} className={cx('shadow-md', sombre ? 'ring-2 ring-white/80' : taille >= 56 ? 'ring-4 ring-white' : 'ring-2 ring-white')} />
        {libelleApres !== undefined && <span className={cx('text-[11px] font-semibold', sombre ? 'text-white/90' : 'text-slate-700')}>{libelleApres}</span>}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Libellés des risques (scénarios du jumeau 3D + valeur du bien)
// ---------------------------------------------------------------------------

export const ICONES_RISQUE: Record<Scenario | 'valeur', LucideIcon> = {
  canicule: Sun,
  froid: Snowflake,
  secheresse: BrickWall,
  orage: CloudLightning,
  valeur: TrendingDown,
}

export function libelleRisque(s: Scenario | 'valeur'): string {
  if (s === 'valeur') return 'Valeur et loyers'
  return SCENARIOS.find((x) => x.id === s)?.nom ?? s
}

/** Couleurs (fond de l'icône, texte) par famille de risque. */
export const TEINTES_RISQUE: Record<Scenario | 'valeur', string> = {
  canicule: 'bg-orange-100 text-orange-700',
  froid: 'bg-glacier-100 text-glacier-700',
  secheresse: 'bg-amber-100 text-amber-800',
  orage: 'bg-indigo-100 text-indigo-700',
  valeur: 'bg-violet-100 text-violet-700',
}

// ---------------------------------------------------------------------------
// Solutions non pertinentes : la raison, en clair
// ---------------------------------------------------------------------------

/** Pourquoi une solution ne s'applique pas à cet immeuble (à afficher quand estApplicable() est faux). */
export function raisonNonPertinente(id: SolutionId, b: Immeuble): string {
  switch (id) {
    case 'c1':
      return 'Le toit est déjà bien isolé.'
    case 'c2':
      return b.toit.type === 'tuiles' ? 'Toit en tuiles : pas de toit-terrasse à peindre.' : 'Le toit est déjà clair : il renvoie le soleil.'
    case 'c3':
      return 'La façade sud a déjà des protections solaires.'
    case 'c5':
      return 'Les colonnes d’eau sont déjà isolées contre le gel.'
    case 'c7':
      return 'L’immeuble a déjà une ventilation hygroréglable.'
    default:
      return 'Sans objet pour cet immeuble.'
  }
}

// ---------------------------------------------------------------------------
// Personnes
// ---------------------------------------------------------------------------

/** Nom court pour les titres : « Maya L. » → « Maya » ; les autres noms restent entiers. */
export function nomCourt(lot: Lot): string {
  if (lot.porteuse) return lot.nom.split(' ')[0] ?? lot.nom
  return lot.nom
}

/** « 3e étage », « 1er étage », « rez-de-chaussée ». */
export function libelleEtage(etage: number): string {
  if (etage <= 0) return 'rez-de-chaussée'
  return `${etage}${etage === 1 ? 'er' : 'e'} étage`
}

/** Montant + mention « estimation », version texte (pour les phrases à copier). */
export function texteMontant(x: number | null | undefined): string {
  return `${eur(x)} (estimation)`
}

export { Montant }
