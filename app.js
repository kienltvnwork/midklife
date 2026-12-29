'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>'),
  book: svg('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'), gear: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  left: svg('<path d="m14 6-6 6 6 6"/>'), right: svg('<path d="m10 6 6 6-6 6"/>'), close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), cam: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  trash: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'), back: svg('<path d="M20 6H9l-6 6 6 6h11zM12 9.5l5 5M17 9.5l-5 5"/>'),
};
const KINDS = {
  'Điểm cộng': { c: 'plus', ask: 'Hôm nay bạn làm được gì?' },
  'Điểm trừ': { c: 'minus', ask: 'Điều gì chưa tốt, chưa làm được?' },
  'Lãng phí': { c: 'waste', ask: 'Vì sao lại thế? (không bắt buộc)' },
  'Bài học': { c: 'lesson', ask: 'Bạn rút ra điều gì?' },
  'Ghi nhanh': { c: 'note', ask: 'Đang nghĩ gì, đang làm gì?' },
};
const AREAS = ['Sức khỏe', 'Công việc', 'Học tập', 'Mối quan hệ', 'Tinh thần'];
const WASTES = ['Lướt điện thoại', 'Trì hoãn', 'Việc không nên làm', 'Khác'];
const ENERGY = ['Cạn kiệt', 'Mệt', 'Bình thường', 'Khỏe', 'Sung sức'];
const MINS = [15, 30, 60, 90, 120];

const st = { tab: 'today', date: today(), seenToday: today(), kind: '', area: '', q: '', limit: 14, locked: true };
const fmt = (k, o) => new Intl.DateTimeFormat('vi-VN', o).format(toDate(k));
const dayName = (k) => (k === today() ? 'Hôm nay' : k === addDays(today(), -1) ? 'Hôm qua' : fmt(k, { weekday: 'long' }));
const hm = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dur = (m) => (m < 60 ? `${m} phút` : `${Math.floor(m / 60)} giờ${m % 60 ? ' ' + (m % 60) : ''}`);
const wasted = (k) => entries(k).reduce((s, e) => s + (e.kind === 'Lãng phí' ? Number(e.minutes) || 0 : 0), 0);

let toastTimer, undo = null;
function toast(msg, undoFn) {
  undo = undoFn || null;
  $('#toast').innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-a="undo">Hoàn tác</button>' : ''}`;
  $('#toast').classList.add('on'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), undo ? 6000 : 2600);
}

// Nháp: chữ đang gõ được giữ lại nếu lỡ đóng bảng hoặc app bị tắt
const drafts = LS.get('drafts', {});
const setDraft = (k, v) => { if (v) drafts[k] = v; else delete drafts[k]; LS.set('drafts', drafts); };

/* ---------- Khung ---------- */
function syncLabel() {
  if (!navigator.onLine) return ['off', waiting() ? `Mất mạng, ${waiting()} mục chờ gửi` : 'Mất mạng'];
  if (SYNC.busy) return ['busy', 'Đang đồng bộ'];
  if (SYNC.error) return ['err', SYNC.error];
  return waiting() ? ['busy', `${waiting()} mục chờ gửi`] : ['ok', 'Đã lưu lên Sheet'];
}
function renderTop() {
  const [c, label] = syncLabel();
  $('#top').innerHTML = `<b class="brand">MidKLife</b><button class="sync ${c}" data-a="sync"><i></i>${esc(label)}</button>
    <button class="ico" data-a="settings" aria-label="Cài đặt">${IC.gear}</button>`;
}
function render() {
  renderTop();
  $('#tabs').innerHTML = `<button data-a="tab" data-v="today" ${st.tab === 'today' ? 'aria-current="page"' : ''}>${IC.sun}Hôm nay</button>
    <button class="fab" data-a="quick" aria-label="Ghi nhanh">${IC.plus}</button>
    <button data-a="tab" data-v="log" ${st.tab === 'log' ? 'aria-current="page"' : ''}>${IC.book}Nhật ký</button>`;
  $('#view').innerHTML = st.tab === 'today' ? viewToday() : viewLog();
  loadImages($('#view'));
}
function loadImages(root) {
  for (const img of $$('img[data-photo]', root)) {
    photoURL(img.dataset.photo).then((u) => { img.src = u; }).catch(() => { img.closest('button')?.classList.add('miss'); });
  }
}
const strip = (list) => (list.length ? `<div class="strip">${list.map((p) => `<button data-a="photo" data-id="${esc(p.id)}" aria-label="Xem ảnh"><img data-photo="${esc(p.id)}" alt=""></button>`).join('')}</div>` : '');

