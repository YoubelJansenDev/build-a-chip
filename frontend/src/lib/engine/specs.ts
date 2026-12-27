import type { ComponentSpec, NodeSpec, Preset } from "../types";

export const NODE_SPECS: NodeSpec[] = [
  {
    name: "28nm",
    lithography: "DUV 193nm",
    wavelengthNm: 193,
    na: 0.93,
    speedFactor: 1.0,
    densityMTrMm2: 12,
    nominalVolt: 1.1,
    powerFactor: 1.0,
    defectDensity: 0.04,
    metalLayers: 8,
    costPerMm2: 0.18,
    description: "Node klasik sangat stabil dan murah, cocok untuk edukasi dasar & IoT.",
  },
  {
    name: "14nm",
    lithography: "DUV Multi-Pattern",
    wavelengthNm: 193,
    na: 1.35,
    speedFactor: 1.45,
    densityMTrMm2: 34,
    nominalVolt: 0.95,
    powerFactor: 0.72,
    defectDensity: 0.07,
    metalLayers: 10,
    costPerMm2: 0.32,
    description: "FinFET generasi awal dengan keseimbangan biaya dan kecepatan yang baik.",
  },
  {
    name: "7nm",
    lithography: "EUV 13.5nm (0.33NA)",
    wavelengthNm: 13.5,
    na: 0.33,
    speedFactor: 1.95,
    densityMTrMm2: 92,
    nominalVolt: 0.85,
    powerFactor: 0.54,
    defectDensity: 0.11,
    metalLayers: 13,
    costPerMm2: 0.58,
    description: "Gerbang masuk era Extreme Ultraviolet (EUV) dengan efisiensi daya tinggi.",
  },
  {
    name: "5nm",
    lithography: "EUV 13.5nm (0.33NA)",
    wavelengthNm: 13.5,
    na: 0.33,
    speedFactor: 2.35,
    densityMTrMm2: 155,
    nominalVolt: 0.8,
    powerFactor: 0.45,
    defectDensity: 0.15,
    metalLayers: 15,
    costPerMm2: 0.85,
    description: "Kepadatan transistor sangat tinggi untuk CPU modern & GPU mid-high.",
  },
  {
    name: "3nm",
    lithography: "GAAFET EUV 13.5nm",
    wavelengthNm: 13.5,
    na: 0.33,
    speedFactor: 2.75,
    densityMTrMm2: 225,
    nominalVolt: 0.75,
    powerFactor: 0.38,
    defectDensity: 0.22,
    metalLayers: 16,
    costPerMm2: 1.25,
    description: "Flagship mobile & desktop modern. Cepat, rapat, namun yield mulai menantang.",
  },
  {
    name: "2nm",
    lithography: "GAAFET High-NA EUV",
    wavelengthNm: 13.5,
    na: 0.55,
    speedFactor: 3.15,
    densityMTrMm2: 310,
    nominalVolt: 0.7,
    powerFactor: 0.33,
    defectDensity: 0.31,
    metalLayers: 18,
    costPerMm2: 1.85,
    description: "Teknologi mutakhir High-NA EUV. Performa puncak dengan biaya & risiko defect tinggi.",
  },
];

export function getNodeSpec(name: string): NodeSpec | undefined {
  return NODE_SPECS.find((n) => n.name === name);
}

