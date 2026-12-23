"""Read a video the way the app's VideoSub.readFrames does: one frame every `every` ms (at i*every + every/2), skip
frames that did not change (same 64-px grey thumbnail test), read Chinese lines, sample colours around each line.
Output: JSON {w, h, every, frames:[{t, l:[[x,y,w,h,text,bg,fg,flat,conf]...]} | {t, same:1}]} like the plugin.
Uses RapidOCR (PaddleOCR models) in place of ML Kit, so line splitting differs somewhat."""
import sys, json, subprocess, os
import numpy as np, cv2
from rapidocr_onnxruntime import RapidOCR

src, out, every = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1000
cap = cv2.VideoCapture(src)
fps = cap.get(cv2.CAP_PROP_FPS); nfr = cap.get(cv2.CAP_PROP_FRAME_COUNT); dur = int(nfr / fps * 1000)
W, H = int(cap.get(3)), int(cap.get(4))
ocr = RapidOCR()

def thumb(bm):
    th = max(8, min(128, round(64 * bm.shape[0] / bm.shape[1])))
    t = cv2.resize(bm, (64, th), interpolation=cv2.INTER_AREA).astype(np.int32)
    return (t[:, :, 2] * 3 + t[:, :, 1] * 6 + t[:, :, 0]) // 10

def unchanged(a, b):
    if a.shape != b.shape: return False
    d = np.abs(a - b)
    return d.mean() < 3.0 and int((d > 22).sum()) <= 2

def colors(bm, l, t, r, b):
    """port of VideoSubPlugin.colors: strips beside the letters, median near the mode, letters, free room"""
    Hh, Ww = bm.shape[:2]; vert = (b - t) > (r - l) * 1.8; sz = max(1, (r - l) if vert else (b - t))
    mx = 0 if vert else max(3, round(sz * 0.6)); my = max(3, round(sz * 0.25)) if vert else max(2, round(sz * 0.15))
    L, T, R, B = max(0, l - mx), max(0, t - my), min(Ww, r + mx), min(Hh, b + my)
    if R - L < 3 or B - T < 3: return 0x0c0e16, 0xffffff, 0, l, r
    px = bm[T:B, L:R, ::-1].astype(np.int32)
    mask = np.ones(px.shape[:2], bool); mask[max(0, t) - T:min(Hh, b) - T, max(0, l) - L:min(Ww, r) - L] = False
    ring = px[mask]
    if not len(ring): return 0x0c0e16, 0xffffff, 0, l, r
    q = ring >> 4; key = q[:, 0] << 8 | q[:, 1] << 4 | q[:, 2]
    best = np.bincount(key, minlength=4096).argmax()
    b0 = np.array([(best >> 8) * 16 + 8, ((best >> 4) & 15) * 16 + 8, (best & 15) * 16 + 8])
    d = np.abs(ring - b0).sum(1)
    near = (d < 60).sum(); close = ring[d < 36]
    bgc = np.median(close, 0).astype(int) if len(close) else b0
    flat = near >= len(ring) * 0.62
    inner = px[~mask]
    di = np.abs(inner - bgc).sum(1) // 3
    k = max(1, len(di) // 4); sel = inner[np.argsort(-di)[:k]]; sel = sel[(np.abs(sel - bgc).sum(1) // 3) > 40]
    fgc = sel.mean(0).astype(int) if len(sel) else (np.array([32, 32, 32]) if (bgc[0] * 3 + bgc[1] * 6 + bgc[2]) / 10 > 140 else np.array([255, 255, 255]))
    roomL, roomR = l, r
    if flat and not vert:
        lim = max(round((r - l) * 1.2), (b - t) * 2); x0, x1 = max(0, l - lim), min(Ww, r + lim)
        ys = [min(Hh - 1, max(0, y)) for y in (t + (b - t) // 4, (t + b) // 2, b - (b - t) // 4)]
        rows = bm[ys, x0:x1, ::-1].astype(np.int32)
        okc = (np.abs(rows - bgc).sum(2) <= 30).all(0)
        miss = 0
        for x in range(l - 1, x0 - 1, -1):
            if okc[x - x0]: roomL = x; miss = 0
            else:
                miss += 1
                if miss >= 2: break
        miss = 0
        for x in range(r, x1):
            if okc[x - x0]: roomR = x + 1; miss = 0
            else:
                miss += 1
                if miss >= 2: break
    tohex = lambda c: int(c[0]) << 16 | int(c[1]) << 8 | int(c[2])
    return tohex(bgc), tohex(fgc), 1 if flat else 0, roomL, roomR

frames, last, since = [], None, 0
n = dur // every + 1
for i in range(n):
    t = min(dur - 1, i * every + every // 2)
    cap.set(cv2.CAP_PROP_POS_MSEC, t); ok, bm = cap.read()
    f = {'t': t}
    if not ok: f['l'] = []; frames.append(f); continue
    th = thumb(bm)
    if last is not None and since < 10 and unchanged(th, last):
        f['same'] = 1; since += 1
    else:
        res, _ = ocr(bm)
        ls = []
        for quad, text, conf in res or []:
            xs = [p[0] for p in quad]; ys = [p[1] for p in quad]
            l, tp, r, b = int(min(xs)), int(min(ys)), int(max(xs)), int(max(ys))
            text = text.strip()
            if not text: continue
            bg, fg, flat, rl, rr = colors(bm, l, tp, r, b)
            ls.append([round(l / W, 4), round(tp / H, 4), round((r - l) / W, 4), round((b - tp) / H, 4), text, bg, fg, flat, round(float(conf), 2), round(rl / W, 4), round(rr / W, 4)])
        f['l'] = ls; last = th; since = 0
    frames.append(f)
    if i % 20 == 0: print(i, '/', n, flush=True)
json.dump({'w': W, 'h': H, 'every': every, 'frames': frames, 'duration': dur}, open(out, 'w'), ensure_ascii=False)
print('done', len(frames))
