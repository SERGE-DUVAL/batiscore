/**
 * Accueil (cahier § 7.1) : la promesse, le champ d'adresse avec suggestions, le lien de démo,
 * un mini-aperçu 3D qui tourne, 3 bénéfices et la mention des vraies données publiques.
 * Pleine largeur, sans stepper. Les chiffres d'exemple viennent du moteur de calcul (immeuble de démo).
 */
import { ArrowRight, Boxes, CircleCheck, Database, ExternalLink, Scale, ShieldCheck, Users } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import ApercuJumeau from '../components/accueil/ApercuJumeau'
import IllustrationFailles from '../components/accueil/IllustrationFailles'
import RechercheAdresse, { ID_CHAMP_ADRESSE } from '../components/accueil/RechercheAdresse'
import { GLACIER, halo, ORANGE } from '../components/accueil/halo'
import { validerAdresse } from '../components/accueil/valider'
import { ADRESSE_DEMO, IMMEUBLES, LOTS, SCENARIOS, SOURCES } from '../data'
import { consequences, HYPOTHESES, planParDefaut, simulerVote } from '../engine'
import { aujourdhuiIso } from '../format'
import { naviguer } from '../router'
import { useBatiScore } from '../store'
import { BadgeProvenance, BarreComparative, cx, InfoBulle, DEFINITIONS } from '../ui'

/** Sources mises en avant dans le bandeau du haut (cahier § 4 bis). */
const SOURCES_HERO: Array<[string, string]> = [
  ['Géorisques', 'BRGM'],
  ['Open-Meteo', 'Météo-France'],
  ['BDNB', 'CSTB'],
  ['DVF', 'DGFiP'],
]

function allerVueAssureur() {
  useBatiScore.getState().setRole('assureur')
  naviguer('assureur')
}

function revenirAuChamp() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
  window.setTimeout(() => document.getElementById(ID_CHAMP_ADRESSE)?.focus({ preventScroll: true }), 350)
}

/** Chiffres d'exemple de l'immeuble de démo (12 rue des Lilas), calculés par le moteur. */
function useExemple() {
  return useMemo(() => {
    const b = IMMEUBLES.lilas
    const lots = LOTS.lilas
    const plan = planParDefaut(b)
    const k1 = consequences(b, lots, plan).find((c) => c.id === 'k1') ?? null
    const options = { mode: 'solidaire' as const, financement: HYPOTHESES.financementDefaut }
    const sans = simulerVote(b, lots, plan, { ...options, avecArgumentaire: false })
    const avec = simulerVote(b, lots, plan, { ...options, avecArgumentaire: true })
    return { k1, sans: sans.pour, avec: avec.pour, adopte: avec.adopte }
  }, [])
}

