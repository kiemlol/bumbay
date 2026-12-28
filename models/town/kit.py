"""Vịnh Bông model library, in metres. Run from the repository root with Blender 4.3."""

import os, sys, contextlib
from math import *
from mathutils import Vector, Euler, Matrix
import bpy, bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.modules["kit"] = sys.modules[__name__]
models = {}
basis = Matrix.Identity(4)
fine = 0
zero = (0, 0, 0)


def asset(name):
    global current
    assert name not in models, name
    models[name] = current = []


@contextlib.contextmanager
def detail():
    global fine
    fine += 1
    try:
        yield
    finally:
        fine -= 1


@contextlib.contextmanager
def transform(offset=zero, rot=zero, scale=(1, 1, 1)):
    global basis
    old = basis
    basis = old @ Matrix.LocRotScale(Vector(offset), Euler(rot, "XYZ"), Vector(scale))
    try:
        yield
    finally:
        basis = old


def mesh(color, verts, faces, smooth=False):
    pts = [basis @ Vector(v) for v in verts]
    colors = color if isinstance(color, list) else [color] * len(faces)
    assert len(colors) == len(faces)
    current.append((pts, faces, colors, smooth, fine))


def box(color, center, size, bevel=0, rot=zero):
    hs = [x / 2 for x in size]
    b = max(0, min(bevel, min(hs) * 0.98))
    vs = []
    fs = []
    lookup = {}
    for i in range(8):
        for j in range(3 if b else 1):
            lookup[i, j] = len(vs)
            vs.append(tuple((1 if i >> k & 1 else -1) * (hs[k] - (b if j != k else 0)) for k in range(3)))
    for k in range(3):
        for side in range(2):
            i = side << k
            p, q = 1 << ((k + 1) % 3), 1 << ((k + 2) % 3)
            f = [lookup[m, k if b else 0] for m in [i, i + p, i + p + q, i + q]]
            fs.append(f if side else f[::-1])
    if b:
        for i in range(8):
            fs.append(tuple(lookup[i, j] for j in range(3)))
            for k in range(3):
                if i >> k & 1:
                    continue
                u, v = (k + 1) % 3, (k + 2) % 3
                j = i + (1 << k)
                fs.append([lookup[i, u], lookup[i, v], lookup[j, v], lookup[j, u]])
    with transform(center, rot):
        mesh(color, vs, fs)


def _surface(color, rows, closed=False, caps=False):
    pts = []
    idx = []
    faces = []
    for row in rows:
        idx.append(list(range(len(pts), len(pts) + len(row))))
        pts.extend(row)
    for k in range(len(idx) if closed else len(idx) - 1):
        a, b = idx[k], idx[(k + 1) % len(idx)]
        for j in range(max(len(a), len(b))):
            f = list(
                dict.fromkeys([a[j % len(a)], a[(j + 1) % len(a)], b[(j + 1) % len(b)], b[j % len(b)]])
            )
            if len(f) > 2:
                faces.append(f)
    if caps:
        if len(idx[0]) > 2:
            faces.append(idx[0][::-1])
        if len(idx[-1]) > 2:
            faces.append(idx[-1])
    mesh(color, pts, faces, True)


def lathe(color, center, profile, n=24):
    with transform(center):
        _surface(
            color,
            [
                [(r * sin(tau * i / n), y, r * cos(tau * i / n)) for i in range(n)]
                if abs(r) > 1e-7
                else [(0, y, 0)]
                for r, y in profile
            ],
        )


def ell(color, center, radii, n=12, rings=7, rot=zero):
    with transform(center, rot, radii):
        lathe(color, zero, [(sin(pi * i / rings), -cos(pi * i / rings)) for i in range(rings + 1)], n)


def _circle(c, axis, u, r, n):
    if r == 0:
        return [c]
    v = axis.cross(u)
    return [c + (u * cos(tau * j / n) + v * sin(tau * j / n)) * r for j in range(n)]


