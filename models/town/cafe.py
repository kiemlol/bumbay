"""Cà phê Mây. Run from the project root with
blender -b -t 3 --python-exit-code 1 -P models/town/cafe.py
Lengths in metres. +Y up, +Z towards the entrance.
"""

import os
import sys
from math import cos, hypot, pi, sin, tau
from random import Random

import bpy
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import kit
import pack
from kit import asset, box, construct, ell, mesh, models, post, transform, tube, zero
from shops import extrude, fan

teal_base = "183c3d"
ink, deep, enamel, jade, sea = "192e39", "12424a", "146064", "258077", "62c5ae"
walnut, teak, maple, honey = "69392d", "995134", "c47743", "eea95d"
gold, brass, bronze = "ffdc89", "f3b755", "b57135"
cream, milk, plaster = "ffeecc", "fff8e7", "ffdfac"
brick, cherry, coral, blush = "913c35", "ba4338", "e86348", "ff9573"
light, opal = "fff197", "fff8c1"
table_x = (-16.5, -5.5, 5.5, 16.5)
table_z = (-4.75, 6.25)


# The town kit finds the outside of solids by volume. Open faces need their
# own visible side, especially cloth and the flat menu letters.
sheet_normals = {}


def sheet(c, vs, fs, normal=(0, 1, 0), smooth=False):
    mesh(c, vs, fs, smooth)
    x, y, z = kit.basis.to_3x3() @ Vector(normal)
    sheet_normals[id(kit.current[-1])] = Vector((x, -z, y)).normalized()


def turned(at, section, sides=20):
    """Continuous turned section with hard material boundaries and shared normals."""
    points, faces, paint = [], [], []
    prev = None
    for r, y, paint_in in section:
        row = []
        for i in range(sides if r else 1):
            a = i * tau / sides
            row.append(len(points))
            points.append((r * sin(a), y, r * cos(a)))
        if not r:
            row *= sides
        if prev:
            for i in range(sides):
                j = (i + 1) % sides
                faces.append(tuple(dict.fromkeys([prev[i], prev[j], row[j], row[i]])))
                paint.append(paint_in)
        prev = row
    with transform(at):
        mesh(paint, points, faces, True)


def table():
    asset("MayTable")
    carpet()
    # Turned walnut urn over an ogee base. Brass rings protect the foot and apron.
    turned(
        zero,
        [
            (0, 0.025, None),
            (0.92, 0.025, walnut),
            (0.993, 0.059, walnut),
            (1, 0.118, bronze),
            (0.965, 0.158, brass),
            (0.812, 0.20, teak),
            (0.78, 0.241, maple),
            (0.69, 0.27, teak),
            (0.62, 0.267, walnut),
            (0.5, 0.32, walnut),
            (0.38, 0.44, teak),
            (0.38, 0.492, brass),
            (0.487, 0.63, teak),
            (0.502, 0.735, maple),
            (0.413, 0.87, teak),
            (0.308, 0.96, walnut),
            (0.31, 1.018, maple),
            (0.39, 1.047, brass),
            (0.39, 1.103, gold),
            (0.63, 1.229, teak),
            (1.172, 1.272, walnut),
            (1.211, 1.361, teak),
            (0, 1.362, walnut),
        ],
        20,
    )
    turned(
        zero,
        [
            (0, 1.294, None),
            (1.963, 1.294, walnut),
            (2.025, 1.319, teak),
            (2.038, 1.35, maple),
            (2.026, 1.427, walnut),
            (2.183, 1.441, teak),
            (2.242, 1.461, maple),
            (2.254, 1.502, brass),
            (2.296, 1.53, teak),
            (2.30, 1.563, maple),
            (2.27, 1.622, honey),
            (2.186, 1.64, teak),
            (2.147, 1.64, walnut),
            (2.124, 1.655, cream),
            (2.087, 1.657, cream),
            (2.071, 1.65, "702036"),
            (2.012, 1.65, "ad3143"),
            (1.965, 1.65, "b83045"),
            (1.298, 1.65, "bf374d"),
            (0, 1.65, "c33d54"),
        ],
        46,
    )
    # Short inset stitches keep the central play surface clear.
    for i in range(78):
        a = tau * i / 78
        with transform(rot=(0, a, 0)):
            sheet(
                "ffdfae",
                [
                    (-0.045, 1.656, 2.004),
                    (-0.045, 1.656, 2.026),
                    (0.045, 1.656, 2.026),
                    (0.045, 1.656, 2.004),
                ],
                [(0, 1, 2, 3)],
            )


def chair():
    asset("MayChair")
    # Bentwood side frames continue from the rear legs to the curved back.
    for s in [-1, 1]:
        for d in [-1, 1]:
            tip = (s * 0.55, 0.026, d * 0.527)
            inset = (s * 0.457, 0.69, d * 0.426)
            post(teak, tip, inset, 0.057, 0.094, 7)
            post(brass, (s * 0.554, 0.024, d * 0.53), (s * 0.535, 0.144, d * 0.512), 0.068, 0.071, 7)
        post(walnut, (s * 0.469, 0.632, -0.429), (s * 0.606, 1.354, -0.615), 0.074, 0.071, 7)
    turned(
        zero,
        [
            (0, 0.608, None),
            (0.734, 0.608, walnut),
            (0.779, 0.651, teak),
            (0.776, 0.713, maple),
            (0.813, 0.732, brass),
            (0.847, 0.797, cherry),
            (0.846, 0.87, coral),
            (0.823, 0.902, blush),
            (0.735, 0.935, coral),
            (0.53, 0.954, coral),
            (0, 0.96, coral),
        ],
        18,
    )
    # Tapered upholstered backrest follows a circular plan, with piped edges
    # and a veneer on the reverse. Rounded end sections turn under the seam.
    points, faces, colors = [], [], []
    for i in range(13):
        a = (i - 6) * 0.18
        t = 0.56 if i in [0, 12] else 1
        lift = 0.21 * cos(1.44 * a)
        profile = [
            (0.795 - 0.094 * t, 1.311, brick),
            (0.798 - 0.123 * t, 1.435, cherry),
            (0.855 - 0.13 * t, 1.696 + lift, coral),
            (0.87 - 0.105 * t, 1.75 + lift, coral),
            (0.88 - 0.066 * t, 1.778 + lift, blush),
            (0.88 - 0.026 * t, 1.783 + lift, cream),
            (0.88 + 0.072 * t, 1.76 + lift, maple),
            (0.88 + 0.121 * t, 1.69 + lift, teak),
            (0.80 + 0.12 * t, 1.341, teak),
            (0.80 + 0.119 * t, 1.313, honey),
            (0.8 + 0.085 * t, 1.272, walnut),
            (0.795 - 0.02 * t, 1.249, maple),
        ]
        n = len(profile)
        for j, (r, h, color) in enumerate(profile):
            points.append((r * sin(a), h, -r * cos(a)))
            if i:
                k, l = i * n + j, i * n + (j - 1) % n
                faces.append((k - n, k, l, l - n))
                colors.append(color)
    faces.extend([tuple(range(n)), tuple(range(12 * n, 13 * n))])
    colors.extend([maple, maple])
    mesh(colors, points, faces, True)
    # The stitched emblem is let into the curve at the back of the veneer.
    with transform((0, 1.567, -0.964), (-0.145, 0, 0)):
        cloud(brass, 0, 0, 0, 0.154)
    for s in (-1, 1):
        with transform(rot=(0, 0.284 * s, 0)):
            starburst(0, 1.589, -0.963, 0.051, gold)


