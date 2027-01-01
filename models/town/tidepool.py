"""Sao Biển, the little enamel humpback on the compass fountain."""

from math import cos, sin, pi, tau, sqrt
from kit import detail, ell, tube, transform, zero
from landmarks import grid

indigo, blue, surf, pearl = "174687", "207ccd", "49c7df", "fff0d6"


def fin(sections, fluke=False):
    # Sweep a teardrop foil from the shoulder to the recurved tip.
    rows, colors = [], []
    for i, (x, y, z, h, d, bank) in enumerate(sections):
        row = []
        for j in range(18):
            t = tau * j / 18
            u = h * sin(t) * (1 + 0.34 * cos(t))
            v = d * cos(t)
            row.append(
                (
                    x,
                    y + u * cos(bank) - v * sin(bank),
                    z + v * cos(bank) + u * sin(bank),
                )
            )
            if i:
                colors.append(
                    ("56c8e2" if fluke else "b1edef")
                    if j >= 14
                    else ("318ed3" if j < 9 else indigo) if i < 5 else "54cbe8"
                )
        rows.append(row)
    grid(colors, rows, close=True, caps=True)


def whale():
    w, h, d = 1.626, 1.326, 1.814
    cy, cz = 3.45, 0.04

    def front(x, y):
        return cz + d * sqrt(max(0.001, 1 - (x / w) ** 2 - ((y - cy) / h) ** 2))

    # Continuous sections, rotated at the tail stock so it can rise
    # out of the wave without folding the underside back into itself.
    sections = []
    for i in range(19):
        a = max(0.004, i * pi / 36)
        sections.append((0, cy, cz + d * cos(a), w * sin(a), h * sin(a), 0))
    sections += [
        (-0.01, 3.45, -0.33, 1.589, 1.29, 0.015),
        (-0.066, 3.43, -0.72, 1.46, 1.185, 0.04),
        (-0.18, 3.389, -1.09, 1.258, 1.018, 0.08),
        (-0.35, 3.349, -1.42, 1.037, 0.834, 0.14),
        (-0.632, 3.368, -1.72, 0.804, 0.659, 0.27),
        (-0.975, 3.49, -1.96, 0.603, 0.518, 0.52),
        (-1.379, 3.707, -2.157, 0.464, 0.405, 0.84),
        (-1.701, 4.055, -2.28, 0.354, 0.321, 1.19),
        (-1.897, 4.454, -2.311, 0.298, 0.278, 1.49),
        (-1.946, 4.823, -2.274, 0.301, 0.244, 1.68),
        (-1.959, 5.119, -2.203, 0.413, 0.227, 1.87),
        (-1.959, 5.226, -2.134, 0.31, 0.124, 2.04),
        (-1.959, 5.274, -2.1, 0.114, 0.056, 2.06),
    ]
    rows, colors = [], []
    for i, (x, y, z, rx, ry, tilt) in enumerate(sections):
        row = []
        for j in range(48):
            a = tau * j / 48
            u = rx * cos(a)
            v = ry * sin(a)
            # Pale countershading rises to meet the swept corners of the smile.
            v += (0.142 * abs(cos(a)) ** 5 - 0.078) * min(1, i / 6) * max(0, 1 - i / 23)
            row.append((x + u, y + v * cos(tilt), z + v * sin(tilt)))
            if i:
                if 24 <= j < 48 and i <= 23:
                    tone = pearl if i < 17 else "b5edeb"
                elif j in (0, 23, 24, 47):
                    tone = surf
                else:
                    tone = "2e93d5" if i < 23 else blue
                colors.append(tone)
        rows.append(row)
    grid(colors, rows, close=True, caps=True)
    for sign in [-1, 1]:
        with transform(scale=(sign, 1, 1)):
            fin(
                [
                    (1.18, 3.14, 0.168, 0.078, 0.215, 0.1),
                    (1.42, 3.046, 0.178, 0.176, 0.384, 0.24),
                    (1.755, 3.026, 0.161, 0.19, 0.485, 0.39),
                    (2.064, 3.117, 0.044, 0.162, 0.428, 0.54),
                    (2.328, 3.295, -0.148, 0.114, 0.315, 0.66),
                    (2.516, 3.499, -0.323, 0.061, 0.181, 0.86),
                    (2.622, 3.65, -0.459, 0.009, 0.019, 0.94),
                ]
            )
        with transform(
            (-1.959, 5.069, -2.205), rot=(0, 0.32, 0.23), scale=(sign, 1, 1)
        ):
            fin(
                [
                    (0, 0, 0, 0.155, 0.145, -0.27),
                    (0.27, 0.04, 0.015, 0.244, 0.305, -0.32),
                    (0.554, 0.13, 0.006, 0.248, 0.384, -0.423),
                    (0.867, 0.285, -0.016, 0.189, 0.362, -0.484),
                    (1.202, 0.52, 0.015, 0.107, 0.262, -0.57),
                    (1.411, 0.775, 0.085, 0.059, 0.151, -0.76),
                    (1.526, 0.99, 0.183, 0.009, 0.016, -0.93),
                ],
                True,
            )
        # Dark enamel bezel with two reflections and a turquoise lower iris.
        x = sign * 0.856
        with transform(
            (x, 3.666, front(x, 3.666) - 0.008), rot=(-0.19, sign * 0.606, 0)
        ):
            ell("136192", zero, (0.225, 0.261, 0.085), 20, 12)
            ell("112342", (0, 0, 0.041), (0.199, 0.234, 0.119), 22, 14)
            ell("3b90bb", (0, -0.111, 0.114), (0.128, 0.084, 0.034), 14, 7)
            ell("fffefd", (-0.059, 0.082, 0.144), (0.065, 0.075, 0.032), 12, 7)
            ell("d8fffa", (0.073, -0.047, 0.155), (0.027, 0.029, 0.017), 9, 5)
        with transform(
            (sign * 1.114, 3.427, front(1.114, 3.427)), rot=(0, sign * 0.795, 0)
        ):
            ell("fb928c", zero, (0.183, 0.08, 0.049), 14, 7)
            ell("ffccc0", (-0.049, 0.028, 0.047), (0.056, 0.016, 0.009), 8, 4)
        with detail():
            # Constellations on the temples, including the back of the head.
            for i, (k, r) in enumerate(
                [
                    (14, 0.072),
                    (17, 0.103),
                    (15, 0.045),
                    (18, 0.057),
                    (20, 0.084),
                    (21, 0.053),
                    (22, 0.088),
                    (19, 0.041),
                ]
            ):
                j = [6, 5, 4, 7, 6, 3, 5, 3][i]
                center = rows[k][j if sign > 0 else 24 - j]
                ell(
                    "91e4ed",
                    center,
                    (r * 0.57, r, r),
                    9,
                    6,
                    (0, sign * 0.24, sign * 0.63),
                )
            for k in range(1, 4):
                path = []
                for i in range(13):
                    f = i / 12
                    x = sign * (0.228 * k) * (1.0 + 0.152 * sin(pi * f) - 0.366 * f * f)
                    y = 3.139 - 0.872 * f + 0.045 * k
                    path.append((x, y, front(x, y) + 0.009))
                tube("ffebc2", path, 0.012, 5)
    arc = []
    for i in range(-18, 19):
        f = i / 18
        x, y = 0.557 * f, 3.301 + 0.154 * f**2
        arc.append((x, y, front(x, y) + 0.016))
    tube("442438", arc, 0.038, 9)
    for p in (arc[0], arc[-1]):
        ell("442438", p, (0.042, 0.042, 0.042), 10, 7)
