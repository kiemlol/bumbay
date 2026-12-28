"""Vịnh Bông arcade. All dimensions are relative to the existing door threshold."""

import subprocess
import numpy as np
from kit import *
from festival import navy, gold, light, milk, brass, venues, star, casement
from sea_crests import koi, regatta
from letters import lettering

# Three independent circuits: perimeter tubes, chasing lamps and frosted white letters.
aqua, coral, lime, lemon, lilac, ice = "21f1ff", "ff3655", "8eff57", "ffbd26", "c87aff", "e1fbff"
ink, steel, white = "111a39", "293954", "fffaf4"
# Enamel, dark reveal, left and right light boxes, sign, marquee accent.
palettes = [
    ("9c254d", "351d4a", coral, aqua, "632354", lemon),
    ("039875", "083654", aqua, coral, "006b60", lime),
    ("7440ae", "321e5b", lilac, aqua, "4d2674", lemon),
    ("097eca", "0b335b", aqua, lemon, "075b9a", aqua),
    ("b43521", "3f2134", lemon, coral, "7b2435", lemon),
    ("178783", "222651", lime, lilac, "124459", lime),
    ("e34426", "20284d", aqua, coral, "bd3422", lemon),
    ("176eb1", "163456", aqua, lemon, "104478", aqua),
    ("d64277", "662745", lemon, lilac, "b02564", lemon),
]


def figures():
    """Make small, static sculptures. Decimate the posed skin before packing the building."""
    data = subprocess.check_output(["node", "models/town/exhibits.mjs"])
    pos = 0

    def take(n, dt):
        nonlocal pos
        a = np.frombuffer(data, dt, n, pos)
        pos += 4 * n
        return a

    for _ in range(18):
        n, ntri = map(int, take(2, "<u4"))
        pts, rgb, triangles = take(3 * n, "<f4"), take(4 * n, "<f4"), take(3 * ntri, "<u4")
        geo = bpy.data.meshes.new("Showpiece")
        geo.from_pydata(pts.reshape(-1, 3).tolist(), [], triangles.reshape(-1, 3).tolist())
        geo.update()
        color = geo.color_attributes.new(name="Paint", type="FLOAT_COLOR", domain="POINT")
        color.data.foreach_set("color", rgb)
        # Stitch duplicated corners along garment seams before decimation.
        bm = bmesh.new()
        bm.from_mesh(geo)
        bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.00008)
        bm.to_mesh(geo)
        bm.free()
        geo.update()
        ob = bpy.data.objects.new("Cast", geo)
        bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        mod = ob.modifiers.new("Cabinet scale", "DECIMATE")
        mod.ratio = 5650 / ntri
        bpy.ops.object.modifier_apply(modifier=mod.name)
        geo = ob.data
        points = [tuple(v.co) for v in geo.vertices]
        faces = [tuple(f.vertices) for f in geo.polygons]
        colors = np.empty(4 * len(points), np.float32)
        geo.color_attributes["Paint"].data.foreach_get("color_srgb", colors)
        mean = colors.reshape(-1, 4)[np.array(faces), :3].mean(axis=1)
        tints = [bytes(row).hex() for row in np.clip(np.rint(mean * 255), 0, 255).astype("uint8")]
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.meshes.remove(geo)
        yield points, faces, tints
    assert pos == len(data)


