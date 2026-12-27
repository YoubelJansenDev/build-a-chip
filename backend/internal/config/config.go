package config

import (
	"os"
	"strings"
)

// Config holds runtime configuration for the SiliconForge API server.
type Config struct {
	Port         string
	DatabaseURL  string
	CORSOrigin   string
	FallbackPath string
}

// Load reads environment variables with sensible local defaults.
func Load() Config {
	port := strings.TrimSpace(os.Getenv("PORT"))
	if port == "" {
		port = "8080"
	}

	dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dbURL == "" {
		dbURL = "postgres://postgres:postgres@localhost:5432/chipmaker?sslmode=disable"
	}

	corsOrigin := strings.TrimSpace(os.Getenv("CORS_ORIGIN"))
	if corsOrigin == "" {
		corsOrigin = "*"
	}

	fallbackPath := strings.TrimSpace(os.Getenv("FALLBACK_PATH"))
	if fallbackPath == "" {
		fallbackPath = "data/store.json"
	}

	return Config{
		Port:         port,
		DatabaseURL:  dbURL,
		CORSOrigin:   corsOrigin,
		FallbackPath: fallbackPath,
	}
}
