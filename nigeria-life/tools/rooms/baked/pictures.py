"""pictures.py : pictures of a room's own, drawn here: a prayer carpet, the inside of a dome, a turned ceiling. Kept as the surfaces are (surfaces.py)"""
import math, numpy as np, cv2
from stage import lin, srgb, GREY
from surfaces import noise
L = lambda c: [float(v) for v in lin(c)]
class Pen:
    def __init__(s, w, h, ground, over=3): s.k = over; s.w, s.h = w, h; s.a = np.empty((h * over, w * over, 3), np.float32); s.a[:] = L(ground)
    def poly(s, pts, c): cv2.fillPoly(s.a, [np.round(np.asarray(pts, float) * s.k * 16).astype(np.int32)], L(c), cv2.LINE_AA, 4)
    def line(s, pts, c, t, closed=False): cv2.polylines(s.a, [np.round(np.asarray(pts, float) * s.k * 16).astype(np.int32)], closed, L(c), max(1, int(round(t * s.k))), cv2.LINE_AA, 4)
    def box(s, x0, y0, x1, y1, c): s.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], c)
    def dot(s, x, y, r, c, r2=None): cv2.ellipse(s.a, (int(x * s.k * 16), int(y * s.k * 16)), (int(r * s.k * 16), int((r2 or r) * s.k * 16)), 0, 0, 360, L(c), -1, cv2.LINE_AA, 4)
    def done(s): return cv2.resize(s.a, (s.w, s.h), interpolation=cv2.INTER_AREA)
def save(path, a): cv2.imwrite(path, np.round(srgb(np.clip(a * GREY, 0, 1)) * 255).astype(np.uint8)[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 84])
def petal(cx, cy, a, l, w, n=9):
    t = np.linspace(0, 1, n); q = np.r_[np.c_[t * l, np.sin(t * math.pi) * w / 2], np.c_[t[::-1] * l, -np.sin(t[::-1] * math.pi) * w / 2]]; c, s = math.cos(a), math.sin(a); return q @ [[c, s], [-s, c]] + [cx, cy]

def prayer_carpet(path):
    """One worshipper's place, 0.75 m by 1.4 m: woven, so its lines are soft and its colours deep"""
    N = 512; p = Pen(N, N, 0x143b2c); red, gold, cream, deep = 0x5e1a1c, 0xa8854a, 0xcdbb92, 0x0c2a20; sy = .75 / 1.4    # (a metre is longer across than along)
    p.box(0, 0, 26, N, red); p.box(N - 26, 0, N, N, red); p.box(0, 0, N, 74, red)
    for x in (27, N - 27): p.line([(x, 74), (x, N)], gold, 3)
    p.line([(0, 74), (N, 74)], gold, 3); p.line([(0, 4), (N, 4)], cream, 4); p.line([(0, 62), (N, 62)], gold, 1.4); p.line([(0, 14), (N, 14)], gold, 1.4)
    for i in range(8):
        x = (i + .5) * 64; p.poly([(x, 20), (x + 20, 38), (x, 56), (x - 20, 38)], gold); p.poly([(x, 26), (x + 13, 38), (x, 50), (x - 13, 38)], deep); p.dot(x, 38, 4, cream, 3)
        p.dot(x + 32, 38, 3.4, cream, 2.6)
    for s in (0, 1):
        for i in range(14): y = 90 + i * 30.5; x = 13 if not s else N - 13; p.poly([(x, y - 7), (x + 8, y), (x, y + 7), (x - 8, y)], gold if i % 2 else 0x1c4b39)
    def arch(w, top, foot, c, t=None):
        r = [(256 + w * math.cos(a) ** .8, top + (150 - 0) * sy * (1 - math.sin(a) ** 1.35) * 1.5) for a in np.linspace(0, math.pi / 2, 20)]; q = [(256 - w, foot), (256 + w, foot)] + r + [(512 - x, y) for x, y in r[::-1]]
        p.poly(q, c) if t is None else p.line(q, c, t, True)
    arch(196, 100, 492, 0x6a2220); arch(196, 100, 492, gold, 3); arch(172, 116, 480, 0x17503a); arch(172, 116, 480, cream, 1.6); arch(160, 125, 474, 0x1b5a42)
    for s in (-1, 1):   # (in the corners over the arch, and the lamp that hangs in it)
        for k in range(4): p.poly(petal(256 + s * 196, 104, math.pi / 2 - s * (.2 + k * .38) + (0 if s > 0 else 0), 52, 15), gold if k % 2 else 0x2b6a50)
        for k in range(5): p.poly(petal(256 + s * 8, 300 + k * 30, -math.pi / 2 + s * 1.0, 62 - k * 3, 14), 0x8b2f2a if k % 2 else gold)
    p.line([(256, 132), (256, 190)], gold, 2.4); p.poly([(256, 184), (276, 204), (270, 236), (256, 246), (242, 236), (236, 204)], gold); p.poly([(256, 196), (267, 208), (263, 228), (256, 234), (249, 228), (245, 208)], cream); p.line([(256, 250), (256, 462)], gold, 2.4); p.dot(256, 462, 26, gold, 13); p.dot(256, 462, 18, 0x5e1a1c, 9)
    a = cv2.GaussianBlur(p.done(), (0, 0), .8); a *= (1 + noise(N, 21, (.7, .16), (14, .05)))[..., None]; save(path, a); return a.mean((0, 1))

