"""arch.py : what rooms are built of: walls with openings in them, pointed and round arches, coffers, a dome"""
import math, numpy as np
from stage import lin, MATTER, LAYER

def pointed(w, spring, top, n=9, x=0, foot=0):
    """The outline of a pointed opening `w` wide, its sides straight to `spring`, its point at `top`"""
    a, b = w / 2, top - spring; r = (a * a + b * b) / (2 * a); e = math.asin(min(1, b / r)); c = a - r
    right = [(x + c + r * math.cos(t), spring + r * math.sin(t)) for t in np.linspace(0, e, n)]
    return [(x - a, foot), (x + a, foot)] + right + [(2 * x - p, q) for p, q in right[::-1][1:]]
def rounded(w, spring, n=16, x=0, foot=0, rise=None):
    a = w / 2; b = a if rise is None else rise
    return [(x - a, foot), (x + a, foot)] + [(x + a * math.cos(t), spring + b * math.sin(t)) for t in np.linspace(0, math.pi, n)]
def square(w, lo, hi, x=0): return [(x - w / 2, lo), (x + w / 2, lo), (x + w / 2, hi), (x - w / 2, hi)]

SIDES = {'left': ((0, 0, -1), 0, 1), 'right': ((0, 0, 1), 0, -1), 'back': ((1, 0, 0), 2, 1), 'front': ((-1, 0, 0), 2, -1)}
def wall(R, side, at, a, b, lo, hi, colour, matter, holes=(), group='walls', depth=0, reveal=None, per=12, name=None, scale=1, **k):
    """A wall facing into the room: `side`, its place `at` across it, from `a` to `b` along it, from `lo` to `hi` up. Openings in metres
    along and up; `depth` is how far back their sides go (positive: away from the room)"""
    u, ax, s = SIDES[side]; u = np.array(u, float); g = u.sum(); start = a if g > 0 else b
    org = np.zeros(3); org[ax] = at; org[2 - ax] = start; org[1] = lo
    H = [[((p - start) * g, q - lo) for p, q in h] for h in holes]
    R.flat(name or f'{side} wall {lo}', org, u * (b - a), (0, hi - lo, 0), colour, matter, group=group, holes=H, per=per, scale=scale, uv0=(start * g / 2.1, lo / MATTER[matter][1] / scale), **k)
    if depth:
        n = np.zeros(3); n[ax] = s; c, m = reveal or (colour, matter)
        for h in H: reveal_of(R, org, u, h, -n * depth, c, m, group, closed=True)

def reveal_of(R, org, u, h, back, colour, matter, group, closed=True, crease=.5):
    """The thickness of a wall round an opening"""
    p = np.array(h + ([h[0]] if closed else []), float); P3 = org + p[:, :1] * u + p[:, 1:] * np.array([0, 1, 0])
    run = [0]
    for i in range(1, len(p) - 1):
        a, b = p[i] - p[i - 1], p[i + 1] - p[i]; 
        if np.dot(a, b) / max(1e-9, np.linalg.norm(a) * np.linalg.norm(b)) < math.cos(crease): run.append(i)
    run.append(len(p) - 1)
    for i, j in zip(run, run[1:]):
        q = P3[i:j + 1]; rows = np.stack([q, q + np.asarray(back) * .5, q + np.asarray(back)])
        R.sheet(rows, colour, matter, group=group, flip=_facing(rows, org + np.mean(p[:-1], 0)[0] * u + [0, np.mean(p[:-1], 0)[1], 0]), longest=.6)

def _facing(rows, to):
    a, b, c = rows[0][0], rows[0][1], rows[1][0]; n = np.cross(b - a, c - a); return np.dot(n, np.asarray(to) - a) < 0

def arcade(R, x, z0, z1, lo, hi, holes, thick, colour, matter, group='over', per=12, trim=None):
    """A wall of arches standing in the room along z, seen from both sides"""
    for side, s in (('left', 1), ('right', -1)): wall(R, side, x + s * thick / 2, z0, z1, lo, hi, colour, matter, holes=holes, group=group, per=per, name=f'arcade {x} {s}')
    for h in holes:
        p = np.array(h, float); keep = p[np.r_[1:len(p), 0]]
        rows = np.stack([np.stack([np.full(len(keep), x + d * thick / 2), keep[:, 1], keep[:, 0]], 1) for d in (-1, 0, 1)]); mid = [x, lo, p[:, 0].mean()]
        R.sheet(rows, *(trim or (colour, matter)), group=group, flip=_facing(rows, mid), longest=.3)

def moulding(R, path, profile, colour, matter, group='pieces', longest=.5, flip=False):
    """A profile [(out, up)] along a path of points at the wall ((x, y, z), (outward x, z))"""
    rows = [[np.array(p) + np.array([o * d[0], h, o * d[1]]) for p, d in path] for o, h in profile]
    R.sheet(rows, colour, matter, group=group, flip=flip, longest=longest)

