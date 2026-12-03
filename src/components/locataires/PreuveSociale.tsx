/**
 * « Le Pacte des locataires » (cahier § 8) : preuve sociale (« 4 locataires sur 7 ont déjà adhéré », avec leurs
 * avatars) et bouton « J'adhère au Pacte » (store : adhesions / adherer). Le compteur est animé.
 */
import { Check, CircleCheck, Send, Users } from 'lucide-react'
import type { Lot } from '../../types'
import { Avatar, BarreProgression, Bouton, cx, DEFINITIONS, InfoBulle } from '../../ui'
import { NombreAnime } from '../convaincre/NombreAnime'

const ETAPES = [
  { titre: 'J’adhère au Pacte', detail: 'Gratuit, en un clic' },
  { titre: 'J’écris à mon propriétaire', detail: 'Le message est prêt' },
  { titre: 'Il vote les travaux', detail: 'À la prochaine AG' },
]

export default function PreuveSociale({
  locataires,
  adhesions,
  lot,
  onAdherer,
  onVersMessage,
}: {
  locataires: Lot[]
  adhesions: string[]
  lot: Lot
  onAdherer: () => void
  onVersMessage: () => void
}) {
  const total = locataires.length
  const ontAdhere = locataires.filter((l) => adhesions.includes(l.id))
  const nb = ontAdhere.length
  const adhere = adhesions.includes(lot.id)
  const prenom = lot.locataire?.nom ?? lot.nom

  return (
    <section className="flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-carte sm:p-6" aria-labelledby="titre-pacte">
      <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700">
        <Users size={14} aria-hidden /> Le Pacte des locataires
      </p>
      <h2 id="titre-pacte" className="mt-2 font-display text-2xl font-bold leading-tight text-slate-900">
        Ensemble, les locataires se font entendre
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        Les locataires ne votent pas en assemblée générale <InfoBulle texte={DEFINITIONS.ag} />. Leurs propriétaires, si. En adhérant au Pacte, vous
        demandez à votre propriétaire de voter pour les travaux. C’est gratuit et cela ne vous engage à rien d’autre.
      </p>

      {/* Les visages du Pacte */}
      <div className="mt-5 rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
        <ul
          className="flex flex-wrap gap-x-1.5 gap-y-3"
          aria-label={`Locataires ayant adhéré : ${ontAdhere.map((l) => l.locataire?.nom ?? l.nom).join(', ') || 'aucun'}`}
        >
          {locataires.map((l) => {
            const oui = adhesions.includes(l.id)
            const nom = l.locataire?.nom ?? l.nom
            const moi = l.id === lot.id
            return (
              <li key={l.id} className="flex w-[46px] flex-col items-center gap-1" title={`${nom} (${l.numero}) : ${oui ? 'a adhéré' : 'pas encore'}`}>
                <span className={cx('relative transition-all duration-500', !oui && 'opacity-60 grayscale')}>
                  {oui && moi && (
                    <span className="absolute inset-0 animate-onde rounded-full bg-emerald-400" style={{ animationIterationCount: 3 }} aria-hidden />
                  )}
                  <Avatar nom={nom} taille={40} couleur={oui ? undefined : '#A99E8F'} className={cx('relative', moi && 'ring-teal-500')} />
                  {oui && (
                    <span className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-white" aria-hidden>
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className={cx('max-w-full truncate text-[11px] leading-none', moi ? 'font-bold text-slate-900' : oui ? 'font-medium text-slate-700' : 'text-slate-500')}>
                  {nom.split(' ')[0]}
                </span>
              </li>
            )
          })}
        </ul>
        <p className="mt-4 font-display text-lg font-bold text-slate-900 sm:text-xl" aria-live="polite">
          {nb === 0 ? (
            'Personne n’a encore adhéré : lancez le mouvement !'
          ) : (
            <>
              <NombreAnime valeur={nb} format={(v) => String(Math.round(v))} duree={900} className="text-2xl text-teal-700 sm:text-3xl" /> {nb > 1 ? 'locataires' : 'locataire'} sur {total}{' '}
              {nb > 1 ? 'ont' : 'a'} déjà adhéré
            </>
          )}
        </p>
        <div className="mt-2">
          <BarreProgression valeur={total > 0 ? (nb / total) * 100 : 0} hauteur={10} ariaLabel={`Adhésions au Pacte : ${nb} sur ${total}`} />
        </div>
      </div>

      <div className="mt-5">
        {adhere ? (
          <div className="animate-apparition rounded-2xl bg-emerald-50 p-4 ring-1 ring-inset ring-emerald-200" role="status">
            <p className="flex items-center gap-2 font-display text-lg font-bold text-emerald-800">
              <CircleCheck size={22} aria-hidden /> Merci {prenom} !
            </p>
            <p className="mt-1 text-sm leading-relaxed text-emerald-900">
              Vous avez adhéré au Pacte. Dernière étape : envoyez le message à votre propriétaire, c’est lui qui vote.
            </p>
            <button
              type="button"
              onClick={onVersMessage}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-emerald-800 underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <Send size={15} aria-hidden /> Voir le message
            </button>
          </div>
        ) : (
          <div>
            <Bouton taille="lg" className="w-full sm:w-auto" icone={<Users size={18} aria-hidden />} onClick={onAdherer}>
              J’adhère au Pacte
            </Bouton>
            <p className="mt-2 text-xs text-slate-500">Un clic, sans inscription : votre adhésion s’ajoute au compteur de l’immeuble.</p>
          </div>
        )}
      </div>

      {/* Comment ça marche */}
      <ol className="mt-auto grid gap-2.5 border-t border-slate-100 pt-5 text-sm sm:grid-cols-3 sm:gap-3" aria-label="Comment ça marche">
        {ETAPES.map((e, i) => {
          const faite = i === 0 && adhere
          return (
            <li key={e.titre} className="flex items-start gap-2.5 sm:flex-col sm:gap-2">
              <span
                className={cx(
                  'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                  faite ? 'bg-emerald-500 text-white' : 'bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200',
                )}
                aria-hidden
              >
                {faite ? <Check size={14} strokeWidth={3} /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold leading-snug text-slate-800">{e.titre}</span>
                <span className="block text-xs leading-snug text-slate-500">{e.detail}</span>
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
