"""The Eko Grand Hotel's lobby: marble, walnut and lit onyx, a deep lit ceiling, the garden's sun across the pool (24 by 20, plan LOBBY in HallFittings.ts)"""
import math, numpy as np
from stage import Room, lin
from arch import *
from arch import _facing
from common import *
H = math.pi / 2
R = Room('lobby', 24, 20, 5, probe=(-.5, 1.8, .2))
X, Z, TOP = 11.76, 9.76, 5.0
WALNUT, GOLD, CREAM, IVORY, NAVY = 0x4a2c1a, 0xc39a48, 0xe9dfcb, 0xece4d3, 0x1d2c44
sofas = [(-6.1, -2.0, 0), (-6.1, .75, math.pi)]; chairs = [(-8.35, -.62, H), (-3.85, -.62, -H)]; cols = [(-2.3, -2.9), (2.3, -4.7), (-2.0, 2.9), (1.75, 3.1)]
aim = furniture({0xefebe2: ('marble', 0xe9e2d4), 0xf1ead9: ('marble', 0xe9e2d4), 0x6b4629: ('wood', 0x5b3822), 0x5b3a22: ('wood', WALNUT), 0x532f1b: ('wood', WALNUT), 0x24160e: ('black', 0x15110e), 0xe6dfcf: ('marble', 0xe0d8c6), 0x1b1a1e: ('black', 0x1b1a1e), 0xd9c8a0: ('jacquard', 0xcdb98c), 0xf8f5ee: ('cloth', 0xeee9de), 0xf7f5ef: ('cloth', 0xeee9de)}, rest='gloss', gold=GOLD)
# ---- floor: large pale slabs, framed in dark stone
R.flat('floor', (-X, 0, Z), (2 * X, 0, 0), (0, 0, -2 * Z), 0xe2d8c6, 'slab', group='floor', per=40)
def band(x0, z0, x1, z1, w=.16, c=0x2a211b, m='black'):
    for a, b, d, e in ((x0, z0, x1, z0 + w), (x0, z1 - w, x1, z1), (x0, z0 + w, x0 + w, z1 - w), (x1 - w, z0 + w, x1, z1 - w)): R.flat('inlay', (a, .003, e), (d - a, 0, 0), (0, 0, b - e), c, m, group='floor', per=14)
band(-3.1, -4.2, 3.1, 7.6); band(-2.7, -3.8, 2.7, 7.2, .05, 0x9a7434, 'cream')
a = np.linspace(0, 2 * math.pi, 49)[:-1]   # a rose of stone under the great lamp
for r, c, m in ((1.9, 0x2a211b, 'black'), (1.8, 0xb98f54, 'cream'), (1.3, 0x2a211b, 'black'), (1.22, 0xe2d8c6, 'marble')):
    o = [(r + r * math.cos(t), r + r * math.sin(t)) for t in a]; R.flat('rose', (-r, .004 + .0012 * (2 - r), .2 + r), (2 * r, 0, 0), (0, 0, -2 * r), c, m, group='floor', outline=o, per=20)
R.flat('runner', (-.75, .012, 9.3), (1.5, 0, 0), (0, 0, -4.9), 0x5b1118, 'pile', group='floor', per=34)
for s in (-1, 1): R.flat('runner edge', (s * .66 - .03, .015, 9.3), (.06, 0, 0), (0, 0, -4.9), 0xb08a3c, 'pile', group='floor', per=10)
# ---- walls: walnut to the cornice with lines of brass, marble at their feet; the reception's wall of lit onyx
def panels(side, at, a, b, hi, group, step=1.2, skip=()):
    u, ax, s = SIDES[side]; n = max(1, round((b - a) / step)); w = (b - a) / n
    for i in range(n):
        m = a + (i + .5) * w
        if any(p < m < q for p, q in skip): continue
        x, z, t = (at + s * .03, m, H) if ax == 0 else (m, at + s * .03, 0)
        R.box(w - .016, hi - .26, .06, x, .24, z, WALNUT, 'wood', t=t, group=group, longest=.8, skip=((2, -s if ax else s * 1),) if False else ())
        q = m + w / 2; x, z = (at + s * .045, q) if ax == 0 else (q, at + s * .045)
        if i < n - 1: R.box(.018, hi - .26, .05, x, .24, z, GOLD, 'gold', t=t, group=group, longest=1.5)
