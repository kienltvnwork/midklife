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
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), pin: svg('<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'), edit: svg('<path d="M5 19l1-4L16.5 4.5l3 3L9 18zM14 7l3 3"/>'), cam: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  trash: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'), list: svg('<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'), table: svg('<path d="M4 5h16v14H4zM4 10h16M10 5v14M15 5v14"/>'),
  group: svg('<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'), cal: svg('<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>'),
  clock: svg('<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>'), star: svg('<path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z"/>'),
  spark: svg('<path d="M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8zM18.5 15.5v5M16 18h5"/>'), back: svg('<path d="M20 6H9l-6 6 6 6h11zM12 9.5l5 5M17 9.5l-5 5"/>'),
};
const GROUPS = { main: ['Việc chính', 'note'], plus: ['Điểm cộng', 'plus'], minus: ['Điểm trừ', 'minus'], lesson: ['Bài học', 'lesson'], side: ['Việc phụ', 'side'] };
const GKEYS = Object.keys(GROUPS);
const STYLES = ['Siêu gọn', 'Vừa đủ', 'Đầy đủ'];
const OLD_KINDS = { 'Điểm cộng': 'plus', 'Điểm trừ': 'minus', 'Lãng phí': 'minus', 'Bài học': 'lesson', 'Ghi nhanh': 'side' }; // ghi chép kiểu đợt 1

const st = { tab: 'today', date: today(), seenToday: today(), week: 0, month: 0, pick: '', view: LS.get('view', 'list'), q: '', limit: 14, locked: true };
const fmt = (k, o) => new Intl.DateTimeFormat('vi-VN', o).format(toDate(k));
const dayName = (k) => (k === today() ? 'Hôm nay' : k === addDays(today(), -1) ? 'Hôm qua' : k === addDays(today(), 1) ? 'Ngày mai' : fmt(k, { weekday: 'long' }));
const hm = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dur = (m) => (m < 60 ? `${m} phút` : `${Math.floor(m / 60)} giờ${m % 60 ? ' ' + (m % 60) : ''}`);
const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
const journal = (k) => DB[T_JOURNAL].filter((e) => e.date === k).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
const condensed = (o) => GKEYS.some((g) => lines(o[g]).length);
/** Dữ liệu kiểu đợt 1 (3 việc, ghi chép theo loại) đọc thành cùng dạng gạch đầu dòng */
function oldGroups(k) {
  const d = day(k), o = Object.fromEntries(GKEYS.map((g) => [g, []]));
  [1, 2, 3].forEach((i) => { if (d['p' + i]) o.main.push((d[`p${i}done`] ? 'Xong: ' : 'Định ') + d['p' + i]); });
  entries(k).forEach((e) => { const t = [e.wasteType, e.minutes ? dur(e.minutes) : '', lines(e.text).join(' ')].filter(Boolean).join(', '); if (t) o[OLD_KINDS[e.kind] || 'side'].push(t); });
  if (d.note) o.side.push(...lines(d.note));
  return Object.fromEntries(GKEYS.map((g) => [g, o[g].join('\n')]));
}
/** Phần kiểu cũ của một ngày, coi như một bài nhật ký để sửa, xóa hoặc nhờ AI gọn lại. Lưu xong thì thành bài kiểu mới */
function oldPost(k) {
  const g = oldGroups(k), d = day(k); if (!condensed(g)) return null;
  const slot = d.pmAt && !journal(k).some((e) => e.slot === 'Tối') ? 'Tối' : '';
  return { ...g, id: '', old: true, date: k, slot, createdAt: d.pmAt || entries(k)[0]?.createdAt || d.updatedAt || '',
    raw: GKEYS.filter((x) => lines(g[x]).length).map((x) => `${GROUPS[x][0]}: ${lines(g[x]).join('\n')}`).join('\n\n') };
}
const OLD_DAY = ['p1', 'p1done', 'p2', 'p2done', 'p3', 'p3done', 'note'];
/** Bỏ phần kiểu cũ; trả về hàm hoàn tác */
function clearOld(k) {
  const list = entries(k).map((e) => ({ ...e })), d = day(k), was = Object.fromEntries(OLD_DAY.filter((f) => d[f]).map((f) => [f, d[f]]));
  list.forEach((e) => remove(T_ENTRY, e.id));
  const has = Object.keys(was).length; if (has) save(T_DAY, { id: k, ...Object.fromEntries(Object.keys(was).map((f) => [f, ''])) });
  return () => { list.forEach((e) => save(T_ENTRY, e)); if (has) save(T_DAY, { id: k, ...was }); };
}
/** Giờ viết; viết bù cho ngày khác thì ghi ngày viết */
const wrote = (iso, k) => { const t = new Date(iso); if (isNaN(t)) return ''; t.setHours(t.getHours() - NIGHT_HOURS); return dkey(t) === k ? hm(iso) : `viết ${dm(dkey(t))}`; };
const groupsHtml = (o) => GKEYS.filter((g) => lines(o[g]).length).map((g) => `<div class="grp ${GROUPS[g][1]}"><h3>${GROUPS[g][0]}</h3><ul>${lines(o[g]).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');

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
const clearDraft = (k) => { delete drafts[k + ':g']; setDraft(k, ''); }; // ':g' là các ý tự gõ theo nhóm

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
    <button class="fab" data-a="quick" aria-label="Viết nhật ký">${IC.plus}</button>
    <button data-a="tab" data-v="log" ${st.tab === 'log' ? 'aria-current="page"' : ''}>${IC.book}Nhật ký</button>`;
  const seen = $$('.roll img[src]'); // giữ ảnh đang hiện, vẽ lại trang không bị nháy
  $('#view').innerHTML = st.tab === 'today' ? viewToday() : viewLog();
  seen.forEach((im) => $(`.roll img[data-photo="${im.dataset.photo}"]`)?.replaceWith(im));
  $('#view').classList.toggle('wide', st.tab === 'log' && st.view === 'table'); loadImages($('#view')); placeHero();
}
function loadImages(root) {
  for (const img of $$('img[data-photo]:not([src])', root)) {
    photoURL(img.dataset.photo).then((u) => { img.src = u; }).catch(() => { img.closest('button')?.classList.add('miss'); });
  }
}
/** Giờ chụp; ảnh chụp khác ngày của trang nhật ký thì kèm ngày */
const when = (p) => { const t = takenOf(p); return t.slice(11, 16) + (t && t.slice(0, 10) !== p.date ? `, ${dm(t.slice(0, 10))}` : ''); };
const strip = (list) => (list.length ? `<div class="strip">${list.map((p) => `<button data-a="photo" data-id="${esc(p.id)}" aria-label="Xem ảnh lúc ${esc(when(p))}"><img data-photo="${esc(p.id)}" alt=""><span>${esc(when(p))}</span></button>`).join('')}</div>` : '');

/* ---------- Habit và ăn uống, lấy từ MidKHabit và MidKStrong, chỉ để xem ---------- */
let EXT = LS.get('ext', null), extAt = 0;
async function loadExt() {
  if (Date.now() - extAt < 20000) return; extAt = Date.now();
  const r = await api('ext.get').catch(() => null); if (!r?.ok) return;
  const next = { goal: r.goal, days: r.days }, same = JSON.stringify(next) === JSON.stringify(EXT);
  EXT = next; LS.set('ext', EXT); if (!same) hooks.data();
}
const num = (n) => Math.round(n).toLocaleString('vi-VN');
/** Tóm tắt một ngày; null nếu không có số liệu */
function extOf(k) {
  const x = EXT?.days?.[k]; if (!x) return null;
  const hs = x.habits || [], left = hs.filter((h) => !h.done), g = EXT.goal || {}, o = { hs, left, food: null };
  if (x.kcal && g.kcal && g.protein) {
    const p = g.protein - (x.protein || 0), c = g.kcal - x.kcal, lowP = p > g.protein * 0.1, lack = c > g.kcal * 0.1, over = -c > g.kcal * 0.1;
    const miss = [lowP ? `${num(p)} g đạm` : '', lack ? `${num(c)} kcal` : ''].filter(Boolean).join(', ');
    o.food = { kcal: x.kcal, protein: x.protein || 0, ok: !miss && !over, over, text: miss ? `${k === today() ? 'Còn' : 'Thiếu'} ${miss}${over ? `, thừa ${num(-c)} kcal` : ''}` : over ? `Thừa ${num(-c)} kcal` : 'Ăn đủ' };
  }
  return hs.length || o.food ? o : null;
}
const meter = (label, v, max, unit) => `<div class="meter"><span>${label}</span><i style="--w:${Math.min(100, v / max * 100).toFixed(0)}%"></i><b>${num(v)}<small> / ${num(max)} ${unit}</small></b></div>`;
function extCard(k) {
  const x = extOf(k); if (!x) return '';
  const names = x.left.map((h) => h.name).join(', '), g = EXT.goal;
  return `<section><h2>Habit và ăn uống</h2><button class="ext" data-a="ext" data-k="${k}">
    ${x.hs.length ? `<div class="xrow"><b>Habit</b><em class="${x.left.length ? '' : 'good'}">${x.hs.length - x.left.length}/${x.hs.length}</em></div>
      <div class="ticks">${x.hs.map((h) => `<i class="${h.done ? 'on' : ''}"></i>`).join('')}</div><p>${x.left.length ? `${k === today() ? 'Còn' : 'Bỏ lỡ'}: ${esc(names)}` : 'Xong hết rồi'}</p>` : ''}
    ${x.food ? `<div class="xrow"><b>Ăn uống</b><em class="${x.food.ok ? 'good' : x.food.over ? 'bad' : ''}">${x.food.text}</em></div>${meter('Calo', x.food.kcal, g.kcal, 'kcal')}${meter('Đạm', x.food.protein, g.protein, 'g')}` : ''}
    </button></section>`;
}
/** Một dòng ngắn cho danh sách ngày */
function extLine(k) {
  const x = extOf(k); if (!x) return '';
  return `<p class="xline">${[x.hs.length ? `Habit ${x.hs.length - x.left.length}/${x.hs.length}` : '', x.food?.text].filter(Boolean).map((t) => `<span>${t}</span>`).join('')}</p>`;
}
/** Nhắc ngay trong lúc check-in tối */
function extNote(s) {
  const x = s.slot === 'Tối' && extOf(s.k); if (!x) return '';
  const a = x.hs.length ? (x.left.length ? `còn ${x.left.length} habit chưa xong (${x.left.map((h) => h.name).join(', ')})` : `xong cả ${x.hs.length} habit`) : '';
  const b = x.food ? x.food.text.replace(/^./, (c) => c.toLowerCase()).replace(/^còn/, 'ăn còn thiếu') : '', t = [a, b].filter(Boolean).join('; ');
  return `<p class="xnote">${esc(t.replace(/^./, (c) => c.toUpperCase()))}.</p>`;
}
function openExt(k) {
  const x = extOf(k); if (!x) return; const g = EXT.goal, ios = /iPhone|iPad/.test(navigator.userAgent);
  const link = (label, u) => (ios ? '' : `<a class="row" href="${u}" target="_blank" rel="noopener"><span>${label}</span>${IC.right}</a>`); // iPhone không cho web này mở web khác đã cài ở màn hình chính
  openSheet({ type: 'ext' }, `Habit và ăn uống${suffix(k)}`, `${x.hs.length ? `<h2>Habit ${x.hs.length - x.left.length}/${x.hs.length}</h2><ul class="hlist">${x.hs.map((h) => `<li class="${h.done ? 'on' : ''}"><i>${h.done ? IC.check : ''}</i><span aria-hidden="true">${esc(h.e)}</span>${esc(h.name)}<small>${h.n ? esc(h.n) : h.done ? 'Xong' : 'Chưa'}</small></li>`).join('')}</ul>` : ''}
    ${x.food ? `<h2>Ăn uống</h2><div class="ext"><div class="xrow"><b>${x.food.text}</b></div>${meter('Calo', x.food.kcal, g.kcal, 'kcal')}${meter('Đạm', x.food.protein, g.protein, 'g')}</div>` : ''}
    <p class="hint">Số liệu lấy từ MidKHabit và MidKStrong. Muốn tích habit hay ghi món thì vào hai app đó.</p>${link('Mở MidKHabit', 'https://kienltvnwork.github.io/habit-planner/')}${link('Mở MidKStrong', 'https://kienltvnwork.github.io/midkstrong/')}`);
}