def carpet():
    # Low-pile woven rug with a gold beaded border.
    turned(
        zero,
        [
            (0, 0.006, None),
            (3.744, 0.006, deep),
            (3.75, 0.024, deep),
            (3.70, 0.032, "276967"),
            (3.652, 0.032, "edc074"),
            (3.629, 0.032, "3d8275"),
            (3.342, 0.032, "14484c"),
            (3.305, 0.032, "edc074"),
            (3.236, 0.032, "3c8379"),
            (3.208, 0.032, "185154"),
            (0, 0.032, "20605d"),
        ],
        48,
    )
    for i in range(60):
        with transform(rot=(0, tau * i / 60, 0)):
            sheet(
                gold,
                [(0.064 * sin(tau * j / 7), 0.042, 3.483 + 0.064 * cos(tau * j / 7)) for j in range(7)],
                [tuple(range(7))],
            )


def plank(x, z, width, depth, shade):
    # Just the two bevel loops and the plank body. The hidden underside has
    # no bevels and the top keeps a level face for clean reflections.
    vs, fs = [], []
    for y, b in [(-0.082, 0), (-0.012, 0), (0, 0.012)]:
        vs.extend(
            (x + i * (width / 2 - b), y, z + j * (depth / 2 - b))
            for i, j in [(-1, -1), (-1, 1), (1, 1), (1, -1)]
        )
    for k in range(2):
        for a in range(4):
            b = (a + 1) % 4
            fs.append(tuple(k * 4 + t for t in [a, b, b + 4, a + 4]))
    fs.extend([(0, 1, 2, 3), (8, 9, 10, 11)])
    mesh(shade, vs, fs)


def cloud(tone, x, y, z, scale):
    # A three-lobed cloud, the house seal on upholstery and coffee ware.
    arc = [
        (-0.95, -0.32),
        (-1, -0.158),
        (-0.961, 0.033),
        (-0.825, 0.207),
        (-0.663, 0.28),
        (-0.49, 0.253),
        (-0.41, 0.421),
        (-0.207, 0.563),
        (0, 0.604),
        (0.222, 0.569),
        (0.427, 0.417),
        (0.519, 0.216),
        (0.736, 0.231),
        (0.881, 0.154),
        (0.993, -0.02),
        (0.986, -0.219),
        (0.876, -0.321),
        (0.738, -0.382),
        (-0.77, -0.382),
    ]
    extrude(tone, [(x + a * scale, y + b * scale) for a, b in arc], z, min(0.036, scale * 0.1))


def floor():
    asset("MayFloor")
    rng = Random(486)
    box(walnut, (0, -0.182, 0.5), (46, 0.25, 30))
    shades = ["de9960", "d68a50", "db9256", "e5a161", "db9856", "e19d61"]
    depth = 30 / 34
    for j in range(34):
        z = -14.5 + (j + 0.5) * depth
        start = -23
        for end in [i * 5.11 - 21.9 + (j * 3 % 5) * 0.746 for i in range(9)] + [23]:
            w = end - start
            x = (start + end) * 0.5
            plank(x, z, w - 0.005, depth - 0.002, rng.choice(shades))
            if w > 2:
                for k in range(2):
                    length = rng.uniform(0.09, 0.337) * w
                    mid = x + rng.uniform(-0.12, 0.12) * w
                    v = z + rng.uniform(-0.3, 0.3)
                    sheet(
                        "d78e54" if k else "e6a360",
                        [
                            (mid - length, 0.005, v),
                            (mid, 0.005, v + 0.039),
                            (mid + length, 0.005, v - 0.01),
                            (mid, 0.005, v - 0.002),
                        ],
                        [(0, 1, 2, 3)],
                    )
            start = end
    # Twin inlays around the perimeter and a woven welcome mat.
    for s in (-1, 1):
        for d, w, c in [(0.62, 0.14, maple), (0.766, 0.056, honey)]:
            box(c, (s * (23 - d), 0.006, 0.5), (w, 0.007, 30 - 2 * d + w))
            box(c, (0, 0.006, 0.5 + s * (15 - d)), (46 - 2 * d - w, 0.007, w))
    with transform(scale=(1, 0.42, 1)):
        box(brick, (0, 0.015, 13.899), (5.804, 0.055, 2.792), 0.026)
        for i, c in enumerate([honey, gold, coral]):
            box(c, (0, 0.044 + i * 0.01, 13.899), (5.659 - 0.12 * i, 0.017, 2.654 - 0.12 * i))
        with transform((0, 0.089, 13.899), (-pi / 2, 0, 0)):
            cloud(cream, 0, 0, 0, 0.897)
            for s in (-1, 1):
                for j in range(4):
                    starburst((1.297 + 0.365 * j) * s, 0, 0.008, 0.112, gold)
                for d in (-1, 1):
                    box(gold, (s * 1.891, d * 0.687, 0.016), (1.11, 0.039, 0.018))
                    starburst(s * 1.191, d * 0.687, 0.026, 0.106, gold)


def window_view(i):
    # A seaside view behind the sash. Layering the sailboats, dunes and water
    # gives a little parallax as the camera moves along the windows.
    box("90def2", (0, 3.52, 0.059), (4.54, 3.24, 0.048))
    extrude("70c2d3", fan(0, 5.11, 2.266, 1.362, 16), 0.055, 0.042)
    box("bfeef0", (0, 3.85, 0.091), (4.45, 0.337, 0.017))
    box("d4f5eb", (0, 3.477, 0.095), (4.45, 0.439, 0.018))
    for j in range(2):
        x = (1 if j else -1) * (1.21 + 0.49 * cos(i * 1.242 + j))
        y = 4.259 + 0.247 * sin(i + j * 4)
        contour = [
            (x - 0.53, y),
            (x - 0.50, y + 0.12),
            (x - 0.41, y + 0.19),
            (x - 0.25, y + 0.192),
            (x - 0.14, y + 0.33),
            (x + 0.065, y + 0.363),
            (x + 0.224, y + 0.26),
            (x + 0.26, y + 0.169),
            (x + 0.437, y + 0.14),
            (x + 0.531, y),
        ]
        extrude("e2fcf4", contour, 0.111, 0.016)
    for s in [-1, 1]:
        rise = 0.38 + 0.241 * sin(i + s * 1.52)
        extrude(
            "60bbac",
            [
                (2.26 * s, 3.197),
                (2.26 * s, 3.43 + rise),
                (1.492 * s, 3.382 + rise),
                (0.77 * s, 3.38 + 0.24 * rise),
                (0.37 * s, 3.197),
            ],
            0.127,
            0.017,
        )
    box("47bccc", (0, 2.61, 0.135), (4.53, 1.325, 0.026))
    box("78d7ca", (0, 2.265, 0.153), (4.53, 0.61, 0.014))
    if i % 2 == 0:
        with transform((0.71 * sin(i * 2.54 + 1.2), 3.025, 0.154)):
            extrude("367490", [(-0.52, 0), (0.523, 0), (0.353, -0.151), (-0.37, -0.151)], 0, 0.018)
            extrude(milk, [(-0.43, 0.047), (0.033, 0.977), (0.034, 0.052)], 0, 0.021)
            extrude("ffa16e", [(0.085, 0.756), (0.403, 0.054), (0.088, 0.053)], 0, 0.021)
            box(milk, (0, -0.151, 0.016), (1.277, 0.036, 0.021))
    for j in range(3):
        box("b6fff0", (1.5 * cos(i + j * 2), 2.435 + 0.136 * j, 0.174), (0.437, 0.042, 0.013))


