import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createVeilAudio, DEFAULT_MUSIC_URLS } from '../audio.js';

function createFakeAudioContext({
  deferResume = false,
  failDecode = false,
  failDecodeCount = 0,
  rejectSuspend = false,
  rejectClose = false,
  rejectResumeAfterFirst = false,
} = {}) {
  const instances = [];
  class FakeAudioContext {
    constructor() {
      this.sampleRate = 44100;
      this.currentTime = 1.0;
      this.destination = { kind: 'destination' };
      this.closed = false;
      this.resumedCount = 0;
      this.suspendedCount = 0;
      this.decodeAttempts = 0;
      this.gains = [];
      this.compressors = [];
      this.filters = [];
      this.oscillators = [];
      this.sources = [];
      this._resolveResume = null;
      this._rejectResume = null;
      instances.push(this);
    }

    resume() {
      this.resumedCount += 1;
      if (rejectResumeAfterFirst && this.resumedCount > 1) {
        return Promise.reject(new Error('resume failed'));
      }
      if (deferResume) {
        return new Promise((resolve, reject) => {
          this._resolveResume = resolve;
          this._rejectResume = reject;
          FakeAudioContext._releaseResume = resolve;
        });
      }
      return Promise.resolve();
    }

    suspend() {
      this.suspendedCount += 1;
      if (rejectSuspend) return Promise.reject(new Error('suspend failed'));
      return Promise.resolve();
    }

    close() {
      this.closed = true;
      if (rejectClose) return Promise.reject(new Error('close failed'));
      return Promise.resolve();
    }

    createGain() {
      const events = [];
      const node = {
        kind: 'gain',
        events,
        gain: {
          value: 1,
          setValueAtTime(v, t) {
            events.push({ op: 'set', v, t });
            this.value = v;
          },
          linearRampToValueAtTime(v, t) {
            events.push({ op: 'linear', v, t });
          },
          exponentialRampToValueAtTime(v, t) {
            events.push({ op: 'exp', v, t });
          },
          cancelScheduledValues(t) {
            events.push({ op: 'cancel', t });
          },
        },
        connect(target) {
          this.connectedTo = target;
          return target;
        },
        disconnect() {
          this.disconnected = true;
        },
      };
      this.gains.push(node);
      return node;
    }

    createDynamicsCompressor() {
      const node = {
        kind: 'compressor',
        threshold: { value: 0 },
        ratio: { value: 0 },
        knee: { value: 0 },
        attack: { value: 0 },
        release: { value: 0 },
        connect(target) {
          this.connectedTo = target;
          return target;
        },
        disconnect() {
          this.disconnected = true;
        },
      };
      this.compressors.push(node);
      return node;
    }

    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        getChannelData: () => data,
      };
    }

    createBufferSource() {
      const src = {
        kind: 'bufferSource',
        buffer: null,
        loop: false,
        started: false,
        stopped: false,
        disconnected: false,
        connect(target) {
          this.connectedTo = target;
          return target;
        },
        start() {
          this.started = true;
        },
        stop() {
          this.stopped = true;
        },
        disconnect() {
          this.disconnected = true;
        },
      };
      this.sources.push(src);
      return src;
    }

    createBiquadFilter() {
      const filter = {
        kind: 'biquadFilter',
        type: 'lowpass',
        frequency: { value: 0 },
        Q: { value: 1 },
        connect(target) {
          this.connectedTo = target;
          return target;
        },
        disconnect() {
          this.disconnected = true;
        },
      };
      this.filters.push(filter);
      return filter;
    }

    createOscillator() {
      const freqEvents = [];
      const osc = {
        kind: 'oscillator',
        type: 'sine',
        started: false,
        stopped: false,
        disconnected: false,
        frequency: {
          value: 440,
          setValueAtTime(v, t) {
            freqEvents.push({ op: 'set', v, t });
            this.value = v;
          },
          exponentialRampToValueAtTime(v, t) {
            freqEvents.push({ op: 'exp', v, t });
          },
          linearRampToValueAtTime(v, t) {
            freqEvents.push({ op: 'linear', v, t });
          },
        },
        freqEvents,
        connect(target) {
          this.connectedTo = target;
          return target;
        },
        start() {
          this.started = true;
        },
        stop() {
          this.stopped = true;
        },
        disconnect() {
          this.disconnected = true;
        },
      };
      this.oscillators.push(osc);
      return osc;
    }

    decodeAudioData(bytes) {
      this.decodeAttempts += 1;
      if (failDecode || this.decodeAttempts <= failDecodeCount) {
        return Promise.reject(new Error('decode failed'));
      }
      return Promise.resolve({ duration: 30, length: 1323000, sampleRate: 44100, raw: bytes });
    }
  }
  FakeAudioContext.instances = instances;
  return FakeAudioContext;
}

