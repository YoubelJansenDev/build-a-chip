package hdl

// Presets provides starter chip designs for learning, experimentation, and benchmarking.
var Presets = []Preset{
	{
		ID:          "half-adder-edu",
		Language:    "siliconhdl",
		Name:        "HalfAdder-Edu",
		Category:    "Edukasi Biner",
		Difficulty:  "Pemula",
		Node:        "28nm",
		Description: "Penjumlah biner 1-bit paling dasar di dalam semua prosesor. Hanya 14 transistor (1 XOR + 1 AND).",
		Code: `chip "HalfAdder-Edu" {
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
		ID:          "mini-alu-8",
		Language:    "siliconhdl",
		Name:        "MiniALU-8",
		Category:    "Arithmetic Logic",
		Difficulty:  "Dasar",
		Node:        "14nm",
		Description: "ALU 8-bit sederhana dengan multiplexer pemilih operasi dan 1 register pipeline agar clock lebih tinggi.",
		Code: `chip "MiniALU-8" {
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
		ID:          "nusantara-x1",
		Language:    "siliconhdl",
		Name:        "Nusantara-X1",
		Category:    "CPU Flagship",
		Difficulty:  "Menengah",
		Node:        "3nm",
		Description: "Prosesor desktop 8-core seimbang dengan ALU, FPU, Branch Predictor, dan L2 Cache ter-pipeline.",
		Code: `chip "Nusantara-X1" {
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
		ID:          "garuda-ai-npu",
		Language:    "siliconhdl",
		Name:        "Garuda-AI NPU",
		Category:    "AI Accelerator",
		Difficulty:  "Mahir",
		Node:        "2nm",
		Description: "Akselerator AI 2nm High-NA EUV dengan 16 core Tensor/MatMul & SRAM lebar. Juara di benchmark AI Training!",
		Code: `chip "Garuda-AI NPU" {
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
		ID:          "raycore-g1-gpu",
		Language:    "siliconhdl",
		Name:        "RayCore-G1 GPU",
		Category:    "3D Graphics GPU",
		Difficulty:  "Mahir",
		Node:        "3nm",
		Description: "GPU 24-core dengan unit Ray Tracing hardware, FPU & SIMD paralel. Sangat kencang di Render 3D & Gaming!",
		Code: `chip "RayCore-G1 GPU" {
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
		ID:          "v-half-adder",
		Language:    "verilog",
		Name:        "half_adder (Verilog)",
		Category:    "Verilog Gate-Level",
		Difficulty:  "Pemula",
		Node:        "28nm",
		Description: "Verilog-2001 structural asli memakai gate primitive xor dan and (14 transistor eksak).",
		Code: `(* node = "28nm", voltage = "1.10V", cores = 1, arch = "logic" *)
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
		ID:          "v-alu-8bit",
		Language:    "verilog",
		Name:        "alu_8bit (Verilog)",
		Category:    "Verilog Behavioral RTL",
		Difficulty:  "Menengah",
		Node:        "5nm",
		Description: "ALU 8-bit sinkron dengan always @(posedge clk), reset sinkron, dan case(op) ala industri.",
		Code: `(* node = "5nm", voltage = "0.80V", cores = 8, arch = "cpu" *)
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
		ID:          "v-blackwell-pe",
		Language:    "verilog",
		Name:        "blackwell_ai_pe (Verilog)",
		Category:    "Verilog 2nm AI Tensor",
		Difficulty:  "Mahir",
		Node:        "2nm",
		Description: "Processing Element AI 2nm High-NA EUV bergaya Blackwell dengan pipeline Verilog & Hard-IP Tensor.",
		Code: `(* node = "2nm", voltage = "0.66V", cores = 24, arch = "npu" *)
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
		ID:          "v-raycore-shader",
		Language:    "verilog",
		Name:        "raycore_shader (Verilog)",
		Category:    "Verilog 3nm GPU",
		Difficulty:  "Mahir",
		Node:        "3nm",
		Description: "Shader core GPU 3nm dengan pipeline Ray Tracing, FPU, SIMD, dan L2 Cache.",
		Code: `(* node = "3nm", voltage = "0.76V", cores = 20, arch = "gpu" *)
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
}

// AiManualMarkdown is the compact, unambiguous specification designed to be copied into any AI assistant.
const AiManualMarkdown = "# Spesifikasi Bahasa SiliconHDL (untuk SiliconForge Chip Simulator)\n\n" +
	"Anda adalah insinyur arsitektur chip profesional. Buatkan kode **SiliconHDL** yang valid dan optimal sesuai aturan berikut. **Outputkan HANYA blok kode SiliconHDL tanpa teks penjelasan panjang** (kecuali diminta).\n\n" +
	"## 1. Struktur Dasar\n" +
	"```text\n" +
	"chip \"NamaChip\" {\n" +
	"  node: 3nm;          // Pilihan: 28nm | 14nm | 7nm | 5nm | 3nm | 2nm\n" +
	"  voltage: 0.76V;     // Rentang aman: 0.50V - 1.50V\n" +
	"  cores: 8;           // Rentang: 1 - 64\n" +
	"  arch: \"cpu\";        // Pilihan: \"logic\" | \"cpu\" | \"gpu\" | \"npu\" | \"custom\"\n\n" +
	"  input a[16], b[16], op[2];\n" +
	"  output out[16];\n\n" +
	"  wire tmp[16] = ALU(a, b, op);\n" +
	"  reg stage1[16] = CACHE(tmp, a);   // 'reg' = pipeline register (memotong critical path -> GHz naik!)\n" +
	"  out = stage1;\n" +
	"}\n" +
	"```\n\n" +
	"## 2. Aturan Penting\n" +
	"- Gunakan **hanya** operator yang terdaftar di bawah ini.\n" +
	"- Tidak boleh ada **combinational loop** (sinyal merujuk ke dirinya sendiri).\n" +
	"- Setiap `output` wajib di-assign minimal satu kali.\n" +
	"- **Trik Optimasi Clock Speed (GHz)**: Gunakan `reg` di antara blok berat (seperti `MATMUL`, `TENSOR`, `RAY_UNIT`, `FPU`, `MUL`, `DIV`) untuk memotong jalur logika terpanjang (*critical path*).\n" +
	"- **Trade-off Nanometer**:\n" +
	"  - `28nm`/`14nm`: sangat murah, yield tinggi, suhu dingin, clock lebih lambat.\n" +
	"  - `7nm`/`5nm`: era EUV 13.5nm, seimbang untuk CPU/GPU efisien.\n" +
	"  - `3nm`/`2nm`: GAAFET EUV / High-NA EUV, transistor super rapat & kencang, tapi lebih mahal & rawan defect.\n" +
	"- **Trade-off Voltage**: Menaikkan voltage sedikit menaikkan GHz, tetapi konsumsi daya naik kuadratik ($V^2$) sehingga lebih mudah *thermal throttling* (>92°C).\n\n" +
	"## 3. Daftar Operator SiliconHDL yang Valid\n" +
	"### Gerbang Logika Dasar (1–N bit, edukatif)\n" +
	"- `NOT(a)` — inverter (2 Tr/bit, 18ps)\n" +
	"- `NAND(a, b, ...)` — universal gate (4 Tr/bit, 22ps)\n" +
	"- `NOR(a, b, ...)` — NOR gate (4 Tr/bit, 24ps)\n" +
	"- `AND(a, b, ...)` — AND gate (6 Tr/bit, 28ps)\n" +
	"- `OR(a, b, ...)` — OR gate (6 Tr/bit, 28ps)\n" +
	"- `XOR(a, b, ...)` — Exclusive OR, dasar adder & crypto (8 Tr/bit, 36ps)\n" +
	"- `XNOR(a, b, ...)` — Exclusive NOR (8 Tr/bit, 38ps)\n\n" +
	"### Routing & Shift\n" +
	"- `MUX(sel, d0, d1, ...)` — multiplexer (3..9 argumen)\n" +
	"- `SHL(a, amt)`, `SHR(a, amt)` — bit shift\n" +
	"- `CONCAT(a, b, ...)` — gabung bit\n\n" +
	"### Matematika Integer\n" +
	"- `ADD(a, b)`, `SUB(a, b)`, `CMP(a, b)`\n" +
	"- `MUL(a, b)`, `DIV(a, b)`\n" +
	"- `ALU(a, b, op)` — sangat bagus untuk CPU & Compute\n\n" +
	"### Compute, Vektor & 3D\n" +
	"- `FPU(a, b, op)` — bagus untuk 3D Render & Gaming\n" +
	"- `SIMD(a, b, op)` — bagus untuk AI, 3D Render & Gaming\n" +
	"- `RAY_UNIT(a, b, op)` — akselerator utama 3D Render & Gaming RT\n\n" +
	"### AI & Tensor\n" +
	"- `MATMUL(a, b, acc)` — mesin GEMM untuk AI Training\n" +
	"- `TENSOR(a, b, mode)` — akselerator utama AI Training\n" +
	"- `ACCUM(a, b, c)` — akumulator hasil tensor\n\n" +
	"### Memori & Kontrol\n" +
	"- `CACHE(a, b)`, `SRAM(a, b)` — menurunkan bottleneck semua workload\n" +
	"- `BRANCH_PRED(a, b)` — sangat bagus untuk Gaming & CPU\n" +
	"- `DMA(a, b)` — streaming data paralel untuk AI & GPU\n\n" +
	"## 4. Target Benchmark\n" +
	"- **AI Training**: perbanyak `TENSOR`, `MATMUL`, `ACCUM`, `SIMD`, `SRAM`, `DMA`, `cores`.\n" +
	"- **3D Render**: perbanyak `RAY_UNIT`, `FPU`, `SIMD`, `MUL`, `CACHE`, `SRAM`, `cores`.\n" +
	"- **Gaming**: utamakan clock GHz tinggi (pakai `reg`), `BRANCH_PRED`, `CACHE`, `ALU`, `FPU`, `SIMD`, `RAY_UNIT`.\n" +
	"- **Compute**: utamakan `ALU`, `ADD`, `XOR`, `SHL`, `MUL`, `CACHE`, pipeline `reg`, dan `cores`.\n"

// AiManualVerilogMarkdown documents real Verilog-2001 RTL synthesis rules for Advance Mode AI prompting.
const AiManualVerilogMarkdown = "# Spesifikasi Mode Advance Verilog-2001 (SiliconForge RTL Synthesizer)\n\n" +
	"Anda adalah senior RTL design engineer. Buatkan kode **Verilog-2001** yang valid, synthesizable, dan optimal untuk simulator SiliconForge. **Outputkan HANYA blok kode Verilog.**\n\n" +
	"## 1. Atribut Sintesis (Wajib di atas `module`)\n" +
	"```verilog\n" +
	"(* node = \"2nm\", voltage = \"0.66V\", cores = 24, arch = \"npu\" *)\n" +
	"module nama_chip (\n" +
	"  input  wire       clk,\n" +
	"  input  wire       rst,\n" +
	"  input  wire [7:0] a,\n" +
	"  input  wire [7:0] b,\n" +
	"  input  wire [1:0] op,\n" +
	"  output reg  [7:0] y\n" +
	");\n" +
	"  reg [7:0] s1;\n" +
	"  always @(posedge clk) begin\n" +
	"    if (rst) begin\n" +
	"      y <= 8'd0;\n" +
	"    end else begin\n" +
	"      s1 <= ALU(a, b, op);\n" +
	"      y  <= CACHE(s1, a);\n" +
	"    end\n" +
	"  end\n" +
	"endmodule\n" +
	"```\n" +
	"Atau pakai directive komentar: `// @node 2nm`, `// @voltage 0.66V`, `// @cores 24`, `// @arch npu`.\n\n" +
	"## 2. Sintaks Verilog yang Didukung\n" +
	"- Header ANSI & non-ANSI (`input wire [W-1:0]`, `output reg [W-1:0]`). Pin `clk`/`clock` dan `rst`/`rst_n` otomatis dikenali sebagai clock & reset sinkron.\n" +
	"- **Structural Gate-Level Primitives**: `and`, `or`, `xor`, `xnor`, `nand`, `nor`, `not` (contoh: `xor u1 (sum, a, b);`).\n" +
	"- **Continuous assign & operator**: `assign`, `?:`, `+`, `-`, `*`, `/`, `&`, `|`, `^`, `~`, `<<`, `>>`, `==`, `>`, `<`, `{a, b}`.\n" +
	"- **Behavioral RTL**: `always @(posedge clk)` (sintesis flip-flop/pipeline `reg`), `always @(*)`, `if (rst) ... else ...`, `if/else`, `case ... default: ... endcase`.\n" +
	"- **Sized literals**: `1'b0`, `2'b10`, `8'd0`, `8'hFF`.\n\n" +
	"## 3. Hard-IP Macro SiliconForge (boleh dipanggil di dalam Verilog)\n" +
	"- **AI / Tensor**: `MATMUL(a, b, acc)`, `TENSOR(a, b, mode)`, `ACCUM(a, b, c)`\n" +
	"- **3D / Vector / GPU**: `RAY_UNIT(a, b, sel)`, `FPU(a, b, op)`, `SIMD(a, b, op)`\n" +
	"- **Math / CPU**: `ALU(a, b, op)`, `ADD(a, b)`, `SUB(a, b)`, `MUL(a, b)`, `DIV(a, b)`\n" +
	"- **Memory & Control**: `SRAM(a, b)`, `CACHE(a, b)`, `DMA(a, b)`, `BRANCH_PRED(a, b)`\n\n" +
	"## 4. Tips Timing & Sign-Off (STA / DRC / Shmoo)\n" +
	"- Pisahkan setiap blok berat dengan `reg` di dalam `always @(posedge clk)` agar *Setup Slack* positif dan *Fmax* tinggi.\n" +
	"- Hindari combinational feedback loop dan jaga `estPeakTempC <= 92°C` dengan undervolt ringan pada node 2nm/3nm.\n"
