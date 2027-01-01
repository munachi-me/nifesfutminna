import type { Metadata, Viewport } from "next";
import { Archivo, Manrope } from "next/font/google";
import "./globals.css";
import { AppToaster } from "@/components/ToastProvider";
import { PwaProvider } from "@/components/pwa/PwaProvider";

const display = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://nifesfutminna.com.ng";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "NIFES FUTMinna — Students reaching students for Christ",
    template: "%s · NIFES FUTMinna",
  },
  description:
    "The campus fellowship of the Nigeria Fellowship of Evangelical Students at the Federal University of Technology, Minna. Reaching and discipling students at Gidan Kwano and Bosso.",
  applicationName: "NIFES FUTMinna",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48 64x64" },
      { url: "/nifes-logo.png", type: "image/png", sizes: "500x500" },
    ],
    apple: "/nifes-logo.png",
  },
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: siteUrl,
    siteName: "NIFES FUTMinna",
    title: "NIFES FUTMinna — Students reaching students for Christ",
    description:
      "A Christ-centred campus fellowship at the Federal University of Technology, Minna. One fellowship, two campuses: Gidan Kwano and Bosso.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "NIFES FUTMinna" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "NIFES FUTMinna — Students reaching students for Christ",
    description:
      "A Christ-centred campus fellowship at the Federal University of Technology, Minna. One fellowship, two campuses.",
    images: ["/opengraph-image"],
  },
};

export const viewport: Viewport = {
  themeColor: "#17162e",
  width: "device-width",
  initialScale: 1,
};

const themeScript = `(function(){try{var stored=localStorage.getItem("nifes-theme");var system=window.matchMedia("(prefers-color-scheme: dark)").matches;var theme=stored==="light"||stored==="dark"?stored:(system?"dark":"light");document.documentElement.dataset.theme=theme;}catch(e){document.documentElement.dataset.theme="light";}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NG" className={`${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen bg-white font-sans text-slate-900 antialiased">
        <PwaProvider>
          {children}
          <AppToaster />
        </PwaProvider>
      </body>
    </html>
  );
}
