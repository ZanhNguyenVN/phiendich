// Daily check of the official card data of Vạn Tượng Kỳ (the same files the app reads from game.gtimg.cn).
// Compares it with the copy kept in data/official/last.json and appends what changed to data/official/changes.json,
// which the app shows under "Mới cập nhật". The first run only keeps a copy to compare with next time.
import fs from 'fs';
const SRC = 'https://game.gtimg.cn/images/amside/ide_timer/589094_oscard_new_';
const PARTS = {1: 'heroCards', 2: 'effectCards', 4: 'equipCards', 8: 'talentCards', 16: 'lords'};
const DIR = 'data/official', LAST = DIR + '/last.json', LOG = DIR + '/changes.json', KEEP = 120;

// the official server sometimes does not answer in the morning run: a part is asked for up to 4 times, 20 s apart
async function get(url) {
  let err;
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url, {cache: 'no-store', signal: AbortSignal.timeout(30000)}); if (r.ok) return r; err = new Error('HTTP ' + r.status); }
    catch (e) { err = e; }
    if (i < 3) await new Promise(res => setTimeout(res, 20000));
  }
  throw err;
}
async function part(k) {
  const r = await get(SRC + k + '.js');
  let t = (await r.text()).replace(/^﻿/, '').trim();
  if (t[0] !== '{') t = t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1);
  return JSON.parse(t);
}
const S = v => v == null ? '' : String(v);
// the fields players care about, with no picture addresses (those change without the card changing)
function card(c) {
  return {n: S(c.name), q: c.quality || 0, f: S(c.relationName), c: c.shopBuyCost ? c.shopBuyCost.Count : null, d: S(c.desc), g: S(c.cardGetDesc)};
}
function snap(raw) {
  const out = {};
  const put = (t, id, o) => { if (id != null) out[t + ':' + id] = o; };
  for (const c of raw.heroCards || []) {
    const h = c.heroCard || {}, aw = h.awakeingCard || {}, sk = (h.skillList || [])[0] || {}, pr = h.properties || {};
    put('H', c.id, Object.assign(card(c), {
      skn: S(sk.name), skd: S(sk.desc), lv: ((sk.enhanceSkill && sk.enhanceSkill.params) || []).map(p => `${p.level}: ${p.desc}`).join('\n'),
      aw: S(aw.desc), kw: (h.keywordDescription || []).map(k => `${k.name}: ${k.desc}`).join('\n'),
      hp: pr.HP ?? null, pa: pr.phyAttack ?? null, ma: pr.magAttack ?? null, pd: pr.phyDefense ?? null, md: pr.magDefense ?? null,
      as: pr.attackSpeed ?? null, ad: pr.attackDistance ?? null, e0: pr.initEnergy ?? null, e1: pr.energy ?? null}));
  }
  for (const c of raw.effectCards || []) { const e = c.effectCard || {}; put('E', c.id, Object.assign(card(c), {gp: S(e.grpName), gd: S(e.grpDesc)})); }
  for (const c of raw.equipCards || []) { const e = c.equipCard || {}; put('Q', c.id, Object.assign(card(c), {st: S(e.atlasSubTypeName), et: S(e.equipTypeName)})); }
  for (const c of raw.talentCards || []) { const t = c.talentCard || {}; put('T', c.id, Object.assign(card(c), {op: S(c.talentOptionName), sg: S(c.talentStageDesc), gp: S(t.grpName), gd: S(t.grpDesc)})); }
  for (const l of raw.lords || []) {
    put('L', l.lordId, {n: S(l.name), sec: (l.talent || []).map(s => s.name).join(' / ')});
    for (const s of l.talent || []) for (const c of s.cards || []) put('K', c.id, Object.assign(card(c), {lord: S(l.name), lid: l.lordId}));
  }
  return out;
}
// any field whose name mentions skins, anywhere in the files (to see whether the data has skins at all)
function skinKeys(o, path = '', acc = new Set(), depth = 0) {
  if (!o || typeof o !== 'object' || depth > 6) return acc;
  if (Array.isArray(o)) { o.slice(0, 3).forEach(x => skinKeys(x, path + '[]', acc, depth + 1)); return acc; }
  for (const [k, v] of Object.entries(o)) { if (/skin|皮肤|fashion/i.test(k)) acc.add(path + '.' + k); skinKeys(v, path + '.' + k, acc, depth + 1); }
  return acc;
}

const parts = await Promise.all(Object.keys(PARTS).map(part));
const raw = {}; Object.keys(PARTS).forEach((k, i) => { raw[PARTS[k]] = parts[i][PARTS[k]] || []; });
const now = snap(raw), n = Object.keys(now).length;
console.log('cards', n, JSON.stringify(Object.fromEntries(Object.values(PARTS).map(p => [p, raw[p].length]))));
if (process.env.LOOK_SKINS) {
  for (const [k, p] of Object.entries(parts)) console.log('part', k, 'top keys', Object.keys(p).join(','));
  const h = raw.heroCards[0] || {}; console.log('hero card keys', Object.keys(h).join(','), '| heroCard keys', Object.keys(h.heroCard || {}).join(','));
  console.log('skin-like keys', [...skinKeys(parts)].join(' ; ') || 'none');
}
if (n < 200) throw new Error('too few cards, not trusting this download: ' + n);
fs.mkdirSync(DIR, {recursive: true});
const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // the game's own day (Beijing time)
const log = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, 'utf8')) : {since: today, log: []};
if (!fs.existsSync(LAST)) {
  fs.writeFileSync(LAST, JSON.stringify(now));
  fs.writeFileSync(LOG, JSON.stringify(log));
  console.log('first copy kept, nothing to compare yet');
  process.exit(0);
}
const old = JSON.parse(fs.readFileSync(LAST, 'utf8'));
const x = [];
for (const [k, o] of Object.entries(now)) {
  const [t, id] = k.split(':'), p = old[k];
  if (!p) { x.push([t, id, o.n, 'new', o.lord ? {lord: o.lord} : null]); continue; }
  const ch = {};
  for (const f of Object.keys(o)) if (f !== 'lid' && JSON.stringify(o[f]) !== JSON.stringify(p[f])) ch[f] = [p[f], o[f]];
  if (Object.keys(ch).length) x.push([t, id, o.n, 'chg', Object.assign(ch, o.lord && !ch.lord ? {_lord: o.lord} : {})]);
}
for (const [k, p] of Object.entries(old)) if (!now[k]) { const [t, id] = k.split(':'); x.push([t, id, p.n, 'gone', p.lord ? {lord: p.lord} : null]); }
console.log('changes', x.length);
if (!x.length) process.exit(0);
const ORDER = {H: 0, L: 1, K: 2, T: 3, Q: 4, E: 5}, KIND = {new: 0, chg: 1, gone: 2};
x.sort((a, b) => ORDER[a[0]] - ORDER[b[0]] || KIND[a[3]] - KIND[b[3]] || String(a[2]).localeCompare(String(b[2])));
const at = new Date().toISOString().slice(0, 16) + 'Z';
if (log.log[0] && log.log[0].at === today) { log.log[0].x.push(...x); log.log[0].t = at; } else log.log.unshift({at: today, t: at, x});
log.log = log.log.slice(0, KEEP);
fs.writeFileSync(LOG, JSON.stringify(log));
fs.writeFileSync(LAST, JSON.stringify(now));
for (const c of x.slice(0, 40)) console.log(c[3], c[0], c[2], c[4] ? Object.keys(c[4]).join(',') : '');
