import { RadioSynthFlavor, WorldRadioPreset } from '../data/content';

export interface LiveRadioStation {
  stationuuid: string;
  name: string;
  url: string;
  country: string;
  tags: string;
  codec: string;
  bitrate: number;
  favicon?: string;
}

const RADIO_BROWSER_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
];

function formatStationTags(rawTags: unknown, fallbackTags: string): string {
  const source = typeof rawTags === 'string' && rawTags.trim() ? rawTags : fallbackTags;
  const cleaned = source
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 4);
  return cleaned.join(', ');
}

function hasDisallowedPresetTag(tags: string, preset?: WorldRadioPreset): boolean {
  if (!preset || !preset.excludedTags || preset.excludedTags.length === 0) return false;
  const lower = tags.toLowerCase();
  return preset.excludedTags.some((bad) => lower.includes(bad.toLowerCase()));
}

function buildCuratedStations(preset: WorldRadioPreset): LiveRadioStation[] {
  const list: LiveRadioStation[] = [];
  const curated = preset.curatedStations ?? [];
  curated.forEach((entry, idx) => {
    if (!entry.url.startsWith('https://')) return;
    list.push({
      stationuuid: `${preset.id}_curated_${idx}`,
      name: entry.name,
      url: entry.url,
      country: entry.country,
      tags: entry.tags,
      codec: entry.codec ?? 'MP3',
      bitrate: 128,
    });
  });

  preset.fallbackUrls.forEach((url, idx) => {
    if (url.startsWith('https://') && !list.some((s) => s.url === url)) {
      list.push({
        stationuuid: `${preset.id}_fb_${idx}`,
        name: `${preset.shortLabel} Direct #${idx + 1}`,
        url,
        country: preset.countryName || preset.countryCode || 'Global',
        tags: preset.searchTag || preset.shortLabel.toLowerCase(),
        codec: 'MP3',
        bitrate: 128,
      });
    }
  });
  return list;
}

function sanitizeStations(raw: unknown[], presetFallback?: WorldRadioPreset): LiveRadioStation[] {
  const curatedFirst = presetFallback?.prioritizeCuratedFirst ? buildCuratedStations(presetFallback) : [];
  const list: LiveRadioStation[] = [...curatedFirst];

  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Record<string, unknown>;
    const resolved =
      typeof item.url_resolved === 'string'
        ? item.url_resolved
        : typeof item.url === 'string'
          ? item.url
          : '';
    if (!resolved.startsWith('https://')) continue;
    // Skip playlist wrappers (.pls/.m3u) when raw audio streams exist
    if (/\.(pls|m3u)(\?|$)/i.test(resolved)) continue;
    if (list.some((s) => s.url === resolved)) continue;

    const tags = formatStationTags(item.tags, presetFallback?.searchTag ?? '');
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 64) : 'Live Radio';
    if (hasDisallowedPresetTag(`${tags},${name}`, presetFallback)) continue;

    list.push({
      stationuuid:
        typeof item.stationuuid === 'string'
          ? item.stationuuid
          : `rb_${Math.random().toString(36).slice(2, 9)}`,
      name,
      url: resolved,
      country:
        typeof item.country === 'string' && item.country.trim()
          ? item.country.trim().slice(0, 32)
          : presetFallback?.countryName || 'Global',
      tags: tags || presetFallback?.searchTag || 'music',
      codec: typeof item.codec === 'string' ? item.codec : 'MP3',
      bitrate: typeof item.bitrate === 'number' ? item.bitrate : 128,
    });
  }

  if (presetFallback && !presetFallback.prioritizeCuratedFirst) {
    for (const curated of buildCuratedStations(presetFallback)) {
      if (!list.some((s) => s.url === curated.url)) {
        list.push(curated);
      }
    }
  }

  return list.slice(0, 14);
}

