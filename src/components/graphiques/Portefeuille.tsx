/**
 * Graphiques de la vue assureur (cahier § 7 point 15 et § 5.6). Le portefeuille est FICTIF (données simulées) :
 * - `UnitesLettres` : une case par copropriété, rangée sous sa lettre A–E ; case pleine cochée = travaux votés ;
 * - `NuageRendement` : montant avancé contre sinistres évités, avec la diagonale « 1 € avancé = 1 € évité » ;
 * - `BarresRisques` : nombre de copropriétés par risque principal (travaux votés ou pas encore).
 * Une seule couleur porte le sens (teal = travaux votés) ; le reste est en gris. Les lettres gardent leurs couleurs officielles.
 */
import { useCallback, useMemo, useRef, useState, type PointerEvent } from 'react'
import { BrickWall, CloudLightning, Flame, Snowflake, type LucideIcon } from 'lucide-react'
import { SCENARIOS } from '../../data'
import { COULEURS_LETTRES, LETTRES } from '../../engine'
import type { CoproPortefeuille, Lettre, Scenario } from '../../types'
import { cx } from '../../ui'
import { BulleGraphique, Legende, type LigneBulle } from './elements'
import { borner, cheminEtoile, COULEURS, domaineJoli, echelle, euroAxe, nb, positionDans, useLargeur, useToucherDehors } from './outils'

/** Une ligne du portefeuille ; `direct` = recalculée à l'instant par le moteur (12 rue des Lilas). */
export interface LigneCopro extends CoproPortefeuille {
  direct?: boolean
}

export const ICONES_RISQUE: Record<Scenario, LucideIcon> = {
  canicule: Flame,
  froid: Snowflake,
  secheresse: BrickWall,
  orage: CloudLightning,
}

export function nomRisque(s: Scenario): string {
  return SCENARIOS.find((x) => x.id === s)?.nom ?? s
}

const TEXTE_SUR_LETTRE: Record<Lettre, string> = { A: '#fff', B: '#2E2B28', C: '#2E2B28', D: '#2E2B28', E: '#fff' }

function lignesCopro(c: LigneCopro): LigneBulle[] {
  const ratio = c.montantAvance > 0 ? c.sinistresEvites / c.montantAvance : 0
  return [
    { valeur: `${nb(c.score)}/100`, libelle: `score climat (${c.lettre})` },
    { valeur: nomRisque(c.risquePrincipal), libelle: 'risque principal' },
    { valeur: `${nb(c.montantAvance)} €`, libelle: c.travauxVotes ? 'avancés (estimation)' : 'à avancer (estimation)' },
    { valeur: `${nb(c.sinistresEvites)} €`, libelle: 'sinistres évités (estimation)' },
    { valeur: `${nb(ratio, 1)} €`, libelle: 'évités par euro avancé' },
  ]
}

function noteCopro(c: LigneCopro): string {
  const statut = c.travauxVotes ? 'Travaux votés en AG.' : 'Travaux pas encore votés.'
  return c.direct ? `${statut} Chiffres recalculés à l’instant par le moteur CasaScore.` : statut
}

// ---------------------------------------------------------------------------
// Une case par copropriété, rangée par lettre
// ---------------------------------------------------------------------------

