const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const read = path => readFileSync(join(__dirname, '..', path), 'utf8');
const resume = read('index.html');
const profile = read('profile/index.html');

test('resume and profile link both ways and retain Markdown access', () => {
  for (const [html, current, other, href] of [
    [resume, '이력서', '프로필', './profile/'],
    [profile, '프로필', '이력서', '../']
  ]) {
    const nav = html.match(/<nav class="page-switch"[^>]*>([\s\S]*?)<\/nav>/)[1];
    assert.ok(nav.includes('aria-current="page">' + current + '</a>'));
    assert.ok(nav.includes('href="' + href + '">' + other + '</a>'));
    assert.match(html, /href="\.\.?\/resume\.md"/);
  }
});

test('profile project links resolve to published resume cards', () => {
  const ids = new Set(JSON.parse(read('projects.json')).projects.map(p => p.id));
  const links = profile.match(/const links = \{([\s\S]*?)\};/)[1];
  const targets = [...links.matchAll(/:\s*'([^']+)'/g)].map(m => m[1]);
  assert.ok(targets.length > 0);
  for (const id of targets) assert.ok(ids.has(id), id);
  assert.ok(profile.includes('../#project-'));
  assert.ok(!profile.includes('href="#skills"'));
  const scripts = [...profile.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0);
  for (const [, source] of scripts) assert.doesNotThrow(() => new (require('node:vm').Script)(source));
});

test('desktop navigation stays on the right in both views', () => {
  const shellWidths = css => [...css.matchAll(/\.shell\s*\{([^}]*)\}/g)]
    .flatMap(([, rule]) => rule.match(/(?:max-)?width:\s*[^;}]+/g) || []);
  assert.deepEqual(shellWidths(profile), shellWidths(read('index.css')));
  for (const css of [read('index.css'), profile]) {
    const desktop = css.split('@media (max-width: 760px)')[0];
    assert.match(desktop, /\.shell\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) 184px/);
    assert.match(desktop, /\.shell\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) 145px/);
    assert.match(desktop, /\.shell > \.site-header\s*\{[^}]*grid-column:\s*2\b/);
    assert.match(desktop, /\.shell > main, \.shell > footer\s*\{[^}]*grid-column:\s*1\b/);
  }
});
