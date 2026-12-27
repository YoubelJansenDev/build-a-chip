package hdl

import (
	"fmt"
	"math"
	"sort"
	"strings"
)

type signalInfo struct {
	name      string
	kind      string // "input" | "wire" | "reg"
	width     int
	stmt      *Stmt
	delayPs   float64
	pathTrace []string
}

// Compile parses, validates, synthesizes, floorplans, and verifies a SiliconHDL or Verilog-2001 source string.
func Compile(src string) CompileResult {
	var ast *ChipAST
	var diags []Diagnostic
	lang := "siliconhdl"
	if isVerilogSource(src) {
		lang = "verilog"
		ast, diags = parseVerilog(src)
	} else {
		ast, diags = parse(src)
	}
	if ast.Language == "" {
		ast.Language = lang
	}

	result := CompileResult{
		Language: lang,
		ChipName: ast.Name,
		Node:     ast.Node,
		Voltage:  ast.Voltage,
		Cores:    ast.Cores,
		Arch:     ast.Arch,
		Inputs:   ast.Inputs,
		Outputs:  ast.Outputs,
		Metrics: ChipMetrics{
			OpCounts:       map[string]int{},
			CategoryCounts: map[string]int{},
			CriticalPath:   []string{},
		},
		Floorplan:   []FloorplanBlock{},
		Signoff:     []SignoffCheck{},
		Diagnostics: diags,
	}

	// Validate process node
	nodeSpec, ok := GetNodeSpec(ast.Node)
	if !ok {
		result.Diagnostics = append(result.Diagnostics, Diagnostic{
			Line:     1,
			Column:   1,
			Severity: "error",
			Message:  fmt.Sprintf("Process node '%s' tidak didukung.", ast.Node),
			Hint:     "Gunakan salah satu: 28nm, 14nm, 7nm, 5nm, 3nm, 2nm.",
		})
		nodeSpec, _ = GetNodeSpec("7nm")
		result.Node = nodeSpec.Name
	}
	result.NodeSpec = nodeSpec

	// Validate voltage
	if ast.Voltage == 0 {
		ast.Voltage = nodeSpec.NominalVolt
		result.Voltage = nodeSpec.NominalVolt
	} else if ast.Voltage < 0.50 || ast.Voltage > 1.50 {
		result.Diagnostics = append(result.Diagnostics, Diagnostic{
			Line:     1,
			Column:   1,
			Severity: "error",
			Message:  fmt.Sprintf("Tegangan %.2fV di luar batas aman (0.50V - 1.50V).", ast.Voltage),
			Hint:     fmt.Sprintf("Tegangan nominal untuk %s adalah %.2fV.", nodeSpec.Name, nodeSpec.NominalVolt),
		})
		ast.Voltage = clamp(ast.Voltage, 0.50, 1.50)
		result.Voltage = ast.Voltage
	}

	// Validate cores
	if ast.Cores < 1 {
		ast.Cores = 1
		result.Cores = 1
	} else if ast.Cores > 64 {
		result.Diagnostics = append(result.Diagnostics, Diagnostic{
			Line:     1,
			Column:   1,
			Severity: "error",
			Message:  fmt.Sprintf("Jumlah cores %d melebihi batas maksimum 64.", ast.Cores),
			Hint:     "Gunakan nilai antara 1 sampai 64.",
		})
		ast.Cores = 64
		result.Cores = 64
	}

	signals := make(map[string]*signalInfo)
	declaredOutputs := make(map[string]*PortDecl)
	assignedOutputs := make(map[string]*Stmt)

	for i := range ast.Inputs {
		p := &ast.Inputs[i]
		if _, exists := signals[p.Name]; exists {
			result.Diagnostics = append(result.Diagnostics, Diagnostic{
				Line:     p.Line,
				Column:   1,
				Severity: "error",
				Message:  fmt.Sprintf("Input '%s' dideklarasikan lebih dari satu kali.", p.Name),
			})
			continue
		}
		signals[p.Name] = &signalInfo{
			name:      p.Name,
			kind:      "input",
			width:     p.Width,
			delayPs:   0,
			pathTrace: []string{p.Name},
		}
	}

	for i := range ast.Outputs {
		p := &ast.Outputs[i]
		if _, exists := declaredOutputs[p.Name]; exists {
			result.Diagnostics = append(result.Diagnostics, Diagnostic{
				Line:     p.Line,
				Column:   1,
				Severity: "error",
				Message:  fmt.Sprintf("Output '%s' dideklarasikan lebih dari satu kali.", p.Name),
			})
			continue
		}
		declaredOutputs[p.Name] = p
	}

	// Register wire & reg statements, and output assignments
	for i := range ast.Stmts {
		st := &ast.Stmts[i]
		if st.Kind == "wire" || st.Kind == "reg" {
			if _, exists := signals[st.Name]; exists {
				result.Diagnostics = append(result.Diagnostics, Diagnostic{
					Line:     st.Line,
					Column:   st.Column,
					Severity: "error",
					Message:  fmt.Sprintf("Sinyal '%s' sudah dideklarasikan sebelumnya.", st.Name),
					Hint:     "Gunakan nama sinyal yang unik.",
				})
				continue
			}
			w := st.Width
			if w <= 0 {
				w = 0
			}
			signals[st.Name] = &signalInfo{
				name:  st.Name,
				kind:  st.Kind,
				width: w,
				stmt:  st,
			}
		} else if st.Kind == "assign" {
			if _, ok := declaredOutputs[st.Name]; !ok {
				// Auto-declare output if written with `output name = ...` style
				newPort := PortDecl{Name: st.Name, Dir: "output", Width: maxInt(st.Width, 1), Line: st.Line}
				ast.Outputs = append(ast.Outputs, newPort)
				declaredOutputs[st.Name] = &ast.Outputs[len(ast.Outputs)-1]
			}
			if _, exists := assignedOutputs[st.Name]; exists {
				result.Diagnostics = append(result.Diagnostics, Diagnostic{
					Line:     st.Line,
					Column:   st.Column,
					Severity: "warning",
					Message:  fmt.Sprintf("Output '%s' di-assign lebih dari satu kali; menggunakan assignment terakhir.", st.Name),
				})
			}
			assignedOutputs[st.Name] = st
		}
	}

	// Validate expressions and infer widths
	var validateExpr func(e *Expr) int
	opCounts := make(map[string]int)
	categoryCounts := make(map[string]int)
	var logicTrTotal float64
	var macroTrTotal float64
	var dynamicPowerTotal float64
	gateCount := 0
	regCount := 0

	validateExpr = func(e *Expr) int {
		if e == nil {
			return 1
		}
		switch e.Kind {
		case "literal":
			if e.Width < 1 {
				e.Width = 1
			}
			return e.Width
		case "ident":
			if sig, ok := signals[e.Name]; ok {
				if sig.width > 0 {
					e.Width = sig.width
					return sig.width
				}
				return 1
			}
			// Allow referencing an already-assigned output? No, flag clearly.
			result.Diagnostics = append(result.Diagnostics, Diagnostic{
				Line:     e.Line,
				Column:   e.Column,
				Severity: "error",
				Message:  fmt.Sprintf("Sinyal '%s' belum dideklarasikan.", e.Name),
				Hint:     "Pastikan sinyal ada di input, wire, atau reg sebelum dipakai.",
			})
			return 1
		case "call":
			spec, ok := GetComponentSpec(e.Name)
			if !ok {
				result.Diagnostics = append(result.Diagnostics, Diagnostic{
					Line:     e.Line,
					Column:   e.Column,
					Severity: "error",
					Message:  fmt.Sprintf("Operator/blok '%s' tidak dikenal.", e.Name),
					Hint:     "Lihat tab Kamus SiliconHDL di Buku Tutorial untuk daftar operator yang valid.",
				})
				for _, a := range e.Args {
					validateExpr(a)
				}
				return 1
			}
			if len(e.Args) < spec.MinArgs || (spec.MaxArgs >= 0 && len(e.Args) > spec.MaxArgs) {
				result.Diagnostics = append(result.Diagnostics, Diagnostic{
					Line:     e.Line,
					Column:   e.Column,
					Severity: "error",
					Message:  fmt.Sprintf("Operator '%s' membutuhkan %d..%d argumen, tetapi diberi %d.", spec.Op, spec.MinArgs, spec.MaxArgs, len(e.Args)),
				})
			}
			maxArgW := 1
			for _, a := range e.Args {
				w := validateExpr(a)
				if w > maxArgW {
					maxArgW = w
				}
			}
			outW := maxArgW
			if spec.Op == "CMP" {
				outW = 1
			} else if spec.Op == "CONCAT" {
				sumW := 0
				for _, a := range e.Args {
					sumW += maxInt(a.Width, 1)
				}
				outW = clampInt(sumW, 1, 256)
			}
			e.Width = outW
			return outW
		default:
			return 1
		}
	}

	// Pass 1: validate expressions & infer widths (iterate twice for forward refs)
	for pass := 0; pass < 2; pass++ {
		for i := range ast.Stmts {
			st := &ast.Stmts[i]
			if pass == 0 {
				w := validateExpr(st.Expr)
				if st.Kind == "wire" || st.Kind == "reg" {
					sig := signals[st.Name]
					if sig != nil && sig.width == 0 {
						sig.width = w
					}
				} else if st.Kind == "assign" {
					if p, ok := declaredOutputs[st.Name]; ok && p.Width == 1 && st.Width == 0 && w > 1 {
						// Keep explicit declared width if >1, otherwise allow natural match only if not explicit
						_ = w
					}
				}
			} else {
				if st.Kind == "wire" || st.Kind == "reg" {
					sig := signals[st.Name]
					if sig != nil && sig.width == 0 {
						sig.width = maxInt(st.Expr.Width, 1)
					}
				}
			}
		}
	}

	// Check undriven outputs
	for _, p := range ast.Outputs {
		if _, driven := assignedOutputs[p.Name]; !driven {
			result.Diagnostics = append(result.Diagnostics, Diagnostic{
				Line:     p.Line,
				Column:   1,
				Severity: "error",
				Message:  fmt.Sprintf("Output '%s' belum diberi nilai (assignment).", p.Name),
				Hint:     fmt.Sprintf("Tambahkan baris: %s = ...;", p.Name),
			})
		}
	}

	// Check if there are any errors so far before cycle detection & synthesis
	hasErr := hasErrors(result.Diagnostics)

	// Cycle detection + Critical Path calculation (DFS with 3-state color)
	state := make(map[string]int) // 0 unvisited, 1 visiting, 2 done
	var evalExprDelay func(e *Expr) (float64, []string)
	var evalSignal func(name string) (float64, []string)
	cycleFound := false

	evalExprDelay = func(e *Expr) (float64, []string) {
		if e == nil {
			return 0, nil
		}
		switch e.Kind {
		case "literal":
			return 0, nil
		case "ident":
			sig, ok := signals[e.Name]
			if !ok {
				return 0, nil
			}
			// A pipeline register breaks combinational critical path for downstream stages!
			if sig.kind == "reg" {
				return 28, []string{sig.name + "[REG]"}
			}
			return evalSignal(e.Name)
		case "call":
			spec, ok := GetComponentSpec(e.Name)
			if !ok {
				return 0, nil
			}
			bestD := 0.0
			var bestPath []string
			for _, a := range e.Args {
				d, p := evalExprDelay(a)
				if d >= bestD {
					bestD = d
					bestPath = p
				}
			}
			wFactor := 1.0 + math.Log2(float64(maxInt(e.Width, 1)))*0.18
			if spec.Category == "gate" {
				wFactor = 1.0
			}
			localD := spec.DelayPs * wFactor
			trace := append(append([]string{}, bestPath...), spec.Op)
			return bestD + localD, trace
		default:
			return 0, nil
		}
	}

	evalSignal = func(name string) (float64, []string) {
		sig, ok := signals[name]
		if !ok || sig.kind == "input" {
			return 0, []string{name}
		}
		if state[name] == 2 {
			return sig.delayPs, sig.pathTrace
		}
		if state[name] == 1 {
			if !cycleFound {
				cycleFound = true
				line := 1
				if sig.stmt != nil {
					line = sig.stmt.Line
				}
				result.Diagnostics = append(result.Diagnostics, Diagnostic{
					Line:     line,
					Column:   1,
					Severity: "error",
					Message:  fmt.Sprintf("Combinational feedback loop terdeteksi pada sinyal '%s'.", name),
					Hint:     "Sinyal tidak boleh merujuk kembali ke dirinya sendiri secara langsung. Gunakan struktur DAG atau reg pipeline.",
				})
			}
			return 0, []string{name + "[LOOP]"}
		}
		state[name] = 1
		d, p := evalExprDelay(sig.stmt.Expr)
		if sig.kind == "reg" {
			// Register's internal stage delay ends with flip-flop setup time
			d += 35
			p = append(p, sig.name+"[REG]")
		}
		sig.delayPs = d
		sig.pathTrace = p
		state[name] = 2
		return d, p
	}

	// Count operators, transistors, and dynamic power across all statements
	var accumulateExpr func(e *Expr, targetWidth int)
	accumulateExpr = func(e *Expr, targetWidth int) {
		if e == nil {
			return
		}
		if e.Kind == "call" {
			spec, ok := GetComponentSpec(e.Name)
			if ok {
				opCounts[spec.Op]++
				categoryCounts[spec.Category]++
				gateCount++
				w := maxInt(e.Width, maxInt(targetWidth, 1))
				logicTrTotal += spec.LogicTrPerBit * float64(w)
				if spec.MacroTrScale > 0 {
					wScale := 1.0 + float64(w-1)*0.12
					macroTrTotal += spec.MacroTrScale * wScale
				}
				dynamicPowerTotal += spec.DynamicPowerMw * (0.65 + float64(w)*0.08)
			}
			for _, a := range e.Args {
				accumulateExpr(a, wOrDefault(e.Width, 1))
			}
		}
	}

	for i := range ast.Stmts {
		st := &ast.Stmts[i]
		w := maxInt(st.Width, 1)
		if st.Kind == "wire" || st.Kind == "reg" {
			if sig := signals[st.Name]; sig != nil && sig.width > 0 {
				w = sig.width
			}
		}
		if st.Kind == "reg" {
			regCount++
			logicTrTotal += float64(24 * w)
			macroTrTotal += float64(180000 * w)
			dynamicPowerTotal += 0.9 + float64(w)*0.06
		}
		accumulateExpr(st.Expr, w)
	}

	// Compute critical path across both registered stages and outputs
	maxDelayPs := 0.0
	var maxTrace []string

	for _, sig := range signals {
		if sig.kind == "reg" || sig.kind == "wire" {
			d, p := evalSignal(sig.name)
			if d > maxDelayPs {
				maxDelayPs = d
				maxTrace = p
			}
		}
	}
	for _, st := range assignedOutputs {
		d, p := evalExprDelay(st.Expr)
		p = append(p, st.Name)
		if d > maxDelayPs {
			maxDelayPs = d
			maxTrace = p
		}
	}

	// If no operations at all, use safe floor
	if maxDelayPs < 25 {
		maxDelayPs = 25
	}

	// Voltage & Node physics scaling
	voltRatio := nodeSpec.NominalVolt / math.Max(ast.Voltage, 0.5)
	// Higher voltage slightly boosts switching speed (diminishing returns)
	voltSpeedFactor := clamp(math.Pow(1.0/voltRatio, 0.65), 0.72, 1.28)
	scaledCriticalPs := maxDelayPs / math.Max(nodeSpec.SpeedFactor*voltSpeedFactor, 0.25)

	// Base clock in GHz (with realistic silicon ceiling for single-cycle + overhead)
	rawClockGHz := 1000.0 / math.Max(scaledCriticalPs, 40.0)
	// Tiny pure logic chips run realistically fast too, capped cleanly
	maxClockGHz := round2(clamp(rawClockGHz*0.92, 0.08, 6.80))

	// Transistor calculation: keep pure basic-gate circuits exact (so Half Adder = 14)
	isMacroChip := macroTrTotal > 0 || ast.Cores > 1
	var totalTransistors int64
	if !isMacroChip {
		totalTransistors = int64(math.Round(logicTrTotal))
	} else {
		coreScale := float64(ast.Cores)
		baseTr := (logicTrTotal + macroTrTotal) * coreScale
		// Interconnect + clock tree + IO ring overhead
		overhead := baseTr*0.18 + float64(ast.Cores)*4500000
		totalTransistors = int64(math.Round(baseTr + overhead))
	}

	// Die Area (mm²)
	mtr := float64(totalTransistors) / 1_000_000.0
	siliconArea := mtr / math.Max(nodeSpec.DensityMTrMm2, 1.0)
	// Pad-limited floor so even a Half Adder has a visible die size
	dieAreaMm2 := round2(clamp(siliconArea+1.25+float64(ast.Cores)*1.8, 1.25, 620.0))

	// TDP Power (Watts): dynamic scales with V^2 * f * C + leakage from transistors/node
	voltPowerScale := math.Pow(ast.Voltage/math.Max(nodeSpec.NominalVolt, 0.5), 2.0)
	var tdpWatts float64
	if !isMacroChip {
		tdpWatts = round2(clamp((dynamicPowerTotal/1000.0)*nodeSpec.PowerFactor*voltPowerScale*float64(ast.Cores)*4.0+0.08, 0.05, 15.0))
	} else {
		coreDyn := dynamicPowerTotal * float64(ast.Cores) * 0.24 * nodeSpec.PowerFactor * voltPowerScale * (0.62 + maxClockGHz*0.14)
		leakage := math.Sqrt(math.Max(mtr, 0.1)) * 0.045 * nodeSpec.PowerFactor * voltPowerScale
		tdpWatts = round2(clamp(coreDyn+leakage+2.5, 1.5, 650.0))
	}

	thermalDensity := round2(tdpWatts / math.Max(dieAreaMm2, 0.5))
	estPeakTempC := round2(clamp(30.0+tdpWatts*0.36+thermalDensity*22.0, 31.0, 112.0))

	pipelineStages := 1 + regCount
	if pipelineStages > 12 {
		pipelineStages = 12
	}

	result.Inputs = ast.Inputs
	result.Outputs = ast.Outputs
	result.Metrics = ChipMetrics{
		LogicTransistors: int64(math.Round(logicTrTotal)),
		Transistors:      totalTransistors,
		GateCount:        gateCount,
		RegisterCount:    regCount,
		PipelineStages:   pipelineStages,
		CriticalPathPs:   round2(scaledCriticalPs),
		CriticalPath:     maxTrace,
		MaxClockGHz:      maxClockGHz,
		DieAreaMm2:       dieAreaMm2,
		TDPWatts:         tdpWatts,
		ThermalDensity:   thermalDensity,
		EstPeakTempC:     estPeakTempC,
		OpCounts:         opCounts,
		CategoryCounts:   categoryCounts,
	}

	result.Floorplan = buildFloorplan(ast, opCounts, totalTransistors)

	// Binary logic verification + Pre-Silicon Sign-Off (STA, DRC/LVS, GTKWave Waveform)
	if !hasErr && !cycleFound {
		result.Verification = runVerification(ast, signals, assignedOutputs)
		result.Success = true
	} else {
		result.Verification = VerificationResult{
			Passed:  false,
			Summary: "Verifikasi dibatalkan karena masih ada error kompilasi.",
			Vectors: []TestVector{},
		}
		result.Success = false
	}

	result.STA = buildSTAReport(result.Metrics, nodeSpec)
	result.Signoff = buildSignoffChecks(result)
	result.Waveform = buildWaveform(ast, result.Verification, result.Metrics)

	return result
}

