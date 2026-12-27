"""Winter promenade models, in metres. Local +Z is the water side."""

from kit import *
from random import Random
from festival import star, gold, brass, navy, light, red, berry, wood


def quay():
    # The masonry goes below the lowest trough. One cap per bay, with the
    # neighbouring panel completing the joint at the right hand side.
    asset("Quay")
    stone = ["75899f", "8094aa", "7391a7", "859ab0"]
    box("536683", (0, -1.18, 0), (4, 2.29, 0.75))
    for j in range(4):
        xs = [-2, -1, 1, 2] if j % 2 else [-2, 0, 2]
        for i, (a, b) in enumerate(zip(xs, xs[1:])):
            box(
                stone[(i + j) % 4],
                ((a + b) / 2, -0.39 - j * 0.49, 0.384),
                (b - a - 0.026, 0.47, 0.078),
                0.017,
            )
    box("f2e5cf", (0, -0.066, 0), (4, 0.255, 1.01), 0.034)
    box("35547a", (0, -0.22, 0.454), (4, 0.07, 0.083))
    for y, h in [(0.39, 0.085), (0.79, 0.085), (1.18, 0.133)]:
        box("e4ecf4", (0, y, 0), (4, h, 0.152), 0.023)
    box("dcb26b", (0, 1.096, 0), (4, 0.034, 0.136))
    for x in (-2, 0):
        box("f8f7ef", (x, 0.672, 0), (0.222, 1.32, 0.222), 0.025)
        for y, w, h, c in [
            (0.108, 0.364, 0.18, "405e8c"),
            (0.22, 0.28, 0.065, gold),
            (1.286, 0.32, 0.092, "255391"),
            (1.375, 0.34, 0.105, "f6faff"),
        ]:
            box(c, (x, y, 0), (w, h, w), 0.024)
    with detail():
        for x in (-1, 1):
            ring("4c79ac", (x, 0.576, 0), 0.162, 0.028, "z", 12, 5)
            star(x, 0.575, 0.015, 0.135, brass)
            star(x, 0.575, -0.015, 0.135, brass)


def snowman():
    coal, ivory = "23283b", "f6faff"
    ell(ivory, (0, 0.47, 0), (0.5, 0.49, 0.48), 16, 10)
    ell(ivory, (0, 1.028, 0.021), (0.401, 0.373, 0.396), 16, 10)
    ring(red, (0, 0.786, 0), 0.353, 0.087, n=21)
    tube(
        red,
        [(0.225, 0.79, 0.273), (0.295, 0.67, 0.338), (0.355, 0.42, 0.351), (0.43, 0.3, 0.355)],
        0.086,
        8,
    )
    for i in range(3):
        ell(coal, (0, 0.296 + 0.153 * i, 0.467 - 0.015 * abs(i - 1)), (0.045,) * 3, 7, 5)
    for s in (-1, 1):
        ell(coal, (s * 0.137, 1.089, 0.392), (0.036, 0.047, 0.028), 8, 5)
        ell("fa978b", (s * 0.215, 0.99, 0.35), (0.064, 0.038, 0.022), 8, 5)
        a = (s * 0.72, 0.83, 0.064)
        post(wood, (s * 0.3, 0.48, 0), a, 0.034, 0.021, 6)
        post(wood, (s * 0.565, 0.695, 0.038), (s * 0.6, 0.864, 0.065), 0.026, 0.018, 5)
    post("ff832d", (0, 1.005, 0.395), (0.045, 1.016, 0.667), 0.074, 0.009, 9)
    for j in range(-2, 3):
        ell(coal, (j * 0.045, 0.914 + j * j * 0.008, 0.391), (0.014,) * 3, 6, 4)
    with transform((0, 1.32, 0), (0, 0, -0.107)):
        lathe(
            navy,
            zero,
            [(0, 0), (0.481, 0), (0.49, 0.061), (0.31, 0.07), (0.347, 0.453), (0.34, 0.483), (0, 0.483)],
            18,
        )
        post(red, (0, 0.074, 0), (0, 0.183, 0), 0.327, 0.333, 20)
        ell(ivory, (-0.082, 0.479, -0.04), (0.274, 0.054, 0.258), 13, 6)
        star(0.237, 0.144, 0.25, 0.077)


