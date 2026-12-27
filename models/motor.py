"""Shared millimetre lofts, finish and glTF export for the two road bikes."""

import bpy
import bmesh
import gzip
import sys
from pathlib import Path
from collections import defaultdict
from math import sin, cos, pi, copysign, tau, sqrt
from mathutils import Vector as V

root = Path(__file__).resolve().parent.parent
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
web = "web" in args
bpy.ops.wm.read_factory_settings(use_empty=True)
C = bpy.context
scene = C.scene
scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0
sides = (-1, 1)


def res(a, b):
    return a if web else b


def paint(name, h, metal=0.0, rough=0.36, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = True
    rgb = tuple((v / 255) ** 2.2 for v in bytes.fromhex(h)) + (1,)
    m.diffuse_color = rgb
    m.roughness = rough
    m.metallic = metal
    bs = m.node_tree.nodes.get("Principled BSDF").inputs
    bs["Base Color"].default_value = rgb
    bs["Metallic"].default_value = metal
    bs["Roughness"].default_value = rough
    if name == "Smoked lens":
        bs["Alpha"].default_value = 0.36
        m.surface_render_method = "BLENDED"
        m.use_backface_culling = True
    if glow:
        bs["Emission Color"].default_value = rgb
        bs["Emission Strength"].default_value = glow
    if name == "Pearl":
        bs["Coat Weight"].default_value = 0.32
        bs["Coat Roughness"].default_value = 0.2
    return m


pearl = paint("Pearl", "f4f5f9", 0.16, 0.285)
edge = paint("Skirt", "c6c9d2", 0.29, 0.32)
rubber = paint("Tire", "191921", 0, 0.68)
tread = paint("Tread", "222228", 0, 0.59)
dark = paint("Graphite", "22232c", 0.13, 0.39)
leather = paint("Saddle", "302e33", 0.0, 0.54)
trim = paint("Piping", "494750", 0.12, 0.53)
black = paint("Onyx", "151721", 0.25, 0.205)
grey = paint("Titanium", "545765", 0.56, 0.32)
steel = paint("Aluminium", "b8bdc5", 0.61, 0.3)
chrome = paint("Chrome", "dee3ec", 0.85, 0.185)
glass = paint("Reflector", "91a5be", 0.64, 0.165)
light = paint("Daylight", "daefff", 0.27, 0.18, 0.51)
led = paint("LED", "f4fcff", 0.11, 0.19, 1.55)
red = paint("Brake", "eb152a", 0.28, 0.235, 0.43)
wine = paint("Ruby", "8d101e", 0.34, 0.22)
amber = paint("Turn", "ffac37", 0.18, 0.24, 0.33)
lens = paint("Smoked lens", "536581", 0.53, 0.13)
lcd = paint("Display", "283a50", 0.25, 0.22)

# Hard parts pivot about their actual axles. Inclination of the fork is
# handled separately from wheel roll, so the caliper stays on the slider.
nodes = {}
buffers = defaultdict(lambda: ([], []))


def xyz(p):
    x, y, z = p
    return V((x, -z, y)) * 0.001


def assembly(name, at=(0, 0, 0), parent=None):
    global frame
    o = bpy.data.objects.new(name, None)
    o.empty_display_type = "PLAIN_AXES"
    o.empty_display_size = 0.035
    C.collection.objects.link(o)
    if parent:
        o.parent = nodes[parent][0]
    o.location = xyz(at) - (xyz(nodes[parent][1]) if parent else V())
    nodes[name] = (o, at)
    frame = name


def part(label):
    global section
    section = label


def mesh(mat, vs, fs):
    v, f = buffers[frame, frame if web else section, mat]
    n = len(v)
    v.extend(vs)
    f.extend(tuple(n + i for i in face) for face in fs)


def shell(mat, rows, loop=False, cap=True, wrap=True):
    k = len(rows)
    n = len(rows[0])
    fs = []
    for j in range(k if loop else k - 1):
        a, b = j * n, ((j + 1) % k) * n
        for i in range(n if wrap else n - 1):
            h = (i + 1) % n
            fs.append((a + i, a + h, b + h, b + i))
    if not loop and cap:
        fs.extend([tuple(reversed(range(n))), tuple(range((k - 1) * n, k * n))])
    mesh(mat, [p for r in rows for p in r], fs)


def sample(rows, n=1, closed=False):
    if n == 1:
        return rows
    out = []
    for i in range(len(rows) if closed else len(rows) - 1):
        a, b, c, d = [
            rows[k % len(rows) if closed else min(max(0, k), len(rows) - 1)] for k in range(i - 1, i + 3)
        ]
        for j in range(n):
            t = j / n
            # centripetal-looking cubic with bounded tangents at the ends
            out.append(
                tuple(
                    b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
                    for a, b, c, d in zip(a, b, c, d)
                )
            )
    if not closed:
        out.append(rows[-1])
    return out


def ring(n):
    return [(cos(tau * i / n), sin(tau * i / n)) for i in range(n)]


def power(v, w):
    return copysign(abs(v) ** w, v)


# Streamlined superellipse sections. Rows are station, two centre
# coordinates, two radii. Allow the shoulder to pull back from the nose.
def loft(mat, rows, axis="z", shape=0.72, n=None, steps=None, warp=None):
    pts = []
    circle = ring(n or res(20, 40))
    for row in sample(rows, steps or res(2, 4)):
        z, x, y, a, b = row[:5]
        rim = []
        for s, t in circle:
            u, v = power(s, shape), power(t, shape)
            p = x + a * u, y + b * v, z
            if warp:
                p = warp(p, u, v, row)
            i, j, k = p
            rim.append((i, j, k) if axis == "z" else (i, k, j) if axis == "y" else (k, i, j))
        pts.append(rim)
    shell(mat, pts)


def pipe(mat, path, r, n=None, steps=1, loop=False, bevel=0):
    path = [[*p, r if isinstance(r, (float, int)) else r[j]] for j, p in enumerate(path)]
    if web and n and n > 8:
        n = max(8, round(0.69 * n))
    if web and steps > 2:
        steps = 2
    if bevel:
        for i in (0, -1):
            p = V(path[i][:3])
            d = path[i][-1]
            q = V(path[1 if i == 0 else -2][:3])
            path[i] = [*p, d - bevel]
            path.insert(1 if i == 0 else -1, [*p.lerp(q, bevel / (p - q).length), d])
    path = sample(path, steps, loop)
    pts = [V(p[:3]) for p in path]
    rings = []
    side = None
    for i, p in enumerate(pts):
        z = (
            pts[(i + 1) % len(pts) if loop else min(i + 1, len(pts) - 1)] - pts[i - 1 if loop or i else 0]
        ).normalized()
        if side is None:
            side = z.orthogonal().normalized()
        w = z.cross(side).normalized()
        side = w.cross(z)
        rings.append([p + (side * a + w * b) * path[i][-1] for a, b in ring(n or res(6, 14))])
    shell(mat, rings, loop)


def rod(mat, a, b, r, n=None, bevel=0):
    pipe(mat, [a, b], r, n, bevel=bevel)


def oval(mat, x, y, z, a, b, c, n=None, shape=1):
    n = min(10, n or 10) if web else (n or 24)
    loft(
        mat,
        [
            (y + b * power(sin(u), shape), x, z, a * power(cos(u), shape), c * power(cos(u), shape))
            for u in [(i / (n // 2) - 0.5) * (pi - 0.002) for i in range(n // 2 + 1)]
        ],
        "y",
        shape,
        n,
        1,
    )


def edgeplate(mat, outline, vec, bevel=1, steps=1):
    pts = [V(p) for p in sample(outline, steps, True)]
    center = sum(pts, V()) / len(pts)
    vec = V(vec)
    shell(
        mat,
        [
            [p.lerp(center, k) + vec * t for p in pts]
            for k, t in ((bevel * 0.04, 0), (0, 0.25), (0, 0.75), (bevel * 0.04, 1))
        ],
    )


def turn(mat, z0, y0, profile, n=None, x0=0):
    shell(
        mat,
        [[(x0 + x, y0 + r * c, z0 + r * s) for c, s in ring(n or res(36, 96))] for x, r in profile],
        True,
    )


def fastener(x, y, z, r=6, s=1):
    rod(chrome, (x, y, z), (x + s * 3, y, z), r * 1.2, 12)
    rod(steel, (x + s * 2, y, z), (x + s * 6, y, z), r, 6, 1)
    rod(dark, (x + s * 5, y, z), (x + s * 6.5, y, z), r * 0.48, 6)


# Vector enamel inlays. Convert glyphs to geometry, no font references
# are required to open the file in Blender or in a glTF viewer.
def letters(txt, origin, horiz, up, m, italic=False):
    shape = bpy.data.curves.new("Script", "FONT")
    shape.body = txt
    shape.align_x = "CENTER"
    shape.align_y = "CENTER"
    shape.resolution_u = 3
    shape.shear = 0.27 if italic else 0
    shape.extrude = 0.025
    shape.offset = 0.006
    obj = bpy.data.objects.new("type", shape)
    C.collection.objects.link(obj)
    C.view_layer.update()
    geo = obj.to_mesh()
    geo.calc_loop_triangles()
    norm = V(horiz).cross(V(up)).normalized()
    verts = [
        V(origin) + v.co.x * V(horiz) + v.co.y * V(up) + v.co.z * norm * V(up).length for v in geo.vertices
    ]
    mesh(m, verts, [tuple(t.vertices) for t in geo.loop_triangles])
    obj.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)


def finish():
    for (parent, label, mat), (vertices, faces) in buffers.items():
        me = bpy.data.meshes.new(label)
        origin = xyz(nodes[parent][1])
        me.from_pydata([xyz(p) - origin for p in vertices], [], faces)
        me.validate()
        me.update()
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        for e in bm.edges:
            if e.is_manifold:
                e.smooth = e.calc_face_angle() < 0.8
        for f in bm.faces:
            f.smooth = True
        bm.to_mesh(me)
        bm.free()
        me.materials.append(mat)
        o = bpy.data.objects.new(label + " - " + mat.name, me)
        C.collection.objects.link(o)
        o.parent = nodes[parent][0]
    C.view_layer.update()


def glb(file):
    bpy.ops.export_scene.gltf(
        filepath=str(file),
        export_format="GLB",
        export_cameras=False,
        export_lights=False,
        export_yup=True,
        export_texcoords=not web,
        export_tangents=False,
    )


def select(name):
    global frame
    frame = name
