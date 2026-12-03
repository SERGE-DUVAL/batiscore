/**
 * « Ne rien faire coûte plus cher » (cahier § 4.4 et § 7 point 5) :
 * - le bandeau d'accroche « 160 000 € contre 25 500 € » ;
 * - une carte par conséquence : « Si ça arrive : X € / La solution : Y € », probabilité sur 15 ans,
 *   risque pondéré, ratio, source citée, badge « couverte par le plan » ;
 * - le grand total sur 15 ans (risques bruts, risques pondérés) contre le net des travaux.
 * Tous les montants viennent de consequences() et totalInaction() du moteur.
 */
import { AlertTriangle, ArrowDown, BookOpen, CircleCheck, Plus, ShieldAlert, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { SOLUTION } from '../../data'
import { estApplicable, type TotalInaction } from '../../engine'
import { degres, eur, nombre, pct } from '../../format'
import type { ConsequenceCalculee, Immeuble, Provenance, SolutionId } from '../../types'
import { BadgeProvenance, BarreComparative, Bouton, cx, DEFINITIONS, Estimation, InfoBulle } from '../../ui'
import { useValeurAnimee } from './animation'
import { ICONES_RISQUE, libelleRisque, MontantAnime, Puce, TEINTES_RISQUE } from './communs'

// Couleurs du grand total (validées : risques bruts / risques pondérés / travaux, lisibles par les daltoniens).
export const COULEURS_TOTAL = { brut: '#b91c1c', pondere: '#fb923c', net: '#0d9488' }

/** Solutions pertinentes d'une conséquence qui manquent encore au plan. */
export function solutionsManquantes(c: ConsequenceCalculee, b: Immeuble, travaux: SolutionId[]): SolutionId[] {
  return c.solutions.filter((id) => estApplicable(id, b) && !travaux.includes(id))
}

/** Les données réelles (ou simulées) qui entrent dans le calcul d'une conséquence, avec leur provenance. */
function donneesUtilisees(c: ConsequenceCalculee, b: Immeuble): Array<{ texte: ReactNode; p?: Provenance }> {
  const p = b.provenance ?? {}
  switch (c.id) {
    case 'k1':
      return [{ texte: `Sol argileux : aléa ${b.argile}`, p: p.argile }]
    case 'k2':
      return [
        { texte: `Prix du quartier : ${eur(b.prixM2)}/m²`, p: p.prixM2 },
        { texte: `DPE ${b.dpe}`, p: p.dpe },
      ]
    case 'k3':
      return [{ texte: `Toit : ${nombre(b.toit.surface)} m²`, p: p.toit }]
    case 'k4':
      return [{ texte: `Jours > 35 °C : ${nombre(b.jours35[2025], 1)} → ${nombre(b.jours35[2050], 1)} en 2050`, p: p.jours35 }]
    case 'k5':
      return [{ texte: `Froid extrême : ${degres(b.froidExtreme, 0)}`, p: p.froidExtreme }]
    case 'k6':
      return [{ texte: `DPE ${b.dpe}`, p: p.dpe }]
    default:
      return []
  }
}

// ---------------------------------------------------------------------------
// Bandeau d'accroche : « 160 000 € contre 25 500 € »
// ---------------------------------------------------------------------------

export function HeroInaction({
  c,
  nbRisques,
  manquantes,
  onVoirTout,
  onAjouter,
}: {
  c: ConsequenceCalculee
  nbRisques: number
  manquantes: SolutionId[]
  onVoirTout: () => void
  onAjouter: (ids: SolutionId[]) => void
}) {
  const solution = c.coutSolution ?? 0
  const largeurSolution = c.montant > 0 ? Math.max(1.5, (solution / c.montant) * 100) : 0
  const barreSolution = useValeurAnimee(largeurSolution, { depart: 0, duree: 1100, delai: 350 })
  const barreRisque = useValeurAnimee(100, { depart: 0, duree: 1100, delai: 150 })

  return (
    <section aria-label="Ne rien faire coûte plus cher" className="relative isolate h-full overflow-hidden rounded-3xl bg-slate-900 p-5 text-white shadow-flottant sm:p-7">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-28 -z-10 h-80 w-80 rounded-full bg-orange-500/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-36 -left-20 -z-10 h-80 w-80 rounded-full bg-teal-500/25 blur-3xl" />

      <p className="inline-flex items-center gap-2 rounded-full bg-orange-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-orange-200 ring-1 ring-inset ring-orange-300/30">
        <AlertTriangle size={14} aria-hidden /> Ne rien faire coûte plus cher
      </p>
      <h2 className="mt-3 max-w-2xl font-display text-lg font-semibold leading-snug text-white sm:text-xl">{c.titre}</h2>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-x-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-red-200">Si ça arrive</p>
          <p className="mt-1 whitespace-nowrap font-display text-5xl font-bold leading-none tracking-tight text-red-400">
            {eur(c.montant)}
            <Estimation sombre />
          </p>
        </div>
        <p className="font-display text-xl font-semibold text-white/60 sm:pb-1.5">contre</p>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-200">La solution</p>
          <p className="mt-1 whitespace-nowrap font-display text-5xl font-bold leading-none tracking-tight text-teal-300">
            {c.coutSolution === null ? 'incluse' : eur(c.coutSolution)}
            {c.coutSolution !== null && <Estimation sombre />}
          </p>
        </div>
      </div>

      {/* Deux barres à la même échelle : la différence se voit d'un coup d'œil */}
      <div className="mt-5 space-y-2" role="img" aria-label={`Si ça arrive : ${eur(c.montant)} ; la solution : ${eur(c.coutSolution)}`}>
        <div className="h-2.5 w-full rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-red-500 to-red-400" style={{ width: `${barreRisque}%` }} />
        </div>
        <div className="h-2.5 w-full rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-300" style={{ width: `${barreSolution}%` }} />
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-white/70">
        Si ça arrive : {c.detailMontant}. La solution : {c.libelleSolution.toLowerCase()}.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {c.ratio !== null && c.ratio > 1 && (
          <span className="rounded-full bg-teal-400 px-3 py-1 text-sm font-bold text-slate-900">
            1 € de prévention évite {nombre(c.ratio, 1)} € de dégâts
          </span>
        )}
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/90 ring-1 ring-inset ring-white/15">
          Probabilité sur 15 ans : {pct(c.probabilite)}
        </span>
        {c.couverte ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-inset ring-emerald-300/30">
            <ShieldCheck size={14} aria-hidden /> Couvert par votre plan
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-200 ring-1 ring-inset ring-red-300/30">
            <ShieldAlert size={14} aria-hidden /> Pas couvert par votre plan
          </span>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {!c.couverte && manquantes.length > 0 && (
          <Bouton variante="primaire" taille="sm" icone={<Plus size={14} />} onClick={() => onAjouter(manquantes)}>
            Ajouter au plan : {manquantes.map((id) => SOLUTION[id].court).join(' + ')}
          </Bouton>
        )}
        <Bouton
          variante="secondaire"
          taille="sm"
          className="!bg-white/10 !text-white !ring-white/25 hover:!bg-white/20"
          iconeDroite={<ArrowDown size={14} />}
          onClick={onVoirTout}
        >
          Voir les {nbRisques} risques chiffrés
        </Bouton>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Une carte par conséquence
// ---------------------------------------------------------------------------

export function CarteConsequence({
  c,
  b,
  travaux,
  onAjouter,
  vedette = false,
}: {
  c: ConsequenceCalculee
  b: Immeuble
  travaux: SolutionId[]
  onAjouter: (ids: SolutionId[]) => void
  vedette?: boolean
}) {
  const Icone = ICONES_RISQUE[c.scenario]
  const manquantes = solutionsManquantes(c, b, travaux)
  const pertinentes = c.solutions.filter((id) => estApplicable(id, b))
  const donnees = donneesUtilisees(c, b)
  const probaAnimee = useValeurAnimee(c.probabilite * 100, { depart: 0, duree: 900, delai: 200 })

  return (
    <article
      className={cx(
        'flex h-full flex-col rounded-2xl bg-white p-4 shadow-carte ring-1 sm:p-5',
        vedette ? 'ring-2 ring-red-200' : 'ring-slate-200/80',
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide', TEINTES_RISQUE[c.scenario])}>
          <Icone size={13} aria-hidden /> {libelleRisque(c.scenario)}
        </span>
        {c.couverte ? (
          <Puce ton="vert" icone={<CircleCheck size={12} />}>
            Couverte par le plan
          </Puce>
        ) : (
          <Puce ton="rouge" icone={<ShieldAlert size={12} />}>
            Non couverte
          </Puce>
        )}
      </header>

      <h3 className="mt-3 font-display text-base font-bold leading-snug text-slate-900">{c.titre}</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">{c.description}</p>

      <div className="mt-4">
        <BarreComparative siCaArrive={c.montant} solution={c.coutSolution} ratio={c.ratio !== null && c.ratio > 1 ? c.ratio : null} libelleSolution="La solution" />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">
        <span className="font-semibold text-slate-700">Si ça arrive :</span> {c.detailMontant}.{' '}
        <span className="font-semibold text-slate-700">La solution :</span> {c.libelleSolution}.
      </p>

      {pertinentes.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Solutions concernées">
          {pertinentes.map((id) => {
            const ok = travaux.includes(id)
            return (
              <li
                key={id}
                className={cx(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                  ok ? 'border-teal-200 bg-teal-50 text-teal-800' : 'border-dashed border-slate-300 text-slate-500',
                )}
              >
                {ok ? <CircleCheck size={11} aria-hidden /> : <Plus size={11} aria-hidden />}
                {SOLUTION[id].court}
                {!ok && <span className="sr-only"> (pas dans le plan)</span>}
              </li>
            )
          })}
        </ul>
      )}

      {/* Probabilité et risque pondéré */}
      <div className="mt-4 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-slate-700">Probabilité sur 15 ans</span>
          <span className="font-display text-sm font-bold text-slate-900">{pct(c.probabilite)}</span>
        </div>
        <div
          className="mt-1.5 h-2 w-full rounded-full bg-orange-100"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(c.probabilite * 100)}
          aria-label={`Probabilité sur 15 ans : ${pct(c.probabilite)}`}
        >
          <div className="h-full rounded-full bg-orange-400" style={{ width: `${probaAnimee}%` }} />
        </div>
        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
          <span className="font-semibold text-slate-700">Risque pondéré</span>
          <MontantAnime valeur={c.pondere} className="font-display text-sm font-bold text-slate-900" />
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          = montant si ça arrive × {pct(c.probabilite)} : ce que ce risque « coûte » en moyenne.
        </p>
      </div>

      <div className="mt-auto pt-3">
        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
          <BookOpen size={13} className="mt-0.5 shrink-0 text-slate-400" aria-hidden />
          <span>
            <span className="font-semibold text-slate-600">Source :</span> {c.source}
            {c.id === 'k1' && <InfoBulle texte={DEFINITIONS.rga} className="ml-1" />}
          </span>
        </p>
        {donnees.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] text-slate-600">
            {donnees.map((d, i) => (
              <span key={i} className="inline-flex flex-wrap items-center gap-1.5">
                <span className="font-medium">{d.texte}</span>
                {c.id !== 'k1' && typeof d.texte === 'string' && d.texte.startsWith('DPE') && <InfoBulle texte={DEFINITIONS.dpe} />}
                <BadgeProvenance p={d.p} compact />
              </span>
            ))}
          </div>
        )}
        {!c.couverte && manquantes.length > 0 && (
          <Bouton variante="secondaire" taille="sm" className="mt-3" icone={<Plus size={14} />} onClick={() => onAjouter(manquantes)}>
            Ajouter au plan : {manquantes.map((id) => SOLUTION[id].court).join(' + ')}
          </Bouton>
        )}
      </div>
    </article>
  )
}

// ---------------------------------------------------------------------------
// Le grand total sur 15 ans
// ---------------------------------------------------------------------------

export function BarreTotal({ libelle, precision, valeur, max, couleur }: { libelle: string; precision: string; valeur: number; max: number; couleur: string }) {
  const largeur = useValeurAnimee(max > 0 ? (valeur / max) * 100 : 0, { depart: 0, duree: 1000, delai: 150 })
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-sm font-semibold text-slate-800">
          {libelle} <span className="font-normal text-slate-500">— {precision}</span>
        </span>
        <MontantAnime valeur={valeur} className="font-display text-lg font-bold text-slate-900" />
      </div>
      <div className="mt-1.5 h-4 w-full rounded-r-md bg-slate-100">
        <div className="h-full rounded-r-[4px]" style={{ width: `${Math.max(largeur, valeur > 0 ? 0.6 : 0)}%`, background: couleur }} />
      </div>
    </div>
  )
}

export function TotalQuinzeAns({ tot, net, nbRisques }: { tot: TotalInaction; net: number; nbRisques: number }) {
  const max = Math.max(tot.brut, tot.pondere, net, 1)
  const facteur = net > 0 ? tot.pondere / net : null
  const partCouverte = tot.pondere > 0 ? tot.pondereCouvert / tot.pondere : 0
  return (
    <section aria-label="Le grand total sur 15 ans" className="rounded-3xl bg-white p-5 shadow-carte ring-1 ring-slate-200/80 sm:p-7">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Le grand total sur 15 ans · {nbRisques} risques</p>
      <h3 className="mt-1.5 font-display text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">
        Ne rien faire : jusqu’à <span className="whitespace-nowrap text-red-700">{eur(tot.brut)}</span> de dégâts.
        <br className="hidden sm:block" /> Agir : <span className="whitespace-nowrap text-teal-700">{eur(net)}</span> après aides.
        <Estimation className="ml-2 align-middle" />
      </h3>

      <div
        className="mt-6 space-y-4"
        role="img"
        aria-label={`Risques bruts ${eur(tot.brut)}, risques pondérés ${eur(tot.pondere)}, net des travaux ${eur(net)}`}
      >
        <BarreTotal libelle="Risques bruts" precision="si tout arrive" valeur={tot.brut} max={max} couleur={COULEURS_TOTAL.brut} />
        <BarreTotal libelle="Risques pondérés" precision="selon leur probabilité" valeur={tot.pondere} max={max} couleur={COULEURS_TOTAL.pondere} />
        <BarreTotal libelle="Net des travaux" precision="après aides, à répartir" valeur={net} max={max} couleur={COULEURS_TOTAL.net} />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-teal-50 p-4 ring-1 ring-inset ring-teal-200">
          <p className="font-display text-3xl font-bold text-teal-800">{facteur !== null ? `× ${nombre(facteur, 1)}` : '—'}</p>
          <p className="mt-1 text-sm text-teal-900">
            {facteur !== null
              ? 'Même en tenant compte des probabilités, ne rien faire coûte plus cher qu’agir.'
              : 'Aucun travail collectif retenu : cochez des solutions pour comparer.'}
          </p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
          <p className="font-display text-3xl font-bold text-slate-900">{pct(partCouverte)}</p>
          <p className="mt-1 text-sm text-slate-700">
            des risques pondérés sont couverts par votre plan, soit <MontantAnime valeur={tot.pondereCouvert} className="font-semibold" />.
          </p>
        </div>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        Risque pondéré = montant si ça arrive × probabilité sur 15 ans. Montants estimés à partir de prix de marché et de sources publiques (citées sur chaque carte) :
        à confirmer par des devis et un audit.
      </p>
    </section>
  )
}
