/**
 * Phrase clé au-dessus de la 3D, recalculée en continu avec la barre des années. Tous les chiffres viennent
 * du moteur de calcul (températures interpolées, conséquences, coûts des solutions, usure de l'immeuble).
 */
import { Building2, CloudLightning, Eye, Mountain, Snowflake, Thermometer } from 'lucide-react'
import type { ReactNode } from 'react'
import { SCENARIOS } from '../../data'
import { coutSolution, tempRessentieFroid } from '../../engine'
import { degres } from '../../format'
import { constatsEtat } from '../../three/contrat'
import type { Affinage, ConsequenceCalculee, Immeuble, Lot, Provenance, Scenario, SolutionId } from '../../types'
import { BadgeProvenance, cx, DEFINITIONS, InfoBulle, Montant } from '../../ui'
import { anneeAffichee, COULEURS_GRAVITE, lotLePlusChaud, nomEtage, risquesAnnee, tempCaniculeAnnee, type Vue } from './calculs'

type Ton = 'chaud' | 'froid' | 'bon' | 'alerte'

function Fort({ children, ton, sombre }: { children: ReactNode; ton: Ton; sombre: boolean }) {
  const clair = { chaud: 'text-orange-700', froid: 'text-glacier-700', bon: 'text-teal-700', alerte: 'text-red-700' }
  const fonce = { chaud: 'text-[#ff7a9c]', froid: 'text-glacier-300', bon: 'text-plan-menthe', alerte: 'text-[#ff5c7a]' }
  return <strong className={cx('font-bold tabular-nums', (sombre ? fonce : clair)[ton])}>{children}</strong>
}

function minuscule(s: string): string {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s
}

