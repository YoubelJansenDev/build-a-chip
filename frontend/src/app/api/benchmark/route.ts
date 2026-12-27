import { NextResponse } from "next/server";
import { computeOverall, runBenchmark } from "@/lib/engine/simulation";
import type { BenchmarkResult, ChipRecord } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const chip = body?.chip as ChipRecord | undefined;
    const mode = typeof body?.mode === "string" ? body.mode : "all";

    if (!chip || !chip.compile || !chip.fabrication) {
      return NextResponse.json(
        { error: "Data chip tidak lengkap untuk menjalankan benchmark." },
        { status: 400 }
      );
    }

    const modes =
      !mode || mode.toLowerCase() === "all"
        ? ["ai_training", "render_3d", "gaming", "compute"]
        : [mode];

    const scores: Record<string, number> = { ...(chip.scores || {}) };
    const benchmarks: Record<string, BenchmarkResult> = {
      ...(chip.benchmarks || {}),
    };
    const results: BenchmarkResult[] = [];

    for (const m of modes) {
      const res = runBenchmark(m, chip.compile, chip.fabrication);
      scores[res.mode] = res.score;
      benchmarks[res.mode] = res;
      results.push(res);
    }

    const { overall, grade } = computeOverall(scores);
    const updated: ChipRecord = {
      ...chip,
      scores,
      benchmarks,
      overallScore: overall,
      grade,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json({ chip: updated, results });
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses benchmark." },
      { status: 400 }
    );
  }
}