export const COMPONENT_CATALOG: ComponentSpec[] = [
  { op: "NOT", category: "gate", minArgs: 1, maxArgs: 1, logicTrPerBit: 2, macroTrScale: 0, delayPs: 18, dynamicPowerMw: 0.05, color: "#38bdf8", bestFor: "Edukasi & Kontrol", description: "Inverter biner (membalik 0↔1). 2 transistor per bit." },
  { op: "NAND", category: "gate", minArgs: 2, maxArgs: 4, logicTrPerBit: 4, macroTrScale: 0, delayPs: 22, dynamicPowerMw: 0.08, color: "#38bdf8", bestFor: "Edukasi & Logika", description: "Universal logic gate. 4 transistor per bit." },
  { op: "NOR", category: "gate", minArgs: 2, maxArgs: 4, logicTrPerBit: 4, macroTrScale: 0, delayPs: 24, dynamicPowerMw: 0.08, color: "#38bdf8", bestFor: "Edukasi & Logika", description: "Gerbang NOR biner. 4 transistor per bit." },
  { op: "AND", category: "gate", minArgs: 2, maxArgs: 4, logicTrPerBit: 6, macroTrScale: 0, delayPs: 28, dynamicPowerMw: 0.1, color: "#0ea5e9", bestFor: "Edukasi & Masking", description: "Menghasilkan 1 hanya jika semua input 1. 6 transistor per bit." },
  { op: "OR", category: "gate", minArgs: 2, maxArgs: 4, logicTrPerBit: 6, macroTrScale: 0, delayPs: 28, dynamicPowerMw: 0.1, color: "#0ea5e9", bestFor: "Edukasi & Kontrol", description: "Menghasilkan 1 jika minimal satu input 1. 6 transistor per bit." },
  { op: "XOR", category: "gate", minArgs: 2, maxArgs: 4, logicTrPerBit: 8, macroTrScale: 0, delayPs: 36, dynamicPowerMw: 0.14, color: "#22d3ee", bestFor: "Adder & Compute", description: "Exclusive OR — dasar penjumlahan biner & kriptografi. 8 transistor per bit." },
  { op: "XNOR", category: "gate", minArgs: 2, maxArgs: 4, logicTrPerBit: 8, macroTrScale: 0, delayPs: 38, dynamicPowerMw: 0.14, color: "#22d3ee", bestFor: "Komparator", description: "Menghasilkan 1 jika input sama. 8 transistor per bit." },

  { op: "MUX", category: "routing", minArgs: 3, maxArgs: 9, logicTrPerBit: 12, macroTrScale: 2000, delayPs: 48, dynamicPowerMw: 0.25, color: "#818cf8", bestFor: "Pemilih Data / ALU", description: "Multiplexer MUX(sel, d0, d1, ...) memilih jalur sinyal sesuai sel." },
  { op: "SHL", category: "routing", minArgs: 2, maxArgs: 2, logicTrPerBit: 8, macroTrScale: 1000, delayPs: 30, dynamicPowerMw: 0.15, color: "#818cf8", bestFor: "Compute & Hash", description: "Geser bit ke kiri (perkalian cepat pangkat 2)." },
  { op: "SHR", category: "routing", minArgs: 2, maxArgs: 2, logicTrPerBit: 8, macroTrScale: 1000, delayPs: 30, dynamicPowerMw: 0.15, color: "#818cf8", bestFor: "Compute & Hash", description: "Geser bit ke kanan (pembagian cepat pangkat 2)." },
  { op: "CONCAT", category: "routing", minArgs: 2, maxArgs: 4, logicTrPerBit: 1, macroTrScale: 200, delayPs: 12, dynamicPowerMw: 0.04, color: "#818cf8", bestFor: "Bus Packing", description: "Menggabungkan beberapa jalur bit menjadi satu bus." },

  { op: "ADD", category: "math", minArgs: 2, maxArgs: 2, logicTrPerBit: 28, macroTrScale: 80000, delayPs: 95, dynamicPowerMw: 0.8, color: "#34d399", bestFor: "Compute & CPU", description: "Full-adder multi-bit untuk penjumlahan biner cepat." },
  { op: "SUB", category: "math", minArgs: 2, maxArgs: 2, logicTrPerBit: 32, macroTrScale: 90000, delayPs: 102, dynamicPowerMw: 0.85, color: "#34d399", bestFor: "Compute & CPU", description: "Pengurangan biner (two's complement)." },
  { op: "CMP", category: "math", minArgs: 2, maxArgs: 2, logicTrPerBit: 22, macroTrScale: 60000, delayPs: 78, dynamicPowerMw: 0.55, color: "#34d399", bestFor: "Gaming & Branching", description: "Membandingkan dua nilai (output 1 jika a > b)." },
  { op: "MUL", category: "math", minArgs: 2, maxArgs: 2, logicTrPerBit: 160, macroTrScale: 1800000, delayPs: 220, dynamicPowerMw: 2.6, color: "#10b981", bestFor: "3D Render & DSP", description: "Multiplier integer paralel; butuh banyak transistor & delay lebih panjang." },
  { op: "DIV", category: "math", minArgs: 2, maxArgs: 2, logicTrPerBit: 240, macroTrScale: 2600000, delayPs: 310, dynamicPowerMw: 3.1, color: "#10b981", bestFor: "Workstation", description: "Divider hardware; delay panjang (sarankan tambah reg pipeline setelahnya)." },
  { op: "ALU", category: "math", minArgs: 2, maxArgs: 3, logicTrPerBit: 320, macroTrScale: 12000000, delayPs: 240, dynamicPowerMw: 3.8, color: "#059669", bestFor: "CPU & Gaming", description: "Arithmetic Logic Unit terpadu: ALU(a, b, op)." },

  { op: "FPU", category: "compute", minArgs: 2, maxArgs: 3, logicTrPerBit: 480, macroTrScale: 32000000, delayPs: 295, dynamicPowerMw: 6.2, color: "#f59e0b", bestFor: "3D Render & Gaming", description: "Floating-Point Unit untuk fisika game, shader, dan simulasi 3D." },
  { op: "SIMD", category: "compute", minArgs: 2, maxArgs: 3, logicTrPerBit: 620, macroTrScale: 48000000, delayPs: 260, dynamicPowerMw: 7.5, color: "#fb923c", bestFor: "AI, 3D & Gaming", description: "Unit vektor paralel (memproses banyak data dalam 1 siklus)." },
  { op: "RAY_UNIT", category: "compute", minArgs: 2, maxArgs: 3, logicTrPerBit: 760, macroTrScale: 72000000, delayPs: 320, dynamicPowerMw: 9.8, color: "#f97316", bestFor: "3D Render & Gaming RT", description: "Akselerator Ray Tracing hardware untuk BVH & pantulan cahaya 3D." },

  { op: "MATMUL", category: "ai", minArgs: 2, maxArgs: 3, logicTrPerBit: 840, macroTrScale: 85000000, delayPs: 310, dynamicPowerMw: 10.5, color: "#a855f7", bestFor: "AI Training", description: "Mesin perkalian matriks (GEMM) inti untuk neural network & LLM." },
  { op: "TENSOR", category: "ai", minArgs: 2, maxArgs: 3, logicTrPerBit: 1120, macroTrScale: 120000000, delayPs: 340, dynamicPowerMw: 14.0, color: "#c084fc", bestFor: "AI Training & Inference", description: "Tensor Core matriks FP16/BF16 throughput super tinggi." },
  { op: "ACCUM", category: "ai", minArgs: 1, maxArgs: 3, logicTrPerBit: 220, macroTrScale: 16000000, delayPs: 140, dynamicPowerMw: 2.2, color: "#d8b4fe", bestFor: "AI Training", description: "Accumulator berpresisi tinggi untuk penjumlahan hasil tensor." },

  { op: "CACHE", category: "memory", minArgs: 1, maxArgs: 2, logicTrPerBit: 192, macroTrScale: 95000000, delayPs: 135, dynamicPowerMw: 3.6, color: "#ec4899", bestFor: "Semua Benchmark", description: "Cache SRAM berkecepatan tinggi dekat core untuk menekan latency memori." },
  { op: "SRAM", category: "memory", minArgs: 1, maxArgs: 2, logicTrPerBit: 160, macroTrScale: 110000000, delayPs: 145, dynamicPowerMw: 3.1, color: "#f472b6", bestFor: "AI Training & GPU", description: "Scratchpad memory on-die super lebar untuk bobot AI & tekstur 3D." },
  { op: "BRANCH_PRED", category: "control", minArgs: 1, maxArgs: 2, logicTrPerBit: 140, macroTrScale: 18000000, delayPs: 110, dynamicPowerMw: 1.9, color: "#eab308", bestFor: "Gaming & CPU", description: "Branch predictor untuk menjaga pipeline tetap penuh di game & logika bercabang." },
  { op: "DMA", category: "control", minArgs: 1, maxArgs: 2, logicTrPerBit: 130, macroTrScale: 14000000, delayPs: 115, dynamicPowerMw: 1.7, color: "#facc15", bestFor: "AI & Streaming 3D", description: "Direct Memory Access controller untuk aliran data paralel tanpa membebani core." },
];

