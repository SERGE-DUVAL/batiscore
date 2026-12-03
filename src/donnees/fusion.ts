/**
 * Fusion des vraies données dans l'immeuble utilisé par le moteur de calcul.
 *
 * Choix de la démo (noté dans le README) :
 * - pour les 3 immeubles de démonstration, le calcul utilise par défaut les valeurs du scénario de démo
 *   (cahier § 4.1 : elles donnent D en 2025, E vers 2039, B après travaux) ; l'interrupteur
 *   « Calculer avec les données réelles » remplace l'argile (Géorisques), le climat futur (CMIP6) et le prix au m² (DVF) ;
 * - pour une adresse inconnue, les vraies données sont utilisées d'office, et les valeurs simulées ne servent
 *   qu'à combler ce qui manque (badge « Simulé »).
 * Chaque champ remplacé reçoit sa provenance (source et date) pour les badges.
 */
import type { Annee, Dpe, Immeuble, NiveauArgile, Provenance } from '../types'
import type { DonneesReelles, OrigineBloc } from './types'

export const PROVENANCE_GEOMINNOV: Provenance = {
  type: 'simule',
  source: 'Geominnov',
  detail: 'simulé en attendant l’accès aux données Geominnov',
}
export const PROVENANCE_ASSUREUR: Provenance = { type: 'simule', source: 'Assureur partenaire', detail: 'donnée anonymisée simulée' }
export const PROVENANCE_DEMO: Provenance = { type: 'simule', source: 'Scénario de démonstration', detail: 'valeur du cahier des charges' }

function provenanceDe(o: OrigineBloc, detail?: string): Provenance {
  return { type: o.type, source: o.source, date: o.date, detail: detail ?? o.detail }
}