def sign(text, tint, edge):
    # The face is raised off its ivory border, leaving room for a drop shadow.
    box(ink, (0, 5.59, 0.31), (11.48, 2.14, 0.86), 0.38)
    box(edge, (0, 5.59, 0.713), (11.16, 1.99, 0.21), 0.102)
    box(tint, (0, 5.59, 0.788), (11.03, 1.86, 0.23), 0.11)
    # Slotted brass detail around the edge of the enamel letter bed.
    for sign_side in (-1, 1):
        for dash in range(4):
            box(gold, (sign_side * (4.24 - dash * 0.314), 4.865, 0.908), (0.249, 0.033, 0.024))
            box(gold, (sign_side * (4.24 - dash * 0.314), 6.311, 0.908), (0.249, 0.033, 0.024))
        for corner in (-1, 1):
            ell(light, (sign_side * 5.237, 5.59 + corner * 0.646, 0.914), (0.071, 0.071, 0.039), 7, 4)
    lettering(text)
    for s in (-1, 1):
        star(4.932 * s, 5.605, 0.942, 0.427)
        for j in range(2):
            box(
                edge,
                (s * (5.61 + j * 0.198), 5.55, 0.614),
                (0.135, 0.857 - 0.23 * j, 0.19),
                0.047,
                (0, 0, -0.28 * s),
            )
    for j in range(-15, 16):
        ell("fff197" if not j % 3 else edge, (j * 0.355, 4.504, 0.667), (0.062,) * 3, 6, 4)


def floodlights(x, hue):
    for d in [-0.55, 0.55]:
        post(steel, (x + d, 6.4, -0.872), (x + d, 7.32, -0.63), 0.066)
    with transform((x, 7.34, -0.63), (0.08, 0, 0.13 if x > 0 else -0.13)):
        box(ink, zero, (2.07, 1.012, 0.34), 0.133)
        box(hue, (0, -0.46, 0.134), (1.76, 0.045, 0.073))
        for j in range(4):
            for y in [-0.19, 0.2]:
                u = (j - 1.5) * 0.456
                post(steel, (u, y, 0.151), (u, y, 0.227), 0.188, n=10)
                ell(ice, (u, y, 0.221), (0.148, 0.148, 0.065), 8, 4)


def football(x, y, z, r):
    # Truncate an icosahedron and crown each leather panel individually.
    phi = (1 + sqrt(5)) / 2
    verts = [
        Vector(v).normalized()
        for a in (-1, 1)
        for b in (-phi, phi)
        for v in [(0, a, b), (a, b, 0), (b, 0, a)]
    ]
    panels = []
    for k, a in enumerate(verts):
        adj = [j for j, b in enumerate(verts) if 0.4 < a.dot(b) < 0.5]
        u = a.orthogonal().normalized()
        w = a.cross(u)
        adj.sort(key=lambda i: atan2(verts[i].dot(w), verts[i].dot(u)))
        panels.append([a * 2 + verts[j] for j in adj])
        for t, j in enumerate(adj):
            h = adj[t - 1]
            if min(j, h) > k:
                b, c = verts[j], verts[h]
                panels.append([2 * a + b, a + 2 * b, 2 * b + c, b + 2 * c, 2 * c + a, c + 2 * a])
    with transform((x, y, z), (0.18, 0.29, 0.266), (r,) * 3):
        ell(steel, zero, (0.969,) * 3, 24, 14)
        for polygon in panels:
            n = len(polygon)
            center = sum(polygon, Vector((0, 0, 0))).normalized()
            vertices = [v.normalized().lerp(center, 0.023).normalized() for v in polygon]
            if r < 1 and center.z < -0.55:
                continue
            pts = vertices + [v.lerp(center, 0.54).normalized() * 1.014 for v in vertices] + [center * 1.017]
            faces = [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)] + [
                (j + n, n + (j + 1) % n, 2 * n) for j in range(n)
            ]
            mesh(ink if n == 5 else white, pts, faces, True)


def flag(x, s):
    with transform((x, 6.52, -0.9), (0, 0, -s * 0.25)):
        post(gold, zero, (0, 2.527, 0), 0.052)
        ell(light, (0, 2.55, 0), (0.109,) * 3, 7, 5)
        for j in range(6):
            for k in range(4):

                def tip(t, h):
                    return (s * t * 0.319, 1.293 + h * 0.293 + 0.11 * cos(t * 0.97), 0.25 * sin(t * 0.97))

                mesh(
                    white if (k + j) % 2 else ink,
                    [tip(j, k), tip(j + 1, k), tip(j + 1, k + 1), tip(j, k + 1)],
                    [(0, 1, 2, 3)],
                )


