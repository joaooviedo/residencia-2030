"use client";

import { useMemo } from "react";
import { Check, CheckCircle2, Flame, TrendingUp } from "lucide-react";
import { Last7DaysChart } from "@/components/stats/Last7DaysChart";
import {
  computeLast7DaysChart,
  computePerformanceSummary,
  computeStreakAndWeek,
} from "@/lib/analytics";
import type { QuestionAttempt } from "@/types/study";

export function PerformanceStreakBlock({
  attempts,
  flashcardActivityDates,
  referenceNow,
}: {
  attempts: QuestionAttempt[];
  flashcardActivityDates: string[];
  referenceNow: Date;
}) {
  const streak = useMemo(
    () => computeStreakAndWeek(attempts, flashcardActivityDates, referenceNow),
    [attempts, flashcardActivityDates, referenceNow]
  );

  const performance = useMemo(
    () => computePerformanceSummary(attempts),
    [attempts]
  );

  const chartData = useMemo(
    () => computeLast7DaysChart(attempts, referenceNow),
    [attempts, referenceNow]
  );

  const totalLast7Days = useMemo(
    () => chartData.reduce((sum, item) => sum + item.total, 0),
    [chartData]
  );

  return (
    <section
      aria-labelledby="heading-performance-streak"
      className="space-y-4"
    >
      <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-teal-700 uppercase">
        <TrendingUp className="h-3.5 w-3.5" />
        <h2 id="heading-performance-streak">Meu Desempenho e Ofensiva</h2>
      </div>

      {/* Top Row: Streak Card + Answered Summary Card */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Card 1: Ofensiva Atual (Seg-Dom) */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Ofensiva Atual
              </span>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold text-slate-900">
                  {streak.currentStreak}
                </span>
                <span className="text-sm font-medium text-slate-600">
                  {streak.currentStreak === 1 ? "dia seguido" : "dias seguidos"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {streak.studiedToday
                  ? "Atividade registrada hoje — ofensiva mantida!"
                  : "Responda 1 questão ou revise 1 flashcard hoje para manter o ritmo."}
              </p>
            </div>

            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
                streak.currentStreak > 0
                  ? "border-amber-200 bg-amber-50 text-amber-600"
                  : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              <Flame className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          {/* 7-day strip: Seg–Dom */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-2.5 flex items-center justify-between text-[11px] text-slate-500">
              <span>Semana atual (Seg–Dom)</span>
              <span className="font-mono font-semibold text-slate-700">
                {streak.activeDaysThisWeek}/7 dias
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {streak.weekDays.map((day) => (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    className={`text-[11px] font-medium ${
                      day.isToday ? "text-teal-800 font-semibold" : "text-slate-500"
                    }`}
                  >
                    {day.label}
                  </span>
                  <span
                    title={`${day.label} (${day.dayNumber}) — ${
                      day.isActive ? "Estudado" : "Sem registro"
                    }`}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-mono transition-colors ${
                      day.isActive
                        ? "border-teal-600 bg-teal-700 text-white shadow-2xs"
                        : day.isToday
                          ? "border-teal-400 bg-teal-50/60 text-teal-800"
                          : day.isFuture
                            ? "border-slate-100 bg-slate-50/60 text-slate-300"
                            : "border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                  >
                    {day.isActive ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      day.dayNumber
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Questões Respondidas */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Questões Respondidas
              </span>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <span className="font-mono text-3xl font-bold text-slate-900">
                  {performance.accuracyPercent}%
                </span>
                <span className="text-sm font-medium text-slate-600">
                  de aproveitamento
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {performance.uniqueQuestionsAnswered}{" "}
                {performance.uniqueQuestionsAnswered === 1
                  ? "questão única praticada"
                  : "questões únicas praticadas"}{" "}
                no seu histórico.
              </p>
            </div>

            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-teal-100 bg-teal-50 text-teal-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
            {/* Proportions bar */}
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              {performance.totalAttempts > 0 && (
                <div className="flex h-full w-full">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${performance.accuracyPercent}%` }}
                  />
                  <div
                    className="h-full bg-rose-400/80 transition-all duration-300"
                    style={{ width: `${100 - performance.accuracyPercent}%` }}
                  />
                </div>
              )}
            </div>

            {/* 3 numeric pills */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center">
                <span className="block font-mono text-lg font-bold text-slate-900">
                  {performance.totalAttempts}
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  Total
                </span>
              </div>
              <div className="rounded-xl bg-emerald-50/70 px-3 py-2.5 text-center">
                <span className="block font-mono text-lg font-bold text-emerald-700">
                  {performance.correctAttempts}
                </span>
                <span className="text-[11px] font-medium text-emerald-800/80">
                  Acertos
                </span>
              </div>
              <div className="rounded-xl bg-rose-50/70 px-3 py-2.5 text-center">
                <span className="block font-mono text-lg font-bold text-rose-700">
                  {performance.wrongAttempts}
                </span>
                <span className="text-[11px] font-medium text-rose-800/80">
                  Erros
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Card: Questões nos Últimos 7 Dias */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Questões nos Últimos 7 Dias
            </h3>
            <p className="text-xs text-slate-500">
              {totalLast7Days}{" "}
              {totalLast7Days === 1
                ? "questão respondida"
                : "questões respondidas"}{" "}
              na última semana.
            </p>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-teal-100 ring-1 ring-teal-200" />
              <span>Total</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-teal-700" />
              <span>Acertos</span>
            </span>
          </div>
        </div>

        <Last7DaysChart data={chartData} />
      </div>
    </section>
  );
}
