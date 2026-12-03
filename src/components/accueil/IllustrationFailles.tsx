/**
 * Petite illustration (SVG, sans téléchargement) de la carte « Voir où l'immeuble va céder » :
 * un immeuble chauffé par le haut, une colonne d'eau gelée, une fissure en pied de façade, un orage,
 * et des pastilles « ! » qui pulsent comme les points de faille du jumeau 3D.
 */
const ETAGES = ['#B63C2F', '#AD5260', '#D29F33', '#E8B84A', '#8FA8C4']

function Pastille({ x, y, delai }: { x: number; y: number; delai: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="9" fill="#CF4A3B" opacity="0.25" className="animate-pulsation" style={{ transformBox: 'fill-box', transformOrigin: 'center', animationDelay: `${delai}s` }} />
      <circle r="6.5" fill="#CF4A3B" stroke="#fff" strokeWidth="1.5" />
      <text y="2.6" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">
        !
      </text>
    </g>
  )
}

export default function IllustrationFailles() {
  return (
    <svg viewBox="0 0 280 132" className="h-auto w-full" role="img" aria-label="Immeuble avec ses points de faille : toit surchauffé, colonne d’eau gelée, fissure en pied de façade et orage">
      <defs>
        <linearGradient id="illu-ciel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#EEF3F8" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="280" height="132" rx="14" fill="url(#illu-ciel)" />
      {/* Soleil */}
      <circle cx="40" cy="30" r="11" fill="#C2717D" />
      <circle cx="40" cy="30" r="17" fill="#C2717D" opacity="0.18" />
      {/* Orage */}
      <g transform="translate(226 14)">
        <path d="M6 18a8 8 0 0 1 1-15.9A10 10 0 0 1 26 6a7 7 0 0 1 2 12z" fill="#A99E8F" />
        <path d="M16 18l-4 8h5l-3 8" fill="none" stroke="#8068A1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* Ondes de chaleur au-dessus du toit */}
      <g fill="none" stroke="#AD5260" strokeWidth="1.6" strokeLinecap="round" opacity="0.8">
        <path d="M108 18c3-3 0-6 3-9" />
        <path d="M128 18c3-3 0-6 3-9" />
        <path d="M148 18c3-3 0-6 3-9" />
        <path d="M168 18c3-3 0-6 3-9" />
      </g>
      {/* Sol */}
      <line x1="16" y1="118" x2="264" y2="118" stroke="#D3C6B2" strokeWidth="2" />
      {/* Immeuble : les étages du haut sont les plus chauds */}
      {ETAGES.map((c, i) => (
        <g key={c}>
          <rect x="92" y={28 + i * 18} width="96" height="18" fill={c} opacity={0.88} />
          {[0, 1, 2].map((k) => (
            <rect key={k} x={101 + k * 30} y={33 + i * 18} width="16" height="8" rx="1.5" fill="#ffffff" opacity="0.75" />
          ))}
        </g>
      ))}
      <rect x="92" y="28" width="96" height="90" fill="none" stroke="#2E2B28" strokeOpacity="0.25" />
      <rect x="88" y="23" width="104" height="6" rx="1.5" fill="#4A4540" />
      {/* Colonne d'eau gelée */}
      <rect x="194" y="30" width="6" height="88" rx="3" fill="#98BBDA" stroke="#5181B1" strokeWidth="1" />
      <path d="M194 52l3 6 3-6M194 80l3 6 3-6" fill="#DFEAF4" stroke="#5181B1" strokeWidth="0.8" />
      {/* Fissure en escalier */}
      <path d="M96 118l4-6 -3-4 5-6 -3-5 4-5" fill="none" stroke="#5B4218" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M60 121l8 3 7-2 9 3" fill="none" stroke="#6F4F1A" strokeWidth="1.5" strokeLinecap="round" />
      {/* Points de faille */}
      <Pastille x={182} y={16} delai={0} />
      <Pastille x={212} y={66} delai={0.4} />
      <Pastille x={84} y={96} delai={0.8} />
    </svg>
  )
}
