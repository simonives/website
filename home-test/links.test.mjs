import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ALL_HTML_PAGES = [
  'index.html',
  'now.html',
  'track-record.html',
  'governance.html',
  'doctrine.html',
  '404.html',
];

const INNER_AND_404_PAGES = [
  'now.html',
  'track-record.html',
  'governance.html',
  'doctrine.html',
  '404.html',
  'resume/index.html',
  'resume/skills-matrix.html',
];

const LLMS_ADDED_LINE =
  '  The homepage opens on After the Veil, an interactive narrative micro-RPG; the full site is available from the Lift the Veil button, or directly at https://simonives.com/#site.';

const SIMONIVES_ADDED_LINE =
  '- **Site entry:** The homepage opens on *After the Veil*, an interactive narrative micro-RPG; the full site is available from the Lift the Veil button, or directly at https://simonives.com/#site.';

function readRoot(filename) {
  return fs.readFileSync(path.join(ROOT, filename), 'utf8');
}

test('every page logo and Home link is /#site', () => {
  for (const page of ALL_HTML_PAGES) {
    const html = readRoot(page);

    const logoMatch = html.match(/<a\s+href="([^"]+)"\s+class="logo">/);
    assert.ok(logoMatch, `${page}: missing logo link`);
    assert.equal(logoMatch[1], '/#site', `${page}: logo href should be /#site`);

    const homeMatch = html.match(
      /<li><a\s+href="([^"]+)"(?:\s+class="active")?>Home<\/a><\/li>/,
    );
    assert.ok(homeMatch, `${page}: missing Home nav link`);
    assert.equal(homeMatch[1], '/#site', `${page}: Home nav href should be /#site`);
  }

  const indexHtml = readRoot('index.html');
  assert.match(
    indexHtml,
    /<li><a href="\/#site" class="active">Home<\/a><\/li>/,
    'index.html: Home nav link must retain class="active"',
  );
});

