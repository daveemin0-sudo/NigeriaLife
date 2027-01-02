"""A duplex of the player's own, both floors: the walls, floors, ceilings, windows, stairs and kitchen of the plan in housing/HomePlan.ts
(node writes it out: see README). What they bought stands in it in the game, so none of that is here."""
import json, math, sys, numpy as np
from stage import Room, lin, MATTER, LAYER
from arch import *
from arch import _facing
from common import *
H = math.pi / 2; plan = json.load(open(__file__.replace('room_duplex.py', 'plan-duplex.json')))
W, L, FRONT, UP = plan['width'], plan['length'], plan['frontZ'], 3.6; hw, back, T = W / 2, -L / 2, .2; st = plan['stairs']
R = Room('duplex', W, L, 7.2, probe=(-3.5, 1.7, 4.4))
import pictures; SK = '/home/claude/bake/out/skins/'; pictures.parquet(SK + 'parquet.webp'); PARQUET = R.skin(SK + 'parquet.webp', True)
# what the player may paint or lay anew is marked by these two colours, which the game looks for (HomeShell.ts)
PAINT, FLOOR = 0xe9e1d2, 0xe6dfd3; WHITE, DARK, BRASS, OAK, WALNUT = 0xf2eee5, 0x211f1e, 0xb98f4a, 0xa5794e, 0x4a2f1e
DOOR_W, DOOR_H = 1.2, 2.16
lay = [dict(y=0, top=3.06, plan=plan, g='', outer=plan['windows']), dict(y=UP, top=2.96, plan=plan['upper'], g='up_', outer=plan['upper']['windows'])]
def room_at(rooms, x, z):
    got = [r for r in rooms if r['minX'] < x < r['maxX'] and r['minZ'] < z < r['maxZ']]
    return min(got, key=lambda r: (r['maxX'] - r['minX']) * (r['maxZ'] - r['minZ'])) if got else None
WET = ('bathroom', 'ensuite', 'kitchen'); BATH = WET[:2]
GLASS = []
def window(side, at, y, c, lo, hi, w, group, curtains=True, when_sun=False):
    """What stands in an opening: a thin dark frame, the light of the sky behind it, curtains on a rail"""
    u, ax, s = SIDES[side]; n = s; wall_t = H if ax == 0 else 0
    def at3(a, h, o): p = np.zeros(3); p[ax] = at - n * o; p[2 - ax] = a; p[1] = y + h; return p
    b = .24
    for k in range(3 if w > 1.5 else 2): a = c - w / 2 + k * w / (2 if w > 1.5 else 1); p = at3(a, lo, b - .03); R.box(.05, hi - lo, .06, *p, DARK, 'plastic', t=wall_t, group=group, longest=3)
    for h in (lo, hi - .05) + ((hi - .55,) if hi - lo > 1.6 else ()): p = at3(c, h, b - .03); R.box(w, .05, .06, *p, DARK, 'plastic', t=wall_t, group=group, longest=3)
    p = at3(c, lo - .04, -.05); R.box(w + .16, .04, .36, *at3(c, lo - .04, .06), WHITE, 'marble', t=wall_t, group=group, longest=.6) if lo > .2 else None
    o = at3(c - w / 2, lo, b + .05); e = at3(c + w / 2, lo, b + .05) - o; v = np.array([0, hi - lo, 0]); nn = np.cross(e, v); want = np.zeros(3); want[ax] = n
    if nn @ want < 0: o, e = o + e, -e
    R.glow_sheet(o, e, v, (.80, .90, 1), 3.6); GLASS.append([side, round(float(at), 3), round(y, 3), c, lo, hi, w])
    if curtains:
        m = 22; xs = np.linspace(0, .42, m); top = lay[0 if y == 0 else 1]['top'] - .09
        for e_ in (-1, 1):
            x0 = c + e_ * (w / 2 + .30)
            rows = [[at3(x0 - e_ * x * (1 - .22 * math.sin(math.pi * h / top)), h, -.11 - .045 * math.sin(x * 78)) for x in xs] for h in (.03, .8, 1.6, top)]
            R.sheet(rows, 0xb8a98e, 'jacquard', group=group, flip=_facing(np.array(rows)[:2], at3(c, 1, -3)), longest=3)
        p = at3(c, top + .0, -.12); R.box(w + .84, .035, .035, *p, BRASS, 'gold', t=wall_t, group=group, longest=3)

