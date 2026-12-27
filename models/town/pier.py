"""Working waterfront, amusement wheel and public furniture."""

from kit import *
from random import Random

sea, ink, jade, brass, cream, red, white, wood, honey = (
    "138389",
    "203b54",
    "39c4b1",
    "ffb838",
    "fff1c8",
    "f35245",
    "fff9ef",
    "984f37",
    "dd9052",
)
r = Random(32)


def wheel():
    asset("Trestle")
    # Cantilever axle and twin rear trusses. The sweep in front of
    # the bearing stays clear for the open cabins and their passengers.
    for s in [-1, 1]:
        for j in [-1, 1]:
            x, z = s * (5.33 + 0.37 * j), -3.48 + 1.64 * j
            box(ink, (x, 0.44, z), (2.04, 0.88, 1.87), 0.19)
            post(sea, (x, 0.42, z), (0, 13.5, -3.39 + j * 0.24), 0.58, 0.31, 12)
            post(cream, (x, 0.6, z + 0.39), (0, 13.5, -3.23 + 0.33 * j), 0.157, n=8)
            for k in range(2):
                post(
                    brass,
                    (x - s * 0.26 * k, 0.78 + k * 0.85, z),
                    (x - s * (0.06 + 0.26 * k), 0.97 + k * 0.85, z),
                    0.66 - 0.03 * k,
                    n=12,
                )
        box(sea, (s * 5.3, 0.67, -3.48), (0.76, 0.89, 3.31), 0.1)
        post(cream, (0, 6, -3.49), (s * 3.8, 4.11, -3.43), 0.162)
    post(sea, (-3.8, 4.11, -3.43), (3.8, 4.11, -3.43), 0.235)
    post(ink, (0, 13.5, -4.1), (0, 13.5, -0.16), 0.62, n=18)
    asset("Orbit")
    for j in [-1, 1]:
        depth = -2.03 + 0.48 * j
        for radius, tone, thick in [(10, red, 0.2), (9, brass, 0.12), (2.2, sea, 0.16), (5.5, cream, 0.09)]:
            ring(tone, (0, 0, depth), radius, thick, "z", 72, 7)
        post(red, (0, 0, depth), (0, 0, depth + 0.48 * j), 1.64, n=32)
        ring(brass, (0, 0, depth + 0.51 * j), 1.44, 0.115, "z", 32)
        ell(brass, (0, 0, depth + 0.54 * j), (0.62, 0.59, 0.17))
        for k in range(12):
            a = tau * k / 12
            with transform(rot=(0, 0, a)):
                ell(cream, (0, 0.95, depth + 0.57 * j), (0.11, 0.25, 0.11), 6, 4)
                post(cream, (0, 1, depth), (0, 10, depth), 0.09, n=6)
                post(sea, (0, 2.2, depth), (4.5, 7.794, depth), 0.055, n=5)
                post(sea, (0, 2.2, depth), (-4.5, 7.794, depth), 0.055, n=5)
                with detail():
                    for k in range(4):
                        with transform(rot=(0, 0, k * pi / 24)):
                            ell("ffed88", (0, 10, depth + 0.18 * j), (0.13, 0.13, 0.12), 6, 4)
                            for s in [-1, 1]:
                                post(cream, (0, 10, depth), (s * 0.59, 8.98, depth), 0.038, n=4)
    for i in range(12):
        with transform(rot=(0, 0, tau * i / 12)):
            post(ink, (0, 10, -2.62), (0, 10, 0.02), 0.133)
            post(brass, (0, 9, -2.56), (0, 10, -0.46), 0.107)
            post(brass, (0, 9, -2.56), (0, 9, -1.39), 0.087)
    for i, c in enumerate([red, sea, brass, "ef6998"]):
        asset("Cabin" + str(i))
        box(c, (0, -1.31, 0), (2.65, 0.8, 2.21), 0.24)
        box(cream, (0, -0.95, 0), (2.78, 0.146, 2.3), 0.068)
        box(ink, (0, -0.86, 0), (2.46, 0.12, 1.94), 0.04)
        for s in [-1, 1]:
            for j in [-1, 1]:
                post(brass, (1.2 * s, -1, 1 * j), (1.04 * s, 1.67, j * 0.91), 0.065, n=7)
            box(cream, (0, -0.59, -0.76 * s), (2.21, 0.4, 0.34), 0.1)
            ring(white, (0, -1.29, s * 1.11), 0.22, 0.057, "z", 12)
        box(c, (0, 1.63, 0), (2.79, 0.49, 2.34), 0.22)
        box(cream, (0, 1.46, 0), (2.87, 0.13, 2.41), 0.045)
        ell(c, (0, 1.82, 0), (1.29, 0.25, 1.04), 14, 4)
        ell(brass, (0, 2.11, 0), (0.155, 0.22, 0.155), 7, 4)


