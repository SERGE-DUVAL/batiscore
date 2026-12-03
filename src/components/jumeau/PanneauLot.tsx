/**
 * Panneau du logement sélectionné (cahier § 6.2) : occupant et locataire, température en canicule aujourd'hui et à
 * l'année choisie (avant / après travaux, en continu avec la barre des années), ressenti par grand froid et
 * chauffage, note du logement, « Si on ne fait rien / Votre part de la solution » et son argumentaire.
 * Sans logement choisi : un sélecteur et des raccourcis.
 */
import { ArrowRight, MessageSquareQuote, Snowflake, Thermometer, X } from 'lucide-react'
import { useMemo } from 'react'
import { ficheLot } from '../../engine'
import { degres } from '../../format'
import { anneeProche } from '../../three/contrat'
import type { Immeuble, Lot, ModeRepartition, ParamsFinancement, SolutionId } from '../../types'
import { Avatar, BadgeProvenance, Bouton, Card, DEFINITIONS, InfoBulle, Montant, PastilleLettre } from '../../ui'
import { anneeAffichee, lettreLotAnnee, nomEtage, tempCaniculeAnnee } from './calculs'

export function ChoixLogement({
  lots,
  valeur,
  onChange,
  raccourcis,
  id = 'choix-logement-jumeau',
}: {
  lots: Lot[]
  valeur: string | null
  onChange: (id: string) => void
  raccourcis: Lot[]
  id?: string
}) {
  const tries = useMemo(() => [...lots].sort((a, b) => b.etage - a.etage || a.colonne - b.colonne), [lots])
  return (
    <div>
      <label className="sr-only" htmlFor={id}>
        Choisir un logement
      </label>
      <select
        id={id}
        value={valeur ?? ''}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="h-10 w-full rounded-xl border-0 bg-slate-50 px-3 text-sm font-medium text-slate-800 ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-teal-500"
      >
        <option value="">Choisir un logement…</option>
        {tries.map((l) => (
          <option key={l.id} value={l.id}>
            {l.numero} · {l.nom}
            {l.locataire ? ` (locataire : ${l.locataire.nom})` : ''}
          </option>
        ))}
      </select>
      {raccourcis.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {raccourcis.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => onChange(l.id)}
              className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 ring-1 ring-inset ring-teal-200 transition hover:bg-teal-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              {l.numero} · {l.nom}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function PanneauLot({
  b,
  lots,
  lot,
  travaux,
  annee,
  mode,
  params,
  onFermer,
  onArgumentaire,
}: {
  b: Immeuble
  lots: Lot[]
  lot: Lot
  travaux: SolutionId[]
  /** Année civile continue (barre des années). */
  annee: number
  mode: ModeRepartition
  params: ParamsFinancement
  onFermer: () => void
  onArgumentaire: () => void
}) {
  const horizon = anneeProche(annee)
  const f = useMemo(() => ficheLot(b, lots, lot, travaux, horizon, mode, params), [b, lots, lot, travaux, horizon, mode, params])
  const an = anneeAffichee(annee)
  const plan = travaux.length > 0
  const loc = lot.locataire
  const lettreSans = lettreLotAnnee(b, lot, annee)
  const lettreAvec = lettreLotAnnee(b, lot, annee, travaux)
  const lignes: Array<{ libelle: string; sans: number; avec: number }> = [
    { libelle: 'Aujourd’hui', sans: tempCaniculeAnnee(b, lot, 2025), avec: tempCaniculeAnnee(b, lot, 2025, travaux) },
  ]
  if (an > 2025) lignes.push({ libelle: `En ${an}`, sans: tempCaniculeAnnee(b, lot, annee), avec: tempCaniculeAnnee(b, lot, annee, travaux) })

  return (
    <Card className="animate-apparition" id="fiche-logement-jumeau">
      <div className="flex items-start gap-3">
        <Avatar nom={lot.nom} taille={44} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-bold leading-tight text-slate-900">Logement {lot.numero}</p>
          <p className="mt-0.5 text-sm text-slate-600">
            {lot.nom} · {lot.statut === 'occupant' ? 'propriétaire occupant' : 'propriétaire bailleur'}
          </p>
          <p className="text-xs text-slate-500">
            {nomEtage(lot.etage)} · {lot.surface} m² · {lot.tantiemes}/1000 tantièmes <InfoBulle texte={DEFINITIONS.tantiemes} />
          </p>
          {loc && (
            <p className="mt-1 text-xs text-slate-600">
              Locataire : <span className="font-semibold text-slate-800">{loc.nom}</span>, {loc.situation}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onFermer}
          aria-label="Fermer la fiche du logement"
          className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <X size={18} />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
        <PastilleLettre lettre={lettreSans} taille={30} />
        <ArrowRight size={16} className="text-slate-400" aria-hidden />
        <PastilleLettre lettre={lettreAvec} taille={30} />
        <p className="ml-1 text-xs leading-snug text-slate-600">
          Note du logement en {an}
          <br />
          sans travaux → avec le plan
        </p>
      </div>

      <div className="mt-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            <Thermometer size={15} className="text-orange-600" aria-hidden /> En canicule, dans le logement
          </p>
          <BadgeProvenance p={b.provenance?.jours35} compact />
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th scope="col" className="py-1 font-medium">
                <span className="sr-only">Année</span>
              </th>
              <th scope="col" className="py-1 font-medium">
                Sans travaux
              </th>
              <th scope="col" className="py-1 font-medium">
                Avec le plan
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {lignes.map((l) => (
              <tr key={l.libelle} className="border-t border-slate-100">
                <th scope="row" className="py-1.5 text-left font-semibold text-slate-700">
                  {l.libelle}
                </th>
                <td className="py-1.5 font-semibold text-orange-700">{degres(l.sans)}</td>
                <td className="py-1.5 font-semibold text-teal-700">{plan ? degres(l.avec) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 rounded-xl bg-glacier-50 px-3 py-2.5 ring-1 ring-inset ring-glacier-100">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
          <Snowflake size={15} className="text-glacier-600" aria-hidden /> Par grand froid
        </p>
        <p className="mt-1 text-sm text-slate-700">
          Ressenti : <span className="font-semibold text-glacier-700">{degres(f.froidSans)}</span>
          {plan && (
            <>
              {' '}
              → <span className="font-semibold text-teal-700">{degres(f.froidAvec)}</span>
            </>
          )}
        </p>
        <p className="mt-0.5 text-sm text-slate-700">
          Chauffage (DPE {b.dpe}
          <InfoBulle texte={DEFINITIONS.dpe} className="ml-0.5" />) : <Montant valeur={f.chauffage.factureSans} className="font-semibold" />
          {plan && (
            <>
              {' '}
              → <Montant valeur={f.chauffage.facture} className="font-semibold text-teal-700" />
            </>
          )}{' '}
          par an
        </p>
        <div className="mt-1">
          <BadgeProvenance p={b.provenance?.dpe} compact />
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <div className="rounded-xl bg-red-50 px-3 py-2.5 ring-1 ring-inset ring-red-100">
          <p className="text-xs font-semibold text-red-800">Si on ne fait rien</p>
          <p className="mt-0.5 font-display text-lg font-bold text-red-700">
            <Montant valeur={f.partInaction} />
          </p>
          <p className="text-xs text-red-800/80">pour vous, sur 15 ans</p>
        </div>
        <div className="rounded-xl bg-teal-50 px-3 py-2.5 ring-1 ring-inset ring-teal-100">
          <p className="text-xs font-semibold text-teal-800">Votre part de la solution</p>
          <p className="mt-0.5 font-display text-lg font-bold text-teal-700">
            <Montant valeur={f.part} />
          </p>
          <p className="text-xs text-teal-800/80">après les aides</p>
        </div>
      </div>

      <Bouton className="mt-3 w-full" icone={<MessageSquareQuote size={16} />} onClick={onArgumentaire}>
        Voir son argumentaire
      </Bouton>
    </Card>
  )
}
