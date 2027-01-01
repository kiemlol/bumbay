"""Fractured breakwater stone with pitched caps, erosion lines and wet feet."""

from math import sin, cos, tau
from random import Random
from mathutils import Vector
from kit import asset, detail, mesh
from flora import polar, GOLDEN

slate = ("263854", "3b516b", "54637e", "707c91", "9298a6", "b9b7ba", "d8cfbf")
gneiss = ("323b57", "4d536a", "625e77", "857a87", "9c9095", "c6b2ad", "eed6c1")


def stone(rng, p, size, palette, small=False):
    # Fracture a prismatic block along non-parallel planes. Split two
    # corners off and inset the upper courses, following a common dip.
    n = rng.randint(6, 9) if not small else 6
    phase = rng.random() * tau
    slope = rng.uniform(-0.26, 0.31)
    drift = rng.uniform(-0.25, 0.24)
    verts, faces, paint, outline = [], [], [], []
    for i in range(n):
        a = phase + (i + rng.uniform(-0.21, 0.21)) * tau / n
        k = rng.uniform(0.8, 1.14)
        outline.append(Vector((k * cos(a), rng.uniform(-0.11, 0.115), k * sin(a))))
    cut = rng.randrange(n)
    courses = (
        [(-0.49, 0.72), (0.15, 1), (0.76, 0.82), (1, 0.57)]
        if small
        else [
            (-0.52, 0.78),
            (0.12, 1.02),
            (0.34, 1.0),
            (0.4, 0.934),
            (0.69, 0.875),
            (0.93, 0.738),
            (1, 0.536),
        ]
    )
    tones = [1, 3, 5] if small else [0, 1, 2, 3, 4, 5]
    for j, (h, r) in enumerate(courses):
        for i, pt in enumerate(outline):
            scale = r + rng.uniform(-0.035, 0.035)
            if (i - cut) % n < 2:
                scale -= max(0, h - 0.21) * 0.41
            height = h + pt.y + h * (slope * pt.x + 0.089 * pt.z)
            x = scale * pt.x + drift * h
            z = scale * pt.z + 0.119 * h
            verts.append(Vector(p) + Vector((x, height, z)) * Vector(size))
            if j:
                l = (j - 1) * n
                a, b = l + i, l + (i + 1) % n
                color = min(6, tones[j - 1] + (1 if (i + cut) % 4 == 0 else 0))
                faces.append((a, b, b + n, a + n))
                paint.append(palette[color])
    l = len(verts) - n
    faces.extend([tuple(range(n)), tuple(range(l, l + n))])
    paint.extend([palette[0], palette[5]])
    mesh(paint, verts, faces)
    if small:
        return
    with detail():
        # Fine quartz veins cross successive side planes. Duplicate their
        # actual surface coordinates with a millimetre offset at the join.
        for i in [cut, cut + 1, cut + 2, cut + 4]:
            a = n * 3 + i % n
            b = n * 3 + (i + 1) % n
            normal = (verts[a] - Vector(p)).normalized() * 0.009
            t = 0.22 + 0.093 * (i - cut)
            v = [
                verts[a].lerp(verts[a + n], t) + normal,
                verts[b].lerp(verts[b + n], t + 0.093) + normal,
            ]
            mesh(
                palette[5],
                v + [v[1] + Vector((0, 0.012, 0)), v[0] + Vector((0, 0.032, 0))],
                [(0, 1, 2, 3)],
            )


def reefs():
    rng = Random(161)
    for key in ["Reef", "Outcrop"]:
        asset(key)
        if key == "Reef":
            stone(rng, (-0.49, -0.18, -0.16), (1.43, 1.87, 1.24), slate)
            stone(rng, (0.79, -0.14, 0.25), (0.926, 1.31, 1.06), gneiss)
            stone(rng, (-0.48, -0.16, 0.948), (1.04, 0.97, 0.83), slate)
        else:
            stone(rng, (0.1, -0.1, 0.34), (1.52, 2.11, 1.19), slate)
            stone(rng, (0.32, -0.1, -0.82), (1.28, 1.45, 0.77), slate)
            stone(rng, (-1, -0.12, 0.15), (0.82, 1.17, 0.91), gneiss)
        with detail():
            for i in range(7):
                r = rng.uniform(0.244, 0.536)
                stone(
                    rng,
                    polar((0, 0.12, 0), i * GOLDEN, 1.33),
                    (r, r * 1.24, r * 0.88),
                    slate if i % 2 else gneiss,
                    True,
                )
    asset("Pebbles")
    for i in range(6):
        r = 0.23 - i * 0.026
        stone(
            rng,
            polar((0, -0.013, 0), GOLDEN * i, 0.088 * i),
            (r, r * 0.566, r * 0.976),
            gneiss if i % 2 else slate,
            True,
        )
