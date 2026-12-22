// Serve VisitPage locally, then run node tools/check-story.cjs http://localhost:4023/
// Uses an existing Playwright installation. Set VISIT_PLAYWRIGHT to its path if needed.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.VISIT_PLAYWRIGHT || 'playwright');
const url = new URL(process.argv[2] || 'http://localhost:4023/');
url.searchParams.set('loader', '0');

async function check(browser, width, lang) {
  const phone = width < 600;
  const page = await browser.newPage({
    viewport: { width, height: width === 320 ? 660 : phone ? 844 : 900 }, hasTouch: phone, isMobile: phone
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(6000);
  await page.route('**/*', route => new URL(route.request().url()).origin === url.origin
    ? route.continue() : route.abort());
  await page.goto(url.href);
  await page.waitForFunction(() => window.ST?.state.ready);
  if (lang !== 'en') await page.evaluate(lang => ST.setLanguage(lang), lang);
  await page.evaluate(() => {
    window.positions = [];
    window.addEventListener('scroll', () => positions.push(scrollY));
  });
  async function fling() {
    if (phone) {
      const input = await page.context().newCDPSession(page);
      for (let i = 0; i < 10; ++i) {
        await input.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x: 150, y: 600 - i * 50 }]
        });
      }
      await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      for (const dy of [910, 380, 240, 120, 60, 38, 15, 5]) await page.mouse.wheel(0, dy);
    }
  }
  async function checkMap(hash) {
    await page.evaluate(h => { location.hash = h; }, hash);
    await page.waitForSelector('html.sub-open .map-dock' + (phone ? '.is-badge' : '.is-mini'));
    await page.waitForFunction(() => {
      const dock = document.querySelector('.map-dock'), chip = dock.querySelector('.chipmap');
      const r = dock.getBoundingClientRect();
      return getComputedStyle(chip).opacity === '1' && getComputedStyle(dock).opacity === '1' &&
        !chip.matches('.is-asleep,.is-bare') &&
        dock.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
  }
  const bar = page.locator('.platform-bar');
  assert.deepEqual(await bar.locator(':scope > *').allTextContents(), ['semitec.org', 'SemiTecAcademy', 'SemitecExplore']);
  assert(await bar.evaluate(el => el.scrollWidth <= el.clientWidth));
  await checkMap('about');
  await page.evaluate(() => { location.hash = 'overview'; });
  await page.waitForSelector('html:not(.sub-open)');
  await fling();
  await page.waitForFunction(() => Math.abs(document.querySelector('.choose').getBoundingClientRect().top
    - document.querySelector('.header').offsetHeight) < 2);
  await page.waitForTimeout(150);
  assert(await page.evaluate(() => positions.length && positions.every((y, i) =>
    !i || y >= positions[i - 1] - 1) && !document.querySelector('dialog[open]')), 'Scroll reversed or opened Skip');
  await page.locator('.op-choose [data-op-path=student]').click();
  const control = action => page.locator((phone ? '.vp-story-nav' : action === 'toggle' ? '.op-info' : '.op-bar')
    + ' [data-op="' + action + '"]');
  const press = action => phone ? control(action).tap() : control(action).click();
  async function frame(k, paused) {
    const state = await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const pin = document.querySelector('.choose-pin'), film = pin._film;
      const sample = document.createElement('canvas');
      sample.width = 48;
      sample.height = 32;
      sample.getContext('2d').drawImage(pin.querySelector('canvas.bridge-canvas'), 0, 0, 48, 32);
      return {
        p: film.P(), paused: film.paused(), pixels: sample.toDataURL(),
        card: pin.querySelector('.story-card.is-on')?.dataset.i,
        button: pin.querySelector('.op-chs .is-on')?.dataset.opK,
        progress: Number(pin.querySelector('.vp-chapter-progress').getAttribute('aria-valuenow'))
      };
    });
    assert.equal(state.paused, paused);
    assert.equal(state.button, String(k));
    assert.equal(state.card, String(k));
    assert(state.p > k - 1 && state.p <= k, 'Wrong scene at ' + state.p);
    assert(state.progress > 0 && state.progress <= 100);
    return state;
  }
  await press('next');
  await frame(2, false);
  await press('prev');
  await frame(1, false);
  await press('toggle');
  const first = await frame(1, true);
  await press('next');
  const second = await frame(2, true);
  assert(first.pixels !== second.pixels, 'The paused canvas did not repaint');
  await page.evaluate(lang => ST.setLanguage(lang === 'hy' ? 'en' : 'hy'), lang);
  assert.equal((await frame(2, true)).p, second.p);
  await page.evaluate(lang => ST.setLanguage(lang), lang);
  assert.equal((await frame(2, true)).p, second.p);
  await page.keyboard.press('ArrowRight');
  await frame(3, true);
  await page.keyboard.press('ArrowLeft');
  assert.equal((await frame(2, true)).p, second.p);
  await press('toggle');
  await page.waitForFunction(p => document.querySelector('.choose-pin')._film.P() > p, second.p);
  await press('toggle');
  await page.evaluate(() => {
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft'])
      document.dispatchEvent(new KeyboardEvent('keydown', { key }));
  });
  await frame(3, true);
  for (let k = 4; k <= 12; k++) {
    await press('next');
    await frame(k, true);
  }
  await press('next');
  await page.waitForSelector('.choose-pin.op-end .story-card.is-final.is-on');
  assert(await control('next').isDisabled());
  await press('prev');
  await frame(12, true);
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('.choose-pin.op-end');
  // Start the burst far enough above the package to reproduce overshoot.
  await page.waitForTimeout(500);
  const firstStop = await page.evaluate(() => {
    const end = document.querySelector('#read-outro');
    const top = end.getBoundingClientRect().top + scrollY - document.querySelector('.header').offsetHeight;
    const stop = Math.round(top + .05 * (end.offsetHeight - end.firstElementChild.offsetHeight));
    scrollTo(0, stop - innerHeight * .81);
    return stop;
  });
  await page.waitForTimeout(400);
  // Simulate a delayed update above the closing section while it glides.
  const lateHeight = lang === 'hy' ? 450 : 0;
  await page.evaluate(height => {
    window.positions = [scrollY];
    if (height) setTimeout(() => {
      const spacer = document.createElement('div');
      spacer.style.height = height + 'px';
      document.querySelector('#read-sections').append(spacer);
    }, 220);
  }, lateHeight);
  await fling();
  await page.waitForTimeout(800);
  assert(await page.evaluate(stop => Math.abs(scrollY - stop) < 2 &&
    positions.every((y, i) => !i || y >= positions[i - 1] - 1) &&
    document.querySelector('#read-outro').matches('.st-pack:not(.st-eco)'), firstStop + lateHeight), 'Ending missed first stop');
  assert.equal(await page.locator('canvas.eco-die-flight').count(), 1);
  await fling();
  await page.waitForSelector('#read-outro.st-eco');
  await page.waitForTimeout(1400);
  await checkMap('blog');
  if (phone) await page.locator('.map-dock.is-badge').tap();
  else await page.locator('.map-dock.is-mini').press('Enter');
  await page.waitForSelector('html.map-expanded .chipmap.is-expanded');
  await page.keyboard.press('Escape');
  await page.waitForSelector('html:not(.map-expanded)');
  await checkMap('community');
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Passed', width, lang);
}

(async () => {
  const browser = await chromium.launch();
  try {
    await check(browser, 320, 'hy');
    for (const width of [1440, 390]) for (const lang of ['en', 'hy']) await check(browser, width, lang);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
