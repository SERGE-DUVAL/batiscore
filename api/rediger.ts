/**
 * POST /api/rediger   { modele: "texte généré par l'appli", ton: "chaleureux", format: "whatsapp", pour: "M. Bernard, retraité" }
 * Réécriture d'un argumentaire par Claude : plus naturelle, dans le ton et le format choisis.
 *
 * Règle d'or : l'IA ne fabrique jamais un chiffre. Le texte modèle, calculé par le moteur de l'appli, contient
 * déjà tous les chiffres. Après la réponse, on vérifie que chaque nombre écrit par l'IA figure dans le modèle ;
 * sinon on renvoie le modèle tel quel. Sans clé API (ou en cas d'erreur) : { mode: "modele", texte: modèle }.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { clientClaude, demanderJson } from './_lib/claude.js'
import { corpsJson, repondre } from './_lib/outils.js'

const TONS = { chaleureux: 'chaleureux et bienveillant', factuel: 'factuel et posé', direct: 'direct et concis' } as const
const FORMATS = {
  whatsapp: 'un message WhatsApp (court, phrases simples, 1 ou 2 émojis au plus, pas d’objet)',
  email: 'un e-mail (avec une ligne « Objet : … » au début, puis le message et une formule de politesse)',
  courrier: 'un mot à glisser dans une boîte aux lettres (sobre, sans émoji, signé)',
} as const

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: { texte: { type: 'string', description: 'Le message final, prêt à envoyer.' } },
  required: ['texte'],
}

/** Nombres présents dans un texte, normalisés (« 1 250,5 » → « 1250.5 »). */
export function nombres(texte: string): string[] {
  const trouves = texte.match(/\d+(?:[\s  ]\d{3})*(?:[.,]\d+)?/g) ?? []
  return trouves.map((n) => n.replace(/[\s  ]/g, '').replace(',', '.').replace(/^0+(?=\d)/, ''))
}

/** Vrai si tous les nombres du texte produit existent dans le texte modèle. */
export function chiffresFideles(modele: string, produit: string): boolean {
  const autorises = new Set(nombres(modele))
  return nombres(produit).every((n) => autorises.has(n))
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return repondre(res, 405, { erreur: 'Utilisez POST.' }, 0)
  }
  const corps = corpsJson<{ modele?: string; ton?: string; format?: string; pour?: string }>(req)
  const modele = (corps?.modele ?? '').trim()
  if (!modele || modele.length > 4000) return repondre(res, 400, { erreur: 'Texte modèle attendu (4 000 caractères au plus).' }, 0)
  const ton = TONS[(corps?.ton as keyof typeof TONS) ?? 'chaleureux'] ?? TONS.chaleureux
  const format = FORMATS[(corps?.format as keyof typeof FORMATS) ?? 'whatsapp'] ?? FORMATS.whatsapp
  const pour = (corps?.pour ?? '').slice(0, 120)

  const client = clientClaude()
  if (!client) return repondre(res, 200, { mode: 'modele', texte: modele, raison: 'Rédaction par IA non configurée : texte modèle de l’appli.' }, 0)

  const r = await demanderJson<{ texte: string }>(client, {
    systeme: `Tu aides une copropriétaire, Maya, à convaincre ses voisins de voter des travaux d'adaptation au climat.
Tu réécris le message qu'on te donne pour qu'il sonne naturel et humain, sans jargon, en français.
Contraintes absolues :
- Garde EXACTEMENT tous les chiffres, montants, dates et unités du texte d'origine, écrits de la même façon.
- N'ajoute AUCUN autre nombre (ni en chiffres ni en lettres), aucune promesse, aucun fait nouveau.
- Garde la mention « estimation » quand elle accompagne un montant.
- Ne dépasse pas la longueur du texte d'origine de plus de 20 %.`,
    contenu: [
      {
        type: 'text',
        text: `Destinataire : ${pour || 'un copropriétaire'}.\nTon : ${ton}.\nFormat : ${format}.\n\nTexte d'origine :\n"""\n${modele}\n"""`,
      },
    ],
    schema: SCHEMA,
    maxTokens: 3000,
    effort: 'low',
  })
  if (!r.ok) return repondre(res, 200, { mode: 'modele', texte: modele, raison: r.raison }, 0)
  const texte = (r.valeur.texte ?? '').trim()
  if (!texte || !chiffresFideles(modele, texte)) {
    return repondre(res, 200, { mode: 'modele', texte: modele, raison: 'Texte de l’IA écarté : il contenait un chiffre absent des calculs.' }, 0)
  }
  repondre(res, 200, { mode: 'ia', texte }, 0)
}
