// ============================================
// STREAM DASHBOARD 24/7 - City Data & Rotation
// ============================================

const CITIES = [
  {
    name: 'Jakarta',
    lat: -6.2088,
    lon: 106.8456,
    country: 'Indonesia',
    timezone: 'Asia/Jakarta',
    prayerCity: 'Jakarta',
    prayerCountry: 'Indonesia',
    label: 'DKI Jakarta',
  },
  {
    name: 'Surabaya',
    lat: -7.2575,
    lon: 112.7521,
    country: 'Indonesia',
    timezone: 'Asia/Jakarta',
    prayerCity: 'Surabaya',
    prayerCountry: 'Indonesia',
    label: 'Jawa Timur',
  },
  {
    name: 'Bandung',
    lat: -6.9175,
    lon: 107.6191,
    country: 'Indonesia',
    timezone: 'Asia/Jakarta',
    prayerCity: 'Bandung',
    prayerCountry: 'Indonesia',
    label: 'Jawa Barat',
  },
  {
    name: 'Medan',
    lat: 3.5952,
    lon: 98.6722,
    country: 'Indonesia',
    timezone: 'Asia/Jakarta',
    prayerCity: 'Medan',
    prayerCountry: 'Indonesia',
    label: 'Sumatera Utara',
  },
  {
    name: 'Semarang',
    lat: -6.9666,
    lon: 110.4196,
    country: 'Indonesia',
    timezone: 'Asia/Jakarta',
    prayerCity: 'Semarang',
    prayerCountry: 'Indonesia',
    label: 'Jawa Tengah',
  },
  {
    name: 'Makassar',
    lat: -5.1477,
    lon: 119.4327,
    country: 'Indonesia',
    timezone: 'Asia/Makassar',
    prayerCity: 'Makassar',
    prayerCountry: 'Indonesia',
    label: 'Sulawesi Selatan',
  },
  {
    name: 'Denpasar',
    lat: -8.6500,
    lon: 115.2167,
    country: 'Indonesia',
    timezone: 'Asia/Makassar',
    prayerCity: 'Denpasar',
    prayerCountry: 'Indonesia',
    label: 'Bali',
  },
  {
    name: 'Yogyakarta',
    lat: -7.7956,
    lon: 110.3695,
    country: 'Indonesia',
    timezone: 'Asia/Jakarta',
    prayerCity: 'Yogyakarta',
    prayerCountry: 'Indonesia',
    label: 'DIY',
  },
  {
    name: 'Palembang',
    lat: -2.9761,
    lon: 104.7754,
    country: 'Indonesia',
    timezone: 'Asia/Jakarta',
    prayerCity: 'Palembang',
    prayerCountry: 'Indonesia',
    label: 'Sumatera Selatan',
  },
  {
    name: 'Balikpapan',
    lat: -1.2379,
    lon: 116.8529,
    country: 'Indonesia',
    timezone: 'Asia/Makassar',
    prayerCity: 'Balikpapan',
    prayerCountry: 'Indonesia',
    label: 'Kalimantan Timur',
  },
  {
    name: 'Pontianak',
    lat: -0.0263,
    lon: 109.3425,
    country: 'Indonesia',
    timezone: 'Asia/Pontianak',
    prayerCity: 'Pontianak',
    prayerCountry: 'Indonesia',
    label: 'Kalimantan Barat',
  },
  {
    name: 'Manado',
    lat: 1.4748,
    lon: 124.8421,
    country: 'Indonesia',
    timezone: 'Asia/Makassar',
    prayerCity: 'Manado',
    prayerCountry: 'Indonesia',
    label: 'Sulawesi Utara',
  },
];

class CityRotator {
  constructor(intervalSeconds = 300) {
    this.cities = CITIES;
    this.currentIndex = 0;
    this.intervalMs = intervalSeconds * 1000;
    this.lastRotation = Date.now();
  }

  getCurrent() {
    return this.cities[this.currentIndex];
  }

  getNext() {
    const nextIndex = (this.currentIndex + 1) % this.cities.length;
    return this.cities[nextIndex];
  }

  checkRotation() {
    if (Date.now() - this.lastRotation >= this.intervalMs) {
      this.currentIndex = (this.currentIndex + 1) % this.cities.length;
      this.lastRotation = Date.now();
      return true; // rotated
    }
    return false; // no rotation
  }

  getTimeUntilNextRotation() {
    const elapsed = Date.now() - this.lastRotation;
    const remaining = Math.max(0, this.intervalMs - elapsed);
    return Math.ceil(remaining / 1000);
  }

  // Dapatkan info countdown rotasi kota (misalnya "Bandung (5:00)")
  getRotationLabel() {
    const remaining = this.getTimeUntilNextRotation();
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    const next = this.getNext();
    const timeStr = minutes > 0
      ? `${minutes}:${String(seconds).padStart(2, '0')}`
      : `0:${String(seconds).padStart(2, '0')}`;
    return `${next.name} dalam ${timeStr}`;
  }
}

module.exports = { CITIES, CityRotator };
