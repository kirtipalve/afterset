import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Instrument_Serif, Manrope } from "next/font/google";
import AmbientPlayer from "@/components/figma/AmbientPlayer";
import { Toasts } from "@/components/Shell";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

// Editorial headlines only (DESIGN.md). Geist stays the UI font.
// Manrope is the approved Figma typeface (design/figma-export).
const manrope = Manrope({ weight: ["400", "700", "800"], subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const serif = Instrument_Serif({ weight: "400", subsets: ["latin"], variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Afterset · Your live music diary", template: "%s · Afterset" },
  description: "Afterset is a diary for live music. Log the nights, keep the details, see the whole story.",
};

export const viewport: Viewport = { themeColor: "#101924", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} ${serif.variable} ${manrope.variable}`}>
      <body>
        <StoreProvider>
          {children}
          <AmbientPlayer />
          <Toasts />
        </StoreProvider>
      </body>
    </html>
  );
}
