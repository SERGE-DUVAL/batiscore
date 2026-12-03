/**
 * Le cœur émotionnel de l'espace locataires (cahier § 8) : la grande accroche personnalisée
 * (« Thomas, l'été dernier il a fait 31,3 °C dans votre logement. En 2050, ce sera 33,9 °C. »),
 * deux thermomètres animés sans / avec travaux, et le mini-jumeau 3D centré sur le logement.
 * Tous les chiffres viennent du moteur (accrocheLocataire → ficheLot).
 */
import { ArrowRight, Flame, MapPin, Sun } from 'lucide-react'
import { useState } from 'react'
import { libelleEtage, type AccrocheLocataire } from '../../argumentaires'
import { degres, ecartDegres } from '../../format'
import { lien } from '../../router'
import { Building3DLazy } from '../../three/Lazy3D'
import type { Immeuble, Lot, Provenance, SolutionId } from '../../types'
import { BadgeProvenance, cx, Segmented, Thermometre } from '../../ui'

/** Température extérieure maximale relevée (vraie donnée), si elle est connue pour l'adresse. */
export interface ReleveExterieur {
  tmax: number
  annee: string
  commune: string
  p: Provenance
}

type Periode = 'auj' | '2050'

const arrondi1 = (x: number) => Math.round(x * 10) / 10

/** Met en couleur les températures d'une phrase du moteur (la première en orange, les suivantes en rouge). */
function AccrocheSurlignee({ texte }: { texte: string }) {
  const morceaux = texte.split(/(\d+(?:,\d+)?\s°C)/)
  let n = 0
  return (
    <>
      {morceaux.map((m, i) => {
        if (i % 2 === 0) return <span key={i}>{m}</span>
        n++
        return (
          <span key={i} className={cx('whitespace-nowrap', n === 1 ? 'text-orange-600' : 'text-red-600')}>
            {m}
          </span>
        )
      })}
    </>
  )
}

/** Couleur du thermomètre « sans travaux » : orange, rouge au-delà de 33 °C (contraste AA en grand texte). */
function couleurChaleur(t: number): string {
  return t >= 33 ? '#B63C2F' : '#9B3D4A'
}

