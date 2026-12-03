/**
 * Écran de chargement (cahier § 7.2, environ 2,5 s) : lance le chargement des vraies données de l'adresse,
 * affiche chaque source avec son état réel (donnée réelle, en cache, simulée), puis ouvre le diagnostic
 * sans attendre les API lentes : le chargement continue en arrière-plan.
 */
import { Building2, Euro, MapPin, Mountain, ShieldCheck, Sun, ThermometerSun, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { GLACIER, halo, ORANGE } from '../components/accueil/halo'
import { BadgeEtatSource } from '../components/diagnostic/BadgeEtatSource'
import { adresseComplete } from '../data'
import type { EtapeChargement, EtatEtape } from '../donnees/charger'
import type { DonneesReelles } from '../donnees/types'
import { lancerChargement, useImmeuble } from '../hooks'
import { naviguer } from '../router'
import { useBatiScore } from '../store'
import { cx } from '../ui'

const DUREE_MS = 2500
/** Les étapes défilent sur 2,2 s : la dernière a le temps d'afficher son état avant l'ouverture du diagnostic. */
const DUREE_ETAPES_MS = 2200

type CleEtape = EtapeChargement | 'geominnov' | 'assureur'

/** `court` : libellé de la source sur petit écran, où le badge d'état partage la ligne. */
const ETAPES: Array<{ cle: CleEtape; titre: string; source: string; court?: string; icone: LucideIcon }> = [
  { cle: 'adresse', titre: 'Localisation de l’adresse', source: 'Base Adresse Nationale', court: 'Adresse nationale', icone: MapPin },
  { cle: 'geominnov', titre: 'Ensoleillement et îlot de chaleur', source: 'Geominnov', icone: Sun },
  { cle: 'georisques', titre: 'Sol argileux et catastrophes naturelles', source: 'Géorisques · BRGM', court: 'Géorisques', icone: Mountain },
  { cle: 'climat', titre: 'Projections climatiques 2050', source: 'Open-Meteo, modèles CMIP6 · réf. Météo-France', court: 'Open-Meteo', icone: ThermometerSun },
  { cle: 'batiment', titre: 'Fiche du bâtiment', source: 'BDNB · CSTB', court: 'BDNB', icone: Building2 },
  { cle: 'prix', titre: 'Prix de l’immobilier du quartier', source: 'DVF · DGFiP', court: 'DVF', icone: Euro },
  { cle: 'assureur', titre: 'Sinistres du quartier', source: 'Assureur partenaire (anonymisé)', court: 'Assureur', icone: ShieldCheck },
]

/** Date d'extraction d'une source, quand les données sont déjà arrivées. */
function dateSource(cle: CleEtape, d: DonneesReelles | null): string | undefined {
  if (!d) return undefined
  switch (cle) {
    case 'adresse':
      return d.cache?.dates?.ban
    case 'georisques':
      return d.georisques?.origine?.date
    case 'climat':
      return d.climat?.origine?.date
    case 'batiment':
      return d.batiment?.origine?.date
    case 'prix':
      return d.dvf?.origine?.date
    default:
      return undefined
  }
}

export default function Chargement() {
  const etapes = useBatiScore((s) => s.etapes)
  const donnees = useBatiScore((s) => s.donnees)
  const { b } = useImmeuble()
  const [ecoule, setEcoule] = useState(0)

  useEffect(() => {
    void lancerChargement()
    const debut = performance.now()
    const tic = window.setInterval(() => setEcoule(performance.now() - debut), 90)
    const fin = window.setTimeout(() => naviguer('diagnostic'), DUREE_MS)
    return () => {
      window.clearInterval(tic)
      window.clearTimeout(fin)
    }
  }, [])

  const progression = Math.min(100, (ecoule / DUREE_MS) * 100)
  const pas = Math.floor(ecoule / (DUREE_ETAPES_MS / ETAPES.length))
  const adresse = b.codePostal ? adresseComplete(b) : b.adresse

  return (
    <section className="relative isolate min-h-[calc(100svh-3.5rem)] overflow-hidden bg-[#13253D] text-white">
      <style>{`
        @keyframes batiscore-balayage { 0% { transform: translateY(-8px); } 100% { transform: translateY(150px); } }
        @keyframes batiscore-fenetre { 0%, 100% { opacity: .25; } 50% { opacity: 1; } }
      `}</style>
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-br from-teal-950 via-[#1A314F] to-slate-950" />
      <div aria-hidden className="absolute -right-56 -top-56 -z-10 h-[608px] w-[608px]" style={{ background: halo(ORANGE, 0.2) }} />
      <div aria-hidden className="absolute -bottom-64 -left-48 -z-10 h-[588px] w-[588px]" style={{ background: halo(GLACIER, 0.2) }} />

      <div className="mx-auto grid max-w-2xl grid-cols-1 gap-5 px-4 pb-10 pt-5 sm:gap-6 sm:pb-12 sm:pt-12 lg:min-h-[calc(100svh-3.5rem)] lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:content-center lg:gap-x-14 lg:gap-y-5 lg:px-8 lg:py-10">
        <div className="flex min-w-0 flex-col items-center text-center lg:col-start-1 lg:row-start-1 lg:items-start lg:self-end lg:text-left">
          <Scanner />

          <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-teal-200 sm:mt-5">Analyse de l’immeuble en cours</p>
          <h1 className="mt-1.5 text-balance font-display text-2xl font-bold leading-tight sm:text-3xl lg:text-[2.1rem]">{adresse}</h1>
          <p className="mt-1.5 text-sm text-white/70">CasaScore croise 7 sources de données pour calculer votre score climat.</p>

          <div className="mt-4 w-full sm:mt-6">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-white/75">
              <span>Calcul du CasaScore</span>
              <span className="tabular-nums">{Math.round(progression)} %</span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-white/10"
              role="progressbar"
              aria-label="Progression de l’analyse"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progression)}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-400 via-amber-300 to-orange-500 transition-[width] duration-100 ease-linear"
                style={{ width: `${progression}%` }}
              />
            </div>
          </div>
        </div>

        <ol
          className="w-full space-y-1 rounded-2xl bg-white/[0.06] p-2 ring-1 ring-inset ring-white/10 sm:p-2.5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center"
          aria-label="Sources interrogées"
        >
          {ETAPES.map((e, i) => {
            const simulee = e.cle === 'geominnov' || e.cle === 'assureur'
            const reel: EtatEtape | undefined = simulee ? 'simule' : etapes[e.cle as EtapeChargement]
            const visuel = i > pas ? 'attente' : i === pas ? 'cours' : 'fait'
            const connu = visuel === 'fait' && reel !== undefined && reel !== 'en_cours'
            const Icone = e.icone
            return (
              <li
                key={e.cle}
                className={cx(
                  'flex items-center gap-3 rounded-xl px-2.5 py-1.5 transition-[opacity,background-color] duration-300 sm:px-3 sm:py-2',
                  visuel === 'attente' && 'opacity-35',
                  visuel === 'cours' && 'bg-white/[0.08]',
                )}
              >
                <span
                  className={cx(
                    'grid h-8 w-8 shrink-0 place-items-center rounded-xl transition-colors sm:h-9 sm:w-9',
                    connu ? 'bg-teal-400/20 text-teal-200' : 'bg-white/10 text-white/80',
                  )}
                  aria-hidden
                >
                  <Icone size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-snug text-white">
                    {e.titre}
                    {visuel !== 'fait' || !connu ? '…' : ''}
                  </span>
                  <span className="mt-0.5 flex min-w-0 items-center gap-2">
                    <span className="truncate text-xs text-white/60">
                      <span className="sm:hidden">{e.court ?? e.source}</span>
                      <span className="hidden sm:inline">{e.source}</span>
                    </span>
                    {visuel === 'fait' && (
                      <BadgeEtatSource etat={reel} source={e.source} date={dateSource(e.cle, donnees)} className="shrink-0 sm:hidden" />
                    )}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {visuel === 'fait' && (
                    <BadgeEtatSource etat={reel} source={e.source} date={dateSource(e.cle, donnees)} className="hidden sm:inline-flex" />
                  )}
                  <Indicateur etat={visuel === 'attente' ? 'attente' : connu ? 'fait' : 'cours'} />
                </span>
                <span className="sr-only">
                  {visuel === 'attente' ? 'en attente' : connu ? `terminé (${reel === 'reel' ? 'donnée réelle' : reel === 'cache' ? 'donnée en cache' : 'donnée simulée'})` : 'en cours'}
                </span>
              </li>
            )
          })}
        </ol>

        <p className="mx-auto max-w-lg text-center text-xs leading-relaxed text-white/60 lg:col-start-1 lg:row-start-2 lg:mx-0 lg:self-start lg:text-left">
          Ensoleillement, îlot de chaleur et sinistres du quartier sont simulés en attendant l’accès aux données de nos partenaires. Les
          autres sources sont de vraies données publiques.
        </p>
      </div>
    </section>
  )
}

