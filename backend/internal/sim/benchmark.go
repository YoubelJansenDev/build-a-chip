package sim

import (
	"math"
	"strings"

	"chip-maker/backend/internal/hdl"
)

// TelemetryPoint is one simulated time step during a benchmark run.
type TelemetryPoint struct {
	Step        int     `json:"step"`
	ClockGHz    float64 `json:"clockGhz"`
	TempC       float64 `json:"tempC"`
	PowerW      float64 `json:"powerW"`
	MetricValue float64 `json:"metricValue"` // Loss (AI), Progress % (3D), FPS (Game), GOPS (Compute)
}

// BenchmarkResult captures the outcome of one workload benchmark mode.
type BenchmarkResult struct {
	Mode            string             `json:"mode"` // "ai_training" | "render_3d" | "gaming" | "compute"
	Label           string             `json:"label"`
	Score           int                `json:"score"`
	Grade           string             `json:"grade"`
	PrimaryLabel    string             `json:"primaryLabel"`
	PrimaryValue    string             `json:"primaryValue"`
	PrimaryUnit     string             `json:"primaryUnit"`
	EfficiencyScore float64            `json:"efficiencyScore"` // score per Watt
	Throttled       bool               `json:"throttled"`
	PeakTempC       float64            `json:"peakTempC"`
	AvgClockGHz     float64            `json:"avgClockGHz"`
	AvgPowerW       float64            `json:"avgPowerW"`
	Metrics         map[string]float64 `json:"metrics"`
	Telemetry       []TelemetryPoint   `json:"telemetry"`
}

// RunBenchmark executes one of the four workload simulations for a fabricated chip.
func RunBenchmark(mode string, compiled hdl.CompileResult, fab FabricationResult) BenchmarkResult {
	m := strings.ToLower(strings.TrimSpace(mode))
	switch m {
	case "ai", "ai_training", "training":
		return runAITraining(compiled, fab)
	case "render", "render_3d", "3d":
		return runRender3D(compiled, fab)
	case "game", "gaming", "fps":
		return runGaming(compiled, fab)
	default:
		return runCompute(compiled, fab)
	}
}

// ComputeOverall summarizes scores across the 4 workloads.
func ComputeOverall(scores map[string]int) (int, string) {
	keys := []string{"ai_training", "render_3d", "gaming", "compute"}
	total := 0
	count := 0
	for _, k := range keys {
		if v, ok := scores[k]; ok && v > 0 {
			total += v
			count++
		}
	}
	if count == 0 {
		return 0, "D"
	}
	avg := total / count
	return avg, gradeFromScore(avg)
}

func runAITraining(c hdl.CompileResult, fab FabricationResult) BenchmarkResult {
	ops := c.Metrics.OpCounts
	cores := float64(maxInt(c.Cores, 1))
	clock := math.Max(c.Metrics.MaxClockGHz, 0.1)
	bin := math.Max(fab.BinQualityFactor, 0.9)
	pipeBonus := 1.0 + float64(minInt(c.Metrics.PipelineStages, 10))*0.065

	tensorPower := float64(ops["TENSOR"])*4.2 + float64(ops["MATMUL"])*3.0 +
		float64(ops["ACCUM"])*1.1 + float64(ops["SIMD"])*1.6 +
		float64(ops["FPU"])*0.55 + float64(ops["MUL"])*0.30 +
		float64(ops["ALU"])*0.25 + float64(ops["ADD"])*0.08 +
		float64(ops["XOR"])*0.05

	if tensorPower < 0.2 {
		tensorPower = 0.2
	}

	memBonus := 1.0 + math.Min(float64(ops["SRAM"])*0.24+float64(ops["CACHE"])*0.16+float64(ops["DMA"])*0.18, 1.35)
	rawTflops := tensorPower * cores * (clock / 2.2) * memBonus * pipeBonus * bin * 0.42

	// Thermal simulation across 20 epochs
	telemetry, avgClk, peakTemp, avgPwr, throttled := simulateThermal(c, 1.08, 20)
	throttleFactor := clamp(avgClk/clock, 0.55, 1.0)

	tflops := round2(clamp(rawTflops*throttleFactor, 0.05, 4500.0))
	tokensPerSec := round2(clamp(tflops*28.5+cores*18.0, 4.0, 120000.0))
	epochs := 20.0
	lossStart := 2.45
	lossFloor := clamp(0.18-math.Log10(math.Max(tflops, 1.0))*0.035, 0.06, 0.85)
	for i := range telemetry {
		progress := float64(i+1) / float64(len(telemetry))
		// Better AI chips converge faster
		decay := 2.2 + math.Min(tflops/120.0, 3.2)
		telemetry[i].MetricValue = round2(lossFloor + (lossStart-lossFloor)*math.Exp(-decay*progress))
	}
	finalLoss := telemetry[len(telemetry)-1].MetricValue

	score := int(math.Round(clamp(tflops*112.0+math.Sqrt(tokensPerSec)*14.0, 120, 99999)))

	return BenchmarkResult{
		Mode:            "ai_training",
		Label:           "AI Training (LLM & Vision)",
		Score:           score,
		Grade:           gradeFromScore(score),
		PrimaryLabel:    "Throughput AI",
		PrimaryValue:    formatCompact(tflops),
		PrimaryUnit:     "TFLOPS",
		EfficiencyScore: round2(float64(score) / math.Max(avgPwr, 0.5)),
		Throttled:       throttled,
		PeakTempC:       peakTemp,
		AvgClockGHz:     avgClk,
		AvgPowerW:       avgPwr,
		Metrics: map[string]float64{
			"tflops":       tflops,
			"tokensPerSec": tokensPerSec,
			"epochs":       epochs,
			"finalLoss":    finalLoss,
		},
		Telemetry: telemetry,
	}
}

