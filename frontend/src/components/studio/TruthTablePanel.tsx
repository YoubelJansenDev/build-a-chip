"use client";

import React from "react";
import { CheckCircle2, Flame, Gauge, Layers, Zap } from "lucide-react";
import type { CompileResult } from "@/lib/types";
import { formatTransistors } from "@/lib/api";

export function TruthTablePanel({
  compileResult,
}: {
  compileResult: CompileResult | null;
}) {
  if (!compileResult) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-500 shadow-sm">
        Hasil sintesis dan tabel kebenaran biner akan tampil setelah kode
        dikompilasi.
      </div>
    );
  }

  const m = compileResult.metrics;
  const vectors = compileResult.verification.vectors ?? [];

  return (
    <div className="space-y-4">
      {/* Synthesis Telemetry KPIs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Layers className="h-3.5 w-3.5 text-sky-600" />
            Transistors
          </div>
          <p className="mt-1 font-mono-code text-lg font-bold text-slate-900">
            {formatTransistors(m.transistors)}
          </p>
          <p className="text-[10px] text-slate-500">
            {m.gateCount} blok · {m.pipelineStages} stage
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Gauge className="h-3.5 w-3.5 text-violet-600" />
            Max Clock
          </div>
          <p className="mt-1 font-mono-code text-lg font-bold text-slate-900">
            {m.maxClockGHz.toFixed(2)}{" "}
            <span className="text-xs font-normal text-slate-500">GHz</span>
          </p>
          <p className="text-[10px] text-slate-500">
            Critical path: {m.criticalPathPs.toFixed(0)} ps
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Zap className="h-3.5 w-3.5 text-amber-600" />
            Est. TDP
          </div>
          <p className="mt-1 font-mono-code text-lg font-bold text-slate-900">
            {m.tdpWatts.toFixed(1)}{" "}
            <span className="text-xs font-normal text-slate-500">W</span>
          </p>
          <p className="text-[10px] text-slate-500">
            {compileResult.voltage.toFixed(2)}V · {compileResult.cores} core
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Flame className="h-3.5 w-3.5 text-rose-600" />
            Peak Temp
          </div>
          <p
            className={`mt-1 font-mono-code text-lg font-bold ${
              m.estPeakTempC > 92 ? "text-rose-600" : "text-emerald-700"
            }`}
          >
            {m.estPeakTempC.toFixed(1)}°C
          </p>
          <p className="text-[10px] text-slate-500">
            {m.estPeakTempC > 92 ? "Risiko throttling!" : "Thermal aman"}
          </p>
        </div>
      </div>

      {/* Critical Path Trace */}
      {m.criticalPath && m.criticalPath.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] shadow-xs">
          <span className="font-semibold text-slate-500 mr-2">
            Critical Path:
          </span>
          <span className="font-mono-code font-medium text-sky-700">
            {m.criticalPath.join(" → ")}
          </span>
        </div>
      )}

      {/* Binary Truth Table Verification */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <CheckCircle2
              className={`h-4 w-4 ${
                compileResult.verification.passed
                  ? "text-emerald-600"
                  : "text-rose-600"
              }`}
            />
            Verifikasi Tabel Kebenaran Biner (0 & 1)
          </div>
          <span className="text-[11px] text-slate-500">
            {vectors.length} test vector
          </span>
        </div>

        {vectors.length === 0 ? (
          <div className="p-4 text-xs text-slate-500">
            Perbaiki error kode untuk menjalankan uji sinyal biner.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono-code text-[11px]">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2">#</th>
                  {vectors[0].inputs.map((inp) => (
                    <th key={inp.name} className="px-3 py-2 text-sky-700">
                      IN: {inp.name}
                    </th>
                  ))}
                  {vectors[0].outputs.map((out) => (
                    <th key={out.name} className="px-3 py-2 text-emerald-700">
                      OUT: {out.name}
                    </th>
                  ))}
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vectors.map((v) => (
                  <tr key={v.index} className="hover:bg-slate-50">
                    <td className="px-3 py-1.5 text-slate-400">{v.index}</td>
                    {v.inputs.map((inp) => (
                      <td key={inp.name} className="px-3 py-1.5 text-slate-800">
                        {inp.binary}{" "}
                        <span className="text-slate-400">({inp.decimal})</span>
                      </td>
                    ))}
                    {v.outputs.map((out) => (
                      <td
                        key={out.name}
                        className="px-3 py-1.5 text-emerald-700 font-semibold"
                      >
                        {out.binary}{" "}
                        <span className="text-slate-400 font-normal">
                          ({out.decimal})
                        </span>
                      </td>
                    ))}
                    <td className="px-3 py-1.5">
                      <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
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
    </div>
  );
}
