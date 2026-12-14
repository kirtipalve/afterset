import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#09090C",
          900: "#09090C",
          800: "#111116",
          700: "#18181F",
          600: "#23232C",
          500: "#34343F",
          400: "#5A5A68",
          300: "#8A8A99",
        },
        cream: "#F4F1EA",
        lime: "#D4FF3A",
        lavender: "#B9A6FF",
        pink: "#FF4FA3",
        cobalt: "#2E5BFF",
        tangerine: "#FF7A2F",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        mega: ["clamp(4.5rem, 19vw, 15rem)", { lineHeight: "0.82", letterSpacing: "-0.05em" }],
        giant: ["clamp(3.25rem, 12vw, 9rem)", { lineHeight: "0.85", letterSpacing: "-0.045em" }],
        huge: ["clamp(2.5rem, 7vw, 5.5rem)", { lineHeight: "0.9", letterSpacing: "-0.04em" }],
      },
      keyframes: {
        marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        floaty: {
          "0%,100%": { transform: "translateY(0) rotate(var(--r, 0deg))" },
          "50%": { transform: "translateY(-6px) rotate(var(--r, 0deg))" },
        },
        spinslow: { to: { transform: "rotate(360deg)" } },
        pulseglow: { "0%,100%": { opacity: "0.55" }, "50%": { opacity: "1" } },
      },
      animation: {
        marquee: "marquee 28s linear infinite",
        floaty: "floaty 5s ease-in-out infinite",
        spinslow: "spinslow 18s linear infinite",
        pulseglow: "pulseglow 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
