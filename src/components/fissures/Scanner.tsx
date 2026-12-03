/**
 * Le scanner de fissures, étape par étape (cahier § 8 bis) :
 *   1. Photo : prendre ou importer une photo (ou essayer avec un exemple) ;
 *   2. Pièce : 1 € (23,25 mm) ou 2 € (25,75 mm), posée à côté pour l'échelle ;
 *   3. Analyse : image réduite côté navigateur (≤ 1 568 px, JPEG 0,85) puis POST /api/fissure ;
 *      sans clé API ou si la confiance est faible : mesure manuelle en 4 clics (règle de trois) ;
 *   4. Résultat : largeur, classement, orientation, cause probable, confiance ; emplacement dans l'immeuble ;
 *      enregistrement dans le suivi (ce qui affine le diagnostic, ajoute une zone en 3D et une annexe au Kit AG).
 */
import {
  ArrowRight,
  Box,
  Camera,
  CircleCheck,
  Coins,
  FileText,
  ImageUp,
  LoaderCircle,
  Ruler,
  ScanLine,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { dateFr } from '../../format'
import { lien, naviguer } from '../../router'
import { useBatiScore } from '../../store'
import type { MesureFissure } from '../../types'
import { Badge, Bouton, cx, Encadre, LienBouton } from '../../ui'
import { enregistrerMesure } from './actions'
import { analyserFissure, type ResultatIA } from './api'
import ChoixEmplacement from './ChoixEmplacement'
import DessinPiece from './DessinPiece'
import { preparerFichier, preparerPhoto, TAILLE_MAX_ANALYSE } from './image'
import MesureManuelle, { Reperes, type GuideMesure } from './MesureManuelle'
import {
  arrondiMm,
  calculManuel,
  dateLocaleIso,
  EXEMPLES,
  GRAVITES,
  graviteDe,
  libelleEmplacement,
  mm,
  nouvelIdMesure,
  ORIENTATIONS,
  PIECES,
  urlPublique,
  type ExempleFissure,
  type IdPiece,
  type OrientationFissure,
  type Point,
} from './modele'
import ResultatMesure, { PastilleGravite, type DetailResultat } from './ResultatMesure'
import { useLargeur } from './useLargeur'

type Etape = 'photo' | 'piece' | 'analyse' | 'manuel' | 'resultat' | 'enregistre'

interface PhotoCourante {
  src: string
  largeur: number
  hauteur: number
  miniature: string
  poidsKo: number
  exemple: ExempleFissure | null
}

interface MesureEnCours {
  largeurMm: number
  methode: 'ia' | 'manuelle'
  mmParPixel?: number
}

const ETAPES: Array<{ titre: string; icone: ReactNode }> = [
  { titre: 'Photo', icone: <Camera size={15} aria-hidden /> },
  { titre: 'Pièce', icone: <Coins size={15} aria-hidden /> },
  { titre: 'Analyse', icone: <ScanLine size={15} aria-hidden /> },
  { titre: 'Résultat', icone: <Ruler size={15} aria-hidden /> },
]

const INDEX: Record<Etape, number> = { photo: 0, piece: 1, analyse: 2, manuel: 2, resultat: 3, enregistre: 3 }

const attendre = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))

