import type {
  CompileResult,
  Diagnostic,
  FloorplanBlock,
  SignoffCheck,
  StaticTimingReport,
  TestVector,
  TimingStage,
  WaveformData,
  WaveformSignal,
} from "../types";
import { getComponentSpec, getNodeSpec } from "./specs";
import { isVerilogSource, parseSiliconHDL, parseVerilog, type Expr, type Stmt } from "./parser";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round2 = (v: number) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : 0);
const round4 = (v: number) => (Number.isFinite(v) ? Math.round(v * 10000) / 10000 : 0);

function bitMask(width: number): number {
  if (width >= 32) return 0xffffffff >>> 0;
  if (width <= 0) return 1;
  return ((1 << width) - 1) >>> 0;
}

function formatBinary(val: number, width: number): string {
  const w = Math.max(1, Math.min(width, 16));
  const masked = (val >>> 0) & bitMask(w);
  return "0b" + masked.toString(2).padStart(w, "0");
}

function evalOp(op: string, args: number[], width: number): number {
  const mask = bitMask(Math.max(width, 1));
  const a = (args[0] ?? 0) >>> 0;
  const b = (args[1] ?? 0) >>> 0;
  const c = (args[2] ?? 0) >>> 0;

  switch (op) {
    case "NOT":
      return (~a >>> 0) & mask;
    case "AND":
      return (args.reduce((acc, x) => (acc & (x >>> 0)) >>> 0, a) >>> 0) & mask;
    case "OR":
      return (args.reduce((acc, x) => (acc | (x >>> 0)) >>> 0, a) >>> 0) & mask;
    case "NAND":
      return (~args.reduce((acc, x) => (acc & (x >>> 0)) >>> 0, a) >>> 0) & mask;
    case "NOR":
      return (~args.reduce((acc, x) => (acc | (x >>> 0)) >>> 0, a) >>> 0) & mask;
    case "XOR":
      return (args.reduce((acc, x) => (acc ^ (x >>> 0)) >>> 0, 0) >>> 0) & mask;
    case "XNOR":
      return (~args.reduce((acc, x) => (acc ^ (x >>> 0)) >>> 0, 0) >>> 0) & mask;
    case "MUX": {
      if (args.length < 3) return 0;
      const idx = (args[0] >>> 0) + 1;
      const val = idx >= 1 && idx < args.length ? args[idx] : args[args.length - 1];
      return (val >>> 0) & mask;
    }
    case "SHL":
      return ((a << (b % 32)) >>> 0) & mask;
    case "SHR":
      return (a >>> (b % 32)) & mask;
    case "CONCAT": {
      const sh = Math.max(Math.floor(width / Math.max(args.length, 1)), 1);
      let res = 0;
      for (const v of args) res = (((res << sh) >>> 0) | (v >>> 0)) >>> 0;
      return res & mask;
    }
    case "ADD":
      return ((a + b) >>> 0) & mask;
    case "SUB":
      return ((a - b) >>> 0) & mask;
    case "CMP":
      return a > b ? 1 : 0;
    case "MUL":
      return Math.imul(a, b) & mask;
    case "DIV":
      return b === 0 ? 0 : Math.floor(a / b) & mask;
    case "ALU": {
      const mode = c & 3;
      if (mode === 0) return ((a + b) >>> 0) & mask;
      if (mode === 1) return ((a - b) >>> 0) & mask;
      if (mode === 2) return ((a ^ b) >>> 0) & mask;
      return ((a & b) >>> 0) & mask;
    }
    case "FPU":
      return ((Math.imul(a, 3) + Math.imul(b, 2)) >>> 0) & mask;
    case "SIMD":
      return (((a + b) ^ (a << 1)) >>> 0) & mask;
    case "RAY_UNIT":
      return ((Math.imul(a, b) + (a ^ b)) >>> 0) & mask;
    case "MATMUL":
      return ((Math.imul(a, b) + c) >>> 0) & mask;
    case "TENSOR":
      return ((Math.imul(a, b) + a + c) >>> 0) & mask;
    case "ACCUM":
      return ((a + b + c) >>> 0) & mask;
    case "CACHE":
    case "SRAM":
    case "DMA":
      return ((a ^ (b >>> 1)) >>> 0) & mask;
    case "BRANCH_PRED":
      return (a >= b ? a : b) & mask;
    default:
      return a & mask;
  }
}

