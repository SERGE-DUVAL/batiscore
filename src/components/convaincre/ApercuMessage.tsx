/**
 * Aperçu réaliste d'un message selon son format : bulle WhatsApp, fenêtre d'e-mail (avec « Objet : »)
 * ou mot glissé dans la boîte aux lettres. Utilisé par « Convaincre » et par l'espace locataires.
 */
import { CheckCheck, ChevronLeft, Mail, Paperclip, Phone, Video } from 'lucide-react'
import { separerObjet } from '../../argumentaires'
import type { FormatMessage } from '../../types'
import { Avatar, cx } from '../../ui'

export default function ApercuMessage({
  texte,
  format,
  de,
  a,
  heure = '09:41',
  className,
  hauteurMax = 'max-h-[440px]',
}: {
  texte: string
  format: FormatMessage
  /** Expéditeur affiché (« Maya L. · 3-A »). */
  de: string
  /** Destinataire affiché (« M. Bernard »). */
  a: string
  heure?: string
  className?: string
  hauteurMax?: string
}) {
  if (format === 'whatsapp') {
    return (
      <div className={cx('overflow-hidden rounded-2xl ring-1 ring-slate-200', className)} aria-label={`Aperçu du message WhatsApp pour ${a}`} role="figure">
        <div className="flex items-center gap-2.5 bg-[#008069] px-3 py-2 text-white">
          <ChevronLeft size={18} aria-hidden className="opacity-90" />
          <Avatar nom={a} taille={30} className="ring-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold leading-tight">{a}</p>
            <p className="text-[11px] leading-tight text-white/75">en ligne</p>
          </div>
          <Video size={17} aria-hidden className="opacity-90" />
          <Phone size={16} aria-hidden className="ml-2 opacity-90" />
        </div>
        <div
          className={cx('overflow-y-auto px-3 py-4', hauteurMax)}
          style={{
            backgroundColor: '#efeae2',
            backgroundImage:
              'radial-gradient(rgba(120, 100, 70, 0.07) 1px, transparent 1.2px), radial-gradient(rgba(120, 100, 70, 0.05) 1px, transparent 1.2px)',
            backgroundSize: '18px 18px, 26px 26px',
            backgroundPosition: '0 0, 9px 13px',
          }}
        >
          <p className="mx-auto mb-3 w-fit rounded-lg bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 shadow-sm">Aujourd’hui</p>
          <div className="relative ml-auto w-fit max-w-[92%] rounded-xl rounded-tr-none bg-[#d9fdd3] px-3 pb-1.5 pt-2 text-[14px] leading-[1.45] text-slate-900 shadow-sm">
            <svg className="absolute -right-2 top-0" width="8" height="13" viewBox="0 0 8 13" aria-hidden>
              <path d="M0 0H8L0 13Z" fill="#d9fdd3" />
            </svg>
            <p className="whitespace-pre-wrap break-words">{texte}</p>
            <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-slate-500">
              {heure}
              <CheckCheck size={15} className="text-[#53bdeb]" aria-label="Lu" />
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (format === 'email') {
    const { objet, corps } = separerObjet(texte)
    return (
      <div className={cx('overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200', className)} aria-label={`Aperçu de l’e-mail pour ${a}`} role="figure">
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" aria-hidden />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" aria-hidden />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" aria-hidden />
          <span className="ml-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Mail size={13} aria-hidden /> Nouveau message
          </span>
        </div>
        <dl className="divide-y divide-slate-100 border-b border-slate-200 px-4 text-sm">
          <div className="flex gap-2 py-1.5">
            <dt className="w-14 shrink-0 text-slate-500">De</dt>
            <dd className="min-w-0 truncate font-medium text-slate-800">{de}</dd>
          </div>
          <div className="flex gap-2 py-1.5">
            <dt className="w-14 shrink-0 text-slate-500">À</dt>
            <dd className="min-w-0 truncate font-medium text-slate-800">{a}</dd>
          </div>
          <div className="flex gap-2 py-1.5">
            <dt className="w-14 shrink-0 text-slate-500">Objet</dt>
            <dd className="min-w-0 font-semibold text-slate-900">{objet ?? '—'}</dd>
          </div>
        </dl>
        <div className={cx('overflow-y-auto px-4 py-3', hauteurMax)}>
          <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-slate-800">{corps}</p>
          <p className="mt-3 inline-flex items-center gap-1 text-xs text-slate-400">
            <Paperclip size={12} aria-hidden /> Aucune pièce jointe
          </p>
        </div>
      </div>
    )
  }

  // Mot dans la boîte aux lettres
  return (
    <div className={cx('relative px-1 pb-2 pt-4', className)} aria-label={`Aperçu du mot pour ${a}`} role="figure">
      <span
        className="absolute left-1/2 top-0 z-10 h-6 w-24 -translate-x-1/2 -rotate-2 rounded-sm bg-amber-200/80 shadow-sm ring-1 ring-amber-300/60"
        aria-hidden
      />
      <div
        className={cx('-rotate-[0.6deg] overflow-y-auto rounded-md px-5 py-5 shadow-[0_10px_25px_-8px_rgba(46, 43, 40,0.25)] ring-1 ring-amber-900/10', hauteurMax)}
        style={{
          backgroundColor: '#fffdf4',
          backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0, transparent 25px, rgba(47, 80, 121, 0.13) 25px, rgba(47, 80, 121, 0.13) 26px)',
          backgroundPosition: '0 12px',
        }}
      >
        <p className="mb-2 text-right text-[11px] uppercase tracking-wider text-slate-400">Pour : {a}</p>
        <p className="whitespace-pre-wrap break-words text-[15px] leading-[26px] text-slate-800" style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}>
          {texte}
        </p>
      </div>
    </div>
  )
}
