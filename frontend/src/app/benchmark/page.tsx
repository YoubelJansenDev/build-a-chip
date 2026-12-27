"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Brain,
  Box,
  Cpu,
  Flame,
  Gamepad2,
  Grid3X3,
  Play,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { useChipWorkspace } from "@/context/ChipWorkspaceContext";
import { api } from "@/lib/api";
import type { BenchmarkResult } from "@/lib/types";
import { AiTrainingCanvas } from "@/components/benchmark/AiTrainingCanvas";
import { Render3DCanvas } from "@/components/benchmark/Render3DCanvas";
import { GamingCanvas } from "@/components/benchmark/GamingCanvas";
import { ComputeCanvas } from "@/components/benchmark/ComputeCanvas";
import { TelemetryCharts } from "@/components/benchmark/TelemetryCharts";
import { ShmooPlotPanel } from "@/components/benchmark/ShmooPlotPanel";

type BenchMode = "ai_training" | "render_3d" | "gaming" | "compute" | "ate";

const MODES: { id: BenchMode; label: string; icon: React.ElementType; desc: string }[] = [
  { id: "ai_training", label: "AI Training", icon: Brain, desc: "Neural Network & Tensor GEMM" },
  { id: "render_3d", label: "3D Render", icon: Box, desc: "Path-Tracing Bucket Rendering" },
  { id: "gaming", label: "Gaming 3D", icon: Gamepad2, desc: "Cyber-Arena FPS & 1% Low" },
  { id: "compute", label: "Compute", icon: Cpu, desc: "Pipeline & Crypto Hashing" },
  { id: "ate", label: "ATE & Shmoo", icon: Grid3X3, desc: "V/F Sweep & ATPG Bring-Up" },
];

