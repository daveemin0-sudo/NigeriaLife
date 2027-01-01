"""The Central Mosque: a hall of marble posts and arches, a painted dome on a drum of small windows, carpet in rows (20 by 18, plan in HallFittings.ts)"""
import math, numpy as np
from stage import Room, lin, MATTER, rot
from arch import *
from arch import _facing
import pictures
PI = math.pi; H = PI / 2; SK = '/home/claude/bake/out/skins/'
pictures.prayer_carpet(SK + 'prayer.webp'); pictures.dome(SK + 'dome.webp')
R = Room('mosque', 20, 18, 5, probe=(0, 1.9, .6)); (PRAYER, carpet_mean), (DOME, dome_mean) = R.skin(SK + 'prayer.webp', True), R.skin(SK + 'dome.webp', True)
CREAM, GREEN, GOLD, WHITE, WINE, OAK = 0xefe6d2, 0x1a5a42, 0xc99a3e, 0xe6e1d6, 0x5e1a1c, 0x5b3520
X, Z, TOP = 9.76, 8.76, 5.0
bays = [-5.3, -1.1, 3.1]; cols = [-7.4, -3.2, 1.0, 5.2]
srgb_int = lambda m: int('%02x%02x%02x' % tuple(int(round(v * 255)) for v in np.where(np.array(m) <= .0031308, np.array(m) * 12.92, 1.055 * np.array(m) ** (1 / 2.4) - .055)), 16)

# ---- floor: marble at the door, the carpet over the rest
R.flat('floor', (-X, 0, Z), (2 * X, 0, 0), (0, 0, 5.6 - Z), 0xddd6c8, 'slab', group='floor', per=40); R.flat('floor edge', (-X, 0, -8.72), (2 * X, 0, 0), (0, 0, -.04), 0xddd6c8, 'slab', group='floor', per=4)
front, rear = 5.6, -8.72
R.flat('carpet', (-X + .02, .016, front), (2 * X - .04, 0, 0), (0, 0, rear - front), 0xffffff, 'pile', bounce=carpet_mean, group='floor', per=46, layer=PRAYER,
       uvmap=lambda T: np.stack([(T[..., 0] - X + .02) / .75 + .5, -((-3.98 - (front - T[..., 1])) / 1.4)], -1))
R.box(2 * X - .04, .022, .07, 0, 0, front + .03, GOLD, 'gold')

# ---- walls: marble to the waist, a band of star tiles, plaster; pointed windows set deep in them
win = [pointed(1.5, 2.95, 3.95, x=z, foot=1.25, n=8) for z in bays]
for side, s in (('left', -1), ('right', 1)):
    at = s * X
    wall(R, side, at, -Z, Z, 0, .98, 0xe2dccd, 'marble', group=f'wall_{side}', per=14, scale=.9)
    wall(R, side, at, -Z, Z, .98, 4.42, CREAM, 'plaster', holes=win, group=f'wall_{side}', depth=.34, reveal=(0xe9e2d2, 'plaster'), per=22)
    wall(R, side, at - s * .012, -Z, Z, 4.42, 4.86, 0xa1a398, 'tiles', group=f'wall_{side}', per=14, scale=.71)
    g = f'wall_{side}'
    straight(R, side, at, -Z, Z, .98, [(0, .07), (.035, .07), (.035, .05), (.05, .035), (.05, .01), (.02, 0), (.02, -.02), (0, -.02)], GREEN, 'black', group=g)
    straight(R, side, at, -Z, Z, 0, [(0, .16), (.022, .16), (.022, 0)], 0x17382c, 'black', group=g)
    straight(R, side, at, -Z, Z, 4.42, [(0, .03), (.03, .02), (.03, -.02), (0, -.03)], GOLD, 'gold', group=g)
    for z, h in zip(bays, win):   # a raised frame round each window, and its sill
        frame(R, side, at, h, [1.16, 1.075], (z, 2.5), g)
        R.box(.2, .06, 1.9, at - s * .04, 1.2, z, 0xe2dccd, 'marble', group=g)
