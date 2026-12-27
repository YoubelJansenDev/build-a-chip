package sim

import (
	"crypto/sha256"
	"encoding/binary"
	"fmt"
	"math"
	"strings"

	"chip-maker/backend/internal/hdl"
)

// LithographyStep describes a physical EUV/DUV fabrication phase.
type LithographyStep struct {
	Phase       int     `json:"phase"`
	Name        string  `json:"name"`
	Description string  `json:"description"`
	DurationMs  int     `json:"durationMs"`
	Wavelength  float64 `json:"wavelengthNm"`
	NA          float64 `json:"na"`
	DoseMjCm2   float64 `json:"doseMjCm2"`
}

// FabricationResult contains wafer yield, binning, cost, and EUV metadata for a chip.
type FabricationResult struct {
	SerialCode       string            `json:"serialCode"`
	ProcessNode      string            `json:"processNode"`
	LithographyType  string            `json:"lithographyType"`
	WavelengthNm     float64           `json:"wavelengthNm"`
	MetalLayers      int               `json:"metalLayers"`
	YieldPercent     float64           `json:"yieldPercent"`
	TotalDies        int               `json:"totalDies"`
	PassingDies      int               `json:"passingDies"`
	GoldenDies       int               `json:"goldenDies"`
	DefectDies       int               `json:"defectDies"`
	BinTier          string            `json:"binTier"`
	BinQualityFactor float64           `json:"binQualityFactor"`
	UnitCostUSD      float64           `json:"unitCostUsd"`
	WaferGrid        [][]string        `json:"waferGrid"` // 13x13 grid: "empty" | "pass" | "gold" | "defect"
	SelectedDieRow   int               `json:"selectedDieRow"`
	SelectedDieCol   int               `json:"selectedDieCol"`
	Steps            []LithographyStep `json:"steps"`
	ATE              ATEResult         `json:"ate"`
}

