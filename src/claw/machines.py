# 夾娃娃機三種外型：python3 machines.py A|B|C out.png [samples] [scale%]
import bpy, math, random, sys
from mathutils import Vector
which, out = sys.argv[1], sys.argv[2]
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 48
SCALE = int(sys.argv[4]) if len(sys.argv) > 4 else 100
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
    if ol:
        o.data.materials.append(OUTL)
        s = o.modifiers.new('outline', 'SOLIDIFY'); s.thickness = -ol; s.offset = -1; s.use_flip_normals = True; s.material_offset = 1; s.use_rim = False
    return o
def box(c, s, m, r=.05, ol=.012, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if r: b = o.modifiers.new('b', 'BEVEL'); b.width = min(r, min(s)*.49); b.segments = 5; b.harden_normals = False
    return fin(o, m, ol)
def ball(c, s, m, ol=.01, rot=(0, 0, 0)):
    s = (s, s, s) if not hasattr(s, '__len__') else s
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=c, rotation=rot, segments=32, ring_count=20); o = bpy.context.object; o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return fin(o, m, ol)
def cyl(c, r, d, m, axis='z', ol=.01, bev=.01, r2=None):
    rot = {'z': (0, 0, 0), 'x': (0, math.pi/2, 0), 'y': (math.pi/2, 0, 0)}[axis]
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, location=c, rotation=rot, vertices=40)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=d, location=c, rotation=rot, vertices=40)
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
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.119, location=(0, 0, .11), segments=32, ring_count=20); h = bpy.context.object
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

BG = ('#ffffff', '#ffffff')
if which == 'A':      # 粉彩糖果機：圓角、粉紅＋奶油、糖果條紋、愛心
    PK, CR, MT, YL = mat('#ff9dbb', .35), mat('#fff3dc', .4), mat('#8fdcc8', .35), mat('#ffd76b', .3)
    BGC = '#ffe9ef'
    box((0, 0, .1), (1.72, 1.36, .2), CR, .09); box((0, 0, .62), (1.66, 1.3, 1.0), PK, .16)
    interior('#d4f3ff', '#fff0f5'); 
    for i, (x, z) in enumerate([(-.45, 2.35), (.1, 2.5), (.5, 2.2), (-.15, 2.05)]): star((x, .56, z), .07, mat('#ffffff', .8), .006, 0)
    chute(mat('#ffd9e4', .4)); pile(4, ['#ffb3c4', '#fff3dc', '#a8dcff', '#ffe08a', '#c9b6ff', '#a9e8c9'], ['bear', 'rabbit', 'cat', 'chick', 'capsule', 'star'], big=('bear', '#ffc58f', (.3, -.02, 1.36), -.15, 1.35))
    claw(-.18, -.05, 2.62, 2.18, '#ff7fa5')
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx*.76, sy*.58, 1.94), .055, 1.62, CR, ol=.012)
        for k in range(8): cyl((sx*.76, -.58, 1.25+k*.2), .058, .07, PK, ol=0, bev=0)
    box((0, 0, 1.12), (1.72, 1.36, .12), CR, .06); box((0, 0, 2.86), (1.78, 1.42, .34), PK, .16); box((0, 0, 2.7), (1.7, 1.34, .08), CR, .04)
    # 扇形遮陽棚
    for k in range(9):
        x = -.72+k*.18; ball((x, -.7, 2.7), (.09, .035, .09), CR if k % 2 else MT, .01)
    # 招牌：圓牌＋字＋兩根棒棒糖
    box((0, -.42, 3.24), (1.12, .16, .46), CR, .2); text('夾娃娃', (0, -.515, 3.24), .56, mat('#ff5c8c', .3), .02, 0)
    for sx in (-1, 1):
        cyl((sx*.7, -.42, 3.12), .02, .3, mat('#ffffff', .4)); 
        for r, h in ((.16, '#ff8fb1'), (.115, '#ffffff'), (.075, '#8fdcc8'), (.035, '#ffffff')): cyl((sx*.7, -.42-(.16-r)*.18, 3.36), r, .07, mat(h, .3), 'y', .012 if r == .16 else 0)
    box((0, -.86, 1.03), (1.36, .46, .14), CR, .06, rot=(math.radians(8), 0, 0)); joystick((-.32, -.88, 1.09), '#ff6d97'); button((.3, -.88, 1.09), '#ffb52e', .1)
    door(-.4, -.67, .52, .56, .5, '#fff3dc')
    # 愛心燈牌
    for sx in (-1, 1): ball((.42+sx*.062, -.665, .6), (.1, .03, .1), mat('#ffffff', .3), .012, (0, sx*.5, 0))
    e = cyl((.42, -.668, .5), .135, .05, mat('#ffffff', .3), 'y', 0, .0, None); bpy.data.objects.remove(e)
    d = box((.42, -.668, .545), (.17, .05, .17), mat('#ffffff', .3), .03, .012, (0, math.radians(45), 0))
    for x, y in ((-.7, -.5), (.7, -.5)): cyl((x, y, .0), .07, .06, MT)
