import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { PwaRegister } from "@/components/PwaRegister";
import { StudyStoreProvider } from "@/context/StudyStoreContext";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  applicationName: "Residência 2030",
  title: {
    default: "Residência 2030 — Estudos Privados",
    template: "%s · Residência 2030",
  },
  description:
    "Plataforma privada de questões e flashcards com repetição espaçada FSRS para preparação de residência médica.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Residência 2030",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${jakarta.variable} ${jetbrainsMono.variable} h-full scroll-pt-20 antialiased sm:scroll-pt-24`}
    >
      <body className="min-h-full bg-[var(--background)] text-[var(--foreground)]">
        <PwaRegister />
        <StudyStoreProvider>
          <AppShell>{children}</AppShell>
        </StudyStoreProvider>
      </body>
    </html>
  );
}
