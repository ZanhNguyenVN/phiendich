# The penguin pictures of Phiên Dịch: the app's wallpaper (penguins on an ice floe under the aurora, light and dark),
# the launcher icon and the splash screen. Run: python3 scripts/penguin-art.py (needs Playwright + Chrome for the PNGs).
import random, math

def penguin(x, y, s=1.0, wave=False, flip=False, look=0, scarf=True, body='#1d2440', belly='#fbf8f1'):
    """An original round penguin with a jade scarf. (x, y) is the point between its feet."""
    fx = -1 if flip else 1
    g = [f'<g transform="translate({x},{y}) scale({s * fx},{s}) translate(-100,-252)">']
    g.append('<ellipse cx="100" cy="252" rx="72" ry="10" fill="#000" opacity=".18"/>')
    g.append('<ellipse cx="74" cy="244" rx="24" ry="10" fill="#f59a2e"/><ellipse cx="126" cy="244" rx="24" ry="10" fill="#f59a2e"/>')
    # flippers behind the body
    g.append(f'<path d="M30 118 C6 146 4 186 20 206 C32 186 36 150 40 128 Z" fill="{body}"/>')
    if wave:
        g.append(f'<path d="M168 126 C196 104 214 76 206 58 C190 70 174 96 160 118 Z" fill="{body}"/>')
    else:
        g.append(f'<path d="M170 118 C194 146 196 186 180 206 C168 186 164 150 160 128 Z" fill="{body}"/>')
    g.append(f'<path d="M100 18 C162 18 186 92 186 160 C186 222 150 250 100 250 C50 250 14 222 14 160 C14 92 38 18 100 18 Z" fill="{body}"/>')
    g.append('<path d="M70 34 C84 26 104 26 116 32" stroke="#fff" stroke-opacity=".18" stroke-width="6" fill="none" stroke-linecap="round"/>')
    g.append(f'<ellipse cx="100" cy="170" rx="62" ry="76" fill="{belly}"/>')
    # face
    dx = look * 6
    g.append(f'<path d="M100 64 C120 44 162 54 160 92 C158 120 130 132 100 130 C70 132 42 120 40 92 C38 54 80 44 100 64 Z" fill="{belly}"/>')
    for ex in (78, 122):
        g.append(f'<circle cx="{ex + dx}" cy="92" r="9.5" fill="#141b30"/><circle cx="{ex + dx + 3}" cy="88" r="3.2" fill="#fff"/>')
    g.append('<ellipse cx="62" cy="111" rx="10" ry="6" fill="#ff8fa6" opacity=".6"/><ellipse cx="138" cy="111" rx="10" ry="6" fill="#ff8fa6" opacity=".6"/>')
    g.append(f'<path d="M{88 + dx} 104 Q{100 + dx} 97 {112 + dx} 104 Q{100 + dx} 121 {88 + dx} 104 Z" fill="#f59a2e"/>')
    if scarf:
        g.append('<path d="M40 128 C70 146 130 146 160 128 L164 146 C132 164 68 164 36 146 Z" fill="#14b88a"/>')
        g.append('<path d="M128 144 L150 196 L132 200 L116 150 Z" fill="#0f9a73"/>')
        g.append('<path d="M60 142 L66 156 M84 148 L88 160 M110 149 L112 161 M134 145 L138 157 M134 170 L144 168 M138 182 L148 180" stroke="#f3c64f" stroke-width="4" stroke-linecap="round"/>')
    g.append('</g>')
    return ''.join(g)

def stars(n, w, h, seed, col='#fff'):
    r = random.Random(seed)
    return ''.join(f'<circle cx="{r.uniform(0, w):.0f}" cy="{r.uniform(0, h):.0f}" r="{r.choice([0.8, 1, 1.2, 1.6, 2])}" fill="{col}" opacity="{r.uniform(.35, .95):.2f}"/>' for _ in range(n))

