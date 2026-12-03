/**
 * Courbe de tendance climatique 1990-2050 (cahier § 15.3, analyse 1) :
 * - bande d'incertitude entre les modèles CMIP6 (minimum et maximum, moyennés sur 11 ans) ;
 * - médiane des modèles (moyennée sur 11 ans) ;
 * - observations ERA5 année par année (barres grises) ;
 * - droite de tendance des modèles (régression linéaire) et tendance observée ;
 * - en option, les valeurs utilisées par le diagnostic (losanges violets si elles sont simulées).
 * Survol (souris, doigt) et flèches du clavier : un réticule suit l'année et la bulle donne toutes les valeurs.
 */
import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { PointSerieClimat } from '../../donnees/types'
import { BulleGraphique, type LigneBulle } from './elements'
import { borner, cheminAire, cheminBarre, cheminLigne, cheminLosange, COULEURS, domaineJoli, echelle, nb, positionDans, useLargeur, useToucherDehors, type Point } from './outils'

export interface Droite {
  a: number
  b: number
  debut: number
  fin: number
}

export interface PointScenario {
  annee: number
  valeur: number
}

export interface PropsCourbeTendance {
  serie: PointSerieClimat[]
  droite?: Droite | null
  droiteObs?: Droite | null
  couleur: string
  /** « j » pour jours, « n » pour nuits… */
  uniteCourte: string
  /** Titre de l'axe vertical, ex. « jours par an ». */
  titreAxe: string
  ariaLabel: string
  scenario?: PointScenario[] | null
  couleurScenario?: string
  libelleScenario?: string
}

const valide = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v)

