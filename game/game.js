// After the Veil: Shell mount/unmount controller wiring engine, storage, audio, content, and renderer.

import {
  createInitialState,
  chooseSpaceOption,
  unlockClue,
  markEndingSeen,
  moveToRoom,
  stepPlayer,
  deriveView,
} from './engine.js';
import { encodeSaveCode, decodeSaveCode, createStorage } from './storage.js';
import { createVeilAudio, DEFAULT_MUSIC_URLS, DEFAULT_OVERLAY_URLS } from './audio.js';
import { ROOMS, resolveHotspot, resolveChoiceOption } from './content.js';
import { createVeilRenderer, CANVAS_WIDTH, CANVAS_HEIGHT } from './render.js';

function isEditableFocus(doc) {
  const active = doc?.activeElement;
  if (!active || !active.tagName) return false;
  return active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT';
}

function isHiddenOrInert(el) {
  if (!el) return false;
  if (typeof el.closest === 'function' && el.closest('[hidden], [inert]')) {
    return true;
  }
  let cur = el;
  while (cur) {
    if (cur.hidden || cur.inert || cur.hasAttribute?.('hidden') || cur.hasAttribute?.('inert')) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function resolveReducedMotion(win, override) {
  if (typeof override === 'boolean') return override;
  try {
    return Boolean(win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  } catch {
    return false;
  }
}

export function mountVeilGame(stageEl, options = {}) {
  const doc = options.doc || globalThis.document;
  const win = options.win || globalThis.window;
  const storage = options.storage || createStorage();
  const audio =
    options.audio ||
    createVeilAudio({
      musicUrls: DEFAULT_MUSIC_URLS,
      overlayUrls: DEFAULT_OVERLAY_URLS,
    });
  const onLiftVeil = typeof options.onLiftVeil === 'function' ? options.onLiftVeil : () => {};
  const reducedMotion = resolveReducedMotion(win, options.reducedMotion);

  const loaded = storage.load();
  let state = loaded
    ? {
        ...loaded,
        player: { ...(ROOMS[loaded.room]?.spawn || ROOMS[0].spawn) },
      }
    : createInitialState(ROOMS[0].spawn);

  let activeHotspotId = null;
  let notice = null;
  let drawerOpen = false;
  let saveMessage = '';
  let paused = false;
  let destroyed = false;
  let tick = 0;
  let rafId = 0;
  let suspendTimer = 0;
  let liftingAudio = false;

  function clearSuspendTimer() {
    if (suspendTimer) {
      clearTimeout(suspendTimer);
      suspendTimer = 0;
    }
  }

  function currentRoom() {
    return ROOMS[state.room] || ROOMS[0];
  }

  function activeHotspotObj() {
    if (!activeHotspotId) return null;
    return currentRoom().hotspots.find((h) => h.id === activeHotspotId) || null;
  }

  function persist() {
    storage.save(state);
  }

  function syncUi() {
    if (destroyed) return;
    const room = currentRoom();
    const view = deriveView(state);
    renderer.update({
      room,
      state,
      view,
      activeHotspot: resolveHotspot(activeHotspotObj(), state, view),
      notice,
      saveCode: encodeSaveCode(state),
      soundOn: audio.isOn(),
      drawerOpen,
      saveMessage,
      tick,
      reducedMotion,
    });
  }

  function enterRoom(targetIndex) {
    const targetRoom = ROOMS[targetIndex] || ROOMS[0];
    state = moveToRoom(state, targetIndex, targetRoom);
    activeHotspotId = null;
    notice = null;
    if (targetRoom.id === 'lift') {
      const view = deriveView(state);
      state = markEndingSeen(state, view.endingKey, view.hasMirror);
    }
    persist();
    syncUi();
    renderer.focusHud();
    renderer.announce(`Entered ${targetRoom.name}.`);
  }

  function activateHotspot(hotspotId) {
    const room = currentRoom();
    const hotspot = room.hotspots.find((h) => h.id === hotspotId);
    if (!hotspot) return;

    if (hotspot.approach) {
      state = { ...state, player: { x: hotspot.approach.x, y: hotspot.approach.y } };
    }

    if (hotspot.kind === 'exit') {
      const needsChoice =
        hotspot.requiresChoice &&
        room.choiceIndex !== null &&
        room.choiceIndex !== undefined &&
        state.choices[room.choiceIndex] === 0;
      if (needsChoice) {
        notice = hotspot.blockedProse?.[0] || 'Complete your shift decision before exiting.';
        activeHotspotId = hotspot.id;
        audio.playVariance();
        persist();
        syncUi();
        renderer.focusHotspot(hotspot.id);
        renderer.announce(notice);
        return;
      }
      audio.playTurnstile();
      enterRoom(hotspot.targetRoom);
      return;
    }

    activeHotspotId = hotspot.id;
    notice = null;
    const resolved = resolveHotspot(hotspot, state, deriveView(state));
    let clueNote = '';
    if (resolved.clue) {
      const prevClues = state.clues;
      state = unlockClue(state, resolved.clue);
      if (state.clues !== prevClues) {
        clueNote = ' Evidence logged.';
      }
    }
    audio.playBlip();
    persist();
    syncUi();
    const openedChoices =
      Boolean(hotspot.opensChoice && room.choicePrompt) &&
      room.choiceIndex !== null &&
      room.choiceIndex !== undefined &&
      state.choices[room.choiceIndex] === 0;
    if (openedChoices) {
      renderer.focusFirstChoice();
    } else {
      renderer.focusHotspot(hotspot.id);
    }
    renderer.announce(`Inspected ${hotspot.label}.${clueNote}`);
  }

  function selectChoice(option) {
    const room = currentRoom();
    if (room.choiceIndex === null || room.choiceIndex === undefined) return;
    const prev = state.choices[room.choiceIndex];
    if (prev !== 0) return;

    state = chooseSpaceOption(state, room.choiceIndex, option);
    notice = null;
    if (option === 2) {
      audio.playBurden();
      audio.playVariance();
    } else {
      audio.playCompliant();
    }
    persist();
    syncUi();
    renderer.focusHud();
    const picked = resolveChoiceOption(
      room.choicePrompt?.options?.find((o) => o.option === option),
      state,
      deriveView(state),
    );
    renderer.announce(
      picked ? `Choice recorded: ${picked.recordedTag || picked.tag}.` : 'Shift choice recorded.',
    );
  }

  function toggleSound() {
    if (audio.isOn()) {
      clearSuspendTimer();
      audio.disable();
      syncUi();
      renderer.announce('Sound off.');
      return;
    }
    Promise.resolve(audio.enable()).then((enabled) => {
      if (destroyed) return;
      if (paused && enabled) {
        audio.suspend();
      }
      syncUi();
      renderer.announce(enabled ? 'Sound on.' : 'Sound unavailable.');
    });
  }

  function openDrawer() {
    drawerOpen = true;
    saveMessage = '';
    syncUi();
    renderer.saveInput.value = '';
    renderer.saveInput.focus();
    renderer.announce('Save code drawer opened.');
  }

  function closeDrawer({ restoreFocus = true } = {}) {
    if (!drawerOpen) return false;
    drawerOpen = false;
    saveMessage = '';
    syncUi();
    if (restoreFocus) renderer.saveBtn.focus();
    renderer.announce('Save code drawer closed.');
    return true;
  }

  function toggleDrawer() {
    if (drawerOpen) closeDrawer({ restoreFocus: true });
    else openDrawer();
  }

  function copySaveCode() {
    const code = encodeSaveCode(state);
    const clip = globalThis.navigator?.clipboard;
    if (clip && typeof clip.writeText === 'function') {
      Promise.resolve(clip.writeText(code))
        .then(() => {
          if (destroyed) return;
          saveMessage = `Copied ${code} to clipboard.`;
          syncUi();
          renderer.announce(saveMessage);
        })
        .catch(() => {
          if (destroyed) return;
          saveMessage = `Save code ready: ${code}`;
          syncUi();
        });
    } else {
      saveMessage = `Save code ready: ${code}`;
      syncUi();
    }
  }

  function loadSaveCode(raw) {
    const result = decodeSaveCode(raw);
    if (!result.ok) {
      saveMessage = result.error;
      syncUi();
      renderer.announce(result.error);
      return;
    }
    const targetRoom = ROOMS[result.state.room] || ROOMS[0];
    state = {
      ...result.state,
      player: { ...targetRoom.spawn },
    };
    activeHotspotId = null;
    notice = null;
    drawerOpen = false;
    saveMessage = '';
    persist();
    audio.playTurnstile();
    syncUi();
    renderer.focusHud();
    renderer.announce(`Restored shift at ${targetRoom.name}.`);
  }

  function clearLocalSave() {
    storage.clear();
    state = createInitialState(ROOMS[0].spawn);
    activeHotspotId = null;
    notice = null;
    saveMessage = 'Local save cleared.';
    syncUi();
    renderer.announce('Local save cleared.');
  }

  function replayShift() {
    const keepEndings = state.endingsSeen;
    state = { ...createInitialState(ROOMS[0].spawn), endingsSeen: keepEndings };
    activeHotspotId = null;
    notice = null;
    audio.playTurnstile();
    persist();
    syncUi();
    renderer.focusHud();
    renderer.announce('New shift started at The Turnstile.');
  }

  function liftVeil() {
    const soundActive = audio.isOn();
    if (soundActive) {
      liftingAudio = true;
      audio.playLift();
    }
    try {
      onLiftVeil();
    } finally {
      liftingAudio = false;
    }
  }

  function movePlayer(dx, dy) {
    const room = currentRoom();
    const next = stepPlayer(state, dx, dy, room);
    if (next === state) return;
    state = next;
    persist();
    renderer.renderCanvas({
      room,
      state,
      view: deriveView(state),
      tick,
      reducedMotion,
    });
  }

  function findNearbyHotspot(tx, ty, maxDist = 2) {
    const room = currentRoom();
    let best = null;
    let bestDist = Infinity;
    for (const h of room.hotspots) {
      const points = [{ x: h.x, y: h.y }, ...(h.altCoords || [])];
      for (const pt of points) {
        const d = Math.abs(pt.x - tx) + Math.abs(pt.y - ty);
        if (d <= maxDist && d < bestDist) {
          best = h;
          bestDist = d;
        }
      }
    }
    return best;
  }

  const renderer = createVeilRenderer(stageEl, {
    doc,
    win,
    handlers: {
      onToggleSound: toggleSound,
      onToggleSave: toggleDrawer,
      onCloseDrawer: () => closeDrawer({ restoreFocus: true }),
      onCopySave: copySaveCode,
      onLoadSave: loadSaveCode,
      onClearSave: clearLocalSave,
      onLiftVeil: liftVeil,
      onHotspot: activateHotspot,
      onChoice: selectChoice,
      onReplayShift: replayShift,
    },
  });

  function onCanvasClick(e) {
    const rect = renderer.canvas.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const room = currentRoom();
    const cellW = CANVAS_WIDTH / (room.width || 12);
    const cellH = CANVAS_HEIGHT / (room.height || 10);
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
    const tx = Math.floor(cx / cellW);
    const ty = Math.floor(cy / cellH);

    const nearby = findNearbyHotspot(tx, ty, 1);
    if (nearby) {
      activateHotspot(nearby.id);
      return;
    }

    const dx = Math.sign(tx - state.player.x);
    const dy = Math.sign(ty - state.player.y);
    if (dx !== 0) movePlayer(dx, 0);
    else if (dy !== 0) movePlayer(0, dy);
  }

  function onRootKeyDown(e) {
    if (paused || destroyed || drawerOpen || isEditableFocus(doc)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isHiddenOrInert(renderer.root)) return;
    if (renderer.hudCol && typeof renderer.hudCol.contains === 'function' && renderer.hudCol.contains(doc.activeElement)) {
      return;
    }
    const key = e.key;
    if (key === 'ArrowUp' || key === 'w' || key === 'W') {
      e.preventDefault();
      movePlayer(0, -1);
    } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
      e.preventDefault();
      movePlayer(0, 1);
    } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      e.preventDefault();
      movePlayer(-1, 0);
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      e.preventDefault();
      movePlayer(1, 0);
    } else if ((key === 'Enter' || key === ' ') && doc.activeElement === renderer.canvas) {
      e.preventDefault();
      const nearby = findNearbyHotspot(state.player.x, state.player.y, 2);
      if (nearby) activateHotspot(nearby.id);
    }
  }

  renderer.canvas.addEventListener('click', onCanvasClick);
  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('keydown', onRootKeyDown);
  }

  function frame() {
    if (paused || destroyed || reducedMotion) {
      rafId = 0;
      return;
    }
    tick += 1;
    renderer.renderCanvas({
      room: currentRoom(),
      state,
      view: deriveView(state),
      tick,
      reducedMotion,
    });
    if (typeof win?.requestAnimationFrame === 'function') {
      rafId = win.requestAnimationFrame(frame);
    }
  }

  function startLoop() {
    if (paused || destroyed || reducedMotion || rafId) return;
    if (typeof win?.requestAnimationFrame === 'function') {
      rafId = win.requestAnimationFrame(frame);
    }
  }

  function stopLoop() {
    if (rafId && typeof win?.cancelAnimationFrame === 'function') {
      win.cancelAnimationFrame(rafId);
    }
    rafId = 0;
  }

  syncUi();
  startLoop();

  return {
    pause() {
      if (paused || destroyed) return;
      paused = true;
      stopLoop();
      clearSuspendTimer();
      if (liftingAudio && audio.isOn()) {
        suspendTimer = setTimeout(() => {
          suspendTimer = 0;
          if (paused && !destroyed) audio.suspend();
        }, 650);
      } else {
        audio.suspend();
      }
    },
    resume() {
      if (!paused || destroyed) return;
      paused = false;
      clearSuspendTimer();
      renderer.refreshPalette();
      audio.resume();
      syncUi();
      startLoop();
    },
    isPaused() {
      return paused;
    },
    handleEscape() {
      if (destroyed) return false;
      if (drawerOpen) {
        closeDrawer({ restoreFocus: true });
        return true;
      }
      liftVeil();
      return true;
    },
    getState() {
      return state;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      paused = true;
      stopLoop();
      clearSuspendTimer();
      renderer.canvas.removeEventListener('click', onCanvasClick);
      if (doc && typeof doc.removeEventListener === 'function') {
        doc.removeEventListener('keydown', onRootKeyDown);
      }
      audio.disable();
      renderer.destroy();
    },
  };
}
