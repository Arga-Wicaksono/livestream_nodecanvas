// ============================================
// STREAM DASHBOARD 24/7 - Data Manager
// Fetch & cache semua data dari berbagai API
// ============================================

const fetch = require('node-fetch');
const config = require('./config');

// ---- Logging helper ----
function log(source, message, isError = false) {
  const ts = new Date().toLocaleTimeString('id-ID');
  const prefix = isError ? 'ERROR' : 'OK';
  console.log(`[${ts}][${prefix}][${source}] ${message}`);
}

// ---- Retry helper ----
async function fetchWithRetry(url, options = {}, retries = 3, delay = 2000) {
  for (let i = 0; i <= retries; i++) {
    try {
      const resp = await fetch(url, { timeout: 10000, ...options });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return await resp.json();
    } catch (err) {
      if (i === retries) throw err;
      await new Promise(r => setTimeout(r, delay * (i + 1)));
    }
  }
}

// ============================================
// Data Manager Class
// ============================================
class DataManager {
  constructor() {
    // Cache storage
    this.cache = {
      crypto: { data: null, lastFetched: 0 },
      gold: { data: null, lastFetched: 0 },
      exchange: { data: null, lastFetched: 0 },
      weather: {},    // key: cityName
      stock: { data: null, lastFetched: 0 },
      prayer: {},     // key: cityName
    };

    // Status tracking
    this.status = {
      crypto: 'idle',
      gold: 'idle',
      exchange: 'idle',
      weather: 'idle',
      stock: 'idle',
      prayer: 'idle',
    };
  }

  // ---- Crypto (CoinGecko) ----
  async fetchCrypto() {
    const now = Date.now();
    if (this.cache.crypto.data && now - this.cache.crypto.lastFetched < config.refresh.crypto) {
      return this.cache.crypto.data;
    }

    try {
      this.status.crypto = 'fetching';
      const { crypto } = config;
      const url = `https://api.coingecko.com/api/v3/simple/price?ids=${crypto.ids}&vs_currencies=idr,usd&include_24hr_change=true&include_market_cap=true`;

      const data = await fetchWithRetry(url);
      const mapped = crypto.symbols.map((sym, i) => {
        const id = crypto.ids.split(',')[i];
        const coin = data[id];
        return {
          symbol: sym,
          price_usd: coin?.usd || 0,
          price_idr: coin?.idr || 0,
          change_24h: coin?.usd_24h_change || 0,
          market_cap: coin?.usd_market_cap || 0,
        };
      });

      this.cache.crypto = { data: mapped, lastFetched: now };
      this.status.crypto = 'ok';
      log('CRYPTO', `BTC: $${mapped[0].price_usd?.toLocaleString()} (${mapped[0].change_24h?.toFixed(2)}%)`);
      return mapped;
    } catch (err) {
      this.status.crypto = 'error';
      log('CRYPTO', err.message, true);
      return this.cache.crypto.data; // return last known
    }
  }

  // ---- Gold Price (metals.live - gratis) ----
  async fetchGold() {
    const now = Date.now();
    if (this.cache.gold.data && now - this.cache.gold.lastFetched < config.refresh.gold) {
      return this.cache.gold.data;
    }

    try {
      this.status.gold = 'fetching';
      const data = await fetchWithRetry('https://api.metals.live/v1/spot/gold');
      const goldUsd = Array.isArray(data) && data.length > 0 ? data[0].price : 0;

      // Coba ambil harga emas Antam dari alternatif API
      let antamPrice = null;
      try {
        const antamData = await fetchWithRetry('https://api.hargaemas.com/grafik/emas', {}, 1, 1000);
        if (antamData && antamData.buy) {
          antamPrice = antamData.buy;
        }
      } catch {
        // Fallback: estimasi dari harga dunia
        antamPrice = Math.round(goldUsd * 15800 / 31.1); // ~IDR/gram estimation
      }

      const result = {
        gold_usd: goldUsd,
        gold_usd_prev: this.cache.gold.data?.gold_usd || goldUsd,
        antam_idr: antamPrice,
        antam_prev: this.cache.gold.data?.antam_idr || antamPrice,
        change: goldUsd > 0 ? ((goldUsd - (this.cache.gold.data?.gold_usd || goldUsd)) / goldUsd * 100) : 0,
      };

      this.cache.gold = { data: result, lastFetched: now };
      this.status.gold = 'ok';
      log('GOLD', `Gold/oz: $${goldUsd?.toLocaleString()} | Antam: Rp${antamPrice?.toLocaleString()}/g`);
      return result;
    } catch (err) {
      this.status.gold = 'error';
      log('GOLD', err.message, true);
      return this.cache.gold.data;
    }
  }

