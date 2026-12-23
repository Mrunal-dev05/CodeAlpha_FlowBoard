import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: "#244B3B",
          deep: "#18372C",
        },
        sage: "#A8BDA5",
        mint: "#DCE9DA",
        ivory: "#F7F6F0",
        cream: "#EFEDE3",
        teal: "#628F85",
        earth: "#8C735D",
        charcoal: "#29332E",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        heading: ["var(--font-manrope)", "var(--font-inter)", "sans-serif"],
        editorial: ["var(--font-instrument-serif)", "Georgia", "serif"],
      },
      borderRadius: {
        organic: "1.125rem",
      },
    },
  },
  plugins: [],
};

export default config;
