/**
 * Écran « Après travaux » (cahier § 7 point 11 et § 5.6) :
 * - l'animation du score D → B (échelle A–E qui glisse de lettre en lettre) ;
 * - « Votre prime d'assurance reste stable », avec les sinistres évités côté assureur ;
 * - l'impact : °C gagnés au dernier étage, heures de surchauffe évitées, sinistres évités, économies de chauffage ;
 * - les thermomètres avant / après et le mini-jumeau 3D où les travaux se voient (§ 6.4) ;
 * - ce qui a été fait, un message à partager et le lien vers le kit AG.
 * Tous les chiffres viennent du moteur de calcul (src/engine.ts) ; chaque montant porte la mention « estimation ».
 */
import { ArrowLeft, Clock3, FileText, PiggyBank, RotateCcw, ShieldCheck, ThermometerSun } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CarteThermometres, Carte3D, CartePartage, CartePrime, EcartAnime, TravauxRealises, TuileImpact } from '../components/plan/Apres'
import { CORRECTIF_ESTIMATION, MontantAnime, NombreAnime, nomCourt, PassageLettres, texteMontant } from '../components/plan/communs'
import { EchelleGlissante } from '../components/plan/EchelleGlissante'
import { adresseComplete } from '../data'
import {
  bilanAssureur,
  COULEURS_LETTRES,
  estDernierEtage,
  ficheLot,
  heuresSurchauffe,
  HYPOTHESES,
  LETTRES,
  lettre,
  lettreImmeuble,
  phraseAvenir,
  scoreGlobal,
  syntheseImmeuble,
  tempCanicule,
} from '../engine'
import { degres, ecartDegres, nombre } from '../format'
import { useImmeuble } from '../hooks'
import { lien } from '../router'
import { lotMaya, useBatiScore } from '../store'
import { BadgeProvenance, Bouton, EnTetePage, Encadre, Estimation, LienBouton, Section } from '../ui'

