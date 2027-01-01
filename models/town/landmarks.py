"""Signature public buildings and carved water feature of Vịnh Bông.

All dimensions use the game coordinate system.  Small reliefs, mouldings,
individual fixtures and balusters are omitted from the distant mesh.
"""

from kit import *

navy, ink, teal, jade = "214b62", "163b53", "198b94", "4cc7b3"
ivory, milk, stone, shade = "fff3cb", "fffbec", "e7c299", "ad7b60"
gold, brass, lemon = "ffba48", "c97d31", "ffe681"
coral, red, wine = "ff7256", "e9473e", "a53235"
glass, sky, sea = "345879", "8de5e4", "27b8ca"
black = "142944"
origin = (0, 0, 0)


def roundel(color, x, y, z, radius, depth=0.06, n=18):
    post(color, (x, y, z - depth), (x, y, z), radius, n=n)


def band(color, y, radius, height, bottom=None, n=32):
    post(color, (0, y, 0), (0, y + height, 0), bottom or radius, radius, n)


def grid(color, rows, smooth=True, close=False, caps=False):
    """Skin cross sections; first index goes up the profile, second across."""
    n = len(rows[0])
    faces = []
    for i in range(len(rows) - 1):
        for j in range(n if close else n - 1):
            a, b = i * n + j, i * n + (j + 1) % n
            f = (a, b, b + n, a + n)
            faces.append(f)
    if caps:
        end = (len(rows) - 1) * n
        if isinstance(color, list):
            color = color + [color[0], color[-1]]
        faces.extend([tuple(reversed(range(n))), tuple(range(end, end + n))])
    mesh(color, [p for row in rows for p in row], faces, smooth)


def window(x, y, z, r, h, door=False):
    """Arched recess with a raised archivolt and brass fanlight."""
    with transform((x, y, z)):
        box(ink, (0, h * 0.5, 0), (2 * r, h, 0.12))
        roundel(ink, 0, h, 0.06, r, 0.12, 20)
        box(teal if door else glass, (0, h * 0.5, 0.052), (1.82 * r, h, 0.08))
        pts = [(r * cos(i * pi / 12), h + r * sin(i * pi / 12), 0.1) for i in range(13)]
        tube(ivory, [(r, 0.02, 0.1)] + pts + [(-r, 0.02, 0.1)], 0.12)
        with detail():
            box(stone, (0, 0.06, 0.09), (2 * r + 0.36, 0.14, 0.31), 0.02)
            box(gold, (0, h, 0.125), (r * 2, 0.09, 0.08))
            box(ivory, (0, h * 0.5, 0.125), (0.073, h, 0.08))
            for i in range(1, 6):
                a = pi * i / 6
                post(gold, (0, h, 0.11), (r * cos(a), h + r * sin(a), 0.11), 0.025, n=5)
            box(ivory, (0, h + r, 0.13), (0.22, 0.32, 0.22), 0.04)
            if door:
                for side in [-1, 1]:
                    box(jade, (r * 0.5 * side, h * 0.27, 0.107), (0.69 * r, h * 0.35, 0.06), 0.03)
                    box(glass, (r * 0.5 * side, h * 0.74, 0.107), (0.69 * r, h * 0.35, 0.06), 0.03)
                    ell(gold, (0.17 * side, h * 0.5, 0.18), (0.09, 0.09, 0.09), 8, 4)
            else:
                box(ivory, (0, h / 2, 0.128), (r * 1.96, 0.07, 0.06))


def finial(x, y, z, s):
    with transform((x, y, z), scale=(s, s, s)):
        lathe(
            gold,
            origin,
            [(0.28, 0), (0.21, 0.12), (0.31, 0.31), (0.26, 0.44), (0.105, 0.55), (0, 0.92)],
            10,
        )


