package hdl

// Diagnostic represents a compiler error or warning returned to the studio.
type Diagnostic struct {
	Line     int    `json:"line"`
	Column   int    `json:"column"`
	Severity string `json:"severity"` // "error" | "warning"
	Message  string `json:"message"`
	Hint     string `json:"hint,omitempty"`
}

// NodeSpec describes physical characteristics of a semiconductor process node.
type NodeSpec struct {
	Name          string  `json:"name"`
	Lithography   string  `json:"lithography"`
	WavelengthNm  float64 `json:"wavelengthNm"`
	NA            float64 `json:"na"`
	SpeedFactor   float64 `json:"speedFactor"`
	DensityMTrMm2 float64 `json:"densityMTrMm2"`
	NominalVolt   float64 `json:"nominalVolt"`
	PowerFactor   float64 `json:"powerFactor"`
	DefectDensity float64 `json:"defectDensity"`
	MetalLayers   int     `json:"metalLayers"`
	CostPerMm2    float64 `json:"costPerMm2"`
	Description   string  `json:"description"`
}

// ComponentSpec documents an available SiliconHDL operator/macro block.
type ComponentSpec struct {
	Op                string  `json:"op"`
	Category          string  `json:"category"` // "gate" | "routing" | "math" | "compute" | "ai" | "memory" | "control"
	MinArgs           int     `json:"minArgs"`
	MaxArgs           int     `json:"maxArgs"` // -1 for variadic
	LogicTrPerBit     float64 `json:"logicTrPerBit"`
	MacroTrScale      float64 `json:"macroTrScale"` // scaled silicon transistors per instance per width factor
	DelayPs           float64 `json:"delayPs"`
	DynamicPowerMw    float64 `json:"dynamicPowerMw"`
	Color             string  `json:"color"`
	BestFor           string  `json:"bestFor"`
	Description       string  `json:"description"`
}

// PortDecl is an input or output declaration on a chip.
type PortDecl struct {
	Name  string `json:"name"`
	Dir   string `json:"dir"` // "input" | "output"
	Width int    `json:"width"`
	Line  int    `json:"line"`
}

// Expr represents a SiliconHDL expression AST node.
type Expr struct {
	Kind   string  // "ident" | "literal" | "call"
	Name   string  // identifier or uppercase op name
	Value  uint64  // literal numeric value
	Width  int     // inferred width
	Args   []*Expr // call arguments
	Line   int
	Column int
}

// Stmt represents a wire, reg, or output assignment statement.
type Stmt struct {
	Kind   string // "wire" | "reg" | "assign"
	Name   string
	Width  int // 0 means infer width
	Expr   *Expr
	Line   int
	Column int
}

// ChipAST is the parsed representation of a SiliconHDL or Verilog-2001 source file.
type ChipAST struct {
	Language string // "siliconhdl" | "verilog"
	Name     string
	Node     string
	Voltage  float64
	Cores    int
	Arch     string
	HasClock bool
	HasReset bool
	Inputs   []PortDecl
	Outputs  []PortDecl
	Stmts    []Stmt
}

// FloorplanBlock is a normalized 2D rectangle (0..1) on the physical die canvas.
type FloorplanBlock struct {
	ID          string  `json:"id"`
	Label       string  `json:"label"`
	Category    string  `json:"category"`
	Color       string  `json:"color"`
	X           float64 `json:"x"`
	Y           float64 `json:"y"`
	W           float64 `json:"w"`
	H           float64 `json:"h"`
	Transistors int64   `json:"transistors"`
}

// SignalValue holds a binary & decimal value for a single test vector port.
type SignalValue struct {
	Name    string `json:"name"`
	Width   int    `json:"width"`
	Decimal uint64 `json:"decimal"`
	Binary  string `json:"binary"`
}

// TestVector is a single evaluated binary truth-table row.
type TestVector struct {
	Index   int           `json:"index"`
	Inputs  []SignalValue `json:"inputs"`
	Outputs []SignalValue `json:"outputs"`
	Passed  bool          `json:"passed"`
}

// VerificationResult reports real binary logic verification results.
type VerificationResult struct {
	Passed  bool         `json:"passed"`
	Summary string       `json:"summary"`
	Vectors []TestVector `json:"vectors"`
}

