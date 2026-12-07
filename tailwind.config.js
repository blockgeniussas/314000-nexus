/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        night: {
          950: '#06060d',
          900: '#0a0a14',
          800: '#12121f',
          700: '#1a1a2e',
          600: '#23233d',
        },
        gold: {
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
        },
        neon: {
          400: '#c084fc',
          500: '#a855f7',
          600: '#9333ea',
        },
      },
      boxShadow: {
        neon: '0 0 18px rgba(168,85,247,0.45)',
        'neon-lg': '0 0 32px rgba(168,85,247,0.6)',
        gold: '0 0 18px rgba(245,158,11,0.4)',
        'gold-lg': '0 0 32px rgba(245,158,11,0.55)',
      },
      keyframes: {
        floaty: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        floaty: 'floaty 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
