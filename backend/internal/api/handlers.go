package api

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"chip-maker/backend/internal/db"
	"chip-maker/backend/internal/hdl"
	"chip-maker/backend/internal/sim"
)

// Server bundles HTTP handlers with the persistence store.
type Server struct {
	store db.Store
}

// NewServer constructs a Server instance.
func NewServer(store db.Store) *Server {
	return &Server{store: store}
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func newID(prefix string) string {
	var b [6]byte
	_, _ = rand.Read(b[:])
	return prefix + "-" + hex.EncodeToString(b[:])
}

func (s *Server) handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":      "ok",
		"service":     "SiliconForge Go Engine",
		"storageMode": s.store.Mode(),
		"time":        time.Now().UTC().Format(time.RFC3339),
	})
}

func (s *Server) handlePresets(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"presets":                 hdl.Presets,
		"nodeSpecs":               hdl.NodeSpecs,
		"componentCatalog":        hdl.ComponentCatalog,
		"aiManualMarkdown":        hdl.AiManualMarkdown,
		"aiManualVerilogMarkdown": hdl.AiManualVerilogMarkdown,
	})
}

func (s *Server) handleCompile(w http.ResponseWriter, r *http.Request) {
	var req struct {
		SourceCode string `json:"sourceCode"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "Request JSON tidak valid.")
		return
	}
	res := hdl.Compile(req.SourceCode)
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleCreateChip(w http.ResponseWriter, r *http.Request) {
	var req struct {
		SourceCode string `json:"sourceCode"`
		Name       string `json:"name,omitempty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "Request JSON tidak valid.")
		return
	}
	compiled := hdl.Compile(req.SourceCode)
	if !compiled.Success {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]any{
			"error":   "Kode SiliconHDL masih memiliki error. Perbaiki dulu sebelum fabrikasi EUV.",
			"compile": compiled,
		})
		return
	}
	if strings.TrimSpace(req.Name) != "" {
		compiled.ChipName = strings.TrimSpace(req.Name)
	}

	fab := sim.Fabricate(compiled, req.SourceCode)

	record := db.ChipRecord{
		ID:           newID("chip"),
		Name:         compiled.ChipName,
		SerialCode:   fab.SerialCode,
		ProcessNode:  compiled.Node,
		Voltage:      compiled.Voltage,
		Cores:        compiled.Cores,
		Arch:         compiled.Arch,
		SourceCode:   req.SourceCode,
		Compile:      compiled,
		Fabrication:  fab,
		OverallScore: 0,
		Grade:        "N/A",
		Scores:       map[string]int{},
		Benchmarks:   map[string]sim.BenchmarkResult{},
	}

	saved, err := s.store.SaveChip(r.Context(), record)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "Gagal menyimpan chip: "+err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, saved)
}

func (s *Server) handleListChips(w http.ResponseWriter, r *http.Request) {
	list, err := s.store.ListChips(r.Context())
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "Gagal memuat daftar chip: "+err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"chips":       list,
		"storageMode": s.store.Mode(),
	})
}

func (s *Server) handleGetChip(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	chip, err := s.store.GetChip(r.Context(), id)
	if err != nil {
		if errors.Is(err, db.ErrNotFound) {
			writeErr(w, http.StatusNotFound, "Chip tidak ditemukan.")
			return
		}
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, chip)
}

func (s *Server) handleDeleteChip(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := s.store.DeleteChip(r.Context(), id); err != nil {
		if errors.Is(err, db.ErrNotFound) {
			writeErr(w, http.StatusNotFound, "Chip tidak ditemukan.")
			return
		}
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"deleted": true, "id": id})
}

func (s *Server) handleRunBenchmark(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var req struct {
		Mode string `json:"mode"` // "ai_training" | "render_3d" | "gaming" | "compute" | "all"
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		req.Mode = "all"
	}

	chip, err := s.store.GetChip(r.Context(), id)
	if err != nil {
		if errors.Is(err, db.ErrNotFound) {
			writeErr(w, http.StatusNotFound, "Chip tidak ditemukan.")
			return
		}
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	modes := []string{req.Mode}
	if req.Mode == "" || strings.EqualFold(req.Mode, "all") {
		modes = []string{"ai_training", "render_3d", "gaming", "compute"}
	}

	if chip.Scores == nil {
		chip.Scores = map[string]int{}
	}
	if chip.Benchmarks == nil {
		chip.Benchmarks = map[string]sim.BenchmarkResult{}
	}

	results := make([]sim.BenchmarkResult, 0, len(modes))
	for _, m := range modes {
		res := sim.RunBenchmark(m, chip.Compile, chip.Fabrication)
		chip.Scores[res.Mode] = res.Score
		chip.Benchmarks[res.Mode] = res
		overall, grade := sim.ComputeOverall(chip.Scores)
		chip.OverallScore = overall
		chip.Grade = grade

		run := db.BenchmarkRunRecord{
			ID:        newID("run"),
			ChipID:    chip.ID,
			Mode:      res.Mode,
			Score:     res.Score,
			Grade:     res.Grade,
			Result:    res,
			CreatedAt: time.Now().UTC(),
		}
		if err := s.store.SaveBenchmark(r.Context(), chip.ID, run, overall, grade, chip.Scores); err != nil {
			writeErr(w, http.StatusInternalServerError, "Gagal menyimpan hasil benchmark: "+err.Error())
			return
		}
		results = append(results, res)
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"chip":    chip,
		"results": results,
	})
}