export default function CourbeTendance({
  serie,
  droite,
  droiteObs,
  couleur,
  uniteCourte,
  titreAxe,
  ariaLabel,
  scenario,
  couleurScenario = COULEURS.simule,
  libelleScenario = 'Valeur du diagnostic',
}: PropsCourbeTendance) {
  const [refConteneur, largeur] = useLargeur<HTMLDivElement>(720)
  const refSvg = useRef<SVGSVGElement>(null)
  const [actif, setActif] = useState<number | null>(null)
  const fermer = useCallback(() => setActif(null), [])
  useToucherDehors(refConteneur, actif !== null, fermer)

  const etroit = largeur < 560
  const hauteur = etroit ? 250 : 320
  const m = { g: 34, d: etroit ? 10 : 16, h: 30, b: 26 }

  const points = useMemo(() => [...serie].filter((p) => valide(p.annee)).sort((x, y) => x.annee - y.annee), [serie])
  const an0 = points[0]?.annee ?? 1990
  const an1 = points[points.length - 1]?.annee ?? 2050
  const derniereObs = useMemo(() => {
    let a: number | null = null
    for (const p of points) if (valide(p.obs)) a = p.annee
    return a
  }, [points])

  const geo = useMemo(() => {
    const valeurDroite = (d: Droite | null | undefined, an: number) => (d ? d.a * an + d.b : null)
    let max = 0
    for (const p of points) {
      for (const v of [p.obs, p.med_l, p.max_l]) if (valide(v)) max = Math.max(max, v)
    }
    if (droite) max = Math.max(max, valeurDroite(droite, droite.debut) ?? 0, valeurDroite(droite, droite.fin) ?? 0)
    if (scenario) for (const s of scenario) if (valide(s.valeur)) max = Math.max(max, s.valeur)
    const { domaine, graduations } = domaineJoli(0, Math.max(1, max * 1.06), etroit ? 4 : 5)
    const x = echelle([an0 - 0.5, an1 + 0.5], [m.g, largeur - m.d])
    const y = echelle(domaine, [hauteur - m.b, m.h])
    const pas = Math.abs(x(an0 + 1) - x(an0))
    const lb = borner(pas * 0.55, 1.5, 9)
    const pt = (an: number, v: number | null | undefined): Point | null => (valide(v) ? [x(an), y(v)] : null)
    const median = cheminLigne(points.map((p) => pt(p.annee, p.med_l)))
    const bande = cheminAire(
      points.map((p) => pt(p.annee, p.max_l)),
      points.map((p) => pt(p.annee, p.min_l)),
    )
    const barres = points
      .filter((p) => valide(p.obs))
      .map((p) => ({ an: p.annee, d: cheminBarre(x(p.annee) - lb / 2, y(p.obs as number), lb, Math.max(0, y(0) - y(p.obs as number)), 1.5), vide: (p.obs as number) <= 0 }))
    const ligneDroite = (d: Droite | null | undefined) =>
      d ? { x1: x(d.debut), y1: y(d.a * d.debut + d.b), x2: x(d.fin), y2: y(d.a * d.fin + d.b) } : null
    // Ticks de l'axe des années : toutes les 10 ans (toutes les 20 ans sur petit écran).
    const ticksX: number[] = []
    const pasX = etroit ? 20 : 10
    for (let a = Math.ceil(an0 / pasX) * pasX; a <= an1; a += pasX) ticksX.push(a)
    if (!ticksX.includes(an1) && an1 % 5 === 0 && x(an1) - x(ticksX[ticksX.length - 1] ?? an0) > 40) ticksX.push(an1)
    return { x, y, graduations, domaine, median, bande, barres, droite: ligneDroite(droite), droiteObs: ligneDroite(droiteObs), ticksX, valeurDroite }
  }, [points, droite, droiteObs, scenario, largeur, hauteur, etroit, an0, an1, m.g, m.d, m.h, m.b])

  if (points.length < 2) {
    return <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Série climatique indisponible pour cette adresse.</p>
  }

  const { x, y } = geo
  const separation = derniereObs !== null ? x(derniereObs + 0.5) : null
  const pointActif = actif !== null ? points.find((p) => p.annee === actif) ?? null : null

  const choisir = (px: number) => {
    const an = Math.round(x.inverse(px))
    setActif(borner(an, an0, an1))
  }
  const surDeplacement = (e: PointerEvent<SVGSVGElement>) => {
    if (!refSvg.current) return
    choisir(positionDans(e, refSvg.current).x)
  }
  const surClavier = (e: KeyboardEvent<SVGSVGElement>) => {
    const pas = e.shiftKey ? 5 : 1
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const depart = actif ?? derniereObs ?? an0
      setActif(borner(depart + (e.key === 'ArrowRight' ? pas : -pas), an0, an1))
    } else if (e.key === 'Home') {
      e.preventDefault()
      setActif(an0)
    } else if (e.key === 'End') {
      e.preventDefault()
      setActif(an1)
    } else if (e.key === 'Escape') {
      setActif(null)
    }
  }

  let lignesBulle: LigneBulle[] = []
  if (pointActif) {
    const p = pointActif
    if (valide(p.obs)) lignesBulle.push({ cle: { forme: 'barre', couleur: COULEURS.gris }, valeur: `${nb(p.obs)} ${uniteCourte}`, libelle: 'observé (ERA5)' })
    if (valide(p.med_l)) lignesBulle.push({ cle: { forme: 'ligne', couleur }, valeur: `${nb(p.med_l, 1)} ${uniteCourte}`, libelle: 'médiane des modèles' })
    if (valide(p.min_l) && valide(p.max_l))
      lignesBulle.push({ cle: { forme: 'aire', couleur }, valeur: `${nb(p.min_l, 1)} à ${nb(p.max_l, 1)}`, libelle: 'écart entre modèles' })
    if (droite && p.annee >= droite.debut && p.annee <= droite.fin)
      lignesBulle.push({ cle: { forme: 'tirets', couleur: COULEURS.encre2 }, valeur: `${nb(geo.valeurDroite(droite, p.annee), 1)} ${uniteCourte}`, libelle: 'tendance des modèles' })
    const sc = scenario?.find((s) => s.annee === p.annee)
    if (sc) lignesBulle.push({ cle: { forme: 'losange', couleur: couleurScenario }, valeur: `${nb(sc.valeur, 1)} ${uniteCourte}`, libelle: libelleScenario.toLowerCase() })
  }
  if (lignesBulle.length === 0) lignesBulle = [{ valeur: '—', libelle: 'pas de donnée' }]

  const xActif = pointActif ? x(pointActif.annee) : 0
  const yBulle = pointActif && valide(pointActif.med_l) ? y(Math.max(pointActif.med_l, valide(pointActif.obs) ? pointActif.obs : 0)) : hauteur / 2

  return (
    <div ref={refConteneur} className="w-full select-none">
      <p className="mb-0.5 text-[11px] font-medium text-slate-500">{titreAxe}</p>
      <div className="relative">
      <svg
        ref={refSvg}
        width={largeur}
        height={hauteur}
        viewBox={`0 0 ${largeur} ${hauteur}`}
        role="img"
        aria-label={ariaLabel}
        tabIndex={0}
        className="block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        style={{ touchAction: 'pan-y' }}
        onPointerMove={surDeplacement}
        onPointerDown={surDeplacement}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActif(null)}
        onKeyDown={surClavier}
        onFocus={() => setActif((a) => a ?? derniereObs ?? an1)}
        onBlur={() => setActif(null)}
      >
        {/* Zone « futur » (projections seules) */}
        {separation !== null && (
          <g>
            <rect x={separation} y={m.h - 8} width={Math.max(0, largeur - m.d - separation)} height={hauteur - m.b - m.h + 8} fill={COULEURS.zone} />
            <text x={separation + 8} y={m.h - 14} fontSize={10.5} fontWeight={600} fill={COULEURS.texte3} letterSpacing={0.4}>
              {etroit ? 'FUTUR' : 'FUTUR : PROJECTIONS DES MODÈLES'}
            </text>
            <text x={separation - 8} y={m.h - 14} fontSize={10.5} fontWeight={600} fill={COULEURS.texte3} textAnchor="end" letterSpacing={0.4}>
              {etroit ? 'PASSÉ' : 'PASSÉ : OBSERVÉ ET MODÈLES'}
            </text>
            <line x1={separation} x2={separation} y1={m.h - 8} y2={hauteur - m.b} stroke={COULEURS.axe} strokeWidth={1} />
          </g>
        )}

        {/* Grille horizontale et graduations */}
        {geo.graduations.map((g) => (
          <g key={g}>
            <line x1={m.g} x2={largeur - m.d} y1={y(g)} y2={y(g)} stroke={g === 0 ? COULEURS.axe : COULEURS.grille} strokeWidth={1} />
            <text x={m.g - 6} y={y(g)} dy="0.32em" textAnchor="end" fontSize={11} fill={COULEURS.texte3} className="tabular-nums">
              {nb(g)}
            </text>
          </g>
        ))}
        {/* Années */}
        {geo.ticksX.map((a) => (
          <text key={a} x={x(a)} y={hauteur - m.b + 17} textAnchor="middle" fontSize={11} fill={COULEURS.texte3} className="tabular-nums">
            {a}
          </text>
        ))}

        {/* Bande d'incertitude et observations */}
        <path d={geo.bande} fill={couleur} fillOpacity={0.14} />
        {geo.barres.map((b) => (
          <path key={b.an} d={b.d} fill={COULEURS.gris} fillOpacity={pointActif && pointActif.annee === b.an ? 1 : 0.62} />
        ))}

        {/* Tendances */}
        {geo.droiteObs && (
          <line {...geo.droiteObs} stroke={COULEURS.texte3} strokeWidth={2} strokeDasharray="1.5 4.5" strokeLinecap="round" />
        )}
        {geo.droite && <line {...geo.droite} stroke={COULEURS.encre2} strokeWidth={1.75} strokeDasharray="6 4" />}

        {/* Médiane des modèles */}
        <path d={geo.median} fill="none" stroke={couleur} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />

        {/* Valeurs du diagnostic */}
        {scenario?.map((s) =>
          valide(s.valeur) && s.annee >= an0 && s.annee <= an1 ? (
            <g key={s.annee}>
              <path d={cheminLosange(x(s.annee), y(s.valeur), 6.5)} fill={couleurScenario} stroke="#fff" strokeWidth={2} />
              <text x={x(s.annee)} y={y(s.valeur) - 11} textAnchor="middle" fontSize={11} fontWeight={700} fill={COULEURS.encre} className="tabular-nums">
                {nb(s.valeur, 1)}
              </text>
            </g>
          ) : null,
        )}

        {/* Réticule */}
        {pointActif && (
          <g pointerEvents="none">
            <line x1={xActif} x2={xActif} y1={m.h - 8} y2={hauteur - m.b} stroke={COULEURS.texte2} strokeWidth={1} />
            {valide(pointActif.med_l) && <circle cx={xActif} cy={y(pointActif.med_l)} r={4.5} fill={couleur} stroke="#fff" strokeWidth={2} />}
            {droite && pointActif.annee >= droite.debut && pointActif.annee <= droite.fin && (
              <circle cx={xActif} cy={y(geo.valeurDroite(droite, pointActif.annee) ?? 0)} r={3.5} fill={COULEURS.encre2} stroke="#fff" strokeWidth={1.5} />
            )}
          </g>
        )}
      </svg>
      {pointActif && (
        <BulleGraphique
          x={xActif}
          y={yBulle}
          largeur={largeur}
          hauteur={hauteur}
          titre={`${pointActif.annee}${derniereObs !== null && pointActif.annee > derniereObs ? ' · projection' : ''}`}
          lignes={lignesBulle}
        />
      )}
      </div>
    </div>
  )
}
