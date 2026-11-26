/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        forest: "#244B36",
        beige: "#F5F0E6",
        gold: "#D5A64A",
        cream: "#FFFCF5",
        ink: "#292D29"
      }
    }
  },
  plugins: []
};
