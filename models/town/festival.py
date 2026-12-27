"""The Solstice collection. Editable in metres with +Z toward the entrance.
The dark timber, cobalt enamel and brass are shared across the waterfront.
Snow is a seasonal surface treatment in the renderer, never baked into the models.
"""

from kit import *
from random import Random

navy, deep, sea, jade = "18304c", "14253c", "137787", "17aa96"
gold, brass, light, milk = "ffc24e", "b77439", "fff090", "ffefcd"
red, berry, wood, glass = "e33640", "a52242", "93462d", "449fba"


def star(x, y, z, r, color=gold, points=5):
    n = 2 * points
    rim = [
        (
            x + sin(i * tau / n) * r * (0.47 if i % 2 else 1),
            y + cos(i * tau / n) * r * (0.47 if i % 2 else 1),
            z,
        )
        for i in range(n)
    ]
    mesh(
        [color if a % 2 else light for a in range(n)] + [color] * n,
        rim + [(x, y, z + 0.31 * r), (x, y, z - 0.18 * r)],
        [(i, (i + 1) % n, n) for i in range(n)] + [(i, n + 1, (i + 1) % n) for i in range(n)],
    )


def fir():
    asset("Solstice")
    rnd = Random(825)
    lathe(wood, zero, [(0, 0), (0.74, 0), (0.37, 3), (0.16, 9)], 10)
    lathe(berry, zero, [(1.24, 0), (1.44, 0.91), (1.45, 1.05), (0, 1.05)], 20)
    for y in [0.13, 0.84, 1.03]:
        ring(gold, (0, y, 0), 1.24 + 0.2 * y, 0.062, n=20)
    # Each drooping bough has its own crest, skirt and folded tips.
    for level in range(8):
        r = 3.45 - 0.361 * level
        h = 1.08 + level * 1.075
        count = 15 - level
        for j in range(count):
            a = tau * (j + 0.46 * (level % 2)) / count + level * 0.24
            length = r * rnd.uniform(0.91, 1.055)
            w = length * sin(pi / count) * 1.44
            tint = ["095a55", "0b715a", "10745a", "128163", "168b68", "148265", "1a9268", "229f6e"][level]
            with transform((0, h, 0), (0, a, 0)):
                rows = []
                for k, (u, height, width) in enumerate(
                    [(0.12, 2.34, 0.17), (0.54, 1.24, 0.82), (0.87, 0.54, 1), (1, 0.11, 0.77)]
                ):
                    for i in range(7):
                        f = (i - 3) / 3
                        rows.append(
                            (
                                f * w * width,
                                height
                                + 0.21 * (1 - f * f)
                                + (0.08 if i % 2 else 0)
                                - (0.21 if k == 3 and i % 2 else 0),
                                u * length + (0.13 if k == 3 and i % 2 else 0) - 0.18 * f * f,
                            )
                        )
                mesh(tint, rows, [(j, j + 1, j + 8, j + 7) for j in range(21) if j % 7 != 6], True)
                mesh("085046", rows[-7:] + [(0, 0.61, 0.19)], [(j, 7, j + 1) for j in range(6)])
                if j % 2 == 0 or level < 5:
                    with detail():
                        c = [red, gold, "ff6881", gold, "42e0da", milk][(j * 5 + level) % 6]
                        size = rnd.uniform(0.118, 0.196)
                        post(gold, (0.08, 0.46, length), (0.08, 0.11, length + 0.03), 0.019, n=5)
                        ell(c, (0.08, 0.09, length + 0.03), (size,) * 3, 9, 6)
                        ell(light, (0.04, 0.15, length + 0.03 + size * 0.88), (0.034,) * 3, 6, 4)
                        post(brass, (0.08, 0.205, length + 0.03), (0.08, 0.29, length + 0.03), 0.05, n=6)
        # Draped golden light chain follows the tree's contours.
        line = []
        for i in range(64):
            a = tau * i / 64
            dip = 0.5 + 0.5 * cos(a * 6)
            rr = r * 0.978 - 0.15 * dip + 0.06
            pt = (rr * sin(a), h + 0.44 + 0.45 * dip, rr * cos(a))
            line.append(pt)
            if i % 2 == 0:
                ell(light, pt, (0.073, 0.094, 0.073), 6, 4)
        tube(gold, line, 0.034, 5, True)
    post(gold, (0, 9.65, 0), (0, 10.92, 0), 0.069, n=8)
    star(0, 10.98, 0, 1.02)
    ring(gold, (0, 10.98, 0), 0.824, 0.031, "z", 28)
    for j in range(10):
        a = j * tau / 10
        with transform((2.3 * sin(a), 0, 2.3 * cos(a)), (0, a + 0.24, 0)):
            h = 0.47 + rnd.random() * 0.49
            c = [red, sea, "c53761", gold][j % 4]
            box(c, (0, h * 0.5, 0), (0.81, h, 0.76), 0.045)
            box(c, (0, h, 0), (0.89, 0.16, 0.82), 0.03)
            box(milk, (0, h * 0.535, 0), (0.15, h + 0.153, 0.842))
            box(gold, (0, h * 0.535, 0), (0.902, h + 0.14, 0.12))
            for s in [-1, 1]:
                ell(gold, (s * 0.129, h + 0.14, 0), (0.16, 0.069, 0.098), 7, 4, (0, 0, s * 0.38))


