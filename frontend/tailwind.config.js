/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#effaf9',
          100: '#d7f2ef',
          200: '#b0e5df',
          300: '#7cd2c9',
          400: '#45b7ae',
          500: '#279b93',
          600: '#1c7c77',
          700: '#196461',
          800: '#18504f',
          900: '#184242',
          950: '#0f2d2e',
        },
      },
      boxShadow: {
        soft: '0 2px 10px -3px rgba(15, 23, 42, 0.06), 0 1px 3px -1px rgba(15, 23, 42, 0.04)',
        card: '0 4px 20px -4px rgba(15, 23, 42, 0.07), 0 1px 3px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
};