garden = [[(z - .95, .12), (z + .95, .12), (z + .95, 4.3), (z - .95, 4.3)] for z in (3.2, 5.2, 7.2, 9.0 - .25)]
wall(R, 'left', -X, -Z, Z, 0, TOP, CREAM, 'plaster', group='wall_left', per=14); wall(R, 'right', X, -Z, Z, 0, TOP, CREAM, 'plaster', group='wall_right', holes=garden, depth=.3, reveal=(0x2c2a28, 'plastic'), per=16); wall(R, 'back', -Z, -X, X, 0, TOP, CREAM, 'plaster', group='wall_back', per=16)
panels('left', -X, -Z, Z, 3.7, 'wall_left'); panels('right', X, -Z, 2.1, 3.7, 'wall_right', skip=((-9.6, -5.4),)); panels('back', -Z, -X, -8.75, 3.7, 'wall_back'); panels('back', -Z, -1.25, 3.3, 3.7, 'wall_back'); panels('back', -Z, 8.4, X, 3.7, 'wall_back')
for side, at, a_, b_, g in (('left', -X, -Z, Z, 'wall_left'), ('right', X, -Z, 2.1, 'wall_right'), ('back', -Z, -X, X, 'wall_back')):
    straight(R, side, at, a_, b_, 0, [(0, .24), (.07, .24), (.07, 0)], 0x2a211b, 'black', group=g); straight(R, side, at, a_, b_, 3.7, [(0, .12), (.13, .12), (.13, .06), (.08, 0), (0, -.02)], WALNUT, 'wood', group=g); straight(R, side, at, a_, b_, 3.68, [(.085, .02), (.095, .01), (.085, 0)], GOLD, 'gold', group=g)
for z in (-7.6, -1.9, 3.6, 7.4): R.put('artframe', -X + .055, z, H, 2.1, [1.06, 1.06, 1.4], group='wall_left', of=furniture({0x3a2012: ('gold', GOLD)}, rest='cloth'), longest=3); R.lamp('spot', (-X + .5, 3.5, z), 26, (1, .82, .58), .03, to=(-X, 2.0, z), spread=1.1, blend=.8, when='both'); R.lathe([(.02, 0), (.02, .5)], -X + .42, 3.0, z, GOLD, 'gold', n=8, group='wall_left') if False else None
R.put('artframe', X - .055, -1.2, -H, 2.1, [1.06, 1.06, 1.4], group='wall_right', of=furniture({0x3a2012: ('gold', GOLD)}, rest='cloth'), longest=3); R.lamp('spot', (X - .5, 3.5, -1.2), 26, (1, .82, .58), .03, to=(X, 2.0, -1.2), spread=1.1, blend=.8, when='both')
for x in (-7.9, -6.45, -5, -3.55, -2.1): R.put('onyx', x, -Z, 0, .5, [1, 1.08, 1], group='wall_back', of=aim); 
R.box(7.4, .5, .1, -5, 0, -Z + .05, 0x2a211b, 'black', group='wall_back'); R.box(7.4, .1, .26, -5, 3.66, -Z + .13, WALNUT, 'wood', group='wall_back')
R.flat('name board', (-5.7, 1.0, -Z + .07), (1.4, 0, 0), (0, 2.6, 0), 0x2c1a0e, 'wood', group='wall_back', per=10)
# the wall with the door: glass either side of it on the street
fw = [[(s * 4.9 - 2.6, .3), (s * 4.9 + 2.6, .3), (s * 4.9 + 2.6, 3.6), (s * 4.9 - 2.6, 3.6)] for s in (-1, 1)]
wall(R, 'front', Z, -X, X, 0, TOP, CREAM, 'plaster', holes=[[(-.72, .001), (.72, .001), (.72, 2.47), (-.72, 2.47)]] + fw, depth=.25, reveal=(0x2c2a28, 'plastic'), group='over', per=12)
for s in (-1, 1):
    for k in range(5): R.box(.05, 3.3, .07, s * 4.9 - 2.6 + k * 1.3, .3, Z + .12, 0x2b2724, 'steel', group='over', longest=4)
    for y in (.3, 2.5, 3.55): R.box(5.2, .05, .07, s * 4.9, y, Z + .12, 0x2b2724, 'steel', group='over', longest=6)
    R.put('artframe', s * 9.9, Z - .055, math.pi, 2.1, [1.06, 1.06, 1.4], group='over', of=furniture({0x3a2012: ('gold', GOLD)}, rest='cloth'))
    n = 26; xs = np.linspace(0, .55, n)   # drapes drawn back at each side
    for e in (-1, 1): x0 = s * 4.9 + e * 2.85; R.sheet([[np.array([x0 - e * x * (1 - .28 * math.sin(math.pi * y / 3.9)), y, Z - .13 - .05 * math.sin(x * 62)]) for x in xs] for y in (.03, .9, 1.5, 2.4, 3.9)], 0x8f7748, 'jacquard', group='over', flip=e > 0, longest=3)
