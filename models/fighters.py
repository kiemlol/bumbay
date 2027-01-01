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
from mouth import carve, dentition, lip_curve, mouth_bones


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


mouth_weights = {}


def flush(label=None):
    if not verts:
        return
    mesh = bpy.data.meshes.new(part.name)
    mesh.from_pydata(verts, [], tris)
    mesh.update()
    if mouth_weights:
        for n, key in enumerate(("jaw", "tongue")):
            layer = mesh.attributes.new(key, "FLOAT", "POINT")
            for i, pair in mouth_weights.items():
                layer.data[i].value = pair[n]
        mouth_weights.clear()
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


def loft(profile, emit, paint, segments=72, divisions=4, lining=None, sculpt=None):
    # A closed latitude grid with a single vertex at each pole. Sample a
    # cubic spline through the cross sections, interpolating all axes at once.
    rows = []
    for j in range(len(profile) - 1):
        a, b, c, d = [profile[max(0, min(k, len(profile) - 1))] for k in (j - 1, j, j + 1, j + 2)]
        count = divisions[j] if isinstance(divisions, tuple) else divisions
        for k in range(count):
            t = k / count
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
    if sculpt:
        sculpt(points, shades, faces, segments)
    add(points, faces, shades[0])
    colors[-len(points) :] = shades


# y, half breadth, half depth and centre of each cross-section. Eye, hat
# and muzzle coordinates are kept in head space, independent of proportions.
HINGE = 1.723
FACE_Y = 1.37


def pad(u, v):
    # Rounded cap with a soft transition into the face. In profile the
    # lower lip stays full instead of converging to a point at the nose.
    squared = u * u + v * v
    k = 1 - squared
    return sqrt(0.5 * (k + sqrt(k * k + 0.046))) * ramp(2.15, 0.63, squared)


def snout(x, y, animal):
    dog, bunny, duck, bear = animal
    length, width, volume, height = portrait.muzzle
    ex, ey = portrait.eyes[:2]
    side = abs(x)
    # A rounded wedge for a puppy/deer, twin whisker pads for cats,
    # and a very shallow joint under the beak of a duckling.
    h = (y - height) / (0.229 if dog or bear else 0.204)
    muzzle = pad(x / width, h)
    bridge = spot(x, y - 1.914, 0.198, 0.213)
    chin = spot(x, y - 1.618, width * 0.94, 0.141)
    lip = pad((side - 0.149) / 0.196, (y - 1.732) / 0.152)
    if dog:
        # A nearly vertical stop and soft twin jowls, with a padded chin
        # supporting the smile all the way back to the cheek.
        return (
            0.185 * pad(x / width, (y - 1.741) / 0.217)
            + 0.092 * pad((side - 0.175) / 0.212, (y - 1.75) / 0.158)
            + 0.074 * spot(x, y - 1.871, 0.196, 0.119)
            + 0.082 * spot(x, y - 1.603, 0.383, 0.115)
            - 0.021 * spot(side - ex, y - ey, 0.169, 0.121)
        )
    if root.name == "Croc":
        # Keep a cushion under the lower teeth, then round back towards
        # the throat. The lateral taper continues round the dental arch.
        breadth = side / width
        cross = max(0, 1 - 0.30 * breadth**2) * ramp(1.32, 0.68, breadth)
        chin = 1 - ramp(1.636, 1.39, y) ** 1.48
        bridge = ramp(2.044, 1.824, y)
        cushion = 0.052 * spot(side - 0.535, y - 1.845, 0.157, 0.132)
        return (
            length * cross * bridge * chin
            + cushion
            + 0.101 * spot(side - ex, y - 2.154, 0.191, 0.225)
        )
    if duck:
        lip = chin = bridge = 0
    cheek = spot(side - 0.49, y - 1.779, 0.235, 0.165)
    socket = spot(side - ex, y - ey, 0.134, 0.132)
    return (
        length * (0.834 * muzzle + 0.34 * bridge + 0.377 * chin)
        + volume * lip
        + 0.027 * cheek
        - 0.018 * socket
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
    ("Elephant", "8aafe1", "a6c8ec", "8aafe1"),
    ("Croc", "56bd83", "87d799", "4eb980"),
]
new_names = {row[0] for row in friends}