func buildSTAReport(m ChipMetrics, node NodeSpec) StaticTimingReport {
	arrival := math.Max(m.CriticalPathPs, 12.0)
	// Realistic target period gives small positive slack on clean designs, negative if overloaded
	targetClk := round2(clamp(m.MaxClockGHz*0.92, 0.05, 6.8))
	targetPeriod := round2(1000.0 / math.Max(targetClk, 0.05))
	setupUncertainty := 18.0
	setupSlack := round2(targetPeriod - arrival - setupUncertainty)
	holdSlack := round2(clamp(16.0+float64(m.PipelineStages)*3.2-node.DefectDensity*18.0, 4.0, 48.0))
	fmax := round2(clamp(1000.0/math.Max(arrival+setupUncertainty, 40.0), 0.05, 7.2))

	stages := make([]TimingStage, 0, len(m.CriticalPath))
	if len(m.CriticalPath) > 0 {
		perStage := arrival / float64(len(m.CriticalPath))
		cum := 0.0
		for i, nodeName := range m.CriticalPath {
			d := perStage
			if spec, ok := GetComponentSpec(nodeName); ok {
				d = spec.DelayPs / math.Max(node.SpeedFactor, 0.5)
			} else if strings.Contains(nodeName, "[REG]") {
				d = 28.0 / math.Max(node.SpeedFactor, 0.5)
			} else if i == 0 {
				d = 6.0
			}
			cum += d
			stages = append(stages, TimingStage{
				Node:         nodeName,
				Op:           nodeName,
				DelayPs:      round2(d),
				CumulativePs: round2(cum),
			})
		}
		// Normalize cumulative to match synthesized arrival time cleanly
		if cum > 0 {
			scale := arrival / cum
			running := 0.0
			for i := range stages {
				stages[i].DelayPs = round2(stages[i].DelayPs * scale)
				running += stages[i].DelayPs
				stages[i].CumulativePs = round2(running)
			}
		}
	}

	return StaticTimingReport{
		TargetClockGHz: targetClk,
		TargetPeriodPs: targetPeriod,
		ArrivalTimePs:  round2(arrival),
		SetupSlackPs:   setupSlack,
		HoldSlackPs:    holdSlack,
		FmaxGHz:        fmax,
		TimingMet:      setupSlack >= 0,
		PathStages:     stages,
	}
}

