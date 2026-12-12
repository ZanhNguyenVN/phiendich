/* Vạn Tượng Kỳ, Mùa 2: card encyclopedia (tướng, thiên phú, trang bị, bài hiệu ứng, kỳ thủ, thay đổi so với Mùa 1).
   The card data and pictures come from the game's official card pages at run time (always the current season) and are
   kept on the phone; the Vietnamese comes from vi.js (keyed by a hash of the cleaned Chinese), the S1 → S2 changes
   from s2changes.js. Texts without a bundled translation are machine translated once and remembered. */
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('pd_' + k)); localStorage.setItem('pd_' + k, JSON.stringify(v)); } catch (e) { return null; } };
const VI = window.WXQ_VI || {}, S2 = window.WXQ_S2 || {chg: {}, gone: {}};
const SRC = 'https://game.gtimg.cn/images/amside/ide_timer/589094_oscard_new_';
const PARTS = {1: 'heroCards', 2: 'effectCards', 4: 'equipCards', 8: 'talentCards', 16: 'lords'};

/* same cleaning and hash as the tool that built vi.js */
const clean = s => String(s || '').replace(/<a\b[^>]*>|<\/a>|<\/?b>|<\/?i>|<color=[^>]*>|<\/color>|<size=[^>]*>|<\/size>/g, '').replace(/\r/g, '').trim();
const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
window.WXQ_clean = clean; window.WXQ_hash = hash;

/* ---------- translation lookup, machine translation for what is missing ---------- */
let MT = LS('wxqMT') || {};
const viOf = zh => { const c = clean(zh); if (!c) return ''; const h = hash(c); return VI[h] || MT[h] || ''; };
const viName = zh => viOf(zh) || clean(zh);
const fill = s => s.replace(/\{[^{}:]*:([^{}]*)\}/g, '$1');
const KW = ['Nội tại', 'Chủ động', 'Ra Sân', 'Hy Sinh', 'Khải Hoàn', 'Thoáng Qua', 'Chỉnh Bị', 'Khai Đoàn', 'Tốc Biến', 'Đoạt Lấy', 'Thần Tính', 'Rời Sân', 'Bại Trận', 'Hồi Sinh', 'Hồi Sinh Hoàn Hảo', 'Duy nhất', 'Mặc chồng được', 'Kiếm nhẹ', 'Kiếm nặng', 'Bạc Nhật Chưởng Hỏa', 'Kình Thiên Ti Vũ', 'Thanh Bình', 'Phá Trận', 'Lôi Đình Chi Vương'];
const KWRE = new RegExp('^(' + KW.sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?=[:.,]|$)', 'gm');
const NUMRE = /(\d+(?:,\d+)?(?:\s*[–-]\s*\d+(?:,\d+)?)?%?(?:\s*[+×]\s*\d+(?:,\d+)?%?)*)(\s+(?:công vật lý|công phép|máu tối đa|máu|giây|cấp tạm thời|cấp|năng lượng|mana|khiên|giáp vật lý|giáp phép|tốc đánh|xuyên giáp \S+))?/g;
const UNIT = u => !u ? '' : /vật lý/.test(u) && /công/.test(u) ? 'pa' : /công phép/.test(u) ? 'ma' : /máu/.test(u) ? 'hp' : /giây/.test(u) ? 'tm' : /cấp/.test(u) ? 'lv' : /năng lượng|mana/.test(u) ? 'en' : /khiên|giáp/.test(u) ? 'df' : /tốc/.test(u) ? 'as' : '';
function rich(raw) {
  let out = '', last = 0;
  raw.replace(NUMRE, (m, n, u, off) => { out += esc(raw.slice(last, off)) + `<b class="n ${UNIT(u)}">${esc(m)}</b>`; last = off + m.length; return m; });
  return out + esc(raw.slice(last));
}
const fmt = s => rich(fill(s)).replace(KWRE, '<b class="kwl">$1</b>').replace(/\n/g, '<br>');
let mtQ = [], mtBusy = 0;
function needMT(zh) {
  const c = clean(zh), h = hash(c);
  if (!c || VI[h] || MT[h] || mtQ.some(x => x.h === h) || !window.PDTranslate) return;
  mtQ.push({h, c}); pumpMT();
}
function pumpMT() {
  while (mtBusy < 2 && mtQ.length) {
    const {h, c} = mtQ.shift(); mtBusy++;
    window.PDTranslate(fill(c)).then(t => { if (t) { MT[h] = t; LS('wxqMT', MT); document.querySelectorAll('[data-mt="' + h + '"]').forEach(el => { el.innerHTML = fmt(t) + ' <span class="wxmtag">dịch máy</span>'; el.removeAttribute('data-mt'); }); } })
      .catch(() => {}).finally(() => { mtBusy--; pumpMT(); });
  }
}
/* a translated text block, with the Chinese original under it (shown when the reader asks for it) */
function tx(zh, cls = 'wxtx') {
  const c = clean(zh); if (!c) return '';
  const h = hash(c), v = VI[h], m = !v && MT[h];
  if (!v && !m) needMT(c);
  return `<div class="${cls}"${!v && !m ? ` data-mt="${h}"` : ''}>${v ? fmt(v) : m ? fmt(m) + ' <span class="wxmtag">dịch máy</span>' : '<span class="wxwait">Đang dịch…</span> ' + esc(fill(c))}</div><div class="wxzh" lang="zh">${esc(fill(c)).replace(/\n/g, '<br>')}</div>`;
}