# the wall before them, and the one with the door (that goes with the ceiling)
wall(R, 'back', -Z, -X, X, 0, .98, 0xe2dccd, 'marble', group='wall_back', per=14, scale=.9); wall(R, 'back', -Z, -X, X, .98, 4.42, CREAM, 'plaster', group='wall_back', per=18, holes=[pointed(1.56, 2.2, 3.2, foot=.99)]); wall(R, 'back', -Z + .012, -X, X, 4.42, 4.86, 0xa1a398, 'tiles', group='wall_back', scale=.71)
straight(R, 'back', -Z, -X, X, .98, [(0, .07), (.035, .07), (.035, .05), (.05, .035), (.05, .01), (.02, 0), (.02, -.02), (0, -.02)], GREEN, 'black', group='wall_back'); straight(R, 'back', -Z, -X, X, 0, [(0, .16), (.022, .16), (.022, 0)], 0x17382c, 'black', group='wall_back'); straight(R, 'back', -Z, -X, X, 4.42, [(0, .03), (.03, .02), (.03, -.02), (0, -.03)], GOLD, 'gold', group='wall_back')
fw = [pointed(1.5, 2.95, 3.95, x=x, foot=1.0, n=8) for x in (-7.9, -3.9, 3.9, 7.9)]
wall(R, 'front', Z, -X, X, 0, 4.42, CREAM, 'plaster', holes=[[(-.72, .001), (.72, .001), (.72, 2.47), (-.72, 2.47)]] + fw, group='over', depth=.34, reveal=(0xe9e2d2, 'plaster'), per=14); wall(R, 'front', Z - .012, -X, X, 4.42, 4.86, 0xa1a398, 'tiles', group='over', scale=.71)
straight(R, 'front', Z, -X, X, 4.42, [(0, .03), (.03, .02), (.03, -.02), (0, -.03)], GOLD, 'gold', group='over')

# ---- the niche the imam stands in: three arches one within the other, its hollow in gold and green
def niche():
    z0 = -Z; g = 'pieces'
    R.box(3.5, .08, .52, 0, 0, z0 + .26, 0xe2dccd, 'marble', group=g)
    steps = [(1.72, 4.28, .50, 0xe2dccd, 'marble'), (1.36, 3.92, .40, 0x1f6a50, 'black'), (1.18, 3.66, .32, None, 'tiles')]
    # the slab, cut by the first arch
    def face(half, top, out, hole, colour, m, scale=1, name=''): R.flat('niche ' + name, (-half, 0, z0 + out), (2 * half, 0, 0), (0, top, 0), colour, m, group='wall_back', holes=[[(p + half, max(q, .002)) for p, q in hole]], per=30, scale=scale)
    a1, a2, a3 = pointed(2.5, 2.55, 3.85, foot=0), pointed(2.16, 2.45, 3.55, foot=0), pointed(1.5, 2.2, 3.12, foot=0)
    face(1.72, 4.3, .50, a1, 0xe2dccd, 'marble', .8, 'slab'); face(1.27, 3.9, .40, a2, 0x2c6b52, 'black', 1, 'green'); face(1.1, 3.6, .30, a3, 0xa1a398, 'tiles', .6, 'tiles')
    for h, d0, d1, c, m in ((a1, .50, .40, GOLD, 'gold'), (a2, .40, .30, GOLD, 'gold'), (a3, .30, 0, 0xe2dccd, 'marble')):
        p = np.array(h, float)[np.r_[1:len(h), 0]]; rows = np.stack([np.stack([p[:, 0], np.maximum(p[:, 1], 0), np.full(len(p), z0 + d)], 1) for d in (d0, (d0 + d1) / 2, d1)]); R.sheet(rows, c, m, group=g, flip=_facing(rows, [0, 1.5, z0 + .2]), longest=.25)
    for s in (-1, 1): R.box(.50, 4.3, .001, 0, 0, -99, 0, 'paint') if False else None; R.flat(f'niche side {s}', (s * 1.72, 0, z0 + (.5 if s > 0 else 0)), (0, 0, -.5 * s), (0, 4.3, 0), 0xe2dccd, 'marble', group='wall_back', per=10)
    R.flat('niche top', (-1.72, 4.3, z0 + .5), (3.44, 0, 0), (0, 0, -.5), 0xe2dccd, 'marble', group='wall_back', per=8)
    straight(R, 'back', z0 + .5, -1.78, 1.78, 4.3, [(-.5, .1), (.07, .1), (.05, .04), (.02, 0), (0, 0)], GOLD, 'gold', group=g)
    # the hollow: a half round, its head drawn in to a point with ribs
    n = 24; A = np.linspace(-H, H, n + 1); r, hh = .75, [0, .3, .62, .66, 1.1, 1.6, 2.2]
    wallp = [[np.array([r * math.sin(a), y, z0 - r * math.cos(a)]) for a in A] for y in hh]
    R.sheet(wallp[:3], 0x1a4c3b, 'black', group=g, flip=_facing(np.array(wallp[:2]), [0, .5, z0]), longest=.2); R.sheet(wallp[2:4], GOLD, 'gold', group=g, flip=_facing(np.array(wallp[:2]), [0, .5, z0]), longest=.2)
    R.sheet(wallp[3:], 0xa1a398, 'tiles', group=g, flip=_facing(np.array(wallp[:2]), [0, .5, z0]), longest=.2, scale=.6)
    head = []
    for v in np.linspace(0, 1, 12):
        k = (1 - v ** 1.7) ** .75 if v < 1 else 0; head.append([np.array([r * k * (1 - .07 * abs(math.sin(a * 6))) * math.sin(a), 2.2 + .92 * v, z0 - r * k * (1 - .07 * abs(math.sin(a * 6))) * math.cos(a)]) for a in np.linspace(-H, H, 49)])
    R.sheet(head, 0xcaa04a, 'gold', group=g, flip=_facing(np.array(head)[:2, 20:22], [0, 1.5, z0]), longest=.2)
    for s in (-1, 1):  # slim posts either side
        for x in (1.0, 1.52): R.lathe([(.085, 0), (.085, .12), (.06, .16), (.055, 1.2), (.055, 2.2), (.07, 2.24), (.1, 2.4), (.1, 2.46)], s * x, .08, z0 + .46, 0xefe9dc, 'marble', n=14, group=g, longest=.4)