def crest(i, edge):
    # Every skyline has a distinct silhouette, supported on an illuminated plinth.
    lathe(ink, (0, 6.41, -0.672), [(1.68, 0), (1.68, 0.21), (1.34, 0.48), (0, 0.48)], 24)
    ring(edge, (0, 6.78, -0.672), 1.485, 0.067, n=24)
    for s in [-1, 1]:
        if i in [0, 1, 6]:
            floodlights(4.507 * s, ice if i == 1 else edge)
        elif i != 3:
            for j in range(3):
                box(
                    edge if j == 0 else gold,
                    (s * (4.55 - 0.42 * j), 6.83 + j * 0.232, -0.467),
                    (0.24, 0.805 + j * 0.212, 0.322),
                    0.08,
                    (0, 0, -s * 0.53),
                )
        if i in [0, 1]:
            for j in range(2):
                box(
                    [gold, lemon][j],
                    (s * 2.014, 6.85 + 0.352 * j, -0.332),
                    (2.49, 0.234, 0.323),
                    0.077,
                    (0, 0, s * 0.32),
                )
            star(1.8 * s, 8.41, 0.05, 0.316)
    if i == 0:
        # A gold cup with curved handles and a five-point medallion.
        lathe(
            gold,
            (0, 6.79, -0.554),
            [
                (0, 0),
                (0.97, 0.01),
                (0.98, 0.16),
                (0.73, 0.275),
                (0.276, 0.36),
                (0.26, 0.61),
                (0.6, 0.725),
                (0.94, 1.05),
                (1.149, 1.64),
                (1.188, 2.16),
                (1.077, 2.156),
                (0.987, 1.69),
                (0.73, 1.24),
                (0, 0.911),
            ],
            28,
        )
        ring(lemon, (0, 8.915, -0.554), 1.153, 0.084, n=28)
        for s in [-1, 1]:
            tube(
                gold,
                [(s * (1.02 + 0.637 * sin(t * pi / 12)), 8.691 - 1.19 * t / 12, -0.573) for t in range(13)],
                0.112,
                8,
            )
        ring(brass, (0, 8.429, 0.543), 0.584, 0.062, "z", 24)
        post("92321a", (0, 8.429, 0.415), (0, 8.429, 0.58), 0.573, n=24)
        star(0, 8.413, 0.652, 0.469, white)
        ring(brass, (0, 7.132, -0.554), 0.552, 0.046, n=24)
        for j in range(18):
            a = tau * j / 18
            tube(
                lemon,
                [
                    (r * sin(a), h, -0.554 + r * cos(a))
                    for r, h in [(0.593, 7.504), (0.973, 7.885), (1.109, 8.211)]
                ],
                0.024,
                6,
            )
    elif i == 1:
        football(0, 8.046, -0.634, 1.39)
        star(0, 9.803, -0.64, 0.334)
    elif i == 2:
        for j in range(-2, 3):
            h = 3.14 - 0.655 * abs(j)
            with transform((0.597 * j, 6.543, -0.718), (0, 0, -0.421 * j)):
                lathe([aqua, lilac, coral][abs(j)], zero, [(0.23, 0), (0.57, h * 0.72), (0, h)], 6)
        # Brass-bound chest, key plate, stacked coins and faceted crystals.
        box("762f28", (0, 6.959, 0.289), (3.156, 0.978, 1.414), 0.113)
        for k in range(3):
            box("b25829", (0, 6.641 + 0.302 * k, 1.014), (3.044, 0.227, 0.048), 0.017)
        for s in [-1, 1]:
            box(gold, (s * 1.278, 6.966, 1.068), (0.173, 1.049, 0.1), 0.033)
            for y in [6.68, 7.27]:
                ell(milk, (s * 1.278, y, 1.141), (0.051,) * 3, 7, 4)
            star(s * 2.41, 8.654, -0.18, 0.343, lemon, 4)
        box(lemon, (0, 7.349, 1.061), (3.148, 0.13, 0.122), 0.027)
        box(gold, (0, 7.175, 1.163), (0.448, 0.57, 0.113), 0.061)
        post(ink, (0, 7.262, 1.202), (0, 7.262, 1.27), 0.089, n=13)
        box(ink, (0, 7.147, 1.246), (0.067, 0.155, 0.051))
        for k in range(11):
            ell(gold, ((k - 5) * 0.264, 7.48 + 0.057 * sin(k * 1.61), 0.785), (0.204, 0.092, 0.109), 9, 6)
    elif i == 3:
        regatta()
    elif i == 4:
        ell(steel, (0, 7.872, -0.49), (1.356,) * 3, 22, 13)
        post(gold, (0.49, 8.806, -0.49), (0.77, 9.215, -0.49), 0.351)
        tube(
            gold,
            [(0.77, 9.2, -0.49), (0.988, 9.519, -0.49), (1.364, 9.635, -0.49), (1.72, 9.4, -0.49)],
            0.088,
        )
        ring(brass, (0, 7.413, -0.49), 1.281, 0.069, n=28)
        ring(gold, (0, 7.413, -0.49), 1.337, 0.018, n=28)
        for j in range(12):
            a = tau * j / 12
            ell(gold, (1.343 * sin(a), 7.413, -0.49 + 1.343 * cos(a)), (0.052,) * 3, 7, 5)
        star(1.782, 9.406, -0.475, 0.564, coral, 8)
        for j in range(7):
            a = tau * j / 7
            with transform((1.782, 9.406, -0.462), (0, 0, a)):
                box(lemon, (0, 0.738, 0), (0.069, 0.315, 0.099), 0.034)
        for s in [-1, 1]:
            ell(ice, (s * 0.344, 7.964, 0.805), (0.114, 0.321, 0.068))
            for k in range(3):
                box(
                    lemon,
                    (s * (2.054 + k * 0.49), 6.976, -0.177),
                    (0.235, 0.807, 0.18),
                    0.038,
                    (0, 0, -s * 0.394),
                )
    elif i == 5:
        for s in [-1, 1]:
            post(steel, (s * 2.521, 6.4, -1.02), (s * 2.521, 8.216, -1.02), 0.533, n=16)
            for k in range(3):
                ring(lime, (s * 2.521, 6.93 + 0.488 * k, -1.02), 0.542, 0.072, n=16)
            for k in range(2):
                y = 7.156 + k * 0.488
                for j in range(-2, 3):
                    box(ice, (s * 2.521 + j * 0.163, y, -0.491), (0.057, 0.16, 0.038), 0.01)
            ring(brass, (s * 2.521, 8.197, -1.02), 0.548, 0.048, n=16)
            for j in range(3):
                r = 0.188 - j * 0.045
                ring(aqua, (s * (2.52 + 0.157 * sin(j * 2)), 8.575 + j * 0.431, -1.02), r, 0.027, "z", 12)
        post(ink, (0, 8.085, -1.44), (0, 8.085, 0.05), 1.58, n=28)
        ring(aqua, (0, 8.085, 0.053), 1.51, 0.057, "z", 32)
        for j in range(18):
            a = tau * j / 18
            ell(gold, (1.361 * cos(a), 8.085 + 1.361 * sin(a), 0.054), (0.045,) * 3, 6, 4)
        ring("46b265", (0, 8.085, 0.109), 0.719, 0.115, "z", 36)
        for j in range(3):
            with transform((0, 8.085, 0.22), (0, 0, j * tau / 3)):
                for side in (-1, 1):
                    verts, polygons = [], []
                    for k in range(17):
                        t = k / 16
                        a = (0.029 + 0.941 * t) * pi
                        # The two lips nearly meet over the cutout.
                        for h in (0, 1):
                            radius = 0.66 - h * (0.245 - 0.223 * t * t)
                            verts.append(
                                (
                                    side * radius * sin(a),
                                    0.619 - radius * cos(a) + 0.15 * h * (1 - t),
                                    0.064 * h,
                                )
                            )
                        if k:
                            polygons.append((2 * k - 2, 2 * k - 1, 2 * k + 1, 2 * k))
                    mesh(lime, verts, polygons, True)
        post(ink, (0, 8.085, 0.2), (0, 8.085, 0.336), 0.211, n=20)
        ring(ice, (0, 8.085, 0.337), 0.216, 0.041, "z", 20)
    elif i == 6:
        for s in [-1, 1]:
            flag(1.124 * s, s)
        ring(steel, (0, 7.9, -0.447), 1.004, 0.431, "z", 32, 10)
        for j in range(28):
            for s in [-1, 1]:
                with transform((0, 7.9, -0.447), (0, 0, j * tau / 28)):
                    box(ink, (0, 1.411, s * 0.173), (0.148, 0.067, 0.399), 0.028, (-s * 0.349, s * 0.451, 0))
        ring(gold, (0, 7.9, -0.065), 0.769, 0.11, "z", 24)
        post(ink, (0, 7.9, -0.862), (0, 7.9, -0.074), 0.841, n=22)
        for j in range(5):
            with transform((0, 7.9, 0.011), (0, 0, j * tau / 5)):
                box(gold, (0, 0.437, 0), (0.162, 0.718, 0.19), 0.04)
        ell(coral, (0, 7.9, 0.062), (0.296,) * 3)
        for j in range(5):
            a = tau * j / 5
            ell(ice, (0.189 * sin(a), 7.9 + 0.189 * cos(a), 0.293), (0.043,) * 3, 7, 4)
        star(0, 9.738, -0.45, 0.33)
    elif i == 7:
        koi()
    else:
        for j in range(2):
            r = 2.442 - 1.044 * j
            y = 6.572 + 1.024 * j
            post("ed7992", (0, y, -1.674), (0, y + 1.032, -1.674), r, n=28)
            ring(milk, (0, y + 0.918, -1.674), r, 0.144, n=28)
            ring(milk, (0, y + 0.257, -1.674), r, 0.055, n=28)
            for k in range(18):
                a = tau * k / 18
                ell(milk, (r * sin(a), y + 0.447, r * cos(a) - 1.674), (0.066,) * 3, 6, 4)
                ell(
                    milk,
                    (r * sin(a), y + 0.783, r * cos(a) - 1.674),
                    (0.342, 0.298 + 0.102 * (k % 2), 0.261),
                    7,
                    4,
                )
                if not k % 3:
                    ell(coral, (r * 0.84 * sin(a), y + 1.16, r * 0.84 * cos(a) - 1.674), (0.23,) * 3, 8, 5)
        ell("ed2146", (0, 9.07, -1.62), (0.656,) * 3)
        tube(lime, [(0, 9.59, -1.621), (0.214, 9.931, -1.74), (0.615, 10.126, -1.84)], 0.076)