function withStubFetch(impl, fn) {
  const prev = globalThis.fetch;
  globalThis.fetch = impl;
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (prev === undefined) delete globalThis.fetch;
      else globalThis.fetch = prev;
    });
}

test('createVeilAudio starts muted and safely no-ops all cues before enable()', () => {
  const audio = createVeilAudio({ AudioContextCtor: null });
  assert.equal(audio.isOn(), false);
  assert.doesNotThrow(() => {
    audio.playTurnstile();
    audio.playBlip();
    audio.playCompliant();
    audio.playVariance();
    audio.playBurden();
    audio.playLift();
  });
});

test('enable() returns false gracefully when AudioContext is unavailable', async () => {
  const audio = createVeilAudio({ AudioContextCtor: null });
  assert.equal(await audio.enable(), false);
  assert.equal(audio.isOn(), false);
});

test('enable() builds compressor (-14 dB, 6:1), bandpass rain bed (900 Hz), and 58 Hz hum', async () => {
  const FakeAudioContext = createFakeAudioContext();
  const audio = createVeilAudio({ AudioContextCtor: FakeAudioContext });

  assert.equal(await audio.enable(), true);
  assert.equal(audio.isOn(), true);
  assert.equal(FakeAudioContext.instances.length, 1);

  const ctx = FakeAudioContext.instances[0];
  assert.equal(ctx.compressors.length, 1);
  const comp = ctx.compressors[0];
  assert.equal(comp.threshold.value, -14);
  assert.equal(comp.ratio.value, 6);
  assert.equal(comp.connectedTo, ctx.destination);

  const master = ctx.gains[0];
  assert.equal(master.gain.value, 0.32);
  assert.equal(master.connectedTo, comp);

  const rainFilter = ctx.filters.find((f) => f.type === 'bandpass');
  assert.ok(rainFilter, 'Expected bandpass filter for rain bed');
  assert.equal(rainFilter.frequency.value, 900);

  const rainSource = ctx.sources.find((s) => s.loop === true && s.started);
  assert.ok(rainSource, 'Expected looping pink-noise rain buffer source');

  const rainGain = ctx.gains.find((g) => Math.abs(g.gain.value - 0.06) < 1e-6);
  assert.ok(rainGain, 'Expected rain bed gain of 0.06');

  const humOsc = ctx.oscillators.find((o) => o.type === 'sine' && o.frequency.value === 58);
  assert.ok(humOsc, 'Expected 58 Hz sine server hum oscillator');
  assert.equal(humOsc.started, true);

  const humGain = ctx.gains.find((g) => Math.abs(g.gain.value - 0.025) < 1e-6);
  assert.ok(humGain, 'Expected 58 Hz hum gain of 0.025');

  audio.disable();
});

test('all six procedural cues trigger cleanly when enabled without throwing', async () => {
  const FakeAudioContext = createFakeAudioContext();
  const audio = createVeilAudio({ AudioContextCtor: FakeAudioContext });
  assert.equal(await audio.enable(), true);

  const ctx = FakeAudioContext.instances[0];
  const initialOscCount = ctx.oscillators.length;

  assert.doesNotThrow(() => {
    audio.playTurnstile();
    audio.playBlip();
    audio.playCompliant();
    audio.playVariance();
    audio.playBurden();
    audio.playLift();
  });

  assert.ok(ctx.oscillators.length > initialOscCount);
  assert.ok(ctx.oscillators.slice(initialOscCount).every((o) => o.started && o.stopped));

  audio.disable();
});

