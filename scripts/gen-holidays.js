// Builds www/holidays.js: festivals and holidays of 30 countries from Dec 2026 to end of 2030.
// Dates are computed (fixed dates, weekday rules, Easter, lunar calendar, solar terms, Islamic calendar)
// or taken from published tables where no formula exists (Hindu, Thai Buddhist, Balinese, Matariki).
const fs = require('fs');
const L = require('../www/lunar.js');

const FROM = '2026-12-01', TO = '2030-12-31';
const YEARS = [2026, 2027, 2028, 2029, 2030, 2031];
const pad = n => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const toD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fromD = dt => iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
const add = (s, n) => { const d = toD(s); d.setUTCDate(d.getUTCDate() + n); return fromD(d); };
const wday = s => toD(s).getUTCDay();   // 0 = Sunday
function nth(y, m, wd, n) { let d = iso(y, m, 1); while (wday(d) !== wd) d = add(d, 1); return add(d, 7 * (n - 1)); }
function last(y, m, wd) { let d = add(iso(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1), -1); while (wday(d) !== wd) d = add(d, -1); return d; }
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(y, mo, da);
}
function orthodoxEaster(y) {
  const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
  const mo = Math.floor((d + e + 114) / 31), da = ((d + e + 114) % 31) + 1;
  return add(iso(y, mo, da), 13);   // Julian -> Gregorian
}
const lun = (ly, lm, ld, tz) => { const r = L.lunar2solar(ld, lm, ly, 0, tz); return iso(r[2], r[1], r[0]); };
const lunarNYE = (ly, tz) => add(lun(ly, 1, 1, tz), -1);
const term = (y, deg, tz, fromMonth) => { const r = L.solarTermDay(y, deg, tz, fromMonth); return iso(r[2], r[1], r[0]); };
function advent1(y) { let d = iso(y, 12, 24); while (wday(d) !== 0) d = add(d, -1); return add(d, -21); }

// Islamic (Umm al-Qura) dates via the runtime's calendar data
const hij = {};
{
  const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC'});
  for (let d = '2026-06-01'; d <= '2031-06-30'; d = add(d, 1)) {
    const p = Object.fromEntries(f.formatToParts(toD(d)).map(x => [x.type, x.value]));
    hij[`${+p.month}/${+p.day}`] = (hij[`${+p.month}/${+p.day}`] || []).concat(d);
  }
}
const islamic = (m, d) => hij[`${m}/${d}`] || [];

const ev = [];
const E = (cc, name, start, end, note) => { end = end || start; if (end >= FROM && start <= TO) ev.push([cc, name, start, end, note || '']); };
const EACH = fn => YEARS.forEach(fn);
const ISL = 'Theo lịch Hồi giáo, có thể lệch 1 ngày tùy trăng';
const APX = 'Dự kiến, ngày có thể thay đổi';
const islamicEvents = (cc, list) => list.forEach(([m, d, name, len]) => islamic(m, d).forEach(s => E(cc, name, s, add(s, (len || 1) - 1), ISL)));
const ramadan = cc => islamic(9, 1).forEach(s => { const end = islamic(10, 1).find(x => x > s); E(cc, 'Tháng Ramadan (nhịn ăn ban ngày)', s, end ? add(end, -1) : add(s, 28), ISL); });

const COUNTRIES = [
  ['VN', 'Việt Nam'], ['CN', 'Trung Quốc'], ['JP', 'Nhật Bản'], ['KR', 'Hàn Quốc'], ['TW', 'Đài Loan'], ['HK', 'Hồng Kông'],
  ['TH', 'Thái Lan'], ['SG', 'Singapore'], ['MY', 'Malaysia'], ['ID', 'Indonesia'], ['PH', 'Philippines'], ['IN', 'Ấn Độ'],
  ['AE', 'UAE (Dubai)'], ['SA', 'Ả Rập Xê Út'], ['TR', 'Thổ Nhĩ Kỳ'], ['EG', 'Ai Cập'],
  ['GB', 'Anh'], ['FR', 'Pháp'], ['DE', 'Đức'], ['IT', 'Ý'], ['ES', 'Tây Ban Nha'], ['NL', 'Hà Lan'], ['RU', 'Nga'],
  ['US', 'Mỹ'], ['CA', 'Canada'], ['MX', 'Mexico'], ['BR', 'Brazil'], ['AR', 'Argentina'], ['AU', 'Úc'], ['NZ', 'New Zealand']
];

// Tables for festivals without a formula (sources: published holiday calendars)
const DIWALI = {2026: '2026-11-08', 2027: '2027-10-29', 2028: '2028-10-17', 2029: '2029-11-05', 2030: '2030-10-26'};
const HOLI = {2027: '2027-03-22', 2028: '2028-03-11', 2029: '2029-03-01', 2030: '2030-03-20'};
const MAKHA = {2027: '2027-02-21', 2028: '2028-02-10', 2029: '2029-02-28', 2030: '2030-02-18'};
const VISAKHA = {2027: '2027-05-20', 2028: '2028-05-08', 2029: '2029-05-27', 2030: '2030-05-17'};
const NYEPI = {2027: '2027-03-09', 2028: '2028-03-26', 2029: '2029-03-15', 2030: '2030-03-05'};
const MATARIKI = {2027: '2027-06-25', 2028: '2028-07-14', 2029: '2029-07-06', 2030: '2030-06-21'};

