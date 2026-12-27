"""Build the Bump Bay plush crew, bind rigid parts and bake vertex occlusion.
Coordinates below are game coordinates: +Y is up, +Z is facing the camera.
Run via npm run models (Blender 4.3+).
"""

import math
import os

import bpy
from mathutils import Vector, Euler, Quaternion
from mathutils.bvhtree import BVHTree
from math import sin, cos, pi, sqrt

bpy.ops.wm.read_factory_settings(use_empty=True)
folder = os.path.dirname(os.path.abspath(__file__))


def vec(p):
    return Vector((p[0], -p[2], p[1]))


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


def loft(profile, emit, paint, segments=72, divisions=4):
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
            p = emit(row, 2 * pi * k / segments)
            ring.append(len(points))
            points.append(vec(p))
            shades.append(paint(*p))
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
SY = 0.957
CROWN = [
    (1.399, 0.613, 0.551, 0.007),
    (1.484, 0.681, 0.646, 0.017),
    (1.573, 0.764, 0.698, 0.021),
    (1.68, 0.84, 0.738, 0.021),
    (1.799, 0.883, 0.761, 0.009),
    (1.905, 0.897, 0.768, 0),
    (2.024, 0.884, 0.752, -0.008),
    (2.183, 0.819, 0.698, -0.015),
    (2.334, 0.704, 0.602, -0.021),
    (2.456, 0.553, 0.462, -0.026),
    (2.551, 0.35, 0.287, -0.034),
    (2.599, 0.155, 0.127, -0.037),
    (2.611, 0, 0, -0.038),
]


def snout(x, y, animal):
    dog, bunny, duck, bear = animal
    muzzle = spot(x, y - 1.793, 0.421, 0.268)
    jowl = spot(abs(x) - 0.165, y - 1.766, 0.239, 0.185)
    cheek = spot(abs(x) - 0.522, y - 1.799, 0.228, 0.149)
    orbit = spot(abs(x) - 0.388, y - 1.975, 0.132, 0.149)
    length = 0.197 if dog else 0.116 if bear else 0.089 if bunny else 0.038
    return muzzle * length + (0.028 if duck else 0.052) * jowl + 0.039 * cheek - 0.026 * orbit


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
    return z + r * max(0, 1 - abs(x / w) ** 2.08) ** (1 / 2.08) + snout(x, y, animal)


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
paintbox = {k: col(k) for k in ["fff4de","ff9938","442b33","392f3c","f7ca7a","753c2a","a4dfef","fffdf7","e68e4c","ff8e86"]}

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
        dye("fff4de", max(muzzle, ellipse(0.38, 2.14, 0.176, 0.074)) * front)
        for i in range(3):
            length = 0.44 if i == 0 else 0.32
            x0 = 0.22 * i + 0.13 * (y - 2.55)
            dye(
                "442b33",
                ramp(0.085, 0.024, abs(x - x0) + rough + 0.16 * (2.36 - y))
                * ramp(2.58 - length, 2.69 - length, y),
            )
        for i in range(3):
            edge = y - (1.74 + i * 0.168 + 0.21 * (x - 0.62) + 0.036 * sin(x * 7))
            dye(
                "442b33", ramp(0.085, 0.028, abs(edge) + rough) * ramp(0.52, 0.72, x) * ramp(-0.48, -0.1, d)
            )
        dye("442b33", ramp(-0.16, -0.55, d) * ramp(0.66, 0.89, cos(27 * x + 3 * y)))
    if name == "Firefox":
        cheek = max(muzzle, ellipse(0.53, 1.77, 0.35, 0.174), ellipse(0.42, 2.185, 0.18, 0.086))
        dye("fff4de", cheek * front)
        dye(
            "753c2a",
            front
            * ramp(0.09, 0.025, abs(x - 0.36 - 0.45 * (1.98 - y)))
            * ramp(2.03, 1.916, y)
            * ramp(1.58, 1.79, y),
        )
    if name == "Koala":
        dye("fffdf7", front * 0.87 * max(ellipse(0, 1.77, 0.35, 0.162), ellipse(0.4, 2.128, 0.115, 0.04)))
    if name == "Fawn":
        dye("fff4de", front * max(muzzle, ellipse(0.389, 2.15, 0.138, 0.054)))
        for px, py in [(0.16, 2.28), (0.075, 2.39), (0.66, 1.91), (0.72, 1.84), (0.59, 1.83)]:
            dye("fffdf7", ellipse(px, py, 0.052, 0.048) * front)
    if name == "Elephant":
        dye("a4dfef", 0.86 * muzzle * front)
    dye("ff8e86", front * 0.59 * ellipse(0.55, 1.80, 0.124, 0.067))
    return current


