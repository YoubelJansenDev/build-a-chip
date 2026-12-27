"use client";

import React, { useEffect, useRef } from "react";
import type { BenchmarkResult } from "@/lib/types";

interface Props {
  result: BenchmarkResult | null;
  running: boolean;
  progress: number; // 0..1
}

export function AiTrainingCanvas({ result, running, progress }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    let start: number | null = null;

    const layers = [4, 6, 6, 5, 3];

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

        // Clean white lab background
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(0, 0, w, h);

        // Soft purple glow behind neural network
        const glow = ctx.createRadialGradient(
          w * 0.38,
          h * 0.5,
          10,
          w * 0.38,
          h * 0.5,
          Math.max(40, w * 0.42)
        );
        glow.addColorStop(0, "rgba(124, 58, 237, 0.12)");
        glow.addColorStop(1, "rgba(124, 58, 237, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        const speedMul = running ? 2.4 : 0.7;
        const netW = w * 0.6;
        const padX = 48;

        const nodePos: { x: number; y: number }[][] = layers.map((count, li) => {
          const x = padX + (li / (layers.length - 1)) * (netW - padX * 1.4);
          return Array.from({ length: count }, (_, ni) => {
            const span = h * 0.68;
            const y = h * 0.5 - span / 2 + (ni / Math.max(count - 1, 1)) * span;
            return { x, y };
          });
        });

        // Connections & pulsing gradient weights
        for (let li = 0; li < nodePos.length - 1; li++) {
          for (let i = 0; i < nodePos[li].length; i++) {
            for (let j = 0; j < nodePos[li + 1].length; j++) {
              const a = nodePos[li][i];
              const b = nodePos[li + 1][j];
              const pulse = Math.sin(t * speedMul * 3 + li * 1.1 + i * 0.7 + j * 0.4);
              const active = pulse > 0.35;
              ctx.strokeStyle = active
                ? `rgba(124, 58, 237, ${0.42 + pulse * 0.32})`
                : "rgba(148, 163, 184, 0.28)";
              ctx.lineWidth = active ? 1.5 : 0.8;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();

              if (active && running) {
                const frac = (t * speedMul * 0.9 + (i + j) * 0.13) % 1;
                ctx.fillStyle = "#7c3aed";
                ctx.beginPath();
                ctx.arc(a.x + (b.x - a.x) * frac, a.y + (b.y - a.y) * frac, 2.4, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }

        // Neurons
        for (let li = 0; li < nodePos.length; li++) {
          for (let ni = 0; ni < nodePos[li].length; ni++) {
            const n = nodePos[li][ni];
            const glowLvl = 0.5 + 0.5 * Math.sin(t * speedMul * 2.5 - li + ni * 0.8);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = `rgba(124, 58, 237, ${0.55 + glowLvl * 0.45})`;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(n.x, n.y, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }

        // Right Panel: Live Loss Curve Graph
        const gx = w * 0.62;
        const gy = 36;
        const gw = w * 0.34;
        const gh = h - 72;

        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(gx, gy, gw, gh, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#6d28d9";
        ctx.font = "700 11px monospace";
        ctx.textAlign = "left";
        ctx.fillText("TRAINING LOSS CURVE", gx + 12, gy + 20);

        const telemetry = result?.telemetry ?? [];
        const shownCount = running
          ? Math.max(2, Math.floor(progress * Math.max(telemetry.length, 20)))
          : telemetry.length || 20;

        const px = gx + 14;
        const py = gy + 36;
        const pw = gw - 28;
        const ph = gh - 74;

        ctx.strokeStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + ph);
        ctx.lineTo(px + pw, py + ph);
        ctx.stroke();

        ctx.strokeStyle = "#7c3aed";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < shownCount; i++) {
          const lossVal =
            telemetry[i]?.metricValue ??
            0.16 + 2.2 * Math.exp(-0.22 * (i + 1));
          const x = px + (i / 19) * pw;
          const y = py + ph - Math.min(lossVal / 2.6, 1) * ph;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        const curLoss =
          telemetry[Math.min(shownCount - 1, Math.max(telemetry.length - 1, 0))]
            ?.metricValue ?? 0.19;
        ctx.fillStyle = "#0f172a";
        ctx.font = "600 11px monospace";
        ctx.fillText(
          `Epoch ${shownCount}/20 · Loss: ${curLoss.toFixed(2)}`,
          gx + 12,
          gy + gh - 14
        );

        // Top-left TFLOPS badge
        ctx.fillStyle = "#6d28d9";
        ctx.font = "700 12px monospace";
        ctx.fillText(
          `TENSOR GEMM: ${result ? result.metrics.tflops?.toFixed(1) : "--"} TFLOPS`,
          16,
          24
        );
        ctx.fillStyle = "#475569";
        ctx.font = "500 10px monospace";
        ctx.fillText(
          `TOKENS/SEC: ${result ? Math.round(result.metrics.tokensPerSec ?? 0).toLocaleString() : "--"}`,
          16,
          40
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
  }, [result, running, progress]);

  return <canvas ref={canvasRef} className="h-[320px] w-full rounded-xl border border-slate-200" />;
}
