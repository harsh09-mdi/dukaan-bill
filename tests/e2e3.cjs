// App language, bank accounts in checkout, and "send bill to a number".
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8080';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 400, height: 820 } });
  const page = await ctx.newPage(); page.setDefaultTimeout(4000); const errors = [];
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
  await page.goto(BASE + '/'); await page.waitForSelector('#st');
  await page.fill('#st [name=name]', 'Sharma Kirana'); await page.fill('#st [name=upi]', 'sharma@okicici');
  await page.selectOption('#st [name=uiLang]', 'hi');
  await page.click('#st button[type=submit]'); await page.waitForTimeout(400);
  const navTxt = await page.textContent('#nav');
  ok(/खाता/.test(navTxt) && /सामान/.test(navTxt) && /रिपोर्ट/.test(navTxt), 'Hindi nav: ' + navTxt.replace(/\s+/g, ' '));
  ok(/बिल/.test(await page.textContent('#view')), 'Hindi on bill screen');
  await page.reload(); await page.waitForSelector('#mic'); await page.waitForTimeout(300);
  ok(/खाता/.test(await page.textContent('#nav')), 'language persists after reload');
  // English
  await page.evaluate(async () => { const s = await import('/js/store.js'); s.db.shop.uiLang = 'en'; s.save(); document.dispatchEvent(new Event('shop-changed')); });
  await page.waitForTimeout(300);
  ok(/Ledger/.test(await page.textContent('#nav')) && /Items/.test(await page.textContent('#nav')), 'English nav');
  // dynamic content translated too (sheet drawn later)
  await page.fill('#typed', '2 kilo daal 5 kilo chawal Ramesh ji ke liye'); await page.click('[data-act=typeGo]'); await page.waitForSelector('.line');
  ok(/Subtotal|Total/.test(await page.textContent('#view')) && /Make bill/.test(await page.textContent('#view')), 'English dynamic bill screen');
  // bank account added via settings sheet
  await page.click('[data-nav=more]'); await page.click('[data-act=openAccounts]'); await page.waitForSelector('[data-new]');
  ok(/Add account/.test(await page.textContent('.sheet')), 'accounts sheet translated');
  await page.click('[data-new]'); await page.waitForSelector('#af');
  await page.fill('#af [name=label]', 'SBI Current'); await page.click('[data-t=bank]');
  await page.fill('#af [name=holder]', 'Sharma Kirana Store'); await page.fill('#af [name=acc]', '123456789012'); await page.fill('#af [name=acc2]', '123456789012'); await page.fill('#af [name=ifsc]', 'sbin0001234');
  await page.click('#af-test'); await page.waitForSelector('#af-testbox svg');
  await page.click('#af button[type=submit]'); await page.waitForTimeout(300);
  const acc = await page.evaluate(async () => (await import('/js/accounts.js')).accounts().map(a => [a.type, a.label]));
  ok(acc.length === 2 && acc[1][0] === 'bank', 'bank account saved: ' + JSON.stringify(acc));
  // bad account number rejected
  await page.click('[data-new]'); await page.fill('#af [name=label]', 'bad'); await page.click('[data-t=bank]'); await page.fill('#af [name=holder]', 'x'); await page.fill('#af [name=acc]', '12'); await page.fill('#af [name=acc2]', '12'); await page.fill('#af [name=ifsc]', 'SBIN0001234');
  await page.click('#af button[type=submit]'); await page.waitForTimeout(200);
  ok((await page.evaluate(async () => (await import('/js/accounts.js')).accounts().length)) === 2, 'invalid account not saved');
  await page.evaluate(() => document.querySelectorAll('.sheet .x').forEach(x => x.click())); await page.waitForTimeout(200);
  // checkout picks the account
  await page.click('[data-nav=bill]'); await page.click('[data-act=checkout]'); await page.waitForSelector('#p-acc');
  await page.selectOption('#p-acc', { label: await page.$eval('#p-acc option:nth-child(2)', o => o.textContent) });
  await page.click('[data-p=upi]'); await page.waitForSelector('.qrbox svg');
  await page.click('#p-save'); await page.waitForSelector('.rc');
  const accId = await page.evaluate(async () => { const s = await import('/js/store.js'); const a = await import('/js/accounts.js'); const bl = s.db.bills.at(-1); return [bl.accountId === a.accounts()[1].id, bl.due]; });
  ok(accId[0], 'bill stores chosen bank account');
  // send to number
  await page.fill('#rc-phone', '12345'); await page.click('[data-act=rcSendWa]'); await page.waitForTimeout(150);
  ok((await page.evaluate(() => window.__opened.length)) === 0, 'bad number blocked');
  await page.fill('#rc-phone', '98765 43210'); await page.click('[data-act=rcSendWa]'); await page.waitForTimeout(150);
  const op = await page.evaluate(() => window.__opened);
  ok(op.length === 1 && /wa\.me\/919876543210\?text=/.test(op[0]) && /Total/.test(decodeURIComponent(op[0])), 'WhatsApp opens with number + bill: ' + (op[0] || '').slice(0, 60));
  ok(await page.evaluate(async () => { const s = await import('/js/store.js'); return s.db.bills.at(-1).customerPhone === '9876543210'; }), 'number saved on bill');
  // back to Hinglish restores original text
  await page.evaluate(() => document.querySelectorAll('.sheet .x').forEach(x => x.click()));
  await page.evaluate(async () => { const s = await import('/js/store.js'); s.db.shop.uiLang = 'hinglish'; s.save(); document.dispatchEvent(new Event('shop-changed')); });
  await page.waitForTimeout(300);
  ok(/Khata/.test(await page.textContent('#nav')) && /Samaan/.test(await page.textContent('#nav')), 'Hinglish restored');
  ok(errors.length === 0, 'no errors ' + errors.join('|'));
  await b.close(); console.log(fail ? `\n${fail} FAILED` : '\nE2E3 PASSED'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
