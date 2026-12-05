import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "NIFES FUTMinna", template: "%s · NIFES FUTMinna" },
  description: "NIFES FUTMinna Digital Ecosystem — public website, verified student platform and scoped administration for Gidan Kwano and Bosso campuses.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/nifes-logo.png", apple: "/nifes-logo-badge.png" },
};

export const viewport: Viewport = { themeColor: "#3b3b98", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
