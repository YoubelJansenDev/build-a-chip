"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Archive,
  BookOpen,
  Code2,
  Cpu,
  Database,
  Gauge,
  HelpCircle,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";
import { useChipWorkspace } from "@/context/ChipWorkspaceContext";

const NAV_ITEMS = [
  { href: "/", label: "Studio", icon: Code2, step: "1" },
  { href: "/fabricate", label: "EUV Fab", icon: Sparkles, step: "2" },
  { href: "/benchmark", label: "Benchmark", icon: Gauge, step: "3" },
  { href: "/handbook", label: "Tutorial & AI", icon: BookOpen, step: "4" },
  { href: "/vault", label: "Vault", icon: Archive, step: "5" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    health,
    activeChip,
    compileResult,
    backendOnline,
    theme,
    toggleTheme,
    startTour,
  } = useChipWorkspace();

  const handleOpenTour = () => {
    if (pathname !== "/") {
      router.push("/");
    }
    startTour();
  };

  const dbLabel =
    health?.storageMode === "postgres"
      ? "PostgreSQL"
      : health?.storageMode === "browser_local"
      ? "Browser Vault"
      : health?.storageMode === "local_fallback"
      ? "Local JSON"
      : backendOnline
      ? "Connecting..."
      : "Offline";

  const dbColor =
    health?.storageMode === "postgres"
      ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-300"
      : health?.storageMode === "browser_local"
      ? "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700/60 dark:bg-sky-950/50 dark:text-sky-300"
      : health?.storageMode === "local_fallback"
      ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-300"
      : "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-700/60 dark:bg-rose-950/50 dark:text-rose-300";

  const activeName = activeChip?.name || compileResult?.chipName || "Untitled";
  const activeNode = activeChip?.processNode || compileResult?.node || "3nm";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800/90 bg-white/90 dark:bg-[#141b28]/90 backdrop-blur-xl shadow-xs transition-colors">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 dark:border-sky-700/60 bg-gradient-to-br from-sky-50 to-violet-100 dark:from-sky-900/40 dark:to-violet-900/40 shadow-xs group-hover:border-sky-400">
            <Cpu className="h-5 w-5 text-sky-600 dark:text-sky-400" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
              SiliconForge
              <span className="rounded bg-sky-100 dark:bg-sky-900/50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                LAB
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-none">
              SiliconHDL · Verilog · EUV · ATE
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0f141e] p-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-white dark:bg-[#1c2536] text-slate-900 dark:text-slate-100 border border-sky-300 dark:border-sky-500/50 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:bg-white/70 dark:hover:bg-[#161d2b] hover:text-slate-900 dark:hover:text-slate-200 border border-transparent"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded text-[10px] font-bold ${
                    active
                      ? "bg-sky-600 dark:bg-sky-500 text-white"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {item.step}
                </span>
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f141e] px-2.5 py-1.5 text-xs lg:flex">
            <span className="text-slate-500 dark:text-slate-400">Chip:</span>
            <span className="max-w-[140px] truncate font-semibold text-slate-900 dark:text-slate-100">
              {activeName}
            </span>
            <span className="rounded bg-violet-100 dark:bg-violet-900/40 px-1.5 py-0.5 font-mono-code text-[10px] font-semibold text-violet-700 dark:text-violet-300">
              {activeNode}
            </span>
          </div>

          <div
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${dbColor}`}
            title={`Backend: ${health?.service ?? "Offline"}`}
          >
            <Database className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{dbLabel}</span>
          </div>

          <button
            type="button"
            onClick={handleOpenTour}
            aria-label="Buka Tur Panduan"
            title="Buka Panduan Interaktif Pemula"
            className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1c2536] px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300 transition"
          >
            <HelpCircle className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            <span className="hidden sm:inline">Panduan</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ganti Tema"
            title={
              theme === "light"
                ? "Beralih ke Soft Graphite Dark Mode"
                : "Beralih ke Cleanroom Light Mode"
            }
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1c2536] text-slate-700 dark:text-amber-300 hover:border-sky-400 transition"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
