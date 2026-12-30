# Dukaan Bill – Bolo, Bill Banao 🎙️🧾

Chote dukandaaron ke liye voice se bill banane wala offline-first mobile web app (PWA).
Koi framework ya build step nahi – sasta Android phone par bhi chalta hai.

## Chalane ka tarika

```bash
node server.js            # http://localhost:8080  (Node 18+)
```
Phone par chalane ke liye server ko kisi HTTPS host par rakho (mic aur "Install app" ke liye HTTPS zaroori hai), phir Chrome mein kholo → menu → **Add to Home screen**.
Ek baar khulne ke baad app internet ke bina bhi chalta hai.

## Features

| Zaroorat | Kahan hai |
|---|---|
| Voice se bill (Hindi / Hinglish / English, Devanagari bhi) | `js/parser.js`, `js/voice.js` |
| Item, matra, rate, customer, udhaar, discount, payment mode voice se | parser |
| **Jo item list mein nahi hai wo bhi bill mein**: "2 kilo singhara 40 rupaye kilo" (item+rate bolo) - bill banta hai aur item Samaan mein save ho jata hai | parser + `createBill` |
| 155 parchuni items (anaaj, daal, masale, tel-ghee, packaged, sabzi, dry fruit, safai, puja, stationery) + category filter | `js/seed.js` |
| Voice se sawaal ("aaj kitni bikri hui?", "Sharma ji ka udhaar?") + bolkar jawab | `js/answers.js` |
| Bill edit (tap), +/− matra, galat item badalna (agli baar yaad rakhta hai) | Bill screen |
| GST: 0/5/12/18/28/40%, CGST+SGST / IGST, HSN, GSTIN, inclusive/exclusive, composition dealer | `js/calc.js` |
| Bill par **bill-specific UPI QR** (amount fixed, unique ref) + PAID stamp | `js/upi.js`, `js/receipt.js` |
| WhatsApp / SMS / Print (58 & 80mm thermal) / PDF / Share | receipt sheet |
| **Bill par mobile number daalo → SMS / WhatsApp ek tap mein** (number + poora bill bhara hua) | `js/views/shared.js` |
| **Bank / UPI accounts** (kai account, default, bill par chunna, test QR, bill par bank details) | `js/accounts.js`, `js/views/accounts.js` |
| **App ki bhasha**: Hinglish / English / हिन्दी (Settings → App ki bhasha) | `js/i18n.js`, `js/i18n/*.js` |
| Udhaar khata, FIFO payment, WhatsApp reminder, special customer rates | `js/views/khata.js` |
| Item master, stock, kam-stock alert, order list (WhatsApp), barcode scan, photo | `js/views/items.js` |
| Cash / UPI / Card / split / udhaar / baad mein QR | checkout |
| Discount (₹ / %) | bill screen |
| Reports: bikri, munafa, GST, best/slow items, customer-wise, kharche | `js/views/reports.js` |
| GSTR-1 style invoice CSV, HSN summary CSV (CA ke liye) | reports |
| Smart suggestions: customer ke usual items, rate suggest, reorder | `js/service.js` |
| Suppliers + kharid bills (voice se bhi), supplier ka hisaab | `js/views/more.js` |
| Kharche, purane bills, bill cancel (stock wapas) | Aur menu |
| Staff login + PIN, permissions (staff ko report/settings nahi) | `js/app.js` |
| Offline mode (service worker + local storage) | `sw.js`, `js/store.js` |
| Backup file + optional cloud backup (apna server) | `js/sync.js`, `server.js` |
| Free (50 bills/mahina) / Pro plan gate | `js/service.js` |

## Voice kaise kaam karta hai
Browser ki Web Speech API (Chrome Android sabse achha). Mic **dabake rakho** (push-to-talk) ya **ek baar tap** karke bolo, dobara tap se roko.
Shor ke liye: recogniser ke 3 alternatives mein se wo chuna jata hai jo sabse zyada items samajhta hai, aur total bolkar confirm hota hai.
Internet na ho ya mic na chale to text box mein wahi vakya likh sakte ho.

## Zaroori sachchai (limits)
- **Bill bhejna**: browser chupke se SMS/WhatsApp nahi bhej sakta. Number daal kar dabane par messaging app number + poore bill ke saath khulti hai, aapko bas **Send** dabana hota hai. Bina Send dabaye apne aap bhejne ke liye WhatsApp Business API / SMS gateway chahiye.
- **Bank account wala QR experimental hai**: `account@IFSC.ifsc.npci` kuch UPI apps mein nahi chalta. UPI ID wala QR sabse pakka hai - account jodne ke baad "₹1 ka test QR" se check karo.
- **App ki bhasha** abhi Hinglish, English, Hindi. Item ke naam, customer ke naam aur bill ki "Rupees ... only" line translate nahi hoti. Nayi bhasha jodne ke liye `js/i18n/hi.js` jaisi ek file banao aur `js/i18n/packs.js` mein jod do (`node tests/i18n-crawl.cjs` batata hai ki kya translate hona baaki hai). App ki bhasha aur voice ki boli alag settings hain.
- **UPI QR "one-time" hai is matlab mein ki har bill ka alag amount + reference hota hai.** Bina payment gateway ke UPI app app ko "paid" nahi batata – dukandaar "Payment mil gaya" khud dabata hai. Auto-confirmation ke liye Razorpay/Cashfree jaisa gateway jodna hoga.
- Voice recognition Google ke servers par hoti hai, isliye **voice ke liye internet chahiye**. Baaki sab offline.
- Regional bhasha (Punjabi, Marathi…) sunne tak chalti hai, par number-words aur item-parsing Hindi/Hinglish/English ke liye tune hai.
- "Photo se item pehchanna (AI)" abhi nahi hai – photo sirf item par lagti hai. Mandi-rate auto-suggestion bhi nahi (iske liye data source chahiye).
- Data `localStorage` mein hai (~5MB, kuch hazaar bills). Badi dukaan ke liye IndexedDB/server database agla step hai.
- Pro plan code check demo-level hai (`PRO-XXXX`); asli billing ke liye backend chahiye.
- Seed items ke GST rate **sirf namoona** hain – CA se confirm karke Samaan mein sahi karo.
- PIN sirf phone par lock hai, server-level security nahi.

## Tests
```bash
node tests/parser.test.mjs && node tests/service.test.mjs && node tests/voice.test.mjs && node tests/accounts.test.mjs
node server.js &   # phir
NODE_PATH=$(npm root -g) node tests/e2e.cjs && NODE_PATH=$(npm root -g) node tests/e2e2.cjs && NODE_PATH=$(npm root -g) node tests/e2e3.cjs   # Playwright
```

## Agle kadam
Cloud sync (multi-device), payment gateway, IndexedDB, printer ke liye Bluetooth ESC/POS, AI se item photo pehchaan, WhatsApp Business API se auto-bill.
