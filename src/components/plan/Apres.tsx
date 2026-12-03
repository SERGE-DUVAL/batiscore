/**
 * Briques de l'écran « Après travaux » (cahier § 7 point 11) : prime d'assurance stable, tuiles d'impact
 * (°C gagnés, heures de surchauffe évitées, sinistres évités, économies de chauffage), thermomètres avant / après,
 * mini-jumeau 3D avec les travaux visibles (§ 6.4), liste des travaux réalisés et message à partager.
 * Tous les chiffres sont calculés par le moteur (src/engine.ts) et passés en props.
 */
import { BadgeCheck, Check, ShieldCheck, Sparkles } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { PHASES, SOLUTIONS } from '../../data'
import { HYPOTHESES } from '../../engine'
import { degres, ecartDegres, nombre, pct } from '../../format'
import { Building3DLazy } from '../../three/Lazy3D'
import type { BilanAssureur, CategorieSolution, Immeuble, Lot, ParamsFinancement, Provenance, SolutionId } from '../../types'
import { BadgeProvenance, BoutonCopier, BoutonWhatsApp, cx, InfoBulle, Montant, Segmented, Thermometre } from '../../ui'
import { MontantAnime, NombreAnime } from './communs'

// ---------------------------------------------------------------------------
// « Votre prime d'assurance reste stable »
// ---------------------------------------------------------------------------

