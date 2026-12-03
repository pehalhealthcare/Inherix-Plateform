#!/usr/bin/env bash
# =========================================================
# INHERIX — One-Click AWS EC2 Deployment Script
# Usage: sudo bash scripts/deploy-aws.sh
# =========================================================

set -e

echo "🚀 Starting INHERIX Production Deployment..."

# 1. Update OS packages
echo "📦 Updating system packages..."
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl build-essential nginx certbot python3-certbot-nginx

# 2. Check Node.js
if ! command -v node &> /dev/null; then
    echo "🟢 Installing Node.js 20 LTS..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt install -y nodejs
fi

# 3. Check PM2
if ! command -v pm2 &> /dev/null; then
    echo "⚡ Installing PM2 globally..."
    sudo npm install -g pm2
fi

# 4. Install dependencies & build
echo "🔨 Building INHERIX Backend & Frontend..."
npm ci
npm run backend:build
npm run build

# 5. Create logs directory
mkdir -p logs

# 6. PM2 Cluster Launch
echo "🚀 Starting applications with PM2..."
pm2 reload ecosystem.config.js --env production || pm2 start ecosystem.config.js --env production
pm2 save

# 7. Configure PM2 Systemd startup
sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u $USER --hp $HOME || true

echo "✅ INHERIX Production Deployment Complete!"
echo "📌 Check status with: pm2 status"
echo "📌 View logs with: pm2 logs"