def snow(n, w, h, seed, col='#fff', op=.8):
    r = random.Random(seed)
    return ''.join(f'<circle cx="{r.uniform(0, w):.0f}" cy="{r.uniform(0, h):.0f}" r="{r.uniform(1.5, 4):.1f}" fill="{col}" opacity="{r.uniform(op * .4, op):.2f}"/>' for _ in range(n))

W, H = 390, 844
def svg(body, defs=''):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice"><defs>{defs}</defs>{body}</svg>'

def floe(dark):
    sky = ('#0a1030', '#1a2456', '#2b3a78') if dark else ('#cfe0fb', '#e6eefc', '#f7f4ee')
    sea = ('#16245a', '#0b1230') if dark else ('#9cc3ea', '#cfe2f6')
    d = f'''<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{sky[0]}"/><stop offset=".6" stop-color="{sky[1]}"/><stop offset="1" stop-color="{sky[2]}"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{sea[0]}"/><stop offset="1" stop-color="{sea[1]}"/></linearGradient>
<linearGradient id="au1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#38cba5" stop-opacity="0"/><stop offset=".4" stop-color="#38cba5" stop-opacity=".55"/><stop offset="1" stop-color="#7b6cff" stop-opacity="0"/></linearGradient>
<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{'#d6e1f6' if dark else '#ffffff'}"/><stop offset="1" stop-color="{'#8399cc' if dark else '#c9dcf5'}"/></linearGradient>'''
    b = f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
    if dark:
        b += stars(90, W, 560, 3)
        b += '<path d="M-20 240 C80 180 160 300 260 220 S380 200 420 170 L420 230 C360 260 300 250 260 290 S90 260 -20 320 Z" fill="url(#au1)" opacity=".8"/>'
        b += '<path d="M-20 330 C90 290 170 360 280 300 S390 290 420 270 L420 300 C340 330 300 330 260 350 S80 340 -20 380 Z" fill="url(#au1)" opacity=".45"/>'
        b += '<circle cx="318" cy="118" r="34" fill="#fff6d8"/><circle cx="330" cy="110" r="30" fill="#0a1030" opacity=".9"/>'
    else:
        b += '<circle cx="312" cy="140" r="70" fill="#fff" opacity=".55"/><circle cx="312" cy="140" r="38" fill="#fff6dc"/>'
        b += '<ellipse cx="90" cy="200" rx="70" ry="16" fill="#fff" opacity=".8"/><ellipse cx="130" cy="188" rx="46" ry="14" fill="#fff" opacity=".8"/>'
    b += f'<path d="M0 620 L60 560 L96 590 L140 540 L190 620 Z" fill="{"#2a3a7a" if dark else "#e8f1fd"}"/><path d="M230 620 L300 548 L340 580 L390 556 L390 620 Z" fill="{"#24336c" if dark else "#dfeafb"}"/>'
    b += f'<rect y="612" width="{W}" height="{H - 612}" fill="url(#sea)"/>'
    b += ''.join(f'<path d="M{x} {y} h{l}" stroke="#fff" stroke-opacity="{.18 if dark else .5}" stroke-width="2" stroke-linecap="round"/>' for x, y, l in [(30, 650, 60), (220, 670, 90), (80, 700, 40), (280, 720, 70), (20, 760, 50)])
    b += '<path d="M40 742 C80 700 250 694 330 716 C356 724 350 760 320 772 C240 800 90 800 50 784 C26 774 24 756 40 742 Z" fill="url(#ice)"/>'
    b += penguin(150, 742, 0.62, look=1) + penguin(238, 742, 0.36, wave=True, flip=True)
    return svg(b, d)