/* ---------- labels ---------- */
const FCOL = {'河洛': '#d97706', '逐鹿': '#dc2626', '日落海': '#0284c7', '三分之地': '#16a34a', '大河流域': '#7c3aed', '建木': '#0d9488', '无阵营': '#64748b', '通用': '#475569', '机甲': '#475569'};
const FACS = ['建木', '河洛', '逐鹿', '日落海', '三分之地', '大河流域', '无阵营'];
const TCOL = {1: '#64748b', 2: '#16a34a', 3: '#2563eb', 4: '#9333ea', 5: '#ea580c', 6: '#e11d48'};
const fcol = f => FCOL[f] || '#64748b';
const CHG_F = {base: 'Nội tại', aw: 'Nội tại khi thức tỉnh', skill: 'Kỹ năng', lv10: 'Mốc cấp 10', lv40: 'Mốc cấp 40', lv100: 'Mốc cấp 100', desc: 'Hiệu ứng'};
const STACK = {u: 'Duy nhất (không mặc chồng)', s: 'Mặc chồng được', '': 'không ghi rõ'};
const IMG = (src, alt = '', cls = '') => src ? `<img src="${esc(src)}" alt="${esc(alt)}" class="${cls}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : '';

/* ---------- data: fetch the official card pages, keep a slim copy ---------- */
const base = c => ({i: c.id, n: c.name, q: c.quality || 0, f: c.relationName || '', th: c.thumb || c.image || '', im: c.cardImage || c.image || '', c: c.shopBuyCost ? c.shopBuyCost.Count : null, g: c.cardGetDesc || '', d: c.desc || '', pv: c.previewCardIDs || []});
const mini = c => ({i: c.id, n: c.name, th: c.thumb || c.image || '', q: c.quality || 0});
function slim(raw) {
  const D = {H: [], T: [], Q: [], E: [], L: []};
  for (const c of raw.heroCards || []) {
    const h = c.heroCard || {}, aw = h.awakeingCard || {}, sk = (h.skillList || [])[0] || {}, pr = h.properties || {};
    D.H.push(Object.assign(base(c), {
      av: c.cardAvatar || '', aw: {d: aw.desc || '', im: aw.cardImage || aw.image || '', av: c.cardAvatarEvolved || aw.cardAvatarEvolved || ''},
      sk: {n: sk.name || '', d: sk.desc || '', ic: sk.icon || '', lv: ((sk.enhanceSkill && sk.enhanceSkill.params) || []).map(p => [p.level, p.desc])},
      kw: (h.keywordDescription || []).map(k => [k.name, k.desc]),
      pr: {hp: pr.HP, pa: pr.phyAttack, ma: pr.magAttack, pd: pr.phyDefense, md: pr.magDefense, as: pr.attackSpeed, ad: pr.attackDistance, e0: pr.initEnergy, e1: pr.energy}
    }));
  }
  for (const c of raw.effectCards || []) { const e = c.effectCard || {}; D.E.push(Object.assign(base(c), {gp: e.grpName || '', gd: e.grpDesc || '', src: (c.sourceCards || []).map(mini)})); }
  for (const c of raw.equipCards || []) { const e = c.equipCard || {}; D.Q.push(Object.assign(base(c), {st: e.atlasSubTypeName || '', et: e.equipTypeName || '', src: (c.sourceCards || []).map(mini), to: (c.previewCards || []).map(mini)})); }
  for (const c of raw.talentCards || []) { const t = c.talentCard || {}; D.T.push(Object.assign(base(c), {gp: t.grpName || '', gd: t.grpDesc || '', sg: c.talentStageDesc || '', op: c.talentOptionName || '', tb: t.bg || '', src: (c.sourceCards || []).map(mini)})); }
  for (const l of raw.lords || []) D.L.push({i: l.lordId, n: l.name, ic: l.icon || l.avatar || '', av: l.avatar || '', po: l.portraitV2 || l.portrait || '', sec: (l.talent || []).map(s => ({n: s.name, ic: s.icon || '', c: (s.cards || []).map(c => Object.assign(base(c), {pvc: (c.previewCards || []).map(base)}))}))});
  return D;
}
async function fetchPart(k) {
  const r = await fetch(SRC + k + '.js', {cache: 'no-store'});
  if (!r.ok) throw new Error('HTTP ' + r.status);
  let t = await r.text(); t = t.replace(/^﻿/, '').trim();
  if (t[0] !== '{') t = t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1);
  return JSON.parse(t);
}
let D = null, stamp = 0, IDX = {}, KWD = {}, loading = false, loadErr = '';
/* Talent class as the official card page sorts them (by talentOptionName): Bậc 1 khung Đồng, Bậc 2 khung Bạc,
   Bậc 3 khung Vàng, khách mời, gacha. The data gives talents no faction, so it is read from the talent itself: a faction
   it names, a mechanic only one faction has, or a hero it names. Two heroes fighting together is its own group. */
const TCLS = {'1阶': '1', '2阶': '2', '3阶': '3', '特邀天赋': 'g', '扭蛋天赋': 'x'};
const TCLN = {'1': 'Bậc 1 · Đồng', '2': 'Bậc 2 · Bạc', '3': 'Bậc 3 · Vàng', g: 'Thiên phú khách mời', x: 'Thiên phú gacha'};
const TCLC = {'1': '#c58a5c', '2': '#b8c3d1', '3': '#e3b54b', g: '#c58a5c', x: '#5eead4'};
const TCLO = ['1', '2', '3', 'g', 'x'];
const tcls = c => TCLS[c.op] || String(c.q || 1);
const FTOK = [['河洛', ['河洛', '古币']], ['逐鹿', ['逐鹿', '战术', '玄雍']], ['日落海', ['日落海', '阿科米亚', '星源']], ['三分之地', ['三分']], ['大河流域', ['大河', '图腾', '熊灵']], ['建木', ['建木', '神性', '幻形法器']], ['无阵营', ['无阵营']]];
function talentFac(c, HF, names) {
  let t = c.n + '\n' + clean(c.d);
  const f = new Set();
  for (const n of names) { const hit = n.length === 1 ? t.includes('张' + n) : t.includes(n); if (hit) { f.add(HF[n]); t = t.split(n).join('□'); } }
  for (const [fac, toks] of FTOK) if (toks.some(k => t.includes(k))) f.add(fac);
  return {fx: FACS.filter(x => f.has(x)), cp: /共战|同时在场|二人在场/.test(clean(c.d))};
}
function index() {
  IDX = {}; KWD = {};
  const HF = {}; D.H.forEach(h => { if (!HF[h.n]) HF[h.n] = h.f; const p = h.n.split('·')[1]; if (p && !HF[p]) HF[p] = h.f; });
  const names = Object.keys(HF).sort((a, b) => b.length - a.length);
  D.T.forEach(c => Object.assign(c, {cl: tcls(c)}, talentFac(c, HF, names)));
  const put = (t, c, extra) => { if (c && c.i != null && !IDX[c.i]) IDX[c.i] = Object.assign({t, c}, extra); };
  D.H.forEach(c => { put('H', c); c.kw.forEach(([n, d]) => { if (n && d && !KWD[n]) KWD[n] = d; }); });
  D.T.forEach(c => put('T', c)); D.Q.forEach(c => put('Q', c)); D.E.forEach(c => put('E', c));
  D.L.forEach(l => l.sec.forEach(s => s.c.forEach(c => { put('LC', c, {lord: l, sec: s.n}); (c.pvc || []).forEach(p => put('LC', p, {lord: l, sec: s.n})); })));
  luIndex();
}
async function load(force) {
  if (loading) return; loading = true; loadErr = ''; drawStat();
  try {
    const parts = await Promise.all(Object.keys(PARTS).map(fetchPart));
    const raw = {}; Object.keys(PARTS).forEach((k, i) => { raw[PARTS[k]] = parts[i][PARTS[k]] || []; });
    const nd = slim(raw);
    if (!nd.H.length) throw new Error('trống');
    D = nd; stamp = Date.now(); index();
    try { localStorage.setItem('pd_wxqData2', JSON.stringify({t: stamp, d: D})); } catch (e) {}
    console.log('PD-WXQ loaded ' + [D.H.length, D.T.length, D.Q.length, D.E.length, D.L.length].join('/'));
  } catch (e) { loadErr = (e && e.message) || String(e); console.log('PD-WXQ load error ' + loadErr); }
  loading = false; draw();
}
function boot() {
  if (D) return;
  const c = LS('wxqData2');
  if (c && c.d && c.d.H) { D = c.d; stamp = c.t; index(); }
  draw();
  if (!D || Date.now() - stamp > 6 * 3600e3 || (D.L[0] && !('av' in D.L[0]))) load();
}


/* ---------- state ---------- */
const SV = 'M0 0h24v24H0z';
const ICON = {
  D: '<circle cx="12" cy="7.5" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M7 20a5 5 0 0 1 10 0M1.8 18.5a3.5 3.5 0 0 1 5.4-2.4M22.2 18.5a3.5 3.5 0 0 0-5.4-2.4"/>',
  H: '<path d="M4 20l7-7M14.5 3.5L20.5 3.5 20.5 9.5 9 21 3 15z" fill="none"/><path d="M20 4L10 14M15 19l-3-3"/>',
  Q: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/><path d="M12 7v10M8.5 11h7"/>',
  T: '<path d="M12 3l2.4 5.6L20 9.3l-4.4 3.9 1.3 5.8L12 16l-4.9 3 1.3-5.8L4 9.3l5.6-.7z"/>',
  E: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  L: '<path d="M9 21h6M8 18h8l-1-5h-6zM10 13V9a2 2 0 1 1 4 0v4M12 3v2"/>',
  S: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>'
};
const svg = (d, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const CATS = [['D', 'Đội hình', 'đội hình'], ['H', 'Tướng', 'tướng'], ['Q', 'Trang bị', 'trang bị'], ['T', 'Thiên phú', 'thiên phú'], ['E', 'Hiệu ứng', 'bài hiệu ứng'], ['L', 'Kỳ thủ', 'kỳ thủ'], ['S', 'Mùa 2 đổi gì', '']];
const CATN = Object.fromEntries(CATS.map(c => [c[0], c]));
let st = Object.assign({cat: 'D', cur: {}, f: {}}, LS('wxSt2') || {});
const save = () => LS('wxSt2', {cat: st.cat, cur: st.cur, f: st.f});
const FL = cat => st.f[cat] || (st.f[cat] = {a: '', q: '', s: ''});
const chgOf = id => S2.chg[id];
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const QORDER = ['基础装备', '普通装备', '阵营装备', '天赋装备', '英雄或棋手装备'];
const listOf = cat => !D ? [] : cat === 'D' ? luList() : cat === 'L' ? D.L : D[cat] || [];
function filtered(cat, q = '') {
  if (cat === 'D') return luList(q);
  const f = st.f[cat] || {};
  let l = listOf(cat).slice();
  if (cat !== 'L') {
    if (f.a) l = l.filter(c => (cat === 'T' ? c.gp : cat === 'Q' ? c.st : c.f) === f.a);
    if (cat === 'T') {
      if (f.p) l = l.filter(c => f.p === 'cp' ? c.cp : f.p === 'none' ? !c.fx.length && !c.cp : c.fx.includes(f.p));
      if (f.q && TCLO.includes(f.q)) l = l.filter(c => c.cl === f.q);
    } else if (f.q) l = l.filter(c => String(c.q) === f.q);
    if (f.s === 'new') l = l.filter(c => chgOf(c.i) && chgOf(c.i).k !== 'chg');
    if (f.s === 'chg') l = l.filter(c => chgOf(c.i) && chgOf(c.i).k === 'chg');
    if (cat === 'H') l.sort((a, b) => a.q - b.q || FACS.indexOf(a.f) - FACS.indexOf(b.f));
    else if (cat === 'Q') l.sort((a, b) => QORDER.indexOf(a.st) - QORDER.indexOf(b.st) || a.q - b.q);
    else if (cat === 'E') l.sort((a, b) => a.q - b.q);
    else if (cat === 'T') l.sort((a, b) => TCLO.indexOf(a.cl) - TCLO.indexOf(b.cl) || facRank(a) - facRank(b));
  }
  if (q) { const nq = norm(q); l = l.filter(c => norm(cat === 'L' ? [c.n, viName(c.n), ...c.sec.flatMap(s => s.c.map(x => x.n + ' ' + viName(x.n)))].join(' ') : [c.n, viName(c.n), clean(c.d), viOf(c.d), viOf(c.f)].join(' ')).includes(nq)); }
  return l;
}
const facRank = c => c.cp ? FACS.length + 1 : c.fx && c.fx.length ? FACS.indexOf(c.fx[0]) : FACS.length + 2;
function current(cat = st.cat) {
  if (cat === 'D') { const id = st.cur.D; return id == null || id === 'all' ? null : luById(id) || null; }
  const all = listOf(cat), id = st.cur[cat];
  return all.find(c => String(c.i) === String(id)) || filtered(cat)[0] || all[0] || null;
}
function step(d) {
  const l = filtered(st.cat), c = current(); if (!l.length) return;
  if (!c) { select(st.cat, l[d > 0 ? 0 : l.length - 1].i ?? l[d > 0 ? 0 : l.length - 1].id); return; }
  const key = x => st.cat === 'D' ? x.id : x.i;
  let i = l.findIndex(x => key(x) === key(c));
  i = i < 0 ? 0 : (i + d + l.length) % l.length;
  select(st.cat, key(l[i]));
}
function select(cat, id) { st.cat = cat; st.cur[cat] = id; awOn = false; kwOpen = ''; save(); draw(); const v = $('wxView'); if (v && v.scrollIntoView) $('gmCards').scrollIntoView({block: 'start'}); }

/* ---------- top: tabs, picker bar, status ---------- */
function drawStat() {
  const el = $('wxStat'); if (!el) return;
  const when = stamp ? new Date(stamp) : null;
  el.innerHTML = (loading ? '<span class="wxspin"></span>Đang tải dữ liệu chính thức…' : loadErr && !D ? 'Chưa tải được dữ liệu (' + esc(loadErr) + ').' : when ? `Dữ liệu chính thức · ${when.toLocaleDateString('vi-VN')} ${when.toTimeString().slice(0, 5)}${loadErr ? ' · lần tải lại vừa rồi lỗi' : ''}` : '')
    + (loading ? '' : ` <button class="wxlink" id="wxReload">${D ? 'Tải lại' : 'Thử lại'}</button>`);
}
function drawTop() {
  $('wxCats').innerHTML = CATS.map(([k, n]) => `<button class="wxtab" data-cat="${k}" aria-pressed="${k === st.cat}">${svg(ICON[k])}${n}</button>`).join('');
  const bar = $('wxBar'), show = !!D && st.cat !== 'S';
  bar.hidden = !show; if (!show) return;
  const c = current(), [, , unit] = CATN[st.cat], l = filtered(st.cat);
  const f = FL(st.cat), nfl = (st.cat === 'D' ? [f.a, f.k] : [f.a, f.q, f.s, f.p]).filter(Boolean).length;
  const pos = c ? l.findIndex(x => st.cat === 'D' ? x.id === c.id : x.i === c.i) + 1 : 0;
  const title = st.cat === 'D' ? (c ? esc(luShort(c)) : 'Bảng xếp hạng') : c ? esc(viName(c.n)) : '—';
  $('wxPickBtn').innerHTML = `${svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', 'sic')}<span class="lb"><small>Đổi ${unit} · ${pos ? pos + '/' : ''}${l.length}${nfl ? ' đang lọc' : ''}</small><b>${title}</b></span>${svg('<path d="M7 10l5 5 5-5"/>', 'dn')}`;
}
function draw() {
  if (!$('wxCats')) return;
  drawTop(); drawStat(); syncMode();
  const v = $('wxView');
  if (!D) { v.innerHTML = loading ? '<div class="wxempty"><span class="wxspin"></span> Đang tải thẻ bài…</div>' : '<div class="wxempty">Cần mạng để tải dữ liệu thẻ bài lần đầu. Sau đó app giữ lại để xem khi không có mạng.</div>'; return; }
  if (st.cat === 'S') { v.innerHTML = changesView(); return; }
  if (st.cat === 'D') { const o = current(); v.innerHTML = o ? luView(o) : luOverview(); return; }
  const c = current();
  v.innerHTML = !c ? '<div class="wxempty">Không có thẻ nào.</div>' : st.cat === 'L' ? lordView(c) : st.cat === 'H' ? heroView(c) : cardView(c, st.cat, IDX[c.i]);
  if ($('gmCards').classList.contains('zh')) v.querySelectorAll('.wxzh').forEach(e => e.style.display = 'block');
}

