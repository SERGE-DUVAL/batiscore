/**
 * Écran « Jumeau 3D » (cahier § 6 et § 7 point 4).
 *
 * Le jumeau numérique de l'immeuble, en vue réaliste ou en vue éclatée « plan technique » :
 * scénarios climatiques, frise 2025 / 2030 / 2050, avant / après travaux, phrase clé chiffrée par le moteur,
 * fiche du logement sélectionné, points de faille et capture de la vue pour le Kit AG.
 * La 3D est TOUJOURS chargée via src/three/Lazy3D.tsx (three.js reste hors du bundle principal).
 */
import { ArrowRight, Box, Camera, Check, ChevronRight, Layers, MessageSquareQuote, ScanLine, Snowflake, Thermometer, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import FicheFailleModale from '../components/FicheFailleModale'
import { SCENARIOS } from '../data'
import { consequences, coutSolution, ficheLot, niveauRisque, risques, tempCanicule, tempRessentieFroid } from '../engine'
import { degres } from '../format'
import { useImmeuble } from '../hooks'
import { lien, naviguer } from '../router'
import { lotMaya, useBatiScore } from '../store'
import { couchesImmeuble, faillesScenario, LEGENDES, type FicheFaille, type IdCouche } from '../three/contrat'
import { Building3DLazy, VueEclateeLazy } from '../three/Lazy3D'
import type { Affinage, Annee, Immeuble, Lot, ModeRepartition, ParamsFinancement, Provenance, Risques, Scenario, SolutionId } from '../types'
import {
  Avatar,
  Badge,
  BadgeProvenance,
  Bouton,
  Card,
  couleurRisque,
  Curseur,
  cx,
  DEFINITIONS,
  EnTetePage,
  InfoBulle,
  Interrupteur,
  LienBouton,
  Montant,
  PastilleLettre,
  Segmented,
} from '../ui'

// TEMP-A1 (banc d'essai des rendus, à retirer)
function banc(): { rendu?: 'normal' | 'etat' | 'scenario'; anneeContinue?: number; onClicImmeuble?: () => void } {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const r = q.get('rendu')
  const a = q.get('an')
  return {
    rendu: r === 'normal' || r === 'etat' || r === 'scenario' ? r : undefined,
    anneeContinue: a ? Number(a) : undefined,
    onClicImmeuble: q.get('clic') ? () => console.log('[banc] clic immeuble') : undefined,
  }
}

const ANNEES: Annee[] = [2025, 2030, 2050]
const CLE_RISQUE: Record<Scenario, keyof Risques> = { canicule: 'chaleur', froid: 'froid', secheresse: 'secheresse', orage: 'orage' }
const HAUTEUR_3D = 'h-[60vh] min-h-[340px] md:h-[70vh] md:max-h-[calc(100vh-16.5rem)] md:min-h-[460px]'

type Style = 'realiste' | 'plan'

function nomEtage(n: number): string {
  return n === 0 ? 'rez-de-chaussée' : `${n}${n === 1 ? 'er' : 'e'} étage`
}

/** Logement le plus chaud du dernier étage (celui que la phrase clé montre du doigt). */
function lotLePlusChaud(b: Immeuble, lots: Lot[], annee: Annee): Lot | undefined {
  const dernier = lots.filter((l) => l.etage === b.niveaux)
  let choix: Lot | undefined
  let max = -Infinity
  for (const l of dernier.length ? dernier : lots) {
    const t = tempCanicule(b, l, annee)
    if (t > max) {
      max = t
      choix = l
    }
  }
  return choix
}

function Fort({ children, ton = 'chaud' }: { children: ReactNode; ton?: 'chaud' | 'froid' | 'bon' }) {
  return <strong className={cx('font-bold', ton === 'chaud' ? 'text-orange-700' : ton === 'froid' ? 'text-glacier-700' : 'text-teal-700')}>{children}</strong>
}

// ---------------------------------------------------------------------------
// Onglets des scénarios
// ---------------------------------------------------------------------------

function OngletsScenario({ scenario, onChange, scores }: { scenario: Scenario; onChange: (s: Scenario) => void; scores: Risques }) {
  return (
    <div role="radiogroup" aria-label="Scénario climatique" className="grid grid-cols-2 gap-2">
      {SCENARIOS.map((s) => {
        const actif = s.id === scenario
        const v = Math.round(scores[CLE_RISQUE[s.id]])
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={actif}
            onClick={() => onChange(s.id)}
            className={cx(
              'flex min-w-0 items-center gap-2 rounded-2xl px-2.5 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
              actif ? 'bg-white shadow-carte ring-2' : 'bg-white/70 ring-1 ring-slate-200 hover:bg-white hover:ring-slate-300',
            )}
            style={actif ? { boxShadow: `0 0 0 2px ${s.couleur}, 0 4px 16px rgba(46, 43, 40,.08)`, background: `${s.couleur}12` } : undefined}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-lg shadow-sm ring-1 ring-slate-200" aria-hidden>
              {s.emoji}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-tight text-slate-900">{s.nom}</span>
              <span className="mt-1 flex items-center gap-1 whitespace-nowrap text-xs text-slate-600">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: couleurRisque(v) }} aria-hidden />
                <span className="sr-only">Risque </span>
                {v}/100 · {niveauRisque(v)}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Phrase clé (chiffres du moteur de calcul)
// ---------------------------------------------------------------------------

function PhraseCle({
  b,
  lots,
  travaux,
  scenario,
  annee,
  apres,
  affinage,
}: {
  b: Immeuble
  lots: Lot[]
  travaux: SolutionId[]
  scenario: Scenario
  annee: Annee
  apres: boolean
  affinage: Affinage
}) {
  const cons = useMemo(() => consequences(b, lots, travaux), [b, lots, travaux])
  const montant = (id: string) => cons.find((c) => c.id === id)?.montant ?? null
  const s = SCENARIOS.find((x) => x.id === scenario) ?? SCENARIOS[0]
  let texte: ReactNode = null
  let p: Provenance | undefined
  let icone: ReactNode = <span aria-hidden>{s.emoji}</span>

  if (scenario === 'canicule') {
    p = b.provenance?.jours35
    icone = <Thermometer size={20} aria-hidden />
    const lot = lotLePlusChaud(b, lots, annee)
    if (lot) {
      const sans = tempCanicule(b, lot, annee)
      const avec = tempCanicule(b, lot, annee, travaux)
      texte =
        apres && travaux.length ? (
          <>
            Après travaux, le {nomEtage(lot.etage)} passe de <Fort>{degres(sans)}</Fort> à <Fort ton="bon">{degres(avec)}</Fort> en {annee}.
          </>
        ) : (
          <>
            Regardez le {nomEtage(lot.etage)} : <Fort>{degres(sans)}</Fort> en {annee}.{' '}
            {travaux.length > 0 && (
              <>
                Avec le plan de travaux : <Fort ton="bon">{degres(avec)}</Fort>.
              </>
            )}
          </>
        )
    }
  } else if (scenario === 'froid') {
    p = b.provenance?.joursGel
    icone = <Snowflake size={20} aria-hidden />
    const k5 = montant('k5')
    const prix = coutSolution('c5', b).cout
    if (!b.colonnesCalorifugees && k5 !== null) {
      texte =
        apres && travaux.includes('c5') ? (
          <>
            Colonne d’eau isolée : plus de risque de gel. <Fort ton="bon"><Montant valeur={prix} /></Fort> évitent <Fort ton="froid"><Montant valeur={k5} /></Fort> de dégâts.
          </>
        ) : (
          <>
            La colonne d’eau gèle : 5 à 8 logements inondés pour <Fort ton="froid"><Montant valeur={k5} /></Fort>. La solution coûte <Fort ton="bon"><Montant valeur={prix} /></Fort>.
          </>
        )
    } else {
      const dernier = lots.filter((l) => l.etage === b.niveaux)
      const t = dernier.length ? Math.min(...dernier.map((l) => tempRessentieFroid(b, l, apres ? travaux : undefined))) : null
      texte = (
        <>
          Par grand froid ({degres(b.froidExtreme, 0)} dehors), on ne ressent que <Fort ton="froid">{degres(t)}</Fort> au {nomEtage(b.niveaux)}.
        </>
      )
    }
  } else if (scenario === 'secheresse') {
    p = b.provenance?.argile
    const k1 = montant('k1')
    const prix = coutSolution('c6', b).cout + coutSolution('c8', b).cout
    const avant = Math.round(risques(b, annee, undefined, affinage).secheresse)
    const apresPlan = Math.round(risques(b, annee, travaux, affinage).secheresse)
    texte =
      apres && travaux.includes('c6') ? (
        <>
          Avec le drainage, le risque de fissure passe de <Fort>{avant}/100</Fort> à <Fort ton="bon">{apresPlan}/100</Fort> en {annee}.
        </>
      ) : (
        <>
          Le sol argileux bouge et fissure les murs : reprendre les fondations coûterait <Fort><Montant valeur={k1} /></Fort>. Drainage et suivi des fissures :{' '}
          <Fort ton="bon"><Montant valeur={prix} /></Fort>.
        </>
      )
  } else {
    p = b.provenance?.toit
    const k3 = montant('k3')
    const sol: SolutionId = b.toit.sombre ? 'c2' : 'c1'
    const prix = coutSolution(sol, b).cout
    const avant = Math.round(risques(b, annee, undefined, affinage).orage)
    const apresPlan = Math.round(risques(b, annee, travaux, affinage).orage)
    texte =
      apres && (travaux.includes('c1') || travaux.includes('c2')) ? (
        <>
          Toit refait : le risque d’infiltration passe de <Fort>{avant}/100</Fort> à <Fort ton="bon">{apresPlan}/100</Fort> en {annee}.
        </>
      ) : (
        <>
          L’étanchéité fatiguée laisse entrer l’eau au dernier étage : <Fort><Montant valeur={k3} /></Fort> de réfection d’urgence. La solution coûte{' '}
          <Fort ton="bon"><Montant valeur={prix} /></Fort>.
        </>
      )
  }

  return (
    <div className="flex gap-3 rounded-2xl bg-white p-3.5 shadow-carte ring-1 ring-slate-200/80" style={{ borderLeft: `4px solid ${s.couleur}` }}>
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg" style={{ background: `${s.couleur}1f`, color: s.couleur }}>
        {icone}
      </span>
      <div className="min-w-0">
        <p className="text-[15px] leading-snug text-slate-800" aria-live="polite">
          {texte}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <BadgeProvenance p={p} />
          {scenario === 'secheresse' && <InfoBulle texte={DEFINITIONS.rga} />}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Commandes posées sur la 3D : frise des années, avant / après, légende
// ---------------------------------------------------------------------------

function valeurFrise(b: Immeuble, lots: Lot[], scenario: Scenario, an: Annee, travaux: SolutionId[], apres: boolean, affinage: Affinage): string {
  const plan = apres ? travaux : undefined
  if (scenario === 'canicule') {
    const lot = lotLePlusChaud(b, lots, an)
    return lot ? degres(tempCanicule(b, lot, an, plan)) : '—'
  }
  if (scenario === 'froid') return `${b.joursGel[an]} j de gel`
  if (scenario === 'secheresse') return `risque ${Math.round(risques(b, an, plan, affinage).secheresse)}`
  return `risque ${Math.round(risques(b, an, plan, affinage).orage)}`
}

function Frise({ annee, onChange, valeurs }: { annee: Annee; onChange: (a: Annee) => void; valeurs: Record<Annee, string> }) {
  return (
    <div role="radiogroup" aria-label="Année de la projection climatique" className="inline-flex rounded-2xl bg-white/90 p-1 shadow-lg ring-1 ring-black/5 backdrop-blur">
      {ANNEES.map((an) => {
        const actif = an === annee
        return (
          <button
            key={an}
            type="button"
            role="radio"
            aria-checked={actif}
            aria-label={`${an} : ${valeurs[an]}`}
            onClick={() => onChange(an)}
            className={cx(
              'flex min-w-[3.25rem] flex-col items-center rounded-xl px-2.5 py-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:min-w-[4.5rem] sm:px-3',
              actif ? 'bg-slate-900 text-white shadow' : 'text-slate-700 hover:bg-white',
            )}
          >
            <span className="font-display text-sm font-bold leading-tight">{an}</span>
            <span className={cx('hidden whitespace-nowrap text-[11px] font-medium tabular-nums leading-tight sm:block', actif ? 'text-white/80' : 'text-slate-500')}>{valeurs[an]}</span>
          </button>
        )
      })}
    </div>
  )
}

function AvantApres({ apres, onChange, possible }: { apres: boolean; onChange: (v: boolean) => void; possible: boolean }) {
  const base = 'rounded-xl px-2.5 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:px-3'
  return (
    <div role="radiogroup" aria-label="État de l’immeuble" className="inline-flex rounded-2xl bg-white/90 p-1 shadow-lg ring-1 ring-black/5 backdrop-blur">
      <button type="button" role="radio" aria-checked={!apres} onClick={() => onChange(false)} className={cx(base, !apres ? 'bg-slate-900 text-white shadow' : 'text-slate-700 hover:bg-white')}>
        Avant<span className="hidden sm:inline"> travaux</span>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={apres}
        disabled={!possible}
        title={possible ? undefined : 'Aucun travail dans le plan pour l’instant'}
        onClick={() => onChange(true)}
        className={cx(base, apres ? 'bg-teal-600 text-white shadow' : 'text-slate-700 hover:bg-white', !possible && 'cursor-not-allowed opacity-50')}
      >
        Après<span className="hidden sm:inline"> travaux</span>
      </button>
    </div>
  )
}

function LegendeCouleurs({ scenario }: { scenario: Scenario }) {
  const leg = LEGENDES[scenario]
  const arrets = leg.arrets.map(([v, c]) => `${c} ${(((v - leg.min) / (leg.max - leg.min)) * 100).toFixed(1)}%`).join(', ')
  return (
    <div
      role="img"
      aria-label={`Légende des couleurs : ${leg.titre}, de ${leg.libelleMin} à ${leg.libelleMax}`}
      className="pointer-events-none w-[min(15.5rem,calc(100vw-7rem))] rounded-2xl bg-white/90 px-3 py-2 shadow-lg ring-1 ring-black/5 backdrop-blur"
    >
      <p className="text-[11px] font-semibold leading-tight text-slate-800">{leg.titre}</p>
      <div className="mt-1.5 h-2.5 rounded-full ring-1 ring-black/10" style={{ background: `linear-gradient(90deg, ${arrets})` }} />
      <div className="mt-1 flex justify-between text-[10px] font-semibold tabular-nums text-slate-600">
        <span>{leg.libelleMin}</span>
        <span>{leg.libelleMax}</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Fiche du logement sélectionné
// ---------------------------------------------------------------------------

function ChoixLot({ lots, valeur, onChange, raccourcis }: { lots: Lot[]; valeur: string | null; onChange: (id: string) => void; raccourcis: Lot[] }) {
  const tries = useMemo(() => [...lots].sort((a, b) => b.etage - a.etage || a.colonne - b.colonne), [lots])
  return (
    <div>
      <label className="sr-only" htmlFor="choix-logement">
        Choisir un logement
      </label>
      <select
        id="choix-logement"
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

function PanneauLot({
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
  annee: Annee
  mode: ModeRepartition
  params: ParamsFinancement
  onFermer: () => void
  onArgumentaire: () => void
}) {
  const f = useMemo(() => ficheLot(b, lots, lot, travaux, annee, mode, params), [b, lots, lot, travaux, annee, mode, params])
  const loc = lot.locataire
  const plan = travaux.length > 0
  return (
    <Card className="animate-apparition" id="fiche-logement">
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
        <button type="button" onClick={onFermer} aria-label="Fermer la fiche du logement" className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800">
          <X size={18} />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
        <PastilleLettre lettre={f.lettreSans} taille={30} />
        <ArrowRight size={16} className="text-slate-400" aria-hidden />
        <PastilleLettre lettre={f.lettreAvec} taille={30} />
        <p className="ml-1 text-xs leading-snug text-slate-600">
          Note du logement en {annee}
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
            {([2025, 2050] as Annee[]).map((an) => (
              <tr key={an} className="border-t border-slate-100">
                <th scope="row" className="py-1.5 text-left font-semibold text-slate-700">
                  {an}
                </th>
                <td className="py-1.5 font-semibold text-orange-700">{degres(f.tempSans[an])}</td>
                <td className="py-1.5 font-semibold text-teal-700">{plan ? degres(f.tempAvec[an]) : '—'}</td>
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

// ---------------------------------------------------------------------------
// Points de faille du scénario
// ---------------------------------------------------------------------------

function ListeFailles({ failles, scenario, onOuvrir }: { failles: FicheFaille[]; scenario: Scenario; onOuvrir: (f: FicheFaille) => void }) {
  return (
    <Card titre="Points de faille" sousTitre="Les pastilles « ! » de la 3D. Cliquez pour voir le coût et la solution.">
      {failles.length === 0 ? (
        <p className="text-sm text-slate-600">Aucun point de faille pour ce scénario.</p>
      ) : (
        <ul className="space-y-2">
          {failles.map((f) => {
            const mesure = f.id.startsWith('mesure-')
            return (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => onOuvrir(f)}
                  className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 hover:ring-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <span
                    className={cx(
                      'mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-extrabold text-white shadow-sm',
                      f.corrige ? 'bg-emerald-500' : mesure ? 'bg-amber-500' : 'bg-red-600',
                    )}
                    aria-hidden
                  >
                    {f.corrige ? '✓' : '!'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug text-slate-900">
                      {f.titre}
                      {f.corrige && <span className="ml-1.5 text-xs font-semibold text-emerald-700">corrigé</span>}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                      {f.coutSiArrive !== null && (
                        <span>
                          Si ça arrive : <Montant valeur={f.coutSiArrive} className="font-semibold text-red-700" />
                        </span>
                      )}
                      {f.prixSolution !== null && (
                        <span>
                          Solution : <Montant valeur={f.prixSolution} className="font-semibold text-teal-700" />
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block">
                      <BadgeProvenance p={f.provenance} compact />
                    </span>
                  </span>
                  <ChevronRight size={16} className="mt-1 shrink-0 text-slate-400" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {scenario === 'secheresse' && (
        <LienBouton href={lien('fissures')} variante="secondaire" className="mt-3 w-full" icone={<ScanLine size={16} />}>
          Scanner une fissure
        </LienBouton>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Écran
// ---------------------------------------------------------------------------

export default function Jumeau() {
  const { b, lots, travaux } = useImmeuble()
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const scenario = useBatiScore((s) => s.scenario)
  const annee = useBatiScore((s) => s.annee)
  const apresTravaux = useBatiScore((s) => s.apresTravaux)
  const afficherValeurs = useBatiScore((s) => s.afficherValeurs)
  const rotationAuto = useBatiScore((s) => s.rotationAuto)
  const lotSelectionne = useBatiScore((s) => s.lotSelectionne)
  const affinage = useBatiScore((s) => s.affinage)
  const mesuresFissures = useBatiScore((s) => s.mesuresFissures)
  const batiment = useBatiScore((s) => s.donnees?.batiment ?? null)
  const modeRepartition = useBatiScore((s) => s.modeRepartition)
  const financement = useBatiScore((s) => s.financement)
  const setScenario = useBatiScore((s) => s.setScenario)
  const setAnnee = useBatiScore((s) => s.setAnnee)
  const setApresTravaux = useBatiScore((s) => s.setApresTravaux)
  const setAfficherValeurs = useBatiScore((s) => s.setAfficherValeurs)
  const setRotationAuto = useBatiScore((s) => s.setRotationAuto)
  const selectionnerLot = useBatiScore((s) => s.selectionnerLot)
  const setLotArgumentaire = useBatiScore((s) => s.setLotArgumentaire)
  const setCapture3D = useBatiScore((s) => s.setCapture3D)

  const [style, setStyle] = useState<Style>('realiste')
  const [eclatement, setEclatement] = useState(0)
  const [isometrique, setIsometrique] = useState(false)
  const [coucheIsolee, setCoucheIsolee] = useState<IdCouche | null>(null)
  const [fiche, setFiche] = useState<FicheFaille | null>(null)
  const [capture, setCapture] = useState<'aucune' | 'ok' | 'erreur'>('aucune')
  const canvas = useRef<HTMLCanvasElement | null>(null)

  const apres = apresTravaux && travaux.length > 0
  const scores = useMemo(() => risques(b, annee, apres ? travaux : undefined, affinage), [b, annee, apres, travaux, affinage])
  const failles = useMemo(
    () => faillesScenario(b, lots, scenario, annee, travaux, apres, mesuresFissures),
    [b, lots, scenario, annee, travaux, apres, mesuresFissures],
  )
  const valeursFrise = useMemo(
    () => ({
      2025: valeurFrise(b, lots, scenario, 2025, travaux, apres, affinage),
      2030: valeurFrise(b, lots, scenario, 2030, travaux, apres, affinage),
      2050: valeurFrise(b, lots, scenario, 2050, travaux, apres, affinage),
    }),
    [b, lots, scenario, travaux, apres, affinage],
  )
  const lot = lots.find((l) => l.id === lotSelectionne)
  const raccourcis = useMemo(() => {
    const ids = [lotLePlusChaud(b, lots, 2050)?.id, lotMaya(immeubleId), lots.find((l) => l.etage === 0)?.id]
    const vus = new Set<string>()
    return ids.flatMap((id) => {
      const l = id ? lots.find((x) => x.id === id) : undefined
      if (!l || vus.has(l.id)) return []
      vus.add(l.id)
      return [l]
    })
  }, [b, lots, immeubleId])
  const nomCouche = coucheIsolee ? couchesImmeuble(b).find((c) => c.id === coucheIsolee)?.nom ?? coucheIsolee : null
  const emprise = !!batiment?.emprise_locale_m && batiment.emprise_locale_m.length >= 3

  // Le canvas change avec le style de vue : on oublie l'ancien.
  useEffect(() => {
    canvas.current = null
  }, [style])
  useEffect(() => {
    if (capture === 'aucune') return
    const t = window.setTimeout(() => setCapture('aucune'), 6000)
    return () => window.clearTimeout(t)
  }, [capture])

  const surCanvas = useCallback((c: HTMLCanvasElement) => {
    canvas.current = c
  }, [])
  const surSelection = useCallback((id: string | null) => selectionnerLot(id), [selectionnerLot])
  const surFiche = useCallback((f: FicheFaille) => setFiche(f), [])
  const surCouche = useCallback((id: IdCouche | null) => setCoucheIsolee(id), [])

  function capturer() {
    const c = canvas.current
    if (!c) {
      setCapture('erreur')
      return
    }
    try {
      const k = Math.min(1, 1600 / Math.max(1, c.width))
      let url: string
      if (k < 1) {
        const t = document.createElement('canvas')
        t.width = Math.round(c.width * k)
        t.height = Math.round(c.height * k)
        const ctx = t.getContext('2d')
        if (!ctx) throw new Error('canvas 2D indisponible')
        ctx.drawImage(c, 0, 0, t.width, t.height)
        url = t.toDataURL('image/jpeg', 0.9)
      } else {
        url = c.toDataURL('image/jpeg', 0.9)
      }
      setCapture3D(url)
      setCapture('ok')
    } catch {
      setCapture('erreur')
    }
  }

  function choisirStyle(s: Style) {
    setStyle(s)
    if (s === 'realiste') setCoucheIsolee(null)
  }
  function basculerEclatee() {
    if (style === 'plan' && eclatement > 0) {
      setEclatement(0)
    } else {
      setStyle('plan')
      setEclatement(1)
    }
  }
  function basculerIso() {
    if (style !== 'plan') {
      setStyle('plan')
      setIsometrique(true)
    } else {
      setIsometrique((v) => !v)
    }
  }
  function changerEclatement(v: number) {
    const e = v / 100
    setEclatement(e)
    if (e > 0 && style !== 'plan') setStyle('plan')
  }
  function voirArgumentaire(l: Lot) {
    setLotArgumentaire(l.id)
    naviguer('convaincre')
  }

  const eclatee = style === 'plan' && eclatement > 0
  const props3D = {
    immeuble: b,
    lots,
    scenario,
    annee,
    apresTravaux: apres,
    travaux,
    affinage,
    afficherValeurs,
    rotationAuto,
    lotSelectionne,
    onSelectLot: surSelection,
    onOuvrirFiche: surFiche,
    mesuresFissures,
    batimentReel: batiment,
    onCanvas: surCanvas,
    className: HAUTEUR_3D,
    ...banc(), // TEMP-A1 (banc d'essai des rendus, à retirer)
  }

  return (
    <div>
      <EnTetePage
        titre="Le jumeau numérique de votre immeuble"
        sousTitre={
          <>
            {b.adresse}, {b.commune}. Scénario, année, avant ou après travaux : tout se voit en 3D.
          </>
        }
        actions={
          <>
            <Bouton variante="secondaire" icone={<Camera size={16} />} onClick={capturer}>
              Ajouter cette vue au Kit AG
            </Bouton>
            <LienBouton href={lien('plan')} iconeDroite={<ArrowRight size={16} />}>
              Voir le plan de travaux
            </LienBouton>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:gap-5">
        {/* 3D et commandes */}
        <div className="order-2 min-w-0 self-start lg:order-1 lg:row-span-2">
          <div className="relative">
            {style === 'realiste' ? (
              <Building3DLazy {...props3D} />
            ) : (
              <VueEclateeLazy {...props3D} eclatement={eclatement} isometrique={isometrique} coucheIsolee={coucheIsolee} onIsolerCouche={surCouche} />
            )}
            <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex items-start justify-between gap-2 sm:inset-x-3 sm:top-3">
              <div className="pointer-events-auto">
                <Frise annee={annee} onChange={setAnnee} valeurs={valeursFrise} />
              </div>
              <div className="pointer-events-auto">
                <AvantApres apres={apres} onChange={setApresTravaux} possible={travaux.length > 0} />
              </div>
            </div>
            {style === 'realiste' && (
              <div className="absolute bottom-2 left-2 z-10 sm:bottom-3 sm:left-3">
                <LegendeCouleurs scenario={scenario} />
              </div>
            )}
          </div>

          <div className="mt-3 rounded-2xl bg-white p-3 shadow-carte ring-1 ring-slate-200/80 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Segmented<Style>
                ariaLabel="Style de la vue 3D"
                taille="sm"
                valeur={style}
                onChange={choisirStyle}
                options={[
                  { valeur: 'realiste', libelle: 'Réaliste' },
                  { valeur: 'plan', libelle: 'Plan technique' },
                ]}
              />
              <Bouton variante={eclatee ? 'sombre' : 'secondaire'} taille="sm" icone={<Layers size={15} />} onClick={basculerEclatee} aria-pressed={eclatee}>
                {eclatee ? 'Vue assemblée' : 'Vue éclatée'}
              </Bouton>
              <Bouton
                variante={style === 'plan' && isometrique ? 'sombre' : 'secondaire'}
                taille="sm"
                icone={<Box size={15} />}
                onClick={basculerIso}
                aria-pressed={style === 'plan' && isometrique}
              >
                Isométrique
              </Bouton>
              <div className="w-full sm:ml-auto sm:w-56">
                <Curseur libelle="Éclatement" min={0} max={100} pas={5} valeur={Math.round(eclatement * 100)} onChange={changerEclatement} format={(v) => `${v} %`} />
              </div>
            </div>
            {style === 'plan' && nomCouche && (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <span className="text-slate-600">
                  Couche isolée : <span className="font-semibold text-slate-900">{nomCouche}</span>
                </span>
                <button type="button" onClick={() => setCoucheIsolee(null)} className="ml-auto text-sm font-semibold text-teal-700 hover:underline">
                  Tout afficher
                </button>
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-slate-100 pt-3">
              <Interrupteur actif={afficherValeurs} onChange={setAfficherValeurs} libelle="Afficher les valeurs de tous les logements" />
              <Interrupteur actif={rotationAuto} onChange={setRotationAuto} libelle="Rotation automatique" />
              {emprise && (
                <span className="inline-flex items-center gap-1">
                  <Badge ton="teal">Emprise réelle du bâtiment (BDNB) dessinée au sol</Badge>
                  <InfoBulle texte={DEFINITIONS.bdnb} />
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Scénario et phrase clé */}
        <div className="order-1 min-w-0 space-y-3 lg:order-2">
          <OngletsScenario scenario={scenario} onChange={setScenario} scores={scores} />
          <PhraseCle b={b} lots={lots} travaux={travaux} scenario={scenario} annee={annee} apres={apres} affinage={affinage} />
        </div>

        {/* Logement sélectionné et points de faille */}
        <div className="order-3 min-w-0 space-y-4">
          {lot ? (
            <PanneauLot
              b={b}
              lots={lots}
              lot={lot}
              travaux={travaux}
              annee={annee}
              mode={modeRepartition}
              params={financement}
              onFermer={() => selectionnerLot(null)}
              onArgumentaire={() => voirArgumentaire(lot)}
            />
          ) : (
            <Card titre="Un logement à la loupe" sousTitre="Cliquez un logement dans la 3D, ou choisissez-le ici.">
              <ChoixLot lots={lots} valeur={null} onChange={(id) => selectionnerLot(id)} raccourcis={raccourcis} />
            </Card>
          )}
          {lot && (
            <div className="px-1">
              <ChoixLot lots={lots} valeur={lot.id} onChange={(id) => selectionnerLot(id)} raccourcis={[]} />
            </div>
          )}
          <ListeFailles failles={failles} scenario={scenario} onOuvrir={setFiche} />
        </div>
      </div>

      <FicheFailleModale fiche={fiche} onFermer={() => setFiche(null)} sombre={style === 'plan'} />

      {capture !== 'aucune' && (
        <div className="fixed inset-x-3 bottom-4 z-[70] mx-auto max-w-md animate-apparition" role="status">
          <div className={cx('flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-white shadow-flottant', capture === 'ok' ? 'bg-slate-900' : 'bg-red-700')}>
            {capture === 'ok' ? <Check size={18} className="shrink-0 text-teal-300" aria-hidden /> : <X size={18} className="shrink-0" aria-hidden />}
            <span className="min-w-0 flex-1">{capture === 'ok' ? 'Vue ajoutée au Kit AG.' : 'La vue 3D n’est pas encore prête : réessayez dans un instant.'}</span>
            {capture === 'ok' && (
              <a href={lien('kit-ag')} className="shrink-0 font-semibold text-teal-300 hover:underline">
                Voir le Kit AG
              </a>
            )}
            <button type="button" onClick={() => setCapture('aucune')} aria-label="Fermer" className="shrink-0 rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white">
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