niche()

# ---- marble posts and the arches they carry
for s in (-1, 1):
    for z in cols:
        x = s * 6.2
        R.lathe([(.46, 0), (.46, .10), (.43, .12), (.43, .22), (.40, .25), (.36, .30), (.34, .36)], x, 0, z, 0x1d4a3a, 'black', n=28, longest=.4)
        R.lathe([(.335, .36), (.33, 1.2), (.325, 2.0), (.315, 2.58)], x, 0, z, 0xe8e2d4, 'marble', n=28, longest=.3)
        R.lathe([(.315, 2.58), (.345, 2.60), (.345, 2.64), (.32, 2.66)], x, 0, z, GOLD, 'gold', n=28); R.lathe([(.35, .345), (.365, .36), (.35, .39), (.335, .395)], x, 0, z, GOLD, 'gold', n=28)
        R.lathe([(.32, 2.66), (.33, 2.72), (.36, 2.80), (.42, 2.90), (.47, 2.96)], x, 0, z, 0xefe6d2, 'plaster', n=28, longest=.3); R.box(.98, .12, .62, x, 2.96, z, 0xefe6d2, 'plaster')
        for k in range(16):   # leaves round its head
            a = k / 16 * 2 * PI; R.sheet([[np.array([x + math.sin(a + da) * rr, yy, z + math.cos(a + da) * rr]) for da in (-.17, 0, .17)] for rr, yy in ((.325, 2.68), (.36, 2.80), (.43, 2.89), (.47, 2.88))], GOLD if k % 2 else 0xe7d9b6, 'gold' if k % 2 else 'plaster', flip=True, longest=.4)
        R.box(.92, .035, .58, x, 2.925, z, GOLD, 'gold')
    arches = [pointed(3.25, 3.35, 4.52, x=(a + b) / 2, foot=3.08, n=12) for a, b in zip(cols, cols[1:])]
    arcade(R, s * 6.2, -Z, Z, 3.08, TOP, arches + [pointed(2 * (Z - 7.4) - .6, 3.4, 4.3, x=-Z + .0, foot=3.08, n=7)][:0], .5, CREAM, 'plaster', trim=(0xe9dfc6, 'plaster'), per=18)
    for h in arches:  # a gold line round each arch, and a band of green
        o = np.array(h, float)[2:]; mid = o[:, 0].mean()
        for d in (-1, 1):
            q = np.c_[mid + (o[:, 0] - mid) * 1.10, 3.35 + (o[:, 1] - 3.35) * 1.12 + .02]
            for A_, B_, c, m, e in ((o, o + (q - o) * .62, GREEN, 'black', .262), (o + (q - o) * .62, q, GOLD, 'gold', .268)):
                rows = np.stack([np.stack([np.full(len(o), s * 6.2 + d * e), Q[:, 1], Q[:, 0]], 1) for Q in (A_, B_)]); R.sheet(rows, c, m, group='over', flip=_facing(rows, [s * 6.2 + d * 9, 3.8, mid]), longest=.5)
    # under the beam between the posts and the wall at each end
    R.flat(f'beam {s} a', (s * 6.2 - .25, 3.08, -Z), (.5, 0, 0), (0, 0, 1.0), CREAM, 'plaster', group='over', per=8); R.flat(f'beam {s} b', (s * 6.2 - .25, 3.08, 5.6), (.5, 0, 0), (0, 0, 3.16), CREAM, 'plaster', group='over', per=8)

