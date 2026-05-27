/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        arena: {
          bg: '#0f1117',
          card: '#1a1d2e',
          border: '#2d3148',
          accent: '#6366f1',
        },
      },
    },
  },
  plugins: [],
}
