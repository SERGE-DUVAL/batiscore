/**
 * Les solutions du plan, en 3 colonnes à cocher (cahier § 4.3 et § 7 point 5) :
 * gestes gratuits · petits travaux chez soi · travaux collectifs votés en AG.
 * Chaque carte montre le coût (estimation, fourchette de marché), les gains en canicule et en chauffage,
 * l'éligibilité à MaPrimeRénov' et les risques évités. Une solution sans objet pour l'immeuble est grisée, avec la raison.
 */
import { Ban, BadgeCheck, Building2, Check, Flame, Hand, ShieldCheck, ThermometerSun, Wrench, type LucideIcon } from 'lucide-react'
import { useId, type MouseEvent } from 'react'
import { SOLUTIONS } from '../../data'
import { coutSolution, estApplicable } from '../../engine'
import { ecartDegres, eur, pct } from '../../format'
import type { Budget, CategorieSolution, ConsequenceCalculee, Immeuble, Solution, SolutionId } from '../../types'
import { BadgeProvenance, cx, DEFINITIONS, Estimation, InfoBulle } from '../../ui'
import { MontantAnime, Puce, raisonNonPertinente } from './communs'

interface DefinitionColonne {
  categorie: CategorieSolution
  titre: string
  sousTitre: string
  icone: LucideIcon
  teinte: string
}

const COLONNES: DefinitionColonne[] = [
  { categorie: 'geste', titre: 'Gestes gratuits', sousTitre: 'Tout de suite, sans dépenser un euro.', icone: Hand, teinte: 'bg-emerald-100 text-emerald-700' },
  { categorie: 'individuel', titre: 'Petits travaux chez soi', sousTitre: 'Chaque occupant décide, sans vote.', icone: Wrench, teinte: 'bg-orange-100 text-orange-700' },
  { categorie: 'collectif', titre: 'Travaux collectifs', sousTitre: 'Les parties communes, votées en AG.', icone: Building2, teinte: 'bg-teal-100 text-teal-700' },
]

const MOINS = '−'

/** Ton de la puce « précision » d'une solution (gel → froid, degrés → chaud). */
function tonPrecision(texte: string): 'froid' | 'chaud' | 'neutre' {
  if (/gel/i.test(texte)) return 'froid'
  if (/°C/.test(texte)) return 'chaud'
  return 'neutre'
}

