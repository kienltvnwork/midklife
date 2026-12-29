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
  spark: svg('<path d="M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8zM18.5 15.5v5M16 18h5"/>'), back: svg('<path d="M20 6H9l-6 6 6 6h11zM12 9.5l5 5M17 9.5l-5 5"/>'),
};
const GROUPS = { main: ['Việc chính', 'note'], plus: ['Điểm cộng', 'plus'], minus: ['Điểm trừ', 'minus'], lesson: ['Bài học', 'lesson'], side: ['Việc phụ', 'side'] };
const GKEYS = Object.keys(GROUPS);
const STYLES = ['Siêu gọn', 'Vừa đủ', 'Đầy đủ'];
const OLD_KINDS = { 'Điểm cộng': 'plus', 'Điểm trừ': 'minus', 'Lãng phí': 'minus', 'Bài học': 'lesson', 'Ghi nhanh': 'side' }; // ghi chép kiểu đợt 1

const st = { tab: 'today', date: today(), seenToday: today(), week: 0, month: 0, pick: '', view: LS.get('view', 'list'), q: '', limit: 14, locked: true };
const fmt = (k, o) => new Intl.DateTimeFormat('vi-VN', o).format(toDate(k));
const dayName = (k) => (k === today() ? 'Hôm nay' : k === addDays(today(), -1) ? 'Hôm qua' : fmt(k, { weekday: 'long' }));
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
  $('#view').innerHTML = st.tab === 'today' ? viewToday() : viewLog();
  $('#view').classList.toggle('wide', st.tab === 'log' && st.view === 'table'); loadImages($('#view'));
}
function loadImages(root) {
  for (const img of $$('img[data-photo]', root)) {
    photoURL(img.dataset.photo).then((u) => { img.src = u; }).catch(() => { img.closest('button')?.classList.add('miss'); });
  }
}
/** Giờ chụp; ảnh chụp khác ngày của trang nhật ký thì kèm ngày */
const when = (p) => { const t = takenOf(p); return t.slice(11, 16) + (t && t.slice(0, 10) !== p.date ? `, ${dm(t.slice(0, 10))}` : ''); };
const strip = (list) => (list.length ? `<div class="strip">${list.map((p) => `<button data-a="photo" data-id="${esc(p.id)}" aria-label="Xem ảnh lúc ${esc(when(p))}"><img data-photo="${esc(p.id)}" alt=""><span>${esc(when(p))}</span></button>`).join('')}</div>` : '');

