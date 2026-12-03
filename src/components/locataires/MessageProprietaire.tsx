/**
 * Message prêt à envoyer du locataire à son propriétaire (cahier § 8), avec les chiffres du logement :
 * aperçu WhatsApp, boutons Copier et WhatsApp, et le vote probable du propriétaire (moteur simulerVote).
 */
import { ArrowRight, Send } from 'lucide-react'
import type { Ref } from 'react'
import { LIBELLES_VOTE, statutVote } from '../../argumentaires'
import type { Lot, VoteLot } from '../../types'
import { BoutonCopier, BoutonWhatsApp, DEFINITIONS, InfoBulle } from '../../ui'
import ApercuMessage from '../convaincre/ApercuMessage'
import { PastilleVote } from '../convaincre/CarteLot'

export default function MessageProprietaire({
  lot,
  texte,
  voteSans,
  voteAvec,
  ref,
}: {
  lot: Lot
  texte: string
  voteSans: VoteLot | undefined
  voteAvec: VoteLot | undefined
  ref?: Ref<HTMLElement>
}) {
  const prenom = lot.locataire?.nom ?? 'Vous'
  return (
    <section
      ref={ref}
      className="flex h-full scroll-mt-24 flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-carte sm:p-6"
      aria-labelledby="titre-message"
    >
      <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700">
        <Send size={14} aria-hidden /> Votre propriétaire vote, pas vous
      </p>
      <h2 id="titre-message" className="mt-2 font-display text-2xl font-bold leading-tight text-slate-900">
        Écrivez à {lot.nom}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">
        Le message est prêt, avec les chiffres de votre logement. Copiez-le ou envoyez-le directement : c’est votre propriétaire qui votera les
        travaux en AG <InfoBulle texte={DEFINITIONS.ag} />.
      </p>

      <ApercuMessage
        className="mt-4"
        texte={texte}
        format="whatsapp"
        de={`${prenom} · ${lot.numero}`}
        a={lot.nom}
        heure="18:30"
        hauteurMax="max-h-[340px]"
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <BoutonCopier texte={texte} libelle="Copier le message" />
        <BoutonWhatsApp texte={texte} libelle="Envoyer sur WhatsApp" />
      </div>

      <p
        className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600"
        aria-label={`Vote probable de ${lot.nom} : sans ces chiffres ${LIBELLES_VOTE[statutVote(voteSans)].toLowerCase()}, avec ces chiffres ${LIBELLES_VOTE[statutVote(voteAvec)].toLowerCase()}`}
      >
        <span className="font-semibold text-slate-700">Vote probable de {lot.nom} :</span>
        <span className="inline-flex items-center gap-1">
          sans ces chiffres <PastilleVote vote={voteSans} petit />
        </span>
        <ArrowRight size={12} className="text-slate-400" aria-hidden />
        <span className="inline-flex items-center gap-1">
          avec <PastilleVote vote={voteAvec} petit />
        </span>
      </p>
    </section>
  )
}
