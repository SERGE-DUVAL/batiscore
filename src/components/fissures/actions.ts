/**
 * Actions du scanner sur l'état global : chaque ajout ou suppression de mesure met aussi à jour
 * les précisions du diagnostic (affinage : fissure visible, largeur maximale, fissure évolutive).
 * La 3D et le Kit AG lisent directement `mesuresFissures` : ils se mettent à jour tout seuls.
 */
import { useBatiScore } from '../../store'
import type { MesureFissure } from '../../types'
import { affinageDepuisMesures, ajouterMois, arrondiMm, graviteDe, mesuresValides, nouvelIdMesure } from './modele'

export function synchroniserAffinage(): void {
  const s = useBatiScore.getState()
  s.setAffinage(affinageDepuisMesures(mesuresValides(s.mesuresFissures)))
}

export function enregistrerMesure(m: MesureFissure): void {
  useBatiScore.getState().ajouterMesure(m)
  synchroniserAffinage()
}

export function supprimerMesure(id: string): void {
  useBatiScore.getState().supprimerMesure(id)
  synchroniserAffinage()
}

/**
 * Démo : nouvelle mesure au même endroit, 3 mois après la dernière, plus large de 0,6 à 0,7 mm,
 * pour montrer l'alerte d'évolution (plus de 0,5 mm en 3 mois).
 */
export function ajouterMesureDemo(emplacement: string): MesureFissure | null {
  const s = useBatiScore.getState()
  const serie = mesuresValides(s.mesuresFissures)
    .filter((m) => m.emplacement === emplacement)
    .sort((x, y) => x.date.localeCompare(y.date))
  const derniere = serie[serie.length - 1]
  if (!derniere) return null
  const largeur = arrondiMm(derniere.largeurMm + (derniere.largeurMm < 1 ? 0.6 : 0.7))
  const m: MesureFissure = {
    id: nouvelIdMesure(),
    date: ajouterMois(derniere.date, 3),
    largeurMm: largeur,
    localisation: derniere.localisation,
    emplacement: derniere.emplacement,
    orientation: derniere.orientation,
    methode: 'exemple',
    gravite: graviteDe(largeur),
    cause: derniere.cause,
    miniature: derniere.miniature,
  }
  enregistrerMesure(m)
  return m
}
