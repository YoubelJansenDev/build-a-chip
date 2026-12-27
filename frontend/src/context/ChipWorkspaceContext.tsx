"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api } from "@/lib/api";
import type {
  ChipRecord,
  CompileResult,
  ComponentSpec,
  HealthResponse,
  NodeSpec,
  Preset,
} from "@/lib/types";

export type ThemeMode = "light" | "dark";
export type EditorMode = "siliconhdl" | "verilog";

interface ChipWorkspaceContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  tourOpen: boolean;
  startTour: () => void;
  closeTour: () => void;
  editorMode: EditorMode;
  switchEditorMode: (mode: EditorMode) => void;
  health: HealthResponse | null;
  presets: Preset[];
  nodeSpecs: NodeSpec[];
  componentCatalog: ComponentSpec[];
  aiManualMarkdown: string;
  aiManualVerilogMarkdown: string;
  code: string;
  setCode: (code: string) => void;
  compileResult: CompileResult | null;
  isCompiling: boolean;
  compileError: string | null;
  compileNow: (overrideCode?: string) => Promise<CompileResult | null>;
  activeChip: ChipRecord | null;
  setActiveChip: (chip: ChipRecord | null) => void;
  fabricateCurrent: () => Promise<ChipRecord | null>;
  isFabricating: boolean;
  chips: ChipRecord[];
  refreshChips: () => Promise<void>;
  loadPresetById: (id: string) => void;
  loadChipIntoStudio: (chip: ChipRecord) => void;
  deleteChipById: (id: string) => Promise<void>;
  toast: string | null;
  showToast: (msg: string) => void;
  backendOnline: boolean;
}

const ChipWorkspaceContext = createContext<ChipWorkspaceContextValue | null>(
  null
);

const FALLBACK_STARTER_CODE = `chip "Nusantara-X1" {
  node: 3nm;
  voltage: 0.78V;
  cores: 8;
  arch: "cpu";

  input a[16], b[16], op[2];
  output out[16];

  reg fetch_a[16] = CACHE(a, b);
  reg branch[16]  = BRANCH_PRED(fetch_a, b);

  wire int_op[16] = ALU(branch, b, op);
  wire fp_op[16]  = FPU(fetch_a, b, op);
  wire vec_op[16] = SIMD(branch, fetch_a, op);

  reg exec_mux[16] = MUX(op, int_op, fp_op, vec_op, int_op);
  reg wb[16]       = CACHE(exec_mux, int_op);

  out = wb;
}`;

function detectLanguage(src: string): EditorMode {
  return /\bmodule\s+[a-zA-Z_][a-zA-Z0-9_]*/.test(src) ? "verilog" : "siliconhdl";
}

