/**
 * Catastrophes naturelles et sécheresse (cahier § 15.3, analyse 4) :
 * - `FriseCatnat` : chaque arrêté CatNat sur une frise 1982 → aujourd'hui, une ligne par type, la sécheresse en évidence ;
 * - `ColonnesDecennies` : nombre d'arrêtés par décennie (sécheresse / autres), empilés ;
 * - `BarresPluie` : pluie de l'été année par année, les années reconnues en sécheresse en évidence, avec les deux moyennes.
 */
import { useCallback, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { Arrete } from '../../donnees/types'
import { dateFr } from '../../format'
import { BulleGraphique, Legende, type LigneBulle } from './elements'
import { borner, cheminBarre, COULEURS, domaineJoli, echelle, nb, positionDans, useLargeur, useToucherDehors } from './outils'

/** Date ISO → année décimale (2003-07-01 → 2003,5). */
function anneeDecimale(iso: string | null | undefined): number | null {
  if (!iso) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return null
  const a = Number(m[1])
  const debut = Date.UTC(a, 0, 1)
  const t = Date.UTC(a, Number(m[2]) - 1, Number(m[3]))
  return a + (t - debut) / (365.25 * 86400000)
}

/** Libellé court d'un type d'arrêté. */
export function typeCourt(type: string): string {
  const t = type.toLowerCase()
  if (t.includes('sécheresse') || t.includes('secheresse')) return 'Sécheresse (argiles)'
  if (t.includes('inondation')) return 'Inondations, coulées de boue'
  if (t.includes('effondrement') || t.includes('affais')) return 'Effondrement, affaissement'
  if (t.includes('mouvement')) return 'Mouvement de terrain'
  if (t.includes('tempête') || t.includes('vent')) return 'Tempête'
  if (t.includes('grêle')) return 'Grêle'
  return type
}

// ---------------------------------------------------------------------------
// Frise des arrêtés
// ---------------------------------------------------------------------------

export function FriseCatnat({ arretes, anneeDebut = 1982, anneeFin }: { arretes: Arrete[]; anneeDebut?: number; anneeFin?: number }) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(720)
  const refSvg = useRef<SVGSVGElement>(null)
  const [actif, setActif] = useState<number | null>(null)
  const fermer = useCallback(() => setActif(null), [])
  useToucherDehors(ref, actif !== null, fermer)
  const etroit = largeur < 560

  const donnees = useMemo(() => {
    const items = arretes
      .map((a, i) => {
        const d = anneeDecimale(a.debut) ?? anneeDecimale(a.arrete)
        const f = anneeDecimale(a.fin) ?? d
        return d === null || f === null ? null : { i, a, d, f: Math.max(f, d), type: typeCourt(a.type ?? 'Autre'), secheresse: !!a.secheresse }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
    const comptes = new Map<string, { n: number; secheresse: boolean }>()
    for (const it of items) {
      const c = comptes.get(it.type) ?? { n: 0, secheresse: it.secheresse }
      c.n++
      comptes.set(it.type, c)
    }
    const types = [...comptes.entries()].sort((x, y) => Number(y[1].secheresse) - Number(x[1].secheresse) || y[1].n - x[1].n).map(([t]) => t)
    return { items, types, comptes }
  }, [arretes])

  const fin = anneeFin ?? Math.max(new Date().getFullYear() + 1, ...donnees.items.map((it) => Math.ceil(it.f)))
  const m = { g: 6, d: 10, h: 6, b: 24 }
  const hLigne = 38
  const hauteur = m.h + donnees.types.length * hLigne + m.b
  const x = echelle([anneeDebut, fin], [m.g, largeur - m.d])
  const ticks: number[] = []
  const pasX = etroit ? 10 : 5
  for (let a = Math.ceil(anneeDebut / pasX) * pasX; a <= fin; a += pasX) ticks.push(a)

  const geoItems = donnees.items.map((it) => {
    const ligne = donnees.types.indexOf(it.type)
    const x0 = x(it.d)
    const x1 = Math.max(x(it.f), x0 + 4)
    const y = m.h + ligne * hLigne + 17
    return { ...it, x0, x1, y }
  })

  const surDeplacement = (e: PointerEvent<SVGSVGElement>) => {
    if (!refSvg.current) return
    const p = positionDans(e, refSvg.current)
    const ligne = Math.floor((p.y - m.h) / hLigne)
    let meilleur: number | null = null
    let dMin = 12
    for (const g of geoItems) {
      if (donnees.types.indexOf(g.type) !== ligne) continue
      const d = p.x < g.x0 ? g.x0 - p.x : p.x > g.x1 ? p.x - g.x1 : 0
      if (d < dMin) {
        dMin = d
        meilleur = g.i
      }
    }
    setActif(meilleur)
  }

  const gActif = actif !== null ? geoItems.find((g) => g.i === actif) : undefined
  if (donnees.items.length === 0) return <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Aucun arrêté de catastrophe naturelle connu pour cette commune.</p>

  return (
    <div ref={ref} className="w-full select-none">
      <div className="relative">
        <svg
          ref={refSvg}
          width={largeur}
          height={hauteur}
          viewBox={`0 0 ${largeur} ${hauteur}`}
          role="img"
          aria-label={`Frise des ${donnees.items.length} arrêtés de catastrophe naturelle depuis ${anneeDebut} : ${donnees.types.map((t) => `${t} ${donnees.comptes.get(t)?.n ?? 0}`).join(', ')}.`}
          className="block"
          style={{ touchAction: 'pan-y' }}
          onPointerMove={surDeplacement}
          onPointerDown={surDeplacement}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActif(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={m.h} y2={hauteur - m.b} stroke={COULEURS.grille} />
              <text x={x(t)} y={hauteur - m.b + 16} textAnchor="middle" fontSize={11} fill={COULEURS.texte3}>
                {t}
              </text>
            </g>
          ))}
          {donnees.types.map((t, i) => {
            const c = donnees.comptes.get(t)
            return (
              <g key={t}>
                <line x1={m.g} x2={largeur - m.d} y1={m.h + i * hLigne + 23} y2={m.h + i * hLigne + 23} stroke={COULEURS.grille} strokeWidth={1} />
                <text x={m.g} y={m.h + i * hLigne + 8} fontSize={11.5} fontWeight={c?.secheresse ? 700 : 500} fill={c?.secheresse ? COULEURS.encre : COULEURS.texte2}>
                  {t} · {nb(c?.n ?? 0)}
                </text>
              </g>
            )
          })}
          {geoItems.map((g) => (
            <rect
              key={g.i}
              x={g.x0}
              y={g.y}
              width={g.x1 - g.x0}
              height={12}
              rx={3}
              fill={g.secheresse ? COULEURS.secheresse : COULEURS.gris}
              stroke={actif === g.i ? COULEURS.encre : '#fff'}
              strokeWidth={actif === g.i ? 2 : 1}
            />
          ))}
        </svg>
        {gActif && (
          <BulleGraphique
            x={(gActif.x0 + gActif.x1) / 2}
            y={gActif.y + 6}
            largeur={largeur}
            hauteur={hauteur}
            titre={gActif.type}
            lignes={[
              {
                cle: { forme: 'barre', couleur: gActif.secheresse ? COULEURS.secheresse : COULEURS.gris },
                valeur: gActif.a.debut && gActif.a.fin && gActif.a.debut !== gActif.a.fin ? `${dateFr(gActif.a.debut)} → ${dateFr(gActif.a.fin)}` : dateFr(gActif.a.debut ?? gActif.a.arrete),
                libelle: 'période',
              },
              ...(gActif.a.arrete ? [{ valeur: dateFr(gActif.a.arrete), libelle: 'date de l’arrêté' }] : []),
              ...(gActif.a.jo ? [{ valeur: dateFr(gActif.a.jo), libelle: 'publié au Journal officiel' }] : []),
            ]}
          />
        )}
      </div>
      <Legende
        className="mt-2"
        elements={[
          { forme: 'barre', couleur: COULEURS.secheresse, libelle: 'Sécheresse (retrait-gonflement des argiles)' },
          { forme: 'barre', couleur: COULEURS.gris, libelle: 'Autres catastrophes naturelles' },
        ]}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Arrêtés par décennie
// ---------------------------------------------------------------------------

export function ColonnesDecennies({ parDecennie }: { parDecennie: Array<{ decennie: number; secheresse: number; autres: number }> }) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(320)
  const refSvg = useRef<SVGSVGElement>(null)
  const [actif, setActif] = useState<number | null>(null)
  const fermer = useCallback(() => setActif(null), [])
  useToucherDehors(ref, actif !== null, fermer)
  const donnees = [...parDecennie].sort((a, b) => a.decennie - b.decennie)
  const hauteur = 190
  const m = { g: 6, d: 6, h: 22, b: 26 }
  const max = Math.max(1, ...donnees.map((d) => d.secheresse + d.autres))
  const x = echelle([0, Math.max(1, donnees.length)], [m.g, largeur - m.d])
  const y = echelle([0, max], [hauteur - m.b, m.h])
  const pas = x(1) - x(0)
  const lb = Math.min(26, pas * 0.55)
  const surDeplacement = (e: PointerEvent<SVGSVGElement>) => {
    if (!refSvg.current) return
    const i = Math.floor(x.inverse(positionDans(e, refSvg.current).x))
    setActif(borner(i, 0, donnees.length - 1))
  }
  if (donnees.length === 0) return null
  const dActif = actif !== null ? donnees[actif] : undefined
  return (
    <div ref={ref} className="w-full select-none">
      <div className="relative">
        <svg
          ref={refSvg}
          width={largeur}
          height={hauteur}
          viewBox={`0 0 ${largeur} ${hauteur}`}
          role="img"
          aria-label={`Arrêtés de catastrophe naturelle par décennie : ${donnees.map((d) => `années ${d.decennie} : ${d.secheresse} sécheresse, ${d.autres} autres`).join(' ; ')}.`}
          className="block"
          style={{ touchAction: 'pan-y' }}
          onPointerMove={surDeplacement}
          onPointerDown={surDeplacement}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActif(null)}
        >
          <line x1={m.g} x2={largeur - m.d} y1={hauteur - m.b} y2={hauteur - m.b} stroke={COULEURS.axe} />
          {donnees.map((d, i) => {
            const cx = x(i + 0.5)
            const hS = hauteur - m.b - y(d.secheresse)
            const hA = hauteur - m.b - y(d.autres)
            const ySec = y(d.secheresse)
            const total = d.secheresse + d.autres
            return (
              <g key={d.decennie}>
                {actif === i && <rect x={x(i) + 2} y={m.h - 4} width={pas - 4} height={hauteur - m.b - m.h + 4} rx={6} fill={COULEURS.zone} />}
                {/* Sécheresse en bas (carré à la base), autres au-dessus, séparés par un filet blanc de 2 px */}
                {hS > 0 &&
                  (d.autres > 0 ? (
                    <rect x={cx - lb / 2} y={ySec} width={lb} height={hS} fill={COULEURS.secheresse} />
                  ) : (
                    <path d={cheminBarre(cx - lb / 2, ySec, lb, hS, 3)} fill={COULEURS.secheresse} />
                  ))}
                {hA > 0 && (
                  <path d={cheminBarre(cx - lb / 2, ySec - hA, lb, Math.max(0, hA - (hS > 0 ? 2 : 0)), 3)} fill={COULEURS.gris} />
                )}
                <text x={cx} y={y(total) - 6} textAnchor="middle" fontSize={12} fontWeight={700} fill={COULEURS.encre}>
                  {total}
                </text>
                <text x={cx} y={hauteur - m.b + 16} textAnchor="middle" fontSize={10.5} fill={COULEURS.texte3}>
                  {`${d.decennie}-${String(d.decennie + 9).slice(2)}`}
                </text>
              </g>
            )
          })}
        </svg>
        {dActif && actif !== null && (
          <BulleGraphique
            x={x(actif + 0.5)}
            y={y(dActif.secheresse + dActif.autres)}
            largeur={largeur}
            hauteur={hauteur}
            titre={`Années ${dActif.decennie}`}
            lignes={[
              { cle: { forme: 'barre', couleur: COULEURS.secheresse }, valeur: nb(dActif.secheresse), libelle: 'sécheresse' },
              { cle: { forme: 'barre', couleur: COULEURS.gris }, valeur: nb(dActif.autres), libelle: 'autres arrêtés' },
            ]}
          />
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Pluie de l'été et années reconnues en sécheresse
// ---------------------------------------------------------------------------

export interface AnneePluie {
  annee: number
  pluie_ete: number
  j30: number
  secheresse: boolean
}

export function BarresPluie({ serie, moyenneSecheresse, moyenneAutres }: { serie: AnneePluie[]; moyenneSecheresse?: number; moyenneAutres?: number }) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(720)
  const refSvg = useRef<SVGSVGElement>(null)
  const [actif, setActif] = useState<number | null>(null)
  const fermer = useCallback(() => setActif(null), [])
  useToucherDehors(ref, actif !== null, fermer)
  const donnees = useMemo(() => [...serie].filter((s) => Number.isFinite(s.pluie_ete)).sort((a, b) => a.annee - b.annee), [serie])
  const etroit = largeur < 560
  const hauteur = etroit ? 210 : 240
  const m = { g: 36, d: etroit ? 8 : 150, h: 14, b: 24 }
  if (donnees.length === 0) return null
  const a0 = donnees[0].annee
  const a1 = donnees[donnees.length - 1].annee
  const max = Math.max(...donnees.map((d) => d.pluie_ete), moyenneAutres ?? 0, moyenneSecheresse ?? 0)
  const dy = domaineJoli(0, max, 4)
  const x = echelle([a0 - 0.5, a1 + 0.5], [m.g, largeur - m.d])
  const y = echelle(dy.domaine, [hauteur - m.b, m.h])
  const pas = x(a0 + 1) - x(a0)
  const lb = Math.min(12, pas * 0.68)
  const ticks: number[] = []
  const pasX = etroit ? 10 : 5
  for (let a = Math.ceil(a0 / pasX) * pasX; a <= a1; a += pasX) ticks.push(a)

  const surDeplacement = (e: PointerEvent<SVGSVGElement>) => {
    if (!refSvg.current) return
    const an = Math.round(x.inverse(positionDans(e, refSvg.current).x))
    setActif(borner(an, a0, a1))
  }
  const dActif = actif !== null ? donnees.find((d) => d.annee === actif) : undefined
  const ligneMoyenne = (v: number | undefined, couleur: string, libelle: string, dessus: boolean) =>
    v !== undefined && Number.isFinite(v) ? (
      <g>
        <line x1={m.g} x2={largeur - m.d} y1={y(v)} y2={y(v)} stroke={couleur} strokeWidth={1.75} strokeDasharray="6 4" />
        {!etroit && (
          <text x={largeur - m.d + 8} y={y(v)} dy={dessus ? '-0.2em' : '0.9em'} fontSize={11} fill={COULEURS.encre2}>
            <tspan fontWeight={700}>{nb(v)} mm</tspan> {libelle}
          </text>
        )}
      </g>
    ) : null
  const lignesBulle: LigneBulle[] = dActif
    ? [
        { cle: { forme: 'barre', couleur: dActif.secheresse ? COULEURS.secheresse : COULEURS.grisClair }, valeur: `${nb(dActif.pluie_ete)} mm`, libelle: 'de pluie de juin à août' },
        { valeur: `${nb(dActif.j30)} j`, libelle: 'au-dessus de 30 °C' },
        { valeur: dActif.secheresse ? 'Oui' : 'Non', libelle: 'sécheresse reconnue (CatNat)' },
      ]
    : []

  return (
    <div ref={ref} className="w-full select-none">
      <p className="mb-0.5 text-[11px] font-medium text-slate-500">pluie de l’été (juin à août), en mm</p>
      <div className="relative">
        <svg
          ref={refSvg}
          width={largeur}
          height={hauteur}
          viewBox={`0 0 ${largeur} ${hauteur}`}
          role="img"
          aria-label={`Pluie de l’été de ${a0} à ${a1}. Années reconnues en sécheresse : ${donnees.filter((d) => d.secheresse).map((d) => d.annee).join(', ')}.`}
          tabIndex={0}
          className="block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          style={{ touchAction: 'pan-y' }}
          onPointerMove={surDeplacement}
          onPointerDown={surDeplacement}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActif(null)}
          onFocus={() => setActif((a) => a ?? a1)}
          onBlur={() => setActif(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault()
              setActif((a) => borner((a ?? a1) + (e.key === 'ArrowRight' ? 1 : -1), a0, a1))
            } else if (e.key === 'Escape') setActif(null)
          }}
        >
          {dy.graduations.map((t) => (
            <g key={t}>
              <line x1={m.g} x2={largeur - m.d} y1={y(t)} y2={y(t)} stroke={t === 0 ? COULEURS.axe : COULEURS.grille} />
              <text x={m.g - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={COULEURS.texte3}>
                {nb(t)}
              </text>
            </g>
          ))}
          {ticks.map((t) => (
            <text key={t} x={x(t)} y={hauteur - m.b + 16} textAnchor="middle" fontSize={11} fill={COULEURS.texte3}>
              {t}
            </text>
          ))}
          {donnees.map((d) => (
            <path
              key={d.annee}
              d={cheminBarre(x(d.annee) - lb / 2, y(d.pluie_ete), lb, Math.max(0, y(0) - y(d.pluie_ete)), 3)}
              fill={d.secheresse ? COULEURS.secheresse : COULEURS.grisClair}
              fillOpacity={dActif && dActif.annee !== d.annee ? 0.75 : 1}
            />
          ))}
          {ligneMoyenne(moyenneAutres, COULEURS.texte3, 'autres années', (moyenneAutres ?? 0) >= (moyenneSecheresse ?? 0))}
          {ligneMoyenne(moyenneSecheresse, COULEURS.secheresse, 'années de sécheresse', (moyenneSecheresse ?? 0) > (moyenneAutres ?? 0))}
          {dActif && <rect x={x(dActif.annee) - pas / 2} y={m.h} width={pas} height={hauteur - m.b - m.h} fill={COULEURS.encre} fillOpacity={0.05} pointerEvents="none" />}
        </svg>
        {dActif && (
          <BulleGraphique x={x(dActif.annee)} y={y(dActif.pluie_ete)} largeur={largeur} hauteur={hauteur} titre={`Été ${dActif.annee}`} lignes={lignesBulle} />
        )}
      </div>
      <Legende
        className="mt-2"
        elements={[
          { forme: 'barre', couleur: COULEURS.secheresse, libelle: 'Été d’une année reconnue en sécheresse' },
          { forme: 'barre', couleur: COULEURS.grisClair, libelle: 'Autre année' },
          ...(etroit
            ? [
                { forme: 'tirets' as const, couleur: COULEURS.secheresse, libelle: `Moyenne des années de sécheresse : ${nb(moyenneSecheresse)} mm` },
                { forme: 'tirets' as const, couleur: COULEURS.texte3, libelle: `Moyenne des autres années : ${nb(moyenneAutres)} mm` },
              ]
            : [{ forme: 'tirets' as const, couleur: COULEURS.texte3, libelle: 'Moyennes' }]),
        ]}
      />
    </div>
  )
}
