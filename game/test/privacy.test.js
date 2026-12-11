// game/test/privacy.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const GAME_DIR = path.resolve(import.meta.dirname, '..');
const RUNTIME_FILES = ['game.js', 'engine.js', 'storage.js', 'render.js', 'content.js', 'audio.js'];

test('runtime modules contain zero network telemetry, cookies, inline style mutations, or prefers-color-scheme CSS', () => {
  for (const name of RUNTIME_FILES) {
    const file = path.join(GAME_DIR, name);
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    assert.equal(/\b(XMLHttpRequest|WebSocket|navigator\.sendBeacon|document\.cookie)\b/.test(text), false, `Forbidden API in ${name}`);
    if (name !== 'audio.js') {
      assert.equal(/\bfetch\s*\(/.test(text), false, `Unexpected fetch() in ${name}`);
    }
    assert.equal(/\.style\.|setAttribute\s*\(\s*['"]style['"]/.test(text), false, `Inline style mutation in ${name}`);
  }
  const cssPath = path.join(GAME_DIR, 'game.css');
  if (fs.existsSync(cssPath)) {
    const css = fs.readFileSync(cssPath, 'utf8');
    assert.equal(css.includes('prefers-color-scheme'), false, 'Forbidden prefers-color-scheme media query in game.css');
    assert.equal(css.includes('data:image/svg+xml'), false, 'Forbidden data: SVG URI in game.css');
  }
});
