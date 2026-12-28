"""Marquee sculptures for the fishing pier and regatta. Axes match kit.py."""

from kit import *

cream, foam, gold, orange, ice = "fff6cb", "fffcf1", "ffbb36", "f55226", "e1fbff"


def spline(path, steps=4):
    p = [Vector(v) for v in path]
    q = [p[0], *p, p[-1]]
    result = []
    for i in range(len(p) - 1):
        a, b, c, d = q[i : i + 4]
        for j in range(steps):
            t = j / steps
            result.append(b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))))
    return result + [p[-1]]


def skin(rows, paint, loop=False):
    n = len(rows[0])
    fs = []
    colors = []
    for i in range(len(rows) - 1):
        for j in range(n if loop else n - 1):
            a = i * n + j
            b = i * n + (j + 1) % n
            fs.append((a, b, b + n, a + n))
            colors.append(paint(i, j))
    mesh(colors, [tuple(v) for r in rows for v in r], fs, True)


def fin(base, tips, palette, lift=0.13):
    # Cambered membrane stretched between splayed, tapered rays.
    rim = spline(tips)
    rows = []
    for k in range(8):
        t = k / 7
        line = []
        for j, v in enumerate(rim):
            q = j / (len(rim) - 1)
            a = Vector(base[0]).lerp(Vector(base[1]), q)
            p = a.lerp(v, t)
            p.z += lift * sin(t * pi) * (0.81 + 0.19 * sin(q * 5 * pi))
            p.y += 0.056 * sin(pi * t) * cos(pi * q)
            line.append(p)
        rows.append(line)
    skin(rows, lambda k, j: palette[0 if k <= 2 else 1 if k <= 5 else 2])
    with detail():
        for j in range(0, len(rim), 3):
            tube(palette[2], [p[j] + Vector((0, 0, 0.022)) for p in rows[:-1]], 0.012, 5)
        tube(palette[2], rim, 0.019, 5)


