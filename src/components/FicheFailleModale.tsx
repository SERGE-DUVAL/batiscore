/**
 * Fiche d'un point de faille (vue réaliste) ou d'une zone de turbulence (vue éclatée) :
 * le problème, la donnée et sa source, le coût si ça arrive, la solution et son prix (cahier § 6.2 et § 6.6).
 */
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react'
import { lien } from '../router'
import type { FicheFaille } from '../three/contrat'
import { BadgeProvenance, BarreComparative, LienBouton, Modale } from '../ui'

export default function FicheFailleModale({ fiche, onFermer, sombre = false }: { fiche: FicheFaille | null; onFermer: () => void; sombre?: boolean }) {
  if (!fiche) return null
  const ratio = fiche.coutSiArrive && fiche.prixSolution ? fiche.coutSiArrive / fiche.prixSolution : null
  return (
    <Modale
      ouverte={!!fiche}
      onFermer={onFermer}
      sombre={sombre}
      titre={
        <span className="flex items-start gap-2">
          {fiche.corrige ? <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-500" size={20} /> : <AlertTriangle className="mt-0.5 shrink-0 text-red-500" size={20} />}
          {fiche.titre}
        </span>
      }
    >
      <p className={sombre ? 'text-sm leading-relaxed text-white/85' : 'text-sm leading-relaxed text-slate-700'}>{fiche.explication}</p>
      {fiche.donnee && (
        <div className={`mt-3 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-sm ${sombre ? 'bg-white/10 text-white' : 'bg-slate-50 text-slate-800'}`}>
          <span className="font-semibold">{fiche.donnee}</span>
          <BadgeProvenance p={fiche.provenance} />
        </div>
      )}
      <div className={`mt-4 rounded-2xl p-3.5 ${sombre ? 'bg-white' : 'bg-slate-50 ring-1 ring-inset ring-slate-200'}`}>
        {fiche.coutSiArrive !== null ? (
          <>
            {fiche.libelleCout && <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{fiche.libelleCout}</p>}
            <BarreComparative siCaArrive={fiche.coutSiArrive} solution={fiche.prixSolution} ratio={ratio && ratio > 1 ? ratio : null} libelleSolution={`La solution : ${fiche.solution}`} />
          </>
        ) : (
          <p className="text-sm text-slate-700">
            <span className="font-semibold text-teal-700">La solution : {fiche.solution}</span>
            {fiche.prixSolution !== null && <> — {fiche.prixSolution.toLocaleString('fr-FR')} € (estimation)</>}
          </p>
        )}
      </div>
      {fiche.corrige && (
        <p className={`mt-3 flex items-center gap-2 text-sm font-semibold ${sombre ? 'text-emerald-300' : 'text-emerald-700'}`}>
          <ShieldCheck size={16} /> Corrigé par le plan de travaux.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <LienBouton href={lien('plan')} taille="sm" onClick={onFermer}>
          Voir le plan de travaux
        </LienBouton>
        {fiche.scenario === 'secheresse' && (
          <LienBouton href={lien('fissures')} variante="secondaire" taille="sm" onClick={onFermer}>
            Scanner une fissure
          </LienBouton>
        )}
      </div>
    </Modale>
  )
}
