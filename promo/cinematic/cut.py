"""Grades, joins and titles the cinematic film: python3 cut.py <folder of shoot.cjs> <score.wav> <out.mp4> [--draft]. Wants ffmpeg, node and Pillow; FONT and ITALIC name the typefaces."""
import sys, os, json, subprocess as sp
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont, ImageFilter
here = os.path.dirname(os.path.abspath(__file__)); src, score, out = sys.argv[1:4]; draft = '--draft' in sys.argv
FONT, ITALIC = os.environ.get('FONT', '/mnt/c/Windows/Fonts/GARA.TTF'), os.environ.get('ITALIC', '/mnt/c/Windows/Fonts/GARAIT.TTF')
BAR, W, H, START, END = 10 / 3, 1920, 804, 0.75, 30.25
shots = json.loads(sp.check_output(['node', '-p', 'JSON.stringify(Object.entries(require("./shots.cjs")).map(([id, s]) => ({ id, bars: s.bars, mix: s.mix, dur: s.dur })))'], cwd=here))
tmp = os.path.join(src, 'cut'); os.makedirs(tmp, exist_ok=True)
ff = lambda *a: sp.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)

# ---- the look: blur above and below, light that spills, teal in the shade and amber in the light
m = Image.new('L', (1, H)); m.putdata([round(255 * max(0, (abs(y / H - 0.52) - 0.3) / 0.2) ** 1.4) if abs(y / H - 0.52) < 0.5 else 255 for y in range(H)]); m.resize((W, H)).convert('RGB').save(f'{tmp}/tilt.png')
LOOK = dict(alone='eq=saturation=0.6:brightness=-0.07:contrast=1.08,colorbalance=bs=.06:bm=.04', follow='eq=saturation=0.8:contrast=1.05:brightness=-0.03,colorbalance=rm=.05:bm=-.03', wind='eq=saturation=0.85:contrast=1.05', sand='eq=saturation=0.88:contrast=1.08:brightness=-0.03', meadow='eq=saturation=0.8:contrast=1.06:brightness=-0.03,colorbalance=rm=.05:rh=.04', leaves='eq=saturation=0.92:contrast=1.08:brightness=-0.03', storm='eq=saturation=0.6:brightness=-0.13:contrast=1.1,colorbalance=bs=.06:bm=.05', rainbow='eq=saturation=0.88:contrast=1.03', sunrise='eq=saturation=0.95:contrast=1.06,colorbalance=rm=.05:gm=-.04:bh=.03', rain='eq=saturation=1.1:contrast=1.12:brightness=0.03')
FLAT = {'whale', 'sunrise', 'wind', 'rainbow', 'dusk', 'leaves'} # seen from the side: nothing to blur
def grade(s):
    o, half = f"{tmp}/{s['id']}.mp4", f"{tmp}/{s['id']}.part.mp4"
    if os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(f"{src}/{s['id']}"): return o # done already; delete it after changing the look
    tilt = '' if s['id'] in FLAT else '[g]split[g1][g2];[g2]gblur=sigma=7[g3];[1:v]format=gbrp[k];[g1][g3][k]maskedmerge[g];'
    ff('-framerate', '24', '-i', f"{src}/{s['id']}/%05d.jpg", '-loop', '1', '-framerate', '24', '-i', f'{tmp}/tilt.png', '-filter_complex',
       f"[0:v]{LOOK.get(s['id'], 'eq=saturation=0.95:contrast=1.06:brightness=-0.01')},colorbalance=rs=-.03:bs=.04:rh=.03:bh=-.03,format=gbrp[g];{tilt}[g]split[a][b];[b]curves=all='0/0 0.55/0 1/0.9',scale=iw/4:ih/4,gblur=sigma=6.5,scale=1920:804[c];[a][c]blend=all_mode=screen:all_opacity=0.5:shortest=1,vignette=PI/6.5,format=yuv420p[v]",
       '-map', '[v]', '-frames:v', str(round(s['dur'] * 24)), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', half); os.replace(half, o); return o

# ---- the words
def words(name, lines, y=0.5): # lines: [text, size, spacing, italic]
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im); at = y * H - sum(l[1] * 1.45 for l in lines) / 2
    for text, size, gap, slope in lines:
        f = ImageFont.truetype(ITALIC if slope else FONT, size); w = sum(d.textlength(c, f) + gap for c in text) - gap; x = (W - w) / 2
        for c in text: d.text((x, at + size * 1.45 / 2), c, font=f, fill=(255, 250, 238, 255), anchor='lm'); x += d.textlength(c, f) + gap
        at += size * 1.45
    dark = Image.new('RGBA', (W, H), (8, 10, 20, 0)); dark.putalpha(im.getchannel('A').filter(ImageFilter.GaussianBlur(14)).point(lambda v: min(255, int(v * 3)))); Image.alpha_composite(dark, im).save(f'{tmp}/{name}.png'); return f'{tmp}/{name}.png'
