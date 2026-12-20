/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0b0b0c',
          900: '#121214',
          850: '#17171a',
          800: '#1d1d21',
          700: '#2a2a30',
        },
        paper: {
          100: '#f3f1ec',
          300: '#c8c4bc',
          400: '#98948c',
          500: '#6f6c66',
        },
        vermilion: {
          400: '#e8685a',
          500: '#d9483b',
          600: '#bf392d',
        },
      },
      fontFamily: {
        sans: ['DM Sans', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
