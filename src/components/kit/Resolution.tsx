/**
 * Projet de résolution type pour l'AG (cahier § 7 écran 10) : texte juridique simple, avec les montants
 * du plan, des aides, de la répartition et du financement. Modèle indicatif, à faire relire par le syndic.
 */
import type { ReactNode } from 'react'
import { SOLUTION } from '../../data'
import { eur, pct } from '../../format'
import type { SolutionId } from '../../types'
import { cx } from '../../ui'
import { type CalculRepartition, infoMode } from '../repartition/calculs'

function CaseVote({ libelle }: { libelle: string }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {libelle} : <span className="inline-block w-14 border-b border-dotted border-slate-500" aria-hidden /> tantièmes
    </span>
  )
}

function Cocher({ libelle }: { libelle: string }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <span className="inline-block h-3 w-3 rounded-[2px] border border-slate-500" aria-hidden /> {libelle}
    </span>
  )
}

/** Ligne des voix à remplir pendant l'AG. */
function LigneVote({ avecIssue = true }: { avecIssue?: boolean }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-dashed border-slate-300 pt-2 text-[11px] text-slate-700">
      <CaseVote libelle="Pour" />
      <CaseVote libelle="Contre" />
      <CaseVote libelle="Abstention" />
      {avecIssue && (
        <span className="ml-auto flex gap-3">
          <Cocher libelle="Adoptée" />
          <Cocher libelle="Rejetée" />
        </span>
      )}
    </div>
  )
}

/** Espaces insécables dans les guillemets français (« cool roof » ne se coupe pas en fin de ligne). */
function insecables(s: string): string {
  return s.replace(/«\s+/g, '« ').replace(/\s+»/g, ' »')
}

/** Première lettre en minuscule (pour insérer une phrase dans une autre). */
export function minuscule(s: string): string {
  return insecables(s.charAt(0).toLowerCase() + s.slice(1))
}

/** Nom entre guillemets français, sans coupure. */
export function cite(s: string): string {
  return `« ${s} »`
}

function listeTravaux(lignes: Array<{ id: SolutionId; cout: number }>): string {
  return lignes.map((l) => `${minuscule(SOLUTION[l.id].nom)} (${eur(l.cout)})`).join(', ')
}

export function CadreResolution({ titre, children, className }: { titre: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx('kit-bloc rounded-lg border border-slate-300 bg-white px-3 py-2.5', className)}>
      <p className="font-display text-[12px] font-bold uppercase tracking-wide text-slate-900">{titre}</p>
      {children}
    </div>
  )
}

