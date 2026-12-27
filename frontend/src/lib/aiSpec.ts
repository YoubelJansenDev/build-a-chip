import type { Diagnostic } from "./types";

export interface AiPromptTemplate {
  id: string;
  title: string;
  badge: string;
  description: string;
  goal: string;
}

export const AI_PROMPT_TEMPLATES: AiPromptTemplate[] = [
  {
    id: "edu-full-adder",
    title: "Chip Edukasi: Full Adder 1-Bit",
    badge: "Pemula",
    description: "Membuat penjumlah biner lengkap (a + b + cin) memakai gerbang XOR, AND, OR.",
    goal: "Buatkan saya chip SiliconHDL bernama \"FullAdder-Lab\" pada node 28nm dengan input a, b, cin (masing-masing 1 bit) dan output sum, cout. Gunakan hanya gerbang logika dasar XOR, AND, OR dan jelaskan singkat cara kerjanya.",
  },
  {
    id: "ai-king",
    title: "Raja AI Training (2nm High-NA EUV)",
    badge: "AI NPU",
    description: "Maksimalkan TFLOPS & Tokens/sec menggunakan TENSOR, MATMUL, SRAM, dan pipeline.",
    goal: "Buatkan saya chip SiliconHDL bernama \"Merdeka-AI Ultra\" pada node 2nm (High-NA EUV) yang dirancang khusus untuk meraih skor tertinggi di benchmark AI Training. Gunakan 24 cores, arsitektur npu, blok TENSOR, MATMUL, ACCUM, SIMD, SRAM, DMA, serta pipeline register 'reg' di setiap tahap berat agar clock speed tetap tinggi dan suhu aman.",
  },
  {
    id: "gaming-king",
    title: "Raja Gaming High-FPS (3nm)",
    badge: "Gaming",
    description: "Utamakan clock GHz tinggi, BRANCH_PRED, CACHE, FPU, RAY_UNIT & suhu dingin.",
    goal: "Buatkan saya chip SiliconHDL bernama \"Nusantara-X3D\" pada node 3nm untuk skor tertinggi di benchmark Gaming Cyber-Arena (FPS & 1% Low tinggi). Gunakan 12 cores, arsitektur cpu, fokus ke clock speed GHz tinggi dengan banyak 'reg' pipeline, BRANCH_PRED, CACHE, ALU, FPU, SIMD, dan RAY_UNIT.",
  },
  {
    id: "render-king",
    title: "Workstation 3D Path-Tracing (3nm)",
    badge: "3D GPU",
    description: "Maksimalkan paralelisme bucket rendering & ray-tracing cores.",
    goal: "Buatkan saya chip SiliconHDL bernama \"Bima-RT9000\" pada node 3nm dengan 32 cores arsitektur gpu untuk mendominasi benchmark 3D Path-Tracing Render. Kombinasikan RAY_UNIT, FPU, SIMD, MUL, SRAM, CACHE, DMA, dan 'reg' pipeline yang seimbang.",
  },
];

export const VERILOG_PROMPT_TEMPLATES: AiPromptTemplate[] = [
  {
    id: "v-blackwell-ai",
    title: "Verilog-2001: AI Tensor PE (2nm Blackwell)",
    badge: "Verilog AI",
    description: "Modul RTL sinkron dengan always @(posedge clk) dan Hard-IP Tensor Core.",
    goal: "Buatkan modul Verilog-2001 synthesizable bernama `blackwell_ai_pe` dengan atribut `(* node = \"2nm\", voltage = \"0.66V\", cores = 24, arch = \"npu\" *)`. Gunakan `always @(posedge clk)`, `if (rst)`, dan pipeline bertahap memakai `SRAM`, `DMA`, `MATMUL`, `TENSOR`, `ACCUM`, `SIMD`, dan `CACHE`.",
  },
  {
    id: "v-risc-alu",
    title: "Verilog-2001: Pipelined 8-bit ALU (5nm)",
    badge: "Verilog RTL",
    description: "Contoh desain industri dengan case(op), synchronous reset, dan STA slack positif.",
    goal: "Buatkan modul Verilog-2001 bernama `alu_8bit_pipe` pada node `5nm` dengan 8 cores, port `clk`, `rst`, `a[7:0]`, `b[7:0]`, `op[1:0]`, dan `output reg [7:0] y`. Gunakan `always @(posedge clk)` dan `case (op)` untuk penjumlahan, pengurangan, XOR, dan AND.",
  },
];

export function buildErrorReportForAI(
  sourceCode: string,
  diagnostics: Diagnostic[],
  aiManual: string
): string {
  const errLines = diagnostics
    .map(
      (d) =>
        `- [${d.severity.toUpperCase()}] Baris ${d.line}: ${d.message}${d.hint ? ` (Saran: ${d.hint})` : ""}`
    )
    .join("\n");

  return `Kode SiliconHDL saya menghasilkan error berikut di simulator SiliconForge:

${errLines}

Kode saat ini:
\`\`\`text
${sourceCode}
\`\`\`

Tolong perbaiki kode SiliconHDL di atas agar lolos kompilasi dan optimal sesuai spesifikasi berikut:
${aiManual}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy
    }
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.left = "-9999px";
    document.body.appendChild(el);
    el.focus();
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}
