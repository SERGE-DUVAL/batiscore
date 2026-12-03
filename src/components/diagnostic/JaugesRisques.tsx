/**
 * Les 4 jauges de risque du diagnostic (cahier § 5.2 et § 7.3) : canicule, grand froid, fissures, orage.
 * Chaque jauge mène au jumeau 3D dans le scénario correspondant.
 */
import { ArrowRight, BrickWall, CloudLightning, Flame, Snowflake, type LucideIcon } from 'lucide-react'
import { HYPOTHESES, niveauRisque } from '../../engine'
import { naviguer } from '../../router'
import { useBatiScore } from '../../store'
import type { Immeuble, Risques, Scenario } from '../../types'
import { Jauge } from '../../ui'

const JAUGES: Array<{ cle: keyof Risques; scenario: Scenario; libelle: string; icone: LucideIcon; teinte: string }> = [
  { cle: 'chaleur', scenario: 'canicule', libelle: 'Canicule', icone: Flame, teinte: 'text-orange-600' },
  { cle: 'froid', scenario: 'froid', libelle: 'Grand froid', icone: Snowflake, teinte: 'text-glacier-600' },
  { cle: 'secheresse', scenario: 'secheresse', libelle: 'Fissures', icone: BrickWall, teinte: 'text-amber-800' },
  { cle: 'orage', scenario: 'orage', libelle: 'Orage / grêle', icone: CloudLightning, teinte: 'text-indigo-600' },
]

/** Couleur de texte lisible (contraste AA sur fond blanc) pour le niveau d'un risque, mêmes seuils que les jauges. */
export function couleurTexteRisque(v: number): string {
  return v < 30 ? '#2F6B47' : v < 55 ? '#8B631C' : v < 75 ? '#A8561F' : '#963126'
}

/** Pourquoi ce risque, en une phrase simple, d'après les caractéristiques de l'immeuble. */
function raison(cle: keyof Risques, b: Immeuble): string {
  switch (cle) {
    case 'chaleur':
      return b.toit.sombre && b.toit.isolation < HYPOTHESES.seuilToitIsole
        ? 'Toit sombre peu isolé : la chaleur s’accumule sous le toit.'
        : !b.protectionsSolaires
          ? 'Façade sud sans protection : le soleil entre directement.'
          : 'Îlot de chaleur et étés plus chauds.'
    case 'froid':
      return !b.colonnesCalorifugees
        ? 'Colonnes d’eau non isolées : elles peuvent geler.'
        : b.toit.isolation < HYPOTHESES.seuilToitIsole
          ? 'Toit peu isolé : la chaleur s’échappe l’hiver.'
          : 'Bâtiment plutôt bien protégé du froid.'
    case 'secheresse':
      return `Sol argileux (aléa ${b.argile})${b.fissuresExistantes ? ' et fissures déjà visibles' : ''} : il se rétracte en sécheresse.`
    case 'orage':
      return b.toit.bitume ? 'Étanchéité bitumée fragile face aux chocs thermiques et à la grêle.' : 'Pluies plus intenses : toit et évacuations sollicités.'
  }
}

export default function JaugesRisques({ r, b }: { r: Risques; b: Immeuble }) {
  const setScenario = useBatiScore((s) => s.setScenario)
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {JAUGES.map((j) => {
        const v = r[j.cle]
        const Icone = j.icone
        const niveau = niveauRisque(v)
        return (
          <div key={j.cle} className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-3 shadow-carte sm:p-4">
            <Jauge
              valeur={v}
              libelle={j.libelle}
              icone={<Icone size={16} className={j.teinte} aria-hidden />}
              taille={132}
              sousTexte={
                <span className="font-semibold" style={{ color: couleurTexteRisque(v) }}>
                  Risque {niveau}
                </span>
              }
            />
            <p className="mt-2 hidden text-center text-xs leading-snug text-slate-500 sm:block">{raison(j.cle, b)}</p>
            <button
              type="button"
              onClick={() => {
                setScenario(j.scenario)
                naviguer('jumeau')
              }}
              className="mt-auto inline-flex items-center justify-center gap-1 self-center rounded-lg px-2 pt-2.5 text-xs font-semibold text-teal-700 transition hover:text-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              Voir en 3D <ArrowRight size={13} aria-hidden />
            </button>
          </div>
        )
      })}
    </div>
  )
}
