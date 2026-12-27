export interface Diagnostic {
  line: number;
  column: number;
  severity: "error" | "warning";
  message: string;
  hint?: string;
}

export interface NodeSpec {
  name: string;
  lithography: string;
  wavelengthNm: number;
  na: number;
  speedFactor: number;
  densityMTrMm2: number;
  nominalVolt: number;
  powerFactor: number;
  defectDensity: number;
  metalLayers: number;
  costPerMm2: number;
  description: string;
}

export interface ComponentSpec {
  op: string;
  category: string;
  minArgs: number;
  maxArgs: number;
  logicTrPerBit: number;
  macroTrScale: number;
  delayPs: number;
  dynamicPowerMw: number;
  color: string;
  bestFor: string;
  description: string;
}

export interface PortDecl {
  name: string;
  dir: "input" | "output";
  width: number;
  line: number;
}

export interface FloorplanBlock {
  id: string;
  label: string;
  category: string;
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
  transistors: number;
}

export interface SignalValue {
  name: string;
  width: number;
  decimal: number;
  binary: string;
}

export interface TestVector {
  index: number;
  inputs: SignalValue[];
  outputs: SignalValue[];
  passed: boolean;
}

export interface VerificationResult {
  passed: boolean;
  summary: string;
  vectors: TestVector[];
}

export interface ChipMetrics {
  logicTransistors: number;
  transistors: number;
  gateCount: number;
  registerCount: number;
  pipelineStages: number;
  criticalPathPs: number;
  criticalPath: string[];
  maxClockGHz: number;
  dieAreaMm2: number;
  tdpWatts: number;
  thermalDensity: number;
  estPeakTempC: number;
  opCounts: Record<string, number>;
  categoryCounts: Record<string, number>;
}

export interface TimingStage {
  node: string;
  op: string;
  delayPs: number;
  cumulativePs: number;
}

export interface StaticTimingReport {
  targetClockGHz: number;
  targetPeriodPs: number;
  arrivalTimePs: number;
  setupSlackPs: number;
  holdSlackPs: number;
  fmaxGHz: number;
  timingMet: boolean;
  pathStages: TimingStage[];
}

export interface SignoffCheck {
  id: string;
  category: "DRC" | "LVS" | "ERC" | "STA" | "IR-DROP" | "SIM" | string;
  name: string;
  status: "PASS" | "WARN" | "FAIL" | string;
  detail: string;
}

export interface WaveformSignal {
  name: string;
  dir: "clk" | "rst" | "input" | "output" | string;
  width: number;
  values: string[];
  decimals: number[];
}

export interface WaveformData {
  cycles: number;
  clockPeriodPs: number;
  pipelineLatency: number;
  hasClock: boolean;
  hasReset: boolean;
  signals: WaveformSignal[];
}

export interface CompileResult {
  success: boolean;
  language?: "siliconhdl" | "verilog" | string;
  chipName: string;
  node: string;
  nodeSpec: NodeSpec;
  voltage: number;
  cores: number;
  arch: string;
  inputs: PortDecl[];
  outputs: PortDecl[];
  metrics: ChipMetrics;
  floorplan: FloorplanBlock[];
  verification: VerificationResult;
  sta?: StaticTimingReport;
  signoff?: SignoffCheck[];
  waveform?: WaveformData;
  diagnostics: Diagnostic[];
}

export interface LithographyStep {
  phase: number;
  name: string;
  description: string;
  durationMs: number;
  wavelengthNm: number;
  na: number;
  doseMjCm2: number;
}

export interface ShmooCell {
  voltageV: number;
  clockGhz: number;
  status: "pass" | "marginal" | "fail_timing" | "fail_thermal" | string;
  estTempC: number;
  estPowerW: number;
  isNominal: boolean;
}

export interface ShmooPlot {
  voltages: number[];
  frequencies: number[];
  grid: ShmooCell[][];
  vminV: number;
  fmaxAtNomGhz: number;
}

export interface ATETestItem {
  code: string;
  name: string;
  status: "PASS" | "WARN" | "FAIL" | string;
  measured: string;
  limit: string;
  durationMs: number;
}

export interface ATEResult {
  overallPass: boolean;
  faultCoveragePct: number;
  iddqMa: number;
  vminV: number;
  shmoo: ShmooPlot;
  tests: ATETestItem[];
}

export interface FabricationResult {
  serialCode: string;
  processNode: string;
  lithographyType: string;
  wavelengthNm: number;
  metalLayers: number;
  yieldPercent: number;
  totalDies: number;
  passingDies: number;
  goldenDies: number;
  defectDies: number;
  binTier: string;
  binQualityFactor: number;
  unitCostUsd: number;
  waferGrid: string[][];
  selectedDieRow: number;
  selectedDieCol: number;
  steps: LithographyStep[];
  ate?: ATEResult;
}

export interface TelemetryPoint {
  step: number;
  clockGhz: number;
  tempC: number;
  powerW: number;
  metricValue: number;
}

export interface BenchmarkResult {
  mode: "ai_training" | "render_3d" | "gaming" | "compute" | string;
  label: string;
  score: number;
  grade: string;
  primaryLabel: string;
  primaryValue: string;
  primaryUnit: string;
  efficiencyScore: number;
  throttled: boolean;
  peakTempC: number;
  avgClockGHz: number;
  avgPowerW: number;
  metrics: Record<string, number>;
  telemetry: TelemetryPoint[];
}

export interface ChipRecord {
  id: string;
  name: string;
  serialCode: string;
  processNode: string;
  voltage: number;
  cores: number;
  arch: string;
  sourceCode: string;
  compile: CompileResult;
  fabrication: FabricationResult;
  overallScore: number;
  grade: string;
  scores: Record<string, number>;
  benchmarks: Record<string, BenchmarkResult>;
  createdAt: string;
  updatedAt: string;
}

export interface Preset {
  id: string;
  language?: "siliconhdl" | "verilog" | string;
  name: string;
  category: string;
  difficulty: string;
  description: string;
  node: string;
  code: string;
}

export interface PresetsResponse {
  presets: Preset[];
  nodeSpecs: NodeSpec[];
  componentCatalog: ComponentSpec[];
  aiManualMarkdown: string;
  aiManualVerilogMarkdown?: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  storageMode: "postgres" | "local_fallback" | string;
  time: string;
}