low = 0.84; line = lambda t: [[t, 58, 3, True]]
TITLES = [ # [picture, from bar, to bar, seconds to come and go]
    (words('t0', line('Every cursor travels alone.')), 0.12, 1.02, .9), (words('t1', line('Until something follows.'), low), 3.2, 4.15, .8),
    (words('t2', line('Through still water,'), low), 4.4, 5.4, .5), (words('t3', line('over frozen fields,'), low), 5.6, 6.65, .5), (words('t4', line('under the leaves,'), low), 6.85, 7.9, .5),
    (words('t5', line('down where no light goes.'), low), 10.2, 11.4, .8), (words('t6', line('And when the storm comes,'), low), 11.9, 12.9, .8), (words('t7', line('it stays.'), low), 13.6, 14.8, 1),
    (words('t8', line('You will never travel alone again.'), 0.9), 25.7, 27, 1.2),
    (words('t9', [['PET CURSOR', 118, 34, False], ['Eight animals. Eight worlds. Nothing to install.', 40, 2, True]], 0.45), 27.45, 29.75, 1.6), (words('t10', [['pet-cursor.duckviet.workers.dev', 30, 4, False]], 0.76), 28.1, 29.75, 1.2)]

with ThreadPoolExecutor(3) as pool: clips = list(pool.map(grade, shots))
total = END * BAR; args, graph = [], []
for c in clips: args += ['-i', c]
n = len(clips); graph.append(f'color=black:s={W}x{H}:r=24:d={START * BAR + shots[0]["mix"] + 0.25},format=yuv420p,settb=1/24[v]'); at, last = START, 'v'
for i, s in enumerate(shots):
    graph.append(f'[{i}:v]settb=1/24,setsar=1,tpad=stop_mode=clone:stop=6[s{i}]'); d = max(s['mix'], 1 / 24)
    kind = 'fadeblack' if s['id'] == 'oak' else 'fade'; graph.append(f'[{last}][s{i}]xfade={kind}:duration={d:.4f}:offset={at * BAR:.4f}[x{i}]'); last = f'x{i}'; at += s['bars']
graph.append(f'[{last}]fade=out:st={at * BAR:.3f}:d=1.5,tpad=stop_mode=add:stop_duration=20[t]'); last = 't'
for i, (png, a, b, d) in enumerate(TITLES):
    args += ['-loop', '1', '-framerate', '24', '-t', f'{(b - a) * BAR:.3f}', '-i', png]
    graph.append(f'[{n + i}:v]format=rgba,fade=in:st=0:d={d}:alpha=1,fade=out:st={(b - a) * BAR - d:.3f}:d={d}:alpha=1,setpts=PTS+{a * BAR:.3f}/TB[w{i}]'); graph.append(f'[{last}][w{i}]overlay=eof_action=pass[y{i}]'); last = f'y{i}'
graph.append(f'[{last}]noise=c0s=5:c0f=t,pad=1920:1080:0:138:black,format=yuv420p[out]')
ff(*args, '-i', score, '-filter_complex', ';'.join(graph), '-map', '[out]', '-map', f'{n + len(TITLES)}:a', '-t', f'{total:.3f}', '-c:v', 'libx264', '-preset', 'ultrafast' if draft else 'slow', '-crf', '26' if draft else '20', '-maxrate', '7M', '-bufsize', '14M', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out)
