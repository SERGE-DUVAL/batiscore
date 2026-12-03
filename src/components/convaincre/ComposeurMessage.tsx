/**
 * Composeur du message d'un lot : ton, format, aperçu réaliste, Copier / WhatsApp / e-mail,
 * « Améliorer avec l'IA » (POST /api/rediger) et les chiffres du lot avec leur provenance.
 *
 * L'IA ne fabrique aucun chiffre : la fonction /api/rediger vérifie que chaque nombre écrit par l'IA figure dans
 * le texte modèle, sinon elle renvoie le modèle. Sans clé API, l'appli affiche le modèle et la raison, discrètement.
 */
import { BarChart3, Heart, Info, Loader2, Mail, MailOpen, MessageCircle, RotateCcw, ShieldCheck, Sparkles, StickyNote, Zap } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ANGLES, libelleEtage, libelleProfil, libelleStatut, separerObjet, type Angle, type MessageGenere } from '../../argumentaires'
import { degres } from '../../format'
import type { FormatMessage, Immeuble, Lot, Provenance, Ton, VoteLot } from '../../types'
import { Avatar, BadgeProvenance, Bouton, BoutonCopier, BoutonWhatsApp, cx, Estimation, LienBouton, Montant, Segmented } from '../../ui'
import ApercuMessage from './ApercuMessage'
import { ICONES_ANGLE, PastilleVote } from './CarteLot'

interface ReponseIA {
  mode: 'ia' | 'modele'
  texte: string
  raison?: string
}

/** Demande la réécriture du texte modèle. Ne lève jamais d'erreur : en cas de souci, on garde le modèle. */
async function demanderIA(modele: string, ton: Ton, format: FormatMessage, pour: string): Promise<ReponseIA> {
  const ctrl = new AbortController()
  const minuteur = window.setTimeout(() => ctrl.abort(), 25000)
  try {
    const r = await fetch('/api/rediger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ modele, ton, format, pour }),
      signal: ctrl.signal,
    })
    const type = r.headers.get('content-type') ?? ''
    if (!r.ok || !type.includes('json')) throw new Error(`HTTP ${r.status}`)
    const j = (await r.json()) as Partial<ReponseIA>
    const texte = typeof j.texte === 'string' && j.texte.trim() ? j.texte.trim() : modele
    return { mode: j.mode === 'ia' && texte !== modele ? 'ia' : 'modele', texte, raison: typeof j.raison === 'string' ? j.raison : undefined }
  } catch {
    return { mode: 'modele', texte: modele, raison: 'Service de rédaction injoignable : voici le texte modèle de l’appli.' }
  } finally {
    window.clearTimeout(minuteur)
  }
}

function Chiffre({ libelle, children }: { libelle: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-200">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{libelle}</p>
      <p className="mt-0.5 font-display text-[15px] font-bold leading-snug text-slate-900">{children}</p>
    </div>
  )
}

function Source({ libelle, p }: { libelle: string; p: Provenance | undefined }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
      {libelle}
      <BadgeProvenance p={p} compact />
    </span>
  )
}

