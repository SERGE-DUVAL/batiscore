/**
 * Écran « Convaincre les copropriétaires » (cahier § 7 point 6, § 5.5 et § 4 bis).
 * Une carte par lot avec son profil et son vote probable ; pour le lot choisi, un message généré selon son profil,
 * avec SES chiffres (°C avant/après, mensualité, gain de valeur, part du coût de l'inaction), dans le ton et le
 * format choisis ; compteur « Votes probables : sans argumentaire / avec CasaScore » en tantièmes.
 */
import { ArrowRight, Info } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { angleLot, chiffresLot, expediteur, messageCopro, statutVote, votesProbables, type ContexteArgumentaire } from '../argumentaires'
import CarteLot from '../components/convaincre/CarteLot'
import ComposeurMessage from '../components/convaincre/ComposeurMessage'
import CompteurVotes from '../components/convaincre/CompteurVotes'
import { useImmeuble } from '../hooks'
import { lien } from '../router'
import { lotMaya, useBatiScore } from '../store'
import type { Lot } from '../types'
import { cx, Encadre, EnTetePage, LienBouton, Segmented } from '../ui'

type Filtre = 'tous' | 'bloquants' | 'bailleurs'

/** Ordre de l'immeuble : du dernier étage au rez-de-chaussée, colonne A → C. */
function trierParEtage(lots: Lot[]): Lot[] {
  return [...lots].sort((x, y) => y.etage - x.etage || x.colonne - y.colonne)
}

