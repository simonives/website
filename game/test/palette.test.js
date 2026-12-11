import test from 'node:test';
import assert from 'node:assert/strict';

export const VEIL_PALETTE = {
  void: '#06070B',
  panel: '#171520',
  slab: '#1A1836',
  white: '#F0F6F2',
  green: '#50FA7B',
  greenBright: '#00FF66',
  cyan: '#8BE9FD',
  pink: '#FF79C6',
  amber: '#FFB86C',
  violet: '#BD93F9',
  red: '#FF5555',
};

function channel(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

test('all Veil cyberpunk foreground tokens exceed WCAG 2.2 AA on void, panel, and slab surfaces', () => {
  const fgKeys = ['white', 'green', 'greenBright', 'cyan', 'pink', 'amber', 'violet', 'red'];
  for (const bgKey of ['void', 'panel', 'slab']) {
    for (const fgKey of fgKeys) {
      const ratio = contrast(VEIL_PALETTE[fgKey], VEIL_PALETTE[bgKey]);
      const min = fgKey === 'red' ? 4.5 : 7.0;
      assert.ok(ratio >= min, `${fgKey} on ${bgKey} contrast ${ratio.toFixed(2)}:1 below ${min}:1`);
    }
  }
});
