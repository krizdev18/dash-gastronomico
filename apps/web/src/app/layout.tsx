import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist_Mono } from "next/font/google";
import { CookieNotice } from "@/components/cookie-notice";
import { THEME_SCRIPT } from "@/components/theme/theme-script";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Platón",
  description:
    "Platón: la inteligencia de tu local. Pedidos por WhatsApp con IA, carta online con tu marca, comanda en vivo y gestor de mesas en un solo panel.",
};

// La barra del navegador en el celular acompaña el tema: mantel en claro, tinta en oscuro.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f3ef" },
    { media: "(prefers-color-scheme: dark)", color: "#16181d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: el script del tema agrega la clase "dark" antes de que cargue React.
    <html
      lang="es"
      suppressHydrationWarning
      className={`${bricolage.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Antes de pintar: así el modo oscuro no arranca con un destello blanco. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <CookieNotice />
      </body>
    </html>
  );
}