/* ---------- Kế hoạch: việc dự định, tích xong thì tự vào Việc chính của ngày đó ---------- */
const isDone = (p) => p.state === 'Xong';
const planOf = (id) => DB[T_PLAN].find((p) => p.id === id);
/** Hàng đợi: việc chưa chọn ngày. Trạng thái là "Chờ", cột Ngày giữ ngày ghi ra */
const waits = (p) => p.state === 'Chờ';
const queued = () => DB[T_PLAN].filter(waits).sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || (a.createdAt > b.createdAt ? -1 : 1));
const plans = (k) => DB[T_PLAN].filter((p) => p.date === k && p.state !== 'Bỏ' && !waits(p)).sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || (a.createdAt < b.createdAt ? -1 : 1));
const leftover = () => DB[T_PLAN].filter((p) => !p.state && p.date < today() && p.date >= addDays(today(), -14)).sort((a, b) => (a.date < b.date ? -1 : 1));
const dshort = (k) => (k === today() ? 'Hôm nay' : k === addDays(today(), 1) ? 'Ngày mai' : k === addDays(today(), -1) ? 'Hôm qua' : `${wd(k)} ${dm(k)}`);
const dateChip = (k, attr, label = dshort(k), min = today()) => `<label class="dchip">${IC.cal}<span>${label}</span><input type="date" value="${k}" min="${min}" ${attr} aria-label="Chọn ngày"></label>`;
/** move: hiện thêm nút dời cho việc chưa xong; from: ngày đang xem, để ghi rõ việc của ngày khác */
function planRow(p, move, from) {
  const done = isDone(p), id = esc(p.id), next = from < today() ? today() : addDays(today(), 1);
  return `<li class="${done ? 'on' : ''}"><div><button class="tick" role="checkbox" aria-checked="${done}" data-a="tick" data-id="${id}" aria-label="${esc(p.text)}"><i>${IC.check}</i></button>
    <button class="ptext" data-a="planedit" data-id="${id}">${esc(p.text)}${p.date !== from ? `<small>${dshort(p.date)}</small>` : ''}</button>${p.top ? `<span class="star" title="Quan trọng">${IC.star}</span>` : ''}</div>
    ${move && !done ? `<p><button data-a="planmove" data-id="${id}" data-k="${next}">${next === today() ? 'Sang hôm nay' : 'Dời sang mai'}</button>${dateChip(next, `data-mv="${id}"`, 'Ngày khác')}<button data-a="plandrop" data-id="${id}">Bỏ</button></p>` : ''}</li>`;
}
const planCount = (k) => { const l = plans(k); return l.length ? `${l.filter(isDone).length}/${l.length}` : ''; };
function planSection(k) {
  const l = plans(k), old = k === today() ? leftover() : []; if (!l.length && k < today()) return '';
  return `<section><h2>Dự định${l.length ? `<small class="cnt">${planCount(k)}</small>` : ''}</h2>${l.length ? `<ul class="plan">${l.map((p) => planRow(p, k < today(), k)).join('')}</ul>` : k > today() ? '<p class="empty">Chưa có việc nào cho ngày này.</p>' : ''}
    ${k >= today() ? `<div class="acts two"><button class="ghost" data-a="plan" data-k="${k}">${IC.plus}${l.length ? 'Thêm việc' : 'Lên kế hoạch'}</button><button class="ghost" data-a="queue">Hàng đợi${queued().length ? `<small class="cnt">${queued().length}</small>` : ''}</button></div>` : ''}
    ${old.length ? `<h2>Còn lại từ hôm trước</h2><ul class="plan">${old.map((p) => planRow(p, true, '')).join('')}</ul>` : ''}</section>`;
}
/** Trong check-in tối: tích nốt việc đã làm, dời hoặc bỏ việc chưa xong */
function paintEve() {
  const box = $('#evplan'); if (!box) return; const l = plans(sheet.k);
  box.innerHTML = l.length ? `<h2>Dự định<small class="cnt">${planCount(sheet.k)}</small></h2><ul class="plan">${l.map((p) => planRow(p, true, sheet.k)).join('')}</ul>` : '';
}
/** Vẽ lại sau khi tích, dời, bỏ; không đụng tới chữ đang gõ trong bảng */
const replan = () => { if (st.locked) return; if (sheet?.type === 'queue') paintQlist(); else if (sheet) paintEve(); else render(); };
function setPlan(id, patch, msg) {
  const p = planOf(id); if (!p) return;
  const was = Object.fromEntries(Object.keys(patch).map((f) => [f, p[f] ?? '']));
  save(T_PLAN, { id, ...patch }); replan();
  if (msg) toast(msg, () => { save(T_PLAN, { id, ...was }); replan(); });
}
function movePlan(id, k) {
  const p = planOf(id); if (!p || !/^\d{4}-\d\d-\d\d$/.test(k) || (k === p.date && !waits(p))) return;
  if (k < today()) return toast('Chọn hôm nay hoặc ngày sau nhé');
  if (waits(p)) return setPlan(id, { date: k, state: '', ...(p.top && topFull(k, []) ? { top: '' } : {}) }, `Đã xếp vào ${dshort(k).toLowerCase()}`);
  setPlan(id, { date: k, moves: (Number(p.moves) || 0) + (k > p.date ? 1 : 0) }, `Đã dời sang ${dshort(k).toLowerCase()}`);
}
/** Bảng Hàng đợi: ghi nhanh việc chưa biết ngày nào làm, rồi xếp vào ngày khi muốn */
function openQueue() { const s = { type: 'queue', k: '', draft: 'kh:cho', items: [], notes: [] }; s.raw = drafts[s.draft] || ''; paintQueue(s); if (!queued().length) $('#raw').focus(); }
function paintQueue(s) {
  openSheet(s, 'Hàng đợi', `
    <textarea id="raw" rows="3" data-draft="${esc(s.draft)}" placeholder="Chợt nghĩ ra việc gì thì ghi vào đây, mỗi dòng một việc" aria-label="Việc chưa chọn ngày">${esc(s.raw)}</textarea><div id="qlist"></div>`,
  `<button class="primary ai" data-a="planai">${IC.spark}Nhờ AI rút việc</button><button class="primary" data-a="qadd">Thêm</button>`);
  paintQlist();
}
function paintQlist() {
  const l = queued(), mai = addDays(today(), 1);
  $('#qlist').innerHTML = l.length ? `<h2>Chưa chọn ngày<small class="cnt">${l.length}</small></h2><ul class="plan">${l.map((p) => { const id = esc(p.id); return `<li><div><button class="tick" role="checkbox" aria-checked="false" data-a="tick" data-id="${id}" aria-label="${esc(p.text)}"><i>${IC.check}</i></button>
    <button class="ptext" data-a="planedit" data-id="${id}">${esc(p.text)}<small>Ghi ${dshort(p.date).replace(/^H/, 'h')}</small></button>${p.top ? `<span class="star" title="Quan trọng">${IC.star}</span>` : ''}</div>
    <p><button data-a="planmove" data-id="${id}" data-k="${today()}">Hôm nay</button><button data-a="planmove" data-id="${id}" data-k="${mai}">Ngày mai</button>${dateChip('', `data-mv="${id}"`, 'Chọn ngày')}</p></li>`; }).join('')}</ul>` : '<p class="hint">Việc chưa biết ngày nào làm thì để ở đây. Khi thêm việc cho một ngày, bạn chọn lại từ danh sách này.</p>';
}
/** Danh sách hàng đợi để chọn vào ngày đang lên kế hoạch */
function pickQueue(s) {
  const l = s.k && !s.edit ? queued().filter((p) => !s.items.some((t) => t.id === p.id)) : [];
  return l.length ? `<h2>Lấy từ hàng đợi<small class="cnt">${l.length}</small></h2><ul class="plan pickq">${l.map((p) => `<li><button data-a="qpick" data-id="${esc(p.id)}">${IC.plus}<span class="ptext">${esc(p.text)}</span>${p.top ? `<span class="star" title="Quan trọng">${IC.star}</span>` : ''}</button></li>`).join('')}</ul>` : '';
}
/** Bước 1: nói hoặc gõ việc muốn làm */
function openPlan(k) { const s = { type: 'plan', k, draft: `kh:${k}`, items: [], notes: [] }; s.raw = drafts[s.draft] || ''; paintAsk(s); if (!$('.pickq')) $('#raw').focus(); } // có hàng đợi thì chưa bật bàn phím, để thấy danh sách
function paintAsk(s) {
  if (!s.k) return paintQueue(s);
  openSheet(s, `Lên kế hoạch${suffix(s.k)}`, `
    <textarea id="raw" rows="${queued().length ? 4 : 8}" data-draft="${esc(s.draft)}" placeholder="${s.k === today() ? 'Hôm nay bạn muốn làm gì?' : 'Ngày này bạn muốn làm gì?'}" aria-label="Việc muốn làm">${esc(s.raw)}</textarea>
    <p class="hint">Bấm micro rồi cứ nói thoải mái, AI rút thành từng việc. Nói "mai", "thứ sáu" thì việc tự vào đúng ngày.</p>${pickQueue(s)}`,
  `<button class="ghost" data-a="planhand">Tự gõ từng việc</button><button class="primary ai" data-a="planai">${IC.spark}Nhờ AI rút việc</button>`);
}
async function askPlan() {
  const s = sheet; s.raw = $('#raw').value.trim();
  if (!s.raw) return toast('Nói hoặc viết vài việc trước nhé');
  document.activeElement?.blur?.();
  openSheet(s, 'Đang rút việc…', '<div class="wait" role="status"><i></i><i></i><i></i><p>AI đang đọc, thường mất vài giây.</p></div>');
  let r;
  try { r = await api('ai.plan', { text: s.raw, today: today(), day: s.k, later: true }, 120000); } catch (e) { r = { ok: false, error: e.message }; if (e instanceof AuthError) hooks.auth(); }
  if (sheet !== s) return; // đã đóng; lời kể vẫn còn trong nháp
  if (!r.ok) { paintAsk(s); return toast(r.error || 'AI chưa trả lời được'); }
  s.unread = false; s.items = [...s.items.filter((t) => t.id), ...r.tasks]; s.notes = r.notes || []; paintItems(s);
}
const itemRows = (s) => `<ul class="plan edit">${s.items.map((t, i) => `<li><div><textarea rows="1" data-pt="${i}" placeholder="Việc cần làm" aria-label="Việc ${i + 1}">${esc(t.text)}</textarea>${s.edit ? '' : `<button class="ico" data-a="itemdel" data-v="${i}" aria-label="Xóa việc này">${IC.close}</button>`}</div>
      <p>${dateChip(t.date, `data-pd="${i}"`, t.date ? dshort(t.date) : 'Chọn ngày', t.date && t.date < today() ? t.date : today())}${s.done ? '' : `<button class="${t.date ? '' : 'on'}" aria-pressed="${!t.date}" data-a="itemwait" data-v="${i}">Hàng đợi</button>`}<button class="${t.top ? 'on' : ''}" aria-pressed="${!!t.top}" data-a="itemtop" data-v="${i}">${IC.star}Quan trọng</button></p></li>`).join('')}</ul>`;
