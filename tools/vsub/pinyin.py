#!/usr/bin/env python3
"""Builds www/vsub-pinyin.js: the readings (pinyin with tone number) of common Chinese characters, grouped by reading,
so "Dịch video" can tell a name the speech recognizer wrote with other characters that sound the same (江岛 for 姜导,
刘善 for 刘禅). Characters: the GB2312 set and every character in the game names. Needs: pip install pypinyin.
Run: python3 tools/vsub/pinyin.py"""
import json, os, re
from pypinyin import pinyin, Style

root = os.path.join(os.path.dirname(__file__), '..', '..')
names = open(os.path.join(root, 'www', 'vsub-names.js'), encoding='utf-8').read()
chars = set(re.findall(r'[一-鿿]', names))
for cp in range(0x4e00, 0xa000):
    c = chr(cp)
    try:
        c.encode('gb2312'); chars.add(c)
    except UnicodeEncodeError:
        pass
by = {}
for c in sorted(chars):
    r = pinyin(c, style=Style.TONE3, neutral_tone_with_five=True)[0][0]   # the usual reading only: rare ones make false matches
    if re.fullmatch(r'[a-z]+[1-5]', r):
        by.setdefault(r, []).append(c)
# names read as a whole (刘禅 is liu2 shan4, not chan2)
vocab = open(os.path.join(root, 'www', 'vsub-vocab.js'), encoding='utf-8').read()
keys = set(re.findall(r'"([\u4e00-\u9fff·]{2,8})":', names)) | set(re.findall(r"'([\u4e00-\u9fff]{2,8})':", vocab))
npy = {}
for k in sorted(keys):
    w = k.replace('·', '')
    rs = [x[0] for x in pinyin(w, style=Style.TONE3, neutral_tone_with_five=True)]
    if len(rs) == len(w) and all(re.fullmatch(r'[a-z]+[1-5]', x) for x in rs):
        npy[w] = ' '.join(rs)
# names the table reads wrong (a character with two readings)
npy.update({'刘禅': 'liu2 shan4', '干将莫邪': 'gan1 jiang1 mo4 ye2', '莫邪': 'mo4 ye2', '干将': 'gan1 jiang1', '单于': 'chan2 yu2'})
body = ','.join(json.dumps(k) + ':' + json.dumps(''.join(v), ensure_ascii=False) for k, v in sorted(by.items()))
nbody = ','.join(json.dumps(k, ensure_ascii=False) + ':' + json.dumps(v) for k, v in sorted(npy.items()))
with open(os.path.join(root, 'www', 'vsub-pinyin.js'), 'w', encoding='utf-8') as f:
    f.write('/* Built by tools/vsub/pinyin.py: common Chinese characters by their usual reading (pinyin, tone number), and the\n   reading of each game name, for matching names the speech recognizer wrote with characters that sound the same. */\n'
            'window.VSUB_PY = {' + body + '};\nwindow.VSUB_NPY = {' + nbody + '};\n')
print('vsub-pinyin.js:', len(chars), 'characters,', len(by), 'readings,', len(npy), 'names')
