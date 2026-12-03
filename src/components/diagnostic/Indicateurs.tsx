/**
 * Indicateurs du diagnostic (cahier § 7.3) : jours > 35 °C, nuits > 20 °C, jours de gel (par échéance, avec leur
 * provenance), température maximale au dernier étage, heures de surchauffe et sinistres du quartier (simulé).
 */
import { Clock, Moon, ShieldCheck, Snowflake, Sun, ThermometerSun } from 'lucide-react'
import { ANNEES } from '../../data'
import type { SyntheseImmeuble } from '../../engine'
import { degres, nombre } from '../../format'
import type { Annee, Immeuble, ParAnnee } from '../../types'
import { Montant, Stat } from '../../ui'

/** « 2025 : 6 · 2030 : 11 · 2050 : 24 », l'année choisie en gras. */
function Tendance({ v, annee }: { v: ParAnnee<number>; annee: Annee }) {
  return (
    <span className="tabular-nums">
      {ANNEES.map((an, i) => (
        <span key={an}>
          {i > 0 && <span className="text-slate-300"> · </span>}
          <span className={an === annee ? 'font-semibold text-slate-700' : undefined}>
            {an} : {nombre(v[an], 1)}
          </span>
        </span>
      ))}
    </span>
  )
}

export default function Indicateurs({ b, annee, synthese }: { b: Immeuble; annee: Annee; synthese: SyntheseImmeuble }) {
  const p = b.provenance ?? {}
  const tMax = synthese.tempMaxDernierEtage[annee]
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:gap-4">
      <Stat
        libelle="Jours > 35 °C"
        icone={<Sun size={14} className="text-orange-500" aria-hidden />}
        valeur={nombre(b.jours35[annee], 1)}
        ton="chaud"
        detail={<Tendance v={b.jours35} annee={annee} />}
        provenance={p.jours35 ?? null}
      />
      <Stat
        libelle="Nuits > 20 °C"
        icone={<Moon size={14} className="text-orange-500" aria-hidden />}
        valeur={nombre(b.nuits20[annee], 1)}
        ton="chaud"
        detail={<Tendance v={b.nuits20} annee={annee} />}
        provenance={p.nuits20 ?? null}
      />
      <Stat
        libelle="Jours de gel"
        icone={<Snowflake size={14} className="text-glacier-500" aria-hidden />}
        valeur={nombre(b.joursGel[annee], 1)}
        ton="froid"
        detail={<Tendance v={b.joursGel} annee={annee} />}
        provenance={p.joursGel ?? null}
      />
      <Stat
        libelle="Max. au dernier étage"
        icone={<ThermometerSun size={14} className="text-red-500" aria-hidden />}
        valeur={degres(tMax)}
        ton={tMax >= 35 ? 'alerte' : 'chaud'}
        detail={`en canicule ${annee}, sans travaux · calcul CasaScore`}
      />
      <Stat
        libelle="Heures de surchauffe"
        icone={<Clock size={14} className="text-orange-500" aria-hidden />}
        valeur={`${nombre(synthese.heuresSurchauffeMax)} h`}
        ton="chaud"
        detail="par été au-dessus de 26 °C, logement le plus chaud · calcul CasaScore"
      />
      <Stat
        libelle="Sinistres du quartier"
        icone={<ShieldCheck size={14} className="text-slate-500" aria-hidden />}
        valeur={
          <span className="text-xl leading-none sm:text-2xl sm:leading-none">
            <Montant valeur={b.sinistresQuartier} />
          </span>
        }
        detail="coût moyen par an · assureur, données anonymisées"
        provenance={p.sinistresQuartier ?? null}
      />
    </div>
  )
}
