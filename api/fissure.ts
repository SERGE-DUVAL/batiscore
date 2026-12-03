/**
 * POST /api/fissure   { image: "data:image/jpeg;base64,…", piece: "1" | "2" }
 * Scanner de fissures (cahier § 8 bis) : la photo est envoyée à l'API vision de Claude, qui estime la largeur
 * de la fissure en prenant la pièce posée à côté comme étalon (1 € = 23,25 mm, 2 € = 25,75 mm).
 *
 * Réponse JSON stricte. Le classement (microfissure / fissure / lézarde) est recalculé ici à partir de la largeur,
 * avec la règle du cahier, pour qu'il ne dépende pas de l'IA.
 * Sans clé API, en cas de refus ou d'erreur : { mode: "manuel" } → l'appli propose la mesure à la main.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { clientClaude, demanderJson } from './_lib/claude.js'
import { corpsJson, repondre } from './_lib/outils.js'

const PIECES = { '1': { libelle: 'pièce de 1 €', diametre: 23.25 }, '2': { libelle: 'pièce de 2 €', diametre: 25.75 } } as const
const TYPES_IMAGE = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
type TypeImage = (typeof TYPES_IMAGE)[number]

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    fissure_visible: { type: 'boolean', description: 'Une fissure est-elle visible sur la photo ?' },
    piece_visible: { type: 'boolean', description: 'La pièce de monnaie servant d’échelle est-elle visible ?' },
    largeur_mm: { type: 'number', description: 'Largeur (ouverture) maximale estimée de la fissure, en millimètres. 0 si aucune fissure.' },
    orientation: { type: 'string', enum: ['verticale', 'horizontale', 'escalier', 'oblique'] },
    forme: { type: 'string', description: 'Description courte de la forme (ex. « en escalier dans un angle, suit les joints »).' },
    cause_probable: { type: 'string', description: 'Cause la plus probable, en une phrase simple.' },
    confiance: { type: 'number', description: 'Confiance dans la mesure, de 0 (aucune) à 1 (très forte).' },
    remarque: { type: 'string', description: 'Ce qui limite la mesure (flou, angle de vue, pièce loin de la fissure…), en une phrase.' },
  },
  required: ['fissure_visible', 'piece_visible', 'largeur_mm', 'orientation', 'forme', 'cause_probable', 'confiance', 'remarque'],
}

interface AnalyseBrute {
  fissure_visible: boolean
  piece_visible: boolean
  largeur_mm: number
  orientation: 'verticale' | 'horizontale' | 'escalier' | 'oblique'
  forme: string
  cause_probable: string
  confiance: number
  remarque: string
}

export function gravite(largeurMm: number): 'microfissure' | 'fissure' | 'lezarde' {
  return largeurMm < 0.2 ? 'microfissure' : largeurMm <= 2 ? 'fissure' : 'lezarde'
}

const SYSTEME = `Tu es un assistant d'aide au diagnostic du bâtiment. Tu analyses la photo d'une fissure sur un mur ou un sol d'immeuble, prise par un habitant.
Une pièce de monnaie est posée à côté de la fissure pour donner l'échelle. Mesure la LARGEUR (l'ouverture) maximale de la fissure, pas sa longueur, en millimètres, en comparant avec le diamètre connu de la pièce.
Règles :
- Si la pièce n'est pas visible ou trop loin de la fissure, ta confiance doit être faible (0,3 au plus).
- Si la photo est floue, de biais ou trop éloignée, baisse la confiance.
- Une fissure en escalier qui suit les joints dans un angle de façade est un signe typique de mouvements d'un sol argileux (retrait-gonflement).
- Reste prudent et factuel : tu ne remplaces pas un expert en structure. Écris en français simple.`

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return repondre(res, 405, { erreur: 'Utilisez POST avec une image.' }, 0)
  }
  const corps = corpsJson<{ image?: string; piece?: string }>(req)
  const m = /^data:(image\/[a-z+]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(corps?.image ?? '')
  if (!m) return repondre(res, 400, { erreur: 'Image attendue au format data URL (base64).' }, 0)
  const type = m[1] as TypeImage
  const donnees = m[2].replace(/\s/g, '')
  if (!TYPES_IMAGE.includes(type)) return repondre(res, 400, { erreur: 'Format d’image non pris en charge (JPEG, PNG, WebP ou GIF).' }, 0)
  if (donnees.length > 4_800_000) return repondre(res, 413, { erreur: 'Image trop lourde : réduisez-la (moins de 3,5 Mo).' }, 0)
  const piece = PIECES[corps?.piece === '2' ? '2' : '1']

  const client = clientClaude()
  if (!client) {
    return repondre(res, 200, { mode: 'manuel', raison: 'Analyse par IA non configurée sur ce serveur : mesurez la fissure à la main (4 clics).' }, 0)
  }
  const r = await demanderJson<AnalyseBrute>(client, {
    systeme: SYSTEME,
    contenu: [
      { type: 'image', source: { type: 'base64', media_type: type, data: donnees } },
      {
        type: 'text',
        text: `La pièce posée à côté de la fissure est une ${piece.libelle}, de ${String(piece.diametre).replace('.', ',')} mm de diamètre. Analyse la fissure.`,
      },
    ],
    schema: SCHEMA,
    maxTokens: 4000,
    effort: 'low',
  })
  if (!r.ok) return repondre(res, 200, { mode: 'manuel', raison: `${r.raison} Mesurez la fissure à la main.` }, 0)

  const a = r.valeur
  const largeur = Math.max(0, Math.min(80, Math.round((Number(a.largeur_mm) || 0) * 100) / 100))
  const confiance = Math.max(0, Math.min(1, Number(a.confiance) || 0))
  repondre(
    res,
    200,
    {
      mode: 'ia',
      piece: piece.libelle,
      fissureVisible: !!a.fissure_visible,
      pieceVisible: !!a.piece_visible,
      largeurMm: largeur,
      orientation: a.orientation,
      forme: a.forme,
      cause: a.cause_probable,
      confiance,
      remarque: a.remarque,
      gravite: gravite(largeur),
      // Sous 0,5 de confiance, l'appli propose de vérifier par la mesure manuelle.
      aVerifier: confiance < 0.5 || !a.piece_visible || !a.fissure_visible,
    },
    0,
  )
}
