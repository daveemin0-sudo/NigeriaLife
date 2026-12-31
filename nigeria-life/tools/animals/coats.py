# The coats: each animal's own picture and three more made from it, four to a picture. Usage: python3 coats.py <dog.jpg> <dog2.webp> <cat.jpg> <out folder>
import sys
import numpy as np
from PIL import Image
dog, dog2, cat, out = sys.argv[1:]
S = 512
def load(f): return np.asarray(Image.open(f).convert('RGB').resize((S, S), Image.LANCZOS)).astype(np.float32) / 255
def hsv(a):
    mx, mn = a.max(2), a.min(2); d = mx - mn + 1e-6
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, d / (mx + 1e-6), mx
def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lum(a): return (a * [0.3, 0.59, 0.11]).sum(2)
def mix(a, b, k): return a * (1 - k[..., None]) + b * k[..., None]
def ramp(l, *stops):
    xs = [s[0] for s in stops]
    return np.stack([np.interp(l, xs, [s[1][c] for s in stops]) for c in range(3)], 2)
def sheet(coats, name):
    im = np.zeros((S * 2, S * 2, 3), np.float32)
    for i, c in enumerate(coats): im[(i // 2) * S:(i // 2 + 1) * S, (i % 2) * S:(i % 2 + 1) * S] = c
    Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(f'{out}/{name}.webp', quality=82, method=6)

a = load(dog); h, s, v = hsv(a); l = lum(a)
strap = smooth(s, 0.70, 0.80) * smooth(v, 0.45, 0.6) * (h > 5) * (h < 32)
tongue = ((h > 325) | (h < 4)) * smooth(s, 0.18, 0.3)
fur = (1 - strap) * (1 - tongue)
def straps(img, rgb): return mix(img, l[..., None] / 0.45 * np.array(rgb), strap)
black = mix(a, ramp(l, (0, (0.01, 0.01, 0.01)), (0.45, (0.055, 0.05, 0.048)), (0.75, (0.13, 0.11, 0.1)), (0.95, (0.5, 0.45, 0.4))), fur)
brown = mix(a, ramp(l, (0, (0.02, 0.015, 0.01)), (0.5, (0.24, 0.13, 0.07)), (0.8, (0.45, 0.29, 0.18)), (1, (0.8, 0.7, 0.6))), fur)
cream = mix(a, ramp(l, (0, (0.05, 0.04, 0.035)), (0.25, (0.3, 0.25, 0.2)), (0.5, (0.78, 0.7, 0.58)), (1, (0.98, 0.95, 0.9))), fur)
sheet([a, straps(black, (0.75, 0.08, 0.07)), straps(brown, (0.1, 0.25, 0.6)), straps(cream, (0.08, 0.35, 0.16))], 'dog')

a = load(dog2); h, s, v = hsv(a); l = lum(a)
white = smooth(l, 0.42, 0.6) * (1 - smooth(s, 0.3, 0.5))
tan = smooth(s, 0.4, 0.6) * smooth(l, 0.1, 0.2) * (h < 45)
rott = mix(a, a * 0 + np.stack([l * 0.22] * 3, 2) * [1.05, 0.95, 0.88], white)
liver = mix(ramp(l, (0, (0.1, 0.05, 0.03)), (0.15, (0.26, 0.14, 0.08)), (0.5, (0.45, 0.27, 0.16)), (1, (0.95, 0.9, 0.84))), a, white)
gold = mix(ramp(l, (0, (0.42, 0.26, 0.12)), (0.15, (0.66, 0.45, 0.24)), (0.5, (0.85, 0.66, 0.42)), (1, (1, 0.95, 0.86))), a, white)
eye = smooth(0.045 - l, 0, 0.03) * 0
sheet([a, rott, liver, gold], 'dog2')

a = load(cat); h, s, v = hsv(a); l = lum(a)
pink = ((h > 330) | (h < 12)) * smooth(s, 0.2, 0.32) * smooth(l, 0.35, 0.5)
green = (h > 48) * (h < 110) * smooth(s, 0.3, 0.45)
fur = (1 - pink) * (1 - green)
ginger = mix(a, ramp(l, (0, (0.2, 0.07, 0.02)), (0.2, (0.55, 0.24, 0.07)), (0.45, (0.82, 0.48, 0.2)), (0.75, (0.95, 0.76, 0.5)), (1, (1, 0.95, 0.88))), fur)
night = mix(a, ramp(l, (0, (0.01, 0.01, 0.012)), (0.5, (0.05, 0.047, 0.05)), (0.8, (0.1, 0.095, 0.095)), (1, (0.2, 0.19, 0.19))), fur)
white = mix(a, ramp(l, (0, (0.5, 0.47, 0.44)), (0.12, (0.72, 0.69, 0.66)), (0.4, (0.9, 0.88, 0.85)), (1, (1, 0.99, 0.97))), fur)
sheet([a, ginger, night, white], 'cat')