test('no html page uses href="index.html" for an internal link', () => {
  for (const page of ALL_HTML_PAGES) {
    const html = readRoot(page);
    assert.equal(
      /href=["'](?:\.\/|\/)?index\.html["']/i.test(html),
      false,
      `${page}: must not contain href="index.html"`,
    );
  }
});

test('inner pages, 404, and resume pages carry a static link to / labelled Enter After the Veil', () => {
  const veilLinkPattern = /<a href="\/" class="veil-link">Enter After the Veil<\/a>/g;

  for (const page of INNER_AND_404_PAGES) {
    const html = readRoot(page);
    const navMatch = html.match(
      /<header class="site-header">[\s\S]*?<nav class="container">([\s\S]*?)<\/nav>[\s\S]*?<\/header>/,
    );
    assert.ok(navMatch, `${page}: missing header nav.container`);

    const navInner = navMatch[1];
    const matches = navInner.match(veilLinkPattern) ?? [];
    assert.equal(
      matches.length,
      1,
      `${page}: expected exactly one static veil-link in header nav`,
    );

    assert.match(
      navInner,
      /<\/div>\s*<a href="\/" class="veil-link">Enter After the Veil<\/a>\s*$/,
      `${page}: veil-link must be the last child of nav.container right after .nav-container`,
    );

    assert.equal(
      html.includes('skate-link') || html.includes("I'd rather be skating"),
      false,
      `${page}: must not contain legacy skate-link markup`,
    );
  }
});

test('index.html does not carry a static Veil link (it is injected by script) and has zero legacy skate links', () => {
  const html = readRoot('index.html');
  assert.equal(
    html.includes('Enter After the Veil'),
    false,
    'index.html must not contain static Veil link text',
  );
  assert.equal(
    html.includes('veil-link'),
    false,
    'index.html must not contain static veil-link class',
  );
  assert.equal(
    html.includes("I'd rather be skating") || html.includes('skate-link'),
    false,
    'index.html must not contain legacy skate link text or class',
  );
});

test('components.css defines .veil-link and .veil-closing with WCAG 2.2 AA rules and zero legacy .skate-* classes', () => {
  const css = readRoot('components.css');
  assert.match(css, /\.veil-link\s*\{[\s\S]*?min-height:\s*44px/);
  assert.match(css, /\.veil-link:focus-visible\s*\{/);
  assert.match(css, /\.veil-closing\s*\{/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.veil-link/);
  assert.equal(css.includes('.skate-link'), false, 'components.css must not define .skate-link');
  assert.equal(css.includes('.skate-closing'), false, 'components.css must not define .skate-closing');
});

test('the 404 Return home link points to /#site', () => {
  const html = readRoot('404.html');
  assert.match(
    html,
    /<a href="\/#site" class="cta-button">Return home<\/a>/,
    '404.html: Return home link must point to /#site',
  );
});

test('404.html uses root-relative paths for all local assets and links so nested 404 URLs load CSS and nav cleanly', () => {
  const html = readRoot('404.html');
  const localRefs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((ref) => !ref.startsWith('http://') && !ref.startsWith('https://') && !ref.startsWith('#'));

  assert.ok(localRefs.length > 0, '404.html: expected local asset and navigation references');
  for (const ref of localRefs) {
    assert.ok(
      ref.startsWith('/'),
      `404.html: local reference "${ref}" must start with "/" so it resolves at nested 404 paths`,
    );
  }
});

test('llms.txt, simonives.md, and governance.html document After the Veil, /#site, and localStorage disclosure cleanly', () => {
  for (const file of ['llms.txt', 'simonives.md']) {
    const text = readRoot(file);
    assert.ok(text.includes('After the Veil'), `${file}: must mention After the Veil`);
    assert.ok(text.includes('Lift the Veil'), `${file}: must mention the Lift the Veil button`);
    assert.ok(text.includes('https://simonives.com/#site'), `${file}: must mention https://simonives.com/#site`);
    assert.ok(text.includes('simonives.veil.v1'), `${file}: must disclose simonives.veil.v1 localStorage key`);
    assert.ok(text.includes('Clear local save'), `${file}: must disclose Clear local save control`);
    assert.equal(text.includes('skateboard'), false, `${file}: must not contain stale skateboard reference`);
    assert.equal(text.includes('\u2014'), false, `${file}: must not contain em dash`);
    assert.equal(text.includes('\u2013'), false, `${file}: must not contain en dash`);
  }

  const governance = readRoot('governance.html');
  assert.ok(governance.includes('After the Veil'), 'governance.html: must mention After the Veil');
  assert.ok(governance.includes('simonives.veil.v1'), 'governance.html: must disclose simonives.veil.v1');
  assert.ok(governance.includes('Clear local save'), 'governance.html: must disclose Clear local save');
  assert.equal(governance.includes('\u2014'), false, 'governance.html: must not contain em dash');
  assert.equal(governance.includes('\u2013'), false, 'governance.html: must not contain en dash');
});

test('no em dash or en dash appears in the updated site-entry lines', () => {
  const llmsLines = readRoot('llms.txt').split(/\r?\n/);
  const simonivesLines = readRoot('simonives.md').split(/\r?\n/);

  const llmsIndex = llmsLines.indexOf(LLMS_ADDED_LINE);
  assert.notEqual(llmsIndex, -1, 'llms.txt: expected exact site-entry line to be present');
  assert.match(
    llmsLines[llmsIndex - 1] ?? '',
    /^- \[Home\]\(https:\/\/simonives\.com\/\)/,
    'llms.txt: site-entry line should appear directly after the Home entry',
  );
  assert.equal(llmsLines[llmsIndex].includes('\u2014'), false, 'llms.txt: site-entry line must not contain an em dash');
  assert.equal(llmsLines[llmsIndex].includes('\u2013'), false, 'llms.txt: site-entry line must not contain an en dash');

  const simonivesIndex = simonivesLines.indexOf(SIMONIVES_ADDED_LINE);
  assert.notEqual(simonivesIndex, -1, 'simonives.md: expected exact site-entry line to be present');
  assert.equal(simonivesLines[simonivesIndex].includes('\u2014'), false, 'simonives.md: site-entry line must not contain an em dash');
  assert.equal(simonivesLines[simonivesIndex].includes('\u2013'), false, 'simonives.md: site-entry line must not contain an en dash');
});

test('sitemap.xml is AI-first and exhaustive', () => {
  const xml = readRoot('sitemap.xml');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.deepEqual(locs, [
    'https://simonives.com/llms.txt',
    'https://simonives.com/simonives.md',
    'https://simonives.com/',
    'https://simonives.com/doctrine.html',
    'https://simonives.com/track-record.html',
    'https://simonives.com/now.html',
    'https://simonives.com/governance.html',
    'https://simonives.com/resume/',
    'https://simonives.com/resume/skills-matrix.html',
    'https://simonives.com/resume/simon-ives-resume.md',
    'https://simonives.com/resume/simon-ives-skills-matrix.md',
    'https://simonives.com/resume/simon-ives-resume.pdf',
    'https://simonives.com/resume/simon-ives-skills-matrix.pdf',
    'https://simonives.com/resume/simon-ives-resume-and-skills.pdf',
    'https://simonives.com/resume/simon-ives-skills-matrix.jsonld',
    'https://simonives.com/resume/simon-ives-skills-matrix.ndjson',
    'https://simonives.com/essays/where-accountability-sits.pdf',
    'https://simonives.com/essays/where-accountability-sits.md',
    'https://simonives.com/essays/where-accountability-sits-audio.m4a',
  ]);
});
