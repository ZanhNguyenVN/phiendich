"""Build the lineup data of the app (www/wxq/lineups.js and data/lineups.json) from a DataWXQ snapshot.

Usage, from the repository root:
    python3 tools/lineups/build.py [snapshot.json] [--at YYYY-MM-DD] [--out DIR]
The snapshot (tools/lineups/in/raw.json by default) has the keys list, det, eq, ks, kd, as read in the page in Dec 2026.
Optional lord and hero tables sit beside it in tools/lineups/in/: k2.txt, k2top3.txt, hs2.txt; without them the
current ones in www/wxq/lineups.js are kept. Lord notes, Vietnamese names and lineup codes are carried over from
www/wxq/lineups.js, and tools/lineups/vn_add.json adds Vietnamese names.

DataWXQ (www.datawxq.com, api.datatft.com) says on www.datawxq.com/developers that its data may be used only by
projects it has authorized, free for players and with the source named. Read and publish new snapshots only once
that authorization is in place.
"""
import json, re, sys, os, argparse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
ap = argparse.ArgumentParser()
ap.add_argument('snapshot', nargs='?', default=os.path.join(HERE, 'in', 'raw.json'))
ap.add_argument('--at', default='')
ap.add_argument('--out', default=ROOT)
args = ap.parse_args()
IN = os.path.dirname(os.path.abspath(args.snapshot))
raw = json.load(open(args.snapshot, encoding='utf-8'))
import datetime as _dt
AT = args.at or raw.get('at') or _dt.date.today().isoformat()

FAC = ['建木', '河洛', '逐鹿', '日落海', '三分之地', '大河流域']
EQ = raw.get('eq', {})
key = lambda h: '+'.join(sorted(x[0] for x in h))


def r2(x, d=2):
    return None if x is None else round(x, d)


def items(lst):
    out = []
    for n in lst or []:
        if n.startswith('#'):
            n = EQ.get(n[1:], '')
        if n:
            out.append(n)
    return out


def ks_of(card):
    out = []
    for s in card.get('ks', []):
        m = re.match(r'^(.+?) ([\d.]+)%$', s.strip())
        if m:
            out.append([m.group(1), float(m.group(2))])
    return out


def code_of(c):
    c = (c or '').strip()
    return c if re.fullmatch(r'\d{3,}', c) else ''


def rows(lst, n, name_fix=None):
    out = []
    for r in (lst or [])[:n]:
        r = list(r)
        if name_fix:
            r[0] = name_fix(r[0])
        out.append(r)
    return out


def detail(rec):
    """the tabs of one lineup, trimmed to what the app shows"""
    o = {}
    o['u'] = [[u[0], u[1], items(u[2])] for u in rec.get('u', [])]
    o['k'] = [[c[0], c[1], c[2], c[3], c[5], c[6], c[4]] for c in rec.get('cm', [])]
    o['vr'] = [[v[0], v[1]] + v[2:] for v in rec.get('v', [])[:12] if v[3]]
    o['hs'] = rec.get('hs', [])
    o['carry'] = rec.get('carry') or ''
    cs = rec.get('cs') or []
    o['cs'] = cs if any(x is not None for x in cs) else None
    o['se'] = rows(rec.get('se'), 12)
    o['eq'] = [[e[0]] + e[1:] for e in rec.get('eq', [])[:6]]
    o['lv'] = [[h, smp, avg, src[:8]] for h, smp, avg, src in rec.get('lv', [])][:2]
    o['au'] = [[a[0], a[1], a[2], [x for x in a[3] if not re.fullmatch(r'\d+', x[0])][:10]] for a in rec.get('au', []) if a[3]]
    o['sk'] = [r for r in rows(rec.get('sk'), 12) if not re.fullmatch(r'\d+', str(r[0]))][:10]
    o['tal'] = rows(rec.get('tal'), 10)
    o['eff'] = rows(rec.get('eff'), 14)
    o['ic'] = rows(rec.get('ic'), 16)
    f = rec.get('form') or {}
    if f.get('r'):
        o['form'] = {'r': f['r'], 'a': f['a'], 'l': f['l'], 'h': [[k, v] for k, v in f['h'].items()]}
    else:
        o['form'] = None
    o['bd'] = [[[c[0], c[1], c[2], c[3], items(c[4])] for c in b] for b in rec.get('bd', []) if b]
    if not o['carry']:
        o['carry'] = max(o['u'], key=lambda u: u[1] or 0)[0] if o['u'] else ''
    return o


L = []
dets = raw['det']
for i, card in enumerate(raw['list']):
    rec = dets.get(str(i)) or dets.get(i)
    if not rec or not rec.get('ok', True):
        print('skip', i, card['t'], file=sys.stderr)
        continue
    first = card['t'].split(' · ')[0]
    o = {'t': card['t'], 'g': card['g'], 'v': card.get('v') or 0, 'h': card['h'], 'pick': card['pick'], 'avg': card['avg'],
         'top1': card['top1'], 'top3': card['top3'], 'fx': first if first in FAC else '', 'ks': ks_of(card)}
    c = code_of(card.get('code'))
    if c:
        o['code'] = c
    o.update(detail(rec))
    L.append(o)

BK = {key(o['h']) for o in L}
KL = {}
for lord, v in raw['ks'].items():
    arr = []
    for c in v['L']:
        if len(c['h']) < 4 or not c['g']:
            continue
        e = [c['t'], c['g'], c.get('v') or 0, c['pick'], c['top3'], c['top1'], c['avg'], ','.join(f'{n}:{lv}' for n, lv in c['h'])]
        cc = code_of(c.get('code'))
        if cc:
            e.append(cc)
        arr.append(e)
    KL[lord] = arr

