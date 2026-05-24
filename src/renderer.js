// ============================================
// STREAM DASHBOARD 24/7 - Canvas Renderer
// Dark mode, 1280x720, @napi-rs/canvas (Skia)
// ============================================

const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');

// Register system fonts (DejaVu Sans included in most Linux distros)
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'DejaVu Sans');
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'DejaVu Sans Bold');
const config = require('./config');

class Renderer {
  constructor() {
    const { width, height } = config.frame;
    this.canvas = createCanvas(width, height);
    this.ctx = this.canvas.getContext('2d');
    this.w = width;
    this.h = height;
    this.c = config.colors;
    this.l = config.layout;
    this.f = config.fonts;

    // Pre-calculated column widths
    const totalGap = (config.layout.gridCols - 1) * config.layout.gap;
    const totalPadding = config.layout.padding * 2;
    this.colWidth = (this.w - totalPadding - totalGap) / config.layout.gridCols;

    // Animation timer (untuk efek pulse)
    this._animFrame = 0;
  }

  // ---- Utility: format angka ----
  _fmt(num, decimals = 0) {
    if (num === null || num === undefined || isNaN(num)) return 'N/A';
    return Number(num).toLocaleString('id-ID', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  _fmtUSD(num) {
    if (!num) return 'N/A';
    if (num >= 1) return `$${this._fmt(num, 2)}`;
    return `$${num.toFixed(6)}`;
  }

  _fmtIDR(num) {
    if (!num) return 'N/A';
    return `Rp${this._fmt(num, 0)}`;
  }

  _fmtChange(change) {
    if (change === null || change === undefined) return '';
    const sign = change >= 0 ? '+' : '';
    return `${sign}${change.toFixed(2)}%`;
  }

  // ---- Utility: warna berdasarkan change ----
  _changeColor(change) {
    if (change > 0) return this.c.green;
    if (change < 0) return this.c.red;
    return this.c.textSecondary;
  }

  // ---- Utility: rounded rect ----
  _roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // ---- Utility: gradient fill ----
  _gradient(x, y, w, h, color1, color2, vertical = true) {
    const grad = vertical
      ? this.ctx.createLinearGradient(x, y, x, y + h)
      : this.ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, color1);
    grad.addColorStop(1, color2);
    return grad;
  }

  // ---- Utility: glow text ----
  _glowText(text, x, y, font, color, glowColor, blur = 8) {
    const ctx = this.ctx;
    ctx.font = font;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = blur;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 0;
  }

  // ============================================
  // MAIN RENDER FUNCTION
  // ============================================
  render(data) {
    const ctx = this.ctx;
    this._animFrame++;

    // Clear
    ctx.clearRect(0, 0, this.w, this.h);

    // Background
    this._drawBackground();

    // Header: Clock + Date + Hijri
    this._drawHeader(data);

    // Prayer Bar
    this._drawPrayerBar(data);

    // Main Grid: 4 cards
    this._drawMainGrid(data);

    // Weather Section
    this._drawWeather(data);

    // Footer
    this._drawFooter(data);

    // Return raw RGBA buffer (as Buffer for FFmpeg stdin pipe)
    const imgData = this.ctx.getImageData(0, 0, this.w, this.h);
    return Buffer.from(imgData.data.buffer, imgData.data.byteOffset, imgData.data.byteLength);
  }

  // ---- Background ----
  _drawBackground() {
    const ctx = this.ctx;

    // Dark gradient background
    const bg = this._gradient(0, 0, this.w, this.h, '#050510', '#0a0a2e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.w, this.h);

    // Subtle grid pattern
    ctx.strokeStyle = 'rgba(255,255,255,0.015)';
    ctx.lineWidth = 1;
    for (let x = 0; x < this.w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.h);
      ctx.stroke();
    }
    for (let y = 0; y < this.h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.w, y);
      ctx.stroke();
    }

    // Animated glow orbs (subtle)
    const t = this._animFrame * 0.02;
    const orbs = [
      { x: 200, y: 100, r: 150, color: 'rgba(0,212,255,0.03)' },
      { x: 900, y: 400, r: 200, color: 'rgba(124,58,237,0.03)' },
      { x: 600, y: 600, r: 120, color: 'rgba(0,255,136,0.02)' },
    ];

    orbs.forEach((orb, i) => {
      const ox = orb.x + Math.sin(t + i * 2) * 30;
      const oy = orb.y + Math.cos(t + i * 3) * 20;
      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb.r);
      grad.addColorStop(0, orb.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(ox - orb.r, oy - orb.r, orb.r * 2, orb.r * 2);
    });
  }