def boards():
    # Modules seam along Z. Long trusses and drop rods carry the deck.
    for bridge in [True, False]:
        asset("Span" if bridge else "Wharf")
        for j in range(12):
            box(
                r.choice(["c27b48", "d69052", "e39d63", "db8951"]),
                (0, -0.12, 2.75 - 0.5 * j),
                (7, 0.24, 0.484),
                0.026,
            )
            with detail():
                for s in [-1, 1]:
                    post(
                        ink, (s * 2.8, -0.03, 2.75 - 0.5 * j), (s * 2.8, 0.006, 2.75 - 0.5 * j), 0.036, n=6
                    )
        for s in [-1, 1]:
            x = 3.34 * s
            box(ink, (x, -0.48, 0), (0.48, 0.6, 6), 0.075)
            box(brass, (x, -0.26, 0), (0.51, 0.12, 6))
            post(wood, (x, -4, -2.76), (x, 1.49, -2.76), 0.245, n=12)
            for y in [1.42, 0.22, -0.85]:
                post(cream, (x, y, -2.76), (x, y + 0.155, -2.76), 0.264, n=12)
            if bridge:
                for j in range(8):
                    post(sea, (x, 0, -2.76 + j * 0.75), (x, 1.21, -2.76 + j * 0.75), 0.072, n=7)
                for y in [0.24, 1.12, 1.32]:
                    box(cream if y != 1.32 else red, (x, y, 0), (0.24, 0.14, 6), 0.036)
            else:
                for j in range(3):
                    ring(honey, (x, 1.03 + j * 0.104, -2.76), 0.246, 0.06, "y", 12)
                tube(
                    cream,
                    [(x, 1.24 - 0.46 * sin(pi * j / 16), -2.76 + 6 * j / 16) for j in range(17)],
                    0.054,
                )
    asset("Rigging")
    for s in [-1, 1]:
        x = s * 3.38
        for j in [-1, 1]:
            z = j * 10
            for c, y, w, h in [
                (ink, 0.14, 1.43, 1),
                (sea, 1, 1, 7),
                (cream, 7, 0.95, 1),
                (red, 8, 1.29, 0.5),
            ]:
                box(c, (x, y + h / 2, z), (w, h, w), 0.09)
            ell(brass, (x, 8.75, z), (0.416, 0.485, 0.416))
        for i in range(-14, 15):

            def cable(z):
                return (x, 2.42 + 0.054 * z * z if abs(z) <= 10 else 7.82 - (abs(z) - 10) * 0.97, z)

            if i % 2 == 0:
                post(cream, (x, 1, i), cable(i), 0.06, n=6)
            if i % 2:
                ell(brass, cable(i), (0.178, 0.178, 0.178), 7, 4)
        tube(red, [cable(j * 0.5) for j in range(-32, 33)], 0.126, 9)
    asset("Rail")
    for i in [-2, 0]:
        lathe(
            cream,
            (i, 0, 0),
            [(0.23, 0), (0.22, 0.3), (0.16, 0.32), (0.16, 1.22), (0.24, 1.32), (0.24, 1.5), (0, 1.53)],
            8,
        )
        ell(brass, (i, 1.56, 0), (0.17, 0.17, 0.17), 7, 4)
    for y in [0.27, 1.29]:
        box(sea, (0, y, 0), (4, 0.16, 0.2), 0.038)
    for j in range(8):
        post(sea, (-2 + j / 2, 0.24, 0), (-2 + j / 2, 1.31, 0), 0.052, n=6)


