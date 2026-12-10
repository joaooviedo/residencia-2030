"use client";

import type { DailyChartPoint } from "@/lib/analytics";

export function Last7DaysChart({ data }: { data: DailyChartPoint[] }) {
  const maxTotal = Math.max(4, ...data.map((d) => d.total));
  // Round ceiling up to a clean multiple of 2 or 5 for readable gridlines
  const yMax =
    maxTotal <= 5
      ? 5
      : maxTotal <= 10
        ? 10
        : Math.ceil(maxTotal / 5) * 5;

  const viewWidth = 420;
  const viewHeight = 176;
  const padLeft = 28;
  const padRight = 12;
  const padTop = 20;
  const padBottom = 42;

  const plotWidth = viewWidth - padLeft - padRight;
  const plotHeight = viewHeight - padTop - padBottom;
  const slotWidth = plotWidth / Math.max(1, data.length);
  const barWidth = Math.min(28, slotWidth * 0.48);

  const getY = (value: number) =>
    padTop + plotHeight - (value / yMax) * plotHeight;

  const gridTicks = [0, Math.round(yMax / 2), yMax];

  const linePoints = data
    .map((point, index) => {
      const cx = padLeft + slotWidth * index + slotWidth / 2;
      const cy = getY(point.total);
      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        role="img"
        aria-label="Gráfico de questões respondidas nos últimos 7 dias"
        className="h-auto w-full overflow-visible"
      >
        {/* Horizontal Gridlines */}
        {gridTicks.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={viewWidth - padRight}
                y1={y}
                y2={y}
                stroke={tick === 0 ? "#cbd5e1" : "#e2e8f0"}
                strokeDasharray={tick === 0 ? undefined : "3 3"}
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 3.5}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Bars: Total + Correct overlay */}
        {data.map((point, index) => {
          const cx = padLeft + slotWidth * index + slotWidth / 2;
          const x = cx - barWidth / 2;
          const totalY = getY(point.total);
          const totalHeight = Math.max(0, padTop + plotHeight - totalY);

          const correctY = getY(point.correct);
          const correctHeight = Math.max(0, padTop + plotHeight - correctY);

          return (
            <g key={point.dateKey}>
              <title>
                {`${point.weekdayLabel} (${point.shortDate}): ${point.total} respondidas (${point.correct} acertos, ${point.wrong} erros)`}
              </title>

              {/* Total bar */}
              {point.total > 0 ? (
                <rect
                  x={x}
                  y={totalY}
                  width={barWidth}
                  height={totalHeight}
                  rx="6"
                  className="fill-teal-100"
                />
              ) : (
                <rect
                  x={x}
                  y={padTop + plotHeight - 3}
                  width={barWidth}
                  height="3"
                  rx="1.5"
                  className="fill-slate-100"
                />
              )}

              {/* Correct portion bar */}
              {point.correct > 0 && (
                <rect
                  x={x}
                  y={correctY}
                  width={barWidth}
                  height={correctHeight}
                  rx="6"
                  className="fill-teal-700"
                />
              )}

              {/* Value label on top */}
              {point.total > 0 && (
                <text
                  x={cx}
                  y={Math.max(12, totalY - 6)}
                  textAnchor="middle"
                  className="fill-slate-700 font-mono text-[10px] font-semibold"
                >
                  {point.total}
                </text>
              )}

              {/* Day labels */}
              <text
                x={cx}
                y={viewHeight - 22}
                textAnchor="middle"
                className={`text-[11px] ${
                  point.isToday
                    ? "fill-teal-800 font-semibold"
                    : "fill-slate-600 font-medium"
                }`}
              >
                {point.weekdayLabel}
              </text>
              <text
                x={cx}
                y={viewHeight - 8}
                textAnchor="middle"
                className="fill-slate-400 font-mono text-[9.5px]"
              >
                {point.shortDate}
              </text>
            </g>
          );
        })}

        {/* Subtle connecting trend line across daily totals */}
        {data.some((d) => d.total > 0) && (
          <>
            <polyline
              fill="none"
              stroke="#0f766e"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity="0.45"
              points={linePoints}
            />
            {data.map((point, index) => {
              const cx = padLeft + slotWidth * index + slotWidth / 2;
              const cy = getY(point.total);
              return (
                <circle
                  key={`${point.dateKey}-dot`}
                  cx={cx}
                  cy={cy}
                  r={point.isToday ? "3.5" : "2.5"}
                  className={
                    point.total > 0
                      ? "fill-white stroke-teal-700"
                      : "fill-slate-200 stroke-slate-300"
                  }
                  strokeWidth="1.75"
                />
              );
            })}
          </>
        )}
      </svg>
    </div>
  );
}
