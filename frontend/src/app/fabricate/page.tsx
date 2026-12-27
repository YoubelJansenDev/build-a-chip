"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Gauge, Sparkles } from "lucide-react";
import { useChipWorkspace } from "@/context/ChipWorkspaceContext";
import { EuvLithographyCanvas } from "@/components/fabricate/EuvLithographyCanvas";
import { ChipPackageCard } from "@/components/fabricate/ChipPackageCard";

export default function FabricatePage() {
  const router = useRouter();
  const { activeChip, fabricateCurrent, isFabricating, compileResult } =
    useChipWorkspace();

  if (!activeChip) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-12 text-center shadow-sm">
        <Sparkles className="h-10 w-10 text-violet-600 dark:text-violet-400 mb-3" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Belum Ada Chip yang Dicetak
        </h1>
        <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Kompilasi desain SiliconHDL atau Verilog Anda terlebih dahulu, lalu
          tekan cetak untuk menyaksikan animasi litografi EUV 13.5nm, etching
          lapisan logam, peta yield wafer, dan laser engraving fisik.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1c2536] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-400"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Studio
          </Link>
          <button
            type="button"
            disabled={!compileResult?.success || isFabricating}
            onClick={async () => {
              await fabricateCurrent();
            }}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            {isFabricating ? "Mencetak Wafer..." : "Cetak Chip Aktif Sekarang"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-violet-50 via-white to-sky-50 dark:from-[#1b1831] dark:via-[#161d2b] dark:to-[#132232] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 dark:border-violet-700/60 bg-violet-50 dark:bg-violet-900/30 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
            Tahap 2 · EUV Lithography & Packaging Lab
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100 sm:text-2xl">
            Fabrikasi Wafer: {activeChip.name}
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Serial{" "}
            <span className="font-mono-code font-semibold text-sky-700 dark:text-sky-300">
              {activeChip.serialCode}
            </span>{" "}
            · {activeChip.fabrication.lithographyType} · Yield{" "}
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {activeChip.fabrication.yieldPercent.toFixed(1)}%
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1c2536] px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-400"
          >
            <ArrowLeft className="h-4 w-4" />
            Edit Kode
          </Link>
          <button
            type="button"
            onClick={() => router.push("/benchmark")}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-sky-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110 transition"
          >
            <Gauge className="h-4 w-4" />
            Lanjut ke Benchmark Lab
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <EuvLithographyCanvas chip={activeChip} />
        </div>
        <div className="lg:col-span-4">
          <ChipPackageCard chip={activeChip} />
        </div>
      </div>
    </div>
  );
}
