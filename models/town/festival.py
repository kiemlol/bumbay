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


def build():
    fir()
    import json

    with open("src/spans.json") as fp:
        for key, spec in json.load(fp).items():
            span(key, **spec)
    from marquees import build as build_arcade

    build_arcade()
