/**
 * Lien « Envoyer au syndic » (mailto:) : objet et résumé du dossier, avec les chiffres clés du moteur.
 * Un lien mailto ne peut pas joindre de fichier : le message invite à joindre le PDF du kit.
 */
import { adresseComplete } from '../../data'
import { eur, pct } from '../../format'
import type { Lettre } from '../../types'
import { type CalculRepartition, infoMode } from '../repartition/calculs'

export interface ResumeCourriel {
  c: CalculRepartition
  lettreAvant: Lettre
  lettreApres: Lettre
  phraseAvenir: string
  risquesPonderes: number
}

export function sujetCourriel(c: CalculRepartition): string {
  return `Projet de résolution pour la prochaine AG : adaptation de l’immeuble au climat (${c.b.adresse})`
}

export function corpsCourriel({ c, lettreAvant, lettreApres, phraseAvenir, risquesPonderes }: ResumeCourriel): string {
  const f = c.financement
  const maya = c.maya
  const signature = maya?.lot.porteuse ? `${maya.lot.nom} (lot ${maya.lot.numero})` : maya ? `Le copropriétaire du lot ${maya.lot.numero}` : 'Un copropriétaire'
  const lignes = [
    'Bonjour,',
    '',
    `Je souhaite inscrire à l’ordre du jour de la prochaine assemblée générale un projet de travaux d’adaptation de l’immeuble au climat (${adresseComplete(c.b)}).`,
    '',
    'En bref (estimations BatiScore, à confirmer par devis) :',
    `- Note climat de l’immeuble : ${lettreAvant} aujourd’hui, ${lettreApres} avec le plan. ${phraseAvenir}`,
    `- Travaux collectifs : ${eur(c.budget.collectif)} ; aides estimées : ${eur(c.aides.total)} ; reste à répartir : ${eur(c.net)}.`,
    `- Ne rien faire : environ ${eur(risquesPonderes)} de risques pondérés sur 15 ans.`,
    `- Répartition proposée : « ${infoMode(c.mode).nom} ». ${
      f.partAvancee > 0 ? `Avance de l’assureur : ${pct(f.partAvancee)} du reste à charge, sur ${f.dureeAns} ans à ${pct(f.taux, 1)}.` : 'Sans avance de l’assureur.'
    }`,
  ]
  if (maya) {
    lignes.push(
      maya.fin.mensualite > 0
        ? `- Pour le lot ${maya.lot.numero} : ${eur(maya.fin.comptant)} au départ, puis ${eur(maya.fin.mensualite)} par mois pendant ${maya.fin.nbMois} mois.`
        : `- Pour le lot ${maya.lot.numero} : ${eur(maya.fin.comptant)}, selon les appels de fonds.`,
    )
  }
  lignes.push(
    '',
    'Vous trouverez en pièce jointe le kit AG complet (PDF) : diagnostic, plan de travaux, budget et aides, répartition, financement et un projet de résolution.',
    '',
    'Pourriez-vous me confirmer son inscription à l’ordre du jour ?',
    '',
    'Bien cordialement,',
    signature,
  )
  return lignes.join('\r\n')
}

export function lienCourriel(r: ResumeCourriel): string {
  return `mailto:?subject=${encodeURIComponent(sujetCourriel(r.c))}&body=${encodeURIComponent(corpsCourriel(r))}`
}
