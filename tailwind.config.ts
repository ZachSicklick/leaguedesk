import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // The league's own colors, set per page as CSS variables (see LeagueShell).
        brand: "var(--brand, #1d4ed8)",
        "brand-2": "var(--brand-2, #f59e0b)",
        ink: "#0f172a",
      },
    },
  },
  plugins: [],
};
export default config;
