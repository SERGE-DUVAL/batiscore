/**
 * Formes des vraies données : fichiers de cache public/data/<id>.json (écrits par `npm run datamining`)
 * et réponses des fonctions serverless /api/*. Les deux ont volontairement la même structure.
 */

export interface Fourchette {
  med: number | null
  min: number | null
  max: number | null
}

export interface FenetreClimat {
  periode: string
  j35: Fourchette
  n20: Fourchette
  gel: Fourchette
  j30?: Fourchette
  vague?: Fourchette
}

export interface PointSerieClimat {
  annee: number
  obs?: number | null
  med?: number | null
  min?: number | null
  max?: number | null
  med_l?: number | null
  min_l?: number | null
  max_l?: number | null
}

export interface IndicateurTendance {
  pente_decennie: number
  pente_decennie_min?: number
  pente_decennie_max?: number
  pente_observee_decennie?: number
  periode_projection?: string
  periode_observation?: string
  r2?: number
  p_valeur?: number
  droite?: { a: number; b: number; debut: number; fin: number }
  droite_obs?: { a: number; b: number; debut: number; fin: number; r2?: number; p_valeur?: number }
  serie: PointSerieClimat[]
}

export interface Arrete {
  debut: string | null
  fin: string | null
  arrete: string | null
  jo: string | null
  type: string
  secheresse: boolean
  code: string
}

export interface ResumeCatnat {
  total: number
  secheresse: number
  par_type: Record<string, number>
  annees_secheresse: number[]
  par_decennie: Array<{ decennie: number; secheresse: number; autres: number }>
  arretes: Arrete[]
  lien_climat?: {
    periode: string
    n_annees: number
    n_annees_secheresse: number
    correlation_pluie_ete: number
    p_pluie: number
    correlation_jours_30: number
    p_chaleur: number
    pluie_ete_moy_secheresse: number
    pluie_ete_moy_autres: number
    j30_moy_secheresse: number
    j30_moy_autres: number
    serie: Array<{ annee: number; pluie_ete: number; j30: number; secheresse: boolean }>
  }
}

export interface Georisques {
  argile: 'nul' | 'faible' | 'moyen' | 'fort' | null
  argile_libelle: string | null
  radon_classe: string | null
  sismicite: string | null
  mvt_1km: number | null
  mvt_types: string[]
  cavites_1km: number | null
  risques_commune: string[]
  catnat_total: number | null
  catnat_secheresse: number | null
  catnat: ResumeCatnat | null
  /** Réponse en direct uniquement. */
  source?: string
  date?: string
  manquants?: string[]
}

export interface Climat {
  modeles: string[]
  fenetres: Record<'2025' | '2030' | '2050', FenetreClimat>
  /** Datamining uniquement : tendances 1990-2050 et séries pour les graphiques. */
  indicateurs?: Partial<Record<'j35' | 'n20' | 'gel', IndicateurTendance>>
  reference_era5?: { periode: string; j35?: number; n20?: number; gel?: number; j30?: number; vague?: number }
  recent_era5?: { periode: string; j35?: number; n20?: number; gel?: number }
  annees_marquantes?: Record<string, { j35: number; n20: number; tmax: number }>
  /** Réponse en direct uniquement. */
  serie?: Array<{ annee: number; j35: number | null; n20: number | null; gel: number | null }>
  source?: string
  detail?: string
  date?: string
}

export interface BatimentBdnb {
  id: string
  adresse_principale: string | null
  annee: number | null
  hauteur: number | null
  niveaux: number | null
  logements: number | null
  usage: string | null
  emprise_m2: number | null
  dpe: string | null
  murs: string | null
  toit: string | null
  vitrage: string | null
  chauffage: string | null
  ventilation: string | null
  argile: string | null
  radon: string | null
  /** Emprise au sol recentrée, en mètres (Lambert-93). */
  emprise_locale_m: Array<[number, number]> | null
  date?: string
  source?: string
}

export interface Dvf {
  annee_reference: number
  prix_m2_median_1km: number | null
  n_1km: number
  prix_m2_median_commune: number | null
  n_commune: number
  par_annee?: Array<{ annee: number; n: number; mediane: number; n_1km?: number; mediane_1km?: number }>
  n_total?: number
  valeur_verte?: {
    methode: 'hedonique' | 'nationale'
    classes?: Array<{ dpe: string; n: number; mediane: number; ecart_vs_D?: number }>
    modele?: {
      n: number
      variables: number
      r2: number
      r2_sans_dpe: number
      nb_sections: number
      elasticite_surface: number
      reference: string
      effets: Array<{ dpe: string; n: number; effet_pct: number; ic_bas: number; ic_haut: number; significatif: boolean }>
    }
    n_ventes_reliees?: number
    limite?: string
    reference_nationale?: { source: string; texte: string; decote_G_vs_D: number; decote_FG_petite_couronne: number }
  }
  source?: string
  date?: string
}

