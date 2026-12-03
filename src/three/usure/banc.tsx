/**
 * Banc d'essai des couches d'usure (développement uniquement, hors de l'application et du build) : l'immeuble
 * réaliste (composants de src/three/realiste) peint dans une couleur d'enduit, avec <CouchesUsure> par-dessus.
 * Pour l'ouvrir, créer à la racine un banc-usure.html qui charge ce module
 * (<div id="root"></div><script type="module" src="/src/three/usure/banc.tsx"></script>), puis /banc-usure.html.
 * Paramètres d'URL pour les captures :
 *   ?immeuble=lilas&annee=2040&apres=0&etat=1&vue=generale|angle|pied|toit|colonne|nord|facade&amb=neutre
 */
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import { OrbitControls } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { StrictMode, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { IMMEUBLES, LOTS } from '../../data'
import { planParDefaut } from '../../engine'
import '../../index.css'
import type { IdImmeuble, Immeuble, Lot, SolutionId } from '../../types'
import { Curseur, Interrupteur, Segmented } from '../../ui'
import { ANNEE_MAX, ANNEE_MIN, constatsEtat, etatImmeuble, hauteurImmeuble, type EtatImmeuble } from '../contrat'
import { Atmosphere } from '../realiste/Ciel'
import { BriseSoleil, ColonneEau, Descente, Fenetres, Logements, Structure, Toiture } from '../realiste/Immeuble'
import { filtrerAvertissementsThree, type Ambiance } from '../realiste/outils'
import { Sol } from '../realiste/Sol'
import { CouchesUsure, niveauVisuel } from './Usure'

filtrerAvertissementsThree()

const q = new URLSearchParams(window.location.search)
const lire = <T extends string>(cle: string, valeurs: readonly T[], defaut: T): T => {
  const v = q.get(cle)
  return v && (valeurs as readonly string[]).includes(v) ? (v as T) : defaut
}

/** Enduit peint « comme dans la rue » (le rendu normal choisira sa propre teinte). */
const PEINTURE = '#ece3d3'

const VUES = ['generale', 'angle', 'pied', 'toit', 'colonne', 'nord', 'facade'] as const
type Vue = (typeof VUES)[number]

function pose(vue: Vue, H: number): { position: [number, number, number]; cible: [number, number, number] } {
  switch (vue) {
    case 'angle':
      return { position: [10.2, 2.9, 10.6], cible: [5.4, 1.9, 3.4] }
    case 'pied':
      return { position: [2.4, 1.7, 11.2], cible: [0.6, 1.05, 4.5] }
    case 'toit':
      return { position: [11, H + 12, 14], cible: [0, H, 0.4] }
    case 'colonne':
      return { position: [13, 6.5, 9.5], cible: [6.2, 4.8, 2.6] }
    case 'nord':
      return { position: [-24, 15, -27], cible: [0, H * 0.42, 0] }
    case 'facade':
      return { position: [3, H * 0.5, 26], cible: [0, H * 0.48, 0] }
    default:
      return { position: [26, 6 + H * 0.55, 30], cible: [0, H * 0.42, 0] }
  }
}

function Camera({ vue, H, controles }: { vue: Vue; H: number; controles: React.RefObject<ComponentRef<typeof OrbitControls> | null> }) {
  const camera = useThree((s) => s.camera)
  useLayoutEffect(() => {
    const p = pose(vue, H)
    camera.position.set(...p.position)
    camera.lookAt(...p.cible)
    const c = controles.current
    if (c) {
      c.target.set(...p.cible)
      c.update()
    }
  }, [vue, H, camera, controles])
  return null
}

const rien = () => undefined

function Scene({
  b,
  lots,
  etat,
  visible,
  travaux,
  apres,
  vue,
  ambiance,
}: {
  b: Immeuble
  lots: Lot[]
  etat: EtatImmeuble
  visible: boolean
  travaux: SolutionId[]
  apres: boolean
  vue: Vue
  ambiance: Ambiance
}) {
  const H = hauteurImmeuble(b)
  const fait = (id: SolutionId) => apres && travaux.includes(id)
  const couleurs = useMemo(() => new Map(lots.map((l) => [l.id, PEINTURE])), [lots])
  const centre = useMemo<[number, number, number]>(() => [0, H * 0.45, 0], [H])
  const groupeLots = useRef<THREE.Group>(null)
  const controles = useRef<ComponentRef<typeof OrbitControls>>(null)
  return (
    <>
      <Atmosphere ambiance={ambiance} indice={0} mini={false} cible={centre} tailleOmbres={2048} />
      <Sol scenario={ambiance} mini={false} cible={centre} c4={fait('c4')} c6={fait('c6')} />
      <group>
        <Structure niveaux={b.niveaux} />
        <Logements
          lots={lots}
          couleurs={couleurs}
          survol={null}
          selection={null}
          focus={null}
          interactif={false}
          groupeRef={groupeLots}
          onEntrer={rien}
          onSortir={rien}
          onCliquer={rien}
        />
        <Fenetres lots={lots} scenario={ambiance} />
        <Toiture b={b} scenario={ambiance} indice={0} c1={fait('c1')} c2={fait('c2')} correctionEtancheite={fait('c1') || fait('c2')} />
        <ColonneEau b={b} scenario={ambiance} c5={fait('c5')} />
        <BriseSoleil lots={lots} niveaux={b.niveaux} c3={fait('c3')} />
        <Descente b={b} scenario={ambiance} c6={fait('c6')} indice={0} />
        <CouchesUsure immeuble={b} lots={lots} etat={etat} visible={visible} c1={fait('c1')} />
      </group>
      <OrbitControls ref={controles} makeDefault enableDamping dampingFactor={0.08} minDistance={4} maxDistance={90} maxPolarAngle={Math.PI / 2 - 0.04} />
      <Camera vue={vue} H={H} controles={controles} />
    </>
  )
}

function Banc() {
  const [immeubleId, setImmeubleId] = useState<IdImmeuble>(lire('immeuble', ['lilas', 'jaures', 'parc'] as const, 'lilas'))
  const [annee, setAnnee] = useState(() => {
    const a = Number(q.get('annee') ?? 2025)
    return Number.isFinite(a) ? Math.max(ANNEE_MIN, Math.min(ANNEE_MAX, a)) : 2025
  })
  const [apres, setApres] = useState(q.get('apres') === '1')
  const [visible, setVisible] = useState(q.get('etat') !== '0')
  const [vue, setVue] = useState<Vue>(lire('vue', VUES, 'generale'))
  const ambiance = lire<Ambiance>('amb', ['neutre', 'canicule', 'froid', 'secheresse', 'orage'] as const, 'neutre')

  const b = IMMEUBLES[immeubleId]
  const lots = LOTS[immeubleId]
  const travaux = useMemo(() => planParDefaut(b), [b])
  const etat = useMemo(() => etatImmeuble(b, annee, travaux, apres), [b, annee, travaux, apres])
  const constats = constatsEtat(etat)

  return (
    <div className="mx-auto max-w-6xl p-3 sm:p-5">
      <h1 className="font-display text-xl font-bold text-slate-900">Banc d’essai — usure réaliste (« Voir l’état de l’immeuble »)</h1>
      <p className="mb-3 text-sm text-slate-600">
        {b.adresse}, {b.commune} · construit en {b.annee} · plan par défaut : {travaux.join(', ')}
      </p>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented
          ariaLabel="Immeuble"
          taille="sm"
          valeur={immeubleId}
          onChange={setImmeubleId}
          options={[
            { valeur: 'lilas', libelle: 'Lilas' },
            { valeur: 'jaures', libelle: 'Jaurès' },
            { valeur: 'parc', libelle: 'Parc' },
          ]}
        />
        <Segmented
          ariaLabel="Point de vue"
          taille="sm"
          valeur={vue}
          onChange={setVue}
          options={[
            { valeur: 'generale', libelle: 'Vue générale' },
            { valeur: 'angle', libelle: 'Angle' },
            { valeur: 'pied', libelle: 'Pied' },
            { valeur: 'toit', libelle: 'Toit' },
            { valeur: 'colonne', libelle: 'Colonne' },
            { valeur: 'nord', libelle: 'Nord' },
            { valeur: 'facade', libelle: 'Façade' },
          ]}
        />
      </div>
      <div className="mb-3 grid gap-3 sm:grid-cols-[minmax(0,320px)_1fr] sm:items-center">
        <Curseur libelle="Année" min={ANNEE_MIN} max={ANNEE_MAX} valeur={annee} onChange={setAnnee} />
        <div className="flex flex-wrap gap-4">
          <Interrupteur actif={visible} onChange={setVisible} libelle="Voir l’état de l’immeuble" />
          <Interrupteur actif={apres} onChange={setApres} libelle="Après travaux" />
        </div>
      </div>
      <div className="relative h-[62vh] overflow-hidden rounded-3xl bg-slate-200 md:h-[70vh]" role="img" aria-label={`Immeuble ${b.adresse} en ${annee}${apres ? ', après travaux' : ''}`}>
        <Canvas
          shadows="percentage"
          dpr={[1, 2]}
          camera={{ fov: 40, near: 0.5, far: 1200, position: [26, 18, 30] }}
          gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, preserveDrawingBuffer: true }}
        >
          <Scene b={b} lots={lots} etat={etat} visible={visible} travaux={travaux} apres={apres} vue={vue} ambiance={ambiance} />
        </Canvas>
      </div>
      <div className="mt-3 rounded-2xl bg-white p-3 text-xs text-slate-700 shadow-carte">
        <p className="mb-1 font-semibold">
          État en {annee}
          {apres ? ' (après travaux)' : ''} : {constats.length} constat{constats.length > 1 ? 's' : ''}
        </p>
        <ul className="grid gap-0.5 sm:grid-cols-2">
          {(Object.keys(etat) as Array<keyof EtatImmeuble>).map((id) => (
            <li key={id}>
              <span className="font-mono">{id}</span> — {(etat[id] * 100).toFixed(0)} % · visuel {(niveauVisuel(id, etat[id]) * 100).toFixed(0)} %
              {constats.find((c) => c.id === id) ? ` · ${constats.find((c) => c.id === id)?.gravite}` : ''}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

const racine = document.getElementById('root')
if (racine) {
  createRoot(racine).render(
    <StrictMode>
      <Banc />
    </StrictMode>,
  )
}