def lantern(x, y, z):
    with transform((x, y, z)):
        lathe(navy, zero, [(0.27, 0), (0.25, 0.16), (0.34, 0.23), (0.28, 0.28)], 8)
        post(light, (0, 0.24, 0), (0, 0.86, 0), 0.218, 0.31, 8)
        for a in range(4):
            with transform(rot=(0, a * pi / 2 + 0.785, 0)):
                post(gold, (0, 0.25, 0.225), (0, 0.92, 0.32), 0.033, n=5)
        lathe(sea, zero, [(0.39, 0.85), (0.38, 0.99), (0.13, 1.19), (0.06, 1.31), (0, 1.35)], 8)
        ring(gold, (0, 0.87, 0), 0.381, 0.046, n=8)
        ell(gold, (0, 1.32, 0), (0.091, 0.14, 0.091), 8, 4)


def span(name, length, half, crown, arch):
    width, rise = half * 2, arch
    asset(name)
    # Each transverse ring is lifted after assembly, including the handrails.
    h = length / 2
    w = width / 2

    def strip(color, x, y, w, height):
        pts = []
        n = round(length * 2)
        for i in range(n + 1):
            pts.extend(
                (x + u * w / 2, y + v * height / 2, i * length / n - h)
                for u, v in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            )
        fs = [
            (k + j, k + (j + 1) % 4, k + (j + 1) % 4 + 4, k + j + 4)
            for k in range(0, 4 * n, 4)
            for j in range(4)
        ]
        mesh(color, pts, fs + [(3, 2, 1, 0), tuple(range(n * 4, n * 4 + 4))])

    strip(navy, 0, -0.38, width + 0.64, 0.57)
    strip(brass, 0, -0.14, width + 0.8, 0.092)
    count = round(length * 1.82)
    for j in range(count):
        z = -h + length * (j + 0.5) / count
        box(
            ["b86843", "c27648", "d08a57", "c17751"][j % 4],
            (0, -0.069, z),
            (width, 0.144, length / count - 0.014),
            0.014,
        )
        with detail():
            for side in [-1, 1]:
                for i in [0.4, 1.24]:
                    post(brass, (side * (w - i), 0, z), (side * (w - i), 0.012, z), 0.045, n=6)
    for side in [-1, 1]:
        x = side * w
        for k in [0.6, 0.77]:
            strip(gold, side * (w - k), 0.012, 0.069, 0.015)
        for dz in [-h + 0.61, h - 0.61]:
            box(navy, (x, 0.86, dz), (0.89, 2.63, 0.91), 0.09)
            for y, size in [(0.14, 1.19), (0.49, 0.98), (1.83, 0.99), (2.23, 1.1)]:
                box(gold if y > 0.3 else sea, (x, y, dz), (size, 0.14, size), 0.05)
            lantern(x, 2.28, dz)
        for height, color, r in [(0.31, sea, 0.09), (1.31, navy, 0.123), (1.446, gold, 0.043)]:
            tube(color, [(x, height, (h - 0.4) * i / 32) for i in range(-32, 33)], r, 8)
        n = round(length / 1.48)
        for j in range(n):
            a = -h + j * length / n
            b = a + length / n
            post(sea, (x, 0, a), (x, 1.38, a), 0.083, n=7)
            diamond = [
                (x, 0.81, a + 0.04),
                (x, 1.26, (a + b) / 2),
                (x, 0.81, b - 0.04),
                (x, 0.34, (a + b) / 2),
            ]
            tube(gold, diamond, 0.048, 5, True)
            with detail():
                ring(sea, (x, 0.806, (a + b) / 2), 0.211, 0.047, "x", 10, 5)

        def arc(t):
            return 0.42 + rise * (1 - t * t)

        for dx, dy, r, c in [(0.32, 0, 0.292, sea), (0.32, 0.292, 0.067, gold), (0.32, -0.54, 0.115, navy)]:
            tube(c, [(x + side * dx, arc(j / 24) + dy, (h - 0.32) * j / 24) for j in range(-24, 25)], r, 10)
        for i in range(-8, 9):
            a = i / 9
            z = (h - 0.32) * a
            y = arc(a)
            tx = x + side * 0.32
            post(brass, (tx, 0, z), (tx, y, z), 0.054, n=6)
            ell(light, (tx, y + 0.39, z), (0.12,) * 3, 8, 5)
            if i < 8:
                b = (i + 1) / 9
                post(gold, (tx, y - 0.52, z), (tx, arc(b), (h - 0.32) * b), 0.042, n=5)
            if i % 4 == 0:
                with transform((tx, y - 0.75, z), (0, pi / 2, 0)):
                    star(0, 0, 0, 0.49)
                    ring(brass, (0, 0, 0), 0.51, 0.042, "z", 16)
        # Pendant fairy lights hang beneath the brass edge of the arch.
        for j in range(-2, 2):
            line = []
            for k in range(13):
                a = (j + k / 12) / 4
                p = (x - side * 0.045, arc(a) - 0.65 - 0.51 * sin(pi * k / 12), (h - 0.32) * a)
                line.append(p)
                if k % 2:
                    ell(light, p, (0.078, 0.136, 0.078), 6, 4)
            tube(navy, line, 0.027, 5)
    # A wind rose inlaid in the planks.
    for r, c in [(1.67, gold), (1.57, navy), (1.35, sea)]:
        post(c, (0, 0.012, 0), (0, 0.031 - r * 0.008, 0), r, n=36)
    with transform((0, 0.038, 0), (-pi / 2, 0, 0), (1, 1, 0.017)):
        star(0, 0, 0, 1.28, brass, 8)

    # The centre has a flat landing for the compass. This same grade drives
    # the collision mesh, foot targets and camera in town.js.
    for points, *_ in models[name]:
        for v in points:
            u = max(0, min(1, (abs(v.z) - 1.75) / (h - 1.75)))
            v.y += crown * (0.5 + 0.5 * cos(pi * u))


