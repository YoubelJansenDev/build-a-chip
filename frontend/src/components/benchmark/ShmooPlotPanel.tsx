"use client";

import React, { useState } from "react";
import { Activity, CheckCircle2, ShieldAlert, Thermometer, Zap } from "lucide-react";
import type { ATEResult, ShmooCell } from "@/lib/types";

export function ShmooPlotPanel({ ate }: { ate?: ATEResult }) {
  const [hovered, setHovered] = useState<ShmooCell | null>(null);

  if (!ate || !ate.shmoo || !ate.shmoo.grid || ate.shmoo.grid.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111722] p-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Chip lama ini dicetak sebelum fitur ATE & Shmoo Plot diaktifkan. Cetak
        ulang chip di Studio untuk melihat hasil karakterisasi silicon ATE
        lengkap.
      </div>
    );
  }

  const { shmoo, tests } = ate;

  const cellStyle = (status: string) => {
    switch (status) {
      case "pass":
        return "bg-emerald-500/80 hover:bg-emerald-400 text-white";
      case "marginal":
        return "bg-amber-400/90 hover:bg-amber-300 text-slate-950";
      case "fail_thermal":
        return "bg-rose-500/85 hover:bg-rose-400 text-white";
      default:
        return "bg-slate-300 dark:bg-slate-700/80 hover:bg-slate-400 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300";
    }
  };

  return (
    <div className="space-y-4">
      {/* Top ATE KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111722] p-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            ATE Status
          </div>
          <div
            className={`mt-1 flex items-center gap-1.5 font-bold ${
              ate.overallPass
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {ate.overallPass ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <ShieldAlert className="h-4 w-4" />
            )}
            {ate.overallPass ? "PASS (Shippable)" : "FAIL"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111722] p-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            ATPG Fault Coverage
          </div>
          <div className="mt-1 font-mono-code text-base font-bold text-sky-700 dark:text-sky-300">
            {ate.faultCoveragePct.toFixed(2)}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111722] p-3">
          <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <Zap className="h-3 w-3 text-amber-500" />
            Vmin (Min Voltage)
          </div>
          <div className="mt-1 font-mono-code text-base font-bold text-slate-900 dark:text-slate-100">
            {ate.vminV.toFixed(2)} V
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111722] p-3">
          <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <Activity className="h-3 w-3 text-violet-500" />
            IDDQ Leakage
          </div>
          <div className="mt-1 font-mono-code text-base font-bold text-slate-900 dark:text-slate-100">
            {ate.iddqMa.toFixed(2)} mA
          </div>
        </div>
      </div>

      {/* Interactive 7x8 Voltage vs Frequency Shmoo Plot */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#111722] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Shmoo Plot (Voltage vs Frequency Corner Sweep)
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Hover sel untuk melihat estimasi suhu & daya pada setiap kombinasi
              Vdd/Clock. Lingkaran menandakan titik nominal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
            <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> PASS
            </span>
            <span className="flex items-center gap-1 text-amber-700 dark:text-amber-300">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> MARGINAL
            </span>
            <span className="flex items-center gap-1 text-slate-600 dark:text-slate-400">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-400 dark:bg-slate-600" /> TIMING
            </span>
            <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> THERMAL
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-1 font-mono-code text-[10px]">
            <thead>
              <tr>
                <th className="w-16 text-left text-slate-500 dark:text-slate-400">
                  Vdd \ GHz
                </th>
                {shmoo.frequencies.map((f, ci) => (
                  <th
                    key={ci}
                    className="text-center font-semibold text-slate-600 dark:text-slate-300 pb-1"
                  >
                    {f.toFixed(2)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shmoo.grid.map((row, ri) => (
                <tr key={ri}>
                  <td className="font-semibold text-slate-700 dark:text-slate-300 pr-2">
                    {shmoo.voltages[ri].toFixed(2)}V
                  </td>
                  {row.map((cell, ci) => (
                    <td key={ci}>
                      <button
                        type="button"
                        onMouseEnter={() => setHovered(cell)}
                        onMouseLeave={() => setHovered(null)}
                        className={`flex h-7 w-full items-center justify-center rounded-md text-[10px] font-bold transition ${cellStyle(
                          cell.status
                        )} ${
                          cell.isNominal
                            ? "ring-2 ring-slate-900 dark:ring-white ring-offset-1 ring-offset-slate-50 dark:ring-offset-[#111722]"
                            : ""
                        }`}
                      >
                        {cell.status === "pass"
                          ? "P"
                          : cell.status === "marginal"
                          ? "M"
                          : cell.status === "fail_thermal"
                          ? "T"
                          : "X"}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex min-h-[24px] flex-wrap items-center justify-between gap-2 text-[11px] font-mono-code text-slate-600 dark:text-slate-300">
          {hovered ? (
            <>
              <span>
                Vdd: <strong>{hovered.voltageV.toFixed(2)}V</strong> · Clock:{" "}
                <strong>{hovered.clockGhz.toFixed(2)} GHz</strong> · Status:{" "}
                <strong className="uppercase">{hovered.status.replace("_", " ")}</strong>
              </span>
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <Thermometer className="h-3.5 w-3.5 text-rose-500" />
                  {hovered.estTempC.toFixed(1)}°C
                </span>
                <span>{hovered.estPowerW.toFixed(1)}W</span>
              </span>
            </>
          ) : (
            <span className="font-sans text-slate-500 dark:text-slate-400">
              Fmax @ Nominal Vdd:{" "}
              <strong className="font-mono-code text-emerald-700 dark:text-emerald-400">
                {shmoo.fmaxAtNomGhz.toFixed(2)} GHz
              </strong>{" "}
              · Arahkan kursor ke kotak Shmoo untuk detail sudut operasi.
            </span>
          )}
        </div>
      </div>

      {/* ATE Production Testbench Console */}
      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f141e]">
        <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161d2b] px-3 py-2 text-[11px] font-bold text-slate-900 dark:text-slate-100">
          ATE Production Testbench Log (Post-Silicon Bring-Up)
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono-code text-[11px]">
          {tests.map((t) => (
            <div
              key={t.code}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-[#161d2b]/70"
            >
              <div className="flex items-center gap-2 min-w-[200px]">
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                    t.status === "PASS"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : t.status === "WARN"
                      ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-300"
                      : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-700/60 dark:bg-rose-950/50 dark:text-rose-300"
                  }`}
                >
                  {t.status}
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {t.code}
                </span>
                <span className="hidden font-sans text-slate-500 dark:text-slate-400 md:inline">
                  — {t.name}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="text-sky-700 dark:text-sky-300 font-semibold">
                  {t.measured}
                </span>
                <span className="text-slate-400">({t.limit})</span>
                <span className="text-slate-500 dark:text-slate-500 w-10 text-right">
                  {t.durationMs}ms
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
