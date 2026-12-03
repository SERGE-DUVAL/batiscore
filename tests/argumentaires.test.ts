import { describe, expect, it } from 'vitest'
import {
  accrocheLocataire,
  angleLot,
  argumentsLocataire,
  chiffresLot,
  expediteur,
  messageCopro,
  messageProprietaire,
  PRIX_CLIMATISEUR_MOBILE,
  SEUIL_NUIT_RECUPERATION,
  separerObjet,
  statutVote,
  texteAffiche,
  votesProbables,
  type ChiffresLot,
  type ContexteArgumentaire,
} from '../src/argumentaires'
import { IMMEUBLES, LOTS } from '../src/data'
import { HYPOTHESES, planParDefaut } from '../src/engine'
import { degres, eur, pct } from '../src/format'
import type { FormatMessage, IdImmeuble, Lot, ModeRepartition, Ton } from '../src/types'

const TONS: Ton[] = ['chaleureux', 'factuel', 'direct']
const FORMATS: FormatMessage[] = ['whatsapp', 'email', 'courrier']
const IMMEUBLES_DEMO: IdImmeuble[] = ['lilas', 'jaures', 'parc']
/** Ce qu'un message ne doit jamais contenir. */
const INTERDIT = /undefined|NaN|Infinity|null|\[object/

function contexte(id: IdImmeuble, mode: ModeRepartition = 'solidaire'): ContexteArgumentaire {
  const b = IMMEUBLES[id]
  return { b, lots: LOTS[id], travaux: planParDefaut(b), mode, financement: HYPOTHESES.financementDefaut }
}

const lilas = contexte('lilas')
const lot = (numero: string): Lot => {
  const l = LOTS.lilas.find((x) => x.numero === numero)
  if (!l) throw new Error(`lot ${numero} introuvable`)
  return l
}
/** Tous les lots qui reçoivent un message (Maya, qui les envoie, est exclue). */
const destinataires = (ctx: ContexteArgumentaire) => ctx.lots.filter((l) => l.id !== expediteur(ctx).lotId)

/** Nombres présents dans un texte, normalisés (« 1 250,5 » → « 1250.5 »), comme la vérification de /api/rediger. */
function nombres(texte: string): string[] {
  const trouves = texte.match(/\d+(?:[\s  ]\d{3})*(?:[.,]\d+)?/g) ?? []
  return trouves.map((n) => n.replace(/[\s  ]/g, '').replace(',', '.').replace(/^0+(?=\d)/, ''))
}

/** Tous les nombres qu'un message a le droit de citer : les chiffres du moteur pour ce lot et les faits publics. */
function nombresAutorises(ctx: ContexteArgumentaire, l: Lot, c: ChiffresLot): Set<string> {
  const exp = expediteur(ctx)
  const autresLots = ctx.lots.filter((x) => x.nom === l.nom).map((x) => x.numero)
  const textes = [
    degres(c.tempAvant), degres(c.tempApres), degres(c.temp2050), degres(c.temp2050Apres), degres(c.froidAvant), degres(c.froidApres),
    eur(c.comptant), eur(c.mensualite), eur(c.part), eur(c.gainValeur), eur(c.valeur), eur(c.partInaction), eur(c.economieChauffage),
    l.locataire ? eur(l.locataire.loyer) : '', c.loyerAnnuel ? eur(c.loyerAnnuel) : '',
    c.fondations ? `${eur(c.fondations.montant)} ${eur(c.fondations.partLot)} ${eur(c.fondations.prevention)}` : '',
    String(c.heuresAvant), String(c.heuresEvitees), pct(c.partAvancee), String(c.dureeAns), String(HYPOTHESES.horizonAns),
    l.numero, String(l.etage), exp.numero, ctx.b.adresse, ...autresLots,
    // Faits publics : seuil de 28 °C la nuit, climatiseur mobile, calendrier de la loi Climat, horizon 2050
    String(SEUIL_NUIT_RECUPERATION), String(PRIX_CLIMATISEUR_MOBILE), '2025', '2028', '2034', '2050',
  ]
  // Séparateur « | » : deux nombres voisins ne doivent pas être lus comme un seul (« 28 400 »).
  return new Set(nombres(textes.join(' | ')))
}

describe('Messages aux copropriétaires (§ 7, point 6)', () => {
  it('chaque message contient les chiffres du lot : °C avant/après, mensualité, gain de valeur, part de l’inaction', () => {
    for (const l of destinataires(lilas)) {
      const c = chiffresLot(lilas, l)
      for (const ton of TONS) {
        for (const format of FORMATS) {
          const { texte } = messageCopro(lilas, l, ton, format)
          const ctxErreur = `${l.numero} ${ton} ${format}`
          expect(texte, ctxErreur).toContain(degres(c.tempAvant))
          expect(texte, ctxErreur).toContain(degres(c.tempApres))
          expect(texte, ctxErreur).toContain(eur(c.mensualite))
          expect(texte, ctxErreur).toContain(eur(c.gainValeur))
          expect(texte, ctxErreur).toContain(eur(c.partInaction))
        }
      }
    }
  })

  it('3 tons × 3 formats donnent 9 messages différents, sans « undefined » ni « NaN », pour les 3 immeubles', () => {
    for (const id of IMMEUBLES_DEMO) {
      const ctx = contexte(id)
      for (const l of destinataires(ctx)) {
        const textes = new Set<string>()
        for (const ton of TONS) {
          for (const format of FORMATS) {
            const m = messageCopro(ctx, l, ton, format)
            expect(m.texte, `${id} ${l.numero} ${ton} ${format}`).not.toMatch(INTERDIT)
            expect(m.objet).not.toMatch(INTERDIT)
            expect(m.texte.length).toBeGreaterThan(200)
            expect(m.texte.length).toBeLessThan(4000) // limite de /api/rediger
            textes.add(m.texte)
          }
        }
        expect(textes.size).toBe(9)
      }
    }
  })

  it('l’e-mail commence par « Objet : », le mot est signé « Maya, 3-A », WhatsApp a au plus 2 émojis', () => {
    for (const l of destinataires(lilas)) {
      for (const ton of TONS) {
        const mail = messageCopro(lilas, l, ton, 'email')
        expect(mail.texte.startsWith(`Objet : ${mail.objet}\n`)).toBe(true)
        expect(separerObjet(mail.texte).objet).toBe(mail.objet)
        expect(messageCopro(lilas, l, ton, 'courrier').texte.trimEnd().endsWith('Maya, 3-A')).toBe(true)
        expect(messageCopro(lilas, l, ton, 'courrier').texte).not.toContain('Objet :')
        const wa = messageCopro(lilas, l, ton, 'whatsapp').texte
        expect((wa.match(/\p{Extended_Pictographic}/gu) ?? []).length).toBeLessThanOrEqual(2)
      }
    }
  })

  it('règle d’or : aucun chiffre inventé, chaque nombre vient du moteur ou des faits publics cités', () => {
    for (const id of IMMEUBLES_DEMO) {
      const ctx = contexte(id)
      for (const l of destinataires(ctx)) {
        const autorises = nombresAutorises(ctx, l, chiffresLot(ctx, l))
        for (const ton of TONS) {
          for (const format of FORMATS) {
            const { texte } = messageCopro(ctx, l, ton, format)
            for (const n of nombres(texte)) expect(autorises.has(n), `${id} ${l.numero} ${ton} ${format} : « ${n} »`).toBe(true)
          }
        }
      }
    }
  })

  it('l’angle suit le profil : retraité → santé, RDC → fondations, bailleur → loi Climat, investisseur → valeur…', () => {
    expect(angleLot(lilas.b, lot('6-A'))).toBe('sante')
    expect(angleLot(lilas.b, lot('RDC-A'))).toBe('rdc')
    expect(angleLot(lilas.b, lot('3-B'))).toBe('bailleur')
    expect(angleLot(lilas.b, lot('2-B'))).toBe('investisseur')
    expect(angleLot(lilas.b, lot('6-C'))).toBe('famille')
    expect(angleLot(lilas.b, lot('5-C'))).toBe('confort')

    const bernard = messageCopro(lilas, lot('6-A'), 'chaleureux', 'whatsapp').texte
    expect(bernard).toContain(`${SEUIL_NUIT_RECUPERATION} °C la nuit`)

    // M. Rossi (RDC) : sa part des 160 000 € de reprise des fondations
    const rossi = messageCopro(lilas, lot('RDC-A'), 'factuel', 'email').texte
    expect(rossi).toContain(eur(160000))
    expect(rossi).toContain(eur(chiffresLot(lilas, lot('RDC-A')).fondations!.partLot))
    expect(rossi).toContain(eur(25500))

    // Mme Diallo (bailleuse) : loi Climat et loyer de Karim
    const diallo = messageCopro(lilas, lot('3-B'), 'direct', 'whatsapp').texte
    expect(diallo).toContain('Loi Climat')
    expect(diallo).toContain('2034')
    expect(diallo).toContain(eur(880 * 12))

    // SCI Horizon (investisseur) : valeur du bien et vacance locative
    const sci = messageCopro(lilas, lot('2-B'), 'chaleureux', 'email').texte
    expect(sci).toContain('vaut environ')
    expect(sci).toMatch(/mois vide/)

    // Famille Roche : les enfants et la facture de chauffage
    const roche = messageCopro(lilas, lot('6-C'), 'chaleureux', 'courrier').texte
    expect(roche).toMatch(/enfant/)
    expect(roche).toContain(eur(chiffresLot(lilas, lot('6-C')).economieChauffage))
  })
})

describe('Vote probable en AG (§ 5.5)', () => {
  it('sans argumentaire 0 tantième, avec BatiScore la majorité de l’article 25', () => {
    for (const mode of ['classique', 'benefice', 'solidaire'] as ModeRepartition[]) {
      const v = votesProbables(contexte('lilas', mode))
      expect(v.sans.pour).toBe(0)
      expect(v.avec.pour).toBeGreaterThan(500)
      expect(v.avec.adopte).toBe(true)
    }
    const v = votesProbables(lilas)
    expect(statutVote(v.avec.lots.find((x) => x.lotId === lot('6-A').id))).toBe('pour')
    expect(statutVote(undefined)).toBe('contre')
  })
})

describe('Espace locataires — Le Pacte des locataires (§ 8)', () => {
  const locataires = LOTS.lilas.filter((l) => l.locataire)

  it('7 locataires aux Lilas, chacun avec une accroche chiffrée « l’été dernier … En 2050 … »', () => {
    expect(locataires).toHaveLength(7)
    for (const l of locataires) {
      const a = accrocheLocataire(lilas, l)
      const c = chiffresLot(lilas, l)
      expect(a.texte.startsWith(`${l.locataire!.nom}, l’été dernier il a fait ${degres(c.tempAvant)} dans votre logement.`)).toBe(true)
      expect(a.texte).toContain(`En 2050, ce sera ${degres(c.temp2050)}.`)
      expect(a.apres).toBeLessThan(a.avant)
    }
  })

  it('5 arguments par locataire, adaptés à sa situation (travail de nuit, télétravail)', () => {
    for (const l of locataires) {
      const args = argumentsLocataire(lilas, l)
      expect(args.map((x) => x.id)).toEqual(['frais', 'charges', 'gratuit', 'logement', 'sante'])
      for (const x of args) {
        expect(`${x.titre} ${x.chiffre} ${x.unite ?? ''} ${x.texte}`).not.toMatch(INTERDIT)
      }
      expect(args[1].texte).toContain(eur(PRIX_CLIMATISEUR_MOBILE))
      expect(args[2].chiffre).toBe(eur(0))
      expect(args[3].texte).toContain('2034')
    }
    expect(argumentsLocataire(lilas, lot('3-B'))[4].texte).toMatch(/de nuit/)
    expect(argumentsLocataire(lilas, lot('5-B'))[4].texte).toMatch(/chez vous/)
  })

  it('le message au propriétaire reprend les chiffres du logement, accordé au pluriel pour un couple', () => {
    for (const l of locataires) {
      const c = chiffresLot(lilas, l)
      const m = messageProprietaire(lilas, l, { adhere: true })
      expect(m).not.toMatch(INTERDIT)
      expect(m).toContain(degres(c.tempAvant))
      expect(m).toContain(degres(c.tempApres))
      expect(m).toContain(eur(c.gainValeur))
      expect(m).toContain(eur(c.mensualite))
      expect(m).toContain('Pacte des locataires')
    }
    const inesHugo = messageProprietaire(lilas, lot('2-B'))
    expect(inesHugo).toContain('vos locataires')
    expect(inesHugo).toContain('chez nous')
    expect(messageProprietaire(lilas, lot('3-B'))).toContain('Bonjour Mme Diallo,')
  })

  it('l’affiche du hall cite l’adresse et 2050', () => {
    const a = texteAffiche(lilas)
    expect(a.titre).toBe('Locataires du 12 rue des Lilas : votre logement va-t-il tenir l’été 2050 ?')
    expect(a.sousTitre).toBe('Scannez pour voir')
    expect(a.destinataires).toBe('Locataires du 12 rue des Lilas')
    expect(a.question).toBe('Votre logement va-t-il tenir l’été 2050 ?')
    expect(a.max2050).toBeGreaterThan(a.max2050Apres)
    expect(degres(a.max2050)).not.toMatch(/NaN|undefined/)
  })
})
