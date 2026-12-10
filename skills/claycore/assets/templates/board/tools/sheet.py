#!/usr/bin/env python3
# tools/sheet.py -- a labelled contact sheet from stills or video frames.
#   python3 tools/sheet.py out.jpg --cols 4 --width 480 name=path [name=path ...]
# With no name=path pairs, every image in --dir (sorted by name) is used.
import sys, os
from PIL import Image, ImageDraw, ImageFont

args = sys.argv[1:]
out = args[0]
cols, width, folder = 4, 480, None
items = []
i = 1
while i < len(args):
    a = args[i]
    if a == '--cols': cols = int(args[i + 1]); i += 2
    elif a == '--width': width = int(args[i + 1]); i += 2
    elif a == '--dir': folder = args[i + 1]; i += 2
    elif '=' in a: items.append(tuple(a.split('=', 1))); i += 1
    else: raise SystemExit('bad argument ' + a)
if folder:
    for f in sorted(os.listdir(folder)):
        if f.lower().endswith(('.png', '.jpg', '.jpeg')): items.append((os.path.splitext(f)[0], os.path.join(folder, f)))
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
except Exception: font = ImageFont.load_default()
tiles = []
for name, p in items:
    im = Image.open(p).convert('RGB')
    h = round(im.height * width / im.width)
    im = im.resize((width, h), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    label = name
    tw = d.textlength(label, font=font)
    d.rectangle((0, 0, tw + 10, 21), fill=(0, 0, 0))
    d.text((5, 2), label, fill=(235, 225, 205), font=font)
    tiles.append(im)
rows = (len(tiles) + cols - 1) // cols
th = max(t.height for t in tiles)
sheet = Image.new('RGB', (cols * width + (cols - 1) * 6, rows * th + (rows - 1) * 6), (16, 16, 16))
for k, t in enumerate(tiles):
    sheet.paste(t, ((k % cols) * (width + 6), (k // cols) * (th + 6)))
sheet.save(out, quality=90)
print(out, sheet.size, len(tiles), 'tiles')