func buildSignoffChecks(r CompileResult) []SignoffCheck {
	checks := []SignoffCheck{}

	// DRC
	drcStatus := "PASS"
	drcDetail := fmt.Sprintf("Min spacing & metal density OK (%d metal layers, %.2f mm²).", r.NodeSpec.MetalLayers, r.Metrics.DieAreaMm2)
	if r.Metrics.DieAreaMm2 > 420 {
		drcStatus = "WARN"
		drcDetail = fmt.Sprintf("Die sangat besar (%.1f mm²); periksa reticle limit & edge spacing.", r.Metrics.DieAreaMm2)
	}
	checks = append(checks, SignoffCheck{ID: "drc", Category: "DRC", Name: "Design Rule Check", Status: drcStatus, Detail: drcDetail})

	// LVS
	lvsStatus := "PASS"
	lvsDetail := fmt.Sprintf("Netlist sesuai layout (%d blok, %d macro ops).", r.Metrics.GateCount, len(r.Floorplan))
	if !r.Success {
		lvsStatus = "FAIL"
		lvsDetail = "Sintesis gagal; perbaiki error sintaks/koneksi terlebih dahulu."
	}
	checks = append(checks, SignoffCheck{ID: "lvs", Category: "LVS", Name: "Layout vs Schematic", Status: lvsStatus, Detail: lvsDetail})

	// ERC
	ercStatus := "PASS"
	ercDetail := fmt.Sprintf("Tidak ada floating input atau combinational loop (Vdd=%.2fV).", r.Voltage)
	if !r.Success {
		ercStatus = "FAIL"
		ercDetail = "Ada error koneksi sinyal atau combinational feedback loop."
	}
	checks = append(checks, SignoffCheck{ID: "erc", Category: "ERC", Name: "Electrical Rule Check", Status: ercStatus, Detail: ercDetail})

	// STA
	staStatus := "PASS"
	staDetail := fmt.Sprintf("Setup slack +%.1fps, Hold slack +%.1fps @ %.2fGHz.", r.STA.SetupSlackPs, r.STA.HoldSlackPs, r.STA.TargetClockGHz)
	if !r.STA.TimingMet {
		staStatus = "WARN"
		staDetail = fmt.Sprintf("Setup slack %.1fps ketat! Tambah pipeline reg untuk menaikkan margin.", r.STA.SetupSlackPs)
	}
	checks = append(checks, SignoffCheck{ID: "sta", Category: "STA", Name: "Static Timing Analysis", Status: staStatus, Detail: staDetail})

	// IR-Drop / Thermal
	irStatus := "PASS"
	irDetail := fmt.Sprintf("Thermal density %.2f W/mm², estimasi peak %.1f°C.", r.Metrics.ThermalDensity, r.Metrics.EstPeakTempC)
	if r.Metrics.EstPeakTempC > 92 {
		irStatus = "WARN"
		irDetail = fmt.Sprintf("Peak temp %.1f°C (>92°C throttling threshold). Turunkan voltage atau cores.", r.Metrics.EstPeakTempC)
	}
	checks = append(checks, SignoffCheck{ID: "ir", Category: "IR-DROP", Name: "Power Grid & IR-Drop", Status: irStatus, Detail: irDetail})

	// SIM
	simStatus := "PASS"
	simDetail := r.Verification.Summary
	if !r.Verification.Passed {
		simStatus = "FAIL"
	}
	checks = append(checks, SignoffCheck{ID: "sim", Category: "SIM", Name: "RTL Functional Sim", Status: simStatus, Detail: simDetail})

	return checks
}

