"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpenCheck,
  Layers,
  LogOut,
  PlusCircle,
  Sparkles,
} from "lucide-react";
import { useStudyStore } from "@/context/StudyStoreContext";

interface NavItem {
  id: string;
  href: string;
  label: string;
  compactLabel: string;
  icon: typeof BookOpenCheck;
  match: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "nav-questoes",
    href: "/questoes",
    label: "Banco de Questões",
    compactLabel: "Questões",
    icon: BookOpenCheck,
    match: (pathname) => pathname === "/" || pathname.startsWith("/questoes"),
  },
  {
    id: "nav-flashcards",
    href: "/flashcards",
    label: "Flashcards",
    compactLabel: "Flashcards",
    icon: Layers,
    match: (pathname) => pathname.startsWith("/flashcards"),
  },
  {
    id: "nav-estatisticas",
    href: "/estatisticas",
    label: "Estatísticas",
    compactLabel: "Estatísticas",
    icon: BarChart3,
    match: (pathname) => pathname.startsWith("/estatisticas"),
  },
  {
    id: "nav-cadastro",
    href: "/cadastro",
    label: "Cadastro Rápido",
    compactLabel: "Cadastro",
    icon: PlusCircle,
    match: (pathname) =>
      pathname.startsWith("/cadastro") || pathname.startsWith("/importar"),
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { dueFlashcardsCount, user, signOut } = useStudyStore();
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      router.replace("/login");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  };

  const isImportActive = pathname.startsWith("/importar");

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Top Header (full nav on tablet/desktop, compact brand bar on mobile) */}
      <header className="fixed inset-x-0 top-0 z-30 border-b border-slate-200/80 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4 sm:h-16 sm:gap-3 sm:px-6">
          <Link
            href="/questoes"
            className="flex shrink-0 items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-85"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/90 bg-white p-0.5 shadow-2xs sm:h-10 sm:w-10">
              <Image
                src="/images/mascote-medico.png"
                alt="Mascote Residência 2030"
                width={40}
                height={40}
                priority
                className="h-full w-full object-contain"
              />
            </span>
            <div className="leading-tight whitespace-nowrap">
              <span className="block font-[family-name:var(--font-display)] text-sm font-semibold tracking-tight text-slate-900 sm:text-base">
                Residência 2030
              </span>
              <span className="hidden text-[11px] text-slate-500 sm:block">
                Estudo privado · FSRS
              </span>
            </div>
          </Link>

          {/* Tablet / Desktop Navigation */}
          <nav
            aria-label="Navegação principal"
            className="hidden shrink-0 items-center gap-1 rounded-xl bg-slate-100/90 p-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              const Icon = item.icon;
              const isFlashcards = item.href === "/flashcards";

              return (
                <Link
                  key={item.href}
                  id={item.id}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium whitespace-nowrap transition-all lg:gap-2 lg:px-3.5 ${
                    active
                      ? "bg-white text-teal-800 shadow-xs ring-1 ring-slate-200/80"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="lg:hidden">{item.compactLabel}</span>
                  <span className="hidden lg:inline">{item.label}</span>
                  {isFlashcards && dueFlashcardsCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none font-semibold ${
                        active
                          ? "bg-teal-50 text-teal-700"
                          : "bg-slate-200/80 text-slate-700"
                      }`}
                    >
                      {dueFlashcardsCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions: Discreet Import Shortcut (desktop) + Sign Out */}
          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              id="nav-importar-quick"
              href="/importar"
              title="Importar prova com IA (Gemini)"
              className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors xl:inline-flex ${
                isImportActive
                  ? "border-teal-300 bg-teal-50 text-teal-800"
                  : "border-slate-200/90 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50/50 hover:text-teal-800"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>Importar</span>
            </Link>

            <button
              id="btn-sign-out"
              type="button"
              disabled={isSigningOut}
              onClick={handleSignOut}
              title={
                user?.email
                  ? `Sair da conta (${user.email})`
                  : "Sair da conta"
              }
              aria-label="Sair"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isSigningOut ? "Saindo..." : "Sair"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main content area with clear top spacing below fixed header and bottom spacing for mobile tab bar */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-20 pb-24 sm:px-6 sm:pt-24 md:pb-12">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-1.5 py-1.5">
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            const isFlashcards = item.href === "/flashcards";

            return (
              <Link
                key={item.href}
                id={`${item.id}-mobile`}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-teal-50/80 text-teal-800"
                    : "text-slate-500 active:bg-slate-100"
                }`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {isFlashcards && dueFlashcardsCount > 0 && (
                    <span className="absolute -top-1.5 -right-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-700 px-1 font-mono text-[10px] font-semibold text-white">
                      {dueFlashcardsCount}
                    </span>
                  )}
                </span>
                <span className="truncate">{item.compactLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