func runRender3D(c hdl.CompileResult, fab FabricationResult) BenchmarkResult {
	ops := c.Metrics.OpCounts
	cores := float64(maxInt(c.Cores, 1))
	clock := math.Max(c.Metrics.MaxClockGHz, 0.1)
	bin := math.Max(fab.BinQualityFactor, 0.9)
	pipeBonus := 1.0 + float64(minInt(c.Metrics.PipelineStages, 10))*0.06

	rtPower := float64(ops["RAY_UNIT"])*4.5 + float64(ops["FPU"])*2.2 +
		float64(ops["SIMD"])*2.0 + float64(ops["MUL"])*0.95 +
		float64(ops["ALU"])*0.55 + float64(ops["MATMUL"])*0.45 +
		float64(ops["ADD"])*0.12 + float64(ops["XOR"])*0.06

	if rtPower < 0.2 {
		rtPower = 0.2
	}

	cacheBonus := 1.0 + math.Min(float64(ops["CACHE"])*0.18+float64(ops["SRAM"])*0.20+float64(ops["DMA"])*0.14, 1.25)
	telemetry, avgClk, peakTemp, avgPwr, throttled := simulateThermal(c, 1.04, 20)
	throttleFactor := clamp(avgClk/clock, 0.55, 1.0)

	samplesPerSec := round2(clamp(rtPower*cores*(clock/2.0)*cacheBonus*pipeBonus*bin*throttleFactor*16.5, 8.0, 280000.0))
	renderTimeSec := round2(clamp(32000.0/math.Max(samplesPerSec, 1.0), 0.8, 120.0))
	activeBuckets := minInt(maxInt(c.Cores, 1), 32)
	if ops["RAY_UNIT"] > 0 {
		activeBuckets = minInt(activeBuckets+4, 32)
	}

	for i := range telemetry {
		progress := float64(i+1) / float64(len(telemetry))
		telemetry[i].MetricValue = round2(progress * 100.0)
	}

	score := int(math.Round(clamp(samplesPerSec*1.95+float64(activeBuckets)*95.0, 120, 99999)))

	return BenchmarkResult{
		Mode:            "render_3d",
		Label:           "3D Path-Tracing Render",
		Score:           score,
		Grade:           gradeFromScore(score),
		PrimaryLabel:    "Render Speed",
		PrimaryValue:    formatCompact(samplesPerSec),
		PrimaryUnit:     "Samples/s",
		EfficiencyScore: round2(float64(score) / math.Max(avgPwr, 0.5)),
		Throttled:       throttled,
		PeakTempC:       peakTemp,
		AvgClockGHz:     avgClk,
		AvgPowerW:       avgPwr,
		Metrics: map[string]float64{
			"samplesPerSec": samplesPerSec,
			"renderTimeSec": renderTimeSec,
			"activeBuckets": float64(activeBuckets),
		},
		Telemetry: telemetry,
	}
}

