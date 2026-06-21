import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef6ff",
          100: "#d9eaff",
          200: "#bcdcff",
          300: "#8ec6ff",
          400: "#59a6ff",
          500: "#3385fb",
          600: "#1f66f0",
          700: "#1850dc",
          800: "#1a43b2",
          900: "#1b3c8c",
        },
        // Decision / risk color system
        good: "#16a34a",     // green  — Buy / Low risk
        caution: "#eab308",  // yellow — Fair deal / Medium
        warn: "#f97316",     // orange — Overpriced / Elevated
        bad: "#dc2626",      // red    — Avoid / High risk
      },
      fontFamily: {
        sans: ["var(--font-system)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
