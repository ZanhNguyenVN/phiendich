import sys, json, re, pathlib, hashlib, urllib.parse
import os, pathlib as _pl
ROOT = _pl.Path(__file__).resolve().parents[2]   # the repository

# the official card files the app reads from game.gtimg.cn, kept in tools/dev/fixtures/cache (not in git) after the first download
def official_part(k):
    import urllib.request
    c = ROOT / 'tools/dev/fixtures/cache' / f'part{k}.json'
    if not c.exists():
        c.parent.mkdir(parents=True, exist_ok=True)
        url = f'https://game.gtimg.cn/images/amside/ide_timer/589094_oscard_new_{k}.js'
        c.write_bytes(urllib.request.urlopen(url, timeout=60).read())
    return c.read_text(encoding='utf-8-sig')
from playwright.sync_api import sync_playwright
WWW = pathlib.Path(str(ROOT) + '/www')
W = int(sys.argv[1]) if len(sys.argv) > 1 else 390
steps = sys.argv[2] if len(sys.argv) > 2 else 'all'
def ph(name):
    h = int(hashlib.md5(name.encode()).hexdigest()[:6], 16) % 360
    ch = name.split('/')[-1][:1]
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="hsl({h},45%,38%)"/><text x="48" y="62" font-size="44" text-anchor="middle" fill="#fff" font-family="sans-serif">{ch}</text></svg>'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': W, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERR ' + str(e)))
    def route(r):
        u = r.request.url; m = re.search(r'oscard_new_(\d+)\.js', u)
        if m: return r.fulfill(status=200, content_type='application/x-javascript', body=official_part(m.group(1)))
        if u.startswith('http://img/'):
            return r.fulfill(status=200, content_type='image/svg+xml', body=ph(urllib.parse.unquote(u[len('http://img/'):-4])))
        if u.startswith('http://local/'):
            f = WWW / u[len('http://local/'):].split('?')[0]
            if f.exists():
                ct = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml'}.get(f.suffix, 'application/octet-stream')
                return r.fulfill(status=200, content_type=ct, body=f.read_bytes())
            return r.fulfill(status=404, body='')
        if 'data/tips.json' in u: return r.fulfill(status=200, content_type='application/json', body=open(str(ROOT) + '/data/tips.json', encoding='utf-8').read())
        if u.split('?')[0].endswith('/data/guides.json'): return r.fulfill(status=200, content_type='application/json', body=open(str(ROOT) + '/data/guides.json', encoding='utf-8').read())
        if 'data/official/notes.json' in u: return r.fulfill(status=200, content_type='application/json', body=open(str(ROOT) + '/data/official/notes.json', encoding='utf-8').read())
        if 'data/official/changes.json' in u: return r.fulfill(status=200, content_type='application/json', body=open(str(ROOT) + '/tools/dev/fixtures/news.json', encoding='utf-8').read())
        if 'translate' in u: return r.fulfill(status=200, content_type='application/json', body=json.dumps([[["(bản dịch máy giả)", "x"]], None, "zh-CN"]))
        return r.abort()
    pg.route('**/*', route)
    pg.goto('http://local/index.html'); pg.wait_for_timeout(700)
    pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(700)
    pg.evaluate("window.__show('gm')"); pg.wait_for_timeout(1200)
    shot = lambda n: pg.screenshot(path=n + '.png')
    top = lambda y=0: (pg.evaluate(f"document.querySelector('main').scrollTop = {y}"), pg.wait_for_timeout(250))
    if steps == 'tips':
        pg.click('[data-cat="M"]'); pg.wait_for_timeout(1500); top(); shot('t01')
        pg.click('[data-tiptag="Cuồng triều kim cương"]'); pg.wait_for_timeout(300); shot('t02')
        pg.click('[data-cat="Z"]'); pg.wait_for_timeout(600); top(900); shot('t03-dz'); top(1700); shot('t04-dz'); top(2600); shot('t05-dz')
        print([l for l in logs if 'PAGEERR' in l]); b.close(); sys.exit(0)
    if steps == 'rk':
        pg.click('[data-cat="R"]'); pg.wait_for_timeout(800); top(); shot('r01-se')
        top(600); shot('r02-se')
        for t in ['eq', 'tal', 'eff', 'hs', 'sk', 'au']:
            pg.click(f'[data-rkt="{t}"]'); pg.wait_for_timeout(400); top(); shot('r1-' + t)
        pg.click('[data-rka="2"]'); pg.wait_for_timeout(300); shot('r1-au2')
        pg.click('[data-rkt="tal"]'); pg.wait_for_timeout(300); pg.select_option('select[data-lusk]', 'avg'); pg.wait_for_timeout(300); pg.select_option('select[data-lumn]', '200'); pg.wait_for_timeout(300); shot('r2-tal-avg')
        pg.fill('[data-luq]', 'hiền'); pg.wait_for_timeout(300); shot('r3-search')
        print(pg.evaluate("[...document.querySelectorAll('.rkr:not([hidden]) .mid b')].slice(0,8).map(b => b.textContent)"))
        print(pg.evaluate("document.querySelectorAll('.rkr').length"))
        print([l for l in logs if 'PAGEERR' in l]); b.close(); sys.exit(0)
    if steps == 'dz':
        pg.click('[data-cat="Z"]'); pg.wait_for_timeout(800); top(); shot('z01')
        for i, y in enumerate([800, 1600, 2400, 3200, 4000, 4800]): top(y); shot('z0%d' % (i + 2))
        pg.fill('[data-dz="r"]', '120'); pg.fill('[data-dz="x"]', '100'); pg.wait_for_timeout(200)
        pg.evaluate("document.getElementById('dzCalcBox').scrollIntoView()"); pg.wait_for_timeout(200); shot('z10-calc')
        pg.select_option('[data-dz="room"]', 'mas'); pg.wait_for_timeout(200); shot('z11-master')
        print(pg.evaluate("document.getElementById('dzOut').innerText"))
        print([l for l in logs if 'PAGEERR' in l]); b.close(); sys.exit(0)
    if steps == 'guide':
        pg.click('[data-cat="D"]'); pg.wait_for_timeout(1500); top(); shot('g01')
        pg.evaluate("document.querySelectorAll('.gdl')[2].open = true"); pg.wait_for_timeout(200)
        pg.evaluate("(() => { const m = document.querySelector('main'), e = document.querySelectorAll('.gdl')[2]; m.scrollTop += e.getBoundingClientRect().top - 90; })()"); pg.wait_for_timeout(200); shot('g02')
        pg.evaluate("(() => { const m = document.querySelector('main'), e = document.querySelectorAll('.gdl')[2]; m.scrollTop += 700; })()"); pg.wait_for_timeout(200); shot('g03')
        pg.evaluate("document.querySelectorAll('.gdl')[9].open = true; document.querySelectorAll('.gdl')[10].open = true"); pg.wait_for_timeout(200)
        pg.evaluate("(() => { const m = document.querySelector('main'), e = document.querySelectorAll('.gdl')[9]; m.scrollTop += e.getBoundingClientRect().top - 90; })()"); pg.wait_for_timeout(200); shot('g04')
        print([l for l in logs if 'PAGEERR' in l]); b.close(); sys.exit(0)
    if steps == 'news':
        pg.click('[data-cat="N"]'); pg.wait_for_timeout(1500); top(); shot('k01-news'); top(700); shot('k02-news')
        print([l for l in logs if 'PAGEERR' in l]); b.close(); sys.exit(0)
    pg.click('[data-cat="D"]'); pg.wait_for_timeout(500); top(); shot('n01-overview')
    sc = lambda sel: pg.evaluate(f"(() => {{ const m = document.querySelector('main'), e = document.querySelector('{sel}'); m.scrollTop += e.getBoundingClientRect().top - 120; }})()")
    sc('#luList'); pg.wait_for_timeout(200); shot('n02-cards')
    pg.click('[data-lufl]'); pg.wait_for_timeout(300); pg.select_option('[data-luh]', '瑶'); pg.wait_for_timeout(400); sc('#luList'); shot('n03-herofilter')
    pg.click('[data-luhx="瑶"]'); pg.wait_for_timeout(300); pg.click('[data-lufl]'); pg.wait_for_timeout(300)
    pg.click('[data-luv="list"]'); pg.wait_for_timeout(300); sc('#luList'); shot('n04-list')
    pg.click('[data-luv="card"]'); pg.wait_for_timeout(300)
    sc('#luTiers'); pg.wait_for_timeout(200); shot('n05-tiers')
    pg.click('[data-lutm="p"]'); pg.wait_for_timeout(300); sc('#luTiers'); shot('n06-tiers-pop')
    pg.evaluate("WXQ.select('D', 0)"); pg.wait_for_timeout(400); top(0); shot('n07-lineup')
    for t in ['play', 'vr', 'hs', 'se', 'eq', 'lv', 'au', 'k', 'sk', 'tal', 'eff', 'ic', 'fm', 'bd']:
        if pg.query_selector(f'[data-lut="{t}"]'):
            pg.click(f'[data-lut="{t}"]'); pg.wait_for_timeout(300); sc('.lutabs'); shot('n08-tab-' + t)
    pg.click('[data-lut="tal"]'); pg.wait_for_timeout(200)
    bs = pg.query_selector_all('[data-lutf^="tc:"]')
    if len(bs) > 1: bs[1].click(); pg.wait_for_timeout(200); sc('.lutabw'); shot('n09-tal-filter')
    pg.select_option('select[data-lusk]', 'avg'); pg.wait_for_timeout(200); pg.select_option('select[data-lumn]', '200'); pg.wait_for_timeout(200); sc('.lutabw'); shot('n09-sort-avg')
    pg.click('[data-ludir]'); pg.wait_for_timeout(200); sc('.lutabw'); shot('n09-sort-flip')
    pg.select_option('select[data-lumn]', '0'); pg.wait_for_timeout(200)
    pg.click('[data-lut="eff"]'); pg.wait_for_timeout(200)
    bs = pg.query_selector_all('[data-lutf^="et:"]')
    if len(bs) > 1: bs[1].click(); pg.wait_for_timeout(200); sc('.lutabw'); shot('n09-eff-filter')
    pg.click('[data-lut="ic"]'); pg.wait_for_timeout(200); pg.fill('[data-luq]', 'chu'); pg.wait_for_timeout(200); sc('.lutabw'); shot('n09-ic-search')
    pg.click('[data-luta="1"]'); pg.wait_for_timeout(300); sc('.lutabw'); shot('n09-arrow-next')
    pg.click('[data-lut="au"]'); pg.wait_for_timeout(200); pg.click('[data-lusub="au:2"]'); pg.wait_for_timeout(200); sc('.lutabs'); shot('n09-tab-au2')
    pg.click('[data-lut="bd"]'); pg.wait_for_timeout(200); pg.evaluate("document.querySelector('main').scrollTop += 700"); pg.wait_for_timeout(200); shot('n09-tab-bd2')
    pg.click('[data-lut="fm"]'); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('.lufm-au').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(300); shot('n09-fm-au')
    eid = pg.evaluate("WXQ.lu.E.find(o => o.by === '阿离' && WXQ.lu.DT[o.key]).id"); pg.evaluate(f"WXQ.select('D', '{eid}')"); pg.wait_for_timeout(400); top(0); shot('n10-entry')
    nid = pg.evaluate("WXQ.lu.E.find(o => o.detBy == null).id"); pg.evaluate(f"WXQ.select('D', '{nid}')"); pg.wait_for_timeout(400); top(0); shot('n11-nodet')
    pg.evaluate("WXQ.select('L', 100 + Object.keys(WXQ.lu.K).indexOf('阿离'))"); pg.wait_for_timeout(400); sc('.lukpi'); shot('n12-lord')
    pg.evaluate("WXQ.select('H', WXQ.data.H.find(h => h.n === '公孙离').i)"); pg.wait_for_timeout(400); sc('.lukpi'); shot('n13-hero')
    print('\n'.join(l for l in logs if 'WXQ' in l or 'ERR' in l or 'rror' in l)[:3000])
    b.close()