export function ChipWorkspaceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [tourOpen, setTourOpen] = useState<boolean>(false);
  const [editorMode, setEditorMode] = useState<EditorMode>("siliconhdl");

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean>(true);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [nodeSpecs, setNodeSpecs] = useState<NodeSpec[]>([]);
  const [componentCatalog, setComponentCatalog] = useState<ComponentSpec[]>([]);
  const [aiManualMarkdown, setAiManualMarkdown] = useState<string>("");
  const [aiManualVerilogMarkdown, setAiManualVerilogMarkdown] =
    useState<string>("");

  const [code, setCode] = useState<string>(FALLBACK_STARTER_CODE);
  const [compileResult, setCompileResult] = useState<CompileResult | null>(
    null
  );
  const [isCompiling, setIsCompiling] = useState(false);
  const [compileError, setCompileError] = useState<string | null>(null);

  const [activeChip, setActiveChip] = useState<ChipRecord | null>(null);
  const [isFabricating, setIsFabricating] = useState(false);
  const [chips, setChips] = useState<ChipRecord[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Hydrate saved theme preference & first-time interactive onboarding tour
  useEffect(() => {
    try {
      const saved = localStorage.getItem("sf-theme");
      if (saved === "dark" || saved === "light") {
        setTheme(saved);
        document.documentElement.classList.toggle("dark", saved === "dark");
      }
      const seenTour = localStorage.getItem("siliconforge_tour_seen_v1");
      if (seenTour !== "1") {
        setTourOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const startTour = useCallback(() => {
    setTourOpen(true);
  }, []);

  const closeTour = useCallback(() => {
    setTourOpen(false);
    try {
      localStorage.setItem("siliconforge_tour_seen_v1", "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem("sf-theme", next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const refreshChips = useCallback(async () => {
    try {
      const res = await api.listChips();
      setChips(res.chips || []);
      setActiveChip((prev) => {
        if (!prev && res.chips && res.chips.length > 0) return prev;
        if (prev) {
          const updated = res.chips.find((c) => c.id === prev.id);
          return updated
            ? { ...prev, ...updated, benchmarks: prev.benchmarks }
            : prev;
        }
        return prev;
      });
    } catch {
      // Backend might be temporarily offline
    }
  }, []);

  const compileNow = useCallback(
    async (overrideCode?: string): Promise<CompileResult | null> => {
      const src = overrideCode ?? code;
      setIsCompiling(true);
      setCompileError(null);
      try {
        const res = await api.compile(src);
        setCompileResult(res);
        setEditorMode(
          res.language === "verilog" ? "verilog" : detectLanguage(src)
        );
        setBackendOnline(true);
        return res;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Gagal terhubung ke backend Go.";
        setCompileError(msg);
        setBackendOnline(false);
        return null;
      } finally {
        setIsCompiling(false);
      }
    },
    [code]
  );

  const switchEditorMode = useCallback(
    (mode: EditorMode) => {
      setEditorMode(mode);
      const currentLang = detectLanguage(code);
      if (currentLang !== mode) {
        const targetPreset =
          mode === "verilog"
            ? presets.find((p) => p.id === "v-blackwell-pe") ||
              presets.find((p) => p.language === "verilog")
            : presets.find((p) => p.id === "nusantara-x1") ||
              presets.find((p) => p.language !== "verilog");
        if (targetPreset) {
          setCode(targetPreset.code);
          void compileNow(targetPreset.code);
          showToast(
            mode === "verilog"
              ? `Mode Advance Verilog-2001 aktif (${targetPreset.name}).`
              : `Mode Guided SiliconHDL aktif (${targetPreset.name}).`
          );
        }
      }
    },
    [code, compileNow, presets, showToast]
  );

  // Initial load
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [h, p, c] = await Promise.all([
          api.health(),
          api.presets(),
          api.listChips(),
        ]);
        if (!mounted) return;
        setHealth(h);
        setBackendOnline(true);
        setPresets(p.presets);
        setNodeSpecs(p.nodeSpecs);
        setComponentCatalog(p.componentCatalog);
        setAiManualMarkdown(p.aiManualMarkdown);
        setAiManualVerilogMarkdown(p.aiManualVerilogMarkdown || "");
        setChips(c.chips || []);

        const starter =
          p.presets.find((pr) => pr.id === "nusantara-x1") || p.presets[0];
        if (starter) {
          setCode(starter.code);
          setEditorMode(
            starter.language === "verilog" ? "verilog" : "siliconhdl"
          );
          const comp = await api.compile(starter.code);
          if (mounted) setCompileResult(comp);
        }
      } catch {
        if (!mounted) return;
        setBackendOnline(false);
        setCompileError(
          "Backend Go belum terhubung di http://localhost:8080."
        );
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const fabricateCurrent = useCallback(async (): Promise<ChipRecord | null> => {
    setIsFabricating(true);
    try {
      const chip = await api.createChip(code);
      setActiveChip(chip);
      await refreshChips();
      showToast(`Chip "${chip.name}" selesai dicetak (${chip.serialCode})!`);
      return chip;
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal fabrikasi chip.");
      return null;
    } finally {
      setIsFabricating(false);
    }
  }, [code, refreshChips, showToast]);

  const loadPresetById = useCallback(
    (id: string) => {
      const found = presets.find((p) => p.id === id);
      if (!found) return;
      setCode(found.code);
      setEditorMode(found.language === "verilog" ? "verilog" : "siliconhdl");
      void compileNow(found.code);
      showToast(`Preset "${found.name}" dimuat ke Studio.`);
    },
    [presets, compileNow, showToast]
  );

  const loadChipIntoStudio = useCallback(
    (chip: ChipRecord) => {
      setActiveChip(chip);
      setCode(chip.sourceCode);
      setEditorMode(detectLanguage(chip.sourceCode));
      setCompileResult(chip.compile);
      showToast(`Desain "${chip.name}" dibuka di Studio.`);
    },
    [showToast]
  );

  const deleteChipById = useCallback(
    async (id: string) => {
      await api.deleteChip(id);
      setChips((prev) => prev.filter((c) => c.id !== id));
      setActiveChip((prev) => (prev?.id === id ? null : prev));
      showToast("Chip dihapus dari Vault.");
    },
    [showToast]
  );

  return (
    <ChipWorkspaceContext.Provider
      value={{
        theme,
        toggleTheme,
        tourOpen,
        startTour,
        closeTour,
        editorMode,
        switchEditorMode,
        health,
        presets,
        nodeSpecs,
        componentCatalog,
        aiManualMarkdown,
        aiManualVerilogMarkdown,
        code,
        setCode,
        compileResult,
        isCompiling,
        compileError,
        compileNow,
        activeChip,
        setActiveChip,
        fabricateCurrent,
        isFabricating,
        chips,
        refreshChips,
        loadPresetById,
        loadChipIntoStudio,
        deleteChipById,
        toast,
        showToast,
        backendOnline,
      }}
    >
      {children}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-sky-200 dark:border-sky-800/70 bg-white/95 dark:bg-[#1c2536]/95 px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 shadow-lg shadow-slate-900/10 backdrop-blur-md">
          {toast}
        </div>
      )}
    </ChipWorkspaceContext.Provider>
  );
}

export function useChipWorkspace() {
  const ctx = useContext(ChipWorkspaceContext);
  if (!ctx) {
    throw new Error(
      "useChipWorkspace must be used inside ChipWorkspaceProvider"
    );
  }
  return ctx;
}
