"""Botanical models for Vịnh Bông, in game metres. All angles in radians."""

from math import cos, sin, pi, sqrt, tau
from random import Random

from kit import asset, mesh, ell, detail, tube, post

GOLDEN = pi * (3 - sqrt(5))


def polar(p, a, distance, height=0):
    return (p[0] + distance * cos(a), p[1] + height, p[2] + distance * sin(a))


def offset(p, v, k=1):
    return tuple(x + k * y for x, y in zip(p, v))


def unit(v):
    length = sqrt(sum(x * x for x in v))
    return tuple(x / length for x in v)


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def frame(axis):
    u = unit(cross(axis, (1, 0, 0) if abs(axis[1]) > 0.75 else (0, 1, 0)))
    return u, cross(u, axis)


def longitude(u, v, angle):
    return offset(tuple(cos(angle) * q for q in u), v, sin(angle))


def loft(rings, paint, smooth=True):
    """Ring vertices go from +X toward +Z, with the first ring at the base."""
    n = len(rings[0])
    last = (len(rings) - 1) * n
    faces = [tuple(range(n))]
    colors = [paint(0, 0)]
    for j in range(len(rings) - 1):
        for i in range(n):
            a = j * n + i
            b = j * n + (i + 1) % n
            faces.append((a, a + n, b + n, b))
            colors.append(paint(j, i))
    faces.append(tuple(reversed(range(last, last + n))))
    colors.append(paint(len(rings) - 2, 0))
    mesh(colors, [v for r in rings for v in r], faces, smooth)


def branch(path, radii, palette, sides=7, bands=False):
    rings = []
    for i, (pt, radius) in enumerate(zip(path, radii)):
        direction = unit(offset(path[min(len(path) - 1, i + 1)], path[max(0, i - 1)], -1))
        if i == 0:
            u, v = frame(direction)
        else:
            v = unit(cross(u, direction))
            u = cross(direction, v)
        rings.append(
            [
                offset(pt, longitude(u, v, tau * k / sides), radius * (1 + 0.045 * sin(4 * k + i)))
                for k in range(sides)
            ]
        )

    def tone(j, k):
        if bands:
            return palette[(j + 1) % 3]
        return palette[(0, 1, 1, 2, 1, 0, 1, 2, 1)[k % 9]]

    loft(rings, tone)


def crown(rnd, p, size, palette, n=11, layers=5, twist=0.06):
    """Asymmetric, scalloped silhouette, darker on the contact side."""
    phase = rnd.uniform(0, tau)
    dx, dy, dz = size
    rings = []
    for j in range(layers):
        f = j / (layers - 1)
        phi = (f - 0.5) * 2.69
        pts = []
        for i in range(n):
            a = i * tau / n + twist * j
            lobes = 0.078 * cos(3 * a + phase) + 0.068 * sin(5 * a + phase + j * 0.61)
            r = cos(phi) * (1 + lobes + rnd.uniform(-0.044, 0.044))
            height = dy * (sin(phi) + cos(phi) * (0.09 * cos(4 * a + j * 0.57) + 0.053 * sin(a + phase)))
            pts.append(
                (
                    p[0] + dx * (r * cos(a) + 0.074 * f),
                    p[1] + height,
                    p[2] + dz * (r * sin(a) + 0.102 * f * sin(phase)),
                )
            )
        rings.append(pts)

    def tint(j, i):
        # Scatter flecks of neighbouring tones through the edges of the layers.
        k = j * (len(palette) - 1) / max(1, layers - 2)
        return palette[
            max(0, min(len(palette) - 1, round(k + 0.46 * cos(i * 1.5 + phase) + rnd.uniform(-0.32, 0.32))))
        ]

    loft(rings, tint)

    # Attach buds directly to the surface, including irregularly scalloped rims.
    def surface(angle, latitude):
        y = (latitude / 2.69 + 0.5) * (layers - 1)
        j = min(layers - 2, max(0, int(y)))
        row = rings[j]
        i = round((angle - twist * j) * n / tau) % n
        a, b = row[i], rings[j + 1][i]
        return offset(a, offset(b, a, -1), y - j)

    return surface


def leaf(p, a, span, h, width, light, dark, droop=0):
    """Folded leaves with pointed ends and a midrib ridge."""
    tip = polar(p, a, span, h)
    q = polar(p, a, 0.46 * span, h * 0.52 + droop)
    u = polar(q, a + pi / 2, width)
    v = polar(q, a - pi / 2, width)
    ridge = polar(q, a, 0, width * 0.55)
    mesh([light, light, dark, dark], [p, u, ridge, v, tip], [(0, 1, 2), (2, 1, 4), (2, 4, 3), (0, 2, 3)])