for S in lay:
    y, top, P, g = S['y'], S['top'], S['plan'], S['g']; rooms = P['rooms']
    # every run of wall, as the rooms see it: (axis it runs along, where, from, to, which side is looked at, group, openings)
    runs = []
    for w in P['walls']: runs += [(w['axis'], w['at'], w['from'], w['to'], s, g + 'inside', [(d - DOOR_W / 2, d + DOOR_W / 2, .001, DOOR_H, 'door') for d in w['doors']]) for s in (-1, 1)]
    def outer(side):
        out = []
        for q in S['outer']:
            if q['wall'] != side: continue
            r = room_at(rooms, {'back': q['at'], 'left': -hw + 1, 'right': hw - 1}[side], back + 1 if side == 'back' else q['at']); wet = r and r['kind'] in WET
            a, ww = q['at'], 1.3 if wet else 2.5; lo, hi = (1.35, 2.35) if wet else (.55, 2.5)
            if r and r['kind'] == 'kitchen': a, ww, lo, hi = .05, 2.0, 1.12, 2.2
            out.append((a - ww / 2, a + ww / 2, lo, hi, 'window'))
        return out
    front = [(-8.3, -5.7, .45, 2.5, 'window'), (-4.9, -2.3, .45, 2.5, 'window'), (4.95, 7.55, .55, 2.5, 'window'), (plan['entrance']['x'] - 1.2, plan['entrance']['x'] + 1.2, .001, 2.2, 'entrance')] if y == 0 else [(-7.55, -4.95, .55, 2.5, 'window'), (-.55, 2.05, .55, 2.5, 'window'), (6.35, 7.65, 1.35, 2.35, 'window')]
    runs += [('x', back, -hw, hw, 1, g + 'wall_back', outer('back')), ('z', -hw, back, FRONT, 1, g + 'wall_left', outer('left')), ('z', hw, back, FRONT, -1, g + 'wall_right', outer('right')), ('x', FRONT, -hw, hw, -1, g + 'front', front)]
    cuts = sorted({round(v, 3) for r in rooms for v in (r['minX'], r['maxX'])}), sorted({round(v, 3) for r in rooms for v in (r['minZ'], r['maxZ'])})
    for axis, at, lo_, hi_, s, group, open_ in runs:
        pt = (lambda a, o: (a, at + o)) if axis == 'x' else (lambda a, o: (at + o, a))
        bits = [lo_] + [c for c in cuts[0 if axis == 'x' else 1] if lo_ + .01 < c < hi_ - .01] + [hi_]; seg = []
        for a, b in zip(bits, bits[1:]):
            r = room_at(rooms, *pt((a + b) / 2, s * .35))
            if r is None: continue
            if seg and seg[-1][2] is r and abs(seg[-1][1] - a) < .02: seg[-1][1] = b
            else: seg.append([a, b, r])
        side = {('x', 1): 'back', ('x', -1): 'front', ('z', 1): 'left', ('z', -1): 'right'}[axis, s]; face = at + s * T
        for a, b, r in seg:
            # (where the room goes on past the end of a wall its corner sticks out, and otherwise a wall meets it)
            ends = []
            for e, q in ((a, -1), (b, 1)):
                r2 = room_at(rooms, *pt(e + q * .3, s * .3)); on = r2 is not None and (r2 is r or {r2['kind'], r['kind']} <= {'corridor', 'parlour'}); ends.append(e + q * T if on and not any(ax2 == axis and abs(at2 - at) < .01 and lo2 - .01 <= e + q * .3 <= hi2 + .01 for ax2, at2, lo2, hi2, *_ in runs) else e if on else e - q * T)
            a2, b2 = ends
            if b2 - a2 < .1: continue
            holes = [(x0, x1, h0, h1, k) for x0, x1, h0, h1, k in open_ if x0 > a2 - .05 and x1 < b2 + .05]
            out = [[(x0, y + h0), (x1, y + h0), (x1, y + h1), (x0, y + h1)] for x0, x1, h0, h1, _ in holes]; wet = r['kind'] in BATH
            deep = .26 if any(k[4] == 'window' for k in holes) else .2
            if wet:   # tiles to shoulder height (all the way up behind the kitchen's worktop), a thin line of brass over them
                hi = 2.16; R_tile = ('marble', 0xefece5)
                below = [[(p, min(q, y + hi)) for p, q in h] for h in out if h[0][1] < y + hi - .01]; above = [[(p, max(q, y + hi)) for p, q in h] for h in out if h[2][1] > y + hi + .01]
                fix = lambda hs, edge: [[(p, q + (.0008 if q < edge + .001 and edge < y + 1 else 0)) for p, q in h] for h in hs]
                # (an opening that crosses the line is cut in both)
                wall(R, side, face, a2, b2, y, y + hi, R_tile[1], R_tile[0], group=group, holes=[[(p, min(q, y + hi - .0005)) for p, q in h] for h in below], per=11, scale=.8)
                wall(R, side, face, a2, b2, y + hi, y + top, WHITE, 'plaster', group=group, holes=[[(p, max(q, y + hi + .0005)) for p, q in h] for h in above], per=9)
                for h in out: reveal_of(R, np.array([0, 0, 0]) + (np.array([0, 0, face]) if axis == 'x' else np.array([face, 0, 0])), np.array([1., 0, 0]) if axis == 'x' else np.array([0, 0, 1.]), h, -(np.array([0, 0, s]) if axis == 'x' else np.array([s, 0, 0])) * deep, WHITE, 'plaster', group)
                straight(R, side, face, a2, b2, y + hi, [(0, .012), (.012, .012), (.012, 0), (0, 0)], BRASS, 'gold', group=group) if not holes else None
            else:
                wall(R, side, face, a2, b2, y, y + top, PAINT, 'plaster', group=group, holes=out, depth=deep, reveal=(WHITE, 'plaster'), per=12)
                # skirting, broken at the doors, and a panel of raised lines in the rooms for company
                gaps = [a2] + [v for x0, x1, h0, h1, k in sorted(holes) if h0 < .1 for v in (x0 - .09, x1 + .09)] + [b2]
                for p, q in zip(gaps[::2], gaps[1::2]):
                    if q - p > .05: straight(R, side, face, p, q, y, [(0, .15), (.012, .15), (.02, .13), (.02, 0)], WHITE, 'gloss', group=group)
            straight(R, side, face, a2, b2, y + top - .12, [(0, .12), (.10, .12), (.10, .10), (.055, .055), (.03, .02), (.02, 0), (0, 0)], WHITE, 'plaster', group=group)
            for x0, x1, h0, h1, k in holes:
                if k == 'window': window(side, face, y, (x0 + x1) / 2, h0, h1, x1 - x0, group, curtains=r['kind'] not in WET)
                elif k in ('door', 'entrance'):   # a casing of walnut round the doorway
                    tt = H if axis == 'z' else 0
                    for e in (x0 - .045, x1 + .045): p = pt(e, s * (T + .014)); R.box(.09, h1 + .09, .03, p[0], y, p[1], WALNUT, 'wood', t=tt, group=group, longest=.9)
                    p = pt((x0 + x1) / 2, s * (T + .014)); R.box(x1 - x0, .09, .03, p[0], y + h1, p[1], WALNUT, 'wood', t=tt, group=group, longest=.9)
    # ---- floors and ceilings, a room at a time
    for r in rooms:
        x0, x1, z0, z1 = r['minX'], r['maxX'], r['minZ'], r['maxZ']; w, d = x1 - x0, z1 - z0; k = r['kind']; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; nest = k == 'ensuite'
        mat, col, sc = {'kitchen': ('slab', 0xcfc8bb, .8), 'bathroom': ('slab', 0xc9c4ba, .6), 'ensuite': ('slab', 0xc9c4ba, .6), 'bedroom': ('wood', 0xffffff, 1), 'study': ('wood', 0xffffff, 1)}.get(k, ('cream', FLOOR, 1))
        hole = [[(st['x0'] - x0, z1 - st['maxZ'] - .1), (st['x1'] - x0, z1 - st['maxZ'] - .1), (st['x1'] - x0, z1 - st['minZ']), (st['x0'] - x0, z1 - st['minZ'])]] if k == 'corridor' and x0 < st['x0'] and z0 < st['minZ'] else []
        R.flat('floor' if r['id'] == 'parlour' else f"floor {r['id']}", (x0, y + (.006 if nest else 0), z1), (w, 0, 0), (0, 0, -d), col, mat, group=g + 'floor', per=17 if k == 'parlour' else 13, scale=sc, uv0=(x0 / 2, -z1 / 2), holes=hole if y else (), **(dict(layer=PARQUET[0], bounce=PARQUET[1], uvmap=lambda q, a=x0, b=z1: (q + [a, -b]) / 1.6) if mat == 'wood' else {}))
        ct = y + top - (.14 if nest else 0); tray = min(w, d) > 3.5 and not hole and k not in ('bathroom',); m = .85; rh = .16
        th = [[(m, m), (w - m, m), (w - m, d - m), (m, d - m)]] if tray else []
        R.flat(f"ceiling {r['id']}", (x0, ct, z0), (w, 0, 0), (0, 0, d), WHITE, 'plaster', group=g + 'over', per=9, holes=th + ([[(a, d - b) for a, b in hole[0]]] if hole and not y else []))
        if tray:
            a, b, c, e = x0 + m, z0 + m, x1 - m, z1 - m; R.flat('tray', (a - .22, ct + rh, b - .22), (c - a + .44, 0, 0), (0, 0, e - b + .44), 0xf3ecdf, 'plaster', group=g + 'over', per=9)
            for o, u in (((a, ct, e), (0, 0, b - e)), ((c, ct, b), (0, 0, e - b)), ((a, ct, b), (c - a, 0, 0)), ((c, ct, e), (a - c, 0, 0))): R.flat('tray side', o, u, (0, .09, 0), WHITE, 'plaster', group=g + 'over', per=8)
            for px, pz, sx, sz in ((cx, b - .1, c - a, .06), (cx, e + .1, c - a, .06), (a - .1, cz, .06, e - b), (c + .1, cz, .06, e - b)): R.lamp('area', (px, ct + .03, pz), 5.0 * max(sx, sz), (1, .80, .56), (sx, sz), to=(px + (cx - px) * .25, ct + 2, pz + (cz - pz) * .25), when='lamp', spread=math.pi * .95)
        nx, nz = max(1, round((w - .8) / 2.1)), max(1, round((d - .8) / 2.1)); pow_ = {'kitchen': 62, 'bathroom': 46, 'ensuite': 46, 'corridor': 44}.get(k, 46)
        for i in range(nx):
            for j in range(nz):
                if tray and 0 < i < nx - 1 and 0 < j < nz - 1: continue
                px, pz = x0 + .5 + (w - 1.0) * ((i + .5) / nx if nx < 2 else i / (nx - 1)), z0 + .5 + (d - 1.0) * ((j + .5) / nz if nz < 2 else j / (nz - 1))
                if hole and st['x0'] - .2 < px < st['x1'] + .2 and pz < st['maxZ'] + .3: continue
                if room_at(rooms, px, pz) is not r: continue
                downlight(R, px, pz, ct, pow_, colour=(1, .84, .62), group=g + 'over', wide=1.9) if not y else downlight_up(R, px, pz, ct, pow_, g) if False else None
                if y: R.lamp('spot', (px, ct - .035, pz), pow_, (1, .84, .62), .05, to=(px, y, pz), spread=1.9, blend=.8); S.setdefault('dl', []).append((px, ct, pz))
