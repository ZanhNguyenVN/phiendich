// Drives the app's WebView on the emulator through Chrome DevTools: taps the mic, stops it, and tests the speaker.
const sleep = ms => new Promise(r => setTimeout(r, ms));
const {execSync} = require('child_process');
const fs = require('fs');
fs.mkdirSync('shots', {recursive: true});
const shot = name => { try { execSync('adb exec-out screencap -p > shots/' + name + '.png'); } catch (e) { console.log('CDP-TEST SHOT-FAIL ' + name); } };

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
  log('start', await state());
  shot('01-dich');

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
  // holding a speaker button stops reading
  await ev(`document.querySelector('#cards .play').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}))`);
  await sleep(800);
  log('RESULT hold-stops', await ev(`({on: !!document.querySelector('#cards .play.on'), toast: document.getElementById('toast').textContent})`));
  await ev(`document.dispatchEvent(new PointerEvent('pointerup', {bubbles: true}))`);
  // 5b) the online voice
  await ev(`(() => { const t = document.getElementById('ttsSrc'); t.value = 'online'; t.dispatchEvent(new Event('change')); const s = document.getElementById('vLang'); s.value = 'vi'; s.dispatchEvent(new Event('change')); document.getElementById('vTest').click(); })()`);
  await sleep(4000);
  log('RESULT online-voice', await ev(`window.__ttsOnline + ' | ' + document.getElementById('toast').textContent`));
  // each tap on the same speaker reads the text another way
  const styles = [];
  for (let i = 0; i < 2; i++) { await ev(`document.getElementById('vTest').click()`); await sleep(1500); styles.push(await ev(`window.__speakStyle() + ' | ' + document.getElementById('toast').textContent`)); await sleep(3500); }
  log('RESULT speak-styles', styles);
  await ev(`(() => { const t = document.getElementById('ttsSrc'); t.value = 'auto'; t.dispatchEvent(new Event('change')); })()`);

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
  await ev(`(() => { document.querySelector('#v-cal .calseg [data-go=hol]').click(); const s = document.getElementById('hCountry'); s.value = 'JP'; s.dispatchEvent(new Event('change')); const c = document.getElementById('hShow'); c.checked = true; c.dispatchEvent(new Event('change')); })()`);
  await sleep(300);
  log('RESULT holidays-jp', await ev(`document.getElementById('hCount').textContent + ' | ' + document.getElementById('hShown').textContent`));
  await ev(`document.querySelector('#nav button[data-v=ph]').click()`);
  await sleep(300);
  log('RESULT phrase-groups', await ev(`document.querySelectorAll('#phGroups .chip').length + ' groups / ' + document.querySelectorAll('#phTopics .chip').length + ' sub-topics'`));
  await sleep(2500); shot('03-cau-mau');
  await ev(`window.__show('hol')`); await sleep(400); shot('05-le-hoi');
  await ev(`document.querySelector('#hList .hrow').click()`); await sleep(600); shot('05b-trang-le-hoi');
  log('RESULT festival-page', await ev(`({open: !document.getElementById('fest').hidden, title: document.getElementById('fTitle').textContent, when: document.getElementById('fCount').textContent + ' | ' + document.getElementById('fWhen').textContent, art: document.getElementById('fHero').style.backgroundImage.length})`));
  // the story under the festival, opened for Halloween in Japan
  await ev(`window.__openFest(PD_HOL.ev.find(e => e[0] === 'JP' && /Halloween/.test(e[1]) && e[3] >= new Date().toISOString().slice(0, 10)))`); await sleep(600);
  await ev(`document.querySelector('#fest .sheet-card').scrollTop = document.getElementById('fStory').offsetTop - 40`); await sleep(400); shot('05c-cau-chuyen');
  await ev(`document.querySelector('#fest .sheet-card').scrollTop = document.querySelector('#fStory .greet').offsetTop - 40`); await sleep(400); shot('05d-ket-noi');
  log('RESULT festival-story', await ev(`({shown: !document.getElementById('fStory').hidden, parts: [...document.querySelectorAll('#fStory b.lb')].map(b => b.textContent).join(', '), greet: (document.querySelector('#fStory .greet .tx') || {}).textContent, related: document.querySelectorAll('#fStory [data-r]').length})`));
  await ev(`document.querySelector('#fStory [data-r]').click()`); await sleep(500);
  log('RESULT festival-related', await ev(`document.getElementById('fTitle').textContent + ' | ' + document.getElementById('fCountry').textContent`));
  await ev(`document.querySelector('#fest .fclose').click()`); await sleep(300);
  await ev(`window.__show('cal')`); await sleep(400); shot('04-lich');
  await ev(`window.__show('gm')`); await sleep(400);
  // 6b) Vạn Tượng Kỳ cards: official data over the network, translations, pictures, awakened form, picker, crafting tree
  let wx = null;
  for (let i = 0; i < 40; i++) { wx = await ev(`window.WXQ && window.WXQ.data ? [window.WXQ.data.H.length, window.WXQ.data.T.length, window.WXQ.data.Q.length, window.WXQ.data.E.length, window.WXQ.data.L.length].join('/') : document.getElementById('wxStat').textContent`); if (/^\d+\//.test(wx || '')) break; await sleep(1000); }
  log('RESULT wxq-data', wx);
  await sleep(3000); shot('06-game');
  log('RESULT wxq-untranslated-names', await ev(`(() => { const D = window.WXQ.data; if (!D) return 'no data'; const all = [...D.H, ...D.T, ...D.Q, ...D.E]; const miss = all.filter(c => !window.WXQ_VI[window.WXQ.hash(window.WXQ.clean(c.n))]); return miss.length + ' of ' + all.length + (miss.length ? ': ' + miss.slice(0, 8).map(c => c.n).join(',') : ''); })()`));
  log('RESULT wxq-talent-groups', await ev(`(() => { const T = window.WXQ.data.T, m = {}; T.forEach(c => { const k = c.cp ? 'cap' : c.fx.length ? c.fx.join('+') : 'chung'; m[k] = (m[k] || 0) + 1; }); const cl = {}; T.forEach(c => { cl[c.cl] = (cl[c.cl] || 0) + 1; }); return JSON.stringify({phe: m, bac: cl}); })()`));
  // 6c) Đội hình (DataWXQ snapshot): names match the official cards, portraits load, charts, one lineup, one lord, one hero
  log('RESULT wxq-lu-match', await ev(`(() => { const LU = window.WXQ.lu, D = window.WXQ.data; if (!D) return 'no data'; const H = new Set(D.H.map(h => h.n)), Ls = new Set(D.L.map(l => l.n)), hs = new Set(), cs = new Set(), qs = new Set(); LU.L.forEach(o => { o.h.forEach(h => hs.add(h[0])); o.hs.forEach(h => hs.add(h[0])); o.bd.forEach(b => b.forEach(c => { hs.add(c[2]); c[4].forEach(n => qs.add(n)); })); o.tal.concat(o.eff).forEach(x => cs.add(x[0])); o.se.forEach(x => qs.add(x[0])); o.u.forEach(u => u[2].forEach(n => qs.add(n))); }); const all = new Set([...D.T, ...D.E, ...D.Q].map(c => c.n)), Q = new Set(D.Q.map(c => c.n)); const mh = [...hs].filter(n => !H.has(n)), ml = Object.keys(LU.K).filter(n => !Ls.has(n)), mc = [...cs].filter(n => !all.has(n)), mq = [...qs].filter(n => !Q.has(n)); return 'heroes ' + (hs.size - mh.length) + '/' + hs.size + (mh.length ? ' miss ' + mh.join(',') : '') + '; lords ' + (22 - ml.length) + '/22' + (ml.length ? ' miss ' + ml.join(',') : '') + '; cards ' + (cs.size - mc.length) + '/' + cs.size + (mc.length ? ' miss ' + mc.slice(0, 10).join(',') : '') + '; items ' + (qs.size - mq.length) + '/' + qs.size + (mq.length ? ' miss ' + mq.slice(0, 10).join(',') : ''); })()`));
  await ev(`(() => { const f = window.WXQ.state.f.D || (window.WXQ.state.f.D = {}); Object.assign(f, {s: '', k: '', a: '', b: '', hs: [], vw: 'card', m: 'pick'}); window.WXQ.select('D', 'all'); document.querySelector('main').scrollTop = 0; })()`); await sleep(5000); shot('06n-doi-hinh');
  const luTo = sel => ev(`(() => { const m = document.querySelector('main'), e = document.querySelector('${sel}'); if (e) m.scrollTop += e.getBoundingClientRect().top - 170; })()`);
  await luTo('#luList .lucards'); await sleep(2500); shot('06o-the-doi-hinh');
  log('RESULT wxq-lu-overview', await ev(`(() => { const im = [...document.querySelectorAll('#wxView .lucard .lutu img')], it = [...document.querySelectorAll('#wxView .lucard .its img')], ok = l => l.filter(i => i.complete && i.naturalWidth > 0).length; return document.querySelectorAll('#wxView .lucard').length + ' cards, ' + ok(im) + '/' + im.length + ' portraits, ' + ok(it) + '/' + it.length + ' item icons, ' + document.querySelectorAll('#luScat image').length + ' scatter points'; })()`));
  await ev(`document.querySelector('#wxView [data-luv="list"]').click()`); await sleep(1500); await luTo('#wxView .lurk'); await sleep(1200); shot('06o2-bang-xep-hang');
  await ev(`document.querySelector('#wxView [data-luv="card"]').click()`); await sleep(1200);
  await luTo('#luScat'); await sleep(1500); shot('06p-bieu-do');
  await luTo('#luTiers'); await sleep(1500); shot('06q-bac-ky-thu');
  const tiers = {}; for (const m of ['s', 'p', 't']) { await ev(`document.querySelector('#wxView [data-lutm="${m}"]').click()`); await sleep(700); tiers[m] = await ev(`[...document.querySelectorAll('#wxView .lutr')].map(r => r.querySelector('.lutier').textContent + r.querySelectorAll('.lutc').length).join(' ')`); }
  log('RESULT wxq-lu-tiers', JSON.stringify(tiers));
  await ev(`document.querySelector('#wxView [data-lutm="p"]').click()`); await sleep(800); await luTo('#luTiers'); await sleep(800); shot('06q2-bac-pho-bien');
  await ev(`(() => { const o = window.WXQ.luList()[0]; window.WXQ.select('D', o.id); document.querySelector('main').scrollTop = 0; })()`); await sleep(4000); shot('06r-mot-doi-hinh');
  log('RESULT wxq-lu-lineup', await ev(`({title: document.getElementById('wxTitle').textContent, team: document.querySelectorAll('#wxView .lutm.big .lutu').length, tabs: [...document.querySelectorAll('#wxView [data-lut]')].map(b => b.textContent).join(','), steps: document.querySelectorAll('#wxView .lusteps li').length, rounds: document.querySelectorAll('#wxView .luform .fr').length, portraits: [...document.querySelectorAll('#wxView .lutm.big img')].filter(i => i.complete && i.naturalWidth > 0).length})`));
  await luTo('#wxView .lusteps'); await sleep(800); shot('06s-cach-van-hanh');
  await luTo('#wxView .luform'); await sleep(800); shot('06t-qua-trinh');
  const tabMiss = {}, tabRes = {}, tabShot = {vr: 'bien-the', hs: 'tuong', se: 'trang-bi', eq: 'bo-3-mon', lv: 'nguon-cap', au: 'dau-gia', k: 'ky-thu', sk: 'bi-ky', tal: 'thien-phu', eff: 'hieu-ung', ic: 'so-trang-bi', fm: 'thanh-hinh', bd: 'ban-co'};
  for (const [t, nm] of Object.entries(tabShot)) {
    const ok = await ev(`(() => { const b = document.querySelector('#wxView [data-lut="${t}"]'); if (!b) return false; b.click(); return true; })()`);
    if (!ok) { tabRes[t] = 'none'; continue; }
    await sleep(1800); await luTo('#wxView .lutabs'); await sleep(900); shot('06u-tab-' + nm);
    const miss = await ev(`[...new Set([...document.querySelectorAll('#wxView .lutab .none')].map(x => x.title).filter(Boolean))].join(',')`); if (miss) tabMiss[t] = miss;
    tabRes[t] = await ev(`(() => { const im = [...document.querySelectorAll('#wxView .lutab img')]; return document.querySelectorAll('#wxView .lutab .lusr, #wxView .lutab .lubr, #wxView .lutab .luvr, #wxView .lutab .lubd2 button.bt, #wxView .lutab .lufm').length + ' rows, ' + document.querySelectorAll('#wxView .lutab .lutc2, #wxView .lutab .lufc').length + ' controls, ' + im.filter(i => i.complete && i.naturalWidth > 0).length + '/' + im.length + ' img'; })()`);
  }
  log('RESULT wxq-lu-tabs', JSON.stringify(tabRes));
  log('RESULT wxq-lu-letter-tiles', JSON.stringify(tabMiss));
  log('RESULT wxq-lu-auction', await ev(`(() => { document.querySelector('#wxView [data-lut="fm"]').click(); return [...document.querySelectorAll('#wxView .lufm-au span')].map(x => x.textContent.split(' · ')[0]).join(' | ') + ' || ' + (document.querySelector('#wxView [data-lut="au"]') ? (document.querySelector('#wxView [data-lut="au"]').click(), document.querySelector('#wxView .lutab .wxnote').textContent.slice(0, 40)) : ''); })()`));
  await ev(`(() => { const l = window.WXQ.data.L.find(x => x.n === '香香') || window.WXQ.data.L[0]; window.WXQ.select('L', l.i); document.querySelector('main').scrollTop = 0; })()`); await sleep(3000);
  await luTo('#wxView .lunote'); await sleep(1200); shot('06v-ky-thu-cach-dung');
  log('RESULT wxq-lu-lord', await ev(`({title: document.getElementById('wxTitle').textContent, tiers: [...document.querySelectorAll('#wxView .lukpi .lutier')].map(e => e.textContent).join(''), note: ((document.querySelector('#wxView .lunote p') || {}).textContent || '').slice(0, 60), used: document.querySelectorAll('#wxView .lukl .lurow').length})`));
  log('RESULT wxq-lu-lord-list', await ev(`({rows: document.querySelectorAll('#wxView .lukl .lurow').length, want: (window.WXQ.lu.KL['香香'] || []).length})`));
  await ev(`(() => { const o = window.WXQ.lu.E.find(x => x.by === '阿离' && window.WXQ.lu.DT[x.key] && window.WXQ.lu.DT[x.key].lord === '阿离'); window.WXQ.select('D', o.id); document.querySelector('main').scrollTop = 0; })()`); await sleep(3500); shot('06w-doi-theo-ky-thu');
  log('RESULT wxq-lu-perlord', await ev(`({entries: window.WXQ.lu.E.length, title: document.getElementById('wxTitle').textContent, tabs: document.querySelectorAll('#wxView [data-lut]').length, rounds: document.querySelectorAll('#wxView .luform .fr').length, by: ((document.querySelector('#wxView .lubyn') || {}).textContent || '').slice(0, 60)})`));
  await ev(`(() => { const f = window.WXQ.state.f.D; Object.assign(f, {s: 'all', k: '', n: '100', vw: 'card'}); window.WXQ.select('D', 'all'); })()`); await sleep(2500); await luTo('#luList .lucards'); await sleep(1500); shot('06x-tat-ca-doi-hinh');
  log('RESULT wxq-lu-all', await ev(`document.querySelectorAll('#wxView .lucard').length + ' cards shown of ' + window.WXQ.luList().length + ' in all lineups'`));
  await ev(`(() => { const f = window.WXQ.state.f.D; f.hs = ['周瑜']; window.WXQ.select('D', 'all'); })()`); await sleep(2000); await luTo('#luList'); await sleep(1200); shot('06y-loc-theo-tuong');
  log('RESULT wxq-lu-hero-filter', await ev(`(() => { const l = window.WXQ.luList(); return l.length + ' lineups with Chu Du, all have him: ' + l.every(o => o.h.some(h => h[0] === '周瑜')); })()`));
  await ev(`(() => { const f = window.WXQ.state.f.D; f.hs = []; f.b = '三分之地'; window.WXQ.select('D', 'all'); })()`); await sleep(1500);
  log('RESULT wxq-lu-ban', await ev(`(() => { const H = {}; window.WXQ.data.H.forEach(h => { H[h.n] = h.f; }); const l = window.WXQ.luList(); return l.length + ' lineups when Tam Phan is banned, none uses its heroes: ' + l.every(o => !o.h.some(h => H[h[0]] === '三分之地')); })()`));
  await ev(`(() => { const f = window.WXQ.state.f.D; Object.assign(f, {s: '', k: '', b: '', hs: []}); })()`);
  await ev(`(() => { window.WXQ.select('T', window.WXQ.data.T.find(c => c.cp).i); document.querySelector('main').scrollTop = 0; })()`); await sleep(2500); shot('06l-thien-phu');
  await ev(`document.getElementById('wxPickBtn').click()`); await sleep(3500); shot('06m-chon-thien-phu');
  await ev(`document.querySelector('#wxPick [data-close]').click()`); await sleep(300);
  log('RESULT wxq-untranslated-texts', await ev(`(() => { const D = window.WXQ.data; if (!D) return 'no data'; const V = window.WXQ_VI, h = s => window.WXQ.hash(window.WXQ.clean(s)); let n = 0, m = 0; for (const c of [...D.H, ...D.T, ...D.Q, ...D.E]) for (const t of [c.d, c.aw && c.aw.d, c.sk && c.sk.d, ...((c.sk && c.sk.lv) || []).map(x => x[1])]) { if (!t || !window.WXQ.clean(t)) continue; n++; if (!V[h(t)]) m++; } return m + ' of ' + n; })()`));
  await ev(`(() => { const c = window.WXQ.data.H.find(x => x.n === '盘古') || window.WXQ.data.H[0]; window.WXQ.select('H', c.i); document.querySelector('main').scrollTop = 0; })()`); await sleep(4000); shot('06b-the-tuong');
  log('RESULT wxq-hero', await ev(`({title: document.getElementById('wxTitle').textContent, card: (document.querySelector('#wxView .cardimg') || {}).naturalWidth || 0, passive: (document.querySelector('#wxView .wxtx') || {}).textContent, awakened: (document.querySelector('#wxView .wxbox.gold .wxtx') || {}).textContent, dark: document.querySelector('main').classList.contains('wxmode')})`));
  await ev(`document.querySelector('#wxView [data-aw="1"]').click()`); await sleep(3500); shot('06c-thuc-tinh');
  log('RESULT wxq-awakened-card', await ev(`({gold: document.querySelector('#wxView .wxd-card').classList.contains('aw'), card: (document.querySelector('#wxView .cardimg') || {}).naturalWidth || 0})`));
  await ev(`document.querySelector('main').scrollTop = document.querySelector('#wxView .wxbox.gold').offsetTop - 140`); await sleep(500); shot('06d-noi-tai');
  await ev(`document.querySelector('main').scrollTop = document.querySelector('#wxView .wxsk-h').offsetTop - 140`); await sleep(500); shot('06e-ky-nang');
  await ev(`document.getElementById('wxPickBtn').click()`); await sleep(3500); shot('06f-chon-tuong');
  log('RESULT wxq-picker', await ev(`(() => { const im = [...document.querySelectorAll('#wxPkGrid .wxpt img')]; return im.length + ' tiles, ' + im.slice(0, 16).filter(i => i.complete && i.naturalWidth > 0).length + '/16 pictures'; })()`));
  await ev(`document.querySelector('#wxPick [data-close]').click()`); await sleep(300);
  await ev(`document.querySelector('#wxCats [data-cat="Q"]').click()`); await sleep(2500); shot('06g-trang-bi');
  await ev(`document.getElementById('wxPickBtn').click()`); await sleep(300);
  await ev(`document.querySelector('#wxPick [data-mode="tree"]').click()`); await sleep(300);
  await ev(`document.querySelector('#wxPick [data-tree]').click()`); await sleep(2500); shot('06h-cay-ren');
  log('RESULT wxq-tree', await ev(`[...document.querySelectorAll('#wxPick .wxtr')].map(t => t.querySelector('b').textContent + ':' + t.querySelector('small').textContent).join(' | ')`));
  await ev(`document.querySelector('#wxPick [data-close]').click()`); await sleep(300);
  await ev(`document.querySelector('#wxCats [data-cat="L"]').click()`); await sleep(2500); shot('06i-ky-thu');
  await ev(`document.querySelector('#wxCats [data-cat="S"]').click()`); await sleep(2500); shot('06j-thay-doi');
  log('RESULT wxq-changes', await ev(`[...document.querySelectorAll('#wxView .wxbox h3')].map(h => h.textContent.replace(/\\s+/g, ' ')).join(' | ')`));
  await ev(`document.querySelector('#wxCats [data-cat="N"]').click()`); await sleep(6000);
  log('RESULT wxq-news', await ev(`(() => { const v = document.getElementById('wxView'); return (v.querySelector('h2') || {}).textContent + ' | ' + v.querySelectorAll('.nwi').length + ' items | ' + ((v.querySelector('.wxempty') || {}).textContent || '').slice(0, 90); })()`));
  shot('06z-moi-cap-nhat');
  // Xếp hạng chung and Mẹo
  await ev(`document.querySelector('#wxCats [data-cat="R"]').click()`); await sleep(1200); shot('06zr-xep-hang');
  log('RESULT wxq-rank', await ev(`(() => { const v = document.getElementById('wxView'); return v.querySelectorAll('.rkr').length + ' rows | ' + [...v.querySelectorAll('.rkr .mid b')].slice(0, 3).map(b => b.textContent).join(' / '); })()`));
  await ev(`document.querySelector('[data-rkt="au"]').click()`); await sleep(800); shot('06zs-xep-hang-dau-gia');
  await ev(`document.querySelector('#wxCats [data-cat="M"]').click()`); await sleep(5000); shot('06zt-meo');
  log('RESULT wxq-tips', await ev(`(() => { const v = document.getElementById('wxView'); return v.querySelectorAll('.tip').length + ' tips | ' + ((v.querySelector('.wxempty') || {}).textContent || ''); })()`));
  // Cuồng triều kim cương: the guide, the calculator, the cards it unlocks (from the official data)
  await ev(`document.querySelector('#wxCats [data-cat="Z"]').click()`); await sleep(800); shot('06za-kim-cuong');
  log('RESULT wxq-dz', await ev(`(() => { const v = document.getElementById('wxView'); return [...v.querySelectorAll('.wxbox h3')].map(h => h.textContent.replace(/\\s+/g, ' ')).join(' | ') + ' || ' + (document.getElementById('dzOut') || {}).innerText; })()`));
  await ev(`(() => { const b = document.getElementById('dzCalcBox'); b.scrollIntoView({block: 'start'}); return 1; })()`); await sleep(400); shot('06zb-kim-cuong-tinh');
  await ev(`document.querySelector('#wxCats [data-cat="H"]').click()`); await sleep(300);
  await ev(`document.querySelector('#gmSeg [data-g="dict"]').click()`); await sleep(400); shot('06k-tu-dien');
  log('RESULT wxq-dict-light', await ev(`!document.querySelector('main').classList.contains('wxmode')`));
  await ev(`document.querySelector('#gmSeg [data-g="cards"]').click()`); await sleep(300);
  await ev(`window.__show('hi')`); await sleep(400); shot('02-lich-su');

  // 7) work tab: world clock and meeting planner
  await ev(`(() => { window.__show('wk'); document.querySelector('#wkSeg [data-w=clock]').click(); })()`);
  await sleep(600); shot('08-gio-the-gioi');
  log('RESULT world-clock', await ev(`({home: window.__wc.HOME, rows: [...document.querySelectorAll('#wcList .wcrow')].map(r => r.innerText.replace(/\s+/g, ' ')).slice(0, 3), suggest: document.getElementById('wcSuggest').textContent})`));
  await ev(`(() => { const s = document.getElementById('wcSlider'); s.value = 30; s.dispatchEvent(new Event('input')); document.getElementById('wcToCal').click(); })()`);
  await sleep(2500);
  log('RESULT meeting-to-calendar', await ev(`document.getElementById('toast').textContent + ' | ' + JSON.parse(localStorage.getItem('pd_notes'))[document.getElementById('wcDate').value]`));

  // 8) voice notes: typed text saves into the calendar; the mic must not get stuck
  await ev(`document.querySelector('#wkSeg [data-w=voice]').click()`);
  await sleep(300);
  await ev(`document.getElementById('vnMic').click()`);
  await sleep(2500);
  log('voice-note mic 2.5s', await ev(`({live: document.getElementById('vnMic').classList.contains('live'), status: document.getElementById('vnStatus').textContent})`));
  await ev(`document.getElementById('vnMic').click()`);
  await sleep(5000);
  log('RESULT voice-note-mic-stops', await ev(`({live: document.getElementById('vnMic').classList.contains('live'), status: document.getElementById('vnStatus').textContent})`));
  await ev(`(() => { document.getElementById('vnText').value = 'Gọi lại cho anh Minh về hợp đồng'; document.getElementById('vnText').dispatchEvent(new Event('input')); document.getElementById('vnSave').click(); })()`);
  await sleep(2500);
  log('RESULT voice-note-saved', await ev(`document.getElementById('vnStatus').textContent + ' | ' + JSON.parse(localStorage.getItem('pd_notes'))[document.getElementById('vnDate').value]`));
  shot('09-ghi-chu-noi');

  // 9) text scan: ML Kit on images with Chinese, Japanese, Korean and a Vietnamese business card
  for (const f of ['ocr-cn.png', 'ocr-ja.png', 'ocr-ko.png', 'ocr-vi.png']) {
    log('RESULT ocr ' + f, await ev(`window.__ocr.recognize({path: '${f}', script: 'auto'}).then(r => r.script + ' | ' + r.text.split(String.fromCharCode(10)).join(' / ')).catch(e => 'ERR ' + e.message)`));
  }
  await ev(`(() => { document.querySelector('#wkSeg [data-w=scan]').click(); })()`);
  await ev(`window.__readImage('ocr-card.png')`);
  await sleep(500);
  log('RESULT ocr-card', await ev(`({shown: !document.getElementById('ocrCard').hidden, name: document.getElementById('cName').value, company: document.getElementById('cCompany').value, title: document.getElementById('cTitle').value, phone: document.getElementById('cPhone').value, email: document.getElementById('cEmail').value, web: document.getElementById('cWeb').value, status: document.getElementById('ocrStatus').textContent})`));
  shot('07-quet-chu');
  await ev(`document.getElementById('ocrTr').click()`);
  await sleep(4000);
  log('RESULT ocr-translate', await ev(`document.getElementById('ocrOut').innerText.slice(0, 200)`));
  // a shop sign: the translation is written over the photo, in place of the Chinese, at the same size
  await ev(`(() => { const s = document.getElementById('ocrTrLang'); s.value = 'vi'; s.dispatchEvent(new Event('change')); })()`);
  await ev(`window.__readImage('ocr-sign.png', window.Capacitor.convertFileSrc('/data/data/vn.zanh.phiendich/files/ocr-sign.png'))`);
  for (let i = 0; i < 30 && (await ev(`window.__pic().state`)) !== 'done'; i++) await sleep(1000);
  log('RESULT photo-translate', await ev(`JSON.stringify(window.__pic())`));
  await ev(`document.getElementById('ocrPicBox').scrollIntoView({block: 'start'})`); await sleep(500); shot('07b-anh-dich');
  await ev(`document.querySelector('#ocrPicBar [data-pv=org]').click()`); await sleep(400); shot('07c-anh-goc');
  await ev(`document.querySelector('#ocrPicBar [data-pv=tr]').click()`);
  await ev(`window.__picView.open()`); await sleep(500); shot('07d-anh-toan-man-hinh');
  log('RESULT photo-view', await ev(`({open: !document.getElementById('picView').hidden, w: document.getElementById('picBig').width})`));
  await ev(`document.getElementById('picClose').click()`);

  // 9) video translation: open the test video, listen and read, then make the new video
  await ev(`(() => { window.__show('wk'); document.querySelector('#wkSeg [data-w=video]').click(); return 1; })()`); await sleep(500);
  log('RESULT vs-open', await ev(`window.__vsOpen('/data/data/vn.zanh.phiendich/files/vs-test.mp4').then(i => JSON.stringify(i)).catch(e => 'ERR ' + e.message)`));
  shot('09a-dich-video');
  // the phone's Google recognizer first (the on-phone listening is checked in step 10)
  await ev(`(() => { window.__engine0 = document.getElementById('vsEngine').value; document.getElementById('vsEngine').value = 'google'; window.__vsRun(); return 1; })()`);
  log('RESULT vs-engine-default', await ev(`window.__engine0`));
  for (let i = 0; i < 90 && (await ev(`window.__vs.busy`)); i++) await sleep(2000);
  log('RESULT vs-result', await ev(`JSON.stringify({info: document.getElementById('vsInfo').textContent, subs: window.__vs.subs.map(x => [x.s, x.e, x.src, x.vi]), boxes: window.__vs.boxes.map(x => [x.s, x.e, x.src, x.vi, x.bg, x.fg, x.cover])})`));
  // the request for Claude, through the phone's clipboard and back, then an answer applied
  log('RESULT vs-ai', await ev(`(async () => { const ab = document.querySelector('[data-aicopy="0"]'); ab.dataset.noopen = '1'; ab.click(); await new Promise(r => setTimeout(r, 800)); const p = await window.__vsPlugin.paste(); const n = window.__vsApplyAi('1. Câu thử từ Claude'); return JSON.stringify({copied: p.text.length, same: p.text === window.__vsLastPrompt, lines: (p.text.match(/^\\d+\\. \\[/gm) || []).length, applied: n, note: document.getElementById('vsAiNote').textContent}); })()`));
  await ev(`(() => { const v = document.getElementById('vsVideo'); v.currentTime = 6.5; return 1; })()`); await sleep(1500);
  await ev(`(() => { document.getElementById('vsReview').scrollIntoView({block: 'start'}); return 1; })()`); await sleep(500); shot('09b-xem-thu');
  // if the emulator heard nothing, one line by hand so the subtitle drawing is tested too
  await ev(`(() => { if (!window.__vs.subs.length) window.__vs.subs.push({s: 1000, e: 6000, src: '测试', vi: 'Giết địch xong thì máu còn ít, thử phụ đề tiếng Việt'}); return 1; })()`);
  await ev(`(() => { window.__vsMake(); return 1; })()`);
  for (let i = 0; i < 90 && (await ev(`window.__vs.busy`)); i++) await sleep(2000);
  log('RESULT vs-saved-job', await ev(`(() => { const j = JSON.parse(localStorage.getItem('pd_vs_job') || 'null'); return j ? j.stage + ' ' + j.subs.length + ' subs ' + j.boxes.length + ' boxes' : 'none'; })()`));
  log('RESULT vs-make', await ev(`JSON.stringify({out: window.__vs.out, info: document.getElementById('vsInfo').textContent, done: document.getElementById('vsDoneTx').textContent})`));
  await ev(`(() => { document.getElementById('vsDone').scrollIntoView({block: 'center'}); return 1; })()`); await sleep(400); shot('09c-xong');
  // read the new video back: its frames should carry the Vietnamese
  log('RESULT vs-check', await ev(`window.__vs.out ? window.__vsPlugin.frames({path: window.__vs.out.uri, script: 'latin', every: 3000}).then(r => r.frames.map(f => f.t + ':' + (f.same ? '(same)' : (f.l || []).map(l => l[4] + ' #' + ((l[5] || 0).toString(16))).join(' / '))).join(' | ')).catch(e => 'ERR ' + e.message) : 'no video'`));
  // 10) listening on the phone: download the model once, then listen to the test video with it
  log('RESULT asr-info', await ev(`window.__vsPlugin.asrInfo().then(r => JSON.stringify(r)).catch(e => 'ERR ' + e.message)`));
  await ev(`(() => { window.__asrGot = 'waiting'; window.__vsAsrGet().then(r => { window.__asrGot = String(r); }).catch(e => { window.__asrGot = 'ERR ' + e.message; }); return 1; })()`);
  const tg = Date.now();
  for (let i = 0; i < 150 && (await ev(`window.__asrGot`)) === 'waiting'; i++) await sleep(2000);
  log('RESULT asr-get', {got: await ev(`window.__asrGot`), sec: Math.round((Date.now() - tg) / 1000), note: await ev(`document.getElementById('vsAsrNote').textContent`)});
  await ev(`(() => { const s = document.getElementById('vsEngine'); s.value = 'offline'; s.onchange(); window.__vsRun(); return 1; })()`);
  const ta = Date.now();
  for (let i = 0; i < 90 && (await ev(`window.__vs.busy`)); i++) await sleep(2000);
  log('RESULT vs-offline', {sec: Math.round((Date.now() - ta) / 1000), info: await ev(`document.getElementById('vsInfo').textContent`), subs: await ev(`JSON.stringify(window.__vs.subs.map(x => [x.s, x.e, x.src, x.vi]))`)});
  ws.close();
}
main().catch(e => { console.log('CDP-TEST ERROR', e && e.message); }).finally(() => process.exit(0));
