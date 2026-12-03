/**
 * Valeur verte (cahier § 15.3, analyse 5) :
 * - `CourbesPrix` : prix médian au m² des appartements par année, dans la commune (contexte, gris) et à moins de 1 km (mis en avant) ;
 * - `EffetsDpe` : écart de prix de chaque classe DPE par rapport à la classe D, à emplacement égal (modèle hédonique),
 *   avec l'intervalle de confiance à 95 % ; point plein = écart significatif, point creux = non significatif ;
 *   losange = référence nationale des Notaires de France.
 */
import { useCallback, useMemo, useRef, useState, type PointerEvent } from 'react'
import { BulleGraphique, Legende, type LigneBulle } from './elements'
import { borner, cheminLigne, cheminLosange, COULEURS, domaineJoli, echelle, nb, nbSigne, positionDans, useLargeur, useToucherDehors } from './outils'

export interface PrixAnnee {
  annee: number
  n: number
  mediane: number
  n_1km?: number
  mediane_1km?: number
}

export function CourbesPrix({ parAnnee, commune }: { parAnnee: PrixAnnee[]; commune: string }) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(480)
  const refSvg = useRef<SVGSVGElement>(null)
  const [actif, setActif] = useState<number | null>(null)
  const fermer = useCallback(() => setActif(null), [])
  useToucherDehors(ref, actif !== null, fermer)
  const donnees = useMemo(() => [...parAnnee].filter((p) => Number.isFinite(p.annee) && Number.isFinite(p.mediane)).sort((a, b) => a.annee - b.annee), [parAnnee])
  const avec1km = donnees.some((d) => d.mediane_1km != null)
  const etroit = largeur < 420
  const hauteur = 240
  const m = { g: 46, d: etroit ? 14 : 112, h: 16, b: 26 }
  if (donnees.length < 2) return <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Pas assez de ventes pour tracer l’évolution des prix.</p>
  const a0 = donnees[0].annee
  const a1 = donnees[donnees.length - 1].annee
  const vals = donnees.flatMap((d) => [d.mediane, d.mediane_1km]).filter((v): v is number => v != null && Number.isFinite(v))
  const dy = domaineJoli(Math.min(...vals) * 0.98, Math.max(...vals) * 1.01, 4)
  const x = echelle([a0, a1], [m.g + 12, largeur - m.d - 12])
  const y = echelle(dy.domaine, [hauteur - m.b, m.h])
  const ligneCommune = cheminLigne(donnees.map((d) => [x(d.annee), y(d.mediane)] as const))
  const ligne1km = cheminLigne(donnees.map((d) => (d.mediane_1km != null ? ([x(d.annee), y(d.mediane_1km)] as const) : null)))
  const dernier = donnees[donnees.length - 1]
  // Étiquettes de fin de ligne, écartées si elles se chevauchent.
  let yC = y(dernier.mediane)
  let y1 = dernier.mediane_1km != null ? y(dernier.mediane_1km) : null
  if (y1 !== null && Math.abs(yC - y1) < 28) {
    const milieu = (yC + y1) / 2
    const signe = yC < y1 ? -1 : 1
    yC = milieu + signe * 14
    y1 = milieu - signe * 14
  }
  const surDeplacement = (e: PointerEvent<SVGSVGElement>) => {
    if (!refSvg.current) return
    const an = Math.round(x.inverse(positionDans(e, refSvg.current).x))
    setActif(borner(an, a0, a1))
  }
  const dActif = actif !== null ? donnees.find((d) => d.annee === actif) : undefined
  const lignesBulle: LigneBulle[] = dActif
    ? [
        ...(dActif.mediane_1km != null
          ? [{ cle: { forme: 'ligne' as const, couleur: COULEURS.teal }, valeur: `${nb(dActif.mediane_1km)} €/m²`, libelle: `à moins de 1 km (${nb(dActif.n_1km)} ventes)` }]
          : []),
        { cle: { forme: 'ligne' as const, couleur: COULEURS.texte3 }, valeur: `${nb(dActif.mediane)} €/m²`, libelle: `${commune} (${nb(dActif.n)} ventes)` },
      ]
    : []

  return (
    <div ref={ref} className="w-full select-none">
      <p className="mb-0.5 text-[11px] font-medium text-slate-500">prix médian, en € par m²</p>
      <div className="relative">
        <svg
          ref={refSvg}
          width={largeur}
          height={hauteur}
          viewBox={`0 0 ${largeur} ${hauteur}`}
          role="img"
          aria-label={`Prix médian au m² des appartements, ${a0} à ${a1} : ${donnees.map((d) => `${d.annee} : ${nb(d.mediane)} € dans la commune${d.mediane_1km != null ? `, ${nb(d.mediane_1km)} € à moins de 1 km` : ''}`).join(' ; ')}.`}
          className="block"
          style={{ touchAction: 'pan-y' }}
          onPointerMove={surDeplacement}
          onPointerDown={surDeplacement}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActif(null)}
        >
          {dy.graduations.map((t) => (
            <g key={t}>
              <line x1={m.g} x2={largeur - m.d} y1={y(t)} y2={y(t)} stroke={COULEURS.grille} />
              <text x={m.g - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={COULEURS.texte3}>
                {nb(t)}
              </text>
            </g>
          ))}
          {donnees.map((d) => (
            <text key={d.annee} x={x(d.annee)} y={hauteur - m.b + 16} textAnchor="middle" fontSize={11} fill={COULEURS.texte3}>
              {d.annee}
            </text>
          ))}
          {dActif && <line x1={x(dActif.annee)} x2={x(dActif.annee)} y1={m.h} y2={hauteur - m.b} stroke={COULEURS.texte2} strokeWidth={1} />}
          <path d={ligneCommune} fill="none" stroke={COULEURS.gris} strokeWidth={2} strokeLinejoin="round" />
          {donnees.map((d) => (
            <circle key={`c${d.annee}`} cx={x(d.annee)} cy={y(d.mediane)} r={dActif?.annee === d.annee ? 5 : 3.5} fill={COULEURS.gris} stroke="#fff" strokeWidth={2} />
          ))}
          {avec1km && <path d={ligne1km} fill="none" stroke={COULEURS.teal} strokeWidth={2.5} strokeLinejoin="round" />}
          {donnees.map((d) =>
            d.mediane_1km != null ? (
              <circle key={`k${d.annee}`} cx={x(d.annee)} cy={y(d.mediane_1km)} r={dActif?.annee === d.annee ? 5.5 : 4.5} fill={COULEURS.teal} stroke="#fff" strokeWidth={2} />
            ) : null,
          )}
          {!etroit && (
            <g fontSize={11}>
              <text x={x(dernier.annee) + 12} y={yC} dy="0.32em" fill={COULEURS.texte2}>
                <tspan fontWeight={700} fill={COULEURS.encre}>
                  {nb(dernier.mediane)} €
                </tspan>{' '}
                {commune.length > 12 ? 'commune' : commune}
              </text>
              {y1 !== null && dernier.mediane_1km != null && (
                <text x={x(dernier.annee) + 12} y={y1} dy="0.32em" fill={COULEURS.texte2}>
                  <tspan fontWeight={700} fill={COULEURS.encre}>
                    {nb(dernier.mediane_1km)} €
                  </tspan>{' '}
                  à 1 km
                </text>
              )}
            </g>
          )}
        </svg>
        {dActif && (
          <BulleGraphique x={x(dActif.annee)} y={y(dActif.mediane_1km ?? dActif.mediane)} largeur={largeur} hauteur={hauteur} titre={`Ventes ${dActif.annee}`} lignes={lignesBulle} />
        )}
      </div>
      <Legende
        className="mt-2"
        elements={[
          ...(avec1km ? [{ forme: 'ligne' as const, couleur: COULEURS.teal, libelle: 'À moins de 1 km de l’adresse' }] : []),
          { forme: 'ligne' as const, couleur: COULEURS.gris, libelle: `${commune} (toute la commune)` },
        ]}
      />
    </div>
  )
}

