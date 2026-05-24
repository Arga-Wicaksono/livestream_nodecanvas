// ============================================
// STREAM DASHBOARD 24/7 - FFmpeg Streamer
// Pipe raw RGBA frames -> FFmpeg -> YouTube RTMP
// ============================================

const { spawn } = require('child_process');
const config = require('./config');

class Streamer {
  constructor() {
    this.ffmpeg = null;
    this.isStreaming = false;
    this.frameCount = 0;
    this.startTime = null;
    this.radioUrl = null;
    this.radioIndex = 0;
  }

  // ---- Start streaming ----
  start(onReady) {
    if (this.isStreaming) {
      console.log('[STREAMER] Already streaming');
      return;
    }

    const { url, key } = config.rtmp;
    const { width, height, fps } = config.frame;

    if (!key || key === 'YOUR_STREAM_KEY_HERE') {
      console.error('[STREAMER] ERROR: YouTube RTMP key not set! Set YOUTUBE_RTMP_KEY in .env');
      process.exit(1);
    }

    const rtmpUrl = `${url}/${key}`;
    this.radioUrl = config.radio.urls[0];
    this.radioIndex = 0;

    // FFmpeg arguments
    const args = [
      // Video input: raw RGBA from stdin
      '-f', 'rawvideo',
      '-pix_fmt', 'rgba',
      '-s', `${width}x${height}`,
      '-r', String(fps),
      '-i', '-',

      // Audio input: lofi radio stream
      '-i', this.radioUrl,

      // Video codec
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-tune', 'stillimage',
      '-crf', '23',
      '-b:v', '2500k',
      '-maxrate', '2500k',
      '-bufsize', '3500k',
      '-pix_fmt', 'yuv420p',

      // Audio codec
      '-c:a', 'aac',
      '-b:a', '128k',
      '-ar', '44100',

      // Metadata
      '-metadata', 'title=Indonesia Live Dashboard 24/7',
      '-metadata', 'comment=Real-time Crypto, Emas, Kurs, Saham, Cuaca, Jadwal Sholat',

      // Output
      '-f', 'flv',
      '-flvflags', 'no_duration_filesize',
      rtmpUrl,
    ];

    console.log('[STREAMER] Starting FFmpeg...');
    console.log(`[STREAMER] RTMP: ${url}/[KEY]`);
    console.log(`[STREAMER] Resolution: ${width}x${height} @ ${fps}fps`);
    console.log(`[STREAMER] Audio: ${this.radioUrl}`);

    try {
      this.ffmpeg = spawn('ffmpeg', args, {
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      this.startTime = Date.now();
      this.frameCount = 0;
      this.isStreaming = true;

      // Handle stderr (FFmpeg logs)
      this.ffmpeg.stderr.on('data', (data) => {
        const msg = data.toString().trim();
        // Only log important messages
        if (msg.includes('frame=') || msg.includes('error') || msg.includes('Error') || msg.includes('rtmp')) {
          console.log(`[FFMPEG] ${msg}`);
        }
      });

      // Handle stdout
      this.ffmpeg.stdout.on('data', (data) => {
        // FLV output - usually nothing, but log if any
      });

      // Handle FFmpeg exit
      this.ffmpeg.on('close', (code) => {
        console.log(`[STREAMER] FFmpeg exited with code ${code}`);
        this.isStreaming = false;
        this.ffmpeg = null;

        if (code !== 0) {
          console.log('[STREAMER] Attempting restart in 5 seconds...');
          setTimeout(() => this.start(onReady), 5000);
        }
      });

      // Handle FFmpeg error
      this.ffmpeg.on('error', (err) => {
        console.error(`[STREAMER] FFmpeg error: ${err.message}`);
      });

      // Wait a bit for FFmpeg to initialize
      setTimeout(() => {
        if (this.isStreaming && onReady) {
          onReady();
        }
      }, 2000);

    } catch (err) {
      console.error(`[STREAMER] Failed to start FFmpeg: ${err.message}`);
      console.error('[STREAMER] Make sure FFmpeg is installed: sudo apt install ffmpeg');
      process.exit(1);
    }
  }

  // ---- Write a single frame ----
  writeFrame(imageData) {
    if (!this.isStreaming || !this.ffmpeg || !this.ffmpeg.stdin.writable) {
      return false;
    }

    try {
      // imageData is a Buffer from canvas.getImageData().data
      this.ffmpeg.stdin.write(imageData);
      this.frameCount++;

      // Log stats every 900 frames (~30 detik di 30fps)
      if (this.frameCount % 900 === 0) {
        const elapsed = (Date.now() - this.startTime) / 1000;
        const actualFps = (this.frameCount / elapsed).toFixed(1);
        console.log(`[STREAMER] Stats: ${this.frameCount} frames | ${actualFps} avg fps | ${Math.floor(elapsed)}s uptime`);
      }

      return true;
    } catch (err) {
      console.error(`[STREAMER] Frame write error: ${err.message}`);
      this.isStreaming = false;
      return false;
    }
  }

  // ---- Stop streaming ----
  stop() {
    if (this.ffmpeg) {
      console.log('[STREAMER] Stopping stream...');
      this.ffmpeg.stdin.end();
      setTimeout(() => {
        if (this.ffmpeg) {
          this.ffmpeg.kill('SIGTERM');
        }
      }, 3000);
    }
    this.isStreaming = false;
  }

  // ---- Get stream status ----
  getStatus() {
    const elapsed = this.startTime ? (Date.now() - this.startTime) / 1000 : 0;
    return {
      isStreaming: this.isStreaming,
      frameCount: this.frameCount,
      uptime: elapsed,
      uptimeStr: this._formatUptime(elapsed),
      radioUrl: this.radioUrl,
    };
  }

  _formatUptime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}

module.exports = Streamer;
