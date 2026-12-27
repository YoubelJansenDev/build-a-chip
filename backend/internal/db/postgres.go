package db

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"chip-maker/backend/internal/sim"
)

//go:embed schema.sql
var schemaSQL string

// PostgresStore implements Store backed by PostgreSQL using pgxpool.
type PostgresStore struct {
	pool *pgxpool.Pool
}

// NewPostgresStore connects to PostgreSQL, verifies reachability, and applies schema.sql.
func NewPostgresStore(ctx context.Context, databaseURL string) (*PostgresStore, error) {
	cfg, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("parse postgres url: %w", err)
	}
	cfg.MaxConns = 10
	cfg.MinConns = 1

	connectCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	pool, err := pgxpool.NewWithConfig(connectCtx, cfg)
	if err != nil {
		return nil, fmt.Errorf("connect postgres: %w", err)
	}
	if err := pool.Ping(connectCtx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("ping postgres: %w", err)
	}
	if _, err := pool.Exec(connectCtx, schemaSQL); err != nil {
		pool.Close()
		return nil, fmt.Errorf("apply schema: %w", err)
	}
	return &PostgresStore{pool: pool}, nil
}

func (s *PostgresStore) Mode() string { return "postgres" }
func (s *PostgresStore) Close()       { s.pool.Close() }

func (s *PostgresStore) SaveChip(ctx context.Context, chip ChipRecord) (ChipRecord, error) {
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

	compileJSON, err := json.Marshal(chip.Compile)
	if err != nil {
		return ChipRecord{}, err
	}
	fabJSON, err := json.Marshal(chip.Fabrication)
	if err != nil {
		return ChipRecord{}, err
	}
	scoresJSON, err := json.Marshal(chip.Scores)
	if err != nil {
		return ChipRecord{}, err
	}

	_, err = s.pool.Exec(ctx, `
		INSERT INTO chips (
			id, name, serial_code, process_node, voltage, cores, arch,
			source_code, compile_json, fabrication_json, overall_score, grade, scores_json,
			created_at, updated_at
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
		ON CONFLICT (id) DO UPDATE SET
			name = EXCLUDED.name,
			process_node = EXCLUDED.process_node,
			voltage = EXCLUDED.voltage,
			cores = EXCLUDED.cores,
			arch = EXCLUDED.arch,
			source_code = EXCLUDED.source_code,
			compile_json = EXCLUDED.compile_json,
			fabrication_json = EXCLUDED.fabrication_json,
			overall_score = EXCLUDED.overall_score,
			grade = EXCLUDED.grade,
			scores_json = EXCLUDED.scores_json,
			updated_at = EXCLUDED.updated_at
	`, chip.ID, chip.Name, chip.SerialCode, chip.ProcessNode, chip.Voltage, chip.Cores, chip.Arch,
		chip.SourceCode, compileJSON, fabJSON, chip.OverallScore, chip.Grade, scoresJSON,
		chip.CreatedAt, chip.UpdatedAt)
	if err != nil {
		return ChipRecord{}, err
	}
	return chip, nil
}

func (s *PostgresStore) ListChips(ctx context.Context) ([]ChipRecord, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, name, serial_code, process_node, voltage, cores, arch,
		       source_code, compile_json, fabrication_json, overall_score, grade, scores_json,
		       created_at, updated_at
		FROM chips
		ORDER BY overall_score DESC, created_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []ChipRecord
	for rows.Next() {
		rec, err := scanChip(rows)
		if err != nil {
			return nil, err
		}
		list = append(list, rec)
	}
	if list == nil {
		list = []ChipRecord{}
	}
	return list, rows.Err()
}

func (s *PostgresStore) GetChip(ctx context.Context, id string) (ChipRecord, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, name, serial_code, process_node, voltage, cores, arch,
		       source_code, compile_json, fabrication_json, overall_score, grade, scores_json,
		       created_at, updated_at
		FROM chips WHERE id = $1
	`, id)
	rec, err := scanChip(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ChipRecord{}, ErrNotFound
		}
		return ChipRecord{}, err
	}

	bRows, err := s.pool.Query(ctx, `
		SELECT mode, result_json FROM benchmark_runs
		WHERE chip_id = $1
		ORDER BY created_at ASC
	`, id)
	if err == nil {
		defer bRows.Close()
		for bRows.Next() {
			var mode string
			var raw []byte
			if err := bRows.Scan(&mode, &raw); err == nil {
				var br sim.BenchmarkResult
				if json.Unmarshal(raw, &br) == nil {
					rec.Benchmarks[mode] = br
				}
			}
		}
	}
	return rec, nil
}

func (s *PostgresStore) DeleteChip(ctx context.Context, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM chips WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *PostgresStore) SaveBenchmark(ctx context.Context, chipID string, run BenchmarkRunRecord, overall int, grade string, scores map[string]int) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	resJSON, err := json.Marshal(run.Result)
	if err != nil {
		return err
	}
	scoresJSON, err := json.Marshal(scores)
	if err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `
		INSERT INTO benchmark_runs (id, chip_id, mode, score, grade, result_json, created_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7)
	`, run.ID, chipID, run.Mode, run.Score, run.Grade, resJSON, run.CreatedAt); err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `
		UPDATE chips SET overall_score = $2, grade = $3, scores_json = $4, updated_at = $5
		WHERE id = $1
	`, chipID, overall, grade, scoresJSON, time.Now().UTC()); err != nil {
		return err
	}

	return tx.Commit(ctx)
}

type scanner interface {
	Scan(dest ...any) error
}

func scanChip(s scanner) (ChipRecord, error) {
	var rec ChipRecord
	var compileRaw, fabRaw, scoresRaw []byte
	err := s.Scan(
		&rec.ID, &rec.Name, &rec.SerialCode, &rec.ProcessNode,
		&rec.Voltage, &rec.Cores, &rec.Arch, &rec.SourceCode,
		&compileRaw, &fabRaw, &rec.OverallScore, &rec.Grade, &scoresRaw,
		&rec.CreatedAt, &rec.UpdatedAt,
	)
	if err != nil {
		return ChipRecord{}, err
	}
	_ = json.Unmarshal(compileRaw, &rec.Compile)
	_ = json.Unmarshal(fabRaw, &rec.Fabrication)
	_ = json.Unmarshal(scoresRaw, &rec.Scores)
	if rec.Scores == nil {
		rec.Scores = map[string]int{}
	}
	rec.Benchmarks = map[string]sim.BenchmarkResult{}
	return rec, nil
}
