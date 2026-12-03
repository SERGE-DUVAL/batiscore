/**
 * Écran « Kit AG » (cahier § 7 écran 10, critère n° 6) : un document de 4 pages A4, élégant à l'écran et propre
 * à l'impression (@media print) : diagnostic, capture du jumeau 3D, plan phasé, budget et aides, « ne rien faire /
 * agir », répartition retenue, financement, projet de résolution, annexe « Suivi des fissures » et sources.
 * Boutons « Imprimer / PDF » (window.print) et « Envoyer au syndic » (mailto:).
 */
import { ArrowLeft, ArrowRight, BrickWall, CloudLightning, Flame, Mail, Printer, ShieldCheck, Snowflake } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { AnnexeFissures, Sources } from '../components/kit/Annexes'
import { lienCourriel } from '../components/kit/courriel'
import { Bloc, Feuille, Td, TitreSection, Th, Tuile } from '../components/kit/elements'
import { FigureJumeau } from '../components/kit/FigureJumeau'
import { cite, minuscule, Resolution, ResolutionCle } from '../components/kit/Resolution'
import { infoMode, useCalculRepartition } from '../components/repartition/calculs'
import { adresseComplete, PHASES, SOLUTION } from '../data'
import {
  bilanAssureur,
  consequences,
  coutSolution,
  estApplicable,
  HYPOTHESES,
  lettreImmeuble,
  phraseAvenir,
  risques,
  scoreGlobal,
  totalInaction,
} from '../engine'
import { aujourdhuiIso, dateFr, eur, nombre, pct } from '../format'
import { useImmeuble } from '../hooks'
import { lien } from '../router'
import { useBatiScore } from '../store'
import type { Risques } from '../types'
import { BadgeProvenance, Bouton, couleurRisque, cx, EchelleLettres, Estimation, LienBouton, PastilleLettre } from '../ui'

/** Style d'impression propre au kit : seul le document est imprimé, une feuille par page A4. */
const STYLE_IMPRESSION = `
@media print {
  #root > div { display: block !important; min-height: 0 !important; }
  #root > div > :not(main) { display: none !important; }
  #root main { padding: 0 !important; margin: 0 !important; max-width: none !important; animation: none !important; }
  .kit-document { display: block !important; max-width: none !important; }
  .kit-feuille {
    width: auto !important; max-width: none !important; min-height: 0 !important;
    margin: 0 !important; padding: 0 !important; border-radius: 0 !important; box-shadow: none !important;
    break-after: page; page-break-after: always;
    zoom: var(--kit-zoom, 1);
  }
  .kit-feuille:last-child { break-after: auto; page-break-after: auto; }
  .kit-bloc, .kit-document tr { break-inside: avoid; page-break-inside: avoid; }
}
`

const RISQUES_KIT: Array<{ cle: keyof Risques; libelle: string; icone: ReactNode }> = [
  { cle: 'chaleur', libelle: 'Canicule', icone: <Flame size={13} className="text-orange-600" /> },
  { cle: 'froid', libelle: 'Grand froid', icone: <Snowflake size={13} className="text-glacier-600" /> },
  { cle: 'secheresse', libelle: 'Fissures', icone: <BrickWall size={13} className="text-amber-700" /> },
  { cle: 'orage', libelle: 'Orage, grêle', icone: <CloudLightning size={13} className="text-indigo-600" /> },
]

function E() {
  return <Estimation className="leading-[13px]" />
}