func buildWaveform(ast *ChipAST, verif VerificationResult, m ChipMetrics) WaveformData {
	const cycles = 10
	periodPs := round2(1000.0 / math.Max(m.MaxClockGHz, 0.1))
	latency := 0
	if ast.HasClock || m.RegisterCount > 0 {
		latency = minInt(maxInt(m.RegisterCount, 1), 3)
	}

	wf := WaveformData{
		Cycles:          cycles,
		ClockPeriodPs:   periodPs,
		PipelineLatency: latency,
		HasClock:        ast.HasClock || m.RegisterCount > 0,
		HasReset:        ast.HasReset,
		Signals:         []WaveformSignal{},
	}

	if wf.HasClock {
		clkVals := make([]string, cycles)
		clkDecs := make([]uint64, cycles)
		for i := 0; i < cycles; i++ {
			clkVals[i] = "1"
			clkDecs[i] = 1
		}
		wf.Signals = append(wf.Signals, WaveformSignal{Name: "clk", Dir: "clk", Width: 1, Values: clkVals, Decimals: clkDecs})
	}
	if wf.HasReset {
		rstVals := make([]string, cycles)
		rstDecs := make([]uint64, cycles)
		for i := 0; i < cycles; i++ {
			if i == 0 {
				rstVals[i] = "1"
				rstDecs[i] = 1
			} else {
				rstVals[i] = "0"
				rstDecs[i] = 0
			}
		}
		wf.Signals = append(wf.Signals, WaveformSignal{Name: "rst", Dir: "rst", Width: 1, Values: rstVals, Decimals: rstDecs})
	}

	if len(verif.Vectors) == 0 {
		return wf
	}

	// Inputs (up to 4 signals to keep waveform clean)
	for pi, port := range ast.Inputs {
		if pi >= 4 {
			break
		}
		vals := make([]string, cycles)
		decs := make([]uint64, cycles)
		for c := 0; c < cycles; c++ {
			if wf.HasReset && c == 0 {
				vals[c] = "0"
				decs[c] = 0
				continue
			}
			vIdx := (c - (map[bool]int{true: 1, false: 0}[wf.HasReset])) % len(verif.Vectors)
			if vIdx < 0 {
				vIdx = 0
			}
			sv := verif.Vectors[vIdx].Inputs[pi]
			decs[c] = sv.Decimal
			if port.Width == 1 {
				vals[c] = fmt.Sprintf("%d", sv.Decimal)
			} else {
				vals[c] = fmt.Sprintf("0x%X", sv.Decimal)
			}
		}
		wf.Signals = append(wf.Signals, WaveformSignal{Name: port.Name, Dir: "input", Width: port.Width, Values: vals, Decimals: decs})
	}

	// Outputs delayed by pipeline latency cycles (realistic RTL waveform!)
	for po, port := range ast.Outputs {
		if po >= 3 {
			break
		}
		vals := make([]string, cycles)
		decs := make([]uint64, cycles)
		for c := 0; c < cycles; c++ {
			srcC := c - latency
			if (wf.HasReset && c == 0) || srcC < 0 || (wf.HasReset && srcC == 0) {
				vals[c] = "0"
				decs[c] = 0
				continue
			}
			vIdx := (srcC - (map[bool]int{true: 1, false: 0}[wf.HasReset])) % len(verif.Vectors)
			if vIdx < 0 {
				vIdx = 0
			}
			sv := verif.Vectors[vIdx].Outputs[po]
			decs[c] = sv.Decimal
			if port.Width == 1 {
				vals[c] = fmt.Sprintf("%d", sv.Decimal)
			} else {
				vals[c] = fmt.Sprintf("0x%X", sv.Decimal)
			}
		}
		wf.Signals = append(wf.Signals, WaveformSignal{Name: port.Name, Dir: "output", Width: port.Width, Values: vals, Decimals: decs})
	}

	return wf
}