# Facades are measured from the actual door threshold. The entrance tunnel
# stays empty for a character, including when wearing the tallest hat.
venues = [
    ("Harbour", "SINH TỒN", "b63636", navy, "ffc96b"),
    ("Pitch", "BÓNG ĐÁ", "1b916d", "0c454d", "b8f77a"),
    ("Mine", "SĂN KHO BÁU", "875383", "4a345b", "f6bc61"),
    ("Breakers", "VƯỢT SÓNG", "1996bf", "124579", "56e3ed"),
    ("Forge", "CHUYỀN BOM", "aa4140", "4d3444", "ff9653"),
    ("Lab", "LÂY NHIỄM", "40c7b5", "1c5769", "b6ff66"),
    ("Paddock", "ĐUA XE", "cf3049", "273451", "ffda52"),
    ("Anglers", "CÂU CÁ", "297e94", "235470", "ffd780"),
    ("BakeryHall", "GIỮ TIỆC", "f68d95", "ac3552", "ffe9ae"),
]


def casement(x, y, z, trim, w=1.44):
    with transform((x, y, z)):
        box(trim, zero, (w + 0.28, 2.56, 0.19), 0.062)
        box("58b6ce", (0, 0, 0.106), (w, 2.26, 0.075), 0.034)
        box(milk, (0, -1.23, 0.09), (w + 0.41, 0.18, 0.42), 0.036)
        for t in [-0.29, 0.59]:
            box(milk, (0, t, 0.17), (w, 0.072, 0.075))
        box(milk, (0, 0, 0.17), (0.079, 2.25, 0.079))
        with detail():
            for j in range(7):
                box(
                    milk if j % 2 else trim,
                    ((j - 3) * (w + 0.43) / 7, 1.39, 0.21),
                    ((w + 0.43) / 7, 0.145, 0.78),
                    0.03,
                    (-0.34, 0, 0),
                )


