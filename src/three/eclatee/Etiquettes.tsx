/**
 * Étiquettes <Html> de la vue éclatée : nom de la couche survolée (ou isolée), valeurs des logements,
 * repères « Argile » et « Isolant absent ». Textes courts, fond sombre translucide, sans bloquer la souris.
 */
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import type { Group, Vector3 } from 'three'
import type { Annee, Immeuble, Lot, Provenance, Scenario, SolutionId } from '../../types'
import { BadgeProvenance, DEFINITIONS, InfoBulle } from '../../ui'
import { HAUTEUR_NIVEAU, valeurLot, valeurLotAnnee, type DefinitionCouche, type IdCouche } from '../contrat'
import { maintenant, useEtatScene, useHtmlPret, valeurAnimation } from './etat'
import { DIM, type Piece } from './geometrie'
import { LigneAppel } from './LigneAppel'

/** Nom (et description) de la couche survolée, ou de la couche isolée par un clic. */
export function EtiquetteCouche({
  definitions,
  survol,
  isolee,
  point,
  pieces,
}: {
  definitions: DefinitionCouche[]
  survol: IdCouche | null
  isolee: IdCouche | null
  point: RefObject<Vector3>
  pieces: Piece[]
}) {
  const etat = useEtatScene()
  const htmlPret = useHtmlPret()
  const groupe = useRef<Group>(null)
  const couche = survol ?? isolee
  const piece = isolee && !survol ? pieces.find((p) => p.couche === isolee) : undefined
  useFrame(() => {
    const g = groupe.current
    if (!g) return
    if (survol) {
      g.position.copy(point.current)
    } else if (piece) {
      const e = valeurAnimation(etat.eclatement, maintenant())
      const bx = piece.boite
      g.position.set(bx[0] + piece.decalage[0] * e, bx[4] + piece.decalage[1] * e, bx[5] + piece.decalage[2] * e)
    }
  })
  if (!couche || !htmlPret) return null
  const def = definitions.find((d) => d.id === couche)
  if (!def) return null
  const estIsolee = isolee === couche
  return (
    <group ref={groupe}>
      <Html zIndexRange={[60, 50]} style={{ pointerEvents: 'none' }}>
        <div
          className="w-max max-w-[230px] rounded-xl bg-[#0E1B2D]/90 px-2.5 py-1.5 text-white shadow-lg ring-1 ring-white/15 backdrop-blur-sm"
          style={{ transform: survol ? 'translate(14px, calc(-100% - 10px))' : 'translate(calc(-100% - 10px), -50%)' }}
        >
          <p className="text-[12.5px] font-semibold leading-tight">{def.nom}</p>
          <p className="mt-0.5 text-[11px] leading-snug text-white/75">{def.description}</p>
          <p className="mt-1 text-[10.5px] font-medium text-plan-menthe">
            {estIsolee ? 'Couche isolée · cliquez à nouveau ou dans le vide pour tout revoir' : 'Cliquez pour isoler cette couche'}
          </p>
        </div>
      </Html>
    </group>
  )
}

/**
 * Valeurs des logements d'un niveau (« 6e · 38,2° 37,9° 36,4° »), sur une ligne d'appel partie de la face est :
 * une ligne par niveau, alignées à droite de l'immeuble comme un tableau de plan. Libellés complets en infobulle.
 */
