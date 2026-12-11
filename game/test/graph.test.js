import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROOMS,
  ENDINGS,
  BRIDGE_TEXT,
  MIRROR_TEXT,
  resolveHotspot,
  resolveEnding,
  countFullCluePlaythroughWords,
} from '../content.js';
import {
  CLUE_BITS,
  createInitialState,
  chooseSpaceOption,
  unlockClue,
  deriveView,
} from '../engine.js';
import { createStorage } from '../storage.js';
import { mountVeilGame } from '../game.js';

function createMiniDom() {
  function makeClassList(el) {
    const set = new Set();
    return {
      add(...names) {
        for (const n of names) if (n) set.add(n);
        el._className = [...set].join(' ');
      },
      remove(...names) {
        for (const n of names) set.delete(n);
        el._className = [...set].join(' ');
      },
      contains(name) {
        return set.has(name);
      },
      sync(raw) {
        set.clear();
        for (const part of String(raw || '').split(/\s+/)) {
          if (part) set.add(part);
        }
        el._className = [...set].join(' ');
      },
    };
  }

  function makeCanvasCtx() {
    const calls = [];
    return {
      calls,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      globalAlpha: 1,
      fillRect(...args) { calls.push(['fillRect', ...args]); },
      strokeRect(...args) { calls.push(['strokeRect', ...args]); },
      beginPath() { calls.push(['beginPath']); },
      moveTo(x, y) { calls.push(['moveTo', x, y]); },
      lineTo(x, y) { calls.push(['lineTo', x, y]); },
      stroke() { calls.push(['stroke']); },
      fillText(text, x, y) { calls.push(['fillText', text, x, y]); },
      save() { calls.push(['save']); },
      restore() { calls.push(['restore']); },
    };
  }

  function createElement(tag) {
    const el = new EventTarget();
    el.tagName = tag.toUpperCase();
    el.children = [];
    el.parentElement = null;
    el.attrs = new Map();
    el.dataset = {};
    el._className = '';
    el.classList = makeClassList(el);
    el._textContent = '';
    el.value = '';
    el.hidden = false;
    el.width = 480;
    el.height = 300;
    Object.defineProperty(el, 'id', {
      get() { return el.attrs.get('id') || ''; },
      set(v) { el.attrs.set('id', String(v)); },
    });
    Object.defineProperty(el, 'className', {
      get() { return el._className; },
      set(v) { el.classList.sync(v); },
    });
    Object.defineProperty(el, 'textContent', {
      get() {
        if (el.children.length === 0) return el._textContent;
        return el._textContent + el.children.map((c) => c.textContent).join('');
      },
      set(v) {
        el._textContent = String(v);
        el.children = [];
      },
    });
    el.setAttribute = (k, v) => {
      if (k === 'style') throw new Error('Inline style attribute is forbidden');
      const s = String(v);
      el.attrs.set(k, s);
      if (k === 'class') el.classList.sync(s);
      if (k === 'hidden') el.hidden = true;
    };
    el.getAttribute = (k) => (el.attrs.has(k) ? el.attrs.get(k) : null);
    el.hasAttribute = (k) => el.attrs.has(k);
    el.removeAttribute = (k) => {
      el.attrs.delete(k);
      if (k === 'hidden') el.hidden = false;
    };
    el.append = (...nodes) => {
      for (const n of nodes) {
        if (typeof n === 'string') el._textContent += n;
        else if (n) {
          n.parentElement = el;
          el.children.push(n);
        }
      }
    };
    el.contains = (target) => {
      if (!target) return false;
      if (target === el) return true;
      return el.children.some((c) => c === target || (typeof c.contains === 'function' && c.contains(target)));
    };
    el.replaceChildren = (...nodes) => {
      for (const c of el.children) c.parentElement = null;
      el.children = [];
      el._textContent = '';
      el.append(...nodes);
    };
    el.focus = () => { doc.activeElement = el; };
    el.click = () => { el.dispatchEvent(new Event('click', { bubbles: true })); };
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 480, height: 300 });
    if (el.tagName === 'CANVAS') {
      const ctx = makeCanvasCtx();
      el.getContext = () => ctx;
    }
    el.querySelector = (sel) => queryAll(el, sel)[0] || null;
    el.querySelectorAll = (sel) => queryAll(el, sel);
    return el;
  }

  function matches(el, sel) {
    const attrMatch = sel.match(/^([a-z0-9_-]*)(?:\.([a-z0-9_-]+))?\[([^=\]]+)(?:="([^"]*)")?\]$/i);
    if (attrMatch) {
      const [, tag, cls, attr, val] = attrMatch;
      if (tag && el.tagName !== tag.toUpperCase()) return false;
      if (cls && !el.classList.contains(cls)) return false;
      if (!el.hasAttribute(attr)) return false;
      if (val !== undefined && el.getAttribute(attr) !== val) return false;
      return true;
    }
    if (sel.startsWith('#')) return el.id === sel.slice(1);
    if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
    return el.tagName === sel.toUpperCase();
  }

  function queryAll(root, sel, out = []) {
    for (const child of root.children) {
      if (matches(child, sel)) out.push(child);
      queryAll(child, sel, out);
    }
    return out;
  }

  const doc = new EventTarget();
  doc.activeElement = null;
  doc.createElement = createElement;

  const win = new EventTarget();
  win.requestAnimationFrame = () => 1;
  win.cancelAnimationFrame = () => {};
  win.matchMedia = () => ({ matches: true });
  win.getComputedStyle = () => ({
    getPropertyValue: (prop) => ({
      '--veil-void': 'rgb(6, 7, 11)',
      '--veil-panel': 'rgb(23, 21, 32)',
      '--veil-slab': 'rgb(26, 24, 54)',
      '--veil-white': 'rgb(240, 246, 242)',
      '--veil-green': 'rgb(80, 250, 123)',
      '--veil-green-bright': 'rgb(0, 255, 102)',
      '--veil-cyan': 'rgb(139, 233, 253)',
      '--veil-pink': 'rgb(255, 121, 198)',
      '--veil-amber': 'rgb(255, 184, 108)',
      '--veil-violet': 'rgb(189, 147, 249)',
      '--veil-red': 'rgb(255, 85, 85)',
      '--veil-font-mono': 'monospace',
    }[prop] || ''),
  });

  const stage = createElement('div');
  return { doc, win, stage };
}

