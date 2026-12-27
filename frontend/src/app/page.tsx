"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  ClipboardCopy,
  Sparkles,
} from "lucide-react";
import { useChipWorkspace } from "@/context/ChipWorkspaceContext";
import { CodeEditor } from "@/components/studio/CodeEditor";
import { DieFloorplanCanvas } from "@/components/studio/DieFloorplanCanvas";
import { VerificationSuitePanel } from "@/components/studio/VerificationSuitePanel";
import { copyTextToClipboard } from "@/lib/aiSpec";

export default function StudioPage() {
  const router = useRouter();
  const {
    editorMode,
    compileResult,
    fabricateCurrent,
    isFabricating,
    aiManualMarkdown,
    aiManualVerilogMarkdown,
    showToast,
  } = useChipWorkspace();

  const handleFabricate = async () => {
    const chip = await fabricateCurrent();
    if (chip) {
      router.push("/fabricate");
    }
  };

  const handleCopyAiSpec = async () => {
    const manual =
      editorMode === "verilog" && aiManualVerilogMarkdown
        ? aiManualVerilogMarkdown
        : aiManualMarkdown;
    const ok = await copyTextToClipboard(manual);
    showToast(
      ok
        ? editorMode === "verilog"
          ? "Manual Advance Verilog-2001 disalin! Paste ke AI favoritmu."
          : "Buku Manual SiliconHDL disalin! Paste ke AI favoritmu."
        : "Gagal menyalin ke clipboard."
    );
  };

  return (
    <div className="space-y-6">
      {/* Studio Hero Strip */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-white via-sky-50/70 to-violet-50/70 dark:from-[#161d2b] dark:via-[#192234] dark:to-[#1e1b33] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 dark:border-sky-700/60 bg-sky-50 dark:bg-sky-900/30 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
            Tahap 1 · RTL Design & Pre-Silicon Verification Studio
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Rancang Chip dari SiliconHDL atau Verilog-2001
          </h1>
          <p className="max-w-2xl text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Pilih mode <strong>Guided</strong> untuk belajar atau{" "}
            <strong>Advance (Verilog-2001)</strong> untuk menulis RTL asli
            lengkap dengan waveform GTKWave, analisis timing STA, dan DRC/LVS
            sign-off.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-tour="ai-manual"
            onClick={handleCopyAiSpec}
            className="flex items-center gap-1.5 rounded-xl border border-violet-300 dark:border-violet-700/60 bg-violet-50 dark:bg-violet-900/30 px-3.5 py-2.5 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/50 transition"
          >
            <ClipboardCopy className="h-4 w-4" />
            Salin Manual {editorMode === "verilog" ? "Verilog" : "AI"}
          </button>

          <Link
            href="/handbook"
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1c2536] px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-400 transition"
          >
            <BookOpen className="h-4 w-4" />
            Tutorial
          </Link>

          <button
            type="button"
            data-tour="fabricate-cta"
            onClick={handleFabricate}
            disabled={!compileResult?.success || isFabricating}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110 transition disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            {isFabricating ? "Memproses Wafer..." : "Cetak dengan EUV"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <CodeEditor />
        </div>
        <div className="space-y-5 lg:col-span-6">
          <div data-tour="floorplan">
            <DieFloorplanCanvas compileResult={compileResult} />
          </div>
          <div data-tour="verification">
            <VerificationSuitePanel compileResult={compileResult} />
          </div>
        </div>
      </div>
    </div>
  );
}
