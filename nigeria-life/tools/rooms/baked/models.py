"""models.py : free ready-made models (sources.tsv), read from what model.mjs made of them"""
import json, os, numpy as np, cv2
from stage import lin, srgb, GREY
DIR = os.environ.get('MODELS', '/home/claude/bake/models'); _got = {}
def load(name):
    if name not in _got:
        j = json.load(open(f'{DIR}/{name}.json')); parts = []
        for p in j['parts']:
            a = np.fromfile(f"{DIR}/{p['file']}", np.float32).reshape(-1, 8).astype(float); parts.append(dict(P=a[:, :3], N=a[:, 3:6], UV=a[:, 6:], name=p['material'], i=p['index'], colour=p.get('colour') or [1, 1, 1, 1]))
        box = np.concatenate([p['P'] for p in parts]); _got[name] = (parts, {int(k): f'{DIR}/{v}' for k, v in j['pictures'].items()}, box.min(0), box.max(0))
    return _got[name]
def skin(path, n=512):
    """A model's picture as a layer: its own colours, halved"""
    a = lin(cv2.resize(cv2.imread(path)[:, :, ::-1], (n, n), interpolation=cv2.INTER_AREA).astype(np.float32) / 255); return np.round(srgb(np.clip(a * GREY, 0, 1)) * 255).astype(np.uint8), a.mean((0, 1))
