#!/bin/bash
# ============================================
#   LIVECHAT AI MULTI-TENANT — AUTO INSTALLER (IP + PORT)
#   Tanpa domain, tanpa SSL
# ============================================

set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'

clear
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}   LIVECHAT AI MULTI-TENANT — INSTALLER IP  ${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""

if [ "$EUID" -ne 0 ]; then
  echo -e "${RED}❌ Jalankan sebagai root: sudo bash install-ip.sh${NC}"
  exit 1
fi

# Auto-detect IP publik
SERVER_IP=$(curl -s ifconfig.me)
if [ -z "$SERVER_IP" ]; then
  read -p "🌐 IP publik VPS: " SERVER_IP
fi
echo -e "${GREEN}✅ IP publik: $SERVER_IP${NC}"
echo ""

read -p "🔑 OpenAI API Key (kosongkan kalau belum ada): " OPENAI_API_KEY

DB_PASSWORD=$(openssl rand -base64 24 | tr -d '/+=' | head -c 24)
JWT_SECRET=$(openssl rand -hex 32)

echo ""
echo -e "${BLUE}  KONFIRMASI${NC}"
echo "  IP Publik:   $SERVER_IP"
echo "  API/Widget:  http://$SERVER_IP"
echo "  Admin Panel: http://$SERVER_IP:8080"
echo ""
read -p "Lanjutkan? (y/n): " CONFIRM
[ "$CONFIRM" != "y" ] && [ "$CONFIRM" != "Y" ] && echo "Dibatalkan." && exit 0

echo ""
echo -e "${GREEN}🚀 Mulai install...${NC}"

echo -e "${YELLOW}[1/12] Update system...${NC}"
apt update -qq
apt install -y -qq curl wget git unzip nano ufw openssl

echo -e "${YELLOW}[2/12] Install Node.js 20...${NC}"
if ! command -v node &> /dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash - > /dev/null 2>&1
  apt install -y -qq nodejs
fi
echo "   Node: $(node -v)"

echo -e "${YELLOW}[3/12] Install PostgreSQL...${NC}"
apt install -y -qq postgresql postgresql-contrib
systemctl enable postgresql > /dev/null 2>&1
systemctl start postgresql

sudo -u postgres psql > /dev/null 2>&1 <<SQL
DROP DATABASE IF EXISTS livechat;
DROP USER IF EXISTS livechat_user;
CREATE DATABASE livechat;
CREATE USER livechat_user WITH PASSWORD '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON DATABASE livechat TO livechat_user;
ALTER DATABASE livechat OWNER TO livechat_user;
ALTER USER livechat_user CREATEDB;
SQL
echo -e "${GREEN}   ✅ PostgreSQL ready${NC}"

echo -e "${YELLOW}[4/12] Install Redis...${NC}"
apt install -y -qq redis-server
systemctl enable redis-server > /dev/null 2>&1
systemctl start redis-server

echo -e "${YELLOW}[5/12] Install Nginx...${NC}"
apt install -y -qq nginx
systemctl enable nginx > /dev/null 2>&1
systemctl start nginx

echo -e "${YELLOW}[6/12] Install PM2...${NC}"
npm install -g pm2 > /dev/null 2>&1

echo -e "${YELLOW}[7/12] Copy project...${NC}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mkdir -p /var/www/livechat
cp -r "$SCRIPT_DIR/backend" /var/www/livechat/
cp -r "$SCRIPT_DIR/widget" /var/www/livechat/
cp -r "$SCRIPT_DIR/admin-panel" /var/www/livechat/

echo -e "${YELLOW}[8/12] Setup backend...${NC}"
cd /var/www/livechat/backend
npm install --silent

cat > .env <<EOF
PORT=3000
NODE_ENV=production
DATABASE_URL="postgresql://livechat_user:$DB_PASSWORD@localhost:5432/livechat"
JWT_SECRET="$JWT_SECRET"
OPENAI_API_KEY="$OPENAI_API_KEY"
OPENAI_MODEL="gpt-4o-mini"
CORS_ORIGINS="*"
EOF

npx prisma migrate deploy > /dev/null 2>&1
npx prisma generate > /dev/null 2>&1

mkdir -p /var/www/livechat/uploads/avatars
chmod 755 /var/www/livechat/uploads /var/www/livechat/uploads/avatars

echo -e "${YELLOW}[9/12] Bikin super user...${NC}"
SUPER_PASSWORD=$(openssl rand -base64 12 | tr -d '/+=' | head -c 14)

cat > prisma/seed-super.js <<'SEOF'
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
const prisma = new PrismaClient();
async function main() {
  const email = 'admin@akunmain.com';
  const password = process.env.SUPER_PASSWORD;
  const hash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash: hash },
    create: { email, passwordHash: hash, name: 'Super Admin', role: 'super' },
  });
  console.log('✅ Super user:', email);
}
main().finally(() => prisma.$disconnect());
SEOF

