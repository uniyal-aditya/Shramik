/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#173B65',
        navy2: '#0D2854',
        green: '#176B3A',
        saffron: '#E9A23B',
        surface: '#F4F6FA',
        ink: '#273444',
        slate: '#617184',
        line: '#D5DCE5',
        success: '#24834A',
        warn: '#D58B16',
        danger: '#C53A3A',
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', 'Segoe UI', 'sans-serif'],
        hindi: ['"Noto Sans Devanagari"', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        gov: '3px',
      },
    },
  },
  plugins: [],
};
