import sys, json, re, pathlib
import os, pathlib as _pl
ROOT = _pl.Path(__file__).resolve().parents[2]   # the repository
from playwright.sync_api import sync_playwright
WWW = pathlib.Path(str(ROOT) + '/www')
W = int(sys.argv[1]) if len(sys.argv) > 1 else 390
FAKE = r"""
window.__vsTestPlugin = (() => {
  let cb = null; const emit = o => cb && cb(o); const wait = ms => new Promise(r => setTimeout(r, ms));
  return {
    addListener: (n, f) => { cb = f; return {remove() {}}; },
    open: async ({path}) => ({path: 'http://local/vs/vs-test.mp4', duration: 8000, width: 720, height: 1280, audio: true, bytes: 49484, sdk: 34, free: 5e9}),
    pick: async () => ({path: 'http://local/vs/vs-test.mp4', duration: 8000, width: 720, height: 1280, audio: true, bytes: 49484, sdk: 34, free: 5e9}),
    listen: async () => { for (let i = 1; i <= 2; i++) { emit({stage: 'listen', i, n: 2, text: 'x'}); await wait(150); } return {segments: [{s: 800, e: 3900, text: '大家好，今天我们来看新赛季的阵容。'}, {s: 4600, e: 6800, text: '周瑜这套阵容非常强势。'}], engine: 'ondevice', note: ''}; },
    frames: async () => { const fr = []; for (let i = 0; i < 8; i++) { emit({stage: 'frames', i: i + 1, n: 8}); fr.push({t: i * 1000 + 500, l: [[0.13, 0.13, 0.74, 0.07, '王者万象棋新赛季']].concat(i >= 3 ? [[0.3, 0.465, 0.4, 0.045, '周瑜阵容推荐']] : []).concat([[0.25, 0.92, 0.5, 0.015, '本视频仅供测试 小字说明 不需要翻译']])}); } await wait(100); return {w: 720, h: 1280, every: 1000, frames: fr}; },
    analyze: async () => { for (let i = 1; i <= 2; i++) { emit({stage: 'listen', i, n: 2, text: 'x'}); emit({stage: 'frames', i: i * 4, n: 11}); await wait(150); } const fr = []; for (let i = 0; i < 11; i++) { const l = [[0.13, 0.13, 0.74, 0.07, '王者万象棋新赛季', 0xc83c28, 0xfff0c8, 1, 0.9]]; if (i >= 3) l.push([0.3, 0.465, 0.4, 0.045, '周瑜阵容推荐', 0x2c1e4a, 0xffffff, 0, 0.9]); if (i >= 5) { l.push([0.39, 0.628, 0.217, 0.04, '王昭君', 0xf0e2c8, 0x462d1e, 1, 0.95]); l.push([0.345, 0.715, 0.31, 0.031, '棋手升至4级', 0xbe4632, 0xffffff, 1, 0.9]); } l.push([0.25, 0.86, 0.5, 0.035, ['大家好今天来看新赛季', '周瑜这套阵容非常强势', '只需一张周瑜就能吃鸡', '记得点赞收藏', '拳打海月脚踢东皇', '被七个人围殴还能满血获胜'][Math.floor(i / 2)], 0x181012, 0xffd638, 1, 0.9]); fr.push(i === 7 || i === 8 ? {t: i * 1000 + 500, same: 1} : {t: i * 1000 + 500, l}); } return {segments: [{s: 800, e: 3900, text: '大家好，今天我们来看新赛季的阵容。'}, {s: 4600, e: 6800, text: '周瑜这套阵容非常强势。'}], engine: 'Speech Services by Google', note: '', w: 720, h: 1280, every: 1000, frames: fr, ocr: 9, same: 2, ms: 4200}; },
    copy: async ({text}) => { window.__copied = text; }, paste: async () => ({text: window.__copied || ''}), openClaude: async () => ({app: false}),
    last: async () => ({}),
    render: async () => { for (const p of [20, 60, 100]) { emit({stage: 'render', p}); await wait(150); } return {name: 'PhienDich_20261215_070000.mp4', where: 'Movies/PhienDich', uri: 'content://x', path: '/x'}; },
    cancel: async () => {}, share: async () => {}, view: async () => {}
  };
})();
"""
TR = {'大家好': 'Xin chào mọi người, hôm nay chúng ta xem đội hình mùa mới.', '周瑜这套': 'Đội hình Chu Du này rất mạnh, giết địch rất nhanh.', '王者万象棋新赛季': 'Mùa mới Vương Giả Vạn Tượng Kỳ', '周瑜阵容推荐': 'Đề xuất đội hình Chu Du'}
def tr(q):
    out = []
    for line in q.split('\n'):
        out.append(next((v for k, v in TR.items() if line.startswith(k[:3])), 'dịch: ' + line))
    return '\n'.join(out)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': W, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERR ' + str(e)))
    pg.add_init_script(FAKE)
    def route(r):
        u = r.request.url
        if u.startswith('http://local/vs/'): return r.fulfill(status=200, content_type='video/mp4', body=open('/tmp/vst/vs-test.mp4', 'rb').read())
        if u.startswith('http://local/'):
            f = WWW / u[len('http://local/'):].split('?')[0]
            if f.exists():
                ct = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml'}.get(f.suffix, 'application/octet-stream')
                return r.fulfill(status=200, content_type=ct, body=f.read_bytes())
            return r.fulfill(status=404, body='')
        if 'translate' in u and 'q=' not in u and r.request.method == 'POST':
            import urllib.parse as up
            q = up.parse_qs(r.request.post_data or '').get('q', [''])[0]
            return r.fulfill(status=200, content_type='application/json', body=json.dumps([[[tr(q), q]], None, 'zh-CN']))
        if 'translate' in u:
            import urllib.parse as up
            q = up.parse_qs(up.urlparse(u).query).get('q', [''])[0]
            return r.fulfill(status=200, content_type='application/json', body=json.dumps([[[tr(q), q]], None, 'zh-CN']))
        return r.abort()
    pg.route('**/*', route)
    pg.goto('http://local/index.html'); pg.wait_for_timeout(800)
    pg.evaluate("window.__show('wk')"); pg.wait_for_timeout(400)
    pg.click('#wkSeg [data-w="video"]'); pg.wait_for_timeout(300)
    shot = lambda n: pg.screenshot(path=f'/tmp/vst/{n}-{W}.png')
    shot('a-start')
    pg.click('#vsPick'); pg.wait_for_timeout(300); shot('b-opts')
    pg.click('#vsGo'); pg.wait_for_timeout(2500)
    pg.evaluate("document.getElementById('vsVideo').currentTime = 5"); pg.wait_for_timeout(800)
    pg.evaluate("document.querySelector('main').scrollTop = document.getElementById('vsReview').offsetTop - 60"); pg.wait_for_timeout(300); shot('c-review')
    pg.evaluate("document.querySelector('main').scrollTop += 700"); pg.wait_for_timeout(300); shot('d-rows')
    pg.evaluate("(() => { const v = document.getElementById('vsVideo'); Object.defineProperty(v, 'currentTime', {get: () => 6.2, set: () => {}, configurable: true}); window.dispatchEvent(new Event('resize')); })()"); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('main').scrollTop = document.getElementById('vsReview').offsetTop - 60"); pg.wait_for_timeout(300); shot('c2-card')
    pg.click('[data-aicopy="0"]'); pg.wait_for_timeout(300)
    print('PROMPT', pg.evaluate("window.__copied"))
    n = pg.evaluate("t => window.__vsApplyAi(t)", "Dạ đây:\n1. Chào anh em, hôm nay xem đội hình mùa mới nào\n2. Đội hình Chu Du này mạnh khỏi bàn\n3. MÙA MỚI VẠN TƯỢNG KỲ\n4. Đội hình Chu Du gợi ý")
    print('applied', n, pg.evaluate("document.getElementById('vsAiNote').textContent"))
    pg.evaluate("document.getElementById('vsAi').scrollIntoView()"); pg.wait_for_timeout(300); shot('c3-ai')
    print('dock', pg.evaluate("(() => { const d = document.getElementById('vsDock').getBoundingClientRect(); return [Math.round(d.top), Math.round(d.bottom), innerHeight, getComputedStyle(document.getElementById('vsDock')).position]; })()")); shot('c4-dock'); pg.click('#vsMake'); pg.wait_for_timeout(900); pg.evaluate("document.getElementById('vsDone').scrollIntoView()"); pg.wait_for_timeout(200); shot('e-done')
    print('subs', pg.evaluate("window.__vs.subs.map(x => [x.s, x.e, x.vi])"))
    print('boxes', pg.evaluate("window.__vs.boxes.map(x => [x.s, x.e, x.src, x.vi, x.bg, x.cover, x.ed])"))
    print('info', pg.evaluate("document.getElementById('vsInfo').textContent"))
    print([l for l in logs if 'PAGEERR' in l or 'rror' in l][:5])
    b.close()