export default function KitAG() {
  const c = useCalculRepartition()
  const { confiance } = useImmeuble()
  const affinage = useBatiScore((s) => s.affinage)
  const mesures = useBatiScore((s) => s.mesuresFissures)
  const donnees = useBatiScore((s) => s.donnees)
  const { b, lots, travaux } = c
  const mode = infoMode(c.mode)
  const f = c.financement
  const mesuresValides = Array.isArray(mesures) ? mesures : []
  const avecAnnexe = mesuresValides.length > 0
  const total = 4

  const d = useMemo(() => {
    const score = scoreGlobal(b, 2025)
    const scoreApres = scoreGlobal(b, 2025, travaux)
    const cons = consequences(b, lots, travaux).filter((k) => k.applicable)
    const inaction = totalInaction(cons)
    return {
      score,
      scoreApres,
      lettre: lettreImmeuble(b, 2025),
      lettreApres: lettreImmeuble(b, 2025, travaux),
      lettre2050: lettreImmeuble(b, 2050),
      phrase: phraseAvenir(b),
      phraseApres: phraseAvenir(b, travaux),
      risquesAvant: risques(b, 2025, undefined, affinage),
      risquesApres: risques(b, 2025, travaux, affinage),
      cons,
      inaction,
      bilan: bilanAssureur(b, lots, travaux, f),
      optionVmc: estApplicable('c7', b) && !travaux.includes('c7') ? coutSolution('c7', b).cout : null,
    }
  }, [b, lots, travaux, affinage, f])

  const date = dateFr(aujourdhuiIso())
  const pied = `BatiScore · Kit AG · ${adresseComplete(b)} · ${date}`
  const porteur = c.maya ? (c.maya.lot.porteuse ? `${c.maya.lot.nom} (lot ${c.maya.lot.numero})` : `le copropriétaire du lot ${c.maya.lot.numero}`) : 'un copropriétaire'
  const mailto = lienCourriel({ c, lettreAvant: d.lettre, lettreApres: d.lettreApres, phraseAvenir: d.phrase, risquesPonderes: d.inaction.pondere })
  const prov = b.provenance ?? {}
  const sommeComptant = c.lignes.reduce((s, l) => s + l.fin.comptant, 0)
  const sommeMensualites = c.lignes.reduce((s, l) => s + l.fin.mensualite, 0)
  const avance = c.lignes.reduce((s, l) => s + l.fin.avance, 0)
  const avecAvance = avance > 0

  return (
    <div>
      <style>{STYLE_IMPRESSION}</style>

      {/* Barre d'outils (écran seulement) */}
      <div className="no-print mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-teal-700">Étape 8 · Kit AG</p>
          <h1 className="font-display text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">Le dossier pour l’assemblée générale</h1>
          <p className="mt-1.5 max-w-2xl text-[15px] text-slate-600">
            {total} pages A4, prêtes à imprimer ou à envoyer au syndic : diagnostic, jumeau 3D, plan, budget, répartition, financement et projet de résolution.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Bouton taille="lg" icone={<Printer size={18} />} onClick={() => window.print()}>
            Imprimer / PDF
          </Bouton>
          <a
            href={mailto}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 text-base font-semibold text-slate-800 ring-1 ring-inset ring-slate-300 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
          >
            <Mail size={18} /> Envoyer au syndic
          </a>
        </div>
      </div>

      <div className="kit-document mx-auto flex max-w-[210mm] flex-col gap-6">
        {/* ------------------------------------------------------------ Page 1 */}
        <Feuille numero={1} total={total} pied={pied}>
          <header className="kit-bloc">
            <div className="flex items-start justify-between gap-3 rounded-lg bg-gradient-to-r from-teal-700 to-teal-600 px-3.5 py-3 text-white">
              <div className="flex items-center gap-2.5">
                <span className="rounded-lg bg-white px-1.5 py-1">
                  <span className="grid h-7 w-7 place-items-center rounded-[30%] font-display text-base font-bold text-white" style={{ background: 'linear-gradient(135deg, #038141 0%, #85BB2F 30%, #FECB02 55%, #EE8100 78%, #E63E11 100%)', textShadow: '0 1px 2px rgba(0,0,0,.45)' }}>
                    B
                  </span>
                </span>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-100">Kit pour l’assemblée générale</p>
                  <p className="font-display text-[15px] font-bold leading-tight">BatiScore</p>
                </div>
              </div>
              <div className="text-right text-[10.5px] leading-tight text-teal-50">
                <p className="whitespace-nowrap">Document du {date}</p>
                <p>Indice de confiance&nbsp;: {confiance}&nbsp;%</p>
              </div>
            </div>
            <h1 className="mt-3 font-display text-[22px] font-bold leading-tight text-slate-900">Adapter notre immeuble aux étés et aux hivers qui viennent</h1>
            <p className="mt-1 text-[12.5px] font-semibold text-slate-700">
              {adresseComplete(b)} · {b.nbLogements} logements · construit en {b.annee} · RDC + {b.niveaux} étages
            </p>
            <p className="mt-0.5 text-[11.5px] text-slate-500">
              Dossier préparé par {porteur} avec BatiScore. Tous les montants sont des estimations à confirmer par devis.
            </p>
          </header>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Tuile libelle="Note climat">
              <span className="flex items-center gap-1.5">
                <PastilleLettre lettre={d.lettre} taille={26} />
                <ArrowRight size={14} className="text-slate-400" />
                <PastilleLettre lettre={d.lettreApres} taille={26} />
              </span>
            </Tuile>
            <Tuile libelle="Travaux collectifs" detail="avant aides">
              <span className="font-display text-[15px] font-bold tabular-nums text-slate-900">{eur(c.budget.collectif)}</span>
              <E />
            </Tuile>
            <Tuile libelle="Aides estimées" ton="vert" detail="MaPrimeRénov’, CEE, locales">
              <span className="font-display text-[15px] font-bold tabular-nums text-emerald-700">{eur(c.aides.total)}</span>
              <E />
            </Tuile>
            <Tuile libelle="Reste à répartir" ton="teal" detail={`entre ${lots.length} lots`}>
              <span className="font-display text-[15px] font-bold tabular-nums">{eur(c.net)}</span>
              <Estimation sombre className="leading-[13px]" />
            </Tuile>
            <Tuile libelle="Ne rien faire" ton="rouge" detail="risques pondérés, 15 ans">
              <span className="font-display text-[15px] font-bold tabular-nums text-red-700">{eur(d.inaction.pondere)}</span>
              <E />
            </Tuile>
          </div>

          <Bloc className="mt-5">
            <TitreSection numero={1} aside="Score de 0 (très bon) à 100 (très mauvais)">
              Diagnostic climat
            </TitreSection>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div>
                <EchelleLettres lettre={d.lettre} compacte />
                <p className="mt-2.5 text-[12.5px]">
                  Score <strong className="font-display text-[14px]">{nombre(d.score)}/100</strong> en 2025.
                </p>
                <p className="mt-1 rounded-md bg-orange-50 px-2 py-1.5 text-[12.5px] font-semibold text-orange-900 ring-1 ring-inset ring-orange-200">{d.phrase}</p>
                <p className="mt-1.5 text-[12px] text-slate-700">
                  Avec le plan de travaux : <strong>note {d.lettreApres}</strong> ({nombre(d.scoreApres)}/100).
                </p>
              </div>
              <div>
                <div className="mb-1 flex justify-end gap-3 text-[9.5px] font-semibold uppercase tracking-wide text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-3 rounded-full bg-slate-500" /> aujourd’hui
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-3 rounded-full bg-teal-500" /> avec le plan
                  </span>
                </div>
                <ul className="space-y-1.5" aria-label="Les 4 risques, aujourd’hui et avec le plan">
                  {RISQUES_KIT.map((r) => {
                    const avant = d.risquesAvant[r.cle]
                    const apres = d.risquesApres[r.cle]
                    return (
                      <li key={r.cle} className="grid grid-cols-[96px_1fr_52px] items-center gap-2">
                        <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-800">
                          {r.icone}
                          {r.libelle}
                        </span>
                        <span className="space-y-[3px]" role="img" aria-label={`${r.libelle} : ${Math.round(avant)} sur 100 aujourd’hui, ${Math.round(apres)} avec le plan`}>
                          <span className="block h-2 overflow-hidden rounded-full bg-slate-100">
                            <span className="block h-full rounded-full" style={{ width: `${avant}%`, background: couleurRisque(avant) }} />
                          </span>
                          <span className="block h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <span className="block h-full rounded-full bg-teal-500" style={{ width: `${apres}%` }} />
                          </span>
                        </span>
                        <span className="text-right text-[11px] tabular-nums">
                          <strong style={{ color: couleurRisque(avant) }}>{Math.round(avant)}</strong>
                          <span className="text-slate-400"> → </span>
                          <strong className="text-teal-700">{Math.round(apres)}</strong>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] text-slate-700">
              <span className="inline-flex items-center gap-1">
                Jours &gt; 35 °C : <strong>{nombre(b.jours35[2025], 1)}</strong> → <strong>{nombre(b.jours35[2050], 1)}</strong> en 2050
                <BadgeProvenance p={prov.jours35} compact />
              </span>
              <span className="inline-flex items-center gap-1">
                Nuits &gt; 20 °C : <strong>{nombre(b.nuits20[2025], 1)}</strong> → <strong>{nombre(b.nuits20[2050], 1)}</strong>
                <BadgeProvenance p={prov.nuits20} compact />
              </span>
              <span className="inline-flex items-center gap-1">
                Sol argileux : <strong>aléa {b.argile}</strong>
                <BadgeProvenance p={prov.argile} compact />
              </span>
              <span className="inline-flex items-center gap-1">
                DPE : <strong>{b.dpe}</strong>
                <BadgeProvenance p={prov.dpe} compact />
              </span>
            </div>
          </Bloc>

          <Bloc className="mt-5">
            <TitreSection numero={2} aside="La 3D montre où l’immeuble va céder">
              Le jumeau 3D de l’immeuble
            </TitreSection>
            <FigureJumeau b={b} lots={lots} travaux={travaux} affinage={affinage} mesures={mesuresValides} batimentReel={donnees?.batiment ?? null} />
          </Bloc>
        </Feuille>

        {/* ------------------------------------------------------------ Page 2 */}
        <Feuille numero={2} total={total} pied={pied}>
          <Bloc>
            <TitreSection numero={3} aside="Estimations à confirmer par devis">
              Le plan de travaux, en 3 phases
            </TitreSection>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {([1, 2, 3] as const).map((p) => {
                const lignes = c.budget.lignes.filter((l) => l.phase === p)
                const collectif = lignes.filter((l) => l.categorie === 'collectif').reduce((s, l) => s + l.cout, 0)
                const chezSoi = lignes.filter((l) => l.categorie === 'individuel').reduce((s, l) => s + l.cout, 0)
                return (
                  <div key={p} className="kit-bloc flex flex-col rounded-lg bg-slate-50 p-2.5 ring-1 ring-inset ring-slate-200">
                    <p className="font-display text-[12.5px] font-bold text-teal-800">{PHASES[p].titre}</p>
                    <p className="text-[10px] leading-tight text-slate-500">{PHASES[p].sousTitre}</p>
                    <ul className="mt-1.5 flex-1 space-y-[3px] text-[11px] leading-tight">
                      {lignes.map((l) => (
                        <li key={l.id} className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 text-slate-700">{SOLUTION[l.id].court}</span>
                          <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-slate-900">
                            {l.cout === 0 ? <span className="font-normal text-emerald-700">gratuit</span> : l.categorie === 'collectif' ? eur(l.cout) : `${eur(l.cout)}/lgt`}
                          </span>
                        </li>
                      ))}
                      {lignes.length === 0 && (
                        <li className="text-slate-500">
                          Rien de prévu pour l’instant.
                          {p === 3 && d.optionVmc !== null && (
                            <span className="mt-0.5 block">
                              Option : {SOLUTION.c7.court}, {eur(d.optionVmc)} <E />
                            </span>
                          )}
                        </li>
                      )}
                    </ul>
                    {(collectif > 0 || chezSoi > 0) && (
                      <p className="mt-1.5 border-t border-slate-200 pt-1 text-[10.5px] text-slate-600">
                        {collectif > 0 && (
                          <span className="block">
                            Collectif : <strong className="text-slate-900">{eur(collectif)}</strong>
                            <E />
                          </span>
                        )}
                        {chezSoi > 0 && (
                          <span className="block">
                            Chez soi : <strong className="text-slate-900">{eur(chezSoi)}</strong> par logement
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </Bloc>

          <Bloc className="mt-5">
            <TitreSection numero={4}>Budget et aides</TitreSection>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <table className="w-full border-collapse text-[11.5px]">
                <caption className="sr-only">Budget des travaux collectifs et aides estimées</caption>
                <tbody>
                  <tr className="border-b border-slate-200">
                    <Td className="font-semibold">Travaux collectifs (votés en AG)</Td>
                    <Td droite className="font-semibold">
                      {eur(c.budget.collectif)}
                    </Td>
                  </tr>
                  <tr className="border-b border-slate-100 text-slate-600">
                    <Td>MaPrimeRénov’ Copropriété ({pct(HYPOTHESES.tauxMaPrimeRenov)} de {eur(c.aides.eligible)} éligibles)</Td>
                    <Td droite>− {eur(c.aides.maPrimeRenov)}</Td>
                  </tr>
                  {c.aides.primesModestes > 0 && (
                    <tr className="border-b border-slate-100 text-slate-600">
                      <Td>
                        Primes foyers modestes ({c.aides.nbFoyersModestes} × {eur(HYPOTHESES.primeFoyerModeste)})
                      </Td>
                      <Td droite>− {eur(c.aides.primesModestes)}</Td>
                    </tr>
                  )}
                  <tr className="border-b border-slate-100 text-slate-600">
                    <Td>Certificats d’économies d’énergie ({pct(HYPOTHESES.tauxCEE)})</Td>
                    <Td droite>− {eur(c.aides.cee)}</Td>
                  </tr>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <Td>Aides locales ({pct(HYPOTHESES.tauxAidesLocales)})</Td>
                    <Td droite>− {eur(c.aides.locales)}</Td>
                  </tr>
                  <tr className="border-b border-slate-200 text-emerald-800">
                    <Td className="font-semibold">Total des aides</Td>
                    <Td droite className="font-semibold">
                      − {eur(c.aides.total)}
                    </Td>
                  </tr>
                  <tr className="bg-teal-50">
                    <Td className="font-bold text-teal-900">Reste à répartir entre les copropriétaires</Td>
                    <Td droite className="font-display text-[13px] font-bold text-teal-900">
                      {eur(c.net)}
                    </Td>
                  </tr>
                </tbody>
              </table>
              <div className="space-y-2 text-[11px] text-slate-600">
                <div>
                  <div className="flex h-3 overflow-hidden rounded-full" role="img" aria-label={`Les aides couvrent ${pct(c.aides.total / Math.max(1, c.budget.collectif))} des travaux collectifs`}>
                    <span className="h-full bg-emerald-500" style={{ width: `${(c.aides.total / Math.max(1, c.budget.collectif)) * 100}%` }} />
                    <span className="h-full flex-1 bg-teal-600" />
                  </div>
                  <p className="mt-1 flex justify-between text-[10px]">
                    <span className="font-semibold text-emerald-700">Aides : {pct(c.aides.total / Math.max(1, c.budget.collectif))}</span>
                    <span className="font-semibold text-teal-800">Reste : {pct(c.net / Math.max(1, c.budget.collectif))}</span>
                  </p>
                </div>
                <p>
                  Montants en euros TTC <E />. Petits travaux chez soi en plus : <strong className="text-slate-800">{eur(c.budget.individuelParLogement)} par logement</strong>, à
                  la charge de chacun.
                </p>
                {!c.aides.seuilAtteint && (
                  <p className="rounded-md bg-amber-50 px-2 py-1 text-amber-900 ring-1 ring-inset ring-amber-200">
                    MaPrimeRénov’ Copropriété exige un gain énergétique d’au moins 35 %, validé par un audit. Gain estimé du plan : {pct(c.aides.gainEnergetique)}.
                  </p>
                )}
              </div>
            </div>
          </Bloc>

          <Bloc className="mt-5">
            <TitreSection numero={5} aside="Sur 15 ans">
              Ne rien faire coûte plus cher
            </TitreSection>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse sm:min-w-0">
                <caption className="sr-only">Coût de ne rien faire comparé au coût de la solution</caption>
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-50">
                    <Th>Si on ne fait rien</Th>
                    <Th droite>Si ça arrive</Th>
                    <Th droite>Probabilité</Th>
                    <Th droite>Risque pondéré</Th>
                    <Th>La solution</Th>
                    <Th droite>Son coût</Th>
                    <Th droite>1 € évite</Th>
                  </tr>
                </thead>
                <tbody className="text-[11px]">
                  {d.cons.map((k) => (
                    <tr key={k.id} className="border-b border-slate-100">
                      <Td dense className="font-semibold text-slate-800">
                        {k.court}
                      </Td>
                      <Td dense droite className="font-semibold text-red-700">
                        {eur(k.montant)}
                      </Td>
                      <Td dense droite>
                        {pct(k.probabilite)}
                      </Td>
                      <Td dense droite>
                        {eur(k.pondere)}
                      </Td>
                      <Td dense className="text-slate-600">
                        {k.libelleSolution}
                      </Td>
                      <Td dense droite className="font-semibold text-teal-800">
                        {k.coutSolution === null ? <span className="font-normal text-slate-400">inclus</span> : eur(k.coutSolution)}
                      </Td>
                      <Td dense droite>
                        {k.ratio ? `${k.ratio.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} €` : '—'}
                      </Td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50 text-[11px]">
                    <Td className="font-bold">Total</Td>
                    <Td droite className="font-bold text-red-700">
                      {eur(d.inaction.brut)}
                    </Td>
                    <Td />
                    <Td droite className="font-bold">
                      {eur(d.inaction.pondere)}
                    </Td>
                    <Td className="font-semibold text-slate-700">Le plan complet, après aides</Td>
                    <Td droite className="font-bold text-teal-800">
                      {eur(c.net)}
                    </Td>
                    <Td />
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="mt-1.5 text-[10.5px] text-slate-500">
              Montants <E /> · risque pondéré = montant × probabilité sur 15 ans. En risques pondérés, ne rien faire coûte{' '}
              <strong className="text-slate-700">{eur(d.inaction.pondere)}</strong>, contre <strong className="text-slate-700">{eur(c.net)}</strong> pour agir.
            </p>
          </Bloc>
        </Feuille>

        {/* ------------------------------------------------------------ Page 3 */}
        <Feuille numero={3} total={total} pied={pied}>
          <Bloc>
            <TitreSection numero={6} aside={`Proposition « ${mode.nom} »`}>
              La répartition proposée
            </TitreSection>
            <p className="mb-2 text-[11.5px] text-slate-700">
              Clé <strong>{cite(mode.nom)}</strong> ({minuscule(mode.principe)})
              {c.mode === 'classique' ? <> : {minuscule(mode.explication)}</> : <>, détaillée dans la résolution n°&nbsp;___&nbsp;bis sous le tableau.</>}
              <span className="ml-1 font-semibold text-amber-800">Toute répartition différente des tantièmes doit être votée en AG. Proposition indicative.</span>
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse sm:min-w-0">
                <caption className="sr-only">Part de chaque lot, à payer au départ et mensualité</caption>
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-50">
                    <Th>Lot</Th>
                    <Th>Copropriétaire</Th>
                    <Th droite>Tantièmes</Th>
                    <Th droite>
                      Part <E />
                    </Th>
                    <Th droite>Écart / classique</Th>
                    <Th droite>Au départ</Th>
                    <Th droite>Puis par mois</Th>
                  </tr>
                </thead>
                <tbody className="text-[11px]">
                  {c.lignes.map((l) => (
                    <tr key={l.lot.id} className="border-b border-slate-100">
                      <Td dense className="font-display font-bold text-slate-700">
                        {l.lot.numero}
                      </Td>
                      <Td dense className="text-slate-800">
                        {l.lot.nom}
                        {l.lot.revenusModestes && l.lot.statut === 'occupant' && c.mode === 'solidaire' && <span className="ml-1 text-[9.5px] font-semibold text-violet-700">· foyer modeste</span>}
                      </Td>
                      <Td dense droite>
                        {l.lot.tantiemes}
                      </Td>
                      <Td dense droite className="font-semibold text-slate-900">
                        {eur(l.montant)}
                      </Td>
                      <Td dense droite className={cx(l.ecart > 0 ? 'text-orange-700' : l.ecart < 0 ? 'text-teal-700' : 'text-slate-400')}>
                        {c.mode === 'classique' || Math.abs(l.ecart) < 1 ? '=' : `${l.ecart > 0 ? '+' : '−'}${eur(Math.abs(l.ecart))}`}
                      </Td>
                      <Td dense droite>
                        {eur(l.fin.comptant)}
                      </Td>
                      <Td dense droite>
                        {l.fin.mensualite > 0 ? eur(l.fin.mensualite) : '—'}
                      </Td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50 text-[11px] font-bold">
                    <Td>Total</Td>
                    <Td>{lots.length} lots</Td>
                    <Td droite>{c.totalTantiemes}</Td>
                    <Td droite>{eur(c.modes[c.mode].total)}</Td>
                    <Td />
                    <Td droite>{eur(sommeComptant)}</Td>
                    <Td droite>{sommeMensualites > 0 ? eur(sommeMensualites) : '—'}</Td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {c.mode !== 'classique' && <ResolutionCle c={c} className="mt-2.5" />}
          </Bloc>

          <Bloc className="mt-5">
            <TitreSection numero={7}>Le financement</TitreSection>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {avecAvance ? (
                <>
                  <Tuile libelle="Avance de l’assureur" ton="teal" detail={`${pct(f.partAvancee)} du reste à charge`}>
                    <span className="font-display text-[15px] font-bold tabular-nums">{eur(avance)}</span>
                    <Estimation sombre className="leading-[13px]" />
                  </Tuile>
                  <Tuile libelle="Remboursement" detail={`${c.lignes[0]?.fin.nbMois ?? f.dureeAns * 12} mensualités`}>
                    <span className="font-display text-[15px] font-bold text-slate-900">{f.dureeAns} ans</span>
                  </Tuile>
                  <Tuile libelle="Taux" detail={f.taux > 0 ? 'formule d’emprunt classique' : 'sans intérêts'}>
                    <span className="font-display text-[15px] font-bold text-slate-900">{pct(f.taux, 1)}</span>
                  </Tuile>
                </>
              ) : (
                <>
                  <Tuile libelle="Avance de l’assureur" ton="teal" detail="non retenue">
                    <span className="font-display text-[15px] font-bold">Aucune</span>
                  </Tuile>
                  <Tuile libelle="Paiement" detail="selon les appels de fonds des phases">
                    <span className="font-display text-[15px] font-bold text-slate-900">Au départ</span>
                  </Tuile>
                  <Tuile libelle="Mensualités" detail="pas de remboursement">
                    <span className="font-display text-[15px] font-bold text-slate-900">—</span>
                  </Tuile>
                </>
              )}
              <Tuile libelle="Prime d’assurance" ton="vert" detail="l’avance ne s’ajoute pas à la cotisation">
                <span className="inline-flex items-center gap-1 font-display text-[15px] font-bold text-emerald-700">
                  <ShieldCheck size={15} /> Stable
                </span>
              </Tuile>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-[11.5px] leading-relaxed text-slate-700">
              {c.maya && (
                <li>
                  <strong className="text-slate-900">Exemple, lot {c.maya.lot.numero} :</strong> part de {eur(c.maya.montant)}
                  {c.maya.fin.mensualite > 0 ? (
                    <>
                      , soit {eur(c.maya.fin.comptant)} au départ, puis {eur(c.maya.fin.mensualite)} par mois pendant {c.maya.fin.nbMois} mois <E />.
                    </>
                  ) : (
                    <>
                      , réglée au départ selon les appels de fonds <E />.
                    </>
                  )}
                </li>
              )}
              <li>
                <strong className="text-slate-900">Côté assureur :</strong> {eur(d.bilan.sinistresEvites)} de sinistres évités (pondérés sur 15 ans)
                {d.bilan.montantAvance > 0 ? (
                  <>
                    {' '}
                    pour {eur(d.bilan.montantAvance)} avancés : chaque euro investi en prévention évite{' '}
                    <strong>{d.bilan.ratio.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} €</strong> de sinistres.
                  </>
                ) : (
                  ', sans avance de sa part.'
                )}
              </li>
              {c.modes[c.mode].voteAvec.adopte && (
                <li>
                  <strong className="text-slate-900">Adhésion estimée par BatiScore :</strong> environ {nombre(c.modes[c.mode].voteAvec.pour)}/1000 tantièmes favorables quand
                  chacun connaît ses chiffres (majorité de l’article 25 : {HYPOTHESES.majoriteArticle25 + 1}/1000).
                </li>
              )}
            </ul>
          </Bloc>
        </Feuille>

        {/* ------------------------------------------------------------ Page 4 */}
        <Feuille numero={4} total={total} pied={pied}>
          <Bloc>
            <TitreSection numero={8} aside="À inscrire à l’ordre du jour">
              Projet de résolution
            </TitreSection>
            <Resolution c={c} />
          </Bloc>

          {avecAnnexe && (
            <Bloc className="mt-5">
              <TitreSection numero="A" aside={`${mesuresValides.length} mesure${mesuresValides.length > 1 ? 's' : ''}`}>
                Annexe — Suivi des fissures
              </TitreSection>
              <AnnexeFissures mesures={mesuresValides} />
            </Bloc>
          )}

          <Bloc className="mt-5">
            <TitreSection numero={avecAnnexe ? 'B' : 'A'}>Annexe — Sources des données</TitreSection>
            <Sources donnees={donnees} />
          </Bloc>
        </Feuille>
      </div>

      <div className="no-print mx-auto mt-8 flex max-w-[210mm] flex-wrap items-center justify-between gap-3">
        <LienBouton href={lien('financement')} variante="secondaire" icone={<ArrowLeft size={16} />}>
          Financement
        </LienBouton>
        <LienBouton href={lien('apres-travaux')} taille="lg" iconeDroite={<ArrowRight size={18} />}>
          Après les travaux
        </LienBouton>
      </div>
    </div>
  )
}
