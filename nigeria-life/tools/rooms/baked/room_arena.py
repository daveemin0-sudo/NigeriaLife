"""Faith Arena: a steel hall with a black roof, a stage under coloured light, padded walls with lamps at their feet (24 by 26, plan in HallFittings.ts)"""
import math, numpy as np
from stage import Room, lin
from arch import *
from arch import _facing
from common import *
H = math.pi / 2
R = Room('arena', 24, 26, 5, probe=(0, 2.0, -1))
X, Z, TOP = 11.76, 12.76, 7.6
WALL, FELT, OAK, BLACK, STEEL = 0x3b404d, 0x46527a, 0x6b4428, 0x0e0f12, 0x55595f
aim = furniture({0x1e2f5f: ('cloth', 0x2c3247), 0x26396e: ('cloth', 0x333a52), 0x2c4382: ('cloth', 0x394159), 0x3a3d42: ('plastic', 0x24262a), 'steel': ('steel', 0x4a4d52), 0xf4efe4: ('leather', 0xe9e2d2), 0x1c2034: ('cloth', 0x1c2034), 0x2c3458: ('cloth', FELT), 0x141518: ('plastic', 0x101114), 0x17181b: ('plastic', 0x14151a), 0x8a1420: ('gloss', 0x8a1420), 0x3a3229: ('cloth', 0x3a3229)}, rest='plastic')
# ---- floor and aisle
R.flat('floor', (-X, 0, Z), (2 * X, 0, 0), (0, 0, -2 * Z), 0x3c4254, 'pile', group='floor', per=36, scale=1.3)
R.flat('aisle', (-.72, .008, 10.6), (1.44, 0, 0), (0, 0, -18.4), 0x232c48, 'pile', group='floor', per=36)
for s in (-1, 1): R.flat(f'aisle edge {s}', (s * .68 - .02, .011, 10.6), (.04, 0, 0), (0, 0, -18.4), 0xa8acb4, 'pile', group='floor', per=10)
# ---- walls: a black skirting, ribs of oak and padded cloth with lamps at their feet, dark paint and high windows over them
high = [[(z - 1.3, 5.6), (z + 1.3, 5.6), (z + 1.3, 6.7), (z - 1.3, 6.7)] for z in (-4.5, 0, 4.5, 9)]
for side, s in (('left', -1), ('right', 1)):
    g, at = f'wall_{side}', s * X; wall(R, side, at, -Z, Z, 0, 5, WALL, 'plaster', group=g, per=20)
    wall(R, side, at, -Z, Z, 5, TOP, 0x3d424e, 'plaster', holes=high, depth=.3, group='over', per=8)
    straight(R, side, at, -Z, Z, 0, [(0, .16), (.03, .15), (.03, 0)], BLACK, 'plastic', group=g); straight(R, side, at, -Z, Z, 3.62, [(0, .06), (.09, .06), (.09, 0), (0, 0)], STEEL, 'steel', group=g)
    k = 0; z = -7.3
    while z < 9.2:   # bays: cloth, then oak ribs
        if k % 2 == 0:
            for j in range(3):
                for i in range(2): R.box(.07, 1.0, 1.12, at - s * .045, .38 + j * 1.05, z + .6 + i * 1.17, (0x636b80, 0x8a8478, 0x4a5470)[(i + j) % 3], 'cloth', group=g, longest=.6)
            z += 2.4
        else:
            R.box(.02, 3.2, 1.5, at - s * .012, .34, z + .75, 0x17181c, 'plastic', group=g, longest=.8)
            for i in range(11): R.box(.075, 3.2, .065, at - s * .05, .34, z + .07 + i * .136, OAK, 'wood', group=g, longest=.9, skip=((1, -1),))
            R.lamp('area', (at - s * .16, .2, z + .75), 20, (.42, .58, 1), (.08, 1.4), to=(at + s * .05, 3.4, z + .75), when='both'); R.box(.1, .09, 1.5, at - s * .1, .16, z + .75, BLACK, 'plastic', group=g)
            z += 1.6
        k += 1
    for z in (-4.1, 1.9, 7.9): R.put('aircon', at, z, -s * H, 4.35, group=g, of=furniture(rest='gloss'))
    for z in (-8.4, -4.2, 0, 4.2, 8.4): R.box(.34, 5, .26, at - s * .17, 0, z + 12.9 if False else z, 0x1b1d23, 'steel', group=g, longest=1) if z in (-8.4,) else None
wall(R, 'back', -Z, -X, X, 0, 5, 0x15161c, 'cloth', group='wall_back', per=14); wall(R, 'back', -Z, -X, X, 5, TOP, 0x101116, 'plaster', group='over', per=6)
door = [[(-.72, .001), (.72, .001), (.72, 2.47), (-.72, 2.47)]]; wall(R, 'front', Z, -X, X, 0, TOP, WALL, 'plaster', holes=door, depth=.2, group='over', per=10); straight(R, 'front', Z, -X, X, 3.62, [(0, .06), (.09, .06), (.09, 0), (0, 0)], STEEL, 'steel', group='over')
for s in (-1, 1):
    for i in range(4):
        for j in range(3): R.box(1.12, 1.0, .07, s * (7.3 + i * 1.17), .38 + j * 1.05, Z - .045, (0x636b80, 0x8a8478, 0x4a5470)[(i + j) % 3], 'cloth', group='over')
