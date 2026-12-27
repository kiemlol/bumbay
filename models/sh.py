"""Build SH in millimetres. Z forward, X to the rider's left, Y up.

blender -b -t 4 --python-exit-code 1 -P models/sh.py -- web
blender -b -t 4 --python-exit-code 1 -P models/sh.py -- studio /tmp/SH
"""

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
        mat, [[(x0 + x, y0 + r * c, z0 + r * s) for c, s in ring(n or res(36, 96))] for x, r in profile], True
    )


def fastener(x, y, z, r=6, s=1):
    rod(chrome, (x, y, z), (x + s * 3, y, z), r * 1.2, 12)
    rod(steel, (x + s * 2, y, z), (x + s * 6, y, z), r, 6, 1)
    rod(dark, (x + s * 5, y, z), (x + s * 6.5, y, z), r * 0.48, 6)


R = 300
front = 674
rear = -674


def wheel(z, frontwheel):
    part("City tyre")
    w = 1 if frontwheel else 1.13
    profile = [(-6, 300), (-24, 296), (-38, 284), (-47, 269), (-51, 245), (-49, 227), (-43, 210), (-33, 202)]
    turn(
        rubber,
        z,
        R,
        [(x * w, r) for x, r in sample(profile + [(-x, r) for x, r in profile[::-1]], res(1, 2), True)],
        res(52, 108),
    )
    for s in sides:
        for r, x in [(239, 50.5), (222, 47)]:
            turn(tread, z, R, [(w * x * s + 1.2 * a, r + 1.2 * b) for a, b in ring(5)], res(32, 80))
    # Each tread block follows the changing radius of the tyre crown.
    for i in range(34):
        for s in sides:
            a = tau * i / 34 + 0.036 * s
            points = [
                (s * w * x, R + (r + 0.9) * cos(a + u), z + (r + 0.9) * sin(a + u))
                for x, r, u in (
                    (1, 300, 0),
                    (15, 298, 0.017),
                    (28, 294, 0.049),
                    (36, 286, 0.087),
                    (44, 276, 0.102),
                    (47, 269, 0.109),
                )
            ]
            pipe(tread, points, [0.8, 2.3, 2.6, 2.2, 1.7, 0.6], res(5, 8))
            if not web:
                pipe(rubber, [(x, y + 1.2 * cos(a), p + 1.2 * sin(a)) for x, y, p in points], 1.04, 6)
    part("Diamond cut rim")
    pr = [
        (0, 195),
        (19, 195),
        (30, 192),
        (37, 192),
        (40, 195),
        (40, 204),
        (43, 206),
        (43, 212),
        (39, 215),
        (34, 215),
        (32, 209),
        (26, 205),
        (0, 205),
    ]
    turn(steel, z, R, pr + [(-x, y) for x, y in pr[-2:0:-1]], res(48, 96))
    for s in sides:
        turn(chrome, z, R, [(43 * s, 205), (44 * s, 206), (44 * s, 210), (42 * s, 210)], res(48, 96))
    turn(
        steel,
        z,
        R,
        [
            (-54, 17),
            (-53, 28),
            (-44, 30),
            (-35, 43),
            (-26, 53),
            (26, 53),
            (35, 43),
            (44, 30),
            (53, 28),
            (54, 17),
        ],
    )
    # Five swept pairs of elliptical cast spokes. Inner ribs taper out
    # from the hub to two separate attachment points on the rim.
    for k in range(5):
        for j in sides:
            ribs = []
            for r, angle, w0, b in [
                (42, -0.03, 26, 12),
                (59, 0.08, 24, 11),
                (96, 0.184, 16, 7),
                (158, 0.286, 14, 6),
                (186, 0.307, 18, 8),
                (200, 0.31, 24, 11),
            ]:
                a = tau * k / 5 + angle + j * (0.12 + 0.08 * r / 200)
                ribs.append(
                    [
                        (
                            w0 * power(x, 0.64),
                            R + r * cos(a) - b * power(y, 0.64) * sin(a),
                            z + r * sin(a) + b * power(y, 0.64) * cos(a),
                        )
                        for x, y in ring(res(8, 16))
                    ]
                )
            shell(steel, ribs)
    part("Hub, carrier and ventilated rotor")
    for s in sides:
        turn(chrome, z, R, [(s * x, y) for x, y in [(39, 23), (43, 26), (44, 30), (40, 33)]], 32)
        rod(grey, (s * 44, R, z), (s * 67, R, z), 20, 24, 2)
        fastener(s * 67, R, z, 12, s)
    d = 1 if frontwheel else -1

    def xy(r, a, x):
        return (x * d, R + r * cos(a), z + r * sin(a))

    # Through-holes with front, back and bore walls.
    for n, lo, hi, shift in [(34, 92, 110, 0), (34, 110, 128, 0.074)]:
        for k in range(n):
            a = k * tau / n + shift
            rims = []
            for bore, th in [(0, 49), (1, 49), (1, 54), (0, 54)]:
                row = []
                for c, b in ring(res(8, 12)):
                    if bore:
                        rr = (lo + hi) / 2 + 4.6 * c
                        aa = a + 4.6 * b / rr
                    else:
                        m = max(abs(c), abs(b))
                        rr = (lo + hi + (hi - lo) * c / m) / 2
                        aa = a + pi / n * b / m
                    row.append(xy(rr, aa, th))
                rims.append(row)
            shell(steel, rims, True)
    turn(grey, z, R, [(d * x, r) for x, r in [(48, 82), (48, 94), (54, 94), (54, 82)]])
    for k in range(6):
        a = k * tau / 6
        edgeplate(
            grey,
            [
                xy(r, a + b, 48)
                for r, b in [(33, -0.43), (55, -0.16), (89, 0.01), (89, 0.35), (72, 0.18), (40, 0.36)]
            ],
            (6 * d, 0, 0),
        )
        fastener(*xy(52, a, 54), 4.7, d)
    part("Valve")
    rod(dark, (0, R - 203, z), (0, R - 169, z), 4)
    rod(steel, (0, R - 176, z), (0, R - 168, z), 4.8)


