"""Draws the blurred stand-in pictures shown on PPDT cards before a test is attempted.

The scenes are random made-up figures, NOT any real PPDT picture, and the blur is
baked into the file, so nothing on a card can give a real scene away.
Run from the repo root: python3 scripts/make-ppdt-decoys.py (needs Pillow).
"""
import os
import random

from PIL import Image, ImageDraw, ImageFilter

COUNT = 12  # keep in step with DECOYS in lib/ppdt-decoy.ts
W, H = 320, 240
OUT = 'public/media/ppdt-decoys'


def person(d, x, feet, h, shade, rng):
    head = h * 0.085
    top = feet - h
    w = h * 0.13
    hair = max(0, shade - 35)
    d.ellipse([x - head, top, x + head, top + head * 2.3], fill=min(255, shade + 75))
    d.pieslice([x - head * 1.1, top - 2, x + head * 1.1, top + head * 2], 180, 360, fill=hair)
    d.rounded_rectangle([x - w, top + head * 2.4, x + w, feet - h * 0.42], 8, fill=shade)
    legs = max(0, shade - 30)
    d.line([x - w * .5, feet - h * .45, x - w * .8, feet], fill=legs, width=int(w * .8))
    d.line([x + w * .5, feet - h * .45, x + w * .8, feet], fill=legs, width=int(w * .8))
    side = rng.choice([-1, 1])
    d.line([x + side * w, top + h * .27, x + side * w * 2.4, top + h * rng.uniform(.2, .5)], fill=shade, width=int(w * .55))
    d.line([x - side * w, top + h * .27, x - side * w * 1.4, top + h * .55], fill=shade, width=int(w * .55))


def scene(seed):
    rng = random.Random(seed)
    sky, ground = rng.randint(185, 225), rng.randint(125, 165)
    im = Image.new('L', (W, H), sky)
    d = ImageDraw.Draw(im)
    horizon = rng.randint(120, 155)
    d.rectangle([0, horizon, W, H], fill=ground)
    kind = seed % 4
    if kind == 0:  # hut and tree
        x = rng.randint(15, 190)
        d.rectangle([x, horizon - 55, x + 95, horizon + 12], fill=150)
        d.polygon([(x - 14, horizon - 52), (x + 47, horizon - 92), (x + 109, horizon - 52)], fill=85)
        d.rectangle([x + 36, horizon - 30, x + 58, horizon + 12], fill=60)
    elif kind == 1:  # hills
        for _ in range(3):
            x, h = rng.randint(-20, 300), rng.randint(45, 95)
            d.polygon([(x - 110, horizon), (x, horizon - h), (x + 110, horizon)], fill=rng.randint(130, 175))
    elif kind == 2:  # room with window and table
        d.rectangle([0, 0, W, horizon], fill=160)
        x = rng.randint(30, 200)
        d.rectangle([x, 25, x + 80, 90], fill=235)
        d.line([x + 40, 25, x + 40, 90], fill=110, width=5)
        t = rng.randint(80, 170)
        d.rectangle([t, 172, t + 110, 184], fill=70)
        d.rectangle([t + 8, 184, t + 16, 232], fill=70)
        d.rectangle([t + 94, 184, t + 102, 232], fill=70)
    else:  # street blocks
        for x in range(-10, W, 62):
            h = rng.randint(50, 110)
            d.rectangle([x, horizon - h, x + 54, horizon], fill=rng.randint(120, 175))
    if kind != 2:
        x = rng.choice([25, 290])
        d.rectangle([x - 6, horizon - 60, x + 6, horizon + 20], fill=75)
        d.ellipse([x - 42, horizon - 125, x + 42, horizon - 45], fill=95)
    n = rng.randint(1, 4)
    for i in range(n):
        x = W * (i + 1) / (n + 1) + rng.randint(-18, 18)
        person(d, x, rng.randint(205, 232), rng.randint(105, 145), rng.randint(40, 110), rng)
    return im.filter(ImageFilter.GaussianBlur(7))


os.makedirs(OUT, exist_ok=True)
for i in range(COUNT):
    scene(i + 1).save(f'{OUT}/{i + 1}.webp', quality=70)