export default function Accueil() {
  const exemple = useExemple()

  return (
    <div className="bg-slate-50">
      {/* ------------------------------------------------------------------ */}
      {/* Promesse                                                            */}
      {/* ------------------------------------------------------------------ */}
      {/* Pas d'overflow-hidden ici : la liste des suggestions d'adresse doit pouvoir dépasser du bandeau. */}
      <section className="relative isolate z-10 bg-[#0a3337] text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-teal-950 via-[#0d3f45] to-slate-950" />
          <div className="absolute -right-56 -top-64 h-[688px] w-[688px]" style={{ background: halo(ORANGE, 0.25) }} />
          <div className="absolute -bottom-72 -left-56 h-[648px] w-[648px]" style={{ background: halo(GLACIER, 0.25) }} />
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage: 'linear-gradient(rgba(255,255,255,.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.8) 1px, transparent 1px)',
              backgroundSize: '44px 44px',
              maskImage: 'radial-gradient(ellipse at 30% 40%, black 20%, transparent 75%)',
              WebkitMaskImage: 'radial-gradient(ellipse at 30% 40%, black 20%, transparent 75%)',
            }}
          />
        </div>

        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-9 sm:px-6 sm:pt-12 lg:grid-cols-12 lg:gap-10 lg:pb-20 lg:pt-16">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 text-xs font-semibold text-teal-100 ring-1 ring-inset ring-white/15">
              <span className="rounded-full bg-teal-400/20 px-2 py-0.5 text-teal-200">Nouveau</span>
              Diagnostic climat des copropriétés
            </p>
            <h1 className="mt-5 font-display text-[2.05rem] font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.45rem]">
              Votre immeuble est-il prêt pour les{' '}
              <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-orange-500 bg-clip-text text-transparent">étés</span>… et les{' '}
              <span className="bg-gradient-to-r from-sky-200 via-glacier-300 to-glacier-400 bg-clip-text text-transparent">hivers</span> qui arrivent ?
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
              Un score de A à E, les failles de l’immeuble en 3D et un plan chiffré pour convaincre votre copropriété d’agir, avant les
              dégâts.
            </p>

            <RechercheAdresse className="mt-7 max-w-2xl lg:max-w-none" />

            <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/75">
              Pas d’adresse sous la main ?
              <button
                type="button"
                onClick={() => validerAdresse(ADRESSE_DEMO, null)}
                className="inline-flex items-center gap-1 rounded-md font-semibold text-amber-200 underline decoration-amber-200/50 underline-offset-4 transition hover:text-amber-100 hover:decoration-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                Essayer avec 12 rue des Lilas, Montreuil
                <ArrowRight size={14} aria-hidden />
              </button>
            </p>

            <div className="mt-8">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-200/90">
                <Database size={13} aria-hidden /> Calculé avec de vraies données publiques
              </p>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {SOURCES_HERO.map(([nom, producteur]) => (
                  <li key={nom} className="rounded-full bg-white/[0.08] px-3 py-1 text-xs font-semibold text-white ring-1 ring-inset ring-white/15">
                    {nom} <span className="font-normal text-white/65">· {producteur}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-5">
            <ApercuJumeau />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* 3 bénéfices                                                         */}
      {/* ------------------------------------------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20" aria-labelledby="titre-benefices">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Pourquoi BatiScore</p>
          <h2 id="titre-benefices" className="mt-1 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            De l’inquiétude à la décision collective
          </h2>
          <p className="mt-2 text-[15px] text-slate-600">
            Les outils existants informent sur les risques. BatiScore aide la copropriété à décider ensemble, chiffres à l’appui.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3 md:gap-5">
          <Benefice
            icone={<Boxes size={22} />}
            couleur="bg-teal-600"
            etiquette="Jumeau 3D"
            titre="Voir où l’immeuble va céder"
            texte="Un jumeau 3D montre les failles futures, logement par logement, et chaque point de faille ouvre sa fiche chiffrée."
          >
            <IllustrationFailles />
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {SCENARIOS.map((s) => (
                <li key={s.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  <span aria-hidden>{s.emoji}</span>
                  {s.nom}
                </li>
              ))}
            </ul>
          </Benefice>

          <Benefice
            icone={<Scale size={22} />}
            couleur="bg-orange-600"
            etiquette="Plan chiffré"
            titre="Ne rien faire coûte plus cher"
            texte="Chaque risque est comparé à sa solution. Exemple : les fissures dues à la sécheresse, au 12 rue des Lilas."
          >
            {exemple.k1 ? (
              <BarreComparative siCaArrive={exemple.k1.montant} solution={exemple.k1.coutSolution} ratio={exemple.k1.ratio} libelleSolution="La prévention" />
            ) : null}
          </Benefice>

          <Benefice
            icone={<Users size={22} />}
            couleur="bg-glacier-600"
            etiquette="Décision en AG"
            titre="Convaincre ses voisins"
            texte="Un message adapté à chaque copropriétaire et locataire, le vote simulé en assemblée générale et un financement avancé par l’assureur."
          >
            <VoteExemple sans={exemple.sans} avec={exemple.avec} adopte={exemple.adopte} />
          </Benefice>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Vraies données publiques                                            */}
      {/* ------------------------------------------------------------------ */}
      <section className="border-y border-slate-200 bg-white" aria-labelledby="titre-donnees">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:py-16">
          <div className="lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Transparence</p>
            <h2 id="titre-donnees" className="mt-1 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              De vraies données publiques, à votre adresse
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
              Sol argileux, catastrophes naturelles, climat futur, bâtiment, prix de vente : BatiScore interroge les bases publiques. Règle
              d’or : l’IA ne fabrique jamais un chiffre.
            </p>
            <p className="mt-5 text-sm font-semibold text-slate-800">Chaque chiffre affiche sa provenance :</p>
            <ul className="mt-2 space-y-2 text-sm text-slate-600">
              <li className="flex items-start gap-2.5">
                <span className="mt-px w-[6.5rem] shrink-0">
                  <BadgeProvenance p={{ type: 'reel', source: 'Géorisques' }} compact />
                </span>
                <span>vraie donnée publique, avec sa source et sa date</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-px w-[6.5rem] shrink-0">
                  <BadgeProvenance p={{ type: 'cache', source: 'Géorisques', date: aujourdhuiIso() }} compact />
                </span>
                <span>vraie donnée enregistrée, si l’API ne répond pas</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-px w-[6.5rem] shrink-0">
                  <BadgeProvenance p={null} compact />
                </span>
                <span>valeur de démonstration, en attendant le partenaire</span>
              </li>
            </ul>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-8">
            {SOURCES.map((s) => (
              <li key={s.id} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
                <span
                  className={cx(
                    'mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                    s.nature === 'reel' ? 'bg-emerald-100 text-emerald-700' : s.nature === 'simule' ? 'bg-violet-100 text-violet-700' : 'bg-slate-200 text-slate-600',
                  )}
                  aria-hidden
                >
                  {s.nature === 'reel' ? <CircleCheck size={18} /> : s.nature === 'simule' ? <Database size={18} /> : <ExternalLink size={16} />}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {s.nom}
                    {s.id === 'bdnb' && <InfoBulle texte={DEFINITIONS.bdnb} className="ml-1" />}
                    {s.id === 'dvf' && <InfoBulle texte={DEFINITIONS.dvf} className="ml-1" />}
                  </p>
                  <p className="text-xs text-slate-500">{s.producteur}</p>
                  <p className="mt-1 text-[13px] leading-snug text-slate-600">{s.usage}</p>
                  <p className="mt-1.5">
                    {s.nature === 'reel' ? (
                      <BadgeProvenance p={{ type: 'reel', source: s.producteur }} compact />
                    ) : s.nature === 'simule' ? (
                      <BadgeProvenance p={{ type: 'simule', source: s.producteur, detail: 'en attendant l’accès aux données du partenaire' }} />
                    ) : (
                      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200">Référence citée</span>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Dernier appel à l'action                                            */}
      {/* ------------------------------------------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
        <div className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 px-6 py-9 text-white sm:px-10">
          <div aria-hidden className="absolute -right-40 -top-40 -z-10 h-[416px] w-[416px]" style={{ background: halo(ORANGE, 0.25) }} />
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <h2 className="text-balance font-display text-2xl font-bold sm:text-3xl">Votre immeuble en 2050, en 30 secondes</h2>
              <p className="mt-2 text-white/80">Sans inscription. Score, failles en 3D et plan d’action, prêts pour la prochaine AG.</p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={revenirAuChamp}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 font-bold text-slate-950 shadow-lg shadow-orange-500/20 transition hover:from-amber-300 hover:to-orange-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-teal-800"
              >
                Tester mon adresse <ArrowRight size={18} aria-hidden />
              </button>
              <button
                type="button"
                onClick={allerVueAssureur}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white/10 px-5 font-semibold text-white ring-1 ring-inset ring-white/25 transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ShieldCheck size={18} aria-hidden /> Je suis assureur
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function Benefice({
  icone,
  couleur,
  etiquette,
  titre,
  texte,
  children,
}: {
  icone: ReactNode
  couleur: string
  etiquette: string
  titre: string
  texte: string
  children?: ReactNode
}) {
  return (
    <article className="flex flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-carte sm:p-6">
      <div className="flex items-center gap-3">
        <span className={cx('grid h-11 w-11 place-items-center rounded-2xl text-white shadow-sm', couleur)} aria-hidden>
          {icone}
        </span>
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{etiquette}</span>
      </div>
      <h3 className="mt-4 font-display text-xl font-bold text-slate-900">{titre}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{texte}</p>
      {children && <div className="mt-auto pt-5">{children}</div>}
    </article>
  )
}

/** Vote simulé en AG de l'immeuble de démo : sans argumentaire, puis avec BatiScore (seuil : plus de 500/1000). */
function VoteExemple({ sans, avec, adopte }: { sans: number; avec: number; adopte: boolean }) {
  const lignes = [
    { libelle: 'Sans argumentaire', valeur: sans, couleur: 'bg-slate-400' },
    { libelle: 'Avec BatiScore', valeur: avec, couleur: 'bg-gradient-to-r from-teal-500 to-teal-600' },
  ]
  return (
    <div>
      <p className="mb-2 flex items-center gap-1 text-xs font-semibold text-slate-500">
        Voix « pour » en AG, en tantièmes <InfoBulle texte={DEFINITIONS.tantiemes} />
      </p>
      <div className="space-y-2.5">
        {lignes.map((l) => (
          <div key={l.libelle}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="font-semibold text-slate-700">{l.libelle}</span>
              <span className="font-display font-bold tabular-nums text-slate-900">
                {l.valeur} <span className="text-xs font-semibold text-slate-500">/ 1000</span>
              </span>
            </div>
            <div
              className="relative h-3 rounded-full bg-slate-100"
              role="img"
              aria-label={`${l.libelle} : ${l.valeur} tantièmes sur 1000, majorité à 501`}
            >
              <div className={cx('h-full rounded-full', l.couleur)} style={{ width: `${Math.max(1.5, l.valeur / 10)}%` }} />
              <span className="absolute -top-1 bottom-[-4px] left-1/2 w-0.5 rounded bg-slate-800/70" aria-hidden />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
        <span>Majorité : plus de 500</span>
        {adopte && (
          <span className="rounded-full bg-teal-600 px-2 py-0.5 font-semibold text-white">Vote adopté avec BatiScore</span>
        )}
      </p>
    </div>
  )
}
