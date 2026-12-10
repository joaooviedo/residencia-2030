"use client";

import { useMemo } from "react";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { computeHeatmapData, type HeatmapTile } from "@/lib/analytics";
import type { Question, QuestionAttempt, Topic } from "@/types/study";

function getTileClasses(tile: HeatmapTile): {
  card: string;
  pct: string;
  title: string;
  count: string;
} {
  if (tile.answered === 0 || tile.accuracyPercent === null) {
    return {
      card: "border-slate-200/90 bg-slate-100/90 hover:border-slate-300 hover:bg-slate-200/75",
      pct: "text-slate-400",
      title: "text-slate-700",
      count: "text-slate-500",
    };
  }

  if (tile.accuracyPercent < 50) {
    return {
      card: "border-rose-700/20 bg-rose-600 hover:bg-rose-700",
      pct: "text-white",
      title: "text-white",
      count: "text-rose-100",
    };
  }

  if (tile.accuracyPercent < 70) {
    return {
      card: "border-amber-600/25 bg-amber-500 hover:bg-amber-600/90",
      pct: "text-slate-950",
      title: "text-slate-950",
      count: "text-amber-950/80",
    };
  }

  if (tile.accuracyPercent < 85) {
    return {
      card: "border-lime-700/20 bg-lime-600 hover:bg-lime-700",
      pct: "text-white",
      title: "text-white",
      count: "text-lime-100",
    };
  }

  return {
    card: "border-emerald-700/20 bg-emerald-600 hover:bg-emerald-700",
    pct: "text-white",
    title: "text-white",
    count: "text-emerald-100",
  };
}

export function HeatmapBlock({
  questions,
  topics,
  attempts,
}: {
  questions: Question[];
  topics: Topic[];
  attempts: QuestionAttempt[];
}) {
  const heatmap = useMemo(
    () => computeHeatmapData(questions, topics, attempts),
    [questions, topics, attempts]
  );

  return (
    <section
      aria-labelledby="heading-heatmap"
      className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6"
    >
      {/* Header + Continuous Color Legend */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-teal-700 uppercase">
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Visão Geral de Domínio</span>
          </div>
          <h2
            id="heading-heatmap"
            className="mt-1 text-lg font-semibold text-slate-900 sm:text-xl"
          >
            Mapa de calor
          </h2>
        </div>

        {/* Legend: fraco -> forte + não feito */}
        <div
          aria-label="Legenda de desempenho do mapa de calor"
          className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-medium text-slate-500"
        >
          <div className="flex items-center gap-2">
            <span>fraco</span>
            <span
              className="h-2.5 w-24 rounded-full bg-gradient-to-r from-rose-600 via-amber-500 via-60% to-emerald-600 ring-1 ring-slate-900/10 sm:w-28"
              aria-hidden="true"
            />
            <span>forte</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-slate-100"
              aria-hidden="true"
            />
            <span>não feito</span>
          </div>
        </div>
      </div>

      {/* Row 1: Provas antigas */}
      <HeatmapRow
        title="Provas antigas"
        tiles={heatmap.pastExams}
        emptyMessage="Cadastre questões com banca e ano para ver suas provas agrupadas aqui."
      />

      {/* Row 2: Grandes Áreas */}
      <HeatmapRow
        title="Grandes Áreas"
        tiles={heatmap.byArea}
        emptyMessage="Nenhuma grande área encontrada."
        gridClass="grid-cols-2 sm:grid-cols-3 md:grid-cols-5"
      />

      {/* Row 3: Por Especialidade */}
      <HeatmapRow
        title="Por Especialidade"
        tiles={heatmap.bySpecialty}
        emptyMessage="Cadastre especialidades em public.topics ou nas questões para acompanhar por especialidade."
      />
    </section>
  );
}

function HeatmapRow({
  title,
  tiles,
  emptyMessage,
  gridClass = "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5",
}: {
  title: string;
  tiles: HeatmapTile[];
  emptyMessage: string;
  gridClass?: string;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          {title}
        </h3>
        {tiles.length > 0 && (
          <span className="font-mono text-[11px] text-slate-400">
            {tiles.length} {tiles.length === 1 ? "bloco" : "blocos"}
          </span>
        )}
      </div>

      {tiles.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-400">
          {emptyMessage}
        </p>
      ) : (
        <div className={`grid gap-2.5 ${gridClass}`}>
          {tiles.map((tile) => {
            const styles = getTileClasses(tile);
            return (
              <Link
                key={tile.key}
                href={tile.href}
                title={`${tile.label}: ${
                  tile.accuracyPercent !== null
                    ? `${tile.accuracyPercent}% de acerto`
                    : "ainda não respondido"
                } (${tile.answered}/${tile.total})`}
                className={`flex min-h-[92px] flex-col items-center justify-center rounded-xl border px-3 py-3 text-center transition-all active:scale-[0.98] ${styles.card}`}
              >
                <span
                  className={`font-mono text-lg leading-none font-bold sm:text-xl ${styles.pct}`}
                >
                  {tile.accuracyPercent !== null
                    ? `${tile.accuracyPercent}%`
                    : "—"}
                </span>
                <span
                  className={`mt-1.5 line-clamp-2 text-xs leading-tight font-semibold ${styles.title}`}
                >
                  {tile.label}
                </span>
                <span
                  className={`mt-1 font-mono text-[11px] leading-none font-medium ${styles.count}`}
                >
                  {tile.answered}/{tile.total}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