for px, t_, pz in lay[1].get('dl', []):
    R.lathe([(.055, -.002), (.075, -.014), (.095, -.012), (.1, 0)], px, t_, pz, 0xe9e5da, 'gloss', n=14, group='up_over', longest=1); n = 12; a = np.linspace(0, 2 * math.pi, n + 1)
    tri = np.array([[[px, t_ - .004, pz], [px + .056 * math.cos(p), t_ - .004, pz + .056 * math.sin(p)], [px + .056 * math.cos(q), t_ - .004, pz + .056 * math.sin(q)]] for p, q in zip(a, a[1:])]).reshape(-1, 3); R.bins.setdefault('up_over glow', []).append((tri, np.tile([0, -1., 0], (len(tri), 1)), np.tile([1, .9, .74], (len(tri), 1))))
# ---- the thickness of the floor round the stairwell
x0, x1, z0, z1 = st['x0'], st['x1'], st['minZ'], st['maxZ'] + .1; lo = lay[0]['top']
for o, u in (((x0, lo, z1), (x1 - x0, 0, 0)),): R.flat('well', (x1, lo, z1), (x0 - x1, 0, 0), (0, UP - lo, 0), WHITE, 'plaster', group='well', per=10)
R.flat('well', (x0, lo, z1), (0, 0, z0 - z1), (0, UP - lo, 0), WHITE, 'plaster', group='well', per=10); R.flat('well', (x1, lo, z0), (0, 0, z1 - z0), (0, UP - lo, 0), WHITE, 'plaster', group='well', per=10)
# ---- the flight: marble treads on white risers, panes of glass on brass shoes, a walnut rail
n = st['risers']; rise, going, dz = UP / n, (x1 - x0) / (n - 1), st['maxZ'] - st['minZ']; zc = (st['minZ'] + st['maxZ']) / 2
for k in range(n - 1):
    x, h = x0 + (k + .5) * going, (k + 1) * rise; R.box(going + .004, h - .03, dz, x, 0, zc, WHITE, 'plaster', group='stairs', longest=.9, r=.002, skip=()); R.box(going + .03, .032, dz + .03, x - .012, h - .032, zc, 0xe9e4d8, 'cream', group='stairs', longest=.45)
    R.box(.022, .98, .022, x, h, st['maxZ'] - .05, BRASS, 'gold', group='stairs', longest=2) if k % 2 == 0 else None
