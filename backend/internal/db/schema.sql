CREATE TABLE IF NOT EXISTS chips (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  serial_code TEXT NOT NULL,
  process_node TEXT NOT NULL,
  voltage DOUBLE PRECISION NOT NULL,
  cores INTEGER NOT NULL,
  arch TEXT NOT NULL,
  source_code TEXT NOT NULL,
  compile_json JSONB NOT NULL,
  fabrication_json JSONB NOT NULL,
  overall_score INTEGER NOT NULL DEFAULT 0,
  grade TEXT NOT NULL DEFAULT 'N/A',
  scores_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS benchmark_runs (
  id TEXT PRIMARY KEY,
  chip_id TEXT NOT NULL REFERENCES chips(id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  score INTEGER NOT NULL,
  grade TEXT NOT NULL,
  result_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chips_overall_score ON chips (overall_score DESC);
CREATE INDEX IF NOT EXISTS idx_chips_node ON chips (process_node);
CREATE INDEX IF NOT EXISTS idx_benchmark_runs_chip_id ON benchmark_runs (chip_id);
