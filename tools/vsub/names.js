#!/usr/bin/env node
/* Builds www/vsub-names.js: every name in the game (heroes, items, talents, effect cards, lords and their skills,
   keywords such as 登场) with the Vietnamese the app already uses, so "Dịch video" writes them the same way.
   Sources: data/official/last.json (the official card data, refreshed by the daily job), www/wxq/vi.js and the
   lineup names in www/wxq/lineups.js. Run: node tools/vsub/names.js (the APK build runs it too). */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
global.window = {};
require(path.join(root, 'www/wxq/vi.js'));
try { require(path.join(root, 'www/wxq/lineups.js')); } catch (e) { }
const VI = window.WXQ_VI || {}, LV = (window.WXQ_LU && window.WXQ_LU.VN) || {};
const clean = s => String(s || '').replace(/<a\b[^>]*>|<\/a>|<\/?b>|<\/?i>|<color=[^>]*>|<\/color>|<size=[^>]*>|<\/size>/g, '').replace(/\r/g, '').trim();
const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const vi = zh => VI[hash(clean(zh))] || LV[zh] || '';
const CJK = /[㐀-鿿]/;

const data = JSON.parse(fs.readFileSync(path.join(root, 'data/official/last.json'), 'utf8'));
const out = {};
const put = (zh, v) => {
  zh = clean(zh); v = String(v || '').trim();
  if (!zh || !v || !CJK.test(zh) || CJK.test(v) || /^[0-9]/.test(zh) || out[zh]) return;
  out[zh] = v;
};
for (const c of Object.values(data)) {
  const n = clean(c.n), v = vi(n);
  put(n, v);
  // "神巫·云中神君": the name alone is what people say and what cards often show
  if (n.includes('·') && v.includes('·')) {
    const [za, zb] = n.split('·'), [va, vb] = v.split('·').map(s => s.trim());
    if (zb && zb.length >= 2 && !/强化/.test(zb)) put(zb, vb);
    put(n.replace('·', ''), v.replace(/\s*·\s*/, ' - '));
    if (za && /强化/.test(zb || '')) put(za + '强化', va + ' cường hóa');
  }
  if (c.skn) put(c.skn, vi(c.skn));
  for (const f of ['d', 'aw', 'skd', 'lv', 'kw']) for (const m of String(c[f] || '').matchAll(/<b>([^<]{2,12})<\/b>/g)) put(m[1], vi(m[1]));
}
for (const [zh, v] of Object.entries(LV)) put(zh, v);
const keys = Object.keys(out).sort();
const body = '{' + keys.map(k => JSON.stringify(k) + ':' + JSON.stringify(out[k])).join(',\n') + '}';
fs.writeFileSync(path.join(root, 'www/vsub-names.js'),
  '/* Built by tools/vsub/names.js from the official card data: game names in Chinese → the Vietnamese the app uses. */\n' +
  'window.VSUB_NAMES = ' + body + ';\n');
console.log('vsub-names.js: ' + keys.length + ' names');
