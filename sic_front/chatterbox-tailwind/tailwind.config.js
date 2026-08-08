/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './public/index.html'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0B0D12',
          900: '#12151C',
          800: '#1A1E27',
          700: '#242938',
          600: '#323A4D',
        },
        teal: {
          300: '#79E8DC',
          400: '#4FDFD1',
          500: '#2FD4C4',
          600: '#1FB3A5',
        },
        amber: {
          400: '#F7BB5D',
          500: '#F5A937',
          600: '#DB8F1F',
        },
        rose: {
          400: '#F1596B',
          500: '#E2415A',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(47,212,196,0.12), 0 12px 40px -12px rgba(47,212,196,0.25)',
        card: '0 1px 0 rgba(255,255,255,0.03) inset, 0 10px 30px -14px rgba(0,0,0,0.6)',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: 0 }, '100%': { opacity: 1 } },
        slideUp: {
          '0%': { opacity: 0, transform: 'translateY(14px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
        popIn: {
          '0%': { opacity: 0, transform: 'scale(0.96) translateY(4px)' },
          '100%': { opacity: 1, transform: 'scale(1) translateY(0)' },
        },
        pulseRing: {
          '0%': { transform: 'scale(0.85)', opacity: 0.6 },
          '100%': { transform: 'scale(1.7)', opacity: 0 },
        },
      },
      animation: {
        fadeIn: 'fadeIn 0.4s ease-out both',
        slideUp: 'slideUp 0.5s cubic-bezier(0.16,1,0.3,1) both',
        popIn: 'popIn 0.2s cubic-bezier(0.16,1,0.3,1) both',
        pulseRing: 'pulseRing 1.8s cubic-bezier(0.4,0,0.6,1) infinite',
      },
    },
  },
  plugins: [],
};
