/**
 * Blocs de l'écran Financement (cahier § 5.6 et § 7 écran 9) : reste à payer d'un lot, effet de l'avance
 * sur le vote, et bilan côté assureur. Tous les chiffres viennent du moteur (engine.ts).
 */
import { CircleCheck, CircleX, CloudLightning, BrickWall, Landmark, ShieldCheck, TrendingDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { niveauRisque } from '../../engine'
import { eur, nombre, pct } from '../../format'
import { lien } from '../../router'
import type { BilanAssureur, Provenance, ResultatVote } from '../../types'
import { Badge, BadgeProvenance, cx, DEFINITIONS, Estimation, InfoBulle, LienBouton } from '../../ui'
import type { LigneLot } from './calculs'
import { MontantEstime } from './Euros'

// ---------------------------------------------------------------------------
// Reste à payer d'un lot
// ---------------------------------------------------------------------------

export function CarteReste({ titre, ligne, misEnAvant = false, taux }: { titre: string; ligne: LigneLot; misEnAvant?: boolean; taux: number }) {
  const { lot, montant, fin } = ligne
  const partComptant = montant > 0 ? fin.comptant / montant : 1
  const avecMensualites = fin.mensualite > 0
  return (
    <div
      className={cx(
        'flex h-full flex-col rounded-2xl p-4 shadow-carte sm:p-5',
        misEnAvant ? 'bg-gradient-to-b from-teal-50 to-white ring-2 ring-teal-500' : 'bg-white ring-1 ring-slate-200',
      )}
    >
      <p className={cx('text-[11px] font-semibold uppercase tracking-wide', misEnAvant ? 'text-teal-700' : 'text-slate-500')}>{titre}</p>
      <div className="mt-2 flex items-center gap-2">
        <span className={cx('inline-grid h-7 min-w-[46px] place-items-center rounded-lg px-1.5 font-display text-xs font-bold', misEnAvant ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700')}>
          {lot.numero}
        </span>
        <span className="min-w-0 truncate font-semibold text-slate-900">{lot.nom}</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Part du reste à charge : <MontantEstime valeur={montant} className="font-semibold text-slate-700" />
      </p>

      <div className="mt-4">
        <p className="text-xs font-semibold text-slate-600">À payer au départ</p>
        <MontantEstime valeur={fin.comptant} className="font-display text-3xl font-bold text-slate-900" />
      </div>
      {avecMensualites ? (
        <p className="mt-1 text-sm text-slate-700">
          puis <strong className="font-display text-base tabular-nums text-teal-800">{eur(fin.mensualite)}/mois</strong> pendant {fin.nbMois} mois
          <Estimation className="leading-[14px]" />
        </p>
      ) : (
        <p className="mt-1 text-sm text-slate-700">Toute la part, selon les appels de fonds des phases : pas de mensualités.</p>
      )}

      <div className="mt-auto pt-4">
        <div
          className="flex h-2.5 overflow-hidden rounded-full bg-slate-100"
          role="img"
          aria-label={`${pct(partComptant)} payés au départ, ${pct(1 - partComptant)} étalés en mensualités`}
        >
          <div className="h-full bg-slate-700 transition-[width] duration-500" style={{ width: `${partComptant * 100}%` }} />
          <div className="h-full bg-teal-500 transition-[width] duration-500" style={{ width: `${(1 - partComptant) * 100}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
          <span>{pct(partComptant)} au départ</span>
          <span>{pct(1 - partComptant)} avancés</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {!avecMensualites ? (
            'Sans avance de l’assureur : rien à rembourser ensuite.'
          ) : taux > 0 ? (
            <>
              Coût du crédit : <strong className="text-slate-700">{eur(fin.coutCredit)}</strong> <Estimation className="leading-[14px]" />
            </>
          ) : (
            'Sans intérêts : vous remboursez exactement l’avance.'
          )}
        </p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Effet de l'avance sur le vote
// ---------------------------------------------------------------------------

export function EffetVote({ avec, sans, partMinimale }: { avec: ResultatVote; sans: ResultatVote; partMinimale: number | null }) {
  const ligne = (libelle: ReactNode, v: ResultatVote, actif: boolean) => (
    <div className={cx('rounded-xl px-3 py-2', actif ? 'bg-white ring-1 ring-slate-200' : '')}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-slate-600">{libelle}</span>
        <span className={cx('inline-flex items-center gap-1 font-display font-bold tabular-nums', v.adopte ? 'text-teal-700' : 'text-red-700')}>
          {v.adopte ? <CircleCheck size={15} /> : <CircleX size={15} />}
          {nombre(v.pour)}/1000
        </span>
      </div>
      <div className="relative mt-1.5 h-2 rounded-full bg-slate-200" aria-hidden>
        <div className={cx('h-full rounded-full transition-[width] duration-700', v.adopte ? 'bg-teal-500' : 'bg-red-400')} style={{ width: `${Math.min(100, v.pour / 10)}%` }} />
        <div className="absolute -bottom-1 -top-1 left-[50.1%] w-0.5 bg-slate-900" />
      </div>
    </div>
  )
  return (
    <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200" role="group" aria-label="Effet de l’avance de l’assureur sur le vote en AG">
      <p className="mb-2 flex items-center gap-1 px-1 text-sm font-semibold text-slate-800">
        Effet sur le vote en AG <InfoBulle texte={DEFINITIONS.article25} />
      </p>
      <div className="space-y-1.5">
        {ligne('Avec cette avance', avec, true)}
        {ligne('Sans avance', sans, false)}
      </div>
      {partMinimale !== null && (
        <p className="mt-2 px-1 text-xs leading-relaxed text-slate-600">
          {partMinimale === 0 ? (
            'Le vote passe même sans avance.'
          ) : (
            <>
              Avance minimale pour que le vote passe : <strong className="text-slate-900">{pct(partMinimale)}</strong>
            </>
          )}
        </p>
      )}
      {partMinimale === null && <p className="mt-2 px-1 text-xs text-slate-600">Même avec 60 % d’avance, le vote ne passe pas : l’argumentaire reste décisif.</p>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Côté assureur
// ---------------------------------------------------------------------------

export interface RisqueRepere {
  id: 'secheresse' | 'orage'
  libelle: string
  detail: string
  avant: number
  apres: number
  provenance?: Provenance
}

function tonRisque(v: number): 'rouge' | 'orange' | 'ambre' | 'vert' {
  return v >= 75 ? 'rouge' : v >= 55 ? 'orange' : v >= 30 ? 'ambre' : 'vert'
}

export function BlocAssureur({
  bilan,
  risquesReperes,
  sinistresQuartier,
  provenanceSinistres,
  dureeAns,
}: {
  bilan: BilanAssureur
  risquesReperes: RisqueRepere[]
  sinistresQuartier: number
  provenanceSinistres?: Provenance
  dureeAns: number
}) {
  const max = Math.max(bilan.montantAvance, bilan.sinistresEvites, 1)
  const ratio = bilan.ratio
  const ratioTexte = ratio.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-carte">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-4 py-3.5 text-white sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10">
            <Landmark size={18} />
          </span>
          <div>
            <h3 className="font-display text-base font-bold leading-tight sm:text-lg">Côté assureur</h3>
            <p className="text-xs text-white/70">Le retour sur investissement de la prévention</p>
          </div>
        </div>
        <LienBouton href={lien('assureur')} variante="secondaire" taille="sm">
          Vue assureur
        </LienBouton>
      </header>

      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[1fr_220px]">
        <div className="space-y-3.5">
          <div>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-semibold text-teal-800">Montant avancé</span>
              <MontantEstime valeur={bilan.montantAvance} className="font-display text-lg font-bold text-teal-800" />
            </div>
            <div className="h-3.5 overflow-hidden rounded-full bg-teal-50" aria-hidden>
              <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-600 transition-[width] duration-700" style={{ width: `${(bilan.montantAvance / max) * 100}%` }} />
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-semibold text-orange-800">Sinistres évités (pondérés, 15 ans)</span>
              <MontantEstime valeur={bilan.sinistresEvites} className="font-display text-lg font-bold text-orange-700" />
            </div>
            <div className="h-3.5 overflow-hidden rounded-full bg-orange-50" aria-hidden>
              <div className="h-full rounded-full bg-gradient-to-r from-orange-400 to-orange-600 transition-[width] duration-700" style={{ width: `${(bilan.sinistresEvites / max) * 100}%` }} />
            </div>
          </div>
          {bilan.detail.length > 0 ? (
            <ul className="divide-y divide-slate-100 rounded-xl bg-slate-50 px-3 text-sm ring-1 ring-inset ring-slate-200">
              {bilan.detail.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-slate-700">{d.titre}</span>
                  <MontantEstime valeur={d.pondere} className="font-semibold text-slate-900" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600 ring-1 ring-inset ring-slate-200">Le plan ne couvre aucun des sinistres suivis (fondations, étanchéité, colonne d’eau).</p>
          )}
          <p className="text-xs leading-relaxed text-slate-500">
            Sinistre pondéré = montant si ça arrive × probabilité sur 15 ans (fondations, étanchéité du toit, colonne d’eau gelée). L’avance est remboursée en {dureeAns} ans : pour l’assureur, c’est de la trésorerie, pas une dépense.
          </p>
        </div>

        <div className="flex flex-col justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-teal-800 p-4 text-white" role="img" aria-label={`Chaque euro investi en prévention évite ${ratioTexte} euros de sinistres`}>
          <TrendingDown size={22} className="text-teal-100" aria-hidden />
          {bilan.montantAvance > 0 ? (
            <>
              <p className="mt-2 text-sm leading-snug text-teal-50">Chaque euro investi en prévention évite</p>
              <p className="font-display text-4xl font-bold tabular-nums leading-tight">{ratioTexte} €</p>
              <p className="text-sm text-teal-50">de sinistres.</p>
            </>
          ) : (
            <p className="mt-2 text-sm leading-snug text-teal-50">Sans avance, l’assureur ne finance pas la prévention : il garde le risque de sinistres.</p>
          )}
        </div>
      </div>

      <div className="border-t border-slate-200 px-4 py-4 sm:px-5">
        <p className="mb-2 text-sm font-semibold text-slate-800">Autres risques repérés</p>
        <div className="flex flex-wrap gap-2">
          {risquesReperes.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-200">
              <span className={cx('grid h-7 w-7 place-items-center rounded-lg', r.id === 'secheresse' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-700')}>
                {r.id === 'secheresse' ? <BrickWall size={15} /> : <CloudLightning size={15} />}
              </span>
              <span className="text-sm">
                <strong className="font-semibold text-slate-900">{r.libelle}</strong> <span className="text-slate-500">· {r.detail}</span>
              </span>
              <Badge ton={tonRisque(r.avant)}>
                Risque {niveauRisque(r.avant)} · {Math.round(r.avant)}/100
              </Badge>
              <Badge ton={tonRisque(r.apres)}>avec le plan : {Math.round(r.apres)}/100</Badge>
              {r.provenance && <BadgeProvenance p={r.provenance} compact />}
            </div>
          ))}
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <ShieldCheck size={14} className="text-slate-400" />
          Coût moyen des sinistres du quartier : {eur(sinistresQuartier)} par an <Estimation className="leading-[14px]" />
          <BadgeProvenance p={provenanceSinistres} compact />
        </p>
      </div>
    </section>
  )
}
