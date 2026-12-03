/** Nuanciers CasaScore (voir la palette plus bas). */
const slate = {
  50: '#FBF6EE',
  100: '#F5EDE1',
  200: '#E8DDCC',
  300: '#D3C6B2',
  400: '#A99E8F',
  500: '#746C62',
  600: '#5C564F',
  700: '#4A4540',
  800: '#3D3A36',
  900: '#2E2B28',
  950: '#1E1C1A',
}
const teal = {
  50: '#EEF3F8',
  100: '#DCE5EF',
  200: '#BACBDD',
  300: '#8FA8C4',
  400: '#6585A9',
  500: '#46678E',
  600: '#2F5079',
  700: '#1F3A5F',
  800: '#1A314F',
  900: '#152841',
  950: '#0E1B2D',
}
const emerald = {
  50: '#F2F7F3',
  100: '#E2EDE5',
  200: '#C6DCCD',
  300: '#A4C5AF',
  400: '#7FA88E',
  500: '#5F8C70',
  600: '#4A7259',
  700: '#3B5C48',
  800: '#304B3B',
  900: '#283E31',
  950: '#16231C',
}
const orange = {
  50: '#FBF2F3',
  100: '#F5E2E4',
  200: '#EAC4C9',
  300: '#D99CA4',
  400: '#C2717D',
  500: '#AD5260',
  600: '#9B3D4A',
  700: '#82323E',
  800: '#6B2A34',
  900: '#58242C',
  950: '#321116',
}
const amber = {
  50: '#FCF7EC',
  100: '#F7ECD4',
  200: '#EFDCB0',
  300: '#E7C782',
  400: '#E8B84A',
  500: '#D29F33',
  600: '#B07F22',
  700: '#8B631C',
  800: '#6F4F1A',
  900: '#5B4218',
  950: '#33240B',
}
const red = {
  50: '#FCF3F1',
  100: '#F8E3DF',
  200: '#F1C5BE',
  300: '#E59C90',
  400: '#DA7464',
  500: '#CF4A3B',
  600: '#B63C2F',
  700: '#963126',
  800: '#7B2A21',
  900: '#65251D',
  950: '#37110C',
}
const glacier = {
  50: '#F0F5FA',
  100: '#DFEAF4',
  200: '#C2D7EA',
  300: '#98BBDA',
  400: '#6F9BC6',
  500: '#5181B1',
  600: '#3F6B99',
  700: '#33577E',
}
const violet = {
  50: '#F6F3F8',
  100: '#ECE6F1',
  200: '#D8CCE4',
  300: '#BCA9D0',
  400: '#9C85B9',
  500: '#8068A1',
  600: '#6A548B',
  700: '#574573',
  800: '#47395E',
  900: '#3B3150',
  950: '#221B30',
}
const lime = {
  50: '#F5F9EE',
  100: '#E8F1D9',
  200: '#D3E5B6',
  300: '#B6D28A',
  400: '#A0C26C',
  500: '#8DB255',
  600: '#6F9440',
  700: '#557233',
  800: '#445B2B',
  900: '#394C26',
  950: '#1E2A12',
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Space Grotesk Variable"', '"Space Grotesk"', '"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      colors: {
        // ── Palette CasaScore ─────────────────────────────────────────────────────────────
        // Bleu nuit = sécurité, confiance · Bordeaux = chaleur, action · Sable = confort, douceur
        // Crème = fond, chez-soi · Vert sauge = apaisement, nature · Brun graphite = texte.
        nuit: { DEFAULT: '#1F3A5F', clair: '#2F5079', fonce: '#152841' },
        bordeaux: { DEFAULT: '#9B3D4A', clair: '#B8606C', fonce: '#82323E' },
        sable: { DEFAULT: '#E9D8BE', clair: '#F3E9D8', fonce: '#D9C3A0' },
        creme: '#FBF6EE',
        sauge: { DEFAULT: '#7FA88E', clair: '#C6DCCD', fonce: '#4A7259' },
        graphite: '#3D3A36',
        // Les nuanciers Tailwind utilisés par les écrans sont redéfinis sur cette palette :
        // toutes les classes existantes (slate-*, teal-*, orange-*…) prennent ainsi les couleurs CasaScore.
        // Neutres chauds : crème → sable → brun graphite (slate-800 = texte, slate-50 = fond).
        slate,
        // Couleur de marque : bleu nuit (teal-700 = #1F3A5F).
        teal,
        // Positif, nature : vert sauge (emerald-400 = #7FA88E ; 600+ pour le texte, contraste AA).
        emerald,
        // Chaleur, action : bordeaux (orange-600 = #9B3D4A).
        orange,
        // Vigilance : ocre tiré du « C » de l'échelle (amber-400 = #E8B84A) et du sable.
        amber,
        // Danger : rouge brique tiré du « E » de l'échelle (red-500 = #CF4A3B).
        red,
        // Froid : bleu acier, cousin clair du bleu nuit.
        glacier,
        // Données simulées, orage : mauve doux.
        violet,
        indigo: violet,
        purple: violet,
        rose: orange,
        green: emerald,
        lime,
        yellow: amber,
        sky: glacier,
        blue: glacier,
        cyan: glacier,
        gray: slate,
        zinc: slate,
        stone: slate,
        neutral: slate,
        // Échelle CasaScore A–E (palette validée, cahier § 5.1)
        score: {
          a: '#3F8E5F',
          b: '#8DB255',
          c: '#E8B84A',
          d: '#E08A3D',
          e: '#CF4A3B',
        },
        // Couleurs du « plan technique » (vue éclatée, § 6.6) : fond bleu nuit, traits menthe, zones rose fluo.
        plan: {
          fond: '#1F3A5F',
          fond2: '#2A4D75',
          menthe: '#5fd3b5',
          rose: '#ff3d7f',
          coeur: '#ff1f5a',
          halo: '#3fbfa3',
        },
      },
      boxShadow: {
        carte: '0 1px 2px rgba(61, 58, 54, 0.06), 0 4px 16px rgba(61, 58, 54, 0.07)',
        flottant: '0 10px 30px rgba(46, 43, 40, 0.18)',
      },
      keyframes: {
        pulsation: {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.18)', opacity: '0.75' },
        },
        apparition: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        onde: {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '100%': { transform: 'scale(2.2)', opacity: '0' },
        },
      },
      animation: {
        pulsation: 'pulsation 1.6s ease-in-out infinite',
        apparition: 'apparition 0.35s ease-out backwards',
        onde: 'onde 1.8s ease-out infinite',
      },
    },
  },
  plugins: [],
}
