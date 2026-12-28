"""Casino Vịnh Bông. Run from the project root with
blender -b -t 3 --python-exit-code 1 -P models/town/cafe.py
Lengths in metres. +Y up, +Z towards the entrance.
"""

import os
import sys
from math import cos, hypot, pi, sin, tau
from random import Random
import gzip, json, struct

import bpy
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import kit
import pack
from kit import box, construct, ell, mesh, models, post, transform, tube, zero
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
        lift = (0.59 if vip else 0.21) * cos(1.44 * a)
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
    if vip:
        for i in range(-3, 4):
            a = i * 0.236
            ell(
                gold,
                (0.726 * sin(a), 1.54 + 0.295 * cos(1.44 * a), -0.726 * cos(a)),
                (0.044, 0.044, 0.044),
                7,
                4,
            )
    # The stitched emblem is let into the curve at the back of the veneer.
    with transform((0, 1.567, -0.964), (-0.145, 0, 0)):
        starburst(0, 0, 0, 0.156, gold)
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
                    cs.append([brick, blush, coral, cherry][j % 4])
    sheet(cs, vs, fs, (0, 0, 1), True)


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
        if vip:
            box(ink, (0, 5.618, 0.49), (2.37, 0.879, 0.12), 0.125)
            typeface("VIP", (0, 5.62, 0.608), 0.593, light, spacing=1.22)
            for s in [-1, 1]:
                for dx in [2.962, 9.569, 16.567]:
                    with transform((s * dx, 0, 1.055)):
                        fan_vase()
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
                starburst(0.891, 2.883, 0.208 * d, 0.49, gold)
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
    if name.endswith("Table"):
        # Interpolate the nap of the baize across shared corners. The outer
        # edge darkens gently under its piping without a texture lookup.
        pigment = geo.color_attributes["Pigment"].data
        for i, loop in enumerate(geo.loops):
            p = geo.vertices[loop.vertex_index].co
            r = hypot(p.x, p.y)
            if abs(p.z - 1.65) < 0.0001 and r <= 1.966:
                t = (r / 1.966) ** 2
                pigment[i].color_srgb = tuple(
                    (k - 19 * t) / 255 for k in ((26, 143, 122) if name.startswith("May") else (136, 28, 65))
                ) + (1,)
    geo.update()
    return obj


# Two separately streamed stage sets, with a shared footprint and seat pivots.
def asset(name):
    kit.asset(name.replace("May", "Vip") if vip else name)


def suit(x, y, z, r, which, tone):
    with transform((x, y, z), scale=(r, r, r)):
        if which == 0:
            extrude(tone, [(0, 1), (0.71, 0), (0, -1), (-0.71, 0)], 0, 0.056)
        elif which == 3:
            for px, py in [(0, 0.5), (-0.48, -0.16), (0.48, -0.16)]:
                ell(tone, (px, py, 0), (0.51, 0.51, 0.071), 12, 6)
        else:
            s = 1 if which == 1 else -1
            path = [
                (sin(a) ** 3, s * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 16)
                for a in (tau * i / 40 for i in range(40))
            ]
            extrude(tone, path, 0, 0.086)
        if which > 1:
            extrude(
                tone,
                [(-0.13, -0.11), (-0.18, -0.73), (-0.42, -1), (0.42, -1), (0.18, -0.73), (0.13, -0.11)],
                0.01,
                0.064,
            )


def crest(x, y, z, r):
    with transform((x, y, z), scale=(r, r, r)):
        for j in range(-2, 3):
            a = -j * 0.48
            with transform(rot=(0, 0, a)):
                extrude(
                    brass,
                    [(-0.11, 0.15), (-0.18, 0.73), (0, 1.25 - 0.12 * abs(j)), (0.18, 0.73), (0.11, 0.15)],
                    0,
                    0.09,
                )
                extrude(gold, [(0, 0.28), (-0.13, 0.72), (0, 1.14 - 0.12 * abs(j))], 0.052, 0.032)
                ell(light, (0, 1.32 - 0.12 * abs(j), 0), (0.067, 0.067, 0.067), 8, 5)
        box(brass, (0, 0.14, 0.094), (1.13, 0.16, 0.2), 0.056)
        suit(0, 0.32, 0.24, 0.296, 0, coral)


