// Dữ liệu bịa để xem thử, không phải nhật ký thật của ai. Dùng: node dev/server.js --demo
const RAW = `Ờ hôm nay thì sáng dậy hơi muộn, tầm tám rưỡi mới dậy, tại tối qua xem điện thoại đến gần một giờ. Xong rồi thì ngồi vào làm luôn, à không, ngồi lướt lướt một lúc chắc phải bốn mươi phút rồi mới làm. Thì sáng nay dựng xong được cái video cho khách rồi, gửi đi luôn, khách bảo ok thích phần mở đầu, cũng vui. Trưa ăn cơm xong thì đi bộ được tầm hai mươi phút, trời mát, thấy đầu óc nhẹ hẳn. Chiều thì định học tiếng Anh nhưng mà lại trì hoãn, cứ để đấy, cuối cùng không học được tí nào. Ờ nói chung là mình thấy là cứ hôm nào để điện thoại xa cái bàn thì làm được việc hơn hẳn, chắc mai phải để điện thoại ở ngoài phòng khách. À mai nhớ gọi cho Nam hỏi vụ báo giá nữa.`;
const SAMPLE = {
  short: { side: [], main: ['Dựng xong video cho khách'], plus: ['Khách thích phần mở đầu'], minus: ['Lướt điện thoại 40 phút', 'Không học tiếng Anh'], lesson: ['Để điện thoại xa bàn làm việc'] },
  medium: { side: ['Ăn trưa, đi bộ'], main: ['Dựng xong video cho khách', 'Định gọi Nam hỏi báo giá'], plus: ['Khách khen phần mở đầu video', 'Đi bộ 20 phút sau bữa trưa, đầu óc nhẹ hẳn'], minus: ['Dậy muộn lúc 8:30 vì xem điện thoại đến gần 1 giờ', 'Lướt điện thoại 40 phút trước khi làm', 'Trì hoãn, không học được tiếng Anh'], lesson: ['Để điện thoại xa bàn thì làm được việc hơn hẳn'] },
  full: { side: ['Trưa ăn cơm ở nhà, trời mát'], main: ['Dựng xong video cho khách', 'Định gọi Nam hỏi báo giá'], plus: ['Khách đồng ý, thích phần mở đầu, thấy vui', 'Ăn trưa xong đi bộ khoảng 20 phút, trời mát, đầu óc nhẹ hẳn'], minus: ['Dậy muộn, khoảng 8:30, vì tối qua xem điện thoại đến gần 1 giờ', 'Ngồi lướt khoảng 40 phút rồi mới bắt đầu làm', 'Chiều định học tiếng Anh nhưng trì hoãn, cuối cùng không học được chút nào'], lesson: ['Hôm nào để điện thoại xa bàn thì làm được việc hơn hẳn', 'Định để điện thoại ngoài phòng khách từ ngày mai'] },
};
const TL = [['08:30', '', 'Dậy'], ['', '', 'Lướt điện thoại 40 phút'], ['', '', 'Dựng xong video, gửi khách']]; // mốc giờ trong RAW
const DAY_TL = { 1: [['07:00', '', 'Dậy, uống cà phê'], ['08:30', '11:00', 'Quay 3 clip cho khách'], ['12:00', '', 'Ăn trưa'], ['14:00', '14:45', 'Họp nhóm'], ['15:00', '17:30', 'Dựng clip đầu tiên'], ['20:00', '21:00', 'Lướt mạng'], ['23:15', '', 'Đi ngủ']],
  2: [['09:00', '', 'Dậy'], ['', '', 'Dọn bàn, trả lời tin nhắn'], ['14:00', '18:00', 'Sửa video theo góp ý'], ['01:00', '', 'Đi ngủ']] };
