/**
 * Écran « Répartition » (cahier § 5.4, § 5.5 et § 7 écran 8) : les 3 modes côte à côte, la jauge des voix
 * en AG avec l'interrupteur « avec / sans argumentaire », et le détail par lot.
 */
import { ArrowLeft, ArrowRight, Equal, Gavel, Minus, SlidersHorizontal } from 'lucide-react'
import type { ReactNode } from 'react'
import { CarteMode } from '../components/repartition/CarteMode'
import { CarteVote } from '../components/repartition/CarteVote'
import { infoMode, MODES, useCalculRepartition } from '../components/repartition/calculs'
import { LegendeFacade } from '../components/repartition/MiniFacade'
import { MontantEstime } from '../components/repartition/Euros'
import { TableauLots } from '../components/repartition/TableauLots'
import { eur, pct } from '../format'
import { lien } from '../router'
import { useBatiScore } from '../store'
import { BadgeProvenance, cx, DEFINITIONS, Encadre, EnTetePage, InfoBulle, LienBouton, Section } from '../ui'

function Terme({ libelle, valeur, detail, ton = 'neutre' }: { libelle: ReactNode; valeur: number; detail?: ReactNode; ton?: 'neutre' | 'aide' | 'net' }) {
  return (
    <div
      className={cx(
        'min-w-0 flex-1 rounded-2xl px-4 py-3',
        ton === 'net' ? 'bg-teal-600 text-white shadow-sm' : ton === 'aide' ? 'bg-emerald-50 ring-1 ring-inset ring-emerald-200' : 'bg-slate-50 ring-1 ring-inset ring-slate-200',
      )}
    >
      <p className={cx('flex items-center gap-1 text-xs font-semibold', ton === 'net' ? 'text-teal-50' : 'text-slate-500')}>{libelle}</p>
      <MontantEstime
        valeur={valeur}
        sombre={ton === 'net'}
        className={cx('font-display text-xl font-bold sm:text-2xl', ton === 'net' ? 'text-white' : ton === 'aide' ? 'text-emerald-700' : 'text-slate-900')}
      />
      {detail && <p className={cx('mt-0.5 text-xs', ton === 'net' ? 'text-teal-50' : 'text-slate-500')}>{detail}</p>}
    </div>
  )
}

function Operateur({ children }: { children: ReactNode }) {
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center self-center rounded-full bg-white text-slate-500 ring-1 ring-slate-200" aria-hidden>
      {children}
    </span>
  )
}

export default function Repartition() {
  const c = useCalculRepartition()
  const setMode = useBatiScore((s) => s.setModeRepartition)
  const { b, lots } = c
  const mode = infoMode(c.mode)
  const nomMaya = c.maya ? (c.maya.lot.porteuse ? `Maya (${c.maya.lot.numero})` : `Votre lot (${c.maya.lot.numero})`) : 'Votre lot'
  const f = c.financement

  return (
    <div>
      <EnTetePage
        surTitre="Étape 6 · Répartition des coûts"
        titre="Qui paie quoi ? Une répartition juste"
        sousTitre={
          <>
            Après les aides, il reste <strong className="text-slate-900">{eur(c.net)}</strong> à partager entre les {lots.length} lots. Comparez trois façons de le faire, et voyez qui votera pour en AG.
          </>
        }
        actions={
          <LienBouton href={lien('financement')} iconeDroite={<ArrowRight size={16} />}>
            Financement
          </LienBouton>
        }
      />

      <Encadre ton="attention" icone={<Gavel size={18} />}>
        <span className="font-semibold">Toute répartition différente des tantièmes doit être votée en AG. Proposition indicative.</span>
        <InfoBulle texte={DEFINITIONS.tantiemes} className="ml-1" />
      </Encadre>

      {c.net <= 0 ? (
        <Encadre ton="info" className="mt-6" titre="Rien à répartir pour l’instant">
          Le plan ne contient aucun travail collectif à voter en AG. Ajoutez des travaux dans le plan pour voir la répartition.
          <div className="mt-3">
            <LienBouton href={lien('plan')} taille="sm" icone={<ArrowLeft size={15} />}>
              Retour au plan
            </LienBouton>
          </div>
        </Encadre>
      ) : (
        <>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <Terme libelle="Travaux collectifs" valeur={c.budget.collectif} detail="votés en AG, avant aides" />
            <Operateur>
              <Minus size={16} />
            </Operateur>
            <Terme
              ton="aide"
              libelle={
                <>
                  Aides estimées <InfoBulle texte={DEFINITIONS.maprimerenov} />
                </>
              }
              valeur={c.aides.total}
              detail="MaPrimeRénov’, CEE, aides locales"
            />
            <Operateur>
              <Equal size={16} />
            </Operateur>
            <Terme ton="net" libelle="Reste à répartir" valeur={c.net} detail={`entre ${lots.length} lots`} />
          </div>

          <Section titre="Trois façons de partager" sousTitre="Touchez une carte pour choisir le mode que vous proposerez en AG. La somme des parts est toujours la même.">
            <div role="radiogroup" aria-label="Mode de répartition" className="grid gap-4 md:grid-cols-3">
              {MODES.map((m) => (
                <CarteMode
                  key={m.id}
                  info={m}
                  resume={c.modes[m.id]}
                  actif={c.mode === m.id}
                  onChoisir={() => setMode(m.id)}
                  lots={lots}
                  niveaux={b.niveaux}
                  idMaya={c.idMaya}
                  nomMaya={nomMaya}
                  avecArgumentaire={c.avecArgumentaire}
                />
              ))}
            </div>
            <LegendeFacade className="mt-3" libelleMaya={c.maya?.lot.porteuse ? 'le lot de Maya' : 'votre lot'} />
          </Section>

          <Section titre="Le vote en AG" sousTitre={`Simulation avec le mode « ${mode.nom} » et le financement choisi.`}>
            <CarteVote c={c} />
          </Section>

          <Section
            titre="Le détail par lot"
            sousTitre={
              <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  Mode « {mode.nom} » ·{' '}
                  {f.partAvancee > 0 ? `l’assureur avance ${pct(f.partAvancee)} sur ${f.dureeAns} ans à ${pct(f.taux, 1)}.` : 'sans avance de l’assureur.'}
                </span>
                <a href={lien('financement')} className="inline-flex items-center gap-1 font-semibold text-teal-700 underline-offset-2 hover:underline">
                  <SlidersHorizontal size={14} /> Modifier le financement
                </a>
              </span>
            }
          >
            <TableauLots c={c} />
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              Valeur des logements calculée avec un prix de {eur(b.prixM2)}/m²
              <BadgeProvenance p={b.provenance?.prixM2} />
            </p>
          </Section>
        </>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
        <LienBouton href={lien('locataires')} variante="secondaire" icone={<ArrowLeft size={16} />}>
          Locataires
        </LienBouton>
        <LienBouton href={lien('financement')} taille="lg" iconeDroite={<ArrowRight size={18} />}>
          Voir le financement
        </LienBouton>
      </div>
    </div>
  )
}
