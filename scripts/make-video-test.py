# Makes the test video for "Dịch video": 11 s, 720x1280, big Chinese text on screen (a title, a line, a card with a
# name and a label from 5 s) and Chinese speech (espeak-ng).
# Output: vs-test.mp4 in the current folder. Needs ffmpeg; espeak-ng is optional (silence-free tones otherwise).
import glob, shutil, subprocess, sys, os, wave, struct, math
from PIL import Image, ImageDraw, ImageFont

W, H, FPS, SEC = 720, 1280, 30, 11

def font(size):
    for f in glob.glob('/usr/share/fonts/**/NotoSansCJK-Bold.ttc', recursive=True) + glob.glob('/usr/share/fonts/**/NotoSansCJK-Regular.ttc', recursive=True):
        try:
            return ImageFont.truetype(f, size, index=2)   # 2 = Simplified Chinese
        except Exception:
            pass
    return ImageFont.load_default()

big, mid, small = font(64), font(52), font(18)

def frame(t):
    im = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(0, H, 8):   # dark blue to purple, like a game screen
        k = y / H
        d.rectangle([0, y, W, y + 8], fill=(int(20 + 60 * k), int(24 + 10 * k), int(60 + 50 * k)))
    d.rounded_rectangle([60, 150, 660, 260], 18, fill=(200, 60, 40))
    d.text((360, 205), '王者万象棋新赛季', font=big, fill=(255, 240, 200), anchor='mm')
    if t >= 3:
        d.text((360, 620), '周瑜阵容推荐', font=mid, fill=(255, 255, 255), anchor='mm')
    if t >= 5:   # a card like the ones in guide videos: a name on cream, a label on red
        d.rounded_rectangle([80, 760, 640, 1010], 16, fill=(240, 226, 200))
        d.text((360, 830), '王昭君', font=mid, fill=(70, 45, 30), anchor='mm')
        d.rounded_rectangle([170, 900, 550, 970], 12, fill=(190, 70, 50))
        d.text((360, 935), '棋手升至4级', font=font(40), fill=(255, 255, 255), anchor='mm')
    if t >= 5:   # subtitles burned into the video, as guide videos have: a new line every 1.5 s at the bottom
        line = ['周瑜这套阵容非常强势', '只需一张周瑜就能吃鸡', '拳打海月脚踢东皇', '被七个人围殴还能满血获胜'][min(3, int((t - 5) // 1.5))]
        d.rectangle([90, 1080, 630, 1140], fill=(24, 16, 18))
        d.text((360, 1110), line, font=font(40), fill=(255, 214, 56), anchor='mm')
    d.text((360, 1180), '本视频仅供测试 小字说明 不需要翻译', font=small, fill=(200, 200, 210), anchor='mm')
    d.text((40, 40), '%02d' % int(t), font=small, fill=(255, 255, 255))
    return im

def speech(path):
    lines = ['大家好，今天我们来看新赛季的阵容。', '周瑜这套阵容非常强势。']   # one after the other, 0.8 s apart
    es = shutil.which('espeak-ng') or shutil.which('espeak')
    rate = 16000
    out = [0] * (rate * SEC)
    start = 0.5
    for text in lines:
        if es:
            tmp = 'vs-tmp.wav'
            subprocess.run([es, '-v', 'cmn', '-s', '150', '-w', tmp, text], check=True)
            with wave.open(tmp) as w:
                sr, n, ch, sw = w.getframerate(), w.getnframes(), w.getnchannels(), w.getsampwidth()
                raw = w.readframes(n)
            os.remove(tmp)
            samples = struct.unpack('<%dh' % (len(raw) // 2), raw)[::ch]
            step = sr / rate
            res = [samples[int(i * step)] for i in range(int(len(samples) / step))]
        else:   # no speech engine here: short tones so the sound is not empty
            res = [int(6000 * math.sin(2 * math.pi * 440 * i / rate)) for i in range(int(rate * 1.5))]
        o = int(start * rate)
        for i, v in enumerate(res):
            if o + i < len(out):
                out[o + i] = max(-32768, min(32767, out[o + i] + v))
        print('sentence at %.2f s, %.2f s long' % (start, len(res) / rate))
        start += len(res) / rate + 0.8
    with wave.open(path, 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(struct.pack('<%dh' % len(out), *out))

speech('vs-speech.wav')
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
                       '-i', 'vs-speech.wav', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '96k', '-shortest', 'vs-test.mp4'], stdin=subprocess.PIPE)
for i in range(FPS * SEC):
    ff.stdin.write(frame(i / FPS).tobytes())
ff.stdin.close()
ff.wait()
os.remove('vs-speech.wav')
print('made vs-test.mp4', os.path.getsize('vs-test.mp4'), 'bytes', 'speech' if (shutil.which('espeak-ng') or shutil.which('espeak')) else 'tones')