def drape(side):
    # Splayed drapes with gathered shoulders, concave scalloped hems and a
    # tight waist. The same grid carries the folded tie and lining.
    sections = [
        (2.141, 1.472, 0.952),
        (2.215, 1.49, 0.945),
        (2.296, 1.537, 0.917),
        (2.655, 1.762, 0.706),
        (3.021, 2.058, 0.403),
        (3.102, 2.027, 0.452),
        (3.189, 2.003, 0.473),
        (3.262, 2.016, 0.444),
        (3.649, 1.825, 0.633),
        (4.041, 1.563, 0.91),
        (4.38, 1.279, 1.201),
        (4.957, 1.02, 1.47),
        (5.328, 0.823, 1.67),
    ]
    vs, fs, cs = [], [], []
    for k, (y, inset, w) in enumerate(sections):
        for j in range(9):
            t = j / 8
            fold = (j % 2) * 0.078 + sin(t * pi) * 0.038
            yy = y + sin(t * pi * 3.5) * 0.043 * max(0, 1 - k * 0.25)
            zz = 0.297 + fold + (0.031 if 5 <= k <= 6 or 10 <= k <= 11 else 0)
            vs.append((side * (inset + w * t), yy, zz))
            if k and j:
                a = 9 * k + j
                fs.append((a - 10, a - 9, a, a - 1))
                if k in [2, 6]:
                    cs.append(gold)
                elif k in [5, 7]:
                    cs.append(brass)
                else:
                    cs.append(["cb4e41", "ef704c", "ee7556", "dc5d45"][j % 4])
    sheet(cs, vs, fs, (0, 0, 1), True)


def window(i):
    # Arched transom with sunburst muntins.
    box(walnut, (0, 3.49, 0.013), (4.924, 3.6, 0.111))
    extrude(teak, fan(0, 5.113, 2.475, 1.591, 16), 0.041, 0.117)
    extrude(honey, fan(0, 5.11, 2.346, 1.442, 16), 0.093, 0.059)
    # Keep the view in front of the arched frame's central backing.
    with transform((0, 0, 0.074)):
        window_view(i)
    for k in range(-2, 3):
        angle = k * pi / 6
        post(cream, (0, 5.119, 0.245), (2.267 * sin(angle), 5.119 + 1.383 * cos(angle), 0.245), 0.039, n=6)
    extrude(gold, fan(0, 5.11, 0.44, 0.421, 10), 0.251, 0.065)
    for s in [-1, 1]:
        box(cream, (2.279 * s, 3.56, 0.218), (0.133, 3.325, 0.089))
        box(cream, (0.754 * s, 3.572, 0.266), (0.078, 3.101, 0.042))
        drape(s)
    box(cream, (0, 5.104, 0.264), (4.634, 0.123, 0.096))
    box(teak, (0, 5.36, 0.304), (5.137, 0.138, 0.164), 0.043)
    box(brass, (0, 5.292, 0.357), (5.067, 0.052, 0.098))
    box(maple, (0, 1.919, 0.243), (4.706, 0.15, 0.296), 0.037)
    box(honey, (0, 2.001, 0.284), (4.725, 0.067, 0.299), 0.021)


def pilaster(x, lamp=False):
    with transform((x, 0, 0)):
        box(deep, (0, 3.65, 0.093), (0.639, 7.3, 0.227), 0.046)
        box(enamel, (0, 3.704, 0.223), (0.421, 6.262, 0.088))
        for y, w, h, tone in [
            (0.335, 0.807, 0.67, teal_base),
            (0.657, 0.755, 0.136, jade),
            (0.782, 0.689, 0.091, brass),
            (1.608, 0.74, 0.188, maple),
            (1.741, 0.733, 0.111, honey),
            (6.367, 0.733, 0.126, brass),
            (6.506, 0.771, 0.224, jade),
            (6.785, 0.872, 0.373, enamel),
        ]:
            box(tone, (0, y, 0.142), (w, h, 0.381), 0.032)
        if lamp:
            box(bronze, (0, 4.125, 0.267), (0.29, 0.937, 0.097), 0.041)
            box(brass, (0, 4.14, 0.317), (0.348, 0.169, 0.214), 0.038)
            with transform((0, 4.189, 0.308), scale=(1, 1, 0.42)):
                turned(
                    zero,
                    [
                        (0, 0.013, None),
                        (0.186, 0.013, bronze),
                        (0.259, 0.16, brass),
                        (0.236, 0.196, gold),
                        (0.257, 0.476, light),
                        (0.321, 0.667, light),
                        (0.334, 0.718, gold),
                        (0.246, 0.752, brass),
                        (0, 0.762, gold),
                    ],
                    12,
                )


def wall(x, w):
    with transform((x, 0, 0)):
        box(plaster, (0, 3.713, -0.147), (w, 7.426, 0.289))
        # Recessed wainscot, sill rail, two-step cornice and dark cutaway cap.
        box(deep, (0, 0.821, 0.047), (w, 1.641, 0.122))
        panels = round(w / 1.565)
        for j in range(panels):
            px = (j + 0.5) * w / panels - w / 2
            box(jade, (px, 0.891, 0.116), (w / panels - 0.097, 1.135, 0.076))
            box(enamel, (px, 0.891, 0.155), (w / panels - 0.198, 1.024, 0.021))
        for shade, y, h, d in [
            (teal_base, 0.138, 0.305, 0.323),
            (maple, 0.281, 0.079, 0.341),
            (deep, 1.497, 0.114, 0.263),
            (teak, 1.602, 0.157, 0.386),
            (brass, 1.711, 0.064, 0.361),
            (teak, 6.928, 0.153, 0.177),
            (honey, 7.014, 0.089, 0.247),
            (enamel, 7.186, 0.289, 0.359),
            (brass, 7.323, 0.067, 0.386),
            (deep, 7.427, 0.141, 0.441),
        ]:
            box(shade, (0, y, d / 2 - 0.016), (w, h, d))
        box(teal_base, (0, 7.482, -0.142), (w, 0.045, 0.306))


