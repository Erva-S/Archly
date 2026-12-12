/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#302735",
        muted: "#827985",
        line: "#eae5e7",
        canvas: "#faf8f6",
        surface: "#ffffff",
        rose: "#c78fa3",
        lilac: "#a98bae",
        blush: "#f6edf1",
        sage: "#789b86",
        tan: "#c69b63",
      },
      fontFamily: {
        display: ['"DM Sans"', "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
        hand: ['"Caveat"', "cursive"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        btn: "8px",
        card: "14px",
        chip: "6px",
      },
      boxShadow: {
        soft: "0 2px 5px rgba(48, 39, 53, 0.04)",
        float: "0 2px 4px rgba(48, 39, 53, 0.03), 0 18px 48px -16px rgba(48, 39, 53, 0.14)",
      },
      maxWidth: {
        content: "1184px",
      },
      screens: {
        nav: "810px",
        desk: "1200px",
      },
    },
  },
  plugins: [],
};
