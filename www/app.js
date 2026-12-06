{
const {LANGS, VI, GROUPS, FAC, LORDS, HEROES, TERMS, facVi} = window.PD;
const ALL = [VI, ...LANGS];
const $ = id => document.getElementById(id);
const S = k => { try { return JSON.parse(localStorage.getItem('pd_' + k)); } catch (e) { return null; } };
const W = (k, v) => { try { localStorage.setItem('pd_' + k, JSON.stringify(v)); } catch (e) {} };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const byC = c => ALL.find(l => l.c === c);
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>';
const CPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>';
const SAMPLE = {vi:'Xin chào, rất vui được gặp bạn.',en:'Hello, nice to meet you.',zh:'你好，很高兴认识你。',ja:'こんにちは、はじめまして。',ko:'안녕하세요, 만나서 반갑습니다.',fr:'Bonjour, enchanté.',de:'Hallo, schön, Sie kennenzulernen.',es:'Hola, mucho gusto.',th:'สวัสดีครับ ยินดีที่ได้รู้จัก',ru:'Здравствуйте, приятно познакомиться.',it:'Ciao, piacere di conoscerti.',pt:'Olá, prazer em conhecê-lo.',id:'Halo, senang bertemu dengan Anda.',lo:'ສະບາຍດີ',km:'សួស្តី',ar:'مرحبا، تشرفت بلقائك.',hi:'नमस्ते, आपसे मिलकर खुशी हुई।',tr:'Merhaba, tanıştığıma memnun oldum.',nl:'Hallo, leuk je te ontmoeten.',ms:'Helo, gembira berkenalan dengan anda.',tl:'Kumusta, ikinagagalak kitang makilala.'};

/* native plugins (Capacitor) */
const CX = window.capacitorExports;
const Cap = (CX && CX.Capacitor) || window.Capacitor;
const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
const SR = native ? (window.capacitorSpeechRecognition && window.capacitorSpeechRecognition.SpeechRecognition) || null : null;
const TTS = native ? (window.capacitorTextToSpeech && window.capacitorTextToSpeech.TextToSpeech) || null : null;
try { ['pd_groqKey', 'pd_micEngine3', 'pd_micEngine', 'pd_micEngine2'].forEach(k => localStorage.removeItem(k)); } catch (e) {}   // settings of the removed recognizers

/* ---------- translation (free: Google gtx, fallback MyMemory) ---------- */
async function gtrans(text, sl, tl) {
  const u = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + sl + '&tl=' + tl + '&dt=t&dt=rm&q=' + encodeURIComponent(text);
  const r = await fetch(u);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json();
  let out = '', rom = '';
  for (const s of (d[0] || [])) {
    if (typeof s[0] === 'string') out += s[0];
    else if (s[2]) rom += s[2];
  }
  if (!out) throw new Error('empty');
  return {text: out, roman: rom, src: d[2] || sl};
}
async function gdict(text, sl, tl) {
  // second free Google endpoint (no romanization)
  const r = await fetch('https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=' + sl + '&tl=' + tl + '&q=' + encodeURIComponent(text));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json();
  let t = Array.isArray(d) ? d[0] : null;
  if (Array.isArray(t)) t = t[0];
  if (typeof t !== 'string' || !t) throw new Error('empty');
  return {text: t, roman: '', src: sl};
}
async function mymem(text, sl, tl) {
  const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=' + sl + '|' + tl);
  const d = await r.json();
  const t = d && d.responseData && d.responseData.translatedText;
  if (!t || (d.responseStatus && +d.responseStatus !== 200) || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(t)) throw new Error('mymemory: ' + (d && d.responseStatus));
  return {text: t, roman: '', src: sl};
}
const pause = ms => new Promise(r => setTimeout(r, ms));
async function translate(text, sl, tl) {
  if (window.__trHook) return window.__trHook(text, sl, tl);   // test stand-in, never set in the app
  const errs = [];
  const tries = [() => gtrans(text, sl, tl), async () => { await pause(700); return gtrans(text, sl, tl); }, () => gdict(text, sl, tl)];
  if (sl !== 'auto') tries.push(() => mymem(text, sl, tl));
  for (const f of tries) {
    try { return await f(); } catch (e) { errs.push((e && e.message) || String(e)); }
  }
  console.log('PD-TR-ERR ' + tl + ' ' + errs.join(' | '));
  throw new Error(errs[errs.length - 1]);
}
// run translations two at a time so Google does not block a burst of requests
async function mapLimit(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({length: Math.min(n, items.length)}, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

/* ---------- speaking ---------- */
let voices = [], playing = null;
const vpref = S('vpref') || {};
function loadVoices() {
  if (TTS) TTS.getSupportedVoices().then(r => { voices = (r && r.voices) || []; drawVPick(); }).catch(() => {});
  else if (window.speechSynthesis) { const f = () => { voices = speechSynthesis.getVoices().map(v => ({name: v.name, lang: v.lang, voiceURI: v.voiceURI})); drawVPick(); }; f(); speechSynthesis.onvoiceschanged = f; }
}
const langMatch = (v, l) => String(v.lang).toLowerCase().replace('_', '-').startsWith(l.t.slice(0, l.t.indexOf('-') > 0 ? l.t.indexOf('-') : 2).toLowerCase());
function markPlay() { document.querySelectorAll('.play').forEach(b => b.classList.toggle('on', b.dataset.id === String(playing))); }
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
/* online voice for languages the phone has no voice for (Google Translate speech, unofficial) */
let onlineStop = null;
window.__ttsOnline = 'idle';
function ttsChunks(text) {
  const out = []; let rest = text.trim();
  while (rest.length > 180) {
    let cut = Math.max(...['。', '，', '. ', ', ', '! ', '? ', '、'].map(p => rest.lastIndexOf(p, 180)));
    cut = cut > 40 ? cut + 1 : rest.lastIndexOf(' ', 180);
    if (cut < 40) cut = 180;
    out.push(rest.slice(0, cut)); rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}
const HTTP = CX && CX.CapacitorHttp;
async function onlineClip(part, lang) {
  const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + encodeURIComponent(lang.g) + '&q=' + encodeURIComponent(part);
  if (!HTTP || !native) return url;   // browser: let the audio element fetch it
  const r = await withTimeout(HTTP.request({url, method: 'GET', responseType: 'blob', headers: {'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', 'Referer': 'https://translate.google.com/'}}), 15000);
  if (!r || r.status !== 200 || !r.data) throw new Error('máy chủ giọng đọc trả về ' + (r && r.status));
  return 'data:audio/mpeg;base64,' + r.data;
}
async function speakOnline(text, lang, rate, keepPitch = true) {
  window.__ttsOnline = 'loading';
  for (const part of ttsChunks(text)) {
    const src = await onlineClip(part, lang);
    const stopped = await new Promise((res, rej) => {
      const a = new Audio(src);
      a.preservesPitch = keepPitch;   // false: a slower clip also sounds deeper, a faster one higher
      a.playbackRate = Math.min(1.6, Math.max(0.5, rate));
      onlineStop = () => { a.pause(); res(true); };
      a.onplaying = () => { window.__ttsOnline = 'playing'; };
      a.onended = () => res(false);
      a.onerror = () => rej(new Error('không phát được âm thanh'));
      a.play().catch(rej);
    });
    if (stopped) break;
  }
  onlineStop = null;
  window.__ttsOnline = 'ended';
}
async function stopSpeak() {
  playing = null; markPlay();
  if (onlineStop) { try { onlineStop(); } catch (e) {} onlineStop = null; }
  try { TTS ? await withTimeout(TTS.stop(), 1500) : speechSynthesis.cancel(); } catch (e) {}
}
/* each tap on the same speaker button reads the text a different way; holding the button stops reading */
const STYLES = [
  {n: 'bình thường'},
  {n: 'chậm, rõ từng chữ', rate: 0.62},
  {n: 'giọng khác', other: true},
  {n: 'giọng cao, nhanh hơn', rate: 1.15, pitch: 1.3}
];
let lastSay = {key: '', n: 0, t: 0}, altTurn = {};
// another voice of the same language on this phone; Google voices with the same speaker code sound the same
function otherVoice(lang, cur) {
  const spk = v => String(v.name || v.voiceURI || '').toLowerCase().replace(/-(local|network)$/, '');
  const list = voices.map((v, i) => ({v, i})).filter(x => langMatch(x.v, lang));
  const seen = new Set([cur >= 0 ? spk(voices[cur]) : '']), alts = [];
  for (const x of list) { const k = spk(x.v); if (!seen.has(k) && !/-language$/.test(k)) { seen.add(k); alts.push(x); } }
  // with the phone's default voice we cannot tell which one it is, so ask for two others to be sure one differs
  if (alts.length < (cur >= 0 ? 1 : 2)) return -1;
  altTurn[lang.c] = ((altTurn[lang.c] || 0) + 1) % alts.length;
  return alts[altTurn[lang.c]].i;
}
async function speak(text, lang, id) {
  const key = id + '|' + text, now = Date.now();
  const n = key === lastSay.key && now - lastSay.t < 600000 ? (lastSay.n + 1) % STYLES.length : 0;
  lastSay = {key, n, t: now};
  if (listening) resetMic('Đã dừng nghe để đọc');
  await stopSpeak();
  const src = $('ttsSrc').value;   // auto | device | online
  let device = !!TTS && src !== 'online';
  if (device && src === 'auto') {
    let sup = true;
    try { sup = (await withTimeout(TTS.isLanguageSupported({lang: lang.t}), 2500)).supported; } catch (e) {}
    device = sup && (!voices.length || voices.some(v => langMatch(v, lang)));
  }
  if (!device && src === 'device') { toast('Máy chưa có giọng ' + lang.n + '. Chọn nguồn giọng "Tự động" để đọc qua mạng.', true); return; }
  const st = STYLES[n], base = +$('rate').value;
  const uri = vpref[lang.c];
  let vi = uri ? voices.findIndex(v => v.voiceURI === uri) : -1;
  let rate = base * (st.rate || 1), pitch = st.pitch || 1, keep = true, name = st.n;
  if (st.other) {
    const alt = device ? otherVoice(lang, vi) : -1;
    if (alt >= 0) vi = alt;
    else { name = 'giọng trầm'; pitch = 0.72; rate = base * 0.92; }   // no second voice: same voice, lower
  }
  if (!device && pitch !== 1) { keep = false; rate = pitch < 1 ? base * 0.84 : base * 1.16; }   // online clip: pitch only moves with speed
  playing = id; markPlay();
  toast('Đang đọc ' + lang.n + (device ? '' : ' qua mạng') + (n ? ', kiểu ' + (n + 1) + '/' + STYLES.length + ': ' + name + '.' : '.') + (n ? ' Bấm lại để đổi kiểu, giữ nút để dừng.' : ' Bấm lại để nghe kiểu khác, giữ nút để dừng. Không nghe thấy thì tăng âm lượng phương tiện.'));
  try {
    if (device) {
      const opt = {text, lang: lang.t, rate: Math.max(0.3, rate), pitch, volume: 1, category: 'ambient'};
      if (vi >= 0) opt.voice = vi;
      try { await TTS.speak(opt); }
      catch (e) { if (src !== 'auto' || playing !== id) throw e; await speakOnline(text, lang, rate, keep); }
    } else await speakOnline(text, lang, rate, keep);
  } catch (e) {
    if (playing === id) toast('Không đọc được ' + lang.n + ' (' + ((e && e.message) || e) + '). Kiểm tra mạng hoặc tải thêm giọng.', true);
  }
  if (playing === id) { playing = null; markPlay(); }
}
window.__speakStyle = () => lastSay.n;
// hold any speaker button for half a second to stop
let holdT = null, held = false;
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('.play')) return;
  held = false; clearTimeout(holdT);
  holdT = setTimeout(() => { if (playing == null) return; held = true; stopSpeak(); toast('Đã dừng đọc'); if (navigator.vibrate) navigator.vibrate(25); }, 500);
});
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => clearTimeout(holdT));
document.addEventListener('click', e => { if (held && e.target.closest('.play')) { held = false; e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('contextmenu', e => { if (e.target.closest('.play')) e.preventDefault(); });
function note(t) { $('note').textContent = t; if (t) toast(t); }
let toastT = null;
function toast(t, err) { const el = $('toast'); el.textContent = t; el.className = 'toast on' + (err ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => el.className = 'toast', err ? 6000 : 3000); }

/* ---------- voice settings ---------- */
$('vLang').innerHTML = ALL.map(l => `<option value="${l.c}">${l.n}</option>`).join('');
$('vLang').value = 'zh';
function drawVPick() {
  const l = byC($('vLang').value);
  const list = voices.map((v, i) => ({v, i})).filter(x => langMatch(x.v, l));
  $('vPick').innerHTML = '<option value="">Mặc định của máy</option>' + list.map(x => `<option value="${esc(x.v.voiceURI)}">${esc(x.v.name || x.v.voiceURI)} (${esc(x.v.lang)})</option>`).join('');
  $('vPick').value = vpref[l.c] || '';
  $('vNote').textContent = list.length ? list.length + ' giọng ' + l.n + ' trên máy.' : 'Máy chưa có giọng ' + l.n + '. Bấm "Tải thêm giọng".';
}
$('vLang').onchange = drawVPick;
$('vPick').onchange = () => { vpref[$('vLang').value] = $('vPick').value; W('vpref', vpref); };
$('vTest').onclick = () => { const l = byC($('vLang').value); speak(SAMPLE[l.c], l, 'test'); };
$('vInstall').onclick = () => { if (TTS && TTS.openInstall) TTS.openInstall().catch(() => {}); else $('vNote').textContent = 'Chỉ dùng được trong app Android.'; };
$('rate').value = S('rate') || 1; $('rateV').textContent = (+$('rate').value).toFixed(1) + '×';
$('rate').oninput = () => { $('rateV').textContent = (+$('rate').value).toFixed(1) + '×'; W('rate', $('rate').value); };
$('ttsSrc').value = S('ttsSrc') || 'auto';
$('ttsSrc').onchange = () => W('ttsSrc', $('ttsSrc').value);
$('auto').checked = !!S('auto'); $('auto').onchange = () => W('auto', $('auto').checked);

/* ---------- translate view ---------- */
let mode = 'me', sel = S('sel') || ['en', 'zh'], cur = null, busy = false, hist = S('hist') || [];
$('themLang').innerHTML = LANGS.map(l => `<option value="${l.c}">${l.n}</option>`).join('');
$('themLang').value = S('them') || 'zh';
$('themLang').onchange = () => W('them', $('themLang').value);
// every language has a colour and a short badge
const LCOL = {en: '#2563eb', zh: '#dc2626', ja: '#db2777', ko: '#7c3aed', fr: '#0369a1', de: '#a16207', es: '#ea580c', th: '#9333ea', ru: '#1e40af', it: '#15803d', pt: '#059669', id: '#e11d48', lo: '#4d7c0f', km: '#b45309', ar: '#047857', hi: '#c2410c', tr: '#b91c1c', nl: '#0f766e', ms: '#0891b2', tl: '#1d4ed8', vi: '#d97706'};
const LBADGE = {en: 'EN', zh: '中', ja: '日', ko: '한', fr: 'FR', de: 'DE', es: 'ES', th: 'ไทย', ru: 'RU', it: 'IT', pt: 'PT', id: 'ID', lo: 'ລາວ', km: 'ខ្មែរ', ar: 'ع', hi: 'हि', tr: 'TR', nl: 'NL', ms: 'MS', tl: 'TL', vi: 'VI'};
const lc = c => LCOL[c] || '#64748b';
function drawChips() {
  $('chips').innerHTML = LANGS.map(l => `<button class="chip" data-c="${l.c}" style="--lc:${lc(l.c)}" aria-pressed="${sel.includes(l.c)}">${l.n}</button>`).join('');
  $('chips').style.display = mode === 'me' ? 'flex' : 'none';
  $('tgtT').textContent = mode === 'me' ? 'Dịch sang (chọn nhiều)' : 'Dịch lời họ sang tiếng Việt';
  $('booth').classList.toggle('isThem', mode === 'them');
}
$('chips').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; const c = b.dataset.c; sel = sel.includes(c) ? sel.filter(x => x !== c) : [...sel, c]; if (!sel.length) sel = [c]; W('sel', sel); drawChips(); };
function setMode(m) { mode = m; $('mMe').setAttribute('aria-pressed', m === 'me'); $('mThem').setAttribute('aria-pressed', m === 'them'); drawChips(); }
$('mMe').onclick = () => setMode('me'); $('mThem').onclick = () => setMode('them');
const say = (t, err) => { $('status').textContent = t; $('status').className = 'status' + (err ? ' err' : ''); };

function drawCards(r) {
  cur = r;
  if (!r) { $('cards').innerHTML = '<div class="empty">Chọn ngôn ngữ, bấm micro và nói. Bản dịch hiện ở đây.</div>'; return; }
  $('cards').innerHTML = `<div class="note">Câu gốc: ${esc(r.src)}</div>` + r.items.map((t, i) => {
    const l = byC(t.code);
    return `<div class="card lang" style="--lc:${lc(l.c)}"><div class="lg"><span class="lbadge">${LBADGE[l.c] || l.c.toUpperCase()}</span>${esc(l.n)}</div><div class="tx">${esc(t.text)}</div>${t.roman ? `<div class="ro"><b>Phiên âm:</b> ${esc(t.roman)}</div>` : ''}<div class="acts"><button class="ic play" data-id="c${i}" data-i="${i}" aria-label="Đọc to">${SPK}</button><button class="ic cp" data-i="${i}" aria-label="Sao chép">${CPY}</button></div></div>`;
  }).join('');
  markPlay();
}
$('cards').onclick = e => {
  const b = e.target.closest('button'); if (!b || !cur) return;
  const t = cur.items[+b.dataset.i]; const l = byC(t.code);
  if (b.classList.contains('play')) speak(t.text, l, b.dataset.id);
  else if (b.classList.contains('cp')) navigator.clipboard.writeText(t.text).then(() => { b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 800); }).catch(() => note('Không sao chép được.'));
};

async function doTranslate() {
  const text = $('src').value.trim();
  if (!text) { say('Chưa có nội dung để dịch'); return; }
  if (busy) return; busy = true; $('go').disabled = true; say('Đang dịch…'); note('');
  const targets = mode === 'me' ? LANGS.filter(l => sel.includes(l.c)) : [VI];
  $('cards').innerHTML = targets.map(() => '<div class="skel"></div>').join('');
  const sl = mode === 'me' ? 'vi' : 'auto';
  const res = await mapLimit(targets, 2, l => translate(text, sl, l.g).then(r => ({code: l.c, text: r.text, roman: r.roman, src: r.src})).catch(() => null));
  const items = res.filter(Boolean);
  if (!items.length) { drawCards(cur); say('Dịch chưa được. Kiểm tra mạng rồi thử lại.', true); busy = false; $('go').disabled = false; return; }
  const r = {src: text, items, mode};
  drawCards(r);
  say(items.length < targets.length ? 'Một số ngôn ngữ chưa dịch được' : 'Đã dịch xong. Bấm micro để nói tiếp.');
  $('src').value = ''; base = '';
  hist.unshift({t: Date.now(), ...r}); hist = hist.slice(0, 50); W('hist', hist); drawHist();
  if ($('auto').checked) speak(items[0].text, byC(items[0].code), 'c0');
  busy = false; $('go').disabled = false;
}
$('go').onclick = () => { if (listening) { say('Đang nhận dạng…'); requestStop(micGen, 5000); } else doTranslate(); };
$('clr').onclick = () => { $('src').value = ''; base = ''; drawCards(null); say('Bấm micro để nói'); };

/* ---------- microphone (native speech recognition) ---------- */
let listening = false, base = '', last = '', raf = null, ph = 0, amp = .3, tgt = .3;
function wave(a, f, p) { let d = ''; for (let x = 0; x <= 300; x += 5) { const env = Math.sin(Math.PI * x / 300); d += (x ? 'L' : 'M') + x + ' ' + (22 + Math.sin(x * f / 300 * Math.PI * 2 + p) * 18 * a * env).toFixed(1); } return d; }
function loop() { ph += .15; amp += (tgt - amp) * .12; tgt = Math.max(.3, tgt * .96); $('w1').setAttribute('d', wave(amp, 2.2, ph)); $('w2').setAttribute('d', wave(amp * .7, 3.2, -ph)); raf = listening ? requestAnimationFrame(loop) : null; }
loop();
function setLive(on) {
  listening = on; $('booth').classList.toggle('live', on); if (on && !raf) loop();
  $('go').textContent = on ? 'Dừng & dịch' : 'Dịch'; $('go').classList.toggle('stop', on); $('go').disabled = false;
}
let micGen = 0, stopReq = false, deadline = 0, tick = null, hardStop = null, heard = '';
let micMode = S('micMode') || 'auto';   // 'auto' = stop when you stop talking; '15' | '30' | '60' = keep listening that many seconds
function drawMicModes() {
  $('micModes').innerHTML = [['auto', 'Tự dừng'], ['15', '15 giây'], ['30', '30 giây'], ['60', '60 giây']]
    .map(([k, n]) => `<button class="mm" data-m="${k}" aria-pressed="${k === micMode}">${n}</button>`).join('');
}
$('micModes').onclick = e => { const b = e.target.closest('.mm'); if (!b || listening) return; micMode = b.dataset.m; W('micMode', micMode); drawMicModes(); };
drawMicModes();
function stopMicNow() { try { const p = SR && SR.stop(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }   // the plugin never answers stop(): never await it
function clearMicTimers() { clearInterval(tick); clearTimeout(hardStop); }
function resetMic(msg, err) { micGen++; clearMicTimers(); setLive(false); stopMicNow(); if (msg) say(msg, err); }
function endMic(g) {
  if (g !== micGen) return;
  micGen++; clearMicTimers(); setLive(false);
  if (heard) doTranslate(); else say('Không nghe rõ, bấm micro nói lại');
}
function requestStop(g, wait) {
  stopReq = true; stopMicNow();
  clearTimeout(hardStop);
  hardStop = setTimeout(() => { if (listening && g === micGen) endMic(g); }, wait);
}
const MICERR = {'RecognitionService busy': 'Micro đang bận, bấm lại sau 1 giây', 'Network error': 'Lỗi mạng khi nhận giọng nói', 'Network timeout': 'Mạng chậm, bấm micro thử lại', 'Insufficient permissions': 'Chưa cấp quyền micro cho app', 'Audio recording error': 'Micro đang bị app khác dùng', 'error from server': 'Dịch vụ giọng nói lỗi, thử lại'};
if (SR) {
  SR.addListener('listeningState', d => {
    if (!listening || !d) return;
    if (d.status === 'started') tgt = 1;
    if (d.status === 'stopped' && micMode === 'auto') say('Đang nhận dạng…');
  });
}
$('mic').onclick = async () => {
  if (listening) { say('Đang nhận dạng…'); requestStop(micGen, 5000); return; }
  if (dict) { dictStop(); await pause(500); }
  if (!SR) { say('Micro chỉ dùng được trong app Android. Hãy gõ chữ.', true); return; }
  try {
    const a = await withTimeout(SR.available(), 4000);
    if (!a || !a.available) { say('Máy chưa có dịch vụ nhận giọng nói (cần app Google)', true); return; }
    let p = await SR.checkPermissions();
    if (p.speechRecognition !== 'granted') { p = await SR.requestPermissions(); if (p.speechRecognition !== 'granted') { say('Bạn chưa cho phép dùng micro', true); return; } }
  } catch (e) { say('Lỗi micro: ' + ((e && e.message) || e), true); return; }
  stopSpeak();
  const g = ++micGen;
  const timed = micMode !== 'auto';
  stopReq = false; heard = '';
  base = $('src').value.trim(); if (base) base += ' ';
  setLive(true);
  deadline = Date.now() + (timed ? +micMode : 15) * 1000;
  const who = mode === 'me' ? 'Đang nghe tiếng Việt' : 'Đang nghe người kia';
  const upd = () => {
    if (g !== micGen || !listening) return;
    if (!stopReq) say(who + ', còn ' + Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + ' giây. Bấm micro để dừng.');
    if (Date.now() >= deadline && !stopReq) requestStop(g, 6000);
  };
  upd(); tick = setInterval(upd, 500);
  const lang = mode === 'me' ? VI.t : byC($('themLang').value).t;
  let busyTries = 0;
  while (g === micGen) {
    try {
      const r = await SR.start({language: lang, partialResults: false, popup: false, maxResults: 1});
      if (g !== micGen) return;
      const t = (r && r.matches && r.matches[0]) || '';
      if (t) { heard += (heard ? ' ' : '') + t; $('src').value = base + heard; tgt = 1; }
      if (!timed || stopReq || Date.now() >= deadline) break;
    } catch (e) {
      if (g !== micGen) return;
      const m = (e && e.message) || String(e);
      const silent = m === 'No match' || m === 'No speech input';
      if (m === 'RecognitionService busy' && busyTries++ < 3 && !stopReq) { await pause(600); continue; }
      if (timed && silent && !stopReq && Date.now() < deadline) { await pause(150); continue; }   // a pause inside the chosen time: keep listening
      if (!silent && !stopReq) { resetMic(MICERR[m] || ('Lỗi micro: ' + m), true); return; }
      break;
    }
    await pause(150);   // let the recognizer close before listening again
  }
  endMic(g);
};

/* ---------- history ---------- */
function drawHist() {
  $('hist').innerHTML = hist.length ? hist.map((h, i) => { const d = new Date(h.t); return `<button data-i="${i}"><span>${h.mode === 'them' ? '↩ ' : ''}${esc(h.src)}</span><span class="t">${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} ngày ${d.getDate()}/${d.getMonth() + 1}, ${h.items.map(x => byC(x.code).n.replace('Tiếng ', '')).join(', ')}</span></button>`; }).join('') : '<div class="empty">Chưa có câu nào.</div>';
}
$('hist').onclick = e => { const b = e.target.closest('button'); if (!b) return; const h = hist[+b.dataset.i]; setMode(h.mode || 'me'); drawCards(h); show('tr'); };
$('hClr').onclick = () => { hist = []; W('hist', hist); drawHist(); };

/* ---------- phrasebook: main topic -> sub-topic ---------- */
const GICON = {game: ['🎮', '#7c3aed'], greet: ['👋', '#0ea5e9'], air: ['✈️', '#2563eb'], move: ['🚕', '#f59e0b'], stay: ['🏨', '#0d9488'], food: ['🍜', '#ea580c'], shop: ['🛍️', '#db2777'], fun: ['🎡', '#9333ea'], health: ['🩺', '#dc2626'], work: ['💼', '#475569'], study: ['📚', '#16a34a']};
let phLang = S('phLang') || 'zh', phGroup = S('phGroup') || 'game', phSub = S('phSub') || '', phData = [];
const curGroup = () => GROUPS.find(g => g[0] === phGroup) || GROUPS[0];
const curSub = () => { const g = curGroup(); return g[2].find(x => x[0] === phSub) || g[2][0]; };
$('phLang').innerHTML = LANGS.map(l => `<option value="${l.c}">${l.n}</option>`).join('');
$('phLang').value = phLang;
$('phLang').onchange = () => { phLang = $('phLang').value; W('phLang', phLang); drawPh(); };
$('phQ').oninput = () => drawPh(true);
$('phGroups').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; phGroup = b.dataset.k; phSub = curGroup()[2][0][0]; W('phGroup', phGroup); W('phSub', phSub); drawPh(); };
$('phTopics').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; phSub = b.dataset.k; W('phSub', phSub); drawPh(); };
async function drawPh(fromSearch) {
  const g = curGroup(), t = curSub();
  $('phGroups').innerHTML = GROUPS.map(([k, n]) => `<button class="chip" data-k="${k}" style="--gc:${(GICON[k] || [, '#475569'])[1]}" aria-pressed="${k === g[0]}"><span class="em">${(GICON[k] || ['💬'])[0]}</span>${n}</button>`).join('');
  $('phTopics').innerHTML = g[2].map(([k, n, list]) => `<button class="chip" data-k="${k}" aria-pressed="${k === t[0]}">${n} <small>${list.length}</small></button>`).join('');
  const l = byC(phLang), key = 'ph2_' + phLang + '_' + t[0];
  let tr = S(key);
  if (!tr) {
    if (fromSearch) return;
    $('phList').innerHTML = t[2].map(() => '<div class="skel"></div>').join('');
    const res = await mapLimit(t[2], 2, v => translate(v, 'vi', l.g).catch(() => null));
    if (key !== 'ph2_' + phLang + '_' + curSub()[0]) return;
    if (res.every(x => !x)) { $('phList').innerHTML = '<div class="empty">Chưa tải được câu. Kiểm tra mạng rồi bấm lại chủ đề.</div>'; return; }
    tr = res.map(x => x ? {text: x.text, roman: x.roman} : null);
    if (res.every(Boolean)) W(key, tr);
  }
  const q = $('phQ').value.trim().toLowerCase();
  phData = [];
  const html = t[2].map((v, i) => ({v, r: tr[i]})).filter(x => x.r && (!q || (x.v + ' ' + x.r.text + ' ' + x.r.roman).toLowerCase().includes(q))).map(x => {
    const i = phData.push({text: x.r.text, lang: l}) - 1;
    return `<div class="card topic" style="--gc:${(GICON[g[0]] || [, '#475569'])[1]}"><div class="lg">${esc(x.v)}</div><div class="tx">${esc(x.r.text)}</div>${x.r.roman ? `<div class="ro"><b>Phiên âm:</b> ${esc(x.r.roman)}</div>` : ''}<div class="acts"><button class="ic play" data-id="p${i}" data-i="${i}" aria-label="Đọc to">${SPK}</button></div></div>`;
  }).join('');
  $('phList').innerHTML = html || '<div class="empty">Không có câu nào khớp.</div>';
  markPlay();
}
$('phList').onclick = e => { const b = e.target.closest('.play'); if (!b) return; const p = phData[+b.dataset.i]; if (p) speak(p.text, p.lang, b.dataset.id); };

/* ---------- game dictionary ---------- */
let dTab = S('dTab') || 'fac', dFac = '', dData = [];
const FCOL = {'河洛': '#d97706', '逐鹿': '#dc2626', '日落海': '#0284c7', '三分之地': '#16a34a', '大河流域': '#7c3aed', '无阵营': '#64748b'};
const TCOL = {1: '#64748b', 2: '#16a34a', 3: '#2563eb', 4: '#9333ea', 5: '#ea580c'};
const ZH = byC('zh');
function drawDict() {
  const tabs = [['fac', '6 phe'], ['lord', LORDS.length + ' kỳ thủ'], ['hero', HEROES.length + ' tướng'], ['term', 'Thuật ngữ']];
  $('dTabs').innerHTML = tabs.map(([k, n]) => `<button class="chip" data-tab="${k}" aria-pressed="${k === dTab}">${n}</button>`).join('');
  $('dFacs').innerHTML = dTab === 'hero' ? ['', ...FAC.map(f => f[0])].map(f => `<button class="chip" data-fac="${f}" style="--fc:${FCOL[f] || 'var(--ink)'}" aria-pressed="${f === dFac}">${f ? facVi(f) : 'Tất cả phe'}</button>`).join('') : '';
  let rows;
  if (dTab === 'fac') rows = FAC.map(f => ({zh: f[0], py: f[1], vi: f[2], en: f[3], fac: f[0], meta: HEROES.filter(x => x.fac === f[0]).length + ' tướng' + (f[4] ? ' · ' + f[4] : '')}));
  else if (dTab === 'lord') rows = LORDS;
  else if (dTab === 'hero') rows = HEROES.filter(x => !dFac || x.fac === dFac).slice().sort((a, b) => a.t - b.t);
  else rows = TERMS;
  const q = $('dQ').value.trim().toLowerCase();
  rows = rows.filter(r => !q || (r.zh + ' ' + r.py + ' ' + r.vi + ' ' + r.en + ' ' + (r.meta || '')).toLowerCase().includes(q));
  dData = [];
  $('dList').innerHTML = rows.map(r => { const i = dData.push(r.zh) - 1; return `<div class="card${r.fac ? ' fac' : ''}"${r.fac ? ` style="--fc:${FCOL[r.fac] || '#64748b'}"` : ''}><div class="tx">${esc(r.zh)} <span class="py">${esc(r.py)}</span></div><div class="ro"><b>Việt:</b> ${esc(r.vi)}, <b>Anh:</b> ${esc(r.en)}</div>${r.meta ? `<div class="ro">${r.t ? `<span class="tier" style="--tc:${TCOL[r.t] || '#64748b'}">Bậc ${r.t}</span>` : ''}${esc(r.t ? r.meta.replace(/^Bậc \d+ · /, '') : r.meta)}</div>` : ''}<div class="acts"><button class="ic play" data-id="d${i}" data-i="${i}" aria-label="Đọc tiếng Trung">${SPK}</button></div></div>`; }).join('') || '<div class="empty">Không có mục nào khớp.</div>';
  markPlay();
}
$('dTabs').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; dTab = b.dataset.tab; W('dTab', dTab); drawDict(); };
$('dFacs').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; dFac = b.dataset.fac; drawDict(); };
$('dQ').oninput = drawDict;
$('dList').onclick = e => { const b = e.target.closest('.play'); if (!b) return; speak(dData[+b.dataset.i], ZH, b.dataset.id); };

