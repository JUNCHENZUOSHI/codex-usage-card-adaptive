const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
    let response = { rate_limit: {
      primary_window: { used_percent: 25, limit_window_seconds: 18000, reset_at: 1799999999 },
      secondary_window: { used_percent: 70, limit_window_seconds: 604800, reset_at: 1799999999 }
    }};
    await page.route('https://chatgpt.com/g/example/c/example', route => route.fulfill({ contentType: 'text/html', body: '<meta charset="utf-8"><main style="height:100vh;background:#171717;color:white;font:16px system-ui;padding:30px">Codex 网页模拟侧栏</main>' }));
    await page.route('https://chatgpt.com/backend-api/wham/usage', route => route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }));
    await page.route('https://chatgpt.com/backend-api/codex/usage', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(response) }));
    await page.goto('https://chatgpt.com/g/example/c/example');
    await page.addScriptTag({ path: path.join(__dirname, 'page-hook.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'content.js') });
    const card = page.locator('#codex-web-usage-card');
    await card.waitFor();
    await page.getByRole('meter').first().waitFor();
    assert.equal(await page.getByRole('meter').count(), 2);
    assert.equal(await page.getByRole('meter', { name: '5 小时剩余额度' }).getAttribute('aria-valuenow'), '75');
    assert.equal(await page.getByRole('meter', { name: '每周剩余额度' }).getAttribute('aria-valuenow'), '30');
    assert.match(await page.locator('#codex-web-usage-card').evaluate(el => el.shadowRoot.querySelector('.popup').textContent), /Plus 剩余额度/);
    assert.match(await page.locator('#codex-web-usage-card').evaluate(el => el.shadowRoot.querySelector('.popup').textContent), /重置卡/);
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('codex-usage-response', { detail: { rate_limit: { primary_window: { used_percent: 12 } } } })));
    await page.waitForFunction(() => document.querySelector('#codex-web-usage-card').shadowRoot.querySelectorAll('[role=meter]').length === 1);
    assert.equal(await page.getByRole('meter').getAttribute('aria-valuenow'), '88');
    await page.screenshot({ path: path.join(__dirname, 'preview.png') });
    response = { rate_limit: { primary_window: { used_percent: 50 } } };
    await page.evaluate(() => document.querySelector('#codex-web-usage-card').shadowRoot.querySelector('.refresh').click());
    await page.waitForFunction(() => document.querySelector('#codex-web-usage-card').shadowRoot.querySelectorAll('[role=meter]').length === 1);
    assert.equal(await page.getByRole('meter').count(), 1);
    assert.equal(await page.getByRole('meter').getAttribute('aria-valuenow'), '88');
    await page.evaluate(() => document.querySelector('#codex-web-usage-card').shadowRoot.querySelector('.toggle').click());
    assert.equal(await page.locator('#codex-web-usage-card').evaluate(el => el.shadowRoot.querySelector('.card').classList.contains('collapsed')), true);
    response = {};
    await page.evaluate(() => document.querySelector('#codex-web-usage-card').shadowRoot.querySelector('.refresh').click());
    await page.waitForFunction(() => document.querySelector('#codex-web-usage-card').shadowRoot.querySelectorAll('[role=meter]').length === 2);
    await page.evaluate(() => document.querySelector('#codex-web-usage-card').shadowRoot.querySelector('.toggle').click());
    assert.equal(await page.getByRole('meter').count(), 2);
    assert.equal(await page.locator('#codex-web-usage-card').evaluate(el => el.shadowRoot.querySelector('a')?.href), 'https://chatgpt.com/settings/usage');
    console.log('PASS dual, single, empty, toggle, usage link');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
