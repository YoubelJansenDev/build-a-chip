"use client";

import React, { useEffect, useRef } from "react";
import type { BenchmarkResult } from "@/lib/types";

interface Props {
  result: BenchmarkResult | null;
  running: boolean;
  progress: number;
}

export function Render3DCanvas({ result, running, progress }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    // Pre-render a crisp procedural ray-traced 3D scene once onto offscreen canvas
    const off = document.createElement("canvas");
    off.width = 240;
    off.height = 150;
    const octx = off.getContext("2d");
    if (!octx) return;

    const img = octx.createImageData(off.width, off.height);
    const d = img.data;

    const w = off.width;
    const h = off.height;

    const spheres = [
      { x: -0.45, y: 0.15, z: 3.1, r: 0.65, color: [90, 210, 255], refl: 0.55 },
      { x: 0.65, y: -0.05, z: 2.6, r: 0.45, color: [249, 115, 22], refl: 0.35 },
      { x: 0.1, y: 0.55, z: 4.3, r: 0.72, color: [192, 132, 252], refl: 0.45 },
    ];

    const lx = 0.55;
    const ly = 0.78;
    const lz = -0.35;
    const llen = Math.hypot(lx, ly, lz);
    const lnx = lx / llen;
    const lny = ly / llen;
    const lnz = lz / llen;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = ((x / w) * 2 - 1) * (w / h);
        const v = 1 - (y / h) * 2;
        const rlen = Math.hypot(u, v, 1.8);
        const dx = u / rlen;
        const dy = v / rlen;
        const dz = 1.8 / rlen;

        let bestT = 1e9;
        let hitIdx = -1;
        for (let s = 0; s < spheres.length; s++) {
          const sp = spheres[s];
          const ocx = -sp.x;
          const ocy = 0.25 - sp.y;
          const ocz = -sp.z;
          const b = 2 * (ocx * dx + ocy * dy + ocz * dz);
          const c = ocx * ocx + ocy * ocy + ocz * ocz - sp.r * sp.r;
          const disc = b * b - 4 * c;
          if (disc > 0) {
            const tHit = (-b - Math.sqrt(disc)) / 2;
            if (tHit > 0.05 && tHit < bestT) {
              bestT = tHit;
              hitIdx = s;
            }
          }
        }

        let r = 8;
        let g = 14;
        let bCol = 30;

        if (hitIdx >= 0) {
          const sp = spheres[hitIdx];
          const hx = dx * bestT;
          const hy = 0.25 + dy * bestT;
          const hz = dz * bestT;
          const nx = (hx - sp.x) / sp.r;
          const ny = (hy - sp.y) / sp.r;
          const nz = (hz - sp.z) / sp.r;
          const diff = Math.max(nx * lnx + ny * lny + nz * lnz, 0.08);
          const rx = dx - 2 * (dx * nx + dy * ny + dz * nz) * nx;
          const ry = dy - 2 * (dx * nx + dy * ny + dz * nz) * ny;
          const rz = dz - 2 * (dx * nx + dy * ny + dz * nz) * nz;
          const spec = Math.pow(Math.max(rx * lnx + ry * lny + rz * lnz, 0), 24);
          const fresnel = Math.pow(1 - Math.abs(dx * nx + dy * ny + dz * nz), 2.2);

          r = sp.color[0] * diff + 255 * spec + 120 * fresnel * sp.refl;
          g = sp.color[1] * diff + 245 * spec + 180 * fresnel * sp.refl;
          bCol = sp.color[2] * diff + 255 * spec + 255 * fresnel * sp.refl;
        } else if (dy < -0.02) {
          // Checkered studio floor with soft vignette
          const tf = (-0.55 - 0.25) / dy;
          const fx = dx * tf;
          const fz = dz * tf;
          if (tf > 0 && fz < 18) {
            const checker = (Math.floor(fx * 2.2) + Math.floor(fz * 2.2)) & 1;
            const fade = Math.exp(-fz * 0.14);
            const base = checker ? 62 : 20;
            r = base * fade + 6 * (1 - fade);
            g = (base + 12) * fade + 12 * (1 - fade);
            bCol = (base + 28) * fade + 26 * (1 - fade);
          }
        } else {
          // Atmospheric sky gradient
          const sg = Math.max(dy, 0);
          r = 10 + sg * 24;
          g = 18 + sg * 32;
          bCol = 42 + sg * 68;
        }

        const idx = (y * w + x) * 4;
        d[idx] = Math.min(255, Math.max(0, r));
        d[idx + 1] = Math.min(255, Math.max(0, g));
        d[idx + 2] = Math.min(255, Math.max(0, bCol));
        d[idx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    offscreenRef.current = off;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    let start: number | null = null;

    const cols = 12;
    const rows = 8;
    const totalTiles = cols * rows;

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

      ctx.fillStyle = "#060913";
      ctx.fillRect(0, 0, w, h);

      const tw = w / cols;
      const th = h / rows;

      const activeBuckets = Math.max(
        1,
        Math.min(Math.round(result?.metrics.activeBuckets ?? 8), 24)
      );
      const p = running ? progress : result ? 1 : (t * 0.25) % 1;
      const completed = Math.floor(p * totalTiles);

      const off = offscreenRef.current;

      for (let i = 0; i < totalTiles; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const x = c * tw;
        const y = r * th;

        if (i < completed && off) {
          ctx.drawImage(
            off,
            (c / cols) * off.width,
            (r / rows) * off.height,
            off.width / cols,
            off.height / rows,
            x,
            y,
            tw + 0.5,
            th + 0.5
          );
        } else if (i < completed + activeBuckets && off) {
          // Active rendering bucket!
          ctx.globalAlpha = 0.55;
          ctx.drawImage(
            off,
            (c / cols) * off.width,
            (r / rows) * off.height,
            off.width / cols,
            off.height / rows,
            x,
            y,
            tw + 0.5,
            th + 0.5
          );
          ctx.globalAlpha = 1;
          ctx.strokeStyle = "#f97316";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, tw - 2, th - 2);
          // Bucket corners
          ctx.fillStyle = "#fef08a";
          ctx.fillRect(x, y, 5, 2);
          ctx.fillRect(x, y, 2, 5);
          ctx.fillRect(x + tw - 5, y + th - 2, 5, 2);
          ctx.fillRect(x + tw - 2, y + th - 5, 2, 5);
        } else {
          ctx.fillStyle = "#0b1120";
          ctx.fillRect(x, y, tw, th);
          ctx.strokeStyle = "rgba(148,163,184,0.08)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, tw, th);
        }
      }

      // HUD overlay
      ctx.fillStyle = "rgba(2, 6, 23, 0.78)";
      ctx.beginPath();
      ctx.roundRect(12, 12, 260, 44, 8);
      ctx.fill();
      ctx.fillStyle = "#fb923c";
      ctx.font = "700 11px monospace";
      ctx.fillText(
        `PATH-TRACING · ${activeBuckets} CORES/BUCKETS`,
        22,
        30
      );
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "500 10px monospace";
      ctx.fillText(
        `Progress ${Math.round(p * 100)}% · ${
          result ? result.primaryValue : "--"
        } Samples/s`,
        22,
        46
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
  }, [result, running, progress]);

  return <canvas ref={canvasRef} className="h-[320px] w-full rounded-xl border border-slate-200" />;
}