/* ---------- calendar: solar + lunar, notes, reminders ---------- */
const HOL = window.PD_HOL || {countries: [], ev: []};
const CNAME = Object.fromEntries(HOL.countries);
const SWATCH = ['#e53935', '#fb8c00', '#f9a825', '#43a047', '#00897b', '#1e88e5', '#5e35b1', '#d81b60'];
const LN = native ? (window.capacitorLocalNotifications && window.capacitorLocalNotifications.LocalNotifications) || null : null;
const WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const p2 = n => String(n).padStart(2, '0');
const isoD = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;
const parts = s => s.split('-').map(Number);
const todayIso = () => { const t = new Date(); return isoD(t.getFullYear(), t.getMonth() + 1, t.getDate()); };
const dmy = s => { const [y, m, d] = parts(s); return `${p2(d)}/${p2(m)}/${y}`; };
const wdOf = s => { const [y, m, d] = parts(s); return new Date(y, m - 1, d).getDay(); };
const addDays = (s, n) => { const [y, m, d] = parts(s); const t = new Date(y, m - 1, d + n); return isoD(t.getFullYear(), t.getMonth() + 1, t.getDate()); };
const spanDays = e => Math.round((new Date(...parts(e[3]).map((v, i) => i === 1 ? v - 1 : v)) - new Date(...parts(e[2]).map((v, i) => i === 1 ? v - 1 : v))) / 864e5) + 1;
const rangeTxt = e => e[2] === e[3] ? dmy(e[2]) : dmy(e[2]) + ' – ' + dmy(e[3]);
const CAL_MIN = todayIso().slice(0, 7) < '2030-12' ? todayIso().slice(0, 7) : '2030-12', CAL_MAX = '2030-12';
let calShow = S('calShow') || {VN: '#e53935'};
let notes = S('notes') || {};
let calMonth = CAL_MIN, calSel = todayIso() <= '2030-12-31' ? todayIso() : '2030-12-31';
let dayIdx = {};
function buildDayIndex() {
  dayIdx = {};
  for (const e of HOL.ev) { if (!calShow[e[0]]) continue; for (let d = e[2]; d <= e[3]; d = addDays(d, 1)) (dayIdx[d] = dayIdx[d] || []).push(e); }
}
buildDayIndex();
{ // month picker from now to Dec 2030
  const opts = []; let [y, m] = parts(CAL_MIN + '-01');
  while (isoD(y, m, 1).slice(0, 7) <= CAL_MAX) { opts.push(`<option value="${isoD(y, m, 1).slice(0, 7)}">${m}/${y}</option>`); m++; if (m > 12) { m = 1; y++; } }
  $('calJump').innerHTML = opts.join('');
}
function setMonth(ym) { calMonth = ym < CAL_MIN ? CAL_MIN : ym > CAL_MAX ? CAL_MAX : ym; drawCal(); }
function shiftMonth(n) { let [y, m] = parts(calMonth + '-01'); m += n; if (m > 12) { m = 1; y++; } if (m < 1) { m = 12; y--; } setMonth(isoD(y, m, 1).slice(0, 7)); }
$('calPrev').onclick = () => shiftMonth(-1);
$('calNext').onclick = () => shiftMonth(1);
$('calJump').onchange = () => setMonth($('calJump').value);
$('calToday').onclick = () => { calSel = todayIso(); setMonth(calSel.slice(0, 7)); };
$('calGrid').onclick = e => { const b = e.target.closest('.cd[data-d]'); if (!b) return; calSel = b.dataset.d; drawCal(); };
function drawCal() {
  const [y, m] = parts(calMonth + '-01'), t = todayIso();
  $('calJump').value = calMonth;
  $('calPrev').disabled = calMonth <= CAL_MIN; $('calNext').disabled = calMonth >= CAL_MAX;
  const lead = (wdOf(isoD(y, m, 1)) + 6) % 7, dim = new Date(y, m, 0).getDate();
  let h = '<div class="cd empty"></div>'.repeat(lead);
  for (let d = 1; d <= dim; d++) {
    const s = isoD(y, m, d), [ld, lm, , leap] = Lunar.solar2lunar(d, m, y, 7);
    const lt = ld === 1 ? `1/${lm}${leap ? 'n' : ''}` : ld === 15 ? `15/${lm}` : String(ld);
    const cols = [...new Set((dayIdx[s] || []).filter(e => spanDays(e) <= 14).map(e => calShow[e[0]]))].slice(0, 4);   // long seasons (e.g. Chùa Hương) show only in the day view
    const wd = wdOf(s), evc = cols[0];
    h += `<button class="cd${s === t ? ' today' : ''}${s === calSel ? ' sel' : ''}${wd === 0 ? ' sun' : ''}${wd === 0 || wd === 6 ? ' wk' : ''}${s < t ? ' past' : ''}${evc ? ' ev' : ''}${ld === 1 ? ' lnew' : ld === 15 ? ' lfull' : ''}" data-d="${s}"${evc ? ` style="--evc:${esc(evc)};--evbg:${esc(evc)}33"` : ''}><span class="sd">${d}</span><span class="ld">${lt}</span><span class="dots">${cols.map(c => `<i style="background:${esc(c)}"></i>`).join('')}${notes[s] ? '<b class="nt"></b>' : ''}</span></button>`;
  }
  $('calGrid').innerHTML = h;
  $('calLegend').innerHTML = Object.entries(calShow).map(([c, col]) => `<span class="tag"><i style="background:${esc(col)}"></i>${esc(CNAME[c] || c)}</span>`).join('') + '<span class="tag"><span class="sq" style="background:var(--goldSoft);border:1px solid var(--gold)"></span>Mùng 1, rằm</span><span class="tag"><span class="sq" style="background:var(--wkbg);border:1px solid var(--line)"></span>Cuối tuần</span><span class="tag"><b class="ntk"></b>Có ghi chú</span>';
  drawBanner(y, m);
  drawDay(); drawUpcoming();
}
// month picture: the month's main festival (Vietnam first, then the other countries shown), or the season
let banEv = null;
function drawBanner(y, m) {
  const ym = isoD(y, m, 1).slice(0, 7);
  const inMonth = HOL.ev.filter(e => calShow[e[0]] && (e[2].slice(0, 7) === ym || e[3].slice(0, 7) === ym) && spanDays(e) <= 14);
  const pick = inMonth.find(e => e[0] === 'VN' && PDArt.themeOf(e[1]) !== 'national') || inMonth.find(e => e[0] === 'VN') || inMonth.find(e => PDArt.themeOf(e[1]) !== 'national') || inMonth[0] || null;
  banEv = pick;
  $('calBanner').style.backgroundImage = pick ? PDArt.forEvent(pick) : PDArt.url(PDArt.SEASON[m], '', ym);
  $('mbMonth').textContent = 'Tháng ' + m + ' năm ' + y;
  $('mbEvent').textContent = pick ? pick[1] + ', ' + rangeTxt(pick) : 'Chưa có lễ hội của các nước đang hiện';
}
$('calBanner').onclick = () => { if (banEv) openFest(banEv); };
function reminderTimes(s) { const [y, m, d] = parts(s); return [2, 1].map(k => ({k, at: new Date(y, m - 1, d - k, 8, 0, 0)})); }
function reminderInfo(s) {
  const fut = reminderTimes(s).filter(r => r.at.getTime() > Date.now());
  if (!fut.length) return 'Ngày này đã quá thời điểm nhắc (8:00 trước 2 ngày và 1 ngày)';
  return 'Nhắc lúc 8:00 ngày ' + fut.map(r => `${p2(r.at.getDate())}/${p2(r.at.getMonth() + 1)}`).join(' và ');
}
function drawDay() {
  const s = calSel, [y, m, d] = parts(s), [ld, lm, ly, leap] = Lunar.solar2lunar(d, m, y, 7);
  $('dayTitle').textContent = `${WD[wdOf(s)]}, ${dmy(s)}`;
  $('dayLunar').textContent = `Âm lịch: ngày ${ld} tháng ${lm}${leap ? ' (nhuận)' : ''} năm ${Lunar.canChiYear(ly)}`;
  // Vietnam first, then short festivals before long seasons
  const evs = (dayIdx[s] || []).slice().sort((a, b) => (b[0] === 'VN') - (a[0] === 'VN') || spanDays(a) - spanDays(b));
  dayEvs = evs;
  $('dayArt').hidden = !evs.length;
  if (evs.length) $('dayArt').style.backgroundImage = PDArt.forEvent(evs[0]);
  $('dayEvents').innerHTML = evs.length ? evs.map((e, i) => `<button class="evrow" data-i="${i}"><span class="thumb" style="background-image:${PDArt.forEvent(e)};--cc:${esc(calShow[e[0]])}"></span><div><b>${esc(e[1])}</b><span>${esc(CNAME[e[0]] || e[0])}, ${rangeTxt(e)}${e[4] ? '. ' + esc(e[4]) : ''}</span></div></button>`).join('')
    : `<div class="note">Không có ngày lễ của các nước đang hiện. Chọn thêm nước ở mục Lễ hội 30 nước.</div>`;
  if (dict && dict.btn === $('noteMic')) dictStop();
  $('noteTx').value = notes[s] || '';
  noteCount();
  $('noteDel').style.display = notes[s] ? '' : 'none';
  $('noteInfo').textContent = reminderInfo(s);
}
let dayEvs = [];
$('dayEvents').onclick = e => { const b = e.target.closest('[data-i]'); if (b && dayEvs[+b.dataset.i]) openFest(dayEvs[+b.dataset.i]); };
function noteCount() { $('noteCnt').textContent = $('noteTx').value.length + '/500'; }
$('noteTx').oninput = noteCount;
const nid = (s, k) => +s.replace(/-/g, '') * 10 + k;   // e.g. 2027011502 = 2 days before 15/01/2027
async function scheduleNote(s, text) {
  if (!LN) return 0;
  try { await withTimeout(LN.cancel({notifications: [{id: nid(s, 1)}, {id: nid(s, 2)}]}), 4000); } catch (e) {}
  if (!text) return 0;
  try {
    let p = await LN.checkPermissions();
    if (p.display !== 'granted') { p = await LN.requestPermissions(); if (p.display !== 'granted') { toast('Bạn chưa cho phép thông báo nên app không nhắc được. Bật trong Cài đặt → Ứng dụng → Phiên Dịch → Thông báo.', true); return 0; } }
    const list = reminderTimes(s).filter(r => r.at.getTime() > Date.now() + 30000).map(r => ({
      id: nid(s, r.k),
      title: (r.k === 2 ? 'Còn 2 ngày · ' : 'Ngày mai · ') + WD[wdOf(s)] + ' ' + dmy(s),
      body: text.length > 240 ? text.slice(0, 237) + '…' : text,
      schedule: {at: r.at, allowWhileIdle: true},
      isExactNotification: false
    }));
    if (list.length) await withTimeout(LN.schedule({notifications: list}), 8000);
    return list.length;
  } catch (e) { toast('Không đặt được nhắc nhở: ' + ((e && e.message) || e), true); return 0; }
}
$('noteSave').onclick = async () => {
  const s = calSel, text = $('noteTx').value.trim().slice(0, 500);
  if (text) notes[s] = text; else delete notes[s];
  W('notes', notes);
  const n = await scheduleNote(s, text);
  drawCal();
  toast(!text ? 'Đã xoá ghi chú' : n ? 'Đã lưu ghi chú, sẽ nhắc ' + n + ' lần' : 'Đã lưu ghi chú');
};
$('noteDel').onclick = async () => { delete notes[calSel]; W('notes', notes); await scheduleNote(calSel, ''); drawCal(); toast('Đã xoá ghi chú'); };
function drawUpcoming(id = 'upcoming') {
  const t = todayIso();
  const list = Object.keys(notes).filter(d => d >= t).sort().slice(0, 20);
  $(id).innerHTML = list.length ? list.map(d => `<button class="hrow" data-d="${d}"><div><b>${WD[wdOf(d)]}, ${dmy(d)}</b><span>${esc(notes[d].length > 90 ? notes[d].slice(0, 90) + '…' : notes[d])}</span></div></button>`).join('')
    : '<div class="empty">Chưa có ghi chú nào. Chọn một ngày trên lịch để ghi chú.</div>';
}
$('upcoming').onclick = $('vnUpcoming').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; calSel = b.dataset.d; calMonth = calSel.slice(0, 7); show('cal'); };

