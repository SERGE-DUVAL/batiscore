/**
 * Affiche du hall (cahier § 8) : « Locataires du 12 rue des Lilas : votre logement va-t-il tenir l'été 2050 ?
 * Scannez pour voir », avec un QR code vers l'espace locataires (qrcode.toDataURL).
 *
 * Une seule mise en page sert à l'aperçu à l'écran et à l'impression : ses tailles sont exprimées en unités
 * de conteneur (cqw), elle garde donc les proportions d'une page A4 quelle que soit sa largeur.
 * À l'impression, seule l'affiche sort (bloc .impression-seule ; le reste de la page est en .no-print).
 */
import { Check, Megaphone, Printer, QrCode } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import type { TexteAffiche } from '../../argumentaires'
import { degres } from '../../format'
import { Bouton, BoutonCopier, cx } from '../../ui'

/** Taille relative à la largeur de l'affiche (100 = toute la largeur). */
const u = (n: number) => `${n}cqw`

export interface EtatQr {
  image: string | null
  erreur: boolean
}

/** QR code (image PNG en data URL) généré dans le navigateur ; la bibliothèque n'est chargée qu'ici. */
export function useQrCode(texte: string): EtatQr {
  const [etat, setEtat] = useState<{ pour: string; image: string | null; erreur: boolean }>({ pour: '', image: null, erreur: false })
  useEffect(() => {
    let annule = false
    import('qrcode')
      .then((mod) => {
        const api = (mod as unknown as { default?: typeof mod }).default
        const toDataURL = typeof mod.toDataURL === 'function' ? mod.toDataURL : api?.toDataURL
        if (!toDataURL) throw new Error('qrcode indisponible')
        return toDataURL(texte, { errorCorrectionLevel: 'M', margin: 1, width: 640, color: { dark: '#0f172a', light: '#ffffff' } })
      })
      .then((image) => {
        if (!annule) setEtat({ pour: texte, image, erreur: false })
      })
      .catch(() => {
        if (!annule) setEtat({ pour: texte, image: null, erreur: true })
      })
    return () => {
      annule = true
    }
  }, [texte])
  return etat.pour === texte ? { image: etat.image, erreur: etat.erreur } : { image: null, erreur: false }
}

export interface PropsAffiche {
  texte: TexteAffiche
  qr: EtatQr
  url: string
  /** Le plan de travaux fait-il baisser la température ? Sinon, pas de case « avec les travaux ». */
  avecTravaux: boolean
  /** « Maya L., 3-A » */
  signature: string
}

/** Garde ensemble les mots composés (« va-t-il ») : pas de coupure disgracieuse au trait d'union. */
function SansCoupure({ texte }: { texte: string }) {
  const mots = texte.split(' ')
  return (
    <>
      {mots.map((m, i) => (
        <span key={i}>
          {i > 0 && ' '}
          {m.includes('-') ? <span className="whitespace-nowrap">{m}</span> : m}
        </span>
      ))}
    </>
  )
}

/** Une case chiffrée de l'affiche (orange : sans travaux ; teal : avec les travaux). */
function CaseChiffre({ fond, titre, valeur, detail }: { fond: string; titre: string; valeur: string; detail: string }) {
  return (
    <div className={cx(fond, 'text-white')} style={{ borderRadius: u(2.4), padding: `${u(2.8)} ${u(3.4)}` }}>
      <p className="font-semibold uppercase" style={{ fontSize: u(2.3), letterSpacing: '0.08em', opacity: 0.92 }}>
        {titre}
      </p>
      <p className="font-display font-bold tabular-nums" style={{ fontSize: u(8.8), lineHeight: 1.05, marginTop: u(0.8) }}>
        {valeur}
      </p>
      <p style={{ fontSize: u(2.4), lineHeight: 1.3, marginTop: u(0.8) }}>{detail}</p>
    </div>
  )
}

