/**
 * Suivi des fissures dans le temps (cahier § 8 bis, point 6) : une carte par emplacement avec la courbe
 * d'évolution, l'historique des mesures (miniature, date, largeur, méthode), la suppression d'une mesure,
 * l'alerte si la fissure s'élargit de plus de 0,5 mm en 3 mois, et le bouton de démonstration
 * « Ajouter une mesure 3 mois plus tard ».
 */
import { CalendarPlus, History, ImageOff, MapPin, Trash2, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { dateFr } from '../../format'
import type { MesureFissure } from '../../types'
import { Badge, Bouton, Card, cx } from '../../ui'
import CourbeEvolution from './CourbeEvolution'
import { dureeLisible, ecartMm, LIBELLES_METHODE, mm, ORIENTATIONS, type GroupeFissure } from './modele'
import { PastilleGravite } from './ResultatMesure'

function LigneMesure({ m, precedente, onSupprimer }: { m: MesureFissure; precedente: MesureFissure | null; onSupprimer: (id: string) => void }) {
  const [confirmer, setConfirmer] = useState(false)
  const delta = precedente ? m.largeurMm - precedente.largeurMm : null
  return (
    <li className="flex items-center gap-3 py-2.5">
      {m.miniature ? (
        <img src={m.miniature} alt={`Photo du ${dateFr(m.date)}`} className="h-12 w-16 shrink-0 rounded-lg object-cover ring-1 ring-slate-200" loading="lazy" />
      ) : (
        <span className="grid h-12 w-16 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400 ring-1 ring-slate-200">
          <ImageOff size={16} aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-display text-base font-bold tabular-nums text-slate-900">{mm(m.largeurMm)}</span>
          <PastilleGravite gravite={m.gravite} />
          {delta !== null && Math.abs(delta) >= 0.005 && (
            <span className={cx('text-xs font-semibold tabular-nums', delta > 0.5 ? 'text-red-700' : delta > 0 ? 'text-amber-700' : 'text-emerald-700')}>{ecartMm(delta)}</span>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {dateFr(m.date)} · {LIBELLES_METHODE[m.methode] ?? m.methode}
          {m.confiance != null ? ` (confiance ${Math.round(m.confiance * 100)} %)` : ''} · {ORIENTATIONS[m.orientation]?.libelle.toLowerCase() ?? m.orientation}
        </p>
      </div>
      {confirmer ? (
        <span className="flex shrink-0 items-center gap-1">
          <Bouton variante="danger" taille="sm" onClick={() => onSupprimer(m.id)} aria-label={`Confirmer la suppression de la mesure du ${dateFr(m.date)}`}>
            Supprimer
          </Bouton>
          <Bouton variante="fantome" taille="sm" onClick={() => setConfirmer(false)}>
            Annuler
          </Bouton>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmer(true)}
          className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          aria-label={`Supprimer la mesure du ${dateFr(m.date)} (${mm(m.largeurMm)})`}
          title="Supprimer cette mesure"
        >
          <Trash2 size={16} />
        </button>
      )}
    </li>
  )
}

export function CarteSuivi({
  groupe,
  onSupprimer,
  onDemo,
  large = false,
}: {
  groupe: GroupeFissure
  onSupprimer: (id: string) => void
  onDemo: (emplacement: string) => void
  /** Carte seule sur toute la largeur : courbe à gauche, historique à droite (grand écran). */
  large?: boolean
}) {
  const { alerte, derniere } = groupe
  const premiere = groupe.mesures[0]
  const evolution = groupe.mesures.length > 1 ? derniere.largeurMm - premiere.largeurMm : null
  return (
    <Card
      className={cx(alerte && 'ring-2 ring-red-300')}
      titre={
        <span className="flex items-center gap-1.5">
          <MapPin size={17} className="shrink-0 text-teal-600" aria-hidden />
          <span className="first-letter:uppercase">{groupe.libelle}</span>
        </span>
      }
      sousTitre={`${groupe.mesures.length} mesure${groupe.mesures.length > 1 ? 's' : ''}${
        evolution !== null ? ` · ${ecartMm(Math.round(evolution * 100) / 100)} depuis le ${dateFr(premiere.date)}` : ''
      }`}
      action={
        <span className="flex flex-col items-end gap-1">
          <span className="font-display text-xl font-bold tabular-nums text-slate-900">{mm(derniere.largeurMm)}</span>
          <PastilleGravite gravite={derniere.gravite} />
        </span>
      }
    >
      {alerte && (
        <div className="mb-3 flex gap-3 rounded-xl bg-red-600 p-3.5 text-white shadow-sm" role="alert">
          <TriangleAlert size={22} className="mt-0.5 shrink-0" aria-hidden />
          <div className="min-w-0 text-sm leading-relaxed">
            <p className="font-bold">Alerte : la fissure s’élargit.</p>
            <p>
              {ecartMm(Math.round(alerte.deltaMm * 100) / 100)} en {dureeLisible(alerte.jours)} (du {dateFr(alerte.de.date)} au {dateFr(alerte.a.date)}). Au-delà de
              0,5 mm en 3 mois, la structure bouge : faites venir un expert en structure et prévenez le syndic.
            </p>
          </div>
        </div>
      )}

      <div className={cx(large && 'lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-6')}>
        <div className="min-w-0">
          <CourbeEvolution mesures={groupe.mesures} alerte={alerte} libelle={groupe.libelle} />
          {groupe.mesures.length === 1 && (
            <p className="mt-1 text-xs text-slate-500">Une seule mesure pour l’instant : reprenez une photo au même endroit dans quelques semaines pour voir si la fissure bouge.</p>
          )}
        </div>

        <div className="min-w-0">
          <p className={cx('mt-3 text-xs font-semibold uppercase tracking-wider text-slate-500', large && 'lg:mt-0')}>Historique des mesures</p>
          <ul className="mt-1 divide-y divide-slate-100 border-t border-slate-100">
            {[...groupe.mesures].reverse().map((m) => {
              const i = groupe.mesures.indexOf(m)
              return <LigneMesure key={m.id} m={m} precedente={i > 0 ? groupe.mesures[i - 1] : null} onSupprimer={onSupprimer} />
            })}
          </ul>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <Bouton variante="secondaire" taille="sm" icone={<CalendarPlus size={15} />} onClick={() => onDemo(groupe.emplacement)}>
              Ajouter une mesure 3 mois plus tard (démo)
            </Bouton>
            <Badge ton="violet" title="Mesure simulée pour la démonstration">
              simulation
            </Badge>
          </div>
        </div>
      </div>
    </Card>
  )
}

export default function SuiviFissures({ groupes, onSupprimer, onDemo }: { groupes: GroupeFissure[]; onSupprimer: (id: string) => void; onDemo: (emplacement: string) => void }) {
  if (groupes.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-5 py-8 text-center">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-slate-500">
          <History size={20} aria-hidden />
        </span>
        <p className="font-semibold text-slate-800">Aucune fissure suivie pour l’instant</p>
        <p className="max-w-md text-sm text-slate-600">
          Chaque mesure enregistrée apparaît ici avec sa date, sa photo et sa courbe d’évolution. Pas de fissure sous la main ? Essayez avec une photo d’exemple.
        </p>
      </div>
    )
  }
  if (groupes.length === 1) return <CarteSuivi groupe={groupes[0]} onSupprimer={onSupprimer} onDemo={onDemo} large />
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {groupes.map((g) => (
        <CarteSuivi key={g.emplacement} groupe={g} onSupprimer={onSupprimer} onDemo={onDemo} />
      ))}
    </div>
  )
}
