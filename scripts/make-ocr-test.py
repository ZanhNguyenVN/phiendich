# Makes the test photos for the text scanner: Chinese, Japanese, Korean, Vietnamese text and a business card.
import glob
from PIL import Image, ImageDraw, ImageFont

def font(pattern, size, index=0):
    for f in glob.glob(pattern, recursive=True):
        try:
            return ImageFont.truetype(f, size, index=index)
        except Exception:
            pass
    return ImageFont.load_default()

cjk = lambda size, i: font('/usr/share/fonts/**/NotoSansCJK-Regular.ttc', size, i)   # 0 JP, 1 KR, 2 SC, 3 TC
latin = lambda size, bold=False: font('/usr/share/fonts/**/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/**/DejaVuSans.ttf', size)

def page(name, lines, w=1400, h=700):
    im = Image.new('RGB', (w, h), (250, 250, 247))
    d = ImageDraw.Draw(im)
    y = 60
    for text, f in lines:
        d.text((70, y), text, font=f, fill=(20, 20, 24))
        y += int(f.size * 1.6) if hasattr(f, 'size') else 60
    im.save(name)
    print('made', name)

page('ocr-cn.png', [('欢迎光临 王者万象棋', cjk(72, 2)), ('今天的比赛下午三点开始', cjk(72, 2)), ('Welcome 2027', latin(60))])
page('ocr-ja.png', [('東京駅はどこですか', cjk(72, 0)), ('ありがとうございます', cjk(72, 0))])
page('ocr-ko.png', [('안녕하세요 서울역', cjk(72, 1)), ('감사합니다', cjk(72, 1))])
page('ocr-vi.png', [('Thực đơn hôm nay', latin(64, True)), ('Phở bò tái chín 45.000đ', latin(56)), ('Cà phê sữa đá 25.000đ', latin(56))])
page('ocr-card.png', [
    ('CÔNG TY TNHH THƯƠNG MẠI AN PHÁT', latin(40, True)),
    ('Nguyễn Minh Anh', latin(72, True)),
    ('Trưởng phòng Kinh doanh', latin(40)),
    ('ĐT: 0903 123 456', latin(40)),
    ('Email: anh.nguyen@anphat.com.vn', latin(40)),
    ('www.anphat.com.vn', latin(40)),
], h=820)

# a shop sign for the translated photo: red banner, menu, two-line notice, a sticker tilted 8 degrees
import math
W, H = 1200, 960
im = Image.new('RGB', (W, H), (246, 238, 220)); d = ImageDraw.Draw(im)
for y in range(H):
    d.line([(0, y), (W, y)], fill=(246 - y // 40, 238 - y // 40, 220 - y // 35))
bold = lambda size: font('/usr/share/fonts/**/NotoSansCJK-Bold.ttc', size, 2)
d.rectangle([0, 0, W, 210], fill=(170, 28, 36))
d.text((80, 50), '欢迎光临', font=bold(110), fill=(255, 236, 200))
for y, a, b in [(290, '牛肉粉', '45元'), (400, '冰咖啡', '25元')]:
    d.text((90, y), a, font=cjk(64, 2), fill=(70, 40, 20)); d.text((820, y), b, font=cjk(64, 2), fill=(70, 40, 20))
d.text((90, 560), '本店营业时间为早上八点', font=cjk(46, 2), fill=(90, 60, 40))
d.text((90, 630), '至晚上十点，欢迎再来', font=cjk(46, 2), fill=(90, 60, 40))
st = Image.new('RGBA', (420, 170), (0, 0, 0, 0)); sd = ImageDraw.Draw(st)
sd.rounded_rectangle([0, 0, 419, 169], 26, fill=(30, 90, 200, 255))
sd.text((60, 30), '今日特价', font=bold(80), fill=(255, 255, 255, 255))
rot = st.rotate(8, expand=True, resample=Image.BICUBIC); im.paste(rot, (700, 720), rot)
im.save('ocr-sign.png'); print('made ocr-sign.png')
