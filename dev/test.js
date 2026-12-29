// node dev/test.js — kiểm tra máy chủ với Google giả lập
const assert = require('assert'), { makeBackend } = require('./server.js');
const be = makeBackend(), { call } = be;
assert.equal(call({ action: 'setup', pin: '135790' }).ok, false, 'chưa chạy setup thì không đặt được PIN');
assert.equal(call({ action: 'bootstrap', token: '9999999999999.x' }).auth, false);
be.ctx.setup(); be.ctx.setup();
assert.equal(call({ action: 'setup', pin: '1234' }).ok, false);
const { token } = call({ action: 'setup', pin: '135790' });
assert.equal(call({ action: 'setup', pin: '111111' }).ok, false, 'không đặt lại PIN được');
assert.equal(call({ action: 'bootstrap' }).auth, false);
const sync = (...ops) => { const r = call({ action: 'sync', token, ops }); assert(r.ok, r.error); };
const get = () => call({ action: 'bootstrap', token }).data;
const up = (table, row) => ({ t: 'upsert', table, row });
sync(up('Ngày', { id: '2026-12-29', energy: 4, p1: 'A' }));
sync(up('Ngày', { id: '2026-12-29', score: 8, p1done: 'x' }));
let d = get()['Ngày']; assert.equal(d.length, 1); assert.equal(d[0].energy, 4); assert.equal(d[0].score, 8); assert.equal(d[0].p1, 'A');
sync(...['a', 'b', 'c', 'd'].map((id) => up('Ghi chép', { id, date: '2026-12-29', kind: 'Điểm cộng', text: '=1+1 ' + id })));
sync({ t: 'delete', table: 'Ghi chép', id: 'a' }, { t: 'delete', table: 'Ghi chép', id: 'c' }, up('Ghi chép', { id: 'd', text: '+sửa' }));
let e = get()['Ghi chép']; assert.deepEqual(e.map((x) => x.id), ['b', 'd']); assert.equal(e[0].text, '=1+1 b'); assert.equal(e[1].text, '+sửa'); assert.equal(e[1].minutes, '');
sync({ t: 'delete', table: 'Ghi chép', id: 'b' }); sync(up('Ghi chép', { id: 'b', text: 'mồ côi' })); // sửa bản đã xóa: bỏ qua
assert.deepEqual(get()['Ghi chép'].map((x) => x.id), ['d']);
sync(up('__proto__', { id: 'x' }), up('Lạ', { id: 'x' }));
const ph = { action: 'photo.add', token, id: 'photo-0001', date: '2026-12-29', data: Buffer.from('jpg').toString('base64') };
assert(call(ph).ok); assert(call(ph).ok); assert.equal(get()['Ảnh'].length, 1, 'gửi lại không tạo trùng'); assert.equal(Object.keys(be.files).length, 1);
assert.equal(Buffer.from(call({ action: 'photo.get', token, id: 'photo-0001' }).data, 'base64').toString(), 'jpg');
{ // kế hoạch
  sync(up('Kế hoạch', { id: 'k1', date: '2027-01-05', text: '=Gọi A', top: 'x' })); sync(up('Kế hoạch', { id: 'k1', state: 'Xong', date: '2027-01-06', moves: 1 })); sync(up('Kế hoạch', { id: 'k2', text: 'thiếu ngày' }));
  const p = get()['Kế hoạch']; assert.equal(p.length, 1); assert.deepEqual([p[0].text, p[0].date, p[0].top, p[0].state, p[0].moves], ['=Gọi A', '2027-01-06', 'x', 'Xong', 1]);
  const had = be.props.ANTHROPIC_API_KEY, cnt = be.props.AI_COUNT, plan = (o) => call({ action: 'ai.plan', token, text: 'x', today: '2026-12-29', ...o }), reply = (o) => { be.ai.reply = { code: 200, body: { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(o) }] } }; };
  assert.equal(call({ action: 'ai.plan', text: 'x' }).auth, false); be.props.ANTHROPIC_API_KEY = 'k';
  assert.equal(plan({ today: 'x' }).ok, false); assert.equal(plan({ text: ' ' }).ok, false);
  const t = (text, date, top = true) => ({ text, date, top });
  reply({ tasks: [t('- Gọi  A', '2027-01-01'), t('Cũ', '2026-12-01'), t('Sai', 'thứ sáu'), t('B', '2026-12-30'), t('C', '2026-12-30'), t('', '2026-12-30')], notes: ['ngủ ngon', ''] });
  const r = plan({ day: '2026-12-30' }); assert.deepEqual(r.tasks, [t('Gọi A', '2027-01-01'), t('Cũ', '2026-12-30'), t('Sai', '2026-12-30'), t('B', '2026-12-30'), t('C', '2026-12-30', false)], 'ngày lạ về mặc định, tối đa 3 việc quan trọng'); assert.deepEqual(r.notes, ['ngủ ngon']);
  const m = be.ai.last.body.messages[0].content; assert(m.includes('2026-12-29 Thứ ba (hôm nay)') && m.includes('2027-01-01 Thứ sáu') && m.includes('Ngày mặc định: 2026-12-30'));
  assert(plan({ day: '2020-01-01' }).ok); assert(be.ai.last.body.messages[0].content.includes('Ngày mặc định: 2026-12-29'));
  reply({ tasks: [t('Mua đèn', ''), t('B', '2026-12-30')], notes: [] }); assert.deepEqual(plan({ later: true }).tasks.map((x) => x.date), ['', '2026-12-30'], 'hàng đợi giữ ngày rỗng'); assert.equal(plan({}).tasks[0].date, '2026-12-29', 'app bản cũ không nhận ngày rỗng');
  reply({ tasks: [t('Mua đèn', 'x')], notes: [] }); assert.equal(plan({ later: true, day: '' }).tasks[0].date, '');
  reply({ tasks: [], notes: [] }); assert.equal(plan({}).ok, false); be.ai.reply = null;
  assert(call({ action: 'ai.clean', token, text: 'họp', slot: 'Tối', done: ['Gọi A'] }).ok); assert(be.ai.last.body.messages[0].content.includes('- Gọi A'));
  // nói một lượt, tách mọi mục
  const all = (o) => call({ action: 'ai.all', token, text: 'x', today: '2026-12-29', day: '2026-12-28', slot: 'Tối', open: ['Gọi Hà', 'Học'], have: { tasks: ['Nộp'], timeline: ['07:00 Dậy'] }, done: ['Quay'], ...o });
  const none = { main: [], side: [], plus: [], minus: [], lesson: [] }, jr = { short: none, medium: { ...none, plus: ['- vui '] }, full: none }, tl = (start, end, text, date = '2026-12-28') => ({ date, start, end, text });
  reply({ timeline: [tl('7:05', '', 'Dậy'), tl('25:00', '9:00', 'Sai giờ'), tl('24:00', '', 'Ngủ', 'hôm qua'), tl('08:00', '', ' ')], tasks: [t('A', '2026-12-28'), t('B', '2027-01-01', false)], done: [2, 2, 9, 0], journal: jr });
  const a = all({}); assert(a.ok, a.error); assert.deepEqual(a.timeline, [tl('07:05', '', 'Dậy'), tl('', '', 'Sai giờ'), tl('00:00', '', 'Ngủ')]); assert.deepEqual(a.tasks, [t('A', '2026-12-29'), t('B', '2027-01-01', false)], 'việc định làm không rơi vào ngày đã qua'); assert.deepEqual(a.done, [1]); assert.equal(a.options[1].plus, 'vui');
  const c = be.ai.last.body.messages[0].content; ['2. Học', '- Timeline: 07:00 Dậy', '- Dự định: Nộp', '- Đã xong: Quay', 'Ngày của bài: 2026-12-28, kể buổi tối', '2026-12-28 Thứ hai (hôm qua)', 'làm: 2026-12-29'].forEach((x) => assert(c.includes(x), x));
  reply({ timeline: [], tasks: [], done: [], journal: { short: none, medium: none, full: none } }); assert.equal(all({}).ok, false); assert.equal(all({ today: '' }).ok, false); be.ai.reply = null;
  if (had === undefined) delete be.props.ANTHROPIC_API_KEY; else be.props.ANTHROPIC_API_KEY = had; if (cnt === undefined) delete be.props.AI_COUNT; else be.props.AI_COUNT = cnt;
}
{ // habit và ăn uống từ Sheet của app khác (số liệu bịa)
  const now = Date.now(), key = (n) => new Date(now - n * 864e5).toISOString().slice(0, 10), all = 'CN T2 T3 T4 T5 T6 T7';
  assert.equal(call({ action: 'ext.get' }).auth, false, 'phải có PIN');
  be.addSheet('10x8j5KXh1vH8fnYMAX79o-KsPL1HSXd_5XyPIXZy6vQ', {
    Habits: [['id', 'name', 'emoji', 'days', 'target', 'unit', 'created', 'order', 'deleted'], ['b', 'Đi bộ', '🚶', all, 10, 'K', key(5), 2, ''], ['a', 'Đọc', '📚', all, '1', '', key(5), 1, ''], ['c', 'Bỏ', '', all, 1, '', key(5), 3, true], ['m', 'Mới', '', all, 1, '', key(0), 4, ''], ['n', 'Không có lịch', '', 'T9', 1, '', key(5), 5, '']],
    Logs: [['date', 'habit', 'count', 'habitId'], [key(1), 'Đi bộ', 7, 'b'], [new Date(now - 864e5), 'Đọc', '1', 'a'], [key(3), 'Đọc', 0, 'a'], [key(99), 'Đọc', 1, 'a']] });
  be.addSheet('1XDI6j9VgfDcOF6yWKtimxGEOfglBceWRP2T_Z5nAEWE', {
    Profile: [['Khoá', 'Giá trị', 'Tài khoản'], ['kcal', '9999', 'khac'], ['kcal', '2100', ''], ['protein', 155, '']],
    Meals: [['ID', 'Ngày', 'Kcal', 'Protein (g)', 'Tài khoản'], ['1', key(1), 389, 16.9, ''], ['2', key(1), '100,5', 1, 'khac'], ['3', key(1), 300, 60, '']] });
  let x = call({ action: 'ext.get', token }); assert(x.ok); assert.deepEqual(x.warn, []); assert.deepEqual(x.goal, { kcal: 2100, protein: 155 });
  assert.deepEqual(x.days[key(1)].habits, [{ e: '📚', name: 'Đọc', done: true }, { e: '🚶', name: 'Đi bộ', done: false, n: '7/10 K' }]);
  assert.deepEqual([x.days[key(1)].kcal, x.days[key(1)].protein], [689, 76.9], 'không lẫn người dùng khác');
  assert.equal(x.days[key(3)], undefined); assert.equal(x.days[key(99)], undefined); assert.equal(x.days[key(0)].habits.length, 3);
  be.addSheet('1XDI6j9VgfDcOF6yWKtimxGEOfglBceWRP2T_Z5nAEWE', null); x = call({ action: 'ext.get', token }); assert.deepEqual(x.warn, ['food']); assert(x.days[key(1)].habits, 'một bên lỗi, bên kia vẫn có');
}
const before = get()['Ảnh'][0]; assert.equal(before.takenAt, '');
sync(up('Ảnh', { id: 'photo-0001', takenAt: '2026-12-28T17:05', place: 'Hồ Tây', gps: '21.05,105.82', fileId: 'x', date: '2000-01-01' }), up('Ảnh', { id: 'la-hoac', place: 'x' }));
let q = get()['Ảnh']; assert.equal(q.length, 1); assert.deepEqual([q[0].takenAt, q[0].place, q[0].gps], ['2026-12-28T17:05', 'Hồ Tây', '21.05,105.82']);
assert.deepEqual([q[0].fileId, q[0].date], [before.fileId, before.date], 'không sửa được file và ngày của ảnh');
let g2 = call({ ...ph, id: 'photo-0002', gps: '21.0285,105.8542', takenAt: '2026-12-29T08:00' }).row; assert.equal(g2.place, '1 Đinh Tiên Hoàng, Hoàn Kiếm, Hà Nội'); assert.equal(g2.takenAt, '2026-12-29T08:00');
assert.equal(call({ ...ph, id: 'photo-0003', gps: '0,0', takenAt: 'bậy' }).row.place, '', 'tra địa điểm lỗi vẫn lưu được ảnh');
assert.equal(call({ action: 'place.find', token, gps: 'abc' }).place, '');
sync({ t: 'delete', table: 'Ảnh', id: 'photo-0002' }, { t: 'delete', table: 'Ảnh', id: 'photo-0003' });
sync({ t: 'delete', table: 'Ảnh', id: 'photo-0001' }); assert.equal(get()['Ảnh'].length, 0); assert(Object.values(be.files)[0].trashed);
for (let i = 0; i < 1100; i += 200) sync(...Array.from({ length: 200 }, (_, j) => up('Ghi chép', { id: 'n' + (i + j), date: '2026-12-29', text: 't' })));
assert.equal(get()['Ghi chép'].length, 1201, 'vượt 1000 dòng vẫn ghi được');
// Nhật ký + AI
delete be.sheets['Nhật ký']; assert.deepEqual(get()['Nhật ký'], [], 'thiếu tab thì tự tạo');
assert.equal(be.sheets['Nhật ký'].raw.rows[0][7], 'Bản gốc');
be.sheets['Nhật ký'].raw.rows[0].pop(); get(); assert.equal(be.sheets['Nhật ký'].raw.rows[0][10], 'Việc phụ', 'thiếu cột thì tự thêm ở cuối');
sync(up('Nhật ký', { id: 'j1', side: 'ăn phở', date: '2026-12-29', slot: 'Tối', plus: 'a\nb', raw: '=dài '.repeat(6000) }));
let j = get()['Nhật ký'][0]; assert.equal(j.plus, 'a\nb'); assert.equal(j.side, 'ăn phở'); assert.equal(j.raw.length, 30000, 'bản gốc dài không bị cắt');
const clean = (text = 'Họp xong sớm. Lướt điện thoại 1 tiếng. Bài học là ngủ sớm.') => call({ action: 'ai.clean', token, text, slot: 'Tối' });
assert.match(clean().error, /ANTHROPIC_API_KEY/); be.props.ANTHROPIC_API_KEY = 'k';
assert.equal(call({ action: 'ai.clean', text: 'x' }).auth, false, 'AI cũng cần PIN');
let a = clean(); assert.equal(a.options.length, 3); assert.equal(a.options[2].minus, 'Lướt điện thoại 1 tiếng'); assert.equal(a.options[2].main, ''); assert.equal(a.options[2].side, '');
assert.equal(be.ai.last.body.model, 'claude-haiku-5-5'); assert.equal(be.ai.last.body.output_config.format.schema.additionalProperties, false);
assert.equal(clean(' ').ok, false); assert.equal(clean('x'.repeat(45001)).ok, false);
for (const [code, body, re] of [[401, {}, /API key/], [400, { error: { message: 'Your credit balance is too low' } }, /hết tiền/], [529, {}, /bận/], [200, { stop_reason: 'refusal', content: [] }, /từ chối/], [200, { stop_reason: 'max_tokens', content: [] }, /chưa viết xong/]]) {
  be.ai.reply = { code, body }; assert.match(clean().error, re);
}
be.ai.reply = null; be.props.AI_COUNT = be.props.AI_COUNT.replace(/:.*/, ':60'); assert.match(clean().error, /60 lần/);
be.props.AI_COUNT = '2000-01-01:60'; assert(clean().ok, 'sang ngày mới thì đếm lại');
const t2 = call({ action: 'changePin', token, oldPin: '135790', newPin: '246801' }).token; assert(t2);
assert.equal(call({ action: 'bootstrap', token }).auth, false, 'token cũ hết hiệu lực'); assert(call({ action: 'bootstrap', token: t2 }).ok);
for (let i = 0; i < 5; i++) assert.equal(call({ action: 'login', pin: '000000' }).ok, false);
assert.match(call({ action: 'login', pin: '246801' }).error, /Thử lại sau 15 phút/);
be.props.LOCK_UNTIL = '0'; assert(call({ action: 'login', pin: '246801' }).ok);
console.log('Máy chủ: mọi kiểm tra đều đạt');
