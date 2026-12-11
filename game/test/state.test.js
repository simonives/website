import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  chooseSpaceOption,
  unlockClue,
  deriveView,
  stepPlayer,
} from '../engine.js';

test('0 burdens derives The Green Balance with fatigue >= 3 and verified rubber-stamped batch 882', () => {
  let s = createInitialState();
  s = chooseSpaceOption(s, 0, 1); // Floor: Compliant Cadence
  s = chooseSpaceOption(s, 1, 1); // Access: Abstract Impartiality
  s = chooseSpaceOption(s, 2, 1); // Alcove: Institutional Optimism
  const v = deriveView(s);
  assert.equal(v.burdenCount, 0);
  assert.equal(v.fatigue, 3);
  assert.equal(v.compliance, 'green');
  assert.equal(v.batch882, 'verified_rubber_stamp');
  assert.equal(v.auditFlags.length, 0);
  assert.equal(v.endingKey, 'green');
});

test('all 3 burdens derives The Weight of Seeing with 3 audit flags, quarantined batch 882, and revoked pass', () => {
  let s = createInitialState();
  s = chooseSpaceOption(s, 0, 2); // Asymmetric Triage
  s = chooseSpaceOption(s, 1, 2); // Tactical Opacity
  s = chooseSpaceOption(s, 2, 2); // Lucid Grief
  const v = deriveView(s);
  assert.equal(v.burdenCount, 3);
  assert.equal(v.fatigue, 0);
  assert.equal(v.compliance, 'revoked');
  assert.equal(v.batch882, 'quarantined');
  assert.equal(v.auditFlags.length, 3);
  assert.equal(v.endingKey, 'seeing');
});

test('mixed choices derive The Cost of Staying Standing and Architect Mirror unlocks on initials + memo', () => {
  let s = createInitialState();
  s = chooseSpaceOption(s, 0, 2);
  s = chooseSpaceOption(s, 1, 1);
  s = chooseSpaceOption(s, 2, 1);
  s = unlockClue(s, 'initials');
  s = unlockClue(s, 'memo');
  const v = deriveView(s);
  assert.equal(v.endingKey, 'standing');
  assert.equal(v.hasMirror, true);
});

test('stepPlayer blocks wall tiles and room bounds', () => {
  const room = { width: 8, height: 6, walls: new Set(['3,2']) };
  const s = { ...createInitialState(), player: { x: 2, y: 2 } };
  const blocked = stepPlayer(s, 1, 0, room);
  assert.deepEqual(blocked.player, { x: 2, y: 2 });
  const moved = stepPlayer(s, 0, 1, room);
  assert.deepEqual(moved.player, { x: 2, y: 3 });
});