/* ---------- detail ---------- */
let awOn = false, kwOpen = '';
const TIERN = {1: 'Bậc 1', 2: 'Bậc 2', 3: 'Bậc 3', 4: 'Bậc 4', 5: 'Bậc 5', 6: 'Bậc 6'};
const s2tag = id => { const v = chgOf(id); return !v ? '' : v.k === 'new' ? '<span class="wxs2 new">Mới ở Mùa 2</span>' : v.k === 'form' ? `<span class="wxs2 new">Dạng mới · thay ${esc(viName(v.from))}</span>` : '<span class="wxs2 chg">Đổi ở Mùa 2</span>'; };
function headBlock(c, meta) {
  return `<div class="wxd-hd"><h2 id="wxTitle">${esc(viName(c.n))}</h2><div class="wxd-zh" lang="zh">${esc(c.n)}</div><div class="wxd-meta">${meta.filter(Boolean).join('<i>·</i>')}</div>${s2tag(c.i)}</div>`;
}
const facMeta = f => f ? `<span class="fdot" style="--pc:${fcol(f)}">${esc(viName(f))}</span>` : '';
const box = (title, body, cls = '') => body ? `<section class="wxbox ${cls}">${title ? `<h3>${title}</h3>` : ''}${body}</section>` : '';
const STAR = svg('<path d="M12 3l2.4 5.6L20 9.3l-4.4 3.9 1.3 5.8L12 16l-4.9 3 1.3-5.8L4 9.3l5.6-.7z" fill="currentColor"/>', 'wxstar');
function kwChips(texts, own = []) {
  const all = texts.filter(Boolean).map(clean).join('\n');
  const names = [...new Set([...own.map(k => k[0]), ...Object.keys(KWD).filter(k => all.includes(k))])].filter(k => KWD[k] || own.some(o => o[0] === k));
  if (!names.length) return '';
  const def = k => (own.find(o => o[0] === k) || [])[1] || KWD[k];
  return box('Cơ chế liên quan', `<div class="wxchips">${names.map(k => `<button class="wxkc" data-kw="${esc(k)}" aria-pressed="${k === kwOpen}">${esc(viName(k))}</button>`).join('')}</div>${kwOpen && names.includes(kwOpen) ? `<div class="wxkwd"><b>${esc(viName(kwOpen))}</b>${tx(def(kwOpen))}</div>` : ''}`);
}
function chgBox(c) {
  const v = chgOf(c.i); if (!v || v.k !== 'chg') return '';
  const rowsH = Object.entries(v.f || {}).map(([k, x]) => {
    let h = `<div class="wxcr"><b>${CHG_F[k] || k}</b>`;
    if (x.pairs) h += `<div class="wxpairs">${x.pairs.map(p => `<span><s>${esc(p[0])}</s> → <b>${esc(p[1])}</b></span>`).join('')}</div>`;
    if (x.stack) h += `<div>Cách mặc: ${esc(STACK[x.stack[0]] || x.stack[0])} → <b>${esc(STACK[x.stack[1]] || x.stack[1])}</b></div>`;
    if (x.old) h += `<div class="wxold"><span>Mùa 1:</span> ${VI[x.old] ? fmt(VI[x.old]) : '(không có bản dịch)'}</div>`;
    return h + '</div>';
  }).join('');
  return box('So với Mùa 1', rowsH, 'chg');
}
const ptile = (c, cat, sel) => {
  const ch = chgOf(c.i);
  const b = ch ? `<span class="wxpb ${ch.k === 'chg' ? 'chg' : ''}">${ch.k === 'chg' ? 'Đổi' : 'Mới'}</span>` : '';
  const tal = cat === 'T' && c.cl, col = tal ? TCLC[c.cl] : TCOL[c.q] || '#475569';
  const dot = tal ? (c.cp ? '<span class="wxfd cp" title="Cặp tướng"></span>' : c.fx.length ? `<span class="wxfd" style="--pc:${fcol(c.fx[0])}"></span>` : '') : '';
  return `<button class="wxpt${cat === 'H' ? ' hero' : ''}${tal ? ' tal' : ''}${sel ? ' sel' : ''}" data-pick="${cat}:${c.i}" style="--tc:${col}"><span class="im"${tal && c.tb ? ` style="background-image:url('${esc(c.tb)}')"` : ''}>${IMG(c.th || c.ic || c.po, '')}</span>${b}${dot}${sel ? '<span class="wxck">' + svg('<path d="M5 12l5 5 9-10"/>') + '</span>' : ''}<span class="nm">${esc(viName(c.n))}</span></button>`;
};
const catOfIdx = x => x ? (x.t === 'LC' ? 'L' : x.t) : '';
function minis(arr, title) {
  const xs = (arr || []).filter(Boolean).map(c => { const x = IDX[c.i]; return x ? [x.c, x] : [c, null]; });
  if (!xs.length) return '';
  return box(title, `<div class="wxminis">${xs.map(([c, x]) => {
    const target = x ? (x.t === 'LC' ? 'L:' + x.lord.i : x.t + ':' + c.i) : '';
    return `<button class="wxmini" ${target ? `data-pick="${target}"` : 'disabled'} style="--tc:${TCOL[c.q] || '#475569'}">${IMG(c.th, '')}<span>${esc(viName(c.n))}</span></button>`;
  }).join('')}</div>`);
}
const STAT = [['hp', 'Máu', '#86efac'], ['pa', 'Công vật lý', '#fdba74'], ['ma', 'Công phép', '#c4b5fd'], ['pd', 'Giáp', '#7dd3fc'], ['md', 'Kháng phép', '#f9a8d4'], ['as', 'Tốc đánh', '#fde047', v => (v / 10000).toFixed(2).replace(/\.?0+$/, '')], ['ad', 'Tầm đánh', '#5eead4', v => v + ' ô'], ['e1', 'Mana', '#67e8f9']];
function info(rows) { rows = rows.filter(r => r && r[1]); return rows.length ? box('', `<dl class="wxinfo">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`, 'flat') : ''; }
const zhLink = () => `<button class="wxlink wxzhbtn" data-zh>${$('gmCards').classList.contains('zh') ? 'Ẩn chữ Trung gốc' : 'Hiện chữ Trung gốc'}</button>`;
function heroView(c) {
  const p = c.pr || {}, hasAw = !!clean(c.aw.d);
  let h = `<div class="wxd" style="--fc:${fcol(c.f)}">` + headBlock(c, [facMeta(c.f), TIERN[c.q], p.ad ? 'Tầm đánh ' + p.ad + ' ô' : '', c.c != null ? c.c + ' năng lượng' : '']);
  h += `<div class="wxd-card${awOn ? ' aw' : ''}" data-swipe>${IMG(awOn && c.aw.im ? c.aw.im : c.im, viName(c.n), 'cardimg')}</div>`;
  if (hasAw) h += `<div class="wxtog"><button data-aw="0" aria-pressed="${!awOn}">Bình thường</button><button data-aw="1" aria-pressed="${awOn}">${STAR}Thức tỉnh</button></div>`;
  h += box('Hiệu ứng mặt thẻ', tx(c.d), awOn ? 'dim' : '');
  if (hasAw) h += box(STAR + 'Khi thức tỉnh', tx(c.aw.d), 'gold' + (awOn ? ' on' : ''));
  const stats = STAT.filter(([k]) => p[k] != null).map(([k, n, col, f]) => `<div class="wxst" style="--sc:${col}"><span>${n}</span><b>${k === 'e1' && p.e0 != null ? p.e0 + '/' + p.e1 : f ? f(p[k]) : p[k]}</b></div>`).join('');
  if (stats) h += box('Chỉ số gốc', `<div class="wxstats">${stats}</div>`);
  h += heroStats(c);
  if (c.sk.n) {
    let sk = `<div class="wxsk-h">${IMG(c.sk.ic, '', 'wic')}<div><small>Kỹ năng</small><b>${esc(viName(c.sk.n))}</b><i lang="zh">${esc(c.sk.n)}</i></div></div>${tx(c.sk.d)}`;
    sk += c.sk.lv.map(([lv, d]) => `<div class="wxlv"><div class="lvn"><b>${lv}</b><span>Cấp</span></div><div>${tx(d)}</div></div>`).join('');
    h += `<section class="wxbox">${sk}</section>`;
  }
  h += kwChips([c.d, c.aw.d, c.sk.d, ...c.sk.lv.map(x => x[1])], c.kw);
  h += chgBox(c);
  h += minis(c.pv.map(i => IDX[i] && IDX[i].c), 'Lá bài liên quan');
  h += info([['Cách nhận', esc(viName(c.g))]]);
  return h + zhLink() + '</div>';
}
function cardView(c, t, x) {
  const tfac = t === 'T' ? [c.cp ? '<span class="fdot cp">Cặp tướng</span>' : '', ...(c.fx || []).map(facMeta)].filter(Boolean).join('<i>·</i>') || 'Dùng chung' : '';
  const meta = t === 'Q' ? [esc(viName(c.st)), esc(viName(c.et)), TIERN[c.q]] : t === 'T' ? [`<span class="wxtcl" style="--tc:${TCLC[c.cl]}">${TCLN[c.cl]}</span>`, tfac, esc(viName(c.gp))] : [facMeta(c.f), TIERN[c.q], c.c ? c.c + ' năng lượng' : ''];
  let h = `<div class="wxd" style="--fc:${t === 'E' ? fcol(c.f) : t === 'Q' ? '#6366f1' : TCLC[c.cl] || '#b45309'}">` + headBlock(c, meta);
  h += `<div class="wxd-card small" data-swipe>${IMG(c.im, viName(c.n), 'cardimg')}</div>`;
  h += box(t === 'Q' ? 'Hiệu quả trang bị' : 'Hiệu ứng', tx(c.d));
  h += kwChips([c.d]);
  h += chgBox(c);
  if (t === 'Q') { h += minis(c.src, 'Rèn từ'); h += minis(c.to, 'Có thể rèn thành'); }
  if (t === 'E' || t === 'T') h += minis(c.src, 'Lá tạo ra thẻ này');
  if (t !== 'Q') h += minis(c.pv.map(i => IDX[i] && IDX[i].c), 'Lá bài liên quan');
  const rows = [];
  if (t === 'E' || t === 'T') rows.push(['Gói', esc(viName(c.gp))], ['Mở khóa', esc(viName(c.gd))]);
  if (t === 'T') rows.push(['Phe', c.cp ? 'Cặp tướng đánh chung' + (c.fx.length ? ' (' + c.fx.map(x => esc(viName(x))).join(', ') + ')' : '') : c.fx.length ? c.fx.map(x => esc(viName(x))).join(', ') : 'Dùng chung, không riêng phe nào'], ['Bậc', TCLN[c.cl]]);
  if (t === 'Q' && c.c != null) rows.push(['Giá cửa hàng', c.c + ' năng lượng']);
  rows.push(['Cách nhận', esc(viName(c.g))]);
  h += info(rows);
  return h + zhLink() + '</div>';
}
function lordView(l) {
  let h = `<div class="wxd" style="--fc:#64748b">` + `<div class="wxd-hd"><h2 id="wxTitle">${esc(viName(l.n))}</h2><div class="wxd-zh" lang="zh">${esc(l.n)}</div><div class="wxd-meta">Kỳ thủ</div></div>`;
  h += `<div class="wxd-card lord" data-swipe>${IMG(l.po || l.ic, viName(l.n), 'cardimg')}</div>`;
  h += lordStats(l);
  for (const s of l.sec) {
    let b = '';
    for (const c of s.c) {
      b += `<div class="wxlc"><div class="wxlc-h">${IMG(c.th, '', 'wic')}<b>${esc(viName(c.n))}</b>${s2tag(c.i)}</div>${tx(c.d)}`;
      if (c.pvc && c.pvc.length) b += `<div class="wxpvc">${c.pvc.map(p => `<div><div class="wxlc-h sm">${IMG(p.th, '', 'wic')}<b>${esc(viName(p.n))}</b></div>${tx(p.d)}</div>`).join('')}</div>`;
      b += '</div>';
    }
    h += box(esc(viName(s.n)), b);
  }
  h += kwChips(l.sec.flatMap(s => s.c.flatMap(c => [c.d, ...(c.pvc || []).map(p => p.d)])));
  return h + zhLink() + '</div>';
}
function changesView() {
  const G = S2.gone || {}, groups = {};
  const add = (k, c, x) => (groups[k] = groups[k] || []).push([c, x]);
  for (const [id, v] of Object.entries(S2.chg)) {
    const x = IDX[id]; if (!x) continue;
    const t = x.t, kind = v.k === 'new' ? 'new' : v.k === 'form' ? 'form' : 'chg';
    add(t + kind, x.c, x);
  }
  const n = k => (groups[k] || []).length;
  const sum = [['Hnew', 'Tướng mới'], ['Hform', 'Dạng mới'], ['Hchg', 'Tướng đổi'], ['Tnew', 'Thiên phú mới'], ['Qnew', 'Trang bị mới'], ['Enew', 'Hiệu ứng mới']];
  let h = `<div class="wxd"><div class="wxd-hd"><h2 id="wxTitle">Mùa 2 đổi gì</h2><div class="wxd-meta">So dữ liệu chính thức Mùa 2 với bản Mùa 1. Chạm vào thẻ để xem chi tiết và nội dung cũ.</div></div>`;
  h += `<div class="wxsum">${sum.map(([k, t]) => `<button class="wxsm" data-jump="wxs-${k}"${n(k) ? '' : ' disabled'}><b>${n(k)}</b><span>${t}</span></button>`).join('')}</div>`;
  const sec = (k, title, note = '') => n(k) ? `<section class="wxbox" id="wxs-${k}"><h3>${title} <em>${n(k)}</em></h3>${note ? `<p class="wxnote">${note}</p>` : ''}<div class="wxpk-grid">${groups[k].map(([c, x]) => {
    const cat = catOfIdx(x), id = x.t === 'LC' ? x.lord.i : c.i;
    return ptile(c, cat, false).replace(`data-pick="${cat}:${c.i}"`, `data-pick="${cat}:${id}"`) + (k === 'Hform' ? '' : '');
  }).join('')}</div></section>` : '';
  const forms = (groups.Hform || []).map(([c]) => `<div class="wxfr"><b>${esc(viName(c.n))}</b> thay <span>${esc(viName(chgOf(c.i).from))}</span></div>`).join('');
  const gone = (title, arr) => arr && arr.length ? `<section class="wxbox"><h3>${title} <em>${arr.length}</em></h3><div class="wxgone">${arr.map(g => `<div><b>${esc(VI[g.n] || '?')}</b>${g.d && VI[g.d] ? `<span>${fmt(VI[g.d])}</span>` : ''}</div>`).join('')}</div></section>` : '';
  h += sec('Hnew', 'Tướng mới') + sec('Hform', 'Dạng mới của tướng cũ', 'Lá cũ được thay bằng lá mới, thường kèm nội tại khác.') + (forms ? `<div class="wxforms">${forms}</div>` : '')
    + sec('Hchg', 'Tướng đổi nội tại hoặc kỹ năng') + sec('Tnew', 'Thiên phú mới') + sec('Tchg', 'Thiên phú đổi') + sec('Qnew', 'Trang bị mới') + sec('Qchg', 'Trang bị đổi')
    + sec('Enew', 'Bài hiệu ứng mới') + sec('Echg', 'Bài hiệu ứng đổi') + sec('LCnew', 'Bài kỳ thủ mới') + sec('LCchg', 'Bài kỳ thủ đổi')
    + gone('Tướng không còn ở Mùa 2', G.H) + gone('Thiên phú và bài kỳ thủ không còn', G.T) + gone('Bài hiệu ứng không còn', G.F) + gone('Trang bị không còn', G.E);
  return h + '</div>';
}

