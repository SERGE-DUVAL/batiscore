/**
 * Espace locataires — « Le Pacte des locataires » (cahier § 8).
 * Une page de persuasion, simple et concrète : la chaleur de SON logement aujourd'hui et en 2050, ce que les
 * travaux changent pour lui (5 arguments chiffrés), la preuve sociale du Pacte, un message prêt pour son
 * propriétaire et l'affiche imprimable du hall (QR code). Lien direct : #/locataires/<lotId>.
 * Tous les chiffres viennent du moteur, via src/argumentaires.ts.
 */
import { ArrowRight, Printer, Scale } from 'lucide-react'
import { useMemo, useRef } from 'react'
import {
  accrocheLocataire,
  argumentsLocataire,
  chiffresLot,
  expediteur,
  messageProprietaire,
  texteAffiche,
  votesProbables,
  type ContexteArgumentaire,
} from '../argumentaires'
import AfficheHall, { AfficheImpression, useQrCode } from '../components/locataires/AfficheHall'
import CarteArgument, { CarteArgumentLocataire, type SourceCarte } from '../components/locataires/CarteArgument'
import ChoixLocataire from '../components/locataires/ChoixLocataire'
import HerosChaleur, { type ReleveExterieur } from '../components/locataires/HerosChaleur'
import MessageProprietaire from '../components/locataires/MessageProprietaire'
import PreuveSociale from '../components/locataires/PreuveSociale'
import { eur, pluriel } from '../format'
import { useImmeuble } from '../hooks'
import { lien, useRoute } from '../router'
import { lotMaya, useBatiScore } from '../store'
import type { Lot } from '../types'
import { Bouton, DEFINITIONS, Encadre, EnTetePage, InfoBulle, LienBouton, Montant } from '../ui'

/** Locataires mis en avant à l'ouverture (s'ils n'ont pas encore adhéré) : Thomas (5-B), puis Karim (3-B). */
const LOCATAIRES_A_LA_UNE = ['5B', '3B']

/** Les logements loués, du dernier étage au rez-de-chaussée. */
function logementsLoues(lots: Lot[]): Lot[] {
  return lots.filter((l) => l.locataire).sort((x, y) => y.etage - x.etage || x.colonne - y.colonne)
}