def beacon(x, y, z, w, h, color):
    for side in [-1, 1]:
        n = round(w / 0.333)
        for k in range(n + 1):
            ell(color, ((k / n - 0.5) * w + x, y + side * h / 2, z), (0.069, 0.069, 0.063), 8, 5)
        n = round(h / 0.34)
        for k in range(1, n):
            ell(color, (x + side * w / 2, y + (k / n - 0.5) * h, z), (0.067, 0.067, 0.061), 8, 5)


def facade():
    # Open vestibule for the animated pair of street doors.
    kit.asset("Palace")
    box(ink, (0, 4.59, -0.42), (8.74, 9.18, 5.98), 0.16)
    for s in (-1, 1):
        box(cherry, (s * 2.65, 2.05, 2.85), (3.42, 4.1, 1.05), 0.09)
    box(ink, (0, 6.32, 2.87), (8.73, 5.07, 1.09), 0.122)
    box(deep, (0, 1.91, 2.58), (2.21, 3.82, 0.04))
    for i in range(4):
        with transform(rot=(0, i * pi / 2, 0)):
            w, depth = (4.36, 3.41) if not i % 2 else (3.41, 4.36)
            with transform((0, 0, depth)):
                for y, b, h, d, c in [
                    (4.47, 0.08, 0.23, 0.26, brass),
                    (4.71, 0.12, 0.24, 0.33, deep),
                    (8.54, 0.04, 0.12, 0.27, brass),
                    (8.76, 0.092, 0.29, 0.35, cherry),
                    (9, 0.12, 0.16, 0.42, gold),
                ]:
                    box(c, (0, y, 0), (2 * (w + b), h, d), 0.046)
                for x in [-w + 0.25, w - 0.25]:
                    box(teak, (x, 4.35, 0), (0.51, 8.7, 0.38), 0.09)
                    for dx in [-0.11, 0.11]:
                        box(gold, (x + dx, 4.61, 0.197), (0.043, 7.92, 0.053))
                    for y in [0.29, 4.16, 5.05, 8.32]:
                        box(brass, (x, y, 0.08), (0.66, 0.33, 0.46), 0.062)
                for j in range(3):
                    x = (j - 1) * (w - 0.56) * 0.638
                    for floor in range(2):
                        if floor == 0 and not i and j == 1:
                            continue
                        with transform((x, 4.31 * floor, 0), scale=((w - 0.61) / 3.72, 1, 1)):
                            for c, r, z in [
                                (brass, 1.02, 0.036),
                                (deep, 0.93, 0.085),
                                ("345879", 0.819, 0.125),
                            ]:
                                box(c, (0, 1.958, z), (2 * r, 2.33, 0.107))
                                extrude(c, fan(0, 3.11, r, r * 0.91, 16), z, 0.091)
                            for k in [-1, 0, 1]:
                                box(brass, (0.417 * k, 1.983, 0.19), (0.044, 2.22, 0.044))
                                post(
                                    gold, (0, 3.03, 0.19), (0.61 * k, 3.84 - 0.276 * abs(k), 0.19), 0.024, n=6
                                )
                            for y in [1.13, 3.054]:
                                box(brass, (0, y, 0.206), (1.86, 0.096, 0.082))
                            box(gold, (0, 0.781, 0.1), (2.18, 0.113, 0.357), 0.034)
                            suit(0, 2.14, 0.234, 0.47, (i + j + floor) % 4, opal)
                            if floor:
                                for k in range(-4, 5):
                                    post(brass, (k * 0.22, 0.786, 0.296), (k * 0.22, 1.48, 0.296), 0.024, n=6)
                                box(brass, (0, 1.498, 0.293), (2.12, 0.091, 0.1), 0.04)
    for s in [-1, 1]:
        box(brass, (s * 1.002, 1.75, 3.439), (0.214, 3.5, 0.215), 0.057)
        box(light, (s * 0.977, 1.743, 3.557), (0.059, 3.36, 0.057))
        for j in range(4):
            box(bronze, (s * (0.46 + j * 0.197), 9.38, 0), (0.16, 1.3 - j * 0.23, 4.22), 0.05)
    # Stepped crown, aces and illuminated theatre marquee.
    for w, y, h in [(6.25, 9.29, 0.32), (4.95, 9.54, 0.22), (3.2, 9.79, 0.31)]:
        box(deep, (0, y, 2.73), (w, h, 1.39), 0.079)
        box(brass, (0, y + h / 2, 2.73), (w, 0.068, 1.44), 0.027)
    crest(0, 9.824, 3.1, 1.39)
    for j in [-1, 0, 1]:
        with transform((0.94 * j, 7.319 - 0.182 * abs(j), 3.837 - 0.121 * abs(j)), (0, 0, -j * 0.398)):
            for c, w, h, z in [(brass, 1.72, 2.44, 0), (milk, 1.575, 2.301, 0.047)]:
                box(c, (0, 0, z), (w, h, 0.108), 0.051)
            suit(0, 0, 0.127, 0.571, 2 if j == 0 else (0 if j < 0 else 1), ink if not j else cherry)
            typeface("A", (-0.532, 0.851, 0.132), 0.287, ink if not j else cherry)
    for w, h, z, c in [
        (8.08, 2.023, 3.79, teak),
        (7.87, 1.89, 3.977, brass),
        (7.698, 1.776, 4.092, cherry),
        (7.211, 1.31, 4.163, brick),
    ]:
        box(c, (0, 4.994, z), (w, h, 0.337), 0.127)
    beacon(0, 4.994, 4.349, 7.43, 1.536, light)
    typeface("CASINO", (0, 4.994, 4.393), 1.046, opal, thickness=0.066, spacing=1.15)
    for s in [-1, 1]:
        starburst(s * 3.09, 4.994, 4.384, 0.292, light)
    box(brass, (0, 3.848, 3.75), (5.48, 0.23, 2.161), 0.1)
    box(cherry, (0, 3.68, 3.75), (5.22, 0.208, 2.077), 0.077)
    for k in range(-7, 8):
        ell(opal, (k * 0.326, 3.559, 4.701), (0.076, 0.078, 0.076), 8, 4)
    box(brick, (0, 0.024, 4.169), (2.27, 0.051, 1.794), 0.02)
    for s in [-1, 1]:
        box(gold, (s * 1.018, 0.056, 4.172), (0.06, 0.022, 1.79))