export interface ProfilCluster {
  id: number
  n: number
  annee_mediane: number
  hauteur_mediane: number
  logements_median: number
  dpe_median: string
  argile_mediane: number
  part_toit_terrasse: number
  materiau_principal: string
  score_moyen: number
  nom: string
}

export interface Jumeau {
  id: string
  annee: number
  annee_imputee: boolean
  hauteur: number
  niveaux: number
  logements: number
  dpe: string | null
  argile: string | null
  materiau: string
  toit: string
  distance_m: number
  lat: number
  lon: number
  similarite: number
  score: number
  lettre: string
}

export interface AnalysesBatiments {
  n: number
  n_1km: number
  variables: string[]
  k: number
  regle_k: string
  coude: Array<{ k: number; inertie: number; silhouette: number }>
  profils: ProfilCluster[]
  cluster_demo: number
  nom_cluster_demo: string
  jumeaux: Jumeau[]
  acp: {
    variance_expliquee: number[]
    /** [x, y, cluster] */
    points: Array<[number, number, number]>
    demo: [number, number]
    jumeaux: Array<[number, number]>
  }
  classement: {
    score_demo: number
    lettre_demo: string
    pourcentage_moins_vulnerables: number
    distribution: Record<string, number>
    distribution_1km: Record<string, number>
    score_median_commune: number
    source_climat: string
    hypotheses: string
  }
  taux_dpe_reel: number
}

/** Contenu d'un fichier public/data/<id>.json. */
export interface DonneesCache {
  id: string
  adresse: string
  genere_le: string
  date_extraction: string
  dates: Partial<Record<'ban' | 'georisques' | 'climat' | 'historique' | 'bdnb' | 'dvf', string>>
  geocodage: { label: string; score: number; lon: number; lat: number; insee: string; ban_id: string }
  commune: { nom: string; insee: string; population: number; surface_ha: number }
  georisques: Georisques
  climat: Climat
  batiment_adresse: BatimentBdnb | null
  dvf: Dvf | null
  analyses: {
    batiments?: AnalysesBatiments
    phrases: Partial<Record<'tendance_chaleur' | 'tendance_gel' | 'clusters' | 'classement' | 'catnat' | 'valeur_verte', string>>
    figures: string[]
  }
}

/** Une suggestion d'adresse de /api/adresse. */
export interface SuggestionAdresse {
  label: string
  voie: string
  codePostal: string
  commune: string
  insee: string
  departement: string
  lat: number
  lon: number
  banId: string
  type: string
  score: number
}

/** Prévisions à 7 jours de /api/previsions. */
export interface Previsions {
  source: string
  date: string
  seuils: { tmin: number; tmax: number; jours: number }
  jours: Array<{ date: string; tmax: number | null; tmin: number | null; modele: string | null }>
  canicule: { debut: string; fin: string; nbJours: number; tmaxMax: number; tminMax: number } | null
}

/** Origine d'un bloc de vraies données dans l'appli. */
export interface OrigineBloc {
  /** `reel` = API interrogée à l'instant ; `cache` = vraie donnée pré-enregistrée (datamining). */
  type: 'reel' | 'cache'
  source: string
  /** Date d'extraction ISO. */
  date: string
  detail?: string
}

/** Toutes les vraies données connues pour l'adresse en cours (chaque bloc peut manquer). */
export interface DonneesReelles {
  adresse: SuggestionAdresse | null
  georisques: (Georisques & { origine: OrigineBloc }) | null
  climat: (Climat & { origine: OrigineBloc }) | null
  batiment: (BatimentBdnb & { origine: OrigineBloc }) | null
  dvf: (Dvf & { origine: OrigineBloc }) | null
  /** Fichier de cache complet (datamining) quand l'adresse est une des 3 adresses de démo. */
  cache: DonneesCache | null
  /** Sources qui n'ont pas répondu (on a utilisé le cache ou des valeurs simulées à la place). */
  indisponibles: string[]
}
