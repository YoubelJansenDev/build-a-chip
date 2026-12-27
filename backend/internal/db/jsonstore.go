package db

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"sync"
	"time"

	"chip-maker/backend/internal/sim"
)

type jsonFileData struct {
	Chips map[string]ChipRecord `json:"chips"`
}

// JSONStore is a local disk fallback used when PostgreSQL is not reachable.
type JSONStore struct {
	mu   sync.RWMutex
	path string
	data jsonFileData
}

// NewJSONStore opens or creates a JSON persistence file at path.
func NewJSONStore(path string) (*JSONStore, error) {
	s := &JSONStore{
		path: path,
		data: jsonFileData{
			Chips: map[string]ChipRecord{},
		},
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, err
	}
	raw, err := os.ReadFile(path)
	if err == nil && len(raw) > 0 {
		_ = json.Unmarshal(raw, &s.data)
		if s.data.Chips == nil {
			s.data.Chips = map[string]ChipRecord{}
		}
	}
	return s, nil
}

func (s *JSONStore) Mode() string { return "local_fallback" }
func (s *JSONStore) Close()       {}

func (s *JSONStore) flushLocked() error {
	raw, err := json.MarshalIndent(s.data, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(s.path, raw, 0o644)
}

func (s *JSONStore) SaveChip(_ context.Context, chip ChipRecord) (ChipRecord, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now().UTC()
	if chip.CreatedAt.IsZero() {
		chip.CreatedAt = now
	}
	chip.UpdatedAt = now
	if chip.Scores == nil {
		chip.Scores = map[string]int{}
	}
	if chip.Benchmarks == nil {
		chip.Benchmarks = map[string]sim.BenchmarkResult{}
	}
	s.data.Chips[chip.ID] = chip
	if err := s.flushLocked(); err != nil {
		return ChipRecord{}, err
	}
	return chip, nil
}

func (s *JSONStore) ListChips(_ context.Context) ([]ChipRecord, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	list := make([]ChipRecord, 0, len(s.data.Chips))
	for _, c := range s.data.Chips {
		list = append(list, c)
	}
	sort.Slice(list, func(i, j int) bool {
		if list[i].OverallScore != list[j].OverallScore {
			return list[i].OverallScore > list[j].OverallScore
		}
		return list[i].CreatedAt.After(list[j].CreatedAt)
	})
	return list, nil
}

func (s *JSONStore) GetChip(_ context.Context, id string) (ChipRecord, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	c, ok := s.data.Chips[id]
	if !ok {
		return ChipRecord{}, ErrNotFound
	}
	if c.Scores == nil {
		c.Scores = map[string]int{}
	}
	if c.Benchmarks == nil {
		c.Benchmarks = map[string]sim.BenchmarkResult{}
	}
	return c, nil
}

func (s *JSONStore) DeleteChip(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.data.Chips[id]; !ok {
		return ErrNotFound
	}
	delete(s.data.Chips, id)
	return s.flushLocked()
}

func (s *JSONStore) SaveBenchmark(_ context.Context, chipID string, run BenchmarkRunRecord, overall int, grade string, scores map[string]int) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	c, ok := s.data.Chips[chipID]
	if !ok {
		return ErrNotFound
	}
	if c.Benchmarks == nil {
		c.Benchmarks = map[string]sim.BenchmarkResult{}
	}
	c.Benchmarks[run.Mode] = run.Result
	c.Scores = scores
	c.OverallScore = overall
	c.Grade = grade
	c.UpdatedAt = time.Now().UTC()
	s.data.Chips[chipID] = c
	return s.flushLocked()
}
