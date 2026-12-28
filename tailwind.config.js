/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Aquí irán los colores personalizados de nuestra guía de estilos
      },
      fontFamily: {
        // Configuración de fuentes
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: 0 },
          "100%": { opacity: 1 },
        },
        "fade-out": {
          "0%": { opacity: 1 },
          "100%": { opacity: 0 },
        },
        "slide-in": {
          "0%": {
            transform: "translateY(-10%) translateX(-50%)",
            opacity: 0
          },
          "100%": {
            transform: "translateY(-50%) translateX(-50%)",
            opacity: 1
          },
        },
        "slide-out": {
          "0%": {
            transform: "translateY(-50%) translateX(-50%)",
            opacity: 1
          },
          "100%": {
            transform: "translateY(-10%) translateX(-50%)",
            opacity: 0
          },
        },
        "overlay-show": {
          "0%": { opacity: 0 },
          "100%": { opacity: 0.5 },
        },
        "overlay-hide": {
          "0%": { opacity: 0.5 },
          "100%": { opacity: 0 },
        }
      },
      animation: {
        "fade-in": "fade-in 200ms ease-out",
        "fade-out": "fade-out 200ms ease-in",
        "slide-in": "slide-in 200ms ease-out",
        "slide-out": "slide-out 200ms ease-in",
        "overlay-show": "overlay-show 200ms ease-out",
        "overlay-hide": "overlay-hide 200ms ease-in"
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/typography'),
    require('tailwind-scrollbar')
  ],
}