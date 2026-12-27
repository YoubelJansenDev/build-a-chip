package api

import (
	"net/http"

	"chip-maker/backend/internal/db"
)

// NewRouter creates the HTTP handler with all API routes and CORS middleware.
func NewRouter(store db.Store, corsOrigin string) http.Handler {
	srv := NewServer(store)
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/health", srv.handleHealth)
	mux.HandleFunc("GET /api/presets", srv.handlePresets)
	mux.HandleFunc("POST /api/compile", srv.handleCompile)
	mux.HandleFunc("POST /api/chips", srv.handleCreateChip)
	mux.HandleFunc("GET /api/chips", srv.handleListChips)
	mux.HandleFunc("GET /api/chips/{id}", srv.handleGetChip)
	mux.HandleFunc("DELETE /api/chips/{id}", srv.handleDeleteChip)
	mux.HandleFunc("POST /api/chips/{id}/benchmark", srv.handleRunBenchmark)

	return withCORS(mux, corsOrigin)
}

func withCORS(next http.Handler, origin string) http.Handler {
	if origin == "" {
		origin = "*"
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