def markings(name, current, u, y, d, front, rough):
    x = abs(u)

    def ellipse(a, b, w, h):
        return ramp(1.46, 0.49, ((x - a) / w) ** 2 + ((y - b) / h) ** 2 + rough)

    muzzle = max(ellipse(0, 1.78, 0.423, 0.235), ellipse(0.46, 1.68, 0.30, 0.15))

    def dye(tone, coverage):
        nonlocal current
        current = mix(current, col(tone), coverage)

    if name == "Calico":
        # Asymmetric tortoiseshell bonnet, white blaze and cheek.
        dye(
            "ff9938" if u < 0 else "392f3c",
            ramp(2.02, 2.145, y + 0.254 * x - 0.143 * cos(6 * x) + rough - 0.10 * sin(6 * d)),
        )
        dye(
            "753c2a",
            0.361
            * front
            * ellipse(0.593, 2.355 - 0.45 * (x - 0.58), 0.058, 0.207)
            * ramp(-0.02, -0.32, u),
        )
        dye("ff9938", ramp(-0.18, -0.39, d) * ellipse(0.48, 1.92, 0.33, 0.35))
        dye("fffdf7", muzzle * front)
    if name == "Tiger":
        # White jaw and finger-width stripes that bend along the temples.
        chin = ramp(1.827, 1.694, y + 0.14 * x)
        gold = ellipse(0.418, 2.085, 0.23, 0.12)
        dye("fff4de", max(muzzle, chin, 0.86 * gold) * front)
        # Stripes grow wider toward the neck, narrowing into curved
        # points over the bridge of the nose.
        for offset, tip in [(0, 2.145), (0.229, 2.263), (0.466, 2.215)]:
            run = ramp(tip, tip + 0.31, y)
            center = offset * (0.818 + 0.264 * run) + 0.026 * sin(13 * y + offset * 5)
            band = ramp(0.051 + 0.038 * run, 0.001 + 0.027 * run, abs(x - center) + rough)
            dye("442b33", band * ramp(tip, tip + 0.122, y) * ramp(-0.295, 0.16, d))
        for i in range(3):
            ref = 1.768 + i * 0.187
            edge = y - ref - 0.133 * (x - 0.58) - 0.064 * sin((d + 0.1) * 5)
            reach = ramp(0.457 + 0.063 * i, 0.668 + 0.05 * i, x) * ramp(-0.409, -0.12, d)
            dye("442b33", ramp(0.082, 0.022, abs(edge) + rough) * reach)
        for level in (1.79, 2.086):
            edge = abs(y - level - 0.224 * x)
            dye("442b33", ramp(-0.13, -0.462, d) * ramp(0.115, 0.047, edge + 0.07 * x + rough))
    if name == "Firefox":
        # Red panda: caramel eye band, white crescents and the dark
        # tear line running out and down towards the chin.
        eye = ellipse(0.439, 1.941, 0.235, 0.159)
        dye("753c2a", 0.68 * eye * front)
        cap = ellipse(0.395, 2.137 - 0.201 * (x - 0.386), 0.141, 0.073)
        edge = ellipse(0.687, 1.824 + 0.49 * (x - 0.57), 0.242, 0.152)
        chin = ramp(1.78, 1.598, y - 0.087 * x)
        nose = ellipse(0, 1.747, 0.349, 0.236)
        dye("fff4de", max(edge, chin, nose, cap) * front)
        track = abs(x - 0.418 - 0.493 * (1.939 - y)) + rough
        dye(
            "753c2a", ramp(0.126, 0.034, track) * ramp(2.01, 1.875, y) * ramp(1.575, 1.726, y) * front
        )
    if name == "Koala":
        dye("fffdf7", front * 0.83 * ellipse(0, 1.689, 0.341, 0.158))
        dye("fffdf7", front * 0.45 * spot(x - 0.435, y - 2.063, 0.086, 0.054))
    if name == "Fawn":
        inner = ellipse(0.214, 1.786, 0.254, 0.165)
        brow = ellipse(0.442, 2.11 + 0.28 * (x - 0.423), 0.146, 0.063)
        dye("fff4de", front * max(inner, 0.95 * brow, ramp(1.76, 1.608, y + 0.096 * x)))
        dye("753c2a", front * ellipse(0.443, 1.96, 0.164, 0.116) * 0.51)
        dye(
            "753c2a",
            ramp(0.16, -0.43, d) * ramp(0.294, 0.066, x + rough + 0.062 * cos(14 * y)) * 0.74,
        )
    if name == "Elephant":
        dye("d0e5ff", 0.47 * muzzle * front)
        dye("674c92", 0.439 * front * ellipse(0.449, 2.117 - 0.26 * (x - 0.449), 0.106, 0.032))
        dye("ff98a1", 0.81 * front * ellipse(0.54, 1.775, 0.13, 0.068))
    if name == "Croc":
        smile = lip_curve(x)
        dye("ffe6aa", ramp(smile + 0.015, smile - 0.021, y) * ramp(-0.347, 0.504, d))
        for a, b, r in [
            (0.628, 1.91, 0.043),
            (0.738, 1.864, 0.028),
            (0.68, 1.845, 0.025),
            (0.303, 2.365, 0.069),
            (0.175, 2.401, 0.042),
        ]:
            dye("298967", front * ellipse(a, b, r, r * 0.82))
        dye("fff4de", 0.19 * front * ellipse(0.654, 1.842, 0.098, 0.045))
    flush = 0.421 if name in ("Koala", "Calico", "Elephant") else 0.164
    dye("ff8e86", front * flush * ellipse(0.554, 1.792, 0.138, 0.076))
    return current