def koi():
    # Non-circular sections with a lifted caudal peduncle and fuller lower jaw.
    with transform((0, 8.073, -0.41), (0, 0, 0.085)):
        sections = spline(
            [
                (-1.945, 0.099, 0.022, 0.022),
                (-1.612, 0.041, 0.216, 0.161),
                (-1.268, 0.016, 0.313, 0.286),
                (-0.898, -0.021, 0.593, 0.42),
                (-0.281, -0.036, 0.819, 0.596),
                (0.386, 0.033, 0.971, 0.737),
                (0.974, 0.123, 0.884, 0.674),
                (1.435, 0.153, 0.619, 0.536),
                (1.737, 0.103, 0.314, 0.386),
                (1.806, 0.067, 0.025, 0.047),
            ]
        )

        def point(i, a):
            x, y, h, b = sections[i]
            return Vector((x, y + h * cos(a), b * sin(a)))

        def tint(i, j):
            theta = (j + 0.5) * tau / 32
            v = cos(theta)
            if v < -0.35 + 0.071 * sin(i * 0.36):
                return cream
            if v < -0.245:
                return "ffdc77"
            return ("ff7723" if v > 0.192 else gold) if i < 24 else "ff9829"

        skin([[point(i, tau * j / 32) for j in range(32)] for i in range(len(sections))], tint, True)
        amber = ["ca3f28", orange, "ffb13a"]
        tail = ["ef5828", "ff9542", "ffe584"]
        for side in [-1, 1]:
            # Forked tail with a scalloped edge and white tips.
            fin(
                [(-1.448, 0.049, 0.019), (-1.489, 0.193 * side, 0.022)],
                [
                    (-2.263, 0, 0.008),
                    (-2.607, 0.227 * side, 0.102),
                    (-2.868, 0.496 * side, 0.167),
                    (-2.98, 0.966 * side, 0.098),
                    (-2.62, 0.921 * side, 0.017),
                    (-2.182, 0.778 * side, -0.036),
                    (-1.818, 0.454 * side, -0.054),
                    (-1.533, 0.195 * side, 0),
                ],
                tail,
                0.17 * side,
            )
        fin(
            [(-1.129, 0.277, 0.02), (0.681, 0.811, 0.025)],
            [
                (-1.203, 0.429, 0),
                (-1.031, 0.741, 0.034),
                (-1.222, 1.01, 0.098),
                (-0.579, 1.194, 0.132),
                (-0.157, 1.396, 0.121),
                (0.309, 1.257, 0.088),
                (0.684, 0.932, 0.03),
            ],
            amber,
        )
        for s in [-1, 1]:
            # Gilded overlapping scale crescents laid on the actual flank.
            with detail():
                for row in range(3):
                    for col in range(4):
                        k = 10 + 3 * col + row % 2
                        line = []
                        for j in range(7):
                            phase = j * pi / 6
                            a = s * (0.785 + row * 0.376 - 0.177 * cos(phase))
                            p = point(k, a)
                            p.x -= 0.096 * sin(phase)
                            p.z += s * 0.022
                            line.append(p)
                        tube("ffe079", line, 0.018, 5)
            with transform(scale=(1, 1, s)):
                tube(
                    "dc4b1f",
                    spline(
                        [
                            (0.959, 0.692, 0.571),
                            (0.737, 0.446, 0.697),
                            (0.698, 0.163, 0.735),
                            (0.801, -0.14, 0.726),
                            (0.965, -0.288, 0.616),
                        ]
                    ),
                    0.037,
                    7,
                )
                fin(
                    [(0.429, 0.009, 0.672), (0.536, -0.176, 0.694)],
                    [
                        (-0.253, 0.039, 0.982),
                        (-0.5, -0.103, 1.089),
                        (-0.696, -0.306, 1.116),
                        (-0.437, -0.409, 1.066),
                        (-0.116, -0.574, 1.035),
                        (0.188, -0.51, 0.917),
                        (0.429, -0.316, 0.76),
                    ],
                    amber,
                )
                ell("ffdc71", (1.196, 0.307, 0.555), (0.301, 0.338, 0.147), 18, 10)
                ell("192039", (1.226, 0.311, 0.623), (0.232, 0.261, 0.158), 18, 10)
                ell(ice, (1.281, 0.419, 0.753), (0.077, 0.077, 0.048), 9, 6)
                ell(foam, (1.143, 0.248, 0.779), (0.029,) * 3, 8, 4)
                ell("ff7251", (1.102, -0.055, 0.649), (0.141, 0.064, 0.042), 10, 5)
                tube(
                    "793730",
                    spline(
                        [
                            (1.525, 0.037, 0.496),
                            (1.624, -0.055, 0.462),
                            (1.715, -0.06, 0.367),
                            (1.792, 0.001, 0.203),
                            (1.812, 0.044, 0),
                        ]
                    ),
                    0.035,
                )
                ell("ff9b37", (1.579, 0.34, 0.397), (0.046, 0.069, 0.039), 8, 4)
        for j in range(3):
            ring("21f1ff", (2.066 + j * 0.377, 0.292 + j * 0.474, -0.34), 0.125 + 0.052 * j, 0.032, "z", 18)
            ell(ice, (2.014 + j * 0.377, 0.361 + j * 0.507, -0.323), (0.053,) * 3, 8, 4)
    # Two layers of spray support the leaping fish.
    for k in range(2):
        line = spline(
            [
                (-3, 6.53, -0.32),
                (-2.307, 6.994, -0.16),
                (-1.318, 6.857, 0.081),
                (-0.491, 7.03, 0.28),
                (0.393, 6.846, 0.48),
                (1.692, 6.985, 0.299),
                (2.775, 6.54, -0.153),
            ]
        )
        skin(
            [
                [p + Vector((0, -0.64 * t - 0.154 * k, 0.076 * t + 0.122 * k)) for t in [0, 0.145, 1]]
                for p in line
            ],
            lambda i, j: ice if j == 0 else ["20bbdc", "0688c4"][k],
        )