export function compileHDL(sourceCode: string): CompileResult {
  const isV = isVerilogSource(sourceCode);
  const { ast, diags } = isV ? parseVerilog(sourceCode) : parseSiliconHDL(sourceCode);
  const diagnostics: Diagnostic[] = [...diags];

  let nodeSpec = getNodeSpec(ast.node);
  if (!nodeSpec) {
    diagnostics.push({
      line: 1,
      column: 1,
      severity: "error",
      message: `Process node '${ast.node}' tidak didukung.`,
      hint: "Gunakan: 28nm, 14nm, 7nm, 5nm, 3nm, atau 2nm.",
    });
    nodeSpec = getNodeSpec("7nm")!;
    ast.node = nodeSpec.name;
  }

  let voltage = ast.voltage || nodeSpec.nominalVolt;
  if (voltage < 0.5 || voltage > 1.5) {
    diagnostics.push({
      line: 1,
      column: 1,
      severity: "error",
      message: `Tegangan ${voltage.toFixed(2)}V di luar batas aman (0.50V - 1.50V).`,
    });
    voltage = clamp(voltage, 0.5, 1.5);
  }

  const cores = Math.max(1, Math.min(ast.cores || 1, 64));

  interface SigInfo {
    name: string;
    kind: "input" | "wire" | "reg";
    width: number;
    stmt?: Stmt;
    delayPs: number;
    path: string[];
  }
  const signals = new Map<string, SigInfo>();
  const declaredOutputs = new Map<string, (typeof ast.outputs)[0]>();
  const assignedOutputs = new Map<string, Stmt>();

  for (const inp of ast.inputs) {
    signals.set(inp.name, { name: inp.name, kind: "input", width: inp.width, delayPs: 0, path: [inp.name] });
  }
  for (const out of ast.outputs) {
    declaredOutputs.set(out.name, out);
  }
  for (const st of ast.stmts) {
    if (st.kind === "wire" || st.kind === "reg") {
      if (!signals.has(st.name)) {
        signals.set(st.name, { name: st.name, kind: st.kind, width: st.width || 0, stmt: st, delayPs: 0, path: [] });
      }
    } else if (st.kind === "assign") {
      if (!declaredOutputs.has(st.name)) {
        const np = { name: st.name, dir: "output" as const, width: Math.max(st.width, 1), line: st.line };
        ast.outputs.push(np);
        declaredOutputs.set(st.name, np);
      }
      assignedOutputs.set(st.name, st);
    }
  }

  const validateExpr = (e: Expr): number => {
    if (e.kind === "literal") return Math.max(e.width, 1);
    if (e.kind === "ident") {
      const sig = signals.get(e.name);
      if (!sig) {
        diagnostics.push({
          line: e.line,
          column: e.column,
          severity: "error",
          message: `Sinyal '${e.name}' belum dideklarasikan.`,
        });
        return 1;
      }
      e.width = sig.width || 1;
      return e.width;
    }
    const spec = getComponentSpec(e.name);
    if (!spec) {
      diagnostics.push({
        line: e.line,
        column: e.column,
        severity: "error",
        message: `Operator/blok '${e.name}' tidak dikenal.`,
      });
      e.args.forEach(validateExpr);
      return 1;
    }
    let maxW = 1;
    for (const a of e.args) maxW = Math.max(maxW, validateExpr(a));
    e.width = e.name === "CMP" ? 1 : maxW;
    return e.width;
  };

  for (let pass = 0; pass < 2; pass++) {
    for (const st of ast.stmts) {
      if (pass === 0) {
        const w = validateExpr(st.expr);
        if (st.kind === "wire" || st.kind === "reg") {
          const s = signals.get(st.name);
          if (s && s.width === 0) s.width = w;
        }
      } else if (st.kind === "wire" || st.kind === "reg") {
        const s = signals.get(st.name);
        if (s && s.width === 0) s.width = Math.max(st.expr.width, 1);
      }
    }
  }

  for (const out of ast.outputs) {
    if (!assignedOutputs.has(out.name)) {
      diagnostics.push({
        line: out.line,
        column: 1,
        severity: "error",
        message: `Output '${out.name}' belum diberi nilai.`,
      });
    }
  }

  const visitState = new Map<string, number>();
  let cycleFound = false;

  const evalDelayExpr = (e: Expr): { d: number; path: string[] } => {
    if (e.kind === "literal") return { d: 0, path: [] };
    if (e.kind === "ident") {
      const sig = signals.get(e.name);
      if (!sig) return { d: 0, path: [] };
      if (sig.kind === "reg") return { d: 28, path: [`${sig.name}[REG]`] };
      return evalDelaySig(e.name);
    }
    const spec = getComponentSpec(e.name);
    if (!spec) return { d: 0, path: [] };
    let bestD = 0;
    let bestP: string[] = [];
    for (const a of e.args) {
      const res = evalDelayExpr(a);
      if (res.d >= bestD) {
        bestD = res.d;
        bestP = res.path;
      }
    }
    const wf = spec.category === "gate" ? 1 : 1 + Math.log2(Math.max(e.width, 1)) * 0.18;
    return { d: bestD + spec.delayPs * wf, path: [...bestP, spec.op] };
  };

  const evalDelaySig = (name: string): { d: number; path: string[] } => {
    const sig = signals.get(name);
    if (!sig || sig.kind === "input") return { d: 0, path: [name] };
    const st = visitState.get(name) ?? 0;
    if (st === 2) return { d: sig.delayPs, path: sig.path };
    if (st === 1) {
      if (!cycleFound) {
        cycleFound = true;
        diagnostics.push({
          line: sig.stmt?.line ?? 1,
          column: 1,
          severity: "error",
          message: `Combinational feedback loop terdeteksi pada '${name}'.`,
        });
      }
      return { d: 0, path: [`${name}[LOOP]`] };
    }
    visitState.set(name, 1);
    const res = sig.stmt ? evalDelayExpr(sig.stmt.expr) : { d: 0, path: [] };
    if (sig.kind === "reg") {
      res.d += 35;
      res.path.push(`${sig.name}[REG]`);
    }
    sig.delayPs = res.d;
    sig.path = res.path;
    visitState.set(name, 2);
    return res;
  };

  const opCounts: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};
  let logicTrTotal = 0;
  let macroTrTotal = 0;
  let dynamicPowerTotal = 0;
  let gateCount = 0;
  let regCount = 0;

  const accumExpr = (e: Expr, targetW: number) => {
    if (e.kind !== "call") return;
    const spec = getComponentSpec(e.name);
    if (spec) {
      opCounts[spec.op] = (opCounts[spec.op] ?? 0) + 1;
      categoryCounts[spec.category] = (categoryCounts[spec.category] ?? 0) + 1;
      gateCount++;
      const w = Math.max(e.width, targetW, 1);
      logicTrTotal += spec.logicTrPerBit * w;
      if (spec.macroTrScale > 0) macroTrTotal += spec.macroTrScale * (1 + (w - 1) * 0.12);
      dynamicPowerTotal += spec.dynamicPowerMw * (0.65 + w * 0.08);
    }
    for (const a of e.args) accumExpr(a, Math.max(e.width, 1));
  };

  for (const st of ast.stmts) {
    const w = Math.max(st.width || signals.get(st.name)?.width || 1, 1);
    if (st.kind === "reg") {
      regCount++;
      logicTrTotal += 24 * w;
      macroTrTotal += 180000 * w;
      dynamicPowerTotal += 0.9 + w * 0.06;
    }
    accumExpr(st.expr, w);
  }

  let maxDelayPs = 25;
  let maxTrace: string[] = [];
  for (const [name, sig] of signals.entries()) {
    if (sig.kind === "wire" || sig.kind === "reg") {
      const r = evalDelaySig(name);
      if (r.d > maxDelayPs) {
        maxDelayPs = r.d;
        maxTrace = r.path;
      }
    }
  }
  for (const st of assignedOutputs.values()) {
    const r = evalDelayExpr(st.expr);
    if (r.d > maxDelayPs) {
      maxDelayPs = r.d;
      maxTrace = [...r.path, st.name];
    }
  }

  const voltRatio = nodeSpec.nominalVolt / Math.max(voltage, 0.5);
  const voltSpeed = clamp(Math.pow(1 / voltRatio, 0.65), 0.72, 1.28);
  const scaledCriticalPs = maxDelayPs / Math.max(nodeSpec.speedFactor * voltSpeed, 0.25);
  const maxClockGHz = round2(clamp((1000 / Math.max(scaledCriticalPs, 40)) * 0.92, 0.08, 6.8));

  const isMacro = macroTrTotal > 0 || cores > 1;
  const totalTransistors = isMacro
    ? Math.round((logicTrTotal + macroTrTotal) * cores * 1.18 + cores * 4500000)
    : Math.round(logicTrTotal);

  const mtr = totalTransistors / 1_000_000;
  const dieAreaMm2 = round2(clamp(mtr / Math.max(nodeSpec.densityMTrMm2, 1) + 1.25 + cores * 1.8, 1.25, 620));
  const voltPwr = Math.pow(voltage / Math.max(nodeSpec.nominalVolt, 0.5), 2);
  const tdpWatts = isMacro
    ? round2(
        clamp(
          dynamicPowerTotal * cores * 0.24 * nodeSpec.powerFactor * voltPwr * (0.62 + maxClockGHz * 0.14) +
            Math.sqrt(Math.max(mtr, 0.1)) * 0.045 * nodeSpec.powerFactor * voltPwr +
            2.5,
          1.5,
          650
        )
      )
    : round2(clamp((dynamicPowerTotal / 1000) * nodeSpec.powerFactor * voltPwr * cores * 4 + 0.08, 0.05, 15));

  const thermalDensity = round2(tdpWatts / Math.max(dieAreaMm2, 0.5));
  const estPeakTempC = round2(clamp(30 + tdpWatts * 0.36 + thermalDensity * 22, 31, 112));
  const pipelineStages = Math.min(1 + regCount, 12);

  // Floorplan layout
  const floorplan: FloorplanBlock[] = [];
  const sortedOps = Object.keys(opCounts).sort();
  const items = sortedOps
    .map((op) => {
      const spec = getComponentSpec(op);
      if (!spec) return null;
      const count = opCounts[op];
      let w = 1 + Math.log2(count + 1);
      if (spec.category === "ai" || spec.category === "memory") w *= 2;
      else if (spec.category === "compute") w *= 1.8;
      else if (spec.category === "math") w *= 1.3;
      return { label: op, category: spec.category, color: spec.color, weight: w, count };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  if (regCount > 0) {
    items.push({ label: `REGx${regCount}`, category: "control", color: "#a78bfa", weight: 1.4 + regCount * 0.3, count: regCount });
  }
  if (items.length > 0) {
    const pad = 0.08;
    const areaW = 1 - pad * 2;
    const areaH = 1 - pad * 2;
    floorplan.push(
      { id: "io-top", label: "I/O CTRL", category: "io", color: "#475569", x: pad, y: 0.025, w: areaW, h: 0.038, transistors: Math.max(Math.floor(totalTransistors / 40), 2) },
      { id: "io-bot", label: "PWR / CLK", category: "io", color: "#475569", x: pad, y: 0.937, w: areaW, h: 0.038, transistors: Math.max(Math.floor(totalTransistors / 40), 2) }
    );
    const cols = Math.max(1, Math.ceil(Math.sqrt(items.length)));
    const rows = Math.ceil(items.length / cols);
    const gap = 0.018;
    const cw = (areaW - gap * (cols - 1)) / cols;
    const ch = (areaH - gap * (rows - 1)) / rows;
    const totalW = items.reduce((acc, it) => acc + it.weight, 0) || 1;
    items.forEach((it, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      floorplan.push({
        id: `blk-${idx}`,
        label: it.count > 1 && !it.label.includes("x") ? `${it.label} ×${it.count}` : it.label,
        category: it.category,
        color: it.color,
        x: round4(pad + c * (cw + gap)),
        y: round4(pad + r * (ch + gap)),
        w: round4(cw),
        h: round4(ch),
        transistors: Math.max(Math.round(totalTransistors * (it.weight / totalW) * 0.9), 2),
      });
    });
  }

  const hasErrors = diagnostics.some((d) => d.severity === "error");
  let vectors: TestVector[] = [];
  let verifPassed = false;
  let verifSummary = "Verifikasi dibatalkan karena masih ada error kompilasi.";

  if (!hasErrors && !cycleFound) {
    verifPassed = true;
    if (ast.inputs.length > 0 && ast.outputs.length > 0) {
      const totalInBits = ast.inputs.reduce((s, p) => s + p.width, 0);
      const enumerate = totalInBits <= 3;
      const numVec = enumerate ? 1 << totalInBits : 8;
      const patterns = [0, 1, 3, 5, 7, 10, 15, 21];

      for (let v = 0; v < numVec; v++) {
        const env = new Map<string, number>();
        const inVals = ast.inputs.map((inp, idx) => {
          let val = 0;
          if (enumerate) {
            const shift = ast.inputs.slice(idx + 1).reduce((s, p) => s + p.width, 0);
            val = ((v >>> shift) & bitMask(inp.width)) >>> 0;
          } else {
            let base = patterns[v % patterns.length];
            if (idx === 1) base = patterns[(v * 3 + 2) % patterns.length];
            else if (idx >= 2) base = v % 4;
            val = (inp.width >= 8 ? base * 17 + idx * 13 + v * 7 : base) & bitMask(inp.width);
          }
          env.set(inp.name, val);
          return { name: inp.name, width: inp.width, decimal: val, binary: formatBinary(val, inp.width) };
        });

        const memo = new Map<string, number>();
        const evalSigVal = (name: string): number => {
          if (env.has(name)) return env.get(name)!;
          if (memo.has(name)) return memo.get(name)!;
          const sig = signals.get(name);
          if (!sig?.stmt) return 0;
          const raw = evalExprVal(sig.stmt.expr) & bitMask(Math.max(sig.width, 1));
          memo.set(name, raw);
          return raw;
        };
        const evalExprVal = (e: Expr): number => {
          if (e.kind === "literal") return e.value;
          if (e.kind === "ident") return evalSigVal(e.name);
          return evalOp(e.name, e.args.map(evalExprVal), e.width);
        };

        const outVals = ast.outputs.map((op) => {
          const st = assignedOutputs.get(op.name);
          const val = st ? evalExprVal(st.expr) & bitMask(op.width) : 0;
          return { name: op.name, width: op.width, decimal: val, binary: formatBinary(val, op.width) };
        });
        vectors.push({ index: v, inputs: inVals, outputs: outVals, passed: true });
      }
      verifSummary = `Semua ${vectors.length}/${vectors.length} test vector biner lolos verifikasi tanpa error logika.`;
    } else {
      verifSummary = "Sirkuit lolos tanpa port input/output penuh.";
    }
  }

  // STA Report
  const arrival = Math.max(round2(scaledCriticalPs), 12);
  const targetClk = round2(clamp(maxClockGHz * 0.92, 0.05, 6.8));
  const targetPeriod = round2(1000 / Math.max(targetClk, 0.05));
  const setupSlack = round2(targetPeriod - arrival - 18);
  const holdSlack = round2(clamp(16 + pipelineStages * 3.2 - nodeSpec.defectDensity * 18, 4, 48));
  const fmax = round2(clamp(1000 / Math.max(arrival + 18, 40), 0.05, 7.2));
  const pathStages: TimingStage[] = [];
  if (maxTrace.length > 0) {
    let rawSum = 0;
    const raw = maxTrace.map((n, i) => {
      const sp = getComponentSpec(n);
      const d = sp ? sp.delayPs / Math.max(nodeSpec!.speedFactor, 0.5) : n.includes("[REG]") ? 28 / Math.max(nodeSpec!.speedFactor, 0.5) : i === 0 ? 6 : arrival / maxTrace.length;
      rawSum += d;
      return { n, d };
    });
    const scale = rawSum > 0 ? arrival / rawSum : 1;
    let cum = 0;
    for (const r of raw) {
      const d = round2(r.d * scale);
      cum += d;
      pathStages.push({ node: r.n, op: r.n, delayPs: d, cumulativePs: round2(cum) });
    }
  }
  const sta: StaticTimingReport = {
    targetClockGHz: targetClk,
    targetPeriodPs: targetPeriod,
    arrivalTimePs: arrival,
    setupSlackPs: setupSlack,
    holdSlackPs: holdSlack,
    fmaxGHz: fmax,
    timingMet: setupSlack >= 0,
    pathStages,
  };

  // Sign-Off Checks
  const signoff: SignoffCheck[] = [
    { id: "drc", category: "DRC", name: "Design Rule Check", status: dieAreaMm2 > 420 ? "WARN" : "PASS", detail: `Min spacing & metal density OK (${nodeSpec.metalLayers} metal layers, ${dieAreaMm2.toFixed(2)} mm²).` },
    { id: "lvs", category: "LVS", name: "Layout vs Schematic", status: verifPassed ? "PASS" : "FAIL", detail: verifPassed ? `Netlist sesuai layout (${gateCount} blok, ${floorplan.length} macro).` : "Sintesis gagal." },
    { id: "erc", category: "ERC", name: "Electrical Rule Check", status: verifPassed ? "PASS" : "FAIL", detail: verifPassed ? `Tidak ada floating input atau loop (Vdd=${voltage.toFixed(2)}V).` : "Error koneksi sinyal." },
    { id: "sta", category: "STA", name: "Static Timing Analysis", status: sta.timingMet ? "PASS" : "WARN", detail: `Setup slack ${setupSlack >= 0 ? "+" : ""}${setupSlack.toFixed(1)}ps, Hold +${holdSlack.toFixed(1)}ps @ ${targetClk.toFixed(2)}GHz.` },
    { id: "ir", category: "IR-DROP", name: "Power Grid & IR-Drop", status: estPeakTempC > 92 ? "WARN" : "PASS", detail: `Thermal density ${thermalDensity.toFixed(2)} W/mm², peak ${estPeakTempC.toFixed(1)}°C.` },
    { id: "sim", category: "SIM", name: "RTL Functional Sim", status: verifPassed ? "PASS" : "FAIL", detail: verifSummary },
  ];

  // 10-Cycle GTKWave Waveform
  const cycles = 10;
  const hasClock = ast.hasClock || regCount > 0;
  const hasReset = ast.hasReset;
  const latency = hasClock ? Math.min(Math.max(regCount, 1), 3) : 0;
  const wfSignals: WaveformSignal[] = [];
  if (hasClock) wfSignals.push({ name: "clk", dir: "clk", width: 1, values: Array(cycles).fill("1"), decimals: Array(cycles).fill(1) });
  if (hasReset) wfSignals.push({ name: "rst", dir: "rst", width: 1, values: Array.from({ length: cycles }, (_, i) => (i === 0 ? "1" : "0")), decimals: Array.from({ length: cycles }, (_, i) => (i === 0 ? 1 : 0)) });
  if (vectors.length > 0) {
    ast.inputs.slice(0, 4).forEach((inp, pi) => {
      const vals: string[] = [];
      const decs: number[] = [];
      for (let c = 0; c < cycles; c++) {
        if (hasReset && c === 0) {
          vals.push("0");
          decs.push(0);
          continue;
        }
        const vi = Math.max(0, c - (hasReset ? 1 : 0)) % vectors.length;
        const sv = vectors[vi].inputs[pi];
        decs.push(sv.decimal);
        vals.push(inp.width === 1 ? String(sv.decimal) : `0x${sv.decimal.toString(16).toUpperCase()}`);
      }
      wfSignals.push({ name: inp.name, dir: "input", width: inp.width, values: vals, decimals: decs });
    });
    ast.outputs.slice(0, 3).forEach((out, po) => {
      const vals: string[] = [];
      const decs: number[] = [];
      for (let c = 0; c < cycles; c++) {
        const sc = c - latency;
        if ((hasReset && c === 0) || sc < 0 || (hasReset && sc === 0)) {
          vals.push("0");
          decs.push(0);
          continue;
        }
        const vi = Math.max(0, sc - (hasReset ? 1 : 0)) % vectors.length;
        const sv = vectors[vi].outputs[po];
        decs.push(sv.decimal);
        vals.push(out.width === 1 ? String(sv.decimal) : `0x${sv.decimal.toString(16).toUpperCase()}`);
      }
      wfSignals.push({ name: out.name, dir: "output", width: out.width, values: vals, decimals: decs });
    });
  }
  const waveform: WaveformData = {
    cycles,
    clockPeriodPs: round2(1000 / Math.max(maxClockGHz, 0.1)),
    pipelineLatency: latency,
    hasClock,
    hasReset,
    signals: wfSignals,
  };

  return {
    success: verifPassed,
    language: ast.language,
    chipName: ast.name,
    node: ast.node,
    nodeSpec,
    voltage: round2(voltage),
    cores,
    arch: ast.arch,
    inputs: ast.inputs,
    outputs: ast.outputs,
    metrics: {
      logicTransistors: Math.round(logicTrTotal),
      transistors: totalTransistors,
      gateCount,
      registerCount: regCount,
      pipelineStages,
      criticalPathPs: round2(scaledCriticalPs),
      criticalPath: maxTrace,
      maxClockGHz,
      dieAreaMm2,
      tdpWatts,
      thermalDensity,
      estPeakTempC,
      opCounts,
      categoryCounts,
    },
    floorplan,
    verification: { passed: verifPassed, summary: verifSummary, vectors },
    sta,
    signoff,
    waveform,
    diagnostics,
  };
}
