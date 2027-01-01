"""Garden of the compass bay. Local Y up, dimensions in metres."""

from contextlib import nullcontext
from math import sin, cos, tau, pi, asin
from random import Random
from mathutils import Vector
from kit import asset, detail, mesh, post, ell, lathe, zero
from flora import GOLDEN, branch, loft, polar

up = Vector((0, 1, 0))
bark = ("65363b", "864c42", "aa6448")
jade = ("137659", "259058", "48ac55", "7cc453", "abd456")
rose = ("b52c62", "e04a79", "fb79a1", "ffabc2", "ffd8d5")
peach = ("ca3153", "eb535d", "ff8a76", "ffc393", "ffecd3")


def radial(a):
    return Vector((cos(a), 0, sin(a)))


def blade(p, a, reach, lift, w, sag, dark, light):
    """A curled leaf folded up along its midrib, with a falling tip."""
    d, s = radial(a), radial(a + pi / 2) * w
    m = Vector(p) + d * (reach * 0.44) + up * (lift * 0.63 + sag * 0.7)
    e = Vector(p) + d * reach + up * (lift - sag)
    f = m + up * (w * 0.31)
    mesh(
        [dark, light, dark, light],
        [p, f - s, m, f + s, e],
        [(0, 1, 2), (0, 2, 3), (1, 4, 2), (2, 4, 3)],
        True,
    )


def palm():
    asset("Palm")
    rng = Random(1809)

    # The trunk leans out from the root ball and rights itself at the crown.
    def stem(t):
        return Vector((0.71 * sin(t * 2.04) - 0.26 * t, 5.84 * t, 0.52 * t * t))

    rows, rings = [], 18
    for i in range(rings):
        for v, flare in [(0, 0.01), (0.74, 0.056), (0.94, 0.052), (1, 0.01)]:
            if i and not v:
                continue
            u = (i + v) / rings
            p = stem(u)
            r = 0.23 + 0.28 * (1 - u) ** 7 + 0.035 * sin(8 * u) + flare
            rows.append(
                [
                    p
                    + radial(j * tau / 11) * (r + 0.016 * sin(j + u * 38))
                    + up * (0.033 * sin(j * tau / 11 + i * 0.22))
                    for j in range(11)
                ]
            )
    loft(rows, lambda i, j: ("a7684a", "c18a5b", "80483a")[i % 3])
    head = stem(1)
    # Two tiers of arched pinnae and a raised, lighter heart.
    for i in range(15):
        a = i * GOLDEN
        tier = i // 6
        reach = (3.24, 2.92, 2.17)[tier] * rng.uniform(0.91, 1.14)
        rise = (0.67, 1.46, 1.94)[tier]
        sag = (2.09, 1.28, 0.61)[tier] * rng.uniform(0.79, 1.14)
        bend = rng.uniform(-0.45, 0.45)
        side = radial(a + pi / 2)

        def spine(t):
            return (
                head
                + radial(a) * reach * t
                + side * bend * t * t
                + up * (rise * sin(t * 2.26) - sag * t**2.37 + 0.09 * tier)
            )

        branch(
            [spine(j / 10) for j in range(11)],
            [0.077 - 0.072 * j / 10 for j in range(11)],
            ("6b963f", "91b84c", "bfcc55"),
            5,
        )
        # Taper the pinnae from both ends. The tips sweep out and down,
        # exposing small slits of sky even in the distant silhouette.
        for s in [-1, 1]:
            for j in range(15):
                t = 0.095 + j * 0.058 + rng.uniform(-0.008, 0.008)
                length = (
                    (0.31 + 0.79 * sin(t * pi) ** 0.83)
                    * rng.uniform(0.82, 1.09)
                    * (1 - 0.099 * tier)
                )
                along = min(0.28, 0.087 + t * 0.23)

                def feather(v, offset):
                    u = t + v * along + offset
                    return (
                        spine(u)
                        + side * (s * length * v * (0.98 - 0.37 * t - 0.16 * v))
                        + up
                        * (
                            length * (0.13 * sin(v * pi) - 0.62 * v**1.8)
                            + 0.55 * offset
                        )
                    )

                k = min(3, tier + rng.randrange(2))
                verts = [
                    feather(0, -0.03),
                    feather(0, 0.03),
                    feather(0.49, -0.035),
                    feather(0.49, 0.03),
                    feather(0.84, -0.027),
                    feather(0.84, 0.017),
                    feather(1, 0),
                ]
                mesh(
                    [jade[k + 1], jade[k], jade[k]],
                    verts,
                    [(0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 6)],
                    True,
                )
                if (i + j) % 2:
                    with detail():
                        post(jade[k + 1], spine(t), feather(0.72, 0), 0.012, 0.004, 4)
    for i in range(8):
        a = i * GOLDEN
        p = head + radial(a) * (0.343 + 0.115 * (i % 2)) - up * (0.06 + 0.36 * (i % 2))
        ell(
            ("978531", "bf8e38", "668333")[i % 3],
            p,
            (0.215, 0.289, 0.207),
            9,
            6,
            (0.2, a, 0.25),
        )
    for j in range(17):
        blade(
            zero, j * GOLDEN, 0.87, 0.31 + (j % 4) * 0.14, 0.13, 0.15, jade[1], jade[3]
        )