/* ---------------- Asia ---------------- */
EACH(y => {
  const tz = 7, c = 'VN';
  E(c, 'Tết Dương lịch', iso(y, 1, 1));
  E(c, 'Ông Công Ông Táo (23 tháng Chạp)', lun(y - 1, 12, 23, tz), null, 'Âm lịch 23/12');
  E(c, 'Tết Nguyên Đán (Giao thừa – mùng 3)', lunarNYE(y, tz), add(lun(y, 1, 1, tz), 2), 'Âm lịch 30/12 – 3/1. Lịch nghỉ chính thức do Nhà nước công bố');
  E(c, 'Lễ hội Chùa Hương', lun(y, 1, 6, tz), add(lun(y, 4, 1, tz), -1), 'Âm lịch 6/1 – hết tháng 3');
  E(c, 'Lễ Tình nhân Valentine', iso(y, 2, 14));
  E(c, 'Rằm tháng Giêng (Tết Nguyên Tiêu)', lun(y, 1, 15, tz), null, 'Âm lịch 15/1');
  E(c, 'Quốc tế Phụ nữ', iso(y, 3, 8));
  E(c, 'Tết Hàn thực (bánh trôi bánh chay)', lun(y, 3, 3, tz), null, 'Âm lịch 3/3');
  E(c, 'Lễ hội Đền Hùng', lun(y, 3, 1, tz), lun(y, 3, 10, tz), 'Âm lịch 1/3 – 10/3');
  E(c, 'Giỗ Tổ Hùng Vương (nghỉ lễ)', lun(y, 3, 10, tz), null, 'Âm lịch 10/3');
  E(c, 'Giải phóng miền Nam & Quốc tế Lao động (nghỉ lễ)', iso(y, 4, 30), iso(y, 5, 1));
  E(c, 'Lễ Phật Đản', lun(y, 4, 15, tz), null, 'Âm lịch 15/4');
  E(c, 'Quốc tế Thiếu nhi', iso(y, 6, 1));
  E(c, 'Tết Đoan Ngọ (diệt sâu bọ)', lun(y, 5, 5, tz), null, 'Âm lịch 5/5');
  E(c, 'Lễ Vu Lan báo hiếu', lun(y, 7, 15, tz), null, 'Âm lịch 15/7');
  E(c, 'Quốc khánh (nghỉ 2/9 và một ngày liền kề)', iso(y, 9, 2));
  E(c, 'Tết Trung Thu', lun(y, 8, 15, tz), null, 'Âm lịch 15/8');
  E(c, 'Ngày Phụ nữ Việt Nam', iso(y, 10, 20));
  E(c, 'Ngày Nhà giáo Việt Nam', iso(y, 11, 20));
  E(c, 'Lễ Giáng sinh', iso(y, 12, 24), iso(y, 12, 25));
});
EACH(y => {
  const tz = 8, c = 'CN';
  E(c, 'Tết Dương lịch (Nguyên Đán)', iso(y, 1, 1));
  E(c, 'Lễ hội băng tuyết Cáp Nhĩ Tân', iso(y, 1, 5), iso(y, 2, 28), APX);
  E(c, 'Xuân Tiết – Tết âm lịch (tuần lễ vàng)', lunarNYE(y, tz), add(lun(y, 1, 1, tz), 6), 'Âm lịch 30/12 – 7/1. Lịch nghỉ chính thức công bố hằng năm');
  E(c, 'Tết Nguyên Tiêu (lễ hội đèn lồng)', lun(y, 1, 15, tz), null, 'Âm lịch 15/1');
  E(c, 'Tết Thanh Minh', term(y, 15, tz, 3));
  E(c, 'Quốc tế Lao động (nghỉ lễ)', iso(y, 5, 1), iso(y, 5, 5), 'Lịch nghỉ chính thức công bố hằng năm');
  E(c, 'Tết Đoan Ngọ (đua thuyền rồng)', lun(y, 5, 5, tz), null, 'Âm lịch 5/5');
  E(c, 'Lễ Thất Tịch (Valentine Trung Quốc)', lun(y, 7, 7, tz), null, 'Âm lịch 7/7');
  E(c, 'Tết Trung Thu', lun(y, 8, 15, tz), null, 'Âm lịch 15/8');
  E(c, 'Quốc khánh (tuần lễ vàng)', iso(y, 10, 1), iso(y, 10, 7));
  E(c, 'Tết Trùng Cửu', lun(y, 9, 9, tz), null, 'Âm lịch 9/9');
  E(c, 'Ngày Độc thân 11/11 (săn sale)', iso(y, 11, 11));
});
EACH(y => {
  const c = 'JP';
  E(c, 'Tết Shōgatsu', iso(y, 1, 1), iso(y, 1, 3));
  E(c, 'Lễ Thành nhân (Seijin no Hi)', nth(y, 1, 1, 2));
  E(c, 'Ngày Quốc khánh (Kenkoku Kinen)', iso(y, 2, 11));
  E(c, 'Valentine', iso(y, 2, 14));
  E(c, 'Sinh nhật Thiên hoàng', iso(y, 2, 23));
  E(c, 'White Day', iso(y, 3, 14));
  E(c, 'Ngày Xuân phân (nghỉ lễ)', term(y, 0, 9, 3));
  E(c, 'Mùa hoa anh đào (Tokyo, Kyoto)', iso(y, 3, 25), iso(y, 4, 10), 'Ước lượng, tùy thời tiết từng năm');
  E(c, 'Tuần lễ vàng (Golden Week)', iso(y, 4, 29), iso(y, 5, 5));
  E(c, 'Lễ Thất Tịch Tanabata', iso(y, 7, 7));
  E(c, 'Ngày của Biển (Umi no Hi)', nth(y, 7, 1, 3));
  E(c, 'Lễ Obon', iso(y, 8, 13), iso(y, 8, 16));
  E(c, 'Ngày Kính lão', nth(y, 9, 1, 3));
  E(c, 'Ngày Thu phân (nghỉ lễ)', term(y, 180, 9, 9));
  E(c, 'Ngày Thể thao', nth(y, 10, 1, 2));
  E(c, 'Ngày Văn hóa', iso(y, 11, 3));
  E(c, 'Ngày Cảm tạ Lao động', iso(y, 11, 23));
  E(c, 'Giáng sinh', iso(y, 12, 24), iso(y, 12, 25));
  E(c, 'Đêm giao thừa Ōmisoka', iso(y, 12, 31));
});
EACH(y => {
  const tz = 9, c = 'KR';
  E(c, 'Năm mới (Sinjeong)', iso(y, 1, 1));
  E(c, 'Tết Seollal', lunarNYE(y, tz), lun(y, 1, 2, tz), 'Âm lịch 30/12 – 2/1');
  E(c, 'Ngày Độc lập (Samiljeol)', iso(y, 3, 1));
  E(c, 'White Day', iso(y, 3, 14));
  E(c, 'Ngày Thiếu nhi', iso(y, 5, 5));
  E(c, 'Lễ Phật Đản', lun(y, 4, 8, tz), null, 'Âm lịch 8/4');
  E(c, 'Ngày Tưởng niệm', iso(y, 6, 6));
  E(c, 'Ngày Giải phóng', iso(y, 8, 15));
  E(c, 'Tết Chuseok (Trung thu)', lun(y, 8, 14, tz), lun(y, 8, 16, tz), 'Âm lịch 14/8 – 16/8');
  E(c, 'Ngày Lập quốc', iso(y, 10, 3));
  E(c, 'Ngày Hangul', iso(y, 10, 9));
  E(c, 'Ngày Pepero', iso(y, 11, 11));
  E(c, 'Giáng sinh', iso(y, 12, 25));
});
EACH(y => {
  const tz = 8, c = 'TW';
  E(c, 'Tết Dương lịch', iso(y, 1, 1));
  E(c, 'Tết âm lịch', lunarNYE(y, tz), add(lun(y, 1, 1, tz), 4), 'Âm lịch 30/12 – 5/1, lịch nghỉ chính thức công bố hằng năm');
  E(c, 'Lễ hội đèn lồng Nguyên Tiêu', lun(y, 1, 15, tz), null, 'Âm lịch 15/1');
  E(c, 'Ngày Hòa bình 228', iso(y, 2, 28));
  E(c, 'Ngày Thiếu nhi', iso(y, 4, 4));
  E(c, 'Tết Thanh Minh', term(y, 15, tz, 3));
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Tết Đoan Ngọ', lun(y, 5, 5, tz), null, 'Âm lịch 5/5');
  E(c, 'Tết Trung Thu', lun(y, 8, 15, tz), null, 'Âm lịch 15/8');
  E(c, 'Quốc khánh Song Thập', iso(y, 10, 10));
});
EACH(y => {
  const tz = 8, c = 'HK', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Tết âm lịch', lun(y, 1, 1, tz), lun(y, 1, 3, tz), 'Âm lịch 1/1 – 3/1');
  E(c, 'Tết Thanh Minh', term(y, 15, tz, 3));
  E(c, 'Lễ Phục Sinh (Thứ Sáu Tuần Thánh – Thứ Hai Phục Sinh)', add(e, -2), add(e, 1));
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Lễ Phật Đản', lun(y, 4, 8, tz), null, 'Âm lịch 8/4');
  E(c, 'Tết Đoan Ngọ (đua thuyền rồng)', lun(y, 5, 5, tz), null, 'Âm lịch 5/5');
  E(c, 'Ngày thành lập Đặc khu', iso(y, 7, 1));
  E(c, 'Ngày sau Trung Thu (nghỉ lễ)', lun(y, 8, 16, tz), null, 'Âm lịch 16/8');
  E(c, 'Quốc khánh Trung Quốc', iso(y, 10, 1));
  E(c, 'Tết Trùng Cửu', lun(y, 9, 9, tz), null, 'Âm lịch 9/9');
  E(c, 'Giáng sinh', iso(y, 12, 25), iso(y, 12, 26));
});
EACH(y => {
  const c = 'TH';
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Ngày Thiếu nhi', nth(y, 1, 6, 2));
  if (MAKHA[y]) E(c, 'Lễ Makha Bucha (Phật giáo)', MAKHA[y]);
  E(c, 'Ngày Chakri', iso(y, 4, 6));
  E(c, 'Tết té nước Songkran', iso(y, 4, 13), iso(y, 4, 15));
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Ngày Đăng quang', iso(y, 5, 4));
  if (VISAKHA[y]) E(c, 'Lễ Visakha Bucha (Phật Đản)', VISAKHA[y], null, y >= 2029 ? APX : '');
  E(c, 'Sinh nhật Hoàng hậu Suthida', iso(y, 6, 3));
  if (VISAKHA[y]) E(c, 'Lễ Asahna Bucha (dự kiến)', y === 2027 ? '2027-07-18' : add(VISAKHA[y], 59), null, y === 2027 ? '' : APX);
  E(c, 'Sinh nhật Quốc vương', iso(y, 7, 28));
  E(c, 'Ngày của Mẹ', iso(y, 8, 12));
  E(c, 'Ngày tưởng niệm Vua Bhumibol', iso(y, 10, 13));
  E(c, 'Ngày Chulalongkorn', iso(y, 10, 23));
  E(c, 'Lễ hội thả đèn Loy Krathong', lun(y, 10, 15, 7), null, 'Rằm tháng 12 lịch Thái, ' + APX.toLowerCase());
  E(c, 'Ngày của Cha', iso(y, 12, 5));
  E(c, 'Ngày Hiến pháp', iso(y, 12, 10));
  E(c, 'Đêm giao thừa', iso(y, 12, 31));
});
EACH(y => {
  const c = 'SG', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Tết Nguyên Đán', lun(y, 1, 1, 8), lun(y, 1, 2, 8), 'Âm lịch 1/1 – 2/1');
  E(c, 'Thứ Sáu Tuần Thánh', add(e, -2));
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Lễ Vesak (Phật Đản)', lun(y, 4, 15, 8), null, APX);
  E(c, 'Quốc khánh Singapore', iso(y, 8, 9));
  if (DIWALI[y]) E(c, 'Lễ hội ánh sáng Deepavali', DIWALI[y]);
  E(c, 'Giáng sinh', iso(y, 12, 25));
});
islamicEvents('SG', [[10, 1, 'Hari Raya Puasa (Eid al-Fitr)'], [12, 10, 'Hari Raya Haji (Eid al-Adha)']]);
EACH(y => {
  const c = 'MY';
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Tết Nguyên Đán', lun(y, 1, 1, 8), lun(y, 1, 2, 8), 'Âm lịch 1/1 – 2/1');
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Lễ Wesak (Phật Đản)', lun(y, 4, 15, 8), null, APX);
  E(c, 'Sinh nhật Quốc vương (Agong)', nth(y, 6, 1, 1));
  E(c, 'Quốc khánh Merdeka', iso(y, 8, 31));
  E(c, 'Ngày Malaysia', iso(y, 9, 16));
  if (DIWALI[y]) E(c, 'Lễ hội ánh sáng Deepavali', DIWALI[y]);
  E(c, 'Giáng sinh', iso(y, 12, 25));
});
islamicEvents('MY', [[10, 1, 'Hari Raya Aidilfitri (Eid al-Fitr)', 2], [12, 10, 'Hari Raya Haji (Eid al-Adha)'], [1, 1, 'Năm mới Hồi giáo (Awal Muharram)'], [3, 12, 'Sinh nhật Nhà tiên tri (Maulidur Rasul)']]);
ramadan('MY');
EACH(y => {
  const c = 'ID', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Tết Nguyên Đán (Imlek)', lun(y, 1, 1, 8));
  if (NYEPI[y]) E(c, 'Nyepi – Ngày im lặng ở Bali (đóng cửa sân bay Bali)', NYEPI[y], null, 'Đêm trước có diễu hành Ogoh-Ogoh');
  E(c, 'Thứ Sáu Tuần Thánh', add(e, -2));
  E(c, 'Lễ Phục Sinh', e);
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  if (VISAKHA[y]) E(c, 'Lễ Waisak (Phật Đản)', VISAKHA[y], null, APX);
  E(c, 'Lễ Thăng Thiên', add(e, 39));
  E(c, 'Ngày Pancasila', iso(y, 6, 1));
  E(c, 'Quốc khánh', iso(y, 8, 17));
  E(c, 'Giáng sinh', iso(y, 12, 25));
});
islamicEvents('ID', [[7, 27, 'Isra Mi\'raj'], [10, 1, 'Idul Fitri (Lebaran)', 2], [12, 10, 'Idul Adha'], [1, 1, 'Năm mới Hồi giáo'], [3, 12, 'Maulid Nabi']]);
ramadan('ID');
EACH(y => {
  const c = 'PH', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Lễ hội Sinulog (Cebu)', nth(y, 1, 0, 3));
  E(c, 'Tết Nguyên Đán', lun(y, 1, 1, 8));
  E(c, 'Kỷ niệm Cách mạng EDSA', iso(y, 2, 25));
  E(c, 'Tuần Thánh (nghỉ lễ)', add(e, -3), add(e, -1));
  E(c, 'Ngày Dũng cảm (Araw ng Kagitingan)', iso(y, 4, 9));
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Ngày Độc lập', iso(y, 6, 12));
  E(c, 'Ngày Ninoy Aquino', iso(y, 8, 21));
  E(c, 'Ngày Anh hùng dân tộc', last(y, 8, 1));
  E(c, 'Lễ Các Thánh & Lễ Các Đẳng', iso(y, 11, 1), iso(y, 11, 2));
  E(c, 'Ngày Bonifacio', iso(y, 11, 30));
  E(c, 'Lễ Đức Mẹ Vô nhiễm', iso(y, 12, 8));
  E(c, 'Giáng sinh', iso(y, 12, 24), iso(y, 12, 25));
  E(c, 'Ngày Rizal', iso(y, 12, 30));
});
islamicEvents('PH', [[10, 1, 'Eid al-Fitr'], [12, 10, 'Eid al-Adha']]);
EACH(y => {
  const c = 'IN';
  E(c, 'Ngày Cộng hòa', iso(y, 1, 26));
  if (HOLI[y]) E(c, 'Lễ hội sắc màu Holi', add(HOLI[y], -1), HOLI[y], 'Tối hôm trước đốt lửa Holika Dahan');
  E(c, 'Ngày Độc lập', iso(y, 8, 15));
  E(c, 'Sinh nhật Gandhi', iso(y, 10, 2));
  if (DIWALI[y]) E(c, 'Lễ hội ánh sáng Diwali (5 ngày)', add(DIWALI[y], -2), add(DIWALI[y], 2), 'Ngày chính: ' + DIWALI[y].split('-').reverse().join('/'));
  E(c, 'Giáng sinh', iso(y, 12, 25));
});
islamicEvents('IN', [[10, 1, 'Eid al-Fitr'], [12, 10, 'Eid al-Adha (Bakrid)']]);

