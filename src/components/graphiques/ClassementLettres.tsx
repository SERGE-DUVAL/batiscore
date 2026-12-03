/**
 * Classement de vulnérabilité (cahier § 15.3, analyse 3) :
 * - `ColonnesLettres` : nombre d'immeubles par lettre A–E (couleurs officielles du score), lettre de l'immeuble mise en avant ;
 * - `EchelleScore` : l'échelle des scores 0–100 découpée en lettres, avec l'immeuble et la médiane de la commune.
 * Chaque colonne porte son effectif : la couleur n'est jamais la seule façon de lire une valeur.
 */
import { useCallback, useMemo, useRef, useState, type PointerEvent } from 'react'
import { COULEURS_LETTRES, HYPOTHESES, LETTRES } from '../../engine'
import type { Lettre } from '../../types'
import { BulleGraphique, type LigneBulle } from './elements'
import { borner, cheminBarre, cheminEtoile, COULEURS, echelle, nb, positionDans, useLargeur, useToucherDehors } from './outils'

const TEXTE_SUR_LETTRE: Record<Lettre, string> = { A: '#fff', B: '#2E2B28', C: '#2E2B28', D: '#2E2B28', E: '#fff' }

/** Bornes de score de chaque lettre (A < 20 ≤ B < 40 ≤ C < 55 ≤ D < 70 ≤ E). */
export function bornesLettre(l: Lettre): [number, number] {
  const s = HYPOTHESES.seuilsLettres
  return l === 'A' ? [0, s.A] : l === 'B' ? [s.A, s.B] : l === 'C' ? [s.B, s.C] : l === 'D' ? [s.C, s.D] : [s.D, 100]
}

