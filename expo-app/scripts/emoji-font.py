"""Baut public/fonts/go4pro-emoji.woff2: die einfarbige, fette Emoji-Schrift (Noto Emoji Bold, SIL OFL)
als Teilmenge mit genau den Zeichen, die in App-Code und Datenbank-Migrationen vorkommen.

Neu ausführen, wenn neue Emojis dazukommen:  python3 scripts/emoji-font.py
Die Linien werden zusätzlich verdickt (EMBOLDEN), damit die Zeichen fett wirken.
Benötigt: pip install fonttools brotli skia-pathops
"""
import os, re
import pathops
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'node_modules/@expo-google-fonts/noto-emoji/700Bold/NotoEmoji_700Bold.ttf')
OUT = os.path.join(ROOT, 'public/fonts/go4pro-emoji.woff2')
# Emoji-/Symbolblöcke; Ziffern, # und * bleiben bei der Textschrift
EMOJI = re.compile('[←-⇿⌀-⏿①-⓿■-➿⤀-⥿⬀-⯿\U0001f000-\U0001faff]')

used = set()
for base in ('src', '../supabase'):
    for r, _, fs in os.walk(os.path.join(ROOT, base)):
        for f in fs:
            if f.endswith(('.ts', '.tsx', '.sql', '.json')):
                used.update(EMOJI.findall(open(os.path.join(r, f), encoding='utf8', errors='ignore').read()))

cmap = TTFont(SRC).getBestCmap()
codes = sorted(ord(c) for c in used if ord(c) in cmap) + [0x200D, 0xFE0F, 0x20E3]
missing = sorted(c for c in used if ord(c) not in cmap)
opts = subset.Options()
opts.flavor = 'woff2'
opts.layout_features = ['*']
font = TTFont(SRC)
s = subset.Subsetter(opts)
s.populate(unicodes=codes)
s.subset(font)

# Linien verdicken: Umriss nachziehen und mit dem Original vereinen
EMBOLDEN = 2048 * 0.04
gs = font.getGlyphSet()
glyf = font['glyf']
new = {}
for name in font.getGlyphOrder():
    if glyf[name].numberOfContours == 0:
        continue
    path = pathops.Path()
    gs[name].draw(pathops.PathPen(path, gs))
    stroke = pathops.Path(path)
    stroke.stroke(EMBOLDEN, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
    stroke.convertConicsToQuads()
    bold = pathops.op(path, stroke, pathops.PathOp.UNION, fix_winding=True)
    pen = TTGlyphPen(None)
    bold.draw(Cu2QuPen(pen, max_err=1.0, reverse_direction=False))
    new[name] = pen.glyph()
for name, g in new.items():
    glyf[name] = g
os.makedirs(os.path.dirname(OUT), exist_ok=True)
font.flavor = 'woff2'
font.save(OUT)
print(f'{len(codes) - 3} Zeichen, {os.path.getsize(OUT) // 1024} KB, fett -> {os.path.relpath(OUT, ROOT)}')
if missing:
    print('Nicht in Noto Emoji enthalten:', ' '.join(missing))
