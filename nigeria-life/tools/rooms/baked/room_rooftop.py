"""The Ivory Rooftop: a teak deck under open beams, the sun in stripes through them, lamps on strings after dark (20 by 18, plan in HallFittings.ts)"""
import math, numpy as np
from stage import Room, lin
from arch import *
from arch import _facing
from common import *
H = math.pi / 2
R = Room('rooftop', 20, 18, 5, probe=(0, 1.8, 0)); R.sky = {'day': ((.46, .66, 1.0), 1.15), 'lamp': ((.05, .07, .16), .35)}
X, Z, TOP = 9.76, 8.76, 4.75; TEAK, BLACK, GOLD, LIN = 0x7a5230, 0x1b1c20, 0xc39a48, 0xe6dfd0
aim = furniture({0x141518: ('black', 0x141518), 0x17181b: ('black', 0x17181b), 0x532f1b: ('wood', 0x4a2c1a), 0x24160e: ('black', 0x15110e), 0x1b1a1e: ('black', 0x1b1a1e), 0x2a1a1e: ('leather', 0x54301f), 0xf1ede4: ('cloth', LIN), 0x1f4a4c: ('jacquard', 0x24585a), 0xc2611f: ('jacquard', 0xb3561c), 0x3a3836: ('plaster', 0x4a4744), 0x5a5652: ('plaster', 0x6a6560)}, rest='gloss')
leaf = furniture({0x26282c: ('plastic', 0x26282c), 0xf0ece2: ('plaster', 0xd9d2c4), 0x3a2a1c: ('pile', 0x2e2116), 0x15301c: ('leaf', 0x24381a)}, rest='leaf', woods={})
# ---- the deck, its boards across the way in, a strip of dark stone round it
R.flat('floor', (-X, 0, Z), (2 * X, 0, 0), (0, 0, -2 * Z), 0x8c7a66, 'deck', group='floor', per=44, scale=.62)
for o, u, v in (((-X, .004, -Z + .7), (2 * X, 0, 0), (0, 0, -.7)), ((-X, .004, Z), (.62, 0, 0), (0, 0, -2 * Z)), ((X - .62, .004, Z), (.62, 0, 0), (0, 0, -2 * Z))): R.flat('border', o, u, v, 0x3a3734, 'terrazzo', group='floor', per=20)
# ---- the edge: a low wall, posts of steel, plants along it. The fourth side is the building they came up through
for side, s in (('left', -1), ('right', 1)):
    g = f'wall_{side}'; at = s * X; wall(R, side, at - s * .16, -Z, Z, 0, .42, 0x47423d, 'plaster', group=g, per=12); R.box(.34, .05, 2 * Z, at - s * .1, .42, 0, 0x2b2a29, 'black', group=g, longest=1)
    for z in np.arange(-8.6, 8.8, 2.15): R.box(.07, 4.1, .07, at - s * .08, .44, z, BLACK, 'steel', group=g, longest=1.5)
    R.box(.05, .05, 2 * Z, at - s * .08, 1.12, 0, BLACK, 'steel', group=g, longest=6); wall(R, side, at, -Z, Z, 4.28, 5, 0x2b2a29, 'plaster', group='over', per=6)
wall(R, 'back', -Z + .16, -X, 7.3, 0, .42, 0x47423d, 'plaster', group='wall_back', per=12); R.box(17.0, .05, .34, -1.2, .42, -Z + .1, 0x2b2a29, 'black', group='wall_back', longest=1)
for x in np.arange(-9.6, 7.3, 2.1): R.box(.07, 4.1, .07, x, .44, -Z + .08, BLACK, 'steel', group='wall_back', longest=1.5)
R.box(17.0, .05, .05, -1.2, 1.12, -Z + .08, BLACK, 'steel', group='wall_back', longest=6); wall(R, 'back', -Z, -X, X, 4.28, 5, 0x2b2a29, 'plaster', group='over', per=6)
wall(R, 'back', -Z, 7.2, X, 0, 4.28, 0x4b3526, 'boards', group='wall_back', per=18, scale=.8); R.box(.12, 4.28, .5, 7.2, 0, -Z + .25, BLACK, 'plastic', group='wall_back')
# the wall with the door: boards of teak, and leaves either side
wall(R, 'front', Z, -X, X, 0, 5, 0x5a3d28, 'boards', group='over', holes=[[(-.72, .001), (.72, .001), (.72, 2.47), (-.72, 2.47)]], depth=.2, per=14, scale=.8)
for x in np.arange(-9.6, 9.7, .22):
    if abs(x) < 1.05: R.box(.05, 2.2, .06, x, 2.55, Z - .05, TEAK, 'wood', group='over', longest=1.6)
    elif x < 0: R.box(.05, 4.6, .06, x, .1, Z - .05, TEAK, 'wood', group='over', longest=1.4)