/** L'affiche elle-même, au format A4 (210 × 297), à la largeur de son conteneur. */
export function Affiche({ texte, qr, url, avecTravaux, signature }: PropsAffiche) {
  const conteneur: CSSProperties = { containerType: 'inline-size' }
  const puces = ['Votre logement en 2050', 'Ce que changent les travaux', 'Un message pour votre propriétaire']
  return (
    <div style={conteneur} className="w-full">
      <div className="relative flex aspect-[210/297] w-full flex-col overflow-hidden bg-white text-slate-900" style={{ borderRadius: u(1.2) }}>
        {/* Bandeau */}
        <div className="flex items-center justify-between bg-teal-700 text-white" style={{ padding: `${u(2.6)} ${u(6)}` }}>
          <span className="flex items-center font-display font-bold" style={{ gap: u(1.6), fontSize: u(3.6) }}>
            <span
              className="grid place-items-center bg-gradient-to-br from-emerald-500 via-amber-400 to-red-500 font-display font-bold text-white"
              style={{ width: u(6), height: u(6), borderRadius: u(1.5), fontSize: u(3.7) }}
              aria-hidden
            >
              B
            </span>
            BatiScore
          </span>
          <span className="font-semibold uppercase" style={{ fontSize: u(2.4), letterSpacing: '0.14em' }}>
            Le Pacte des locataires
          </span>
        </div>

        {/* Titre */}
        <div style={{ padding: `${u(5.2)} ${u(6)} 0` }}>
          <p className="font-semibold text-teal-700" style={{ fontSize: u(4.2), lineHeight: 1.2 }}>
            {texte.destinataires} :
          </p>
          <p className="font-display font-bold text-slate-900" style={{ fontSize: u(8.4), lineHeight: 1.04, marginTop: u(1.2), letterSpacing: '-0.015em' }}>
            <SansCoupure texte={texte.question} />
          </p>
        </div>

        {/* Les chiffres de l'immeuble en 2050 */}
        <div className={cx('grid', avecTravaux ? 'grid-cols-2' : 'grid-cols-1')} style={{ gap: u(3), padding: `${u(4.4)} ${u(6)} 0` }}>
          <CaseChiffre fond="bg-orange-600" titre="En 2050, sans travaux" valeur={degres(texte.max2050)} detail="dans les logements sous le toit, pendant une canicule" />
          {avecTravaux && (
            <CaseChiffre fond="bg-teal-600" titre="Avec les travaux" valeur={degres(texte.max2050Apres)} detail="pour les mêmes logements, dans la même canicule" />
          )}
        </div>

        {/* QR code */}
        <div className="flex flex-1 items-center" style={{ gap: u(5), padding: `${u(3.4)} ${u(6)}` }}>
          <div className="shrink-0 bg-white" style={{ width: u(34), padding: u(1.3), borderRadius: u(2.2), border: `${u(0.55)} solid #0f172a` }}>
            {qr.image ? (
              <img src={qr.image} alt="QR code : ouvrir l’espace locataires" className="block aspect-square h-auto w-full" />
            ) : (
              <div className={cx('grid aspect-square w-full place-items-center bg-slate-100 text-slate-400', !qr.erreur && 'animate-pulse')}>
                <QrCode style={{ width: u(12), height: u(12) }} aria-hidden />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="font-display font-bold text-slate-900" style={{ fontSize: u(6.8), lineHeight: 1.02 }}>
              {texte.sousTitre.replace(/ (\S+)$/, '\u00a0$1')}
            </p>
            <p className="text-slate-600" style={{ fontSize: u(2.4), marginTop: u(1.4), lineHeight: 1.3 }}>
              En une minute, sur votre téléphone :
            </p>
            <ul style={{ marginTop: u(0.6) }}>
              {puces.map((p) => (
                <li key={p} className="flex items-center font-medium text-slate-800" style={{ gap: u(1.2), fontSize: u(2.6), lineHeight: 1.25, marginTop: u(1.1) }}>
                  <span className="grid shrink-0 place-items-center rounded-full bg-teal-600 text-white" style={{ width: u(3.2), height: u(3.2) }} aria-hidden>
                    <Check style={{ width: u(2.2), height: u(2.2) }} strokeWidth={3} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Pied */}
        <div className="bg-slate-100 text-slate-600" style={{ padding: `${u(2.4)} ${u(6)}`, fontSize: u(2), lineHeight: 1.4 }}>
          <p className="font-semibold text-slate-800" style={{ fontSize: u(2.4) }}>
            0 € pour les locataires : les travaux des parties communes sont payés par les propriétaires.
          </p>
          <p style={{ marginTop: u(0.6) }}>
            <span className="break-all font-mono text-slate-700">{url}</span> · Températures estimées par BatiScore · Affiche proposée par {signature}
          </p>
        </div>
      </div>
    </div>
  )
}

/** La version imprimée : visible seulement à l'impression, une page A4. */
export function AfficheImpression(props: PropsAffiche) {
  return (
    <div className="impression-seule" aria-hidden>
      <div className="eviter-coupure mx-auto w-full">
        <Affiche {...props} />
      </div>
    </div>
  )
}

/** Section de l'écran : aperçu de l'affiche, impression et lien à partager. */
export default function AfficheHall(props: PropsAffiche) {
  return (
    <section className="overflow-hidden rounded-3xl bg-slate-900 text-white shadow-carte" aria-labelledby="titre-affiche">
      <div className="grid items-center gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-12 lg:p-10">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-300">
            <Megaphone size={14} aria-hidden /> Pour le hall de l’immeuble
          </p>
          <h2 id="titre-affiche" className="mt-2 font-display text-2xl font-bold leading-tight sm:text-3xl">
            Affichez le Pacte près des boîtes aux lettres
          </h2>
          <p className="mt-3 max-w-xl leading-relaxed text-slate-300">
            Chaque locataire scanne le QR code avec son téléphone et découvre les chiffres de son propre logement, avec un message prêt pour son
            propriétaire.
          </p>
          <ul className="mt-5 space-y-2 text-sm text-slate-200">
            {['Une seule page A4, prête à imprimer', 'Le QR code ouvre l’espace locataires', 'Aucune donnée personnelle sur l’affiche'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal-500/20 text-teal-300" aria-hidden>
                  <Check size={13} strokeWidth={3} />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            <Bouton taille="lg" icone={<Printer size={18} aria-hidden />} onClick={() => window.print()}>
              Imprimer l’affiche
            </Bouton>
            <BoutonCopier texte={props.url} libelle="Copier le lien" taille="lg" />
          </div>
        </div>
        <figure className="mx-auto w-full max-w-[290px] sm:max-w-[320px]">
          <div className="relative rotate-[1.2deg] rounded-md shadow-[0_24px_50px_-12px_rgba(0,0,0,0.65)]">
            <span
              className="absolute -top-3 left-1/2 z-10 h-6 w-20 -translate-x-1/2 -rotate-3 rounded-sm bg-amber-100/80 shadow-sm ring-1 ring-amber-200/60"
              aria-hidden
            />
            <Affiche {...props} />
          </div>
          <figcaption className="mt-4 text-center text-xs text-slate-400">Aperçu de l’affiche (format A4)</figcaption>
        </figure>
      </div>
    </section>
  )
}