assembly("Chassis")
assembly("Steering", (0, 1020, 420), "Chassis")
assembly("FrontWheel", (0, R, front), "Steering")
wheel(front, True)
assembly("RearWheel", (0, R, rear), "Chassis")
wheel(rear, False)
frame = "Steering"
part("Axle and fork")
for s in sides:
    x = s * 81
    pipe(black, [(x, 295, 674), (x, 314, 666), (x, 520, 607), (x, 689, 555)], [20, 20, 18, 16], res(16, 28))
    pipe(
        steel,
        [
            (x, y, z)
            for y, z in (
                (286, 677),
                (291, 677),
                (317, 669),
                (336, 662),
                (475, 621),
                (507, 611),
                (513, 610),
                (520, 607),
            )
        ],
        [17, 22, 24, 24, 26, 28, 27, 23],
        res(16, 32),
    )
    rod(chrome, (x, 516, 609), (x, 642, 570), 16, res(14, 24))
    rod(dark, (x, 632, 573), (x, 692, 551), 24, res(14, 24))
    rod(steel, (x - 20, 300, 674), (x + 20, 300, 674), 23, 20, 3.5)
    fastener(x + 20 * s, 300, 674, 12, s)
rod(dark, (-92, 675, 560), (92, 675, 560), 26)
rod(grey, (0, 680, 556), (0, 1014, 420), 45)
loft(
    grey,
    [(318, 65, 561, 17, 14), (344, 62, 569, 27, 30), (387, 64, 594, 25, 36), (409, 65, 615, 16, 26)],
    "y",
    0.48,
)
for y, z in ((344, 567), (376, 588)):
    fastener(91, y, z, 5, 1)
pipe(
    black,
    [(88, 383, 593), (102, 430, 564), (99, 501, 563), (95, 549, 573), (86, 643, 549), (50, 717, 525)],
    5,
    steps=3,
)

part("Crowned fender")


# Cross-sections across the mudguard, with a much deeper skirt aft.
def mudguard(mat, rows):
    arcs = []
    for z, top, drop, w in sample(rows, res(3, 6)):
        rim = []
        for d in [1, -1]:
            for i in range(-8, 9):
                u = i * d / 8
                rim.append(
                    ((w + (d - 1) * 2.2) * u, top - drop * abs(u) ** 1.81 + (d - 1) * 3.5, z - 18 * u * u)
                )
        arcs.append(rim)
    shell(mat, arcs)


mudguard(
    pearl,
    [
        (365, 492, 28, 58),
        (425, 561, 65, 75),
        (541, 626, 107, 91),
        (641, 651, 77, 94),
        (750, 647, 48, 90),
        (867, 605, 32, 83),
        (940, 560, 11, 59),
        (965, 544, 3, 10),
    ],
)

frame = "Chassis"
part("Undertray")
loft(
    dark,
    [
        (-563, 0, 326, 60, 48),
        (-452, 0, 318, 119, 120),
        (-304, 0, 276, 134, 122),
        (-128, 0, 216, 150, 68),
        (222, 0, 191, 145, 51),
        (343, 0, 204, 73, 48),
    ],
)
part("Pearl sill")
loft(
    pearl,
    [
        (-492, 0, 412, 91, 32),
        (-390, 0, 376, 147, 102),
        (-252, 0, 296, 163, 126),
        (-146, 0, 227, 168, 88),
        (-55, 0, 191, 172, 57),
        (147, 0, 183, 178, 53),
        (292, 0, 178, 184, 49),
        (369, 0, 182, 154, 46),
        (391, 0, 178, 103, 34),
    ],
    shape=0.43,
)
part("Rubber running board")
loft(
    dark,
    [
        (-463, 0, 415, 98, 39),
        (-378, 0, 442, 157, 90),
        (-264, 0, 380, 162, 94),
        (-110, 0, 268, 167, 49),
        (-25, 0, 246, 170, 32),
        (182, 0, 232, 180, 28),
        (291, 0, 229, 169, 27),
        (326, 0, 257, 114, 19),
    ],
    shape=0.45,
)
for s in sides:
    for i in range(6):
        x = s * (73 + 16 * i)
        pipe(rubber, [(x, 276, 5), (x, 268, 69), (x, 264, 130), (x, 262, 232), (x, 259, 285)], 3, res(5, 8), 2)
    for z, y in ((72, 268), (247, 260)):
        rod(black, (s * 127, y - 2, z), (s * 127, y + 4, z), 8, 12)
        rod(grey, (s * 127, y + 4, z), (s * 127, y + 5, z), 3.8, 6)
loft(rubber, [(23, 0, 271, 56, 5), (61, 0, 268, 63, 6), (224, 0, 262, 63, 5), (256, 0, 258, 53, 3)], shape=0.42)
for i in range(8):
    rod(trim, (-45, 274 - i * 0.7, 56 + i * 21), (45, 274 - i * 0.7, 56 + i * 21), 1.35)

