"""Move admin-uploaded pictures out of Supabase Storage into /public/media.

Why: every picture served from Supabase counts against its 5 GB/month egress.
Files in /public/media are served by the site itself with a 1-year cache.

Run after uploading new PPDT pictures, candidate photos or centre images:
  NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... python3 scripts/move-media.py
then commit public/media and lib/media-manifest.json. Needs Pillow (pip install pillow).
The database keeps the Supabase links; lib/media.ts maps them to the local copies.
"""
import json, os, sys, urllib.request, io
from PIL import Image, ImageFilter

URL = os.environ['NEXT_PUBLIC_SUPABASE_URL'].rstrip('/')
KEY = os.environ['NEXT_PUBLIC_SUPABASE_ANON_KEY']
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'media')
MANIFEST = os.path.join(ROOT, 'lib', 'media-manifest.json')
SOURCES = [('ppdt_scenarios', 'image_url'), ('recommended_candidates', 'photo_url'), ('ssb_centres', 'image_url')]
THUMB_BUCKETS = {'ppdt-scenes'}  # shown as small cards on the home page
MARK = '/storage/v1/object/public/'

def get(u, headers=None):
    req = urllib.request.Request(u, headers=headers or {})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

def save_blurred(thumb, bucket, base):
    """Small grey copy, blurred past recognition: the preview on PPDT cards (lib/ppdt-preview.ts)."""
    b = thumb.convert('L')
    b.thumbnail((160, 160))
    os.makedirs(os.path.join(OUT, bucket, 'b'), exist_ok=True)
    b.filter(ImageFilter.GaussianBlur(4.5)).save(os.path.join(OUT, bucket, 'b', base), 'WEBP', quality=70, method=6)

man = json.load(open(MANIFEST))
files, thumbs = set(man['files']), set(man['thumbs'])
added = 0
for table, col in SOURCES:
    rows = json.loads(get(f'{URL}/rest/v1/{table}?select={col}', {'apikey': KEY, 'Authorization': f'Bearer {KEY}'}))
    for row in rows:
        link = row.get(col) or ''
        if MARK not in link:
            continue
        key = link.split(MARK, 1)[1].split('?')[0]
        if key in files:
            continue
        bucket, name = key.split('/', 1)
        im = Image.open(io.BytesIO(get(link)))
        im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
        base = os.path.splitext(name)[0] + '.webp'
        os.makedirs(os.path.join(OUT, bucket), exist_ok=True)
        full = im.copy(); full.thumbnail((1280, 1280))
        full.save(os.path.join(OUT, bucket, base), 'WEBP', quality=72, method=6)
        files.add(key)
        if bucket in THUMB_BUCKETS:
            os.makedirs(os.path.join(OUT, bucket, 't'), exist_ok=True)
            t = im.copy(); t.thumbnail((400, 400))
            t.save(os.path.join(OUT, bucket, 't', base), 'WEBP', quality=55, method=6)
            save_blurred(t, bucket, base)
            thumbs.add(key)
        added += 1
        print('moved', key)
json.dump({'files': sorted(files), 'thumbs': sorted(thumbs)}, open(MANIFEST, 'w'), indent=1)
print(f'{added} new pictures moved')