export default function PhraseCle({
  vue,
  b,
  lots,
  travaux,
  scenario,
  annee,
  apres,
  affinage,
  cons,
  constats,
}: {
  vue: Vue
  b: Immeuble
  lots: Lot[]
  travaux: SolutionId[]
  scenario: Scenario
  annee: number
  apres: boolean
  affinage: Affinage
  cons: ConsequenceCalculee[]
  constats: ReturnType<typeof constatsEtat>
}) {
  const sombre = vue === 'points-faibles'
  const an = anneeAffichee(annee)
  const s = SCENARIOS.find((x) => x.id === scenario) ?? SCENARIOS[0]
  const montant = (id: string) => cons.find((c) => c.id === id)?.montant ?? null
  // Fonctions de rendu (et non composants) : rien n'est démonté quand la phrase se recalcule en continu.
  const f = (ton: Ton, contenu: ReactNode) => (
    <Fort ton={ton} sombre={sombre}>
      {contenu}
    </Fort>
  )
  const m = (ton: Ton, valeur: number | null) => (
    <Fort ton={ton} sombre={sombre}>
      <Montant valeur={valeur} sombre={sombre} />
    </Fort>
  )

  let texte: ReactNode
  let icone: ReactNode
  let couleur = s.couleur
  let p: Provenance | undefined
  let aide: ReactNode = null

  if (vue === 'immeuble') {
    couleur = '#2F5079'
    icone = <Building2 size={20} aria-hidden />
    texte = (
      <>
        Vu de la rue, le {b.adresse} a l’air en bon état. {f('bon', <>Cliquez dessus</>)} : on l’ouvre comme une maquette pour voir où il va céder.
      </>
    )
  } else if (vue === 'etat') {
    const pire = constats[0]
    couleur = pire ? COULEURS_GRAVITE[pire.gravite] : '#2F5079'
    icone = <Eye size={20} aria-hidden />
    if (!pire) {
      texte = apres ? (
        <>
          Après travaux, l’immeuble reste {f('bon', <>propre</>)} en {an} : aucune usure marquée à l’œil nu.
        </>
      ) : (
        <>
          En {an}, rien d’inquiétant à l’œil nu. {f('bon', <>Faites avancer les années</>)} : l’usure apparaît peu à peu.
        </>
      )
    } else {
      const autres = constats.length - 1
      texte = (
        <>
          {apres ? 'Après travaux, en' : 'En'} {an}, ce qui se voit le plus : {f(pire.gravite === 'grave' ? 'alerte' : 'chaud', minuscule(pire.libelle))} ({pire.gravite}).
          {autres > 0 && (
            <>
              {' '}
              Et {autres} autre{autres > 1 ? 's' : ''} signe{autres > 1 ? 's' : ''} d’usure.
            </>
          )}
        </>
      )
    }
  } else if (scenario === 'canicule') {
    p = b.provenance?.jours35
    icone = <Thermometer size={20} aria-hidden />
    const lot = lotLePlusChaud(b, lots, annee)
    if (lot) {
      const sans = tempCaniculeAnnee(b, lot, annee)
      const avec = tempCaniculeAnnee(b, lot, annee, travaux)
      texte =
        apres && travaux.length > 0 ? (
          <>
            Après travaux, le {nomEtage(lot.etage)} passe de {f('chaud', degres(sans))} à {f('bon', degres(avec))} en {an}.
          </>
        ) : (
          <>
            Regardez le {nomEtage(lot.etage)} : {f('chaud', degres(sans))} en {an}.
            {travaux.length > 0 && (
              <>
                {' '}
                Avec le plan de travaux : {f('bon', degres(avec))}.
              </>
            )}
          </>
        )
    } else {
      texte = <>Aucun logement à afficher pour cet immeuble.</>
    }
  } else if (scenario === 'froid') {
    p = b.provenance?.joursGel
    icone = <Snowflake size={20} aria-hidden />
    const k5 = montant('k5')
    const prix = coutSolution('c5', b).cout
    if (!b.colonnesCalorifugees && k5 !== null) {
      texte =
        apres && travaux.includes('c5') ? (
          <>
            Colonne d’eau isolée : plus de risque de gel. {m('bon', prix)} évitent {m('froid', k5)} de dégâts.
          </>
        ) : (
          <>
            La colonne d’eau gèle : 5 à 8 logements inondés pour {m('froid', k5)}. La solution coûte {m('bon', prix)}.
          </>
        )
    } else {
      const dernier = lots.filter((l) => l.etage === b.niveaux)
      const t = dernier.length ? Math.min(...dernier.map((l) => tempRessentieFroid(b, l, apres ? travaux : undefined))) : null
      texte = (
        <>
          Par grand froid ({degres(b.froidExtreme, 0)} dehors), on ne ressent que {f('froid', degres(t))} au {nomEtage(b.niveaux)}.
        </>
      )
    }
  } else if (scenario === 'secheresse') {
    p = b.provenance?.argile
    icone = <Mountain size={20} aria-hidden />
    aide = <InfoBulle texte={DEFINITIONS.rga} sombre={sombre} />
    const k1 = montant('k1')
    const prix = coutSolution('c6', b).cout + coutSolution('c8', b).cout
    const avant = Math.round(risquesAnnee(b, annee, undefined, affinage).secheresse)
    const avec = Math.round(risquesAnnee(b, annee, travaux, affinage).secheresse)
    texte =
      apres && travaux.includes('c6') ? (
        <>
          Avec le drainage, le risque de fissure passe de {f('alerte', <>{avant}/100</>)} à {f('bon', <>{avec}/100</>)} en {an}.
        </>
      ) : (
        <>
          En {an}, risque de fissure {f('alerte', <>{avant}/100</>)} : reprendre les fondations coûterait {m('alerte', k1)}. Drainage et suivi des
          fissures : {m('bon', prix)}.
        </>
      )
  } else {
    p = b.provenance?.toit
    icone = <CloudLightning size={20} aria-hidden />
    const k3 = montant('k3')
    const sol: SolutionId = b.toit.sombre ? 'c2' : 'c1'
    const prix = coutSolution(sol, b).cout
    const avant = Math.round(risquesAnnee(b, annee, undefined, affinage).orage)
    const avec = Math.round(risquesAnnee(b, annee, travaux, affinage).orage)
    texte =
      apres && (travaux.includes('c1') || travaux.includes('c2')) ? (
        <>
          Toit refait : le risque d’infiltration passe de {f('alerte', <>{avant}/100</>)} à {f('bon', <>{avec}/100</>)} en {an}.
        </>
      ) : (
        <>
          En {an}, l’étanchéité fatiguée laisse entrer l’eau au dernier étage (risque {f('alerte', <>{avant}/100</>)}) : {m('alerte', k3)} de réfection
          d’urgence. La solution coûte {m('bon', prix)}.
        </>
      )
  }

  return (
    <div
      className={cx(
        // Hauteur minimale : la 3D ne saute pas quand la phrase change de longueur (années, scénarios).
        'flex items-start gap-3 rounded-2xl p-3 shadow-carte ring-1 transition-colors duration-500 sm:p-3.5 md:min-h-[6.25rem] md:items-center',
        sombre ? 'bg-[#12243F] ring-white/10' : 'bg-white ring-slate-200/80',
      )}
      style={{ borderLeft: `4px solid ${sombre ? '#ff1f5a' : couleur}` }}
    >
      <span
        className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl md:mt-0"
        style={sombre ? { background: 'rgba(255,31,90,.16)', color: '#ff5c8a' } : { background: `${couleur}1f`, color: couleur }}
      >
        {icone}
      </span>
      <div className="min-w-0">
        <p className={cx('text-[15px] leading-snug', sombre ? 'text-white/90' : 'text-slate-800')}>{texte}</p>
        {(p !== undefined || aide || vue === 'points-faibles' || vue === 'climat') && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <BadgeProvenance p={p} />
            {aide}
          </div>
        )}
        {vue === 'etat' && (
          <p className="mt-1 text-xs text-slate-500">Illustration tirée des scores de risque et de l’âge de l’immeuble, pas un diagnostic de structure.</p>
        )}
      </div>
    </div>
  )
}
