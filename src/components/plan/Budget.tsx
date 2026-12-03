/**
 * Budget du plan (cahier § 4.5 et § 7 point 5) : travaux collectifs, aides détaillées
 * (MaPrimeRénov' « sous réserve d'audit » tant que le seuil de 35 % n'est pas atteint, primes foyers modestes,
 * CEE, aides locales) et net à répartir ; puis les 4 chiffres pour Maya (coût après aides, gain de confort,
 * économies, retour sur investissement). Tous les chiffres viennent du moteur (aides, budget, ficheLot).
 */
import { CalendarClock, HandCoins, Landmark, PiggyBank, Plus, ThermometerSun, TrendingUp } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { SOLUTION } from '../../data'
import { aides as calculerAides, coutSolution, estApplicable, HYPOTHESES, type FicheLot } from '../../engine'
import { degres, ecartDegres, eur, nombre, pct } from '../../format'
import { lien } from '../../router'
import type { Aides, Budget, Immeuble, Lot, ModeRepartition, ParamsFinancement, Provenance, SolutionId } from '../../types'
import { Avatar, BadgeProvenance, Bouton, Card, cx, DEFINITIONS, Estimation, InfoBulle, Montant } from '../../ui'
import { useValeurAnimee } from './animation'
import { libelleEtage, MontantAnime, nomCourt, Puce } from './communs'
import { BarreTotal, COULEURS_TOTAL } from './Inaction'

const MOINS = '−'

// Couleurs de la barre « qui paie ? » (validées : écart suffisant, y compris pour les daltoniens).
const COULEUR_AIDES = '#8DB255'
const COULEUR_COPROS = '#2F5079'

function LigneMontant({
  libelle,
  detail,
  montant,
  signe,
  badge,
  fort = false,
}: {
  libelle: ReactNode
  detail?: ReactNode
  montant: number
  signe?: string
  badge?: ReactNode
  fort?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <div className={cx('flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm', fort ? 'font-bold text-slate-900' : 'font-semibold text-slate-800')}>
          {libelle}
          {badge}
        </div>
        {detail && <div className="mt-0.5 text-xs text-slate-500">{detail}</div>}
      </div>
      <MontantAnime
        valeur={montant}
        signe={montant > 0.5 ? signe : undefined}
        className={cx(
          'shrink-0 text-right font-display tabular-nums max-sm:max-w-[7.5rem] max-sm:whitespace-normal',
          fort ? 'text-base font-bold text-slate-900' : 'text-sm font-semibold',
          signe ? 'text-emerald-700' : 'text-slate-900',
        )}
      />
    </div>
  )
}

