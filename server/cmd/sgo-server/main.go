package main

import (
	"context"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	sgoNet "github.com/czejeje-zeft/MMORPG-sword-God/server/internal/net"
)

func main() {
	addr := flag.String("addr", envOr("SGO_ADDR", ":7777"), "HTTP/WebSocket listen address")
	dsn := flag.String("dsn", envOr("SGO_DB_DSN", "data/sgo_world.db"), "SQLite WAL database path")
	flag.Parse()

	if err := os.MkdirAll("data", 0o755); err != nil {
		log.Fatalf("mkdir data: %v", err)
	}

	ctx, cancel := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer cancel()

	gs, err := sgoNet.NewGameServer(ctx, *dsn)
	if err != nil {
		log.Fatalf("boot authoritative server: %v", err)
	}
	defer gs.Close()

	go gs.RunLoop(ctx)

	srv := &http.Server{
		Addr:              *addr,
		Handler:           gs.Handler(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("Sword God Online (v2) Authoritative Server listening on %s | 156 NPCs | %d Monsters | 20 Hz", *addr, gs.Monsters.Count())
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("http serve: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("Shutting down Sword God Online (v2) server cleanly...")
	shutCtx, shutCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer shutCancel()
	_ = srv.Shutdown(shutCtx)
}

func envOr(k, fallback string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return fallback
}