def sailing():
    for boat in range(2):
        asset(["Yacht", "Skiff"][boat])
        # Curved clinker hull. Sections tighten towards the stem and transom.
        outline = [
            (-2.9, 0.09),
            (-2.55, 0.59),
            (-1.8, 1.05),
            (-0.71, 1.29),
            (0.35, 1.34),
            (1.4, 1.25),
            (2.37, 0.99),
            (2.54, 0.83),
        ]
        outline += [(z, -x) for z, x in outline[::-1]]

        def gunwale(y, w):
            return [(x * w, y + 0.056 * max(0, -z) ** 2, z * (0.77 + 0.23 * w)) for z, x in outline]

        n = len(outline)
        a = gunwale(-0.72, 0.46)
        for c, y, w in [
            (ink, -0.05, 0.79),
            (red if boat else sea, 0.36, 0.965),
            (cream, 0.51, 1.01),
            (wood, 0.65, 1.04),
            (honey, 0.665, 0.91),
        ]:
            b = gunwale(y, w)
            mesh(c, a + b, [(j, (j + 1) % n, (j + 1) % n + n, j + n) for j in range(n)], True)
            a = b
        tube(cream, gunwale(0.68, 1.02), 0.067, 7, True)
        mesh(honey, a, [tuple(range(n))])
        for i in range(-4, 5):
            box(wood, (0, 0.67, i * 0.475), (2.25 - 0.12 * i * i / 2, 0.04, 0.041))
        for s in [-1, 1]:
            for j in range(3):
                z = 1.25 * j - 1.05
                post(ink, (1.21 * s, 0.66, z), (1.21 * s, 1.06, z), 0.041)
                ell(white, (1.33 * s, 0.33, z), (0.121, 0.372, 0.149), 9, 6, (0, 0, -s * 0.266))
            tube(cream, [(s * 1.21, 1.06, -1.05), (s * 1.21, 1.06, 1.45), (s * 0.88, 1.03, 2.39)], 0.037)
        if not boat:
            box(cream, (0, 0.927, 0.88), (1.84, 0.48, 1.82), 0.136)
            box(ink, (0, 1.28, 0.88), (1.55, 0.42, 1.51), 0.123)
            box(cream, (0, 1.52, 0.88), (1.79, 0.158, 1.79), 0.072)
            post(wood, (0, 0.65, -0.67), (0, 7.96, -0.67), 0.085, 0.05)
            for sign in [-1, 1]:
                tube(cream, [(sign * 0.97 if sign > 0 else 0, 0.73, sign * 2.31), (0, 7.61, -0.67)], 0.028)
                nx, ny = 7, 12
                pts = []
                faces = []
                colors = []
                for j in range(ny + 1):
                    t = j / ny
                    for i in range(nx + 1):
                        u = i / nx
                        pts.append(
                            (
                                0.104 + 0.65 * sin(pi * u) * (1 - t),
                                1.9 + t * (5.7 if sign > 0 else 4.8),
                                -0.67
                                + sign * (0.085 + (0.04 + u * (1 - t)) * (1.42 if sign > 0 else 1.66)),
                            )
                        )
                        if i * j:
                            k = j * (nx + 1) + i
                            faces.append((k - nx - 2, k - nx - 1, k, k - 1))
                            colors.append((red if sign > 0 else sea) if j in (2, 3, 7, 11, 12) else cream)
                mesh(colors, pts, faces, True)
            mesh(red, [(0, 7.99, -0.67), (0, 7.74, 0.49), (0, 7.51, -0.67)], [(0, 1, 2)])
        else:
            for z in [-1.37, 0, 1.43]:
                box(cream, (0, 0.806, z), (2.23, 0.19, 0.46), 0.06)
            for s in [-1, 1]:
                post(wood, (s * 0.37, 0.91, -1.7), (s * 0.62, 0.91, 1.88), 0.058)
                ell(sea, (s * 0.6, 0.91, 1.62), (0.17, 0.075, 0.57))
            ring(red, (0, 0.881, 1.33), 0.513, 0.145)
            for a in range(4):
                with transform((0, 0.881, 1.33), (0, pi * a / 2, 0)):
                    post(white, (-0.106, 0, 0.504), (0.106, 0, 0.504), 0.151)


