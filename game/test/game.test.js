import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { nextState } from '../../home-machine.js';
import { initHomeGame } from '../../home-game.js';
import { ROOM_IDS, CLUE_BITS } from '../engine.js';
import { STORAGE_KEY, createStorage, encodeSaveCode } from '../storage.js';
import {
  CORP_NAME,
  PRECINCT_CODE,
  ROOMS,
  ENDINGS,
  BRIDGE_TEXT,
  MIRROR_TEXT,
} from '../content.js';
import { mountVeilGame } from '../game.js';

function createFakeDom() {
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
      toggle(name, force) {
        const next = force === undefined ? !set.has(name) : Boolean(force);
        if (next) set.add(name);
        else set.delete(name);
        el._className = [...set].join(' ');
        return next;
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
    el.disabled = false;
    el.width = 480;
    el.height = 300;
    el.focusedCount = 0;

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
      if (k.startsWith('data-')) {
        const key = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        el.dataset[key] = s;
      }
    };
    el.getAttribute = (k) => (el.attrs.has(k) ? el.attrs.get(k) : null);
    el.hasAttribute = (k) => el.attrs.has(k);
    el.removeAttribute = (k) => {
      el.attrs.delete(k);
      if (k === 'hidden') el.hidden = false;
    };
    el.append = (...nodes) => {
      for (const n of nodes) {
        if (typeof n === 'string') {
          el._textContent += n;
        } else if (n) {
          n.parentElement = el;
          el.children.push(n);
        }
      }
    };
    el.contains = (target) => {
      if (!target) return false;
      if (target === el) return true;
      for (const c of el.children) {
        if (c === target || (typeof c.contains === 'function' && c.contains(target))) return true;
      }
      return false;
    };
    el.replaceChildren = (...nodes) => {
      if (doc.activeElement && el.contains(doc.activeElement) && doc.activeElement !== el) {
        doc.activeElement = doc.body || null;
      }
      for (const c of el.children) c.parentElement = null;
      el.children = [];
      el._textContent = '';
      el.append(...nodes);
    };
    el.remove = () => {
      if (!el.parentElement) return;
      const idx = el.parentElement.children.indexOf(el);
      if (idx >= 0) el.parentElement.children.splice(idx, 1);
      el.parentElement = null;
    };
    el.focus = () => {
      el.focusedCount += 1;
      doc.activeElement = el;
    };
    el.click = () => {
      el.dispatchEvent(new Event('click', { bubbles: true }));
    };
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 480, height: 300 });
    if (el.tagName === 'CANVAS') {
      const ctx = makeCanvasCtx();
      el.getContext = () => ctx;
    }
    el.closest = (sel) => {
      const parts = sel.split(',').map((s) => s.trim()).filter(Boolean);
      let cur = el;
      while (cur) {
        if (parts.some((p) => matches(cur, p))) return cur;
        cur = cur.parentElement;
      }
      return null;
    };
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
    getPropertyValue: (prop) => {
      const map = {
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
      };
      return map[prop] || '';
    },
  });

  const stage = createElement('div');
  return { doc, win, stage };
}

function createMockStore() {
  const map = new Map();
  let writeCount = 0;
  return {
    map,
    get writeCount() { return writeCount; },
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      writeCount += 1;
      map.set(k, String(v));
    },
    removeItem: (k) => { map.delete(k); },
  };
}

function createMockAudio() {
  let on = false;
  const events = [];
  return {
    events,
    async enable() { on = true; events.push('enable'); return true; },
    disable() { on = false; events.push('disable'); },
    isOn: () => on,
    suspend() { events.push('suspend'); },
    resume() { events.push('resume'); },
    playTurnstile() { events.push('turnstile'); },
    playBlip() { events.push('blip'); },
    playCompliant() { events.push('compliant'); },
    playVariance() { events.push('variance'); },
    playBurden() { events.push('burden'); },
    playLift() { events.push('lift'); },
  };
}

test('escape lifts the Veil from game to site and does not bounce back from site', () => {
  const fromGame = nextState('game', 'escape', { fromGame: false });
  assert.equal(fromGame.state, 'site');
  assert.equal(fromGame.historyOp, 'push-site');
  assert.equal(fromGame.fromGame, true);

  const fromSite = nextState('site', 'escape', { fromGame: true });
  assert.equal(fromSite.state, 'site');
  assert.equal(fromSite.historyOp, 'none');

  const fromDirectSite = nextState('site', 'escape', { fromGame: false });
  assert.equal(fromDirectSite.state, 'site');
  assert.equal(fromDirectSite.historyOp, 'none');
});

