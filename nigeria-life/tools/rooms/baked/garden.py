"""The hotel's garden as its pool looks out on it: free plants set out on a lawn, lit by a low sun and seen a little out of focus. garden.py <folder of free models> <picture>"""
import bpy, sys, json, math, random, numpy as np
src, out = sys.argv[-2:]; random.seed(7); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def load(n):
    P, U, M, mats = [], [], [], []; j = json.load(open(f'{src}/{n}.json'))
    for i, p in enumerate(p for p in j['parts'] if 'leaves' in p['material']):   # (without their pots)
        a = np.fromfile(f"{src}/{p['file']}", np.float32).reshape(-1, 8); P.append(np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)); U.append(a[:, 6:8]); M.append(np.full(len(a) // 3, i)); mats.append(skin(n, j, p))
    P, U, M = np.concatenate(P), np.concatenate(U), np.concatenate(M); P -= [(P[:, 0].min() + P[:, 0].max()) / 2, (P[:, 1].min() + P[:, 1].max()) / 2, P[:, 2].min()]
    m = bpy.data.meshes.new(n); m.vertices.add(len(P)); m.vertices.foreach_set('co', P.ravel()); m.loops.add(len(P)); m.loops.foreach_set('vertex_index', np.arange(len(P))); m.polygons.add(len(P) // 3); m.polygons.foreach_set('loop_start', np.arange(0, len(P), 3)); m.polygons.foreach_set('material_index', M)
    for k in mats: m.materials.append(k)
    u = m.uv_layers.new(name='uv'); u.data.foreach_set('uv', np.stack([U[:, 0], 1 - U[:, 1]], 1).ravel()); m.update(); m.validate(); o = bpy.data.objects.new(n, m); S.collection.objects.link(o); o.hide_render = True; return o, float(P[:, 2].max())
def skin(n, j, p):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .5; f = j['pictures'].get(str(p['index']))
    if f: i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{src}/{f}'); t.links.new(i.outputs['Color'], b.inputs['Base Color']); t.links.new(i.outputs['Alpha'], b.inputs['Alpha'])
    return m
plants = {n: load(n) for n in ('potted_plant_01', 'potted_plant_02')}
def put(n, x, y, h, sink=0, t=None):
    o, tall = plants[n]; c = o.copy(); c.hide_render = False; k = h / tall; c.scale = (k, k, k); c.location = (x, y, -sink * h); c.rotation_euler = (0, 0, random.random() * 6.3 if t is None else t); S.collection.objects.link(c)
def flat(name, w, d, z, y, col, rough=.9, noise=0):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, y, z)); o = bpy.context.object; o.scale = (w, d, 1); m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; b = n['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Base Color'].default_value = (*col, 1)
    if noise:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = noise; t.inputs['Detail'].default_value = 9; r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .68; r.color_ramp.elements[0].color = (*[c * .55 for c in col], 1); r.color_ramp.elements[1].color = (*[min(1, c * 1.45) for c in col], 1)
        g = n.new('ShaderNodeTexCoord'); m.node_tree.links.new(n.new('ShaderNodeNewGeometry').outputs['Position'], t.inputs['Vector']); m.node_tree.links.new(t.outputs['Fac'], r.inputs['Fac']); m.node_tree.links.new(r.outputs['Color'], b.inputs['Base Color'])
    o.data.materials.append(m); return o
flat('lawn', 60, 40, 0, 20, (.085, .15, .03), noise=9); flat('path', 60, 1.5, .012, 2.6, (.42, .37, .29), noise=6)
for i in range(150): put('potted_plant_01' if i % 2 else 'potted_plant_02', -17 + 34 * i / 149, 13 + 4 * random.random(), 2.6 + 2.6 * random.random(), .1)      # trees and bushes along the wall
for i in range(150): put('potted_plant_02' if i % 3 else 'potted_plant_01', -13 + 26 * i / 149, 9.2 + 1.8 * random.random(), .9 + .9 * random.random(), .12)
for i in range(120): put('potted_plant_01' if i % 4 else 'potted_plant_02', -11 + 22 * i / 119, 5.9 + 1.0 * random.random(), .45 + .35 * random.random(), .1)
def palm(x, y, h):
    """A coconut palm: a leaning stem, and fronds of a rib with leaflets hanging from it"""
    V, F, K = [], [], []; lean = random.uniform(-.5, .5)
    def quad(a, b, c, d, k): n = len(V); V.extend((a, b, c, d)); F.append((n, n + 1, n + 2, n + 3)); K.append(k)
    stem = [np.array([lean * (t ** 2), 0, h * t]) for t in np.linspace(0, 1, 15)]
    for i in range(14):
        r, q = .16 - .06 * i / 14 + (.01 if i % 2 else 0), .16 - .06 * (i + 1) / 14
        for k in range(8): a, b = k * math.pi / 4, (k + 1) * math.pi / 4; quad(*(stem[i + e] + [w * math.cos(c), w * math.sin(c), 0] for e, w, c in ((0, r, a), (0, r, b), (1, q, b), (1, q, a))), 0)
    for f in range(26):
        turn, up, L = f * 2.4 + random.random() * .3, random.uniform(-.25, 1.15), random.uniform(1.9, 2.5); out = np.array([math.cos(turn), math.sin(turn), 0]); side = np.array([-math.sin(turn), math.cos(turn), 0]); P = stem[-1].copy(); e = up
        for i in range(30):
            d = out * math.cos(e) + np.array([0, 0, math.sin(e)]); Q = P + d * L / 30; w = .62 * math.sin(math.pi * min(1, .12 + .88 * i / 30)) ** .6
            for s in (-1, 1): tip = P + side * s * w * .85 + d * w * .45 - np.array([0, 0, w * (.35 + .3 * random.random())]); quad(P, P + d * .045, tip + d * .012, tip, 1)
            P = Q; e -= .062
    m = bpy.data.meshes.new('palm'); m.from_pydata([tuple(v) for v in V], [], F); m.polygons.foreach_set('material_index', K)
    for n, c in (('stem', (.20, .15, .10)), ('frond', (.06, .13, .018))): k = bpy.data.materials.new(n); k.use_nodes = True; b = k.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .45; m.materials.append(k)
    o = bpy.data.objects.new('palm', m); o.location = (x, y, 0); S.collection.objects.link(o)
for x, y, h in ((-6.9, 7.8, 3.7), (-3.4, 10.4, 5.2), (1.9, 7.6, 3.4), (4.2, 11.6, 5.6), (7.6, 8.4, 4.2), (-9.5, 12, 6), (0, 15, 6.6), (9.8, 14, 6.4)): palm(x, y, h)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 19, 1.4)); w = bpy.context.object; w.scale = (60, .3, 2.8); m = bpy.data.materials.new('wall'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.62, .55, .44, 1); w.data.materials.append(m)
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(48), 0, math.radians(38))); L = bpy.context.object.data; L.energy = 6.5; L.color = (1, .9, .74); L.angle = .02
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; N = W.node_tree.nodes; bg = N['Background']; r = N.new('ShaderNodeValToRGB'); c = N.new('ShaderNodeTexCoord'); sp = N.new('ShaderNodeSeparateXYZ'); W.node_tree.links.new(c.outputs['Generated'], sp.inputs[0]); W.node_tree.links.new(sp.outputs['Z'], r.inputs['Fac']); W.node_tree.links.new(r.outputs['Color'], bg.inputs['Color'])
r.color_ramp.elements[0].color = (.86, .90, .92, 1); r.color_ramp.elements[1].color = (.20, .40, .78, 1); r.color_ramp.elements[1].position = .55; bg.inputs['Strength'].default_value = .8
bpy.ops.object.camera_add(location=(0, -5.5, 1.75), rotation=(math.radians(91.5), 0, 0)); cam = bpy.context.object; S.camera = cam; cam.data.angle = math.radians(78); cam.data.shift_y = .07; cam.data.dof.use_dof = True; cam.data.dof.focus_distance = 7; cam.data.dof.aperture_fstop = 1.1
S.render.engine = 'CYCLES'; S.cycles.samples = 48; S.cycles.use_denoising = True; S.render.resolution_x, S.render.resolution_y = 1280, 696; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .35; S.render.image_settings.file_format = 'PNG'; S.render.filepath = out; bpy.ops.render.render(write_still=True)
