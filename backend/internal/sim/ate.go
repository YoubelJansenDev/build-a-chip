package sim

import (
	"fmt"
	"math"

	"chip-maker/backend/internal/hdl"
)

// ShmooCell represents one Voltage × Frequency operating point on an ATE Shmoo Plot.
type ShmooCell struct {
	VoltageV  float64 `json:"voltageV"`
	ClockGHz  float64 `json:"clockGhz"`
	Status    string  `json:"status"` // "pass" | "marginal" | "fail_timing" | "fail_thermal"
	EstTempC  float64 `json:"estTempC"`
	EstPowerW float64 `json:"estPowerW"`
	IsNominal bool    `json:"isNominal"`
}

// ShmooPlot is a 7-voltage × 8-frequency matrix characterizing safe silicon operating corners.
type ShmooPlot struct {
	Voltages     []float64     `json:"voltages"`
	Frequencies  []float64     `json:"frequencies"`
	Grid         [][]ShmooCell `json:"grid"` // [row=voltageIdx][col=freqIdx]
	VminV        float64       `json:"vminV"`
	FmaxAtNomGHz float64       `json:"fmaxAtNomGhz"`
}

// ATETestItem represents one automated test equipment production check.
type ATETestItem struct {
	Code       string `json:"code"`
	Name       string `json:"name"`
	Status     string `json:"status"` // "PASS" | "WARN" | "FAIL"
	Measured   string `json:"measured"`
	Limit      string `json:"limit"`
	DurationMs int    `json:"durationMs"`
}

// ATEResult captures post-silicon ATE bring-up characterization results.
type ATEResult struct {
	OverallPass      bool          `json:"overallPass"`
	FaultCoveragePct float64       `json:"faultCoveragePct"`
	IddqMa           float64       `json:"iddqMa"`
	VminV            float64       `json:"vminV"`
	Shmoo            ShmooPlot     `json:"shmoo"`
	Tests            []ATETestItem `json:"tests"`
}

