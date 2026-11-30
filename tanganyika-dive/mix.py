"""The Top Sliver · the whole sound: narration (Kokoro bf_emma) + foley + score from out/events.json.
Map act: low pizzicato cello pulse, bowed vibraphone, glockenspiel pings, sub thump, high air thickening, a tearing sweep for the cut.
Photos: marimba ostinato, a kalimba note rising per photo, a paper slap each, a stamp for 250+.
Simulation: marimba + shaker groove, felt steps, bubble bursts per breath, a pop per fish, a falling sigh at the deep diver's reserve;
near-silence in slow motion; chart: one xylophone note per diver landing, pitched by its minutes of air; a final held chord.
usage: LIB=<lib> python mix.py events.json out.wav"""
import json, os, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
LIB = os.environ['LIB']; sys.path.insert(0, LIB)
from core.audio import sampler as S
from core.audio.sfx import SR, bp, lp, hp, add, compress, limit, t_, env_exp, whoosh
HERE = os.path.dirname(os.path.abspath(__file__))
D = json.load(open(sys.argv[1])); DUR = float(D['dur']); EV = D['ev']; N = int(DUR * SR); OUT = sys.argv[2]
rng = np.random.default_rng(31)
PENTA = [48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]   # C major pentatonic

# ———— foley ————
fx = np.zeros((N, 2))
def norm(x): return x / (np.abs(x).max() + 1e-9)
def felt_step():
    d = .07; x = lp(rng.standard_normal(len(t_(d))), 900, 2) * env_exp(d, .012) + np.sin(2 * np.pi * (150 + 70 * rng.random()) * t_(d)) * env_exp(d, .018) * .6
    return norm(x)
def plip(f0, d=.12):
    f = f0 * (1.25 - .45 * t_(d) / d); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(d, .03); x[:48] *= np.linspace(0, 1, 48); return x
def bubble_burst(n=4, big=1.0):
    out = np.zeros(int(.6 * SR))
    for k in range(n):
        f0 = (900 + 900 * rng.random()) / big; d = .05 + .03 * rng.random(); tt = t_(d)
        f = f0 * (1 + 1.6 * tt / d)   # rising chirp = a bubble
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(d, .015) * (.6 + .4 * rng.random()); x[:30] *= np.linspace(0, 1, 30)
        i = int((k * .07 + .03 * rng.random()) * SR); out[i:i + len(x)] += x[:len(out) - i]
    return out
def sigh(length=1.4, f0=430):
    d = length; f = f0 * (1 - .45 * t_(d) / d)
    x = bp(rng.standard_normal(len(t_(d))), 500, 1800) * .35 + np.sin(2 * np.pi * np.cumsum(f) / SR) * .5
    return x * np.sin(np.pi * t_(d) / d) ** 1.5
def paper_slap():
    d = .18; x = bp(rng.standard_normal(len(t_(d))), 600, 5000) * env_exp(d, .025) + lp(rng.standard_normal(len(t_(d))), 300, 2) * env_exp(d, .04) * .8; return norm(x)
def stamp():
    d = .2; x = lp(rng.standard_normal(len(t_(d))), 700, 2) * env_exp(d, .02) + np.sin(2 * np.pi * 95 * t_(d)) * env_exp(d, .05) * .8; return norm(x)
