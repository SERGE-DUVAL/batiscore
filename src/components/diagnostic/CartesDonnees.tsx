/**
 * Cartes des vraies données de l'adresse (cahier § 4 bis) : sol argileux et catastrophes naturelles (Géorisques),
 * projections climatiques CMIP6 (Open-Meteo), fiche du bâtiment (BDNB) et prix de vente (DVF).
 * Chaque carte affiche sa source et sa date ; toute donnée peut manquer sans faire planter l'écran.
 */
import { Building2, CalendarRange, Euro, Mountain, ThermometerSun, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { ANNEES } from '../../data'
import type { BatimentBdnb, DonneesReelles, Dvf, Fourchette, Georisques, OrigineBloc } from '../../donnees/types'
import { dateFr, eur, nombre } from '../../format'
import type { Annee, Immeuble, Provenance } from '../../types'
import { BadgeProvenance, cx, DEFINITIONS, Encadre, Estimation, InfoBulle } from '../../ui'

export function provenanceBloc(o: OrigineBloc | null | undefined): Provenance | null {
  return o ? { type: o.type, source: o.source, date: o.date, detail: o.detail } : null
}

/** « BRIQUES » → « Briques ». */
function joli(t: string | null | undefined): string | null {
  if (!t) return null
  const s = t.trim().toLowerCase()
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : null
}

// ---------------------------------------------------------------------------
// Cadre commun
// ---------------------------------------------------------------------------

export function CarteDonnee({
  icone: Icone,
  titre,
  source,
  origine,
  aide,
  className,
  children,
}: {
  icone: LucideIcon
  titre: string
  source: string
  origine: OrigineBloc | null | undefined
  aide?: string
  className?: string
  children: ReactNode
}) {
  return (
    <article className={cx('flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte sm:p-5', className)}>
      <header className="flex items-start gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700" aria-hidden>
          <Icone size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[15px] font-semibold leading-tight text-slate-900 sm:text-base">
            {titre}
            {aide && <InfoBulle texte={aide} className="ml-1" />}
          </h3>
          <p className="text-xs text-slate-500">{source}</p>
        </div>
      </header>
      <div className="mt-3 flex-1">{children}</div>
      <footer className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
        {origine ? (
          <>
            <BadgeProvenance p={provenanceBloc(origine)} compact />
            <span>
              {origine.source} · {origine.type === 'cache' ? 'extraction du' : 'interrogé le'} {dateFr(origine.date)}
            </span>
          </>
        ) : (
          <>
            <BadgeProvenance p={null} compact />
            <span>Source indisponible : valeurs simulées dans le calcul</span>
          </>
        )}
      </footer>
    </article>
  )
}

function NonDisponible({ enCours, texte }: { enCours: boolean; texte: string }) {
  if (enCours) {
    return (
      <p className="flex items-center gap-2 py-3 text-sm text-slate-500" role="status">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" aria-hidden />
        Interrogation de la source…
      </p>
    )
  }
  return <p className="py-2 text-sm text-slate-500">{texte}</p>
}

// ---------------------------------------------------------------------------
// Géorisques : sol argileux
// ---------------------------------------------------------------------------

const NIVEAUX_ARGILE: Array<{ cle: NonNullable<Georisques['argile']>; libelle: string; couleur: string }> = [
  { cle: 'nul', libelle: 'Nul', couleur: '#D3C6B2' },
  { cle: 'faible', libelle: 'Faible', couleur: '#E7C782' },
  { cle: 'moyen', libelle: 'Moyen', couleur: '#D29F33' },
  { cle: 'fort', libelle: 'Fort', couleur: '#8B631C' },
]

export function CarteArgile({
  g,
  enCours,
  base,
  montrerDemo,
}: {
  g: DonneesReelles['georisques']
  enCours: boolean
  base: Immeuble
  montrerDemo: boolean
}) {
  const actif = g?.argile ?? null
  const extras = g
    ? [
        g.sismicite ? `Sismicité : ${joli(g.sismicite.replace(/^\d+\s*-\s*/, ''))}` : null,
        g.radon_classe ? `Radon : classe ${g.radon_classe}` : null,
        g.mvt_1km !== null && g.mvt_1km !== undefined ? `${g.mvt_1km} mouvement${g.mvt_1km > 1 ? 's' : ''} de terrain à moins de 1 km` : null,
      ].filter((x): x is string => !!x)
    : []
  return (
    <CarteDonnee icone={Mountain} titre="Sol argileux" source="Géorisques · BRGM, zonage argiles" origine={g?.origine} aide={DEFINITIONS.rga}>
      {g ? (
        <>
          <p className="font-display text-xl font-bold text-slate-900">{g.argile_libelle ?? (actif ? `Exposition ${actif}` : 'Non renseigné')}</p>
          <div className="mt-2.5 grid grid-cols-4 gap-1" role="img" aria-label={`Exposition au retrait-gonflement des argiles : ${actif ?? 'non renseignée'}`}>
            {NIVEAUX_ARGILE.map((n) => (
              <div key={n.cle} className="text-center">
                <div className={cx('h-2 rounded-full transition', actif === n.cle ? '' : 'opacity-30')} style={{ background: n.couleur }} />
                <span className={cx('mt-1 block text-[11px]', actif === n.cle ? 'font-bold text-slate-900' : 'text-slate-500')}>{n.libelle}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[13px] leading-snug text-slate-600">
            L’argile gonfle quand il pleut et se rétracte en sécheresse : c’est la première cause de fissures dans les immeubles.
          </p>
          {extras.length > 0 && (
            <ul className="mt-2 space-y-0.5 text-xs text-slate-500">
              {extras.map((x) => (
                <li key={x}>· {x}</li>
              ))}
            </ul>
          )}
          {montrerDemo && (
            <p className="mt-2 rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs text-violet-900">
              Le scénario de démonstration retient un aléa <strong>{base.argile}</strong>.
            </p>
          )}
        </>
      ) : (
        <NonDisponible enCours={enCours} texte={`Donnée indisponible : le calcul utilise un aléa ${base.argile} (simulé).`} />
      )}
    </CarteDonnee>
  )
}

// ---------------------------------------------------------------------------
// Géorisques : catastrophes naturelles (CatNat)
// ---------------------------------------------------------------------------

export function CarteCatnat({ g, commune, enCours }: { g: DonneesReelles['georisques']; commune: string; enCours: boolean }) {
  const c = g?.catnat ?? null
  const total = c?.total ?? g?.catnat_total ?? null
  const secheresse = c?.secheresse ?? g?.catnat_secheresse ?? null
  return (
    <CarteDonnee icone={CalendarRange} titre="Catastrophes naturelles" source="Géorisques · arrêtés CatNat depuis 1982" origine={g?.origine} aide={DEFINITIONS.catnat}>
      {g && total !== null ? (
        <>
          <div className="flex flex-wrap items-end gap-x-5 gap-y-1">
            <p>
              <span className="font-display text-3xl font-bold tabular-nums text-slate-900">{total}</span>
              <span className="ml-1.5 text-sm text-slate-600">arrêté{total > 1 ? 's' : ''}{commune ? ` à ${commune}` : ''}</span>
            </p>
            {secheresse !== null && (
              <p>
                <span className="font-display text-3xl font-bold tabular-nums text-amber-800">{secheresse}</span>
                <span className="ml-1.5 text-sm text-slate-600">pour sécheresse</span>
              </p>
            )}
          </div>
          {c && <FriseCatnat annees={c.annees_secheresse ?? []} autres={(c.arretes ?? []).filter((a) => !a.secheresse).map((a) => a.debut)} />}
          {c && Object.keys(c.par_type ?? {}).length > 0 && (
            <ul className="mt-2.5 flex flex-wrap gap-1.5">
              {Object.entries(c.par_type)
                .sort((x, y) => y[1] - x[1])
                .slice(0, 4)
                .map(([type, n]) => (
                  <li key={type} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                    {type} : <strong className="text-slate-800">{n}</strong>
                  </li>
                ))}
            </ul>
          )}
        </>
      ) : (
        <NonDisponible enCours={enCours} texte="Historique des catastrophes naturelles indisponible pour cette commune." />
      )}
    </CarteDonnee>
  )
}

/** Mini-frise 1982 → aujourd'hui : une barre par année, haute pour une sécheresse reconnue, basse pour une autre catastrophe. */
function FriseCatnat({ annees, autres }: { annees: number[]; autres: Array<string | null> }) {
  const debut = 1982
  const fin = Math.max(new Date().getFullYear(), ...annees, debut + 10)
  const n = fin - debut + 1
  const secheresses = new Set(annees)
  const autresAnnees = new Set(autres.map((d) => (d ? Number(d.slice(0, 4)) : NaN)).filter((y) => Number.isFinite(y)))
  const liste = Array.from({ length: n }, (_, i) => debut + i)
  const decennies = [1990, 2000, 2010, 2020].filter((d) => d <= fin)
  return (
    <div className="mt-3">
      <div
        className="flex h-11 items-end gap-px rounded-md bg-slate-50 px-1 pt-1"
        role="img"
        aria-label={`Sécheresses reconnues : ${annees.length ? annees.join(', ') : 'aucune'}`}
      >
        {liste.map((y) => {
          const sec = secheresses.has(y)
          const autre = !sec && autresAnnees.has(y)
          return (
            <div
              key={y}
              title={sec ? `${y} : sécheresse reconnue` : autre ? `${y} : autre catastrophe naturelle` : String(y)}
              className="flex-1 rounded-t-[2px]"
              style={{ height: sec ? '100%' : autre ? '42%' : '6%', background: sec ? '#8B631C' : autre ? '#A99E8F' : '#E8DDCC' }}
            />
          )
        })}
      </div>
      <div className="relative mt-1 h-4 text-[10px] tabular-nums text-slate-500" aria-hidden>
        {decennies.map((d) => (
          <span key={d} className="absolute -translate-x-1/2" style={{ left: `${((d - debut + 0.5) / n) * 100}%` }}>
            {d}
          </span>
        ))}
      </div>
      <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-amber-700" aria-hidden /> Sécheresse reconnue
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-slate-400" aria-hidden /> Autre (inondation, mouvement de terrain…)
        </span>
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Open-Meteo : projections climatiques CMIP6
// ---------------------------------------------------------------------------

const LIGNES_CLIMAT: Array<{ cle: 'j35' | 'n20' | 'gel'; libelle: string; court: string; champ: 'jours35' | 'nuits20' | 'joursGel' }> = [
  { cle: 'j35', libelle: 'Jours > 35 °C', court: 'jours > 35 °C', champ: 'jours35' },
  { cle: 'n20', libelle: 'Nuits > 20 °C', court: 'nuits > 20 °C', champ: 'nuits20' },
  { cle: 'gel', libelle: 'Jours de gel', court: 'jours de gel', champ: 'joursGel' },
]

export function CarteClimat({
  climat,
  annee,
  base,
  montrerDemo,
  enCours,
  className,
}: {
  climat: DonneesReelles['climat']
  annee: Annee
  base: Immeuble
  montrerDemo: boolean
  enCours: boolean
  className?: string
}) {
  const f = climat?.fenetres
  const nbModeles = climat?.modeles?.length ?? 0
  const ref = climat?.reference_era5
  return (
    <CarteDonnee
      icone={ThermometerSun}
      titre="Projections climatiques"
      source={`Open-Meteo · ${nbModeles ? `${nbModeles} modèles` : 'modèles'} CMIP6, à l’adresse exacte`}
      origine={climat?.origine}
      aide={DEFINITIONS.cmip6}
      className={className}
    >
      {f ? (
        <>
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full min-w-[20rem] border-separate border-spacing-0 text-sm">
              <caption className="sr-only">Médiane des modèles climatiques et fourchette minimum – maximum, par an</caption>
              <thead>
                <tr>
                  <th scope="col" className="px-1 pb-2 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Par an
                  </th>
                  {ANNEES.map((an) => (
                    <th
                      key={an}
                      scope="col"
                      className={cx('rounded-t-xl px-1 pb-2 pt-1.5 text-center', an === annee ? 'bg-teal-50 text-teal-800' : 'text-slate-700')}
                    >
                      <span className="block font-display text-sm font-bold">{an}</span>
                      <span className="block text-[10px] font-medium text-slate-500">{f[String(an) as '2025' | '2030' | '2050']?.periode ?? '—'}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LIGNES_CLIMAT.map((l, i) => (
                  <tr key={l.cle}>
                    <th scope="row" className="border-t border-slate-100 px-1 py-2 text-left text-[13px] font-semibold text-slate-700">
                      {l.libelle}
                    </th>
                    {ANNEES.map((an) => {
                      const v: Fourchette | undefined = f[String(an) as '2025' | '2030' | '2050']?.[l.cle]
                      return (
                        <td
                          key={an}
                          className={cx(
                            'border-t border-slate-100 px-1 py-2 text-center',
                            an === annee && 'bg-teal-50',
                            an === annee && i === LIGNES_CLIMAT.length - 1 && 'rounded-b-xl',
                          )}
                        >
                          <span className="block font-display text-lg font-bold tabular-nums leading-tight text-slate-900">{nombre(v?.med, 1)}</span>
                          <span className="block text-[11px] tabular-nums text-slate-500">
                            {nombre(v?.min, 1)} – {nombre(v?.max, 1)}
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs leading-snug text-slate-500">
            En gras, la médiane des modèles ; en dessous, la fourchette du plus optimiste au plus pessimiste.
            {ref?.j35 !== undefined && ` Observé sur ${ref.periode} : ${nombre(ref.j35, 1)} jour > 35 °C, ${nombre(ref.n20, 1)} nuit > 20 °C et ${nombre(ref.gel)} jours de gel par an.`}
          </p>
          {montrerDemo && (
            <p className="mt-2 rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs leading-snug text-violet-900">
              Scénario de démonstration : {LIGNES_CLIMAT.map((l) => `${ANNEES.map((an) => nombre(base[l.champ][an], 1)).join(' / ')} ${l.court}`).join(' ; ')}. Les modèles
              mondiaux décrivent le climat de la zone, pas l’îlot de chaleur de la rue : en ville, les extrêmes sont plus forts.
            </p>
          )}
        </>
      ) : (
        <NonDisponible enCours={enCours} texte="Projections indisponibles : le calcul utilise des valeurs climatiques simulées." />
      )}
    </CarteDonnee>
  )
}

// ---------------------------------------------------------------------------
// BDNB : fiche du bâtiment
// ---------------------------------------------------------------------------

export function CarteBatiment({ bat, connue, enCours }: { bat: (BatimentBdnb & { origine: OrigineBloc }) | null; connue: boolean; enCours: boolean }) {
  const lignes: Array<[string, ReactNode]> = bat
    ? [
        ['Année de construction', bat.annee ?? null],
        ['Hauteur', bat.hauteur !== null && bat.hauteur !== undefined ? `${nombre(bat.hauteur, 1)} m` : null],
        ['Niveaux', bat.niveaux ?? null],
        ['Logements', bat.logements ?? null],
        [
          'DPE',
          bat.dpe ? (
            <span className="inline-flex items-center gap-1">
              {bat.dpe.toUpperCase()}
              <InfoBulle texte={DEFINITIONS.dpe} />
            </span>
          ) : null,
        ],
        ['Murs', joli(bat.murs)],
        ['Toit', joli(bat.toit)],
        ['Emprise au sol', bat.emprise_m2 ? `${nombre(bat.emprise_m2)} m²` : null],
      ]
    : []
  return (
    <CarteDonnee icone={Building2} titre="Fiche du bâtiment" source="BDNB · CSTB" origine={bat?.origine} aide={DEFINITIONS.bdnb}>
      {bat ? (
        <>
          {bat.adresse_principale && <p className="mb-2 text-xs text-slate-500">Bâtiment : {bat.adresse_principale}</p>}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
            {lignes.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{k}</dt>
                <dd className={cx('truncate text-sm font-semibold', v === null || v === undefined ? 'font-normal text-slate-500' : 'text-slate-900')}>
                  {v === null || v === undefined ? 'non renseigné' : v}
                </dd>
              </div>
            ))}
          </dl>
          {connue ? (
            <Encadre ton="attention" className="mt-3 !p-3 !text-xs">
              Immeuble de démo fictif, placé à une vraie adresse : la BDNB y décrit un autre bâtiment réel. Ces valeurs ne servent pas au calcul.
            </Encadre>
          ) : (
            <p className="mt-3 text-xs text-slate-500">Utilisés dans le calcul quand ils sont renseignés : année de construction et DPE.</p>
          )}
        </>
      ) : (
        <NonDisponible enCours={enCours} texte="Aucun bâtiment trouvé dans la BDNB : le calcul utilise un immeuble type (simulé)." />
      )}
    </CarteDonnee>
  )
}

// ---------------------------------------------------------------------------
// DVF : prix de l'immobilier
// ---------------------------------------------------------------------------

export function CartePrix({ dvf, b, enCours }: { dvf: (Dvf & { origine: OrigineBloc }) | null; b: Immeuble; enCours: boolean }) {
  const series = (dvf?.par_annee ?? []).filter((p) => Number.isFinite(p.mediane)).slice(-6)
  const maxSerie = Math.max(1, ...series.map((p) => p.mediane))
  const minSerie = Math.min(...series.map((p) => p.mediane))
  return (
    <CarteDonnee icone={Euro} titre="Prix de l’immobilier" source={`DVF · ventes d’appartements${dvf ? ` ${dvf.annee_reference}` : ''}`} origine={dvf?.origine} aide={DEFINITIONS.dvf}>
      {dvf ? (
        <>
          {dvf.prix_m2_median_1km ? (
            <p>
              <span className="font-display text-2xl font-bold tabular-nums text-slate-900">{eur(dvf.prix_m2_median_1km)}/m²</span>
              <Estimation />
              <span className="block text-xs text-slate-500">
                prix médian à moins de 1 km · {nombre(dvf.n_1km)} vente{dvf.n_1km > 1 ? 's' : ''}
              </span>
            </p>
          ) : null}
          {dvf.prix_m2_median_commune ? (
            <p className={dvf.prix_m2_median_1km ? 'mt-2' : ''}>
              <span className={cx('font-display font-bold tabular-nums text-slate-900', dvf.prix_m2_median_1km ? 'text-lg' : 'text-2xl')}>
                {eur(dvf.prix_m2_median_commune)}/m²
              </span>
              <Estimation />
              <span className="block text-xs text-slate-500">
                prix médian de la commune · {nombre(dvf.n_commune)} vente{dvf.n_commune > 1 ? 's' : ''}
              </span>
            </p>
          ) : null}
          {series.length >= 3 && (
            <div className="mt-3">
              <div className="flex h-12 items-end gap-1.5" role="img" aria-label={`Prix médian de la commune par année : ${series.map((p) => `${p.annee} ${eur(p.mediane)}/m²`).join(', ')}`}>
                {series.map((p) => (
                  <div key={p.annee} className="flex flex-1 flex-col items-center gap-0.5">
                    <div
                      className="w-full rounded-t bg-teal-500/80"
                      style={{ height: `${18 + ((p.mediane - minSerie) / Math.max(1, maxSerie - minSerie)) * 26}px` }}
                      title={`${p.annee} : ${eur(p.mediane)}/m²`}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-1 flex gap-1.5 text-[10px] tabular-nums text-slate-500" aria-hidden>
                {series.map((p) => (
                  <span key={p.annee} className="flex-1 text-center">
                    {p.annee}
                  </span>
                ))}
              </div>
            </div>
          )}
          <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
            Prix retenu dans le calcul : <strong className="text-slate-900">{eur(b.prixM2)}/m²</strong>
            <Estimation />
            <BadgeProvenance p={b.provenance?.prixM2} compact />
          </p>
        </>
      ) : (
        <NonDisponible enCours={enCours} texte={`Ventes indisponibles : le calcul utilise ${eur(b.prixM2)}/m² (simulé).`} />
      )}
    </CarteDonnee>
  )
}