// ChipMetrics captures synthesized hardware characteristics.
type ChipMetrics struct {
	LogicTransistors int64            `json:"logicTransistors"`
	Transistors      int64            `json:"transistors"`
	GateCount        int              `json:"gateCount"`
	RegisterCount    int              `json:"registerCount"`
	PipelineStages   int              `json:"pipelineStages"`
	CriticalPathPs   float64          `json:"criticalPathPs"`
	CriticalPath     []string         `json:"criticalPath"`
	MaxClockGHz      float64          `json:"maxClockGHz"`
	DieAreaMm2       float64          `json:"dieAreaMm2"`
	TDPWatts         float64          `json:"tdpWatts"`
	ThermalDensity   float64          `json:"thermalDensity"`
	EstPeakTempC     float64          `json:"estPeakTempC"`
	OpCounts         map[string]int   `json:"opCounts"`
	CategoryCounts   map[string]int   `json:"categoryCounts"`
}

// TimingStage represents one stage along the static timing critical path.
type TimingStage struct {
	Node         string  `json:"node"`
	Op           string  `json:"op"`
	DelayPs      float64 `json:"delayPs"`
	CumulativePs float64 `json:"cumulativePs"`
}

// StaticTimingReport mimics a Synopsys PrimeTime STA report.
type StaticTimingReport struct {
	TargetClockGHz float64       `json:"targetClockGHz"`
	TargetPeriodPs float64       `json:"targetPeriodPs"`
	ArrivalTimePs  float64       `json:"arrivalTimePs"`
	SetupSlackPs   float64       `json:"setupSlackPs"`
	HoldSlackPs    float64       `json:"holdSlackPs"`
	FmaxGHz        float64       `json:"fmaxGHz"`
	TimingMet      bool          `json:"timingMet"`
	PathStages     []TimingStage `json:"pathStages"`
}

// SignoffCheck represents one DRC/LVS/ERC/STA/IR-DROP/SIM sign-off assertion.
type SignoffCheck struct {
	ID       string `json:"id"`
	Category string `json:"category"` // "DRC"|"LVS"|"ERC"|"STA"|"IR-DROP"|"SIM"
	Name     string `json:"name"`
	Status   string `json:"status"` // "PASS"|"WARN"|"FAIL"
	Detail   string `json:"detail"`
}

// WaveformSignal holds sampled signal transitions across simulated clock cycles.
type WaveformSignal struct {
	Name     string   `json:"name"`
	Dir      string   `json:"dir"` // "clk"|"rst"|"input"|"output"
	Width    int      `json:"width"`
	Values   []string `json:"values"`
	Decimals []uint64 `json:"decimals"`
}

// WaveformData holds multi-cycle GTKWave-style digital simulation waveforms.
type WaveformData struct {
	Cycles          int              `json:"cycles"`
	ClockPeriodPs   float64          `json:"clockPeriodPs"`
	PipelineLatency int              `json:"pipelineLatency"`
	HasClock        bool             `json:"hasClock"`
	HasReset        bool             `json:"hasReset"`
	Signals         []WaveformSignal `json:"signals"`
}

// CompileResult is the full output returned by the SiliconHDL / Verilog compiler.
type CompileResult struct {
	Success      bool               `json:"success"`
	Language     string             `json:"language"` // "siliconhdl" | "verilog"
	ChipName     string             `json:"chipName"`
	Node         string             `json:"node"`
	NodeSpec     NodeSpec           `json:"nodeSpec"`
	Voltage      float64            `json:"voltage"`
	Cores        int                `json:"cores"`
	Arch         string             `json:"arch"`
	Inputs       []PortDecl         `json:"inputs"`
	Outputs      []PortDecl         `json:"outputs"`
	Metrics      ChipMetrics        `json:"metrics"`
	Floorplan    []FloorplanBlock   `json:"floorplan"`
	Verification VerificationResult `json:"verification"`
	STA          StaticTimingReport `json:"sta"`
	Signoff      []SignoffCheck     `json:"signoff"`
	Waveform     WaveformData       `json:"waveform"`
	Diagnostics  []Diagnostic       `json:"diagnostics"`
}

// Preset defines a starter chip design for the studio and handbook.
type Preset struct {
	ID          string `json:"id"`
	Language    string `json:"language"` // "siliconhdl" | "verilog"
	Name        string `json:"name"`
	Category    string `json:"category"`
	Difficulty  string `json:"difficulty"`
	Description string `json:"description"`
	Node        string `json:"node"`
	Code        string `json:"code"`
}

