/**
 * Petit outil de contrôle : affiche les chiffres clés du moteur pour l'immeuble des Lilas.
 * Lancement : npx vite-node outils/sonde.ts  (ou npx tsx)
 */
import { IMMEUBLES, LOTS } from '../src/data.ts'
import {
  aides,
  bascule,
  budget,
  chauffage,
  consequences,
  criteres,
  financementLot,
  phraseAvenir,
  planParDefaut,
  repartition,
  risques,
  scoreGlobal,
  simulerVote,
  tempCanicule,
  tempRessentieFroid,
  totalInaction,
} from '../src/engine.ts'

const b = IMMEUBLES.lilas
const lots = LOTS.lilas
const plan = planParDefaut(b)
const eur = (x: number) => Math.round(x).toLocaleString('fr-FR') + ' €'

console.log('Plan par défaut :', plan.join(', '))
for (const an of [2025, 2030, 2050] as const) {
  console.log(an, 'score', scoreGlobal(b, an).toFixed(2), 'après', scoreGlobal(b, an, plan).toFixed(2), criteres(b, an), risques(b, an))
}
console.log('Bascule :', bascule(b), '→', phraseAvenir(b))
const bud = budget(b, plan)
const ai = aides(b, lots, plan)
console.log('Budget collectif', eur(bud.collectif), 'individuel/logt', eur(bud.individuelParLogement), 'total', eur(bud.total))
console.log('Aides', ai, 'net', eur(ai.net))
const cons = consequences(b, lots, plan)
for (const c of cons) console.log(c.id, eur(c.montant), 'p', c.probabilite, 'pond', eur(c.pondere), 'sol', c.coutSolution, 'ratio', c.ratio?.toFixed(1), c.couverte, c.applicable)
console.log('Total inaction', totalInaction(cons))
const l6a = lots.find((l) => l.numero === '6-A')!
console.log('6-A canicule 2050', tempCanicule(b, l6a, 2050).toFixed(2), 'après', tempCanicule(b, l6a, 2050, plan).toFixed(2))
console.log('6-A froid', tempRessentieFroid(b, l6a).toFixed(2), 'après', tempRessentieFroid(b, l6a, plan).toFixed(2), chauffage(b, l6a, plan))
for (const mode of ['classique', 'benefice', 'solidaire'] as const) {
  const rep = repartition(b, lots, plan, mode, ai.net)
  const somme = rep.reduce((s, r) => s + r.montant, 0)
  const sans = simulerVote(b, lots, plan, { mode, avecArgumentaire: false })
  const avec = simulerVote(b, lots, plan, { mode, avecArgumentaire: true })
  console.log(mode, 'somme', somme, 'vote sans', sans.pour, 'avec', avec.pour, avec.adopte)
  if (mode === 'classique') {
    for (const v of avec.lots) {
      const l = lots.find((x) => x.id === v.lotId)!
      const r = rep.find((x) => x.lotId === v.lotId)!
      const f = financementLot(r.montant)
      console.log('  ', l.numero.padEnd(6), l.nom.padEnd(20), String(l.tantiemes).padStart(3), eur(r.montant).padStart(10), 'mens', f.mensualite.toFixed(0).padStart(4), 'sans', v.beneficeSans.toFixed(0).padStart(6), 'avec', v.beneficeAvec.toFixed(0).padStart(6), 'effort', v.effort.toFixed(0).padStart(6), 'ratio', v.ratio.toFixed(2), v.pour ? 'POUR' : '')
    }
  }
}