def shade(c):
    post(wood, (0, 0, 0), (0, 4.62, 0), 0.078)
    for j in range(12):
        with transform(rot=(0, j * pi / 6, 0)):
            arc = [(k / 6 - 0.5) * pi / 6 for k in range(7)]
            vs = [
                (sin(a) * rad, y + sin(pi * k / 6) * h, cos(a) * rad)
                for rad, y, h in [
                    (0.031, 4.64, 0.0),
                    (1.33, 4.32, 0.065),
                    (2.33, 3.64, 0.14),
                    (2.33, 3.42, -0.08),
                ]
                for k, a in enumerate(arc)
            ]
            mesh(
                c if j % 2 else white, vs, [(k, k + 1, k + 8, k + 7) for k in range(21) if k % 7 != 6], True
            )
            with detail():
                tube(cream, [vs[k] for k in [0, 7, 14, 21]], 0.031, 5)
                post(wood, (0, 3.35, 0), vs[7], 0.027, n=5)
    ell(brass, (0, 4.67, 0), (0.158, 0.18, 0.158))


def fixtures():
    asset("Parasol")
    shade(red)
    for s in [-1, 1]:
        with transform((s * 1.17, 0, 0.26), (0, -0.18 * s, 0)):
            for i in [-1, 1]:
                for j in [-1, 1]:
                    post(wood, (i * 0.65, 0, j * 1.11), (i * 0.65, 0.54, 0), 0.074)
                tube(
                    wood, [(i * 0.69, 0.52, 1.31), (i * 0.69, 0.52, -0.56), (i * 0.69, 1.56, -1.37)], 0.076
                )
            for i in range(7):
                c = white if i % 2 else sea
                box(c, ((i - 3) * 0.18, 0.52, 0.37), (0.18, 0.11, 1.87))
                box(c, ((i - 3) * 0.18, 1.034, -0.96), (0.18, 0.11, 1.33), rot=(0.913, 0, 0))
            box(cream, (0, 1.31, -1.076), (1.19, 0.21, 0.4), 0.08, (0.913, 0, 0))
    asset("Terrace")
    shade(jade)
    post(ink, (0, 0.06, 0), (0, 1.19, 0), 0.156)
    post(wood, (0, 1.16, 0), (0, 1.33, 0), 1.03, n=22)
    for s in [-1, 1]:
        x = s * 1.51
        for i in [-1, 1]:
            for j in [-1, 1]:
                post(ink, (x + 0.48 * i, 0, j * 0.46), (x + 0.34 * i, 0.75, j * 0.34), 0.06, n=6)
        box(cream, (x, 0.78, 0), (1, 0.18, 1), 0.083)
        tube(
            ink,
            [
                (x + s * 0.39, 0.65, -0.45),
                (x + s * 0.61, 1.68, -0.45),
                (x + s * 0.61, 1.68, 0.45),
                (x + s * 0.39, 0.65, 0.45),
            ],
            0.07,
        )
        box(red, (x + s * 0.56, 1.43, 0), (0.18, 0.48, 0.95), 0.089)
        post(cream, (s * 0.58, 1.36, 0), (s * 0.58, 1.61, 0), 0.127, 0.17)
        post(wood, (s * 0.58, 1.611, 0), (s * 0.58, 1.63, 0), 0.144)
        ring(cream, (s * 0.78, 1.5, 0), 0.077, 0.026, "z", 10)
    asset("Lamp")
    lathe(
        ink,
        zero,
        [(0.4, 0), (0.4, 0.18), (0.268, 0.24), (0.23, 1), (0.14, 1.14), (0.1, 4.6), (0.38, 4.7)],
        10,
    )
    for y, rad in [(0.95, 0.251), (1.19, 0.18), (4.31, 0.16), (4.58, 0.28), (5.67, 0.57)]:
        ring(brass, (0, y, 0), rad, 0.051, n=12)
    post("ffe998", (0, 4.69, 0), (0, 5.63, 0), 0.32, 0.51, 8)
    for k in range(6):
        with transform(rot=(0, k * pi / 3, 0)):
            post(ink, (0, 4.68, 0.344), (0, 5.63, 0.525), 0.042, n=6)
    lathe(sea, zero, [(0.63, 5.61), (0.61, 5.77), (0.28, 5.96), (0.118, 6.19), (0, 6.27)], 8)
    ell(brass, (0, 6.23, 0), (0.14, 0.22, 0.14), 8, 5)
    asset("Tub")
    lathe(
        cream,
        zero,
        [(1.11, 0), (1.28, 0.13), (1.26, 0.39), (1.36, 0.51), (1.34, 0.62), (1.04, 0.62), (0.99, 0.44)],
        16,
    )
    ring(red, (0, 0.36, 0), 1.26, 0.055, n=16)
    post("8cb14b", (0, 0.35, 0), (0, 0.49, 0), 1.16, n=16)
    asset("Picnic")
    for s in [-1, 1]:
        for j in [-1, 1]:
            post(wood, (1.54 * s, 0, 1.22 * j), (1.54 * s, 1.41, -0.16 * j), 0.118, n=6)
        box(wood, (1.54 * s, 0.52, 0), (0.243, 0.22, 3.37), 0.038)
        for i in range(2):
            box(honey, (0, 0.71, s * (1.2 + 0.34 * i)), (4.28, 0.18, 0.31), 0.024)
    for j in range(-2, 3):
        box(honey, (0, 1.41, j * 0.344), (4.45, 0.185, 0.331), 0.034)
    with detail():
        for i in range(6):
            for j in range(6):
                box(
                    cream if (i + j) % 2 else red,
                    (-1.06 + 0.27 * i, 1.516, 0.27 * j - 0.67),
                    (0.27, 0.031, 0.27),
                )
        for j in [-1, 1]:
            post(white, (j * 0.885, 1.535, 0), (j * 0.885, 1.59, 0), 0.419, n=14)
            for k in range(4):
                ell(
                    red if k % 2 else brass,
                    (j * 0.88 + 0.21 * sin(k * 2), 1.744, 0.16 * cos(k * 2)),
                    (0.157, 0.157, 0.157),
                    7,
                    4,
                )
        post(jade, (0, 1.54, 0), (0, 2.21, 0), 0.235, 0.138)
        tube(white, [(-0.22, 1.58, 0), (-0.43, 1.71, 0), (-0.43, 1.93, 0), (-0.21, 2, 0)], 0.047)