test('content.js exports Halcyon-Turbator vertical slice constants, 5 rooms, and endings', () => {
  assert.equal(CORP_NAME, 'Halcyon-Turbator');
  assert.equal(PRECINCT_CODE, 'HT // PRECINCT 04');
  assert.equal(ROOMS.length, ROOM_IDS.length);
  assert.deepEqual(ROOMS.map((r) => r.id), ROOM_IDS);
  assert.ok(ROOMS[0].hotspots.some((h) => h.clue === 'initials'));
  assert.ok(ROOMS[1].hotspots.some((h) => h.clue === 'cadence'));
  assert.equal(ROOMS[1].choicePrompt.options.length, 2);
  assert.ok(ENDINGS.green && ENDINGS.standing && ENDINGS.seeing);
  assert.ok(BRIDGE_TEXT.length > 20);
  assert.ok(MIRROR_TEXT.length > 20);
});

test('mountVeilGame mounts frayed shell, defers storage writes, and enforces layered Escape', () => {
  const { doc, win, stage } = createFakeDom();
  const mockStore = createMockStore();
  const storage = createStorage(mockStore);
  const audio = createMockAudio();
  let liftCount = 0;

  const game = mountVeilGame(stage, {
    doc,
    win,
    storage,
    audio,
    reducedMotion: true,
    onLiftVeil: () => { liftCount += 1; },
  });

  // Zero writes on passive mount
  assert.equal(mockStore.writeCount, 0);
  assert.equal(mockStore.map.has(STORAGE_KEY), false);

  // Required accessibility elements exist
  const root = stage.querySelector('.veil-root');
  assert.ok(root, 'Expected .veil-root inside stage');
  const label = stage.querySelector('label[for="veil-save-code"]');
  const input = stage.querySelector('#veil-save-code');
  assert.ok(label, 'Expected visible label for save-code input');
  assert.ok(input, 'Expected save-code input');
  assert.ok(input.getAttribute('aria-describedby'), 'Expected aria-describedby on save-code input');
  const clearBtn = stage.querySelector('button[data-action="clear-save"]');
  assert.ok(clearBtn, 'Expected Clear local save button');
  const live = stage.querySelector('[aria-live="polite"]');
  assert.ok(live, 'Expected ARIA live region');

  // Layered Escape: open drawer first -> Escape closes drawer without lifting Veil
  const saveToggle = stage.querySelector('button[data-action="toggle-save"]');
  const drawer = stage.querySelector('.veil-drawer');
  assert.equal(drawer.hidden, true);
  saveToggle.click();
  assert.equal(drawer.hidden, false);

  game.handleEscape();
  assert.equal(drawer.hidden, true);
  assert.equal(liftCount, 0);

  // Second Escape at Veil root lifts Veil
  game.handleEscape();
  assert.equal(liftCount, 1);

  // Pause / resume / destroy lifecycle
  assert.equal(game.isPaused(), false);
  game.pause();
  assert.equal(game.isPaused(), true);
  assert.ok(audio.events.includes('suspend'));
  game.resume();
  assert.equal(game.isPaused(), false);
  assert.ok(audio.events.includes('resume'));

  game.destroy();
  assert.ok(audio.events.includes('disable'));
  assert.equal(stage.children.length, 0);
});

test('vertical slice gameplay unlocks clues, records Space 2 choice, and clears local save cleanly', () => {
  const { doc, win, stage } = createFakeDom();
  const mockStore = createMockStore();
  const storage = createStorage(mockStore);
  const audio = createMockAudio();

  const game = mountVeilGame(stage, {
    doc,
    win,
    storage,
    audio,
    reducedMotion: true,
    onLiftVeil: () => {},
  });

  // Space 1: inspect Operating Charter Plaque -> unlocks initials clue & lazily persists
  const plaqueBtn = stage.querySelector('button[data-hotspot="plaque"]');
  assert.ok(plaqueBtn, 'Expected Space 1 Charter Plaque hotspot button');
  plaqueBtn.click();
  assert.ok(mockStore.writeCount >= 1, 'Expected lazy save write after explicit action');
  assert.equal(Boolean(game.getState().clues & CLUE_BITS.initials), true);

  // Space 1 -> Space 2 via turnstile exit
  const turnstileBtn = stage.querySelector('button[data-hotspot="turnstile_exit"]');
  assert.ok(turnstileBtn, 'Expected Space 1 Turnstile exit button');
  turnstileBtn.click();
  assert.equal(game.getState().room, 1);

  // Space 2: inspect Queue Cadence -> unlocks cadence clue
  const cadenceBtn = stage.querySelector('button[data-hotspot="cadence"]');
  assert.ok(cadenceBtn, 'Expected Space 2 Queue Cadence hotspot button');
  cadenceBtn.click();
  assert.equal(Boolean(game.getState().clues & CLUE_BITS.cadence), true);

  // Space 2: speak with Maren -> opens choice cards -> pick Burdened Virtue (option 2)
  const marenBtn = stage.querySelector('button[data-hotspot="maren"]');
  assert.ok(marenBtn, 'Expected Space 2 Maren hotspot button');
  marenBtn.click();
  const burdenBtn = stage.querySelector('button[data-choice="2"]');
  assert.ok(burdenBtn, 'Expected Burdened Virtue choice button');
  burdenBtn.click();
  assert.equal(game.getState().choices[0], 2);
  assert.equal(mockStore.map.has(STORAGE_KEY), true);

  // Clear local save removes storage key and resets state
  const clearBtn = stage.querySelector('button[data-action="clear-save"]');
  clearBtn.click();
  assert.equal(mockStore.map.has(STORAGE_KEY), false);
  assert.equal(game.getState().room, 0);
  assert.equal(game.getState().clues, 0);
  assert.deepEqual(game.getState().choices, [0, 0, 0]);

  game.destroy();
});

