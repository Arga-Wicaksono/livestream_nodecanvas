// ============================================
// STREAM DASHBOARD 24/7 - Global Configuration
// ============================================
require('dotenv').config();

module.exports = {
  // ---- YouTube RTMP ----
  rtmp: {
    url: process.env.YOUTUBE_RTMP_URL || 'rtmp://a.rtmp.youtube.com/live2',
    key: process.env.YOUTUBE_RTMP_KEY || 'YOUR_STREAM_KEY_HERE',
  },

  // ---- Frame / Canvas ----
  frame: {
    width: parseInt(process.env.FRAME_WIDTH, 10) || 1280,
    height: parseInt(process.env.FRAME_HEIGHT, 10) || 720,
    fps: parseInt(process.env.FRAME_RATE, 10) || 30,
  },

  // ---- Lofi Radio ----
  radio: {
    urls: [
      process.env.LOFI_RADIO_URL || 'https://play.streamafrica.net/lofiradio',
      process.env.LOFI_RADIO_URL_2 || 'https://streams.fluxfm.de/Chillhop/mp3-320',
      process.env.LOFI_RADIO_URL_3 || 'https://usa9.fastcast4u.com/proxy/jamz?mp=/1',
    ],
  },

  // ---- City Rotation ----
  cityRotationInterval: parseInt(process.env.CITY_ROTATION_INTERVAL, 10) || 300, // detik

  // ---- Data Refresh Intervals (ms) ----
  refresh: {
    crypto: parseInt(process.env.CRYPTO_REFRESH, 10) || 15000,
    gold: parseInt(process.env.GOLD_REFRESH, 10) || 300000,
    exchange: parseInt(process.env.EXCHANGE_REFRESH, 10) || 60000,
    weather: parseInt(process.env.WEATHER_REFRESH, 10) || 300000,
    stock: parseInt(process.env.STOCK_REFRESH, 10) || 30000,
    prayer: parseInt(process.env.PRAYER_REFRESH, 10) || 300000,
  },

  // ---- API Keys ----
  api: {
    weatherKey: process.env.WEATHER_API_KEY || '',
  },

  // ---- Crypto Assets ----
  crypto: {
    ids: 'bitcoin,ethereum,solana,binancecoin',
    symbols: ['BTC', 'ETH', 'SOL', 'BNB'],
  },

  // ---- Color Palette (Dark Mode) ----
  colors: {
    bgPrimary: '#0a0a1a',
    bgCard: '#111133',
    bgCardAlt: '#0d1133',
    bgHeader: '#0d0d2b',
    border: '#1a1a4e',
    borderGlow: '#00d4ff',

    textPrimary: '#ffffff',
    textSecondary: '#7788aa',
    textMuted: '#556677',

    accent: '#00d4ff',     // cyan
    accent2: '#7c3aed',    // purple
    green: '#00ff88',      // positive
    red: '#ff4466',        // negative
    yellow: '#ffcc00',     // warning/gold
    orange: '#ff8844',

    // Gradients
    gradientStart: '#00d4ff',
    gradientEnd: '#7c3aed',
    goldGradient: '#ffd700',
    goldGradientEnd: '#ff8c00',
  },

  // ---- Layout Dimensions (1280x720) ----
  layout: {
    padding: 12,
    gap: 8,
    borderRadius: 10,

    // Header
    headerHeight: 80,
    prayerBarHeight: 50,

    // Main Grid - 4 columns
    gridY: 140,
    gridHeight: 350,
    gridCols: 4,

    // Weather Section
    weatherY: 500,
    weatherHeight: 130,

    // Footer
    footerY: 638,
    footerHeight: 72,
  },

  // ---- Fonts (DejaVu Sans - available on most Linux distros) ----
  fonts: {
    bold: '28px "DejaVu Sans Bold"',
    medium: '20px "DejaVu Sans"',
    normal: '16px "DejaVu Sans"',
    small: '13px "DejaVu Sans"',
    clock: '42px "DejaVu Sans Bold"',
    clockSeconds: '22px "DejaVu Sans"',
    bigPrice: '32px "DejaVu Sans Bold"',
    priceChange: '15px "DejaVu Sans"',
    label: '12px "DejaVu Sans"',
    cityLabel: '11px "DejaVu Sans"',
  },
};