part("Ignition column")
loft(
    dark,
    [
        (219, 0, 298, 120, 38),
        (295, 0, 315, 140, 35),
        (462, 0, 339, 134, 42),
        (624, 0, 402, 135, 62),
        (806, 0, 466, 182, 92),
        (895, 0, 462, 174, 112),
        (939, 0, 437, 114, 68),
        (965, 0, 431, 88, 83),
    ],
    "y",
    0.66,
)
for x, y, z, r in [(73, 812, 360, 36), (-61, 772, 353, 20)]:
    for a, b, m in [(0, 1.25, dark), (-7, 1, steel), (-10, 0.83, black), (-14, 0.68, grey)]:
        rod(m, (x, y, z + a + 9), (x, y, z + a), r * b, 22, 1)
    rod(black, (x, y - 8, z - 14), (x, y + 8, z - 14), 4)
pipe(black, [(0, 707, 365), (0, 693, 329), (0, 651, 327), (0, 656, 303), (0, 667, 305)], 9, steps=3)
for s in sides:
    pipe(
        trim,
        [
            (s * x, y, z)
            for x, y, z in [(150, 767, 405), (94, 704, 369), (63, 653, 352), (58, 470, 309), (81, 347, 299)]
        ],
        3.2,
        steps=3,
    )

# The leg shield flares past the forks, then rolls in under the lamp.
part("Leg shield")


def shield(mat, rows, shape):
    loft(
        mat,
        rows,
        "y",
        shape,
        res(32, 56),
        res(3, 5),
        lambda p, u, v, row: (p[0], p[1] - row[5] * u * u, p[2] - row[6] * u * u),
    )


shield(
    pearl,
    [
        (142, 0, 347, 149, 68, 12, 14),
        (163, 0, 341, 179, 73, 21, 9),
        (213, 0, 320, 191, 60, 7, 0),
        (317, 0, 313, 187, 55, 5, 0),
        (437, 0, 335, 179, 64, 18, 0),
        (531, 0, 377, 175, 74, 23, 0),
        (618, 0, 458, 176, 104, 52, -3),
        (690, 0, 552, 184, 140, 88, 14),
        (727, 0, 602, 209, 151, 106, 22),
        (780, 0, 603, 239, 157, 114, 23),
        (841, 0, 564, 242, 165, 82, 27),
        (917, 0, 490, 221, 133, 59, 27),
        (951, 0, 453, 160, 92, 38, 17),
        (955, 0, 452, 92, 84, 24, 0),
    ],
    0.76,
)
part("Brow")
shield(
    pearl,
    [
        (780, 0, 765, 34, 6, 51, -17),
        (811, 0, 747, 142, 29, 59, -21),
        (853, 0, 690, 201, 51, 60, -30),
        (914, 0, 587, 188, 74, 29, -16),
        (952, 0, 506, 123, 55, 20, 1),
        (966, 0, 481, 76, 36, 10, 3),
    ],
    0.74,
)
part("Inlaid crest")
loft(
    chrome,
    [
        (473, 0, 962, 90, 12),
        (545, 0, 949, 92, 14),
        (604, 0, 932, 69, 14),
        (670, 0, 900, 23, 9),
        (677, 0, 896, 8, 4),
    ],
    shape=0.68,
)
loft(
    black,
    [(474, 0, 966, 85, 11), (545, 0, 954, 87, 12), (604, 0, 936, 63, 12), (666, 0, 904, 18, 7)],
    shape=0.67,
)
part("Projector")


def lamp(mat, y, z, width, deep, high):
    rows = []
    for u in [-1, -0.94, -0.73, -0.5, -0.22, 0, 0.22, 0.5, 0.73, 0.94, 1]:
        v = abs(u)
        k = 1 - 0.37 * v**4 - 0.42 * v**13
        rows.append((width * u, y + 31 * v**1.45, z - 89 * v * v, high * k, deep * (k * 0.8 + 0.2)))
    loft(mat, rows, "x", 0.56, res(12, 20), 2)


lamp(black, 742, 736, 203, 42, 49)
lamp(chrome, 742, 745, 198, 34, 45)
lamp(grey, 742, 755, 188, 26, 39)
lamp(lens, 742, 770, 189, 32, 40)
for s in sides:

    def recess(x, y, d):
        return (s * x, y + 0.00094 * x * x, d - 0.00246 * x * x)

    # Two inclined reflector bowls per side under a continuous lens.
    for idx, (x, y, w, h) in enumerate([(46, 741, 36, 25), (118, 739, 29, 23)]):
        for a, b, c, m in [
            (0, 1, 1, black),
            (3, 0.94, 0.92, chrome),
            (5, 0.79, 0.81, glass),
            (8, 0.56, 0.44, light),
        ]:
            rim = [
                recess(x + u * w * b, y + v * h * c, 779 + a)
                for u, v in [
                    (-1, 0.76),
                    (-0.86, 0.95),
                    (0.92, 0.95),
                    (1, 0.58),
                    (0.65, -0.67),
                    (0.39, -1),
                    (-0.4, -1),
                    (-0.87, -0.5),
                ]
            ]
            edgeplate(m, rim, (0, 0, 3.2), 0.8, 2)
        pipe(
            led,
            [recess(x + u * w, y + v * h, 792) for u, v in [(-0.49, 0.16), (-0.18, 0.31), (0.4, 0.31)]],
            2.7,
            6,
        )
    for k in range(12):
        x = 22 + k * 11
        rod(chrome, recess(x, 724, 786), recess(x + 4, 732, 788), 1.4, 5)
    pipe(chrome, [recess(x, 762, 789) for x in (0, 53, 110, 158)], 3, steps=3)
    for h, mat, r in [(0, chrome, 6), (5, light, 2.9)]:
        pipe(
            mat,
            [
                (s * x, y + h, z)
                for x, y, z in [(0, 702, 777), (43, 708, 776), (99, 726, 752), (149, 746, 721), (182, 767, 686)]
            ],
            r,
            steps=3,
        )
    part("Refractor strip")
    path = [
        (s * x, y, z)
        for x, y, z in [
            (99, 955, 529),
            (144, 940, 561),
            (178, 911, 603),
            (197, 872, 640),
            (193, 840, 664),
            (170, 817, 697),
        ]
    ]
    for i, (m, width) in enumerate([(chrome, 1.13), (glass, 1), (light, 0.73)]):
        pipe(
            m,
            [(x, y + 3 * i, z + 3 * i) for x, y, z in path],
            [width * k for k in [3, 15, 20, 19, 13, 2]],
            12,
            steps=3,
        )
    for i in range(6):
        x, y, z = sample(path, 4)[5 + i * 2]
        rod(amber if i == 2 else chrome, (x - 6, y + 14, z + 14), (x + 6, y + 14, z + 14), 1.7)
    pipe(
        chrome,
        [(s * x, y, z) for x, y, z in [(6, 784, 779), (81, 796, 761), (144, 811, 722), (176, 836, 696)]],
        2,
        steps=3,
    )

