"use client";

import React, { useEffect, useRef } from "react";
import type { BenchmarkResult } from "@/lib/types";

interface Props {
  result: BenchmarkResult | null;
  running: boolean;
  progress: number;
}

const STAGES = ["FETCH", "DECODE", "EXECUTE", "WRITEBACK"];

export function ComputeCanvas({ result, running }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    let start: number | null = null;

    const render = (now: number) => {
      if (cancelled) return;
      if (start === null) start = now;
      const t = Math.max(0, (now - start) / 1000);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(rect.width, 320);
      const h = Math.max(rect.height, 280);

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      try {
        ctx.scale(dpr, dpr);

        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(0, 0, w, h);

        // Clean light hex matrix background
        const cols = Math.floor(w / 28);
        ctx.font = "600 11px monospace";
        for (let c = 0; c < cols; c++) {
          for (let r = 0; r < 11; r++) {
            const val = Math.floor((Math.sin(t * 6 + c * 1.7 + r * 0.9) + 1) * 7.5);
            const hex = val.toString(16).toUpperCase();
            const bright = (c + Math.floor(t * (running ? 14 : 4))) % 11 === r;
            ctx.fillStyle = bright
              ? "rgba(2, 132, 199, 0.85)"
              : "rgba(15, 23, 42, 0.1)";
            ctx.fillText(hex, 12 + c * 28, 36 + r * 24);
          }
        }

        // 4-stage CPU Pipeline Visualizer
        const boxW = Math.min(130, (w - 90) / 4);
        const boxH = 68;
        const gap = 18;
        const totalW = boxW * 4 + gap * 3;
        const sx = (w - totalW) / 2;
        const sy = h / 2 - boxH / 2 + 12;

        const activeStage = Math.floor(t * (running ? 8 : 2.5)) % 4;

        STAGES.forEach((lbl, idx) => {
          const bx = sx + idx * (boxW + gap);
          const isOn = idx === activeStage;
          ctx.fillStyle = isOn ? "#e0f2fe" : "#ffffff";
          ctx.strokeStyle = isOn ? "#0284c7" : "#cbd5e1";
          ctx.lineWidth = isOn ? 2.5 : 1.5;
          ctx.beginPath();
          ctx.roundRect(bx, sy, boxW, boxH, 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isOn ? "#0c4a6e" : "#1e293b";
          ctx.textAlign = "center";
          ctx.font = "700 12px monospace";
          ctx.fillText(lbl, bx + boxW / 2, sy + 28);
          ctx.fillStyle = isOn ? "#0284c7" : "#64748b";
          ctx.font = "500 10px monospace";
          ctx.fillText(`STAGE ${idx + 1}`, bx + boxW / 2, sy + 48);

          if (idx < 3) {
            ctx.strokeStyle = isOn ? "#0284c7" : "#94a3b8";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(bx + boxW + 2, sy + boxH / 2);
            ctx.lineTo(bx + boxW + gap - 2, sy + boxH / 2);
            ctx.stroke();
          }
        });

        ctx.textAlign = "left";
        ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(12, 12, 256, 44, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#0284c7";
        ctx.font = "700 11px monospace";
        ctx.fillText(
          `COMPUTE PIPELINE · ${result ? result.primaryValue : "--"} GOPS`,
          22,
          30
        );
        ctx.fillStyle = "#334155";
        ctx.font = "500 10px monospace";
        ctx.fillText(
          `IPC: ${result ? (result.metrics.ipc ?? 0).toFixed(2) : "--"} · Clock: ${
            result ? result.avgClockGHz.toFixed(2) : "--"
          } GHz`,
          22,
          46
        );
      } finally {
        ctx.restore();
        if (!cancelled) {
          rafId = requestAnimationFrame(render);
        }
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [result, running]);

  return <canvas ref={canvasRef} className="h-[320px] w-full rounded-xl border border-slate-200" />;
}
