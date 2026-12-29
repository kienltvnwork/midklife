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
