"""Redemption Cathedral: stone piers, an open timber roof, a deep chancel, the sun through coloured glass (20 by 22, plan in HallFittings.ts)"""
import math, numpy as np
from stage import Room, lin
from arch import *
from arch import _facing
from common import *
H = math.pi / 2
R = Room('cathedral', 20, 22, 5, probe=(0, 2.0, 1.5))
CREAM, STONE, DARK, GOLD, RED = 0xe4dac4, 0xcdc2a9, 0x3d2415, 0xc39238, 0x6a0f16
X, Z, EAVE, RIDGE = 9.76, 10.76, 5.4, 9.6
bays = [-4.6, -.6, 3.4, 7.4]; wins = [-6.7, -2.6, 1.4, 5.4]; front, back, half = -6.8, -10.7, 5.2
aim = furniture({0x6a1420: ('velvet', RED), 0x7a1420: ('leather', 0x6a1420), 0x14324f: ('leather', 0x14324f), 0x1b1c20: ('leather', 0x1b1c20), 0xe9e5db: ('marble', 0xe4dece), 0xdedbd1: ('marble', 0xd8d2c2), 0xd9cfba: ('plaster', STONE), 0x141518: ('gloss', 0x141518)})

# ---- floor: dark and pale stone, the red runner up the middle
R.flat('floor', (-X, 0, Z), (2 * X, 0, 0), (0, 0, -2 * Z), 0xbdb3a0, 'slab', group='floor', per=40, scale=.9)
for s in (-1, 1): R.flat(f'strip {s}', (s * 1.0 - .11, .004, 9.9), (.22, 0, 0), (0, 0, front + .84 - 9.9), 0x2b2724, 'black', group='floor', per=16)
def runner(x, z0, z1, w, y=.012, per=40):
    R.flat('runner', (x - w / 2, y, z0), (w, 0, 0), (0, 0, z1 - z0), RED, 'pile', group='floor', per=per)
    for s in (-1, 1): R.flat('runner edge', (x + s * (w / 2 - .11) - .03, y + .003, z0), (.06, 0, 0), (0, 0, z1 - z0), 0xa9863f, 'pile', group='floor', per=12)
runner(0, 10.3, front + .86, 1.35)

# ---- side walls: stone to the sill, plaster, tall windows set deep, piers between that carry the roof
W = [pointed(1.34, 3.35, 4.62, x=z, foot=1.25, n=9) for z in wins]
for side, s in (('left', -1), ('right', 1)):
    g, at = f'wall_{side}', s * X
    wall(R, side, at, -Z, Z, 0, 1.0, STONE, 'plaster', group=g, per=12); wall(R, side, at, -Z, Z, 1.0, EAVE, CREAM, 'plaster', holes=W, group=g, depth=.42, reveal=(0xd6ccb4, 'plaster'), per=22)
    straight(R, side, at, -Z, Z, 1.0, [(0, .06), (.05, .03), (.06, 0), (.06, -.04), (.02, -.07), (0, -.07)], 0xd6ccb4, 'plaster', group=g); straight(R, side, at, -Z, Z, 0, [(0, .24), (.03, .22), (.045, .2), (.045, 0)], 0xb9ae96, 'plaster', group=g)
    straight(R, side, at, -Z, Z, 5.0, [(0, .12), (.10, .10), (.10, .04), (.04, 0), (0, -.04)], 0xd6ccb4, 'plaster', group=g)
    for z, h in zip(wins, W): frame(R, side, at, h, [1.2, 1.085], (z, 2.7), g, colour=STONE, edge=0xb9ae96, edge_matter='plaster', out=.06); R.box(.22, .09, 1.74, at - s * .05, 1.16, z, 0xd6ccb4, 'plaster', group=g)
    for z in bays:
        R.box(.46, .34, .74, at - s * .22, 0, z, 0xb9ae96, 'plaster', group=g); R.box(.36, 3.0, .60, at - s * .18, .34, z, STONE, 'plaster', group=g, longest=.4)
        R.lathe([(.14, .34), (.14, 3.34)], at - s * .36, 0, z, STONE, 'plaster', n=14, group=g, longest=.4); R.box(.44, .07, .70, at - s * .21, 3.34, z, 0xd6ccb4, 'plaster', group=g); R.box(.50, .12, .78, at - s * .24, 3.41, z, 0xd6ccb4, 'plaster', group=g)