test('disable() closes context cleanly, stops ambient sources, and sets isOn() to false', async () => {
  const FakeAudioContext = createFakeAudioContext();
  const audio = createVeilAudio({ AudioContextCtor: FakeAudioContext });
  await audio.enable();

  const ctx = FakeAudioContext.instances[0];
  audio.disable();

  assert.equal(audio.isOn(), false);
  assert.equal(ctx.closed, true);
  assert.ok(ctx.sources.every((s) => s.stopped));
  assert.equal(ctx.oscillators[0].stopped, true);
});

test('suspend() and resume() forward to context when active and no-op when muted', async () => {
  const FakeAudioContext = createFakeAudioContext();
  const audio = createVeilAudio({ AudioContextCtor: FakeAudioContext });

  audio.suspend();
  audio.resume();
  assert.equal(FakeAudioContext.instances.length, 0);

  await audio.enable();
  const ctx = FakeAudioContext.instances[0];
  audio.suspend();
  audio.resume();

  assert.equal(ctx.suspendedCount, 1);
  assert.equal(ctx.resumedCount, 2);

  audio.disable();
});

test('no fetch() occurs before enable() or when musicUrl is omitted', async () => {
  const FakeAudioContext = createFakeAudioContext();
  let fetchCalls = 0;

  await withStubFetch(
    async () => {
      fetchCalls += 1;
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
    },
    async () => {
      const audioWithoutUrl = createVeilAudio({ AudioContextCtor: FakeAudioContext });
      assert.equal(fetchCalls, 0);

      await audioWithoutUrl.enable();
      audioWithoutUrl.playTurnstile();
      audioWithoutUrl.playBurden();
      audioWithoutUrl.disable();
      assert.equal(fetchCalls, 0);

      const audioWithUrl = createVeilAudio({
        AudioContextCtor: FakeAudioContext,
        musicUrl: '/game/audio/veil-loop.m4a',
      });
      assert.equal(fetchCalls, 0);
    },
  );
});

test('musicUrl lazy-loads strictly inside enable(), ducks on SFX, and cleans up on disable()', async () => {
  const FakeAudioContext = createFakeAudioContext();
  const fetchedUrls = [];

  await withStubFetch(
    async (url) => {
      fetchedUrls.push(url);
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
    },
    async () => {
      const audio = createVeilAudio({
        AudioContextCtor: FakeAudioContext,
        musicUrl: '/game/audio/veil-loop.m4a',
      });
      assert.equal(fetchedUrls.length, 0);

      assert.equal(await audio.enable(), true);
      await new Promise((resolve) => setTimeout(resolve, 0));

      assert.deepEqual(fetchedUrls, ['/game/audio/veil-loop.m4a']);
      const ctx = FakeAudioContext.instances[0];
      const musicSource = ctx.sources.find((s) => s.loop === true && s.buffer?.duration === 30);
      assert.ok(musicSource, 'Expected decoded music stem to start looping');
      assert.equal(musicSource.started, true);

      const musicGain = musicSource.connectedTo;
      audio.playBurden();
      assert.ok(musicGain.events.some((e) => e.op === 'linear' && e.v < 0.28 && Math.abs(e.t - 1.015) < 1e-6));
      assert.ok(musicGain.events.some((e) => e.op === 'linear' && Math.abs(e.v - 0.28) < 1e-6 && Math.abs(e.t - 1.24) < 1e-6));

      audio.disable();
      assert.equal(musicSource.stopped, true);
      assert.equal(musicSource.disconnected, true);
    },
  );
});

test('disable() during in-flight enable() closes context and leaves isOn() false', async () => {
  const FakeAudioContext = createFakeAudioContext({ deferResume: true });
  const audio = createVeilAudio({ AudioContextCtor: FakeAudioContext });

  const enablePromise = audio.enable();
  await Promise.resolve();
  audio.disable();
  FakeAudioContext._releaseResume();

  assert.equal(await enablePromise, false);
  assert.equal(audio.isOn(), false);
  assert.equal(FakeAudioContext.instances[0].closed, true);
});

