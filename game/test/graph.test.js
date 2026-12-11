import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROOMS,
  ENDINGS,
  BRIDGE_TEXT,
  MIRROR_TEXT,
  resolveHotspot,
  resolveChoiceOption,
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
import { createVeilRenderer, placePlayerLabel } from '../render.js';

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

    if (c1 === 2) {
      assert.match(joined, /06:00 human specialist tray/);
    } else if (c0 === 2) {
      assert.match(joined, /Your Floor quarantine held until 05:30, then expired into the automated sweep, leaving Tomas with a closed receipt and zero human appeal\./);
    } else {
      assert.match(joined, /closed bot receipt and zero human appeal/);
    }

    if (c2 === 2) assert.match(joined, /dated screening cutoffs/);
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
  assert.equal(
    green.paragraphs.at(-1),
    'The lift climbs into the cloud line while Precinct 04 resets for the next shift.',
  );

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
  assert.equal(
    seeing.paragraphs[0],
    'The express lift locks red. Automated severing flashes on the glass: employment terminated. By boardroom measures, you leave stripped: flagged, out of work, locked out of the 48th floor.',
  );
  assert.equal(
    seeing.paragraphs[1],
    'Ten minutes later at shift change, the street doors open onto wet concrete:',
  );
  assert.equal(
    seeing.paragraphs.at(-1),
    'Cold rain, no badge, and a clear head at the end of a long night.',
  );
  assert.match(seeingText, /employment terminated/i);
  assert.match(seeingText, /Maren/);
  assert.match(seeingText, /thermos tea/i);
  assert.match(seeingText, /Tomas/);
  assert.match(seeingText, /06:00 HUMAN SPECIALIST LOCK/);
  assert.match(seeingText, /Nadia/);
  assert.match(seeingText, /morning cadets/i);

  // Space 4 Choice 2 approved prose
  const alcoveBurdenOpt = ROOMS[3].choicePrompt.options.find((o) => o.option === 2);
  assert.deepEqual(alcoveBurdenOpt.outcomeProse, [
    'You stop defending the model. Your badge chimes an unapproved pause alert while you write the three cutoff weights onto her spreadsheet. The loss stays in the room with both of you; Nadia circles the cutoff dates in pen.',
  ]);
  assert.equal(
    alcoveBurdenOpt.outcomeLedger,
    'Unscheduled pause logged and internal criteria disclosed. That note will not move a single market metric, and your badge just took the strike.',
  );

  // All 6 choice options keep pre-choice tags neutral and reveal ethical framing via recordedTag
  for (const room of ROOMS) {
    if (!room.choicePrompt) continue;
    for (const opt of room.choicePrompt.options) {
      assert.equal(/ORDINARY|BURDENED/i.test(opt.tag), false, `Choice tag must stay neutral: ${opt.tag}`);
      assert.ok(typeof opt.recordedTag === 'string' && opt.recordedTag.length > 0, `Missing recordedTag on ${opt.tag}`);
      if (opt.kind === 'burdened') {
        assert.match(opt.recordedTag, /^BURDENED VIRTUE:/);
      } else {
        assert.match(opt.recordedTag, /^ORDINARY PATH:/);
      }
    }
  }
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