elif which == 'B':    # 台灣街邊機台：方正、深藍機身、霓虹燈條、大搖桿、投幣口、保夾燈牌
    NV, YE, RD, WH = mat('#27408b', .35), mat('#ffd02e', .3), mat('#ee3b3b', .3), mat('#f4f6fb', .35)
    BGC = '#e4ebfa'; NP, NC = mat('#ff4fa3', .3, 0, 2.2), mat('#35d6ff', .3, 0, 2.0)
    box((0, 0, .08), (1.68, 1.32, .16), mat('#2b2f42', .5), .02); box((0, 0, .62), (1.66, 1.3, 1.0), NV, .035)
    interior('#fff2c4', '#ffe27a')
    for k in range(9): 
        a = math.radians(-60+k*15); box((math.sin(a)*.0, .575, 1.95), (.05, .012, 1.35), mat('#ffdf7e', .8), 0, 0, (0, a, 0)) if k % 2 == 0 else None
    chute(mat('#ffb3b3', .4)); pile(9, ['#ff8a8a', '#7cc4ff', '#ffd76b', '#9be08c', '#ffa9d0', '#c6a7ff'], ['cat', 'bear', 'chick', 'capsule', 'rabbit', 'star'], big=('cat', '#ffffff', (.28, -.02, 1.36), -.12, 1.35))
    claw(-.18, -.05, 2.62, 2.18, '#ee3b3b')
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx*.77, sy*.59, 1.94), (.11, .11, 1.66), WH, .015)
        box((sx*.77, -.655, 1.94), (.035, .025, 1.5), NP if sx < 0 else NC, .01, .008)
    box((0, 0, 1.13), (1.7, 1.34, .1), WH, .02); box((0, 0, 2.98), (1.7, 1.34, .56), NV, .035)
    box((0, -.67, 2.98), (1.5, .06, .42), YE, .03); text('保證取物', (0, -.71, 2.98), .6, RD, .02, 0)
    for z in (2.74, 3.22): box((0, -.69, z), (1.62, .035, .035), NC if z < 3 else NP, .01, .008)
    for k in range(9): ball((-.66+k*.165, -.6, 3.3), .042, mat('#fff3b0' if k % 2 else '#ff6b6b', .2, 0, 1.6), .008)
    box((0, -.86, 1.02), (1.5, .48, .16), WH, .025, rot=(math.radians(8), 0, 0)); box((0, -1.09, .95), (1.5, .035, .08), RD, .01)
    joystick((-.36, -.88, 1.1), '#ee3b3b', 1.3); button((.32, -.88, 1.1), '#2fb95a', .11)
    door(-.42, -.665, .5, .6, .46, '#f4f6fb', '#1b2036')
    box((.42, -.665, .5), (.46, .06, .6), mat('#c9d0de', .3, .5), .02); box((.42, -.7, .68), (.3, .03, .1), mat('#2b2f42', .4), .01, .006); text('10點', (.42, -.722, .68), .16, mat('#7dffb0', .3, 0, 1.4), .004, 0)
    box((.36, -.705, .47), (.05, .03, .16), mat('#2b2f42', .4), .01, .006); cyl((.5, -.71, .47), .055, .03, YE, 'y', .008); box((.42, -.7, .3), (.22, .03, .1), mat('#2b2f42', .4), .01, .006)