export function ValeursNiveau({
  b,
  lots,
  niveau,
  scenario,
  annee,
  anneeCivile,
  travaux,
  compact,
}: {
  b: Immeuble
  lots: Lot[]
  niveau: number
  scenario: Scenario
  annee: Annee
  /** Année civile continue (barre des années) : valeurs interpolées entre les horizons du moteur. */
  anneeCivile?: number
  travaux: SolutionId[] | undefined
  compact: boolean
}) {
  const duNiveau = lots.filter((l) => l.etage === niveau).sort((p, q) => p.colonne - q.colonne)
  if (duNiveau.length === 0) return null
  const temperature = scenario === 'canicule' || scenario === 'froid'
  const valeurs = duNiveau.map((lot) => {
    const v = anneeCivile !== undefined ? valeurLotAnnee(b, lot, scenario, anneeCivile, travaux) : valeurLot(b, lot, scenario, annee, travaux)
    const texte = temperature ? `${v.valeur.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}°` : String(Math.round(v.valeur))
    return { id: lot.id, texte, couleur: v.couleur, libelle: v.etiquette }
  })
  const nom = niveau === 0 ? 'RDC' : `${niveau}e`
  const cle = `${nom}|${valeurs.map((v) => v.texte).join(' ')}|${compact}`
  return (
    <group position={[DIM.L, niveau * HAUTEUR_NIVEAU + HAUTEUR_NIVEAU / 2, 0]}>
      <LigneAppel visible compact={compact} couche={`niveau-${niveau}`} pastille={false} coteImpose={1} cleMesure={cle}>
        {() => (
          <span
            title={valeurs.map((v) => v.libelle).join(' · ')}
            className={`flex cursor-help items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0E1B2D]/80 px-2 py-px font-semibold tabular-nums text-white ring-1 ring-white/15 ${
              compact ? 'text-[9.5px]' : 'text-[10.5px]'
            }`}
            style={{ pointerEvents: 'auto' }}
          >
            <span className="text-white/60">{nom}</span>
            {valeurs.map((v) => (
              <span key={v.id} className="inline-flex items-center gap-0.5">
                <span className="h-2 w-2 rounded-full" style={{ background: v.couleur }} aria-hidden />
                {v.texte}
              </span>
            ))}
            {!temperature && <span className="text-white/60">/100</span>}
          </span>
        )}
      </LigneAppel>
    </group>
  )
}

/** Repère du sol argileux (donnée Géorisques ou de démonstration, avec sa provenance), par une ligne d'appel. */
export function EtiquetteArgile({ b, provenance, compact }: { b: Immeuble; provenance?: Provenance | null; compact: boolean }) {
  const y = (DIM.strateArgileHaut + DIM.strateArgileBas) / 2
  return (
    <group position={[-DIM.solX, y, DIM.solZ1]}>
      <LigneAppel visible compact={compact} couche="sol" pastille={false} cleMesure={`argile|${b.argile}|${compact}|${provenance?.type ?? ''}`}>
        {(cote) => (
          <div className={`flex flex-col gap-0.5 ${cote === 1 ? 'items-start' : 'items-end'}`} style={{ pointerEvents: 'auto' }}>
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-[#0E1B2D]/70 px-1.5 py-0.5 font-semibold text-[#e8fbf6] ${compact ? 'text-[10px]' : 'text-[11.5px]'}`}
            >
              Argile · aléa {b.argile}
              <InfoBulle texte={DEFINITIONS.rga} sombre className="[&_svg]:h-3.5 [&_svg]:w-3.5" />
            </span>
            <BadgeProvenance p={provenance} compact className="!px-1.5 !py-0 !text-[9.5px]" />
          </div>
        )}
      </LigneAppel>
    </group>
  )
}

/** Repère de l'isolant du toit (ligne d'appel depuis son bord avant) : absent (pointillés rouges) ou ajouté par les travaux. */
export function EtiquetteIsolant({ y, apres, ajoute, compact }: { y: number; apres: boolean; ajoute: boolean; compact: boolean }) {
  const texte = apres && ajoute ? 'Isolant ajouté' : 'Isolant absent'
  const couleur = apres && ajoute ? 'text-[#7CFC9A]' : 'text-[#ff8a95]'
  return (
    <group position={[-DIM.L * 0.45, y, DIM.P]}>
      <LigneAppel visible compact={compact} couche="isolant" pastille={false} cleMesure={`${texte}|${compact}`}>
        {() => (
          <span className={`block whitespace-nowrap rounded-md bg-[#0E1B2D]/70 px-1.5 py-0.5 font-semibold ${couleur} ${compact ? 'text-[10px]' : 'text-[11.5px]'}`}>
            {texte}
          </span>
        )}
      </LigneAppel>
    </group>
  )
}
