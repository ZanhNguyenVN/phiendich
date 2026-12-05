{
const {LANGS, VI, TOPICS, FAC, LORDS, HEROES, TERMS, facVi} = window.PD;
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
async function stopSpeak() { playing = null; markPlay(); try { TTS ? await withTimeout(TTS.stop(), 1500) : speechSynthesis.cancel(); } catch (e) {} }
async function speak(text, lang, id) {
  if (playing === id) { stopSpeak(); toast('Đã dừng đọc'); return; }
  if (listening) resetMic('Đã dừng nghe để đọc');
  await stopSpeak();
  if (TTS) {
    let sup = true;
    try { sup = (await withTimeout(TTS.isLanguageSupported({lang: lang.t}), 2500)).supported; } catch (e) {}
    if (!sup) { toast('Máy chưa có giọng ' + lang.n + '. Vào "Cài đặt giọng đọc" → "Tải thêm giọng".', true); return; }
  }
  playing = id; markPlay();
  toast('Đang đọc ' + lang.n + '… (không nghe thấy thì tăng âm lượng nhạc/phương tiện)');
  const rate = +$('rate').value;
  const uri = vpref[lang.c];
  const vi = uri ? voices.findIndex(v => v.voiceURI === uri) : -1;
  try {
    if (TTS) {
      const opt = {text, lang: lang.t, rate, pitch: 1, volume: 1, category: 'ambient'};
      if (vi >= 0) opt.voice = vi;
      await TTS.speak(opt);
    } else if (window.speechSynthesis) {
      await new Promise((res, rej) => { const u = new SpeechSynthesisUtterance(text); u.lang = lang.t; u.rate = rate; u.onend = res; u.onerror = e => rej(e.error); speechSynthesis.speak(u); });
    } else throw new Error('no tts');
  } catch (e) {
    if (playing === id) toast('Không đọc được ' + lang.n + ' (' + ((e && e.message) || e) + '). Vào "Cài đặt giọng đọc" → "Tải thêm giọng".', true);
  }
  if (playing === id) { playing = null; markPlay(); }
}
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
$('auto').checked = !!S('auto'); $('auto').onchange = () => W('auto', $('auto').checked);

/* ---------- translate view ---------- */
let mode = 'me', sel = S('sel') || ['en', 'zh'], cur = null, busy = false, hist = S('hist') || [];
$('themLang').innerHTML = LANGS.map(l => `<option value="${l.c}">${l.n}</option>`).join('');
$('themLang').value = S('them') || 'zh';
$('themLang').onchange = () => W('them', $('themLang').value);
function drawChips() {
  $('chips').innerHTML = LANGS.map(l => `<button class="chip" data-c="${l.c}" aria-pressed="${sel.includes(l.c)}">${l.n}</button>`).join('');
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
    return `<div class="card"><div class="lg">${esc(l.n)}</div><div class="tx">${esc(t.text)}</div>${t.roman ? `<div class="ro"><b>Phiên âm:</b> ${esc(t.roman)}</div>` : ''}<div class="acts"><button class="ic play" data-id="c${i}" data-i="${i}" aria-label="Đọc to">${SPK}</button><button class="ic cp" data-i="${i}" aria-label="Sao chép">${CPY}</button></div></div>`;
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
    if (!stopReq) say(who + ' · còn ' + Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + ' giây · bấm micro để dừng');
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
  $('hist').innerHTML = hist.length ? hist.map((h, i) => { const d = new Date(h.t); return `<button data-i="${i}"><span>${h.mode === 'them' ? '↩ ' : ''}${esc(h.src)}</span><span class="t">${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} · ${d.getDate()}/${d.getMonth() + 1} · ${h.items.map(x => byC(x.code).n.replace('Tiếng ', '')).join(', ')}</span></button>`; }).join('') : '<div class="empty">Chưa có câu nào.</div>';
}
$('hist').onclick = e => { const b = e.target.closest('button'); if (!b) return; const h = hist[+b.dataset.i]; setMode(h.mode || 'me'); drawCards(h); show('tr'); };
$('hClr').onclick = () => { hist = []; W('hist', hist); drawHist(); };

/* ---------- phrasebook ---------- */
let phLang = S('phLang') || 'zh', phTopic = S('phTopic') || 'game', phData = [];
$('phLang').innerHTML = LANGS.map(l => `<option value="${l.c}">${l.n}</option>`).join('');
$('phLang').value = phLang;
$('phLang').onchange = () => { phLang = $('phLang').value; W('phLang', phLang); drawPh(); };
$('phQ').oninput = () => drawPh(true);
$('phTopics').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; phTopic = b.dataset.k; W('phTopic', phTopic); drawPh(); };
async function drawPh(fromSearch) {
  $('phTopics').innerHTML = TOPICS.map(([k, n]) => `<button class="chip" data-k="${k}" aria-pressed="${k === phTopic}">${n}</button>`).join('');
  const t = TOPICS.find(x => x[0] === phTopic) || TOPICS[0];
  const l = byC(phLang), key = 'ph_' + phLang + '_' + t[0];
  let tr = S(key);
  if (!tr) {
    if (fromSearch) return;
    $('phList').innerHTML = t[2].map(() => '<div class="skel"></div>').join('');
    const want = key;
    const res = await mapLimit(t[2], 2, v => translate(v, 'vi', l.g).catch(() => null));
    if (want !== 'ph_' + phLang + '_' + phTopic) return;
    if (res.every(x => !x)) { $('phList').innerHTML = '<div class="empty">Chưa tải được câu. Kiểm tra mạng rồi bấm lại chủ đề.</div>'; return; }
    tr = res.map(x => x ? {text: x.text, roman: x.roman} : null);
    if (res.every(Boolean)) W(key, tr);
  }
  const q = $('phQ').value.trim().toLowerCase();
  phData = [];
  const html = t[2].map((v, i) => ({v, r: tr[i]})).filter(x => x.r && (!q || (x.v + ' ' + x.r.text + ' ' + x.r.roman).toLowerCase().includes(q))).map(x => {
    const i = phData.push({text: x.r.text, lang: l}) - 1;
    return `<div class="card"><div class="lg">${esc(x.v)}</div><div class="tx">${esc(x.r.text)}</div>${x.r.roman ? `<div class="ro"><b>Phiên âm:</b> ${esc(x.r.roman)}</div>` : ''}<div class="acts"><button class="ic play" data-id="p${i}" data-i="${i}" aria-label="Đọc to">${SPK}</button></div></div>`;
  }).join('');
  $('phList').innerHTML = html || '<div class="empty">Không có câu nào khớp.</div>';
  markPlay();
}
$('phList').onclick = e => { const b = e.target.closest('.play'); if (!b) return; const p = phData[+b.dataset.i]; if (p) speak(p.text, p.lang, b.dataset.id); };

