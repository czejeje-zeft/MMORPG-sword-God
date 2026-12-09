# Multi-stage ultra-lean production Dockerfile for Sword God Online (v2) Go Authoritative Server
# Runs smoothly on a 2 vCPU / 2 GB RAM VPS (< 250 MB RAM footprint)

FROM golang:1.24-alpine AS builder
WORKDIR /app
COPY server/go.mod server/go.sum ./
RUN GOTOOLCHAIN=local go mod download
COPY server/ ./
RUN CGO_ENABLED=0 GOTOOLCHAIN=local go build -trimpath -ldflags="-s -w" -o /sgo-server ./cmd/sgo-server

FROM alpine:3.20
RUN apk add --no-cache ca-certificates tzdata && adduser -D -H sgo
WORKDIR /srv/sgo
COPY --from=builder /sgo-server /usr/local/bin/sgo-server
RUN mkdir -p /srv/sgo/data && chown -R sgo:sgo /srv/sgo
USER sgo
EXPOSE 7777
ENV SGO_ADDR=":7777"
ENV SGO_DB_DSN="/srv/sgo/data/sgo_world.db"
ENTRYPOINT ["/usr/local/bin/sgo-server"]