def prop(i, side):
    # Local axes at the soles. Each pair shares a sport, not the same equipment.
    s = -side
    if i == 0:
        for d in [-1, 1]:
            with transform((d * 0.632, 1.402, 0.85), (-0.21, d * -0.25, d * 0.14)):
                lathe(
                    ink,
                    zero,
                    [
                        (0, -0.468),
                        (0.263, -0.443),
                        (0.25, -0.204),
                        (0.338, -0.165),
                        (0.29, 0.041),
                        (0, 0.053),
                    ],
                    12,
                )
                ring(milk, (0, -0.313, 0), 0.264, 0.045, n=12)
                ell(coral if s > 0 else "236eff", (0, 0.083, 0.124), (0.438, 0.484, 0.4))
                ell(coral if s > 0 else "236eff", (-d * 0.31, -0.03, 0.291), (0.169, 0.258, 0.173))
    elif i == 1:
        football(s * 0.654, 0.437, 0.637, 0.426)
    elif i == 2:
        for j in range(3):
            with transform((s * (0.726 + 0.26 * j), 0.026, 0.708), (0, 0, -s * j * 0.275)):
                lathe(
                    [aqua, coral, lemon][j],
                    zero,
                    [(0.131, 0), (0.223, 0.548 - 0.06 * j), (0, 0.833 - 0.07 * j)],
                    6,
                )
        ell(gold, (-s * 0.934, 0.84, 0.511), (0.116, 0.22, 0.116))
        post(brass, (-s * 0.944, 0.76, 0.569), (-s * 1.15, 1.792, 0.761), 0.054)
        post(steel, (-s * 1.351, 1.814, 0.761), (-s * 0.816, 1.714, 0.761), 0.113)
    elif i == 3:
        with transform((-s * 1.036, 1.168, 0.083), (0, 0, s * 0.207)):
            lathe(
                lemon,
                zero,
                [(0, -1.12), (0.233, -1.05), (0.399, -0.418), (0.408, 0.515), (0.341, 0.9), (0, 1.323)],
                12,
            )
            for y in [0.488, 0.668]:
                ring(coral, (0, y, 0), 0.414 - 0.143 * (y - 0.5), 0.055, n=12)
            star(0, -0.063, 0.407, 0.215, ink)
    elif i == 4:
        ell(ink, (0, 1.171, 0.94), (0.562,) * 3, 14, 9)
        ring(gold, (0, 1.703, 0.94), 0.169, 0.061, n=10)
        tube(brass, [(0, 1.711, 0.94), (0.125, 1.989, 1), (0.316, 1.984, 1.12)], 0.043)
        star(0.393, 1.984, 1.135, 0.23, coral, 7)
        for d in [-1, 1]:
            ell(ice, (d * 0.153, 1.235, 1.456), (0.051, 0.117, 0.057), 7, 4)
    elif i == 5:
        with transform((-s * 0.812, 0.493, 0.631), (0, 0, -0.17 * s)):
            lathe(
                lime if s > 0 else lilac,
                zero,
                [(0, -0.474), (0.38, -0.411), (0.37, -0.269), (0.142, 0.198), (0.131, 0.463)],
                14,
            )
            ring(ice, (0, 0.459, 0), 0.151, 0.051, n=14)
            for a in [0, pi / 2]:
                box(white, (0, -0.182, 0.344), (0.324, 0.103, 0.04), 0.026, (0, 0, a))
    elif i == 6:
        with transform((0, 0.1, 0.792), (0, s * 0.189, 0)):
            for d in [-1, 1]:
                post(ink, (d * 0.569, 0.339, 0), (d * 0.961, 0.339, 0), 0.337, n=16)
                post(steel, (d * 0.589, 0.339, 0.035), (d * 0.589, 0.339, -0.542), 0.078)
                box(gold, (d * 0.54, 1.246, 0.064), (0.206, 0.197, 0.28), 0.065)
                post(steel, (d * 0.551, 0.409, 0), (d * 0.551, 1.308, 0.001), 0.067)
            box(ink, (0, 0.312, 0.028), (1.363, 0.296, 0.774), 0.123)
            box(coral if s > 0 else aqua, (0, 0.519, 0.096), (1.41, 0.296, 0.697), 0.094)
            box(ink, (0, 0.222, 0.533), (2.097, 0.144, 0.316), 0.052)
            box(lemon, (0, 0.304, 0.644), (1.567, 0.05, 0.138))
            for j in range(-3, 4):
                box(ink if j % 2 else white, (j * 0.163, 0.557, 0.446), (0.161, 0.149, 0.025))
            ring(ink, (0, 0.912, -0.03), 0.337, 0.071, "z", 16)
    elif i == 7:
        rod = [(s * (1.089 + 0.089 * sin(a * pi / 8)), 0.746 + 0.316 * a, 0.841) for a in range(9)]
        tube(gold, rod, 0.042)
        for j in [1, 4, 7]:
            ring(lemon, rod[j], 0.067, 0.013, "z", 9)
        post(steel, (s * 0.884, 1.083, 0.82), (s * 1.19, 1.087, 0.82), 0.133)
        lathe(steel, (-s * 0.773, 0, 0.566), [(0.312, 0), (0.383, 0.573), (0.36, 0.612), (0, 0.553)], 14)
        ring(gold, (-s * 0.773, 0.565, 0.566), 0.39, 0.041, n=16)
        for j in [-1, 1]:
            ell(aqua, (-s * 0.755 + j * 0.102, 0.583, 0.579), (0.12, 0.243, 0.12), 9, 4, (0, 0, -j * 0.49))
    else:
        with transform((-s * 0.825, 0, 0.645)):
            lathe(gold, zero, [(0.25, 0), (0.38, 0.436), (0.39, 0.52), (0, 0.52)], 12)
            for j in range(3):
                ell(milk, (0, 0.52 + 0.133 * j, 0), (0.424 - j * 0.079, 0.147, 0.424 - j * 0.079), 10, 5)
            ell(coral, (0, 0.984, 0), (0.147,) * 3, 9, 6)