def window(i):
    # Recessed proscenium with a miniature city panorama upstairs.
    for color, w, h, z in [
        (walnut, 5.41, 4.54, 0.038),
        (brass, 5.22, 4.38, 0.071),
        (ink, 5.072, 4.202, 0.128),
    ]:
        box(color, (0, 4.047, z), (w, h, 0.083), 0.037)
    if vip:
        rng = Random(i + 47)
        for j in range(13):
            x = (j - 6) * 0.377
            h = rng.uniform(0.61, 2.56)
            box(rng.choice(["343061", "345879", "2e4263"]), (x, 2.013 + h / 2, 0.196), (0.359, h, 0.028))
            for k in range(1, int(h / 0.226)):
                if rng.random() < 0.67:
                    box(opal, (x, 2.026 + 0.212 * k, 0.219), (0.109, 0.054, 0.024))
            if j % 2:
                starburst(x, rng.uniform(4.65, 5.87), 0.23, 0.099, gold)
        for j in [-1, 1]:
            box(brass, (j * 0.94, 4.043, 0.257), (0.055, 4.15, 0.05))
    else:
        with transform((0, 4, 0.217), (0, 0, (-1) ** i * 0.199)):
            box(cream, (0, 0, 0), (1.883, 2.727, 0.101), 0.041)
            suit(0, 0, 0.08, 0.646, i % 4, brick if i % 4 < 2 else ink)
            typeface("A", (-0.618, 0.968, 0.082), 0.338, brick if i % 4 < 2 else ink)
    for s in [-1, 1]:
        with transform((0, -0.632, 0.024), scale=(1, 1.248, 1)):
            drape(s)
    for k in range(3):
        tube(
            gold,
            [
                (x * 0.25, 5.96 - 0.227 * cos(x * pi / 10) - 0.13 * k, 0.489 - 0.043 * k)
                for x in range(-10, 11)
            ],
            0.037,
            6,
        )
    box(honey, (0, 1.964, 0.231), (5.289, 0.094, 0.617), 0.032)