/* ---------- đội hình, kỳ thủ, số liệu tướng (DataWXQ snapshot in lineups.js) ---------- */
const LU = window.WXQ_LU || {L: [], K: {}, KN: {}, HS: {}, VN: {}, CODES: []};
LU.KL = LU.KL || {}; LU.DT = LU.DT || {};
const hkey = h => h.map(x => x[0]).sort().join('+');
const FACZ = ['建木', '河洛', '逐鹿', '日落海', '三分之地', '大河流域'];
LU.L.forEach((o, i) => { o.id = i; o.key = hkey(o.h); });
const BYKEY = {}; LU.L.forEach(o => { if (!BYKEY[o.key]) BYKEY[o.key] = o; });
/* a compressed round table: one character per round = tens of percent of games with that hero, 'a' = 100 */
const deform = f => { const a = Array(f.n).fill(0); f.a.forEach((r, i) => { a[r] = i + 1; }); return {r: Array.from({length: f.n}, (_, i) => i + 1), a, l: [...f.l].map(Number), h: f.h.map(x => { const i = x.lastIndexOf(':'); return [x.slice(0, i), [...x.slice(i + 1)].map(c => c === 'a' ? 100 : +c * 10)]; })}; };
/* E: every lineup DataWXQ lists for each lord on its own (numbers are for that lord only) */
LU.E = [];
Object.entries(LU.KL).forEach(([lord, arr]) => arr.forEach(e => {
  const [t, g, v, pick, top3, top1, avg, hs, code] = e;
  const h = hs.split(',').map(x => { const i = x.lastIndexOf(':'); return [x.slice(0, i), +x.slice(i + 1)]; });
  const first = t.split(' · ')[0];
  LU.E.push({id: 'e' + LU.E.length, t, g, v, pick, top3, top1, avg, h, by: lord, code: code || '', key: hkey(h), fx: FACZ.includes(first) ? first : ''});
}));
LU.E.forEach(o => {
  const d = LU.DT[o.key], b = BYKEY[o.key], top = o.h.reduce((x, y) => y[1] > x[1] ? y : x, o.h[0]);
  o.base = b ? b.id : null;
  if (d) Object.assign(o, {tal: d.tal, eff: d.eff, eq: d.eq, lv: d.lv, carry: d.carry || (d.lv[0] || top)[0], mvp: d.mvp, form: deform(d.f), detBy: d.lord});
  else if (b) Object.assign(o, {tal: b.tal, eff: b.eff, eq: b.eq, lv: b.lv, carry: b.carry, mvp: b.mvp, form: b.form, detBy: ''});
  else Object.assign(o, {tal: [], eff: [], eq: [], lv: [], carry: top[0], mvp: null, form: null, detBy: null});
  o.k = LU.E.filter(x => x.key === o.key).sort((x, y) => y.g - x.g).map(x => [x.by, x.g, x.pick, x.avg, x.top1, x.top3, x.id]);
});
const luById = id => typeof id === 'string' && id[0] === 'e' ? LU.E[+id.slice(1)] : LU.L[id];
const vn = zh => { if (!zh) return ''; if (LU.VN[zh]) return LU.VN[zh]; const m = /^(.+)同名卡$/.exec(zh); return m ? 'Thẻ trùng tên ' + viName(m[1]) : viName(zh); };
const nf = (x, d = 1) => x == null || isNaN(x) ? '—' : Number(x).toFixed(d).replace('.', ',');
const pc = x => nf(x) + '%';
const luParts = o => o.t.split(' · ');
const luShort = o => luParts(o).filter(p => p !== o.fx).map(vn).join(' · ');
const luName = o => luParts(o).map(vn).join(' · ');
let HN = {}, NM = {};
function luIndex() {
  HN = {}; NM = {};
  D.H.forEach(h => { if (!HN[h.n]) HN[h.n] = h; });
  const put = (n, cat, id, th) => { if (n && !NM[n]) NM[n] = {cat, id, th}; };
  D.H.forEach(h => put(h.n, 'H', h.i, h.th));
  D.T.forEach(c => put(c.n, 'T', c.i, c.th));
  D.E.forEach(c => put(c.n, 'E', c.i, c.th));
  D.Q.forEach(c => put(c.n, 'Q', c.i, c.th));
  D.L.forEach(l => { put(l.n, 'L', l.i, l.av || l.ic); l.sec.forEach(s => s.c.forEach(c => { put(c.n, 'L', l.i, c.th); (c.pvc || []).forEach(p => put(p.n, 'L', l.i, p.th)); })); });
}
const lordOf = n => D.L.find(l => l.n === n);
const heroImg = (n, cls = 'wxhp') => { const h = HN[n]; return h ? IMG(h.th || h.av, vn(n), cls) : `<span class="${cls} none"></span>`; };
const lordImg = (n, cls = 'wxhp') => { const l = lordOf(n); return l ? IMG(l.av || l.ic, vn(n), cls) : `<span class="${cls} none"></span>`; };
const pickOf = n => { const x = NM[n] || NM[(/^(.+)同名卡$/.exec(n) || [])[1]]; return x ? `data-pick="${x.cat}:${x.id}"` : 'disabled'; };
const thOf = n => { const x = NM[n] || NM[(/^(.+)同名卡$/.exec(n) || [])[1]]; return x ? x.th : ''; };
const noteHtml = s => esc(s).replace(/\[\[([^\]]+)\]\]/g, (m, zh) => `<b class="kwl">${esc(vn(zh))}</b>`).replace(/\{\{([^}]+)\}\}/g, (m, zh) => esc(vn(zh)));