export function BlocBudget({
  b,
  lots,
  travaux,
  bud,
  ai,
  onAjouter,
}: {
  b: Immeuble
  lots: Lot[]
  travaux: SolutionId[]
  bud: Budget
  ai: Aides
  onAjouter: (id: SolutionId) => void
}) {
  const H = HYPOTHESES
  const nbCollectifs = bud.lignes.filter((l) => l.categorie === 'collectif').length

  // Solution la moins chère qui ferait atteindre le seuil de MaPrimeRénov' (calculé par le moteur).
  const suggestion = useMemo(() => {
    if (ai.seuilAtteint || ai.eligible <= 0) return null
    const candidates = (Object.keys(SOLUTION) as SolutionId[]).filter(
      (id) => !travaux.includes(id) && SOLUTION[id].gainChauffage > 0 && estApplicable(id, b) && calculerAides(b, lots, [...travaux, id]).seuilAtteint,
    )
    candidates.sort((x, y) => coutSolution(x, b).cout - coutSolution(y, b).cout)
    return candidates[0] ?? null
  }, [ai.seuilAtteint, ai.eligible, travaux, b, lots])

  const partAides = bud.collectif > 0 ? ai.total / bud.collectif : 0
  const largeurAides = useValeurAnimee(partAides * 100)
  const sousReserve = !ai.seuilAtteint && ai.maPrimeRenov > 0

  return (
    <Card titre="Le budget de la copropriété" sousTitre="Ce que coûte le plan, les aides possibles et ce qui reste à payer." icone={<Landmark size={20} />}>
      <div className="divide-y divide-slate-100">
        <LigneMontant
          fort
          libelle={
            <>
              Travaux collectifs <span className="font-medium text-slate-500">(votés en AG)</span>
              <InfoBulle texte={DEFINITIONS.ag} />
            </>
          }
          detail={`${nbCollectifs} solution${nbCollectifs > 1 ? 's' : ''} retenue${nbCollectifs > 1 ? 's' : ''}, avant aides`}
          montant={bud.collectif}
        />

        <div className="pt-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Aides possibles</p>
          <div className="mt-1 divide-y divide-dashed divide-slate-200 border-l-2 border-emerald-200 pl-3">
            <LigneMontant
              libelle={
                <>
                  MaPrimeRénov’ Copropriété
                  <InfoBulle texte={DEFINITIONS.maprimerenov} />
                </>
              }
              badge={
                sousReserve ? (
                  <Puce ton="ambre">sous réserve d’audit</Puce>
                ) : ai.seuilAtteint && ai.maPrimeRenov > 0 ? (
                  <Puce ton="vert">seuil de 35 % atteint</Puce>
                ) : undefined
              }
              detail={
                ai.eligible > 0 ? (
                  <>
                    {pct(H.tauxMaPrimeRenov)} de <Montant valeur={ai.eligible} /> de travaux éligibles
                  </>
                ) : (
                  'Aucun travail éligible dans le plan.'
                )
              }
              montant={ai.maPrimeRenov}
              signe={MOINS}
            />
            <LigneMontant
              libelle="Primes foyers modestes"
              detail={
                ai.nbFoyersModestes > 0
                  ? `${ai.nbFoyersModestes} foyer${ai.nbFoyersModestes > 1 ? 's' : ''} modeste${ai.nbFoyersModestes > 1 ? 's' : ''} occupant${ai.nbFoyersModestes > 1 ? 's' : ''} × ${eur(H.primeFoyerModeste)}`
                  : 'Aucun foyer modeste concerné par des travaux éligibles.'
              }
              montant={ai.primesModestes}
              signe={MOINS}
            />
            <LigneMontant
              libelle={
                <>
                  CEE <span className="hidden font-medium text-slate-500 sm:inline">(certificats d’économies d’énergie)</span>
                  <InfoBulle texte={DEFINITIONS.cee} />
                </>
              }
              detail={`${pct(H.tauxCEE)} des travaux collectifs`}
              montant={ai.cee}
              signe={MOINS}
            />
            <LigneMontant libelle="Aides locales" detail={`${pct(H.tauxAidesLocales)} des travaux collectifs (taux paramétrable)`} montant={ai.locales} signe={MOINS} />
          </div>
          <LigneMontant fort libelle="Total des aides" montant={ai.total} signe={MOINS} />
        </div>
      </div>

      {sousReserve && (
        <div className="mt-1 rounded-2xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 ring-1 ring-inset ring-amber-200">
          <p>
            <strong>MaPrimeRénov’ demande au moins 35 % d’économies d’énergie</strong>, validées par un audit. Ce plan en vise environ{' '}
            <strong>{pct(ai.gainEnergetique)}</strong> : l’aide reste donc à confirmer.
          </p>
          {suggestion && (
            <Bouton variante="secondaire" taille="sm" className="mt-2" icone={<Plus size={14} />} onClick={() => onAjouter(suggestion)}>
              Ajouter « {SOLUTION[suggestion].court} » pour viser le seuil
            </Bouton>
          )}
        </div>
      )}

      {/* Net à répartir */}
      <div className="mt-4 rounded-2xl bg-gradient-to-br from-teal-600 to-teal-700 p-4 text-white shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div>
            <p className="flex items-center gap-1 text-sm font-semibold text-white">
              Net à répartir entre copropriétaires
              <InfoBulle texte={DEFINITIONS.tantiemes} sombre />
            </p>
            <p className="text-xs text-teal-50/90">Selon les tantièmes, ou une autre clé votée en AG.</p>
          </div>
          <MontantAnime valeur={ai.net} sombre className="font-display text-3xl font-bold leading-none" />
        </div>
      </div>

      {/* Qui paie les travaux collectifs ? (barre segmentée fine : les montants sont dans la liste ci-dessus) */}
      <div className="mt-3">
        <div
          className="flex h-2 w-full gap-0.5"
          role="img"
          aria-label={`Qui paie les travaux collectifs : aides ${pct(partAides)}, copropriétaires ${pct(1 - partAides)}`}
        >
          {largeurAides > 0.5 && <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${largeurAides}%`, background: COULEUR_AIDES }} />}
          <div className="h-full flex-1 rounded-full" style={{ background: COULEUR_COPROS }} />
        </div>
        <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: COULEUR_AIDES }} aria-hidden />
            Aides : <strong className="text-slate-800">{pct(partAides)}</strong> des travaux collectifs
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: COULEUR_COPROS }} aria-hidden />
            Copropriétaires : <strong className="text-slate-800">{pct(1 - partAides)}</strong>
          </span>
        </div>
      </div>

      <div className="mt-3 space-y-1.5 text-xs leading-relaxed text-slate-600">
        {bud.individuelParLogement > 0 && (
          <p>
            <strong className="text-slate-800">En plus, petits travaux chez soi :</strong> <Montant valeur={bud.individuelParLogement} /> par logement, à la charge de chaque
            occupant (soit <Montant valeur={bud.individuelTotal} /> pour les {b.nbLogements} logements).
          </p>
        )}
        <p>
          <strong className="text-slate-800">Coût total du plan :</strong> <Montant valeur={bud.total} />, avant aides. Prix de marché à confirmer par devis.
        </p>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Les 4 chiffres pour Maya
// ---------------------------------------------------------------------------

const LIBELLES_MODE: Record<ModeRepartition, string> = {
  classique: 'classique, selon les tantièmes',
  benefice: 'selon le bénéfice',
  solidaire: 'solidaire et phasée',
}

function Tuile({
  icone,
  libelle,
  valeur,
  detail,
  provenance,
  teinte,
}: {
  icone: ReactNode
  libelle: ReactNode
  valeur: ReactNode
  detail?: ReactNode
  provenance?: Provenance | null
  teinte: string
}) {
  return (
    <div className="flex flex-col rounded-2xl bg-white p-3 ring-1 ring-inset ring-slate-200 sm:p-3.5">
      <div className="flex items-center gap-2 text-xs font-semibold leading-tight text-slate-600">
        <span className={cx('grid h-7 w-7 shrink-0 place-items-center rounded-lg', teinte)} aria-hidden>
          {icone}
        </span>
        {libelle}
      </div>
      <div className="mt-2 font-display text-[22px] font-bold leading-tight text-slate-900 sm:text-2xl">{valeur}</div>
      {detail && <div className="mt-1 flex-1 text-[11px] leading-relaxed text-slate-500 sm:text-xs">{detail}</div>}
      {provenance !== undefined && (
        <div className="mt-2">
          <BadgeProvenance p={provenance} compact />
        </div>
      )}
    </div>
  )
}

/** Une ligne courte « libellé … valeur » sous un des 4 chiffres. */
function Detail({ libelle, children }: { libelle: ReactNode; children: ReactNode }) {
  return (
    <span className="flex flex-wrap items-baseline justify-between gap-x-2">
      <span className="min-w-0">{libelle}</span>
      <span className="ml-auto whitespace-nowrap font-medium text-slate-600">{children}</span>
    </span>
  )
}

export function ChiffresMaya({
  b,
  lot,
  fiche,
  mode,
  financement,
}: {
  b: Immeuble
  lot: Lot
  fiche: FicheLot
  mode: ModeRepartition
  financement: ParamsFinancement
}) {
  const prenom = nomCourt(lot)
  const cePaie = lot.porteuse ? 'ce qu’elle paie' : 'ce que paie ce lot'
  const cout = fiche.part + fiche.individuel
  const gainAnime = useValeurAnimee(fiche.gain)
  const retourAnime = useValeurAnimee(fiche.retourAnnees ?? 0)
  const fin = fiche.financement
  const reduction = fiche.chauffage.reduction
  const maxComparaison = Math.max(fiche.partInaction, cout, 1)

  return (
    <Card
      titre={<>Les 4 chiffres pour {prenom}</>}
      sousTitre={`Lot ${lot.numero} · ${lot.surface} m² · ${libelleEtage(lot.etage)}, côté ${lot.orientation}`}
      icone={<Avatar nom={lot.nom} taille={30} couleur="#2F5079" className="!ring-0" />}
      className="h-full"
    >
      <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
        <Tuile
          teinte="bg-teal-100 text-teal-700"
          icone={<HandCoins size={15} />}
          libelle="Coût après aides"
          valeur={<MontantAnime valeur={cout} className="block" />}
          detail={
            <>
              <Detail libelle="Sa part du collectif">
                <Montant valeur={fiche.part} />
              </Detail>
              <Detail libelle="Ses petits travaux">
                <Montant valeur={fiche.individuel} />
              </Detail>
            </>
          }
        />
        <Tuile
          teinte="bg-orange-100 text-orange-700"
          icone={<ThermometerSun size={15} />}
          libelle="Gain de confort"
          valeur={<span>{ecartDegres(-gainAnime)}</span>}
          detail={
            <>
              <Detail libelle="Canicule 2025">
                {degres(fiche.tempSans[2025])} → <strong className="text-slate-700">{degres(fiche.tempAvec[2025])}</strong>
              </Detail>
              <Detail libelle="Canicule 2050">
                {degres(fiche.tempSans[2050])} → <strong className="text-slate-700">{degres(fiche.tempAvec[2050])}</strong>
              </Detail>
            </>
          }
          provenance={b.provenance?.ilotChaleur}
        />
        <Tuile
          teinte="bg-glacier-100 text-glacier-700"
          icone={<PiggyBank size={15} />}
          libelle="Économies de chauffage"
          valeur={
            <span>
              <MontantAnime valeur={fiche.chauffage.economie} sansMention />
              <span className="text-base font-semibold text-slate-500"> /an</span>
              <Estimation />
            </span>
          }
          detail={
            <>
              <Detail libelle="Facture avant">
                <Montant valeur={fiche.chauffage.factureSans} />
              </Detail>
              <Detail
                libelle={
                  reduction > 0 ? (
                    <>
                      Après ({MOINS}
                      {pct(reduction)})
                    </>
                  ) : (
                    'Après'
                  )
                }
              >
                <Montant valeur={fiche.chauffage.facture} />
              </Detail>
            </>
          }
          provenance={b.provenance?.dpe}
        />
        <Tuile
          teinte="bg-violet-100 text-violet-700"
          icone={<CalendarClock size={15} />}
          libelle="Retour sur investissement"
          valeur={fiche.retourAnnees === null ? <span className="text-slate-400">—</span> : <span>≈ {nombre(retourAnime, 1)} ans</span>}
          detail={
            fiche.retourAnnees === null ? (
              'Pas d’économie de chauffage avec ce plan : le gain est surtout le confort.'
            ) : (
              <>
                <span className="block">Remboursé par les seules économies de chauffage.</span>
                {fiche.gainValeur > 0 && (
                  <span className="mt-1 block text-emerald-800">
                    <Detail
                      libelle={
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <TrendingUp size={12} className="shrink-0" aria-hidden /> Valeur du logement
                        </span>
                      }
                    >
                      <span className="text-emerald-800">
                        +<Montant valeur={fiche.gainValeur} />
                      </span>
                    </Detail>
                  </span>
                )}
              </>
            )
          }
        />
      </div>

      {/* Ne rien faire ou agir : la comparaison pour ce lot */}
      <div className="mt-3 rounded-2xl bg-white p-3.5 ring-1 ring-inset ring-slate-200">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Pour {prenom}, sur 15 ans</p>
        <div
          className="mt-2.5 space-y-3"
          role="img"
          aria-label={`Ne rien faire : ${eur(fiche.partInaction)} ; agir : ${eur(cout)} (estimations)`}
        >
          <BarreTotal libelle="Ne rien faire" precision="sa part des risques" valeur={fiche.partInaction} max={maxComparaison} couleur={COULEURS_TOTAL.pondere} />
          <BarreTotal libelle="Agir" precision={cePaie} valeur={cout} max={maxComparaison} couleur={COULEURS_TOTAL.net} />
        </div>
        {cout > 0 && fiche.partInaction > cout && (
          <p className="mt-2.5 text-xs font-semibold text-teal-800">
            Agir lui coûte {nombre(fiche.partInaction / Math.max(1, cout), 1)} fois moins que ne rien faire.
          </p>
        )}
      </div>

      <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 ring-1 ring-inset ring-slate-200">
        Avec l’avance de l’assureur ({pct(financement.partAvancee)} sur {financement.dureeAns} ans
        {financement.taux > 0 ? `, à ${pct(financement.taux, 1)}` : ', sans intérêts'}) : <Montant valeur={fin.comptant + fiche.individuel} className="font-semibold text-slate-800" /> au
        départ, puis <Montant valeur={fin.mensualite} className="font-semibold text-slate-800" /> par mois.{' '}
        <a href={lien('financement')} className="font-semibold text-teal-700 underline-offset-2 hover:underline">
          Voir le financement
        </a>
        <span className="mt-1 block text-[11px] text-slate-500">
          Répartition {LIBELLES_MODE[mode]} :{' '}
          <a href={lien('repartition')} className="font-medium text-teal-700 underline-offset-2 hover:underline">
            modifiable à l’étape Répartition
          </a>
          .
        </span>
      </div>
    </Card>
  )
}