def clock():
    asset("Clock")
    # Pier masonry, chamfered render, patinated oversailing cornices.
    for c, y, w, h, bevel in [
        (shade, 0, 6.95, 0.34, 0.06),
        (stone, 0.29, 6.73, 0.44, 0.09),
        ("e8935d", 0.65, 6.18, 4.67, 0.2),
        (ivory, 5.19, 6.56, 0.33, 0.05),
        (teal, 5.52, 6.88, 0.18, 0.04),
        (stone, 5.7, 5.65, 6.65, 0.13),
        ("ffc67d", 5.99, 5.7, 6.25, 0.12),
        (brass, 11.96, 6.03, 0.18, 0.035),
        (ivory, 12.14, 6.48, 0.4, 0.06),
        (teal, 12.54, 6.74, 0.21, 0.05),
        (coral, 12.75, 5.5, 5.29, 0.16),
        (ivory, 18, 6.07, 0.3, 0.06),
        (teal, 18.3, 6.6, 0.26, 0.06),
        (navy, 18.56, 6.23, 0.14, 0.02),
    ]:
        box(c, (0, y + h * 0.5, 0), (w, h, w), bevel)

    for j in range(4):
        with transform(rot=(0, j * pi / 2, 0)):
            window(0, 0.52, 3.115, 1.3, 2.54, True)
            for side in [-1, 1]:
                x = side * 2.52
                box(ivory, (x, 2.96, 3.07), (0.62, 4.63, 0.29), 0.07)
                box(milk, (side * 2.36, 8.84, 2.84), (0.46, 6.4, 0.22), 0.05)
                box(ivory, (side * 2.44, 15.39, 2.76), (0.35, 5.36, 0.27), 0.055)
                with detail():
                    for k in range(7):
                        box(stone, (x, 1.02 + k * 0.624, 3.2), (0.68, 0.594, 0.19), 0.024)
                    leg = side * 1.98
                    post(ink, (leg, 3.7, 3.05), (leg, 3.7, 3.49), 0.048, n=6)
                    post(lemon, (leg, 3, 3.5), (leg, 3.55, 3.5), 0.145, 0.211, n=6)
                    post(navy, (leg, 3.54, 3.5), (leg, 3.78, 3.5), 0.27, 0.041, n=6)
                    post(navy, (leg, 3, 3.5), (leg, 2.94, 3.5), 0.173, 0.116, n=6)
                    box(teal, (side * 1.62, 9.13, 2.867), (0.48, 3.45, 0.06), 0.025)
                    box(gold, (side * 1.62, 7.4, 2.88), (0.35, 0.35, 0.06), rot=(0, 0, pi / 4))
            window(0, 6.72, 2.885, 0.86, 3.63)
            with detail():
                for k in range(-6, 7):
                    x = 0.49 * k
                    box(navy, (x, 6.2, 3.31), (0.046, 1, 0.05))
                    box(stone, (x, 11.82, 2.995), (0.25, 0.32, 0.33))
                box(brass, (0, 6.74, 3.31), (6.66, 0.092, 0.1))
                box(navy, (0, 6.01, 3.31), (6.66, 0.078, 0.08))
            with transform((0, 15.43, 2.77)):
                roundel(ink, 0, 0, 0.135, 2.23, 0.22, 40)
                roundel(ivory, 0, 0, 0.205, 1.98, 0.09, 40)
                ring(gold, (0, 0, 0.17), 2.072, 0.117, "z", 40)
                with detail():
                    ring(brass, (0, 0, 0.22), 1.53, 0.027, "z")
                    for i in range(60):
                        a = i * pi / 30
                        if i % 5:
                            box(
                                brass,
                                (1.849 * sin(a), 1.849 * cos(a), 0.22),
                                (0.04, 0.1, 0.026),
                                rot=(0, 0, -a),
                            )
                for i in range(12):
                    a = i * pi / 6
                    box(
                        navy, (1.73 * sin(a), 1.73 * cos(a), 0.24), (0.143, 0.3, 0.06), rot=(0, 0, -a)
                    )
                for a, r in [(-1.067, 1.04), (0.93, 1.48)]:
                    post(
                        ink,
                        (-0.23 * sin(a), -0.23 * cos(a), 0.29),
                        (r * sin(a), r * cos(a), 0.29),
                        0.119,
                        0.056,
                        n=7,
                    )
                roundel(gold, 0, 0, 0.43, 0.202, 0.13)
            box(ivory, (1.72, 19.88, 1.72), (0.31, 2.64, 0.31), 0.05)
            with detail():
                box(brass, (1.72, 18.92, 1.72), (0.5, 0.4, 0.5), 0.054)
            tube(
                milk,
                [(1.78 * cos(i * pi / 10), 19.69 + 1.25 * sin(i * pi / 10), 1.72) for i in range(11)],
                0.131,
            )
            with detail():
                finial(2.77, 18.72, 2.77, 0.83)
    lathe(
        gold,
        origin,
        [
            (0, 19.03),
            (1.02, 19.03),
            (1, 19.19),
            (0.8, 19.29),
            (0.68, 19.8),
            (0.64, 20.06),
            (0.52, 20.29),
            (0.18, 20.43),
            (0.15, 21.03),
        ],
        20,
    )
    ell(brass, (0, 18.976, 0), (0.23, 0.23, 0.23))
    ring(brass, (0, 19.264, 0), 0.84, 0.04)
    box(navy, (0, 21.03, 0), (4.7, 0.28, 4.7), 0.081)
    lathe(
        teal,
        origin,
        [
            (3.23, 21.12),
            (2.82, 21.33),
            (2, 21.54),
            (1.27, 21.95),
            (0.89, 22.44),
            (0.51, 22.78),
            (0.2, 23.04),
        ],
        8,
    )
    for j in range(8):
        with transform(rot=(0, pi * j / 4, 0)):
            tube(
                jade,
                [
                    (0, y, r)
                    for r, y in [
                        (3.23, 21.12),
                        (2.82, 21.33),
                        (2, 21.54),
                        (1.27, 21.95),
                        (0.89, 22.44),
                        (0.51, 22.78),
                        (0.2, 23.04),
                    ]
                ],
                0.052,
                5,
            )
    finial(0, 22.95, 0, 1.17)
    band(brass, 23.31, 0.063, 1.28, n=8)
    post(gold, (-1.2, 24, 0), (1.11, 24, 0), 0.061, n=7)
    post(gold, (1.07, 24, 0), (1.59, 24, 0), 0.241, 0, 6)
    ell(lemon, (0, 24.58, 0), (0.16, 0.16, 0.16), 8, 4)
    for y in (23.84, 24.17):
        box(coral, (-1, y, 0), (0.71, 0.32, 0.1), rot=(0, 0, 0.5 if y < 24 else -0.5))


def lighthouse():
    asset("Light")
    # A splayed granite foot, alternating limewash and signal paint.
    lathe(shade, origin, [(2.99, 0), (2.99, 0.43), (2.79, 0.52), (2.72, 1.26), (2.47, 1.42)], 32)
    for k, c in enumerate([ivory, red, milk, red, milk]):
        bottom, top = 2.48 - 0.17 * k, 2.48 - 0.17 * (k + 1)
        band(c, 1.26 + k * 2.21, top, 2.217, bottom, 32)
    for i in range(4):
        with transform(rot=(0, i * pi / 2, 0)):
            for k in range(2):
                y = 5.3 + i * 0.67 + k * 3.92
                r = 2.48 - (y - 1.26) * 0.17 / 2.21
                roundel(navy, 0, y, r + 0.08, 0.374, 0.21)
                roundel(sky, 0, y, r + 0.085, 0.21)
                ring(gold, (0, y, r + 0.1), 0.285, 0.057, "z", 14, 6)
                with detail():
                    box(milk, (-0.06, y + 0.076, r + 0.099), (0.14, 0.05, 0.02), rot=(0, 0, 0.73))
            with detail():
                for j in range(4):
                    with transform(rot=(0, j * pi / 8, 0)):
                        box(stone, (0, 0.795, 2.75), (1.044, 0.52, 0.18), 0.045)
                        post(navy, (0, 11.86, 1.61), (0, 13.094, 2.43), 0.077, 0.134, 6)
    box("f2dea9", (0, 1.58, 2.343), (2.01, 2.98, 0.681), 0.125)
    window(0, 0.5, 2.704, 0.847, 2.484, True)
    for k in range(2):
        box(stone, (0, 0.122 + 0.236 * k, 2.85 - k * 0.11), (2.32, 0.264, 0.661), 0.036)
    roundel(red, 0, 3.776, 2.46, 0.39, 0.44)
    lathe(
        navy,
        origin,
        [
            (1.61, 12.1),
            (1.831, 12.45),
            (2.43, 13),
            (2.57, 13.17),
            (2.57, 13.39),
            (1.52, 13.42),
            (1.51, 14.09),
            (1.32, 14.35),
        ],
        32,
    )
    ring(ivory, (0, 13.19, 0), 2.554, 0.074)
    for j in range(20):
        with transform(rot=(0, j * pi / 10, 0)):
            post(navy, (0, 13.28, 2.45), (0, 14.414, 2.45), 0.05, n=6)
            if j % 2 == 0:
                post(ink, (0, 14.25, 1.33), (0, 16.36, 1.33), 0.086, n=7)
    for h, c in [(13.91, navy), (14.426, gold)]:
        ring(c, (0, h, 0), 2.449, 0.063)
    band(lemon, 14.27, 1.28, 2.14, n=20)
    with detail():
        for i in range(10):
            ring(milk, (0, 14.4 + i * 0.2, 0), 1.28, 0.036, n=20, sides=5)
    lathe(wine, origin, [(1.47, 16.29), (1.872, 16.427), (1.81, 16.586)], 24)
    lathe(
        red,
        origin,
        [(1.81, 16.586), (1.51, 16.84), (1.19, 17.24), (0.66, 17.62), (0.23, 17.78), (0, 17.842)],
        24,
    )
    finial(0, 17.73, 0, 0.875)


