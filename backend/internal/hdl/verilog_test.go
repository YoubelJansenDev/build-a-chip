package hdl_test

import (
	"testing"

	"chip-maker/backend/internal/hdl"
	"chip-maker/backend/internal/sim"
)

func TestVerilogPresetsCompileWithSignoffAndWaveform(t *testing.T) {
	count := 0
	for _, p := range hdl.Presets {
		if p.Language != "verilog" {
			continue
		}
		count++
		res := hdl.Compile(p.Code)
		if !res.Success {
			t.Fatalf("verilog preset %s failed: %+v", p.ID, res.Diagnostics)
		}
		if res.Language != "verilog" {
			t.Fatalf("expected language 'verilog' for %s, got %q", p.ID, res.Language)
		}
		if len(res.STA.PathStages) == 0 {
			t.Fatalf("expected non-empty STA path stages for %s", p.ID)
		}
		if len(res.Signoff) < 5 {
			t.Fatalf("expected >=5 signoff checks for %s, got %d", p.ID, len(res.Signoff))
		}
		if len(res.Waveform.Signals) == 0 {
			t.Fatalf("expected non-empty waveform signals for %s", p.ID)
		}
	}
	if count < 4 {
		t.Fatalf("expected at least 4 verilog presets, found %d", count)
	}
}

func TestVerilogStructuralHalfAdderExact(t *testing.T) {
	src := `(* node = "28nm", voltage = "1.10V", cores = 1, arch = "logic" *)
module half_adder (
  input  wire a,
  input  wire b,
  output wire sum,
  output wire carry
);
  xor u_sum   (sum, a, b);
  and u_carry (carry, a, b);
endmodule`
	res := hdl.Compile(src)
	if !res.Success {
		t.Fatalf("structural verilog failed: %+v", res.Diagnostics)
	}
	if res.Metrics.Transistors != 14 {
		t.Fatalf("expected 14 transistors for Verilog half_adder, got %d", res.Metrics.Transistors)
	}
	if len(res.Verification.Vectors) != 4 {
		t.Fatalf("expected 4 truth table rows, got %d", len(res.Verification.Vectors))
	}
}

func TestVerilogSequentialBlackwellAndATEShmoo(t *testing.T) {
	var bw hdl.Preset
	for _, p := range hdl.Presets {
		if p.ID == "v-blackwell-pe" {
			bw = p
		}
	}
	res := hdl.Compile(bw.Code)
	if !res.Success {
		t.Fatalf("blackwell verilog failed: %+v", res.Diagnostics)
	}
	if res.Metrics.RegisterCount < 1 {
		t.Fatalf("expected sequential registers in blackwell_ai_pe, got %d", res.Metrics.RegisterCount)
	}
	if !res.Waveform.HasClock {
		t.Fatal("expected waveform HasClock=true for sequential Verilog")
	}

	fab := sim.Fabricate(res, bw.Code)
	if len(fab.ATE.Shmoo.Grid) != 7 || len(fab.ATE.Shmoo.Grid[0]) != 8 {
		t.Fatalf("expected 7x8 Shmoo plot grid, got %dx%d", len(fab.ATE.Shmoo.Grid), len(fab.ATE.Shmoo.Grid[0]))
	}
	if len(fab.ATE.Tests) < 5 {
		t.Fatalf("expected >=5 ATE production tests, got %d", len(fab.ATE.Tests))
	}
}