test('save-code restore validates input and restores shift state; Space 5 Replay preserves endingsSeen', () => {
  const { doc, win, stage } = createFakeDom();
  const mockStore = createMockStore();
  const storage = createStorage(mockStore);
  const audio = createMockAudio();

  const game = mountVeilGame(stage, {
    doc,
    win,
    storage,
    audio,
    reducedMotion: true,
    onLiftVeil: () => {},
  });

  // Open drawer and submit invalid code
  stage.querySelector('button[data-action="toggle-save"]').click();
  const input = stage.querySelector('#veil-save-code');
  input.value = 'BAD';
  stage.querySelector('button[data-action="load-save"]').click();
  const status = stage.querySelector('#veil-save-status');
  assert.match(status.textContent, /six characters/i);

  // Submit valid code pointing at Space 4 (Alcove) with completed choices
  const validCode = encodeSaveCode({
    version: 1,
    room: 3,
    choices: [2, 1, 1],
    clues: CLUE_BITS.initials | CLUE_BITS.cadence,
    endingsSeen: 0,
  });
  input.value = validCode;
  stage.querySelector('button[data-action="load-save"]').click();
  assert.equal(game.getState().room, 3);
  assert.equal(game.getState().choices[0], 2);

  // Continue into Space 5 (The Glass Lift) -> records endingsSeen and renders Replay Shift
  stage.querySelector('button[data-hotspot="alcove_exit"]').click();
  assert.equal(game.getState().room, 4);
  assert.ok(game.getState().endingsSeen > 0, 'Expected endingsSeen bit set on reaching Space 5');

  const endingsMask = game.getState().endingsSeen;
  const replayBtn = stage.querySelector('button[data-action="replay-shift"]');
  assert.ok(replayBtn, 'Expected Replay Shift button in Space 5');
  replayBtn.click();
  assert.equal(game.getState().room, 0);
  assert.deepEqual(game.getState().choices, [0, 0, 0]);
  assert.equal(game.getState().endingsSeen, endingsMask);

  game.destroy();
});

test('home-game.js mounts Veil shell, marks ready, injects .veil-link, and routes Escape cleanly', async () => {
  const { doc, win } = createFakeDom();
  const html = doc.createElement('html');
  const body = doc.createElement('body');
  const header = doc.createElement('header');
  header.className = 'site-header';
  const nav = doc.createElement('nav');
  nav.className = 'container';
  header.append(nav);
  const main = doc.createElement('main');
  const h1 = doc.createElement('h1');
  h1.className = 'hero-headline';
  main.append(h1);
  body.append(header, main);
  html.append(body);
  doc.documentElement = html;
  doc.body = body;
  doc.querySelector = (sel) => {
    if (sel === '.site-header nav.container') return nav;
    if (sel === 'h1.hero-headline') return h1;
    if (sel === 'main') return main;
    if (sel === '.site-header') return header;
    return body.querySelector(sel);
  };

  let escapeCalls = 0;
  let liftCallback = null;
  const historyPushes = [];
  const hist = {
    state: null,
    pushState(st, _t, url) {
      hist.state = st;
      historyPushes.push(url);
    },
    back() {},
  };

  const ctrl = initHomeGame({
    win,
    doc,
    loc: { pathname: '/', search: '', hash: '' },
    hist,
    loadGame: async () => ({
      mountVeilGame(_stage, opts) {
        liftCallback = opts.onLiftVeil;
        return {
          pause() {},
          resume() {},
          isPaused: () => false,
          destroy() {},
          handleEscape() {
            escapeCalls += 1;
            liftCallback();
          },
        };
      },
    }),
  });

  await ctrl.ready;

  assert.equal(html.hasAttribute('data-home-ready'), true);
  assert.equal(ctrl.getState(), 'game');
  const navLink = nav.querySelector('.veil-link');
  assert.ok(navLink, 'Expected .veil-link injected in header nav');
  assert.equal(navLink.textContent, 'Enter After the Veil');

  // Escape in game forwards to game.handleEscape() -> transitions to site
  const escInGame = new Event('keydown', { cancelable: true });
  escInGame.key = 'Escape';
  doc.dispatchEvent(escInGame);
  assert.equal(escapeCalls, 1);
  assert.equal(ctrl.getState(), 'site');
  assert.equal(historyPushes[0], '/#site');

  // Escape in site does NOT bounce back to game
  const escInSite = new Event('keydown', { cancelable: true });
  escInSite.key = 'Escape';
  doc.dispatchEvent(escInSite);
  assert.equal(escapeCalls, 1);
  assert.equal(ctrl.getState(), 'site');
});