def special_face(head, name, at):
    if name == "Elephant":
        bone("Bill", (0, 1.872, 0.8), head)

        # A curved, upturned trunk with a scalloped tip and paired nostrils.
        def trunk(row, t):
            y, z, r, angle = row
            return -r * sin(t), y + r * cos(t) * sin(angle), z + r * cos(t) * cos(angle)

        loft(
            [
                (2.065, 0.71, 0, 0),
                (1.944, 0.782, 0.163, 0),
                (1.797, 0.858, 0.15, 0.22),
                (1.634, 0.886, 0.126, 0.32),
                (1.543, 0.963, 0.114, 1.0),
                (1.524, 1.073, 0.113, 1.71),
                (1.571, 1.156, 0.13, 2.11),
                (1.595, 1.174, 0, 2.11),
            ],
            trunk,
            lambda x, y, z: mix(col("79accd"), col("b9ebf1"), ramp(0.87, 1.18, z)),
            32,
        )
        for s in (-1, 1):
            ball((0.056 * s, 1.59, 1.189), (0.031, 0.019, 0.021), "355270", (-0.74, 0, 0))
            ball((0.195 * s, 1.713, 0.835), (0.059, 0.114, 0.064), W, (0.62, 0, -0.17 * s), t=-0.34)
        for j in range(3):
            line(
                [
                    (k * 0.042, 1.893 - j * 0.066 + 0.009 * k * k, 0.98 + 0.02 * j - 0.011 * k * k)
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
    line([(0, v, at(0, v) + 0.007) for v in (1.747, 1.782, 1.823)], 0.012, "573039")
    for s in (-1, 1):
        path = []
        for j in range(13):
            k = j / 12
            x = s * k * 0.148
            sy = 1.753 - 0.032 * sin(k * pi) + 0.023 * k
            path.append((x, sy, at(x, sy) + 0.007))
        line(path, 0.014, "52303b")
        if name in ("Calico", "Tiger"):
            for j in range(3):
                x = 0.191 + 0.041 * j
                sy = 1.803 - 0.027 * (j % 2)
                dot(s * x, sy, at(x, sy) + 0.004, 0.012, "975854")
                sy = 1.735 + 0.048 * j
                line(
                    [
                        (
                            s * (0.46 + 0.038 * k),
                            sy + 0.008 * (j - 1) * k,
                            at(0.46, sy) + 0.018 - 0.003 * k * k,
                        )
                        for k in range(11)
                    ],
                    0.009,
                    "693f39",
                    7,
                )


def special_ear(name, body, s):
    outer, inner, x, y, w, h, tilt, taper = {
        "Calico": ("f39538" if s < 0 else "463845", "fa9b9f", 0.573, 2.455, 0.341, 0.396, -0.449, 0.55),
        "Tiger": (fur, "ffb48c", 0.643, 2.442, 0.294, 0.292, -0.157, 0.05),
        "Firefox": (W, "663443", 0.625, 2.434, 0.329, 0.347, -0.509, 0.431),
        "Koala": ("939ab8", "f6c2ce", 0.816, 2.29, 0.398, 0.407, -0.2, 0.06),
        "Fawn": (body, "ffe3bc", 0.743, 2.303, 0.242, 0.407, -1.186, 0.27),
        "Elephant": ("76acd1", "fab8c9", 0.867, 2.042, 0.395, 0.546, -0.21, -0.11),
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
        for i in range(11):
            a = i * 0.416 - 0.625
            ball(
                (s * (x + 0.307 * sin(a)), y + 0.31 * cos(a), 0.04),
                (0.099, 0.124, 0.088),
                "e3e0f0",
                (0, 0, -s * a),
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


def special_tail(name, body):
    if name in ("Fawn", "Koala"):
        ball((0, 0.835, -0.651), (0.206, 0.275, 0.212), W, (0.53, 0, 0), t=0.31, n=28)
    elif name == "Elephant":
        line([(0, 0.81, -0.614), (0.128, 0.595, -0.77), (0.297, 0.512, -0.756)], 0.042, body)
        ball((0.334, 0.476, -0.791), (0.09, 0.105, 0.078), "5382a7")
    else:
        radius = 0.229 if name == "Firefox" else 0.121

        def sweep(row, t):
            angle, r = row
            return (
                -r * sin(t) + 0.34 * sin(angle * 0.85),
                0.971 - (0.32 + r * cos(t)) * cos(angle),
                -0.514 - (0.555 + r * cos(t)) * sin(angle),
            )

        dark = "4d3035" if name != "Calico" else "463644"

        def shade(x, y, z):
            if name == "Calico":
                return mix(col("efa34e"), col(dark), ramp(1, 1.09, y))
            return mix(
                col("ff9f4b" if name == "Tiger" else "ffb364"),
                col(dark if name == "Tiger" else "ac422b"),
                ramp(-0.45, 0.44, cos(y * 22 + (z + 0.79) * 4)),
            )

        loft(
            [
                (a, r * radius)
                for a, r in [
                    (-0.14, 0),
                    (0.1, 0.72),
                    (0.63, 0.89),
                    (1.18, 1),
                    (1.81, 1.1),
                    (2.33, 1.07),
                    (2.73, 0.91),
                    (2.93, 0.57),
                    (3.02, 0),
                ]
            ],
            sweep,
            shade,
            32,
        )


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
        t -= 0.526 * sin(t)
        stock = spot(h - 0.974, 0, 0.47, 1)
        w *= 1 + stock * (0.063 if bear else -0.027 if bunny else 0)
        x = w * pw(sin(t), 2 / 2.08)
        depth = z + r * pw(cos(t), 2 / 2.08)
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
        else:
            bib = (u / 0.514) ** 2 + ((h - 1.065) / 0.879) ** 2
            c = mix(c, cream, front * ramp(1.312, 0.712, bib - 0.16 * depth + fibre))
        if chin:
            mask = 0
            coat_face = mix(coat, shade, 0.113 * ramp(1.88, 2.61, y))
            if dog:
                stripe = ramp(0.043, -0.041, x - 0.091 - 0.23 * (2.23 - y) ** 2 + fibre) * ramp(
                    2.519, 2.259, y
                )
                dip = 1.887 - 0.193 * x + 0.042 * sin(7 * x) + fibre
                mask = max(ramp(dip + 0.06, dip - 0.057, y), stripe)
                brow = ((x - 0.421) / 0.113) ** 2 + ((y - 2.178 + 0.206 * (x - 0.421)) / 0.065) ** 2
                mask = max(mask, ramp(1.552, 0.297, brow) * 0.84)
            if bunny:
                mask = 0.91 * ramp(1.3, 0.55, (x / 0.462) ** 2 + ((y - 1.758) / 0.208) ** 2)
                mask = max(mask, 0.7 * ramp(0.115, 0.046, x) * ramp(2.161, 1.811, y))
            if duck:
                mask = ramp(1.973, 1.726, y - 0.053 * sin(6 * x))
            coat_face = mix(coat_face, light, mask * front)
            if bear:
                dx = x - 0.417
                dy = y - 1.95 + 0.605 * dx
                patch = (dx / 0.211) ** 2 + (dy / 0.252) ** 2
                coat_face = mix(coat_face, dark, front * ramp(1.408, 0.642, patch + fibre))
            coat_face = mix(
                coat_face,
                flush,
                front
                * spot(x - 0.582, y - 1.799, 0.173, 0.101)
                * (0.581 if bunny else 0.123 if bear else 0.37),
            )
            if root.name in new_names:
                coat_face = markings(root.name,coat_face,u/sx,y,depth,front,fibre)
            c = mix(c, coat_face, chin)
        # Ambient occlusion under chin, across the arm seams and in the eye sockets.
        eye = 0.26 * spot(x - 0.384, y - 1.981, 0.139, 0.145) * front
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
        special_face(head,root.name,at)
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
            path = []
            for i in range(12):
                k = i / 11
                x = s * (0.165 if dog else 0.128) * k
                sy = 1.759 - 0.028 * sin(pi * k) + 0.022 * k
                path.append((x, sy, at(x, sy) + 0.006))
            line(path, 0.014 if bunny else 0.016, "492637")
            if dog:
                for x, sy in [(0.213, 1.834), (0.262, 1.798), (0.224, 1.765)]:
                    dot(s * x, sy, at(x, sy), 0.0135, "995e4c", 10)
        line([(0, h, at(0, h) + 0.005) for h in (1.761, 1.782, 1.809)], 0.014, "452132")
        if dog:
            bone("Tongue", (0, 1.756, 0.981), head)
            ball((0, 1.716, at(0, 1.734) + 0.011), (0.068, 0.067, 0.033), "ff767c", (0.19, 0, 0), n=24)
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

        ball((0, 1.811, 0.876), (0.355, 0.129, 0.308), "ffb32b", (0.064, 0, 0), n=38, warp=bill)
        for s in [-1, 1]:
            ball((s * 0.109, 1.913, 1.001), (0.026, 0.011, 0.037), "af5118", (0.32, s * 0.08, 0), n=16)
        bone("BillLower", (0, 1.776, 0.751), head)
        ball((0, 1.728, 0.865), (0.312, 0.097, 0.277), "fa8c23", (0.035, 0, 0), n=30, warp=bill)
        ball((0, 1.754, 0.908), (0.332, 0.041, 0.277), "a94417", (0.035, 0, 0), n=30, warp=bill)
        bone("Tuft", (0, 2.52, -0.06), head)
        for j in [-1, 0, 1]:
            ball(
                (j * 0.074, 2.607, -0.06),
                (0.08, 0.189 - 0.045 * abs(j), 0.11),
                "e59935" if not j else "ffbe65",
                (-0.52, 0, -j * 0.56),
                t=0.17,
                n=22,
            )
    # Glass button eyes sit in shallow sockets. Keep both highlights inside
    # the lens so the outline stays smooth when viewed from the side.
    ey = 1.976
    ex = 0.387 if not duck else 0.404
    ez = at(ex, ey)
    bone("Eyes", (0, ey, ez), head)
    for s in [-1, 1]:
        r = 0.086 if not bear else 0.091
        ball(
            (s * ex, ey, ez + 0.008),
            (r, r * 1.142, 0.059),
            "201820" if not bear else "100f17",
            (-0.043, s * 0.405, 0),
            n=30,
        )
        dot(s * ex - 0.014, ey + 0.029, ez + 0.062 + s * 0.006, 0.019, shine, n=12)
        dot(s * ex + 0.022, ey - 0.029, ez + 0.061 - s * 0.008, 0.008, "e1c1ac", n=10)
    bone("Lids", (0, ey, ez), head)
    for s in [-1, 1]:
        path = []
        for j in range(-6, 7):
            x = ex + j * 0.014
            y = ey + 0.021 - 0.031 * (j / 6) ** 2
            path.append((s * x, y, at(x, y) + 0.01))
        line(path, 0.017, "331f29" if not bear else "968386", n=8)


def make(species, offset, body, leg_color, arm_color):
    global root, verts, tris, colors, part
    verts = []
    root = empty(species, (0, 0, 0))
    dog, bunny, duck, bear = [species == s for s in ("Corgi", "Mochi", "Chirp", "Panda")]
    animal = (dog, bunny, duck, bear)
    sx, sz = (
        (0.889, 0.922) if bear else (0.86, 0.916) if dog else (0.827, 0.913) if duck else (0.835, 0.913)
    )
    bone("Tummy", (0, 1.05, 0))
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
            for k in range(20):
                a = k * pi / 10
                dx = 1.063 * radius * cos(a)
                dz = radius * sin(a) * (1.16 if duck else 1.055)
                pts.append(
                    vec(
                        (
                            x + dx + s * 0.079 * sin(pi * max(0, length) / 1.26),
                            1.514 - length,
                            dz + 0.016 * length,
                        )
                    )
                )
                if j:
                    a0 = (j - 1) * 20 + k
                    a1 = (j - 1) * 20 + (k + 1) % 20
                    faces.append((a0, a1, a1 + 20, a0 + 20))
        add(pts, faces, arm_color)
        for j, (length, radius) in enumerate(rings):
            if species=="Tiger" and (.17<length<.28 or .53<length<.66):
                for k in range(j*20,(j+1)*20): colors[k]=fur
            if species=="Calico" and .26<length<.88:
                for k in range(j*20,(j+1)*20): colors[k]=orange if s<0 else fur
            if (dog or species in ("Tiger","Fawn")) and length >= 0.8:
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
    if species in new_names:
        special_tail(species,body)
    elif dog:
        # Loft a single curled plume, fading to cream at its tip.
        def ring(profile, t):
            a, r = profile
            return (
                -r * sin(t),
                0.973 - (0.28 + r * cos(t)) * cos(a),
                -0.442 - (0.372 + r * cos(t)) * sin(a),
            )

        def tail_paint(x, y, z):
            return mix(col(body), col(W), ramp(1.08, 1.219, y))

        loft(
            [
                (-0.33, 0),
                (0.076, 0.155),
                (0.72, 0.218),
                (1.4, 0.235),
                (2.15, 0.217),
                (2.68, 0.161),
                (3.05, 0),
            ],
            ring,
            tail_paint,
            segments=32,
        )
    else:
        if duck:
            ball((0, 0.836, -0.655), (0.239, 0.196, 0.269), "ffe7b5", (0.37, 0, 0), t=0.06, n=28)
        else:
            ball((0, 0.806, -0.617), (0.249, 0.254, 0.249), W if bunny else body, n=30)
    head = bone("Face", (0, FACE_Y, 0))
    features(head, animal)
    for s in [-1, 1]:
        ear = bone("Ear" + str(s), (0.483 * s, 2.296, -0.038), head)
        if species in new_names:
            special_ear(species,body,s)
        if dog:
            ball(
                (s * 0.574, 2.445, -0.088),
                (0.324, 0.48, 0.231),
                orange,
                (-0.15, 0, s * -0.316),
                e=0.87,
                t=0.346,
                n=34,
            )
            ball(
                (s * 0.606, 2.497, 0.074),
                (0.201, 0.324, 0.091),
                "ed907f",
                (-0.158, 0, s * -0.316),
                e=0.86,
                t=0.33,
                n=22,
            )
        if bunny:
            ball(
                (s * 0.454, 2.717, -0.147),
                (0.25, 0.64, 0.21),
                cotton,
                (-0.26, s * 0.09, s * -0.237),
                e=0.89,
                t=-0.077,
                n=34,
            )
            ball(
                (s * 0.468, 2.753, -0.004),
                (0.136, 0.486, 0.08),
                "ed7894",
                (-0.26, s * 0.09, s * -0.237),
                t=-0.093,
                n=22,
            )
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
                (s * 0.653, 2.416, -0.091),
                (0.317, 0.306, 0.207),
                fur,
                (0, s * 0.31, 0),
                n=34,
            )
            ball(
                (s * 0.673, 2.434, 0.033),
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
extra = os.environ.get("BAY_FRIENDS")=="1"
if extra:
    for j,(kind,body,leg,arm) in enumerate(friends):
        make(kind, (j-2.5)*2.59,body,leg,arm)
else:
    make("Corgi", -3.75, orange, W, orange)
    make("Mochi", -1.25, cotton, W, cotton)
    make("Panda", 1.25, white, fur, fur)
    make("Chirp", 3.75, "ffe3ac", "fca833", "ffe5b5")
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.export_scene.gltf(
    filepath=folder + ("/FriendsRest.glb" if extra else "/rest.glb"),
    export_format="GLB",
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
bpy.ops.wm.save_as_mainfile(filepath=folder + ("/FriendsRest.blend" if extra else "/Crew.blend"), compress=True)
