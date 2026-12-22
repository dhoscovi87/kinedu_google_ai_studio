#!/usr/bin/env python3
"""Turn one source photo into the web-ready crops the site uses.

Usage:
  python3 tools/make-photo.py SOURCE SLUG [--focus X,Y] [--crop RATIO:WIDTH ...] [--og]

  SOURCE   any image PIL can open (png, jpg, heic needs pillow-heif)
  SLUG     short kebab-case name, e.g. robot-car-sensor
  --focus  where the subject is, as fractions of width and height (default 0.5,0.5);
           every crop is centred on this point, then nudged to stay inside the frame
  --crop   ratio and output width, e.g. 4x3:1024 16x9:1376 4x5:614 1x1:900 (default: 4x3:1200 16x9:1600)
  --og     also write assets/img/og/og-default.jpg (1200x630) from this photo

Writes assets/img/photos/SLUG-RATIO-WIDTH.webp and .jpg (never upscales: a width
larger than the crop allows is reduced to what the source has). Prints the <picture>
snippet to paste. Needs Pillow: pip install pillow
"""
import argparse, os, sys
from PIL import Image, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
OUT = os.path.join(SITE, 'assets', 'img', 'photos')

def crop_to(im, rw, rh, fx, fy):
    W, H = im.size
    if W / H > rw / rh:          # too wide: keep height
        h = H; w = int(round(H * rw / rh))
    else:                        # too tall: keep width
        w = W; h = int(round(W * rh / rw))
    x = int(round(fx * W - w / 2)); y = int(round(fy * H - h / 2))
    x = max(0, min(W - w, x)); y = max(0, min(H - h, y))
    return im.crop((x, y, x + w, y + h))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('source'); ap.add_argument('slug')
    ap.add_argument('--focus', default='0.5,0.5')
    ap.add_argument('--crop', nargs='*', default=['4x3:1200', '16x9:1600'])
    ap.add_argument('--og', action='store_true')
    a = ap.parse_args()
    fx, fy = [float(v) for v in a.focus.split(',')]
    im = ImageOps.exif_transpose(Image.open(a.source)).convert('RGB')
    os.makedirs(OUT, exist_ok=True)
    print(f'source {im.size[0]}x{im.size[1]}')
    for spec in a.crop:
        ratio, width = spec.split(':'); rw, rh = [int(v) for v in ratio.split('x')]
        c = crop_to(im, rw, rh, fx, fy)
        width = min(int(width), c.size[0])
        c = c.resize((width, int(round(width * rh / rw))), Image.LANCZOS)
        base = os.path.join(OUT, f'{a.slug}-{ratio}-{width}')
        c.save(base + '.webp', 'WEBP', quality=80, method=6)
        c.save(base + '.jpg', 'JPEG', quality=82, optimize=True, progressive=True)
        rel = f'assets/img/photos/{a.slug}-{ratio}-{width}'
        print(f'{rel}.webp {os.path.getsize(base + ".webp")//1024} KB, .jpg {os.path.getsize(base + ".jpg")//1024} KB')
        print(f'  <picture><source type="image/webp" srcset="{rel}.webp"><img src="{rel}.jpg" alt="DESCRIBE THE PHOTO" width="{c.size[0]}" height="{c.size[1]}" loading="lazy" decoding="async"></picture>')
    if a.og:
        og = crop_to(im, 1200, 630, fx, fy).resize((1200, 630), Image.LANCZOS)
        p = os.path.join(SITE, 'assets', 'img', 'og', 'og-default.jpg')
        og.save(p, 'JPEG', quality=84, optimize=True, progressive=True)
        print(f'assets/img/og/og-default.jpg {os.path.getsize(p)//1024} KB')

if __name__ == '__main__':
    main()