def dome(path):
    """A sixteenth of the inside of a dome, its foot at the bottom"""
    N = 512; p = Pen(N, N, 0xe7dcc0); teal, blue, gold, deep, cream = 0x1c5b52, 0x24507c, 0xbd9443, 0x123a38, 0xeee5cf; Y = lambda v: N * (1 - v)
    p.box(0, Y(.14), N, Y(0), deep); p.box(0, Y(.155), N, Y(.14), gold); p.box(0, Y(.012), N, Y(0), gold)
    for i in range(4):   # (a chain of knots in gold, where a dome has its writing)
        x = (i + .5) * 128; q = np.linspace(0, 2 * math.pi, 41); p.line([(x + 54 * math.sin(t), Y(.076) + 20 * math.sin(2 * t)) for t in q], gold, 6, True); p.poly([(x, Y(.076) - 9), (x + 9, Y(.076)), (x, Y(.076) + 9), (x - 9, Y(.076))], cream); p.poly([(x + 64, Y(.076) - 16), (x + 74, Y(.076)), (x + 64, Y(.076) + 16), (x + 54, Y(.076))], gold)
    for off, c, c2, lo, hi, w in ((0, teal, 0x2c7a6c, .17, .62, .46), (.5, blue, 0x3a6c9c, .30, .80, .40), (0, teal, 0x2c7a6c, .52, .93, .34)):
        for k in (-1, 0, 1):
            x = N * (off + k + .5); h = (hi - lo) * N; g = lambda ww, a, b: [(x + ww * math.sin(t * math.pi) ** .9 * (1 if t < 1 else -1), 0) for t in (0,)] 
            T = np.linspace(0, 1, 24); sh = np.sin(T ** .62 * math.pi) ** .85
            for m, col in ((1.0, gold), (.94, c), (.72, gold), (.68, c2), (.38, cream), (.33, c)):
                q = np.r_[np.c_[x + sh * w * N / 2 * m, Y(lo + (hi - lo) * (.5 + (T - .5) * m))], np.c_[x - sh[::-1] * w * N / 2 * m, Y(lo + (hi - lo) * (.5 + (T[::-1] - .5) * m))]]; p.poly(q, col)
            for s in (-1, 1): p.poly(petal(x, Y(lo + (hi - lo) * .30), -math.pi / 2 + s * .5, h * .22, h * .07), gold)
    p.box(0, 0, N, Y(.955), gold); p.box(0, 0, N, Y(.97), deep)
    a = p.done(); a *= (1 + noise(N, 31, (1.5, .02), (30, .05)))[..., None]; save(path, a); return a.mean((0, 1))

def parquet(path, n=1024):
    """Oak laid in chevrons: every stave cut from the photograph of a veneer, each its own shade, with a dark line between"""
    import os, surfaces
    f = os.path.join(os.environ.get('SRC', '/home/claude/bake/src'), 'black_walnut_veneer_02/1k/black_walnut_veneer_02_diff_1k.jpg'); src = cv2.imread(f) if os.path.exists(f) else None
    roll = np.random.default_rng(11); grain = cv2.cvtColor(src, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255 if src is not None else roll.random((n, n)).astype(np.float32); grain = cv2.resize(grain, (n, n)); grain = grain / grain.mean()
    if np.abs(np.diff(grain, axis=0)).mean() < np.abs(np.diff(grain, axis=1)).mean(): grain = grain.T          # (its grain along x)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32); cols, staves = 4, 12; cw, sh = n / cols, n / staves; col = np.floor(x / cw); u = x - col * cw; slope = np.where(col % 2 == 0, 1, -1) * .62
    v = (y + slope * (u - cw / 2)) % n; k = np.floor(v / sh); inside = v - k * sh; cell = (col * staves + k).astype(int); tone = roll.uniform(.80, 1.16, cols * staves)[cell]; off = roll.integers(0, n, cols * staves)[cell]
    g = grain[(inside + off).astype(int) % n, (u * 1.15 + off * 2).astype(int) % n]; line = np.minimum(np.minimum(inside, sh - inside) * .85, np.minimum(u, cw - u)); edge = np.clip(line / 2.2, 0, 1) * .5 + .5
    warm = roll.uniform(-.03, .03, cols * staves)[cell]; rgb = np.stack([.56 + warm, .375 + warm * .5, .225 + 0 * warm], -1) * (tone * (.55 + .45 * g) * edge)[..., None]
    rgb = cv2.resize(np.clip(rgb, 0, 1).astype(np.float32), (512, 512), interpolation=cv2.INTER_AREA); cv2.imwrite(path, (srgb(lin(rgb) * GREY) * 255).astype(np.uint8)[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 92])
