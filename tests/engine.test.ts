import { describe, expect, it } from 'vitest'
import { calculerTantiemes, choisirImmeuble, IMMEUBLES, LOTS, SOLUTIONS } from '../src/data'
import {
  aides,
  bascule,
  budget,
  consequences,
  financementLot,
  gainTheoriqueCanicule,
  lettre,
  lettreImmeuble,
  phraseAvenir,
  planParDefaut,
  repartition,
  risques,
  scoreGlobal,
  simulerVote,
  tempCanicule,
  tempRessentieFroid,
  totalInaction,
} from '../src/engine'
import type { ModeRepartition } from '../src/types'

const lilas = IMMEUBLES.lilas
const lots = LOTS.lilas
const plan = planParDefaut(lilas)
const lot = (numero: string) => {
  const l = lots.find((x) => x.numero === numero)
  if (!l) throw new Error(`lot ${numero} introuvable`)
  return l
}

describe('Données de démonstration (§ 4)', () => {
  it('la somme des tantièmes vaut 1000, pour chaque immeuble', () => {
    for (const id of ['lilas', 'jaures', 'parc'] as const) {
      expect(LOTS[id].reduce((s, l) => s + l.tantiemes, 0)).toBe(1000)
    }
  })

  it('les Lilas comptent 21 lots (3 par niveau, RDC + 6) et environ un tiers sont loués', () => {
    expect(lots).toHaveLength(21)
    expect(lots.filter((l) => l.locataire)).toHaveLength(7)
    expect(lot('3-A').nom).toBe('Maya L.')
    expect(lot('3-A').surface).toBe(52)
    expect(lot('6-A').nom).toBe('M. Bernard')
    expect(lot('RDC-A').nom).toBe('M. Rossi')
  })

  it('les tantièmes sont proportionnels aux surfaces', () => {
    const t = calculerTantiemes([50, 50, 100])
    expect(t).toEqual([250, 250, 500])
  })

  it('une adresse inconnue donne toujours un immeuble, de façon déterministe', () => {
    const a = choisirImmeuble('3 impasse Inconnue, 59000 Lille')
    const b = choisirImmeuble('3 impasse Inconnue, 59000 Lille')
    expect(a).toEqual(b)
    expect(a.connue).toBe(false)
    expect(['lilas', 'jaures', 'parc']).toContain(a.id)
    expect(choisirImmeuble('12 rue des Lilas, 93100 Montreuil')).toEqual({ id: 'lilas', connue: true })
  })
})

describe('Score A–E (§ 5.1)', () => {
  it('les Lilas sont D (≈ 64) en 2025, D en 2030 et E en 2050', () => {
    expect(scoreGlobal(lilas, 2025)).toBeCloseTo(64, 0)
    expect(lettreImmeuble(lilas, 2025)).toBe('D')
    expect(lettreImmeuble(lilas, 2030)).toBe('D')
    expect(lettreImmeuble(lilas, 2050)).toBe('E')
  })

  it('si on ne fait rien, les Lilas passent de D à E vers 2039', () => {
    expect(bascule(lilas)).toEqual({ de: 'D', vers: 'E', annee: 2039 })
    expect(phraseAvenir(lilas)).toBe('Si on ne fait rien, l’immeuble passera de D à E vers 2039.')
  })

  it('après le plan par défaut (tout sauf c7), l’immeuble est noté B', () => {
    expect(plan).not.toContain('c7')
    expect(lettreImmeuble(lilas, 2025, plan)).toBe('B')
  })

  it('les seuils de lettres sont respectés', () => {
    expect(lettre(19.9)).toBe('A')
    expect(lettre(20)).toBe('B')
    expect(lettre(40)).toBe('C')
    expect(lettre(55)).toBe('D')
    expect(lettre(70)).toBe('E')
  })
})

describe('Logements et risques (§ 5.2 et § 5.3)', () => {
  it('le 6-A est à ≈ 38 °C en 2050 sans travaux et ≈ 30 °C après', () => {
    expect(tempCanicule(lilas, lot('6-A'), 2050)).toBeCloseTo(38.2, 1)
    expect(tempCanicule(lilas, lot('6-A'), 2050, plan)).toBeCloseTo(30, 0)
  })

  it('le 6-A est à ≈ 15 °C ressentis par grand froid sans travaux et 18,8 °C après', () => {
    expect(tempRessentieFroid(lilas, lot('6-A'))).toBeCloseTo(14.7, 1)
    expect(tempRessentieFroid(lilas, lot('6-A'), plan)).toBeCloseTo(18.8, 1)
  })

  it('les gains suivent un rendement décroissant plafonné', () => {
    const tout = SOLUTIONS.map((s) => s.id)
    expect(gainTheoriqueCanicule(lilas, lot('6-A'), tout)).toBeLessThan(11)
    expect(gainTheoriqueCanicule(lilas, lot('3-A'), tout)).toBeLessThan(6.5)
  })

  it('les travaux font baisser chacun des 4 risques', () => {
    const avant = risques(lilas, 2050)
    const apres = risques(lilas, 2050, plan)
    expect(apres.chaleur).toBeLessThan(avant.chaleur)
    expect(apres.froid).toBeLessThan(avant.froid)
    expect(apres.secheresse).toBeLessThan(avant.secheresse)
    expect(apres.orage).toBeLessThan(avant.orage)
  })
})