/** Résolution principale : travaux, aides, reste à charge, avance et appels de fonds. */
export function Resolution({ c }: { c: CalculRepartition }) {
  const collectifs = c.budget.lignes.filter((l) => l.categorie === 'collectif')
  const phases = ([1, 2, 3] as const)
    .map((p) => ({ p, lignes: collectifs.filter((l) => l.phase === p) }))
    .filter((x) => x.lignes.length > 0)
  const f = c.financement
  const mode = infoMode(c.mode)
  // Avance totale et nombre de mensualités : ceux calculés par le moteur pour chaque lot (financementLot).
  const avance = c.lignes.reduce((s, l) => s + l.fin.avance, 0)
  const nbMois = c.lignes[0]?.fin.nbMois ?? f.dureeAns * 12
  const exemple = c.maya
  const differente = c.mode !== 'classique'

  if (collectifs.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-[11.5px] text-slate-600">
        Le plan ne comporte pas encore de travaux sur les parties communes : il n’y a pas de résolution à voter en AG. Les gestes gratuits et les petits travaux chez
        soi ne demandent pas de vote.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      <CadreResolution titre="Résolution n° ___ — Travaux d’adaptation de l’immeuble au changement climatique">
        <p className="mt-0.5 text-[10.5px] italic leading-snug text-slate-600">
          Majorité de l’article 25 de la loi n° 65-557 du 10 juillet 1965 : plus de la moitié des voix de tous les copropriétaires (plus de 500/1000). À défaut, si le projet
          recueille au moins le tiers des voix, second vote immédiat à la majorité de l’article 24 (article 25-1).
        </p>
        <p className="mt-1.5 text-[11.5px] leading-[1.45]">
          L’assemblée générale, après avoir pris connaissance du diagnostic climat de l’immeuble, du plan de travaux et des devis joints à la convocation, et après en avoir
          délibéré :
        </p>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-[11.5px] leading-[1.45] marker:font-semibold marker:text-teal-700">
          <li>
            <strong>décide</strong> de réaliser sur les parties communes
            {phases.length > 1 ? (
              <>
                , en {phases.length} phases, les travaux suivants —{' '}
                {phases.map((x, i) => (
                  <span key={x.p}>
                    {i > 0 && ' ; '}
                    <span className="font-semibold">phase {x.p}</span> : {listeTravaux(x.lignes)}
                  </span>
                ))}
              </>
            ) : (
              <> les travaux suivants : {listeTravaux(collectifs)}</>
            )}
            , soit un montant total estimé à <strong>{eur(c.budget.collectif)} TTC</strong>, hors honoraires, à confirmer par les devis retenus ;
          </li>
          <li>
            <strong>mandate</strong> le syndic pour déposer, au nom du syndicat des copropriétaires, les demandes d’aides (MaPrimeRénov’ Copropriété, certificats d’économies
            d’énergie, aides locales), estimées à <strong>{eur(c.aides.total)}</strong>
            {c.aides.seuilAtteint ? '' : ', sous réserve d’un audit énergétique confirmant un gain d’au moins 35 %'} ;
          </li>
          <li>
            <strong>décide</strong> que le reste à charge, estimé à <strong>{eur(c.net)}</strong>, sera réparti{' '}
            {differente ? (
              <>selon la clé {cite(mode.nom)} objet de la résolution n°&nbsp;___&nbsp;bis (page&nbsp;3) ou, à défaut, selon les tantièmes de charges générales ;</>
            ) : (
              <>selon les tantièmes de charges générales ;</>
            )}
          </li>
          {f.partAvancee > 0 && (
            <li>
              <strong>approuve</strong> l’avance de {pct(f.partAvancee)} du reste à charge, soit <strong>{eur(avance)}</strong>, par l’assureur partenaire, remboursable en {nbMois}{' '}
              mensualités au taux de {pct(f.taux, 1)}, et <strong>autorise</strong> le syndic à signer la convention correspondante ;
            </li>
          )}
          <li>
            <strong>décide</strong> que les appels de fonds suivront le calendrier des phases : chaque copropriétaire règle au départ la part non avancée
            {exemple ? ` (par exemple ${eur(exemple.fin.comptant)} pour le lot ${exemple.lot.numero})` : ''}
            {f.partAvancee > 0 ? ', puis ses mensualités.' : '.'}
          </li>
        </ol>
        <LigneVote />
      </CadreResolution>
      <p className="text-[10px] leading-snug text-slate-500">
        Modèle indicatif, à faire relire par le syndic : il ne remplace pas un conseil juridique. Tous les montants sont des estimations.
      </p>
    </div>
  )
}

/**
 * Résolution « bis » : clé de répartition différente des tantièmes (à voter en AG, après la résolution des travaux).
 * Elle se place sous le tableau de répartition (page 3) : `ci-dessus` renvoie à ce tableau.
 */
export function ResolutionCle({ c, className }: { c: CalculRepartition; className?: string }) {
  const mode = infoMode(c.mode)
  return (
    <CadreResolution titre="Résolution n° ___ bis — Clé de répartition du reste à charge" className={className}>
      <p className="mt-1 text-[11.5px] leading-[1.45]">
        À voter après la résolution des travaux (page&nbsp;4). L’assemblée générale décide, pour ces seuls travaux, de répartir le reste à charge selon la clé{' '}
        {cite(mode.nom)} présentée ci-dessus : {minuscule(mode.explication)}{' '}
        <em className="text-[10.5px] text-slate-600">
          Toute répartition différente des tantièmes doit être votée en AG. Proposition indicative : la majorité requise est à confirmer avec le syndic.
        </em>
      </p>
      <LigneVote />
    </CadreResolution>
  )
}
