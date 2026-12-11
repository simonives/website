import test from 'node:test';
import assert from 'node:assert/strict';
import { createVeilAudio } from '../audio.js';

function createFakeAudioContext({ deferResume = false, failDecode = false } = {}) {
  const instances = [];
  class FakeAudioContext {
    constructor() {
      this.sampleRate = 44100;
      this.currentTime = 1.0;
      this.destination = { kind: 'destination' };
      this.closed = false;
      this.resumedCount = 0;
      this.suspendedCount = 0;
      this.gains = [];
      this.compressors = [];
      this.filters = [];
      this.oscillators = [];
      this.sources = [];
      instances.push(this);
    }

    resume() {
      this.resumedCount += 1;
      if (deferResume) {
        return new Promise((resolve) => {
          FakeAudioContext._releaseResume = resolve;
        });
      }
      return Promise.resolve();
    }

    suspend() {
      this.suspendedCount += 1;
      return Promise.resolve();
    }

    close() {
      this.closed = true;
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
      if (failDecode) return Promise.reject(new Error('decode failed'));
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
      assert.ok(musicGain.events.some((e) => e.op === 'set' && e.v < 0.28));
      assert.ok(musicGain.events.some((e) => e.op === 'linear' || e.op === 'exp'));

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