def whale():
    # Turn the tail up and away, then swell into a rounded forehead.
    # Each row gives depth, lateral shift, altitude and the two section radii.
    sections = [
        (-2.42, 0.99, 4.67, 0.028, 0.029),
        (-2.34, 0.91, 4.46, 0.208, 0.293),
        (-2.28, 0.82, 4.18, 0.27, 0.405),
        (-2.1, 0.66, 3.79, 0.321, 0.421),
        (-1.89, 0.52, 3.49, 0.43, 0.46),
        (-1.56, 0.34, 3.28, 0.68, 0.592),
        (-1.13, 0.18, 3.29, 1.07, 0.89),
        (-0.68, 0.071, 3.41, 1.32, 1.113),
        (-0.24, 0.006, 3.49, 1.49, 1.263),
        (0.16, 0, 3.51, 1.56, 1.29),
        (0.62, 0, 3.508, 1.529, 1.25),
        (0.98, 0, 3.53, 1.396, 1.162),
        (1.31, 0, 3.554, 1.146, 0.96),
        (1.516, 0, 3.561, 0.832, 0.683),
        (1.659, 0, 3.587, 0.422, 0.355),
        (1.701, 0, 3.472, 0.008, 0.009),
    ]
    skin = []
    colors = []
    for i, (z, cx, cy, w, h) in enumerate(sections):
        skin.append([(cx + w * cos(j * tau / 32), cy + h * sin(j * tau / 32), z) for j in range(32)])
        if i:
            for j in range(32):
                colors.append(
                    "ddf9ed" if 18 <= j < 30 and 4 < i else "549fc0" if 16 <= j < 32 else "4696c6"
                )
    grid(colors, skin, close=True, caps=True)
    for s in (-1, 1):
        # Swept, lenticular flukes, all local rings run around x.
        for blade in [
            [
                (0.91, 4.43, -2.29, 0.116, 0.182),
                (0.91 + 0.38 * s, 4.56, -2.3, 0.285, 0.375),
                (0.91 + 0.72 * s, 4.72, -2.31, 0.29, 0.34),
                (0.91 + s, 4.94, -2.38, 0.19, 0.213),
                (0.91 + 1.153 * s, 5.308, -2.46, 0.011, 0.014),
            ],
            [
                (s * 1.07, 3.1, 0.31, 0.137, 0.26),
                (s * 1.35, 3.04, 0.2, 0.266, 0.48),
                (s * 1.7, 2.923, -0.05, 0.265, 0.52),
                (s * 2, 2.93, -0.375, 0.176, 0.4),
                (s * 2.26, 3.155, -0.719, 0.02, 0.022),
            ],
        ]:
            grid(
                "3288b8",
                [
                    [(x, y + h * cos(j * tau / 12), z + d * sin(j * tau / 12)) for j in range(12)]
                    for x, y, z, h, d in blade
                ],
                close=True,
                caps=True,
            )
        with transform((s * 0.765, 3.612, 1.548), rot=(0, s * 0.45, 0)):
            ell(black, origin, (0.177, 0.21, 0.11), 20, 12)
            ell("53799a", (0.015, -0.08, 0.068), (0.108, 0.083, 0.031), 12, 6)
            ell(milk, (0.055, -0.047, 0.109), (0.018, 0.02, 0.009), 8, 5)
            ell(milk, (-0.043, 0.077, 0.104), (0.05, 0.061, 0.026), 8, 5)
        ell("ff9583", (s * 0.962, 3.344, 1.402), (0.21, 0.085, 0.044), 12, 6, (0, s * 0.633, 0))
        with detail():
            for i in range(3):
                ell(
                    sky,
                    (s * (0.611 + 0.216 * i), 4.425 - 0.051 * i, -0.576),
                    (0.119 - 0.013 * i, 0.051, 0.157),
                    10,
                    5,
                    (0, 0, -s * 0.53),
                )
    tube(
        black,
        [
            (v * 0.354, 3.376 + 0.141 * v * v, 1.711 - 0.038 * v * v)
            for v in [i * 0.125 for i in range(-8, 9)]
        ],
        0.038,
    )
    ring(gold, (0, 4.793, 0), 0.212, 0.05, n=18)
    band(teal, 4.776, 0.18, 0.073, n=18)


def shell():
    """A fluted scallop with a gilded crest and a luminous pearl."""

    def point(i, j):
        a = (i - 8) * 0.129
        h = (j / 4) * (0.209 + 0.015 * cos(i * pi))
        return h * sin(a), 0.346 + h * cos(a), 3.839 + 0.042 * j / 4 + 0.021 * cos(i * pi) * j / 4

    grid("ffd27a", [[point(i, j) for i in range(17)] for j in range(5)])
    tube(brass, [point(i, 4) for i in range(17)], 0.013, 5)
    ell("fff197", (0, 0.356, 3.879), (0.069, 0.069, 0.056), 10, 6)