def flower(p, a, radius, color, yellow, tilt=0.66, lobes=5):
    """Cup of petals angled away from the branch."""
    axis = (cos(a) * sin(tilt), cos(tilt), sin(a) * sin(tilt))
    u, v = frame(axis)
    # Three rim samples per petal give a broad tip instead of a star.
    n = lobes * 3
    pts = [offset(p, axis, radius * 0.055)]
    faces = []
    for i in range(n):
        tip = i % 3 != 0
        q = offset(p, axis, radius * (0.36 if tip else 0.28))
        pts.append(offset(q, longitude(u, v, tau * i / n), radius * (1 if tip else 0.49)))
        j = (i + 1) % n
        faces.append((0, j + 1, i + 1))
    mesh(color, pts, faces, True)
    if yellow:
        ell(yellow, offset(p, axis, 0.14 * radius), (radius * 0.29,) * 3, n=5, rings=3)


def frond(rnd, p, a, span, lift, drop, width, palette):
    """A bending pinna with an arched spine and separate pairs of lanceolate lobes."""

    def pos(u, side):
        return polar(
            polar(p, a, span * u, lift * u * (2 - u) - drop * u * u),
            a + pi / 2,
            side,
            -abs(side) * (0.22 + 0.36 * u),
        )

    def ray(u):
        return width * (0.82 * sin(pi * u) ** 0.62 + 0.046) * (1.34 - 0.66 * u)

    n = 10

    def blade(u, ratio):
        w = ray(u) * ratio
        result = pos(u, w)
        result = polar(result, a, 0.59 * abs(w))
        return polar(result, a, 0, -0.37 * abs(w) * ratio**2)

    for side in (-1, 1):
        verts = []
        faces = []
        colors = []

        def add(pt):
            verts.append(pt)
            return len(verts) - 1

        spine = [add(pos(i / n, 0)) for i in range(n + 1)]
        splits = [add(blade(i / n, side * rnd.uniform(0.26, 0.71))) for i in range(n + 1)]
        for i in range(n):
            l = add(blade((i + 0.13) / n, side * rnd.uniform(0.75, 0.95)))
            t = add(blade((i + 0.83) / n, side * rnd.uniform(0.99, 1.14)))
            middle = add(offset(blade((i + 0.46) / n, side * 0.53), (0, 0.046, 0)))
            outline = [spine[i], splits[i], l, t, splits[i + 1], spine[i + 1]]
            if side == -1:
                outline.reverse()
            faces.extend((outline[k], outline[(k + 1) % 6], middle) for k in range(6))
            hue = 1 if i % 3 == 0 else 2
            paint = [palette[1], palette[hue], palette[hue], palette[1], palette[1], palette[1]]
            colors += paint[::-1] if side == -1 else paint
        mesh(colors, verts, faces, True)
    with detail():
        branch(
            [pos(i / n, 0) for i in range(n + 1)],
            [0.074 - 0.0066 * i for i in range(n + 1)],
            ["7b9a3b", "b3ca56", "dfed7d"],
            4,
        )


def palm():
    asset("Palm")
    rnd = Random(480)
    path, radii = [], []
    for j in range(16):
        for q, s in ((0, 1), (0.14, 1.12), (0.49, 1.052)):
            f = (j + q) / 15.5
            path.append((0.69 * sin(f * 2.85) - 0.41 * f, -0.09 + 6.14 * f, 0.35 * f * f))
            radii.append((0.253 + 0.121 * (1 - f) + 0.23 * (1 - f) ** 10) * s)
    branch(path, radii, ["b97550", "8d503a", "d99661"], 9, True)
    p = path[-1]
    with detail():
        for j in range(8):
            a = j * GOLDEN
            post("9c5c3d", polar(p, a, 0.18, -0.66), polar(p, a, 0.383, -0.32 + j * 0.062), 0.117, 0.083, 6)
    tones = [("166f60", "24955b", "60b948"), ("0a7966", "28b35c", "7ad14c"), ("349653", "70ca42", "bbde4e")]
    for j in range(13):
        a = GOLDEN * j + 0.18
        rank = j // 5
        lift = (1.57, 2.57, 3.0)[rank] + rnd.uniform(-0.12, 0.12)
        drop = (3.36, 2.75, 1.77)[rank] + rnd.uniform(-0.21, 0.21)
        frond(
            rnd,
            p,
            a,
            (3.15, 3.46, 2.42)[rank] * rnd.uniform(0.89, 1),
            lift,
            drop,
            (0.71, 0.85, 0.62)[rank],
            tones[rank],
        )
    for j in range(5):
        a = GOLDEN * j
        fruit = polar(p, a, 0.421, -0.22 + 0.064 * j)
        ell(("dda03e", "b76832", "faac36")[j % 3], fruit, (0.263, 0.31, 0.244), n=8, rings=5)
        with detail():
            ell("854429", polar(fruit, a, 0.025, -0.293), (0.078, 0.031, 0.068), n=6, rings=3)