export function ColonnesLettres({
  distribution,
  lettreMiseEnAvant,
  libelleMiseEnAvant,
  unite = 'immeubles',
  ariaLabel,
  hauteur = 230,
  lignesBulle,
}: {
  distribution: Partial<Record<string, number>>
  lettreMiseEnAvant?: string | null
  libelleMiseEnAvant?: string
  unite?: string
  ariaLabel: string
  hauteur?: number
  /** Lignes supplémentaires de la bulle pour une lettre (ex. la liste des copropriétés). */
  lignesBulle?: (l: Lettre) => LigneBulle[]
}) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(520)
  const refSvg = useRef<SVGSVGElement>(null)
  const [actif, setActif] = useState<Lettre | null>(null)
  const fermer = useCallback(() => setActif(null), [])
  useToucherDehors(ref, actif !== null, fermer)
  const m = { g: 8, d: 8, h: libelleMiseEnAvant ? 44 : 26, b: 40 }
  const valeurs = LETTRES.map((l) => Math.max(0, distribution[l] ?? 0))
  const total = valeurs.reduce((s, v) => s + v, 0)
  const geo = useMemo(() => {
    const max = Math.max(1, ...valeurs)
    const x = echelle([0, LETTRES.length], [m.g, largeur - m.d])
    const y = echelle([0, max], [hauteur - m.b, m.h])
    const pas = x(1) - x(0)
    const lb = Math.min(30, pas * 0.5)
    return { x, y, pas, lb }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valeurs.join(','), largeur, hauteur, m.g, m.d, m.h, m.b])

  const surDeplacement = (e: PointerEvent<SVGSVGElement>) => {
    if (!refSvg.current) return
    const i = Math.floor(geo.x.inverse(positionDans(e, refSvg.current).x))
    setActif(LETTRES[borner(i, 0, LETTRES.length - 1)])
  }
  const iActif = actif ? LETTRES.indexOf(actif) : -1
  const pctDe = (v: number) => (total > 0 ? (v / total) * 100 : 0)

  return (
    <div ref={ref} className="w-full select-none">
      <div className="relative">
        <svg
          ref={refSvg}
          width={largeur}
          height={hauteur}
          viewBox={`0 0 ${largeur} ${hauteur}`}
          role="img"
          aria-label={ariaLabel}
          className="block"
          style={{ touchAction: 'pan-y' }}
          onPointerMove={surDeplacement}
          onPointerDown={surDeplacement}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActif(null)}
        >
          <line x1={m.g} x2={largeur - m.d} y1={hauteur - m.b} y2={hauteur - m.b} stroke={COULEURS.axe} />
          {LETTRES.map((l, i) => {
            const v = valeurs[i]
            const cx = geo.x(i + 0.5)
            const y = geo.y(v)
            const enAvant = lettreMiseEnAvant === l
            const h = Math.max(0, hauteur - m.b - y)
            return (
              <g key={l}>
                {iActif === i && <rect x={geo.x(i) + 4} y={m.h - 6} width={geo.pas - 8} height={hauteur - m.b - m.h + 6} rx={8} fill={COULEURS.zone} />}
                {h > 0 && <path d={cheminBarre(cx - geo.lb / 2, y, geo.lb, h, 4)} fill={COULEURS_LETTRES[l]} fillOpacity={lettreMiseEnAvant && !enAvant ? 0.72 : 1} />}
                <text x={cx} y={y - 7} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={COULEURS.encre} className="tabular-nums">
                  {nb(v)}
                </text>
                {/* Lettre sur l'axe */}
                <rect x={cx - 12} y={hauteur - m.b + 8} width={24} height={24} rx={6} fill={COULEURS_LETTRES[l]} />
                <text x={cx} y={hauteur - m.b + 20} dy="0.35em" textAnchor="middle" fontSize={13} fontWeight={800} fill={TEXTE_SUR_LETTRE[l]}>
                  {l}
                </text>
                {enAvant && libelleMiseEnAvant && (
                  <g pointerEvents="none">
                    <path d={cheminEtoile(cx, y - 30, 8)} fill={COULEURS.etoile} stroke={COULEURS.encre} strokeWidth={1.2} strokeLinejoin="round" />
                    <text
                      x={borner(cx, 70, largeur - 70)}
                      y={y - 44}
                      textAnchor="middle"
                      fontSize={11.5}
                      fontWeight={700}
                      fill={COULEURS.encre}
                      stroke="#fff"
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      {libelleMiseEnAvant}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
        </svg>
        {actif && iActif >= 0 && (
          <BulleGraphique
            x={geo.x(iActif + 0.5)}
            y={geo.y(valeurs[iActif])}
            largeur={largeur}
            hauteur={hauteur}
            titre={`Lettre ${actif} · score ${bornesLettre(actif)[0]} à ${bornesLettre(actif)[1]}`}
            lignes={[
              { cle: { forme: 'barre', couleur: COULEURS_LETTRES[actif] }, valeur: nb(valeurs[iActif]), libelle: `${unite} (${nb(pctDe(valeurs[iActif]), 1)} %)` },
              ...(lignesBulle ? lignesBulle(actif) : []),
            ]}
          />
        )}
      </div>
    </div>
  )
}

/** Échelle des scores 0–100 découpée en lettres, avec l'immeuble (étoile) et la médiane de la commune (repère). */
export function EchelleScore({
  score,
  libelle,
  mediane,
  libelleMediane,
}: {
  score: number
  libelle: string
  mediane?: number | null
  libelleMediane?: string
}) {
  const [ref, largeur] = useLargeur<HTMLDivElement>(520)
  const hauteur = 92
  const m = { g: 10, d: 10 }
  const x = echelle([0, 100], [m.g, largeur - m.d])
  const yBande = 40
  const hBande = 14
  const s = borner(score, 0, 100)
  const ancre = (v: number) => (x(v) < 90 ? 'start' : x(v) > largeur - 90 ? 'end' : 'middle')
  return (
    <div ref={ref} className="w-full">
      <svg
        width={largeur}
        height={hauteur}
        viewBox={`0 0 ${largeur} ${hauteur}`}
        role="img"
        aria-label={`Échelle des scores de 0 à 100 : ${libelle} ${nb(score, 1)}${mediane != null ? ` ; ${libelleMediane ?? 'médiane'} ${nb(mediane, 1)}` : ''}.`}
        className="block"
      >
        {LETTRES.map((l) => {
          const [a, b] = bornesLettre(l)
          return (
            <g key={l}>
              <rect x={x(a) + 1} y={yBande} width={Math.max(0, x(b) - x(a) - 2)} height={hBande} rx={4} fill={COULEURS_LETTRES[l]} fillOpacity={0.9} />
              <text x={(x(a) + x(b)) / 2} y={yBande + hBande / 2} dy="0.35em" textAnchor="middle" fontSize={10} fontWeight={800} fill={TEXTE_SUR_LETTRE[l]}>
                {l}
              </text>
            </g>
          )
        })}
        {[0, 20, 40, 55, 70, 100].map((t) => (
          <text key={t} x={x(t)} y={yBande + hBande + 14} textAnchor={t === 0 ? 'start' : t === 100 ? 'end' : 'middle'} fontSize={10} fill={COULEURS.texte3} className="tabular-nums">
            {t}
          </text>
        ))}
        {mediane != null && Number.isFinite(mediane) && (
          <g>
            <line x1={x(mediane)} x2={x(mediane)} y1={yBande - 4} y2={yBande + hBande + 4} stroke={COULEURS.encre} strokeWidth={2} />
            <text x={x(mediane)} y={hauteur - 4} textAnchor={ancre(mediane)} fontSize={11} fill={COULEURS.texte2}>
              {libelleMediane ?? 'médiane'} : {nb(mediane, 1)}
            </text>
          </g>
        )}
        <g>
          <path d={cheminEtoile(x(s), yBande - 14, 9)} fill={COULEURS.etoile} stroke={COULEURS.encre} strokeWidth={1.3} strokeLinejoin="round" />
          <line x1={x(s)} x2={x(s)} y1={yBande - 5} y2={yBande + hBande} stroke={COULEURS.encre} strokeWidth={2} />
          <text x={x(s)} y={yBande - 28} textAnchor={ancre(s)} fontSize={12} fontWeight={700} fill={COULEURS.encre}>
            {libelle} : {nb(score, 1)}
          </text>
        </g>
      </svg>
    </div>
  )
}