test('home-game.css removes legacy skateboard tokens and uses dimming scrim without blur', () => {
  const cssPath = path.resolve(import.meta.dirname, '..', '..', 'home-game.css');
  const css = fs.readFileSync(cssPath, 'utf8');
  assert.equal(css.includes('visibility: hidden'), false, 'Forbidden visibility: hidden in home-game.css');
  assert.equal(css.includes('#12082a'), false, 'Legacy #12082a in home-game.css');
  assert.equal(css.includes('ui-monospace'), false, 'Legacy ui-monospace in home-game.css');
  assert.equal(css.includes('min-height: 280px'), false, 'Legacy min-height: 280px in home-game.css');
  assert.equal(css.includes('backdrop-filter'), false, 'Forbidden backdrop-filter in home-game.css');
  assert.equal(css.includes('rgba(6, 7, 11, 0.82)'), true, 'Expected rgba(6, 7, 11, 0.82) dimming scrim');
  assert.match(css, /\.veil-closing a\s*\{[^}]*min-height:\s*44px/s, 'Expected 44px min-height on .veil-closing a');
});

test('focus stays inside .veil-root across hotspot inspection, choice open/select, room entry, and valid save-code restore', () => {
  const { doc, win, stage } = createFakeDom();
  doc.body = doc.createElement('body');
  const mockStore = createMockStore();
  const storage = createStorage(mockStore);
  const audio = createMockAudio();

  const game = mountVeilGame(stage, {
    doc,
    win,
    storage,
    audio,
    reducedMotion: true,
    onLiftVeil: () => {},
  });

  const root = stage.querySelector('.veil-root');
  const hudCol = stage.querySelector('.veil-hud-col');

  // Inspecting a non-choice hotspot restores focus to the matching hotspot button
  const plaqueBtn = stage.querySelector('button[data-hotspot="plaque"]');
  plaqueBtn.focus();
  plaqueBtn.click();
  assert.equal(root.contains(doc.activeElement), true, 'Focus must stay inside .veil-root after hotspot click');
  assert.equal(doc.activeElement.getAttribute('data-hotspot'), 'plaque');

  // Room transition moves focus to .veil-hud-col inside .veil-root
  const exitBtn = stage.querySelector('button[data-hotspot="turnstile_exit"]');
  exitBtn.focus();
  exitBtn.click();
  assert.equal(doc.activeElement, hudCol, 'Room entry should focus .veil-hud-col');

  // Inspecting Maren (opens choice cards) moves focus to first .choice-btn
  const marenBtn = stage.querySelector('button[data-hotspot="maren"]');
  marenBtn.focus();
  marenBtn.click();
  assert.equal(root.contains(doc.activeElement), true);
  assert.equal(doc.activeElement.getAttribute('data-choice'), '1', 'Opening choices should focus first choice card');

  // Selecting a choice moves focus to .veil-hud-col inside .veil-root
  const burdenBtn = stage.querySelector('button[data-choice="2"]');
  burdenBtn.focus();
  burdenBtn.click();
  assert.equal(doc.activeElement, hudCol, 'Recording choice should focus .veil-hud-col');

  // Valid save-code restore closes drawer and moves focus off hidden input onto .veil-hud-col
  stage.querySelector('button[data-action="toggle-save"]').click();
  const input = stage.querySelector('#veil-save-code');
  assert.equal(doc.activeElement, input);
  input.value = encodeSaveCode({
    version: 1,
    room: 4,
    choices: [2, 0, 0],
    clues: CLUE_BITS.initials,
    endingsSeen: 0,
  });
  stage.querySelector('button[data-action="load-save"]').click();
  assert.equal(stage.querySelector('.veil-drawer').hidden, true);
  assert.equal(doc.activeElement, hudCol, 'Valid save restore should move focus to .veil-hud-col');

  // Replay Shift moves focus to .veil-hud-col
  const replayBtn = stage.querySelector('button[data-action="replay-shift"]');
  replayBtn.focus();
  replayBtn.click();
  assert.equal(doc.activeElement, hudCol, 'Replay Shift should focus .veil-hud-col');

  game.destroy();
});

