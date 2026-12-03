/**
 * Détail par lot (cahier § 7, écran 8) : part, écart avec le mode classique, à payer au départ, mensualité,
 * °C gagnés, risque de blocage et vote probable. Tableau sur ordinateur, cartes sur mobile.
 */
import { ChevronDown, CircleCheck, CircleHelp, CircleX } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ecartDegres, eur, pluriel } from '../../format'
import { Badge, cx, DEFINITIONS, Estimation, InfoBulle, Segmented } from '../../ui'
import { MontantEstime } from './Euros'
import { type Avis, type CalculRepartition, LIBELLE_AVIS, LIBELLE_BLOCAGE, LIBELLE_PROFIL, type LigneLot, texteRatio } from './calculs'

type Filtre = 'tous' | Avis

const TON_BLOCAGE = { faible: 'vert', moyen: 'ambre', eleve: 'rouge' } as const

function BadgeAvis({ avis }: { avis: Avis }) {
  const icones: Record<Avis, ReactNode> = {
    pour: <CircleCheck size={12} />,
    hesite: <CircleHelp size={12} />,
    contre: <CircleX size={12} />,
  }
  return (
    <Badge ton={avis === 'pour' ? 'teal' : avis === 'hesite' ? 'ambre' : 'rouge'} icone={icones[avis]}>
      {LIBELLE_AVIS[avis]}
    </Badge>
  )
}

function Ecart({ valeur, classique }: { valeur: number; classique: boolean }) {
  if (classique || Math.abs(valeur) < 1) return <span className="text-slate-400">=</span>
  return (
    <span className={cx('whitespace-nowrap font-semibold tabular-nums', valeur > 0 ? 'text-orange-700' : 'text-teal-700')}>
      {valeur > 0 ? '+' : '−'}
      {eur(Math.abs(valeur))}
    </span>
  )
}

function SousLigneLot({ l }: { l: LigneLot }) {
  const lot = l.lot
  return (
    <span className="block text-xs text-slate-500">
      {lot.statut === 'bailleur' ? (lot.locataire ? `Bailleur · loué à ${lot.locataire.nom}` : 'Bailleur') : `${LIBELLE_PROFIL[lot.profil]} · occupant`}
      {' · '}
      {lot.tantiemes} tantièmes
    </span>
  )
}

function PastilleNumero({ l }: { l: LigneLot }) {
  return (
    <span
      className={cx(
        'inline-grid h-7 min-w-[46px] shrink-0 place-items-center rounded-lg px-1.5 font-display text-xs font-bold',
        l.estMaya ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700',
      )}
    >
      {l.lot.numero}
    </span>
  )
}

/** Sur mobile, on montre d'abord quelques cartes (celle de Maya en tête), puis « Afficher les autres lots ». */
const CARTES_MOBILE = 6

