"use client";

import { AlertCircle, Database, Loader2 } from "lucide-react";
import { BancaGuideBlock } from "@/components/stats/BancaGuideBlock";
import { HeatmapBlock } from "@/components/stats/HeatmapBlock";
import { PerformanceStreakBlock } from "@/components/stats/PerformanceStreakBlock";
import { SmartReviewBlock } from "@/components/stats/SmartReviewBlock";
import { useStudyStore } from "@/context/StudyStoreContext";

export function StatsDashboard() {
  const {
    questions,
    topics,
    attempts,
    flashcardActivityDates,
    referenceNow,
    isLoading,
    isSeeding,
    error,
    refreshData,
    seedSampleData,
  } = useStudyStore();

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
          Estatísticas
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Mapa de calor do seu domínio, incidência por banca, ofensiva de
          estudos e revisão inteligente.
        </p>
      </div>

      {/* Sync Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => void refreshData()}
            className="cursor-pointer rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-800 hover:bg-rose-50"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white p-14 text-center shadow-2xs">
          <Loader2 className="h-6 w-6 animate-spin text-teal-700" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Calculando estatísticas do seu estudo...
          </p>
        </div>
      ) : (
        <>
          {questions.length === 0 && (
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-5 sm:flex-row sm:items-center">
              <div className="text-sm text-slate-600">
                <p className="font-semibold text-slate-900">
                  Banco ainda sem questões cadastradas
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Popule com os 10 exemplos iniciais para explorar o Mapa de
                  Calor, o Guia da Banca e a Revisão Sugerida.
                </p>
              </div>
              <button
                type="button"
                disabled={isSeeding}
                onClick={() => void seedSampleData()}
                className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-60"
              >
                {isSeeding ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Database className="h-3.5 w-3.5" />
                )}
                <span>Popular exemplos</span>
              </button>
            </div>
          )}

          {/* Mapa de Calor (Topo) */}
          <HeatmapBlock
            questions={questions}
            topics={topics}
            attempts={attempts}
          />

          {/* Bloco A — Guia Estatístico da Banca */}
          <BancaGuideBlock questions={questions} topics={topics} />

          {/* Bloco B — Meu Desempenho e Ofensiva */}
          <PerformanceStreakBlock
            attempts={attempts}
            flashcardActivityDates={flashcardActivityDates}
            referenceNow={referenceNow}
          />

          {/* Bloco C — Revisão Inteligente e Temas Desafiadores */}
          <SmartReviewBlock
            questions={questions}
            topics={topics}
            attempts={attempts}
          />
        </>
      )}
    </div>
  );
}