# ---- the ceiling, opened for the dome
CX, CZ, RAD = 0, -2.6, 3.9; ring = [(CX + RAD * math.cos(a), CZ + RAD * math.sin(a)) for a in np.linspace(0, 2 * PI, 65)[:-1]]
R.flat('ceiling', (-X, TOP, -Z), (2 * X, 0, 0), (0, 0, 2 * Z), 0xefe8d8, 'plaster', group='over', holes=[[(x + X, z + Z) for x, z in ring]], per=16)
for s in (-1, 1): beams(R, [], [-7.4, -3.2, 1.0, 5.2], s * 6.2 - 0 if s > 0 else -X, X if s > 0 else -6.2, -Z, Z, TOP, .22, .34, 0xefe8d8, 'plaster')
for s, zz in ((1, 4.0), (1, 7.0)): R.box(12, .2, .32, 0, TOP - .2, zz, 0xefe8d8, 'plaster', group='over', skip=((1, 1),))
for xx in (-2.2, 2.2): R.box(.32, .2, Z - 1.5, xx, TOP - .2, (Z + 1.5) / 2, 0xefe8d8, 'plaster', group='over', skip=((1, 1),))
for side, a, b in (('left', -Z, Z), ('right', -Z, Z), ('back', -X, X), ('front', -X, X)): straight(R, side, -X if side in ('left', 'back') and side == 'left' else X if side == 'right' else -Z if side == 'back' else Z, a, b, TOP, [(.22, 0), (.22, -.03), (.15, -.05), (.10, -.10), (.06, -.13), (0, -.14)], 0xf1ebdd, 'plaster', group='over')
R.lathe([(RAD, .0), (RAD + .05, -.05), (RAD + .14, -.09), (RAD + .30, -.07), (RAD + .34, -.0)], CX, TOP, CZ, 0xf1ebdd, 'plaster', n=64, group='over', longest=.7, inward=False)
R.lathe([(RAD + .1, -.088), (RAD + .03, -.075), (RAD - .03, -.03), (RAD - .03, .05)], CX, TOP, CZ, GOLD, 'gold', n=64, group='over', longest=.7, inward=True)
n = 20  # the drum and its windows
for k in range(n):
    a0, a1 = k / n * 2 * PI, (k + 1) / n * 2 * PI; p0, p1 = [np.array([CX + RAD * math.sin(a), TOP, CZ + RAD * math.cos(a)]) for a in (a0, a1)]; u = p0 - p1; w = np.linalg.norm(u)
    hole = [(x + w / 2, y) for x, y in pointed(.62, .62, 1.0, foot=.14, n=5)]
    R.flat(f'drum {k}', p1, u, (0, 1.2, 0), 0xf0e7d4, 'plaster', group='over', holes=[hole], per=12)
    out = np.cross(u / w, [0, 1, 0]); reveal_of(R, p1, u / w, hole, -out * .22, 0xe9e2d2, 'plaster', 'over')
    for e in (0,): R.lathe([(.05, 0), (.05, 1.2)], *(p0 * [1, 1, 1]), 0xe9dfc6, 'plaster', n=8, group='over', longest=1.3)
