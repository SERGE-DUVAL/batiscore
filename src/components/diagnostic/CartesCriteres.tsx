/**
 * Les 5 critères du score A–E (cahier § 5.1) : note de 0 (très bon) à 100 (très mauvais), poids dans le score,
 * explication simple et provenance des données utilisées.
 */
import { Blinds, CloudSun, House, Trees, Wind, type LucideIcon } from 'lucide-react'
import { HYPOTHESES } from '../../engine'
import { nombre } from '../../format'
import type { Annee, Criteres, Immeuble, Provenance } from '../../types'
import { BadgeProvenance, BarreProgression, couleurRisque, DEFINITIONS, InfoBulle } from '../../ui'
import { couleurTexteRisque } from './JaugesRisques'

const LIBELLES_VENTILATION: Record<Immeuble['ventilation'], string> = {
  naturelle: 'Ventilation naturelle : la nuit, l’air chaud de la journée s’évacue mal.',
  simple_flux: 'VMC simple flux : l’air se renouvelle, sans rafraîchir la nuit.',
  hygro: 'VMC hygroréglable : l’air se renouvelle selon les besoins.',
}

interface Carte {
  cle: keyof Criteres
  nom: string
  icone: LucideIcon
  texte: string
  aide?: string
  sources: Array<{ libelle: string; p: Provenance | null | undefined }>
}

function cartes(b: Immeuble, annee: Annee): Carte[] {
  const p = b.provenance ?? {}
  return [
    {
      cle: 'toit',
      nom: 'Toit',
      icone: House,
      texte: `${b.toit.libelle}. Ensoleillement du toit : ${b.ensoleillement}/100.`,
      sources: [
        { libelle: 'Toit', p: p.toit },
        { libelle: 'Soleil', p: p.ensoleillement },
      ],
    },
    {
      cle: 'facades',
      nom: 'Façades et fenêtres',
      icone: Blinds,
      texte: `${b.protectionsSolaires ? 'Volets ou brise-soleil sur la façade sud.' : 'Aucune protection solaire sur la façade sud.'}${b.vitrageAncien ? ' Vitrage ancien.' : ' Vitrage récent.'}`,
      sources: [{ libelle: 'Façades', p: p.protectionsSolaires }],
    },
    {
      cle: 'ventilation',
      nom: 'Ventilation',
      icone: Wind,
      texte: LIBELLES_VENTILATION[b.ventilation],
      sources: [{ libelle: 'Ventilation', p: p.ventilation }],
    },
    {
      cle: 'environnement',
      nom: 'Environnement',
      icone: Trees,
      texte: `Îlot de chaleur : ${b.ilotChaleur}/100. Végétation autour : ${b.vegetation} %.`,
      aide: DEFINITIONS.ilot,
      sources: [{ libelle: 'Îlot', p: p.ilotChaleur }],
    },
    {
      cle: 'avenir',
      nom: 'Avenir',
      icone: CloudSun,
      texte: `Vers ${annee} : ${nombre(b.jours35[annee], 1)} jours > 35 °C et ${nombre(b.nuits20[annee], 1)} nuits > 20 °C par an. Sol argileux : aléa ${b.argile}.${b.colonnesCalorifugees ? '' : ' Colonnes d’eau non isolées.'}`,
      aide: DEFINITIONS.rga,
      sources: [
        { libelle: 'Climat', p: p.jours35 },
        { libelle: 'Sol', p: p.argile },
      ],
    },
  ]
}

export default function CartesCriteres({ c, b, annee }: { c: Criteres; b: Immeuble; annee: Annee }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
      {cartes(b, annee).map((k) => {
        const v = c[k.cle]
        const Icone = k.icone
        const poids = Math.round(HYPOTHESES.poids[k.cle] * 100)
        return (
          <article key={k.cle} className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte">
            <header>
              <div className="flex items-center justify-between gap-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-700" aria-hidden>
                  <Icone size={17} />
                </span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600" title="Poids du critère dans le score A–E">
                  {poids} % du score
                </span>
              </div>
              <h3 className="mt-2.5 font-display text-[15px] font-semibold leading-tight text-slate-900">
                {k.nom}
                {k.aide && <InfoBulle texte={k.aide} className="ml-1 align-[-2px]" />}
              </h3>
            </header>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="font-display text-3xl font-bold tabular-nums" style={{ color: couleurTexteRisque(v) }}>
                {Math.round(v)}
              </span>
              <span className="text-xs font-semibold text-slate-500">/ 100</span>
            </div>
            <div className="mt-1.5">
              <BarreProgression valeur={v} couleur={couleurRisque(v)} hauteur={6} ariaLabel={`${k.nom} : ${Math.round(v)} sur 100 (0 = très bon, 100 = très mauvais)`} />
            </div>
            <p className="mt-3 text-[13px] leading-snug text-slate-600">{k.texte}</p>
            <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
              {k.sources.map((s) => (
                <span key={s.libelle} className="inline-flex max-w-full items-center gap-1 text-[11px] text-slate-500">
                  {k.sources.length > 1 && <span className="font-medium">{s.libelle} :</span>}
                  <BadgeProvenance p={s.p} compact />
                </span>
              ))}
            </div>
          </article>
        )
      })}
    </div>
  )
}