def spray(x, y, z, r, tilt):
    # A detached splash tapers to a stretched point towards the breaker.
    with transform((x, y, z), (0, 0, tilt), (r, r, r)):
        lathe(
            ice,
            zero,
            [(0, -2.264), (0.44, -1.082), (0.84, -0.392), (1, 0.21), (0.79, 0.78), (0.43, 1.024), (0, 1.107)],
            9,
        )


def breaker():
    # Independent outer ridge and inner barrel. The water rises from a broad
    # wedge, hollows out under the crest and folds back into its own trough.
    ridge = spline(
        [
            (0, 0.32, 0),
            (0.901, 0.944, 0.03),
            (1.8, 2.073, 0.011),
            (2.616, 2.781, -0.014),
            (3.493, 3.021, 0.035),
            (4.368, 2.786, 0.091),
            (4.958, 2.114, 0.26),
            (4.947, 1.532, 0.39),
            (4.562, 1.123, 0.564),
            (4.202, 1.124, 0.68),
        ],
        5,
    )
    barrel = spline(
        [
            (0, 0.03, 0.05),
            (1.439, 0.029, 0.13),
            (2.524, 0.01, 0.214),
            (2.93, 0.223, 0.28),
            (3.035, 0.893, 0.405),
            (3.307, 1.561, 0.628),
            (3.817, 1.91, 0.684),
            (4.294, 1.772, 0.726),
            (4.389, 1.38, 0.763),
            (4.183, 1.182, 0.736),
        ],
        5,
    )
    rows = []
    for j, (p, q) in enumerate(zip(ridge, barrel)):
        row = []
        for k in range(17):
            v = k / 16
            bulge = sin(v * pi) * min(1, (len(ridge) - j) * 0.123)
            # Alternating concave and convex flutes catch the side light.
            h = 0.52 + 0.077 * sin(8 * pi * v + j * 0.151)
            row.append(p.lerp(q, v) + Vector((-0.12 * bulge, 0.041 * sin(0.44 * j) * bulge, h * bulge)))
        rows.append(row)

    def tint(j, k):
        if k == 0 or j >= 33 + 2 * sin(k * 0.93):
            return foam
        w = k * 0.37 - 0.056 * j + 0.31 * cos(j * 0.37)
        return ["8ff8fc", "36e6f1", "10b5e1", "0b8dce", "1253ab", "102b6d"][min(5, max(0, int(w)))]

    skin(rows, tint)
    back = [[Vector((p.x, p.y, -0.754 - p.z * 0.57)) for p in row] for row in rows]
    skin(back, tint)
    for k in [0, -1]:
        skin([[row[k], r[k]] for row, r in zip(rows, back)], lambda j, k: foam if j > 16 else "21bbd8")
        skin([[a, b] for a, b in zip(rows[k], back[k])], lambda i, j: foam if k == -1 else "085dab")
    # Water streaks narrow and bend as they accelerate over the crest.
    for k in [3, 6, 9, 13]:
        begin = 2 + k % 5
        end = 26 + k // 2
        streak = []
        for j in range(begin, end):
            p = rows[j][k]
            f = 0.42 * sin(pi * (j - begin + 0.2) / (end - begin))
            streak.append([p + Vector((0, 0, 0.04)), p.lerp(rows[j][k + 1], f) + Vector((0, 0, 0.04))])
        skin(streak, lambda i, j: "e1fbff" if k == 3 else "62e5f3")
    # Ribbon of froth with lobes of different lengths running down the face.
    for i in range(8):
        j = 10 + i * 4
        cap = []
        for t in range(7):
            j1 = j + t
            angle = t * pi / 6
            row = rows[j1]
            length = round((3 + (0.213 * i + 3.1) * sin(angle)) * (0.73 if i % 2 else 1))
            cap.append(
                [
                    row[0] + Vector((0, 0.115 + 0.165 * sin(angle), -0.043)),
                    row[0] + Vector((0, 0.091 + 0.064 * sin(angle), 0.297)),
                    row[length // 2] + Vector((0, 0, 0.157)),
                    row[length] + Vector((0, 0, 0.121)),
                ]
            )
        skin(cap, lambda j, k: foam if k < 2 else ice)
    for x, y, r, a in [
        (2.814, 3.093, 0.109, -0.713),
        (3.423, 3.624, 0.141, -1.071),
        (4.06, 3.359, 0.076, -1.44),
        (4.733, 3.021, 0.139, -1.964),
        (5.106, 2.724, 0.079, -2.144),
        (5.345, 2.272, 0.094, -2.509),
        (4.072, 0.908, 0.077, -2.932),
    ]:
        spray(x, y, 0.072, r, a)
    # The wash along the plinth continues below the hollow and sweeps up the tip.
    ridge = spline(
        [
            (1.327, 0.393, 0.72),
            (2.393, 0.252, 0.859),
            (3.218, 0.57, 0.722),
            (3.848, 0.424, 0.531),
            (4.453, 0.29, 0.42),
            (5.147, 0.601, 0.183),
            (5.46, 0.96, 0.114),
        ]
    )
    skin(
        [[p + Vector((0, -p.y * u, 0.057 * sin(u * pi))) for u in (0, 0.19, 0.57, 1)] for p in ridge],
        lambda i, j: [ice, "21c5e2", "1453a2"][j],
    )


def regatta():
    for s in [-1, 1]:
        with transform((0, 6.42, -0.79 if s == -1 else -0.52), scale=(s, 1 if s == -1 else 0.79, 1)):
            breaker()
    with transform((0, 7.034, 0.183), (0, 0, 0.123)):
        profile = [
            (-1.753, 0.323, 0.036),
            (-1.452, 0.134, 0.241),
            (-1.187, -0.113, 0.391),
            (-0.526, -0.263, 0.458),
            (0.59, -0.219, 0.429),
            (1.18, -0.052, 0.33),
            (1.651, 0.311, 0.118),
            (1.908, 0.628, 0.016),
        ]
        rows = []
        for x, y, b in profile:
            row = []
            for j in range(11):
                a = pi * j / 10
                row.append((x, y + (0.456 + 0.067 * x * x - y) * (1 - sin(a)), b * cos(a)))
            rows.append(row)
        skin(rows, lambda i, j: ["ffd661", "fff3d7", "da332e", "a41735", "7e2033"][min(j, 9 - j)])
        for k in [0, -1]:
            tube(gold, [row[k] for row in rows], 0.039)
        for x in [-0.88, -0.344, 0.279, 0.872]:
            z = 0.497 - 0.118 * x * x
            post("193655", (x, 0.252, z - 0.193), (x, 0.252, z), 0.093, n=14)
            ring(cream, (x, 0.252, z), 0.091, 0.021, "z", 13)
        post("aa4d2c", (-0.138, 0.387, 0), (-0.138, 3.289, 0), 0.048, 0.022)
        for s in [-1, 1]:
            rows = []
            for j in range(12):
                v = j / 11
                rows.append(
                    [
                        (
                            -0.138 + s * (0.066 + (0.92 + 0.21 * s) * (1 - 0.956 * v) * k / 10),
                            0.663 + v * (2.047 + 0.169 * s) + 0.133 * k / 10,
                            0.355 * sin(k * pi / 10) * (1 - v) + 0.085 * sin(v * pi),
                        )
                        for k in range(11)
                    ]
                )
            skin(rows, lambda j, k: orange if j in (1, 2) else cream if s == 1 else "21f1ff")
            tube(gold, [row[-1] for row in rows], 0.017, 5)
        mesh(
            "ff3655",
            [
                (-0.138, 3.289, 0),
                (0.268, 3.201, 0.117),
                (0.723, 3.121, -0.025),
                (0.264, 3.036, 0.096),
                (-0.138, 2.919, 0),
            ],
            [(0, 1, 3, 4), (1, 2, 3)],
        )
