"use client";

import React, { useState } from "react";
import {
  Activity,
  CheckCircle2,
  Flame,
  Gauge,
  Layers,
  ShieldCheck,
  Table2,
  Zap,
} from "lucide-react";
import type { CompileResult } from "@/lib/types";
import { formatTransistors } from "@/lib/api";
import { TimingWaveformCanvas } from "./TimingWaveformCanvas";

type VerifTab = "waveform" | "sta" | "truth";

export function VerificationSuitePanel({
  compileResult,
}: {
  compileResult: CompileResult | null;
}) {
  const [tab, setTab] = useState<VerifTab>("waveform");

  if (!compileResult) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-5 text-xs text-slate-500 dark:text-slate-400 shadow-sm">
        Hasil sintesis, Timing Waveform (GTKWave), STA, dan DRC sign-off akan
        tampil setelah kode dikompilasi.
      </div>
    );
  }

  const m = compileResult.metrics;
  const vectors = compileResult.verification.vectors ?? [];
  const sta = compileResult.sta;
  const signoff = compileResult.signoff ?? [];

  return (
    <div className="space-y-4">
      {/* Synthesis Telemetry KPIs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-3 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Layers className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Transistors
          </div>
          <p className="mt-1 font-mono-code text-lg font-bold text-slate-900 dark:text-slate-100">
            {formatTransistors(m.transistors)}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {m.gateCount} blok · {m.pipelineStages} stage
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-3 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Gauge className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            Max Clock
          </div>
          <p className="mt-1 font-mono-code text-lg font-bold text-slate-900 dark:text-slate-100">
            {m.maxClockGHz.toFixed(2)}{" "}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              GHz
            </span>
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Critical path: {m.criticalPathPs.toFixed(0)} ps
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-3 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Zap className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            Est. TDP
          </div>
          <p className="mt-1 font-mono-code text-lg font-bold text-slate-900 dark:text-slate-100">
            {m.tdpWatts.toFixed(1)}{" "}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              W
            </span>
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {compileResult.voltage.toFixed(2)}V · {compileResult.cores} core
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-3 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Flame className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            Peak Temp
          </div>
          <p
            className={`mt-1 font-mono-code text-lg font-bold ${
              m.estPeakTempC > 92
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-700 dark:text-emerald-400"
            }`}
          >
            {m.estPeakTempC.toFixed(1)}°C
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {m.estPeakTempC > 92 ? "Risiko throttling!" : "Thermal aman"}
          </p>
        </div>
      </div>

      {/* Critical Path Trace */}
      {m.criticalPath && m.criticalPath.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] px-3 py-2 text-[11px] shadow-xs">
          <span className="font-semibold text-slate-500 dark:text-slate-400 mr-2">
            Critical Path:
          </span>
          <span className="font-mono-code font-medium text-sky-700 dark:text-sky-300">
            {m.criticalPath.join(" → ")}
          </span>
        </div>
      )}

      {/* Pre-Silicon Verification Suite Tabs */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] overflow-hidden shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121826] px-3 py-2">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: "waveform" as VerifTab, label: "Timing Waveform", icon: Activity },
              { id: "sta" as VerifTab, label: "STA & DRC Sign-Off", icon: ShieldCheck },
              { id: "truth" as VerifTab, label: "Truth Table", icon: Table2 },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? "bg-white dark:bg-[#1c2536] text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-700/60 shadow-xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
          <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {compileResult.verification.passed ? "RTL Verified" : "Check Errors"}
          </span>
        </div>

        {/* Tab 1: GTKWave Timing Waveform */}
        {tab === "waveform" && (
          <TimingWaveformCanvas waveform={compileResult.waveform} />
        )}

        {/* Tab 2: STA Timing & DRC/LVS Sign-Off */}
        {tab === "sta" && (
          <div className="space-y-4 p-4">
            {sta && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono-code text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f141e] p-2.5">
                  <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">
                    Target Period
                  </div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    {sta.targetPeriodPs.toFixed(1)} ps
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f141e] p-2.5">
                  <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">
                    Setup Slack (WNS)
                  </div>
                  <div
                    className={`font-bold ${
                      sta.setupSlackPs >= 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {sta.setupSlackPs >= 0 ? "+" : ""}
                    {sta.setupSlackPs.toFixed(1)} ps
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f141e] p-2.5">
                  <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">
                    Hold Slack
                  </div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400">
                    +{sta.holdSlackPs.toFixed(1)} ps
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f141e] p-2.5">
                  <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">
                    Fmax Estimate
                  </div>
                  <div className="font-bold text-sky-700 dark:text-sky-300">
                    {sta.fmaxGHz.toFixed(2)} GHz
                  </div>
                </div>
              </div>
            )}

            {/* DRC / LVS / ERC / STA / IR-DROP / SIM Sign-Off Cards */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {signoff.map((chk) => {
                const badge =
                  chk.status === "PASS"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/60"
                    : chk.status === "WARN"
                    ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/60"
                    : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/60";
                return (
                  <div
                    key={chk.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#111722] p-2.5 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        [{chk.category}] {chk.name}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono-code text-[10px] font-bold ${badge}`}
                      >
                        {chk.status}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-400">
                      {chk.detail}
                    </p>
                  </div>
                );
              })}
            </div>

            {sta && sta.pathStages.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700/80">
                <table className="w-full text-left font-mono-code text-[11px]">
                  <thead className="bg-slate-50 dark:bg-[#0f141e] text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-1.5">Stage / Cell</th>
                      <th className="px-3 py-1.5 text-right">Incr (ps)</th>
                      <th className="px-3 py-1.5 text-right">Arrival (ps)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sta.pathStages.map((s, i) => (
                      <tr key={i}>
                        <td className="px-3 py-1 text-slate-800 dark:text-slate-200">
                          {s.node}
                        </td>
                        <td className="px-3 py-1 text-right text-sky-700 dark:text-sky-300">
                          +{s.delayPs.toFixed(1)}
                        </td>
                        <td className="px-3 py-1 text-right font-semibold text-slate-900 dark:text-slate-100">
                          {s.cumulativePs.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Binary Truth Table */}
        {tab === "truth" && (
          <div>
            {vectors.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                Perbaiki error kode untuk menjalankan uji sinyal biner.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono-code text-[11px]">
                  <thead className="bg-slate-50 dark:bg-[#0f141e] text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      {vectors[0].inputs.map((inp) => (
                        <th
                          key={inp.name}
                          className="px-3 py-2 text-sky-700 dark:text-sky-300"
                        >
                          IN: {inp.name}
                        </th>
                      ))}
                      {vectors[0].outputs.map((out) => (
                        <th
                          key={out.name}
                          className="px-3 py-2 text-emerald-700 dark:text-emerald-300"
                        >
                          OUT: {out.name}
                        </th>
                      ))}
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {vectors.map((v) => (
                      <tr
                        key={v.index}
                        className="hover:bg-slate-50 dark:hover:bg-[#1c2536]/60"
                      >
                        <td className="px-3 py-1.5 text-slate-400">{v.index}</td>
                        {v.inputs.map((inp) => (
                          <td
                            key={inp.name}
                            className="px-3 py-1.5 text-slate-800 dark:text-slate-200"
                          >
                            {inp.binary}{" "}
                            <span className="text-slate-400">
                              ({inp.decimal})
                            </span>
                          </td>
                        ))}
                        {v.outputs.map((out) => (
                          <td
                            key={out.name}
                            className="px-3 py-1.5 text-emerald-700 dark:text-emerald-300 font-semibold"
                          >
                            {out.binary}{" "}
                            <span className="text-slate-400 font-normal">
                              ({out.decimal})
                            </span>
                          </td>
                        ))}
                        <td className="px-3 py-1.5">
                          <span className="rounded border border-emerald-200 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            PASS
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
