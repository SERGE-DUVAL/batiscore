/**
 * Validation de l'adresse tapée sur l'accueil (cahier § 4.1 et § 7.1) :
 * adresse → immeuble de démonstration (ou immeuble type pour une adresse inconnue) → écran de chargement.
 */
import { ADRESSE_DEMO, choisirImmeuble, IMMEUBLES } from '../../data'
import type { SuggestionAdresse } from '../../donnees/types'
import { naviguer } from '../../router'
import { useBatiScore } from '../../store'

/**
 * Enregistre l'adresse choisie puis ouvre l'écran de chargement.
 * - `texte` : ce que l'utilisateur a tapé (une saisie vide lance l'adresse de démonstration) ;
 * - `suggestion` : l'adresse géocodée choisie dans la liste (Base Adresse Nationale), ou null.
 * Ne lève jamais d'erreur : la démo ne doit pas planter.
 */
export function validerAdresse(texte: string, suggestion: SuggestionAdresse | null): void {
  const saisie = (suggestion?.label ?? texte ?? '').trim() || ADRESSE_DEMO
  const choix = choisirImmeuble(saisie)
  // Même nom de rue dans une autre commune (« 12 rue des Lilas, Paris ») : ce n'est pas l'immeuble de démo.
  const autreCommune = !!suggestion?.insee && suggestion.insee !== IMMEUBLES[choix.id].codeInsee
  const connue = choix.connue && !autreCommune
  useBatiScore.getState().choisirAdresse({ saisie, adresse: suggestion, id: choix.id, connue })
  naviguer('chargement')
}

/** Les 3 adresses de démonstration (données réelles pré-enregistrées). */
export const ADRESSES_DEMO = (['lilas', 'jaures', 'parc'] as const).map((id) => {
  const b = IMMEUBLES[id]
  return {
    id,
    texte: `${b.adresse}, ${b.codePostal} ${b.commune}`,
    voie: b.adresse,
    commune: `${b.codePostal} ${b.commune}`,
    detail: `Immeuble de ${b.annee}, RDC + ${b.niveaux}, ${b.nbLogements} logements`,
  }
})