export function CartePrime({ bilan, financement }: { bilan: BilanAssureur; financement: ParamsFinancement }) {
  return (
    <section
      aria-label="Votre prime d’assurance"
      className="relative isolate flex h-full flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-teal-800 p-5 text-white shadow-flottant sm:p-6"
    >
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 -z-10 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-inset ring-white/25" aria-hidden>
          <ShieldCheck size={24} />
        </span>
        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">L’assurance de l’immeuble</p>
      </div>
      <h2 className="mt-3 font-display text-2xl font-bold leading-tight">Votre prime d’assurance reste stable</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-emerald-50">
        {bilan.montantAvance > 0 ? (
          <>
            L’assureur avance <Montant valeur={bilan.montantAvance} sombre className="font-semibold text-white" /> ({pct(financement.partAvancee)} du reste à payer, sur{' '}
            {financement.dureeAns} ans{financement.taux > 0 ? `, à ${pct(financement.taux, 1)}` : ', sans intérêts'}). En échange, l’immeuble est moins exposé :
            la prime ne bouge pas.
          </>
        ) : (
          <>Avec moins de risques à couvrir, la prime ne bouge pas.</>
        )}
      </p>

      <div className="mt-4 rounded-2xl bg-white/10 p-3.5 ring-1 ring-inset ring-white/15">
        <p className="flex items-center gap-1 text-xs font-semibold text-emerald-50">
          Sinistres évités sur 15 ans
          <InfoBulle
            sombre
            texte="Risques pondérés (montant si ça arrive × probabilité sur 15 ans) des fondations, du toit et de la colonne d’eau, quand le plan les couvre."
          />
        </p>
        {bilan.detail.length > 0 ? (
          <ul className="mt-2 space-y-1.5 text-sm">
            {bilan.detail.map((d) => (
              <li key={d.id} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-emerald-50">{d.titre}</span>
                <Montant valeur={d.pondere} sombre className="shrink-0 whitespace-nowrap font-semibold" />
              </li>
            ))}
            <li className="flex items-baseline justify-between gap-3 border-t border-white/15 pt-1.5">
              <span className="font-semibold">Total</span>
              <MontantAnime valeur={bilan.sinistresEvites} depart={0} duree={1200} sombre className="font-display text-lg font-bold" />
            </li>
          </ul>
        ) : (
          <p className="mt-1.5 text-sm text-emerald-50">Ce plan ne couvre pas encore les sinistres majeurs (fondations, toit, colonne d’eau).</p>
        )}
      </div>

      {bilan.ratio > 0 && (
        <p className="mt-auto pt-4">
          <span className="block rounded-2xl bg-white px-3.5 py-2.5 text-sm font-bold leading-snug text-emerald-800 shadow-sm">
            Chaque euro investi en prévention évite {nombre(bilan.ratio, 1)} € de sinistres.
          </span>
        </p>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Tuiles d'impact
// ---------------------------------------------------------------------------

export function TuileImpact({
  icone,
  teinte,
  valeur,
  libelle,
  detail,
  provenance,
  aide,
}: {
  icone: ReactNode
  teinte: string
  valeur: ReactNode
  libelle: ReactNode
  detail?: ReactNode
  provenance?: Provenance | null
  aide?: ReactNode
}) {
  return (
    <div className="flex h-full flex-col rounded-2xl bg-white p-4 shadow-carte ring-1 ring-slate-200/80 sm:p-5">
      <span className={cx('grid h-10 w-10 place-items-center rounded-xl', teinte)} aria-hidden>
        {icone}
      </span>
      <div className="mt-3 font-display text-3xl font-bold leading-none tracking-tight text-slate-900">{valeur}</div>
      <p className="mt-1.5 flex items-start gap-1 text-sm font-semibold leading-snug text-slate-800">
        <span>{libelle}</span>
        {aide && <InfoBulle texte={aide} className="mt-px" />}
      </p>
      {detail && <div className="mt-1 flex-1 text-xs leading-relaxed text-slate-500">{detail}</div>}
      {provenance !== undefined && (
        <div className="mt-3">
          <BadgeProvenance p={provenance} compact />
        </div>
      )}
    </div>
  )
}

/** Degrés animés depuis 0 (« −8,0 °C »). */
export function EcartAnime({ valeur }: { valeur: number }) {
  return <NombreAnime valeur={valeur} depart={0} duree={1200} format={(v) => ecartDegres(v)} className="whitespace-nowrap" />
}

// ---------------------------------------------------------------------------
// Thermomètres avant / après, chez le voisin le plus exposé
// ---------------------------------------------------------------------------

export function CarteThermometres({
  b,
  lot,
  avant2050,
  apres2050,
  avant2025,
  apres2025,
  heuresAvant,
  heuresApres,
  dernierEtage,
}: {
  b: Immeuble
  lot: Lot
  avant2050: number
  apres2050: number
  avant2025: number
  apres2025: number
  /** Heures de surchauffe par été vers 2050 dans ce logement, sans et avec le plan (moteur). */
  heuresAvant: number
  heuresApres: number
  dernierEtage: boolean
}) {
  const gain = avant2050 - apres2050
  return (
    <section aria-label={`Température chez ${lot.nom}`} className="flex h-full flex-col rounded-3xl bg-white p-5 shadow-carte ring-1 ring-slate-200/80 sm:p-6">
      <p className="text-[11px] font-bold uppercase tracking-wider text-orange-700">En canicule, vers 2050</p>
      <h3 className="mt-1 font-display text-xl font-bold leading-snug text-slate-900">
        Chez {lot.nom}, {dernierEtage ? 'sous le toit' : `au ${lot.etage}e étage`}
      </h3>
      <p className="mt-0.5 text-sm text-slate-500">
        Logement {lot.numero}
        {lot.age ? ` · ${lot.age} ans` : ''} · le logement le plus chaud de l’immeuble
      </p>

      <div className="mt-5 flex items-end justify-center gap-6 sm:gap-10">
        <Thermometre valeur={avant2050} min={20} max={42} hauteur={190} libelle="Sans travaux" />
        <div className="mb-24 flex flex-col items-center gap-1">
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-display text-lg font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
            {ecartDegres(-gain)}
          </span>
          <span className="text-[11px] font-medium text-slate-500">avec le plan</span>
        </div>
        <Thermometre valeur={apres2050} min={20} max={42} hauteur={190} libelle="Avec le plan" />
      </div>

      <dl className="mt-5 divide-y divide-slate-100 rounded-2xl bg-slate-50 px-4 text-sm ring-1 ring-inset ring-slate-200">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 py-2.5">
          <dt className="text-slate-600">Canicule dès aujourd’hui</dt>
          <dd className="whitespace-nowrap text-slate-600">
            {degres(avant2025)} → <strong className="text-slate-900">{degres(apres2025)}</strong>
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 py-2.5">
          <dt className="text-slate-600">Heures à plus de {HYPOTHESES.seuilSurchauffe} °C, par été vers 2050</dt>
          <dd className="whitespace-nowrap text-slate-600">
            {nombre(heuresAvant)} h → <strong className="text-slate-900">{nombre(heuresApres)} h</strong>
          </dd>
        </div>
      </dl>
      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-[11px] text-slate-500">
        <span>Îlot de chaleur :</span>
        <BadgeProvenance p={b.provenance?.ilotChaleur} compact />
        <span className="ml-1">Climat futur :</span>
        <BadgeProvenance p={b.provenance?.jours35} compact />
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Mini-jumeau 3D : les travaux se voient (§ 6.4)
// ---------------------------------------------------------------------------

const TRAVAUX_VISIBLES: Array<{ id: SolutionId; texte: string; couleur: string }> = [
  { id: 'c1', texte: 'Isolant sous le toit', couleur: '#facc15' },
  { id: 'c2', texte: 'Toit blanc qui renvoie le soleil', couleur: '#f8fafc' },
  { id: 'c3', texte: 'Brise-soleil sur la façade sud', couleur: '#94a3b8' },
  { id: 'c4', texte: 'Arbres et pelouse dans la cour', couleur: '#22c55e' },
  { id: 'c5', texte: 'Colonne d’eau isolée', couleur: '#9ca3af' },
  { id: 'c6', texte: 'Anneau de drainage', couleur: '#3b82f6' },
]

export function Carte3D({ b, lots, travaux }: { b: Immeuble; lots: Lot[]; travaux: SolutionId[] }) {
  const [vue, setVue] = useState<'avant' | 'apres'>('apres')
  const visibles = TRAVAUX_VISIBLES.filter((t) => travaux.includes(t.id))
  return (
    <section aria-label="L’immeuble en 3D, avant et après travaux" className="flex h-full flex-col rounded-3xl bg-white p-5 shadow-carte ring-1 ring-slate-200/80 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">Le jumeau 3D</p>
          <h3 className="mt-1 font-display text-xl font-bold leading-snug text-slate-900">Les travaux se voient</h3>
        </div>
        <Segmented
          ariaLabel="Afficher l’immeuble avant ou après travaux"
          taille="sm"
          valeur={vue}
          onChange={setVue}
          options={[
            { valeur: 'avant', libelle: 'Avant' },
            { valeur: 'apres', libelle: 'Après travaux' },
          ]}
        />
      </div>
      <div className="relative mt-4 overflow-hidden rounded-2xl bg-gradient-to-b from-sky-100 via-sky-50 to-orange-50 ring-1 ring-inset ring-slate-200">
        <Building3DLazy
          immeuble={b}
          lots={lots}
          scenario="canicule"
          annee={2050}
          apresTravaux={vue === 'apres'}
          travaux={travaux}
          afficherValeurs={false}
          rotationAuto
          lotSelectionne={null}
          mini
          className="h-[280px] sm:h-[320px]"
        />
      </div>
      {visibles.length > 0 ? (
        <ul className="mt-4 grid gap-x-4 gap-y-1.5 text-xs text-slate-600 sm:grid-cols-2" aria-label="Travaux visibles dans la 3D">
          {visibles.map((t) => (
            <li key={t.id} className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full ring-1 ring-inset ring-slate-300" style={{ background: t.couleur }} aria-hidden />
              {t.texte}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-xs text-slate-500">Aucun gros travail visible dans ce plan : seuls les gestes et petits travaux sont retenus.</p>
      )}
      <p className="mt-2 text-[11px] text-slate-500">Couleur des logements : température en canicule vers 2050.</p>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Ce qui a été fait, phase par phase
// ---------------------------------------------------------------------------

const LIBELLES_CATEGORIE: Record<CategorieSolution, string> = {
  geste: 'Geste gratuit',
  individuel: 'Chez soi',
  collectif: 'Voté en AG',
}

export function TravauxRealises({ travaux }: { travaux: SolutionId[] }) {
  const phases = ([1, 2, 3] as const)
    .map((n) => ({ n, solutions: SOLUTIONS.filter((s) => s.phase === n && travaux.includes(s.id)) }))
    .filter((p) => p.solutions.length > 0)
  return (
    <section aria-label="Les travaux réalisés" className="h-full rounded-3xl bg-white p-5 shadow-carte ring-1 ring-slate-200/80 sm:p-6">
      <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">Ce qui a été fait</p>
      <h3 className="mt-1 font-display text-xl font-bold leading-snug text-slate-900">
        {travaux.length} solution{travaux.length > 1 ? 's' : ''}, en {phases.length} étape{phases.length > 1 ? 's' : ''}
      </h3>
      <ol className="mt-4 space-y-4">
        {phases.map((p) => {
          const [titre] = PHASES[p.n].titre.split('—').slice(1)
          return (
            <li key={p.n} className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-teal-600 font-display text-sm font-bold text-white" aria-hidden>
                {p.n}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  Phase {p.n}
                  {titre ? ` · ${titre.trim()}` : ''}
                </p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {p.solutions.map((s) => (
                    <li
                      key={s.id}
                      className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800"
                      title={LIBELLES_CATEGORIE[s.categorie]}
                    >
                      <Check size={11} aria-hidden />
                      {s.court}
                      <span className="sr-only"> ({LIBELLES_CATEGORIE[s.categorie]})</span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Partager la bonne nouvelle
// ---------------------------------------------------------------------------

export function CartePartage({ texte }: { texte: string }) {
  return (
    <section aria-label="Partager la bonne nouvelle" className="flex h-full flex-col rounded-3xl bg-slate-900 p-5 text-white shadow-flottant sm:p-6">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-lime-300">
        <Sparkles size={14} aria-hidden /> Partager la bonne nouvelle
      </p>
      <h3 className="mt-1 font-display text-xl font-bold leading-snug">Prévenir les voisins</h3>
      <p className="mt-3 flex-1 rounded-2xl bg-white/10 p-3.5 text-sm leading-relaxed text-white/90 ring-1 ring-inset ring-white/15">{texte}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <BoutonCopier texte={texte} libelle="Copier le message" />
        <BoutonWhatsApp texte={texte} />
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-white/60">
        <BadgeCheck size={13} aria-hidden /> Les montants du message sont des estimations.
      </p>
    </section>
  )
}