def cable(x0, x1, y, z, n, sag=0.41):
    line = []
    for j in range(n + 1):
        a = j / n
        p = (x0 + (x1 - x0) * a, y - sag * sin(pi * a), z)
        line.append(p)
        if j % 2:
            ell(light, p, (0.099, 0.136, 0.099), 7, 4)
    tube(navy, line, 0.031, 5)


def conical(x, z, y, r, c):
    lathe(
        c,
        (x, y, z),
        [(0, 0), (r, 0), (r, 0.2), (r * 0.76, 0.36), (r * 0.42, 1.13), (0.11, 2.15), (0, 2.25)],
        12,
    )
    ring(gold, (x, y + 0.14, z), r, 0.06, n=12)
    post(brass, (x, y + 2, z), (x, y + 2.81, z), 0.048)
    ell(gold, (x, y + 2.62, z), (0.19,) * 3, 8, 5)


def gable(width, height, z, depth, c):
    pts = [(x, y, q) for q in [z, z - depth] for x, y in [(-width, 6), (width, 6), (0, 6 + height)]]
    mesh(c, pts, [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (0, 2, 5, 3), (1, 4, 5, 2)])
    for s in [-1, 1]:
        for thick, offset, size, tint in [(0.35, 0, depth + 0.8, c), (0.17, 0.26, 0.35, milk)]:
            box(
                tint,
                (s * width / 2, 6 + height / 2 + 0.045, z - depth / 2 + offset * (depth * 2 + 0.7)),
                (hypot(width, height) + 0.97, thick, size),
                0.053,
                (0, 0, -s * atan(height / width)),
            )


def plaque(text, trim):
    box(gold, (0, 5.38, 0.44), (7.9, 1.686, 0.55), 0.23)
    box(trim, (0, 5.38, 0.69), (7.72, 1.47, 0.24), 0.14)
    label("fff8c1", text, (0, 5.38, 0.856), 0.838, 0.061)
    for s in [-1, 1]:
        star(s * 3.54, 5.38, 0.857, 0.218)