def post(color, a, b, radius, end=None, n=10):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    if axis.length < 0.1:
        return
    u = axis.orthogonal().normalized()
    _surface(
        color,
        [_circle(a, axis, u, radius, n), _circle(b, axis, u, radius if end is None else end, n)],
        caps=True,
    )


def tube(color, points, radius, n=7, closed=False):
    ps = [Vector(p) for p in points]
    if (ps[-1] - ps[0]).length < 1e-5:
        ps.pop()
        closed = True
    rows = []
    for i, p in enumerate(ps):
        a = (ps[(i + 1) % len(ps)] - p).normalized() if closed or i < len(ps) - 1 else Vector()
        b = (p - ps[i - 1]).normalized() if closed or i else Vector()
        axis = (a + b).normalized()
        if not i:
            u = axis.orthogonal().normalized()
        else:
            u = (u - axis * u.dot(axis)).normalized()
        rows.append(_circle(p, axis, u, radius, n))
    _surface(color, rows, closed, not closed)


def ring(color, center, radius, thick, axis="y", n=32, sides=6):
    with transform(center, {"y": zero, "x": (0, 0, pi / 2), "z": (pi / 2, 0, 0)}[axis]):
        _surface(
            color,
            [
                [
                    (
                        (radius + thick * cos(tau * j / sides)) * sin(tau * i / n),
                        thick * sin(tau * j / sides),
                        (radius + thick * cos(tau * j / sides)) * cos(tau * i / n),
                    )
                    for i in range(n)
                ]
                for j in range(sides)
            ],
            True,
        )


def label(color, value, center, height, depth=0.045, rot=zero):
    curve = bpy.data.curves.new("Text", "FONT")
    curve.body = value
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.font = bpy.data.fonts.load(
        "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf", check_existing=True
    )
    curve.resolution_u = 3
    curve.extrude = depth / 2
    obj = bpy.data.objects.new("Lettering", curve)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.update()
    geo = obj.to_mesh()
    with transform(center, rot, (height * 1.36, height * 1.36, 1)):
        mesh(color, [v.co for v in geo.vertices], [tuple(p.vertices) for p in geo.polygons])
    obj.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(curve)


def construct(name, parts, far):
    vs = []
    fs = []
    colors = []
    smooth = []
    for pts, faces, paint, soft, small in parts:
        if far and small:
            continue
        base = len(vs)
        vs.extend((x, -z, y) for x, y, z in pts)
        fs.extend([[base + k for k in face] for face in faces])
        colors.extend(paint)
        smooth.extend([soft] * len(faces))
    if not fs:
        return
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(vs, [], fs)
    palette = {}
    attr = geo.color_attributes.new(name="Pigment", type="BYTE_COLOR", domain="CORNER")
    for face, c, s in zip(geo.polygons, colors, smooth):
        if c not in palette:
            palette[c] = tuple(x / 255 for x in bytes.fromhex(c.lstrip("#"))) + (1.0,)
        face.use_smooth = s
        for j in face.loop_indices:
            attr.data[j].color_srgb = palette[c]
    # Decimating a posed garment can leave duplicate triangles. Attach paint
    # first so validation removes matching loop colours with those triangles.
    geo.validate()
    geo.update()
    bm = bmesh.new()
    bm.from_mesh(geo)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for e in bm.edges:
        if e.is_manifold and e.calc_face_angle(0) > 1.12:
            e.smooth = False
    bm.to_mesh(geo)
    bm.free()
    geo.update()
    obj = bpy.data.objects.new(name, geo)
    bpy.context.collection.objects.link(obj)
    return obj


if __name__ == "__main__":
    import importlib

    args = sys.argv[sys.argv.index("--") + 1 :]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    export = args == ["export"]
    for mod in (
        ["shops", "landmarks", "flora", "pier", "festival", "quayside", "changing"] if export else args
    ):
        importlib.import_module(mod).build()
    if export:
        import pack

        pack.save(models, construct)
    else:
        for name, parts in models.items():
            obj = construct(name, parts, False)
            print(name, len(obj.data.loop_triangles), list(obj.dimensions))
