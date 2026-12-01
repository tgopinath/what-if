import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter_Tight, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { Nav } from "@/components/nav";
import "./globals.css";

const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-display-face" });
const body = Inter_Tight({ subsets: ["latin"], variable: "--font-body" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-face" });

export const metadata: Metadata = {
  title: "WHAT IF? — Explore what happens next",
  description: "A universal possibility, reality and consequence simulator.",
  manifest: "/manifest.webmanifest",
  applicationName: "What if?",
  appleWebApp: { capable: true, title: "What if?", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f3ee" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0c11" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("whatif.theme");if(t&&t!=="system")document.documentElement.setAttribute("data-theme",t)}catch(e){}` }} />
      </head>
      <body className="min-h-dvh">
        <AppShell />
        <Nav />
        <main className="app-main md:pb-10 md:pl-[232px]">
          <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-8 sm:pt-10">{children}</div>
        </main>
      </body>
    </html>
  );
}
