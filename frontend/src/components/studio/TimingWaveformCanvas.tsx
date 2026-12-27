"use client";

import React, { useEffect, useRef, useState } from "react";
import type { WaveformData } from "@/lib/types";
import { useChipWorkspace } from "@/context/ChipWorkspaceContext";

interface Props {
  waveform?: WaveformData;
}

export function TimingWaveformCanvas({ waveform }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useChipWorkspace();
  const [hoverCycle, setHoverCycle] = useState<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !waveform || waveform.signals.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = theme === "dark";
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 320);
    const h = Math.max(rect.height, 210);

    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = isDark ? "#111722" : "#ffffff";
    ctx.fillRect(0, 0, w, h);

    const railW = 92;
    const topPad = 26;
    const rowH = Math.max(24, (h - topPad - 8) / waveform.signals.length);
    const cycles = Math.max(waveform.cycles, 1);
    const cycleW = (w - railW - 12) / cycles;

    // Header ruler
    ctx.fillStyle = isDark ? "#161d2b" : "#f8fafc";
    ctx.fillRect(0, 0, w, topPad);
    ctx.strokeStyle = isDark ? "#263145" : "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, topPad);
    ctx.lineTo(w, topPad);
    ctx.stroke();

    ctx.font = "600 10px monospace";
    ctx.fillStyle = isDark ? "#94a3b8" : "#64748b";
    ctx.textAlign = "left";
    ctx.fillText("SIGNAL", 10, 17);

    // Cycle grid & labels
    for (let c = 0; c <= cycles; c++) {
      const x = railW + c * cycleW;
      ctx.strokeStyle = isDark ? "rgba(148,163,184,0.12)" : "rgba(15,23,42,0.08)";
      ctx.beginPath();
      ctx.moveTo(x, topPad);
      ctx.lineTo(x, h);
      ctx.stroke();
      if (c < cycles) {
        ctx.fillStyle = isDark ? "#94a3b8" : "#64748b";
        ctx.textAlign = "center";
        ctx.fillText(`C${c}`, x + cycleW / 2, 16);
      }
    }

    // Hover cursor highlight
    if (hoverCycle !== null && hoverCycle >= 0 && hoverCycle < cycles) {
      const hx = railW + hoverCycle * cycleW;
      ctx.fillStyle = isDark ? "rgba(56,189,248,0.12)" : "rgba(2,132,199,0.09)";
      ctx.fillRect(hx, topPad, cycleW, h - topPad);
    }

    // Draw each signal row
    waveform.signals.forEach((sig, rIdx) => {
      const yTop = topPad + rIdx * rowH;
      const yMid = yTop + rowH / 2;
      const yHigh = yTop + 6;
      const yLow = yTop + rowH - 6;

      // Subtle zebra row divider
      ctx.strokeStyle = isDark ? "rgba(148,163,184,0.09)" : "rgba(15,23,42,0.06)";
      ctx.beginPath();
      ctx.moveTo(0, yTop + rowH);
      ctx.lineTo(w, yTop + rowH);
      ctx.stroke();

      // Rail label
      const labelColor =
        sig.dir === "clk"
          ? isDark ? "#38bdf8" : "#0284c7"
          : sig.dir === "rst"
          ? isDark ? "#fbbf24" : "#d97706"
          : sig.dir === "output"
          ? isDark ? "#34d399" : "#059669"
          : isDark ? "#e2e8f0" : "#1e293b";

      ctx.fillStyle = labelColor;
      ctx.font = "600 10px monospace";
      ctx.textAlign = "left";
      const lbl = sig.width > 1 ? `${sig.name}[${sig.width}]` : sig.name;
      ctx.fillText(lbl, 8, yMid + 3, railW - 14);

      // Wave traces
      if (sig.dir === "clk") {
        ctx.strokeStyle = isDark ? "#38bdf8" : "#0284c7";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let c = 0; c < cycles; c++) {
          const x0 = railW + c * cycleW;
          const xm = x0 + cycleW / 2;
          const x1 = x0 + cycleW;
          if (c === 0) ctx.moveTo(x0, yLow);
          ctx.lineTo(x0, yHigh);
          ctx.lineTo(xm, yHigh);
          ctx.lineTo(xm, yLow);
          ctx.lineTo(x1, yLow);
        }
        ctx.stroke();
      } else if (sig.width === 1) {
        ctx.strokeStyle = labelColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let c = 0; c < cycles; c++) {
          const v = sig.decimals[c] ? yHigh : yLow;
          const x0 = railW + c * cycleW;
          const x1 = x0 + cycleW;
          if (c === 0) ctx.moveTo(x0, v);
          else ctx.lineTo(x0, v);
          ctx.lineTo(x1, v);
        }
        ctx.stroke();
      } else {
        // Multi-bit bus hexagonal diamonds
        const busColor =
          sig.dir === "output"
            ? isDark ? "#34d399" : "#059669"
            : isDark ? "#818cf8" : "#4f46e5";
        const busFill =
          sig.dir === "output"
            ? isDark ? "rgba(16,185,129,0.16)" : "rgba(16,185,129,0.12)"
            : isDark ? "rgba(129,140,248,0.16)" : "rgba(79,70,229,0.08)";

        for (let c = 0; c < cycles; c++) {
          const x0 = railW + c * cycleW;
          const x1 = x0 + cycleW;
          const edge = Math.min(5, cycleW * 0.16);
          ctx.fillStyle = busFill;
          ctx.strokeStyle = busColor;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(x0, yMid);
          ctx.lineTo(x0 + edge, yHigh);
          ctx.lineTo(x1 - edge, yHigh);
          ctx.lineTo(x1, yMid);
          ctx.lineTo(x1 - edge, yLow);
          ctx.lineTo(x0 + edge, yLow);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isDark ? "#f1f5f9" : "#0f172a";
          ctx.font = "600 9px monospace";
          ctx.textAlign = "center";
          ctx.fillText(sig.values[c] ?? "0", (x0 + x1) / 2, yMid + 3, cycleW - 8);
        }
      }
    });

    ctx.restore();
  }, [waveform, theme, hoverCycle]);

  const handleMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !waveform) return;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const railW = 92;
    if (x < railW) {
      setHoverCycle(null);
      return;
    }
    const cycleW = (r.width - railW - 12) / Math.max(waveform.cycles, 1);
    const c = Math.floor((x - railW) / cycleW);
    setHoverCycle(c >= 0 && c < waveform.cycles ? c : null);
  };

  if (!waveform || waveform.signals.length === 0) {
    return (
      <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
        Waveform timing tersedia setelah kode berhasil dikompilasi.
      </div>
    );
  }

  return (
    <div className="space-y-2 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          Periode Clock:{" "}
          <strong className="font-mono-code text-sky-700 dark:text-sky-300">
            {waveform.clockPeriodPs.toFixed(0)} ps
          </strong>{" "}
          · Pipeline Latency:{" "}
          <strong className="font-mono-code text-violet-700 dark:text-violet-300">
            {waveform.pipelineLatency} cycle
          </strong>
        </span>
        {hoverCycle !== null && (
          <span className="rounded bg-sky-50 dark:bg-sky-900/40 px-2 py-0.5 font-mono-code text-sky-700 dark:text-sky-300">
            Cursor: Cycle C{hoverCycle} (t ={" "}
            {Math.round(hoverCycle * waveform.clockPeriodPs)} ps)
          </span>
        )}
      </div>
      <canvas
        ref={canvasRef}
        onMouseMove={handleMove}
        onMouseLeave={() => setHoverCycle(null)}
        className="h-[220px] w-full cursor-crosshair rounded-xl border border-slate-200 dark:border-slate-800"
      />
    </div>
  );
}
