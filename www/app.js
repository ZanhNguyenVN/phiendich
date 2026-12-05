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
const VOSK = native && CX && CX.registerPlugin ? CX.registerPlugin('VoskSpeech') : null;   // offline recognizer inside the app
window.__vosk = VOSK;   // used by the automatic emulator test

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
async function speakOnline(text, lang, rate) {
  window.__ttsOnline = 'loading';
  for (const part of ttsChunks(text)) {
    const src = await onlineClip(part, lang);
    const stopped = await new Promise((res, rej) => {
      const a = new Audio(src);
      a.playbackRate = Math.min(1.5, Math.max(0.6, rate));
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
async function speak(text, lang, id) {
  if (playing === id) { stopSpeak(); toast('Đã dừng đọc'); return; }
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
  playing = id; markPlay();
  toast('Đang đọc ' + lang.n + (device ? '' : ' qua mạng') + '… (không nghe thấy thì tăng âm lượng nhạc/phương tiện)');
  const rate = +$('rate').value;
  const uri = vpref[lang.c];
  const vi = uri ? voices.findIndex(v => v.voiceURI === uri) : -1;
  try {
    if (device) {
      const opt = {text, lang: lang.t, rate, pitch: 1, volume: 1, category: 'ambient'};
      if (vi >= 0) opt.voice = vi;
      try { await TTS.speak(opt); }
      catch (e) { if (src !== 'auto' || playing !== id) throw e; await speakOnline(text, lang, rate); }
    } else await speakOnline(text, lang, rate);
  } catch (e) {
    if (playing === id) toast('Không đọc được ' + lang.n + ' (' + ((e && e.message) || e) + '). Kiểm tra mạng hoặc tải thêm giọng.', true);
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
$('ttsSrc').value = S('ttsSrc') || 'auto';
$('ttsSrc').onchange = () => W('ttsSrc', $('ttsSrc').value);
document.querySelector('details.set').addEventListener('toggle', e => { if (e.target.open) { voskInfo().then(t => { $('voskInfo').textContent = t; }); showEngine(); } });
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
function resetMic(msg, err) { micGen++; clearMicTimers(); setLive(false); if (wState) { wState = null; try { const p = VOSK.recordStop(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } if (voskState) { voskState = null; try { const p = VOSK.cancel(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } else stopMicNow(); if (msg) say(msg, err); }
function endMic(g) {
  if (g !== micGen) return;
  voskState = null;
  micGen++; clearMicTimers(); setLive(false);
  if (heard) doTranslate(); else say('Không nghe rõ, bấm micro nói lại');
}
function requestStop(g, wait) {
  if (wState) { finishWhisper(g); return; }
  stopReq = true; if (voskState) stopVosk(); else stopMicNow();
  clearTimeout(hardStop);
  hardStop = setTimeout(() => { if (listening && g === micGen) endMic(g); }, wait);
}
// 'app' = listen inside the app; 'popup' = Google's voice dialog (works on phones whose built-in recognizer lacks Vietnamese)
let micEngine = S('micEngine3') || 'auto', inDialog = false, fastFails = 0;   // fastFails counts instant failures across taps
function setEngine(e, why) { micEngine = e; W('micEngine3', e); $('micEng').value = e; if (why) toast(why); }
$('micEng').value = micEngine;
$('micEng').onchange = () => setEngine($('micEng').value);
const codeOf = m => { const x = /Error code (\d+)/.exec(m); return x ? +x[1] : null; };
const MICERR = {'Error code 12': 'Máy chưa hỗ trợ nhận tiếng này', 'Error code 13': 'Máy chưa tải gói ngôn ngữ này', 'Error code 10': 'Gửi yêu cầu quá nhanh, thử lại sau vài giây', 'Error code 11': 'Mất kết nối dịch vụ giọng nói', 'Client side error': 'Dịch vụ giọng nói bị lỗi', 'RecognitionService busy': 'Micro đang bận, bấm lại sau 1 giây', 'Network error': 'Lỗi mạng khi nhận giọng nói', 'Network timeout': 'Mạng chậm, bấm micro thử lại', 'Insufficient permissions': 'Chưa cấp quyền micro cho app', 'Audio recording error': 'Micro đang bị app khác dùng', 'error from server': 'Dịch vụ giọng nói lỗi, thử lại'};
if (SR) {
  SR.addListener('listeningState', d => {
    if (!listening || !d) return;
    if (d.status === 'started') tgt = 1;
    if (d.status === 'stopped' && micMode === 'auto') say('Đang nhận dạng…');
  });
}
/* ---------- offline recognizer (Vosk) ---------- */
const VOSK_MODELS = {en: 'vosk-model-small-en-us-0.15', zh: 'vosk-model-small-cn-0.22', ja: 'vosk-model-small-ja-0.22', ko: 'vosk-model-small-ko-0.22', fr: 'vosk-model-small-fr-0.22', de: 'vosk-model-small-de-0.15', es: 'vosk-model-small-es-0.42', ru: 'vosk-model-small-ru-0.22', pt: 'vosk-model-small-pt-0.3', it: 'vosk-model-small-it-0.22', tr: 'vosk-model-small-tr-0.3', hi: 'vosk-model-small-hi-0.22', nl: 'vosk-model-small-nl-0.22'};
const VOSK_MB = {en: 40, zh: 42, ja: 48, ko: 82, fr: 41, de: 45, es: 39, ru: 45, pt: 31, it: 48, tr: 35, hi: 42, nl: 39};
let voskState = null;   // the listening session the Vosk events belong to
function stopVosk() { try { const p = VOSK.stop(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
if (VOSK) {
  VOSK.addListener('partial', d => { if (!voskState) return; const p = (d && d.text) || ''; $('src').value = base + heard + (heard && p ? ' ' : '') + p; if (p) { tgt = 1; voskState.spoke = true; } });
  VOSK.addListener('result', d => {
    if (!voskState) return;
    const t = (d && d.text) || '';
    if (t) { heard += (heard ? ' ' : '') + t; $('src').value = base + heard; tgt = 1; }
    if (t && !voskState.timed && !stopReq) { say('Đang nhận dạng…'); requestStop(voskState.g, 4000); }   // "Tự dừng": the first pause ends it
  });
  VOSK.addListener('final', d => {
    if (!voskState) return;
    const t = (d && d.text) || '';
    if (t) { heard += (heard ? ' ' : '') + t; $('src').value = base + heard; }
    const g = voskState.g; voskState = null; endMic(g);
  });
  VOSK.addListener('error', d => { if (!voskState) return; voskState = null; resetMic('Lỗi micro: ' + ((d && d.message) || ''), true); });
  VOSK.addListener('download', d => {
    const n = (byC(d.lang) || {n: d.lang}).n;
    say('Đang tải gói nghe ' + n + '… ' + (d.total > 0 ? Math.round(d.received * 100 / d.total) + '%' : Math.round(d.received / 1048576) + ' MB'));
  });
}
async function voskStart() {
  const lc = mode === 'me' ? 'vi' : $('themLang').value;
  const ln = byC(lc).n;
  if (lc !== 'vi' && !VOSK_MODELS[lc]) { say('Chưa có gói nghe offline cho ' + ln + '. Hãy gõ hoặc dán chữ vào ô.', true); return; }
  try {
    const st = await withTimeout(VOSK.status(), 5000);
    if (!(st && st.installed && st.installed[lc])) {
      if (!window.confirm('Cần tải gói nghe ' + ln + ' (khoảng ' + VOSK_MB[lc] + ' MB, chỉ tải một lần) để nghe offline. Tải ngay?')) { say('Bấm micro để nói'); return; }
      say('Đang tải gói nghe ' + ln + '…');
      await VOSK.download({lang: lc, url: 'https://alphacephei.com/vosk/models/' + VOSK_MODELS[lc] + '.zip'});
      toast('Đã tải xong gói nghe ' + ln);
    }
  } catch (e) { say('Không tải được gói nghe: ' + ((e && e.message) || e), true); return; }
  stopSpeak();
  const g = ++micGen, timed = micMode !== 'auto';
  stopReq = false; heard = '';
  base = $('src').value.trim(); if (base) base += ' ';
  setLive(true);
  voskState = {g, timed, spoke: false};
  say('Đang mở bộ nghe…');
  try { await VOSK.start({lang: lc}); }
  catch (e) {
    if (g !== micGen) return;
    const m = (e && e.message) || String(e);
    resetMic(m === 'permission_denied' ? 'Bạn chưa cho phép dùng micro' : 'Lỗi micro: ' + m, true);
    return;
  }
  if (g !== micGen) return;
  deadline = Date.now() + (timed ? +micMode : 15) * 1000;
  const who = 'Đang nghe ' + (mode === 'me' ? 'tiếng Việt' : ln);
  const upd = () => {
    if (g !== micGen || !listening) return;
    if (!stopReq) say(who + ' · còn ' + Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + ' giây · bấm micro để dừng');
    if (Date.now() >= deadline && !stopReq) requestStop(g, 4000);
  };
  upd(); tick = setInterval(upd, 500);
}
async function voskInfo() {
  if (!VOSK) return 'Bộ nghe offline: chỉ có trong app Android';
  try {
    const st = await withTimeout(VOSK.status(), 4000);
    const have = Object.keys(st.installed || {}).filter(k => st.installed[k]).map(k => byC(k).n.replace('Tiếng ', ''));
    return 'Gói nghe offline đã có: ' + (have.join(', ') || 'chưa có');
  } catch (e) { return 'Bộ nghe offline: lỗi (' + ((e && e.message) || e) + ')'; }
}

/* ---------- engine choice + Whisper (Groq, free tier) ---------- */
let hasGoogle = null;
const groqKey = () => (S('groqKey') || '').trim();
async function resolveEngine() {
  if (micEngine !== 'auto') return micEngine;
  if (hasGoogle === null && VOSK) { try { hasGoogle = !!(await withTimeout(VOSK.hasGoogle(), 3000)).google; } catch (e) { hasGoogle = false; } }
  if (hasGoogle) return 'app';            // phones with Google: Google's recognizer (most accurate, free)
  if (groqKey() && VOSK) return 'whisper';  // no Google: Whisper over the internet
  return VOSK ? 'vosk' : 'app';             // otherwise: offline recognizer
}
const ENGINE_NAME = {app: 'Google / dịch vụ của máy', popup: 'Hộp thoại Google', vosk: 'Bộ nghe offline', whisper: 'Whisper qua mạng'};
const WHISPER_PROMPT_VI = 'Câu nói tiếng Việt có dấu, có thể có từ trong game như Vạn Tượng Kỳ, Lý Bạch, GG.';
let wState = null;   // current Whisper recording session
let whLast = null;   // what the last Whisper try heard (shown when nothing came back; read by the emulator test)
if (VOSK) {
  VOSK.addListener('level', d => {
    if (!wState || wState.finishing) return;
    const v = wState.vad;
    PDVad.step(v, (d && d.rms) || 0, Date.now());
    if (d && d.src) wState.src = d.src;
    tgt = Math.max(.3, Math.min(1, .3 + v.loud * .7));   // the wave follows your voice
  });
}
async function whisperStart() {
  const key = groqKey();
  if (!key) { say('Chưa có khóa Groq. Mở "Cài đặt micro và giọng đọc" để dán khóa.', true); document.querySelector('details.set').open = true; return; }
  stopSpeak();
  const g = ++micGen, timed = micMode !== 'auto';
  stopReq = false; heard = '';
  base = $('src').value.trim(); if (base) base += ' ';
  setLive(true);
  wState = {g, timed, key, vad: PDVad.create(), src: ''};
  say('Đang mở micro…');
  try { await VOSK.recordStart(window.__whFile ? {file: window.__whFile} : {}); }
  catch (e) { if (g !== micGen) return; const m = (e && e.message) || String(e); resetMic(m === 'permission_denied' ? 'Bạn chưa cho phép dùng micro' : 'Lỗi micro: ' + m, true); return; }
  if (g !== micGen || !wState) return;
  deadline = Date.now() + (timed ? +micMode : 20) * 1000;
  const who = 'Đang nghe ' + (mode === 'me' ? 'tiếng Việt' : byC($('themLang').value).n);
  const upd = () => {
    if (!wState || wState.g !== g || wState.finishing) return;
    const v = wState.vad;
    say(who + ' · còn ' + Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + ' giây · ' + (v.spoke ? 'đang nghe thấy bạn' : 'cứ nói đi') + ' · bấm Dừng & dịch khi nói xong');
    if (Date.now() >= deadline) finishWhisper(g);
    else if (!timed && v.spoke && Date.now() - v.lastVoice > 1300) finishWhisper(g);   // "Tự dừng": 1.3 s of quiet after you spoke
  };
  upd(); tick = setInterval(upd, 250);
}
async function finishWhisper(g) {
  if (!wState || wState.g !== g || wState.finishing) return;
  wState.finishing = true;
  clearMicTimers();
  setLive(false);
  say('Đang nhận dạng bằng Whisper…');
  const v = wState.vad, key = wState.key;
  let rec = null;
  try { rec = await withTimeout(VOSK.recordStop(), 5000); } catch (e) {}
  const secs = rec && rec.seconds ? rec.seconds : 0;
  const peak = Math.round(Math.max(v.peak, (rec && rec.peak) || 0));
  whLast = {spoke: v.spoke, peak, secs: +secs.toFixed(1), gain: rec && rec.gain, src: (rec && rec.src) || wState.src, text: null};
  const info = '(ghi ' + secs.toFixed(1) + ' giây, độ to ' + peak + ')';
  if (g !== micGen) return;
  // the mic gave no sound at all: another app (Jovi/BlueLM, a call, a screen recorder) is holding it
  if (PDVad.silent(v) && (!rec || !rec.peak || rec.peak < PDVad.SILENT_PEAK)) {
    wState = null; micGen++;
    say('Micro không thu được tiếng nào ' + info + '. Có thể Jovi/BlueLM hoặc app khác đang giữ micro: tắt "Hey Jovi"/trợ lý giọng nói rồi thử lại.', true);
    return;
  }
  if (secs > 0 && secs < 0.5) { wState = null; micGen++; say('Bản ghi quá ngắn, bấm micro và nói lâu hơn một chút', true); return; }
  // always send what was recorded, even if the detector was unsure: Whisper decides
  const lang = mode === 'me' ? 'vi' : $('themLang').value;
  const prompt = mode === 'me' ? WHISPER_PROMPT_VI : '';
  try {
    const r = await withTimeout(VOSK.transcribe({key, lang, prompt, model: 'whisper-large-v3'}), 60000);
    if (g !== micGen) return;
    let t = ((r && r.text) || '').trim();
    whLast.text = t;
    if (PDVad.invented(t, prompt, v.spoke)) t = '';
    wState = null;
    if (!t) { micGen++; say('Whisper không nghe ra câu nào ' + info + '. Nói to, rõ và gần micro hơn rồi thử lại.', true); return; }
    heard = t;
    $('src').value = base + heard;
    endMic(g);
  } catch (e) {
    if (g !== micGen) return;
    wState = null;
    const m = (e && e.message) || String(e);
    whLast.err = m.slice(0, 120);
    const msg = /HTTP 401|HTTP 403/.test(m) ? 'Khóa Groq không đúng hoặc đã bị xoá. Kiểm tra lại trong Cài đặt.'
      : /HTTP 429/.test(m) ? 'Tạm hết lượt miễn phí của Groq, đợi một lát rồi thử lại (hoặc chọn Bộ nghe offline).'
      : /HTTP 4|HTTP 5/.test(m) ? 'Groq báo lỗi: ' + m.slice(0, 120)
      : 'Không gửi được bản ghi, kiểm tra mạng. (' + m.slice(0, 80) + ')';
    micGen++; say(msg, true);
  }
}
// key settings
$('groqKey').value = groqKey();
$('groqSave').onclick = async () => {
  const k = $('groqKey').value.trim();
  W('groqKey', k);
  if (!k) { $('groqNote').textContent = 'Đã xoá khóa. App sẽ dùng bộ nghe offline.'; return; }
  $('groqNote').textContent = 'Đang kiểm tra khóa…';
  try {
    const r = await withTimeout(CX.CapacitorHttp.request({url: 'https://api.groq.com/openai/v1/models', method: 'GET', headers: {Authorization: 'Bearer ' + k}}), 15000);
    $('groqNote').textContent = r.status === 200 ? '✓ Khóa dùng được. Từ giờ micro sẽ nghe bằng Whisper khi máy không có Google.' : r.status === 401 ? '✗ Khóa không đúng, hãy chép lại.' : 'Đã lưu khóa (Groq trả về mã ' + r.status + ').';
  } catch (e) { $('groqNote').textContent = 'Đã lưu khóa nhưng chưa kiểm tra được (cần mạng).'; }
  showEngine();
};
async function showEngine() { const e = await resolveEngine(); $('engNow').textContent = 'Đang dùng: ' + (ENGINE_NAME[e] || e) + (micEngine === 'auto' ? ' (tự động chọn)' : ''); }
$('micEng').addEventListener('change', showEngine);
window.__wh = {resolveEngine, finishWhisper, last: () => whLast};

$('mic').onclick = async () => {
  if (listening) { say('Đang nhận dạng…'); requestStop(micGen, 5000); return; }
  const eng = await resolveEngine();
  if (eng === 'whisper' && VOSK) { whisperStart(); return; }
  if (eng === 'vosk' && VOSK) { voskStart(); return; }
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
    if (Date.now() >= deadline && !stopReq) { if (inDialog) stopReq = true; else requestStop(g, 6000); }
  };
  upd(); tick = setInterval(upd, 500);
  const lang = mode === 'me' ? VI.t : byC($('themLang').value).t;
  let busyTries = 0, errs = 0, engine = eng === 'popup' ? 'popup' : 'app';
  while (g === micGen) {
    const t0 = Date.now();
    try {
      let r;
      if (engine === 'popup') {
        inDialog = true;
        r = await SR.start({language: lang, popup: true, maxResults: 1, prompt: mode === 'me' ? 'Hãy nói tiếng Việt' : 'Mời nói'});
        inDialog = false;
      } else {
        r = await SR.start({language: lang, partialResults: false, popup: false, maxResults: 1});
      }
      if (g !== micGen) return;
      const t = (r && r.matches && r.matches[0]) || '';
      if (t) { heard += (heard ? ' ' : '') + t; $('src').value = base + heard; tgt = 1; errs = 0; fastFails = 0; }
      else if (engine === 'app' && !stopReq && Date.now() - t0 < 1500 && ++fastFails >= 2) { engine = 'popup'; setEngine('popup', 'Máy này nghe trong app không ổn định, đã chuyển sang hộp thoại nghe của Google'); continue; }
      if (!timed || stopReq || Date.now() >= deadline) break;
    } catch (e) {
      inDialog = false;
      if (g !== micGen) return;
      const m = (e && e.message) || String(e);
      const silent = m === 'No match' || m === 'No speech input';
      if (engine === 'popup') { if (/^-?\d+$/.test(m) || silent) break; resetMic('Hộp thoại Google lỗi: ' + (MICERR[m] || m), true); return; }   // a bare number = dialog closed
      const quick = Date.now() - t0 < 1500;
      if (m === 'RecognitionService busy' && busyTries++ < 3 && !stopReq) { await pause(600); continue; }
      // the in-app recognizer does not work on this phone: use Google's voice dialog instead
      const code = codeOf(m);
      if (!stopReq && ((!silent && code !== 10 && code !== 11) || (quick && ++fastFails >= 2))) {
        engine = 'popup'; setEngine('popup', 'Máy này nghe trong app không ổn định, đã chuyển sang hộp thoại nghe của Google');
        continue;
      }
      if (timed && !stopReq && Date.now() < deadline && ++errs < 8) { await pause(silent ? 150 : 700); continue; }   // pauses or short hiccups inside the chosen time: keep listening
      if (!silent && !stopReq) { resetMic('Lỗi micro: ' + (MICERR[m] || m), true); return; }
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

/* ---------- phrasebook: main topic -> sub-topic ---------- */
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
  $('phGroups').innerHTML = GROUPS.map(([k, n]) => `<button class="chip" data-k="${k}" aria-pressed="${k === g[0]}">${n}</button>`).join('');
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
  while (isoD(y, m, 1).slice(0, 7) <= CAL_MAX) { opts.push(`<option value="${isoD(y, m, 1).slice(0, 7)}">Tháng ${m}/${y}</option>`); m++; if (m > 12) { m = 1; y++; } }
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
    h += `<button class="cd${s === t ? ' today' : ''}${s === calSel ? ' sel' : ''}${wdOf(s) === 0 ? ' sun' : ''}${ld === 1 || ld === 15 ? ' lmark' : ''}" data-d="${s}"><span class="sd">${d}</span><span class="ld">${lt}</span><span class="dots">${cols.map(c => `<i style="background:${esc(c)}"></i>`).join('')}${notes[s] ? '<b class="nt"></b>' : ''}</span></button>`;
  }
  $('calGrid').innerHTML = h;
  $('calLegend').innerHTML = Object.entries(calShow).map(([c, col]) => `<span class="tag"><i style="background:${esc(col)}"></i>${esc(CNAME[c] || c)}</span>`).join('') + '<span class="tag"><b class="ntk"></b>Có ghi chú</span>';
  drawDay(); drawUpcoming();
}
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
  const evs = dayIdx[s] || [];
  $('dayEvents').innerHTML = evs.length ? evs.map(e => `<div class="evrow"><i style="background:${esc(calShow[e[0]])}"></i><div><b>${esc(e[1])}</b><span>${esc(CNAME[e[0]] || e[0])} · ${rangeTxt(e)}${e[4] ? ' · ' + esc(e[4]) : ''}</span></div></div>`).join('')
    : `<div class="note">Không có ngày lễ của các nước đang hiện. Chọn thêm nước ở tab Lễ hội.</div>`;
  $('noteTx').value = notes[s] || '';
  noteCount();
  $('noteDel').style.display = notes[s] ? '' : 'none';
  $('noteInfo').textContent = reminderInfo(s);
}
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
function drawUpcoming() {
  const t = todayIso();
  const list = Object.keys(notes).filter(d => d >= t).sort().slice(0, 20);
  $('upcoming').innerHTML = list.length ? list.map(d => `<button class="hrow" data-d="${d}"><div><b>${WD[wdOf(d)]}, ${dmy(d)}</b><span>${esc(notes[d].length > 90 ? notes[d].slice(0, 90) + '…' : notes[d])}</span></div></button>`).join('')
    : '<div class="empty">Chưa có ghi chú nào. Chọn một ngày trên lịch để ghi chú.</div>';
}
$('upcoming').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; calSel = b.dataset.d; setMonth(calSel.slice(0, 7)); document.querySelector('main').scrollTop = 0; };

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
$('hList').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; calSel = b.dataset.d < todayIso() ? todayIso() : b.dataset.d; calMonth = calSel.slice(0, 7); show('cal'); };
function drawHol() {
  const c = $('hCountry').value, col = calShow[c], t = todayIso();
  $('hShow').checked = !!col;
  $('hSw').innerHTML = SWATCH.map(x => `<button class="sw" data-c="${x}" style="background:${x}" aria-pressed="${col === x}" aria-label="Chọn màu"></button>`).join('');
  $('hYears').innerHTML = [['next', 'Sắp tới'], ['2027', '2027'], ['2028', '2028'], ['2029', '2029'], ['2030', '2030'], ['all', 'Tất cả']].map(([k, n]) => `<button class="chip" data-y="${k}" aria-pressed="${k === hYear}">${n}</button>`).join('');
  const list = HOL.ev.filter(e => e[0] === c && (hYear === 'all' || (hYear === 'next' ? e[3] >= t : (e[2].startsWith(hYear) || e[3].startsWith(hYear)))));
  const shown = hYear === 'next' ? list.slice(0, 40) : list;
  $('hList').innerHTML = shown.map(e => `<button class="hrow${e[3] < t ? ' past' : ''}" data-d="${e[2]}"><i style="background:${esc(col || '#9e9e9e')}"></i><div><b>${esc(e[1])}</b><span>${WD[wdOf(e[2])]} ${rangeTxt(e)}${e[2] !== e[3] ? ' · ' + spanDays(e) + ' ngày' : ''}</span>${e[4] ? `<span class="hn">${esc(e[4])}</span>` : ''}</div></button>`).join('')
    || '<div class="empty">Không có sự kiện trong khoảng này.</div>';
  $('hCount').textContent = list.length + ' sự kiện' + (hYear === 'next' && list.length > 40 ? ', hiện 40 sự kiện gần nhất' : '');
  $('hShown').innerHTML = Object.keys(calShow).length ? Object.entries(calShow).map(([cc, cl]) => `<button class="tag" data-c="${cc}"><i style="background:${esc(cl)}"></i>${esc(CNAME[cc] || cc)}</button>`).join('') : '<span class="note">Chưa chọn nước nào.</span>';
}

/* ---------- navigation ---------- */
let phShown = false;
function show(v) {
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === v));
  if (v === 'ph' && !phShown) { phShown = true; drawPh(); }
  if (v === 'cal') drawCal();
  if (v === 'hol') drawHol();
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
  try { d.vosk = VOSK ? (await withTimeout(VOSK.status(), 4000)).installed : null; } catch (e) { d.vosk = 'ERR ' + ((e && e.message) || e); }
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