SUPER_PASSWORD="$SUPER_PASSWORD" node prisma/seed-super.js > /dev/null 2>&1

echo -e "${YELLOW}[10/12] Start backend...${NC}"
pm2 delete livechat-backend > /dev/null 2>&1 || true
pm2 start src/server.js --name livechat-backend > /dev/null 2>&1
pm2 save > /dev/null 2>&1
pm2 startup systemd -u root --hp /root > /dev/null 2>&1 || true

echo -e "${YELLOW}[11/12] Setup Nginx...${NC}"

cat > /etc/nginx/sites-available/livechat-ip <<EOF
server {
    listen 80 default_server;
    listen [::]:80 default_server;

    location /widget.js {
        alias /var/www/livechat/widget/widget.js;
        add_header Cache-Control "public, max-age=3600";
    }
    location /test {
        alias /var/www/livechat/widget/test;
        index index.html;
    }
    location /uploads {
        alias /var/www/livechat/uploads;
    }
    location /api {
        proxy_pass http://127.0.0.1:3000/api;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
    location /health {
        proxy_pass http://127.0.0.1:3000/health;
        proxy_set_header Host \$host;
    }
    location / {
        return 404;
    }
}

server {
    listen 8080;
    server_name _;
    root /var/www/livechat/admin-panel;
    index index.html;
    location / {
        try_files \$uri \$uri/ =404;
    }
}
EOF

ln -sf /etc/nginx/sites-available/livechat-ip /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t > /dev/null 2>&1
systemctl reload nginx

echo -e "${YELLOW}[12/12] Firewall...${NC}"
ufw allow 22 > /dev/null 2>&1
ufw allow 80 > /dev/null 2>&1
ufw allow 8080 > /dev/null 2>&1
ufw --force enable > /dev/null 2>&1

# ============ SYSTEMD TIMER ============
cat > /etc/systemd/system/livechat-autoclose.service <<EOF
[Unit]
Description=Livechat Auto Close Idle Sessions
After=network.target postgresql.service
[Service]
Type=oneshot
WorkingDirectory=/var/www/livechat/backend
ExecStart=/usr/bin/node scripts/autoClose.js
User=root
EOF

cat > /etc/systemd/system/livechat-autoclose.timer <<EOF
[Unit]
Description=Run auto-close every 30s
[Timer]
OnBootSec=1min
OnUnitActiveSec=30s
[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload > /dev/null 2>&1
systemctl enable livechat-autoclose.timer > /dev/null 2>&1
systemctl start livechat-autoclose.timer > /dev/null 2>&1

echo ""
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}     ✅ INSTALASI SELESAI!${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo -e "${BLUE}🌐 URL:${NC}"
echo "   Widget/API:  http://$SERVER_IP"
echo "   Admin Panel: http://$SERVER_IP:8080"
echo "   Health:      http://$SERVER_IP/health"
echo ""
echo -e "${BLUE}🔐 Login Super Admin:${NC}"
echo "   Email:    admin@akunmain.com"
echo "   Password: $SUPER_PASSWORD"
echo -e "   ${RED}⚠️  GANTI PASSWORD SETELAH LOGIN!${NC}"
echo ""
echo -e "${BLUE}🔧 Command:${NC}"
echo "   pm2 status                    — cek backend"
echo "   pm2 logs livechat-backend     — lihat log"
echo "   pm2 restart livechat-backend  — restart"
echo ""