# ---- the gables
def gable(name, z, s, colour, holes, group, lo=0, per=14, depth=.42):
    u = (1, 0, 0) if s > 0 else (-1, 0, 0); o = (-X, lo, z) if s > 0 else (X, lo, z); out = [(0, 0), (2 * X, 0), (2 * X, EAVE - lo), (X, RIDGE - lo), (0, EAVE - lo)]; f = lambda h: [((p + X) if s > 0 else (X - p), q - lo) for p, q in h]
    hs = [f(h) for h in holes]; R.flat(name, o, (2 * X, 0, 0) if s > 0 else (-2 * X, 0, 0), (0, RIDGE - lo, 0), colour, 'plaster', group=group, holes=hs, outline=out, per=per)
    for h in hs: reveal_of(R, np.array(o, float), np.array(u, float), h, np.array([0, 0, -s * depth]), 0xd6ccb4, 'plaster', group)
arch = pointed(9.4, 3.3, 7.3, foot=.02, n=20); circle = [(1.55 * math.cos(a), 6.0 + 1.55 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 41)[:-1]]
hs = [[(p + X, q) for p, q in arch]]; R.flat('east', (-X, 0, -Z), (2 * X, 0, 0), (0, RIDGE, 0), CREAM, 'plaster', group='wall_back', holes=hs, outline=[(0, 0), (2 * X, 0), (2 * X, EAVE), (X, RIDGE), (0, EAVE)], per=18)
frame(R, 'back', -Z, arch, [1.075, 1.05], (0, 1.2), 'wall_back', colour=STONE, edge=0xb9ae96, edge_matter='plaster', out=.10)
gable('west', Z, -1, CREAM, [[(-.72, .001), (.72, .001), (.72, 2.47), (-.72, 2.47)], circle] + [pointed(1.34, 3.35, 4.62, x=x, foot=1.25, n=8) for x in (-7.6, -4.2, 4.2, 7.6)], 'over')
for x in (-7.6, -4.2, 4.2, 7.6): frame(R, 'front', Z, pointed(1.34, 3.35, 4.62, x=x, foot=1.25, n=8), [1.2, 1.085], (x, 2.7), 'over', colour=STONE, edge=0xb9ae96, edge_matter='plaster', out=.06)
frame(R, 'front', Z, circle, [1.16, 1.16], (0, 6.0), 'over', colour=STONE, edge=0xb9ae96, edge_matter='plaster', out=.08)
for k in range(8):   # the stone spokes of the round window
    a = k / 8 * 2 * math.pi; beam(R, (.42 * math.cos(a), 6 + .42 * math.sin(a), Z + .3), (1.56 * math.cos(a), 6 + 1.56 * math.sin(a), Z + .3), .1, .09, STONE, 'plaster', up=(0, 0, 1), longest=2)
for r in (.42, 1.02): q = np.linspace(0, 2 * math.pi, 25); curved(R, [(r * math.cos(a), 6 + r * math.sin(a), Z + .3) for a in q], .09, .08, STONE, 'plaster') if r < .5 else None

