"""La Bàn • pavilion, promenade garden, pennants and regatta arch.
Editable in Blender with the same +Y up frame as the bay survey. npm run models:marina
"""

import os, sys, bpy
from math import sin, cos, pi, tau
from random import Random

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, pack, flora, pier
from kit import asset, box, detail, ell, lathe, mesh, post, ring, transform, tube, zero, label
from festival import star, navy, gold, brass, milk, light, deep

blue, cobalt, chalk, coral = "2259a0", "123669", "fff6df", "ec4856"


def band(color, y, r, h, n=24):
    lathe(
        color,
        zero,
        [(0, y), (r - 0.02, y), (r, y + 0.018), (r, y + h - 0.018), (r - 0.02, y + h), (0, y + h)],
        n,
    )


def anchor():
    # Curved shanks, flukes, stock and eye. Sits proud of the enamel on both sides.
    ring(chalk, (0, 0.51, 0), 0.134, 0.043, "z", 14, 5)
    post(chalk, (0, 0.39, 0), (0, -0.58, 0), 0.054, 0.079, 7)
    post(chalk, (-0.31, 0.21, 0), (0.31, 0.21, 0), 0.046, n=7)
    for s in [-1, 1]:
        tube(
            chalk,
            [(s * 0.54 * sin(i * 0.19), -0.55 + 0.42 * (1 - cos(i * 0.19)), 0) for i in range(8)],
            0.062,
            6,
        )
        post(chalk, (s * 0.53, -0.28, 0), (s * 0.55, -0.04, 0), 0.145, 0, 5)


def pennant():
    asset("Ensign")
    lathe(
        navy,
        zero,
        [(0, 0), (0.32, 0), (0.32, 0.24), (0.21, 0.36), (0.15, 0.85), (0.082, 1), (0.068, 6.42), (0, 6.42)],
        12,
    )
    for y, r in [(0.22, 0.32), (0.89, 0.18), (5.96, 0.13), (6.38, 0.12)]:
        band(gold, y, r, 0.09, 12)
    ell(gold, (0, 6.61, 0), (0.208, 0.236, 0.208), 10, 6)
    post(brass, (-1.19, 6.1, 0), (1.19, 6.1, 0), 0.071)
    for s in [-1, 1]:
        ell(gold, (s * 1.21, 6.1, 0), (0.127,) * 3, 8, 4)
        box(gold, (0.68 * s, 5.92, 0.102), (0.18, 0.42, 0.117), 0.042)
        with transform((0, 4.8, s * 0.247), (0, pi if s < 0 else 0, 0)):
            anchor()
    # A scalloped, woven swallowtail with a narrow, contrasting selvedge.
    rows = [0, 0.036, 0.94, 0.979, 1]
    verts, faces, tints = [], [], []
    for i in range(17):
        u = i / 8 - 1
        for t in rows:
            verts.append(
                (
                    u * 0.96,
                    5.83 - (2.37 + 0.35 * abs(u)) * t,
                    0.15 + 0.061 * sin(u * 5 + 2 * t) * (0.38 + t * 0.6),
                )
            )
        if not i:
            continue
        for j in range(4):
            k = i * 5 + j
            faces.append((k - 5, k, k + 1, k - 4))
            tints.append(gold if j in (0, 2) or i in (1, 16) else blue if j == 1 else navy)
    # Closed textile with separate normals on front and back.
    n = len(verts)
    mesh(
        tints * 2 + [navy] * 40,
        verts + [(x, y, -z) for x, y, z in verts],
        faces
        + [tuple(i + n for i in f[::-1]) for f in faces]
        + [(i, i + 5, i + 5 + n, i + n) for i in range(0, 80, 5) for i in (i, i + 4)]
        + [(i, i + 1, i + 1 + n, i + n) for i in [0, 1, 2, 3, 80, 81, 82, 83]],
        True,
    )