def side_walls():
    for sign, name in [(-1, "MayLeft"), (1, "MayRight")]:
        asset(name)
        with transform((sign * 23, 0, 0.5), (0, -sign * pi / 2, 0)):
            wall(0, 30)
            for i in range(5):
                with transform(((i - 2) * 6, 0, 0)):
                    window(i + sign)
            for i in [-9, -3, 3, 9]:
                pilaster(i, True)


def entrance():
    asset("MayFront")
    with transform((0, 0, 15.5), (0, pi, 0)):
        for s in [-1, 1]:
            wall(s * 12.62, 20.76)
            for i in range(3):
                with transform((s * (5.701 + i * 6.92), 0, 0)):
                    window(i + s)
                pilaster(s * (9.162 + i * 6.92 if i < 2 else 22.631), i < 2)
            pilaster(2.18 * s, True)
            box(walnut, (1.898 * s, 2.357, 0.018), (0.198, 4.714, 0.389), 0.027)
            box(brass, (1.877 * s, 2.347, 0.192), (0.104, 4.694, 0.114), 0.029)
        box(enamel, (0, 6.027, -0.123), (4.496, 2.906, 0.342))
        box(brass, (0, 7.285, 0.141), (4.48, 0.114, 0.365))
        box(deep, (0, 7.421, 0.061), (4.48, 0.157, 0.671))
        box(teak, (0, 4.634, 0.078), (3.789, 0.238, 0.542), 0.042)
        box(honey, (0, 4.741, 0.236), (3.801, 0.081, 0.246), 0.031)
        for r, color, z in [(1.964, teak, 0.124), (1.841, brass, 0.167), (1.733, "70c2d3", 0.192)]:
            extrude(color, fan(0, 4.744, r, r * 1.144, 20), z, 0.112)
        for k in range(-3, 4):
            a = k * pi / 8
            post(cream, (0, 4.762, 0.26), (1.739 * sin(a), 4.762 + 1.981 * cos(a), 0.26), 0.044, n=6)
        extrude(gold, fan(0, 4.754, 0.688, 0.676), 0.308, 0.109)
        box(brass, (0, 0.024, 0), (3.647, 0.068, 0.538), 0.032)
    # Local X points from the hinge to the meeting stile on the left leaf.
    # Mirror it for the right leaf. The caller supplies each hinge position.
    for s, name in [(1, "MayLeafL"), (-1, "MayLeafR")]:
        asset(name)
        with transform(scale=(s, 1, 1)):
            box(teak, (0.899, 2.287, 0), (1.785, 4.443, 0.178), 0.035)
            for d in [-1, 1]:
                box(walnut, (0.891, 2.866, 0.087 * d), (1.531, 2.961, 0.062))
                box(brass, (0.891, 2.866, 0.121 * d), (1.462, 2.872, 0.041))
                box("70c2d3", (0.891, 2.864, 0.141 * d), (1.362, 2.781, 0.033))
                box("58b6ce", (0.891, 2.028, 0.162 * d), (1.364, 1.13, 0.017))
                cloud(cream, 0.891, 2.883, 0.208 * d, 0.359)
                for x in [0.369, 1.406]:
                    starburst(x, 2.904, 0.209 * d, 0.084, gold)
                box(maple, (0.891, 3.473, 0.172 * d), (1.41, 0.089, 0.088))
                box(maple, (0.891, 3.897, 0.172 * d), (0.075, 0.864, 0.078))
                box(walnut, (0.894, 0.758, 0.091 * d), (1.536, 1.019, 0.067))
                box(maple, (0.894, 0.758, 0.124 * d), (1.432, 0.932, 0.084), 0.039)
                box(teak, (0.894, 0.758, 0.163 * d), (1.268, 0.77, 0.041))
                box(brass, (0.897, 0.175, 0.091 * d), (1.721, 0.163, 0.063))
                box(gold, (0.895, 0.756, 0.19 * d), (0.298, 0.298, 0.049), rot=(0, 0, pi / 4))
                box(bronze, (1.601, 2.093, 0.164 * d), (0.257, 1.189, 0.153), 0.063)
                tube(
                    brass,
                    [
                        (1.603, y, z * d)
                        for y, z in [
                            (1.666, 0.206),
                            (1.666, 0.324),
                            (1.724, 0.379),
                            (2.477, 0.379),
                            (2.535, 0.324),
                            (2.535, 0.206),
                        ]
                    ],
                    0.059,
                    8,
                )
            for y in [0.581, 2.276, 3.893]:
                post(brass, (0, y, 0), (0, y + 0.257, 0), 0.093, n=9)


def typeface(value, center, height, tone, family="NotoSans-Bold", thickness=0, spacing=1):
    # Fit each inscription by its actual outlines, including Vietnamese accents.
    curve = bpy.data.curves.new("Menu", "FONT")
    curve.font = bpy.data.fonts.load("/usr/share/fonts/truetype/noto/" + family + ".ttf", check_existing=True)
    curve.body = value
    curve.space_character = spacing
    curve.resolution_u = 3
    curve.extrude = thickness * 0.5
    obj = bpy.data.objects.new("Letters", curve)
    bpy.context.collection.objects.link(obj)
    geo = obj.to_mesh()
    points = [p.co.copy() for p in geo.vertices]
    xmin = min(p.x for p in points)
    xmax = max(p.x for p in points)
    ymin = min(p.y for p in points)
    ymax = max(p.y for p in points)
    scale = height / (ymax - ymin)
    x, y, z = center
    # Weld the side walls to their caps at export precision. The tessellator
    # can leave collinear faces at tiny accents after millimetre rounding.
    vertices = []
    welded, lookup = {}, []
    for p in points:
        point = (x + (p.x - (xmin + xmax) / 2) * scale, y + (p.y - (ymin + ymax) / 2) * scale, z + p.z)
        key = tuple(round(t * 1000) for t in point)
        if key not in welded:
            welded[key] = len(vertices)
            vertices.append(Vector(key) * 0.001)
        lookup.append(welded[key])
    faces = []
    for polygon in geo.polygons:
        face = tuple(dict.fromkeys(lookup[k] for k in polygon.vertices))
        if len(face) < 3:
            continue
        a, b, c = [vertices[k] for k in face[:3]]
        if (b - a).cross(c - a).length > 1e-7:
            faces.append(face)
    if thickness:
        mesh(tone, vertices, faces)
    else:
        sheet(tone, vertices, faces, (0, 0, 1))
    obj.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(curve)


def starburst(x, y, z, radius, tone):
    extrude(
        tone,
        [
            (x + radius * r * sin(k * pi / 4), y + radius * r * cos(k * pi / 4))
            for k, r in enumerate([1, 0.38] * 4)
        ],
        z,
        0.026,
    )