const COMPONENT_MAP = new Map<string, ComponentSpec>(
  COMPONENT_CATALOG.map((c) => [c.op, c])
);

export function getComponentSpec(op: string): ComponentSpec | undefined {
  return COMPONENT_MAP.get(op);
}

export const PRESETS: Preset[] = [
  {
    id: "half-adder-edu",
    language: "siliconhdl",
    name: "HalfAdder-Edu",
    category: "Edukasi Biner",
    difficulty: "Pemula",
    node: "28nm",
    description: "Penjumlah biner 1-bit paling dasar di dalam semua prosesor. Hanya 14 transistor (1 XOR + 1 AND).",
    code: `chip "HalfAdder-Edu" {
  node: 28nm;
  voltage: 1.10V;
  cores: 1;
  arch: "logic";

  input a, b;
  output sum, carry;

  // Penjumlahan biner asli: 1 + 1 = 0 (simpan carry = 1)
  sum   = XOR(a, b);
  carry = AND(a, b);
}`,
  },
  {
    id: "mini-alu-8",
    language: "siliconhdl",
    name: "MiniALU-8",
    category: "Arithmetic Logic",
    difficulty: "Dasar",
    node: "14nm",
    description: "ALU 8-bit sederhana dengan multiplexer pemilih operasi dan 1 register pipeline agar clock lebih tinggi.",
    code: `chip "MiniALU-8" {
  node: 14nm;
  voltage: 0.95V;
  cores: 2;
  arch: "cpu";

  input a[8], b[8], op[2];
  output result[8];

  wire add_res[8] = ADD(a, b);
  wire sub_res[8] = SUB(a, b);
  wire xor_res[8] = XOR(a, b);
  wire and_res[8] = AND(a, b);

  // Pipeline register memotong critical path agar GHz naik
  reg stage1[8] = MUX(op, add_res, sub_res, xor_res, and_res);
  result = stage1;
}`,
  },
  {
    id: "nusantara-x1",
    language: "siliconhdl",
    name: "Nusantara-X1",
    category: "CPU Flagship",
    difficulty: "Menengah",
    node: "3nm",
    description: "Prosesor desktop 8-core seimbang dengan ALU, FPU, Branch Predictor, dan L2 Cache ter-pipeline.",
    code: `chip "Nusantara-X1" {
  node: 3nm;
  voltage: 0.78V;
  cores: 8;
  arch: "cpu";

  input a[16], b[16], op[2];
  output out[16];

  // Front-end: prediksi cabang & prefetch cache
  reg fetch_a[16] = CACHE(a, b);
  reg branch[16]  = BRANCH_PRED(fetch_a, b);

  // Execution units paralel
  wire int_op[16] = ALU(branch, b, op);
  wire fp_op[16]  = FPU(fetch_a, b, op);
  wire vec_op[16] = SIMD(branch, fetch_a, op);

  // Pipeline stage sebelum writeback
  reg exec_mux[16] = MUX(op, int_op, fp_op, vec_op, int_op);
  reg wb[16]       = CACHE(exec_mux, int_op);

  out = wb;
}`,
  },
  {
    id: "garuda-ai-npu",
    language: "siliconhdl",
    name: "Garuda-AI NPU",
    category: "AI Accelerator",
    difficulty: "Mahir",
    node: "2nm",
    description: "Akselerator AI 2nm High-NA EUV dengan 16 core Tensor/MatMul & SRAM lebar. Juara di benchmark AI Training!",
    code: `chip "Garuda-AI NPU" {
  node: 2nm;
  voltage: 0.74V;
  cores: 16;
  arch: "npu";

  input x[16], w[16], mode[2];
  output y[16];

  // Memori bobot on-die & DMA streaming
  reg sram_in[16] = SRAM(x, w);
  reg dma_in[16]  = DMA(sram_in, w);

  // Dual Tensor & Matrix Multiply arrays
  reg gemm1[16]   = MATMUL(dma_in, w, sram_in);
  reg tensor1[16] = TENSOR(gemm1, dma_in, mode);
  reg tensor2[16] = TENSOR(sram_in, w, mode);

  // Akumulator presisi tinggi
  wire acc[16]    = ACCUM(tensor1, tensor2, gemm1);
  reg vec_out[16] = SIMD(acc, sram_in, mode);
  reg cache_o[16] = CACHE(vec_out, acc);

  y = cache_o;
}`,
  },
  {
    id: "raycore-g1-gpu",
    language: "siliconhdl",
    name: "RayCore-G1 GPU",
    category: "3D Graphics GPU",
    difficulty: "Mahir",
    node: "3nm",
    description: "GPU 24-core dengan unit Ray Tracing hardware, FPU & SIMD paralel. Sangat kencang di Render 3D & Gaming!",
    code: `chip "RayCore-G1 GPU" {
  node: 3nm;
  voltage: 0.76V;
  cores: 24;
  arch: "gpu";

  input pos[16], dir[16], sel[2];
  output pixel[16];

  // Geometry & Ray Tracing BVH pipeline
  reg tex_cache[16] = SRAM(pos, dir);
  reg dma_buf[16]   = DMA(tex_cache, dir);

  reg ray1[16]      = RAY_UNIT(dma_buf, dir, sel);
  reg ray2[16]      = RAY_UNIT(tex_cache, pos, sel);
  reg shade1[16]    = FPU(ray1, ray2, sel);
  reg simd_px[16]   = SIMD(shade1, ray1, sel);
  wire mix_px[16]   = MUL(simd_px, shade1);

  reg l2_out[16]    = CACHE(mix_px, ray2);
  pixel = l2_out;
}`,
  },
  {
    id: "v-half-adder",
    language: "verilog",
    name: "half_adder (Verilog)",
    category: "Verilog Gate-Level",
    difficulty: "Pemula",
    node: "28nm",
    description: "Verilog-2001 structural asli memakai gate primitive xor dan and (14 transistor eksak).",
    code: `(* node = "28nm", voltage = "1.10V", cores = 1, arch = "logic" *)
module half_adder (
  input  wire a,
  input  wire b,
  output wire sum,
  output wire carry
);
  // Structural gate-level Verilog-2001
  xor u_sum   (sum, a, b);
  and u_carry (carry, a, b);
endmodule`,
  },
  {
    id: "v-alu-8bit",
    language: "verilog",
    name: "alu_8bit (Verilog)",
    category: "Verilog Behavioral RTL",
    difficulty: "Menengah",
    node: "5nm",
    description: "ALU 8-bit sinkron dengan always @(posedge clk), reset sinkron, dan case(op) ala industri.",
    code: `(* node = "5nm", voltage = "0.80V", cores = 8, arch = "cpu" *)
module alu_8bit (
  input  wire       clk,
  input  wire       rst,
  input  wire [7:0] a,
  input  wire [7:0] b,
  input  wire [1:0] op,
  output reg  [7:0] y
);
  always @(posedge clk) begin
    if (rst) begin
      y <= 8'd0;
    end else begin
      case (op)
        2'b00: y <= a + b;
        2'b01: y <= a - b;
        2'b10: y <= a ^ b;
        default: y <= a & b;
      endcase
    end
  end
endmodule`,
  },
  {
    id: "v-blackwell-pe",
    language: "verilog",
    name: "blackwell_ai_pe (Verilog)",
    category: "Verilog 2nm AI Tensor",
    difficulty: "Mahir",
    node: "2nm",
    description: "Processing Element AI 2nm High-NA EUV bergaya Blackwell dengan pipeline Verilog & Hard-IP Tensor.",
    code: `(* node = "2nm", voltage = "0.66V", cores = 24, arch = "npu" *)
module blackwell_ai_pe (
  input  wire       clk,
  input  wire       rst,
  input  wire [7:0] x,
  input  wire [7:0] w,
  input  wire [1:0] mode,
  output reg  [7:0] tensor_out
);
  reg [7:0] sram_w;
  reg [7:0] dma_tma;
  reg [7:0] gemm_s1;
  reg [7:0] tc_s2;
  reg [7:0] acc_s3;
  reg [7:0] cache_out;

  always @(posedge clk) begin
    if (rst) begin
      tensor_out <= 8'd0;
    end else begin
      sram_w     <= SRAM(x, w);
      dma_tma    <= DMA(sram_w, w);
      gemm_s1    <= MATMUL(dma_tma, sram_w, x);
      tc_s2      <= TENSOR(gemm_s1, dma_tma, mode);
      acc_s3     <= ACCUM(tc_s2, gemm_s1, sram_w);
      cache_out  <= CACHE(acc_s3, tc_s2);
      tensor_out <= SIMD(cache_out, acc_s3, mode);
    end
  end
endmodule`,
  },
  {
    id: "v-raycore-shader",
    language: "verilog",
    name: "raycore_shader (Verilog)",
    category: "Verilog 3nm GPU",
    difficulty: "Mahir",
    node: "3nm",
    description: "Shader core GPU 3nm dengan pipeline Ray Tracing, FPU, SIMD, dan L2 Cache.",
    code: `(* node = "3nm", voltage = "0.76V", cores = 20, arch = "gpu" *)
module raycore_shader (
  input  wire       clk,
  input  wire       rst,
  input  wire [7:0] pos,
  input  wire [7:0] dir,
  input  wire [1:0] sel,
  output reg  [7:0] pixel
);
  reg [7:0] tex_sram;
  reg [7:0] ray_hit;
  reg [7:0] shade_fp;
  reg [7:0] simd_px;

  always @(posedge clk) begin
    if (rst) begin
      pixel <= 8'd0;
    end else begin
      tex_sram <= SRAM(pos, dir);
      ray_hit  <= RAY_UNIT(tex_sram, dir, sel);
      shade_fp <= FPU(ray_hit, pos, sel);
      simd_px  <= SIMD(shade_fp, ray_hit, sel);
      pixel    <= CACHE(simd_px, tex_sram);
    end
  end
endmodule`,
  },
];

