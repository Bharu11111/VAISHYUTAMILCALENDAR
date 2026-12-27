/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    '../../packages/ui/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        mithra: {
          green: '#0F3D2E',
          'green-dark': '#08241B',
          'green-light': '#16533F',
          gold: '#C59B27',
          'gold-light': '#FBF3DC',
          cream: '#FDFBF4',
          ivory: '#F6F0DF',
          kumkum: '#B91C1C',
        },
      },
      fontFamily: {
        sans: ['"Noto Sans Tamil"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        serif: ['"Noto Serif Tamil"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
