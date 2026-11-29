# Run on a fresh Ubuntu 22.04/24.04 VPS:

```bash
apt-get update
apt-get install -y curl
curl -fsSL https://raw.githubusercontent.com/shboooty/whatsapp-business-bot/main/install.sh -o install.sh
sudo bash install.sh
```

Before installation:

1. Point the domain DNS A record to the VPS public IP.
2. Open ports 80 and 443.
3. Have the Meta Verify Token, WhatsApp Access Token, and Phone Number ID ready.

The installer creates HTTPS automatically with Caddy.
