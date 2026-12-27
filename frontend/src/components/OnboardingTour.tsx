"use client";

import React, { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Archive,
  ArrowLeft,
  ArrowRight,
  Code2,
  Cpu,
  Gauge,
  Sparkles,
  X,
} from "lucide-react";
import { useChipWorkspace } from "@/context/ChipWorkspaceContext";

interface TourStep {
  target?: string;
  badge: string;
  title: string;
  body: string;
  tip?: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    badge: "Selamat Datang",
    title: "Cara Main SiliconForge dalam 1 Menit",
    body: "Di sini kamu berperan sebagai arsitek chip komputer—dari menulis kode sirkuit, mencetaknya dengan laser EUV 2nm, sampai mengadu skor benchmark AI, 3D Render, dan Gaming!",
  },
  {
    target: "mode-preset",
    badge: "Langkah 1 dari 6 · Editor & Preset",
    title: "Pilih Contoh Chip atau Mode Coding",
    body: "Baru pertama kali? Klik dropdown 'Muat Preset...' untuk mencoba chip siap pakai (dari kalkulator dasar sampai AI 2nm). Pilih 'Guided (SiliconHDL)' untuk sintaks mudah, atau 'Advance (Verilog-2001)' untuk kode chip asli industri.",
    tip: "Kamu bebas mengedit angka cores, voltage, atau nama chip langsung di editor ini.",
  },
  {
    target: "ai-manual",
    badge: "Langkah 2 dari 6 · Bantuan AI",
    title: "Tidak Paham Coding Chip? Ajak AI!",
    body: "Klik 'Salin Manual AI' lalu paste ke ChatGPT, Gemini, atau Claude. Cukup ketik: 'Buatkan saya chip 2nm kencang untuk Gaming / AI' — lalu paste kode jawabannya ke editor di bawah.",
    tip: "Kalau kode dari AI ada error, nanti muncul tombol 'Salin Laporan Error untuk AI' agar AI langsung memperbaikinya.",
  },
  {
    target: "node-bar",
    badge: "Langkah 3 dari 6 · Nanometer & Compile",
    title: "Ubah Nanometer (28nm → 2nm) & Compile",
    body: "Klik tombol 28nm sampai 2nm untuk mengganti teknologi fabrikasi. Node makin kecil bikin chip makin kencang & padat, tapi lebih mahal dan rawan panas. Klik 'Compile & STA' setiap selesai mengubah kode.",
    tip: "Teknologi 7nm–2nm menggunakan mesin Extreme Ultraviolet (EUV 13.5nm).",
  },
  {
    target: "floorplan",
    badge: "Langkah 4 dari 6 · Die Floorplan",
    title: "Lihat Peta Transistor Chip Buatanmu",
    body: "Kotak-kotak warna ini adalah tata letak fisik blok di dalam silikon chip kamu (ALU, Cache, Tensor Core, Ray Unit). Arahkan kursor ke tiap blok untuk melihat estimasi jumlah transistornya!",
  },
  {
    target: "verification",
    badge: "Langkah 5 dari 6 · Uji Sinyal & Timing",
    title: "Verifikasi Sebelum Cetak (Pre-Silicon)",
    body: "Sama seperti pabrik chip asli, desainmu dites dulu di sini: cek sinyal clock di 'Timing Waveform', cek batas aman di 'STA & DRC Sign-Off', dan cek hasil biner 0 & 1 di 'Truth Table'.",
    tip: "Pastikan Peak Temp tidak melewati 92°C agar chip tidak thermal throttling saat benchmark!",
  },
  {
    target: "fabricate-cta",
    badge: "Langkah 6 dari 6 · Cetak & Benchmark!",
    title: "Cetak ke Mesin EUV → Uji Skor!",
    body: "Jika kompilasi sudah hijau (lolos), klik tombol 'Cetak dengan EUV' ini! Kamu akan menyaksikan animasi laser EUV 13.5nm, peta yield wafer, kartu chip 3D, lalu lanjut menguji skor AI, 3D Render, Gaming, Compute & Shmoo Plot.",
    tip: "Semua chip yang kamu cetak otomatis tersimpan di tab '5. Vault' di browser kamu.",
  },
];

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function OnboardingTour() {
  const { tourOpen, closeTour } = useChipWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<RectBox | null>(null);
  const [vp, setVp] = useState({ w: 1280, h: 720 });

  const step = TOUR_STEPS[stepIdx];

  // Reset to step 0 whenever tour opens
  useEffect(() => {
    if (tourOpen) {
      setStepIdx(0);
    }
  }, [tourOpen]);

  // If user advances to a spotlight step while not on Studio (/), navigate to Studio first
  useEffect(() => {
    if (tourOpen && stepIdx > 0 && pathname !== "/") {
      router.push("/");
    }
  }, [tourOpen, stepIdx, pathname, router]);

  const measureTarget = useCallback(() => {
    if (typeof window === "undefined") return;
    setVp({ w: window.innerWidth, h: window.innerHeight });
    if (!step?.target) {
      setRect(null);
      return;
    }
    const el = document.querySelector(`[data-tour="${step.target}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [step]);

  useEffect(() => {
    if (!tourOpen) return;
    if (step?.target) {
      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
    measureTarget();
    const timer = setTimeout(measureTarget, 320);
    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [tourOpen, stepIdx, pathname, step, measureTarget]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!tourOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTour();
      else if (e.key === "ArrowRight") {
        setStepIdx((i) => (i < TOUR_STEPS.length - 1 ? i + 1 : i));
      } else if (e.key === "ArrowLeft") {
        setStepIdx((i) => (i > 0 ? i - 1 : i));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tourOpen, closeTour]);

  if (!tourOpen) return null;

  // Step 0: Centered Welcome Overview Modal
  if (stepIdx === 0 || !rect) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Panduan Awal SiliconForge"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      >
        <div className="relative w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161d2b] p-6 shadow-2xl">
          <button
            type="button"
            onClick={closeTour}
            aria-label="Tutup Panduan"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 dark:border-sky-700/60 bg-sky-50 dark:bg-sky-900/35 px-3 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
            <Cpu className="h-3.5 w-3.5" />
            Panduan Pemula · SiliconForge
          </div>

          <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-slate-100">
            {step.title}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
            {step.body}
          </p>

          {/* 4-Stage Visual Flowchart */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              {
                num: "1",
                title: "Studio",
                desc: "Pilih preset / tulis kode / pakai AI",
                icon: Code2,
                color: "text-sky-600 dark:text-sky-400",
              },
              {
                num: "2",
                title: "EUV Fab",
                desc: "Cetak wafer laser 13.5nm (28nm–2nm)",
                icon: Sparkles,
                color: "text-violet-600 dark:text-violet-400",
              },
              {
                num: "3",
                title: "Benchmark",
                desc: "Tes AI, 3D, Gaming & Shmoo Plot",
                icon: Gauge,
                color: "text-emerald-600 dark:text-emerald-400",
              },
              {
                num: "4",
                title: "Vault",
                desc: "Simpan & adu skor chip buatanmu",
                icon: Archive,
                color: "text-amber-600 dark:text-amber-400",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.num}
                  className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111722] p-3"
                >
                  <div className="flex items-center justify-between">
                    <Icon className={`h-4 w-4 ${item.color}`} />
                    <span className="font-mono-code text-[10px] font-bold text-slate-400">
                      0{item.num}
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </div>
                  <p className="mt-0.5 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-violet-200 dark:border-violet-800/60 bg-violet-50/70 dark:bg-violet-950/30 px-3.5 py-2.5 text-[11px] text-violet-900 dark:text-violet-200">
            <Activity className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
            <span>
              <strong>Gak bisa ngoding chip?</strong> Tenang! Kamu tinggal pilih
              preset siap pakai atau salin manual ke ChatGPT/Gemini biar AI yang
              bikinin kodenya.
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={closeTour}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              Lewati, Langsung Main
            </button>
            <button
              type="button"
              onClick={() => setStepIdx(1)}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110 transition"
            >
              Mulai Tur Interaktif (6 Langkah)
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Spotlight step (Steps 1..6)
  const pad = 8;
  const spotTop = Math.max(4, rect.top - pad);
  const spotLeft = Math.max(4, rect.left - pad);
  const spotW = Math.min(vp.w - 8, rect.width + pad * 2);
  const spotH = Math.min(vp.h - 8, rect.height + pad * 2);

  const cardW = Math.min(370, vp.w - 24);
  const spaceBelow = vp.h - (spotTop + spotH);
  const placeBelow = spaceBelow >= 240 || spotTop < 220;
  const cardTop = placeBelow
    ? Math.min(spotTop + spotH + 14, vp.h - 245)
    : Math.max(14, spotTop - 235);
  const cardLeft = Math.max(
    12,
    Math.min(spotLeft + spotW / 2 - cardW / 2, vp.w - cardW - 12)
  );

  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={step.title}
      className="fixed inset-0 z-50 pointer-events-auto"
    >
      {/* Click outside dim backdrop to close if desired */}
      <div className="fixed inset-0" onClick={closeTour} />

      {/* Spotlight Cutout Frame */}
      <div
        className="pointer-events-none fixed rounded-xl border-2 border-sky-400 transition-all duration-300"
        style={{
          top: spotTop,
          left: spotLeft,
          width: spotW,
          height: spotH,
          boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.62)",
        }}
      />

      {/* Floating Explanation Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="fixed z-50 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161d2b] p-4 shadow-2xl transition-all duration-300"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardW,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-sky-50 dark:bg-sky-900/40 border border-sky-200 dark:border-sky-700/60 px-2.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
            {step.badge}
          </span>
          <button
            type="button"
            onClick={closeTour}
            aria-label="Tutup Tur"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100">
          {step.title}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {step.body}
        </p>

        {step.tip && (
          <div className="mt-2.5 rounded-lg border border-amber-200 dark:border-amber-800/50 bg-amber-50/80 dark:bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
            💡 {step.tip}
          </div>
        )}

        {/* Progress dots + nav */}
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {TOUR_STEPS.slice(1).map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx + 1 === stepIdx
                    ? "w-4 bg-sky-600 dark:bg-sky-400"
                    : idx + 1 < stepIdx
                    ? "w-1.5 bg-emerald-500"
                    : "w-1.5 bg-slate-200 dark:bg-slate-700"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3 w-3" />
              Kembali
            </button>
            {isLast ? (
              <button
                type="button"
                onClick={closeTour}
                className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-600 to-sky-600 px-3.5 py-1.5 text-[11px] font-bold text-white hover:brightness-110"
              >
                Selesai & Mulai!
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => i + 1)}
                className="flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-sky-500"
              >
                Lanjut
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
