'use strict';
/* Lưu trữ: mọi thay đổi ghi vào máy trước, xếp hàng chờ, có mạng thì đẩy lên Google Sheet.
   Ảnh nằm trong IndexedDB cho tới khi lên được Drive. */

const LS = {
  get(k, d) { try { const v = localStorage.getItem('mkl.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mkl.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem('mkl.' + k); } catch (e) { /* bỏ qua */ } },
};
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));

// ---------- Ngày ----------
const pad = (n) => String(n).padStart(2, '0');
const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = toDate(k); d.setDate(d.getDate() + n); return dkey(d); };
const NIGHT_HOURS = 3; // trước 3 giờ sáng vẫn tính là ngày hôm trước, để check-in tối muộn không rơi sang hôm sau
const today = () => { const d = new Date(); d.setHours(d.getHours() - NIGHT_HOURS); return dkey(d); };
const canEdit = (k) => k <= today(); // mọi ngày cũ đều sửa được, chỉ ngày mai trở đi là chưa

// ---------- Dữ liệu ----------
const T_DAY = 'Ngày', T_ENTRY = 'Ghi chép', T_PHOTO = 'Ảnh', T_JOURNAL = 'Nhật ký', T_PLAN = 'Kế hoạch', T_TL = 'Timeline';
const DB = { [T_DAY]: [], [T_ENTRY]: [], [T_PHOTO]: [], [T_JOURNAL]: [], [T_PLAN]: [], [T_TL]: [] };
const META = Object.assign({ sheetUrl: '', folderUrl: '', lastSync: '' }, LS.get('meta', {}));
let QUEUE = LS.get('queue', []);

function applyData(d) { for (const t of Object.keys(DB)) if (d[t]) DB[t] = d[t].filter((r) => r.id && (t === T_DAY || r.date)); }
applyData(LS.get('data', {}));