def landscape():
    asset("Bollard")
    post(wood, (0, -0.49, 0), (0, 1.56, 0), 0.24, n=12)
    for y in [0.2, 1.38]:
        post(cream, (0, y, 0), (0, y + 0.18, 0), 0.265, n=12)
    for i in range(4):
        ring(honey, (0, 0.97 + 0.101 * i, 0), 0.236, 0.056, n=12)
    asset("Curb")
    for j in range(6):
        x = j - 2.5
        box("d79771", (x, 0.036, 0), (0.997, 0.145, 0.49), 0.019)
        box("ffedc5" if j % 3 else "f8d998", (x, 0.133, 0), (0.986, 0.088, 0.56), 0.034)
    asset("TerraceGarden")
    # Sloping native grasses above the weathered limestone revetment.
    n = 36

    def point(i, rad, h):
        a = tau * i / n
        k = rad * (1 + 0.053 * sin(a * 4) + 0.041 * cos(a * 7))
        return (4.68 * cos(a) * k, h, 3.71 * sin(a) * k)

    for j in range(2):
        for i in range(n):
            a = i + 0.5 * j
            pts = [
                point(t, k, y)
                for y in [j * 0.41, (j + 1) * 0.41 - 0.017]
                for k in [0.84, 1 - j * 0.048]
                for t in [a, a + 0.985]
            ]
            mesh(
                r.choice(["dfab84", "ffdaa4", "efc19a", "eab07f"]),
                pts,
                [(0, 1, 3, 2), (4, 6, 7, 5), (2, 3, 7, 6), (0, 4, 5, 1), (0, 2, 6, 4), (1, 5, 7, 3)],
            )
    rows = [
        (1, -0.3),
        (0.93, 0.83),
        (0.84, 1.24),
        (0.73, 1.48),
        (0.57, 1.86),
        (0.38, 2),
        (0.2, 2.22),
        (0, 2.28),
    ]
    pts = [point(i, k, y + k * 0.117 * sin(5 * i * tau / n)) for k, y in rows for i in range(n)]
    faces = []
    colors = []
    for j in range(len(rows) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, a + n, b + n, b))
            colors.append(r.choice(["73b755", "74bf52", "81c458", "9acb50"]) if j > 1 else "689943")
    mesh(colors, pts, faces, True)


def build():
    landscape()
    wheel()
    boards()
    sailing()
    fixtures()