  // ---- Exchange Rate USD/IDR ----
  async fetchExchange() {
    const now = Date.now();
    if (this.cache.exchange.data && now - this.cache.exchange.lastFetched < config.refresh.exchange) {
      return this.cache.exchange.data;
    }

    try {
      this.status.exchange = 'fetching';
      const data = await fetchWithRetry('https://open.er-api.com/v6/latest/USD');
      const usdIdr = data?.rates?.IDR || 0;
      const eurIdr = data?.rates ? (usdIdr / data.rates.EUR) : 0;
      const gbpIdr = data?.rates ? (usdIdr / data.rates.GBP) : 0;

      const result = {
        usd_idr: usdIdr,
        eur_idr: Math.round(eurIdr),
        gbp_idr: Math.round(gbpIdr),
        jpy_idr: data?.rates ? Math.round(usdIdr / data.rates.JPY) : 0,
        cny_idr: data?.rates ? Math.round(usdIdr / data.rates.CNY) : 0,
        prev_usd: this.cache.exchange.data?.usd_idr || usdIdr,
        change: this.cache.exchange.data?.usd_idr > 0
          ? ((usdIdr - this.cache.exchange.data.usd_idr) / usdIdr * 100) : 0,
      };

      this.cache.exchange = { data: result, lastFetched: now };
      this.status.exchange = 'ok';
      log('EXCHANGE', `USD/IDR: ${usdIdr?.toLocaleString()}`);
      return result;
    } catch (err) {
      this.status.exchange = 'error';
      log('EXCHANGE', err.message, true);
      return this.cache.exchange.data;
    }
  }

  // ---- Weather (OpenWeatherMap) ----
  async fetchWeather(city) {
    const cacheKey = city.name;
    const cached = this.cache.weather[cacheKey];
    const now = Date.now();

    if (cached && now - cached.lastFetched < config.refresh.weather) {
      return cached.data;
    }

    if (!config.api.weatherKey) {
      // Jika tidak ada API key, return mock data
      return this._mockWeather(city);
    }

    try {
      this.status.weather = 'fetching';
      const url = `https://api.openweathermap.org/data/2.5/weather?lat=${city.lat}&lon=${city.lon}&units=metric&lang=id&appid=${config.api.weatherKey}`;
      const data = await fetchWithRetry(url);

      const result = {
        city: city.name,
        temp: data.main?.temp || 0,
        tempFeel: data.main?.feels_like || 0,
        humidity: data.main?.humidity || 0,
        pressure: data.main?.pressure || 0,
        wind: data.wind?.speed || 0,
        windDeg: data.wind?.deg || 0,
        description: data.weather?.[0]?.description || '-',
        icon: data.weather?.[0]?.icon || '01d',
        visibility: data.visibility || 0,
        clouds: data.clouds?.all || 0,
        dt: data.dt,
        sunrise: data.sys?.sunrise,
        sunset: data.sys?.sunset,
      };

      this.cache.weather[cacheKey] = { data: result, lastFetched: now };
      this.status.weather = 'ok';
      log('WEATHER', `${city.name}: ${result.temp}°C - ${result.description}`);
      return result;
    } catch (err) {
      this.status.weather = 'error';
      log('WEATHER', `${city.name}: ${err.message}`, true);
      return cached?.data || this._mockWeather(city);
    }
  }

  _mockWeather(city) {
    // Fallback reasonable mock data berdasarkan kota
    const mockData = {
      Jakarta: { temp: 32, description: 'Cerah Berawan', humidity: 75 },
      Surabaya: { temp: 33, description: 'Cerah', humidity: 65 },
      Bandung: { temp: 23, description: 'Berawan', humidity: 80 },
      Medan: { temp: 31, description: 'Hujan Ringan', humidity: 85 },
      Semarang: { temp: 30, description: 'Cerah Berawan', humidity: 72 },
      Makassar: { temp: 31, description: 'Berawan', humidity: 78 },
      Denpasar: { temp: 29, description: 'Cerah', humidity: 70 },
    };

    const mock = mockData[city.name] || { temp: 28, description: 'Berawan', humidity: 75 };
    return {
      city: city.name,
      temp: mock.temp,
      tempFeel: mock.temp - 2,
      humidity: mock.humidity,
      pressure: 1013,
      wind: 8,
      windDeg: 180,
      description: mock.description,
      icon: '02d',
      visibility: 10000,
      clouds: 40,
      dt: Math.floor(Date.now() / 1000),
      sunrise: null,
      sunset: null,
    };
  }