function CarteSolution({
  s,
  b,
  coche,
  protege,
  onBasculer,
}: {
  s: Solution
  b: Immeuble
  coche: boolean
  /** Risques chiffrés que cette solution permet d'éviter (libellés courts). */
  protege: string[]
  onBasculer: (id: SolutionId) => void
}) {
  const id = useId()
  const applicable = estApplicable(s.id, b)
  // Une solution sans objet reste décochable si elle a été cochée (ancien plan), mais ne peut pas être ajoutée.
  const verrouille = !applicable && !coche
  const cout = coutSolution(s.id, b)
  const surfaceToit = s.id === 'c1' || s.id === 'c2'

  const clic = (e: MouseEvent<HTMLDivElement>) => {
    if (verrouille) return
    if ((e.target as HTMLElement).closest('button, a, input, label')) return
    onBasculer(s.id)
  }

  return (
    <div
      onClick={clic}
      className={cx(
        'group relative rounded-2xl p-3.5 transition duration-200',
        verrouille
          ? 'cursor-not-allowed border border-dashed border-slate-300 bg-slate-50'
          : coche
            ? 'cursor-pointer bg-white shadow-sm ring-2 ring-teal-500'
            : 'cursor-pointer bg-white/80 ring-1 ring-slate-200 hover:bg-white hover:ring-slate-300',
      )}
    >
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          className="peer sr-only"
          checked={coche}
          disabled={verrouille}
          onChange={() => onBasculer(s.id)}
          aria-describedby={`${id}-detail`}
        />
        <span
          aria-hidden
          className={cx(
            'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-teal-500 peer-focus-visible:ring-offset-2',
            coche ? 'border-teal-600 bg-teal-600 text-white' : verrouille ? 'border-slate-300 bg-slate-100' : 'border-slate-300 bg-white group-hover:border-teal-500',
          )}
        >
          {coche && <Check size={14} strokeWidth={3} />}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <label htmlFor={id} className={cx('text-sm font-semibold leading-snug', verrouille ? 'cursor-not-allowed text-slate-500' : 'cursor-pointer text-slate-900')}>
              {s.nom}
            </label>
            <span className="mt-px shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500 ring-1 ring-inset ring-slate-200">
              Phase {s.phase}
            </span>
          </div>

          <div id={`${id}-detail`}>
            <p className={cx('mt-1 text-xs leading-relaxed', verrouille ? 'text-slate-400' : 'text-slate-600')}>{s.description}</p>

            {/* Coût */}
            <div className="mt-2">
              {s.categorie === 'geste' ? (
                <span className="text-sm font-bold text-emerald-700">Gratuit</span>
              ) : (
                <>
                  <span className={cx('font-display text-base font-bold tabular-nums', verrouille ? 'text-slate-400' : 'text-slate-900')}>{eur(cout.cout)}</span>
                  {cout.parLogement && <span className="text-xs font-medium text-slate-500"> par logement</span>}
                  <Estimation />
                  {!cout.parLogement && (
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] leading-4 text-slate-500">
                      <span>{cout.detail}</span>
                      {s.fourchette && <span>· {s.fourchette}</span>}
                      {surfaceToit && <BadgeProvenance p={b.provenance?.toit} compact />}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Gains et aides */}
            <div className="mt-2 flex flex-wrap gap-1">
              {s.gainCanicule > 0 && (
                <Puce
                  ton="chaud"
                  icone={<ThermometerSun size={12} />}
                  title={s.solaire ? 'Gain maximal côté sud, réduit côté nord.' : s.aeration ? 'Gain maximal dans les logements traversants.' : undefined}
                >
                  {ecartDegres(-s.gainCanicule)} en canicule
                </Puce>
              )}
              {s.gainCaniculeDernierEtage !== undefined && s.gainCaniculeDernierEtage > 0 && (
                <Puce ton="chaud" icone={<ThermometerSun size={12} />}>
                  {ecartDegres(-s.gainCaniculeDernierEtage)} au dernier étage
                </Puce>
              )}
              {s.precision && <Puce ton={tonPrecision(s.precision)}>{s.precision}</Puce>}
              {s.gainChauffage > 0 && (
                <Puce ton="froid" icone={<Flame size={12} />}>
                  chauffage {MOINS}
                  {pct(s.gainChauffage)}
                </Puce>
              )}
              {s.categorie !== 'geste' &&
                (s.aideMPR ? (
                  <Puce ton="vert" icone={<BadgeCheck size={12} />} title="Éligible à MaPrimeRénov’ Copropriété (sous conditions)">
                    MaPrimeRénov’
                  </Puce>
                ) : (
                  <span className="px-1 text-[11px] font-medium leading-5 text-slate-500">Sans MaPrimeRénov’</span>
                ))}
            </div>

            {protege.length > 0 && (
              <p className={cx('mt-2 flex items-start gap-1.5 text-[11px] leading-4', verrouille ? 'text-slate-400' : 'text-slate-600')}>
                <ShieldCheck size={13} className={cx('mt-px shrink-0', verrouille ? 'text-slate-400' : 'text-teal-600')} aria-hidden />
                <span>
                  Évite : <span className="font-semibold">{protege.join(' · ')}</span>
                </span>
              </p>
            )}

            {!applicable && (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-slate-200/60 px-2 py-1.5 text-[11px] font-medium leading-4 text-slate-600">
                <Ban size={13} className="mt-px shrink-0" aria-hidden />
                <span>
                  Non pertinent ici : {raisonNonPertinente(s.id, b)}
                  {coche && ' Vous pouvez la décocher.'}
                </span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export function ColonnesSolutions({
  b,
  travaux,
  cons,
  bud,
  onBasculer,
}: {
  b: Immeuble
  travaux: SolutionId[]
  cons: ConsequenceCalculee[]
  bud: Budget
  onBasculer: (id: SolutionId) => void
}) {
  const retenu = new Set(travaux)
  // Risques évités par chaque solution (d'après les conséquences du moteur, pour cet immeuble).
  const protegePar = (id: SolutionId) => cons.filter((c) => c.applicable && c.solutions.includes(id)).map((c) => c.court)

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)]">
      {COLONNES.map((col) => {
        const liste = SOLUTIONS.filter((s) => s.categorie === col.categorie)
        const nbRetenues = liste.filter((s) => retenu.has(s.id)).length
        const nbPertinentes = liste.filter((s) => estApplicable(s.id, b)).length
        const Icone = col.icone
        const collectif = col.categorie === 'collectif'
        return (
          <section
            key={col.categorie}
            aria-label={col.titre}
            className={cx('flex flex-col rounded-3xl bg-slate-100/80 p-2.5 ring-1 ring-inset ring-slate-200/80 sm:p-3', collectif && 'md:col-span-2 xl:col-span-1')}
          >
            <header className="mb-2.5 px-1.5 pt-1">
              <div className="flex items-start gap-3">
                <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', col.teinte)} aria-hidden>
                  <Icone size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="flex items-center gap-1 font-display text-base font-bold leading-tight text-slate-900">
                    {col.titre}
                    {collectif && <InfoBulle texte={DEFINITIONS.ag} />}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">{col.sousTitre}</p>
                </div>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-xl bg-white/80 px-3 py-1.5 ring-1 ring-inset ring-slate-200">
                <span className="whitespace-nowrap text-xs font-semibold text-slate-600">
                  {nbRetenues}/{nbPertinentes} retenu{nbRetenues > 1 ? 's' : ''}
                </span>
                <span className="ml-auto whitespace-nowrap text-right text-xs text-slate-500">
                  {col.categorie === 'collectif' && <MontantAnime valeur={bud.collectif} className="font-display text-sm font-bold text-slate-900" />}
                  {col.categorie === 'individuel' && (
                    <>
                      <MontantAnime valeur={bud.individuelParLogement} className="font-display text-sm font-bold text-slate-900" /> / logement
                    </>
                  )}
                  {col.categorie === 'geste' && <span className="font-display text-sm font-bold text-emerald-700">0 €, gratuit</span>}
                </span>
              </div>
            </header>
            <div className={cx('grid gap-2.5', collectif && 'md:grid-cols-2')}>
              {liste.map((s) => (
                <CarteSolution key={s.id} s={s} b={b} coche={retenu.has(s.id)} protege={protegePar(s.id)} onBasculer={onBasculer} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** Raccourci pour les autres blocs : nom court d'une solution. */
export function nomsCourts(ids: SolutionId[]): string {
  return ids.map((id) => SOLUTIONS.find((s) => s.id === id)?.court ?? id).join(' + ')
}
