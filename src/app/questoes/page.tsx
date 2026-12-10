import type { Metadata } from "next";
import { Suspense } from "react";
import { QuestionBank } from "@/components/QuestionBank";

export const metadata: Metadata = {
  title: "Banco de Questões",
  description:
    "Questões de residência médica filtráveis por Grande Área, banca, especialidade e subtema com feedback imediato.",
};

export default function QuestoesPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200/90 bg-white p-10 text-center text-sm text-slate-500">
          Carregando banco de questões...
        </div>
      }
    >
      <QuestionBank />
    </Suspense>
  );
}
