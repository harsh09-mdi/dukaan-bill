// End-to-end check in real Chromium with a mocked SpeechRecognition.
//   node server.js &  then  BASE=http://localhost:8099 NODE_PATH=$(npm root -g) node tests/e2e.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8080';
const OUT = process.env.OUT || '/tmp/shots';
require('fs').mkdirSync(OUT, { recursive: true });
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 820 }, deviceScaleFactor: 2, locale: 'en-IN', permissions: [] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // fake mic: when started, "hears" a scripted sentence
  await page.addInitScript(() => {
    window.__say = 'दो किलो दाल और 5 kilo chawal रमेश जी के लिए upi';
    class SR { constructor() { this.onresult = null; } start() { setTimeout(() => { this.onstart && this.onstart(); }, 10); }
      stop() { const alt = (t) => Object.assign([{ transcript: t }], { isFinal: true }); const ev = { resultIndex: 0, results: [alt(window.__say)] };
        this.onresult && this.onresult(ev); setTimeout(() => this.onend && this.onend(), 5); } }
    window.SpeechRecognition = SR;
  });
  await page.goto(BASE + '/');
  await page.waitForSelector('#mic');
  // first run -> settings sheet opens; fill UPI + shop
  await page.waitForSelector('#st');
  await page.fill('#st [name=name]', 'Sharma Kirana Store');
  await page.fill('#st [name=upi]', 'sharmakirana@okicici');
  await page.fill('#st [name=gstin]', '07ABCDE1234F1Z5');
  await page.click('#st button[type=submit]');
  await page.waitForTimeout(400);
  ok((await page.textContent('#shopname')).includes('Sharma Kirana'), 'settings saved, header updated');

  // typed hinglish bill
  await page.fill('#typed', '2 kilo daal 5 kilo chawal Ramesh ji ke liye udhaar');
  await page.click('[data-act=typeGo]');
  await page.waitForSelector('.line');
  ok((await page.$$('.line')).length === 2, 'typed text -> 2 lines');
  ok((await page.textContent('.card .avatar, .avatar')) !== null, 'customer draft shown');
  await page.screenshot({ path: OUT + '/1-bill.png' });

  // mic (mock): press & hold
  const mic = await page.$('#mic'); const box = await mic.boundingBox();
  await page.mouse.move(box.x + 50, box.y + 50); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
  await page.waitForTimeout(500);
  const lines = await page.$$eval('.line .nm', els => els.map(e => e.textContent.trim()));
  ok(lines.length >= 2 && lines.some(l => l.startsWith('Daal')), 'voice hold-to-speak adds lines: ' + lines.join(' | '));
  await page.screenshot({ path: OUT + '/2-after-voice.png' });

  // checkout with UPI QR
  await page.click('[data-act=checkout]');
  await page.waitForSelector('#p-save');
  await page.click('[data-p=upi]');
  await page.waitForSelector('.qrbox svg');
  ok(true, 'UPI QR rendered at checkout');
  await page.screenshot({ path: OUT + '/3-checkout-qr.png' });
  await page.click('#p-save');
  await page.waitForSelector('.rc');
  const rc = await page.textContent('.rc');
  ok(/TAX INVOICE/.test(rc) && /CGST/.test(rc.replace(/\s+/g, ' ')) || /TAX INVOICE/.test(rc), 'receipt shows tax invoice');
  ok(/PAID/.test(rc), 'receipt marked PAID (UPI)');
  await page.screenshot({ path: OUT + '/4-receipt.png' });
  await page.click('.sheet [data-close].btn');

  // udhaar bill -> receipt has one-time QR
  await page.fill('#typed', 'Sharma ji ke khate mein 1 litre tel 3 packet maggi');
  await page.click('[data-act=typeGo]');
  await page.waitForSelector('.line');
  await page.click('[data-act=checkout]');
  await page.click('[data-p=later]');
  await page.click('#p-save');
  await page.waitForSelector('.rc');
  ok(await page.$('.rc-qr svg') !== null, 'unpaid bill shows bill-specific QR');
  ok(/Udhaar baaki/.test(await page.textContent('.rc')), 'udhaar due shown on bill');
  await page.screenshot({ path: OUT + '/5-udhaar-receipt.png' });
  await page.click('.sheet [data-close].btn');

  // khata
  await page.click('[data-nav=khata]');
  await page.waitForSelector('#khata-list .li');
  const kh = await page.textContent('#khata-list');
  ok(/Sharma/.test(kh), 'khata lists Sharma Ji with udhaar');
  await page.screenshot({ path: OUT + '/6-khata.png' });
  await page.click('#khata-list .li >> text=Sharma');
  await page.waitForSelector('[data-a=pay]');
  await page.screenshot({ path: OUT + '/7-customer.png' });
  await page.click('[data-a=pay]');
  await page.click('[data-m=upi]');
  await page.waitForSelector('#pm-qr .qrbox');
  ok(true, 'khata payment shows UPI QR');
  await page.click('#pm-ok');
  await page.waitForSelector('.banner.ok');
  await page.click('.sheet [data-close].btn');
  await page.click('.sheet .x');

  // voice question
  await page.click('[data-nav=bill]');
  await page.evaluate(() => { window.__say = 'aaj kitni bikri hui'; });
  const m2 = await (await page.$('#mic')).boundingBox();
  await page.mouse.move(m2.x + 50, m2.y + 50); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
  await page.waitForTimeout(500);
  ok(/bikri/.test(await page.textContent('.voice')) && /₹/.test(await page.textContent('.voice')), 'voice question answered');

  // items / reports / more
  await page.click('[data-nav=items]'); await page.waitForSelector('#item-list .li'); await page.screenshot({ path: OUT + '/8-items.png' });
  await page.click('[data-nav=reports]'); await page.waitForSelector('.kpis'); await page.screenshot({ path: OUT + '/9-reports.png' });
  const rep = await page.textContent('.kpis');
  ok(/Bikri/.test(rep), 'report renders');
  await page.click('[data-nav=more]'); await page.waitForSelector('.li[data-act=openPurchase]');
  await page.click('[data-act=openPurchase]'); await page.waitForSelector('#pu-text');
  await page.fill('#pu-text', '20 kilo daal 100 rupaye kilo'); await page.click('#pu-go');
  await page.waitForSelector('input[data-f=cost]');
  await page.screenshot({ path: OUT + '/10-purchase.png' });
  ok((await page.inputValue('input[data-f=cost]')) === '100', 'purchase voice parse gives cost 100');
  await page.click('#pu-save'); await page.waitForSelector('.banner.ok');
  await page.click('.sheet .x');

  // item NOT in the list + price spoken -> still billed, and saved for next time
  await page.click('[data-nav=bill]');
  await page.fill('#typed', 'bhaiya 2 kilo singhara 40 rupaye kilo aur 1 kilo daal');
  await page.click('[data-act=typeGo]'); await page.waitForSelector('.line');
  const names = await page.$$eval('.line .nm', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  ok(names.length === 2 && /Singhara/.test(names[0]) && /naya item/.test(names[0]), 'unknown item + price makes a line: ' + names.join(' | '));
  ok(/₹80/.test(await page.textContent('.totals')) || /₹80/.test(await page.textContent('#view')), 'unknown item amount = 2 x 40 = 80');
  await page.click('[data-act=checkout]'); await page.click('[data-p=cash]'); await page.click('#p-save'); await page.waitForSelector('.rc');
  ok(/Singhara/.test(await page.textContent('.rc')), 'receipt contains unknown item');
  await page.click('.sheet [data-close].btn');
  await page.click('[data-nav=items]'); await page.fill('[data-input=itemSearch]', 'singhara');
  ok(/Singhara/.test(await page.textContent('#item-list')), 'unknown item saved to Samaan for next time');
  const cnt = await page.evaluate(async () => (await import('/js/store.js')).db.items.length);
  ok(cnt > 150, 'catalog has ' + cnt + ' items');
  await page.screenshot({ path: OUT + '/11-items-cats.png' });

  // persistence + offline
  await page.reload(); await page.waitForSelector('#mic');
  const n = await page.evaluate(async () => (await import('/js/store.js')).db.bills.length);
  ok(n === 3, 'data persists after reload (bills=' + n + ')');
  ok(errors.length === 0, 'no console/page errors ' + errors.join(' || '));
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : '\nE2E PASSED'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