def sign():
    # Routed enamel sign with a brass stepped border and opal channel letters.
    for color, w, h, z in [
        (walnut, 8.124, 3.758, 0.091),
        (brass, 7.963, 3.617, 0.211),
        (deep, 7.842, 3.49, 0.298),
        (jade, 7.643, 3.299, 0.376),
        (enamel, 7.573, 3.221, 0.421),
    ]:
        corners = [
            (-w / 2 + 0.292, -h / 2),
            (w / 2 - 0.292, -h / 2),
            (w / 2, -h / 2 + 0.292),
            (w / 2, h / 2 - 0.292),
            (w / 2 - 0.292, h / 2),
            (-w / 2 + 0.292, h / 2),
            (-w / 2, h / 2 - 0.292),
            (-w / 2, -h / 2 + 0.292),
        ]
        extrude(color, [(x, y + 4.995) for x, y in corners], z, 0.194)
    typeface("CÀ PHÊ", (0, 6.041, 0.588), 0.535, gold, thickness=0.082, spacing=1.297)
    for y, z, c in [(4.531, 0.582, bronze), (4.594, 0.738, opal)]:
        typeface("MÂY", (0, y, z), 1.852, c, "NotoSerifDisplay-Bold", 0.146, 1.071)
    for s in [-1, 1]:
        box(brass, (s * 2.296, 6.004, 0.529), (1.761, 0.044, 0.042))
        starburst(3.192 * s, 6.009, 0.574, 0.169, gold)
        starburst(2.762 * s, 4.434, 0.554, 0.281, gold)
        starburst(3.087 * s, 4.894, 0.564, 0.131, cream)


def chalkboard(side):
    x = side * 7.423
    with transform((x, 4.968, 0)):
        for c, z, w, h in [
            (teak, 0.095, 5.678, 3.479),
            (honey, 0.189, 5.54, 3.351),
            (walnut, 0.242, 5.43, 3.246),
            ("23383a", 0.296, 5.281, 3.076),
        ]:
            box(c, (0, 0, z), (w, h, 0.153), 0.058)
        for s in [-1, 1]:
            for d in [-1, 1]:
                post(gold, (s * 2.69, d * 1.613, 0.222), (s * 2.69, d * 1.613, 0.297), 0.052, n=7)
            starburst(s * 1.925, 0.968, 0.4, 0.154, blush)
        if side < 0:
            title, items = "Cà phê", ["Đen đá", "Sữa đá", "Bạc xỉu"]
        else:
            title, items = "Bánh ngọt", ["Bánh sừng bò", "Bánh kem", "Bánh quy"]
        typeface(title, (0, 1.014, 0.397), 0.624, gold, "NotoSerif-BoldItalic")
        box(sea, (0, 0.556, 0.406), (4.574, 0.046, 0.024))
        for i, item in enumerate(items):
            y = 0.228 - 0.537 * i
            typeface(item, (0, y, 0.406), 0.398, milk, "NotoSans-BoldItalic")
            for s in [-1, 1]:
                box("8ac2ac", (s * 2.003, y, 0.397), (0.358, 0.034, 0.017), rot=(0, 0, 0.108 * s))
        box(maple, (0, -1.683, 0.267), (5.804, 0.135, 0.62), 0.047)
        for k in range(3):
            x = -0.504 + 0.378 * k
            post([cream, blush, sea][k], (x, -1.57, 0.484), (x + 0.29, -1.57, 0.496), 0.044, n=7)


def pendant(x):
    with transform((x, 0, 0)):
        box(deep, (0, 7.116, 1.01), (0.286, 0.282, 2.16), 0.054)
        box(brass, (0, 7.046, 1.951), (0.331, 0.236, 0.317), 0.039)
        post(bronze, (0, 6.991, 1.946), (0, 6.418, 1.946), 0.047, n=9)
        turned(
            (0, 5.036, 1.946),
            [
                (0, 0, None),
                (0.193, 0.046, light),
                (0.272, 0.13, light),
                (0.313, 0.234, light),
                (0.34, 0.366, light),
                (0.542, 0.312, cream),
                (0.754, 0.237, gold),
                (0.784, 0.284, brass),
                (0.755, 0.334, brass),
                (0.69, 0.385, deep),
                (0.544, 0.578, enamel),
                (0.428, 0.823, jade),
                (0.244, 0.979, enamel),
                (0.207, 1.009, brass),
                (0.193, 1.123, brass),
                (0.129, 1.166, bronze),
                (0.099, 1.403, brass),
                (0, 1.403, gold),
            ],
            18,
        )


def counter():
    # Rounded end panels around a fluted apron. Each stepped rail follows
    # the same arc at its own offset, leaving a continuous highlight.
    contour = []
    for s in [-1, 1]:
        for k in range(8):
            a = s * (k if s > 0 else 7 - k) * pi / 14
            contour.append((s * 13.049, 1.794, sin(a), cos(a)))
    section = [
        (0.721, 0.012, None),
        (0.721, 0.142, deep),
        (0.765, 0.173, bronze),
        (0.765, 0.266, brass),
        (0.719, 0.293, gold),
        (0.67, 0.31, enamel),
        (0.662, 1.54, enamel),
        (0.725, 1.596, jade),
        (0.768, 1.616, gold),
        (0.766, 1.696, brass),
        (0.845, 1.764, walnut),
        (0.925, 1.787, maple),
        (0.951, 1.831, honey),
        (0.951, 1.934, maple),
        (0.892, 1.984, honey),
    ]
    vs, fs, cs = [], [], []
    for i, (r, y, c) in enumerate(section):
        row = [(-13.049 - r, y, 0)]
        row += [(x + dx * r, y, z + dz * r) for x, z, dx, dz in contour]
        row.append((13.049 + r, y, 0))
        vs.extend(row)
        n = len(row)
        if i:
            for j in range(n):
                a, b = i * n + j, i * n + (j + 1) % n
                fs.append((a - n, b - n, b, a))
                cs.append(c)
    fs.extend([tuple(range(n)), tuple(range(len(vs) - n, len(vs)))])
    cs.extend([teal_base, "de9659"])
    mesh(cs, vs, fs, True)
    for i in range(79):
        x = (i - 39) * 0.332
        box(jade, (x, 0.943, 2.455), (0.178, 1.207, 0.114), 0.039)
    # Four lozenges on the service rail are enamelled like the shop windows.
    for s in [-1, 1]:
        for x in [3.895 * s, 11.426 * s]:
            with transform((x, 0.941, 2.537), (0, 0, pi / 4)):
                box(brass, zero, (0.762, 0.762, 0.132), 0.059)
                box(deep, (0, 0, 0.062), (0.636, 0.636, 0.116), 0.049)
                starburst(0, 0, 0.132, 0.249, gold)
    tube(
        brass,
        [
            (-13.387, 0.427, 2.393),
            (-13.387, 0.427, 2.594),
            (-13.282, 0.427, 2.686),
            (13.282, 0.427, 2.686),
            (13.387, 0.427, 2.594),
            (13.387, 0.427, 2.393),
        ],
        0.062,
        9,
    )
    for j in range(-5, 6):
        post(bronze, (j * 2.341, 0.427, 2.633), (j * 2.341, 0.427, 2.413), 0.069, n=7)


