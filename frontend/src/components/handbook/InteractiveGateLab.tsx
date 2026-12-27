"use client";

import React, { useState } from "react";
import { Cpu } from "lucide-react";

export function InteractiveGateLab() {
  const [a, setA] = useState<0 | 1>(1);
  const [b, setB] = useState<0 | 1>(1);

  const xorOut = a ^ b;
  const andOut = a & b;
  const orOut = a | b;
  const nandOut = (a & b) ^ 1;

  const gates = [
    { name: "XOR (Sum)", tr: 8, val: xorOut, desc: "Output 1 jika A ≠ B (angka hasil tambah biner)" },
    { name: "AND (Carry)", tr: 6, val: andOut, desc: "Output 1 hanya jika A=1 dan B=1 (angka simpanan)" },
    { name: "OR", tr: 6, val: orOut, desc: "Output 1 jika minimal satu input bernilai 1" },
    { name: "NAND", tr: 4, val: nandOut, desc: "Gerbang universal (kebalikan AND)" },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Cpu className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            Lab Interaktif: Biner (0 & 1) → Half Adder
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Klik saklar input A dan B untuk melihat cara transistor menghitung{" "}
            <span className="font-mono-code font-semibold text-sky-700 dark:text-sky-300">
              {a} + {b} = {andOut}{xorOut}
            </span>{" "}
            (desimal: {a + b})
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setA((v) => (v === 1 ? 0 : 1))}
            className={`rounded-xl border px-4 py-2 font-mono-code text-sm font-bold transition ${
              a === 1
                ? "border-sky-400 dark:border-sky-500/70 bg-sky-50 dark:bg-sky-900/35 text-sky-800 dark:text-sky-200 shadow-xs"
                : "border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#0f141e] text-slate-500 dark:text-slate-400"
            }`}
          >
            Input A = {a}
          </button>
          <button
            type="button"
            onClick={() => setB((v) => (v === 1 ? 0 : 1))}
            className={`rounded-xl border px-4 py-2 font-mono-code text-sm font-bold transition ${
              b === 1
                ? "border-violet-400 dark:border-violet-500/70 bg-violet-50 dark:bg-violet-900/35 text-violet-800 dark:text-violet-200 shadow-xs"
                : "border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#0f141e] text-slate-500 dark:text-slate-400"
            }`}
          >
            Input B = {b}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {gates.map((g) => (
          <div
            key={g.name}
            className={`rounded-xl border p-3.5 transition ${
              g.val === 1
                ? "border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/35"
                : "border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111722]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-code text-xs font-bold text-slate-900 dark:text-slate-100">
                {g.name}
              </span>
              <span className="rounded bg-white dark:bg-[#1c2536] border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                {g.tr} Tr
              </span>
            </div>
            <div
              className={`mt-2 font-mono-code text-2xl font-bold ${
                g.val === 1
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-slate-400 dark:text-slate-500"
              }`}
            >
              {g.val === 1 ? "1 (ON)" : "0 (OFF)"}
            </div>
            <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
              {g.desc}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
