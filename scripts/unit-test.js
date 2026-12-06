// Checks the business card reader and the world clock maths. Run: node scripts/unit-test.js
const C = require('../www/card.js');
const W = require('../www/wclock.js');
let fails = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want)));
};

// business cards
let r = C.parse([
  {text: 'CÔNG TY TNHH THƯƠNG MẠI AN PHÁT', h: 30}, {text: 'Nguyễn Minh Anh', h: 52}, {text: 'Trưởng phòng Kinh doanh', h: 28},
  {text: 'ĐT: 0903 123 456', h: 24}, {text: 'Email: anh.nguyen@anphat.com.vn', h: 24}, {text: 'www.anphat.com.vn', h: 24},
  {text: '123 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP.HCM', h: 22}
]);
eq('vn card name', r.name, 'Nguyễn Minh Anh');
eq('vn card company', r.company, 'CÔNG TY TNHH THƯƠNG MẠI AN PHÁT');
eq('vn card title', r.title, 'Trưởng phòng Kinh doanh');
eq('vn card phone', r.phones, ['0903 123 456']);
eq('vn card email', r.email, 'anh.nguyen@anphat.com.vn');
eq('vn card web', r.web, 'www.anphat.com.vn');
eq('vn card isCard', r.isCard, true);

r = C.parse([{text: '深圳市华强科技有限公司', h: 28}, {text: '王小明', h: 60}, {text: '销售经理', h: 30}, {text: '手机：+86 138 0013 8000', h: 22}, {text: '传真：0755-8888 9999', h: 22}, {text: 'wang@huaqiang.cn', h: 22}]);
eq('cn card name', r.name, '王小明');
eq('cn card company', r.company, '深圳市华强科技有限公司');
eq('cn card title', r.title, '销售经理');
eq('cn card phone (no fax)', r.phones, ['+86 138 0013 8000']);

r = C.parse('John A. Smith\nSenior Product Manager\nAcme Robotics Inc.\n+1 (415) 555-0134\njohn.smith@acme.io\nacme.io');
eq('en card', [r.name, r.title, r.company, r.phones[0], r.email, r.web], ['John A. Smith', 'Senior Product Manager', 'Acme Robotics Inc.', '+1 (415) 555-0134', 'john.smith@acme.io', 'acme.io']);
eq('menu is not a card', C.parse('Phở bò 45.000đ\nBún chả 40.000đ\nTrà đá 5.000đ').isCard, false);

// world clock
const jan = Date.UTC(2027, 0, 15, 3, 0);   // 15/01/2027 10:00 in Vietnam
eq('offset VN', W.offsetMin(jan, 'Asia/Ho_Chi_Minh'), 420);
eq('offset Tokyo', W.offsetMin(jan, 'Asia/Tokyo'), 540);
eq('offset New York winter', W.offsetMin(jan, 'America/New_York'), -300);
eq('offset New York summer', W.offsetMin(Date.UTC(2027, 6, 15, 3, 0), 'America/New_York'), -240);
eq('offset Delhi', W.offsetMin(jan, 'Asia/Kolkata'), 330);
eq('diff Tokyo', W.diffText(540 - 420), 'Nhanh hơn 2 giờ');
eq('diff Delhi', W.diffText(330 - 420), 'Chậm hơn 1 giờ 30 phút');
eq('diff same', W.diffText(0), 'Cùng giờ với bạn');
const t = W.at('2027-01-15', 20, 'Asia/Ho_Chi_Minh');   // 10:00 in Vietnam
eq('at() hits 10:00 VN', W.hm(W.parts(t, 'Asia/Ho_Chi_Minh')), '10:00');
eq('same moment in Tokyo', W.hm(W.parts(t, 'Asia/Tokyo')), '12:00');
eq('same moment in NY, the day before', [W.hm(W.parts(t, 'America/New_York')), W.dayWord(W.parts(t, 'America/New_York'), W.parts(t, 'Asia/Ho_Chi_Minh'))], ['22:00', 'hôm qua']);
eq('status weekday office', W.status({h: 10, mi: 0, wd: 3})[0], 'w');
eq('status weekend', W.status({h: 10, mi: 0, wd: 6})[0], 'n');
eq('status evening', W.status({h: 19, mi: 0, wd: 2})[0], 'e');
let s = W.suggest('2027-01-15', 'Asia/Ho_Chi_Minh', ['Asia/Tokyo', 'Asia/Shanghai']);
eq('VN+Tokyo+China common hours', [s.all, s.ranges], [true, ['08:00–16:00']]);
s = W.suggest('2027-01-14', 'Asia/Ho_Chi_Minh', ['Europe/London']);
eq('VN+London common hours', [s.all, s.ranges], [true, ['15:00–18:00']]);
s = W.suggest('2027-01-14', 'Asia/Ho_Chi_Minh', ['America/New_York']);
eq('VN+New York: no common office hour', s.all, false);