part("Rear mud flap")
loft(
    dark,
    [
        (-981, 0, 419, 98, 12),
        (-945, 0, 536, 97, 23),
        (-859, 0, 648, 101, 40),
        (-784, 0, 692, 93, 54),
        (-654, 0, 684, 89, 40),
        (-498, 0, 646, 76, 51),
        (-401, 0, 552, 68, 46),
    ],
    shape=0.49,
)
part("Storage tub")
loft(
    black,
    [
        (-827, 0, 735, 111, 43),
        (-682, 0, 678, 159, 86),
        (-530, 0, 596, 168, 118),
        (-380, 0, 539, 172, 157),
        (-154, 0, 518, 155, 188),
        (-46, 0, 500, 148, 205),
        (19, 0, 463, 128, 177),
        (42, 0, 360, 90, 94),
        (99, 0, 286, 83, 21),
    ],
    shape=0.6,
)
part("Side panels")
# Height of each shoulder, belt line and lower blade along the tail.
# Non-planar perimeter leaves a separate key line above the footrest.
panels = [
    (-952, 90, 802, 759),
    (-895, 140, 821, 725),
    (-774, 170, 835, 651),
    (-647, 198, 829, 569),
    (-508, 211, 806, 467),
    (-404, 212, 771, 430),
    (-298, 203, 735, 381),
    (-191, 192, 691, 312),
    (-99, 174, 638, 292),
    (-54, 150, 584, 375),
    (-37, 121, 556, 472),
]
for s in sides:
    rows = []
    for z, w, hi, lo in sample(panels, res(3, 6)):
        line = []
        for x, t, d in [
            (0.07, 1, 0),
            (0.69, 1, 0),
            (0.88, 0.95, 0),
            (0.985, 0.82, 0),
            (1.01, 0.69, 0),
            (1.02, 0.573, 0),
            (1.012, 0.55, 0),
            (0.94, 0.466, -7),
            (0.94, 0.45, -6),
            (0.982, 0.278, -12),
            (0.992, 0.22, -11),
            (0.953, 0.19, -8),
            (0.84, 0.01, 0),
            (0.76, 0, 0),
            (0.11, 0.04, 0),
        ]:
            line.append((s * w * x, lo + (hi - lo) * t, z + d))
        rows.append(line)
    shell(pearl, rows)
    # Vent and contrasting slash below the moulded side crease
    edgeplate(
        dark,
        [
            (s * x, y, z)
            for z, y, x in [
                (-423, 534, 206),
                (-376, 479, 209),
                (-234, 348, 192),
                (-133, 299, 171),
                (-190, 366, 188),
                (-300, 453, 200),
            ]
        ],
        (s * 4, 0, 0),
        steps=2,
    )
    pipe(
        steel,
        [
            (s * x, y, z)
            for z, y, x in [
                (-912, 788, 141),
                (-783, 801, 169),
                (-582, 776, 193),
                (-387, 723, 202),
                (-219, 671, 191),
                (-96, 604, 174),
                (-46, 544, 139),
            ]
        ],
        2.2,
        steps=4,
    )
    # Passenger peg socket and rubber insert
    edgeplate(
        black,
        [(s * 180, y, z) for y, z in [(318, -318), (363, -248), (473, -339), (478, -389), (448, -416)]],
        (s * 26, 0, 0),
        1.4,
        2,
    )
    edgeplate(
        steel,
        [(s * 202, y, z) for y, z in [(366, -259), (407, -291), (450, -374), (427, -383), (353, -323)]],
        (s * 19, 0, 0),
        steps=2,
    )
    rod(steel, (s * 190, 381, -297), (s * 277, 381, -297), 18, 12, 3)
    rod(rubber, (s * 221, 381, -297), (s * 273, 381, -297), 19, 12, 2)
    for i in range(5):
        rod(trim, (s * (224 + i * 11), 381, -297), (s * (227 + i * 11), 381, -297), 19.6, 12)
    fastener(s * 277, 381, -297, 7, s)

part("Two level saddle")
seat = [
    (-879, 72, 843, 814),
    (-834, 140, 870, 809),
    (-731, 169, 886, 808),
    (-595, 182, 887, 788),
    (-500, 183, 882, 765),
    (-438, 179, 870, 745),
    (-342, 169, 836, 714),
    (-232, 159, 810, 673),
    (-115, 148, 807, 616),
    (-57, 142, 807, 565),
    (-10, 131, 779, 535),
    (23, 107, 707, 527),
    (44, 71, 627, 540),
    (49, 27, 567, 549),
]