/* ---------- game dictionary ---------- */
let dTab = S('dTab') || 'fac', dFac = '', dData = [];
const ZH = byC('zh');
function drawDict() {
  const tabs = [['fac', '6 phe'], ['lord', LORDS.length + ' kỳ thủ'], ['hero', HEROES.length + ' tướng'], ['term', 'Thuật ngữ']];
  $('dTabs').innerHTML = tabs.map(([k, n]) => `<button class="chip" data-tab="${k}" aria-pressed="${k === dTab}">${n}</button>`).join('');
  $('dFacs').innerHTML = dTab === 'hero' ? ['', ...FAC.map(f => f[0])].map(f => `<button class="chip" data-fac="${f}" aria-pressed="${f === dFac}">${f ? facVi(f) : 'Tất cả phe'}</button>`).join('') : '';
  let rows;
  if (dTab === 'fac') rows = FAC.map(f => ({zh: f[0], py: f[1], vi: f[2], en: f[3], meta: HEROES.filter(x => x.fac === f[0]).length + ' tướng' + (f[4] ? ' · ' + f[4] : '')}));
  else if (dTab === 'lord') rows = LORDS;
  else if (dTab === 'hero') rows = HEROES.filter(x => !dFac || x.fac === dFac).slice().sort((a, b) => a.t - b.t);
  else rows = TERMS;
  const q = $('dQ').value.trim().toLowerCase();
  rows = rows.filter(r => !q || (r.zh + ' ' + r.py + ' ' + r.vi + ' ' + r.en + ' ' + (r.meta || '')).toLowerCase().includes(q));
  dData = [];
  $('dList').innerHTML = rows.map(r => { const i = dData.push(r.zh) - 1; return `<div class="card"><div class="tx">${esc(r.zh)} <span class="py">${esc(r.py)}</span></div><div class="ro"><b>Việt:</b> ${esc(r.vi)} · <b>Anh:</b> ${esc(r.en)}</div>${r.meta ? `<div class="ro">${esc(r.meta)}</div>` : ''}<div class="acts"><button class="ic play" data-id="d${i}" data-i="${i}" aria-label="Đọc tiếng Trung">${SPK}</button></div></div>`; }).join('') || '<div class="empty">Không có mục nào khớp.</div>';
  markPlay();
}
$('dTabs').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; dTab = b.dataset.tab; W('dTab', dTab); drawDict(); };
$('dFacs').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; dFac = b.dataset.fac; drawDict(); };
$('dQ').oninput = drawDict;
$('dList').onclick = e => { const b = e.target.closest('.play'); if (!b) return; speak(dData[+b.dataset.i], ZH, b.dataset.id); };

/* ---------- navigation ---------- */
let phShown = false;
function show(v) {
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === v));
  if (v === 'ph' && !phShown) { phShown = true; drawPh(); }
  document.querySelector('main').scrollTop = 0;
}
$('nav').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); };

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
