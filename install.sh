#!/bin/bash
# ============================================
#   LIVECHAT AI MULTI-TENANT — AUTO INSTALLER
# ============================================
# Support: Ubuntu 22.04 / 24.04 / Debian 12
# Web Server: Nginx atau Apache (pilihan)
# ============================================

set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'

clear
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}   LIVECHAT AI MULTI-TENANT — INSTALLER     ${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""

if [ "$EUID" -ne 0 ]; then
  echo -e "${RED}❌ Jalankan sebagai root: sudo ./install.sh${NC}"
  exit 1
fi

# ============ PILIH WEB SERVER ============
echo -e "${YELLOW}🌐 Pilih Web Server:${NC}"
echo "  1) Nginx  (rekomendasi — ringan, cepat)"
echo "  2) Apache (familiar, banyak modul)"
echo ""
read -p "Pilihan [1/2, default 1]: " WEBSERVER_CHOICE
[ "$WEBSERVER_CHOICE" = "2" ] && WEB_SERVER="apache" || WEB_SERVER="nginx"
echo -e "${GREEN}✅ Web server: $WEB_SERVER${NC}"
echo ""

# ============ INPUT DOMAIN ============
read -p "🌐 Domain chat (mis: chat.domain.com): " DOMAIN_CHAT
[ -z "$DOMAIN_CHAT" ] && echo -e "${RED}❌ Wajib diisi${NC}" && exit 1

read -p "🌐 Domain admin (mis: admin.domain.com): " DOMAIN_ADMIN
[ -z "$DOMAIN_ADMIN" ] && echo -e "${RED}❌ Wajib diisi${NC}" && exit 1

read -p "📧 Email SSL (Let's Encrypt): " EMAIL
[ -z "$EMAIL" ] && EMAIL="admin@$DOMAIN_CHAT"

read -p "🔑 OpenAI API Key (kosongkan kalau belum ada): " OPENAI_API_KEY

# ============ AUTO-GENERATE ============
DB_PASSWORD=$(openssl rand -base64 24 | tr -d '/+=' | head -c 24)
JWT_SECRET=$(openssl rand -hex 32)

echo ""
echo -e "${BLUE}============================================${NC}"
echo -e "${BLUE}  KONFIRMASI${NC}"
echo -e "${BLUE}============================================${NC}"
echo "  Web Server:    $WEB_SERVER"
echo "  Domain Chat:   $DOMAIN_CHAT"
echo "  Domain Admin:  $DOMAIN_ADMIN"
echo "  Email SSL:     $EMAIL"
echo "  OpenAI Key:    ${OPENAI_API_KEY:0:10}..."
echo ""
read -p "Lanjutkan? (y/n): " CONFIRM
[ "$CONFIRM" != "y" ] && [ "$CONFIRM" != "Y" ] && echo "Dibatalkan." && exit 0

echo ""
echo -e "${GREEN}🚀 Mulai install...${NC}"

# ============ 1. UPDATE SYSTEM ============
echo -e "${YELLOW}[1/12] Update system...${NC}"
apt update -qq
apt install -y -qq curl wget git unzip nano ufw openssl dnsutils

# ============ 2. NODE.JS 20 ============
echo -e "${YELLOW}[2/12] Install Node.js 20...${NC}"
if ! command -v node &> /dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash - > /dev/null 2>&1
  apt install -y -qq nodejs
fi
echo "   Node: $(node -v)"

# ============ 3. POSTGRESQL ============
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

# ============ 4. REDIS ============
echo -e "${YELLOW}[4/12] Install Redis...${NC}"
apt install -y -qq redis-server
systemctl enable redis-server > /dev/null 2>&1
systemctl start redis-server

# ============ 5. WEB SERVER ============
if [ "$WEB_SERVER" = "apache" ]; then
  echo -e "${YELLOW}[5/12] Install Apache + Certbot...${NC}"
  apt install -y -qq apache2 certbot python3-certbot-apache
  a2enmod proxy proxy_http headers rewrite ssl remoteip > /dev/null 2>&1
  systemctl enable apache2 > /dev/null 2>&1
  systemctl start apache2
else
  echo -e "${YELLOW}[5/12] Install Nginx + Certbot...${NC}"
  apt install -y -qq nginx certbot python3-certbot-nginx
  systemctl enable nginx > /dev/null 2>&1
  systemctl start nginx
fi

# ============ 6. PM2 ============
echo -e "${YELLOW}[6/12] Install PM2...${NC}"
npm install -g pm2 > /dev/null 2>&1

# ============ 7. COPY CODE ============
echo -e "${YELLOW}[7/12] Setup folder project...${NC}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mkdir -p /var/www/livechat

cp -r "$SCRIPT_DIR/backend" /var/www/livechat/
cp -r "$SCRIPT_DIR/widget" /var/www/livechat/
cp -r "$SCRIPT_DIR/admin-panel" /var/www/livechat/

# ============ 8. SETUP BACKEND ============
echo -e "${YELLOW}[8/12] Setup backend...${NC}"
cd /var/www/livechat/backend

echo "   npm install (1-2 menit)..."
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

echo "   Migrate database..."
npx prisma migrate deploy > /dev/null 2>&1
npx prisma generate > /dev/null 2>&1

mkdir -p /var/www/livechat/uploads/avatars
chmod 755 /var/www/livechat/uploads /var/www/livechat/uploads/avatars

# ============ 9. SEED SUPER USER ============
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

# ============ 10. START PM2 ============
echo -e "${YELLOW}[10/12] Start backend...${NC}"
pm2 delete livechat-backend > /dev/null 2>&1 || true
pm2 start src/server.js --name livechat-backend > /dev/null 2>&1
pm2 save > /dev/null 2>&1
pm2 startup systemd -u root --hp /root > /dev/null 2>&1 || true

# ============ 11. WEB SERVER CONFIG ============
echo -e "${YELLOW}[11/12] Setup $WEB_SERVER config...${NC}"

if [ "$WEB_SERVER" = "apache" ]; then
  cat > /etc/apache2/sites-available/livechat-chat.conf <<EOF
<VirtualHost *:80>
    ServerName $DOMAIN_CHAT
    ServerAdmin admin@$DOMAIN_CHAT
    Alias /widget.js /var/www/livechat/widget/widget.js
    Alias /test /var/www/livechat/widget/test
    Alias /uploads /var/www/livechat/uploads
    <Directory /var/www/livechat/widget>
        Options -Indexes
        Require all granted
    </Directory>
    <Directory /var/www/livechat/uploads>
        Options -Indexes
        Require all granted
    </Directory>
    ProxyPreserveHost On
    ProxyRequests Off
    ProxyPass /api http://127.0.0.1:3000/api
    ProxyPassReverse /api http://127.0.0.1:3000/api
    ProxyPass /health http://127.0.0.1:3000/health
    ProxyPassReverse /health http://127.0.0.1:3000/health
    ErrorLog \${APACHE_LOG_DIR}/livechat-chat_error.log
    CustomLog \${APACHE_LOG_DIR}/livechat-chat_access.log combined
</VirtualHost>
EOF

  cat > /etc/apache2/sites-available/livechat-admin.conf <<EOF
<VirtualHost *:80>
    ServerName $DOMAIN_ADMIN
    ServerAdmin admin@$DOMAIN_ADMIN
    DocumentRoot /var/www/livechat/admin-panel
    <Directory /var/www/livechat/admin-panel>
        Options -Indexes +FollowSymLinks
        AllowOverride All
        Require all granted
        DirectoryIndex index.html
    </Directory>
    ErrorLog \${APACHE_LOG_DIR}/livechat-admin_error.log
    CustomLog \${APACHE_LOG_DIR}/livechat-admin_access.log combined
</VirtualHost>
EOF

  a2ensite livechat-chat.conf > /dev/null 2>&1
  a2ensite livechat-admin.conf > /dev/null 2>&1
  a2dissite 000-default.conf > /dev/null 2>&1 || true
  apache2ctl configtest > /dev/null 2>&1
  systemctl reload apache2
else
  cat > /etc/nginx/sites-available/livechat-chat <<EOF
server {
    listen 80;
    server_name $DOMAIN_CHAT;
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
}
EOF

  cat > /etc/nginx/sites-available/livechat-admin <<EOF
server {
    listen 80;
    server_name $DOMAIN_ADMIN;
    root /var/www/livechat/admin-panel;
    index index.html;
    location / {
        try_files \$uri \$uri/ =404;
    }
}
EOF

  ln -sf /etc/nginx/sites-available/livechat-chat /etc/nginx/sites-enabled/
  ln -sf /etc/nginx/sites-available/livechat-admin /etc/nginx/sites-enabled/
  rm -f /etc/nginx/sites-enabled/default
  nginx -t > /dev/null 2>&1
  systemctl reload nginx
fi

# ============ 12. SSL ============
echo -e "${YELLOW}[12/12] Setup SSL...${NC}"
SERVER_IP=$(curl -s ifconfig.me)
CHAT_IP=$(dig +short $DOMAIN_CHAT | tail -1)
ADMIN_IP=$(dig +short $DOMAIN_ADMIN | tail -1)

if [ "$CHAT_IP" != "$SERVER_IP" ] || [ "$ADMIN_IP" != "$SERVER_IP" ]; then
  echo -e "${YELLOW}   ⚠️  DNS belum pointing. SSL di-skip.${NC}"
  echo "      Setup manual nanti: certbot --$WEB_SERVER -d $DOMAIN_CHAT -d $DOMAIN_ADMIN"
else
  if [ "$WEB_SERVER" = "apache" ]; then
    certbot --apache -d $DOMAIN_CHAT -d $DOMAIN_ADMIN --non-interactive --agree-tos --email $EMAIL --redirect > /dev/null 2>&1 && echo -e "${GREEN}   ✅ SSL OK${NC}" || echo -e "${YELLOW}   ⚠️  SSL gagal${NC}"
  else
    certbot --nginx -d $DOMAIN_CHAT -d $DOMAIN_ADMIN --non-interactive --agree-tos --email $EMAIL --redirect > /dev/null 2>&1 && echo -e "${GREEN}   ✅ SSL OK${NC}" || echo -e "${YELLOW}   ⚠️  SSL gagal${NC}"
  fi
fi

# ============ FIREWALL ============
ufw allow 22 > /dev/null 2>&1
ufw allow 80 > /dev/null 2>&1
ufw allow 443 > /dev/null 2>&1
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

# ============ SELESAI ============
echo ""
echo -e "${GREEN}============================================${NC}"
echo -e "${GREEN}     ✅ INSTALASI SELESAI!${NC}"
echo -e "${GREEN}============================================${NC}"
echo ""
echo -e "${BLUE}🌐 URL:${NC}"
echo "   Chat:   https://$DOMAIN_CHAT"
echo "   Admin:  https://$DOMAIN_ADMIN"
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
echo -e "${GREEN}Selesai! 🚀${NC}"
echo ""