func runGaming(c hdl.CompileResult, fab FabricationResult) BenchmarkResult {
	ops := c.Metrics.OpCounts
	cores := float64(maxInt(c.Cores, 1))
	clock := math.Max(c.Metrics.MaxClockGHz, 0.1)
	bin := math.Max(fab.BinQualityFactor, 0.9)
	pipeBonus := 1.0 + float64(minInt(c.Metrics.PipelineStages, 10))*0.07

	// Gaming loves high single-thread clock, branch predictor, cache, ALU/FPU/SIMD/RAY_UNIT
	coreScale := math.Pow(cores, 0.55)
	gamePower := 0.8 + float64(ops["BRANCH_PRED"])*2.4 + float64(ops["CACHE"])*1.9 +
		float64(ops["ALU"])*1.5 + float64(ops["FPU"])*1.6 + float64(ops["SIMD"])*1.5 +
		float64(ops["RAY_UNIT"])*2.1 + float64(ops["SRAM"])*1.1 +
		float64(ops["MUL"])*0.6 + float64(ops["ADD"])*0.25 + float64(ops["XOR"])*0.18

	telemetry, avgClk, peakTemp, avgPwr, throttled := simulateThermal(c, 0.92, 20)
	throttleFactor := clamp(avgClk/clock, 0.60, 1.0)

	rawFps := (clock*22.0 + gamePower*6.2) * (0.72 + coreScale*0.36) * pipeBonus * bin * throttleFactor * 0.48
	avgFps := round2(clamp(rawFps, 12.0, 480.0))
	stability := 0.72
	if ops["BRANCH_PRED"] > 0 {
		stability += 0.08
	}
	if ops["CACHE"] > 0 {
		stability += 0.07
	}
	if throttled {
		stability -= 0.12
	}
	fps1Low := round2(clamp(avgFps*stability, 8.0, avgFps))
	frameTimeMs := round2(1000.0 / math.Max(avgFps, 1.0))

	for i := range telemetry {
		// Slight realistic frame-rate wave based on clock/temp
		wave := math.Sin(float64(i)*0.8) * (avgFps * 0.04)
		cur := avgFps*(0.96+0.04*(telemetry[i].ClockGHz/math.Max(avgClk, 0.1))) + wave
		telemetry[i].MetricValue = round2(clamp(cur, 8.0, 500.0))
	}

	score := int(math.Round(clamp(avgFps*46.0+fps1Low*24.0, 150, 99999)))

	return BenchmarkResult{
		Mode:            "gaming",
		Label:           "Gaming 3D Cyber-Arena",
		Score:           score,
		Grade:           gradeFromScore(score),
		PrimaryLabel:    "Average FPS",
		PrimaryValue:    formatCompact(avgFps),
		PrimaryUnit:     "FPS",
		EfficiencyScore: round2(float64(score) / math.Max(avgPwr, 0.5)),
		Throttled:       throttled,
		PeakTempC:       peakTemp,
		AvgClockGHz:     avgClk,
		AvgPowerW:       avgPwr,
		Metrics: map[string]float64{
			"avgFps":      avgFps,
			"fps1Low":     fps1Low,
			"frameTimeMs": frameTimeMs,
		},
		Telemetry: telemetry,
	}
}

