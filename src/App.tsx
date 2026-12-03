/**
 * Application CasaScore : en-tête (logo, adresse, « Je suis : copropriétaire / assureur »), bandeau canicule,
 * stepper du parcours, écran courant (navigation par hash) et pied de page avec « Réinitialiser la démo ».
 */
import { Activity, BarChart3, Building2, ChevronRight, RotateCcw, ScanLine, ShieldCheck, ThermometerSun } from 'lucide-react'
import { useEffect, useMemo, type ComponentType } from 'react'
import BandeauCanicule from './components/BandeauCanicule'
import { adresseComplete } from './data'
import { lettre, scoreGlobal } from './engine'
import { lancerChargement, useImmeuble } from './hooks'
import Accueil from './pages/Accueil'
import ApresTravaux from './pages/ApresTravaux'
import Assureur from './pages/Assureur'
import Canicule from './pages/Canicule'
import Chargement from './pages/Chargement'
import Convaincre from './pages/Convaincre'
import Diagnostic from './pages/Diagnostic'
import Donnees from './pages/Donnees'
import Financement from './pages/Financement'
import Fissures from './pages/Fissures'
import JumeauInteractif from './pages/JumeauInteractif'
import KitAG from './pages/KitAG'
import Locataires from './pages/Locataires'
import Plan from './pages/Plan'
import Repartition from './pages/Repartition'
import { ETAPES, lien, naviguer, useRoute, type Route } from './router'
import { useBatiScore } from './store'
import { cx, Logo, PastilleLettre, Segmented } from './ui'

const PAGES: Record<Route, ComponentType> = {
  accueil: Accueil,
  chargement: Chargement,
  diagnostic: Diagnostic,
  // Jumeau interactif (immeuble propre → clic → plan technique, barre des années, état de l'immeuble)
  jumeau: JumeauInteractif,
  'jumeau-interactif': JumeauInteractif,
  plan: Plan,
  convaincre: Convaincre,
  locataires: Locataires,
  repartition: Repartition,
  financement: Financement,
  'kit-ag': KitAG,
  'apres-travaux': ApresTravaux,
  fissures: Fissures,
  canicule: Canicule,
  donnees: Donnees,
  assureur: Assureur,
}

/** Écrans « pleine largeur » sans stepper. */
const SANS_STEPPER: Route[] = ['accueil', 'chargement']

const LIENS_SECONDAIRES: Array<{ route: Route; libelle: string; icone: ComponentType<{ size?: number }> }> = [
  { route: 'fissures', libelle: 'Scanner de fissures', icone: ScanLine },
  { route: 'canicule', libelle: 'Alerte canicule', icone: ThermometerSun },
  { route: 'donnees', libelle: 'Données et analyses', icone: BarChart3 },
]

function Entete() {
  const { route } = useRoute()
  const role = useBatiScore((s) => s.role)
  const setRole = useBatiScore((s) => s.setRole)
  const { b } = useImmeuble()
  const l = useMemo(() => lettre(scoreGlobal(b, 2025)), [b])
  const accueil = route === 'accueil'
  // Ouvrir la vue assureur par son adresse (ou un lien) met aussi le sélecteur « Je suis » sur « assureur »
  useEffect(() => {
    if (route === 'assureur' && role !== 'assureur') setRole('assureur')
  }, [route, role, setRole])
  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-3 sm:px-5">
        <a href={lien('accueil')} className="shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500" aria-label="CasaScore, accueil">
          <Logo taille={30} />
        </a>
        {!accueil && (
          <a
            href={lien(role === 'assureur' ? 'assureur' : 'diagnostic')}
            className="hidden min-w-0 items-center gap-2 rounded-xl px-2 py-1 text-sm text-slate-600 hover:bg-slate-100 md:flex"
            title="Revenir au diagnostic"
          >
            <Building2 size={16} className="shrink-0 text-slate-400" />
            <span className="truncate">{adresseComplete(b)}</span>
            <PastilleLettre lettre={l} taille={22} />
          </a>
        )}
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-xs font-semibold text-slate-500 sm:inline">Je suis :</span>
          <Segmented
            ariaLabel="Je suis"
            taille="sm"
            valeur={role}
            onChange={(r) => {
              setRole(r)
              naviguer(r === 'assureur' ? 'assureur' : accueil ? 'accueil' : 'diagnostic')
            }}
            options={[
              { valeur: 'coproprietaire', libelle: <span>copropriétaire</span> },
              { valeur: 'assureur', libelle: <span>assureur</span>, icone: <ShieldCheck size={13} /> },
            ]}
          />
        </div>
      </div>
    </header>
  )
}

