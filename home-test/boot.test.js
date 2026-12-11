import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { stateFromLocation } from '../home-machine.js';

const BOOT_URL = new URL('../home-boot.js', import.meta.url);
const HOME_GAME_CSS_URL = new URL('../home-game.css', import.meta.url);

const LOCATION_TABLE = [
  { label: 'root path "/" with empty hash', pathname: '/', hash: '', expected: 'game' },
  { label: 'empty pathname "" with empty hash', pathname: '', hash: '', expected: 'game' },
  { label: '/index.html with empty hash', pathname: '/index.html', hash: '', expected: 'game' },
  { label: 'root path "/" with #site hash', pathname: '/', hash: '#site', expected: 'site' },
  { label: '/index.html with #site hash', pathname: '/index.html', hash: '#site', expected: 'site' },
  { label: 'empty pathname "" with #site hash', pathname: '', hash: '#site', expected: 'site' },
  { label: 'root path "/" with non-site hash', pathname: '/', hash: '#about', expected: 'site' },
  { label: '/now.html with empty hash', pathname: '/now.html', hash: '', expected: 'site' },
  { label: '/doctrine.html with empty hash', pathname: '/doctrine.html', hash: '', expected: 'site' },
  { label: '/404.html with empty hash', pathname: '/404.html', hash: '', expected: 'site' },
  { label: '/now.html with #site hash', pathname: '/now.html', hash: '#site', expected: 'site' },
];

function runBoot(location) {
  const source = fs.readFileSync(BOOT_URL, 'utf8');
  const calls = [];
  const attrs = new Map();
  const timers = [];
  const context = {
    location,
    setTimeout(fn, ms) {
      timers.push({ fn, ms });
      return timers.length;
    },
    document: {
      documentElement: {
        setAttribute(name, value) {
          calls.push([name, value]);
          attrs.set(name, value);
        },
        hasAttribute(name) {
          return attrs.has(name);
        },
        removeAttribute(name) {
          attrs.delete(name);
        },
      },
    },
  };
  vm.runInNewContext(source, context, { filename: 'home-boot.js' });
  return { calls, attrs, timers };
}

describe('home-boot.js', () => {
  describe('sets data-home and maintains parity with stateFromLocation', () => {
    for (const { label, pathname, hash, expected } of LOCATION_TABLE) {
      it(`${label} -> ${expected}`, () => {
        const { calls, attrs } = runBoot({ pathname, hash });
        assert.deepEqual(calls, [['data-home', expected]]);
        assert.equal(attrs.get('data-home'), expected);
        assert.equal(attrs.get('data-home'), stateFromLocation(pathname, hash));
      });
    }
  });

  it('does not throw and leaves no attribute set when location getter throws', () => {
    const source = fs.readFileSync(BOOT_URL, 'utf8');
    const calls = [];
    const context = {
      document: {
        documentElement: {
          setAttribute(name, value) {
            calls.push([name, value]);
          },
        },
      },
    };
    Object.defineProperty(context, 'location', {
      get() {
        throw new Error('location unavailable');
      },
    });

    assert.doesNotThrow(() => {
      vm.runInNewContext(source, context, { filename: 'home-boot.js' });
    });
    assert.deepEqual(calls, []);
  });

  it('does not throw and leaves no attribute set when location.pathname getter throws', () => {
    const throwingLocation = {};
    Object.defineProperty(throwingLocation, 'pathname', {
      get() {
        throw new Error('pathname blocked');
      },
    });

    let result;
    assert.doesNotThrow(() => {
      result = runBoot(throwingLocation);
    });
    assert.deepEqual(result.calls, []);
  });

  it('is a classic script with no statement-level import or export keywords', () => {
    const source = fs.readFileSync(BOOT_URL, 'utf8');
    assert.doesNotMatch(source, /^\s*(import|export)\b/m);
    assert.doesNotThrow(() => {
      new vm.Script(source, { filename: 'home-boot.js' });
    });
  });

  describe('4000ms failsafe', () => {
    it('removes data-home and sets data-home-timeout after 4000ms when data-home-ready is absent', () => {
      const { attrs, timers } = runBoot({ pathname: '/', hash: '' });
      assert.equal(attrs.get('data-home'), 'game');
      assert.equal(timers.length, 1);
      assert.equal(timers[0].ms, 4000);

      timers[0].fn();
      assert.equal(attrs.has('data-home'), false);
      assert.equal(attrs.has('data-home-timeout'), true);
    });

    it('keeps data-home after 4000ms when data-home-ready is present', () => {
      const { attrs, timers } = runBoot({ pathname: '/', hash: '' });
      assert.equal(attrs.get('data-home'), 'game');
      assert.equal(timers.length, 1);
      assert.equal(timers[0].ms, 4000);

      attrs.set('data-home-ready', '');
      timers[0].fn();
      assert.equal(attrs.get('data-home'), 'game');
      assert.equal(attrs.has('data-home-timeout'), false);
    });

    it('does not schedule the failsafe timer when initial state is site', () => {
      const { attrs, timers } = runBoot({ pathname: '/', hash: '#site' });
      assert.equal(attrs.get('data-home'), 'site');
      assert.equal(timers.length, 0);
    });
  });

  it('home-game.css uses pre-mount dimming scrim instead of visibility: hidden', () => {
    const css = fs.readFileSync(HOME_GAME_CSS_URL, 'utf8');
    assert.match(css, /html\[data-home="game"\]:not\(\[data-home-ready\]\)::after/);
    assert.doesNotMatch(css, /visibility\s*:\s*hidden/i);
  });
});
