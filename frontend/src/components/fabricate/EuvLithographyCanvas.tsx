"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Zap } from "lucide-react";
import type { ChipRecord } from "@/lib/types";

interface EuvLithographyCanvasProps {
  chip: ChipRecord;
}

const PHASE_NAMES = [
  "1. Silicon Wafer & Photoresist",
  "2. EUV 13.5nm Exposure",
  "3. Etching & Metal Layers",
  "4. Yield Map & Laser Dicing",
  "5. BGA Package & Engraving",
];

function hexWithAlpha(color: string, alpha01: number): string {
  const hex = Math.max(0, Math.min(255, Math.round(alpha01 * 255)))
    .toString(16)
    .padStart(2, "0");
  return `${color}${hex}`;
}

export function EuvLithographyCanvas({ chip }: EuvLithographyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState(0); // 0..4
  const [phaseProgress, setPhaseProgress] = useState(0); // 0..1
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2>(1);

  const stateRef = useRef({
    phase: 0,
    progress: 0,
    playing: true,
    speed: 1,
    lastReportedPct: -1,
  });

  useEffect(() => {
    stateRef.current.playing = playing;
    stateRef.current.speed = speed;
  }, [playing, speed]);

  // Reset animation cleanly whenever a new chip is loaded/fabricated
  useEffect(() => {
    stateRef.current.phase = 0;
    stateRef.current.progress = 0;
    stateRef.current.playing = true;
    stateRef.current.lastReportedPct = 0;
    setPhase(0);
    setPhaseProgress(0);
    setPlaying(true);
  }, [chip.id]);

  const jumpToPhase = (p: number) => {
    stateRef.current.phase = p;
    stateRef.current.progress = 0;
    stateRef.current.playing = true;
    stateRef.current.lastReportedPct = 0;
    setPhase(p);
    setPhaseProgress(0);
    setPlaying(true);
  };

  const replay = () => {
    jumpToPhase(0);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;
    // Initialize to null so frame 1 never produces a negative dt when rAF timestamp < performance.now()
    let lastTime: number | null = null;
    let totalTime = 0;

    const durations = [2.6, 4.2, 3.2, 3.2, 3.0];

    const render = (now: number) => {
      if (cancelled) return;

      const dt =
        lastTime === null
          ? 0
          : Math.max(0, Math.min((now - lastTime) / 1000, 0.05));
      lastTime = now;
      totalTime += dt;

      if (stateRef.current.playing) {
        const dur = durations[stateRef.current.phase] || 3.0;
        stateRef.current.progress = Math.max(
          0,
          stateRef.current.progress + (dt * stateRef.current.speed) / dur
        );
        if (stateRef.current.progress >= 1) {
          if (stateRef.current.phase < 4) {
            stateRef.current.phase += 1;
            stateRef.current.progress = 0;
            stateRef.current.lastReportedPct = 0;
            setPhase(stateRef.current.phase);
            setPhaseProgress(0);
          } else {
            stateRef.current.progress = 1;
            stateRef.current.playing = false;
            setPhaseProgress(1);
            setPlaying(false);
          }
        } else {
          const pct = Math.round(stateRef.current.progress * 100);
          if (pct !== stateRef.current.lastReportedPct) {
            stateRef.current.lastReportedPct = pct;
            setPhaseProgress(stateRef.current.progress);
          }
        }
      }

      const curPhase = stateRef.current.phase;
      const p = Math.max(0, Math.min(1, stateRef.current.progress));

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(rect.width, 320);
      const h = Math.max(rect.height, 360);

      if (
        canvas.width !== Math.floor(w * dpr) ||
        canvas.height !== Math.floor(h * dpr)
      ) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      try {
        ctx.scale(dpr, dpr);

        // Cleanroom light background for Phases 1,3,4,5; dark optical chamber for Phase 2 EUV beam
        if (curPhase === 1) {
          const bg = ctx.createRadialGradient(
            w * 0.5,
            h * 0.42,
            20,
            w * 0.5,
            h * 0.5,
            Math.max(w, h) * 0.65
          );
          bg.addColorStop(0, "#24124d");
          bg.addColorStop(1, "#0f172a");
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          ctx.strokeStyle = "rgba(196, 181, 253, 0.08)";
        } else {
          const bg = ctx.createRadialGradient(
            w * 0.5,
            h * 0.45,
            20,
            w * 0.5,
            h * 0.5,
            Math.max(w, h) * 0.65
          );
          bg.addColorStop(0, "#ffffff");
          bg.addColorStop(1, "#f1f5f9");
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          ctx.strokeStyle = "rgba(15, 23, 42, 0.05)";
        }

        // Subtle chamber grid lines
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 36) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y < h; y += 36) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }

        const cx = w / 2;
        const cy = h * 0.54;
        const waferR = Math.max(40, Math.min(w, h) * 0.35);

        if (curPhase === 0) {
          // Phase 1: Spinning Silicon Wafer & Photoresist Coat
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(totalTime * 1.4);

          ctx.shadowColor = "rgba(15, 23, 42, 0.16)";
          ctx.shadowBlur = 24;
          const wGrad = ctx.createLinearGradient(-waferR, -waferR, waferR, waferR);
          wGrad.addColorStop(0, "#334155");
          wGrad.addColorStop(0.35, "#38bdf8");
          wGrad.addColorStop(0.55, "#94a3b8");
          wGrad.addColorStop(0.75, "#818cf8");
          wGrad.addColorStop(1, "#1e293b");
          ctx.fillStyle = wGrad;
          ctx.beginPath();
          ctx.arc(0, 0, waferR, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;

          // Wafer orientation notch
          ctx.fillStyle = "#f1f5f9";
          ctx.beginPath();
          ctx.arc(0, waferR, 8, 0, Math.PI * 2);
          ctx.fill();

          // Photoresist radial coating ring expanding outward (radius clamped >= 1)
          const coatR = Math.max(1, waferR * Math.min(Math.max(p, 0) * 1.15, 1));
          const coatGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, coatR);
          coatGrad.addColorStop(0, "rgba(124, 58, 237, 0.52)");
          coatGrad.addColorStop(0.82, "rgba(14, 165, 233, 0.36)");
          coatGrad.addColorStop(1, "rgba(124, 58, 237, 0.85)");
          ctx.fillStyle = coatGrad;
          ctx.beginPath();
          ctx.arc(0, 0, coatR, 0, Math.PI * 2);
          ctx.fill();

          // Outer metallic rim
          ctx.strokeStyle = "rgba(51, 65, 85, 0.45)";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, waferR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Photoresist nozzle dropping center stream
          ctx.fillStyle = "#475569";
          ctx.fillRect(cx - 10, 18, 20, 44);
          ctx.strokeStyle = "#7c3aed";
          ctx.lineWidth = Math.max(1.5, 3 + Math.sin(totalTime * 18) * 1.2);
          ctx.beginPath();
          ctx.moveTo(cx, 62);
          ctx.lineTo(cx, cy);
          ctx.stroke();

          // Center splash ripple
          const rippleR = Math.max(1, 10 + ((totalTime * 80) % 45));
          ctx.strokeStyle = `rgba(124, 58, 237, ${Math.max(0.1, 0.85 - (totalTime % 0.6))})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, rippleR, 0, Math.PI * 2);
          ctx.stroke();
        } else if (curPhase === 1) {
          // Phase 2: EUV 13.5nm Lithography Exposure Scanner!
          const wTop = h * 0.64;
          const rx = waferR * 1.15;
          const ry = waferR * 0.42;

          // Perspective silicon wafer stage
          ctx.save();
          ctx.translate(cx, wTop);
          ctx.fillStyle = "#1e293b";
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 14, rx + 8, ry + 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Iridescent wafer disk
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.clip();

          const surfGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
          surfGrad.addColorStop(0, "#1e1b4b");
          surfGrad.addColorStop(0.5, "#0f172a");
          surfGrad.addColorStop(1, "#312e81");
          ctx.fillStyle = surfGrad;
          ctx.fillRect(-rx, -ry, rx * 2, ry * 2);

          // Die grid exposed progress
          const cols = 10;
          const rows = 6;
          const cw = (rx * 1.8) / cols;
          const ch = (ry * 1.8) / rows;
          const totalCells = cols * rows;
          const exposedCount = Math.floor(p * totalCells);
          let targetX = 0;
          let targetY = 0;

          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const idx = r * cols + c;
              const dx = -rx * 0.9 + c * cw;
              const dy = -ry * 0.9 + r * ch;
              if (idx < exposedCount) {
                ctx.fillStyle = "rgba(168, 85, 247, 0.48)";
                ctx.strokeStyle = "rgba(56, 189, 248, 0.78)";
              } else if (idx === exposedCount) {
                ctx.fillStyle = "rgba(232, 121, 249, 0.95)";
                ctx.strokeStyle = "#ffffff";
                targetX = cx + dx + cw / 2;
                targetY = wTop + dy + ch / 2;
              } else {
                ctx.fillStyle = "rgba(30, 41, 59, 0.6)";
                ctx.strokeStyle = "rgba(100, 116, 139, 0.45)";
              }
              ctx.lineWidth = 1;
              ctx.fillRect(dx + 1, dy + 1, cw - 2, ch - 2);
              ctx.strokeRect(dx + 1, dy + 1, cw - 2, ch - 2);
            }
          }
          ctx.restore();

          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          if (targetX === 0 && targetY === 0) {
            targetX = cx;
            targetY = wTop;
          }

          // Top EUV Optical Column & Reticle Photomask showing user's real floorplan
          const retW = 148;
          const retH = 54;
          const retX = cx - retW / 2;
          const retY = h * 0.14;

          const srcGrad = ctx.createRadialGradient(cx, 24, 2, cx, 24, 65);
          srcGrad.addColorStop(0, "rgba(232, 121, 249, 0.95)");
          srcGrad.addColorStop(0.45, "rgba(168, 85, 247, 0.45)");
          srcGrad.addColorStop(1, "rgba(168, 85, 247, 0)");
          ctx.fillStyle = srcGrad;
          ctx.beginPath();
          ctx.arc(cx, 24, 65, 0, Math.PI * 2);
          ctx.fill();

          const beamTop = ctx.createLinearGradient(cx, 24, cx, retY + retH);
          beamTop.addColorStop(0, "rgba(232, 121, 249, 0.72)");
          beamTop.addColorStop(1, "rgba(139, 92, 246, 0.25)");
          ctx.fillStyle = beamTop;
          ctx.beginPath();
          ctx.moveTo(cx - 12, 24);
          ctx.lineTo(cx + 12, 24);
          ctx.lineTo(retX + retW, retY);
          ctx.lineTo(retX, retY);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = "#090d16";
          ctx.strokeStyle = "#d8b4fe";
          ctx.lineWidth = 2;
          ctx.fillRect(retX, retY, retW, retH);
          ctx.strokeRect(retX, retY, retW, retH);
          for (const blk of chip.compile.floorplan) {
            ctx.fillStyle = hexWithAlpha(blk.color, 0.65);
            ctx.fillRect(
              retX + 6 + blk.x * (retW - 12),
              retY + 4 + blk.y * (retH - 8),
              Math.max(2, blk.w * (retW - 12)),
              Math.max(2, blk.h * (retH - 8))
            );
          }

          // Focused EUV 13.5nm laser cone projecting onto active die
          const coneGrad = ctx.createLinearGradient(
            cx,
            retY + retH,
            targetX,
            targetY
          );
          coneGrad.addColorStop(0, "rgba(192, 132, 252, 0.58)");
          coneGrad.addColorStop(0.7, "rgba(232, 121, 249, 0.35)");
          coneGrad.addColorStop(1, "rgba(255, 255, 255, 0.94)");
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(retX + 20, retY + retH);
          ctx.lineTo(retX + retW - 20, retY + retH);
          ctx.lineTo(targetX + 14, targetY);
          ctx.lineTo(targetX - 14, targetY);
          ctx.closePath();
          ctx.fill();

          // Bright EUV plasma impact flare on wafer
          const flareR = Math.max(8, 24 + Math.sin(totalTime * 35) * 6);
          const flare = ctx.createRadialGradient(
            targetX,
            targetY,
            2,
            targetX,
            targetY,
            flareR
          );
          flare.addColorStop(0, "rgba(255, 255, 255, 0.95)");
          flare.addColorStop(0.35, "rgba(232, 121, 249, 0.78)");
          flare.addColorStop(1, "rgba(168, 85, 247, 0)");
          ctx.fillStyle = flare;
          ctx.beginPath();
          ctx.arc(targetX, targetY, flareR, 0, Math.PI * 2);
          ctx.fill();
        } else if (curPhase === 2) {
          // Phase 3: Plasma Etching & Multi-Layer Copper Metallization
          const dieSize = Math.min(w, h) * 0.58;
          const ox = cx - dieSize / 2;
          const oy = cy - dieSize / 2 - 6;
          const layers = Math.max(chip.fabrication.metalLayers || 10, 4);
          const curLayer = Math.max(1, Math.min(Math.ceil(p * layers), layers));

          ctx.shadowColor = "rgba(15, 23, 42, 0.12)";
          ctx.shadowBlur = 18;
          ctx.fillStyle = "#e2e8f0";
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(ox - 8, oy - 8, dieSize + 16, dieSize + 16, 12);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;

          ctx.fillStyle = "#f8fafc";
          ctx.fillRect(ox, oy, dieSize, dieSize);

          for (const blk of chip.compile.floorplan) {
            const bx = ox + blk.x * dieSize;
            const by = oy + blk.y * dieSize;
            const bw = blk.w * dieSize;
            const bh = blk.h * dieSize;
            ctx.fillStyle = hexWithAlpha(blk.color, 0.16 + p * 0.34);
            ctx.strokeStyle = blk.color;
            ctx.lineWidth = 1.5;
            ctx.fillRect(bx, by, bw, bh);
            ctx.strokeRect(bx, by, bw, bh);
          }

          // Copper interconnect layers etching
          const traceStep = Math.max(12, Math.floor(dieSize / (curLayer + 2)));
          ctx.strokeStyle = `rgba(217, 119, 6, ${0.28 + p * 0.5})`;
          ctx.lineWidth = 1.5;
          for (let i = 0; i < dieSize; i += traceStep) {
            ctx.beginPath();
            ctx.moveTo(ox + i, oy);
            ctx.lineTo(ox + i, oy + dieSize * Math.min(p * 1.1, 1));
            ctx.stroke();
          }
          ctx.strokeStyle = `rgba(2, 132, 199, ${0.22 + p * 0.42})`;
          for (let j = 0; j < dieSize; j += traceStep * 1.4) {
            ctx.beginPath();
            ctx.moveTo(ox, oy + j);
            ctx.lineTo(ox + dieSize * Math.min(p * 1.1, 1), oy + j);
            ctx.stroke();
          }

          // Plasma scan beam sweeping vertically
          const scanY = oy + p * dieSize;
          const pGrad = ctx.createLinearGradient(0, scanY - 18, 0, scanY + 18);
          pGrad.addColorStop(0, "rgba(2, 132, 199, 0)");
          pGrad.addColorStop(0.5, "rgba(2, 132, 199, 0.72)");
          pGrad.addColorStop(1, "rgba(2, 132, 199, 0)");
          ctx.fillStyle = pGrad;
          ctx.fillRect(ox - 12, scanY - 18, dieSize + 24, 36);

          ctx.fillStyle = "#0f172a";
          ctx.font = "700 12px monospace";
          ctx.textAlign = "center";
          ctx.fillText(
            `METAL LAYER M${curLayer} / M${layers} (Cu Interconnect)`,
            cx,
            oy + dieSize + 28
          );
        } else if (curPhase === 3) {
          // Phase 4: Real Wafer Yield Map & Laser Dicing
          const grid = chip.fabrication.waferGrid || [];
          const n = grid.length || 13;
          const cell = (waferR * 1.82) / n;
          const startX = cx - (n * cell) / 2;
          const startY = cy - (n * cell) / 2;

          ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
          ctx.shadowBlur = 20;
          ctx.fillStyle = "#cbd5e1";
          ctx.strokeStyle = "#64748b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, waferR + 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;

          for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
              const st = grid[r]?.[c] || "empty";
              if (st === "empty") continue;
              const x = startX + c * cell;
              const y = startY + r * cell;
              if (st === "gold") {
                ctx.fillStyle = "#f59e0b";
                ctx.strokeStyle = "#b45309";
              } else if (st === "pass") {
                ctx.fillStyle = "#10b981";
                ctx.strokeStyle = "#047857";
              } else {
                ctx.fillStyle = "#ef4444";
                ctx.strokeStyle = "#b91c1c";
              }
              ctx.lineWidth = 0.8;
              ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
              ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
            }
          }

          // Laser dicing scan line
          ctx.strokeStyle = "rgba(2, 132, 199, 0.85)";
          ctx.lineWidth = 2;
          const cutPos = startX + p * (n * cell);
          ctx.beginPath();
          ctx.moveTo(cutPos, cy - waferR);
          ctx.lineTo(cutPos, cy + waferR);
          ctx.stroke();

          // Highlight selected Golden Sample die
          const sr = chip.fabrication.selectedDieRow || 6;
          const sc = chip.fabrication.selectedDieCol || 6;
          const sx = startX + sc * cell;
          const sy = startY + sr * cell;
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2.5;
          ctx.strokeRect(sx - 2, sy - 2, cell + 4, cell + 4);
        } else {
          // Phase 5: BGA Packaging & IHS Laser Engraving
          const pkgSize = Math.min(w, h) * 0.56;
          const px = cx - pkgSize / 2;
          const py = cy - pkgSize / 2;

          ctx.shadowColor = "rgba(15, 23, 42, 0.18)";
          ctx.shadowBlur = 24;
          ctx.fillStyle = "#047857";
          ctx.strokeStyle = "#10b981";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(px, py, pkgSize, pkgSize, 14);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Gold pin-1 triangle
          ctx.fillStyle = "#facc15";
          ctx.beginPath();
          ctx.moveTo(px + 10, py + pkgSize - 10);
          ctx.lineTo(px + 26, py + pkgSize - 10);
          ctx.lineTo(px + 10, py + pkgSize - 26);
          ctx.closePath();
          ctx.fill();

          // Metallic brushed IHS heatspreader sliding in
          const ihsPad = 24;
          const ihsSize = pkgSize - ihsPad * 2;
          const slideOffset = (1 - Math.min(p * 1.6, 1)) * -60;
          const ix = px + ihsPad;
          const iy = py + ihsPad + slideOffset;

          const ihsGrad = ctx.createLinearGradient(
            ix,
            iy,
            ix + ihsSize,
            iy + ihsSize
          );
          ihsGrad.addColorStop(0, "#f1f5f9");
          ihsGrad.addColorStop(0.5, "#cbd5e1");
          ihsGrad.addColorStop(1, "#94a3b8");
          ctx.fillStyle = ihsGrad;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(ix, iy, ihsSize, ihsSize, 10);
          ctx.fill();
          ctx.stroke();

          // Laser engraving text reveal
          if (p > 0.45) {
            const engAlpha = Math.min((p - 0.45) / 0.5, 1);
            ctx.fillStyle = `rgba(15, 23, 42, ${engAlpha})`;
            ctx.textAlign = "center";
            ctx.font = "700 18px sans-serif";
            ctx.fillText(
              chip.name.toUpperCase(),
              cx,
              iy + ihsSize * 0.42,
              ihsSize - 20
            );
            ctx.font = "600 12px monospace";
            ctx.fillText(
              `${chip.processNode} · ${chip.cores} CORES`,
              cx,
              iy + ihsSize * 0.56
            );
            ctx.font = "500 11px monospace";
            ctx.fillText(chip.serialCode, cx, iy + ihsSize * 0.69);

            if (p < 0.96) {
              const lx = ix + 24 + ((p - 0.45) / 0.5) * (ihsSize - 48);
              const ly = iy + ihsSize * 0.48;
              ctx.strokeStyle = "#d97706";
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(cx, 12);
              ctx.lineTo(lx, ly);
              ctx.stroke();

              ctx.fillStyle = "#f59e0b";
              ctx.beginPath();
              ctx.arc(lx, ly, 5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Top-left Cleanroom Telemetry Overlay
        ctx.fillStyle =
          curPhase === 1 ? "rgba(15, 23, 42, 0.82)" : "rgba(255, 255, 255, 0.92)";
        ctx.strokeStyle =
          curPhase === 1 ? "rgba(216, 180, 254, 0.35)" : "rgba(15, 23, 42, 0.12)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(14, 14, 248, 62, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = curPhase === 1 ? "#e879f9" : "#0284c7";
        ctx.font = "700 11px monospace";
        ctx.textAlign = "left";
        ctx.fillText(
          `FASE ${curPhase + 1}/5 · ${chip.processNode.toUpperCase()}`,
          26,
          34
        );
        ctx.fillStyle = curPhase === 1 ? "#f8fafc" : "#0f172a";
        ctx.font = "600 12px sans-serif";
        ctx.fillText(chip.fabrication.lithographyType, 26, 52);
        ctx.fillStyle = curPhase === 1 ? "#cbd5e1" : "#475569";
        ctx.font = "500 10px monospace";
        ctx.fillText(
          `λ=${chip.fabrication.wavelengthNm}nm · Yield=${chip.fabrication.yieldPercent.toFixed(1)}% · Layers=${chip.fabrication.metalLayers}`,
          26,
          67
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
  }, [chip]);

  const activeStep = chip.fabrication.steps[phase];

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] overflow-hidden shadow-sm">
      {/* Phase Selector Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121826] px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
          <Zap className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          Animasi Ruang Bersih & Litografi EUV
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1c2536] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300 transition"
          >
            {playing ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1c2536] px-2.5 py-1 font-mono-code text-xs font-semibold text-sky-700 dark:text-sky-300 hover:border-sky-400 transition"
          >
            {speed}x
          </button>
          <button
            type="button"
            onClick={replay}
            className="flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1c2536] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Ulangi
          </button>
        </div>
      </div>

      {/* Main Canvas */}
      <div className="h-[400px] w-full sm:h-[430px]">
        <canvas ref={canvasRef} className="h-full w-full" />
      </div>

      {/* Phase Timeline Tabs */}
      <div className="grid grid-cols-2 gap-1.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121826] p-3 sm:grid-cols-5">
        {PHASE_NAMES.map((label, idx) => {
          const isActive = idx === phase;
          const isDone = idx < phase;
          return (
            <button
              key={label}
              type="button"
              onClick={() => jumpToPhase(idx)}
              className={`rounded-lg border p-2 text-left transition ${
                isActive
                  ? "border-violet-400 dark:border-violet-500/70 bg-violet-50 dark:bg-violet-950/40 text-violet-950 dark:text-violet-200 shadow-xs"
                  : isDone
                  ? "border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300"
                  : "border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#161d2b] text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
              }`}
            >
              <div className="truncate text-[11px] font-semibold">{label}</div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full transition-all ${
                    isActive
                      ? "bg-gradient-to-r from-sky-500 to-violet-500"
                      : isDone
                      ? "bg-emerald-500"
                      : "bg-transparent"
                  }`}
                  style={{
                    width: isActive
                      ? `${Math.round(phaseProgress * 100)}%`
                      : isDone
                      ? "100%"
                      : "0%",
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {activeStep && (
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-sky-700 dark:text-sky-300">
            {activeStep.name}:
          </span>{" "}
          {activeStep.description}
        </div>
      )}
    </div>
  );
}
