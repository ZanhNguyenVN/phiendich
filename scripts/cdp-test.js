// Drives the app's WebView on the emulator through Chrome DevTools: taps the mic, stops it, and tests the speaker.
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const list = await (await fetch('http://127.0.0.1:9222/json')).json();
  const page = list.find(p => p.type === 'page') || list[0];
  if (!page) throw new Error('no page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onclose = () => { console.log('CDP-TEST CLOSED websocket'); };
  let id = 0; const waiting = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && waiting[d.id]) { waiting[d.id](d); delete waiting[d.id]; } };
  const ev = expr => new Promise(res => {
    const i = ++id;
    const t = setTimeout(() => { delete waiting[i]; console.log('CDP-TEST TIMEOUT ' + expr.slice(0, 80)); res(null); }, 20000);
    waiting[i] = d => { clearTimeout(t); if (d.result && d.result.exceptionDetails) console.log('CDP-TEST EXCEPTION ' + JSON.stringify(d.result.exceptionDetails).slice(0, 300)); res(d.result && d.result.result ? d.result.result.value : d); };
    try { ws.send(JSON.stringify({id: i, method: 'Runtime.evaluate', params: {expression: expr, awaitPromise: true, returnByValue: true}})); } catch (e) { console.log('CDP-TEST SEND-FAIL ' + e.message); }
  });
  const state = () => ev(`({status: document.getElementById('status').textContent, live: document.getElementById('booth').classList.contains('live'), toast: document.getElementById('toast').textContent, diag: document.getElementById('diag').textContent})`);
  const log = (label, v) => console.log('CDP-TEST', label, JSON.stringify(v));

  await sleep(1000);
  await ev(`(() => { const s = document.getElementById('micEng'); s.value = 'vosk'; s.dispatchEvent(new Event('change')); })()`);
  log('start', await state());

  // 1) mic: start, then stop by tapping again
  await ev(`document.getElementById('mic').click()`);
  await sleep(2500);
  log('mic after start 2.5s', await state());
  await ev(`document.getElementById('mic').click()`);
  await sleep(6500);
  const afterStop = await state();
  log('mic after stop 6.5s', afterStop);
  log('RESULT mic-not-stuck', !afterStop.live);

  // 2) mic: start and let it end by itself (silence)
  await ev(`document.getElementById('mic').click()`);
  await sleep(23000);
  const afterSilence = await state();
  log('mic after 23s', afterSilence);
  log('RESULT mic-ends-itself', !afterSilence.live);

  // 3) timed 30 s: must keep listening through silence, then stop when tapped
  await ev(`document.querySelector('.mm[data-m="30"]').click()`);
  await ev(`document.getElementById('mic').click()`);
  await sleep(12000);
  const t30 = await state();
  log('30s mode after 12s', t30);
  log('RESULT 30s-keeps-listening', t30.live);
  log('RESULT go-button-says-stop', await ev(`document.getElementById('go').textContent`));
  await ev(`document.getElementById('go').click()`);
  await sleep(7000);
  const t30s = await state();
  log('30s mode after stop 7s', t30s);
  log('RESULT 30s-stops-on-tap', !t30s.live);

  // 4) timed 15 s: must end by itself
  await ev(`document.querySelector('.mm[data-m="15"]').click()`);
  await ev(`document.getElementById('mic').click()`);
  await sleep(24000);
  const t15 = await state();
  log('15s mode after 24s', t15);
  log('RESULT 15s-ends-itself', !t15.live);
  await ev(`document.querySelector('.mm[data-m="auto"]').click()`);

  // 5) speaker: English and Chinese test voices
  for (const c of ['en', 'zh']) {
    await ev(`(() => { const s = document.getElementById('vLang'); s.value = '${c}'; s.dispatchEvent(new Event('change')); document.getElementById('vTest').click(); })()`);
    await sleep(700);
    log('speak ' + c + ' 0.7s', await state());
    await sleep(4000);
  }

  // 4) translate a typed sentence and press the first speaker button
  await ev(`(() => { document.getElementById('src').value = 'Xin chào bạn'; document.getElementById('go').click(); })()`);
  await sleep(5000);
  log('translated', await ev(`[...document.querySelectorAll('#cards .tx')].map(e => e.textContent)`));
  await ev(`document.querySelector('#cards .play') && document.querySelector('#cards .play').click()`);
  await sleep(800);
  log('card speak 0.8s', await state());
  // 5b) offline recognizer on a recorded Vietnamese sentence, and the online voice
  log('RESULT vosk-file-natural (said: xin chào các bạn, tôi đến từ Việt Nam)', await ev(`window.__vosk ? window.__vosk.recognizeFile({path: 'test2.wav', lang: 'vi'}).then(r => r.text).catch(e => 'ERR ' + e.message) : 'no plugin'`));
  log('RESULT vosk-file', await ev(`window.__vosk ? window.__vosk.recognizeFile({path: 'test.wav', lang: 'vi'}).then(r => r.text).catch(e => 'ERR ' + e.message) : 'no plugin'`));
  await ev(`(() => { const t = document.getElementById('ttsSrc'); t.value = 'online'; t.dispatchEvent(new Event('change')); const s = document.getElementById('vLang'); s.value = 'vi'; s.dispatchEvent(new Event('change')); document.getElementById('vTest').click(); })()`);
  await sleep(4000);
  log('RESULT online-voice', await ev(`window.__ttsOnline + ' | ' + document.getElementById('toast').textContent`));
  await ev(`(() => { const t = document.getElementById('ttsSrc'); t.value = 'auto'; t.dispatchEvent(new Event('change')); })()`);

  // 5c) Whisper path: Google check, recording to a file, upload with a wrong key (no real key in the test)
  log('RESULT has-google', await ev(`window.__vosk.hasGoogle().then(r => r.google).catch(e => 'ERR ' + e.message)`));
  log('RESULT auto-engine', await ev(`(() => { const s = document.getElementById('micEng'); s.value = 'auto'; s.dispatchEvent(new Event('change')); return window.__wh.resolveEngine(); })()`));
  log('RESULT record-2s', await ev(`window.__vosk.recordStart().then(() => new Promise(r => setTimeout(r, 2000))).then(() => window.__vosk.recordStop()).then(r => r.seconds.toFixed(1) + 's ' + r.path).catch(e => 'ERR ' + e.message)`));
  log('RESULT whisper-bad-key', await ev(`window.__vosk.transcribe({key: 'gsk_invalid_test_key', lang: 'vi', path: '/data/user/0/vn.zanh.phiendich/files/test2.wav'}).then(r => 'OK ' + r.text).catch(e => e.message.slice(0, 120))`));
  await ev(`(() => { localStorage.setItem('pd_groqKey', JSON.stringify('gsk_invalid_test_key')); const s = document.getElementById('micEng'); s.value = 'whisper'; s.dispatchEvent(new Event('change')); document.getElementById('mic').click(); })()`);
  await sleep(3000);
  await ev(`document.getElementById('mic').click()`);
  await sleep(3000);
  log('RESULT whisper-silent-ui', await state());
  log('whisper-silent-last', await ev(`window.__wh.last()`));
  // 5d) full Whisper path fed with recorded sentences instead of the mic. With a wrong key the upload must come back
  // as "Khóa Groq không đúng": that proves speech was detected, listening ended by itself, and the audio was sent.
  for (const f of ['test2.wav', 'test3.wav', 'test4.wav']) {
    await ev(`(() => { window.__whFile = '${f}'; document.querySelector('.mm[data-m="auto"]').click(); const s = document.getElementById('micEng'); s.value = 'whisper'; s.dispatchEvent(new Event('change')); document.getElementById('mic').click(); })()`);
    await sleep(1200);
    const mid = await state();
    await sleep(10000);
    const end = await state();
    log('RESULT whisper-file ' + f, {midLive: mid.live, endLive: end.live, status: end.status, last: await ev(`window.__wh.last()`)});
  }
  await ev(`(() => { window.__whFile = ''; localStorage.removeItem('pd_groqKey'); const s = document.getElementById('micEng'); s.value = 'vosk'; s.dispatchEvent(new Event('change')); })()`);

  // 6) calendar, lunar date, holidays, note + reminders
  await ev(`document.querySelector('#nav button[data-v=cal]').click()`);
  await sleep(500);
  log('calendar today', await ev(`({title: document.getElementById('dayTitle').textContent, lunar: document.getElementById('dayLunar').textContent, cells: document.querySelectorAll('#calGrid .cd[data-d]').length})`));
  await ev(`(() => { const s = document.getElementById('calJump'); s.value = '2027-02'; s.dispatchEvent(new Event('change')); document.querySelector('.cd[data-d="2027-02-06"]').click(); })()`);
  await sleep(300);
  log('RESULT tet-2027-lunar', await ev(`document.getElementById('dayLunar').textContent`));
  const noteDay = await ev(`(() => { const t = new Date(); t.setDate(t.getDate() + 5); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); })()`);
  await ev(`(() => { document.getElementById('calToday').click(); const s = document.getElementById('calJump'); s.value = '${noteDay}'.slice(0, 7); s.dispatchEvent(new Event('change')); document.querySelector('.cd[data-d="${noteDay}"]').click(); document.getElementById('noteTx').value = 'Thử nhắc lịch: họp nhóm lúc 9 giờ'; document.getElementById('noteSave').click(); })()`);
  await sleep(4000);
  log('note saved toast', await state());
  log('RESULT pending-reminders', await ev(`window.capacitorLocalNotifications.LocalNotifications.getPending().then(r => r.notifications.map(n => n.id + ' ' + n.title + ' @ ' + (n.schedule && n.schedule.at)))`));
  await ev(`(() => { document.querySelector('#nav button[data-v=hol]').click(); const s = document.getElementById('hCountry'); s.value = 'JP'; s.dispatchEvent(new Event('change')); const c = document.getElementById('hShow'); c.checked = true; c.dispatchEvent(new Event('change')); })()`);
  await sleep(300);
  log('RESULT holidays-jp', await ev(`document.getElementById('hCount').textContent + ' | ' + document.getElementById('hShown').textContent`));
  await ev(`document.querySelector('#nav button[data-v=ph]').click()`);
  await sleep(300);
  log('RESULT phrase-groups', await ev(`document.querySelectorAll('#phGroups .chip').length + ' groups / ' + document.querySelectorAll('#phTopics .chip').length + ' sub-topics'`));
  log('RESULT engine-at-end', await ev(`document.getElementById('micEng').value`));
  ws.close();
}
main().catch(e => { console.log('CDP-TEST ERROR', e && e.message); }).finally(() => process.exit(0));