const DAYS = [ // [số ngày trước, điểm, việc chính, cộng, trừ, bài học]
  [1, 7, 'Quay 3 clip cho khách\nHọp nhóm 45 phút', 'Quay xong sớm hơn dự định', 'Lướt mạng 1 tiếng sau bữa tối', 'Chuẩn bị kịch bản từ tối hôm trước thì quay nhanh hơn'],
  [2, 5, 'Sửa video theo góp ý', '', 'Trì hoãn đến chiều mới làm\nNgủ lúc 1 giờ sáng', 'Làm việc khó nhất vào buổi sáng'],
  [3, 8, 'Tập ngực và vai\nĂn tối với gia đình', 'Tập đủ bài, tăng 2,5 kg\nKhông dùng điện thoại lúc ăn', '', ''],
  [4, 6, 'Lên kế hoạch nội dung tháng 1', 'Chốt được 8 chủ đề', 'Xem video linh tinh 90 phút', 'Đặt giờ trước khi mở YouTube'],
  [5, 9, 'Giao 2 video\nCà phê với Hà', 'Khách đặt thêm 4 video\nĐọc sách 30 phút', '', 'Báo tiến độ sớm thì khách yên tâm hơn'],
  [7, 6, 'Dọn phòng làm việc', 'Phòng gọn, ngồi làm dễ chịu', 'Bỏ buổi tập', ''],
  [8, 7, 'Học dựng chuyển cảnh mới', 'Áp dụng được ngay vào video', 'Lướt điện thoại 45 phút trước khi ngủ', 'Sạc điện thoại ngoài phòng ngủ'],
];
function seed(be) {
  const iso = (n, h) => { const d = new Date(); d.setHours(h - 0, 15, 0, 0); d.setDate(d.getDate() - n); return d; };
  const key = (n) => { const d = new Date(Date.now() - 3 * 36e5); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const ops = [];
  DAYS.forEach(([n, score, main, plus, minus, lesson]) => {
    const at = iso(n, 21).toISOString();
    ops.push({ t: 'upsert', table: 'Ngày', row: { id: key(n), score, pmAt: at } });
    ops.push({ t: 'upsert', table: 'Nhật ký', row: { id: 'demo-' + n, date: key(n), slot: 'Tối', main, plus, minus, lesson, raw: '(dữ liệu mẫu)', createdAt: at } });
  });
  ops.push({ t: 'upsert', table: 'Nhật ký', row: { id: 'demo-0', date: key(0), slot: '', raw: RAW, createdAt: new Date().toISOString() } });
  [[1, 'Quay 3 clip cho khách', 'x', 'Xong'], [1, 'Gửi báo giá cho Nam', 'x', ''], [1, 'Mua pin cho micro', '', 'Xong'],
    [0, 'Dựng xong video cho khách', 'x', 'Xong'], [0, 'Gọi Hà chốt lịch quay', 'x', ''], [0, 'Học tiếng Anh 30 phút', '', ''], [-1, 'Họp nhóm lúc 14h', 'x', ''], [-4, 'Nộp bảng công', '', ''],
    [2, 'Tìm phòng thu âm mới', '', 'Chờ'], [1, 'Học dựng 3D cơ bản', '', 'Chờ'], [0, 'Dọn lại ổ cứng cũ', '', 'Chờ']]
    .forEach(([n, text, top, state], i) => ops.push({ t: 'upsert', table: 'Kế hoạch', row: { id: 'demo-kh-' + i, date: key(n), text, top, state, doneAt: state === 'Xong' ? iso(n, 20).toISOString() : '', createdAt: iso(Math.max(n, 0), 7).toISOString() } }));
  Object.entries(DAY_TL).forEach(([n, l]) => l.forEach(([start, end, text], seq) => ops.push({ t: 'upsert', table: 'Timeline', row: { id: `demo-tl-${n}-${seq}`, date: key(+n), start, end, text, seq, createdAt: iso(+n, 21).toISOString() } })));
  be.ctx.sync_(ops);
}
/** Số liệu bịa cho thẻ habit và ăn uống, cùng dạng mà máy chủ thật sẽ trả về */
function ext() {
  const key = (n) => { const d = new Date(Date.now() - 3 * 36e5); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const H = [['💧', 'Uống đủ nước'], ['🛏️', 'Dọn giường'], ['🚶', 'Đi bộ 20 phút'], ['📖', 'Đọc sách'], ['🇬🇧', 'Học tiếng Anh'], ['📵', 'Không điện thoại trước khi ngủ'], ['🧘', 'Giãn cơ']];
  const D = [['1110010', 1420, 96, ''], ['1111111', 1960, 148, 'Ngực, vai'], ['1100100', 1510, 88, ''], ['1111011', 2040, 141, 'Lưng, tay trước'], ['1010110', 2480, 132, ''], ['1111110', 1905, 152, 'Chân'], ['1101100', 1880, 137, ''], ['0100100', 1650, 101, ''], ['1111101', 2010, 145, 'Chạy bộ 5 km']];
  return { ok: true, goal: { kcal: 2000, protein: 150 }, days: Object.fromEntries(D.map(([h, kcal, protein], n) => [key(n), { habits: H.map(([e, name], i) => ({ e, name, done: h[i] === '1', ...(i ? {} : { n: h[i] === '1' ? '8/8 ly' : '5/8 ly' }) })), kcal, protein }])) };
}
module.exports = { TL, RAW, SAMPLE, seed, ext };