def bloom(point, a, tilt, r, palette, tone, full=True):
    """Five cupped, notched petals with darker throats. tilt=0 faces up."""
    p = Vector(point)
    x = radial(a + pi / 2)
    y = radial(a) * cos(tilt) - up * sin(tilt)
    n = radial(a) * sin(tilt) + up * cos(tilt)
    verts, faces, colors = [p], [], []
    for i in range(5):
        angle = i * tau / 5 + a * 1.9
        u = (x * cos(angle) + y * sin(angle)) * r
        v = (y * cos(angle) - x * sin(angle)) * r
        j = len(verts)

        def at(u0, v0, depth):
            return p + u * u0 + v * v0 + n * (depth * r)

        verts += [
            at(0.48, -0.325, 0.15),
            at(0.48, 0.325, 0.15),
            at(0.84, 0.332, 0.36),
            at(1, 0.122, 0.46),
            at(0.93, 0, 0.39),
            at(1, -0.134, 0.47),
            at(0.84, -0.332, 0.34),
        ]
        faces.extend([(0, j, j + 1), (j, j + 1, j + 2, j + 3, j + 4, j + 5, j + 6)])
        colors.extend([palette[tone - 2], palette[tone]])
    mesh(colors, verts, faces, True)
    if full:
        with detail():
            core = p + n * (r * 0.134)
            ell("ffce54", core, (0.24 * r,) * 3, 6, 4)
            for i in range(3):
                d = x * cos(i * tau / 3) + y * sin(i * tau / 3)
                pt = core + (n * 0.23 + d * 0.23) * r
                mesh(
                    "fff1ac",
                    [core, pt - x * r * 0.083, pt + n * r * 0.103, pt + x * r * 0.083],
                    [(0, 1, 2, 3)],
                )


def spray(rng, center, size, palette, n=10):
    # Lobed interior follows a single branch end. Keep its puffs staggered
    # so the silhouette is broken up by petals and glimpses between branches.
    centre = Vector(center)
    radii = Vector(size)
    phase = rng.random() * tau

    def surface(a, b):
        r = (
            1
            + 0.103 * sin(a * 4 + b * 3 + phase)
            + 0.083 * cos(7 * a - b * 2)
            + 0.058 * sin(b * 6 + phase)
        )
        return centre + radii * (radial(a) * cos(b) + up * sin(b)) * r

    rows = [
        [surface(i * tau / n + 0.15 * (j % 2), (j / 6 - 0.5) * 3.016) for i in range(n)]
        for j in range(7)
    ]
    loft(rows, lambda j, i: palette[min(4, int(0.62 * j) + rng.randrange(2))])
    return surface