# ---- the chancel, deep behind its arch: a vault, panels of oak, three tall windows
DEEP = 3.3; zb = -Z - DEEP; A = np.array(arch, float)
ribs = np.r_[A[1:], A[:1]]; rows = np.stack([np.stack([ribs[:, 0], ribs[:, 1], np.full(len(ribs), -Z - d)], 1) for d in np.linspace(0, DEEP, 9)])
R.sheet(rows, 0xdfd4bb, 'plaster', group='wall_back', flip=_facing(rows[:, 20:22], [0, 2, -Z - 1]), longest=.5)
ew = [pointed(1.5, 5.0, 6.35, x=0, foot=3.35, n=9), pointed(1.15, 4.6, 5.7, x=-2.05, foot=3.35, n=9), pointed(1.15, 4.6, 5.7, x=2.05, foot=3.35, n=9)]
R.flat('chancel wall', (-4.7, .02, zb), (9.4, 0, 0), (0, 7.3, 0), 0xdccfb2, 'plaster', group='wall_back', per=18, outline=[(p + 4.7, q - .02) for p, q in arch], holes=[[(p + 4.7, q - .02) for p, q in h] for h in ew])
for h in ew:
    reveal_of(R, np.array([-4.7, .02, zb]), np.array([1., 0, 0]), [(p + 4.7, q - .02) for p, q in h], np.array([0, 0, -.3]), 0xd6ccb4, 'plaster', 'wall_back'); frame(R, 'back', zb, h, [1.17, 1.05], (h[0][0] / 2 + h[1][0] / 2, 4.6), 'wall_back', colour=STONE, edge=0xb9ae96, edge_matter='plaster', out=.07)
R.flat('chancel floor', (-4.75, .75, -Z + .1), (9.5, 0, 0), (0, 0, -DEEP - .1), 0xbdb3a0, 'slab', group='wall_back', per=12)
for s in (-1, 1):   # oak panels along its sides and behind the altar
    for k in range(5): z = -Z - .33 - k * .64; R.box(.05, 1.5, .62, s * 4.66, .75, z, DARK, 'wood', group='wall_back'); R.box(.035, 1.06, .42, s * 4.63, .95, z, 0x553219, 'wood', group='wall_back')
    R.box(.14, .09, DEEP, s * 4.62, 2.25, -Z - DEEP / 2, DARK, 'wood', group='wall_back')
for k in range(-6, 7):
    if abs(k) < 3: continue
    R.box(.64, 1.5, .05, k * .68, .75, zb + .04, DARK, 'wood', group='wall_back'); R.box(.44, 1.06, .035, k * .68, .95, zb + .075, 0x553219, 'wood', group='wall_back')
for s in (-1, 1): R.box(2.9, .09, .14, s * 3.2, 2.25, zb + .07, DARK, 'wood', group='wall_back')
R.put('reredos', 0, zb + .2, 0, .40, [1.0, .66, 1], group='wall_back', of=aim)
for s in (-1, 1): R.lathe([(.30, .75), (.30, .95), (.24, 1.0), (.215, 1.05), (.205, 3.2), (.25, 3.25), (.30, 3.4), (.30, 3.48)], s * 4.72, 0, -Z + .16, STONE, 'plaster', n=18, group='wall_back', longest=.4)

# ---- the platform
for x0, x1 in ((-half, half),):
    R.flat('dais', (x0, .75, front), (x1 - x0, 0, 0), (0, 0, back - front - .1), 0xc9bfab, 'slab', group='floor', per=26, scale=.8)
    for s in (-1, 1): R.puts([('daispanel', s * x, front, 0, 0, [1.067, 1, 1]) for x in (2.53, 3.6, 4.67)], of=lambda k, c: ('plaster', 0xcdc2a9) if c != 0x7c5a48 else ('wood', 0x553219), longest=1.2); R.puts([('daispanel', s * half, front - .4875 - .975 * k, s * H, 0, [.975, 1, 1]) for k in range(4)], of=lambda k, c: ('plaster', 0xcdc2a9) if c != 0x7c5a48 else ('wood', 0x553219), longest=1.2); R.box(half * 1 - 2 + .1, .05, .1, s * (half + 2) / 2, .70, front + .01, 0xd8d2c2, 'marble')