def saddle_point(z, w, top, low, s, u, v):
    return (s * w * u, low + (top - low) * v, z)


rim = [
    (0, 1),
    (0.48, 0.991),
    (0.72, 0.963),
    (0.86, 0.907),
    (0.951, 0.801),
    (0.993, 0.654),
    (1, 0.39),
    (0.986, 0.194),
    (0.95, 0.072),
    (0.897, 0.016),
    (0.68, 0),
    (0, 0),
]
outline = rim + [(-x, t) for x, t in rim[-2:0:-1]]
shell(
    leather,
    [[saddle_point(*p, 1, u, t) for u, t in sample(outline, res(1, 4), True)] for p in sample(seat, res(2, 6))],
)
for s in sides:
    for x, y, r, m in [(0.955, 0.797, 1.8, trim), (0.957, 0.785, 1.15, rubber), (0.913, 0.025, 3, dark)]:
        pts = [saddle_point(*p, s, x, y) for p in seat]
        pipe(m, pts, r, 6, steps=4)
    if not web:
        pts = [saddle_point(*p, s, 0.969, 0.765) for p in sample(seat, 23)]
        for a, b in zip(pts[::2], pts[1::2]):
            rod(trim, a, b, 0.63, 5)
    for z, w, h, b in [(-495, 183, 882, 765), (-481, 183, 880, 760)]:
        pipe(trim, [(s * w * u, b + (h - b) * t + 1, z + 30 * (1 - t)) for u, t in rim[:-2]], 1.5, 6, 2)
part("Taillight")
loft(wine, [(-989, 0, 773, 71, 16), (-956, 0, 774, 135, 42), (-856, 0, 773, 159, 38), (-788, 0, 782, 117, 24)])
for s in sides:
    for j in range(3):
        pipe(
            red,
            [
                (s * x, y + j * 8, z)
                for x, y, z in [
                    (0, 759, -989),
                    (72, 761, -984),
                    (112, 772, -967),
                    (141, 783, -923),
                    (150, 787, -889),
                ]
            ],
            4,
            steps=3,
        )
    pipe(
        chrome,
        [
            (s * x, y, z)
            for x, y, z in [
                (0, 736, -978),
                (85, 738, -965),
                (118, 743, -947),
                (157, 758, -892),
                (163, 783, -840),
            ]
        ],
        5,
        steps=3,
    )
    pipe(
        light,
        [(s * x, y, z) for x, y, z in [(104, 751, -960), (144, 764, -926), (157, 775, -880), (162, 789, -865)]],
        [2, 7, 6, 1],
        steps=3,
    )
part("Tail carrier")
for s in sides:
    loft(
        steel,
        [
            (-1019, s * 96, 862, 18, 7),
            (-988, s * 142, 866, 30, 12),
            (-918, s * 179, 866, 21, 16),
            (-809, s * 190, 842, 16, 21),
            (-703, s * 186, 806, 16, 20),
            (-642, s * 186, 790, 17, 12),
            (-616, s * 171, 797, 12, 9),
        ],
        shape=0.53,
    )
    pipe(chrome, [(s * 199, 867, -925), (s * 207, 841, -800), (s * 201, 806, -703)], [1.2, 2, 1], steps=4)
loft(
    steel,
    [
        (-1035, 0, 861, 95, 6),
        (-1013, 0, 861, 136, 12),
        (-968, 0, 860, 156, 13),
        (-905, 0, 856, 162, 12),
        (-864, 0, 841, 118, 7),
    ],
    shape=0.53,
)
for x in [-89, -50, 0, 50, 89]:
    pipe(grey, [(x, 870, -1015), (x, 873, -981), (x, 870, -927)], [3, 5, 2], steps=2)
part("Registration")
for m, z, w, h in [(dark, -976, 110, 78), (pearl, -981, 100, 69)]:
    edgeplate(
        m, [(x * w, 540 + y * h, z + y * 26) for x, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]], (0, 0, -6)
    )
for x in [-72, 72]:
    rod(chrome, (x, 593, -956), (x, 593, -977), 4, 8)
rod(red, (-38, 432, -1009), (38, 432, -1009), 9, 10)


part("Engine and belt case")
loft(
    dark,
    [
        (-695, 117, 303, 51, 74),
        (-631, 133, 311, 61, 97),
        (-519, 117, 295, 61, 68),
        (-392, 66, 301, 118, 95),
        (-294, 19, 330, 145, 111),
        (-220, 0, 364, 110, 74),
    ],
    shape=0.53,
)
loft(
    grey,
    [
        (-798, 134, 300, 31, 31),
        (-762, 134, 299, 53, 87),
        (-687, 141, 299, 65, 111),
        (-594, 150, 304, 51, 95),
        (-497, 152, 302, 45, 79),
        (-381, 138, 318, 63, 98),
        (-333, 117, 322, 55, 85),
    ],
    shape=0.51,
)
for z, r, x in [(-677, 94, 195), (-374, 81, 191)]:
    rod(grey, (x - 16, 302, z), (x + 6, 302, z), r, 32, 6)
    rod(dark, (x + 5, 302, z), (x + 8, 302, z), 0.79 * r, 32, 2)
    for i in range(6):
        a = tau * i / 6
        fastener(x + 6, 302 + r * 0.85 * sin(a), z + r * 0.85 * cos(a), 4)
    for i in range(-3, 4):
        span = sqrt((r * 0.74) ** 2 - (i * 15) ** 2)
        rod(trim, (x + 9, 302 + i * 15, z - span), (x + 9, 302 + i * 15, z + span), 3)
