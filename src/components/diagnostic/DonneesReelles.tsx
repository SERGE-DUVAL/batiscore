/**
 * Panneau « Données réelles de l'adresse » (cahier § 4 bis et critère n° 9) : interrupteur « Calculer avec les
 * données réelles » (adresses de démo), état du chargement, sources indisponibles (cache ou simulé) et cartes
 * argile, CatNat, climat CMIP6, BDNB et DVF, chacune avec sa source et sa date.
 */
import { Database, Info, MapPin, TriangleAlert } from 'lucide-react'
import { useMemo } from 'react'
import type { EtapeChargement } from '../../donnees/charger'
import { immeubleEffectif } from '../../donnees/fusion'
import { appliquerAffinage, lettre, scoreGlobal } from '../../engine'
import { jjmm, nombre } from '../../format'
import { useBatiScore } from '../../store'
import type { Annee, Immeuble } from '../../types'
import { BadgeProvenance, cx, Encadre, Interrupteur, PastilleLettre } from '../../ui'
import { BadgeEtatSource } from './BadgeEtatSource'
import { CarteArgile, CarteBatiment, CarteCatnat, CarteClimat, CartePrix } from './CartesDonnees'

const ETAPES_LIBELLES: Array<{ cle: EtapeChargement; libelle: string }> = [
  { cle: 'adresse', libelle: 'Adresse' },
  { cle: 'georisques', libelle: 'Géorisques' },
  { cle: 'climat', libelle: 'Climat CMIP6' },
  { cle: 'batiment', libelle: 'BDNB' },
  { cle: 'prix', libelle: 'DVF' },
]

