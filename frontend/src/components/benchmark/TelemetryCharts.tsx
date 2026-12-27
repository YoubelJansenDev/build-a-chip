"use client";

import React from "react";
import type { TelemetryPoint } from "@/lib/types";

interface Props {
  telemetry: TelemetryPoint[];
  visibleCount: number;
}

function MiniSparkline({
  title,
  values,
  unit,
  color,
  minVal,
  maxVal,
  threshold,
}: {
  title: string;
  values: number[];
  unit: string;
  color: string;
  minVal: number;
  maxVal: number;
  threshold?: number;
}) {
  const w = 260;
  const h = 76;
  const pad = 8;
  const span = Math.max(maxVal - minVal, 1);

  const pts = values
    .map((v, i) => {
      const x = pad + (i / Math.max(values.length - 1, 1)) * (w - pad * 2);
      const y = h - pad - ((Math.min(Math.max(v, minVal), maxVal) - minVal) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const latest = values[values.length - 1] ?? 0;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-3 shadow-xs">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-500 dark:text-slate-400 font-medium">{title}</span>
        <span className="font-mono-code font-bold text-slate-900 dark:text-slate-100">
          {latest.toFixed(1)} {unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-[76px] w-full">
        <line
          x1={pad}
          x2={w - pad}
          y1={h - pad}
          y2={h - pad}
          className="stroke-slate-200 dark:stroke-slate-700"
          strokeWidth="1"
        />
        {threshold !== undefined && threshold >= minVal && threshold <= maxVal && (
          <line
            x1={pad}
            x2={w - pad}
            y1={h - pad - ((threshold - minVal) / span) * (h - pad * 2)}
            y2={h - pad - ((threshold - minVal) / span) * (h - pad * 2)}
            stroke="#ef4444"
            strokeDasharray="4 3"
            strokeWidth="1"
          />
        )}
        {values.length > 1 && (
          <polyline
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={pts}
          />
        )}
      </svg>
    </div>
  );
}

export function TelemetryCharts({ telemetry, visibleCount }: Props) {
  const sliced = telemetry.slice(0, Math.max(2, visibleCount));
  if (sliced.length === 0) return null;

  const clocks = sliced.map((p) => p.clockGhz);
  const temps = sliced.map((p) => p.tempC);
  const powers = sliced.map((p) => p.powerW);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <MiniSparkline
        title="Clock Speed"
        values={clocks}
        unit="GHz"
        color="#0284c7"
        minVal={0}
        maxVal={Math.max(...clocks, 4.0) * 1.15}
      />
      <MiniSparkline
        title="Die Temperature (Throttle 92°C)"
        values={temps}
        unit="°C"
        color="#e11d48"
        minVal={25}
        maxVal={115}
        threshold={92}
      />
      <MiniSparkline
        title="Power Draw"
        values={powers}
        unit="W"
        color="#d97706"
        minVal={0}
        maxVal={Math.max(...powers, 20) * 1.2}
      />
    </div>
  );
}
