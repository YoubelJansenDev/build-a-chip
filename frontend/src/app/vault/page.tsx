"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  Code2,
  Gauge,
  Sparkles,
  Trash2,
  Trophy,
} from "lucide-react";
import { useChipWorkspace } from "@/context/ChipWorkspaceContext";
import { api, formatTransistors } from "@/lib/api";

export default function VaultPage() {
  const router = useRouter();
  const { chips, setActiveChip, loadChipIntoStudio, deleteChipById, showToast, health } =
    useChipWorkspace();
  const [nodeFilter, setNodeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("overall");

  const filtered = useMemo(() => {
    let list = [...chips];
    if (nodeFilter !== "all") {
      list = list.filter((c) => c.processNode === nodeFilter);
    }
    list.sort((a, b) => {
      if (sortBy === "overall") return b.overallScore - a.overallScore;
      return (b.scores?.[sortBy] ?? 0) - (a.scores?.[sortBy] ?? 0);
    });
    return list;
  }, [chips, nodeFilter, sortBy]);

  const openChipForPage = async (id: string, path: string) => {
    try {
      const full = await api.getChip(id);
      setActiveChip(full);
      router.push(path);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memuat detail chip.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-amber-50/60 via-white to-sky-50/60 dark:from-[#221d15] dark:via-[#161d2b] dark:to-[#132232] p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            Tahap 5 · Chip Vault & Leaderboard
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100 sm:text-2xl">
            Koleksi Chip & Papan Skor
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
            Disimpan di{" "}
            <span className="font-semibold text-sky-700 dark:text-sky-300">
              {health?.storageMode === "postgres"
                ? "PostgreSQL"
                : health?.storageMode === "browser_local"
                ? "Browser LocalStorage (Vercel Ready)"
                : "Local JSON Fallback"}
            </span>{" "}
            · Total {chips.length} chip tercetak.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter Process Node"
            value={nodeFilter}
            onChange={(e) => setNodeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f141e] px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">Semua Node</option>
            {["28nm", "14nm", "7nm", "5nm", "3nm", "2nm"].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <select
            aria-label="Urutkan Berdasarkan"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f141e] px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="overall">Urut: Overall Score</option>
            <option value="ai_training">Urut: AI Training</option>
            <option value="render_3d">Urut: 3D Render</option>
            <option value="gaming">Urut: Gaming FPS</option>
            <option value="compute">Urut: Compute</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] p-12 text-center shadow-sm">
          <Archive className="mb-3 h-10 w-10 text-slate-400" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Vault Masih Kosong
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Cetak chip pertama Anda di Studio untuk mulai mengisi papan skor
            dan membandingkan arsitektur 28nm hingga 2nm.
          </p>
          <Link
            href="/"
            className="mt-5 rounded-xl bg-gradient-to-r from-sky-600 to-violet-600 px-5 py-2.5 text-xs font-bold text-white hover:brightness-110"
          >
            Mulai Merancang Chip →
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161d2b] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#121826] text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">Chip</th>
                  <th className="px-3 py-2.5">Node</th>
                  <th className="px-3 py-2.5">Transistors</th>
                  <th className="px-3 py-2.5">Overall</th>
                  <th className="px-3 py-2.5">AI</th>
                  <th className="px-3 py-2.5">3D</th>
                  <th className="px-3 py-2.5">Gaming</th>
                  <th className="px-3 py-2.5">Compute</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((c, idx) => (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#1c2536]/60 transition"
                  >
                    <td className="px-3 py-2.5 font-mono-code font-bold text-slate-500 dark:text-slate-400">
                      {idx === 0 ? (
                        <Trophy className="h-4 w-4 text-amber-500" />
                      ) : (
                        idx + 1
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                        {c.name}
                        {c.compile?.language === "verilog" && (
                          <span className="rounded bg-violet-100 dark:bg-violet-900/40 px-1 py-0.5 font-mono-code text-[9px] font-semibold text-violet-700 dark:text-violet-300">
                            .v
                          </span>
                        )}
                      </div>
                      <div className="font-mono-code text-[10px] text-slate-500 dark:text-slate-400">
                        {c.serialCode} · {c.cores}C
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="rounded bg-violet-100 dark:bg-violet-900/40 px-2 py-0.5 font-mono-code text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                        {c.processNode}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono-code text-slate-700 dark:text-slate-300">
                      {formatTransistors(c.compile.metrics.transistors)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className="font-mono-code font-bold text-sky-700 dark:text-sky-300">
                        {c.overallScore.toLocaleString()}
                      </span>{" "}
                      <span className="rounded border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 font-mono-code text-[10px] font-bold text-amber-700 dark:text-amber-300">
                        {c.grade}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono-code font-medium text-violet-700 dark:text-violet-300">
                      {(c.scores?.ai_training ?? 0) > 0
                        ? c.scores.ai_training.toLocaleString()
                        : "--"}
                    </td>
                    <td className="px-3 py-2.5 font-mono-code font-medium text-orange-600 dark:text-orange-400">
                      {(c.scores?.render_3d ?? 0) > 0
                        ? c.scores.render_3d.toLocaleString()
                        : "--"}
                    </td>
                    <td className="px-3 py-2.5 font-mono-code font-medium text-emerald-700 dark:text-emerald-400">
                      {(c.scores?.gaming ?? 0) > 0
                        ? c.scores.gaming.toLocaleString()
                        : "--"}
                    </td>
                    <td className="px-3 py-2.5 font-mono-code font-medium text-sky-700 dark:text-sky-300">
                      {(c.scores?.compute ?? 0) > 0
                        ? c.scores.compute.toLocaleString()
                        : "--"}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          title="Muat di Studio"
                          onClick={() => {
                            loadChipIntoStudio(c);
                            router.push("/");
                          }}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1c2536] p-1.5 text-slate-600 dark:text-slate-300 hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300"
                        >
                          <Code2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Lihat EUV Fab"
                          onClick={() => void openChipForPage(c.id, "/fabricate")}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1c2536] p-1.5 text-slate-600 dark:text-slate-300 hover:border-violet-400 hover:text-violet-700 dark:hover:text-violet-300"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Buka Benchmark"
                          onClick={() => void openChipForPage(c.id, "/benchmark")}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1c2536] p-1.5 text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300"
                        >
                          <Gauge className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Hapus"
                          onClick={() => void deleteChipById(c.id)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1c2536] p-1.5 text-slate-500 dark:text-slate-400 hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