export default function ApresTravaux() {
  const { b, lots: lotsBruts, travaux } = useImmeuble()
  const lots = useMemo(() => lotsBruts ?? [], [lotsBruts])
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const mode = useBatiScore((s) => s.modeRepartition)
  const financement = useBatiScore((s) => s.financement)
  const [rejouer, setRejouer] = useState(0)

  const d = useMemo(() => {
    const scoreAvant = scoreGlobal(b, 2025)
    const scoreApres = scoreGlobal(b, 2025, travaux)
    const avecLots = lots.length > 0
    const synth2050 = avecLots ? syntheseImmeuble(b, lots, travaux, 2050) : null
    const synth2025 = avecLots ? syntheseImmeuble(b, lots, travaux, 2025) : null
    // Le logement le plus chaud en canicule vers 2050 (en général sous le toit-terrasse).
    const chaud = avecLots ? lots.reduce((m, l) => (tempCanicule(b, l, 2050) > tempCanicule(b, m, 2050) ? l : m)) : null
    const maya = lots.find((l) => l.id === lotMaya(immeubleId)) ?? lots.find((l) => l.porteuse) ?? null
    return {
      scoreAvant,
      scoreApres,
      lAvant: lettre(scoreAvant),
      lApres: lettre(scoreApres),
      l2050Avant: lettreImmeuble(b, 2050),
      l2050Apres: lettreImmeuble(b, 2050, travaux),
      phrase: phraseAvenir(b, travaux),
      synth2050,
      synth2025,
      bilan: bilanAssureur(b, lots, travaux, financement),
      chaud,
      temp: chaud
        ? {
            avant2050: tempCanicule(b, chaud, 2050),
            apres2050: tempCanicule(b, chaud, 2050, travaux),
            avant2025: tempCanicule(b, chaud, 2025),
            apres2025: tempCanicule(b, chaud, 2025, travaux),
          }
        : null,
      maya,
      ficheMaya: maya ? ficheLot(b, lots, maya, travaux, 2025, mode, financement) : null,
    }
  }, [b, lots, travaux, immeubleId, mode, financement])

  const progres = LETTRES.indexOf(d.lApres) < LETTRES.indexOf(d.lAvant)
  const rienRetenu = travaux.length === 0
  const titreHero = rienRetenu
    ? `L’immeuble reste ${d.lAvant} pour l’instant`
    : progres
      ? `L’immeuble passe de ${d.lAvant} à ${d.lApres}`
      : `L’immeuble reste ${d.lApres}, et gagne ${Math.max(0, Math.round(d.scoreAvant) - Math.round(d.scoreApres))} points`

  const gainChaud = d.temp ? d.temp.avant2050 - d.temp.apres2050 : 0
  const texteMessage = [
    `Bonne nouvelle pour le ${adresseComplete(b)} : avec les travaux, notre immeuble ${progres ? `passe de ${d.lAvant} à ${d.lApres}` : `reste ${d.lApres}, en mieux`} (score climat BatiScore).`,
    d.temp && d.chaud && gainChaud > 0.05
      ? `En canicule vers 2050, le logement le plus chaud (${d.chaud.numero}) passerait de ${degres(d.temp.avant2050)} à ${degres(d.temp.apres2050)}.`
      : '',
    d.bilan.sinistresEvites > 0 ? `Environ ${texteMontant(d.bilan.sinistresEvites)} de sinistres évités sur 15 ans,` : 'Moins de risques,',
    'et la prime d’assurance reste stable.',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={CORRECTIF_ESTIMATION}>
      <EnTetePage
        surTitre="Étape 9 · Après travaux"
        titre="Après les travaux"
        sousTitre={
          <>
            Ce que change le plan une fois réalisé : la note, le confort, les factures et les sinistres évités.{' '}
            <span className="whitespace-nowrap">Tous les montants sont des estimations.</span>
          </>
        }
        actions={
          <>
            <LienBouton href={lien('plan')} variante="secondaire" icone={<ArrowLeft size={16} />}>
              Revoir le plan
            </LienBouton>
            <LienBouton href={lien('kit-ag')} icone={<FileText size={16} />}>
              Préparer le kit AG
            </LienBouton>
          </>
        }
      />

      {/* 1. La note qui glisse de D à B, et la prime stable */}
      <div className={rienRetenu ? 'grid gap-4' : 'grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]'}>
        <section
          aria-label="La note de l’immeuble après travaux"
          className="relative isolate overflow-hidden rounded-3xl bg-white p-5 shadow-carte ring-1 ring-slate-200/80 sm:p-7"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -right-24 -top-28 -z-10 h-80 w-80 rounded-full opacity-25 blur-3xl"
            style={{ background: COULEURS_LETTRES[d.lApres] }}
          />
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">La note de l’immeuble</p>
              <h2 className="mt-1 font-display text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">{titreHero}</h2>
            </div>
            {!rienRetenu && (
              <Bouton variante="fantome" taille="sm" icone={<RotateCcw size={14} />} onClick={() => setRejouer((n) => n + 1)}>
                Rejouer
              </Bouton>
            )}
          </div>

          <div className="mt-3">
            <EchelleGlissante key={rejouer} scoreAvant={d.scoreAvant} scoreApres={d.scoreApres} />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-inset ring-slate-200">
            <div>
              <p className="text-sm font-semibold text-slate-800">En 2050</p>
              <p className="text-[11px] text-slate-500">avec le climat attendu</p>
            </div>
            <PassageLettres avant={d.l2050Avant} apres={d.l2050Apres} taille={34} />
            <p className="w-full text-sm font-medium text-slate-700">{d.phrase}</p>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
            <span>Climat futur :</span>
            <BadgeProvenance p={b.provenance?.jours35} />
          </div>
        </section>

        {!rienRetenu && <CartePrime bilan={d.bilan} financement={financement} />}
      </div>

      {rienRetenu ? (
        <Encadre ton="attention" titre="Aucune solution retenue pour l’instant" className="mt-6">
          Cochez des solutions à l’étape Plan et budget pour voir ici l’immeuble après travaux.{' '}
          <a href={lien('plan')} className="font-semibold underline underline-offset-2">
            Choisir des solutions
          </a>
        </Encadre>
      ) : (
        <>
          {/* 2. L'impact chiffré */}
          <Section titre="Ce que les travaux changent" sousTitre="Pour tout l’immeuble, une fois le plan réalisé.">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <TuileImpact
                teinte="bg-orange-100 text-orange-700"
                icone={<ThermometerSun size={20} />}
                valeur={d.temp ? <EcartAnime valeur={-gainChaud} /> : '—'}
                libelle="au dernier étage en canicule, vers 2050"
                detail={
                  d.temp && d.chaud ? (
                    <>
                      Chez {d.chaud.nom} ({d.chaud.numero}) : <span className="whitespace-nowrap">{degres(d.temp.avant2050)}</span> →{' '}
                      <strong className="whitespace-nowrap text-slate-700">{degres(d.temp.apres2050)}</strong>.
                      {d.synth2050 && <> En moyenne dans l’immeuble : {ecartDegres(-d.synth2050.gainMoyen)}.</>}
                    </>
                  ) : undefined
                }
                provenance={b.provenance?.jours35}
              />
              <TuileImpact
                teinte="bg-red-100 text-red-700"
                icone={<Clock3 size={20} />}
                valeur={
                  d.synth2050 ? (
                    <span className="whitespace-nowrap">
                      <NombreAnime valeur={d.synth2050.heuresEvitees} depart={0} duree={1200} format={(v) => nombre(v)} /> h
                    </span>
                  ) : (
                    '—'
                  )
                }
                libelle="de surchauffe évitées par été, vers 2050"
                aide={`Une heure de surchauffe, c’est une heure à plus de ${HYPOTHESES.seuilSurchauffe} °C dans un logement. Total de tous les logements, sur un été de canicule.`}
                detail={
                  d.synth2025 ? (
                    <>
                      Tous logements cumulés. Dès aujourd’hui : <span className="whitespace-nowrap">{nombre(d.synth2025.heuresEvitees)} h</span> de moins par été.
                    </>
                  ) : undefined
                }
                provenance={b.provenance?.ilotChaleur}
              />
              <TuileImpact
                teinte="bg-teal-100 text-teal-700"
                icone={<ShieldCheck size={20} />}
                valeur={<MontantAnime valeur={d.bilan.sinistresEvites} depart={0} duree={1200} />}
                libelle="de sinistres évités sur 15 ans"
                aide="Risques pondérés (montant si ça arrive × probabilité sur 15 ans) des fondations, du toit et de la colonne d’eau, couverts par le plan."
                detail={d.bilan.detail.length > 0 ? d.bilan.detail.map((x) => x.titre.toLowerCase()).join(', ') + '.' : 'Aucun sinistre majeur couvert par ce plan.'}
                provenance={b.provenance?.argile}
              />
              <TuileImpact
                teinte="bg-glacier-100 text-glacier-700"
                icone={<PiggyBank size={20} />}
                valeur={
                  d.synth2050 ? (
                    <span className="whitespace-nowrap">
                      <MontantAnime valeur={d.synth2050.economieChauffage} depart={0} duree={1200} sansMention />
                      <span className="text-lg font-semibold text-slate-500"> /an</span>
                      <Estimation />
                    </span>
                  ) : (
                    '—'
                  )
                }
                libelle="d’économies de chauffage, pour tout l’immeuble"
                detail={
                  <>
                    Montant estimé, à confirmer par un audit.
                    {d.maya && d.ficheMaya && d.ficheMaya.chauffage.economie > 0 && (
                      <>
                        {' '}
                        Chez {nomCourt(d.maya)} ({d.maya.numero}) : <MontantAnime valeur={d.ficheMaya.chauffage.economie} /> par an.
                      </>
                    )}
                  </>
                }
                provenance={b.provenance?.dpe}
              />
            </div>
          </Section>

          {/* 3. Voir la différence : thermomètres et 3D */}
          <Section titre="Voir la différence" sousTitre="Chez le voisin le plus exposé, et sur le jumeau 3D de l’immeuble.">
            <div className="grid gap-4 lg:grid-cols-2">
              {d.chaud && d.temp && (
                <CarteThermometres
                  b={b}
                  lot={d.chaud}
                  {...d.temp}
                  heuresAvant={heuresSurchauffe(d.temp.avant2050)}
                  heuresApres={heuresSurchauffe(d.temp.apres2050)}
                  dernierEtage={estDernierEtage(b, d.chaud)}
                />
              )}
              <Carte3D b={b} lots={lots} travaux={travaux} />
            </div>
          </Section>

          {/* 4. Ce qui a été fait, et le message à partager */}
          <Section titre="Le plan réalisé">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <TravauxRealises travaux={travaux} />
              <CartePartage texte={texteMessage} />
            </div>
          </Section>
        </>
      )}

      {/* 5. La suite */}
      <section className="relative isolate mt-10 overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 to-teal-800 p-6 text-white shadow-flottant sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 -z-10 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="lg:max-w-lg">
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-100">Pour l’assemblée générale</p>
            <h2 className="mt-1 font-display text-2xl font-bold">Tout est prêt pour le vote</h2>
            <p className="mt-1 text-sm leading-relaxed text-teal-50">
              Le kit AG rassemble le diagnostic, le plan phasé, le budget, la répartition, le financement et un projet de résolution.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:shrink-0 lg:flex-nowrap">
            <LienBouton href={lien('kit-ag')} variante="secondaire" taille="lg" icone={<FileText size={18} />}>
              Préparer le kit AG
            </LienBouton>
            <LienBouton href={lien('plan')} variante="fantome" taille="lg" className="text-white hover:bg-white/10 focus-visible:ring-white">
              Revoir le plan
            </LienBouton>
          </div>
        </div>
      </section>
    </div>
  )
}