export default function Locataires() {
  const { b, lots, travaux } = useImmeuble()
  const { params } = useRoute()
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const mode = useBatiScore((s) => s.modeRepartition)
  const financement = useBatiScore((s) => s.financement)
  const adhesions = useBatiScore((s) => s.adhesions)
  const adherer = useBatiScore((s) => s.adherer)
  const locataireChoisi = useBatiScore((s) => s.locataireChoisi)
  const setLocataireChoisi = useBatiScore((s) => s.setLocataireChoisi)
  const donnees = useBatiScore((s) => s.donnees)
  const refMessage = useRef<HTMLElement>(null)
  const refAffiche = useRef<HTMLDivElement>(null)

  const ctx = useMemo<ContexteArgumentaire>(
    () => ({ b, lots, travaux, mode, financement, lotExpediteur: lotMaya(immeubleId) }),
    [b, lots, travaux, mode, financement, immeubleId],
  )
  const locataires = useMemo(() => logementsLoues(lots), [lots])

  // Qui est affiché : le lien direct (#/locataires/3B), sinon le dernier choix, sinon un locataire qui n'a pas encore adhéré.
  const existe = (id: string | null | undefined): id is string => !!id && locataires.some((l) => l.id === id)
  const parDefaut =
    LOCATAIRES_A_LA_UNE.find((id) => existe(id) && !adhesions.includes(id)) ?? locataires.find((l) => !adhesions.includes(l.id))?.id ?? locataires[0]?.id
  const lotId = existe(params[0]) ? params[0] : existe(locataireChoisi) ? locataireChoisi : parDefaut
  const lot = locataires.find((l) => l.id === lotId)
  const adhere = !!lot && adhesions.includes(lot.id)

  const accroche = useMemo(() => (lot ? accrocheLocataire(ctx, lot) : null), [ctx, lot])
  const args = useMemo(() => (lot ? argumentsLocataire(ctx, lot) : []), [ctx, lot])
  const chiffres = useMemo(() => (lot ? chiffresLot(ctx, lot) : null), [ctx, lot])
  const message = useMemo(() => (lot ? messageProprietaire(ctx, lot, { adhere }) : ''), [ctx, lot, adhere])
  const votes = useMemo(() => votesProbables(ctx), [ctx])
  const affiche = useMemo(() => texteAffiche(ctx), [ctx])
  const afficheAvecTravaux = affiche.max2050 - affiche.max2050Apres >= 0.05
  const exp = useMemo(() => expediteur(ctx), [ctx])

  // Lien du QR code de l'affiche : l'espace locataires de cette appli.
  const urlAffiche = useMemo(() => `${window.location.origin}${window.location.pathname}#/locataires`, [])
  const qr = useQrCode(urlAffiche)

  // Vraie donnée : la température maximale relevée dehors en 2025 (archives ERA5), si elle est connue.
  const dehors = useMemo<ReleveExterieur | null>(() => {
    const climat = donnees?.climat
    const releve = climat?.annees_marquantes?.['2025']
    if (!climat || !releve || !Number.isFinite(releve.tmax)) return null
    return {
      tmax: releve.tmax,
      annee: '2025',
      commune: b.commune,
      p: {
        type: climat.origine.type,
        source: 'Open-Meteo ERA5',
        date: donnees?.cache?.dates?.historique ?? climat.origine.date,
        detail: 'archives météo ERA5 (Copernicus) : température maximale relevée en 2025',
      },
    }
  }, [donnees, b.commune])

  const choisir = (id: string) => {
    setLocataireChoisi(id)
    const cible = lien('locataires', id)
    if (window.location.hash !== cible) window.location.replace(cible)
  }
  const versMessage = () => refMessage.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const versAffiche = () => refAffiche.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const enTete = (
    <EnTetePage
      surTitre="Étape 5 · Le Pacte des locataires"
      titre="Espace locataires"
      sousTitre={
        <>
          Locataire au {b.adresse} ? Vous ne votez pas en AG <InfoBulle texte={DEFINITIONS.ag} />, mais vous pouvez peser sur le vote. Voici ce que les
          travaux changeraient chez vous, chiffres à l’appui.
        </>
      }
      actions={
        lot ? (
          <Bouton variante="secondaire" icone={<Printer size={16} aria-hidden />} onClick={versAffiche}>
            Affiche du hall
          </Bouton>
        ) : undefined
      }
    />
  )

  const navigation = (
    <div className="mt-10 flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
      <LienBouton href={lien('convaincre')} variante="fantome">
        ← Convaincre les copropriétaires
      </LienBouton>
      <LienBouton href={lien('repartition')} taille="lg" iconeDroite={<ArrowRight size={18} aria-hidden />}>
        Suivant : la répartition
      </LienBouton>
    </div>
  )

  if (!lot || !accroche || !chiffres) {
    return (
      <div>
        {enTete}
        <Encadre ton="info">Aucun logement n’est loué dans cet immeuble : l’espace locataires n’a rien à afficher pour cette adresse.</Encadre>
        {navigation}
      </div>
    )
  }

  const c = chiffres
  const avecGain = c.avecTravaux && c.gain >= 0.05
  const prenom = lot.locataire?.nom ?? lot.nom
  const voteSans = votes.sans.lots.find((v) => v.lotId === lot.id)
  const voteAvec = votes.avec.lots.find((v) => v.lotId === lot.id)
  const sourcesArgument: Partial<Record<string, SourceCarte[]>> = {
    frais: [
      { libelle: 'Climat', p: b.provenance?.jours35 },
      { libelle: 'Îlot de chaleur', p: b.provenance?.ilotChaleur },
    ],
    charges: [{ libelle: 'DPE', p: b.provenance?.dpe }],
    logement: [{ libelle: 'DPE', p: b.provenance?.dpe }],
  }

  return (
    <>
      <div className="no-print">
        {enTete}

        <ChoixLocataire locataires={locataires} selection={lot.id} adhesions={adhesions} onChoisir={choisir} />

        <div className="mt-4">
          <HerosChaleur b={b} lots={lots} travaux={travaux} lot={lot} accroche={accroche} avecGain={avecGain} dehors={dehors} />
        </div>

        {/* Les 5 arguments, calculés pour ce logement */}
        <section className="mt-10" aria-labelledby="titre-raisons">
          <h2 id="titre-raisons" className="font-display text-2xl font-bold text-slate-900">
            5 bonnes raisons de soutenir les travaux
          </h2>
          <p className="mt-1 text-[15px] text-slate-600">
            Calculées pour {prenom}, au {lot.numero}, avec le plan de travaux de la copropriété.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {args.map((a, i) =>
              a.id === 'logement' ? (
                <CarteArgument key={a.id} id={a.id} titre={a.titre} chiffre={a.chiffre} unite={a.unite} sources={sourcesArgument.logement} rang={i}>
                  {a.texte}
                  <span className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    Étiquette énergie (DPE) de l’immeuble :
                    <span className="rounded bg-slate-800 px-1.5 py-px text-[11px] font-bold text-white">{b.dpe}</span>
                    <InfoBulle texte={DEFINITIONS.dpe} />
                  </span>
                </CarteArgument>
              ) : (
                <CarteArgumentLocataire key={a.id} arg={a} sources={sourcesArgument[a.id]} rang={i} />
              ),
            )}
            {c.gainValeur > 0 && (
              <CarteArgument
                id="proprietaire"
                titre="Et votre propriétaire y gagne"
                chiffre={`+${eur(c.gainValeur)}`}
                unite="de valeur pour le logement"
                montant
                sources={[{ libelle: 'Prix au m²', p: b.provenance?.prixM2 }]}
                rang={args.length}
              >
                {c.part > 0 && c.mensualite >= 0.5 ? (
                  <>
                    Pour {lot.nom}, la part des travaux revient à environ <Montant valeur={c.comptant} /> au départ, puis{' '}
                    <Montant valeur={c.mensualite} /> par mois pendant {pluriel(c.dureeAns, 'an')}. Un argument de poids à lui transmettre.
                  </>
                ) : c.part > 0 ? (
                  <>
                    Pour {lot.nom}, la part des travaux revient à environ <Montant valeur={c.part} />. Un argument de poids à lui transmettre.
                  </>
                ) : (
                  <>Un logement plus confortable se loue mieux et se vend plus cher : un argument de poids pour {lot.nom}.</>
                )}
              </CarteArgument>
            )}
          </div>
        </section>

        {/* Le Pacte et le message au propriétaire */}
        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <PreuveSociale
            locataires={locataires}
            adhesions={adhesions}
            lot={lot}
            onAdherer={() => {
              adherer(lot.id)
              setLocataireChoisi(lot.id)
            }}
            onVersMessage={versMessage}
          />
          <MessageProprietaire ref={refMessage} lot={lot} texte={message} voteSans={voteSans} voteAvec={voteAvec} />
        </div>

        <Encadre ton="juridique" titre="Et mon loyer ?" icone={<Scale size={18} aria-hidden />} className="mt-5">
          Votre loyer ne peut pas augmenter en cours de bail à cause de ces travaux. Une éventuelle réévaluation au renouvellement du bail reste encadrée
          par la loi. Les travaux des parties communes sont payés par les propriétaires : vous n’avez rien à verser.
        </Encadre>

        {/* L'affiche du hall */}
        <div ref={refAffiche} className="mt-10 scroll-mt-24">
          <AfficheHall texte={affiche} qr={qr} url={urlAffiche} avecTravaux={afficheAvecTravaux} signature={`${exp.signature} (${exp.numero})`} />
        </div>

        {navigation}
      </div>

      {/* Seule l'affiche sort à l'impression (une page A4). */}
      <AfficheImpression texte={affiche} qr={qr} url={urlAffiche} avecTravaux={afficheAvecTravaux} signature={`${exp.signature} (${exp.numero})`} />
    </>
  )
}
