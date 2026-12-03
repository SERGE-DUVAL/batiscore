/**
 * Bloc « Le vote en AG » de l'écran Répartition : jauge des voix pour, interrupteur
 * « avec / sans argumentaire » et liste des copropriétaires qui hésitent encore.
 */
import { ArrowRight, MessageSquareWarning, Sparkles, Vote } from 'lucide-react'
import { nombre } from '../../format'
import { naviguer } from '../../router'
import { useBatiScore } from '../../store'
import { Avatar, Badge, cx, DEFINITIONS, InfoBulle, Interrupteur } from '../../ui'
import { type CalculRepartition, LIBELLE_AVIS } from './calculs'
import { JaugeVote } from './JaugeVote'

export function CarteVote({ c }: { c: CalculRepartition }) {
  const setAvec = useBatiScore((s) => s.setAvecArgumentaire)
  const setLotArgumentaire = useBatiScore((s) => s.setLotArgumentaire)
  const courant = c.modes[c.mode]
  const sans = courant.voteSans
  const avec = courant.voteAvec
  const aConvaincre = c.lignes.filter((l) => l.avis !== 'pour').sort((x, y) => y.lot.tantiemes - x.lot.tantiemes)
  const visibles = aConvaincre.slice(0, 6)
  const gainVoix = avec.pour - sans.pour

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-carte">
      <div className="grid gap-0 lg:grid-cols-[1fr_340px]">
        <div className="p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-900 text-white">
              <Vote size={18} />
            </span>
            <h3 className="font-display text-lg font-bold text-slate-900">Simulation du vote</h3>
            <InfoBulle texte={DEFINITIONS.ag} />
          </div>
          <JaugeVote vote={c.vote} totalTantiemes={c.totalTantiemes} />
        </div>

        <div className="border-t border-slate-200 bg-slate-50/80 p-4 sm:p-6 lg:border-l lg:border-t-0">
          <div className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200">
            <Interrupteur
              actif={c.avecArgumentaire}
              onChange={setAvec}
              libelle="Avec l’argumentaire BatiScore"
              description="Chacun reçoit ses chiffres : °C, valeur, loyer protégé, coût de l’inaction."
            />
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            <div className={cx('flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5', !c.avecArgumentaire && 'bg-red-50 ring-1 ring-red-200')}>
              <dt className="text-slate-600">Sans argumentaire</dt>
              <dd className="font-display font-bold tabular-nums text-red-700">{nombre(sans.pour)} / 1000</dd>
            </div>
            <div className={cx('flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5', c.avecArgumentaire && 'bg-teal-50 ring-1 ring-teal-200')}>
              <dt className="text-slate-600">Avec BatiScore</dt>
              <dd className="font-display font-bold tabular-nums text-teal-800">{nombre(avec.pour)} / 1000</dd>
            </div>
          </dl>
          {gainVoix > 0 && (
            <p className="mt-3 flex items-start gap-2 text-sm text-slate-700">
              <Sparkles size={16} className="mt-0.5 shrink-0 text-orange-500" />
              <span>
                L’argumentaire fait gagner <strong className="text-slate-900">{nombre(gainVoix)} tantièmes</strong>
                {avec.adopte && !sans.adopte ? ' : le projet passe la majorité.' : '.'}
              </span>
            </p>
          )}
        </div>
      </div>

      {aConvaincre.length > 0 && (
        <div className="border-t border-slate-200 px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <MessageSquareWarning size={16} className="text-amber-600" />
              {aConvaincre.length} lot{aConvaincre.length > 1 ? 's' : ''} à convaincre encore
            </p>
            <button
              type="button"
              onClick={() => naviguer('convaincre')}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-teal-700 hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              Préparer leurs messages <ArrowRight size={15} />
            </button>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {visibles.map((l) => (
              <li key={l.lot.id}>
                <button
                  type="button"
                  onClick={() => {
                    setLotArgumentaire(l.lot.id)
                    naviguer('convaincre')
                  }}
                  title={`Voir l’argumentaire de ${l.lot.nom}`}
                  className="inline-flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-left text-sm ring-1 ring-slate-200 transition hover:ring-teal-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <Avatar nom={l.lot.nom} taille={28} className="ring-0" />
                  <span className="min-w-0">
                    <span className="block font-semibold leading-tight text-slate-800">{l.lot.nom}</span>
                    <span className="block text-[11px] leading-tight text-slate-500">
                      {l.lot.numero} · {l.lot.tantiemes} tantièmes
                    </span>
                  </span>
                  <Badge ton={l.avis === 'hesite' ? 'ambre' : 'rouge'}>{LIBELLE_AVIS[l.avis]}</Badge>
                </button>
              </li>
            ))}
            {aConvaincre.length > visibles.length && (
              <li className="self-center text-sm text-slate-500">et {aConvaincre.length - visibles.length} autre{aConvaincre.length - visibles.length > 1 ? 's' : ''}</li>
            )}
          </ul>
        </div>
      )}
    </section>
  )
}