// festival stories: every festival in the calendar has a story, links point at stories that exist, greetings use known languages
global.window = global;
require('../www/holidays.js');
require('../www/story/map.js');
for (const f of ['s1', 's2', 's3', 's4']) require('../www/story/' + f + '.js');
const ST = global.PD_STORY, LG = 'vi en zh ja ko th ms id tl hi ar tr fr de it es nl ru pt'.split(' ');
const noStory = [...new Set(global.PD_HOL.ev.filter(e => { const k = ST.keyOf(e[0], e[1]); return !k || !ST.S[k]; }).map(e => e[0] + ': ' + e[1]))];
eq('every festival has a story', noStory, []);
const badRel = [], badLang = [], thin = [];
for (const [k, s] of Object.entries(ST.S)) {
  for (const r of s.rel || []) if (!ST.S[r]) badRel.push(k + '->' + r);
  for (const l of Object.keys(s.g || {})) if (!LG.includes(l)) badLang.push(k + ':' + l);
  if (!s.o || !s.n || !s.y) thin.push(k);
}
eq('related festivals exist', badRel, []);
eq('greeting languages known', badLang, []);
eq('stories have origin, today and meaning', thin, []);
eq('notes belong to stories', Object.keys(ST.N).filter(k => !ST.S[k]), []);
let f = ST.find('JP', 'Halloween (Shibuya)');
eq('Halloween in Japan: story, Japan note, Japanese greeting', [f.key, !!f.note, ST.greet(f.s, 'JP').lang], ['halloween', true, 'ja']);
f = ST.find('KR', 'Tết Chuseok (Trung thu)');
eq('Chuseok is its own story', f && f.key, 'chuseok');
eq('Mid-Autumn in Singapore has a note', !!ST.find('SG', 'Tết Trung Thu').note, true);

// translated photo: lines grouped into blocks, tilt measured, one request per photo unless lines come back wrong
const PIC = require('../www/ocrpic.js');
const scan = {width: 1000, height: 800, lines: [
  {text: '本店营业时间为早上八点', b: 0, pts: [90, 560, 600, 560, 600, 606, 90, 606]},
  {text: '至晚上十点', b: 0, pts: [90, 630, 330, 630, 330, 676, 90, 676]},
  {text: 'Open every', b: 1, pts: [100, 100, 300, 100, 300, 130, 100, 130]},
  {text: 'day', b: 1, pts: [100, 140, 160, 140, 160, 170, 100, 170]},
  {text: '今日特价', b: 2, pts: [700, 760, 1017, 715, 1029, 801, 712, 846]}
]};
const B = PIC.blocks(scan);
eq('blocks from the reader', B.map(b => b.text), ['本店营业时间为早上八点至晚上十点', 'Open every day', '今日特价']);
eq('tilted sticker angle about -8 degrees', Math.round(B[2].a * 180 / Math.PI), -8);
(async () => {
  let calls = 0;
  const ok = await PIC.translateAll(['a', 'b', 'c'], async t => { calls++; return t.toUpperCase(); }, async (idx, fn) => { for (const i of idx) await fn(i); });
  eq('pieces translated in one request', [ok, calls], [['A', 'B', 'C'], 1]);
  calls = 0;
  const merged = await PIC.translateAll(['a', 'b'], async t => { calls++; return t.includes('\n') ? 'AB' : t.toUpperCase(); }, async (idx, fn) => { for (const i of idx) await fn(i); });
  eq('lines merged by the translator: one by one instead', [merged, calls], [['A', 'B'], 3]);
  if (fails) { console.log(fails + ' failed'); process.exit(1); }
  console.log('all passed');
})();