R.puts([('chancelstep', x, front) for x in (-1.5, -.5, .5, 1.5)], of=lambda k, c: ('marble', 0xd8d2c2))
runner(0, front - .05, -9.35, 1.5, y=.762)
for i, (y, z0, z1) in enumerate([(.195, front + .86, front + .58), (.385, front + .58, front + .29), (.575, front + .29, front)]): R.flat(f'step carpet {i}', (-.675, y, z0), (1.35, 0, 0), (0, 0, z1 - z0), RED, 'pile', group='floor', per=16); R.flat(f'step riser {i}', (-.675, y - .19, z0 + .006), (1.35, 0, 0), (0, .19, 0), RED, 'pile', group='floor', per=16)
R.flat('last riser', (-.675, .575, front + .012), (1.35, 0, 0), (0, .18, 0), RED, 'pile', group='floor', per=12)
R.put('altar', 0, -9.95, 0, .75, of=furniture({0xe9e5db: ('marble', 0xe4dece), 0xd9cfba: ('marble', 0xd9cfba), 0xf7f4ec: ('cloth', 0xe9e4d6), 0xf6f1e2: ('cloth', 0xe9e4d6), 0xf6f0de: ('plastic', 0xefe7cf), 0x6a1420: ('velvet', RED), 0x7a1f2c: ('velvet', RED)}), longest=.3)
R.put('pulpit', 0, -7.25, 0, .75, of=aim, longest=.3); R.puts([('choirstall', x, -9.05, 0, .75) for x in (-3.3, -2.4, -1.5, 1.5, 2.4, 3.3)], of=aim)
flowers = lambda k, c: ('gold', GOLD) if k == 'metal' else ('leaf', 0x3f5f2a) if c in (0x24502a, 0x2f6a30, 0x3f7d3a) else ('cloth', c)
for s in (-1, 1): R.put('altarflowers', s * 1.85, -10.2, 0, .75, of=flowers); R.put('altarrail', s * 3.0, -7.0, 0, .75, of=aim); R.put('altarrail', s * 4.4, -7.0, 0, .75, [.95, 1, 1], of=aim)

# ---- pews, the organ, what stands along the aisles
for k in range(6):
    for x in (-4.3, 4.3): R.put('pew', x, -3 + 1.4 * k, of=aim, longest=1.3)
R.put('organ', -6.8, -7.7, of=aim); R.put('organpipes', -7.3, -10.58, of=furniture(metal=('gold', 0xd6b15e))); R.put('candlestand', -8.6, -4.5, of=furniture({0x2a2622: ('steel', 0x2a2622), 0xf6f0de: ('plastic', 0xf6f0de)})); R.put('offeringbox', 6, 7, of=aim); R.put('font', -8.2, 8.4, of=furniture({0xd9cfba: ('marble', 0xd9cfba), 0x9fc0c8: ('gloss', 0x9fc0c8)})); R.put('noticetable', 7.9, 9.9, math.pi, of=aim)
for x in (5.95, 7.35): R.put('banner', x, -Z, 0, 4.4, group='wall_back', of=furniture(rest='jacquard'))
for s in (-1, 1): R.model('potted_plant_02', s * 9.0, -9.9, s, height=1.15, of={'': 'leaf', 'potted_plant_02_pot': 'plaster'})

# ---- the roof: boards on rafters, trusses with arched braces standing on the piers
up = RIDGE - EAVE
for s in (-1, 1):
    o, u = ((-X, EAVE, Z), (0, 0, -2 * Z)) if s < 0 else ((X, EAVE, -Z), (0, 0, 2 * Z)); R.flat(f'roof {s}', o, u, (-s * X, up, 0), 0x6b4226, 'boards', group='over', per=10, scale=1.1)
    for k in range(1, 5): t = k / 5; beam(R, (s * X * (1 - t), EAVE + up * t - .05, -Z), (s * X * (1 - t), EAVE + up * t - .05, Z), .14, .12, DARK, 'oldwood', longest=1.6)
