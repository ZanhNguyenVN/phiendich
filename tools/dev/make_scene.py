"""A 16 s 960x720 test scene modelled on the guide video the user sent: a 'lineup' page with a title and a channel
logo on one dark header, a row of hero tags, three coloured pills, three cards (a name on a grey band and a 2-line
description), a vertical red pill, a menu bar at the bottom, and yellow burned-in subtitles on a dark box every 2 s.
Card 1 flies in during 2-3 s. Output: scene.mp4 (silent)."""
import glob, subprocess, sys, os
from PIL import Image, ImageDraw, ImageFont
W, H, FPS, SEC = 960, 720, 30, 16
out = sys.argv[1]
def font(size, idx=2):
    f = glob.glob('/usr/share/fonts/**/NotoSansCJK-Bold.ttc', recursive=True)[0]
    return ImageFont.truetype(f, size, index=idx)
F48, F56, F22, F26, F14, F13, F12 = font(48), font(56), font(22), font(26), font(14), font(13), font(12)
SUBS = ['阵容组成：以周瑜为核心', '多种方式高频提升等级', '灼烧升级和控制升级都可以', '等级转化把临时等级变成真实等级', '只需要一张周瑜就能吃鸡', '提前掌握信息上分快人一步', '这套阵容非常强势', '记得点赞收藏']
TAGS = ['周瑜', '吕布', '云中君', '瑶', '刘禅', '明世隐', '王昭君']
CARDS = [('神巫·云中神君', ['本回合己方每施加撕裂/冻结', '/灼烧效果3次，随机3名英雄', '等级永久+1。']), ('王昭君', ['本回合己方累计施加3次', '控制效果，随机3名英雄等级+1。']), ('明世隐', ['指定英雄临时等级中的2级可', '转化为永久等级。'])]
PILLS = [('灼烧升级', (185, 90, 69)), ('控制升级', (90, 127, 160)), ('等级转化', (138, 133, 200))]
def frame(t):
    im = Image.new('RGB', (W, H), (60, 24, 40)); d = ImageDraw.Draw(im)
    for y in range(0, 120, 4): d.rectangle([0, y, W, y + 4], fill=(28 + y // 6, 14, 26 + y // 8))
    d.rectangle([0, 120, W, H], fill=(70, 30, 44))
    d.text((42, 30), '阵容组成', font=F48, fill=(255, 255, 255))
    d.rounded_rectangle([575, 25, 648, 98], 8, fill=(220, 200, 210)); d.text((670, 28), '暗藏玄G', font=F56, fill=(255, 255, 255))
    d.rounded_rectangle([50, 122, 910, 645], 6, fill=(243, 233, 214))
    for i, n in enumerate(TAGS):
        x = 72 + i * 120
        d.rectangle([x, 160, x + 96, 236], fill=(150 + i * 12, 90, 80 + i * 18))
        d.rectangle([x, 140, x + 96, 168], fill=(40, 36, 40)); d.ellipse([x + 3, 143, x + 25, 165], fill=(200, 200, 200))
        d.text((x + 30, 144), n, font=F14, fill=(255, 255, 255))
    for i, (n, col) in enumerate(PILLS):
        x = 106 + i * 278
        d.rounded_rectangle([x, 285, x + 192, 330], 8, fill=col); w = d.textlength(n, font=F22); d.text((x + 96 - w / 2, 293), n, font=F22, fill=(255, 255, 255))
    for i, (n, desc) in enumerate(CARDS):
        x0 = 100 + i * 277
        if i == 0 and t < 3: x0 = int(-220 + (t - 2) * 320) if t >= 2 else -400
        if x0 < -300: continue
        d.rounded_rectangle([x0, 342, x0 + 205, 630], 10, fill=(70, 80, 120))
        d.rectangle([x0, 490, x0 + 205, 526], fill=(95, 97, 110)); w = d.textlength(n, font=F22); d.text((x0 + 102 - w / 2, 493), n, font=F22, fill=(235, 235, 235))
        d.rectangle([x0, 526, x0 + 205, 620], fill=(60, 60, 75))
        for k, line in enumerate(desc):
            w = d.textlength(line, font=F12); d.text((x0 + 102 - w / 2, 540 + k * 17), line, font=F12, fill=(225, 225, 225))
    if t >= 8:
        d.rounded_rectangle([880, 360, 906, 530], 6, fill=(200, 40, 40))
        for k, c in enumerate('供给吸血'): d.text((882, 370 + k * 38), c, font=F22, fill=(255, 255, 255))
    d.rectangle([0, 690, W, H], fill=(230, 215, 200))
    for k, (n, x) in enumerate([('前言', 20), ('阵容组成', 180), ('运营思路', 520), ('成果', 800)]):
        if k == 1: d.rounded_rectangle([x - 14, 692, x + 90, 718], 6, fill=(120, 130, 190))
        d.text((x, 696), n, font=F14, fill=(40, 30, 40) if k != 1 else (255, 255, 255))
    s = SUBS[min(len(SUBS) - 1, int(t // 2))]
    w = d.textlength(s, font=F26); d.rectangle([165, 622, 795, 680], fill=(24, 16, 18)); d.text((480 - w / 2, 632), s, font=F26, fill=(255, 214, 56))
    return im
os.makedirs('/tmp/bench/syn/fr', exist_ok=True)
for i in range(SEC * FPS):
    frame(i / FPS).save(f'/tmp/bench/syn/fr/{i:04d}.png')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', '/tmp/bench/syn/fr/%04d.png', '-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono', '-shortest', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', out], check=True)
print('ok')