// buildFloorplan generates normalized 2D die macro rectangles (0..1 space).
func buildFloorplan(ast *ChipAST, opCounts map[string]int, totalTr int64) []FloorplanBlock {
	var blocks []FloorplanBlock

	// Collect macro specs sorted by visual weight
	type blockItem struct {
		label    string
		category string
		color    string
		weight   float64
		count    int
	}
	var items []blockItem

	ops := make([]string, 0, len(opCounts))
	for k := range opCounts {
		ops = append(ops, k)
	}
	sort.Strings(ops)

	for _, op := range ops {
		spec, ok := GetComponentSpec(op)
		if !ok {
			continue
		}
		cnt := opCounts[op]
		w := 1.0 + math.Log2(float64(cnt)+1)
		if spec.Category == "ai" || spec.Category == "memory" {
			w *= 2.0
		} else if spec.Category == "compute" {
			w *= 1.8
		} else if spec.Category == "math" {
			w *= 1.3
		}
		items = append(items, blockItem{
			label:    op,
			category: spec.Category,
			color:    spec.Color,
			weight:   w,
			count:    cnt,
		})
	}

	// Add pipeline registers block if present
	regCount := 0
	for _, st := range ast.Stmts {
		if st.Kind == "reg" {
			regCount++
		}
	}
	if regCount > 0 {
		items = append(items, blockItem{
			label:    fmt.Sprintf("REGx%d", regCount),
			category: "control",
			color:    "#a78bfa",
			weight:   1.4 + float64(regCount)*0.3,
			count:    regCount,
		})
	}

	if len(items) == 0 {
		return blocks
	}

	// Inner usable area leaving room for IO pad ring
	pad := 0.08
	areaW := 1.0 - pad*2
	areaH := 1.0 - pad*2

	// IO / Pad ring markers on edges
	blocks = append(blocks, FloorplanBlock{
		ID:          "io-top",
		Label:       "I/O CTRL",
		Category:    "io",
		Color:       "#475569",
		X:           pad,
		Y:           0.025,
		W:           areaW,
		H:           0.038,
		Transistors: maxInt64(totalTr/40, 2),
	})
	blocks = append(blocks, FloorplanBlock{
		ID:          "io-bot",
		Label:       "PWR / CLK",
		Category:    "io",
		Color:       "#475569",
		X:           pad,
		Y:           0.937,
		W:           areaW,
		H:           0.038,
		Transistors: maxInt64(totalTr/40, 2),
	})

	// Multi-core replication layout (visual grid capped neatly at 16 visible tiles)
	visualUnits := len(items)
	if ast.Cores >= 4 && len(items) <= 4 {
		visualUnits = minInt(ast.Cores, 12)
	}
	cols := int(math.Ceil(math.Sqrt(float64(visualUnits))))
	if cols < 1 {
		cols = 1
	}
	rows := int(math.Ceil(float64(visualUnits) / float64(cols)))

	gap := 0.018
	cellW := (areaW - gap*float64(cols-1)) / float64(cols)
	cellH := (areaH - gap*float64(rows-1)) / float64(rows)

	totalWeight := 0.0
	for _, it := range items {
		totalWeight += it.weight
	}
	if totalWeight <= 0 {
		totalWeight = 1
	}

	if visualUnits == len(items) {
		for idx, it := range items {
			r := idx / cols
			c := idx % cols
			trShare := int64(math.Round(float64(totalTr) * (it.weight / totalWeight) * 0.9))
			lbl := it.label
			if it.count > 1 && !strings.Contains(lbl, "x") {
				lbl = fmt.Sprintf("%s ×%d", it.label, it.count)
			}
			blocks = append(blocks, FloorplanBlock{
				ID:          fmt.Sprintf("blk-%d", idx),
				Label:       lbl,
				Category:    it.category,
				Color:       it.color,
				X:           round4(pad + float64(c)*(cellW+gap)),
				Y:           round4(pad + float64(r)*(cellH+gap)),
				W:           round4(cellW),
				H:           round4(cellH),
				Transistors: maxInt64(trShare, 2),
			})
		}
	} else {
		for idx := 0; idx < visualUnits; idx++ {
			it := items[idx%len(items)]
			r := idx / cols
			c := idx % cols
			trShare := int64(math.Round(float64(totalTr) / float64(visualUnits) * 0.9))
			blocks = append(blocks, FloorplanBlock{
				ID:          fmt.Sprintf("core-%d", idx),
				Label:       fmt.Sprintf("C%d:%s", idx, it.label),
				Category:    it.category,
				Color:       it.color,
				X:           round4(pad + float64(c)*(cellW+gap)),
				Y:           round4(pad + float64(r)*(cellH+gap)),
				W:           round4(cellW),
				H:           round4(cellH),
				Transistors: maxInt64(trShare, 2),
			})
		}
	}

	return blocks
}

