/**
 * Écran « Financement » (cahier § 5.6 et § 7 écran 9) : trois curseurs (part avancée par l'assureur, durée, taux),
 * le reste à payer par lot (minimum, maximum, lot de Maya), la prime stable, le bilan côté assureur
 * et les autres risques repérés.
 */
import { ArrowLeft, ArrowRight, ChevronDown, RotateCcw, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { useMemo } from 'react'
import { BlocAssureur, CarteReste, EffetVote, type RisqueRepere } from '../components/repartition/BlocsFinancement'
import { infoMode, useCalculRepartition } from '../components/repartition/calculs'
import { MontantEstime } from '../components/repartition/Euros'
import { bilanAssureur, HYPOTHESES, risques, simulerVote } from '../engine'
import { eur, pct } from '../format'
import { lien } from '../router'
import { useBatiScore } from '../store'
import { Bouton, Curseur, cx, Encadre, EnTetePage, Estimation, LienBouton } from '../ui'

const PAS_PART = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6]

export default function Financement() {
  const c = useCalculRepartition()
  const setFinancement = useBatiScore((s) => s.setFinancement)
  const affinage = useBatiScore((s) => s.affinage)
  const { b, lots, travaux, financement: f } = c
  const defaut = HYPOTHESES.financementDefaut
  const estDefaut = Math.abs(f.partAvancee - defaut.partAvancee) < 1e-6 && f.dureeAns === defaut.dureeAns && Math.abs(f.taux - defaut.taux) < 1e-6

  const d = useMemo(() => {
    const bilan = bilanAssureur(b, lots, travaux, f)
    const voteAvec = simulerVote(b, lots, travaux, { mode: c.mode, financement: f, avecArgumentaire: true })
    const voteSans = simulerVote(b, lots, travaux, { mode: c.mode, financement: { ...f, partAvancee: 0 }, avecArgumentaire: true })
    // Plus petite avance (par pas de 5 %) avec laquelle le vote passe, pour la durée et le taux choisis.
    const partMinimale =
      PAS_PART.find((p) => simulerVote(b, lots, travaux, { mode: c.mode, financement: { ...f, partAvancee: p }, avecArgumentaire: true }).adopte) ?? null
    const r = risques(b, 2025, undefined, affinage)
    const rApres = risques(b, 2025, travaux, affinage)
    const reperes: RisqueRepere[] = [
      {
        id: 'secheresse',
        libelle: 'Fissures',
        detail: `sol argileux, aléa ${b.argile}${b.fissuresExistantes ? ', fissures déjà visibles' : ''}`,
        avant: r.secheresse,
        apres: rApres.secheresse,
        provenance: b.provenance?.argile,
      },
      {
        id: 'orage',
        libelle: 'Orage et grêle',
        detail: b.toit.libelle.toLowerCase(),
        avant: r.orage,
        apres: rApres.orage,
        provenance: b.provenance?.toit,
      },
    ]
    return { bilan, voteAvec, voteSans, partMinimale, reperes }
  }, [b, lots, travaux, f, c.mode, affinage])

  const tri = [...c.lignes].sort((x, y) => x.montant - y.montant)
  const min = tri[0]
  const max = tri[tri.length - 1]
  const maya = c.maya
  const titreMaya = maya?.lot.porteuse ? 'Le lot de Maya' : 'Votre lot'
  const mode = infoMode(c.mode)

  return (
    <div>
      <EnTetePage
        surTitre="Étape 7 · Financement"
        titre={f.taux > 0 ? 'L’assureur avance, vous remboursez petit à petit' : 'L’assureur avance, vous remboursez sans frais'}
        sousTitre="Personne n’a à sortir toute sa part d’un coup. Réglez l’avance et voyez ce que chacun paie, au départ puis chaque mois."
        actions={
          <LienBouton href={lien('kit-ag')} iconeDroite={<ArrowRight size={16} />}>
            Kit AG
          </LienBouton>
        }
      />

      {c.net <= 0 ? (
        <Encadre ton="info" titre="Rien à financer pour l’instant">
          Le plan ne contient aucun travail collectif. Ajoutez des travaux dans le plan pour simuler le financement.
          <div className="mt-3">
            <LienBouton href={lien('plan')} taille="sm" icone={<ArrowLeft size={15} />}>
              Retour au plan
            </LienBouton>
          </div>
        </Encadre>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
          {/* Réglages */}
          <aside className="space-y-4 lg:sticky lg:top-20">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-5" aria-labelledby="titre-reglages">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 id="titre-reglages" className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
                  <SlidersHorizontal size={18} className="text-teal-600" /> L’avance de l’assureur
                </h2>
                {!estDefaut && (
                  <Bouton variante="fantome" taille="sm" icone={<RotateCcw size={14} />} onClick={() => setFinancement({ ...defaut })}>
                    Défaut
                  </Bouton>
                )}
              </div>
              <div className="space-y-5">
                <Curseur
                  libelle="Part avancée par l’assureur"
                  min={0}
                  max={60}
                  pas={5}
                  valeur={Math.round(f.partAvancee * 100)}
                  onChange={(v) => setFinancement({ partAvancee: v / 100 })}
                  format={(v) => `${v} %`}
                  aide={
                    <>
                      soit <strong className="text-slate-700">{eur(d.bilan.montantAvance)}</strong> avancés sur {eur(c.net)} <Estimation className="leading-[14px]" />
                    </>
                  }
                />
                <Curseur
                  libelle="Durée du remboursement"
                  min={2}
                  max={7}
                  pas={1}
                  valeur={f.dureeAns}
                  onChange={(v) => setFinancement({ dureeAns: v })}
                  format={(v) => `${v} ans`}
                  aide={`${Math.round(f.dureeAns * 12)} mensualités`}
                />
                <Curseur
                  libelle="Taux d’intérêt annuel"
                  min={0}
                  max={3}
                  pas={0.1}
                  valeur={Math.round(f.taux * 1000) / 10}
                  onChange={(v) => setFinancement({ taux: Math.round(v * 10) / 1000 })}
                  format={(v) => `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`}
                  aide={f.taux > 0 ? 'Un petit taux couvre les frais de l’assureur.' : '0 % : vous remboursez exactement l’avance.'}
                />
              </div>
            </section>
            <EffetVote avec={d.voteAvec} sans={d.voteSans} partMinimale={d.partMinimale} />
          </aside>

          {/* Résultats */}
          <div className="min-w-0 space-y-6">
            <section aria-labelledby="titre-reste">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 id="titre-reste" className="font-display text-xl font-bold text-slate-900">
                    Ce que chacun paie
                  </h2>
                  <p className="text-sm text-slate-600">
                    Répartition « {mode.nom} » ·{' '}
                    <a href={lien('repartition')} className="font-semibold text-teal-700 underline-offset-2 hover:underline">
                      changer
                    </a>
                  </p>
                </div>
                <p className="text-sm text-slate-600">
                  Reste à répartir : <MontantEstime valeur={c.net} className="font-semibold text-slate-900" />
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {min && <CarteReste titre="Le montant le plus bas" ligne={min} taux={f.taux} />}
                {maya && <CarteReste titre={titreMaya} ligne={maya} misEnAvant taux={f.taux} />}
                {max && <CarteReste titre="Le montant le plus haut" ligne={max} taux={f.taux} />}
              </div>
            </section>

            <div className="flex gap-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 p-4 ring-1 ring-inset ring-emerald-200 sm:p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                <ShieldCheck size={22} />
              </span>
              <div>
                <p className="font-display text-lg font-bold text-emerald-900">Votre prime d’assurance reste stable</p>
                <p className="mt-0.5 text-sm leading-relaxed text-emerald-900/80">
                  L’avance ne s’ajoute pas à votre cotisation : elle est remboursée par les mensualités. Et un immeuble mieux protégé, ce sont moins de sinistres pour tout le monde.
                </p>
              </div>
            </div>

            <BlocAssureur
              bilan={d.bilan}
              risquesReperes={d.reperes}
              sinistresQuartier={b.sinistresQuartier}
              provenanceSinistres={b.provenance?.sinistresQuartier}
              dureeAns={f.dureeAns}
            />

            <details className="group rounded-2xl border border-slate-200/80 bg-white shadow-carte">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3.5 font-semibold text-slate-800 hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
                Le reste à payer des {lots.length} lots
                <ChevronDown size={18} className="text-slate-400 transition group-open:rotate-180" />
              </summary>
              <div className="overflow-x-auto border-t border-slate-200">
                <table className="w-full text-sm">
                  <caption className="sr-only">Reste à payer par lot : part, à payer au départ et mensualité</caption>
                  <thead>
                    <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <th scope="col" className="py-2 pl-4 pr-2 sm:pl-5">
                        Lot
                      </th>
                      <th scope="col" className="whitespace-nowrap px-2 py-2 text-right">
                        Part <Estimation className="leading-[14px]" />
                      </th>
                      <th scope="col" className="px-2 py-2 text-right">
                        Au départ
                      </th>
                      <th scope="col" className="py-2 pl-2 pr-4 text-right sm:pr-5">
                        Par mois
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.lignes.map((l) => (
                      <tr key={l.lot.id} className={cx('border-t border-slate-100', l.estMaya && 'bg-teal-50/70')}>
                        <td className="py-1.5 pl-4 pr-2 sm:pl-5">
                          <span className="font-display font-bold text-slate-700">{l.lot.numero}</span>
                          <span className="ml-2 hidden text-slate-600 sm:inline">{l.lot.nom}</span>
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums text-slate-800">{eur(l.montant)}</td>
                        <td className="px-2 py-1.5 text-right font-semibold tabular-nums text-slate-900">{eur(l.fin.comptant)}</td>
                        <td className="whitespace-nowrap py-1.5 pl-2 pr-4 text-right tabular-nums text-teal-800 sm:pr-5">
                          {l.fin.mensualite > 0 ? eur(l.fin.mensualite) : <span className="text-slate-400">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </div>
      )}

      <div className="mt-10 border-t border-slate-200 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <LienBouton href={lien('repartition')} variante="secondaire" icone={<ArrowLeft size={16} />}>
            Répartition
          </LienBouton>
          <LienBouton href={lien('kit-ag')} taille="lg" iconeDroite={<ArrowRight size={18} />}>
            Préparer le kit AG
          </LienBouton>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Mensualité calculée avec la formule d’emprunt classique (à 0 % : l’avance divisée par le nombre de mois). Avance de {pct(f.partAvancee)} sur {f.dureeAns} ans à{' '}
          {pct(f.taux, 1)}.
        </p>
      </div>
    </div>
  )
}