def expression(name, at):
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

    if name in ("Mochi", "Panda", "Calico", "Tiger"):
        y = 1.712 if name == "Panda" else 1.727
        line([(0, v, at(0, v) + 0.004) for v in (y, 1.752, 1.789)], 0.009, "633136", 7)
    if name == "Fawn":
        for s in (-1, 1):
            for x, y, r in [
                (0.062, 2.352, 0.032),
                (0.148, 2.283, 0.033),
                (0.576, 1.852, 0.026),
                (0.62, 1.798, 0.024),
                (0.514, 1.78, 0.02),
            ]:
                patch(s * x, y, r, r * 0.91, "fff5df")
    elif name in ("Tiger", "Calico"):
        tiger = name == "Tiger"
        for s in (-1, 1):
            for j in range(3):
                x = 0.179 + 0.043 * j
                y = 1.79 - 0.033 * (j % 2)
                dot(s * x, y, at(x, y) + 0.004, 0.012, "97564b", 10)
            for j in range(2 if tiger else 3):
                sy = 1.714 + 0.049 * j
                # Whiskers leave the whisker pad, then sweep back in a
                # shallow arc. Both roots are embedded in the muzzle.
                line(
                    [
                        (
                            s * (0.337 + 0.049 * k),
                            sy + 0.011 * (j - 0.73) * k - 0.00046 * k * k,
                            at(0.337, sy) - 0.055 * (k / 10) - 0.00256 * k * k,
                        )
                        for k in range(9 if tiger else 12)
                    ],
                    0.0065,
                    "804836" if tiger else "593438",
                    7,
                )


def calf_trunk(head):
    bone("Bill", (0, 1.884, 0.746), head)
    # A tapering S bend. Roll the cross section around the elbow of the
    # curl so even the underside of the tip has a continuous highlight.
    path = [
        (0, 2.172, 0.622, 0, 0.24),
        (0, 2.021, 0.704, 0.197, 0.196),
        (0, 1.89, 0.777, 0.206, 0.218),
        (-0.016, 1.708, 0.833, 0.181, 0.184),
        (-0.047, 1.535, 0.868, 0.149, 0.276),
        (-0.104, 1.424, 0.925, 0.131, 0.73),
        (-0.17, 1.373, 1.036, 0.117, 1.413),
        (-0.256, 1.394, 1.126, 0.109, 1.981),
        (-0.315, 1.465, 1.186, 0.119, 2.312),
        (-0.339, 1.519, 1.216, 0.135, 2.391),
        (-0.352, 1.554, 1.243, 0.122, 2.388),
        (-0.352, 1.57, 1.257, 0.067, 2.389),
        (-0.352, 1.562, 1.249, 0, 2.389),
    ]

    def trunk(row, t):
        x, y, z, r, a = row
        return x - r * sin(t), y + r * cos(t) * sin(a), z + r * cos(t) * cos(a)

    def tint(x, y, z):
        tone = mix(col("819ed5"), col("b3d8f9"), ramp(0.9, 1.222, z))
        for level in (1.682, 1.766, 1.847):
            tone = mix(
                tone, col("5475b2"), 0.59 * spot(x + 0.021, y - level - 1.17 * x * x, 0.154, 0.016)
            )
        return tone

    loft(path, trunk, tint, 40, 6)
    for s in (-1, 1):
        ball((-0.352 + s * 0.057, 1.57, 1.251), (0.033, 0.018, 0.051), "405382", (0.781, 0, 0), n=18)


def crocodile(head, at):
    bone("Bill", (0, 1.783, 0.782), head)
    for s in (-1, 1):
        # Recess each nostril inside a rounded, tapered alar rim, directed
        # forward and up. The last few rings turn inward into the opening.
        def nares(row, a):
            radius, relief = row
            u, v = radius * sin(a), -radius * cos(a)
            x = 0.209 * s + 0.152 * u + 0.013 * v * s
            y = 1.904 + 0.067 * v
            z = 1.260 - 0.127 * v
            # Sample the surface along the inclined normal. Melt the
            # perimeter into the nose, turning the central rings inward.
            lo, hi = -0.19, 0.19
            for _ in range(10):
                t = (lo + hi) * 0.5
                if z + 0.46 * t < at(x, y + 0.888 * t):
                    lo = t
                else:
                    hi = t
            rim = ramp(0.90, 0.39, radius)
            rise = lo + relief + 0.071 * v * rim
            return x, y + 0.888 * rise - 0.016 * rim, z + 0.46 * rise + 0.032 * rim

        def lining(row, a):
            r, h = row
            outer = mix(col("56bd83"), col("81cd7e"), ramp(0.94, 0.4, r))
            return mix(col("173b33"), outer, ramp(0.319, 0.435, r))

        loft(
            [
                (0, -0.071),
                (0.85, -0.042),
                (1.12, -0.012),
                (0.97, 0.003),
                (0.74, 0.027),
                (0.6, 0.071),
                (0.47, 0.084),
                (0.39, 0.075),
                (0.328, 0.045),
                (0.23, 0.019),
                (0, 0.009),
            ],
            nares,
            None,
            24,
            2,
            lining=lining,
        )
        for x, y in [(0.353, 1.857), (0.417, 1.824), (0.382, 1.886)]:
            dot(s * x, y, at(x, y) + 0.003, 0.014, "38845d", 10)