/* ---------------- Middle East & Africa ---------------- */
EACH(y => {
  E('AE', 'Năm mới', iso(y, 1, 1));
  E('AE', 'Ngày Tưởng niệm', iso(y, 12, 1));
  E('AE', 'Quốc khánh UAE', iso(y, 12, 2), iso(y, 12, 3));
  E('AE', 'Lễ hội mua sắm Dubai', iso(y, 12, 15), iso(y + 1, 1, 29), APX);
});
islamicEvents('AE', [[10, 1, 'Eid al-Fitr', 3], [12, 9, 'Ngày Arafat'], [12, 10, 'Eid al-Adha', 3], [1, 1, 'Năm mới Hồi giáo'], [3, 12, 'Sinh nhật Nhà tiên tri']]);
ramadan('AE');
EACH(y => {
  E('SA', 'Ngày Thành lập', iso(y, 2, 22));
  E('SA', 'Quốc khánh Ả Rập Xê Út', iso(y, 9, 23));
});
islamicEvents('SA', [[10, 1, 'Eid al-Fitr', 4], [12, 8, 'Mùa hành hương Hajj', 6], [12, 10, 'Eid al-Adha', 4]]);
ramadan('SA');
EACH(y => {
  E('TR', 'Năm mới', iso(y, 1, 1));
  E('TR', 'Ngày Chủ quyền & Thiếu nhi', iso(y, 4, 23));
  E('TR', 'Quốc tế Lao động', iso(y, 5, 1));
  E('TR', 'Ngày Thanh niên & Thể thao', iso(y, 5, 19));
  E('TR', 'Ngày Dân chủ', iso(y, 7, 15));
  E('TR', 'Ngày Chiến thắng', iso(y, 8, 30));
  E('TR', 'Ngày Cộng hòa', iso(y, 10, 29));
});
islamicEvents('TR', [[10, 1, 'Ramazan Bayramı (Eid al-Fitr)', 3], [12, 10, 'Kurban Bayramı (Eid al-Adha)', 4]]);
EACH(y => {
  const o = orthodoxEaster(y);
  E('EG', 'Giáng sinh Chính thống giáo Copt', iso(y, 1, 7));
  E('EG', 'Kỷ niệm Cách mạng 25/1', iso(y, 1, 25));
  E('EG', 'Ngày Giải phóng Sinai', iso(y, 4, 25));
  E('EG', 'Lễ đón xuân Sham el-Nessim', add(o, 1));
  E('EG', 'Quốc tế Lao động', iso(y, 5, 1));
  E('EG', 'Kỷ niệm Cách mạng 30/6', iso(y, 6, 30));
  E('EG', 'Kỷ niệm Cách mạng 23/7', iso(y, 7, 23));
  E('EG', 'Ngày Lực lượng Vũ trang', iso(y, 10, 6));
});
islamicEvents('EG', [[10, 1, 'Eid al-Fitr', 3], [12, 9, 'Ngày Arafat'], [12, 10, 'Eid al-Adha', 3], [1, 1, 'Năm mới Hồi giáo'], [3, 12, 'Sinh nhật Nhà tiên tri']]);
ramadan('EG');