def showcase(i, s, bright, statue):
    x = s * 3.727
    with transform((x, 0, 0)):
        box(ink, (0, 2.267, -2.984), (3.548, 4.526, 2.082), 0.066)
        box(steel, (0, 2.45, -1.886), (3.169, 3.9, 0.156), 0.054)
        # Lit cyclorama, team stripes and halftone stars behind the exhibit.
        for j in range(-4, 5):
            box(
                bright if j % 3 == 0 else ink,
                (j * 0.363, 2.557, -1.77),
                (0.064 if j % 3 == 0 else 0.255, 3.47, 0.044),
            )
        for dx in [-1, 1]:
            box(ink, (dx * 1.49, 2.255, -0.933), (0.134, 4.41, 1.976))
            for t in [-0.31, -0.972, -1.529]:
                box(bright, (dx * 1.408, 2.401, t), (0.04, 3.674, 0.065))
            for h in [1.81, 2.694, 3.585]:
                star(1.153 * dx, h, -1.666, 0.136)
        for h, c, w, d in [
            (0.092, ink, 0.173, 2.463),
            (0.225, bright, 0.075, 2.452),
            (0.348, steel, 0.189, 2.451),
            (4.292, ink, 0.342, 2.466),
        ]:
            box(c, (0, h, -0.791), (3.57, w, d), 0.031)
        box(ice, (0, 4.112, -0.611), (2.708, 0.051, 1.358))
        box(bright, (0, 4.202, 0.44), (3.025, 0.079, 0.063))
        # Inset oval turntable. The lip lies behind the threshold like the plinth collision.
        with transform((0, 0.432, -0.714), scale=(1, 1, 0.79)):
            lathe(
                ink,
                zero,
                [(0, 0), (1.197, 0), (1.397, 0.078), (1.392, 0.202), (1.271, 0.237), (0, 0.237)],
                24,
            )
            ring(bright, (0, 0.168, 0), 1.369, 0.044, n=24)
            ring(gold, (0, 0.235, 0), 1.184, 0.029, n=24)
        if i == 1:
            for j in range(-4, 5):
                box(milk, (j * 0.306, 2.47, -1.374), (0.026, 3.17, 0.024))
                box(milk, (0, 2.47 + j * 0.365, -1.375), (2.57, 0.026, 0.024))
        elif i == 6:
            for j in range(9):
                for k in range(2):
                    box(
                        milk if (j + k) % 2 else ink,
                        ((j - 4) * 0.294, 3.55 + 0.293 * k, -1.44),
                        (0.295, 0.294, 0.062),
                    )
        # The map LOD looks down on closed roofs. Keep props in the street meshes.
        with detail(), transform((0, 0.676, -0.676), (0, -s * 0.19, 0)):
            pts, faces, paint = statue
            scale = min(0.811, 3.197 / max(v[1] for v in pts))
            with transform(scale=(scale,) * 3):
                mesh(paint, pts, faces, True)
            prop(i, s)


