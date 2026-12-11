// Layer 1 procedural Web Audio engine with an optional Layer 2 stem hook.
// Stays muted with zero network activity until enable() succeeds inside a user gesture.

const MASTER_GAIN = 0.32;
const COMPRESSOR_THRESHOLD = -14;
const COMPRESSOR_RATIO = 6;
const RAIN_FILTER_HZ = 900;
const RAIN_GAIN = 0.06;
const HUM_HZ = 58;
const HUM_GAIN = 0.025;
const MUSIC_GAIN = 0.28;
const DUCK_FACTOR = 0.55;
const DUCK_ATTACK_SECONDS = 0.015;
const DUCK_RESTORE_SECONDS = 0.24;
const START_LEAD_SECONDS = 0.04;
const OVERLAY_LOOKAHEAD_SECONDS = 10.0;
const OVERLAY_SCHEDULER_MS = 2000;

export const BASE_LOOP_SECONDS = 45.0;
export const OVERLAY_OFFSET_SECONDS = 45.0;
export const MACRO_CYCLE_SECONDS = 120.0;

export const DEFAULT_MUSIC_URLS = Object.freeze([
  new URL('./audio/veil-loop.m4a', import.meta.url).href,
  new URL('./audio/veil-loop.mp3', import.meta.url).href,
]);

export const DEFAULT_OVERLAY_URLS = Object.freeze([
  new URL('./audio/veil-keytar.m4a', import.meta.url).href,
  new URL('./audio/veil-keytar.mp3', import.meta.url).href,
]);

function createPinkNoiseBuffer(ctx, seconds = 2) {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1, Math.floor(sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }

  return buffer;
}

function stopAndDisconnect(node) {
  if (!node) return;
  try {
    if (typeof node.stop === 'function') node.stop();
  } catch {
    /* already stopped */
  }
  try {
    if (typeof node.disconnect === 'function') node.disconnect();
  } catch {
    /* already disconnected */
  }
}

function safeContextCall(target, method) {
  if (!target || typeof target[method] !== 'function') return;
  try {
    Promise.resolve(target[method]()).catch(() => {});
  } catch {
    /* ignore synchronous context lifecycle errors */
  }
}