/* ---------- holidays of 30 countries ---------- */
let hYear = 'next';
$('hCountry').innerHTML = HOL.countries.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
$('hCountry').value = S('hCountry') || 'VN';
$('hCountry').onchange = () => { W('hCountry', $('hCountry').value); drawHol(); };
const saveShow = () => { W('calShow', calShow); buildDayIndex(); };
$('hShow').onchange = () => {
  const c = $('hCountry').value;
  if ($('hShow').checked) calShow[c] = calShow[c] || SWATCH.find(x => !Object.values(calShow).includes(x)) || SWATCH[0];
  else delete calShow[c];
  saveShow(); drawHol();
};
$('hSw').onclick = e => { const b = e.target.closest('.sw'); if (!b) return; calShow[$('hCountry').value] = b.dataset.c; saveShow(); drawHol(); };
$('hYears').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; hYear = b.dataset.y; drawHol(); };
$('hShown').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; $('hCountry').value = b.dataset.c; drawHol(); };
let holShown = [];
$('hList').onclick = e => { const b = e.target.closest('[data-i]'); if (b && holShown[+b.dataset.i]) openFest(holShown[+b.dataset.i]); };
const daysTo = s => Math.round((new Date(...parts(s).map((v, i) => i === 1 ? v - 1 : v)) - new Date(...parts(todayIso()).map((v, i) => i === 1 ? v - 1 : v))) / 864e5);
// festival page: picture, dates, countdown, lunar date, note
let festEv = null;
function openFest(e) {
  festEv = e;
  const t = todayIso(), k = daysTo(e[2]), [y, m, d] = parts(e[2]), [ld, lm, ly, leap] = Lunar.solar2lunar(d, m, y, 7);
  $('fHero').style.backgroundImage = PDArt.forEvent(e);
  $('fCountry').innerHTML = `<i style="background:${esc(calShow[e[0]] || flagAcc(e[0]))}"></i>${esc(CNAME[e[0]] || e[0])}`;
  $('fTitle').textContent = e[1];
  $('fCount').textContent = e[3] < t ? 'Đã qua' : e[2] <= t ? 'Đang diễn ra' : k === 1 ? 'Ngày mai' : 'Còn ' + k + ' ngày';
  $('fWhen').textContent = e[2] === e[3] ? `${WD[wdOf(e[2])]}, ${dmy(e[2])}` : `Từ ${WD[wdOf(e[2])].toLowerCase()} ${dmy(e[2])} đến ${WD[wdOf(e[3])].toLowerCase()} ${dmy(e[3])}, ${spanDays(e)} ngày`;
  $('fLunar').textContent = `Âm lịch ngày bắt đầu: ${ld}/${lm}${leap ? ' nhuận' : ''} năm ${Lunar.canChiYear(ly)}`;
  $('fNote').textContent = e[4] || '';
  $('fNote').hidden = !e[4];
  drawStory(e);
  $('fest').hidden = false;
  $('fest').querySelector('.sheet-card').scrollTop = 0;
}
// story under the festival: origin, today (with this country's own note), meaning, a greeting to say aloud, related festivals
const STORY = window.PD_STORY || null;
const flagAcc = cc => (PDArt.FLAG[cc] || ['#9d6f0c']).find(c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) < 200; }) || '#9d6f0c';
let keyIdx = null, festGreet = null, festRel = [];
function evsOfKey(k) {
  if (!keyIdx) { keyIdx = {}; for (const ev of HOL.ev) { const s = STORY.keyOf(ev[0], ev[1]); if (s) (keyIdx[s] = keyIdx[s] || []).push(ev); } }
  return keyIdx[k] || [];
}
function pickEv(k, cc) {   // the next one; same country first, then Vietnam
  const t = todayIso(), all = evsOfKey(k).slice().sort((a, b) => a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0);
  const up = all.filter(x => x[3] >= t), pool = up.length ? up : all.slice().reverse();
  return pool.find(x => x[0] === cc) || pool.find(x => x[0] === 'VN') || pool[0];
}
function drawStory(e) {
  const box = $('fStory'), f = STORY && STORY.find(e[0], e[1]);
  festGreet = null; festRel = [];
  if (!f || !f.s) { box.hidden = true; box.innerHTML = ''; return; }
  const s = f.s, P = t => `<p>${esc(t)}</p>`, cc = e[0];
  box.style.setProperty('--fc', flagAcc(cc));
  let h = `<h3 class="st-h">Câu chuyện</h3><div class="tl"><div class="tl-i"><b class="lb">Nguồn gốc</b>${P(s.o)}</div><div class="tl-i"><b class="lb">Ngày nay</b>${P(s.n)}`;
  if (f.note) h += `<div class="here" style="--cc:${flagAcc(cc)}"><b class="lb">Ở ${esc(CNAME[cc] || cc)}</b>${P(f.note)}</div>`;
  h += `</div></div><div class="st-b mean"><b class="lb">Ý nghĩa</b>${P(s.y)}</div>`;
  if (s.c) h += `<div class="st-b tip"><b class="lb">Nên biết</b>${P(s.c)}</div>`;
  const g = STORY.greet(s, cc), gl = g && byC(g.lang);
  if (g && gl) {
    festGreet = {text: g.text, lang: gl};
    h += `<div class="card lang greet" style="--lc:${lc(gl.c)}"><div class="lg"><span class="lbadge">${LBADGE[gl.c] || gl.c.toUpperCase()}</span>Câu chúc bằng ${esc(gl.n.replace(/^Tiếng /, 'tiếng '))}</div><div class="tx">${esc(g.text)}</div>${g.roman ? `<div class="ro"><b>Phiên âm:</b> ${esc(g.roman)}</div>` : ''}<div class="acts"><button class="ic play" data-id="fgreet" aria-label="Đọc to câu chúc">${SPK}</button><button class="ic cp" aria-label="Sao chép câu chúc">${CPY}</button></div></div>`;
  }
  if (s.k || (s.rel && s.rel.length)) {
    h += `<h3 class="st-h">Kết nối văn hóa</h3>`;
    if (s.k) h += `<p style="margin:0">${esc(s.k)}</p>`;
    const t = todayIso(), seen = new Set([e.join('|')]);
    festRel = (s.rel || []).map(k => pickEv(k, cc)).filter(x => x && !seen.has(x.join('|')) && seen.add(x.join('|'))).slice(0, 4);
    if (festRel.length) h += `<div class="rel">` + festRel.map((x, i) => {
      const n = daysTo(x[2]), soon = x[3] < t ? '' : x[2] <= t ? 'đang diễn ra' : n <= 60 ? (n === 1 ? 'ngày mai' : 'còn ' + n + ' ngày') : '';
      return `<button class="hrow" data-r="${i}"><span class="thumb" style="background-image:${PDArt.forEvent(x)};--cc:${esc(calShow[x[0]] || flagAcc(x[0]))}"></span><span style="min-width:0"><b>${esc(x[1])}</b><span>${esc(CNAME[x[0]] || x[0])}, <span class="when">${dmy(x[2])}</span>${soon ? `<span class="soon">${soon}</span>` : ''}</span></span></button>`;
    }).join('') + `</div>`;
  }
  box.innerHTML = h; box.hidden = false;
}
$('fStory').onclick = ev => {
  const r = ev.target.closest('[data-r]'); if (r && festRel[+r.dataset.r]) { openFest(festRel[+r.dataset.r]); return; }
  const b = ev.target.closest('.ic'); if (!b || !festGreet) return;
  if (b.classList.contains('play')) speak(festGreet.text, festGreet.lang, 'fgreet');
  else navigator.clipboard.writeText(festGreet.text).then(() => toast('Đã chép câu chúc')).catch(() => toast('Không chép được.', true));
};
const closeFest = () => { $('fest').hidden = true; };
$('fest').onclick = e => { if (e.target.closest('[data-close]')) closeFest(); };
$('fCal').onclick = () => { const e = festEv; closeFest(); calSel = e[2] < todayIso() ? todayIso() : e[2]; calMonth = calSel.slice(0, 7); show('cal'); };
$('fNoteBtn').onclick = () => { const e = festEv; closeFest(); calSel = e[2] < todayIso() ? todayIso() : e[2]; calMonth = calSel.slice(0, 7); show('cal'); setTimeout(() => { $('noteTx').scrollIntoView({block: 'center'}); $('noteTx').focus(); }, 300); };
window.__openFest = openFest;
function drawHol() {
  const c = $('hCountry').value, col = calShow[c], t = todayIso();
  $('hShow').checked = !!col;
  $('hSw').innerHTML = SWATCH.map(x => `<button class="sw" data-c="${x}" style="background:${x}" aria-pressed="${col === x}" aria-label="Chọn màu"></button>`).join('');
  $('hYears').innerHTML = [['next', 'Sắp tới'], ['2027', '2027'], ['2028', '2028'], ['2029', '2029'], ['2030', '2030'], ['all', 'Tất cả']].map(([k, n]) => `<button class="chip" data-y="${k}" aria-pressed="${k === hYear}">${n}</button>`).join('');
  const list = HOL.ev.filter(e => e[0] === c && (hYear === 'all' || (hYear === 'next' ? e[3] >= t : (e[2].startsWith(hYear) || e[3].startsWith(hYear)))));
  const shown = hYear === 'next' ? list.slice(0, 40) : list;
  holShown = shown;
  $('hList').innerHTML = shown.map((e, i) => { const k = daysTo(e[2]); return `<button class="hrow${e[3] < t ? ' past' : ''}" data-i="${i}" data-d="${e[2]}"><span class="thumb" style="background-image:${PDArt.forEvent(e)};--cc:${esc(col || 'transparent')}"></span><div><b>${esc(e[1])}</b><span class="when">${WD[wdOf(e[2])]} ${rangeTxt(e)}${e[2] !== e[3] ? ', ' + spanDays(e) + ' ngày' : ''}${k > 0 && k <= 30 ? `<span class="soon">còn ${k} ngày</span>` : e[2] <= t && e[3] >= t ? '<span class="soon">đang diễn ra</span>' : ''}</span>${e[4] ? `<span class="hn">${esc(e[4])}</span>` : ''}</div></button>`; }).join('')
    || '<div class="empty">Không có sự kiện trong khoảng này.</div>';
  $('hCount').textContent = list.length + ' sự kiện' + (hYear === 'next' && list.length > 40 ? ', hiện 40 sự kiện gần nhất' : '');
  $('hShown').innerHTML = Object.keys(calShow).length ? Object.entries(calShow).map(([cc, cl]) => `<button class="tag" data-c="${cc}"><i style="background:${esc(cl)}"></i>${esc(CNAME[cc] || cc)}</button>`).join('') : '<span class="note">Chưa chọn nước nào.</span>';
}

