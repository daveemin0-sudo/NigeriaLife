"""light.py : lights a Room (stage.py) with Cycles, once with its lamps and once with the day, and writes what the game reads"""
import bpy, numpy as np, cv2, math, os, json, subprocess, time
from mathutils import Vector
from stage import OUT, DRAFT, LIMIT, lin
from clean import clean

def world(P):  # the game's room to Blender's
    P = np.asarray(P, float); return np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)

def unique(s):
    """Triangles to corners used once"""
    cols = np.concatenate([np.round(s['P'].reshape(-1, 3) * 2000), np.round(s['N'].reshape(-1, 3) * 60), np.round(s['T'].reshape(-1, 3) * 255), np.round(s['UV'].reshape(-1, 2) * 512), np.round(s['M'].reshape(-1, 4) * 100)], 1)
    _, first, back = np.unique(cols, axis=0, return_index=True, return_inverse=True)
    return first, back.reshape(-1, 3)

def mesh(name, P, F, N=None, tint=None, mat=None):
    me = bpy.data.meshes.new(name); me.from_pydata(world(P).tolist(), [], np.asarray(F).tolist()); me.update()
    if N is not None:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(world(N).tolist())
    if tint is not None:
        a = me.attributes.new('tint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[tint, np.ones(len(tint))].astype(np.float32).ravel())
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o

def painted():
    m = bpy.data.materials.new('painted'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    out, d, a = [t.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeBsdfDiffuse', 'ShaderNodeAttribute')]
    a.attribute_name = 'tint'; t.links.new(a.outputs['Color'], d.inputs['Color']); t.links.new(d.outputs[0], out.inputs[0]); return m
def shining(colour, k):
    m = bpy.data.materials.new('shining'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    out, e = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*colour, 1); e.inputs[1].default_value = k; t.links.new(e.outputs[0], out.inputs[0]); return m

def lamp(l, i):
    kind = {'point': 'POINT', 'spot': 'SPOT', 'area': 'AREA', 'disc': 'AREA', 'sun': 'SUN'}[l['kind']]
    d = bpy.data.lights.new(f'lamp{i}', kind); d.energy = l['power']; d.color = l['colour']
    if kind == 'AREA':
        d.shape = 'DISK' if l['kind'] == 'disc' else 'RECTANGLE'; s = l['size']; d.size, d.size_y = (s, s) if np.ndim(s) == 0 else s
        if l['spread'] is not None: d.spread = l['spread']
    elif kind == 'SUN': d.angle = l['size']
    else:
        d.shadow_soft_size = l['size']
        if kind == 'SPOT': d.spot_size = l['spread'] or 1.2; d.spot_blend = l['blend']
    o = bpy.data.objects.new(f'lamp{i}', d); bpy.context.collection.objects.link(o)
    o.location = world(np.array(l['at']))
    if l['to'] is not None: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(world(np.array(l['to'], float) - np.array(l['at'], float)).tolist()).to_track_quat('-Z', 'Y')
    o.visible_camera = l['kind'] in ('area', 'disc') and l['spread'] is None
    return o

def pack(flats, wide):
    """Each sheet's own part of the picture"""
    order = sorted(range(len(flats)), key=lambda i: -flats[i]['H'] * flats[i]['per']); x = y = row = 0
    for i in order:
        f = flats[i]; w, h = [max(4, int(round(a * f['per']))) + 4 for a in (f['W'], f['H'])]
        if x + w > wide: x, y, row = 0, y + row, 0
        f['at'] = (x + 2, y + 2, w - 4, h - 4); x += w; row = max(row, h)
    return y + row

def cube(pano, n):
    H, W = pano.shape[:2]; g = (np.arange(n) + .5) / n * 2 - 1; s, t = np.meshgrid(g, g); one = np.ones_like(s)
    out = []
    for d in [(one, -t, -s), (-one, -t, s), (s, one, t), (s, -one, -t), (s, -t, one), (-s, -t, -one)]:
        v = np.stack(d, -1); v /= np.linalg.norm(v, axis=-1, keepdims=True)
        # (Blender's panorama looks along its +y, the game's -z, with the left of the picture behind)
        lon = np.arctan2(v[..., 0], -v[..., 2]); lat = np.arcsin(v[..., 1])
        out.append(cv2.remap(pano, ((lon / (2 * math.pi) + .5) * W - .5).astype(np.float32), ((.5 - lat / math.pi) * H - .5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP))
    return np.concatenate(out, 1)

def root(a, top=LIMIT): return np.round(np.sqrt(np.clip(a / top, 0, 1)) * 255).astype(np.uint8)

def bake(room, lamp_level=.5, day_level=.6, samples=56, wide=2048, face=192, passes=('lamp', 'day'), level_on='floor'):
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles
    c.device = 'CPU'; c.max_bounces = 6; c.diffuse_bounces = 5; c.sample_clamp_indirect = 4; c.use_light_tree = True; c.caustics_reflective = c.caustics_refractive = False
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    if DRAFT: samples = 16
    mat, groups = painted(), {}
    for s in room.soups: groups.setdefault(s['group'], []).append(s)
    things = {}
    for g, list_ in groups.items():
        s = {k: np.concatenate([a[k] for a in list_]) for k in ('P', 'N', 'T', 'UV', 'M', 'B')}
        first, F = unique(s); F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        v = dict(P=s['P'].reshape(-1, 3)[first], N=s['N'].reshape(-1, 3)[first], T=s['T'].reshape(-1, 3)[first], UV=s['UV'].reshape(-1, 2)[first], M=s['M'].reshape(-1, 4)[first], B=s['B'].reshape(-1, 3)[first], F=F)
        o = mesh(g, v['P'], F, v['N'], v['B'], mat)
        for p in passes: o.data.color_attributes.new(p, 'FLOAT_COLOR', 'POINT')
        v['o'] = o; things[g] = v
    # the sheets, all one thing with one picture
    tall = pack(room.flats, wide); tall = int(math.ceil(tall / 4) * 4); P, U, T, F, n = [], [], [], [], 0
    for f in room.flats:
        pts = f['T'].reshape(-1, 2); x, y, w, h = f['at']; f['light'] = np.stack([(x + pts[:, 0] / f['W'] * w) / wide, (y + pts[:, 1] / f['H'] * h) / tall], -1)
        P.append(f['o'] + pts[:, :1] * f['eu'] + pts[:, 1:] * f['ev']); f['P'] = P[-1]; U.append(f['light']); T.append(np.broadcast_to(f['bounce'], (len(pts), 3))); F.append(np.arange(len(pts)).reshape(-1, 3) + n); n += len(pts)
    flat = mesh('flats', np.concatenate(P), np.concatenate(F), None, np.concatenate(T), painted()); uv = flat.data.uv_layers.new(name='light'); uv.data.foreach_set('uv', np.concatenate(U).astype(np.float32).ravel())
    img = bpy.data.images.new('light', wide, tall, float_buffer=True, alpha=True); nt = flat.data.materials[0].node_tree; node = nt.nodes.new('ShaderNodeTexImage'); node.image = img; nt.nodes.active = node
    lamps = [(l['when'], lamp(l, i)) for i, l in enumerate(room.lights)]
    for i, e in enumerate(room.extra): o = mesh(f'sky{i}', e['P'], [[0, 1, 2], [3, 4, 5]], None, None, shining(e['colour'], e['strength'])); lamps.append((e['when'], o))
    print('built', {g: len(v['F']) for g, v in things.items()}, 'sheets', len(room.flats), (wide, tall), f'{time.time() - t0:.0f}s', flush=True)
    sc.render.bake.use_pass_color = False; sc.render.bake.margin = 3
    got, panos = {}, {}
    def show(p):
        for when, o in lamps: o.hide_render = when not in (p, 'both')
        sky = getattr(room, 'sky', {}).get(p); bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (*(sky[0] if sky else (0, 0, 0)), 1); bg.inputs[1].default_value = sky[1] if sky else 0
    for p in passes:
        show(p); c.samples = samples; c.use_denoising = False
        for o in bpy.context.scene.objects: o.select_set(False)
        flat.select_set(True); bpy.context.view_layer.objects.active = flat; img.pixels.foreach_set(np.zeros(wide * tall * 4, np.float32))
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='IMAGE_TEXTURES', use_clear=True, margin=3)
        a = np.empty(wide * tall * 4, np.float32); img.pixels.foreach_get(a); got['flats', p] = a.reshape(tall, wide, 4)[..., :3].copy(); flat.select_set(False)
        print(p, 'sheets lit', f'{time.time() - t0:.0f}s', flush=True)
        c.samples = samples * 2
        for g, v in things.items():
            o = v['o']; o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.color_attributes.active_color = o.data.color_attributes[p]
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); o.select_set(False)
            a = np.empty(len(v['P']) * 4, np.float32); o.data.color_attributes[p].data.foreach_get('color', a); got[g, p] = a.reshape(-1, 4)[:, :3].copy()
        print(p, 'pieces lit', f'{time.time() - t0:.0f}s', flush=True)
    # what a polished thing mirrors
    cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); co.location = world(np.array(room.probe)); co.rotation_euler = (math.pi / 2, 0, 0); sc.camera = co
    shine = []
    for g, list_ in room.bins.items():
        if not g.endswith('glow'): continue
        for w, nn, col in list_: shine.append(mesh('glow', w, np.arange(len(w)).reshape(-1, 3), None, None, shining(tuple(np.clip(col.mean(0), 0, 1)), 3)))
    sc.render.resolution_x, sc.render.resolution_y = 768, 384; c.samples = 16; c.use_denoising = True; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGB'; sc.view_settings.view_transform = 'Raw' if 'Raw' in [v.name for v in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
    for p in passes:
        show(p); sc.render.filepath = f'/tmp/pano-{room.key}-{p}.exr'; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(sc.render.filepath); a = np.empty(768 * 384 * 4, np.float32); im.pixels.foreach_get(a); panos[p] = a.reshape(384, 768, 4)[::-1, :, :3].copy()
    import pickle; pickle.dump((got, panos, {g: {k: a for k, a in v.items() if k != 'o'} for g, v in things.items()}, [{k: f[k] for k in ('at', 'light', 'P')} for f in room.flats], (wide, tall)), open(f'/tmp/lit-{room.key}.pkl', 'wb'))
    export(room, got, panos, things, wide, tall, lamp_level, day_level, face, passes, level_on, t0)

def again(room, lamp_level=.5, day_level=.6, face=192, passes=('lamp', 'day'), level_on='floor', **k):
    """Writes the last bake out anew, at other levels"""
    import pickle; got, panos, things, flats, (wide, tall) = pickle.load(open(f'/tmp/lit-{room.key}.pkl', 'rb'))
    for f, was in zip(room.flats, flats): f.update(was)
    export(room, got, panos, things, wide, tall, lamp_level, day_level, face, passes, level_on, time.time())

def export(room, got, panos, things, wide, tall, lamp_level, day_level, face, passes, level_on, t0):
    # brought to the level the game's rooms are at
    level = {'lamp': lamp_level, 'day': day_level}; f = next(f for f in room.flats if f['name'] == level_on); x, y, w, h = f['at']; gain = {}
    for p in passes:
        g = got['flats', p][y:y + h, x:x + w] @ [.2126, .7152, .0722]; m = float(np.mean(np.minimum(g, 2.5 * np.median(g[g > 0])))); gain[p] = level[p] / max(m, 1e-6)
    print('mean light on', level_on, {p: round(level[p] / gain[p], 4) for p in passes}, flush=True)
    os.makedirs(OUT, exist_ok=True); info = dict(key=room.key, size=[room.w, room.h, room.l], probe=list(room.probe), limit=LIMIT, groups=[], light=[wide, tall], skins=len(room.skins))
    if room.skins: cv2.imwrite(f'{OUT}/{room.key}-own.webp', np.concatenate(room.skins)[:, :, ::-1], [cv2.IMWRITE_WEBP_QUALITY, 82])
    for p in passes:
        im = clean(got['flats', p]) * gain[p]
        cv2.imwrite(f'{OUT}/{room.key}-{p}.png', root(im)[:, :, ::-1])            # (its first row is the bottom one, as the game wants it)
        cv2.imwrite(f'{OUT}/{room.key}-{p}-env.png', root(cube(panos[p] * gain[p], face), 8)[:, :, ::-1])
    blob = []
    def out(name, kind, arrays, F=None):
        e = dict(name=name, kind=kind)
        for k, a in arrays.items(): a = np.ascontiguousarray(a); e[k] = [sum(len(b) for b in blob), len(a.ravel()), str(a.dtype)]; b = a.tobytes(); blob.append(b + b'\0' * (-len(b) % 4))
        info['groups'].append(e)
    for g, v in things.items():
        # (metal mirrors the room by its own colour, darker where little light comes to it)
        col = {}
        for p in passes:
            L = got[g, p] * gain[p]; grey = L @ [.2126, .7152, .0722]; metal = v['M'][:, 2:3]
            for x, z, r, y0, y1, k in getattr(room, 'even', ()):       # a lamp's shade: lit from within, the same all over
                m = (np.hypot(v['P'][:, 0] - x, v['P'][:, 2] - z) < r) & (v['P'][:, 1] > y0) & (v['P'][:, 1] < y1)
                if m.any(): L[m] = k * level[p] * np.array([1.18, 1, .74]) * (1 - .25 * np.abs((v['P'][m, 1] - y0) / (y1 - y0) * 2 - 1))[:, None]
            col[p] = v['T'] * (L * (1 - metal) + metal * np.clip(.25 + .9 * grey / level[p], 0, 1.25)[:, None])
        out(g, 'lit', dict(position=v['P'].astype(np.float32), normal=v['N'].astype(np.float32), uv=v['UV'].astype(np.float32), matter=np.round(v['M'] * [1, 255, 255, 255]).clip(0, 255).astype(np.uint8), **{p: root(col[p]) for p in passes}, index=v['F'].astype(np.uint32)))
    for g in dict.fromkeys(f['group'] for f in room.flats):
        fs = [f for f in room.flats if f['group'] == g]; n = [len(f['P']) for f in fs]
        out(g, 'sheet', dict(position=np.concatenate([f['P'] for f in fs]).astype(np.float32), normal=np.concatenate([np.broadcast_to(f['n'], (k, 3)) for f, k in zip(fs, n)]).astype(np.float32), uv=np.concatenate([np.asarray(f['uv']).reshape(-1, 2) for f in fs]).astype(np.float32), light=np.concatenate([f['light'] for f in fs]).astype(np.float32),
            matter=np.concatenate([np.broadcast_to(np.round(np.array(f['M'], float) * [1, 255, 255, 255]), (k, 4)) for f, k in zip(fs, n)]).clip(0, 255).astype(np.uint8), tint=np.concatenate([np.broadcast_to(root(f['tint'], 1), (k, 3)) for f, k in zip(fs, n)]), index=np.arange(sum(n)).astype(np.uint32)))
    for g, list_ in room.bins.items():
        out(g, 'glass' if g.endswith('glass') else 'glow', dict(position=np.concatenate([a for a, *_ in list_]).astype(np.float32), normal=np.concatenate([b for _, b, _ in list_]).astype(np.float32), tint=root(np.concatenate([c for *_, c in list_]), 1), index=np.arange(sum(len(a) for a, *_ in list_)).astype(np.uint32)))
    open(f'{OUT}/{room.key}.bin', 'wb').write(b''.join(blob)); json.dump(info, open(f'{OUT}/{room.key}.json', 'w'))
    print('done', room.key, 'triangles', sum(len(v['F']) for v in things.values()), f'{time.time() - t0:.0f}s', flush=True)