export const AI_MANUAL_MARKDOWN = `# Spesifikasi Bahasa SiliconHDL (untuk SiliconForge Chip Simulator)

Anda adalah insinyur arsitektur chip profesional. Buatkan kode **SiliconHDL** yang valid dan optimal sesuai aturan berikut. **Outputkan HANYA blok kode SiliconHDL tanpa teks penjelasan panjang** (kecuali diminta).

## 1. Struktur Dasar
\`\`\`text
chip "NamaChip" {
  node: 3nm;          // Pilihan: 28nm | 14nm | 7nm | 5nm | 3nm | 2nm
  voltage: 0.76V;     // Rentang aman: 0.50V - 1.50V
  cores: 8;           // Rentang: 1 - 64
  arch: "cpu";        // Pilihan: "logic" | "cpu" | "gpu" | "npu" | "custom"

  input a[16], b[16], op[2];
  output out[16];

  wire tmp[16] = ALU(a, b, op);
  reg stage1[16] = CACHE(tmp, a);   // 'reg' = pipeline register (memotong critical path -> GHz naik!)
  out = stage1;
}
\`\`\`

## 2. Daftar Operator SiliconHDL yang Valid
- **Gerbang Dasar**: \`NOT\`, \`NAND\`, \`NOR\`, \`AND\`, \`OR\`, \`XOR\`, \`XNOR\`
- **Routing & Shift**: \`MUX(sel, d0, d1, ...)\`, \`SHL(a, amt)\`, \`SHR(a, amt)\`, \`CONCAT(a, b, ...)\`
- **Matematika**: \`ADD\`, \`SUB\`, \`CMP\`, \`MUL\`, \`DIV\`, \`ALU(a, b, op)\`
- **Compute / 3D**: \`FPU(a, b, op)\`, \`SIMD(a, b, op)\`, \`RAY_UNIT(a, b, op)\`
- **AI / Tensor**: \`MATMUL(a, b, acc)\`, \`TENSOR(a, b, mode)\`, \`ACCUM(a, b, c)\`
- **Memori & Kontrol**: \`CACHE(a, b)\`, \`SRAM(a, b)\`, \`BRANCH_PRED(a, b)\`, \`DMA(a, b)\`

## 3. Target Benchmark
- **AI Training**: perbanyak \`TENSOR\`, \`MATMUL\`, \`ACCUM\`, \`SIMD\`, \`SRAM\`, \`DMA\`, \`cores\`.
- **3D Render**: perbanyak \`RAY_UNIT\`, \`FPU\`, \`SIMD\`, \`MUL\`, \`CACHE\`, \`SRAM\`, \`cores\`.
- **Gaming**: utamakan clock GHz tinggi (pakai \`reg\`), \`BRANCH_PRED\`, \`CACHE\`, \`ALU\`, \`FPU\`, \`SIMD\`, \`RAY_UNIT\`.
- **Compute**: utamakan \`ALU\`, \`ADD\`, \`XOR\`, \`SHL\`, \`MUL\`, \`CACHE\`, pipeline \`reg\`, dan \`cores\`.
`;