test('Space 3 Ordinary Path reflects Space 2 quarantine expiry vs immediate baseline close', () => {
  const accessRoom = ROOMS[2];
  const ordinaryOpt = accessRoom.choicePrompt.options.find((o) => o.option === 1);
  assert.ok(ordinaryOpt, 'Expected Space 3 ordinary choice option');

  // Branch A: Floor = Compliant Cadence (1) -> verified_rubber_stamp -> immediate TICKET CLOSED
  const rubberState = chooseSpaceOption(createInitialState(), 0, 1);
  const rubberView = deriveView(rubberState);
  const rubberResolved = resolveChoiceOption(ordinaryOpt, rubberState, rubberView);
  assert.match(rubberResolved.outcomeProse.join(' '), /TICKET CLOSED - BASELINE CONFIRMED/);
  assert.equal(rubberResolved.outcomeLedger, 'Clean process. Zero audit exposure.');

  // Branch B: Floor = Asymmetric Triage (2) -> quarantined -> 05:30 quarantine expiry prose & ledger
  const holdState = chooseSpaceOption(createInitialState(), 0, 2);
  const holdView = deriveView(holdState);
  const holdResolved = resolveChoiceOption(ordinaryOpt, holdState, holdView);
  const holdProse = holdResolved.outcomeProse.join(' ');
  assert.match(holdProse, /05:30 auto-close sweep/);
  assert.match(holdProse, /your Floor quarantine buys an hour, then expires untouched/);
  assert.equal(holdProse.includes('TICKET CLOSED - BASELINE CONFIRMED'), false);
  assert.equal(
    holdResolved.outcomeLedger,
    'Clean process. Quarantine times out at 05:30 with zero audit exposure.',
  );

  // Live mounted verification for [2, 1, 1] and [2, 1, 2]
  for (const alcoveChoice of [1, 2]) {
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
    stage.querySelector('button[data-choice="2"]').click();
    stage.querySelector('button[data-hotspot="floor_exit"]').click();

    stage.querySelector('button[data-hotspot="tomas"]').click();
    stage.querySelector('button[data-choice="1"]').click();
    const accessHud = stage.querySelector('.veil-hud-col').textContent;
    assert.match(accessHud, /05:30 auto-close sweep/);
    assert.match(accessHud, /Quarantine times out at 05:30 with zero audit exposure\./);
    assert.equal(accessHud.includes('TICKET CLOSED - BASELINE CONFIRMED'), false);

    stage.querySelector('button[data-hotspot="access_exit"]').click();
    stage.querySelector('button[data-hotspot="nadia"]').click();
    stage.querySelector(`button[data-choice="${alcoveChoice}"]`).click();
    stage.querySelector('button[data-hotspot="alcove_exit"]').click();

    const liftHud = stage.querySelector('.veil-hud-col').textContent;
    assert.match(
      liftHud,
      /Your Floor quarantine held until 05:30, then expired into the automated sweep, leaving Tomas with a closed receipt and zero human appeal\./,
    );

    game.destroy();
  }
});

test('avatar label YOU (T4) never collides with prop labels across Spaces 1-5 approaches and flips above at y >= 8', () => {
  const { doc, win, stage } = createMiniDom();
  const renderer = createVeilRenderer(stage, { doc, win, handlers: {} });
  const ctx = renderer.canvas.getContext('2d');

  // Verify Space 3 kiosk approach is cleanly moved to (6, 6)
  const accessKiosk = ROOMS[2].hotspots.find((h) => h.id === 'kiosk');
  assert.deepEqual(accessKiosk.approach, { x: 6, y: 6 });

  function labelBox(text, x, y) {
    const width = Math.ceil(text.length * 6);
    return { x1: x, x2: x + width, y1: y - 9, y2: y + 1 };
  }

  function boxesOverlap(a, b) {
    return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  }

  for (const room of ROOMS) {
    const propLabels = new Set((room.props || []).map((p) => p.label));
    for (const h of room.hotspots) {
      if (!h.approach) continue;
      ctx.calls.length = 0;
      const state = { ...createInitialState(h.approach), room: room.index };
      renderer.renderCanvas({
        room,
        state,
        view: deriveView(state),
        tick: 0,
        reducedMotion: true,
      });

      const fillTexts = ctx.calls.filter((c) => c[0] === 'fillText');
      const playerCall = fillTexts.find((c) => c[1] === 'YOU (T4)');
      assert.ok(playerCall, `Missing YOU (T4) label in ${room.id} at ${h.id}`);
      const playerBox = labelBox(playerCall[1], playerCall[2], playerCall[3]);

      for (const [, text, x, y] of fillTexts) {
        if (text === 'YOU (T4)' || !propLabels.has(text)) continue;
        const propBox = labelBox(text, x, y);
        assert.equal(
          boxesOverlap(playerBox, propBox),
          false,
          `Label collision in ${room.id} at hotspot ${h.id} (${h.approach.x},${h.approach.y}): YOU (T4) ${JSON.stringify(playerBox)} overlaps ${text} ${JSON.stringify(propBox)}`,
        );
      }

      if (room.id === 'access' && h.id === 'kiosk') {
        const kioskCall = fillTexts.find((c) => c[1] === 'KIOSK [A]');
        assert.ok(kioskCall, 'Expected KIOSK [A] label in Space 3');
        // Kiosk row py is 4 * 30 = 120 -> above kiosk is py - 6 = 114
        assert.equal(kioskCall[3], 114, `Expected KIOSK [A] drawn above kiosk at y=114, got ${kioskCall[3]}`);
      }
    }
  }

  // Avatar near bottom wall (y = 8) flips YOU (T4) above avatar at ay - 8 so it never clips bottom wall (y=276)
  ctx.calls.length = 0;
  const bottomState = { ...createInitialState({ x: 5, y: 8 }), room: 4 };
  renderer.renderCanvas({
    room: ROOMS[4],
    state: bottomState,
    view: deriveView(bottomState),
    tick: 0,
    reducedMotion: true,
  });
  const bottomPlayerCall = ctx.calls.find((c) => c[0] === 'fillText' && c[1] === 'YOU (T4)');
  assert.ok(bottomPlayerCall, 'Expected YOU (T4) label at bottom row y=8');
  const expectedAy = 8 * 30 + Math.floor((30 - 16) / 2); // 247
  assert.equal(bottomPlayerCall[3], expectedAy - 8, 'Expected YOU (T4) drawn above avatar at ay - 8 when y >= 8');
  assert.ok(bottomPlayerCall[3] < 276, 'Expected YOU (T4) strictly inside bottom wall');

  renderer.destroy();
});

