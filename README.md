# Indonesia Live Dashboard 24/7

Sistem streaming YouTube 24/7 yang menampilkan data real-time Indonesia dalam satu dashboard.

## Data yang Ditampilkan

| Widget | Sumber API |
|--------|-----------|
| Crypto (BTC, ETH, SOL, BNB) | CoinGecko |
| Harga Emas (Dunia + Antam) | Metals.live |
| Kurs Mata Uang (USD, EUR, GBP, JPY, CNY) | ExchangeRate API |
| IHSG & Saham | Yahoo Finance |
| Cuaca (12 kota berganti) | OpenWeatherMap |
| Jadwal Sholat + Countdown | Aladhan |
| Jam + Tanggal Masehi + Hijriah | Sistem |

## Arsitektur

```
API (CoinGecko, Aladhan, dll.)
  │
  ▼
Node.js (DataManager) ← fetch & cache data
  │
  ▼
Node-Canvas (Renderer) ← gambar frame 1280x720 @ 30fps
  │
  ▼  (pipe raw RGBA via stdin)
FFmpeg ← encode H.264 + audio lofi radio
  │
  ▼  (RTMP)
YouTube Live
```

## Quick Start

### 1. Prasyarat

```bash
# Install FFmpeg
sudo apt update && sudo apt install ffmpeg

# Pastikan Node.js >= 18
node -v
```

### 2. Install Dependencies

```bash
cd stream-dashboard
npm install
```

### 3. Setup Konfigurasi

```bash
# Copy file konfigurasi
cp .env.example .env

# Edit .env - WAJIB isi:
# - YOUTUBE_RTMP_KEY (dari YouTube Studio -> Go Live)
# - WEATHER_API_KEY (opsional, ada mock data jika tidak diisi)
```

### 4. Jalankan

```bash
# Start streaming
npm start

# Development mode (auto-restart)
npm run dev
```

### 5. Stop

```bash
Ctrl+C (graceful shutdown)
```

## Konfigurasi (.env)

| Variable | Default | Keterangan |
|----------|---------|------------|
| `YOUTUBE_RTMP_KEY` | - | **WAJIB** YouTube stream key |
| `FRAME_WIDTH` | 1280 | Lebar frame |
| `FRAME_HEIGHT` | 720 | Tinggi frame |
| `FRAME_RATE` | 30 | FPS |
| `CITY_ROTATION_INTERVAL` | 300 | Rotasi kota (detik) |
| `WEATHER_API_KEY` | - | OpenWeatherMap API key |

## Rotasi Kota (12 Kota)

Kota berganti otomatis setiap 5 menit:

Jakarta → Surabaya → Bandung → Medan → Semarang → Makassar → Denpasar → Yogyakarta → Palembang → Balikpapan → Pontianak → Manado → Jakarta → ...

## Performansi

- Target: 30fps stabil
- FFmpeg preset: ultrafast
- Data caching untuk mengurangi API calls
- Frame buffer langsung ke stdin FFmpeg (zero-copy)

## Troubleshooting

| Masalah | Solusi |
|---------|--------|
| `FFmpeg not found` | `sudo apt install ffmpeg` |
| `canvas` install error | `sudo apt install build-essential libcairo2-dev libjpeg-dev libpango1.0-dev libgif-dev` |
| Stream putus | Otomatis restart dalam 5 detik |
| API rate limit | Caching otomatis mengurangi requests |