describe('Coût de ne rien faire (§ 4.4)', () => {
  it('fondations : 160 000 € si ça arrive, contre 25 500 € de solution', () => {
    const k1 = consequences(lilas, lots, plan).find((c) => c.id === 'k1')!
    expect(k1.montant).toBe(160000)
    expect(k1.coutSolution).toBe(25500)
    expect(k1.pondere).toBe(48000)
  })

  it('colonne gelée : ≈ 18 000 € contre 6 500 €', () => {
    const k5 = consequences(lilas, lots, plan).find((c) => c.id === 'k5')!
    expect(k5.montant).toBe(18000)
    expect(k5.coutSolution).toBe(6500)
  })

  it('le total sur 15 ans est d’environ 610 000 € bruts et 320 000 € pondérés', () => {
    const t = totalInaction(consequences(lilas, lots))
    expect(t.brut).toBeGreaterThan(580000)
    expect(t.brut).toBeLessThan(640000)
    expect(t.pondere).toBeGreaterThan(300000)
    expect(t.pondere).toBeLessThan(340000)
  })
})

describe('Répartition (§ 5.4)', () => {
  const net = aides(lilas, lots, plan).net
  for (const mode of ['classique', 'benefice', 'solidaire'] as ModeRepartition[]) {
    it(`le mode « ${mode} » répartit exactement le total (à 30 € près)`, () => {
      const somme = repartition(lilas, lots, plan, mode, net).reduce((s, r) => s + r.montant, 0)
      expect(Math.abs(somme - net)).toBeLessThanOrEqual(30)
    })
  }

  it('le mode solidaire reste entre 70 % et 115 % de la part classique', () => {
    const classique = repartition(lilas, lots, plan, 'classique', net)
    const solidaire = repartition(lilas, lots, plan, 'solidaire', net)
    solidaire.forEach((r, i) => {
      expect(r.montant).toBeGreaterThanOrEqual(classique[i].montant * 0.7 - 2)
      expect(r.montant).toBeLessThanOrEqual(classique[i].montant * 1.15 + 2)
    })
  })

  it('le budget et les aides restent cohérents', () => {
    const bud = budget(lilas, plan)
    const ai = aides(lilas, lots, plan)
    expect(bud.collectif).toBe(159760)
    expect(ai.net).toBe(bud.collectif - ai.total)
    expect(ai.total).toBeGreaterThan(0)
  })
})

describe('Vote en AG (§ 5.5)', () => {
  for (const mode of ['classique', 'benefice', 'solidaire'] as ModeRepartition[]) {
    it(`mode « ${mode} » : rejeté sans argumentaire, adopté avec`, () => {
      const sans = simulerVote(lilas, lots, plan, { mode, avecArgumentaire: false })
      const avec = simulerVote(lilas, lots, plan, { mode, avecArgumentaire: true })
      expect(sans.adopte).toBe(false)
      expect(sans.pour).toBeLessThan(100)
      expect(avec.adopte).toBe(true)
      expect(avec.pour).toBeGreaterThan(500)
    })
  }

  it('M. Rossi (RDC, côté nord) ne vote pas pour en mode classique', () => {
    const avec = simulerVote(lilas, lots, plan, { mode: 'classique', avecArgumentaire: true })
    expect(avec.lots.find((v) => v.lotId === lot('RDC-A').id)!.pour).toBe(false)
  })
})

describe('Financement (§ 5.6)', () => {
  it('la mensualité est correcte avec un taux à 0 %', () => {
    const f = financementLot(6000, { partAvancee: 0.4, dureeAns: 5, taux: 0 })
    expect(f.avance).toBeCloseTo(2400, 6)
    expect(f.comptant).toBeCloseTo(3600, 6)
    expect(f.mensualite).toBeCloseTo(40, 6)
    expect(f.coutCredit).toBeCloseTo(0, 6)
  })

  it('la mensualité suit la formule d’emprunt avec un taux non nul', () => {
    const f = financementLot(12000, { partAvancee: 0.5, dureeAns: 5, taux: 0.03 })
    // 6 000 € sur 60 mois à 3 % : ≈ 107,81 €/mois
    expect(f.mensualite).toBeCloseTo(107.81, 1)
  })
})