/* ---------- navigation: 5 tabs; history sits under Dịch, holidays under Lịch ---------- */
let phShown = false;
const NAVOF = {hi: 'tr', hol: 'cal'};
function show(v) {
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  const nv = NAVOF[v] || v;
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === nv));
  if (v === 'ph' && !phShown) { phShown = true; drawPh(); }
  if (v === 'cal') drawCal();
  if (v === 'hol') drawHol();
  if (v === 'wk') showWork(wkTab); else stopClockTick();
  document.querySelector('main').scrollTop = 0;
}
window.__show = show;
$('nav').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); };
document.querySelectorAll('.calseg').forEach(el => { el.onclick = e => { const b = e.target.closest('[data-go]'); if (b) show(b.dataset.go); }; });
$('histBtn').onclick = () => show('hi');
$('histBack').onclick = () => show('tr');

/* ---------- dictation into a text box (Google speech, Vietnamese) ---------- */
let dict = null, dGen = 0;
function dictStop() { const d = dict; if (!d) return; d.stopReq = true; stopMicNow(); setTimeout(() => { if (!d.done) d.finish(); }, 3500); }
async function dictate(btn, field, sayFn, limit) {
  if (dict) { const same = dict.btn === btn; dictStop(); if (same) return; await pause(500); }
  if (listening) { resetMic(''); await pause(400); }
  if (!SR) { sayFn('Micro chỉ dùng được trong app Android.', true); return; }
  try {
    const a = await withTimeout(SR.available(), 4000);
    if (!a || !a.available) { sayFn('Máy chưa có dịch vụ nhận giọng nói (cần app Google).', true); return; }
    let p = await SR.checkPermissions();
    if (p.speechRecognition !== 'granted') { p = await SR.requestPermissions(); if (p.speechRecognition !== 'granted') { sayFn('Bạn chưa cho phép dùng micro.', true); return; } }
  } catch (e) { sayFn('Lỗi micro: ' + ((e && e.message) || e), true); return; }
  stopSpeak();
  const g = ++dGen, t0 = Date.now(), deadline = t0 + 60000;
  const start = field.value.replace(/\s+$/, '');
  let got = '';
  const d = dict = {g, btn, stopReq: false, done: false};
  btn.classList.add('live'); btn.setAttribute('aria-label', 'Dừng ghi');
  const tick = setInterval(() => { if (!d.done && !d.stopReq) sayFn('Đang nghe, còn ' + Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + ' giây. Nói xong bấm micro để dừng.'); }, 500);
  d.finish = (msg, err) => {
    if (d.done) return; d.done = true; clearInterval(tick);
    btn.classList.remove('live'); btn.setAttribute('aria-label', 'Nói để ghi chú');
    if (dict === d) dict = null;
    sayFn(msg || (got ? 'Đã ghi xong. Sửa lại nếu cần rồi bấm lưu.' : 'Không nghe rõ, bấm micro nói lại.'), err);
  };
  sayFn('Đang nghe…');
  let busyTries = 0;
  while (!d.done && !d.stopReq && Date.now() < deadline) {
    try {
      const r = await SR.start({language: VI.t, partialResults: false, popup: false, maxResults: 1});
      if (d.done) return;
      const t = (r && r.matches && r.matches[0]) || '';
      if (t) {
        got += (got ? ' ' : '') + t;
        const v = (start ? start + '\n' : '') + got;
        field.value = v.slice(0, limit); field.dispatchEvent(new Event('input'));
        if (v.length >= limit) { d.finish('Đã đủ ' + limit + ' ký tự, phần nói thêm không ghi được.', true); return; }
      }
    } catch (e) {
      if (d.done) return;
      const m = (e && e.message) || String(e);
      const silent = m === 'No match' || m === 'No speech input';
      if (m === 'RecognitionService busy' && busyTries++ < 3 && !d.stopReq) { await pause(600); continue; }
      if (silent && !got && !d.stopReq && Date.now() < t0 + 20000) { await pause(150); continue; }   // still waiting for the first words
      if (!silent && !d.stopReq) { d.finish(MICERR[m] || ('Lỗi micro: ' + m), true); return; }
      break;   // quiet after speaking: done
    }
    await pause(150);
  }
  d.finish();
}
$('noteMic').onclick = () => dictate($('noteMic'), $('noteTx'), (t, err) => { $('noteInfo').textContent = t; $('noteInfo').className = err ? 'err' : ''; }, 500);

