import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Mono, DM_Sans, Instrument_Serif } from "next/font/google";
import { Nav, Toasts } from "@/components/Nav";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--font-display", weight: ["400", "600", "800"] });
const sans = DM_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-sans" });
const serif = Instrument_Serif({ subsets: ["latin"], variable: "--font-serif", weight: "400", style: ["italic", "normal"] });
const mono = DM_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "Afterset · The music ends. The memories don't.", template: "%s · Afterset" },
  description: "A diary and identity for your live music life. Log concerts, festivals, DJ sets and raves. Collect artists. Get your Live Music Wrapped.",
  openGraph: { title: "Afterset", description: "The music ends. The memories don't." },
};

export const viewport: Viewport = {
  themeColor: "#09090C",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${serif.variable} ${mono.variable}`}>
      <body className="grain min-h-dvh">
        <StoreProvider>
          <Nav />
          <main className="pb-24 md:pb-0">{children}</main>
          <Toasts />
        </StoreProvider>
      </body>
    </html>
  );
}
