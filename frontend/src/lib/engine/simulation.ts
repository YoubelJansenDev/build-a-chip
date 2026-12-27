import type {
  ATEResult,
  ATETestItem,
  BenchmarkResult,
  CompileResult,
  FabricationResult,
  ShmooCell,
  TelemetryPoint,
} from "../types";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round2 = (v: number) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : 0);

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed: number) {
  let s = (seed || 0x9e3779b9) >>> 0;
  return () => {
    s ^= (s << 13) >>> 0;
    s ^= s >>> 17;
    s ^= (s << 5) >>> 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

function gradeFromScore(score: number): string {
  if (score >= 14000) return "S+";
  if (score >= 10000) return "S";
  if (score >= 7000) return "A+";
  if (score >= 4500) return "A";
  if (score >= 2500) return "B";
  if (score >= 1000) return "C";
  return "D";
}

function formatCompact(v: number): string {
  if (v >= 1000) return v.toFixed(0);
  if (v >= 100) return v.toFixed(1);
  return v.toFixed(2);
}

export function runATETest(compiled: CompileResult, fab: FabricationResult): ATEResult {
  const nomV = Math.max(compiled.voltage, 0.5);
  const nomF = Math.max(compiled.metrics.maxClockGHz, 0.25);
  const tdp = Math.max(compiled.metrics.tdpWatts, 0.1);
  const thermDens = compiled.metrics.thermalDensity;
  const binQ = Math.max(fab.binQualityFactor, 0.9);

  const voltages: number[] = [];
  for (let r = 0; r < 7; r++) {
    voltages.push(round2(clamp(nomV + (3 - r) * 0.06, 0.48, 1.48)));
  }
  const frequencies: number[] = [];
  for (let c = 0; c < 8; c++) {
    frequencies.push(round2(clamp(nomF * (0.55 + c * 0.11), 0.1, 7.2)));
  }

  let vmin = voltages[0];
  let fmaxAtNom = frequencies[0];
  const grid: ShmooCell[][] = voltages.map((v, r) => {
    const vRatio = v / nomV;
    const fCap = nomF * binQ * Math.pow(vRatio, 0.72);
    return frequencies.map((f, c) => {
      const fRatio = f / nomF;
      const pwr = round2(clamp(tdp * Math.pow(vRatio, 2) * (0.45 + 0.55 * fRatio), 0.05, 850));
      const temp = round2(clamp(30 + pwr * 0.37 + thermDens * 16 * Math.pow(vRatio, 1.2), 30, 125));
      let status = "pass";
      if (temp > 96) status = "fail_thermal";
      else if (f > fCap * 1.02) status = "fail_timing";
      else if (f > fCap * 0.92 || temp > 88) status = "marginal";

      if (status === "pass" || status === "marginal") {
        if (c >= 4 && v < vmin) vmin = v;
        if (r === 3 && f > fmaxAtNom) fmaxAtNom = f;
      }
      return {
        voltageV: v,
        clockGhz: f,
        status,
        estTempC: temp,
        estPowerW: pwr,
        isNominal: r === 3 && c === 4,
      };
    });
  });

  const mtr = compiled.metrics.transistors / 1_000_000;
  const iddq = round2(clamp(0.45 + Math.sqrt(Math.max(mtr, 0.01)) * 0.38 * compiled.nodeSpec.powerFactor, 0.2, 120));
  const faultCov = round2(clamp(97.4 + Math.min(compiled.metrics.pipelineStages, 6) * 0.35 - compiled.nodeSpec.defectDensity * 1.8, 92.5, 99.8));
  const hasSRAM = (compiled.metrics.opCounts["SRAM"] ?? 0) > 0 || (compiled.metrics.opCounts["CACHE"] ?? 0) > 0;
  const setupSlack = compiled.sta?.setupSlackPs ?? 0;

  const tests: ATETestItem[] = [
    { code: "IDDQ_LEAKAGE", name: "Quiescent Current Leakage Test", status: "PASS", measured: `${iddq.toFixed(2)} mA`, limit: "< 150.0 mA", durationMs: 18 },
    { code: "SCAN_ATPG", name: "Scan-Chain Stuck-At ATPG", status: "PASS", measured: `${faultCov.toFixed(2)}% cov`, limit: ">= 95.0%", durationMs: 42 },
    { code: hasSRAM ? "MBIST_MARCH_C" : "LOGIC_BIST", name: hasSRAM ? "Memory BIST (SRAM/Cache March-C)" : "Built-In Self-Test (Logic BIST)", status: "PASS", measured: "0 bit errors", limit: "0 faults", durationMs: 36 },
    { code: "VMIN_SHMOO_SWEEP", name: "Vmin Characterization Sweep", status: "PASS", measured: `${vmin.toFixed(2)} V`, limit: `<= ${(nomV + 0.06).toFixed(2)} V`, durationMs: 64 },
    { code: "FUNC_AT_SPEED", name: "At-Speed Functional Vector Test", status: setupSlack >= 0 ? "PASS" : "WARN", measured: `${fmaxAtNom.toFixed(2)} GHz (slack ${setupSlack >= 0 ? "+" : ""}${setupSlack.toFixed(1)}ps)`, limit: "slack >= 0ps", durationMs: 55 },
    { code: "THERMAL_SOAK_85C", name: "Thermal Soak & Throttling Guard", status: compiled.metrics.estPeakTempC <= 92 ? "PASS" : "WARN", measured: `${compiled.metrics.estPeakTempC.toFixed(1)} °C`, limit: "<= 92.0 °C", durationMs: 120 },
  ];

  return {
    overallPass: tests.every((t) => t.status !== "FAIL"),
    faultCoveragePct: faultCov,
    iddqMa: iddq,
    vminV: vmin,
    shmoo: { voltages, frequencies, grid, vminV: vmin, fmaxAtNomGhz: fmaxAtNom },
    tests,
  };
}

export function fabricateChip(compiled: CompileResult, sourceCode: string): FabricationResult {
  const node = compiled.nodeSpec;
  const area = Math.max(compiled.metrics.dieAreaMm2, 1.25);
  const x = Math.max((area / 100) * node.defectDensity * 1.45, 0.001);
  let murphy = Math.pow((1 - Math.exp(-x)) / x, 2);
  if (compiled.metrics.thermalDensity > 1.8) murphy *= 0.94;
  const yieldPct = round2(clamp(murphy * 100, 22, 98.8));

  const seed = hashStr(`${compiled.chipName}|${compiled.node}|${sourceCode}`);
  const serialHex = (seed >>> 0).toString(16).toUpperCase().padStart(6, "0").slice(0, 6);
  const serialCode = `SF-${compiled.node.toUpperCase()}-${serialHex}`;
  const rand = makeRng(seed);

  const gridSize = 13;
  const center = (gridSize - 1) / 2;
  const radius = 6.15;
  const waferGrid: string[][] = [];
  let totalDies = 0;
  let passingDies = 0;
  let goldenDies = 0;
  let defectDies = 0;
  let selRow = 6;
  let selCol = 6;

  for (let r = 0; r < gridSize; r++) {
    const row: string[] = [];
    for (let c = 0; c < gridSize; c++) {
      const dist = Math.hypot(r - center, c - center);
      if (dist > radius) {
        row.push("empty");
        continue;
      }
      totalDies++;
      const edgePen = dist > radius - 1.15 ? 0.08 : 0;
      const effY = clamp(yieldPct / 100 - edgePen, 0.15, 0.99);
      const roll = rand();
      if (roll > effY) {
        row.push("defect");
        defectDies++;
      } else if (dist < 2.2 && roll < effY * 0.24) {
        row.push("gold");
        goldenDies++;
        selRow = r;
        selCol = c;
      } else {
        row.push("pass");
        passingDies++;
      }
    }
    waferGrid.push(row);
  }
  if (goldenDies === 0) {
    waferGrid[6][6] = "gold";
    goldenDies = 1;
    selRow = 6;
    selCol = 6;
  }

  const actualYield = totalDies > 0 ? round2(((passingDies + goldenDies) / totalDies) * 100) : yieldPct;
  let binTier = "Silver Bin";
  let binQuality = 1.0;
  if (actualYield >= 88 && compiled.metrics.estPeakTempC <= 85) {
    binTier = "Platinum Golden Sample";
    binQuality = 1.08;
  } else if (actualYield >= 72) {
    binTier = "Gold Bin";
    binQuality = 1.04;
  } else if (actualYield < 52) {
    binTier = "Bronze Bin";
    binQuality = 0.94;
  }

  const unitCostUsd = round2(
    clamp(
      (area * node.costPerMm2) / Math.max(actualYield / 100, 0.2) + 4.5 + compiled.cores * 1.35 + node.metalLayers * 0.45,
      2.5,
      4800
    )
  );
  const dose = node.wavelengthNm <= 14 ? round2(34 + (0.55 - node.na) * 18) : 28;

  const fab: FabricationResult = {
    serialCode,
    processNode: node.name,
    lithographyType: node.lithography,
    wavelengthNm: node.wavelengthNm,
    metalLayers: node.metalLayers,
    yieldPercent: actualYield,
    totalDies,
    passingDies,
    goldenDies,
    defectDies,
    binTier,
    binQualityFactor: binQuality,
    unitCostUsd,
    waferGrid,
    selectedDieRow: selRow,
    selectedDieCol: selCol,
    steps: [
      { phase: 1, name: "Silicon Wafer & Photoresist", description: "Wafer silikon 300mm diputar dan dilapisi cairan photoresist sensitif cahaya.", durationMs: 2200, wavelengthNm: node.wavelengthNm, na: node.na, doseMjCm2: 0 },
      { phase: 2, name: `${node.lithography} Lithography Exposure`, description: "Sinar UV menembus photomask reticle berisi pola floorplan chip Anda dan memindai die per die.", durationMs: 3400, wavelengthNm: node.wavelengthNm, na: node.na, doseMjCm2: dose },
      { phase: 3, name: `Etching & ${node.metalLayers}-Layer Metallization`, description: "Plasma mengukir transistor dan melapisi kabel tembaga mikroskopis lapis demi lapis.", durationMs: 2800, wavelengthNm: node.wavelengthNm, na: node.na, doseMjCm2: round2(dose * 0.65) },
      { phase: 4, name: "Yield Inspection & Laser Dicing", description: "Peta wafer diuji untuk memisahkan die sehat/golden sample lalu dipotong dengan laser presisi.", durationMs: 2600, wavelengthNm: 532, na: 0.7, doseMjCm2: 0 },
      { phase: 5, name: "BGA Packaging & IHS Engraving", description: "Die dipasang di substrat BGA, ditutup pelat pendingin logam IHS, dan diukir nomor serinya.", durationMs: 2400, wavelengthNm: 1064, na: 0.5, doseMjCm2: 0 },
    ],
  };
  fab.ate = runATETest(compiled, fab);
  return fab;
}

function simulateThermal(c: CompileResult, loadFactor: number, steps = 20) {
  const baseClk = Math.max(c.metrics.maxClockGHz, 0.1);
  const tdp = Math.max(c.metrics.tdpWatts, 0.1);
  const steadyTemp = clamp(32 + tdp * loadFactor * 0.38 + c.metrics.thermalDensity * 18, 32, 108);
  const points: TelemetryPoint[] = [];
  let sumClk = 0;
  let sumPwr = 0;
  let peakTemp = 0;
  let throttled = false;

  for (let i = 0; i < steps; i++) {
    const tNorm = (i + 1) / steps;
    const temp = 30 + (steadyTemp - 30) * (1 - Math.exp(-3.1 * tNorm));
    let clk = baseClk;
    if (temp > 92) {
      throttled = true;
      clk = baseClk * (1 - Math.min((temp - 92) * 0.028, 0.34));
    }
    const pwr = tdp * loadFactor * (0.72 + 0.28 * (clk / baseClk));
    if (temp > peakTemp) peakTemp = temp;
    sumClk += clk;
    sumPwr += pwr;
    points.push({ step: i + 1, clockGhz: round2(clk), tempC: round2(temp), powerW: round2(pwr), metricValue: 0 });
  }
  return { points, avgClk: round2(sumClk / steps), peakTemp: round2(peakTemp), avgPwr: round2(sumPwr / steps), throttled };
}

export function runBenchmark(mode: string, c: CompileResult, fab: FabricationResult): BenchmarkResult {
  const ops = c.metrics.opCounts || {};
  const n = (k: string) => ops[k] ?? 0;
  const cores = Math.max(c.cores, 1);
  const clock = Math.max(c.metrics.maxClockGHz, 0.1);
  const bin = Math.max(fab.binQualityFactor, 0.9);
  const pipe = 1 + Math.min(c.metrics.pipelineStages, 10) * 0.065;
  const m = mode.toLowerCase();

  if (m === "ai_training" || m === "ai") {
    const tensorP = Math.max(0.2, n("TENSOR") * 4.2 + n("MATMUL") * 3.0 + n("ACCUM") * 1.1 + n("SIMD") * 1.6 + n("FPU") * 0.55 + n("MUL") * 0.3 + n("ALU") * 0.25 + n("ADD") * 0.08 + n("XOR") * 0.05);
    const memB = 1 + Math.min(n("SRAM") * 0.24 + n("CACHE") * 0.16 + n("DMA") * 0.18, 1.35);
    const th = simulateThermal(c, 1.08);
    const tflops = round2(clamp(tensorP * cores * (clock / 2.2) * memB * pipe * bin * 0.42 * clamp(th.avgClk / clock, 0.55, 1), 0.05, 4500));
    const tokens = round2(clamp(tflops * 28.5 + cores * 18, 4, 120000));
    const floor = clamp(0.18 - Math.log10(Math.max(tflops, 1)) * 0.035, 0.06, 0.85);
    const decay = 2.2 + Math.min(tflops / 120, 3.2);
    th.points.forEach((pt, i) => {
      pt.metricValue = round2(floor + (2.45 - floor) * Math.exp(-decay * ((i + 1) / th.points.length)));
    });
    const score = Math.round(clamp(tflops * 112 + Math.sqrt(tokens) * 14, 120, 99999));
    return {
      mode: "ai_training",
      label: "AI Training (LLM & Vision)",
      score,
      grade: gradeFromScore(score),
      primaryLabel: "Throughput AI",
      primaryValue: formatCompact(tflops),
      primaryUnit: "TFLOPS",
      efficiencyScore: round2(score / Math.max(th.avgPwr, 0.5)),
      throttled: th.throttled,
      peakTempC: th.peakTemp,
      avgClockGHz: th.avgClk,
      avgPowerW: th.avgPwr,
      metrics: { tflops, tokensPerSec: tokens, epochs: 20, finalLoss: th.points[th.points.length - 1].metricValue },
      telemetry: th.points,
    };
  }

  if (m === "render_3d" || m === "3d") {
    const rtP = Math.max(0.2, n("RAY_UNIT") * 4.5 + n("FPU") * 2.2 + n("SIMD") * 2.0 + n("MUL") * 0.95 + n("ALU") * 0.55 + n("MATMUL") * 0.45 + n("ADD") * 0.12);
    const cacheB = 1 + Math.min(n("CACHE") * 0.18 + n("SRAM") * 0.2 + n("DMA") * 0.14, 1.25);
    const th = simulateThermal(c, 1.04);
    const sps = round2(clamp(rtP * cores * (clock / 2) * cacheB * (1 + Math.min(c.metrics.pipelineStages, 10) * 0.06) * bin * clamp(th.avgClk / clock, 0.55, 1) * 16.5, 8, 280000));
    const activeBuckets = Math.min(Math.max(cores, 1) + (n("RAY_UNIT") > 0 ? 4 : 0), 32);
    th.points.forEach((pt, i) => {
      pt.metricValue = round2(((i + 1) / th.points.length) * 100);
    });
    const score = Math.round(clamp(sps * 1.95 + activeBuckets * 95, 120, 99999));
    return {
      mode: "render_3d",
      label: "3D Path-Tracing Render",
      score,
      grade: gradeFromScore(score),
      primaryLabel: "Render Speed",
      primaryValue: formatCompact(sps),
      primaryUnit: "Samples/s",
      efficiencyScore: round2(score / Math.max(th.avgPwr, 0.5)),
      throttled: th.throttled,
      peakTempC: th.peakTemp,
      avgClockGHz: th.avgClk,
      avgPowerW: th.avgPwr,
      metrics: { samplesPerSec: sps, renderTimeSec: round2(clamp(32000 / Math.max(sps, 1), 0.8, 120)), activeBuckets },
      telemetry: th.points,
    };
  }

  if (m === "gaming" || m === "game") {
    const gameP = 0.8 + n("BRANCH_PRED") * 2.4 + n("CACHE") * 1.9 + n("ALU") * 1.5 + n("FPU") * 1.6 + n("SIMD") * 1.5 + n("RAY_UNIT") * 2.1 + n("SRAM") * 1.1 + n("MUL") * 0.6;
    const th = simulateThermal(c, 0.92);
    const avgFps = round2(clamp((clock * 22 + gameP * 6.2) * (0.72 + Math.pow(cores, 0.55) * 0.36) * (1 + Math.min(c.metrics.pipelineStages, 10) * 0.07) * bin * clamp(th.avgClk / clock, 0.6, 1) * 0.48, 12, 480));
    const stab = clamp(0.72 + (n("BRANCH_PRED") > 0 ? 0.08 : 0) + (n("CACHE") > 0 ? 0.07 : 0) - (th.throttled ? 0.12 : 0), 0.4, 0.98);
    const fps1Low = round2(clamp(avgFps * stab, 8, avgFps));
    th.points.forEach((pt, i) => {
      pt.metricValue = round2(clamp(avgFps * (0.96 + 0.04 * (pt.clockGhz / Math.max(th.avgClk, 0.1))) + Math.sin(i * 0.8) * avgFps * 0.04, 8, 500));
    });
    const score = Math.round(clamp(avgFps * 46 + fps1Low * 24, 150, 99999));
    return {
      mode: "gaming",
      label: "Gaming 3D Cyber-Arena",
      score,
      grade: gradeFromScore(score),
      primaryLabel: "Average FPS",
      primaryValue: formatCompact(avgFps),
      primaryUnit: "FPS",
      efficiencyScore: round2(score / Math.max(th.avgPwr, 0.5)),
      throttled: th.throttled,
      peakTempC: th.peakTemp,
      avgClockGHz: th.avgClk,
      avgPowerW: th.avgPwr,
      metrics: { avgFps, fps1Low, frameTimeMs: round2(1000 / Math.max(avgFps, 1)) },
      telemetry: th.points,
    };
  }

  // compute
  const scalarP = 0.6 + n("ALU") * 2.5 + n("ADD") * 1.2 + n("SUB") * 1.0 + n("XOR") * 1.3 + n("AND") * 0.5 + n("SHL") * 0.9 + n("SHR") * 0.9 + n("MUL") * 1.4 + n("FPU") * 1.2 + n("SIMD") * 1.4 + n("CACHE") * 1.3 + n("BRANCH_PRED") * 1.0;
  const th = simulateThermal(c, 0.98);
  const gops = round2(clamp(scalarP * cores * clock * (1 + Math.min(c.metrics.pipelineStages, 10) * 0.08) * bin * clamp(th.avgClk / clock, 0.58, 1) * 1.85, 0.4, 15000));
  const ipc = round2(clamp(0.85 + c.metrics.pipelineStages * 0.22 + n("BRANCH_PRED") * 0.35 + n("CACHE") * 0.25, 0.8, 6.4));
  th.points.forEach((pt) => {
    pt.metricValue = round2(gops * (pt.clockGhz / Math.max(th.avgClk, 0.1)));
  });
  const score = Math.round(clamp(gops * 24 + ipc * 850, 100, 99999));
  return {
    mode: "compute",
    label: "Compute & Crypto Hashing",
    score,
    grade: gradeFromScore(score),
    primaryLabel: "Integer Throughput",
    primaryValue: formatCompact(gops),
    primaryUnit: "GOPS",
    efficiencyScore: round2(score / Math.max(th.avgPwr, 0.5)),
    throttled: th.throttled,
    peakTempC: th.peakTemp,
    avgClockGHz: th.avgClk,
    avgPowerW: th.avgPwr,
    metrics: { gops, hashesPerSec: round2(gops * 185000), ipc },
    telemetry: th.points,
  };
}

export function computeOverall(scores: Record<string, number>): { overall: number; grade: string } {
  const keys = ["ai_training", "render_3d", "gaming", "compute"];
  let total = 0;
  let count = 0;
  for (const k of keys) {
    if ((scores[k] ?? 0) > 0) {
      total += scores[k];
      count++;
    }
  }
  if (count === 0) return { overall: 0, grade: "D" };
  const overall = Math.floor(total / count);
  return { overall, grade: gradeFromScore(overall) };
}