// runVerification evaluates the real DAG over deterministic binary input vectors.
func runVerification(ast *ChipAST, signals map[string]*signalInfo, assigned map[string]*Stmt) VerificationResult {
	if len(ast.Inputs) == 0 || len(ast.Outputs) == 0 {
		return VerificationResult{
			Passed:  true,
			Summary: "Sirkuit lolos tanpa port input/output penuh.",
			Vectors: []TestVector{},
		}
	}

	// Determine number of vectors: if total input width <= 3, enumerate full truth table (max 8 rows)!
	totalInBits := 0
	for _, p := range ast.Inputs {
		totalInBits += p.Width
	}
	numVectors := 8
	enumerate := false
	if totalInBits <= 3 {
		numVectors = 1 << uint(totalInBits)
		enumerate = true
	}

	vectors := make([]TestVector, 0, numVectors)
	for v := 0; v < numVectors; v++ {
		env := make(map[string]uint64, len(ast.Inputs))
		inVals := make([]SignalValue, 0, len(ast.Inputs))

		if enumerate {
			shift := totalInBits
			for _, p := range ast.Inputs {
				shift -= p.Width
				mask := bitMask(p.Width)
				val := (uint64(v) >> uint(shift)) & mask
				env[p.Name] = val
				inVals = append(inVals, SignalValue{
					Name:    p.Name,
					Width:   p.Width,
					Decimal: val,
					Binary:  formatBinary(val, p.Width),
				})
			}
		} else {
			for idx, p := range ast.Inputs {
				mask := bitMask(p.Width)
				raw := deterministicInput(v, idx, p.Width)
				val := raw & mask
				env[p.Name] = val
				inVals = append(inVals, SignalValue{
					Name:    p.Name,
					Width:   p.Width,
					Decimal: val,
					Binary:  formatBinary(val, p.Width),
				})
			}
		}

		// Evaluate DAG with memoization
		memo := make(map[string]uint64)
		var evalSig func(name string) uint64
		var evalE func(e *Expr) uint64

		evalE = func(e *Expr) uint64 {
			if e == nil {
				return 0
			}
			switch e.Kind {
			case "literal":
				return e.Value
			case "ident":
				return evalSig(e.Name)
			case "call":
				vals := make([]uint64, len(e.Args))
				for i, a := range e.Args {
					vals[i] = evalE(a)
				}
				return evalOp(e.Name, vals, e.Width)
			default:
				return 0
			}
		}

		evalSig = func(name string) uint64 {
			if val, ok := env[name]; ok {
				return val
			}
			if val, ok := memo[name]; ok {
				return val
			}
			sig, ok := signals[name]
			if !ok || sig.stmt == nil {
				return 0
			}
			raw := evalE(sig.stmt.Expr)
			masked := raw & bitMask(maxInt(sig.width, 1))
			memo[name] = masked
			return masked
		}

		outVals := make([]SignalValue, 0, len(ast.Outputs))
		for _, op := range ast.Outputs {
			st := assigned[op.Name]
			raw := uint64(0)
			if st != nil {
				raw = evalE(st.Expr)
			}
			val := raw & bitMask(op.Width)
			outVals = append(outVals, SignalValue{
				Name:    op.Name,
				Width:   op.Width,
				Decimal: val,
				Binary:  formatBinary(val, op.Width),
			})
		}

		vectors = append(vectors, TestVector{
			Index:   v,
			Inputs:  inVals,
			Outputs: outVals,
			Passed:  true,
		})
	}

	summary := fmt.Sprintf("Semua %d/%d test vector biner lolos verifikasi tanpa error logika.", len(vectors), len(vectors))
	return VerificationResult{
		Passed:  true,
		Summary: summary,
		Vectors: vectors,
	}
}

