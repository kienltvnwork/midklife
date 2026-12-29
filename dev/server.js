// Máy chủ thử trên máy: phục vụ web và chạy đúng backend/Code.js với Google Sheet/Drive giả lập trong bộ nhớ.
// Chạy: node dev/server.js  → http://localhost:5180
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');

function makeBackend() {
  const props = {}, sheets = {}, files = {}, folders = {};
  const range = (s, r, c, nr, nc) => {
    const o = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (s.rows[r - 1 + i] || [])[c - 1 + j] ?? '')),
      setValues(v) {
        if (v.length !== nr || v.some((x) => x.length !== nc)) throw new Error('Sai kích thước vùng');
        if (r - 1 + nr > s.max) throw new Error('Vượt quá số dòng');
        v.forEach((row, i) => { const at = r - 1 + i; while (s.rows.length <= at) s.rows.push([]); row.forEach((x, j) => {
          if (typeof x === 'string' && x[0] === '=') throw new Error('Công thức lọt vào Sheet');
          s.rows[at][c - 1 + j] = typeof x === 'string' && x[0] === "'" ? x.slice(1) : x; }); });
        return o;
      },
      setFontWeight: () => o, setBackground: () => o, setNumberFormats: () => o,
    };
    return o;
  };
  const sheet = (name) => { const s = { rows: [], max: 1000 }; return {
    raw: s, getLastRow: () => s.rows.length, getMaxRows: () => s.max, insertRowsAfter: (_, n) => { s.max += n; },
    deleteRow: (r) => { s.rows.splice(r - 1, 1); s.max--; }, setFrozenRows() {}, getRange: (r, c, nr = 1, nc = 1) => range(s, r, c, nr, nc) }; };
  const ss = { getId: () => 'demo', getUrl: () => 'https://docs.google.com/', setSpreadsheetTimeZone() {},
    getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = sheet(n)), deleteSheet() {} };
  const folder = (name) => { const id = crypto.randomUUID(), kids = {}; return (folders[id] = {
    getId: () => id, getFoldersByName: (n) => ({ hasNext: () => !!kids[n], next: () => kids[n] }), createFolder: (n) => (kids[n] = folder(n)),
    createFile: (blob) => { const fid = crypto.randomUUID(); return (files[fid] = { getId: () => fid, getUrl: () => 'https://drive.google.com/', getBlob: () => blob, trashed: false, setTrashed(v) { this.trashed = v; } }); } }); };
  const ctx = {
    console, Date, Math, JSON,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, setProperties: (o) => Object.assign(props, o) }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss, flush() {} },
    DriveApp: { createFolder: folder, getFolderById: (i) => folders[i], getFileById: (i) => { if (!files[i]) throw new Error('404'); return files[i]; } },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, getUuid: () => crypto.randomUUID(),
      computeDigest: (_, s) => crypto.createHash('sha256').update(s).digest(), computeHmacSha256Signature: (s, k) => crypto.createHmac('sha256', k).update(s).digest(),
      base64Encode: (b) => Buffer.from(b).toString('base64'), base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64Decode: (s) => Buffer.from(s, 'base64'), newBlob: (bytes, type, name) => ({ getBytes: () => bytes, name }),
      formatDate: (d) => d.toISOString().slice(0, 10),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'backend/Code.js'), 'utf8'), ctx);
  return { ctx, props, sheets, files, call: (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).t) };
}
module.exports = { makeBackend };

if (require.main === module) {
  const be = makeBackend(); be.ctx.setup();
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
  http.createServer((req, res) => {
    if (req.method === 'POST') {
      const parts = []; req.on('data', (c) => parts.push(c));
      req.on('end', () => { res.setHeader('Content-Type', 'application/json'); res.end(be.ctx.doPost({ postData: { contents: Buffer.concat(parts).toString() } }).t); });
      return;
    }
    const f = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', (TYPES[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store'); fs.createReadStream(f).pipe(res);
  }).listen(5180, '127.0.0.1', () => console.log('http://localhost:5180'));
}
