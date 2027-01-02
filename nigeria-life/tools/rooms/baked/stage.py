"""stage.py : a room put together out of pieces, photographs and free models, and lit by Blender's Cycles the way light falls
in a real one (from the sky through its windows, from its lamps, and back from every wall). What comes out for the game is one file of
triangles with the light of the day and of the lamps in them, one picture of the same for floor, walls and ceiling, and what a polished
thing in the middle of the room would mirror. Nothing of this is worked out on the phone.

  RAW_KIT=dir node ../halls.mjs /tmp/x     (and rooms, places, venues: the pieces as they were shaped, without their shade)
  python room_<name>.py                    (bpy, numpy, pillow, opencv-python-headless; paths by the environment: see below)

Lengths are metres, as in the game: x to the right, y up, z towards the door; turns are about y."""
import math, os, sys, json
import bpy  # (first: it brings mathutils)
import numpy as np, cv2

KIT = os.environ.get('KIT', '/home/claude/bake/kit')
OUT = os.environ.get('OUT', '/home/claude/bake/out')
DRAFT = os.environ.get('DRAFT') == '1'
LIMIT = 4.0          # the brightest light kept: kept as the root of its share of this
GREY = 0.5           # a surface's picture is kept as its share of its own mean colour, halved

# ---------------------------------------------------------------- what things are made of
# name: (layer of the surfaces' picture, metres of it from edge to edge, polish 0..1, metal, how blurred its reflections are 0..1)
SURFACES = ['plain', 'veneer', 'deck', 'boards', 'marble', 'cream', 'black', 'terrazzo', 'pile', 'weave', 'jacquard', 'leather', 'zellige', 'plaster', 'slab', 'leaves']
LAYER = {n: i for i, n in enumerate(SURFACES)}
MATTER = {
    'paint': ('plain', 1.0, .12, 0, .8), 'plaster': ('plaster', 2.4, 0, 0, 1), 'wood': ('veneer', 1.1, .45, 0, .45), 'oldwood': ('veneer', 1.1, .18, 0, .8), 'deck': ('deck', 2.0, .25, 0, .7), 'boards': ('boards', 2.2, .12, 0, .8),
    'marble': ('marble', 2.2, .9, 0, .12), 'cream': ('cream', 2.0, .9, 0, .14), 'black': ('black', 1.6, 1, 0, .1), 'terrazzo': ('terrazzo', 1.6, .75, 0, .2), 'slab': ('slab', 2.4, .9, 0, .1), 'pile': ('pile', .8, 0, 0, 1), 'cloth': ('weave', .35, 0, 0, 1),
    'velvet': ('pile', .5, .06, 0, .9), 'jacquard': ('jacquard', 1.1, .1, 0, .7), 'leather': ('leather', .6, .35, 0, .6), 'tiles': ('zellige', .62, .7, 0, .25), 'leaf': ('leaves', .7, .2, 0, .7),
    'gold': ('plain', 1.0, 1, 1, .28), 'steel': ('plain', 1.0, 1, 1, .35), 'chrome': ('plain', 1.0, 1, 1, .08), 'gloss': ('plain', 1.0, .8, 0, .15), 'plastic': ('plain', 1.0, .4, 0, .5),
}