export default function BenchmarkPage() {
  const { activeChip, setActiveChip, fabricateCurrent, compileResult, showToast, refreshChips } =
    useChipWorkspace();

  const [mode, setMode] = useState<BenchMode>("ai_training");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(1);

  const currentResult: BenchmarkResult | null =
    mode === "ate" ? null : activeChip?.benchmarks?.[mode] ?? null;

  const animateRun = useCallback(() => {
    setRunning(true);
    setProgress(0);
    const start = performance.now();
    const duration = 2200;
    const tick = (now: number) => {
      const p = Math.max(0, Math.min((now - start) / duration, 1));
      setProgress(p);
      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        setRunning(false);
      }
    };
    requestAnimationFrame(tick);
  }, []);

  const runMode = useCallback(
    async (targetMode: string) => {
      let chip = activeChip;
      if (!chip) {
        chip = await fabricateCurrent();
        if (!chip) return;
      }
      try {
        animateRun();
        const res = await api.runBenchmark(chip.id, targetMode);
        setActiveChip(res.chip);
        await refreshChips();
        showToast(
          targetMode === "all"
            ? `Full Suite selesai! Overall Score: ${res.chip.overallScore} (${res.chip.grade})`
            : `Benchmark ${targetMode} selesai!`
        );
      } catch (err) {
        setRunning(false);
        showToast(err instanceof Error ? err.message : "Gagal menjalankan benchmark.");
      }
    },
    [activeChip, animateRun, fabricateCurrent, refreshChips, setActiveChip, showToast]
  );

  useEffect(() => {
    if (activeChip && Object.keys(activeChip.benchmarks || {}).length === 0) {
      void runMode("all");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChip?.id]);

  if (!activeChip) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-12 text-center shadow-sm">
        <Trophy className="mb-3 h-10 w-10 text-amber-500" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Siap Uji Performa Chip Anda
        </h1>
        <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Cetak desain Anda terlebih dahulu untuk membuka 4 mode benchmark
          beranimasi + pengujian post-silicon ATE & Shmoo Plot.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1c2536] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-400"
          >
            Kembali ke Studio
          </Link>
          <button
            type="button"
            disabled={!compileResult?.success}
            onClick={() => void runMode("all")}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            Cetak & Jalankan Semua Benchmark
          </button>
        </div>
      </div>
    );
  }

  const visibleCount = running
    ? Math.max(2, Math.floor(progress * 20))
    : 20;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-sky-50 via-white to-emerald-50 dark:from-[#161d2b] dark:via-[#182132] dark:to-[#132624] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            Tahap 3 · Benchmark & Post-Silicon ATE Lab
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100 sm:text-2xl">
            Pengujian: {activeChip.name} ({activeChip.processNode})
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Overall SiliconScore:{" "}
            <span className="font-mono-code font-bold text-sky-700 dark:text-sky-300">
              {activeChip.overallScore.toLocaleString()}
            </span>{" "}
            · Grade:{" "}
            <span className="rounded border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 font-mono-code font-bold text-amber-700 dark:text-amber-300">
              {activeChip.grade}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {mode !== "ate" && (
            <button
              type="button"
              disabled={running}
              onClick={() => void runMode(mode)}
              className="flex items-center gap-1.5 rounded-xl border border-sky-300 dark:border-sky-700/60 bg-sky-50 dark:bg-sky-900/30 px-3.5 py-2.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              Ulangi Mode Ini
            </button>
          )}
          <button
            type="button"
            disabled={running}
            onClick={() => void runMode("all")}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
          >
            <Zap className="h-4 w-4" />
            Jalankan Full Suite (4 Mode)
          </button>
        </div>
      </div>

      {/* Mode Tabs (4 Workloads + ATE & Shmoo) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {MODES.map((m) => {
          const Icon = m.icon;
          const isActive = mode === m.id;
          const score = m.id === "ate" ? null : activeChip.scores?.[m.id] ?? 0;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                if (m.id !== "ate") animateRun();
              }}
              className={`rounded-xl border p-3.5 text-left transition shadow-xs ${
                isActive
                  ? "border-sky-500 dark:border-sky-500/70 bg-sky-50 dark:bg-sky-950/35"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] hover:border-slate-300 dark:hover:border-slate-600"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Icon
                    className={`h-4 w-4 ${
                      isActive
                        ? "text-sky-600 dark:text-sky-400"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  />
                  {m.label}
                </span>
                {score !== null ? (
                  <span className="font-mono-code text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    {score > 0 ? score.toLocaleString() : "--"}
                  </span>
                ) : (
                  <span className="rounded bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 font-mono-code text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    {activeChip.fabrication.ate?.overallPass ? "PASS" : "INFO"}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {m.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      {mode === "ate" ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-4 shadow-sm">
          <ShmooPlotPanel ate={activeChip.fabrication.ate} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-3 shadow-sm">
              {mode === "ai_training" && (
                <AiTrainingCanvas
                  result={currentResult}
                  running={running}
                  progress={progress}
                />
              )}
              {mode === "render_3d" && (
                <Render3DCanvas
                  result={currentResult}
                  running={running}
                  progress={progress}
                />
              )}
              {mode === "gaming" && (
                <GamingCanvas
                  result={currentResult}
                  running={running}
                  progress={progress}
                />
              )}
              {mode === "compute" && (
                <ComputeCanvas
                  result={currentResult}
                  running={running}
                  progress={progress}
                />
              )}
            </div>

            {currentResult && (
              <TelemetryCharts
                telemetry={currentResult.telemetry}
                visibleCount={visibleCount}
              />
            )}
          </div>

          {/* Right Score Breakdown */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {currentResult?.label ?? "Hasil Workload"}
                </span>
                <span className="rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 font-mono-code text-sm font-bold text-amber-700 dark:text-amber-300">
                  {currentResult?.grade ?? "--"}
                </span>
              </div>

              <div className="mt-3 font-mono-code text-4xl font-bold text-slate-900 dark:text-slate-100">
                {currentResult ? currentResult.score.toLocaleString() : "--"}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Skor Benchmark Mode Ini
              </p>

              {currentResult && (
                <div className="mt-5 space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">
                      {currentResult.primaryLabel}
                    </span>
                    <span className="font-mono-code font-bold text-sky-700 dark:text-sky-300">
                      {currentResult.primaryValue} {currentResult.primaryUnit}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">
                      Avg Clock Speed
                    </span>
                    <span className="font-mono-code font-medium text-slate-900 dark:text-slate-100">
                      {currentResult.avgClockGHz.toFixed(2)} GHz
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">
                      Avg Power Draw
                    </span>
                    <span className="font-mono-code font-semibold text-amber-700 dark:text-amber-300">
                      {currentResult.avgPowerW.toFixed(1)} W
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">
                      Efisiensi (Score/W)
                    </span>
                    <span className="font-mono-code font-semibold text-emerald-700 dark:text-emerald-400">
                      {currentResult.efficiencyScore.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Flame className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                      Peak Temp
                    </span>
                    <span
                      className={`font-mono-code font-semibold ${
                        currentResult.throttled
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-700 dark:text-emerald-400"
                      }`}
                    >
                      {currentResult.peakTempC.toFixed(1)}°C{" "}
                      {currentResult.throttled ? "(THROTTLED)" : "(OK)"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* All 4 Scores Summary */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-5 shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Ringkasan 4 Workload
              </h3>
              <div className="mt-3 space-y-2.5">
                {MODES.filter((m) => m.id !== "ate").map((m) => {
                  const s = activeChip.scores?.[m.id] ?? 0;
                  const pct = Math.min(100, (s / 18000) * 100);
                  return (
                    <div key={m.id}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          {m.label}
                        </span>
                        <span className="font-mono-code font-semibold text-slate-900 dark:text-slate-100">
                          {s > 0 ? s.toLocaleString() : "--"}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-500 to-violet-600 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <Link
                href="/vault"
                className="mt-4 block w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#1c2536] py-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 transition"
              >
                Lihat Leaderboard di Chip Vault →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