test('concurrent enable() calls build a single AudioContext and failed musicUrl fetch keeps Layer 1 active', async () => {
  const FakeAudioContext = createFakeAudioContext({ deferResume: true });
  await withStubFetch(
    async () => ({ ok: false, status: 404 }),
    async () => {
      const audio = createVeilAudio({
        AudioContextCtor: FakeAudioContext,
        musicUrl: '/game/audio/missing.m4a',
      });
      const p1 = audio.enable();
      const p2 = audio.enable();
      await Promise.resolve();
      FakeAudioContext._releaseResume();

      assert.equal(await p1, true);
      assert.equal(await p2, true);
      assert.equal(FakeAudioContext.instances.length, 1);

      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.equal(audio.isOn(), true);
      assert.doesNotThrow(() => audio.playBurden());
      audio.disable();
    },
  );
});

test('createVeilAudio() resolves globalThis.AudioContext when AudioContextCtor is omitted', async () => {
  const prevCtor = globalThis.AudioContext;
  const FakeAudioContext = createFakeAudioContext();
  globalThis.AudioContext = FakeAudioContext;
  try {
    const audio = createVeilAudio();
    assert.equal(await audio.enable(), true);
    assert.equal(audio.isOn(), true);
    assert.equal(FakeAudioContext.instances.length, 1);
    audio.disable();
  } finally {
    if (prevCtor === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = prevCtor;
  }
});

test('rapid enable() -> disable() -> enable() keeps second context active even if first attempt rejects late', async () => {
  const FakeAudioContext = createFakeAudioContext({ deferResume: true });
  const audio = createVeilAudio({ AudioContextCtor: FakeAudioContext });

  const firstEnable = audio.enable();
  await Promise.resolve();
  assert.equal(FakeAudioContext.instances.length, 1);
  const firstCtx = FakeAudioContext.instances[0];

  audio.disable();
  const secondEnable = audio.enable();
  await Promise.resolve();
  assert.equal(FakeAudioContext.instances.length, 2);
  const secondCtx = FakeAudioContext.instances[1];

  secondCtx._resolveResume();
  assert.equal(await secondEnable, true);
  assert.equal(audio.isOn(), true);

  firstCtx._rejectResume(new Error('late stale resume rejection'));
  assert.equal(await firstEnable, false);

  assert.equal(audio.isOn(), true);
  assert.equal(firstCtx.closed, true);
  assert.equal(secondCtx.closed, false);

  audio.disable();
  assert.equal(secondCtx.closed, true);
  assert.equal(audio.isOn(), false);
});

test('async rejections from close(), suspend(), and resume() are caught without unhandledRejection', async () => {
  const FakeAudioContext = createFakeAudioContext({
    rejectSuspend: true,
    rejectClose: true,
    rejectResumeAfterFirst: true,
  });
  const unhandled = [];
  const onUnhandled = (reason) => unhandled.push(reason);
  process.on('unhandledRejection', onUnhandled);

  try {
    const audio = createVeilAudio({ AudioContextCtor: FakeAudioContext });
    assert.equal(await audio.enable(), true);
    audio.suspend();
    audio.resume();
    audio.disable();

    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(unhandled, []);
    assert.equal(audio.isOn(), false);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});

test('each of the six procedural cues synthesises its expected oscillator profile', async () => {
  const FakeAudioContext = createFakeAudioContext();
  const audio = createVeilAudio({ AudioContextCtor: FakeAudioContext });
  assert.equal(await audio.enable(), true);

  const ctx = FakeAudioContext.instances[0];
  const takeNewOscs = (fn) => {
    const start = ctx.oscillators.length;
    fn();
    return ctx.oscillators.slice(start);
  };

  const turnstileOscs = takeNewOscs(() => audio.playTurnstile());
  assert.equal(turnstileOscs.length, 2);
  assert.deepEqual(turnstileOscs.map((o) => o.type), ['square', 'triangle']);
  assert.deepEqual(turnstileOscs.map((o) => o.frequency.value), [240, 880]);

  const blipOscs = takeNewOscs(() => audio.playBlip());
  assert.equal(blipOscs.length, 1);
  assert.equal(blipOscs[0].type, 'sine');
  assert.equal(blipOscs[0].frequency.value, 620);

  const compliantOscs = takeNewOscs(() => audio.playCompliant());
  assert.equal(compliantOscs.length, 2);
  assert.deepEqual(compliantOscs.map((o) => o.type), ['sine', 'sine']);
  assert.deepEqual(compliantOscs.map((o) => o.frequency.value), [523.25, 783.99]);

  const varianceOscs = takeNewOscs(() => audio.playVariance());
  assert.equal(varianceOscs.length, 2);
  assert.deepEqual(varianceOscs.map((o) => o.type), ['sawtooth', 'triangle']);
  assert.deepEqual(varianceOscs.map((o) => o.frequency.value), [311.13, 440]);

  const burdenOscs = takeNewOscs(() => audio.playBurden());
  assert.equal(burdenOscs.length, 2);
  assert.deepEqual(burdenOscs.map((o) => o.type), ['triangle', 'triangle']);
  assert.deepEqual(burdenOscs.map((o) => o.frequency.value), [220, 261.63]);

  const liftOscs = takeNewOscs(() => audio.playLift());
  assert.equal(liftOscs.length, 3);
  assert.deepEqual(liftOscs.map((o) => o.type), ['sine', 'sine', 'triangle']);
  assert.deepEqual(liftOscs.map((o) => o.frequency.value), [329.63, 440, 659.25]);

  audio.disable();
});

test('DEFAULT_MUSIC_URLS resolves .m4a primary and .mp3 fallback relative to audio.js with zero fetch before enable()', async () => {
  assert.ok(Array.isArray(DEFAULT_MUSIC_URLS), 'Expected DEFAULT_MUSIC_URLS array');
  assert.equal(DEFAULT_MUSIC_URLS.length, 2);
  assert.match(DEFAULT_MUSIC_URLS[0], /\/game\/audio\/veil-loop\.m4a$/);
  assert.match(DEFAULT_MUSIC_URLS[1], /\/game\/audio\/veil-loop\.mp3$/);

  const FakeAudioContext = createFakeAudioContext();
  const fetchedUrls = [];
  await withStubFetch(
    async (url) => {
      fetchedUrls.push(url);
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
    },
    async () => {
      const audio = createVeilAudio({
        AudioContextCtor: FakeAudioContext,
        musicUrls: DEFAULT_MUSIC_URLS,
      });
      assert.equal(fetchedUrls.length, 0, 'Must perform zero fetch() calls before enable()');
      assert.equal(await audio.enable(), true);
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.deepEqual(fetchedUrls, [DEFAULT_MUSIC_URLS[0]]);
      audio.disable();
    },
  );
});

test('musicUrls falls back from .m4a to .mp3 on decodeAudioData failure', async () => {
  const FakeAudioContext = createFakeAudioContext({ failDecodeCount: 1 });
  const fetchedUrls = [];

  await withStubFetch(
    async (url) => {
      fetchedUrls.push(url);
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
    },
    async () => {
      const audio = createVeilAudio({
        AudioContextCtor: FakeAudioContext,
        musicUrls: ['/game/audio/veil-loop.m4a', '/game/audio/veil-loop.mp3'],
      });
      assert.equal(await audio.enable(), true);
      await new Promise((resolve) => setTimeout(resolve, 0));

      assert.deepEqual(fetchedUrls, ['/game/audio/veil-loop.m4a', '/game/audio/veil-loop.mp3']);
      const ctx = FakeAudioContext.instances[0];
      assert.equal(ctx.decodeAttempts, 2);
      const musicSource = ctx.sources.find((s) => s.loop === true && s.buffer?.duration === 30);
      assert.ok(musicSource, 'Expected fallback .mp3 stem to start looping after .m4a decode failure');
      assert.equal(musicSource.started, true);
      audio.disable();
    },
  );
});

test('musicUrl + fallbackMusicUrl falls back from .m4a to .mp3 on fetch error', async () => {
  const FakeAudioContext = createFakeAudioContext();
  const fetchedUrls = [];

  await withStubFetch(
    async (url) => {
      fetchedUrls.push(url);
      if (url.endsWith('.m4a')) return { ok: false, status: 404 };
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
    },
    async () => {
      const audio = createVeilAudio({
        AudioContextCtor: FakeAudioContext,
        musicUrl: '/game/audio/veil-loop.m4a',
        fallbackMusicUrl: '/game/audio/veil-loop.mp3',
      });
      assert.equal(await audio.enable(), true);
      await new Promise((resolve) => setTimeout(resolve, 0));

      assert.deepEqual(fetchedUrls, ['/game/audio/veil-loop.m4a', '/game/audio/veil-loop.mp3']);
      const ctx = FakeAudioContext.instances[0];
      const musicSource = ctx.sources.find((s) => s.loop === true && s.buffer?.duration === 30);
      assert.ok(musicSource, 'Expected fallback .mp3 stem to start looping after .m4a 404');
      audio.disable();
    },
  );
});

test('playVariance(), playBurden(), and playLift() each duck the active Layer 2 stem gain', async () => {
  const FakeAudioContext = createFakeAudioContext();

  await withStubFetch(
    async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) }),
    async () => {
      const audio = createVeilAudio({
        AudioContextCtor: FakeAudioContext,
        musicUrls: ['/game/audio/veil-loop.m4a'],
      });
      assert.equal(await audio.enable(), true);
      await new Promise((resolve) => setTimeout(resolve, 0));

      const ctx = FakeAudioContext.instances[0];
      const musicSource = ctx.sources.find((s) => s.loop === true && s.buffer?.duration === 30);
      assert.ok(musicSource);
      const musicGain = musicSource.connectedTo;

      for (const cueName of ['playVariance', 'playBurden', 'playLift']) {
        const before = musicGain.events.length;
        audio[cueName]();
        const added = musicGain.events.slice(before);
        assert.ok(
          added.some((e) => e.op === 'linear' && e.v < 0.28),
          `Expected ${cueName}() to duck music gain below 0.28`,
        );
        assert.ok(
          added.some((e) => e.op === 'linear' && Math.abs(e.v - 0.28) < 1e-6),
          `Expected ${cueName}() to restore music gain to 0.28`,
        );
      }

      audio.disable();
    },
  );
});