  // ---- Stock / IHSG ----
  async fetchStock() {
    const now = Date.now();
    if (this.cache.stock.data && now - this.cache.stock.lastFetched < config.refresh.stock) {
      return this.cache.stock.data;
    }

    try {
      this.status.stock = 'fetching';
      // Yahoo Finance API untuk IHSG (^JKSE) dan saham populer
      const symbols = '^JKSE,BBMI.JK,BBBCA.JK,BBTN.JK';
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbols}?interval=1d&range=1d`;

      const data = await fetchWithRetry(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      }, 2, 3000);

      const result = {
        ihsg: null,
        popular: [],
      };

      // Parse IHSG
      if (data?.chart?.result?.[0]) {
        const meta = data.chart.result[0].meta;
        result.ihsg = {
          value: meta.regularMarketPrice || meta.previousClose || 0,
          prevClose: meta.previousClose || meta.regularMarketPrice || 0,
          change: meta.regularMarketPrice && meta.previousClose
            ? ((meta.regularMarketPrice - meta.previousClose) / meta.previousClose * 100) : 0,
        };
      }

      this.cache.stock = { data: result, lastFetched: now };
      this.status.stock = 'ok';
      if (result.ihsg) {
        log('STOCK', `IHSG: ${result.ihsg.value?.toLocaleString()} (${result.ihsg.change?.toFixed(2)}%)`);
      }
      return result;
    } catch (err) {
      this.status.stock = 'error';
      log('STOCK', err.message, true);
      return this.cache.stock.data || { ihsg: { value: 7150, prevClose: 7100, change: 0.7 }, popular: [] };
    }
  }

  // ---- Prayer Times (Aladhan) ----
  async fetchPrayer(city) {
    const cacheKey = city.name;
    const cached = this.cache.prayer[cacheKey];
    const now = Date.now();

    if (cached && now - cached.lastFetched < config.refresh.prayer) {
      return cached.data;
    }

    try {
      this.status.prayer = 'fetching';
      const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
      const url = `https://api.aladhan.com/v1/timingsByCity/${date}?city=${encodeURIComponent(city.prayerCity)}&country=${encodeURIComponent(city.prayerCountry)}&method=20`;

      const data = await fetchWithRetry(url);
      const timings = data?.data?.timings;

      if (!timings) throw new Error('No prayer data');

      const result = {
        city: city.name,
        date: data?.data?.date,
        hijri: data?.data?.date?.hijri,
        timings: {
          Fajr: timings.Fajr,
          Dhuhr: timings.Dhuhr,
          Asr: timings.Asr,
          Maghrib: timings.Maghrib,
          Isha: timings.Isha,
          Sunrise: timings.Sunrise,
        },
        nextPrayer: null,
        nextPrayerTime: null,
        countdown: null,
      };

      // Hitung sholat berikutnya
      result.nextPrayer = this._getNextPrayer(timings);
      result.nextPrayerTime = timings[result.nextPrayer];

      this.cache.prayer[cacheKey] = { data: result, lastFetched: now };
      this.status.prayer = 'ok';
      log('PRAYER', `${city.name}: ${result.nextPrayer} - ${result.nextPrayerTime}`);
      return result;
    } catch (err) {
      this.status.prayer = 'error';
      log('PRAYER', `${city.name}: ${err.message}`, true);
      return cached?.data || this._mockPrayer(city);
    }
  }

  _getNextPrayer(timings) {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const prayerOrder = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

    for (const prayer of prayerOrder) {
      const time = timings[prayer];
      if (!time) continue;
      const [h, m] = time.split(':').map(Number);
      const prayerMinutes = h * 60 + m;
      if (prayerMinutes > currentMinutes + 2) { // +2 menit buffer
        return prayer;
      }
    }
    return 'Fajr'; // default ke besok
  }

  _mockPrayer(city) {
    return {
      city: city.name,
      date: null,
      hijri: null,
      timings: {
        Fajr: '04:35', Sunrise: '05:50', Dhuhr: '11:55',
        Asr: '15:15', Maghrib: '17:55', Isha: '19:05',
      },
      nextPrayer: 'Dhuhr',
      nextPrayerTime: '11:55',
    };
  }

  // ---- Update countdown sholat ----
  updatePrayerCountdown(prayerData) {
    if (!prayerData?.nextPrayerTime) return;

    const now = new Date();
    const [h, m, s = 0] = prayerData.nextPrayerTime.split(':').map(Number);
    const target = new Date(now);
    target.setHours(h, m, s, 0);

    let diff = target - now;
    if (diff < 0) diff += 24 * 60 * 60 * 1000; // besok jika sudah lewat

    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);

    prayerData.countdown = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  // ---- Get all statuses ----
  getStatus() {
    return { ...this.status };
  }
}

module.exports = DataManager;