/* ---------- work tab ---------- */
let wkTab = S('wkTab') || 'scan';
function showWork(t) {
  wkTab = t; W('wkTab', t);
  for (const k of ['scan', 'clock', 'voice']) $('wk-' + k).hidden = k !== t;
  document.querySelectorAll('#wkSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === t));
  if (t === 'clock') { drawWc(); drawPlan(); startClockTick(); } else stopClockTick();
  if (t === 'voice') { vnInfo(); drawUpcoming('vnUpcoming'); }
}
$('wkSeg').onclick = e => { const b = e.target.closest('[data-w]'); if (b) showWork(b.dataset.w); };

/* voice notes */
const vnSay = (t, err) => { $('vnStatus').textContent = t; $('vnStatus').className = 'note' + (err ? ' err' : ''); };
$('vnDate').value = todayIso(); $('vnDate').min = todayIso(); $('vnDate').max = '2030-12-31';
const vnRoom = () => { const ex = notes[$('vnDate').value]; return 500 - (ex ? ex.length + 1 : 0); };
function vnInfo() {
  const ex = notes[$('vnDate').value];
  $('vnInfo').textContent = ex ? 'Ngày này đã có ghi chú, lời mới sẽ thêm vào cuối.' : '';
  $('vnCnt').textContent = $('vnText').value.length + '/' + Math.max(0, vnRoom());
  $('vnCnt').className = $('vnText').value.length > vnRoom() ? 'err' : '';
}
$('vnText').oninput = vnInfo; $('vnDate').onchange = vnInfo;
$('vnMic').onclick = () => dictate($('vnMic'), $('vnText'), vnSay, 500);
$('vnClr').onclick = () => { $('vnText').value = ''; vnInfo(); vnSay('Bấm micro rồi nói. Nói xong bấm lại để dừng.'); };
async function addToNote(d, text) {   // adds a line to a day's note; returns false when it would pass 500 characters
  const next = notes[d] ? notes[d] + '\n' + text : text;
  if (next.length > 500) return false;
  notes[d] = next; W('notes', notes);
  const n = await scheduleNote(d, next);
  toast('Đã lưu vào lịch ngày ' + dmy(d) + (n ? ', sẽ nhắc ' + n + ' lần' : ''));
  return true;
}
$('vnSave').onclick = async () => {
  const d = $('vnDate').value, t = $('vnText').value.trim();
  if (!t) { vnSay('Chưa có nội dung để lưu.', true); return; }
  if (!d || d < todayIso() || d > '2030-12-31') { vnSay('Chọn một ngày từ hôm nay đến hết năm 2030.', true); return; }
  if (dict && dict.btn === $('vnMic')) dictStop();
  if (!(await addToNote(d, t))) { vnSay('Ghi chú ngày này sẽ quá 500 ký tự (còn ' + Math.max(0, vnRoom()) + ' ký tự). Rút gọn bớt rồi lưu.', true); return; }
  $('vnText').value = ''; vnInfo(); drawUpcoming('vnUpcoming');
  vnSay('Đã lưu. Bấm micro để ghi tiếp.');
};

/* world clock and meeting planner */
const CK = window.PDClock;
const HOME = CK.homeZone();
const homeCity = CK.CITIES.find(c => c[2] === HOME);
const homeName = homeCity ? homeCity[1] : HOME.split('/').pop().replace(/_/g, ' ');
const cityOf = id => CK.CITIES.find(c => c[0] === id);
let wcSel = (S('wc') || ['bj', 'tyo', 'sel', 'lon', 'nyc']).filter(cityOf);
let clockT = null;
function startClockTick() { stopClockTick(); clockT = setInterval(drawWc, 15000); }
function stopClockTick() { clearInterval(clockT); clockT = null; }
function drawWc() {
  const now = Date.now(), hp = CK.parts(now, HOME), ho = CK.offsetMin(now, HOME);
  const pill = p => { const st = CK.status(p); return `<span class="st ${st[0]}">${st[1]}</span>`; };
  const skyc = p => {   // night, dawn, day, dusk
    const h = p.h + p.mi / 60;
    const [g1, g2, sun, sx, sy] = h < 5 || h >= 21 ? ['#0b1640', '#26346e', '#f5f0c8', 22, 8] : h < 8 ? ['#ff9a6b', '#ffd59e', '#fff2a8', 8, 22] : h < 17 ? ['#4fb3ff', '#bfe6ff', '#ffe066', 20, 6] : ['#7b4bb5', '#ff8a65', '#ffd08a', 22, 22];
    return `<span class="skyc" style="background:linear-gradient(${g1},${g2})"><i style="background:${sun};left:${sx}px;top:${sy}px${h < 5 || h >= 21 ? ';box-shadow:-4px -2px 0 0 ' + g1 + ' inset' : ''}"></i></span>`;
  };
  let h = `<div class="wcrow">${skyc(hp)}<b>${esc(homeName)}</b><span class="t">${CK.hm(hp)}</span><span class="m">Giờ của bạn, ${WD[hp.wd].toLowerCase()} ${hp.d}/${hp.m} ${pill(hp)}</span></div>`;
  h += wcSel.map(id => {
    const c = cityOf(id), p = CK.parts(now, c[2]), dw = CK.dayWord(p, hp);
    return `<div class="wcrow">${skyc(p)}<b>${esc(c[1])}</b><span class="t">${CK.hm(p)}</span><span class="m">${CK.diffText(CK.offsetMin(now, c[2]) - ho)}${dw ? ', ' + dw : ''} ${pill(p)} <button class="x" data-rm="${id}">Bỏ</button></span></div>`;
  }).join('');
  $('wcList').innerHTML = h;
  $('wcAdd').innerHTML = '<option value="">Chọn thành phố…</option>' + CK.CITIES.filter(c => !wcSel.includes(c[0]) && c[2] !== HOME).map(c => `<option value="${c[0]}">${esc(c[1])}</option>`).join('');
}
$('wcList').onclick = e => { const b = e.target.closest('[data-rm]'); if (!b) return; wcSel = wcSel.filter(x => x !== b.dataset.rm); W('wc', wcSel); drawWc(); drawPlan(); };
$('wcAdd').onchange = () => { const v = $('wcAdd').value; if (!v) return; wcSel.push(v); W('wc', wcSel); drawWc(); drawPlan(); };
$('wcDate').value = todayIso(); $('wcDate').min = todayIso(); $('wcDate').max = '2030-12-31';
$('wcHome').value = homeName;
$('wcSlider').value = S('wcSlot') ?? 18;
function drawPlan() {
  const iso = $('wcDate').value || todayIso(), slot = +$('wcSlider').value, t = CK.at(iso, slot, HOME), hp = CK.parts(t, HOME);
  $('wcSlotTxt').textContent = CK.slotTxt(slot);
  const cs = wcSel.map(cityOf);
  $('wcPlan').innerHTML = cs.map(c => {
    const p = CK.parts(t, c[2]), st = CK.status(p), dw = CK.dayWord(p, hp);
    return `<div><span>${esc(c[1])}${dw ? ` <span class="note">(${dw})</span>` : ''}</span><span><span class="st ${st[0]}">${st[1]}</span> <b>${CK.hm(p)}</b></span></div>`;
  }).join('');
  const zones = [...new Set(cs.map(c => c[2]))];
  const sg = CK.suggest(iso, HOME, zones);
  $('wcSuggest').innerHTML = !zones.length ? 'Thêm thành phố ở trên để xem giờ họp hợp.'
    : sg.all ? `<b>Giờ hợp cho tất cả</b> (giờ của bạn): ${sg.ranges.join(', ')}`
    : sg.count ? `Không có giờ nào mọi nơi đều trong giờ làm việc. Hợp nhiều nơi nhất (${sg.count}/${sg.total}): ${sg.ranges.join(', ')}`
    : 'Ngày này mọi nơi đều nghỉ hoặc ngoài giờ làm việc.';
}
$('wcSlider').oninput = () => { W('wcSlot', +$('wcSlider').value); drawPlan(); };
$('wcDate').onchange = drawPlan;
$('wcToCal').onclick = async () => {
  const iso = $('wcDate').value || todayIso(), slot = +$('wcSlider').value, t = CK.at(iso, slot, HOME);
  const hp = CK.parts(t, HOME);
  const others = wcSel.map(cityOf).map(c => { const p = CK.parts(t, c[2]), dw = CK.dayWord(p, hp); return c[1] + ' ' + CK.hm(p) + (dw ? ' ' + dw : ''); });
  const line = 'Họp lúc ' + CK.slotTxt(slot) + (others.length ? ' (' + others.join(', ') + ')' : '');
  if (!(await addToNote(iso, line))) toast('Ghi chú ngày ' + dmy(iso) + ' đã gần đủ 500 ký tự, không thêm được.', true);
};
window.__wc = {drawWc, drawPlan, CK, HOME};

/* scan text with the camera (ML Kit on the phone, no network) */
const CAM = native ? (window.capacitorCamera && window.capacitorCamera.Camera) || null : null;
const OCR = native && CX && CX.registerPlugin ? CX.registerPlugin('Ocr') : null;
window.__ocr = OCR;
const SCRIPTN = {zh: 'chữ Trung', ja: 'chữ Nhật', ko: 'chữ Hàn', latin: 'chữ Latin'};
$('ocrScript').value = S('ocrScript') || 'auto';
$('ocrScript').onchange = () => W('ocrScript', $('ocrScript').value);
$('ocrTrLang').innerHTML = ALL.map(l => `<option value="${l.c}">Sang ${l.n}</option>`).join('');
$('ocrTrLang').value = S('ocrTr') || 'vi';
$('ocrTrLang').onchange = () => { W('ocrTr', $('ocrTrLang').value); if (scrOn && SCR) SCR.start({tl: byC($('ocrTrLang').value).g}).catch(() => {}); };
/* the screen translation bubble: floats over every app; a tap translates the whole screen in place */
const SCR = native && CX && CX.registerPlugin ? CX.registerPlugin('Screen') : null;
let scrOn = false;
const scrSay = t => { $('scrNote').textContent = t; };
let scrSt = {};
// what to say when the phone keeps the bubble hidden (the service compares the screen under the bubble with the bubble)
function scrHiddenNote() {
  const mi = scrSt.xiaomi;
  if (scrSt.hidden && scrSt.hiddenInApp) return 'Máy đang giấu bong bóng, ngay cả khi đang mở Phiên Dịch: quyền hiển thị trên ứng dụng khác thật ra chưa được bật (xem dòng "quyền vẽ" bên dưới). Vào Cài đặt → Quyền riêng tư → Quyền đặc biệt → Hiển thị trên ứng dụng khác → Phiên Dịch → bật.' + (mi ? ' Rồi bấm "Mở trang quyền của Phiên Dịch", chọn "Hiển thị cửa sổ bật lên khi đang chạy trong nền" → Luôn cho phép.' : '') + ' Xong thì bấm Tắt rồi Bật lại bong bóng.';
  return mi
    ? 'Lần soi gần nhất, máy Xiaomi giấu bong bóng khi bạn ra ngoài Phiên Dịch. Bấm "Mở trang quyền của Phiên Dịch", chọn "Hiển thị cửa sổ bật lên khi đang chạy trong nền" → Luôn cho phép (có mục "Hiển thị cửa sổ bật lên" thì bật luôn). Xong thì bấm Tắt rồi Bật lại bong bóng.'
    : 'Lần soi gần nhất, máy giấu bong bóng khi bạn ra ngoài Phiên Dịch. Bấm "Mở trang quyền của Phiên Dịch", bật các quyền cửa sổ nổi / hiển thị trên ứng dụng khác / bật lên khi chạy nền, rồi Tắt và Bật lại. (Trang Cài đặt của máy luôn tự giấu bong bóng, chỗ đó là bình thường.)';
}
const A11Y_STEPS = 'Trong trang Trợ năng vừa mở, chọn "Bong bóng dịch màn hình (Phiên Dịch)" (có máy để trong mục "Ứng dụng đã tải xuống") → bật → Cho phép. Nếu máy báo "cài đặt bị hạn chế" hoặc công tắc bị mờ: bấm "Mở thông tin app" bên dưới, bấm dấu ⋮ ở góc trên → "Cho phép cài đặt bị hạn chế", rồi bật lại. Bật xong quay về đây, bong bóng tự hiện.';
async function scrRefresh(keepNote) {
  if (!SCR) { $('scrBtn').disabled = true; ['scrPerm', 'scrKeep', 'scrInfo', 'scrRec'].forEach(i => { $(i).hidden = true; }); scrSay('Chỉ dùng được trong app Android.'); return; }
  try { scrSt = await SCR.status(); } catch (e) { scrSt = {}; }
  scrOn = !!scrSt.running;
  const viaA11y = !!scrSt.a11yOn;
  $('scrBtn').textContent = scrOn ? 'Tắt bong bóng dịch' : 'Bật bong bóng dịch';
  $('scrBtn').className = 'btn ' + (scrOn ? 'btns' : 'btnj');
  $('scrInfo').hidden = !scrSt.a11yOk || !!scrSt.a11y;
  $('scrRec').hidden = !scrSt.a11yOk || scrOn;
  $('scrPerm').hidden = !!scrSt.a11yOk && !scrSt.rec;
  // the last steps, so a screenshot of this panel shows where it stopped
  const hid = scrOn && (scrSt.hidden || (!viaA11y && scrSt.hiddenOutside));
  $('scrTrace').hidden = !scrSt.trace || (scrOn && !hid);
  $('scrTrace').textContent = scrSt.trace ? 'Các bước vừa rồi (' + (scrSt.phone || '') + '):\n' + scrSt.trace : '';
  if (keepNote) return;
  if (hid) scrSay(scrHiddenNote());
  else if (scrOn) scrSay('Bong bóng đang bật' + (viaA11y ? ' (dùng Trợ năng, không cần ghi màn hình)' : '') + ', dịch sang ' + byC($('ocrTrLang').value).n + '. Thoát ra app hay game nào bong bóng cũng nổi trên màn hình: chạm để dịch, chạm lại hoặc chạm chỗ trống để thu về, kéo để dời chỗ. Muốn tắt thì vào đây bấm Tắt.' + (scrSt.battery === false ? ' Nên bấm "Giữ bong bóng chạy nền" để máy không tự tắt nó khi tiết kiệm pin.' : ''));
  else if (scrSt.err) scrSay('Chưa bật được: ' + scrSt.err + '.' + (scrSt.a11yOk ? ' Thử bấm Bật lại, hoặc dùng cách cũ (quyền ghi màn hình) bên dưới.' : ' Bấm "Mở trang quyền của Phiên Dịch", bật quyền cửa sổ nổi / hiển thị trên ứng dụng khác, rồi bấm Bật lại.'));
  else if (scrSt.a11yOk && scrSt.a11y) scrSay('Trợ năng của Phiên Dịch đã bật. Bấm Bật bong bóng dịch là bong bóng hiện ngay, không cần ghi màn hình.');
  else if (scrSt.a11yOk) scrSay('Bấm Bật bong bóng dịch. Lần đầu máy mở trang Trợ năng để bạn bật "Bong bóng dịch màn hình (Phiên Dịch)" một lần; sau đó không phải ghi màn hình, không còn viên đỏ. Phiên Dịch chỉ chụp màn hình lúc bạn chạm bong bóng.');
  else if (scrSt.overlay === false) scrSay('Cần quyền "Hiển thị trên ứng dụng khác" (iQOO/vivo gọi là "Cửa sổ nổi"). Bấm Bật bong bóng dịch để mở cài đặt, bật quyền cho Phiên Dịch rồi quay lại bấm lần nữa.');
  else scrSay('Đã có quyền hiển thị trên ứng dụng khác. Bấm Bật bong bóng dịch; khi máy hỏi ghi màn hình, chọn "Toàn màn hình" rồi bấm Bắt đầu.');
}
$('scrPerm').onclick = () => { if (SCR) SCR.openSettings().catch(() => {}); };
$('scrInfo').onclick = () => { if (SCR) SCR.openAppInfo().catch(() => {}); };
$('scrRec').onclick = () => scrStart('rec');
$('scrKeep').onclick = async () => {
  if (!SCR) return;
  try {
    const r = await SCR.keepAlive();
    const d = r && r.did;
    if (d === 'asked') scrSay('Bấm "Cho phép" để Phiên Dịch được chạy nền mà không bị tiết kiệm pin tắt.' + (scrSt.xiaomi ? ' Trên Xiaomi nên bật thêm Tự khởi chạy: bấm nút này lần nữa sau khi cho phép.' : ''));
    else if (d === 'autostart') scrSay('Trong trang vừa mở, bật Phiên Dịch (Tự khởi chạy). Thêm nữa: Cài đặt → Ứng dụng → Phiên Dịch → Tiết kiệm pin → Không hạn chế.');
    else scrSay('Trong trang vừa mở, vào Pin (hoặc Tiết kiệm pin) → Không hạn chế, rồi quay lại.');
  } catch (e) { scrSay('Chưa mở được trang pin: ' + ((e && e.message) || e)); }
};
async function scrStart(mode) {
  if (!SCR) return;
  scrSay(mode === 'rec' ? 'Đang bật… nếu máy hỏi ghi màn hình, chọn "Toàn màn hình" rồi bấm Bắt đầu.' : 'Đang bật…');
  const slow = setTimeout(() => scrSay('Máy chưa trả lời. Nếu không thấy hộp hỏi ghi màn hình, bấm "Mở trang quyền" và kiểm tra quyền Cửa sổ nổi, rồi bấm Bật lại.'), 15000);
  try {
    const r = await SCR.start({tl: byC($('ocrTrLang').value).g, mode});
    clearTimeout(slow);
    if (r && r.needs === 'a11y') { await scrRefresh(true); scrSay(A11Y_STEPS); return; }
    if (r && r.needs === 'overlay') { await scrRefresh(true); scrSay('Máy báo Phiên Dịch chưa được hiển thị trên ứng dụng khác. Trong trang vừa mở, tìm Phiên Dịch và bật, rồi quay lại bấm Bật. Nếu công tắc đã bật sẵn mà máy vẫn báo chưa, cứ bấm Bật lần nữa: app sẽ thử luôn và tự soi xem bong bóng có hiện không.'); return; }
    if (r && r.needs === 'popup') { await scrRefresh(true); scrSay('Xiaomi có thêm một công tắc riêng. Trong trang vừa mở, chọn "Hiển thị cửa sổ bật lên khi đang chạy trong nền" → Luôn cho phép (có mục "Hiển thị cửa sổ bật lên" thì bật luôn). Rồi quay lại bấm Bật bong bóng dịch.'); return; }
    if (r && r.needs === 'capture') { await scrRefresh(true); scrSay('Cần bấm "Bắt đầu" (cho phép ghi màn hình) thì bong bóng mới thấy được chữ để dịch. Bấm nút để thử lại.'); return; }
    // wait for the bubble to come up, then for it to see whether it really shows
    for (let i = 0; i < 10; i++) { await pause(400); await scrRefresh(true); if (scrOn || scrSt.err) break; }
    for (let i = 0; scrOn && i < 20 && !scrSt.shown && !scrSt.hidden; i++) { await pause(500); await scrRefresh(true); }
    await scrRefresh();
    if (!scrOn && !scrSt.err) scrSay('Bong bóng chưa hiện. Chụp màn hình phần này gửi mình để xem các bước bên dưới.');
  } catch (e) { clearTimeout(slow); await scrRefresh(true); scrSay('Chưa bật được: ' + ((e && e.message) || e)); }
}
$('scrBtn').onclick = async () => {
  if (!SCR) return;
  if (scrOn) {
    const wasA11y = scrSt.a11yOn;
    await SCR.stop().catch(() => {});
    setTimeout(async () => { await scrRefresh(); if (wasA11y) scrSay('Đã cất bong bóng. Trợ năng của Phiên Dịch vẫn bật nhưng không làm gì khi bong bóng tắt; muốn tắt hẳn thì vào Cài đặt → Trợ năng.'); }, 400);
    return;
  }
  scrStart('auto');
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) scrRefresh(); });
scrRefresh();
window.__screenStart = (tl, mode) => SCR ? SCR.start({tl, mode: mode || 'rec'}).then(r => { setTimeout(scrRefresh, 800); return r; }) : Promise.resolve({ok: false});
window.__screenStop = () => SCR ? SCR.stop().then(() => { setTimeout(scrRefresh, 400); return true; }) : Promise.resolve(false);
const ocrSay = (t, err) => { $('ocrStatus').textContent = t; $('ocrStatus').className = 'note' + (err ? ' err' : ''); };
function fillCard(c) {
  $('ocrCard').hidden = !c.isCard;
  if (!c.isCard) return;
  $('cName').value = c.name; $('cCompany').value = c.company; $('cTitle').value = c.title;
  $('cPhone').value = c.phones[0] || ''; $('cEmail').value = c.email; $('cWeb').value = c.web;
}
let ocrScan = null, ocrTok = 0, picMode = 'tr';
// shows the photo; resolves when the picture is ready to be drawn on
function showPhoto(src) {
  const img = $('ocrImg');
  $('ocrPicBox').hidden = false; $('ocrPic').hidden = true; $('ocrPicBar').hidden = true; img.hidden = false;
  return new Promise(res => { img.onload = () => res(true); img.onerror = () => res(false); img.src = src; });
}
async function readImage(path, src) {
  const tok = ++ocrTok;
  ocrScan = null;
  ocrSay('Đang đọc chữ trong ảnh…');
  $('ocrOut').innerHTML = '';
  const shown = src ? showPhoto(src) : null;
  try {
    const r = await withTimeout(OCR.recognize({path, script: $('ocrScript').value}), 40000);
    const text = ((r && r.text) || '').trim();
    $('ocrText').value = text;
    if (!text) { $('ocrCard').hidden = true; ocrSay('Không thấy chữ nào. Chụp gần hơn, đủ sáng và giữ máy thẳng.', true); return r; }
    ocrScan = r;
    ocrSay('Đọc được ' + r.lines.length + ' dòng' + (SCRIPTN[r.script] ? ' ' + SCRIPTN[r.script] : '') + '. Đang dịch, bạn vẫn sửa được chữ rồi bấm Dịch lại.');
    fillCard(PDCard.parse(r.lines));
    if (shown) await shown;
    if (tok === ocrTok) ocrTranslate();   // translate right away, on the photo and as text
    return r;
  } catch (e) { ocrSay('Không đọc được chữ: ' + ((e && e.message) || e), true); return null; }
}
window.__readImage = readImage;
window.__scanTest = (scan, src) => { ocrScan = scan; $('ocrText').value = scan.text || ''; return (src ? showPhoto(src) : Promise.resolve()).then(() => ocrTranslate()); };
async function ocrRun(source) {
  if (!CAM || !OCR) { ocrSay('Quét chữ chỉ dùng được trong app Android.', true); return; }
  if (dict) dictStop();
  let photo;
  const size = {quality: 90, targetWidth: 2400, targetHeight: 2400, correctOrientation: true, editable: 'no'};
  try {
    if (source === 'CAMERA') photo = await CAM.takePhoto({...size, saveToGallery: false});
    else { const r = await CAM.chooseFromGallery({...size, mediaType: 0, allowMultipleSelection: false, limit: 1}); photo = r && r.results && r.results[0]; }
  } catch (e) { const m = (e && e.message) || String(e); const c = /cancel/i.test(m); ocrSay(c ? 'Đã huỷ, chưa có ảnh nào.' : 'Không mở được camera hoặc thư viện ảnh: ' + m, !c); return; }
  if (!photo || !(photo.uri || photo.webPath)) { ocrSay('Đã huỷ, chưa có ảnh nào.'); return; }
  await readImage(photo.uri || photo.webPath, photo.webPath || (Cap && Cap.convertFileSrc ? Cap.convertFileSrc(photo.uri) : ''));
}
$('ocrCam').onclick = () => ocrRun('CAMERA');
$('ocrPick').onclick = () => ocrRun('PHOTOS');
$('ocrCopy').onclick = () => { const t = $('ocrText').value.trim(); if (!t) { ocrSay('Chưa có chữ để chép.', true); return; } navigator.clipboard.writeText(t).then(() => toast('Đã chép chữ')).catch(() => toast('Không chép được.', true)); };
let ocrRes = null;
// the photo with each piece of text replaced by its translation, same place, size and colour
let picStat = {state: 'none'};
window.__pic = () => picStat;
async function drawPic(l, tok) {
  const img = $('ocrImg');
  if (!ocrScan || !img.naturalWidth || !window.PDPic) return;
  const bl = PDPic.blocks(ocrScan), todo = bl.filter(b => b.letters);
  if (!todo.length) return;
  picStat = {state: 'busy'}; $('ocrPicBusy').hidden = false;
  try {
    const outs = await PDPic.translateAll(todo.map(b => b.text), async t => (await translate(t, 'auto', l.g)).text, (idx, fn) => mapLimit(idx, 2, fn));
    if (tok !== ocrTok) return;
    const norm = t => String(t || '').toLowerCase().replace(/[\s.,:;!?'"()-]/g, '');
    todo.forEach((b, i) => { b.out = outs[i]; b.same = !outs[i] || norm(outs[i]) === norm(b.text); });
    try { await withTimeout(Promise.all(['500', '600', '700'].map(w => document.fonts.load(w + " 20px 'Be Vietnam Pro'", 'aĂđ'))), 3000); } catch (e) {}
    const n = PDPic.paint($('ocrPic'), img, ocrScan, bl, l.c);
    picStat = {state: 'done', pieces: todo.length, written: n, failed: outs.filter(x => !x).length, sample: todo.slice(0, 3).map(b => b.text + ' → ' + (b.out || '?')), stroke: todo.map(b => b.stroke), dbg: todo.map(b => b.dbg)};
    if (!n) { picStat.state = 'same'; return; }
    $('ocrPicBar').hidden = false; setPicMode('tr');
  } catch (e) { picStat = {state: 'error', err: (e && e.message) || String(e)}; }
  finally { if (tok === ocrTok) $('ocrPicBusy').hidden = true; }
}
function setPicMode(m) {
  picMode = m;
  $('ocrPic').hidden = m !== 'tr'; $('ocrImg').hidden = m === 'tr';
  document.querySelectorAll('[data-pv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pv === m)));
  if (!$('picView').hidden) drawBig();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pv]'); if (b && !$('ocrPicBar').hidden) setPicMode(b.dataset.pv); });
// full screen: pinch to zoom, drag to move, double tap to zoom in or out
let pz = {s: 1, x: 0, y: 0, fit: 1}, ptrs = new Map(), pinch = null, lastTap = 0;
function drawBig() {
  const src = picMode === 'tr' ? $('ocrPic') : $('ocrImg'), c = $('picBig');
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight;
  c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h);
}
function pzApply() { $('picBig').style.transform = `translate(${pz.x}px,${pz.y}px) scale(${pz.s})`; }
function pzFit() {
  const c = $('picBig'), W = innerWidth, H = innerHeight;
  pz.fit = Math.min(W / c.width, H / c.height); pz.s = pz.fit;
  pz.x = (W - c.width * pz.s) / 2; pz.y = (H - c.height * pz.s) / 2; pzApply();
}
function pzZoom(ns, cx, cy) {
  ns = Math.max(pz.fit, Math.min(pz.fit * 6, ns));
  pz.x = cx - (cx - pz.x) * ns / pz.s; pz.y = cy - (cy - pz.y) * ns / pz.s; pz.s = ns; pzApply();
}
function openPicView() { $('picView').hidden = false; drawBig(); pzFit(); }
$('ocrZoom').onclick = openPicView;
$('ocrPic').onclick = openPicView;
$('picClose').onclick = () => { $('picView').hidden = true; };
const pv = $('picView');
pv.addEventListener('pointerdown', e => {
  if (e.target.closest('.pview-bar')) return;
  pv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = {d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: pz.s}; }
  if (ptrs.size === 1) { const t = Date.now(); if (t - lastTap < 300) pzZoom(pz.s > pz.fit * 1.5 ? pz.fit : pz.fit * 2.5, e.clientX, e.clientY); lastTap = t; }
});
pv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  const old = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 2 && pinch) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    pzZoom(pinch.s * d / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  } else if (ptrs.size === 1) { pz.x += e.clientX - old[0]; pz.y += e.clientY - old[1]; pzApply(); }
});
for (const ev of ['pointerup', 'pointercancel']) pv.addEventListener(ev, e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; });
window.__picView = {open: openPicView, zoom: pzZoom};
$('ocrTr').onclick = () => ocrTranslate();
async function ocrTranslate() {
  const text = $('ocrText').value.trim(), l = byC($('ocrTrLang').value), tok = ocrTok;
  if (!text) { ocrSay('Chưa có chữ để dịch. Chụp hoặc chọn ảnh trước.', true); return; }
  const pic = drawPic(l, tok);
  $('ocrOut').innerHTML = '<div class="skel"></div>';
  const chunks = []; let curc = '';
  for (const line of text.split('\n')) { if ((curc + '\n' + line).length > 900 && curc) { chunks.push(curc); curc = line; } else curc = curc ? curc + '\n' + line : line; }
  if (curc) chunks.push(curc);
  try {
    const parts = [];
    for (const c of chunks) parts.push(await translate(c, 'auto', l.g));
    ocrRes = {text: parts.map(x => x.text).join('\n'), roman: parts.map(x => x.roman).filter(Boolean).join(' '), lang: l};
    if (tok !== ocrTok) return;
    $('ocrOut').innerHTML = `<div class="card"><div class="lg">${esc(l.n)}</div><div class="tx" style="white-space:pre-line">${esc(ocrRes.text)}</div>${ocrRes.roman ? `<div class="ro"><b>Phiên âm:</b> ${esc(ocrRes.roman)}</div>` : ''}<div class="acts"><button class="ic play" data-id="o0" aria-label="Đọc to">${SPK}</button><button class="ic cp" aria-label="Sao chép">${CPY}</button></div></div>`;
    markPlay();
    await pic;
    if (tok === ocrTok) ocrSay(picStat.state === 'done' ? 'Đã viết bản dịch lên ảnh. Chạm vào ảnh để phóng to; bấm "Ảnh gốc" để so với chữ gốc.' : picStat.state === 'same' ? 'Chữ trong ảnh đã là ' + l.n + ', không cần dịch lên ảnh.' : 'Đã dịch. Bạn sửa chữ ở ô trên rồi bấm Dịch lại nếu cần.');
  } catch (e) { if (tok === ocrTok) { $('ocrOut').innerHTML = ''; ocrSay('Dịch chưa được. Kiểm tra mạng rồi thử lại.', true); } }
}
$('ocrOut').onclick = e => {
  const b = e.target.closest('button'); if (!b || !ocrRes) return;
  if (b.classList.contains('play')) speak(ocrRes.text, ocrRes.lang, 'o0');
  else navigator.clipboard.writeText(ocrRes.text).then(() => toast('Đã chép bản dịch')).catch(() => {});
};
$('cSave').onclick = async () => {
  if (!OCR) return;
  try {
    await OCR.addContact({name: $('cName').value.trim(), company: $('cCompany').value.trim(), title: $('cTitle').value.trim(), phone: $('cPhone').value.trim(), email: $('cEmail').value.trim(), web: $('cWeb').value.trim()});
  } catch (e) { toast('Không mở được danh bạ: ' + ((e && e.message) || e), true); }
};


