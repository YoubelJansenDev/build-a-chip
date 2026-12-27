import type { ChipRecord } from "./types";

const STORAGE_KEY = "siliconforge_vault_v1";

function readAll(): ChipRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChipRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAll(chips: ChipRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(chips));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function listVaultChips(): ChipRecord[] {
  return readAll().sort((a, b) => {
    if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

export function getVaultChip(id: string): ChipRecord | undefined {
  return readAll().find((c) => c.id === id);
}

export function upsertVaultChip(chip: ChipRecord): ChipRecord {
  const all = readAll();
  const idx = all.findIndex((c) => c.id === chip.id);
  if (idx >= 0) {
    all[idx] = chip;
  } else {
    all.unshift(chip);
  }
  writeAll(all);
  return chip;
}

export function deleteVaultChip(id: string): void {
  const next = readAll().filter((c) => c.id !== id);
  writeAll(next);
}
