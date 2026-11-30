"""Height grid, lake mask, baked low-sun shadows and graded albedo for the map act.
usage: python -I tools/prep_map.py <project>"""
import sys, os, json, math, numpy as np
from PIL import Image
from scipy import ndimage
D = sys.argv[1]; OUT = os.path.join(D, 'assets/map'); os.makedirs(OUT, exist_ok=True)
a = np.asarray(Image.open(os.path.join(D, 'raw/terrain.png'))).astype(np.float32)
h = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
h = h[:1152, :]                                    # crop to the imagery's extent (z9 rows 260..268)
img = Image.open(os.path.join(D, 'raw/s2.jpg')).convert('RGB')
G = 2                                              # grid downsample → 384 x 576 cells
hs = h.reshape(h.shape[0] // G, G, h.shape[1] // G, G).mean((1, 3))
lake0 = h <= 768.5
lab, n = ndimage.label(lake0); sizes = ndimage.sum(lake0, lab, range(1, n + 1))
lake = lab == (1 + int(np.argmax(sizes)))
lake = ndimage.binary_closing(lake, iterations=2)
cell_km = 156543.03 / 256 * math.cos(math.radians(6.0)) / 1000    # terrain px size at z8, lat 6°S
EX = 3.0
# heights relative to the lake surface, km, exaggerated
rel = (hs - 767.0) / 1000 * EX
lakeS = lake.reshape(hs.shape[0], G, hs.shape[1], G).mean((1, 3)) > .5
rel[lakeS] = 0
rel = ndimage.gaussian_filter(rel, .6)
rel[lakeS] = np.minimum(rel[lakeS], 0)
rel.astype('<f4').tofile(os.path.join(OUT, 'height.bin'))
# baked shadows: march toward a low sun (azimuth from the north-west, 22° high) over the fine grid
sun_az = math.radians(300); sun_el = math.radians(22)
hf = (h - 767.0) / 1000 * EX; hf[lake] = 0
dx, dy = math.sin(sun_az), -math.cos(sun_az)     # image coords: +x east, +y south
lit = np.ones_like(hf); step = 1.0
Y, X = np.mgrid[0:hf.shape[0], 0:hf.shape[1]].astype(np.float32)
for k in range(1, 90):
    d = k * step * (1 + k * .03)
    xs = X + dx * d; ys = Y + dy * d
    hh = ndimage.map_coordinates(hf, [ys, xs], order=1, mode='nearest')
    rise = hh - (hf + d * cell_km * math.tan(sun_el))
    lit = np.minimum(lit, np.clip(1 - rise / (.02 + d * cell_km * .012), 0, 1))
lit = ndimage.gaussian_filter(lit, .8)
# lambert shading
gy, gx = np.gradient(hf, cell_km)
nx, ny, nz = -gx, -gy, np.ones_like(gx); nl = np.sqrt(nx**2 + ny**2 + nz**2)
L = np.array([dx * math.cos(sun_el), dy * math.cos(sun_el), math.sin(sun_el)])
lam = np.clip((nx * L[0] + ny * L[1] + nz * L[2]) / nl, 0, 1)
shade = .32 + .95 * lam * lit
# albedo at imagery resolution (2× terrain)
alb = np.asarray(img).astype(np.float32) / 255
up = lambda m: np.asarray(Image.fromarray((np.clip(m, 0, 4) * 60).astype(np.uint8)).resize((alb.shape[1], alb.shape[0]), Image.BILINEAR)).astype(np.float32) / 60
sh = up(shade)
lakeU = np.asarray(Image.fromarray(lake.astype(np.uint8) * 255).resize((alb.shape[1], alb.shape[0]), Image.BILINEAR)).astype(np.float32) / 255
# grade land: warm, less saturated, more contrast
lum = alb.mean(-1, keepdims=True)
land = lum + (alb - lum) * .82
land = np.clip((land - .5) * 1.12 + .5, 0, 1) * np.array([1.06, 1.0, .9])
land = land * sh[..., None]
# lake: shaded by distance from shore (schematic: the terrain tiles carry no lake bathymetry)
dist = ndimage.distance_transform_edt(lakeU > .5) * cell_km / 2
t = np.clip(dist / 6.0, 0, 1)[..., None] ** .7
shallow = np.array([0x1F, 0x5A, 0x5C]) / 255; deep = np.array([0x0E, 0x22, 0x30]) / 255
water = shallow * (1 - t) + deep * t
water = water * (.85 + .3 * lum) 
out = land * (1 - lakeU[..., None]) + water * lakeU[..., None]
Image.fromarray((np.clip(out, 0, 1) ** (1 / 1.0) * 255).astype(np.uint8)).save(os.path.join(OUT, 'albedo.jpg'), quality=90)
Image.fromarray((lakeS * 255).astype(np.uint8)).save(os.path.join(OUT, 'lake.png'))
json.dump(dict(gw=hs.shape[1], gh=hs.shape[0], cell_km=cell_km * G, ex=EX, bbox_note='Web Mercator z8 px 148..151 x 130..134.5'), open(os.path.join(OUT, 'meta.json'), 'w'))
print(hs.shape, rel.min(), rel.max(), cell_km * G)