DT = {}
for k, rec in raw['kd'].items():
    if not rec.get('ok', True) or k in BK:
        continue
    d = detail(rec)
    d['lord'] = rec['lord']
    DT[k] = d

K = raw.get('tiers', {})
HS = raw.get('hs', {})
P = lambda n: os.path.join(IN, n)
if os.path.exists(P('k2.txt')) and os.path.exists(P('k2top3.txt')):
    t3 = dict(l.strip().split('|') for l in open(P('k2top3.txt'), encoding='utf-8') if l.strip())
    K = {}
    for l in open(P('k2.txt'), encoding='utf-8'):
        n, avg, pick, top1, g, ts, tp, tt = l.strip().split('|')
        K[n] = [float(pick), float(avg), float(top1), float(t3[n]), ts, tp, tt]
if os.path.exists(P('hs2.txt')):
    HS = {}
    for l in open(P('hs2.txt'), encoding='utf-8'):
        n, pick, avg, top1, top3, lv, g = l.strip().split('|')
        HS[n] = [float(pick), float(avg), float(top1), float(top3), int(lv), int(g)]
old = open(os.path.join(ROOT, 'www', 'wxq', 'lineups.js'), encoding='utf-8').read()
oldj = json.loads(old[old.index('window.WXQ_LU = ') + 16:].rstrip().rstrip(';'))
KN = oldj['KN']
VN = oldj['VN']
VN.update(json.load(open(os.path.join(HERE, 'vn_add.json'), encoding='utf-8')))
CODES = oldj['CODES']
if not K:
    K = oldj['K']
if not HS:
    HS = oldj['HS']
REV = _dt.datetime.now(_dt.timezone.utc).strftime('%Y-%m-%dT%H:%M')
out = {'at': AT, 'rev': REV, 'days': 7, 'min': 50, 'src': 'DataWXQ', 'url': 'https://www.datawxq.com/lineups',
       'L': L, 'KL': KL, 'DT': DT, 'K': K, 'KN': KN, 'HS': HS, 'VN': VN, 'CODES': CODES}
js = ('/* Vạn Tượng Kỳ Mùa 2: đội hình, kỳ thủ và tướng theo số liệu DataWXQ (www.datawxq.com), chế độ Vạn Tượng Đại Tái,\n'
      f'   7 ngày đến {AT[8:]}/{AT[5:7]}/{AT[:4]}, nguồn "kỳ thủ hàng đầu", mỗi đội hình ít nhất 50 trận. Đọc trên trang web như người dùng bình thường.\n'
      '   L: đội hình phổ biến (h: tướng và cấp TB cuối trận, ks: kỳ thủ [tên, % trận], u: tướng [tên, cấp, trang bị hay mặc],\n'
      '   k: kỳ thủ [tên, trận, % trận, hạng TB, top1, top3, chênh hạng], vr: biến thể [bỏ, thêm, % trùng, trận, % trận, hạng TB, top1, top3],\n'
      '   hs: tướng [tên, trận, cấp TB, % trận, hạng TB, chênh hạng, top1, top3], se/tal/eff: [tên, trận, % trận, hạng TB, chênh hạng, top1, top3],\n'
      '   eq: 3 trang bị của chủ lực [[món], ...như trên], cs: chủ lực [trận, cấp TB, % MVP], lv: nguồn cấp [tướng, trận có chi tiết, cấp TB,\n'
      '   [[nguồn, cấp/trận, lần/trận, số trận có]]], au: đấu giá [lần, vòng, trận, [[lá, trận, % trận, giá TB, hạng TB, top1, top3]]],\n'
      '   sk: bí kỹ [tên, kỳ thủ, trận, % trận, hạng TB, top1, top3], ic: số trang bị [tướng, trận, TB món, % và hạng TB khi 0/1/2/3 món],\n'
      '   form: % trận có tướng theo vòng (a: lần đấu giá ngay trước vòng, l: cấp kỳ thủ), bd: bàn cờ tham khảo [[cột, hàng, tướng, -, [trang bị]]].\n'
      '   KL: mọi đội hình của từng kỳ thủ khi lọc theo kỳ thủ đó [tên, trận, số biến thể, % trận của kỳ thủ, top3, top1, hạng TB, "tướng:cấp,...", mã?].\n'
      '   DT: các thẻ chi tiết (như L) của đội chỉ có trong danh sách theo kỳ thủ, theo bộ tướng, đọc với kỳ thủ chơi nhiều nhất (lord).\n'
      '   K: kỳ thủ [% chọn, hạng TB, top1, top3, bậc sức mạnh, bậc phổ biến, bậc về nhất]. HS: tướng [% chọn, hạng TB, top1, top3, cấp TB, trận]. */\n'
      'window.WXQ_LU = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
os.makedirs(os.path.join(args.out, 'www', 'wxq'), exist_ok=True)
open(os.path.join(args.out, 'www', 'wxq', 'lineups.js'), 'w', encoding='utf-8').write(js)
os.makedirs(os.path.join(args.out, 'data'), exist_ok=True)
txt = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(args.out, 'data', 'lineups.json'), 'w', encoding='utf-8').write(txt)
json.dump({'at': AT, 'rev': REV, 'bytes': len(txt.encode('utf-8')), 'L': len(L), 'KL': sum(len(v) for v in KL.values()), 'DT': len(DT)}, open(os.path.join(args.out, 'data', 'lineups-ver.json'), 'w', encoding='utf-8'))
print(len(js), 'L', len(L), 'KL', sum(len(v) for v in KL.values()), 'DT', len(DT))
