"use client";

import React, { useState } from "react";
import { Award, Cpu, DollarSign, Layers, ShieldCheck } from "lucide-react";
import type { ChipRecord } from "@/lib/types";
import { formatTransistors } from "@/lib/api";

export function ChipPackageCard({ chip }: { chip: ChipRecord }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ x: -py * 18, y: px * 18 });
  };

  return (
    <div className="space-y-4">
      {/* Interactive 3D Chip Package */}
      <div
        onMouseMove={handleMove}
        onMouseLeave={() => setTilt({ x: 0, y: 0 })}
        className="flex items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-50 via-white to-sky-50 dark:from-[#161d2b] dark:via-[#121826] dark:to-[#192338] p-8 shadow-sm"
        style={{ perspective: "900px" }}
      >
        <div
          className="relative h-64 w-64 rounded-2xl border-2 border-emerald-500/70 bg-gradient-to-br from-emerald-800 via-emerald-900 to-slate-900 p-5 shadow-[0_22px_50px_rgba(15,23,42,0.22)] transition-transform duration-150 ease-out"
          style={{
            transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
            transformStyle: "preserve-3d",
          }}
        >
          {/* Pin-1 Corner Triangle */}
          <div className="absolute bottom-3 left-3 h-0 w-0 border-b-[14px] border-r-[14px] border-b-amber-400 border-r-transparent" />

          {/* Tiny SMD capacitors around IHS */}
          <div className="absolute inset-x-8 top-2.5 flex justify-between opacity-90">
            {[...Array(7)].map((_, i) => (
              <span key={i} className="h-1.5 w-2 rounded-[1px] bg-amber-300" />
            ))}
          </div>
          <div className="absolute inset-x-8 bottom-2.5 flex justify-between opacity-90">
            {[...Array(7)].map((_, i) => (
              <span key={i} className="h-1.5 w-2 rounded-[1px] bg-amber-300" />
            ))}
          </div>

          {/* Brushed Metal IHS Heatspreader */}
          <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border border-white/80 bg-gradient-to-br from-slate-100 via-slate-300 to-slate-400 p-4 text-center text-slate-900 shadow-inner">
            <Cpu className="mb-1 h-7 w-7 text-slate-700" />
            <div className="font-bold tracking-wide text-lg leading-tight text-slate-950">
              {chip.name}
            </div>
            <div className="mt-1 rounded bg-slate-900/15 px-2 py-0.5 font-mono-code text-xs font-bold text-slate-900">
              {chip.processNode} · {chip.cores}C
            </div>
            <div className="mt-2 font-mono-code text-[11px] font-semibold text-slate-800">
              {formatTransistors(chip.compile.metrics.transistors)} TRANSISTORS
            </div>
            <div className="mt-1 font-mono-code text-[10px] tracking-widest text-slate-700">
              {chip.serialCode}
            </div>
          </div>
        </div>
      </div>

      {/* Wafer & Cost Summary Card */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-3.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Wafer Yield
          </div>
          <p className="mt-1 font-mono-code text-lg font-bold text-emerald-700 dark:text-emerald-400">
            {chip.fabrication.yieldPercent.toFixed(1)}%
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {chip.fabrication.passingDies + chip.fabrication.goldenDies}/
            {chip.fabrication.totalDies} die sehat
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-3.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Award className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            Binning Tier
          </div>
          <p className="mt-1 text-sm font-bold text-amber-700 dark:text-amber-300 leading-tight">
            {chip.fabrication.binTier}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Quality factor: {chip.fabrication.binQualityFactor.toFixed(2)}x
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-3.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <DollarSign className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Biaya Produksi / Die
          </div>
          <p className="mt-1 font-mono-code text-lg font-bold text-slate-900 dark:text-slate-100">
            ${chip.fabrication.unitCostUsd.toFixed(2)}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {chip.compile.metrics.dieAreaMm2.toFixed(2)} mm² die area
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-3.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Layers className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            Metal Layers
          </div>
          <p className="mt-1 font-mono-code text-lg font-bold text-slate-900 dark:text-slate-100">
            {chip.fabrication.metalLayers}L Cu
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {chip.fabrication.defectDies} defect dies
          </p>
        </div>
      </div>
    </div>
  );
}