export default function ComposeurMessage({
  b,
  lot,
  angle,
  message,
  ton,
  format,
  onTon,
  onFormat,
  voteSans,
  voteAvec,
  expediteurLibelle,
}: {
  b: Immeuble
  lot: Lot
  angle: Angle
  message: MessageGenere
  ton: Ton
  format: FormatMessage
  onTon: (t: Ton) => void
  onFormat: (f: FormatMessage) => void
  voteSans: VoteLot | undefined
  voteAvec: VoteLot | undefined
  expediteurLibelle: string
}) {
  const [ia, setIa] = useState<(ReponseIA & { cle: string }) | null>(null)
  const [enCours, setEnCours] = useState(false)
  const iaValide = ia && ia.cle === message.texte ? ia : null
  const texte = iaValide?.mode === 'ia' ? iaValide.texte : message.texte
  const c = message.chiffres
  const IconeAngle = ICONES_ANGLE[angle]
  const { objet, corps } = separerObjet(texte)
  const avecGain = c.avecTravaux && c.gain >= 0.05

  const ameliorer = async () => {
    setEnCours(true)
    const cle = message.texte
    const r = await demanderIA(cle, ton, format, message.pour)
    setIa({ ...r, cle })
    setEnCours(false)
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-carte" aria-label={`Message pour ${lot.nom}`}>
      {/* Destinataire */}
      <header className="border-b border-slate-200 bg-gradient-to-r from-teal-50 to-white px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3">
          <Avatar nom={lot.nom} taille={44} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Message pour</p>
            <h2 className="truncate font-display text-lg font-bold leading-tight text-slate-900">{lot.nom}</h2>
            <p className="text-xs leading-snug text-slate-600">
              {lot.numero}
              {lot.etage > 0 ? ` · ${libelleEtage(lot.etage)}` : ''} · {libelleProfil(lot)} · {libelleStatut(lot)}
            </p>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-200">
            <IconeAngle size={12} aria-hidden /> Angle : {ANGLES[angle].resume.toLowerCase()}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
            Vote probable : <PastilleVote vote={voteSans} petit /> <span aria-hidden>→</span> <PastilleVote vote={voteAvec} petit />
          </span>
        </div>
      </header>

      <div className="space-y-4 p-4 sm:p-5">
        {/* Ton et format */}
        <div className="grid gap-3">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-600">Ton</p>
            <Segmented
              ariaLabel="Ton du message"
              pleineLargeur
              valeur={ton}
              onChange={onTon}
              options={[
                { valeur: 'chaleureux', libelle: 'Chaleureux', icone: <Heart size={14} aria-hidden /> },
                { valeur: 'factuel', libelle: 'Factuel', icone: <BarChart3 size={14} aria-hidden /> },
                { valeur: 'direct', libelle: 'Direct', icone: <Zap size={14} aria-hidden /> },
              ]}
            />
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-600">Format</p>
            <Segmented
              ariaLabel="Format du message"
              pleineLargeur
              valeur={format}
              onChange={onFormat}
              options={[
                { valeur: 'whatsapp', libelle: 'WhatsApp', icone: <MessageCircle size={14} aria-hidden /> },
                { valeur: 'email', libelle: 'E-mail', icone: <Mail size={14} aria-hidden /> },
                { valeur: 'courrier', libelle: <span><span className="sm:hidden">Mot</span><span className="hidden sm:inline">Boîte aux lettres</span></span>, icone: <StickyNote size={14} aria-hidden /> },
              ]}
            />
          </div>
        </div>

        {/* Aperçu */}
        <ApercuMessage key={`${lot.id}-${format}`} texte={texte} format={format} de={expediteurLibelle} a={lot.nom} className="animate-apparition" />

        {/* Rédaction par l'IA */}
        {iaValide?.mode === 'ia' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-violet-50 px-3 py-2 text-xs text-violet-900 ring-1 ring-inset ring-violet-200">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck size={14} aria-hidden /> Réécrit par l’IA — chiffres vérifiés : identiques aux calculs
            </span>
            <button type="button" onClick={() => setIa(null)} className="inline-flex items-center gap-1 font-semibold text-violet-800 underline-offset-2 hover:underline">
              <RotateCcw size={12} aria-hidden /> Revenir au modèle
            </button>
          </div>
        ) : iaValide ? (
          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-slate-500" role="status">
            <Info size={13} className="mt-0.5 shrink-0" aria-hidden />
            {iaValide.raison ?? 'Texte modèle de l’appli.'} Les chiffres restent ceux du moteur CasaScore.
          </p>
        ) : null}

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <BoutonCopier texte={texte} libelle="Copier" />
          <BoutonWhatsApp texte={texte} />
          {format === 'email' && (
            <LienBouton
              href={`mailto:?subject=${encodeURIComponent(objet ?? message.objet)}&body=${encodeURIComponent(corps)}`}
              variante="secondaire"
              icone={<MailOpen size={16} aria-hidden />}
            >
              Ouvrir l’e-mail
            </LienBouton>
          )}
          <Bouton
            variante="sombre"
            onClick={ameliorer}
            disabled={enCours}
            icone={enCours ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Sparkles size={16} aria-hidden />}
            title="Rend le texte plus naturel, sans changer aucun chiffre"
          >
            {enCours ? 'Rédaction…' : 'Améliorer avec l’IA'}
          </Bouton>
        </div>

        {/* Les chiffres du lot */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Les chiffres de ce message</p>
          <div className="grid grid-cols-2 gap-2">
            <Chiffre libelle="En canicule">
              <span className="text-orange-600">{degres(c.tempAvant)}</span>
              {avecGain && (
                <>
                  {' '}
                  → <span className="text-teal-700">{degres(c.tempApres)}</span>
                </>
              )}
            </Chiffre>
            <Chiffre libelle="Mensualité">
              {c.mensualite >= 0.5 ? (
                <>
                  <Montant valeur={c.mensualite} sansMention />
                  <span className="text-sm font-semibold text-slate-500">/mois</span>
                  <Estimation />
                </>
              ) : (
                <Montant valeur={c.part} />
              )}
            </Chiffre>
            <Chiffre libelle="Gain de valeur">
              <span className={cx(c.gainValeur > 0 && 'text-emerald-700')}>
                {c.gainValeur > 0 ? '+' : ''}
                <Montant valeur={c.gainValeur} />
              </span>
            </Chiffre>
            <Chiffre libelle="Part de l’inaction (15 ans)">
              <span className="text-red-700">
                <Montant valeur={c.partInaction} />
              </span>
            </Chiffre>
            {angle === 'rdc' && c.fondations && (
              <Chiffre libelle="Sa part des fondations">
                <Montant valeur={c.fondations.partLot} />
              </Chiffre>
            )}
            {(angle === 'bailleur' || angle === 'investisseur') && c.loyerAnnuel && (
              <Chiffre libelle="Loyer en jeu par an">
                <Montant valeur={c.loyerAnnuel} />
              </Chiffre>
            )}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="text-[11px] font-semibold text-slate-500">D’où viennent ces chiffres ?</span>
            <Source libelle="Îlot de chaleur" p={b.provenance?.ilotChaleur} />
            <Source libelle="Prix au m²" p={b.provenance?.prixM2} />
            <Source libelle="Sol argileux" p={b.provenance?.argile} />
            <Source libelle="DPE" p={b.provenance?.dpe} />
          </div>
        </div>
      </div>
    </section>
  )
}