export interface EffetDpe {
  dpe: string
  n: number
  effet_pct: number
  ic_bas: number
  ic_haut: number
  significatif: boolean
}

export function EffetsDpe({ effets, reference = 'D', referenceNationaleG }: { effets: EffetDpe[]; reference?: string; referenceNationaleG?: number | null }) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(480)
  const refSvg = useRef<SVGSVGElement>(null)
  const [actif, setActif] = useState<number | null>(null)
  const fermer = useCallback(() => setActif(null), [])
  useToucherDehors(ref, actif !== null, fermer)
  const ORDRE = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
  const classes = useMemo(() => {
    const liste = effets.filter((e) => ORDRE.includes(e.dpe) && Number.isFinite(e.effet_pct))
    if (!liste.some((e) => e.dpe === reference)) liste.push({ dpe: reference, n: 0, effet_pct: 0, ic_bas: 0, ic_haut: 0, significatif: false })
    return liste.sort((a, b) => ORDRE.indexOf(a.dpe) - ORDRE.indexOf(b.dpe))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effets, reference])
  const hauteur = 240
  const m = { g: 40, d: 10, h: 16, b: 26 }
  const bornes = classes.flatMap((c) => [c.ic_bas, c.ic_haut, c.effet_pct])
  if (referenceNationaleG != null) bornes.push(referenceNationaleG)
  const dy = domaineJoli(Math.min(0, ...bornes), Math.max(0, ...bornes), 5)
  const x = echelle([0, classes.length], [m.g, largeur - m.d])
  const y = echelle(dy.domaine, [hauteur - m.b, m.h])
  const pas = x(1) - x(0)
  const iG = classes.findIndex((c) => c.dpe === 'G')
  const surDeplacement = (e: PointerEvent<SVGSVGElement>) => {
    if (!refSvg.current) return
    const i = Math.floor(x.inverse(positionDans(e, refSvg.current).x))
    setActif(borner(i, 0, classes.length - 1))
  }
  const cActif = actif !== null ? classes[actif] : undefined
  const pct = (v: number) => `${nbSigne(v, 1)} %`
  const lignesBulle: LigneBulle[] = cActif
    ? cActif.dpe === reference
      ? [{ valeur: '0 %', libelle: 'classe de référence' }]
      : [
          { cle: { forme: cActif.significatif ? 'point' : 'anneau', couleur: COULEURS.encre }, valeur: pct(cActif.effet_pct), libelle: 'écart de prix avec la classe D' },
          { valeur: `${pct(cActif.ic_bas)} à ${pct(cActif.ic_haut)}`, libelle: 'intervalle de confiance à 95 %' },
          { valeur: nb(cActif.n), libelle: 'ventes dans cette classe' },
          { valeur: cActif.significatif ? 'Oui' : 'Non', libelle: 'écart significatif' },
          ...(cActif.dpe === 'G' && referenceNationaleG != null
            ? [{ cle: { forme: 'losange' as const, couleur: COULEURS.texte3 }, valeur: pct(referenceNationaleG), libelle: 'référence nationale (Notaires)' }]
            : []),
        ]
    : []

  return (
    <div ref={ref} className="w-full select-none">
      <p className="mb-0.5 text-[11px] font-medium text-slate-500">écart de prix au m² avec la classe {reference}, en %</p>
      <div className="relative">
        <svg
          ref={refSvg}
          width={largeur}
          height={hauteur}
          viewBox={`0 0 ${largeur} ${hauteur}`}
          role="img"
          aria-label={`Écart de prix par classe DPE par rapport à la classe ${reference}, à emplacement égal : ${classes.map((c) => `${c.dpe} ${pct(c.effet_pct)}`).join(', ')}.`}
          className="block"
          style={{ touchAction: 'pan-y' }}
          onPointerMove={surDeplacement}
          onPointerDown={surDeplacement}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActif(null)}
        >
          {dy.graduations.map((t) => (
            <g key={t}>
              <line x1={m.g} x2={largeur - m.d} y1={y(t)} y2={y(t)} stroke={t === 0 ? COULEURS.texte3 : COULEURS.grille} strokeWidth={t === 0 ? 1.25 : 1} />
              <text x={m.g - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={COULEURS.texte3}>
                {t > 0 ? `+${nb(t)}` : nb(t)}
              </text>
            </g>
          ))}
          {classes.map((c, i) => {
            const cx = x(i + 0.5)
            const estRef = c.dpe === reference
            return (
              <g key={c.dpe}>
                {actif === i && <rect x={x(i) + 3} y={m.h} width={pas - 6} height={hauteur - m.b - m.h} rx={8} fill={COULEURS.zone} />}
                <text x={cx} y={hauteur - m.b + 17} textAnchor="middle" fontSize={12} fontWeight={700} fill={COULEURS.encre}>
                  {c.dpe}
                </text>
                {!estRef && (
                  <g>
                    <line x1={cx} x2={cx} y1={y(c.ic_bas)} y2={y(c.ic_haut)} stroke={COULEURS.texte2} strokeWidth={2} />
                    <line x1={cx - 6} x2={cx + 6} y1={y(c.ic_bas)} y2={y(c.ic_bas)} stroke={COULEURS.texte2} strokeWidth={2} />
                    <line x1={cx - 6} x2={cx + 6} y1={y(c.ic_haut)} y2={y(c.ic_haut)} stroke={COULEURS.texte2} strokeWidth={2} />
                  </g>
                )}
                {estRef ? (
                  <g>
                    <rect x={cx - 5} y={y(0) - 5} width={10} height={10} rx={2} fill="#fff" stroke={COULEURS.encre} strokeWidth={2} />
                    <text x={cx} y={y(0) - 11} textAnchor="middle" fontSize={10.5} fill={COULEURS.texte2}>
                      référence
                    </text>
                  </g>
                ) : (
                  <g>
                    <circle cx={cx} cy={y(c.effet_pct)} r={5.5} fill={c.significatif ? COULEURS.encre : '#fff'} stroke={c.significatif ? '#fff' : COULEURS.encre} strokeWidth={2} />
                    <text x={cx + 9} y={y(c.effet_pct)} dy="0.32em" fontSize={10.5} fontWeight={700} fill={COULEURS.encre} stroke="#fff" strokeWidth={3} paintOrder="stroke">
                      {pct(c.effet_pct)}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
          {referenceNationaleG != null && iG >= 0 && (
            <g>
              <path d={cheminLosange(x(iG + 0.5), y(referenceNationaleG), 6.5)} fill={COULEURS.texte3} stroke="#fff" strokeWidth={2} />
              <text x={x(iG + 0.5) - 10} y={y(referenceNationaleG)} dy="0.32em" textAnchor="end" fontSize={10.5} fontWeight={700} fill={COULEURS.texte2} stroke="#fff" strokeWidth={3} paintOrder="stroke">
                {pct(referenceNationaleG)} France
              </text>
            </g>
          )}
        </svg>
        {cActif && actif !== null && (
          <BulleGraphique x={x(actif + 0.5)} y={y(cActif.effet_pct)} largeur={largeur} hauteur={hauteur} titre={`Classe DPE ${cActif.dpe}`} lignes={lignesBulle} />
        )}
      </div>
      <Legende
        className="mt-2"
        elements={[
          { forme: 'point', couleur: COULEURS.encre, libelle: 'Écart significatif' },
          { forme: 'anneau', couleur: COULEURS.encre, libelle: 'Non significatif' },
          ...(referenceNationaleG != null ? [{ forme: 'losange' as const, couleur: COULEURS.texte3, libelle: 'Référence nationale (Notaires de France)' }] : []),
        ]}
      />
    </div>
  )
}
