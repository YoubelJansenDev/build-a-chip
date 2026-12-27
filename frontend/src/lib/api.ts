import type {
  BenchmarkResult,
  ChipRecord,
  CompileResult,
  HealthResponse,
  PresetsResponse,
} from "./types";
import {
  deleteVaultChip,
  getVaultChip,
  listVaultChips,
  upsertVaultChip,
} from "./localVault";

// When NEXT_PUBLIC_API_URL is set, talks to an external Go + PostgreSQL backend.
// When empty (default for Vercel & standalone), uses Next.js /api/* routes + Browser localStorage Vault.
const EXTERNAL_API =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";
const USE_LOCAL_MODE = !EXTERNAL_API;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${EXTERNAL_API}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      (data && typeof data.error === "string" && data.error) ||
      `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  baseUrl: EXTERNAL_API || "same-origin",
  isLocalMode: USE_LOCAL_MODE,
  health: () => request<HealthResponse>("/api/health"),
  presets: () => request<PresetsResponse>("/api/presets"),
  compile: (sourceCode: string) =>
    request<CompileResult>("/api/compile", {
      method: "POST",
      body: JSON.stringify({ sourceCode }),
    }),
  createChip: async (sourceCode: string, name?: string): Promise<ChipRecord> => {
    if (USE_LOCAL_MODE) {
      const chip = await request<ChipRecord>("/api/fabricate", {
        method: "POST",
        body: JSON.stringify({ sourceCode, name }),
      });
      return upsertVaultChip(chip);
    }
    return request<ChipRecord>("/api/chips", {
      method: "POST",
      body: JSON.stringify({ sourceCode, name }),
    });
  },
  listChips: async (): Promise<{ chips: ChipRecord[]; storageMode: string }> => {
    if (USE_LOCAL_MODE) {
      return { chips: listVaultChips(), storageMode: "browser_local" };
    }
    return request<{ chips: ChipRecord[]; storageMode: string }>("/api/chips");
  },
  getChip: async (id: string): Promise<ChipRecord> => {
    if (USE_LOCAL_MODE) {
      const found = getVaultChip(id);
      if (!found) throw new Error("Chip tidak ditemukan di Browser Vault.");
      return found;
    }
    return request<ChipRecord>(`/api/chips/${id}`);
  },
  deleteChip: async (id: string): Promise<{ deleted: boolean; id: string }> => {
    if (USE_LOCAL_MODE) {
      deleteVaultChip(id);
      return { deleted: true, id };
    }
    return request<{ deleted: boolean; id: string }>(`/api/chips/${id}`, {
      method: "DELETE",
    });
  },
  runBenchmark: async (
    id: string,
    mode: string
  ): Promise<{ chip: ChipRecord; results: BenchmarkResult[] }> => {
    if (USE_LOCAL_MODE) {
      const chip = getVaultChip(id);
      if (!chip) throw new Error("Chip tidak ditemukan di Browser Vault.");
      const res = await request<{ chip: ChipRecord; results: BenchmarkResult[] }>(
        "/api/benchmark",
        {
          method: "POST",
          body: JSON.stringify({ chip, mode }),
        }
      );
      upsertVaultChip(res.chip);
      return res;
    }
    return request<{ chip: ChipRecord; results: BenchmarkResult[] }>(
      `/api/chips/${id}/benchmark`,
      {
        method: "POST",
        body: JSON.stringify({ mode }),
      }
    );
  },
};

export function formatTransistors(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}