// Fabricate simulates EUV lithography, wafer yield mapping, binning, and die packaging cost.
func Fabricate(compiled hdl.CompileResult, sourceCode string) FabricationResult {
	node := compiled.NodeSpec
	area := math.Max(compiled.Metrics.DieAreaMm2, 1.25)

	// Murphy's yield model (scaled realistically so 28nm ~95% and huge 2nm dies ~52-75%)
	d0 := node.DefectDensity
	areaCm2 := area / 100.0
	x := math.Max(areaCm2*d0*1.45, 0.001)
	murphy := math.Pow((1.0-math.Exp(-x))/x, 2.0)
	// Slight penalty on very tight thermal density
	if compiled.Metrics.ThermalDensity > 1.8 {
		murphy *= 0.94
	}
	yieldPct := round2(clamp(murphy*100.0, 22.0, 98.8))

	// Deterministic seed from chip code + node
	hash := sha256.Sum256([]byte(compiled.ChipName + "|" + compiled.Node + "|" + sourceCode))
	seed := binary.LittleEndian.Uint64(hash[:8])
	serialHex := strings.ToUpper(fmt.Sprintf("%X", hash[8:11]))
	serialCode := fmt.Sprintf("SF-%s-%s", strings.ToUpper(compiled.Node), serialHex)

	const gridSize = 13
	center := float64(gridSize-1) / 2.0
	radius := 6.15

	grid := make([][]string, gridSize)
	totalDies := 0
	passDies := 0
	goldDies := 0
	defectDies := 0
	selRow, selCol := 6, 6

	rng := seed
	nextRand := func() float64 {
		// xorshift64*
		rng ^= rng >> 12
		rng ^= rng << 25
		rng ^= rng >> 27
		val := rng * 2685821657736338717
		return float64(val%10000) / 10000.0
	}

	for r := 0; r < gridSize; r++ {
		row := make([]string, gridSize)
		for c := 0; c < gridSize; c++ {
			dr := float64(r) - center
			dc := float64(c) - center
			dist := math.Sqrt(dr*dr + dc*dc)
			if dist > radius {
				row[c] = "empty"
				continue
			}
			totalDies++
			// Edge dies have slightly higher defect probability
			edgePenalty := 0.0
			if dist > radius-1.15 {
				edgePenalty = 0.08
			}
			roll := nextRand()
			effYield := clamp((yieldPct/100.0)-edgePenalty, 0.15, 0.99)
			if roll > effYield {
				row[c] = "defect"
				defectDies++
			} else if dist < 2.2 && roll < effYield*0.24 {
				row[c] = "gold"
				goldDies++
				selRow, selCol = r, c
			} else {
				row[c] = "pass"
				passDies++
			}
		}
		grid[r] = row
	}

	// Ensure at least one golden sample die exists
	if goldDies == 0 {
		grid[6][6] = "gold"
		goldDies = 1
		selRow, selCol = 6, 6
	}

	actualYield := yieldPct
	if totalDies > 0 {
		actualYield = round2(float64(passDies+goldDies) / float64(totalDies) * 100.0)
	}

	// Bin tier & quality multiplier
	binTier := "Silver Bin"
	binQuality := 1.00
	switch {
	case actualYield >= 88 && compiled.Metrics.EstPeakTempC <= 85:
		binTier = "Platinum Golden Sample"
		binQuality = 1.08
	case actualYield >= 72:
		binTier = "Gold Bin"
		binQuality = 1.04
	case actualYield >= 52:
		binTier = "Silver Bin"
		binQuality = 1.00
	default:
		binTier = "Bronze Bin"
		binQuality = 0.94
	}

	// Unit cost based on die area, node cost/mm², yield, and packaging overhead
	yieldFactor := math.Max(actualYield/100.0, 0.20)
	dieCost := (area * node.CostPerMm2) / yieldFactor
	packagingCost := 4.50 + float64(compiled.Cores)*1.35 + float64(node.MetalLayers)*0.45
	unitCost := round2(clamp(dieCost+packagingCost, 2.50, 4800.0))

	dose := 28.0
	if node.WavelengthNm <= 14 {
		dose = 34.0 + (0.55-node.NA)*18.0
	}

	steps := []LithographyStep{
		{
			Phase:       1,
			Name:        "Silicon Wafer & Photoresist",
			Description: "Wafer silikon 300mm diputar dan dilapisi cairan photoresist sensitif cahaya.",
			DurationMs:  2200,
			Wavelength:  node.WavelengthNm,
			NA:          node.NA,
			DoseMjCm2:   0,
		},
		{
			Phase:       2,
			Name:        fmt.Sprintf("%s Lithography Exposure", node.Lithography),
			Description: "Sinar UV menembus photomask reticle berisi pola floorplan chip Anda dan memindai die per die.",
			DurationMs:  3400,
			Wavelength:  node.WavelengthNm,
			NA:          node.NA,
			DoseMjCm2:   round2(dose),
		},
		{
			Phase:       3,
			Name:        fmt.Sprintf("Etching & %d-Layer Metallization", node.MetalLayers),
			Description: "Plasma mengukir transistor dan melapisi kabel tembaga mikroskopis lapis demi lapis.",
			DurationMs:  2800,
			Wavelength:  node.WavelengthNm,
			NA:          node.NA,
			DoseMjCm2:   round2(dose * 0.65),
		},
		{
			Phase:       4,
			Name:        "Yield Inspection & Laser Dicing",
			Description: "Peta wafer diuji untuk memisahkan die sehat/golden sample lalu dipotong dengan laser presisi.",
			DurationMs:  2600,
			Wavelength:  532,
			NA:          0.7,
			DoseMjCm2:   0,
		},
		{
			Phase:       5,
			Name:        "BGA Packaging & IHS Engraving",
			Description: "Die dipasang di substrat BGA, ditutup pelat pendingin logam IHS, dan diukir nomor serinya.",
			DurationMs:  2400,
			Wavelength:  1064,
			NA:          0.5,
			DoseMjCm2:   0,
		},
	}

	fab := FabricationResult{
		SerialCode:       serialCode,
		ProcessNode:      node.Name,
		LithographyType:  node.Lithography,
		WavelengthNm:     node.WavelengthNm,
		MetalLayers:      node.MetalLayers,
		YieldPercent:     actualYield,
		TotalDies:        totalDies,
		PassingDies:      passDies,
		GoldenDies:       goldDies,
		DefectDies:       defectDies,
		BinTier:          binTier,
		BinQualityFactor: binQuality,
		UnitCostUSD:      unitCost,
		WaferGrid:        grid,
		SelectedDieRow:   selRow,
		SelectedDieCol:   selCol,
		Steps:            steps,
	}
	fab.ATE = RunATETest(compiled, fab)
	return fab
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

func round2(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*100) / 100
}