test('modifier shortcuts and .veil-hud-col scrolling keys are never intercepted by canvas movement', () => {
  const { doc, win, stage } = createFakeDom();
  const storage = createStorage(createMockStore());
  const audio = createMockAudio();

  const game = mountVeilGame(stage, {
    doc,
    win,
    storage,
    audio,
    reducedMotion: true,
    onLiftVeil: () => {},
  });

  const root = stage.querySelector('.veil-root');
  const canvas = stage.querySelector('#precinct-canvas');
  const hudCol = stage.querySelector('.veil-hud-col');
  const startPos = { ...game.getState().player };

  // Focus canvas and dispatch modifier shortcuts: must NOT preventDefault or move player
  canvas.focus();
  for (const mod of [
    { key: 'w', metaKey: true },
    { key: 'a', ctrlKey: true },
    { key: 'ArrowLeft', altKey: true },
  ]) {
    const ev = new Event('keydown', { cancelable: true });
    Object.assign(ev, mod);
    doc.dispatchEvent(ev);
    assert.equal(ev.defaultPrevented, false, `Modifier shortcut ${JSON.stringify(mod)} must not be intercepted`);
    assert.deepEqual(game.getState().player, startPos);
  }

  // Focus .veil-hud-col and press ArrowDown: must NOT preventDefault or move player
  hudCol.focus();
  const scrollEv = new Event('keydown', { cancelable: true });
  scrollEv.key = 'ArrowDown';
  doc.dispatchEvent(scrollEv);
  assert.equal(scrollEv.defaultPrevented, false, 'ArrowDown inside .veil-hud-col must scroll natively');
  assert.deepEqual(game.getState().player, startPos);

  // Focus canvas and press plain ArrowRight: SHOULD move player
  canvas.focus();
  const moveEv = new Event('keydown', { cancelable: true });
  moveEv.key = 'ArrowRight';
  doc.dispatchEvent(moveEv);
  assert.equal(moveEv.defaultPrevented, true);
  assert.equal(game.getState().player.x, startPos.x + 1);

  game.destroy();
});

test('toggleSound resolving while paused suspends audio cleanly and liftVeil delays suspend for chime', async () => {
  const { doc, win, stage } = createFakeDom();
  const storage = createStorage(createMockStore());

  let resolveEnable;
  const events = [];
  let on = false;
  const asyncAudio = {
    enable() {
      events.push('enable-start');
      return new Promise((res) => {
        resolveEnable = () => {
          on = true;
          events.push('enable-done');
          res(true);
        };
      });
    },
    disable() { on = false; events.push('disable'); },
    isOn: () => on,
    suspend() { events.push('suspend'); },
    resume() { events.push('resume'); },
    playTurnstile() { events.push('turnstile'); },
    playBlip() { events.push('blip'); },
    playCompliant() { events.push('compliant'); },
    playVariance() { events.push('variance'); },
    playBurden() { events.push('burden'); },
    playLift() { events.push('lift'); },
  };

  let gameRef = null;
  const game = mountVeilGame(stage, {
    doc,
    win,
    storage,
    audio: asyncAudio,
    reducedMotion: true,
    onLiftVeil: () => { gameRef.pause(); },
  });
  gameRef = game;

  // Click Sound: Off -> pause before enable resolves -> resolve enable -> must suspend!
  stage.querySelector('button[data-action="toggle-sound"]').click();
  game.pause();
  resolveEnable();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(events.at(-1), 'suspend', 'enable() resolving while paused must immediately suspend audio');

  // Resume, then lift Veil -> playLift triggers and immediate pause defers suspend
  game.resume();
  const suspendCountBeforeLift = events.filter((e) => e === 'suspend').length;
  stage.querySelector('button[data-action="lift-veil"]').click();
  assert.ok(events.includes('lift'), 'Expected lift chime to play');
  assert.equal(
    events.filter((e) => e === 'suspend').length,
    suspendCountBeforeLift,
    'Immediate pause after liftVeil should defer audio.suspend so chime is heard',
  );

  game.destroy();
});

