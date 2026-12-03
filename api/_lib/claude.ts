/**
 * Appel à l'API de Claude (Anthropic) pour les deux usages autorisés par le cahier des charges :
 * la vision (scanner de fissures) et la rédaction (argumentaires). Règle d'or : l'IA ne fabrique aucun chiffre.
 *
 * La clé reste côté serveur (variable d'environnement ANTHROPIC_API_KEY). Sans clé, clientClaude() renvoie null
 * et les fonctions /api répondent en mode dégradé (mesure manuelle, texte modèle) : l'appli continue de marcher.
 *
 * Réponses en JSON strict (sorties structurées) et repli côté serveur (« server-side fallback ») activé :
 * si le modèle demandé décline la requête, l'API essaie le modèle de repli prévu par défaut.
 */
import Anthropic from '@anthropic-ai/sdk'
import type { BetaContentBlockParam } from '@anthropic-ai/sdk/resources/beta/messages/messages'

export const MODELE_CLAUDE = 'claude-opus-5-5'

export function clientClaude(): Anthropic | null {
  const cle = process.env.ANTHROPIC_API_KEY?.trim()
  if (!cle) return null
  // La fonction Vercel dispose de 30 s : un seul nouvel essai, 25 s maximum par appel.
  return new Anthropic({ apiKey: cle, timeout: 25_000, maxRetries: 1 })
}

export type ResultatClaude<T> = { ok: true; valeur: T } | { ok: false; raison: string }

export async function demanderJson<T>(
  client: Anthropic,
  options: {
    systeme: string
    contenu: BetaContentBlockParam[]
    schema: Record<string, unknown>
    maxTokens: number
    effort: 'low' | 'medium' | 'high'
  },
): Promise<ResultatClaude<T>> {
  try {
    const reponse = await client.beta.messages.create({
      model: MODELE_CLAUDE,
      max_tokens: options.maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: options.systeme,
      messages: [{ role: 'user', content: options.contenu }],
      output_config: { effort: options.effort, format: { type: 'json_schema', schema: options.schema } },
    })
    if (reponse.stop_reason === 'refusal') return { ok: false, raison: 'L’IA a décliné cette demande.' }
    if (reponse.stop_reason === 'max_tokens') return { ok: false, raison: 'Réponse de l’IA incomplète.' }
    const texte = reponse.content
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('')
      .trim()
    try {
      return { ok: true, valeur: JSON.parse(texte) as T }
    } catch {
      return { ok: false, raison: 'Réponse de l’IA illisible.' }
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, raison: 'Clé API refusée par Anthropic.' }
    if (e instanceof Anthropic.RateLimitError) return { ok: false, raison: 'Trop de demandes à l’IA pour le moment.' }
    if (e instanceof Anthropic.APIConnectionTimeoutError) return { ok: false, raison: 'L’IA a mis trop de temps à répondre.' }
    if (e instanceof Anthropic.APIError) return { ok: false, raison: `Service d’IA indisponible (${e.status ?? 'réseau'}).` }
    return { ok: false, raison: 'Service d’IA indisponible.' }
  }
}