export default function HerosChaleur({
  b,
  lots,
  travaux,
  lot,
  accroche,
  avecGain,
  dehors,
}: {
  b: Immeuble
  lots: Lot[]
  travaux: SolutionId[]
  lot: Lot
  accroche: AccrocheLocataire
  avecGain: boolean
  dehors: ReleveExterieur | null
}) {
  const [periode, setPeriode] = useState<Periode>('auj')
  const [apres3D, setApres3D] = useState(false)
  const sans = periode === 'auj' ? accroche.avant : accroche.en2050
  const avec = periode === 'auj' ? accroche.apres : accroche.apres2050
  const ecart = arrondi1(avec) - arrondi1(sans)

  return (
    <section
      className="overflow-hidden rounded-3xl bg-gradient-to-br from-orange-50 via-amber-50/70 to-white shadow-carte ring-1 ring-orange-200/60"
      aria-label={`La chaleur dans le logement ${lot.numero}`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)]">
        <div className="min-w-0 p-5 sm:p-8">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-orange-800 ring-1 ring-inset ring-orange-200">
            <Flame size={14} aria-hidden /> Votre logement · {lot.numero} · {libelleEtage(lot.etage)}
          </p>
          <h2 className="mt-4 font-display text-[27px] font-bold leading-[1.18] text-slate-900 sm:text-4xl sm:leading-[1.15] xl:text-[42px]">
            <AccrocheSurlignee texte={accroche.texte} />
          </h2>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-700 sm:text-base">
            {avecGain ? (
              <>
                Avec les travaux de la copropriété, votre logement resterait à{' '}
                <strong className="whitespace-nowrap font-semibold text-teal-700">{degres(accroche.apres)}</strong> dans la même canicule, et à{' '}
                <strong className="whitespace-nowrap font-semibold text-teal-700">{degres(accroche.apres2050)}</strong> en 2050.
              </>
            ) : (
              <>
                Aucun travail collectif n’est encore retenu par la copropriété : sans travaux, rien ne change.{' '}
                <a href={lien('plan')} className="font-semibold text-teal-700 underline underline-offset-2">
                  Voir le plan de travaux
                </a>
              </>
            )}
          </p>
          {dehors && (
            <div className="mt-3 text-sm text-slate-600">
              <p className="flex items-start gap-2">
                <Sun size={16} className="mt-0.5 shrink-0 text-orange-600" aria-hidden />
                <span>
                  Dehors, à {dehors.commune}, le thermomètre est monté jusqu’à{' '}
                  <strong className="font-semibold text-slate-800">{degres(dehors.tmax)}</strong> en {dehors.annee}.
                </span>
              </p>
              <BadgeProvenance p={dehors.p} className="mt-1.5 sm:ml-6" />
            </div>
          )}

          {/* Les deux thermomètres */}
          <div className="mt-6 rounded-2xl bg-white/85 p-4 shadow-sm ring-1 ring-orange-100 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-800">Chez vous, en pleine canicule</p>
              <Segmented
                ariaLabel="Période affichée par les thermomètres"
                taille="sm"
                valeur={periode}
                onChange={setPeriode}
                options={[
                  { valeur: 'auj', libelle: 'Aujourd’hui' },
                  { valeur: '2050', libelle: 'En 2050' },
                ]}
              />
            </div>
            <div className="mt-4 flex items-end justify-center gap-3 sm:gap-8">
              <Thermometre valeur={sans} libelle="Sans travaux" couleur={couleurChaleur(sans)} hauteur={170} />
              {avecGain ? (
                <>
                  <div className="flex flex-col items-center gap-1.5 self-center pb-10">
                    <ArrowRight size={22} className="text-slate-400" aria-hidden />
                    <span className="whitespace-nowrap rounded-full bg-teal-600 px-2.5 py-1 font-display text-sm font-bold text-white shadow-sm">
                      {ecartDegres(ecart)}
                    </span>
                  </div>
                  <Thermometre valeur={avec} libelle="Avec les travaux" couleur="#2F5079" hauteur={170} />
                </>
              ) : (
                <p className="max-w-[11rem] self-center pb-10 text-sm text-slate-600">Le thermomètre « avec travaux » apparaîtra dès qu’un plan sera retenu.</p>
              )}
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
              <span className="font-semibold">Calcul CasaScore à partir de :</span>
              <span className="inline-flex items-center gap-1">
                projections climatiques <BadgeProvenance p={b.provenance?.jours35} compact />
              </span>
              <span className="inline-flex items-center gap-1">
                îlot de chaleur <BadgeProvenance p={b.provenance?.ilotChaleur} compact />
              </span>
            </p>
          </div>
        </div>

        {/* Mini-jumeau 3D, centré sur le logement */}
        <div className="relative min-w-0 bg-gradient-to-b from-sky-100 via-orange-50 to-orange-100 lg:min-h-[460px]">
          <Building3DLazy
            mini
            focusLot={lot.id}
            lotSelectionne={lot.id}
            immeuble={b}
            lots={lots}
            travaux={travaux}
            scenario="canicule"
            annee={periode === '2050' ? 2050 : 2025}
            apresTravaux={avecGain && apres3D}
            afficherValeurs={false}
            rotationAuto
            className="h-[300px] w-full sm:h-[360px] lg:absolute lg:inset-0 lg:h-full"
          />
          <p className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200">
            <MapPin size={13} className="text-orange-600" aria-hidden /> Votre logement : {lot.numero}
          </p>
          {avecGain && (
            <div className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2">
              <Segmented
                ariaLabel="Immeuble affiché"
                taille="sm"
                sombre
                valeur={apres3D ? 'avec' : 'sans'}
                onChange={(v) => setApres3D(v === 'avec')}
                options={[
                  { valeur: 'sans', libelle: 'Sans travaux' },
                  { valeur: 'avec', libelle: 'Avec travaux' },
                ]}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