def fan_vase():
    # Hand-cut, folded metal leaves above a fluted enamel amphora.
    turned(
        (0, 0, 0),
        [
            (0, 0, None),
            (0.468, 0, walnut),
            (0.473, 0.141, brass),
            (0.362, 0.228, gold),
            (0.286, 0.367, deep),
            (0.51, 0.894, enamel),
            (0.391, 1.35, jade),
            (0.272, 1.47, brass),
            (0.249, 1.625, teak),
            (0.343, 1.683, gold),
            (0, 1.702, bronze),
        ],
        18,
    )
    for j in range(12):
        with transform(rot=(0, j * tau / 12, 0)):
            tube(brass, [(0, 0.315, 0.316), (0, 0.891, 0.495), (0, 1.33, 0.388)], 0.018, 5)
    for k in range(13):
        with transform(rot=(0, k * 2.4, 0)):
            pts = []
            faces = []
            tones = []
            for i in range(10):
                v = i / 9
                w = 0.198 * sin(pi * v) ** 0.8 + 0.003
                y = 1.57 + (1.47 + 0.116 * k) * v - 0.703 * v**3
                z = 0.118 + (0.917 - 0.049 * k) * v**1.9
                pts.extend([(-w, y, z), (0, y + 0.063, z + 0.359 * w), (w, y, z)])
                if i:
                    a = i * 3
                    faces.extend([(a - 3, a - 2, a + 1, a), (a - 2, a - 1, a + 2, a + 1)])
                    tones.extend([brass if k % 3 == 0 else jade, gold if k % 3 == 0 else "50b59b"])
            mesh(tones, pts, faces, True)
            tube(honey, [(0, 1.712, 0.151), pts[13], pts[-2]], 0.014, 5)


def lobby():
    asset("MayBar")
    with transform((0, 0, -14.5)):
        wall(0, 46)
        for s in [-1, 1]:
            for x in [3.16, 9.82, 16.5, 22.57]:
                pilaster(s * x, True)
            for j, x in enumerate([6.46, 13.12, 19.54]):
                with transform((s * x, 0, 0)):
                    window(j + s)
            if vip:
                for px in [2.88, 18.75]:
                    with transform((s * px, 0, 1.38)):
                        fan_vase()
            # Cabinet of multicoloured poker chips, or a champagne tower with gold flutes.
            with transform((s * 8.64, 0, 1.55)):
                for y, w, h, c in [
                    (0.14, 10.44, 0.28, walnut),
                    (0.319, 10.51, 0.088, brass),
                    (0.989, 10.34, 1.35, deep),
                    (1.653, 10.45, 0.09, brass),
                    (1.761, 10.65, 0.17, walnut),
                    (1.863, 10.56, 0.056, honey),
                ]:
                    box(c, (0, y, 0), (w, h, 1.39), 0.037)
                for j in range(-4, 5):
                    box(brass, (j * 1.125, 1, 0.706), (1.063, 1.07, 0.057), 0.022)
                    box(enamel, (j * 1.125, 1, 0.746), (0.964, 0.979, 0.052), 0.023)
                    suit(j * 1.125, 1, 0.797, 0.302, j % 4, gold)
                if vip:
                    for j in range(4):
                        for k in range(4 - j):
                            turned(
                                ((k - (3 - j) * 0.5) * 0.51, 1.9 + j * 0.592, 0),
                                [
                                    (0, 0, None),
                                    (0.15, 0.019, brass),
                                    (0.02, 0.062, gold),
                                    (0.024, 0.302, gold),
                                    (0.178, 0.391, brass),
                                    (0.244, 0.544, honey),
                                    (0.248, 0.588, gold),
                                    (0.214, 0.589, bronze),
                                    (0, 0.56, bronze),
                                ],
                                10,
                            )
                else:
                    for k in range(-5, 6):
                        for j in range(2 + (k * 7) % 5):
                            c = [cherry, jade, "3a609e", ink][k % 4]
                            turned(
                                (0.586 * k, 1.9 + j * 0.119, 0.025),
                                [
                                    (0, 0, None),
                                    (0.241, 0.004, c),
                                    (0.258, 0.044, c),
                                    (0.258, 0.068, milk),
                                    (0.258, 0.108, c),
                                    (0, 0.119, c),
                                ],
                                12,
                            )
        # Working lift, brass chevrons and illuminated floor plaque.
        for w, h, c, d in [(5.426, 5.42, teak, 0.38), (4.97, 5.1, brass, 0.55), (4.69, 4.96, ink, 0.642)]:
            box(c, (0, h / 2, d / 2), (w, h, d), 0.096)
        for s in [-1, 1]:
            box(teak, (s * 2.494, 2.226, 0.592), (0.293, 0.887, 0.214), 0.048)
            ell(light, (s * 2.493, 2.32, 0.7), (0.081, 0.081, 0.037), 10, 5)
        for s in [-1, 1]:
            box(brass, (s * 1.89, 2.22, 0.666), (0.035, 4.364, 0.037))
            box(light, (s * 1.745, 2.22, 0.663), (0.071, 4.298, 0.036))
        with transform((0, 2.41, 0.69)):
            crest(0, 0, 0, 0.77)
        box(gold, (0, 0.12, 1.213), (4.77, 0.096, 1.33), 0.037)
        box(teak, (0, 0.169, 1.214), (4.49, 0.012, 1.22))
        typeface("VIP" if not vip else "CASINO", (0, 4.763, 0.784), 0.327, light, spacing=1.23)
        typeface("ROYAL CLUB" if vip else "CASINO", (0, 6.17, 0.439), 0.706, opal, spacing=1.1)
        for s in [-1, 1]:
            starburst(s * (4.312 if vip else 2.824), 6.197, 0.524, 0.296, light)
    for s, name in [(-1, "MayLiftL"), (1, "MayLiftR")]:
        asset(name)
        with transform((0, 0, -14.5)):
            box(bronze, (s * 1.034, 2.267, 0.938), (2.047, 4.496, 0.101), 0.036)
            for i in range(9):
                box(brass, (s * (0.164 + i * 0.218), 2.269, 1.02), (0.079, 4.267, 0.056))
            for i in range(4):
                post(gold, (0, 1.09 + i * 0.425, 1.051), (s * 1.97, 2.837 + i * 0.425, 1.051), 0.038, n=6)
            suit(s * 0.591, 2.599, 1.09, 0.327, 0, opal)
    for s, name in [(-1, "MayLeft"), (1, "MayRight")]:
        asset(name)
        with transform((23 * s, 0, 0.5), (0, -s * pi / 2, 0)):
            wall(0, 30)
            for j in range(-2, 3):
                with transform((j * 6, 0, 0)):
                    window(j)
            for j in [-9, -3, 3, 9]:
                pilaster(j, True)
    entrance()