loft(
    black,
    [(-823, 133, 449, 23, 14), (-769, 158, 453, 52, 49), (-560, 140, 463, 49, 61), (-438, 125, 476, 41, 29)],
    shape=0.52,
)
for i in range(7):
    pipe(grey, [(-149, 261 + i * 17, -303), (-161, 301 + i * 17, -337), (-148, 338 + i * 17, -349)], 4)
part("Coilover pair")
for s in sides:

    def shock(t):
        return V((s * 132, 318 + 338 * t, -724 + 114 * t))

    rod(grey, shock(0), shock(1), 20, 16)
    rod(chrome, shock(0.24), shock(0.91), 15, 16)
    rod(dark, shock(0), shock(0.37), 24, 16, 2)
    rod(dark, shock(0.86), shock(1), 25, 16, 2)
    for j in [0, 0.36, 0.88, 0.97]:
        rod(steel, shock(j), shock(j + 0.024), 31, 16, 2)
    points = []
    n = res(110, 225)
    for i in range(n + 1):
        a = i / n * 11 * tau
        points.append(shock(0.36 + i / n * 0.55) + V((27 * cos(a), -9 * sin(a), 26 * sin(a))))
    pipe(steel, points, 4.4, res(6, 10))
    fastener(s * 153, 324, -721, 12, s)
    rod(dark, (s * 89, 299, -681), (s * 123, 306, -358), 26, 12)
part("Silencer")
pipe(
    dark,
    [(-87, 251, -223), (-134, 197, -287), (-165, 196, -376), (-187, 229, -485), (-178, 277, -560)],
    23,
    steps=3,
)
loft(
    black,
    [
        (-981, -166, 390, 42, 42),
        (-944, -172, 390, 61, 69),
        (-900, -177, 381, 70, 85),
        (-727, -186, 323, 73, 103),
        (-528, -188, 279, 74, 81),
        (-447, -184, 267, 61, 65),
        (-411, -148, 257, 32, 23),
    ],
    shape=0.62,
)
loft(
    dark,
    [
        (-981, -165, 390, 48, 51),
        (-954, -170, 394, 64, 69),
        (-893, -179, 379, 70, 87),
        (-872, -179, 365, 68, 85),
    ],
    shape=0.67,
)
for j, m in enumerate([grey, chrome, rubber]):
    rod(m, (-167, 381, -966), (-168, 396 + j * 1.5, -991 - 4 * j), [37, 30, 24][j], 24, 2)
outline = [
    (-907, 416, 248),
    (-823, 409, 252),
    (-694, 371, 262),
    (-641, 340, 264),
    (-663, 308, 266),
    (-620, 266, 265),
    (-545, 239, 259),
    (-636, 241, 262),
    (-775, 292, 260),
    (-875, 354, 252),
]
edgeplate(steel, [(-x, y, z) for z, y, x in outline], (-6, 0, 0), 0.8, 3)
pipe(chrome, [(-x - 6, y, z) for z, y, x in outline[:4]], 2, steps=3)
for x, y, z in [(-251, 386, -848), (-265, 276, -666), (-262, 323, -611)]:
    fastener(x, y, z, 6, -1)
for s in sides:
    pipe(
        black,
        [(s * 111, 224, -321), (s * 98, 168, -407), (s * 124, 139, -494), (s * 131, 143, -554)],
        12,
        steps=2,
    )
    rod(steel, (s * 100, 142, -553), (s * 162, 144, -559), 10)
rod(black, (-130, 165, -434), (130, 165, -434), 13)

frame = "Steering"
part("Handlebar nacelle")
rod(black, (0, 952, 418), (0, 1017, 416), 74, 24)
loft(
    black,
    [
        (275, 0, 1031, 92, 27),
        (296, 0, 1030, 146, 52),
        (369, 0, 1029, 204, 63),
        (455, 0, 1024, 174, 65),
        (535, 0, 1012, 105, 37),
    ],
    shape=0.71,
)
loft(
    pearl,
    [
        (318, 0, 1043, 131, 42),
        (353, 0, 1045, 175, 59),
        (421, 0, 1044, 202, 77),
        (484, 0, 1041, 172, 80),
        (528, 0, 1035, 133, 65),
        (558, 0, 1021, 87, 39),
        (566, 0, 1019, 46, 31),
    ],
    shape=0.73,
)
loft(
    black,
    [
        (357, 0, 1104, 79, 8),
        (417, 0, 1115, 94, 22),
        (457, 0, 1110, 99, 24),
        (517, 0, 1087, 93, 22),
        (558, 0, 1056, 74, 14),
        (568, 0, 1044, 53, 9),
    ],
    shape=0.69,
)
for s in sides:
    pipe(
        chrome,
        [(s * x, y, z) for x, y, z in [(89, 1121, 411), (101, 1108, 474), (90, 1081, 530), (73, 1049, 563)]],
        3.2,
        steps=3,
    )
    for i, m in enumerate([black, chrome, glass, glass]):
        pipe(
            m,
            [
                (s * x, y, z + i * 4.6)
                for x, y, z in [(0, 1015, 563), (46, 1018, 559), (80, 1027, 550), (114, 1044, 529)]
            ],
            [24 - i * 4, 24 - i * 4, 18 - i * 3, 2],
            12,
            3,
        )
    pipe(led, [(0, 1003, 590), (s * 53, 1008, 585), (s * 98, 1030, 567)], [3.2, 3, 1.3], steps=3)
part("Instrument cluster")