func runCompute(c hdl.CompileResult, fab FabricationResult) BenchmarkResult {
	ops := c.Metrics.OpCounts
	cores := float64(maxInt(c.Cores, 1))
	clock := math.Max(c.Metrics.MaxClockGHz, 0.1)
	bin := math.Max(fab.BinQualityFactor, 0.9)
	pipeBonus := 1.0 + float64(minInt(c.Metrics.PipelineStages, 10))*0.08

	scalarPower := 0.6 + float64(ops["ALU"])*2.5 + float64(ops["ADD"])*1.2 +
		float64(ops["SUB"])*1.0 + float64(ops["XOR"])*1.3 + float64(ops["AND"])*0.5 +
		float64(ops["OR"])*0.4 + float64(ops["SHL"])*0.9 + float64(ops["SHR"])*0.9 +
		float64(ops["MUL"])*1.4 + float64(ops["DIV"])*0.9 + float64(ops["FPU"])*1.2 +
		float64(ops["SIMD"])*1.4 + float64(ops["CACHE"])*1.3 + float64(ops["BRANCH_PRED"])*1.0

	telemetry, avgClk, peakTemp, avgPwr, throttled := simulateThermal(c, 0.98, 20)
	throttleFactor := clamp(avgClk/clock, 0.58, 1.0)

	gops := round2(clamp(scalarPower*cores*clock*pipeBonus*bin*throttleFactor*1.85, 0.4, 15000.0))
	hashesPerSec := round2(gops * 185000.0)
	ipc := round2(clamp(0.85+float64(c.Metrics.PipelineStages)*0.22+float64(ops["BRANCH_PRED"])*0.35+float64(ops["CACHE"])*0.25, 0.8, 6.4))

	for i := range telemetry {
		telemetry[i].MetricValue = round2(gops * (telemetry[i].ClockGHz / math.Max(avgClk, 0.1)))
	}

	score := int(math.Round(clamp(gops*24.0+ipc*850.0, 100, 99999)))

	return BenchmarkResult{
		Mode:            "compute",
		Label:           "Compute & Crypto Hashing",
		Score:           score,
		Grade:           gradeFromScore(score),
		PrimaryLabel:    "Integer Throughput",
		PrimaryValue:    formatCompact(gops),
		PrimaryUnit:     "GOPS",
		EfficiencyScore: round2(float64(score) / math.Max(avgPwr, 0.5)),
		Throttled:       throttled,
		PeakTempC:       peakTemp,
		AvgClockGHz:     avgClk,
		AvgPowerW:       avgPwr,
		Metrics: map[string]float64{
			"gops":         gops,
			"hashesPerSec": hashesPerSec,
			"ipc":          ipc,
		},
		Telemetry: telemetry,
	}
}

func simulateThermal(c hdl.CompileResult, loadFactor float64, steps int) ([]TelemetryPoint, float64, float64, float64, bool) {
	baseClk := math.Max(c.Metrics.MaxClockGHz, 0.1)
	tdp := math.Max(c.Metrics.TDPWatts, 0.1)
	thermDens := c.Metrics.ThermalDensity
	steadyTemp := clamp(32.0+tdp*loadFactor*0.38+thermDens*18.0, 32.0, 108.0)

	points := make([]TelemetryPoint, 0, steps)
	sumClk, sumPwr, peakTemp := 0.0, 0.0, 0.0
	throttled := false

	for i := 0; i < steps; i++ {
		tNorm := float64(i+1) / float64(steps)
		// Exponential thermal ramp
		temp := 30.0 + (steadyTemp-30.0)*(1.0-math.Exp(-3.1*tNorm))
		clk := baseClk
		if temp > 92.0 {
			throttled = true
			drop := math.Min((temp-92.0)*0.028, 0.34)
			clk = baseClk * (1.0 - drop)
		}
		pwr := tdp * loadFactor * (0.72 + 0.28*(clk/baseClk))
		if temp > peakTemp {
			peakTemp = temp
		}
		sumClk += clk
		sumPwr += pwr
		points = append(points, TelemetryPoint{
			Step:     i + 1,
			ClockGHz: round2(clk),
			TempC:    round2(temp),
			PowerW:   round2(pwr),
		})
	}

	return points, round2(sumClk / float64(steps)), round2(peakTemp), round2(sumPwr / float64(steps)), throttled
}

func gradeFromScore(score int) string {
	switch {
	case score >= 14000:
		return "S+"
	case score >= 10000:
		return "S"
	case score >= 7000:
		return "A+"
	case score >= 4500:
		return "A"
	case score >= 2500:
		return "B"
	case score >= 1000:
		return "C"
	default:
		return "D"
	}
}

func formatCompact(v float64) string {
	if v >= 1000 {
		return trimFloat(v, 0)
	}
	if v >= 100 {
		return trimFloat(v, 1)
	}
	return trimFloat(v, 2)
}

func trimFloat(v float64, decimals int) string {
	if decimals == 0 {
		return strings.TrimSpace(mathFmt(v, "%.0f"))
	}
	if decimals == 1 {
		return strings.TrimSpace(mathFmt(v, "%.1f"))
	}
	return strings.TrimSpace(mathFmt(v, "%.2f"))
}

func mathFmt(v float64, layout string) string {
	return sprintf(layout, v)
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
