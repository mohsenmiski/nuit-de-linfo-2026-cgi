import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const display = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
});

const sans = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Musée de l'Humanité — 2006–2046",
  description:
    "Quarante ans d'imagination, de découvertes et d'innovations humaines. Un musée numérique conçu pour La Nuit de l'Info 2026, au Louvre.",
};

export const viewport: Viewport = {
  themeColor: "#0b0a09",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      data-intro="pending"
      suppressHydrationWarning
      className={`${display.variable} ${sans.variable} antialiased`}
    >
      <head>
        <noscript>
          <style>{`.intro-root{display:none!important}html[data-intro] body{overflow:auto}html[data-intro] .white-frame-js{display:none}html[data-intro] .reveal-step{animation-play-state:running}`}</style>
        </noscript>
      </head>
      <body>
        {/* Skip the cinematic intro if it was already seen this session (or ?intro=skip).
            The site then starts directly from the same pure-white frame. */}
        <Script id="intro-session" strategy="beforeInteractive">
          {`try{if(sessionStorage.getItem('moh-intro-seen')==='1'||/[?&]intro=skip/.test(location.search))document.documentElement.dataset.intro='skip'}catch(e){}`}
        </Script>
        {children}
      </body>
    </html>
  );
}
