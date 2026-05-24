// ============================================
// STREAM DASHBOARD 24/7 - Main Entry Point
// Orchestrator: Data -> Canvas -> FFmpeg -> YouTube
// ============================================

const Renderer = require('./renderer');
const DataManager = require('./dataManager');
const Streamer = require('./streamer');
const { CityRotator } = require('./cities');
const config = require('./config');

// ============================================
// Banner
// ============================================
console.log(`
╔══════════════════════════════════════════════════════╗
║                                                      ║
║     INDONESIA LIVE DASHBOARD 24/7                    ║
║     Crypto | Emas | Kurs | Saham | Cuaca | Sholat    ║
║                                                      ║
║     Arch: API -> Node-Canvas -> FFmpeg -> YouTube    ║
║                                                      ║
╚══════════════════════════════════════════════════════╝
`);

// ============================================
// Initialize Components
// ============================================
const renderer = new Renderer();
const dataManager = new DataManager();
const streamer = new Streamer();
const cityRotator = new CityRotator(config.cityRotationInterval);

// ---- State ----
let isRunning = false;
let frameInterval = null;
let dataInterval = null;
let previewFrameCount = 0;

// ============================================
// Data Pipeline
// ============================================

// Fetch semua data awal
async function fetchAllData() {
  const city = cityRotator.getCurrent();

  // Parallel fetch semua API
  const results = await Promise.allSettled([
    dataManager.fetchCrypto(),
    dataManager.fetchGold(),
    dataManager.fetchExchange(),
    dataManager.fetchWeather(city),
    dataManager.fetchStock(),
    dataManager.fetchPrayer(city),
  ]);

  // Log errors
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      console.error(`[DATA] Fetch error for data source ${i}: ${r.reason?.message}`);
    }
  });
}

// Update data periodically (background)
async function startDataPipeline() {
  console.log('[DATA] Starting data pipeline...');
  await fetchAllData();

  // Refresh data setiap 10 detik (individual caching handled by DataManager)
  dataInterval = setInterval(async () => {
    try {
      await fetchAllData();
    } catch (err) {
      console.error(`[DATA] Pipeline error: ${err.message}`);
    }
  }, 10000);
}

// ============================================
// Render Pipeline
// ============================================

function renderFrame() {
  const city = cityRotator.getCurrent();

  // Cek rotasi kota
  const rotated = cityRotator.checkRotation();
  if (rotated) {
    console.log(`[CITY] Rotated to: ${city.name}`);
    // Pre-fetch data untuk kota baru
    dataManager.fetchWeather(city).catch(() => {});
    dataManager.fetchPrayer(city).catch(() => {});
  }

  // Get cached data (non-blocking)
  const crypto = dataManager.cache.crypto.data;
  const gold = dataManager.cache.gold.data;
  const exchange = dataManager.cache.exchange.data;
  const stock = dataManager.cache.stock.data;
  const weather = dataManager.cache.weather[city.name]?.data;
  const prayer = dataManager.cache.prayer[city.name]?.data;

  // Update prayer countdown (tiap frame)
  if (prayer) {
    dataManager.updatePrayerCountdown(prayer);
  }

  // Compile render data
  const renderData = {
    crypto,
    gold,
    exchange,
    stock,
    weather,
    prayer,
    currentCity: city,
    cityRotationLabel: cityRotator.getRotationLabel(),
    apiStatus: Object.values(dataManager.getStatus()).every(s => s === 'ok' || s === 'fetching'),
  };

  // Render ke canvas & get raw RGBA buffer
  const frameBuffer = renderer.render(renderData);

  // Pipe ke FFmpeg
  const written = streamer.writeFrame(frameBuffer);

  // Preview: simpan frame pertama sebagai PNG untuk verifikasi
  previewFrameCount++;
  if (previewFrameCount === 1) {
    savePreview();
  }
}

// Save preview frame
function savePreview() {
  try {
    const fs = require('fs');
    const outPath = '/home/z/my-project/download/preview-frame.png';
    const pngBuffer = renderer.canvas.toBuffer('image/png');
    fs.writeFileSync(outPath, pngBuffer);
    console.log(`[PREVIEW] Frame saved to: ${outPath}`);
  } catch (err) {
    console.error(`[PREVIEW] Could not save preview: ${err.message}`);
  }
}

// ============================================
// Graceful Shutdown
// ============================================
function shutdown(signal) {
  console.log(`\n[MAIN] Received ${signal}. Shutting down gracefully...`);

  isRunning = false;

  // Stop frame loop
  if (frameInterval) {
    clearInterval(frameInterval);
    frameInterval = null;
  }

  // Stop data pipeline
  if (dataInterval) {
    clearInterval(dataInterval);
    dataInterval = null;
  }

  // Stop FFmpeg
  streamer.stop();

  // Final stats
  const status = streamer.getStatus();
  console.log(`[MAIN] Total frames sent: ${status.frameCount}`);
  console.log(`[MAIN] Total uptime: ${status.uptimeStr}`);
  console.log('[MAIN] Goodbye!');

  setTimeout(() => process.exit(0), 2000);
}

// ============================================
// Main Entry
// ============================================
async function main() {
  // Register signal handlers
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('uncaughtException', (err) => {
    console.error(`[MAIN] Uncaught exception: ${err.message}`);
    console.error(err.stack);
  });

  // Validate FFmpeg
  try {
    const { execSync } = require('child_process');
    execSync('ffmpeg -version', { stdio: 'pipe' });
    console.log('[MAIN] FFmpeg found: OK');
  } catch {
    console.error('[MAIN] ERROR: FFmpeg not found! Install with:');
    console.error('  sudo apt install ffmpeg');
    process.exit(1);
  }

  // Start data pipeline
  console.log('[MAIN] Initializing data pipeline...');
  await startDataPipeline();
  console.log('[MAIN] Data pipeline ready');

  // Start FFmpeg streamer
  console.log('[MAIN] Starting FFmpeg streamer...');
  streamer.start(() => {
    console.log('[MAIN] FFmpeg streamer ready');
    console.log('[MAIN] Starting render loop...\n');

    // Start render loop
    isRunning = true;
    const intervalMs = 1000 / config.frame.fps;

    frameInterval = setInterval(() => {
      if (!isRunning) return;
      renderFrame();
    }, intervalMs);

    // Also do first frame immediately
    renderFrame();
  });
}

// Run
main().catch((err) => {
  console.error(`[MAIN] Fatal error: ${err.message}`);
  console.error(err.stack);
  process.exit(1);
});