for n, s in enumerate((-1, 1)): R.put('aircon', s * 9.5, Z, math.pi, 4.35, group='over', of=furniture(rest='gloss'))
# ---- the roof: black sheets on steel, frames across it, ducts, lamps
R.flat('roof', (-X, TOP, -Z), (2 * X, 0, 0), (0, 0, 2 * Z), 0x454952, 'boards', group='over', per=12, scale=1.6)
for z in (-9.5, -5.2, -.9, 3.4, 7.7, 11.6):
    for y, w in ((TOP - .16, .22), (TOP - .52, .22)): beam(R, (-X, y, z), (X, y, z), w, .025, 0x7d838b, 'steel', longest=1.6)
    beam(R, (-X, TOP - .34, z), (X, TOP - .34, z), .02, .36, 0x7d838b, 'steel', longest=1.6)
for x in (-9, -6, -3, 3, 6, 9): beam(R, (x, TOP - .07, -Z), (x, TOP - .07, Z), .07, .12, 0x6a7078, 'steel', longest=2)
for s in (-1, 1):   # the big ducts, with their mouths
    a = np.linspace(0, 2 * math.pi, 15); R.sheet([[np.array([s * 8.1 + .30 * math.cos(t), 6.55 + .30 * math.sin(t), z]) for t in a] for z in np.linspace(-8, Z, 14)], 0x8b9096, 'steel', group='over', flip=True, longest=1.8)
    for z in (-6, -2, 2, 6, 10): R.box(.5, .05, .34, s * 8.1, 6.2, z, 0x2a2c31, 'steel', group='over'); R.lathe([(.315, -.03), (.33, 0), (.315, .03)], s * 8.1, 6.55, z, 0x6d7278, 'steel', group='over') if False else None
for x in (-9.4, -5.3, -1.2, 1.2, 5.3, 9.4):
    for z in (-3, .8, 4.6, 8.4, 11): 
        R.lathe([(.11, 0), (.13, .22), (.05, .26), (.05, .5)], x, 6.1, z, 0x17181c, 'plastic', n=12, group='over', longest=1); R.lamp('spot', (x, 6.08, z), 150, (1, .86, .68), .08, to=(x, 0, z), spread=1.5, blend=.8, when='both')
        R.bins.setdefault('over glow', []).append((np.array([[x + .1 * math.cos(p), 6.11, z + .1 * math.sin(p)] if i else [x, 6.11, z] for p0, p1 in zip(np.linspace(0, 6.2832, 9), np.linspace(0, 6.2832, 9)[1:]) for i, p in ((0, 0), (1, p0), (1, p1))]), np.tile([0, -1., 0], (24, 1)), np.tile([1, .9, .74], (24, 1))))
# ---- the stage: a black gloss floor, its edge lit, the great wall of lights behind
R.flat('stage floor', (-7, .752, -8), (14, 0, 0), (0, 0, -4), 0x15171f, 'black', group='floor', per=30)
R.puts([('stageedge', -6 + 2 * k, -8) for k in range(7)], of=aim, longest=1.2)
for s in (-1, 1): R.puts([('stageedge', s * 7, -9, s * H), ('stageedge', s * 7, -11, s * H)], of=aim, longest=1.2)
for i in range(2):
    for s in (-1, 1): R.box(1.6, .25 * (i + 1), .3, s * 5.6, 0, -7.55 - .3 * i + (.0), 0x1a1c24, 'plastic')