function createSilentAudio() {
  return {
    async enable() { return true; },
    disable() {},
    isOn: () => false,
    suspend() {},
    resume() {},
    playTurnstile() {},
    playBlip() {},
    playCompliant() {},
    playVariance() {},
    playBurden() {},
    playLift() {},
  };
}

function createMemoryStorage() {
  const map = new Map();
  return createStorage({
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  });
}

test('all 5 Precinct spaces exist with valid hotspots, walkable spawns/approaches, altCoords, and forward exits', () => {
  assert.deepEqual(ROOMS.map((r) => r.id), ['turnstile', 'floor', 'access', 'alcove', 'lift']);
  for (const r of ROOMS) {
    assert.ok(r.width >= 8 && r.width <= 12, `Room ${r.id} width ${r.width} outside 8-12 tile cap`);
    assert.ok(Array.isArray(r.hotspots) && r.hotspots.length >= 2, `Room ${r.id} must have >= 2 hotspots`);
    assert.ok(
      r.spawn.x >= 1 && r.spawn.x <= r.width - 2 && r.spawn.y >= 1 && r.spawn.y <= r.height - 2,
      `Room ${r.id} spawn (${r.spawn.x},${r.spawn.y}) outside stepPlayer walkable bounds`,
    );
    assert.equal(
      r.walls.has(`${r.spawn.x},${r.spawn.y}`),
      false,
      `Room ${r.id} spawn (${r.spawn.x},${r.spawn.y}) collides with wall`,
    );
    if (r.index < 4) {
      const exit = r.hotspots.find((h) => h.kind === 'exit');
      assert.ok(exit, `Room ${r.id} missing forward exit hotspot`);
      assert.equal(exit.targetRoom, r.index + 1, `Room ${r.id} exit must lead to room ${r.index + 1}`);
    }
    for (const h of r.hotspots) {
      assert.ok(h.x >= 0 && h.x < r.width, `Hotspot ${h.id} x=${h.x} out of bounds for width ${r.width}`);
      assert.ok(h.y >= 0 && h.y < r.height, `Hotspot ${h.id} y=${h.y} out of bounds for height ${r.height}`);
      if (h.approach) {
        assert.ok(
          h.approach.x >= 1 &&
            h.approach.x <= r.width - 2 &&
            h.approach.y >= 1 &&
            h.approach.y <= r.height - 2,
          `Hotspot ${h.id} approach (${h.approach.x},${h.approach.y}) outside walkable bounds`,
        );
        assert.equal(
          r.walls.has(`${h.approach.x},${h.approach.y}`),
          false,
          `Hotspot ${h.id} approach (${h.approach.x},${h.approach.y}) collides with wall`,
        );
      }
      for (const pt of h.altCoords || []) {
        assert.ok(
          pt.x >= 0 && pt.x < r.width && pt.y >= 0 && pt.y < r.height,
          `Hotspot ${h.id} altCoord (${pt.x},${pt.y}) out of room bounds`,
        );
      }
    }
  }
  // Space 2 terminal_player tile (9,4) must stay > 1 Manhattan tile away from floor_exit coordinates
  const floorExit = ROOMS[1].hotspots.find((h) => h.id === 'floor_exit');
  const exitPts = [{ x: floorExit.x, y: floorExit.y }, ...(floorExit.altCoords || [])];
  for (const pt of exitPts) {
    const dist = Math.abs(pt.x - 9) + Math.abs(pt.y - 4);
    assert.ok(dist > 1, `Space 2 floor_exit coord (${pt.x},${pt.y}) is too close to terminal_player (9,4)`);
  }
});