test('structured dialogue turns attribute speakers explicitly and Space 1 exit door click advances to Space 2', () => {
  const { doc, win, stage } = createFakeDom();
  const storage = createStorage(createMockStore());
  const audio = createMockAudio();

  const game = mountVeilGame(stage, {
    doc,
    win,
    storage,
    audio,
    reducedMotion: true,
    onLiftVeil: () => {},
  });

  // Clicking the drawn exit door in Space 1 (tile x=14, y=5 -> pixel 435, 165) triggers Space 2 transition
  const canvas = stage.querySelector('#precinct-canvas');
  const clickEv = new Event('click');
  clickEv.clientX = 435;
  clickEv.clientY = 165;
  canvas.dispatchEvent(clickEv);
  assert.equal(game.getState().room, 1, 'Clicking Space 1 exit door should enter Space 2');

  // In Space 2, Maren's dialogue has 2 spoken turns and 1 stage direction -> exactly 2 .hud-speaker spans
  stage.querySelector('button[data-hotspot="maren"]').click();
  const speakers = stage.querySelectorAll('.hud-speaker');
  assert.equal(speakers.length, 2, 'Expected speaker attribution on spoken lines only');
  assert.equal(speakers[0].textContent, 'MAREN:');
  assert.equal(speakers[1].textContent, 'MAREN:');

  game.destroy();
});

test('mountVeilGame wires Layer 2 default stem lazily with zero fetch until Sound On click', async () => {
  const { doc, win, stage } = createFakeDom();
  const storage = createStorage(createMockStore());
  const fetchedUrls = [];
  const prevFetch = globalThis.fetch;
  const prevAudioCtx = globalThis.AudioContext;

  class MinimalAudioContext {
    constructor() {
      this.sampleRate = 44100;
      this.currentTime = 0;
      this.destination = {};
    }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
    createGain() {
      return {
        gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} },
        connect(t) { return t; },
        disconnect() {},
      };
    }
    createDynamicsCompressor() {
      return { threshold: { value: 0 }, ratio: { value: 1 }, connect(t) { return t; }, disconnect() {} };
    }
    createBiquadFilter() {
      return { type: 'bandpass', frequency: { value: 0 }, Q: { value: 1 }, connect(t) { return t; }, disconnect() {} };
    }
    createBuffer(ch, len, sr) {
      return { numberOfChannels: ch, length: len, sampleRate: sr, getChannelData: () => new Float32Array(len) };
    }
    createBufferSource() {
      return { buffer: null, loop: false, connect(t) { return t; }, start() {}, stop() {}, disconnect() {} };
    }
    createOscillator() {
      return {
        type: 'sine',
        frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect(t) { return t; },
        start() {},
        stop() {},
        disconnect() {},
      };
    }
    decodeAudioData() {
      return Promise.resolve({ duration: 45, length: 1984500, sampleRate: 44100 });
    }
  }

  globalThis.AudioContext = MinimalAudioContext;
  globalThis.fetch = async (url) => {
    fetchedUrls.push(String(url));
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
  };

  let game;
  try {
    game = mountVeilGame(stage, {
      doc,
      win,
      storage,
      reducedMotion: true,
      onLiftVeil: () => {},
    });

    assert.equal(fetchedUrls.length, 0, 'Passive mount must trigger zero audio fetch() calls');

    stage.querySelector('button[data-action="toggle-sound"]').click();
    await new Promise((resolve) => setTimeout(resolve, 10));

    assert.equal(fetchedUrls.length, 2);
    assert.match(fetchedUrls[0], /\/game\/audio\/veil-loop\.m4a$/);
    assert.match(fetchedUrls[1], /\/game\/audio\/veil-keytar\.m4a$/);
  } finally {
    if (game) game.destroy();
    if (prevFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = prevFetch;
    if (prevAudioCtx === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = prevAudioCtx;
  }
});

