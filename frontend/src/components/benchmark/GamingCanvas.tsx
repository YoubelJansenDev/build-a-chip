"use client";

import React, { useEffect, useRef } from "react";
import type { BenchmarkResult } from "@/lib/types";

interface Props {
  result: BenchmarkResult | null;
  running: boolean;
  progress: number;
}

export function GamingCanvas({ result, running }: Props) {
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
      ctx.scale(dpr, dpr);

      const fps = result?.metrics.avgFps ?? 120;
      const speed = Math.max(0.6, Math.min(fps / 70, 3.2)) * (running ? 1.5 : 1);

      // Cyber horizon gradient
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
      sky.addColorStop(0, "#050713");
      sky.addColorStop(0.6, "#141038");
      sky.addColorStop(1, "#3b1764");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.56);

      // Neon Sun
      const sunGrad = ctx.createRadialGradient(w / 2, h * 0.48, 8, w / 2, h * 0.48, 70);
      sunGrad.addColorStop(0, "#fef08a");
      sunGrad.addColorStop(0.45, "#fb7185");
      sunGrad.addColorStop(1, "rgba(251, 113, 133, 0)");
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.48, 70, 0, Math.PI * 2);
      ctx.fill();

      // Ground plane
      ctx.fillStyle = "#060a18";
      ctx.fillRect(0, h * 0.56, w, h * 0.44);

      const hy = h * 0.56;
      const vx = w / 2;

      // Perspective vertical grid lines
      ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
      ctx.lineWidth = 1.2;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(vx, hy);
        ctx.lineTo(vx + i * 95, h);
        ctx.stroke();
      }

      // Scrolling horizontal grid lines
      const offset = (t * speed) % 1;
      for (let i = 0; i < 12; i++) {
        const z = (i + offset) / 12;
        const y = hy + Math.pow(z, 2.2) * (h - hy);
        ctx.strokeStyle = `rgba(34, 211, 238, ${0.15 + z * 0.65})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Rotating 3D wireframe octahedron target in arena
      const ox = vx + Math.sin(t * 1.4) * (w * 0.14);
      const oy = hy - 30 + Math.cos(t * 2.1) * 14;
      const rad = 36;
      const ang = t * 1.8 * (running ? 1.4 : 1);
      const pts = [
        { x: 0, y: -1, z: 0 },
        { x: Math.cos(ang), y: 0, z: Math.sin(ang) },
        { x: Math.cos(ang + Math.PI / 2), y: 0, z: Math.sin(ang + Math.PI / 2) },
        { x: Math.cos(ang + Math.PI), y: 0, z: Math.sin(ang + Math.PI) },
        { x: Math.cos(ang + 1.5 * Math.PI), y: 0, z: Math.sin(ang + 1.5 * Math.PI) },
        { x: 0, y: 1, z: 0 },
      ].map((p) => ({
        x: ox + p.x * rad * (1 + p.z * 0.25),
        y: oy + p.y * rad * (1 + p.z * 0.25),
      }));

      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2;
      for (let i = 1; i <= 4; i++) {
        const next = i === 4 ? 1 : i + 1;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[next].x, pts[next].y);
        ctx.lineTo(pts[5].x, pts[5].y);
        ctx.stroke();
      }

      // Laser bolts firing toward target
      const boltP = (t * speed * 1.8) % 1;
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.15 + (ox - w * 0.15) * boltP, h - (h - oy) * boltP);
      ctx.lineTo(
        w * 0.15 + (ox - w * 0.15) * Math.min(boltP + 0.1, 1),
        h - (h - oy) * Math.min(boltP + 0.1, 1)
      );
      ctx.stroke();

      // FPS HUD
      ctx.fillStyle = "rgba(2, 6, 23, 0.8)";
      ctx.beginPath();
      ctx.roundRect(12, 12, 230, 56, 8);
      ctx.fill();
      ctx.fillStyle = "#34d399";
      ctx.font = "700 18px monospace";
      const displayFps = result
        ? Math.round(fps + Math.sin(t * 9) * 3)
        : Math.round(120 + Math.sin(t * 5) * 4);
      ctx.fillText(`${displayFps} FPS`, 22, 36);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 10px monospace";
      ctx.fillText(
        `1% Low: ${result ? Math.round(result.metrics.fps1Low ?? 0) : "--"} · Frame: ${
          result ? (result.metrics.frameTimeMs ?? 0).toFixed(1) : "--"
        }ms`,
        22,
        54
      );

      ctx.restore();
      if (!cancelled) {
        rafId = requestAnimationFrame(render);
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