/* ---------------- Europe ---------------- */
EACH(y => {
  const c = 'GB', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Valentine', iso(y, 2, 14));
  E(c, 'Ngày của Mẹ (Mothering Sunday)', add(e, -21));
  E(c, 'Lễ Phục Sinh (Thứ Sáu Tuần Thánh – Thứ Hai Phục Sinh)', add(e, -2), add(e, 1));
  E(c, 'Nghỉ lễ đầu tháng 5', nth(y, 5, 1, 1));
  E(c, 'Nghỉ lễ mùa xuân', last(y, 5, 1));
  E(c, 'Lễ hội đường phố Notting Hill', add(last(y, 8, 1), -1), last(y, 8, 1));
  E(c, 'Nghỉ lễ mùa hè', last(y, 8, 1));
  E(c, 'Halloween', iso(y, 10, 31));
  E(c, 'Đêm pháo hoa Guy Fawkes', iso(y, 11, 5));
  E(c, 'Chủ nhật Tưởng niệm', nth(y, 11, 0, 2));
  E(c, 'Giáng sinh & Boxing Day', iso(y, 12, 25), iso(y, 12, 26));
});
EACH(y => {
  const c = 'FR', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Thứ Hai Phục Sinh', add(e, 1));
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Ngày Chiến thắng 1945', iso(y, 5, 8));
  E(c, 'Lễ Thăng Thiên', add(e, 39));
  E(c, 'Thứ Hai Lễ Ngũ Tuần', add(e, 50));
  E(c, 'Lễ hội Âm nhạc (Fête de la Musique)', iso(y, 6, 21));
  E(c, 'Quốc khánh Pháp (Bastille)', iso(y, 7, 14));
  E(c, 'Lễ Đức Mẹ Lên Trời', iso(y, 8, 15));
  E(c, 'Lễ Các Thánh', iso(y, 11, 1));
  E(c, 'Ngày Đình chiến', iso(y, 11, 11));
  E(c, 'Giáng sinh', iso(y, 12, 25));
});
EACH(y => {
  const c = 'DE', e = easter(y);
  let fs1 = iso(y, 10, 1); while (wday(fs1) !== 0) fs1 = add(fs1, 1);
  const oEnd = fs1 < iso(y, 10, 3) ? iso(y, 10, 3) : fs1;
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Lễ hội Karneval (Cologne, Mainz)', add(e, -52), add(e, -47));
  E(c, 'Lễ Phục Sinh (Thứ Sáu Tuần Thánh – Thứ Hai Phục Sinh)', add(e, -2), add(e, 1));
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Lễ Thăng Thiên', add(e, 39));
  E(c, 'Thứ Hai Lễ Ngũ Tuần', add(e, 50));
  E(c, 'Lễ hội bia Oktoberfest (Munich)', add(fs1, -15), oEnd);
  E(c, 'Ngày Thống nhất nước Đức', iso(y, 10, 3));
  E(c, 'Chợ Giáng sinh', add(advent1(y), -4), iso(y, 12, 23), APX);
  E(c, 'Giáng sinh', iso(y, 12, 24), iso(y, 12, 26));
  E(c, 'Đêm giao thừa Silvester', iso(y, 12, 31));
});
EACH(y => {
  const c = 'IT', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Lễ Hiển Linh (Epifania)', iso(y, 1, 6));
  E(c, 'Lễ hội hóa trang Venice', add(e, -58), add(e, -47), APX);
  E(c, 'Phục Sinh & Pasquetta', e, add(e, 1));
  E(c, 'Ngày Giải phóng', iso(y, 4, 25));
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Ngày Cộng hòa', iso(y, 6, 2));
  E(c, 'Lễ Ferragosto', iso(y, 8, 15));
  E(c, 'Lễ Các Thánh', iso(y, 11, 1));
  E(c, 'Lễ Đức Mẹ Vô nhiễm', iso(y, 12, 8));
  E(c, 'Giáng sinh', iso(y, 12, 25), iso(y, 12, 26));
});
EACH(y => {
  const c = 'ES', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Lễ Ba Vua (Reyes)', iso(y, 1, 6));
  E(c, 'Lễ hội lửa Las Fallas (Valencia)', iso(y, 3, 15), iso(y, 3, 19));
  E(c, 'Tuần Thánh (Semana Santa)', add(e, -7), e);
  E(c, 'Hội chợ tháng Tư (Seville)', add(e, 14), add(e, 20), APX);
  E(c, 'Lễ hội bò tót San Fermín (Pamplona)', iso(y, 7, 6), iso(y, 7, 14));
  E(c, 'Lễ hội ném cà chua La Tomatina', last(y, 8, 3));
  E(c, 'Lễ Đức Mẹ Lên Trời', iso(y, 8, 15));
  E(c, 'Quốc khánh Tây Ban Nha', iso(y, 10, 12));
  E(c, 'Lễ Các Thánh', iso(y, 11, 1));
  E(c, 'Ngày Hiến pháp', iso(y, 12, 6));
  E(c, 'Lễ Đức Mẹ Vô nhiễm', iso(y, 12, 8));
  E(c, 'Giáng sinh', iso(y, 12, 25));
});
EACH(y => {
  const c = 'NL', e = easter(y);
  const kd = wday(iso(y, 4, 27)) === 0 ? iso(y, 4, 26) : iso(y, 4, 27);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Mùa hoa tulip (vườn Keukenhof)', iso(y, 3, 20), iso(y, 5, 10), APX);
  E(c, 'Lễ Phục Sinh', e, add(e, 1));
  E(c, 'Ngày Quốc vương (King\'s Day)', kd);
  E(c, 'Ngày Giải phóng', iso(y, 5, 5));
  E(c, 'Lễ Thăng Thiên', add(e, 39));
  E(c, 'Thứ Hai Lễ Ngũ Tuần', add(e, 50));
  E(c, 'Lễ Sinterklaas', iso(y, 12, 5));
  E(c, 'Giáng sinh', iso(y, 12, 25), iso(y, 12, 26));
});
EACH(y => {
  const c = 'RU', o = orthodoxEaster(y);
  E(c, 'Kỳ nghỉ Năm mới', iso(y, 1, 1), iso(y, 1, 8));
  E(c, 'Giáng sinh Chính thống giáo', iso(y, 1, 7));
  E(c, 'Ngày Bảo vệ Tổ quốc', iso(y, 2, 23));
  E(c, 'Lễ hội tiễn đông Maslenitsa', add(o, -55), add(o, -49));
  E(c, 'Quốc tế Phụ nữ', iso(y, 3, 8));
  E(c, 'Lễ Phục Sinh Chính thống giáo', o);
  E(c, 'Ngày Mùa xuân & Lao động', iso(y, 5, 1));
  E(c, 'Ngày Chiến thắng', iso(y, 5, 9));
  E(c, 'Ngày nước Nga', iso(y, 6, 12));
  E(c, 'Ngày Đoàn kết dân tộc', iso(y, 11, 4));
});

