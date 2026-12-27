package db

import (
	"context"
	"errors"
	"time"

	"chip-maker/backend/internal/hdl"
	"chip-maker/backend/internal/sim"
)

// ErrNotFound is returned when a requested chip does not exist.
var ErrNotFound = errors.New("chip not found")

// ChipRecord is the persisted entity representing a fabricated chip design.
type ChipRecord struct {
	ID           string                         `json:"id"`
	Name         string                         `json:"name"`
	SerialCode   string                         `json:"serialCode"`
	ProcessNode  string                         `json:"processNode"`
	Voltage      float64                        `json:"voltage"`
	Cores        int                            `json:"cores"`
	Arch         string                         `json:"arch"`
	SourceCode   string                         `json:"sourceCode"`
	Compile      hdl.CompileResult              `json:"compile"`
	Fabrication  sim.FabricationResult          `json:"fabrication"`
	OverallScore int                            `json:"overallScore"`
	Grade        string                         `json:"grade"`
	Scores       map[string]int                 `json:"scores"`
	Benchmarks   map[string]sim.BenchmarkResult `json:"benchmarks"`
	CreatedAt    time.Time                      `json:"createdAt"`
	UpdatedAt    time.Time                      `json:"updatedAt"`
}

// BenchmarkRunRecord stores one historical benchmark run.
type BenchmarkRunRecord struct {
	ID        string              `json:"id"`
	ChipID    string              `json:"chipId"`
	Mode      string              `json:"mode"`
	Score     int                 `json:"score"`
	Grade     string              `json:"grade"`
	Result    sim.BenchmarkResult `json:"result"`
	CreatedAt time.Time           `json:"createdAt"`
}

// Store abstracts PostgreSQL and local JSON fallback persistence.
type Store interface {
	Mode() string
	Close()
	SaveChip(ctx context.Context, chip ChipRecord) (ChipRecord, error)
	ListChips(ctx context.Context) ([]ChipRecord, error)
	GetChip(ctx context.Context, id string) (ChipRecord, error)
	DeleteChip(ctx context.Context, id string) error
	SaveBenchmark(ctx context.Context, chipID string, run BenchmarkRunRecord, overall int, grade string, scores map[string]int) error
}
