import { stateFromLocation, nextState } from './home-machine.js';

const SITE_SELECTORS = ['.site-header', 'main', '.engage-section', 'footer', '.skip-link'];

export function isHomepagePath(pathname) {
  return pathname === '/' || pathname === '/index.html' || pathname === '';
}

export function isPlainLeftClick(event) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export function initHomeGame(deps = {}) {
  const win = deps.win || window;
  const doc = deps.doc || document;
  const loc = deps.loc || win.location;
  const hist = deps.hist || win.history;
  const loadGame = deps.loadGame || (() => import('./game/game.js'));

  if (!isHomepagePath(loc.pathname)) return null;

  let currentState = stateFromLocation(loc.pathname, loc.hash);
  let wrapper = null;
  let stageEl = null;
  let skipLink = null;
  let liveRegion = null;
  let game = null;
  let gamePromise = null;
  let pausedByLayer = false;
  let readyMarked = false;
  let announceTimer = 0;
  let applyToken = 0;

  function markReady() {
    if (!readyMarked) {
      readyMarked = true;
      doc.documentElement.setAttribute('data-home-ready', '');
    }
  }

  function setSiteInert(isInert) {
    for (const selector of SITE_SELECTORS) {
      const el = doc.querySelector(selector);
      if (!el) continue;
      el.inert = isInert;
      if (isInert) {
        el.setAttribute('inert', '');
        el.setAttribute('aria-hidden', 'true');
      } else {
        el.removeAttribute('inert');
        el.removeAttribute('aria-hidden');
      }
    }
  }

  function announce(msg) {
    if (!liveRegion) return;
    clearTimeout(announceTimer);
    liveRegion.textContent = '';
    announceTimer = setTimeout(() => {
      announceTimer = 0;
      if (liveRegion) liveRegion.textContent = msg;
    }, 30);
  }

  function buildWrapper() {
    const root = doc.createElement('div');
    root.id = 'home-game';
    root.hidden = true;
    root.setAttribute('hidden', '');

    const skip = doc.createElement('a');
    skip.className = 'home-skip';
    skip.setAttribute('href', '#main-content');
    skip.textContent = 'Lift the Veil and go to simonives.com';
    skip.addEventListener('click', (e) => {
      e.preventDefault();
      transition('open-site');
    });

    const stage = doc.createElement('div');
    stage.className = 'home-stage';

    const live = doc.createElement('div');
    live.className = 'veil-sr-only';
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');

    root.append(skip, stage, live);
    return { wrapper: root, skipLink: skip, stage, liveRegion: live };
  }

  function ensureGame() {
    if (game) return Promise.resolve(true);
    if (gamePromise) return gamePromise;

    gamePromise = Promise.resolve()
      .then(() => loadGame())
      .then((mod) => {
        if (!mod || typeof mod.mountVeilGame !== 'function') {
          throw new Error('mountVeilGame unavailable');
        }
        const built = buildWrapper();
        wrapper = built.wrapper;
        stageEl = built.stage;
        skipLink = built.skipLink;
        liveRegion = built.liveRegion;
        doc.body.append(wrapper);
        game = mod.mountVeilGame(built.stage, {
          onLiftVeil: () => transition('open-site'),
        });
        markReady();
        return true;
      })
      .catch(() => {
        if (wrapper && typeof wrapper.remove === 'function') wrapper.remove();
        wrapper = null;
        stageEl = null;
        skipLink = null;
        liveRegion = null;
        game = null;
        gamePromise = null;
        return false;
      });

    return gamePromise;
  }

  function applySite({ focus = false } = {}) {
    doc.documentElement.dataset.home = 'site';
    setSiteInert(false);

    let heading = null;
    if (focus) {
      heading = doc.querySelector('h1.hero-headline');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }

    if (wrapper) {
      if (game && !wrapper.hidden) {
        const wasPaused = typeof game.isPaused === 'function' ? game.isPaused() : false;
        pausedByLayer = !wasPaused;
        game.pause();
      }
      wrapper.hidden = true;
      wrapper.setAttribute('hidden', '');
      wrapper.inert = true;
      wrapper.setAttribute('inert', '');
    }

    if (doc.body && doc.body.classList) {
      doc.body.classList.remove('no-scroll');
    }

    const menuToggle = doc.querySelector('.menu-toggle');
    if (menuToggle && menuToggle.getAttribute('aria-expanded') === 'true') {
      menuToggle.setAttribute('aria-expanded', 'false');
      const navContainer = doc.querySelector('.nav-container');
      if (navContainer && navContainer.classList) {
        navContainer.classList.remove('is-active');
      }
    }

    if (typeof win.scrollTo === 'function') {
      win.scrollTo(0, 0);
    }
    if (typeof win.dispatchEvent === 'function' && typeof Event === 'function') {
      win.dispatchEvent(new Event('scroll'));
    }

    if (heading && typeof win.requestAnimationFrame === 'function') {
      win.requestAnimationFrame(() => {
        if (currentState === 'site' && doc.activeElement !== heading) {
          heading.focus({ preventScroll: true });
        }
      });
    }

    markReady();
  }

  function applyGame({ focus = false } = {}) {
    doc.documentElement.dataset.home = 'game';
    wrapper.hidden = false;
    wrapper.removeAttribute('hidden');
    wrapper.inert = false;
    wrapper.removeAttribute('inert');
    setSiteInert(true);

    if (game && pausedByLayer) {
      pausedByLayer = false;
      game.resume();
    }

    if (focus) {
      const target =
        (stageEl && stageEl.querySelector('.veil-btn--lift')) || skipLink;
      if (target && typeof target.focus === 'function') target.focus();
      announce('Entered After the Veil.');
    }

    markReady();
  }

  async function apply(targetState, opts = {}) {
    const token = ++applyToken;
    try {
      if (targetState === 'game') {
        const loaded = await ensureGame();
        if (token !== applyToken) return;
        const lateStart = opts.initial && doc.documentElement.hasAttribute('data-home-timeout');
        if (!loaded || lateStart) {
          currentState = 'site';
          applySite({ focus: false });
          return;
        }
        applyGame(opts);
      } else {
        applySite(opts);
      }
    } catch (_) {
      currentState = 'site';
      try {
        applySite({ focus: false });
      } catch (__) {
        if (doc.documentElement) {
          doc.documentElement.setAttribute('data-home', 'site');
          doc.documentElement.setAttribute('data-home-ready', '');
        }
      }
    }
  }

  function transition(event) {
    try {
      const fromGame = Boolean(hist.state && hist.state.fromGame);
      const next = nextState(currentState, event, { fromGame });

      if (next.historyOp === 'back') {
        hist.back();
        return;
      }

      if (next.historyOp === 'push-site') {
        hist.pushState({ fromGame: true }, '', loc.pathname + loc.search + '#site');
      } else if (next.historyOp === 'push-game') {
        hist.pushState({ fromGame: false }, '', loc.pathname + loc.search);
      }

      const isPopstate = event === 'popstate-game' || event === 'popstate-site';
      if (next.state !== currentState || isPopstate) {
        currentState = next.state;
        apply(currentState, { focus: true });
      }
    } catch (_) {
      currentState = 'site';
      try {
        applySite({ focus: false });
      } catch (__) {
        // Never throw to the page.
      }
    }
  }

  function onPlayClick(e) {
    if (!isPlainLeftClick(e)) return;
    e.preventDefault();
    transition('play');
  }

  function injectVeilLinks() {
    const nav = doc.querySelector('.site-header nav.container');
    if (nav && !nav.querySelector('.veil-link')) {
      const link = doc.createElement('a');
      link.className = 'veil-link';
      link.setAttribute('href', '/');
      link.textContent = 'Enter After the Veil';
      link.addEventListener('click', onPlayClick);
      nav.append(link);
    }

    const main = doc.querySelector('main');
    if (main && !main.querySelector('.veil-closing')) {
      const p = doc.createElement('p');
      p.className = 'veil-closing';
      const link = doc.createElement('a');
      link.setAttribute('href', '/');
      link.textContent = 'Enter After the Veil';
      link.addEventListener('click', onPlayClick);
      p.append(link);
      main.append(p);
    }
  }

  function onPopState() {
    try {
      const target = stateFromLocation(loc.pathname, loc.hash);
      transition(target === 'game' ? 'popstate-game' : 'popstate-site');
    } catch (_) {
      // Never throw to the page.
    }
  }

  function onKeyDown(e) {
    try {
      if (e.defaultPrevented || e.key !== 'Escape') return;
      if (currentState !== 'game') return;
      if (game && typeof game.handleEscape === 'function') {
        e.preventDefault();
        game.handleEscape();
      } else {
        e.preventDefault();
        transition('escape');
      }
    } catch (_) {
      // Never throw to the page.
    }
  }

  injectVeilLinks();
  win.addEventListener('popstate', onPopState);
  doc.addEventListener('keydown', onKeyDown);

  const ready = apply(currentState, { focus: false, initial: true });

  return {
    ready,
    getState: () => currentState,
    transition,
  };
}

function boot() {
  try {
    initHomeGame();
  } catch (_) {
    try {
      document.documentElement.dataset.home = 'site';
      document.documentElement.setAttribute('data-home-ready', '');
    } catch (__) {
      // Leave the page usable even if documentElement is inaccessible.
    }
  }
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}
