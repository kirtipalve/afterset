import type { Config } from "tailwindcss";

// Tailwind is used only for its CSS reset (Preflight). All styling lives in src/app/globals.css.
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {} },
  plugins: [],
} satisfies Config;
