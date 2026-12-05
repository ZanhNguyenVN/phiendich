// World clock and meeting planner maths (no page code here, so it can be tested on its own).
(function (root) {
  const CITIES = [
    ['hcm', 'TP.HCM / Hà Nội', 'Asia/Ho_Chi_Minh'], ['bj', 'Bắc Kinh', 'Asia/Shanghai'], ['sh', 'Thượng Hải', 'Asia/Shanghai'],
    ['sz', 'Thâm Quyến / Quảng Châu', 'Asia/Shanghai'], ['hk', 'Hồng Kông', 'Asia/Hong_Kong'], ['tpe', 'Đài Bắc', 'Asia/Taipei'],
    ['tyo', 'Tokyo', 'Asia/Tokyo'], ['osa', 'Osaka', 'Asia/Tokyo'], ['sel', 'Seoul', 'Asia/Seoul'], ['sin', 'Singapore', 'Asia/Singapore'],
    ['kul', 'Kuala Lumpur', 'Asia/Kuala_Lumpur'], ['bkk', 'Bangkok', 'Asia/Bangkok'], ['jkt', 'Jakarta', 'Asia/Jakarta'],
    ['mnl', 'Manila', 'Asia/Manila'], ['pnh', 'Phnôm Pênh', 'Asia/Phnom_Penh'], ['vte', 'Viêng Chăn', 'Asia/Vientiane'],
    ['rgn', 'Yangon', 'Asia/Yangon'], ['del', 'New Delhi', 'Asia/Kolkata'], ['dxb', 'Dubai', 'Asia/Dubai'], ['ruh', 'Riyadh', 'Asia/Riyadh'],
    ['ist', 'Istanbul', 'Europe/Istanbul'], ['mow', 'Moskva', 'Europe/Moscow'], ['cai', 'Cairo', 'Africa/Cairo'],
    ['lon', 'London', 'Europe/London'], ['par', 'Paris', 'Europe/Paris'], ['ber', 'Berlin', 'Europe/Berlin'], ['fra', 'Frankfurt', 'Europe/Berlin'],
    ['ams', 'Amsterdam', 'Europe/Amsterdam'], ['rom', 'Roma', 'Europe/Rome'], ['mad', 'Madrid', 'Europe/Madrid'], ['zrh', 'Zürich', 'Europe/Zurich'],
    ['nyc', 'New York', 'America/New_York'], ['was', 'Washington', 'America/New_York'], ['chi', 'Chicago', 'America/Chicago'],
    ['lax', 'Los Angeles', 'America/Los_Angeles'], ['sfo', 'San Francisco', 'America/Los_Angeles'], ['sea', 'Seattle', 'America/Los_Angeles'],
    ['yyz', 'Toronto', 'America/Toronto'], ['yvr', 'Vancouver', 'America/Vancouver'], ['mex', 'Mexico City', 'America/Mexico_City'],
    ['sao', 'São Paulo', 'America/Sao_Paulo'], ['bue', 'Buenos Aires', 'America/Argentina/Buenos_Aires'],
    ['syd', 'Sydney', 'Australia/Sydney'], ['mel', 'Melbourne', 'Australia/Melbourne'], ['per', 'Perth', 'Australia/Perth'], ['akl', 'Auckland', 'Pacific/Auckland']
  ];
  const fmts = {};
  function parts(ms, tz) {
    const f = fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-GB', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23'}));
    const p = {};
    for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
    return {y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday)};
  }
  // minutes this zone is ahead of UTC at that moment
  function offsetMin(ms, tz) { const t = Math.floor(ms / 60000) * 60000, p = parts(t, tz); return (Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - t) / 60000; }
  // old names some phones still report for the same zones
  const ALIAS = {'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Rangoon': 'Asia/Yangon', 'Asia/Chongqing': 'Asia/Shanghai', 'Asia/Chungking': 'Asia/Shanghai', 'Asia/Harbin': 'Asia/Shanghai', 'PRC': 'Asia/Shanghai', 'Japan': 'Asia/Tokyo', 'ROK': 'Asia/Seoul', 'Singapore': 'Asia/Singapore', 'ROC': 'Asia/Taipei', 'Hongkong': 'Asia/Hong_Kong', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'Europe/Kiev': 'Europe/Kyiv', 'US/Eastern': 'America/New_York', 'US/Pacific': 'America/Los_Angeles', 'US/Central': 'America/Chicago', 'GB': 'Europe/London'};
  function homeZone() { let z = 'Asia/Ho_Chi_Minh'; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || z; } catch (e) {} return ALIAS[z] || z; }
  // the moment when the clock in `tz` shows `iso` (YYYY-MM-DD) at slot (half hours from midnight)
  function at(iso, slot, tz) {
    const [y, m, d] = iso.split('-').map(Number), want = Date.UTC(y, m - 1, d, Math.floor(slot / 2), (slot % 2) * 30);
    let t = want - offsetMin(want, tz) * 60000;
    t = want - offsetMin(t, tz) * 60000;
    return t;
  }
  // w = office hours on a weekday, e = early morning or evening, n = night or weekend
  function status(p) {
    const h = p.h + p.mi / 60;
    if (p.wd === 0 || p.wd === 6) return ['n', 'Cuối tuần'];
    if (h >= 8 && h < 18) return ['w', 'Giờ làm việc'];
    if ((h >= 6.5 && h < 8) || (h >= 18 && h < 22)) return ['e', 'Ngoài giờ'];
    return ['n', 'Đang đêm'];
  }
  const hm = p => String(p.h).padStart(2, '0') + ':' + String(p.mi).padStart(2, '0');
  function diffText(min) {
    if (!min) return 'Cùng giờ với bạn';
    const a = Math.abs(min), h = Math.floor(a / 60), m = a % 60;
    return (min > 0 ? 'Nhanh hơn ' : 'Chậm hơn ') + (h ? h + ' giờ' : '') + (h && m ? ' ' : '') + (m ? m + ' phút' : '');
  }
  function dayWord(p, home) {
    const a = Date.UTC(p.y, p.m - 1, p.d), b = Date.UTC(home.y, home.m - 1, home.d), k = Math.round((a - b) / 864e5);
    return k === 0 ? '' : k === 1 ? 'ngày mai' : k === -1 ? 'hôm qua' : (k > 0 ? '+' : '') + k + ' ngày';
  }
  const slotTxt = s => String(Math.floor(s / 2)).padStart(2, '0') + ':' + (s % 2 ? '30' : '00');
  // half-hour slots of the day (home clock) when every zone is in office hours; if there is none, the slots where the most are
  function suggest(iso, home, zones) {
    const all = [home, ...zones.filter(z => z !== home)];
    const score = [];
    for (let s = 16; s < 44; s++) {   // 08:00 to 21:30 at home
      const t = at(iso, s, home);
      score[s] = all.filter(z => status(parts(t, z))[0] === 'w').length;
    }
    const best = Math.max(0, ...score.filter(x => x !== undefined));
    const ranges = [];
    for (let s = 16; s < 44; s++) {
      if (score[s] === best && best > 0) { const r = ranges[ranges.length - 1]; if (r && r[1] === s) r[1] = s + 1; else ranges.push([s, s + 1]); }
    }
    return {all: best === all.length, count: best, total: all.length, ranges: ranges.map(([a, b]) => slotTxt(a) + '–' + slotTxt(b))};
  }
  const api = {CITIES, parts, offsetMin, homeZone, at, status, hm, diffText, dayWord, slotTxt, suggest};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PDClock = api;
})(typeof window !== 'undefined' ? window : globalThis);
