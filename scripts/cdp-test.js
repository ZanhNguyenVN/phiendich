// Drives the app's WebView on the emulator through Chrome DevTools: taps the mic, stops it, and tests the speaker.
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const list = await (await fetch('http://127.0.0.1:9222/json')).json();
  const page = list.find(p => p.type === 'page') || list[0];
  if (!page) throw new Error('no page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const waiting = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && waiting[d.id]) { waiting[d.id](d); delete waiting[d.id]; } };
  const ev = expr => new Promise(res => { const i = ++id; waiting[i] = d => res(d.result && d.result.result ? d.result.result.value : d); ws.send(JSON.stringify({id: i, method: 'Runtime.evaluate', params: {expression: expr, awaitPromise: true, returnByValue: true}})); });
  const state = () => ev(`({status: document.getElementById('status').textContent, live: document.getElementById('booth').classList.contains('live'), toast: document.getElementById('toast').textContent, diag: document.getElementById('diag').textContent})`);
  const log = (label, v) => console.log('CDP-TEST', label, JSON.stringify(v));

  await sleep(1000);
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
  await sleep(12000);
  const afterSilence = await state();
  log('mic after 12s silence', afterSilence);
  log('RESULT mic-ends-itself', !afterSilence.live);

  // 3) speaker: English and Chinese test voices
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
  ws.close();
}
main().catch(e => { console.log('CDP-TEST ERROR', e && e.message); }).finally(() => process.exit(0));
