"""surfaces.py : the sixteen surfaces every lit room shares, one under the other in one picture (public/textures/rooms/surfaces.webp).
Photographs by Poly Haven and ambientCG (CC0, listed in sources.tsv), each kept as its share of its own mean colour, halved, so that a
room can have it in any colour. The star tiles, the leaves and the joints between slabs are drawn here.   python surfaces.py <src> <out.webp>"""
import sys, glob, math, numpy as np, cv2
from stage import SURFACES, lin, srgb, GREY
N = 512

def photo(path, hard=1.0, even=0.6, grey=False):
    a = cv2.imread(glob.glob(path)[0])[:, :, ::-1].astype(np.float32) / 255; a = lin(a).astype(np.float32)
    a = a / a.mean((0, 1)); a = a * (1 - grey) + a.mean(2, keepdims=True) * float(grey)
    a = cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA); w = cv2.GaussianBlur(np.tile(cv2.resize(a, (64, 64), interpolation=cv2.INTER_AREA), (3, 3, 1)), (0, 0), 11); a = a / (cv2.resize(w, (N * 3, N * 3), interpolation=cv2.INTER_CUBIC)[N:2 * N, N:2 * N] ** even)
    a = np.clip(a / a.mean((0, 1)), 1e-3, None) ** hard; return a / a.mean((0, 1))

def noise(n, seed, *scales):
    r = np.random.default_rng(seed); out = np.zeros((n, n), np.float32)
    for s, k in scales: g = r.standard_normal((n, n)).astype(np.float32); g = np.real(np.fft.ifft2(np.fft.fft2(g) * np.exp(-2 * (math.pi * s) ** 2 * (np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None] ** 2)))).astype(np.float32) if s else g; out += g / g.std() * k
    return out

def zellige():
    """Eight-pointed stars and crosses in glazed clay, every piece a little different from the next"""
    n = N * 2; r = np.random.default_rng(3); im = np.ones((n, n, 3), np.float32); t = n // 4; grout = np.float32([.50, .47, .42]); im[:] = lin(np.float32([.90, .88, .80]))
    green, deep, blue, white, ochre = [lin(c).astype(np.float32) for c in (0x1c6b4a, 0x0e3f31, 0x1f4f86, 0xe9e4d3, 0xb98a35)]
    def star(cx, cy, rad, k=8, inner=.765, turn=0.): return np.array([[cx + math.cos(turn + i * math.pi / k) * rad * (1 if i % 2 == 0 else inner), cy + math.sin(turn + i * math.pi / k) * rad * (1 if i % 2 == 0 else inner)] for i in range(2 * k)])
    def fill(p, c, grow=1.):
        for dx in (-n, 0, n):
            for dy in (-n, 0, n): q = (p + [dx, dy]); m = q.mean(0); cv2.fillPoly(im, [np.round(((q - m) * grow + m) * 16).astype(np.int32)], [float(v) for v in c], cv2.LINE_AA, 4)
    vary = lambda c: np.clip(c * r.uniform(.78, 1.2), 0, 1)
    for i in range(4):
        for j in range(4):
            c = (i * t + t / 2, j * t + t / 2)
            fill(star(*c, t * .53, turn=math.pi / 8), grout); fill(star(*c, t * .505, turn=math.pi / 8), vary(green if (i + j) % 2 else blue)); fill(star(*c, t * .33, turn=0), grout); fill(star(*c, t * .305), vary(white)); fill(star(*c, t * .17, turn=math.pi / 8), vary(ochre)); fill(star(*c, t * .07), vary(deep))
            d = (i * t, j * t); s = t * .20; q = np.array([[0, -s * 1.5], [s * .55, -s * .55], [s * 1.5, 0], [s * .55, s * .55], [0, s * 1.5], [-s * .55, s * .55], [-s * 1.5, 0], [-s * .55, -s * .55]]); fill(q + d, grout, 1.1); fill(q + d, vary(deep))
    im = cv2.resize(im, (N, N), interpolation=cv2.INTER_AREA); return im * (1 + noise(N, 5, (1.2, .03), (9, .05)))[..., None]

