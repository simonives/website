// game/test/prose.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PROHIBITED = /\b(monopoly|moats?|dominance|structural intervention|unapologetic\w*|maximi[sz]e\s+aggregate\s+workforce\s+utility|winning productivity|weaponi[sz]\w*)\b/i;
const NEGATION = /\bnot just\b|\bneither\b[^.\n]{1,40}\bnor\b|\brather than\b/i;
const US_SPELLING = /\b(judgment|color|organize|realize|favor|behavior)\b/i;
const LEAKED_INTERNAL = /\b(CLAUDE\.md|STYLE_GUIDE\.md|docs\/superpowers|PROJECT_PLAN\.md)\b/;

function scanTargets() {
  const targets = [
    path.join(ROOT, 'game', 'README.md'),
    path.join(ROOT, 'game', 'audio', 'README.md'),
  ];
  const adrDir = path.join(ROOT, 'docs', 'adr');
  if (fs.existsSync(adrDir)) {
    for (const f of fs.readdirSync(adrDir)) {
      if (f.endsWith('.md')) targets.push(path.join(adrDir, f));
    }
  }
  const contentJs = path.join(ROOT, 'game', 'content.js');
  if (fs.existsSync(contentJs)) {
    const contentText = fs.readFileSync(contentJs, 'utf8');
    if (contentText.includes('export const ROOMS')) targets.push(contentJs);
  }
  return targets.filter((p) => fs.existsSync(p));
}

test('public game content and ADRs pass prose hygiene and boundary checks', () => {
  const targets = scanTargets();
  assert.ok(targets.length >= 5, `Expected at least 5 public prose targets, found ${targets.length}`);
  assert.ok(
    targets.some((p) => p.endsWith(path.join('game', 'audio', 'README.md'))),
    'Expected game/audio/README.md to be included in prose hygiene scan',
  );
  for (const file of targets) {
    const text = fs.readFileSync(file, 'utf8');
    assert.equal(text.includes('\u2014'), false, `Em dash found in ${file}`);
    assert.equal(text.includes('\u2013'), false, `En dash found in ${file}`);
    assert.equal(text.includes('www.simonives.com'), false, `www host found in ${file}`);
    assert.equal(PROHIBITED.test(text), false, `Prohibited term found in ${file}`);
    assert.equal(NEGATION.test(text), false, `Negation-correction found in ${file}`);
    assert.equal(LEAKED_INTERNAL.test(text), false, `Gitignored internal path leaked in ${file}`);
    if (file.endsWith('.md')) {
      assert.equal(US_SPELLING.test(text), false, `US spelling found in ${file}`);
    }
  }
});