def icon_bg():
    """Adaptive icon background: night sky, aurora, moon, stars, sea (full bleed, 1024)."""
    d = """<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1030"/><stop offset=".62" stop-color="#1c2a66"/><stop offset="1" stop-color="#2d3f86"/></linearGradient>
<linearGradient id="a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#38cba5" stop-opacity="0"/><stop offset=".45" stop-color="#38cba5" stop-opacity=".75"/><stop offset="1" stop-color="#7b6cff" stop-opacity="0"/></linearGradient>
<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2a66"/><stop offset="1" stop-color="#0b1233"/></linearGradient>
<radialGradient id="g"><stop offset="0" stop-color="#5b74c9" stop-opacity=".55"/><stop offset="1" stop-color="#5b74c9" stop-opacity="0"/></radialGradient>"""
    b = '<rect width="1024" height="1024" fill="url(#s)"/>' + stars(70, 1024, 600, 21)
    b += '<path d="M-40 420 C180 300 380 520 600 380 S900 330 1080 280 L1080 400 C900 450 760 430 620 500 S200 480 -40 560 Z" fill="url(#a)"/>'
    b += '<circle cx="640" cy="300" r="50" fill="#fff6d8"/><circle cx="660" cy="287" r="44" fill="#0d1436"/>'
    b += '<ellipse cx="500" cy="600" rx="330" ry="250" fill="url(#g)"/>'   # soft light behind the penguins so they stand out
    b += '<path d="M0 712 L110 610 L170 660 L250 590 L330 712 Z" fill="#2a3a7a"/><path d="M680 712 L790 600 L850 650 L1024 610 L1024 712 Z" fill="#24336c"/>'
    b += '<rect y="700" width="1024" height="324" fill="url(#w)"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>{d}</defs>{b}</svg>'

def icon_fg():
    """Adaptive icon foreground: the floe and the two penguins inside the safe circle (diameter about 61%)."""
    d = '<linearGradient id="i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#a9c3ec"/></linearGradient>'
    b = '<path d="M300 742 C350 690 650 684 740 708 C780 720 776 768 736 782 C640 812 380 812 320 796 C280 784 276 760 300 742 Z" fill="url(#i)"/>'
    b += penguin(470, 748, 1.62, look=0) + penguin(650, 746, 0.92, wave=True, flip=True)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>{d}</defs>{b}</svg>'

def icon_only():
    bg, fg = icon_bg(), icon_fg()
    inner = lambda s: s[s.index('>') + 1:s.rindex('</svg>')]
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">' + inner(bg) + inner(fg) + '</svg>'

def splash(dark):
    """Splash: the icon picture in a rounded square in the middle of the app's background colour (phones crop the edges)."""
    inner = icon_only()
    inner = inner[inner.index('>') + 1:inner.rindex('</svg>')]
    bg = '#0e1427' if dark else '#edf0f6'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2732 2732" width="2732" height="2732"><defs><clipPath id="r"><rect x="0" y="0" width="1024" height="1024" rx="230"/></clipPath></defs>'
            f'<rect width="2732" height="2732" fill="{bg}"/><g transform="translate(1046 1046) scale(0.625)"><g clip-path="url(#r)">{inner}</g></g></svg>')

if __name__ == '__main__':
    import os, subprocess, sys
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    os.makedirs(os.path.join(root, 'www/bg'), exist_ok=True)
    for dark in (False, True):
        open(os.path.join(root, f'www/bg/penguin-{"dark" if dark else "light"}.svg'), 'w').write(floe(dark))
    from playwright.sync_api import sync_playwright
    pics = {'icon-background.png': (icon_bg(), 1024), 'icon-foreground.png': (icon_fg(), 1024), 'icon-only.png': (icon_only(), 1024),
            'splash.png': (splash(False), 2732), 'splash-dark.png': (splash(True), 2732)}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for name, (svg_text, size) in pics.items():
            pg = b.new_page(viewport={'width': size, 'height': size})
            pg.set_content(f'<html><body style="margin:0;background:transparent">{svg_text.replace("<svg ", f"<svg width=\"{size}\" height=\"{size}\" ", 1) if "width=" not in svg_text.split(">")[0] else svg_text}</body></html>')
            pg.screenshot(path=os.path.join(root, 'assets', name), omit_background=True)
            pg.close()
        b.close()
    print('wrote www/bg and assets')