def leaves():
    r = np.random.default_rng(8); im = np.zeros((N, N, 3), np.float32); im[:] = (.012, .03, .008)
    for k in range(1500):
        d = k / 1500; x, y, a, l = r.uniform(0, N), r.uniform(0, N), r.uniform(0, 6.3), r.uniform(16, 34); w = l * r.uniform(.3, .45)
        s = np.linspace(0, 1, 9); p = np.r_[np.c_[s * l, np.sin(s * math.pi) * w / 2], np.c_[s[::-1] * l, -np.sin(s[::-1] * math.pi) * w / 2]] @ [[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]]
        c = np.float32([.07, .17, .03]) * (.25 + 1.1 * d) * r.uniform(.7, 1.35) * [r.uniform(.8, 1.5), 1, 1]
        for dx in (-N, 0, N):
            for dy in (-N, 0, N):
                if -40 < x + dx < N + 40 and -40 < y + dy < N + 40:
                    cv2.fillPoly(im, [np.round((p[:9] + [x + dx, y + dy]) * 16).astype(np.int32)], [float(v) for v in c * 1.15], cv2.LINE_AA, 4); cv2.fillPoly(im, [np.round((p[9:] + [x + dx, y + dy]) * 16).astype(np.int32)], [float(v) for v in c * .8], cv2.LINE_AA, 4)
    return im

def slab(a, k=3):
    """Large polished slabs: each cut from another part of the stone, a fine joint between"""
    out = np.empty((N, N, 3), np.float32); e = np.linspace(0, N, k + 1).astype(int); r = np.random.default_rng(4); big = np.tile(a, (2, 2, 1))
    for i in range(k):
        for j in range(k):
            h, w = e[i + 1] - e[i], e[j + 1] - e[j]; y, x = r.integers(0, N, 2); p = big[y:y + h, x:x + w][::r.choice([-1, 1]), ::r.choice([-1, 1])]; out[e[i]:e[i + 1], e[j]:e[j + 1]] = p * r.uniform(.95, 1.04)
    for v in e[:-1]: out[v] *= .62; out[:, v] *= .62
    return out

def main(S, out):
    P, A = lambda n, f='diff': f'{S}/{n}/1k/*_{f}_1k.jpg', lambda n: f'{S}/{n}/1K-JPG/*_Color.jpg'
    marble = photo(A('Marble001'), 1.5, .5)
    made = dict(plain=np.repeat((1 + noise(N, 1, (2, .012), (30, .02)))[..., None], 3, 2), veneer=photo(P('black_walnut_veneer_02'), 1.9, .8, grey=.85), deck=photo(P('wood_floor_deck'), .62, .8, grey=.8), boards=photo(P('wood_plank_wall'), .9, grey=.8) * photo(P('wood_plank_wall', 'ao'), .7),
        marble=marble, cream=photo(A('Marble014'), 1.2), black=photo(A('Marble016'), 1.25, .7), terrazzo=photo(A('Terrazzo012'), .8), pile=photo(A('Carpet012'), .8, grey=.9), weave=photo(P('rough_linen'), 1.6, grey=True), jacquard=photo(P('floral_jacquard'), 1.6), leather=photo(P('leather_white'), 1.3),
        zellige=zellige(), plaster=photo(P('beige_wall_001'), 1.4, .8, grey=True) if glob.glob(P('beige_wall_001')) else np.repeat((1 + noise(N, 2, (1, .02), (5, .02), (40, .035)))[..., None], 3, 2), slab=slab(marble), leaves=leaves())
    strip = np.concatenate([np.clip(made[n] / made[n].mean((0, 1)) * GREY, 0, 1) for n in SURFACES])
    cv2.imwrite(out, np.round(srgb(strip) * 255).astype(np.uint8)[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 80])
    means = {n: '#%02x%02x%02x' % tuple(np.round(srgb(np.clip(made[n].mean((0, 1)), 0, 1)) * 255).astype(int)) for n in ('zellige', 'leaves')}; print(strip.shape, means)
if __name__ == '__main__': main(*sys.argv[1:])