export function TableauLots({ c }: { c: CalculRepartition }) {
  const [filtre, setFiltre] = useState<Filtre>('tous')
  const [toutesLesCartes, setToutesLesCartes] = useState(false)
  const compte = (a: Avis) => c.lignes.filter((l) => l.avis === a).length
  const lignes = filtre === 'tous' ? c.lignes : c.lignes.filter((l) => l.avis === filtre)
  const ordreMobile = [...lignes.filter((l) => l.estMaya), ...lignes.filter((l) => !l.estMaya)]
  const cartes = toutesLesCartes ? ordreMobile : ordreMobile.slice(0, CARTES_MOBILE)
  const cachees = ordreMobile.length - cartes.length
  const classique = c.mode === 'classique'
  const nbMois = c.lignes[0]?.fin.nbMois ?? Math.round(c.financement.dureeAns * 12)

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Segmented<Filtre>
          ariaLabel="Filtrer les lots selon leur vote probable"
          taille="sm"
          valeur={filtre}
          onChange={setFiltre}
          options={[
            { valeur: 'tous', libelle: `Tous (${c.lignes.length})` },
            { valeur: 'pour', libelle: `Pour (${compte('pour')})` },
            { valeur: 'hesite', libelle: `Hésitent (${compte('hesite')})` },
            { valeur: 'contre', libelle: `Contre (${compte('contre')})` },
          ]}
        />
        <p className="text-xs text-slate-500">
          Montants en euros <Estimation className="leading-[14px]" /> ·{' '}
          {c.financement.partAvancee > 0 ? `remboursement sur ${pluriel(nbMois, 'mois', 'mois')}` : 'sans avance de l’assureur'}
        </p>
      </div>

      {lignes.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 ring-1 ring-slate-200">Aucun lot dans cette catégorie.</p>}

      {/* Ordinateur : tableau */}
      {lignes.length > 0 && (
        <div className="hidden overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-carte md:block">
          <table className="w-full min-w-[920px] text-sm">
            <caption className="sr-only">Répartition par lot, mode {classique ? 'classique' : 'retenu'}, avec le vote probable</caption>
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th scope="col" className="py-2.5 pl-4 pr-2">
                  Lot
                </th>
                <th scope="col" className="whitespace-nowrap px-2 py-2.5 text-right">
                  Part <Estimation className="leading-[14px]" />
                </th>
                <th scope="col" className="px-2 py-2.5 text-right">
                  Écart / classique
                </th>
                <th scope="col" className="px-2 py-2.5 text-right">
                  Au départ
                </th>
                <th scope="col" className="px-2 py-2.5 text-right">
                  Mensualité
                </th>
                <th scope="col" className="px-2 py-2.5 text-right">
                  °C gagnés
                </th>
                <th scope="col" className="px-2 py-2.5">
                  Blocage
                </th>
                <th scope="col" className="py-2.5 pl-2 pr-4">
                  Vote probable
                </th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr
                  key={l.lot.id}
                  className={cx(
                    'border-b border-slate-100 last:border-0 transition-colors',
                    l.estMaya ? 'bg-teal-50/70' : 'hover:bg-slate-50/80',
                  )}
                >
                  <td className="py-2 pl-4 pr-2">
                    <div className="flex items-center gap-2.5">
                      <PastilleNumero l={l} />
                      <div className="min-w-0">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                          {l.lot.nom}
                          {l.estMaya && <Badge ton="teal">Vous</Badge>}
                          {l.lot.revenusModestes && l.lot.statut === 'occupant' && <Badge ton="violet">Foyer modeste</Badge>}
                        </span>
                        <SousLigneLot l={l} />
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-2 text-right font-display font-bold tabular-nums text-slate-900">{eur(l.montant)}</td>
                  <td className="px-2 py-2 text-right">
                    <Ecart valeur={l.ecart} classique={classique} />
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-slate-800">{eur(l.fin.comptant)}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-slate-800">
                    {l.fin.mensualite > 0 ? (
                      <>
                        {eur(l.fin.mensualite)}
                        <span className="text-xs text-slate-500">/mois</span>
                      </>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right font-semibold tabular-nums text-glacier-700">{l.gain > 0.05 ? ecartDegres(-l.gain) : '—'}</td>
                  <td className="px-2 py-2">{l.vote && <Badge ton={TON_BLOCAGE[l.vote.blocage]}>{LIBELLE_BLOCAGE[l.vote.blocage]}</Badge>}</td>
                  <td className="py-2 pl-2 pr-4">
                    <div className="flex items-center gap-2">
                      <BadgeAvis avis={l.avis} />
                      <span className="text-[11px] tabular-nums text-slate-400" title="Rapport bénéfice perçu / effort demandé (vote pour à partir de 1,5)">
                        {texteRatio(l.vote?.ratio)}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile : cartes */}
      {lignes.length > 0 && (
        <ul className="space-y-2.5 md:hidden">
          {cartes.map((l) => (
            <li key={l.lot.id} className={cx('rounded-2xl bg-white p-3.5 shadow-carte ring-1', l.estMaya ? 'ring-2 ring-teal-500' : 'ring-slate-200')}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <PastilleNumero l={l} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 font-semibold leading-tight text-slate-900">
                      {l.lot.nom}
                      {l.estMaya && <Badge ton="teal">Vous</Badge>}
                    </p>
                    <SousLigneLot l={l} />
                  </div>
                </div>
                <BadgeAvis avis={l.avis} />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Part</dt>
                  <dd>
                    <MontantEstime valeur={l.montant} className="font-display font-bold text-slate-900" />
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Écart / classique</dt>
                  <dd>
                    <Ecart valeur={l.ecart} classique={classique} />
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Au départ</dt>
                  <dd className="tabular-nums text-slate-800">{eur(l.fin.comptant)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Puis</dt>
                  <dd className="tabular-nums text-slate-800">
                    {l.fin.mensualite > 0 ? (
                      <>
                        {eur(l.fin.mensualite)}/mois <span className="text-xs text-slate-500">× {l.fin.nbMois}</span>
                      </>
                    ) : (
                      <span className="text-slate-400">pas de mensualités</span>
                    )}
                  </dd>
                </div>
              </dl>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                <span>
                  Canicule : <strong className="text-glacier-700">{l.gain > 0.05 ? ecartDegres(-l.gain) : '—'}</strong>
                </span>
                <span className="flex items-center gap-1">Blocage : {l.vote && <Badge ton={TON_BLOCAGE[l.vote.blocage]}>{LIBELLE_BLOCAGE[l.vote.blocage]}</Badge>}</span>
                <span title="Rapport bénéfice perçu / effort demandé (vote pour à partir de 1,5)">
                  Rapport : <strong className="tabular-nums text-slate-800">{texteRatio(l.vote?.ratio)}</strong>
                </span>
                {l.lot.revenusModestes && l.lot.statut === 'occupant' && <Badge ton="violet">Foyer modeste</Badge>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {(cachees > 0 || (toutesLesCartes && ordreMobile.length > CARTES_MOBILE)) && (
        <button
          type="button"
          onClick={() => setToutesLesCartes((v) => !v)}
          aria-expanded={toutesLesCartes}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-sm font-semibold text-teal-700 ring-1 ring-slate-200 transition hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 md:hidden"
        >
          <ChevronDown size={16} className={cx('transition-transform', toutesLesCartes && 'rotate-180')} aria-hidden />
          {toutesLesCartes ? 'Réduire la liste' : `Afficher ${cachees > 1 ? `les ${cachees} autres lots` : 'le dernier lot'}`}
        </button>
      )}

      <p className="mt-3 flex flex-wrap items-center gap-1 text-xs text-slate-500">
        Vote probable : un lot vote pour si son bénéfice perçu vaut au moins 1,5 fois l’effort demandé (rapport affiché pour chaque lot).
        <InfoBulle texte={`${DEFINITIONS.ag} Le bénéfice perçu compte le confort gagné et la facture de chauffage ; avec l’argumentaire, aussi la valeur du logement, le loyer protégé et la part du coût de l’inaction.`} />
      </p>
    </div>
  )
}
