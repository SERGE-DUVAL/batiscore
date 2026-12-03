/**
 * Capture du jumeau 3D pour le Kit AG (cahier § 7 écran 10) : si aucune capture n'est en mémoire
 * (store capture3D), la vue 3D s'affiche à taille fixe ; dès que son canvas est prêt (onCanvas),
 * on attend ~1,5 s puis canvas.toDataURL('image/png') est enregistré avec setCapture3D.
 * À côté, la façade logement par logement donne les valeurs, que la capture (WebGL seul) ne montre pas.
 */
import { Camera, ImageOff, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { SCENARIOS } from '../../data'
import type { BatimentBdnb } from '../../donnees/types'
import { useBatiScore } from '../../store'
import { Building3DLazy } from '../../three/Lazy3D'
import type { Affinage, Annee, Immeuble, Lot, MesureFissure, Scenario, SolutionId } from '../../types'
import { Bouton, cx, Segmented } from '../../ui'
import { FacadeValeurs, LegendeScenario } from './FacadeValeurs'

export interface ReglagesCapture {
  scenario: Scenario
  annee: Annee
}

/**
 * Dernière capture faite par le kit, avec la vue qu'elle montre : le store garde l'image (non sauvegardée),
 * pas ses réglages. Cette mémoire vit le temps de la session, comme l'image. Une image venue d'ailleurs
 * (bouton de capture de l'écran Jumeau 3D) se reconnaît à son URL différente.
 */
let derniereCapture: { url: string; reglages: ReglagesCapture } | null = null

const DELAI_CAPTURE_MS = 1500
/** Sans canvas WebGL au bout de ce délai (3D indisponible), la façade remplace la capture. */
const DELAI_ABANDON_MS = 20000
/** En dessous, l'image est vide (canvas effacé ou pas encore dessiné). */
const TAILLE_MIN_IMAGE = 12000

export function nomScenario(s: Scenario): string {
  return SCENARIOS.find((x) => x.id === s)?.nom ?? s
}

export function FigureJumeau({
  b,
  lots,
  travaux,
  affinage,
  mesures,
  batimentReel,
}: {
  b: Immeuble
  lots: Lot[]
  travaux: SolutionId[]
  affinage?: Affinage
  mesures?: MesureFissure[]
  batimentReel?: BatimentBdnb | null
}) {
  const capture = useBatiScore((s) => s.capture3D)
  const setCapture = useBatiScore((s) => s.setCapture3D)
  const scenarioCourant = useBatiScore((s) => s.scenario)
  const anneeCourante = useBatiScore((s) => s.annee)
  const apresCourant = useBatiScore((s) => s.apresTravaux)
  const [reglages, setReglages] = useState<ReglagesCapture>(() => {
    const etat = useBatiScore.getState()
    // Image venue de l'écran Jumeau 3D : les choix affichés partent de sa vue.
    if (etat.capture3D && derniereCapture?.url !== etat.capture3D) return { scenario: etat.scenario ?? 'canicule', annee: etat.annee ?? 2050 }
    return derniereCapture?.reglages ?? { scenario: etat.scenario ?? 'canicule', annee: 2050 }
  })
  const [essai, setEssai] = useState(0)
  const [echec, setEchec] = useState(false)
  const reglagesRef = useRef(reglages)
  reglagesRef.current = reglages
  const session = useRef(0)
  const capturee = useRef(false)
  const minuteurs = useRef<number[]>([])
  const abandon = useRef(0)

  // Nouvelle séance de capture à chaque fois que l'image est effacée ou qu'on réessaie.
  useEffect(() => {
    if (capture) return
    session.current++
    const ma = session.current
    capturee.current = false
    setEchec(false)
    abandon.current = window.setTimeout(() => {
      if (session.current === ma && !capturee.current) setEchec(true)
    }, DELAI_ABANDON_MS)
    return () => window.clearTimeout(abandon.current)
  }, [capture, essai])

  useEffect(
    () => () => {
      session.current++
      minuteurs.current.forEach((t) => window.clearTimeout(t))
    },
    [],
  )

  const onCanvas = useCallback(
    (canvas: HTMLCanvasElement) => {
      if (capturee.current) return
      capturee.current = true
      // Le canvas est là : ce sont maintenant les essais de capture qui décident (réussite ou façade).
      window.clearTimeout(abandon.current)
      const ma = session.current
      let essais = 0
      const tenter = () => {
        if (session.current !== ma) return
        essais++
        let url = ''
        try {
          url = canvas.toDataURL('image/png')
        } catch {
          url = ''
        }
        if (url.length >= TAILLE_MIN_IMAGE) {
          derniereCapture = { url, reglages: { ...reglagesRef.current } }
          setCapture(url)
        } else if (essais < 5) {
          minuteurs.current.push(window.setTimeout(() => window.requestAnimationFrame(tenter), 700))
        } else {
          setEchec(true)
        }
      }
      minuteurs.current.push(window.setTimeout(() => window.requestAnimationFrame(tenter), DELAI_CAPTURE_MS))
    },
    [setCapture],
  )

  const recommencer = (r: ReglagesCapture = reglages) => {
    setReglages(r)
    setCapture(null)
    setEssai((e) => e + 1)
  }

  // Image prise sur l'écran Jumeau 3D : elle montre la vue réglée là-bas (scénario, année, avant / après travaux).
  const externe = !!capture && derniereCapture?.url !== capture
  const vue: ReglagesCapture = !capture
    ? reglages
    : externe
      ? { scenario: scenarioCourant ?? 'canicule', annee: anneeCourante ?? 2050 }
      : (derniereCapture?.reglages ?? reglages)
  const vueApres = externe && apresCourant && travaux.length > 0
  const etatVue = vueApres ? 'avec le plan' : 'sans travaux'
  const enCours = !capture && !echec

  return (
    <div>
      {/* Choix de la vue (écran seulement) */}
      <div className="no-print mb-2.5 flex flex-wrap items-center gap-2">
        <Segmented<Scenario>
          ariaLabel="Scénario montré dans le kit"
          taille="sm"
          valeur={reglages.scenario}
          onChange={(s) => recommencer({ ...reglages, scenario: s })}
          options={SCENARIOS.map((s) => ({ valeur: s.id, libelle: s.court, icone: <span aria-hidden>{s.emoji}</span>, titre: s.nom }))}
        />
        <Segmented<Annee>
          ariaLabel="Année montrée dans le kit"
          taille="sm"
          valeur={reglages.annee}
          onChange={(a) => recommencer({ ...reglages, annee: a })}
          options={[2025, 2030, 2050].map((a) => ({ valeur: a as Annee, libelle: String(a) }))}
        />
        <Bouton variante="secondaire" taille="sm" icone={<RefreshCw size={14} />} onClick={() => recommencer()} disabled={enCours}>
          Reprendre la capture
        </Bouton>
      </div>

      {echec ? (
        <div className="kit-bloc">
          <div className="grid grid-cols-2 gap-4 sm:gap-8">
            <div className="flex min-w-0 flex-col">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {SCENARIOS.find((s) => s.id === vue.scenario)?.emoji} Sans travaux · {vue.annee}
              </p>
              <FacadeValeurs b={b} lots={lots} scenario={vue.scenario} annee={vue.annee} className="min-h-[220px] flex-1" />
            </div>
            <div className="flex min-w-0 flex-col">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-teal-700">Avec le plan · {vue.annee}</p>
              <FacadeValeurs b={b} lots={lots} scenario={vue.scenario} annee={vue.annee} travaux={travaux} className="min-h-[220px] flex-1" />
            </div>
          </div>
          <LegendeScenario scenario={vue.scenario} className="mx-auto mt-3 max-w-sm" />
          <p className="no-print mt-3 flex flex-wrap items-center justify-center gap-2 text-center text-xs text-slate-500">
            <ImageOff size={14} /> La vue 3D n’a pas pu être capturée sur cet appareil : la façade la remplace.
            <Bouton variante="fantome" taille="sm" icone={<RefreshCw size={14} />} onClick={() => setEssai((e) => e + 1)}>
              Réessayer
            </Bouton>
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,210px)] print:grid-cols-[minmax(0,1fr)_210px]">
          <figure className="kit-bloc relative min-w-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200">
            {capture ? (
              <img
                src={capture}
                alt={`Jumeau 3D de l’immeuble : scénario ${nomScenario(vue.scenario).toLowerCase()} en ${vue.annee}, ${etatVue}.`}
                className="block h-[250px] w-full object-cover sm:h-[290px]"
              />
            ) : (
              <>
                {/* Rendu « mini » : la capture ne garde que le canvas WebGL, sans les repères HTML posés par-dessus. */}
                <Building3DLazy
                  key={essai}
                  mini
                  immeuble={b}
                  lots={lots}
                  scenario={reglages.scenario}
                  annee={reglages.annee}
                  apresTravaux={false}
                  travaux={travaux}
                  affinage={affinage}
                  afficherValeurs={false}
                  rotationAuto={false}
                  lotSelectionne={null}
                  mesuresFissures={mesures}
                  batimentReel={batimentReel ?? null}
                  onCanvas={onCanvas}
                  className="h-[250px] w-full overflow-hidden sm:h-[290px]"
                />
                <div className="no-print pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-2">
                  <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                    <Camera size={13} /> Capture de la vue 3D…
                  </span>
                </div>
              </>
            )}
            <figcaption className="absolute left-2 top-2 rounded-md bg-white/90 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 shadow-sm">
              {SCENARIOS.find((s) => s.id === vue.scenario)?.emoji} {nomScenario(vue.scenario)} · {vue.annee} · {etatVue}
            </figcaption>
          </figure>

          <div className="kit-bloc flex min-w-0 flex-col gap-2">
            <FacadeValeurs b={b} lots={lots} scenario={vue.scenario} annee={vue.annee} travaux={vueApres ? travaux : undefined} className="min-h-[200px] flex-1" />
            <LegendeScenario scenario={vue.scenario} />
          </div>
        </div>
      )}
    </div>
  )
}