const LETTRES_DPE: Dpe[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G']

export interface OptionsFusion {
  /** Remplacer les valeurs de démo par les vraies données (toujours vrai pour une adresse inconnue). */
  utiliserReel: boolean
  /** L'adresse est une des 3 adresses de démo. */
  connue: boolean
  /** Texte tapé par l'utilisateur (affiché si l'adresse n'a pas pu être géocodée). */
  saisie?: string
}

/** Argile Géorisques → niveau du moteur (une zone non exposée compte comme « faible »). */
export function niveauArgile(a: string | null | undefined): NiveauArgile | null {
  const t = (a ?? '').toLowerCase()
  if (t.includes('fort')) return 'fort'
  if (t.includes('moyen')) return 'moyen'
  if (t.includes('faible') || t === 'nul' || t.includes('pas')) return 'faible'
  return null
}

/** Combien de blocs de vraies données sont disponibles (pour l'indice de confiance). */
export function nbSourcesReelles(d: DonneesReelles | null): number {
  if (!d) return 0
  return [d.adresse, d.georisques, d.climat, d.batiment, d.dvf].filter(Boolean).length
}

/** L'immeuble à calculer : base simulée + vraies données disponibles, avec la provenance de chaque champ. */
export function immeubleEffectif(base: Immeuble, d: DonneesReelles | null, o: OptionsFusion): Immeuble {
  const prov: Record<string, Provenance> = {
    ensoleillement: PROVENANCE_GEOMINNOV,
    ilotChaleur: PROVENANCE_GEOMINNOV,
    vegetation: PROVENANCE_GEOMINNOV,
    sinistresQuartier: PROVENANCE_ASSUREUR,
    argile: PROVENANCE_DEMO,
    jours35: PROVENANCE_DEMO,
    nuits20: PROVENANCE_DEMO,
    joursGel: PROVENANCE_DEMO,
    prixM2: PROVENANCE_DEMO,
    dpe: PROVENANCE_DEMO,
    annee: PROVENANCE_DEMO,
    toit: PROVENANCE_DEMO,
    froidExtreme: PROVENANCE_DEMO,
    colonnesCalorifugees: PROVENANCE_DEMO,
  }
  let b: Immeuble = { ...base }

  // Adresse : une adresse inconnue remplace l'adresse affichée (cahier § 4.1)
  if (!o.connue) {
    if (d?.adresse) {
      const a = d.adresse
      b = {
        ...b,
        adresse: a.voie || a.label,
        codePostal: a.codePostal,
        commune: a.commune,
        codeInsee: a.insee,
        departement: a.departement,
        lat: a.lat,
        lon: a.lon,
      }
      prov.adresse = { type: 'reel', source: 'Base Adresse Nationale' }
    } else if (o.saisie?.trim()) {
      b = { ...b, adresse: o.saisie.trim(), codePostal: '', commune: '' }
      prov.adresse = { type: 'simule', source: 'Adresse tapée', detail: 'non géocodée : valeurs de démonstration' }
    }
  } else if (d?.adresse) {
    b = { ...b, lat: d.adresse.lat, lon: d.adresse.lon }
    prov.adresse = { type: d.cache ? 'cache' : 'reel', source: 'Base Adresse Nationale', date: d.cache?.dates?.ban }
  }

  const reel = o.utiliserReel || !o.connue
  if (d && reel) {
    const arg = niveauArgile(d.georisques?.argile)
    if (d.georisques && arg) {
      b.argile = arg
      prov.argile = provenanceDe(d.georisques.origine, d.georisques.argile_libelle ?? undefined)
    }
    const f = d.climat?.fenetres
    if (d.climat && f?.['2025'] && f['2030'] && f['2050']) {
      const v = (an: '2025' | '2030' | '2050', k: 'j35' | 'n20' | 'gel') => Math.round((f[an][k]?.med ?? 0) * 10) / 10
      const par = (k: 'j35' | 'n20' | 'gel'): Record<Annee, number> => ({ 2025: v('2025', k), 2030: v('2030', k), 2050: v('2050', k) })
      if (f['2025'].j35?.med != null) {
        b.jours35 = par('j35')
        b.nuits20 = par('n20')
        b.joursGel = par('gel')
        const detail = `${d.climat.origine.detail ?? 'médiane des modèles CMIP6'}, fenêtres ${f['2025'].periode} / ${f['2030'].periode} / ${f['2050'].periode}`
        prov.jours35 = provenanceDe(d.climat.origine, detail)
        prov.nuits20 = provenanceDe(d.climat.origine, detail)
        prov.joursGel = provenanceDe(d.climat.origine, detail)
      }
    }
    if (d.dvf) {
      const prix = d.dvf.n_1km >= 30 && d.dvf.prix_m2_median_1km ? d.dvf.prix_m2_median_1km : d.dvf.prix_m2_median_commune
      if (prix && prix > 500) {
        b.prixM2 = Math.round(prix / 10) * 10
        prov.prixM2 = provenanceDe(
          d.dvf.origine,
          d.dvf.n_1km >= 30 && d.dvf.prix_m2_median_1km
            ? `médiane de ${d.dvf.n_1km} ventes à moins de 1 km (${d.dvf.annee_reference})`
            : `médiane de ${d.dvf.n_commune} ventes de la commune (${d.dvf.annee_reference})`,
        )
      }
    }
    // Le bâtiment de la BDNB n'est utilisé que pour une adresse inconnue : l'immeuble de démo est fictif
    // (il est placé à une vraie adresse, mais le bâtiment réel qui s'y trouve est différent).
    if (!o.connue && d.batiment) {
      const dpe = d.batiment.dpe?.toUpperCase() as Dpe | undefined
      if (dpe && LETTRES_DPE.includes(dpe)) {
        b.dpe = dpe
        prov.dpe = provenanceDe(d.batiment.origine, 'DPE du bâtiment (BDNB)')
      }
      const an = d.batiment.annee
      if (an && an > 1700 && an <= new Date().getFullYear()) {
        b.annee = an
        prov.annee = provenanceDe(d.batiment.origine)
      }
    }
  }
  b.provenance = prov
  return b
}
