"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Play,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useChipWorkspace } from "@/context/ChipWorkspaceContext";
import { buildErrorReportForAI, copyTextToClipboard } from "@/lib/aiSpec";

const QUICK_NODES = ["28nm", "14nm", "7nm", "5nm", "3nm", "2nm"];

export function CodeEditor() {
  const {
    editorMode,
    switchEditorMode,
    code,
    setCode,
    presets,
    loadPresetById,
    compileNow,
    isCompiling,
    compileResult,
    compileError,
    aiManualMarkdown,
    aiManualVerilogMarkdown,
    showToast,
  } = useChipWorkspace();

  const lines = useMemo(() => code.split("\n"), [code]);
  const diagnostics = compileResult?.diagnostics ?? [];
  const errors = diagnostics.filter((d) => d.severity === "error");

  const activeNode = useMemo(() => {
    const mShdl = code.match(/node\s*:\s*([0-9]+nm)/i);
    if (mShdl) return mShdl[1].toLowerCase();
    const mVer = code.match(/node\s*=\s*"([0-9]+nm)"/i);
    if (mVer) return mVer[1].toLowerCase();
    const mDir = code.match(/@node\s+([0-9]+nm)/i);
    if (mDir) return mDir[1].toLowerCase();
    return compileResult?.node || "3nm";
  }, [code, compileResult?.node]);

  const guidedPresets = useMemo(
    () => presets.filter((p) => p.language !== "verilog"),
    [presets]
  );
  const verilogPresets = useMemo(
    () => presets.filter((p) => p.language === "verilog"),
    [presets]
  );

  const handleQuickNode = (node: string) => {
    let next = code;
    if (editorMode === "verilog" || /\bmodule\s+[a-zA-Z_]/.test(code)) {
      if (/node\s*=\s*"[0-9]+nm"/i.test(code)) {
        next = code.replace(/node\s*=\s*"[0-9]+nm"/i, `node = "${node}"`);
      } else if (/@node\s+[0-9]+nm/i.test(code)) {
        next = code.replace(/@node\s+[0-9]+nm/i, `@node ${node}`);
      } else {
        next = `(* node = "${node}", cores = 8 *)\n${code}`;
      }
    } else {
      if (/node\s*:\s*[0-9]+nm\s*;?/i.test(code)) {
        next = code.replace(/node\s*:\s*[0-9]+nm/i, `node: ${node}`);
      } else {
        next = code.replace(/\{/, `{\n  node: ${node};`);
      }
    }
    setCode(next);
    void compileNow(next);
  };

  const handleCopyError = async () => {
    const manual =
      editorMode === "verilog" && aiManualVerilogMarkdown
        ? aiManualVerilogMarkdown
        : aiManualMarkdown;
    const report = buildErrorReportForAI(code, diagnostics, manual);
    const ok = await copyTextToClipboard(report);
    showToast(
      ok
        ? "Laporan error + manual disalin! Paste ke ChatGPT/Gemini/Claude."
        : "Gagal menyalin ke clipboard."
    );
  };

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] shadow-sm overflow-hidden transition-colors">
      {/* Mode Switcher + Toolbar */}
      <div
        data-tour="mode-preset"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121826] px-4 py-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          {/* Guided / Advance Toggle */}
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-200/70 dark:bg-[#0f141e] p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => switchEditorMode("siliconhdl")}
              className={`rounded-md px-2.5 py-1 transition ${
                editorMode === "siliconhdl"
                  ? "bg-white dark:bg-[#1c2536] text-sky-700 dark:text-sky-300 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              Guided (SiliconHDL)
            </button>
            <button
              type="button"
              onClick={() => switchEditorMode("verilog")}
              className={`rounded-md px-2.5 py-1 transition ${
                editorMode === "verilog"
                  ? "bg-white dark:bg-[#1c2536] text-violet-700 dark:text-violet-300 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              Advance (Verilog-2001)
            </button>
          </div>

          <select
            aria-label="Pilih Preset Chip"
            onChange={(e) => {
              if (e.target.value) loadPresetById(e.target.value);
            }}
            defaultValue=""
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f141e] px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="" disabled>
              Muat Preset...
            </option>
            {guidedPresets.length > 0 && (
              <optgroup label="Guided — SiliconHDL">
                {guidedPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.node})
                  </option>
                ))}
              </optgroup>
            )}
            {verilogPresets.length > 0 && (
              <optgroup label="Advance — Verilog-2001 RTL">
                {verilogPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.node})
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        <button
          type="button"
          onClick={() => void compileNow()}
          disabled={isCompiling}
          className="flex items-center gap-1.5 rounded-lg border border-sky-300 dark:border-sky-600/60 bg-sky-50 dark:bg-sky-900/30 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 transition disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          {isCompiling ? "Sintesis..." : "Compile & STA"}
        </button>
      </div>

      {/* Quick Process Node Selector */}
      <div
        data-tour="node-bar"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#131a27] px-4 py-2"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-violet-600 dark:text-violet-400" />
            Node:
          </span>
          {QUICK_NODES.map((n) => {
            const isActive = activeNode === n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => handleQuickNode(n)}
                className={`rounded-md px-2 py-0.5 font-mono-code text-[11px] font-semibold transition ${
                  isActive
                    ? "bg-violet-100 dark:bg-violet-900/50 text-violet-800 dark:text-violet-200 border border-violet-300 dark:border-violet-500/60 shadow-xs"
                    : "bg-white dark:bg-[#0f141e] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:border-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>
        <span className="font-mono-code text-[10px] font-semibold text-slate-500 dark:text-slate-400">
          {editorMode === "verilog" ? "module.v (Verilog-2001)" : "chip.shdl"}
        </span>
      </div>

      {/* Line-numbered Editor */}
      <div className="relative flex min-h-[380px] max-h-[520px] overflow-auto bg-white dark:bg-[#111722]">
        <div
          aria-hidden="true"
          className="select-none border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0e141e] px-3 py-3 text-right font-mono-code text-xs leading-6 text-slate-400 dark:text-slate-500"
        >
          {lines.map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          spellCheck={false}
          aria-label="HDL Code Editor"
          className="flex-1 resize-none bg-transparent p-3 font-mono-code text-xs leading-6 text-slate-800 dark:text-slate-100 focus:outline-none whitespace-pre overflow-x-auto"
          style={{ minHeight: "380px" }}
        />
      </div>

      {/* Compiler Diagnostics Bar */}
      <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121826] px-4 py-3">
        {compileError ? (
          <div className="flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Koneksi Engine Gagal</p>
              <p className="text-rose-600 dark:text-rose-300/80">{compileError}</p>
            </div>
          </div>
        ) : errors.length > 0 ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <XCircle className="h-4 w-4" />
                {errors.length} Error ditemukan
              </div>
              <button
                type="button"
                onClick={handleCopyError}
                className="flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                Salin Laporan Error untuk AI
              </button>
            </div>
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {diagnostics.map((d, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-1.5 text-[11px]"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code font-bold text-rose-700 dark:text-rose-300">
                      L{d.line}
                    </span>
                    <span className="text-rose-900 dark:text-rose-100">
                      {d.message}
                    </span>
                  </div>
                  {d.hint && (
                    <p className="mt-0.5 text-rose-700 dark:text-rose-300/80">
                      💡 {d.hint}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : compileResult?.success ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="font-medium">
                {compileResult.language === "verilog" ? "Verilog-2001" : "SiliconHDL"} lolos!{" "}
                {compileResult.verification.summary}
              </span>
            </div>
            {diagnostics.length > 0 && (
              <span className="flex items-center gap-1 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                {diagnostics.length} peringatan
              </span>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Menunggu kompilasi & sintesis RTL...
          </p>
        )}
      </div>
    </div>
  );
}
