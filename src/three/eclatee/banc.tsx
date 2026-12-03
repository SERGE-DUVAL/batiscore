/**
 * Banc d'essai de la vue éclatée (développement uniquement, hors de l'application) :
 * monte <VueEclatee> via Lazy3D avec un immeuble de démo, ses lots, le plan par défaut et quelques commandes.
 * Paramètres d'URL pour les captures : ?immeuble=lilas&scenario=froid&annee=2050&e=100&iso=1&apres=0&couche=isolant&valeurs=0
 * (&ac=2040 : année civile continue, comme la barre des années du jumeau interactif).
 * L'entrée HTML a été retirée du projet après la mise au point : pour s'en resservir, créer à la racine
 * banc-eclatee.html (<div id="root"></div> + <script type="module" src="/src/three/eclatee/banc.tsx"></script>)
 * puis ouvrir /banc-eclatee.html sur le serveur de développement.
 */
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import { StrictMode, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import FicheFailleModale from '../../components/FicheFailleModale'
import { IMMEUBLES, LOTS, SCENARIOS } from '../../data'
import { chargerCache } from '../../donnees/charger'
import type { BatimentBdnb } from '../../donnees/types'
import { planParDefaut } from '../../engine'
import '../../index.css'
import type { Annee, IdImmeuble, Scenario } from '../../types'
import { Bouton, Curseur, Interrupteur, Segmented } from '../../ui'
import { anneeProche, zonesTurbulence, zonesTurbulenceAnnee, type FicheFaille, type IdCouche } from '../contrat'
import { VueEclateeLazy } from '../Lazy3D'

const q = new URLSearchParams(window.location.search)
const lire = <T extends string>(cle: string, valeurs: readonly T[], defaut: T): T => {
  const v = q.get(cle)
  return v && (valeurs as readonly string[]).includes(v) ? (v as T) : defaut
}

function Banc() {
  const [immeubleId, setImmeubleId] = useState<IdImmeuble>(lire('immeuble', ['lilas', 'jaures', 'parc'] as const, 'lilas'))
  const [scenario, setScenario] = useState<Scenario>(lire('scenario', ['canicule', 'froid', 'secheresse', 'orage'] as const, 'canicule'))
  const [annee, setAnnee] = useState<Annee>(Number(lire('annee', ['2025', '2030', '2050'] as const, '2025')) as Annee)
  const [eclatement, setEclatement] = useState(Math.max(0, Math.min(100, Number(q.get('e') ?? 100))) / 100)
  const [isometrique, setIsometrique] = useState(q.get('iso') !== '0')
  const [apresTravaux, setApresTravaux] = useState(q.get('apres') === '1')
  const [afficherValeurs, setAfficherValeurs] = useState(q.get('valeurs') === '1')
  const [rotationAuto, setRotationAuto] = useState(false)
  const [coucheIsolee, setCoucheIsolee] = useState<IdCouche | null>((q.get('couche') as IdCouche | null) || null)
  const [fiche, setFiche] = useState<FicheFaille | null>(null)
  const [reel, setReel] = useState<BatimentBdnb | null>(null)
  // Année civile continue (null : seulement les horizons 2025 / 2030 / 2050)
  const [anneeContinue, setAnneeContinue] = useState<number | null>(q.get('ac') ? Math.max(2025, Math.min(2050, Number(q.get('ac')) || 2025)) : null)
  const horizon: Annee = anneeContinue !== null ? anneeProche(anneeContinue) : annee

  const b = IMMEUBLES[immeubleId]
  const lots = LOTS[immeubleId]
  const travaux = useMemo(() => planParDefaut(b), [b])

  useEffect(() => {
    let actif = true
    setReel(null)
    chargerCache(immeubleId).then((c) => actif && setReel(c?.batiment_adresse ?? null))
    return () => {
      actif = false
    }
  }, [immeubleId])

  const zones = useMemo(
    () =>
      anneeContinue !== null
        ? zonesTurbulenceAnnee(b, lots, scenario, anneeContinue, travaux, apresTravaux)
        : zonesTurbulence(b, lots, scenario, annee, travaux, apresTravaux),
    [b, lots, scenario, annee, anneeContinue, travaux, apresTravaux],
  )

  return (
    <div className="mx-auto max-w-6xl p-3 sm:p-5">
      <h1 className="font-display text-xl font-bold text-slate-900">Banc d’essai — vue éclatée « plan technique »</h1>
      <p className="mb-3 text-sm text-slate-600">
        {b.adresse}, {b.commune} · plan par défaut : {travaux.join(', ')}
      </p>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented
          ariaLabel="Immeuble"
          taille="sm"
          valeur={immeubleId}
          onChange={(v) => {
            setImmeubleId(v)
            setCoucheIsolee(null)
          }}
          options={[
            { valeur: 'lilas', libelle: 'Lilas' },
            { valeur: 'jaures', libelle: 'Jaurès' },
            { valeur: 'parc', libelle: 'Parc' },
          ]}
        />
        <Segmented ariaLabel="Scénario" taille="sm" valeur={scenario} onChange={setScenario} options={SCENARIOS.map((s) => ({ valeur: s.id, libelle: s.nom }))} />
        <Segmented
          ariaLabel="Année"
          taille="sm"
          valeur={horizon}
          onChange={(a) => {
            setAnnee(a)
            setAnneeContinue(null)
          }}
          options={[2025, 2030, 2050].map((a) => ({ valeur: a as Annee, libelle: String(a) }))}
        />
        <Bouton taille="sm" variante="sombre" onClick={() => setEclatement(eclatement > 0.5 ? 0 : 1)}>
          {eclatement > 0.5 ? 'Vue assemblée' : 'Vue éclatée'}
        </Bouton>
      </div>
      <div className="mb-3 grid gap-3 sm:grid-cols-[minmax(0,260px)_minmax(0,260px)_1fr] sm:items-center">
        <Curseur libelle="Éclatement" min={0} max={100} valeur={Math.round(eclatement * 100)} onChange={(v) => setEclatement(v / 100)} format={(v) => `${v} %`} />
        <Curseur libelle="Année (continue)" min={2025} max={2050} valeur={Math.round(anneeContinue ?? annee)} onChange={setAnneeContinue} />
        <div className="flex flex-wrap gap-4">
          <Interrupteur actif={isometrique} onChange={setIsometrique} libelle="Isométrique" />
          <Interrupteur actif={apresTravaux} onChange={setApresTravaux} libelle="Après travaux" />
          <Interrupteur actif={afficherValeurs} onChange={setAfficherValeurs} libelle="Valeurs" />
          <Interrupteur actif={rotationAuto} onChange={setRotationAuto} libelle="Rotation" />
        </div>
      </div>
      <VueEclateeLazy
        immeuble={b}
        lots={lots}
        scenario={scenario}
        annee={horizon}
        anneeContinue={anneeContinue ?? undefined}
        apresTravaux={apresTravaux}
        travaux={travaux}
        afficherValeurs={afficherValeurs}
        rotationAuto={rotationAuto}
        lotSelectionne={q.get('lot')}
        onOuvrirFiche={setFiche}
        batimentReel={reel}
        eclatement={eclatement}
        isometrique={isometrique}
        coucheIsolee={coucheIsolee}
        onIsolerCouche={setCoucheIsolee}
        onCanvas={() => undefined}
        className={q.get('h') ? `h-[${q.get('h')}]` : 'h-[60vh] md:h-[70vh]'}
      />
      <div className="mt-3 rounded-2xl bg-white p-3 text-xs text-slate-700 shadow-carte">
        <p className="mb-1 font-semibold">
          Couche isolée : {coucheIsolee ?? 'aucune'} · zones ({zones.length}) :
        </p>
        <ul className="grid gap-0.5 sm:grid-cols-2">
          {zones.map((z) => (
            <li key={z.id}>
              <span className="font-mono">{z.id}</span> — {z.couche} · intensité {(z.intensite * 100).toFixed(0)} %{z.corrige ? ' · corrigé' : ''}
            </li>
          ))}
        </ul>
      </div>
      <FicheFailleModale fiche={fiche} onFermer={() => setFiche(null)} sombre />
    </div>
  )
}

const racine = document.getElementById('root')
if (racine) {
  createRoot(racine).render(
    <StrictMode>
      <Banc />
    </StrictMode>,
  )
}
