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
  for (const l of raw.lords || []) D.L.push({i: l.lordId, n: l.name, ic: l.icon || l.avatar || '', po: l.portraitV2 || l.portrait || '', sec: (l.talent || []).map(s => ({n: s.name, ic: s.icon || '', c: (s.cards || []).map(c => Object.assign(base(c), {pvc: (c.previewCards || []).map(base)}))}))});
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
  if (!D || Date.now() - stamp > 6 * 3600e3) load();
}


/* ---------- state ---------- */
const SV = 'M0 0h24v24H0z';
const ICON = {
  H: '<path d="M4 20l7-7M14.5 3.5L20.5 3.5 20.5 9.5 9 21 3 15z" fill="none"/><path d="M20 4L10 14M15 19l-3-3"/>',
  Q: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/><path d="M12 7v10M8.5 11h7"/>',
  T: '<path d="M12 3l2.4 5.6L20 9.3l-4.4 3.9 1.3 5.8L12 16l-4.9 3 1.3-5.8L4 9.3l5.6-.7z"/>',
  E: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  L: '<path d="M9 21h6M8 18h8l-1-5h-6zM10 13V9a2 2 0 1 1 4 0v4M12 3v2"/>',
  S: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>'
};
const svg = (d, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const CATS = [['H', 'Tướng', 'tướng'], ['Q', 'Trang bị', 'trang bị'], ['T', 'Thiên phú', 'thiên phú'], ['E', 'Hiệu ứng', 'bài hiệu ứng'], ['L', 'Kỳ thủ', 'kỳ thủ'], ['S', 'Mùa 2 đổi gì', '']];
const CATN = Object.fromEntries(CATS.map(c => [c[0], c]));
let st = Object.assign({cat: 'H', cur: {}, f: {}}, LS('wxSt2') || {});
const save = () => LS('wxSt2', {cat: st.cat, cur: st.cur, f: st.f});
const FL = cat => st.f[cat] || (st.f[cat] = {a: '', q: '', s: ''});
const chgOf = id => S2.chg[id];
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const QORDER = ['基础装备', '普通装备', '阵营装备', '天赋装备', '英雄或棋手装备'];
const listOf = cat => !D ? [] : cat === 'L' ? D.L : D[cat] || [];
function filtered(cat, q = '') {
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
  const all = listOf(cat), id = st.cur[cat];
  return all.find(c => String(c.i) === String(id)) || filtered(cat)[0] || all[0] || null;
}
function step(d) {
  const l = filtered(st.cat), c = current(); if (!l.length || !c) return;
  let i = l.findIndex(x => x.i === c.i);
  i = i < 0 ? 0 : (i + d + l.length) % l.length;
  select(st.cat, l[i].i);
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
  const f = FL(st.cat), nf = [f.a, f.q, f.s, f.p].filter(Boolean).length;
  const pos = c ? l.findIndex(x => x.i === c.i) + 1 : 0;
  $('wxPickBtn').innerHTML = `${svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', 'sic')}<span class="lb"><small>Đổi ${unit} · ${pos ? pos + '/' : ''}${l.length}${nf ? ' đang lọc' : ''}</small><b>${c ? esc(viName(c.n)) : '—'}</b></span>${svg('<path d="M7 10l5 5 5-5"/>', 'dn')}`;
}
function draw() {
  if (!$('wxCats')) return;
  drawTop(); drawStat(); syncMode();
  const v = $('wxView');
  if (!D) { v.innerHTML = loading ? '<div class="wxempty"><span class="wxspin"></span> Đang tải thẻ bài…</div>' : '<div class="wxempty">Cần mạng để tải dữ liệu thẻ bài lần đầu. Sau đó app giữ lại để xem khi không có mạng.</div>'; return; }
  if (st.cat === 'S') { v.innerHTML = changesView(); return; }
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

/* ---------- picker ---------- */
let pk = {cat: 'H', q: '', mode: 'grid', open: ''};
function openPick() { pk = {cat: st.cat, q: '', mode: 'grid', open: ''}; $('wxPick').hidden = false; drawPick(); setTimeout(() => { const s = $('wxPick').querySelector('.sel'); if (s) s.scrollIntoView({block: 'center'}); }, 30); }
function closePick() { $('wxPick').hidden = true; }
function drawPick() {
  const cat = pk.cat, [, name, unit] = CATN[cat], f = FL(cat), all = listOf(cat), cur = current(cat);
  $('wxPkTitle').innerHTML = `Chọn ${unit} <span class="cnt">${all.length}</span>`;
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
    const j = e.target.closest('[data-jump]'); if (j) { const t = $(j.dataset.jump); if (t) t.scrollIntoView({block: 'start', behavior: 'smooth'}); return; }
    if (e.target.closest('[data-zh]')) { $('gmCards').classList.toggle('zh'); draw(); return; }
    const p = e.target.closest('[data-pick]'); if (p && !p.disabled) { const [cat, id] = p.dataset.pick.split(':'); select(cat, isNaN(+id) ? id : +id); }
  };
  let sx = 0, sy = 0;
  $('wxView').addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, {passive: true});
  $('wxView').addEventListener('touchend', e => { if (!e.target.closest('[data-swipe]')) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1); }, {passive: true});
  $('wxPick').onclick = e => {
    if (e.target.closest('[data-close]')) return closePick();
    const m = e.target.closest('[data-mode]'); if (m) { pk.mode = m.dataset.mode; drawPick(); return; }
    const tr = e.target.closest('[data-tree]'); if (tr) { pk.open = pk.open === tr.dataset.tree ? '' : tr.dataset.tree; drawPick(); return; }
    const p = e.target.closest('[data-pick]'); if (p) { const [cat, id] = p.dataset.pick.split(':'); closePick(); select(cat, +id); }
  };
  $('wxPkF').onchange = e => { const s = e.target.closest('[data-f]'); if (!s) return; FL(pk.cat)[s.dataset.f] = s.value; save(); drawPick(); drawTop(); };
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
window.WXQ = {talentFac, tcls, FACS, load, boot, onShow: () => { syncMode(); if (!$('gmCards').hidden && $('v-gm').classList.contains('on')) boot(); }, open: window.WXQ_open, pick: openPick, select, get data() { return D; }, get state() { return st; }, slim, clean, hash};
init();
})();