straight(R, 'front', Z, -X, X, 3.9, [(0, .12), (.13, .12), (.13, .06), (.08, 0), (0, -.02)], WALNUT, 'wood', group='over')
for z in (2.2, 4.2, 6.2, 8.0, 9.7): R.box(.09, 4.3, .09, X + .06, .0, z, 0x2b2724, 'steel', group='wall_right', longest=5)
R.box(.09, .09, 7.6, X + .06, 2.9, 5.95, 0x2b2724, 'steel', group='wall_right', longest=8)
# ---- the ceiling: two deep trays with hidden light round their rims, walnut ribs in the great one
trays = [(-3.9, -3.9, 3.9, 4.3, 6.3), (-9.4, -3.1, -4.7, 1.9, 5.45)]
R.flat('ceiling', (-X, TOP, -Z), (2 * X, 0, 0), (0, 0, 2 * Z), 0xefe8da, 'plaster', group='over', per=14, holes=[[(a + X, b + Z), (c + X, b + Z), (c + X, d + Z), (a + X, d + Z)] for a, b, c, d, _ in trays])
for a_, b_, c_, d_, y in trays:
    R.flat('tray', (a_ - .3, y, b_ - .3), (c_ - a_ + .6, 0, 0), (0, 0, d_ - b_ + .6), 0xf1e8d6 if y < 6 else 0xe4d3b4, 'plaster', group='over', per=12)
    for o, u in (((a_, TOP, d_), (0, 0, b_ - d_)), ((c_, TOP, b_), (0, 0, d_ - b_)), ((a_, TOP, b_), (c_ - a_, 0, 0)), ((c_, TOP, d_), (a_ - c_, 0, 0))): R.flat('tray side', o, u, (0, .26, 0), 0xefe8da, 'plaster', group='over', per=12); u_ = np.array(u) / np.linalg.norm(u); nn = np.cross(u_, [0, 1, 0]); R.flat('tray wall', np.array(o) + [0, .26, 0] - nn * .3 - u_ * .3, np.array(u) + u_ * .6, (0, y - TOP - .26, 0), 0xefe8da, 'plaster', group='over', per=10)
    w, d = c_ - a_, d_ - b_; mx, mz = (a_ + c_) / 2, (b_ + d_) / 2; k = 1 if y > 6 else .42
    for (px, pz, sx, sz) in ((mx, b_ - .15, w, .1), (mx, d_ + .15, w, .1), (a_ - .15, mz, .1, d), (c_ + .15, mz, .1, d)): R.lamp('area', (px, TOP + .3, pz), 11 * max(sx, sz) * k, (1, .84, .64), (sx, sz), to=(px + (mx - px) * .25, TOP + 2, pz + (mz - pz) * .25), when='both', spread=math.pi * .95)
    for side_, c0, c1, zz in (('x', a_, c_, b_), ('x', a_, c_, d_), ('z', b_, d_, a_), ('z', b_, d_, c_)):
        if side_ == 'x': R.box(c1 - c0 + .1, .05, .1, (c0 + c1) / 2, TOP - .05, zz, GOLD, 'gold', group='over', longest=3)
        else: R.box(.1, .05, c1 - c0 + .1, zz, TOP - .05, (c0 + c1) / 2, GOLD, 'gold', group='over', longest=3)