export async function fetchLiveRadioByPreset(
  preset: WorldRadioPreset,
): Promise<LiveRadioStation[]> {
  const params = new URLSearchParams({
    is_https: 'true',
    hidebroken: 'true',
    order: 'clickcount',
    reverse: 'true',
    limit: '18',
  });
  if (preset.searchTag) params.set('tag', preset.searchTag);
  if (preset.countryCode && !preset.omitCountryFilter) {
    params.set('countrycode', preset.countryCode);
  }

  for (const host of RADIO_BROWSER_MIRRORS) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4500);
      const res = await fetch(`${host}/json/stations/search?${params.toString()}`, {
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (!res.ok) continue;
      const json = (await res.json()) as unknown[];
      const stations = sanitizeStations(Array.isArray(json) ? json : [], preset);
      if (stations.length > 0) return stations;
    } catch {
      // Try next mirror cleanly
    }
  }

  return sanitizeStations([], preset);
}

export async function searchLiveWorldRadio(rawQuery: string): Promise<LiveRadioStation[]> {
  const q = rawQuery.trim();
  if (!q) return [];

  const params = new URLSearchParams({
    name: q,
    is_https: 'true',
    hidebroken: 'true',
    order: 'clickcount',
    reverse: 'true',
    limit: '12',
  });

  // Also allow tag or country matching via Radio Browser advanced search
  const tagParams = new URLSearchParams({
    tag: q.toLowerCase(),
    is_https: 'true',
    hidebroken: 'true',
    order: 'clickcount',
    reverse: 'true',
    limit: '10',
  });

  const countryParams = new URLSearchParams({
    country: q,
    is_https: 'true',
    hidebroken: 'true',
    order: 'clickcount',
    reverse: 'true',
    limit: '10',
  });

  for (const host of RADIO_BROWSER_MIRRORS) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4800);
      const [byName, byCountry, byTag] = await Promise.all([
        fetch(`${host}/json/stations/search?${params.toString()}`, {
          signal: controller.signal,
        })
          .then((r) => (r.ok ? r.json() : []))
          .catch(() => []),
        fetch(`${host}/json/stations/search?${countryParams.toString()}`, {
          signal: controller.signal,
        })
          .then((r) => (r.ok ? r.json() : []))
          .catch(() => []),
        fetch(`${host}/json/stations/search?${tagParams.toString()}`, {
          signal: controller.signal,
        })
          .then((r) => (r.ok ? r.json() : []))
          .catch(() => []),
      ]);
      window.clearTimeout(timeout);

      const combined = [
        ...(Array.isArray(byCountry) ? byCountry : []),
        ...(Array.isArray(byTag) ? byTag : []),
        ...(Array.isArray(byName) ? byName : []),
      ];
      const cleaned = sanitizeStations(combined);
      if (cleaned.length > 0) return cleaned;
    } catch {
      // Fallback to next mirror
    }
  }

  return [];
}

/**
 * Genre-Authentic Built-In Web Audio Synthesizer
 * Automatically engages if any external HTTPS stream fails or buffers,
 * and ensures 90s West Coast Hip-Hop/Funk, Tokyo City Pop, Jazz, Lo-Fi,
 * and Solo Piano each sound unmistakably true to their genre.
 */
