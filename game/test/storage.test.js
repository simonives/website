import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeSaveCode, decodeSaveCode, createStorage, STORAGE_KEY } from '../storage.js';
import { createInitialState, chooseSpaceOption, unlockClue, markEndingSeen } from '../engine.js';

test('encodeSaveCode and decodeSaveCode round-trip full state cleanly using Crockford Base32', () => {
  let s = createInitialState();
  s.room = 3;
  s = chooseSpaceOption(s, 0, 2);
  s = chooseSpaceOption(s, 1, 1);
  s = chooseSpaceOption(s, 2, 2);
  s = unlockClue(s, 'initials');
  s = unlockClue(s, 'memo');
  s = markEndingSeen(s, 'standing', true);

  const code = encodeSaveCode(s);
  assert.match(code, /^VEIL-[0-9A-HJKMNP-TV-Z]{6}$/);
  const decoded = decodeSaveCode(code);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.state.room, 3);
  assert.deepEqual(decoded.state.choices, [2, 1, 2]);
  assert.equal(decoded.state.clues, s.clues);
  assert.equal(decoded.state.endingsSeen, s.endingsSeen);
});

test('decodeSaveCode rejects tampered checksum or invalid characters', () => {
  const code = encodeSaveCode(createInitialState());
  const bad = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0');
  assert.equal(decodeSaveCode(bad).ok, false);
  assert.equal(decodeSaveCode('INVALID').ok, false);
});

test('createStorage never writes on load and removes key cleanly on clear', () => {
  const map = new Map();
  const mockStore = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
  const storage = createStorage(mockStore);
  assert.equal(storage.load(), null);
  assert.equal(map.size, 0);
  storage.save(createInitialState());
  assert.equal(map.has(STORAGE_KEY), true);
  storage.clear();
  assert.equal(map.size, 0);
});

test('createStorage resolves globalThis.localStorage lazily inside try/catch when getter throws SecurityError', () => {
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('SecurityError: The operation is insecure.');
    },
  });

  try {
    const storage = createStorage();
    assert.equal(storage.load(), null);
    assert.equal(storage.save(createInitialState()), false);
    assert.equal(storage.clear(), false);
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', prevDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('encodeSaveCode guards non-object inputs cleanly', () => {
  for (const badInput of [null, undefined, 42, 'invalid']) {
    const code = encodeSaveCode(badInput);
    assert.match(code, /^VEIL-[0-9A-HJKMNP-TV-Z]{6}$/);
    const decoded = decodeSaveCode(code);
    assert.equal(decoded.ok, true);
    assert.equal(decoded.state.version, 1);
    assert.equal(decoded.state.room, 0);
  }
});

test('decodeSaveCode normalises Crockford I, L, and O lookalikes to 1 and 0', () => {
  let targetState = null;
  let canonical = '';
  for (let clues = 0; clues < 32; clues += 1) {
    const candidate = { ...createInitialState(), room: 2, clues };
    const code = encodeSaveCode(candidate);
    const body = code.slice(5);
    if (body.includes('0') && body.includes('1')) {
      targetState = candidate;
      canonical = code;
      break;
    }
  }
  assert.ok(targetState, 'Expected a state whose save code contains both 0 and 1');

  const body = canonical.slice(5);
  const withOandI = `VEIL-${body.replace(/0/g, 'O').replace(/1/g, 'I')}`;
  const withLowerAndL = `veil-${body.replace(/0/g, 'o').replace(/1/g, 'l')}`;
  const withUpperL = body.replace(/0/g, 'O').replace(/1/g, 'L');

  for (const variant of [withOandI, withLowerAndL, withUpperL]) {
    const decoded = decodeSaveCode(variant);
    assert.equal(decoded.ok, true, `Expected ${variant} to decode cleanly`);
    assert.equal(decoded.state.room, targetState.room);
    assert.equal(decoded.state.clues, targetState.clues);
  }
});