export function UnitesLettres({ copros, idMisEnAvant }: { copros: LigneCopro[]; idMisEnAvant?: string }) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(520)
  const [actif, setActif] = useState<string | null>(null)
  const fermer = useCallback(() => setActif(null), [])
  useToucherDehors(ref, actif !== null, fermer)
  const colonnes = useMemo(
    () =>
      LETTRES.map((l) =>
        copros
          .filter((c) => c.lettre === l)
          // Les copropriétés qui ont voté en bas de la pile, puis par score croissant.
          .sort((a, b) => Number(b.travauxVotes) - Number(a.travauxVotes) || a.score - b.score),
      ),
    [copros],
  )
  const etroit = largeur < 420
  const cote = etroit ? 22 : 26
  const ecart = 5
  const maxN = Math.max(4, ...colonnes.map((c) => c.length))
  const m = { g: 4, d: 4, h: 26, b: 58 }
  const hauteur = m.h + maxN * (cote + ecart) + m.b
  const x = echelle([0, LETTRES.length], [m.g, largeur - m.d])
  const yBase = hauteur - m.b
  const positions = colonnes.flatMap((col, i) =>
    col.map((c, j) => ({ c, x: x(i + 0.5), y: yBase - ecart - j * (cote + ecart) - cote / 2 })),
  )
  const pActif = positions.find((p) => p.c.id === actif)
  const resume = colonnes
    .map((col, i) => `${LETTRES[i]} : ${col.length} copropriété${col.length > 1 ? 's' : ''}, dont ${col.filter((c) => c.travauxVotes).length} avec travaux votés`)
    .join(' ; ')

  return (
    <div ref={ref} className="w-full select-none">
      <div className="relative">
        <svg
          width={largeur}
          height={hauteur}
          viewBox={`0 0 ${largeur} ${hauteur}`}
          role="img"
          aria-label={`Répartition des ${copros.length} copropriétés par lettre. ${resume}.`}
          className="block"
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActif(null)}
        >
          <line x1={m.g} x2={largeur - m.d} y1={yBase} y2={yBase} stroke={COULEURS.axe} />
          {colonnes.map((col, i) => {
            const cxl = x(i + 0.5)
            const votes = col.filter((c) => c.travauxVotes).length
            const haut = yBase - col.length * (cote + ecart)
            const l = LETTRES[i]
            return (
              <g key={l}>
                <text x={cxl} y={haut - 8} textAnchor="middle" fontSize={13} fontWeight={700} fill={COULEURS.encre} className="tabular-nums">
                  {col.length}
                </text>
                <rect x={cxl - 12} y={yBase + 8} width={24} height={24} rx={6} fill={COULEURS_LETTRES[l]} />
                <text x={cxl} y={yBase + 20} dy="0.35em" textAnchor="middle" fontSize={13} fontWeight={800} fill={TEXTE_SUR_LETTRE[l]}>
                  {l}
                </text>
                <text x={cxl} y={yBase + 47} textAnchor="middle" fontSize={11} fill={votes === 0 && col.length > 0 ? COULEURS.encre : COULEURS.texte3} fontWeight={votes === 0 && col.length > 0 ? 700 : 400}>
                  {votes}/{col.length} {etroit ? 'votés' : 'ont voté'}
                </text>
              </g>
            )
          })}
          {positions.map((p) => {
            const vote = p.c.travauxVotes
            const enAvant = p.c.id === idMisEnAvant
            const s = cote
            return (
              <g
                key={p.c.id}
                onPointerEnter={() => setActif(p.c.id)}
                onPointerDown={() => setActif(p.c.id)}
                style={{ cursor: 'pointer' }}
              >
                <rect x={p.x - s / 2 - 2} y={p.y - s / 2 - 2} width={s + 4} height={s + 4} fill="transparent" />
                <rect
                  x={p.x - s / 2 + (vote ? 0 : 0.9)}
                  y={p.y - s / 2 + (vote ? 0 : 0.9)}
                  width={s - (vote ? 0 : 1.8)}
                  height={s - (vote ? 0 : 1.8)}
                  rx={6}
                  fill={vote ? COULEURS.teal : '#fff'}
                  stroke={vote ? 'none' : COULEURS.texte3}
                  strokeWidth={1.8}
                />
                {vote && (
                  <path
                    d={`M${p.x - s * 0.22},${p.y + s * 0.01} L${p.x - s * 0.06},${p.y + s * 0.17} L${p.x + s * 0.23},${p.y - s * 0.16}`}
                    fill="none"
                    stroke="#fff"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {actif === p.c.id && <rect x={p.x - s / 2 - 3} y={p.y - s / 2 - 3} width={s + 6} height={s + 6} rx={8} fill="none" stroke={COULEURS.encre} strokeWidth={2} />}
                {enAvant && <path d={cheminEtoile(p.x + s / 2 - 1, p.y - s / 2 + 1, 8)} fill={COULEURS.etoile} stroke={COULEURS.encre} strokeWidth={1.2} strokeLinejoin="round" />}
              </g>
            )
          })}
        </svg>
        {pActif && (
          <BulleGraphique
            x={pActif.x + cote / 2}
            y={pActif.y}
            largeur={largeur}
            hauteur={hauteur}
            titre={`${pActif.c.nom}, ${pActif.c.commune}`}
            lignes={lignesCopro(pActif.c)}
            note={noteCopro(pActif.c)}
          />
        )}
      </div>
      <ul className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        <li className="inline-flex items-center gap-1.5">
          <span className="grid h-3.5 w-3.5 place-items-center rounded-[4px] bg-teal-600" aria-hidden>
            <svg width="9" height="9" viewBox="0 0 10 10">
              <path d="M2,5.2 L4.2,7.2 L8,3" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          Travaux votés
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-[4px] border-[1.8px] border-slate-500 bg-white" aria-hidden />
          Pas encore votés
        </li>
        {idMisEnAvant && (
          <li className="inline-flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
              <path d={cheminEtoile(7, 7, 6.5)} fill={COULEURS.etoile} stroke={COULEURS.encre} strokeWidth="1.2" strokeLinejoin="round" />
            </svg>
            12 rue des Lilas (calculé en direct)
          </li>
        )}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Rendement : montant avancé contre sinistres évités
// ---------------------------------------------------------------------------

export function NuageRendement({ copros, idMisEnAvant }: { copros: LigneCopro[]; idMisEnAvant?: string }) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(520)
  const refSvg = useRef<SVGSVGElement>(null)
  const [actif, setActif] = useState<string | null>(null)
  const fermer = useCallback(() => setActif(null), [])
  useToucherDehors(ref, actif !== null, fermer)
  const etroit = largeur < 420
  const hauteur = etroit ? 270 : 310
  const m = { g: 46, d: 14, h: 12, b: 28 }
  const valides = copros.filter((c) => Number.isFinite(c.montantAvance) && Number.isFinite(c.sinistresEvites))
  const maxX = Math.max(1, ...valides.map((c) => c.montantAvance))
  const maxY = Math.max(1, ...valides.map((c) => c.sinistresEvites))
  const dx = domaineJoli(0, maxX * 1.04, etroit ? 3 : 5)
  const dy = domaineJoli(0, maxY * 1.04, 4)
  const x = echelle(dx.domaine, [m.g, largeur - m.d])
  const y = echelle(dy.domaine, [hauteur - m.b, m.h])
  // Diagonales de référence : 1 € évité par euro avancé, et 2 €.
  const fin1 = Math.min(dx.domaine[1], dy.domaine[1])
  const fin2 = Math.min(dx.domaine[1], dy.domaine[1] / 2)
  const points = valides
    .map((c) => ({ c, px: x(c.montantAvance), py: y(c.sinistresEvites) }))
    // Les points mis en avant passent au premier plan.
    .sort((a, b) => Number(a.c.id === idMisEnAvant) - Number(b.c.id === idMisEnAvant) || Number(a.c.travauxVotes) - Number(b.c.travauxVotes))
  const surDeplacement = (e: PointerEvent<SVGSVGElement>) => {
    if (!refSvg.current) return
    const p = positionDans(e, refSvg.current)
    let meilleur: string | null = null
    let dMin = 26
    for (const q of points) {
      const d = Math.hypot(q.px - p.x, q.py - p.y)
      if (d < dMin) {
        dMin = d
        meilleur = q.c.id
      }
    }
    setActif(meilleur)
  }
  const pActif = points.find((p) => p.c.id === actif)
  const pDemo = points.find((p) => p.c.id === idMisEnAvant)

  return (
    <div ref={ref} className="w-full select-none">
      <p className="mb-0.5 text-[11px] font-medium text-slate-500">sinistres évités, en € (estimations)</p>
      <div className="relative">
        <svg
          ref={refSvg}
          width={largeur}
          height={hauteur}
          viewBox={`0 0 ${largeur} ${hauteur}`}
          role="img"
          aria-label={`Pour chaque copropriété, montant avancé par l’assureur et sinistres évités. Toutes les copropriétés sont au-dessus de la diagonale : chaque euro avancé évite plus d’un euro de sinistres.`}
          className="block"
          style={{ touchAction: 'pan-y' }}
          onPointerMove={surDeplacement}
          onPointerDown={surDeplacement}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActif(null)}
        >
          {dy.graduations.map((t) => (
            <g key={`y${t}`}>
              <line x1={m.g} x2={largeur - m.d} y1={y(t)} y2={y(t)} stroke={COULEURS.grille} />
              <text x={m.g - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={COULEURS.texte3}>
                {euroAxe(t)}
              </text>
            </g>
          ))}
          {dx.graduations.map((t) => (
            <text key={`x${t}`} x={x(t)} y={hauteur - m.b + 17} textAnchor={x(t) > largeur - 26 ? 'end' : 'middle'} fontSize={11} fill={COULEURS.texte3}>
              {euroAxe(t)}
            </text>
          ))}
          <line x1={m.g} x2={largeur - m.d} y1={hauteur - m.b} y2={hauteur - m.b} stroke={COULEURS.axe} />
          {/* 1 € avancé = 1 € évité */}
          <line x1={x(0)} y1={y(0)} x2={x(fin1)} y2={y(fin1)} stroke={COULEURS.texte3} strokeWidth={1.5} strokeDasharray="5 4" />
          <text
            x={x(fin1) - 4}
            y={y(fin1) + 16}
            textAnchor="end"
            fontSize={11}
            fill={COULEURS.texte2}
            stroke="#fff"
            strokeWidth={3}
            paintOrder="stroke"
          >
            1 € avancé = 1 € évité
          </text>
          <line x1={x(0)} y1={y(0)} x2={x(fin2)} y2={y(fin2 * 2)} stroke={COULEURS.grisClair} strokeWidth={1.5} strokeDasharray="2 4" strokeLinecap="round" />
          <text x={x(fin2) - 6} y={y(fin2 * 2) + 4} textAnchor="end" fontSize={11} fill={COULEURS.texte3} stroke="#fff" strokeWidth={3} paintOrder="stroke">
            2 € évités par euro
          </text>
          {points.map(({ c, px, py }) =>
            c.id === idMisEnAvant ? (
              <path key={c.id} d={cheminEtoile(px, py, 10)} fill={COULEURS.etoile} stroke={COULEURS.encre} strokeWidth={1.4} strokeLinejoin="round" />
            ) : (
              <circle
                key={c.id}
                cx={px}
                cy={py}
                r={actif === c.id ? 7.5 : 6}
                fill={c.travauxVotes ? COULEURS.teal : '#fff'}
                stroke={c.travauxVotes ? '#fff' : COULEURS.texte3}
                strokeWidth={c.travauxVotes ? 1.75 : 1.8}
              />
            ),
          )}
          {pDemo && !etroit && (
            <text x={pDemo.px + 13} y={pDemo.py} dy="0.32em" fontSize={11.5} fontWeight={700} fill={COULEURS.encre} stroke="#fff" strokeWidth={3} paintOrder="stroke">
              12 rue des Lilas
            </text>
          )}
          {pActif && pActif.c.id !== idMisEnAvant && (
            <circle cx={pActif.px} cy={pActif.py} r={10} fill="none" stroke={COULEURS.encre} strokeWidth={1.5} />
          )}
        </svg>
        {pActif && (
          <BulleGraphique
            x={pActif.px}
            y={pActif.py}
            largeur={largeur}
            hauteur={hauteur}
            titre={`${pActif.c.nom}, ${pActif.c.commune}`}
            lignes={lignesCopro(pActif.c)}
            note={noteCopro(pActif.c)}
          />
        )}
      </div>
      <p className="mt-0.5 text-right text-[11px] font-medium text-slate-500">montant avancé par l’assureur, en € (estimations)</p>
      <Legende
        className="mt-1.5"
        elements={[
          { forme: 'point', couleur: COULEURS.teal, libelle: 'Travaux votés' },
          { forme: 'anneau', couleur: COULEURS.texte3, libelle: 'Pas encore votés' },
          ...(idMisEnAvant ? [{ forme: 'etoile' as const, couleur: COULEURS.etoile, libelle: '12 rue des Lilas (calculé en direct)' }] : []),
        ]}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Risque principal : combien de copropriétés, et combien ont déjà voté
// ---------------------------------------------------------------------------

export function BarresRisques({ copros }: { copros: LigneCopro[] }) {
  const [actif, setActif] = useState<Scenario | null>(null)
  const lignes = SCENARIOS.map((s) => {
    const du = copros.filter((c) => c.risquePrincipal === s.id)
    return {
      id: s.id,
      nom: s.nom,
      n: du.length,
      votes: du.filter((c) => c.travauxVotes).length,
      exposes: du.filter((c) => c.lettre === 'D' || c.lettre === 'E').length,
    }
  }).sort((a, b) => b.n - a.n)
  const max = Math.max(1, ...lignes.map((l) => l.n))
  return (
    <div
      role="img"
      aria-label={`Risque principal des copropriétés : ${lignes.map((l) => `${l.nom} ${l.n}, dont ${l.votes} avec travaux votés`).join(' ; ')}.`}
    >
      <ul className="space-y-3" onPointerLeave={() => setActif(null)}>
        {lignes.map((l) => {
          const Icone = ICONES_RISQUE[l.id]
          const pv = (l.votes / max) * 100
          const pn = ((l.n - l.votes) / max) * 100
          return (
            <li
              key={l.id}
              onPointerEnter={() => setActif(l.id)}
              className={cx('rounded-xl px-2 py-1.5 transition', actif === l.id && 'bg-slate-50')}
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-800">
                  <Icone size={16} className="shrink-0 text-slate-500" aria-hidden />
                  <span className="truncate">{l.nom}</span>
                </span>
                <span className="shrink-0 tabular-nums text-slate-600">
                  <strong className="text-slate-900">{l.n}</strong> {l.n > 1 ? 'copros' : 'copro'}
                </span>
              </div>
              <div className="mt-1.5 flex h-3 w-full items-stretch gap-[2px]">
                {l.votes > 0 && <div className={cx('bg-teal-600', l.votes === l.n && 'rounded-r')} style={{ width: `${pv}%` }} />}
                {l.n - l.votes > 0 && <div className="rounded-r bg-slate-400" style={{ width: `${pn}%` }} />}
              </div>
              <p className={cx('mt-1 text-xs', actif === l.id ? 'text-slate-700' : 'text-slate-500')}>
                {l.votes} {l.votes > 1 ? 'ont' : 'a'} voté des travaux · {l.exposes} en D ou E
              </p>
            </li>
          )
        })}
      </ul>
      <Legende
        className="mt-2 px-2"
        elements={[
          { forme: 'barre', couleur: COULEURS.teal, libelle: 'Travaux votés' },
          { forme: 'barre', couleur: COULEURS.gris, libelle: 'Pas encore votés' },
        ]}
      />
    </div>
  )
}

/** Petite aide : borne un ratio pour l'affichage (évite « 0 € évités par euro » quand rien n'est avancé). */
export function ratioAffiche(evites: number, avance: number): number | null {
  if (!(avance > 0) || !Number.isFinite(evites)) return null
  return borner(evites / avance, 0, 99)
}
