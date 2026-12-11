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
const fmt = s => esc(fill(s)).replace(KWRE, '<b>$1</b>').replace(/\n/g, '<br>');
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
  for (const c of raw.talentCards || []) { const t = c.talentCard || {}; D.T.push(Object.assign(base(c), {gp: t.grpName || '', gd: t.grpDesc || '', sg: c.talentStageDesc || '', op: c.talentOptionName || '', src: (c.sourceCards || []).map(mini)})); }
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
function index() {
  IDX = {}; KWD = {};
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
    try { localStorage.setItem('pd_wxqData', JSON.stringify({t: stamp, d: D})); } catch (e) {}
    console.log('PD-WXQ loaded ' + [D.H.length, D.T.length, D.Q.length, D.E.length, D.L.length].join('/'));
  } catch (e) { loadErr = (e && e.message) || String(e); console.log('PD-WXQ load error ' + loadErr); }
  loading = false; draw();
}
function boot() {
  if (D) return;
  const c = LS('wxqData');
  if (c && c.d && c.d.H) { D = c.d; stamp = c.t; index(); }
  draw();
  if (!D || Date.now() - stamp > 6 * 3600e3) load();
}

/* ---------- list ---------- */
const CATS = [['H', 'Tướng'], ['T', 'Thiên phú'], ['Q', 'Trang bị'], ['E', 'Bài hiệu ứng'], ['L', 'Kỳ thủ'], ['S', 'Thay đổi Mùa 2']];
let st = Object.assign({cat: 'H', f1: '', f2: '', q: ''}, LS('wxSt') || {});
const save = () => LS('wxSt', {cat: st.cat, f1: st.f1, f2: st.f2});
const chgOf = id => S2.chg[id];
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
function filters() {
  const list = D ? (st.cat === 'L' || st.cat === 'S' ? [] : D[st.cat]) : [];
  const uniq = k => [...new Set(list.map(c => c[k]).filter(Boolean))];
  const tiers = [...new Set(list.map(c => c.q))].filter(Boolean).sort((a, b) => a - b);
  let f1 = [], f2 = [];
  if (st.cat === 'H' || st.cat === 'E') f1 = [['', 'Mọi phe'], ...FACS.filter(f => list.some(c => c.f === f)).map(f => [f, viName(f), fcol(f)]), ...uniq('f').filter(f => !FACS.includes(f)).map(f => [f, viName(f), fcol(f)])];
  if (st.cat === 'T') f1 = [['', 'Mọi gói'], ...uniq('gp').map(g => [g, viName(g)])];
  if (st.cat === 'Q') f1 = [['', 'Mọi loại'], ...uniq('st').map(g => [g, viName(g)])];
  if (st.cat === 'Q') f2 = [['', 'Mọi nhóm'], ...uniq('et').map(g => ['e:' + g, viName(g)])];
  else if (list.length) f2 = [['', 'Mọi bậc'], ...tiers.map(t => ['q:' + t, 'Bậc ' + t, TCOL[t]])];
  if (list.length) f2.push(['new', 'Mới ở Mùa 2'], ['chg', 'Đã đổi']);
  const chip = (k, n, col, cur, attr) => `<button class="chip" data-${attr}="${esc(k)}"${col ? ` data-c style="--lc:${col}"` : ''} aria-pressed="${k === cur}">${esc(n)}</button>`;
  $('wxF1').innerHTML = f1.map(([k, n, c]) => chip(k, n, c, st.f1, 'f1')).join('');
  $('wxF2').innerHTML = f2.map(([k, n, c]) => chip(k, n, c, st.f2, 'f2')).join('');
  $('wxF1').hidden = !f1.length; $('wxF2').hidden = !f2.length;
}
const tile = (c, t, extra = '') => {
  const ch = chgOf(c.i), cls = t === 'H' ? 'hero' : '';
  const b = ch ? (ch.k === 'new' ? '<span class="wxbadge">Mới</span>' : ch.k === 'form' ? '<span class="wxbadge">Dạng mới</span>' : '<span class="wxbadge chg">Đổi</span>') : '';
  return `<button class="wxt ${cls}" data-id="${c.i}" style="--tc:${TCOL[c.q] || '#64748b'}"><span class="im">${IMG(c.th, '')}</span>${b}<b>${esc(viName(c.n))}</b><small lang="zh">${esc(c.n)}${c.q ? ' · bậc ' + c.q : ''}</small>${extra}</button>`;
};
function rows() {
  let list = D[st.cat].slice();
  if (st.f1) list = list.filter(c => st.cat === 'T' ? c.gp === st.f1 : st.cat === 'Q' ? c.st === st.f1 : c.f === st.f1);
  if (st.f2.startsWith('q:')) list = list.filter(c => c.q === +st.f2.slice(2));
  if (st.f2.startsWith('e:')) list = list.filter(c => c.et === st.f2.slice(2));
  if (st.f2 === 'new') list = list.filter(c => chgOf(c.i) && chgOf(c.i).k !== 'chg');
  if (st.f2 === 'chg') list = list.filter(c => chgOf(c.i) && chgOf(c.i).k === 'chg');
  const q = norm(st.q.trim());
  if (q) list = list.filter(c => norm([c.n, viName(c.n), clean(c.d), viOf(c.d), c.f, viOf(c.f)].join(' ')).includes(q));
  if (st.cat === 'H') list.sort((a, b) => a.q - b.q || FACS.indexOf(a.f) - FACS.indexOf(b.f));
  else if (st.cat !== 'T') list.sort((a, b) => a.q - b.q);
  return list;
}
function drawLords() {
  const q = norm(st.q.trim());
  const ls = D.L.filter(l => !q || norm(l.n + ' ' + viName(l.n) + ' ' + l.sec.map(s => s.c.map(c => c.n + ' ' + viName(c.n)).join(' ')).join(' ')).includes(q));
  return ls.map(l => `<button class="wxlord" data-lord="${l.i}"><span class="po">${IMG(l.ic || l.po, '')}</span><span class="tx"><b>${esc(viName(l.n))}</b> <small lang="zh">${esc(l.n)}</small><span>${l.sec.map(s => esc(viName(s.n)) + ': ' + s.c.map(c => esc(viName(c.n))).join(', ')).join(' · ')}</span></span></button>`).join('') || '<div class="empty">Không có kỳ thủ nào khớp.</div>';
}
function drawChanges() {
  const groups = {H: [[], [], []], T: [[], []], Q: [[], []], E: [[], []], LC: [[], []]};
  for (const [id, v] of Object.entries(S2.chg)) {
    const x = IDX[id]; if (!x) continue;
    const g = groups[x.t]; if (!g) continue;
    (v.k === 'new' ? g[0] : v.k === 'form' ? g[2] || g[0] : g[1]).push([x.c, x.t, v]);
  }
  const sec = (title, arr, note = '') => arr.length ? `<h2>${esc(title)} <small class="wxn">${arr.length}</small></h2>${note ? `<p class="note">${note}</p>` : ''}<div class="wxgrid">${arr.map(([c, t, v]) => tile(c, t, v.k === 'form' ? `<small class="wxfrom">thay ${esc(viName(v.from))}</small>` : '')).join('')}</div>` : '';
  const gone = (title, arr) => arr && arr.length ? `<h2>${esc(title)} <small class="wxn">${arr.length}</small></h2><div class="wxgone">${arr.map(g => `<div><b>${esc(VI[g.n] || '?')}</b>${g.d && VI[g.d] ? `<span>${fmt(VI[g.d])}</span>` : ''}</div>`).join('')}</div>` : '';
  const G = S2.gone || {};
  return `<p class="note">So sánh dữ liệu chính thức Mùa 2 với bản Mùa 1. Chạm vào thẻ để xem nội dung mới và nội dung cũ.</p>`
    + sec('Tướng mới', groups.H[0]) + sec('Dạng mới của tướng cũ', groups.H[2], 'Lá cũ của các tướng này được thay bằng lá mới, thường kèm nội tại khác.') + sec('Tướng đổi nội tại hoặc kỹ năng', groups.H[1])
    + sec('Thiên phú mới', groups.T[0]) + sec('Thiên phú đổi', groups.T[1]) + sec('Trang bị mới', groups.Q[0]) + sec('Trang bị đổi', groups.Q[1])
    + sec('Bài hiệu ứng mới', groups.E[0]) + sec('Bài hiệu ứng đổi', groups.E[1]) + sec('Bài kỳ thủ mới', groups.LC[0]) + sec('Bài kỳ thủ đổi', groups.LC[1])
    + gone('Tướng không còn ở Mùa 2', G.H) + gone('Thiên phú và bài kỳ thủ không còn', G.T) + gone('Bài hiệu ứng không còn', G.F) + gone('Trang bị không còn', G.E);
}
function drawStat() {
  const el = $('wxStat'); if (!el) return;
  const when = stamp ? new Date(stamp) : null;
  el.innerHTML = (loading ? '<span class="wxspin"></span>Đang tải dữ liệu chính thức…' : loadErr && !D ? 'Chưa tải được dữ liệu (' + esc(loadErr) + ').' : when ? `Dữ liệu chính thức, cập nhật ${when.toLocaleDateString('vi-VN')} ${when.toTimeString().slice(0, 5)}${loadErr ? ' (lần tải lại vừa rồi lỗi)' : ''}` : '')
    + (loading ? '' : ` <button class="link" id="wxReload">${D ? 'Tải lại' : 'Thử lại'}</button>`);
}
function draw() {
  if (!$('wxCats')) return;
  $('wxCats').innerHTML = CATS.map(([k, n]) => `<button class="chip" data-cat="${k}" aria-pressed="${k === st.cat}">${n}${D && D[k] ? ` <small>${D[k].length}</small>` : ''}</button>`).join('');
  drawStat();
  if (!D) { $('wxF1').hidden = $('wxF2').hidden = true; $('wxList').innerHTML = loading ? '' : '<div class="empty">Cần mạng để tải dữ liệu thẻ bài lần đầu. Sau đó app giữ lại để xem khi không có mạng.</div>'; return; }
  filters();
  $('wxQ').hidden = st.cat === 'S';
  if (st.cat === 'L') { $('wxList').innerHTML = drawLords(); return; }
  if (st.cat === 'S') { $('wxList').innerHTML = drawChanges(); return; }
  const list = rows();
  $('wxList').innerHTML = `<div class="note">${list.length} thẻ</div><div class="wxgrid">${list.map(c => tile(c, st.cat)).join('')}</div>` + (list.length ? '' : '<div class="empty">Không có thẻ nào khớp.</div>');
}