def hall(i):
    name, text, c, trim, accent = venues[i]
    asset(name)
    box(trim, (0, 3, -5.99), (11, 6, 4))
    box(deep, (0, 2, -3.94), (4.16, 4.61, 0.18))
    box(navy, (0, 0.015, -2), (4.38, 0.038, 4.17))
    box(c, (0, 5.18, -2), (11, 1.91, 4), 0.05)
    box(milk, (0, 6.13, -4), (11.72, 0.33, 8.55), 0.085)
    box(trim, (0, 6.49, -4), (11.48, 0.52, 8.31), 0.09)
    for s in [-1, 1]:
        box(c, (3.735 * s, 2.15, -2), (3.53, 4.3, 4), 0.077)
        for y, hue in [(0.32, trim), (0.78, accent), (4.22, milk)]:
            box(hue, (s * 3.76, y, -2), (3.67, 0.21, 4.26), 0.04)
            box(hue, (s * 5.47, y, -5.9), (0.27, 0.21, 4.12), 0.021)
        for k in range(2):
            with transform((s * 5.52, 2.5, -2.08 - 3.83 * k), (0, s * pi / 2, 0)):
                casement(0, 0, 0, trim, 2.09)
        with transform((s * 2.77, 2.6, -8.01), (0, pi, 0)):
            casement(0, 0, 0, trim, 2.53)
        casement(s * 3.98, 2.41, 0.057, trim)
        for x in [2.09, 5.28]:
            post(trim, (s * x, 0, 0.16), (s * x, 4.36, 0.16), 0.186, n=10)
            for y in [0.21, 0.61, 3.91, 4.21]:
                post(gold, (s * x, y, 0.16), (s * x, y + 0.136, 0.16), 0.232, n=10)
        box(gold, (s * 1.933, 2.16, -0.097), (0.095, 4.32, 0.26))
        lantern(2.71 * s, 2.8, 0.32)
        star(4.81 * s, 5.29, 0.155, 0.582, accent)
        with detail():
            for k in range(5):
                box(accent, (s * (2.4 + 0.52 * k), 0.531, 0.14), (0.271, 0.27, 0.16), 0.033, (0, 0, pi / 4))
            for k in range(3):
                box(gold, (s * 1.95, 2.06, -0.8 - k * 1.18), (0.09, 4.12, 0.091))
    box(trim, (0, 4.38, 0.48), (5.74, 0.27, 1.65), 0.085)
    box(accent, (0, 4.51, 0.48), (5.83, 0.085, 1.71), 0.03)
    for j in range(-7, 8):
        ell(light, (j * 0.361, 4.289, 1.305), (0.087,) * 3, 7, 4)
    plaque(text, trim)
    # Silhouettes and crests are unique to the activity.
    if i == 0:  # Life-saving station. Signal towers, crossed oars and striped buoy.
        gable(3.86, 3.48, 0.34, 8.69, navy)
        for s in [-1, 1]:
            x = s * 4.65
            post(c, (x, 5.92, -1.26), (x, 8.95, -1.26), 1.09, n=10)
            for y in [6.11, 7.6, 8.63]:
                post(milk, (x, y, -1.26), (x, y + 0.264, -1.26), 1.14, n=10)
            conical(x, -1.26, 8.87, 1.43, navy)
            box(light, (x, 8.245, -0.181), (0.52, 0.59, 0.1), 0.073)
            post(brass, (s * 1.59, 6.43, 0.564), (-s * 1.62, 9.02, 0.564), 0.087)
            box(accent, (-s * 1.52, 8.99, 0.579), (0.43, 1.19, 0.16), 0.128, (0, 0, s * 0.9))
        ring(milk, (0, 7.87, 0.878), 0.975, 0.272, "z", 32, 10)
        for k in range(4):
            a = k * pi / 2
            tube(
                red,
                [
                    (0.975 * sin(a + j * 0.085), 7.87 + 0.975 * cos(a + j * 0.085), 0.878)
                    for j in range(-4, 5)
                ],
                0.285,
                10,
            )
        star(0, 7.87, 0.99, 0.5)
        cable(-4.61, 4.61, 7.26, 1.17, 32, 0.96)
    if i == 1:
        for s in [-1, 1]:
            box(trim, (s * 3.76, 7.06, -4), (4.79, 0.61, 9.72), 0.09, (0, 0, s * 0.26))
            for x in [2.65, 4.96]:
                post(milk, (s * x, 6, -0.14), (s * x, 9.337, -0.21), 0.092)
            box(navy, (s * 3.8, 9.12, -0.23), (3.1, 1.49, 0.49), 0.14)
            for j in range(4):
                for k in range(2):
                    ell(
                        light,
                        (s * 3.8 + (j - 1.5) * 0.688, 8.8 + 0.64 * k, 0.031),
                        (0.25, 0.25, 0.12),
                        8,
                        5,
                    )
        ell(milk, (0, 8.22, -0.9), (1.91,) * 3, 16, 10)
        for j in range(6):
            a = j * 2.4
            with transform((0, 8.22, -0.9), (0, 0, a)):
                with transform(rot=(0, 1.03 if j else 0, 0)):
                    post(navy, (0, 0, 1.74), (0, 0, 1.945), 0.59, n=5)
    if i == 2:
        for s in [-1, 1]:
            for x in [2.98, 4.62]:
                post(wood, (s * x, 6.41, -0.62), (s * (x - 0.86), 9.11, -0.62), 0.235, n=8)
            box(brass, (s * 3.95, 7.41, -0.46), (3.82, 0.39, 0.32), 0.06, (0, 0, -s * 0.72))
        box(wood, (0, 9.01, -0.8), (10.55, 0.53, 1.04), 0.082)
        for j in range(-2, 3):
            h = 4.89 - 0.84 * abs(j)
            with transform((j * 0.937, 6.61, -1.05), (0, 0, -0.32 * j)):
                lathe(
                    ["9852df", "35e7f2", "ff649c"][abs(j)], zero, [(0.39, 0), (0.83, h - 0.99), (0, h)], 6
                )
        with transform((0, 7.87, 0.64), (0, 0, pi)):
            lathe("70ffe3", zero, [(0, -0.84), (1.43, -0.37), (1.39, 0.11), (0, 1.28)], 7)
    if i == 3:
        for j in range(3):
            z = -0.92 - 2.77 * j
            tube(
                [milk, sea, navy][j],
                [(k * 0.49, 7.77 + sin(k * 0.29 - j) * 0.86, z) for k in range(-12, 13)],
                0.32,
                10,
            )
        post(brass, (0, 6, 0.45), (0, 11.35, 0.45), 0.08)
        for s in [-1, 1]:
            mesh(
                milk if s < 0 else accent,
                [
                    (0.13 * s, 7.45, 0.48),
                    (s * 2.21, 7.62, 0.49),
                    (0.13 * s, 10.86 if s < 0 else 10.03, 0.48),
                    (s * 0.93, 8.36, 1.05),
                ],
                [(0, 1, 3), (1, 2, 3), (2, 0, 3)],
            )
        mesh(red, [(0, 11.29, 0.45), (1.44, 10.9, 0.45), (0, 10.54, 0.45)], [(0, 1, 2)])
    if i == 4:
        for j in range(3):
            x = -4.51 + j * 1.54
            y = 11 - j * 1.2
            post(trim, (x, 6.3, -4), (x, y, -4), 0.68, 0.54)
            for k in [0.03, 0.84, 1.64]:
                post(accent, (x, y - k, -4), (x, y - k + 0.34, -4), 0.624)
        for j in range(-10, 11):
            box(
                accent if j % 2 else navy, (j * 0.516, 6.73, 0.31), (0.45, 0.75, 0.25), 0.015, (0, 0, -0.42)
            )
        ell(navy, (0, 8.07, -0.13), (1.69,) * 3, 16, 9)
        post(gold, (0, 9.14, -0.14), (0.64, 10.15, -0.14), 0.418)
        tube(
            wood,
            [(0.64, 10.1, -0.14), (0.89, 10.74, -0.14), (1.48, 10.79, -0.14), (1.97, 10.37, -0.14)],
            0.104,
        )
        star(2, 10.39, 0, 0.698, accent, 8)
        for s in [-1, 1]:
            ell(milk, (s * 0.42, 8.17, 1.49), (0.153, 0.356, 0.095))
    if i == 5:
        for s in [-1, 1]:
            x = s * 4.44
            lathe(trim, (x, 0, -2), [(1.31, 6), (1.21, 6.97), (1, 7.54), (1, 8.65), (0, 8.82)], 16)
            for y in [6.97, 8.42]:
                ring(accent, (x, y, -2), 1.14, 0.117, n=14)
        ell(glass, (0, 6.61, -2.15), (3.72, 3.14, 3.09), 18, 9)
        ring(milk, (0, 6.66, -2.15), 3.81, 0.166, n=24)
        post(trim, (0, 8, 0.47), (0, 8, 1.13), 1.66, n=26)
        for j in range(3):
            with transform((0, 8, 1.18), (0, 0, j * tau / 3)):
                ring(accent, (0, 0.61, 0), 0.585, 0.134, "z", 18)
        ell(light, (0, 8, 1.336), (0.378,) * 3)
    if i == 6:
        box(trim, (0, 7, -3.9), (12.39, 0.61, 9.18), 0.12)
        for j in range(20):
            for k in range(2):
                box(
                    milk if (j + k) % 2 else navy,
                    ((j - 9.5) * 0.57, 6.58 + k * 0.57, 0.741),
                    (0.57, 0.57, 0.148),
                )
        ring(navy, (0, 8.85, -0.42), 1.31, 0.58, "z", 28, 10)
        ring(gold, (0, 8.85, 0.052), 0.979, 0.146, "z", 20)
        for s in [-1, 1]:
            post(brass, (s * 2.43, 6.94, -1), (s * 2.43, 10.68, -1), 0.086)
            for j in range(5):
                for k in range(3):
                    box(
                        milk if (j + k) % 2 else navy,
                        (s * (2.68 + j * 0.46), 9.43 + k * 0.46, -1 + 0.16 * cos(j)),
                        (0.48, 0.462, 0.126),
                    )
        star(0, 8.86, 0.19, 0.864)
    if i == 7:
        gable(5.72, 2.83, 0.3, 8.64, sea)
        for j in range(-4, 5):
            box(wood, (j * 1.16, 2.33, -8.04), (0.164, 5.12, 0.197))
        ell(accent, (0.18, 7.92, 0.86), (1.75, 0.97, 0.613), 16, 9)
        ell(milk, (0.17, 7.54, 0.994), (1.32, 0.5, 0.57), 14, 7)
        for s in [-1, 1]:
            ell(red, (-1.75, 7.94 + 0.31 * s, 0.812), (0.84, 0.38, 0.29), 12, 6, (0, 0, s * -0.52))
            ell("e76e40", (0.05, 7.98 + s * 0.84, 0.746), (0.58, 0.35, 0.27))
        ell(navy, (1.05, 8.16, 1.43), (0.158,) * 3)
        ell(milk, (1.09, 8.22, 1.57), (0.052,) * 3)
        cable(-5.3, 5.3, 7.27, 0.93, 40, 1.06)
    if i == 8:
        for j in range(2):
            r = 4.08 - j * 1.76
            y = 6.44 + 1.63 * j
            post(c, (0, y, -3), (0, y + 1.55, -3), r, n=30)
            ring(milk, (0, y + 1.51, -3), r, 0.268, n=32)
            for k in range(24):
                a = tau * k / 24
                ell(milk, (r * sin(a), y + 1.31, r * cos(a) - 3), (0.5, 0.41 + 0.23 * (k % 2), 0.475), 7, 5)
                if not k % 2:
                    ell(
                        red,
                        (r * 0.93 * sin(a), y + 1.8, r * 0.93 * cos(a) - 3),
                        (0.282, 0.371, 0.282),
                        8,
                        5,
                    )
        ell(red, (0, 10.2, -3), (0.88,) * 3)
        tube(jade, [(0, 10.2, -3), (0.36, 11.33, -3), (0.88, 11.68, -3)], 0.105)
        for s in [-1, 1]:
            star(s * 4.62, 7.22, 0.16, 0.69)


def build():
    fir()
    import json

    with open("src/spans.json") as fp:
        for key, spec in json.load(fp).items():
            span(key, **spec)
    for i in range(9):
        hall(i)