test('all 8 choice permutations resolve cleanly to valid endings and Architect Mirror', () => {
  const seen = new Set();
  for (const c0 of [1, 2]) {
    for (const c1 of [1, 2]) {
      for (const c2 of [1, 2]) {
        let s = createInitialState();
        s = chooseSpaceOption(s, 0, c0);
        s = chooseSpaceOption(s, 1, c1);
        s = chooseSpaceOption(s, 2, c2);
        s = unlockClue(s, 'initials');
        s = unlockClue(s, 'memo');
        const v = deriveView(s);
        assert.ok(ENDINGS[v.endingKey], `Missing ending copy for ${v.endingKey}`);
        assert.equal(v.hasMirror, true);
        seen.add(v.endingKey);
      }
    }
  }
  assert.deepEqual([...seen].sort(), ['green', 'seeing', 'standing']);
  assert.ok(BRIDGE_TEXT.length > 20 && MIRROR_TEXT.length > 20);
});

test('Space 3 kiosk reflects verified_rubber_stamp with clue_ripple_hit AND quarantined hold', () => {
  const accessRoom = ROOMS[2];
  const kiosk = accessRoom.hotspots.find((h) => h.id === 'kiosk');
  assert.ok(kiosk, 'Space 3 must expose kiosk hotspot');

  // Branch 1: Compliant Cadence on Floor -> verified_rubber_stamp -> unlocks ripple_hit
  const rubberState = chooseSpaceOption(createInitialState(), 0, 1);
  const rubberView = deriveView(rubberState);
  assert.equal(rubberView.batch882, 'verified_rubber_stamp');
  const rubberResolved = resolveHotspot(kiosk, rubberState, rubberView);
  const rubberText = rubberResolved.prose.map((p) => (typeof p === 'string' ? p : p.text)).join(' ');
  assert.match(rubberText, /HT-04-882/);
  assert.match(rubberText, /VERIFIED BY HUMAN IN THE LOOP/);
  assert.equal(rubberResolved.clue, 'ripple_hit');

  // Branch 2: Asymmetric Triage on Floor -> quarantined -> HELD IN VARIANCE QUARANTINE
  const holdState = chooseSpaceOption(createInitialState(), 0, 2);
  const holdView = deriveView(holdState);
  assert.equal(holdView.batch882, 'quarantined');
  const holdResolved = resolveHotspot(kiosk, holdState, holdView);
  const holdText = holdResolved.prose.map((p) => (typeof p === 'string' ? p : p.text)).join(' ');
  assert.match(holdText, /HT-04-882/);
  assert.match(holdText, /HELD IN VARIANCE QUARANTINE/);
  assert.equal(holdResolved.clue, null);

  // Verify live mount unlocks CLUE_BITS.ripple_hit on verified_rubber_stamp path
  const { doc, win, stage } = createMiniDom();
  const game = mountVeilGame(stage, {
    doc,
    win,
    storage: createMemoryStorage(),
    audio: createSilentAudio(),
    reducedMotion: true,
    onLiftVeil: () => {},
  });
  stage.querySelector('button[data-hotspot="turnstile_exit"]').click();
  stage.querySelector('button[data-hotspot="maren"]').click();
  stage.querySelector('button[data-choice="1"]').click();
  stage.querySelector('button[data-hotspot="floor_exit"]').click();
  assert.equal(game.getState().room, 2);
  stage.querySelector('button[data-hotspot="kiosk"]').click();
  assert.equal(Boolean(game.getState().clues & CLUE_BITS.ripple_hit), true);
  assert.match(stage.querySelector('.veil-hud-col').textContent, /VERIFIED BY HUMAN IN THE LOOP/);
  game.destroy();
});

