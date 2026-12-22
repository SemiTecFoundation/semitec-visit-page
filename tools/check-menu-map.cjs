// Run with Playwright Chromium and WebKit installed. Pass the site root as the first argument.
const assert = require('node:assert/strict');
const { chromium, webkit } = require(process.env.VISIT_PLAYWRIGHT || 'playwright');
const url = new URL(process.argv[2] || 'http://localhost:4023/');
url.searchParams.set('loader', '0');

async function test(browser, lang) {
  const page = await browser.newPage({ viewport: { width: 1512, height: 858 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => new URL(r.request().url()).origin === url.origin ? r.continue() : r.abort());
  await page.goto(url.href);
  await page.waitForFunction(() => window.ST?.state.ready);
  if (lang === 'hy') await page.evaluate(() => ST.setLanguage('hy'));
  const menu = page.locator('.topnav');
  const about = menu.locator('[data-pg="about"] .tn-top');
  const panel = menu.locator('#tn-panel-about');
  const open = menu.locator('.tn-panel:visible');
  await about.hover();
  const box = await about.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 5);
  await page.waitForTimeout(650);
  assert(await panel.isVisible(), 'Crossing the header gap closed the panel');
  await panel.locator('.tn-k').first().hover();
  assert(await panel.isVisible());
  await page.mouse.move(30, box.y + box.height + 3);
  await page.waitForTimeout(300);
  assert(await panel.isVisible(), 'Crossing blank space in the header closed the panel');
  for (const id of ['events', 'community', 'transparency', 'get-involved', 'blog', 'about']) {
    await menu.locator('[data-pg="' + id + '"] .tn-top').hover();
    assert.equal(await open.count(), 1);
    assert.equal(await open.getAttribute('id'), 'tn-panel-' + id);
  }
  await page.mouse.move(40, 800);
  assert.equal(await open.count(), 0);
  await about.focus();
  await page.keyboard.press(browser.browserType() === webkit ? 'Alt+Tab' : 'Tab');
  assert(await panel.isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await open.count(), 0);
  assert(await about.evaluate(el => document.activeElement === el));
  await about.hover();
  await panel.locator('.tn-k').first().click();
  await page.waitForSelector('html.sub-open');
  assert.equal(await open.count(), 0);
  await page.mouse.move(40, 800);

  for (let cycle = 0; cycle < 3; cycle++) {
    await page.locator('.map-dock.is-mini').press('Enter');
    await page.waitForSelector('.chipmap.is-expanded.is-flat');
    if (cycle === 1) {
      await page.locator('.cm-view [data-view=tilt]').click();
      await page.waitForSelector('.chipmap.is-expanded:not(.is-flat)');
      await page.locator('.cm-view [data-view=top]').click();
      await page.waitForSelector('.chipmap.is-expanded.is-flat');
    }
    await page.evaluate(() => {
      const map = ST.modes['2d'].map;
      map.free();
      map.tgt.z = .9;
      map.wake();
    });
    await page.waitForFunction(() => document.querySelector('.cm-zval').textContent === '90%');
    await page.waitForTimeout(350);
    const check = await page.evaluate(() => {
      const main = document.querySelector('.cm-block[data-mod="main"]');
      const targets = [...main.querySelectorAll('button[data-path]')];
      return targets.every(el => {
        const rect = el.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + (el === targets[0] ? 20 : rect.height / 2));
        return el.contains(hit) && getComputedStyle(el).visibility === 'visible';
      }) && targets.length === 5 && getComputedStyle(main).opacity === '1';
    });
    assert(check, 'Missing Main page or one of its four links');
    await page.keyboard.press('Escape');
    await page.waitForSelector('html:not(.map-expanded) .map-dock.is-mini');
    await page.evaluate(() => ST.setLanguage(ST.state.lang === 'hy' ? 'en' : 'hy'));
  }
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  for (const engine of [webkit, chromium]) {
    const browser = await engine.launch();
    try {
      for (const lang of ['en', 'hy']) {
        await test(browser, lang);
        console.log('Passed', engine.name(), lang);
      }
    } finally { await browser.close(); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