a_, b_ = np.array([x0 - .05, rise * .6 + .98, st['maxZ'] - .05]), np.array([x1 + .1, UP + .98, st['maxZ'] - .05]); beam(R, a_, b_, .055, .05, WALNUT, 'wood', group='stairs', longest=.6)
for a, b in (((x0, UP, z1), (x1, UP, z1)), ((x0, UP, z0), (x0, UP, z1))):   # the rail upstairs, round the well
    a, b = np.array(a, float), np.array(b, float); m = max(2, round(np.linalg.norm(b - a) / .7))
    for i in range(m + 1): p = a + (b - a) * i / m; R.box(.022, .96, .022, p[0], UP, p[2], BRASS, 'gold', group='up_rail', longest=2)
    beam(R, a + [0, .98, 0], b + [0, .98, 0], .055, .05, WALNUT, 'wood', group='up_rail', longest=.6)
    R.bins.setdefault('up_rail glass', []).append((np.array([a + [0, .08, 0], b + [0, .08, 0], b + [0, .9, 0], a + [0, .08, 0], b + [0, .9, 0], a + [0, .9, 0]]), np.tile([0, 0, 1.], (6, 1)), np.ones((6, 3))))
R.lamp('spot', ((x0 + x1) / 2, UP + 2.9, zc), 90, (1, .84, .62), .06, to=((x0 + x1) / 2, 0, zc), spread=1.5, blend=.8)
# ---- the kitchen: units of sage green under white marble, oak inside the open shelves, a lit splashback
c = next(f for f in plan['fixtures'] if f['kind'] == 'counter'); cx, w, zb = c['x'], c['width'], back + T; GREEN = 0x7d8f7c; R.flat('splash', (cx - w / 2, .9, zb + .004), (w, 0, 0), (0, .545, 0), 0xf4f1ea, 'tiles', group='kitchen', per=12, layer=LAYER['plain']); x0 = cx - w / 2
R.box(w, .1, .5, cx, 0, zb + .25, DARK, 'plastic', group='kitchen'); R.box(w, .76, .58, cx, .1, zb + .29, GREEN, 'paint', group='kitchen', longest=.6); [R.box(.004, .54, .006, cx - w / 2 + i * .1, .9, zb + .006, 0xd9d4c8, 'paint', group='kitchen', longest=.6) for i in range(0)]; R.box(w + .03, .035, .64, cx, .865, zb + .32, 0xefebe2, 'marble', group='kitchen', longest=.3)
m = 8
for i in range(m):
    x = x0 + (i + .5) * w / m
    if i in (2, 5):
        for h, t_ in ((.115, .24), (.365, .24), (.615, .235)): R.box(w / m - .012, t_, .02, x, h, zb + .59, GREEN, 'paint', group='kitchen', longest=.4); R.box(.16, .012, .02, x, h + t_ - .05, zb + .612, BRASS, 'gold', group='kitchen')
    else: R.box(w / m - .012, .735, .02, x, .115, zb + .59, GREEN, 'paint', group='kitchen', longest=.4); R.box(.012, .2, .02, x + (-1 if i % 2 else 1) * (w / m / 2 - .06), .58, zb + .612, BRASS, 'gold', group='kitchen')
