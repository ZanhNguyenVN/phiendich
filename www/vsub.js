/* Dịch video (Công việc → Dịch video): pick a video, listen to its speech and read the text on screen (both on the
   phone, at the same time), translate to Vietnamese with the game's own words (Từ vựng), or hand the lines to Claude
   for a natural, player-style translation, let the user fix each line, then make a new video with the Vietnamese drawn
   in: subtitles in the guide-video look (yellow on a dark box) and the text on cards covered in the card's colours.
   The heavy work is in the Android plugin VideoSub (native/VideoSubPlugin.java); this file holds the screen and the
   pure helpers (window.VSUB, covered by scripts/unit-test.js). */
(function () {
  'use strict';

  /* ---------- pure helpers ---------- */
  const CJK = /[㐀-鿿豈-﫿]/;
  const normTxt = s => String(s || '').replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();
  const sim = (a, b) => {
    if (a === b) return 1;
    if (!a || !b) return 0;
    const m = {}; for (const c of a) m[c] = (m[c] || 0) + 1;
    let k = 0; for (const c of b) if (m[c] > 0) { m[c]--; k++; }
    return 2 * k / (a.length + b.length);
  };
  const iou = (p, q) => {
    const x1 = Math.max(p.x, q.x), y1 = Math.max(p.y, q.y), x2 = Math.min(p.x + p.w, q.x + q.w), y2 = Math.min(p.y + p.h, q.y + q.h);
    const i = Math.max(0, x2 - x1) * Math.max(0, y2 - y1), u = p.w * p.h + q.w * q.h - i;
    return u > 0 ? i / u : 0;
  };
  /* is this line worth translating: big enough, and real words (not a score or a timer); a name from the vocabulary
     counts even when it is one character */
  function keepLine(h, text, lang, minH, known) {
    if (h < minH) return false;
    const n = normTxt(text);
    if (lang === 'zh') return (n.match(/[㐀-鿿]/g) || []).length >= 2 || !!(known && n && known(n));
    return /[a-z]{3,}/i.test(n);
  }
  const hex = c => '#' + ((Number(c) || 0) & 0xffffff).toString(16).padStart(6, '0');
  /* ---------- the lines of one frame, made ready to follow from frame to frame ---------- */
  const unitW = c => CJK.test(c) ? 1 : /\s/.test(c) ? 0.35 : 0.55;
  const isPunct = c => /[\s\p{P}\p{S}]/u.test(c);
  /* a word kept as it is (a channel name or logo such as 暗藏玄G, "= -" in Từ vựng) read on the same line as other
     text is cut off that line: the box loses the share of the line those letters take */
  function cutKept(p, kept) {
    const raw = String(p.text || '');
    const idx = [], low = [];
    for (let i = 0; i < raw.length; i++) if (!isPunct(raw[i])) { idx.push(i); low.push(raw[i].toLowerCase()); }
    const n = low.join('');
    for (const k of kept) {
      if (!k || k.length < 2) continue;
      const at = n.indexOf(k);
      if (at < 0 || k === n) continue;
      const rs = idx[at], re = idx[at + k.length - 1] + 1;
      const units = [...raw].map(unitW), tot = units.reduce((a, b) => a + b, 0) || 1, u = (a, b) => units.slice(a, b).reduce((x, y) => x + y, 0);
      const parts = [[0, rs], [re, raw.length]].map(([a, b]) => {
        const t = raw.slice(a, b), lead = t.length - t.trimStart().length, trail = t.length - t.trimEnd().length;
        return {a: a + lead, b: b - trail, t: t.trim()};
      }).filter(q => q.t && (CJK.test(q.t) || /[a-z]{3,}/i.test(q.t)));
      return parts.flatMap(q => cutKept(Object.assign({}, p, {text: q.t, x: p.x + p.w * u(0, q.a) / tot, w: p.w * u(q.a, q.b) / tot, rl: null, rr: null}), kept));
    }
    return [p];
  }
  /* lines stacked under each other, the same size and close together (a card's 2-line description) are one piece of
     text: translated together and drawn over the same place, in as many lines. Subtitles at the bottom stay apart. */
  function paragraphs(ps) {
    const zhp = p => CJK.test(p.text) && !p.vert;
    const subLike = p => p.y + p.h / 2 > 0.78 && Math.abs(p.x + p.w / 2 - 0.5) < 0.15 && p.h > 0.035;
    const L = ps.slice().sort((a, b) => a.y - b.y), used = new Set(), out = [];
    for (let i = 0; i < L.length; i++) {
      if (used.has(i)) continue;
      used.add(i);
      const g = Object.assign({}, L[i], {rows: 1, lhs: [L[i].h]});
      if (zhp(g) && !subLike(g)) {
        let last = L[i];
        for (let j = i + 1; j < L.length && g.rows < 5; j++) {
          const q = L[j];
          if (q.y > last.y + last.h * 2.5) break;
          if (used.has(j) || !zhp(q) || subLike(q)) continue;
          const r = q.h / last.h, gap = q.y - (last.y + last.h), ov = Math.min(last.x + last.w, q.x + q.w) - Math.max(last.x, q.x);
          if (r < 0.7 || r > 1.4 || gap < -0.35 * last.h || gap > 0.8 * last.h || ov < 0.6 * Math.min(last.w, q.w)) continue;
          const x1 = Math.min(g.x, q.x), y1 = Math.min(g.y, q.y), x2 = Math.max(g.x + g.w, q.x + q.w), y2 = Math.max(g.y + g.h, q.y + q.h);
          const sep = /[A-Za-z0-9]$/.test(g.text) && /^[A-Za-z0-9]/.test(q.text) ? ' ' : '';
          Object.assign(g, {x: x1, y: y1, w: x2 - x1, h: y2 - y1, text: g.text + sep + q.text, rows: g.rows + 1, rl: g.rl != null && q.rl != null ? Math.min(g.rl, q.rl) : null, rr: g.rr != null && q.rr != null ? Math.max(g.rr, q.rr) : null});
          g.lhs.push(q.h); used.add(j); last = q;
        }
      }
      g.lh = g.lhs.reduce((a, b) => a + b, 0) / g.lhs.length; delete g.lhs;
      out.push(g);
    }
    return out;
  }
  function framePieces(ls, opt) {
    let P = (ls || []).map(l => ({x: l[0], y: l[1], w: l[2], h: l[3], text: String(l[4] || '').trim(), bg: l[5], fg: l[6], flat: l[7], conf: l[8], rl: l[9], rr: l[10]}));
    if (opt.kept && opt.kept.length) P = P.flatMap(p => cutKept(p, opt.kept));
    // a column of Chinese read top to bottom: much taller than wide
    for (const p of P) if (p.h > 1.8 * p.w && (p.text.match(/[㐀-鿿]/g) || []).length >= 2) p.vert = true;
    return opt.lang === 'zh' ? paragraphs(P) : P.map(p => Object.assign(p, {rows: 1, lh: p.h}));
  }
  const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
  /* two items on screen at the same time over the same place are one thing read two ways (a label as it lights up, a
     part read alone and with its neighbour): the one seen more often stays */
  function dedupe(items) {
    const ord = items.map((b, i) => i).sort((a, c) => (items[c].n - items[a].n) || ((items[c].e - items[c].s) - (items[a].e - items[a].s)));
    const keep = [];
    for (const i of ord) {
      const b = items[i];
      const clash = keep.some(k => {
        const tOv = Math.min(b.e, k.e) - Math.max(b.s, k.s);
        if (tOv <= 0.5 * Math.min(b.e - b.s, k.e - k.s)) return false;
        const ix = Math.max(0, Math.min(b.x + b.w, k.x + k.w) - Math.max(b.x, k.x)), iy = Math.max(0, Math.min(b.y + b.h, k.y + k.h) - Math.max(b.y, k.y));
        if (ix * iy <= 0.4 * Math.min(b.w * b.h, k.w * k.h)) return false;
        // only readings of the same words: one inside the other, or mostly the same letters
        const p = normTxt(b.src), q = normTxt(k.src);
        return p.includes(q) || q.includes(p) || sim(p, q) >= 0.5;
      });
      if (!clash) keep.push(b);
    }
    return items.filter(b => keep.includes(b));
  }
  /* lines seen in frame after frame become one item with a start and an end time; a frame marked "same" (it did not
     change, so it was not read again) has the lines of the frame before. Lines cut by the edge of the picture and
     lines the reader was unsure of are left out. Text that moves (a card flying in) is not followed: an item stays
     where it was seen most, so its Vietnamese never floats over an empty place. */
  function tracks(frames, every, opt = {}) {
    const lang = opt.lang || 'zh', minH = opt.minH == null ? 0.03 : opt.minH, open = [], done = [];
    // some versions of the reader give every line a confidence of 0: the filter is used only when the values say something
    let top = 0; for (const f of frames || []) for (const l of f.l || []) if (l[8] > top) top = l[8];
    const useConf = top >= 0.5;
    let prev = [];
    for (const f of frames || []) {
      const t = f.t, ls = f.same ? prev : framePieces(f.l || [], {lang, kept: opt.kept});
      prev = ls;
      for (const tr of open.splice(0)) (tr.last >= t - 2.5 * every ? open : done).push(tr);
      for (const p of ls) {
        const {x, y, w, h, text, bg, fg, flat, conf} = p;
        if (useConf && conf != null && conf < 0.3) continue;
        if ((x <= 0.002 || x + w >= 0.998) && w < 0.5) continue;
        if (!keepLine(p.vert ? w : (p.lh || h), text, lang, minH, opt.known)) continue;
        const n = normTxt(text), box = {x, y, w, h};
        let best = null, bs = 0;
        for (const tr of open) {
          if (tr.last === t) continue;
          const s = sim(n, tr.n), o = iou(box, tr.box);
          // the same words, or nearly the same words, in the same place (the reader misread a letter or two)
          if (((s >= 0.8 && o > 0.35) || (s >= 0.5 && o > 0.6)) && s + o > bs) { best = tr; bs = s + o; }
        }
        const col = bg == null ? null : [bg, fg, flat ? 1 : 0];
        if (best) {
          best.last = t; best.count++; best.box = box; best.boxes.push(box);
          best.v[text] = (best.v[text] || 0) + 1;
          best.rows = Math.max(best.rows, p.rows || 1); best.lhs.push(p.lh || h); best.vert = best.vert && !!p.vert;
          if (p.rl != null && p.rr != null) best.rooms.push([p.rl, p.rr]);
          if (col) best.cols.push(col);
        } else open.push({first: t, last: t, count: 1, box, boxes: [box], text, n, v: {[text]: 1}, cols: col ? [col] : [], rows: p.rows || 1, lhs: [p.lh || h], vert: !!p.vert, rooms: p.rl != null && p.rr != null ? [[p.rl, p.rr]] : []});
      }
    }
    done.push(...open);
    // a line seen once is kept only where subtitles sit (low, centred, wide): subBand() decides about those
    const lowMid = b => b.y + b.h / 2 > 0.55 && Math.abs(b.x + b.w / 2 - 0.5) < 0.14 && b.w > 0.15;
    const out = done.filter(tr => tr.count >= 2 || tr.box.h >= 0.05 || lowMid(tr.box))
      .map(tr => {
        const B = tr.boxes, x1 = median(B.map(b => b.x)), y1 = median(B.map(b => b.y)), x2 = median(B.map(b => b.x + b.w)), y2 = median(B.map(b => b.y + b.h));
        const o = {s: Math.max(0, tr.first - every / 2), e: tr.last + every / 2, x: x1, y: y1, w: x2 - x1, h: y2 - y1, n: tr.count,
          src: Object.entries(tr.v).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0]};   // the reading seen most often
        if (tr.rows > 1) Object.assign(o, {rows: tr.rows, lh: median(tr.lhs)});
        if (tr.vert) o.vert = true;
        // the free room around a label (its pill, its name band): kept only when it holds the label
        if (tr.rooms.length) { const rl = median(tr.rooms.map(r => r[0])), rr = median(tr.rooms.map(r => r[1])); if (rl <= x1 + 0.002 && rr >= x2 - 0.002 && rr - rl > x2 - x1 + 0.004) Object.assign(o, {rl, rr}); }
        if (tr.cols.length) {
          const c = tr.cols[Math.floor(tr.cols.length / 2)], flat = tr.cols.filter(q => q[2]).length * 2 >= tr.cols.length;
          Object.assign(o, {bg: hex(c[0]), fg: hex(c[1]), cover: flat});
        }
        return o;
      })
      .sort((a, b) => a.s - b.s || a.y - b.y);
    return dedupe(out).slice(0, 1500);
  }
  /* subtitles already burned into the video (many short lines, one after another, at the same height, low and
     centred): returns {y, h, idx} or null. Those lines are the words said, written exactly, so they are translated in
     place, over the Chinese, instead of adding the subtitles the phone heard (which would say the same thing twice). */
  function subBand(boxes) {
    const c = [];
    (boxes || []).forEach((b, i) => { const cy = b.y + b.h / 2; if (cy > 0.55 && Math.abs(b.x + b.w / 2 - 0.5) < 0.14 && b.w > 0.15 && b.e - b.s <= 9000) c.push([i, cy, b.h]); });
    if (c.length < 4) return null;
    let best = null;
    for (const [, y0] of c) {
      const m = c.filter(([, y]) => Math.abs(y - y0) <= 0.035);
      if (!best || m.length > best.length) best = m;
    }
    if (!best || best.length < 4) return null;
    const ys = best.map(x => x[1]).sort((a, b) => a - b), hs = best.map(x => x[2]).sort((a, b) => a - b);
    const y = ys[ys.length >> 1], h = hs[hs.length >> 1], idx = new Set(best.map(x => x[0]));
    // a subtitle read in two pieces, or a short one off the centre, at the same height and size, is one too
    (boxes || []).forEach((b, i) => { const cy = b.y + b.h / 2; if (!idx.has(i) && !b.vert && Math.abs(cy - y) <= 0.03 && b.h > h * 0.7 && b.h < h * 1.4 && b.x > 0.03 && b.x + b.w < 0.97 && b.e - b.s <= 9000) idx.add(i); });
    return {y, h, idx};
  }
  /* spoken lines that say what a burned-in subtitle already says (at the same time) are dropped. The others are shown
     only while no burned-in subtitle is on screen (they go at the same height, so both at once would overlap): a line
     keeps its longest stretch without one, and is dropped when that is too short to read */
  function dropSpoken(subs, boxes) {
    const sb = (boxes || []).filter(b => b.sub);
    if (!sb.length) return subs;
    const out = [];
    for (const x of subs || []) {
      const d = Math.max(1, x.e - x.s);
      let o = 0; for (const b of sb) o += Math.max(0, Math.min(x.e, b.e) - Math.max(x.s, b.s));
      if (o / d >= 0.4) continue;
      let parts = [[x.s, x.e]];
      for (const b of sb) parts = parts.flatMap(([s, e]) => b.e <= s || b.s >= e ? [[s, e]] : [[s, b.s], [b.e, e]].filter(([a, c]) => c > a));
      const best = parts.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
      if (!best || best[1] - best[0] < 700) continue;
      out.push(best[0] === x.s && best[1] === x.e ? x : Object.assign({}, x, {s: best[0], e: best[1]}));
    }
    return out;
  }
  /* a long spoken part split at its punctuation into lines short enough to read, time shared by length */
  const JOIN = ['再加上', '加上', '然后', '但是', '而且', '所以', '直接', '因为', '如果', '并且', '同时', '最后', '接着', '这样', '就能', '还能', '只要', '让', '和', '把', '给'];
  /* where to cut a long line with no punctuation (the phone's own recognizer writes none): near the middle, never
     inside a name, best just before a joining word */
  function cutAt(p, protect) {
    const L = p.length, bad = new Set();
    for (const [a, b] of protect ? protect(p) : []) for (let k = a + 1; k < b; k++) bad.add(k);
    let best = Math.round(L / 2), bs = Infinity;
    for (let k = Math.ceil(L * 0.3); k <= Math.floor(L * 0.7); k++) {
      if (bad.has(k)) continue;
      const sc = Math.abs(k - L / 2) - (JOIN.some(w => p.startsWith(w, k)) ? L * 0.25 : 0);
      if (sc < bs) { bs = sc; best = k; }
    }
    return best;
  }
  function splitSegs(segs, lang, protect) {
    const zh = String(lang || '').startsWith('zh'), lim = zh ? 26 : 84, out = [];
    for (const g of segs || []) {
      const text = String(g.text || '').trim();
      if (!text) continue;
      let parts = [text];
      if (text.length > lim) {
        const bits = text.split(zh ? /(?<=[。！？；，、!?;,])/ : /(?<=[.!?;,])\s+/).map(x => x.trim()).filter(Boolean);
        parts = [];
        let cur = '';
        for (const b of bits) {
          if (cur && (cur + b).length > lim) { parts.push(cur); cur = b; } else cur = cur ? cur + (zh ? '' : ' ') + b : b;
        }
        if (cur) parts.push(cur);
        // still too long with no punctuation: cut near the middle, between words
        const halve = p => { if (p.length <= lim * 1.3) return [p]; const k = cutAt(p, protect); return halve(p.slice(0, k)).concat(halve(p.slice(k))); };
        parts = parts.flatMap(p => {
          if (zh) return halve(p);
          if (p.length <= lim * 1.4) return [p];
          const w = p.split(/\s+/), k = Math.ceil(p.length / lim), r = [];
          for (let i = 0; i < k; i++) r.push(w.slice(Math.round(i * w.length / k), Math.round((i + 1) * w.length / k)).join(' '));
          return r.filter(Boolean);
        });
      }
      const total = parts.reduce((a, p) => a + p.length, 0) || 1, span = Math.max(1, g.e - g.s);
      let t = g.s;
      for (const p of parts) { const d = span * p.length / total; out.push({s: Math.round(t), e: Math.round(t + d), src: p}); t += d; }
    }
    // each line at least 1.2 s on screen when the next one leaves room
    for (let i = 0; i < out.length; i++) {
      const nx = out[i + 1] ? out[i + 1].s : Infinity;
      if (out[i].e - out[i].s < 1200) out[i].e = Math.min(out[i].s + 1200, nx);
    }
    return out;
  }
  /* words TikTok tends to hide or mute, swapped for milder ones; "từ = thay bằng", one per line */
  const DEFAULT_RULES = ['giết chết = hạ gục', 'giết = hạ', 'chết = gục', 'máu = HP', 'tự sát = tự huỷ', 'đâm = chọc', 'súng = vũ khí', 'bắn = nã', 'ma tuý = chất cấm', 'đánh bạc = chơi may rủi', 'cờ bạc = may rủi'].join('\n');
  function parseRules(str) {
    return String(str || '').split('\n').map(l => l.split(/\s*(?:=|->|→)\s*/)).filter(p => p.length >= 2 && p[0].trim() && !p[0].trim().startsWith('#'))
      .map(([a, b]) => [a.trim(), (b || '').trim()]).sort((p, q) => q[0].length - p[0].length);
  }
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function safeText(text, rules) {
    let t = String(text || '');
    for (const [a, b] of rules || []) {
      const re = new RegExp('(^|[^\\p{L}\\p{M}])(' + esc(a) + ')(?=$|[^\\p{L}\\p{M}])', 'giu');
      t = t.replace(re, (m, pre, w) => pre + (w[0] && w[0] !== w[0].toLowerCase() && b ? b[0].toUpperCase() + b.slice(1) : b));
    }
    return t.replace(/\s{2,}/g, ' ').trim();
  }
  const fmtB = b => b >= 1073741824 ? (b / 1073741824).toFixed(1).replace('.', ',') + ' GB' : b >= 1048576 ? Math.round(b / 1048576) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const fmtMin = s => s < 90 ? 'dưới 2 phút' : s < 3600 ? 'khoảng ' + Math.round(s / 60) + ' phút' : 'khoảng ' + (s / 3600).toFixed(1).replace('.', ',') + ' giờ';
  /* how long each step takes, roughly, and the room it needs: listening runs about 2.5 times faster than the video
     plays and reading a frame takes about half a second (frames that did not change are skipped), both at the same
     time; the export writes a file about as big as the original */
  const everyFor = ms => ms > 1800000 ? 3000 : ms > 600000 ? 2000 : ms > 180000 ? 1500 : 1000;
  function estimate(info, doS, doT, fast) {
    const sec = info.duration / 1000, listen = doS && info.audio ? sec / (fast ? 6 : 2.5) : 0, read = doT ? sec * 1000 / everyFor(info.duration) * 0.45 : 0, make = sec * 0.5;
    const need = (info.bytes || sec * 1.2e6) * 1.05 + (doS ? sec * 32000 : 0);
    return {listen, read, both: Math.max(listen, read), make, need};
  }
  const fmtT = ms => { const s = Math.max(0, Math.round(ms / 100) / 10), m = Math.floor(s / 60), r = (s - m * 60).toFixed(1).padStart(4, '0'); return m + ':' + r; };
  /* many short lines translated in few requests: the same text only once, lines joined by new lines and split back,
     a few requests at a time; a batch that comes back with another number of lines is translated line by line.
     opt.cache (a Map) keeps what was translated before, so the same label in the next video costs nothing. */
  async function trAll(lines, tr, onStep, opt = {}) {
    const out = new Array(lines.length).fill(''), where = new Map(), cache = opt.cache || null;
    lines.forEach((l, i) => {
      const t = String(l || '').replace(/\n/g, ' ').trim();
      if (!t) return;
      if (!where.has(t)) where.set(t, []);
      where.get(t).push(i);
    });
    const got = new Map(), todo = [];
    for (const t of where.keys()) { if (cache && cache.has(t)) got.set(t, cache.get(t)); else todo.push(t); }
    const batches = [];
    let cur = [], len = 0;
    for (const t of todo) {
      if (cur.length && (len + t.length > 1200 || cur.length >= 25)) { batches.push(cur); cur = []; len = 0; }
      cur.push(t); len += t.length + 1;
    }
    if (cur.length) batches.push(cur);
    let done = where.size - todo.length, next = 0;
    if (onStep && done) onStep(done, where.size);
    const one = async b => {
      let res = null;
      try { const r = await tr(b.join('\n')); const ls = String(r || '').split('\n').map(x => x.trim()); if (ls.length === b.length) res = ls; } catch (e) { }
      if (!res) { res = []; for (const t of b) { try { res.push(String(await tr(t)).trim()); } catch (e) { res.push(''); } } }
      b.forEach((t, k) => { got.set(t, res[k] || ''); if (cache && res[k]) cache.set(t, res[k]); });
      done += b.length; if (onStep) onStep(done, where.size);
    };
    const worker = async () => { while (next < batches.length) await one(batches[next++]); };
    await Promise.all(Array.from({length: Math.min(opt.conc || 1, batches.length)}, worker));
    for (const [t, idx] of where) for (const i of idx) out[i] = got.get(t) || '';
    return out;
  }

  /* ---------- Từ vựng: the game's words, written as a Vietnamese player says them ---------- */
  /* the user's own list, one per line: "中文 = tiếng Việt"; "中文 = -" (or nothing after =) keeps the text as it is
     and does not cover it (a channel logo); a left side with no Chinese fixes the Vietnamese after translating */
  function parseVocab(str) {
    const pre = [], skip = [], post = [];
    for (const raw of String(str || '').split('\n')) {
      const l = raw.trim();
      if (!l || l.startsWith('#')) continue;
      const m = l.match(/^(.+?)\s*(?:=|->|→)\s*(.*)$/);
      if (!m) continue;
      const a = m[1].trim(), b = m[2].trim();
      if (!a) continue;
      if (CJK.test(a)) { if (!b || b === '-') skip.push(a); else pre.push([a, b]); }
      else if (b) post.push([a, b]);
    }
    return {pre, skip, post};
  }
  /* one-character hero names: these three are never ordinary words; the others only when they stand alone */
  const SAFE1 = '瑶暃曜', RISKY1 = '铠镜苍';
  function makeVocab(names, terms, user) {
    const u = parseVocab(user), map = new Map(), nm = new Set();
    for (const [zh, vi] of Object.entries(names || {})) if (zh && vi && CJK.test(zh) && !CJK.test(vi)) { map.set(zh, vi); nm.add(zh); }
    for (const [zh, vi, inSentence] of terms || []) { map.set(zh, vi); if (inSentence) nm.add(zh); else nm.delete(zh); }
    for (const [zh, vi] of u.pre) { map.set(zh, vi); nm.add(zh); }
    const exact = new Map();
    for (const [zh, vi] of map) exact.set(normTxt(zh), vi);
    const alt = keys => { const k = keys.filter(x => x.length >= 2).sort((a, b) => b.length - a.length); return k.length ? new RegExp(k.map(esc).join('|'), 'g') : null; };
    const ones = [...map.keys()].filter(k => k.length === 1 && (SAFE1 + RISKY1).includes(k)).join('');
    return {map, exact, skip: new Set(u.skip.map(normTxt)), post: u.post.sort((a, b) => b[0].length - a[0].length), sound: [...nm].filter(k => !(terms || []).some(t => t[0] === k)),
      re: alt([...map.keys()]), reN: alt([...nm]), one: ones ? new RegExp('[' + ones + ']', 'g') : null,
      size: map.size, own: u.pre.length + u.skip.length + u.post.length};
  }
  const PATTERNS = () => window.VSUB_PATTERNS || [];
  const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  /* a line before translating: {skip} (keep as it is), {vi} (known already: a name, a label made of names, or a line
     the vocabulary turned all into Vietnamese) or {zh} (to translate, with the game's words already in Vietnamese) */
  function prep(text, V) {
    const raw = String(text || '').trim(), n = normTxt(raw);
    if (!n) return {skip: true};
    if (!V) return {zh: raw};
    if (V.skip.has(n)) return {skip: true};
    if (V.exact.has(n)) return {vi: cap1(V.exact.get(n))};
    // labels side by side read as one line ("云中君 瑶"); a stray letter next to them ("R 周瑜") is a badge, left out
    const toks = raw.split(/[\s　]+/).filter(Boolean);
    if (toks.length > 1 && toks.some(t => CJK.test(t)) && toks.every(t => !CJK.test(t) || V.exact.has(normTxt(t))))
      return {vi: toks.filter(t => CJK.test(t) || t.length > 2 || /^\d+$/.test(t)).map(t => V.exact.get(normTxt(t)) || t).join(' ')};
    // a badge letter stuck to a name on a card ("R周瑜", "周瑜R"), not a word like C位
    if (raw.length <= 10 && !/[A-Za-z]{2}|C位|主C|副C|D牌/.test(raw)) {
      const nb = raw.replace(/(^|\s)[A-Za-z](?=[\u3400-\u9fff])/g, '$1').replace(/([\u3400-\u9fff])[A-Za-z](?=\s|$)/g, '$1').trim();
      if (nb !== raw) return prep(nb, V);
    }
    let hits = 0;
    const put = (re, s) => re ? s.replace(re, m => { hits++; return ' ' + V.map.get(m) + ' '; }) : s;
    const ones = s => V.one ? s.replace(V.one, (c, i, w) => {
      const p = w[i - 1] || '', q = w[i + 1] || '';
      if (SAFE1.includes(c) || ((!CJK.test(p) || '和与跟、，。'.includes(p)) && (!CJK.test(q) || '的和与跟、，。！？也都在是被把给'.includes(q)))) { hits++; return ' ' + V.map.get(c) + ' '; }
      return c;
    }) : s;
    const tidy = s => s.replace(/\s{2,}/g, ' ').replace(/\s+([，。！？、,.!?])/g, '$1').trim();
    const pats = s => { for (const [re, to] of PATTERNS()) s = s.replace(re, (...g) => { hits++; return to.replace(/\$(\d)/g, (_, k) => g[+k] || ''); }); return s; };
    const t = tidy(ones(put(V.re, pats(raw))));
    // one word or pattern made the whole line: done
    if (!CJK.test(t) && hits <= 1) return {vi: cap1(t.replace(/[，。！？、]/g, m => ({'，': ',', '。': '.', '！': '!', '？': '?', '、': ','}[m])))};
    // a sentence, or several pieces that would keep the Chinese word order ("周瑜阵容推荐" → "Chu Du đội hình gợi ý"):
    // the translator gets it with only the names and the words it gets wrong put in
    return {zh: tidy(ones(put(V.reN, pats(raw))))};
  }
  /* after translating: the user's Vietnamese fixes, tidy spaces */
  function fixVi(text, V) {
    let t = String(text || '');
    if (V && V.post.length) t = safeText(t, V.post);
    return cap1(t.replace(/\s+([,.!?;:])/g, '$1').replace(/\s{2,}/g, ' ').trim());
  }

  /* the speech recognizer writes a name with other characters that sound the same (江岛 for 姜导, 刘善 for 刘禅): such
     a stretch is put back as the name. Two-character names must match in tone too (打击 is not 妲己); longer ones may
     differ in tone and in -n/-ng (明世影 → 明世隐). */
  let PYI = null;
  const soft = r => r.replace(/\d$/, '').replace(/ng$/, 'n');
  const SMALL = '的了是在和就也都不有个这那我你他她它们着过吧呢吗啊把被让给对从向很还要会能';
  function soundIndex(V, PY, NPY) {
    if (!PYI && PY) { PYI = new Map(); for (const [r, cs] of Object.entries(PY)) for (const c of cs) PYI.set(c, r); }
    if (!PYI || V._snd) return V._snd;
    const idx = new Map();
    for (const zh of V.sound || []) {
      const cs = [...zh.replace(/·/g, '')];
      if (cs.length < 2 || cs.length > 8) continue;
      const rd = NPY && NPY[cs.join('')] ? NPY[cs.join('')].split(' ') : cs.map(c => PYI.get(c));
      if (rd.length !== cs.length || rd.some(r => !r)) continue;
      const k = soft(rd[0]);
      if (!idx.has(k)) idx.set(k, []);
      idx.get(k).push({zh: cs.join(''), cs, rd});
    }
    V._snd = idx;
    return idx;
  }
  function fixHeard(text, V, PY, NPY) {
    const idx = V && soundIndex(V, PY, NPY || window.VSUB_NPY);
    if (!idx || !text) return text;
    const ch = [...String(text)];
    let out = '', i = 0;
    while (i < ch.length) {
      const r = PYI.get(ch[i]);
      let best = null;
      if (r) for (const c of idx.get(soft(r)) || []) {
        const L = c.cs.length;
        if (i + L > ch.length || (best && L <= best.cs.length)) continue;
        let ok = true, same = 0;
        for (let j = 0; j < L && ok; j++) {
          if (ch[i + j] === c.cs[j]) { same++; continue; }
          const a = PYI.get(ch[i + j]), b = c.rd[j];
          // a little word (的, 一, 了…) in place of a letter of a short name is a sentence, not a misheard name
          if (!a || (L <= 2 && SMALL.includes(ch[i + j]))) { ok = false; break; }
          ok = a === b || (L >= 3 && soft(a) === soft(b));
        }
        if (ok && same < L) best = c;
        else if (ok) best = c;
      }
      if (best) { out += best.zh; i += best.cs.length; } else { out += ch[i]; i++; }
    }
    return out;
  }

  /* where the translated text goes on screen, like a card printed in Vietnamese: the letters about as tall as the
     Chinese they replace, the box hardly bigger than the Chinese. A longer translation gets smaller letters (and a
     second line only when the place is tall enough for two); small text is redone in its own colours, never in a dark
     box; a paragraph keeps its place and wraps in it; a column of Chinese gets its words stacked. Text at the left or
     right edge (a title) keeps that edge. Burned-in subtitles get the subtitle look, on one line when it fits. Sizes
     are fractions of the frame; lines are the lines as drawn (the preview and the video use the same). */
  function fitBox(b, text, W, H, measure, opt = {}) {
    const words = String(text).split(/\s+/).filter(Boolean);
    const wrapAt = (f, mw) => { const ls = []; let cur = ''; for (const w of words) { const n = cur ? cur + ' ' + w : w; if (!cur || measure(n, f) <= mw) cur = n; else { ls.push(cur); cur = w; } } if (cur) ls.push(cur); return ls.length ? ls : ['']; };
    const widest = (ls, f) => Math.max(...ls.map(l => measure(l, f)));
    if (b.sub) {
      const bw0 = b.w * W, bh0 = b.h * H, cx0 = (b.x + b.w / 2) * W, cy0 = (b.y + b.h / 2) * H, mW = 0.94 * W, pd = f => f * 0.35;
      const f0 = Math.max(0.026 * H, Math.min(0.062 * H, bh0 * 0.78 * (opt.size || 1)));
      let f = f0, ls = [String(text)];
      if (measure(String(text), f0) + 2 * pd(f0) > mW) {
        const fit1 = mW / (measure(String(text), 1) + 0.7);   // one line exactly as wide as allowed
        if (fit1 >= f0 * 0.75) f = fit1 * 0.99;
        else { f = f0 * 0.9; ls = wrapAt(f, mW - 2 * pd(f)); while (ls.length > 2 && f > 0.022 * H) { f *= 0.92; ls = wrapAt(f, mW - 2 * pd(f)); } }
      }
      const w = Math.min(mW, Math.max(bw0 + 2 * pd(f), widest(ls, f) + 2 * pd(f)));
      const h = Math.max(bh0 * 1.3, ls.length * f * 1.15 + pd(f) * 0.9);
      const x = Math.min(Math.max(cx0 - w / 2, 0.01 * W), 0.99 * W - w), y = Math.min(Math.max(cy0 - h / 2, 0.005 * H), 0.995 * H - h);
      return {x: x / W, y: y / H, w: w / W, h: h / H, fs: f / H, lines: ls.length, ls, cover: true};
    }
    const bw = b.w * W, bh = b.h * H, cx = (b.x + b.w / 2) * W, cy = (b.y + b.h / 2) * H, minF = 0.011 * H, padX = f => f * 0.22;
    const rows = Math.max(1, b.rows || 1), lh = b.vert ? bw : (b.lh || b.h / rows) * H;
    const cover = !!(opt.cover != null ? opt.cover : b.cover) || lh < 0.04 * H || !!b.vert;
    let room = null;
    const place = (w, h, ls, fs) => {
      const left = !b.vert && b.x < 0.15 && b.x + b.w < 0.6, right = !b.vert && b.x + b.w > 0.85 && b.x > 0.4;
      let x = left ? b.x * W - 0.1 * lh : right ? (b.x + b.w) * W + 0.1 * lh - w : cx - w / 2;
      if (room && w <= room.r - room.l + 1) x = Math.min(Math.max(x, room.l), room.r - w);
      x = Math.min(Math.max(x, 0.01 * W), 0.99 * W - w);
      const y = Math.min(Math.max(cy - h / 2, 0.005 * H), 0.995 * H - h);
      return {x: x / W, y: y / H, w: w / W, h: h / H, fs: fs / H, lines: ls.length, ls, cover};
    };
    if (b.vert) {
      const ls = words.length ? words : [String(text)];
      const fs = Math.max(minF, Math.min(bw * 0.8, (bw * 0.86) / Math.max(1, widest(ls, 1)), bh / (ls.length * 1.18 + 0.12)));
      return place(Math.max(bw, widest(ls, fs) + 2 * padX(fs)), Math.max(bh, ls.length * fs * 1.18 + 0.12 * fs), ls, fs);
    }
    const top = Math.max(minF, lh * 0.8);
    // a label on its own pill or band may use the whole of it (less a margin), like the guide video does
    room = cover && b.rl != null && b.rr != null ? {l: Math.min(b.x * W - 0.1 * lh, b.rl * W + 0.25 * lh), r: Math.max((b.x + b.w) * W + 0.1 * lh, b.rr * W - 0.25 * lh)} : null;   // never less than the Chinese and its edge
    let maxW = Math.min(0.96 * W, rows > 1 ? Math.max(bw * 1.06, bw + 0.4 * lh) : cover ? Math.max(bw * 1.15, bw + 1.2 * lh) : Math.max(bw * 1.3, bw + 1.5 * lh));
    if (room && room.r - room.l > maxW) maxW = Math.min(0.96 * W, room.r - room.l);
    const capH = rows > 1 ? bh * 1.12 : Math.max(bh, lh) * 1.25, maxLines = rows > 1 ? rows + 2 : 2;
    const fits = (n, fs) => {
      const ls = n === 1 ? [String(text)] : wrapAt(fs, maxW - 2 * padX(fs));
      return ls.length <= n && widest(ls, fs) + 2 * padX(fs) <= maxW + 0.5 && ls.length * fs * 1.18 + 0.12 * fs <= capH + 0.5 ? ls : null;
    };
    // for 1, 2, … lines: the biggest letters that fit the place
    const cand = [];
    for (let n = 1; n <= maxLines; n++) {
      if (!fits(n, minF)) continue;
      let lo = minF, hi = top;
      if (fits(n, hi)) lo = hi; else for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (fits(n, m)) lo = m; else hi = m; }
      cand.push({n, fs: lo, ls: fits(n, lo)});
    }
    // one line unless that makes the letters much smaller than two lines would
    let best = cand.find(c => c.n === 1 && c.fs >= top * 0.42) || cand.sort((p, q) => q.fs - p.fs)[0];
    if (!best) { const fs = Math.max(minF, top * 0.45); best = {fs, ls: wrapAt(fs, maxW - 2 * padX(fs))}; }
    const w = Math.min(0.98 * W, Math.max(rows > 1 ? bw : bw + 0.2 * lh, widest(best.ls, best.fs) + 2 * padX(best.fs)));
    const h = Math.max(rows > 1 ? bh : bh * 1.15, best.ls.length * best.fs * 1.18 + 0.12 * best.fs);
    return place(w, h, best.ls, best.fs);
  }

  /* ---------- "Dịch bằng Claude": the lines and the house style in one request to paste into Claude ---------- */
  /* spoken lines in order (they give the context), then each text on screen once */
  function aiItems(subs, boxes) {
    const it = [], seen = new Map();
    (subs || []).forEach((x, i) => it.push({k: 'L', s: x.s, src: x.src, ref: [i]}));
    (boxes || []).forEach((x, i) => { if (x.sub) it.push({k: 'L', s: x.s, src: x.src, ref: [i], box: true}); });
    it.sort((a, b) => a.s - b.s);
    (boxes || []).forEach((x, i) => {
      if (x.sub) return;
      const n = String(x.src || '').trim();
      if (seen.has(n)) { seen.get(n).ref.push(i); return; }
      const o = {k: 'C', s: x.s, src: n, big: x.h >= 0.055, ref: [i]};
      seen.set(n, o); it.push(o);
    });
    return it;
  }
  /* long videos in parts Claude answers in one go: at most 150 lines or about 6000 characters each */
  function aiParts(items, maxN = 150, maxC = 6000) {
    const parts = [];
    let cur = [], len = 0;
    items.forEach((x, i) => {
      if (cur.length && (cur.length >= maxN || len + x.src.length > maxC)) { parts.push(cur); cur = []; len = 0; }
      cur.push(i); len += x.src.length + 12;
    });
    if (cur.length) parts.push(cur);
    return parts;
  }
  function aiPrompt(items, part, pi, np, V, rules) {
    const nos = part.map(i => i + 1), text = part.map(i => items[i].src).join('\n');
    const words = new Map();
    if (V) {
      if (V.re) for (const m of text.matchAll(V.re)) if (!words.has(m[0])) words.set(m[0], V.map.get(m[0]));
      for (const i of part) { const n = normTxt(items[i].src); for (const t of String(items[i].src).split(/[\s　]+/)) { const v = V.exact.get(normTxt(t)); if (v && CJK.test(t) && !words.has(t)) words.set(t, v); } if (V.exact.has(n) && !words.has(items[i].src)) words.set(items[i].src, V.exact.get(n)); }
    }
    const voc = [...words].slice(0, 220).map(([a, b]) => `${a} = ${b}`).join('\n');
    const avoid = (rules || []).filter(([a, b]) => b).slice(0, 14).map(([a, b]) => `${a} → ${b}`).join(', ');
    const lines = part.map(i => { const x = items[i]; const sec = Math.round(x.s / 1000); return `${i + 1}. [${x.k === 'L' ? 'Lời ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : x.big ? 'Chữ lớn' : 'Chữ'}] ${x.src}`; }).join('\n');
    return [
      'Dịch giúp mình phụ đề cho một video hướng dẫn game Vương Giả Vạn Tượng Kỳ (game cờ nhân phẩm của Vương Giả Vinh Diệu) từ tiếng Trung sang tiếng Việt, để đăng TikTok.',
      '',
      'Cách dịch:',
      '- Dịch ý cho tự nhiên, như game thủ Việt đang nói chuyện với nhau, không dịch từng chữ. Câu ngắn, gọn, có nhịp, đọc lướt là hiểu.',
      '- Giữ cái hài, cái "lầy" của người nói bằng cách nói quen thuộc của game thủ Việt, ví dụ 吃鸡 → "ăn top 1", 版本答案 → "bài meta", 一打七 → "1 đánh 7", 锁血 → "khóa máu", 上分 → "leo điểm".',
      '- Tên tướng, trang bị, thiên phú, hiệu ứng, kỳ thủ: viết đúng như bảng từ vựng bên dưới. Không phiên âm pinyin, không dịch nghĩa tên.',
      '- Dòng [Lời …] là lời nói do máy nghe: không có dấu câu, có thể sai chữ đồng âm, một câu có thể bị cắt sang dòng sau. Đọc cả đoạn để hiểu ý rồi đoán theo ngữ cảnh của game mà sửa. Mỗi dòng dịch thành đúng một dòng, khoảng 12 từ trở xuống; không gộp, không tách, không bỏ dòng.',
      '- Dòng [Chữ] là chữ hiện trên màn hình (nhãn, tên thẻ, mô tả): dịch ngắn như nhãn trong game, dài gần bằng chữ gốc, viết hoa chữ đầu. Tên riêng thì chỉ ghi tên. Dòng [Chữ lớn] là tiêu đề: viết IN HOA.',
      avoid ? `- Tránh mấy từ TikTok hay bóp, thay như sau: ${avoid}.` : '',
      '- Chữ không cần dịch (số, logo, tên kênh) thì chép y nguyên.',
      '',
      'Ví dụ đúng giọng:',
      '一回合战斗提升两百级 → Một vòng giao tranh tăng 200 cấp',
      '只需一张周瑜就能直接吃鸡 → Chỉ cần 1 lá Chu Du là ăn top 1',
      '被七个人围殴还能满血获胜 → Bị 7 người vây đánh vẫn thắng đầy máu',
      '直接让周瑜化身传奇耐活王 → Biến Chu Du thành "vua lì đòn" huyền thoại',
      '',
      `Trả lời đúng một kiểu: mỗi dòng là "số. bản dịch", đủ ${part.length} dòng từ ${nos[0]} đến ${nos[nos.length - 1]}, không thêm lời giải thích, tiêu đề hay dấu ngoặc.`,
      '',
      voc ? 'Từ vựng (chữ Trung = cách viết tiếng Việt):\n' + voc + '\n' : '',
      `Các dòng cần dịch${np > 1 ? ` (phần ${pi + 1}/${np})` : ''}:`,
      lines
    ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
  }
  /* Claude's answer back into lines: "12. bản dịch" (a copied tag such as "[Lời 0:03]" and quotes are taken off) */
  function parseReply(text) {
    const out = new Map();
    for (const raw of String(text || '').split(/\r?\n/)) {
      const m = raw.match(/^\s*(?:[-*•]\s*)?\**(\d{1,5})\**\s*[.)：:、]\**\s*(.*)$/);
      if (!m) continue;
      let t = m[2].replace(/^\[(?:Lời[^\]]*|Chữ(?: lớn)?)\]\s*/i, '').trim().replace(/^["“'](.*)["”']$/, '$1').trim();
      if (t) out.set(+m[1], t);
    }
    return out;
  }
  window.VSUB = {tracks, framePieces, cutKept, dedupe, subBand, dropSpoken, splitSegs, fixHeard, cutAt, parseRules, safeText, DEFAULT_RULES, fmtT, trAll, normTxt, keepLine, parseVocab, makeVocab, prep, fixVi, fitBox, estimate, everyFor, fmtB, fmtMin, aiItems, aiParts, aiPrompt, parseReply, hex};

  /* ---------- screen ---------- */
  const $ = id => document.getElementById(id);
  if (!$('wk-video')) return;
  const Cap = window.Capacitor, native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const VS = window.__vsTestPlugin || (native && window.capacitorExports && window.capacitorExports.registerPlugin ? window.capacitorExports.registerPlugin('VideoSub') : null);   // __vsTestPlugin: test stand-in, never set in the app
  const fileSrc = p => Cap && Cap.convertFileSrc ? Cap.convertFileSrc(p) : p;
  window.__vsPlugin = VS;
  const LSG = k => { try { return localStorage.getItem('pd_vs_' + k); } catch (e) { return null; } };
  const LSS = (k, v) => { try { localStorage.setItem('pd_vs_' + k, v); } catch (e) { } };
  const H = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const V = {info: null, subs: [], boxes: [], out: null, busy: false, size: +(LSG('size') || 1), pos: +(LSG('pos') || 0.72), look: LSG('look') || 'yellow', font: LSG('font') || 'dejavu', more: {s: 60, b: 60, p: 60}, q: '', ai: null};
  /* the job in hand is kept on the phone: closing the app does not lose the listening, the translation or the edits */
  const keepJob = stage => { try { localStorage.setItem('pd_vs_job', JSON.stringify({stage, info: V.info, lang: $('vsLang').value, subs: V.subs.map(({s, e, src, vi, ed}) => ({s, e, src, vi, ed})), boxes: V.boxes.map(({s, e, x, y, w, h, src, vi, ed, bg, fg, cover, sub, n}) => ({s, e, x, y, w, h, src, vi, ed, bg, fg, cover, sub, n})), at: Date.now()})); } catch (e) { } };
  let saveT = 0; const keepSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => keepJob('review'), 800); };
  const job = () => { try { return JSON.parse(localStorage.getItem('pd_vs_job') || 'null'); } catch (e) { return null; } };
  window.__vs = V;

  $('vsLang').value = LSG('lang') || 'zh-CN';
  $('vsLang').onchange = () => LSS('lang', $('vsLang').value);
  $('vsRules').value = LSG('rules') || DEFAULT_RULES;
  $('vsRules').oninput = () => { LSS('rules', $('vsRules').value); drawLayer(true); };
  for (const id of ['vsDoSpeech', 'vsDoText', 'vsSafe']) { const v = LSG(id); if (v != null) $(id).checked = v === '1'; $(id).onchange = () => { LSS(id, $(id).checked ? '1' : '0'); if (id === 'vsSafe') drawLayer(true); else drawEstimate(); }; }
  $('vsQuality').value = LSG('quality') || 'high';
  $('vsQuality').onchange = () => LSS('quality', $('vsQuality').value);
  $('vsMinH').value = LSG('minH') || '0.03';
  $('vsMinH').onchange = () => LSS('minH', $('vsMinH').value);
  $('vsLook').value = V.look;
  $('vsLook').onchange = () => { V.look = $('vsLook').value; LSS('look', V.look); drawLayer(true); };
  $('vsFont').value = V.font;
  $('vsFont').onchange = () => { V.font = $('vsFont').value; LSS('font', V.font); drawLayer(true); };
  const rules = () => $('vsSafe').checked ? parseRules($('vsRules').value) : [];
  const show = (id, on) => { $(id).hidden = !on; };
  const say = (t, err) => { $('vsInfo').textContent = t; $('vsInfo').className = 'note' + (err ? ' err' : ''); };
  const stage = (t, p) => { $('vsStage').textContent = t; $('vsBar').style.width = Math.round(Math.max(0, Math.min(1, p || 0)) * 100) + '%'; };
  const toast = t => { if (window.toast) window.toast(t); else say(t); };

  /* ---------- the vocabulary ---------- */
  const DEFAULT_VOCAB = '# Mỗi dòng: chữ gốc = cách dịch. Dòng của bạn được dùng trước bảng có sẵn.\n# Để "-" bên phải: giữ nguyên chữ đó, không che (logo, tên kênh).\n# Bên trái là tiếng Việt: sửa chữ máy dịch hay sai, ví dụ: Yunzhongjun = Vân Trung Quân\n暗藏玄G = -';
  $('vsVocab').value = LSG('vocab') != null ? LSG('vocab') : DEFAULT_VOCAB;
  let VOC = null;
  const vocab = () => {
    if (!VOC) {
      let live = {}; try { live = window.WXQ_names ? window.WXQ_names() : {}; } catch (e) { }
      VOC = makeVocab(Object.assign({}, window.VSUB_NAMES || {}, live, window.VSUB_ALIASES || {}), window.VSUB_TERMS || [], $('vsVocab').value);
    }
    return VOC;
  };
  const drawVocabInfo = () => { const v = vocab(); $('vsVocabInfo').textContent = `${v.size} từ: tên tướng, trang bị, thiên phú, hiệu ứng, kỳ thủ và các câu hay gặp trong video hướng dẫn${v.own ? `; ${v.own} dòng của bạn` : ''}.`; };
  let vocT = 0;
  $('vsVocab').oninput = () => { LSS('vocab', $('vsVocab').value); clearTimeout(vocT); vocT = setTimeout(() => { VOC = null; drawVocabInfo(); drawVocabHits(); }, 500); };
  function drawVocabHits() {
    const q = $('vsVocabFind').value.trim().toLowerCase();
    if (!q) { $('vsVocabHits').innerHTML = ''; return; }
    const hits = [];
    for (const [zh, vi] of vocab().map) { if (zh.includes(q) || vi.toLowerCase().includes(q)) hits.push([zh, vi]); if (hits.length >= 40) break; }
    $('vsVocabHits').innerHTML = hits.length ? hits.map(([a, b]) => `<div class="vsvoc"><span>${H(a)}</span><b>${H(b)}</b></div>`).join('') : '<div class="note">Không có từ nào khớp. Thêm vào Từ vựng riêng bên dưới.</div>';
  }
  $('vsVocabFind').oninput = drawVocabHits;
  $('vsVocabBox').addEventListener('toggle', () => { if ($('vsVocabBox').open) drawVocabInfo(); });

  if (!VS) say('Dịch video chỉ dùng được trong app Android (Android 13 trở lên).', true);

  /* listening: the phone's Google recognizer, or the model on the phone (no network, no microphone, faster) */
  const ASR = {lib: false, ready: false, busy: false, p: 0};
  async function asrCheck() {
    if (!VS || !VS.asrInfo) return;
    try { Object.assign(ASR, await VS.asrInfo()); } catch (e) { }
    const opt = $('vsEngine').querySelector('[value=offline]');
    opt.disabled = !ASR.lib;
    if (LSG('engine') == null && ASR.lib) $('vsEngine').value = 'offline';
    drawAsr();
  }
  function drawAsr() {
    const off = $('vsEngine').value === 'offline';
    show('vsAsrNote', off || ASR.busy); show('vsAsrRow', off && !ASR.ready && !ASR.busy && ASR.lib);
    $('vsAsrNote').textContent = !ASR.lib ? 'Bản app này chưa có bộ nghe trên máy.' : ASR.busy ? `Đang tải bộ nghe trên máy: ${ASR.p}%` : ASR.ready ? 'Bộ nghe trên máy đã sẵn sàng: nghe ngay trên điện thoại, không cần mạng, không bật micro.' : 'Cần tải bộ nghe một lần (khoảng 80 MB, nên dùng Wi-Fi). Bấm Bắt đầu cũng tự tải.';
    $('vsAsrNote').className = 'note' + (!ASR.lib ? ' err' : '');
  }
  async function asrGet() {
    if (ASR.busy || ASR.ready) return ASR.ready;
    ASR.busy = true; ASR.p = 0; drawAsr();
    try { const r = await VS.asrGet(); ASR.ready = !!r.ready; }
    catch (e) { say(String(e && e.message || e), true); }
    finally { ASR.busy = false; drawAsr(); }
    return ASR.ready;
  }
  $('vsEngine').value = LSG('engine') || 'google';
  $('vsEngine').onchange = () => { LSS('engine', $('vsEngine').value); drawAsr(); drawEstimate(); };
  $('vsAsrGet').onclick = asrGet;
  window.__vsAsrGet = asrGet;
  asrCheck();
  /* a job left from last time: offer to go on with it */
  function showResume() {
    const j = job();
    if (!VS || !j || !j.info || V.info) { show('vsResume', false); return; }
    const sec = Math.round(j.info.duration / 1000);
    $('vsResumeTx').textContent = `Video ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} đang làm dở` + (j.stage === 'analyze' ? ' (đang nghe và đọc).' : `: ${j.subs.length} câu phụ đề, ${j.boxes.length} chữ trên màn hình đã dịch.`);
    show('vsResume', true);
  }
  showResume();
  $('vsResumeNo').onclick = () => { try { localStorage.removeItem('pd_vs_job'); } catch (e) { } show('vsResume', false); };
  $('vsResumeGo').onclick = async () => {
    const j = job(); if (!j || V.busy) return;
    try { setInfo(await VS.open({path: j.info.path})); } catch (e) { say('Không mở lại được video cũ (có thể đã bị xoá hoặc chuyển chỗ). Chọn lại video.', true); show('vsResume', false); return; }
    $('vsLang').value = j.lang || 'zh-CN';
    show('vsResume', false);
    if (j.stage === 'analyze') {
      const r = await VS.last({path: j.info.path}).catch(() => ({}));
      if (r && (r.segments || r.frames)) { await finishRun(r, j.lang || 'zh-CN', []); return; }
      say('Lần trước chưa nghe và đọc xong. Bấm "Bắt đầu nghe và đọc" để làm lại.'); return;
    }
    V.subs = j.subs || []; V.boxes = j.boxes || [];
    say(`Mở lại: ${V.subs.length} câu phụ đề, ${V.boxes.length} chữ trên màn hình.`);
    review();
  };
  /* listening and reading run side by side: both shown */
  const P = {l: '', f: '', pl: -1, pf: -1};
  const drawP = () => { const t = [P.l, P.f].filter(Boolean).join(' · '), q = [P.pl, P.pf].filter(x => x >= 0); stage(t || 'Đang làm…', q.length ? q.reduce((a, b) => a + b, 0) / q.length : 0); };
  if (VS) VS.addListener('progress', e => {
    if (e.stage === 'model') { ASR.p = e.p || 0; drawAsr(); if (V.busy) stage(`Đang tải bộ nghe trên máy: ${ASR.p}%`, ASR.p / 100); return; }
    if (!V.busy) return;
    if (e.stage === 'listen') { P.l = `Nghe: ${e.i || 0}/${e.n || '?'} đoạn${e.engine ? ' (' + e.engine + ')' : ''}${e.text ? ' · ' + e.text.slice(0, 30) : ''}`; P.pl = e.n ? e.i / e.n : 0; drawP(); }
    if (e.stage === 'frames') { P.f = `Đọc chữ: khung ${e.i}/${e.n}`; P.pf = e.n ? e.i / e.n : 0; drawP(); }
    if (e.stage === 'render') stage(`Đang làm video: ${e.p}%`, (e.p || 0) / 100);
  });

  function setInfo(info) {
    V.info = info; V.subs = []; V.boxes = []; V.out = null; V.more = {s: 60, b: 60, p: 60}; V.q = ''; V.ai = null;
    const sec = Math.round(info.duration / 1000);
    const len = sec >= 3600 ? `${Math.floor(sec / 3600)}:${String(Math.floor(sec % 3600 / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    say(`Video ${len} · ${info.width}×${info.height} · ${fmtB(info.bytes || 0)}${info.audio ? '' : ' · không có tiếng'}`);
    if (info.sdk && info.sdk < 33) say('Máy này chạy Android cũ hơn 13 nên chưa nghe được tiếng trong video; vẫn đọc được chữ trên màn hình.', true);
    show('vsOpts', true); show('vsReview', false); show('vsDone', false); show('vsResume', false);
    drawEstimate();
  }
  function drawEstimate() {
    if (!V.info) return;
    const e = estimate(V.info, $('vsDoSpeech').checked, $('vsDoText').checked, $('vsEngine').value === 'offline'), free = V.info.free || 0;
    const first = e.listen && e.read ? `nghe và đọc chữ cùng lúc ${fmtMin(e.both)}` : e.listen ? 'nghe ' + fmtMin(e.listen) : e.read ? 'đọc chữ ' + fmtMin(e.read) : '';
    $('vsEst').textContent = `Ước tính: ${[first, 'xuất video ' + fmtMin(e.make)].filter(Boolean).join(', ')}. Cần trống khoảng ${fmtB(e.need)}${free ? ` (máy còn ${fmtB(free)})` : ''}. Trong lúc làm có thông báo trên điện thoại, tắt màn hình vẫn chạy tiếp.`;
    $('vsEst').className = 'note' + (free && free < e.need * 1.2 ? ' err' : '');
  }
  $('vsPick').onclick = async () => {
    if (!VS || V.busy) return;
    const before = [$('vsInfo').textContent, $('vsInfo').className];
    say('Đang mở video…');
    try { setInfo(await VS.pick()); } catch (e) {
      if (/CANCEL|Chưa chọn/.test(String(e && (e.code || e.message)))) { $('vsInfo').textContent = before[0]; $('vsInfo').className = before[1]; }
      else say(String(e && e.message || e), true);
    }
  };
  window.__vsOpen = async path => { setInfo(await VS.open({path})); return V.info; };

  /* translations already made (labels repeat from video to video): kept on the phone */
  let TM = null;
  const tmLoad = () => { if (!TM) { TM = new Map(); try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('pd_vs_tm') || '{}'))) TM.set(k, v); } catch (e) { } } return TM; };
  const tmSave = () => { if (!TM) return; const e = [...TM].slice(-3000); try { localStorage.setItem('pd_vs_tm', JSON.stringify(Object.fromEntries(e))); } catch (x) { } };
  /* each line through the vocabulary, the rest machine translated; null = keep the original (no cover) */
  async function translate(srcs, lang, onStep) {
    const zh = lang.startsWith('zh'), VV = zh ? vocab() : null;
    const pre = srcs.map(s => prep(s, VV));
    const vi = await trAll(pre.map(p => p.zh || ''), t => window.PDTr(t, zh ? 'zh-CN' : 'en', 'vi'), onStep, {conc: 3, cache: tmLoad()});
    tmSave();
    return pre.map((p, i) => p.skip ? null : fixVi(p.vi != null ? p.vi : vi[i], VV));
  }
  /* text width in the same bold face the video gets (Android draws with its own sans-serif, Roboto, bold) */
  /* the letters the video gets: DejaVu Sans Bold (shipped in fonts/, heavy and wide like the guide videos) or the
     phone's own bold sans-serif */
  const FONT = px => V.font === 'system' ? `bold ${px}px Roboto, "Noto Sans", sans-serif` : `${px}px "PD Sub", Roboto, sans-serif`;
  const fontReady = (window.FontFace ? new FontFace('PD Sub', 'url(fonts/DejaVuSans-Bold.ttf)').load().then(f => { document.fonts.add(f); }) : Promise.resolve())
    .catch(() => { }).then(() => { for (const x of V.boxes) x._k = null; drawLayer(true); });
  const mctx = document.createElement('canvas').getContext('2d');
  const measure = (t, px) => { mctx.font = FONT(px); return mctx.measureText(t).width; };
  /* a section title at the top (big, short) in capitals, like the guide video's "ĐỘI HÌNH", "VÒNG 1-3" */
  const heading = x => !x.sub && !x.vert && (x.rows || 1) === 1 && (x.lh || x.h) >= 0.055 && x.y < 0.2 && ((x.src || '').match(/[㐀-鿿]/g) || []).length <= 8;
  const boxAt = x => { const R = rules(), t0 = safeText(x.vi, R), t = heading(x) ? t0.toLocaleUpperCase('vi') : t0, k = t + '|' + x.x + x.y + x.w + x.h + x.cover + V.font + (x.sub ? '|' + V.size : ''); if (x._k !== k) { x._k = k; x._t = t; x._f = fitBox(x, t, V.info.width, V.info.height, measure, {size: V.size}); } return x._f; };
  /* a burned-in subtitle gets the subtitle look: yellow (or white) letters on the dark box */
  const colorsOf = x => x.sub ? {bg: '#181012', fg: V.look === 'yellow' ? '#ffd638' : '#ffffff'} : {bg: x.bg || '#0c0e16', fg: x.fg || '#ffffff'};
  async function run() {
    if (!V.info || V.busy) return;
    const lang = $('vsLang').value, doS = $('vsDoSpeech').checked && V.info.audio, doT = $('vsDoText').checked;
    if (!doS && !doT) { say('Chọn ít nhất một việc: nghe lời nói hoặc đọc chữ trên màn hình.', true); return; }
    V.busy = true; show('vsBusy', true); show('vsOpts', false); show('vsReview', false);
    keepJob('analyze');
    Object.assign(P, {l: '', f: '', pl: -1, pf: -1});
    stage(doS ? 'Đang tách tiếng…' : 'Đang đọc chữ trên màn hình…', 0);
    let r, engine = $('vsEngine').value;
    if (doS && engine === 'offline' && !ASR.ready && ASR.lib) { stage('Đang tải bộ nghe trên máy…', 0); if (!(await asrGet())) engine = 'google'; }
    try { r = await VS.analyze({path: V.info.path, lang, speech: doS, text: doT, engine, script: lang.startsWith('zh') ? 'zh' : 'latin', every: everyFor(V.info.duration), maxSide: 1024}); }
    catch (e) { V.busy = false; show('vsBusy', false); show('vsOpts', true); say(/CANCEL|huỷ/.test(String(e && (e.code || e.message))) ? 'Đã huỷ.' : String(e && e.message || e), true); return; }
    await finishRun(r, lang, []);
  }
  const secs = ms => ms >= 60000 ? Math.round(ms / 60000) + ' phút' : Math.max(1, Math.round(ms / 1000)) + ' giây';
  /* what the phone heard and read, made into lines, translated, then shown for checking */
  async function finishRun(r, lang, notes) {
    V.busy = true; show('vsBusy', true); show('vsOpts', false);
    try {
      if (r.listenError) notes.push('Không nghe được: ' + r.listenError);
      if (r.framesError) notes.push(r.framesError);
      if (r.note) notes.push(r.note);
      const segs = r.segments || [];
      if (r.engine && r.segments) {
        const heard = segs.filter(s => String(s.text || '').trim()).length, errs = {};
        segs.forEach(s => { if (s.err) errs[s.err] = (errs[s.err] || 0) + 1; });
        const el = Object.entries(errs).map(([k, n]) => `${k} ×${n}`).join(', ');
        notes.push(`Nghe bằng ${r.engine}: ${heard}/${segs.length} đoạn ra chữ${el ? ` (${el})` : ''}.`);
      }
      if (r.frames && r.ocr != null) notes.push(`Đọc ${r.ocr} khung hình${r.same ? `, bỏ qua ${r.same} khung giống khung trước` : ''}.`);
      if (r.ms) notes.push(`Nghe và đọc xong trong ${secs(r.ms)}.`);
      const zh0 = lang.startsWith('zh'), V0 = zh0 ? vocab() : null;
      const heard = zh0 ? segs.map(s => Object.assign({}, s, {text: fixHeard(s.text, V0, window.VSUB_PY)})) : segs;
      V.subs = splitSegs(heard, lang, V0 && V0.re ? p => [...p.matchAll(V0.re)].map(m => [m.index, m.index + m[0].length]) : null);
      if (r.segments && !V.subs.length && !r.listenError) notes.push('Không nghe ra lời nói nào trong video.' + (r.engine !== 'Paraformer trên máy' && ASR.lib ? ' Thử chọn "Nghe bằng: Bộ nghe trên máy" rồi làm lại.' : ''));
      const zh = lang.startsWith('zh'), VV = zh ? vocab() : null;
      V.boxes = r.frames ? tracks(r.frames, r.every, {lang: zh ? 'zh' : 'en', minH: +$('vsMinH').value || 0.03, known: VV ? n => VV.exact.has(n) : null, kept: VV ? [...VV.skip] : []}) : [];
      const band = subBand(V.boxes);
      if (band) V.boxes.forEach((b, i) => { if (band.idx.has(i)) Object.assign(b, {sub: true, cover: true}); });
      V.boxes = V.boxes.filter(b => b.sub || b.n >= 2 || b.h >= 0.05);
      if (band) {
        const before = V.subs.length, nsub = V.boxes.filter(b => b.sub).length;
        // a video that writes what is said in its own subtitles needs no heard ones: the phone mishears names
        // ("Ming Shigao" for 明世隐) where the subtitle has them right
        V.subs = nsub >= 6 ? [] : dropSpoken(V.subs, V.boxes);
        V.pos = Math.max(0.15, Math.min(0.9, band.y));   // the other subtitles go where the video's own subtitles are
        notes.push(`Video có sẵn phụ đề tiếng Trung (${nsub} dòng): app dịch đúng phụ đề đó và phủ lên chỗ chữ Trung${before > V.subs.length ? `, bỏ ${before - V.subs.length} câu nghe được vì trùng với phụ đề có sẵn` : ''}.`);
      }
      const all = V.subs.map(x => x.src).concat(V.boxes.map(x => x.src));
      if (all.length) {
        const t0 = Date.now();
        stage('Đang dịch sang tiếng Việt…', 0);
        const vi = await translate(all, lang, (d, n) => stage(`Đang dịch sang tiếng Việt: ${d}/${n}`, d / n));
        V.subs.forEach((x, i) => { x.vi = vi[i] || ''; });
        V.boxes.forEach((x, i) => { x.vi = vi[V.subs.length + i]; });
        V.boxes = V.boxes.filter(x => x.vi !== null);
        notes.push(`Dịch xong trong ${secs(Date.now() - t0)}.`);
      }
      keepJob('review');
      const got = V.subs.length || V.boxes.length;
      const np = V.boxes.filter(b => b.sub).length;
      say((got ? `Xong: ${[np ? np + ' dòng phụ đề có sẵn' : '', V.subs.length ? V.subs.length + ' câu nghe được' : '', V.boxes.length - np ? (V.boxes.length - np) + ' chữ trên màn hình' : ''].filter(Boolean).join(', ')}. Sửa lại nếu cần, hoặc nhờ Claude dịch cho hay hơn, rồi bấm Xuất video ở dưới cùng màn hình. ` : '') + notes.join(' '), !got);
      review();
    } finally { V.busy = false; show('vsBusy', false); show('vsOpts', true); }
  }
  $('vsGo').onclick = run;
  window.__vsRun = run;
  $('vsStop').onclick = async () => { try { await VS.cancel(); } catch (e) { } };
  /* the vocabulary changed: translate again every line not fixed by hand or by Claude */
  async function again() {
    if (!V.info || V.busy) return;
    const lang = $('vsLang').value, todo = [];
    V.subs.forEach(x => { if (!x.ed) todo.push(x); });
    V.boxes.forEach(x => { if (!x.ed) todo.push(x); });
    if (!todo.length) { say('Dòng nào cũng đã được sửa tay hoặc do Claude dịch nên không dịch lại.'); return; }
    V.busy = true; show('vsBusy', true); stage('Đang dịch lại…', 0);
    try {
      VOC = null;
      const vi = await translate(todo.map(x => x.src), lang, (d, n) => stage(`Đang dịch lại: ${d}/${n}`, d / n));
      todo.forEach((x, i) => { x.vi = vi[i] == null ? '' : vi[i]; });
      keepJob('review'); drawRows(); drawLayer(true);
      say(`Đã dịch lại ${todo.length} dòng theo từ vựng mới.`);
    } finally { V.busy = false; show('vsBusy', false); }
  }
  $('vsAgain').onclick = again;
  $('vsRedo').onclick = async () => {
    if (!V.info || V.busy) return;
    const r = await VS.last({path: V.info.path}).catch(() => ({}));
    if (!r || !(r.segments || r.frames)) { say('Không còn bản nghe và đọc lần trước của video này. Bấm "Bắt đầu nghe và đọc" để làm lại.', true); return; }
    await finishRun(r, $('vsLang').value, ['Đã làm lại từ lần nghe và đọc trước, không cần nghe lại.']);
  };

  function rowHtml(x, i, kind) {
    const tag = x.ed === 'ai' ? '<span class="vstag">Claude</span>' : x.ed ? '<span class="vstag">đã sửa</span>' : '';
    return `<div class="vsrow" data-k="${kind}" data-i="${i}"><div class="vsrow-h"><button class="vst" data-seek="${x.s}">${fmtT(x.s)} – ${fmtT(x.e)}</button><span class="vsrc">${H(x.src)}</span>${tag}<button class="vsdel" data-del aria-label="Bỏ dòng này">×</button></div><textarea rows="2" data-vi aria-label="Bản dịch">${H(x.vi || '')}</textarea></div>`;
  }
  function review() {
    show('vsReview', true); show('vsOpts', true);
    $('vsVideo').src = fileSrc(V.info.path);
    const r = V.info.width / Math.max(1, V.info.height);
    $('vsPlay').style.aspectRatio = r.toFixed(4);
    $('vsPlay').style.maxWidth = r < 1 ? `calc(62vh * ${r.toFixed(4)})` : '100%';
    drawCounts();
    drawRows();
    drawAi();
    $('vsSize').value = String(V.size); $('vsPos').value = String(V.pos); $('vsLook').value = V.look;
    show('vsDock', true);
    drawLayer(true);
  }
  const nP = () => V.boxes.filter(b => b.sub).length;
  const drawCounts = () => { $('vsSubsH').textContent = `Phụ đề lời nói (${V.subs.length})`; $('vsBoxesH').textContent = `Chữ trên màn hình (${V.boxes.length - nP()})`; $('vsPsubH').textContent = `Phụ đề có sẵn trong video (${nP()})`; show('vsPsubH', nP() > 0); show('vsPsubs', nP() > 0); };
  const list = k => k === 's' ? V.subs : V.boxes;
  /* a long video has hundreds of lines: 60 at a time, more on request, and a search over both lists */
  function drawRows() {
    const q = V.q.trim().toLowerCase();
    for (const [k, id, empty] of [['p', 'vsPsubs', ''], ['s', 'vsSubs', 'Không có câu nào.'], ['b', 'vsBoxes', 'Không có chữ nào đủ lớn để dịch.']]) {
      const all = list(k).map((x, i) => [x, i]).filter(([x]) => (k === 's' || (k === 'p') === !!x.sub) && (!q || (x.src + ' ' + (x.vi || '')).toLowerCase().includes(q)));
      const n = V.more[k], left = all.length - n;
      $(id).innerHTML = (all.slice(0, n).map(([x, i]) => rowHtml(x, i, k)).join('') || `<div class="note">${q ? 'Không có dòng nào khớp.' : empty}</div>`)
        + (left > 0 ? `<button class="btn btns vsmore" data-more="${k}">Hiện thêm ${Math.min(60, left)} dòng (còn ${left})</button>` : '');
    }
    show('vsFind', V.subs.length + V.boxes.length > 30);
  }
  $('vsFind').oninput = () => { V.q = $('vsFind').value; V.more = {s: 60, b: 60, p: 60}; drawRows(); };
  $('vsReview').addEventListener('input', e => {
    const ta = e.target.closest('[data-vi]'); if (!ta) return;
    const row = ta.closest('.vsrow'), x = list(row.dataset.k)[+row.dataset.i]; x.vi = ta.value; x.ed = true;
    // the same words elsewhere on screen (a label shown many times) change with it, unless fixed by hand there
    if (row.dataset.k === 'b') for (const y of V.boxes) if (y !== x && !y.sub && y.src === x.src && y.ed !== true) y.vi = ta.value;
    drawLayer(true); keepSoon();
  });
  $('vsReview').addEventListener('change', e => { const ta = e.target.closest('[data-vi]'); if (ta && ta.closest('.vsrow').dataset.k === 'b') drawRows(); });
  $('vsReview').addEventListener('click', e => {
    const sk = e.target.closest('[data-seek]'); if (sk) { $('vsVideo').currentTime = +sk.dataset.seek / 1000 + 0.05; drawLayer(true); return; }
    const del = e.target.closest('[data-del]'); if (del) { const row = del.closest('.vsrow'); list(row.dataset.k).splice(+row.dataset.i, 1); keepSoon(); drawRows(); drawLayer(true); drawCounts(); V.ai = null; drawAi(); return; }
    const mo = e.target.closest('[data-more]'); if (mo) { V.more[mo.dataset.more] += 60; drawRows(); }
  });
  $('vsSize').onchange = () => { V.size = +$('vsSize').value; LSS('size', V.size); drawLayer(true); };
  $('vsPos').oninput = () => { V.pos = +$('vsPos').value; LSS('pos', V.pos); drawLayer(true); };

  /* ---------- Dịch bằng Claude ---------- */
  function aiState() {
    if (!V.ai) { const items = aiItems(V.subs, V.boxes); V.ai = {items, parts: aiParts(items)}; }
    return V.ai;
  }
  function drawAi() {
    const A = aiState(), n = A.items.length;
    show('vsAi', n > 0);
    if (!n) return;
    $('vsAiParts').innerHTML = A.parts.map((p, i) => `<button class="btn ${i ? 'btns' : 'btnj'}" data-aicopy="${i}">${A.parts.length > 1 ? `Chép phần ${i + 1}/${A.parts.length} và mở Claude (dòng ${p[0] + 1}–${p[p.length - 1] + 1})` : `Chép yêu cầu và mở Claude (${n} dòng)`}</button>`).join('');
    aiHint();
  }
  /* the reminder in the bottom bar: shown while no line has Claude's translation */
  function aiHint() {
    const A = V.ai, any = (V.subs || []).concat(V.boxes || []).some(x => x.ed === 'ai');
    show('vsDockAi', !!(A && A.items.length) && !any);
  }
  const openClaude = () => { if (VS && VS.openClaude) VS.openClaude().catch(() => window.open('https://claude.ai/new', '_blank')); else window.open('https://claude.ai/new', '_blank'); };
  $('vsDockAiGo').onclick = () => { const p = $('vsAi'); if (p) p.scrollIntoView({behavior: 'smooth', block: 'start'}); };
  async function copyText(t) {
    if (VS && VS.copy) { await VS.copy({text: t}); return; }
    await navigator.clipboard.writeText(t);
  }
  $('vsAiParts').addEventListener('click', async e => {
    const b = e.target.closest('[data-aicopy]'); if (!b) return;
    const A = aiState(), i = +b.dataset.aicopy, R = $('vsSafe').checked ? parseRules($('vsRules').value) : [];
    const text = aiPrompt(A.items, A.parts[i], i, A.parts.length, $('vsLang').value.startsWith('zh') ? vocab() : null, R);
    window.__vsLastPrompt = text;
    try { await copyText(text); $('vsAiNote').textContent = `Đã chép ${A.parts.length > 1 ? 'phần ' + (i + 1) : 'yêu cầu'}. Trong Claude: dán vào ô chat rồi gửi; trả lời xong thì chép hết câu trả lời, quay lại đây bấm "Dán câu trả lời".`; }
    catch (x) { $('vsAiNote').textContent = 'Không chép được vào bộ nhớ tạm: ' + (x && x.message || x); return; }
    if (!b.dataset.noopen) setTimeout(openClaude, 350);
  });
  $('vsAiOpen').onclick = openClaude;
  $('vsAiPaste').onclick = async () => {
    try { const r = VS && VS.paste ? await VS.paste() : {text: await navigator.clipboard.readText()}; if (r && r.text) { $('vsAiIn').value = r.text; applyAi(); } else $('vsAiNote').textContent = 'Bộ nhớ tạm đang trống. Chép câu trả lời của Claude trước đã.'; }
    catch (x) { $('vsAiNote').textContent = 'Không đọc được bộ nhớ tạm. Dán tay vào ô bên dưới rồi bấm "Dùng bản dịch này".'; }
  };
  function applyAi() {
    const A = aiState(), got = parseReply($('vsAiIn').value);
    if (!got.size) { $('vsAiNote').textContent = 'Không thấy dòng nào dạng "số. bản dịch" trong chữ đã dán.'; return 0; }
    let used = 0;
    const miss = [];
    A.items.forEach((it, i) => {
      const t = got.get(i + 1);
      if (!t) return;
      used++;
      for (const r of it.ref) { const x = it.k === 'L' && !it.box ? V.subs[r] : V.boxes[r]; if (x) { x.vi = t; x.ed = 'ai'; } }
    });
    // only the part pasted counts as missing: the numbers between the first and the last line found
    const nos = [...got.keys()].filter(k => k >= 1 && k <= A.items.length);
    if (!nos.length) { $('vsAiNote').textContent = `Số dòng trong câu trả lời không khớp (cần từ 1 đến ${A.items.length}).`; return 0; }
    const lo = Math.min(...nos), hi = Math.max(...nos);
    for (let k = lo; k <= hi; k++) if (!got.has(k)) miss.push(k);
    keepJob('review'); drawRows(); drawLayer(true); aiHint();
    $('vsAiNote').textContent = `Đã dùng ${used} dòng Claude dịch (dòng ${lo}–${hi}).` + (miss.length ? ` Thiếu dòng ${miss.slice(0, 12).join(', ')}${miss.length > 12 ? '…' : ''}: các dòng đó giữ bản dịch máy.` : '') + (hi < A.items.length ? (A.parts.length > 1 && A.parts.some(p => p[0] === hi) ? ` Còn dòng ${hi + 1}–${A.items.length}: chép phần tiếp theo.` : ` Dòng ${hi + 1}–${A.items.length} Claude chưa trả lời: giữ bản dịch máy.`) : '');
    return used;
  }
  $('vsAiApply').onclick = applyAi;
  window.__vsApplyAi = text => { $('vsAiIn').value = text; return applyAi(); };

  /* ---------- preview: the same drawing the video gets, on a canvas over the player ---------- */
  let lastKey = '', raf = 0;
  const rr = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fill(); };
  function paintBox(c, x, CW, CH) {
    const f = boxAt(x), L = f.ls || [x._t];
    const bx = f.x * CW, by = f.y * CH, bw = f.w * CW, bh = f.h * CH, pad = f.fs * CH * 0.22;
    let fs = f.fs * CH;
    c.font = FONT(fs);
    const widest = Math.max(...L.map(l => c.measureText(l).width));
    if (widest > bw - 2 * pad && widest > 0) { fs *= (bw - 2 * pad) / widest; c.font = FONT(fs); }
    const co = colorsOf(x);
    c.fillStyle = f.cover ? co.bg : 'rgba(12,14,22,.86)';
    // a box in the label's own colour gets a soft edge, so a slightly different shade does not draw a frame
    if (f.cover && !x.sub) { const e = Math.max(0.5, fs * 0.06); c.save(); c.globalAlpha = 90 / 255; rr(c, bx - 2 * e, by - 1.2 * e, bw + 4 * e, bh + 2.4 * e, fs * 0.2); c.globalAlpha = 160 / 255; rr(c, bx - e, by - 0.6 * e, bw + 2 * e, bh + 1.2 * e, fs * 0.17); c.restore(); rr(c, bx, by, bw, bh, fs * 0.14); }
    else rr(c, bx, by, bw, bh, fs * 0.14);
    c.fillStyle = f.cover ? co.fg : '#ffffff';
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const m = c.measureText('Hg'), asc = m.fontBoundingBoxAscent || fs * 0.93, desc = m.fontBoundingBoxDescent || fs * 0.24;
    const lh = fs * 1.15, top = by + (bh - lh * L.length) / 2;
    L.forEach((l, i) => c.fillText(l, bx + bw / 2, top + i * lh + lh / 2 + (asc - desc) / 2));
  }
  function paintSub(c, t, CW, CH) {
    if (!t) return;
    const ts = Math.min(CW, CH) * 0.046 * V.size, width = CW * 0.88;
    c.font = FONT(ts);
    const ws = t.split(/\s+/), L = []; let cur = '';
    for (const w of ws) { const n = cur ? cur + ' ' + w : w; if (!cur || c.measureText(n).width <= width) cur = n; else { L.push(cur); cur = w; } }
    if (cur) L.push(cur);
    const lh = ts * 1.23, bh = lh * L.length;
    let y = CH * V.pos - bh / 2; y = Math.max(CH * 0.04, Math.min(CH * 0.96 - bh, y));
    const m = c.measureText('Hg'), asc = m.fontBoundingBoxAscent || ts * 0.93, desc = m.fontBoundingBoxDescent || ts * 0.24;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    if (V.look !== 'white') {
      const wd = Math.max(...L.map(l => c.measureText(l).width)), px = ts * 0.45, py = ts * 0.2;
      c.fillStyle = 'rgba(24,15,18,.9)';
      rr(c, CW / 2 - wd / 2 - px, y - py, wd + 2 * px, bh + 2 * py, ts * 0.16);
    }
    L.forEach((l, i) => {
      const yy = y + i * lh + lh / 2 + (asc - desc) / 2;
      if (V.look === 'white') { c.lineWidth = ts * 0.17; c.lineJoin = 'round'; c.strokeStyle = '#000'; c.strokeText(l, CW / 2, yy); }
      c.fillStyle = V.look === 'yellow' ? '#ffd638' : '#ffffff';
      c.fillText(l, CW / 2, yy);
    });
  }
  function drawLayer(force) {
    const v = $('vsVideo'), L = $('vsLayer'), box = $('vsPlay');
    if (!v || !L || $('vsReview').hidden || !V.info) return;
    const ms = v.currentTime * 1000, R = rules();
    const subs = V.subs.filter(x => ms >= x.s && ms < x.e), bx = V.boxes.filter(x => ms >= x.s && ms < x.e && (x.vi || '').trim());
    const CW0 = box.clientWidth, CH0 = box.clientHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
    const key = subs.map(x => x.s).join(',') + '|' + bx.map(x => x.s + ':' + x.x).join(',') + '|' + CW0 + 'x' + CH0;
    if (!force && key === lastKey) return;
    lastKey = key;
    const CW = Math.round(CW0 * dpr), CH = Math.round(CH0 * dpr);
    if (L.width !== CW || L.height !== CH) { L.width = CW; L.height = CH; }
    const c = L.getContext('2d');
    c.clearRect(0, 0, CW, CH);
    for (const x of bx) paintBox(c, x, CW, CH);
    for (const x of subs) paintSub(c, safeText(x.vi, R), CW, CH);
  }
  const tick = () => { drawLayer(); raf = $('vsVideo').paused ? 0 : requestAnimationFrame(tick); };
  $('vsVideo').addEventListener('play', () => { if (!raf) raf = requestAnimationFrame(tick); });
  for (const ev of ['seeked', 'timeupdate', 'loadedmetadata']) $('vsVideo').addEventListener(ev, () => drawLayer(ev !== 'timeupdate'));
  window.addEventListener('resize', () => drawLayer(true));

  async function make() {
    if (!V.info || V.busy) return;
    await fontReady;
    const R = rules(), rgb = h => parseInt(String(h || '#000000').slice(1), 16) || 0;
    const subs = V.subs.filter(x => (x.vi || '').trim()).map(x => ({s: x.s, e: x.e, text: safeText(x.vi, R)}));
    const boxes = V.boxes.filter(x => (x.vi || '').trim()).map(x => { const f = boxAt(x), co = colorsOf(x); return {s: x.s, e: x.e, x: f.x, y: f.y, w: f.w, h: f.h, fs: f.fs, text: x._t, lines: f.ls, cover: f.cover, sub: !!x.sub, bg: rgb(co.bg), fg: rgb(co.fg)}; });
    if (!subs.length && !boxes.length) { say('Chưa có chữ Việt nào để gắn vào video.', true); return; }
    V.busy = true; show('vsBusy', true); show('vsDone', false); stage('Đang làm video…', 0);
    try { $('vsVideo').pause(); } catch (e) { }
    try {
      V.out = await VS.render({path: V.info.path, subs, boxes, style: {size: V.size, pos: V.pos, alpha: 0.86, quality: $('vsQuality').value, look: V.look, font: V.font}});
      $('vsDoneTx').textContent = `Đã lưu video mới vào thư viện của máy (${V.out.where}), tên ${V.out.name}. Mở TikTok rồi chọn video này để đăng.`;
      show('vsDone', true);
      $('vsDone').scrollIntoView({block: 'nearest'});
    } catch (e) { say(/huỷ/.test(String(e && e.message)) ? 'Đã huỷ xuất video.' : String(e && e.message || e), true); }
    finally { V.busy = false; show('vsBusy', false); }
  }
  $('vsMake').onclick = make;
  $('vsSeePrev').onclick = () => $('vsPlay').scrollIntoView({block: 'start', behavior: 'smooth'});
  window.__vsMake = make;
  $('vsShare').onclick = () => { if (V.out) VS.share({uri: V.out.uri}).catch(e => say(String(e && e.message || e), true)); };
  $('vsView').onclick = () => { if (V.out) VS.view({uri: V.out.uri}).catch(e => say(String(e && e.message || e), true)); };
})();