/* ---------- self check ---------- */
async function diag() {
  const d = {v: window.PD_VERSION || 'dev', native, sr: !!SR, tts: !!TTS};
  try { d.srAvail = SR ? (await SR.available()).available : null; } catch (e) { d.srAvail = 'ERR ' + ((e && e.message) || e); }
  try { d.voices = TTS ? ((await TTS.getSupportedVoices()).voices || []).length : null; } catch (e) { d.voices = 'ERR ' + ((e && e.message) || e); }
  try { d.enTTS = TTS ? (await TTS.isLanguageSupported({lang: 'en-US'})).supported : null; } catch (e) { d.enTTS = 'ERR ' + ((e && e.message) || e); }
  try { if (TTS) { await withTimeout(TTS.speak({text: 'ok', lang: 'en-US', rate: 1, pitch: 1, volume: 0}), 8000); d.ttsSpeak = 'ok'; } } catch (e) { d.ttsSpeak = 'ERR ' + ((e && e.message) || e); }
  try { d.tr = (await translate('xin chào', 'vi', 'en')).text; } catch (e) { d.tr = 'ERR ' + ((e && e.message) || e); }
  console.log('PD-DIAG ' + JSON.stringify(d));
  return d;
}
function showDiag(d) {
  const ok = x => x === true || (typeof x === 'number' && x > 0) || (typeof x === 'string' && !x.startsWith('ERR'));
  $('diag').textContent = 'Phiên bản ' + d.v + ' · Micro: ' + (d.sr && d.srAvail === true ? 'sẵn sàng' : 'lỗi (' + d.srAvail + ')') + ' · Giọng đọc: ' + (d.tts && ok(d.voices) ? d.voices + ' giọng' : 'lỗi (' + d.voices + ')') + ' · Dịch: ' + (ok(d.tr) ? 'được' : 'lỗi (' + d.tr + ')');
}
$('diagBtn').onclick = () => { $('diag').textContent = 'Đang kiểm tra…'; diag().then(showDiag); };

drawChips(); drawHist(); drawDict(); loadVoices();
diag().then(showDiag);
if (!native) say('Đang chạy trên trình duyệt: micro chỉ có trong app Android');
else if (!SR || !TTS) say('Thiếu thành phần ' + (!SR ? 'micro ' : '') + (!TTS ? 'giọng đọc' : '') + ', hãy báo lại', true);
}