def floor():
    asset("MayFloor")
    box(ink, (0, -0.167, 0.5), (46, 0.29, 30))
    rng = Random(83)
    for j in range(15):
        for k in range(23):
            x, z = 2 * k - 22, 2 * j - 13.5
            c = (
                rng.choice(["f4e3ce", "e3ceb4", "f9edd7"])
                if vip
                else rng.choice(["813149", "76233f", "792647"])
            )
            box(c, (x, -0.043, z), (1.99, 0.092, 1.99))
            if k and j:
                box(brass, (x - 1, 0.006, z - 1), (0.324, 0.009, 0.324), rot=(0, pi / 4, 0))
                box(deep, (x - 1, 0.013, z - 1), (0.251, 0.008, 0.251), rot=(0, pi / 4, 0))
    for a in [0, pi / 2]:
        with transform((0, 0, 0.75), (0, a, 0)):
            length = 46 if a else 31
            box(deep, (0, 0.011 if a else 0.012, 0), (2.533, 0.01, length))
            for s in [-1, 1]:
                for x, w, c in [(1.267, 0.055, brass), (1.089, 0.039, gold), (0.997, 0.02, brass)]:
                    box(c, (s * x, 0.02, 0), (w, 0.006, length))
                for i in range(2, int(length / 2)):
                    box(gold, (s * 0.721, 0.021, i), (0.221, 0.006, 0.221), rot=(0, pi / 4, 0))
                    box(gold, (s * 0.721, 0.021, -i), (0.221, 0.006, 0.221), rot=(0, pi / 4, 0))
    with transform((0, 0.022, 0.75), (-pi / 2, 0, 0)):
        for i in range(12):
            with transform(rot=(0, 0, i * tau / 12)):
                starburst(0, 1.13, 0, 0.144, gold)
        suit(0, 0, 0.022, 0.694, 2, gold)
    asset("MayCeiling")
    box(ink, (0, 7.628, 0.5), (46.1, 0.29, 30.1))
    for x in table_x:
        for z in table_z:
            for w, y, c in [
                (10.94, 7.41, teak),
                (10.67, 7.352, brass),
                (10.56, 7.302, enamel),
                (9.79, 7.24, deep),
            ]:
                box(c, (x, y, z), (w, 0.07, w))
            for j in [-1, 1]:
                box(brass, (x, 7.311, z + j * 5.5), (11, 0.216, 0.154))
    asset("MayPendant")
    post(brass, (0, 5.12, 0), (0, 7.37, 0), 0.071)
    if vip:
        # Three diminishing rings of faceted glass, suspended on scalloped chains.
        for k, (r, y, n) in enumerate([(1.69, 6.547, 30), (1.13, 6.004, 22), (0.639, 5.466, 13)]):
            turned(
                (0, y, 0),
                [
                    (0, 0, None),
                    (r - 0.04, 0, opal),
                    (r, 0.049, brass),
                    (r, 0.146, gold),
                    (r - 0.071, 0.207, brass),
                    (0, 0.21, brass),
                ],
                36,
            )
            for i in range(n):
                a = i * tau / n
                h = 0.566 + 0.204 * cos(5 * a)
                turned(
                    (0.932 * r * sin(a), y, 0.932 * r * cos(a)),
                    [
                        (0, 0, None),
                        (0.042, -0.104, brass),
                        (0.116, -0.192, opal),
                        (0.093, -h * 0.736, "fff9ee"),
                        (0, -h, light if i % 2 else "93dde8"),
                    ],
                    6,
                )
        for i in range(6):
            with transform(rot=(0, i * pi / 3, 0)):
                tube(
                    brass,
                    [(r, 7.26 - 0.643 * sin(r * 0.984), 0) for r in [0.061, 0.38, 0.72, 1, 1.22, 1.63]],
                    0.034,
                    6,
                )
        ell(opal, (0, 4.806, 0), (0.244, 0.332, 0.244), 12, 8)
    else:
        for k in range(3):
            r = 1.396 - k * 0.289
            turned(
                (0, 5.577 + k * 0.27, 0),
                [
                    (0, 0, None),
                    (r - 0.11, 0.056, opal),
                    (r, 0.111, brass),
                    (r, 0.166, gold),
                    (r - 0.17, 0.334, cherry),
                    (0, 0.382, brick),
                ],
                32,
            )
        for j in range(12):
            a = tau * j / 12
            ell(light, (1.246 * sin(a), 5.621, 1.246 * cos(a)), (0.104, 0.131, 0.104), 8, 5)