for x in np.linspace(-3.4, 3.4, 7): R.box(.10, .22, 8.3, x, 6.06, .2, WALNUT, 'wood', group='over', longest=1.4, skip=((1, 1),))
for side, at, a_, b_ in (('left', -X, -Z, Z), ('right', X, -Z, Z), ('back', -Z, -X, X), ('front', Z, -X, X)): straight(R, side, at, a_, b_, TOP, [(.2, 0), (.2, -.04), (.12, -.07), (.07, -.14), (0, -.16)], 0xefe8da, 'plaster', group='over')
for x, z in [(x, z) for x in (-10.4, -8, -5.4, -2.6, 0, 2.8, 5.6, 8.4, 10.6) for z in (-8.9, -5.9)] + [(x, z) for x in (-10.4, -7.6, -4.6, 5.2, 8.2, 10.6) for z in (3.2, 6.2, 8.8)] + [(5.2, -3.2), (8.2, -3.2), (5.2, 0), (8.2, 0), (-10.6, -2), (-10.6, .8), (0, 6.2), (0, 8.8)]: downlight(R, x, z, TOP, 64, (1, .86, .68), when='both' if z < 0 else 'lamp')
# ---- columns of marble with brass at head and foot
for x, z in cols:
    R.box(.86, .14, .86, x, 0, z, 0x2a211b, 'black'); R.box(.78, .06, .78, x, .14, z, GOLD, 'gold'); R.box(.70, 4.3, .70, x, .2, z, 0xe6dccb, 'cream', longest=.35, scale=1.3)
    for t in range(4): q = t * H + H / 2; R.box(.035, 4.3, .035, x + math.cos(q) * .497, .2, z + math.sin(q) * .497, GOLD, 'gold', longest=3)
    R.box(.78, .06, .78, x, 4.5, z, GOLD, 'gold'); R.box(.84, .2, .84, x, 4.56, z, 0xe6dccb, 'cream'); R.box(.96, .24, .96, x, 4.76, z, 0xefe8da, 'plaster')
    for sx, sz in ((1, 0), (-1, 0), (0, 1), (0, -1)):   # a lamp on each face
        R.box(.10, .42, .10, x + sx * .40, 1.9, z + sz * .40, GOLD, 'gold'); p = np.array([x + sx * .46, 2.11, z + sz * .46]); R.lamp('point', p, 5, (1, .78, .5), .05, when='both')
# ---- furniture
R.put('receptiondesk', -5, -6, of=aim); R.puts([('queue', x, -4.9) for x in (-9, -1.1)], of=aim); R.put('desk', -8.7, -3.1, H, of=aim); R.put('computer', -8.66, -3.5, H, .768, of=furniture(rest='plastic'))
for x, z, t in sofas: R.model('velvet_sofa', x, z, t, size=1.07, of='velvet', tint=0xffffff); R.model('throw_pillows', x + (.72 if t == 0 else -.72), z - (.04 if t == 0 else -.04), t, .47, size=.62, of='cloth')
for x, z, t in chairs: R.model('green_chair', x, z, t, of='velvet', size=1.05)
R.flat('rug', (-8.0, .014, 1.25), (3.8, 0, 0), (0, 0, -3.74), 0xffffff, 'pile', group='floor', per=30, layer=R.skin('/home/claude/bake/models/persian_rug.m0.webp')[0], uvmap=None, bounce=R.skin('/home/claude/bake/models/persian_rug.m0.webp')[1])
f = R.flats[-1]; T = f['T']; f['uv'] = np.stack([.032 + .425 * T[..., 1] / 3.74, .21 + .76 * T[..., 0] / 3.8], -1)
R.flat('rug fringe', (-8.08, .008, 1.3), (3.96, 0, 0), (0, 0, -3.84), 0xcfc4ac, 'cloth', group='floor', per=10)
R.model('coffee_table_marble', -6.1, -.62, 0, size=.95, of='marble', tint=0xe9e2d4); R.model('antique_vase', -5.75, -.62, 0, .43, height=.30, of='gloss'); R.put('papers', -6.45, -.6, .5, .435, [1, .3, 1], of=aim)
for x, z in ((-8.5, -2.25), (-8.5, 1.05), (-3.75, 1.1)): R.model('standing_lamp', x, z, 0, size=1.12, of='plastic'); R.lamp('point', (x, 1.45, z), 20, (1, .76, .46), .12, when='both'); R.even = getattr(R, 'even', []) + [(x, z, .34, 1.27, 1.76, 1.7)]
R.put('flowertable', 0, .2, of=furniture({0xe9dcb4: ('jacquard', 0xd9c89a), 0x1b2f4f: ('gloss', 0x1b2f4f), 0x2f5f9a: ('gloss', 0x2f5f9a), 0x24502a: ('leaf', 0x3f5f2a), 0x2f6a30: ('leaf', 0x4a6b2e), 0x3f7d3a: ('leaf', 0x4a6b2e), 0x46863c: ('leaf', 0x4a6b2e)}, rest='cloth'))
for i, (x, z) in enumerate([(-11.2, .9), (-11.2, -4.6), (1.6, 9.2), (-1.6, 9.2), (11.2, 2.2), (11.2, 9.2)]): R.put('palm', x, z, i * 1.3, 0, 1.25 if i != 4 else 1.1, of=furniture({0xf0ece2: ('marble', 0xe4ddcf), 0x3a2a1c: ('pile', 0x2e2116)}, rest='leaf', woods={}))
R.put('podium', 2.5, 8.3, -H, of=aim); R.put('luggagetrolley', 8.7, -4.9, .25, of=furniture(rest='leather'))
for x, z in ((-6, 3.3), (-9.5, 3.3), (-9.5, 6.4), (-6, 6.4), (-2.9, 5.0)): R.put('dining', x, z, of=aim); R.lamp('point', (x, 1.0, z), 1.2, (1, .7, .35), .03, when='lamp')
R.put('buffet', -7.4, 8.6, of=aim); bx, bz = 5.9, -7.6
bar = furniture({0x141518: ('black', 0x141518), 0x17181b: ('black', 0x17181b), 0x24160e: ('black', 0x15110e), 0x532f1b: ('wood', WALNUT), 0x1b1a1e: ('black', 0x1b1a1e), 0x2a1a1e: ('leather', 0x3a1c1e)}, rest='gloss')
for x in (-1.2, 1.2): R.put('barfront', bx + x, bz, of=bar); R.put('barback', bx + x, -Z, of=bar, longest=1)
R.put('barthings', bx + .9, bz, 0, 1.1, of=bar); R.puts([('barstool', bx + x, bz + .95) for x in (-1.7, -.6, .6, 1.7)], of=bar); R.put('liftcase', 10.84, -7.5, -H, of=aim)
R.model('grand_piano', 6.6, -1.6, 2.5, height=1.02, of={'': 'gloss', 'base': 'gloss'}) if False else None
R.flat('pool deck', (3.3, .03, 9.3), (8.4, 0, 0), (0, 0, -7.0), 0x86603e, 'deck', group='floor', per=34, scale=.7, holes=[[(1.05, 2.25), (6.95, 2.25), (6.95, 5.75), (1.05, 5.75)]]); R.box(.03, .03, 7.0, 3.3, 0, 5.8, 0x4a3220, 'wood'); R.box(8.4, .03, .03, 7.5, 0, 2.3, 0x4a3220, 'wood')
R.put('poolbasin', 7.3, 5.3, 0, .03, of=furniture({0xe6dfcf: ('marble', 0xe0d8c6), 0x9fb7ba: ('tiles', 0x8fb7bf), 0x1f5f8a: ('tiles', 0x3f8fae)}, rest='gloss'))
for x in (5.0, 7.0, 9.0): R.put('lounger', x, 9.0, math.pi, .03, of=furniture(rest='cloth'))
R.put('towelcart', 11.1, 7.3, -H, of=furniture(rest='cloth'))
# ---- lamps that hang
def crystal(x, z, y, s):
    R.put('crystal', x, z, 0, y, s, group='over', of=furniture(metal=('gold', 0xcfa553)), longest=3)
    for k in range(6): q = k / 6 * 2 * math.pi; R.lamp('point', (x + .7 * s * math.cos(q), y - .9 * s, z + .7 * s * math.sin(q)), 30 * s * s, (1, .86, .66), .06, when='both')