test('exit_door labels across Spaces 1 to 4 render cleanly above the door without overlapping Space 2 terminal_player', () => {
  const expectedLabels = [
    { room: 0, label: 'FLOOR ->' },
    { room: 1, label: 'ACCESS ->' },
    { room: 2, label: 'ALCOVE ->' },
    { room: 3, label: 'LIFT ->' },
  ];

  for (const { room, label } of expectedLabels) {
    const { doc, win, stage } = createFakeDom();
    const s = encodeSaveCode({ version: 1, room, choices: [0, 0, 0], clues: 0, endingsSeen: 0 });
    const store = createMockStore();
    store.map.set(STORAGE_KEY, s);
    const game = mountVeilGame(stage, {
      doc,
      win,
      storage: createStorage(store),
      audio: createMockAudio(),
      reducedMotion: true,
      onLiftVeil: () => {},
    });

    const ctx = stage.querySelector('#precinct-canvas').getContext('2d');
    const doorCalls = ctx.calls.filter((c) => c[0] === 'fillText' && c[1] === label);
    assert.equal(doorCalls.length, 1, `Expected exit_door fillText call for ${label}`);
    const [, , labelX, labelY] = doorCalls[0];
    // Door row py is 4 * 30 = 120; drawing at py - 6 keeps the label cleanly above terminal_player (y=120..158)
    assert.equal(labelY, 114, `Expected ${label} at py - 6 (114), got ${labelY}`);
    assert.ok(labelX >= 375 && labelX <= 405, `Expected ${label} aligned cleanly inside canvas width, got x=${labelX}`);

    game.destroy();
  }
});

test('WASD and Arrow keys move avatar immediately on fresh load with body focus, while honouring guards', () => {
  const { doc, win, stage } = createFakeDom();
  const body = doc.createElement('body');
  const wrapper = doc.createElement('div');
  wrapper.id = 'home-game';
  wrapper.append(stage);
  body.append(wrapper);
  doc.body = body;
  doc.activeElement = body;

  const game = mountVeilGame(stage, {
    doc,
    win,
    storage: createStorage(createMockStore()),
    audio: createMockAudio(),
    reducedMotion: true,
    onLiftVeil: () => {},
  });

  const startPos = { ...game.getState().player };
  const hudCol = stage.querySelector('.veil-hud-col');

  // Fresh load (activeElement === doc.body): ArrowRight moves avatar immediately
  const rightEv = new Event('keydown', { cancelable: true });
  rightEv.key = 'ArrowRight';
  doc.dispatchEvent(rightEv);
  assert.equal(rightEv.defaultPrevented, true);
  assert.equal(game.getState().player.x, startPos.x + 1);

  // Fresh load: KeyD ('d') also moves avatar immediately
  const dEv = new Event('keydown', { cancelable: true });
  dEv.key = 'd';
  doc.dispatchEvent(dEv);
  assert.equal(dEv.defaultPrevented, true);
  assert.equal(game.getState().player.x, startPos.x + 2);

  // Enter when body (not canvas) is focused must NOT hijack interaction
  const enterEv = new Event('keydown', { cancelable: true });
  enterEv.key = 'Enter';
  doc.dispatchEvent(enterEv);
  assert.equal(enterEv.defaultPrevented, false);

  // Modifier shortcut still ignored
  const metaPos = { ...game.getState().player };
  const metaEv = new Event('keydown', { cancelable: true });
  metaEv.key = 'd';
  metaEv.metaKey = true;
  doc.dispatchEvent(metaEv);
  assert.equal(metaEv.defaultPrevented, false);
  assert.deepEqual(game.getState().player, metaPos);

  // Focus inside .veil-hud-col still ignores movement keys
  hudCol.focus();
  const hudEv = new Event('keydown', { cancelable: true });
  hudEv.key = 'ArrowLeft';
  doc.dispatchEvent(hudEv);
  assert.equal(hudEv.defaultPrevented, false);
  assert.deepEqual(game.getState().player, metaPos);

  // Hidden/inert wrapper blocks movement keys even if not paused
  doc.activeElement = body;
  wrapper.setAttribute('hidden', '');
  const hiddenEv = new Event('keydown', { cancelable: true });
  hiddenEv.key = 'ArrowLeft';
  doc.dispatchEvent(hiddenEv);
  assert.equal(hiddenEv.defaultPrevented, false);
  assert.deepEqual(game.getState().player, metaPos);
  wrapper.removeAttribute('hidden');

  wrapper.setAttribute('inert', '');
  const inertEv = new Event('keydown', { cancelable: true });
  inertEv.key = 'ArrowLeft';
  doc.dispatchEvent(inertEv);
  assert.equal(inertEv.defaultPrevented, false);
  assert.deepEqual(game.getState().player, metaPos);
  wrapper.removeAttribute('inert');

  // Pausing blocks movement keys
  game.pause();
  const pausedEv = new Event('keydown', { cancelable: true });
  pausedEv.key = 'ArrowLeft';
  doc.dispatchEvent(pausedEv);
  assert.equal(pausedEv.defaultPrevented, false);
  assert.deepEqual(game.getState().player, metaPos);

  game.resume();
  game.destroy();

  // After destroy(), document keydown listener is removed cleanly
  const afterDestroyEv = new Event('keydown', { cancelable: true });
  afterDestroyEv.key = 'ArrowLeft';
  doc.dispatchEvent(afterDestroyEv);
  assert.equal(afterDestroyEv.defaultPrevented, false);
});

