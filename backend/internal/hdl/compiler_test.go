package hdl_test

import (
	"math"
	"testing"

	"chip-maker/backend/internal/hdl"
	"chip-maker/backend/internal/sim"
)

func TestAllPresetsCompileCleanly(t *testing.T) {
	for _, p := range hdl.Presets {
		res := hdl.Compile(p.Code)
		if !res.Success {
			t.Fatalf("preset %s failed to compile: %+v", p.ID, res.Diagnostics)
		}
		if res.Metrics.Transistors <= 0 {
			t.Fatalf("preset %s produced invalid transistor count: %d", p.ID, res.Metrics.Transistors)
		}
		if math.IsNaN(res.Metrics.MaxClockGHz) || math.IsInf(res.Metrics.MaxClockGHz, 0) || res.Metrics.MaxClockGHz <= 0 {
			t.Fatalf("preset %s produced invalid maxClockGHz: %v", p.ID, res.Metrics.MaxClockGHz)
		}
		if len(res.Floorplan) == 0 {
			t.Fatalf("preset %s produced empty floorplan", p.ID)
		}
		if !res.Verification.Passed {
			t.Fatalf("preset %s failed verification: %s", p.ID, res.Verification.Summary)
		}
	}
}

func TestHalfAdderExactTruthTable(t *testing.T) {
	code := hdl.Presets[0].Code
	res := hdl.Compile(code)
	if !res.Success {
		t.Fatalf("half adder compile failed: %+v", res.Diagnostics)
	}
	if res.Metrics.Transistors != 14 {
		t.Fatalf("expected 14 transistors for HalfAdder (XOR=8 + AND=6), got %d", res.Metrics.Transistors)
	}
	if len(res.Verification.Vectors) != 4 {
		t.Fatalf("expected 4 truth table rows, got %d", len(res.Verification.Vectors))
	}
	expected := [][2]uint64{
		{0, 0}, // 0+0 -> sum 0, carry 0
		{1, 0}, // 0+1 -> sum 1, carry 0
		{1, 0}, // 1+0 -> sum 1, carry 0
		{0, 1}, // 1+1 -> sum 0, carry 1
	}
	for i, exp := range expected {
		row := res.Verification.Vectors[i]
		sum := row.Outputs[0].Decimal
		carry := row.Outputs[1].Decimal
		if sum != exp[0] || carry != exp[1] {
			t.Fatalf("row %d mismatch: got (sum=%d, carry=%d), want (%d, %d)", i, sum, carry, exp[0], exp[1])
		}
	}
}

func TestCycleDetectionRejectsFeedbackLoop(t *testing.T) {
	badCode := `chip "LoopTest" {
		node: 7nm;
		input a;
		output y;
		wire w1 = XOR(a, w2);
		wire w2 = AND(w1, a);
		y = w1;
	}`
	res := hdl.Compile(badCode)
	if res.Success {
		t.Fatal("expected cycle error, got success")
	}
	foundLoop := false
	for _, d := range res.Diagnostics {
		if d.Severity == "error" {
			foundLoop = true
		}
	}
	if !foundLoop {
		t.Fatalf("expected diagnostic error for feedback loop, got %+v", res.Diagnostics)
	}
}

func TestPipelineRegisterImprovesClockSpeed(t *testing.T) {
	noPipe := `chip "NoPipe" {
		node: 5nm;
		input a[16], b[16], op[2];
		output out[16];
		wire s1[16] = MUL(a, b);
		wire s2[16] = FPU(s1, b, op);
		wire s3[16] = RAY_UNIT(s2, a, op);
		out = s3;
	}`
	withPipe := `chip "WithPipe" {
		node: 5nm;
		input a[16], b[16], op[2];
		output out[16];
		reg s1[16] = MUL(a, b);
		reg s2[16] = FPU(s1, b, op);
		reg s3[16] = RAY_UNIT(s2, a, op);
		out = s3;
	}`
	rNo := hdl.Compile(noPipe)
	rYes := hdl.Compile(withPipe)
	if !rNo.Success || !rYes.Success {
		t.Fatalf("expected both designs to compile cleanly")
	}
	if rYes.Metrics.MaxClockGHz <= rNo.Metrics.MaxClockGHz {
		t.Fatalf("expected pipelined chip (%.2f GHz) to beat non-pipelined (%.2f GHz)", rYes.Metrics.MaxClockGHz, rNo.Metrics.MaxClockGHz)
	}
}

func TestFabricationAndBenchmarksSpecialization(t *testing.T) {
	var npuPreset, gpuPreset hdl.Preset
	for _, p := range hdl.Presets {
		if p.ID == "garuda-ai-npu" {
			npuPreset = p
		}
		if p.ID == "raycore-g1-gpu" {
			gpuPreset = p
		}
	}

	npuCompile := hdl.Compile(npuPreset.Code)
	npuFab := sim.Fabricate(npuCompile, npuPreset.Code)
	gpuCompile := hdl.Compile(gpuPreset.Code)
	gpuFab := sim.Fabricate(gpuCompile, gpuPreset.Code)

	if len(npuFab.WaferGrid) != 13 || npuFab.YieldPercent <= 0 {
		t.Fatalf("unexpected wafer fabrication result: %+v", npuFab.YieldPercent)
	}

	npuAI := sim.RunBenchmark("ai_training", npuCompile, npuFab)
	gpuAI := sim.RunBenchmark("ai_training", gpuCompile, gpuFab)
	if npuAI.Score <= gpuAI.Score {
		t.Fatalf("expected Garuda-AI NPU (%d) to beat RayCore-G1 GPU (%d) in AI Training", npuAI.Score, gpuAI.Score)
	}

	gpu3D := sim.RunBenchmark("render_3d", gpuCompile, gpuFab)
	npu3D := sim.RunBenchmark("render_3d", npuCompile, npuFab)
	if gpu3D.Score <= npu3D.Score {
		t.Fatalf("expected RayCore-G1 GPU (%d) to beat Garuda-AI NPU (%d) in 3D Render", gpu3D.Score, npu3D.Score)
	}

	for _, mode := range []string{"ai_training", "render_3d", "gaming", "compute"} {
		br := sim.RunBenchmark(mode, npuCompile, npuFab)
		if br.Score <= 0 || len(br.Telemetry) != 20 {
			t.Fatalf("invalid benchmark result for mode %s: score=%d telemetry=%d", mode, br.Score, len(br.Telemetry))
		}
	}
}
