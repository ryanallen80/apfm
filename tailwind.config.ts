import type { Config } from 'tailwindcss'
const config: Config = {
  content: ['./app/**/*.{ts,tsx}','./components/**/*.{ts,tsx}'],
  theme: { 
    extend: {
      colors: {
        apfm: { DEFAULT: '#5B3CC4', dark: '#4A2EAA', light: '#7A5ED6' }, /* purple accent */
        apfmTeal: { DEFAULT: '#00A0AE', dark: '#028995', light: '#27B8C5' },
        apfmBrown: { DEFAULT: '#4B2E2A', dark: '#3A221F', light: '#6B4A45' },
        apfmBg: { DEFAULT: '#FAF9F7' }
      },
      borderRadius: { '2xl': '1.25rem' }
    } 
  },
  plugins: [],
}
export default config
