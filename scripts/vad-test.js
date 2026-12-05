// Checks the Whisper speech detector on made-up loudness sequences (one value per 100 ms).
const V = require('../www/vad.js');
let fails = 0;
function run(name, levels, expect) {
  const v = V.create(); let t = 0, stopAt = null;
  for (const r of levels) {
    t += 100; V.step(v, r, t);
    if (stopAt === null && v.spoke && t - v.lastVoice > 1300) stopAt = t;   // the app's "Tự dừng" rule
  }
  const got = {spoke: v.spoke, silent: V.silent(v), stopAt};
  const ok = Object.keys(expect).every(k => expect[k] === true ? got[k] !== null && got[k] !== false : expect[k] === got[k]);
  if (!ok) fails++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + ' ' + JSON.stringify(got));
}
const rep = (x, n) => Array(n).fill(x);
const speech = (n, lo, hi) => Array.from({length: n}, (_, i) => lo + ((i * 37) % 10) / 10 * (hi - lo));

run('quiet room, pause, then talk', [...rep(40, 8), ...speech(25, 500, 1500), ...rep(40, 20)], {spoke: true, stopAt: true, silent: false});
run('talks the moment the mic opens', [...speech(30, 450, 900), ...rep(45, 20)], {spoke: true, stopAt: true, silent: false});
run('soft voice in a quiet room', [...rep(15, 6), ...speech(25, 180, 320), ...rep(15, 20)], {spoke: true, stopAt: true, silent: false});
run('noisy cafe, loud speech', [...speech(10, 500, 700), ...speech(25, 2200, 4000), ...speech(20, 500, 700)], {spoke: true, stopAt: true, silent: false});
run('mic gives no sound (another app holds it)', rep(0, 60), {spoke: false, stopAt: null, silent: true});
run('steady room hum only', speech(80, 60, 90), {spoke: false, stopAt: null, silent: false});
run('one click only', [...rep(30, 10), 3000, ...rep(30, 30)], {spoke: false, stopAt: null});
run('long sentence keeps going (no early stop)', [...rep(40, 5), ...speech(120, 600, 1600)], {spoke: true, stopAt: null});

const P = 'Câu nói tiếng Việt có dấu, có thể có từ trong game như Vạn Tượng Kỳ, Lý Bạch, GG.';
const inv = [
  ['Hãy subscribe cho kênh Ghiền Mì Gõ Để không bỏ lỡ những video hấp dẫn', false, true],
  ['Cảm ơn các bạn đã theo dõi', false, true],
  ['Câu nói tiếng Việt có dấu', false, true],
  ['', true, true],
  ['Cho tôi hỏi đường đến khách sạn gần nhất', true, false],
  ['Cảm ơn các bạn đã theo dõi', true, false],
  ['Xin chào', false, false],
];
for (const [t, spoke, want] of inv) {
  const got = V.invented(t, P, spoke);
  if (got !== want) fails++;
  console.log((got === want ? 'PASS ' : 'FAIL ') + 'invented(' + JSON.stringify(t) + ', spoke=' + spoke + ') = ' + got);
}
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('all passed');