def special_face(head, name, at):
    if name == "Elephant":
        return calf_trunk(head)
    if name == "Croc":
        return crocodile(head, at)
    y = 1.786 if name == "Fawn" else 1.806 if name == "Firefox" else 1.822
    r, h, tone = {
        "Calico": (0.085, 0.057, "bb5661"),
        "Tiger": (0.142, 0.07, "61333a"),
        "Firefox": (0.122, 0.062, "281a26"),
        "Koala": (0.151, 0.163, "342d40"),
        "Fawn": (0.123, 0.071, "47272a"),
    }[name]
    y += 0.086 if name == "Koala" else 0
    z = at(0, y) + 0.026
    bone("Bill", (0, y, z), head)
    ball(
        (0, y, z),
        (r, h, 0.105 if name == "Koala" else 0.082),
        tone,
        e=0.939,
        t=0.139 if name == "Koala" else -0.323,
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
        inside = ramp(0.678, 0.832, cos(t)) * ramp(0.081, 0.159, w) * ramp(2.29, 2.469, y)
        return mix(col(outer), col(inset), inside)

    loft(rows, shape, None, 40, 4, lining)


def long_ear(name, s):
    if name == "Mochi":
        # The channel in each ear runs almost to the rounded tip.
        # Only a slight difference in cant between the alert pair.
        rows = [
            (0.305, 2.263, -0.17, 0, 0, 0.135),
            (0.325, 2.446, -0.117, 0.143, 0.124, 0.14),
            (0.357, 2.645, -0.104, 0.195, 0.153, 0.182),
            (0.407, 2.827, -0.118, 0.199, 0.148, 0.23),
            (0.455, 3.005, -0.149, 0.159, 0.118, 0.256),
            (0.484, 3.101, -0.186, 0.097, 0.076, 0.267),
            (0.493, 3.143, -0.196, 0, 0, 0.279),
        ]
        if s > 0:
            rows = [
                (x + 0.091 * (y - 2.26), y, -0.014 + z, w, d, a + 0.112) for x, y, z, w, d, a in rows
            ]
        folded_ear(s, rows, cotton, "ed839a")
    else:
        # Fold from the crown over the temples, then hang freely beside the
        # jaw. Lighter curled edge and a shadow along the inner fold.
        def drape(row, a):
            x, y, z, width, thick = row
            u, v = s * sin(a), cos(a)
            return (
                s * (x + width * (0.622 * u - 0.547 * v)),
                y + 0.11 * width * u + (0.032 if s == 1 else 0),
                z + width * 0.856 * u + thick * v + 0.021 * cos(2 * a) * width,
            )

        def tint(row, a):
            return mix(
                col("9f512d"), col("d99044"), ramp(-0.84, 1.2, s * sin(a) + (row[1] - 2.15) * 1.24)
            )

        loft(
            [
                (0.935, 1.621, 0.128, 0, 0),
                (0.942, 1.642, 0.143, 0.136, 0.079),
                (0.965, 1.743, 0.135, 0.274, 0.142),
                (0.979, 1.991, 0.073, 0.322, 0.17),
                (0.904, 2.24, -0.004, 0.289, 0.167),
                (0.766, 2.417, -0.026, 0.252, 0.165),
                (0.63, 2.478, -0.051, 0.167, 0.145),
                (0.529, 2.461, -0.08, 0, 0),
            ],
            drape,
            None,
            40,
            4,
            tint,
        )


def fan_ear(s):
    # Sculpt a continuous broad, cupped shell with the lobule curling
    # towards the face. The inset pink tissue follows the shell itself.
    def form(row, t):
        r, z = row
        u, v = s * r * sin(t), -r * cos(t)
        width = 0.508 + 0.097 * v
        x = 0.917 + width * u + 0.103 * v
        scallop = 0.014 * r**2 * sin(5 * t + 0.6)
        y = 2.045 + 0.548 * v + 0.078 * u + scallop
        depth = -0.19 + z + 0.125 * u + 0.098 * u * u + 0.117 * v * v - 0.077 * u * v
        return s * x, y, depth

    def lining(row, t):
        r, z = row
        v = -r * cos(t)
        rim = mix(col("678ac3"), col("abcdf1"), ramp(-0.91, 0.87, v))
        inner = mix(col("cb81a3"), col("ffcbcb"), ramp(-1, 1, 0.57 * v + 0.41 * s * sin(t)))
        return mix(rim, inner, ramp(0.848, 0.654, r) * ramp(-0.014, 0.04, z))

    loft(
        [
            (0, -0.247),
            (0.489, -0.208),
            (0.803, -0.143),
            (0.969, -0.074),
            (1, 0.038),
            (0.927, 0.125),
            (0.812, 0.163),
            (0.756, 0.162),
            (0.646, 0.114),
            (0.459, 0.076),
            (0, 0.06),
        ],
        form,
        None,
        60,
        3,
        lining,
    )


def koala_ear(s):
    # A single cupped disk of felt with a brushed cream rim. Radius
    # grows from the rear pole and returns through the hollow to the front.
    def form(row, t):
        r, z = row
        fluff = 0.016 * sin(15 * t + 0.43 * s) + 0.011 * sin(27 * t) + 0.006 * sin(43 * t)
        radius = r * (1 + fluff * r * r)
        x = radius * sin(t)
        y = -radius * cos(t)
        return 0.91 * s + 0.492 * x - 0.065 * s * y, 2.248 + 0.369 * y, -0.133 + z + 0.062 * x * s

    def lining(row, t):
        r, z = row
        if z < 0:
            return mix(col("8b90ae"), col("b6bbd4"), r * 0.71)
        rim = ramp(0.973, 0.879, r)
        inner = ramp(0.752, 0.543, r + 0.048 * sin(17 * t) + 0.028 * sin(32 * t))
        return mix(mix(col("aab1ce"), col("fff4eb"), rim), col("e298a1"), inner)

    loft(
        [
            (0, -0.161),
            (0.55, -0.145),
            (0.877, -0.094),
            (1, 0.014),
            (0.934, 0.132),
            (0.769, 0.195),
            (0.529, 0.168),
            (0.314, 0.121),
            (0, 0.118),
        ],
        form,
        None,
        96,
        3,
        lining,
    )


def antler(s):
    # Velvet antlers curve toward one another. Taper each tine into
    # a rounded tip, and keep the burr embedded in the skull.
    def branch(rows):
        plume(
            [(x * s, y, z, r) for x, y, z, r in rows],
            [(0, "73412d"), (0.71, "995635"), (0.922, "d69258")],
            14,
        )

    branch(
        [
            (0.36, 2.385, -0.104, 0),
            (0.39, 2.485, -0.131, 0.092),
            (0.438, 2.63, -0.15, 0.073),
            (0.508, 2.783, -0.185, 0.062),
            (0.503, 2.931, -0.218, 0.05),
            (0.467, 3.01, -0.216, 0.03),
            (0.455, 3.031, -0.214, 0),
        ]
    )
    branch(
        [
            (0.47, 2.727, -0.167, 0),
            (0.501, 2.766, -0.18, 0.057),
            (0.617, 2.839, -0.175, 0.049),
            (0.669, 2.908, -0.169, 0.027),
            (0.68, 2.933, -0.167, 0),
        ]
    )
    branch(
        [
            (0.423, 2.573, -0.151, 0),
            (0.423, 2.623, -0.148, 0.053),
            (0.338, 2.711, -0.115, 0.045),
            (0.307, 2.784, -0.101, 0.025),
            (0.306, 2.808, -0.1, 0),
        ]
    )


def special_ear(name, body, s):
    if name == "Croc":
        # The paired cartilage ridges behind the eyes reuse the soft ear
        # bones so a bump can flex them without mammalian ears.
        ball((s * 0.407, 2.321, 0.278), (0.235, 0.189, 0.283), "50b67c", (-0.36, 0, 0.11 * s), n=24)
        for j in range(3):
            ball(
                (s * (0.316 - j * 0.054), 2.423 - 0.081 * j * j, -0.329 - 0.204 * j),
                (0.111, 0.171, 0.121),
                "288f69",
                (-0.6 - 0.295 * j, 0, 0),
                t=0.265,
                n=18,
            )
        return
    if name == "Koala":
        koala_ear(s)
        return
    if name == "Elephant":
        fan_ear(s)
        return
    outer, inner, x, y, w, h, tilt, taper = {
        "Calico": (
            "f39538" if s < 0 else "463845",
            "fa9b9f",
            0.592,
            2.43,
            0.318,
            0.362,
            -0.418,
            0.583,
        ),
        "Tiger": (fur, "ffb48c", 0.689, 2.399, 0.312, 0.249, -0.306, 0.096),
        "Firefox": (W, "663443", 0.669, 2.412, 0.342, 0.34, -0.478, 0.359),
        "Fawn": (body, "ffe3bc", 0.811, 2.337, 0.226, 0.504, -1.177, 0.412),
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
    if name == "Fawn":
        antler(s)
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
        # Puppy brush, round at the base and tapered at the wagging end.
        plume(
            [
                (0, 0.71, -0.403, 0),
                (0, 0.706, -0.586, 0.145),
                (0.017, 0.709, -0.81, 0.165),
                (0.063, 0.779, -1.006, 0.147),
                (0.084, 0.904, -1.145, 0.122),
                (0.064, 1.026, -1.208, 0.085),
                (0.038, 1.073, -1.215, 0),
            ],
            [(0, "dc8c42"), (0.71, "f6bc68")],
        )
    elif name == "Croc":
        plume(
            [
                (0, 0.765, -0.362, 0),
                (0, 0.723, -0.6, 0.239),
                (0, 0.641, -0.842, 0.284),
                (0.038, 0.579, -1.101, 0.241),
                (0.134, 0.551, -1.356, 0.171),
                (0.265, 0.601, -1.57, 0.111),
                (0.348, 0.709, -1.717, 0.074),
                (0.36, 0.766, -1.781, 0),
            ],
            [(0, body), (0.52, "4eb87a"), (0.93, "7bd48a")],
        )
        for x, y, z, r in [
            (0, 0.908, -0.843, 0.121),
            (0.029, 0.812, -1.074, 0.119),
            (0.112, 0.705, -1.335, 0.106),
            (0.249, 0.691, -1.542, 0.073),
        ]:
            ball((x, y, z), (0.77 * r, 1.53 * r, r), "258367", (-0.377, 0, 0), t=0.32, n=18)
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
        dye("d58843", back * ramp(0.47, 0.63, h) * ramp(1.4, 1.14, h + 0.15 * cos(6 * x)))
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
        dye("7f89c9", 0.38 * back * ramp(1.52, 0.51, h))
        dye("c2dcfc", front * ramp(0.542, 0.404, x + 0.101 * cos(6 * h)) * ramp(0.312, 0.65, h))
    elif name == "Croc":
        bib = front * ramp(0.526, 0.397, x + 0.039 * cos(6 * h))
        dye("ffeaac", bib)
        for y in (0.531, 0.805, 1.079, 1.342):
            dye("ecb863", bib * 0.53 * ramp(0.061, 0.008, abs(y - h + 0.351 * x * x)))
        for j in range(3):
            dye("2d9770", back * patch(0, 0.895 + j * 0.258, 0.158, 0.094))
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
        (1.599, 0.506, 0.463, -0.018),
        (1.679, 0.467, 0.43, 0.003),
    ]
    profile += [(HINGE + (y - FACE_Y) * SY, w * sx, r * sz, z * sz + 0.038) for y, w, r, z in CROWN]

    def point(row, t):
        h, w, r, z = row
        # Allocate more columns to the front markings than to the plain
        # back. This keeps the stripe and the eye masks soft in close-ups.
        t -= (0.353 + 0.159 * ramp(1.38, 2.08, h)) * sin(t)
        hip, shoulder, belly, chest = portrait.cut
        t1 = ramp(0.68, 1.465, h)
        blend = ramp(1.734, 1.575, h)
        w *= 1 + blend * (hip + t1 * (shoulder - hip) - 1)
        r *= 1 + blend * (belly + t1 * (chest - belly) - 1)
        exponent = 2.06 + (power - 2.06) * ramp(1.56, 1.9, h)
        x = w * pw(sin(t), 2 / exponent)
        depth = z + r * pw(cos(t), 2 / exponent)
        y = (h - HINGE) / SY + FACE_Y
        support = ramp(1.353, 1.479 if root.name == "Croc" else 1.639, y)
        depth += sz * snout(x / sx, y, animal) * ramp(0.07, 0.6, cos(t)) * support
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
                muzzle = ramp(1.27, 0.69, (x / 0.494) ** 2 + ((y - 1.723) / 0.21) ** 2 + fibre)
                blaze = ramp(0.181, 0.042, x + 0.022 * sin(y * 18)) * ramp(2.19, 1.847, y)
                brow = spot(x - 0.421, y - 2.141 + 0.23 * (x - 0.418), 0.116, 0.055)
                mask = max(muzzle, blaze, 0.68 * brow, ramp(1.807, 1.53, y + 0.19 * x))
            if bunny:
                mask = 0.91 * ramp(1.3, 0.55, (x / 0.462) ** 2 + ((y - 1.758) / 0.208) ** 2)
                mask = max(
                    mask, 0.7 * ramp(0.115, 0.046, x) * ramp(2.161, 1.811, y) * ramp(1.626, 1.743, y)
                )
            if duck:
                mask = ramp(1.973, 1.726, y - 0.053 * sin(6 * x))
            coat_face = mix(coat_face, light, mask * front)
            if bear:
                dx = x - 0.403
                dy = y - 1.92 + 0.615 * dx
                patch = (dx / 0.215) ** 2 + (dy / 0.208) ** 2
                coat_face = mix(coat_face, dark, front * ramp(1.408, 0.642, patch + fibre))
            coat_face = mix(
                coat_face,
                flush,
                front
                * spot(x - 0.582, y - 1.799, 0.173, 0.101)
                * (0.54 if bunny else 0.187 if bear else 0.323),
            )
            if root.name in new_names:
                coat_face = markings(root.name, coat_face, u / sx, y, depth, front, fibre)
            c = mix(c, coat_face, chin)
        # Ambient occlusion under chin, across the arm seams and in the eye sockets.
        eye = 0.307 * spot(x - portrait.eyes[0], y - portrait.eyes[1], 0.139, 0.145) * front
        neck = 0.406 * spot(h - 1.681, depth - 0.228, 0.225, 0.772)
        pit = 0.332 * spot(abs(u) - 0.585, h - 1.145, 0.219, 0.646) * spot(depth, 0, 0.405, 1)
        base = 0.194 * spot(h - 0.317, 0, 0.247, 1)
        return tuple(a * (1 - eye - neck - pit - base) for a in c)

    # Concentrate samples at the eyes, lip and forehead. Preserve the
    # closed surface and use fewer rows around the largely plain belly.
    rows = (2, 2, 3, 3, 4, 4, 4, 3, 2, 2, 2, 3, 3, 4, 5, 5, 6, 8, 8, 6, 4, 3, 2)
    assert len(rows) == len(profile) - 1
    if root.name == "Croc":
        rows = (*rows[:12], 5, 9, 12, 10, 9, *rows[17:])

    def mouth(points, shades, faces, segments):
        seam = next(j for j, (y, *_) in enumerate(CROWN) if y == 1.68)
        ring = sum(rows[: len(profile) - len(CROWN) + seam])
        mouth_weights.update(
            carve(
                root.name,
                points,
                shades,
                faces,
                segments,
                ring,
                (sx, SY, sz),
                (HINGE, FACE_Y),
                lambda x, y: front(x, y, animal),
                paint,
                col,
                mix,
            )
        )

    loft(
        profile,
        point,
        paint,
        segments=160 if root.name == "Croc" else 136,
        divisions=rows,
        sculpt=None if duck else mouth,
    )
    if duck:
        # The soft tissue behind the bill flexes at its lower edge. Wrap
        # the rear of the tongue all the way to both corners of the gape.
        start = len(verts)

        def hinge(ring, a):
            height, radius = ring
            u, v = sin(a) * radius, cos(a) * radius
            d = 0.792 + 0.092 * v + 0.12 * u * u
            return 0.359 * sx * u, HINGE + (height + 0.037 * u * u - FACE_Y) * SY, 0.038 + sz * d

        loft(
            [
                (1.687, 0),
                (1.701, 0.73),
                (1.739, 0.965),
                (1.768, 1),
                (1.803, 0.91),
                (1.848, 0.56),
                (1.854, 0),
            ],
            hinge,
            None,
            32,
            2,
            lining=lambda row, a: mix(col("391427"), col("852b32"), abs(sin(a)) ** 2),
        )
        for i in range(start, len(verts)):
            local = verts[i]
            y = FACE_Y + (local.z + 1.05 - HINGE) / SY
            mouth_weights[i] = (ramp(1.791, 1.723, y - 0.037 * (local.x / (sx * 0.359)) ** 2), 0)


def features(head, animal):
    dog, bunny, duck, bear = animal

    def at(x, y):
        return front(x, y, animal)

    jaw = mouth_bones(root.name, head, at, empty)
    if root.name in new_names:
        special_face(head, root.name, at)
        dentition(root.name, at, loft, col, mix)
        if root.name == "Croc":
            bone("BillLower", (0, 1.672, 0.75), jaw)
            dentition("Croc", at, loft, col, mix, lower=True)
    elif not duck:
        w, h, d = (
            (0.171, 0.107, 0.112) if dog else (0.137, 0.075, 0.082) if bear else (0.074, 0.05, 0.044)
        )
        y = 1.833 if dog else 1.813
        z = at(0, y) + 0.024
        bone("Bill", (0, y, z), head)
        ball(
            (0, y, z),
            (w, h, d),
            "32232a" if dog or bear else "a0555d",
            (0.017, 0, 0),
            e=0.947,
            t=-0.217 if dog else -0.364,
            n=32,
        )
        ball(
            (-0.026, y + h * 0.48, z + d * 0.843),
            (0.266 * w, 0.087 * h, 0.071 * d),
            "785859" if not bunny else "fca1a0",
            n=14,
        )
        for s in [-1, 1]:
            if dog:
                ball(
                    (s * 0.084, y - 0.016, z + 0.094),
                    (0.024, 0.011, 0.012),
                    "17151c",
                    (0, s * 0.36, s * 0.35),
                    n=12,
                )
                for x, sy in [(0.219, 1.841), (0.27, 1.798), (0.257, 1.749)]:
                    dot(s * x, sy, at(x, sy) + 0.008, 0.014, "995e4c", 10)
        expression(root.name, at)
        dentition(root.name, at, loft, col, mix)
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

        # Two curved keratin shells. The soft inner surfaces recede into the
        # bill, leaving room for a separate tongue that follows the mandible.
        def shell(upper):
            def bill(row, t):
                z, radius, arch = row
                x = sin(t)
                v = -cos(t) if upper else cos(t)
                inner = v < 0
                rim = 1.763 + 0.039 * x * x * radius + 0.23 * (z - 1.013) ** 2
                curve = 0.004 + (arch * v if not inner else -0.028 * v * radius)
                return (0.41 if upper else 0.38) * x * radius, rim + (curve if upper else -curve), z

            def shade(row, t):
                inside = cos(t) * (1 if upper else -1)
                outer = "ffb32b" if upper else "fa9023"
                return mix(
                    col(outer),
                    col("6e2530" if upper else "873339"),
                    ramp(-0.08, 0.25, inside) * ramp(0.12, 0.38, row[1]),
                )

            length = 0 if upper else -0.034
            size = 1 if upper else 0.74
            loft(
                [
                    (0.61, 0, 0),
                    (0.719, 0.76, 0.145 * size),
                    (0.897, 1, 0.165 * size),
                    (1.07, 0.96, 0.142 * size),
                    (1.223 + length, 0.67, 0.09 * size),
                    (1.288 + length, 0.30, 0.046 * size),
                    (1.302 + length, 0, 0),
                ],
                bill,
                None,
                40,
                4,
                lining=shade,
            )

        shell(True)
        for s in [-1, 1]:
            ball(
                (s * 0.127, 1.919, 1.038),
                (0.026, 0.011, 0.037),
                "af5118",
                (0.22, s * 0.08, 0),
                n=16,
            )
        bone("BillLower", (0, 1.776, 0.751), jaw)
        shell(False)
        bone("Tongue", (0, 1.738, 0.856), jaw)

        def tip(row, a):
            z, w, h = row
            x = w * sin(a)
            center = 1.725 + 0.15 * (z - 0.99) ** 2
            return x, center - h * cos(a) - 0.006 * spot(x, z - 1.06, 0.032, 0.112), z

        loft(
            [
                (0.792, 0, 0),
                (0.87, 0.131, 0.025),
                (0.988, 0.167, 0.029),
                (1.091, 0.153, 0.024),
                (1.161, 0.102, 0.015),
                (1.185, 0, 0),
            ],
            tip,
            lambda x, y, z: mix(col("a8364d"), col("ff8f90"), ramp(0.81, 1.129, z)),
            30,
            3,
        )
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
    # Resolve the lower inside edge as well as the bridge. A nose pad
    # can otherwise hide the rim on a short, wide muzzle.
    lens_clearance = max(at(ex - 0.247, ey - 0.069), at(ex - 0.19, ey - 0.142)) + 0.015
    head["optical"] = [ex, ey - FACE_Y, max(ez + 0.135, at(0, ey + 0.074) + 0.056, lens_clearance)]
    if name == "Elephant":
        head["optical"][2] = max(head["optical"][2], 0.977)
    head["hatFit"] = [CROWN[8][1] / 0.704, CROWN[8][2] / 0.602]

    if name in ("Panda", "Fawn", "Elephant", "Koala", "Tiger"):
        tone, rise, lean, count = {
            "Panda": (W, 0.149, 0.49, 2),
            "Fawn": ("ae5c36", 0.182, -0.58, 3),
            "Elephant": ("6386c8", 0.136, 0.92, 3),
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
                v *= 1 - 0.147 * u * u
            if name == "Tiger" and v > 0:
                v *= 0.951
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
                    v += 0.041
                points.append(vec(lens(u, v, d)))
                glow = ramp(0.59, -0.82, v)
                shades.append(
                    mix(
                        ink,
                        jade,
                        (0.04 + 0.96 * glow)
                        * (0.16 if j == 3 else 0.88 if name == "Calico" else 0.53),
                    )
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
        dot(*lens(-0.234 * s, 0.335, 0.081), glint * 0.252, shine, n=14)
        dot(*lens(0.271 * s, -0.294, 0.078), glint * 0.085, "fff4dc", n=10)
        if name in ("Calico", "Fawn", "Elephant"):
            wing = 0.104 if name == "Elephant" else 0.153
            top = [lens(sin(i * 0.17), cos(i * 0.17), 0.038) for i in range(-6, 9)]
            top.append(lens(1.02 + wing, 0.37 + wing * 0.64, 0.024))
            line(top, 0.012, "382233", 8)
            if name == "Fawn":
                line([top[-5], lens(0.974, 1.07, 0.025)], 0.01, "432536", 7)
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
        if species in ("Croc", "Elephant"):
            for j in (-1, 0, 1):
                ball(
                    (x + s * 0.046 + 0.134 * j, 0.367, 0.221 - 0.039 * j * j),
                    (0.059, 0.075, 0.04),
                    "cee0f8" if species == "Elephant" else "ffecbe",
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
                bone("Bow", (-0.413, 2.535, 0.244), ear)
                for k in (-1, 1):
                    ball(
                        (-0.413 + k * 0.12, 2.535 + 0.028 * k, 0.244),
                        (0.118, 0.093, 0.074),
                        mint,
                        (0, 0, 0.25),
                        e=0.68,
                        t=0.08,
                        n=16,
                    )
                dot(-0.413, 2.535, 0.309, 0.069, "6bf8bf")
        if bear:
            ball(
                (s * 0.677, 2.419, -0.121),
                (0.283, 0.227, 0.197),
                fur,
                (0, s * 0.31, 0),
                n=34,
            )
            ball(
                (s * 0.703, 2.422, 0.009),
                (0.171, 0.137, 0.081),
                "503845",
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
        make(kind, (j - (len(friends) - 1) / 2) * 2.86, body, leg, arm)
else:
    make("Corgi", -3.75, "edac5e", W, "ecaa58")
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