R.lathe([(RAD, 1.2), (RAD - .07, 1.22), (RAD - .10, 1.28), (RAD - .05, 1.34), (RAD, 1.36)], CX, TOP, CZ, GOLD, 'gold', n=64, group='over', inward=True, longest=.7)
m, nn = 14, 64; G, UV = [], []
for i in range(m + 1):
    t = i / m; e = t * H * .985; rr, yy = RAD * math.cos(e), 1.36 + 3.0 * math.sin(e); G.append([[CX + rr * math.sin(a), TOP + yy, CZ + rr * math.cos(a)] for a in np.linspace(0, 2 * PI, nn + 1)]); UV.append([[k / nn * 16, 1 - t] for k in range(nn + 1)])
R.sheet(G, 0xffffff, 'plaster', group='over', uv=UV, flip=_facing(np.array(G)[:2], [CX, TOP, CZ]), longest=.9, layer=DOME, bounce=dome_mean)
R.lathe([(.5, .0), (.42, -.06), (.2, -.1), (.0, -.12)], CX, TOP + 4.34, CZ, GOLD, 'gold', n=32, group='over', inward=False)

# ---- what stands and hangs in it
wood = lambda kind, c: {0x12583c: ('velvet', 0x12583c), 0x1f6a4a: ('cloth', 0x1f6a4a), 0xd4a94a: ('gold', GOLD)}.get(c, None if kind != 'metal' else ('gold', GOLD)) or {0x4a2c1a: ('wood', 0x4a2a18), 0x6b4226: ('wood', 0x6a3f24), 0x8a5a34: ('wood', 0x82502c)}.get(c, 'paint')
R.put('minbar', 2.6, -7.75, 0, 0, [.95, .96, 1], of=wood, longest=.3)
books = lambda kind, c: {0x6b4226: ('wood', 0x6a3f24), 0x4a2c1a: ('wood', 0x4a2a18), 0x8a5a34: ('wood', 0x82502c), 0xd4a94a: ('gold', GOLD)}.get(c, 'leather')
for x in (-8.6, -7.2): R.put('quranshelf', x, -Z, 0, 0, of=books)
R.put('rehal', -8.3, -7.5, .3, .016, of=wood); R.put('rehal', -7.4, -7.35, -.2, .016, of=wood); R.put('standfan', -5.3, -7.3, .7, of={'metal': ('steel', 0xc9ced2), 0x2a2d33: 'plastic', 0x3f7fc0: 'plastic'}); R.put('standfan', 7.4, -6.2, -.9, of={'metal': ('steel', 0xc9ced2), 0x2a2d33: 'plastic', 0x3f7fc0: 'plastic'})
R.put('wudu', -6.8, 8.36, of=lambda k, c: ('chrome', 0xd6dade) if k == 'metal' else ('marble', 0xdcdfd8) if c in (0xaeb8b6, 0xcfd6d4, 0xe8ecea) else ('gloss', c)); R.put('donationbox', 5.5, 7.6, of=wood)
racks = lambda k, c: ('wood', 0x82502c) if c == 0x8a5a34 else ('wood', 0x6a3f24) if c == 0x6b4226 else 'leather'
R.put('shoerack', X, 7.5, -H, of=racks, longest=1); R.put('shoerack', X - .02, 5.4, -H, of=racks, longest=1); R.put('shoesleft', 2.6, 6.5, of=racks, longest=1); R.put('shoesleft', -2.6, 6.4, 1.2, of=racks, longest=1); R.put('dispenser', 9.5, 3.9, -H, of=lambda k, c: 'gloss'); R.put('clockframe', -4.7, -Z, of=lambda k, c: 'plastic')
for s in (-1, 1):
    for z in bays: R.put('lattice', s * (X + .2), z, -s * H, 1.25, [1.02, 1.3, 1], group=f'wall_{"right" if s > 0 else "left"}', of=lambda k, c: ('wood', 0x6a3f24), longest=1.5)
