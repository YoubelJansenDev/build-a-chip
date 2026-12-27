import { NextResponse } from "next/server";
import { compileHDL } from "@/lib/engine/compiler";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sourceCode = typeof body?.sourceCode === "string" ? body.sourceCode : "";
    const result = compileHDL(sourceCode);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Request JSON tidak valid." },
      { status: 400 }
    );
  }
}
