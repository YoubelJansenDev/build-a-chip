package main

import (
	"context"
	"log"
	"net/http"
	"time"

	"chip-maker/backend/internal/api"
	"chip-maker/backend/internal/config"
	"chip-maker/backend/internal/db"
)

func main() {
	cfg := config.Load()
	ctx := context.Background()

	var store db.Store
	pgStore, err := db.NewPostgresStore(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Printf("[DB] PostgreSQL belum tersedia (%v). Beralih otomatis ke local JSON fallback: %s", err, cfg.FallbackPath)
		jsonStore, jErr := db.NewJSONStore(cfg.FallbackPath)
		if jErr != nil {
			log.Fatalf("[DB] Gagal membuat local fallback store: %v", jErr)
		}
		store = jsonStore
	} else {
		log.Printf("[DB] Terhubung ke PostgreSQL berhasil (schema siap).")
		store = pgStore
	}
	defer store.Close()

	router := api.NewRouter(store, cfg.CORSOrigin)
	srv := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      router,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	log.Printf("[SiliconForge] Backend Go berjalan di http://localhost:%s (storage=%s)", cfg.Port, store.Mode())
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("server error: %v", err)
	}
}
