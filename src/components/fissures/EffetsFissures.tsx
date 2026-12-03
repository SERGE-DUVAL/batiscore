/**
 * Ce que les mesures changent dans CasaScore (cahier § 8 bis, point 7) : le risque « fissures » (sécheresse)
 * est affiné, une zone apparaît dans le jumeau 3D à l'emplacement de la fissure, et le Kit AG reçoit une
 * annexe « Suivi des fissures ». Tout est automatique : on le montre, avec des liens.
 */
import { ArrowRight, Box, FileText, Gauge } from 'lucide-react'
import type { ReactNode } from 'react'
import { niveauRisque, risques } from '../../engine'
import { useImmeuble } from '../../hooks'
import { lien, naviguer } from '../../router'
import { useBatiScore } from '../../store'
import { BarreProgression, Bouton, couleurRisque, cx, InfoBulle, DEFINITIONS, LienBouton } from '../../ui'

function Effet({ icone, titre, children, action, ton }: { icone: ReactNode; titre: ReactNode; children: ReactNode; action: ReactNode; ton: string }) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-carte">
      <div className="flex items-start gap-3">
        <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', ton)} aria-hidden>
          {icone}
        </span>
        <div className="min-w-0">
          <p className="font-display text-[15px] font-semibold leading-snug text-slate-900">{titre}</p>
          <div className="mt-1 text-sm text-slate-600">{children}</div>
        </div>
      </div>
      <div className="mt-auto pt-3">{action}</div>
    </div>
  )
}

export default function EffetsFissures({ nbMesures }: { nbMesures: number }) {
  const { b, confiance } = useImmeuble()
  const affinage = useBatiScore((s) => s.affinage)
  const setScenario = useBatiScore((s) => s.setScenario)
  const setApresTravaux = useBatiScore((s) => s.setApresTravaux)
  const r = risques(b, 2025, undefined, affinage).secheresse
  const sansMesures = risques(b, 2025, undefined, { ...affinage, fissureMaxMm: undefined, fissureEvolutive: undefined }).secheresse
  const apport = Math.round(r - sansMesures)
  const actif = nbMesures > 0

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Effet
        icone={<Gauge size={20} />}
        ton="bg-amber-100 text-amber-800"
        titre={
          <>
            Risque « fissures » affiné <InfoBulle texte={DEFINITIONS.rga} />
          </>
        }
        action={
          <div>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="font-semibold text-slate-700">Sécheresse · 2025</span>
              <span className="font-display text-lg font-bold tabular-nums" style={{ color: couleurRisque(r) }}>
                {Math.round(r)}
                <span className="text-xs font-semibold text-slate-500">/100</span>
              </span>
            </div>
            <BarreProgression valeur={r} couleur={couleurRisque(r)} ariaLabel={`Risque fissures en 2025 : ${Math.round(r)} sur 100`} />
            <p className="mt-1.5 text-xs text-slate-500">
              Indice de confiance du diagnostic : <strong className="text-slate-700">{confiance} %</strong>
            </p>
          </div>
        }
      >
        {actif ? (
          <>
            Risque {niveauRisque(r)}.{' '}
            {apport > 0 ? (
              <>
                Vos mesures ajoutent <strong className="text-slate-800">+{apport} points</strong> : la fissure relevée{affinage.fissureEvolutive ? ' et son évolution' : ''} comptent dans le score.
              </>
            ) : (
              <>La fissure relevée est fine : elle confirme le diagnostic sans l’aggraver.</>
            )}
          </>
        ) : (
          <>Dès la première mesure, la largeur relevée est prise en compte dans le score « Sécheresse » du diagnostic.</>
        )}
      </Effet>

      <Effet
        icone={<Box size={20} />}
        ton="bg-teal-100 text-teal-800"
        titre="Une zone dans le jumeau 3D"
        action={
          <Bouton
            variante={actif ? 'primaire' : 'secondaire'}
            taille="sm"
            className="w-full"
            iconeDroite={<ArrowRight size={15} />}
            onClick={() => {
              setScenario('secheresse')
              setApresTravaux(false)
              naviguer('jumeau')
            }}
          >
            Voir en 3D (sécheresse)
          </Bouton>
        }
      >
        {actif
          ? `${nbMesures > 1 ? 'Chaque fissure mesurée apparaît' : 'La fissure mesurée apparaît'} à son emplacement dans la 3D, en scénario « Sécheresse », avec sa fiche.`
          : 'Chaque fissure mesurée apparaîtra à son emplacement dans la 3D, en scénario « Sécheresse ».'}
      </Effet>

      <Effet
        icone={<FileText size={20} />}
        ton="bg-sky-100 text-sky-800"
        titre="Une annexe dans le Kit AG"
        action={
          <LienBouton href={lien('kit-ag')} variante="secondaire" taille="sm" className="w-full" iconeDroite={<ArrowRight size={15} />}>
            Voir le Kit AG
          </LienBouton>
        }
      >
        {actif ? (
          <>
            L’annexe <strong className="text-slate-800">« Suivi des fissures »</strong> (dates, photos, largeurs, alertes) est ajoutée au dossier de l’assemblée générale.
          </>
        ) : (
          <>Vos mesures formeront l’annexe « Suivi des fissures » du dossier de l’assemblée générale.</>
        )}
      </Effet>
    </div>
  )
}