// RunATETest simulates post-silicon ATE production tests and generates a 7×8 Shmoo Plot.
func RunATETest(compiled hdl.CompileResult, fab FabricationResult) ATEResult {
	nomV := math.Max(compiled.Voltage, 0.50)
	nomF := math.Max(compiled.Metrics.MaxClockGHz, 0.25)
	tdp := math.Max(compiled.Metrics.TDPWatts, 0.1)
	thermDens := compiled.Metrics.ThermalDensity
	binQ := math.Max(fab.BinQualityFactor, 0.90)

	// 7 voltages centered around nominal (high -> low vertically like industry Shmoo plots)
	voltages := make([]float64, 7)
	for r := 0; r < 7; r++ {
		delta := float64(3-r) * 0.06
		voltages[r] = round2(clamp(nomV+delta, 0.48, 1.48))
	}

	// 8 frequencies spanning 0.55x to 1.32x of nominal max clock
	freqs := make([]float64, 8)
	for c := 0; c < 8; c++ {
		mult := 0.55 + float64(c)*0.11
		freqs[c] = round2(clamp(nomF*mult, 0.10, 7.20))
	}

	grid := make([][]ShmooCell, 7)
	vmin := voltages[0]
	fmaxAtNom := freqs[0]

	for r, v := range voltages {
		row := make([]ShmooCell, 8)
		vRatio := v / nomV
		// Higher voltage improves transistor switching speed (~V^0.72)
		fCap := nomF * binQ * math.Pow(vRatio, 0.72)
		for c, f := range freqs {
			fRatio := f / nomF
			pwr := round2(clamp(tdp*math.Pow(vRatio, 2.0)*(0.45+0.55*fRatio), 0.05, 850.0))
			temp := round2(clamp(30.0+pwr*0.37+thermDens*16.0*math.Pow(vRatio, 1.2), 30.0, 125.0))

			status := "pass"
			if temp > 96.0 {
				status = "fail_thermal"
			} else if f > fCap*1.02 {
				status = "fail_timing"
			} else if f > fCap*0.92 || temp > 88.0 {
				status = "marginal"
			}

			isNom := r == 3 && c == 4
			if status == "pass" || status == "marginal" {
				if c >= 4 && v < vmin {
					vmin = v
				}
				if r == 3 && f > fmaxAtNom {
					fmaxAtNom = f
				}
			}

			row[c] = ShmooCell{
				VoltageV:  v,
				ClockGHz:  f,
				Status:    status,
				EstTempC:  temp,
				EstPowerW: pwr,
				IsNominal: isNom,
			}
		}
		grid[r] = row
	}

	mtr := float64(compiled.Metrics.Transistors) / 1_000_000.0
	iddq := round2(clamp(0.45+math.Sqrt(math.Max(mtr, 0.01))*0.38*compiled.NodeSpec.PowerFactor, 0.2, 120.0))
	faultCov := round2(clamp(97.4+float64(minInt(compiled.Metrics.PipelineStages, 6))*0.35-compiled.NodeSpec.DefectDensity*1.8, 92.5, 99.8))

	hasSRAM := compiled.Metrics.OpCounts["SRAM"] > 0 || compiled.Metrics.OpCounts["CACHE"] > 0
	bistCode := "LOGIC_BIST"
	bistName := "Built-In Self-Test (Logic BIST)"
	if hasSRAM {
		bistCode = "MBIST_MARCH_C"
		bistName = "Memory BIST (SRAM/Cache March-C)"
	}

	tempStatus := "PASS"
	if compiled.Metrics.EstPeakTempC > 92 {
		tempStatus = "WARN"
	}

	staStatus := "PASS"
	if !compiled.STA.TimingMet {
		staStatus = "WARN"
	}

	tests := []ATETestItem{
		{
			Code:       "IDDQ_LEAKAGE",
			Name:       "Quiescent Current Leakage Test",
			Status:     "PASS",
			Measured:   fmt.Sprintf("%.2f mA", iddq),
			Limit:      "< 150.0 mA",
			DurationMs: 18,
		},
		{
			Code:       "SCAN_ATPG",
			Name:       "Scan-Chain Stuck-At ATPG",
			Status:     "PASS",
			Measured:   fmt.Sprintf("%.2f%% cov", faultCov),
			Limit:      ">= 95.0%",
			DurationMs: 42,
		},
		{
			Code:       bistCode,
			Name:       bistName,
			Status:     "PASS",
			Measured:   "0 bit errors",
			Limit:      "0 faults",
			DurationMs: 36,
		},
		{
			Code:       "VMIN_SHMOO_SWEEP",
			Name:       "Vmin Characterization Sweep",
			Status:     "PASS",
			Measured:   fmt.Sprintf("%.2f V", vmin),
			Limit:      fmt.Sprintf("<= %.2f V", round2(nomV+0.06)),
			DurationMs: 64,
		},
		{
			Code:       "FUNC_AT_SPEED",
			Name:       "At-Speed Functional Vector Test",
			Status:     staStatus,
			Measured:   fmt.Sprintf("%.2f GHz (slack %+.1fps)", fmaxAtNom, compiled.STA.SetupSlackPs),
			Limit:      "slack >= 0ps",
			DurationMs: 55,
		},
		{
			Code:       "THERMAL_SOAK_85C",
			Name:       "Thermal Soak & Throttling Guard",
			Status:     tempStatus,
			Measured:   fmt.Sprintf("%.1f °C", compiled.Metrics.EstPeakTempC),
			Limit:      "<= 92.0 °C",
			DurationMs: 120,
		},
	}

	overallPass := true
	for _, t := range tests {
		if t.Status == "FAIL" {
			overallPass = false
		}
	}

	return ATEResult{
		OverallPass:      overallPass,
		FaultCoveragePct: faultCov,
		IddqMa:           iddq,
		VminV:            vmin,
		Shmoo: ShmooPlot{
			Voltages:     voltages,
			Frequencies:  freqs,
			Grid:         grid,
			VminV:        vmin,
			FmaxAtNomGHz: fmaxAtNom,
		},
		Tests: tests,
	}
}