crystal(0, .2, 6.2, 1.55); crystal(-7.5, 4.9, 4.96, .72)
for x in (-1.5, 0, 1.5): R.put('pendant', bx + x, bz, 0, 4.9, group='over', of=bar); R.lamp('point', (bx + x, 2.2, bz), 9, (1, .74, .42), .07, when='both')
R.lamp('area', (-5, 2.0, -Z + .16), 48, (1, .72, .40), (7.0, 2.7), to=(-5, 1.9, 0), when='both', spread=math.pi * .9); R.lamp('area', (bx, 1.9, -Z + .5), 14, (1, .66, .34), (4.4, 1.4), to=(bx, 1.5, 0), when='both', spread=math.pi * .9)
# ---- the sun through the garden's glass; the street's sky in the front
sun = np.array([-1, -.62, -.38]); sun /= np.linalg.norm(sun)
for z in (3.2, 5.2, 7.2, 8.75):
    R.glow_sheet((X + .28, .12, z + .95), (0, 0, -1.9), (0, 4.18, 0), (.82, .95, 1), 7)
    for y, h in ((1.5, 2.7), (3.6, 1.25)): beam_of_sun(R, X + .03, y, z, 1.72, h, sun, 70, (1, .90, .74), spread=.03)
for s in (-1, 1): R.glow_sheet((s * 4.9 - 2.6, .3, Z + .24), (5.2, 0, 0), (0, 3.3, 0), (.85, .93, 1), 3.2)
if __name__ == '__main__': R.finish(lamp_level=.34, day_level=.33)