def panel(x, y, z, a, b, m, depth):
    u = V((0, 0.7, 0.714))
    v = V((0, 0.714, -0.7))
    shell(
        m,
        [
            [
                V((x, y, z))
                + u * power(c, 0.64) * b * scale
                + V((power(s, 0.64) * a * scale, 0, 0))
                + v * offset
                for c, s in ring(32)
            ]
            for offset, scale in [(0, 0.93), (3, 1), (depth - 2, 1), (depth, 0.93)]
        ],
    )


panel(0, 1081, 319, 143, 65, black, 10)
panel(0, 1088, 312, 132, 56, steel, 6)
panel(0, 1093, 307, 127, 52, lcd, 6)
panel(0, 1097, 303, 94, 42, black, 4)
panel(0, 1101, 299, 46, 25, lcd, 4)
for i in range(23):
    a = -1.68 + i * 0.152
    p = V((82 * sin(a), 1103 + 23 * cos(a), 300 + 23 * cos(a)))
    rod(light if i < 18 else red, p, p - V((sin(a), cos(a), cos(a))) * (6 if i % 4 else 11), 1.4, 6)
for s in sides:
    for y, m in [(-11, light), (0, amber), (11, red)]:
        oval(m, s * 106, 1099 + y, 301 + y, 5, 3, 3, 8)
    part("Grip and levers")
    # Real grip centres exported for the two hand constraints.
    grip = V((s * 305, 1043, 327))

    def along(q):
        return grip + V((s * q, 0, -q * 0.215))

    rod(grey, along(-152), along(64), 14, 16)
    rod(dark, along(-119), along(-59), 42, 16, 6)
    rod(rubber, along(-62), along(62), 20, 18, 2)
    rod(black, along(55), along(85), 22, 18, 4)
    rod(grey, along(84), along(86), 10, 12)
    rod(dark, along(85), along(87), 6, 6)
    for j in range(10):
        q = -58 + j * 11
        rod(tread, along(q), along(q + 3), 21.4, res(12, 20))
    rod(black, along(-66), along(-58), 27, 14, 2)
    for i in range(3):
        oval(
            red if i == 1 and s < 0 else grey,
            s * 214,
            1024 + i * 20,
            312 + (i - 1) ** 2 * 4,
            14,
            6,
            6,
            10,
            0.53,
        )
    pipe(
        chrome,
        [
            (s * x, y, z)
            for x, y, z in [
                (187, 1037, 397),
                (235, 1038, 410),
                (264, 1038, 410),
                (300, 1036, 395),
                (373, 1027, 376),
            ]
        ],
        [13, 11, 7, 6, 4.7],
        steps=3,
    )
    oval(steel, s * 373, 1027, 376, 9, 9, 9)
    part("Mirrors")
    pipe(
        black,
        [
            (s * x, y, z)
            for x, y, z in [
                (156, 1070, 431),
                (165, 1149, 427),
                (176, 1165, 425),
                (235, 1207, 419),
                (249, 1215, 419),
            ]
        ],
        6,
        steps=3,
    )
    pipe(dark, [(s * 157, 1089, 431), (s * 157, 1102, 431), (s * 163, 1137, 428)], [22, 16, 9], 12)
    for m, xadd, w in [(dark, 0, 1), (black, -14, 0.89), (glass, -18, 0.80)]:
        rim = []
        for x, y, z, r in [
            (222, 1206, 415, 6),
            (239, 1219, 419, 29),
            (269, 1232, 423, 43),
            (325, 1249, 431, 42),
            (352, 1260, 433, 34),
            (359, 1272, 436, 14),
            (359, 1280, 436, 4),
        ]:
            rim.append(
                (
                    s * (303 + (x - 293) * w * 1.15),
                    1236 + (y - 1241) * w * 0.92,
                    z + xadd - (x - 293) * 0.29,
                    w * r,
                    r * (0.51 if m == dark else 0.129),
                )
            )
        loft(m, rim, "x", 0.7, 16, 3)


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


letters("0", (0, 1105, 295), (34, 0, 0), (0, 30, 30), light)
frame = "Chassis"
part("Emblems")
letters("HONDA", (0, 963, 567), (24, 0, 0), (0, 6, -21), chrome)
for s in sides:
    for mat, d in [(grey, 0), (chrome, 2)]:
        letters("SH", (s * (216 + d), 624 + d, -380), (-4, -26, -82 * s), (0, 56, -10 * s), mat, True)
        letters("150i", (s * (206 + d), 594 + d, -280), (-2, -11, -30 * s), (0, 23, -3 * s), mat, True)
    letters("eSP+", (s * 207, 530, -274), (-2, -4, -26 * s), (0, 18, -4 * s), grey, True)
part("Registration")
letters("59-BB", (0, 567, -980), (-53, 0, 0), (0, 56, 21), dark)
letters("010.10", (0, 507, -1003), (-49, 0, 0), (0, 55, 20), dark)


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


finish()
print("Triangles:", sum(len(p.vertices) - 2 for m in bpy.data.meshes for p in m.polygons), flush=True)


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


if web:
    import tempfile

    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "sh.glb"
        glb(path)
        (root / "public/sh.bin").write_bytes(gzip.compress(path.read_bytes(), compresslevel=9, mtime=0))