test('Ending 2 dynamically reflects all 6 mixed permutations across Floor, Access, and Alcove', () => {
  const mixedCombos = [
    [1, 1, 2],
    [1, 2, 1],
    [2, 1, 1],
    [1, 2, 2],
    [2, 1, 2],
    [2, 2, 1],
  ];
  const renderedSet = new Set();

  for (const [c0, c1, c2] of mixedCombos) {
    let s = createInitialState();
    s = chooseSpaceOption(s, 0, c0);
    s = chooseSpaceOption(s, 1, c1);
    s = chooseSpaceOption(s, 2, c2);
    const v = deriveView(s);
    assert.equal(v.endingKey, 'standing');

    const resolved = resolveEnding(s, v);
    assert.equal(resolved.key, 'standing');
    assert.match(resolved.readout, new RegExp(`AUDIT FLAGS: ${v.auditFlags.length}`));

    const joined = resolved.paragraphs.join(' ');
    if (c0 === 2) assert.match(joined, /Maren finishes shift upright/);
    else assert.match(joined, /HT-04-882 sailed through unchecked/);

    if (c1 === 2) assert.match(joined, /06:00 human specialist tray/);
    else assert.match(joined, /closed bot receipt/);

    if (c2 === 2) assert.match(joined, /hard screening cutoffs/);
    else assert.match(joined, /eleven-millisecond banner/);

    renderedSet.add(`${resolved.readout} :: ${joined}`);
  }
  assert.equal(renderedSet.size, 6, 'All 6 mixed permutations must render distinct Ending 2 copy');
});