const ITEM_ADD = `<button class="ghost" data-a="itemadd">${IC.plus}Thêm việc</button>`;
/** Bước 2: xem lại, sửa chữ, đổi ngày, đánh dấu quan trọng. Cũng dùng để sửa một việc đã lưu */
function paintItems(s, focus = -1) {
  const y = sheet === s ? $('#sheet .body')?.scrollTop : 0;
  openSheet(s, s.edit ? 'Sửa việc' : 'Xem lại rồi lưu', `${itemRows(s)}
    ${s.edit ? '' : ITEM_ADD + pickQueue(s)}
    ${s.notes.length ? `<h2>Không phải việc cần làm</h2><div class="grp edit side"><textarea rows="1" id="pnote" aria-label="Lưu vào nhật ký sáng">${esc(s.notes.join('\n'))}</textarea></div><p class="hint">Phần này được lưu vào nhật ký${s.k === today() ? ' sáng nay' : ' hôm nay'}. Không cần thì xóa đi.</p>` : ''}`,
  s.edit ? `<button class="ico danger" data-a="plandrop" data-id="${esc(s.edit)}" aria-label="Bỏ việc này">${IC.trash}</button><button class="primary" data-a="plansave">Lưu</button>`
    : `<button class="ghost" data-a="planback">Quay lại</button><button class="primary" data-a="plansave">${s.k ? 'Lưu kế hoạch' : 'Lưu'}</button>`);
  $('#sheet .body').scrollTop = y; if (focus >= 0) $(`[data-pt="${focus}"]`)?.focus();
}
function readItems() {
  $$('#sheet [data-tt]').forEach((t) => { sheet.tl[+t.dataset.tt].text = lines(t.value).join(' '); });
  $$('#sheet [data-ts]').forEach((t) => { sheet.tl[+t.dataset.ts].start = t.value.slice(0, 5); }); $$('#sheet [data-te]').forEach((t) => { sheet.tl[+t.dataset.te].end = t.value.slice(0, 5); });
  $$('#sheet [data-pt]').forEach((t) => { sheet.items[+t.dataset.pt].text = lines(t.value).join(' '); });
  if ($('#picked')) GKEYS.forEach((g) => { sheet.opts[sheet.pick][g] = $$(`#picked [data-gl=${g}]`).flatMap((t) => lines(t.value)).join('\n'); });
  if (sheet.type === 'tl' && $('#raw')) sheet.raw = $('#raw').value.trim();
  if ($('#pnote')) sheet.notes = lines($('#pnote').value);
}
/** Mỗi ngày tối đa 3 việc quan trọng */
const topFull = (k, items, skip) => !!k && plans(k).filter((p) => p.top && !items.some((t) => t.id === p.id)).length + items.filter((t) => t !== skip && t.top && t.date === k).length >= 3;
/** Lưu các việc; trả về số việc bị bỏ dấu quan trọng vì ngày đó đã đủ 3 */
function commitItems(list) {
  let over = 0; const free = queued().filter((p) => !list.some((t) => t.id === p.id));
  list.forEach((t) => { if (t.id) return; const i = free.findIndex((p) => p.text.toLowerCase() === t.text.toLowerCase()); if (i >= 0) t.id = free.splice(i, 1)[0].id; }); // trùng việc trong hàng đợi thì dùng lại, không tạo hai lần
  list.forEach((t, i) => { if (t.top && topFull(t.date, list.slice(0, i))) { t.top = false; over++; } });
  list.forEach((t, i) => {
    const old = t.id && planOf(t.id), row = { id: t.id || uid(), text: t.text, date: t.date || (old && waits(old) ? old.date : today()), top: t.top ? 'x' : '' };
    if (!t.date) row.state = 'Chờ'; else if (old && waits(old)) row.state = '';
    if (old) { if (t.date > old.date && !waits(old)) row.moves = (Number(old.moves) || 0) + 1; } else Object.assign(row, { state: row.state || '', createdAt: new Date(Date.now() + i).toISOString() });
    save(T_PLAN, row);
  });
  return over;
}
function savePlan() {
  readItems(); const s = sheet, now = new Date().toISOString(), list = s.items.filter((t) => t.text);
  if (!list.length && !s.notes.length) return toast(s.edit ? 'Việc chưa có chữ' : 'Chưa có việc nào');
  const over = commitItems(list);
  if (s.notes.length) { // tâm trạng, suy nghĩ lẫn trong lời kể: giữ lại ở nhật ký sáng hôm nay
    const e = journal(today()).find((x) => x.slot === 'Sáng');
    save(T_JOURNAL, e ? { id: e.id, side: [...lines(e.side), ...s.notes].join('\n'), raw: [e.raw, s.raw].filter(Boolean).join('\n\n') }
      : { id: uid(), date: today(), slot: 'Sáng', main: '', plus: '', minus: '', lesson: '', side: s.notes.join('\n'), raw: s.raw, createdAt: now });
  }
  if (s.notes.length && !day(today()).amAt) save(T_DAY, { id: today(), amAt: now });
  if (!s.edit && !s.unread) clearDraft(s.draft);
  const wait = list.filter((t) => !t.date).length, away = list.filter((t) => t.date && t.date !== s.k).length;
  closeSheet(); if (s.back || !s.k) openQueue();
  toast(over ? 'Đã lưu. Mỗi ngày chỉ giữ 3 việc quan trọng' : s.edit ? (wait && !s.back ? 'Đã cho vào hàng đợi' : 'Đã lưu') : !list.length ? 'Đã lưu vào nhật ký' : `Đã lưu ${list.length} việc${wait && s.k ? `, ${wait} việc vào hàng đợi` : ''}${away ? `, ${away} việc ở ngày khác` : ''}`);
}

/* ---------- Timeline: mấy giờ làm gì ---------- */
const tl = (k) => mergeTl(DB[T_TL].filter((t) => t.date === k).sort((a, b) => (Number(a.seq) || 0) - (Number(b.seq) || 0)), []); // xếp lại khi đọc, nên mốc lưu từ trước cũng đúng chỗ
/** Xếp đúng theo giờ từ 00:00, nên 02:00 đứng đầu ngày; mốc không có giờ đi theo mốc đứng trước nó */
const tlKeys = (list) => { let last = ''; return list.map((t) => { if (t.start) last = t.start; return [last, t]; }); };
const mergeTl = (a, b) => [...tlKeys(a), ...tlKeys(b)].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)).map((x) => x[1]);
function commitTl(items) {
  const now = new Date().toISOString(); let n = 0;
  for (const k of new Set(items.map((t) => t.date))) {
    const stay = tl(k).filter((x) => !items.some((t) => t.id === x.id)), same = (a, b) => a.start === b.start && a.text.toLowerCase() === b.text.toLowerCase();
    mergeTl(stay, items.filter((t) => t.date === k && (t.id || !stay.some((x) => same(x, t))))).forEach((t, seq) => {
      const old = t.id && DB[T_TL].find((x) => x.id === t.id), row = { date: k, start: t.start, end: t.start ? t.end : '', text: t.text, seq };
      if (old && Object.keys(row).every((f) => String(old[f] ?? '') === String(row[f] ?? ''))) return;
      if (!old) n++;
      save(T_TL, old ? { id: old.id, ...row } : { id: uid(), ...row, createdAt: now });
    });
  }
  return n;
}
const tlHtml = (list) => `<ol class="tl">${list.map((t) => `<li${t.start ? '' : ' class="no"'}><b>${esc(t.start)}${t.end ? `<small>${esc(t.end)}</small>` : ''}</b><span>${esc(t.text)}</span></li>`).join('')}</ol>`;
function tlSection(k) {
  const l = tl(k); if (!l.length && k > today()) return '';
  return `<section><h2>Timeline${l.length ? `<button class="mini" data-a="tledit" data-k="${k}">Sửa</button>` : ''}</h2>${l.length ? tlHtml(l) : `<button class="ghost" data-a="telltl">${IC.clock}Kể theo giờ</button>`}</section>`;
}
/** Các dòng sửa được. full: hiện đủ giờ kết thúc và ngày */
const tlRows = (s, full) => `<ul class="plan tle">${s.tl.map((t, i) => `<li><div><input type="time" value="${esc(t.start)}" data-ts="${i}" aria-label="Từ giờ"><textarea rows="1" data-tt="${i}" placeholder="Làm gì" aria-label="Làm gì">${esc(t.text)}</textarea><button class="ico" data-a="tldel" data-v="${i}" aria-label="Xóa mốc này">${IC.close}</button></div>
  ${full || t.end || t.date !== s.k ? `<p>${full || t.end ? `<label class="tend">đến<input type="time" value="${esc(t.end)}" data-te="${i}" aria-label="Đến giờ"></label>` : ''}${full || t.date !== s.k ? dateChip(t.date, `data-td="${i}"`, dshort(t.date), '') : ''}</p>` : ''}</li>`).join('')}</ul>
  <button class="ghost" data-a="tladd">${IC.plus}Thêm mốc</button>`;
/** Lời kể của cả ngày, bỏ phần ý tự gõ: AI đọc lại để sửa timeline */
const tlRaw = (k) => journal(k).map((e) => splitRaw(e.raw || '')[0].trim()).filter(Boolean).join('\n\n');
/** Chỉ làm timeline của ngày đang mở, chưa lưu gì cho tới khi bấm Lưu.
    more: đọc ô kể trong bảng này rồi thêm vào các mốc đang có; không thì đọc lại bài nhật ký để sửa cả timeline */
async function askTl(more) {
  readItems(); const s = sheet, old = s.tl.map((t) => ({ ...t })), kept = old.filter((t) => t.text);
  if (more && !s.raw) { $('#raw').focus(); return toast('Nói hoặc viết vài câu trước nhé'); }
  document.activeElement?.blur?.(); openSheet(s, more ? 'Đang điền timeline…' : 'Đang sửa timeline…', waitHtml);
  let r;
  try { r = await api('ai.all', { text: more ? s.raw : tlRaw(s.k), slot: '', today: today(), day: s.k, open: [], done: [], have: { tasks: [], timeline: more ? kept.map((t) => `${t.start} ${t.text}`.trim()) : [] } }, 120000); }
  catch (e) { r = { ok: false, error: e.message }; if (e instanceof AuthError) hooks.auth(); }
  if (sheet !== s) return;
  const l = r.ok ? r.timeline.filter((t) => t.date === s.k) : [];
  if (!l.length) { paintTl(s); return toast(r.ok ? 'AI không thấy mốc giờ nào trong lời kể' : r.error || 'AI chưa trả lời được'); }
  if (more) {
    const add = l.filter((t) => !kept.some((x) => x.start === t.start && x.text.toLowerCase() === t.text.toLowerCase()));
    s.tl = mergeTl(kept, add); s.before = old; s.told = s.raw; s.raw = ''; paintTl(s); $('#sheet .body').scrollTop = 0; // lời kể vẫn còn trong nháp tới khi lưu
    return toast(add.length ? `AI đã điền ${add.length} mốc` : 'Các mốc này đã có rồi');
  }
  const free = tl(s.k); // mốc trùng giờ hoặc trùng việc thì sửa ngay trên dòng cũ
  s.tl = l.map((t) => { const i = free.findIndex((x) => (t.start && x.start === t.start) || x.text.toLowerCase() === t.text.toLowerCase()); return i < 0 ? t : { ...t, id: free.splice(i, 1)[0].id }; });
  s.before = old; paintTl(s); $('#sheet .body').scrollTop = 0; toast('AI đã sửa lại timeline');
}
/** Bảng riêng của timeline: gõ tay từng mốc, hoặc kể một lượt cho AI điền. Không đụng tới nhật ký và kế hoạch */
function openTl(k) {
  const l = tl(k), draft = `${k}:tl`;
  paintTl({ type: 'tl', k, draft, raw: drafts[draft] || '', items: [], notes: [], tl: l.length ? l.map((t) => ({ ...t })) : [{ date: k, start: '', end: '', text: '' }], ids: l.map((t) => t.id) });
}
function paintTl(s) {
  const y = sheet === s ? $('#sheet .body')?.scrollTop : 0, raws = journal(s.k).map((e) => e.raw).filter(Boolean);
  openSheet(s, `Timeline${suffix(s.k)}`, `${s.before ? '<p class="hint aisay" id="tlnew">${IC.spark}AI vừa điền timeline. Xem lại rồi bấm Lưu.</p>' : ''}${tlRows(s, true)}
    ${s.before ? '<div class="undo"><button class="ghost" data-a="tlundo">Trả lại bản cũ</button></div>' : ''}
    <h2>${s.tl.some((t) => t.text) ? 'Kể thêm cho AI điền' : 'Hoặc kể cho AI điền'}</h2>
    <textarea id="raw" rows="3" data-draft="${esc(s.draft)}" placeholder="Ví dụ: bảy rưỡi dậy, tám giờ tới mười giờ dựng video, trưa ăn với Hà…" aria-label="Kể theo giờ cho AI">${esc(s.raw)}</textarea>
    <button class="primary ai" data-a="tltell">${IC.spark}Nhờ AI điền giờ</button>
    ${raws.length ? `<h2>Lời kể gốc</h2>${tlRaw(s.k) ? `<button class="primary ai" data-a="tlai">${IC.spark}${s.ids.length ? 'Nhờ AI sửa lại theo lời kể này' : 'Lấy giờ từ lời kể này'}</button>` : ''}<p class="raw mut">${esc(raws.join('\n\n'))}</p>` : ''}`, '<button class="primary" data-a="tlsave">Lưu</button>');
  $('#sheet .body').scrollTop = y;
}

