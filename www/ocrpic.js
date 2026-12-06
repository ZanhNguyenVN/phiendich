// Translated photo: each piece of text in the photo is covered with the colour around it and the translation is
// written in the same place, at the same size, angle and ink colour. Works on the lines the phone's text reader found
// (ML Kit: text, corner points, block number) and the size of the photo it read.
(function (root) {
  const CJK = /[぀-ヿ㐀-鿿가-힯豈-﫿]/;
  const NOSPACE = ['zh', 'ja', 'th', 'lo', 'km'];   // written without spaces between words: wrap anywhere
  const RTL = ['ar'];
  const med = a => { if (!a.length) return null; const m = a.length >> 1; return [0, 1, 2].map(i => a.map(p => p[i]).sort((x, y) => x - y)[m]); };
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  // the most common colour among samples: a line touching the edge of a banner still gets the banner's colour
  const mode = a => {
    if (!a.length) return null;
    const step = Math.max(1, Math.floor(a.length / 120)), pts = a.filter((_, i) => i % step === 0);
    let best = null, bn = -1;
    for (const p of pts) { const n = pts.reduce((t, q) => t + (dist(p, q) < 36 ? 1 : 0), 0); if (n > bn) { bn = n; best = p; } }
    const near = pts.filter(q => dist(best, q) < 36);
    return [0, 1, 2].map(i => near.reduce((t, q) => t + q[i], 0) / near.length);
  };
  const lum = p => (0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]) / 255;
  const rgb = p => `rgb(${p.map(v => Math.round(v)).join(',')})`;
  const mix = (p, q) => [0, 1, 2].map(i => (p[i] + q[i]) / 2);

  function corners(l) {
    if (l.pts && l.pts.length === 8) return [0, 2, 4, 6].map(i => [l.pts[i], l.pts[i + 1]]);
    const x = l.left || 0, y = l.top || 0, w = l.w || 0, h = l.h || 0;
    return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  }
  // lines grouped by the reader's blocks; each block measured in its own tilted frame
  function blocks(scan) {
    const by = new Map();
    (scan.lines || []).forEach((l, i) => { const k = l.b == null ? 'l' + i : l.b; if (!by.has(k)) by.set(k, []); by.get(k).push(l); });
    const out = [];
    for (const ls of by.values()) {
      let sx = 0, sy = 0;
      const L = ls.map(l => { const c = corners(l); sx += c[1][0] - c[0][0]; sy += c[1][1] - c[0][1]; return {l, c}; });
      const a = sx || sy ? Math.atan2(sy, sx) : 0, cos = Math.cos(a), sin = Math.sin(a);
      const rot = ([x, y]) => [x * cos + y * sin, -x * sin + y * cos];
      const slots = L.map(({l, c}) => {
        const r = c.map(rot), xs = r.map(p => p[0]), ys = r.map(p => p[1]);
        return {x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), c, text: l.text};
      }).sort((p, q) => p.y - q.y);
      const cjk = slots.some(s => CJK.test(s.text));
      let text = '';
      for (const s of slots) {
        if (!text) text = s.text;
        else if (cjk) text += s.text;
        else if (/[-‐]$/.test(text) && /^\p{Ll}/u.test(s.text)) text = text.slice(0, -1) + s.text;   // word split by a hyphen
        else text += ' ' + s.text;
      }
      out.push({a, slots, text, letters: /\p{L}/u.test(text)});
    }
    return out;
  }
  // all pieces in one or two requests: one piece per line; if the line count comes back wrong, piece by piece
  async function translateAll(texts, tr, each) {
    const out = new Array(texts.length).fill(null), groups = [];
    let g = [], len = 0;
    texts.forEach((t, i) => { if (g.length && len + t.length > 1400) { groups.push(g); g = []; len = 0; } g.push(i); len += t.length + 1; });
    if (g.length) groups.push(g);
    for (const grp of groups) {
      let parts = null;
      try { parts = (await tr(grp.map(i => texts[i].replace(/\n/g, ' ')).join('\n'))).split('\n').map(x => x.trim()); } catch (e) {}
      if (parts) parts = parts.filter((x, k) => x || k < parts.length - 1);
      if (parts && parts.length === grp.length) grp.forEach((i, k) => { out[i] = parts[k]; });
      else await each(grp, async i => { try { out[i] = (await tr(texts[i])).trim(); } catch (e) {} });
    }
    return out;
  }
  function wrap(ctx, text, maxW, nospace) {
    const out = [], fits = t => ctx.measureText(t).width <= maxW;
    for (const para of text.split('\n')) {
      const toks = nospace ? Array.from(para) : para.split(/(\s+)/).filter(Boolean);
      let line = '';
      for (const t of toks) {
        if (!line.trim() || fits((line + t).trim())) { line += t; continue; }
        if (/^\s+$/.test(t)) { out.push(line.trim()); line = ''; continue; }
        out.push(line.trim()); line = t;
        while (!fits(line) && line.length > 1) {   // one word longer than the line: break it
          let i = line.length - 1;
          while (i > 1 && !fits(line.slice(0, i))) i--;
          out.push(line.slice(0, i)); line = line.slice(i);
        }
      }
      if (line.trim()) out.push(line.trim());
    }
    return out;
  }
  // colours around and inside one line of the untouched photo
  function colours(at, c) {
    const [p0, p1, , p3] = c;
    const w = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, h = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) || 1;
    const u = [(p1[0] - p0[0]) / w, (p1[1] - p0[1]) / w], v = [(p3[0] - p0[0]) / h, (p3[1] - p0[1]) / h];
    const pt = (t, o) => at(p0[0] + u[0] * t + v[0] * o, p0[1] + u[1] * t + v[1] * o);
    const pad = Math.max(2, h * 0.12), L = [], R = [], inside = [];
    const dt = Math.max(1, w / 48);
    for (let t = -pad; t <= w + pad; t += dt) for (const o of [-pad, h + pad]) { const p = pt(t, o); if (p) (t < w / 2 ? L : R).push(p); }
    for (let o = 0; o <= h; o += Math.max(1, h / 6)) { const a = pt(-pad, o), b = pt(w + pad, o); if (a) L.push(a); if (b) R.push(b); }
    const all = mode(L.concat(R)) || [255, 255, 255];
    let bgL = mode(L) || all, bgR = mode(R) || all;
    if (dist(bgL, all) > 60) bgL = all; if (dist(bgR, all) > 60) bgR = all;   // one side on another colour: use the main one
    const bg = mix(bgL, bgR);
    // the background just above and just below the line, along its length (3 pixels averaged), for gradients
    const K = 24, rowAt = o => Array.from({length: K + 1}, (_, k) => {
      const t = -pad + (w + 2 * pad) * k / K, ps = [pt(t, o), pt(t - 1, o), pt(t + 1, o)].filter(Boolean);
      const c = ps.length ? [0, 1, 2].map(i => ps.reduce((x, p) => x + p[i], 0) / ps.length) : null;
      return c && dist(c, all) < 60 ? c : (t < w / 2 ? bgL : bgR);
    });
    const top = rowAt(-pad), bot = rowAt(h + pad);
    for (let t = w * 0.01; t < w; t += Math.max(1, w / 70)) for (let o = h * 0.12; o < h * 0.9; o += Math.max(1, h / 12)) { const p = pt(t, o); if (p) inside.push(p); }
    const d = inside.map(p => dist(p, bg)), far = d.slice().sort((x, y) => y - x), cut = far[Math.floor(far.length * 0.15)] || 0;
    const ink0 = inside.filter((p, i) => d[i] >= cut && d[i] > 0);
    let ink = ink0.length ? [0, 1, 2].map(i => ink0.reduce((s, p) => s + p[i], 0) / ink0.length) : null;
    const strong = far[0] || 0, cov = inside.length ? d.filter(x => x > strong * 0.5).length / inside.length : 0;
    if (!ink || dist(ink, bg) < 70) ink = lum(bg) > 0.55 ? [20, 20, 24] : [255, 255, 255];
    // stroke thickness: short runs of ink across a few rows; thick strokes mean bold type
    const runs = [];
    for (const o of [0.3, 0.45, 0.6, 0.75]) {
      let run = 0;
      for (let t = 0; t <= w; t++) {
        const p = pt(t, h * o), on = p && dist(p, ink) < dist(p, bg);
        if (on) run++; else { if (run) runs.push(run); run = 0; }
      }
      if (run) runs.push(run);
    }
    runs.sort((x, y) => x - y);
    const stroke = runs.length ? runs[Math.floor(runs.length * 0.4)] / h : 0;
    return {bgL, bgR, ink, cov, stroke, pad, u, v, w, h, top, bot, K};
  }
  // paints the photo with every translated piece written over its original; returns how many pieces it wrote
  // opts.font: the typeface for the translations (default the app's); opts.weight(stroke): its weight from the original's stroke
  function paint(canvas, img, scan, bl, tl, opts) {
    opts = opts || {};
    const W0 = img.naturalWidth, H0 = img.naturalHeight, k = Math.min(1, 2400 / Math.max(W0, H0));
    const cw = Math.round(W0 * k), ch = Math.round(H0 * k);
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    ctx.drawImage(img, 0, 0, cw, ch);
    const s = cw / (scan.width || W0);   // the reader's pixels to this canvas
    const px = ctx.getImageData(0, 0, cw, ch).data;
    const at = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= cw || y >= ch) return null; const i = (y * cw + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    const todo = bl.filter(b => b.out && !b.same);
    for (const b of todo) for (const sl of b.slots) sl.col = colours(at, sl.c.map(([x, y]) => [x * s, y * s]));
    // take out the original letters: only pixels that are the ink colour, or between ink and background (soft edges),
    // get the background as it is just above and below at that spot; the rest of the photo stays as it was
    const segD = (p, a, b) => {
      const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
      const k = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2));
      return Math.hypot(ap[0] - ab[0] * k, ap[1] - ab[1] * k, ap[2] - ab[2] * k);
    };
    const outImg = ctx.getImageData(0, 0, cw, ch), o = outImg.data;
    for (const b of todo) for (const sl of b.slots) {
      const {ink, pad, u, v, w, h, top, bot, K} = sl.col, p0 = [sl.c[0][0] * s, sl.c[0][1] * s];
      const P = (t, q) => [p0[0] + u[0] * t + v[0] * q, p0[1] + u[1] * t + v[1] * q];
      const cs = [P(-pad, -pad), P(w + pad, -pad), P(w + pad, h + pad), P(-pad, h + pad)];
      const x0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[0])))), x1 = Math.min(cw - 1, Math.ceil(Math.max(...cs.map(c => c[0]))));
      const y0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[1])))), y1 = Math.min(ch - 1, Math.ceil(Math.max(...cs.map(c => c[1]))));
      // first mark the letter pixels, then also take their direct neighbours (the faint fringe around each stroke)
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, mark = new Uint8Array(bw * bh), bgs = new Float32Array(bw * bh * 3);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x - p0[0], dy = y - p0[1], t = dx * u[0] + dy * u[1], q = dx * v[0] + dy * v[1];
        if (t < -pad * 0.5 || t > w + pad * 0.5 || q < -pad * 0.35 || q > h + pad * 0.35) continue;   // the reader's box is tight around the letters
        const kf = Math.max(0, Math.min(K, (t + pad) / (w + 2 * pad) * K)), k0 = Math.floor(kf), k1 = Math.min(K, k0 + 1), fk = kf - k0;
        const fq = Math.max(0, Math.min(1, (q + pad) / (h + 2 * pad)));
        const j = (y - y0) * bw + (x - x0);
        for (let c = 0; c < 3; c++) bgs[j * 3 + c] = (top[k0][c] * (1 - fk) + top[k1][c] * fk) * (1 - fq) + (bot[k0][c] * (1 - fk) + bot[k1][c] * fk) * fq;
        const i = (y * cw + x) * 4, p = [px[i], px[i + 1], px[i + 2]], bgc = [bgs[j * 3], bgs[j * 3 + 1], bgs[j * 3 + 2]];
        mark[j] = dist(p, bgc) < 12 ? 1 : segD(p, ink, bgc) > 64 ? 1 : 2;   // 1 inside the box, 2 a letter pixel
      }
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const j = (y - y0) * bw + (x - x0);
        if (!mark[j]) continue;
        const near = mark[j] === 2 || (x > x0 && mark[j - 1] === 2) || (x < x1 && mark[j + 1] === 2) || (y > y0 && mark[j - bw] === 2) || (y < y1 && mark[j + bw] === 2);
        if (!near) continue;
        const i = (y * cw + x) * 4;
        if (mark[j] !== 2 && dist([px[i], px[i + 1], px[i + 2]], [bgs[j * 3], bgs[j * 3 + 1], bgs[j * 3 + 2]]) > 70) continue;   // a neighbour of another colour stays
        o[i] = bgs[j * 3]; o[i + 1] = bgs[j * 3 + 1]; o[i + 2] = bgs[j * 3 + 2];
      }
    }
    ctx.putImageData(outImg, 0, 0);
    // write each translation in the space its original took; a longer translation keeps the original size by
    // running into empty space beside or below it, and only shrinks when there is none
    const nospace = NOSPACE.includes(tl), rtl = RTL.includes(tl), tCJK = ['zh', 'ja', 'ko'].includes(tl);
    const fam = opts.font || "'Be Vietnam Pro','Noto Sans','Noto Sans CJK SC',sans-serif";
    const allLines = bl.flatMap(b => b.slots.map(q => q.c.map(([x, y]) => [x * s, y * s])));
    for (const b of todo) {
      const cos = Math.cos(b.a), sin = Math.sin(b.a), rot = ([x, y]) => [x * cos + y * sin, -x * sin + y * cos];
      const sl = b.slots.map(q => ({x: q.x * s, y: q.y * s, w: q.w * s, h: q.h * s}));
      const hs = sl.map(q => q.h).sort((x, y) => x - y), hMed = hs[hs.length >> 1];
      let pitch = hMed * 1.25;
      if (sl.length > 1) { const d = sl.slice(1).map((q, i) => q.y - sl[i].y).sort((x, y) => x - y); pitch = Math.max(hMed * 1.05, d[d.length >> 1]); }
      const X = Math.min(...sl.map(q => q.x)), Y = Math.min(...sl.map(q => q.y));
      const Wd = Math.max(...sl.map(q => q.x + q.w)) - X, Hd = Math.max(...sl.map(q => q.y + q.h)) - Y;
      // free space: other text and the photo's edges, seen in this block's tilted frame
      const mine = new Set(b.slots.map(q => q.c));
      const others = bl.flatMap(o => o.slots.filter(q => !mine.has(q.c)).map(q => {
        const r = q.c.map(([x, y]) => rot([x * s, y * s])), xs = r.map(p => p[0]), ys = r.map(p => p[1]);
        return {x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys)};
      }));
      // loose bounds of the tilted photo; the colour check below stops at its real edges
      const edge = [[0, 0], [cw, 0], [cw, ch], [0, ch]].map(rot), ex1 = Math.max(...edge.map(p => p[0])), ey1 = Math.max(...edge.map(p => p[1]));
      const gap = hMed * 0.45, bgB = mix(b.slots[0].col.bgL, b.slots[0].col.bgR);
      const back = (fx, fy) => at(fx * cos - fy * sin, fx * sin + fy * cos);   // tilted frame -> photo
      const plain = pts => { const d = pts.map(([fx, fy]) => back(fx, fy)).filter(Boolean).map(p => dist(p, bgB)).sort((x, y) => x - y); return d.length * 2 >= pts.length && d[d.length >> 1] < 48; };   // mostly inside the photo and the same colour
      const right = (y0, y1) => {
        let lim = Math.min(ex1 - gap, ...others.filter(o => o.y1 > y0 && o.y0 < y1 && o.x0 >= X + Wd - hMed * 0.3).map(o => o.x0 - gap));
        for (let x = X + Wd + 2; x <= lim + gap * 0.5; x += Math.max(2, hMed * 0.12)) if (!plain([0.1, 0.35, 0.65, 0.9].map(k => [x, y0 + (y1 - y0) * k]))) { lim = Math.min(lim, x - gap * 0.6); break; }
        return lim;
      };
      const down = (x0, x1) => {
        let lim = Math.min(ey1 - gap, ...others.filter(o => o.x1 > x0 && o.x0 < x1 && o.y0 >= Y + Hd - hMed * 0.3).map(o => o.y0 - gap));
        for (let y = Y + Hd + 2; y <= lim + gap * 0.5; y += Math.max(2, hMed * 0.12)) if (!plain([0.05, 0.3, 0.55, 0.8, 0.98].map(k => [x0 + (x1 - x0) * k, y]))) { lim = Math.min(lim, y - gap * 0.6); break; }
        return lim;
      };
      const ey0 = Math.min(...edge.map(p => p[1]));
      const up = (x0, x1) => {
        let lim = Math.max(ey0 + gap, ...others.filter(o => o.x1 > x0 && o.x0 < x1 && o.y1 <= Y + hMed * 0.3).map(o => o.y1 + gap));
        for (let y = Y - 2; y >= lim - gap * 0.5; y -= Math.max(2, hMed * 0.12)) if (!plain([0.05, 0.3, 0.55, 0.8, 0.98].map(k => [x0 + (x1 - x0) * k, y]))) { lim = Math.max(lim, y + gap * 0.6); break; }
        return lim;
      };
      const Wmax = Math.max(Wd, Math.min(right(Y, Y + Hd) - X, Wd + Math.max(Wd * 2, hMed * 12)));
      const cols = b.slots.map(q => q.col), ink = cols[0].ink, stroke = cols.reduce((t, c) => t + c.stroke, 0) / cols.length;
      const weight = opts.weight ? opts.weight(stroke) : stroke > 0.11 ? 700 : stroke > 0.1 ? 600 : 500;
      b.stroke = +stroke.toFixed(3);
      // centred original lines stay centred
      const sd = a => { const m = a.reduce((t, x) => t + x, 0) / a.length; return Math.sqrt(a.reduce((t, x) => t + (x - m) ** 2, 0) / a.length); };
      const centred = sl.length > 1 && sd(sl.map(q => q.x + q.w / 2)) < sd(sl.map(q => q.x)) * 0.6;
      // the box of a Chinese, Japanese or Korean line is about one character tall; a Latin line also holds ascenders and descenders
      const sCJK = CJK.test(b.text), f0 = hMed * (sCJK ? (tCJK ? 0.95 : 1.0) : (tCJK ? 0.78 : 0.86));
      let lay = null;
      search: for (const sc of [1, 0.93, 0.86, 0.79, 0.72, 0.65, 0.58, 0.51, 0.45, 0.4]) {
        const f = f0 * sc;
        ctx.font = `${weight} ${f.toFixed(1)}px ${fam}`;
        const lh = Math.max(f * 1.18, pitch * sc);
        // a paragraph keeps its width and grows down; a single line grows sideways first
        for (const [w, grow] of sl.length > 1 ? [[Wd, 0], [Wd, 1], [Wmax, 0], [Wmax, 1]] : [[Wd, 0], [Wmax, 0], [Wd, 1], [Wmax, 1]]) {
          if (grow === 0 && w === Wmax && Wmax <= Wd * 1.04) continue;
          // a single line may also grow upward, staying centred on where it was
          const dn = grow ? Math.max(0, down(X, X + w) - Y - Hd) : 0, upr = grow && sl.length === 1 ? Math.max(0, Y - up(X, X + w)) : 0;
          const ext = sl.length === 1 ? Math.min(dn, upr) : 0, H = grow ? Hd + (sl.length === 1 ? ext * 2 : dn) : Hd;
          const room = Math.max(1, Math.floor((H - f * 1.05) / lh + 1.0001 + 0.2));
          const lines = wrap(ctx, b.out, w / 0.88, nospace);
          lay = {f, lh, lines, w, H, grow, ext};
          if (lines.length <= room) break search;
        }
      }
      const {f, lh, lines, w: Wt, grow} = lay;
      b.dbg = {Wd: Math.round(Wd), Wmax: Math.round(Wmax), Hd: Math.round(Hd), f: Math.round(f), Wt: Math.round(Wt), grow, n: lines.length, f0: Math.round(f0)};
      ctx.save();
      ctx.rotate(b.a);
      ctx.font = `${weight} ${f.toFixed(1)}px ${fam}`;
      ctx.textBaseline = 'middle';
      const T = (lines.length - 1) * lh;
      // stays centred on the original lines when it fits there; otherwise starts at the original top and runs down
      const y0 = grow && !lay.ext && T + f > Hd ? Y + f * 0.55 : Y + Hd / 2 - T / 2;
      const placed = lines.map((t, i) => {
        const m = ctx.measureText(t).width, sq = m > Wt ? Wt / m : 1, mw = m * sq;
        const x = rtl ? X + Wd - mw : centred ? X + (Wd - mw) / 2 : X;
        return {t, x, y: y0 + i * lh, sq, mw};
      });
      ctx.fillStyle = rgb(ink);
      for (const q of placed) { ctx.save(); ctx.translate(q.x, q.y); ctx.scale(q.sq, 1); ctx.fillText(q.t, 0, 0); ctx.restore(); }
      ctx.restore();
      // where this piece is on the canvas (original lines and the new text), for tapping: corners of each box
      const fwd = ([fx, fy]) => [fx * cos - fy * sin, fx * sin + fy * cos], m = hMed * 0.35;
      b.hit = sl.map(q => [[q.x - m, q.y - m], [q.x + q.w + m, q.y - m], [q.x + q.w + m, q.y + q.h + m], [q.x - m, q.y + q.h + m]].map(fwd))
        .concat(placed.map(q => [[q.x - m, q.y - lh / 2], [q.x + q.mw + m, q.y - lh / 2], [q.x + q.mw + m, q.y + lh / 2], [q.x - m, q.y + lh / 2]].map(fwd)));
    }
    return todo.length;
  }
  function inBox(q, x, y) {
    let inside = false;
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) inside = !inside;
    }
    return inside;
  }
  // is the canvas point (x, y) on a translated piece of text?
  const onText = (bl, x, y) => bl.some(b => b.hit && b.hit.some(q => inBox(q, x, y)));
  const api = {blocks, translateAll, wrap, paint, onText};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PDPic = api;
})(typeof window !== 'undefined' ? window : this);
