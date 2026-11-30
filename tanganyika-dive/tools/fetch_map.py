"""Fetch terrain + imagery for Lake Tanganyika.
- Elevation: AWS Terrain Tiles (terrarium PNG), zoom 8. Free with attribution (SRTM, GMTED, ETOPO1...).
- Imagery: EOX Sentinel-2 cloudless 2016 (layer s2cloudless_3857, CC BY 4.0), zoom 9.
usage: python -I tools/fetch_map.py <project>
"""
import sys, os, io, json, math, time, datetime, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
D = sys.argv[1]; RAW = os.path.join(D, 'raw'); os.makedirs(RAW, exist_ok=True)
W, S, E, N = 28.7, -9.1, 31.7, -2.9
UA = {'User-Agent': 'film-maker/1.0 (research)'}
LOG = open(os.path.join(RAW, 'manifest.jsonl'), 'a')
def txy(lon, lat, z):
    n = 2 ** z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
def get(url):
    for k in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r: b = r.read()
            LOG.write(json.dumps({'url': url, 'bytes': len(b), 'date': datetime.date.today().isoformat()}) + '\n'); return b
        except Exception:
            if k == 4: raise
            time.sleep(2 + 3 * k)
def mosaic(name, tmpl, z, ext):
    x0, y0 = txy(W, N, z); x1, y1 = txy(E, S, z)
    tx0, ty0, tx1, ty1 = int(x0), int(y0), int(x1), int(y1)
    jobs = [(x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]
    with ThreadPoolExecutor(6) as ex: tiles = list(ex.map(lambda j: Image.open(io.BytesIO(get(tmpl.format(z=z, x=j[0], y=j[1])))).convert('RGB'), jobs))
    im = Image.new('RGB', ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256))
    for (x, y), t in zip(jobs, tiles): im.paste(t, ((x - tx0) * 256, (y - ty0) * 256))
    im.save(os.path.join(RAW, f'{name}.{ext}'), quality=92)
    return dict(z=z, tx0=tx0, ty0=ty0, tx1=tx1, ty1=ty1)
meta = {'bbox': [W, S, E, N]}
meta['terrain'] = mosaic('terrain', 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', 8, 'png')
meta['s2'] = mosaic('s2', 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg', 9, 'jpg')
json.dump(meta, open(os.path.join(RAW, 'meta.json'), 'w'), indent=1); print(meta)
