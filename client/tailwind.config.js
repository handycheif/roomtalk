/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef6ff',
          100: '#d9ecff',
          200: '#bcdfff',
          300: '#8ecbff',
          400: '#59adff',
          500: '#2b8aff',
          600: '#1368f5',
          700: '#0c52e1',
          800: '#1143b6',
          900: '#143b8f',
        },
      },
      keyframes: {
        floatUp: {
          '0%': { transform: 'translateY(0) scale(0.8)', opacity: '0' },
          '12%': { opacity: '1', transform: 'translateY(-18px) scale(1.15)' },
          '85%': { opacity: '0.95' },
          '100%': { transform: 'translateY(-240px) scale(1.3)', opacity: '0' },
        },
        giftPop: {
          '0%': { transform: 'scale(0.6) translateY(30px)', opacity: '0' },
          '15%': { transform: 'scale(1.06) translateY(0)', opacity: '1' },
          '80%': { transform: 'scale(1) translateY(0)', opacity: '1' },
          '100%': { transform: 'scale(0.92) translateY(-16px)', opacity: '0' },
        },
        pulseRing: {
          '0%': { boxShadow: '0 0 0 0 rgba(34, 197, 94, 0.7)' },
          '70%': { boxShadow: '0 0 0 8px rgba(34, 197, 94, 0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(34, 197, 94, 0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        floatUp: 'floatUp 2.6s ease-out forwards',
        giftPop: 'giftPop 4.2s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        pulseRing: 'pulseRing 1.5s infinite',
        shimmer: 'shimmer 2.5s linear infinite',
      },
    },
  },
  plugins: [],
};