/* ---------- Hôm nay ---------- */
function sky(k, d) {
  // Mặt trời đi từ chân "Sáng" (5h) tới chân "Tối" (22h)
  const now = new Date(), h = now.getHours() + now.getMinutes() / 60;
  const t = k < today() ? 1 : h < 5 ? (h < NIGHT_HOURS ? 1 : 0) : Math.min(1, (h - 5) / 17);
  const a = Math.PI * (1 - t), x = 160 + 118 * Math.cos(a), y = 122 - 92 * Math.sin(a);
  const edit = canEdit(k), eve = k < today() || h >= 17 || h < NIGHT_HOURS;
  const foot = (side, label, done, main) => `<button class="foot ${done ? 'done' : ''} ${main ? 'main' : ''}" data-a="${side}" ${edit ? '' : 'disabled'}>
      <span>${label}</span><b>${done ? `${IC.check}${hm(done)}` : edit ? 'Check-in' : 'Bỏ lỡ'}</b></button>`;
  const line = d.score ? `<strong>${esc(d.score)}</strong><small>/10</small>` : d.energy ? `<em>${esc(ENERGY[d.energy - 1])}</em>` : `<em>${k === today() ? 'Ngày mới' : 'Chưa chấm'}</em>`;
  return `<section class="sky">
    <svg viewBox="0 0 320 128" aria-hidden="true"><path class="arc" d="M42 122A118 92 0 0 1 278 122"/><path class="arc on" pathLength="100" style="stroke-dasharray:${(t * 100).toFixed(1)} 200" d="M42 122A118 92 0 0 1 278 122"/>
      <circle class="glow" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="22"/><circle class="sun" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10"/></svg>
    <div class="mid">${line}</div>
    <div class="feet">${foot('morning', 'Sáng', d.amAt, !eve && !d.amAt)}${foot('evening', 'Tối', d.pmAt, eve && !d.pmAt)}</div></section>`;
}
function tasks(k, d) {
  const list = [1, 2, 3].filter((i) => d['p' + i]);
  return list.map((i) => `<button class="task ${d[`p${i}done`] ? 'done' : ''}" data-a="task" data-i="${i}" data-k="${k}" aria-pressed="${!!d[`p${i}done`]}" ${canEdit(k) ? '' : 'disabled'}><i>${IC.check}</i><span>${esc(d['p' + i])}</span></button>`).join('');
}
function entryRow(e) {
  const meta = [e.kind === 'Lãng phí' ? e.wasteType : '', e.minutes ? dur(e.minutes) : '', e.area].filter(Boolean).join(' · ');
  return `<button class="entry ${KINDS[e.kind]?.c || 'note'}" data-a="edit" data-id="${esc(e.id)}" ${canEdit(e.date) ? '' : 'disabled'}>
    <i></i><span><small>${esc(e.kind)}${meta ? ' · ' + esc(meta) : ''}</small>${e.text ? `<span class="tx">${esc(e.text)}</span>` : ''}</span></button>`;
}
function viewToday() {
  const k = st.date, d = day(k), y = addDays(k, -1), list = entries(k), pics = photos(k), t = tasks(k, d), w = wasted(k);
  const lessons = entries(y).filter((e) => e.kind === 'Bài học');
  return `<div class="datebar"><button class="ico" data-a="shift" data-v="-1" aria-label="Ngày trước">${IC.left}</button>
      <h1>${esc(dayName(k))}<small>${esc(fmt(k, { day: 'numeric', month: 'long', year: 'numeric' }))}</small></h1>
      <button class="ico" data-a="shift" data-v="1" aria-label="Ngày sau" ${k >= today() ? 'disabled' : ''}>${IC.right}</button></div>
    ${sky(k, d)}
    ${canEdit(k) ? '' : `<p class="hint">Chỉ điền bù được trong ${BACKFILL} ngày, nên ngày này chỉ để xem.</p>`}
    ${lessons.length ? `<section><h2>Bài học hôm trước</h2>${lessons.map((e) => `<blockquote>${esc(e.text)}</blockquote>`).join('')}</section>` : ''}
    ${t ? `<section><h2>Việc quan trọng</h2>${t}</section>` : ''}
    <section><h2>Ghi chép${w ? `<span class="wtag">Lãng phí ${dur(w)}</span>` : ''}</h2>
      ${list.map(entryRow).join('') || `<p class="empty">${canEdit(k) ? 'Chưa có gì. Bấm nút + để ghi điều vừa xảy ra.' : 'Không có ghi chép.'}</p>`}
      ${d.note ? `<blockquote>${esc(d.note)}</blockquote>` : ''}</section>
    ${pics.length || canEdit(k) ? `<section><h2>Ảnh</h2>${strip(pics)}${canEdit(k) ? `<button class="ghost" data-a="addphoto" data-k="${k}">${IC.cam}Thêm ảnh</button>` : ''}</section>` : ''}
    ${installHint()}`;
}
function installHint() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone || LS.get('noinstall', false)) return '';
  const ios = /iPhone|iPad/.test(navigator.userAgent), and = /Android/.test(navigator.userAgent);
  if (!ios && !and) return '';
  return `<aside class="install"><span>Để chạy toàn màn hình: ${ios ? 'mở bằng Safari → Chia sẻ → <b>Thêm vào MH chính</b>' : 'Chrome → ⋮ → <b>Thêm vào màn hình chính</b>'}.</span><button class="ico" data-a="noinstall" aria-label="Ẩn hướng dẫn">${IC.close}</button></aside>`;
}