/** Petits pictogrammes des 4 formes de fissure. */
function IconeOrientation({ o }: { o: OrientationFissure }) {
  const d: Record<OrientationFissure, string> = {
    verticale: 'M12 2 L11 6 L13 9 L11.5 13 L13 17 L12 22',
    horizontale: 'M2 12 L6 11 L9 13 L13 11.5 L17 13 L22 12',
    escalier: 'M3 4 H8 V9 H13 V14 H18 V19 H21',
    oblique: 'M4 20 L8 15 L9.5 16 L14 9 L15.5 10 L20 4',
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <path d={d[o]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ChoixOrientation({ valeur, onChange }: { valeur: OrientationFissure; onChange: (o: OrientationFissure) => void }) {
  return (
    <div role="radiogroup" aria-label="Forme de la fissure" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {(Object.keys(ORIENTATIONS) as OrientationFissure[]).map((o) => {
        const actif = o === valeur
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={actif}
            onClick={() => onChange(o)}
            className={cx(
              'flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ring-1 ring-inset transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
              actif ? 'bg-teal-50 text-teal-900 ring-teal-400' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50',
            )}
          >
            <IconeOrientation o={o} />
            {ORIENTATIONS[o].libelle}
          </button>
        )
      })}
    </div>
  )
}

interface Cadre {
  x: number
  y: number
  w: number
  h: number
}

/** Cadre 4:3 autour des 4 repères (avec une marge), pour zoomer sur la mesure. Null si autant montrer toute la photo. */
function cadreAutour(points: Point[], largeur: number, hauteur: number): Cadre | null {
  if (points.length < 4) return null
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  let x0 = Math.min(...xs)
  let x1 = Math.max(...xs)
  let y0 = Math.min(...ys)
  let y1 = Math.max(...ys)
  const marge = Math.max(40, 0.45 * Math.max(x1 - x0, y1 - y0))
  x0 -= marge
  x1 += marge
  y0 -= marge
  y1 += marge
  let w = Math.max(x1 - x0, 0.25 * largeur, 160)
  let h = y1 - y0
  if (w / h < 4 / 3) w = (h * 4) / 3
  else h = (w * 3) / 4
  if (w >= largeur * 0.8 || h >= hauteur * 0.8) return null
  const cx0 = (x0 + x1) / 2 - w / 2
  const cy0 = (y0 + y1) / 2 - h / 2
  return { x: Math.min(Math.max(cx0, 0), largeur - w), y: Math.min(Math.max(cy0, 0), hauteur - h), w, h }
}

/** Photo avec, si besoin, les repères de la mesure manuelle ; `zoom` recadre sur la zone mesurée. */
function ApercuPhoto({
  photo,
  points,
  largeurMm,
  diametreMm,
  className,
  zoom = false,
}: {
  photo: PhotoCourante
  points?: Point[]
  largeurMm?: number | null
  diametreMm: number
  className?: string
  zoom?: boolean
}) {
  const [ref, l] = useLargeur<HTMLDivElement>(320)
  const recadrage = zoom && points ? cadreAutour(points, photo.largeur, photo.hauteur) : null
  const cadre: Cadre = recadrage ?? { x: 0, y: 0, w: photo.largeur, h: photo.hauteur }
  const k = Math.max(0.05, l / cadre.w)
  const grossissement = photo.largeur / cadre.w
  return (
    <div ref={ref} className={cx('relative overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-200', className)}>
      <svg
        viewBox={`${cadre.x} ${cadre.y} ${cadre.w} ${cadre.h}`}
        className="block h-auto w-full"
        style={{ aspectRatio: `${cadre.w} / ${cadre.h}` }}
        role="img"
        aria-label={recadrage ? 'Zoom sur la mesure : la pièce de monnaie et la fissure, avec les repères' : 'Photo de la fissure'}
      >
        <image href={photo.src} x={0} y={0} width={photo.largeur} height={photo.hauteur} preserveAspectRatio="none" />
        {points && points.length > 0 && <Reperes points={points} echelle={k} diametreMm={diametreMm} largeurMm={largeurMm} cible={null} avecEtiquettes />}
      </svg>
      {recadrage && (
        <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-slate-900/75 px-2 py-0.5 text-[11px] font-semibold text-white">
          Zoom ×{grossissement.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} sur la mesure
        </span>
      )}
    </div>
  )
}

/** Animation d'analyse : balayage lumineux sur la photo et étapes qui se cochent. */
function Analyse({ photo, onAnnuler }: { photo: PhotoCourante; onAnnuler: () => void }) {
  const [t, setT] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setT((x) => x + 1), 450)
    return () => window.clearInterval(id)
  }, [])
  const etapes = ['Envoi de la photo réduite', 'Repérage de la pièce de monnaie', 'Mise à l’échelle', 'Mesure de la fissure']
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_260px] md:items-center">
      <div className="relative overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-200">
        <style>{'@keyframes balayage-fissure{0%{transform:translateY(-30%)}100%{transform:translateY(330%)}}'}</style>
        <img src={photo.src} alt="Photo en cours d’analyse" className="block h-auto w-full opacity-90" style={{ aspectRatio: `${photo.largeur} / ${photo.hauteur}` }} />
        <div className="pointer-events-none absolute inset-0 bg-teal-950/25" />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1/4"
          style={{
            background: 'linear-gradient(to bottom, rgba(45,212,191,0) 0%, rgba(45,212,191,.28) 70%, rgba(153,246,228,.95) 96%, rgba(45,212,191,0) 100%)',
            animation: 'balayage-fissure 1.7s cubic-bezier(.45,.05,.55,.95) infinite',
          }}
        />
        <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.07) 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
      </div>
      <div>
        <p className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900">
          <LoaderCircle size={20} className="animate-spin text-teal-600" aria-hidden /> Analyse de la photo…
        </p>
        <ul className="mt-3 space-y-2" aria-live="polite">
          {etapes.map((e, i) => {
            const fait = t > i
            return (
              <li key={e} className={cx('flex items-center gap-2 text-sm transition', fait ? 'text-slate-800' : 'text-slate-400')}>
                {fait ? <CircleCheck size={17} className="shrink-0 text-emerald-600" aria-hidden /> : <span className="h-[17px] w-[17px] shrink-0 rounded-full border-2 border-slate-300" />}
                {e}
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-xs text-slate-500">Photo réduite à {TAILLE_MAX_ANALYSE.toLocaleString('fr-FR')} px maximum avant l’envoi ({photo.poidsKo} Ko). Elle n’est pas conservée sur le serveur.</p>
        <Bouton variante="fantome" taille="sm" className="mt-3" onClick={onAnnuler}>
          Annuler
        </Bouton>
      </div>
    </div>
  )
}

export default function Scanner({ onVoirSuivi }: { onVoirSuivi?: () => void }) {
  const setScenario = useBatiScore((s) => s.setScenario)
  const setApresTravaux = useBatiScore((s) => s.setApresTravaux)
  const [etape, setEtape] = useState<Etape>('photo')
  const [photo, setPhoto] = useState<PhotoCourante | null>(null)
  const [piece, setPiece] = useState<IdPiece>('1')
  const [ia, setIa] = useState<ResultatIA | null>(null)
  const [raisonManuel, setRaisonManuel] = useState<string | null>(null)
  const [points, setPoints] = useState<Point[]>([])
  const [mesure, setMesure] = useState<MesureEnCours | null>(null)
  const [orientation, setOrientation] = useState<OrientationFissure>('verticale')
  const [emplacement, setEmplacement] = useState('angle-se-rdc')
  const [enregistree, setEnregistree] = useState<MesureFissure | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [preparation, setPreparation] = useState(false)
  const [survol, setSurvol] = useState(false)
  const analyseEnCours = useRef<AbortController | null>(null)
  const carte = useRef<HTMLDivElement>(null)
  const premierRendu = useRef(true)

  // Remonte en haut du scanner à chaque étape (utile sur téléphone), sauf à l'ouverture de la page.
  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false
      return
    }
    const el = carte.current
    if (!el) return
    const r = el.getBoundingClientRect()
    if (r.top < 56 || r.top > window.innerHeight * 0.5) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [etape])

  useEffect(() => () => analyseEnCours.current?.abort(), [])

  const diametre = PIECES[piece].diametreMm
  const calcul = calculManuel(points, diametre)
  const exemple = photo?.exemple ?? null
  const guide: GuideMesure | null =
    photo && exemple
      ? (() => {
          const kx = photo.largeur / exemple.largeurImage
          const ky = photo.hauteur / exemple.hauteurImage
          const s = (p: Point): Point => ({ x: p.x * kx, y: p.y * ky })
          return { bordsPiece: [s(exemple.bordsPiece[0]), s(exemple.bordsPiece[1])], bordsFissure: [s(exemple.bordsFissure[0]), s(exemple.bordsFissure[1])] }
        })()
      : null

  function reinitialiserMesure() {
    analyseEnCours.current?.abort()
    setIa(null)
    setRaisonManuel(null)
    setPoints([])
    setMesure(null)
    setEnregistree(null)
    setErreur(null)
  }

  async function chargerPhoto(preparer: () => Promise<Omit<PhotoCourante, 'exemple'>>, ex: ExempleFissure | null) {
    reinitialiserMesure()
    setPreparation(true)
    try {
      const p = await preparer()
      setPhoto({ ...p, exemple: ex })
      if (ex) {
        setPiece(ex.piece)
        setOrientation(ex.orientation)
        setEmplacement(ex.emplacement)
      } else {
        setOrientation('verticale')
      }
      setEtape('piece')
    } catch (e) {
      setErreur(e instanceof Error && e.message.includes('image') ? 'Impossible de lire cette photo. Essayez une photo au format JPEG ou PNG.' : 'Impossible de préparer cette photo. Essayez-en une autre.')
    } finally {
      setPreparation(false)
    }
  }

  function surFichier(f: File | null | undefined) {
    if (!f) return
    void chargerPhoto(async () => {
      const p = await preparerFichier(f)
      return { src: p.dataUrl, largeur: p.largeur, hauteur: p.hauteur, miniature: p.miniature, poidsKo: p.poidsKo }
    }, null)
  }

  function surExemple(ex: ExempleFissure) {
    void chargerPhoto(async () => {
      const p = await preparerPhoto(urlPublique(ex.fichier))
      return { src: p.dataUrl, largeur: p.largeur, hauteur: p.hauteur, miniature: p.miniature, poidsKo: p.poidsKo }
    }, ex)
  }

  function surDepot(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setSurvol(false)
    surFichier(e.dataTransfer.files?.[0])
  }

  async function analyser() {
    if (!photo) return
    analyseEnCours.current?.abort()
    const ctrl = new AbortController()
    analyseEnCours.current = ctrl
    setIa(null)
    setRaisonManuel(null)
    setMesure(null)
    setEtape('analyse')
    // Durée minimale : on laisse le temps de voir le balayage, même si le serveur répond tout de suite.
    const [r] = await Promise.all([analyserFissure(photo.src, piece, ctrl.signal), attendre(1900)])
    if (ctrl.signal.aborted) return
    if (r.mode === 'ia') {
      setIa(r)
      setOrientation(r.orientation)
      setMesure({ largeurMm: arrondiMm(r.largeurMm), methode: 'ia' })
      setEtape('resultat')
    } else {
      setRaisonManuel(r.raison)
      setPoints([])
      setEtape('manuel')
    }
  }

  function mesurerALaMain() {
    setRaisonManuel(null)
    setPoints([])
    setEtape('manuel')
  }

  function validerManuel() {
    if (!calcul) return
    setMesure({ largeurMm: arrondiMm(calcul.largeurMm), methode: 'manuelle', mmParPixel: calcul.mmParPixel })
    setEtape('resultat')
  }

  function enregistrer() {
    if (!photo || !mesure) return
    const largeur = arrondiMm(mesure.largeurMm)
    const m: MesureFissure = {
      id: nouvelIdMesure(),
      date: dateLocaleIso(),
      largeurMm: largeur,
      localisation: libelleEmplacement(emplacement),
      emplacement,
      orientation,
      methode: photo.exemple ? 'exemple' : mesure.methode,
      confiance: mesure.methode === 'ia' && ia ? ia.confiance : undefined,
      gravite: graviteDe(largeur),
      cause: mesure.methode === 'ia' && ia?.cause ? ia.cause : ORIENTATIONS[orientation].piste,
      miniature: photo.miniature,
    }
    enregistrerMesure(m)
    setEnregistree(m)
    setEtape('enregistre')
  }

  function nouvellePhoto() {
    reinitialiserMesure()
    setPhoto(null)
    setEtape('photo')
  }

  const index = INDEX[etape]
  const detailsResultat: DetailResultat[] = []
  if (mesure) {
    detailsResultat.push({ libelle: 'Orientation', valeur: ORIENTATIONS[orientation].libelle })
    if (mesure.methode === 'ia' && ia) {
      if (ia.forme) detailsResultat.push({ libelle: 'Forme', valeur: ia.forme })
      detailsResultat.push({ libelle: 'Cause probable', valeur: ia.cause || ORIENTATIONS[orientation].piste })
      if (ia.remarque) detailsResultat.push({ libelle: 'Remarque de l’IA', valeur: ia.remarque })
    } else {
      if (exemple) detailsResultat.push({ libelle: 'Forme', valeur: exemple.forme })
      detailsResultat.push({ libelle: 'Piste (selon la forme)', valeur: ORIENTATIONS[orientation].piste })
    }
    detailsResultat.push({ libelle: 'Échelle', valeur: `${PIECES[piece].libelle} (${diametre.toLocaleString('fr-FR')} mm)` })
  }

  return (
    <div ref={carte} className="min-w-0 scroll-mt-20 rounded-3xl border border-slate-200/80 bg-white shadow-carte">
      {/* Étapes */}
      <ol className="flex items-center gap-1 overflow-x-auto border-b border-slate-100 px-3 py-3 sm:px-5" aria-label="Étapes du scanner">
        {ETAPES.map((e, i) => {
          const actif = i === index
          const fait = i < index
          return (
            <li key={e.titre} className="flex shrink-0 items-center" aria-current={actif ? 'step' : undefined}>
              <span
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold sm:px-3 sm:text-sm',
                  actif ? 'bg-teal-600 text-white shadow-sm' : fait ? 'bg-teal-50 text-teal-800' : 'text-slate-400',
                )}
              >
                {fait ? <CircleCheck size={15} aria-hidden /> : e.icone}
                <span className={cx(!actif && 'hidden min-[420px]:inline')}>{e.titre}</span>
                <span className="sr-only">{fait ? ' (fait)' : ''}</span>
              </span>
              {i < ETAPES.length - 1 && <span className={cx('mx-1 h-px w-4 sm:w-8', i < index ? 'bg-teal-300' : 'bg-slate-200')} aria-hidden />}
            </li>
          )
        })}
        {etape === 'manuel' && (
          <Badge className="ml-auto hidden min-[440px]:inline-flex" ton="orange">
            mesure manuelle
          </Badge>
        )}
        {(etape === 'resultat' || etape === 'enregistre') && mesure?.methode === 'ia' && (
          <Badge className="ml-auto hidden min-[440px]:inline-flex" ton="teal" icone={<Sparkles size={11} aria-hidden />}>
            analyse IA
          </Badge>
        )}
      </ol>

      <div className="p-4 sm:p-6">
        {erreur && (
          <Encadre ton="alerte" icone={<TriangleAlert size={18} />} className="mb-4">
            {erreur}
          </Encadre>
        )}

        {/* 1. Photo -------------------------------------------------------- */}
        {etape === 'photo' && (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setSurvol(true)
            }}
            onDragLeave={() => setSurvol(false)}
            onDrop={surDepot}
            className="relative"
          >
            <h2 className="font-display text-xl font-bold text-slate-900">Photographiez la fissure, une pièce posée à côté</h2>
            <p className="mt-1 text-sm text-slate-600">La pièce de monnaie sert de règle : son diamètre est connu au centième de millimètre.</p>
            <div className={cx('mt-4 grid gap-3 sm:grid-cols-2', survol && 'rounded-2xl ring-2 ring-teal-400 ring-offset-4')}>
              <label className="group flex cursor-pointer items-center gap-4 rounded-2xl bg-teal-600 p-4 text-white shadow-sm transition hover:bg-teal-700 focus-within:ring-2 focus-within:ring-teal-500 focus-within:ring-offset-2">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/15">
                  <Camera size={24} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-base font-semibold">Prendre une photo</span>
                  <span className="block text-sm text-teal-50">Avec l’appareil photo du téléphone</span>
                </span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    surFichier(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
              <label className="group flex cursor-pointer items-center gap-4 rounded-2xl bg-white p-4 text-slate-800 ring-1 ring-inset ring-slate-300 transition hover:bg-slate-50 focus-within:ring-2 focus-within:ring-teal-500">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">
                  <ImageUp size={24} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-base font-semibold">Importer une photo</span>
                  <span className="block text-sm text-slate-500">Depuis la galerie, ou glissez-la ici</span>
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    surFichier(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
            </div>

            <div className="mt-6">
              <p className="text-sm font-semibold text-slate-800">Pas de fissure sous la main ? Essayez avec un exemple</p>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                {EXEMPLES.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => surExemple(ex)}
                    disabled={preparation}
                    className="group flex items-stretch gap-3 overflow-hidden rounded-2xl bg-white p-2 text-left ring-1 ring-inset ring-slate-200 transition hover:ring-teal-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-60"
                  >
                    <img src={urlPublique(ex.fichier)} alt="" className="h-20 w-28 shrink-0 rounded-xl object-cover sm:h-24 sm:w-32" loading="lazy" />
                    <span className="flex min-w-0 flex-col justify-center py-1 pr-1">
                      <span className="font-display text-sm font-semibold leading-snug text-slate-900 group-hover:text-teal-800">{ex.titre}</span>
                      <span className="mt-0.5 text-xs leading-snug text-slate-500">{ex.description}</span>
                      <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                        Essayer avec cet exemple <ArrowRight size={13} aria-hidden />
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 grid gap-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700 ring-1 ring-inset ring-slate-200 sm:grid-cols-3">
              <p>
                <strong className="block text-slate-900">Pièce collée au mur</strong>À moins de 3 cm de la fissure, bien à plat.
              </p>
              <p>
                <strong className="block text-slate-900">Photo de face</strong>Nette, à 20 ou 30 cm, sans zoom.
              </p>
              <p>
                <strong className="block text-slate-900">Bonne lumière</strong>Lumière du jour, sans ombre sur la pièce.
              </p>
            </div>

            {preparation && (
              <div className="absolute inset-0 grid place-items-center rounded-2xl bg-white/80">
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-700" role="status">
                  <LoaderCircle size={18} className="animate-spin text-teal-600" aria-hidden /> Préparation de la photo…
                </p>
              </div>
            )}
          </div>
        )}

        {/* 2. Pièce -------------------------------------------------------- */}
        {etape === 'piece' && photo && (
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_300px]">
            <div className="min-w-0">
              <ApercuPhoto photo={photo} diametreMm={diametre} />
              <p className="mt-2 text-xs text-slate-500">
                {exemple ? `Photo d’exemple · ` : ''}
                {photo.largeur} × {photo.hauteur} px · {photo.poidsKo} Ko
              </p>
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">Quelle pièce avez-vous posée à côté ?</h2>
              <div role="radiogroup" aria-label="Pièce posée à côté de la fissure" className="mt-3 grid grid-cols-2 gap-3">
                {(['1', '2'] as IdPiece[]).map((v) => {
                  const actif = v === piece
                  return (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={actif}
                      onClick={() => setPiece(v)}
                      className={cx(
                        'flex flex-col items-center gap-2 rounded-2xl px-3 py-4 text-center ring-inset transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
                        actif ? 'bg-teal-50 ring-2 ring-teal-500' : 'bg-white ring-1 ring-slate-200 hover:bg-slate-50',
                      )}
                    >
                      <span className="grid h-16 place-items-center">
                        <DessinPiece valeur={v} taille={62} />
                      </span>
                      <span className="font-display text-lg font-bold text-slate-900">{PIECES[v].court}</span>
                      <span className="text-xs font-semibold text-slate-500">{PIECES[v].diametreMm.toLocaleString('fr-FR')} mm de diamètre</span>
                    </button>
                  )
                })}
              </div>
              {exemple && (
                <p className="mt-3 text-xs text-slate-500">
                  Sur cette photo d’exemple, c’est une pièce de <strong className="text-slate-700">{PIECES[exemple.piece].court}</strong>.
                </p>
              )}
              <Bouton taille="lg" className="mt-5 w-full" icone={<Sparkles size={18} />} onClick={() => void analyser()}>
                Analyser la photo
              </Bouton>
              <Bouton variante="fantome" taille="sm" className="mt-2 w-full" onClick={nouvellePhoto}>
                Changer de photo
              </Bouton>
            </div>
          </div>
        )}

        {/* 3a. Analyse ----------------------------------------------------- */}
        {etape === 'analyse' && photo && (
          <Analyse
            photo={photo}
            onAnnuler={() => {
              analyseEnCours.current?.abort()
              setEtape('piece')
            }}
          />
        )}

        {/* 3b. Mesure manuelle (mode secours ou vérification) --------------- */}
        {etape === 'manuel' && photo && (
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">Mesurez la fissure en 4 clics</h2>
            <Encadre ton="info" icone={<Ruler size={18} />} className="mt-3">
              {raisonManuel ? (
                <>
                  <strong>Mode manuel.</strong> {raisonManuel}
                </>
              ) : (
                <>
                  <strong>Vérification à la main.</strong> Placez les repères vous-même pour contrôler l’estimation de l’IA.
                </>
              )}{' '}
              Règle de trois : la largeur de la fissure est à sa distance à l’écran ce que le diamètre de la pièce ({diametre.toLocaleString('fr-FR')} mm) est à la sienne.
            </Encadre>
            <div className="mt-4">
              <MesureManuelle
                src={photo.src}
                largeur={photo.largeur}
                hauteur={photo.hauteur}
                diametreMm={diametre}
                points={points}
                onPoints={setPoints}
                guide={guide}
                largeurMm={calcul ? arrondiMm(calcul.largeurMm) : null}
              />
            </div>
            <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0" aria-live="polite">
                {calcul ? (
                  <>
                    <p className="text-sm text-slate-600">
                      Largeur mesurée :{' '}
                      <strong className="font-display text-2xl font-bold tabular-nums text-slate-900">{mm(arrondiMm(calcul.largeurMm))}</strong>
                    </p>
                    <p className="text-xs text-slate-500">
                      {calcul.distanceFissure.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} px ÷ {calcul.distancePiece.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} px × {diametre.toLocaleString('fr-FR')} mm · 1 pixel ≈{' '}
                      {calcul.mmParPixel.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} mm
                    </p>
                    {calcul.distanceFissure < 3 && (
                      <p className="mt-1 text-xs font-semibold text-amber-800">La fissure fait moins de 3 pixels sur la photo : mesure approximative. Rapprochez-vous pour plus de précision.</p>
                    )}
                    {calcul.distancePiece < 40 && (
                      <p className="mt-1 text-xs font-semibold text-amber-800">La pièce paraît petite sur la photo : rapprochez-vous pour une mesure plus précise.</p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-slate-600">Placez les 4 points pour obtenir la largeur.</p>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {ia && (
                  <Bouton variante="fantome" onClick={() => setEtape('resultat')}>
                    Revenir à l’analyse IA
                  </Bouton>
                )}
                <Bouton taille="lg" disabled={!calcul} onClick={validerManuel} iconeDroite={<ArrowRight size={18} />}>
                  Valider la mesure
                </Bouton>
              </div>
            </div>
          </div>
        )}

        {/* 4. Résultat ----------------------------------------------------- */}
        {etape === 'resultat' && photo && mesure && (
          <div>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
              <div className="min-w-0">
                <ApercuPhoto photo={photo} points={mesure.methode === 'manuelle' ? points : undefined} largeurMm={mesure.largeurMm} diametreMm={diametre} zoom />
                {mesure.methode === 'ia' && (
                  <Bouton variante="secondaire" taille="sm" className="mt-3 w-full" icone={<Ruler size={15} />} onClick={mesurerALaMain}>
                    Vérifier à la main (4 clics)
                  </Bouton>
                )}
                {mesure.methode === 'manuelle' && (
                  <Bouton variante="fantome" taille="sm" className="mt-2 w-full" icone={<Ruler size={15} />} onClick={() => setEtape('manuel')}>
                    Ajuster les repères
                  </Bouton>
                )}
              </div>
              <div className="min-w-0">
                {mesure.methode === 'ia' && ia?.aVerifier && (
                  <Encadre ton="attention" icone={<TriangleAlert size={18} />} className="mb-4" titre="Confiance faible : vérifiez à la main">
                    {!ia.pieceVisible ? 'L’IA ne voit pas bien la pièce de monnaie. ' : !ia.fissureVisible ? 'L’IA ne voit pas nettement de fissure. ' : ''}
                    Placez vous-même les repères en 4 clics pour confirmer la largeur.{' '}
                    <button type="button" onClick={mesurerALaMain} className="font-semibold text-amber-900 underline underline-offset-2">
                      Mesurer à la main
                    </button>
                  </Encadre>
                )}
                <ResultatMesure
                  largeurMm={mesure.largeurMm}
                  methode={mesure.methode}
                  confiance={mesure.methode === 'ia' ? ia?.confiance : null}
                  details={detailsResultat}
                  largeurVraieMm={exemple?.largeurVraieMm}
                  mmParPixel={mesure.mmParPixel}
                />
              </div>
            </div>

            <div className="mt-6 grid gap-5 border-t border-slate-100 pt-5">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">Quelle forme a la fissure ?</h3>
                <p className="mb-2.5 text-sm text-slate-500">{mesure.methode === 'ia' ? 'Proposée par l’IA, modifiable.' : 'Elle aide à comprendre la cause.'}</p>
                <ChoixOrientation valeur={orientation} onChange={setOrientation} />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">Où se trouve-t-elle ?</h3>
                <p className="mb-2.5 text-sm text-slate-500">Elle apparaîtra à cet endroit dans le jumeau 3D.</p>
                <ChoixEmplacement valeur={emplacement} onChange={setEmplacement} />
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-end">
              <Bouton variante="fantome" onClick={nouvellePhoto}>
                Nouvelle photo
              </Bouton>
              <Bouton taille="lg" icone={<CircleCheck size={18} />} onClick={enregistrer}>
                Enregistrer dans le suivi
              </Bouton>
            </div>
          </div>
        )}

        {/* Mesure enregistrée ---------------------------------------------- */}
        {etape === 'enregistre' && enregistree && photo && (
          <div className="animate-apparition">
            <div className="grid gap-5 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)] sm:items-center">
              <div className="relative min-w-0">
                <ApercuPhoto
                  photo={photo}
                  points={mesure?.methode === 'manuelle' ? points : undefined}
                  largeurMm={enregistree.largeurMm}
                  diametreMm={diametre}
                  zoom
                />
                <span className="absolute bottom-2 left-2">
                  <PastilleGravite gravite={enregistree.gravite} className="shadow-sm" />
                </span>
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                  <CircleCheck size={15} aria-hidden /> Enregistrée dans le suivi
                </span>
                <h2 className="mt-2 font-display text-2xl font-bold text-slate-900">
                  {mm(enregistree.largeurMm)} · {GRAVITES[enregistree.gravite].libelle.toLowerCase()}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {enregistree.localisation.charAt(0).toUpperCase() + enregistree.localisation.slice(1)}, le {dateFr(enregistree.date)}.{' '}
                  <span className={cx('font-semibold', GRAVITES[enregistree.gravite].texte)}>{GRAVITES[enregistree.gravite].conseil}.</span>
                </p>
                <p className="mt-2 text-sm text-slate-600">Reprenez une photo au même endroit dans 1 à 3 mois : CasaScore vous dira si la fissure s’élargit.</p>
              </div>
            </div>
            <ul className="mt-5 grid gap-3 md:grid-cols-3">
              <li className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 ring-1 ring-inset ring-slate-200">
                <ScanLine size={18} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
                <span>
                  <strong className="text-slate-900">Diagnostic affiné :</strong> le risque « fissures » tient compte de la largeur mesurée.
                </span>
              </li>
              <li className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 ring-1 ring-inset ring-slate-200">
                <Box size={18} className="mt-0.5 shrink-0 text-teal-700" aria-hidden />
                <span>
                  <strong className="text-slate-900">Jumeau 3D :</strong> une zone apparaît à l’emplacement de la fissure, en scénario sécheresse.
                </span>
              </li>
              <li className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 ring-1 ring-inset ring-slate-200">
                <FileText size={18} className="mt-0.5 shrink-0 text-sky-700" aria-hidden />
                <span>
                  <strong className="text-slate-900">Kit AG :</strong> l’annexe « Suivi des fissures » est ajoutée au dossier.
                </span>
              </li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <Bouton
                icone={<Box size={16} />}
                onClick={() => {
                  setScenario('secheresse')
                  setApresTravaux(false)
                  naviguer('jumeau')
                }}
              >
                Voir en 3D (sécheresse)
              </Bouton>
              <LienBouton href={lien('kit-ag')} variante="secondaire" icone={<FileText size={16} />}>
                Voir le Kit AG
              </LienBouton>
              {onVoirSuivi && (
                <Bouton variante="secondaire" onClick={onVoirSuivi}>
                  Voir le suivi
                </Bouton>
              )}
              <Bouton variante="fantome" icone={<Camera size={16} />} onClick={nouvellePhoto}>
                Mesurer une autre fissure
              </Bouton>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
