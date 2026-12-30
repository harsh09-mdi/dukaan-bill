// PIN lock, staff permissions, offline reload (service worker), cloud backup round-trip.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8080';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 400, height: 820 } }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.goto(BASE + '/'); await page.waitForSelector('#st'); await page.click('#st .btn.primary[type=submit]'); await page.waitForTimeout(300);
  // set owner PIN 1234 and add staff 5678 via store (UI covered by prompts)
  await page.evaluate(async () => { const m = await import('/js/store.js'); m.db.users[0].pin = await m.hashPin('1234'); m.db.users.push({ id: 'u_s', name: 'Raju', role: 'staff', pin: await m.hashPin('5678') }); m.db.shop.upi = 'shop@upi'; m.flush(); });
  await page.reload(); await page.waitForSelector('#lock');
  ok(true, 'lock screen shown when PIN set');
  for (const k of '0000') await page.click(`#lock [data-k="${k}"]`);
  await page.waitForTimeout(300); ok(await page.$('#lock') !== null, 'wrong PIN rejected');
  await page.click('#lock [data-u="u_s"]'); for (const k of '5678') await page.click(`#lock [data-k="${k}"]`);
  await page.waitForSelector('#mic'); ok(await page.$('#lock') === null, 'staff PIN unlocks');
  await page.click('[data-nav=reports]'); await page.waitForTimeout(200);
  ok(/Raju/.test(await page.textContent('#who')) && !(await page.$('.kpis')), 'staff cannot open reports');
  await page.click('[data-nav=more]'); ok(!(await page.$('[data-act=openSettings]')), 'staff does not see settings');
  // offline reload
  await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(800);
  await ctx.setOffline(true); await page.reload(); await page.waitForSelector('#lock, #mic');
  ok(true, 'app loads offline via service worker');
  await ctx.setOffline(false);
  // cloud backup round-trip
  const res = await page.evaluate(async () => {
    const m = await import('/js/store.js'), s = await import('/js/sync.js');
    m.db.shop.backupKey = 'test-key-1234567890abcd'; m.db.shop.name = 'Backup Test'; await s.backupNow();
    m.db.shop.name = 'Changed'; await s.restoreFromCloud(); return m.db.shop.name; });
  ok(res === 'Backup Test', 'cloud backup + restore round-trip (' + res + ')');
  ok(errors.length === 0, 'no page errors ' + errors.join('|'));
  await b.close(); console.log(fail ? `\n${fail} FAILED` : '\nE2E2 PASSED'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
