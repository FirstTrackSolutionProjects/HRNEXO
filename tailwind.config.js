/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: '#FAFAFA',
        card: '#FFFFFF',
        border: '#E4E4E7',
        primary: '#09090B',
        muted: '#71717A',
        // HRNEXO brand
        brand: {
          DEFAULT: '#0B4F9F',
          50: '#EAF1FB',
          100: '#D0E2F6',
          200: '#A3C5ED',
          300: '#6FA0E0',
          400: '#3B7BD3',
          500: '#0B4F9F',
          600: '#093F7F',
          700: '#072F5F',
          800: '#051F3F',
          900: '#030F1F',
        },
        accent: {
          DEFAULT: '#F97316',
          50: '#FFF5EB',
          100: '#FFE6CC',
          200: '#FFCFA3',
          300: '#FFB570',
          400: '#FB9A3D',
          500: '#F97316',
          600: '#DD5F0B',
          700: '#B84A08',
          800: '#8C3806',
          900: '#5F2603',
        },
        success: { DEFAULT: '#16A34A', 50: '#F0FDF4', 100: '#DCFCE7', 600: '#15803D', 700: '#166534' },
        warning: { DEFAULT: '#EAB308', 50: '#FEFCE8', 100: '#FEF9C3', 600: '#CA8A04', 700: '#A16207' },
        error: { DEFAULT: '#DC2626', 50: '#FEF2F2', 100: '#FEE2E2', 600: '#B91C1C', 700: '#991B1B' },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(0 0 0 / 0.04), 0 1px 3px 0 rgb(0 0 0 / 0.06)',
        pop: '0 10px 15px -3px rgb(0 0 0 / 0.10), 0 4px 6px -4px rgb(0 0 0 / 0.10)',
        drawer: '-12px 0 40px -12px rgb(0 0 0 / 0.18)',
      },
      spacing: { sidebar: '240px' },
      keyframes: {
        slideIn: { '0%': { transform: 'translateX(100%)' }, '100%': { transform: 'translateX(0)' } },
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        scaleIn: { '0%': { opacity: '0', transform: 'scale(0.96)' }, '100%': { opacity: '1', transform: 'scale(1)' } },
        pulseDot: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.35' } },
      },
      animation: {
        slideIn: 'slideIn 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        fadeIn: 'fadeIn 0.2s ease-out',
        scaleIn: 'scaleIn 0.18s ease-out',
        pulseDot: 'pulseDot 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
