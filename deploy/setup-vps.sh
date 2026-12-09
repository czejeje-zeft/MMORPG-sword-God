#!/usr/bin/env bash
# One-command Ubuntu 24.04 VPS setup for Sword God Online (v2)
# Tested target profiles: Oracle Cloud SG (Free ARM), Biznet Gio NEO Lite SS 2.2, Vultr SG
set -euo pipefail

echo "==> Installing Docker & UFW firewall..."
sudo apt-get update -qq
sudo apt-get install -y -qq docker.io docker-compose-plugin ufw curl

sudo ufw allow 22/tcp
sudo ufw allow 7777/tcp
sudo ufw --force enable

echo "==> Building & launching Sword God Online (v2) Authoritative Server..."
cd "$(dirname "$0")"
sudo docker compose up -d --build

sleep 3
echo "==> Verifying live /health and /metrics endpoints..."
curl -fsS http://127.0.0.1:7777/health && echo ""
curl -fsS http://127.0.0.1:7777/metrics && echo ""
echo "==> Done! Point your Godot 4 Desktop Client to ws://<YOUR_VPS_IP>:7777/ws"
