"""Build the Bump Bay plush crew, bind rigid parts and bake vertex occlusion.
Coordinates below are game coordinates: +Y is up, +Z is facing the camera.
Run via npm run models:portraits (Blender 4.3+).
"""

import math
from functools import lru_cache
import os
import sys

import bpy
from mathutils import Vector, Euler, Quaternion
from mathutils.bvhtree import BVHTree
from math import sin, cos, pi, sqrt

bpy.ops.wm.read_factory_settings(use_empty=True)
folder = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, folder)
from breeds import PORTRAITS


def vec(p):
    return Vector((p[0], -p[2], p[1]))


@lru_cache(None)
def col(h):
    return [((int(h[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)]


W = "fff7e6"
white = "fffdf8"
black = "30212b"
shine = "ffffff"
blush = "ff8582"
pink = "ff6580"
orange = "ef8736"
honey = "ffb137"
ochre = "de621c"
navy = "24243b"
fur = "302d3c"
yellow = "ffcd26"
blue = "1672f1"
mint = "08c6aa"
rose = "ff8ebb"
cotton = "ffadc0"
lilac = "f65791"
red = "f12c3d"
gold = "ffcd37"


def empty(name, p, parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    o.location = vec(p) - (parent.matrix_world.translation if parent else Vector())
    o.empty_display_size = 0.1
    bpy.context.view_layer.update()
    return o


def bone(name, p, parent=None):
    global part, verts, tris, colors
    flush()
    part = empty(name, p, parent if parent else root)
    verts = []
    tris = []
    colors = []
    return part


def flush(label=None):
    if not verts:
        return
    mesh = bpy.data.meshes.new(part.name)
    mesh.from_pydata(verts, [], tris)
    mesh.update()
    for p in mesh.polygons:
        p.use_smooth = True
    c = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
    tree = BVHTree.FromPolygons(verts, tris)
    for i, v in enumerate(mesh.vertices):
        n = v.normal
        light = 0
        if bake and colors[i] != shine:
            # low-discrepancy rays on the hemisphere of each vertex
            mat = n.to_track_quat("Z", "Y").to_matrix()
            for d in rays:
                dist = tree.ray_cast(v.co + n * 0.002, mat @ d, 0.25)[3]
                if dist is not None:
                    light += 1 - dist * 4
        ao = 1 - 0.46 * light / len(rays)
        a, b, d = col(colors[i]) if isinstance(colors[i], str) else colors[i]
        c.data[i].color = (a * ao, b * ao**1.18, d * ao**1.2, 1)
    obj = bpy.data.objects.new(label or part.name + "Skin", mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = part


def add(points, faces, h):
    idx = len(verts)
    verts.extend([p - part.matrix_world.translation for p in points])
    colors.extend([h] * len(points))
    tris.extend([tuple(idx + i for i in f) for f in faces])


def pw(x, a):
    return math.copysign(abs(x) ** a, x)


def ball(p, r, h, rot=(0, 0, 0), e=1, t=0, n=20, warp=None):
    mat = Euler((rot[0], -rot[2], rot[1]), "XZY").to_matrix()
    pts = []
    faces = []
    m = n * 2 // 3
    for j in range(m + 1):
        a = pi * (j / m - 0.5)
        y = pw(sin(a), e)
        w = pw(cos(a), e) * (1 - t * y)
        for i in range(n):
            b = i * 2 * pi / n
            x, z = pw(cos(b), e) * w, pw(sin(b), e) * w
            if warp:
                x, y2, z = warp(x, y, z)
            else:
                y2 = y
            pts.append(vec(p) + mat @ vec((x * r[0], y2 * r[1], z * r[2])))
            if j:
                k = (j - 1) * n + i
                neighbour = (j - 1) * n + (i + 1) % n
                faces.append((k, k + n, neighbour + n, neighbour))
    add(pts, faces, h)


def dot(x, y, z, r, h, n=14):
    ball((x, y, z), (r, r, r), h, n=n)


def line(path, r, h, n=10):
    pts = []
    faces = []
    path = list(map(vec, path))
    for j, p in enumerate(path):
        v = (path[min(j + 1, len(path) - 1)] - path[max(j - 1, 0)]).normalized()
        a = v.cross(Vector((0, 1, 0.02))).normalized()
        b = v.cross(a)
        for i in range(n):
            t = 2 * pi * i / n
            pts.append(p + (a * cos(t) + b * sin(t)) * r)
            if j:
                k = (j - 1) * n + i
                neighbour = (j - 1) * n + (i + 1) % n
                faces.append((k, neighbour, neighbour + n, k + n))
    add(pts, faces, h)
    for p in [path[0], path[-1]]:
        dot(p.x, p.z, -p.y, r, h, 10)


def mix(a, b, f):
    f = max(0, min(f, 1))
    return tuple(x + (y - x) * f for x, y in zip(a, b))


def ramp(a, b, x):
    u = max(0, min(1, (x - a) / (b - a)))
    return u * u * (3 - 2 * u)


def spot(x, y, rx, ry):
    return math.exp(-((x / rx) ** 2 + (y / ry) ** 2) * 1.38)


def loft(profile, emit, paint, segments=72, divisions=4, lining=None):
    # A closed latitude grid with a single vertex at each pole. Sample a
    # cubic spline through the cross sections, interpolating all axes at once.
    rows = []
    for j in range(len(profile) - 1):
        a, b, c, d = [profile[max(0, min(k, len(profile) - 1))] for k in (j - 1, j, j + 1, j + 2)]
        for k in range(divisions):
            t = k / divisions
            rows.append(
                tuple(
                    b
                    + 0.5
                    * t
                    * ((c - a) + t * ((2 * a - 5 * b + 4 * c - d) + t * (3 * b - 3 * c + d - a)))
                    for a, b, c, d in zip(a, b, c, d)
                )
            )
    rows.append(profile[-1])
    points, shades, faces = [], [], []
    prev = []
    for j, row in enumerate(rows):
        ring = []
        for k in range(1 if j == 0 or j == len(rows) - 1 else segments):
            angle = 2 * pi * k / segments
            p = emit(row, angle)
            ring.append(len(points))
            points.append(vec(p))
            shades.append(lining(row, angle) if lining else paint(*p))
        if j:
            for k in range(segments):
                a, b = prev[k % len(prev)], prev[(k + 1) % len(prev)]
                c, d = ring[(k + 1) % len(ring)], ring[k % len(ring)]
                faces.append((a, c, d) if a == b else (a, b, c) if c == d else (a, b, c, d))
        prev = ring
    add(points, faces, shades[0])
    colors[-len(points) :] = shades


# y, half breadth, half depth and centre of each cross-section. Eye, hat
# and muzzle coordinates are kept in head space, independent of proportions.
HINGE = 1.723
FACE_Y = 1.37


def snout(x, y, animal):
    dog, bunny, duck, bear = animal
    length, width, fullness, height = portrait.muzzle
    ex, ey = portrait.eyes[:2]
    muzzle = spot(x, y - height, width, 0.258 if dog or bear else 0.223)
    jowl = spot(abs(x) - 0.165, y - 1.766, 0.202, 0.166)
    cheek = spot(abs(x) - 0.522, y - height, 0.238, 0.148)
    orbit = spot(abs(x) - ex, y - ey, 0.132, 0.149)
    return (
        muzzle * length
        + (0.022 if duck else 0.088 if root.name in ("Tiger", "Calico") else 0.052) * jowl
        + fullness * cheek
        - 0.023 * orbit
    )


def front(x, y, animal):
    # Evaluate the same spline as the skin, for flush inset eyes and seams.
    i = next((i for i in range(len(CROWN) - 1) if CROWN[i + 1][0] >= y), len(CROWN) - 2)
    a, b, c, d = [CROWN[max(0, min(j, len(CROWN) - 1))] for j in (i - 1, i, i + 1, i + 2)]
    lo, hi = 0, 1
    for _ in range(14):
        t = (lo + hi) * 0.5
        h, w, r, z = [
            b + 0.5 * t * ((c - a) + t * ((2 * a - 5 * b + 4 * c - d) + t * (3 * b - 3 * c + d - a)))
            for a, b, c, d in zip(a, b, c, d)
        ]
        if h < y:
            lo = t
        else:
            hi = t
    return z + r * max(0, 1 - abs(x / w) ** power) ** (1 / power) + snout(x, y, animal)


# Keep the new animals in their own editable collection. Each painter
# works in the rest coordinates used by the continuous neck / cheek skin.
friends = [
    ("Calico", "fff3db", W, "ffedd4"),
    ("Tiger", "ff9e2b", "fff0cb", "ff9c32"),
    ("Firefox", "d85a33", "4d2c35", "56353b"),
    ("Koala", "a5accc", "dddafa", "a5accc"),
    ("Fawn", "d88b55", "754738", "dc9159"),
    ("Elephant", "8dc8df", "c1e8ed", "8dc8df"),
]
new_names = {row[0] for row in friends}
paintbox = {
    k: col(k)
    for k in [
        "fff4de",
        "ff9938",
        "442b33",
        "392f3c",
        "f7ca7a",
        "753c2a",
        "a4dfef",
        "fffdf7",
        "e68e4c",
        "ff8e86",
    ]
}


def markings(name, current, u, y, d, front, rough):
    x = abs(u)

    def ellipse(a, b, w, h):
        return ramp(1.22, 0.76, ((x - a) / w) ** 2 + ((y - b) / h) ** 2 + rough)

    muzzle = max(ellipse(0, 1.78, 0.423, 0.235), ellipse(0.46, 1.68, 0.30, 0.15))

    def dye(tone, coverage):
        nonlocal current
        current = mix(current, paintbox[tone], coverage)

    if name == "Calico":
        # Asymmetric tortoiseshell bonnet, white blaze and cheek.
        dye(
            "ff9938" if u < 0 else "392f3c",
            ramp(2.02, 2.145, y + 0.31 * x - 0.19 * cos(6 * x) + rough - 0.10 * sin(6 * d)),
        )
        dye("ff9938", ramp(-0.18, -0.39, d) * ellipse(0.48, 1.92, 0.33, 0.35))
        dye("fffdf7", muzzle * front)
    if name == "Tiger":
        dye("fff4de", max(muzzle, ellipse(0.415, 2.07, 0.207, 0.092)) * front)
        for i in range(3):
            length = 0.44 if i == 0 else 0.32
            x0 = 0.22 * i + 0.13 * (y - 2.55)
            dye(
                "442b33",
                ramp(0.085, 0.024, abs(x - x0) + rough + 0.16 * (2.36 - y))
                * ramp(2.58 - length, 2.69 - length, y)
                * ramp(-0.42, 0.15, d),
            )
        for i in range(3):
            edge = y - (1.74 + i * 0.168 + 0.21 * (x - 0.62) + 0.036 * sin(x * 7))
            dye(
                "442b33",
                ramp(0.085, 0.028, abs(edge) + rough) * ramp(0.52, 0.72, x) * ramp(-0.48, -0.1, d),
            )
        # Broad, tapering nape chevrons. No high-frequency banding
        # when the head is small on the game camera.
        for level in (1.79, 2.086):
            edge = abs(y - level - 0.224 * x)
            dye("442b33", ramp(-0.13, -0.462, d) * ramp(0.115, 0.047, edge + 0.07 * x + rough))
    if name == "Firefox":
        cheek = max(muzzle, ellipse(0.606, 1.717, 0.414, 0.183))
        dye("fff4de", cheek * front)
        dye(
            "753c2a",
            front
            * ramp(0.131, 0.047, abs(x - 0.47 - 0.58 * (1.98 - y)))
            * ramp(2.03, 1.916, y)
            * ramp(1.58, 1.79, y),
        )
    if name == "Koala":
        dye("fffdf7", front * 0.87 * ellipse(0, 1.747, 0.34, 0.164))
    if name == "Fawn":
        dye("fff4de", front * max(muzzle, ellipse(0.389, 2.15, 0.138, 0.054)))
        dye("fff4de", front * ramp(0.081, 0.022, x) * ramp(2.305, 2.031, y) * ramp(1.759, 1.982, y))
        dye(
            "753c2a",
            ramp(0.16, -0.43, d) * ramp(0.294, 0.066, x + rough + 0.062 * cos(14 * y)) * 0.74,
        )
    if name == "Elephant":
        dye("a4dfef", 0.86 * muzzle * front)
    dye("ff8e86", front * 0.59 * ellipse(0.55, 1.80, 0.124, 0.067))
    return current


def expression(name, at):
    # Thin embroidered patches follow the sculpt, including the steep
    # sides of the muzzle. This avoids detached lips in the profile view.
    def arc(l, r, h, bend, thick, ink="4c2630", tilt=0):
        path = []
        for j in range(19):
            t = j / 18
            x = l + (r - l) * t
            y = h - bend * sin(t * pi) + tilt * (t - 0.5)
            path.append((x, y, at(x, y) + 0.01))
        line(path, thick, ink, 8)

    def patch(cx, cy, w, h, ink, relief=0.011, smile=0):
        def point(row, t):
            r, d = row
            x = r * sin(t)
            y = cy - r * h * cos(t) + smile * x * x
            x = cx + x * w
            return x, y, at(x, y) + d

        loft(
            [(0, -0.02), (1, relief * 0.5), (0.81, relief), (0, relief + 0.004)],
            point,
            lambda x, y, z: col(ink),
            segments=26,
            divisions=2,
        )

    if name in ("Corgi", "Firefox"):
        dog = name == "Corgi"
        w = 0.197 if dog else 0.147
        patch(0, 1.718, w, 0.071, "4e2130", 0.019, 0.041)
        arc(-w, w, 1.778, 0.044, 0.017)
        if not dog:
            patch(0, 1.691, 0.096, 0.034, "ff8585", 0.039, 0.009)
    elif name == "Mochi":
        patch(0, 1.722, 0.097, 0.066, "a73e5e")
        for s in [-1, 1]:
            ball(
                (s * 0.036, 1.723, at(0.036, 1.723) + 0.028),
                (0.034, 0.049, 0.026),
                white,
                e=0.58,
                n=16,
            )
            arc(min(0, s * 0.109), max(0, s * 0.109), 1.781, 0.027, 0.012)
            for x, y in [(0.444, 1.761), (0.512, 1.795), (0.577, 1.76)]:
                patch(s * x, y, 0.022, 0.018, "fff0db")
    elif name == "Panda":
        patch(0, 1.692, 0.082, 0.069, "402233", 0.016)
        patch(0, 1.669, 0.056, 0.027, "f4868a", 0.03, 0.006)
        arc(-0.127, 0.127, 1.747, 0.024, 0.012)
    elif name == "Koala":
        arc(-0.144, 0.121, 1.721, 0.037, 0.014, "4b3442", 0.013)
    elif name == "Fawn":
        arc(-0.126, 0.154, 1.759, 0.047, 0.012, "603425", 0.025)
        for s in (-1, 1):
            for x, y, r in [
                (0.055, 2.383, 0.035),
                (0.13, 2.283, 0.041),
                (0.619, 1.87, 0.032),
                (0.688, 1.816, 0.028),
                (0.555, 1.802, 0.022),
            ]:
                patch(s * x, y, r, r * 0.99, "fff4db")
    else:
        tiger = name == "Tiger"
        line([(0, v, at(0, v) + 0.01) for v in (1.747, 1.782, 1.815)], 0.012, "573039")
        if tiger:
            patch(0, 1.714, 0.191, 0.065, "4d2436", 0.021, 0.037)
            patch(0, 1.683, 0.098, 0.031, "ff8d98", 0.041)
        for s in (-1, 1):
            w = 0.203 if tiger else 0.139 if s < 0 else 0.169
            arc(min(0, w * s), max(0, w * s), 1.762, 0.031, 0.015, tilt=s * 0.028)
            if tiger:
                ball(
                    (0.148 * s, 1.702, at(0.148, 1.704) + 0.039),
                    (0.039, 0.058, 0.037),
                    W,
                    t=-0.426,
                    n=18,
                )
            for j in range(3):
                x = 0.214 + 0.044 * j
                y = 1.816 - 0.029 * (j % 2)
                dot(s * x, y, at(x, y) + 0.004, 0.013, "925454")
                sy = 1.729 + 0.051 * j
                line(
                    [
                        (
                            s * (0.484 + 0.046 * k),
                            sy + 0.009 * (j - 1) * k - 0.00056 * k * k,
                            at(0.484, sy) + 0.003 - 0.003 * k * k,
                        )
                        for k in range(10 if tiger else 12)
                    ],
                    0.009 if tiger else 0.008,
                    "61343a",
                    7,
                )


def eyebrows(name, at):
    ex, ey = portrait.eyes[:2]
    for s in (-1, 1):
        if name in ("Tiger", "Koala", "Corgi", "Elephant", "Firefox"):
            brow, width, thick, dy, angle = {
                "Tiger": ("442b33", 0.157, 0.038, 0.161, 0.329),
                "Koala": ("f8f1ff", 0.097, 0.035, 0.164, -0.19),
                "Corgi": (W, 0.112, 0.043, 0.203, -0.22),
                "Elephant": ("5082ab", 0.089, 0.022, 0.196, -0.33),
                "Firefox": ("fff2d6", 0.15, 0.06, 0.207, -0.205),
            }[name]
            path = []
            for j in range(-6, 7):
                k = j / 6
                x = ex + k * width
                y = ey + dy + angle * k * width - 0.033 * k * k
                path.append((s * x, y, at(x, y) + 0.002))
            line(path, thick, brow, 9)


def special_face(head, name, at):
    if name == "Elephant":
        bone("Bill", (0, 1.872, 0.8), head)

        # A curved, upturned trunk with a scalloped tip and paired nostrils.
        def trunk(row, t):
            y, z, r, angle = row
            return (
                0.166 * ramp(0.936, 1.337, z) - r * sin(t),
                y + r * cos(t) * sin(angle),
                z + r * cos(t) * cos(angle),
            )

        loft(
            [
                (2.168, 0.663, 0, 0),
                (2.001, 0.761, 0.197, 0.121),
                (1.843, 0.85, 0.181, 0.309),
                (1.65, 0.911, 0.152, 0.284),
                (1.483, 0.982, 0.137, 0.72),
                (1.406, 1.115, 0.118, 1.452),
                (1.446, 1.241, 0.12, 2.177),
                (1.567, 1.326, 0.137, 2.654),
                (1.599, 1.347, 0, 2.654),
            ],
            trunk,
            lambda x, y, z: mix(col("79accd"), col("b9ebf1"), ramp(0.87, 1.18, z)),
            32,
        )
        for s in (-1, 1):
            ball((0.165 + 0.056 * s, 1.599, 1.362), (0.034, 0.021, 0.025), "355270", (-0.74, 0, 0))
            ball((0.222 * s, 1.685, 0.853), (0.063, 0.16, 0.066), W, (0.62, 0, -0.17 * s), t=-0.34)
        for j in range(3):
            line(
                [
                    (k * 0.045, 1.916 - j * 0.077 + 0.009 * k * k, 1.019 + 0.015 * j - 0.007 * k * k)
                    for k in range(-2, 3)
                ],
                0.008,
                "699cc1",
                6,
            )
        return
    y = 1.858
    r, h, tone = {
        "Calico": (0.085, 0.057, "bb5661"),
        "Tiger": (0.134, 0.079, "4b2632"),
        "Firefox": (0.114, 0.078, "281a26"),
        "Koala": (0.156, 0.189, "342d40"),
        "Fawn": (0.129, 0.097, "5b3629"),
    }[name]
    y += 0.089 if name == "Koala" else 0
    z = at(0, y) + 0.026
    bone("Bill", (0, y, z), head)
    ball(
        (0, y, z),
        (r, h, 0.105 if name == "Koala" else 0.082),
        tone,
        e=0.89,
        t=0.16 if name == "Koala" else -0.27,
        n=32,
    )
    ball(
        (-0.028, y + 0.4 * h, z + (0.095 if name == "Koala" else 0.077)),
        (0.25 * r, 0.012, 0.009),
        "e7b2ac",
        n=14,
    )
    expression(name, at)


def folded_ear(s, rows, outer, inset):
    # A continuous swept rim. Angle is the tilt of the local tangent in
    # the face plane; the last rows can curl down under their own weight.
    def shape(row, t):
        x, y, z, w, d, a = row
        u = sin(t) * w
        v = cos(t)
        hollow = max(v, 0) ** 9
        return s * x + cos(a) * u, y - s * sin(a) * u, z + d * (v - 0.413 * hollow) + s * 0.18 * u

    def lining(row, t):
        x, y, z, w, d, a = row
        inside = ramp(0.672, 0.879, cos(t)) * ramp(0.072, 0.173, w) * ramp(2.358, 2.567, y)
        return mix(col(outer), col(inset), inside)

    loft(rows, shape, None, 40, 4, lining)


def long_ear(name, s):
    if name == "Mochi":
        rows = (
            [
                (0.336, 2.212, -0.17, 0, 0, 0),
                (0.366, 2.446, -0.124, 0.168, 0.126, 0.13),
                (0.412, 2.758, -0.12, 0.201, 0.172, 0.158),
                (0.459, 3.047, -0.134, 0.225, 0.18, 0.18),
                (0.526, 3.271, -0.158, 0.186, 0.154, 0.386),
                (0.585, 3.372, -0.17, 0.118, 0.105, 0.533),
                (0.63, 3.428, -0.19, 0, 0, 0.558),
            ]
            if s < 0
            else [
                (0.371, 2.203, -0.133, 0, 0, 0.17),
                (0.454, 2.436, -0.087, 0.161, 0.131, 0.37),
                (0.59, 2.681, -0.022, 0.197, 0.152, 0.68),
                (0.78, 2.835, 0.057, 0.194, 0.16, 1.19),
                (0.977, 2.826, 0.135, 0.174, 0.158, 1.961),
                (1.099, 2.688, 0.211, 0.166, 0.144, 2.644),
                (1.129, 2.544, 0.246, 0.117, 0.111, 3.029),
                (1.127, 2.481, 0.264, 0, 0, 3.145),
            ]
        )
        folded_ear(s, rows, cotton, "ec658a")
    else:
        rows = [
            (0.443, 2.139, -0.126, 0, 0, 0.105),
            (0.561, 2.363, -0.122, 0.321, 0.208, 0.257),
            (0.644, 2.582, -0.09, 0.321, 0.189, 0.311),
            (0.748, 2.837, -0.082, 0.221, 0.14, 0.207),
            (0.779, 2.96, -0.079, 0.114, 0.083, 0.15),
            (0.784, 2.999, -0.067, 0, 0, 0.093),
        ]
        if s > 0:
            rows[3:] = [
                (0.747, 2.769, 0.015, 0.228, 0.158, 0.554),
                (0.824, 2.844, 0.112, 0.155, 0.114, 1.017),
                (0.923, 2.849, 0.242, 0.082, 0.077, 1.779),
                (0.98, 2.827, 0.291, 0, 0, 1.905),
            ]
        folded_ear(s, rows, orange, "de7167")


def fan_ear(s):
    # A dipped rim with a small notch between the wide temple and lobe.
    rows = [
        (0.934, 1.382, 0),
        (0.969, 1.446, 0.221),
        (0.985, 1.613, 0.305),
        (1.026, 1.751, 0.317),
        (1.031, 1.835, 0.296),
        (1.054, 2.063, 0.46),
        (1.063, 2.284, 0.501),
        (1.027, 2.483, 0.434),
        (1.018, 2.612, 0.252),
        (0.984, 2.664, 0),
    ]

    def shape(row, t):
        x, y, w = row
        u = sin(t)
        height = cos(t)
        z = (
            -0.139
            + 0.382 * w * height
            - 0.038 * max(0, height) ** 6
            + 0.183 * u * s
            + 0.133 * (2.22 - y) ** 2
        )
        return s * x + w * u, y, z

    def lining(row, t):
        x, y, w = row
        blush = ramp(0.615, 0.822, cos(t)) * ramp(0.199, 0.343, w)
        rim = mix(col("578ab4"), col("96d0ec"), ramp(1.55, 2.52, y))
        return mix(rim, mix(col("de8a9e"), col("ffced5"), ramp(1.521, 2.384, y)), blush)

    loft(rows, shape, None, 40, 4, lining)


def special_ear(name, body, s):
    if name == "Elephant":
        fan_ear(s)
        return
    outer, inner, x, y, w, h, tilt, taper = {
        "Calico": (
            "f39538" if s < 0 else "463845",
            "fa9b9f",
            0.66,
            2.429,
            0.322,
            0.487,
            -0.483,
            0.59,
        ),
        "Tiger": (fur, "ffb48c", 0.707, 2.408, 0.334, 0.321, -0.157, 0.05),
        "Firefox": (W, "663443", 0.726, 2.385, 0.358, 0.435, -0.63, 0.373),
        "Koala": ("939ab8", "f6c2ce", 0.927, 2.239, 0.478, 0.488, -0.2, 0.06),
        "Fawn": (body, "ffe3bc", 0.837, 2.33, 0.237, 0.547, -1.118, 0.445),
    }[name]
    rot = (-0.144, 0.29 * s, tilt * s)
    ball((s * x, y, -0.095), (w, h, 0.216), outer, rot, e=0.86, t=taper, n=36)
    ball(
        (s * (x + 0.028), y + 0.018, 0.046),
        (0.687 * w, 0.695 * h, 0.108),
        inner,
        rot,
        e=0.87,
        t=taper,
        n=26,
    )
    if name == "Koala":
        for i in range(15):
            a = i * 0.314 - 0.865
            tuft = 0.366 + 0.024 * sin(i * 3.42)
            ball(
                (s * (x + tuft * sin(a)), y + tuft * cos(a), 0.036 + 0.051 * sin(a)),
                (0.119, 0.151 + 0.034 * sin(i * 2.6), 0.105),
                "ede8fb" if i % 3 else "d4d3ef",
                (0.23, s * 0.15, -s * (a + 0.151)),
                t=0.32,
                n=14,
            )
    if name == "Fawn":
        for path in [
            [(0.395, 2.49), (0.441, 2.718), (0.517, 2.908), (0.481, 3.086)],
            [(0.479, 2.828), (0.653, 2.959), (0.715, 3.045)],
            [(0.422, 2.681), (0.315, 2.824)],
        ]:
            line([(s * a, b, -0.158) for a, b in path], 0.075, "835034", 16)
    if name == "Tiger":
        ball((s * x, y, -0.258), (0.137, 0.121, 0.064), W, n=14)


def plume(path, colors, size=24):
    # Parallel transport around the spine. The tip can turn in all three
    # dimensions without a seam through the rings or a hard mitre.
    rows = []
    axis = Vector((1, 0, 0))
    length = 0
    prev = None
    for i, (x, y, z, r) in enumerate(path):
        p = Vector((x, y, z))
        before = Vector(path[max(0, i - 1)][:3])
        after = Vector(path[min(i + 1, len(path) - 1)][:3])
        tangent = ((p - before).normalized() + (after - p).normalized()).normalized()
        axis = (axis - tangent * axis.dot(tangent)).normalized()
        normal = axis.cross(tangent)
        if prev is not None:
            length += (p - prev).length
        rows.append((x, y, z, r, *axis, *normal, length))
        prev = p

    def shape(row, t):
        center = Vector(row[:3])
        a, b = Vector(row[4:7]), Vector(row[7:10])
        return tuple(center + row[3] * (a * sin(t) + b * cos(t)))

    def pigment(row, t):
        progress = row[-1] / length
        color = col(colors[0][1])
        for threshold, tone in colors[1:]:
            color = mix(color, col(tone), ramp(threshold - 0.026, threshold + 0.026, progress))
        return color

    loft(rows, shape, None, size, 6, pigment)


def tail(name, body):
    if name == "Corgi":
        plume(
            [
                (0, 0.682, -0.39, 0),
                (0, 0.71, -0.625, 0.188),
                (0.044, 0.79, -0.881, 0.239),
                (0.166, 0.964, -1.014, 0.26),
                (0.254, 1.201, -0.957, 0.224),
                (0.217, 1.366, -0.839, 0.16),
                (0.034, 1.432, -0.789, 0.083),
                (-0.046, 1.427, -0.788, 0),
            ],
            [(0, body), (0.6, W)],
        )
    elif name == "Mochi":
        ball((0, 0.719, -0.648), (0.305, 0.31, 0.312), "fff6ef", n=36)
        for j in range(7):
            a = j * 2 * pi / 7
            ball(
                (0.171 * sin(a), 0.719 + 0.167 * cos(a), -0.752),
                (0.132, 0.141, 0.128),
                "fff6ef",
                n=14,
            )
    elif name == "Panda":
        ball((0, 0.704, -0.712), (0.197, 0.194, 0.202), body, n=28)
    elif name == "Chirp":
        for s in (-1, 1, 0):
            plume(
                [
                    (0, 0.689, -0.521, 0),
                    (0.093 * s, 0.766, -0.697, 0.152),
                    (0.191 * s, 0.894, -0.839, 0.161),
                    (0.256 * s, 1.006 + 0.106 * (not s), -0.963, 0.117),
                    (0.299 * s, 1.158 + 0.155 * (not s), -1.024, 0),
                ],
                [(0, "ffc15b"), (0.513, "ffe293"), (0.79, "fff3cf")],
                18,
            )
    elif name == "Calico":
        plume(
            [
                (0, 0.643, -0.402, 0),
                (0.029, 0.71, -0.626, 0.103),
                (0.185, 0.807, -0.83, 0.128),
                (0.43, 1.117, -0.872, 0.119),
                (0.556, 1.463, -0.823, 0.126),
                (0.592, 1.628, -0.84, 0.121),
                (0.548, 1.739, -0.842, 0.092),
                (0.477, 1.774, -0.844, 0),
            ],
            [
                (0, "ff9943"),
                (0.373, "42313e"),
                (0.481, "ff9943"),
                (0.59, "44333f"),
                (0.839, "fff3db"),
            ],
        )
    elif name == "Tiger":
        plume(
            [
                (0, 0.794, -0.423, 0),
                (-0.11, 0.703, -0.652, 0.141),
                (-0.27, 0.618, -0.83, 0.157),
                (-0.541, 0.557, -0.976, 0.14),
                (-0.834, 0.621, -1.012, 0.139),
                (-1.032, 0.818, -1.018, 0.142),
                (-1.047, 1.011, -1.008, 0.148),
                (-1, 1.139, -1, 0.098),
                (-0.967, 1.174, -0.993, 0),
            ],
            [
                (0, body),
                (0.244, fur),
                (0.319, body),
                (0.451, fur),
                (0.541, body),
                (0.662, fur),
                (0.733, body),
                (0.845, fur),
            ],
        )
    elif name == "Firefox":
        plume(
            [
                (0, 0.761, -0.342, 0),
                (0.003, 0.698, -0.655, 0.158),
                (0.195, 0.622, -0.948, 0.235),
                (0.475, 0.702, -1.104, 0.312),
                (0.732, 0.911, -1.149, 0.342),
                (0.913, 1.21, -1.129, 0.317),
                (0.947, 1.484, -1.054, 0.248),
                (0.889, 1.64, -0.991, 0.152),
                (0.813, 1.703, -0.968, 0),
            ],
            [
                (0, "963025"),
                (0.226, "ffb75f"),
                (0.348, "bc4125"),
                (0.464, "ffb75f"),
                (0.575, "c04722"),
                (0.679, "ffbd68"),
                (0.791, "b33c29"),
                (0.89, "ffdc94"),
            ],
            32,
        )
    elif name == "Fawn":
        ball((0, 0.908, -0.593), (0.16, 0.314, 0.161), body, (-0.57, 0, 0), t=0.444, n=24)
        ball((0, 0.877, -0.673), (0.122, 0.239, 0.123), "ffeed1", (-0.57, 0, 0), t=0.42, n=22)
    elif name == "Koala":
        ball((0, 0.719, -0.656), (0.164, 0.132, 0.161), "b3b7ce", n=24)
    else:
        plume(
            [
                (0, 0.857, -0.531, 0),
                (0.01, 0.799, -0.738, 0.052),
                (-0.018, 0.613, -0.803, 0.046),
                (-0.123, 0.443, -0.78, 0.039),
                (-0.275, 0.406, -0.765, 0),
            ],
            [(0, body)],
            12,
        )
        for j in (-1, 0, 1):
            ball(
                (-0.243, 0.36, -0.762 + 0.043 * j),
                (0.064, 0.14 - 0.017 * abs(j), 0.047),
                "4d779f",
                (-j * 0.376, 0, -0.683),
                t=-0.39,
                n=14,
            )


def body_pattern(name, coat, u, h, z, noise):
    # Large value groups carry recognition at gameplay distance. Keep the
    # markings baked into the skin so they follow the belly and neck.
    x = abs(u)
    back = ramp(0.04, -0.35, z)
    front = ramp(0.1, 0.35, z)

    def patch(a, b, w, d):
        return ramp(1.22, 0.73, ((u - a) / w) ** 2 + ((h - b) / d) ** 2 + noise)

    def dye(tone, coverage):
        nonlocal coat
        coat = mix(coat, col(tone), coverage)

    if name == "Corgi":
        # Sable saddle with a cream broken collar.
        dye("d65723", back * ramp(0.47, 0.63, h) * ramp(1.4, 1.14, h + 0.15 * cos(6 * x)))
        dye("fff4d7", ramp(1.1, 1.195, h - 0.26 * x + 0.08 * cos(6 * u) + noise) * back)
        dye("fff4d7", front * ramp(0.95, 1.1, h + 0.19 * cos(4 * x)))
    elif name == "Mochi":
        dye("ff7ba3", 0.74 * back * ramp(1.46, 0.7, h))
        dye("ffcad0", front * ramp(0.34, 0.49, h) * ramp(0.93, 0.76, h))
        dye("fff2ed", front * ramp(0.404, 0.309, x + 0.11 * cos(4 * h)) * ramp(0.29, 0.556, h))
    elif name == "Panda":
        dye("282337", ramp(1.024, 1.116, h - 0.24 * z + 0.098 * cos(5 * u)) * ramp(1.84, 1.665, h))
    elif name == "Chirp":
        dye("ffbf53", 0.8 * back * ramp(1.58, 0.961, h))
        dye("fff9df", front * ramp(0.96, 1.04, h - 0.087 * cos(14 * u)))
        for i in (-1, 0, 1):
            dye("ffdc91", back * patch(0.245 * i, 1.19 + 0.086 * abs(i), 0.112, 0.149))
    elif name == "Calico":
        dye("ff9538", back * patch(0.27, 1.284, 0.47, 0.43))
        dye("483643", back * patch(-0.286, 0.831, 0.34, 0.394))
        dye("ffac4e", back * patch(-0.41, 1.408, 0.166, 0.135))
        dye("493539", back * patch(0.389, 0.553, 0.195, 0.207))
        dye("fffefa", front * ramp(0.459, 0.16, x - 0.16 * cos(8 * h)))
    elif name == "Tiger":
        dye("fff2db", front * ramp(0.471, 0.357, x + 0.083 * cos(5 * h)))
        for j in range(3):
            edge = h - (0.598 + 0.337 * j - 0.116 * cos(6 * x + j * 0.77))
            dye("442531", ramp(0.131, 0.048, abs(edge) + noise + 0.088 * x) * ramp(0.19, -0.372, z))
        for j in (-1, 1):
            dye(
                "522735",
                ramp(0.08, 0.04, abs(h - 0.879 - 0.23 * j - 0.32 * abs(u))) * ramp(0.435, 0.64, x),
            )
    elif name == "Firefox":
        dye("4a2731", ramp(-0.16, 0.131, z + 0.15 * cos(4 * h)))
        dye("592935", back * ramp(1.28, 1.434, h - 0.209 * cos(7 * x)))
        dye("ee793d", back * ramp(0.43, 0.96, h) * ramp(1.43, 1.183, h))
    elif name == "Koala":
        dye("8185a9", 0.7 * back)
        dye("fff4ec", front * ramp(0.79, 0.92, h - 0.231 * cos(4 * x)) * ramp(0.581, 0.438, x))
        dye("dddff6", back * ramp(0.61, 0.398, h + 0.091 * cos(15 * x)))
    elif name == "Fawn":
        dye("a45932", back * 0.8 * ramp(0.265, 0.075, x))
        for j in (-1, 1):
            for a, b, r in [
                (0.24, 1.383, 0.077),
                (0.411, 1.242, 0.066),
                (0.182, 1.091, 0.091),
                (0.36, 0.944, 0.069),
                (0.225, 0.761, 0.081),
                (0.447, 0.653, 0.064),
            ]:
                dye("fff0c4", back * patch(j * a, b, r, r * 1.014))
        dye("fff2cd", front * ramp(0.44, 0.263, x - 0.094 * cos(7 * h)))
    elif name == "Elephant":
        dye("639ec7", 0.58 * back * ramp(1.52, 0.51, h))
        dye("baeff3", front * ramp(0.53, 0.424, x + 0.071 * cos(6 * h)) * ramp(0.312, 0.65, h))
    return coat


def make_coat(animal, body, sx, sz):
    dog, bunny, duck, bear = animal
    # Chest, nape, jaw and crown are ONE manifold surface. A gradual bind
    # in the runtime bends the nape and keeps facial details rigid.
    profile = [
        (0.174, 0, 0, 0),
        (0.19, 0.183, 0.189, 0.005),
        (0.263, 0.386, 0.36, 0.012),
        (0.416, 0.55, 0.497, 0.015),
        (0.617, 0.656, 0.604, 0.015),
        (0.843, 0.705, 0.654, 0.014),
        (1.067, 0.697, 0.637, 0.01),
        (1.284, 0.652, 0.577, -0.013),
        (1.478, 0.586, 0.512, -0.027),
        (1.599, 0.533, 0.469, -0.018),
        (1.679, 0.513, 0.447, 0.003),
    ]
    profile += [(HINGE + (y - FACE_Y) * SY, w * sx, r * sz, z * sz + 0.038) for y, w, r, z in CROWN]

    def point(row, t):
        h, w, r, z = row
        # Allocate more columns to the front markings than to the plain
        # back. This keeps the stripe and the eye masks soft in close-ups.
        t -= 0.37 * sin(t)
        hip, shoulder, belly, chest = portrait.cut
        t1 = ramp(0.68, 1.465, h)
        blend = ramp(1.734, 1.575, h)
        w *= 1 + blend * (hip + t1 * (shoulder - hip) - 1)
        r *= 1 + blend * (belly + t1 * (chest - belly) - 1)
        exponent = 2.06 + (power - 2.06) * ramp(1.56, 1.9, h)
        x = w * pw(sin(t), 2 / exponent)
        depth = z + r * pw(cos(t), 2 / exponent)
        y = (h - HINGE) / SY + FACE_Y
        depth += sz * snout(x / sx, y, animal) * ramp(0.07, 0.6, cos(t)) * ramp(1.347, 1.639, y)
        return x, h, depth

    coat = col(body)
    cream = col("fff6dc" if dog else "fff5e9" if bunny else "fffcf1")
    light = col("fff9ea" if dog else "ffffff")
    dark = col(fur)
    shade = col("9e4722" if dog else "b94168" if bunny else "bc8140" if duck else "6f5353")
    flush = col("ff9663" if dog else "f46389" if bunny else "f4ab83" if duck else "efa290")

    def paint(u, h, depth):
        x = abs(u) / sx
        y = (h - HINGE) / SY + FACE_Y
        front = ramp(0.025, 0.29, depth)
        # Mottled hairline rather than embossed colour patches.
        fibre = 0.006 * sin(57 * u + 21 * h) + 0.003 * sin(101 * depth - 75 * h)
        chin = ramp(1.538, 1.839, h)
        c = mix(coat, shade, 0.32 * ramp(1.48, 0.12, h) + 0.088 * ramp(0, -0.6, depth))
        if bear:
            bib = ramp(1.126, 1.238, h - 0.124 * depth) * ramp(1.834, 1.641, h + 0.051 * depth)
            c = mix(c, dark, bib)
            c = mix(c, dark, 0.8 * ramp(0.61, 0.25, h))
        elif root.name != "Elephant":
            bib = (u / 0.514) ** 2 + ((h - 1.065) / 0.879) ** 2
            c = mix(c, cream, front * ramp(1.312, 0.712, bib - 0.16 * depth + fibre))
        if h < 1.84:
            c = body_pattern(root.name, c, u, h, depth, fibre)
        if chin:
            mask = 0
            coat_face = mix(coat, shade, 0.113 * ramp(1.88, 2.61, y))
            if dog:
                stripe = ramp(0.043, -0.041, x - 0.091 - 0.23 * (2.23 - y) ** 2 + fibre) * ramp(
                    2.519, 2.259, y
                )
                dip = 1.887 - 0.193 * x + 0.042 * sin(7 * x) + fibre
                mask = max(ramp(dip + 0.06, dip - 0.057, y), stripe)

            if bunny:
                mask = 0.91 * ramp(1.3, 0.55, (x / 0.462) ** 2 + ((y - 1.758) / 0.208) ** 2)
                mask = max(
                    mask, 0.7 * ramp(0.115, 0.046, x) * ramp(2.161, 1.811, y) * ramp(1.626, 1.743, y)
                )
            if duck:
                mask = ramp(1.973, 1.726, y - 0.053 * sin(6 * x))
            coat_face = mix(coat_face, light, mask * front)
            if bear:
                dx = x - 0.417
                dy = y - 1.92 + 0.43 * dx
                patch = (dx / 0.241) ** 2 + (dy / 0.256) ** 2
                coat_face = mix(coat_face, dark, front * ramp(1.408, 0.642, patch + fibre))
            coat_face = mix(
                coat_face,
                flush,
                front
                * spot(x - 0.582, y - 1.799, 0.173, 0.101)
                * (0.581 if bunny else 0.123 if bear else 0.37),
            )
            if root.name in new_names:
                coat_face = markings(root.name, coat_face, u / sx, y, depth, front, fibre)
            c = mix(c, coat_face, chin)
        # Ambient occlusion under chin, across the arm seams and in the eye sockets.
        eye = 0.26 * spot(x - portrait.eyes[0], y - portrait.eyes[1], 0.139, 0.145) * front
        neck = 0.335 * spot(h - 1.658, depth - 0.395, 0.239, 0.613)
        pit = 0.332 * spot(abs(u) - 0.585, h - 1.145, 0.219, 0.646) * spot(depth, 0, 0.405, 1)
        base = 0.194 * spot(h - 0.317, 0, 0.247, 1)
        return tuple(a * (1 - eye - neck - pit - base) for a in c)

    loft(profile, point, paint, segments=128, divisions=4)


def features(head, animal):
    dog, bunny, duck, bear = animal

    def at(x, y):
        return front(x, y, animal)

    if root.name in new_names:
        special_face(head, root.name, at)
        eyebrows(root.name, at)
    elif not duck:
        w, h, d = (
            (0.151, 0.103, 0.099) if dog else (0.123, 0.084, 0.084) if bear else (0.085, 0.063, 0.053)
        )
        y = 1.858 if dog else 1.837
        z = at(0, y) + 0.024
        bone("Bill", (0, y, z), head)
        ball(
            (0, y, z),
            (w, h, d),
            "32232a" if dog or bear else "9f4956",
            (0.017, 0, 0),
            e=0.821,
            t=-0.248,
            n=32,
        )
        ball(
            (-0.026, y + h * 0.48, z + d * 0.843),
            (0.266 * w, 0.087 * h, 0.071 * d),
            "a68b85" if not bunny else "fca1a0",
            n=14,
        )
        for s in [-1, 1]:
            if dog:
                ball(
                    (s * 0.074, y - 0.016, z + 0.084),
                    (0.024, 0.011, 0.012),
                    "17151c",
                    (0, s * 0.36, s * 0.35),
                    n=12,
                )
            if dog:
                for x, sy in [(0.219, 1.841), (0.27, 1.798), (0.257, 1.749)]:
                    dot(s * x, sy, at(x, sy) + 0.008, 0.014, "995e4c", 10)
        expression(root.name, at)
        if dog:
            eyebrows(root.name, at)
            z = at(0, 1.716)
            bone("Tongue", (0, 1.749, z), head)
            ball((0, 1.671, z + 0.029), (0.093, 0.101, 0.042), "fd7484", (0.216, 0, 0), n=26)
            line([(0, 1.711, z + 0.078), (0, 1.656, z + 0.065)], 0.009, "ca485b", 7)
        if bunny:
            bone("Tuft", (0, 2.526, 0.171), head)
            for i in range(3):
                ball(
                    (0.068 - i * 0.078, 2.532, 0.146),
                    (0.096, 0.152, 0.124),
                    "ffcad2",
                    (-0.4, 0.1, 0.38 + i * 0.29),
                    n=20,
                )
    else:
        bone("Bill", (0, 1.789, 0.811), head)

        # Broad at the base, curling up a little at the tip.
        def bill(x, y, z):
            return (
                x * (1 + 0.085 * z),
                y * (1 - 0.185 * z) + 0.371 * (z * z - 0.47 * z) + 0.102 * x * x,
                z,
            )

        ball((0, 1.811, 0.931), (0.413, 0.135, 0.357), "ffb32b", (0.064, 0, 0), n=38, warp=bill)
        for s in [-1, 1]:
            ball((s * 0.127, 1.92, 1.048), (0.026, 0.011, 0.037), "af5118", (0.32, s * 0.08, 0), n=16)
        bone("BillLower", (0, 1.776, 0.751), head)
        ball((0, 1.725, 0.92), (0.37, 0.098, 0.326), "fa8c23", (0.035, 0, 0), n=30, warp=bill)
        ball((0, 1.753, 0.962), (0.387, 0.04, 0.321), "a94417", (0.035, 0, 0), n=30, warp=bill)
        bone("Tuft", (0, 2.52, -0.06), head)
        for j in [-1, 0, 1]:
            ball(
                (j * 0.107, 2.669, -0.127),
                (0.104, 0.289 - 0.063 * abs(j), 0.133),
                "e59935" if not j else "ffbe65",
                (-0.733, 0.17, -j * 0.474 + 0.115),
                t=0.17,
                n=22,
            )
    name = root.name
    ex, ey, rx, ry, tilt, iris = portrait.eyes
    ez = at(ex, ey)
    head["optical"] = [ex, ey - FACE_Y, max(ez + 0.14, at(0, ey + 0.074) + 0.056)]
    head["hatFit"] = [CROWN[8][1] / 0.704, CROWN[8][2] / 0.602]

    if name in ("Panda", "Fawn", "Elephant", "Koala", "Tiger"):
        tone, rise, lean, count = {
            "Panda": (W, 0.149, 0.49, 2),
            "Fawn": ("ae5c36", 0.182, -0.58, 3),
            "Elephant": ("578fbf", 0.204, 0.64, 3),
            "Koala": ("bcc3e4", 0.115, -0.408, 3),
            "Tiger": ("e6792e", 0.116, 0.513, 3),
        }[name]
        bone("Tuft", (0, 2.519, 0.008), head)
        for j in range(count):
            i = j - (count - 1) * 0.5
            ball(
                (0.102 * i, 2.585, 0.026 + 0.032 * i),
                (0.094, rise * (1.29 - 0.22 * abs(i)), 0.113),
                tone,
                (-0.369, i * 0.128, lean - 0.236 * i),
                t=0.38,
                n=18,
            )

    # Concentric rings of an inset glass eye. The back follows the cheek,
    # then the rim, a coloured lower iris and pupil rise out of the fur.
    # Bake the gradients into the same mesh as the blink highlights.
    bone("Eyes", (0, ey, ez), head)
    ink = col("211923" if not bear else "150f1b")
    pupil = col("171019")
    for s in (-1, 1):
        jade = col("e59838" if name == "Calico" and s < 0 else iris)

        def lid(u, v):
            if name in ("Calico", "Tiger"):
                v *= 1 - 0.27 * u * u
            if name in ("Tiger", "Koala") and v > 0:
                v *= 0.8 if name == "Tiger" else 0.79
            return ex + u * rx, ey + ry * (v + u * tilt)

        # A shallow tangent plane keeps reflections round across the socket.
        slope = (at(ex + 0.055, ey) - at(ex - 0.055, ey)) / 0.11
        rise = (at(ex, ey + 0.055) - at(ex, ey - 0.055)) / 0.11

        def lens(u, v, d):
            x, y = lid(u, v)
            return (s * x, y, ez + slope * (x - ex) + rise * (y - ey) + d)

        arcs = [
            (0, -0.035),
            (1.015, 0.003),
            (1, 0.028),
            (0.923, 0.048),
            (0.84, 0.061),
            (0.742, 0.068),
            (0.64, 0.073),
            (0.42, 0.078),
            (0, 0.082),
        ]
        points, shades, faces = [], [], []
        count = 28
        for j, (r, d) in enumerate(arcs):
            for k in range(count):
                a = 2 * pi * k / count
                u, v = r * sin(a) * s, -r * cos(a)
                if j >= 5:
                    v += 0.075
                points.append(vec(lens(u, v, d)))
                glow = ramp(0.59, -0.82, v)
                shades.append(
                    mix(ink, jade, (0.09 + 0.91 * glow) * (0.45 if j == 3 else 1))
                    if 3 <= j <= 5
                    else ink
                    if j < 3
                    else pupil
                )
                if j:
                    h = (j - 1) * count + k
                    t = (j - 1) * count + (k + 1) % count
                    faces.append((h, t, t + count, h + count))
        add(points, faces, ink)
        colors[-len(points) :] = shades
        glint = min(rx, ry)
        dot(*lens(-0.234 * s, 0.335, 0.081), glint * 0.26, shine, n=14)
        dot(*lens(0.271 * s, -0.294, 0.078), glint * 0.106, "fff4dc", n=10)
        if name in ("Mochi", "Calico", "Fawn", "Tiger", "Koala"):
            wing = 0.043 if name == "Koala" else 0.38
            top = [lens(sin(i * 0.17), cos(i * 0.17), 0.038) for i in range(-6, 9)]
            top.append(lens(1.02 + wing, 0.37 + wing * 0.64, 0.024))
            line(top, 0.017 if name != "Tiger" else 0.024, "382233", 8)
            if name in ("Mochi", "Fawn"):
                line([top[-5], lens(0.974, 1.22, 0.025)], 0.013, "432536", 7)
    bone("Lids", (0, ey, ez), head)
    for s in [-1, 1]:
        path = []
        for j in range(-6, 7):
            x = ex + j * rx / 6
            y = ey + 0.021 - 0.036 * (j / 6) ** 2 + tilt * rx * j / 6
            path.append((s * x, y, at(x, y) + 0.013))
        line(path, 0.018, "331f29" if not bear else "b99383", n=8)


def make(species, offset, body, leg_color, arm_color):
    global root, verts, tris, colors, part, portrait, CROWN, SY, power
    verts = []
    root = empty(species, (0, 0, 0))
    dog, bunny, duck, bear = [species == s for s in ("Corgi", "Mochi", "Chirp", "Panda")]
    animal = (dog, bunny, duck, bear)
    portrait = PORTRAITS[species]
    sx, sz, SY, power = portrait.head
    CROWN = portrait.crown()
    torso = bone("Tummy", (0, 1.05, 0))
    torso["tailoring"] = list(portrait.cut)
    make_coat(animal, body, sx, sz)
    for s in [-1, 1]:
        x = s * (0.617 if bear else 0.593)
        top = bone("Arm" + str(s), (x, 1.514, 0))
        # One seamless, tapered limb. The two empties stay in the exported
        # hierarchy so the game can deform this surface around the elbow.
        pts = []
        faces = []
        rings = [
            (-0.188, 0.004),
            (-0.169, 0.072),
            (-0.116, 0.136),
            (-0.05, 0.168),
            (0, 0.18),
            (0.077, 0.193),
            (0.16, 0.198),
            (0.235, 0.201),
            (0.31, 0.206),
            (0.365, 0.209),
            (0.415, 0.211),
            (0.47, 0.214),
            (0.52, 0.216),
            (0.57, 0.217),
            (0.62, 0.22),
            (0.68, 0.225),
            (0.73, 0.228),
            (0.8, 0.233),
            (0.87, 0.239),
            (0.94, 0.244),
            (1.01, 0.246),
            (1.057, 0.241),
            (1.113, 0.226),
            (1.17, 0.193),
            (1.215, 0.143),
            (1.242, 0.092),
            (1.26, 0.006),
        ]
        for j, (length, radius) in enumerate(rings):
            upper, hand = portrait.arms
            radius *= upper + (hand - upper) * ramp(0.39, 0.94, length)
            wing = spot(length - 0.72, 0, 0.324, 1) if duck else 0
            for k in range(20):
                a = k * pi / 10
                dx = (1.063 - 0.195 * wing) * radius * cos(a)
                dz = radius * sin(a) * (1.055 + 0.559 * wing)
                pts.append(
                    vec(
                        (
                            x + dx + s * 0.079 * sin(pi * max(0, length) / 1.26),
                            1.514 - length,
                            dz + 0.016 * length - 0.098 * wing,
                        )
                    )
                )
                if j:
                    a0 = (j - 1) * 20 + k
                    a1 = (j - 1) * 20 + (k + 1) % 20
                    faces.append((a0, a1, a1 + 20, a0 + 20))
        add(pts, faces, arm_color)
        for j, (length, radius) in enumerate(rings):
            if species in ("Mochi", "Koala", "Chirp"):
                light = {"Mochi": "fff4f3", "Koala": "dbdaf2", "Chirp": "fff5cf"}[species]
                for k in range(20):
                    border = 0.904 if bunny else 0.835 if duck else 1.034
                    edge = length - 0.061 * cos(pi * k * 0.4)
                    if edge > border:
                        colors[j * 20 + k] = light
                    elif duck and edge > 0.657:
                        colors[j * 20 + k] = "ffce78"
            if species == "Tiger" and (0.17 < length < 0.28 or 0.53 < length < 0.66):
                for k in range(j * 20, (j + 1) * 20):
                    colors[k] = fur
            if species == "Calico" and (0.19 if s < 0 else 0.56) < length < (
                0.783 if s < 0 else 0.94
            ):
                for k in range(j * 20, (j + 1) * 20):
                    colors[k] = orange if s < 0 else fur
            if (dog or species in ("Tiger", "Fawn")) and length >= 0.8:
                for k in range(j * 20, (j + 1) * 20):
                    colors[k] = "ffc57b" if length < 0.87 else "ffe4ad" if length < 0.94 else W
        # Subtle inner-arm occlusion and a warmer paw, painted around each
        # entire ring so the pile does not pop during an elbow bend.
        for j, (length, radius) in enumerate(rings):
            for k in range(20):
                inner = max(0, -s * cos(pi * k / 10))
                darkness = 0.17 * inner * spot(length - 0.43, 0, 0.62, 1) + 0.11 * ramp(
                    0.994, 1.283, length
                )
                i = j * 20 + k
                colors[i] = tuple(x * (1 - darkness) for x in col(colors[i]))
        if species == "Elephant":
            for j in (-1, 0, 1):
                ball(
                    (x + s * 0.046 + 0.134 * j, 0.367, 0.221 - 0.039 * j * j),
                    (0.059, 0.075, 0.04),
                    "bbe3eb",
                    (-0.48, 0.42 * j, 0),
                    n=14,
                )
        lower = bone("Elbow" + str(s), (x, 0.994, 0), top)
        bone("Paw" + str(s), (x, 0.508, 0), lower)
        # Two alternative skins, both rigidly bound to the same single hip.
        # Classic keeps the original widths, paw profile, toe and pad offsets.
        # Lengthen just the upper volume by .042 (6.5% of hip-to-ground).
        bone("Leg" + str(s), (0.32 * s, 0.577, 0))
        ball((s * 0.33, 0.331, -0.021), (0.265, 0.396, 0.256), fur if bear else body, n=30)
        ball(
            (s * 0.337, 0.078 if duck else 0.100, 0.107),
            (0.288, 0.211 if not duck else 0.181, 0.378),
            leg_color,
            e=0.83,
            n=32,
        )
        for j in range(-1, 2):
            ball(
                (s * 0.337 + j * 0.14, 0.062 if duck else 0.071, 0.369 - 0.031 * abs(j)),
                (0.125, 0.119, 0.149),
                leg_color,
                e=0.85,
                n=22,
            )
        ball(
            (s * 0.337, -0.078, 0.149),
            (0.175, 0.036, 0.177),
            "f7972d" if duck else "bf7877" if bear else "f78572",
            n=24,
        )
        flush("Classic")
        verts, tris, colors = [], [], []
        # Alternative uninterrupted round pile. Increase its length by .032,
        # retaining the same horizontal dimensions and top seam.
        ball((s * 0.32, 0.361, 0), (0.246, 0.260, 0.248), leg_color, e=0.865, t=-0.057, n=36)
        flush("Puff")
        verts, tris, colors = [], [], []
    bone("Tail", (0, 0.767, -0.496))
    tail(species, body)
    head = bone("Face", (0, FACE_Y, 0))
    features(head, animal)
    for s in [-1, 1]:
        ear = bone("Ear" + str(s), (0.483 * s, 2.296, -0.038), head)
        if species in new_names:
            special_ear(species, body, s)
        if dog or bunny:
            long_ear(species, s)
        if bunny:
            if s == -1:
                bone("Bow", (-0.533, 2.521, 0.301), ear)
                for k in (-1, 1):
                    ball(
                        (-0.533 + k * 0.144, 2.521 + 0.04 * k, 0.301),
                        (0.135, 0.149, 0.079),
                        mint,
                        (0, 0, 0.25),
                        e=0.68,
                        t=0.08,
                        n=16,
                    )
                dot(-0.533, 2.521, 0.386, 0.083, "6bf8bf")
        if bear:
            ball(
                (s * 0.714, 2.417, -0.091),
                (0.317, 0.306, 0.207),
                fur,
                (0, s * 0.31, 0),
                n=34,
            )
            ball(
                (s * 0.74, 2.434, 0.033),
                (0.196, 0.189, 0.096),
                "775866",
                (0, s * 0.31, 0),
                n=20,
            )
    flush()
    verts = []
    head.location = vec((0, HINGE, 0.038))
    head.scale = (sx, sz, SY)
    root.location.x = offset
    root.location.z = 0.114


verts = []
rays = []
for i in range(22):
    a = 2.4 * i
    w = sqrt((i + 0.5) / 22)
    rays.append(Vector((w * cos(a), w * sin(a), sqrt(1 - w * w))))
bake = "FAST" not in os.environ
extra = os.environ.get("BAY_FRIENDS") == "1"
if extra:
    for j, (kind, body, leg, arm) in enumerate(friends):
        make(kind, (j - 2.5) * 2.59, body, leg, arm)
else:
    make("Corgi", -3.75, orange, W, orange)
    make("Mochi", -1.25, cotton, W, cotton)
    make("Panda", 1.25, white, fur, fur)
    make("Chirp", 3.75, "ffe3ac", "fca833", "ffe5b5")
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.export_scene.gltf(
    filepath=folder + ("/FriendsRest.glb" if extra else "/rest.glb"),
    export_format="GLB",
    export_extras=True,
    export_materials="NONE",
    export_vertex_color="ACTIVE",
    export_active_vertex_color_when_no_material=True,
    export_texcoords=False,
)
# Export both leg skins and show the classic one in the editable scene.
for obj in bpy.context.scene.objects:
    if obj.name.startswith(("Puff", "Lids")):
        obj.hide_set(True)
        obj.hide_render = True
# Make the editable file open on a clean, coloured group portrait.

fabric = bpy.data.materials.new("Plush · baked colours")
fabric.use_nodes = True
nodes = fabric.node_tree.nodes
attr = nodes.new("ShaderNodeVertexColor")
attr.layer_name = "Color"
attr.location = (-520, 270)
shader = nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = 0.78
shader.inputs["Sheen Weight"].default_value = 0.22
fabric.node_tree.links.new(attr.outputs["Color"], shader.inputs["Base Color"])
for mesh in bpy.data.meshes:
    mesh.materials.append(fabric)
for area in bpy.context.screen.areas:
    if area.type != "VIEW_3D":
        continue
    space = area.spaces.active
    space.shading.type = "SOLID"
    space.shading.color_type = "VERTEX"
    space.shading.show_cavity = True
    space.overlay.show_overlays = False
    region = space.region_3d
    region.view_perspective = "ORTHO"
    region.view_location = (0, 0, 1.55)
    region.view_distance = 11.72 if extra else 7.35
    region.view_rotation = Quaternion((1, 0, 0), math.radians(83))
bpy.ops.wm.save_as_mainfile(
    filepath=folder + ("/FriendsRest.blend" if extra else "/Crew.blend"), compress=True
)