def hall(i, figures):
    name, text, *_ = venues[i]
    c, trim, left, right, signage, edge = palettes[i]
    asset(name)
    # Lobby behind the double doors, skirting, frames and ceiling.
    box(trim, (0, 3, -5.99), (11, 6, 4), 0.084)
    box(ink, (0, 2.217, -3.94), (4.16, 4.463, 0.18))
    box(navy, (0, 0.015, -2), (4.38, 0.038, 4.17))
    box(c, (0, 5.311, -2), (11.06, 1.932, 4), 0.086)
    box(trim, (0, 6.167, -4), (11.56, 0.263, 8.566), 0.11)
    box(edge, (0, 6.326, -4), (11.5, 0.061, 8.466), 0.019)
    box(steel, (0, 6.452, -4), (11.623, 0.219, 8.608), 0.104)
    # Ribbed roof and a second tier of enamel on the parapet.
    box(trim, (0, 6.61, -4), (10.82, 0.189, 7.578), 0.082)
    with detail():
        for k in range(-7, 8):
            box(steel, (k * 0.706, 6.723, -4.15), (0.087, 0.097, 6.973), 0.03)
    for s, bright in [(-1, left), (1, right)]:
        box(c, (s * 5.313, 2.162, -2.008), (0.39, 4.324, 4.227), 0.059)
        for k in range(2):
            with transform((s * 5.512, 2.53, -2.18 - 3.873 * k), (0, s * pi / 2, 0)):
                casement(0, 0, 0, trim, 2.074)
        with transform((s * 2.661, 2.559, -8.028), (0, pi, 0)):
            casement(0, 0, 0, trim, 2.62)
        for y, hue in [(0.245, trim), (0.61, bright), (4.387, gold), (5.803, c)]:
            box(hue, (s * 5.505, y, -4.025), (0.166, 0.117, 8.165), 0.037)
        with detail():
            for k in range(4):
                z = -0.775 - k * 0.941
                box(steel, (s * 2.014, 2.218, z), (0.24, 4.413, 0.168))
                box(edge, (s * 1.876, 2.212, z), (0.078, 4.31, 0.079))
                box(edge, (0, 4.326, z), (3.754, 0.093, 0.079))
        showcase(i, s, bright, next(figures))
        # Inlaid metal corner posts with three-dimensional star studs.
        for u in [2.123, 5.421]:
            box(ink, (s * u, 2.257, 0.064), (0.402, 4.532, 0.718), 0.116)
            box(c, (s * u, 2.282, 0.402), (0.314, 4.165, 0.107), 0.051)
            box(bright, (s * (u - 0.115), 2.281, 0.462), (0.05, 4.04, 0.038))
            for y in [0.23, 4.222]:
                box(gold, (s * u, y, 0.123), (0.453, 0.094, 0.749), 0.028)
            for y in [1.437, 2.256, 3.075]:
                if u > 4:
                    star(s * u, y, 0.474, 0.166)
                else:
                    box(edge, (s * u, y, 0.465), (0.295, 0.114, 0.124), 0.037, (0, 0, s * 0.553))
        box(gold, (s * 1.91, 2.146, 0.133), (0.074, 4.281, 0.459))
    # The carpet and runway are flush with the path to keep the physics flat.
    box(ink, (0, 0.022, 1.917), (3.802, 0.037, 3.886))
    box(c, (0, 0.045, 1.917), (3.567, 0.022, 3.677))
    for s in [-1, 1]:
        for x, hue in [(1.545, trim), (1.682, edge)]:
            box(hue, (s * x, 0.062, 1.974), (0.064, 0.009, 3.61))
        for j in range(2):
            box(edge, (s * 0.33, 0.063, 1.641 + j * 0.725), (0.774, 0.013, 0.218), 0, (0, -s * 0.455, 0))
    box(ink, (0, 4.339, 0.032), (4.136, 0.274, 0.926), 0.071)
    for j in range(-4, 5):
        ell([left, edge, right][(j + 4) // 3], (j * 0.392, 4.317, 0.514), (0.087, 0.089, 0.051), 8, 4)
    sign(text, signage, edge)
    crest(i, edge)


def build():
    statues = figures()
    for i in range(len(venues)):
        hall(i, statues)