test('game.css keeps .veil-main non-shrinking above .veil-footer with clean overflow-y scroll', () => {
  const cssPath = path.resolve(import.meta.dirname, '..', 'game.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.match(css, /\.veil-main\s*\{[^}]*flex:\s*1\s+0\s+auto;/s, '.veil-main must use flex: 1 0 auto so it never shrinks over .veil-footer');
  assert.match(css, /\.veil-main\s*\{[^}]*align-items:\s*start;/s, '.veil-main must align grid items to start');
  assert.match(css, /\.veil-footer\s*\{[^}]*flex:\s*0\s+0\s+auto;/s, '.veil-footer must use flex: 0 0 auto');
  assert.match(css, /\.veil-footer\s*\{[^}]*position:\s*relative;/s, '.veil-footer must use position: relative');
  assert.match(css, /\.veil-footer\s*\{[^}]*z-index:\s*1;/s, '.veil-footer must use z-index: 1');
  assert.match(css, /\.veil-root\s*\{[^}]*overflow-y:\s*auto;/s, '.veil-root must scroll vertically when viewport height is tight');
  assert.equal(css.includes('backdrop-filter'), false, 'Forbidden backdrop-filter in game.css');
  assert.equal(css.includes('prefers-color-scheme'), false, 'Forbidden prefers-color-scheme in game.css');
  assert.equal(css.includes('data:image/svg+xml'), false, 'Forbidden data: SVG URI in game.css');
});

test('pre-choice buttons stay neutral (no ORDINARY/BURDENED or choice-btn--burden) and reveal ethical framing only after choice', () => {
  const { doc, win, stage } = createFakeDom();
  const storage = createStorage(createMockStore());
  const audio = createMockAudio();

  const game = mountVeilGame(stage, {
    doc,
    win,
    storage,
    audio,
    reducedMotion: true,
    onLiftVeil: () => {},
  });

  // Advance Space 1 -> Space 2
  stage.querySelector('button[data-hotspot="turnstile_exit"]').click();

  const cases = [
    {
      hotspot: 'maren',
      exit: 'floor_exit',
      pick: '2',
      expectedTags: ['[1 // HOLD THE 4.2s SLA]', '[2 // WAVE ROUTINE; QUARANTINE CUTS]'],
      expectedRecorded: 'RECORDED: BURDENED VIRTUE: ASYMMETRIC TRIAGE',
      expectBurdenClass: true,
    },
    {
      hotspot: 'tomas',
      exit: 'access_exit',
      pick: '1',
      expectedTags: ['[1 // FILE STANDARD KIOSK APPEAL]', '[2 // USE 90s POLLING GAP]'],
      expectedRecorded: 'RECORDED: ORDINARY PATH: ABSTRACT IMPARTIALITY',
      expectBurdenClass: false,
    },
    {
      hotspot: 'nadia',
      exit: 'alcove_exit',
      pick: '2',
      expectedTags: ['[1 // OFFER ADAPTABILITY SCRIPT]', '[2 // LOG PAUSE; SHARE CUTOFF WEIGHTS]'],
      expectedRecorded: 'RECORDED: BURDENED VIRTUE: LUCID GRIEF',
      expectBurdenClass: true,
    },
  ];

  for (const c of cases) {
    stage.querySelector(`button[data-hotspot="${c.hotspot}"]`).click();
    const btns = stage.querySelectorAll('.choice-btn');
    assert.equal(btns.length, 2, `Expected 2 neutral choice buttons for ${c.hotspot}`);
    for (let i = 0; i < btns.length; i += 1) {
      const btn = btns[i];
      assert.equal(btn.classList.contains('choice-btn--burden'), false, 'Unselected choice button must not have choice-btn--burden');
      assert.equal(/ORDINARY|BURDENED/i.test(btn.textContent), false, `Unselected choice button exposed framing: ${btn.textContent}`);
      const labelEl = btn.querySelector('.choice-label');
      assert.equal(labelEl.textContent, c.expectedTags[i]);
    }

    stage.querySelector(`button[data-choice="${c.pick}"]`).click();
    const chosenEl = stage.querySelector('.hud-chosen');
    assert.ok(chosenEl, `Expected .hud-chosen readout after selecting choice in ${c.hotspot}`);
    assert.equal(chosenEl.textContent, c.expectedRecorded);
    assert.equal(chosenEl.classList.contains('hud-chosen--burden'), c.expectBurdenClass);

    stage.querySelector(`button[data-hotspot="${c.exit}"]`).click();
  }

  game.destroy();
});
