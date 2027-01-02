"""common.py : what the rooms have in common: how the pieces' paints are read, lamps in ceilings, sun through a window"""
import numpy as np, math
from stage import lin
WOODS = {0x4a2c1a: 0x3f2416, 0x6b4226: 0x5d3720, 0x8a5a34: 0x774a29, 0x3a2012: 0x331c10, 0x2a1c0c: 0x26180b}
GOLDS = (0xd4a94a, 0xc79a3c, 0xe3b65a)
def furniture(more=None, metal=None, rest='paint', gold=0xc99a3e, woods=None):
    more = more or {}; w = {**WOODS, **(woods or {})}
    def of(kind, c):
        if kind == 'metal': return more.get('metal') or metal or ('gold', gold) if (c >> 16) > (c & 255) + 60 else more.get('steel', ('steel', c))
        if kind == 'mirror': return ('chrome', c)
        if c in more: return more[c]
        if c in w: return ('wood', w[c])
        if c in GOLDS: return ('gold', gold)
        return (rest, c)
    return of
def beam_of_sun(R, x0, y, z, w, h, sun, power, colour, when='day', spread=.05):
    """A piece of a window with the sun behind it: w along the wall, h up"""
    sun = np.asarray(sun, float); R.lamp('area', (x0, y, z), power * w * h, colour, (w, h), to=(x0 + sun[0], y + sun[1], z + sun[2]), when=when, spread=spread)
def downlight(R, x, z, top, power, colour=(1, .80, .55), when='lamp', wide=2.1, group='over', ring=0xe9e5da):
    R.lamp('spot', (x, top - .035, z), power, colour, .05, to=(x, 0, z), spread=wide, blend=.8, when=when)
    R.lathe([(.055, -.002), (.075, -.014), (.095, -.012), (.1, 0)], x, top, z, ring, 'gloss', n=18, group=group, longest=1)
    n = 14; a = np.linspace(0, 2 * math.pi, n + 1); tri = np.array([[[x, top - .004, z], [x + .056 * math.cos(p), top - .004, z + .056 * math.sin(p)], [x + .056 * math.cos(q), top - .004, z + .056 * math.sin(q)]] for p, q in zip(a, a[1:])]).reshape(-1, 3)
    R.bins.setdefault(('over ' if group == 'over' else '') + 'glow', []).append((tri, np.tile([0, -1., 0], (len(tri), 1)), np.tile([1, .9, .74], (len(tri), 1))))
