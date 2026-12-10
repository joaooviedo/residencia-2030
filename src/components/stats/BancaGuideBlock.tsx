"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Compass } from "lucide-react";
import {
  computeBancaGuide,
  getBancaAndYearBounds,
  type IncidenceRow,
} from "@/lib/analytics";
import type { Question, Topic } from "@/types/study";

export function BancaGuideBlock({
  questions,
  topics,
}: {
  questions: Question[];
  topics: Topic[];
}) {
  const bounds = useMemo(() => getBancaAndYearBounds(questions), [questions]);

  const [selectedBanca, setSelectedBanca] = useState<string>("Todas");
  const [customYearFrom, setCustomYearFrom] = useState<number | null>(null);
  const [customYearTo, setCustomYearTo] = useState<number | null>(null);

  const effectiveYearFrom = Math.max(
    bounds.minYear,
    Math.min(bounds.maxYear, customYearFrom ?? bounds.minYear)
  );
  const effectiveYearTo = Math.max(
    effectiveYearFrom,
    Math.min(bounds.maxYear, customYearTo ?? bounds.maxYear)
  );

  const guide = useMemo(
    () =>
      computeBancaGuide(questions, topics, {
        banca: selectedBanca,
        yearFrom: effectiveYearFrom,
        yearTo: effectiveYearTo,
      }),
    [questions, topics, selectedBanca, effectiveYearFrom, effectiveYearTo]
  );

  const yearSpanMultiple = bounds.maxYear > bounds.minYear;

  return (
    <section
      aria-labelledby="heading-banca-guide"
      className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6"
    >
      {/* Block Header & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-teal-700 uppercase">
            <Compass className="h-3.5 w-3.5" />
            <span>Guia Estatístico da Banca</span>
          </div>
          <h2
            id="heading-banca-guide"
            className="mt-1 text-lg font-semibold text-slate-900 sm:text-xl"
          >
            Incidência por Banca e Período
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Toque em qualquer barra para abrir o recorte direto no Banco de
            Questões.
          </p>
        </div>

        {/* Banca & Year Range Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-[160px]">
            <label
              htmlFor="stats-banca-select"
              className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
            >
              Banca
            </label>
            <select
              id="stats-banca-select"
              value={selectedBanca}
              onChange={(e) => setSelectedBanca(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="Todas">Todas as bancas</option>
              {bounds.bancas.map((banca) => (
                <option key={banca} value={banca}>
                  {banca}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <div>
              <label
                htmlFor="stats-year-from"
                className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
              >
                De
              </label>
              <input
                id="stats-year-from"
                type="number"
                min={bounds.minYear}
                max={effectiveYearTo}
                value={effectiveYearFrom}
                disabled={!yearSpanMultiple}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(val)) setCustomYearFrom(val);
                }}
                className="mt-1 w-20 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 font-mono text-sm font-medium text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none disabled:opacity-60"
              />
            </div>

            <span className="pb-2 text-xs text-slate-400">até</span>

            <div>
              <label
                htmlFor="stats-year-to"
                className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
              >
                Até
              </label>
              <input
                id="stats-year-to"
                type="number"
                min={effectiveYearFrom}
                max={bounds.maxYear}
                value={effectiveYearTo}
                disabled={!yearSpanMultiple}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(val)) setCustomYearTo(val);
                }}
                className="mt-1 w-20 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 font-mono text-sm font-medium text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Optional compact slider when multiple years exist */}
      {yearSpanMultiple && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50/80 px-3.5 py-2 text-xs text-slate-600">
          <span>
            Recorte atual:{" "}
            <strong className="text-slate-900">
              {selectedBanca === "Todas" ? "Todas as bancas" : selectedBanca}
            </strong>{" "}
            ·{" "}
            <span className="font-mono">
              {effectiveYearFrom}–{effectiveYearTo}
            </span>
          </span>
          <span className="font-mono font-semibold text-teal-800">
            {guide.totalMatched}{" "}
            {guide.totalMatched === 1 ? "questão" : "questões"}
          </span>
        </div>
      )}

      {/* 3 Incidence Columns */}
      {guide.totalMatched === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-sm text-slate-500">
          Nenhuma questão encontrada para{" "}
          <strong>
            {selectedBanca === "Todas" ? "esse período" : selectedBanca}
          </strong>{" "}
          ({effectiveYearFrom}–{effectiveYearTo}).
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 pt-1 md:grid-cols-3">
          <IncidenceList
            title="Por Grande Área"
            rows={guide.byArea}
            emptyText="Sem questões neste recorte."
            barClass="bg-teal-600"
          />
          <IncidenceList
            title="Por Especialidade"
            rows={guide.bySpecialty}
            emptyText="Cadastre questões com especialidade para ver este ranking."
            barClass="bg-sky-600"
          />
          <IncidenceList
            title="Top Subtemas"
            rows={guide.topSubtemas}
            emptyText="Vincule subtemas (public.topics) às questões para ver incidência."
            barClass="bg-emerald-600"
          />
        </div>
      )}
    </section>
  );
}

function IncidenceList({
  title,
  rows,
  emptyText,
  barClass,
}: {
  title: string;
  rows: IncidenceRow[];
  emptyText: string;
  barClass: string;
}) {
  const maxPct = Math.max(1, ...rows.map((r) => r.percentage));

  return (
    <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/45 p-4">
      <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
        {title}
      </h3>

      {rows.length === 0 ? (
        <p className="text-xs leading-relaxed text-slate-400">{emptyText}</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row) => {
            const widthPct =
              row.count === 0 ? 0 : Math.max(8, Math.round((row.percentage / maxPct) * 100));
            return (
              <Link
                key={row.key}
                href={row.drillHref}
                className="group block rounded-lg p-1.5 -mx-1.5 transition-colors hover:bg-white hover:shadow-2xs"
              >
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="block truncate font-medium text-slate-800 group-hover:text-teal-800">
                      {row.label}
                    </span>
                    {row.secondaryLabel && (
                      <span className="block truncate text-[11px] text-slate-400">
                        {row.secondaryLabel}
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-900">
                      {row.percentage}%
                    </span>
                    <span className="text-slate-400">({row.count})</span>
                    <ArrowUpRight className="h-3 w-3 text-slate-300 transition-colors group-hover:text-teal-700" />
                  </div>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/75">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