def lin(c):
    if isinstance(c, int): c = [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]
    c = np.asarray(c, float)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def turn(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rot(rx=0, ry=0, rz=0):
    (a, b), (c, d), (e, f) = [(math.cos(t), math.sin(t)) for t in (rx, ry, rz)]
    return turn(ry) @ np.array([[1, 0, 0], [0, a, -b], [0, b, a]]) @ np.array([[e, -f, 0], [f, e, 0], [0, 0, 1]])

_kit = {}
def kit(name):
    """A shaped piece: [(kind, corners, normals, colours, shape numbers)]"""
    if name not in _kit:
        got = []
        for kind in ('plain', 'metal', 'glass', 'mirror', 'glow'):
            f = f'{KIT}/{name}.bin' if kind == 'plain' else f'{KIT}/{name}|{kind}.bin'
            if os.path.exists(f):
                a = np.fromfile(f, np.float32).reshape(-1, 10).astype(float)
                got.append((kind, a[:, :3], a[:, 3:6], a[:, 6:9], a[:, 9].astype(int)))
        if not got: raise KeyError(name)
        _kit[name] = got
    return _kit[name]

def guess(kind, c):
    """What a painted shape is of, by its colour"""
    import colorsys
    if kind in ('metal', 'mirror'):
        h, l, s = colorsys.rgb_to_hls(*srgb(c))
        return 'chrome' if kind == 'mirror' else 'gold' if .06 < h < .17 and s > .3 else 'steel'
    h, l, s = colorsys.rgb_to_hls(*srgb(c))
    if .02 < h < .12 and s > .22 and l < .62: return 'wood'
    if .2 < h < .45 and s > .3: return 'paint'
    return 'paint'

def split(P, *more, longest=.5):
    """Cuts long triangles up, so that the light can change along them"""
    for _ in range(9):
        e = [np.linalg.norm(P[:, (i + 1) % 3] - P[:, i], axis=1) for i in range(3)]
        E = np.stack(e, 1); big = E.max(1) > longest
        if not big.any(): break
        k = E.argmax(1)
        keep = ~big; idx = np.where(big)[0]; k = k[idx]
        def parts(A):
            T = A[idx]; r = np.arange(len(idx))
            a, b, c = T[r, k], T[r, (k + 1) % 3], T[r, (k + 2) % 3]; m = (a + b) / 2
            return np.concatenate([A[keep], np.stack([a, m, c], 1), np.stack([m, b, c], 1)])
        P, more = parts(P), [parts(A) for A in more]
    return (P, *more)

class Room:
    def __init__(self, key, width, length, height, probe=(0, 1.7, 0)):
        self.key, self.w, self.l, self.h, self.probe = key, width, length, height, probe
        self.soups, self.flats, self.lights, self.extra = [], [], [], []   # pieces, lightmapped sheets, lamps, other models for the light only
        self.bins = {}
        self.skins, self.pictures = [], {}   # its own pictures, after the shared ones

    # ---- pieces
    def add(self, P, N, tint, matter, uv=None, shapes=None, group='pieces', longest=.5, layer=None, scale=1, bounce=None):
        """Corners (n x 3, three to a triangle) already in the room's own place"""
        P, N = np.asarray(P, float).reshape(-1, 3, 3), np.asarray(N, float).reshape(-1, 3, 3)
        n = len(P)
        tint = np.broadcast_to(np.asarray(tint, float), (n, 3, 3)).copy() if np.ndim(tint) < 3 else np.asarray(tint, float)
        lay, metres, gloss, metal, blur = MATTER[matter]
        L = LAYER[lay] if layer is None else layer
        if uv is None: uv = self.wrap(P, N, shapes, metres * scale)
        uv = np.asarray(uv, float).reshape(-1, 3, 2)
        P, N, tint, uv = split(P, N, tint, uv, longest=longest)
        self.soups.append(dict(P=P, N=N, T=tint, UV=uv, M=np.broadcast_to([L, gloss, metal, blur], (len(P), 3, 4)).astype(float), B=tint if bounce is None else np.broadcast_to(np.asarray(bounce, float), tint.shape), group=group))

    def wrap(self, P, N, shapes, metres):
        """Lays a picture on shapes from their three sides, its grain along the longest of each"""
        n = len(P); shapes = np.zeros(n, int) if shapes is None else np.asarray(shapes)[::3] if len(shapes) == n * 3 else np.asarray(shapes)
        order = np.argsort(shapes, kind='stable'); S = shapes[order]; starts = np.r_[0, np.where(np.diff(S))[0] + 1]; ids = np.repeat(np.arange(len(starts)), np.diff(np.r_[starts, n]))
        lo = np.minimum.reduceat(P[order].min(1), starts); hi = np.maximum.reduceat(P[order].max(1), starts)
        rank = np.argsort(-(hi - lo), axis=1, kind='stable')
        longest = np.empty(n, int); longest[order] = rank[ids, 0]; where = np.empty(n, int); where[order] = ids
        F = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); ax = np.abs(F).argmax(1)
        a = np.where(ax == longest, (longest + 1) % 3, longest); b = 3 - a - ax
        r = np.arange(n); off = (np.modf(np.sin(where * 12.9898 + 4.1) * 43758.5453)[0] + 1) % 1; off2 = (np.modf(np.sin(where * 78.233 + 1.7) * 12543.123)[0] + 1) % 1
        return np.stack([P[r, :, a] / metres + off[:, None], P[r, :, b] / metres + off2[:, None]], -1)

    def put(self, name, x, z, t=0, y=0, size=1, group='pieces', of=None, tint=None, longest=.5, lift=1, unlit=False):
        """A shaped piece. `of`: {colour or kind: matter}, or a function (kind, colour) -> matter or (matter, tint)"""
        s = np.array([size] * 3 if np.ndim(size) == 0 else size, float); R = turn(t)
        for kind, P, N, C, sh in kit(name):
            p = (P * s); w = p @ R.T + [x, y, z]; nn = N / s; nn = nn / np.maximum(1e-9, np.linalg.norm(nn, axis=1, keepdims=True)); nn = nn @ R.T
            if kind == 'glow' and unlit: continue
            if kind in ('glass', 'glow'):
                self.bins.setdefault(('over ' if group == 'over' else '') + kind, []).append((w, nn, C)); continue
            # (by shape: each has one colour)
            keys = np.round(srgb(C[::3]) * 255).astype(int); code = (keys[:, 0] << 16) | (keys[:, 1] << 8) | keys[:, 2]
            for c in np.unique(code):
                pick = np.repeat(code == c, 3); m = None; col = lin(int(c))
                if callable(of): m = of(kind, int(c))
                elif of: m = of.get(int(c), of.get(kind))
                if m is None: m = guess(kind, col)
                if isinstance(m, tuple): m, col = m[0], lin(m[1])
                uv = self.wrap(p[pick].reshape(-1, 3, 3), None, sh[pick], MATTER[m][1]).reshape(-1, 2)
                self.add(w[pick], nn[pick], col * lift, m, uv=uv, group=group, longest=longest)

    def puts(self, rows, **k):
        for r in rows: self.put(*r, **k)

    def skin(self, path, made=False):
        """A picture of this room's own: its layer and its mean colour. `made`: drawn for this (pictures.py), not a model's photograph"""
        from models import skin
        if path not in self.pictures:
            if made: a = cv2.imread(path)[:, :, ::-1]; m = lin(a.astype(float) / 255).mean((0, 1)) / GREY
            else: a, m = skin(path)
            self.pictures[path] = (len(SURFACES) + len(self.skins), m); self.skins.append(a)
        return self.pictures[path]

    def model(self, name, x, z, t=0, y=0, size=1, group='pieces', of='paint', tint=None, longest=.6, height=None, only=None, flat=None):
        """A ready-made model by its middle and foot. `of`: its matter, or {its material's name: matter}; `tint` colours it over"""
        from models import load
        parts, pics, lo, hi = load(name); c = (lo + hi) / 2; s = np.array([1, 1, 1]) * (size if height is None else height / (hi[1] - lo[1])); R = turn(t)
        for p in parts:
            if only and not only(p['name']): continue
            m = of if isinstance(of, str) else of.get(p['name'], of.get('', 'paint'))
            if m == 'glow': self.bins.setdefault(('over ' if group == 'over' else '') + 'glow', []).append(((p['P'] - [c[0], lo[1], c[2]]) * s @ R.T + [x, y, z], p['N'] @ R.T, np.tile([1, .82, .55], (len(p['P']), 1)))); continue
            if m == 'glass': self.bins.setdefault(('over ' if group == 'over' else '') + 'glass', []).append(((p['P'] - [c[0], lo[1], c[2]]) * s @ R.T + [x, y, z], p['N'] @ R.T, np.ones((len(p['P']), 3)))); continue
            col = lin(p['colour'][:3]) * 0 + np.array(p['colour'][:3]) if tint is None else lin(tint); layer = mean = None
            if p['i'] in pics and not (flat and p['name'] in flat): layer, mean = self.skin(pics[p['i']])
            self.add((p['P'] - [c[0], lo[1], c[2]]) * s @ R.T + [x, y, z], p['N'] @ R.T, col, m, uv=p['UV'] if layer is not None else None, group=group, longest=longest, layer=layer, bounce=None if mean is None else col * mean)

    def box(self, w, h, d, x, y, z, colour, matter, t=0, group='pieces', r=.006, longest=.5, scale=1, skip=()):
        """A box by its middle and its foot, its edges eased"""
        q = []
        for ax in range(3):
            for s in (-1, 1):
                if (ax, s) in skip: continue
                u, v = [(1, 2), (2, 0), (0, 1)][ax]; n = np.zeros(3); n[ax] = s
                a = [np.zeros(3) for _ in range(4)]; dims = [w, h, d]
                for i, (su, sv) in enumerate([(-1, -1), (1, -1), (1, 1), (-1, 1)]): a[i][ax] = s * dims[ax] / 2; a[i][u] = su * dims[u] / 2; a[i][v] = sv * dims[v] / 2
                if s < 0: a = a[::-1]
                q.append((np.array([a[0], a[1], a[2], a[0], a[2], a[3]]), np.tile(n, (6, 1))))
        P = np.concatenate([p for p, _ in q]); N = np.concatenate([n for _, n in q])
        uv = self.wrap(P.reshape(-1, 3, 3), None, None, MATTER[matter][1] * scale).reshape(-1, 2) + [x * .37 + z * .71, y * .53 + z * .19]
        R = turn(t); self.add(P @ R.T + [x, y + h / 2, z], N @ R.T, lin(colour), matter, uv=uv, group=group, longest=longest)

    def lathe(self, pts, x, y, z, colour, matter, n=24, group='pieces', arc=2 * math.pi, start=0, longest=.5, inward=False):
        """A line turned about a post: (radius, height) from the foot up"""
        pts = np.array(pts, float); A = start + np.linspace(0, arc, n + 1); q, m = [], []
        d = np.gradient(pts, axis=0); nr = np.stack([d[:, 1], -d[:, 0]], 1); nr /= np.maximum(1e-9, np.linalg.norm(nr, axis=1, keepdims=True))
        at = lambda i, a: np.array([pts[i, 0] * math.sin(a), pts[i, 1], pts[i, 0] * math.cos(a)]); no = lambda i, a: np.array([nr[i, 0] * math.sin(a), nr[i, 1], nr[i, 0] * math.cos(a)])
        for i in range(len(pts) - 1):
            for j in range(n):
                c = [(i, A[j]), (i, A[j + 1]), (i + 1, A[j + 1]), (i + 1, A[j])]
                if inward: c = c[::-1]
                P, N = [at(*k) for k in c], [no(*k) * (-1 if inward else 1) for k in c]
                for t3 in ((0, 1, 2), (0, 2, 3)):
                    tri = [P[k] for k in t3]
                    if np.linalg.norm(np.cross(tri[1] - tri[0], tri[2] - tri[0])) < 1e-9: continue
                    q += tri; m += [N[k] for k in t3]
        self.add(np.array(q) + [x, y, z], np.array(m), lin(colour), matter, group=group, longest=longest)

    def sheet(self, rows, colour, matter, group='pieces', uv=None, flip=False, longest=.5, scale=1, layer=None, bounce=None):
        """A sheet through rows of points (m x n x 3)"""
        G = np.asarray(rows, float); m, n = G.shape[:2]
        du = np.gradient(G, axis=1); dv = np.gradient(G, axis=0); N = np.cross(du, dv); N /= np.maximum(1e-9, np.linalg.norm(N, axis=2, keepdims=True))
        if flip: N = -N
        if uv is None:
            u = np.cumsum(np.r_[0, np.linalg.norm(np.diff(G[m // 2], axis=0), axis=1)]); v = np.cumsum(np.r_[0, np.linalg.norm(np.diff(G[:, n // 2], axis=0), axis=1)])
            uv = np.stack(np.meshgrid(u, v), -1) / (MATTER[matter][1] * scale)
        uv = np.asarray(uv); i, j = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing='ij'); i, j = i.ravel(), j.ravel()
        c = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
        t3 = [(0, 1, 2), (0, 2, 3)] if not flip else [(0, 2, 1), (0, 3, 2)]
        g = lambda A: np.concatenate([np.stack([A[c[k]] for k in t], 1) for t in t3])
        self.add(g(G), g(N), lin(colour), matter, uv=g(uv), group=group, longest=longest, layer=layer, bounce=bounce)

    # ---- floors, walls, ceilings: a light of their own, in a picture
    def flat(self, name, origin, u, v, colour, matter, group='floor', holes=(), per=14, scale=1, outline=None, uv0=(0, 0), on=None, lift=0, layer=None, uvmap=None, bounce=None):
        """A flat sheet: `origin` a corner, `u` and `v` its sides (its face where u x v points). `holes`: outlines in metres along u and v.
        `per`: dots of light to a metre. `on`: lies on another (a rug), and takes its light from it"""
        from mathutils.geometry import tessellate_polygon
        from mathutils import Vector
        o, u, v = [np.asarray(a, float) for a in (origin, u, v)]; W, H = np.linalg.norm(u), np.linalg.norm(v); eu, ev = u / W, v / H; n = np.cross(eu, ev)
        out = outline or [(0, 0), (W, 0), (W, H), (0, H)]
        polys = [[Vector((a, b, 0)) for a, b in out]] + [[Vector((a, b, 0)) for a, b in h] for h in holes]
        pts = np.array([p[:2] for poly in polys for p in poly]); tri = np.array(tessellate_polygon(polys)); T = pts[tri]
        cr = (T[:, 1, 0] - T[:, 0, 0]) * (T[:, 2, 1] - T[:, 0, 1]) - (T[:, 1, 1] - T[:, 0, 1]) * (T[:, 2, 0] - T[:, 0, 0]); T[cr < 0] = T[cr < 0][:, ::-1]
        lay, metres, gloss, metal, blur = MATTER[matter]
        uv = T / (metres * scale) + np.asarray(uv0) if uvmap is None else uvmap(T)
        self.flats.append(dict(name=name, o=o + n * lift, eu=eu, ev=ev, W=W, H=H, n=n, T=T, uv=uv, tint=lin(colour), bounce=lin(colour) if bounce is None else np.asarray(bounce, float), M=[LAYER[lay] if layer is None else layer, gloss, metal, blur], group=group, per=per, on=on))

    # ---- light
    def lamp(self, kind, at, power, colour=(1, 1, 1), size=.1, to=None, when='lamp', spread=None, blend=.4, length=None):
        self.lights.append(dict(kind=kind, at=at, power=power, colour=colour, size=size, to=to, when=when, spread=spread, blend=blend, length=length))

    def glow_sheet(self, origin, u, v, colour, strength, when='day'):
        """A sheet that gives light and is not in the game (a window's sky)"""
        o, u, v = [np.asarray(a, float) for a in (origin, u, v)]
        self.extra.append(dict(P=np.array([o, o + u, o + u + v, o, o + u + v, o + v]), colour=colour, strength=strength, when=when))

    def finish(self, **k):
        from light import bake, again
        (again if os.environ.get('AGAIN') else bake)(self, **k)