test('Layer 2 audio artefacts exist and encoded stems stay <= 500 KB each', () => {
  const audioDir = path.resolve(import.meta.dirname, '..', 'audio');
  const MAX_BYTES = 500_000;
  for (const name of ['veil-loop.m4a', 'veil-loop.mp3', 'veil-loop.strudel', 'README.md']) {
    const filePath = path.join(audioDir, name);
    assert.equal(fs.existsSync(filePath), true, `Expected ${name} in game/audio/`);
    const stat = fs.statSync(filePath);
    assert.ok(stat.size > 0, `Expected ${name} to be non-empty`);
    if (name.endsWith('.m4a') || name.endsWith('.mp3')) {
      assert.ok(stat.size <= MAX_BYTES, `Expected ${name} (${stat.size} B) <= ${MAX_BYTES} B`);
    }
  }
});

test('disable() mid-fetch aborts fallback loop and prevents fetching .mp3', async () => {
  const FakeAudioContext = createFakeAudioContext();
  const fetchedUrls = [];
  let rejectFirstFetch;

  await withStubFetch(
    (url) => {
      fetchedUrls.push(url);
      if (url.endsWith('.m4a')) {
        return new Promise((_resolve, reject) => {
          rejectFirstFetch = reject;
        });
      }
      return Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) });
    },
    async () => {
      const audio = createVeilAudio({
        AudioContextCtor: FakeAudioContext,
        musicUrls: ['/game/audio/veil-loop.m4a', '/game/audio/veil-loop.mp3'],
      });
      assert.equal(await audio.enable(), true);
      assert.deepEqual(fetchedUrls, ['/game/audio/veil-loop.m4a']);

      audio.disable();
      rejectFirstFetch(new Error('network aborted'));
      await new Promise((resolve) => setTimeout(resolve, 0));

      assert.deepEqual(fetchedUrls, ['/game/audio/veil-loop.m4a']);
      assert.equal(audio.isOn(), false);
    },
  );
});