sx = next(f for f in plan['fixtures'] if f['kind'] == 'sink')['x'] + .95; R.box(.62, .012, .42, sx, .9, zb + .33, 0x6b6f72, 'steel', group='kitchen'); R.box(.54, .004, .34, sx, .9125, zb + .33, 0x2d2f30, 'steel', group='kitchen')
R.lathe([(.022, 0), (.02, .03), (.011, .04), (.011, .30)], sx, .9, zb + .1, BRASS, 'gold', n=12, group='kitchen'); beam(R, (sx, 1.2, zb + .1), (sx, 1.19, zb + .3), .02, .02, BRASS, 'gold', group='kitchen')
for s in (-1, 1):   # cupboards either side of the window
    ww = (w - 2.5) / 2; x = cx + s * (1.25 + ww / 2); R.box(ww, .78, .34, x, 1.44, zb + .17, GREEN, 'paint', group='kitchen', longest=.5); k = max(1, round(ww / .55))
    for i in range(k): p = x - ww / 2 + (i + .5) * ww / k; R.box(ww / k - .01, .77, .018, p, 1.445, zb + .35, GREEN, 'paint', group='kitchen', longest=.4); R.box(.012, .16, .02, p + .14 * s * -1, 1.5, zb + .368, BRASS, 'gold', group='kitchen')
    R.lamp('area', (x, 1.43, zb + .2), 7, (1, .84, .62), (ww, .03), to=(x, 0, zb + .15), when='both', spread=math.pi * .8)
