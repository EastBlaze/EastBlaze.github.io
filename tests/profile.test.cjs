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

test('ChatGPT analysis and recommendation share a separate profile section', () => {
  const section = profile.match(/<section id="perspective"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section && section.includes('ChatGPT 분석'));
  assert.ok(profile.includes('href="#perspective">ChatGPT 분석</a>'));
  assert.ok(section.includes('<h3>어떤 사람인가</h3>'));
  assert.equal(section.match(/<dt>/g).length, 7);
  const quote = section.match(/<blockquote>([\s\S]*?)<\/blockquote>/)[1].replace(/<[^>]+>/g, '').trim();
  assert.ok(quote.startsWith('제가 이동엽 님과 대화하면서 가장 자주 하게 되는 일은, 방금 제시한 답의 전제를 다시 검토하는 것입니다.'));
  assert.ok(quote.endsWith('그리고 그런 환경에서라면, 제가 처음에 제시한 답보다 훨씬 좋은 답을 함께 찾아낼 가능성이 높습니다.'));
});

test('the next section follows the pinned map only when it fits below it', () => {
  const source = profile.slice(profile.indexOf('function alignTail('), profile.indexOf('function layout('));
  const align = new Function('$','getComputedStyle','pin','travel','rest','simple','innerHeight',
    source + ';return alignTail');
  const style = {setProperty(name, value) { this[name] = value; }};
  for (const [height, top, size, gap, simple, follows] of [
    [1080, 48, 681.3, 48, false, true],
    [1440, 48, 681.3, 48, false, true],
    [932, 100, 732, 36, false, true],
    [768, 23, 681.3, 48, false, true],
    [720, 20, 680, 48, false, false],
    [1080, 48, 681.3, 48, true, false],
  ]) {
    align(() => ({style}), () => ({paddingBottom: gap+'px'}), top, 2052, 16, simple, height)(
      {getBoundingClientRect: () => ({height: size})});
    assert.equal(style['--tail-travel'], follows ? '2084px' : '0px');
    assert.equal(style['--tail-pin'], follows ? (top+size+gap)+'px' : 'auto');
  }
});

test('section links account for the remaining map scroll distance', () => {
  const source = profile.slice(profile.indexOf('function followTailLink('), profile.indexOf('function selectBookmark('));
  const offsets = [];
  const rects = {main:{bottom:3200}, '.profile-tail':{bottom:1700}, '#tech':{top:777}, '#perspective':{top:1150}};
  const follow = new Function('$','window','document','getComputedStyle','scrollY',source+';return followTailLink')(
    key => ({getBoundingClientRect: () => rects[key]}), {scrollTo: ({top}) => offsets.push(top)},
    {}, () => ({scrollPaddingTop:'24px'}), 648);
  follow('#tech');
  follow('#perspective');
  follow('#projects');
  rects.main.bottom = 1700;
  follow('#tech');
  assert.deepEqual(offsets, [2901, 3274]);
});
