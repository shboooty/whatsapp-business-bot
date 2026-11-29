#!/usr/bin/env bash
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Run this installer with sudo: sudo bash install.sh" >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl git docker.io docker-compose-plugin
systemctl enable --now docker

APP_DIR="/opt/whatsapp-business-bot"
REPO="https://github.com/shboooty/whatsapp-business-bot.git"

if [[ -d "$APP_DIR/.git" ]]; then
  git -C "$APP_DIR" reset --hard
  git -C "$APP_DIR" pull --ff-only
else
  rm -rf "$APP_DIR"
  git clone "$REPO" "$APP_DIR"
fi

cd "$APP_DIR"

read -r -p "Domain name (for example bot.example.com): " DOMAIN
read -r -p "Meta Verify Token: " VERIFY_TOKEN
read -r -p "WhatsApp Access Token: " WHATSAPP_TOKEN
read -r -p "Meta Phone Number ID: " PHONE_NUMBER_ID

cat > .env <<EOF
PORT=3000
NODE_ENV=production
VERIFY_TOKEN=$VERIFY_TOKEN
WHATSAPP_TOKEN=$WHATSAPP_TOKEN
PHONE_NUMBER_ID=$PHONE_NUMBER_ID
DEFAULT_LANGUAGE=ar
WEBHOOK_PATH=/webhooks/whatsapp
DATABASE_URL=/data/bot.db
EOF
chmod 600 .env

cat > Caddyfile <<EOF
$DOMAIN {
  reverse_proxy bot:3000
}
EOF

cat > compose.caddy.yml <<'EOF'
services:
  bot:
    build: .
    restart: unless-stopped
    env_file:
      - .env
    volumes:
      - bot-data:/data

  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
      - caddy-config:/config
    depends_on:
      - bot

volumes:
  bot-data:
  caddy-data:
  caddy-config:
EOF

docker compose -f compose.caddy.yml up -d --build

cat <<EOF

Installation complete.
Health: https://$DOMAIN/health
Webhook: https://$DOMAIN/webhooks/whatsapp
Verify Token: the value you entered

Check status:
  docker compose -f $APP_DIR/compose.caddy.yml ps

View logs:
  docker compose -f $APP_DIR/compose.caddy.yml logs -f bot
EOF