/* ---------- Nhật ký ---------- */
function logList() {
  const q = st.q.trim().toLowerCase(), filter = q || st.kind || st.area;
  const hit = (e) => (!st.kind || e.kind === st.kind) && (!st.area || e.area === st.area) && (!q || (e.text + ' ' + e.wasteType).toLowerCase().includes(q));
  const byDay = new Map();
  const at = (k) => byDay.get(k) || byDay.set(k, []).get(k);
  DB[T_ENTRY].filter(hit).forEach((e) => at(e.date).push(e));
  if (!filter) { DB[T_DAY].forEach((d) => at(d.id)); DB[T_PHOTO].forEach((p) => at(p.date)); PENDING.forEach((p) => at(p.date)); }
  const keys = [...byDay.keys()].sort().reverse();
  if (!keys.length) return `<p class="empty">${filter ? 'Không có ghi chép nào khớp.' : 'Nhật ký còn trống. Check-in hôm nay để bắt đầu.'}</p>`;
  return keys.slice(0, st.limit).map((k) => {
    const d = day(k), w = wasted(k);
    return `<section class="lday"><button class="lhead" data-a="open" data-k="${k}"><h2>${esc(dayName(k))}<small>${k.slice(8)}/${k.slice(5, 7)}</small></h2>
      <span>${w ? `<span class="wtag">${dur(w)}</span>` : ''}${d.score ? `<b class="score">${esc(d.score)}</b>` : ''}</span></button>
      ${filter ? '' : [1, 2, 3].filter((i) => d['p' + i]).map((i) => `<p class="ptask ${d[`p${i}done`] ? 'done' : ''}">${d[`p${i}done`] ? '✓' : '○'} ${esc(d['p' + i])}</p>`).join('')}
      ${byDay.get(k).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)).map(entryRow).join('')}
      ${!filter && d.note ? `<blockquote>${esc(d.note)}</blockquote>` : ''}${filter ? '' : strip(photos(k))}</section>`;
  }).join('') + (keys.length > st.limit ? '<button class="ghost" data-a="more">Xem thêm ngày cũ</button>' : '');
}
const chips = (list, cur, a) => `<div class="chips">${list.map((v) => `<button type="button" data-a="${a}" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(v)}</button>`).join('')}</div>`;
function viewLog() {
  return `<div class="datebar"><h1>Nhật ký</h1></div>
    <input type="search" id="q" placeholder="Tìm trong ghi chép" value="${esc(st.q)}" aria-label="Tìm trong ghi chép">
    ${chips(Object.keys(KINDS), st.kind, 'fkind')}${chips(AREAS, st.area, 'farea')}<div id="log">${logList()}</div>`;
}

function paintLog(chip) { // không vẽ lại hàng nút để giữ vị trí cuộn ngang
  if (chip) $$('button', chip.parentNode).forEach((x) => x.setAttribute('aria-pressed', x === chip && chip.getAttribute('aria-pressed') !== 'true'));
  $('#log').innerHTML = logList(); loadImages($('#log'));
}

