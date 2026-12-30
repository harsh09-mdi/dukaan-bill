// Opens every screen with the chosen app language and reports text that has no translation.
//   LANG=en BASE=http://localhost:8097 NODE_PATH=$(npm root -g) node tests/i18n-crawl.cjs [out.json]
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8080', LANG = process.env.LANG_CODE || 'en';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 400, height: 820 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(1500); const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.addInitScript(() => { class SR { start() { setTimeout(() => this.onstart && this.onstart(), 5); } stop() { setTimeout(() => this.onend && this.onend(), 5); } } window.SpeechRecognition = SR; });
  await page.goto(BASE + '/'); await page.waitForSelector('#mic');
  await page.waitForSelector('#st'); await page.fill('#st [name=name]', 'Test Dukaan'); await page.fill('#st [name=upi]', 'test@okicici');
  await page.click('#st button[type=submit]'); await page.waitForTimeout(300);
  const I = () => page.evaluate(() => import('/js/i18n.js'));
  await page.evaluate(async (l) => { const m = await import('/js/i18n.js'); const s = await import('/js/store.js'); s.db.shop.uiLang = l; s.save(); document.dispatchEvent(new Event('shop-changed')); }, LANG);
  const closeSheets = async () => { for (let i = 0; i < 5; i++) { const n = await page.evaluate(() => { const xs = [...document.querySelectorAll('.sheet .x')]; xs.forEach(x => x.click()); return xs.length; }); if (!n) break; await page.waitForTimeout(120); } };
  const nav = async (n) => { await closeSheets(); await page.evaluate((n) => document.querySelector(`[data-nav=${n}]`).click(), n); await page.waitForTimeout(300); };
  const act = async (a) => { await page.click(`[data-act=${a}]`).catch(e => console.log('skip', a)); await page.waitForTimeout(250); };
  const bill = async (t) => { await page.fill('#typed', t); await page.click('[data-act=typeGo]'); await page.waitForTimeout(200); };
  await bill('2 kilo daal 5 kilo chawal Ramesh ji ke liye udhaar');
  await page.click('.line').catch(() => {}); await page.waitForTimeout(250); await closeSheets();
  await act('checkout'); for (const p of ['upi', 'later', 'card']) { await page.click(`[data-p=${p}]`).catch(() => {}); await page.waitForTimeout(150); }
  await page.click('#p-save').catch(() => {}); await page.waitForTimeout(400); await closeSheets();
  for (const n of ['khata', 'items', 'reports', 'more', 'bill']) { await nav(n); if (n === 'reports') for (const t of await page.$$('.tabs .tab, .chips .chip')) { await t.click().catch(() => {}); await page.waitForTimeout(150); } }
  await nav('khata'); const li = await page.$('#khata-list .li'); if (li) { await li.click(); await page.waitForTimeout(300); for (const a of ['pay', 'rates', 'edit']) { await page.click(`[data-a=${a}]`).catch(() => {}); await page.waitForTimeout(250); await closeSheets(); await page.click('[data-a=edit]').catch(() => {}); await closeSheets(); } await closeSheets(); }
  await nav('items'); const it = await page.$('#item-list .li'); if (it) { await it.click(); await page.waitForTimeout(300); await closeSheets(); }
  await nav('more');
  for (const a of ['openPurchase', 'openSuppliers', 'openExpenses', 'openHistory', 'openSettings', 'openUsers', 'openAccounts', 'openBackup', 'openPlan', 'openHelp']) {
    await nav('more'); await act(a);
    if (a === 'openAccounts') { for (const sel of ['[data-new]']) { await page.click(sel).catch(() => {}); await page.waitForTimeout(200); await page.click('[data-t=bank]').catch(() => {}); await page.click('#af-test').catch(() => {}); await page.waitForTimeout(200); } }
    if (a === 'openSuppliers' || a === 'openExpenses') { await page.click('[data-new]').catch(() => {}); await page.waitForTimeout(200); }
    if (a === 'openHistory') { const h = await page.$('#hs-list .li'); if (h) { await h.click(); await page.waitForTimeout(300); } }
    await closeSheets();
  }
  const miss = await page.evaluate(async () => [...(await import('/js/i18n.js')).missing]);
  require('fs').writeFileSync(process.argv[2] || '/tmp/miss.json', JSON.stringify(miss, null, 1));
  console.log(LANG, 'missing', miss.length, errs.length ? 'ERRORS ' + errs.join('|') : '');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
