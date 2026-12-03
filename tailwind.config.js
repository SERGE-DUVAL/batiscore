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
        // Échelle BatiScore A–E (cahier des charges § 5.1)
        score: {
          a: '#038141',
          b: '#85BB2F',
          c: '#FECB02',
          d: '#EE8100',
          e: '#E63E11',
        },
        // Couleurs du « plan technique » (vue éclatée, § 6.6)
        plan: {
          fond: '#1f4a52',
          fond2: '#2b5c61',
          menthe: '#5fd3b5',
          rose: '#ff6fb5',
          coeur: '#ff4fa3',
          halo: '#3fbfa3',
        },
        glacier: {
          50: '#f0f8ff',
          100: '#dbeffe',
          200: '#bfe2fd',
          300: '#93cffb',
          400: '#60b3f7',
          500: '#3b94f2',
          600: '#2576e6',
          700: '#1d60d3',
        },
      },
      boxShadow: {
        carte: '0 1px 2px rgba(15, 23, 42, 0.06), 0 4px 16px rgba(15, 23, 42, 0.06)',
        flottant: '0 10px 30px rgba(15, 23, 42, 0.18)',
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
        apparition: 'apparition 0.35s ease-out both',
        onde: 'onde 1.8s ease-out infinite',
      },
    },
  },
  plugins: [],
}