/* ---------- Bảng nhập ---------- */
let sheet = null; // { type, k, ... }
function openSheet(s, title, body, foot = '') {
  sheet = s;
  const el = $('#sheet'); el.setAttribute('aria-label', title);
  el.innerHTML = `<div class="sh"><header><h1>${esc(title)}</h1><button class="ico" data-a="close" aria-label="Đóng">${IC.close}</button></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`;
  el.hidden = false; $('#app').inert = true; document.body.classList.add('modal');
  $$('textarea', el).forEach(grow); loadImages(el);
}
function closeSheet() { sheet = null; $('#sheet').hidden = true; $('#sheet').innerHTML = ''; $('#app').inert = false; document.body.classList.remove('modal'); render(); }
const grow = (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
const area = (key, ph, val) => `<textarea rows="2" data-draft="${esc(key)}" placeholder="${esc(ph)}" aria-label="${esc(ph)}">${esc(drafts[key] ?? val ?? '')}</textarea>`;
const suffix = (k) => (k === today() ? '' : ` · ${dayName(k)}`);

function openMorning(k) {
  const d = day(k), y = day(addDays(k, -1));
  const left = [1, 2, 3].filter((i) => y['p' + i] && !y[`p${i}done`]).map((i) => y['p' + i]);
  const lessons = entries(addDays(k, -1)).filter((e) => e.kind === 'Bài học');
  openSheet({ type: 'morning', k, energy: Number(d.energy) || 0 }, 'Check-in sáng' + suffix(k), `
    ${lessons.length ? `<h2>Nhớ lại hôm trước</h2>${lessons.map((e) => `<blockquote>${esc(e.text)}</blockquote>`).join('')}` : ''}
    <h2>Năng lượng lúc này</h2><div class="scale five" id="energy"></div>
    <h2>3 việc quan trọng nhất</h2>
    ${[1, 2, 3].map((i) => `<div class="pin"><b>${i}</b>${area(`${k}:p${i}`, i === 1 ? 'Việc phải xong bằng được' : 'Việc tiếp theo', d['p' + i])}</div>`).join('')}
    ${left.length ? `<p class="hint">Chưa xong hôm trước, chạm để mang sang:</p><div class="chips wrap">${left.map((t) => `<button type="button" data-a="carry" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}`,
  '<button class="primary" data-a="saveam">Bắt đầu ngày</button>');
  paintScale();
}
function paintScale() {
  const e = $('#energy'), s = $('#score');
  if (e) e.innerHTML = ENERGY.map((t, i) => `<button type="button" data-a="energy" data-v="${i + 1}" aria-pressed="${sheet.energy === i + 1}"><b>${i + 1}</b>${t}</button>`).join('');
  if (s) s.innerHTML = Array.from({ length: 10 }, (_, i) => `<button type="button" data-a="score" data-v="${i + 1}" aria-pressed="${sheet.score === i + 1}">${i + 1}</button>`).join('');
}
function openEvening(k) {
  const d = day(k);
  sheet = { type: 'evening', k, score: Number(d.score) || 0, areas: {}, waste: { type: '', min: 0 } };
  openSheet(sheet, 'Check-in tối' + suffix(k), `<div id="ev-tasks"></div>
    ${['Điểm cộng', 'Điểm trừ', 'Lãng phí', 'Bài học'].map((n) => `<section class="ev" data-kind="${n}"></section>`).join('')}
    <h2>Ảnh trong ngày</h2><div id="ev-photos"></div><button type="button" class="ghost" data-a="addphoto" data-k="${k}">${IC.cam}Thêm ảnh</button>
    <h2>Chấm điểm ngày này</h2><div class="scale ten" id="score"></div>
    <h2>Nhìn lại một câu</h2>${area(`${k}:note`, 'Hôm nay là một ngày thế nào?', d.note)}`,
  '<button class="primary" data-a="savepm">Khép lại ngày</button>');
  paintScale(); paintEvening(); $$('#sheet textarea').forEach(grow);
}
function paintEvening(only) {
  const k = sheet.k, t = tasks(k, day(k));
  $('#ev-tasks').innerHTML = t ? `<h2>Việc quan trọng</h2>${t}` : '';
  $('#ev-photos').innerHTML = strip(photos(k)); loadImages($('#ev-photos'));
  for (const s of $$('.ev')) {
    const n = s.dataset.kind; if (only && n !== only) continue;
    s.className = 'ev ' + KINDS[n].c;
    s.innerHTML = `<h2>${n}</h2>${entries(k).filter((e) => e.kind === n).map(entryRow).join('')}
      ${n === 'Lãng phí' ? wasteFields(sheet.waste) : ''}${area(`${k}:${n}`, KINDS[n].ask)}
      ${chips(AREAS, sheet.areas[n], 'evarea')}<button type="button" class="ghost add" data-a="evadd">${IC.plus}Thêm ${n.toLowerCase()}</button>`;
    $$('textarea', s).forEach(grow);
  }
}
const wasteFields = (w) => `${chips(WASTES, w.type, 'wtype')}<div class="chips">${MINS.map((m) => `<button type="button" data-a="wmin" data-v="${m}" aria-pressed="${w.min === m}">${dur(m)}</button>`).join('')}
  <label class="num"><input type="number" inputmode="numeric" min="1" max="1440" data-wmin value="${w.min && !MINS.includes(w.min) ? w.min : ''}" placeholder="Số khác" aria-label="Số phút khác"> phút</label></div>`;

/** Lưu ô đang gõ của một mục trong check-in tối. Trả về false nếu còn thiếu. */
function commitEvening(kind, quiet) {
  const k = sheet.k, key = `${k}:${kind}`, text = (drafts[key] || '').trim(), w = sheet.waste, isW = kind === 'Lãng phí';
  if (!text && !(isW && (w.type || w.min))) { if (!quiet) toast('Viết vài chữ rồi hãy thêm'); return quiet; }
  if (isW && (!w.type || !w.min)) { toast('Lãng phí: chọn kiểu và số phút'); $('.ev.waste').scrollIntoView({ block: 'start', behavior: 'smooth' }); return false; }
  save(T_ENTRY, { id: uid(), date: k, kind, area: sheet.areas[kind] || '', text, wasteType: isW ? w.type : '', minutes: isW ? w.min : '', createdAt: new Date().toISOString() });
  setDraft(key, ''); sheet.areas[kind] = ''; if (isW) sheet.waste = { type: '', min: 0 };
  paintEvening(kind); return true;
}

function openEntry(e, back) {
  const s = { type: 'entry', id: e?.id || '', k: e?.date || (canEdit(st.date) && st.tab === 'today' ? st.date : today()), kind: e?.kind || 'Điểm cộng', area: e?.area || '', waste: { type: e?.wasteType || '', min: Number(e?.minutes) || 0 }, back };
  openSheet(s, (e ? 'Sửa ghi chép' : 'Ghi nhanh') + suffix(s.k), `<div id="ekind"></div><div id="ewaste"></div>
    ${e ? `<textarea rows="4" id="etext" aria-label="Nội dung">${esc(e.text)}</textarea>` : area('quick', KINDS[s.kind].ask).replace('<textarea rows="2"', '<textarea rows="4" id="etext"')}
    <p class="hint">Bấm micro trên bàn phím để nói thay vì gõ.</p><h2>Thuộc mảng nào?</h2><div id="earea"></div>
    ${e ? '' : `<button type="button" class="ghost" data-a="addphoto" data-k="${s.k}">${IC.cam}Thêm ảnh</button><div id="ephotos"></div>`}`,
  `${e ? `<button class="ico danger" data-a="del" aria-label="Xóa ghi chép">${IC.trash}</button>` : ''}<button class="primary" data-a="saveentry">Lưu</button>`);
  paintEntry(); if (!e) $('#etext').focus();
}
function paintEntry() {
  $('#ekind').innerHTML = chips(Object.keys(KINDS), sheet.kind, 'ekind');
  $('#ewaste').innerHTML = sheet.kind === 'Lãng phí' ? wasteFields(sheet.waste) : '';
  $('#earea').innerHTML = chips(AREAS, sheet.area, 'earea');
  $('#etext').placeholder = KINDS[sheet.kind].ask;
  if ($('#ephotos')) { $('#ephotos').innerHTML = strip(photos(sheet.k)); loadImages($('#ephotos')); }
}
const leaveEntry = () => (sheet.back ? openEvening(sheet.back) : closeSheet());

function openSettings() {
  const row = (label, a, sub = '') => `<button class="row" data-a="${a}"><span>${label}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${IC.right}</button>`;
  const link = (label, u) => (/^https:\/\/(docs|drive)\.google\.com\//.test(u) ? `<a class="row" href="${esc(u)}" target="_blank" rel="noopener"><span>${label}</span>${IC.right}</a>` : '');
  openSheet({ type: 'settings' }, 'Cài đặt', `<h2>Dữ liệu</h2>
    ${row('Đồng bộ ngay', 'sync', META.lastSync ? `Lần cuối ${hm(META.lastSync)}, ${new Date(META.lastSync).toLocaleDateString('vi-VN')}` : 'Chưa đồng bộ lần nào')}
    ${link('Mở Google Sheet', META.sheetUrl)}${link('Mở thư mục ảnh', META.folderUrl)}${row('Tải bản sao lưu', 'export', 'File JSON, không gồm ảnh')}
    <h2>Bảo mật</h2>${row('Đổi mã PIN', 'pinform')}<div id="pinform"></div>${row('Khóa ngay', 'lock')}${row('Xóa dữ liệu trên máy này', 'forget', 'Dữ liệu trên Google Sheet vẫn còn')}`);
}

/* ---------- Khóa PIN ---------- */
const lock = { pin: '', first: '', mode: 'login', msg: '', busy: false };
function showLock() {
  st.locked = true; Object.assign(lock, { pin: '', first: '', msg: '', busy: false, mode: LS.get('pin', null) ? 'login' : 'check' });
  $('#app').hidden = true; $('#sheet').style.visibility = 'hidden'; $('#viewer').hidden = true; $('#lock').hidden = false; document.activeElement?.blur?.();
  paintLock();
  if (lock.mode === 'check') checkServer();
}
async function checkServer() {
  try {
    const r = await api('status');
    lock.mode = r.configured ? 'login' : r.setupOpen ? 'new' : 'nosetup'; lock.msg = '';
  } catch (e) { lock.mode = 'offline'; lock.msg = e.message; }
  paintLock();
}
function paintLock() {
  const T = { login: 'Nhập mã PIN', check: 'Đang kết nối…', new: lock.first ? 'Nhập lại PIN lần nữa' : 'Đặt mã PIN 6 số', nosetup: 'Máy chủ chưa sẵn sàng', offline: 'Chưa kết nối được' };
  const pad = lock.mode === 'login' || lock.mode === 'new';
  $('#lock').innerHTML = `<div class="lk"><img src="icons/icon-192.png" alt="" width="72" height="72"><h1>${T[lock.mode]}</h1>
    ${pad ? `<div class="dots" aria-label="Đã nhập ${lock.pin.length} trên 6 số">${Array.from({ length: 6 }, (_, i) => `<i class="${i < lock.pin.length ? 'on' : ''}"></i>`).join('')}</div>` : ''}
    <p role="alert">${esc(lock.busy ? 'Đang kiểm tra…' : lock.mode === 'nosetup' ? 'Hãy chạy hàm setup trong Apps Script, rồi thử lại.' : lock.msg)}</p>
    ${pad ? `<div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'x'].map((n) => (n === '' ? '<span></span>' : `<button data-a="key" data-v="${n}" ${n === 'x' ? 'aria-label="Xóa số"' : ''}>${n === 'x' ? IC.back : n}</button>`)).join('')}</div>`
    : lock.mode === 'check' ? '' : '<button class="primary" data-a="recheck">Thử lại</button>'}</div>`;
}
async function key(v) {
  if (lock.busy) return;
  lock.pin = v === 'x' ? lock.pin.slice(0, -1) : (lock.pin + v).slice(0, 6); lock.msg = ''; paintLock();
  if (lock.pin.length < 6) return;
  const pin = lock.pin;
  if (lock.mode === 'new' && !lock.first) { lock.first = pin; lock.pin = ''; return paintLock(); }
  if (lock.mode === 'new' && lock.first !== pin) { Object.assign(lock, { first: '', pin: '', msg: 'Hai lần nhập không khớp, đặt lại nhé' }); return paintLock(); }
  lock.busy = true; paintLock();
  let err;
  if (lock.mode === 'new') {
    try { const r = await api('setup', { pin }); err = r.ok ? '' : r.error; if (r.ok) { LS.set('token', r.token); await rememberPin(pin); } } catch (e) { err = e.message; }
  } else err = await unlock(pin);
  lock.busy = false; lock.pin = '';
  if (err) { lock.first = ''; lock.msg = err; return paintLock(); }
  st.locked = false; $('#lock').hidden = true; $('#lock').innerHTML = ''; $('#app').hidden = false; $('#sheet').style.visibility = '';
  render(); syncNow();
}

/* ---------- Hành động ---------- */
let photoDay = '';
const refresh = () => { if (sheet?.type === 'evening') paintEvening('Ảnh'); else if (sheet?.type === 'entry') paintEntry(); if (!st.locked) render(); };
const ACT = {
  tab(b) { st.tab = b.dataset.v; if (st.tab === 'today') st.date = today(); render(); scrollTo(0, 0); },
  shift(b) { st.date = addDays(st.date, +b.dataset.v); render(); },
  open(b) { st.tab = 'today'; st.date = b.dataset.k; render(); scrollTo(0, 0); },
  more() { st.limit += 30; paintLog(); },
  fkind(b) { st.kind = st.kind === b.dataset.v ? '' : b.dataset.v; paintLog(b); },
  farea(b) { st.area = st.area === b.dataset.v ? '' : b.dataset.v; paintLog(b); },
  sync() { syncNow(); if (sheet?.type === 'settings') toast('Đang đồng bộ'); },
  settings: openSettings, close() { sheet?.type === 'entry' && sheet.back ? leaveEntry() : closeSheet(); },
  quick() { openEntry(); }, morning() { openMorning(st.date); }, evening() { openEvening(st.date); },
  noinstall() { LS.set('noinstall', true); render(); },
  undo() { const f = undo; undo = null; $('#toast').classList.remove('on'); f?.(); },
  task(b) {
    const f = `p${b.dataset.i}done`, k = b.dataset.k;
    save(T_DAY, { id: k, [f]: day(k)[f] ? '' : 'x' }); refresh();
  },
  energy(b) { sheet.energy = +b.dataset.v; paintScale(); }, score(b) { sheet.score = +b.dataset.v; paintScale(); },
  carry(b) {
    const t = $$('#sheet textarea').find((x) => !x.value.trim());
    if (!t) return toast('Đã đủ 3 việc');
    t.value = b.dataset.v; setDraft(t.dataset.draft, t.value); grow(t); b.remove();
  },
  saveam() {
    const { k, energy } = sheet;
    if (!energy) return toast('Chọn mức năng lượng trước nhé');
    const d = day(k), row = { id: k, energy, amAt: d.amAt || new Date().toISOString() };
    $$('#sheet textarea').forEach((t, i) => { const v = t.value.trim(); row['p' + (i + 1)] = v; if (v !== (d['p' + (i + 1)] || '')) row[`p${i + 1}done`] = ''; setDraft(t.dataset.draft, ''); });
    save(T_DAY, row); closeSheet(); toast('Chúc một ngày tốt');
  },
  evarea(b) { const n = b.closest('.ev').dataset.kind; sheet.areas[n] = sheet.areas[n] === b.dataset.v ? '' : b.dataset.v; paintEvening(n); },
  evadd(b) { commitEvening(b.closest('.ev').dataset.kind); },
  savepm() {
    const { k } = sheet;
    for (const n of ['Điểm cộng', 'Điểm trừ', 'Lãng phí', 'Bài học']) if (!commitEvening(n, true)) return;
    if (!sheet.score) { $('#score').scrollIntoView({ block: 'center', behavior: 'smooth' }); return toast('Chấm điểm ngày này đã nhé'); }
    const t = $(`#sheet [data-draft="${k}:note"]`);
    save(T_DAY, { id: k, score: sheet.score, note: t.value.trim(), pmAt: day(k).pmAt || new Date().toISOString() });
    setDraft(t.dataset.draft, ''); closeSheet(); toast('Đã khép lại ngày');
  },
  ekind(b) { sheet.kind = b.dataset.v; paintEntry(); }, earea(b) { sheet.area = sheet.area === b.dataset.v ? '' : b.dataset.v; paintEntry(); },
  wtype(b) { sheet.waste.type = b.dataset.v; sheet.type === 'entry' ? paintEntry() : paintEvening('Lãng phí'); },
  wmin(b) { sheet.waste.min = +b.dataset.v; sheet.type === 'entry' ? paintEntry() : paintEvening('Lãng phí'); },
  edit(b) { const e = DB[T_ENTRY].find((x) => x.id === b.dataset.id); if (e) openEntry(e, sheet?.type === 'evening' ? sheet.k : ''); },
  saveentry() {
    const s = sheet, text = $('#etext').value.trim(), isW = s.kind === 'Lãng phí';
    if (isW && (!s.waste.type || !s.waste.min)) return toast('Chọn kiểu lãng phí và số phút');
    if (!isW && !text) return toast('Viết vài chữ rồi hãy lưu');
    const row = { id: s.id || uid(), date: s.k, kind: s.kind, area: s.area, text, wasteType: isW ? s.waste.type : '', minutes: isW ? s.waste.min : '' };
    if (!s.id) { row.createdAt = new Date().toISOString(); setDraft('quick', ''); }
    save(T_ENTRY, row); leaveEntry(); toast('Đã lưu');
  },
  del() {
    const e = { ...DB[T_ENTRY].find((x) => x.id === sheet.id) };
    remove(T_ENTRY, e.id); leaveEntry(); toast('Đã xóa ghi chép', () => { save(T_ENTRY, e); refresh(); });
  },
  addphoto(b) { photoDay = b.dataset.k; $('#file').value = ''; $('#file').click(); },
  photo(b) {
    const id = b.dataset.id, p = [...DB[T_PHOTO], ...PENDING.values()].find((x) => x.id === id); if (!p) return;
    $('#viewer').innerHTML = `<img data-photo="${esc(id)}" alt="Ảnh ngày ${esc(p.date)}"><div><button class="ico" data-a="closeview" aria-label="Đóng">${IC.close}</button>${canEdit(p.date) ? `<button class="ico danger" data-a="delphoto" data-id="${esc(id)}" aria-label="Xóa ảnh">${IC.trash}</button>` : ''}</div>`;
    $('#viewer').hidden = false; loadImages($('#viewer'));
  },
  closeview() { $('#viewer').hidden = true; $('#viewer').innerHTML = ''; },
  async delphoto(b) { if (!confirm('Xóa ảnh này? Ảnh sẽ vào thùng rác của Drive.')) return; await removePhoto(b.dataset.id); ACT.closeview(); refresh(); },
  export() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(DB, null, 1)], { type: 'application/json' }));
    a.download = `midklife-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  pinform() {
    $('#pinform').innerHTML = `<form id="pf"><input type="password" inputmode="numeric" maxlength="6" name="a" placeholder="PIN hiện tại" autocomplete="off" aria-label="PIN hiện tại">
      <input type="password" inputmode="numeric" maxlength="6" name="b" placeholder="PIN mới, 6 số" autocomplete="off" aria-label="PIN mới"><button class="primary">Đổi PIN</button></form>`;
  },
  lock: () => { closeSheet(); showLock(); },
  async forget() {
    const n = waiting();
    if (!confirm(n ? `Còn ${n} mục chưa lên Google Sheet và sẽ MẤT. Vẫn xóa?` : 'Xóa dữ liệu trên máy này? Lần sau cần nhập PIN để tải lại.')) return;
    await forgetDevice(); location.reload();
  },
  key: (b) => key(b.dataset.v), recheck() { lock.mode = 'check'; paintLock(); checkServer(); },
};
document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-a]'); if (b && !b.disabled) ACT[b.dataset.a]?.(b); });
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.dataset.draft) setDraft(t.dataset.draft, t.value);
  if (t.tagName === 'TEXTAREA') grow(t);
  if ('wmin' in t.dataset) { sheet.waste.min = Math.min(1440, Math.max(0, Math.round(+t.value) || 0)); $$('[data-a=wmin]', t.closest('.chips')).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.v === sheet.waste.min)); }
  if (t.id === 'q') { st.q = t.value; paintLog(); }
});
document.addEventListener('submit', async (ev) => {
  ev.preventDefault(); if (ev.target.id !== 'pf') return;
  const f = ev.target, a = f.a.value, b = f.b.value;
  if (!/^\d{6}$/.test(b)) return toast('PIN mới phải gồm 6 số');
  try { const r = await api('changePin', { oldPin: a, newPin: b }); if (!r.ok) return toast(r.error); LS.set('token', r.token); await rememberPin(b); $('#pinform').innerHTML = ''; toast('Đã đổi PIN'); } catch (e) { toast(e.message); }
});
document.addEventListener('keydown', (ev) => {
  if (st.locked) { if (/^\d$/.test(ev.key)) key(ev.key); else if (ev.key === 'Backspace') key('x'); return; }
  if (ev.key === 'Escape') { if (!$('#viewer').hidden) ACT.closeview(); else if (sheet) ACT.close(); }
});
$('#file').addEventListener('change', async (ev) => {
  const files = [...ev.target.files]; let bad = 0;
  if (files.length) toast(`Đang thêm ${files.length} ảnh`);
  for (const f of files) { try { await addPhoto(photoDay, f); } catch (e) { bad++; } refresh(); }
  if (files.length) toast(bad ? `${bad} ảnh không đọc được` : `Đã thêm ${files.length} ảnh`);
});

/* ---------- Khởi động ---------- */
hooks.sync = () => { if (!st.locked) renderTop(); };
hooks.data = () => { if (!st.locked && !sheet && document.activeElement?.id !== 'q') render(); };
hooks.auth = () => { LS.del('token'); LS.del('pin'); showLock(); };
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (st.seenToday !== today()) { if (st.date === st.seenToday) st.date = today(); st.seenToday = today(); }
  if (st.locked) return;
  if (hiddenAt && Date.now() - hiddenAt > 5 * 60000) return showLock(); // rời app quá 5 phút thì khóa lại
  if (!sheet) render(); syncNow();
});
addEventListener('online', () => syncNow()); addEventListener('offline', () => hooks.sync());
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
loadPending().finally(showLock);
