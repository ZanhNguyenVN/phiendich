"""Runs the app's Dịch video screen in Chrome with a stand-in plugin that returns real OCR lines (from ocr_frames.py)
and a stand-in translator (a zh→vi table, else 'dịch: …'), then takes pictures of the preview at given times.
usage: look_real.py ocr.json video.mp4 tr.json outdir t1,t2,... [width]"""
import sys, json, pathlib
import os, pathlib as _pl
ROOT = _pl.Path(__file__).resolve().parents[2]   # the repository
from playwright.sync_api import sync_playwright
WWW = pathlib.Path(str(ROOT) + '/www')
ocr, video, trf, outdir, times = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], [float(x) for x in sys.argv[5].split(',')]
VW = int(sys.argv[6]) if len(sys.argv) > 6 else 480
D = json.load(open(ocr)); TRT = json.load(open(trf)) if pathlib.Path(trf).exists() else {}
pathlib.Path(outdir).mkdir(parents=True, exist_ok=True)
VID = open(video, 'rb').read()
info = {'path': 'http://local/vs/v.mp4', 'duration': D.get('duration', len(D['frames']) * D['every']), 'width': D['w'], 'height': D['h'], 'audio': True, 'bytes': 2e6, 'sdk': 34, 'free': 5e9}
FAKE = """
window.__vsTestPlugin = (() => {
  let cb = null; const emit = o => cb && cb(o); const wait = ms => new Promise(r => setTimeout(r, ms));
  const INFO = %s, R = %s;
  return {
    addListener: (n, f) => { cb = f; return {remove() {}}; },
    open: async () => INFO, pick: async () => INFO,
    analyze: async () => { emit({stage: 'frames', i: 1, n: 2}); await wait(100); return Object.assign({segments: [], engine: 'Paraformer trên máy', note: '', ocr: 10, same: 0, ms: 3000}, R); },
    copy: async ({text}) => { window.__copied = text; }, paste: async () => ({text: window.__copied || ''}), openClaude: async () => ({app: false}),
    last: async () => ({}), asrInfo: async () => ({lib: true, ready: true, bytes: 82000000, size: 82000000}),
    render: async () => ({name: 'x.mp4', where: 'Movies', uri: 'content://x', path: '/x'}),
    cancel: async () => {}, share: async () => {}, view: async () => {}
  };
})();
""" % (json.dumps(info), json.dumps({'w': D['w'], 'h': D['h'], 'every': D['every'], 'frames': D['frames']}, ensure_ascii=False))
def tr(q):
    return '\n'.join(TRT.get(line.strip(), 'dịch: ' + line) for line in q.split('\n'))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': VW, 'height': 900}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERR ' + str(e)))
    pg.add_init_script(FAKE)
    def route(r):
        u = r.request.url
        if u.startswith('http://local/vs/'):
            data = VID; rg = r.request.headers.get('range')
            if rg:
                a, _, z = rg.replace('bytes=', '').partition('-'); a = int(a or 0); z = int(z) if z else len(data) - 1
                return r.fulfill(status=206, headers={'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Range': f'bytes {a}-{z}/{len(data)}', 'Content-Length': str(z - a + 1)}, body=data[a:z + 1])
            return r.fulfill(status=200, headers={'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes'}, body=data)
        if u.startswith('http://local/'):
            f = WWW / u[len('http://local/'):].split('?')[0]
            if f.exists():
                ct = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf'}.get(f.suffix, 'application/octet-stream')
                return r.fulfill(status=200, content_type=ct, body=f.read_bytes())
            return r.fulfill(status=404, body='')
        if 'translate' in u:
            import urllib.parse as up
            q = up.parse_qs(r.request.post_data or '').get('q', [''])[0] if r.request.method == 'POST' else up.parse_qs(up.urlparse(u).query).get('q', [''])[0]
            return r.fulfill(status=200, content_type='application/json', body=json.dumps([[[tr(q), q]], None, 'zh-CN']))
        return r.abort()
    pg.route('**/*', route)
    pg.goto('http://local/index.html'); pg.wait_for_timeout(800)
    pg.evaluate("localStorage.clear()")
    pg.goto('http://local/index.html'); pg.wait_for_timeout(800)
    pg.evaluate("window.__show('wk')"); pg.wait_for_timeout(300)
    pg.click('#wkSeg [data-w="video"]'); pg.wait_for_timeout(300)
    pg.click('#vsPick'); pg.wait_for_timeout(400)
    import os
    if os.environ.get('MINH'): pg.select_option('#vsMinH', os.environ['MINH'])
    pg.click('#vsGo'); pg.wait_for_timeout(3000)
    print(pg.evaluate("document.getElementById('vsInfo') ? document.getElementById('vsInfo').textContent : ''")[:600])
    boxes = pg.evaluate("JSON.stringify((window.__vsState ? window.__vsState() : {}))")
    for t in times:
        pg.evaluate(f"(() => {{ const v = document.getElementById('vsVideo'); v.pause(); v.currentTime = {t}; }})()"); pg.wait_for_timeout(900)
        pg.locator('#vsPlay').screenshot(path=f'{outdir}/t{t:05.1f}.png')
    pg.locator('#vsReview').screenshot(path=f'{outdir}/review.png')
    open(f'{outdir}/logs.txt', 'w').write('\n'.join(logs))
    b.close()