def straight(R, side, at, a, b, y, profile, colour, matter, group='pieces', longest=1.4):
    """A moulding along a wall: `profile` [(out from the wall, up)], from the top down or the foot up"""
    u, ax, s = SIDES[side]
    def P(t, o, h): q = np.zeros(3); q[ax] = at + s * o; q[2 - ax] = t; q[1] = y + h; return q
    # (creased where the profile turns: each face its own sheet)
    for (o0, h0), (o1, h1) in zip(profile, profile[1:]):
        rows = np.array([[P(a, o0, h0), P(b, o0, h0)], [P(a, o1, h1), P(b, o1, h1)]]); mid = np.zeros(3); mid[ax] = at + s * 3; mid[2 - ax] = (a + b) / 2; mid[1] = y + (h0 + h1) / 2 + (5 if h1 == h0 and h0 >= max(h for _, h in profile) - 1e-6 else -5 if h1 == h0 else 0)
        R.sheet(rows, colour, matter, group=group, flip=_facing(rows, mid), longest=longest)

def beams(R, xs, zs, x0, x1, z0, z1, top, drop, wide, colour, matter, group='over'):
    """A ceiling's beams: coffers between them"""
    for x in xs: R.box(wide, drop, z1 - z0, x, top - drop, (z0 + z1) / 2, colour, matter, group=group, skip=((1, 1),), longest=.6)
    for z in zs: R.box(x1 - x0, drop * .92, wide * .92, (x0 + x1) / 2, top - drop * .92, z, colour, matter, group=group, skip=((1, 1),), longest=.6)

def frame(R, side, at, outline, grow, mid, group, colour=0xe6e1d6, edge=0xc99a3e, out=.05, edge_matter='gold', matter='plaster'):
    """A raised frame round an opening: `grow` how much wider and higher its outer edge is, `mid` the point it grows from (along, up)"""
    u, ax, s = SIDES[side]; o = np.array(outline, float); c = np.array(mid, float); outer = c + (o - c) * np.array(grow); half = o + (outer - o) * .7; k = np.r_[1:len(o), 0]
    def P(q, d): r = np.zeros((len(k), 3)); r[:, ax] = at + s * d; r[:, 2 - ax] = q[k, 0]; r[:, 1] = q[k, 1]; return r
    centre = lambda d: P(np.tile(c, (len(o), 1)), d)[0]
    for A, da, B, db, col, m, to in ((o, 0, o, out, colour, matter, centre(out / 2)), (o, out, half, out, colour, matter, centre(9)), (half, out, outer, out * .6, edge, edge_matter, centre(9)), (outer, out * .6, outer, 0, colour, matter, None)):
        rows = np.stack([P(A, da), P(B, db)]); f = _facing(rows, to if to is not None else centre(out / 2)); R.sheet(rows, col, m, group=group, flip=f if to is not None else not f, longest=.8)

def beam(R, a, b, wide, deep, colour, matter, group='over', up=(0, 1, 0), longest=.6):
    """A timber from a to b, `wide` across and `deep` along `up`"""
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L; s = np.cross(d, up); s /= np.linalg.norm(s); t = np.cross(s, d); M = np.stack([d, t, s], 1); P, N = [], []
    for ax in range(3):
        for g in (-1, 1):
            u, v = [(1, 2), (2, 0), (0, 1)][ax]; n = np.zeros(3); n[ax] = g; h = np.array([L, deep, wide]) / 2; q = []
            for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)): p = np.zeros(3); p[ax] = g * h[ax]; p[u] = su * h[u]; p[v] = sv * h[v]; q.append(p)
            if g < 0: q = q[::-1]
            P += [q[0], q[1], q[2], q[0], q[2], q[3]]; N += [n] * 6
    P, N = np.array(P), np.array(N); uv = R.wrap(P.reshape(-1, 3, 3), None, None, MATTER[matter][1]).reshape(-1, 2) + [a[0] * .37 + a[2] * .71, a[1] * .5 + a[2] * .2]
    R.add(P @ M.T + (a + b) / 2, N @ M.T, lin(colour), matter, uv=uv, group=group, longest=longest)

def curved(R, pts, wide, deep, colour, matter, group='over', inward=(0, 0, 0)):
    """A bent timber through points, one short piece after another"""
    for a, b in zip(pts, pts[1:]): beam(R, a, np.array(b) + (np.array(b) - np.array(a)) * .04, wide, deep, colour, matter, group=group, up=(0, 1, 0) if abs(b[1] - a[1]) < 3 * np.hypot(b[0] - a[0], b[2] - a[2]) else (1, 0, 0), longest=.8)