for i, (x, hh, r, col) in enumerate(((cx - 1.9, .24, .075, 0xd8d0c0), (cx - 1.72, .17, .06, 0x8c4a2c), (cx + 1.95, .2, .065, 0x3e4a52))): R.lathe([(.0, 0), (r * .8, 0), (r, .03), (r, hh * .75), (r * .7, hh), (r * .6, hh)], x, .9, zb + .2, col, 'gloss', n=16, group='kitchen', longest=.3)
# ---- basins on walnut, a mirror with a lit edge over each
for S in lay:
    for f in S['plan']['fixtures']:
        if f['kind'] != 'basin': continue
        fx, fz = f['face']['x'], f['face']['z']; t = math.atan2(fx, fz); g = S['g'] + 'inside'; y = S['y']; base = np.array([f['x'] - fx * f['depth' if fz else 'width'] / 2 * (1 if not fx else 1.0), y, f['z'] - fz * f['depth'] / 2]); out = np.array([fx, 0, fz])
        q = base + out * .23; R.box(.9, .30, .44, q[0], y + .48, q[2], WALNUT, 'wood', t=t, group=g, longest=.5); R.box(.94, .03, .47, q[0], y + .78, q[2], 0xefebe2, 'marble', t=t, group=g, longest=.4); R.lathe([(0, .0), (.13, .0), (.2, .10), (.205, .12), (.19, .12), (.12, .025), (0, .02)], q[0], y + .81, q[2], 0xf7f6f2, 'gloss', n=24, group=g)
        q = base + out * .05; R.lathe([(.018, 0), (.01, .02), (.01, .26)], q[0], y + .81, q[2], BRASS, 'gold', n=10, group=g); beam(R, q + [0, .26 + .81, 0], q + [0, .25 + .81, 0] + out * .14, .018, .018, BRASS, 'gold', group=g)
        q = base + out * .02; R.box(.84, .9, .02, q[0], y + 1.2, q[2], 0xd9dfe2, 'chrome', t=t, group=g, longest=.5); R.box(.88, .94, .012, q[0], y + 1.18, q[2], BRASS, 'gold', t=t, group=g, longest=2); R.lamp('area', tuple(base + out * .16 + [0, 2.16, 0]), 10, (1, .88, .72), (.8, .05), to=tuple(base + out * .5 + [0, 0, 0]), when='lamp', spread=math.pi * .8)
# ---- the sun, from the front and the right
R.lamp('sun', (0, 20, 0), 4.2, (1, .87, .68), .012, to=(-7.5, 20 - 9.5, -8.5), when='day')
json.dump(GLASS, open('/tmp/duplex-glass.json', 'w'))
if __name__ == '__main__': R.finish(lamp_level=.62, day_level=.85)