// NodeSpecs lists all supported fabrication process nodes.
var NodeSpecs = []NodeSpec{
	{
		Name:          "28nm",
		Lithography:   "DUV 193nm",
		WavelengthNm:  193,
		NA:            0.93,
		SpeedFactor:   1.00,
		DensityMTrMm2: 12,
		NominalVolt:   1.10,
		PowerFactor:   1.00,
		DefectDensity: 0.04,
		MetalLayers:   8,
		CostPerMm2:    0.18,
		Description:   "Node klasik sangat stabil dan murah, cocok untuk edukasi dasar & IoT.",
	},
	{
		Name:          "14nm",
		Lithography:   "DUV Multi-Pattern",
		WavelengthNm:  193,
		NA:            1.35,
		SpeedFactor:   1.45,
		DensityMTrMm2: 34,
		NominalVolt:   0.95,
		PowerFactor:   0.72,
		DefectDensity: 0.07,
		MetalLayers:   10,
		CostPerMm2:    0.32,
		Description:   "FinFET generasi awal dengan keseimbangan biaya dan kecepatan yang baik.",
	},
	{
		Name:          "7nm",
		Lithography:   "EUV 13.5nm (0.33NA)",
		WavelengthNm:  13.5,
		NA:            0.33,
		SpeedFactor:   1.95,
		DensityMTrMm2: 92,
		NominalVolt:   0.85,
		PowerFactor:   0.54,
		DefectDensity: 0.11,
		MetalLayers:   13,
		CostPerMm2:    0.58,
		Description:   "Gerbang masuk era Extreme Ultraviolet (EUV) dengan efisiensi daya tinggi.",
	},
	{
		Name:          "5nm",
		Lithography:   "EUV 13.5nm (0.33NA)",
		WavelengthNm:  13.5,
		NA:            0.33,
		SpeedFactor:   2.35,
		DensityMTrMm2: 155,
		NominalVolt:   0.80,
		PowerFactor:   0.45,
		DefectDensity: 0.15,
		MetalLayers:   15,
		CostPerMm2:    0.85,
		Description:   "Kepadatan transistor sangat tinggi untuk CPU modern & GPU mid-high.",
	},
	{
		Name:          "3nm",
		Lithography:   "GAAFET EUV 13.5nm",
		WavelengthNm:  13.5,
		NA:            0.33,
		SpeedFactor:   2.75,
		DensityMTrMm2: 225,
		NominalVolt:   0.75,
		PowerFactor:   0.38,
		DefectDensity: 0.22,
		MetalLayers:   16,
		CostPerMm2:    1.25,
		Description:   "Flagship mobile & desktop modern. Cepat, rapat, namun yield mulai menantang.",
	},
	{
		Name:          "2nm",
		Lithography:   "GAAFET High-NA EUV",
		WavelengthNm:  13.5,
		NA:            0.55,
		SpeedFactor:   3.15,
		DensityMTrMm2: 310,
		NominalVolt:   0.70,
		PowerFactor:   0.33,
		DefectDensity: 0.31,
		MetalLayers:   18,
		CostPerMm2:    1.85,
		Description:   "Teknologi mutakhir High-NA EUV. Performa puncak dengan biaya & risiko defect tinggi.",
	},
}

// GetNodeSpec returns a process node definition by name.
func GetNodeSpec(name string) (NodeSpec, bool) {
	for _, n := range NodeSpecs {
		if n.Name == name {
			return n, true
		}
	}
	return NodeSpec{}, false
}

