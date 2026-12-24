# 夾娃娃機三種外型：python3 machines.py A|B|C out.png [samples] [scale%]
import bpy, math, random, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
FONT = bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc')

def lin(h):
    h = h.lstrip('#'); f = lambda c: c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2], 16)/255) for i in (0, 2, 4)) + (1,)
MATS = {}
def mat(h, rough=.45, metal=0., emit=0.):
    k = (h, rough, metal, emit)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new(f'{h}_{rough}_{metal}_{emit}'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(h); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = lin(h); b.inputs['Emission Strength'].default_value = emit
    MATS[k] = m; return m
# 描邊：把模型往外長一圈、只畫背面
def outline_mat():
    m = bpy.data.materials.new('outline'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear()
    o = n.new('ShaderNodeOutputMaterial'); mx = n.new('ShaderNodeMixShader'); g = n.new('ShaderNodeNewGeometry'); lp = n.new('ShaderNodeLightPath')
    e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = lin('#3b2730'); t = n.new('ShaderNodeBsdfTransparent')
    # 只有「相機直接看到」而且是「背面」時才是深色，其他都透明
    a = n.new('ShaderNodeMath'); a.operation = 'SUBTRACT'; a.use_clamp = True
    l.new(lp.outputs['Is Camera Ray'], a.inputs[0]); l.new(g.outputs['Backfacing'], a.inputs[1])
    l.new(a.outputs[0], mx.inputs[0]); l.new(t.outputs[0], mx.inputs[1]); l.new(e.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs[0])
    return m
OUTL = outline_mat()
def glass_mat(tint='#dff4ff', a=.1):
    m = bpy.data.materials.new('glass'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear()
    o = n.new('ShaderNodeOutputMaterial'); mx = n.new('ShaderNodeMixShader'); mx.inputs[0].default_value = a
    t = n.new('ShaderNodeBsdfTransparent'); d = n.new('ShaderNodeEmission'); d.inputs[0].default_value = lin(tint); d.inputs[1].default_value = 1
    l.new(t.outputs[0], mx.inputs[1]); l.new(d.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs[0]); return m

def fin(o, m, ol=.012, smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
    o['ol'] = 1 if ol else 0
    return o
def box(c, s, m, r=.05, ol=.012, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if r: b = o.modifiers.new('b', 'BEVEL'); b.width = min(r, min(s)*.49); b.segments = 3; b.harden_normals = False
    return fin(o, m, ol)
def ball(c, s, m, ol=.01, rot=(0, 0, 0)):
    s = (s, s, s) if not hasattr(s, '__len__') else s
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=c, rotation=rot, segments=22, ring_count=14); o = bpy.context.object; o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return fin(o, m, ol)
def cyl(c, r, d, m, axis='z', ol=.01, bev=.01, r2=None):
    rot = {'z': (0, 0, 0), 'x': (0, math.pi/2, 0), 'y': (math.pi/2, 0, 0)}[axis]
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, location=c, rotation=rot, vertices=28)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=d, location=c, rotation=rot, vertices=28)
    o = bpy.context.object
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3
    return fin(o, m, ol)
def tube(pts, r, m, ol=.008):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 5; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for b, p in zip(sp.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH')
    return fin(bpy.context.object, m, ol)
def text(s, c, size, m, ext=.02, ol=.012, spacing=1.0):
    cu = bpy.data.curves.new('tx', 'FONT'); cu.body = s; cu.font = FONT; cu.size = size; cu.extrude = ext; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_character = spacing; cu.resolution_u = 6
    o = bpy.data.objects.new('tx', cu); sc.collection.objects.link(o); o.location = c; o.rotation_euler = (math.pi/2, 0, 0)
    cu.materials.append(m)
    if ol:   # 字的描邊：後面墊一個加粗的深色字
        c2 = cu.copy(); c2.offset = size*.055; c2.extrude = ext*.5; o2 = bpy.data.objects.new('tx2', c2); sc.collection.objects.link(o2); o2.location = (c[0], c[1]+ext*.9, c[2]); o2.rotation_euler = o.rotation_euler
        c2.materials.clear(); c2.materials.append(mat('#3b2730', .9))
    return o
def group(objs, loc, rot=(0, 0, 0), s=1):
    e = bpy.data.objects.new('g', None); sc.collection.objects.link(e)
    for o in objs: o.parent = e
    e.location = loc; e.rotation_euler = rot; e.scale = (s, s, s); return e
def star(c, r, m, ext=.03, ol=.01):
    v = []; 
    for y in (-ext, ext):
        for k in range(10):
            a = math.pi/2 + k*math.pi/5; R = r if k % 2 == 0 else r*.5; v.append((math.cos(a)*R, y, math.sin(a)*R))
    f = [tuple(range(10)), tuple(range(19, 9, -1))] + [(k, k+10, (k+1) % 10+10, (k+1) % 10) for k in range(10)]
    me = bpy.data.meshes.new('s'); me.from_pydata(v, [], f); o = bpy.data.objects.new('s', me); sc.collection.objects.link(o); o.location = c
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    b = o.modifiers.new('b', 'BEVEL'); b.width = r*.12; b.segments = 3
    return fin(o, m, ol)

# ---------- 娃娃（面向 -Y） ----------
BLK = mat('#2a1d24', .25)
def face(z, y, w=.055, r=.018, cheek='#ff8fa6'):
    a = [ball((sx*w, y, z), (r, r*.6, r*1.2), BLK, 0) for sx in (-1, 1)]
    a += [ball((sx*w+.007, y-r*.55, z+r*.5), r*.32, mat('#ffffff', .3, 0, .6), 0) for sx in (-1, 1)]
    a += [ball((sx*w*1.65, y+.014, z-.03), (.018, .008, .011), mat(cheek, .8), 0) for sx in (-1, 1)]; return a
def plush(kind, col, loc, rz=0, s=1, tilt=0):
    M = mat(col, .85); W = mat('#fff6e6', .85); o = []
    if kind == 'star':
        o = [star((0, 0, .13), .17, M, .05)] + face(.13, -.065, .045, .017)
    elif kind == 'capsule':
        o = [ball((0, 0, .11), .115, mat('#fffaf0', .3)), ]
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.119, location=(0, 0, .11), segments=22, ring_count=14); h = bpy.context.object
        for v in h.data.vertices: v.co.z = max(v.co.z, 0)
        o += [fin(h, mat(col, .25), .008), cyl((0, 0, .11), .124, .016, mat('#ffffff', .4), ol=.005, bev=.004)]
        o += [text('?', (0, -.125, .165), .1, mat('#ffffff', .4, 0, .3), .004, 0)]
    else:
        o = [ball((0, 0, .1), (.105, .09, .105), M), ball((0, -.045, .1), (.065, .055, .068), W, 0), ball((0, -.01, .265), (.125, .11, .11), M)]
        o += [ball((sx*.1, -.03, .13), (.035, .035, .055), M, .008, (0, sx*.6, 0)) for sx in (-1, 1)]
        o += [ball((sx*.06, -.075, .025), (.042, .05, .035), M, .008) for sx in (-1, 1)]
        o += face(.275, -.112)
        if kind == 'bear':
            o += [ball((sx*.09, 0, .36), (.042, .028, .042), M, .008) for sx in (-1, 1)] + [ball((sx*.09, -.024, .36), (.024, .012, .024), W, 0) for sx in (-1, 1)]
            o += [ball((0, -.108, .24), (.042, .028, .03), W, 0), ball((0, -.136, .25), (.015, .01, .011), BLK, 0)]
        if kind == 'rabbit':
            o += [ball((sx*.05, 0, .44), (.032, .024, .1), M, .008, (0, sx*.15, 0)) for sx in (-1, 1)] + [ball((sx*.05, -.02, .44), (.016, .01, .07), mat('#ffb3c4', .85), 0, (0, sx*.15, 0)) for sx in (-1, 1)]
            o += [ball((0, -.12, .25), (.012, .01, .009), mat('#ff7f9b'), 0)]
        if kind == 'cat':
            for sx in (-1, 1):
                e = cyl((sx*.075, 0, .37), .048, .085, M, ol=.008, bev=.008, r2=.006); e.rotation_euler = (0, sx*.3, 0); o.append(e)
            o += [ball((0, -.12, .25), (.012, .01, .009), mat('#ff7f9b'), 0)]
        if kind == 'chick':
            b = cyl((0, -.135, .25), .026, .05, mat('#ff9a2e'), 'y', .006, .004, .004); b.rotation_euler = (math.pi/2, 0, 0); o.append(b)
            o += [ball((dx, 0, .385), (.013, .013, .035), M, .006, (0, dx*12, 0)) for dx in (-.02, .012)]
    return group(o, loc, (tilt, 0, rz), s)

# ---------- 爪子＋天車 ----------
def claw(x, y, ztop, z, acc, s=1.0, held=None):
    ST = mat('#dfe5ee', .22, .75); DK = mat('#8f98a8', .3, .6)
    cyl((0, y, ztop), .022, 1.42, ST, 'x', .006)                       # 橫桿
    for sx in (-.68, .68): cyl((sx, 0, ztop+.045), .02, 1.05, DK, 'y', .006)   # 兩側軌道
    box((x, y, ztop+.03), (.24, .2, .11), mat(acc, .35), .03)               # 天車
    cyl((x, y, (ztop+z)/2+.05), .011, ztop-z-.08, DK, ol=.005, bev=0)
    for k in range(5): cyl((x, y, z+.17+k*.024), .034, .012, DK, ol=.004, bev=.003)
    cyl((x, y, z+.09), .085*s, .11, mat(acc, .3)); cyl((x, y, z+.02), .06*s, .06, ST)
    ball((x, y, z-.01), .035, DK, .006)
    for k in range(3):
        a = math.radians(-90 + 60 + k*120); dx, dy = math.cos(a), math.sin(a)
        P = lambda r, zz: (x+dx*r*s, y+dy*r*s, z+zz)
        tube([P(.05, .02), P(.155, -.05), P(.175, -.16), P(.09, -.26)], .017, ST, .007)
        ball(P(.15, -.045), .026, mat(acc, .3), .006)
        ball(P(.085, -.268), (.026, .026, .014), ST, .006)

# ---------- 共用內部 ----------
def interior(back, floor, zf=1.14, zt=2.74, w=1.5, d=1.2, trim='#ffffff'):
    box((0, d/2-.02, (zf+zt)/2), (w, .04, zt-zf), mat(back, .8), 0, 0)
    box((0, 0, zf-.02), (w, d, .05), mat(floor, .8), 0, 0)
def chute(m, x=-.52, y=-.36, zf=1.14):   # 洞口：左前方，透明圍板
    box((x, y, zf+.012), (.4, .4, .02), mat('#3b2730', .9), .01, 0)
    for cx, cy, sx, sy in ((x+.21, y, .025, .44), (x, y+.21, .44, .025)): box((cx, cy, zf+.13), (sx, sy, .26), m, .01, .008)
def pile(seed, cols, kinds, zf=1.14, big=None):
    random.seed(seed); pos = []
    slots = [(-.05, .34), (.22, .36), (.5, .32), (-.35, .38), (-.58, .3), (.05, .05), (.34, .06), (.58, .02), (-.2, .1), (.0, -.28), (.27, -.27), (.54, -.3)]
    for i, (x, y) in enumerate(slots):
        k = kinds[i % len(kinds)]; c = cols[i % len(cols)]
        plush(k, c, (x+random.uniform(-.02, .02), y, zf+(.03 if y > .2 else 0)), random.uniform(-.45, .45), random.uniform(.82, .98) if k != 'capsule' else 1, random.uniform(-.1, .05))
    if big: plush(big[0], big[1], big[2], big[3], big[4])
def joystick(c, col, s=1):
    cyl((c[0], c[1], c[2]+.015*s), .075*s, .03*s, mat('#4a3a44', .4)); cyl((c[0], c[1], c[2]+.1*s), .016*s, .17*s, mat('#dfe5ee', .25, .7), ol=.006)
    ball((c[0], c[1], c[2]+.21*s), .062*s, mat(col, .2))
def button(c, col, r=.08):
    cyl((c[0], c[1], c[2]+.012), r*1.25, .03, mat('#ffffff', .3)); cyl((c[0], c[1], c[2]+.045), r, .05, mat(col, .2, 0, .25), bev=.02)
def door(x, y, z, w, h, frame, inner='#4a2f3c'):   # 取物口
    box((x, y, z), (w, .06, h), mat(frame, .35), .06); box((x, y-.025, z), (w-.12, .04, h-.12), mat(inner, .6), .04, 0)
    box((x, y-.05, z+.02), (w-.15, .015, h-.18), glass_mat('#ffffff', .18), .03, 0)


ALL = lambda: set(bpy.data.objects)
def bake(objs, name, parent=None):
    """套用修改器、文字轉網格，再依（材質、要不要描邊）合併"""
    groups = {}
    for o in objs:
        if o.type not in ('MESH', 'FONT'): continue
        bpy.ops.object.select_all(action='DESELECT'); p = o.parent
        if p: 
            mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
        o.select_set(True); bpy.context.view_layer.objects.active = o; ol = o.get('ol', 0)
        bpy.ops.object.convert(target='MESH'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o = bpy.context.object
        if ol:
            for q in o.data.polygons: q.use_smooth = True
        groups.setdefault((o.data.materials[0].name, ol), []).append(o)
    e = bpy.data.objects.new(name, None); sc.collection.objects.link(e)
    for k, ((mn, ol), g) in enumerate(groups.items()):
        bpy.ops.object.select_all(action='DESELECT')
        for o in g: o.select_set(True)
        bpy.context.view_layer.objects.active = g[0]
        if len(g) > 1: bpy.ops.object.join()
        o = bpy.context.object; o.name = f"{name}__{k}{'_ol' if ol else ''}"; o.data.name = o.name
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.parent = e
def part(name, fn):
    b = ALL(); fn(); bake([o for o in ALL()-b], name)

NV, YE, RD, WH = mat('#2f4ba6', .4), mat('#ffd02e', .35), mat('#ee3b3b', .35), mat('#e3e8f2', .45)
NP, NC = mat('#ff4fa3', .3, 0, 1.6), mat('#35d6ff', .3, 0, 1.4)
FZ, CX, CY, CW = 1.18, -.49, -.33, .46       # 地板高、洞口中心、洞口寬
def body():
    box((0, 0, .08), (1.68, 1.32, .16), mat('#2b2f42', .5), .02); box((0, 0, .62), (1.66, 1.3, 1.0), NV, .035)
    box((0, .59, 1.94), (1.5, .04, 1.62), mat('#fff2c4', .8), 0, 0)                      # 背板
    for k in range(0, 9, 2):
        a = math.radians(-60+k*15); box((0, .567, 1.95), (.05, .008, 1.3), mat('#ffe08a', .8), 0, 0, (0, a, 0))
    # 地板：洞口四周四塊，中間是黑洞
    fl = mat('#ffe27a', .85); x0, x1, y0, y1 = CX-CW/2, CX+CW/2, CY-CW/2, CY+CW/2
    def slab(ax, bx, ay, by): box(((ax+bx)/2, (ay+by)/2, FZ-.02), (bx-ax, by-ay, .04), fl, 0, 0)
    slab(x1, .76, -.6, .6); slab(-.76, x1, y1, .6); slab(-.76, x0, -.6, y1); slab(x0, x1, -.6, y0)
    box((CX, CY, 1.128), (CW+.02, CW+.02, .01), mat('#2a1d2e', .95), 0, 0)
    pk = mat('#ff9aa8', .4)
    for cx, cy, sx, sy in ((x1+.014, CY, .028, CW+.03), (CX, y1+.014, CW+.03, .028)): box((cx, cy, FZ+.11), (sx, sy, .22), pk, .01, .008)
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx*.79, sy*.61, 1.94), (.1, .1, 1.66), WH, .015)
        box((sx*.79, -.668, 1.94), (.035, .02, 1.5), NP if sx < 0 else NC, .008, .008)
    # 檯面框（中間挖空）
    for sy in (-1, 1): box((0, sy*.635, 1.13), (1.72, .1, .1), WH, .02)
    for sx in (-1, 1): box((sx*.81, 0, 1.13), (.1, 1.37, .1), WH, .02)
    box((0, 0, 2.98), (1.7, 1.34, .56), NV, .035); box((0, -.67, 2.98), (1.5, .06, .42), YE, .03); text('保證取物', (0, -.71, 2.98), .72, RD, .012, 0)
    for z in (2.74, 3.22): box((0, -.69, z), (1.62, .035, .035), NC if z < 3 else NP, .01, .008)
    box((0, -.86, 1.02), (1.5, .48, .16), WH, .025, rot=(math.radians(8), 0, 0)); box((0, -1.09, .95), (1.5, .035, .08), RD, .01)
    cyl((-.36, -.88, 1.105), .1, .05, mat('#4a3a44', .4)); cyl((.32, -.88, 1.105), .14, .05, mat('#ffffff', .3))
    # 取物口：外框＋黑色洞
    fr = mat('#f4f6fb', .4)
    for sx in (-1, 1): box((-.45+sx*.275, -.665, .5), (.06, .07, .52), fr, .015)
    for sz in (-1, 1): box((-.45, -.665, .5+sz*.235), (.61, .07, .06), fr, .015)
    box((-.45, -.652, .5), (.5, .02, .42), mat('#1b2036', .8), 0, 0)
    box((.42, -.665, .5), (.46, .06, .6), mat('#c9d0de', .4), .02); box((.42, -.7, .68), (.34, .03, .13), mat('#2b2f42', .4), .01, .006); text('10點', (.42, -.722, .68), .2, mat('#7dffb0', .3, 0, 1.2), .004, 0)
    box((.36, -.705, .47), (.05, .03, .16), mat('#2b2f42', .4), .01, .006); cyl((.5, -.71, .47), .055, .03, YE, 'y', .008); box((.42, -.7, .3), (.22, .03, .1), mat('#2b2f42', .4), .01, .006)
    DK = mat('#8f98a8', .35, .3)
    for sx in (-.7, .7): cyl((sx, 0, 2.66), .02, 1.1, DK, 'y', .006)
part('body', body)
ST, DK, AC = mat('#dfe5ee', .3, .3), mat('#8f98a8', .35, .3), mat('#ee3b3b', .35)
part('bar', lambda: cyl((0, 0, 0), .022, 1.42, ST, 'x', .006))
part('trolley', lambda: box((0, 0, 0), (.24, .2, .11), AC, .03))
def hub():
    for k in range(5): cyl((0, 0, .17+k*.024), .034, .012, DK, ol=.004, bev=.003)
    cyl((0, 0, .09), .085, .11, AC); cyl((0, 0, .02), .06, .06, ST); ball((0, 0, -.01), .035, DK, .006)
part('hub', hub)
def finger():       # 原點＝轉軸（離中心 .05、高 .02），往 +X 張開
    P = lambda r, z: (r-.05, 0, z-.02)
    tube([P(.05, .02), P(.155, -.05), P(.175, -.16), P(.09, -.26)], .017, ST, .007); ball(P(.15, -.045), .026, AC, .006); ball(P(.085, -.268), (.026, .026, .014), ST, .006)
part('finger', finger)
part('stick', lambda: (cyl((0, 0, .12), .02, .24, ST, ol=.006), ball((0, 0, .27), .082, AC)))
part('btn', lambda: cyl((0, 0, .03), .11, .06, mat('#2fb95a', .3, 0, .15), bev=.02))
part('flap', lambda: box((0, 0, -.2), (.48, .012, .4), mat('#9fb3d1', .4), .005, .006))
part('bulb0', lambda: [ball((-.66+k*.165, -.6, 3.3), .042, mat('#ff6b6b', .3, 0, .8), .008) for k in range(0, 9, 2)])
part('bulb1', lambda: [ball((-.66+k*.165, -.6, 3.3), .042, mat('#fff3b0', .3, 0, .8), .008) for k in range(1, 9, 2)])
for k in ('bear', 'rabbit', 'cat', 'chick', 'star', 'capsule'): part('toy_'+k, lambda: plush(k, '#ff00aa', (0, 0, 0)))
for m in bpy.data.materials:
    if m.name.startswith('#ff00aa'): m.name = 'MAIN'+m.name[7:]
for o in list(bpy.data.objects):
    if o.type == 'EMPTY' and o.name.startswith('g'): bpy.data.objects.remove(o)
import addon_utils; addon_utils.enable('io_scene_gltf2')
bpy.ops.export_scene.gltf(filepath='/home/claude/claw/web/claw.glb', export_format='GLB', export_yup=True, export_apply=False, export_texcoords=False, export_animations=False, export_materials='EXPORT', export_draco_mesh_compression_enable=False)
print('RESULT', [ (o.name) for o in bpy.data.objects if o.type=='EMPTY'], sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH'))
