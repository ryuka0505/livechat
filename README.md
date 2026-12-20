# Livechat AI Multi-Tenant (Mode IP + Port)

Sistem livechat AI multi-tenant untuk banyak website, dengan panel Super Admin dan panel Tenant. Versi ini dikonfigurasi untuk berjalan **menggunakan IP publik VPS + Port** (tanpa domain dan tanpa SSL), sehingga bisa langsung dipakai untuk pengujian internal atau deployment cepat.

## Fitur Utama

- **Multi-tenant** — 1 instalasi untuk banyak website
- **AI Integration** — OpenAI, Groq, Gemini (opsional; tanpa API key tetap jalan via keyword)
- **Panel Super Admin** — kelola tenant, user, intent, retensi data
- **Panel Tenant** — kelola template jawaban, inbox chat, aturan handover, AI, kode embed
- **20+ Intent Auto-Seed** — otomatis dibuat untuk setiap tenant baru
- **Keyword Matching** — normalisasi teks, variasi ejaan
- **Counter per Topik** — auto handover ke admin setelah 3x hit
- **Multi-Response** — balasan berbeda tiap hit
- **Pending Mode** — balasan kedua tertunda 5 detik
- **Auto-Close** — sesi idle ditutup otomatis setelah 3 menit
- **Retensi Data Otomatis** — default 1 hari (dapat diatur)
- **Widget Embeddable** — cukup 1 baris script
- **Upload Avatar Bot**
- **Reset Password & Ganti Password**

---

## Persyaratan Server

- Ubuntu 22.04 / 24.04 atau Debian 12
- RAM minimal 2 GB
- Akses root SSH
- IPv4 publik yang bisa diakses dari luar
- Port `80` dan `8080` terbuka di firewall VPS/cloud

> Versi ini tidak memerlukan domain maupun sertifikat SSL. Akses dilakukan via HTTP.

---

## Arsitektur Port

| Layanan | URL | Port |
|---|---|---|
| API Backend + Widget + Test | `http://IP_PUBLIK` | 80 (Nginx → backend 3000) |
| Panel Admin (Super & Tenant) | `http://IP_PUBLIK:8080` | 8080 |
| Health Check | `http://IP_PUBLIK/health` | 80 |

Backend Node.js berjalan di `127.0.0.1:3000` di belakang Nginx.

---

## Instalasi Cepat (Auto Installer)

```bash
cd /opt
git clone https://github.com/ryuka0505/livechat.git livechat
cd livechat
chmod +x install-ip.sh
bash install-ip.sh