def wave_bowl(d):
    # The upper rim dips to the eight weirs between the brass spouts.
    r, y, count = d["lip"], d["overflow"], d["count"]
    lathe(
        "1d627d",
        origin,
        [
            (0.61, 0.76),
            (0.86, 0.881),
            (0.86, 0.957),
            (0.676, 1.091),
            (0.527, 1.262),
            (0.566, 1.467),
            (0.836, 1.631),
            (0.719, 1.72),
            (0.015, 1.71),
        ],
        48,
    )
    for h, w in [(0.967, 0.84), (1.146, 0.639), (1.436, 0.561), (1.639, 0.779)]:
        ring(gold, (0, h, 0), w, 0.048, n=48)

    # Underside flutes emerge from a rosette and open out into a lip.
    def row(w, h, a, b=0):
        out = []
        for j in range(128):
            t = tau * j / 128
            scallop = (0.5 + 0.5 * cos(count * t)) ** 0.8
            v = w + a * (0.5 + 0.5 * cos(2 * count * t))
            out.append((v * sin(t), h + scallop * b, v * cos(t)))
        return out

    grid(
        "219998",
        [
            row(0.558, 1.393, 0),
            row(0.762, 1.522, 0.11),
            row(1.352, 1.694, 0.135),
            row(1.618, 1.904, 0.103),
            row(1.743, 2.096, 0.041),
            row(1.794, 2.157, 0.0),
        ],
        close=True,
    )
    grid(
        "fff0cc",
        [
            row(1.748, 2.079, 0),
            row(r - 0.014, y - 0.113, 0.01),
            row(r, y - 0.046, 0, 0.13),
            row(r - 0.096, y - 0.045, 0, 0.14),
            row(1.627, y - 0.166, 0, 0.015),
            row(0.04, 1.891, 0),
        ],
        close=True,
    )
    tube(gold, row(r, y - 0.032, 0, 0.136), 0.032, n=7, closed=True)
    ring(brass, (0, 2.134, 0), r - 0.016, 0.026, n=88)
    with detail():
        for i in range(count * 2):
            with transform(rot=(0, (i + 0.5) * tau / (count * 2), 0)):
                tube(
                    "81dacc",
                    [(0, 1.548, 0.774), (0, 1.706, 1.387), (0, 1.921, 1.66), (0, 2.07, 1.76)],
                    0.035,
                    n=6,
                )
                ell("fff197", (0, 1.991, 1.814), (0.05, 0.059, 0.049), 8, 5)
        for i in range(count):
            with transform(rot=(0, tau * i / count, 0)):
                ell("fff090", (0, 2.257, r), (0.081, 0.094, 0.059), 10, 6)
                ring(brass, (0, 2.257, r), 0.104, 0.019, "z", 12)
    # Turquoise breaking waves lift the whale above the bowl.
    lathe(
        "147990",
        origin,
        [(0.815, 2.081), (0.81, 2.29), (0.627, 2.556), (0.712, 2.728), (0.01, 2.771)],
        36,
    )
    for i in range(count):
        with transform(rot=(0, tau * i / count, 0)):
            height = 0.08 * sin(i * 2.42)
            profile = [
                (-0.288, 2.104, 0.714, 0.261),
                (-0.119, 2.306, 0.821, 0.28),
                (0.006, 2.55, 0.884, 0.221),
                (0.176, 2.741 + height, 0.965, 0.155),
                (0.335, 2.79 + height, 1.016, 0.1),
                (0.418, 2.752 + height, 1.128, 0.062),
                (0.407, 2.634 + height, 1.179, 0.004),
            ]
            rows = []
            for j, (x, h, z, w) in enumerate(profile):
                a = [0, 0.15, 0.39, 0.81, 1.416, 2.22, 2.94][j]
                rows.append(
                    [
                        (x + w * sin(t) * cos(a), h - w * sin(a) * sin(t), z + w * cos(t))
                        for t in [tau * k / 12 for k in range(12)]
                    ]
                )
            grid(
                [c for c in (sea, jade, "53d4d7", "92eeed", milk, milk) for _ in range(12)],
                rows,
                close=True,
                caps=True,
            )
            ell(milk, (0.176, 2.612 + height, 1.196), (0.048, 0.069, 0.055), 8, 5)


