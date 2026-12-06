// Festival pictures, drawn as SVG on the phone (no photos to download): one scene per kind of festival,
// tinted with the country's flag colours where it fits. Used as backgrounds for festivals and calendar months.
(function (root) {
  const W = 400, H = 220;
  const rnd = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
  const n = v => Math.round(v * 10) / 10;
  const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
  const rad = (id, stops) => `<radialGradient id="${id}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`;
  const sky = (a, b, c) => lin('sky', c ? [[0, a], [0.6, b], [1, c]] : [[0, a], [1, b]]);
  const bg = () => `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
  const glowDef = (id, col) => rad(id, [[0, col, 0.85], [0.35, col, 0.35], [1, col, 0]]);
  const glow = (x, y, r, id) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#${id})"/>`;

  /* ---- small shapes ---- */
  const star = (x, y, r, col, k = 5, inner = 0.45, rot = -90, op = 1) => {
    let p = '';
    for (let i = 0; i < k * 2; i++) { const a = (rot + i * 180 / k) * Math.PI / 180, rr = i % 2 ? r * inner : r; p += `${n(x + Math.cos(a) * rr)},${n(y + Math.sin(a) * rr)} `; }
    return `<polygon points="${p}" fill="${col}" opacity="${op}"/>`;
  };
  const blossom = (x, y, r, col, mid, rot = 0) => {   // five round petals
    let s = `<g transform="rotate(${n(rot)} ${n(x)} ${n(y)})">`;
    for (let i = 0; i < 5; i++) { const a = (i * 72 - 90) * Math.PI / 180; s += `<circle cx="${n(x + Math.cos(a) * r * 0.55)}" cy="${n(y + Math.sin(a) * r * 0.55)}" r="${n(r * 0.48)}" fill="${col}"/>`; }
    return s + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.28)}" fill="${mid}"/></g>`;
  };
  const heart = (x, y, s, col, op = 1, rot = 0) => `<path transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${n(s)})" d="M0,0.35 C-0.05,-0.15 -0.55,-0.2 -0.55,0.2 C-0.55,0.5 -0.2,0.75 0,1 C0.2,0.75 0.55,0.5 0.55,0.2 C0.55,-0.2 0.05,-0.15 0,0.35Z" fill="${col}" opacity="${op}"/>`;
  const burst = (x, y, r, col, k = 18, op = 1) => {
    let s = `<g opacity="${op}" stroke="${col}" stroke-linecap="round">`;
    for (let i = 0; i < k; i++) { const a = i * 2 * Math.PI / k; s += `<line x1="${n(x + Math.cos(a) * r * 0.25)}" y1="${n(y + Math.sin(a) * r * 0.25)}" x2="${n(x + Math.cos(a) * r * 0.85)}" y2="${n(y + Math.sin(a) * r * 0.85)}" stroke-width="${n(Math.max(1, r / 22))}"/><circle cx="${n(x + Math.cos(a) * r)}" cy="${n(y + Math.sin(a) * r)}" r="${n(Math.max(1.2, r / 16))}" fill="${col}" stroke="none"/>`; }
    return s + '</g>';
  };
  const lanternRound = (x, y, s, col, cord = 0) => {   // Asian round lantern hanging from a cord
    const g = '#f5c542';
    return (cord ? `<line x1="${n(x)}" y1="${n(y - s - cord)}" x2="${n(x)}" y2="${n(y - s * 0.75)}" stroke="${g}" stroke-width="1.2" opacity=".8"/>` : '') +
      `<rect x="${n(x - s * 0.32)}" y="${n(y - s * 0.86)}" width="${n(s * 0.64)}" height="${n(s * 0.18)}" rx="${n(s * 0.05)}" fill="${g}"/>` +
      `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(s * 0.82)}" ry="${n(s * 0.72)}" fill="${col}"/>` +
      `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(s * 0.42)}" ry="${n(s * 0.72)}" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="${n(s * 0.06)}"/>` +
      `<ellipse cx="${n(x - s * 0.25)}" cy="${n(y - s * 0.25)}" rx="${n(s * 0.18)}" ry="${n(s * 0.3)}" fill="#fff" opacity=".22"/>` +
      `<rect x="${n(x - s * 0.3)}" y="${n(y + s * 0.66)}" width="${n(s * 0.6)}" height="${n(s * 0.16)}" rx="${n(s * 0.05)}" fill="${g}"/>` +
      `<path d="M${n(x)},${n(y + s * 0.8)} v${n(s * 0.55)}" stroke="${g}" stroke-width="${n(s * 0.14)}" stroke-linecap="round"/>`;
  };
  const pine = (x, y, h, col) => {
    const w = h * 0.62;
    return `<rect x="${n(x - h * 0.05)}" y="${n(y - h * 0.12)}" width="${n(h * 0.1)}" height="${n(h * 0.14)}" fill="#5b3a29"/>` +
      [0, 1, 2].map(i => { const top = y - h + i * h * 0.24, base = y - h * 0.12 - (2 - i) * h * 0.18, ww = w * (0.55 + i * 0.22); return `<polygon points="${n(x)},${n(top)} ${n(x - ww / 2)},${n(base)} ${n(x + ww / 2)},${n(base)}" fill="${col}"/>`; }).join('');
  };
  const crescent = (x, y, r, col) => `<path d="M${n(x)},${n(y - r)} A${n(r)},${n(r)} 0 1 0 ${n(x)},${n(y + r)} A${n(r * 0.78)},${n(r * 0.86)} 0 1 1 ${n(x)},${n(y - r)}Z" fill="${col}"/>`;
  const cloud = (x, y, s, col, op = 1) => `<g fill="${col}" opacity="${op}"><ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(s)}" ry="${n(s * 0.38)}"/><circle cx="${n(x - s * 0.35)}" cy="${n(y - s * 0.18)}" r="${n(s * 0.32)}"/><circle cx="${n(x + s * 0.15)}" cy="${n(y - s * 0.3)}" r="${n(s * 0.42)}"/></g>`;
  const balloon = (x, y, s, col) => `<path d="M${n(x)},${n(y + s * 1.1)} q${n(s * 0.25)},${n(s * 0.6)} ${n(-s * 0.1)},${n(s * 1.4)}" stroke="rgba(0,0,0,.35)" fill="none" stroke-width="1"/><ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(s * 0.78)}" ry="${n(s)}" fill="${col}"/><polygon points="${n(x)},${n(y + s * 0.98)} ${n(x - s * 0.12)},${n(y + s * 1.15)} ${n(x + s * 0.12)},${n(y + s * 1.15)}" fill="${col}"/><ellipse cx="${n(x - s * 0.3)}" cy="${n(y - s * 0.35)}" rx="${n(s * 0.15)}" ry="${n(s * 0.28)}" fill="#fff" opacity=".35"/>`;
  const leaf = (x, y, s, col, rot) => `<path transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${n(s)})" d="M0,-1 L0.18,-0.55 L0.55,-0.72 L0.45,-0.3 L0.95,-0.3 L0.62,0.05 L0.78,0.25 L0.3,0.25 L0.12,0.55 L0.05,0.35 L0,1 L-0.05,0.35 L-0.12,0.55 L-0.3,0.25 L-0.78,0.25 L-0.62,0.05 L-0.95,-0.3 L-0.45,-0.3 L-0.55,-0.72 L-0.18,-0.55Z" fill="${col}"/>`;
  const confetti = (r, k, cols, y0 = 0, y1 = H, op = 0.9) => { let s = ''; for (let i = 0; i < k; i++) { const x = r() * W, y = y0 + r() * (y1 - y0), c = cols[i % cols.length], w = 3 + r() * 5; s += r() < 0.5 ? `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(w * 0.45)}" fill="${c}" opacity="${op}" transform="rotate(${n(r() * 180)} ${n(x)} ${n(y)})"/>` : `<circle cx="${n(x)}" cy="${n(y)}" r="${n(w * 0.32)}" fill="${c}" opacity="${op}"/>`; } return s; };
  const dots = (r, k, col, y0 = 0, y1 = H, rmax = 1.4, op = 0.9) => { let s = ''; for (let i = 0; i < k; i++) s += `<circle cx="${n(r() * W)}" cy="${n(y0 + r() * (y1 - y0))}" r="${n(0.4 + r() * rmax)}" fill="${col}" opacity="${n(op * (0.4 + r() * 0.6))}"/>`; return s; };
  const bunting = (cols, y = 6, sag = 22, k = 14) => {   // a string of little flags across the top
    let s = `<path d="M-10,${y} Q200,${y + sag * 2} 410,${y}" stroke="rgba(255,255,255,.6)" fill="none" stroke-width="1.2"/>`;
    for (let i = 0; i < k; i++) { const t = (i + 0.5) / k, x = -10 + t * 420, yy = y + 2 * sag * 2 * t * (1 - t) * 0.5 * 2; s += `<polygon points="${n(x - 11)},${n(yy)} ${n(x + 11)},${n(yy)} ${n(x)},${n(yy + 22)}" fill="${cols[i % cols.length]}" stroke="rgba(0,0,0,.12)" stroke-width=".6"/>`; }
    return s;
  };
  const mountains = (layers) => layers.map(([y, amp, col, seed]) => { const r = rnd(seed); let d = `M0,${H} L0,${y}`; for (let x = 0; x <= W; x += 25) d += ` L${x},${n(y - r() * amp)}`; return `<path d="${d} L${W},${H}Z" fill="${col}"/>`; }).join('');
  const waves = (y, col, amp = 6, len = 50, op = 1) => { let d = `M0,${y}`; for (let x = 0; x < W + len; x += len) d += ` q${len / 4},${-amp} ${len / 2},0 t${len / 2},0`; return `<path d="${d} L${W + len},${H} L0,${H}Z" fill="${col}" opacity="${op}"/>`; };

  /* ---- scenes ---- */
  const S = {};
  S.tet = r => {
    let s = sky('#7f0d16', '#c0161f', '#e0452c') + glowDef('gl', '#ffd27a');
    let b = bg() + glow(330, 40, 120, 'gl') + dots(r, 30, '#ffd76a', 0, H, 1.6);
    b += `<path d="M-10,30 C60,40 90,70 150,60 C190,54 210,80 250,78" stroke="#4a2a1a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M80,48 C95,30 120,25 135,20" stroke="#4a2a1a" stroke-width="3" fill="none"/>`;
    [[20, 34], [55, 42], [90, 58], [120, 22], [140, 62], [175, 62], [205, 72], [240, 78], [100, 40], [160, 52]].forEach(([x, y], i) => { b += blossom(x, y, 9 + (i % 3) * 2, '#ffd23f', '#e08a00', i * 17); });
    b += `<path d="M410,120 C360,110 330,140 300,170 C285,185 280,205 275,225" stroke="#4a2a1a" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    [[380, 118], [350, 120], [325, 140], [305, 160], [290, 185], [360, 140], [330, 175]].forEach(([x, y], i) => { b += blossom(x, y, 9 + (i % 2) * 3, '#ffb3c7', '#e05a85', i * 23); });
    b += lanternRound(70, 150, 22, '#e3261f', 70) + lanternRound(120, 175, 16, '#f0412a', 110) + lanternRound(215, 140, 19, '#e3261f', 80);
    return s + '@' + b;
  };
  S.lantern = r => {
    let s = sky('#0d1330', '#2a1748', '#5a1d3a') + glowDef('gl', '#ff9a3c');
    let b = bg() + dots(r, 50, '#fff', 0, 120, 1);
    for (let i = 0; i < 16; i++) { const x = 15 + r() * 370, y = 40 + r() * 150, sz = 8 + r() * 20; b += glow(x, y, sz * 2.6, 'gl') + lanternRound(x, y, sz, ['#e3261f', '#f05a28', '#ffb020'][i % 3], 30 + r() * 60); }
    return s + '@' + b;
  };
  S.midautumn = r => {
    let s = sky('#0b1640', '#1d2f6b', '#3b4a8c') + rad('moon', [[0, '#fff6c9'], [0.7, '#ffd75e'], [1, '#f2b33d']]) + glowDef('gl', '#ffe08a') + glowDef('gs', '#ff8a3c');
    let b = bg() + dots(r, 40, '#fff', 0, H, 1.1) + glow(290, 80, 140, 'gl') + `<circle cx="290" cy="80" r="56" fill="url(#moon)"/><circle cx="270" cy="70" r="8" fill="#e9b43c" opacity=".35"/><circle cx="305" cy="98" r="11" fill="#e9b43c" opacity=".3"/><circle cx="312" cy="62" r="5" fill="#e9b43c" opacity=".35"/>`;
    b += cloud(220, 120, 50, '#c9d4ff', 0.35) + cloud(360, 135, 40, '#c9d4ff', 0.3);
    [[60, 120, 26, '#e8352b'], [130, 165, 20, '#ffc531'], [30, 190, 16, '#ff7a2f'], [190, 185, 18, '#e8352b']].forEach(([x, y, sz, c]) => { b += glow(x, y, sz * 2.2, 'gs') + `<line x1="${x}" y1="${y - sz}" x2="${x + 10}" y2="${y - sz - 40}" stroke="#d9b36a" stroke-width="1.5"/>` + star(x, y, sz, c, 5, 0.5) + star(x, y, sz * 0.45, '#ffe9a8', 5, 0.5, -90, 0.7); });
    return s + '@' + b;
  };
  S.fireworks = (r, cols = ['#ffd23f', '#ff5fa2', '#5ee0ff', '#ffffff', '#a78bfa']) => {
    let s = sky('#05081c', '#1b1647', '#3a1c4f');
    let b = bg() + dots(r, 50, '#fff', 0, H, 1);
    for (let i = 0; i < 7; i++) b += burst(30 + r() * 340, 25 + r() * 110, 22 + r() * 36, cols[i % cols.length], 16 + Math.floor(r() * 8), 0.95);
    let city = 'M0,220 L0,190'; for (let x = 0; x <= W; x += 18) { const hh = 160 + r() * 40; city += ` L${x},${n(hh)} L${x + 14},${n(hh)} L${x + 14},${n(188 + r() * 10)}`; }
    b += `<path d="${city} L400,220Z" fill="#0a0c22"/>`;
    for (let i = 0; i < 40; i++) b += `<rect x="${n(r() * 396)}" y="${n(175 + r() * 40)}" width="2" height="3" fill="#ffd977" opacity="${n(0.4 + r() * 0.5)}"/>`;
    return s + '@' + b;
  };
  S.christmas = r => {
    let s = sky('#0b1a3a', '#173a6b', '#2f5f8f') + glowDef('gl', '#fff3b0');
    let b = bg() + dots(r, 70, '#fff', 0, H, 1.6) + glow(200, 40, 70, 'gl') + star(200, 40, 16, '#ffe066', 5, 0.42);
    b += `<path d="M0,190 Q100,170 200,188 T400,182 L400,220 L0,220Z" fill="#eef4ff"/>`;
    [[60, 196, 90, '#1f6b4a'], [130, 200, 120, '#17583c'], [270, 198, 110, '#1f6b4a'], [345, 200, 80, '#17583c'], [205, 205, 70, '#2a7d56']].forEach(([x, y, h, c]) => {
      b += pine(x, y, h, c);
      for (let i = 0; i < 6; i++) b += `<circle cx="${n(x + (r() - 0.5) * h * 0.4)}" cy="${n(y - h * 0.2 - r() * h * 0.6)}" r="2.6" fill="${['#ff4d4d', '#ffd23f', '#5ee0ff', '#ffffff'][i % 4]}"/>`;
    });
    return s + '@' + b;
  };
  S.easter = r => {
    let s = sky('#bfe6ff', '#fef6d8');
    let b = bg() + `<circle cx="340" cy="45" r="26" fill="#fff1a8"/>` + `<path d="M0,170 Q120,130 230,160 T400,150 L400,220 L0,220Z" fill="#9bd77a"/><path d="M0,195 Q150,170 260,192 T400,185 L400,220 L0,220Z" fill="#7cc35c"/>`;
    const cols = ['#ff9ec4', '#ffd166', '#8ecae6', '#b8a1ff', '#ff8c69'];
    [[90, 180], [140, 190], [200, 176], [255, 188], [310, 178]].forEach(([x, y], i) => {
      const c = cols[i], c2 = cols[(i + 2) % 5];
      b += `<ellipse cx="${x}" cy="${y}" rx="17" ry="22" fill="${c}"/><path d="M${x - 16},${y - 3} l6,-6 l6,6 l6,-6 l6,6 l6,-6" stroke="${c2}" stroke-width="3" fill="none"/><path d="M${x - 15},${y + 8} h30" stroke="#fff" stroke-width="3" opacity=".7"/>`;
    });
    for (let i = 0; i < 16; i++) b += blossom(r() * 400, 160 + r() * 60, 4, ['#fff', '#ffe066', '#ffb3d1'][i % 3], '#f7a400');
    return s + '@' + b;
  };
  S.church = r => {
    let s = sky('#2a1a3d', '#6b3a4f', '#c46b4a') + glowDef('gl', '#ffd88a');
    let b = bg() + glow(200, 95, 160, 'gl');
    const cols = ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#9b5de5', '#ffd166'];
    for (let i = 0; i < 12; i++) { const a0 = i * 30, a1 = a0 + 30, rr = 62, cx = 200, cy = 95; const p = (a, R) => `${n(cx + Math.cos(a * Math.PI / 180) * R)},${n(cy + Math.sin(a * Math.PI / 180) * R)}`; b += `<path d="M${cx},${cy} L${p(a0, rr)} A${rr},${rr} 0 0 1 ${p(a1, rr)}Z" fill="${cols[i % 6]}" opacity=".85" stroke="#2b2033" stroke-width="2.5"/>`; }
    b += `<circle cx="200" cy="95" r="64" fill="none" stroke="#2b2033" stroke-width="5"/><circle cx="200" cy="95" r="18" fill="#ffd166" stroke="#2b2033" stroke-width="3"/>`;
    [[70, 200], [100, 195], [300, 195], [330, 200]].forEach(([x, y]) => { b += `<rect x="${x - 6}" y="${y - 40}" width="12" height="40" fill="#f6efe3"/>` + glow(x, y - 48, 22, 'gl') + `<path d="M${x},${y - 58} q6,9 0,14 q-6,-5 0,-14Z" fill="#ffcf4d"/>`; });
    return s + '@' + b;
  };
  S.islamic = r => {
    let s = sky('#071a2e', '#0f3b4d', '#1d5c5a') + glowDef('gl', '#ffd36b');
    let b = bg() + dots(r, 60, '#fff', 0, 150, 1.2) + glow(320, 55, 70, 'gl') + crescent(320, 55, 30, '#ffe39a') + star(345, 40, 7, '#ffe39a');
    b += `<path d="M0,220 L0,185 L60,185 L60,150 L66,140 L72,150 L72,185 L140,185 Q170,130 200,130 Q230,130 260,185 L330,185 L330,140 L336,128 L342,140 L342,185 L400,185 L400,220Z" fill="#06121f"/><circle cx="200" cy="128" r="4" fill="#06121f"/><path d="M200,122 v-10" stroke="#06121f" stroke-width="2"/>`;
    [[60, 70, 20], [120, 50, 26], [200, 80, 18], [250, 40, 22]].forEach(([x, y, s2]) => {
      b += `<line x1="${x}" y1="0" x2="${x}" y2="${y - s2}" stroke="#c9a54a" stroke-width="1.2"/>` + glow(x, y, s2 * 2, 'gl') +
        `<path d="M${x},${y - s2} L${x + s2 * 0.5},${y - s2 * 0.45} L${x + s2 * 0.5},${y + s2 * 0.45} L${x},${y + s2} L${x - s2 * 0.5},${y + s2 * 0.45} L${x - s2 * 0.5},${y - s2 * 0.45}Z" fill="#f2c14e" stroke="#8a6a1f" stroke-width="1.5"/>` +
        `<path d="M${x},${y - s2 * 0.55} L${x + s2 * 0.28},${y} L${x},${y + s2 * 0.55} L${x - s2 * 0.28},${y}Z" fill="#fff4c2"/>`;
    });
    return s + '@' + b;
  };
  S.buddhist = r => {
    let s = sky('#ffd8b5', '#f7b7c9', '#c9b6ff') + glowDef('gl', '#fff2c2');
    let b = bg() + glow(200, 60, 150, 'gl');
    for (let i = 0; i < 9; i++) b += `<line x1="200" y1="60" x2="${n(200 + Math.cos((200 + i * 17) * Math.PI / 180) * 300)}" y2="${n(60 + Math.sin((200 + i * 17) * Math.PI / 180) * 300)}" stroke="#fff" stroke-width="10" opacity=".12"/>`;
    b += waves(170, '#7fb8c9', 4, 60, 0.7) + waves(185, '#5f9fb3', 4, 70);
    [[70, 190, 34], [330, 196, 30], [200, 205, 22]].forEach(([x, y, w]) => { b += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * 0.25}" fill="#3e8e5a"/>`; });
    const lotus = (x, y, sz) => { let p = ''; [-60, -30, 0, 30, 60].forEach((a, i) => { p += `<path transform="translate(${x} ${y}) rotate(${a})" d="M0,0 C${-sz * 0.35},${-sz * 0.5} ${-sz * 0.2},${-sz * 0.95} 0,${-sz * 1.1} C${sz * 0.2},${-sz * 0.95} ${sz * 0.35},${-sz * 0.5} 0,0Z" fill="${i % 2 ? '#f48fb1' : '#f06292'}" stroke="#fff" stroke-width=".8" opacity=".95"/>`; }); return p; };
    b += lotus(120, 188, 34) + lotus(270, 192, 28) + lotus(370, 200, 20);
    for (let i = 0; i < 6; i++) { const x = 30 + i * 70 + r() * 20, y = 200 + r() * 10; b += glow(x, y - 10, 14, 'gl') + `<path d="M${n(x)},${n(y - 16)} q4,6 0,10 q-4,-4 0,-10Z" fill="#ffc94d"/>`; }
    return s + '@' + b;
  };
  S.diwali = r => {
    let s = sky('#1b0b2e', '#4a1240', '#7a1f2b') + glowDef('gl', '#ffb84d');
    let b = bg() + dots(r, 40, '#ffd78a', 0, 140, 1.4);
    const cx = 200, cy = 80, cols = ['#ff6f3c', '#ffd23f', '#e84393', '#00b894', '#6c5ce7'];
    for (let ring = 4; ring >= 1; ring--) { const k = ring * 6, R = ring * 15; for (let i = 0; i < k; i++) { const a = i * 360 / k; b += `<ellipse transform="translate(${cx} ${cy}) rotate(${a}) translate(0 ${-R})" rx="${n(5 + ring)}" ry="${n(9 + ring * 2)}" fill="${cols[(ring + i) % 5]}" opacity=".9"/>`; } }
    b += `<circle cx="${cx}" cy="${cy}" r="10" fill="#ffd23f"/>`;
    for (let i = 0; i < 7; i++) { const x = 30 + i * 57, y = 200; b += glow(x, y - 18, 30, 'gl') + `<path d="M${x - 18},${y - 8} Q${x},${y + 14} ${x + 18},${y - 8}Z" fill="#c4652b"/><path d="M${x - 18},${y - 8} h36" stroke="#e8964a" stroke-width="3"/><path d="M${x},${y - 30} q7,10 0,18 q-7,-8 0,-18Z" fill="#ffcc33"/><path d="M${x},${y - 24} q3,5 0,10 q-3,-5 0,-10Z" fill="#fff6c9"/>`; }
    return s + '@' + b;
  };
  S.holi = r => {
    let s = sky('#fff8ef', '#ffeefa') + `<filter id="bl"><feGaussianBlur stdDeviation="14"/></filter>`;
    let b = bg(); const cols = ['#ff2e93', '#ffd60a', '#00c2a8', '#3a86ff', '#ff7b00', '#8338ec'];
    for (let i = 0; i < 14; i++) b += `<circle cx="${n(r() * 400)}" cy="${n(r() * 220)}" r="${n(35 + r() * 45)}" fill="${cols[i % 6]}" opacity=".75" filter="url(#bl)"/>`;
    for (let i = 0; i < 90; i++) b += `<circle cx="${n(r() * 400)}" cy="${n(r() * 220)}" r="${n(1 + r() * 4)}" fill="${cols[i % 6]}" opacity=".85"/>`;
    return s + '@' + b;
  };
  S.water = r => {
    let s = sky('#5ad1ff', '#1d8fe0', '#0d5fb3');
    let b = bg() + `<circle cx="70" cy="45" r="26" fill="#fff6b0" opacity=".9"/>`;
    for (let i = 0; i < 5; i++) { const x = 40 + i * 85; b += `<path d="M${x},220 Q${x + 25},${60 + r() * 40} ${x + 70},${120 + r() * 40}" stroke="#e6f9ff" stroke-width="${n(5 + r() * 5)}" fill="none" opacity=".75" stroke-linecap="round"/>`; }
    for (let i = 0; i < 40; i++) { const x = r() * 400, y = r() * 220, z = 2 + r() * 5; b += `<path d="M${n(x)},${n(y - z * 1.6)} q${n(z)},${n(z * 1.6)} 0,${n(z * 2.4)} q${n(-z)},${n(-z * 0.8)} 0,${n(-z * 2.4)}Z" fill="#fff" opacity="${n(0.5 + r() * 0.5)}"/>`; }
    [[330, 170], [360, 195], [300, 200]].forEach(([x, y]) => { b += blossom(x, y, 14, '#ffffff', '#ffc93c'); });
    return s + '@' + b;
  };
  S.krathong = r => {
    let s = sky('#0a1030', '#1f2457', '#3c2a63') + glowDef('gl', '#ffb347');
    let b = bg() + dots(r, 40, '#fff', 0, 130, 1) + `<rect y="150" width="400" height="70" fill="#0c1a3a"/>` + waves(158, '#13285a', 3, 40, 0.8);
    for (let i = 0; i < 12; i++) { const x = r() * 400, y = 20 + r() * 110, sz = 5 + r() * 10; b += glow(x, y, sz * 3, 'gl') + `<path d="M${n(x - sz * 0.6)},${n(y - sz)} L${n(x + sz * 0.6)},${n(y - sz)} L${n(x + sz * 0.8)},${n(y + sz)} L${n(x - sz * 0.8)},${n(y + sz)}Z" fill="#ffcc80"/>`; }
    for (let i = 0; i < 5; i++) { const x = 40 + i * 80 + r() * 20, y = 185 + r() * 18; b += glow(x, y - 12, 26, 'gl') + `<ellipse cx="${n(x)}" cy="${n(y + 20)}" rx="10" ry="18" fill="#ffb347" opacity=".18"/><path d="M${n(x - 18)},${n(y)} q18,12 36,0 l-6,-9 h-24Z" fill="#3fa34d"/>` + blossom(x, y - 9, 8, '#ff8fb1', '#ffd23f') + `<path d="M${n(x)},${n(y - 24)} q3,5 0,8 q-3,-3 0,-8Z" fill="#ffe07a"/>`; }
    return s + '@' + b;
  };
  S.sakura = r => {
    let s = sky('#ffe3ec', '#fff7fa');
    let b = bg() + `<circle cx="320" cy="150" r="60" fill="#ffccd9" opacity=".5"/>` + mountains([[190, 20, '#f6c6d4', 3]]);
    b += `<path d="M-10,20 C70,30 120,70 190,60 C240,52 260,80 300,90" stroke="#5a3a35" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M120,48 C140,25 165,20 190,12" stroke="#5a3a35" stroke-width="4" fill="none"/><path d="M230,62 C250,40 270,38 290,30" stroke="#5a3a35" stroke-width="3" fill="none"/>`;
    for (let i = 0; i < 34; i++) { const t = r(); const x = -10 + t * 310 + (r() - 0.5) * 40, y = 20 + t * 60 + (r() - 0.5) * 40; b += blossom(x, y, 7 + r() * 6, r() < 0.5 ? '#ffb7c9' : '#ff9ab5', '#c2185b', r() * 70); }
    for (let i = 0; i < 25; i++) b += `<ellipse cx="${n(r() * 400)}" cy="${n(80 + r() * 140)}" rx="3" ry="1.8" fill="#ffa6bf" transform="rotate(${n(r() * 180)} 0 0)" opacity=".8"/>`;
    return s + '@' + b;
  };
  S.tulip = r => {
    let s = sky('#8fd3ff', '#e6f6ff');
    let b = bg() + cloud(80, 40, 40, '#fff', 0.9) + cloud(300, 30, 30, '#fff', 0.8);
    b += `<g transform="translate(320 70)"><rect x="-8" y="0" width="16" height="70" fill="#6b4f3a"/><g stroke="#f4efe6" stroke-width="5"><line x1="0" y1="0" x2="30" y2="-30"/><line x1="0" y1="0" x2="-30" y2="30"/><line x1="0" y1="0" x2="30" y2="30"/><line x1="0" y1="0" x2="-30" y2="-30"/></g></g>`;
    const rows = ['#e63946', '#ffd166', '#f78fb3', '#9b5de5', '#ff7b00'];
    rows.forEach((c, i) => { const y = 135 + i * 18; b += `<path d="M0,${y} L400,${y - 10} L400,${y + 14} L0,${y + 22}Z" fill="#3c8d4a"/>`; for (let x = 4; x < 400; x += 11) b += `<path d="M${x},${n(y + 8 - x * 0.025)} q-4,-7 0,-11 l2,3 l2,-3 q4,4 0,11Z" fill="${c}"/>`; });
    return s + '@' + b;
  };
  S.carnival = (r, cols = ['#ff006e', '#ffbe0b', '#3a86ff', '#8338ec', '#06d6a0', '#fb5607']) => {
    let s = sky('#5b1a8c', '#c2185b', '#ff7a3d');
    let b = bg();
    for (let i = 0; i < 6; i++) { let d = `M-10,${n(20 + i * 35)}`; for (let x = 0; x <= 420; x += 40) d += ` Q${x + 20},${n(20 + i * 35 + (r() - 0.5) * 50)} ${x + 40},${n(20 + i * 35)}`; b += `<path d="${d}" stroke="${cols[i % cols.length]}" stroke-width="5" fill="none" opacity=".8" stroke-linecap="round"/>`; }
    b += confetti(r, 120, cols.concat(['#fff']));
    b += `<g transform="translate(200 112)"><path d="M-70,-10 C-60,-35 -20,-30 0,-12 C20,-30 60,-35 70,-10 C70,15 40,25 20,18 C10,14 5,8 0,8 C-5,8 -10,14 -20,18 C-40,25 -70,15 -70,-10Z" fill="#ffd23f" stroke="#7a2e8c" stroke-width="3"/><ellipse cx="-32" cy="-4" rx="15" ry="9" fill="#5b1a8c"/><ellipse cx="32" cy="-4" rx="15" ry="9" fill="#5b1a8c"/><path d="M50,-25 C70,-70 95,-80 110,-90" stroke="#06d6a0" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M58,-22 C85,-55 110,-60 125,-62" stroke="#ff006e" stroke-width="6" fill="none" stroke-linecap="round"/></g>`;
    return s + '@' + b;
  };
  S.halloween = r => {
    let s = sky('#1a0b2e', '#4b1d5e', '#d4572a') + glowDef('gl', '#ffcf6b');
    let b = bg() + glow(300, 60, 90, 'gl') + `<circle cx="300" cy="60" r="34" fill="#ffe7a3"/>` + dots(r, 30, '#fff', 0, 120, 1);
    for (let i = 0; i < 6; i++) { const x = 60 + r() * 280, y = 30 + r() * 80, z = 6 + r() * 8; b += `<path transform="translate(${n(x)} ${n(y)}) scale(${n(z / 10)})" d="M0,0 q-5,-6 -12,-4 q3,2 2,5 q-5,-2 -9,1 q6,1 7,5 q4,-3 12,-1 q8,-2 12,1 q1,-4 7,-5 q-4,-3 -9,-1 q-1,-3 2,-5 q-7,-2 -12,4Z" fill="#12061f"/>`; }
    b += `<path d="M0,220 L0,195 Q100,180 200,195 T400,190 L400,220Z" fill="#12061f"/>`;
    [[110, 190, 30], [205, 196, 22], [300, 190, 34]].forEach(([x, y, z]) => { b += `<ellipse cx="${x - z * 0.45}" cy="${y}" rx="${z * 0.55}" ry="${z * 0.75}" fill="#e8742a"/><ellipse cx="${x + z * 0.45}" cy="${y}" rx="${z * 0.55}" ry="${z * 0.75}" fill="#e8742a"/><ellipse cx="${x}" cy="${y}" rx="${z * 0.6}" ry="${z * 0.8}" fill="#f88a2e"/><rect x="${x - 3}" y="${y - z * 0.95}" width="6" height="${z * 0.3}" fill="#3e6b2a"/><polygon points="${x - z * 0.45},${y - z * 0.2} ${x - z * 0.2},${y - z * 0.2} ${x - z * 0.32},${y - z * 0.42}" fill="#ffd84d"/><polygon points="${x + z * 0.2},${y - z * 0.2} ${x + z * 0.45},${y - z * 0.2} ${x + z * 0.32},${y - z * 0.42}" fill="#ffd84d"/><path d="M${x - z * 0.45},${y + z * 0.15} q${z * 0.45},${z * 0.35} ${z * 0.9},0 l-${z * 0.15},${z * 0.08} l-${z * 0.15},-${z * 0.08} l-${z * 0.15},${z * 0.08} l-${z * 0.15},-${z * 0.08} l-${z * 0.15},${z * 0.08}Z" fill="#ffd84d"/>`; });
    return s + '@' + b;
  };
  S.muertos = r => {
    let s = sky('#2b0f3a', '#5e1f5c', '#8a2b4a') + glowDef('gl', '#ffb54d');
    let b = bg(); const cols = ['#ff4fa3', '#ffd23f', '#00c2a8', '#ff7b00', '#8a5cff', '#3a86ff'];
    for (let row = 0; row < 2; row++) { const y = 8 + row * 50; b += `<path d="M-5,${y} Q200,${y + 18} 405,${y}" stroke="#fff" stroke-width="1" fill="none" opacity=".6"/>`; for (let i = 0; i < 9; i++) { const x = 5 + i * 45 + row * 22, yy = y + 6; b += `<path d="M${x},${yy} h36 v26 l-6,6 l-6,-6 l-6,6 l-6,-6 l-6,6 l-6,-6Z" fill="${cols[(i + row) % 6]}"/><circle cx="${x + 18}" cy="${yy + 12}" r="5" fill="#2b0f3a" opacity=".5"/><path d="M${x + 6},${yy + 5} h4 M${x + 26},${yy + 5} h4" stroke="#2b0f3a" stroke-width="2" opacity=".45"/>`; } }
    for (let i = 0; i < 22; i++) { const x = r() * 400, y = 170 + r() * 50, z = 7 + r() * 7; b += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(z)}" fill="#ff8c1a"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(z * 0.65)}" fill="#ffa940"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(z * 0.3)}" fill="#ffc46b"/>`; }
    [[90, 165], [200, 160], [310, 165]].forEach(([x, y]) => { b += `<rect x="${x - 5}" y="${y - 30}" width="10" height="30" fill="#f6efe3"/>` + glow(x, y - 38, 20, 'gl') + `<path d="M${x},${y - 46} q5,8 0,12 q-5,-4 0,-12Z" fill="#ffcf4d"/>`; });
    return s + '@' + b;
  };
  S.ice = r => {
    let s = sky('#0d2a55', '#2f6fb0', '#9fd4ff') + glowDef('gl', '#bff1ff');
    let b = bg() + dots(r, 40, '#fff', 0, 120, 1.2) + glow(200, 150, 160, 'gl');
    b += `<path d="M60,220 L60,140 L75,120 L90,140 L90,110 L105,85 L120,110 L120,150 L150,150 L150,95 L170,60 L190,95 L190,130 L210,130 L210,70 L230,35 L250,70 L250,130 L270,130 L270,100 L290,75 L310,100 L310,150 L340,150 L340,125 L355,108 L370,125 L370,220Z" fill="#a8ecff" opacity=".9"/><path d="M210,70 L230,35 L230,220 L210,220Z M150,95 L170,60 L170,220 L150,220Z" fill="#e6fbff" opacity=".7"/>`;
    for (let i = 0; i < 60; i++) b += `<rect x="${n(70 + r() * 290)}" y="${n(100 + r() * 110)}" width="3" height="4" fill="${['#ff6bd6', '#5ee0ff', '#ffe066', '#9dff8a'][i % 4]}" opacity=".85"/>`;
    for (let i = 0; i < 10; i++) { const x = r() * 400, y = r() * 120, z = 4 + r() * 6; b += `<g stroke="#fff" stroke-width="1.2" opacity=".85">${[0, 60, 120].map(a => `<line x1="${n(x - Math.cos(a * Math.PI / 180) * z)}" y1="${n(y - Math.sin(a * Math.PI / 180) * z)}" x2="${n(x + Math.cos(a * Math.PI / 180) * z)}" y2="${n(y + Math.sin(a * Math.PI / 180) * z)}"/>`).join('')}</g>`; }
    return s + '@' + b;
  };
  S.dragonboat = r => {
    let s = sky('#9be7ff', '#fff3c4');
    let b = bg() + `<circle cx="330" cy="50" r="28" fill="#ffd166"/>` + mountains([[120, 25, '#8ccba5', 11], [140, 20, '#5fae84', 12]]) + `<rect y="140" width="400" height="80" fill="#2b9bb8"/>`;
    [[100, 165, '#e63946'], [270, 190, '#2a9d8f']].forEach(([x, y, c]) => {
      b += `<path d="M${x - 90},${y} Q${x},${y + 18} ${x + 80},${y} L${x + 95},${y - 14} L${x + 102},${y - 8} L${x + 92},${y + 4} Q${x},${y + 26} ${x - 90},${y + 4}Z" fill="${c}"/><path d="M${x + 88},${y - 12} l12,-10 l2,8 l8,2 l-10,8Z" fill="${c}"/><circle cx="${x + 96}" cy="${y - 10}" r="1.8" fill="#fff"/><path d="M${x - 90},${y} l-12,-10 l4,12Z" fill="${c}"/>`;
      for (let k = 0; k < 8; k++) { const px = x - 70 + k * 18; b += `<circle cx="${px}" cy="${y - 8}" r="4" fill="#ffd166"/><line x1="${px}" y1="${y - 4}" x2="${px - 10}" y2="${y + 16}" stroke="#7a4b2a" stroke-width="2"/>`; }
    });
    b += waves(200, '#1f84a0', 4, 40, 0.8);
    return s + '@' + b;
  };
  S.ink = r => {   // mountains and mist in ink wash, a red sun
    let s = sky('#f3efe6', '#e7e1d3');
    let b = bg() + `<circle cx="300" cy="62" r="30" fill="#d84a3a" opacity=".9"/>` + mountains([[110, 45, '#b9c0b4', 21], [140, 40, '#8f9c8f', 22], [175, 35, '#5f6f63', 23]]);
    b += `<rect y="120" width="400" height="16" fill="#f3efe6" opacity=".55"/><rect y="158" width="400" height="12" fill="#f3efe6" opacity=".45"/>`;
    for (let i = 0; i < 9; i++) { const x = 20 + i * 9; b += `<path d="M${x},0 Q${x + 15},40 ${x + 5},${n(70 + r() * 30)}" stroke="#6f8a5b" stroke-width="1.4" fill="none" opacity=".75"/>`; }
    for (let i = 0; i < 4; i++) b += `<path d="M${n(140 + r() * 120)},${n(80 + r() * 30)} q6,-4 12,0 q6,-4 12,0" stroke="#333" stroke-width="1.4" fill="none" opacity=".6"/>`;
    return s + '@' + b;
  };
  S.love = r => {
    let s = sky('#ff9cbf', '#ffd6e5', '#fff0f5');
    let b = bg();
    for (let i = 0; i < 26; i++) b += heart(r() * 400, r() * 220, 10 + r() * 26, ['#ff3d7f', '#ff6f9c', '#e0115f', '#fff'][i % 4], n(0.5 + r() * 0.5), (r() - 0.5) * 40);
    b += heart(200, 70, 70, '#e0115f', 0.95);
    return s + '@' + b;
  };
  S.tanabata = r => {
    let s = sky('#06102e', '#1a2a66', '#3a3c86') + `<filter id="bl"><feGaussianBlur stdDeviation="10"/></filter>`;
    let b = bg() + `<path d="M-20,190 Q150,90 420,20" stroke="#b6c8ff" stroke-width="60" fill="none" opacity=".25" filter="url(#bl)"/>`;
    for (let i = 0; i < 160; i++) { const t = r(); const x = -20 + t * 440, y = 190 - t * 170 + (r() - 0.5) * 60; b += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(0.4 + r())}" fill="#fff" opacity="${n(0.4 + r() * 0.6)}"/>`; }
    b += star(120, 110, 6, '#fff7c0') + star(280, 60, 6, '#fff7c0');
    b += `<path d="M350,220 L345,20" stroke="#3f9e5a" stroke-width="7"/>`;
    for (let k = 0; k < 6; k++) b += `<path d="M347,${60 + k * 25} q-30,-5 -50,${10 + k}" stroke="#4fb86a" stroke-width="3" fill="none"/>`;
    for (let k = 0; k < 9; k++) { const x = 300 + r() * 40, y = 70 + k * 15; b += `<rect x="${n(x)}" y="${n(y)}" width="7" height="22" fill="${['#ff6b6b', '#ffd23f', '#4dabf7', '#b197fc', '#69db7c'][k % 5]}" transform="rotate(${n((r() - 0.5) * 20)} ${n(x)} ${n(y)})"/>`; }
    return s + '@' + b;
  };
  S.national = (r, cols) => {
    const dark = cols.find(c => !/^#f|^#e[0-9a-f]|#ffffff/i.test(c)) || '#1d3557';
    let s = sky('#0b1430', dark, '#1b2550');
    let b = bg() + `<rect width="400" height="220" fill="#000" opacity=".25"/>` + dots(r, 30, '#fff', 0, H, 1);
    for (let i = 0; i < 6; i++) b += burst(40 + r() * 320, 60 + r() * 110, 22 + r() * 32, cols[i % cols.length] === '#000000' ? '#ffffff' : cols[i % cols.length], 16, 0.95);
    b += bunting(cols, 4, 16, 16) + bunting(cols.slice().reverse(), 42, 10, 18);
    return s + '@' + b;
  };
  S.memorial = r => {
    let s = sky('#2e3a4f', '#5b6b80', '#9aa7b5') + glowDef('gl', '#ffd88a');
    let b = bg() + `<path d="M0,180 Q200,160 400,182 L400,220 L0,220Z" fill="#3d4a3a"/>`;
    for (let i = 0; i < 16; i++) { const x = 15 + i * 25 + (r() - 0.5) * 10, y = 150 + r() * 40, z = 8 + r() * 6; b += `<path d="M${n(x)},${n(y + z)} Q${n(x + 3)},${n(y + 30)} ${n(x)},220" stroke="#476b3a" stroke-width="2" fill="none"/>` + [0, 90, 180, 270].map(a => `<ellipse cx="${n(x + Math.cos(a * Math.PI / 180) * z * 0.45)}" cy="${n(y + Math.sin(a * Math.PI / 180) * z * 0.45)}" rx="${n(z * 0.55)}" ry="${n(z * 0.5)}" fill="#d62828"/>`).join('') + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(z * 0.25)}" fill="#111"/>`; }
    b += glow(200, 90, 60, 'gl') + `<rect x="194" y="95" width="12" height="40" fill="#f6efe3"/><path d="M200,80 q6,9 0,14 q-6,-5 0,-14Z" fill="#ffcf4d"/>`;
    return s + '@' + b;
  };
  S.labor = r => {
    let s = sky('#ffb347', '#ff7e5f', '#c0392b');
    let b = bg();
    for (let i = 0; i < 16; i++) { const a0 = i * 22.5; b += `<path d="M200,230 L${n(200 + Math.cos((a0 - 180) * Math.PI / 180) * 400)},${n(230 + Math.sin((a0 - 180) * Math.PI / 180) * 400)} L${n(200 + Math.cos((a0 - 169) * Math.PI / 180) * 400)},${n(230 + Math.sin((a0 - 169) * Math.PI / 180) * 400)}Z" fill="#fff" opacity=".12"/>`; }
    b += `<circle cx="200" cy="230" r="80" fill="#ffd166"/>`;
    const gear = (x, y, R, col) => { let p = ''; for (let i = 0; i < 10; i++) p += `<rect x="${n(x - R * 0.16)}" y="${n(y - R * 1.22)}" width="${n(R * 0.32)}" height="${n(R * 0.4)}" fill="${col}" transform="rotate(${i * 36} ${n(x)} ${n(y)})"/>`; return p + `<circle cx="${x}" cy="${y}" r="${R}" fill="${col}"/><circle cx="${x}" cy="${y}" r="${n(R * 0.4)}" fill="#ff9a56"/>`; };
    b += gear(80, 70, 30, '#7a2e1d') + gear(130, 115, 20, '#9c3b24') + gear(330, 80, 26, '#7a2e1d');
    b += confetti(r, 30, ['#fff', '#ffd166'], 0, 220, 0.7);
    return s + '@' + b;
  };
  S.flowers = r => {
    let s = sky('#ffe1e8', '#fff4e6');
    let b = bg();
    for (let i = 0; i < 18; i++) b += heart(r() * 400, r() * 120, 6 + r() * 8, '#ff8fab', 0.45, (r() - 0.5) * 30);
    const cols = ['#e63946', '#ff8fab', '#ffb703', '#c77dff', '#ff5d8f'];
    for (let i = 0; i < 9; i++) {
      const x = 120 + i * 20 + (r() - 0.5) * 10, top = 70 + r() * 40, c = cols[i % 5];
      b += `<path d="M200,215 Q${n((x + 200) / 2)},${n(top + 60)} ${n(x)},${n(top + 10)}" stroke="#3a8a4a" stroke-width="3" fill="none"/><ellipse cx="${n(x)}" cy="${n(top)}" rx="13" ry="15" fill="${c}"/><path d="M${n(x - 13)},${n(top - 2)} q6,-14 13,-4 q7,-10 13,4" fill="${c}" stroke="rgba(0,0,0,.12)"/><ellipse cx="${n(x - 4)}" cy="${n(top - 4)}" rx="3" ry="6" fill="#fff" opacity=".3"/>`;
    }
    b += `<path d="M170,190 L230,190 L215,220 L185,220Z" fill="#c9a7eb"/><path d="M165,188 q35,18 70,0" stroke="#7b2cbf" stroke-width="4" fill="none"/>`;
    return s + '@' + b;
  };
  S.balloons = r => {
    let s = sky('#7fd3ff', '#d8f3ff');
    let b = bg() + cloud(70, 160, 50, '#fff', 0.9) + cloud(330, 180, 60, '#fff', 0.9);
    const cols = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff924c'];
    for (let i = 0; i < 9; i++) b += balloon(30 + i * 43 + (r() - 0.5) * 16, 40 + r() * 90, 14 + r() * 10, cols[i % 6]);
    b += `<path d="M300,30 l20,-20 l20,20 l-20,30Z" fill="#ff595e"/><path d="M300,30 h40 M320,10 v50" stroke="#fff" stroke-width="1.5"/><path d="M320,60 q10,20 -5,35 q-10,15 5,30" stroke="#333" fill="none" stroke-width="1"/>`;
    return s + '@' + b;
  };
  S.spring = r => {
    let s = sky('#a8e6ff', '#e9fbe5');
    let b = bg() + `<circle cx="320" cy="50" r="26" fill="#fff3a6"/>` + `<path d="M0,160 Q120,120 230,150 T400,140 L400,220 L0,220Z" fill="#a3d977"/><path d="M0,190 Q150,165 260,186 T400,180 L400,220 L0,220Z" fill="#7cc35c"/>`;
    for (let i = 0; i < 40; i++) b += blossom(r() * 400, 160 + r() * 60, 3.5 + r() * 3, ['#fff', '#ffe066', '#ff9ec4', '#b8a1ff'][i % 4], '#f7a400');
    for (let i = 0; i < 3; i++) { const x = 60 + i * 130, y = 50 + r() * 50; b += `<path d="M${x},${y} q-10,-12 -20,-4 q10,2 20,4 q10,-12 20,-4 q-10,2 -20,4" fill="${['#ff9f1c', '#9b5de5', '#f15bb5'][i]}"/>`; }
    return s + '@' + b;
  };
  S.autumn = r => {
    let s = sky('#ffcf8a', '#f0884a', '#b5482a');
    let b = bg() + `<circle cx="80" cy="60" r="30" fill="#fff1c4" opacity=".8"/>`;
    for (let i = 0; i < 30; i++) b += leaf(r() * 400, r() * 220, 7 + r() * 10, ['#d62828', '#f77f00', '#fcbf49', '#a0522d'][i % 4], r() * 360);
    b += `<path d="M0,200 Q200,180 400,200 L400,220 L0,220Z" fill="#7a3b1e"/>`;
    [[260, 196, 22], [300, 200, 16]].forEach(([x, y, z]) => { b += `<ellipse cx="${x}" cy="${y}" rx="${z}" ry="${z * 0.75}" fill="#f57c00"/><ellipse cx="${x}" cy="${y}" rx="${z * 0.45}" ry="${z * 0.75}" fill="#fb8c00"/><rect x="${x - 2}" y="${y - z * 0.95}" width="4" height="${z * 0.3}" fill="#4e6b2a"/>`; });
    return s + '@' + b;
  };
  S.shopping = r => {
    let s = sky('#ff5f6d', '#ffc371');
    let b = bg() + confetti(r, 40, ['#fff', '#ffe066', '#7b2cbf'], 0, 220, 0.6);
    [[90, 120, '#7b2cbf'], [170, 140, '#118ab2'], [250, 115, '#ef476f'], [320, 145, '#06d6a0']].forEach(([x, y, c]) => { b += `<path d="M${x - 14},${y - 30} q14,-28 28,0" stroke="#333" stroke-width="3" fill="none"/><rect x="${x - 26}" y="${y - 30}" width="52" height="60" rx="5" fill="${c}"/><rect x="${x - 26}" y="${y - 30}" width="52" height="10" fill="#000" opacity=".12"/>`; });
    b += `<g transform="translate(205 50) rotate(-12)"><rect x="-38" y="-18" width="76" height="36" rx="6" fill="#fff"/><circle cx="-26" cy="0" r="4" fill="#ff5f6d"/><text x="6" y="7" font-family="sans-serif" font-weight="800" font-size="20" fill="#ff5f6d" text-anchor="middle">-50%</text></g>`;
    return s + '@' + b;
  };
  S.sea = r => {
    let s = sky('#66d1ff', '#d9f5ff');
    let b = bg() + `<circle cx="320" cy="55" r="28" fill="#fff3a6"/>` + cloud(110, 50, 40, '#fff', 0.9);
    b += waves(120, '#36a3d9', 6, 60) + waves(145, '#1f86c2', 6, 70) + waves(175, '#156aa3', 6, 80) + `<path d="M0,205 Q200,190 400,205 L400,220 L0,220Z" fill="#f3d9a4"/>`;
    b += `<path d="M150,110 L150,70 L180,108Z" fill="#fff"/><path d="M128,112 h60 l-10,10 h-42Z" fill="#e63946"/>`;
    return s + '@' + b;
  };
  S.stars = r => {
    let s = sky('#040818', '#0f1d4a', '#1a3a5c') + `<filter id="bl"><feGaussianBlur stdDeviation="12"/></filter>`;
    let b = bg() + `<path d="M-20,150 Q120,90 250,130 T420,90" stroke="#3ff2b0" stroke-width="40" fill="none" opacity=".25" filter="url(#bl)"/><path d="M-20,120 Q140,70 260,100 T420,70" stroke="#8a7dff" stroke-width="30" fill="none" opacity=".22" filter="url(#bl)"/>`;
    b += dots(r, 120, '#fff', 0, H, 1.2);
    [[250, 60], [262, 52], [272, 64], [258, 72], [244, 50], [280, 48], [268, 78]].forEach(([x, y], i) => { b += star(x, y, 5 + (i % 3), '#e8f1ff', 4, 0.25, 0); });
    b += mountains([[205, 20, '#050a1a', 31]]);
    return s + '@' + b;
  };
  S.music = r => {
    let s = sky('#3a0ca3', '#7209b7', '#f72585');
    let b = bg();
    for (let k = 0; k < 5; k++) b += `<path d="M-10,${80 + k * 10} Q200,${50 + k * 10} 410,${90 + k * 10}" stroke="#fff" stroke-width="1.2" fill="none" opacity=".5"/>`;
    for (let i = 0; i < 12; i++) { const x = 20 + i * 32 + (r() - 0.5) * 10, y = 70 + r() * 70, c = ['#ffd60a', '#4cc9f0', '#fff', '#ff99c8'][i % 4]; b += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="7" ry="5" fill="${c}" transform="rotate(-20 ${n(x)} ${n(y)})"/><path d="M${n(x + 6)},${n(y - 2)} v-28 q8,6 12,14" stroke="${c}" stroke-width="2.5" fill="none"/>`; }
    b += confetti(r, 40, ['#ffd60a', '#4cc9f0', '#fff'], 0, 220, 0.6);
    return s + '@' + b;
  };
  S.beer = r => {
    let s = `<pattern id="dia" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="40" height="40" fill="#e9f2fb"/><rect width="20" height="20" fill="#4f8fd6"/><rect x="20" y="20" width="20" height="20" fill="#4f8fd6"/></pattern>`;
    let b = `<rect width="400" height="220" fill="url(#dia)"/><rect width="400" height="220" fill="#fff" opacity=".25"/>`;
    [[140, 120], [250, 130]].forEach(([x, y]) => { b += `<rect x="${x - 35}" y="${y - 50}" width="70" height="95" rx="8" fill="#f7b32b" stroke="#fff" stroke-width="4"/><path d="M${x + 35},${y - 30} q30,0 30,25 q0,25 -30,25" stroke="#fff" stroke-width="8" fill="none"/>` + [0, 1, 2, 3].map(k => `<circle cx="${x - 30 + k * 20}" cy="${y - 52}" r="14" fill="#fff"/>`).join('') + `<path d="M${x - 15},${y - 30} v60 M${x + 5},${y - 30} v60" stroke="#ffd36b" stroke-width="5"/>`; });
    b += `<path d="M330,170 c-30,-40 30,-40 0,0 c-30,40 30,40 0,0" stroke="#a0622d" stroke-width="10" fill="none" transform="rotate(90 330 170)"/>`;
    return s + '@' + b;
  };
  S.tomato = r => {
    let s = sky('#fff1e6', '#ffd6cc');
    let b = bg();
    for (let i = 0; i < 14; i++) { const x = r() * 400, y = r() * 220, z = 20 + r() * 30; let d = ''; for (let k = 0; k < 9; k++) { const a = k * 40 * Math.PI / 180, rr = z * (0.6 + r() * 0.6); d += `${k ? 'L' : 'M'}${n(x + Math.cos(a) * rr)},${n(y + Math.sin(a) * rr)} `; } b += `<path d="${d}Z" fill="#e5383b" opacity=".55"/>`; }
    for (let i = 0; i < 10; i++) { const x = 30 + r() * 340, y = 30 + r() * 160, z = 12 + r() * 10; b += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(z)}" fill="#d62828"/><ellipse cx="${n(x - z * 0.35)}" cy="${n(y - z * 0.35)}" rx="${n(z * 0.2)}" ry="${n(z * 0.3)}" fill="#fff" opacity=".4"/>` + star(x, y - z * 0.85, z * 0.45, '#2b9348', 5, 0.4); }
    return s + '@' + b;
  };
  S.football = r => {
    let s = '';
    let b = `<rect width="400" height="220" fill="#2d8a3e"/>`;
    for (let i = 0; i < 8; i++) b += `<rect x="${i * 50}" width="25" height="220" fill="#277a37"/><line x1="${i * 50}" y1="0" x2="${i * 50}" y2="220" stroke="#fff" stroke-width="2" opacity=".7"/>`;
    b += `<g transform="translate(200 110) rotate(-25)"><ellipse rx="60" ry="34" fill="#7b3f1d"/><path d="M-30,0 h60" stroke="#fff" stroke-width="4"/>${[-20, -10, 0, 10, 20].map(x => `<path d="M${x},-6 v12" stroke="#fff" stroke-width="3"/>`).join('')}<path d="M-50,-14 q5,14 0,28 M50,-14 q-5,14 0,28" stroke="#fff" stroke-width="3" fill="none"/></g>`;
    return s + '@' + b;
  };
  S.clover = r => {
    let s = sky('#1f8f45', '#7fd08a');
    let b = bg();
    const leafAt = (x, y, z, a, c) => `<path transform="translate(${n(x)} ${n(y)}) rotate(${n(a)}) scale(${n(z)})" d="M0,0 C-0.15,-0.25 -0.6,-0.45 -0.55,-0.8 C-0.5,-1.05 -0.15,-1.05 0,-0.8 C0.15,-1.05 0.5,-1.05 0.55,-0.8 C0.6,-0.45 0.15,-0.25 0,0Z" fill="${c}"/>`;
    for (let i = 0; i < 18; i++) {
      const x = r() * 400, y = r() * 220, z = 10 + r() * 16, rot = r() * 360, c = ['#0b6e2e', '#e9f7e5', '#16a34a'][i % 3];
      b += `<g opacity="${n(0.55 + r() * 0.45)}"><path transform="rotate(${n(rot)} ${n(x)} ${n(y)})" d="M${n(x)},${n(y)} q${n(z * 0.2)},${n(z * 0.7)} ${n(z * 0.05)},${n(z * 1.2)}" stroke="${c}" stroke-width="2" fill="none"/>${[0, 120, 240].map(k => leafAt(x, y, z, rot + k + 180, c)).join('')}</g>`;
    }
    return s + '@' + b;
  };
  S.letters = r => {
    let s = sky('#fdf6e3', '#efe3c8');
    let b = bg(); const ch = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ한글';
    for (let i = 0; i < 30; i++) b += `<text x="${n(r() * 400)}" y="${n(20 + r() * 200)}" font-family="sans-serif" font-weight="700" font-size="${n(16 + r() * 38)}" fill="${['#cd2e3a', '#0047a0', '#2b2b2b'][i % 3]}" opacity="${n(0.25 + r() * 0.6)}">${[...ch][Math.floor(r() * [...ch].length)]}</text>`;
    return s + '@' + b;
  };

  /* ---- which scene for which festival ---- */
  const RULES = [
    [/Hồi giáo|Eid|Hari Raya|Idul|Ramadan|Ramazan|Kurban|Arafat|Hajj|Maulid|Nhà tiên tri|Isra|Muharram/i, 'islamic'],
    [/Ông Công|Tết Nguyên Đán|Tết âm lịch|Seollal|Imlek|Xuân Tiết/i, 'tet'],
    [/Nguyên Tiêu|Rằm tháng Giêng|đèn lồng|Obon|Trung Nguyên/i, 'lantern'],
    [/Trung Thu|Chuseok|Tsukimi/i, 'midautumn'],
    [/Shōgatsu|Ōmisoka|Setsubun|Thanh Minh|Hàn thực|Trùng Cửu|Hùng Vương|Đền Hùng|Văn hóa/i, 'ink'],
    [/Chợ Giáng sinh|Giáng sinh|Sinterklaas|Nikolaus|Posadas|Ba Vua|Epifania|Hiển Linh/i, 'christmas'],
    [/Phục Sinh|Pasquetta/i, 'easter'],
    [/Tuần Thánh|Chandeleur|Thăng Thiên|Ngũ Tuần|Mình Máu|Đức Mẹ|Các Thánh|Các Đẳng|Finados/i, 'church'],
    [/Phật Đản|Vesak|Waisak|Wesak|Visakha|Makha|Asahna|Vu Lan|Chùa Hương/i, 'buddhist'],
    [/Diwali|Deepavali|Thaipusam/i, 'diwali'], [/Holi/i, 'holi'], [/Songkran/i, 'water'], [/Krathong/i, 'krathong'],
    [/anh đào|Hinamatsuri/i, 'sakura'], [/tulip/i, 'tulip'], [/Halloween/i, 'halloween'], [/Người chết|Muertos/i, 'muertos'],
    [/băng tuyết|Chuột chũi/i, 'ice'], [/Đoan Ngọ/i, 'dragonboat'], [/Valentin|White Day|Pepero|Tình nhân|Tình yêu|Namorados|Enamorados|Ngày 520|Ngọt ngào|Black Day/i, 'love'], [/Thất Tịch|Tanabata/i, 'tanabata'],
    [/Oktoberfest/i, 'beer'], [/Tomatina/i, 'tomato'], [/Super Bowl/i, 'football'], [/Patrick/i, 'clover'], [/Hangul|Burns|Tatiana/i, 'letters'],
    [/Âm nhạc|Musique/i, 'music'],
    [/Carnaval|Karneval|hóa trang|bánh kếp|Sinulog|Notting Hill|Fallas|Festa Junina|San Fermín|Maslenitsa|Cinco de Mayo|Hội chợ tháng Tư/i, 'carnival'],
    [/Tạ ơn|Thu phân|Beaujolais|mùa màng/i, 'autumn'],
    [/Độc thân|mua sắm/i, 'shopping'],
    [/Tưởng niệm|Cựu chiến binh|ANZAC|Đình chiến|Sự thật & Hòa giải|Bhumibol|Hòa bình 228/i, 'memorial'],
    [/Thiếu nhi|Thành nhân|Thanh niên|Thể thao|Shichi-Go-San|Cá tháng Tư|Bạn bè/i, 'balloons'],
    [/của Mẹ|Phụ nữ|Nhà giáo|Kính lão|Gia đình|Mothering|của Cha|Cha Mẹ|Kartini|Sant Jordi|Hoàng hậu|đua ngựa/i, 'flowers'],
    [/Biển|Umi|Ferragosto|mùa hè/i, 'sea'], [/Matariki|Nyepi/i, 'stars'],
    [/Xuân phân|mùa xuân|Golden Week|đầu tháng 5|Sham el-Nessim/i, 'spring'],
    [/Năm mới|giao thừa|Dương lịch|Pháo hoa|Guy Fawkes|San Juan|Kupala/i, 'fireworks'],
    [/Lao động/i, 'labor']
  ];
  const FLAG = {VN: ['#da251d', '#ffcd00'], CN: ['#de2910', '#ffde00'], JP: ['#ffffff', '#bc002d'], KR: ['#ffffff', '#cd2e3a', '#0047a0'], TW: ['#fe0000', '#000095', '#ffffff'], HK: ['#de2910', '#ffffff'], TH: ['#a51931', '#f4f5f8', '#2d2a4a'], SG: ['#ef3340', '#ffffff'], MY: ['#cc0001', '#ffffff', '#010066', '#ffcc00'], ID: ['#ce1126', '#ffffff'], PH: ['#0038a8', '#ce1126', '#ffffff', '#fcd116'], IN: ['#ff9933', '#ffffff', '#138808'], AE: ['#00732f', '#ffffff', '#ff0000'], SA: ['#006c35', '#ffffff'], TR: ['#e30a17', '#ffffff'], EG: ['#ce1126', '#ffffff', '#c09300'], GB: ['#012169', '#ffffff', '#c8102e'], FR: ['#0055a4', '#ffffff', '#ef4135'], DE: ['#dd0000', '#ffce00', '#222222'], IT: ['#009246', '#ffffff', '#ce2b37'], ES: ['#aa151b', '#f1bf00'], NL: ['#ae1c28', '#ffffff', '#21468b', '#ff7f00'], RU: ['#ffffff', '#0039a6', '#d52b1e'], US: ['#b22234', '#ffffff', '#3c3b6e'], CA: ['#ff0000', '#ffffff'], MX: ['#006847', '#ffffff', '#ce1126'], BR: ['#009c3b', '#ffdf00', '#002776'], AR: ['#74acdf', '#ffffff', '#f6b40e'], AU: ['#00008b', '#ffffff', '#ff0000'], NZ: ['#00247d', '#ffffff', '#cc142b']};
  function themeOf(name) { for (const [re, t] of RULES) if (re.test(name)) return t; return 'national'; }
  // month banner when no festival is picked: the season (Vietnam / northern hemisphere)
  const SEASON = {1: 'fireworks', 2: 'spring', 3: 'spring', 4: 'sakura', 5: 'spring', 6: 'sea', 7: 'sea', 8: 'sea', 9: 'autumn', 10: 'autumn', 11: 'autumn', 12: 'christmas'};

  const cache = {};
  function svg(theme, cc, seed) {
    const r = rnd(hash(theme + cc + seed));
    const f = S[theme] || S.national;
    const out = f === S.national ? f(r, FLAG[cc] || ['#e63946', '#ffffff', '#1d3557']) : f(r);
    const [defs, body] = out.split('@');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`;
  }
  // CSS background value for a scene; the same picture is cropped to fit a thumbnail or a banner
  function url(theme, cc = '', seed = '') {
    const k = theme + '|' + cc + '|' + seed;
    // single quotes, and none inside, so the value also works inside a style="" attribute
    return cache[k] || (cache[k] = `url('data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg(theme, cc, seed)).replace(/'/g, '%27')}')`);
  }
  const forEvent = e => url(themeOf(e[1]), e[0], e[1]);
  const api = {svg, url, themeOf, forEvent, FLAG, SEASON, THEMES: Object.keys(S)};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PDArt = api;
})(typeof window !== 'undefined' ? window : globalThis);