/* ---------------- Americas & Oceania ---------------- */
EACH(y => {
  const c = 'US', e = easter(y), tg = nth(y, 11, 4, 4);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Ngày Martin Luther King', nth(y, 1, 1, 3));
  E(c, 'Super Bowl', nth(y, 2, 0, 2), null, APX);
  E(c, 'Valentine', iso(y, 2, 14));
  E(c, 'Ngày Tổng thống', nth(y, 2, 1, 3));
  E(c, 'Lễ Thánh Patrick', iso(y, 3, 17));
  E(c, 'Lễ Phục Sinh', e);
  E(c, 'Ngày của Mẹ', nth(y, 5, 0, 2));
  E(c, 'Ngày Tưởng niệm', last(y, 5, 1));
  E(c, 'Ngày của Cha', nth(y, 6, 0, 3));
  E(c, 'Juneteenth', iso(y, 6, 19));
  E(c, 'Quốc khánh Mỹ (4/7)', iso(y, 7, 4));
  E(c, 'Ngày Lao động', nth(y, 9, 1, 1));
  E(c, 'Halloween', iso(y, 10, 31));
  E(c, 'Ngày Cựu chiến binh', iso(y, 11, 11));
  E(c, 'Lễ Tạ ơn & Black Friday', tg, add(tg, 1));
  E(c, 'Giáng sinh', iso(y, 12, 25));
  E(c, 'Đêm giao thừa (Times Square)', iso(y, 12, 31));
});
EACH(y => {
  const c = 'CA', e = easter(y);
  let vd = iso(y, 5, 24); while (wday(vd) !== 1) vd = add(vd, -1);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Ngày Gia đình (đa số tỉnh)', nth(y, 2, 1, 3));
  E(c, 'Lễ Phục Sinh (Thứ Sáu Tuần Thánh – Thứ Hai)', add(e, -2), add(e, 1));
  E(c, 'Ngày Victoria', vd);
  E(c, 'Quốc khánh Canada', iso(y, 7, 1));
  E(c, 'Nghỉ lễ Civic (đa số tỉnh)', nth(y, 8, 1, 1));
  E(c, 'Ngày Lao động', nth(y, 9, 1, 1));
  E(c, 'Ngày Sự thật & Hòa giải', iso(y, 9, 30));
  E(c, 'Lễ Tạ ơn', nth(y, 10, 1, 2));
  E(c, 'Halloween', iso(y, 10, 31));
  E(c, 'Ngày Tưởng niệm', iso(y, 11, 11));
  E(c, 'Giáng sinh & Boxing Day', iso(y, 12, 25), iso(y, 12, 26));
});
EACH(y => {
  const c = 'MX', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Lễ Ba Vua', iso(y, 1, 6));
  E(c, 'Ngày Hiến pháp', nth(y, 2, 1, 1));
  E(c, 'Ngày Benito Juárez', nth(y, 3, 1, 3));
  E(c, 'Tuần Thánh (Semana Santa)', add(e, -7), e);
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Cinco de Mayo', iso(y, 5, 5));
  E(c, 'Quốc khánh Mexico (đêm Grito 15/9)', iso(y, 9, 15), iso(y, 9, 16));
  E(c, 'Ngày của Người chết (Día de Muertos)', iso(y, 10, 31), iso(y, 11, 2));
  E(c, 'Ngày Cách mạng', nth(y, 11, 1, 3));
  E(c, 'Lễ Đức Mẹ Guadalupe', iso(y, 12, 12));
  E(c, 'Lễ hội Las Posadas', iso(y, 12, 16), iso(y, 12, 24));
  E(c, 'Giáng sinh', iso(y, 12, 25));
});
EACH(y => {
  const c = 'BR', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Lễ hội Carnaval (Rio)', add(e, -51), add(e, -46), 'Kết thúc vào Thứ Tư Lễ Tro');
  E(c, 'Ngày Tiradentes', iso(y, 4, 21));
  E(c, 'Thứ Sáu Tuần Thánh & Phục Sinh', add(e, -2), e);
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Lễ Mình Máu Thánh Chúa', add(e, 60));
  E(c, 'Lễ hội tháng Sáu (Festa Junina)', iso(y, 6, 1), iso(y, 6, 30));
  E(c, 'Quốc khánh Brazil', iso(y, 9, 7));
  E(c, 'Lễ Đức Mẹ Aparecida', iso(y, 10, 12));
  E(c, 'Lễ Các Đẳng (Finados)', iso(y, 11, 2));
  E(c, 'Ngày Tuyên bố Cộng hòa', iso(y, 11, 15));
  E(c, 'Ngày Ý thức Da đen', iso(y, 11, 20));
  E(c, 'Giáng sinh', iso(y, 12, 25));
  E(c, 'Đêm giao thừa Réveillon (Copacabana)', iso(y, 12, 31));
});
EACH(y => {
  const c = 'AR', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Lễ hội Carnaval', add(e, -48), add(e, -47));
  E(c, 'Ngày Tưởng niệm 24/3', iso(y, 3, 24));
  E(c, 'Ngày Cựu chiến binh Malvinas', iso(y, 4, 2));
  E(c, 'Thứ Năm & Thứ Sáu Tuần Thánh', add(e, -3), add(e, -2));
  E(c, 'Quốc tế Lao động', iso(y, 5, 1));
  E(c, 'Cách mạng Tháng Năm', iso(y, 5, 25));
  E(c, 'Ngày Quốc kỳ', iso(y, 6, 20));
  E(c, 'Ngày Độc lập', iso(y, 7, 9));
  E(c, 'Ngày Tướng San Martín', nth(y, 8, 1, 3), null, APX);
  E(c, 'Lễ Đức Mẹ Vô nhiễm', iso(y, 12, 8));
  E(c, 'Giáng sinh', iso(y, 12, 25));
});
EACH(y => {
  const c = 'AU', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1));
  E(c, 'Quốc khánh Úc', iso(y, 1, 26));
  E(c, 'Lễ Phục Sinh (Thứ Sáu Tuần Thánh – Thứ Hai)', add(e, -2), add(e, 1));
  E(c, 'Ngày ANZAC', iso(y, 4, 25));
  E(c, 'Sinh nhật Quốc vương (đa số bang)', nth(y, 6, 1, 2));
  E(c, 'Cúp đua ngựa Melbourne', nth(y, 11, 2, 1));
  E(c, 'Giáng sinh & Boxing Day', iso(y, 12, 25), iso(y, 12, 26));
  E(c, 'Pháo hoa giao thừa Sydney', iso(y, 12, 31));
});
EACH(y => {
  const c = 'NZ', e = easter(y);
  E(c, 'Năm mới', iso(y, 1, 1), iso(y, 1, 2));
  E(c, 'Ngày Waitangi', iso(y, 2, 6));
  E(c, 'Lễ Phục Sinh (Thứ Sáu Tuần Thánh – Thứ Hai)', add(e, -2), add(e, 1));
  E(c, 'Ngày ANZAC', iso(y, 4, 25));
  E(c, 'Sinh nhật Quốc vương', nth(y, 6, 1, 1));
  if (MATARIKI[y]) E(c, 'Matariki – Năm mới của người Maori', MATARIKI[y]);
  E(c, 'Ngày Lao động', nth(y, 10, 1, 4));
  E(c, 'Giáng sinh & Boxing Day', iso(y, 12, 25), iso(y, 12, 26));
});