/* metrics: avg is better when lower; bars for avg show how far below the 4.5 a lobby of 8 averages */
const MET = {avg: ['Hạng TB', 'Hạng trung bình trong trận 8 người, càng nhỏ càng tốt'], top3: ['Top 3', 'Tỉ lệ vào top 3'], top1: ['Top 1', 'Tỉ lệ về nhất'], g: ['Số trận', 'Số trận kỳ thủ hàng đầu đã chơi đội hình này']};
const metVal = (o, m) => o[m];
const metTxt = (o, m) => m === 'avg' ? nf(o.avg, 2) : m === 'g' ? o.g.toLocaleString('vi-VN') : pc(o[m]);
const better = (a, b, m) => m === 'avg' ? a.avg - b.avg : b[m] - a[m];
const luPeers = o => o.by ? LU.E.filter(x => x.by === o.by) : LU.L;
const rankIn = (o, m) => luPeers(o).slice().sort((a, b) => better(a, b, m)).indexOf(o) + 1;
const barW = (v, m, max) => m === 'avg' ? Math.max(0, Math.min(1, (4.5 - v) / 2.5)) : Math.max(0, Math.min(1, v / max));
const luMet = () => (FL('D').m && MET[FL('D').m]) ? FL('D').m : 'avg';
/* which lineups: the 33 most played (all lords), every lineup (the 33 plus those DataWXQ lists only per lord), or one lord's own list */
const luMin = () => +FL('D').n || 100;
const luScope = () => { const f = FL('D'); return f.k && LU.K[f.k] ? 'k' : f.s === 'all' ? 'all' : 'top'; };
function luList(q = '') {
  const f = FL('D'), m = luMet(), sc = luScope();
  let l = sc === 'k' ? LU.E.filter(o => o.by === f.k) : sc === 'all' ? LU.L.concat(LU.E.filter(o => o.base == null && o.g >= luMin())) : LU.L.slice();
  if (f.a) l = l.filter(o => (o.fx || 'none') === f.a);
  l.sort((a, b) => better(a, b, m) || b.g - a.g);
  if (q) { const nq = norm(q); l = l.filter(o => norm([o.t, luName(o), o.by ? o.by + ' ' + vn(o.by) : '', ...o.h.map(h => h[0] + ' ' + vn(h[0])), ...o.k.map(k => k[0] + ' ' + vn(k[0]))].join(' ')).includes(nq)); }
  return l;
}
const facOpts = () => [['', 'Mọi phe'], ...FACS.filter(x => LU.L.some(o => o.fx === x) || LU.E.some(o => o.fx === x)).map(x => [x, viName(x)]), ['none', 'Không theo phe']];
const lordOpts = () => [['', 'Mọi kỳ thủ'], ...Object.keys(LU.K).filter(n => (LU.KL[n] || []).length).sort((x, y) => (LU.KL[y] || []).length - (LU.KL[x] || []).length).map(n => [n, `${vn(n)} (${LU.KL[n].length} đội)`])];
const minOpts = () => [50, 100, 300, 1000].map(v => [String(v), `Từ ${v.toLocaleString('vi-VN')} trận`]);
const optHtml = (attr, label, opts, cur) => `<select ${attr} aria-label="${label}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(cur || '') === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const luMain = o => o.by || (o.k[0] || [])[0] || '';

function luTile(o, sel) {
  return `<button class="wxpt hero lut${sel ? ' sel' : ''}" data-pick="D:${o.id}" style="--tc:${fcol(o.fx || '无阵营')}"><span class="im">${heroImg(o.carry, '')}</span>${sel ? '<span class="wxck">' + svg('<path d="M5 12l5 5 9-10"/>') + '</span>' : ''}<span class="nm">${esc(luShort(o))}</span></button>`;
}
/* ranked rows: rank, carry and core portraits, name, one bar in one colour (gold), value at the bar end */
function luRows(l, m) {
  const max = Math.max(...l.map(o => o[m]), 1);
  return `<ol class="lurk">${l.map((o, i) => {
    const core = o.h.filter(h => h[0] !== o.carry).slice(0, 3);
    return `<li><button class="lurow" data-pick="D:${o.id}" aria-label="${esc(luName(o))}, ${MET[m][0]} ${metTxt(o, m)}">
      <span class="rk">${i + 1}</span>
      <span class="por">${heroImg(o.carry, 'wxhp big')}<span class="sm">${core.map(h => heroImg(h[0])).join('')}</span></span>
      <span class="mid"><b>${esc(luShort(o))}</b><small>${o.fx ? `<span class="fdot" style="--pc:${fcol(o.fx)}">${esc(viName(o.fx))}</span> · ` : ''}${luMain(o) ? esc(vn(luMain(o))) + ' · ' : ''}${o.g.toLocaleString('vi-VN')} trận</small>
      <span class="bar"><i style="width:${(barW(o[m], m, max) * 100).toFixed(1)}%"></i><em>${metTxt(o, m)}</em></span></span>
    </button></li>`;
  }).join('')}</ol>`;
}
/* popularity against strength: x = how often it is played (log scale), y = average placement (better is higher) */
function luScatter(sel) {
  const W = 300, H = 256, L0 = 38, R0 = 12, T0 = 14, B0 = 38, pw = W - L0 - R0, ph = H - T0 - B0;
  const lx = p => L0 + (Math.log(p) - Math.log(0.9)) / (Math.log(15) - Math.log(0.9)) * pw;
  const ly = a => T0 + (a - 2) / 2.5 * ph;
  let g = `<clipPath id="luclip" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath>`;
  for (const t of [1, 2, 5, 10]) g += `<line x1="${lx(t)}" x2="${lx(t)}" y1="${T0}" y2="${T0 + ph}" class="gl"/><text x="${lx(t)}" y="${H - 18}" class="tk" text-anchor="middle">${t}%</text>`;
  for (const a of [2, 2.5, 3, 3.5, 4, 4.5]) g += `<line x1="${L0}" x2="${L0 + pw}" y1="${ly(a)}" y2="${ly(a)}" class="gl"/><text x="${L0 - 6}" y="${ly(a) + 4}" class="tk" text-anchor="end">${nf(a)}</text>`;
  g += `<text x="${L0 + pw / 2}" y="${H - 3}" class="ax" text-anchor="middle">Tỉ lệ chọn (thang log)</text><text x="11" y="${T0 + ph / 2}" class="ax" text-anchor="middle" transform="rotate(-90 11 ${T0 + ph / 2})">Hạng TB (cao hơn là tốt hơn)</text>`;
  const pts = LU.L.slice().sort((a, b) => (a.id === sel) - (b.id === sel));
  for (const o of pts) {
    const x = lx(Math.max(0.9, o.pick)), y = ly(Math.min(4.5, o.avg)), r = o.id === sel ? 15 : 11, h = HN[o.carry];
    g += `<g class="pt${o.id === sel ? ' on' : ''}" data-lupt="${o.id}" tabindex="0" role="button" aria-label="${esc(luName(o))}: chọn ${pc(o.pick)}, hạng TB ${nf(o.avg, 2)}"><circle cx="${x}" cy="${y}" r="${Math.max(r, 13)}" class="hit"/>${h ? `<image href="${esc(h.th)}" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#luclip)" preserveAspectRatio="xMidYMid slice"/>` : ''}<circle cx="${x}" cy="${y}" r="${r}" class="ring"/></g>`;
  }
  const o = LU.L[sel] || LU.L[0];
  return `<svg class="lusc" viewBox="0 0 ${W} ${H}" role="group" aria-label="Biểu đồ tỉ lệ chọn và hạng trung bình của ${LU.L.length} đội hình">${g}</svg>
    <div class="lucap">${heroImg(o.carry, 'wxhp big')}<div><b>${esc(luName(o))}</b><small>Chọn ${pc(o.pick)} · hạng TB ${nf(o.avg, 2)} · top 3 ${pc(o.top3)} · top 1 ${pc(o.top1)}</small></div><button class="wxlink" data-pick="D:${o.id}">Xem cách chơi</button></div>`;
}
function lordRows() {
  const l = Object.entries(LU.K).sort((a, b) => a[1][1] - b[1][1]);
  return `<ol class="lurk lords">${l.map(([n, k], i) => `<li><button class="lurow" ${lordOf(n) ? `data-pick="L:${lordOf(n).i}"` : 'disabled'} aria-label="${esc(vn(n))}, bậc ${k[4]}, hạng TB ${nf(k[1], 2)}">
    <span class="rk">${i + 1}</span><span class="por">${lordImg(n, 'wxhp big')}</span>
    <span class="mid"><b>${esc(vn(n))} <span class="lutier t${k[4]}">${k[4]}</span></b><small>Chọn ${pc(k[0])} · top 3 ${pc(k[3])} · top 1 ${pc(k[2])}</small>
    <span class="bar"><i style="width:${(barW(k[1], 'avg') * 100).toFixed(1)}%"></i><em>${nf(k[1], 2)}</em></span></span></button></li>`).join('')}</ol>`;
}
const srcNote = () => `<p class="lusrc">Số liệu: <a href="${esc(LU.url)}" target="_blank" rel="noopener">DataWXQ</a>, chế độ Vạn Tượng Đại Tái, ${LU.days} ngày đến ${LU.at.split('-').reverse().join('/')}, chỉ tính kỳ thủ hàng đầu, mỗi đội hình ít nhất ${LU.min} trận. Đây là bản chụp lại trong app, không tự cập nhật.</p>`;
const codeBox = (code, title, extra = '') => `<div class="lucode"><div><b>${esc(code)}</b><small>${title}${extra}</small></div><button class="wxlink" data-copy="${esc(code)}">Sao chép mã</button></div>`;
let luSel = null;
function luOverview() {
  const m = luMet(), f = FL('D'), l = luList();
  const best = LU.L.slice().sort((a, b) => a.avg - b.avg)[0], pop = LU.L.slice().sort((a, b) => b.pick - a.pick)[0], win = LU.L.slice().sort((a, b) => b.top1 - a.top1)[0];
  if (luSel == null) luSel = best.id;
  const tile = (o, label, val) => `<button class="luhi" data-pick="D:${o.id}">${heroImg(o.carry, 'wxhp big')}<span><small>${label}</small><b>${esc(luShort(o))}</b><em>${val}</em></span></button>`;
  const nAll = LU.L.length + LU.E.filter(o => o.base == null).length, sc = luScope();
  let h = `<div class="wxd"><div class="wxd-hd"><h2 id="wxTitle">Đội hình Mùa 2</h2><div class="wxd-meta">${LU.L.length} đội hình được chơi nhiều nhất, thêm ${LU.E.length} đội hình theo từng kỳ thủ (${nAll} bộ tướng khác nhau), của kỳ thủ hàng đầu trong ${LU.days} ngày qua. Chạm vào một đội để xem cách vận hành từng giai đoạn.</div></div>`;
  h += `<div class="luhis">${tile(best, 'Hạng TB tốt nhất', nf(best.avg, 2))}${tile(pop, 'Được chọn nhiều nhất', pc(pop.pick))}${tile(win, 'Về nhất nhiều nhất', pc(win.top1))}</div>`;
  const scNote = sc === 'k' ? `Mọi đội hình của ${esc(vn(f.k))} có ít nhất ${LU.min} trận. Số liệu chỉ tính các trận dùng kỳ thủ này.` : sc === 'all' ? `Gồm ${LU.L.length} đội phổ biến (tính mọi kỳ thủ) và các đội chỉ có trong danh sách riêng của từng kỳ thủ (tính riêng kỳ thủ đó), từ ${luMin().toLocaleString('vi-VN')} trận trở lên.` : `${LU.L.length} đội được chơi nhiều nhất, tính trên mọi kỳ thủ.`;
  h += `<section class="wxbox"><h3>Bảng xếp hạng đội hình <em>${l.length}</em></h3>
    <div class="luseg two" role="group" aria-label="Phạm vi"><button data-lus="" aria-pressed="${sc === 'top'}">${LU.L.length} đội phổ biến</button><button data-lus="all" aria-pressed="${sc === 'all'}">Tất cả đội hình</button></div>
    <div class="luctl">${optHtml('data-luk', 'Lọc theo kỳ thủ', lordOpts(), sc === 'k' ? f.k : '')}${optHtml('data-luf', 'Lọc theo phe', facOpts(), f.a)}${sc === 'all' ? optHtml('data-lun', 'Số trận tối thiểu', minOpts(), luMin()) : ''}</div>
    <div class="luseg" role="group" aria-label="Xếp theo">${Object.entries(MET).map(([k, v]) => `<button data-lum="${k}" aria-pressed="${k === m}">${v[0]}</button>`).join('')}</div>
    <p class="wxnote">${scNote} ${MET[m][1]}.${m === 'avg' ? ' Thanh càng dài là đội càng xếp hạng cao hơn mức giữa 4,5.' : ''}</p>${l.length ? luRows(l, m) : '<div class="wxempty">Không có đội hình nào khớp bộ lọc.</div>'}</section>`;
  h += `<section class="wxbox"><h3>Phổ biến và hiệu quả</h3><p class="wxnote">Mỗi chấm là chủ lực của một đội hình. Càng sang phải càng nhiều người chơi, càng lên cao hạng trung bình càng tốt. Chạm vào chấm để xem.</p><div id="luScat">${luScatter(luSel)}</div></section>`;
  h += `<section class="wxbox"><h3>Kỳ thủ xếp theo hạng trung bình <em>${Object.keys(LU.K).length}</em></h3><p class="wxnote">Chữ S, A, B, C, D là bậc DataWXQ chấm theo hạng trung bình. Chạm để xem kỹ năng và cách dùng.</p>${lordRows()}</section>`;
  const dcodes = LU.L.filter(o => o.code);
  h += `<section class="wxbox"><h3>Mã đội hình nhập vào game</h3><p class="wxnote">Trong game vào Đội hình → Đội hình của tôi → Nhập mã đội hình, rồi dán mã.</p>
    ${LU.CODES.map(c => codeBox(c[0], esc(c[2]), ` · độ khó: ${esc(c[3])} · trang chính thức`)).join('')}
    ${dcodes.map(o => codeBox(o.code, esc(luName(o)), ' · theo DataWXQ')).join('')}</section>`;
  h += `<section class="wxbox flat"><h3>Cách đọc số liệu</h3><dl class="wxinfo"><dt>Hạng TB</dt><dd>Thứ hạng trung bình trong trận 8 người. Cả bàn luôn có trung bình 4,5, nên dưới 4,5 là tốt hơn mức chung.</dd><dt>Top 3, Top 1</dt><dd>Phần trăm số trận về trong 3 người đầu, hoặc về nhất.</dd><dt>Tỉ lệ chọn</dt><dd>Phần trăm số trận (của kỳ thủ hàng đầu) dùng đội hình hoặc kỳ thủ đó. Ở danh sách theo kỳ thủ, là phần trăm trong các trận của kỳ thủ ấy.</dd><dt>Số trận</dt><dd>Số trận đã ghi nhận đội hình đó. Đội ít trận thì số liệu dễ lệch hơn.</dd><dt>Chênh hạng</dt><dd>Ở trang từng đội: hạng TB khi có lá bài đó trừ đi khi không có. Số âm là lá bài đi kèm thứ hạng tốt hơn.</dd></dl></section>`;
  return h + srcNote() + '</div>';
}
/* who is on the board, round by round: a row per hero, a cell per round, darker = in more of the games (from 40%) */
function luForm(o) {
  const F = o.form, first = r => { const i = r.findIndex(v => v >= 50); return i < 0 ? 99 : i; };
  const rows = F.h.slice().sort((a, b) => first(a[1]) - first(b[1]) || b[1].reduce((x, v) => x + v, 0) - a[1].reduce((x, v) => x + v, 0));
  const head = F.r.map((r, i) => `<span class="c hd${F.a[i] ? ' au' : ''}">${r}</span>`).join('');
  const lvl = F.l.map(v => `<span class="c lv">${v}</span>`).join('');
  const body = rows.map(([n, v]) => `<div class="fr"><button class="nm" ${pickOf(n)}>${heroImg(n)}<span>${esc(vn(n))}</span></button>${v.map((p, i) => `<span class="c" title="Vòng ${F.r[i]}: ${p ? p + '%' : 'dưới 40%'}" style="--a:${p ? (0.18 + 0.82 * (p - 40) / 60).toFixed(2) : 0}"></span>`).join('')}</div>`).join('');
  return `<div class="luform" style="--n:${F.r.length}"><div class="fr hd"><span class="nm">Vòng</span>${head}</div><div class="fr"><span class="nm sm">Cấp kỳ thủ</span>${lvl}</div>${body}</div>
    <p class="wxnote lulg"><span class="sw"></span>Ô càng đậm thì càng nhiều trận đang có tướng đó ở vòng ấy (để trống khi dưới 40%). Số vàng đánh dấu vòng ngay sau mỗi lần đấu giá.</p>`;
}
function luSteps(o) {
  const F = o.form, at = (n, r) => { const row = F.h.find(x => x[0] === n); const i = F.r.indexOf(r); return row && i >= 0 ? row[1][i] : 0; };
  const has = (r, min = 50) => F.h.filter(x => at(x[0], r) >= min).map(x => x[0]);
  const names = a => a.map(n => `<b>${esc(vn(n))}</b>`).join(', ');
  const lv = r => F.l[F.r.indexOf(r)];
  const s = [], seen = new Set();
  const phase = (r, label, verb) => { const now = has(r), add = now.filter(n => !seen.has(n)), gone = [...seen].filter(n => !now.includes(n) && at(n, r) < 40); now.forEach(n => seen.add(n)); gone.forEach(n => seen.delete(n)); let t = ''; if (add.length) t += `${verb} ${names(add)}`; if (gone.length) t += `${t ? '; ' : ''}thường đã bỏ ${names(gone)}`; if (t) s.push(`<li><span class="ph">${label}</span>${t}. Kỳ thủ khoảng cấp ${lv(r)}.</li>`); };
  if (F) {
    phase(3, 'Vòng 1–3', 'Thường cầm');
    phase(7, 'Vòng 4–7, sau đấu giá lần 1', 'Lên thêm');
    phase(11, 'Vòng 8–11, sau đấu giá lần 2', 'Vào');
    phase(14, 'Vòng 12–14, sau đấu giá lần 3', 'Hoàn thiện với');
  }
  const lvc = o.lv.find(x => x[0] === o.carry) || o.lv[0];
  if (lvc) s.push(`<li><span class="ph">Chủ lực</span><b>${esc(vn(lvc[0]))}</b>${o.mvp ? ` là MVP trong ${pc(o.mvp)} số trận,` : ''} cấp trung bình ${lvc[1]} cuối trận; cấp đến nhiều nhất từ ${lvc[2].slice(0, 3).map(x => x[0] === lvc[0] ? `chính nó (+${x[1]})` : `<b>${esc(vn(x[0]))}</b> (+${x[1]})`).join(', ')} mỗi trận.</li>`);
  const t0 = o.tal[0], tb = o.tal.filter(x => x !== t0 && x[1] >= 5 && x[3] != null && x[3] <= -0.4).sort((a, b) => a[3] - b[3])[0];
  if (t0) s.push(`<li><span class="ph">Thiên phú</span>Hay lấy nhất là <b>${esc(vn(t0[0]))}</b> (${pc(t0[1])} số trận, hạng TB ${nf(t0[2], 2)})${tb ? `; <b>${esc(vn(tb[0]))}</b> ít người lấy hơn nhưng đi kèm hạng TB ${nf(tb[2], 2)}` : ''}.</li>`);
  const e = o.eff.filter(x => x[1] < 100).slice(0, 2);
  if (e.length) s.push(`<li><span class="ph">Bài hiệu ứng</span>Dùng nhiều: ${names(e.map(x => x[0]))}.</li>`);
  const q = o.eq.slice().sort((a, b) => a[2] - b[2])[0];
  if (q) s.push(`<li><span class="ph">Trang bị</span>Bộ 3 món tốt nhất cho <b>${esc(vn(o.carry))}</b>: ${names(q[0])} (hạng TB ${nf(q[2], 2)}, top 3 ${pc(q[3])}).</li>`);
  if (o.by) {
    const ob = o.k.filter(k => k[0] !== o.by && k[1] >= 100 && k[3] < o.avg).sort((a, b) => a[3] - b[3])[0];
    s.push(`<li><span class="ph">Kỳ thủ</span>Với <b>${esc(vn(o.by))}</b>, đội này chiếm ${pc(o.pick)} số trận của kỳ thủ (hạng TB ${nf(o.avg, 2)})${ob ? `; <b>${esc(vn(ob[0]))}</b> cũng chơi đội này và đạt hạng TB ${nf(ob[3], 2)}` : ''}.</li>`);
    return `<ol class="lusteps">${s.join('')}</ol>`;
  }
  const k0 = o.k[0], kb = o.k.filter(k => k[1] >= 100 && k !== k0).sort((a, b) => a[3] - b[3])[0];
  if (k0) s.push(`<li><span class="ph">Kỳ thủ</span><b>${esc(vn(k0[0]))}</b> chiếm ${pc(k0[2])} số trận (hạng TB ${nf(k0[3], 2)})${kb && kb[3] < k0[3] ? `; <b>${esc(vn(kb[0]))}</b> ít người dùng hơn nhưng đạt hạng TB ${nf(kb[3], 2)}` : ''}.</li>`);
  return `<ol class="lusteps">${s.join('')}</ol>`;
}
function luCards(arr, title, note) {
  if (!arr.length) return '';
  return box(title, `${note ? `<p class="wxnote">${note}</p>` : ''}<div class="lucl">${arr.map(([n, share, avg, diff]) => `<button class="lucr" ${pickOf(n)}>${IMG(thOf(n), '', 'wic')}<span><b>${esc(vn(n))}</b><small>${pc(share)} số trận · hạng TB ${nf(avg, 2)}</small></span>${diff == null ? '' : `<em class="${diff < 0 ? 'up' : 'dn'}">${diff > 0 ? '+' : diff < 0 ? '−' : ''}${nf(Math.abs(diff), 2)}</em>`}</button>`).join('')}</div>`);
}
function luView(o) {
  const lvc = o.lv;
  let h = `<div class="wxd" style="--fc:${fcol(o.fx || '无阵营')}"><div class="wxd-hd"><h2 id="wxTitle">${esc(luShort(o))}</h2><div class="wxd-zh" lang="zh">${esc(o.t)}</div><div class="wxd-meta">${[o.fx ? facMeta(o.fx) : 'Không theo phe', o.by ? `${o.g.toLocaleString('vi-VN')} trận với ${esc(vn(o.by))}` : o.g.toLocaleString('vi-VN') + ' trận', o.v ? o.v + ' biến thể' : '', `${LU.days} ngày đến ${LU.at.split('-').reverse().slice(0, 2).join('/')}`].filter(Boolean).join('<i>·</i>')}</div></div>`;
  if (o.by) h += `<p class="wxnote lubyn">${lordImg(o.by, 'wxhp')}<span>Số liệu tính trên các trận dùng kỳ thủ <b>${esc(vn(o.by))}</b>: đội này chiếm ${pc(o.pick)} số trận của kỳ thủ.${o.detBy === '' ? ' Cách vận hành và bảng từng vòng lấy từ số liệu chung của đội (mọi kỳ thủ).' : o.detBy == null ? ' Chưa có bảng từng vòng cho đội này.' : ''}</span></p>`;
  h += `<div class="luteam">${o.h.map(([n, lv]) => `<button class="luhero${n === o.carry ? ' carry' : ''}" ${pickOf(n)}>${heroImg(n, 'wxhp')}<b>${esc(vn(n))}</b><small>cấp ${lv}</small>${n === o.carry ? '<span class="tag">Chủ lực</span>' : ''}</button>`).join('')}</div>`;
  h += `<div class="lukpi">${Object.keys(MET).map(m => `<div><span>${MET[m][0]}</span><b>${metTxt(o, m)}</b><small>hạng ${rankIn(o, m)}/${luPeers(o).length}</small></div>`).join('')}</div>`;
  if (o.form) { h += box('Cách vận hành', luSteps(o), 'gold'); h += box('Quá trình lên đội hình', luForm(o)); }
  else h += box('Cách vận hành', `<ol class="lusteps"><li><span class="ph">Chủ lực</span>Tướng có cấp cao nhất cuối trận là <b>${esc(vn(o.carry))}</b> (cấp ${(o.h.find(x => x[0] === o.carry) || [0, 0])[1]}). Các tướng còn lại: ${o.h.filter(x => x[0] !== o.carry).map(x => `<b>${esc(vn(x[0]))}</b>`).join(', ')}.</li>${luSteps(o).replace(/^<ol class="lusteps">|<\/ol>$/g, '')}</ol><p class="wxnote">Đội này ít trận nên DataWXQ chưa có số liệu từng vòng.</p>`, 'gold');
  if (lvc.length) h += box('Chủ lực lên cấp từ đâu', lvc.map(([n, avg, src]) => {
    const max = Math.max(...src.map(s => s[1]), 1);
    return `<div class="lulv"><div class="lulv-h">${heroImg(n)}<b>${esc(vn(n))}</b><small>cấp TB ${avg} cuối trận</small></div>${src.map(([s, v]) => `<button class="lubr" ${pickOf(s)}><span class="nm">${/同名卡$/.test(s) ? 'Thẻ trùng tên' : esc(vn(s))}</span><span class="bar"><i style="width:${(v / max * 100).toFixed(1)}%"></i></span><em>+${v}</em></button>`).join('')}</div>`;
  }).join('') + '<p class="wxnote">Số cấp trung bình mỗi trận mà từng nguồn cộng cho tướng đó. Thẻ trùng tên cộng 3 cấp mỗi lá.</p>');
  h += luCards(o.tal, 'Thiên phú hay lấy', 'Số bên phải là chênh hạng: âm (xanh) là lấy lá này thì thường xếp hạng cao hơn.');
  h += luCards(o.eff, 'Bài hiệu ứng hay dùng', '');
  if (o.eq.length) h += box(`3 trang bị cho ${esc(vn(o.carry))}`, o.eq.map(([items, g, avg, t3]) => `<div class="lueq"><div class="its">${items.map(n => `<button ${pickOf(n)} title="${esc(vn(n))}">${IMG(thOf(n), vn(n), 'wic')}</button>`).join('')}</div><div><b>${items.map(n => esc(vn(n))).join(' + ')}</b><small>${g} trận · hạng TB ${nf(avg, 2)} · top 3 ${pc(t3)}</small></div></div>`).join(''));
  if (o.k.length) h += box(o.by ? 'Kỳ thủ chơi bộ tướng này' : 'Kỳ thủ dùng đội hình này', `${o.by ? '<p class="wxnote">Mỗi dòng tính riêng cho kỳ thủ đó; thanh là phần trăm số trận của kỳ thủ dùng đội này.</p>' : ''}<div class="lukl">${o.k.map(([n, g, share, avg, t1, t3, id]) => `<button class="lurow${id === o.id ? ' on' : ''}" ${id ? `data-pick="D:${id}"` : lordOf(n) ? `data-pick="L:${lordOf(n).i}"` : 'disabled'}><span class="por">${lordImg(n, 'wxhp')}</span><span class="mid"><b>${esc(vn(n))}</b><small>${g.toLocaleString('vi-VN')} trận · hạng TB ${nf(avg, 2)} · top 3 ${pc(t3)}</small><span class="bar"><i style="width:${share}%"></i><em>${pc(share)}</em></span></span></button>`).join('')}</div>`);
  if (o.base != null) h += `<button class="wxlink lubk" data-pick="D:${o.base}">Xem số liệu chung của đội này (mọi kỳ thủ) ›</button>`;
  if (!o.by) { const mine = LU.E.filter(x => x.key === o.key).sort((a, b) => b.g - a.g); if (mine.length) h += box('Số liệu riêng theo từng kỳ thủ', `<div class="lukl">${mine.map(x => `<button class="lurow" data-pick="D:${x.id}"><span class="por">${lordImg(x.by, 'wxhp')}</span><span class="mid"><b>${esc(vn(x.by))}</b><small>${x.g.toLocaleString('vi-VN')} trận · hạng TB ${nf(x.avg, 2)} · top 3 ${pc(x.top3)} · ${pc(x.pick)} số trận của kỳ thủ</small></span></button>`).join('')}</div>`); }
  if (o.code) h += box('Mã đội hình', codeBox(o.code, 'Theo DataWXQ. Trong game vào Đội hình → Đội hình của tôi → Nhập mã đội hình.'));
  return h + `<button class="wxlink lubk" data-pick="D:all">‹ Về bảng xếp hạng đội hình</button>` + srcNote() + '</div>';
}
/* extra boxes for the lord and hero pages */
function lordStats(l) {
  const k = LU.K[l.n], kn = LU.KN[l.n]; if (!k && !kn) return '';
  const rk = Object.values(LU.K).filter(x => x[1] < k[1]).length + 1;
  const used = LU.E.filter(o => o.by === l.n).sort((a, b) => b.g - a.g);
  let b = k ? `<div class="lukpi"><div><span>Bậc</span><b class="lutier t${k[4]}">${k[4]}</b><small>DataWXQ</small></div><div><span>Hạng TB</span><b>${nf(k[1], 2)}</b><small>hạng ${rk}/${Object.keys(LU.K).length}</small></div><div><span>Top 3</span><b>${pc(k[3])}</b><small>top 1 ${pc(k[2])}</small></div><div><span>Tỉ lệ chọn</span><b>${pc(k[0])}</b><small>${LU.days} ngày</small></div></div>` : '';
  if (kn) b += `<div class="lunote"><b>${esc(kn[0])}</b><p>${noteHtml(kn[1])}</p></div>`;
  if (used.length) {
    const max = Math.max(...used.map(o => o.pick), 1);
    b += `<h4 class="luh4">Mọi đội hình của ${esc(vn(l.n))} <em>${used.length}</em></h4><p class="wxnote">Xếp theo số trận. Thanh là phần trăm số trận của kỳ thủ này dùng đội đó; chạm để xem cách vận hành.</p><div class="lukl">${used.map(o => `<button class="lurow" data-pick="D:${o.id}"><span class="por">${heroImg(o.carry, 'wxhp')}</span><span class="mid"><b>${esc(luName(o))}</b><small>${o.g.toLocaleString('vi-VN')} trận · hạng TB ${nf(o.avg, 2)} · top 3 ${pc(o.top3)}${o.form ? '' : ' · chưa có bảng từng vòng'}</small><span class="bar"><i style="width:${(o.pick / max * 100).toFixed(1)}%"></i><em>${pc(o.pick)}</em></span></span></button>`).join('')}</div><button class="wxlink lubk" data-lukgo="${esc(l.n)}">Xếp hạng các đội này trong tab Đội hình ›</button>`;
  }
  return box('Cách dùng và số liệu Mùa 2', b) ;
}
function heroStats(c) {
  const s = LU.HS[c.n]; if (!s) return '';
  const seen = new Set(), used = LU.L.concat(LU.E.filter(o => o.base == null).sort((a, b) => b.g - a.g)).filter(o => o.h.some(h => h[0] === c.n) && !seen.has(o.key) && seen.add(o.key)).sort((a, b) => b.g - a.g).slice(0, 15);
  let b = `<div class="lukpi"><div><span>Hạng TB</span><b>${nf(s[1], 2)}</b><small>khi có mặt</small></div><div><span>Top 3</span><b>${pc(s[3])}</b><small>top 1 ${pc(s[2])}</small></div><div><span>Ra sân</span><b>${pc(s[0])}</b><small>${s[5].toLocaleString('vi-VN')} trận</small></div><div><span>Cấp TB</span><b>${s[4]}</b><small>cuối trận</small></div></div>`;
  if (used.length) b += `<h4 class="luh4">Có trong đội hình</h4><div class="lukl">${used.map(o => `<button class="lurow" data-pick="D:${o.id}"><span class="por">${heroImg(o.carry, 'wxhp')}</span><span class="mid"><b>${esc(luName(o))}</b><small>${o.carry === c.n ? 'chủ lực · ' : ''}${o.by ? esc(vn(o.by)) + ' · ' : ''}${o.g.toLocaleString('vi-VN')} trận · hạng TB ${nf(o.avg, 2)}</small></span></button>`).join('')}</div>`;
  return box(`Số liệu Mùa 2 · ${LU.days} ngày`, b + '<p class="wxnote">Theo DataWXQ, kỳ thủ hàng đầu, chế độ Vạn Tượng Đại Tái.</p>');
}

/* ---------- picker ---------- */
let pk = {cat: 'H', q: '', mode: 'grid', open: ''};
function openPick() { pk = {cat: st.cat, q: '', mode: 'grid', open: ''}; $('wxPick').hidden = false; drawPick(); setTimeout(() => { const s = $('wxPick').querySelector('.sel'); if (s) s.scrollIntoView({block: 'center'}); }, 30); }
function closePick() { $('wxPick').hidden = true; }
function drawPick() {
  const cat = pk.cat, [, name, unit] = CATN[cat], f = FL(cat), all = listOf(cat), cur = current(cat);
  $('wxPkTitle').innerHTML = `Chọn ${unit} <span class="cnt">${all.length}</span>`;
  if (cat === 'D') {
    const sel = (k, opts) => `<select data-f="${k}" aria-label="${opts[0][1]}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(f[k] || '') === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    $('wxPkModes').hidden = true; $('wxPkQ').hidden = false; $('wxPkQ').placeholder = 'Tìm đội hình, tướng hoặc kỳ thủ';
    $('wxPkF').innerHTML = sel('s', [['', LU.L.length + ' đội phổ biến'], ['all', 'Tất cả đội hình']]) + sel('k', lordOpts()) + sel('a', facOpts()) + sel('m', Object.entries(MET).map(([k, v]) => [k, 'Xếp theo ' + v[0].toLowerCase()])); $('wxPkF').hidden = false;
    $('wxPkGrid').className = 'wxpk-grid';
    $('wxPkGrid').innerHTML = `<button class="wxpt luall${cur ? '' : ' sel'}" data-pick="D:all"><span class="im">${svg('<path d="M4 20V11M10 20V5M16 20v-6M22 20H2"/>')}</span><span class="nm">Bảng xếp hạng</span></button>` + (filtered('D', pk.q).map(o => luTile(o, cur && cur.id === o.id)).join('') || '<div class="wxempty">Không có đội hình nào khớp.</div>');
    return;
  }
  const sel = (k, opts) => `<select data-f="${k}" aria-label="${opts[0][1]}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(f[k]) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const uniq = key => [...new Set(all.map(c => c[key]).filter(Boolean))];
  let fs = '';
  if (cat !== 'L') {
    if (cat === 'H' || cat === 'E') fs += sel('a', [['', 'Mọi phe'], ...[...FACS, ...uniq('f').filter(x => !FACS.includes(x))].filter(x => all.some(c => c.f === x)).map(x => [x, viName(x)])]);
    if (cat === 'T') {
      fs += sel('p', [['', 'Mọi phe'], ...FACS.filter(x => all.some(c => c.fx && c.fx.includes(x))).map(x => [x, viName(x)]), ['cp', 'Cặp tướng đánh chung'], ['none', 'Dùng chung (không riêng phe)']]);
      fs += sel('q', [['', 'Mọi bậc'], ...TCLO.filter(k => all.some(c => c.cl === k)).map(k => [k, TCLN[k]])]);
      fs += sel('a', [['', 'Mọi gói'], ...uniq('gp').map(x => [x, viName(x)])]);
    }
    if (cat === 'Q') fs += sel('a', [['', 'Mọi loại'], ...QORDER.filter(x => all.some(c => c.st === x)).map(x => [x, viName(x)])]);
    if (cat !== 'T') fs += sel('q', [['', 'Mọi bậc'], ...[...new Set(all.map(c => c.q))].filter(Boolean).sort((a, b) => a - b).map(q => [String(q), 'Bậc ' + q])]);
    fs += sel('s', [['', 'Cả mới và cũ'], ['new', 'Mới ở Mùa 2'], ['chg', 'Đã đổi ở Mùa 2']]);
  }
  $('wxPkModes').innerHTML = cat === 'Q' ? `<button data-mode="grid" aria-pressed="${pk.mode === 'grid'}">Lưới trang bị</button><button data-mode="tree" aria-pressed="${pk.mode === 'tree'}">Cây rèn</button>` : '';
  $('wxPkModes').hidden = cat !== 'Q';
  $('wxPkF').innerHTML = fs; $('wxPkF').hidden = !fs || pk.mode === 'tree';
  $('wxPkQ').placeholder = `Tìm ${unit} (tiếng Việt hoặc tiếng Trung)`;
  $('wxPkQ').hidden = cat === 'Q' && pk.mode === 'tree';
  if (cat === 'Q' && pk.mode === 'tree') {
    const base = all.filter(c => c.st === '基础装备');
    $('wxPkGrid').className = 'wxtree';
    $('wxPkGrid').innerHTML = `<p class="wxnote">${base.length} trang bị cơ bản. Mặc 1 món cơ bản cho tướng rồi rèn thành một trong các món bên dưới.</p>` + base.map(b => {
      const on = pk.open === String(b.i), to = b.to || [];
      return `<div class="wxtr${on ? ' on' : ''}"><button class="wxtr-h" data-tree="${b.i}" aria-expanded="${on}">${IMG(b.th, '', 'wic')}<span><b>${esc(viName(b.n))}</b><small>${to.length} món rèn được</small></span>${svg('<path d="M7 10l5 5 5-5"/>', 'dn')}</button>${on ? `<div class="wxpk-grid">${to.map(c => ptile(IDX[c.i] ? IDX[c.i].c : c, 'Q', cur && cur.i === c.i)).join('')}</div>` : ''}</div>`;
    }).join('');
    return;
  }
  $('wxPkGrid').className = 'wxpk-grid';
  const l = filtered(cat, pk.q);
  let last = null;
  $('wxPkGrid').innerHTML = l.map(c => {
    let h = '';
    if (cat === 'T' && c.cl !== last) { last = c.cl; h = `<h3 class="wxpk-sec" style="--tc:${TCLC[c.cl]}">${TCLN[c.cl]} <em>${l.filter(x => x.cl === c.cl).length}</em></h3>`; }
    return h + ptile(c, cat, cur && cur.i === c.i);
  }).join('') || '<div class="wxempty">Không có thẻ nào khớp.</div>';
}

/* ---------- wiring ---------- */
function syncMode() {
  const m = document.querySelector('main'), on = $('v-gm') && $('v-gm').classList.contains('on') && !$('gmCards').hidden;
  if (m) m.classList.toggle('wxmode', !!on);
}
function wire() {
  $('gmSeg').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; LS('gmView', b.dataset.g); setView(b.dataset.g); };
  $('wxCats').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; st.cat = b.dataset.cat; kwOpen = ''; awOn = false; save(); draw(); b.scrollIntoView({inline: 'nearest', block: 'nearest'}); const m = document.querySelector('main'), top = $('gmCards').offsetTop; if (m.scrollTop > top) m.scrollTop = top; };
  $('wxPickBtn').onclick = openPick;
  $('wxPrev').onclick = () => step(-1);
  $('wxNext').onclick = () => step(1);
  $('wxStat').onclick = e => { if (e.target.closest('#wxReload')) load(true); };
  $('wxView').onclick = e => {
    const a = e.target.closest('[data-aw]'); if (a) { awOn = a.dataset.aw === '1'; draw(); return; }
    const k = e.target.closest('[data-kw]'); if (k) { kwOpen = kwOpen === k.dataset.kw ? '' : k.dataset.kw; const y = k.getBoundingClientRect().top; draw(); const k2 = $('wxView').querySelector(`[data-kw="${CSS.escape(k.dataset.kw)}"]`); if (k2) document.querySelector('main').scrollTop += k2.getBoundingClientRect().top - y; return; }
    const lm = e.target.closest('[data-lum]'); if (lm) { FL('D').m = lm.dataset.lum; save(); draw(); drawTop(); return; }
    const ls = e.target.closest('[data-lus]'); if (ls) { FL('D').s = ls.dataset.lus; FL('D').k = ''; save(); draw(); drawTop(); return; }
    const lg = e.target.closest('[data-lukgo]'); if (lg) { const f = FL('D'); f.k = lg.dataset.lukgo; f.a = ''; select('D', 'all'); drawTop(); return; }
    const pt = e.target.closest('[data-lupt]'); if (pt) { luSel = +pt.dataset.lupt; $('luScat').innerHTML = luScatter(luSel); return; }
    const cp = e.target.closest('[data-copy]'); if (cp) { const t = cp.dataset.copy, done = ok => { cp.textContent = ok ? 'Đã chép' : 'Chép tay: ' + t; setTimeout(() => { cp.textContent = 'Sao chép mã'; }, 1800); }; try { navigator.clipboard.writeText(t).then(() => done(true), () => done(false)); } catch (er) { done(false); } return; }
    const j = e.target.closest('[data-jump]'); if (j) { const t = $(j.dataset.jump); if (t) t.scrollIntoView({block: 'start', behavior: 'smooth'}); return; }
    if (e.target.closest('[data-zh]')) { $('gmCards').classList.toggle('zh'); draw(); return; }
    const p = e.target.closest('[data-pick]'); if (p && !p.disabled) { const [cat, id] = p.dataset.pick.split(':'); select(cat, isNaN(+id) ? id : +id); }
  };
  $('wxView').addEventListener('change', e => { const s = e.target.closest('[data-luf],[data-luk],[data-lun]'); if (!s) return; const f = FL('D'); if (s.hasAttribute('data-luf')) f.a = s.value; else if (s.hasAttribute('data-luk')) f.k = s.value; else f.n = s.value; save(); draw(); drawTop(); });
  $('wxView').addEventListener('keydown', e => { const pt = e.target.closest('[data-lupt]'); if (pt && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); luSel = +pt.dataset.lupt; $('luScat').innerHTML = luScatter(luSel); const n = $('luScat').querySelector(`[data-lupt="${luSel}"]`); if (n) n.focus(); } });
  let sx = 0, sy = 0;
  $('wxView').addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, {passive: true});
  $('wxView').addEventListener('touchend', e => { if (!e.target.closest('[data-swipe]')) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1); }, {passive: true});
  $('wxPick').onclick = e => {
    if (e.target.closest('[data-close]')) return closePick();
    const m = e.target.closest('[data-mode]'); if (m) { pk.mode = m.dataset.mode; drawPick(); return; }
    const tr = e.target.closest('[data-tree]'); if (tr) { pk.open = pk.open === tr.dataset.tree ? '' : tr.dataset.tree; drawPick(); return; }
    const p = e.target.closest('[data-pick]'); if (p) { const [cat, id] = p.dataset.pick.split(':'); closePick(); select(cat, isNaN(+id) ? id : +id); }
  };
  $('wxPkF').onchange = e => { const s = e.target.closest('[data-f]'); if (!s) return; FL(pk.cat)[s.dataset.f] = s.value; save(); drawPick(); drawTop(); if (pk.cat === 'D' && st.cat === 'D') draw(); };
  $('wxPkQ').oninput = () => { pk.q = $('wxPkQ').value; drawPick(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('wxPick').hidden) closePick(); });
}
function setView(g) {
  document.querySelectorAll('#gmSeg [data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === g));
  $('gmCards').hidden = g !== 'cards'; $('gmDict').hidden = g === 'cards';
  syncMode();
  if (g === 'cards' && $('v-gm').classList.contains('on')) boot();
}
function init() { if (!$('gmSeg')) return; wire(); setView(LS('gmView') || 'cards'); }
window.WXQ_open = id => { boot(); const x = IDX[id]; if (x) select(catOfIdx(x), x.t === 'LC' ? x.lord.i : x.c.i); };
window.WXQ = {lu: LU, luList, talentFac, tcls, FACS, load, boot, onShow: () => { syncMode(); if (!$('gmCards').hidden && $('v-gm').classList.contains('on')) boot(); }, open: window.WXQ_open, pick: openPick, select, get data() { return D; }, get state() { return st; }, slim, clean, hash};
init();
})();