else:                 # 動物造型機：整台就是一隻大熊，肚子是櫥窗、兩手抱著機台
    F, F2, CM, PD, BL = mat('#c98f5c', .6), mat('#b47c48', .6), mat('#f8e4c4', .6), mat('#eeb09c', .6), mat('#5aa9e6', .35)
    BGC = '#fdeedd'
    box((0, 0, .6), (1.72, 1.34, 1.1), F, .26)
    interior('#d9f2dc', '#eaf7d8')
    for x, z, r in ((-.5, 2.4, .1), (-.38, 2.44, .13), (-.25, 2.4, .1), (.35, 2.2, .09), (.46, 2.23, .12), (.58, 2.2, .09)): ball((x, .57, z), (r, .012, r*.8), mat('#ffffff', .9), 0)
    chute(mat('#ffe2b8', .4)); pile(12, ['#ffb3c4', '#a8dcff', '#ffe08a', '#c9b6ff', '#a9e8c9', '#ffc58f'], ['rabbit', 'chick', 'capsule', 'cat', 'star', 'bear'], big=('rabbit', '#ffffff', (.28, -.02, 1.36), -.12, 1.35))
    claw(-.18, -.05, 2.62, 2.18, '#5aa9e6')
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx*.76, sy*.58, 1.94), .075, 1.62, F, ol=.012)
    box((0, 0, 1.13), (1.74, 1.36, .13), CM, .06)
    box((0, 0, 2.78), (1.76, 1.38, .16), F, .07)
    # 頭
    ball((0, -.02, 3.08), (.98, .74, .56), F, .014)
    for sx in (-1, 1):
        ball((sx*.7, .02, 3.52), (.25, .14, .25), F, .014); ball((sx*.7, -.1, 3.52), (.15, .06, .15), PD, 0)
        ball((sx*.34, -.68, 3.16), (.066, .04, .085), BLK, 0); ball((sx*.34+.022, -.722, 3.2), .022, mat('#ffffff', .3, 0, .8), 0); ball((sx*.34-.02, -.718, 3.125), .01, mat('#ffffff', .3, 0, .8), 0)
        ball((sx*.56, -.6, 2.98), (.1, .035, .062), mat('#ff9d9d', .8), 0, (0, 0, sx*.45))
        tube([(sx*.42, -.665, 3.31), (sx*.34, -.67, 3.335), (sx*.25, -.69, 3.315)], .017, mat('#7a4a26'), 0)
        # 手臂抱著前面檯面、腳
        tube([(sx*.88, -.1, 1.5), (sx*1.0, -.5, 1.28), (sx*.84, -.9, 1.13)], .15, F, .014); ball((sx*.8, -.95, 1.13), (.17, .15, .15), F, .014)
        ball((sx*.56, -.74, .2), (.27, .22, .21), F2, .014); ball((sx*.56, -.94, .2), (.13, .045, .1), PD, 0)
        for k in (-1, 0, 1): ball((sx*.56+k*.095, -.915, .335-abs(k)*.025), (.034, .03, .034), PD, 0)
    ball((0, -.7, 2.96), (.27, .17, .19), CM, .012); ball((0, -.87, 3.04), (.085, .05, .06), BLK, 0); ball((-.025, -.91, 3.065), (.024, .012, .014), mat('#ffffff', .3, 0, .8), 0)
    tube([(-.1, -.852, 2.915), (-.05, -.875, 2.885), (0, -.88, 2.915), (.05, -.875, 2.885), (.1, -.852, 2.915)], .012, BLK, 0)
    # 領結
    for sx in (-1, 1): ball((sx*.14, -.76, 2.74), (.145, .06, .09), BL, .012, (0, sx*-.25, 0))
    ball((0, -.8, 2.74), (.055, .055, .06), mat('#ffd76b', .3), .01)
    box((0, -.84, 1.02), (1.26, .44, .15), CM, .06, rot=(math.radians(8), 0, 0)); joystick((-.28, -.88, 1.09), '#5aa9e6'); button((.28, -.88, 1.09), '#ff7a59', .1)
    door(0, -.68, .6, .6, .46, '#f8e4c4')
glass = glass_mat('#eefaff', .07)
for c, s in (((0, -.6, 1.94), (1.42, .01, 1.5)),): box(c, s, glass, 0, 0)
g2 = glass_mat('#ffffff', .22)   # 玻璃上的斜向反光
for x, w in ((.34, .11), (.52, .045)): box((x, -.612, 1.98), (w, .004, 1.35), g2, 0, 0, (0, math.radians(16), 0))

# 地板＋背景＋燈
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -.02)); fin(bpy.context.object, mat(BGC, .95), 0); bpy.context.object.is_shadow_catcher = True; sc.render.film_transparent = True
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = lin(BGC); w.node_tree.nodes['Background'].inputs[1].default_value = .62
def area(loc, tgt, e, size):
    bpy.ops.object.light_add(type='AREA', location=loc); L = bpy.context.object; L.data.energy = e; L.data.size = size; L.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-3.2, -5, 5.5), (0, 0, 1.6), 360, 3); area((4, -3.5, 3), (0, 0, 1.6), 120, 3); area((0, -.1, 2.66), (0, .1, 1), 14, .9)
loc, tgt = Vector((1.75, -8.6, 3.05)), Vector((0.02, -.1, 1.76))
bpy.ops.object.camera_add(location=loc); cam = bpy.context.object; cam.rotation_euler = (tgt-loc).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 72; sc.camera = cam
r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = 900, 1300, SCALE
c = sc.cycles; c.samples = SAMPLES; c.use_denoising = True; c.device = 'CPU'; c.max_bounces = 4; c.transparent_max_bounces = 24; c.use_adaptive_sampling = True
sc.view_settings.view_transform = 'Standard'; r.filepath = out
import time; t = time.time(); bpy.ops.render.render(write_still=True); print('RESULT', which, round(time.time()-t, 1), 's objs', len(bpy.data.objects))
