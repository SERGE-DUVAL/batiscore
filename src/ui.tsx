/**
 * Composants d'interface partagés de CasaScore (cahier § 9) : sobres, accessibles (contrastes AA, aria-label),
 * pensés pour le mobile d'abord. Tous les écrans s'appuient sur eux pour garder une interface cohérente.
 */
import { Check, Copy, HelpCircle, MessageCircle, X } from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { COULEURS_LETTRES, LETTRES, TEXTE_SUR_LETTRE } from './engine'
import { eur, jjmm } from './format'
import type { Lettre, Provenance } from './types'

/** Concatène des classes CSS en ignorant les valeurs vides. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}

// ---------------------------------------------------------------------------
// Identité
// ---------------------------------------------------------------------------

/**
 * Pictogramme CasaScore : une maison crème sur un carré bleu nuit, la porte en bordeaux
 * (même dessin que public/favicon.svg). `inverse` : carré crème et maison bleu nuit, pour les fonds sombres.
 */
export function IconeCasa({ taille = 32, inverse = false, className }: { taille?: number; inverse?: boolean; className?: string }) {
  const fond = inverse ? '#FBF6EE' : '#1F3A5F'
  const trait = inverse ? '#1F3A5F' : '#FBF6EE'
  return (
    <svg width={taille} height={taille} viewBox="0 0 64 64" className={cx('shrink-0', className)} aria-hidden focusable="false">
      <rect width="64" height="64" rx="15" fill={fond} />
      <path d="M13 31.5 32 15l19 16.5" fill="none" stroke={trait} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 28v18.5a3.5 3.5 0 0 0 3.5 3.5h18a3.5 3.5 0 0 0 3.5-3.5V28" fill="none" stroke={trait} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M27 52.5V39a5 5 0 0 1 10 0v13.5z" fill="#9B3D4A" />
    </svg>
  )
}

