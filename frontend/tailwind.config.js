/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'] },
      colors: {
        ink: { DEFAULT: '#17202A', soft: '#4A5662', mute: '#7A8691' },
        paper: '#F2F5F7',
        brand: { 50: '#E8F5F6', 100: '#C9E7EA', 200: '#98D0D6', 500: '#0E7C86', 600: '#0B6870', 700: '#0A545B', 900: '#0F2A33' },
        pulse: { 100: '#FCEBCB', 500: '#E9A23B', 700: '#9A6410' },
        ok: { 100: '#D9F0E5', 600: '#23805A' },
        danger: { 100: '#F9DDE1', 600: '#C23B4E' },
      },
      boxShadow: { card: '0 1px 2px rgba(23,32,42,.06), 0 4px 14px -6px rgba(23,32,42,.10)' },
    },
  },
  plugins: [],
}
