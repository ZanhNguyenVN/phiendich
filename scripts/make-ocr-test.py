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
