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
const IMG = (src, alt = '', cls = '', fb = '') => src ? `<img src="${esc(src)}" alt="${esc(alt)}" class="${cls}" loading="lazy" decoding="async" referrerpolicy="no-referrer"${fb && fb !== src ? ` data-fb="${esc(fb)}"` : ''} onerror="WXQ_bad(this)">` : '';
/* a picture that fails: try its second address, then a letter tile (a large card picture is just hidden) */
window.WXQ_bad = im => {
  const f = im.getAttribute('data-fb');
  if (f) { im.removeAttribute('data-fb'); im.src = f; return; }
  if (/cardimg/.test(im.className)) { im.style.visibility = 'hidden'; return; }
  const t = document.createElement('span'); t.className = im.className + ' none'; t.title = im.alt || ''; t.textContent = (im.alt || '').slice(0, 1); im.replaceWith(t);
};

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
  luRefresh();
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
  S: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  N: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/><circle cx="18.5" cy="5.5" r="2.2"/>',
  Z: '<path d="M7 4h10l4 5-9 11L3 9z"/><path d="M3 9h18M10 4L8.5 9 12 20l3.5-11L14 4"/>',
  R: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  M: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'
};
const svg = (d, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const CATS = [['D', 'Đội hình', 'đội hình'], ['R', 'Xếp hạng', ''], ['H', 'Tướng', 'tướng'], ['Q', 'Trang bị', 'trang bị'], ['T', 'Thiên phú', 'thiên phú'], ['E', 'Hiệu ứng', 'bài hiệu ứng'], ['L', 'Kỳ thủ', 'kỳ thủ'], ['N', 'Mới cập nhật', ''], ['M', 'Mẹo', ''], ['Z', 'Cuồng triều kim cương', ''], ['S', 'Mùa 2 đổi gì', '']];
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
function select(cat, id) { if (cat === 'D') { luSub.au = 1; luSub.bd = 0; } st.cat = cat; st.cur[cat] = id; awOn = false; kwOpen = ''; save(); draw(); const v = $('wxView'); if (v && v.scrollIntoView) $('gmCards').scrollIntoView({block: 'start'}); }

/* ---------- top: tabs, picker bar, status ---------- */
function drawStat() {
  const el = $('wxStat'); if (!el) return;
  const when = stamp ? new Date(stamp) : null;
  el.innerHTML = (loading ? '<span class="wxspin"></span>Đang tải dữ liệu chính thức…' : loadErr && !D ? 'Chưa tải được dữ liệu (' + esc(loadErr) + ').' : when ? `Dữ liệu chính thức · ${when.toLocaleDateString('vi-VN')} ${when.toTimeString().slice(0, 5)}${loadErr ? ' · lần tải lại vừa rồi lỗi' : ''}` : '')
    + (loading ? '' : ` <button class="wxlink" id="wxReload">${D ? 'Tải lại' : 'Thử lại'}</button>`);
}
function drawTop() {
  $('wxCats').innerHTML = CATS.map(([k, n]) => `<button class="wxtab" data-cat="${k}" aria-pressed="${k === st.cat}">${svg(ICON[k])}${n}</button>`).join('');
  { const bar = $('wxCats'), on = bar.querySelector('[aria-pressed="true"]'); if (on && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; }   // the chosen tab in view
  const bar = $('wxBar'), show = !!D && !['S', 'N', 'Z', 'R', 'M'].includes(st.cat);
  bar.hidden = !show; if (!show) return;
  const c = current(), [, , unit] = CATN[st.cat], l = filtered(st.cat);
  const f = FL(st.cat), nfl = (st.cat === 'D' ? [f.a, f.k, f.b, (f.hs || []).length] : [f.a, f.q, f.s, f.p]).filter(Boolean).length;
  const pos = c ? l.findIndex(x => st.cat === 'D' ? x.id === c.id : x.i === c.i) + 1 : 0;
  const title = st.cat === 'D' ? (c ? esc(luShort(c)) : 'Bảng xếp hạng') : c ? esc(viName(c.n)) : '—';
  $('wxPickBtn').innerHTML = `${svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', 'sic')}<span class="lb"><small>Đổi ${unit} · ${pos ? pos + '/' : ''}${l.length}${nfl ? ' đang lọc' : ''}</small><b>${title}</b></span>${svg('<path d="M7 10l5 5 5-5"/>', 'dn')}`;
}
function draw() {
  if (!$('wxCats')) return;
  drawTop(); drawStat(); syncMode();
  const v = $('wxView');
  if (st.cat === 'Z') { v.innerHTML = dzView(); dzCalc(); return; }
  if (st.cat === 'M') { v.innerHTML = tipsView(); tipsRefresh(); return; }
  if (!D) { v.innerHTML = loading ? '<div class="wxempty"><span class="wxspin"></span> Đang tải thẻ bài…</div>' : '<div class="wxempty">Cần mạng để tải dữ liệu thẻ bài lần đầu. Sau đó app giữ lại để xem khi không có mạng.</div>'; return; }
  if (st.cat === 'S') { v.innerHTML = changesView(); return; }
  if (st.cat === 'R') { v.innerHTML = rankView(); return; }
  if (st.cat === 'N') { v.innerHTML = newsView(); newsRefresh(); return; }
  if (st.cat === 'D') { guidesRefresh(); const o = current(); v.innerHTML = o ? luView(o) : luOverview(); const tb = v.querySelector('.lutabs [aria-selected="true"]'); if (tb) { const bar = tb.parentElement; bar.scrollLeft = tb.offsetLeft - (bar.clientWidth - tb.offsetWidth) / 2; } return; }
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
/* ---------- "Mới cập nhật": what changed in the official card data, day by day ----------
   A GitHub job compares the official files twice a day and writes data/official/changes.json; the app reads it. */
const NEWS_HOSTS = ['https://raw.githubusercontent.com/ZanhNguyenVN/phiendich/main/data/official/', 'https://cdn.jsdelivr.net/gh/ZanhNguyenVN/phiendich@main/data/official/'];
let NEWS = LS('wxNews') || null, newsBusy = false, newsErr = '';
/* S2 lineups gathered from the official site and public guides, written again in Vietnamese (data/guides.json): shown
   at the top of Đội hình; a new version needs no app update */
const GUIDE_HOSTS = ['https://raw.githubusercontent.com/ZanhNguyenVN/phiendich/main/data/', 'https://cdn.jsdelivr.net/gh/ZanhNguyenVN/phiendich@main/data/'];
let GUIDES = LS('wxGuides') || null, guidesBusy = false;
async function guidesRefresh(force) {
  if (guidesBusy || (!force && GUIDES && Date.now() - GUIDES.t < 3 * 3600e3)) return;
  guidesBusy = true;
  for (const h of GUIDE_HOSTS) {
    try {
      const r = await fetch(h + 'guides.json?t=' + Math.floor(Date.now() / 600e3), {cache: 'no-store'});
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (!d || !Array.isArray(d.lineups)) throw new Error('sai dạng');
      GUIDES = {t: Date.now(), d}; LS('wxGuides', GUIDES); break;
    } catch (e) { /* the box is extra: the lineup tables still show without it */ }
  }
  guidesBusy = false;
  if (st.cat === 'D' && !current() && $('wxView')) draw();
}
function guidesBox() {
  if (!GUIDES || !GUIDES.d) return '';
  const d = GUIDES.d, li = a => `<ul class="nwul">${a.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
  const src = a => a && a.length ? `<p class="wxnote nwsrc">Nguồn: ${a.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(', ')}</p>` : '';
  let h = `<section class="wxbox gdbox"><h3>${esc(d.title || 'Đội hình mới mùa S2')} <em>${dmy(d.at)}</em></h3><p class="wxnote" style="margin:0 0 6px">${esc(d.intro || '')}</p>`;
  for (const g of d.lineups || []) {
    const lords = (g.lord || []).map(n => `<span class="gdlord">${lordImg(n, 'wxhp')}${esc(vn(n))}</span>`).join('');
    h += `<details class="nwnote gdl"><summary><b>${esc(g.n)}</b><small>${esc(g.zh || '')}${(g.tags || []).length ? ' · ' + g.tags.map(esc).join(' · ') : ''}</small><span class="gdhs">${(g.heroes || []).map(n => heroImg(n, 'wxhp')).join('')}${(g.flex || []).length ? `<i>+${g.flex.length}</i>` : ''}</span></summary>`;
    h += `<div class="gdnm">${lords ? `<div class="gdlords"><small>Kỳ thủ</small>${lords}</div>` : ''}<div><small>Tướng</small>${(g.heroes || []).map(n => esc(vn(n))).join(', ')}${(g.flex || []).length ? `; thêm tùy trận: ${g.flex.map(n => esc(vn(n))).join(', ')}` : ''}</div></div>`;
    if (g.code) h += codeBox(g.code, 'Mã đội hình nhập vào game', g.by ? ` · bài của ${esc(g.by)}${g.at ? ', ' + dmy(g.at) : ''}` : '');
    if ((g.how || []).length) h += `<h4 class="luh4">Cách chơi</h4>` + li(g.how);
    if ((g.gear || []).length) h += `<h4 class="luh4">Đồ và thiên phú</h4>` + li(g.gear);
    if ((g.warn || []).length) h += `<h4 class="luh4">Cần lưu ý</h4>` + li(g.warn);
    h += src(g.src) + '</details>';
  }
  const o = d.official;
  if (o && (o.items || []).length) {
    h += `<details class="nwnote gdl"><summary><b>${esc(o.title)}</b><small>Theo trang chính thức của game</small></summary><ul class="nwul gdof">${o.items.map(([l, n, t]) => `<li>${l ? lordImg(l, 'wxhp') : ''}<span><b>${esc(n)}</b> ${esc(t)}</span></li>`).join('')}</ul>${o.note ? `<p class="wxnote">${esc(o.note)}</p>` : ''}${src(o.src)}</details>`;
  }
  const a = d.also;
  if (a && (a.items || []).length) {
    h += `<details class="nwnote gdl"><summary><b>${esc(a.title)}</b><small>${esc(a.note || '')}</small></summary><ul class="nwul gdof">${a.items.map(([l, t, u, c]) => `<li>${l ? lordImg(l, 'wxhp') : ''}<span>${esc(t)}${u ? ` · <a href="${esc(u)}" target="_blank" rel="noopener">xem</a>` : ''}</span>${c ? `<button class="wxlink" data-copy="${esc(c)}" aria-label="Sao chép mã ${esc(c)}">Chép mã</button>` : ''}</li>`).join('')}</ul></details>`;
  }
  return h + '</section>';
}
/* the game's update notes, summed up in Vietnamese by hand (data/official/notes.json): a new note needs no app update */
let NOTES = LS('wxNotes') || null;
async function newsRefresh(force) {
  if (newsBusy || (!force && NEWS && Date.now() - NEWS.t < 3 * 3600e3)) return;
  newsBusy = true; newsErr = '';
  for (const h of NEWS_HOSTS) {
    try {
      const r = await fetch(h + 'changes.json?t=' + Math.floor(Date.now() / 600e3), {cache: 'no-store'});
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (!d || !Array.isArray(d.log)) throw new Error('sai dạng');
      NEWS = {t: Date.now(), d}; LS('wxNews', NEWS); break;
    } catch (e) { newsErr = (e && e.message) || String(e); }
  }
  for (const h of NEWS_HOSTS) {
    try {
      const r = await fetch(h + 'notes.json?t=' + Math.floor(Date.now() / 600e3), {cache: 'no-store'});
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (!d || !Array.isArray(d.notes)) throw new Error('sai dạng');
      NOTES = {t: Date.now(), d}; LS('wxNotes', NOTES); break;
    } catch (e) { /* the notes are extra: the card changes still show without them */ }
  }
  newsBusy = false;
  if (NEWS && NEWS.t > Date.now() - 5e3) newsErr = '';
  if (st.cat === 'N' && $('wxView')) $('wxView').innerHTML = newsView();
}
const NTYPE = {H: 'Tướng', L: 'Kỳ thủ', K: 'Bài kỳ thủ', T: 'Thiên phú', Q: 'Trang bị', E: 'Bài hiệu ứng'};
const NKIND = {new: 'Mới', chg: 'Đổi', gone: 'Bỏ'};
const NFIELD = {n: 'Tên', q: 'Bậc', f: 'Phe', c: 'Giá', d: 'Mô tả', g: 'Cách nhận', skn: 'Tên kỹ năng', skd: 'Kỹ năng', lv: 'Kỹ năng theo cấp', aw: 'Thức tỉnh', kw: 'Từ khoá', hp: 'Máu', pa: 'Công vật lý', ma: 'Công phép', pd: 'Giáp', md: 'Kháng phép', as: 'Tốc đánh', ad: 'Tầm đánh', e0: 'Năng lượng ban đầu', e1: 'Năng lượng tối đa', gp: 'Nhóm', gd: 'Mô tả nhóm', st: 'Loại', et: 'Loại trang bị', op: 'Bậc thiên phú', sg: 'Giai đoạn', sec: 'Các nhánh bài', lord: 'Kỳ thủ'};
const NTEXT = new Set(['d', 'g', 'skd', 'lv', 'aw', 'kw', 'gd']);
const NNUM = new Set(['q', 'c', 'hp', 'pa', 'ma', 'pd', 'md', 'as', 'ad', 'e0', 'e1']);
/* the numbers that moved inside a text, in order: 75 → 60 */
const numMoves = (a, b) => { const x = clean(a).match(/\d+(?:\.\d+)?%?/g) || [], y = clean(b).match(/\d+(?:\.\d+)?%?/g) || []; if (x.length !== y.length) return []; const m = []; x.forEach((v, i) => { if (v !== y[i]) m.push([v, y[i]]); }); return m; };
const upDown = (a, b) => { const p = parseFloat(a), q = parseFloat(b); return isNaN(p) || isNaN(q) || p === q ? '' : q > p ? ' up' : ' dn'; };
function newsItem([t, id, n, kind, x]) {
  const ic = t === 'H' ? heroImg(n) : t === 'L' ? lordImg(n) : itemImg(n), lord = x && (x.lord || x._lord);
  let body = '';
  if (kind === 'chg' && x) {
    for (const [f, v] of Object.entries(x)) {
      if (f === '_lord' || !Array.isArray(v)) continue;
      const [a, b] = v, lb = NFIELD[f] || f;
      if (NNUM.has(f)) body += `<div class="nwf"><span class="lb">${lb}</span><span class="nwn${upDown(a, b)}">${esc(S1(a))} → <b>${esc(S1(b))}</b></span></div>`;
      else if (NTEXT.has(f)) {
        const mv = numMoves(a, b);
        body += `<div class="nwf tx"><span class="lb">${lb}</span>${mv.length && mv.length <= 10 ? `<div class="nwmv">${mv.map(([p, q]) => `<span class="nwn${upDown(p, q)}">${esc(p)} → <b>${esc(q)}</b></span>`).join('')}</div>` : ''}<div class="nwab"><div><small>Trước</small>${a ? tx(a) : '<p class="wxnote">(trống)</p>'}</div><div><small>Nay</small>${b ? tx(b) : '<p class="wxnote">(trống)</p>'}</div></div></div>`;
      } else { const vv = z => S1(z).split(' / ').map(q => vn(q)).join(' / '); body += `<div class="nwf"><span class="lb">${lb}</span><span>${esc(vv(a) || '(trống)')} → <b>${esc(vv(b) || '(trống)')}</b></span></div>`; }
    }
  }
  return `<div class="nwi ${kind}"><button class="nwh" ${pickOf(n)}>${ic}<span class="nm"><b>${esc(vn(n))}</b><small>${NTYPE[t] || t}${lord ? ' của ' + esc(vn(lord)) : ''}</small></span><span class="nwk ${kind}">${NKIND[kind] || kind}</span></button>${body}</div>`;
}
const S1 = v => v == null ? '' : String(v);
const dmy = s => { const [y, m, d] = String(s).split('-'); return `${d}/${m}/${y}`; };
function newsView() {
  let h = `<div class="wxd"><div class="wxd-hd"><h2 id="wxTitle">Mới cập nhật</h2><div class="wxd-meta">Những gì game vừa chỉnh trong dữ liệu chính thức: tướng, kỳ thủ, thiên phú, trang bị, bài hiệu ứng. Kiểm tra 2 lần mỗi ngày${NEWS && NEWS.d.since ? `, bắt đầu từ ${dmy(NEWS.d.since)}` : ''}.</div></div>`;
  if (!NEWS) return h + (newsBusy ? '<div class="wxempty"><span class="wxspin"></span> Đang tải…</div>' : `<div class="wxempty">Chưa tải được danh sách thay đổi${newsErr ? ' (' + esc(newsErr) + ')' : ''}. Cần mạng.<br><button class="wxlink" data-newsre>Thử lại</button></div>`) + '</div>';
  const NL = (NOTES && NOTES.d.notes) || [];
  if (NL.length) {
    h += `<section class="wxbox nwnotes"><h3>Thông báo cập nhật của game</h3><p class="wxnote" style="margin:0 0 8px">Tóm tắt bằng tiếng Việt từ thông báo chính thức, bấm để mở. Nguồn ghi ở cuối mỗi mục.</p>`;
    NL.forEach((n, i) => {
      h += `<details class="nwnote"${i ? '' : ' open'}><summary><b>${esc(n.title)}</b><small>${dmy(n.at)}${n.sub ? ' · ' + esc(n.sub) : ''}</small></summary>`;
      for (const [g, items] of n.groups || []) h += `<h4 class="luh4">${esc(g)}</h4><ul class="nwul">${(items || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
      if (n.src && n.src.length) h += `<p class="wxnote nwsrc">Nguồn: ${n.src.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(', ')}</p>`;
      h += '</details>';
    });
    h += '</section><h3 class="nwh3">Thẻ bài đổi trong dữ liệu chính thức</h3>';
  }
  const L = NEWS.d.log || [];
  if (!L.length) h += `<div class="wxempty">Chưa có thay đổi nào kể từ ${dmy(NEWS.d.since)}. Khi game chỉnh thẻ nào, thẻ đó sẽ hiện ở đây kèm số cũ và số mới.</div>`;
  for (const e of L) {
    const cnt = {}; e.x.forEach(i => { cnt[i[3]] = (cnt[i[3]] || 0) + 1; });
    const groups = {}; e.x.forEach(i => (groups[i[0]] = groups[i[0]] || []).push(i));
    h += `<section class="nwday"><h3>${dmy(e.at)}<small>${['new', 'chg', 'gone'].filter(k => cnt[k]).map(k => `${cnt[k]} ${NKIND[k].toLowerCase()}`).join(' · ')}</small></h3>`;
    for (const t of ['H', 'L', 'K', 'T', 'Q', 'E']) if (groups[t]) h += `<h4 class="luh4">${NTYPE[t]} (${groups[t].length})</h4>` + groups[t].map(newsItem).join('');
    h += '</section>';
  }
  h += `<p class="wxnote">Skin không có trong dữ liệu chính thức của thẻ bài nên chưa theo dõi được ở đây. Phần chữ chưa có bản dịch sẵn sẽ được dịch máy và ghi chú "dịch máy".${NEWS.t ? ` Tải lúc ${new Date(NEWS.t).toLocaleString('vi-VN')}.` : ''} <button class="wxlink" data-newsre>Tải lại</button></p>`;
  return h + '</div>';
}
/* ---------- Cuồng triều kim cương (钻石狂潮): the diamond auction mode ----------
   The rules are gathered from the game's update notes and public guides (sources listed at the end of the page),
   written again in Vietnamese. The prize split 50/30/20 and the diamond ranges per room are what the guides give;
   special events can change them. The cards a player unlocks through this mode come from the official card data. */
const DZ_ROOMS = [['std', 'Phòng Thường', 100, 500], ['eli', 'Phòng Tinh anh', 1000, 5000], ['mas', 'Phòng Đại sư', 4000, 20000]];
const dzn = v => Math.round(v).toLocaleString('vi-VN');
const dzState = () => Object.assign({room: 'std', b: 500, r: 400, p: 900, x: 0, s1: 50, s2: 30, s3: 20}, LS('wxDz') || {});
function dzView() {
  const z = dzState();
  const li = a => `<ul class="dzul">${a.map(t => `<li>${t}</li>`).join('')}</ul>`;
  const num = (k, label, v, hint) => `<label class="dzf"><span>${label}</span><input type="number" inputmode="numeric" min="0" step="1" data-dz="${k}" value="${esc(v)}">${hint ? `<small>${hint}</small>` : ''}</label>`;
  let h = `<div class="wxd"><div class="wxd-hd"><h2 id="wxTitle">Cuồng triều kim cương</h2><div class="wxd-meta">钻石狂潮: chế độ đấu giá bằng kim cương. Luật chơi gom từ thông báo cập nhật của game và các trang hướng dẫn, nguồn ở cuối trang. Số liệu có thể đổi theo bản cập nhật, nên xem thêm thông báo trong game.</div></div>`;
  h += `<div class="wxsum dzsum"><div class="wxsm"><b>6</b><span>người mỗi trận</span></div><div class="wxsm"><b>8</b><span>lượt đấu giá</span></div><div class="wxsm"><b>Top 3</b><span>chia quỹ thưởng</span></div><div class="wxsm"><b>999+</b><span>cấp tướng, tối đa 9999</span></div><div class="wxsm"><b>25%</b><span>quỹ để vào lại, 2 lần</span></div><div class="wxsm"><b>3</b><span>phòng theo số kim cương</span></div></div>`;
  h += `<section class="wxbox"><h3>Chơi thế nào</h3>` + li([
    'Không có cửa hàng, không có năng lượng, không có thiên phú lên cấp. Muốn mạnh thì đấu giá, mọi thứ đều trả bằng kim cương.',
    'Kỳ thủ chỉ để làm hình: kỹ năng, bí kỹ và thiên phú riêng của kỳ thủ không có tác dụng.',
    'Mỗi vòng đánh xong có một lượt đấu giá, cả trận 8 lượt. Món đấu giá gồm tướng nhiều sao, trang bị đặc biệt, túi hiệu ứng (锦囊) và các món tăng cấp lớn.',
    'Tướng lên cấp rất nhanh: 999 cấp mới là bắt đầu, cao nhất tới 9999 cấp, nên trận thường được quyết bằng chênh lệch cấp.',
    'Từ sau vòng 2 mới được rời trận (bản cập nhật 26/5 đổi từ sau vòng 1).'
  ]) + `</section>`;
  h += `<section class="wxbox"><h3>Ba phòng</h3><p class="wxnote">Phòng càng cao thì mang vào càng nhiều kim cương, lời lỗ càng lớn. Tỉ lệ lời lỗ thì như nhau ở cả ba phòng. Người mới nên bắt đầu ở Phòng Thường.</p><div class="dztb dz4" role="table"><div role="row" class="hd"><span role="columnheader">Phòng</span><span role="columnheader">Mang vào</span><span role="columnheader">Mặc định</span><span role="columnheader">Thắng 1 vòng (Đấu kim cương)</span></div>${DZ_ROOMS.map(([, n, a, b], i) => `<div role="row"><span role="cell">${n.replace('Phòng ', '')}</span><span role="cell">${dzn(a)} – ${dzn(b)}</span><span role="cell">${dzn(b)}</span><span role="cell">+${dzn([25, 250, 2500][i])}</span></div>`).join('')}</div></section>`;
  const steps = [['Trước trận', 'Chọn phòng và số kim cương mang vào. Số này là vốn của ông trong trận.'], ['Đầu trận', 'Mua 1 trong 3 đội dựng sẵn (khoảng 15 kim cương) hoặc trả 6 để đổi cả 3. Gặp sự kiện Đấu giá đội hình đầu trận thì phải đấu giá đội.'], ['Vòng 1 – 8', 'Mỗi vòng đánh xong là một lượt đấu giá: tướng nhiều sao, trang bị đặc biệt, túi hiệu ứng, món tăng cấp.'], ['Sau vòng 2', 'Được rời trận, mang theo số kim cương chưa tiêu. Phần đã tiêu vẫn nằm trong quỹ.'], ['Bị loại', 'Trả 25% quỹ hiện tại để vào lại, mỗi trận tối đa 2 lần.'], ['Cuối trận', 'Top 3 chia quỹ: 50%, 30%, 20%. Ai cũng nhận lại số chưa tiêu.']];
  h += `<section class="wxbox"><h3>Diễn biến một trận</h3><div class="dzsteps">${steps.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div></section>`;
  h += `<section class="wxbox"><h3>Đầu trận: chọn bộ bài</h3>` + li([
    'Máy đưa 3 đội hình dựng sẵn, mỗi đội đã có các lá tướng chính và bài hiệu ứng đi kèm. Mua một đội khoảng 15 kim cương; không ưng thì 6 kim cương đổi cả 3. Giá mỗi đội có thể lên xuống theo độ mạnh của nó.',
    'Chọn bộ nào thì đi theo bộ đó cả trận, giữa chừng không đổi hướng được như ở Vạn Tượng Đại Tái.',
    'Có khoảng 73 bộ, chia làm 5 loại: theo phe (không phe và 6 phe), Nghịch thiên cải mệnh (khoảng 24 biến thể tướng), Khế ước, Thảo căn cuồng triều (草根狂潮) và Đoạt Lấy.',
    'Khi gặp sự kiện "Đấu giá đội hình đầu trận" thì đội đầu trận không phát ngẫu nhiên nữa mà phải đấu giá ngay trong trận.'
  ]) + `<p class="wxnote" style="margin:8px 0 0">Danh sách lá trong từng bộ không có trong dữ liệu chính thức mà app dùng, nên chưa đưa vào.</p></section>`;
  h += `<section class="wxbox"><h3>Đấu giá</h3>` + li([
    'Ai trả cao nhất thì được, kim cương trả đi bị trừ.',
    'Thua thì không mất kim cương. Món mình không chọn trả giá thì cũng không tự có.',
    'Hai người trả bằng giá nhau thì người ra giá trước được.'
  ]) + `</section>`;
  h += `<section class="wxbox"><h3>Quỹ thưởng và chia tiền</h3>` + li([
    'Mọi kim cương cả bàn tiêu (mua đội, đấu giá, tiền vào lại) đều dồn vào quỹ thưởng của trận.',
    'Thường thì hạng 1 lấy 50% quỹ, hạng 2 lấy 30%, hạng 3 lấy 20%. Hạng 4, 5, 6 không được chia gì (xem bảng dưới).',
    'Cuối trận ông nhận lại số kim cương chưa tiêu, cộng phần chia quỹ nếu vào top 3. Phần đã tiêu thì mất, rời trận sớm cũng không lấy lại được.',
    'Hạng cao chưa chắc lời: lời hay lỗ là do mình tiêu bao nhiêu so với phần được chia.'
  ]) + `<div class="dztb dz3" role="table" style="margin-top:12px"><div role="row" class="hd"><span role="columnheader">Hạng</span><span role="columnheader">Phần quỹ</span><span role="columnheader">Nhận về cuối trận</span></div>${[['1', '50%', 'số chưa tiêu + 50% quỹ'], ['2', '30%', 'số chưa tiêu + 30% quỹ'], ['3', '20%', 'số chưa tiêu + 20% quỹ'], ['4, 5, 6', 'không có', 'chỉ số chưa tiêu']].map(r => `<div role="row">${r.map(c => `<span role="cell">${c}</span>`).join('')}</div>`).join('')}</div><p class="wxnote" style="margin:8px 0 0">Lời / lỗ = nhận về − số mang vào. Muốn hòa vốn ở một hạng thì số còn lại phải ít nhất bằng: mang vào − quỹ × phần quỹ của hạng đó.</p></section>`;
  h += `<section class="wxbox"><h3>Bị loại thì sao</h3>` + li([
    'Bị loại thì trả 25% quỹ hiện tại để vào lại, mỗi trận tối đa 2 lần. Tiền vào lại cũng dồn vào quỹ.',
    'Tính nhanh (khi quỹ không lớn thêm): vào lại rồi về hạng 1 thì lời thêm 37,5% quỹ, hạng 2 lời 12,5%, hạng 3 chỉ hòa. Nên chỉ vào lại khi thấy mình chắc lên được top 2.'
  ]) + `</section>`;
  const EV = [['Đấu kim cương', '钻石决斗', 'Thắng một vòng là lấy kim cương của đối thủ: +25 (Thường), +250 (Tinh anh), +2.500 (Đại sư). Đội mạnh đầu trận thắng liên tục thì lời lớn.'], ['Đấu giá đội hình đầu trận', '初始阵容拍卖', 'Đội đầu trận không phát ngẫu nhiên mà phải đấu giá ngay trong trận: ra giá theo số kim cương mình có, ý đồ đối thủ và độ hiếm của đội.'], ['Kỳ hóa khả cư', '奇货可居', 'Có trong game; các trang hướng dẫn chưa ghi rõ tác dụng. Đọc thông báo đầu trận.'], ['Bĩ cực thái lai', '否极泰来', 'Có trong game; tên gợi ý cơ hội lật kèo cho người đang thua, chưa có nguồn ghi rõ tác dụng.']];
  h += `<section class="wxbox"><h3>Sự kiện đặc biệt</h3><p class="wxnote">Mỗi trận có thể ra một sự kiện chung cho cả bàn, khoảng 10 loại. Sự kiện có thể đổi luật và đổi tỉ lệ chia quỹ: có cái cho hạng 1 ăn nhiều hơn, có cái cho người đứng cuối cơ hội lật kèo. Đầu trận game có báo trước, nên đọc kỹ.</p><div class="dzev">${EV.map(([a, z, b]) => `<div><b>${a}<small lang="zh">${z}</small></b><span>${b}</span></div>`).join('')}</div></section>`;
  h += `<section class="wxbox"><h3>Phần thưởng mùa</h3><p class="wxnote" style="margin:0">Chế độ này có phần thưởng mùa riêng, không chung với bậc xếp hạng. Phần thưởng mở theo tổng kim cương lời được qua các trận, trong đó có phiếu giảm giá kim cương. Lỗ một trận, chơi nhiều trận thì phần thưởng mùa bù lại được phần nào.</p></section>`;
  const room = DZ_ROOMS.find(r => r[0] === z.room) || DZ_ROOMS[0];
  h += `<section class="wxbox" id="dzCalcBox"><h3>Tính lời lỗ</h3><p class="wxnote">Nhập số kim cương của ông lúc đang đánh. App tính mỗi hạng nhận về bao nhiêu, lời lỗ bao nhiêu, và phải còn lại ít nhất bao nhiêu mới không lỗ.</p>
    <label class="dzf"><span>Phòng</span><select data-dz="room">${DZ_ROOMS.map(([k, n, a, b]) => `<option value="${k}"${k === z.room ? ' selected' : ''}>${n} (${dzn(a)} – ${dzn(b)})</option>`).join('')}</select></label>
    <div class="dzgrid">${num('b', 'Mang vào', z.b, `từ ${dzn(room[2])} đến ${dzn(room[3])}`)}${num('r', 'Còn lại', z.r, 'chưa tiêu')}${num('p', 'Quỹ thưởng hiện tại', z.p, 'cả bàn đã tiêu')}${num('x', 'Định trả thêm', z.x, 'cho một món đấu giá')}</div>
    <details class="dzmore"><summary>Tỉ lệ chia quỹ (đổi khi có sự kiện)</summary><div class="dzgrid">${num('s1', 'Hạng 1 (%)', z.s1)}${num('s2', 'Hạng 2 (%)', z.s2)}${num('s3', 'Hạng 3 (%)', z.s3)}</div></details>
    <div id="dzOut" role="status" aria-live="polite"></div></section>`;
  h += `<section class="wxbox"><h3>Mẹo</h3>` + li([
    'Hạng 4, 5, 6 nhận về như nhau. Khi thấy không còn đường vào top 3 thì đừng tiêu thêm: kim cương nào trả nữa cũng là mất.',
    'Đang ở top 3 thì trả thêm không đắt như mình tưởng: một phần kim cương trả đi quay lại qua quỹ. Ví dụ ở hạng 1, trả 100 thật ra chỉ mất 50. Ô "Định trả thêm" ở trên tính sẵn cho ông.',
    'Hạng 3 khó lời nhất: phần được chia ít nên phải giữ lại nhiều kim cương mới không lỗ.',
    'Đẩy giá những món đối thủ cần mà mình không cần để họ hao kim cương, nhưng nhớ ra giá trước thắng khi bằng giá.',
    'Có sự kiện Đấu kim cương thì đội mạnh đầu trận rất đáng tiền, vì mỗi vòng thắng đều ăn kim cương của đối thủ.',
    'Mới chơi thì vào Phòng Thường cho quen luật, đỡ lỗ nặng.'
  ]) + `</section>`;
  // cards this mode unlocks, from the official data
  if (D) {
    const un = ['E', 'T', 'Q'].flatMap(k => (D[k] || []).filter(c => /钻石狂潮/.test(clean(c.gd || ''))).map(c => [c, k]));
    if (un.length) {
      const pts = [...new Set(un.map(([c]) => (clean(c.gd).match(/钻石狂潮达到(\d+)分/) || [])[1]).filter(Boolean))].map(Number).sort((a, b) => a - b);
      h += `<section class="wxbox"><h3>Thẻ mở khóa nhờ chế độ này <em>${un.length}</em></h3><p class="wxnote">Theo dữ liệu chính thức: đạt ${pts.map(dzn).join(' hoặc ')} điểm ở Cuồng Triều Kim Cương là mở được các thẻ này (hoặc đạt điểm tương ứng ở Vạn Tượng Đại Tái, Đỉnh Phong Thí Luyện). Chạm vào thẻ để xem chi tiết.</p><div class="wxpk-grid">${un.map(([c, k]) => ptile(c, k, false)).join('')}</div></section>`;
    }
  }
  h += `<section class="wxbox dzsrc"><h3>Nguồn</h3><p class="wxnote" style="margin:0">Thông báo cập nhật ngày 26/5 của Vương Giả Vạn Tượng Kỳ (đăng trên TapTap, 4399, 旅法师营地): sự kiện Đấu kim cương, Đấu giá đội hình đầu trận, rời trận từ sau vòng 2. Hướng dẫn chế độ trên 3DM手游, PP助手, 豌豆荚, 交易猫, 雷电模拟器: luật chơi, 8 lượt đấu giá, cấp 999–9999, chia quỹ 50/30/20, phần thưởng mùa. 万象棋谱 (知乎, whatsyour.fun): mức mang vào từng phòng, cách tính lời lỗ, luật đấu giá, các loại bộ bài. 万象棋知识站 (wzwxq.com): vào lại bằng 25% quỹ, quỹ gồm những khoản nào. Các con số trên là theo những nguồn này, game không công bố bảng số đầy đủ.</p></section>`;
  return h + '</div>';
}
function dzCalc() {
  const out = $('dzOut'); if (!out) return;
  const z = dzState(), b = +z.b || 0, r = +z.r || 0, p = +z.p || 0, x = +z.x || 0;
  const sh = [+z.s1 || 0, +z.s2 || 0, +z.s3 || 0].map(v => v / 100);
  const sign = v => Math.round(v) === 0 ? 'hòa' : (v > 0 ? '+' : '−') + dzn(Math.abs(v));
  const cls = v => v > 0 ? 'up' : v < 0 ? 'dn' : '';
  const rows = sh.map((s, i) => { const got = r + p * s, pl = got - b; return [`Hạng ${i + 1}`, got, pl, b - p * s]; }).concat([['Hạng 4–6', r, r - b, null]]);
  let h = `<div class="dztb dzres" role="table"><div role="row" class="hd"><span role="columnheader">Về</span><span role="columnheader">Nhận về</span><span role="columnheader">Lời / lỗ</span><span role="columnheader">Còn lại ít nhất</span></div>`;
  h += rows.map(([n, got, pl, be]) => `<div role="row"><span role="cell">${n}</span><span role="cell">${dzn(got)}</span><span role="cell" class="${cls(pl)}">${sign(pl)}${b ? ` <small>(${sign(Math.round(pl / b * 100))}%)</small>` : ''}</span><span role="cell">${be == null ? 'không có' : be <= 0 ? 'không lỗ' : dzn(be)}</span></div>`).join('') + '</div>';
  if (r > b) h += `<p class="wxnote dzwarn">Số còn lại lớn hơn số mang vào: kiểm tra lại hai ô này.</p>`;
  if (x > 0) {
    const c = sh.map((s, i) => `hạng ${i + 1} mất ${dzn(x * (1 - s))}`).join(', ');
    h += `<p class="wxnote">Trả thêm ${dzn(x)} kim cương: nếu về ${c}; về hạng 4–6 thì mất đủ ${dzn(x)}.</p>`;
  }
  if (p > 0) {
    const fee = p * 0.25, gain = sh.map(s => (p + fee) * s - fee);
    h += `<p class="wxnote">Nếu bị loại: vào lại tốn ${dzn(fee)} kim cương. So với không vào lại, về hạng 1 lời thêm ${sign(gain[0])}, hạng 2 ${sign(gain[1])}, hạng 3 ${sign(gain[2])}, hạng 4–6 mất ${dzn(fee)}.</p>`;
  }
  out.innerHTML = h;
}
/* ---------- Mẹo: tips players send in, published by the owner ----------
   data/tips.json in the app's GitHub repository, downloaded like the change list (every 3 hours at most). A tip is
   sent with a GitHub form ("Gửi mẹo"); a job puts it in the file once the owner approves it (tools/tips/apply.mjs). */
const TIPS_HOSTS = ['https://raw.githubusercontent.com/ZanhNguyenVN/phiendich/main/data/', 'https://cdn.jsdelivr.net/gh/ZanhNguyenVN/phiendich@main/data/'];
const TIP_FORM = 'https://github.com/ZanhNguyenVN/phiendich/issues/new?template=meo.yml';
let TIPS = LS('wxTips') || null, tipsBusy = false, tipsErr = '', tipTag = '', tipQ = '';
async function tipsRefresh(force) {
  if (tipsBusy || (!force && TIPS && Date.now() - TIPS.t < 3 * 3600e3)) return;
  tipsBusy = true; tipsErr = '';
  for (const h of TIPS_HOSTS) {
    try {
      const r = await fetch(h + 'tips.json?t=' + Math.floor(Date.now() / 600e3), {cache: 'no-store'});
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (!d || !Array.isArray(d.tips)) throw new Error('sai dạng');
      TIPS = {t: Date.now(), d}; LS('wxTips', TIPS); tipsErr = ''; break;
    } catch (e) { tipsErr = (e && e.message) || String(e); }
  }
  tipsBusy = false;
  if (st.cat === 'M' && $('wxView')) $('wxView').innerHTML = tipsView();
}
function tipsView() {
  let h = `<div class="wxd"><div class="wxd-hd"><h2 id="wxTitle">Mẹo</h2><div class="wxd-meta">Mẹo chơi do người dùng app gửi, được duyệt rồi mới hiện. App tự tải mẹo mới vài giờ một lần.</div></div>`;
  h += `<div class="tipsend"><a class="btn btnj" href="${TIP_FORM}" target="_blank" rel="noopener">Gửi mẹo của bạn</a><p class="wxnote">Mở trang gửi mẹo trên GitHub (cần tài khoản GitHub miễn phí). Mẹo được duyệt xong sẽ tự hiện ở đây cho mọi người.</p></div>`;
  if (!TIPS) return h + (tipsBusy ? '<div class="wxempty"><span class="wxspin"></span> Đang tải mẹo…</div>' : `<div class="wxempty">Chưa tải được mẹo${tipsErr ? ' (' + esc(tipsErr) + ')' : ''}. Cần mạng.<br><button class="wxlink" data-tipsre>Thử lại</button></div>`) + '</div>';
  const all = TIPS.d.tips || [], tags = [...new Set(all.map(t => t.tag).filter(Boolean))];
  if (tipTag && !tags.includes(tipTag)) tipTag = '';
  h += `<div class="lufl2 tiptags"><span>Chủ đề</span><div class="lufc" role="group">${[['', 'Tất cả']].concat(tags.map(t => [t, t])).map(([v, n]) => `<button data-tiptag="${esc(v)}" aria-pressed="${v === tipTag}">${esc(n)} <small>${v ? all.filter(t => t.tag === v).length : all.length}</small></button>`).join('')}</div></div>`;
  h += `<label class="rkq"><input type="search" data-tipq placeholder="Tìm trong mẹo" aria-label="Tìm trong mẹo" value="${esc(tipQ)}"></label>`;
  const list = all.filter(t => !tipTag || t.tag === tipTag);
  h += list.length ? `<div class="tips">${list.map(t => `<article class="tip" data-q="${esc(t.title + ' ' + t.body + ' ' + t.tag)}"${tipQ && !qHit(t.title + ' ' + t.body + ' ' + t.tag, tipQ) ? ' hidden' : ''}><div class="tip-h"><span class="tiptag">${esc(t.tag || 'Chung')}</span><time>${esc(dmy(t.at))}</time></div><h3>${esc(t.title)}</h3><p>${esc(t.body).replace(/\n/g, '<br>')}</p><div class="tip-by">${esc(t.by || '')}</div></article>`).join('')}</div>` : '<div class="wxempty">Chưa có mẹo nào ở chủ đề này.</div>';
  h += `<p class="wxnote" style="margin-top:12px">${all.length} mẹo${TIPS.t ? ` · tải lúc ${new Date(TIPS.t).toLocaleString('vi-VN')}` : ''} · <button class="wxlink" data-tipsre>Tải lại</button></p>`;
  return h + '</div>';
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
const hkey = h => h.map(x => x[0]).sort().join('+');
const FACZ = ['建木', '河洛', '逐鹿', '日落海', '三分之地', '大河流域'];
/* every detail a lineup can carry; a lineup read only from a list has none of them */
const DETF = ['u', 'k', 'vr', 'hs', 'se', 'eq', 'lv', 'au', 'sk', 'tal', 'eff', 'ic', 'bd'];
const topHero = h => h.reduce((x, y) => y[1] > x[1] ? y : x, h[0])[0];
const luFill = o => { DETF.forEach(k => { if (!Array.isArray(o[k])) o[k] = []; }); if (!o.carry) o.carry = topHero(o.h); if (o.form && !Array.isArray(o.form.h)) o.form.h = Object.entries(o.form.h); return o; };
let BYKEY = {};
function luBuild() {
LU.KL = LU.KL || {}; LU.DT = LU.DT || {}; LU.K = LU.K || {}; LU.VN = LU.VN || {}; LU.HS = LU.HS || {}; LU.KN = LU.KN || {}; LU.CODES = LU.CODES || [];
LU.L.forEach((o, i) => { o.id = i; o.key = hkey(o.h); o.ks = o.ks || (o.k || []).slice(0, 3).map(k => [k[0], k[2]]); luFill(o); });
BYKEY = {}; LU.L.forEach(o => { if (!BYKEY[o.key]) BYKEY[o.key] = o; });
/* E: every lineup DataWXQ lists for each lord on its own (numbers are for that lord only) */
LU.E = [];
Object.entries(LU.KL).forEach(([lord, arr]) => arr.forEach(e => {
  const [t, g, v, pick, top3, top1, avg, hs, code] = e;
  const h = hs.split(',').map(x => { const i = x.lastIndexOf(':'); return [x.slice(0, i), +x.slice(i + 1)]; });
  const first = t.split(' · ')[0];
  LU.E.push({id: 'e' + LU.E.length, t, g, v, pick, top3, top1, avg, h, by: lord, ks: [[lord, 100]], code: code || '', key: hkey(h), fx: FACZ.includes(first) ? first : ''});
}));
LU.E.forEach(o => {
  const d = LU.DT[o.key], b = BYKEY[o.key], src = d || b;
  o.base = b ? b.id : null;
  if (src) { DETF.concat(['carry', 'cs', 'form']).forEach(k => { if (k !== 'k') o[k] = src[k]; }); o.detBy = d ? d.lord : ''; }
  else o.detBy = null;
  luFill(o);
  o.k = LU.E.filter(x => x.key === o.key).sort((x, y) => y.g - x.g).map(x => [x.by, x.g, x.pick, x.avg, x.top1, x.top3, null, x.id]);
});
/* the per-lord page of a popular lineup links to that lord's own numbers */
LU.L.forEach(o => o.k.forEach(k => { const e = LU.E.find(x => x.key === o.key && x.by === k[0]); k[7] = e ? e.id : null; }));
}
luBuild();
/* newer numbers without a new APK: data/lineups.json in the app's GitHub repository, checked at most every 6 hours, kept in the Cache API */
const LU_HOSTS = ['https://raw.githubusercontent.com/ZanhNguyenVN/phiendich/main/data/', 'https://cdn.jsdelivr.net/gh/ZanhNguyenVN/phiendich@main/data/'];
const luRev = d => (d && (d.rev || d.at)) || '';
const luOk = d => d && typeof d.at === 'string' && Array.isArray(d.L) && d.L.length >= 5 && d.K && d.KL && d.DT;
let luNew = '';
async function luCache(text) { try { const c = await caches.open('pd-lu'); if (text) { await c.put('/lu/lineups.json', new Response(text, {headers: {'Content-Type': 'application/json'}})); return null; } const r = await c.match('/lu/lineups.json'); return r ? await r.json() : null; } catch (e) { return null; } }
function luSwap(d) {
  const cur = st.cur.D, o = cur != null && cur !== 'all' ? luById(cur) : null, keep = o ? [o.key, o.by || ''] : null;
  Object.keys(LU).forEach(k => delete LU[k]); Object.assign(LU, d); luBuild(); luSel = null; luMore = 24;
  if (keep) { const n = keep[1] ? LU.E.find(x => x.key === keep[0] && x.by === keep[1]) : LU.L.find(x => x.key === keep[0]); st.cur.D = n ? n.id : 'all'; }
  if (D && (st.cat === 'D' || st.cat === 'L' || st.cat === 'H')) draw();
}
async function luRefresh() {
  const c = await luCache(); if (luOk(c) && luRev(c) > luRev(LU)) luSwap(c);
  if (Date.now() - (LS('wxLUchk') || 0) < 6 * 3600e3) return;
  for (const base of LU_HOSTS) {
    try {
      const v = await (await fetch(base + 'lineups-ver.json?t=' + Date.now(), {cache: 'no-store'})).json();
      LS('wxLUchk', Date.now());
      if (!v || !luRev(v) || luRev(v) <= luRev(LU)) return;
      const txt = await (await fetch(base + 'lineups.json?v=' + encodeURIComponent(luRev(v)), {cache: 'no-store'})).text(), d = JSON.parse(txt);
      if (!luOk(d) || luRev(d) <= luRev(LU)) return;
      await luCache(txt); luNew = d.at; luSwap(d); console.log('PD-WXQ lineups updated ' + d.at);
      return;
    } catch (e) { console.log('PD-WXQ lineups check failed at ' + base + ': ' + ((e && e.message) || e)); }
  }
}
const luById = id => typeof id === 'string' && id[0] === 'e' ? LU.E[+id.slice(1)] : LU.L[id];
const vn = zh => { if (!zh) return ''; if (LU.VN[zh]) return LU.VN[zh]; const m = /^(.+)同名卡$/.exec(zh); return m ? 'Thẻ trùng tên ' + viName(m[1]) : viName(zh); };
const nf = (x, d = 1) => x == null || isNaN(x) ? '—' : Number(x).toFixed(d).replace('.', ',');
const pc = x => nf(x) + '%';
const nt = x => x == null ? '—' : Number(x).toLocaleString('vi-VN');
const luParts = o => o.t.split(' · ');
const luShort = o => luParts(o).filter(p => p !== o.fx).map(vn).join(' · ');
const luName = o => luParts(o).map(vn).join(' · ');
let HN = {}, NM = {};
function luIndex() {
  HN = {}; NM = {};
  /* a name can appear twice (a hero and a summoned or event copy): keep the one that has a picture */
  D.H.forEach(h => { if (!HN[h.n] || (!(HN[h.n].th || HN[h.n].av) && (h.th || h.av))) HN[h.n] = h; });
  const put = (n, cat, id, th, im) => { if (n && (!NM[n] || (!NM[n].th && th))) NM[n] = {cat, id, th: th || im || '', im: im || ''}; };
  D.H.forEach(h => put(h.n, 'H', h.i, h.th || h.av, h.im));
  D.T.forEach(c => put(c.n, 'T', c.i, c.th, c.im));
  D.E.forEach(c => put(c.n, 'E', c.i, c.th, c.im));
  D.Q.forEach(c => put(c.n, 'Q', c.i, c.th, c.im));
  D.L.forEach(l => { put(l.n, 'L', l.i, l.av || l.ic); l.sec.forEach(s => s.c.forEach(c => { put(c.n, 'L', l.i, c.th); (c.pvc || []).forEach(p => put(p.n, 'L', l.i, p.th)); })); });
}
const lordOf = n => D.L.find(l => l.n === n);
const letter = (n, cls) => `<span class="${cls} none" title="${esc(vn(n))}">${esc(vn(n).slice(0, 1))}</span>`;
const pic = (srcs, n, cls) => { const s = [...new Set(srcs.filter(Boolean))]; return s.length ? IMG(s[0], vn(n), cls, s[1] || '') : letter(n, cls); };
const heroImg = (n, cls = 'wxhp') => { const h = HN[n]; return h ? pic([h.th, h.av, h.im], n, cls) : letter(n, cls); };
const lordImg = (n, cls = 'wxhp') => { const l = lordOf(n); return l ? pic([l.av, l.ic, l.po], n, cls) : letter(n, cls); };
const nmOf = n => NM[n] || NM[(/^(.+)同名卡$/.exec(n) || [])[1]];
const pickOf = n => { const x = nmOf(n); return x ? `data-pick="${x.cat}:${x.id}"` : 'disabled'; };
const thOf = n => { const x = nmOf(n); return x ? x.th : ''; };
const itemImg = (n, cls = 'wic') => { const x = nmOf(n); return x ? pic([x.th, x.im], n, cls) : letter(n, cls); };
const heroQ = n => (HN[n] || {}).q || 1;
const heroFac = n => (HN[n] || {}).f || '';
const noteHtml = s => esc(s).replace(/\[\[([^\]]+)\]\]/g, (m, zh) => `<b class="kwl">${esc(vn(zh))}</b>`).replace(/\{\{([^}]+)\}\}/g, (m, zh) => esc(vn(zh)));

/* metrics: avg is better when lower; bars for avg show how far below the 4.5 a lobby of 8 averages */
const MET = {pick: ['Tỉ lệ chọn', 'Chọn', 'Phần trăm số trận dùng đội hình này'], avg: ['Hạng TB', 'Hạng', 'Hạng trung bình trong trận 8 người, càng nhỏ càng tốt'], top3: ['Top 3', 'Top 3', 'Tỉ lệ vào top 3'], top1: ['Top 1', 'Top 1', 'Tỉ lệ về nhất'], g: ['Số trận', 'Trận', 'Số trận kỳ thủ hàng đầu đã chơi đội hình này']};
const metTxt = (o, m) => m === 'avg' ? nf(o.avg, 2) : m === 'g' ? nt(o.g) : pc(o[m]);
const better = (a, b, m) => m === 'avg' ? a.avg - b.avg : b[m] - a[m];
const luPeers = o => o.by ? LU.E.filter(x => x.by === o.by) : LU.L;
const rankIn = (o, m) => luPeers(o).slice().sort((a, b) => better(a, b, m)).indexOf(o) + 1;
const barW = (v, m, max) => m === 'avg' ? Math.max(0, Math.min(1, (4.5 - v) / 2.5)) : Math.max(0, Math.min(1, v / max));
const luMet = () => (FL('D').m && MET[FL('D').m]) ? FL('D').m : 'pick';
/* which lineups: the most played ones (all lords), every lineup (those plus the ones DataWXQ lists only per lord), or one lord's own list */
const luMin = () => +FL('D').n || 100;
const luScope = () => { const f = FL('D'); return f.k && LU.K[f.k] ? 'k' : f.s === 'all' ? 'all' : 'top'; };
const luHs = () => (FL('D').hs || []).filter(n => typeof n === 'string');
function luBase() {
  const f = FL('D'), sc = luScope();
  return sc === 'k' ? LU.E.filter(o => o.by === f.k) : sc === 'all' ? LU.L.concat(LU.E.filter(o => o.base == null && o.g >= luMin())) : LU.L.slice();
}
function luList(q = '') {
  const f = FL('D'), m = luMet(), hs = luHs();
  let l = luBase();
  if (f.a) l = l.filter(o => (o.fx || 'none') === f.a);
  if (hs.length) l = l.filter(o => hs.every(n => o.h.some(h => h[0] === n)));
  if (f.b) l = l.filter(o => !o.h.some(h => heroFac(h[0]) === f.b));
  l.sort((a, b) => better(a, b, m) || b.g - a.g);
  if (q) { const nq = norm(q); l = l.filter(o => norm([o.t, luName(o), o.by ? o.by + ' ' + vn(o.by) : '', ...o.h.map(h => h[0] + ' ' + vn(h[0])), ...o.k.map(k => k[0] + ' ' + vn(k[0]))].join(' ')).includes(nq)); }
  return l;
}
const facOpts = () => [['', 'Mọi phe'], ...FACS.filter(x => LU.L.some(o => o.fx === x) || LU.E.some(o => o.fx === x)).map(x => [x, viName(x)]), ['none', 'Không theo phe']];
const banOpts = () => [['', 'Không cấm phe'], ...FACS.filter(x => x !== '无阵营').map(x => [x, 'Cấm ' + viName(x)])];
const lordOpts = () => [['', 'Mọi kỳ thủ'], ...Object.keys(LU.K).filter(n => (LU.KL[n] || []).length).sort((x, y) => (LU.KL[y] || []).length - (LU.KL[x] || []).length).map(n => [n, `${vn(n)} (${LU.KL[n].length} đội)`])];
const minOpts = () => [50, 100, 300, 1000].map(v => [String(v), `Từ ${v.toLocaleString('vi-VN')} trận`]);
/* heroes that the lineups in the current scope use, most used first, minus the ones already chosen */
const heroOpts = () => { const c = {}; luBase().forEach(o => o.h.forEach(h => { c[h[0]] = (c[h[0]] || 0) + 1; })); const hs = luHs(); return [['', hs.length ? 'Thêm tướng khác…' : 'Lọc theo tướng…'], ...Object.keys(c).filter(n => !hs.includes(n)).sort((a, b) => c[b] - c[a] || vn(a).localeCompare(vn(b), 'vi')).map(n => [n, `${vn(n)} (${c[n]} đội)`])]; };
const optHtml = (attr, label, opts, cur) => `<select ${attr} aria-label="${label}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(cur || '') === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const luMain = o => o.by || (o.k[0] || [])[0] || '';
const seg = (attr, items, cur, cls = '') => `<div class="luseg ${cls}" role="group" style="--c:${items.length}">${items.map(([v, t]) => `<button ${attr}="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div>`;

function luTile(o, sel) {
  return `<button class="wxpt hero lut${sel ? ' sel' : ''}" data-pick="D:${o.id}" style="--tc:${fcol(o.fx || '无阵营')}"><span class="im">${heroImg(o.carry, '')}</span>${sel ? '<span class="wxck">' + svg('<path d="M5 12l5 5 9-10"/>') + '</span>' : ''}<span class="nm">${esc(luShort(o))}</span></button>`;
}
/* the team as DataWXQ draws it: portrait ringed by the hero's tier colour, end-of-game level, and the items most often worn */
function luTeam(o, cls = '', link = true) {
  const items = {}; o.u.forEach(u => { items[u[0]] = u[2] || []; });
  const tag = link ? 'button' : 'span';
  return `<div class="lutm ${cls}" style="--n:${Math.max(o.h.length, link ? 4 : 7)}">${o.h.map(([n, lv]) => `<${tag} class="lutu${n === o.carry ? ' carry' : ''}" ${link ? pickOf(n) : ''} style="--tc:${TCOL[heroQ(n)] || '#475569'}"><span class="pp">${heroImg(n, 'wxhp')}<b>${lv}</b></span><span class="its">${(items[n] || []).slice(0, 3).map(x => itemImg(x, 'wic')).join('')}</span><span class="nm">${esc(vn(n))}</span></${tag}>`).join('')}</div>`;
}
function luLords(o, cls = '') {
  return o.ks && o.ks.length ? `<span class="lulk ${cls}">${o.ks.slice(0, 3).map(([n, p]) => `<span title="${esc(vn(n))} ${pc(p)}">${lordImg(n, 'wxhp')}<em>${p >= 99.95 ? '100%' : pc(p)}</em></span>`).join('')}</span>` : '';
}
/* one card per lineup, in the layout DataWXQ uses: name and lords, the team, four numbers, code and details */
function luCard(o) {
  const st = [['pick', 'Chọn'], ['top3', 'Top 3'], ['top1', 'Top 1'], ['avg', 'Hạng TB']];
  return `<article class="lucard" data-pick="D:${o.id}" style="--fc:${fcol(o.fx || '无阵营')}">
    <div class="luc-hd"><button class="t" data-pick="D:${o.id}"><b>${esc(luShort(o))}</b><small>${o.fx ? `<span class="fdot" style="--pc:${fcol(o.fx)}">${esc(viName(o.fx))}</span> · ` : ''}${nt(o.g)} trận${o.v ? ' · ' + o.v + ' biến thể' : ''}</small></button>${luLords(o)}</div>
    ${luTeam(o, 'sm', false)}
    <div class="luc-st"><dl>${st.map(([m, t]) => `<div><dt>${t}</dt><dd>${metTxt(o, m)}</dd></div>`).join('')}</dl>${o.code ? `<button class="luc-cp" data-copy="${esc(o.code)}" aria-label="Sao chép mã đội hình">${svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>')}<span>Mã</span></button>` : ''}</div>
  </article>`;
}
/* ranked rows: rank, carry and core portraits, name, one bar in one colour (gold), value at the bar end */
function luRows(l, m) {
  const max = Math.max(...l.map(o => o[m]), 1);
  return `<ol class="lurk">${l.map((o, i) => {
    const core = o.h.filter(h => h[0] !== o.carry).slice(0, 3);
    return `<li><button class="lurow" data-pick="D:${o.id}" aria-label="${esc(luName(o))}, ${MET[m][0]} ${metTxt(o, m)}">
      <span class="rk">${i + 1}</span>
      <span class="por">${heroImg(o.carry, 'wxhp big')}<span class="sm">${core.map(h => heroImg(h[0])).join('')}</span></span>
      <span class="mid"><b>${esc(luShort(o))}</b><small>${o.fx ? `<span class="fdot" style="--pc:${fcol(o.fx)}">${esc(viName(o.fx))}</span> · ` : ''}${luMain(o) ? esc(vn(luMain(o))) + ' · ' : ''}${nt(o.g)} trận</small>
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
/* lord tiers as DataWXQ ranks them, three boards: strength (average placement), popularity (pick rate), wins (top 1) */
const TIERS = ['S', 'A', 'B', 'C', 'D'];
const TM = {s: ['Sức mạnh', 4, k => nf(k[1], 2), (a, b) => a[1] - b[1], 'hạng TB'], p: ['Phổ biến', 5, k => pc(k[0]), (a, b) => b[0] - a[0], 'tỉ lệ chọn'], t: ['Về nhất', 6, k => pc(k[2]), (a, b) => b[2] - a[2], 'tỉ lệ top 1']};
let luTier = 's';
function lordTiers() {
  const [, ti, val, cmp, unit] = TM[luTier] || TM.s, all = Object.entries(LU.K);
  const rows = TIERS.map(T => [T, all.filter(([, k]) => (k[ti] || k[4]) === T).sort((a, b) => cmp(a[1], b[1]))]).filter(r => r[1].length);
  return seg('data-lutm', Object.entries(TM).map(([k, v]) => [k, v[0]]), luTier, 'three') + `<div class="lutl">${rows.map(([T, ls]) => `<div class="lutr"><span class="lutier t${T} big">${T}</span><div class="lutr-l">${ls.map(([n, k]) => `<button class="lutc" ${lordOf(n) ? `data-pick="L:${lordOf(n).i}"` : 'disabled'} aria-label="${esc(vn(n))}, bậc ${T}, ${unit} ${val(k)}">${lordImg(n, 'wxhp big')}<b>${esc(vn(n))}</b><small>${val(k)}</small></button>`).join('')}</div></div>`).join('')}</div>
    <p class="wxnote">Số dưới tên là ${unit}. Bậc do DataWXQ chấm cho từng bảng; chạm vào kỳ thủ để xem kỹ năng, cách dùng và mọi đội hình của kỳ thủ đó.</p>`;
}
const srcNote = () => `<p class="lusrc">Số liệu: <a href="${esc(LU.url)}" target="_blank" rel="noopener">DataWXQ</a>, chế độ Vạn Tượng Đại Tái, ${LU.days} ngày đến ${LU.at.split('-').reverse().join('/')}, chỉ tính kỳ thủ hàng đầu, mỗi đội hình ít nhất ${LU.min} trận. App tự tải số liệu mới khi có (xem lại mỗi 6 giờ, cần mạng).${luNew ? ` Vừa cập nhật số liệu ngày ${luNew.split('-').reverse().join('/')}.` : ''}</p>`;
const codeBox = (code, title, extra = '') => `<div class="lucode"><div><b>${esc(code)}</b><small>${title}${extra}</small></div><button class="wxlink" data-copy="${esc(code)}">Sao chép mã</button></div>`;
let luSel = null;
/* ---------- Xếp hạng chung: every lineup's numbers added up ----------
   For each item, talent, effect card, hero, lord skill or auction pick: the games of all the lineups that use it, and
   the placement, top 1 and top 3 weighted by those games. "Chênh hạng" is how much better or worse than its own lineup
   (each lineup's numbers say it against that lineup's average). Only what DataWXQ lists for each lineup is counted
   (its 14 most used items, talents…), so rarely used cards look rarer than they are. */
const RKT = [['se', 'Trang bị'], ['eq', 'Bộ 3 món'], ['tal', 'Thiên phú'], ['eff', 'Hiệu ứng'], ['hs', 'Tướng'], ['sk', 'Bí kỹ'], ['au', 'Đấu giá']];
let rkTab = LS('wxRk') || 'se', rkAu = 1, rkMore = 40, RK = null, RKREV = '';
function rkBuild() {
  const rev = (LU.rev || LU.at) + ':' + LU.L.length;
  if (RK && RKREV === rev) return RK;
  const tot = LU.L.reduce((a, o) => a + (o.g || 0), 0);
  const agg = (pick, total) => {
    const m = new Map();
    for (const o of LU.L) for (const [key, nm, g, avg, d, t1, t3, ex] of pick(o)) {
      if (!g || avg == null) continue;
      let a = m.get(key);
      if (!a) m.set(key, a = {nm, g: 0, sa: 0, sd: 0, gd: 0, s1: 0, s3: 0, se: 0, ge: 0, lus: []});
      a.g += g; a.sa += g * avg; a.s1 += g * (t1 || 0); a.s3 += g * (t3 || 0);
      if (d != null) { a.sd += g * d; a.gd += g; }
      if (ex != null) { a.se += g * ex; a.ge += g; }
      a.lus.push([o.id, g]);
    }
    return [...m.values()].map(a => [a.nm, a.g, a.g / Math.max(1, total) * 100, a.sa / a.g, a.gd ? a.sd / a.gd : null, a.s1 / a.g, a.s3 / a.g, a.lus.length, a.ge ? a.se / a.ge : null, a.lus.sort((p, q) => q[1] - p[1])]);
  };
  const six = k => o => (o[k] || []).map(([n, g, p, avg, d, t1, t3]) => [n, n, g, avg, d, t1, t3]);
  RK = {tot,
    se: agg(six('se'), tot), tal: agg(six('tal'), tot), eff: agg(six('eff'), tot),
    eq: agg(o => (o.eq || []).map(([it, g, p, avg, d, t1, t3]) => [[...it].sort().join('+'), it, g, avg, d, t1, t3]), tot),
    hs: agg(o => (o.hs || []).map(([n, g, lv, p, avg, d, t1, t3]) => [n, n, g, avg, d, t1, t3, lv]), tot),
    sk: agg(o => (o.sk || []).map(([n, by, g, p, avg, t1, t3]) => [n + '|' + by, [n, by], g, avg, null, t1, t3]), tot)};
  for (const k of [1, 2, 3]) {
    const rounds = {}; let smp = 0;
    for (const o of LU.L) for (const [kk, at, sm] of o.au || []) if (kk === k) { smp += sm || 0; const r = auAfter(o, kk, at); rounds[r] = (rounds[r] || 0) + 1; }
    RK['au' + k] = agg(o => (o.au || []).filter(a => a[0] === k).flatMap(a => a[3]).map(([n, g, p, cost, avg, t1, t3]) => [n, n, g, avg, null, t1, t3, cost]), smp);
    RK['au' + k].after = +Object.entries(rounds).sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || 0;
    RK['au' + k].smp = smp;
  }
  RKREV = rev;
  return RK;
}
function rankView() {
  const R = rkBuild(), t = RKT.some(x => x[0] === rkTab) ? rkTab : 'se', key = t === 'au' ? 'au' + rkAu : t;
  let rows = R[key] || [];
  if (t === 'tal' && D) {
    const inf = rows.map(x => [x, talInfo(x[0])]);
    const tcs = [['', 'Tất cả'], ...['1', '2', '3', 'g', 'x', 's'].filter(v => inf.some(([, i]) => i.tc === v)).map(v => [v, TCV[v]])];
    if (!tcs.some(([v]) => v === luTf.tc)) luTf.tc = '';
    rows = inf.filter(([, i]) => !luTf.tc || i.tc === luTf.tc).map(([x]) => x);
    rows.flt = `<div class="lufl2"><span>Bậc</span>${fseg('tc', tcs)}</div>`;
  }
  if (t === 'eff' && D) {
    const inf = rows.map(x => [x, effInfo(x[0])]);
    const ets = [['', 'Tất cả'], ...[...new Set(inf.map(([, i]) => i.et).filter(Boolean))].sort((a, b) => a - b).map(v => [v, 'Bậc ' + v])];
    const efs = [['', 'Tất cả'], ...[...new Set(inf.map(([, i]) => i.ef))].sort((a, b) => (a === '-' ? -1 : b === '-' ? 1 : a === '?' ? 1 : b === '?' ? -1 : FACS.indexOf(a) - FACS.indexOf(b))).map(v => [v, efName(v)])];
    if (!ets.some(([v]) => v === luTf.et)) luTf.et = '';
    if (!efs.some(([v]) => v === luTf.ef)) luTf.ef = '';
    rows = inf.filter(([, i]) => (!luTf.et || i.et === luTf.et) && (!luTf.ef || i.ef === luTf.ef)).map(([x]) => x);
    rows.flt = `<div class="lufl2"><span>Bậc</span>${fseg('et', ets)}</div><div class="lufl2"><span>Phe</span>${fseg('ef', efs)}</div>`;
  }
  const RC = Object.assign({g: 1, p: 2, avg: 3}, t === 'sk' || t === 'au' ? {} : {d: 4}, {t1: 5, t3: 6, n: 7}, t === 'hs' ? {lv: 8} : t === 'au' ? {cost: 8} : {});
  const r = tbl(rows, RC), mx = maxOf(r, 2), shown = r;   // all rows are there for the search; past rkMore they start hidden
  const ic = x => t === 'eq' ? `<span class="lu3">${x[0].map(n => itemImg(n)).join('')}</span>` : t === 'hs' ? heroImg(x[0], 'wxhp big') : t === 'sk' ? (thOf(x[0][0]) ? itemImg(x[0][0]) : lordImg(x[0][1], 'wxhp big')) : itemImg(x[0]);
  const nm = x => t === 'eq' ? x[0].map(n => esc(vn(n))).join(' + ') : t === 'sk' ? esc(vn(x[0][0])) : esc(vn(x[0]));
  const pk = x => t === 'eq' ? '' : t === 'sk' ? pickOf(x[0][0]) : pickOf(x[0]);
  const qs = x => [].concat(x[0]).map(n => n + ' ' + vn(n)).join(' ');
  const tag = x => t === 'tal' && D ? (i => i.tt === 'q' ? 'Trang bị · ' : TCV[i.tc] + ' · ')(talInfo(x[0])) : t === 'eff' && D ? (i => i.et ? `Bậc ${i.et} · ${efName(i.ef)} · ` : '')(effInfo(x[0])) : t === 'sk' ? `của ${esc(vn(x[0][1]))} · ` : '';
  const sub = x => `${tag(x)}${nt(x[1])} trận · ${x[7]} đội · top 1 ${pc(x[5])} · top 3 ${pc(x[6])}${t === 'hs' && x[8] != null ? ` · cấp TB ${nf(x[8], 0)}` : ''}${t === 'au' && x[8] != null ? ` · giá TB ${nf(x[8], 1)}` : ''}`;
  const lus = x => { const best = x[9].slice(0, 3).map(([id]) => LU.L[id]).filter(Boolean); return best.length ? `<div class="rkl"><span>Dùng nhiều ở</span>${best.map(o => `<button data-pick="D:${o.id}">${esc(luShort(o))}</button>`).join('')}${x[9].length > 3 ? `<em>+${x[9].length - 3} đội</em>` : ''}</div>` : ''; };
  const what = {se: 'món trang bị của chủ lực', eq: 'bộ 3 món của chủ lực', tal: 'thiên phú', eff: 'bài hiệu ứng', hs: 'tướng', sk: 'bí kỹ (kỹ năng kỳ thủ)', au: 'lá lấy khi đấu giá'}[t];
  let h = `<div class="wxd"><div class="wxd-hd"><h2 id="wxTitle">Xếp hạng chung</h2><div class="wxd-meta">Cộng số liệu của cả ${LU.L.length} đội hình phổ biến (${nt(R.tot)} trận): mỗi ${what} được bao nhiêu trận, hạng trung bình, tỉ lệ top 1 và top 3. Chạm vào một dòng để xem thẻ, chạm tên đội để mở đội đó.</div></div>`;
  h += `<div class="rktabs" role="tablist">${RKT.map(([k, n]) => `<button role="tab" data-rkt="${k}" aria-selected="${k === t}">${n}</button>`).join('')}</div>`;
  let body = '';
  if (t === 'au') body += seg('data-rka', [1, 2, 3].map(k => [k, `Lần ${k}${R['au' + k].after ? ' · sau vòng ' + R['au' + k].after : ''}`]), rkAu, 'three') + `<p class="wxnote">${nt(R['au' + rkAu].smp)} trận có ghi lần đấu giá này. Thanh là phần trăm số trận lấy lá đó; giá là số điểm trả trung bình.</p>`;
  body += (rows.flt || '') + ctl(RC, rows.length, r.length) + `<label class="rkq"><input type="search" data-luq placeholder="Tìm theo tên, tiếng Việt hoặc tiếng Trung" aria-label="Tìm" value="${esc(luQ)}"></label>`;
  body += `<div class="lusrs">${shown.map((x, i) => `<div class="rkr lusr-w" data-q="${esc(qs(x))}"${(luQ ? !qHit(qs(x), luQ) : i >= rkMore) ? ' hidden' : ''}>${srow({ic: ic(x), name: nm(x), sub: sub(x), share: x[2], max: mx, avg: x[3], d: x[4], pick: pk(x)})}${lus(x)}</div>`).join('')}</div>`;
  if (!luQ && r.length > rkMore) body += `<button class="btn btns rkmore" data-rkmore>Hiện thêm ${Math.min(40, r.length - rkMore)} dòng (còn ${r.length - rkMore})</button>`;
  if (!r.length) body += '<p class="wxnote">Không có dòng nào khớp.</p>';
  h += box('', body) + `<p class="wxnote" style="margin-top:12px">Thanh là phần trăm số trận (trong ${LU.L.length} đội) có ${what} đó. Chênh hạng so với hạng trung bình của chính đội dùng nó: ô xanh là giúp đội về hạng cao hơn. DataWXQ chỉ ghi khoảng 14 lá dùng nhiều nhất của mỗi đội nên lá ít dùng có thể bị thiếu bớt trận.</p>` + srcNote();
  return h + '</div>';
}
/* the newest game version (data/official/notes.json, built-in fallback) that came out after the saved numbers */
const luNewer = () => { const v = ((NOTES && NOTES.d.notes) || []).filter(n => /v\d+\.\d+/.test(n.title)).concat([{at: '2026-12-17', title: 'Bản cập nhật v2.1.1'}]).sort((a, b) => a.at < b.at ? 1 : -1)[0]; return v.at > LU.at ? v : null; };
function luOverview() {
  const m = luMet(), f = FL('D'), l = luList(), hs = luHs(), vw = f.vw === 'list' ? 'list' : 'card';
  const best = LU.L.slice().sort((a, b) => a.avg - b.avg)[0], pop = LU.L.slice().sort((a, b) => b.pick - a.pick)[0], win = LU.L.slice().sort((a, b) => b.top1 - a.top1)[0];
  if (luSel == null) luSel = best.id;
  const tile = (o, label, val) => `<button class="luhi" data-pick="D:${o.id}">${heroImg(o.carry, 'wxhp big')}<span><small>${label}</small><b>${esc(luShort(o))}</b><em>${val}</em></span></button>`;
  const nAll = LU.L.length + LU.E.filter(o => o.base == null).length, sc = luScope();
  let h = `<div class="wxd"><div class="wxd-hd"><h2 id="wxTitle">Đội hình Mùa 2</h2><div class="wxd-meta">${LU.L.length} đội phổ biến · ${LU.E.length} đội theo kỳ thủ · ${LU.days} ngày đến ${LU.at.split('-').reverse().slice(0, 2).join('/')}</div></div>`;
  h += guidesBox();
  h += `<h3 class="nwh3">Bảng số liệu (bản ${dmy(LU.at)})</h3>`;
  /* the table is a saved copy: when the game has been updated since, say so and point to the live page */
  const upd = luNewer();
  if (upd) h += `<p class="wxnote luold">Bảng này lấy trước ${esc(upd.title.replace(/^Bản/, 'bản'))} (${dmy(upd.at)}) nên có thể không còn đúng. <a href="${esc(LU.url)}" target="_blank" rel="noopener">Xem số liệu mới trên DataWXQ</a></p>`;
  h += `<div class="luhis">${tile(best, 'Hạng TB tốt nhất', nf(best.avg, 2))}${tile(pop, 'Được chọn nhiều nhất', pc(pop.pick))}${tile(win, 'Về nhất nhiều nhất', pc(win.top1))}</div>`;
  const scNote = sc === 'k' ? `Số liệu chỉ tính các trận dùng ${esc(vn(f.k))}.` : sc === 'all' ? `Đội phổ biến tính mọi kỳ thủ; đội theo kỳ thủ tính riêng kỳ thủ đó, từ ${luMin().toLocaleString('vi-VN')} trận.` : `Mỗi đội ít nhất 1% số trận, tính mọi kỳ thủ. Chạm vào đội để xem chi tiết.`;
  const banNote = f.b ? ` Đang ẩn đội có tướng phe ${esc(viName(f.b))}; số liệu vẫn là số liệu chung.` : '';
  const shown = vw === 'card' ? l.slice(0, Math.max(luMore, 12)) : l;
  const X = svg('<path d="M6 6l12 12M18 6L6 18"/>');
  const chip = (k, label) => `<button class="luchip" data-luclr="${k}" aria-label="Bỏ lọc ${esc(label)}"><span>${esc(label)}</span>${X}</button>`;
  const chips = [sc === 'k' ? chip('k', vn(f.k)) : '', f.a ? chip('a', f.a === 'none' ? 'Không theo phe' : viName(f.a)) : '', f.b ? chip('b', 'Cấm ' + viName(f.b)) : '', ...hs.map(n => `<button class="luchip" data-luhx="${esc(n)}" aria-label="Bỏ lọc ${esc(vn(n))}">${heroImg(n, 'wxhp')}<span>${esc(vn(n))}</span>${X}</button>`)].filter(Boolean);
  const nfl = chips.length;
  h += `<section class="wxbox" id="luList"><h3>Đội hình <em>${l.length}</em></h3>
    ${seg('data-lus', [['', LU.L.length + ' đội phổ biến'], ['all', 'Tất cả đội hình']], sc === 'all' ? 'all' : '', 'two sm')}
    <div class="lutools"><button class="lufbtn" data-lufl aria-expanded="${luFl}">${svg('<path d="M4 6h16M7 12h10M10 18h4"/>')}Lọc${nfl ? ` <em>${nfl}</em>` : ''}</button>${optHtml('data-lum', 'Xếp theo', Object.entries(MET).map(([k, v]) => [k, 'Theo ' + v[0].toLowerCase()]), m)}<div class="luvt" role="group" aria-label="Cách xem"><button data-luv="card" aria-pressed="${vw === 'card'}" aria-label="Dạng thẻ">${svg('<rect x="4" y="4" width="16" height="7" rx="1.5"/><rect x="4" y="13" width="16" height="7" rx="1.5"/>')}</button><button data-luv="list" aria-pressed="${vw === 'list'}" aria-label="Bảng xếp hạng">${svg('<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1"/>')}</button></div></div>
    ${luFl ? `<div class="luctl">${optHtml('data-luk', 'Lọc theo kỳ thủ', lordOpts(), sc === 'k' ? f.k : '')}${optHtml('data-luf', 'Lọc theo phe', facOpts(), f.a)}${optHtml('data-lub', 'Phe bị cấm', banOpts(), f.b)}${sc === 'all' ? optHtml('data-lun', 'Số trận tối thiểu', minOpts(), luMin()) : ''}${optHtml('data-luh', 'Lọc theo tướng', heroOpts(), '')}</div>` : ''}
    ${nfl ? `<div class="luchips">${chips.join('')}${nfl > 1 ? '<button class="wxlink" data-luclr="*">Bỏ hết</button>' : ''}</div>` : ''}
    <p class="wxnote sm">${scNote}${banNote}${m === 'avg' && vw === 'list' ? ' Thanh càng dài là đội càng xếp hạng cao hơn mức giữa 4,5.' : ''}</p>
    ${!l.length ? '<div class="wxempty">Không có đội hình nào khớp bộ lọc.</div>' : vw === 'card' ? `<div class="lucards">${shown.map(luCard).join('')}</div>${l.length > shown.length ? `<button class="wxbtn lumore" data-lumore>Xem thêm ${Math.min(24, l.length - shown.length)} đội (còn ${l.length - shown.length})</button>` : ''}` : luRows(l, m)}</section>`;
  h += `<section class="wxbox"><h3>Phổ biến và hiệu quả</h3><p class="wxnote">Mỗi chấm là chủ lực của một đội hình. Càng sang phải càng nhiều người chơi, càng lên cao hạng trung bình càng tốt. Chạm vào chấm để xem.</p><div id="luScat">${luScatter(luSel)}</div></section>`;
  h += `<section class="wxbox" id="luTiers"><h3>Bậc kỳ thủ <em>${Object.keys(LU.K).length}</em></h3>${lordTiers()}</section>`;
  const dcodes = LU.L.filter(o => o.code);
  h += `<section class="wxbox"><h3>Mã đội hình nhập vào game</h3><p class="wxnote">Trong game vào Đội hình → Đội hình của tôi → Nhập mã đội hình, rồi dán mã.</p>
    ${LU.CODES.map(c => codeBox(c[0], esc(c[2]), ` · độ khó: ${esc(c[3])} · trang chính thức`)).join('')}
    ${dcodes.map(o => codeBox(o.code, esc(luName(o)), ' · theo DataWXQ')).join('')}</section>`;
  h += `<section class="wxbox flat"><h3>Cách đọc số liệu</h3><dl class="wxinfo"><dt>Hạng TB</dt><dd>Thứ hạng trung bình trong trận 8 người. Cả bàn luôn có trung bình 4,5, nên dưới 4,5 là tốt hơn mức chung.</dd><dt>Top 3, Top 1</dt><dd>Phần trăm số trận về trong 3 người đầu, hoặc về nhất.</dd><dt>Tỉ lệ chọn</dt><dd>Phần trăm số trận (của kỳ thủ hàng đầu) dùng đội hình hoặc kỳ thủ đó. Ở danh sách theo kỳ thủ, là phần trăm trong các trận của kỳ thủ ấy.</dd><dt>Số trận</dt><dd>Số trận đã ghi nhận đội hình đó. Đội ít trận thì số liệu dễ lệch hơn.</dd><dt>Chênh hạng</dt><dd>Ở trang từng đội: hạng TB khi có lá bài, món đồ hay tướng đó trừ đi hạng TB của cả đội. Số âm (xanh) là đi kèm thứ hạng tốt hơn.</dd><dt>Cấp trên ảnh tướng</dt><dd>Cấp trung bình của tướng lúc kết thúc trận. Biểu tượng nhỏ bên dưới là trang bị tướng đó hay mặc.</dd></dl></section>`;
  return h + srcNote() + '</div>';
}
let luMore = 24, luFl = false;

/* who is on the board, round by round: a row per hero, a cell per round, darker = in more of the games */
function luForm(o) {
  const F = o.form, first = r => { const i = r.findIndex(v => v >= 50); return i < 0 ? 99 : i; };
  const rows = F.h.filter(x => Math.max(...x[1]) >= 40).sort((a, b) => first(a[1]) - first(b[1]) || b[1].reduce((x, v) => x + v, 0) - a[1].reduce((x, v) => x + v, 0));
  const head = F.r.map((r, i) => `<span class="c hd${F.a[i] ? ' au' : ''}">${r}</span>`).join('');
  const lvl = F.l.map(v => `<span class="c lv">${v}</span>`).join('');
  const body = rows.map(([n, v]) => `<div class="fr"><button class="nm" ${pickOf(n)}>${heroImg(n)}<span>${esc(vn(n))}</span></button>${v.map((p, i) => `<span class="c" title="Vòng ${F.r[i]}: ${p ? p + '%' : 'ít gặp'}" style="--a:${p ? (0.1 + 0.9 * p / 100).toFixed(2) : 0}"></span>`).join('')}</div>`).join('');
  return `<div class="luform" style="--n:${F.r.length}"><div class="fr hd"><span class="nm">Vòng</span>${head}</div><div class="fr"><span class="nm sm">Cấp kỳ thủ</span>${lvl}</div>${body}</div>
    <p class="wxnote lulg"><span class="sw"></span>Ô càng đậm thì càng nhiều trận đang có tướng đó ở vòng ấy; ô trống là ít gặp. Số vàng đánh dấu vòng ngay sau mỗi lần đấu giá.</p>`;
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
  const au = o.au.map(([k, r, n, rows]) => [k, r, rows.slice().sort((a, b) => b[1] - a[1]).slice(0, 2)]).filter(x => x[2].length);
  if (au.length) s.push(`<li><span class="ph">Đấu giá</span>${au.map(([k, r, rows]) => `lần ${k} (sau vòng ${auAfter(o, k, r)}) hay lấy ${names(rows.map(x => x[0]))}`).join('; ')}.</li>`);
  const lvc = o.lv.find(x => x[0] === o.carry) || o.lv[0];
  const mvp = o.cs && o.cs[2];
  if (lvc) s.push(`<li><span class="ph">Chủ lực</span><b>${esc(vn(lvc[0]))}</b>${mvp ? ` là MVP trong ${pc(mvp)} số trận,` : ''} cấp trung bình ${lvc[2]} cuối trận; cấp đến nhiều nhất từ ${lvc[3].slice(0, 3).map(x => x[0] === lvc[0] ? `chính nó (+${x[1]})` : `<b>${esc(vn(x[0]))}</b> (+${x[1]})`).join(', ')} mỗi trận.</li>`);
  const sk = o.sk.filter(x => x[3] >= 10).slice(0, 2);
  if (sk.length) s.push(`<li><span class="ph">Bí kỹ</span>${sk.map(x => `<b>${esc(vn(x[0]))}</b> (${pc(x[3])} số trận, hạng TB ${nf(x[4], 2)})`).join(', ')}.</li>`);
  const t0 = o.tal[0], tb = o.tal.filter(x => x !== t0 && x[2] >= 5 && x[4] != null && x[4] <= -0.4).sort((a, b) => a[4] - b[4])[0];
  if (t0) s.push(`<li><span class="ph">Thiên phú</span>Hay lấy nhất là <b>${esc(vn(t0[0]))}</b> (${pc(t0[2])} số trận, hạng TB ${nf(t0[3], 2)})${tb ? `; <b>${esc(vn(tb[0]))}</b> ít người lấy hơn nhưng đi kèm hạng TB ${nf(tb[3], 2)}` : ''}.</li>`);
  const e = o.eff.filter(x => x[2] < 100).slice(0, 2);
  if (e.length) s.push(`<li><span class="ph">Bài hiệu ứng</span>Dùng nhiều: ${names(e.map(x => x[0]))}.</li>`);
  const q = o.eq.slice().sort((a, b) => a[3] - b[3])[0];
  if (q) s.push(`<li><span class="ph">Trang bị</span>Bộ 3 món tốt nhất cho <b>${esc(vn(o.carry))}</b>: ${names(q[0])} (hạng TB ${nf(q[3], 2)}, top 3 ${pc(q[6])}).</li>`);
  else if (o.se.length) s.push(`<li><span class="ph">Trang bị</span>Món hay mặc nhất cho <b>${esc(vn(o.carry))}</b>: ${names(o.se.slice(0, 3).map(x => x[0]))}.</li>`);
  if (o.by) {
    const ob = o.k.filter(k => k[0] !== o.by && k[1] >= 100 && k[3] < o.avg).sort((a, b) => a[3] - b[3])[0];
    s.push(`<li><span class="ph">Kỳ thủ</span>Với <b>${esc(vn(o.by))}</b>, đội này chiếm ${pc(o.pick)} số trận của kỳ thủ (hạng TB ${nf(o.avg, 2)})${ob ? `; <b>${esc(vn(ob[0]))}</b> cũng chơi đội này và đạt hạng TB ${nf(ob[3], 2)}` : ''}.</li>`);
    return `<ol class="lusteps">${s.join('')}</ol>`;
  }
  const k0 = o.k[0], kb = o.k.filter(k => k[1] >= 100 && k !== k0).sort((a, b) => a[3] - b[3])[0];
  if (k0) s.push(`<li><span class="ph">Kỳ thủ</span><b>${esc(vn(k0[0]))}</b> chiếm ${pc(k0[2])} số trận (hạng TB ${nf(k0[3], 2)})${kb && kb[3] < k0[3] ? `; <b>${esc(vn(kb[0]))}</b> ít người dùng hơn nhưng đạt hạng TB ${nf(kb[3], 2)}` : ''}.</li>`);
  return `<ol class="lusteps">${s.join('')}</ol>`;
}

/* ---- the lineup page: one tab per kind of number, as on DataWXQ ---- */
/* the fight round an auction follows: the round table marks the round right after each auction (4, 8, 12), while the
   auction tab of DataWXQ numbers the auction stages 5, 10 and 15, so auction k is after round 3, 7 and 11 */
const auAfter = (o, k, at) => { const F = o.form; if (F && F.a) { const i = F.a.indexOf(k); if (i > 0) return F.r[i - 1]; } return at - k - 1; };
const LUTABS = [['play', 'Cách chơi'], ['vr', 'Biến thể'], ['hs', 'Tướng'], ['se', 'Trang bị'], ['eq', 'Bộ 3 món'], ['lv', 'Nguồn cấp'], ['au', 'Đấu giá'], ['k', 'Kỳ thủ'], ['sk', 'Bí kỹ'], ['tal', 'Thiên phú'], ['eff', 'Hiệu ứng'], ['ic', 'Số trang bị'], ['fm', 'Thành hình'], ['bd', 'Bàn cờ']];
let luTab = 'play';
const luSub = {au: 1, bd: 0};
const tabOn = (o, t) => t === 'play' ? true : t === 'fm' ? !!(o.form && o.form.r) : (o[t] || []).length > 0;
/* the table controls DataWXQ puts above every list: sort by a column, flip the order, hide rows with few games */
let luSk = 'g', luDir = -1, luTmin = 0, luQ = '';
const luTf = {tt: '', tc: '', et: '', ef: ''};
const SKN = {n: 'Số đội', g: 'Số trận', p: 'Tỉ lệ', avg: 'Hạng TB', d: 'Chênh hạng', t1: 'Top 1', t3: 'Top 3', ov: 'Trùng tướng', lv: 'Cấp TB', cost: 'Giá TB', ni: 'Số món TB'};
const SKUP = new Set(['avg', 'd']);
const MINS = [[0, 'Không giới hạn'], [20, '20 trận'], [50, '50 trận'], [100, '100 trận'], [200, '200 trận']];
const skOf = cols => Object.prototype.hasOwnProperty.call(cols, luSk) ? [luSk, luDir] : [Object.keys(cols)[0], SKUP.has(Object.keys(cols)[0]) ? 1 : -1];
function tbl(rows, cols) {
  const [k, dir] = skOf(cols), i = cols[k], gi = cols.g;
  const r = rows.filter(x => gi == null || (x[gi] || 0) >= luTmin);
  return r.sort((a, b) => { const p = a[i], q = b[i]; if (p == null && q == null) return 0; if (p == null) return 1; if (q == null) return -1; return dir < 0 ? q - p : p - q; });
}
function ctl(cols, all, shown, min = true) {
  const [k, dir] = skOf(cols);
  return `<div class="lutc2"><label><span>Sắp xếp</span><select data-lusk aria-label="Sắp xếp theo">${Object.keys(cols).map(x => `<option value="${x}"${x === k ? ' selected' : ''}>${SKN[x]}</option>`).join('')}</select></label><button class="ludir" data-ludir aria-label="${dir < 0 ? 'Đang giảm dần, chạm để đổi' : 'Đang tăng dần, chạm để đổi'}">${dir < 0 ? '↓' : '↑'}</button>${min ? `<label><span>Tối thiểu</span><select data-lumn aria-label="Số trận tối thiểu">${MINS.map(([v, t]) => `<option value="${v}"${v === luTmin ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}</div>${shown < all ? `<p class="lucnt">Hiện ${shown}/${all} dòng${luTmin ? ` · ẩn dòng dưới ${luTmin} trận` : ''}</p>` : ''}`;
}
/* talent and effect cards looked up in the official data: talent class and type, effect tier and faction */
const cardOf = n => { const m = NM[n]; if (!m || !D) return null; const arr = {T: D.T, Q: D.Q, E: D.E, H: D.H}[m.cat]; const c = arr && arr.find(x => x.i === m.id); return c ? {cat: m.cat, c} : null; };
const TCV = {'1': 'Đồng', '2': 'Bạc', '3': 'Vàng', g: 'Khách mời', x: 'Gacha', s: 'Đặc biệt'};
const talInfo = n => { const k = cardOf(n); if (k && k.cat === 'Q') return {tt: 'q', tc: 's'}; if (k && k.cat === 'T') { const c = tcls(k.c); return {tt: 't', tc: TCV[c] ? c : 's'}; } return {tt: 't', tc: 's'}; };
const effInfo = n => { const k = cardOf(n); return k && k.cat === 'E' ? {et: String(k.c.q || ''), ef: k.c.f || '-'} : {et: '', ef: '?'}; };
const qHit = (q, s) => norm(q).includes(norm(s).trim());
const efName = f => f === '-' ? 'Chung' : f === '?' ? 'Khác' : viName(f);
const fseg = (key, items) => `<div class="lufc" role="group">${items.map(([v, t]) => `<button data-lutf="${key}:${esc(v)}" aria-pressed="${luTf[key] === v}">${t}</button>`).join('')}</div>`;
const dchip = d => d == null || isNaN(d) ? '' : `<em class="${d < -0.005 ? 'up' : d > 0.005 ? 'dn' : 'eq'}" title="Chênh hạng">${d > 0.005 ? '+' : d < -0.005 ? '−' : '±'}${nf(Math.abs(d), 2)}</em>`;
/* one row: icon, name and detail, a gold bar for how often, average placement with its change */
function srow({ic, name, sub, share, max, avg, d, pick, note}) {
  return `<${pick ? `button ${pick}` : 'div'} class="lusr">${ic ? `<span class="lsi">${ic}</span>` : ''}<span class="mid"><b>${name}</b>${sub ? `<small>${sub}</small>` : ''}${share != null ? `<span class="bar"><i style="width:${(Math.max(0, Math.min(1, share / (max || 100))) * 100).toFixed(1)}%"></i><em>${pc(share)}</em></span>` : ''}${note || ''}</span><span class="rt">${avg != null ? `<b>${nf(avg, 2)}</b><small>hạng TB</small>` : ''}${dchip(d)}</span></${pick ? 'button' : 'div'}>`;
}
const maxOf = (rows, i) => Math.max(1, ...rows.map(r => r[i] || 0));
function tabBody(o, t) {
  const C6 = {g: 1, p: 2, avg: 3, d: 4, t1: 5, t3: 6};
  /* rows of [name, games, share, avg, change, top1, top3] with the controls above them */
  const S6 = (rows, icon, tag) => { const r = tbl(rows, C6), mx = maxOf(r, 2); return ctl(C6, rows.length, r.length) + `<div class="lusrs">${r.map(x => srow({ic: icon(x[0]), name: esc(vn(x[0])), sub: `${tag ? tag(x[0]) : ''}${nt(x[1])} trận · top 1 ${pc(x[5])} · top 3 ${pc(x[6])}`, share: x[2], max: mx, avg: x[3], d: x[4], pick: pickOf(x[0])})).join('')}</div>`; };
  const carryHead = () => { const cs = o.cs || []; return `<div class="luith">${heroImg(o.carry, 'wxhp big')}<span><b>${esc(vn(o.carry))}</b><small>${[cs[0] ? nt(cs[0]) + ' trận' : '', cs[1] ? 'cấp TB ' + cs[1] : '', cs[2] ? 'MVP ' + pc(cs[2]) : ''].filter(Boolean).join(' · ')}</small></span></div>`; };
  if (t === 'play') {
    let h = o.form ? box('Cách vận hành', luSteps(o), 'gold') + box('Quá trình lên đội hình', luForm(o)) : box('Cách vận hành', `<ol class="lusteps"><li><span class="ph">Chủ lực</span>Tướng có cấp cao nhất cuối trận là <b>${esc(vn(o.carry))}</b> (cấp ${(o.h.find(x => x[0] === o.carry) || [0, 0])[1]}). Các tướng còn lại: ${o.h.filter(x => x[0] !== o.carry).map(x => `<b>${esc(vn(x[0]))}</b>`).join(', ')}.</li>${luSteps(o).replace(/^<ol class="lusteps">|<\/ol>$/g, '')}</ol><p class="wxnote">Đội này ít trận nên DataWXQ chưa có số liệu từng vòng.</p>`, 'gold');
    if (o.code) h += box('Mã đội hình', codeBox(o.code, 'Theo DataWXQ. Trong game vào Đội hình → Đội hình của tôi → Nhập mã đội hình.'));
    return h;
  }
  if (t === 'vr') {
    const VC = {g: 3, p: 4, avg: 5, ov: 2, t1: 6, t3: 7}, r = tbl(o.vr, VC), base = o.h.map(x => x[0]);
    /* each variant as DataWXQ lists it: the whole team, with the heroes it adds (green +) and the ones it drops (grey −) */
    const row = ([rm, ad, ov, g, p, avg, t1, t3]) => {
      const team = base.filter(n => !rm.includes(n)), key = hkey(team.concat(ad).map(n => [n])), same = o.by ? LU.E.find(x => x.by === o.by && x.key === key) : BYKEY[key];
      return `<div class="luvr"${same ? ` data-pick="D:${same.id}" role="button" tabindex="0"` : ''}><div class="luvr-t">${team.map(n => `<span>${heroImg(n)}</span>`).join('')}${ad.map(n => `<span class="ad">${heroImg(n)}</span>`).join('')}${rm.map(n => `<span class="rm">${heroImg(n)}</span>`).join('')}</div>
        <div class="luvr-m"><span class="chg">${rm.map(n => `<s>− ${esc(vn(n))}</s>`).join(' ')}${rm.length && ad.length ? ' ' : ''}${ad.map(n => `<i>+ ${esc(vn(n))}</i>`).join(' ')}</span><span class="rt"><b>${nf(avg, 2)}</b>${dchip(avg - o.avg)}</span></div>
        <div class="luvr-s">trùng ${pc(ov)} tướng · ${nt(g)} trận · chọn ${pc(p)} · top 1 ${pc(t1)} · top 3 ${pc(t3)}${same ? ' · <b>xem đội này ›</b>' : ''}</div></div>`;
    };
    return box('Biến thể gần giống', `<p class="wxnote">Các đội khác vài tướng so với đội này: viền xanh là tướng thêm vào, mờ là tướng bỏ ra. Số lớn là hạng TB, ô màu là chênh so với ${nf(o.avg, 2)} của đội gốc.</p>` + ctl(VC, o.vr.length, r.length) + `<div class="luvrs">${r.map(row).join('')}</div>`);
  }
  if (t === 'hs') {
    const HC = {g: 1, p: 3, avg: 4, d: 5, t1: 6, t3: 7, lv: 2}, r = tbl(o.hs, HC), mx = 100;
    return box('Tướng trong đội và tướng thay thế', `<p class="wxnote">Thanh là phần trăm số trận có tướng đó. Chênh hạng so với cả đội.</p>` + ctl(HC, o.hs.length, r.length) + `<div class="lusrs">${r.map(([n, g, lv, p, avg, d, t1, t3]) => srow({ic: heroImg(n, 'wxhp big'), name: esc(vn(n)), sub: `cấp TB ${lv} · ${nt(g)} trận · top 1 ${pc(t1)} · top 3 ${pc(t3)}`, share: p, max: mx, avg, d, pick: pickOf(n)})).join('')}</div>`);
  }
  if (t === 'se') {
    const r = tbl(o.se, C6), mx = maxOf(r, 2);
    return box('Từng món trang bị của chủ lực', carryHead() + ctl(C6, o.se.length, r.length) + `<div class="lusrs">${r.map(([n, g, p, avg, d, t1, t3]) => srow({ic: itemImg(n), name: esc(vn(n)), sub: `${nt(g)} trận · top 1 ${pc(t1)} · top 3 ${pc(t3)}`, share: p, max: mx, avg, d, pick: pickOf(n)})).join('')}</div><p class="wxnote">Thanh là phần trăm số trận chủ lực mặc món đó. Chênh hạng so với mọi trận chủ lực có mặt.</p>`);
  }
  if (t === 'eq') {
    const r = tbl(o.eq, C6), mx = maxOf(r, 2);
    return box('Bộ 3 món của chủ lực', carryHead() + ctl(C6, o.eq.length, r.length) + `<div class="lusrs">${r.map(([items, g, p, avg, d, t1, t3]) => srow({ic: `<span class="lu3">${items.map(n => itemImg(n)).join('')}</span>`, name: items.map(n => esc(vn(n))).join(' + '), sub: `${nt(g)} trận · top 1 ${pc(t1)} · top 3 ${pc(t3)}`, share: p, max: mx, avg, d})).join('')}</div><p class="wxnote">Thanh là phần trăm số trận chủ lực mặc đủ bộ đó lúc kết thúc trận.</p>`);
  }
  if (t === 'lv') return box('Lên cấp từ đâu', o.lv.map(([n, smp, avg, src]) => {
    const max = Math.max(...src.map(s => s[1]), 1);
    return `<div class="lulv"><div class="lulv-h">${heroImg(n)}<b>${esc(vn(n))}</b><small>cấp TB ${avg} cuối trận · ${nt(smp)} trận có chi tiết</small></div>${src.map(([s, v, cnt, g, note]) => `<button class="lubr" ${pickOf(s)}><span class="nm">${/同名卡$/.test(s) ? 'Thẻ trùng tên' : esc(vn(s))}<small>${nf(cnt, cnt >= 10 ? 0 : 1)} lần/trận · ${nt(g)} trận${note ? ' · +3 cấp mỗi lá' : ''}</small></span><span class="bar"><i style="width:${(v / max * 100).toFixed(1)}%"></i></span><em>+${v}</em></button>`).join('')}</div>`;
  }).join('') + '<p class="wxnote">Số cấp trung bình mỗi trận mà từng nguồn cộng cho tướng đó, tính trên các trận có ghi chi tiết; chỉ hiện nguồn cộng từ 5 cấp mỗi trận.</p>');
  if (t === 'au') {
    const rd = o.au.find(a => a[0] === luSub.au) || o.au[0], [k, at, smp, rows] = rd;
    const AC = {g: 1, p: 2, avg: 4, t1: 5, t3: 6, cost: 3}, r = tbl(rows, AC), mx = maxOf(r, 2);
    return box('Lá hay lấy khi đấu giá', (o.au.length > 1 ? seg('data-lusub', o.au.map(a => ['au:' + a[0], 'Lần ' + a[0]]), 'au:' + k, o.au.length === 3 ? 'three' : 'two') : '') + `<p class="wxnote">Đấu giá lần ${k} diễn ra sau vòng ${auAfter(o, k, at)}, ${nt(smp)} trận. Thanh là phần trăm số trận lấy lá đó; giá là số điểm trả trung bình.</p>` + ctl(AC, rows.length, r.length) + `<div class="lusrs">${r.map(([n, g, p, cost, avg, t1, t3]) => srow({ic: HN[n] ? heroImg(n, 'wxhp big') : itemImg(n), name: esc(vn(n)), sub: `giá TB ${nf(cost, 2)} · ${nt(g)} trận · top 1 ${pc(t1)} · top 3 ${pc(t3)}`, share: p, max: mx, avg, d: avg - o.avg, pick: pickOf(n)})).join('')}</div>`);
  }
  if (t === 'k') {
    const KC = {g: 1, p: 2, avg: 3, d: 6, t1: 4, t3: 5}, r = tbl(o.k, KC);
    return box(o.by ? 'Kỳ thủ chơi bộ tướng này' : 'Kỳ thủ dùng đội hình này', `<p class="wxnote">${o.by ? 'Mỗi dòng tính riêng cho kỳ thủ đó; thanh là phần trăm số trận của kỳ thủ dùng đội này.' : 'Thanh là phần trăm số trận của đội dùng kỳ thủ đó. Chạm để xem số liệu riêng của kỳ thủ với đội này.'}</p>` + ctl(KC, o.k.length, r.length) + `<div class="lusrs">${r.map(([n, g, share, avg, t1, t3, d, id]) => srow({ic: lordImg(n, 'wxhp big'), name: esc(vn(n)) + (id === o.id ? ' <span class="lunow">đang xem</span>' : ''), sub: `${nt(g)} trận · top 3 ${pc(t3)} · top 1 ${pc(t1)}`, share, max: 100, avg, d: d != null ? d : avg - o.avg, pick: id && id !== o.id ? `data-pick="D:${id}"` : lordOf(n) && !id ? `data-pick="L:${lordOf(n).i}"` : ''})).join('')}</div>`);
  }
  if (t === 'sk') {
    const BC = {g: 2, p: 3, avg: 4, t1: 5, t3: 6}, r = tbl(o.sk, BC), mx = maxOf(r, 3);
    return box('Bí kỹ (kỹ năng kỳ thủ) hay dùng', '<p class="wxnote">Thanh là phần trăm số trận dùng bí kỹ đó. Chênh hạng so với cả đội.</p>' + ctl(BC, o.sk.length, r.length) + `<div class="lusrs">${r.map(([n, by, g, p, avg, t1, t3]) => srow({ic: thOf(n) ? itemImg(n) : lordImg(by, 'wxhp big'), name: esc(vn(n)), sub: `của ${esc(vn(by))} · ${nt(g)} trận · top 1 ${pc(t1)} · top 3 ${pc(t3)}`, share: p, max: mx, avg, d: avg - o.avg, pick: pickOf(n)})).join('')}</div>`);
  }
  if (t === 'tal') {
    const inf = o.tal.map(x => [x, talInfo(x[0])]), has = (k, v) => inf.some(([, i]) => i[k] === v);
    const tts = [['', 'Tất cả'], ['t', 'Thiên phú'], ['q', 'Trang bị']].filter(([v]) => !v || has('tt', v));
    const tcs = [['', 'Tất cả'], ...['1', '2', '3', 'g', 'x', 's'].filter(v => has('tc', v)).map(v => [v, TCV[v]])];
    if (!tts.some(([v]) => v === luTf.tt)) luTf.tt = '';
    if (!tcs.some(([v]) => v === luTf.tc)) luTf.tc = '';
    const rows = inf.filter(([, i]) => (!luTf.tt || i.tt === luTf.tt) && (!luTf.tc || i.tc === luTf.tc)).map(([x]) => x);
    const tag = n => { const i = talInfo(n); return i.tt === 'q' ? 'Trang bị · ' : TCV[i.tc] + ' · '; };
    return box('Thiên phú hay lấy', `<div class="lufl2"><span>Loại</span>${fseg('tt', tts)}</div><div class="lufl2"><span>Bậc</span>${fseg('tc', tcs)}</div>` + (rows.length ? S6(rows, n => itemImg(n), D ? tag : null) : '<p class="wxnote">Không có thiên phú nào khớp bộ lọc.</p>') + `<p class="wxnote">Thanh là phần trăm số trận lấy thẻ đó.${D ? ' Loại và bậc lấy từ dữ liệu chính thức của game.' : ' Loại và bậc hiện khi đã tải dữ liệu chính thức của game.'}</p>`);
  }
  if (t === 'eff') {
    const inf = o.eff.map(x => [x, effInfo(x[0])]);
    const ets = [['', 'Tất cả'], ...[...new Set(inf.map(([, i]) => i.et).filter(Boolean))].sort((a, b) => a - b).map(v => [v, 'Bậc ' + v])];
    const efs = [['', 'Tất cả'], ...[...new Set(inf.map(([, i]) => i.ef))].sort((a, b) => (a === '-' ? -1 : b === '-' ? 1 : a === '?' ? 1 : b === '?' ? -1 : FACS.indexOf(a) - FACS.indexOf(b))).map(v => [v, efName(v)])];
    if (!ets.some(([v]) => v === luTf.et)) luTf.et = '';
    if (!efs.some(([v]) => v === luTf.ef)) luTf.ef = '';
    const rows = inf.filter(([, i]) => (!luTf.et || i.et === luTf.et) && (!luTf.ef || i.ef === luTf.ef)).map(([x]) => x);
    const tag = n => { const i = effInfo(n); return i.et ? `Bậc ${i.et} · ${efName(i.ef)} · ` : ''; };
    return box('Bài hiệu ứng hay dùng', (D ? `<div class="lufl2"><span>Bậc</span>${fseg('et', ets)}</div><div class="lufl2"><span>Phe</span>${fseg('ef', efs)}</div>` : '') + (rows.length ? S6(rows, n => itemImg(n), D ? tag : null) : '<p class="wxnote">Không có lá nào khớp bộ lọc.</p>') + `<p class="wxnote">Thanh là phần trăm số trận có lá đó.${D ? ' Bậc và phe lấy từ dữ liệu chính thức của game.' : ''}</p>`);
  }
  if (t === 'ic') {
    const IC = {ni: 2, g: 1}, r = tbl(o.ic, IC);
    const rest = x => Math.max(0, 100 - x[3] - x[5] - x[7] - x[9]), four = r.some(x => rest(x) >= 0.5);
    return box('Mỗi tướng mặc mấy món', `<p class="wxnote">Thanh chia phần trăm số trận tướng đó mặc 0, 1, 2 hay 3 món lúc kết thúc trận${four ? ' (vài tướng có ô thứ tư, phần còn lại là 4 món)' : ''}; dưới thanh là hạng TB ứng với từng số món.</p><div class="luicl" aria-hidden="true">${[0, 1, 2, 3].map(i => `<span><i class="lus${i}"></i>${i} món</span>`).join('')}${four ? '<span><i class="lus4"></i>4 món</span>' : ''}</div><input class="luq" type="search" data-luq placeholder="Tìm tướng" aria-label="Tìm tướng" value="${esc(luQ)}">` + ctl(IC, o.ic.length, r.length) + `<div class="lusrs">${r.map(x => { const [n, g, avg] = x, p = [x[3], x[5], x[7], x[9]], a = [x[4], x[6], x[8], x[10]], q = (n + ' ' + vn(n)).toLowerCase(); return `<button class="lusr icr" data-q="${esc(q)}" ${pickOf(n)}${luQ && !qHit(q, luQ) ? ' hidden' : ''}><span class="lsi">${heroImg(n, 'wxhp big')}</span><span class="mid"><b>${esc(vn(n))}</b><small>TB ${nf(avg, 2)} món · ${nt(g)} trận</small><span class="luicb">${p.map((v, i) => v > 0 ? `<i class="lus${i}" style="flex:${v}" title="${i} món: ${pc(v)}"></i>` : '').join('')}${rest(x) >= 0.5 ? `<i class="lus4" style="flex:${rest(x)}" title="4 món: ${pc(rest(x))}"></i>` : ''}</span><span class="luica">${a.map((v, i) => `<span>${i}: ${p[i] > 0 ? nf(v, 2) : '—'}</span>`).join('')}</span></span></button>`; }).join('')}</div>`);
  }
  if (t === 'fm') {
    /* auctions sit between two rounds: after round 3, 7 and 11, before 4, 8 and 12 */
    const F = o.form, au = {}; F.a.forEach((k, i) => { if (k && i > 0) au[F.r[i - 1]] = k; });
    const auRow = {}; (o.au || []).forEach(a => { auRow[a[0]] = a; });
    const at = (i, n) => { const row = F.h.find(x => x[0] === n); return row ? row[1][i] : 0; };
    const cards = F.r.map((r, i) => {
      const hs = F.h.map(([n, v]) => [n, v[i]]).filter(x => x[1] >= 15).sort((a, b) => b[1] - a[1]);
      const nw = n => i > 0 && at(i - 1, n) < 15;
      const gone = i > 0 ? F.h.filter(([n, v]) => v[i - 1] >= 40 && v[i] < 15).map(x => x[0]) : [];
      return `<div class="lufm"><div class="lufm-h"><b>Vòng ${r}</b><span class="ch">Kỳ thủ ~cấp ${F.l[i]}</span>${i > 0 && F.a[i] ? `<span class="ch au">Vừa đấu giá lần ${F.a[i]}</span>` : ''}</div>${hs.length ? `<div class="lufm-t">${hs.map(([n, p]) => `<button ${pickOf(n)} class="${p >= 50 ? 'on' : ''}${nw(n) ? ' nw' : ''}">${heroImg(n)}<span class="nm">${esc(vn(n))}</span><span class="pc">${p}%</span></button>`).join('')}</div>` : '<p class="wxnote">Chưa có tướng nào của đội thường lên sân.</p>'}${gone.length ? `<p class="lufm-g">Thường đã bỏ: ${gone.map(n => esc(vn(n))).join(', ')}</p>` : ''}</div>` + (au[r] ? `<div class="lufm-au"><b>Đấu giá lần ${au[r]}</b><span>sau vòng ${r}${auRow[au[r]] ? ` · hay lấy ${auRow[au[r]][3].slice().sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => esc(vn(x[0]))).join(', ')}` : ''}</span></div>` : '');
    });
    return box('Thành hình qua từng vòng', `<p class="wxnote">Mỗi ô là phần trăm số trận đang có tướng đó trên sân ở vòng ấy (chỉ hiện từ 15%). Viền vàng: từ 50% trở lên. Dấu chấm xanh: tướng mới lên so với vòng trước.</p>` + cards.join(''));
  }
  if (t === 'bd') {
    const short = n => { const v = vn(n), i = v.lastIndexOf(' · '); return i > 0 ? v.slice(i + 3) : v; };
    /* the 7 x 4 board as DataWXQ draws it: square tiles in offset rows, portrait, name, items along the bottom, gold edge when awakened */
    const board = (b, bi) => {
      const at = {}; b.forEach(c => { at[c[0] + ':' + c[1]] = c; });
      let cells = '';
      for (let z = 3; z >= 0; z--) for (let x = 0; x < 7; x++) {
        const c = at[x + ':' + z], area = `grid-area:${4 - z} / ${1 + 2 * x + (z % 2 === 0 ? 1 : 0)} / auto / span 2`;
        cells += c ? `<button class="bt${c[3] ? ' aw' : ''}" ${pickOf(c[2])} style="${area};--tc:${TCOL[heroQ(c[2])] || '#475569'}" aria-label="${esc(vn(c[2]))}${c[4].length ? ': ' + esc(c[4].map(vn).join(', ')) : ''}">${heroImg(c[2], 'bp')}<span class="nm">${esc(short(c[2]))}</span>${c[4].length ? `<span class="its">${c[4].slice(0, 4).map(n => itemImg(n)).join('')}</span>` : ''}</button>` : `<span class="bt e" style="${area}"></span>`;
      }
      const it = b.filter(c => c[4].length).sort((p, q) => q[1] - p[1] || p[0] - q[0]);
      return `<div class="lubdw"><div class="lubd2" role="group" aria-label="Bàn cờ trận ${bi + 1}">${cells}</div>${it.length ? `<div class="lubdi">${it.map(([x, z, n, aw, items]) => `<div>${heroImg(n)}<b>${esc(vn(n))}</b>${items.map(q => `<span>${itemImg(q)}${esc(vn(q))}</span>`).join('')}</div>`).join('')}</div>` : ''}</div>`;
    };
    return box('Bàn cờ tham khảo', `<p class="wxnote">Cách xếp và trang bị lúc kết thúc của ${o.bd.length} trận thật gần đây nhất với đội này. Hàng trên cùng là hàng sau. Viền vàng là tướng đã thức tỉnh. Chạm vào ô để xem tướng.</p>` + o.bd.map((b, i) => `<h4 class="luh4">Trận ${i + 1}</h4>${board(b, i)}`).join(''));
  }
  return '';
}
function luView(o) {
  const tabs = LUTABS.filter(([t]) => tabOn(o, t));
  if (!tabs.some(([t]) => t === luTab)) luTab = 'play';
  let h = `<div class="wxd" style="--fc:${fcol(o.fx || '无阵营')}"><div class="wxd-hd"><h2 id="wxTitle">${esc(luShort(o))}</h2><div class="wxd-zh" lang="zh">${esc(o.t)}</div><div class="wxd-meta">${[o.fx ? facMeta(o.fx) : 'Không theo phe', o.by ? `${nt(o.g)} trận với ${esc(vn(o.by))}` : nt(o.g) + ' trận', o.v ? o.v + ' biến thể' : '', `${LU.days} ngày đến ${LU.at.split('-').reverse().slice(0, 2).join('/')}`].filter(Boolean).join('<i>·</i>')}</div></div>`;
  if (o.by) h += `<p class="wxnote lubyn">${lordImg(o.by, 'wxhp')}<span>Số liệu tính trên các trận dùng kỳ thủ <b>${esc(vn(o.by))}</b>: đội này chiếm ${pc(o.pick)} số trận của kỳ thủ.${o.detBy === '' ? ' Các thẻ chi tiết lấy từ số liệu chung của đội (mọi kỳ thủ).' : o.detBy && o.detBy !== o.by ? ` Các thẻ chi tiết lấy từ số liệu của ${esc(vn(o.detBy))} với cùng bộ tướng.` : o.detBy == null ? ' Đội này chưa có thẻ chi tiết.' : ''}</span></p>`;
  else if (o.ks.length) h += `<div class="lulkr">${o.ks.map(([n, p]) => `<button class="lulkc" ${lordOf(n) ? `data-pick="L:${lordOf(n).i}"` : 'disabled'}>${lordImg(n, 'wxhp')}<b>${esc(vn(n))}</b><small>${pc(p)}</small></button>`).join('')}</div>`;
  h += luTeam(o, 'big');
  h += `<div class="lukpi">${['pick', 'avg', 'top3', 'top1'].map(m => `<div><span>${MET[m][0]}</span><b>${metTxt(o, m)}</b><small>hạng ${rankIn(o, m)}/${luPeers(o).length}</small></div>`).join('')}</div>`;
  const ti = tabs.findIndex(([t]) => t === luTab);
  h += `<div class="lutabw"><button class="luta" data-luta="-1" aria-label="Thẻ trước"${ti <= 0 ? ' disabled' : ''}>‹</button><div class="lutabs" role="tablist" aria-label="Số liệu đội hình">${tabs.map(([t, n]) => `<button role="tab" data-lut="${t}" aria-selected="${t === luTab}">${n}</button>`).join('')}</div><button class="luta" data-luta="1" aria-label="Thẻ sau"${ti >= tabs.length - 1 ? ' disabled' : ''}>›</button></div>`;
  h += `<div class="lutab" role="tabpanel">${tabBody(o, luTab)}</div>`;
  if (o.base != null) h += `<button class="wxlink lubk" data-pick="D:${o.base}">Xem số liệu chung của đội này (mọi kỳ thủ) ›</button>`;
  if (!o.by) { const mine = LU.E.filter(x => x.key === o.key).sort((a, b) => b.g - a.g); if (mine.length && luTab !== 'k') h += box('Số liệu riêng theo từng kỳ thủ', `<div class="lukl">${mine.map(x => `<button class="lurow" data-pick="D:${x.id}"><span class="por">${lordImg(x.by, 'wxhp')}</span><span class="mid"><b>${esc(vn(x.by))}</b><small>${nt(x.g)} trận · hạng TB ${nf(x.avg, 2)} · top 3 ${pc(x.top3)} · ${pc(x.pick)} số trận của kỳ thủ</small></span></button>`).join('')}</div>`); }
  return h + `<button class="wxlink lubk" data-pick="D:all">‹ Về danh sách đội hình</button>` + srcNote() + '</div>';
}
/* extra boxes for the lord and hero pages */
function lordStats(l) {
  const k = LU.K[l.n], kn = LU.KN[l.n]; if (!k && !kn) return '';
  const rk = k ? Object.values(LU.K).filter(x => x[1] < k[1]).length + 1 : 0;
  const used = LU.E.filter(o => o.by === l.n).sort((a, b) => b.g - a.g);
  const tier = (i, t) => k[i] ? `<div><span>${t}</span><b class="lutier t${k[i]}">${k[i]}</b><small>DataWXQ</small></div>` : '';
  let b = k ? `<div class="lukpi">${tier(4, 'Bậc sức mạnh')}${tier(5, 'Bậc phổ biến')}${tier(6, 'Bậc về nhất')}<div><span>Hạng TB</span><b>${nf(k[1], 2)}</b><small>hạng ${rk}/${Object.keys(LU.K).length}</small></div></div><div class="lukpi"><div><span>Tỉ lệ chọn</span><b>${pc(k[0])}</b><small>${LU.days} ngày</small></div><div><span>Top 3</span><b>${pc(k[3])}</b><small>vào top 3</small></div><div><span>Top 1</span><b>${pc(k[2])}</b><small>về nhất</small></div><div><span>Đội hình</span><b>${used.length}</b><small>từ ${LU.min} trận</small></div></div>` : '';
  if (kn) b += `<div class="lunote"><b>${esc(kn[0])}</b><p>${noteHtml(kn[1])}</p></div>`;
  if (used.length) {
    const max = Math.max(...used.map(o => o.pick), 1);
    b += `<h4 class="luh4">Mọi đội hình của ${esc(vn(l.n))} <em>${used.length}</em></h4><p class="wxnote">Xếp theo số trận. Thanh là phần trăm số trận của kỳ thủ này dùng đội đó; chạm để xem cách vận hành.</p><div class="lukl">${used.map(o => `<button class="lurow" data-pick="D:${o.id}"><span class="por">${heroImg(o.carry, 'wxhp')}</span><span class="mid"><b>${esc(luName(o))}</b><small>${nt(o.g)} trận · hạng TB ${nf(o.avg, 2)} · top 3 ${pc(o.top3)}${o.detBy == null ? ' · chưa có thẻ chi tiết' : ''}</small><span class="bar"><i style="width:${(o.pick / max * 100).toFixed(1)}%"></i><em>${pc(o.pick)}</em></span></span></button>`).join('')}</div><button class="wxlink lubk" data-lukgo="${esc(l.n)}">Xem các đội này dạng thẻ trong tab Đội hình ›</button>`;
  }
  return box('Cách dùng và số liệu Mùa 2', b);
}
function heroStats(c) {
  const s = LU.HS[c.n]; if (!s) return '';
  const seen = new Set(), used = LU.L.concat(LU.E.filter(o => o.base == null).sort((a, b) => b.g - a.g)).filter(o => o.h.some(h => h[0] === c.n) && !seen.has(o.key) && seen.add(o.key)).sort((a, b) => b.g - a.g).slice(0, 15);
  let b = `<div class="lukpi"><div><span>Hạng TB</span><b>${nf(s[1], 2)}</b><small>khi có mặt</small></div><div><span>Top 3</span><b>${pc(s[3])}</b><small>top 1 ${pc(s[2])}</small></div><div><span>Ra sân</span><b>${pc(s[0])}</b><small>${nt(s[5])} trận</small></div><div><span>Cấp TB</span><b>${s[4]}</b><small>cuối trận</small></div></div>`;
  if (used.length) b += `<h4 class="luh4">Có trong đội hình</h4><div class="lukl">${used.map(o => `<button class="lurow" data-pick="D:${o.id}"><span class="por">${heroImg(o.carry, 'wxhp')}</span><span class="mid"><b>${esc(luName(o))}</b><small>${o.carry === c.n ? 'chủ lực · ' : ''}${o.by ? esc(vn(o.by)) + ' · ' : ''}${nt(o.g)} trận · hạng TB ${nf(o.avg, 2)}</small></span></button>`).join('')}</div><button class="wxlink lubk" data-luhgo="${esc(c.n)}">Xem mọi đội có ${esc(vn(c.n))} trong tab Đội hình ›</button>`;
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
    $('wxPkF').innerHTML = sel('s', [['', LU.L.length + ' đội phổ biến'], ['all', 'Tất cả đội hình']]) + sel('k', lordOpts()) + sel('a', facOpts()) + sel('b', banOpts()) + sel('m', Object.entries(MET).map(([k, v]) => [k, 'Xếp theo ' + v[0].toLowerCase()])); $('wxPkF').hidden = false;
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
/* redraw, keeping the control the person touched at the same place on screen */
function keep(sel, el) {
  const m = document.querySelector('main'), y = el && el.getBoundingClientRect ? el.getBoundingClientRect().top : null;
  draw();
  const n = $('wxView').querySelector(sel);
  if (m && n && y != null) m.scrollTop += n.getBoundingClientRect().top - y;
}
/* open a lineup tab, keep the tab bar where it was and bring the chosen tab into view */
function goTab(t, el) {
  luTab = t; luQ = '';
  keep('.lutabw', el && el.closest && el.closest('.lutabw') ? $('wxView').querySelector('.lutabw') : el);
  const nb = $('wxView').querySelector(`[data-lut="${t}"]`);
  if (nb) { const bar = nb.parentElement; bar.scrollLeft = nb.offsetLeft - (bar.clientWidth - nb.offsetWidth) / 2; }
}
function wire() {
  $('gmSeg').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; LS('gmView', b.dataset.g); setView(b.dataset.g); };
  $('wxView').addEventListener('click', e => { if (e.target.closest('[data-newsre]')) { e.preventDefault(); NEWS = NEWS && Object.assign({}, NEWS, {t: 0}); newsRefresh(true); $('wxView').innerHTML = newsView(); } });
  $('wxCats').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; st.cat = b.dataset.cat; kwOpen = ''; awOn = false; save(); draw(); b.scrollIntoView({inline: 'nearest', block: 'nearest'}); const m = document.querySelector('main'), top = $('gmCards').offsetTop; if (m.scrollTop > top) m.scrollTop = top; };
  $('wxPickBtn').onclick = openPick;
  $('wxPrev').onclick = () => step(-1);
  $('wxNext').onclick = () => step(1);
  $('wxStat').onclick = e => { if (e.target.closest('#wxReload')) load(true); };
  $('wxView').onclick = e => {
    const a = e.target.closest('[data-aw]'); if (a) { awOn = a.dataset.aw === '1'; draw(); return; }
    const k = e.target.closest('[data-kw]'); if (k) { kwOpen = kwOpen === k.dataset.kw ? '' : k.dataset.kw; const y = k.getBoundingClientRect().top; draw(); const k2 = $('wxView').querySelector(`[data-kw="${CSS.escape(k.dataset.kw)}"]`); if (k2) document.querySelector('main').scrollTop += k2.getBoundingClientRect().top - y; return; }
    const lt = e.target.closest('[data-lut]'); if (lt) { goTab(lt.dataset.lut, lt); return; }
    const la = e.target.closest('[data-luta]'); if (la) { const ts = [...$('wxView').querySelectorAll('[data-lut]')].map(b => b.dataset.lut), i = ts.indexOf(luTab) + +la.dataset.luta; if (ts[i]) goTab(ts[i], la); return; }
    const tg = e.target.closest('[data-tiptag]'); if (tg) { tipTag = tg.dataset.tiptag; keep(`[data-tiptag="${tipTag}"]`, tg); return; }
    if (e.target.closest('[data-tipsre]')) { e.preventDefault(); tipsRefresh(true); $('wxView').innerHTML = tipsView(); return; }
    const rt = e.target.closest('[data-rkt]'); if (rt) { rkTab = rt.dataset.rkt; rkMore = 40; LS('wxRk', rkTab); keep(`[data-rkt="${rkTab}"]`, rt); return; }
    const ra = e.target.closest('[data-rka]'); if (ra) { rkAu = +ra.dataset.rka; rkMore = 40; keep(`[data-rka="${rkAu}"]`, ra); return; }
    const rm = e.target.closest('[data-rkmore]'); if (rm) { rkMore += 40; keep('[data-rkmore]', rm); return; }
    const lb = e.target.closest('[data-lusub]'); if (lb) { const [k, v] = lb.dataset.lusub.split(':'); luSub[k] = +v; keep(`[data-lusub="${lb.dataset.lusub}"]`, lb); return; }
    const ld = e.target.closest('[data-ludir]'); if (ld) { const sl = ld.parentElement.querySelector('select[data-lusk]'), k = sl ? sl.value : luSk, cur = k === luSk ? luDir : (SKUP.has(k) ? 1 : -1); luSk = k; luDir = -cur; keep('[data-ludir]', ld); return; }
    const lf = e.target.closest('[data-lutf]'); if (lf) { const [k, v] = lf.dataset.lutf.split(':'); luTf[k] = v; keep(`[data-lutf="${lf.dataset.lutf}"]`, lf); return; }
    const tm = e.target.closest('[data-lutm]'); if (tm) { luTier = tm.dataset.lutm; keep(`[data-lutm="${luTier}"]`, tm); return; }
    const lv = e.target.closest('[data-luv]'); if (lv) { FL('D').vw = lv.dataset.luv; save(); keep(`[data-luv="${lv.dataset.luv}"]`, lv); return; }
    const lx = e.target.closest('[data-luhx]'); if (lx) { const f = FL('D'), n = lx.dataset.luhx; f.hs = n === '*' ? [] : luHs().filter(x => x !== n); save(); keep('#luList h3', $('wxView').querySelector('#luList h3')); drawTop(); return; }
    if (e.target.closest('[data-lumore]')) { luMore += 24; keep('#luList h3', $('wxView').querySelector('#luList h3')); return; }
    const hg = e.target.closest('[data-luhgo]'); if (hg) { const f = FL('D'); f.hs = [hg.dataset.luhgo]; f.s = 'all'; f.k = ''; f.a = ''; f.b = ''; select('D', 'all'); drawTop(); return; }
    const lm = e.target.closest('button[data-lum]'); if (lm) { FL('D').m = lm.dataset.lum; save(); keep(`[data-lum="${lm.dataset.lum}"]`, lm); drawTop(); return; }
    const ls = e.target.closest('[data-lus]'); if (ls) { FL('D').s = ls.dataset.lus; FL('D').k = ''; luMore = 24; save(); keep(`[data-lus="${ls.dataset.lus}"]`, ls); drawTop(); return; }
    const lg = e.target.closest('[data-lukgo]'); if (lg) { const f = FL('D'); f.k = lg.dataset.lukgo; f.a = ''; f.hs = []; f.b = ''; f.vw = 'card'; select('D', 'all'); drawTop(); return; }
    const pt = e.target.closest('[data-lupt]'); if (pt) { luSel = +pt.dataset.lupt; $('luScat').innerHTML = luScatter(luSel); return; }
    const cp = e.target.closest('[data-copy]'); if (cp) { const t = cp.dataset.copy, was = cp.innerHTML, done = ok => { cp.textContent = ok ? 'Đã chép' : 'Chép tay: ' + t; setTimeout(() => { cp.innerHTML = was; }, 1800); }; try { navigator.clipboard.writeText(t).then(() => done(true), () => done(false)); } catch (er) { done(false); } return; }
    if (e.target.closest('[data-lufl]')) { luFl = !luFl; keep('[data-lufl]', e.target.closest('[data-lufl]')); return; }
    const lc = e.target.closest('[data-luclr]'); if (lc) { const f = FL('D'), k = lc.dataset.luclr; if (k === '*') { f.k = ''; f.a = ''; f.b = ''; f.hs = []; } else f[k] = ''; luMore = 24; save(); keep('#luList h3', $('wxView').querySelector('#luList h3')); drawTop(); return; }
    const j = e.target.closest('[data-jump]'); if (j) { const t = $(j.dataset.jump); if (t) t.scrollIntoView({block: 'start', behavior: 'smooth'}); return; }
    if (e.target.closest('[data-zh]')) { $('gmCards').classList.toggle('zh'); draw(); return; }
    const p = e.target.closest('[data-pick]'); if (p && !p.disabled) { const [cat, id] = p.dataset.pick.split(':'); select(cat, isNaN(+id) ? id : +id); }
  };
  $('wxView').addEventListener('change', e => {
    const k = e.target.closest('select[data-lusk]'); if (k) { luSk = k.value; luDir = SKUP.has(luSk) ? 1 : -1; keep('select[data-lusk]', k); return; }
    const m = e.target.closest('select[data-lumn]'); if (m) { luTmin = +m.value; keep('select[data-lumn]', m); }
  });
  // Cuồng triều kim cương: the calculator keeps what was typed
  const dzIn = e => {
    const f = e.target.closest('[data-dz]'); if (!f) return;
    const z = dzState(), k = f.dataset.dz;
    if (k === 'room') { z.room = f.value; const rm = DZ_ROOMS.find(r => r[0] === f.value); if (rm) { z.b = rm[3]; const bi = $('wxView').querySelector('[data-dz="b"]'); if (bi) { bi.value = rm[3]; bi.nextElementSibling.textContent = `từ ${dzn(rm[2])} đến ${dzn(rm[3])}`; } } }
    else z[k] = f.value === '' ? '' : Math.max(0, +f.value || 0);
    LS('wxDz', z); dzCalc();
  };
  $('wxView').addEventListener('input', dzIn);
  $('wxView').addEventListener('change', e => { if (e.target.closest('select[data-dz]')) dzIn(e); });
  $('wxView').addEventListener('input', e => { const q = e.target.closest('[data-luq]'); if (!q) return; luQ = q.value; $('wxView').querySelectorAll('.lusr[data-q],.rkr[data-q]').forEach(r => { r.hidden = !!luQ && !qHit(r.dataset.q, luQ); }); });
  $('wxView').addEventListener('input', e => { const q = e.target.closest('[data-tipq]'); if (!q) return; tipQ = q.value; $('wxView').querySelectorAll('.tip[data-q]').forEach(r => { r.hidden = !!tipQ && !qHit(r.dataset.q, tipQ); }); });
  $('wxView').addEventListener('change', e => { const s = e.target.closest('[data-luf],[data-luk],[data-lun],[data-lub],[data-luh],select[data-lum]'); if (!s) return; const f = FL('D'); if (s.hasAttribute('data-lum')) f.m = s.value; else if (s.hasAttribute('data-luf')) f.a = s.value; else if (s.hasAttribute('data-luk')) f.k = s.value; else if (s.hasAttribute('data-lub')) f.b = s.value; else if (s.hasAttribute('data-luh')) { if (s.value) f.hs = luHs().concat(s.value); } else f.n = s.value; luMore = 24; save(); keep('#luList h3', $('wxView').querySelector('#luList h3')); drawTop(); });
  $('wxView').addEventListener('keydown', e => { const kp = e.target.closest('[role=button][data-pick]:not(button)'); if (kp && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); kp.click(); return; } const pt = e.target.closest('[data-lupt]'); if (pt && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); luSel = +pt.dataset.lupt; $('luScat').innerHTML = luScatter(luSel); const n = $('luScat').querySelector(`[data-lupt="${luSel}"]`); if (n) n.focus(); } });
  let sx = 0, sy = 0;
  $('wxView').addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, {passive: true});
  $('wxView').addEventListener('touchend', e => {
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy, flick = Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy);
    if (!flick) return;
    if (e.target.closest('[data-swipe]')) { step(dx < 0 ? 1 : -1); return; }
    if (e.target.closest('.lutab') && !e.target.closest('.luform, .lufc, input, select')) { const ts = [...$('wxView').querySelectorAll('[data-lut]')].map(b => b.dataset.lut), n = ts[ts.indexOf(luTab) + (dx < 0 ? 1 : -1)]; if (n) goTab(n, $('wxView').querySelector('.lutabw')); }
  }, {passive: true});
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
/* every card name in the data on the phone (newer than the list built into the app when the game adds cards), in the
   Vietnamese the app uses: for "Dịch video" */
window.WXQ_names = () => {
  let d = D;
  if (!d) { const c = LS('wxqData2'); d = c && c.d; }
  const out = {};
  if (!d || !d.H) return out;
  const put = n => { const c = clean(n); if (c && !out[c]) { const v = viOf(c); if (v) out[c] = v; } };
  for (const k of ['H', 'T', 'Q', 'E']) (d[k] || []).forEach(c => { put(c.n); if (c.sk && c.sk.n) put(c.sk.n); });
  (d.L || []).forEach(l => { put(l.n); (l.sec || []).forEach(s => (s.c || []).forEach(c => put(c.n))); });
  return out;
};
window.WXQ = {lu: LU, luList, luNewer, talentFac, tcls, FACS, load, boot, onShow: () => { syncMode(); if (!$('gmCards').hidden && $('v-gm').classList.contains('on')) boot(); }, open: window.WXQ_open, pick: openPick, select, get data() { return D; }, get state() { return st; }, slim, clean, hash};
init();
})();