def studio(folder):
    folder.mkdir(parents=True, exist_ok=True)
    # Separate UV islands on each editable part for paint and decals.
    bpy.ops.object.select_all(action="DESELECT")
    for obj in list(scene.objects):
        if obj.type != "MESH":
            continue
        obj.select_set(True)
        C.view_layer.objects.active = obj
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=1.18, island_margin=0.004)
        bpy.ops.object.mode_set(mode="OBJECT")
        obj.select_set(False)
    glb(folder / "SH.glb")
    # Grain is procedural in the studio file. The runtime uses the same
    # base colours and roughness without sampling extra texture maps.
    for m, strength in ((leather, 0.22), (rubber, 0.14), (tread, 0.14)):
        nodes = m.node_tree.nodes
        links = m.node_tree.links
        bump = nodes.new("ShaderNodeBump")
        cells = nodes.new("ShaderNodeTexNoise")
        cells.inputs["Scale"].default_value = 640
        cells.inputs["Detail"].default_value = 1.8
        bump.inputs["Strength"].default_value = strength
        bump.inputs["Distance"].default_value = 0.0007
        links.new(nodes.new("ShaderNodeTexCoord").outputs["Object"], cells.inputs["Vector"])
        links.new(cells.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs[0], nodes.get("Principled BSDF").inputs["Normal"])
    studio = bpy.data.collections.new("Studio")
    scene.collection.children.link(studio)
    camera = bpy.data.objects.new("Portrait", bpy.data.cameras.new("Camera"))
    studio.objects.link(camera)
    scene.camera = camera

    def aim(o, eye, target):
        o.location = xyz(eye)
        o.rotation_euler = (xyz(target) - o.location).to_track_quat("-Z", "Y").to_euler()

    def view(x, y, z, lens):
        aim(camera, (x, y, z), (0, 610, 25))
        camera.data.lens = lens

    view(-3510, 1310, 2910, 76)
    for i, (eye, w, s, sy) in enumerate(
        [
            ((-1200, 3100, 1500), 140, 2.8, 1.3),
            ((2000, 2210, -1000), 165, 2, 1.7),
            ((-2600, 1200, -1400), 72, 1.1, 2.2),
            ((400, 2700, 800), 62, 2.7, 0.8),
        ]
    ):
        light = bpy.data.lights.new("Strip", "AREA")
        light.energy = w * 0.72
        light.shape = "RECTANGLE"
        light.size = s
        light.size_y = sy
        o = bpy.data.objects.new("Strip", light)
        studio.objects.link(o)
        aim(o, eye, (0, 550, 0))
    scene.world = bpy.data.worlds.new("Cyclorama")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.28, 0.3, 0.33, 1)
    me = bpy.data.meshes.new("Cove")
    # Round, seamless background visible from all three cameras.
    profile = [(3, 0)] + [(3 + 3 * sin(u * pi / 48), 3 - 3 * cos(u * pi / 48)) for u in range(1, 25)] + [(6, 6)]
    n = 96
    me.from_pydata(
        [(r * x, r * y, z) for r, z in profile for x, y in ring(n)],
        [],
        [tuple(range(n))]
        + [
            (i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n)
            for i in range(len(profile) - 1)
            for j in range(n)
        ],
    )
    for face in me.polygons:
        face.use_smooth = True
    me.materials.append(paint("Porcelain", "f4f5f8", 0, 0.7))
    # A pale seamless sweep avoids a visible horizon in the product view.
    floor = me.materials[0].node_tree.nodes.get("Principled BSDF")
    floor.inputs["Emission Color"].default_value = (0.98, 0.985, 1, 1)
    graph = me.materials[0].node_tree
    falloff = graph.nodes.new("ShaderNodeMapRange")
    falloff.inputs["From Max"].default_value = 3.6
    falloff.inputs["From Min"].default_value = 0.43
    falloff.inputs["To Min"].default_value = 0.18
    falloff.inputs["To Max"].default_value = 3.9
    distance = graph.nodes.new("ShaderNodeVectorMath")
    distance.operation = "LENGTH"
    graph.links.new(graph.nodes.new("ShaderNodeNewGeometry").outputs["Position"], distance.inputs[0])
    graph.links.new(distance.outputs["Value"], falloff.inputs["Value"])
    # Brighten the background for the camera without illuminating the bodywork.
    intensity = graph.nodes.new("ShaderNodeMath")
    intensity.operation = "MULTIPLY"
    graph.links.new(graph.nodes.new("ShaderNodeLightPath").outputs["Is Camera Ray"], intensity.inputs[0])
    graph.links.new(falloff.outputs[0], intensity.inputs[1])
    graph.links.new(intensity.outputs[0], floor.inputs["Emission Strength"])
    o = bpy.data.objects.new("Cove", me)
    studio.objects.link(o)
    studio.hide_viewport = True
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 5 if "draft" in args else 16
    scene.cycles.max_bounces = 4
    scene.cycles.use_denoising = getattr(bpy.app.build_options, "cycles", False) and "denoise" in args
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.resolution_percentage = 50 if "draft" in args else 100
    scene.render.resolution_x = 2048
    scene.render.resolution_y = 1536
    scene.render.image_settings.file_format = "PNG"
    for screen in bpy.data.screens:
        for a in screen.areas:
            if a.type == "VIEW_3D":
                a.spaces.active.clip_start = 0.002
                a.spaces.active.region_3d.view_distance = 3.3
                a.spaces.active.region_3d.view_location = (0, 0, 0.58)
                a.spaces.active.shading.color_type = "MATERIAL"
    scene.render.filepath = "//SH.png"
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / "SH.blend"), compress=True)
    for name, params in [("SH", None), ("rear", (3010, 2190, -2550, 63)), ("profile", (-4290, 990, 122, 65))]:
        if "single" in args and params:
            break
        if params:
            view(*params)
        scene.render.filepath = str(folder / (name + ".png"))
        bpy.ops.render.render(write_still=True)


if "studio" in args:
    studio(Path(args[args.index("studio") + 1]))