// ComponentCatalog defines all SiliconHDL operators and macro blocks.
var ComponentCatalog = []ComponentSpec{
	// Basic Logic Gates (exact transistor counts for educational clarity)
	{Op: "NOT", Category: "gate", MinArgs: 1, MaxArgs: 1, LogicTrPerBit: 2, MacroTrScale: 0, DelayPs: 18, DynamicPowerMw: 0.05, Color: "#38bdf8", BestFor: "Edukasi & Kontrol", Description: "Inverter biner (membalik 0↔1). 2 transistor per bit."},
	{Op: "NAND", Category: "gate", MinArgs: 2, MaxArgs: 4, LogicTrPerBit: 4, MacroTrScale: 0, DelayPs: 22, DynamicPowerMw: 0.08, Color: "#38bdf8", BestFor: "Edukasi & Logika", Description: "Universal logic gate. 4 transistor per bit."},
	{Op: "NOR", Category: "gate", MinArgs: 2, MaxArgs: 4, LogicTrPerBit: 4, MacroTrScale: 0, DelayPs: 24, DynamicPowerMw: 0.08, Color: "#38bdf8", BestFor: "Edukasi & Logika", Description: "Gerbang NOR biner. 4 transistor per bit."},
	{Op: "AND", Category: "gate", MinArgs: 2, MaxArgs: 4, LogicTrPerBit: 6, MacroTrScale: 0, DelayPs: 28, DynamicPowerMw: 0.10, Color: "#0ea5e9", BestFor: "Edukasi & Masking", Description: "Menghasilkan 1 hanya jika semua input 1. 6 transistor per bit."},
	{Op: "OR", Category: "gate", MinArgs: 2, MaxArgs: 4, LogicTrPerBit: 6, MacroTrScale: 0, DelayPs: 28, DynamicPowerMw: 0.10, Color: "#0ea5e9", BestFor: "Edukasi & Kontrol", Description: "Menghasilkan 1 jika minimal satu input 1. 6 transistor per bit."},
	{Op: "XOR", Category: "gate", MinArgs: 2, MaxArgs: 4, LogicTrPerBit: 8, MacroTrScale: 0, DelayPs: 36, DynamicPowerMw: 0.14, Color: "#22d3ee", BestFor: "Adder & Compute", Description: "Exclusive OR — dasar penjumlahan biner & kriptografi. 8 transistor per bit."},
	{Op: "XNOR", Category: "gate", MinArgs: 2, MaxArgs: 4, LogicTrPerBit: 8, MacroTrScale: 0, DelayPs: 38, DynamicPowerMw: 0.14, Color: "#22d3ee", BestFor: "Komparator", Description: "Menghasilkan 1 jika input sama. 8 transistor per bit."},

	// Routing & Shift
	{Op: "MUX", Category: "routing", MinArgs: 3, MaxArgs: 9, LogicTrPerBit: 12, MacroTrScale: 2000, DelayPs: 48, DynamicPowerMw: 0.25, Color: "#818cf8", BestFor: "Pemilih Data / ALU", Description: "Multiplexer MUX(sel, d0, d1, ...) memilih jalur sinyal sesuai sel."},
	{Op: "SHL", Category: "routing", MinArgs: 2, MaxArgs: 2, LogicTrPerBit: 8, MacroTrScale: 1000, DelayPs: 30, DynamicPowerMw: 0.15, Color: "#818cf8", BestFor: "Compute & Hash", Description: "Geser bit ke kiri (perkalian cepat pangkat 2)."},
	{Op: "SHR", Category: "routing", MinArgs: 2, MaxArgs: 2, LogicTrPerBit: 8, MacroTrScale: 1000, DelayPs: 30, DynamicPowerMw: 0.15, Color: "#818cf8", BestFor: "Compute & Hash", Description: "Geser bit ke kanan (pembagian cepat pangkat 2)."},
	{Op: "CONCAT", Category: "routing", MinArgs: 2, MaxArgs: 4, LogicTrPerBit: 1, MacroTrScale: 200, DelayPs: 12, DynamicPowerMw: 0.04, Color: "#818cf8", BestFor: "Bus Packing", Description: "Menggabungkan beberapa jalur bit menjadi satu bus."},

	// Integer Math
	{Op: "ADD", Category: "math", MinArgs: 2, MaxArgs: 2, LogicTrPerBit: 28, MacroTrScale: 80000, DelayPs: 95, DynamicPowerMw: 0.80, Color: "#34d399", BestFor: "Compute & CPU", Description: "Full-adder multi-bit untuk penjumlahan biner cepat."},
	{Op: "SUB", Category: "math", MinArgs: 2, MaxArgs: 2, LogicTrPerBit: 32, MacroTrScale: 90000, DelayPs: 102, DynamicPowerMw: 0.85, Color: "#34d399", BestFor: "Compute & CPU", Description: "Pengurangan biner (two's complement)."},
	{Op: "CMP", Category: "math", MinArgs: 2, MaxArgs: 2, LogicTrPerBit: 22, MacroTrScale: 60000, DelayPs: 78, DynamicPowerMw: 0.55, Color: "#34d399", BestFor: "Gaming & Branching", Description: "Membandingkan dua nilai (output 1 jika a > b)."},
	{Op: "MUL", Category: "math", MinArgs: 2, MaxArgs: 2, LogicTrPerBit: 160, MacroTrScale: 1800000, DelayPs: 220, DynamicPowerMw: 2.60, Color: "#10b981", BestFor: "3D Render & DSP", Description: "Multiplier integer paralel; butuh banyak transistor & delay lebih panjang."},
	{Op: "DIV", Category: "math", MinArgs: 2, MaxArgs: 2, LogicTrPerBit: 240, MacroTrScale: 2600000, DelayPs: 310, DynamicPowerMw: 3.10, Color: "#10b981", BestFor: "Workstation", Description: "Divider hardware; delay panjang (sarankan tambah reg pipeline setelahnya)."},
	{Op: "ALU", Category: "math", MinArgs: 2, MaxArgs: 3, LogicTrPerBit: 320, MacroTrScale: 12000000, DelayPs: 240, DynamicPowerMw: 3.80, Color: "#059669", BestFor: "CPU & Gaming", Description: "Arithmetic Logic Unit terpadu: ALU(a, b, op)."},

	// Compute / Vector / 3D
	{Op: "FPU", Category: "compute", MinArgs: 2, MaxArgs: 3, LogicTrPerBit: 480, MacroTrScale: 32000000, DelayPs: 295, DynamicPowerMw: 6.20, Color: "#f59e0b", BestFor: "3D Render & Gaming", Description: "Floating-Point Unit untuk fisika game, shader, dan simulasi 3D."},
	{Op: "SIMD", Category: "compute", MinArgs: 2, MaxArgs: 3, LogicTrPerBit: 620, MacroTrScale: 48000000, DelayPs: 260, DynamicPowerMw: 7.50, Color: "#fb923c", BestFor: "AI, 3D & Gaming", Description: "Unit vektor paralel (memproses banyak data dalam 1 siklus)."},
	{Op: "RAY_UNIT", Category: "compute", MinArgs: 2, MaxArgs: 3, LogicTrPerBit: 760, MacroTrScale: 72000000, DelayPs: 320, DynamicPowerMw: 9.80, Color: "#f97316", BestFor: "3D Render & Gaming RT", Description: "Akselerator Ray Tracing hardware untuk BVH & pantulan cahaya 3D."},

	// AI / Tensor
	{Op: "MATMUL", Category: "ai", MinArgs: 2, MaxArgs: 3, LogicTrPerBit: 840, MacroTrScale: 85000000, DelayPs: 310, DynamicPowerMw: 10.50, Color: "#a855f7", BestFor: "AI Training", Description: "Mesin perkalian matriks (GEMM) inti untuk neural network & LLM."},
	{Op: "TENSOR", Category: "ai", MinArgs: 2, MaxArgs: 3, LogicTrPerBit: 1120, MacroTrScale: 120000000, DelayPs: 340, DynamicPowerMw: 14.00, Color: "#c084fc", BestFor: "AI Training & Inference", Description: "Tensor Core matriks FP16/BF16 throughput super tinggi."},
	{Op: "ACCUM", Category: "ai", MinArgs: 1, MaxArgs: 3, LogicTrPerBit: 220, MacroTrScale: 16000000, DelayPs: 140, DynamicPowerMw: 2.20, Color: "#d8b4fe", BestFor: "AI Training", Description: "Accumulator berpresisi tinggi untuk penjumlahan hasil tensor."},

	// Memory & Control
	{Op: "CACHE", Category: "memory", MinArgs: 1, MaxArgs: 2, LogicTrPerBit: 192, MacroTrScale: 95000000, DelayPs: 135, DynamicPowerMw: 3.60, Color: "#ec4899", BestFor: "Semua Benchmark", Description: "Cache SRAM berkecepatan tinggi dekat core untuk menekan latency memori."},
	{Op: "SRAM", Category: "memory", MinArgs: 1, MaxArgs: 2, LogicTrPerBit: 160, MacroTrScale: 110000000, DelayPs: 145, DynamicPowerMw: 3.10, Color: "#f472b6", BestFor: "AI Training & GPU", Description: "Scratchpad memory on-die super lebar untuk bobot AI & tekstur 3D."},
	{Op: "BRANCH_PRED", Category: "control", MinArgs: 1, MaxArgs: 2, LogicTrPerBit: 140, MacroTrScale: 18000000, DelayPs: 110, DynamicPowerMw: 1.90, Color: "#eab308", BestFor: "Gaming & CPU", Description: "Branch predictor untuk menjaga pipeline tetap penuh di game & logika bercabang."},
	{Op: "DMA", Category: "control", MinArgs: 1, MaxArgs: 2, LogicTrPerBit: 130, MacroTrScale: 14000000, DelayPs: 115, DynamicPowerMw: 1.70, Color: "#facc15", BestFor: "AI & Streaming 3D", Description: "Direct Memory Access controller untuk aliran data paralel tanpa membebani core."},
}

var componentMap map[string]ComponentSpec

func init() {
	componentMap = make(map[string]ComponentSpec, len(ComponentCatalog))
	for _, c := range ComponentCatalog {
		componentMap[c.Op] = c
	}
}

// GetComponentSpec returns operator metadata by uppercase name.
func GetComponentSpec(op string) (ComponentSpec, bool) {
	c, ok := componentMap[op]
	return c, ok
}