test('full 5-space mounted playthrough renders Spaces 3-5 props, universal bridge, and Architect Mirror', () => {
  const { doc, win, stage } = createMiniDom();
  const game = mountVeilGame(stage, {
    doc,
    win,
    storage: createMemoryStorage(),
    audio: createSilentAudio(),
    reducedMotion: true,
    onLiftVeil: () => {},
  });

  const canvas = stage.querySelector('#precinct-canvas');
  const ctx = canvas.getContext('2d');

  // Space 1: unlock initials & exit
  stage.querySelector('button[data-hotspot="plaque"]').click();
  stage.querySelector('button[data-hotspot="turnstile_exit"]').click();

  // Space 2: unlock cadence, choose Asymmetric Triage (2), exit
  stage.querySelector('button[data-hotspot="cadence"]').click();
  stage.querySelector('button[data-hotspot="maren"]').click();
  stage.querySelector('button[data-choice="2"]').click();
  stage.querySelector('button[data-hotspot="floor_exit"]').click();
  assert.equal(game.getState().room, 2);

  // Space 3: check quarantine kiosk text, unlock blindspot, speak with Tomas, choose Tactical Opacity (2)
  const accessLabels = ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
  assert.ok(accessLabels.some((t) => /TOMAS/i.test(t)), 'Space 3 canvas must draw Tomas');
  assert.ok(accessLabels.some((t) => /KIOSK/i.test(t)), 'Space 3 canvas must draw eligibility kiosk');
  assert.ok(accessLabels.some((t) => /LATCH/i.test(t)), 'Space 3 canvas must draw maintenance latch');

  stage.querySelector('button[data-hotspot="kiosk"]').click();
  assert.match(stage.querySelector('.veil-hud-col').textContent, /HELD IN VARIANCE QUARANTINE/);
  stage.querySelector('button[data-hotspot="latch"]').click();
  assert.equal(Boolean(game.getState().clues & CLUE_BITS.blindspot), true);
  stage.querySelector('button[data-hotspot="tomas"]').click();
  stage.querySelector('button[data-choice="2"]').click();
  assert.match(stage.querySelector('.veil-hud-col').textContent, /audit flag over a brick wall/);
  stage.querySelector('button[data-hotspot="access_exit"]').click();
  assert.equal(game.getState().room, 3);

  // Space 4: check props, unlock memo, speak with Nadia, choose Institutional Optimism (1) -> Ending 2 (2 flags)
  ctx.calls.length = 0;
  stage.querySelector('button[data-hotspot="portal"]').click();
  const alcoveLabels = ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
  assert.ok(alcoveLabels.some((t) => /NADIA/i.test(t)), 'Space 4 canvas must draw Nadia');
  assert.ok(alcoveLabels.some((t) => /PORTAL/i.test(t)), 'Space 4 canvas must draw Career Portal table');
  assert.ok(alcoveLabels.some((t) => /Q2 MEMO/i.test(t)), 'Space 4 canvas must draw Q2 memo corkboard');
  assert.equal(Boolean(game.getState().clues & CLUE_BITS.memo), true);

  stage.querySelector('button[data-hotspot="nadia"]').click();
  stage.querySelector('button[data-choice="1"]').click();
  stage.querySelector('button[data-hotspot="alcove_exit"]').click();
  assert.equal(game.getState().room, 4);

  // Space 5: verify dynamic Ending 2 readout, Bridge, Architect's Mirror, and lift props
  const hudText = stage.querySelector('.veil-hud-col').textContent;
  assert.match(hudText, /AUDIT FLAGS: 2/);
  assert.match(hudText, /Maren finishes shift upright/);
  assert.match(hudText, /06:00 human specialist tray/);
  assert.match(hudText, /eleven-millisecond banner/);
  assert.match(hudText, /work-system governance belongs upstream/);
  assert.match(hudText, /THE ARCHITECT'S MIRROR/);

  const liftLabels = ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
  assert.ok(liftLabels.some((t) => /LIFT/i.test(t)), 'Space 5 canvas must draw express lift doors');
  assert.ok(liftLabels.some((t) => /AUDIT/i.test(t)), 'Space 5 canvas must draw audit terminal');
  assert.ok(liftLabels.some((t) => /STREET/i.test(t)), 'Space 5 canvas must draw street exit');

  game.destroy();
});

test('Ending 1 and Ending 3 preserve core narrative and solidarity invariants', () => {
  // Ending 1: The Green Balance (0 burdens)
  let greenState = createInitialState();
  greenState = chooseSpaceOption(greenState, 0, 1);
  greenState = chooseSpaceOption(greenState, 1, 1);
  greenState = chooseSpaceOption(greenState, 2, 1);
  const greenView = deriveView(greenState);
  const green = resolveEnding(greenState, greenView);
  const greenText = green.paragraphs.join(' ');
  assert.equal(green.key, 'green');
  assert.match(green.readout, /COMPLIANCE: GREEN/);
  assert.match(greenText, /review fatigue/i);
  assert.match(greenText, /Maren/);
  assert.match(greenText, /Tomas/);
  assert.match(greenText, /HT-04-882 \/\/ VERIFIED BY HUMAN IN THE LOOP/);
  assert.match(greenText, /Nadia/);
  assert.match(greenText, /eleven milliseconds/i);

  // Ending 3: The Weight of Seeing (3 burdens)
  let seeingState = createInitialState();
  seeingState = chooseSpaceOption(seeingState, 0, 2);
  seeingState = chooseSpaceOption(seeingState, 1, 2);
  seeingState = chooseSpaceOption(seeingState, 2, 2);
  const seeingView = deriveView(seeingState);
  const seeing = resolveEnding(seeingState, seeingView);
  const seeingText = seeing.paragraphs.join(' ');
  assert.equal(seeing.key, 'seeing');
  assert.match(seeing.readout, /AUDIT FLAGS: 3/);
  assert.match(seeingText, /employment terminated/i);
  assert.match(seeingText, /Maren/);
  assert.match(seeingText, /thermos tea/i);
  assert.match(seeingText, /Tomas/);
  assert.match(seeingText, /06:00 HUMAN SPECIALIST LOCK/);
  assert.match(seeingText, /Nadia/);
  assert.match(seeingText, /morning cadets/i);
});

test('full clue playthrough word count stays <= 1050 words across all 8 permutations', () => {
  const words = countFullCluePlaythroughWords();
  assert.ok(words > 400, `Expected substantial playthrough word count, got ${words}`);
  assert.ok(words <= 1050, `Full clue playthrough is ${words} words (cap 1050)`);
  for (const c0 of [1, 2]) {
    for (const c1 of [1, 2]) {
      for (const c2 of [1, 2]) {
        const permWords = countFullCluePlaythroughWords([c0, c1, c2]);
        assert.ok(
          permWords > 400 && permWords <= 1050,
          `Permutation [${c0},${c1},${c2}] is ${permWords} words (cap 1050)`,
        );
      }
    }
  }
});