def fountain(sculpture=whale):
    import json

    with open("src/fountain.json") as fp:
        d = json.load(fp)
    asset("Fountain")
    # Recess the tiled pool below the water. Only the dry coping keeps snow.
    lathe(
        "357896",
        origin,
        [
            (0, 0),
            (3.964, 0),
            (4, 0.11),
            (4, 0.165),
            (3.949, 0.223),
            (3.837, 0.247),
            (3.786, 0.34),
            (3.787, 0.595),
            (3.855, 0.686),
            (3.93, 0.749),
            (3.592, 0.773),
            (3.54, 0.436),
            (0, 0.436),
        ],
        96,
    )
    lathe(
        "fff0cd",
        origin,
        [(3.938, 0.091), (3.978, 0.128), (3.97, 0.21), (3.876, 0.303), (3.809, 0.328)],
        96,
    )
    lathe("19556c", origin, [(3.805, 0.307), (3.818, 0.49), (3.809, 0.651)], 96)
    lathe(
        "fff3d8",
        origin,
        [
            (3.812, 0.62),
            (3.912, 0.696),
            (3.951, 0.753),
            (3.959, 0.918),
            (3.919, 0.987),
            (3.863, 1.013),
            (3.68, 1.013),
            (3.593, 0.952),
            (d["basin"], 0.836),
            (3.546, 0.49),
        ],
        96,
    )
    for h, w, tone, b in [
        (0.313, 3.826, gold, 0.034),
        (0.628, 3.838, gold, 0.048),
        (0.765, 3.95, brass, 0.024),
        (0.904, 3.952, gold, 0.021),
        (0.893, 3.565, jade, 0.029),
    ]:
        ring(tone, (0, h, 0), w, b, n=96)
    with detail():
        for i in range(48):
            with transform(rot=(0, (i + 0.5) * tau / 48, 0)):
                box("ad916c", (0, 1.015, 3.772), (0.019, 0.006, 0.197))
                # Two enamel waves run around the drum as an inlaid braid.
                for sign in [-1, 1]:
                    tube(
                        "55ceb8" if sign == 1 else "58a6bb",
                        [
                            (
                                0.249 * k / 4,
                                0.471 + sign * 0.098 * sin(pi * k / 4 + i * pi),
                                3.824 - 0.009 * (k / 4) ** 2,
                            )
                            for k in range(-4, 5)
                        ],
                        0.021,
                        5,
                    )
            with transform(rot=(0, i * tau / 48, 0)):
                if i % 3 == 0:
                    shell()
                else:
                    box("ffda83", (0, 0.477, 3.84), (0.076, 0.076, 0.03), rot=(0, 0, pi / 4))
        for i in range(32):
            with transform(rot=(0, tau * i / 32, 0)):
                ell("fff090", (0, 0.833, 3.958), (0.043, 0.045, 0.028), 8, 5)
    for i in range(d["count"]):
        with transform(rot=(0, tau * i / d["count"], 0)):
            r = d["inlet"]
            lathe(
                brass,
                (0, 0, r),
                [
                    (0.184, 0.524),
                    (0.19, 0.826),
                    (0.142, 0.928),
                    (0.084, d["spout"]),
                    (0.037, d["spout"]),
                ],
                18,
            )
            ring(gold, (0, 0.914, r), 0.159, 0.029, n=18)
            ring(lemon, (0, d["spout"] - 0.02, r), 0.092, 0.022, n=16)
            ell("fff197", (0, 0.958, r + 0.127), (0.041, 0.041, 0.035), 8, 5)
    wave_bowl(d)
    with transform((0, d["blowhole"] - 4.86 * 0.87, 0), scale=(0.87, 0.87, 0.87)):
        sculpture()
        # Crown around the blowhole, with a jewel set into each point.
        lathe(brass, origin, [(0.339, 4.693), (0.358, 4.814), (0.302, 4.861), (0.13, 4.864)], 32)
        ring(lemon, (0, 4.83, 0), 0.342, 0.038, n=32)
        for i in range(6):
            with transform(rot=(0, tau * i / 6, 0)):
                grid(
                    gold,
                    [
                        [(-0.18, 4.798, 0.29), (0, 4.798, 0.337), (0.18, 4.798, 0.29)],
                        [(-0.08, 4.918, 0.339), (0, 4.989, 0.36), (0.08, 4.918, 0.339)],
                        [(-0.024, 5.067, 0.38), (0, 5.093, 0.392), (0.024, 5.067, 0.38)],
                    ],
                )
                ell("fff197", (0, 5.09, 0.388), (0.061, 0.067, 0.06), 9, 6)
                ell("48c9c9", (0, 4.884, 0.358), (0.067, 0.079, 0.044), 8, 6)


def drums():
    # Bass drum and two suspended toms, stool and cymbal tripods.
    roundel(red, 0, 0.706, 0.51, 0.682, 1, 24)
    roundel(milk, 0, 0.706, 0.538, 0.606, 0.04, 24)
    ring(brass, (0, 0.706, 0.547), 0.639, 0.055, "z", 24)
    roundel(teal, 0, 0.706, 0.544, 0.31, 0.022, 24)
    ell(milk, (0, 0.658, 0.55), (0.135, 0.107, 0.01), 10, 5)
    for j in range(3):
        roundel(milk, 0.14 * (j - 1), 0.805 + 0.052 * (j % 2), 0.56, 0.049, 0.019, 8)
    with detail():
        post(navy, (0, 0, -0.955), (0, 0.567, -0.955), 0.07)
        post(black, (0, 0.567, -0.955), (0, 0.721, -0.955), 0.39)
        for s in [-1, 1]:
            x = s * 0.44
            post(brass, (x, 0.02, 0), (x, 1.31, 0), 0.052, n=6)
            post(coral, (x, 1.115, 0), (x, 1.575, 0), 0.375, n=12)
            ring(gold, (x, 1.17, 0), 0.371, 0.036, n=12)
            post(ivory, (x, 1.574, 0), (x, 1.616, 0), 0.38, n=12)
            x = s * 1.156
            h = 1.679 + s * 0.193
            post(navy, (x, 0, 0.2), (x, h + 0.124, 0.2), 0.034, n=6)
            for i in range(3):
                a = pi * i * 2 / 3
                post(navy, (x, 0.47, 0.2), (x + 0.3 * sin(a), 0.026, 0.2 + 0.3 * cos(a)), 0.038, n=5)
            ell(gold, (x, h, 0.2), (0.441, 0.069, 0.441), 15, 5, (0, 0, 0.19 * s))


def instrument():
    # Seafoam electric guitar.
    ell(jade, (0, 0.41, 0), (0.424, 0.419, 0.131))
    ell(jade, (-0.064, 0.834, 0), (0.33, 0.411, 0.118))
    ell(ivory, (0.08, 0.557, 0.093), (0.252, 0.348, 0.045))
    box(brass, (0, 1.576, 0), (0.174, 1.684, 0.119), 0.025)
    box(ink, (0, 1.533, 0.074), (0.146, 1.657, 0.025))
    ell(gold, (0, 2.426, 0), (0.154, 0.32, 0.093), 8, 5, (0, 0, -0.21))
    for i in range(6):
        box(stone, (0, 2.121 - 0.136 * i, 0.087), (0.142, 0.02, 0.024))
    for i in range(3):
        box(brass, (0, 2.344 + i * 0.12, 0), (0.406, 0.041, 0.046))
        box(navy, (0, 0.4 + 0.211 * i, 0.14), (0.244, 0.08, 0.036))
        tube(
            milk,
            [(0.044 * (i - 1), y, z) for y, z in [(0.415, 0.165), (1.32, 0.102), (2.423, 0.093)]],
            0.008,
            n=4,
        )