export default function DonneesReelles({ b, base, annee }: { b: Immeuble; base: Immeuble; annee: Annee }) {
  const donnees = useBatiScore((s) => s.donnees)
  const chargement = useBatiScore((s) => s.chargement)
  const etapes = useBatiScore((s) => s.etapes)
  const connue = useBatiScore((s) => s.connue)
  const utiliserReel = useBatiScore((s) => s.utiliserReel)
  const setUtiliserReel = useBatiScore((s) => s.setUtiliserReel)
  const saisie = useBatiScore((s) => s.saisie)
  const affinage = useBatiScore((s) => s.affinage)

  const enCours = !donnees
  const indisponibles = donnees?.indisponibles ?? []
  const dateCache = donnees?.cache?.date_extraction ?? null

  // Score de l'année choisie avec les valeurs de démo, puis avec les vraies données (adresses de démo seulement).
  const comparaison = useMemo(() => {
    if (!connue || !donnees) return null
    const calcul = (reel: boolean) =>
      scoreGlobal(appliquerAffinage(immeubleEffectif(base, donnees, { utiliserReel: reel, connue, saisie }), affinage), annee)
    return { demo: calcul(false), reel: calcul(true) }
  }, [connue, donnees, base, saisie, affinage, annee])

  const montrerDemo = connue && !utiliserReel
  const adresse = donnees?.adresse ?? null

  return (
    <section id="donnees-reelles" className="scroll-mt-24" aria-labelledby="titre-donnees-reelles">
      <div>
        <h2 id="titre-donnees-reelles" className="flex items-center gap-2 font-display text-xl font-bold text-slate-900">
          <Database size={20} className="text-teal-600" aria-hidden /> Données réelles de l’adresse
        </h2>
        <p className="mt-1 text-sm text-slate-600">Ce que disent les bases publiques sur cet immeuble et son quartier.</p>
        {adresse && (
          <p
            className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-white py-1 pl-2.5 pr-1.5 text-xs text-slate-600 ring-1 ring-inset ring-slate-200"
            title={`Coordonnées : ${nombre(adresse.lat, 5)}, ${nombre(adresse.lon, 5)}`}
          >
            <MapPin size={13} className="shrink-0 text-teal-600" aria-hidden />
            <span className="truncate">
              <span className="hidden sm:inline">Adresse géocodée : </span>
              <span className="font-semibold text-slate-800">{adresse.label}</span>
            </span>
            <BadgeProvenance p={b.provenance?.adresse} compact className="shrink-0" />
          </p>
        )}
      </div>

      {/* Interrupteur et comparaison des scores */}
      {connue ? (
        <div className="mt-4 rounded-2xl bg-gradient-to-br from-teal-50 via-white to-white p-4 ring-1 ring-inset ring-teal-200 sm:p-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="max-w-xl">
              <Interrupteur
                actif={utiliserReel}
                onChange={setUtiliserReel}
                libelle="Calculer avec les données réelles"
                description={
                  utiliserReel
                    ? 'Activé : l’argile, le climat futur et le prix au m² viennent des vraies données publiques de l’adresse.'
                    : 'Désactivé : le score utilise les valeurs du scénario de démonstration.'
                }
              />
              <p className="mt-3 flex gap-1.5 text-xs leading-relaxed text-slate-600">
                <Info size={14} className="mt-px shrink-0 text-teal-600" aria-hidden />
                <span>
                  L’immeuble de démo est fictif : il est placé à une vraie adresse pour interroger les vraies données publiques (la BDNB y
                  décrit un autre bâtiment réel). Toit, façades et logements restent ceux du scénario.
                </span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:min-w-[22rem]" aria-live="polite">
              <ScoreCompare titre="Scénario de démo" score={comparaison?.demo ?? null} actif={!utiliserReel} annee={annee} />
              <ScoreCompare titre="Données réelles" score={comparaison?.reel ?? null} actif={utiliserReel} annee={annee} />
            </div>
          </div>
        </div>
      ) : (
        <Encadre ton="info" icone={<Info size={18} />} titre="Adresse hors démonstration" className="mt-4">
          Les vraies données publiques sont toujours utilisées pour cette adresse. Ce qui manque (ensoleillement, îlot de chaleur,
          sinistres, structure de l’immeuble) vient d’un immeuble type et porte le badge « Simulé ».
        </Encadre>
      )}

      {/* Chargement en cours */}
      {enCours && (
        <div className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-inset ring-slate-200" role="status">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" aria-hidden />
            Interrogation des sources publiques… {chargement === 'inactif' ? '' : 'Le diagnostic se met à jour dès leur réponse.'}
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {ETAPES_LIBELLES.map((e) => (
              <li key={e.cle} className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                {e.libelle} <BadgeEtatSource etat={etapes[e.cle]} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Sources qui n'ont pas répondu */}
      {!enCours && indisponibles.length > 0 && (
        <Encadre ton="attention" icone={<TriangleAlert size={18} />} titre="Certaines sources n’ont pas répondu" className="mt-4">
          {indisponibles.join(', ')} :{' '}
          {connue && dateCache ? (
            <>
              BatiScore utilise leurs vraies données <strong>en cache du {jjmm(dateCache)}</strong>, enregistrées lors de la préparation de la
              démo.
            </>
          ) : (
            <>BatiScore utilise à la place des valeurs simulées, signalées par le badge « Simulé ».</>
          )}
        </Encadre>
      )}

      <div className="mt-4 grid grid-flow-dense gap-4 md:grid-cols-2">
        <CarteArgile g={donnees?.georisques ?? null} enCours={enCours} base={base} montrerDemo={montrerDemo} />
        <CarteCatnat g={donnees?.georisques ?? null} commune={b.commune} enCours={enCours} />
        <CarteClimat
          climat={donnees?.climat ?? null}
          annee={annee}
          base={base}
          montrerDemo={montrerDemo}
          enCours={enCours}
          className="md:col-span-2"
        />
        <CarteBatiment bat={donnees?.batiment ?? null} connue={connue} enCours={enCours} />
        <CartePrix dvf={donnees?.dvf ?? null} b={b} enCours={enCours} />
      </div>
    </section>
  )
}

function ScoreCompare({ titre, score, actif, annee }: { titre: string; score: number | null; actif: boolean; annee: Annee }) {
  return (
    <div
      className={cx(
        'rounded-xl p-2.5 transition sm:p-3',
        actif ? 'bg-white shadow-sm ring-2 ring-teal-500' : 'bg-white/60 ring-1 ring-inset ring-slate-200',
      )}
    >
      <p className={cx('text-[11px] font-semibold uppercase tracking-wide', actif ? 'text-teal-800' : 'text-slate-500')}>
        {titre}
        {actif && <span className="sr-only"> (utilisé)</span>}
      </p>
      <div className="mt-1.5 flex items-center gap-2">
        {score === null ? (
          <span className="text-sm text-slate-500">chargement…</span>
        ) : (
          <>
            <PastilleLettre lettre={lettre(score)} taille={30} />
            <span className="font-display text-xl font-bold tabular-nums text-slate-900">{nombre(score, 1)}</span>
            <span className="text-xs text-slate-500">en {annee}</span>
          </>
        )}
      </div>
    </div>
  )
}
