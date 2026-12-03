/**
 * Plan canicule de l'immeuble (cahier § 8 ter) : les voisins fragiles et leur binôme d'entraide,
 * une check-list à cocher, le message prêt à envoyer sur WhatsApp, et les numéros utiles.
 */
import { HandHeart, HeartPulse, ListChecks, MessageCircle, Phone, RotateCcw, Siren, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Episode } from '../../hooks'
import type { Immeuble, Lot } from '../../types'
import { Avatar, BarreProgression, BoutonCopier, BoutonWhatsApp, Card, CaseACocher, cx } from '../../ui'
import { ACTIONS_PLAN, binomes, classeChaleur, estPluriel, habitant, messagePlan, NUMERO_CANICULE_INFO, TEL_CANICULE_INFO, temp } from './modele'

const CLE_COCHES = 'batiscore-plan-canicule-coches'

function lireCoches(): string[] {
  try {
    const v: unknown = JSON.parse(window.sessionStorage.getItem(CLE_COCHES) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function adresseCourte(b: Immeuble): string {
  return b.adresse || b.commune || 'notre immeuble'
}

export default function PlanCanicule({
  b,
  lots,
  episode,
  tempLot,
}: {
  b: Immeuble
  lots: Lot[]
  episode: Episode | null
  /** Température estimée dans un logement pendant l'épisode. */
  tempLot: (l: Lot) => number
}) {
  const liste = binomes(lots)
  const [coches, setCoches] = useState<string[]>(lireCoches)
  useEffect(() => {
    try {
      window.sessionStorage.setItem(CLE_COCHES, JSON.stringify(coches))
    } catch {
      // stockage indisponible : la liste vaut pour la page
    }
  }, [coches])
  const message = messagePlan({ adresse: adresseCourte(b), episode, liste })
  const faits = ACTIONS_PLAN.filter((a) => coches.includes(a.id)).length

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Voisins fragiles et binômes */}
      <Card titre="Voisins fragiles et binômes" sousTitre="Chaque voisin fragile a deux voisins qui prennent de ses nouvelles, chaque jour." icone={<HandHeart size={20} />}>
        {liste.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 ring-1 ring-inset ring-slate-200">
            Aucun voisin fragile n’est inscrit au plan pour l’instant. Proposez-le au conseil syndical : une personne âgée ou malade peut demander à figurer dans le plan.
          </p>
        ) : (
          <ul className="space-y-3">
            {liste.map(({ fragile, aidants }) => {
              const v = tempLot(fragile)
              const k = classeChaleur(v)
              const leur = estPluriel(habitant(fragile))
              return (
                <li key={fragile.id} className="rounded-2xl bg-red-50/60 p-3.5 ring-1 ring-inset ring-red-100">
                  <div className="flex items-start gap-3">
                    <Avatar nom={habitant(fragile)} taille={40} couleur="#82323E" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <p className="font-semibold text-slate-900">
                          {habitant(fragile)} <span className="font-normal text-slate-500">· {fragile.numero}</span>
                        </p>
                        <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums', k.fond, k.texte)}>
                          <HeartPulse size={12} aria-hidden /> {temp(v)} dans {leur ? 'leur' : 'son'} logement
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm text-slate-600">{fragile.note}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-red-100 pt-3">
                    <span className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <Users size={14} aria-hidden /> {leur ? 'Leur' : 'Son'} binôme
                    </span>
                    {aidants.length === 0 ? (
                      <span className="text-sm text-slate-600">à trouver parmi les voisins</span>
                    ) : (
                      aidants.map((a) => (
                        <span key={a.id} className="inline-flex items-center gap-1.5 rounded-full bg-white py-0.5 pl-0.5 pr-2.5 text-sm font-medium text-slate-800 ring-1 ring-slate-200">
                          <Avatar nom={habitant(a)} taille={24} />
                          {habitant(a)} <span className="text-slate-500">{a.numero}</span>
                        </span>
                      ))
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <p className="mt-3 text-xs text-slate-500">Les voisins fragiles ont accepté de figurer dans le plan. Leurs coordonnées restent entre voisins.</p>
      </Card>

      {/* Check-list */}
      <Card
        titre="Check-list de l’immeuble"
        sousTitre="Les gestes qui protègent, à cocher au fil de l’épisode."
        icone={<ListChecks size={20} />}
        action={
          faits > 0 ? (
            <button
              type="button"
              onClick={() => setCoches([])}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <RotateCcw size={13} aria-hidden /> Tout décocher
            </button>
          ) : null
        }
      >
        <div className="mb-3 flex items-center gap-3">
          <div className="flex-1">
            <BarreProgression valeur={(faits / ACTIONS_PLAN.length) * 100} couleur={faits === ACTIONS_PLAN.length ? '#4A7259' : '#9B3D4A'} ariaLabel={`${faits} actions faites sur ${ACTIONS_PLAN.length}`} />
          </div>
          <span className="shrink-0 text-sm font-bold tabular-nums text-slate-700">
            {faits}/{ACTIONS_PLAN.length}
          </span>
        </div>
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {ACTIONS_PLAN.map((a) => {
            const coche = coches.includes(a.id)
            return (
              <li key={a.id} className={cx('rounded-xl p-2.5 ring-1 ring-inset transition', coche ? 'bg-emerald-50 ring-emerald-200' : 'bg-white ring-slate-200')}>
                <CaseACocher
                  coche={coche}
                  onChange={(v) => setCoches((c) => (v ? [...c.filter((x) => x !== a.id), a.id] : c.filter((x) => x !== a.id)))}
                  libelle={<span className={cx(coche && 'text-emerald-900')}>{a.titre}</span>}
                  description={a.detail}
                />
              </li>
            )
          })}
        </ul>
      </Card>

      {/* Message WhatsApp */}
      <Card titre="Message pour le groupe de l’immeuble" sousTitre="Prêt à envoyer : copiez-le ou ouvrez WhatsApp." icone={<MessageCircle size={20} />}>
        <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3.5 font-sans text-[13px] leading-relaxed text-slate-800 ring-1 ring-inset ring-slate-200">{message}</pre>
        <div className="mt-3 flex flex-wrap gap-2">
          <BoutonCopier texte={message} libelle="Copier le message" />
          <BoutonWhatsApp texte={message} libelle="Envoyer sur WhatsApp" />
        </div>
      </Card>

      {/* Numéros utiles */}
      <Card titre="Numéros utiles" sousTitre="À afficher dans le hall, près des boîtes aux lettres." icone={<Phone size={20} />}>
        <a
          href={TEL_CANICULE_INFO}
          className="flex items-center gap-3 rounded-2xl bg-orange-50 p-4 ring-1 ring-inset ring-orange-200 transition hover:bg-orange-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-orange-600 text-white">
            <Phone size={20} aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-orange-900">Canicule Info Service</span>
            <span className="block font-display text-2xl font-bold tabular-nums text-slate-900">{NUMERO_CANICULE_INFO}</span>
            <span className="block text-xs font-semibold text-orange-800">appel gratuit · conseils pendant les fortes chaleurs</span>
          </span>
        </a>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <a href="tel:15" className="flex items-center gap-2.5 rounded-xl bg-red-50 p-3 ring-1 ring-inset ring-red-200 transition hover:bg-red-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
            <Siren size={20} className="shrink-0 text-red-700" aria-hidden />
            <span>
              <span className="block font-display text-xl font-bold text-red-700">15</span>
              <span className="block text-xs text-slate-600">Samu : malaise, coup de chaleur</span>
            </span>
          </a>
          <a href="tel:112" className="flex items-center gap-2.5 rounded-xl bg-red-50 p-3 ring-1 ring-inset ring-red-200 transition hover:bg-red-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
            <Siren size={20} className="shrink-0 text-red-700" aria-hidden />
            <span>
              <span className="block font-display text-xl font-bold text-red-700">112</span>
              <span className="block text-xs text-slate-600">Urgences, depuis tout téléphone</span>
            </span>
          </a>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Signes d’alerte : peau chaude et sèche, maux de tête, confusion, nausées. Mettez la personne au frais, faites-la boire si elle est consciente, et appelez le 15.
        </p>
      </Card>
    </div>
  )
}
