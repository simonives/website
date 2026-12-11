// After the Veil: Canvas 2D architectural renderer, narrative HUD, semantic hotspots, and save drawer.
// Reads computed --veil-* CSS variables on mount; zero inline CSS mutations and zero hardcoded hex colours.

import { SHIFT_STAMP, BRIDGE_TEXT, MIRROR_TEXT, resolveChoiceOption, resolveEnding } from './content.js';

export const CANVAS_WIDTH = 480;
export const CANVAS_HEIGHT = 300;
export const TILE_SIZE = 40;
export const TILE_HEIGHT = 30;

function rectIntersectionArea(a, b) {
  const xOverlap = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  if (xOverlap <= 0) return 0;
  const yOverlap = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return xOverlap * yOverlap;
}

/**
 * Place the 'YOU (T4)' avatar label in the first non-overlapping candidate slot
 * around the avatar, falling back to the candidate with smallest overlap area.
 */
export function placePlayerLabel(
  ax,
  ay,
  occupiedBoxes = [],
  canvasW = CANVAS_WIDTH,
  canvasH = CANVAS_HEIGHT,
) {
  const w = 56;
  const h = 14;
  const minX = 28;
  const maxX = canvasW - 28 - w;
  const minY = 34;
  const maxY = canvasH - 28 - h;
  const clamp = (val, lo, hi) => Math.max(lo, Math.min(hi, val));

  const avatarBox = { x: ax - 4, y: ay - 4, w: 24, h: 24 };
  const obstacles = [avatarBox, ...(occupiedBoxes || [])];

  const rawCandidates = [
    { x: ax - 14, y: ay + 23 },
    { x: ax - 14, y: ay - 19 },
    { x: ax - 64, y: ay + 1 },
    { x: ax + 24, y: ay + 1 },
  ];

  let best = null;
  let bestArea = Infinity;

  for (const raw of rawCandidates) {
    const cand = {
      x: clamp(raw.x, minX, maxX),
      y: clamp(raw.y, minY, maxY),
      w,
      h,
    };
    let totalArea = 0;
    for (const box of obstacles) {
      totalArea += rectIntersectionArea(cand, box);
    }
    if (totalArea === 0) return cand;
    if (totalArea < bestArea) {
      bestArea = totalArea;
      best = cand;
    }
  }

  return best;
}

const MATRIX_GLYPHS = '01HT04VEIL882';
const MATRIX_EDGE_TEXT =
  '01 48F // HT-04 // VEIL_STATE::ACTIVE // 4.2s_SLA // RAWLS_TEST // 01101010 // PRECINCT_04';

function readTokens(win, rootEl) {
  const styles = typeof win?.getComputedStyle === 'function' ? win.getComputedStyle(rootEl) : null;
  const pick = (prop, fallback) => {
    const val = styles?.getPropertyValue(prop)?.trim();
    return val || fallback;
  };
  return {
    void: pick('--veil-void', 'black'),
    panel: pick('--veil-panel', 'black'),
    slab: pick('--veil-slab', 'navy'),
    white: pick('--veil-white', 'white'),
    green: pick('--veil-green', 'lime'),
    greenBright: pick('--veil-green-bright', 'lime'),
    cyan: pick('--veil-cyan', 'cyan'),
    pink: pick('--veil-pink', 'magenta'),
    amber: pick('--veil-amber', 'orange'),
    violet: pick('--veil-violet', 'violet'),
    red: pick('--veil-red', 'red'),
    fontMono: pick('--veil-font-mono', 'monospace'),
  };
}

function makeEl(doc, tag, opts = {}) {
  const el = doc.createElement(tag);
  if (opts.className) el.className = opts.className;
  if (opts.id) el.id = opts.id;
  if (opts.text !== undefined) el.textContent = opts.text;
  if (opts.attrs) {
    for (const [k, v] of Object.entries(opts.attrs)) {
      if (v !== undefined && v !== null) el.setAttribute(k, String(v));
    }
  }
  return el;
}

function countBits(mask) {
  let n = mask & 0x1f;
  let total = 0;
  while (n) {
    total += n & 1;
    n >>>= 1;
  }
  return total;
}

