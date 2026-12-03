/**
 * Styles propres à la page « Jumeau interactif » : fondu enchaîné balayé entre les deux vues 3D, ligne de scan,
 * onde au clic, invitation qui pulse et curseur de la barre des années (pouce « volume »).
 * Tout est préfixé « jm- » pour ne rien toucher ailleurs ; prefers-reduced-motion est géré par index.css.
 */

const CSS = `
/* --- Fondu enchaîné balayé (≈ 0,9 s) : la nouvelle vue apparaît derrière une lisière douce --- */
@keyframes jm-revele-haut {
  from { -webkit-mask-position: 0 100%; mask-position: 0 100%; opacity: .35; }
  to   { -webkit-mask-position: 0 0;    mask-position: 0 0;    opacity: 1; }
}
@keyframes jm-revele-bas {
  from { -webkit-mask-position: 0 0;    mask-position: 0 0;    opacity: .35; }
  to   { -webkit-mask-position: 0 100%; mask-position: 0 100%; opacity: 1; }
}
.jm-revele-haut, .jm-revele-bas {
  -webkit-mask-size: 100% 250%; mask-size: 100% 250%;
  -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat;
  animation-duration: .9s; animation-timing-function: cubic-bezier(.62,0,.32,1); animation-fill-mode: both;
}
.jm-revele-haut {
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 40%, transparent 60%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 0%, #000 40%, transparent 60%, transparent 100%);
  animation-name: jm-revele-haut;
}
.jm-revele-bas {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, transparent 40%, #000 60%, #000 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, transparent 40%, #000 60%, #000 100%);
  animation-name: jm-revele-bas;
}

/* --- Ligne de scan qui suit la lisière --- */
@keyframes jm-scan-haut { from { top: -25%; opacity: 0; } 12% { opacity: 1; } 88% { opacity: 1; } to { top: 125%; opacity: 0; } }
@keyframes jm-scan-bas  { from { top: 125%; opacity: 0; } 12% { opacity: 1; } 88% { opacity: 1; } to { top: -25%; opacity: 0; } }
.jm-scan { position: absolute; left: 0; right: 0; height: 0; pointer-events: none; }
.jm-scan::before { content: ''; position: absolute; left: 0; right: 0; top: -1px; height: 2px; }
.jm-scan::after { content: ''; position: absolute; left: 0; right: 0; top: -60px; height: 120px; }
.jm-scan-haut { animation: jm-scan-haut .9s cubic-bezier(.62,0,.32,1) both; }
.jm-scan-bas { animation: jm-scan-bas .9s cubic-bezier(.62,0,.32,1) both; }
.jm-scan-haut::before { background: linear-gradient(90deg, transparent, #5fd3b5 18%, #e9fff8 50%, #5fd3b5 82%, transparent); box-shadow: 0 0 18px 4px rgba(95,211,181,.7); }
.jm-scan-haut::after { background: linear-gradient(to bottom, transparent, rgba(95,211,181,.18) 50%, transparent); }
.jm-scan-bas::before { background: linear-gradient(90deg, transparent, #fde68a 18%, #fffbeb 50%, #fde68a 82%, transparent); box-shadow: 0 0 18px 4px rgba(253,230,138,.75); }
.jm-scan-bas::after { background: linear-gradient(to bottom, transparent, rgba(255,251,235,.22) 50%, transparent); }

/* --- Changement de rendu dans la même vue réaliste : voile lumineux qui passe --- */
@keyframes jm-voile { from { transform: translateX(-120%); opacity: 0; } 20% { opacity: 1; } 80% { opacity: 1; } to { transform: translateX(120%); opacity: 0; } }
.jm-voile { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,.38) 50%, transparent 70%); animation: jm-voile .8s ease-out both; }

/* --- Onde au clic sur l'immeuble --- */
@keyframes jm-onde { from { transform: translate(-50%,-50%) scale(.15); opacity: .95; } to { transform: translate(-50%,-50%) scale(3.4); opacity: 0; } }
.jm-onde { position: absolute; width: 84px; height: 84px; border-radius: 9999px; border: 2px solid #5fd3b5; box-shadow: 0 0 26px rgba(95,211,181,.75), inset 0 0 18px rgba(95,211,181,.45); pointer-events: none; animation: jm-onde .95s cubic-bezier(.2,.7,.3,1) forwards; }
.jm-onde-2 { animation-delay: .16s; border-color: #ff3d7f; box-shadow: 0 0 26px rgba(255,61,127,.6); }

/* --- Invitation de l'arrivée --- */
@keyframes jm-appel {
  0%   { box-shadow: 0 0 0 0 rgba(255,61,127,.55), 0 12px 32px rgba(46, 43, 40,.28); }
  70%  { box-shadow: 0 0 0 18px rgba(255,61,127,0), 0 12px 32px rgba(46, 43, 40,.28); }
  100% { box-shadow: 0 0 0 0 rgba(255,61,127,0), 0 12px 32px rgba(46, 43, 40,.28); }
}
.jm-appel { animation: jm-appel 1.9s ease-out infinite; }
@keyframes jm-cible { from { transform: translate(-50%,-50%) scale(.55); opacity: .9; } to { transform: translate(-50%,-50%) scale(2.1); opacity: 0; } }
.jm-cible { position: absolute; left: 50%; top: 50%; width: 76px; height: 76px; border-radius: 9999px; border: 2px solid rgba(255,255,255,.95); box-shadow: 0 0 22px rgba(255,255,255,.55); animation: jm-cible 2.2s ease-out infinite; }
.jm-cible-2 { animation-delay: 1.1s; }
@keyframes jm-flotte { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
.jm-flotte { animation: jm-flotte 2.4s ease-in-out infinite; }

/* --- Barre des années : pouce « volume » --- */
.jm-barre { -webkit-appearance: none; appearance: none; background: transparent; margin: 0; cursor: pointer; touch-action: pan-y; }
.jm-barre:focus { outline: none; }
.jm-barre::-webkit-slider-runnable-track { background: transparent; height: 100%; }
.jm-barre::-moz-range-track { background: transparent; }
.jm-barre::-webkit-slider-thumb {
  -webkit-appearance: none; appearance: none;
  width: 24px; height: 24px; margin-top: calc((var(--jm-h, 28px) - 24px) / 2);
  border-radius: 9999px; background: #fff; border: 5px solid var(--jm-pouce, #2F5079);
  box-shadow: 0 0 0 5px var(--jm-halo, rgba(47, 80, 121,.25)), 0 2px 8px rgba(46, 43, 40,.35);
  transition: transform .12s ease, box-shadow .12s ease;
}
.jm-barre::-moz-range-thumb {
  width: 14px; height: 14px; border-radius: 9999px; background: #fff; border: 5px solid var(--jm-pouce, #2F5079);
  box-shadow: 0 0 0 5px var(--jm-halo, rgba(47, 80, 121,.25)), 0 2px 8px rgba(46, 43, 40,.35);
}
.jm-barre:hover::-webkit-slider-thumb { transform: scale(1.08); }
.jm-barre:active::-webkit-slider-thumb { transform: scale(1.16); }
.jm-barre:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 3px #fff, 0 0 0 6px #46678E, 0 2px 8px rgba(46, 43, 40,.35); }
.jm-barre:focus-visible::-moz-range-thumb { box-shadow: 0 0 0 3px #fff, 0 0 0 6px #46678E; }

/* --- Barres d'intensité (zones, usure) : elles suivent la barre des années --- */
.jm-jauge { transition: width .25s ease-out, background-color .25s ease-out; }
`

export function StylesJumeau() {
  return <style>{CSS}</style>
}