export const AI_MANUAL_VERILOG_MARKDOWN = `# Spesifikasi Mode Advance Verilog-2001 (SiliconForge RTL Synthesizer)

Anda adalah senior RTL design engineer. Buatkan kode **Verilog-2001** yang valid, synthesizable, dan optimal untuk simulator SiliconForge. **Outputkan HANYA blok kode Verilog.**

## 1. Atribut Sintesis (Wajib di atas \`module\`)
\`\`\`verilog
(* node = "2nm", voltage = "0.66V", cores = 24, arch = "npu" *)
module nama_chip (
  input  wire       clk,
  input  wire       rst,
  input  wire [7:0] a,
  input  wire [7:0] b,
  input  wire [1:0] op,
  output reg  [7:0] y
);
  reg [7:0] s1;
  always @(posedge clk) begin
    if (rst) begin
      y <= 8'd0;
    end else begin
      s1 <= ALU(a, b, op);
      y  <= CACHE(s1, a);
    end
  end
endmodule
\`\`\`

## 2. Sintaks & Hard-IP yang Didukung
- Header ANSI/non-ANSI, \`clk\`/\`rst\` sinkron, gate primitives (\`and\`, \`or\`, \`xor\`, \`xnor\`, \`nand\`, \`nor\`, \`not\`).
- Continuous \`assign\`, \`always @(posedge clk)\`, \`always @(*)\`, \`if/else\`, \`case..endcase\`, sized literals (\`8'd0\`, \`2'b10\`, \`8'hFF\`).
- Hard-IP Macro: \`MATMUL\`, \`TENSOR\`, \`ACCUM\`, \`RAY_UNIT\`, \`FPU\`, \`SIMD\`, \`ALU\`, \`SRAM\`, \`CACHE\`, \`DMA\`, \`BRANCH_PRED\`.
`;