/* ---------- Hôm nay ---------- */
function sky(k, d) {
  // Mặt trời đi từ chân "Sáng" (5h) tới chân "Tối" (22h)
  const now = new Date(), h = now.getHours() + now.getMinutes() / 60;
  const t = k < today() ? 1 : h < 5 ? (h < NIGHT_HOURS ? 1 : 0) : Math.min(1, (h - 5) / 17);
  const a = Math.PI * (1 - t), x = 160 + 118 * Math.cos(a), y = 122 - 92 * Math.sin(a);
  const edit = canEdit(k), eve = k < today() || h >= 17 || h < NIGHT_HOURS;
  const at = (slot, old) => journal(k).find((e) => e.slot === slot)?.createdAt || old, am = at('Sáng', d.amAt), pm = at('Tối', d.pmAt);
  const foot = (label, done, main) => `<button class="foot ${done ? 'done' : ''} ${main ? 'main' : ''}" data-a="checkin" data-v="${label}" ${edit ? '' : 'disabled'}>
      <span>${label}</span><b>${done ? `${IC.check}${wrote(done, k)}` : k === today() ? 'Check-in' : 'Viết bù'}</b></button>`;
  const line = d.score ? `<strong>${esc(d.score)}</strong><small>/10</small>` : `<em>${k === today() ? 'Ngày mới' : 'Chưa chấm'}</em>`;
  return `<section class="sky">
    <svg viewBox="0 0 320 128" aria-hidden="true"><path class="arc" d="M42 122A118 92 0 0 1 278 122"/><path class="arc on" pathLength="100" style="stroke-dasharray:${(t * 100).toFixed(1)} 200" d="M42 122A118 92 0 0 1 278 122"/>
      <circle class="glow" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="22"/><circle class="sun" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10"/></svg>
    <div class="mid">${line}</div>
    <div class="feet">${foot('Sáng', am, !eve && !am)}${foot('Tối', pm, eve && !pm)}</div></section>`;
}
function card(e) {
  const body = condensed(e) ? groupsHtml(e) : `<p class="rawcut">${esc(e.raw)}</p><small class="mut">Chưa rút gọn</small>`;
  const act = e.old ? `data-a="openold" data-k="${e.date}"` : `data-a="openj" data-id="${esc(e.id)}"`;
  return `<article class="jr" ${act}><button ${act}><b>${esc(e.slot || 'Ghi thêm')}</b><span>${wrote(e.createdAt, e.date)}</span>${IC.right}</button>${body}</article>`;
}
/** Mọi thứ của một ngày, gộp theo nhóm */
function dayGroups(k) {
  const all = [oldGroups(k), ...journal(k)];
  return Object.fromEntries(GKEYS.map((g) => [g, all.flatMap((o) => lines(o[g])).join('\n')]));
}
function viewToday() {
  const k = st.date, d = day(k), list = journal(k), pics = photos(k), old = oldPost(k), edit = canEdit(k);
  const lessons = lines(dayGroups(addDays(k, -1)).lesson);
  return `<div class="datebar"><button class="ico" data-a="shift" data-v="-1" aria-label="Ngày trước">${IC.left}</button>
      <h1>${esc(dayName(k))}<small>${esc(fmt(k, { day: 'numeric', month: 'long', year: 'numeric' }))}</small></h1>
      <button class="ico" data-a="shift" data-v="1" aria-label="Ngày sau" ${k >= today() ? 'disabled' : ''}>${IC.right}</button></div>
    ${sky(k, d)}
    ${lessons.length ? `<section><h2>Bài học hôm trước</h2><blockquote>${lessons.map(esc).join('<br>')}</blockquote></section>` : ''}
    <section><h2>Nhật ký</h2>${[...(old ? [old] : []), ...list].map(card).join('')}
      ${list.length || old ? '' : `<p class="empty">Chưa có gì. Chạm Sáng, Tối hoặc nút + rồi cứ nói thoải mái.</p>`}</section>
    ${pics.length || edit ? `<section><h2>Ảnh</h2>${strip(pics)}${edit ? `<button class="ghost" data-a="addphoto" data-k="${k}">${IC.cam}Thêm ảnh</button>` : ''}</section>` : ''}
    ${installHint()}`;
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
  return `<section class="lday"><button class="lhead" data-a="open" data-k="${k}"><h2>${esc(dayName(k))}<small>${dm(k)}</small></h2>${scoreTag(k)}</button>
    ${groupsHtml(g)}${raws.map((e) => `<p class="rawcut">${esc(e.raw)}</p><small class="mut">Chưa rút gọn</small>`).join('')}${strip(photos(k))}</section>`;
}
const VIEWS = { list: 'Danh sách', table: 'Bảng', group: 'Theo nhóm', cal: 'Lịch' };
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'], wd = (k) => WD[toDate(k).getDay()];
const rawsOf = (k) => journal(k).filter((e) => !condensed(e));
const bullets = (t) => `<ul>${lines(t).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
const scoreTag = (k) => (day(k).score ? `<b class="score">${esc(day(k).score)}</b>` : '');
function tableOf(days) {
  return `<div class="tblwrap" tabindex="0" role="region" aria-label="Bảng nhật ký, kéo ngang để xem thêm cột"><table class="tbl"><thead><tr><th scope="col">Ngày</th>${GKEYS.map((g) => `<th scope="col" class="${GROUPS[g][1]}">${GROUPS[g][0]}</th>`).join('')}</tr></thead>
    <tbody>${days.map((k) => { const o = dayGroups(k); return `<tr><th scope="row"><button data-a="open" data-k="${k}" aria-label="Mở ngày ${dm(k)}">${wd(k)}<small>${dm(k)}</small>${scoreTag(k)}</button></th>
      ${GKEYS.map((g) => `<td class="grp ${GROUPS[g][1]}">${bullets(o[g])}${g === 'main' ? rawsOf(k).map((e) => `<p class="rawcut">${esc(e.raw)}</p><small class="mut">Chưa rút gọn</small>`).join('') : ''}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
}
function groupsOf(days) {
  return GKEYS.map((g) => {
    const items = days.flatMap((k) => lines(dayGroups(k)[g]).map((x) => [k, x]));
    return items.length ? `<section class="gsec ${GROUPS[g][1]}"><h2>${GROUPS[g][0]}<small>${items.length}</small></h2>${items.map(([k, x], i) => `<button data-a="open" data-k="${k}"><b>${i && items[i - 1][0] === k ? '' : wd(k)}</b><span>${esc(x)}</span></button>`).join('')}</section>` : '';
  }).join('');
}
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
  return navbar('month', `<b>Tháng ${first.getMonth() + 1}</b> ${first.getFullYear()}`, summary(used), st.month, 'Tháng') + `
    <div class="cal">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<i>${WD[i]}</i>`).join('')}${'<span></span>'.repeat((first.getDay() + 6) % 7)}${keys.map((k) => {
    const d = day(k), o = dayGroups(k), has = used.includes(k);
    return `<button data-a="calday" data-k="${k}" ${canEdit(k) ? '' : 'disabled'} aria-pressed="${k === sel}" class="${k === today() ? 'now' : ''}" style="--s:${(Number(d.score) || 0) * 6}%" aria-label="Ngày ${dm(k)}${d.score ? `, ${esc(d.score)} điểm` : ''}">
      <small>${+k.slice(8)}</small><b>${esc(d.score || '')}</b><span>${GKEYS.filter((g) => o[g]).map((g) => `<em class="${GROUPS[g][1]}"></em>`).join('')}</span></button>`;
  }).join('')}</div>${sel ? dayBlock(sel) + (hasDay(sel) ? '' : `<button class="ghost" data-a="open" data-k="${sel}">Viết cho ngày này</button>`) : '<p class="empty">Tháng này chưa có gì.</p>'}`;
}
const hasDay = (k) => journal(k).length || condensed(oldGroups(k)) || day(k).score || photos(k).length;
function logList() {
  const q = st.q.trim().toLowerCase();
  if (q) {
    const keys = [...new Set([T_DAY, T_ENTRY, T_JOURNAL].flatMap((t) => DB[t].map((r) => r.date || r.id)))].sort().reverse()
      .filter((k) => (Object.values(dayGroups(k)).join('\n') + journal(k).map((e) => e.raw).join('\n')).toLowerCase().includes(q));
    return keys.length ? (st.view === 'table' ? tableOf(keys.slice(0, st.limit)) : keys.slice(0, st.limit).map(dayBlock).join('')) + (keys.length > st.limit ? '<button class="ghost" data-a="more">Xem thêm ngày cũ</button>' : '') : '<p class="empty">Không có ngày nào khớp.</p>';
  }
  if (st.view === 'cal') return monthView();
  const from = weekStart(st.week), days = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter(hasDay);
  const name = st.week === 0 ? 'Tuần này' : st.week === -1 ? 'Tuần trước' : 'Tuần';
  const show = { table: tableOf, group: groupsOf }[st.view] || ((l) => l.map(dayBlock).join(''));
  return navbar('week', `<b>${name}</b> ${dm(from)} – ${dm(addDays(from, 6))}`, summary(days), st.week, 'Tuần') + (days.length ? show(days) || '<p class="empty">Tuần này chưa có ý nào được rút gọn.</p>' : '<p class="empty">Tuần này chưa có gì.</p>');
}
function viewLog() {
  return `<div class="datebar"><h1>Nhật ký</h1></div>
    <input type="search" id="q" placeholder="Tìm trong mọi ngày" value="${esc(st.q)}" aria-label="Tìm trong mọi ngày">
    <div class="views" role="group" aria-label="Dạng xem">${Object.entries(VIEWS).map(([v, n]) => `<button data-a="view" data-v="${v}" aria-pressed="${st.view === v}">${IC[v]}${n}</button>`).join('')}</div><div id="log">${logList()}</div>`;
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
const suffix = (k) => (k === today() ? '' : ` · ${dayName(k)}`);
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
  if (!e) $('#raw').focus();
}
const grpBox = (g, v = '') => `<div class="grp edit ${GROUPS[g][1]}"><h3>${GROUPS[g][0]}</h3><textarea rows="1" data-g="${g}" placeholder="Mỗi dòng một ý" aria-label="${GROUPS[g][0]}, mỗi dòng một ý">${esc(v)}</textarea></div>`;
const paintAdds = () => { $('#adds').innerHTML = GKEYS.filter((g) => !$(`#grps [data-g=${g}]`)).map((g) => `<button type="button" class="${GROUPS[g][1]}" data-a="addgrp" data-v="${g}" aria-label="Tự gõ ${GROUPS[g][0]}">${IC.plus}${GROUPS[g][0]}</button>`).join(''); };
/** Cuối bản gốc có thể có phần "Tự ghi:" chép lại các ý tự gõ, để lần sau gọn lại vẫn nhận ra */
const OWN = '\n\nTự ghi:\n';
const splitRaw = (raw) => { const i = raw.lastIndexOf(OWN); return i < 0 ? [raw, ''] : [raw.slice(0, i), raw.slice(i + OWN.length)]; };
/** Các ý tự gõ: không do AI viết ra từ bản gốc */
const handOf = (s) => { const own = splitRaw(s.raw)[1]; return Object.fromEntries(GKEYS.map((g) => { const ai = lines(s.base[g]).filter((x) => !own.includes(x)); return [g, lines(s.groups[g]).filter((x) => !ai.includes(x))]; })); };
function paintJournal(s) {
  const title = (s.slot ? `Check-in ${s.slot.toLowerCase()}` : 'Ghi thêm') + suffix(s.k), has = condensed(s.groups);
  if (!canEdit(s.k)) return openSheet(s, title, `${groupsHtml(s.groups)}${s.raw ? `<h2>Bản gốc</h2><p class="raw">${esc(s.raw)}</p>` : ''}`);
  openSheet(s, title, `
    <div id="grps">${GKEYS.filter((g) => lines(s.groups[g]).length).map((g) => grpBox(g, s.groups[g])).join('')}</div>
    <div id="adds" role="group" aria-label="Tự gõ theo nhóm"></div>
    ${s.raw && condensed(s.base) ? '<h2>Bản gốc</h2>' : ''}<textarea id="raw" rows="${has ? 4 : 9}" data-draft="${esc(s.draft)}" placeholder="${esc(PH[s.slot] || 'Vừa có chuyện gì?')}" aria-label="Nội dung nhật ký">${esc(s.raw)}</textarea>
    ${has ? '' : '<p class="hint">Bấm micro trên bàn phím rồi cứ nói thoải mái, AI sẽ gọn lại giúp. Muốn tự gõ từng ý thì chạm một nhóm ở trên.</p>'}
    ${s.slot === 'Tối' ? '<h2>Chấm điểm ngày này</h2><div class="scale ten" id="score"></div>' : ''}`,
  `${s.id || s.old ? `<button class="ico danger" data-a="del" aria-label="Xóa">${IC.trash}</button>` : ''}<button class="ghost" data-a="saveraw">${has ? 'Lưu' : 'Lưu nguyên'}</button><button class="primary ai" data-a="ai">${IC.spark}${condensed(s.base) ? 'Gọn lại lần nữa' : 'Nhờ AI gọn lại'}</button>`);
  paintAdds(); paintScale();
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
async function askAI() {
  const s = sheet; readJournal();
  if (!s.raw) return toast(condensed(s.groups) ? 'Ý tự gõ thì bấm Lưu là xong. AI chỉ gọn phần kể ở ô bên dưới' : 'Nói hoặc viết vài câu trước nhé');
  document.activeElement?.blur?.();
  openSheet(s, 'Đang gọn lại…', '<div class="wait" role="status"><i></i><i></i><i></i><p>AI đang đọc bài của bạn, thường mất vài giây.</p></div>');
  let r;
  try { r = await api('ai.clean', { text: splitRaw(s.raw)[0], slot: s.slot }, 120000); } catch (e) { r = { ok: false, error: e.message }; if (e instanceof AuthError) hooks.auth(); }
  if (sheet !== s) return; // đã đóng bảng trong lúc chờ; bài vẫn còn trong nháp
  if (!r.ok) { paintJournal(s); return toast(r.error || 'AI chưa trả lời được'); }
  const hand = handOf(s); // ý tự gõ giữ nguyên trong cả 3 bản
  s.opts = r.options.map((o) => Object.fromEntries(GKEYS.map((g) => [g, [...new Set([...hand[g], ...lines(o[g])])].join('\n')]))); s.pick = 1; paintOptions();
}
function paintOptions() {
  const s = sheet;
  openSheet(s, 'Chọn một bản', `<div role="radiogroup" aria-label="Các bản rút gọn">${s.opts.map((o, i) => `<div class="opt" role="radio" tabindex="0" data-a="pick" data-v="${i}" aria-checked="${s.pick === i}"><h2>${STYLES[i]}<i>${IC.check}</i></h2>${groupsHtml(o) || '<p class="empty">Không có ý nào.</p>'}</div>`).join('')}</div>
    <button class="ghost" data-a="ai">${IC.spark}Viết lại 3 bản khác</button>`,
  '<button class="ghost" data-a="backraw">Sửa bài gốc</button><button class="primary" data-a="savepick">Lưu vào nhật ký</button>');
}
const scoreChanged = (s) => s.slot === 'Tối' && s.score !== (Number(day(s.k).score) || 0);
function saveJournal() {
  const s = sheet, now = new Date().toISOString(), row = { id: s.id || uid(), date: s.k, slot: s.slot, raw: s.raw };
  if (s.raw.length > 45000) return toast('Bài quá dài, hãy tách làm hai');
  GKEYS.forEach((g) => { row[g] = s.groups[g] || ''; });
  if (!s.id) row.createdAt = s.createdAt || now;
  if (s.old) clearOld(s.k); // nội dung đã chuyển sang bài mới
  save(T_JOURNAL, row);
  const d = { id: s.k }, f = { 'Sáng': 'amAt', 'Tối': 'pmAt' }[s.slot];
  if (f && !day(s.k)[f]) d[f] = now;
  if (scoreChanged(s)) d.score = s.score || '';
  if (Object.keys(d).length > 1) save(T_DAY, d);
  clearDraft(s.draft); closeSheet(); toast('Đã lưu vào nhật ký');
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
  pull = null; const el = ev.target.closest?.('.slides, .strip');
  if (!el || ev.touches.length > 1 || st.locked || $('#phf') || (el.matches('.strip') && st.tab !== 'today')) return;
  const t = ev.touches[0], k = el.matches('.slides') ? album.date : st.date;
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
const refresh = () => { if (!st.locked) render(); };
const ACT = {
  tab(b) { st.tab = b.dataset.v; if (st.tab === 'today') st.date = today(); render(); scrollTo(0, 0); },
  shift(b) { st.date = addDays(st.date, +b.dataset.v); render(); },
  open(b) { st.tab = 'today'; st.date = b.dataset.k; render(); scrollTo(0, 0); },
  more() { st.limit += 30; paintLog(); }, view(b) { st.view = b.dataset.v; LS.set('view', st.view); $$('.views button').forEach((x) => x.setAttribute('aria-pressed', x === b)); paintLog(); },
  month(b) { st.month = Math.min(0, st.month + +b.dataset.v); st.pick = ''; paintLog(); }, calday(b) { st.pick = b.dataset.k; paintLog(); },
  week(b) { st.week = Math.min(0, st.week + +b.dataset.v); paintLog(); scrollTo(0, 0); },
  sync() { syncNow(); if (sheet?.type === 'settings') toast('Đang đồng bộ'); },
  settings: openSettings, close: closeSheet,
  quick() { openJournal(null, st.tab === 'today' && canEdit(st.date) ? st.date : today(), ''); },
  checkin(b) { const v = b.dataset.v; const old = oldPost(st.date); openJournal(journal(st.date).find((e) => e.slot === v) || (old?.slot === v ? old : null), st.date, v); },
  openold(b) { const o = oldPost(b.dataset.k); if (o) openJournal(o); },
  openj(b) { const e = DB[T_JOURNAL].find((x) => x.id === b.dataset.id); if (e) openJournal(e); },
  ai: askAI, pick(b) { sheet.pick = +b.dataset.v; $$('#sheet .opt').forEach((x, i) => x.setAttribute('aria-checked', i === sheet.pick)); },
  backraw() { paintJournal(sheet); },
  savepick() {
    const s = sheet, hand = handOf(s), own = GKEYS.filter((g) => hand[g].length).map((g) => `${GROUPS[g][0]}: ${hand[g].join('; ')}`);
    s.raw = splitRaw(s.raw)[0] + (own.length ? OWN + own.join('\n') : '');
    s.groups = { ...s.opts[s.pick] }; saveJournal();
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
    if (!scoreChanged(s)) return toast('Nói hoặc viết vài câu trước nhé');
    save(T_DAY, { id: s.k, score: s.score || '', pmAt: s.score ? day(s.k).pmAt || new Date().toISOString() : '' }); closeSheet(); toast(s.score ? 'Đã lưu điểm' : 'Đã bỏ điểm');
  },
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
  closeview() { $('#viewer').hidden = true; $('#viewer').innerHTML = ''; if (!sheet) document.body.classList.remove('modal'); },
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
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('.opt')) { ev.preventDefault(); return ACT.pick(ev.target); }
  if (/^Arrow(Left|Right)$/.test(ev.key) && !$('#viewer').hidden && !$('#phf')) return $(`#viewer .${ev.key === 'ArrowLeft' ? 'prev' : 'next'}:not(:disabled)`)?.click();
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