brass = lambda k, c: ('gold', 0xd0a044)
R.put('bigchandelier', CX, CZ, 0, 6.35, 1.75, group='over', of=lambda k, c: ('gold', 0xd0a044) if k == 'metal' else ('black', 0x1d5a44), longest=2); R.box(.035, 3.1, .035, CX, 6.3, CZ, GOLD, 'gold', group='over', longest=4)
for x, z in [(-3.4, 1.9), (3.4, 1.9), (-3.4, 5.6), (3.4, 5.6), (-8.0, -1.1), (8.0, -1.1), (-8.0, 3.1), (8.0, 3.1), (-8.0, -5.3), (8.0, -5.3)]: R.put('ceilingfan', x, z, x, TOP - .02, group='over', of=lambda k, c: ('steel', 0xc9ced2) if k == 'metal' else ('gloss', c), longest=2)

# ---- light: the day through the windows and the drum, the sun low from the right; at night the great lamp and the lamps in the ceiling
sun = np.array([-1, -.46, -.30]); sun /= np.linalg.norm(sun)
for s in (-1, 1):
    for z in bays:
        R.glow_sheet((s * (X + .33), 1.25, z + .75 * s), (0, 0, -1.5 * s), (0, 2.5, 0), (.80, .90, 1.0), 9.0)
        if s > 0:
            for dz in (-.5, -.17, .17, .5):
                for y, hh in ((1.75, .85), (2.75, .85)): R.lamp('area', (X + .05, y, z + dz), 9, (1, .87, .66), (.25, hh), to=(X + .05 + sun[0], y + sun[1], z + dz + sun[2]), when='day', spread=.05)
for x in (-7.9, -3.9, 3.9, 7.9): R.glow_sheet((x - .75, 1.0, Z + .33), (1.5, 0, 0), (0, 2.8, 0), (.85, .92, 1), 3.0)
for k in range(n):
    a = (k + .5) / n * 2 * PI; c = np.array([CX + (RAD + .18) * math.sin(a), TOP + .14, CZ + (RAD + .18) * math.cos(a)]); t = np.array([math.cos(a), 0, -math.sin(a)]); R.glow_sheet(c - t * .31, t * .62, (0, .85, 0), (.82, .91, 1), 13)
warm = (1, .80, .55)
for k in range(10): a = k / 10 * 2 * PI; R.lamp('point', (CX + 1.55 * math.sin(a), 4.35, CZ + 1.55 * math.cos(a)), 26, warm, .05, when='both' if k % 2 else 'lamp')
for k in range(6): a = k / 6 * 2 * PI; R.lamp('spot', (CX + 3.5 * math.sin(a), TOP + .2, CZ + 3.5 * math.cos(a)), 120, warm, .1, to=(CX - 1.6 * math.sin(a), TOP + 3.6, CZ - 1.6 * math.cos(a)), spread=1.9, blend=.9)
spots = [(x, z) for x in (-8.0, 8.0) for z in (-7.9, -5.3, -2.15, -1.1 + 1.0, 3.1, 6.9)] + [(x, z) for x in (-4.3, 0, 4.3) for z in (2.6, 5.5, 7.9)] + [(x, -8.0) for x in (-4.3, 4.3)]
for x, z in spots:
    R.lamp('spot', (x, TOP - .03, z), 62, warm, .05, to=(x, 0, z), spread=2.1, blend=.8)
    R.lathe([(.0, -.004), (.06, -.004)], x, TOP - .004 if abs(x) > 6 or True else 0, z, 0xffffff, 'paint', n=12, group='over') if False else None
R.lamp('area', (0, 3.0, -Z + .1), 9, (1, .85, .6), (1.2, .05), to=(0, 1.4, -Z - .6), when='both')
R.downlights = spots
if __name__ == '__main__': R.finish(lamp_level=.52, day_level=.5, level_on='carpet')
