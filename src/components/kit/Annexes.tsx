/**
 * Annexes du Kit AG : suivi des fissures (cahier § 8 bis point 7) et sources des données (critère n° 7).
 */
import { TriangleAlert } from 'lucide-react'
import { CONSEQUENCES, SOURCES } from '../../data'
import type { DonneesReelles } from '../../donnees/types'
import { dateFr } from '../../format'
import type { MesureFissure } from '../../types'
import { cx } from '../../ui'
import { Td, Th } from './elements'

const GRAVITE: Record<MesureFissure['gravite'], { libelle: string; conseil: string; classe: string }> = {
  microfissure: { libelle: 'Microfissure', conseil: 'à surveiller', classe: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  fissure: { libelle: 'Fissure', conseil: 'avis d’un professionnel', classe: 'bg-amber-50 text-amber-800 ring-amber-200' },
  lezarde: { libelle: 'Lézarde', conseil: 'expertise de structure', classe: 'bg-red-50 text-red-700 ring-red-200' },
}

const METHODE: Record<MesureFissure['methode'], string> = { ia: 'IA', manuelle: 'manuelle', exemple: 'exemple' }

const mm = (x: number) => `${x.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} mm`

function duree(jours: number): string {
  if (jours < 1) return 'le même jour'
  if (jours < 45) return `${Math.round(jours)} j`
  const mois = Math.round(jours / 30.4)
  return `${mois} mois`
}

interface LigneFissure {
  m: MesureFissure
  evolution: string
  alerte: boolean
}

/** Évolution de chaque mesure par rapport à la précédente au même endroit (alerte si +0,5 mm en 3 mois). */
export function suiviFissures(mesures: MesureFissure[]): LigneFissure[] {
  const tri = [...mesures].filter((m) => m && typeof m.largeurMm === 'number').sort((a, b) => String(a.date).localeCompare(String(b.date)))
  const precedente = new Map<string, MesureFissure>()
  return tri.map((m) => {
    const cle = m.emplacement || m.localisation || '?'
    const p = precedente.get(cle)
    precedente.set(cle, m)
    if (!p) return { m, evolution: 'première mesure', alerte: false }
    const delta = m.largeurMm - p.largeurMm
    const jours = (Date.parse(m.date) - Date.parse(p.date)) / 86400000
    const j = Number.isFinite(jours) ? Math.max(0, jours) : 0
    return {
      m,
      evolution: `${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${mm(Math.abs(delta))} en ${duree(j)}`,
      alerte: delta > 0.5 && j <= 92,
    }
  })
}

export function AnnexeFissures({ mesures, max = 6 }: { mesures: MesureFissure[]; max?: number }) {
  const lignes = suiviFissures(mesures)
  const visibles = lignes.slice(-max)
  const alertes = lignes.filter((l) => l.alerte).length
  return (
    <div className="kit-bloc">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-slate-300 bg-slate-50">
            <Th>Date</Th>
            <Th droite>Largeur</Th>
            <Th>Localisation</Th>
            <Th>Gravité</Th>
            <Th>Évolution</Th>
            <Th>Mesure</Th>
          </tr>
        </thead>
        <tbody className="text-[11px]">
          {visibles.map(({ m, evolution, alerte }) => {
            const g = GRAVITE[m.gravite] ?? GRAVITE.fissure
            return (
              <tr key={m.id} className="border-b border-slate-100">
                <Td dense className="whitespace-nowrap">
                  <span className="flex items-center gap-1.5">
                    {m.miniature && <img src={m.miniature} alt="" className="h-5 w-5 rounded object-cover ring-1 ring-slate-200" />}
                    {dateFr(m.date)}
                  </span>
                </Td>
                <Td dense droite className="font-semibold">
                  {mm(m.largeurMm)}
                </Td>
                <Td dense>{m.localisation || '—'}</Td>
                <Td dense>
                  <span className={cx('inline-block whitespace-nowrap rounded-full px-1.5 text-[10px] font-semibold ring-1 ring-inset', g.classe)}>{g.libelle}</span>
                  <span className="ml-1 text-[10px] text-slate-500">{g.conseil}</span>
                </Td>
                <Td dense className={cx('whitespace-nowrap', alerte && 'font-semibold text-red-700')}>
                  {alerte && <TriangleAlert size={12} className="mr-1 inline align-[-2px]" />}
                  {evolution}
                </Td>
                <Td dense className="text-slate-500">{METHODE[m.methode] ?? m.methode}</Td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="mt-1 text-[10px] leading-snug text-slate-500">
        {lignes.length > visibles.length ? `${lignes.length - visibles.length} mesure(s) plus ancienne(s) non affichée(s). ` : ''}
        {alertes > 0 ? `${alertes} alerte(s) : fissure élargie de plus de 0,5 mm en 3 mois. ` : ''}
        Scanner de fissures CasaScore (photo + pièce de monnaie pour l’échelle) : estimation automatique, qui ne remplace pas l’avis d’un expert en structure.
      </p>
    </div>
  )
}

const CLES_DATES: Partial<Record<string, 'ban' | 'georisques' | 'climat' | 'bdnb' | 'dvf'>> = {
  ban: 'ban',
  georisques: 'georisques',
  openmeteo: 'climat',
  bdnb: 'bdnb',
  dvf: 'dvf',
}

const NATURE: Record<'reel' | 'simule' | 'reference', { libelle: string; classe: string }> = {
  reel: { libelle: 'Donnée réelle', classe: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  simule: { libelle: 'Simulé', classe: 'bg-violet-50 text-violet-800 ring-violet-200' },
  reference: { libelle: 'Référence', classe: 'bg-slate-100 text-slate-700 ring-slate-200' },
}

function domaine(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function Sources({ donnees }: { donnees: DonneesReelles | null }) {
  const dates = donnees?.cache?.dates ?? {}
  return (
    <div className="kit-bloc">
      <ul className="grid gap-x-4 gap-y-2 sm:grid-cols-3 print:grid-cols-3">
        {SOURCES.map((s) => {
          const cle = CLES_DATES[s.id]
          const date = cle ? dates[cle] : undefined
          const n = NATURE[s.nature] ?? NATURE.reference
          const site = s.url ? domaine(s.url) : ''
          return (
            <li key={s.id} className="text-[10px] leading-snug">
              <span className="flex flex-wrap items-center gap-x-1.5">
                <strong className="text-[10.5px] text-slate-900">{s.nom}</strong>
                <span className={cx('rounded-full px-1.5 text-[9px] font-semibold leading-[14px] ring-1 ring-inset', n.classe)}>{n.libelle}</span>
              </span>
              <span className="block text-slate-600">
                {s.producteur}. {s.usage}
                {date ? ` (extraction du ${dateFr(date)})` : ''}
                {site ? ` · ${site}` : ''}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 border-t border-slate-200 pt-1.5 text-[9.5px] leading-snug text-slate-500">
        <strong className="text-slate-700">Coûts de l’inaction (page 2) : </strong>
        {CONSEQUENCES.map((k) => k.source).join(' ')}
      </p>
    </div>
  )
}
