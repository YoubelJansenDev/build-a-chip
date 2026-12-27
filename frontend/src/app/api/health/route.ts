import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "SiliconForge Vercel Engine",
    storageMode: "browser_local",
    time: new Date().toISOString(),
  });
}