def sub_thump():
    d = 1.2; f = 70 * (1 - .4 * t_(d) / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(d, .35)
def tear(d=1.3):
    x = bp(rng.standard_normal(len(t_(d))), 200, 2600) * (np.sin(np.pi * t_(d) / d) ** .7); x *= 1 + .5 * np.sign(np.sin(2 * np.pi * 23 * t_(d))); return norm(x)
def tick():
    d = .03; return norm(hp(rng.standard_normal(len(t_(d))), 3000, 2) * env_exp(d, .004))
for e in EV:
    k, g, pan = e['type'], e.get('g', .5), e.get('pan', 0)
    if k == 'photo': add(fx, paper_slap(), e['t'] + .3, .22, pan)
    elif k == 'stamp': add(fx, stamp(), e['t'] + .25, .3, .3)
    elif k == 'dive': add(fx, lp(whoosh(1.2, 1.0), 2600), e['t'] - .1, .1, 0); add(fx, bubble_burst(9, .8), e['t'] + .3, .07, 0)
    elif k == 'land': add(fx, felt_step(), e['t'], .12 * g ** 1.1, pan * .8)
    elif k == 'fish': add(fx, plip(1300 + 600 * rng.random()), e['t'], .06 * g ** 1.3, pan * .8)
    elif k == 'breath': add(fx, bubble_burst(4, 1 + e['depth'] / 40), e['t'], .07 + .05 * g, pan * .7)
    elif k == 'turn':
        if e.get('hero'): add(fx, sigh(1.5, 440), e['t'], .3, pan * .6)
        else: add(fx, sigh(.35, 520), e['t'], .04 * g, pan * .8)
    elif k == 'print': add(fx, paper_slap(), e['t'], .14, 0)
# map act ambience: thin high air that thickens as the camera comes down, whoosh on the climb, ticks on the measure, tear on the cut, sub thump on the sounding
air = hp(rng.standard_normal(N), 2500, 2) * .004; airlo = lp(rng.standard_normal(N), 500, 2) * .006
tt = np.arange(N) / SR
fx[:, 0] += air * np.clip(1 - (tt - 5) / 2, 0, 1) * (tt < 13.9); fx[:, 1] += np.roll(air, 999) * np.clip(1 - (tt - 5) / 2, 0, 1) * (tt < 13.9)
add(fx, lp(whoosh(5.0, .8), 2000), .2, .06, 0)
for t in [3.4, 4.1, 4.75, 5.4]: add(fx, tick(), t, .12, .1)
add(fx, tear(1.4), 6.9, .1, -.2)
add(fx, sub_thump(), 9.2, .5, 0)
hush = lp(rng.standard_normal(N), 260, 2) * .02 * np.clip((tt - 7) / 1.5, 0, 1) * np.clip((13.9 - tt) / .5, 0, 1)   # muffled undersea hush in the section
fx += np.stack([hush, np.roll(hush, 777)], 1)
hush2 = lp(rng.standard_normal(N), 320, 2) * .006 * ((tt > 27.6) & (tt < 44.5))   # faint underwater bed in the sim
fx += np.stack([hush2, np.roll(hush2, 555)], 1)
room = lp(rng.standard_normal(N), 380, 2) * .003; fx += np.stack([room, np.roll(room, 1301)], 1)

# ———— score ————
ev = []
# Act I · 84 bpm, C minor-ish pedal: low pizzicato pulse, bowed vib on the cut, glock on title / measure
b = 60 / 84
for i in range(int(13.0 / b)):
    t = .3 + i * b
    if t > 13.2: break
    ev.append((t, 'cellos_pizz', [36, 36, 43, 39][i % 4], .6, .5 + .1 * (i % 4 == 0), -.1, .8))
ev += [(2.6, 'glockenspiel', 79, 1.5, .4, .3, .3), (5.4, 'glockenspiel', 84, 1.5, .38, .2, .3), (6.4, 'vibraphone_bowed', 67, 3.0, .38, .1, .4), (6.4, 'cellos', 36, 6.6, .3, -.1, .45),
       (10.2, 'vibraphone_bowed', 72, 3.2, .34, .2, .38), (10.2, 'harp', 72, 2, .4, .2, .4), (10.25, 'harp', 76, 2, .38, .3, .4), (10.3, 'harp', 79, 2, .36, .35, .4)]
# Act II · 96 bpm: marimba ostinato; a kalimba note rising per photo; hang under 250+
b = 60 / 96
t = 13.9; i = 0
while t < 20.8:
    ev.append((t, 'marimba', [60, 67, 64, 67][i % 4] + 12, .3, .34, .15, .45)); 
    if i % 4 == 0: ev.append((t, 'cellos_pizz', [36, 41, 43, 36][(i // 4) % 4], .5, .5, -.15, .8))
    t += b / 2 * 2; i += 1
for i, e in enumerate([e for e in EV if e['type'] == 'photo']): ev.append((e['t'] + .3, 'kalimba', [72, 74, 76, 79, 81][i], .8, .55, e['pan'] * .6, .55))
for e in EV:
    if e['type'] == 'stamp': ev += [(e['t'] + .25, 'hang', 60, 2.4, .45, 0, .6), (e['t'] + .25, 'glockenspiel', 84, 1.6, .3, .2, .3)]
ev += [(20.8, 'vibraphone_bowed', 72, 2.2, .36, 0, .35)]
# hero close-up: sparse hang + vib, the question on 23.6
ev += [(21.9, 'hang', 67, 2.0, .34, -.1, .5), (23.6, 'vibraphone', 74, 1.6, .4, .2, .45), (24.4, 'vibraphone', 71, 1.4, .34, .1, .4)]
# cast: one xylophone note per diver landing on its depth line, deeper = lower
last = -1
for e in sorted([e for e in EV if e['type'] == 'land'], key=lambda e: e['t']):
    if e['t'] - last < .04: continue
    last = e['t']; k = int(np.clip((40 - e['depth']) / 35 * 9, 0, 9)); ev.append((e['t'], 'xylophone', PENTA[5 + k], .2, .26, e['pan'] * .6, .16))
# Act III groove · 112 bpm until the slow motion: marimba + pizz (C · Am · F · G), shaker
b = 60 / 112; LOOP = [(36, [60, 64, 67]), (33, [60, 64, 69]), (29, [60, 65, 69]), (31, [62, 67, 71])]
t = 27.6; i = 0
while t < 36.4:
    root, ch = LOOP[int((t - 27.6) // (4 * b)) % 4]
    if i % 2 == 0: ev.append((t, 'cellos_pizz', root + 12 + (7 if i % 4 == 2 else 0), .3, .5, -.15, .75))
    ev.append((t, 'marimba', ch[i % 3] + 12 + (12 if i % 6 >= 3 else 0), .2, .3 + .05 * (i % 2 == 0), .2, .42))
    t += b / 2; i += 1
# slow motion: near-silence, a bowed vib pedal; the deep diver hits reserve on its own note
ev += [(36.6, 'vibraphone_bowed', 64, 4.0, .28, 0, .3), (36.6, 'cellos', 36, 4.2, .22, -.1, .35)]
deep = next(e for e in EV if e['type'] == 'turn' and e.get('hero'))
ev += [(deep['t'], 'glockenspiel', 76, 1.6, .35, deep['pan'] * .5, .3), (deep['t'] + .5, 'glockenspiel', 72, 1.6, .3, deep['pan'] * .5, .3)]
# back up to speed 40.8 → 44: lighter marimba, every other diver's turn as a woodblock tick
b = 60 / 96; t = 40.8; i = 0
while t < 44.2:
    ev.append((t, 'marimba', [67, 72, 76, 72][i % 4], .25, .3, .2, .4)); t += b / 2; i += 1
for e in EV:
    if e['type'] == 'turn' and not e.get('hero') and e['t'] > 40.6: ev.append((e['t'], 'woodblock', None, None, .25, e['pan'] * .6, .12))
# chart: one xylophone note per diver landing, pitched by minutes of air (more air, higher)
last = -1
for e in sorted([e for e in EV if e['type'] == 'chart'], key=lambda e: e['t']):
    if e['t'] - last < .04: continue
    last = e['t']; k = int(np.clip((e['minutes'] - 18) / 42 * 10, 0, 10)); ev.append((e['t'], 'xylophone', PENTA[4 + k], .25, .3, e['pan'] * .6, .18))
ev += [(44.3, 'vibraphone_bowed', 67, 4.0, .3, 0, .3)]
FIN = 51.8
for i, p in enumerate([36, 48, 55, 60, 64, 67, 72]): ev.append((FIN + i * .04, 'harp', p, 4.0, .6, -.3 + i * .1, .7))
ev += [(FIN, 'vibraphone', 64, 4.5, .42, 0, .5), (FIN, 'vibraphone', 67, 4.5, .38, .1, .45), (FIN, 'cellos_pizz', 36, 1.0, .6, 0, .8), (FIN, 'vibraphone_bowed', 60, 5.0, .3, -.1, .4),
       (FIN + 2.2, 'hang', 60, 2.8, .3, -.2, .45)]
S.seed(17)
music = S.render(ev, dur=DUR + 3, master=False)[:N]
sh = np.zeros(N)
def shaker(a, z, step, gain):
    for j in range(int((z - a) / step)):
        t = a + j * step; d = .06; x = hp(rng.standard_normal(len(t_(d))), 5000, 2) * env_exp(d, .012) * (1.0 if j % 4 == 0 else .55) * gain
        i0 = int(t * SR); sh[i0:i0 + len(x)] += x[:N - i0]
shaker(27.6, 36.4, 60 / 112 / 4, 1.0); shaker(40.8, 44.2, 60 / 96 / 4, .7)
music += np.stack([sh * .018, np.roll(sh, 240) * .018], 1)
music = S.room(music, size=.4, mix=.2)
music = music - .44 * np.stack([bp(music[:, 0], 300, 4000), bp(music[:, 1], 300, 4000)], 1)

# ———— narration ————
vo = np.zeros((N, 2)); duck = np.zeros(N)
for e in [e for e in EV if e['type'] == 'vo']:
    x, sr = sf.read(os.path.join(HERE, 'voice', e['id'] + '.wav'))
    if x.ndim > 1: x = x.mean(1)
    x = resample_poly(x, SR, sr); x = hp(x, 90, 2); x = compress(x / (np.abs(x).max() + 1e-9) * .8, thr=.25, ratio=3.0)
    add(vo, x, e['t'], 1.0, 0.0)
    i0 = int(e['t'] * SR); duck[max(0, i0 - int(.15 * SR)):min(N, i0 + len(x) + int(.25 * SR))] = 1
k = int(.12 * SR); duck = np.convolve(duck, np.ones(k) / k, 'same')
rms = lambda a: np.sqrt(np.mean(a[np.abs(a).sum(1) > 1e-4] ** 2))
bed = fx + music * .8
bed_rms = rms(bed[duck < .5])
vo *= (bed_rms * 10 ** (10 / 20)) / rms(vo)
bed *= (1 - .45 * duck)[:, None]
mix = bed + vo
mix = np.stack([compress(mix[:, 0], thr=.35, ratio=2.2), compress(mix[:, 1], thr=.35, ratio=2.2)], 1)
mix = np.stack([limit(mix[:, 0]), limit(mix[:, 1])], 1)
k = int(.5 * SR); mix[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
sf.write(OUT, mix.astype(np.float32), SR)
used = ['cellos_pizz', 'cellos', 'glockenspiel', 'vibraphone', 'vibraphone_bowed', 'harp', 'marimba', 'kalimba', 'hang', 'xylophone', 'woodblock']
cr = S.credits(used); open(os.path.join(os.path.dirname(OUT), 'instruments.txt'), 'w').write('\n'.join(cr) if isinstance(cr, list) else str(cr))
print('mix', mix.shape, 'peak', round(float(np.abs(mix).max()), 3))