export function createVeilAudio({
  AudioContextCtor,
  musicUrl,
  fallbackMusicUrl,
  musicUrls,
  overlayUrls,
} = {}) {
  const candidateUrls = Array.isArray(musicUrls)
    ? musicUrls.filter((u) => typeof u === 'string' && u.length > 0)
    : [musicUrl, fallbackMusicUrl].filter((u) => typeof u === 'string' && u.length > 0);
  const candidateOverlayUrls = Array.isArray(overlayUrls)
    ? overlayUrls.filter((u) => typeof u === 'string' && u.length > 0)
    : [];
  let ctx = null;
  let master = null;
  let rainSource = null;
  let rainGain = null;
  let humOsc = null;
  let humGain = null;
  let musicSource = null;
  let musicGain = null;
  let musicAnchorTime = null;
  let overlayBuffer = null;
  let nextOverlayCycle = 0;
  let overlayTimer = null;
  const activeOverlaySources = new Set();
  let on = false;
  let pending = null;
  let generation = 0;

  function resolveCtor() {
    if (AudioContextCtor !== undefined) return AudioContextCtor;
    return globalThis.AudioContext || globalThis.webkitAudioContext || null;
  }

  function duck() {
    if (!on || !ctx || !musicSource || !musicGain) return;
    const t = ctx.currentTime || 0;
    const param = musicGain.gain;
    const dipped = MUSIC_GAIN * DUCK_FACTOR;
    if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(t);
    if (typeof param.setValueAtTime === 'function') {
      param.setValueAtTime(param.value ?? MUSIC_GAIN, t);
    }
    if (typeof param.linearRampToValueAtTime === 'function') {
      param.linearRampToValueAtTime(dipped, t + DUCK_ATTACK_SECONDS);
      param.linearRampToValueAtTime(MUSIC_GAIN, t + DUCK_RESTORE_SECONDS);
    } else if (typeof param.exponentialRampToValueAtTime === 'function') {
      param.exponentialRampToValueAtTime(Math.max(0.0001, dipped), t + DUCK_ATTACK_SECONDS);
      param.exponentialRampToValueAtTime(Math.max(0.0001, MUSIC_GAIN), t + DUCK_RESTORE_SECONDS);
    } else {
      param.value = dipped;
    }
  }

  function playTone({
    type = 'sine',
    startFreq,
    endFreq = startFreq,
    delay = 0,
    attack = 0.005,
    duration = 0.12,
    peak = 0.14,
  }) {
    if (!on || !ctx || !master) return;
    const t = (ctx.currentTime || 0) + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = startFreq;
    if (typeof osc.frequency.setValueAtTime === 'function') {
      osc.frequency.setValueAtTime(startFreq, t);
    }
    if (endFreq !== startFreq && typeof osc.frequency.exponentialRampToValueAtTime === 'function') {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t + duration);
    }

    const param = gain.gain;
    if (attack > 0 && typeof param.setValueAtTime === 'function') {
      param.setValueAtTime(0.0001, t);
      if (typeof param.linearRampToValueAtTime === 'function') {
        param.linearRampToValueAtTime(peak, t + attack);
      } else {
        param.setValueAtTime(peak, t + attack);
      }
      if (typeof param.exponentialRampToValueAtTime === 'function') {
        param.exponentialRampToValueAtTime(0.0001, t + duration);
      }
    } else if (typeof param.setValueAtTime === 'function') {
      param.setValueAtTime(peak, t);
      if (typeof param.exponentialRampToValueAtTime === 'function') {
        param.exponentialRampToValueAtTime(0.0001, t + duration);
      }
    } else {
      param.value = peak;
    }

    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + duration);
  }

  function clearOverlayScheduler() {
    if (overlayTimer !== null) {
      clearInterval(overlayTimer);
      overlayTimer = null;
    }
    for (const src of activeOverlaySources) {
      src.onended = null;
      stopAndDisconnect(src);
    }
    activeOverlaySources.clear();
    overlayBuffer = null;
    musicAnchorTime = null;
    nextOverlayCycle = 0;
  }

  function scheduleUpcomingOverlays() {
    if (!on || !ctx || !musicGain || !overlayBuffer || musicAnchorTime === null) return;
    const now = ctx.currentTime || 0;
    const horizon = now + OVERLAY_LOOKAHEAD_SECONDS;
    while (true) {
      const triggerAt =
        musicAnchorTime + nextOverlayCycle * MACRO_CYCLE_SECONDS + OVERLAY_OFFSET_SECONDS;
      if (triggerAt > horizon) break;
      nextOverlayCycle += 1;

      let src = null;
      try {
        if (triggerAt >= now) {
          src = ctx.createBufferSource();
          src.buffer = overlayBuffer;
          src.connect(musicGain);
          const tracked = src;
          activeOverlaySources.add(tracked);
          tracked.onended = () => {
            activeOverlaySources.delete(tracked);
          };
          tracked.start(triggerAt);
        } else {
          const offset = now - triggerAt;
          const dur = overlayBuffer.duration;
          if (typeof dur === 'number' && Number.isFinite(dur) && offset < dur) {
            src = ctx.createBufferSource();
            src.buffer = overlayBuffer;
            src.connect(musicGain);
            const tracked = src;
            activeOverlaySources.add(tracked);
            tracked.onended = () => {
              activeOverlaySources.delete(tracked);
            };
            tracked.start(now, offset);
          }
        }
      } catch {
        if (src) {
          activeOverlaySources.delete(src);
          stopAndDisconnect(src);
        }
      }
    }
  }

  async function loadOverlay(token) {
    if (candidateOverlayUrls.length === 0 || typeof globalThis.fetch !== 'function') return false;
    if (!ctx || typeof ctx.decodeAudioData !== 'function') return false;
    for (const url of candidateOverlayUrls) {
      if (!on || token !== generation || !ctx || !musicGain) return false;
      try {
        const response = await globalThis.fetch(url);
        if (!on || token !== generation || !ctx || !musicGain) return false;
        if (!response || !response.ok) continue;
        const bytes = await response.arrayBuffer();
        if (!on || token !== generation || !ctx || !musicGain) return false;
        const decoded = await ctx.decodeAudioData(bytes);
        if (!on || token !== generation || !ctx || !musicGain) return false;
        if (!decoded) continue;

        overlayBuffer = decoded;
        nextOverlayCycle = 0;
        scheduleUpcomingOverlays();
        if (overlayTimer !== null) {
          clearInterval(overlayTimer);
          overlayTimer = null;
        }
        overlayTimer = setInterval(scheduleUpcomingOverlays, OVERLAY_SCHEDULER_MS);
        if (overlayTimer && typeof overlayTimer.unref === 'function') {
          overlayTimer.unref();
        }
        return true;
      } catch {
        /* try next fallback overlay URL */
      }
    }
    return false;
  }

  async function loadMusic(token) {
    if (candidateUrls.length === 0 || typeof globalThis.fetch !== 'function') return false;
    if (!ctx || typeof ctx.decodeAudioData !== 'function') return false;
    for (const url of candidateUrls) {
      if (!on || token !== generation || !ctx || !master) return false;
      let gainNode = null;
      let src = null;
      try {
        const response = await globalThis.fetch(url);
        if (!on || token !== generation || !ctx || !master) return false;
        if (!response || !response.ok) continue;
        const bytes = await response.arrayBuffer();
        if (!on || token !== generation || !ctx || !master) return false;
        const decoded = await ctx.decodeAudioData(bytes);
        if (!on || token !== generation || !ctx || !master) return false;
        if (!decoded) continue;

        const anchorTime = (ctx.currentTime || 0) + START_LEAD_SECONDS;

        gainNode = ctx.createGain();
        gainNode.gain.value = MUSIC_GAIN;
        gainNode.connect(master);

        src = ctx.createBufferSource();
        src.buffer = decoded;
        src.loop = true;
        const loopEnd =
          typeof decoded.duration === 'number' && Number.isFinite(decoded.duration) && decoded.duration > 0
            ? Math.min(BASE_LOOP_SECONDS, decoded.duration)
            : null;
        if (loopEnd !== null) {
          src.loopStart = 0;
          src.loopEnd = loopEnd;
        }
        src.connect(gainNode);
        src.start(anchorTime);
        musicGain = gainNode;
        musicSource = src;
        musicAnchorTime = anchorTime;
        if (candidateOverlayUrls.length > 0) {
          void loadOverlay(token);
        }
        return true;
      } catch {
        stopAndDisconnect(src);
        stopAndDisconnect(gainNode);
        /* try next fallback stem URL */
      }
    }
    return false;
  }

  function clearNodes() {
    clearOverlayScheduler();
    stopAndDisconnect(rainSource);
    stopAndDisconnect(humOsc);
    stopAndDisconnect(musicSource);
    rainSource = null;
    rainGain = null;
    humOsc = null;
    humGain = null;
    musicSource = null;
    musicGain = null;
    master = null;
  }

  async function build(token) {
    let candidate = null;
    try {
      const Ctor = resolveCtor();
      if (!Ctor) return false;
      candidate = new Ctor();
      if (typeof candidate.resume === 'function') {
        await candidate.resume();
      }
      if (token !== generation) {
        safeContextCall(candidate, 'close');
        return false;
      }

      ctx = candidate;
      master = ctx.createGain();
      master.gain.value = MASTER_GAIN;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = COMPRESSOR_THRESHOLD;
      compressor.ratio.value = COMPRESSOR_RATIO;
      master.connect(compressor).connect(ctx.destination);

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = RAIN_FILTER_HZ;
      if (rainFilter.Q) rainFilter.Q.value = 0.7;

      rainGain = ctx.createGain();
      rainGain.gain.value = RAIN_GAIN;

      rainSource = ctx.createBufferSource();
      rainSource.buffer = createPinkNoiseBuffer(ctx, 2);
      rainSource.loop = true;
      rainSource.connect(rainFilter).connect(rainGain).connect(master);
      rainSource.start(0);

      humGain = ctx.createGain();
      humGain.gain.value = HUM_GAIN;

      humOsc = ctx.createOscillator();
      humOsc.type = 'sine';
      humOsc.frequency.value = HUM_HZ;
      humOsc.connect(humGain).connect(master);
      humOsc.start(ctx.currentTime || 0);

      on = true;
      if (candidateUrls.length > 0) {
        void loadMusic(token);
      }
      return true;
    } catch {
      if (token === generation) {
        on = false;
        clearNodes();
        ctx = null;
      }
      safeContextCall(candidate, 'close');
      return false;
    }
  }

  function enable() {
    if (on) return Promise.resolve(true);
    if (!pending) {
      const token = generation;
      const p = build(token).finally(() => {
        if (pending === p) pending = null;
      });
      pending = p;
    }
    return pending;
  }

  function disable() {
    generation += 1;
    pending = null;
    on = false;
    clearNodes();
    if (!ctx) return;
    const current = ctx;
    ctx = null;
    safeContextCall(current, 'close');
  }

  return {
    enable,
    disable,
    isOn: () => on,
    suspend() {
      if (on && ctx) safeContextCall(ctx, 'suspend');
    },
    resume() {
      if (on && ctx) safeContextCall(ctx, 'resume');
    },
    playTurnstile() {
      duck();
      playTone({ type: 'square', startFreq: 240, endFreq: 90, duration: 0.045, peak: 0.14 });
      playTone({ type: 'triangle', startFreq: 880, endFreq: 1320, delay: 0.035, duration: 0.14, peak: 0.12 });
    },
    playBlip() {
      playTone({ type: 'sine', startFreq: 620, endFreq: 540, duration: 0.04, peak: 0.08 });
    },
    playCompliant() {
      duck();
      playTone({ type: 'sine', startFreq: 523.25, duration: 0.16, peak: 0.14 });
      playTone({ type: 'sine', startFreq: 783.99, delay: 0.08, duration: 0.22, peak: 0.14 });
    },
    playVariance() {
      duck();
      playTone({ type: 'sawtooth', startFreq: 311.13, endFreq: 293.66, duration: 0.18, peak: 0.11 });
      playTone({ type: 'triangle', startFreq: 440, endFreq: 415.3, delay: 0.05, duration: 0.22, peak: 0.1 });
    },
    playBurden() {
      duck();
      playTone({ type: 'triangle', startFreq: 220, attack: 0.08, duration: 0.55, peak: 0.15 });
      playTone({ type: 'triangle', startFreq: 261.63, delay: 0.06, attack: 0.09, duration: 0.58, peak: 0.13 });
    },
    playLift() {
      duck();
      playTone({ type: 'sine', startFreq: 329.63, attack: 0.04, duration: 0.45, peak: 0.12 });
      playTone({ type: 'sine', startFreq: 440, delay: 0.08, attack: 0.04, duration: 0.48, peak: 0.12 });
      playTone({ type: 'triangle', startFreq: 659.25, delay: 0.16, attack: 0.05, duration: 0.55, peak: 0.14 });
    },
  };
}
