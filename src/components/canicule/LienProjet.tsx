/**
 * Lien avec le projet de travaux (cahier § 8 ter) : « Avec les travaux, M. Bernard aurait 30 °C au lieu
 * de 38 °C » (canicule de 2050, avant / après le plan). Un argument pour l'assemblée générale.
 */
import { ArrowRight, Vote } from 'lucide-react'
import { tempCanicule } from '../../engine'
import { lien } from '../../router'
import type { Immeuble, Lot, SolutionId } from '../../types'
import { Estimation, LienBouton, Thermometre } from '../../ui'
import { estPluriel, habitant, insecable } from './modele'

export default function LienProjet({ b, lot, travaux, planPropose }: { b: Immeuble; lot: Lot; travaux: SolutionId[]; planPropose: boolean }) {
  const avant = tempCanicule(b, lot, 2050)
  const apres = tempCanicule(b, lot, 2050, travaux)
  const gain = avant - apres
  const qui = insecable(habitant(lot))
  const aurait = estPluriel(qui) ? 'auraient' : 'aurait'

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-carte">
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-orange-700">Canicule de 2050 · {lot.numero}</p>
          <h3 className="mt-1 font-display text-2xl font-bold leading-tight text-slate-900 sm:text-[26px]">
            Avec les travaux, {qui} {aurait} {Math.round(apres)} °C au lieu de {Math.round(avant)} °C.
          </h3>
          <p className="mt-2 text-[15px] text-slate-600">
            {gain >= 0.5 ? (
              <>
                {Math.round(gain)} °C de moins chez {qui}, pendant les canicules de 2050, plus fréquentes qu’aujourd’hui.{' '}
              </>
            ) : (
              <>Le plan actuel change peu la chaleur chez {qui} : ajoutez des protections contre le soleil. </>
            )}
            Protéger les voisins fragiles, c’est un argument fort pour voter les travaux en assemblée générale.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {planPropose ? 'Plan proposé par CasaScore. ' : 'Plan de travaux retenu. '}Températures dans le logement pendant une canicule, climat de 2050.{' '}
            <Estimation />
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <LienBouton href={lien('plan')} iconeDroite={<ArrowRight size={16} />}>
              Voir le plan de travaux
            </LienBouton>
            <LienBouton href={lien('kit-ag')} variante="secondaire" icone={<Vote size={16} />}>
              Préparer l’AG
            </LienBouton>
          </div>
        </div>
        <div className="flex items-end justify-center gap-6 bg-gradient-to-br from-orange-50 via-amber-50 to-teal-50 px-6 py-5 sm:gap-10">
          <Thermometre valeur={avant} min={20} max={42} libelle="Sans travaux" hauteur={170} />
          <Thermometre valeur={apres} min={20} max={42} libelle="Avec le plan" hauteur={170} />
        </div>
      </div>
    </div>
  )
}
