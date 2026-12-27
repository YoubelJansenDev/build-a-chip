"use client";

import React, { useEffect, useRef, useState } from "react";
import type { CompileResult, FloorplanBlock } from "@/lib/types";
import { formatTransistors } from "@/lib/api";
import { useChipWorkspace } from "@/context/ChipWorkspaceContext";

interface DieFloorplanCanvasProps {
  compileResult: CompileResult | null;
}

export function DieFloorplanCanvas({ compileResult }: DieFloorplanCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useChipWorkspace();
  const [hovered, setHovered] = useState<FloorplanBlock | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = theme === "dark";
    let rafId = 0;
    let cancelled = false;
    let start: number | null = null;

    const draw = (now: number) => {
      if (cancelled) return;
      if (start === null) start = now;
      const t = Math.max(0, (now - start) / 1000);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(rect.width, 280);
      const h = Math.max(rect.height, 280);

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      try {
        ctx.scale(dpr, dpr);

        ctx.fillStyle = isDark ? "#111722" : "#f8fafc";
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = isDark ? "rgba(148, 163, 184, 0.06)" : "rgba(15, 23, 42, 0.05)";
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 24) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y < h; y += 24) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }

        const size = Math.max(120, Math.min(w, h) - 44);
        const ox = (w - size) / 2;
        const oy = (h - size) / 2;

        ctx.shadowColor = isDark ? "rgba(0,0,0,0.45)" : "rgba(15, 23, 42, 0.14)";
        ctx.shadowBlur = 18;
        ctx.fillStyle = isDark ? "#1e293b" : "#e2e8f0";
        ctx.strokeStyle = isDark ? "#475569" : "#94a3b8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(ox - 6, oy - 6, size + 12, size + 12, 10);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Gold I/O bond pads
        const pinCount = 14;
        ctx.fillStyle = isDark ? "#eab308" : "#d97706";
        for (let i = 0; i < pinCount; i++) {
          const px = ox + 12 + (i / (pinCount - 1)) * (size - 24);
          ctx.fillRect(px - 2.5, oy - 12, 5, 5);
          ctx.fillRect(px - 2.5, oy + size + 7, 5, 5);
          const py = oy + 12 + (i / (pinCount - 1)) * (size - 24);
          ctx.fillRect(ox - 12, py - 2.5, 5, 5);
          ctx.fillRect(ox + size + 7, py - 2.5, 5, 5);
        }

        const grad = ctx.createLinearGradient(ox, oy, ox + size, oy + size);
        if (isDark) {
          grad.addColorStop(0, "#151d2e");
          grad.addColorStop(0.5, "#192338");
          grad.addColorStop(1, "#111827");
        } else {
          grad.addColorStop(0, "#ffffff");
          grad.addColorStop(0.5, "#f1f5f9");
          grad.addColorStop(1, "#e2e8f0");
        }
        ctx.fillStyle = grad;
        ctx.fillRect(ox, oy, size, size);

        const blocks = compileResult?.floorplan ?? [];

        ctx.strokeStyle = isDark ? "rgba(56, 189, 248, 0.25)" : "rgba(2, 132, 199, 0.3)";
        ctx.lineWidth = 1.25;
        for (let i = 0; i < blocks.length; i++) {
          const a = blocks[i];
          if (a.category === "io") continue;
          const b = blocks[(i + 1) % blocks.length];
          if (!b || b.category === "io") continue;
          const ax = ox + (a.x + a.w / 2) * size;
          const ay = oy + (a.y + a.h / 2) * size;
          const bx = ox + (b.x + b.w / 2) * size;
          const by = oy + (b.y + b.h / 2) * size;

          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();

          const prog = (t * 0.45 + i * 0.17) % 1;
          const px = prog < 0.5 ? ax + (bx - ax) * (prog * 2) : bx;
          const py = prog < 0.5 ? ay : ay + (by - ay) * ((prog - 0.5) * 2);
          ctx.fillStyle = isDark ? "#38bdf8" : "#0284c7";
          ctx.beginPath();
          ctx.arc(px, py, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const blk of blocks) {
          const bx = ox + blk.x * size;
          const by = oy + blk.y * size;
          const bw = blk.w * size;
          const bh = blk.h * size;
          const isHov = hovered?.id === blk.id;

          ctx.fillStyle = blk.color + (blk.category === "io" ? "2e" : isHov ? "4d" : isDark ? "30" : "24");
          ctx.strokeStyle = isHov ? (isDark ? "#f8fafc" : "#0f172a") : blk.color;
          ctx.lineWidth = isHov ? 2 : 1.4;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 4);
          ctx.fill();
          ctx.stroke();

          if (blk.category !== "io" && bw > 24 && bh > 20) {
            ctx.strokeStyle = blk.color + "30";
            ctx.lineWidth = 0.7;
            const step = Math.max(8, Math.min(bw, bh) / 4);
            for (let lx = bx + step; lx < bx + bw - 2; lx += step) {
              ctx.beginPath();
              ctx.moveTo(lx, by + 2);
              ctx.lineTo(lx, by + bh - 2);
              ctx.stroke();
            }
          }

          if (bw > 28 && bh > 12) {
            ctx.fillStyle = isDark ? "#f1f5f9" : "#0f172a";
            const fontSize = Math.max(8, Math.min(11, Math.floor(Math.min(bw / 6, bh / 2.2))));
            ctx.font = `700 ${fontSize}px monospace`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(blk.label, bx + bw / 2, by + bh / 2, bw - 6);
          }
        }

        ctx.fillStyle = "#d97706";
        ctx.beginPath();
        ctx.arc(ox + 9, oy + 9, 3, 0, Math.PI * 2);
        ctx.fill();
      } finally {
        ctx.restore();
        if (!cancelled) {
          rafId = requestAnimationFrame(draw);
        }
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [compileResult, hovered, theme]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !compileResult) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const size = Math.min(rect.width, rect.height) - 44;
    const ox = (rect.width - size) / 2;
    const oy = (rect.height - size) / 2;

    const nx = (mx - ox) / size;
    const ny = (my - oy) / size;
    const found = compileResult.floorplan.find(
      (b) => nx >= b.x && nx <= b.x + b.w && ny >= b.y && ny <= b.y + b.h
    );
    setHovered(found ?? null);
  };

  return (
    <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] overflow-hidden shadow-sm transition-colors">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121826] px-4 py-2.5">
        <div>
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Die Floorplan Layout (2D Silicon Synthesis)
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Visualisasi blok transistor & jalur interkoneksi hasil sintesis
          </p>
        </div>
        {compileResult && (
          <span className="rounded-md border border-sky-200 dark:border-sky-700/60 bg-sky-50 dark:bg-sky-900/30 px-2 py-0.5 font-mono-code text-[11px] font-semibold text-sky-700 dark:text-sky-300">
            {compileResult.metrics.dieAreaMm2.toFixed(2)} mm² ·{" "}
            {compileResult.node}
          </span>
        )}
      </div>

      <div className="relative h-[300px] w-full">
        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHovered(null)}
          className="h-full w-full cursor-crosshair"
        />
        {hovered && (
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#1c2536]/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: hovered.color }}
              />
              <span className="font-mono-code font-bold text-slate-900 dark:text-slate-100">
                {hovered.label}
              </span>
              <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase text-slate-600 dark:text-slate-300">
                {hovered.category}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
              Estimasi:{" "}
              <span className="font-mono-code font-semibold text-sky-700 dark:text-sky-300">
                {formatTransistors(hovered.transistors)}
              </span>{" "}
              transistor
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