/* ---------- detail sheet ---------- */
let trail = [], awOn = false;
const pill = (t, col) => `<span class="wxpill"${col ? ` style="--pc:${col}"` : ''}>${t}</span>`;
const minis = (arr, title) => { const xs = (arr || []).filter(Boolean); return xs.length ? `<div class="wxsec"><h4>${title}</h4><div class="wxminis">${xs.map(c => { const x = IDX[c.i]; const cc = x ? x.c : c; return `<button class="wxmini" data-id="${cc.i}"${x ? '' : ' disabled'} style="--tc:${TCOL[cc.q] || '#64748b'}">${IMG(cc.th, '')}<span>${esc(viName(cc.n))}</span></button>`; }).join('')}</div></div>` : ''; };
function kwBlock(texts, skip = []) {
  const all = texts.map(clean).join('\n'), seen = new Set(skip);
  const found = Object.keys(KWD).filter(k => !seen.has(k) && all.includes(k));
  return found.length ? `<div class="wxsec"><h4>Từ khóa</h4>${found.map(k => `<div class="wxkw"><b>${esc(viName(k))}</b>${tx(KWD[k])}</div>`).join('')}</div>` : '';
}
function chgBox(c) {
  const v = chgOf(c.i); if (!v) return '';
  if (v.k === 'new') return `<div class="wxchg new"><b>Thẻ mới ở Mùa 2</b></div>`;
  if (v.k === 'form') return `<div class="wxchg new"><b>Dạng mới ở Mùa 2</b><div>Lá này thay cho lá ${esc(viName(v.from))} của Mùa 1.</div></div>`;
  const rowsH = Object.entries(v.f || {}).map(([k, x]) => {
    let h = `<div class="wxcr"><b>${CHG_F[k] || k}</b>`;
    if (x.pairs) h += `<div>Số liệu: ${x.pairs.map(p => `<span class="wxnum">${esc(p[0])} → ${esc(p[1])}</span>`).join(' ')}</div>`;
    if (x.stack) h += `<div>Cách mặc: ${esc(STACK[x.stack[0]] || x.stack[0])} → ${esc(STACK[x.stack[1]] || x.stack[1])}</div>`;
    if (x.old) h += `<div class="wxold"><span>Mùa 1:</span> ${VI[x.old] ? fmt(VI[x.old]) : '(không có bản dịch)'}</div>`;
    return h + '</div>';
  }).join('');
  return `<div class="wxchg"><b>Đã đổi ở Mùa 2</b><div class="note" style="margin-top:2px">Phần ở trên là bản Mùa 2. So với Mùa 1:</div>${rowsH}</div>`;
}
const STAT = [['hp', 'Máu'], ['pa', 'Công vật lý'], ['ma', 'Công phép'], ['pd', 'Giáp vật lý'], ['md', 'Giáp phép'], ['as', 'Tốc đánh', v => (v / 10000).toFixed(2).replace(/\.?0+$/, '')], ['ad', 'Tầm đánh', v => v + ' ô'], ['e0', 'Mana ban đầu'], ['e1', 'Mana tối đa']];
function heroBody(c) {
  let h = `<div class="wxsec"><h4>Nội tại</h4>${tx(c.d)}</div>`;
  if (clean(c.aw.d)) h += `<div class="wxaw"><h4><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 6.3L21 9l-5 4.4 1.5 6.6L12 16.6 6.5 20 8 13.4 3 9l6.4-.7z" fill="currentColor"/></svg>Thức tỉnh</h4>${tx(c.aw.d)}</div>`;
  if (c.sk.n) {
    h += `<div class="wxsec"><h4>Kỹ năng</h4><div class="wxsk">${IMG(c.sk.ic, '', 'ic')}<div><b>${esc(viName(c.sk.n))}</b> <small lang="zh">${esc(c.sk.n)}</small></div></div>${tx(c.sk.d)}`;
    h += c.sk.lv.map(([lv, d]) => `<div class="wxlv"><span class="lvn">Cấp ${lv}</span><div>${tx(d)}</div></div>`).join('') + '</div>';
  }
  h += chgBox(c);
  if (c.kw.length) h += `<div class="wxsec"><h4>Từ khóa</h4>${c.kw.map(([n, d]) => `<div class="wxkw"><b>${esc(viName(n))}</b>${tx(d)}</div>`).join('')}</div>`;
  const p = c.pr || {};
  const stats = STAT.filter(([k]) => p[k] != null && p[k] !== 0 || k === 'pa' || k === 'ma').map(([k, n, f]) => `<div><span>${n}</span><b>${p[k] == null ? '–' : f ? f(p[k]) : p[k]}</b></div>`).join('');
  if (stats) h += `<div class="wxsec"><h4>Chỉ số cơ bản</h4><div class="wxstats">${stats}</div></div>`;
  h += minis(c.pv.map(i => IDX[i] && IDX[i].c), 'Lá bài liên quan');
  return h;
}
function cardBody(c, t, x) {
  let h = `<div class="wxsec"><h4>Hiệu ứng</h4>${tx(c.d)}</div>` + chgBox(c);
  h += kwBlock([c.d]);
  if (t === 'Q') { h += minis(c.src, 'Rèn từ'); h += minis(c.to, 'Rèn thành'); }
  if (t === 'E' || t === 'T') h += minis(c.src, 'Lá tạo ra thẻ này');
  if (t === 'LC') h += minis((c.pvc || []).map(p => IDX[p.i] ? IDX[p.i].c : p), 'Lá bài liên quan');
  else if (t !== 'Q') h += minis(c.pv.map(i => IDX[i] && IDX[i].c), 'Lá bài liên quan');
  const info = [];
  if (t === 'E' || t === 'T') { if (c.gp) info.push(['Gói', viName(c.gp)]); if (c.gd) info.push(['Mở khóa', viName(c.gd)]); }
  if (t === 'T') { if (c.sg) info.push(['Xuất hiện', viName(c.sg)]); if (c.op) info.push(['Loại', viName(c.op)]); }
  if (t === 'Q') { if (c.st) info.push(['Loại', viName(c.st)]); if (c.et) info.push(['Nhóm', viName(c.et)]); }
  if (t === 'LC' && x) info.push(['Kỳ thủ', viName(x.lord.n) + ', ' + viName(x.sec)]);
  if (info.length) h += `<div class="wxsec"><h4>Thông tin</h4><dl class="wxinfo">${info.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl></div>`;
  return h;
}
function head(c, t) {
  const img = t === 'H' && awOn && c.aw.im ? c.aw.im : c.im;
  const tags = [];
  if (c.f && t !== 'T' && t !== 'LC') tags.push(pill(esc(viName(c.f)), fcol(c.f)));
  if (c.q) tags.push(pill('Bậc ' + c.q, TCOL[c.q]));
  if (c.c != null && (t === 'H' || t === 'E' || t === 'Q')) tags.push(pill(c.c + ' năng lượng'));
  return `<div class="wxhead${t === 'H' && awOn ? ' aw' : ''}" style="--fc:${fcol(c.f)}">`
    + `<div class="wxcardimg">${IMG(img, viName(c.n), 'cardimg')}</div>`
    + (t === 'H' && c.aw.im ? `<div class="seg wxawseg"><button data-aw="0" aria-pressed="${!awOn}">Bản thường</button><button data-aw="1" aria-pressed="${awOn}">Thức tỉnh</button></div>` : '')
    + `<h2 id="wxTitle">${esc(viName(c.n))}</h2><div class="wxzhn" lang="zh">${esc(c.n)}</div><div class="wxpills">${tags.join('')}</div></div>`;
}
function lordView(l) {
  let h = `<div class="wxhead lord"><div class="wxcardimg">${IMG(l.po || l.ic, viName(l.n), 'cardimg')}</div><h2 id="wxTitle">${esc(viName(l.n))}</h2><div class="wxzhn" lang="zh">${esc(l.n)}</div><div class="wxpills">${pill('Kỳ thủ')}</div></div><div class="wxbody">${zhBtn()}`;
  for (const s of l.sec) {
    h += `<div class="wxsec"><h4>${esc(viName(s.n))}</h4>`;
    for (const c of s.c) {
      h += `<div class="wxlc"><button class="wxlch" data-id="${c.i}">${IMG(c.th, '', 'ic')}<span><b>${esc(viName(c.n))}</b>${chgOf(c.i) ? (chgOf(c.i).k === 'new' ? ' <span class="wxbadge in">Mới</span>' : ' <span class="wxbadge chg in">Đổi</span>') : ''}</span></button>${tx(c.d)}`;
      if (c.pvc && c.pvc.length) h += `<div class="wxpvc">${c.pvc.map(p => `<div><button class="wxlch sm" data-id="${p.i}">${IMG(p.th, '', 'ic')}<b>${esc(viName(p.n))}</b></button>${tx(p.d)}</div>`).join('')}</div>`;
      h += '</div>';
    }
    h += '</div>';
  }
  return h + kwBlock(l.sec.flatMap(s => s.c.flatMap(c => [c.d, ...(c.pvc || []).map(p => p.d)]))) + '</div>';
}
const zhBtn = () => `<button class="link wxzhbtn" data-zh>${$('wxSheet').classList.contains('zh') ? 'Ẩn chữ Trung gốc' : 'Hiện chữ Trung gốc'}</button>`;
function render() {
  const top = trail[trail.length - 1]; if (!top) return;
  let h = `<button class="fclose" data-close aria-label="Đóng"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  if (trail.length > 1) h += `<button class="fclose wxback" data-back aria-label="Quay lại"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>`;
  if (top.lord) h += lordView(top.lord);
  else {
    const x = IDX[top.id]; if (!x) return;
    const c = x.c;
    h += head(c, x.t) + `<div class="wxbody">${zhBtn()}` + (x.t === 'H' ? heroBody(c) : cardBody(c, x.t, x));
    if (c.g) h += `<p class="note">${esc(viName(c.g))}</p>`;
    h += '</div>';
  }
  const card = $('wxCard'); card.innerHTML = h; card.scrollTop = 0;
}
function open(o) { if (!trail.length) awOn = false; trail.push(o); $('wxSheet').hidden = false; render(); }
function close() { trail = []; $('wxSheet').hidden = true; }
window.WXQ_open = id => { boot(); open({id: +id || id}); };

/* ---------- wiring ---------- */
function wire() {
  $('gmSeg').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g; LS('gmView', g); setView(g); };
  $('wxCats').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; st.cat = b.dataset.cat; st.f1 = st.f2 = ''; save(); draw(); $('wxList').scrollIntoView({block: 'nearest'}); };
  $('wxF1').onclick = e => { const b = e.target.closest('[data-f1]'); if (!b) return; st.f1 = b.dataset.f1; save(); draw(); };
  $('wxF2').onclick = e => { const b = e.target.closest('[data-f2]'); if (!b) return; st.f2 = st.f2 === b.dataset.f2 ? '' : b.dataset.f2; save(); draw(); };
  $('wxQ').oninput = () => { st.q = $('wxQ').value; draw(); };
  $('wxList').onclick = e => {
    const l = e.target.closest('[data-lord]'); if (l) { const lord = D.L.find(x => String(x.i) === l.dataset.lord); if (lord) open({lord}); return; }
    const b = e.target.closest('[data-id]'); if (b && IDX[b.dataset.id]) open({id: b.dataset.id});
  };
  $('wxStat').onclick = e => { if (e.target.closest('#wxReload')) load(true); };
  $('wxSheet').onclick = e => {
    if (e.target.closest('[data-close]')) return close();
    if (e.target.closest('[data-back]')) { trail.pop(); render(); return; }
    if (e.target.closest('[data-zh]')) { $('wxSheet').classList.toggle('zh'); render(); return; }
    const a = e.target.closest('[data-aw]'); if (a) { awOn = a.dataset.aw === '1'; render(); return; }
    const b = e.target.closest('[data-id]'); if (b && !b.disabled && IDX[b.dataset.id]) open({id: b.dataset.id});
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('wxSheet').hidden) close(); });
}
function setView(g) {
  document.querySelectorAll('#gmSeg [data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === g));
  $('gmCards').hidden = g !== 'cards'; $('gmDict').hidden = g === 'cards';
  if (g === 'cards' && $('v-gm').classList.contains('on')) boot();
}
function init() {
  if (!$('gmSeg')) return;
  wire();
  setView(LS('gmView') || 'cards');
}
window.WXQ = {load, boot, onShow: () => { if (!$('gmCards').hidden) boot(); }, open: window.WXQ_open, get data() { return D; }, slim, clean, hash};
init();
})();