export function createVeilRenderer(stageEl, { doc, win, handlers = {} }) {
  const scrim = makeEl(doc, 'div', { className: 'veil-scrim' });
  const wrap = makeEl(doc, 'div', { className: 'veil-shell-wrap' });
  const glow = makeEl(doc, 'div', { className: 'veil-fray-glow' });
  const root = makeEl(doc, 'section', {
    className: 'veil-root',
    attrs: { 'aria-label': 'After the Veil interactive narrative' },
  });

  const matrixEdge = makeEl(doc, 'div', {
    className: 'matrix-edge',
    text: MATRIX_EDGE_TEXT,
    attrs: { 'aria-hidden': 'true' },
  });

  // Top command bar
  const topbar = makeEl(doc, 'header', { className: 'veil-topbar' });
  const titleGroup = makeEl(doc, 'div', { className: 'veil-title-group' });
  const title = makeEl(doc, 'h1', { className: 'veil-title', text: 'After the Veil' });
  const tag = makeEl(doc, 'span', { className: 'veil-tag', text: SHIFT_STAMP });
  titleGroup.append(title, tag);

  const actions = makeEl(doc, 'div', { className: 'veil-actions' });
  const soundBtn = makeEl(doc, 'button', {
    className: 'veil-btn',
    text: 'Sound: Off',
    attrs: { type: 'button', 'data-action': 'toggle-sound', 'aria-pressed': 'false' },
  });
  const saveBtn = makeEl(doc, 'button', {
    className: 'veil-btn',
    text: 'Save: VEIL-000000',
    attrs: {
      type: 'button',
      'data-action': 'toggle-save',
      'aria-expanded': 'false',
      'aria-controls': 'veil-save-drawer',
    },
  });
  const liftBtn = makeEl(doc, 'button', {
    className: 'veil-btn veil-btn--lift',
    text: 'Lift the Veil -> simonives.com',
    attrs: { type: 'button', 'data-action': 'lift-veil' },
  });
  actions.append(soundBtn, saveBtn, liftBtn);
  topbar.append(titleGroup, actions);

  // Accessible Save Code & Local Storage Drawer
  const drawer = makeEl(doc, 'div', {
    className: 'veil-drawer',
    id: 'veil-save-drawer',
    attrs: { role: 'region', 'aria-label': 'Save code and local storage', hidden: '' },
  });
  const drawerRow = makeEl(doc, 'div', { className: 'veil-drawer-row' });
  const codeReadout = makeEl(doc, 'p', {
    className: 'veil-drawer-code',
    text: 'Current save code: VEIL-000000',
  });
  const copyBtn = makeEl(doc, 'button', {
    className: 'veil-btn',
    text: 'Copy code',
    attrs: { type: 'button', 'data-action': 'copy-save' },
  });
  const closeDrawerBtn = makeEl(doc, 'button', {
    className: 'veil-btn',
    text: 'Close',
    attrs: { type: 'button', 'data-action': 'close-drawer' },
  });
  drawerRow.append(codeReadout, copyBtn, closeDrawerBtn);

  const saveForm = makeEl(doc, 'form', {
    className: 'veil-save-form',
    attrs: { 'data-action': 'load-save-form', novalidate: '' },
  });
  const saveLabel = makeEl(doc, 'label', {
    className: 'veil-save-label',
    text: 'Restore from save code',
    attrs: { for: 'veil-save-code' },
  });
  const saveHelp = makeEl(doc, 'p', {
    className: 'veil-save-help',
    id: 'veil-save-help',
    text: 'Enter a six-character code such as VEIL-XXXXXX. Stored only on your device.',
  });
  const saveInputRow = makeEl(doc, 'div', { className: 'veil-save-input-row' });
  const saveInput = makeEl(doc, 'input', {
    className: 'veil-save-input',
    id: 'veil-save-code',
    attrs: {
      type: 'text',
      name: 'saveCode',
      autocomplete: 'off',
      spellcheck: 'false',
      placeholder: 'VEIL-XXXXXX',
      'aria-describedby': 'veil-save-help veil-save-status',
    },
  });
  const loadBtn = makeEl(doc, 'button', {
    className: 'veil-btn',
    text: 'Load code',
    attrs: { type: 'submit', 'data-action': 'load-save' },
  });
  const clearBtn = makeEl(doc, 'button', {
    className: 'veil-btn veil-btn--danger',
    text: 'Clear local save',
    attrs: { type: 'button', 'data-action': 'clear-save' },
  });
  saveInputRow.append(saveInput, loadBtn, clearBtn);

  const saveStatus = makeEl(doc, 'p', {
    className: 'veil-save-status',
    id: 'veil-save-status',
    attrs: { role: 'status', 'aria-live': 'polite' },
  });
  saveForm.append(saveLabel, saveHelp, saveInputRow, saveStatus);
  drawer.append(drawerRow, saveForm);

  // Main split: Top-down canvas + narrative HUD column
  const main = makeEl(doc, 'div', { className: 'veil-main' });
  const mapCol = makeEl(doc, 'div', { className: 'veil-map-col' });
  const canvasFrame = makeEl(doc, 'div', { className: 'canvas-frame' });
  const canvas = makeEl(doc, 'canvas', {
    className: 'veil-canvas',
    id: 'precinct-canvas',
    attrs: {
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      tabindex: '0',
      role: 'img',
      'aria-label': 'Retro top-down architectural floorplan of Precinct 04',
    },
  });
  canvasFrame.append(canvas);

  const hotspotBar = makeEl(doc, 'div', {
    className: 'hotspot-bar',
    attrs: { role: 'group', 'aria-label': 'Room hotspots' },
  });

  const statusStrip = makeEl(doc, 'div', {
    className: 'status-strip',
    attrs: { 'aria-label': 'Shift status' },
  });
  mapCol.append(canvasFrame, hotspotBar, statusStrip);

  const hudCol = makeEl(doc, 'div', {
    className: 'veil-hud-col',
    attrs: { tabindex: '0', 'aria-label': 'Narrative column' },
  });

  main.append(mapCol, hudCol);

  // Footer
  const footer = makeEl(doc, 'footer', { className: 'veil-footer' });
  const privacyNote = makeEl(doc, 'span', {
    text: 'Saved locally on your device after you start playing. Zero cookies, zero tracking.',
  });
  const controlsHint = makeEl(doc, 'span');
  const keysStrong = makeEl(doc, 'strong', { text: 'WASD / Arrows' });
  const hotspotsStrong = makeEl(doc, 'strong', { text: 'Hotspot Buttons' });
  const escStrong = makeEl(doc, 'strong', { text: 'Esc' });
  controlsHint.append(keysStrong, ' or ', hotspotsStrong, ' · ', escStrong, ' lifts Veil');
  footer.append(privacyNote, controlsHint);

  const liveRegion = makeEl(doc, 'div', {
    className: 'veil-sr-only',
    attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
  });

  root.append(matrixEdge, topbar, drawer, main, footer, liveRegion);
  glow.append(root);
  wrap.append(glow);
  scrim.append(wrap);
  stageEl.replaceChildren(scrim);

  soundBtn.addEventListener('click', () => handlers.onToggleSound?.());
  saveBtn.addEventListener('click', () => handlers.onToggleSave?.());
  liftBtn.addEventListener('click', () => handlers.onLiftVeil?.());
  copyBtn.addEventListener('click', () => handlers.onCopySave?.());
  closeDrawerBtn.addEventListener('click', () => handlers.onCloseDrawer?.());
  clearBtn.addEventListener('click', () => handlers.onClearSave?.());
  saveForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handlers.onLoadSave?.(saveInput.value);
  });
  loadBtn.addEventListener('click', (e) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    handlers.onLoadSave?.(saveInput.value);
  });

  const ctx = canvas.getContext('2d');
  let palette = readTokens(win, root);

  function refreshPalette() {
    palette = readTokens(win, root);
  }

  function renderCanvas({ room, state, view, tick, reducedMotion }) {
    if (!ctx) return;
    const p = palette;
    const monoFont = `bold 10px ${p.fontMono}`;
    const cellW = CANVAS_WIDTH / (room.width || 12);
    const cellH = CANVAS_HEIGHT / (room.height || 10);

    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.void;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle architectural grid
    ctx.strokeStyle = p.violet;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 1;
    for (let x = cellW; x < CANVAS_WIDTH; x += cellW) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = cellH; y < CANVAS_HEIGHT; y += cellH) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    // Outer room walls enclosing walkable tiles
    ctx.globalAlpha = 1;
    ctx.strokeStyle = p.violet;
    ctx.lineWidth = 3;
    ctx.strokeRect(34, 24, CANVAS_WIDTH - 68, CANVAS_HEIGHT - 48);

    // Rain glass strip + animated streaks
    ctx.fillStyle = p.cyan;
    ctx.fillRect(48, 22, CANVAS_WIDTH - 96, 5);
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 18; i++) {
      const rx = 56 + i * 21;
      const ry = reducedMotion ? 8 : (tick * 1.4 + i * 7) % 16;
      ctx.fillRect(rx, ry, 2, 7);
    }

    // Matrix code column in left gutter
    ctx.fillStyle = p.green;
    ctx.globalAlpha = 0.35;
    ctx.font = `10px ${p.fontMono}`;
    const step = reducedMotion ? 0 : Math.floor(tick / 18);
    for (let g = 0; g < 9; g++) {
      const ch = MATRIX_GLYPHS[(g + step) % MATRIX_GLYPHS.length];
      ctx.fillText(ch, 14, 52 + g * 24);
    }

    // Corporate room banner mounted on the north wall
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.slab;
    ctx.fillRect(104, 11, 272, 20);
    ctx.strokeStyle = p.amber;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(104, 11, 272, 20);
    ctx.fillStyle = p.amber;
    ctx.font = `bold 10px ${p.fontMono}`;
    ctx.fillText(room.bannerText, 116, 25);

    const occupiedBoxes = [{ x: 104, y: 11, w: 272, h: 20 }];
    const addLabelBox = (text, lx, ly) => {
      if (!text) return;
      occupiedBoxes.push({
        x: lx - 2,
        y: ly - 11,
        w: Math.ceil(text.length * 6.5) + 4,
        h: 14,
      });
    };

    // Room props
    for (const prop of room.props || []) {
      const px = prop.x * cellW;
      const py = prop.y * cellH;
      const pw = prop.w * cellW;
      const ph = prop.h * cellH;

      if (prop.kind === 'terminal_ok' || prop.kind === 'terminal_alert' || prop.kind === 'terminal_player') {
        const isAlert =
          prop.kind === 'terminal_alert' ||
          (prop.kind === 'terminal_player' && state.choices[0] === 2);
        const screenColor = isAlert ? p.red : p.green;
        const screenLabel =
          prop.kind === 'terminal_player'
            ? state.choices[0] === 2
              ? '! >6.0s'
              : state.choices[0] === 1
                ? 'OK 4.2s'
                : 'T4 LIVE'
            : prop.label;

        ctx.fillStyle = p.panel;
        ctx.fillRect(px, py, pw, ph + 8);
        ctx.strokeStyle = screenColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, pw, ph + 8);

        ctx.fillStyle = screenColor;
        ctx.fillRect(px + 8, py + 7, pw - 16, 14);
        ctx.fillStyle = p.void;
        ctx.font = `bold 9px ${p.fontMono}`;
        ctx.fillText(screenLabel, px + 12, py + 17);
        occupiedBoxes.push({ x: px, y: py, w: pw, h: ph + 8 });
        addLabelBox(screenLabel, px + 12, py + 17);
      } else if (prop.kind === 'plaque') {
        ctx.fillStyle = p.slab;
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = p.amber;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, pw, ph);
        ctx.fillStyle = p.amber;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px + 6, py + 19);
        occupiedBoxes.push({ x: px, y: py, w: pw, h: ph });
        addLabelBox(prop.label, px + 6, py + 19);
      } else if (prop.kind === 'turnstile_gate') {
        ctx.fillStyle = p.slab;
        ctx.fillRect(px + 4, py - 10, pw - 8, ph + 20);
        ctx.strokeStyle = p.green;
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 4, py - 10, pw - 8, ph + 20);
        ctx.fillStyle = p.green;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px - 6, py + ph + 22);
        occupiedBoxes.push({ x: px + 4, y: py - 10, w: pw - 8, h: ph + 20 });
        addLabelBox(prop.label, px - 6, py + ph + 22);
      } else if (prop.kind === 'glass_partition') {
        ctx.save();
        ctx.fillStyle = p.cyan;
        ctx.globalAlpha = 0.18;
        ctx.fillRect(px + 12, py, pw - 24, ph);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = p.cyan;
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 12, py, pw - 24, ph);
        ctx.beginPath();
        ctx.moveTo(px + 14, py + 14);
        ctx.lineTo(px + pw - 14, py + 26);
        ctx.moveTo(px + 14, py + ph - 26);
        ctx.lineTo(px + pw - 14, py + ph - 14);
        ctx.stroke();
        ctx.fillStyle = p.cyan;
        ctx.font = `bold 9px ${p.fontMono}`;
        ctx.fillText(prop.label, px + 4, py - 6);
        ctx.restore();
        occupiedBoxes.push({ x: px + 12, y: py, w: pw - 24, h: ph });
        addLabelBox(prop.label, px + 4, py - 6);
      } else if (prop.kind === 'kiosk') {
        const kioskColor =
          view.batch882 === 'quarantined'
            ? p.amber
            : view.batch882 === 'verified_rubber_stamp'
              ? p.red
              : p.cyan;
        const kioskCode =
          view.batch882 === 'quarantined'
            ? 'HOLD 882'
            : view.batch882 === 'verified_rubber_stamp'
              ? 'LOCK 882'
              : 'HT-882';
        ctx.fillStyle = p.panel;
        ctx.fillRect(px, py, pw, ph + 8);
        ctx.strokeStyle = kioskColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, pw, ph + 8);
        ctx.fillStyle = kioskColor;
        ctx.fillRect(px + 8, py + 6, pw - 16, 14);
        ctx.fillStyle = p.void;
        ctx.font = `bold 9px ${p.fontMono}`;
        ctx.fillText(kioskCode, px + 12, py + 16);
        ctx.fillStyle = kioskColor;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px + 4, py - 6);
        occupiedBoxes.push({ x: px, y: py, w: pw, h: ph + 8 });
        addLabelBox(prop.label, px + 4, py - 6);
      } else if (prop.kind === 'telemetry_latch') {
        const overridden = state.choices[1] === 2;
        const ledLit = overridden || reducedMotion || Math.floor(tick / 18) % 2 === 0;
        const ledColor = overridden ? p.green : p.amber;
        ctx.fillStyle = p.slab;
        ctx.fillRect(px, py + 4, pw, ph - 4);
        ctx.strokeStyle = p.violet;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py + 4, pw, ph - 4);
        if (ledLit) {
          ctx.fillStyle = ledColor;
          ctx.fillRect(px + pw - 14, py + 10, 6, 6);
        }
        ctx.fillStyle = ledColor;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px + 6, py + 20);
        occupiedBoxes.push({ x: px, y: py + 4, w: pw, h: ph - 4 });
        addLabelBox(prop.label, px + 6, py + 20);
      } else if (prop.kind === 'rain_window' || prop.kind === 'dawn_glass') {
        const frameColor = prop.kind === 'dawn_glass' ? p.violet : p.cyan;
        ctx.save();
        ctx.fillStyle = p.slab;
        ctx.globalAlpha = 0.65;
        ctx.fillRect(px, py + 6, pw, ph - 6);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py + 6, pw, ph - 6);
        ctx.strokeStyle = p.cyan;
        ctx.lineWidth = 1;
        for (let sx = px + 14; sx < px + pw - 10; sx += 22) {
          ctx.beginPath();
          ctx.moveTo(sx, py + 10);
          ctx.lineTo(sx - 4, py + ph - 4);
          ctx.stroke();
        }
        ctx.fillStyle = p.cyan;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px + 6, py + ph + 12);
        ctx.restore();
        occupiedBoxes.push({ x: px, y: py + 6, w: pw, h: ph - 6 });
        addLabelBox(prop.label, px + 6, py + ph + 12);
      } else if (prop.kind === 'portal_table') {
        ctx.fillStyle = p.panel;
        ctx.fillRect(px, py, pw, ph + 6);
        ctx.strokeStyle = p.violet;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, pw, ph + 6);
        // Laptop screen on left side of table
        ctx.fillStyle = p.amber;
        ctx.fillRect(px + 10, py + 6, 36, 14);
        ctx.fillStyle = p.void;
        ctx.font = `bold 8px ${p.fontMono}`;
        ctx.fillText('11ms', px + 16, py + 16);
        // Printed spreadsheets on right side of table
        ctx.fillStyle = p.white;
        ctx.fillRect(px + 58, py + 6, 48, 14);
        ctx.fillStyle = p.void;
        ctx.fillRect(px + 62, py + 10, 38, 2);
        ctx.fillRect(px + 62, py + 15, 28, 2);
        ctx.fillStyle = p.amber;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px + 18, py - 6);
        occupiedBoxes.push({ x: px, y: py, w: pw, h: ph + 6 });
        addLabelBox(prop.label, px + 18, py - 6);
      } else if (prop.kind === 'memo_board') {
        ctx.fillStyle = p.slab;
        ctx.fillRect(px, py + 4, pw, ph - 4);
        ctx.strokeStyle = p.amber;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py + 4, pw, ph - 4);
        ctx.fillStyle = p.white;
        ctx.fillRect(px + 8, py + 9, 24, 14);
        ctx.fillStyle = p.amber;
        ctx.fillRect(px + 38, py + 9, 22, 14);
        ctx.fillStyle = p.pink;
        ctx.fillRect(px + pw - 12, py + 9, 6, 6);
        ctx.fillStyle = p.amber;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px + 2, py + ph + 14);
        occupiedBoxes.push({ x: px, y: py + 4, w: pw, h: ph - 4 });
        addLabelBox(prop.label, px + 2, py + ph + 14);
      } else if (prop.kind === 'audit_terminal') {
        const termColor =
          view.compliance === 'revoked' ? p.red : view.compliance === 'amber' ? p.amber : p.green;
        ctx.fillStyle = p.panel;
        ctx.fillRect(px, py, pw, ph + 6);
        ctx.strokeStyle = termColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, pw, ph + 6);
        ctx.fillStyle = termColor;
        ctx.fillRect(px + 8, py + 6, pw - 16, 12);
        ctx.fillStyle = p.void;
        ctx.font = `bold 9px ${p.fontMono}`;
        ctx.fillText('SHIFT', px + 14, py + 15);
        ctx.fillStyle = termColor;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px + 8, py - 6);
        occupiedBoxes.push({ x: px, y: py, w: pw, h: ph + 6 });
        addLabelBox(prop.label, px + 8, py - 6);
      } else if (prop.kind === 'street_exit') {
        ctx.fillStyle = p.slab;
        ctx.fillRect(px, py + 4, pw, ph - 8);
        ctx.strokeStyle = p.cyan;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py + 4, pw, ph - 8);
        ctx.fillStyle = p.cyan;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px + 14, py + 19);
        occupiedBoxes.push({ x: px, y: py + 4, w: pw, h: ph - 8 });
        addLabelBox(prop.label, px + 14, py + 19);
      } else if (prop.kind === 'npc') {
        const nx = px + Math.floor((cellW - 16) / 2);
        const ny = py + Math.floor((cellH - 16) / 2);
        ctx.fillStyle = p.pink;
        ctx.fillRect(nx, ny, 16, 16);
        ctx.strokeStyle = p.cyan;
        ctx.lineWidth = 2;
        ctx.strokeRect(nx - 4, ny - 4, 24, 24);
        ctx.fillStyle = p.cyan;
        ctx.font = monoFont;
        ctx.fillText(prop.label, nx - 16, ny - 8);
        occupiedBoxes.push({ x: nx - 4, y: ny - 4, w: 24, h: 24 });
        addLabelBox(prop.label, nx - 16, ny - 8);
      } else if (prop.kind === 'lift_cabin') {
        const liftColor =
          view.compliance === 'revoked' ? p.red : view.compliance === 'amber' ? p.amber : p.green;
        ctx.fillStyle = p.panel;
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = liftColor;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(px, py, pw, ph);
        ctx.fillStyle = liftColor;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px + 14, py + 17);
        ctx.beginPath();
        ctx.moveTo(px + 4, py + 24);
        ctx.lineTo(px + pw - 4, py + 24);
        ctx.moveTo(px + Math.floor(pw / 2), py + 26);
        ctx.lineTo(px + Math.floor(pw / 2), py + ph - 4);
        ctx.stroke();
        occupiedBoxes.push({ x: px, y: py, w: pw, h: ph });
        addLabelBox(prop.label, px + 14, py + 17);
      } else if (prop.kind === 'exit_door') {
        ctx.fillStyle = p.void;
        ctx.fillRect(CANVAS_WIDTH - 38, py, 8, ph);
        ctx.strokeStyle = p.cyan;
        ctx.lineWidth = 2;
        ctx.strokeRect(CANVAS_WIDTH - 42, py, 10, ph);
        const labelW = Math.ceil(prop.label.length * 6.5);
        const labelX = Math.max(38, Math.min(px, CANVAS_WIDTH - 40 - labelW));
        const flipBelow = state.player.x >= 8 && state.player.y <= prop.y - 1;
        const labelY = flipBelow ? py + ph + 14 : py - 6;
        ctx.fillStyle = p.void;
        ctx.fillRect(labelX - 2, labelY - 11, labelW + 4, 14);
        ctx.fillStyle = p.cyan;
        ctx.font = monoFont;
        ctx.fillText(prop.label, labelX, labelY);
        occupiedBoxes.push({ x: CANVAS_WIDTH - 42, y: py, w: 10, h: ph });
        addLabelBox(prop.label, labelX, labelY);
      } else if (prop.kind === 'glass_panel') {
        ctx.strokeStyle = p.cyan;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px, py + 8, pw, 16);
        ctx.fillStyle = p.cyan;
        ctx.font = monoFont;
        ctx.fillText(prop.label, px + 16, py + 38);
        occupiedBoxes.push({ x: px, y: py + 8, w: pw, h: 16 });
        addLabelBox(prop.label, px + 16, py + 38);
      }
    }

    // Player avatar (Phosphor White + Matrix Green ring)
    const ax = state.player.x * cellW + Math.floor((cellW - 16) / 2);
    const ay = state.player.y * cellH + Math.floor((cellH - 16) / 2);
    ctx.fillStyle = p.white;
    ctx.fillRect(ax, ay, 16, 16);
    ctx.strokeStyle = p.green;
    ctx.lineWidth = 2;
    ctx.strokeRect(ax - 4, ay - 4, 24, 24);
    const pos = placePlayerLabel(ax, ay, occupiedBoxes, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = p.void;
    ctx.fillRect(pos.x - 2, pos.y, pos.w + 4, pos.h);
    ctx.fillStyle = p.green;
    ctx.font = monoFont;
    ctx.fillText('YOU (T4)', pos.x, pos.y + 11);

    ctx.restore();
  }

  function renderHotspots(room, activeHotspotId) {
    const buttons = [];
    for (const h of room.hotspots) {
      const btn = makeEl(doc, 'button', {
        className: 'hotspot-btn',
        text: h.label,
        attrs: {
          type: 'button',
          'data-hotspot': h.id,
          ...(activeHotspotId === h.id ? { 'aria-current': 'true' } : {}),
        },
      });
      btn.addEventListener('click', () => handlers.onHotspot?.(h.id));
      buttons.push(btn);
    }
    hotspotBar.replaceChildren(...buttons);
  }

  function renderStatus(room, state, view) {
    const spaceSpan = makeEl(doc, 'span', {
      className: 'stat-green',
      text: room.shortLabel,
    });

    const complianceClass =
      view.compliance === 'revoked'
        ? 'stat-red'
        : view.compliance === 'amber'
          ? 'stat-amber'
          : 'stat-green';
    const complianceText =
      view.compliance === 'revoked'
        ? `[! PASS REVOKED // FLAGS: ${view.auditFlags.length}]`
        : view.compliance === 'amber'
          ? `[! VARIANCE: AMBER // FLAGS: ${view.auditFlags.length}]`
          : '[COMPLIANCE: GREEN]';
    const compSpan = makeEl(doc, 'span', {
      className: complianceClass,
      text: complianceText,
    });

    const burdenSpan = makeEl(doc, 'span', {
      className: 'stat-pink',
      text: `BURDENS: ${view.burdenCount} CARRIED`,
    });

    const clueSpan = makeEl(doc, 'span', {
      className: 'stat-cyan',
      text: `CLUES: ${countBits(state.clues)}/5`,
    });

    statusStrip.replaceChildren(spaceSpan, compSpan, burdenSpan, clueSpan);
  }

  function appendProseParagraphs(container, entries) {
    for (const entry of entries) {
      const p = makeEl(doc, 'p', { className: 'hud-prose' });
      if (entry && typeof entry === 'object' && entry.speaker) {
        const sp = makeEl(doc, 'span', { className: 'hud-speaker', text: `${entry.speaker}:` });
        p.append(sp, `"${entry.text}"`);
      } else {
        p.textContent = typeof entry === 'object' && entry !== null ? String(entry.text || '') : String(entry);
      }
      container.append(p);
    }
  }

  function appendLedger(container, text) {
    if (!text) return;
    const block = makeEl(doc, 'div', { className: 'hud-ledger' });
    const heading = makeEl(doc, 'strong', { text: 'THE LEDGER // AGGREGATE MODEL' });
    block.append(heading, text);
    container.append(block);
  }

  function renderHud({ room, state, view, activeHotspot, notice }) {
    const nodes = [];
    nodes.push(makeEl(doc, 'h2', { className: 'room-heading', text: room.heading }));

    // Space 5: Ending Matrix Readout
    if (room.id === 'lift') {
      const ending = resolveEnding(state, view);
      if (activeHotspot?.prose?.length) {
        for (const entry of activeHotspot.prose) {
          const text = typeof entry === 'string' ? entry : String(entry?.text || '');
          if (text) nodes.push(makeEl(doc, 'p', { className: 'hud-notice', text }));
        }
      }
      appendProseParagraphs({ append: (n) => nodes.push(n) }, room.intro);

      const readout = makeEl(doc, 'div', {
        className:
          view.compliance === 'revoked'
            ? 'hud-ending-readout hud-ending-readout--revoked'
            : view.compliance === 'amber'
              ? 'hud-ending-readout hud-ending-readout--amber'
              : 'hud-ending-readout',
      });
      const readoutTitle = makeEl(doc, 'strong', { text: `ENDING // ${ending.title.toUpperCase()}` });
      const readoutCode = makeEl(doc, 'span', { className: 'hud-readout-code', text: ending.readout });
      readout.append(readoutTitle, readoutCode);
      nodes.push(readout);

      appendProseParagraphs({ append: (n) => nodes.push(n) }, ending.paragraphs);

      const bridge = makeEl(doc, 'div', { className: 'hud-ledger' });
      bridge.append(makeEl(doc, 'strong', { text: 'UPSTREAM WORK-SYSTEM GOVERNANCE' }), BRIDGE_TEXT);
      nodes.push(bridge);

      if (view.hasMirror) {
        const mirror = makeEl(doc, 'div', { className: 'hud-mirror' });
        mirror.append(makeEl(doc, 'strong', { text: "THE ARCHITECT'S MIRROR" }), MIRROR_TEXT);
        nodes.push(mirror);
      }

      const closing = makeEl(doc, 'div', { className: 'closing-actions' });
      const closingLiftBtn = makeEl(doc, 'button', {
        className: 'veil-btn veil-btn--lift',
        text: 'Lift the Veil -> Enter simonives.com',
        attrs: { type: 'button', 'data-action': 'lift-veil' },
      });
      closingLiftBtn.addEventListener('click', () => handlers.onLiftVeil?.());
      const approachLink = makeEl(doc, 'a', {
        className: 'veil-btn',
        text: 'Read the Approach -> doctrine.html',
        attrs: { href: '/doctrine.html' },
      });
      const replayBtn = makeEl(doc, 'button', {
        className: 'veil-btn',
        text: 'Replay Shift',
        attrs: { type: 'button', 'data-action': 'replay-shift' },
      });
      replayBtn.addEventListener('click', () => handlers.onReplayShift?.());
      closing.append(closingLiftBtn, approachLink, replayBtn);
      nodes.push(closing);
      hudCol.replaceChildren(...nodes);
      return;
    }

    // Spaces 1-4 narrative rendering
    const selectedOption =
      room.choiceIndex !== null && room.choiceIndex !== undefined
        ? state.choices[room.choiceIndex]
        : 0;

    if (notice) {
      nodes.push(makeEl(doc, 'p', { className: 'hud-notice', text: notice }));
    }

    if (activeHotspot && activeHotspot.prose) {
      appendProseParagraphs({ append: (n) => nodes.push(n) }, activeHotspot.prose);
      appendLedger({ append: (n) => nodes.push(n) }, activeHotspot.ledger);
    } else {
      appendProseParagraphs({ append: (n) => nodes.push(n) }, room.intro);
      appendLedger({ append: (n) => nodes.push(n) }, room.ledgerIntro);
    }

    // Show chosen outcome if a choice has already been made in this room
    if (room.choicePrompt && selectedOption > 0) {
      const picked = resolveChoiceOption(
        room.choicePrompt.options.find((o) => o.option === selectedOption),
        state,
        view,
      );
      if (picked) {
        const chosenHeader = makeEl(doc, 'p', {
          className: picked.kind === 'burdened' ? 'hud-chosen hud-chosen--burden' : 'hud-chosen',
          text: `RECORDED: ${picked.tag}`,
        });
        nodes.push(chosenHeader);
        appendProseParagraphs({ append: (n) => nodes.push(n) }, picked.outcomeProse);
        appendLedger({ append: (n) => nodes.push(n) }, picked.outcomeLedger);
      }
    } else if (room.choicePrompt && activeHotspot?.opensChoice) {
      const choiceList = makeEl(doc, 'div', {
        className: 'choice-list',
        attrs: { role: 'group', 'aria-label': room.choicePrompt.heading },
      });
      for (const opt of room.choicePrompt.options) {
        const btn = makeEl(doc, 'button', {
          className: opt.kind === 'burdened' ? 'choice-btn choice-btn--burden' : 'choice-btn',
          attrs: { type: 'button', 'data-choice': String(opt.option) },
        });
        const labelSpan = makeEl(doc, 'span', { className: 'choice-label', text: opt.tag });
        btn.append(labelSpan, opt.summary);
        btn.addEventListener('click', () => handlers.onChoice?.(opt.option));
        choiceList.append(btn);
      }
      nodes.push(choiceList);
    }

    hudCol.replaceChildren(...nodes);
  }

  function update({ room, state, view, activeHotspot, notice, saveCode, soundOn, drawerOpen, saveMessage, tick, reducedMotion }) {
    canvas.setAttribute('aria-label', room.canvasAriaLabel);
    soundBtn.textContent = soundOn ? 'Sound: On' : 'Sound: Off';
    soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    saveBtn.textContent = `Save: ${saveCode}`;
    saveBtn.setAttribute('aria-expanded', drawerOpen ? 'true' : 'false');
    codeReadout.textContent = `Current save code: ${saveCode}`;

    if (drawerOpen) {
      drawer.hidden = false;
      drawer.removeAttribute('hidden');
    } else {
      drawer.hidden = true;
      drawer.setAttribute('hidden', '');
    }

    if (saveMessage !== undefined) {
      saveStatus.textContent = saveMessage;
    }

    renderHotspots(room, activeHotspot?.id || null);
    renderStatus(room, state, view);
    renderHud({ room, state, view, activeHotspot, notice });
    renderCanvas({ room, state, view, tick, reducedMotion });
  }

  let announceTimer = 0;

  function announce(message) {
    if (announceTimer) {
      clearTimeout(announceTimer);
      announceTimer = 0;
    }
    liveRegion.textContent = '';
    announceTimer = setTimeout(() => {
      announceTimer = 0;
      liveRegion.textContent = message;
    }, 30);
  }

  function focusHud() {
    if (typeof hudCol.focus === 'function') hudCol.focus();
  }

  function focusHotspot(hotspotId) {
    const match = hotspotBar.querySelector(`button[data-hotspot="${hotspotId}"]`);
    if (match && typeof match.focus === 'function') {
      match.focus();
      return true;
    }
    focusHud();
    return false;
  }

  function focusFirstChoice() {
    const choiceBtn = hudCol.querySelector('.choice-btn');
    if (choiceBtn && typeof choiceBtn.focus === 'function') {
      choiceBtn.focus();
      return true;
    }
    focusHud();
    return false;
  }

  function destroy() {
    if (announceTimer) {
      clearTimeout(announceTimer);
      announceTimer = 0;
    }
    stageEl.replaceChildren();
  }

  return {
    root,
    canvas,
    hudCol,
    drawer,
    saveBtn,
    saveInput,
    saveForm,
    soundBtn,
    liftBtn,
    refreshPalette,
    renderCanvas,
    update,
    announce,
    focusHud,
    focusHotspot,
    focusFirstChoice,
    destroy,
  };
}
