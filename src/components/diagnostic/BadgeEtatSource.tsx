/**
 * Badge d'état d'une source pendant le chargement des vraies données : mêmes couleurs que BadgeProvenance
 * (vert = donnée réelle, ambre = en cache, violet = simulé), plus un état « interrogation en cours ».
 */
import type { EtatEtape } from '../../donnees/charger'
import { jjmm } from '../../format'
import { Badge, BadgeProvenance } from '../../ui'

export function BadgeEtatSource({ etat, source, date, className }: { etat: EtatEtape | undefined; source?: string; date?: string; className?: string }) {
  if (!etat || etat === 'en_cours') {
    return (
      <Badge
        ton="neutre"
        className={className}
        title="Interrogation de la source en cours"
        icone={<span className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-slate-500 border-t-transparent" aria-hidden />}
      >
        Interrogation…
      </Badge>
    )
  }
  if (etat === 'reel') return <BadgeProvenance p={{ type: 'reel', source: source ?? 'source publique', date }} compact className={className} />
  if (etat === 'cache') {
    return (
      <Badge ton="ambre" className={className} title={`${source ?? 'Vraie donnée'} : réponse pré-enregistrée${date ? ` le ${jjmm(date)}` : ''}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden />
        {date ? `En cache du ${jjmm(date)}` : 'En cache'}
      </Badge>
    )
  }
  return <BadgeProvenance p={source ? { type: 'simule', source } : null} compact className={className} />
}