def blossom_spray(rng, p, size, phase, maple=False):
    palette = ["963036", "cb4029", "fa7631", "ff9826", "ffbf3d"] if maple else rose
    cloud = spray(rng, p, (size * 0.93, size * 0.655, size * 0.93), palette, 8)
    # Equal-area helical spacing reaches down under the branches too.
    # A single scalloped corolla replaces five separate high-poly petals
    # at canopy scale. The inset pale star picks up the rim light.
    for j in range(48):
        # Preserve some petals in the distant silhouette at the lake.
        with detail() if j % 4 else nullcontext():
            q = j * GOLDEN + phase
            b = asin((j + 0.5) / 24 - 1) + rng.uniform(-0.086, 0.086)
            direction = radial(q) * cos(b) + up * sin(b)
            tip = cloud(q, b) + direction * 0.035
            r = size * rng.uniform(0.275, 0.42)
            if maple:
                maple_leaf(tip, q, pi / 2 - b, r, rng.randrange(1, 4))
                continue
            x = radial(q + pi / 2)
            y = radial(q) * sin(b) - up * cos(b)
            pts = [tip]
            for i in range(15):
                t = i * tau / 15 + j
                k = 0.55 if i % 3 == 0 else 1
                pts.append(
                    tip
                    + r
                    * (
                        k * (x * cos(t) + y * sin(t))
                        + direction * (k * 0.3 + 0.09 * sin(3 * t))
                    )
                )
            tone = (
                rng.choice([1, 2, 2, 3, 3, 3, 4])
                if b < 0.48
                else rng.choice([2, 3, 3, 4])
            )
            mesh(
                rose[tone], pts, [(0, k + 1, (k + 1) % 15 + 1) for k in range(15)], True
            )
            if j % 2:
                pts = [
                    tip + r * (direction * 0.116 + (x * cos(t) + y * sin(t)) * 0.23)
                    for t in [i * tau / 5 for i in range(5)]
                ]
                mesh("ffe3a1" if j % 3 else "ff5776", pts, [(0, 1, 2, 3, 4)])
            if j % 6 == 0:
                blade(tip, q + 0.5, 0.3, 0.17, 0.122, 0.089, "80a14d", "b0ca61")


def blossom():
    asset("Blossom")
    rng = Random(359)
    main = [
        (0, -0.1, 0),
        (0.07, 0.33, -0.08),
        (-0.13, 1.36, 0),
        (-0.09, 2.07, 0.15),
        (0.26, 2.87, 0.33),
        (0.12, 3.59, 0.29),
        (-0.46, 4.43, 0.27),
        (-0.34, 5.42, 0.02),
        (0.19, 6.34, 0.06),
    ]
    branch(main, [0.6, 0.42, 0.31, 0.32, 0.268, 0.22, 0.161, 0.112, 0.047], bark, 11)
    with detail():
        for i in range(7):
            a = i * GOLDEN
            branch(
                [main[2], polar(zero, a, 0.34, 0.32), polar(zero, a, 0.84, -0.036)],
                [0.11, 0.197, 0.071],
                bark,
                6,
            )
    for i in range(14):
        a = GOLDEN * i
        t = i / 13
        y = 3.65 + t * 2.97 + rng.uniform(-0.16, 0.19)
        spread = rng.uniform(1.67, 2.25) * (1 - 0.89 * t**2.4)
        tip = polar(zero, a, spread, y)
        fork = polar(zero, a + 0.22, spread * 0.78, y - 0.72)
        branch(
            [
                main[3 + int(4 * t)],
                polar(zero, a - 0.15, spread * 0.43, y - 1.04),
                fork,
                tip,
            ],
            [0.186 - 0.083 * t, 0.14, 0.093, 0.049],
            bark,
        )
        for s in [-1, 1]:
            end = polar(
                tip, a + s * 1.59, rng.uniform(0.35, 0.62), rng.uniform(-0.22, 0.32)
            )
            branch(
                [fork, polar(fork, a + s * 1.36, 0.36, 0.35), end],
                [0.086, 0.047, 0.012],
                bark,
                5,
            )
            r = rng.uniform(0.68, 1.032)
            blossom_spray(rng, end, r, a)


def cypress():
    asset("Cypress")
    rng = Random(432)
    branch(
        [zero, (0.06, 0.38, 0.07), (0, 2.3, 0.04), (-0.11, 5.83, 0.05)],
        [0.34, 0.237, 0.148, 0.041],
        bark,
    )
    # Spires of fine, rising foliage on a tapering leader.
    for i in range(32):
        a = i * GOLDEN
        t = i / 32
        r = (0.74 + 0.15 * sin(t * pi * 2)) * (1 - t**3)
        p = polar((0, 1.43 + 4.54 * t, 0), a, r * 0.78)
        rad = rng.uniform(0.46, 0.634) * (1 - 0.62 * t**3)
        branch([(0, p[1] - 0.7, 0), p], [0.086, 0.025], bark, 5)
        leaf = spray(rng, p, (rad, rad * 1.86, rad), jade, 7)
        with detail():
            for j in range(19):
                b = a + rng.uniform(-1.7, 1.7)
                base = leaf(b, rng.uniform(-0.85, 1.2))
                k = 1 + int(t * 1.97)
                blade(
                    base,
                    b,
                    rng.uniform(0.08, 0.25),
                    rng.uniform(0.26, 0.59),
                    0.104,
                    0.007,
                    jade[k],
                    jade[k + 1],
                )