def assemble():
    objs = bpy.context.scene.objects
    for o in objs:
        o.location = (0, 0, 8 if o.name.startswith("Vip") else 0)
    objs["Palace"].location = (31, 0, 0)
    for prefix, h in [("May", 0), ("Vip", 8)]:

        def place(name, x, z, a=0, first=True):
            o = objs[prefix + name]
            if not first:
                o = o.copy()
                bpy.context.collection.objects.link(o)
            o.location = (x, -z, h)
            o.rotation_euler.z = a

        place("LeafL", -1.8, 15.5)
        place("LeafR", 1.8, 15.5)
        for x in table_x:
            for z in table_z:
                first = x == table_x[0] and z == table_z[0]
                for name in ["Table", "Pendant"]:
                    place(name, x, z, 0, first)
                for j in range(6):
                    a = j * tau / 6
                    place("Chair", x + 3.42 * sin(a), z + 3.42 * cos(a), pi + a, first and j == 0)
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active.region_3d
            view.view_location = (0, -0.5, 6)
            view.view_distance = 51
            view.view_rotation = Euler((1.069, 0, -0.294), "XYZ").to_quaternion()


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ink, teal_base, walnut, teak, maple = "1b1935", "391733", "35162a", "682b38", "b26a49"
    deep, enamel, jade, plaster = "132a42", "294363", "476079", "882341"
    brick, cherry, coral, blush = "69132e", "ac183f", "e1344a", "ff8163"
    facade()
    for vip in (False, True):
        if vip:
            deep, enamel, jade, plaster = "102536", "114449", "197268", "172340"
            brick, cherry, coral, blush = "380f32", "6a1233", "8d1942", "c84265"
            walnut, teak, maple = "17182c", "341c37", "9d623a"
        floor()
        lobby()
        table()
        chair()
    path = "public/cafe.bin"
    pack.save(models, interior_mesh, binary_path=path, blend_path="models/Cafe.blend", setup=assemble)
    # Keep the street asset small and fetch interiors only when visiting.
    with gzip.open(path, "rb") as f:
        header = json.loads(f.read(struct.unpack("<I", f.read(4))[0]))
        data = f.read()
    street = header.pop("Palace")
    assert street[2] == 0
    cut = min(v[2] for v in header.values())
    for v in header.values():
        v[2] -= cut
    for target, info, block in [
        ("public/palace.bin", {"Palace": street}, data[:cut]),
        (path, header, data[cut:]),
    ]:
        buf = json.dumps(info).encode()
        with open(target, "wb") as f:
            f.write(gzip.compress(struct.pack("<I", len(buf)) + buf + block, 7, mtime=0))