def cup(x, y, z, c=milk, coffee=False):
    with transform((x, y, z)):
        turned(
            zero,
            [
                (0, 0, None),
                (0.132, 0, cream),
                (0.197, 0.042, c),
                (0.226, 0.121, c),
                (0.235, 0.283, c),
                (0.226, 0.303, gold),
                (0.197, 0.303, cream),
                (0.184, 0.228 if coffee else 0.076, cream),
                (0, 0.228 if coffee else 0.076, "502821" if coffee else plaster),
            ],
            12,
        )
        if coffee:
            with transform((0, 0.234, 0), (-pi / 2, 0, 0)):
                cloud(cream, 0, 0, 0, 0.129)
        tube(
            c,
            [
                (0.201, 0.241, 0),
                (0.301, 0.245, 0),
                (0.363, 0.191, 0),
                (0.359, 0.139, 0),
                (0.295, 0.068, 0),
                (0.195, 0.073, 0),
            ],
            0.029,
            6,
        )


def cake(x, y, z, chocolate=False):
    sponge = "8b4939" if chocolate else honey
    jam = "ffa736" if chocolate else coral
    icing = "6c352d" if chocolate else milk
    fruit = "f4a22e" if chocolate else "e04040"
    with transform((x, y, z)):
        turned(
            zero,
            [
                (0, 0, None),
                (0.409, 0, brass),
                (0.474, 0.046, brass),
                (0.273, 0.112, gold),
                (0.186, 0.19, brass),
                (0.186, 0.367, brass),
                (0.452, 0.405, bronze),
                (0.839, 0.474, brass),
                (0.849, 0.509, gold),
                (0.763, 0.536, cream),
                (0.675, 0.537, milk),
                (0.675, 0.689, sponge),
                (0.663, 0.74, cream),
                (0.663, 0.797, jam),
                (0.664, 0.855, cream),
                (0.675, 1.013, sponge),
                (0.698, 1.077, icing),
                (0.632, 1.143, icing),
                (0, 1.143, icing if chocolate else "ffdfd0"),
            ],
            20,
        )
        for j in range(7):
            a = j * tau / 7
            with transform(rot=(0, a, 0)):
                ell(milk, (0, 1.168, 0.495), (0.204, 0.108, 0.134), 8, 4)
                ell(fruit, (0, 1.287, 0.505), (0.109, 0.124, 0.112), 8, 5)
                ell("459465", (0.072, 1.33, 0.488), (0.058, 0.101, 0.028), 6, 3, (0, 0, -0.659))


def croissant(x, y, z, flip):
    # The laminated roll is swept about a curved centreline. Scored seams
    # expose lighter dough just inside each baked fold.
    rows = [0.028, 0.069, 0.112, 0.095, 0.151, 0.162, 0.145, 0.191, 0.21]
    rs = rows + rows[-2::-1]
    vs, fs, cs = [], [], []
    for j, r in enumerate(rs):
        t = (j - 8) / 8
        for k in range(8):
            a = tau * k / 8
            dx = r * cos(a)
            vs.append(
                (
                    0.452 * t - dx * sin(t),
                    0.79 * r * sin(a) + 0.041 * (1 - t * t),
                    0.309 * t * t + dx * cos(t) - 0.082,
                )
            )
            if j:
                m, n = j * 8 + k, j * 8 + (k + 1) % 8
                fs.append((m - 8, n - 8, n, m))
                cs.append("ffe099" if j in [4, 7, 11, 14] else "ed963f" if 1 < k < 5 else maple)
    fs.extend([tuple(range(8)), tuple(range(len(vs) - 8, len(vs)))])
    cs.extend([maple, maple])
    with transform((x, y, z), (0, 0.138 * flip, 0)):
        mesh(cs, vs, fs, True)


def pastry_case(x):
    with transform((x, 1.981, 1.171)):
        box(teak, (0, 0.093, 0), (4.194, 0.212, 1.543), 0.066)
        box(enamel, (0, 0.827, -0.657), (4.044, 1.336, 0.142), 0.063)
        for s in [-1, 1]:
            for d in [-1, 1]:
                post(bronze, (s * 1.986, 0.141, d * 0.603), (s * 1.986, 1.411, d * 0.603), 0.05, n=7)
        for i in range(2):
            y = 0.237 + i * 0.594
            box(brass, (0, y, 0), (4.185, 0.136, 1.493), 0.048)
            box(cream, (0, y + 0.06, 0), (3.921, 0.098, 1.359), 0.032)
            for k in [-1, 0, 1]:
                if i == 1:
                    croissant(k * 1.189, y + 0.239, 0.137, k)
                else:
                    for j in [-1, 1]:
                        x = k * 1.229 + j * 0.284
                        turned(
                            (x, y + 0.111, 0.156),
                            [
                                (0, 0, None),
                                (0.169, 0, maple),
                                (0.217, 0.163, honey),
                                (0.231, 0.216, "a45830"),
                                (0.192, 0.291, "9e4d2d"),
                                (0.083, 0.322, "ac5f34"),
                                (0, 0.325, "b96738"),
                            ],
                            9,
                        )
                        ell(cream, (x, y + 0.453, 0.18), (0.126, 0.055, 0.099), 7, 3)
        box(jade, (0, 1.456, 0), (4.189, 0.207, 1.515), 0.067)
        box(gold, (0, 1.413, 0.731), (4.157, 0.074, 0.081))
        for x in [-1.108, 1.108]:
            box(enamel, (x, 0.184, 0.776), (0.881, 0.278, 0.055), 0.027)
            box(cream, (x, 0.202, 0.803), (0.698, 0.035, 0.023))
            box(cream, (x, 0.132, 0.803), (0.495, 0.027, 0.023))