def flowers(rng, base, r, n, palette):
    surface = spray(rng, base, (r * 0.89, r * 0.61, r * 0.89), jade[:3] + jade[1:3], 8)
    for i in range(n * 2):
        a = i * GOLDEN + rng.uniform(-0.17, 0.17)
        lat = 0.07 + 1.394 * (i / (2 * n))
        p = surface(a, lat)
        radius = rng.uniform(0.142, 0.222)
        direction = up * sin(lat) + radial(a) * cos(lat)
        q = p + direction * 0.097 + up * 0.052
        post(jade[1], p - up * 0.08, q, 0.017, 0.009, 4)
        bloom(q, a, pi / 2 - lat, radius, palette, 2 + i % 3)
        with detail():
            for side in [-1, 1]:
                blade(p, a + side * 0.93, 0.218, 0.178, 0.116, 0.094, jade[2], jade[4])
    with detail():
        # Trailing leaves break up the edge along the front of the coping.
        for i in range(48):
            a = i * GOLDEN
            p = surface(a, rng.uniform(-0.64, 0.74))
            k = rng.randrange(1, 4)
            blade(
                p,
                a + 0.36 * sin(i),
                0.239,
                0.157,
                0.119,
                rng.uniform(0.103, 0.251),
                jade[k - 1],
                jade[k],
            )


def hedge():
    asset("Hedge")
    rng = Random(74)
    lathe(
        "b96e56",
        zero,
        [(0.67, 0.001), (0.82, 0.13), (0.853, 0.27), (0.82, 0.33), (0.01, 0.32)],
    )
    lathe(
        "fee0af", zero, [(0.817, 0.19), (0.889, 0.22), (0.884, 0.305), (0.796, 0.314)]
    )
    for i in range(6):
        flowers(
            rng,
            polar((0, 0.48, 0), GOLDEN * i, 0.476 if i else 0, 0 if i else 0.23),
            0.436 if i else 0.524,
            5,
            rose if i % 2 else peach,
        )


