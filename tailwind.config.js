/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: '#071B2B',
        teal: '#167D8D',
        tealHover: '#126370',
        cyan: '#B9E4E8',
        cyanLight: '#E8F7F8',
        surface: '#EEEEEE',
        brand: {
          navy: '#071B2B',
          teal: '#167D8D',
          tealHover: '#126370',
          cyan: '#B9E4E8',
          cyanLight: '#E8F7F8',
          bg: '#EEEEEE',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          darkBorder: '#CBD5E1',
          textPrimary: '#071B2B',
          textSecondary: '#475569',
          textMuted: '#64748B',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        card: '8px',
      }
    },
  },
  plugins: [],
}