for x in (2.2, 4.2, 6.2, 8.2): R.put('greenwall', x, Z, math.pi, .35, [1, 1.35, 1], group='over', of=leaf)
# ---- open beams overhead
for z in np.arange(-8.7, 8.8, 2.9): beam(R, (-X, TOP - .12, z), (X, TOP - .12, z), .13, .26, 0x4f3420, 'oldwood', longest=1)
for x in np.arange(-9.6, 9.7, .48): beam(R, (x, TOP + .09, -Z), (x, TOP + .09, Z), .06, .16, TEAK, 'oldwood', longest=1.2)
for s in (-1, 1): beam(R, (s * (X - .07), TOP - .1, -Z), (s * (X - .07), TOP - .1, Z), .14, .3, 0x4f3420, 'oldwood', longest=1)
# ---- bar
for i in (-1, 0, 1): R.put('barfront', i * 2.66, -6, 0, 0, [1.11, 1, 1], of=aim); R.put('skybar', i * 2.66, -8.2, 0, 0, [1.11, 1, 1], of=aim, longest=1)
R.put('barthings', 2.2, -6, 0, 1.1, of=aim); R.put('barthings', -2.4, -6, 0, 1.1, of=aim); R.puts([('barstool', x, -5.1) for x in (-3.1, -2.0, 2.0, 3.1)], of=aim)
for x in (-4.1, 4.1): R.box(.14, 2.6, .14, x, 0, -6.1, 0x4f3420, 'wood'); 
R.box(8.5, .16, 1.3, 0, 2.6, -6.1, 0x3b2617, 'wood', longest=.8, group='over'); R.box(8.5, .03, 1.34, 0, 2.58, -6.1, GOLD, 'gold', group='over')
# ---- seats about their fires
for i, (x, z) in enumerate([(-6, 0), (-2, 2), (2, 2), (6, 0)]):
    R.put('roofsofa', x, z, math.pi, of=aim, longest=.6); R.put('firetable', x, z - 1.1, of=aim, unlit=True); R.put('smallchops' if i % 2 else 'service', x + (.27 if i % 2 else 0), z - 1.1 + (0 if i % 2 else .24), x, .44, .7, of=aim)
    R.flat('rug', (x - 1.45, .012, z + .62), (2.9, 0, 0), (0, 0, -2.5), 0x8d8371 if i % 2 else 0x6f7a78, 'jacquard', group='floor', per=24, scale=.8); R.lamp('point', (x, .74, z - 1.1), 15, (1, .48, .16), .1, when='lamp'); R.lamp('point', (x, .74, z - 1.1), 3, (1, .48, .16), .1, when='day')
for x, z, t, n, h in ((-8.9, 1.4, 0, 'palm', 1.35), (9.0, 1.5, 2, 'palm', 1.35), (-4.4, 3.4, 1, 'palm', 1.15)): R.put(n, x, z, t, 0, h, of=leaf)
for x, z, t in ((-9.1, 7.9, 0), (9.1, 7.9, 1), (-9.0, -2.4, 2), (9.1, -2.0, 1)): R.model('potted_plant_02', x, z, t, height=1.25, of={'': 'leaf', 'potted_plant_02_pot': 'plaster'})
for s in (-1, 1):
    for z in (-6.8, -4.6, 3.4, 5.6): R.put('hedge', s * (X - .34), z, -s * H, of=leaf)
for x in (-7.9, -5.7): R.put('hedge', x, -Z + .36, of=leaf)
# ---- two high tables to stand at, by the bar
for x in (-5.2, -1.6):
    R.lathe([(0, 0), (.27, 0), (.27, .018), (.05, .035), (.032, .07), (.032, 1.04), (.06, 1.06)], x, 0, -3.0, BLACK, 'steel', n=18); R.lathe([(0, 1.06), (.345, 1.06), (.36, 1.075), (.345, 1.095), (0, 1.095)], x, 0, -3.0, 0xe8e2d6, 'marble', n=28, longest=.12)
    R.puts([('barstool', x + a, -3.0 + b) for a, b in ((-.72, .1), (.68, -.25))], of=aim); R.put('service', x, -3.0, x, 1.095, .62, of=aim); R.lamp('point', (x, 1.35, -3.0), 5, (1, .74, .46), .08, when='lamp')
# ---- the DJ's corner
dark = furniture({0x33363c: ('plastic', 0x2c2e33), 0xc9ced2: ('steel', 0xc9ced2)}, rest='plastic')
R.put('decks', 7, -4, 0, 0, [.62, 1, 1], of=dark); R.put('stack', 9.0, -5.2, -.5, 0, .72, of=dark); R.put('stack', 5.1, -5.3, .3, 0, .72, of=dark); R.put('litfloor', 5, -1.9, 0, .03, [.7, 1, .7], of=dark)
# ---- strings of lamps, and the lamps over the bar
for z in (-6.5, -4.4, -1.2, 2.0, 5.2, 7.9):
    for x in (-3, 3): R.put('festoon', x * 1.5, z, 0, 4.42, [1.5, 1, 1], group='over', of=dark, longest=2)
    for x in np.arange(-8.4, 8.5, 2.4): R.lamp('point', (x, 4.0, z), 17, (1, .80, .56), .06, when='lamp')
for x in (-3, -1, 1, 3): R.put('pendant', x, -6, 0, 4.7, group='over', of=aim); R.lamp('point', (x, 2.0, -6), 10, (1, .80, .56), .06, when='lamp')
R.lamp('area', (0, 1.0, -7.75), 26, (1, .76, .50), (7.6, .9), to=(0, 1.1, 0), when='both', spread=math.pi * .9); R.lamp('area', (5, .1, -1.9), 16, (.5, .22, 1), (4, 2.6), to=(5, 3, -1.9), when='lamp'); R.lamp('spot', (7, 4.4, -2.4), 90, (.75, .3, 1), .05, to=(7, .9, -4.4), spread=.8, when='lamp')
for s in (-1, 1): R.lamp('area', (s * 5.2, 2.7, Z - .5), 24, (1, .55, .3) if s > 0 else (1, .84, .62), (3, .3), to=(s * 5.2, 1.6, Z), when='lamp')
R.lamp('sun', (0, 20, 0), 3.4, (1, .86, .66), .012, to=(-6, 20 - 9.5, 4.2), when='day')
if __name__ == '__main__': R.finish(lamp_level=.36, day_level=.62)