def border(location):
    rng = Random(1884)
    for i in range(16):
        u = (i // 2 - 3.5) * 0.75
        t = (i % 2 - 0.5) * 0.82
        flowers(
            rng,
            location(u, 0.956, t),
            rng.uniform(0.48, 0.632),
            5,
            peach if i % 5 == 0 else rose,
        )


def maple_leaf(point, a, tilt, size, shade):
    # Broad, deeply lobed leaf with a projecting centre and folded veins.
    direction = radial(a)
    side = radial(a + pi / 2)
    normal = up * cos(tilt) + direction * sin(tilt)
    y = direction * cos(tilt) - up * sin(tilt)
    cols = ["ae3032", "e74b23", "ff822a", "ffb432", "ffd85c"]
    vertices = [Vector(point)]
    for i, (x, t) in enumerate(
        [
            (-0.11, -0.18),
            (-0.78, -0.35),
            (-0.55, 0.034),
            (-1, 0.38),
            (-0.426, 0.32),
            (-0.535, 0.89),
            (-0.19, 0.68),
            (0, 1.41),
            (0.19, 0.68),
            (0.535, 0.89),
            (0.426, 0.32),
            (1, 0.38),
            (0.55, 0.034),
            (0.78, -0.35),
            (0.11, -0.18),
        ]
    ):
        vertices.append(
            point + size * (side * x + y * t + normal * (0.19 + 0.1 * (i % 2)))
        )
    mesh(
        [cols[shade + (i // 5) % 2] for i in range(15)],
        vertices,
        [(0, i + 1, (i + 1) % 15 + 1) for i in range(15)],
        True,
    )


def isle_tree(name, seed):
    asset(name)
    rng = Random(seed)
    cherry = name == "Cherry"
    shades = rose if cherry else ["922b32", "cc3921", "f85a23", "ff9826", "ffbf3d"]
    stem = [
        (0.04, -0.118, 0),
        (-0.06, 0.37, 0.01),
        (0.11, 1.06, 0),
        (-0.156, 1.67, 0.18),
        (-0.06, 2.37, 0.18),
        (0.236, 3.17, 0.05),
        (0.176, 3.83, -0.25),
        (-0.07, 4.57, 0),
    ]
    branch(stem, [0.496, 0.329, 0.265, 0.262, 0.206, 0.159, 0.104, 0.024], bark, 10)
    for k in range(7):
        a = GOLDEN * k
        branch(
            [stem[2], polar(zero, a, 0.359, 0.204), polar(zero, a, 0.95, -0.049)],
            [0.103, 0.191, 0.028],
            bark,
            6,
        )
    for i in range(11):
        # Follow the original lamp sockets so the cords actually hang
        # from the branch tips and still line up with the night glows.
        a = pi / 2 - (2.4 * i + seed)
        y = 2.65 + 0.21 * i
        r = (1.91 - 0.131 * i) if i < 10 else 0.14
        end = polar((0, y, 0), a, r)
        elbow = polar((0, y - 0.494, 0), a + 0.143, r * 0.66)
        branch(
            [
                stem[3 + i // 4],
                polar((0, y - 0.688, 0), a - 0.21, r * 0.38),
                elbow,
                end,
            ],
            [0.143 - i * 0.005, 0.118, 0.081, 0.048],
            bark,
            7,
        )
        for k in [-1, 1]:
            p = polar(
                end, a + k * 1.47, rng.uniform(0.32, 0.59), rng.uniform(0.086, 0.264)
            )
            branch(
                [elbow, polar(elbow, a + k * 1.623, 0.266, 0.412), p],
                [0.071, 0.055, 0.02],
                bark,
                5,
            )
            radius = rng.uniform(0.667, 0.964)
            blossom_spray(rng, p, radius, a, not cherry)


def fir():
    asset("Fir")
    rng = Random(812)
    bark2 = ("593929", "764d35", "935f44")
    branch(
        [
            (0, -0.23, 0),
            (0.06, 0.5, 0.04),
            (-0.07, 2, 0),
            (0.095, 4.63, 0.09),
            (-0.09, 6.57, 0),
            (0, 7.86, 0.01),
        ],
        [0.461, 0.318, 0.248, 0.167, 0.086, 0.022],
        bark2,
        9,
    )
    pine = ["154846", "176058", "218364", "38995e", "73b54e", "a6cd61"]
    # Whorls of splayed evergreen boughs. Each sprays secondary tips
    # sideways and curls up to the sunlight. Keep the ridges at long range.
    for k in range(8):
        for j in range(7):
            a = j * tau / 7 + 0.47 * k + rng.uniform(-0.09, 0.09)
            base = Vector((0, 2.3 + 0.69 * k + rng.uniform(-0.124, 0.124), 0))
            size = (2.01 - 0.215 * k) * rng.uniform(0.91, 1.1)
            d, s = radial(a), radial(a + pi / 2)
            scale = 1 - k * 0.071

            def center(t):
                return (
                    base
                    + size * t * d
                    + up
                    * (1.055 * (1 - t) ** 2 - scale * (0.03 + 0.947 * t - 0.376 * t**4))
                )

            def tuft(t, sg):
                return (
                    center(t)
                    + s * (sg * 0.374 * size * sin(pi * t) ** 0.58)
                    - up * (abs(sg) * 0.311 * scale)
                )

            start = 0 if k < 3 else (1 if k < 6 else 2)
            rows = [
                [tuft(t, 0), tuft(t, 1), center(t) - up * (0.496 * scale), tuft(t, -1)]
                for t in [0.018, 0.366, 0.76, 0.974]
            ]
            loft(
                rows, lambda i, b: pine[start + (1 if b in [0, 3] else 0) + int(i == 2)]
            )
            with detail():
                post(
                    bark2[0], base - up * 0.2, center(0.74) - up * 0.22, 0.068, 0.028, 5
                )
            for side in [-1, 1]:
                for i in range(6):
                    with detail() if i % 2 else nullcontext():
                        t = 0.093 + 0.133 * i
                        p = tuft(t, side * 0.61)
                        shade = min(4, start + 1 + int(t > 0.42) + (j % 2))
                        blade(
                            p,
                            a + side * (0.96 - t * 0.43),
                            0.69 * scale,
                            0.102 * scale,
                            0.269 * scale,
                            0.491 * scale,
                            pine[shade - 1],
                            pine[shade],
                        )
    for j in range(13):
        blade(
            (0, 7.41, 0),
            j * GOLDEN,
            0.15,
            0.21 + 0.24 * (j % 3) / 3,
            0.147,
            0.04,
            pine[2],
            pine[4],
        )
