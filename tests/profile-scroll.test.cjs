const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync, readFileSync, mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');

const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);

test('map heading and skills stay aligned before, during and after pinning in Chrome', {
  skip: !chrome && 'Chrome is not installed in a standard Linux location'
}, () => {
  const dir = mkdtempSync(join(tmpdir(), 'profile-scroll-'));
  try {
    const page = join(dir, 'scroll.html');
    const profile = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
    const css = profile.match(/href="\.\/(index\.[a-f0-9]+\.css)"/)[1];
    const src = profile.replace(/<link rel="stylesheet"[^>]*>/, () =>
      '<style>' + readFileSync(join(__dirname, '..', css), 'utf8') + '</style>')
      .replaceAll('&', '&amp;').replaceAll('"', '&quot;');
    writeFileSync(page, `<!doctype html><html><body>
      <iframe width="1280" height="1080" srcdoc="${src}"></iframe>
      <script>
      window.onload = async () => {
        const frame = document.querySelector('iframe');
        const view = frame.contentWindow;
        const doc = frame.contentDocument;
        await doc.fonts.ready;
        const rect = selector => doc.querySelector(selector).getBoundingClientRect();
        const results = [];
        for (const [w,h] of [[1280,1080],[1440,1440],[390,932],[1280,720],[390,480],[390,844]]) {
          frame.width = w;
          frame.height = h;
          frame.getBoundingClientRect();
          view.dispatchEvent(new view.Event('resize'));
          const pin = parseFloat(view.getComputedStyle(doc.querySelector('#map-group')).top);
          const start = view.scrollY + rect('#journey').top - pin;
          const travel = rect('#journey').height - rect('#map-group').height;
          const gaps = [], headings = [];
          for (const offset of [0,travel/2,travel,travel+100]) {
            view.scrollTo({top:start+offset,behavior:'instant'});
            headings.push(Math.round(rect('.projects-heading').top));
            gaps.push(Math.round(rect('#tech').top-rect('#map-group').bottom));
          }
          results.push({gaps,headings,pin});
        }
        document.body.textContent = JSON.stringify(results);
      };
      </script></body></html>`);
    const output = execFileSync(chrome, ['--headless', '--disable-background-networking',
      '--user-data-dir='+dir, '--virtual-time-budget=4000', '--dump-dom', pathToFileURL(page).href],
      { encoding: 'utf8', timeout: 20000, stdio: ['ignore','pipe','pipe'] });
    const results = JSON.parse(output.match(/<body>(\[.*\])<\/body>/)[1]);
    assert.equal(results.length, 6);
    for (const [i, {gaps,headings,pin}] of results.entries()) {
      const expected = [48,48,36,48,36,36][i];
      for (const gap of [3,4].includes(i) ? gaps.slice(2) : gaps) {
        assert.ok(Math.abs(gap-expected) <= 1, JSON.stringify(results));
      }
      if (i === 4) {
        assert.ok(headings[1] < 0, 'short viewport needs room for the project list');
      } else {
        for (const y of headings.slice(0,3)) assert.ok(Math.abs(y-pin)<=1, JSON.stringify(results));
        assert.ok(Math.abs(headings[3]-(pin-100))<=1, JSON.stringify(results));
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
