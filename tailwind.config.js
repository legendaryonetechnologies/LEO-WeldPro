/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        gunmetal: {
          50: '#f4f5f6',
          100: '#e5e7ea',
          200: '#ced2d7',
          300: '#acb2bb',
          400: '#818995',
          500: '#656d79',
          600: '#555c67',
          700: '#474c56',
          800: '#353a42',
          900: '#23272e',
          950: '#16191e',
        },
        weld: {
          50: '#fff6ed',
          100: '#ffebd4',
          200: '#ffd3a8',
          300: '#ffb470',
          400: '#ff8a37',
          500: '#f96810',
          600: '#e85007',
          700: '#c03a08',
          800: '#982f0e',
          900: '#7b290f',
        },
        concrete: {
          50: '#f7f7f6',
          100: '#efefef',
          200: '#e0dfdc',
          300: '#cac8c3',
          400: '#aba8a1',
          500: '#918d86',
          600: '#76726c',
          700: '#5f5c57',
          800: '#4b4945',
          900: '#3e3d3a',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 2px 0 rgb(15 17 21 / 0.06), 0 0 0 1px rgb(15 17 21 / 0.06)',
        'panel-dark': '0 1px 2px 0 rgb(0 0 0 / 0.35), 0 0 0 1px rgb(255 255 255 / 0.06)',
      },
    },
  },
  plugins: [],
};
