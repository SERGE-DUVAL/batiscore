/**
 * Seuils d'alerte canicule, modifiables (cahier § 8 ter) : par défaut ceux de Paris et de la petite
 * couronne (21 °C la nuit, 31 °C le jour, 3 jours de suite). Ils changent selon le département.
 */
import { RotateCcw, SlidersHorizontal } from 'lucide-react'
import { dateLongue } from '../../format'
import type { Episode } from '../../hooks'
import { useBatiScore } from '../../store'
import { Card, Curseur } from '../../ui'
import { SEUILS_PARIS, temp } from './modele'

export default function Seuils({ episode, avecPrevisions }: { episode: Episode | null; avecPrevisions: boolean }) {
  const seuils = useBatiScore((s) => s.seuilsCanicule)
  const setSeuils = useBatiScore((s) => s.setSeuilsCanicule)
  const parDefaut = seuils.tmin === SEUILS_PARIS.tmin && seuils.tmax === SEUILS_PARIS.tmax && seuils.jours === SEUILS_PARIS.jours

  return (
    <Card
      titre="Seuils d’alerte"
      sousTitre="Paris et petite couronne. Modifiable selon le département."
      icone={<SlidersHorizontal size={19} />}
      action={
        !parDefaut ? (
          <button
            type="button"
            onClick={() => setSeuils({ ...SEUILS_PARIS })}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <RotateCcw size={13} aria-hidden /> Paris
          </button>
        ) : null
      }
    >
      <div className="space-y-4">
        <Curseur
          libelle="Nuit : minimale d’au moins"
          min={16}
          max={26}
          pas={0.5}
          valeur={seuils.tmin}
          onChange={(v) => setSeuils({ tmin: v })}
          format={temp}
        />
        <Curseur
          libelle="Jour : maximale d’au moins"
          min={26}
          max={40}
          pas={0.5}
          valeur={seuils.tmax}
          onChange={(v) => setSeuils({ tmax: v })}
          format={temp}
        />
        <Curseur
          libelle="Pendant au moins"
          min={1}
          max={5}
          valeur={seuils.jours}
          onChange={(v) => setSeuils({ jours: v })}
          format={(v) => `${v} jour${v > 1 ? 's' : ''} de suite`}
        />
      </div>
      <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-inset ring-slate-200" aria-live="polite">
        {!avecPrevisions ? (
          'Les seuils s’appliqueront dès que les prévisions seront disponibles.'
        ) : episode ? (
          <>
            Avec ces seuils : <strong className="text-red-700">canicule</strong> du {dateLongue(episode.debut)} au {dateLongue(episode.fin)}.
          </>
        ) : (
          <>
            Avec ces seuils : <strong className="text-emerald-700">pas de canicule</strong> dans les 7 jours.
          </>
        )}
      </p>
      <p className="mt-2 text-xs text-slate-500">
        Météo-France compare aux seuils la moyenne des températures sur 3 jours. Ici, pour faire simple, chaque jour est comparé aux seuils.
      </p>
    </Card>
  )
}