/* ---------------- Cultural days: not public holidays, but widely celebrated (and good stories) ---------------- */
const CUL = 'Ngày văn hóa, không phải ngày nghỉ';
const thaipusam = y => {   // full moon of the Tamil month Thai (mid-January to mid-February)
  for (const [ly, lm] of [[y - 1, 12], [y, 1]]) { const d = lun(ly, lm, 15, 8); if (d >= iso(y, 1, 14) && d <= iso(y, 2, 13)) return d; }
  return null;
};
EACH(y => {
  const e = easter(y);
  // Vietnam
  E('VN', 'Lễ Thất Tịch (Ngưu Lang Chức Nữ)', lun(y, 7, 7, 7), null, 'Âm lịch 7/7. ' + CUL);
  E('VN', 'Tiết Thanh minh (tảo mộ)', term(y, 15, 7, 3), null, 'Tiết khí Thanh minh. ' + CUL);
  E('VN', 'Halloween', iso(y, 10, 31), null, CUL);
  // China, Hong Kong, Taiwan
  E('CN', 'Valentine', iso(y, 2, 14), null, CUL);
  E('CN', 'Ngày 520 (Anh yêu em)', iso(y, 5, 20), null, CUL);
  E('CN', 'Đêm Bình An và Giáng sinh', iso(y, 12, 24), iso(y, 12, 25), CUL);
  E('TW', 'Lễ Thất Tịch', lun(y, 7, 7, 8), null, 'Âm lịch 7/7. ' + CUL);
  E('TW', 'Tết Trung Nguyên (tháng cô hồn)', lun(y, 7, 15, 8), null, 'Âm lịch 15/7. ' + CUL);
  E('HK', 'Lễ hội Vu Lan (Yu Lan)', lun(y, 7, 15, 8), null, 'Âm lịch 15/7. ' + CUL);
  E('HK', 'Halloween', iso(y, 10, 31), null, CUL);
  // Japan, Korea
  E('JP', 'Lễ Setsubun (ném đậu đuổi quỷ)', add(term(y, 315, 9, 2), -1), null, CUL);
  E('JP', 'Lễ Búp bê Hinamatsuri', iso(y, 3, 3), null, CUL);
  E('JP', 'Ngắm trăng Tsukimi', lun(y, 8, 15, 9), null, 'Âm lịch 15/8. ' + CUL);
  E('JP', 'Halloween (Shibuya)', iso(y, 10, 31), null, CUL);
  E('JP', 'Lễ Shichi-Go-San (trẻ 3, 5, 7 tuổi)', iso(y, 11, 15), null, CUL);
  E('KR', 'Valentine', iso(y, 2, 14), null, CUL);
  E('KR', 'Black Day', iso(y, 4, 14), null, CUL);
  E('KR', 'Ngày Cha Mẹ (Eobeoinal)', iso(y, 5, 8), null, CUL);
  // Southeast and South Asia
  E('TH', 'Valentine', iso(y, 2, 14), null, CUL);
  E('TH', 'Tết Nguyên Đán (phố Tàu Yaowarat)', lun(y, 1, 1, 7), add(lun(y, 1, 1, 7), 2), CUL);
  E('TH', 'Giáng sinh', iso(y, 12, 24), iso(y, 12, 25), CUL);
  E('SG', 'Valentine', iso(y, 2, 14), null, CUL);
  E('SG', 'Tết Trung Nguyên (tháng cô hồn)', lun(y, 7, 15, 8), null, 'Âm lịch 15/7. ' + CUL);
  E('SG', 'Tết Trung Thu', lun(y, 8, 15, 8), null, 'Âm lịch 15/8. ' + CUL);
  E('MY', 'Tết Trung Thu', lun(y, 8, 15, 8), null, 'Âm lịch 15/8. ' + CUL);
  const tp = thaipusam(y); if (tp) E('MY', 'Lễ hội Thaipusam (động Batu)', add(tp, -1), tp, 'Dự kiến, có thể lệch 1 ngày. Nghỉ lễ ở một số bang');
  E('ID', 'Ngày Kartini', iso(y, 4, 21), null, CUL);
  E('ID', 'Ngày Batik', iso(y, 10, 2), null, CUL);
  E('PH', 'Valentine', iso(y, 2, 14), null, CUL);
  E('PH', 'Simbang Gabi (9 đêm lễ trước Giáng sinh)', iso(y, 12, 16), iso(y, 12, 24), CUL);
  E('IN', 'Lễ hội mùa màng Pongal và Makar Sankranti', iso(y, 1, 14), iso(y, 1, 17), APX);
  // Middle East
  E('TR', 'Lễ hội mùa xuân Hıdırellez', iso(y, 5, 5), iso(y, 5, 6), CUL);
  E('EG', 'Mặt trời chiếu tượng Abu Simbel', iso(y, 2, 22), null, CUL);
  E('EG', 'Mặt trời chiếu tượng Abu Simbel', iso(y, 10, 22), null, CUL);
  // Europe
  E('GB', 'Đêm thơ Burns (Scotland)', iso(y, 1, 25), null, CUL);
  E('GB', 'Ngày bánh kếp (Pancake Day)', add(e, -47), null, CUL);
  E('FR', 'Lễ Nến Chandeleur (ngày bánh crêpe)', iso(y, 2, 2), null, CUL);
  E('FR', 'Saint-Valentin', iso(y, 2, 14), null, CUL);
  E('FR', "Cá tháng Tư (Poisson d'avril)", iso(y, 4, 1), null, CUL);
  E('FR', 'Rượu vang Beaujolais Nouveau', nth(y, 11, 4, 3), null, CUL);
  E('DE', 'Lễ Thánh Martin (rước đèn lồng)', iso(y, 11, 11), null, CUL);
  E('DE', 'Ngày Thánh Nikolaus', iso(y, 12, 6), null, CUL);
  E('IT', 'San Valentino (Terni)', iso(y, 2, 14), null, CUL);
  E('ES', 'Lễ Sant Jordi (sách và hoa hồng)', iso(y, 4, 23), null, CUL);
  E('ES', 'Đêm lửa San Juan', iso(y, 6, 23), null, CUL);
  E('RU', 'Ngày Tatiana (Ngày Sinh viên)', iso(y, 1, 25), null, CUL);
  E('RU', 'Valentine', iso(y, 2, 14), null, CUL);
  E('RU', 'Đêm Ivan Kupala', iso(y, 7, 6), iso(y, 7, 7), CUL);
  // Americas, Oceania
  E('US', 'Ngày Chuột chũi (Groundhog Day)', iso(y, 2, 2), null, CUL);
  E('US', "Cá tháng Tư (April Fools' Day)", iso(y, 4, 1), null, CUL);
  E('CA', 'Valentine', iso(y, 2, 14), null, CUL);
  E('MX', 'Ngày Tình yêu và Tình bạn (Día del Amor y la Amistad)', iso(y, 2, 14), null, CUL);
  E('MX', 'Ngày của Mẹ (Día de las Madres)', iso(y, 5, 10), null, CUL);
  E('BR', 'Ngày của Mẹ (Dia das Mães)', nth(y, 5, 0, 2), null, CUL);
  E('BR', 'Ngày Tình nhân Brazil (Dia dos Namorados)', iso(y, 6, 12), null, CUL);
  E('AR', 'Ngày Tình nhân (Día de los Enamorados)', iso(y, 2, 14), null, CUL);
  E('AR', 'Tuần lễ Ngọt ngào (Semana de la Dulzura)', iso(y, 7, 1), iso(y, 7, 7), CUL);
  E('AR', 'Ngày Bạn bè (Día del Amigo)', iso(y, 7, 20), null, CUL);
  E('AU', 'Valentine', iso(y, 2, 14), null, CUL);
  E('NZ', 'Đêm pháo hoa Guy Fawkes', iso(y, 11, 5), null, CUL);
});

ev.sort((a, b) => a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : a[0] < b[0] ? -1 : 1);
const out = 'window.PD_HOL = ' + JSON.stringify({countries: COUNTRIES, ev}) + ';\n';
fs.writeFileSync(__dirname + '/../www/holidays.js', out);
const per = {}; ev.forEach(e => per[e[0]] = (per[e[0]] || 0) + 1);
console.log('events:', ev.length, 'bytes:', out.length);
console.log(COUNTRIES.map(([c]) => c + ':' + (per[c] || 0)).join(' '));