function Indicateur({ etat }: { etat: 'attente' | 'cours' | 'fait' }) {
  if (etat === 'fait') {
    return (
      <span className="grid h-5 w-5 place-items-center rounded-full bg-teal-400 text-teal-950" aria-hidden>
        <svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2.5 6.2 5 8.6 9.6 3.6" />
        </svg>
      </span>
    )
  }
  if (etat === 'cours') return <span className="h-5 w-5 animate-spin rounded-full border-2 border-teal-300 border-t-transparent" aria-hidden />
  return <span className="h-5 w-5 rounded-full border-2 border-white/25" aria-hidden />
}

/** Illustration : un immeuble « scanné » par une bande lumineuse. */
function Scanner() {
  const fenetres: Array<[number, number, number]> = []
  for (let etage = 0; etage < 7; etage++) {
    for (let col = 0; col < 3; col++) fenetres.push([28 + col * 30, 132 - etage * 17, (etage * 3 + col) % 5])
  }
  return (
    <div className="relative grid h-[124px] w-[124px] place-items-center sm:h-[168px] sm:w-[168px]" aria-hidden>
      <div className="absolute inset-0 rounded-full bg-teal-400/10 ring-1 ring-teal-300/20" />
      <div className="absolute inset-0 animate-onde rounded-full ring-2 ring-teal-300/30" />
      <svg viewBox="0 0 140 160" className="relative h-[104px] w-[91px] overflow-visible sm:h-[142px] sm:w-[124px]">
        <defs>
          <linearGradient id="batiscore-faisceau" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8FA8C4" stopOpacity="0" />
            <stop offset="0.5" stopColor="#8FA8C4" stopOpacity="0.55" />
            <stop offset="1" stopColor="#8FA8C4" stopOpacity="0" />
          </linearGradient>
          <clipPath id="batiscore-immeuble">
            <rect x="16" y="14" width="96" height="136" rx="3" />
          </clipPath>
        </defs>
        {/* Soleil et flocon : chaleur et froid */}
        <circle cx="122" cy="16" r="9" fill="#C2717D" opacity="0.9" />
        <circle cx="122" cy="16" r="14" fill="#C2717D" opacity="0.18" />
        <g stroke="#98BBDA" strokeWidth="1.6" strokeLinecap="round" opacity="0.9">
          <path d="M8 40v14M1 47h14M3 42l10 10M13 42 3 52" />
        </g>
        {/* Immeuble */}
        <rect x="16" y="14" width="96" height="136" rx="3" fill="rgba(255,255,255,0.06)" stroke="#8FA8C4" strokeWidth="1.6" />
        <rect x="12" y="10" width="104" height="5" rx="1.5" fill="#8FA8C4" opacity="0.8" />
        {fenetres.map(([x, y, k], i) => (
          <rect
            key={i}
            x={x}
            y={y}
            width="14"
            height="9"
            rx="1.5"
            fill="#DCE5EF"
            style={{ animation: `batiscore-fenetre 2.4s ease-in-out ${k * 0.35}s infinite` }}
          />
        ))}
        <rect x="56" y="134" width="16" height="16" rx="1.5" fill="#8FA8C4" opacity="0.5" />
        <line x1="0" y1="150" x2="140" y2="150" stroke="#8FA8C4" strokeWidth="1.2" opacity="0.6" />
        {/* Faisceau de balayage */}
        <g clipPath="url(#batiscore-immeuble)">
          <g style={{ animation: 'batiscore-balayage 1.25s ease-in-out infinite alternate' }}>
            <rect x="10" y="0" width="110" height="26" fill="url(#batiscore-faisceau)" />
            <line x1="10" y1="13" x2="120" y2="13" stroke="#BACBDD" strokeWidth="1.4" />
          </g>
        </g>
      </svg>
    </div>
  )
}