  // ---- Card Template ----
  _drawCard(x, y, w, h, title, icon, accentColor = this.c.accent) {
    const ctx = this.ctx;

    // Card background
    this._roundRect(x, y, w, h, this.l.borderRadius);
    ctx.fillStyle = 'rgba(17,17,51,0.85)';
    ctx.fill();

    // Border with accent
    this._roundRect(x, y, w, h, this.l.borderRadius);
    const borderGrad = this._gradient(x, y, w, h, accentColor, 'rgba(0,0,0,0)', false);
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Top accent line
    ctx.fillStyle = accentColor;
    ctx.fillRect(x + this.l.borderRadius, y, w - this.l.borderRadius * 2, 2);

    // Title
    ctx.font = this.f.label;
    ctx.fillStyle = this.c.textSecondary;
    ctx.textAlign = 'left';
    ctx.fillText(`${icon} ${title}`, x + 12, y + 22);

    // Separator line
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 30);
    ctx.lineTo(x + w - 10, y + 30);
    ctx.stroke();

    return { x, y, w, h, contentY: y + 46 };
  }

  // ---- Header ----
  _drawHeader(data) {
    const ctx = this.ctx;

    // Header background
    const headerBg = this._gradient(0, 0, this.w, this.l.headerHeight, 'rgba(13,13,43,0.9)', 'rgba(5,5,16,0.9)');
    ctx.fillStyle = headerBg;
    ctx.fillRect(0, 0, this.w, this.l.headerHeight);

    // Bottom border glow
    const borderGrad = this._gradient(0, this.l.headerHeight - 2, this.w, 2, this.c.accent, this.c.accent2, false);
    ctx.fillStyle = borderGrad;
    ctx.fillRect(0, this.l.headerHeight - 2, this.w, 2);

    // Clock - besar di kiri
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    // Jam besar
    ctx.textAlign = 'left';
    this._glowText(`${hours}:${minutes}`, 20, 52, this.f.clock, this.c.textPrimary, this.c.accent, 12);

    // Detik (lebih kecil, pulsing)
    const pulse = 0.7 + Math.sin(this._animFrame * 0.1) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.font = this.f.clockSeconds;
    ctx.fillStyle = this.c.accent;
    ctx.fillText(seconds, 260, 48);
    ctx.globalAlpha = 1;

    // Timezone label
    ctx.font = this.f.label;
    ctx.fillStyle = this.c.textSecondary;
    ctx.fillText('WIB', 260, 62);

    // Divider
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(310, 15);
    ctx.lineTo(310, 65);
    ctx.stroke();

    // Tanggal Masehi
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const dateStr = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;

    ctx.font = this.f.medium;
    ctx.fillStyle = this.c.textPrimary;
    ctx.fillText(dateStr, 330, 38);

    // Tanggal Hijriah
    if (data.prayer?.hijri) {
      const hijri = data.prayer.hijri;
      ctx.font = this.f.small;
      ctx.fillStyle = this.c.accent2;
      ctx.fillText(`${hijri.day} ${hijri.month?.en} ${hijri.year} H`, 330, 62);
    }

    // Status indicators (kanan atas)
    ctx.textAlign = 'right';
    const statusX = this.w - 20;
    ctx.font = this.f.small;

    // API status dots
    const statuses = [
      { label: 'API', ok: data.apiStatus },
    ];

    statuses.forEach((s, i) => {
      const sx = statusX - i * 70;
      const dotColor = s.ok ? this.c.green : this.c.red;
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(sx - 40, 36, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.c.textSecondary;
      ctx.fillText(s.label, sx, 40);
    });

    ctx.textAlign = 'left'; // reset
  }

  // ---- Prayer Bar ----
  _drawPrayerBar(data) {
    const ctx = this.ctx;
    const y = this.l.headerHeight;
    const h = this.l.prayerBarHeight;

    // Background
    ctx.fillStyle = 'rgba(10,10,30,0.7)';
    ctx.fillRect(0, y, this.w, h);

    // Bottom line
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + h);
    ctx.lineTo(this.w, y + h);
    ctx.stroke();

    if (!data.prayer) return;

    const prayer = data.prayer;
    const cityInfo = data.currentCity;

    // Mosque icon + nama kota
    ctx.font = this.f.normal;
    ctx.fillStyle = this.c.yellow;
    ctx.textAlign = 'left';
    ctx.fillText(`\u2764 ${cityInfo.name} - ${cityInfo.label}`, 20, y + 30);

    // Separator
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.moveTo(230, y + 10);
    ctx.lineTo(230, y + h - 10);
    ctx.stroke();

    // Sholat berikutnya
    ctx.font = this.f.normal;
    ctx.fillStyle = this.c.textPrimary;
    ctx.fillText(`${prayer.nextPrayer || '-'}`, 250, y + 22);

    // Countdown besar
    if (prayer.countdown) {
      this._glowText(prayer.countdown, 250, y + 46, this.f.medium, this.c.accent, this.c.accent, 6);
    }

    // Daftar sholat (compact)
    if (prayer.timings) {
      const prayerList = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      let px = 480;

      prayerList.forEach((name) => {
        const time = prayer.timings[name];
        if (!time) return;
        const shortTime = time.substring(0, 5);
        const isNext = name === prayer.nextPrayer;

        // Highlight sholat berikutnya
        if (isNext) {
          this._roundRect(px - 4, y + 6, 100, h - 12, 4);
          ctx.fillStyle = 'rgba(0,212,255,0.1)';
          ctx.fill();
        }

        ctx.font = this.f.label;
        ctx.fillStyle = isNext ? this.c.accent : this.c.textSecondary;
        ctx.fillText(name, px, y + 22);

        ctx.font = this.f.small;
        ctx.fillStyle = isNext ? this.c.textPrimary : this.c.textMuted;
        ctx.fillText(shortTime, px, y + 42);

        px += 110;
      });
    }

    // Rotasi kota info (kanan)
    ctx.textAlign = 'right';
    ctx.font = this.f.small;
    ctx.fillStyle = this.c.textMuted;
    ctx.fillText(data.cityRotationLabel || '', this.w - 20, y + 30);
    ctx.textAlign = 'left';
  }

  // ---- Main Grid ----
  _drawMainGrid(data) {
    const { gridY, gridHeight, padding, gap } = this.l;
    const cw = this.colWidth;
    let cx = padding;

    // Card 1: Crypto
    this._drawCryptoCard(cx, gridY, cw, gridHeight, data.crypto);
    cx += cw + gap;

    // Card 2: Emas
    this._drawGoldCard(cx, gridY, cw, gridHeight, data.gold);
    cx += cw + gap;

    // Card 3: Kurs
    this._drawExchangeCard(cx, gridY, cw, gridHeight, data.exchange);
    cx += cw + gap;

    // Card 4: IHSG
    this._drawStockCard(cx, gridY, cw, gridHeight, data.stock);
  }

  // ---- Crypto Card ----
  _drawCryptoCard(x, y, w, h, cryptoData) {
    const ctx = this.ctx;
    const card = this._drawCard(x, y, w, h, 'CRYPTO', '\u25C9', this.c.accent);

    if (!cryptoData || !Array.isArray(cryptoData)) {
      ctx.font = this.f.normal;
      ctx.fillStyle = this.c.textMuted;
      ctx.fillText('Memuat data...', x + 12, card.contentY + 20);
      return;
    }

    cryptoData.forEach((coin, i) => {
      const cy = card.contentY + i * 70;

      // Symbol
      ctx.font = this.f.medium;
      ctx.fillStyle = this.c.textPrimary;
      ctx.textAlign = 'left';
      ctx.fillText(coin.symbol, x + 12, cy + 18);

      // Price IDR
      ctx.font = this.f.normal;
      ctx.fillStyle = this.c.textSecondary;
      ctx.fillText(this._fmtIDR(coin.price_idr), x + 70, cy + 18);

      // Price USD (small)
      ctx.font = this.f.small;
      ctx.fillStyle = this.c.textMuted;
      ctx.fillText(this._fmtUSD(coin.price_usd), x + 70, cy + 36);

      // Change percentage
      const changeColor = this._changeColor(coin.change_24h);
      const changeStr = this._fmtChange(coin.change_24h);

      ctx.textAlign = 'right';
      ctx.font = this.f.priceChange;
      ctx.fillStyle = changeColor;

      // Background pill untuk change
      if (changeStr) {
        const pillW = ctx.measureText(changeStr).width + 16;
        const pillX = x + w - 14 - pillW;
        this._roundRect(pillX, cy + 3, pillW, 22, 11);
        ctx.fillStyle = changeColor === this.c.green
          ? 'rgba(0,255,136,0.1)'
          : changeColor === this.c.red
            ? 'rgba(255,68,102,0.1)'
            : 'rgba(255,255,255,0.05)';
        ctx.fill();

        ctx.fillStyle = changeColor;
        ctx.fillText(changeStr, x + w - 14, cy + 19);
      }

      ctx.textAlign = 'left';

      // Mini separator
      if (i < cryptoData.length - 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.beginPath();
        ctx.moveTo(x + 10, cy + 52);
        ctx.lineTo(x + w - 10, cy + 52);
        ctx.stroke();
      }
    });
  }

  // ---- Gold Card ----
  _drawGoldCard(x, y, w, h, goldData) {
    const ctx = this.ctx;
    const card = this._drawCard(x, y, w, h, 'GOLD / EMAS', '\u25C6', this.c.yellow);

    if (!goldData) {
      ctx.font = this.f.normal;
      ctx.fillStyle = this.c.textMuted;
      ctx.fillText('Memuat data...', x + 12, card.contentY + 20);
      return;
    }

    // Gold World Price
    const y1 = card.contentY + 20;
    ctx.font = this.f.label;
    ctx.fillStyle = this.c.textSecondary;
    ctx.fillText('GOLD (per oz)', x + 12, y1);

    ctx.font = this.f.bigPrice;
    ctx.fillStyle = this.c.yellow;
    ctx.fillText(`$${this._fmt(goldData.gold_usd, 2)}`, x + 12, y1 + 36);

    const goldChange = this._fmtChange(goldData.change);
    ctx.font = this.f.priceChange;
    ctx.fillStyle = this._changeColor(goldData.change);
    ctx.fillText(goldChange, x + 12, y1 + 58);

    // IDR conversion
    ctx.font = this.f.small;
    ctx.fillStyle = this.c.textMuted;
    ctx.fillText(`~${this._fmtIDR(goldData.gold_usd * 15800)}`, x + 130, y1 + 58);

    // Separator
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(x + 10, y1 + 75);
    ctx.lineTo(x + w - 10, y1 + 75);
    ctx.stroke();

    // Antam Price
    const y2 = y1 + 90;
    ctx.font = this.f.label;
    ctx.fillStyle = this.c.textSecondary;
    ctx.fillText('ANTAM (per gram)', x + 12, y2);

    if (goldData.antam_idr) {
      ctx.font = this.f.medium;
      ctx.fillStyle = this.c.yellow;
      ctx.fillText(this._fmtIDR(goldData.antam_idr), x + 12, y2 + 28);
    }

    // Antam per gram indicator (visual bar)
    const barY = y2 + 42;
    const barW = w - 24;
    const barH = 6;
    this._roundRect(x + 12, barY, barW, barH, 3);

    const barGrad = this._gradient(x + 12, barY, barW, barH, '#ffd700', '#ff8c00', false);
    ctx.fillStyle = barGrad;
    ctx.fill();

    // Additional info
    ctx.font = this.f.cityLabel;
    ctx.fillStyle = this.c.textMuted;
    ctx.fillText('Antam = Logam Mulia PT Aneka Tambang', x + 12, barY + 24);
  }

  // ---- Exchange Card ----
  _drawExchangeCard(x, y, w, h, exchangeData) {
    const ctx = this.ctx;
    const card = this._drawCard(x, y, w, h, 'KURS MATA UANG', '\u25B2', this.c.orange);

    if (!exchangeData) {
      ctx.font = this.f.normal;
      ctx.fillStyle = this.c.textMuted;
      ctx.fillText('Memuat data...', x + 12, card.contentY + 20);
      return;
    }

    const pairs = [
      { label: 'USD/IDR', value: exchangeData.usd_idr, prev: exchangeData.prev_usd },
      { label: 'EUR/IDR', value: exchangeData.eur_idr },
      { label: 'GBP/IDR', value: exchangeData.gbp_idr },
      { label: 'JPY/IDR', value: exchangeData.jpy_idr },
      { label: 'CNY/IDR', value: exchangeData.cny_idr },
    ];

    pairs.forEach((pair, i) => {
      const py = card.contentY + i * 55;

      // Pair label
      ctx.font = this.f.normal;
      ctx.fillStyle = this.c.textPrimary;
      ctx.fillText(pair.label, x + 12, py + 16);

      // Value
      if (i === 0) {
        // USD - featured
        ctx.font = this.f.medium;
        ctx.fillStyle = this.c.orange;
        ctx.fillText(this._fmt(pair.value), x + 12, py + 40);

        // Change
        const changeStr = this._fmtChange(exchangeData.change);
        ctx.textAlign = 'right';
        ctx.font = this.f.priceChange;
        ctx.fillStyle = this._changeColor(exchangeData.change);
        ctx.fillText(changeStr, x + w - 14, py + 40);
        ctx.textAlign = 'left';
      } else {
        ctx.font = this.f.small;
        ctx.fillStyle = this.c.textSecondary;
        ctx.fillText(this._fmt(pair.value), x + 12, py + 38);
      }

      // Separator
      if (i < pairs.length - 1 && i !== 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.beginPath();
        ctx.moveTo(x + 10, py + 48);
        ctx.lineTo(x + w - 10, py + 48);
        ctx.stroke();
      }
    });
  }

  // ---- Stock Card ----
  _drawStockCard(x, y, w, h, stockData) {
    const ctx = this.ctx;
    const card = this._drawCard(x, y, w, h, 'SAHAM / IHSG', '\u25A0', this.c.green);

    if (!stockData || !stockData.ihsg) {
      ctx.font = this.f.normal;
      ctx.fillStyle = this.c.textMuted;
      ctx.fillText('Memuat data...', x + 12, card.contentY + 20);
      return;
    }

    const ihsg = stockData.ihsg;

    // IHSG Title
    ctx.font = this.f.label;
    ctx.fillStyle = this.c.textSecondary;
    ctx.fillText('Indeks Harga Saham Gabungan', x + 12, card.contentY + 14);

    // IHSG Value - besar
    ctx.font = this.f.bigPrice;
    const ihsgColor = this._changeColor(ihsg.change);
    this._glowText(this._fmt(ihsg.value, 2), x + 12, card.contentY + 52, this.f.bigPrice, ihsgColor, ihsgColor, 8);

    // IHSG Change
    const ihsgChangeStr = this._fmtChange(ihsg.change);
    const pointChange = ihsg.value - ihsg.prevClose;
    const pointStr = `${pointChange >= 0 ? '+' : ''}${pointChange.toFixed(2)}`;

    ctx.font = this.f.medium;
    ctx.fillStyle = ihsgColor;
    ctx.fillText(`${ihsgChangeStr}  (${pointStr})`, x + 12, card.contentY + 78);

    // Visual bar
    const barY = card.contentY + 90;
    const barW = w - 24;
    const barH = 8;
    this._roundRect(x + 12, barY, barW, barH, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fill();

    // Fill bar based on change
    const fillW = Math.min(barW, Math.max(0, Math.abs(ihsg.change) * 100));
    if (fillW > 0) {
      this._roundRect(x + 12, barY, fillW, barH, 4);
      ctx.fillStyle = ihsgColor;
      ctx.globalAlpha = 0.4;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Market info
    const now = new Date();
    const hour = now.getUTCHours() + 7; // WIB
    const isMarketOpen = hour >= 9 && hour < 15 && now.getDay() >= 1 && now.getDay() <= 5;
    const marketStatus = isMarketOpen ? 'MARKET OPEN' : 'MARKET CLOSED';
    const marketColor = isMarketOpen ? this.c.green : this.c.red;

    ctx.font = this.f.label;
    ctx.fillStyle = marketColor;
    ctx.fillText(marketStatus, x + 12, barY + 30);

    // Trading time
    ctx.fillStyle = this.c.textMuted;
    ctx.fillText('09:00 - 15:00 WIB', x + 12, barY + 46);

    // Mini market summary
    ctx.fillText('IDX | Bursa Efek Indonesia', x + 12, barY + 62);
  }

  // ---- Weather Section ----
  _drawWeather(data) {
    const ctx = this.ctx;
    const { weatherY, weatherHeight, padding, gap } = this.l;
    const y = weatherY;
    const w = this.w - padding * 2;

    // Card background
    this._roundRect(padding, y, w, weatherHeight, this.l.borderRadius);
    ctx.fillStyle = 'rgba(17,17,51,0.85)';
    ctx.fill();
    this._roundRect(padding, y, w, weatherHeight, this.l.borderRadius);
    const borderGrad = this._gradient(padding, y, w, weatherHeight, this.c.accent2, 'rgba(0,0,0,0)', false);
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Top accent
    ctx.fillStyle = this.c.accent2;
    ctx.fillRect(padding + this.l.borderRadius, y, w - this.l.borderRadius * 2, 2);

    // Title
    ctx.font = this.f.label;
    ctx.fillStyle = this.c.textSecondary;
    ctx.textAlign = 'left';
    ctx.fillText('\u2600 CUACA HARI INI', padding + 12, y + 22);

    if (!data.weather) return;

    const weather = data.weather;

    // City name
    ctx.font = this.f.medium;
    ctx.fillStyle = this.c.textPrimary;
    ctx.fillText(weather.city || '-', padding + 12, y + 50);

    // Temperature - besar
    ctx.font = '44px "DejaVu Sans Bold"';
    ctx.fillStyle = this.c.textPrimary;
    const tempStr = `${Math.round(weather.temp)}\u00B0C`;
    ctx.fillText(tempStr, padding + 12, y + 100);

    // Feels like
    ctx.font = this.f.small;
    ctx.fillStyle = this.c.textMuted;
    ctx.fillText(`Terasa ${Math.round(weather.tempFeel)}\u00B0C`, padding + 120, y + 100);

    // Description
    ctx.font = this.f.normal;
    ctx.fillStyle = this.c.accent2;
    const descText = (weather.description || '-').charAt(0).toUpperCase() + (weather.description || '-').slice(1);
    ctx.fillText(descText, padding + 120, y + 76);

    // Weather details - grid
    const details = [
      { label: 'Kelembaban', value: `${weather.humidity}%`, icon: '\u25CF' },
      { label: 'Angin', value: `${weather.wind} km/h`, icon: '\u25CF' },
      { label: 'Tekanan', value: `${weather.pressure} hPa`, icon: '\u25CF' },
      { label: 'Visibility', value: `${(weather.visibility / 1000).toFixed(1)} km`, icon: '\u25CF' },
      { label: 'Clouds', value: `${weather.clouds}%`, icon: '\u25CF' },
    ];

    const detailStartX = 370;
    const detailGap = 160;

    details.forEach((d, i) => {
      const dx = detailStartX + (i % 3) * detailGap;
      const dy = y + 44 + Math.floor(i / 3) * 50;

      ctx.font = this.f.label;
      ctx.fillStyle = this.c.textMuted;
      ctx.fillText(d.label, dx, dy);

      ctx.font = this.f.normal;
      ctx.fillStyle = this.c.textPrimary;
      ctx.fillText(d.value, dx, dy + 20);
    });

    // Sunrise/Sunset
    if (weather.sunrise && weather.sunset) {
      const sunrise = new Date(weather.sunrise * 1000);
      const sunset = new Date(weather.sunset * 1000);
      const srStr = `${String(sunrise.getHours()).padStart(2, '0')}:${String(sunrise.getMinutes()).padStart(2, '0')}`;
      const ssStr = `${String(sunset.getHours()).padStart(2, '0')}:${String(sunset.getMinutes()).padStart(2, '0')}`;

      ctx.font = this.f.label;
      ctx.fillStyle = this.c.textMuted;
      ctx.fillText('Matahari', 870, y + 44);

      ctx.font = this.f.small;
      ctx.fillStyle = this.c.yellow;
      ctx.fillText(`\u2191 ${srStr}`, 870, y + 64);
      ctx.fillText(`\u2193 ${ssStr}`, 950, y + 64);
    }
  }

  // ---- Footer ----
  _drawFooter(data) {
    const ctx = this.ctx;
    const { footerY, footerHeight } = this.l;
    const y = footerY;

    // Background
    const footerBg = this._gradient(0, y, this.w, footerHeight, 'rgba(13,13,43,0.9)', 'rgba(5,5,16,0.9)');
    ctx.fillStyle = footerBg;
    ctx.fillRect(0, y, this.w, footerHeight);

    // Top border
    const borderGrad = this._gradient(0, y, this.w, 2, this.c.accent2, this.c.accent, false);
    ctx.fillStyle = borderGrad;
    ctx.fillRect(0, y, this.w, 2);

    // Radio indicator
    const radioPulse = 0.6 + Math.sin(this._animFrame * 0.08) * 0.4;
    ctx.fillStyle = `rgba(0,255,136,${radioPulse})`;
    ctx.beginPath();
    ctx.arc(28, y + 30, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = this.f.small;
    ctx.fillStyle = this.c.textSecondary;
    ctx.textAlign = 'left';
    ctx.fillText('LIVE  |  Lofi Radio Streaming', 42, y + 34);

    // Channel branding
    ctx.textAlign = 'center';
    ctx.font = this.f.label;
    ctx.fillStyle = this.c.textMuted;
    ctx.fillText('Indonesia Live Dashboard  |  Data Real-Time 24/7', this.w / 2, y + 28);

    ctx.font = this.f.cityLabel;
    ctx.fillText('Crypto \u2022 Emas \u2022 Kurs \u2022 Saham \u2022 Cuaca \u2022 Jadwal Sholat', this.w / 2, y + 50);

    // FPS indicator
    ctx.textAlign = 'right';
    ctx.font = this.f.cityLabel;
    ctx.fillStyle = this.c.textMuted;
    ctx.fillText(`${config.frame.fps} FPS`, this.w - 20, y + 34);

    ctx.textAlign = 'left'; // reset
  }
}

module.exports = Renderer;