beam(R, (0, RIDGE - .12, -Z), (0, RIDGE - .12, Z), .2, .26, DARK, 'oldwood', longest=1.6)
for z in [-8.7] + bays:
    for s in (-1, 1):
        beam(R, (s * (X - .1), EAVE - .1, z), (0, RIDGE - .24, z), .26, .30, DARK, 'oldwood'); beam(R, (s * (X - .12), 3.5 if z > -8 else 4.2, z), (s * (X - .12), EAVE, z), .24, .22, DARK, 'oldwood', up=(1, 0, 0))
        q = [(s * (X - .22 - 5.0 * (1 - math.cos(a))), 3.7 + 3.55 * math.sin(a), z) for a in np.linspace(.0, 1.30, 10)]; curved(R, q if z > -8 else q[2:], .20, .24, 0x4a2c19, 'oldwood')
    beam(R, (-4.6, 7.15, z), (4.6, 7.15, z), .24, .28, DARK, 'oldwood'); beam(R, (0, 7.2, z), (0, RIDGE - .2, z), .2, .2, DARK, 'oldwood', up=(1, 0, 0))
    for s in (-1, 1): beam(R, (s * 2.3, 7.2, z), (s * 1.1, 8.9, z), .14, .16, DARK, 'oldwood')
    R.lathe([(0, -.22), (.05, -.2), (.1, -.1), (.07, -.02), (.12, 0)], 0, 7.0, z, 0x4a2c19, 'wood', n=12, group='over')
# ---- lanterns on long chains, the sun low on the right through coloured glass, sky in every window
warm = (1, .76, .48)
for z in (-2.6, 1.4, 5.4):
    for s in (-1, 1): R.model('chandelier_03', s * 4.3, z, z, 3.85, height=1.75, group='over', of={'': ('gold'), 'Chandelier_03': 'gold', 'Chandelier_03_glass': 'plastic'}); beam(R, (s * 4.3, 5.55, z), (s * 4.3, RIDGE - up * 4.3 / X - .1, z), .018, .018, 0x1d1a17, 'steel', up=(1, 0, 0), longest=5); R.lamp('point', (s * 4.3, 4.35, z), 110, warm, .3, when='lamp')
for x in (-3, 0, 3): R.lamp('spot', (x * .8, 6.4, -6.6), 260, warm, .1, to=(x * .7, 1.2, -10), spread=1.0, blend=.9, when='lamp')
R.lamp('spot', (0, 6.6, -9.0), 220, warm, .1, to=(0, 2.4, zb), spread=1.1, blend=.9, when='both'); R.lamp('area', (-7.3, 4.9, -9.6), 30, warm, (2.4, .2), to=(-7.3, 2, -10.6), when='lamp')
for s in (-1, 1): R.lamp('area', (s * 4.2, 3.3, -Z - .5), 26, warm, (.1, 2.4), to=(s * 1, 3.2, zb), when='both')
sun = np.array([-1, -.50, -.26]); sun /= np.linalg.norm(sun); rng = np.random.default_rng(5)
glass = [(1, .10, .08), (.08, .22, 1), (1, .62, .12), (.10, .62, .22), (1, .93, .74), (1, .93, .74), (.45, .12, .8), (.25, .5, 1)]
for z in wins:
    R.glow_sheet((X + .40, 1.25, z + .67), (0, 0, -1.34), (0, 3.35, 0), (.80, .72, .95), 9); R.glow_sheet((-X - .40, 1.25, z - .67), (0, 0, 1.34), (0, 3.35, 0), (.66, .76, 1.0), 8)
    for j in range(7):
        for i in range(3):
            y = 1.25 + (j + .5) * .45; hw = .67 if y < 3.35 else max(0, .67 * (1 - ((y - 3.35) / 1.3) ** 1.6))
            if (i - 1) * .44 == 0 or abs((i - 1) * .44) < hw - .1: c = glass[rng.integers(len(glass))]; beam_of_sun(R, X + .03, y, z + (i - 1) * .44, .40, .42, sun, 170 if c[1] < .9 else 110, c, spread=.045)
for x in (-7.6, -4.2, 4.2, 7.6): R.glow_sheet((x - .67, 1.25, Z + .40), (1.34, 0, 0), (0, 3.35, 0), (.74, .76, 1), 3.5)
R.glow_sheet((-1.5, 4.5, Z + .40), (3.0, 0, 0), (0, 3.0, 0), (.85, .66, .95), 5)
for x, w, h in ((0, 1.5, 3.0), (-2.05, 1.15, 2.35), (2.05, 1.15, 2.35)): R.glow_sheet((x + w / 2, 3.35, zb - .28), (-w, 0, 0), (0, h, 0), (.78, .74, 1), 8)
if __name__ == '__main__': R.finish(lamp_level=.34, day_level=.42)