function persist() {
  const okQueue = LS.set('queue', QUEUE);
  if (!LS.set('data', DB)) { // đầy bộ nhớ: chỉ giữ 120 ngày gần nhất trên máy, bản đủ vẫn ở Sheet
    LS.del('data');
    const from = addDays(today(), -120), cut = {};
    for (const t of Object.keys(DB)) cut[t] = DB[t].filter((r) => (r.date || r.id) >= from || r.state === 'Chờ');
    LS.set('data', cut);
    if (!okQueue) LS.set('queue', QUEUE);
  }
  LS.set('meta', META);
}
const localISO = (d) => `${dkey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const takenOf = (p) => p.takenAt || (p.createdAt ? localISO(new Date(p.createdAt)) : '');
const day = (k) => DB[T_DAY].find((d) => d.id === k) || { id: k };
const entries = (k) => DB[T_ENTRY].filter((e) => e.date === k).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));

function localUpsert(table, row) {
  const cur = DB[table].find((r) => r.id === row.id);
  if (cur) Object.assign(cur, row); else DB[table].push({ ...row });
}
/** row chỉ cần chứa id và các trường thay đổi */
function save(table, row) {
  row = { ...row, updatedAt: new Date().toISOString() };
  localUpsert(table, row);
  QUEUE.push({ t: 'upsert', table, row });
  persist(); scheduleFlush();
}
function remove(table, id) {
  DB[table] = DB[table].filter((r) => r.id !== id);
  QUEUE.push({ t: 'delete', table, id });
  persist(); scheduleFlush();
}

// ---------- Ảnh trên máy ----------
const idb = new Promise((ok) => {
  try {
    const r = indexedDB.open('midklife', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => ok(null);
  } catch (e) { ok(null); }
});
async function photoStore(mode, fn) {
  const db = await idb;
  if (!db) throw new Error('Trình duyệt không cho lưu ảnh trên máy');
  return new Promise((ok, no) => {
    const tx = db.transaction('photos', mode), rq = fn(tx.objectStore('photos'));
    tx.oncomplete = () => ok(rq.result); tx.onerror = tx.onabort = () => no(tx.error || new Error('Không lưu được ảnh'));
  });
}
const PENDING = new Map(); // ảnh chưa lên Drive: id -> thông tin ảnh, không gồm nội dung ảnh
async function loadPending() {
  const all = await photoStore('readonly', (s) => s.getAll()).catch(() => []);
  const old = addDays(today(), -60);
  for (const p of all) {
    if (p.pending) { const { blob, pending, ...info } = p; PENDING.set(p.id, info); }
    else if (p.date < old) photoStore('readwrite', (s) => s.delete(p.id)).catch(() => {});
  }
}
const photos = (k) => [...DB[T_PHOTO].filter((p) => p.date === k && !PENDING.has(p.id)), ...[...PENDING.values()].filter((p) => p.date === k)]
  .sort((a, b) => (takenOf(a) < takenOf(b) ? -1 : 1));

/** Giờ chụp và tọa độ ghi sẵn trong ảnh (EXIF). Trả về { takenAt, gps }, thiếu thì để '' */
async function readExif(file) {
  const out = { takenAt: '', gps: '' };
  try {
    const u = new Uint8Array(await file.slice(0, 1 << 20).arrayBuffer());
    let at = -1; // tìm "Exif\0\0" rồi tới phần đầu TIFF
    for (let i = 0; i < u.length - 16; i++) if (u[i] === 69 && u[i + 1] === 120 && u[i + 2] === 105 && u[i + 3] === 102 && !u[i + 4] && !u[i + 5] && (u[i + 6] === 73 || u[i + 6] === 77) && u[i + 6] === u[i + 7]) { at = i + 6; break; }
    if (at < 0) return out;
    const v = new DataView(u.buffer, at), le = u[at] === 73, n16 = (o) => v.getUint16(o, le), n32 = (o) => v.getUint32(o, le);
    const tags = (o) => { const m = {}; if (o) for (let i = 0, n = n16(o); i < n; i++) { const e = o + 2 + i * 12; m[n16(e)] = e; } return m; };
    const text = (e) => { const n = n32(e + 4), o = n > 4 ? n32(e + 8) : e + 8; return Array.from({ length: n }, (_, i) => String.fromCharCode(v.getUint8(o + i))).join('').replace(/\0.*$/, ''); };
    const deg = (e) => { const o = n32(e + 8), r = (i) => n32(o + i * 8) / (n32(o + i * 8 + 4) || 1); return r(0) + r(1) / 60 + r(2) / 3600; };
    const root = tags(n32(4)), ex = root[0x8769] ? tags(n32(root[0x8769] + 8)) : {}, g = root[0x8825] ? tags(n32(root[0x8825] + 8)) : {};
    const t = ex[0x9003] || ex[0x9004] || root[0x0132], m = t && /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(text(t));
    if (m && +m[1] > 1970) out.takenAt = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
    if (g[2] && g[4]) {
      const la = deg(g[2]) * (g[1] && text(g[1]) === 'S' ? -1 : 1), lo = deg(g[4]) * (g[3] && text(g[3]) === 'W' ? -1 : 1);
      if ((la || lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180) out.gps = `${la.toFixed(6)},${lo.toFixed(6)}`;
    }
  } catch (e) { /* ảnh có EXIF hỏng: dùng những gì đọc được */ }
  return out;
}
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.82));
    if (!blob) throw new Error('Không đọc được ảnh');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}
async function addPhoto(date, file) {
  const info = await readExif(file), blob = await shrink(file), p = { id: uid(), date, createdAt: new Date().toISOString(), place: '', ...info };
  if (!p.takenAt) p.takenAt = localISO(new Date(Math.min(file.lastModified || Date.now(), Date.now())));
  await photoStore('readwrite', (s) => s.put({ ...p, blob, pending: true }));
  PENDING.set(p.id, p); URLS.set(p.id, URL.createObjectURL(blob));
  scheduleFlush(); return p.id;
}
/** Sửa giờ chụp, vị trí, tọa độ */
async function editPhoto(id, patch) {
  const p = PENDING.get(id);
  if (!p) return save(T_PHOTO, { id, ...patch });
  Object.assign(p, patch);
  const rec = await photoStore('readonly', (s) => s.get(id));
  if (rec) await photoStore('readwrite', (s) => s.put({ ...rec, ...patch }));
}
async function removePhoto(id) {
  const waiting = PENDING.delete(id);
  await photoStore('readwrite', (s) => s.delete(id)).catch(() => {});
  if (!waiting || uploading === id) remove(T_PHOTO, id);
}
const URLS = new Map(), loading = new Map();
let chain = Promise.resolve();
/** Địa chỉ để hiện ảnh: lấy trong máy trước, không có thì tải từ Drive (lần lượt từng ảnh) */
function photoURL(id) {
  if (URLS.has(id)) return Promise.resolve(URLS.get(id));
  if (loading.has(id)) return loading.get(id);
  const job = (async () => {
    const hit = await photoStore('readonly', (s) => s.get(id)).catch(() => null);
    let blob = hit && hit.blob;
    if (!blob) {
      const get = chain.then(() => api('photo.get', { id }, 60000)); chain = get.catch(() => {});
      const r = await get;
      if (!r.ok) throw new Error(r.error);
      blob = new Blob([Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
      const row = DB[T_PHOTO].find((p) => p.id === id);
      if (row) photoStore('readwrite', (s) => s.put({ id, date: row.date, createdAt: row.createdAt, blob })).catch(() => {});
    }
    const u = URL.createObjectURL(blob); URLS.set(id, u); return u;
  })().finally(() => loading.delete(id));
  loading.set(id, job);
  return job;
}
const toBase64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

// ---------- API ----------
class AuthError extends Error {}
async function api(action, payload = {}, ms = 30000) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(API_URL, {
      method: 'POST', redirect: 'follow', signal: ctrl.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // text/plain để không bị chặn CORS
      body: JSON.stringify({ action, token: LS.get('token', ''), ...payload }),
    });
    const j = await res.json();
    if (j.auth === false) throw new AuthError(j.error);
    return j;
  } catch (e) {
    if (e instanceof AuthError) throw e;
    throw new Error(navigator.onLine ? 'Chưa kết nối được máy chủ' : 'Đang mất mạng');
  } finally { clearTimeout(timer); }
}

// ---------- Đồng bộ ----------
const SYNC = { busy: false, error: '' };
const hooks = { sync() {}, data() {}, auth() {} }; // app.js gán
const waiting = () => QUEUE.length + PENDING.size;
let timer = null, uploading = '';
function scheduleFlush(ms = 500) { clearTimeout(timer); timer = setTimeout(() => syncNow(false), ms); hooks.sync(); }

async function pushAll() {
  while (QUEUE.length) {
    const ops = QUEUE.slice(0, 200), r = await api('sync', { ops }, 60000);
    if (!r.ok) throw new Error(r.error || 'Lỗi đồng bộ');
    QUEUE.splice(0, ops.length); persist();
  }
  for (const id of [...PENDING.keys()]) {
    const p = await photoStore('readonly', (s) => s.get(id));
    if (!p) { PENDING.delete(id); continue; }
    uploading = id;
    const r = await api('photo.add', { id, date: p.date, createdAt: p.createdAt, takenAt: p.takenAt, place: p.place, gps: p.gps, data: await toBase64(p.blob) }, 120000).finally(() => { uploading = ''; });
    if (!r.ok) throw new Error(r.error || 'Không gửi được ảnh');
    if (!PENDING.has(id)) continue; // đã xóa trong lúc đang gửi
    const now = PENDING.get(id), late = Object.fromEntries(['takenAt', 'place', 'gps'].filter((f) => (now[f] || '') !== (p[f] || '')).map((f) => [f, now[f]]));
    localUpsert(T_PHOTO, r.row); PENDING.delete(id); persist();
    if (Object.keys(late).length) save(T_PHOTO, { id, ...late }); // vừa sửa trong lúc ảnh đang gửi
    await photoStore('readwrite', (s) => s.put({ ...p, pending: false })).catch(() => {});
    hooks.sync();
  }
}
/** Đẩy thay đổi lên; pull = true thì tải thêm bản mới nhất từ Sheet */
async function syncNow(pull = true) {
  if (SYNC.busy) { SYNC.again = SYNC.again || pull; return; }
  if (!LS.get('token', '')) return;
  if (!navigator.onLine) { SYNC.error = ''; hooks.sync(); return; }
  if (!pull && !waiting()) return;
  SYNC.busy = true; SYNC.error = ''; clearTimeout(timer); hooks.sync();
  try {
    await pushAll();
    if (pull) {
      const r = await api('bootstrap', {}, 60000);
      if (!r.ok) throw new Error(r.error);
      if (!QUEUE.length) { applyData(r.data); Object.assign(META, { sheetUrl: r.sheetUrl, folderUrl: r.folderUrl }); hooks.data(); }
    }
    META.lastSync = new Date().toISOString(); persist();
  } catch (e) {
    SYNC.error = e.message;
    if (e instanceof AuthError) hooks.auth(); else timer = setTimeout(() => syncNow(false), 30000);
  } finally {
    SYNC.busy = false; hooks.sync();
    const again = SYNC.again; SYNC.again = false;
    if (!SYNC.error && (again || waiting())) syncNow(!!again);
  }
}

// ---------- PIN trên máy (mở khóa được cả khi mất mạng) ----------
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function rememberPin(pin) { const salt = uid(); LS.set('pin', { salt, hash: await sha(salt + pin) }); LS.del('fails'); }
/** Trả về '' nếu mở được, ngược lại là câu báo lỗi */
async function unlock(pin) {
  const local = LS.get('pin', null);
  if (local) {
    const f = LS.get('fails', { n: 0, until: 0 });
    if (f.until > Date.now()) return `Nhập sai quá nhiều lần. Thử lại sau ${Math.ceil((f.until - Date.now()) / 60000)} phút.`;
    if (local.hash === await sha(local.salt + pin)) {
      LS.del('fails');
      const exp = Number(String(LS.get('token', '')).split('.')[0]) || 0;
      if (exp < Date.now() + 7 * 864e5) api('login', { pin }).then((r) => { if (r.ok) { LS.set('token', r.token); syncNow(); } }).catch(() => {});
      return '';
    }
    if (!navigator.onLine) {
      const n = f.n + 1;
      LS.set('fails', n >= 5 ? { n: 0, until: Date.now() + 15 * 60000 } : { n, until: 0 });
      return n >= 5 ? 'Sai 5 lần. Khóa 15 phút.' : `Sai mã PIN (còn ${5 - n} lần thử)`;
    }
  }
  try { // máy mới, hoặc PIN vừa đổi ở máy khác: hỏi máy chủ
    const r = await api('login', { pin });
    if (!r.ok) return r.error;
    LS.set('token', r.token); await rememberPin(pin); return '';
  } catch (e) { return e.message; }
}
async function forgetDevice() {
  Object.keys(localStorage).filter((k) => k.startsWith('mkl.')).forEach((k) => localStorage.removeItem(k));
  await photoStore('readwrite', (s) => s.clear()).catch(() => {});
}