def broadleaf(pink):
    asset("Blossom" if pink else "Shade")
    rnd = Random(42 if pink else 202)
    bark = ("703a3a", "8b4d40", "aa644c") if pink else ("744337", "975c42", "ba7950")
    foliage = (
        [
            ("bf405f", "e45477", "f57996", "fa96a3"),
            ("d6476c", "ed6e8e", "ff92af", "ffafbb"),
            ("de6485", "ff99ad", "ffbdbf", "ffd9d3"),
        ]
        if pink
        else [
            ("11674e", "16815a", "369c55", "73b93e"),
            ("117660", "29954f", "69bb45", "94cf4e"),
            ("308e50", "62b843", "90ce41", "bcd94a"),
        ]
    )
    stem = [
        (0, -0.12, 0),
        (-0.06, 0.2, 0),
        (-0.155, 0.96, 0.073),
        (0.078, 2.02, 0.123),
        (0.19, 2.73, 0.074),
        (-0.05, 3.12, 0.09),
        (-0.33, 3.94, 0.02),
        (-0.52, 4.61, -0.116),
        (0.13, 5.82, -0.08),
        (0.18, 6.96, 0),
    ]
    if pink:
        stem = [(x + 0.24 * sin(y * 1.44), y, z - 0.29 * sin(y * 0.8)) for x, y, z in stem]
    branch(stem, [0.68, 0.546, 0.413, 0.372, 0.46, 0.33, 0.266, 0.209, 0.166, 0.081], bark, 9)
    for j in range(6):
        a = j * GOLDEN
        branch(
            [stem[2], polar(stem[0], a, 0.33, 0.37), polar(stem[0], a, 0.89, 0.04)],
            [0.18, 0.224, 0.055],
            bark,
            5,
        )
    centers = []
    for i in range(8):
        a = GOLDEN * i + (0.64 if pink else 0.137)
        base = stem[4 + int(i * 0.43)]
        mid = polar(base, a, 0.84, 0.49 if pink else 0.57)
        fork = polar(mid, a + 0.24, 0.55, 0.73)
        top = polar(fork, a - 0.07, 0.45, 0.88)
        branch([base, mid, fork, top], [0.245, 0.163, 0.112, 0.057], bark)
        b = a - 0.47
        tip = polar(mid, b, 1.25 - 0.052 * i, 1.407)
        branch([mid, polar(mid, b, 0.83, 0.56), tip], [0.105, 0.081, 0.035], bark, 5)
        with detail():
            split = polar(fork, a + 0.91, 0.52, 0.51)
            branch([fork, split, polar(split, a + 0.97, 0.126, 0.45)], [0.083, 0.068, 0.02], bark, 5)
        scale = rnd.uniform(1.36, 1.67) + (0.134 if pink and i < 5 else 0)
        main = polar(top, a, -0.121 * i, rnd.uniform(-0.11, 0.15))
        centers.append((main, scale, (0.95 if pink else 1.32), min(i // 3, 2), a))
        centers.append((tip, 0.99, 0.77 + (not pink) * 0.13, min(i // 4, 1), b))
    centers.append(((0.127, 6.77, 0), 1.86, 1.29, 2, 1.2))
    buds = Random(484)
    for i, (p, r, h, level, a) in enumerate(centers):
        surface = crown(rnd, p, (r, h, r * 0.946), foliage[level], n=12 if r > 1 else 9, layers=5)
        with detail():
            # Little bouquets around each rim, each facing its own patch of sun.
            for j in range(6):
                b = a + j * 0.53 - 1.36
                tilt = rnd.uniform(0.56, 1.94)
                t = 0.148 * rnd.uniform(0.88, 1.47)
                hub = surface(b, pi / 2 - tilt)
                if pink:
                    flower(hub, b, t, ("ffe7cc", "ffe0e6", "ffced1", "ff85a8")[j % 4], None, tilt)
                else:
                    for k in [-1, 1]:
                        leaf(hub, b + 0.49 * k, 0.23, 0.21, 0.105, "abde52", "79c746", 0.077)
                if j % 3 == 1:
                    anchor = surface(b + 0.34, 0.82 - tilt * 0.64)
                    skirt = polar(anchor, b + 0.34, -0.32, buds.uniform(-0.11, 0.09))
                    extent = buds.uniform(0.52, 0.74)
                    crown(rnd, skirt, (extent, 0.41, extent * 0.89), foliage[level], n=6, layers=4)


def cypress():
    asset("Cypress")
    rnd = Random(26)
    bark = ("704338", "915747", "aa7156")
    branch(
        [(0, -0.08, 0), (0.08, 0.42, 0.01), (0.04, 1.36, 0.12), (-0.165, 4.51, 0)],
        [0.38, 0.226, 0.19, 0.086],
        bark,
    )
    greens = [
        ("12594c", "127c60", "249660", "43ad58"),
        ("17735a", "208c57", "3daa58", "76bb4f"),
        ("177d5b", "279c57", "69ba4c", "9dcc46"),
    ]
    crown(rnd, (0, 3.184, 0), (0.918, 2.48, 0.89), greens[0], n=14, layers=7)
    for i in range(7):
        f = i / 6
        a = GOLDEN * i
        p = polar((0, 1.887 + 3.76 * f, 0), a, 0.55 - 0.48 * f)
        r = 0.716 - 0.32 * f
        surface = crown(rnd, p, (r, 1.18 + 0.171 * f, r * 0.98), greens[min(2, i // 3)], n=8, layers=5)
        with detail():
            for j in range(7):
                b = a - 1.516 + j * 0.486
                hub = surface(b, (j % 2) * 0.53 - 0.37)
                leaf(hub, b, 0.073, 0.45, 0.098, "71bd5a", "37a263", 0.046)


def hedge():
    asset("Hedge")
    rnd = Random(116)
    palette = ("156d4a", "299851", "60b849", "95cf4b")
    crown(rnd, (0, 0.51, 0.042), (0.92, 0.686, 0.849), palette, n=11)
    for i in range(5):
        a = i * tau / 5
        p = polar((0, 0.376, 0), a, 0.686, rnd.uniform(-0.067, 0.066))
        surface = crown(rnd, p, (0.567, 0.48, 0.536), palette, n=7, layers=4)
        with detail():
            for j in range(3):
                b = a + j * 0.56 - 0.56
                flower(surface(b, 0.61), b, 0.14, ("ffc14b", "fff5ce", "ff776b")[j], None, 0.97)
                leaf(surface(b + 0.38, 0.17), b, 0.23, 0.22, 0.114, "bddc5a", "77c24e", 0.082)


def meadow(daisies):
    asset("Daisy" if daisies else "Grass")
    rnd = Random(404)
    greens = [("b5dc49", "71ad34"), ("92cc50", "47a248"), ("83cb49", "238e50")]
    for i in range(22):
        a = i * GOLDEN
        r = i / 98
        p = polar((0, -0.033, 0), a, r)
        span = rnd.uniform(0.076, 0.336)
        height = rnd.uniform(0.33, 0.608) - r * 1.06
        width = rnd.uniform(0.022, 0.093)
        leaf(p, a, span, height, width, *greens[i % 3], 0.134)
    if not daisies:
        return
    for i in range(4):
        a = i * GOLDEN + 0.84
        p = polar((0, 0.014, 0), a, 0.07)
        h = rnd.uniform(0.396, 0.56)
        hub = polar(p, a, 0.232, h)
        tube("499e48", [p, polar(p, a, 0.23, h * 0.58), hub], 0.016, 4)
        flower(
            hub,
            a,
            rnd.uniform(0.127, 0.181),
            ("fff3c9", "ffa332", "ff8166", "ffce58")[i],
            "ff9822" if i % 2 == 0 else "af4933",
            0.35 + 0.23 * i,
            lobes=7,
        )


def weathered_stone(rnd, p, size, palette, n, small):
    """Eroded overlapping blocks. Reuse one outline for all strata."""
    sx, sy, sz = size
    a0 = rnd.uniform(0, tau)
    angle = [a0 + tau * (i + rnd.uniform(-0.218, 0.218)) / n for i in range(n)]
    edge = [rnd.uniform(0.81, 1.04) for _ in range(n)]
    slope = rnd.uniform(-0.211, 0.148)
    profile = (
        [(0.0, 0.78), (0.37, 1), (0.81, 0.77), (0.97, 0.366)]
        if small
        else [(-0.069, 0.831), (0.15, 0.98), (0.327, 1.002), (0.75, 0.877), (0.922, 0.561), (0.959, 0.331)]
    )
    rings = []
    for y, r in profile:
        points = []
        for a, extent in zip(angle, edge):
            l = r * extent * rnd.uniform(0.94, 1.052)
            points.append(
                (
                    p[0] + sx * (l * cos(a) + 0.14 * y),
                    p[1] + sy * (y + slope * l * sin(a) + rnd.uniform(-0.053, 0.041)),
                    p[2] + sz * (l * sin(a) - 0.121 * y),
                )
            )
        rings.append(points)
    loft(rings, lambda j, i: palette[j], small)
    if small:
        return
    with detail():
        # A thin mineral vein follows part of the weathered layer.
        for i in (0, 3, 7):
            if i + 1 >= n:
                continue
            near = rings[3][i]
            far = rings[3][i + 1]
            x = polar(near, angle[i], 0.008)
            z = polar(far, angle[i + 1], 0.009)
            y = offset(x, offset(z, x, -1), 0.54)
            y = polar(y, angle[i], 0.022, -0.032)
            tube(palette[4], [x, y, z], 0.012, 3)


def rocks():
    rnd = Random(107)
    asset("Reef")
    warm = ("585575", "71627c", "a38989", "cfa590", "ffd29b")
    cool = ("395577", "586987", "808a9c", "aaa6a3", "dcbdab")
    weathered_stone(rnd, (-0.488, 0, -0.31), (1.83, 2.03, 1.51), cool, 10, False)
    weathered_stone(rnd, (0.96, -0.036, 0.16), (1.54, 1.303, 1.48), warm, 9, False)
    weathered_stone(rnd, (-0.61, 0, 0.977), (1.19, 0.786, 1.11), cool, 8, False)
    with detail():
        for i in range(7):
            a = i * GOLDEN
            r = rnd.uniform(0.161, 0.58)
            weathered_stone(rnd, polar((0, 0, 0), a, 1.996), (r, 0.74 * r, 0.938 * r), warm[1:4], 6, True)
    asset("Pebbles")
    for i in range(6):
        a = GOLDEN * i + 0.25
        p = polar((0, -0.017, 0), a, 0.068 * i + 0.09)
        r = 0.238 - i * 0.026
        weathered_stone(rnd, p, (r, 0.58 * r, 0.89 * r), (cool if i % 2 else warm)[2:], 6, True)


def scallop():
    asset("Shell")
    # A radiating ribbed fan with a slightly curled lip and two hinge plates.
    n = 21
    verts, faces, colors = [], [], []
    for i in range(n):
        a = i * 2.31 / (n - 1) - 1.155
        length = (0.291 + 0.116 * cos(a * 2.365)) * (1 if i % 2 else 0.947)
        for j in range(5):
            f = j * 0.242 + 0.032
            height = sin(f * pi) * (0.069 + 0.029 * (i % 2)) * (0.65 + 0.35 * cos(a))
            v = polar((0, 0.011 + height, -0.162), a + pi / 2, length * f)
            verts.append((v[0] * 1.15, v[1], v[2]))
        if i:
            for j in range(4):
                v = 5 * i + j
                faces.append((v - 5, v - 4, v + 1, v))
                colors.append(
                    (
                        ("ed875f", "f0774f", "ff9a68", "ffcf9a")
                        if i % 2
                        else ("eb7553", "f88e6d", "fe8161", "ffc38f")
                    )[j]
                )
    mesh(colors, verts, faces)
    with detail():
        for i in range(1, n, 2):
            line = [verts[i * 5 + j] for j in range(1, 5)]
            tube("ffe6bd", line, 0.004, 4)
    for s in [-1, 1]:
        ell("ffc292", (s * 0.043, 0.016, -0.149), (0.06, 0.021, 0.044), n=5, rings=3)


def build():
    palm()
    broadleaf(True)
    broadleaf(False)
    cypress()
    hedge()
    meadow(False)
    meadow(True)
    rocks()
    scallop()
