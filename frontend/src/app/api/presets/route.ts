import { NextResponse } from "next/server";
import {
  AI_MANUAL_MARKDOWN,
  AI_MANUAL_VERILOG_MARKDOWN,
  COMPONENT_CATALOG,
  NODE_SPECS,
  PRESETS,
} from "@/lib/engine/specs";

export async function GET() {
  return NextResponse.json({
    presets: PRESETS,
    nodeSpecs: NODE_SPECS,
    componentCatalog: COMPONENT_CATALOG,
    aiManualMarkdown: AI_MANUAL_MARKDOWN,
    aiManualVerilogMarkdown: AI_MANUAL_VERILOG_MARKDOWN,
  });
}
