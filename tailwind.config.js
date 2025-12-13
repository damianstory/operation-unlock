/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Deep Background - The arcade darkness
        'bg-primary': '#0D0D0D',
        'bg-secondary': '#1A1A1A',
        'bg-surface': '#242424',

        // Christmas Reds - Warm, not neon
        'red-deep': '#8B1E1E',
        'red-primary': '#C41E3A',
        'red-bright': '#E63946',

        // Christmas Greens - Forest, not lime
        'green-deep': '#1B4332',
        'green-primary': '#2D6A4F',
        'green-bright': '#40916C',

        // Warm Whites & Creams - Holiday warmth
        'white-pure': '#FFFEF5',
        'white-cream': '#F5F0E6',
        'white-dim': '#C9C5B8',

        // Accent: Gold - Gift ribbon energy
        'gold-deep': '#B8860B',
        'gold-primary': '#DAA520',
        'gold-bright': '#FFD700',

        // Game-Specific: Maddy's Theme
        'carrot-orange': '#E67E22',
        'guinea-pig-brown': '#8B7355',

        // Game-Specific: Austin's Theme
        'shake-purple': '#6B4BA3',
        'gorilla-gray': '#4A4A4A',
      },
      fontFamily: {
        'pixel': ['"Press Start 2P"', 'cursive'],
        'terminal': ['VT323', 'monospace'],
      },
    },
  },
  plugins: [],
}
