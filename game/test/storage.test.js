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
