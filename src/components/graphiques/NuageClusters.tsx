/**
 * Nuage de points des profils d'immeubles (cahier § 15.3, analyse 2) : les immeubles collectifs de la commune
 * projetés sur les deux premiers axes d'une ACP, colorés par profil (K-means). L'immeuble de la démo est une étoile,
 * ses 5 jumeaux sont cerclés. Le survol donne le point le plus proche (pas besoin de viser un pixel) ;
 * la légende isole un profil au survol ou au clic. Les numéros posés au centre de chaque groupe doublent la couleur.
 */
import { useCallback, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { Jumeau, ProfilCluster } from '../../donnees/types'
import { cx } from '../../ui'
import { BulleGraphique, Cle, type LigneBulle } from './elements'
import { cheminEtoile, COULEURS, couleurProfil, domaineJoli, echelle, nb, positionDans, useLargeur, useToucherDehors } from './outils'

const ARGILE = ['nulle', 'faible', 'moyenne', 'forte']

type Cible = { type: 'demo' } | { type: 'jumeau'; i: number } | { type: 'point'; profil: number; i: number }

export interface PropsNuageClusters {
  points: Array<[number, number, number]>
  demo: [number, number] | null
  jumeaux: Array<[number, number]>
  detailsJumeaux: Jumeau[]
  profils: ProfilCluster[]
  clusterDemo: number
  varianceExpliquee: number[]
  nomDemo: string
  commune: string
  /** Nombre total d'immeubles analysés (les points affichés sont un échantillon). */
  total: number
}

export default function NuageClusters({ points, demo, jumeaux, detailsJumeaux, profils, clusterDemo, varianceExpliquee, nomDemo, commune, total }: PropsNuageClusters) {
  const [refConteneur, largeur] = useLargeur<HTMLDivElement>(720)
  const refSvg = useRef<SVGSVGElement>(null)
  const [cible, setCible] = useState<Cible | null>(null)
  const [survolProfil, setSurvolProfil] = useState<number | null>(null)
  const [profilEpingle, setProfilEpingle] = useState<number | null>(null)
  const fermer = useCallback(() => setCible(null), [])
  useToucherDehors(refConteneur, cible !== null, fermer)

  const etroit = largeur < 560
  const hauteur = etroit ? 300 : 400
  const m = { g: 30, d: 12, h: 14, b: 26 }
  const isole = survolProfil ?? profilEpingle

  const geo = useMemo(() => {
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    const etendre = (x: number, y: number) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
    for (const p of points) etendre(p[0], p[1])
    if (demo) etendre(demo[0], demo[1])
    for (const j of jumeaux) etendre(j[0], j[1])
    if (!Number.isFinite(x0)) {
      x0 = -1
      x1 = 1
      y0 = -1
      y1 = 1
    }
    const dx = domaineJoli(x0, x1, etroit ? 4 : 8)
    const dy = domaineJoli(y0, y1, 5)
    const x = echelle(dx.domaine, [m.g, largeur - m.d])
    const y = echelle(dy.domaine, [hauteur - m.b, m.h])
    const px = points.map((p) => [x(p[0]), y(p[1]), p[2]] as const)
    // Centre de chaque profil (moyenne des points) pour y poser son numéro.
    const sommes = new Map<number, { x: number; y: number; n: number }>()
    for (const p of px) {
      const s = sommes.get(p[2]) ?? { x: 0, y: 0, n: 0 }
      s.x += p[0]
      s.y += p[1]
      s.n++
      sommes.set(p[2], s)
    }
    const centres = [...sommes.entries()].map(([id, s]) => ({ id, x: s.x / s.n, y: s.y / s.n }))
    return {
      x,
      y,
      px,
      centres,
      ticksX: dx.graduations,
      ticksY: dy.graduations,
      demo: demo ? ([x(demo[0]), y(demo[1])] as const) : null,
      jumeaux: jumeaux.map((j) => [x(j[0]), y(j[1])] as const),
    }
  }, [points, demo, jumeaux, largeur, hauteur, etroit, m.g, m.d, m.h, m.b])

  const numero = (id: number) => profils.findIndex((p) => p.id === id) + 1 || id + 1
  const profil = (id: number) => profils.find((p) => p.id === id)

  const chercher = (e: PointerEvent<SVGSVGElement>) => {
    if (!refSvg.current) return
    const { x, y } = positionDans(e, refSvg.current)
    const d2 = (a: number, b: number) => (a - x) * (a - x) + (b - y) * (b - y)
    if (geo.demo && d2(geo.demo[0], geo.demo[1]) < 16 * 16) return setCible({ type: 'demo' })
    let meilleur = -1
    let dMin = 14 * 14
    geo.jumeaux.forEach((j, i) => {
      const d = d2(j[0], j[1])
      if (d < dMin) {
        dMin = d
        meilleur = i
      }
    })
    if (meilleur >= 0) return setCible({ type: 'jumeau', i: meilleur })
    let iMin = -1
    dMin = 22 * 22
    for (let i = 0; i < geo.px.length; i++) {
      const p = geo.px[i]
      if (isole !== null && p[2] !== isole) continue
      const d = d2(p[0], p[1])
      if (d < dMin) {
        dMin = d
        iMin = i
      }
    }
    setCible(iMin >= 0 ? { type: 'point', profil: geo.px[iMin][2], i: iMin } : null)
  }

  // Contenu de la bulle
  let bulle: { x: number; y: number; titre: string; lignes: LigneBulle[]; note?: string } | null = null
  if (cible?.type === 'demo' && geo.demo) {
    const p = profil(clusterDemo)
    bulle = {
      x: geo.demo[0],
      y: geo.demo[1],
      titre: `${nomDemo} (immeuble de la démo)`,
      lignes: [{ cle: { forme: 'etoile', couleur: COULEURS.etoile }, valeur: `Profil ${numero(clusterDemo)}`, libelle: p?.nom ?? '' }],
    }
  } else if (cible?.type === 'jumeau') {
    const j = detailsJumeaux[cible.i]
    const pos = geo.jumeaux[cible.i]
    if (pos) {
      bulle = {
        x: pos[0],
        y: pos[1],
        titre: `Jumeau n° ${cible.i + 1}${j ? ` · similarité ${nb(j.similarite)} %` : ''}`,
        lignes: j
          ? [
              { valeur: `${j.annee_imputee ? '≈ ' : ''}${j.annee}`, libelle: 'année de construction' },
              { valeur: `${nb(j.niveaux)} niveaux`, libelle: `${nb(j.hauteur)} m de haut` },
              { valeur: nb(j.logements), libelle: 'logements' },
              { valeur: `DPE ${j.dpe ?? '?'}`, libelle: `argile ${j.argile ?? 'inconnue'}` },
              { valeur: j.distance_m >= 1000 ? `${nb(j.distance_m / 1000, 1)} km` : `${nb(j.distance_m)} m`, libelle: 'de l’immeuble de la démo' },
            ]
          : [{ valeur: '—', libelle: 'détails indisponibles' }],
      }
    }
  } else if (cible?.type === 'point') {
    const p = profil(cible.profil)
    const pos = geo.px[cible.i]
    if (pos) {
      bulle = {
        x: pos[0],
        y: pos[1],
        titre: `Profil ${numero(cible.profil)}${p ? ` · ${nb(p.n)} immeubles` : ''}`,
        lignes: p
          ? [
              { cle: { forme: 'point', couleur: couleurProfil(cible.profil) }, valeur: p.annee_mediane, libelle: 'année médiane' },
              { valeur: `${nb(p.hauteur_mediane, 1)} m`, libelle: `de haut, ${nb(p.logements_median)} logements (médianes)` },
              { valeur: `DPE ${p.dpe_median}`, libelle: `argile ${ARGILE[p.argile_mediane] ?? '?'} (médianes)` },
              { valeur: `${nb(p.score_moyen, 1)} / 100`, libelle: 'score BatiScore moyen' },
            ]
          : [{ valeur: '—', libelle: 'profil inconnu' }],
        note: p?.nom,
      }
    }
  }

  const opacitePoint = (id: number) => (isole === null ? 0.5 : id === isole ? 0.75 : 0.07)
  const v1 = varianceExpliquee[0]
  const v2 = varianceExpliquee[1]

  return (
    <div ref={refConteneur} className="w-full select-none">
      <p className="mb-0.5 text-[11px] font-medium text-slate-500">Axe 2 de l’ACP{v2 !== undefined ? ` (${nb(v2, 1)} % de la variance)` : ''}</p>
      <div className="relative">
        <svg
          ref={refSvg}
          width={largeur}
          height={hauteur}
          viewBox={`0 0 ${largeur} ${hauteur}`}
          role="img"
          aria-label={`Nuage de points de ${nb(total)} immeubles collectifs de ${commune}, en ${profils.length} profils. ${nomDemo} appartient au profil ${numero(clusterDemo)} : ${profil(clusterDemo)?.nom ?? ''}.`}
          className="block"
          style={{ touchAction: 'pan-y' }}
          onPointerMove={chercher}
          onPointerDown={chercher}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setCible(null)}
        >
          {geo.ticksY.map((t) => (
            <g key={`y${t}`}>
              <line x1={m.g} x2={largeur - m.d} y1={geo.y(t)} y2={geo.y(t)} stroke={COULEURS.grille} />
              <text x={m.g - 6} y={geo.y(t)} dy="0.32em" textAnchor="end" fontSize={10.5} fill={COULEURS.texte3}>
                {nb(t)}
              </text>
            </g>
          ))}
          {geo.ticksX.map((t) => (
            <g key={`x${t}`}>
              <line x1={geo.x(t)} x2={geo.x(t)} y1={m.h} y2={hauteur - m.b} stroke={COULEURS.grille} />
              <text x={geo.x(t)} y={hauteur - m.b + 16} textAnchor="middle" fontSize={10.5} fill={COULEURS.texte3}>
                {nb(t)}
              </text>
            </g>
          ))}

          {/* Les immeubles (échantillon) */}
          <g>
            {geo.px.map((p, i) => (
              <circle key={i} cx={p[0]} cy={p[1]} r={etroit ? 2.4 : 3} fill={couleurProfil(p[2])} fillOpacity={opacitePoint(p[2])} />
            ))}
          </g>

          {/* Point survolé */}
          {cible?.type === 'point' && geo.px[cible.i] && (
            <circle cx={geo.px[cible.i][0]} cy={geo.px[cible.i][1]} r={5.5} fill={couleurProfil(cible.profil)} stroke="#fff" strokeWidth={2} pointerEvents="none" />
          )}

          {/* Numéro de chaque profil, au centre de son groupe */}
          {geo.centres.map((c) => (
            <g key={`c${c.id}`} opacity={isole === null || isole === c.id ? 1 : 0.25} pointerEvents="none">
              <circle cx={c.x} cy={c.y} r={11} fill="#fff" stroke={couleurProfil(c.id)} strokeWidth={2.5} />
              <text x={c.x} y={c.y} dy="0.35em" textAnchor="middle" fontSize={12} fontWeight={700} fill={COULEURS.encre}>
                {numero(c.id)}
              </text>
            </g>
          ))}

          {/* Les 5 jumeaux */}
          {geo.jumeaux.map((j, i) => (
            <g key={`j${i}`} pointerEvents="none">
              <circle cx={j[0]} cy={j[1]} r={cible?.type === 'jumeau' && cible.i === i ? 8.5 : 6.5} fill="none" stroke="#fff" strokeWidth={4} />
              <circle cx={j[0]} cy={j[1]} r={cible?.type === 'jumeau' && cible.i === i ? 8.5 : 6.5} fill="none" stroke={COULEURS.encre} strokeWidth={2} />
            </g>
          ))}

          {/* L'immeuble de la démo */}
          {geo.demo && (
            <g pointerEvents="none">
              <path d={cheminEtoile(geo.demo[0], geo.demo[1], cible?.type === 'demo' ? 15 : 13)} fill={COULEURS.etoile} stroke={COULEURS.encre} strokeWidth={1.6} strokeLinejoin="round" />
              {!etroit && (
                <text
                  x={geo.demo[0] + (geo.demo[0] > largeur - 170 ? -18 : 18)}
                  y={geo.demo[1] - 14}
                  textAnchor={geo.demo[0] > largeur - 170 ? 'end' : 'start'}
                  fontSize={12}
                  fontWeight={700}
                  fill={COULEURS.encre}
                  stroke="#fff"
                  strokeWidth={4}
                  paintOrder="stroke"
                  strokeLinejoin="round"
                >
                  {nomDemo}
                </text>
              )}
            </g>
          )}
        </svg>
        {bulle && <BulleGraphique x={bulle.x} y={bulle.y} largeur={largeur} hauteur={hauteur} titre={bulle.titre} lignes={bulle.lignes} note={bulle.note} />}
      </div>
      <p className="mt-0.5 text-right text-[11px] font-medium text-slate-500">Axe 1 de l’ACP{v1 !== undefined ? ` (${nb(v1, 1)} % de la variance)` : ''}</p>

      {/* Légende : survol ou clic pour isoler un profil */}
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2" aria-label="Profils d’immeubles">
        {profils.map((p) => {
          const estDemo = p.id === clusterDemo
          const actif = isole === p.id
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={profilEpingle === p.id}
                onMouseEnter={() => setSurvolProfil(p.id)}
                onMouseLeave={() => setSurvolProfil(null)}
                onFocus={() => setSurvolProfil(p.id)}
                onBlur={() => setSurvolProfil(null)}
                onClick={() => setProfilEpingle((e) => (e === p.id ? null : p.id))}
                className={cx(
                  'flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
                  actif ? 'bg-slate-100 ring-1 ring-inset ring-slate-300' : 'hover:bg-slate-50',
                  isole !== null && !actif && 'opacity-60',
                )}
              >
                <span
                  className="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white text-[11px] font-bold text-slate-900"
                  style={{ boxShadow: `inset 0 0 0 2.5px ${couleurProfil(p.id)}` }}
                >
                  {numero(p.id)}
                </span>
                <span className="min-w-0">
                  <span className={cx('block leading-snug text-slate-800', estDemo && 'font-semibold')}>{p.nom}</span>
                  <span className="text-slate-500">
                    {nb(p.n)} immeubles · score moyen {nb(p.score_moyen, 1)}
                    {estDemo && <strong className="ml-1 font-semibold text-teal-800">· profil de l’immeuble de la démo</strong>}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-2.5 text-xs text-slate-600">
        <li className="inline-flex items-center gap-1.5">
          <Cle forme="etoile" couleur={COULEURS.etoile} /> {nomDemo} (démo)
        </li>
        <li className="inline-flex items-center gap-1.5">
          <Cle forme="anneau" couleur={COULEURS.encre} /> ses 5 immeubles jumeaux
        </li>
        <li className="text-slate-500">Points affichés : un échantillon de {nb(points.length)} immeubles sur {nb(total)}.</li>
      </ul>
    </div>
  )
}