def espresso(x):
    with transform((x, 1.986, 1.264)):
        # Coral stove enamel, chromed basket handles and two group heads.
        box(ink, (0, 0.107, -0.061), (3.64, 0.202, 1.455), 0.084)
        box(coral, (0, 0.787, -0.411), (3.623, 1.388, 0.831), 0.147)
        box("acccbf", (0, 0.617, 0.018), (3.25, 0.806, 0.097), 0.039)
        for s in [-1, 1]:
            box(cherry, (s * 1.657, 0.626, 0.131), (0.302, 1.099, 0.792), 0.095)
            box(coral, (s * 1.656, 0.627, 0.504), (0.298, 1.04, 0.216), 0.096)
        box("60878b", (0, 0.178, 0.479), (3.398, 0.163, 1.013), 0.052)
        box(gold, (0, 0.189, 0.973), (3.393, 0.047, 0.036))
        for j in range(-9, 10):
            box(deep, (j * 0.149, 0.263, 0.51), (0.064, 0.017, 0.794))
        for s in [-1, 1]:
            with transform((s * 0.676, 0, 0.421)):
                turned(
                    zero,
                    [
                        (0, 0.733, None),
                        (0.057, 0.733, ink),
                        (0.061, 0.807, bronze),
                        (0.183, 0.842, gold),
                        (0.202, 0.936, brass),
                        (0.242, 0.968, deep),
                        (0.252, 1.071, ink),
                        (0, 1.084, deep),
                    ],
                    12,
                )
                post(ink, (0, 0.902, 0), (s * 0.473, 0.892, 0.471), 0.051, 0.076, 8)
                post(teak, (s * 0.287, 0.894, 0.286), (s * 0.546, 0.891, 0.548), 0.076, 0.095, 8)
                cup(0, 0.276, 0, milk, True)
        box(coral, (0, 1.286, 0), (3.782, 0.522, 1.423), 0.166)
        box(gold, (0, 1.163, 0.711), (3.417, 0.058, 0.031))
        box(brass, (0, 1.552, -0.016), (3.566, 0.091, 1.275), 0.04)
        box(walnut, (0, 1.584, -0.016), (3.378, 0.051, 1.102))
        post(brass, (0, 1.304, 0.679), (0, 1.304, 0.826), 0.263, n=16)
        post(milk, (0, 1.304, 0.819), (0, 1.304, 0.848), 0.205, n=16)
        box(brick, (0.038, 1.342, 0.855), (0.037, 0.188, 0.021), rot=(0, 0, -0.681))
        for s in [-1, 1]:
            for j, color in enumerate([light, sea, brick]):
                x = s * (0.86 + j * 0.224)
                post(color, (x, 1.352, 0.686), (x, 1.352, 0.747), 0.069, n=8)
            for j in range(2):
                cup(s * (0.419 + 0.714 * j), 1.602, -0.187, [cream, sea][j])


def grinder(x):
    with transform((x, 1.982, 1.394)):
        turned(
            zero,
            [
                (0, 0, None),
                (0.516, 0, deep),
                (0.531, 0.091, enamel),
                (0.453, 0.132, brass),
                (0.387, 0.152, bronze),
                (0.361, 0.715, jade),
                (0.481, 0.87, enamel),
                (0.462, 1.01, deep),
                (0.257, 1.084, brass),
                (0.296, 1.138, gold),
                (0.439, 1.345, "704034"),
                (0.469, 1.624, "81492f"),
                (0.498, 1.694, deep),
                (0.478, 1.761, brass),
                (0.13, 1.823, enamel),
                (0.128, 1.879, brass),
                (0, 1.879, gold),
            ],
            16,
        )
        box(bronze, (0, 0.811, 0.393), (0.497, 0.217, 0.529), 0.048)
        box(ink, (0, 0.731, 0.546), (0.336, 0.256, 0.307), 0.057)
        for j in range(2):
            for i in range(5):
                with transform(rot=(0, (i - 2) * 0.483 + 0.197 * j, 0)):
                    ell("4f2b26", (0, 1.408 + 0.158 * j, 0.443), (0.083, 0.057, 0.026), 6, 3, (0, 0, 0.5))


def plant(x, y, z, scale=1):
    # Folded blades with a raised midrib and a drooping outer tip.
    with transform((x, y, z), scale=(scale,) * 3):
        turned(
            zero,
            [
                (0, 0, None),
                (0.291, 0, bronze),
                (0.341, 0.042, maple),
                (0.393, 0.449, coral),
                (0.415, 0.493, gold),
                (0.432, 0.584, cream),
                (0.335, 0.598, brass),
                (0.311, 0.544, teak),
                (0, 0.544, walnut),
            ],
            12,
        )
        for j in range(13):
            length = 0.593 + 0.228 * sin(j)
            height = 0.764 + j * 0.077
            with transform(rot=(0, j * 2.406, 0)):
                vs, fs, color = [], [], ["318555", "599f56", "80bd63", "39ae79"][j % 4]
                for k, w in enumerate([0.016, 0.062, 0.153, 0.127, 0.013]):
                    t = k / 4
                    for d in [-1, 0, 1]:
                        vs.append(
                            (
                                d * w,
                                0.519 + t * height - t**3 * 0.522 + (0.039 if not d else 0),
                                0.069 + t * length,
                            )
                        )
                        a = len(vs) - 1
                        if k and d > -1:
                            fs.append((a - 4, a - 3, a, a - 1))
                mesh([color, "54ab5e"] * 4, vs, fs, True)


def wall_planter(x):
    # Slim half-pot suspended in the side alcove, including trailing sprigs.
    with transform((x, 0, 0.161), scale=(1, 1, 0.298)):
        for s in (-1, 1):
            post(brass, (0, 5.831, -0.211), (s * 0.381, 4.281, 0.074), 0.027, n=6)
        plant(0, 3.973, 0, 0.947)
        for j in range(3):
            t = j - 1
            strand = [
                (t * 0.241 + 0.048 * cos(k + j), 4.403 - k * 0.167, 0.422 + 0.017 * sin(k))
                for k in range(8 + 2 * j)
            ]
            tube("268859", strand, 0.026, 5)
            for k, (px, y, z) in enumerate(strand):
                d = -1 if k % 2 else 1
                ell(
                    ["66af57", "399963", "89c964"][k % 3],
                    (px + d * 0.071, y - 0.065, z),
                    (0.081, 0.148, 0.072),
                    6,
                    3,
                    (0, 0, d * 0.723),
                )


def shelves(side):
    with transform((12.142 * side, 0, 0)):
        box(teak, (0, 4.668, 0.129), (3.246, 4.081, 0.274), 0.058)
        box(deep, (0, 4.668, 0.267), (3.043, 3.893, 0.064))
        for s in [-1, 1]:
            box(maple, (1.49 * s, 4.56, 0.493), (0.134, 3.762, 0.84), 0.033)
        for i in range(4):
            y = 2.912 + i * 1.188
            box(maple, (0, y, 0.644), (3.267, 0.151, 1.207), 0.049)
            box(brass, (0, y - 0.014, 1.24), (3.186, 0.059, 0.048))
            if i > 2:
                break
            if i == (1 if side < 0 else 2):
                plant(-0.659, y + 0.073, 0.758, 0.661)
                for j in range(2):
                    cup(0.208, y + 0.073 + 0.248 * j, 0.793, cream)
                    cup(0.841, y + 0.073 + 0.248 * j, 0.781, sea)
            else:
                for j, c in enumerate([honey, coral, sea, cream]):
                    with transform(((j - 1.5) * 0.647, y + 0.073, 0.724)):
                        h = 0.74 + 0.113 * cos(j * 1.893 + side + i)
                        turned(
                            zero,
                            [
                                (0, 0, None),
                                (0.237, 0, c),
                                (0.266, 0.057, c),
                                (0.267, h - 0.217, c),
                                (0.214, h - 0.169, c),
                                (0.251, h - 0.113, brass),
                                (0.254, h - 0.051, maple),
                                (0.087, h - 0.022, honey),
                                (0.076, h + 0.059, brass),
                                (0, h + 0.059, brass),
                            ],
                            10,
                        )
                        box(teak, (0, (h - 0.193) / 2, 0.249), (0.282, 0.281, 0.042))
                        box(cream, (0, (h - 0.193) / 2, 0.273), (0.181, 0.178, 0.028), rot=(0, 0, pi / 4))