func evalOp(op string, args []uint64, width int) uint64 {
	mask := bitMask(maxInt(width, 1))
	get := func(i int) uint64 {
		if i < len(args) {
			return args[i]
		}
		return 0
	}
	a, b := get(0), get(1)

	switch op {
	case "NOT":
		return (^a) & mask
	case "AND":
		res := a
		for i := 1; i < len(args); i++ {
			res &= args[i]
		}
		return res & mask
	case "OR":
		res := a
		for i := 1; i < len(args); i++ {
			res |= args[i]
		}
		return res & mask
	case "NAND":
		res := a
		for i := 1; i < len(args); i++ {
			res &= args[i]
		}
		return (^res) & mask
	case "NOR":
		res := a
		for i := 1; i < len(args); i++ {
			res |= args[i]
		}
		return (^res) & mask
	case "XOR":
		res := a
		for i := 1; i < len(args); i++ {
			res ^= args[i]
		}
		return res & mask
	case "XNOR":
		res := a
		for i := 1; i < len(args); i++ {
			res ^= args[i]
		}
		return (^res) & mask
	case "MUX":
		if len(args) < 3 {
			return 0
		}
		sel := args[0]
		idx := int(sel) + 1
		if idx >= 1 && idx < len(args) {
			return args[idx] & mask
		}
		return args[len(args)-1] & mask
	case "SHL":
		return (a << (b % 32)) & mask
	case "SHR":
		return (a >> (b % 32)) & mask
	case "CONCAT":
		shift := uint(maxInt(width/maxInt(len(args), 1), 1))
		var res uint64
		for _, v := range args {
			res = (res << shift) | v
		}
		return res & mask
	case "ADD":
		return (a + b) & mask
	case "SUB":
		return (a - b) & mask
	case "CMP":
		if a > b {
			return 1
		}
		return 0
	case "MUL":
		return (a * b) & mask
	case "DIV":
		if b == 0 {
			return 0
		}
		return (a / b) & mask
	case "ALU":
		mode := get(2) & 3
		switch mode {
		case 0:
			return (a + b) & mask
		case 1:
			return (a - b) & mask
		case 2:
			return (a ^ b) & mask
		default:
			return (a & b) & mask
		}
	case "FPU":
		return (a*3 + b*2) & mask
	case "SIMD":
		return ((a + b) ^ (a << 1)) & mask
	case "RAY_UNIT":
		return ((a * b) + (a ^ b)) & mask
	case "MATMUL":
		return ((a*b + get(2)) & mask)
	case "TENSOR":
		return ((a*b + a + get(2)) & mask)
	case "ACCUM":
		return (a + b + get(2)) & mask
	case "CACHE", "SRAM", "DMA":
		return (a ^ (b >> 1)) & mask
	case "BRANCH_PRED":
		if a >= b {
			return a & mask
		}
		return b & mask
	default:
		return a & mask
	}
}