export default function Convaincre() {
  const { b, lots, travaux } = useImmeuble()
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const mode = useBatiScore((s) => s.modeRepartition)
  const financement = useBatiScore((s) => s.financement)
  const ton = useBatiScore((s) => s.ton)
  const format = useBatiScore((s) => s.format)
  const setTon = useBatiScore((s) => s.setTon)
  const setFormat = useBatiScore((s) => s.setFormat)
  const lotArgumentaire = useBatiScore((s) => s.lotArgumentaire)
  const setLotArgumentaire = useBatiScore((s) => s.setLotArgumentaire)
  const [filtre, setFiltre] = useState<Filtre>('tous')
  const refComposeur = useRef<HTMLDivElement>(null)

  const ctx = useMemo<ContexteArgumentaire>(
    () => ({ b, lots, travaux, mode, financement, lotExpediteur: lotMaya(immeubleId) }),
    [b, lots, travaux, mode, financement, immeubleId],
  )
  const exp = useMemo(() => expediteur(ctx), [ctx])
  const votes = useMemo(() => votesProbables(ctx), [ctx])
  const destinataires = useMemo(() => trierParEtage(lots.filter((l) => l.id !== exp.lotId)), [lots, exp.lotId])
  const chiffres = useMemo(() => new Map(destinataires.map((l) => [l.id, chiffresLot(ctx, l)])), [ctx, destinataires])

  const voteDe = (id: string, avec: boolean) => (avec ? votes.avec : votes.sans).lots.find((v) => v.lotId === id)
  const bloquants = destinataires.filter((l) => statutVote(voteDe(l.id, true)) !== 'pour')
  const bailleurs = destinataires.filter((l) => l.statut === 'bailleur')
  const visibles = filtre === 'bloquants' ? bloquants : filtre === 'bailleurs' ? bailleurs : destinataires

  const lot = destinataires.find((l) => l.id === lotArgumentaire) ?? destinataires[0]
  const message = useMemo(() => (lot ? messageCopro(ctx, lot, ton, format) : null), [ctx, lot, ton, format])
  const avecTravaux = lot ? (chiffres.get(lot.id)?.avecTravaux ?? false) : false

  const choisir = (id: string) => {
    if (id === exp.lotId) return
    setLotArgumentaire(id)
    // Sur mobile, le message est au-dessus de la liste : on y remonte.
    if (window.innerWidth < 1024 && refComposeur.current) {
      refComposeur.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  if (!lot || !message) {
    return (
      <div>
        <EnTetePage surTitre="Convaincre" titre="Convaincre les copropriétaires" />
        <Encadre ton="attention">Aucun logement à afficher pour cette adresse.</Encadre>
      </div>
    )
  }

  return (
    <div>
      <EnTetePage
        surTitre="Étape 4 · Convaincre"
        titre="Convaincre les copropriétaires"
        sousTitre="Un message sur mesure pour chaque voisin, avec les chiffres de son logement. Choisissez un voisin, le ton et le format : il ne reste qu’à l’envoyer."
        actions={
          <LienBouton href={lien('locataires')} variante="secondaire" iconeDroite={<ArrowRight size={16} aria-hidden />}>
            Espace locataires
          </LienBouton>
        }
      />

      <CompteurVotes votes={votes} lots={lots} lotMayaId={exp.lotId} lotSelectionne={lot.id} onSelect={choisir} />

      {!avecTravaux && (
        <Encadre ton="attention" icone={<Info size={18} aria-hidden />} className="mt-4">
          Aucun travail collectif n’est retenu dans le plan : les messages ne peuvent pas encore annoncer de gain.{' '}
          <a href={lien('plan')} className="font-semibold underline underline-offset-2">
            Choisir les travaux
          </a>
        </Encadre>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_490px]">
        {/* Le message du lot choisi (au-dessus de la liste sur mobile) */}
        <div ref={refComposeur} className="order-1 scroll-mt-20 lg:order-2">
          <div className="lg:sticky lg:top-20">
            <ComposeurMessage
              b={b}
              lot={lot}
              angle={angleLot(b, lot)}
              message={message}
              ton={ton}
              format={format}
              onTon={setTon}
              onFormat={setFormat}
              voteSans={voteDe(lot.id, false)}
              voteAvec={voteDe(lot.id, true)}
              expediteurLibelle={`${exp.signature} · ${exp.numero}`}
            />
          </div>
        </div>

        {/* Les voisins */}
        <div className="order-2 min-w-0 lg:order-1">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Les voisins <span className="font-normal text-slate-500">({destinataires.length} logements)</span>
            </h2>
            <Segmented
              ariaLabel="Filtrer les logements"
              taille="sm"
              valeur={filtre}
              onChange={setFiltre}
              options={[
                { valeur: 'tous', libelle: `Tous (${destinataires.length})` },
                { valeur: 'bloquants', libelle: `Bloquants (${bloquants.length})`, titre: 'Ils ne voteraient pas pour, même avec leur argumentaire : à aller voir en priorité' },
                { valeur: 'bailleurs', libelle: `Bailleurs (${bailleurs.length})` },
              ]}
            />
          </div>
          {filtre === 'bloquants' && (
            <p className="mb-3 text-sm text-slate-600">
              Même avec leur argumentaire, ces voisins hésitent encore : allez les voir en priorité, le message en poche.
            </p>
          )}
          {visibles.length === 0 ? (
            <Encadre ton="succes">Aucun logement bloquant : avec leurs argumentaires, tous les voisins voteraient pour.</Encadre>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {visibles.map((l) => {
                const c = chiffres.get(l.id)
                if (!c) return null
                return (
                  <li key={l.id} className={cx('min-w-0')}>
                    <CarteLot
                      lot={l}
                      angle={angleLot(b, l)}
                      chiffres={c}
                      voteSans={voteDe(l.id, false)}
                      voteAvec={voteDe(l.id, true)}
                      actif={l.id === lot.id}
                      onSelect={() => choisir(l.id)}
                    />
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Votre logement ({exp.numero}) n’apparaît pas : c’est vous qui envoyez les messages. Votes estimés avec la répartition «{' '}
            {mode === 'classique' ? 'classique' : mode === 'benefice' ? 'selon le bénéfice' : 'solidaire et phasée'} » et l’avance de l’assureur, que vous pouvez
            changer dans{' '}
            <a href={lien('repartition')} className="font-semibold text-teal-700 underline-offset-2 hover:underline">
              Répartition
            </a>{' '}
            et{' '}
            <a href={lien('financement')} className="font-semibold text-teal-700 underline-offset-2 hover:underline">
              Financement
            </a>
            .
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <LienBouton href={lien('plan')} variante="fantome">
          ← Plan et budget
        </LienBouton>
        <LienBouton href={lien('locataires')} taille="lg" iconeDroite={<ArrowRight size={18} aria-hidden />}>
          Suivant : l’espace locataires
        </LienBouton>
      </div>
    </div>
  )
}
