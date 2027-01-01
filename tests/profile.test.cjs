const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const read = path => readFileSync(join(__dirname, '..', path), 'utf8');
const profile = read('index.html');
const resume = read('resume.html');
const legacy = read('profile/index.html');

test('only the profile is presented from the home and former profile URLs', () => {
  assert.match(profile, /id="journey"/);
  assert.doesNotMatch(profile, /이력서|page-switch|resume\.(html|md)|href="[^"]*#project-/);
  assert.ok(legacy.includes("location.replace('../' + location.search + location.hash)"));
  assert.match(legacy, /http-equiv="refresh" content="0; url=\.\.\/"/);
  assert.match(resume, /name="robots" content="noindex"/);
  assert.match(resume, /href="\.\/resume\.md"/);
  assert.match(resume, /href="\.\/">프로필/);
});

test('old resume bookmarks select map entries and all project cards stay on the profile', () => {
  const ids = JSON.parse(read('projects.json')).projects.map(p => p.id);
  const data = profile.slice(profile.indexOf('const chapters'), profile.indexOf('const journey='));
  const select = profile.slice(profile.indexOf('function selectBookmark'), profile.indexOf("window.addEventListener('hashchange',selectBookmark)"));
  const document = {createElement: () => ({}), querySelector: () => ({append(){}})};
  const result = new Function('document', 'ids', data + select + `
    const simple = false, location = {}, hits = [];
    function jump(i) { hits.push(projectIds[work[i][1]]); }
    for (const id of [...ids,'missing']) {
      location.hash = '#project-' + id;
      selectBookmark();
    }
    return {hits, cards};
  `)(document, ids);
  assert.deepEqual(result.hits, ids);
  assert.equal(result.cards.length, 20);
  for (const card of result.cards) assert.doesNotMatch(card.innerHTML, /<a\b|undefined|NaN/);
});

test('profile sections, scripts and stylesheet resolve', () => {
  for (const [, id] of profile.matchAll(/href="#([^"]+)"/g)) assert.ok(profile.includes('id="' + id + '"'));
  const scripts = [...profile.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0);
  for (const [, source] of scripts) assert.doesNotThrow(() => new (require('node:vm').Script)(source));
  const stylesheet = resume.match(/href="\.\/(index\.[a-f0-9]{16}\.css)"/)[1];
  assert.ok(profile.includes('href="./' + stylesheet + '"'));
});
