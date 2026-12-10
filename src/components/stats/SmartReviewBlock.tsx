"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Play,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";
import { computeSmartReviewInsights } from "@/lib/analytics";
import type { Question, QuestionAttempt, Topic } from "@/types/study";

export function SmartReviewBlock({
  questions,
  topics,
  attempts,
}: {
  questions: Question[];
  topics: Topic[];
  attempts: QuestionAttempt[];
}) {
  const [reviewMode, setReviewMode] = useState<"normal" | "express">("normal");

  const insights = useMemo(
    () => computeSmartReviewInsights(questions, topics, attempts),
    [questions, topics, attempts]
  );

  const activePlan =
    reviewMode === "normal" ? insights.normalPlan : insights.expressPlan;

  return (
    <section aria-labelledby="heading-smart-review" className="space-y-4">
      <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-teal-700 uppercase">
        <Sparkles className="h-3.5 w-3.5" />
        <h2 id="heading-smart-review">
          Revisão Inteligente e Temas Desafiadores
        </h2>
      </div>

      {/* Main Card: Revisão Sugerida (Normal vs Express) */}
      <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-white via-white to-teal-50/50 p-5 shadow-2xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              Revisão Sugerida
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {reviewMode === "normal"
                ? "Sessão focada de 15 questões priorizando até 3 temas com maior necessidade de reforço."
                : "Sessão rápida de 5 questões para manter a constância mesmo em dias corridos."}
            </p>
          </div>

          {/* Toggle Normal vs Express */}
          <div
            role="tablist"
            aria-label="Modo da revisão sugerida"
            className="inline-grid shrink-0 grid-cols-2 rounded-xl border border-slate-200 bg-slate-100/90 p-1"
          >
            <button
              id="btn-review-mode-normal"
              type="button"
              role="tab"
              aria-selected={reviewMode === "normal"}
              onClick={() => setReviewMode("normal")}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                reviewMode === "normal"
                  ? "bg-white text-teal-800 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Normal · 15q
            </button>
            <button
              id="btn-review-mode-express"
              type="button"
              role="tab"
              aria-selected={reviewMode === "express"}
              onClick={() => setReviewMode("express")}
              className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                reviewMode === "express"
                  ? "bg-white text-teal-800 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Zap className="h-3 w-3" />
              <span>Express · 5q</span>
            </button>
          </div>
        </div>

        {/* Selected Priority Topics */}
        {activePlan.selectedTopicLabels.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-slate-500">
              Temas priorizados:
            </span>
            {activePlan.selectedTopicLabels.map((label) => (
              <span
                key={label}
                className="rounded-full border border-teal-200 bg-teal-50/90 px-2.5 py-0.5 text-xs font-medium text-teal-900"
              >
                {label}
              </span>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-3 border-t border-slate-200/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            {activePlan.availableCount > 0 ? (
              <>
                <strong className="font-mono text-slate-800">
                  {activePlan.availableCount}
                </strong>{" "}
                {activePlan.availableCount === 1
                  ? "questão pronta"
                  : "questões prontas"}{" "}
                neste lote direcionado.
              </>
            ) : (
              "Você já acertou todas as questões disponíveis — cadastre novas ou revise o banco completo."
            )}
          </p>

          <Link
            id="btn-start-suggested-review"
            href={activePlan.availableCount > 0 ? activePlan.href : "/questoes"}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-teal-800 active:scale-[0.99]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Iniciar Revisão</span>
          </Link>
        </div>
      </div>

      {/* Shortcuts Row: Never Correct + Weakest Subtemas */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Shortcut 1: Questões Nunca Acertadas */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700">
                <Target className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-sm font-bold text-slate-900">
                {insights.neverCorrectCount}
              </span>
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">
              Questões Nunca Acertadas
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Reúne questões ainda não respondidas e questões que você errou nas
              tentativas anteriores, ideal para zerar pendências.
            </p>
          </div>

          <Link
            id="btn-drill-never-correct"
            href="/questoes?mode=never_correct"
            className="mt-5 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-900"
          >
            <span>Treinar nunca acertadas</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Shortcut 2: Menores Índices de Acertos */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              Menores Índices de Acertos
            </h3>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Subtemas com menor taxa de acerto no seu histórico.
          </p>

          {insights.weakestSubtemas.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-5 text-center text-xs text-slate-500">
              Responda algumas questões no Banco para identificar automaticamente
              seus pontos fracos por subtema.
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {insights.weakestSubtemas.map((item) => {
                const badgeClass =
                  item.accuracyPercent < 50
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : item.accuracyPercent < 75
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800";

                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {item.label}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {item.specialty
                          ? `${item.area} · ${item.specialty}`
                          : item.area}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${badgeClass}`}
                      >
                        {item.accuracyPercent}% ({item.correct}/{item.attempts})
                      </span>
                      <Link
                        href={item.drillHref}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 ring-1 ring-slate-200 transition-colors hover:bg-teal-50 hover:ring-teal-300"
                      >
                        <span>Treinar</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