function Stepper() {
  const { route } = useRoute()
  const role = useBatiScore((s) => s.role)
  const index = ETAPES.findIndex((e) => e.route === route)
  if (role === 'assureur') {
    const liens: Array<{ route: Route; libelle: string }> = [
      { route: 'assureur', libelle: 'Portefeuille' },
      { route: 'financement', libelle: 'Financement' },
      { route: 'diagnostic', libelle: 'Diagnostic d’un immeuble' },
      { route: 'jumeau', libelle: 'Jumeau 3D' },
      { route: 'donnees', libelle: 'Données et analyses' },
    ]
    return (
      <nav aria-label="Vue assureur" className="no-print border-b border-slate-200 bg-white">
        <div className="defilement-x mx-auto flex max-w-7xl gap-1 px-3 py-2 sm:px-5">
          {liens.map((e) => (
            <a
              key={e.route}
              href={lien(e.route)}
              className={cx(
                'whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold transition',
                route === e.route ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
              )}
            >
              {e.libelle}
            </a>
          ))}
        </div>
      </nav>
    )
  }
  return (
    <nav aria-label="Étapes du parcours" className="no-print border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-3 sm:px-5">
        <ol className="defilement-x flex items-center gap-1 py-2">
          {ETAPES.map((e, i) => {
            const actif = e.route === route
            const fait = index > i
            return (
              <li key={e.route} className="flex shrink-0 items-center">
                <a
                  href={lien(e.route)}
                  aria-current={actif ? 'step' : undefined}
                  className={cx(
                    'flex items-center gap-1.5 whitespace-nowrap rounded-full py-1 pl-1 pr-3 text-sm font-semibold transition',
                    actif ? 'bg-teal-600 text-white shadow-sm' : fait ? 'text-teal-800 hover:bg-teal-50' : 'text-slate-500 hover:bg-slate-100',
                  )}
                >
                  <span
                    className={cx(
                      'grid h-6 w-6 place-items-center rounded-full text-xs',
                      actif ? 'bg-white/20' : fait ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-500',
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="sm:hidden">{e.court}</span>
                  <span className="hidden sm:inline">{e.libelle}</span>
                </a>
                {i < ETAPES.length - 1 && <ChevronRight size={14} className="mx-0.5 text-slate-300" aria-hidden />}
              </li>
            )
          })}
        </ol>
        <div className="defilement-x -mt-1 flex gap-1 pb-2">
          {LIENS_SECONDAIRES.map(({ route: r, libelle, icone: Icone }) => (
            <a
              key={r}
              href={lien(r)}
              className={cx(
                'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition',
                route === r ? 'bg-slate-900 text-white ring-slate-900' : 'text-slate-600 ring-slate-200 hover:bg-slate-50',
              )}
            >
              <Icone size={13} />
              {libelle}
            </a>
          ))}
        </div>
      </div>
    </nav>
  )
}

function PiedDePage() {
  const reinitialiser = useBatiScore((s) => s.reinitialiser)
  return (
    <footer className="no-print mt-12 border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-3 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-start gap-3">
          <Logo taille={22} avecTexte={false} />
          <p>
            <strong className="font-semibold text-slate-700">CasaScore</strong> — projet FC Impactant × Geominnov — démo, données simulées, chiffres
            indicatifs.{' '}
            <a href={lien('donnees')} className="font-medium text-teal-700 underline-offset-2 hover:underline">
              Sources et méthodes
            </a>
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Réinitialiser la démo ? Les choix, les fissures relevées et les adhésions seront effacés.')) {
              reinitialiser()
              naviguer('accueil')
              void lancerChargement(true)
            }
          }}
          className="inline-flex items-center gap-2 self-start rounded-xl px-3 py-2 font-semibold text-slate-600 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 sm:self-auto"
        >
          <RotateCcw size={15} /> Réinitialiser la démo
        </button>
      </div>
      <p className="pb-5 text-center text-[11px] text-slate-400">
        <Activity size={11} className="mr-1 inline" />
        Démo — chiffres indicatifs. Tous les montants sont des estimations à confirmer par devis.
      </p>
    </footer>
  )
}

export default function App() {
  const { route } = useRoute()
  const Page = PAGES[route]
  const chargement = useBatiScore((s) => s.chargement)

  // Les vraies données de l'adresse sont (re)chargées dès qu'on quitte l'accueil.
  useEffect(() => {
    if (route !== 'accueil' && chargement === 'inactif') void lancerChargement()
  }, [route, chargement])

  useEffect(() => {
    const titres: Partial<Record<Route, string>> = {
      accueil: 'CasaScore — votre immeuble est-il prêt pour 2050 ?',
      diagnostic: 'Diagnostic — CasaScore',
      jumeau: 'Jumeau 3D — CasaScore',
      plan: 'Plan et budget — CasaScore',
      'kit-ag': 'Kit AG — CasaScore',
    }
    document.title = titres[route] ?? `${ETAPES.find((e) => e.route === route)?.libelle ?? 'CasaScore'} — CasaScore`
  }, [route])

  const pleinEcran = SANS_STEPPER.includes(route)
  return (
    <div className="flex min-h-screen flex-col">
      <Entete />
      <BandeauCanicule />
      {!pleinEcran && <Stepper />}
      <main key={route} className={cx('w-full flex-1 animate-apparition', pleinEcran ? '' : 'mx-auto max-w-7xl px-3 py-5 sm:px-5 sm:py-7')}>
        <Page />
      </main>
      <PiedDePage />
    </div>
  )
}
