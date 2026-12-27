import { NextResponse } from "next/server";
import { compileHDL } from "@/lib/engine/compiler";
import { fabricateChip } from "@/lib/engine/simulation";
import type { ChipRecord } from "@/lib/types";

function newId(prefix: string): string {
  const rand = Math.random().toString(16).slice(2, 10);
  const ts = Date.now().toString(36).slice(-4);
  return `${prefix}-${ts}${rand}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sourceCode = typeof body?.sourceCode === "string" ? body.sourceCode : "";
    const compiled = compileHDL(sourceCode);
    if (!compiled.success) {
      return NextResponse.json(
        {
          error: "Kode masih memiliki error. Perbaiki dulu sebelum fabrikasi EUV.",
          compile: compiled,
        },
        { status: 422 }
      );
    }

    if (typeof body?.name === "string" && body.name.trim()) {
      compiled.chipName = body.name.trim();
    }

    const fabrication = fabricateChip(compiled, sourceCode);
    const now = new Date().toISOString();
    const record: ChipRecord = {
      id: newId("chip"),
      name: compiled.chipName,
      serialCode: fabrication.serialCode,
      processNode: compiled.node,
      voltage: compiled.voltage,
      cores: compiled.cores,
      arch: compiled.arch,
      sourceCode,
      compile: compiled,
      fabrication,
      overallScore: 0,
      grade: "N/A",
      scores: {},
      benchmarks: {},
      createdAt: now,
      updatedAt: now,
    };

    return NextResponse.json(record, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Request JSON tidak valid." },
      { status: 400 }
    );
  }
}