def stage():
    asset("Stage")
    # Elliptical pier with concentric gilded mouldings and cut cedar planks.
    with transform(scale=(1, 1, 0.54)):
        lathe(
            navy,
            origin,
            [
                (6.48, 0),
                (6.46, 0.221),
                (6.27, 0.32),
                (6.27, 0.905),
                (6.405, 1.02),
                (6.41, 1.16),
                (0, 1.186),
            ],
            48,
        )
        for y, r, c in [(0.26, 6.36, jade), (0.891, 6.282, gold), (1.086, 6.39, brass)]:
            ring(c, (0, y, 0), r, 0.078, n=48)
    # Each plank's end faces are chords of the platform ellipse.
    for i in range(26):
        z1, z2 = (i - 13) * 0.26 + 0.009, (i - 12) * 0.26 - 0.009
        a, b = (6.298 * sqrt(1 - (z / 3.4) ** 2) for z in (z1, z2))
        mesh(
            ["c87d50", "d78e5c", "d48354"][i % 3],
            [(x, y, z) for y in (1.159, 1.197) for x, z in ((-a, z1), (-b, z2), (b, z2), (a, z1))],
            [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)],
        )
    with detail():
        for i in range(34):
            a = i * tau / 34
            ell(lemon, (6.26 * sin(a), 0.57, 3.375 * cos(a)), (0.092, 0.092, 0.092), 7, 4)

    def shell_point(t, f, back=False):
        # The lip of each scallop rolls forward slightly. Closely spaced
        # ribs at the hinge spread out to a different pitch at the crown.
        a = (f / 9 - 0.5) * pi * 0.95
        lobe = abs(sin(pi * f)) ** 0.72
        r = t * (0.947 + 0.053 * lobe)
        x = 6.57 * sin(a) * r
        y = 1.36 + (7.16 * cos(a) + 0.41) * r
        z = -2.74 + 4.21 * t**2 - 0.32 * lobe * t - (0.243 if back else 0)
        return (x, y, z)

    for i in range(9):
        shell = []
        paint = []
        for k in range(10):
            t = 0.005 + 0.995 * k / 9
            shell.append(
                [shell_point(t, i + j / 8) for j in range(9)]
                + [shell_point(t, i + j / 8, True) for j in range(8, -1, -1)]
            )
            if k:
                paint.extend(
                    [
                        ["86dcd6", "60c9ca", "4fb9c5"][2 - k // 4]
                        if i % 2 == 0
                        else ["acecdb", "77d2c9", "59b9c2"][2 - k // 4]
                    ]
                    * 8
                    + [ivory]
                    + [teal if i % 2 else "258998"] * 8
                    + [ivory]
                )
        grid(paint, shell, close=True, caps=True)
        tube(ivory, [shell_point(k / 9, i) for k in range(10)], 0.109)
        tube(gold, [shell_point(1, i + j / 8) for j in range(9)], 0.149)
        if i % 2 == 0:
            x, y, z = shell_point(1, i + 0.5)
            ell(lemon, (x, y, z), (0.241, 0.241, 0.241), 10, 6)
    tube(ivory, [shell_point(k / 9, 9) for k in range(10)], 0.109)
    for edge in (0, 9):
        for t in (0.45, 0.87):
            x, y, z = shell_point(t, edge)
            post(teal, (x, 1.18, z), (x, y, z), 0.147, 0.102, n=8)
    # Two strings of individually socketed lights, hanging from the lip.
    for s in (-1, 1):

        def festoon(t):
            return (5.59 * s * t, 8.37 - t * 3.43 - 1.29 * sin(t * pi), 1.576)

        tube(ink, [festoon(i / 14) for i in range(15)], 0.038, n=5)
        with detail():
            for j in range(11):
                x, y, z = festoon((j + 0.5) / 11)
                post(navy, (x, y, z), (x, y - 0.196, z), 0.048, n=6)
                ell([lemon, milk, "ff9a6d"][j % 3], (x, y - 0.234, z), (0.12, 0.147, 0.12), 8, 5)
        with transform((s * 4.73, 1.18, 0.58), rot=(0, s * 0.173, 0)):
            box(ink, (0, 1.323, 0), (1.373, 2.63, 1.15), 0.116)
            for h, r in [(0.786, 0.516), (1.964, 0.369)]:
                roundel(black, 0, h, 0.62, r)
                ring(gold, (0, h, 0.648), r, 0.052, "z", 18, 6)
                roundel(navy, 0, h, 0.688, 0.6 * r)
                roundel(ink, 0, h, 0.743, 0.354 * r)
            with detail():
                for j in (-1, 1):
                    with transform((0.372 * j, 2.768, 0), rot=(-0.518, 0, 0)):
                        roundel(navy, 0, 0, 0.38, 0.286, 0.711, 12)
                        roundel(lemon, 0, 0, 0.401, 0.212, 0.09, 12)

    with transform((0, 1.195, -0.415)):
        drums()
    # Marquee hangs from a central scallop.
    for s in (-1, 1):
        post(brass, (0.53 * s, 8.488, 1.265), (0.53 * s, 6.4, 1.338), 0.035, n=5)
    roundel(navy, 0, 6.35, 1.47, 1.127, 0.274, 32)
    ring(gold, (0, 6.35, 1.47), 1.113, 0.083, "z", 32)
    for s in (-1, 1):
        ell(
            milk, (0.364 * s - 0.15, 6.091 + s * 0.08, 1.52), (0.24, 0.17, 0.067), 10, 6, (0, 0, 0.37)
        )
        box(milk, (0.364 * s, 6.445 + s * 0.08, 1.526), (0.118, 0.739, 0.095))
    box(milk, (0, 6.787, 1.526), (0.817, 0.184, 0.095), rot=(0, 0, 0.201))

    with detail():
        with transform((-2.819, 1.204, 0.553), rot=(0, 0.16, 0)):
            for s in (-1, 1):
                post(ink, (0.769 * s, 0, 0.1), (-0.769 * s, 1.27, 0.1), 0.07, n=6)
            box(ink, (0, 1.34, 0), (2.517, 0.25, 0.767), 0.05)
            for i in range(19):
                x = (i - 9) * 0.118
                box(milk, (x, 1.485, 0.14), (0.11, 0.074, 0.384))
                if i % 7 not in (2, 6):
                    box(black, (x + 0.055, 1.554, 0.056), (0.062, 0.08, 0.22))
        with transform((2.872, 1.257, 0.725), rot=(0, -0.24, -0.227)):
            instrument()
        for x in [-1.4, 1.4]:
            post(navy, (x, 1.192, 1.773), (x, 3.55, 1.773), 0.038, n=6)
            post(black, (x, 1.192, 1.773), (x, 1.294, 1.773), 0.282, 0.23)
            post(ink, (x, 3.625, 1.486), (x, 3.483, 1.928), 0.092, 0.058)
            ell(black, (x, 3.625, 1.486), (0.133, 0.133, 0.133))


def football():
    """Round the panels of a truncated icosahedron into a stitched ball."""
    from itertools import combinations

    phi = (1 + sqrt(5)) / 2
    ico = [Vector(v) for s in (-1, 1) for b in (-phi, phi) for v in [(0, s, b), (s, b, 0), (b, 0, s)]]
    verts, faces, paint, indices = [], [], [], {}

    def panel(c, border):
        pts = [p.normalized() for p in border]
        center = sum(pts, Vector()).normalized()
        point_index = len(verts)
        verts.append(center * 1.048)
        edges = []
        for p in pts:
            key = tuple(p)
            if key not in indices:
                indices[key] = len(verts)
                verts.append(p)
            edges.append(indices[key])
        for j in range(len(edges)):
            faces.append((edges[j], edges[(j + 1) % len(edges)], point_index))
            paint.append(c)

    for a in ico:
        u = a.orthogonal().normalized()
        v = a.normalized().cross(u)
        near = [b for b in ico if abs((b - a).length - 2) < 0.0001]
        near.sort(key=lambda b: atan2(v.dot(b), u.dot(b)))
        panel(ink, [a * 2 + b for b in near])
    for a, b, c in combinations(ico, 3):
        if max((a - b).length, (b - c).length, (c - a).length) > 2.001:
            continue
        if (b - a).cross(c - a).dot(a) < 0:
            b, c = c, b
        panel(milk, [a * 2 + b, b * 2 + a, b * 2 + c, c * 2 + b, c * 2 + a, a * 2 + c])
    mesh(paint, verts, faces, True)


def stadium():
    asset("Stadium")

    # A rounded rectangle described by one family of superellipses. The risers
    # and the fabric eaves use the same angular subdivisions as the footings.
    def outline(a, r, h):
        x, z = sin(a), cos(a)
        return (
            copysign(abs(x) ** 0.69, x) * (11.818 + r),
            h,
            copysign(abs(z) ** 0.69, z) * (7.171 + r),
        )

    def layer(color, profile):
        grid(
            color, [[outline(j * tau / 72, r, h) for j in range(72)] for r, h in profile], close=True
        )

    layer(
        navy,
        [
            (-0.5, 0),
            (-0.5, 0.557),
            (-1.004, 1),
            (-1, 3.85),
            (0.24, 4.55),
            (0.24, 4.96),
            (0.011, 5.072),
            (-3.22, 3.375),
        ],
    )
    layer(stone, [(-0.476, 0), (-0.472, 0.481), (-0.516, 0.675), (-1, 1.03)])
    layer(teal, [(-0.94, 1.03), (-0.94, 3.774), (-0.878, 3.895)])
    layer(gold, [(-0.955, 3.719), (-0.787, 3.903), (-0.802, 4.008)])
    layer(milk, [(-0.644, 3.965), (0.413, 4.415), (0.414, 4.578), (0.034, 4.647)])
    layer(jade, [(0.262, 4.622), (0.296, 4.976), (0.035, 5.189)])
    layer(navy, [(0.025, 5.154), (0.038, 6.36), (-0.214, 6.36), (-0.54, 5.018)])
    for i in range(36):
        a = i * tau / 36
        if abs(sin(a)) < 0.137:
            continue
        lower = outline(a, -0.904, 0.63)
        mid = outline(a, -0.545, 3.94)
        upper = outline(a, 0.166, 6.852)
        post(ivory, lower, mid, 0.211, 0.309, 6)
        post(ivory, mid, upper, 0.309, 0.122, 6)
        with detail():
            for k in range(2):
                b = a + k * tau / 72
                post(navy, outline(b, -0.929, 0.7), outline(b, -0.929, 3.735), 0.078, n=5)
            post(ink, upper, outline(a, -1.74, 7.593), 0.078, n=6)
            if i % 2:
                post(gold, outline(a, 0.13, 6.01), outline(a, 0.13, 7.27), 0.061, n=5)
                x, y, z = outline(a, 0.148, 7.29)
                ell(lemon, (x, y, z), (0.131, 0.131, 0.131), 8, 5)
    # Concentric raked tiers and individual seating blocks.
    for j in range(4):
        r, y = -3.495 + j * 0.753, 3.365 + j * 0.525
        layer(ivory, [(r + 0.759, y + 0.525), (r, y + 0.525), (r, y)])
        with detail():
            for i in range(40):
                c = (red, coral, red, "f5b451", gold, "ffc459", jade, sea, teal, sea)[i % 10]
                if i % 5 == 0:
                    continue
                levels = [
                    (r + 0.68, y + 0.541),
                    (r + 0.15, y + 0.541),
                    (r + 0.15, y + 0.736),
                    (r + 0.516, y + 0.736),
                    (r + 0.556, y + 0.993),
                    (r + 0.68, y + 0.993),
                ]
                grid(
                    c,
                    [[outline((i + t) * tau / 40, x, h) for x, h in levels] for t in (0.019, 0.981)],
                    close=True,
                    caps=True,
                )
    # Mown pitch with inset lines and goal frames.
    layer("56be76", [(-3.195, 3.37), (-5.87, 3.37)])
    box("66bd62", (0, 3.312, 0), (16.24, 0.13, 6.374))
    with detail():
        for j in range(4):
            box("7cc952", (-5.812 + j * 3.319, 3.38, 0), (1.668, 0.03, 5.816))
        for s in (-1, 1):
            box(milk, (0, 3.41, s * 2.897), (13.294, 0.027, 0.085))
            box(milk, (6.632 * s, 3.41, 0), (0.085, 0.027, 5.836))
            tube(
                milk,
                [
                    (6.64 * s, 3.405, -0.897),
                    (6.638 * s, 4.402, -0.897),
                    (6.638 * s, 4.402, 0.897),
                    (6.64 * s, 3.405, 0.897),
                ],
                0.054,
            )
        ring(milk, (0, 3.426, 0), 1.277, 0.036, n=20)
        box(milk, (0, 3.411, 0), (0.085, 0.027, 5.836))

    # A tensioned roof divided into 36 shaded bays. Arched cutouts on both
    # long sides frame the club crest and scoreboard.
    for i in range(36):
        if i in [0, 1, 16, 17, 18, 19, 34, 35]:
            continue
        section = []
        for t in (0, 0.13, 0.41, 0.77, 1):
            row = []
            for j in range(5):
                a = (i + j / 4) * tau / 36
                h = (
                    6.9
                    + 0.872 * sin(a) ** 2
                    + 0.973 * t
                    + 0.164 * sin(pi * j / 4)
                    - 0.31 * sin(pi * t)
                )
                row.append(outline(a, 0.542 - 2.77 * t, h))
            section.append(row)
        paint = (red if i < 18 else sea) if i % 2 else ivory
        under = (wine if i < 18 else teal) if i % 2 else stone
        grid(
            ([paint] * 4 + [ivory] + [under] * 4 + [ivory]) * 4,
            [row + [(x, y - 0.117, z) for x, y, z in reversed(row)] for row in section],
            close=True,
            caps=True,
        )
        for k in (0, -1):
            tube(gold if k == 0 else milk, section[k], 0.105, n=5)
        with detail():
            tube(milk, [row[0] for row in section], 0.054, n=5)
            post(ink, outline(i * tau / 36, 0.153, 6.269), section[0][0], 0.089, n=6)

    # Waving pennants on either side of the north and south entries.
    for j in range(2):
        with transform(rot=(0, j * pi, 0)):
            for side in (-1, 1):
                x = side * 5.81
                post(navy, (x, 4.37, 6.514), (x, 9.785, 6.514), 0.056, n=7)
                ell(gold, (x, 9.802, 6.514), (0.129, 0.129, 0.129), 7, 5)
                flag = []
                for k in range(9):
                    t = k / 8
                    y = 9.157 + 0.133 * sin(t * tau - 0.65)
                    dy = 0.482 * (1 - 0.97 * t)
                    z = 6.514 + 0.223 * sin(t * tau + 0.33 * side)
                    flag.append(
                        [
                            (x + side * t * 1.79, y + a * dy, z + b * 0.024)
                            for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))
                        ]
                    )
                grid(coral if side > 0 else sea, flag, close=True, caps=True)
            box(ink, (0, 2.095, 6.508), (7.646, 4.113, 1.935), 0.192)
            for s in (-1, 1):
                box(ivory, (s * 3.678, 2.429, 6.858), (0.697, 4.79, 1.586), 0.101)
                box(gold, (s * 3.681, 0.451, 6.861), (0.798, 0.872, 1.791), 0.082)
                box(glass, (s * 1.583, 1.684, 7.495), (3.088, 3.225, 0.078))
            with detail():
                for k in range(-4, 5):
                    box(jade, (k * 0.801, 1.664, 7.551), (0.086, 3.227, 0.086))
                    box(gold, (k * 0.801, 1.3, 7.604), (0.157, 0.43, 0.069))
                box(teal, (0, 3.279, 7.576), (6.471, 0.148, 0.149))
            box(red, (0, 3.805, 6.958), (8.513, 0.297, 2.47), 0.087)
            box(navy, (0, 4.869, 7.164), (8.252, 1.83, 1.752), 0.25)
            box(teal, (0, 4.899, 7.918), (7.844, 1.484, 0.343), 0.113)
            if j == 0:
                with detail():
                    label(milk, "BUMP BAY", (0, 4.939, 8.167), 0.948, 0.087)
            else:
                for x in [-1.6, 0, 1.6]:
                    crest = [
                        (x + sin(k * pi / 5) * r, 4.945 + cos(k * pi / 5) * r, z)
                        for z in [8.073, 8.191]
                        for k, r in enumerate([0.581, 0.277] * 5)
                    ]
                    mesh(
                        lemon,
                        crest,
                        [tuple(range(10)), tuple(range(10, 20))]
                        + [(k, (k + 1) % 10, 10 + (k + 1) % 10, k + 10) for k in range(10)],
                    )
                # Rear support also carries the inside-facing score panel.
                box(ink, (0, 7.307, 6.129), (5.899, 2.602, 0.609), 0.137)
                for s in (-1, 1):
                    box(navy, (s * 2.177, 6.477, 6.308), (0.286, 2.327, 0.262))
                    box(red if s == 1 else sea, (s * 1.439, 7.284, 5.799), (2.622, 2.193, 0.077))
                    with detail():
                        with transform((s * 1.436, 7.312, 5.695), scale=(0.548, 1, 1)):
                            ring(milk, origin, 0.729, 0.119, "z", 16, 5)
                continue
            # Winged football emblem, visible from the entrance esplanade.
            roundel(gold, 0, 6.626, 6.846, 1.917, 0.66, 32)
            with transform((0, 6.696, 6.899), (0.412, 0.253, 0), (1.718, 1.718, 1.718)):
                football()
            for s in (-1, 1):
                for k in range(3):
                    ell(
                        [gold, lemon, ivory][k],
                        ((2.223 + 0.34 * k) * s, 5.992 + 0.792 * k, 6.977),
                        (1.213 + 0.27 * k, 0.367, 0.252),
                        12,
                        6,
                        rot=(0, 0, s * 0.341),
                    )
    # Four pylons, each with a bank of hooded floodlamps.
    for x in (-8.913, 8.913):
        for z in (-5.073, 5.073):
            post(navy, (x, 3.966, z), (x, 10.997, z), 0.221, 0.136, 8)
            with transform((x, 11.019, z), (-0.211, -copysign(0.464, x), 0)):
                box(navy, origin, (3.059, 1.867, 0.631), 0.115)
                box(gold, (0, 0, 0.319), (2.91, 1.683, 0.099))
                for j in range(4):
                    for k in range(2):
                        roundel(milk, (j - 1.5) * 0.711, (k - 0.5) * 0.826, 0.477, 0.321, 0.142, 8)


def build():
    clock()
    stage()
    stadium()
    lighthouse()
    fountain()
