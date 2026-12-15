/* Dịch video (Công việc → Dịch video): pick a video, listen to its speech and read the text on screen (both on the
   phone), translate to Vietnamese, let the user fix each line, then make a new video with the Vietnamese drawn in.
   The heavy work is in the Android plugin VideoSub (native/VideoSubPlugin.java); this file holds the screen and the
   pure helpers (window.VSUB, covered by scripts/unit-test.js). */
(function () {
  'use strict';

  /* ---------- pure helpers ---------- */
  const CJK = /[㐀-鿿豈-﫿]/;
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
  /* is this line worth translating: big enough, and real words (not a score or a timer) */
  function keepLine(h, text, lang, minH) {
    if (h < minH) return false;
    const n = normTxt(text);
    if (lang === 'zh') return (n.match(/[㐀-鿿]/g) || []).length >= 2;
    return /[a-z]{3,}/i.test(n);
  }
  /* lines seen in frame after frame become one item with a start and an end time */
  function tracks(frames, every, opt = {}) {
    const lang = opt.lang || 'zh', minH = opt.minH == null ? 0.03 : opt.minH, open = [], done = [];
    for (const f of frames || []) {
      const t = f.t;
      for (const tr of open.splice(0)) (tr.last >= t - 2.5 * every ? open : done).push(tr);
      for (const l of f.l || []) {
        const [x, y, w, h, text] = l;
        if (!keepLine(h, text, lang, minH)) continue;
        const n = normTxt(text), box = {x, y, w, h};
        let best = null, bs = 0;
        for (const tr of open) {
          if (tr.last === t) continue;
          const s = sim(n, tr.n), o = iou(box, tr.box);
          // the same words, or nearly the same words in the same place (the reader misread a letter or two)
          if (((s >= 0.8 && o > 0.15) || (s >= 0.5 && o > 0.6)) && s + o > bs) { best = tr; bs = s + o; }
        }
        if (best) {
          best.last = t; best.count++;
          const b = best.box, nx = Math.min(b.x, x), ny = Math.min(b.y, y);
          best.box = {x: nx, y: ny, w: Math.max(b.x + b.w, x + w) - nx, h: Math.max(b.y + b.h, y + h) - ny};
          best.v[text] = (best.v[text] || 0) + 1;
        } else open.push({first: t, last: t, count: 1, box, text, n, v: {[text]: 1}});
      }
    }
    done.push(...open);
    const out = done.filter(tr => tr.count >= 2 || tr.box.h >= 0.05)
      .map(tr => ({s: Math.max(0, tr.first - every / 2), e: tr.last + every / 2, x: tr.box.x, y: tr.box.y, w: tr.box.w, h: tr.box.h,
        src: Object.entries(tr.v).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0]}))   // the reading seen most often
      .sort((a, b) => a.s - b.s || a.y - b.y);
    return out.slice(0, 300);
  }
  /* a long spoken part split at its punctuation into lines short enough to read, time shared by length */
  function splitSegs(segs, lang) {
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
        // still too long with no punctuation: cut into even pieces
        parts = parts.flatMap(p => {
          if (p.length <= lim * 1.4) return [p];
          const k = Math.ceil(p.length / lim), r = [];
          if (zh) for (let i = 0; i < k; i++) r.push(p.slice(Math.round(i * p.length / k), Math.round((i + 1) * p.length / k)));
          else { const w = p.split(/\s+/); for (let i = 0; i < k; i++) r.push(w.slice(Math.round(i * w.length / k), Math.round((i + 1) * w.length / k)).join(' ')); }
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
    return String(str || '').split('\n').map(l => l.split(/\s*(?:=|->|→)\s*/)).filter(p => p.length >= 2 && p[0].trim())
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
  /* how long each step takes, roughly, and the room it needs: listening runs a little faster than the video plays,
     a frame is read every 1-3 s, the export writes a file about as big as the original */
  const everyFor = ms => ms > 1800000 ? 3000 : ms > 600000 ? 2000 : ms > 180000 ? 1500 : 1000;
  function estimate(info, doS, doT) {
    const sec = info.duration / 1000, listen = doS && info.audio ? sec / 2.5 : 0, read = doT ? sec * 1000 / everyFor(info.duration) * 0.6 : 0, make = sec * 0.5;
    const need = (info.bytes || sec * 1.2e6) * 1.05 + (doS ? sec * 32000 : 0);
    return {listen, read, make, need};
  }
  const fmtT = ms => { const s = Math.max(0, Math.round(ms / 100) / 10), m = Math.floor(s / 60), r = (s - m * 60).toFixed(1).padStart(4, '0'); return m + ':' + r; };
  /* many short lines translated in a few requests: joined by new lines, split back; a batch that comes back
     with another number of lines is translated line by line */
  async function trAll(lines, tr, onStep) {
    const out = new Array(lines.length).fill(''), batches = [];
    let cur = [], len = 0;
    lines.forEach((l, i) => {
      const t = String(l || '').replace(/\n/g, ' ').trim();
      if (!t) return;
      if (cur.length && (len + t.length > 1200 || cur.length >= 25)) { batches.push(cur); cur = []; len = 0; }
      cur.push([i, t]); len += t.length + 1;
    });
    if (cur.length) batches.push(cur);
    let done = 0;
    for (const b of batches) {
      let got = null;
      try { const r = await tr(b.map(x => x[1]).join('\n')); const ls = String(r || '').split('\n').map(x => x.trim()); if (ls.length === b.length) got = ls; } catch (e) { }
      if (!got) { got = []; for (const [, t] of b) { try { got.push(String(await tr(t)).trim()); } catch (e) { got.push(''); } } }
      b.forEach(([i], k) => { out[i] = got[k] || ''; });
      done += b.length; if (onStep) onStep(done, lines.length);
    }
    return out;
  }
  /* names from the game (heroes, lords, items) put in as the app writes them in Vietnamese before translating, so
     the translator does not turn them into ordinary words */
  const FIXED = [['王者万象棋', 'Vương Giả Vạn Tượng Kỳ'], ['万象棋', 'Vạn Tượng Kỳ']];
  function glossary(names) {
    const g = FIXED.slice();
    for (const [zh, vi] of Object.entries(names || {})) if (zh.length >= 2 && vi && /[\u3400-\u9fff]/.test(zh) && !/[\u3400-\u9fff]/.test(vi) && !/[0-9]/.test(zh)) g.push([zh, vi]);
    return g.sort((a, b) => b[0].length - a[0].length);
  }
  function withNames(text, g) {
    let t = String(text || '');
    for (const [zh, vi] of g || []) if (t.includes(zh)) t = t.split(zh).join(' ' + vi + ' ');
    return t.replace(/\s{2,}/g, ' ').trim();
  }
  /* where the translated text goes on screen: the original box, widened (up to 92 % of the width, same centre) and
     then wrapped on 2 lines so the Vietnamese, usually longer, stays readable; sizes are fractions of the frame */
  function fitBox(b, text, W, H, measure) {
    const minFs = 0.018 * H, pad = f => f * 0.3, maxW = 0.92 * W, cx = (b.x + b.w / 2) * W, cy = (b.y + b.h / 2) * H;
    const wrap = (t, fs, mw) => { const ws = String(t).split(/\s+/).filter(Boolean), ls = []; let cur = ''; for (const w of ws) { const n = cur ? cur + ' ' + w : w; if (!cur || measure(n, fs) <= mw) cur = n; else { ls.push(cur); cur = w; } } if (cur) ls.push(cur); return ls.length ? ls : ['']; };
    let fs = Math.max(minFs, b.h * H * 0.68), w, lines;
    const at = f => { w = Math.max(b.w * W, Math.min(maxW, measure(text, f) + 2 * pad(f))); lines = wrap(text, f, w - 2 * pad(f)); };
    at(fs);
    while (lines.length > 2 && fs > minFs) { fs = Math.max(minFs, fs * 0.9); at(fs); }
    const h = Math.max(b.h * H, lines.length * fs * 1.12 + pad(fs) * 1.2);
    const x = Math.min(Math.max(cx - w / 2, 0.02 * W), 0.98 * W - w), y = Math.min(Math.max(cy - h / 2, 0.01 * H), 0.99 * H - h);
    return {x: x / W, y: y / H, w: w / W, h: h / H, fs: fs / H, lines: lines.length};
  }
  window.VSUB = {tracks, splitSegs, parseRules, safeText, DEFAULT_RULES, fmtT, trAll, normTxt, keepLine, glossary, withNames, fitBox, estimate, everyFor, fmtB, fmtMin};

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
  const V = {info: null, subs: [], boxes: [], out: null, busy: false, size: +(LSG('size') || 1), pos: +(LSG('pos') || 0.72), more: {s: 60, b: 60}, q: ''};
  /* the job in hand is kept on the phone: closing the app does not lose the listening, the translation or the edits */
  const keepJob = stage => { try { localStorage.setItem('pd_vs_job', JSON.stringify({stage, info: V.info, lang: $('vsLang').value, subs: V.subs.map(({s, e, src, vi}) => ({s, e, src, vi})), boxes: V.boxes.map(({s, e, x, y, w, h, src, vi}) => ({s, e, x, y, w, h, src, vi})), at: Date.now()})); } catch (e) { } };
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
  const rules = () => $('vsSafe').checked ? parseRules($('vsRules').value) : [];
  const show = (id, on) => { $(id).hidden = !on; };
  const say = (t, err) => { $('vsInfo').textContent = t; $('vsInfo').className = 'note' + (err ? ' err' : ''); };
  const stage = (t, p) => { $('vsStage').textContent = t; $('vsBar').style.width = Math.round(Math.max(0, Math.min(1, p || 0)) * 100) + '%'; };

  if (!VS) say('Dịch video chỉ dùng được trong app Android (Android 13 trở lên).', true);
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
  if (VS) VS.addListener('progress', e => {
    if (!V.busy) return;
    if (e.stage === 'listen') stage(`Đang nghe lời nói: ${e.i || 0}/${e.n || '?'} đoạn${e.engine ? ' (' + e.engine + ')' : ''}${e.text ? ' · ' + e.text.slice(0, 40) : ''}`, e.n ? e.i / e.n : 0);
    if (e.stage === 'frames') stage(`Đang đọc chữ trên màn hình: khung ${e.i}/${e.n}`, e.n ? e.i / e.n : 0);
    if (e.stage === 'render') stage(`Đang làm video: ${e.p}%`, (e.p || 0) / 100);
  });

  function setInfo(info) {
    V.info = info; V.subs = []; V.boxes = []; V.out = null; V.more = {s: 60, b: 60}; V.q = '';
    const sec = Math.round(info.duration / 1000);
    const len = sec >= 3600 ? `${Math.floor(sec / 3600)}:${String(Math.floor(sec % 3600 / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    say(`Video ${len} · ${info.width}×${info.height} · ${fmtB(info.bytes || 0)}${info.audio ? '' : ' · không có tiếng'}`);
    if (info.sdk && info.sdk < 33) say('Máy này chạy Android cũ hơn 13 nên chưa nghe được tiếng trong video; vẫn đọc được chữ trên màn hình.', true);
    show('vsOpts', true); show('vsReview', false); show('vsDone', false); show('vsResume', false);
    drawEstimate();
  }
  function drawEstimate() {
    if (!V.info) return;
    const e = estimate(V.info, $('vsDoSpeech').checked, $('vsDoText').checked), free = V.info.free || 0;
    const parts = [e.listen ? 'nghe ' + fmtMin(e.listen) : '', e.read ? 'đọc chữ ' + fmtMin(e.read) : '', 'xuất video ' + fmtMin(e.make)].filter(Boolean);
    $('vsEst').textContent = `Ước tính: ${parts.join(', ')}. Cần trống khoảng ${fmtB(e.need)}${free ? ` (máy còn ${fmtB(free)})` : ''}. Trong lúc làm có thông báo trên điện thoại, tắt màn hình vẫn chạy tiếp.`;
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

  const trFn = lang => {
    const g = lang.startsWith('zh') ? glossary(window.WXQ_LU && window.WXQ_LU.VN) : [];
    return t => window.PDTr(withNames(t, g), lang.startsWith('zh') ? 'zh-CN' : 'en', 'vi');
  };
  /* text width in the same bold face the video gets (Android draws with its own sans-serif, Roboto) */
  const mctx = document.createElement('canvas').getContext('2d');
  const measure = (t, px) => { mctx.font = `800 ${px}px Roboto, "Noto Sans", sans-serif`; return mctx.measureText(t).width; };
  const boxAt = x => { const R = rules(), t = safeText(x.vi, R), k = t + '|' + x.x + x.y + x.w + x.h; if (x._k !== k) { x._k = k; x._t = t; x._f = fitBox(x, t, V.info.width, V.info.height, measure); } return x._f; };
  async function run() {
    if (!V.info || V.busy) return;
    const lang = $('vsLang').value, doS = $('vsDoSpeech').checked && V.info.audio, doT = $('vsDoText').checked;
    if (!doS && !doT) { say('Chọn ít nhất một việc: nghe lời nói hoặc đọc chữ trên màn hình.', true); return; }
    V.busy = true; show('vsBusy', true); show('vsOpts', false); show('vsReview', false);
    keepJob('analyze');
    stage(doS ? 'Đang tách tiếng…' : 'Đang đọc chữ trên màn hình…', 0);
    let r;
    try { r = await VS.analyze({path: V.info.path, lang, speech: doS, text: doT, script: lang.startsWith('zh') ? 'zh' : 'latin', every: everyFor(V.info.duration)}); }
    catch (e) { V.busy = false; show('vsBusy', false); show('vsOpts', true); say(/CANCEL|huỷ/.test(String(e && (e.code || e.message))) ? 'Đã huỷ.' : String(e && e.message || e), true); return; }
    await finishRun(r, lang, []);
  }
  /* what the phone heard and read, made into lines, translated, then shown for checking */
  async function finishRun(r, lang, notes) {
    V.busy = true; show('vsBusy', true); show('vsOpts', false);
    try {
      if (r.listenError) notes.push('Không nghe được: ' + r.listenError);
      if (r.framesError) notes.push(r.framesError);
      if (r.note) notes.push(r.note);
      if (r.engine && r.segments) notes.push(`Nghe bằng: ${r.engine}.`);
      V.subs = splitSegs(r.segments || [], lang);
      if (r.segments && !V.subs.length && !r.listenError) notes.push('Không nghe ra lời nói nào trong video.');
      V.boxes = r.frames ? tracks(r.frames, r.every, {lang: lang.startsWith('zh') ? 'zh' : 'en'}) : [];
      const all = V.subs.map(x => x.src).concat(V.boxes.map(x => x.src));
      if (all.length) {
        stage('Đang dịch sang tiếng Việt…', 0);
        const vi = await trAll(all, trFn(lang), (d, n) => stage(`Đang dịch sang tiếng Việt: ${d}/${n}`, d / n));
        V.subs.forEach((x, i) => { x.vi = vi[i] || ''; });
        V.boxes.forEach((x, i) => { x.vi = vi[V.subs.length + i] || ''; });
      }
      keepJob('review');
      const got = V.subs.length || V.boxes.length;
      say((got ? `Xong: ${V.subs.length} câu phụ đề, ${V.boxes.length} chữ trên màn hình. Sửa lại nếu cần rồi bấm Xuất video. ` : '') + notes.join(' '), !got);
      review();
    } finally { V.busy = false; show('vsBusy', false); show('vsOpts', true); }
  }
  $('vsGo').onclick = run;
  window.__vsRun = run;
  $('vsStop').onclick = async () => { try { await VS.cancel(); } catch (e) { } };

  function rowHtml(x, i, kind) {
    return `<div class="vsrow" data-k="${kind}" data-i="${i}"><div class="vsrow-h"><button class="vst" data-seek="${x.s}">${fmtT(x.s)} – ${fmtT(x.e)}</button><span class="vsrc">${H(x.src)}</span><button class="vsdel" data-del aria-label="Bỏ dòng này">×</button></div><textarea rows="2" data-vi aria-label="Bản dịch">${H(x.vi || '')}</textarea></div>`;
  }
  function review() {
    show('vsReview', true); show('vsOpts', true);
    $('vsVideo').src = fileSrc(V.info.path);
    const r = V.info.width / Math.max(1, V.info.height);
    $('vsPlay').style.aspectRatio = r.toFixed(4);
    $('vsPlay').style.maxWidth = r < 1 ? `calc(62vh * ${r.toFixed(4)})` : '100%';
    $('vsSubsH').textContent = `Phụ đề lời nói (${V.subs.length})`;
    $('vsBoxesH').textContent = `Chữ trên màn hình (${V.boxes.length})`;
    drawRows();
    $('vsSize').value = String(V.size); $('vsPos').value = String(V.pos);
    drawLayer(true);
  }
  const list = k => k === 's' ? V.subs : V.boxes;
  /* a long video has hundreds of lines: 60 at a time, more on request, and a search over both lists */
  function drawRows() {
    const q = V.q.trim().toLowerCase();
    for (const [k, id, empty] of [['s', 'vsSubs', 'Không có câu nào.'], ['b', 'vsBoxes', 'Không có chữ nào đủ lớn để dịch.']]) {
      const all = list(k).map((x, i) => [x, i]).filter(([x]) => !q || (x.src + ' ' + (x.vi || '')).toLowerCase().includes(q));
      const n = V.more[k], left = all.length - n;
      $(id).innerHTML = (all.slice(0, n).map(([x, i]) => rowHtml(x, i, k)).join('') || `<div class="note">${q ? 'Không có dòng nào khớp.' : empty}</div>`)
        + (left > 0 ? `<button class="btn btns vsmore" data-more="${k}">Hiện thêm ${Math.min(60, left)} dòng (còn ${left})</button>` : '');
    }
    show('vsFind', V.subs.length + V.boxes.length > 30);
  }
  $('vsFind').oninput = () => { V.q = $('vsFind').value; V.more = {s: 60, b: 60}; drawRows(); };
  $('vsReview').addEventListener('input', e => {
    const ta = e.target.closest('[data-vi]'); if (!ta) return;
    const row = ta.closest('.vsrow'); list(row.dataset.k)[+row.dataset.i].vi = ta.value; drawLayer(true); keepSoon();
  });
  $('vsReview').addEventListener('click', e => {
    const sk = e.target.closest('[data-seek]'); if (sk) { $('vsVideo').currentTime = +sk.dataset.seek / 1000 + 0.05; drawLayer(true); return; }
    const del = e.target.closest('[data-del]'); if (del) { const row = del.closest('.vsrow'); list(row.dataset.k).splice(+row.dataset.i, 1); keepSoon(); drawRows(); drawLayer(true); $('vsSubsH').textContent = `Phụ đề lời nói (${V.subs.length})`; $('vsBoxesH').textContent = `Chữ trên màn hình (${V.boxes.length})`; return; }
    const mo = e.target.closest('[data-more]'); if (mo) { V.more[mo.dataset.more] += 60; drawRows(); }
  });
  $('vsSize').onchange = () => { V.size = +$('vsSize').value; LSS('size', V.size); drawLayer(true); };
  $('vsPos').oninput = () => { V.pos = +$('vsPos').value; LSS('pos', V.pos); drawLayer(true); };

  /* preview: the same text the video will get, drawn over the player */
  let lastKey = '', raf = 0;
  function drawLayer(force) {
    const v = $('vsVideo'), L = $('vsLayer'), box = $('vsPlay');
    if (!v || !L || $('vsReview').hidden) return;
    const ms = v.currentTime * 1000, R = rules();
    const subs = V.subs.filter(x => ms >= x.s && ms < x.e), bx = V.boxes.filter(x => ms >= x.s && ms < x.e);
    const key = subs.map(x => x.s).join(',') + '|' + bx.map(x => x.s + ':' + x.x).join(',');
    if (!force && key === lastKey) return;
    lastKey = key;
    const W = box.clientWidth, Hh = box.clientHeight, side = Math.min(W, Hh);
    L.innerHTML = bx.map(x => { const f = boxAt(x), px = f.fs * Hh; return `<div class="vsbx" style="left:${f.x * 100}%;top:${f.y * 100}%;width:${f.w * 100}%;height:${f.h * 100}%;font-size:${px.toFixed(1)}px;padding:0 ${(px * 0.3).toFixed(1)}px;border-radius:${(px * 0.18).toFixed(1)}px${f.lines === 1 ? ';white-space:nowrap' : ''}">${H(x._t)}</div>`; }).join('')
      + subs.map(x => `<div class="vssb" style="top:${V.pos * 100}%;font-size:${(side * 0.052 * V.size).toFixed(1)}px">${H(safeText(x.vi, R))}</div>`).join('');
  }
  const tick = () => { drawLayer(); raf = $('vsVideo').paused ? 0 : requestAnimationFrame(tick); };
  $('vsVideo').addEventListener('play', () => { if (!raf) raf = requestAnimationFrame(tick); });
  for (const ev of ['seeked', 'timeupdate', 'loadedmetadata']) $('vsVideo').addEventListener(ev, () => drawLayer(ev !== 'timeupdate'));
  window.addEventListener('resize', () => drawLayer(true));

  async function make() {
    if (!V.info || V.busy) return;
    const R = rules();
    const subs = V.subs.filter(x => (x.vi || '').trim()).map(x => ({s: x.s, e: x.e, text: safeText(x.vi, R)}));
    const boxes = V.boxes.filter(x => (x.vi || '').trim()).map(x => { const f = boxAt(x); return {s: x.s, e: x.e, x: f.x, y: f.y, w: f.w, h: f.h, fs: f.fs, text: x._t}; });
    if (!subs.length && !boxes.length) { say('Chưa có chữ Việt nào để gắn vào video.', true); return; }
    V.busy = true; show('vsBusy', true); show('vsDone', false); stage('Đang làm video…', 0);
    try { $('vsVideo').pause(); } catch (e) { }
    try {
      V.out = await VS.render({path: V.info.path, subs, boxes, style: {size: V.size, pos: V.pos, alpha: 0.94, quality: $('vsQuality').value}});
      $('vsDoneTx').textContent = `Đã lưu video mới vào thư viện của máy (${V.out.where}), tên ${V.out.name}. Mở TikTok rồi chọn video này để đăng.`;
      show('vsDone', true);
      $('vsDone').scrollIntoView({block: 'nearest'});
    } catch (e) { say(/huỷ/.test(String(e && e.message)) ? 'Đã huỷ xuất video.' : String(e && e.message || e), true); }
    finally { V.busy = false; show('vsBusy', false); }
  }
  $('vsMake').onclick = make;
  window.__vsMake = make;
  $('vsShare').onclick = () => { if (V.out) VS.share({uri: V.out.uri}).catch(e => say(String(e && e.message || e), true)); };
  $('vsView').onclick = () => { if (V.out) VS.view({uri: V.out.uri}).catch(e => say(String(e && e.message || e), true)); };
})();
