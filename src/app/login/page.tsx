import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Acesso restrito ao grupo de estudos Residência 2030.",
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[var(--background)] text-sm text-slate-500">
          Carregando...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
