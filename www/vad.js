// Speech detector for the Whisper recorder. Fed one loudness value (RMS of 100 ms of 16-bit audio) at a time.
// It follows the quietest level heard so far as the background noise, so it still works when the user
// starts talking the moment the mic opens (the old one measured "noise" during that speech and then heard nothing).
(function (root) {
  const MIN_THR = 150;    // below this RMS nothing counts as speech, however quiet the room
  const SILENT_PEAK = 20; // a whole recording that never got louder than this: the mic gave no sound at all
  function create() { return {n: 0, floor: null, peak: 0, thr: MIN_THR, spoke: false, lastVoice: 0, loud: 0, hist: []}; }
  function step(v, r, now) {
    v.n++;
    if (r > v.peak) v.peak = r;
    if (v.n <= 2) return v;                                   // first 200 ms: start-up clicks
    v.hist.push([r, now]); if (v.hist.length > 900) v.hist.shift();
    const before = v.floor;
    if (v.floor === null || r < v.floor) v.floor = r;         // quietest level so far
    else v.floor += (r - v.floor) * 0.003;                    // drifts up very slowly if the room gets louder
    v.thr = Math.max(MIN_THR, v.floor * 3);
    v.loud = Math.min(1, r / (v.thr * 2));
    if (r > v.thr) v.lastVoice = now;
    // 200 ms of sound in a row above the threshold = speech. When the floor drops (the user started talking
    // the moment the mic opened, so the first "quiet" level was really speech), look back over what was heard.
    if (!v.spoke || (before !== null && v.floor < before)) {
      const h = v.hist;
      for (let i = h.length - 1; i > 0; i--) {
        if (h[i][0] > v.thr && h[i - 1][0] > v.thr) { v.spoke = true; if (h[i][1] > v.lastVoice) v.lastVoice = h[i][1]; break; }
      }
    }
    return v;
  }
  const silent = v => v.peak < SILENT_PEAK;
  // Whisper's known inventions on silence or noise (YouTube outro lines and subtitle credits)
  const HALLU = /subscribe|ghiền mì gõ|đăng ký kênh|đăng kí kênh|cảm ơn các bạn đã (theo dõi|xem|lắng nghe)|hẹn gặp lại (các bạn|mọi người)|bỏ lỡ những video|thanks for watching|thank you for watching|phụ đề|vietsub|amara\.org|字幕|订阅/i;
  const norm = s => (s || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  // true when the text is most likely made up: an outro line while no clear speech was heard, or the prompt echoed back
  function invented(text, prompt, spoke) {
    const t = norm(text);
    if (!t) return true;
    if (!spoke && HALLU.test(text)) return true;
    const p = norm(prompt);
    if (p && t.length > 8 && (p.includes(t) || t.includes(p))) return true;
    return false;
  }
  const api = {create, step, silent, invented, MIN_THR, SILENT_PEAK};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PDVad = api;
})(typeof window !== 'undefined' ? window : globalThis);