def bed():
    # Circular stone coping. Local origin is on the centre line of the flower bed.
    asset("Garland")

    def position(u, h, t):
        a = u / 12.9
        return ((12.9 + t) * sin(a), h, (12.9 + t) * cos(a) - 12.9)

    def course(c, y, h, w):
        path = [
            (-w + 0.09, y),
            (-w, y + 0.05),
            (-w, y + h - 0.04),
            (-w + 0.06, y + h),
            (w - 0.06, y + h),
            (w, y + h - 0.04),
            (w, y + 0.05),
            (w - 0.09, y),
        ]
        kit._surface(
            c, [[position(u, h, t) for t, h in path] for u in [i / 3 for i in range(-9, 10)]], caps=True
        )

    course("ad7759", 0, 0.21, 1.02)
    course(milk, 0.16, 0.47, 0.94)
    course(gold, 0.32, 0.107, 0.962)
    course("ffe9c3", 0.58, 0.195, 1.06)
    course("684139", 0.764, 0.1, 0.85)
    rnd = Random(7262)
    for i in range(19):
        u = (i // 2 - 4.5) * 0.6
        t = (i % 2 - 0.5) * 0.84
        base = position(u, 0.91, t)
        surf = flora.crown(
            rnd, base, (0.66, rnd.uniform(0.36, 0.56), 0.56), ("0b6457", "1d8d55", "71b544", "aaca5c"), 7, 4
        )
        for j in range(4):
            a = j * pi / 2 + rnd.uniform(-0.36, 0.36)
            p = surf(a, rnd.uniform(0.67, 1.34))
            flora.flower(
                p,
                a,
                rnd.uniform(0.173, 0.254),
                rnd.choice(["f54775", "ff94bd", "ffeff2", "ffcb74"]),
                None,
                0.44,
            )
            with detail():
                ell("ffe475", (p[0], p[1] + 0.047, p[2]), (0.076, 0.066, 0.078), 6, 4)
                flora.leaf(surf(a + 0.51, 0.36), a, 0.29, 0.25, 0.067, "cde860", "6ab448", 0.083)


def colonnade():
    asset("Rotunda")
    # Open floor at street grade. A ribbed double shell, shadowed soffit and fluted columns.
    for i in range(8):
        with transform(rot=(0, tau * (i + 0.5) / 8, 0)):
            with transform((0, 0, 4.44)):
                for y, r, h, c in [
                    (0, 0.58, 0.22, "bf9066"),
                    (0.2, 0.54, 0.19, milk),
                    (0.41, 0.44, 0.14, gold),
                    (4.48, 0.41, 0.12, brass),
                    (4.61, 0.52, 0.23, milk),
                    (4.79, 0.58, 0.23, gold),
                ]:
                    band(c, y, r, h, 12)
                lathe(
                    chalk,
                    zero,
                    [(0.43, 0.45), (0.43, 0.8), (0.36, 1.04), (0.302, 4.21), (0.4, 4.39), (0.4, 4.57)],
                    16,
                )
                with detail():
                    for j in range(10):
                        a = j * tau / 10
                        post(
                            "eed4aa",
                            (0.353 * sin(a), 1.03, 0.353 * cos(a)),
                            (0.30 * sin(a), 4.23, 0.30 * cos(a)),
                            0.024,
                            n=5,
                        )
            star(0, 5.39, 5.037, 0.265)
    for y, r, h, c in [
        (4.94, 5.01, 0.2, brass),
        (5.09, 5, 0.55, milk),
        (5.59, 5.22, 0.12, light),
        (5.71, 5.43, 0.22, gold),
        (5.91, 5.38, 0.14, navy),
    ]:
        band(c, y, r, h, 48)
    profile = [(5.35 * cos(i * pi / 32), 5.99 + 2.84 * sin(i * pi / 32)) for i in range(17)]
    lathe(blue, zero, profile, 64)
    for i in range(16):
        with transform(rot=(0, i * pi / 8, 0)):
            tube("79b3cb", [(0, y, r) for r, y in profile], 0.054, 6)
            with detail():
                for j in [-1, 1]:
                    ell(light, (j * 0.52, 4.955, 4.89), (0.108, 0.14, 0.096), 8, 4)
    for y, r, h, c in [(8.82, 1, 0.12, gold), (8.94, 0.74, 0.25, navy), (9.19, 0.6, 0.12, brass)]:
        band(c, y, r, h)
    ell(gold, (0, 9.53, 0), (0.389, 0.491, 0.389))
    post(brass, (0, 9.8, 0), (0, 10.56, 0), 0.134, 0.022)
    # Frosted pendant, suspended from a coffered ceiling.
    for r in [1, 2.35, 4.19]:
        ring(gold, (0, 4.935, 0), r, 0.061, n=36)
    post(brass, (0, 4.96, 0), (0, 4.06, 0), 0.09)
    lathe(light, zero, [(0, 3.41), (0.45, 3.63), (0.52, 4.02), (0.21, 4.31), (0, 4.35)], 12)
    ring(brass, (0, 3.88, 0), 0.53, 0.064, n=12)


def regatta():
    asset("Regatta")
    for s in [-1, 1]:
        with transform((s * 5.9, 0, 0)):
            for y, w, h, c in [
                (0, 2, 0.33, brass),
                (0.3, 1.8, 0.7, milk),
                (0.96, 1.88, 0.17, gold),
                (1.1, 1.42, 4.76, chalk),
                (5.8, 1.71, 0.32, gold),
                (6.1, 1.86, 0.24, navy),
            ]:
                box(c, (0, y + h / 2, 0), (w, h, w), 0.09)
            for j in [-1, 1]:
                box(cobalt, (0, 3.48, 0.7 * j), (0.98, 4.25, 0.14), 0.047)
                box(light, (0, 3.48, 0.78 * j), (0.16, 3.55, 0.069), 0.029)
                star(0, 5.06, 0.843 * j, 0.354)
            lathe(light, zero, [(0, 6.32), (0.43, 6.37), (0.53, 7.27), (0.39, 7.44), (0, 7.46)], 8)
            lathe(blue, zero, [(0, 7.34), (0.75, 7.34), (0.75, 7.48), (0.34, 7.72), (0, 8.08)], 8)
            ell(gold, (0, 8.04, 0), (0.164, 0.24, 0.164))
            for i in range(8):
                a = i * tau / 8
                post(
                    brass,
                    (0.43 * sin(a), 6.36, 0.43 * cos(a)),
                    (0.55 * sin(a), 7.37, 0.55 * cos(a)),
                    0.048,
                    n=5,
                )

    def arch(x):
        return 7.48 - 2.65 * (x / 5.86) ** 2

    # Extruded vault with a continuous rolled rim and two rows of festoon bulbs.
    for w, h, y, c in [(0.67, 1.16, 0, gold), (0.71, 0.92, 0.02, cobalt), (0.745, 0.12, -0.42, brass)]:
        kit._surface(
            c,
            [
                [(x, arch(x) + y + b, z) for b, z in [(-h / 2, w), (h / 2, w), (h / 2, -w), (-h / 2, -w)]]
                for x in [i * 0.237 for i in range(-24, 25)]
            ],
            caps=True,
        )
    for j in [-1, 1]:
        with transform(rot=(0, pi if j < 0 else 0, 0)):
            for i in range(-13, 14):
                x = i * 0.404
                ell(light, (x, arch(x) - 0.334, 0.728), (0.082,) * 3, 7, 4)
            for s in [-1, 1]:
                for i in range(5):
                    x = s * (3.21 + i * 0.438)
                    star(x, arch(x) + 0.075, 0.75, 0.206, light if i % 2 else gold, 4)
            box(brass, (0, 7.39, 0.79), (6.42, 1.68, 0.26), 0.119)
            box(navy, (0, 7.4, 0.91), (6.23, 1.48, 0.21), 0.101)
            label("fff197", "VỊNH BÔNG", (0, 7.44, 1.059), 0.682, 0.108)
            post(cobalt, (0, 8.92, 0.36), (0, 8.92, 0.76), 1.12, n=28)
            ring(gold, (0, 8.92, 0.78), 1.11, 0.096, "z", 32)
            star(0, 8.92, 0.79, 0.99, gold, 8)
            with detail():
                for i in range(12):
                    a = tau * i / 12
                    ell(light, (0.978 * sin(a), 8.92 + 0.978 * cos(a), 0.807), (0.049,) * 3, 6, 4)
    post(navy, (0, 8.92, -0.38), (0, 8.92, 0.38), 1.11, n=28)


def canopy(name, c, tile):
    # The new sea side of each arcade meets its existing raised parapet.
    # Hipped standing-seam sheets, lantern dormer and fanlight over the casements.
    asset(name)
    y = 6.861
    box(brass, (0, 6.704, 5.07), (11.49, 0.316, 6.54), 0.08)
    box(gold, (0, 6.793, 5.07), (11.64, 0.116, 6.69), 0.048)
    peak = 8.34
    for s in [-1, 1]:
        with transform((0, 0, 5.07), rot=(0, pi if s == 1 else 0, 0)):
            a = (-5.82, y, 3.34)
            b = (5.82, y, 3.34)
            d = (2.48, peak, 0)
            e = (-2.48, peak, 0)
            mesh([c, tile], [a, b, d, e, (5.82, y, -3.34)], [(0, 1, 2, 3), (1, 4, 2)])
            post(gold, b, d, 0.071, n=6)
            post(gold, a, b, 0.061, n=6)
            with detail():
                for k in range(-8, 9):
                    x = k * 0.657
                    h = min(1, (5.82 - abs(x)) / 3.34)
                    post(tile, (x, y, 3.34), (x, y + h * (peak - y), 3.34 * (1 - h)), 0.037, n=5)
                for k in range(-4, 5):
                    x = k * 0.657
                    h = 1 - abs(x) / 3.34
                    post(c, (5.82, y, x), (5.82 - 3.34 * h, y + h * (peak - y), x), 0.037, n=5)
            ell(gold, (2.48, peak, 0), (0.14, 0.164, 0.14), 8, 5)
            post(brass, (2.48, peak, 0), (2.48, peak + 0.54, 0), 0.094, 0.017, n=8)
        box(c, (s * 5.13, 3, 8), (0.38, 6, 0.25), 0.036)
        for h in [0.34, 4.39, 5.76]:
            box(gold, (s * 5.13, h, 8.04), (0.526, 0.145, 0.317), 0.044)
        with detail():
            for k in range(-3, 4):
                x = s * 2.66 + k * 0.42
                box(milk if k % 2 else c, (x, 4.092, 8.31), (0.422, 0.099, 0.779), 0.024, (0.35, 0, 0))
                box(milk if k % 2 else c, (x, 3.88, 8.645), (0.422, 0.223, 0.07), 0.028)
    post(gold, (-2.58, peak, 5.07), (2.58, peak, 5.07), 0.115, n=8)
    box(gold, (0, 5.339, 8.043), (10.29, 0.073, 0.095))
    ring(gold, (0, 5.339, 8.125), 0.602, 0.077, "z", 20)
    post(navy, (0, 5.339, 8), (0, 5.339, 8.138), 0.586, n=20)
    star(0, 5.339, 8.158, 0.511, light, 8)
    # Projecting glazed dormer with a peak pitched to shed water.
    box(c, (0, 7.312, 7.513), (2.377, 1.044, 1.45), 0.042)
    box(light, (0, 7.37, 8.242), (2.002, 0.679, 0.078), 0.02)
    mesh(c, [(-1.19, 7.8, 8.23), (1.19, 7.8, 8.23), (0, 8.405, 8.23)], [(0, 1, 2)])
    for s in [-1, 1]:
        box(tile, (s * 0.636, 8.09, 7.503), (1.468, 0.16, 1.821), 0.046, (0, 0, -s * 0.461))
        post(gold, (0, 8.43, 8.424), (s * 1.32, 7.773, 8.424), 0.079, n=6)
    for x in [-1, -0.34, 0.34, 1]:
        box(brass, (x, 7.37, 8.304), (0.082, 0.758, 0.076))
    box(gold, (0, 6.993, 8.276), (2.437, 0.12, 0.223), 0.043)


bpy.ops.wm.read_factory_settings(use_empty=True)
flora.palm()
flora.broadleaf(True)
flora.hedge()
pier.fixtures()
pennant()
bed()
colonnade()
regatta()
canopy("IndigoRoof", "27457b", "4775a9")
canopy("LagoonRoof", "176171", "31919b")
canopy("RoseRoof", "783453", "b95764")
keep = [
    "IndigoRoof",
    "LagoonRoof",
    "RoseRoof",
    "Palm",
    "Blossom",
    "Hedge",
    "Terrace",
    "Parasol",
    "Ensign",
    "Garland",
    "Rotunda",
    "Regatta",
]
pack.save(
    {name: kit.models[name] for name in keep},
    kit.construct,
    binary_path="public/marina.bin",
    blend_path="models/La-Ban.blend",
    include=keep,
)