test('placePlayerLabel avoids occupied boxes and all 5 rooms have zero banner or label collisions across walkable tiles', () => {
  // Direct unit checks for placePlayerLabel
  const clearPos = placePlayerLabel(212, 157, []);
  assert.deepEqual(clearPos, { x: 198, y: 180, w: 56, h: 14 });

  // Blocks below -> chooses above
  const abovePos = placePlayerLabel(212, 157, [{ x: 190, y: 178, w: 80, h: 20 }]);
  assert.deepEqual(abovePos, { x: 198, y: 138, w: 56, h: 14 });

  // Blocks below and above -> chooses left
  const leftPos = placePlayerLabel(212, 157, [
    { x: 190, y: 178, w: 80, h: 20 },
    { x: 190, y: 136, w: 80, h: 20 },
  ]);
  assert.deepEqual(leftPos, { x: 148, y: 158, w: 56, h: 14 });

  // Blocks below, above, left -> chooses right
  const rightPos = placePlayerLabel(212, 157, [
    { x: 190, y: 178, w: 80, h: 20 },
    { x: 190, y: 136, w: 80, h: 20 },
    { x: 140, y: 150, w: 70, h: 30 },
  ]);
  assert.deepEqual(rightPos, { x: 236, y: 158, w: 56, h: 14 });

  // Clamping & minimum intersection fallback when all 4 candidates intersect
  const fallbackPos = placePlayerLabel(212, 157, [
    { x: 190, y: 178, w: 80, h: 20 }, // full overlap with below (56*14 = 784)
    { x: 190, y: 136, w: 80, h: 20 }, // full overlap with above (784)
    { x: 140, y: 150, w: 70, h: 30 }, // full overlap with left (784)
    { x: 280, y: 158, w: 40, h: 14 }, // partial overlap with right (12*14 = 168)
  ]);
  assert.deepEqual(fallbackPos, { x: 236, y: 158, w: 56, h: 14 });

  const { doc, win, stage } = createMiniDom();
  const renderer = createVeilRenderer(stage, { doc, win, handlers: {} });
  const ctx = renderer.canvas.getContext('2d');

  function labelBox(text, x, y) {
    const width = Math.ceil(text.length * 6);
    return { x1: x, x2: x + width, y1: y - 9, y2: y + 1 };
  }

  function boxesOverlap(a, b) {
    return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  }

  const bannerBox = { x1: 104, x2: 376, y1: 11, y2: 31 };

  for (const room of ROOMS) {
    const cellW = 480 / (room.width || 12);
    const cellH = 300 / (room.height || 10);
    const propLabels = new Set((room.props || []).map((p) => p.label));

    for (let y = 1; y <= room.height - 2; y += 1) {
      for (let x = 1; x <= room.width - 2; x += 1) {
        if (room.walls && room.walls.has(`${x},${y}`)) continue;

        ctx.calls.length = 0;
        const state = { ...createInitialState({ x, y }), room: room.index };
        renderer.renderCanvas({
          room,
          state,
          view: deriveView(state),
          tick: 0,
          reducedMotion: true,
        });

        // Verify top corporate banner is mounted on the north wall (y=11..31)
        const bannerFill = ctx.calls.find(
          (c) => c[0] === 'fillRect' && c[1] === 104 && c[3] === 272,
        );
        assert.ok(bannerFill, `Missing corporate banner fillRect in ${room.id}`);
        assert.equal(bannerFill[2], 11, `Expected banner y=11 on north wall in ${room.id}, got ${bannerFill[2]}`);
        assert.equal(bannerFill[4], 20, `Expected banner h=20 on north wall in ${room.id}, got ${bannerFill[4]}`);

        const ax = x * cellW + Math.floor((cellW - 16) / 2);
        const ay = y * cellH + Math.floor((cellH - 16) / 2);
        const avatarBox = { x1: ax - 4, x2: ax + 20, y1: ay - 4, y2: ay + 20 };

        // a) Avatar box NEVER intersects top banner (104..376, 11..31)
        assert.equal(
          boxesOverlap(avatarBox, bannerBox),
          false,
          `Avatar at (${x},${y}) in ${room.id} intersects top banner`,
        );

        const fillTexts = ctx.calls.filter((c) => c[0] === 'fillText');
        const playerCall = fillTexts.find((c) => c[1] === 'YOU (T4)');
        assert.ok(playerCall, `Missing YOU (T4) in ${room.id} at (${x},${y})`);
        const playerBox = labelBox(playerCall[1], playerCall[2], playerCall[3]);

        // c) Zero prop-label overlap against BOTH YOU (T4) AND avatarBox across every walkable tile in all 5 rooms
        for (const [, text, tx, ty] of fillTexts) {
          if (text === 'YOU (T4)' || !propLabels.has(text)) continue;
          const pBox = labelBox(text, tx, ty);
          assert.equal(
            boxesOverlap(playerBox, pBox),
            false,
            `Label collision in ${room.id} at (${x},${y}): YOU (T4) ${JSON.stringify(playerBox)} overlaps ${text} ${JSON.stringify(pBox)}`,
          );
          assert.equal(
            boxesOverlap(avatarBox, pBox),
            false,
            `Avatar collision in ${room.id} at (${x},${y}): avatarBox ${JSON.stringify(avatarBox)} overlaps ${text} ${JSON.stringify(pBox)}`,
          );
        }

        // b) Space 3 specific checks at (6,3) and (10,3)/(10,4)/(10,5)
        const isSpace3WatchTile =
          room.id === 'access' &&
          ((x === 6 && y === 3) || (x === 10 && (y === 3 || y === 4 || y === 5)));
        if (isSpace3WatchTile) {
          const kioskBox = { x1: 240, x2: 320, y1: 120, y2: 158 };
          assert.equal(
            boxesOverlap(playerBox, kioskBox),
            false,
            `YOU (T4) at (${x},${y}) in access overlaps kiosk box`,
          );

          const kioskCall = fillTexts.find((c) => c[1] === 'KIOSK [A]');
          assert.ok(kioskCall, 'Expected KIOSK [A] in access');
          const kioskLabelBox = labelBox(kioskCall[1], kioskCall[2], kioskCall[3]);
          assert.equal(
            boxesOverlap(playerBox, kioskLabelBox),
            false,
            `YOU (T4) at (${x},${y}) in access overlaps KIOSK [A]`,
          );
          assert.equal(
            boxesOverlap(avatarBox, kioskLabelBox),
            false,
            `Avatar body at (${x},${y}) in access overlaps KIOSK [A]`,
          );
          if (x === 6 && y === 3) {
            assert.equal(kioskCall[3], 170, 'Expected KIOSK [A] flipped below kiosk frame (170) at (6,3)');
          }

          const alcoveCall = fillTexts.find((c) => c[1] === 'ALCOVE ->');
          assert.ok(alcoveCall, 'Expected ALCOVE -> in access');
          const alcoveBox = labelBox(alcoveCall[1], alcoveCall[2], alcoveCall[3]);
          assert.equal(
            boxesOverlap(playerBox, alcoveBox),
            false,
            `YOU (T4) at (${x},${y}) in access overlaps ALCOVE ->`,
          );
          assert.equal(
            boxesOverlap(avatarBox, alcoveBox),
            false,
            `Avatar body at (${x},${y}) in access overlaps ALCOVE ->`,
          );
          if (x === 10 && y === 3) {
            assert.equal(alcoveCall[3], 194, 'Expected ALCOVE -> flipped below doorway (194) at (10,3)');
          }
        }
      }
    }
  }

  renderer.destroy();
});
