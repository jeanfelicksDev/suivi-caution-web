import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import "./icones-chaudes.css";
import AuthProvider from "@/app/components/AuthProvider";
import DegradesIcones from "@/app/components/DegradesIcones";
import LayoutContent from "@/app/components/LayoutContent";
import ServiceWorkerRegistrar from "@/app/components/ServiceWorkerRegistrar";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Suivi Caution DSM 2.0",
  description: "Application de suivi et de gestion des cautions DSM",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Suivi Caution",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport = {
  themeColor: "#1D3557",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className={`${outfit.className} ${outfit.variable}`}>
        <ServiceWorkerRegistrar />
        <DegradesIcones />
        <AuthProvider>
          <LayoutContent>
            {children}
          </LayoutContent>
        </AuthProvider>
      </body>
    </html>
  );
}