R.puts([('goldchair', x, -11.25, 0, .75) for x in (-3.5, -2.5, -1.5, -.5, .5, 1.5, 2.5, 3.5, -4.6, 5.2)], of=aim); R.put('clearpulpit', 4.0, -8.6, 0, .75, of=aim); R.puts([('wedge', x, -8.3, math.pi, .75) for x in (-2.2, 2.2)], of=aim)
flowers = lambda k, c: ('gold', 0xc99a3e) if k == 'metal' else ('leaf', 0x3f5f2a) if c in (0x24502a, 0x2f6a30, 0x3f7d3a) else ('cloth', c)
for s in (-1, 1): R.put('flowerstand', s * 7.5, -7.5, s, of=flowers); R.put('stack', s * 8.2, -9.3, 0, 0, .92, of=aim)
chrome = furniture({0x141518: ('plastic', 0x101114), 0x8a1420: ('gloss', 0x7a101c), 0xf2efe6: ('plastic', 0xe9e5da), 'steel': ('chrome', 0xd2d6da)}, rest='plastic')
R.put('drums', -5.8, -9.72, 0, .75, of=chrome); R.put('drumscreen', -5.8, -9.62, 0, .75, of=chrome); R.put('keyboard', 6.0, -9.6, 0, .75, of=aim); R.put('amp', 6.5, -11.55, -.15, .75, of=aim); R.put('amp', -6.5, -11.55, .15, .75, of=aim)
R.put('mixdesk', -6.5, 10.4, of=aim); R.put('camera', -3.6, 10.2, of=aim); R.put('tithedesk', 9, 9, of=furniture({0x1e3a8a: ('cloth', 0x1e3a8a), 0x1b3478: ('cloth', 0x1b3478)}, rest='plastic'))
for y in (-1.6, 1.6): R.put('ledframe', 0, -Z + .02, 0, 2.62 + y, [10.4, 2, 1], group='wall_back', of=aim)
for s in (-1, 1): R.put('ledframe', s * 9, -11.76, 0, 4.15, [4.76, 33, 1], of=aim); R.put('ledframe', s * 9, -12.25, 0, 4.5, [.1, 1, 7], of=aim); R.model('potted_plant_01', s * 10.9, 11.6, s, height=1.5, of={'': 'leaf', 'potted_plant_01_pot': 'plastic'})
for s in (-1, 1):   # pleated drapes either side of the great screen
    x0, x1 = s * 5.5, s * 11.7; n = 72; t = np.linspace(0, 1, n); xs = x0 + (x1 - x0) * t; dz = .09 * np.sin(t * 2 * math.pi * 17) + .03 * np.sin(t * 2 * math.pi * 5.3)
    R.sheet([[np.array([x, y, -Z + .2 + d * (1 + .25 * (5 - y) / 5)]) for x, d in zip(xs, dz)] for y in (.02, 1.2, 2.6, 5.0)], 0x1a1d2b, 'velvet', group='wall_back', flip=s < 0, longest=3)
# ---- chairs
for k in range(8):
    for x in (-5.3, 5.3): R.put('chairrow', x, -4 + 1.4 * k, of=aim, longest=4)
# ---- what hangs over the stage
steel = furniture({'steel': ('steel', 0x9a9fa5), 0x1b1c20: ('plastic', 0x141518), 0x24262b: ('plastic', 0x1c1d22)}, rest='plastic')
cols = [(.30, .22, 1), (1, .18, .62), (.15, .5, 1), (.62, .2, 1)]
for z in (-8.3, -10.6):
    R.put('truss', 0, z, 0, 5.3, [1.55, 1, 1], group='over', of=steel, longest=4)
    for i, x in enumerate(np.arange(-5.6, 5.7, 1.6)):
        R.put('wash', x, z, x, 5.16, group='over', of=steel); c = cols[(i + (z < -9)) % 4]
        R.lamp('spot', (x, 4.9, z), 240, c, .05, to=(x * .8, .75, z - (1.2 if z > -9 else -.9)), spread=.75, blend=.6, when='both')
for x in (-3.2, 0, 3.2): R.lamp('spot', (x, 6.2, -2.6), 420, (1, .88, .74), .1, to=(x * .9, 1.6, -9.3), spread=.62, blend=.7, when='both')
for s in (-1, 1): R.put('linearray', s * 6.05, -7.75, 0, 5.4, .85, group='over', of=aim); beam(R, (s * 6.05, 5.4, -7.75), (s * 6.05, TOP, -7.75), .04, .04, 0x33363d, 'steel', up=(1, 0, 0), longest=4)
for x in (-6.9, 6.9):
    for z in (-8.3, -10.6): beam(R, (x, 5.4, z), (x, TOP, z), .03, .03, 0x33363d, 'steel', up=(1, 0, 0), longest=4)
R.lamp('area', (0, 2.62, -Z + .12), 190, (.42, .24, 1), (10.2, 3.1), to=(0, 2.4, 0), when='both'); R.lights[-1]['spread'] = math.pi * .9
for s in (-1, 1): R.lamp('area', (s * 9, 3.4, -11.6), 36, (.25, .45, 1), (4.6, 1.5), to=(s * 8, 2, 0), when='both', spread=math.pi * .9)
for k in range(7): R.lamp('area', (-6 + 2 * k, .4, -7.9), 3, (.4, .66, 1), (1.9, .05), to=(-6 + 2 * k, .2, -6), when='both', spread=math.pi * .9)
# ---- lamps on the steel that wash the roof
for x in (-8.4, 8.4):
    for z in (-3, 3.4, 9.6): R.lamp('area', (x, 5.9, z), 70, (.66, .76, 1), (2.4, .2), to=(x * .55, TOP, z), when='both', spread=math.pi * .9)
# ---- a little of the day, through the high windows and the door
for side, s in (('left', -1), ('right', 1)):
    for z in (-4.5, 0, 4.5, 9): R.glow_sheet((s * (X + .28), 5.6, z + 1.3 * s), (0, 0, -2.6 * s), (0, 1.1, 0), (.72, .84, 1), 2.4)
if __name__ == '__main__': R.finish(lamp_level=.50, day_level=.50)
