/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        // Paleta Oscura Orgánica Andina: Noche de Páramo, Naturaleza y Tradición
        'paper': '#0E1712',
        'surface': '#15221A',
        'surface-card': '#1B2B21',
        'institutional-blue': '#1F3327', // Verde Bosque Andino profundo
        'ancestral-gold': '#9A5527',     // Terracota / Ocre Tierra Andina
        'andean-wheat': '#DFA960',       // Trigo Dorado sobre fondos oscuros
        'paramo-mist': '#C9D3CC',        // Niebla de páramo para texto secundario
        tierra: {
          50: '#faf6f3',
          100: '#f0e6de',
          200: '#e0ccc0',
          300: '#cba895',
          400: '#b5806a',
          500: '#9A5527',
          600: '#844a38',
          700: '#6d3b2f',
          800: '#5a322a',
          900: '#4b2b26',
          950: '#2c1810',
        },
        pacha: {
          50: '#f2f7f4',
          100: '#dfece3',
          200: '#bfd9c8',
          300: '#95bea4',
          400: '#689d7d',
          500: '#477f5e',
          600: '#356549',
          700: '#2b513c',
          800: '#1E3226',
          900: '#18281e',
          950: '#0d1711',
        },
      },
      fontFamily: {
        sans: ['Source Sans 3', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Source Sans 3', 'system-ui', 'sans-serif'],
        serif: ['Lora', 'Georgia', 'serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.6s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'slide-up': 'slideUp 0.6s cubic-bezier(0.22, 1, 0.36, 1) forwards',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
