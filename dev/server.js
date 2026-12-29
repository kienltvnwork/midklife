// Máy chủ thử trên máy: phục vụ web và chạy đúng backend/Code.js với Google Sheet/Drive giả lập trong bộ nhớ.
// Chạy: node dev/server.js  → http://localhost:5180
//   --demo  thêm dữ liệu mẫu    --ai  gọi Claude thật (hỏi API key, chỉ giữ trong bộ nhớ)
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const PORT = Number(process.env.PORT) || 5180;
const { execFileSync } = require('child_process'), demo = require('./demo.js');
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
    raw: s, getLastRow: () => s.rows.length, getLastColumn: () => Math.max(0, ...s.rows.map((r) => r.length)), getMaxRows: () => s.max, insertRowsAfter: (_, n) => { s.max += n; },
    deleteRow: (r) => { s.rows.splice(r - 1, 1); s.max--; }, setFrozenRows() {}, getRange: (r, c, nr = 1, nc = 1) => range(s, r, c, nr, nc) }; };
  const ss = { getId: () => 'demo', getUrl: () => 'https://docs.google.com/', setSpreadsheetTimeZone() {},
    getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = sheet(n)), deleteSheet() {} };
  const folder = (name) => { const id = crypto.randomUUID(), kids = {}; return (folders[id] = {
    getId: () => id, getFoldersByName: (n) => ({ hasNext: () => !!kids[n], next: () => kids[n] }), createFolder: (n) => (kids[n] = folder(n)),
    createFile: (blob) => { const fid = crypto.randomUUID(); return (files[fid] = { getId: () => fid, getUrl: () => 'https://drive.google.com/', getBlob: () => blob, trashed: false, setTrashed(v) { this.trashed = v; } }); } }); };
  // Claude giả lập: chia câu theo vài từ khóa, chỉ để thử giao diện
  const ai = { last: null, reply: null, live: false };
  const realClaude = (url, o) => { // Apps Script gọi đồng bộ nên dùng curl; key đi qua stdin, không lộ trong danh sách tiến trình
    const q = (v) => '"' + String(v).replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\n') + '"';
    const cfg = [['url', url], ['header', 'content-type: application/json'], ...Object.entries(o.headers).map(([k, v]) => ['header', k + ': ' + v]), ['data-raw', o.payload], ['write-out', '\n%{http_code}']];
    const out = execFileSync('curl', ['-sS', '--max-time', '90', '-K', '-'], { input: cfg.map(([k, v]) => k + ' = ' + q(v)).join('\n'), encoding: 'utf8', maxBuffer: 1e7 }), i = out.lastIndexOf('\n');
    const text = out.slice(0, i), code = Number(out.slice(i + 1));
    try { console.log('Claude', code, JSON.stringify(JSON.parse(text).usage || {})); } catch (e) { /* bỏ qua */ }
    return { getResponseCode: () => code, getContentText: () => text };
  };
  const fakeClaude = (body) => {
    const raw = body.messages[0].content.replace(/^[^]*<nhat_ky>|<\/nhat_ky>[^]*$/g, '');
    if (raw.trim() === demo.RAW) return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(demo.SAMPLE) }] };
    const g = { main: [], side: [], plus: [], minus: [], lesson: [] };
    raw.split(/[.\n]+/).map((x) => x.trim()).filter(Boolean).forEach((x) => g[/bài học|lần sau|rút ra/i.test(x) ? 'lesson' : /lướt|trì hoãn|chưa|muộn/i.test(x) ? 'minus' : /vui|tốt|xong/i.test(x) ? 'plus' : /họp|làm|quay|tập|học/i.test(x) ? 'main' : 'side'].push(x));
    const cut = (n, w) => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.slice(0, n).map((x) => x.split(' ').slice(0, w).join(' '))]));
    return { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify({ short: cut(1, 7), medium: cut(3, 14), full: cut(99, 99) }) }] };
  };
  const ctx = {
    Maps: { newGeocoder: () => ({ setLanguage() { return this; }, reverseGeocode: (a, b) => { if (a === 0) throw new Error('hết lượt'); return { results: [{ types: ['plus_code'], formatted_address: '2VHV+XX' }, { types: ['street_address'], formatted_address: '1 Đinh Tiên Hoàng, Hoàn Kiếm, Hà Nội 100000, Việt Nam' }] }; } }) },
    UrlFetchApp: { fetch: (url, o) => { ai.last = { url, headers: o.headers, body: JSON.parse(o.payload) }; if (ai.live) return realClaude(url, o); const r = ai.reply || { code: 200, body: fakeClaude(ai.last.body) }; return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.body) }; } },
    console, Date, Math, JSON,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, setProperties: (o) => Object.assign(props, o) }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss, flush() {} },
    DriveApp: { createFolder: folder, getFolderById: (i) => folders[i], getFileById: (i) => { if (!files[i]) throw new Error('404'); return files[i]; } },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, getUuid: () => crypto.randomUUID(), sleep() {},
      computeDigest: (_, s) => crypto.createHash('sha256').update(s).digest(), computeHmacSha256Signature: (s, k) => crypto.createHmac('sha256', k).update(s).digest(),
      base64Encode: (b) => Buffer.from(b).toString('base64'), base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64Decode: (s) => Buffer.from(s, 'base64'), newBlob: (bytes, type, name) => ({ getBytes: () => bytes, name }),
      formatDate: (d) => d.toISOString().slice(0, 10),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'backend/Code.js'), 'utf8'), ctx);
  return { ctx, props, sheets, files, ai, call: (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).t) };
}
module.exports = { makeBackend };

const askKey = () => new Promise((ok) => {
  const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl.question('Dán API key của Claude rồi bấm Enter (chữ không hiện ra): ', (v) => { rl.close(); console.log(); ok(v.trim()); });
  rl._writeToOutput = () => {};
});
if (require.main === module) (async () => {
  const be = makeBackend(); be.ctx.setup(); be.props.ANTHROPIC_API_KEY = 'gia-lap';
  if (process.argv.includes('--demo')) demo.seed(be);
  if (process.argv.includes('--ai')) { be.props.ANTHROPIC_API_KEY = await askKey(); be.ai.live = true; }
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
  }).listen(PORT, '127.0.0.1', () => console.log('http://localhost:' + PORT));
})();
