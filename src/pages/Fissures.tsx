/**
 * Scanner de fissures par IA (cahier § 8 bis, § 7 point 12, critère n° 10).
 * Une photo + une pièce de monnaie → largeur estimée, classement, suivi dans le temps, alerte d'évolution.
 * Marche avec l'IA (clé ANTHROPIC_API_KEY côté serveur) et sans elle (mesure manuelle en 4 clics).
 * Accessible depuis le Diagnostic (« Affiner mon score ») et depuis la 3D en mode sécheresse.
 */
import { ArrowRight, Eye, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { ajouterMesureDemo, supprimerMesure, synchroniserAffinage } from '../components/fissures/actions'
import EffetsFissures from '../components/fissures/EffetsFissures'
import { GRAVITES, groupesParEmplacement, mesuresValides, type Gravite } from '../components/fissures/modele'
import Scanner from '../components/fissures/Scanner'
import SuiviFissures from '../components/fissures/SuiviFissures'
import { lien } from '../router'
import { useBatiScore } from '../store'
import { Card, cx, DEFINITIONS, EnTetePage, InfoBulle, LienBouton, Section } from '../ui'

const MESSAGE_EXPERT = 'Estimation automatique, qui ne remplace pas l’avis d’un expert en structure.'

const CLASSES: Array<{ g: Gravite; seuil: string; icone: typeof Eye }> = [
  { g: 'microfissure', seuil: 'moins de 0,2 mm', icone: Eye },
  { g: 'fissure', seuil: 'de 0,2 à 2 mm', icone: ShieldAlert },
  { g: 'lezarde', seuil: 'plus de 2 mm', icone: TriangleAlert },
]

export default function Fissures() {
  const brutes = useBatiScore((s) => s.mesuresFissures)
  const mesures = useMemo(() => mesuresValides(brutes), [brutes])
  const groupes = useMemo(() => groupesParEmplacement(mesures), [mesures])
  const alertes = groupes.filter((g) => g.alerte).length
  const suivi = useRef<HTMLElement>(null)

  // Les mesures déjà enregistrées comptent dans le diagnostic, même après un changement d'adresse
  // (qui remet les précisions à zéro) : on les réapplique à l'ouverture de l'écran.
  useEffect(() => {
    if (mesuresValides(useBatiScore.getState().mesuresFissures).length > 0) synchroniserAffinage()
  }, [])

  return (
    <div>
      <EnTetePage
        surTitre="Scanner de fissures · IA"
        titre="Mesurez une fissure avec une simple photo"
        sousTitre={
          <>
            Posez une pièce de monnaie à côté, prenez la photo : CasaScore estime la largeur, la classe, et suit son évolution. Utile dans les zones à sol argileux{' '}
            <InfoBulle texte={DEFINITIONS.rga} />, où les sécheresses fissurent les murs.
          </>
        }
        actions={
          <LienBouton href={lien('diagnostic')} variante="secondaire" iconeDroite={<ArrowRight size={16} />}>
            Retour au diagnostic
          </LienBouton>
        }
      />

      {/* Message toujours visible (cahier § 8 bis) : rappel en tête, puis bandeau collé en bas de l'écran */}
      <p className="mb-4 flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 ring-1 ring-inset ring-amber-200">
        <ShieldCheck size={18} className="mt-px shrink-0" aria-hidden />
        {MESSAGE_EXPERT}
      </p>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <Scanner onVoirSuivi={() => suivi.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />

        <aside className="grid content-start gap-4">
          <Card titre="Comment lire le résultat" sousTitre="Classement selon la largeur (l’ouverture) de la fissure">
            <ul className="space-y-3">
              {CLASSES.map(({ g, seuil, icone: Icone }) => {
                const c = GRAVITES[g]
                return (
                  <li key={g} className="flex items-start gap-3">
                    <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1 ring-inset', c.clair, c.texte, c.anneau)} aria-hidden>
                      <Icone size={17} />
                    </span>
                    <span className="min-w-0 text-sm">
                      <span className="flex flex-wrap items-baseline gap-x-1.5">
                        <strong className="text-slate-900">{c.libelle}</strong>
                        <span className="text-xs font-semibold text-slate-500">{seuil}</span>
                      </span>
                      <span className={cx('block font-semibold', c.texte)}>{c.conseil}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
            <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-900 ring-1 ring-inset ring-red-200">
              <strong>Alerte d’évolution :</strong> si une fissure s’élargit de plus de 0,5 mm en 3 mois, la structure bouge. Faites venir un expert.
            </p>
          </Card>
          <Card titre="Le bon réflexe" sousTitre="Gratuit, et utile pour l’assurance">
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              <li>Photographiez et datez chaque fissure, toujours au même endroit.</li>
              <li>Recommencez tous les 1 à 3 mois, et après chaque été sec.</li>
              <li>
                En cas de sécheresse reconnue (arrêté CatNat <InfoBulle texte={DEFINITIONS.catnat} />), ces photos datées aident à être indemnisé.
              </li>
            </ul>
          </Card>
        </aside>
      </div>

      <Section
        id="suivi-fissures"
        titre={
          <span className="flex flex-wrap items-center gap-2">
            Suivi dans le temps
            {alertes > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
                <TriangleAlert size={13} aria-hidden /> {alertes} alerte{alertes > 1 ? 's' : ''}
              </span>
            )}
          </span>
        }
        sousTitre="Chaque mesure est datée et rangée par emplacement. La courbe montre si la fissure s’élargit."
        className="scroll-mt-20"
      >
        <section ref={suivi} className="scroll-mt-24">
          <SuiviFissures groupes={groupes} onSupprimer={supprimerMesure} onDemo={(e) => ajouterMesureDemo(e)} />
        </section>
      </Section>

      <Section titre="Ce que vos mesures changent" sousTitre="Automatiquement, dans tout CasaScore.">
        <EffetsFissures nbMesures={mesures.length} />
      </Section>

      <div className="no-print pointer-events-none sticky bottom-3 z-30 mt-8 flex justify-center px-2">
        <p className="flex items-center gap-2 rounded-2xl bg-slate-900/95 px-4 py-2 text-center text-xs font-semibold text-white shadow-flottant sm:rounded-full sm:text-[13px]" role="note">
          <ShieldCheck size={15} className="shrink-0 text-amber-300" aria-hidden />
          {MESSAGE_EXPERT}
        </p>
      </div>
    </div>
  )
}
