"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  ClipboardCopy,
  Code2,
  Cpu,
  Sparkles,
} from "lucide-react";
import { useChipWorkspace } from "@/context/ChipWorkspaceContext";
import { InteractiveGateLab } from "@/components/handbook/InteractiveGateLab";
import {
  AI_PROMPT_TEMPLATES,
  VERILOG_PROMPT_TEMPLATES,
  copyTextToClipboard,
} from "@/lib/aiSpec";

type TabId = "learn" | "catalog" | "ai";
type ManualLang = "siliconhdl" | "verilog";

export default function HandbookPage() {
  const router = useRouter();
  const {
    presets,
    nodeSpecs,
    componentCatalog,
    aiManualMarkdown,
    aiManualVerilogMarkdown,
    loadPresetById,
    showToast,
  } = useChipWorkspace();

  const [tab, setTab] = useState<TabId>("ai");
  const [manualLang, setManualLang] = useState<ManualLang>("siliconhdl");

  const activeManual =
    manualLang === "verilog" && aiManualVerilogMarkdown
      ? aiManualVerilogMarkdown
      : aiManualMarkdown;

  const activeTemplates =
    manualLang === "verilog" ? VERILOG_PROMPT_TEMPLATES : AI_PROMPT_TEMPLATES;

  const copyManual = async () => {
    const ok = await copyTextToClipboard(activeManual);
    showToast(
      ok
        ? manualLang === "verilog"
          ? "Manual Advance Verilog-2001 disalin! Paste ke AI favoritmu."
          : "Manual SiliconHDL lengkap disalin! Paste ke AI favoritmu."
        : "Gagal menyalin."
    );
  };

  const copyFullPrompt = async (goal: string) => {
    const combined = `${activeManual}\n---\n\n## Tugas Desain Anda\n${goal}`;
    const ok = await copyTextToClipboard(combined);
    showToast(
      ok
        ? "Manual + Prompt tujuan disalin! Langsung paste ke AI favoritmu."
        : "Gagal menyalin."
    );
  };

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-white via-violet-50/70 to-sky-50/70 dark:from-[#161d2b] dark:via-[#1c1833] dark:to-[#132232] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 dark:border-violet-700/60 bg-violet-50 dark:bg-violet-900/30 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
            Tahap 4 · Buku Tutorial & AI Prompt Kit
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100 sm:text-2xl">
            Pelajari Cara Kerja Chip atau Ajak AI Merancangnya
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Tersedia buku manual 1-klik untuk <strong>SiliconHDL</strong>{" "}
            (Guided) maupun <strong>Verilog-2001</strong> (Advance RTL).
          </p>
        </div>

        <button
          type="button"
          onClick={copyManual}
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-sky-600 px-4 py-3 text-xs font-bold text-white shadow-sm hover:brightness-110 transition shrink-0"
        >
          <ClipboardCopy className="h-4 w-4" />
          Salin Manual {manualLang === "verilog" ? "Verilog-2001" : "SiliconHDL"}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "ai" as TabId, label: "Kit Prompt untuk AI (Copy 1-Klik)", icon: Sparkles },
          { id: "learn" as TabId, label: "Belajar Dasar Chip (Interaktif)", icon: BookOpen },
          { id: "catalog" as TabId, label: "Kamus Komponen & Node nm", icon: Cpu },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                active
                  ? "border-sky-400 dark:border-sky-600/70 bg-sky-50 dark:bg-sky-900/35 text-sky-800 dark:text-sky-200 shadow-xs"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB: AI PROMPT KIT */}
      {tab === "ai" && (
        <div className="space-y-5">
          {/* Language Switcher for AI Manual */}
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0f141e] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setManualLang("siliconhdl")}
              className={`rounded-lg px-4 py-1.5 transition ${
                manualLang === "siliconhdl"
                  ? "bg-white dark:bg-[#1c2536] text-sky-700 dark:text-sky-300 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              Guided: SiliconHDL
            </button>
            <button
              type="button"
              onClick={() => setManualLang("verilog")}
              className={`rounded-lg px-4 py-1.5 transition ${
                manualLang === "verilog"
                  ? "bg-white dark:bg-[#1c2536] text-violet-700 dark:text-violet-300 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              Advance: Verilog-2001 RTL
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {activeTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {tpl.title}
                    </h3>
                    <span className="rounded bg-violet-100 dark:bg-violet-900/40 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                      {tpl.badge}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                    {tpl.description}
                  </p>
                  <div className="mt-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111722] p-3 text-[11px] text-slate-800 dark:text-slate-200 leading-relaxed">
                    “{tpl.goal}”
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyFullPrompt(tpl.goal)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-sky-300 dark:border-sky-700/60 bg-sky-50 dark:bg-sky-900/30 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 transition"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Salin Manual + Prompt Ini
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] overflow-hidden shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121826] px-4 py-3">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Isi Lengkap Buku Manual AI (
                {manualLang === "verilog" ? "Verilog-2001 Spec" : "SiliconHDL Spec"})
              </span>
              <button
                type="button"
                onClick={copyManual}
                className="flex items-center gap-1.5 rounded-lg border border-violet-300 dark:border-violet-700/60 bg-violet-50 dark:bg-violet-900/30 px-3 py-1 text-[11px] font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/50"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                Copy Raw Markdown
              </button>
            </div>
            <pre className="max-h-[420px] overflow-auto bg-slate-50/50 dark:bg-[#111722] p-4 font-mono-code text-xs leading-6 text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
              {activeManual || "Memuat spesifikasi dari backend Go..."}
            </pre>
          </div>
        </div>
      )}

      {/* TAB: LEARN BASICS */}
      {tab === "learn" && (
        <div className="space-y-5">
          <InteractiveGateLab />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-5 shadow-sm">
              <span className="text-[11px] font-bold uppercase text-sky-600 dark:text-sky-400">
                Konsep 1
              </span>
              <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                Dari Verilog Asli ke Transistor
              </h3>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Insinyur menulis RTL (<strong className="text-slate-900 dark:text-white">Verilog-2001</strong>)
                lalu disintesis menjadi gerbang logika, diuji dengan{" "}
                <strong className="text-sky-700 dark:text-sky-300">Timing Waveform</strong>{" "}
                dan <strong className="text-violet-700 dark:text-violet-300">STA</strong>{" "}
                sebelum dicetak ke wafer silikon.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-5 shadow-sm">
              <span className="text-[11px] font-bold uppercase text-violet-600 dark:text-violet-400">
                Konsep 2
              </span>
              <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                Rahasia GHz Tinggi: Pipeline (reg)
              </h3>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Menyisipkan <code className="rounded bg-violet-50 dark:bg-violet-950/60 px-1 text-violet-700 dark:text-violet-300">reg</code>{" "}
                (flip-flop di dalam <code className="rounded bg-slate-100 dark:bg-slate-800 px-1">always @(posedge clk)</code>) memotong
                critical path sehingga Setup Slack positif & GHz melonjak.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-5 shadow-sm">
              <span className="text-[11px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                Konsep 3
              </span>
              <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                Uji Post-Silicon: ATE & Shmoo Plot
              </h3>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Setelah dicetak, chip masuk mesin ATE untuk cek kebocoran{" "}
                <strong>IDDQ</strong>, scan-chain <strong>ATPG</strong>,{" "}
                <strong>MBIST</strong>, dan sapuan <strong>Shmoo Plot</strong>{" "}
                (Voltage vs Frequency) untuk menentukan Vmin dan Fmax.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
              Semua Preset Siap Dicoba di Studio (Guided & Advance Verilog)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {presets.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111722] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {p.name}
                      </span>
                      <div className="flex items-center gap-1">
                        {p.language === "verilog" && (
                          <span className="rounded bg-violet-100 dark:bg-violet-900/40 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                            .v
                          </span>
                        )}
                        <span className="rounded bg-sky-100 dark:bg-sky-900/40 px-1.5 py-0.5 font-mono-code text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                          {p.node}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                      {p.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      loadPresetById(p.id);
                      router.push("/");
                    }}
                    className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1c2536] py-1.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:border-sky-400"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Buka di Studio
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: CATALOG */}
      {tab === "catalog" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] overflow-hidden shadow-sm">
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121826] px-4 py-3 text-xs font-bold text-slate-900 dark:text-slate-100">
              Tabel Fisika Process Node (DUV → EUV → High-NA EUV)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0f141e] text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Node</th>
                    <th className="px-4 py-2.5">Litografi</th>
                    <th className="px-4 py-2.5">Speed</th>
                    <th className="px-4 py-2.5">Density</th>
                    <th className="px-4 py-2.5">Power</th>
                    <th className="px-4 py-2.5">Layers</th>
                    <th className="px-4 py-2.5">$/mm²</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono-code">
                  {nodeSpecs.map((n) => (
                    <tr
                      key={n.name}
                      className="hover:bg-slate-50 dark:hover:bg-[#1c2536]/60"
                    >
                      <td className="px-4 py-2 font-bold text-violet-700 dark:text-violet-300">
                        {n.name}
                      </td>
                      <td className="px-4 py-2 font-sans text-slate-700 dark:text-slate-300">
                        {n.lithography}
                      </td>
                      <td className="px-4 py-2 text-sky-700 dark:text-sky-300">
                        {n.speedFactor.toFixed(2)}x
                      </td>
                      <td className="px-4 py-2 text-slate-800 dark:text-slate-200">
                        {n.densityMTrMm2} MTr/mm²
                      </td>
                      <td className="px-4 py-2 text-emerald-700 dark:text-emerald-400">
                        {n.powerFactor.toFixed(2)}x
                      </td>
                      <td className="px-4 py-2 text-slate-700 dark:text-slate-300">
                        {n.metalLayers}L
                      </td>
                      <td className="px-4 py-2 text-amber-700 dark:text-amber-300">
                        ${n.costPerMm2.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] overflow-hidden shadow-sm">
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121826] px-4 py-3 text-xs font-bold text-slate-900 dark:text-slate-100">
              Kamus Operator & Hard-IP Macro
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0f141e] text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Operator</th>
                    <th className="px-4 py-2.5">Kategori</th>
                    <th className="px-4 py-2.5">Delay</th>
                    <th className="px-4 py-2.5">Tr/bit</th>
                    <th className="px-4 py-2.5">Cocok Untuk</th>
                    <th className="px-4 py-2.5">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {componentCatalog.map((c) => (
                    <tr
                      key={c.op}
                      className="hover:bg-slate-50 dark:hover:bg-[#1c2536]/60"
                    >
                      <td className="px-4 py-2 font-mono-code font-bold text-slate-900 dark:text-slate-100">
                        <span
                          className="mr-2 inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: c.color }}
                        />
                        {c.op}
                      </td>
                      <td className="px-4 py-2 uppercase text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        {c.category}
                      </td>
                      <td className="px-4 py-2 font-mono-code text-sky-700 dark:text-sky-300">
                        {c.delayPs} ps
                      </td>
                      <td className="px-4 py-2 font-mono-code text-slate-700 dark:text-slate-300">
                        {c.logicTrPerBit}
                      </td>
                      <td className="px-4 py-2 font-medium text-emerald-700 dark:text-emerald-400">
                        {c.bestFor}
                      </td>
                      <td className="px-4 py-2 text-slate-600 dark:text-slate-300">
                        {c.description}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