/* ---------- Hôm nay ---------- */
/** Khung ảnh đầu trang: vuốt trái phải trong ngày. Chưa có ảnh thì nhắc chụp, kèm bài học hôm trước */
function hero(k, pics, lessons) {
  const edit = canEdit(k), add = (cls, body) => `<button class="${cls}" data-a="addphoto" data-k="${k}" aria-label="Thêm ảnh">${body}</button>`;
  if (!pics.length) return `<section class="hero none">${lessons.length ? `<div class="recall"><small>Bài học hôm trước</small><p>${lessons.map(esc).join('<br>')}</p></div>` : ''}
    ${edit ? add('hask', `${IC.cam}<span>${k === today() ? 'Chụp ảnh ngày hôm nay' : 'Thêm ảnh cho ngày này'}</span>`) : ''}</section>`;
  return `<section class="hero"><div class="roll">${pics.map((p) => `<button data-a="photo" data-id="${esc(p.id)}" aria-label="Xem ảnh lúc ${esc(when(p))}"><img data-photo="${esc(p.id)}" alt=""><span>${esc([when(p), p.place].filter(Boolean).join(' · '))}</span></button>`).join('')}</div>
    ${pics.length > 1 ? '<b class="hnum"></b>' : ''}${edit ? add('hadd', IC.plus) : ''}</section>`;
}
/** Vẽ lại trang thì vẫn đứng ở ảnh đang xem; mặc định là ảnh mới nhất */
function placeHero() {
  const r = $('.roll'); if (!r) return;
  const l = [...r.children], i = l.findIndex((b) => b.dataset.id === st.hero); r.scrollLeft = (i < 0 ? l.length - 1 : i) * r.clientWidth; countHero(r);
}
function countHero(r) { const i = Math.round(r.scrollLeft / r.clientWidth) || 0, n = $('.hnum'); if (n) n.textContent = `${i + 1}/${r.children.length}`; return r.children[i]; }
document.addEventListener('scroll', (ev) => { if (ev.target.matches?.('.roll') && ev.target.clientWidth) st.hero = countHero(ev.target)?.dataset.id; }, { capture: true, passive: true });
function card(e) {
  const body = condensed(e) ? groupsHtml(e) : e.parts ? `<p class="mut">${e.parts === '0 ý' ? 'Đã xóa hết ý, còn lời kể gốc' : `Đã tách ra ${esc(e.parts)}`}</p>` : `<p class="rawcut">${esc(e.raw)}</p><small class="mut">Chưa rút gọn</small>`;
  const act = e.old ? `data-a="openold" data-k="${e.date}"` : `data-a="openj" data-id="${esc(e.id)}"`;
  return `<article class="jr" ${act}><button ${act}><b>${esc(e.slot || 'Ghi thêm')}</b><span>${wrote(e.createdAt, e.date)}</span>${IC.right}</button>${body}</article>`;
}
/** Mọi thứ của một ngày, gộp theo nhóm */
function dayGroups(k) {
  const all = [{ main: plans(k).filter(isDone).map((p) => p.text).join('\n') }, oldGroups(k), ...journal(k)];
  return Object.fromEntries(GKEYS.map((g) => [g, [...new Set(all.flatMap((o) => lines(o[g])))].join('\n')]));
}
/** Cả ngày gộp vào một thẻ theo 5 nhóm. Chạm một nhóm để xem từng lần ghi */
function lookBack(k, old, list) {
  const o = dayGroups(k), full = GKEYS.filter((g) => lines(o[g]).length), rest = GKEYS.filter((g) => !full.includes(g)), n = list.length + (old ? 1 : 0), raws = rawsOf(k);
  const row = (cls, act, name, note, body) => `<div class="grp ${cls}" ${act}><button ${act} aria-label="${name}, xem chi tiết"><b>${name}</b><span>${note}</span>${IC.right}</button>${body}</div>`;
  return `<section><h2>Nhìn lại</h2>${full.length || raws.length ? `<article class="jr look">${full.map((g) => row(GROUPS[g][1], `data-a="grp" data-k="${k}" data-v="${g}"`, GROUPS[g][0], '', `<ul>${lines(o[g]).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`)).join('')}
      ${raws.map((e) => row('todo', `data-a="openj" data-id="${esc(e.id)}"`, 'Chưa sắp xếp', wrote(e.createdAt, k), `<p class="rawcut">${esc(e.raw)}</p>`)).join('')}</article>` : '<p class="empty">Chưa có gì. Chạm nút + rồi cứ nói thoải mái.</p>'}
    ${rest.length ? `<div class="adds">${rest.map((g) => `<button class="${GROUPS[g][1]}" data-a="grp" data-k="${k}" data-v="${g}" aria-label="Thêm ${GROUPS[g][0]}">${IC.plus}${GROUPS[g][0]}</button>`).join('')}</div>` : ''}
    ${n ? `<button class="allj" data-a="allj" data-k="${k}">Xem ${n} lần ghi và lời kể gốc${IC.right}</button>` : ''}</section>`;
}
/** Chi tiết một nhóm trong ngày: ý nào ghi lúc mấy giờ, kể hay tự gõ; sửa, xóa, thêm tại chỗ */
function openGrp(k, g) {
  const name = GROUPS[g][0], old = oldPost(k), src = journal(k).filter((e) => lines(e[g]).length), done = g === 'main' ? plans(k).filter(isDone) : [];
  const how = (e) => { const own = splitRaw(e.raw || ''), l = lines(e[g]), n = l.filter((x) => !own[0].trim() || own[1].includes(x)).length; return n === l.length ? 'Tự gõ' : n ? 'Lời kể và tự gõ' : 'Lời kể'; };
  const head = (time, note, btn = '') => `<h2 class="srch"><b>${time}</b>${note}${btn}</h2>`;
  openSheet({ type: 'grp', k, g, src: src.map((e) => e.id) }, name + suffix(k), `
    ${src.map((e) => `${head(wrote(e.createdAt, k), [e.slot, how(e)].filter(Boolean).join(' · '), `<button class="mini" data-a="gopen" data-id="${esc(e.id)}">${splitRaw(e.raw || '')[0].trim() ? 'Xem lời kể' : 'Mở bài'}</button>`)}
      <div class="grp edit ${GROUPS[g][1]}">${lines(e[g]).map((x) => `<div class="ln"><textarea rows="1" data-ge="${esc(e.id)}" aria-label="${name}">${esc(x)}</textarea><button class="ico" data-a="gdel" aria-label="Xóa ý này">${IC.close}</button></div>`).join('')}</div>`).join('')}
    ${done.map((p) => `${head(p.doneAt ? wrote(p.doneAt, k) : '', 'Tích xong ở mục Dự định')}<div class="grp ${GROUPS[g][1]}"><ul><li>${esc(p.text)}</li></ul></div>`).join('')}
    ${old && lines(old[g]).length ? `${head('', 'Ghi kiểu cũ', `<button class="mini" data-a="openold" data-k="${k}">Mở bài</button>`)}<div class="grp ${GROUPS[g][1]}"><ul>${lines(old[g]).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    <h2>Thêm ý</h2><textarea id="gadd" rows="2" placeholder="Gõ, hoặc bấm micro trên bàn phím rồi nói. Mỗi dòng một ý" aria-label="Thêm ý vào ${name}"></textarea>`,
  '<button class="primary" data-a="gsave">Lưu</button>');
  if (!src.length && !done.length && !(old && lines(old[g]).length)) $('#gadd').focus();
}
/** Ghi các chỗ vừa sửa trong màn chi tiết nhóm; trả về hàm hoàn tác, hoặc null nếu không có gì đổi */
function commitGrp() {
  const s = sheet, was = [], days = [], now = new Date().toISOString(), add = lines($('#gadd').value).join('\n'); let made = '';
  for (const id of s.src) {
    const e = DB[T_JOURNAL].find((x) => x.id === id), v = $$('#sheet [data-ge]').filter((t) => t.dataset.ge === id).flatMap((t) => lines(t.value)).join('\n');
    if (!e || v === lines(e[s.g]).join('\n')) continue;
    was.push({ ...e });
    if (v || GKEYS.some((g) => g !== s.g && lines(e[g]).length)) save(T_JOURNAL, { id, [s.g]: v });
    else if (e.raw || e.parts) save(T_JOURNAL, { id, [s.g]: '', parts: e.parts || '0 ý' }); // còn lời kể gốc thì giữ bài
    else { remove(T_JOURNAL, id); const f = { 'Sáng': 'amAt', 'Tối': 'pmAt' }[e.slot]; if (f && day(e.date)[f]) { days.push({ id: e.date, [f]: day(e.date)[f] }); save(T_DAY, { id: e.date, [f]: '' }); } }
  }
  if (add) { made = uid(); save(T_JOURNAL, { id: made, date: s.k, slot: '', ...Object.fromEntries(GKEYS.map((g) => [g, g === s.g ? add : ''])), raw: '', createdAt: now }); }
  return was.length || made ? () => { was.forEach((e) => save(T_JOURNAL, e)); days.forEach((d) => save(T_DAY, d)); if (made) remove(T_JOURNAL, made); refresh(); } : null;
}
function viewToday() {
  const k = st.date, d = day(k), list = journal(k), pics = photos(k), old = oldPost(k);
  const lessons = lines(dayGroups(addDays(k, -1)).lesson);
  return `<div class="datebar"><button class="ico" data-a="shift" data-v="-1" aria-label="Ngày trước">${IC.left}</button>
      <h1>${esc(dayName(k))}<small>${esc(fmt(k, { day: 'numeric', month: 'long', year: 'numeric' }))}${d.score ? ` · ${esc(d.score)}/10 điểm` : ''}</small></h1>
      <button class="ico" data-a="shift" data-v="1" aria-label="Ngày sau">${IC.right}</button></div>
    ${k > today() ? planSection(k) + tlSection(k) + '<button class="ghost back" data-a="tab" data-v="today">Về hôm nay</button>' : `${hero(k, pics, lessons)}
    ${planSection(k)}
    ${tlSection(k)}
    ${extCard(k)}
    ${lessons.length && pics.length ? `<section><h2>Bài học hôm trước</h2><blockquote>${lessons.map(esc).join('<br>')}</blockquote></section>` : ''}
    ${lookBack(k, old, list)}
    ${installHint()}`}`;
}
function installHint() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone || LS.get('noinstall', false)) return '';
  const ios = /iPhone|iPad/.test(navigator.userAgent), and = /Android/.test(navigator.userAgent);
  if (!ios && !and) return '';
  return `<aside class="install"><span>Để chạy toàn màn hình: ${ios ? 'mở bằng Safari → Chia sẻ → <b>Thêm vào MH chính</b>' : 'Chrome → ⋮ → <b>Thêm vào màn hình chính</b>'}.</span><button class="ico" data-a="noinstall" aria-label="Ẩn hướng dẫn">${IC.close}</button></aside>`;
}

/* ---------- Nhật ký tổng ---------- */
const weekStart = (n) => { const t = today(); return addDays(t, -((toDate(t).getDay() + 6) % 7) + n * 7); };
const dm = (k) => `${+k.slice(8)}/${+k.slice(5, 7)}`;
function dayBlock(k) {
  const g = dayGroups(k), raws = rawsOf(k);
  if (k > today()) return `<section class="lday"><button class="lhead" data-a="open" data-k="${k}"><h2>${esc(dayName(k))}<small>${dm(k)}</small></h2></button></section>${planSection(k)}`;
  return `<section class="lday"><button class="lhead" data-a="open" data-k="${k}"><h2>${esc(dayName(k))}<small>${dm(k)}</small></h2>${scoreTag(k)}</button>${planCount(k) ? `<p class="xline"><span>Dự định ${planCount(k)}</span></p>` : ''}${extLine(k)}
    ${groupsHtml(g)}${raws.map((e) => `<p class="rawcut">${esc(e.raw)}</p><small class="mut">Chưa rút gọn</small>`).join('')}${strip(photos(k))}</section>`;
}
const VIEWS = { list: 'Danh sách', table: 'Bảng', group: 'Nhóm', cal: 'Lịch', tl: 'Timeline' };
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'], wd = (k) => WD[toDate(k).getDay()];
const rawsOf = (k) => journal(k).filter((e) => !condensed(e) && !e.parts);
const bullets = (t) => `<ul>${lines(t).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
const scoreTag = (k) => (day(k).score ? `<b class="score">${esc(day(k).score)}</b>` : '');
function extCells(k) {
  const x = extOf(k); if (!x) return '<td></td><td></td>';
  return `<td>${x.hs.length ? `<b>${x.hs.length - x.left.length}/${x.hs.length}</b>${x.left.length ? `<small>Bỏ lỡ: ${esc(x.left.map((h) => h.name).join(', '))}</small>` : ''}` : ''}</td>
    <td>${x.food ? `<b>${x.food.text}</b><small>${num(x.food.kcal)} kcal, đạm ${num(x.food.protein)} g</small>` : ''}</td>`;
}
function tableOf(days) {
  return `<div class="tblwrap" tabindex="0" role="region" aria-label="Bảng nhật ký, kéo ngang để xem thêm cột"><table class="tbl${EXT ? ' more' : ''}"><thead><tr><th scope="col">Ngày</th>${GKEYS.map((g) => `<th scope="col" class="${GROUPS[g][1]}">${GROUPS[g][0]}</th>`).join('')}${EXT ? '<th scope="col">Habit</th><th scope="col">Ăn uống</th>' : ''}</tr></thead>
    <tbody>${days.map((k) => { const o = dayGroups(k); return `<tr><th scope="row"><button data-a="open" data-k="${k}" aria-label="Mở ngày ${dm(k)}">${wd(k)}<small>${dm(k)}</small>${scoreTag(k)}</button></th>
      ${GKEYS.map((g) => `<td class="grp ${GROUPS[g][1]}">${bullets(o[g])}${g === 'main' ? rawsOf(k).map((e) => `<p class="rawcut">${esc(e.raw)}</p><small class="mut">Chưa rút gọn</small>`).join('') : ''}</td>`).join('')}${EXT ? extCells(k) : ''}</tr>`; }).join('')}</tbody></table></div>`;
}
function groupsOf(days) {
  return GKEYS.map((g) => {
    const items = days.flatMap((k) => lines(dayGroups(k)[g]).map((x) => [k, x]));
    return items.length ? `<section class="gsec ${GROUPS[g][1]}"><h2>${GROUPS[g][0]}<small>${items.length}</small></h2>${items.map(([k, x], i) => `<button data-a="open" data-k="${k}"><b>${i && items[i - 1][0] === k ? '' : wd(k)}</b><span>${esc(x)}</span></button>`).join('')}</section>` : '';
  }).join('');
}
const tlOf = (days) => days.filter((k) => tl(k).length).map((k) => `<section class="lday"><button class="lhead" data-a="open" data-k="${k}"><h2>${esc(dayName(k))}<small>${dm(k)}</small></h2>${scoreTag(k)}</button>${tlHtml(tl(k))}</section>`).join('');
const navbar = (a, title, sub, off, unit) => `<div class="week"><button class="ico" data-a="${a}" data-v="-1" aria-label="${unit} trước">${IC.left}</button><p>${title}<small>${sub}</small></p>
  <button class="ico" data-a="${a}" data-v="1" aria-label="${unit} sau" ${off >= 0 ? 'disabled' : ''}>${IC.right}</button></div>`;
function summary(days) {
  const sc = days.map((k) => Number(day(k).score)).filter(Boolean);
  return `${days.length} ngày có ghi${sc.length ? `, điểm trung bình ${(sc.reduce((a, b) => a + b, 0) / sc.length).toFixed(1).replace('.', ',')}` : ''}`;
}
function monthView() {
  const t = toDate(today()), first = new Date(t.getFullYear(), t.getMonth() + st.month, 1), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const keys = Array.from({ length: n }, (_, i) => addDays(dkey(first), i)), used = keys.filter(hasDay);
  const sel = keys.includes(st.pick) ? st.pick : used[used.length - 1] || '';
  return navbar('month', `<b>Tháng ${first.getMonth() + 1}</b> ${first.getFullYear()}`, summary(used), st.month - 12, 'Tháng') + `
    <div class="cal">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<i>${WD[i]}</i>`).join('')}${'<span></span>'.repeat((first.getDay() + 6) % 7)}${keys.map((k) => {
    const d = day(k), o = dayGroups(k), has = used.includes(k);
    return `<button data-a="calday" data-k="${k}" aria-pressed="${k === sel}" class="${k === today() ? 'now' : k > today() ? 'next' : ''}" style="--s:${(Number(d.score) || 0) * 6}%" aria-label="Ngày ${dm(k)}${d.score ? `, ${esc(d.score)} điểm` : ''}${k >= today() && plans(k).some((p) => !p.state) ? ', có việc dự định' : ''}">
      <small>${+k.slice(8)}</small><b>${esc(d.score || '')}</b><span>${GKEYS.filter((g) => o[g]).map((g) => `<em class="${GROUPS[g][1]}"></em>`).join('')}${k >= today() && plans(k).some((p) => !p.state) ? '<em class="todo"></em>' : ''}</span></button>`;
  }).join('')}</div>${sel ? dayBlock(sel) + (hasDay(sel) || sel > today() ? '' : `<button class="ghost" data-a="open" data-k="${sel}">Viết cho ngày này</button>`) : '<p class="empty">Tháng này chưa có gì.</p>'}`;
}
const hasDay = (k) => journal(k).length || plans(k).some(isDone) || (k <= today() && tl(k).length) || condensed(oldGroups(k)) || day(k).score || photos(k).length;
function logList() {
  const q = st.q.trim().toLowerCase();
  if (q) {
    const keys = [...new Set([T_DAY, T_ENTRY, T_JOURNAL, T_PLAN, T_TL].flatMap((t) => DB[t].map((r) => r.date || r.id)))].sort().reverse()
      .filter((k) => (Object.values(dayGroups(k)).join('\n') + journal(k).map((e) => e.raw).join('\n') + tl(k).map((t) => t.text).join('\n')).toLowerCase().includes(q));
    return keys.length ? (st.view === 'table' ? tableOf(keys.slice(0, st.limit)) : st.view === 'tl' ? tlOf(keys.slice(0, st.limit)) : keys.slice(0, st.limit).map(dayBlock).join('')) + (keys.length > st.limit ? '<button class="ghost" data-a="more">Xem thêm ngày cũ</button>' : '') : '<p class="empty">Không có ngày nào khớp.</p>';
  }
  if (st.view === 'cal') return monthView();
  const from = weekStart(st.week), days = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter(hasDay);
  const name = st.week === 0 ? 'Tuần này' : st.week === -1 ? 'Tuần trước' : 'Tuần';
  const show = { table: tableOf, group: groupsOf, tl: tlOf }[st.view] || ((l) => l.map(dayBlock).join(''));
  return navbar('week', `<b>${name}</b> ${dm(from)} – ${dm(addDays(from, 6))}`, summary(days), st.week, 'Tuần') + (days.length ? show(days) || `<p class="empty">Tuần này ${st.view === 'tl' ? 'chưa có mốc giờ nào' : 'chưa có ý nào được rút gọn'}.</p>` : '<p class="empty">Tuần này chưa có gì.</p>');
}
function viewLog() {
  return `<div class="datebar"><h1>Nhật ký</h1></div>
    <input type="search" id="q" placeholder="Tìm trong mọi ngày" value="${esc(st.q)}" aria-label="Tìm trong mọi ngày">
    <div class="views" role="group" aria-label="Dạng xem">${Object.entries(VIEWS).map(([v, n]) => `<button data-a="view" data-v="${v}" aria-pressed="${st.view === v}">${IC[v] || IC.clock}${n}</button>`).join('')}</div><div id="log">${logList()}</div>`;
}
function paintLog() { $('#view').classList.toggle('wide', st.view === 'table'); $('#log').innerHTML = logList(); loadImages($('#log')); }

/* ---------- Bảng nhập ---------- */
let sheet = null; // { type, ... }
function openSheet(s, title, body, foot = '') {
  sheet = s;
  const el = $('#sheet'); el.setAttribute('aria-label', title);
  el.innerHTML = `<div class="sh"><header><h1>${esc(title)}</h1><button class="ico" data-a="close" aria-label="Đóng">${IC.close}</button></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`;
  el.hidden = false; $('#app').inert = true; document.body.classList.add('modal');
  $$('textarea', el).forEach(grow);
}
function closeSheet() { sheet = null; $('#sheet').hidden = true; $('#sheet').innerHTML = ''; $('#app').inert = false; document.body.classList.remove('modal'); render(); }
const grow = (t) => { const b = t.closest('.body'), y = b?.scrollTop; t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; if (b) b.scrollTop = y; };
const suffix = (k) => (k === today() ? '' : k > addDays(today(), 1) ? ` · ${dshort(k)}` : ` · ${dayName(k)}`);
const PH = { 'Sáng': 'Sáng nay bạn thấy thế nào? Hôm nay định làm gì?', 'Tối': 'Hôm nay có gì? Làm được gì, chưa được gì, học được gì?' };

/** Mở bài mới (chỉ có k, slot) hoặc bài đã lưu (e) */
function openJournal(e, k, slot) {
  const s = { type: 'journal', id: e?.id || '', k: e?.date || k, slot: e ? e.slot : slot, old: !!e?.old, createdAt: e?.createdAt || '' };
  s.draft = s.id || (s.old ? `${s.k}:cu` : `${s.k}:nk:${s.slot}`);
  s.raw = drafts[s.draft] ?? e?.raw ?? '';
  s.groups = e ? Object.fromEntries(GKEYS.map((g) => [g, e[g] || ''])) : {};
  s.base = e?.raw ? { ...s.groups } : {}; // ý đã có trong bản gốc; còn lại là ý tự gõ, AI không được bỏ
  Object.assign(s.groups, drafts[s.draft + ':g']);
  s.score = Number(day(s.k).score) || 0;
  paintJournal(s);
  if (!e && !$('#evplan li')) $('#raw').focus(); // có việc cần tích thì chưa bật bàn phím
}
const grpBox = (g, v = '') => `<div class="grp edit ${GROUPS[g][1]}"><h3>${GROUPS[g][0]}</h3><textarea rows="1" data-g="${g}" placeholder="Mỗi dòng một ý" aria-label="${GROUPS[g][0]}, mỗi dòng một ý">${esc(v)}</textarea></div>`;
const paintAdds = () => { $('#adds').innerHTML = GKEYS.filter((g) => !$(`#grps [data-g=${g}]`)).map((g) => `<button type="button" class="${GROUPS[g][1]}" data-a="addgrp" data-v="${g}" aria-label="Tự gõ ${GROUPS[g][0]}">${IC.plus}${GROUPS[g][0]}</button>`).join(''); };
/** Cuối bản gốc có thể có phần "Tự ghi:" chép lại các ý tự gõ, để lần sau gọn lại vẫn nhận ra */
const OWN = '\n\nTự ghi:\n';
const splitRaw = (raw) => { const i = raw.lastIndexOf(OWN); return i < 0 ? [raw, ''] : [raw.slice(0, i), raw.slice(i + OWN.length)]; };
/** Các ý tự gõ: không do AI viết ra từ bản gốc */
const handOf = (s) => { const own = splitRaw(s.raw)[1]; return Object.fromEntries(GKEYS.map((g) => { const ai = lines(s.base[g]).filter((x) => !own.includes(x)); return [g, lines(s.groups[g]).filter((x) => !ai.includes(x))]; })); };
function paintJournal(s) {
  const title = (s.slot ? `Check-in ${s.slot.toLowerCase()}` : 'Viết nhật ký') + suffix(s.k), has = condensed(s.groups);
  if (!canEdit(s.k)) return openSheet(s, title, `${groupsHtml(s.groups)}${s.raw ? `<h2>Bản gốc</h2><p class="raw">${esc(s.raw)}</p>` : ''}`);
  openSheet(s, title, `
    ${extNote(s)}${s.slot === 'Tối' ? '<div id="evplan"></div>' : ''}<div id="grps">${GKEYS.filter((g) => lines(s.groups[g]).length).map((g) => grpBox(g, s.groups[g])).join('')}</div>
    <div id="adds" role="group" aria-label="Tự gõ theo nhóm"></div>
    ${s.raw && condensed(s.base) ? '<h2>Bản gốc</h2>' : ''}<textarea id="raw" rows="${has ? 4 : 9}" data-draft="${esc(s.draft)}" placeholder="${esc(PH[s.slot] || 'Hôm nay có gì? Làm được gì, chưa được gì, định làm gì?')}" aria-label="Nội dung nhật ký">${esc(s.raw)}</textarea>
    ${has ? '' : '<p class="hint">Nói một lượt mọi thứ: mấy giờ làm gì, điều tốt, điều chưa tốt, bài học, hôm nay hay thứ sáu định làm gì. AI tự tách vào từng mục. Muốn tự gõ thì chạm một nhóm ở trên.</p>'}
    ${s.slot !== 'Sáng' ? '<h2>Chấm điểm ngày này</h2><div class="scale ten" id="score"></div>' : ''}`,
  `${s.id || s.old ? `<button class="ico danger" data-a="del" aria-label="Xóa">${IC.trash}</button>` : ''}<button class="primary ai" data-a="ai">${IC.spark}${condensed(s.base) ? 'Sắp xếp lại' : 'Nhờ AI sắp xếp'}</button><button class="primary" data-a="saveraw">${has || s.id || s.old ? 'Lưu' : 'Lưu nguyên'}</button>`);
  paintAdds(); paintScale(); paintEve();
}
function paintScale() {
  const s = $('#score');
  if (s) s.innerHTML = Array.from({ length: 10 }, (_, i) => `<button type="button" data-a="score" data-v="${i + 1}" aria-pressed="${sheet.score === i + 1}">${i + 1}</button>`).join('');
}
/** Đọc lại các ô đang gõ vào sheet */
function readJournal() {
  if ($('#raw')) sheet.raw = $('#raw').value.trim();
  $$('#sheet [data-g]').forEach((t) => { sheet.groups[t.dataset.g] = lines(t.value).join('\n'); });
}
const waitHtml = '<div class="wait" role="status"><i></i><i></i><i></i><p>AI đang đọc bài của bạn, thường mất vài giây.</p></div>';
/** parts: các phần cần làm lại ở màn xem lại (tl, plan, nk); không có thì làm từ đầu cả ba */
async function askAI(parts) {
  const s = sheet, want = (p) => !parts || parts.includes(p); if (parts) readItems(); else readJournal();
  if (!s.raw) return toast(condensed(s.groups) ? 'Ý tự gõ thì bấm Lưu là xong. AI chỉ xử lý phần kể ở ô bên dưới' : 'Nói hoặc viết vài câu trước nhé');
  document.activeElement?.blur?.();
  openSheet(s, 'Đang sắp xếp…', waitHtml);
  const from = s.k < today() ? s.k : today(), known = DB[T_PLAN].filter((p) => p.date >= from && p.state !== 'Bỏ' && !waits(p));
  const open = [...plans(s.k).filter((p) => !isDone(p)), ...(s.k === today() ? leftover() : []), ...queued()];
  let r;
  try {
    r = await api('ai.all', { later: true, text: splitRaw(s.raw)[0], slot: s.slot, today: today(), day: s.k, open: open.map((p) => p.text), done: plans(s.k).filter(isDone).map((p) => p.text),
      have: { tasks: known.filter((p) => !isDone(p)).map((p) => `${p.text} (${p.date})`), timeline: tl(s.k).map((t) => `${t.start} ${t.text}`.trim()) } }, 120000);
  } catch (e) { r = { ok: false, error: e.message }; if (e instanceof AuthError) hooks.auth(); }
  if (sheet !== s) return; // đã đóng bảng trong lúc chờ; bài vẫn còn trong nháp
  if (!r.ok) { if (parts) paintReview(s); else paintJournal(s); return toast(r.error || 'AI chưa trả lời được'); }
  const hand = handOf(s); // ý tự gõ giữ nguyên trong cả 3 bản
  if (want('nk')) s.opts = r.options.map((o) => Object.fromEntries(GKEYS.map((g) => [g, [...new Set([...hand[g], ...lines(o[g])])].join('\n')]))); if (!parts) s.pick = 1;
  const dup = (t) => (t.date ? known.filter((p) => p.date === t.date) : queued()).some((p) => p.text.toLowerCase() === t.text.toLowerCase());
  if (want('tl')) s.tl = r.timeline.filter((t) => !tl(t.date).some((x) => x.start === t.start && x.text.toLowerCase() === t.text.toLowerCase()));
  if (want('plan')) { s.items = r.tasks.filter((t) => !dup(t)); s.did = r.done.map((i) => ({ id: open[i].id, on: true })); }
  s.notes = []; s.redo = null; paintReview(s); if (parts) toast(`Đã làm lại ${parts.map((p) => REDO[p].toLowerCase()).join(', ')}`);
}
/** Từng ý của bản đang chọn, sửa và xóa được. add: nhóm đang thêm một ý mới */
const REDO = { tl: 'Timeline', plan: 'Kế hoạch', nk: 'Nhìn lại' };
const redoHtml = (s) => (s.redo ? `<h2>Làm lại phần nào?</h2><ul class="plan" id="redo">${Object.entries(REDO).map(([p, n]) => `<li><div><button class="tick wide" role="checkbox" aria-checked="${s.redo.includes(p)}" data-a="redopick" data-v="${p}"><i>${IC.check}</i><span class="ptext">${n}</span></button></div></li>`).join('')}</ul>
    <p class="hint">Phần được tích sẽ viết lại từ đầu, chỗ đã sửa trong đó sẽ mất. Phần không tích giữ nguyên.</p><div class="acts"><button class="ghost" data-a="redo">Thôi</button><button class="primary ai" data-a="redogo" ${s.redo.length ? '' : 'disabled'}>${IC.spark}Làm lại</button></div>`
  : `<button class="primary ai again" data-a="redo">${IC.spark}Nhờ AI làm lại</button>`);
const pickedHtml = (s, add) => GKEYS.map((g) => [g, [...lines(s.opts[s.pick][g]), ...(g === add ? [''] : [])]]).filter((x) => x[1].length).map(([g, l]) => `<div class="grp edit ${GROUPS[g][1]}"><h3>${GROUPS[g][0]}</h3>${l.map((x) => `<div class="ln"><textarea rows="1" data-gl="${g}" placeholder="Thêm ý" aria-label="${GROUPS[g][0]}">${esc(x)}</textarea><button class="ico" data-a="lndel" aria-label="Xóa ý này">${IC.close}</button></div>`).join('')}</div>`).join('')
  + `<div class="adds">${GKEYS.map((g) => `<button class="${GROUPS[g][1]}" data-a="lnadd" data-v="${g}" aria-label="Thêm ý vào ${GROUPS[g][0]}">${IC.plus}${GROUPS[g][0]}</button>`).join('')}</div>`;
function paintPicked(add) { const b = $('#picked'); b.innerHTML = pickedHtml(sheet, add); $$('textarea', b).forEach(grow); if (add) { const l = $$(`[data-gl=${add}]`, b); l[l.length - 1].focus(); } }
/** Xem lại mọi thứ AI tách ra trước khi lưu */
function paintReview(s, focus = -1) {
  const y = sheet === s && s.seen ? $('#sheet .body')?.scrollTop : 0; s.seen = true;
  openSheet(s, 'Xem lại rồi lưu', `
    ${s.tl.length ? `<h2>Timeline<small class="cnt">${s.tl.length}</small></h2>${tlRows(s)}` : ''}
    ${s.did.length ? `<h2>Đánh dấu đã xong</h2><ul class="plan">${s.did.map((d, i) => `<li class="${d.on ? 'on' : ''}"><div><button class="tick wide" role="checkbox" aria-checked="${d.on}" data-a="did" data-v="${i}"><i>${IC.check}</i><span class="ptext">${esc(planOf(d.id)?.text)}</span></button></div></li>`).join('')}</ul>` : ''}
    ${s.items.length ? `<h2>Dự định<small class="cnt">${s.items.length}</small></h2>${itemRows(s)}${ITEM_ADD}` : ''}
    <h2>Nhìn lại</h2><div class="seg" role="group" aria-label="Độ dài">${STYLES.map((n, i) => `<button data-a="pick" data-v="${i}" aria-pressed="${s.pick === i}">${n}</button>`).join('')}</div><div id="picked">${pickedHtml(s)}</div>
    <div id="redobox">${redoHtml(s)}</div>`,
  '<button class="ghost" data-a="backraw">Sửa lời kể</button><button class="primary" data-a="savepick">Lưu tất cả</button>');
  $('#sheet .body').scrollTop = y; if (focus >= 0) $(`[data-pt="${focus}"]`)?.focus();
}
const repaint = (focus) => (sheet.type === 'tl' ? paintTl(sheet) : sheet.opts ? paintReview(sheet, focus) : paintItems(sheet, focus));
const scoreChanged = (s) => s.slot !== 'Sáng' && s.score !== (Number(day(s.k).score) || 0);
function saveJournal() {
  const s = sheet, now = new Date().toISOString(), row = { id: s.id || uid(), date: s.k, slot: s.slot, raw: s.raw };
  if (s.raw.length > 45000) return toast('Bài quá dài, hãy tách làm hai');
  GKEYS.forEach((g) => { row[g] = s.groups[g] || ''; }); if (s.parts) row.parts = s.parts;
  if (!s.id) row.createdAt = s.createdAt || now;
  if (s.old) clearOld(s.k); // nội dung đã chuyển sang bài mới
  save(T_JOURNAL, row);
  const d = { id: s.k }, f = { 'Sáng': 'amAt', 'Tối': 'pmAt' }[s.slot];
  if (f && !day(s.k)[f]) d[f] = now;
  if (scoreChanged(s)) d.score = s.score || '';
  if (Object.keys(d).length > 1) save(T_DAY, d);
  clearDraft(s.draft); closeSheet(); toast(s.parts ? `Đã lưu nhật ký, ${s.parts}` : 'Đã lưu vào nhật ký');
}

function openSettings() {
  const row = (label, a, sub = '') => `<button class="row" data-a="${a}"><span>${label}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${IC.right}</button>`;
  const link = (label, u) => (/^https:\/\/(docs|drive)\.google\.com\//.test(u) ? `<a class="row" href="${esc(u)}" target="_blank" rel="noopener"><span>${label}</span>${IC.right}</a>` : '');
  openSheet({ type: 'settings' }, 'Cài đặt', `<h2>Dữ liệu</h2>
    ${row('Đồng bộ ngay', 'sync', META.lastSync ? `Lần cuối ${hm(META.lastSync)}, ${new Date(META.lastSync).toLocaleDateString('vi-VN')}` : 'Chưa đồng bộ lần nào')}
    ${link('Mở Google Sheet', META.sheetUrl)}${link('Mở thư mục ảnh', META.folderUrl)}${row('Tải bản sao lưu', 'export', 'File JSON, không gồm ảnh')}
    <h2>Bảo mật</h2>${row('Đổi mã PIN', 'pinform')}<div id="pinform"></div>${row('Khóa ngay', 'lock')}${row('Xóa dữ liệu trên máy này', 'forget', 'Dữ liệu trên Google Sheet vẫn còn')}`);
}

/* ---------- Album ảnh ---------- */
const album = { ids: [], i: 0, date: '' };
const photoOf = (id) => PENDING.get(id) || DB[T_PHOTO].find((p) => p.id === id);
function openAlbum(id) {
  const p = photoOf(id); if (!p) return;
  Object.assign(album, { date: p.date, ids: photos(p.date).map((x) => x.id) }); album.i = Math.max(0, album.ids.indexOf(id));
  $('#viewer').innerHTML = `<div class="slides">${album.ids.map((x) => `<figure><img data-photo="${esc(x)}" alt=""></figure>`).join('')}</div>
    <header><button class="ico" data-a="closeview" aria-label="Đóng">${IC.close}</button><b aria-live="polite"></b><span></span></header>
    <button class="ico nav prev" data-a="slide" data-v="-1" aria-label="Ảnh trước">${IC.left}</button><button class="ico nav next" data-a="slide" data-v="1" aria-label="Ảnh sau">${IC.right}</button><footer></footer>`;
  $('#viewer').hidden = false; document.body.classList.add('modal');
  const s = $('#viewer .slides'); s.scrollLeft = album.i * s.clientWidth;
  s.addEventListener('scroll', () => { const i = Math.round(s.scrollLeft / s.clientWidth); if (i !== album.i && album.ids[i]) { album.i = i; paintInfo(); } }, { passive: true });
  loadImages($('#viewer')); paintInfo();
}
const mapLink = (p) => (/^-?[\d.]+,-?[\d.]+$/.test(p.gps || '') ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.gps)}` : '');
function paintInfo() {
  const p = photoOf(album.ids[album.i]); if (!p) return;
  const edit = canEdit(p.date), url = mapLink(p), place = p.place || (url ? 'Xem trên bản đồ' : '');
  $('#viewer header b').textContent = dayLabel(p.date) + (album.ids.length > 1 ? `, ${album.i + 1} / ${album.ids.length}` : '');
  $('#viewer header span').innerHTML = edit ? `<button class="ico danger" data-a="delphoto" data-id="${esc(p.id)}" aria-label="Xóa ảnh">${IC.trash}</button>` : '';
  $$('#viewer .nav').forEach((b) => { b.disabled = !album.ids[album.i + +b.dataset.v] && !beyond(p.date, +b.dataset.v); });
  $('#viewer footer').innerHTML = `<div class="pinfo"><p><b>${esc(when(p))}</b>${place ? (url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${IC.pin}${esc(place)}</a>` : `<span>${IC.pin}${esc(place)}</span>`) : edit ? '<span class="mut">Chưa có vị trí</span>' : ''}</p>
    ${edit ? `<button class="ico" data-a="editphoto" aria-label="Sửa giờ chụp và vị trí">${IC.edit}</button>` : ''}</div>`;
}
function editInfo() {
  const p = photoOf(album.ids[album.i]), seen = [...DB[T_PHOTO], ...PENDING.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map((x) => x.place).filter(Boolean);
  album.gps = p.gps || '';
  $('#viewer footer').innerHTML = `<form id="phf"><label>Giờ chụp<input type="datetime-local" name="t" value="${esc(takenOf(p))}" required></label>
    <label>Vị trí<input type="text" name="p" value="${esc(p.place || '')}" maxlength="200" placeholder="Ví dụ: Quán cà phê Hồ Tây" autocomplete="off"></label>
    <div class="places"><button type="button" data-a="here">${IC.pin}Chỗ tôi đang đứng</button>${[...new Set(seen)].filter((x) => x !== p.place).slice(0, 5).map((x) => `<button type="button" data-a="place" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <div class="acts"><button type="button" class="ghost" data-a="cancelinfo">Hủy</button><button class="primary">Lưu</button></div></form>`;
}
function here(b) {
  if (!navigator.geolocation) return toast('Máy này không cho lấy vị trí');
  const f = $('#phf'), id = album.ids[album.i]; b.disabled = true; toast('Đang lấy vị trí');
  navigator.geolocation.getCurrentPosition(async (g) => {
    const gps = `${g.coords.latitude.toFixed(6)},${g.coords.longitude.toFixed(6)}`, r = await api('place.find', { gps }).catch(() => ({}));
    if (!f.isConnected || album.ids[album.i] !== id) return;
    album.gps = gps; b.disabled = false; if (r.place) f.p.value = r.place;
    toast(r.place ? 'Đã điền vị trí' : 'Đã lấy tọa độ, bạn tự điền tên chỗ này nhé');
  }, () => { b.disabled = false; toast('Chưa được phép lấy vị trí'); }, { enableHighAccuracy: true, timeout: 15000 });
}

/* ---------- Kéo quá mép dãy ảnh thì sang ngày khác ---------- */
const dayLabel = (k) => (k >= addDays(today(), -1) ? dayName(k) : `${dayName(k)} ${dm(k)}`);
/** Ngày nằm ngoài mép dãy ảnh, xếp theo thời gian: bên trái (-1) là ngày trước đó, bên phải (1) là ngày kế tiếp */
const beyond = (k, dir) => (dir < 0 ? addDays(k, -1) : k < today() ? addDays(k, 1) : '');
function goDay(k, dir) {
  if (!k) return;
  const inAlbum = !$('#viewer').hidden, list = photos(k);
  if (inAlbum && list.length) {
    if (st.tab === 'today') { st.date = k; render(); }
    openAlbum(list[dir > 0 ? 0 : list.length - 1].id);
  } else {
    if (inAlbum) { ACT.closeview(); toast(`${dayLabel(k)} chưa có ảnh`); }
    ACT.open({ dataset: { k } });
  }
  const el = inAlbum && list.length ? $('#viewer .slides') : $('#view'); // trượt vào từ phía vừa kéo
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ transform: `translateX(${dir * 45}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
const PULL = 72; let pull = null;
document.addEventListener('touchstart', (ev) => {
  pull = null; const el = ev.target.closest?.('.slides');
  if (!el || ev.touches.length > 1 || st.locked || $('#phf')) return;
  const t = ev.touches[0], k = album.date;
  pull = { x: t.clientX, y: t.clientY, k, dir: 0, on: false, first: el.scrollLeft <= 2, last: el.scrollLeft >= el.scrollWidth - el.clientWidth - 2 };
}, { passive: true });
document.addEventListener('touchmove', (ev) => {
  if (!pull) return;
  if (ev.touches.length > 1) return endPull(false);
  const dx = ev.touches[0].clientX - pull.x, dy = ev.touches[0].clientY - pull.y, dir = dx < 0 ? 1 : -1, n = Math.abs(dx), to = beyond(pull.k, dir);
  if (!pull.dir && Math.abs(dy) > n && Math.abs(dy) > 10) return endPull(false); // đang cuộn dọc
  if (n < 12 || !(dir > 0 ? pull.last : pull.first) || !to) { pull.on = false; $('#pull').hidden = true; return; }
  pull.dir = dir; pull.on = n >= PULL; const p = $('#pull');
  p.hidden = false; p.className = `${dir > 0 ? 'r' : 'l'} ${pull.on ? 'on' : ''}`; p.style.setProperty('--p', Math.min(1, n / PULL));
  p.innerHTML = dir > 0 ? `${dayLabel(to)}${IC.right}` : `${IC.left}${dayLabel(to)}`;
}, { passive: true });
function endPull(ok) { const p = pull; pull = null; $('#pull').hidden = true; if (ok && p?.on) goDay(beyond(p.k, p.dir), p.dir); }
document.addEventListener('touchend', () => endPull(true)); document.addEventListener('touchcancel', () => endPull(false));

/* ---------- Khóa PIN ---------- */
const lock = { pin: '', first: '', mode: 'login', msg: '', busy: false };
function showLock() {
  st.locked = true; Object.assign(lock, { pin: '', first: '', msg: '', busy: false, mode: LS.get('pin', null) ? 'login' : 'check' });
  $('#app').hidden = true; $('#sheet').style.visibility = 'hidden'; ACT.closeview(); $('#lock').hidden = false; document.activeElement?.blur?.();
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
  const kind = pad ? 'pad' : lock.mode === 'check' ? 'wait' : 'retry', box = $('#lock');
  if (!$('.lk', box)) box.innerHTML = '<div class="lk"><img src="icons/icon-192.png?v=2" alt="" width="72" height="72"><h1></h1><div class="dots"></div><p role="alert"></p><div class="lkeys"></div></div>';
  // Chỉ đổi phần cần đổi: vẽ lại cả khung thì icon nháy mỗi lần gõ số
  $('h1', box).textContent = T[lock.mode];
  const dots = $('.dots', box); dots.hidden = !pad; dots.setAttribute('aria-label', `Đã nhập ${lock.pin.length} trên 6 số`);
  if (!dots.children.length) dots.innerHTML = '<i></i>'.repeat(6);
  [...dots.children].forEach((d, n) => d.classList.toggle('on', n < lock.pin.length));
  $('p', box).textContent = lock.busy ? 'Đang kiểm tra…' : lock.mode === 'nosetup' ? 'Hãy chạy hàm setup trong Apps Script, rồi thử lại.' : lock.msg;
  const keys = $('.lkeys', box); if (keys.dataset.kind === kind) return;
  keys.dataset.kind = kind;
  keys.innerHTML = pad ? `<div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'x'].map((n) => (n === '' ? '<span></span>' : `<button data-a="key" data-v="${n}" ${n === 'x' ? 'aria-label="Xóa số"' : ''}>${n === 'x' ? IC.back : n}</button>`)).join('')}</div>`
    : kind === 'wait' ? '' : '<button class="primary" data-a="recheck">Thử lại</button>';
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
const refresh = () => { if (!st.locked) render(); };
const ACT = {
  tab(b) { st.tab = b.dataset.v; if (st.tab === 'today') st.date = today(); render(); scrollTo(0, 0); },
  shift(b) { st.date = addDays(st.date, +b.dataset.v); render(); },
  open(b) { st.tab = 'today'; st.date = b.dataset.k; render(); scrollTo(0, 0); },
  more() { st.limit += 30; paintLog(); }, view(b) { st.view = b.dataset.v; LS.set('view', st.view); $$('.views button').forEach((x) => x.setAttribute('aria-pressed', x === b)); paintLog(); },
  month(b) { st.month = Math.min(12, st.month + +b.dataset.v); st.pick = ''; paintLog(); }, calday(b) { st.pick = b.dataset.k; paintLog(); },
  week(b) { st.week = Math.min(0, st.week + +b.dataset.v); paintLog(); scrollTo(0, 0); },
  sync() { syncNow(); if (sheet?.type === 'settings') toast('Đang đồng bộ'); },
  ext(b) { openExt(b.dataset.k); }, settings: openSettings, close: closeSheet,
  quick() { if (st.tab === 'today' && st.date > today()) return openPlan(st.date); const k = st.tab === 'today' && canEdit(st.date) ? st.date : today(); openJournal(null, k, ['', 'Tối', 'Sáng'].find((v) => drafts[`${k}:nk:${v}`]) || ''); }, // còn nháp check-in kiểu cũ thì mở lại
  plan(b) { openPlan(b.dataset.k); }, queue: openQueue,
  qadd() {
    const s = sheet; s.raw = $('#raw').value.trim(); const have = queued().map((p) => p.text.toLowerCase()), l = [...new Set(lines(s.raw))].filter((x) => !have.includes(x.toLowerCase()));
    if (!s.raw) return toast('Ghi việc vào ô trên trước nhé');
    commitItems(l.map((text) => ({ text, date: '', top: false }))); clearDraft(s.draft); s.raw = ''; paintQueue(s); toast(l.length ? `Đã thêm ${l.length} việc vào hàng đợi` : 'Việc này đã có trong hàng đợi');
  },
  qpick(b) {
    const s = sheet, p = planOf(b.dataset.id); if (!p) return;
    if ($('#raw')) { s.raw = $('#raw').value.trim(); s.unread = !!s.raw; } else readItems(); // chữ đang gõ dở vẫn còn trong nháp
    s.items = s.items.filter((t) => t.text); s.items.push({ id: p.id, text: p.text, date: s.k, top: !!p.top && !topFull(s.k, s.items) }); paintItems(s);
  },
  itemwait(b) { readItems(); const t = sheet.items[+b.dataset.v]; t.date = t.date ? '' : sheet.k > today() ? sheet.k : today(); if (t.top && topFull(t.date, sheet.items, t)) t.top = false; repaint(); }, planai: askPlan, plansave: savePlan, planback() { readItems(); paintAsk(sheet); },
  planhand() { const s = sheet; s.raw = $('#raw').value.trim(); s.notes = []; s.unread = false; s.items = [...s.items.filter((t) => t.id), ...(lines(s.raw).length ? lines(s.raw) : ['']).map((text) => ({ text, date: s.k, top: false }))]; paintItems(s, s.items.length - 1); },
  planedit(b) { const p = planOf(b.dataset.id); if (!p || (sheet && sheet.type !== 'queue')) return; paintItems({ type: 'plan', k: waits(p) ? '' : p.date, edit: p.id, done: isDone(p), back: !!sheet, raw: '', notes: [], items: [{ id: p.id, text: p.text, date: waits(p) ? '' : p.date, top: !!p.top }] }); },
  itemadd() { readItems(); sheet.items.push({ text: '', date: sheet.k, top: false }); repaint(sheet.items.length - 1); },
  itemdel(b) { readItems(); sheet.items.splice(+b.dataset.v, 1); repaint(); },
  itemtop(b) { readItems(); const t = sheet.items[+b.dataset.v]; if (!t.top && topFull(t.date, sheet.items, t)) return toast('Mỗi ngày tối đa 3 việc quan trọng'); t.top = !t.top; repaint(); },
  tick(b) {
    const p = planOf(b.dataset.id); if (!p) return;
    if (isDone(p)) return setPlan(p.id, { state: '', doneAt: '' });
    const early = p.date > today(), q = waits(p); // làm xong sớm thì tính cho hôm nay
    setPlan(p.id, { state: 'Xong', doneAt: new Date().toISOString(), ...(early || q ? { date: today() } : {}) }, early ? 'Xong sớm, đã ghi vào hôm nay' : 'Xong, đã vào Việc chính');
  },
  planmove(b) { movePlan(b.dataset.id, b.dataset.k); },
  plandrop(b) { if (sheet?.edit) { const back = sheet.back; closeSheet(); if (back) openQueue(); } setPlan(b.dataset.id, { state: 'Bỏ', doneAt: '' }, 'Đã bỏ việc này'); },
  grp(b) { openGrp(b.dataset.k, b.dataset.v); }, gdel(b) { b.closest('.ln').remove(); },
  gsave() { const back = commitGrp(); closeSheet(); toast(back ? 'Đã lưu' : 'Chưa có gì thay đổi', back); },
  gopen(b) { commitGrp(); const e = DB[T_JOURNAL].find((x) => x.id === b.dataset.id); if (e) openJournal(e); else closeSheet(); },
  allj(b) { const k = b.dataset.k, old = oldPost(k); openSheet({ type: 'all', k }, 'Các lần ghi' + suffix(k), [...(old ? [old] : []), ...journal(k)].map(card).join('')); },
  openold(b) { const o = oldPost(b.dataset.k); if (o) openJournal(o); },
  openj(b) { const e = DB[T_JOURNAL].find((x) => x.id === b.dataset.id); if (e) openJournal(e); },
  ai() { askAI(); },
  redo() { sheet.redo = sheet.redo ? null : []; $('#redobox').innerHTML = redoHtml(sheet); if (sheet.redo) $('#redobox').scrollIntoView({ block: 'end' }); },
  redopick(b) { const v = b.dataset.v, on = !sheet.redo.includes(v); sheet.redo = Object.keys(REDO).filter((p) => (p === v ? on : sheet.redo.includes(p))); b.setAttribute('aria-checked', on); $('[data-a=redogo]').disabled = !sheet.redo.length; },
  redogo() { askAI([...sheet.redo]); }, pick(b) { readItems(); sheet.pick = +b.dataset.v; $$('#sheet .seg button').forEach((x, i) => x.setAttribute('aria-pressed', i === sheet.pick)); paintPicked(); },
  lnadd(b) { readItems(); paintPicked(b.dataset.v); }, lndel(b) { b.closest('.ln').remove(); readItems(); paintPicked(); },
  backraw() { sheet.opts = null; sheet.redo = null; paintJournal(sheet); },
  savepick() {
    readItems(); const s = sheet, hand = handOf(s), own = GKEYS.filter((g) => (hand[g] = hand[g].filter((x) => lines(s.opts[s.pick][g]).includes(x))).length).map((g) => `${GROUPS[g][0]}: ${hand[g].join('; ')}`);
    s.raw = splitRaw(s.raw)[0] + (own.length ? OWN + own.join('\n') : '');
    s.groups = { ...s.opts[s.pick] };
    if (s.raw.length > 45000) return toast('Bài quá dài, hãy tách làm hai');
    const now = new Date().toISOString(), did = s.did.filter((d) => d.on), tasks = s.items.filter((t) => t.text), marks = commitTl(s.tl.filter((t) => t.text));
    did.forEach((d) => save(T_PLAN, { id: d.id, state: 'Xong', doneAt: now, ...(planOf(d.id).date < s.k || waits(planOf(d.id)) ? { date: s.k } : {}) })); commitItems(tasks);
    s.parts = [marks && `${marks} mốc giờ`, tasks.length && `${tasks.length} việc dự định`, did.length && `${did.length} việc đã xong`].filter(Boolean).join(', ');
    saveJournal();
  },
  addgrp(b) {
    const g = b.dataset.v, next = $$('#grps [data-g]').find((t) => GKEYS.indexOf(t.dataset.g) > GKEYS.indexOf(g));
    if (next) next.closest('.grp').insertAdjacentHTML('beforebegin', grpBox(g)); else $('#grps').insertAdjacentHTML('beforeend', grpBox(g));
    paintAdds(); $('#sheet [data-a=saveraw]').textContent = 'Lưu'; const t = $(`#grps [data-g=${g}]`); grow(t); t.focus();
  },
  saveraw() {
    const s = sheet; readJournal();
    if (s.raw || condensed(s.groups)) return saveJournal();
    if (s.id || s.old) return toast('Muốn bỏ bài này thì bấm nút thùng rác');
    if (!scoreChanged(s) && s.slot === 'Tối' && plans(s.k).some(isDone)) { if (!day(s.k).pmAt) save(T_DAY, { id: s.k, pmAt: new Date().toISOString() }); closeSheet(); return toast('Đã lưu'); }
    if (!scoreChanged(s)) return toast('Nói hoặc viết vài câu trước nhé');
    save(T_DAY, { id: s.k, score: s.score || '', ...(s.slot === 'Tối' ? { pmAt: s.score ? day(s.k).pmAt || new Date().toISOString() : '' } : {}) }); closeSheet(); toast(s.score ? 'Đã lưu điểm' : 'Đã bỏ điểm');
  },
  tledit(b) { openTl(b.dataset.k); }, telltl() { openTl(st.date); },
  tladd() { readItems(); sheet.tl.push({ date: sheet.k, start: '', end: '', text: '' }); repaint(); const l = $$('#sheet [data-ts]'); l[l.length - 1].focus(); },
  tldel(b) { readItems(); sheet.tl.splice(+b.dataset.v, 1); repaint(); },
  tlai() { askTl(); }, tltell() { askTl(true); },
  tlundo() { readItems(); sheet.tl = sheet.before; sheet.before = null; sheet.raw ||= sheet.told || ''; paintTl(sheet); toast('Đã trả lại bản cũ'); },
  tlsave() {
    readItems(); const s = sheet, keep = s.tl.filter((t) => t.text), gone = s.ids.filter((id) => !keep.some((t) => t.id === id)); // bỏ hết chữ cũng là xóa mốc
    if (!keep.length && !gone.length) return toast(s.raw ? 'Bấm Nhờ AI điền giờ trước, hoặc gõ tay một mốc' : 'Chưa có mốc nào để lưu');
    if (!s.raw) clearDraft(s.draft); // còn chữ AI chưa đọc thì giữ lại trong nháp
    gone.forEach((id) => remove(T_TL, id)); commitTl(keep); closeSheet(); toast('Đã lưu timeline');
  },
  did(b) { const d = sheet.did[+b.dataset.v]; d.on = !d.on; b.setAttribute('aria-checked', d.on); b.closest('li').classList.toggle('on', d.on); },
  score(b) { sheet.score = sheet.score === +b.dataset.v ? 0 : +b.dataset.v; paintScale(); },
  noinstall() { LS.set('noinstall', true); render(); },
  undo() { const f = undo; undo = null; $('#toast').classList.remove('on'); f?.(); },
  del() {
    const s = sheet;
    if (s.old) {
      const back = clearOld(s.k), pm = s.slot && day(s.k).pmAt; if (pm) save(T_DAY, { id: s.k, pmAt: '' });
      clearDraft(s.draft); closeSheet(); return toast('Đã xóa', () => { back(); if (pm) save(T_DAY, { id: s.k, pmAt: pm }); refresh(); });
    }
    const e = { ...DB[T_JOURNAL].find((x) => x.id === s.id) }, f = { 'Sáng': 'amAt', 'Tối': 'pmAt' }[e.slot], at = f && day(e.date)[f];
    remove(T_JOURNAL, e.id); if (at) save(T_DAY, { id: e.date, [f]: '' });
    clearDraft(e.id); closeSheet(); toast('Đã xóa', () => { save(T_JOURNAL, e); if (at) save(T_DAY, { id: e.date, [f]: at }); refresh(); });
  },
  addphoto(b) { photoDay = b.dataset.k; $('#file').value = ''; $('#file').click(); },
  photo(b) { openAlbum(b.dataset.id); }, editphoto: editInfo, cancelinfo: paintInfo, here,
  place(b) { const old = [...DB[T_PHOTO], ...PENDING.values()].find((x) => x.place === b.dataset.v); $('#phf').p.value = b.dataset.v; album.gps = old?.gps || ''; },
  slide(b) { const s = $('#viewer .slides'), v = +b.dataset.v; if (!album.ids[album.i + v]) return goDay(beyond(album.date, v), v); s.scrollTo({ left: (album.i + +b.dataset.v) * s.clientWidth, behavior: 'smooth' }); },
  closeview() { if (!$('#viewer').hidden && st.tab === 'today' && album.date === st.date) { st.hero = album.ids[album.i]; placeHero(); } $('#viewer').hidden = true; $('#viewer').innerHTML = ''; if (!sheet) document.body.classList.remove('modal'); },
  async delphoto(b) {
    if (!confirm('Xóa ảnh này? Ảnh sẽ vào thùng rác của Drive.')) return;
    const next = album.ids[album.i + 1] || album.ids[album.i - 1];
    await removePhoto(b.dataset.id); ACT.closeview(); refresh(); if (next) openAlbum(next);
  },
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
  if (t.dataset.g && sheet?.draft) setDraft(sheet.draft + ':g', Object.fromEntries($$('#grps [data-g]').map((x) => [x.dataset.g, x.value])));
  if (t.tagName === 'TEXTAREA') grow(t);
  if (t.id === 'q') { st.q = t.value; paintLog(); }
});
document.addEventListener('change', (ev) => {
  const t = ev.target; if (t.type !== 'date' || !t.value) return;
  if (t.dataset.mv) return movePlan(t.dataset.mv, t.value);
  if (t.dataset.pd) { readItems(); const it = sheet.items[+t.dataset.pd]; if (t.value < today() && t.value !== it.date) { repaint(); return toast('Chọn hôm nay hoặc ngày sau nhé'); } it.date = t.value; if (it.top && topFull(it.date, sheet.items, it)) { it.top = false; toast('Ngày đó đã đủ 3 việc quan trọng'); } repaint(); }
  if (t.dataset.td) { readItems(); sheet.tl[+t.dataset.td].date = t.value; repaint(); }
});
document.addEventListener('click', (ev) => { if (ev.target.matches?.('.dchip input')) try { ev.target.showPicker(); } catch (e) { /* trình duyệt tự mở lịch */ } });
document.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (ev.target.id === 'phf') {
    const f = ev.target, id = album.ids[album.i];
    try { await editPhoto(id, { takenAt: f.t.value.slice(0, 16), place: f.p.value.trim(), gps: album.gps }); } catch (e) { return toast(e.message); }
    refresh(); openAlbum(id); return toast('Đã lưu');
  }
  if (ev.target.id !== 'pf') return;
  const f = ev.target, a = f.a.value, b = f.b.value;
  if (!/^\d{6}$/.test(b)) return toast('PIN mới phải gồm 6 số');
  try { const r = await api('changePin', { oldPin: a, newPin: b }); if (!r.ok) return toast(r.error); LS.set('token', r.token); await rememberPin(b); $('#pinform').innerHTML = ''; toast('Đã đổi PIN'); } catch (e) { toast(e.message); }
});
document.addEventListener('keydown', (ev) => {
  if (st.locked) { if (/^\d$/.test(ev.key)) key(ev.key); else if (ev.key === 'Backspace') key('x'); return; }
  if (/^Arrow(Left|Right)$/.test(ev.key) && !$('#viewer').hidden && !$('#phf')) return $(`#viewer .${ev.key === 'ArrowLeft' ? 'prev' : 'next'}:not(:disabled)`)?.click();
  if (ev.key === 'Escape') { if (!$('#viewer').hidden) ACT.closeview(); else if (sheet) ACT.close(); }
});
$('#file').addEventListener('change', async (ev) => {
  const files = [...ev.target.files]; let bad = 0;
  if (files.length) toast(`Đang thêm ${files.length} ảnh`);
  for (const f of files) { try { st.hero = await addPhoto(photoDay, f); } catch (e) { bad++; } refresh(); }
  if (files.length) toast(bad ? `${bad} ảnh không đọc được` : `Đã thêm ${files.length} ảnh`);
});

/* ---------- Khởi động ---------- */
hooks.sync = () => { if (!st.locked) renderTop(); };
hooks.data = () => { loadExt(); if (!st.locked && !sheet && document.activeElement?.id !== 'q') render(); };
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
