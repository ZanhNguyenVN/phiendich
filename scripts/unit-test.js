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

// Vạn Tượng Kỳ card encyclopedia: translations keyed by hash, S2 changes point at real translations, data slimming
{
  if (typeof global.window === 'undefined') global.window = global;
  global.document = global.document || {getElementById: () => null, addEventListener() {}, querySelectorAll: () => []};
  global.localStorage = global.localStorage || {getItem: () => null, setItem() {}};
  require('../www/wxq/vi.js'); require('../www/wxq/s2changes.js'); require('../www/wxq/lineups.js'); require('../www/wxq/cards.js');
  const VI = window.WXQ_VI, S2 = window.WXQ_S2, X = window.WXQ;
  eq('vi.js has the full list', Object.keys(VI).length >= 2437, true);
  eq('hash of a cleaned hero name', X.hash(X.clean('上官婉儿')), 'mq7wfb');
  eq('tags are cleaned before hashing', X.hash(X.clean('<a href=4><b>整备</b></a>：随机对3名不同【河洛】英雄使用1张古币。')), '1izq4g8');
  eq('Vietnamese of a hero name', VI[X.hash('盘古')], 'Bàn Cổ');
  const missing = [];
  for (const [id, v] of Object.entries(S2.chg)) {
    for (const [k, f] of Object.entries(v.f || {})) if (f.old && !VI[f.old]) missing.push(id + '.' + k);
    if (v.k === 'form' && !VI[X.hash(v.from)]) missing.push(id + ' from ' + v.from);
  }
  for (const [k, arr] of Object.entries(S2.gone)) for (const g of arr) { if (!VI[g.n]) missing.push('gone ' + k + ' ' + g.n); if (g.d && !VI[g.d]) missing.push('gone ' + k + ' text ' + g.d); }
  eq('every S1 text and removed card has Vietnamese', missing, []);
  eq('no empty translations', Object.entries(VI).filter(([k, v]) => !v || /[一-鿿]{2,}/.test(v.replace(/\{[^}]*\}/g, ''))).map(([k]) => k), []);
  const D = X.slim({heroCards: [{id: 1, name: '测试', quality: 3, relationName: '河洛', desc: 'A', cardImage: 'img.png', previewCardIDs: [2], shopBuyCost: {Count: 3},
    heroCard: {awakeingCard: {desc: 'B', cardImage: 'aw.png'}, skillList: [{name: 'S', desc: 'C', enhanceSkill: {params: [{level: 10, desc: 'x'}, {level: 40, desc: 'y'}, {level: 100, desc: 'z'}]}}], properties: {HP: 300}, keywordDescription: [{name: 'K', desc: 'D'}]}}],
    lords: [{lordId: 8, name: 'L', avatar: 'head.png', icon: 'poster.png', talent: [{name: 'T', cards: [{id: 9, name: 'c', desc: 'd', previewCards: [{id: 10, name: 'p', desc: 'q'}]}]}]}]});
  const h = D.H[0];
  // talents: class from the official class name, faction from what the talent names
  const HF = {'铠': '河洛', '露娜': '日落海', '孙尚香': '三分之地'}, names = Object.keys(HF).sort((a, b) => b.length - a.length);
  eq('talent class', ['1阶', '2阶', '3阶', '特邀天赋', '扭蛋天赋'].map(op => X.tcls({op, q: 1})), ['1', '2', '3', 'g', 'x']);
  eq('talent faction from a faction name', X.talentFac({n: 'A', d: '获得2能量，以及随机1张2-3阶【河洛】英雄牌。'}, HF, names), {fx: ['河洛'], cp: false});
  eq('talent faction from a mechanic', X.talentFac({n: 'B', d: '阿科米亚核心等级+10。'}, HF, names).fx, ['日落海']);
  eq('talent faction from a hero name', X.talentFac({n: '孙尚香·强化', d: '每回合开始时，触发1次孙尚香卡牌效果。'}, HF, names).fx, ['三分之地']);
  eq('two heroes fighting together', X.talentFac({n: 'C', d: '获得1张铠和1张露娜。共战时，铠普攻会为露娜回复法力值'}, HF, names), {fx: ['河洛', '日落海'], cp: true});
  eq('general talent', X.talentFac({n: 'D', d: '获得10能量。'}, HF, names), {fx: [], cp: false});
  eq('slim hero keeps passive, awakened passive, skill levels', [!!h.d, !!h.aw.d, h.sk.lv.map(l => l[0])], [true, true, [10, 40, 100]]);
  eq('slim lord keeps the head portrait and the poster', [D.L[0].av, D.L[0].ic], ['head.png', 'poster.png']);
  // Đội hình: the DataWXQ snapshot is complete, every name has Vietnamese, rankings sort the right way
  const LU = X.lu, vi = n => !!(VI[X.hash(X.clean(n))] || LU.VN[n] || (/^(.+)同名卡$/.test(n) && VI[X.hash(n.replace(/同名卡$/, ''))]));
  const nL = LU.L.length;
  eq('25+ popular lineups, 22 lords with three DataWXQ tiers and a note', [nL >= 25, Object.keys(LU.K).length, Object.values(LU.K).every(k => [4, 5, 6].every(i => /^[SABCD]$/.test(k[i]))), Object.keys(LU.K).every(n => LU.KN[n] && LU.KN[n][1].length > 80)], [true, 22, true, true]);
  const bad = LU.L.filter(o => !o.h.length || !o.k.length || !o.ks.length || o.avg < 1 || o.avg > 8 || o.pick <= 0 || o.top3 < o.top1 || !o.form || !o.form.h.every(r => r[1].length === o.form.r.length) || o.form.l.length !== o.form.r.length || !o.h.some(h => h[0] === o.carry) || !o.vr.length || !o.hs.length || !o.bd.length || !o.se.length || !o.ic.length || o.au.length !== 3);
  eq('every popular lineup has heroes, lords, sane numbers, a round table, a carry, variants, heroes, items, boards and three auctions', bad.map(o => o.t), []);
  const luNames = new Set(), add = n => { if (n) luNames.add(n); };
  const addRec = o => { o.t.split(' · ').forEach(add); o.h.forEach(x => add(x[0])); o.k.forEach(x => add(x[0])); (o.ks || []).forEach(x => add(x[0])); o.u.forEach(u => { add(u[0]); u[2].forEach(add); }); o.vr.forEach(v => v[0].concat(v[1]).forEach(add)); o.hs.forEach(x => add(x[0])); o.se.concat(o.tal, o.eff).forEach(x => add(x[0])); o.eq.forEach(x => x[0].forEach(add)); o.lv.forEach(x => { add(x[0]); x[3].forEach(y => add(y[0])); }); o.au.forEach(a => a[3].forEach(x => add(x[0]))); o.sk.forEach(x => { add(x[0]); add(x[1]); }); o.ic.forEach(x => add(x[0])); o.bd.forEach(b => b.forEach(c => { add(c[2]); c[4].forEach(add); })); if (o.form) o.form.h.forEach(x => add(x[0])); add(o.carry); };
  LU.L.forEach(addRec);
  Object.keys(LU.HS).forEach(add);
  LU.E.forEach(o => { o.t.split(' · ').forEach(add); o.h.forEach(x => add(x[0])); add(o.by); });
  Object.values(LU.DT).forEach(d => addRec(Object.assign({t: '', h: []}, d)));
  Object.values(LU.KN).forEach(k => (k[1].match(/\[\[([^\]]+)\]\]|\{\{([^}]+)\}\}/g) || []).forEach(m => add(m.slice(2, -2))));
  eq('every name in lineups, their tabs, notes and hero numbers has Vietnamese', [...luNames].filter(n => !vi(n)), []);
  // data/guides.json: every hero and lord is in the official card data (so its picture shows) and has Vietnamese
  const GD = require('../data/guides.json'), off = new Set(Object.values(require('../data/official/last.json')).map(c => c.n));
  eq('guide names are official and have Vietnamese', GD.lineups.flatMap(g => [...g.lord, ...g.heroes, ...(g.flex || [])].filter(n => !off.has(n) || !vi(n)).map(n => g.id + ':' + n)).concat(GD.also.items.filter(i => i[0] && !off.has(i[0])).map(i => i[0])), []);
  eq('guides have steps, a source and a clean code', GD.lineups.filter(g => !g.how.length || !g.src.length || (g.code && !/^\d{5,}$/.test(g.code))).map(g => g.id).concat(GD.also.items.filter(i => i[3] && !/^\d{5,}$/.test(i[3])).map(i => i[1])), []);
  eq('guide texts have no Chinese left', GD.lineups.flatMap(g => [...g.how, ...(g.gear || []), ...(g.warn || [])]).filter(t => /[一-鿿]/.test(t)), []);
  eq('saved numbers older than a game update are flagged', [X.luNewer() && X.luNewer().at > LU.at], [true]);
  const allRec = LU.L.concat(Object.values(LU.DT));
  eq('reference boards sit on the 7 x 4 grid, one hero per cell', allRec.every(o => o.bd.every(b => b.length && b.every(c => c[0] >= 0 && c[0] < 7 && c[1] >= 0 && c[1] < 4) && new Set(b.map(c => c[0] + ':' + c[1])).size === b.length)), true);
  eq('auctions are numbered from 1 at later and later rounds', allRec.every(o => o.au.every((a, i) => a[0] === i + 1 && (!i || o.au[i - 1][1] < a[1]))), true);
  eq('items-per-hero shares of 0 to 3 items add up to at most 100% (some heroes wear a 4th)', allRec.every(o => o.ic.every(r => r[3] + r[5] + r[7] + r[9] <= 100.6 && r[3] + r[5] + r[7] + r[9] > 50)), true);
  eq('variant rows say what changes and have sane numbers', allRec.every(o => o.vr.every(v => (v[0].length || v[1].length) && v[2] > 0 && v[2] <= 100 && v[5] >= 1 && v[5] <= 8)), true);
  X.state.f.D = {m: 'avg'}; const byAvg = X.luList(), lo = Math.min(...LU.L.map(o => o.avg));
  eq('ranking by average placement puts the best first', [byAvg.length, byAvg[0].avg, byAvg.every((o, i) => !i || byAvg[i - 1].avg <= o.avg)], [nL, lo, true]);
  X.state.f.D = {}; const byPick = X.luList();
  eq('the default order is by pick rate, as on DataWXQ', byPick.every((o, i) => !i || byPick[i - 1].pick >= o.pick), true);
  const E = LU.E, withDet = E.filter(o => LU.DT[o.key]);
  eq('per-lord lineups: 250+ entries from 22 lords, 4+ heroes each, 60+ with their own tabs and a 14-round table', [E.length >= 250, new Set(E.map(o => o.by)).size, E.every(o => o.h.length >= 4 && o.g >= 50), withDet.length >= 60, withDet.every(o => o.form && o.form.r.length === 14 && o.form.h.every(r => r[1].length === 14 && r[1].every(v => v >= 0 && v <= 100)))], [true, 22, true, true, true]);
  eq('per-lord lineups that match a popular one point to it and borrow its tabs', E.filter(o => o.base != null).every(o => LU.L[o.base].key === o.key && (o.form === LU.L[o.base].form || LU.DT[o.key])), true);
  eq('every per-lord lineup lists the lords who play the same heroes, itself included', E.every(o => o.k.some(k => k[7] === o.id)), true);
  X.state.f.D = {k: '香香'}; const kl = X.luList();
  eq('filtering by a lord lists only that lord', [kl.length, kl.every(o => o.by === '香香')], [LU.KL['香香'].length, true]);
  X.state.f.D = {s: 'all', n: '300'}; const al = X.luList();
  eq('all lineups: the popular ones plus per-lord ones from 300 games, no duplicate of a popular one', [al.length > nL, al.filter(o => o.by).every(o => o.g >= 300 && o.base == null)], [true, true]);
  X.state.f.D = {s: 'all', n: '50', hs: ['周瑜', '瑶']}; const hf = X.luList();
  eq('hero filter keeps only lineups with every chosen hero', [hf.length > 0, hf.every(o => ['周瑜', '瑶'].every(n => o.h.some(h => h[0] === n)))], [true, true]);
  X.state.f.D = {};
  eq('lineup search finds a hero by its Vietnamese name', X.luList('cong ton ly').every(o => o.h.some(h => h[0] === '公孙离')) && X.luList('cong ton ly').length >= 2, true);
}
// video translation helpers (www/vsub.js): load in a stand-in window with no screen
global.window = global.window || {}; global.document = global.document || {getElementById: () => null};
require('../www/vsub-names.js'); require('../www/vsub-vocab.js'); require('../www/vsub-pinyin.js'); require('../www/vsub.js');
const VSUB = window.VSUB;
{
  const fr = [0, 1, 2, 3].map(i => ({t: i * 1000 + 500, l: [[0.1, 0.1 + i * 0.002, 0.5, 0.05, '王者万象棋新赛季'], [0.1, 0.9, 0.2, 0.012, '小字说明文字'], [0.7, 0.05, 0.1, 0.04, '123']]}));
  fr.push({t: 4500, l: [[0.2, 0.5, 0.4, 0.04, '只出现一次的字']]});
  const tr = VSUB.tracks(fr, 1000, {lang: 'zh'});
  eq('text seen in 4 frames is one item from 0 s to 4 s', tr.map(x => [x.src, x.s, x.e]), [['王者万象棋新赛季', 0, 4000]]);
  eq('small text, numbers and one-frame flashes are left out', tr.length, 1);
  const mis = VSUB.tracks([0, 1, 2, 3, 4].map(i => ({t: i * 1000 + 500, l: [[0.3, 0.46, 0.4, 0.045, i === 3 ? '周喻阵客推荐' : i === 1 ? '周瑜陈客推荐' : '周瑜阵容推荐']]})), 1000, {lang: 'zh'});
  eq('a line misread in some frames stays one item, with the reading seen most often', mis.map(x => [x.src, x.s, x.e]), [['周瑜阵容推荐', 0, 5000]]);
  const en = VSUB.tracks([{t: 500, l: [[0.1, 0.4, 0.6, 0.06, 'NEW SEASON']]}, {t: 1500, l: [[0.1, 0.4, 0.6, 0.06, 'NEW SEASON']]}], 1000, {lang: 'en'});
  eq('English text kept', en.map(x => x.src), ['NEW SEASON']);
  const sp = VSUB.splitSegs([{s: 0, e: 6000, text: '大家好，今天我们来看一下新赛季的阵容，周瑜这套阵容非常强势，大家一定要试一试。'}, {s: 7000, e: 7300, text: '好'}, {s: 8000, e: 9000, text: ''}], 'zh-CN');
  eq('a long spoken part is split at commas into readable lines', [sp.length > 1, sp.every(x => x.src.length <= 36), sp[0].s, sp[sp.length - 2].e], [true, true, 0, 6000]);
  eq('a very short line stays 1.2 s on screen', [sp[sp.length - 1].s, sp[sp.length - 1].e], [7000, 8200]);
  const R = VSUB.parseRules(VSUB.DEFAULT_RULES);
  eq('TikTok words swapped, whole words only, capital kept', VSUB.safeText('Giết hắn đi, máu còn ít. Chết rồi! Giết chết boss. Cái máuu', R), 'Hạ hắn đi, HP còn ít. Gục rồi! Hạ gục boss. Cái máuu');
  eq('rules read from "a = b" and "a -> b" lines', VSUB.parseRules('a = b\nc -> d\n\nbad'), [['a', 'b'], ['c', 'd']]);
  eq('time shown as m:ss.s', [VSUB.fmtT(0), VSUB.fmtT(65400)], ['0:00.0', '1:05.4']);
  const est = VSUB.estimate({duration: 3600000, audio: true, bytes: 2e9}, true, true);
  eq('a 1-hour video: listening under an hour, a frame every 3 s, room for a file as big as the original', [est.listen < 3600, VSUB.everyFor(3600000), est.need > 2e9, VSUB.fmtB(2.1e9), VSUB.fmtMin(2880)], [true, 3000, true, '2,0 GB', 'khoảng 48 phút']);
  {
    const V = VSUB.makeVocab(Object.assign({}, window.VSUB_NAMES, window.VSUB_ALIASES), window.VSUB_TERMS, '暗藏玄G = -\n周瑜 = Chu Du (C)\nYunzhongjun = Vân Trung Quân');
    const P = t => VSUB.prep(t, V);
    eq('names from the official card data are in the vocabulary', [V.size > 900, V.map.get('王昭君'), V.map.get('刘禅'), V.map.get('瑶')], [true, 'Vương Chiêu Quân', 'Lưu Thiện', 'Dao']);
    eq('a card label that is a name is written straight from the vocabulary', [P('王昭君'), P('神巫·云中神君'), P('阵容')], [{vi: 'Vương Chiêu Quân'}, {vi: 'Thần Vu - Vân Trung Thần Quân'}, {vi: 'Đội hình'}]);
    eq('labels read as one line become the names side by side, a stray badge letter dropped', [P('云中君 瑶'), P('R 刘禅')], [{vi: 'Vân Trung Quân Dao'}, {vi: 'Lưu Thiện'}]);
    eq('the user\'s own words come first; "-" keeps a logo as it is', [P('周瑜'), P('暗藏玄G')], [{vi: 'Chu Du (C)'}, {skip: true}]);
    eq('rounds, levels and auctions with their numbers', [P('8-11回合'), P('12回合及以后'), P('棋手升至4级'), P('第1次拍卖')], [{vi: 'Vòng 8-11'}, {vi: 'Vòng 12 trở đi'}, {vi: 'Kỳ thủ lên cấp 4'}, {vi: 'Đấu giá lần 1'}]);
    eq('in a sentence the names and the words the translator gets wrong go in, the rest is left to it', [P('只要一张刘禅就能吃鸡'), P('今天我们来看新赛季的阵容'), P('棋手升到5级以后')], [{zh: '只要一张 Lưu Thiện 就能 ăn top 1'}, {zh: '今天我们来看新赛季的阵容'}, {zh: 'kỳ thủ 升到 cấp 5 以后'}]);
    eq('several words that would keep the Chinese order: only the names go in', [P('刘禅阵容推荐'), P('王者万象棋新赛季')], [{zh: 'Lưu Thiện 阵容推荐'}, {zh: 'Vương Giả Vạn Tượng Kỳ 新赛季'}]);
    eq('one-letter names: 瑶 always, 镜 only standing alone', [P('刘禅和瑶的配合'), P('这个镜子'), P('镜和瑶')], [{zh: 'Lưu Thiện 和 Dao 的配合'}, {zh: '这个镜子'}, {zh: 'Kính 和 Dao'}]);
    eq('the user\'s Vietnamese fixes applied after translating', VSUB.fixVi('Yunzhongjun rất mạnh , đúng không ?', V), 'Vân Trung Quân rất mạnh, đúng không?');
    const F = t => VSUB.fixHeard(t, V, window.VSUB_PY, window.VSUB_NPY);
    eq('names the recognizer heard as sound-alikes are put back', [F('两分钟带你上手江岛火烧赤壁'), F('加上刘善和明世影将周瑜获得的临时等级'), F('灼烧能触发云中军的磁条'), F('只需一张周鱼就能吃鸡'), F('拳打海越脚踢东煌'), F('周瑜的技能和红莲眼甲')],
      ['两分钟带你上手姜导火烧赤壁', '加上刘禅和明世隐将周瑜获得的临时等级', '灼烧能触发云中君的词条', '只需一张周瑜就能吃鸡', '拳打海月脚踢东皇', '周瑜的技能和红莲炎甲']);
    eq('ordinary words that only sound like a name are left alone', [F('打击感很强'), F('上阵一星经济足够'), F('一至三回合'), F('等级的方式')], ['打击感很强', '上阵一星经济足够', '一至三回合', '等级的方式']);
    const prot = p => [...p.matchAll(V.re)].map(m => [m.index, m.index + m[0].length]);
    const cut = VSUB.splitSegs([{s: 0, e: 8000, text: '最后上阵吕布提供吸血叠加姜导的吸血再加上明世隐和周瑜的百分比回血直接让周瑜化身传奇耐活王'}], 'zh-CN', prot);
    eq('a long line with no punctuation is cut between words, not inside a name', [cut.length, cut.every(x => x.src.length <= 30), cut.map(x => x.src).join('|').includes('明世隐|') || cut.map(x => x.src).join('|').includes('|再加上') || cut.every(x => !/明世$|^隐/.test(x.src))], [2, true, true]);
    eq('vocabulary lines: comments skipped, "-" keeps the text', VSUB.parseVocab('# ghi chú\n周瑜 = Chu Du\n暗藏玄G = -\nYao = Dao\nhỏng'), {pre: [['周瑜', 'Chu Du']], skip: ['暗藏玄G'], post: [['Yao', 'Dao']]});
  }
  {
    const fr = [{t: 500, l: [[0.3, 0.46, 0.4, 0.045, '周瑜阵容推荐', 0xf0e2c8, 0x302020, 1, 0.9], [0.0, 0.2, 0.1, 0.04, '边上被切掉', 0, 0xffffff, 1, 0.9], [0.4, 0.7, 0.2, 0.04, '看不清的字', 0, 0xffffff, 1, 0.1]]}, {t: 1500, same: 1}, {t: 2500, same: 1}, {t: 3500, l: []}];
    const tr = VSUB.tracks(fr, 1000, {lang: 'zh'});
    eq('frames that did not change keep the lines of the frame before; the colours of the card come along', tr.map(x => [x.src, x.s, x.e, x.bg, x.fg, x.cover]), [['周瑜阵容推荐', 0, 3000, '#f0e2c8', '#302020', true]]);
    const one = VSUB.tracks([{t: 500, l: [[0.4, 0.4, 0.05, 0.04, '瑶']]}, {t: 1500, l: [[0.4, 0.4, 0.05, 0.04, '瑶']]}], 1000, {lang: 'zh', known: n => n === '瑶'});
    eq('a one-letter name on a card is kept when the vocabulary knows it', one.map(x => x.src), ['瑶']);
  }
  {
    // a video with Chinese subtitles burned in at the bottom: short lines one after another at the same height
    const lines = ['只需一张周瑜就能吃鸡', '拳打海月脚踢东皇', '被七个人围殴还能满血获胜', '提前掌握信息', '新赛季上分快人一步'];
    const fr = [];
    for (let t = 0; t < 10; t++) fr.push({t: t * 1000 + 500, l: [[0.3, 0.88, 0.4, 0.05, lines[Math.floor(t / 2)]], [0.1, 0.05, 0.3, 0.06, '阵容组成']]});
    const bx = VSUB.tracks(fr, 1000, {lang: 'zh'}), band = VSUB.subBand(bx);
    eq('burned-in subtitles found: the 5 changing lines at the bottom, not the title', [!!band, band && [...band.idx].map(i => bx[i].src)], [true, lines]);
    bx.forEach((b, i) => { if (band.idx.has(i)) b.sub = true; });
    const spoken = [{s: 0, e: 2000, src: 'a'}, {s: 4000, e: 6000, src: 'b'}, {s: 11000, e: 13000, src: 'c'}];
    eq('heard lines saying the same as a burned-in subtitle are dropped, the others stay', VSUB.dropSpoken(spoken, bx).map(x => x.src), ['c']);
    const part = VSUB.dropSpoken([{s: 9000, e: 12000, src: 'd'}, {s: 9500, e: 10600, src: 'e'}], bx);
    eq('a heard line shown only after the burned-in subtitles end, so the two never sit on top of each other', part.map(x => [x.src, x.s]), [['d', 10000]]);
    eq('no band when only a title and one line at the bottom', VSUB.subBand(VSUB.tracks(fr.slice(0, 2), 1000, {lang: 'zh'})), null);
    const m = (t, px) => t.length * px * 0.55;
    const fs = VSUB.fitBox({x: 0.3, y: 0.88, w: 0.4, h: 0.05, sub: true}, 'Chỉ cần một lá Chu Du là ăn top 1 rồi anh em ơi', 960, 720, m);
    eq('a burned-in subtitle is covered: as wide as the text needs, at most 2 lines, over the Chinese', [fs.lines <= 2, fs.x <= 0.3, fs.x + fs.w >= 0.7, fs.y <= 0.88, fs.y + fs.h >= 0.93, fs.cover], [true, true, true, true, true, true]);
    const V2 = VSUB.makeVocab(window.VSUB_NAMES, window.VSUB_TERMS, '');
    eq('a badge letter stuck to a name is dropped, C位 is kept', [VSUB.prep('R周瑜', V2), VSUB.prep('周瑜R', V2), VSUB.prep('C位', V2)], [{vi: 'Chu Du'}, {vi: 'Chu Du'}, {vi: 'Chủ lực'}]);
  }
  {
    const items = VSUB.aiItems([{s: 3000, src: '一回合团战升200级'}, {s: 6000, src: '只要一张周瑜就能吃鸡'}], [{s: 0, src: '阵容', h: 0.06}, {s: 0, src: '周瑜', h: 0.03}, {s: 5000, src: '阵容', h: 0.06}]);
    eq('for Claude: spoken lines in order, then each text on screen once', items.map(x => [x.k, x.src, x.ref]), [['L', '一回合团战升200级', [0]], ['L', '只要一张周瑜就能吃鸡', [1]], ['C', '阵容', [0, 2]], ['C', '周瑜', [1]]]);
    const V = VSUB.makeVocab(window.VSUB_NAMES, window.VSUB_TERMS, '');
    const pr = VSUB.aiPrompt(items, [0, 1, 2, 3], 0, 1, V, VSUB.parseRules(VSUB.DEFAULT_RULES));
    eq('the request has the style, the words it needs and numbered lines', [pr.includes('周瑜 = Chu Du'), pr.includes('吃鸡 = ăn top 1'), pr.includes('1. [Lời 0:03] 一回合团战升200级'), pr.includes('3. [Chữ lớn] 阵容'), pr.includes('giết → hạ'), pr.includes('đủ 4 dòng từ 1 đến 4')], [true, true, true, true, true, true]);
    eq('a long video goes to Claude in parts', VSUB.aiParts(Array.from({length: 320}, (_, i) => ({src: '这是第' + i + '句'}))).map(p => p.length), [150, 150, 20]);
    eq('Claude\'s answer read back, tags, bold numbers and quotes taken off', [...VSUB.parseReply('Đây là bản dịch:\n1. Một vòng giao tranh tăng 200 cấp\n2. [Lời 0:06] Chỉ cần 1 lá Chu Du là ăn top 1\n\n**3.** ĐỘI HÌNH\n4) "Chu Du"')], [[1, 'Một vòng giao tranh tăng 200 cấp'], [2, 'Chỉ cần 1 lá Chu Du là ăn top 1'], [3, 'ĐỘI HÌNH'], [4, 'Chu Du']]);
  }
  const m = (t, px) => t.length * px * 0.55;
  const fb = VSUB.fitBox({x: 0.4, y: 0.5, w: 0.2, h: 0.04}, 'Đề xuất đội hình Chu Du', 720, 1280, m);
  eq('a box stays compact: about the size of the Chinese, at most 1.3 times wider, centred on it', [fb.w > 0.2, fb.w <= 0.2 * 1.3 + 0.01, Math.abs(fb.x + fb.w / 2 - 0.5) < 0.001, fb.lines <= 2, fb.h < 0.04 * 2.2], [true, true, true, true, true]);
  const fsh = VSUB.fitBox({x: 0.4, y: 0.5, w: 0.2, h: 0.04}, 'Chu Du', 720, 1280, m);
  eq('a short translation keeps letters as tall as the Chinese, one line, no big box', [fsh.lines, Math.abs(fsh.fs - 0.032) < 0.001, fsh.w <= 0.22, fsh.h <= 0.04 * 1.2], [1, true, true, true]);
  const fl = VSUB.fitBox({x: 0.05, y: 0.1, w: 0.9, h: 0.05}, 'Đây là một câu rất dài cần phải xuống dòng vì không thể nằm trên một dòng duy nhất được nữa đâu', 720, 1280, m);
  eq('a long text wraps to at most 2 lines and stays inside the frame', [fl.lines <= 2, fl.x >= 0.019, fl.x + fl.w <= 0.981, fl.y + fl.h <= 0.991], [true, true, true, true]);
  const fc = VSUB.fitBox({x: 0.4, y: 0.5, w: 0.08, h: 0.02, cover: true}, 'Vương Chiêu Quân', 960, 720, m);
  eq('a card label keeps its place: one line, the box covers the Chinese and is hardly wider', [fc.lines, fc.ls, fc.cover, fc.x <= 0.4, fc.x + fc.w >= 0.48, fc.y <= 0.5, fc.y + fc.h >= 0.52, fc.w <= 0.08 * 1.25], [1, ['Vương Chiêu Quân'], true, true, true, true, true, true]);
}
{
  // what the reader gives, made ready: a logo cut off a title, a card's 2-line description as one piece, a column of Chinese
  const cut = VSUB.cutKept({x: 0.04, y: 0.03, w: 0.9, h: 0.07, text: '12回合及以后 暗藏玄G'}, ['暗藏玄g']);
  eq('a kept word (the channel logo) is cut off the title read on the same line', [cut.length, cut[0].text, cut[0].x, cut[0].w < 0.9 * 0.75], [1, '12回合及以后', 0.04, true]);
  const fp = VSUB.framePieces([[0.13, 0.70, 0.2, 0.022, '指定1名英雄，与其他英雄每人10'], [0.15, 0.725, 0.04, 0.022, '级。'], [0.1, 0.55, 0.16, 0.035, '众星拱月'], [0.9, 0.3, 0.03, 0.12, '供给吸血'], [0.3, 0.9, 0.4, 0.05, '第一句字幕'], [0.35, 0.95, 0.3, 0.05, '第二句']], {lang: 'zh'});
  const para = fp.find(p => p.rows === 2), col = fp.find(p => p.vert);
  eq('a 2-line description is one piece; the card name above it, a vertical label and subtitles are not joined', [para && para.text, para && para.h > 0.04, !!col && col.text, fp.length], ['指定1名英雄，与其他英雄每人10级。', true, '供给吸血', 5]);
  const dd = VSUB.dedupe([{s: 0, e: 4000, x: 0.1, y: 0.2, w: 0.1, h: 0.03, n: 4, src: '周瑜'}, {s: 500, e: 3500, x: 0.11, y: 0.2, w: 0.3, h: 0.03, n: 2, src: '周瑜吕布'}, {s: 0, e: 4000, x: 0.6, y: 0.2, w: 0.1, h: 0.03, n: 3, src: '瑶'}]);
  eq('two readings over the same place at the same time: the one seen more stays', dd.map(b => b.src), ['周瑜', '瑶']);
  eq('a subtitle over a label that stays all along is kept: different words', VSUB.dedupe([{s: 0, e: 20000, x: 0.3, y: 0.88, w: 0.4, h: 0.04, n: 20, src: '本视频仅供参考'}, {s: 2000, e: 4000, x: 0.32, y: 0.88, w: 0.36, h: 0.04, n: 2, src: '只需一张周瑜就能吃鸡'}]).length, 2);
  // a card that flies in: its name is not followed while it moves, the box stays where the card stops
  const fly = [];
  for (let t = 0; t < 6; t++) fly.push({t: t * 1000 + 500, l: [[t < 2 ? 0.1 + t * 0.2 : 0.5, 0.5, 0.1, 0.035, '吕布']]});
  const fb = VSUB.tracks(fly, 1000, {lang: 'zh'});
  eq('text that moves is not followed; the item sits where the text stays', [fb.length, fb[0] && fb[0].x, fb[0] && fb[0].s], [1, 0.5, 2000]);
  const m = (t, px) => t.length * px * 0.55;
  const fpar = VSUB.fitBox({x: 0.13, y: 0.7, w: 0.2, h: 0.047, rows: 2, lh: 0.022}, 'Chỉ định 1 tướng, cùng các tướng khác mỗi tướng +10 cấp.', 960, 720, m);
  eq('a paragraph is redone in its own place, wrapped, the box hardly bigger', [fpar.lines >= 2, fpar.w <= 0.2 * 1.06 + 0.01, fpar.h <= 0.047 * 1.15, fpar.cover], [true, true, true, true]);
  const fv = VSUB.fitBox({x: 0.9, y: 0.3, w: 0.03, h: 0.12, vert: true}, 'Cung cấp hút máu', 960, 720, m);
  eq('a column of Chinese gets its words stacked in the column, no big box', [fv.ls, fv.w <= 0.035, fv.h <= 0.125], [['Cung', 'cấp', 'hút', 'máu'], true, true]);
  const ft = VSUB.fitBox({x: 0.04, y: 0.04, w: 0.2, h: 0.07}, 'Đội hình', 960, 720, m);
  eq('a title at the left edge starts where the Chinese starts, one line, as tall', [ft.lines, Math.abs(ft.x - (0.04 - 0.1 * 0.07 * 720 / 960)) < 0.002, Math.abs(ft.fs - 0.056) < 0.001], [1, true, true]);
  const fn = VSUB.fitBox({x: 0.15, y: 0.96, w: 0.1, h: 0.025}, 'Đội hình', 960, 720, m);
  eq('small text (a menu at the bottom) is redone in its own colours, one line', [fn.cover, fn.lines], [true, 1]);
  const fsub = VSUB.fitBox({x: 0.25, y: 0.88, w: 0.5, h: 0.05, sub: true}, 'Đội hình xoay quanh chủ C Chu Du, cực mạnh đầu game', 960, 720, m);
  eq('a burned-in subtitle stays on one line when it can, letters as tall as the Chinese', [fsub.lines, Math.abs(fsub.fs - 0.039) < 0.001], [1, true]);
}
(async () => {
  let calls = 0;
  const vt = await VSUB.trAll(['一', '', '二', '三'], async t => { calls++; return t.split('\n').map(x => 'vi-' + x).join('\n'); });
  eq('video lines translated in one request, empty kept empty', [vt, calls], [['vi-一', '', 'vi-二', 'vi-三'], 1]);
  calls = 0;
  const vt2 = await VSUB.trAll(['一', '二'], async t => { calls++; return t.includes('\n') ? 'gộp' : 'vi-' + t; });
  eq('video lines merged by the translator: one by one instead', [vt2, calls], [['vi-一', 'vi-二'], 3]);
  calls = 0;
  const cache = new Map([['三', 'vi-三 (đã có)']]);
  const vt3 = await VSUB.trAll(['一', '二', '一', '三', ''], async t => { calls++; return t.split('\n').map(x => 'vi-' + x).join('\n'); }, null, {conc: 3, cache});
  eq('the same line translated once, a line translated before taken from the phone', [vt3, calls, cache.get('一')], [['vi-一', 'vi-二', 'vi-一', 'vi-三 (đã có)', ''], 1, 'vi-一']);
  calls = 0; let busy = 0, most = 0;
  const many = Array.from({length: 100}, (_, i) => 'câu ' + i);
  const vt4 = await VSUB.trAll(many, async t => { calls++; busy++; most = Math.max(most, busy); await new Promise(r => setTimeout(r, 5)); busy--; return t.split('\n').map(x => 'vi ' + x).join('\n'); }, null, {conc: 3});
  eq('a hundred lines go out in 4 requests, 3 at a time', [vt4[99], calls, most], ['vi câu 99', 4, 3]);
  calls = 0;
  const ok = await PIC.translateAll(['a', 'b', 'c'], async t => { calls++; return t.toUpperCase(); }, async (idx, fn) => { for (const i of idx) await fn(i); });
  eq('pieces translated in one request', [ok, calls], [['A', 'B', 'C'], 1]);
  calls = 0;
  const merged = await PIC.translateAll(['a', 'b'], async t => { calls++; return t.includes('\n') ? 'AB' : t.toUpperCase(); }, async (idx, fn) => { for (const i of idx) await fn(i); });
  eq('lines merged by the translator: one by one instead', [merged, calls], [['A', 'B'], 3]);
  if (fails) { console.log(fails + ' failed'); process.exit(1); }
  console.log('all passed');
})();
// tips from players (tools/tips/apply.mjs): a tip from someone else waits for "duyet", "go" takes it out, the text is cleaned
{
  const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-')), tool = path.join(__dirname, '..', 'tools', 'tips', 'apply.mjs');
  fs.mkdirSync(path.join(dir, 'data'));
  fs.writeFileSync(path.join(dir, 'data', 'tips.json'), JSON.stringify({rev: 'x', tips: [{id: 's1', title: 'a', body: 'b'}]}));
  const issue = {number: 7, title: 'Mẹo: x', created_at: '2026-12-16T01:00:00Z', user: {login: 'someone'}, labels: [{name: 'meo'}],
    body: '### Tiêu đề\n\nGiữ điểm <b>trước</b> lần đấu giá\n\n### Chủ đề\n\nĐấu giá\n\n### Nội dung\n\nĐừng tiêu sạch.\n\n\n\nNhớ nha\n\n### Tên hiển thị\n\n_No response_'};
  const run = (action, labels) => {
    fs.writeFileSync(path.join(dir, 'ev.json'), JSON.stringify({action, issue: Object.assign({}, issue, {labels: labels.map(name => ({name}))})}));
    cp.execFileSync(process.execPath, [tool], {cwd: dir, env: Object.assign({}, process.env, {GITHUB_EVENT_PATH: path.join(dir, 'ev.json'), OWNER: 'ZanhNguyenVN', GITHUB_OUTPUT: ''}), stdio: 'pipe'});
    return JSON.parse(fs.readFileSync(path.join(dir, 'data', 'tips.json'), 'utf8')).tips;
  };
  eq('a tip from someone else waits until the owner approves it', run('opened', ['meo']).map(t => t.id), ['s1']);
  const ok = run('labeled', ['meo', 'duyet']);
  eq('approved: it goes first, cleaned (no tags, no long gaps), the sender\'s name shown', [ok.map(t => t.id), ok[0].title, ok[0].body, ok[0].tag, ok[0].by], [['i7', 's1'], 'Giữ điểm trước lần đấu giá', 'Đừng tiêu sạch.\n\nNhớ nha', 'Đấu giá', 'someone']);
  eq('the label "go" takes it out again', run('labeled', ['meo', 'duyet', 'go']).map(t => t.id), ['s1']);
  fs.rmSync(dir, {recursive: true, force: true});
}
