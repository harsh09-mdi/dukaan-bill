// Zero-dependency server: serves the app + optional cloud backup API.
//   node server.js            -> http://localhost:8080
//   PORT=3000 node server.js
// Backup: PUT/GET /api/backup with header x-shop-key (>=16 chars). One JSON file per key in ./data/.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(ROOT, 'data');
const PORT = process.env.PORT || 8080;
const MAX = 25 * 1024 * 1024;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const BLOCK = new Set(['data', 'tests', 'node_modules', '.git']);

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'x-shop-key, content-type', 'access-control-allow-methods': 'GET, PUT, OPTIONS' };
const file = (key) => path.join(DATA, crypto.createHash('sha256').update(key).digest('hex') + '.json');

async function api(req, res) {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const key = String(req.headers['x-shop-key'] || '');
  if (key.length < 16) { res.writeHead(401, cors); return res.end('key too short'); }
  await fs.mkdir(DATA, { recursive: true });
  if (req.method === 'GET') {
    try { const b = await fs.readFile(file(key)); res.writeHead(200, { ...cors, 'content-type': 'application/json' }); return res.end(b); }
    catch { res.writeHead(404, cors); return res.end('no backup'); }
  }
  if (req.method === 'PUT') {
    const chunks = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > MAX) { res.writeHead(413, cors); return res.end('too large'); } chunks.push(c); }
    const body = Buffer.concat(chunks);
    try { const d = JSON.parse(body.toString('utf8')); if (!Array.isArray(d.items) || !d.shop) throw 0; } catch { res.writeHead(400, cors); return res.end('bad backup'); }
    const f = file(key); await fs.writeFile(f + '.tmp', body); await fs.rename(f + '.tmp', f);
    res.writeHead(200, cors); return res.end('ok');
  }
  res.writeHead(405, cors); res.end();
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/backup') return await api(req, res);
    let p = decodeURIComponent(url.pathname); if (p.endsWith('/')) p += 'index.html';
    const rel = path.normalize(p).replace(/^([/\\])+/, '');
    if (rel.split(/[/\\]/).some(s => BLOCK.has(s) || s.startsWith('.')) || rel.startsWith('..')) { res.writeHead(404); return res.end('not found'); }
    const full = path.join(ROOT, rel);
    const buf = await fs.readFile(full);
    res.writeHead(200, { 'content-type': TYPES[path.extname(full)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(buf);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(PORT, () => console.log(`Dukaan Bill chal raha hai: http://localhost:${PORT}`));