export class AmbientRadioSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timerId: number | null = null;
  private suspendTimerId: number | null = null;
  private step = 0;
  private volume = 0.55;
  private flavor: RadioSynthFlavor = 'piano';
  private active = false;

  start(flavor: RadioSynthFlavor, volume = 0.55) {
    this.flavor = flavor;
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.suspendTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.suspendTimerId);
      this.suspendTimerId = null;
    }
    if (this.active) {
      this.setFlavor(flavor);
      this.setVolume(this.volume);
      return;
    }
    if (typeof window === 'undefined') return;

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;

    if (!this.ctx) {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume * 0.34;
      this.master.connect(this.ctx.destination);
    } else if (this.master) {
      this.master.gain.setValueAtTime(this.volume * 0.34, this.ctx.currentTime);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }

    this.active = true;
    this.step = 0;
    this.playStep();
    const intervalMs =
      flavor === 'funk'
        ? 280
        : flavor === 'citypop'
          ? 360
          : flavor === 'lofi'
            ? 440
            : flavor === 'jazz'
              ? 640
              : 1120;
    this.timerId = window.setInterval(() => this.playStep(), intervalMs);
  }

  setFlavor(flavor: RadioSynthFlavor) {
    const changed = this.flavor !== flavor;
    this.flavor = flavor;
    if (this.active && changed) {
      this.stop();
      this.start(flavor, this.volume);
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.master) {
      try {
        this.master.gain.setTargetAtTime(this.volume * 0.34, this.ctx.currentTime, 0.06);
      } catch {
        // Ignore ramp race
      }
    }
  }

  stop() {
    this.active = false;
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.suspendTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.suspendTimerId);
      this.suspendTimerId = null;
    }
    if (this.ctx && this.master) {
      try {
        this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      } catch {
        // Ignore close race
      }
      if (typeof window !== 'undefined') {
        const currentCtx = this.ctx;
        this.suspendTimerId = window.setTimeout(() => {
          this.suspendTimerId = null;
          if (!this.active && this.ctx === currentCtx && currentCtx.state === 'running') {
            void currentCtx.suspend().catch(() => undefined);
          }
        }, 160);
      }
    }
  }

  dispose() {
    if (this.suspendTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.suspendTimerId);
      this.suspendTimerId = null;
    }
    this.stop();
    if (this.suspendTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.suspendTimerId);
      this.suspendTimerId = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.master = null;
    }
  }

  private triggerKick(now: number, punch = 135, tail = 0.24, level = 0.28) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(punch, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + tail);
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + tail + 0.04);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + tail + 0.06);
  }

  private triggerSnare(now: number, bright = 1800, level = 0.14) {
    if (!this.ctx || !this.master) return;
    const dur = 0.14;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(bright, now);
    filter.Q.setValueAtTime(0.9, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(now);
    noise.stop(now + dur);
  }

  private triggerHat(now: number, level = 0.045) {
    if (!this.ctx || !this.master) return;
    const dur = 0.045;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6200, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + dur);
  }

  private playTone(
    freq: number,
    now: number,
    dur: number,
    wave: OscillatorType,
    level: number,
    cutoff = 2400,
    slideToFreq?: number,
  ) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + Math.min(0.18, dur * 0.6));
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);

    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(level, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  private playStep() {
    if (!this.ctx || !this.master || !this.active) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const now = this.ctx.currentTime;
    const s = this.step++;

    if (this.flavor === 'funk') {
      // 90s West Coast Boom-Bap & G-Funk (kick, snare clap, saw bass, high G-Funk whistle lead)
      const beat = s % 8;
      if (beat === 0 || beat === 3 || beat === 6) this.triggerKick(now, 145, 0.22, 0.3);
      if (beat === 2 || beat === 6) this.triggerSnare(now, 1950, 0.16);
      if (beat % 2 === 1) this.triggerHat(now, 0.05);

      const bassNotes = [82.41, 82.41, 98.0, 110.0, 73.42, 82.41, 98.0, 65.41];
      this.playTone(bassNotes[beat], now, 0.26, 'sawtooth', 0.14, 480);

      if (beat === 0 || beat === 4) {
        const gfChords = [
          [164.81, 246.94, 329.63, 392.0],
          [146.83, 220.0, 293.66, 349.23],
        ];
        gfChords[(s >> 2) % gfChords.length].forEach((f) =>
          this.playTone(f, now, 0.42, 'triangle', 0.045, 1400),
        );
      }

      // Signature high portamento G-Funk sine whistle lead
      const leadSeq = [659.25, 783.99, 880.0, 783.99, 659.25, 587.33];
      if (beat === 1 || beat === 5) {
        const idx = (s >> 1) % leadSeq.length;
        const nextF = leadSeq[(idx + 1) % leadSeq.length];
        this.playTone(leadSeq[idx], now, 0.48, 'sine', 0.09, 3200, nextF);
      }
      return;
    }

    if (this.flavor === 'citypop') {
      // 80s Tokyo City Pop FM Rhodes + bouncy octave slap bass + crisp backbeat
      const beat = s % 8;
      if (beat === 0 || beat === 4) this.triggerKick(now, 120, 0.18, 0.22);
      if (beat === 2 || beat === 6) this.triggerSnare(now, 2400, 0.1);
      this.triggerHat(now, beat % 2 === 0 ? 0.04 : 0.025);

      const bassLine = [146.83, 293.66, 98.0, 196.0, 130.81, 261.63, 110.0, 220.0];
      this.playTone(bassLine[beat], now, 0.28, 'triangle', 0.13, 950);

      const rhodesChords = [
        [293.66, 349.23, 440.0, 523.25], // Dm7
        [196.0, 293.66, 392.0, 493.88], // G13
        [261.63, 329.63, 493.88, 587.33], // Cmaj9
        [220.0, 329.63, 392.0, 493.88], // Am9
      ];
      if (beat === 0 || beat === 3 || beat === 5) {
        const chord = rhodesChords[Math.floor(s / 8) % rhodesChords.length];
        chord.forEach((f, idx) =>
          this.playTone(f, now + idx * 0.025, 0.65, idx === 3 ? 'sine' : 'triangle', 0.045, 2500),
        );
      }
      return;
    }

    if (this.flavor === 'lofi') {
      // Dusty rainy study Lo-Fi beats + warm low-passed electric piano chords
      const beat = s % 8;
      if (beat === 0 || beat === 5) this.triggerKick(now, 105, 0.22, 0.22);
      if (beat === 2 || beat === 6) this.triggerSnare(now, 1150, 0.075);

      const lofiChords = [
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 349.23, 440.0],
        [164.81, 246.94, 293.66, 392.0],
      ];
      if (beat === 0 || beat === 4) {
        const chord = lofiChords[Math.floor(s / 4) % lofiChords.length];
        chord.forEach((f, idx) =>
          this.playTone(f * 0.998, now + idx * 0.04, 1.35, 'triangle', 0.045, 860),
        );
      }
      return;
    }

    if (this.flavor === 'jazz') {
      // Late-Night Jazz Lounge: brushed ride + upright walking bass + warm 9th comping
      const beat = s % 4;
      this.triggerHat(now, beat === 1 || beat === 3 ? 0.055 : 0.03);
      const walkBass = [130.81, 146.83, 155.56, 174.61, 196.0, 220.0, 233.08, 196.0];
      this.playTone(walkBass[s % walkBass.length], now, 0.55, 'sine', 0.16, 650);

      const jazzChords = [
        [261.63, 311.13, 392.0, 466.16],
        [174.61, 220.0, 311.13, 392.0],
        [233.08, 293.66, 349.23, 440.0],
        [196.0, 246.94, 311.13, 392.0],
      ];
      if (beat === 0 || beat === 2) {
        const chord = jazzChords[Math.floor(s / 4) % jazzChords.length];
        chord.forEach((f, idx) =>
          this.playTone(f, now + idx * 0.045, 1.15, 'triangle', 0.042, 1650),
        );
      }
      return;
    }

    // Solo Classical Conservatory Piano
    const pianoBank = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0],
    ];
    const chord = pianoBank[s % pianoBank.length];
    chord.forEach((freq, idx) => {
      this.playTone(freq, now + idx * 0.06, 1.85, idx === 0 ? 'sine' : 'triangle', 0.048, 2100);
    });
    if (s % 2 === 1) {
      const topFreq = chord[chord.length - 1] * 2;
      this.playTone(topFreq, now + 0.36, 1.55, 'sine', 0.055, 2800);
    }
  }
}