/** Logo : le pictogramme maison et le nom en Space Grotesk, « Casa » en bleu nuit et « Score » en bordeaux. */
export function Logo({ taille = 32, avecTexte = true, clair = false }: { taille?: number; avecTexte?: boolean; clair?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2" aria-label="CasaScore">
      <IconeCasa taille={taille} inverse={clair} />
      {avecTexte && (
        <span className={cx('font-display font-bold tracking-tight', clair ? 'text-white' : 'text-teal-700')} style={{ fontSize: taille * 0.62 }}>
          Casa<span className={clair ? 'text-sable' : 'text-bordeaux'}>Score</span>
        </span>
      )}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Mise en page
// ---------------------------------------------------------------------------

export function Card({
  children,
  className,
  titre,
  sousTitre,
  action,
  icone,
  id,
  style,
}: {
  children?: ReactNode
  className?: string
  titre?: ReactNode
  sousTitre?: ReactNode
  action?: ReactNode
  icone?: ReactNode
  id?: string
  style?: CSSProperties
}) {
  return (
    <section id={id} style={style} className={cx('rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-5', className)}>
      {(titre || action) && (
        <header className="mb-3 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            {icone && <span className="mt-0.5 shrink-0 text-teal-600">{icone}</span>}
            <div className="min-w-0">
              {titre && <h3 className="font-display text-base font-semibold leading-tight text-slate-900 sm:text-lg">{titre}</h3>}
              {sousTitre && <p className="mt-0.5 text-sm text-slate-500">{sousTitre}</p>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

/** Titre de page : grand titre, phrase d'accroche et actions. */
export function EnTetePage({ titre, sousTitre, surTitre, actions }: { titre: ReactNode; sousTitre?: ReactNode; surTitre?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {surTitre && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-teal-700">{surTitre}</p>}
        <h1 className="font-display text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">{titre}</h1>
        {sousTitre && <p className="mt-1.5 max-w-3xl text-[15px] text-slate-600">{sousTitre}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Section({ titre, sousTitre, children, id, className }: { titre?: ReactNode; sousTitre?: ReactNode; children: ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} className={cx('mt-8', className)}>
      {titre && <h2 className="font-display text-xl font-bold text-slate-900">{titre}</h2>}
      {sousTitre && <p className="mt-1 text-sm text-slate-600">{sousTitre}</p>}
      <div className={titre || sousTitre ? 'mt-4' : ''}>{children}</div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Boutons et contrôles
// ---------------------------------------------------------------------------

type VarianteBouton = 'primaire' | 'secondaire' | 'fantome' | 'danger' | 'orange' | 'sombre'

// Palette CasaScore : l'action principale est en bordeaux, la confiance (actions secondaires) en bleu nuit.
const VARIANTES: Record<VarianteBouton, string> = {
  primaire: 'bg-bordeaux text-white hover:bg-bordeaux-fonce focus-visible:ring-bordeaux shadow-sm',
  secondaire: 'bg-white text-teal-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 focus-visible:ring-teal-500',
  fantome: 'bg-transparent text-slate-700 hover:bg-slate-100 focus-visible:ring-teal-500',
  danger: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500 shadow-sm',
  // Appel à l'action sur fond sombre (accueil) : même bordeaux, cerné de clair pour se détacher du bleu nuit
  orange: 'bg-bordeaux text-white ring-1 ring-inset ring-white/25 hover:bg-bordeaux-fonce focus-visible:ring-sable shadow-md',
  sombre: 'bg-teal-800 text-white hover:bg-teal-900 focus-visible:ring-teal-400 shadow-sm',
}

export function Bouton({
  variante = 'primaire',
  taille = 'md',
  icone,
  iconeDroite,
  className,
  children,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: VarianteBouton
  taille?: 'sm' | 'md' | 'lg'
  icone?: ReactNode
  iconeDroite?: ReactNode
}) {
  const tailles = { sm: 'h-8 px-3 text-sm gap-1.5', md: 'h-10 px-4 text-sm gap-2', lg: 'h-12 px-5 text-base gap-2' }
  return (
    <button
      type={type}
      className={cx(
        'inline-flex select-none items-center justify-center rounded-xl font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        tailles[taille],
        VARIANTES[variante],
        className,
      )}
      {...props}
    >
      {icone}
      {children}
      {iconeDroite}
    </button>
  )
}

/** Lien stylé comme un bouton (navigation par hash : href="#/diagnostic"). */
export function LienBouton({
  href,
  variante = 'primaire',
  taille = 'md',
  icone,
  iconeDroite,
  className,
  children,
  cible,
  onClick,
}: {
  href: string
  variante?: VarianteBouton
  taille?: 'sm' | 'md' | 'lg'
  icone?: ReactNode
  iconeDroite?: ReactNode
  className?: string
  children: ReactNode
  cible?: '_blank'
  onClick?: () => void
}) {
  const tailles = { sm: 'h-8 px-3 text-sm gap-1.5', md: 'h-10 px-4 text-sm gap-2', lg: 'h-12 px-5 text-base gap-2' }
  return (
    <a
      href={href}
      target={cible}
      rel={cible ? 'noopener noreferrer' : undefined}
      onClick={onClick}
      className={cx(
        'inline-flex select-none items-center justify-center rounded-xl font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        tailles[taille],
        VARIANTES[variante],
        className,
      )}
    >
      {icone}
      {children}
      {iconeDroite}
    </a>
  )
}

export interface OptionSegment<T extends string | number> {
  valeur: T
  libelle: ReactNode
  icone?: ReactNode
  titre?: string
}

/** Sélecteur segmenté (onglets compacts). */
export function Segmented<T extends string | number>({
  options,
  valeur,
  onChange,
  ariaLabel,
  taille = 'md',
  sombre = false,
  pleineLargeur = false,
  className,
}: {
  options: OptionSegment<T>[]
  valeur: T
  onChange: (v: T) => void
  ariaLabel: string
  taille?: 'sm' | 'md'
  sombre?: boolean
  pleineLargeur?: boolean
  className?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cx(
        'inline-flex rounded-xl p-1',
        sombre ? 'bg-slate-900/70 ring-1 ring-white/10 backdrop-blur' : 'bg-slate-100 ring-1 ring-inset ring-slate-200',
        pleineLargeur && 'flex w-full',
        className,
      )}
    >
      {options.map((o) => {
        const actif = o.valeur === valeur
        return (
          <button
            key={String(o.valeur)}
            type="button"
            role="radio"
            aria-checked={actif}
            title={o.titre}
            onClick={() => onChange(o.valeur)}
            className={cx(
              'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
              taille === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
              pleineLargeur && 'flex-1',
              actif
                ? sombre
                  ? 'bg-white text-slate-900 shadow'
                  : 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
                : sombre
                  ? 'text-white/80 hover:bg-white/10 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900',
            )}
          >
            {o.icone}
            {o.libelle}
          </button>
        )
      })}
    </div>
  )
}

/** Interrupteur on/off accessible. */
export function Interrupteur({
  actif,
  onChange,
  libelle,
  description,
  sombre = false,
  className,
}: {
  actif: boolean
  onChange: (v: boolean) => void
  libelle: ReactNode
  description?: ReactNode
  sombre?: boolean
  className?: string
}) {
  const id = useId()
  return (
    <label htmlFor={id} className={cx('inline-flex cursor-pointer items-center gap-2.5', className)}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={actif}
        onClick={() => onChange(!actif)}
        className={cx(
          'relative h-6 w-11 shrink-0 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2',
          actif ? 'bg-teal-600' : sombre ? 'bg-white/25' : 'bg-slate-300',
        )}
      >
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', actif ? 'left-[22px]' : 'left-0.5')} />
      </button>
      <span className="min-w-0">
        <span className={cx('block text-sm font-semibold', sombre ? 'text-white' : 'text-slate-800')}>{libelle}</span>
        {description && <span className={cx('block text-xs', sombre ? 'text-white/70' : 'text-slate-500')}>{description}</span>}
      </span>
    </label>
  )
}

/** Curseur avec libellé et valeur affichée. */
export function Curseur({
  libelle,
  min,
  max,
  pas = 1,
  valeur,
  onChange,
  format = (v: number) => String(v),
  aide,
  sombre = false,
}: {
  libelle: ReactNode
  min: number
  max: number
  pas?: number
  valeur: number
  onChange: (v: number) => void
  format?: (v: number) => string
  aide?: ReactNode
  sombre?: boolean
}) {
  const id = useId()
  const pctRempli = ((valeur - min) / (max - min)) * 100
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={cx('text-sm font-semibold', sombre ? 'text-white' : 'text-slate-800')}>
          {libelle}
        </label>
        <span className={cx('font-display text-sm font-bold tabular-nums', sombre ? 'text-white' : 'text-teal-700')}>{format(valeur)}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={pas}
        value={valeur}
        onChange={(e) => onChange(Number(e.target.value))}
        className="curseur-batiscore h-2 w-full cursor-pointer appearance-none rounded-full"
        style={{ background: `linear-gradient(to right, #2F5079 ${pctRempli}%, ${sombre ? 'rgba(255,255,255,.25)' : '#E8DDCC'} ${pctRempli}%)` }}
        aria-valuetext={format(valeur)}
      />
      {aide && <p className={cx('mt-1 text-xs', sombre ? 'text-white/70' : 'text-slate-500')}>{aide}</p>}
    </div>
  )
}

/** Case à cocher stylée. */
export function CaseACocher({
  coche,
  onChange,
  libelle,
  description,
  desactive,
}: {
  coche: boolean
  onChange: (v: boolean) => void
  libelle: ReactNode
  description?: ReactNode
  desactive?: boolean
}) {
  return (
    <label className={cx('flex cursor-pointer items-start gap-2.5', desactive && 'cursor-not-allowed opacity-50')}>
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-teal-600 accent-teal-600 focus:ring-teal-500"
        checked={coche}
        disabled={desactive}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-800">{libelle}</span>
        {description && <span className="block text-xs text-slate-500">{description}</span>}
      </span>
    </label>
  )
}

// ---------------------------------------------------------------------------
// Badges, provenance, estimation
// ---------------------------------------------------------------------------

type TonBadge = 'neutre' | 'teal' | 'orange' | 'rouge' | 'bleu' | 'vert' | 'violet' | 'ambre'
const TONS_BADGE: Record<TonBadge, string> = {
  neutre: 'bg-slate-100 text-slate-700 ring-slate-200',
  teal: 'bg-teal-50 text-teal-800 ring-teal-200',
  orange: 'bg-orange-50 text-orange-800 ring-orange-200',
  rouge: 'bg-red-50 text-red-700 ring-red-200',
  bleu: 'bg-glacier-50 text-glacier-700 ring-glacier-200',
  vert: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  violet: 'bg-violet-50 text-violet-800 ring-violet-200',
  ambre: 'bg-amber-50 text-amber-800 ring-amber-200',
}

export function Badge({ ton = 'neutre', children, className, icone, title }: { ton?: TonBadge; children: ReactNode; className?: string; icone?: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className={cx('inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset', TONS_BADGE[ton], className)}
    >
      {icone}
      {children}
    </span>
  )
}

/**
 * Badge de provenance (cahier § 2) : « Donnée réelle » (source et date), « Données en cache du JJ/MM »
 * ou « Simulé ». Sans provenance connue, la donnée est considérée comme simulée.
 */
export function BadgeProvenance({ p, compact = false, className }: { p?: Provenance | null; compact?: boolean; className?: string }) {
  if (!p || p.type === 'simule') {
    const titre = p ? `${p.source}${p.detail ? ` — ${p.detail}` : ''}` : 'Valeur de démonstration'
    return (
      <Badge ton="violet" className={className} title={titre}>
        <span className="h-1.5 w-1.5 rounded-full bg-violet-500" aria-hidden />
        Simulé{!compact && p?.source ? ` · ${p.source}` : ''}
      </Badge>
    )
  }
  const titre = `${p.source}${p.detail ? ` — ${p.detail}` : ''}${p.date ? ` (extraction du ${jjmm(p.date)})` : ''}`
  if (p.type === 'cache') {
    return (
      <Badge ton="ambre" className={className} title={titre}>
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden />
        {compact ? `Cache ${jjmm(p.date)}` : `Donnée réelle · ${p.source} · en cache du ${jjmm(p.date)}`}
      </Badge>
    )
  }
  return (
    <Badge ton="vert" className={className} title={titre}>
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
      {compact ? 'Donnée réelle' : `Donnée réelle · ${p.source}${p.date ? ` · ${jjmm(p.date)}` : ''}`}
    </Badge>
  )
}

/** Petite mention « estimation » qui accompagne chaque montant (critère d'acceptation n° 7). */
export function Estimation({ className, sombre = false }: { className?: string; sombre?: boolean }) {
  return (
    <span
      className={cx(
        'ml-1 inline-block rounded px-1 py-px align-middle text-[10px] font-semibold uppercase tracking-wide',
        sombre ? 'bg-white/15 text-white/80' : 'bg-slate-100 text-slate-500',
        className,
      )}
      title="Montant estimé : à confirmer par des devis"
    >
      estimation
    </span>
  )
}

/** Montant en euros suivi de la mention « estimation ». */
export function Montant({ valeur, className, sansMention = false, sombre = false }: { valeur: number | null | undefined; className?: string; sansMention?: boolean; sombre?: boolean }) {
  return (
    <span className={cx('tabular-nums', className)}>
      {/* Le montant ne se coupe jamais ; le badge « estimation » peut passer à la ligne dans une case étroite */}
      <span className="whitespace-nowrap">{eur(valeur)}</span>
      {!sansMention && <Estimation sombre={sombre} />}
    </span>
  )
}

/** Info-bulle « ? » pour expliquer un terme technique (DPE, AG, tantièmes…). */
export function InfoBulle({ texte, className, sombre = false }: { texte: ReactNode; className?: string; sombre?: boolean }) {
  const [ouverte, setOuverte] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!ouverte) return
    const fermer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOuverte(false)
    }
    document.addEventListener('mousedown', fermer)
    return () => document.removeEventListener('mousedown', fermer)
  }, [ouverte])
  return (
    <span ref={ref} className={cx('relative inline-flex align-middle', className)}>
      <button
        type="button"
        aria-label="Explication"
        aria-expanded={ouverte}
        onClick={() => setOuverte((o) => !o)}
        onMouseEnter={() => setOuverte(true)}
        onMouseLeave={() => setOuverte(false)}
        onFocus={() => setOuverte(true)}
        onBlur={() => setOuverte(false)}
        className={cx('rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500', sombre ? 'text-white/70 hover:text-white' : 'text-slate-400 hover:text-teal-600')}
      >
        <HelpCircle size={15} />
      </button>
      {ouverte && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-xl bg-slate-900 px-3 py-2 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-white shadow-flottant"
        >
          {texte}
        </span>
      )}
    </span>
  )
}

/** Définitions des mots techniques, à utiliser avec <InfoBulle texte={DEFINITIONS.dpe} />. */
export const DEFINITIONS = {
  dpe: 'DPE : diagnostic de performance énergétique. Une note de A (très économe) à G (passoire thermique), obligatoire pour vendre ou louer.',
  ag: 'AG : assemblée générale des copropriétaires. C’est là que les travaux des parties communes sont votés.',
  tantiemes: 'Tantièmes : la part de chaque appartement dans l’immeuble, sur 1000. Ils servent à répartir les charges et à compter les voix en AG.',
  article25: 'Majorité de l’article 25 : les travaux sont votés si les « pour » dépassent la moitié de tous les tantièmes de l’immeuble (plus de 500/1000).',
  catnat: 'CatNat : arrêté de catastrophe naturelle. L’État reconnaît l’événement, ce qui permet aux assurés d’être indemnisés.',
  rga: 'Retrait-gonflement des argiles : l’argile gonfle quand il pleut et se rétracte en sécheresse. Ces mouvements fissurent les murs.',
  cmip6: 'CMIP6 : l’ensemble international de modèles climatiques utilisé par le GIEC. On garde la médiane de plusieurs modèles et leur fourchette.',
  maprimerenov: 'MaPrimeRénov’ Copropriété : aide de l’État pour les travaux de rénovation énergétique votés par la copropriété (30 % des travaux, sous conditions).',
  cee: 'CEE : certificats d’économies d’énergie. Les fournisseurs d’énergie financent une partie des travaux qui font baisser la consommation.',
  ilot: 'Îlot de chaleur : en ville, le béton et le bitume stockent la chaleur. Il fait plusieurs degrés de plus qu’à la campagne, surtout la nuit.',
  coolroof: 'Cool roof : une peinture blanche réfléchissante posée sur le toit. Elle renvoie le soleil au lieu de l’absorber.',
  bdnb: 'BDNB : Base de Données Nationale des Bâtiments, publiée par le CSTB. Elle décrit chaque bâtiment de France (année, hauteur, DPE…).',
  dvf: 'DVF : Demandes de valeurs foncières. Les prix de toutes les ventes immobilières, publiés par l’administration fiscale.',
  syndic: 'Syndic : la personne ou la société qui gère l’immeuble pour le compte des copropriétaires.',
  bailleur: 'Bailleur : propriétaire qui loue son logement. Il vote en AG ; son locataire, non.',
} as const

// ---------------------------------------------------------------------------
// Score A–E
// ---------------------------------------------------------------------------

/** Pastille d'une lettre A–E à ses couleurs. */
export function PastilleLettre({ lettre, taille = 36, className }: { lettre: Lettre; taille?: number; className?: string }) {
  return (
    <span
      className={cx('inline-grid shrink-0 place-items-center rounded-lg font-display font-bold', className)}
      style={{ width: taille, height: taille, fontSize: taille * 0.55, background: COULEURS_LETTRES[lettre], color: TEXTE_SUR_LETTRE[lettre] }}
      aria-label={`Note ${lettre}`}
    >
      {lettre}
    </span>
  )
}

/** Grande échelle A–E façon Nutri-Score, la lettre active est agrandie. */
export function EchelleLettres({
  lettre,
  compacte = false,
  className,
  libelle = 'Score climat CasaScore',
}: {
  lettre: Lettre
  compacte?: boolean
  className?: string
  libelle?: string
}) {
  const h = compacte ? 34 : 52
  return (
    <div className={cx('inline-flex items-center rounded-2xl bg-white p-1.5 shadow-carte ring-1 ring-slate-200', className)} role="img" aria-label={`${libelle} : ${lettre}`}>
      {LETTRES.map((l, i) => {
        const actif = l === lettre
        return (
          <span
            key={l}
            className={cx(
              'grid place-items-center font-display font-bold transition-all duration-500',
              i === 0 && 'rounded-l-xl',
              i === LETTRES.length - 1 && 'rounded-r-xl',
              actif && 'z-10 scale-y-[1.25] rounded-xl shadow-lg ring-4 ring-white',
            )}
            style={{
              width: actif ? h * 1.25 : h * 0.82,
              height: h,
              background: COULEURS_LETTRES[l],
              color: TEXTE_SUR_LETTRE[l],
              fontSize: actif ? h * 0.62 : h * 0.38,
              opacity: actif ? 1 : 0.55,
            }}
          >
            {l}
          </span>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Jauges et indicateurs
// ---------------------------------------------------------------------------

/** Couleur d'un score de risque 0–100 (vert → rouge), prise sur l'échelle A–E : pour les remplissages. */
export function couleurRisque(v: number): string {
  if (v < 30) return COULEURS_LETTRES.A
  if (v < 55) return COULEURS_LETTRES.C
  if (v < 75) return COULEURS_LETTRES.D
  return COULEURS_LETTRES.E
}

/** Même échelle en plus foncé, lisible en texte sur fond clair (contraste AA). */
export function couleurRisqueTexte(v: number): string {
  if (v < 30) return '#2F6B47'
  if (v < 55) return '#8B631C'
  if (v < 75) return '#A8561F'
  return '#963126'
}

/** Jauge en demi-cercle d'un score 0–100, avec aria-label (cahier § 9). */
export function Jauge({
  valeur,
  libelle,
  icone,
  sousTexte,
  couleur,
  taille = 140,
  apres,
}: {
  valeur: number
  libelle: string
  icone?: ReactNode
  sousTexte?: ReactNode
  couleur?: string
  taille?: number
  /** Valeur après travaux, affichée en pointillés. */
  apres?: number
}) {
  const v = Math.max(0, Math.min(100, valeur))
  const c = couleur ?? couleurRisque(v)
  const r = 42
  const longueur = Math.PI * r
  const arc = (x: number) => `${(x / 100) * longueur} ${longueur}`
  return (
    <div className="flex flex-col items-center text-center" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)} aria-label={`${libelle} : ${Math.round(v)} sur 100`}>
      <svg width={taille} height={taille * 0.62} viewBox="0 0 100 62" aria-hidden>
        <path d="M8 54 A42 42 0 0 1 92 54" fill="none" stroke="#E8DDCC" strokeWidth="9" strokeLinecap="round" />
        {apres !== undefined && (
          <path d="M8 54 A42 42 0 0 1 92 54" fill="none" stroke={couleurRisque(apres)} strokeOpacity={0.45} strokeWidth="9" strokeLinecap="round" strokeDasharray={arc(Math.max(0, Math.min(100, apres)))} />
        )}
        <path
          d="M8 54 A42 42 0 0 1 92 54"
          fill="none"
          stroke={c}
          strokeWidth={apres !== undefined ? 4 : 9}
          strokeLinecap="round"
          strokeDasharray={arc(v)}
          style={{ transition: 'stroke-dasharray .6s ease' }}
        />
        <text x="50" y="50" textAnchor="middle" className="font-display" fontSize="20" fontWeight="700" fill="#2E2B28">
          {Math.round(v)}
        </text>
      </svg>
      <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
        {icone}
        {libelle}
      </div>
      {sousTexte && <div className="text-xs text-slate-500">{sousTexte}</div>}
    </div>
  )
}

/** Barre horizontale 0–100. */
export function BarreProgression({ valeur, couleur = '#2F5079', hauteur = 8, ariaLabel, fond = '#E8DDCC' }: { valeur: number; couleur?: string; hauteur?: number; ariaLabel?: string; fond?: string }) {
  const v = Math.max(0, Math.min(100, valeur))
  return (
    <div className="w-full overflow-hidden rounded-full" style={{ height: hauteur, background: fond }} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={ariaLabel}>
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${v}%`, background: couleur }} />
    </div>
  )
}

/** Indicateur chiffré (tuile). */
export function Stat({
  libelle,
  valeur,
  detail,
  icone,
  ton = 'neutre',
  provenance,
  aide,
  className,
}: {
  libelle: ReactNode
  valeur: ReactNode
  detail?: ReactNode
  icone?: ReactNode
  ton?: 'neutre' | 'chaud' | 'froid' | 'bon' | 'alerte'
  provenance?: Provenance | null
  aide?: ReactNode
  className?: string
}) {
  const couleurs = {
    neutre: 'text-slate-900',
    chaud: 'text-orange-600',
    froid: 'text-glacier-600',
    bon: 'text-emerald-600',
    alerte: 'text-red-600',
  }
  return (
    <div className={cx('rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-carte', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          {icone}
          <span>{libelle}</span>
          {aide && <InfoBulle texte={aide} />}
        </div>
      </div>
      <div className={cx('mt-1 font-display text-2xl font-bold tabular-nums leading-tight', couleurs[ton])}>{valeur}</div>
      {detail && <div className="mt-0.5 text-xs text-slate-500">{detail}</div>}
      {provenance !== undefined && (
        <div className="mt-2">
          <BadgeProvenance p={provenance} compact />
        </div>
      )}
    </div>
  )
}

/**
 * « Si ça arrive : 160 000 € — La solution : 25 500 € » : deux barres à la même échelle et le ratio.
 */
export function BarreComparative({
  siCaArrive,
  solution,
  pondere,
  ratio,
  libelleSolution = 'La solution',
}: {
  siCaArrive: number
  solution: number | null
  pondere?: number
  ratio?: number | null
  libelleSolution?: string
}) {
  const max = Math.max(siCaArrive, solution ?? 0, 1)
  return (
    <div className="space-y-2">
      <div>
        <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold text-red-700">Si ça arrive</span>
          <Montant valeur={siCaArrive} className="font-display text-lg font-bold text-red-700" />
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-red-100">
          <div className="h-full rounded-full bg-gradient-to-r from-red-500 to-red-600" style={{ width: `${(siCaArrive / max) * 100}%` }} />
        </div>
      </div>
      <div>
        <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold text-teal-700">{libelleSolution}</span>
          {solution === null ? <span className="text-sm text-slate-500">incluse dans un autre poste</span> : <Montant valeur={solution} className="font-display text-lg font-bold text-teal-700" />}
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-teal-50">
          <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-600" style={{ width: `${((solution ?? 0) / max) * 100}%`, minWidth: solution ? 6 : 0 }} />
        </div>
      </div>
      {(pondere !== undefined || ratio) && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-600">
          {pondere !== undefined && (
            <span>
              Risque pondéré sur 15 ans : <strong className="text-slate-800">{eur(pondere)}</strong>
            </span>
          )}
          {ratio ? (
            <span className="rounded-full bg-teal-600 px-2 py-0.5 font-semibold text-white">1 € de prévention évite {ratio.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} € de dégâts</span>
          ) : null}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Personnes
// ---------------------------------------------------------------------------

const COULEURS_AVATAR = ['#2F5079', '#AD5260', '#5181B1', '#8068A1', '#9B3D4A', '#4A7259', '#B07F22', '#3F6B99']

/** Initiales d'un nom (« M. Bernard » → « B », « Famille Roche » → « R », « Inès et Hugo » → « IH »). */
export function initiales(nom: string): string {
  const mots = nom
    .replace(/^(M\.|Mme|Mlle|Famille|SCI|M\. et Mme)\s+/i, '')
    .split(/\s+(?:et\s+)?/)
    .filter((m) => m && m.toLowerCase() !== 'et')
  return (mots.length > 1 ? mots[0][0] + mots[1][0] : (mots[0] ?? '?').slice(0, 2)).toUpperCase()
}

export function Avatar({ nom, taille = 36, couleur, className }: { nom: string; taille?: number; couleur?: string; className?: string }) {
  let h = 0
  for (const ch of nom) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return (
    <span
      className={cx('inline-grid shrink-0 place-items-center rounded-full font-semibold text-white ring-2 ring-white', className)}
      style={{ width: taille, height: taille, fontSize: taille * 0.38, background: couleur ?? COULEURS_AVATAR[h % COULEURS_AVATAR.length] }}
      aria-hidden
    >
      {initiales(nom)}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Fenêtre modale
// ---------------------------------------------------------------------------

export function Modale({
  ouverte,
  onFermer,
  titre,
  children,
  largeur = 'max-w-lg',
  sombre = false,
}: {
  ouverte: boolean
  onFermer: () => void
  titre: ReactNode
  children: ReactNode
  largeur?: string
  sombre?: boolean
}) {
  useEffect(() => {
    if (!ouverte) return
    const touche = (e: KeyboardEvent) => e.key === 'Escape' && onFermer()
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [ouverte, onFermer])
  if (!ouverte) return null
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={typeof titre === 'string' ? titre : undefined}>
      <button type="button" aria-label="Fermer" className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" onClick={onFermer} />
      <div
        className={cx(
          'relative max-h-[88vh] w-full animate-apparition overflow-y-auto rounded-t-3xl p-5 shadow-flottant sm:rounded-3xl sm:p-6',
          largeur,
          sombre ? 'bg-plan-fond text-white ring-1 ring-plan-menthe/40' : 'bg-white',
        )}
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 className={cx('font-display text-lg font-bold leading-snug', sombre ? 'text-white' : 'text-slate-900')}>{titre}</h2>
          <button type="button" onClick={onFermer} aria-label="Fermer" className={cx('rounded-full p-1.5', sombre ? 'text-white/70 hover:bg-white/10' : 'text-slate-500 hover:bg-slate-100')}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Partage
// ---------------------------------------------------------------------------

/** Copie un texte dans le presse-papiers (avec repli pour les navigateurs sans API Clipboard). */
export async function copierTexte(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte)
    return true
  } catch {
    try {
      const zone = document.createElement('textarea')
      zone.value = texte
      zone.style.position = 'fixed'
      zone.style.opacity = '0'
      document.body.appendChild(zone)
      zone.select()
      const ok = document.execCommand('copy')
      zone.remove()
      return ok
    } catch {
      return false
    }
  }
}

export function BoutonCopier({ texte, libelle = 'Copier', variante = 'secondaire', taille = 'md' }: { texte: string; libelle?: string; variante?: VarianteBouton; taille?: 'sm' | 'md' | 'lg' }) {
  const [copie, setCopie] = useState(false)
  return (
    <Bouton
      variante={variante}
      taille={taille}
      icone={copie ? <Check size={16} /> : <Copy size={16} />}
      onClick={async () => {
        if (await copierTexte(texte)) {
          setCopie(true)
          window.setTimeout(() => setCopie(false), 1800)
        }
      }}
    >
      {copie ? 'Copié !' : libelle}
    </Bouton>
  )
}

/** Ouvre WhatsApp avec le message pré-rempli (https://wa.me/?text=…). */
export function BoutonWhatsApp({ texte, libelle = 'Ouvrir WhatsApp', taille = 'md' }: { texte: string; libelle?: string; taille?: 'sm' | 'md' | 'lg' }) {
  const tailles = { sm: 'h-8 px-3 text-sm gap-1.5', md: 'h-10 px-4 text-sm gap-2', lg: 'h-12 px-5 text-base gap-2' }
  return (
    <a
      href={`https://wa.me/?text=${encodeURIComponent(texte)}`}
      target="_blank"
      rel="noopener noreferrer"
      className={cx('inline-flex items-center justify-center rounded-xl bg-[#25D366] font-semibold text-white shadow-sm transition hover:bg-[#1ebe5a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2', tailles[taille])}
    >
      <MessageCircle size={16} />
      {libelle}
    </a>
  )
}

// ---------------------------------------------------------------------------
// Divers
// ---------------------------------------------------------------------------

/** Thermomètre vertical animé (espace locataires, après travaux). */
export function Thermometre({
  valeur,
  min = 20,
  max = 42,
  libelle,
  couleur,
  hauteur = 180,
}: {
  valeur: number
  min?: number
  max?: number
  libelle?: ReactNode
  couleur?: string
  hauteur?: number
}) {
  const [affiche, setAffiche] = useState(min)
  useEffect(() => {
    const t = window.setTimeout(() => setAffiche(valeur), 80)
    return () => window.clearTimeout(t)
  }, [valeur])
  const p = Math.max(0, Math.min(1, (affiche - min) / (max - min)))
  const c = couleur ?? (valeur >= 33 ? COULEURS_LETTRES.E : valeur >= 29 ? COULEURS_LETTRES.D : valeur >= 26 ? COULEURS_LETTRES.C : COULEURS_LETTRES.A)
  return (
    <div className="flex flex-col items-center gap-2" role="img" aria-label={`${typeof libelle === 'string' ? libelle + ' : ' : ''}${valeur.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} °C`}>
      <div className="relative" style={{ width: 44, height: hauteur }}>
        <div className="absolute left-1/2 top-0 w-5 -translate-x-1/2 rounded-t-full bg-slate-100 ring-1 ring-slate-200" style={{ height: hauteur - 34 }} />
        <div
          className="absolute bottom-[30px] left-1/2 w-3 -translate-x-1/2 rounded-t-full transition-all duration-[1200ms] ease-out"
          style={{ height: (hauteur - 44) * p + 8, background: c }}
        />
        <div className="absolute bottom-0 left-1/2 h-11 w-11 -translate-x-1/2 rounded-full ring-4 ring-slate-100" style={{ background: c }} />
      </div>
      <div className="font-display text-2xl font-bold tabular-nums" style={{ color: c }}>
        {valeur.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} °C
      </div>
      {libelle && <div className="text-center text-xs font-semibold text-slate-600">{libelle}</div>}
    </div>
  )
}

/** Indicateur de chargement. */
export function Chargeur({ texte = 'Chargement…', sombre = false }: { texte?: string; sombre?: boolean }) {
  return (
    <div className={cx('flex items-center justify-center gap-2 py-8 text-sm', sombre ? 'text-white/80' : 'text-slate-500')} role="status">
      <span className={cx('h-4 w-4 animate-spin rounded-full border-2 border-t-transparent', sombre ? 'border-white/70' : 'border-teal-600')} />
      {texte}
    </div>
  )
}

/** Encadré d'avertissement ou d'information. */
export function Encadre({ ton = 'info', titre, children, icone, className }: { ton?: 'info' | 'attention' | 'alerte' | 'succes' | 'juridique'; titre?: ReactNode; children: ReactNode; icone?: ReactNode; className?: string }) {
  const styles = {
    info: 'bg-teal-50 text-teal-900 ring-teal-200',
    attention: 'bg-amber-50 text-amber-900 ring-amber-200',
    alerte: 'bg-red-50 text-red-900 ring-red-200',
    succes: 'bg-emerald-50 text-emerald-900 ring-emerald-200',
    juridique: 'bg-slate-50 text-slate-800 ring-slate-200',
  }
  return (
    <div className={cx('flex gap-3 rounded-2xl p-4 text-sm ring-1 ring-inset', styles[ton], className)}>
      {icone && <span className="mt-0.5 shrink-0">{icone}</span>}
      <div className="min-w-0">
        {titre && <p className="mb-0.5 font-semibold">{titre}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  )
}
