/**
 * Commandes sous la 3D : éclatement, vue assemblée / éclatée, isométrique et couche isolée (vue Points faibles),
 * valeurs de tous les logements, rotation automatique, capture pour le Kit AG et lien vers le plan de travaux.
 */
import { ArrowRight, Box, Camera, Layers, X } from 'lucide-react'
import { lien } from '../../router'
import { Bouton, cx, Curseur, Interrupteur, LienBouton } from '../../ui'
import type { Vue } from './calculs'

export default function BarreCommandes({
  vue,
  eclatement,
  onEclatement,
  isometrique,
  onIsometrique,
  nomCoucheIsolee,
  onToutAfficher,
  afficherValeurs,
  onAfficherValeurs,
  rotationAuto,
  onRotationAuto,
  onCapture,
}: {
  vue: Vue
  /** 0 (assemblé) à 1 (éclaté). */
  eclatement: number
  onEclatement: (v: number) => void
  isometrique: boolean
  onIsometrique: (v: boolean) => void
  nomCoucheIsolee: string | null
  onToutAfficher: () => void
  afficherValeurs: boolean
  onAfficherValeurs: (v: boolean) => void
  rotationAuto: boolean
  onRotationAuto: (v: boolean) => void
  onCapture: () => void
}) {
  const technique = vue === 'points-faibles'
  const arrivee = vue === 'immeuble'
  const eclatee = eclatement > 0.5

  const actionsMobiles = (
    <div className="flex w-full gap-2 sm:hidden">
      <Bouton variante={technique ? 'sombre' : 'secondaire'} taille="sm" className={cx('flex-1', technique && 'bg-white/10 ring-1 ring-white/15')} icone={<Camera size={15} />} onClick={onCapture}>
        Ajouter au Kit AG
      </Bouton>
      <LienBouton href={lien('plan')} taille="sm" className="flex-1" iconeDroite={<ArrowRight size={15} />}>
        Plan de travaux
      </LienBouton>
    </div>
  )

  if (arrivee) {
    return <div className="sm:hidden">{actionsMobiles}</div>
  }

  return (
    <div
      className={cx(
        'rounded-2xl p-3 shadow-carte ring-1 transition-colors duration-500 sm:p-4',
        technique ? 'bg-gradient-to-br from-plan-fond to-plan-fond2 text-white ring-white/10' : 'bg-white ring-slate-200/80',
      )}
    >
      {technique && (
        <div className="mb-3 flex flex-wrap items-end gap-x-3 gap-y-2 border-b border-white/10 pb-3">
          <div className="w-full sm:w-60">
            <Curseur
              libelle="Éclatement"
              min={0}
              max={100}
              pas={5}
              valeur={Math.round(eclatement * 100)}
              onChange={(v) => onEclatement(v / 100)}
              format={(v) => `${v} %`}
              sombre
            />
          </div>
          <Bouton
            variante="sombre"
            taille="sm"
            className="bg-white/10 ring-1 ring-white/15 hover:bg-white/20"
            icone={<Layers size={15} />}
            onClick={() => onEclatement(eclatee ? 0 : 1)}
            aria-pressed={eclatee}
          >
            {eclatee ? 'Vue assemblée' : 'Vue éclatée'}
          </Bouton>
          <Bouton
            variante="sombre"
            taille="sm"
            className={cx('ring-1 ring-white/15', isometrique ? 'bg-plan-menthe text-[#0E1B2D] hover:bg-plan-menthe/90' : 'bg-white/10 hover:bg-white/20')}
            icone={<Box size={15} />}
            onClick={() => onIsometrique(!isometrique)}
            aria-pressed={isometrique}
          >
            Isométrique
          </Bouton>
          {nomCoucheIsolee && (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff1f5a]/15 py-1 pl-3 pr-1 text-sm text-white ring-1 ring-inset ring-[#ff3d7f]/40">
              Couche isolée : <strong className="font-semibold">{nomCoucheIsolee}</strong>
              <button
                type="button"
                onClick={onToutAfficher}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold text-plan-menthe hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-plan-menthe"
              >
                <X size={13} aria-hidden /> Tout afficher
              </button>
            </span>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Interrupteur actif={afficherValeurs} onChange={onAfficherValeurs} libelle="Valeurs de tous les logements" sombre={technique} />
        <Interrupteur actif={rotationAuto} onChange={onRotationAuto} libelle="Rotation automatique" sombre={technique} />
        {actionsMobiles}
      </div>
    </div>
  )
}