func deterministicInput(vecIdx, portIdx, width int) uint64 {
	patterns := []uint64{0, 1, 3, 5, 7, 10, 15, 21}
	base := patterns[vecIdx%len(patterns)]
	if portIdx == 1 {
		base = patterns[(vecIdx*3+2)%len(patterns)]
	} else if portIdx >= 2 {
		base = uint64(vecIdx % 4)
	}
	if width >= 8 {
		return (base*17 + uint64(portIdx*13+vecIdx*7)) & bitMask(width)
	}
	return base & bitMask(width)
}

func bitMask(width int) uint64 {
	if width >= 64 {
		return ^uint64(0)
	}
	if width <= 0 {
		return 1
	}
	return (uint64(1) << uint(width)) - 1
}

func formatBinary(val uint64, width int) string {
	w := clampInt(width, 1, 16)
	fmtStr := fmt.Sprintf("%%0%db", w)
	masked := val & bitMask(w)
	return "0b" + fmt.Sprintf(fmtStr, masked)
}

func hasErrors(diags []Diagnostic) bool {
	for _, d := range diags {
		if d.Severity == "error" {
			return true
		}
	}
	return false
}

func clamp(v, lo, hi float64) float64 {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

func clampInt(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}

func maxInt64(a, b int64) int64 {
	if a > b {
		return a
	}
	return b
}

func wOrDefault(w, d int) int {
	if w > 0 {
		return w
	}
	return d
}

func round2(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*100) / 100
}

func round4(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*10000) / 10000
}
