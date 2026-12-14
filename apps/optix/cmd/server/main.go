package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"optix/handlers"
	"optix/utils"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "5001"
	}

	// Read Redis configuration
	redisURL := os.Getenv("REDIS_URL")
	if redisURL == "" {
		redisURL = "redis://localhost:6379"
	}

	// Listen for SIGINT/SIGTERM so active workers finish their current job before exit
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	log.Println("[Main] Starting Optix background media extraction worker pool...")
	waitWorkers := utils.StartWorkerPool(ctx, redisURL, 2)

	app := gin.Default()
	app.SetTrustedProxies(nil) // Trust no external proxy headers

	// Allow requests from the Vite dev server and any localhost origin.
	// In production, restrict AllowOrigins to your actual frontend domain.
	app.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:5173", "http://localhost:3000", "https://aset.elitedev.space", "https://aset-optix.elitedev.space"},
		AllowMethods:     []string{"GET", "POST", "OPTIONS"},
		AllowHeaders:     []string{"Content-Type", "Authorization"},
		AllowCredentials: true,
	}))

	app.GET("/", handlers.Hello)
	app.POST("/compress", handlers.CompressImage)

	srv := &http.Server{
		Addr:    ":" + port,
		Handler: app,
	}

	go func() {
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("[Main] HTTP server error: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("[Main] Shutdown signal received, waiting for HTTP server and active workers...")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("[Main] HTTP server forced shutdown: %v", err)
	}

	waitWorkers()
	log.Println("[Main] Graceful shutdown complete.")
}