def spruce():
    asset("Noel")
    rnd = Random(174)
    ivory, frost = "f6faff", "def0ff"
    post(wood, (0, 0.06, 0), (0, 5.22, 0), 0.197, 0.055, 11)
    lathe("b98250", zero, [(1.36, 0), (1.43, 0.084), (1.43, 0.175), (0, 0.175)], 32)
    ell(ivory, (0, 0.187, 0), (1.44, 0.104, 1.44), 28, 6)
    for i in range(6):
        a = 1.21 + 0.765 * i
        with transform((1.04 * sin(a), 0.217, 1.04 * cos(a)), (0, a + 0.28, 0)):
            h = [0.63, 0.41, 0.68, 0.56, 0.424, 0.41][i]
            c = [red, "0b8170", berry, gold, "157481", red][i]
            box(c, (0, h * 0.5, 0), (0.49, h, 0.469), 0.032)
            box(c, (0, h, 0), (0.523, 0.103, 0.501), 0.02)
            ribbon = gold if i % 2 == 0 else ivory
            box(ribbon, (0, 0.5 * h, 0), (0.078, h + 0.12, 0.507))
            box(ribbon, (0, 0.5 * h, 0), (0.53, h + 0.12, 0.078))
            for s in (-1, 1):
                ell(ribbon, (s * 0.087, h + 0.084, 0), (0.106, 0.044, 0.056), 7, 4, (0, 0, s * 0.46))
    with transform((-0.48, 0.04, 1.4), (0, -0.198, 0)):
        snowman()
    # Swept, notched sprays with a second, narrower ridge of snow. Broken
    # edges leave green tips between the caps even at a grazing camera angle.
    for level in range(9):
        n = 13 - level
        r = 1.99 - 0.193 * level
        y = 1.36 + level * 0.467
        for j in range(n):
            a = tau * (j + 0.42 * (level % 2)) / n + 0.18 * level
            L = r * rnd.uniform(0.94, 1.048)
            w = L * sin(pi / n) * 1.17
            tone = rnd.choice(["075038", "0b5137", "0b6141", "0b4734", "0d5e43"])
            with transform((0, y + rnd.uniform(-0.087, 0.079), 0), (0, a, 0)):

                def spray(offset, width, length, slope, color, snow=False):
                    vs = []
                    for k in range(10):
                        u = k / 9
                        reach = length * u
                        span = width * (0.21 + 0.79 * sin(u * pi * 0.88) ** 0.74) * (1 if k % 2 else 0.69)
                        h = 0.764 * (1 - u) ** 1.49 + 0.06 * sin(6 * u) + slope * u
                        if snow:
                            span *= rnd.uniform(0.40, 0.77)
                            h += 0.053
                        for s in [-1, 0, 1]:
                            vs.append(
                                (
                                    s * span + offset * u,
                                    h - 0.118 * abs(s) + (0.034 if k % 2 else 0),
                                    reach + 0.074 * abs(s) + (0.04 if k % 2 else 0),
                                )
                            )
                    fs = [(i, i + 3, i + 4, i + 1) for i in range(27) if i % 3 != 2]
                    mesh(color, vs, fs, True)

                spray(0, w, L, -0.047, tone)
                spray(0, w, L * 0.918, -0.047, frost, True)
                with detail():
                    # Side twigs of unequal lengths catch thin flecks of snow.
                    for k in range(2, 8):
                        u = k / 9
                        z = L * u
                        h = 0.764 * (1 - u) ** 1.49 + 0.06 * sin(6 * u) - 0.047 * u
                        s = 1 if (k + j) % 2 else -1
                        end = (s * w * rnd.uniform(0.98, 1.32), h - 0.245, z + 0.33)
                        mesh(
                            tone,
                            [
                                (s * 0.19 * w, h, z - 0.15),
                                (s * 0.68 * w, h - 0.14, z - 0.083),
                                end,
                                (s * 0.39 * w, h - 0.112, z + 0.221),
                            ],
                            [(0, 1, 2), (0, 2, 3)],
                        )
                if (j + level) % 2 == 0 or j % 3 == 0:
                    shade = red if (j + level * 2) % 3 else "fca42e"
                    size = rnd.uniform(0.097, 0.134)
                    post(brass, (0, 0.138, L - 0.09), (0, -0.037, L + 0.026), 0.014, n=5)
                    post(gold, (0, 0.013, L + 0.018), (0, 0.065, L + 0.018), 0.032, n=6)
                    ell(shade, (0, -0.067, L + 0.062), (size,) * 3, 9, 6)
                    ell(ivory, (-size * 0.26, -0.023, L + 0.062 + size * 0.84), (0.021,) * 3, 6, 4)
    # One climbing garland with a shallow scallop between anchor points.
    line = []
    for i in range(241):
        a = tau * i / 48
        u = i / 240
        y = 1.49 + 3.91 * u + 0.105 * cos(5 * a)
        r = 2.067 - 1.63 * u
        p = (r * sin(a), y, r * cos(a))
        line.append(p)
        if i % 2 == 0:
            ell(light, p, (0.059, 0.071, 0.059), 6, 4)
    tube("75653b", line, 0.016, 5)
    post(gold, (0, 5.413, 0), (0, 6.09, 0), 0.049, n=7)
    star(0, 6.146, 0, 0.475, light)
    with transform(rot=(0, pi / 2, 0)):
        star(0, 6.146, 0, 0.43, light)


def build():
    quay()
    spruce()