def bell(x, y, z):
    turned(
        (x, y, z),
        [
            (0, 0, None),
            (0.425, 0, teak),
            (0.45, 0.058, maple),
            (0.423, 0.123, walnut),
            (0.314, 0.129, deep),
            (0.337, 0.181, bronze),
            (0.356, 0.224, brass),
            (0.333, 0.351, brass),
            (0.258, 0.449, gold),
            (0.154, 0.502, brass),
            (0.072, 0.508, bronze),
            (0.072, 0.634, bronze),
            (0.145, 0.651, brass),
            (0.141, 0.687, gold),
            (0, 0.699, brass),
        ],
        14,
    )


def bar():
    asset("MayBar")
    with transform((0, 0, -14.5)):
        wall(0, 46)
        for s in [-1, 1]:
            with transform((s * 17.551, 0, 0)):
                window(s + 3)
            pilaster(s * 22.631)
            pilaster(s * 20.646, True)
            wall_planter(s * 21.606)
            pilaster(s * 14.139)
            chalkboard(s)
            shelves(s)
            for x in [4.313, 10.397]:
                pendant(s * x)
            plant(s * 12.962, 1.984, 1.841, 1.017)
        counter()
        sign()
        espresso(-7.519)
        grinder(-4.841)
        pastry_case(7.374)
        cake(3.639, 1.984, 1.634)
        cake(10.886, 1.984, 1.699, True)
        # Service point with a brass bell, saucers and cups.
        box(deep, (-1.491, 2.026, 1.471), (3.638, 0.095, 1.324), 0.043)
        box(enamel, (-1.491, 2.074, 1.471), (3.564, 0.018, 1.242))
        for j in range(3):
            x = -2.578 + 1.041 * j
            turned(
                (x, 2.081, 1.449),
                [
                    (0, 0, None),
                    (0.212, 0.012, brass),
                    (0.415, 0.069, gold),
                    (0.421, 0.107, cream),
                    (0.323, 0.096, milk),
                    (0.213, 0.061, milk),
                    (0, 0.061, cream),
                ],
                14,
            )
            cup(x, 2.142, 1.449, [cream, coral, sea][j], True)
        bell(1.616, 1.983, 1.994)


def roof():
    asset("MayCeiling")
    # Recessed cream soffits between solid oak beams with a brass fillet.
    box(cream, (0, 7.58, 0.5), (46.4, 0.2, 30.4))
    for x in (-22.81, -11, 0, 11, 22.81):
        for h, w, c in [(7.402, 0.745, honey), (7.271, 0.54, teak), (7.165, 0.31, walnut)]:
            box(c, (x, h, 0.5), (w, 0.161, 30), 0.034)
    for z in (-14.312, -10.25, 0.75, 11.75, 15.31):
        box(maple, (0, 7.388, z), (46, 0.225, 0.553), 0.061)
        box(walnut, (0, 7.229, z), (46, 0.205, 0.39), 0.042)
        box(brass, (0, 7.123, z), (46, 0.064, 0.086), 0.024)

    asset("MayPendant")
    # Fluted emerald shades, opaline diffusers and scalloped brass trim.
    turned((0, 5.165, 0), [
        (0, 0, None), (0.471, 0.056, light), (0.728, 0.213, opal),
        (0.911, 0.282, cream), (1.238, 0.192, cream), (1.319, 0.156, gold),
        (1.366, 0.234, bronze), (1.326, 0.306, brass), (1.263, 0.353, deep),
        (1.192, 0.506, enamel), (1.014, 0.751, jade), (0.798, 0.915, enamel),
        (0.474, 1.014, enamel), (0.379, 1.063, gold), (0.348, 1.133, brass),
        (0.207, 1.175, bronze), (0.13, 1.318, brass), (0.061, 1.334, gold),
        (0.048, 2.149, walnut), (0.236, 2.174, bronze), (0.272, 2.31, brass),
        (0, 2.352, brass)
    ], 32)
    for i in range(16):
        a = i * tau / 16
        tube(brass, [(r * sin(a), 5.165 + h, r * cos(a)) for r, h in [
            (1.335, 0.26), (1.206, 0.51), (1.027, 0.761), (0.807, 0.931), (0.385, 1.076)
        ]], 0.017, 5)


def assemble():
    """Link the same furniture geometry throughout the editable Blender room."""
    objects = bpy.context.scene.objects
    for obj in objects:
        obj.location = zero
    objects["MayLeafL"].location = (-1.8, -15.5, 0)
    objects["MayLeafR"].location = (1.8, -15.5, 0)

    def place(name, x, z, yaw, first):
        obj = objects[name]
        if not first:
            obj = obj.copy()
            bpy.context.collection.objects.link(obj)
        obj.location = (x, -z, 0)
        obj.rotation_euler.z = yaw

    for i, x in enumerate(table_x):
        for j, z in enumerate(table_z):
            first = i == 0 and j == 0
            place("MayTable", x, z, 0, first)
            place("MayPendant", x, z, 0, first)
            for k in range(6):
                a = k * tau / 6
                place("MayChair", x + 3.42 * sin(a), z + 3.42 * cos(a), pi + a, first and not k)
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active.region_3d
            view.view_location = (0, -0.5, 1.4)
            view.view_distance = 40
            view.view_rotation = Euler((0.816, 0, -0.132), "XYZ").to_quaternion()


def interior_mesh(name, parts, far):
    # Interior geometry is independent of the distant town map.
    if far:
        return
    obj = construct(name, parts, False)
    geo = obj.data
    start = 0
    for part in parts:
        end = start + len(part[1])
        toward = sheet_normals.get(id(part))
        if toward is not None:
            for i in range(start, end):
                face = geo.polygons[i]
                if face.normal.dot(toward) < 0:
                    face.flip()
        start = end
    assert start == len(geo.polygons), name
    if name == "MayTable":
        # Interpolate the nap of the baize across shared corners. The outer
        # edge darkens gently under its piping without a texture lookup.
        pigment = geo.color_attributes["Pigment"].data
        for i, loop in enumerate(geo.loops):
            p = geo.vertices[loop.vertex_index].co
            r = hypot(p.x, p.y)
            if abs(p.z - 1.65) < 0.0001 and r <= 1.966:
                t = (r / 1.966) ** 2
                pigment[i].color_srgb = ((198 - 17 * t) / 255, (63 - 16 * t) / 255, (85 - 12 * t) / 255, 1)
    geo.update()
    return obj


def build():
    floor()
    roof()
    bar()
    side_walls()
    entrance()
    table()
    chair()


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build()
    pack.save(
        models,
        interior_mesh,
        binary_path="public/cafe.bin",
        blend_path="models/Cafe.blend",
        setup=assemble,
    )
