"""The Motor Club. Y-up in game metres. Repeated bays are instanced in scene.js."""

from kit import *

ink = "101b32"
panel = "233651"
steel = "415879"
trim = "8296ae"
marine = "12435b"
red = "ed4246"
wine = "952e43"
cream = "ffe3b0"
gold = "ffab37"
amber = "fff197"
ice = "fff8c1"
aqua = "58b6ce"
sides = (-1, 1)


def stripe(col, r, w, y, n=128):
    lathe(col, zero, [(r - w, y), (r, y)], n)


def circuit():
    asset("Salon")
    box(ink, (0, -0.19, 0), (53, 0.31, 53))
    # Polished rectified terrazzo with a recessed joint and swept track inlays.
    for i in range(-10, 10):
        for j in range(-10, 10):
            box(
                ["495870", "4c5b73", "4a586f"][(i * 13 + j * 7 + i * j) % 3],
                (i * 1.8 + 0.9, -0.029, j * 1.8 + 0.9),
                (1.794, 0.058, 1.794),
                0.012,
            )
    for r, w, color in [
        (7.93, 0.10, cream),
        (7.74, 0.032, gold),
        (5.1, 0.053, trim),
        (4.98, 0.10, steel),
    ]:
        stripe(color, r, w, 0.006)
    for j in range(96):
        with transform(rot=(0, tau * j / 96, 0)):
            if j % 2 == 0:
                box(trim, (0, 0.006, 5.32), (0.21, 0.006, 0.043))
            if j % 12 < 4:
                for s in sides:
                    box(
                        cream if j % 12 < 3 else gold,
                        (0, 0.009, 6.42 + 0.111 * s),
                        (0.09, 0.005, 0.282),
                        rot=(0, -s * 0.52, 0),
                    )
    for s in sides:
        for j in range(16):
            for k in range(3):
                box(
                    cream if (j + k) % 2 else panel,
                    (s * (2.43 + k * 0.29), 0.005, 9.4 + 0.29 * j),
                    (0.291, 0.007, 0.291),
                )
        for x, c in [(2.17, gold), (3.28, cream)]:
            box(c, (s * x, 0.004, 12.82), (0.07, 0.006, 7.22))


def crown():
    asset("Canopy")
    box(ink, (0, 10.9, 0), (37, 0.31, 37))
    for i in range(-4, 5):
        for sign in sides:
            x = i * 3.7
            z = 11.86 * sign
            box(panel, (x, 10.62, z), (3.54, 0.22, 10.47), 0.07)
            for k in (-1, 1):
                box(steel, (x + 1.58 * k, 10.4, z), (0.21, 0.27, 10.48), 0.048)
                box(ice, (x + 1.58 * k, 10.25, z), (0.103, 0.034, 9.64), 0.014)
    # Two concentric suspended luminaires, radial ribs and bezel downlights.
    for r, y in [(4.23, 8.38), (6.58, 9.71)]:
        lathe(
            ink,
            zero,
            [
                (r - 0.29, y + 0.47),
                (r - 0.29, y + 0.06),
                (r - 0.21, y),
                (r + 0.21, y),
                (r + 0.29, y + 0.06),
                (r + 0.29, y + 0.45),
                (r - 0.29, y + 0.47),
            ],
            112,
        )
        stripe(ice, r + 0.194, 0.388, y - 0.01)
        for dy, c in [(0.072, gold), (0.14, aqua), (0.37, trim)]:
            ring(c, (0, y + dy, 0), r + 0.29, 0.032, n=112)
        for j in range(12):
            with transform(rot=(0, tau * j / 12, 0)):
                post(steel, (0, y + 0.42, r), (0, 10.9, r), 0.043)
                box(panel, (0, y + 0.26, r + 0.3), (0.155, 0.504, 0.062), 0.02)
                with detail():
                    box(amber, (0, y + 0.24, r + 0.34), (0.071, 0.32, 0.031))
    for i in range(16):
        with transform(rot=(0, tau * i / 16, 0)):
            box(steel, (0, 10.54, 3.56), (0.14, 0.21, 6.31), 0.021)
            for r in (4.8, 6.12, 12.2):
                lathe(
                    panel,
                    (0, 10.13, r),
                    [(0.29, 0), (0.35, 0.07), (0.35, 0.39), (0.24, 0.51)],
                    18,
                )
                post(ice, (0, 10.12, r), (0, 10.145, r), 0.264, n=20)


def plinth(name, r, height, edge):
    asset(name)
    # Ground seal, recessed luminous shadow gap, brushed rim, enamel deck.
    lathe(
        ink,
        zero,
        [
            (0.003, 0),
            (r - 0.13, 0),
            (r - 0.05, 0.042),
            (r - 0.05, 0.12),
            (r - 0.144, 0.16),
            (r - 0.14, height - 0.145),
            (r, height - 0.115),
            (r, height - 0.056),
            (r - 0.034, height - 0.021),
            (r - 0.082, height),
            (0.001, height),
        ],
        96,
    )
    lathe(edge, zero, [(r - 0.07, 0.116), (r - 0.07, height - 0.115)], 96)
    lathe(
        "637899",
        zero,
        [
            (r - 0.012, height - 0.11),
            (r + 0.005, height - 0.094),
            (r + 0.004, height - 0.069),
        ],
        96,
    )
    stripe("344663", r - 0.147, r - 0.147, height + 0.002, 96)
    stripe(edge, r - 0.121, 0.055, height + 0.005, 96)
    stripe(trim, r - 0.235, 0.014, height + 0.005, 96)
    for i in range(48):
        with transform(rot=(0, tau * i / 48, 0)):
            if i % 6 in (0, 1, 2):
                box(
                    ice if i % 6 == 0 else trim,
                    (0, height + 0.008, r - 0.35),
                    (0.107, 0.006, 0.085),
                    rot=(0, 0.36, 0),
                )
            if not i % 4:
                box(panel, (0, 0.125, r - 0.053), (0.139, 0.235, 0.066), 0.021)
                post(trim, (0, 0.133, r - 0.015), (0, 0.133, r - 0.003), 0.032, n=6)
    for i in range(8):
        with transform(rot=(0, tau * (i + 0.5) / 8, 0)):
            lathe(
                ink,
                (0, height, r - 0.344),
                [(0.12, 0), (0.088, 0.055), (0.06, 0.058)],
                12,
            )
            post(
                ice,
                (0, height + 0.049, r - 0.344),
                (0, height + 0.064, r - 0.344),
                0.063,
                n=12,
            )


def tool_cart(x):
    # Caster wheels, graduated drawers, folded lips, tools and oil canisters.
    with transform((x, 0, 1.01)):
        for s in sides:
            for z in (-0.36, 0.36):
                post(
                    ink,
                    (s * 1.15, 0.137, z - 0.08),
                    (s * 1.15, 0.137, z + 0.08),
                    0.127,
                    n=12,
                )
                post(
                    trim,
                    (s * 1.15, 0.137, z + 0.08),
                    (s * 1.15, 0.137, z + 0.10),
                    0.056,
                )
        box(wine, (0, 0.84, 0), (2.74, 1.29, 0.96), 0.09)
        for i in range(4):
            y = 0.4 + i * 0.29
            box(red, (0, y, 0.495), (2.54, 0.266, 0.072), 0.032)
            box(ink, (0, y + 0.049, 0.54), (2.31, 0.104, 0.034))
            box(trim, (0, y + 0.086, 0.565), (2.36, 0.047, 0.052), 0.016)
        box(ink, (0, 1.51, 0), (2.86, 0.156, 1.04), 0.047)
        box(steel, (0, 1.587, 0), (2.61, 0.044, 0.844), 0.021)
        for i, c in enumerate((gold, red, marine)):
            x = -0.97 + 0.325 * i
            lathe(c, (x, 1.61, 0.04), [(0.119, 0), (0.119, 0.404), (0.081, 0.466)], 16)
            post(ink, (x, 2.07, 0.04), (x, 2.166, 0.04), 0.076, n=12)
            post(cream, (x, 1.75, 0.04), (x, 1.89, 0.04), 0.12, n=16)
        for j in range(3):
            box(
                ink,
                (0.72, 1.65 + 0.086 * j, -0.04),
                (0.766, 0.088, 0.43),
                0.036,
                (0, j * 0.07, 0),
            )


def tyre_stack(x):
    for i in range(3):
        with transform((x, 0.025 + i * 0.455, 1.02), rot=(0, i * 0.48, 0)):
            lathe(
                ink,
                zero,
                [
                    (0.498, 0.01),
                    (0.745, 0.01),
                    (0.82, 0.073),
                    (0.84, 0.133),
                    (0.84, 0.322),
                    (0.794, 0.406),
                    (0.733, 0.439),
                    (0.503, 0.439),
                    (0.47, 0.36),
                    (0.47, 0.069),
                    (0.498, 0.01),
                ],
                32,
            )
            for y in (0.147, 0.286):
                ring("2f3c50", (0, y, 0), 0.84, 0.014, n=32, sides=4)
            with detail():
                for j in range(28):
                    with transform(rot=(0, tau * j / 28, 0)):
                        for s in sides:
                            box(
                                "273249",
                                (0.028 * s, 0.22 + 0.083 * s, 0.834),
                                (0.043, 0.179, 0.014),
                                rot=(0, 0, 0.32 * s),
                            )


def ribs():
    box(panel, (0, 5.38, -0.19), (36, 10.8, 0.389))
    for y, h, w, c in [
        (0.4, 0.8, 0.24, ink),
        (0.68, 0.065, 0.27, aqua),
        (2.07, 0.13, 0.18, red),
        (2.32, 0.06, 0.18, gold),
        (8.84, 0.46, 0.27, ink),
        (9.13, 0.095, 0.28, ice),
        (9.53, 0.59, 0.33, marine),
        (10.1, 0.34, 0.41, steel),
    ]:
        box(c, (0, y, w / 2), (36, h, w))
    for i in range(-8, 9):
        x = 2.055 * i
        box(marine if i % 2 else "184a61", (x, 5.64, 0.041), (2.032, 6.05, 0.073))
        for k in range(3):
            box(steel, (x, 1.35 + 0.174 * k, 0.068), (1.931, 0.087, 0.069))
        if abs(i) in (3, 7):
            box(ink, (x, 5.3, 0.296), (0.818, 10.58, 0.64), 0.09)
            for s in sides:
                box(steel, (x + 0.346 * s, 5.13, 0.66), (0.11, 10.12, 0.155), 0.05)
                box(gold, (x + 0.351 * s, 5.24, 0.747), (0.041, 9.18, 0.036))
            box(red, (x, 4.55, 0.574), (0.592, 7.685, 0.311), 0.078)
            box(ice, (x, 4.94, 0.748), (0.172, 6.432, 0.051), 0.024)
            box(panel, (x, 0.73, 0.58), (0.989, 1.46, 0.671), 0.08)
            for j in range(4):
                box(
                    gold,
                    (x, 0.31 + 0.244 * j, 0.932),
                    (0.62, 0.078, 0.033),
                    rot=(0, 0, 0.173),
                )


def shutter(x, n):
    with transform((x, 0, 0.29)):
        box(ink, (0, 3.29, 0), (7.04, 6.59, 0.323), 0.124)
        box(steel, (0, 2.77, 0.199), (6.57, 5.497, 0.236))
        for i in range(15):
            box(
                "466280" if i % 2 else "425e7a",
                (0, 0.218 + 0.35 * i, 0.331),
                (6.48, 0.324, 0.103),
                0.031,
            )
        for s in sides:
            box(panel, (s * 3.216, 2.728, 0.39), (0.128, 5.417, 0.258), 0.038)
            for j in range(6):
                box(gold, (s * 3.216, 0.253 + j * 0.247, 0.531), (0.126, 0.124, 0.026))
        for x in (-2.14, 0, 2.14):
            box(ink, (x, 3.581, 0.448), (1.829, 0.693, 0.113), 0.054)
            box(marine, (x, 3.58, 0.528), (1.638, 0.524, 0.044), 0.022)
            box(aqua, (x, 3.746, 0.555), (1.613, 0.062, 0.033))
        label(cream, "BOX   %02d" % n, (0, 5.987, 0.213), 0.574, 0.049)
        box(amber, (0, 5.5, 0.328), (6.367, 0.063, 0.084), 0.026)
        for s in sides:
            for j in range(3):
                box(
                    red,
                    (s * (2.022 + 0.38 * j), 6, 0.199),
                    (0.15, 0.64, 0.085),
                    0.022,
                    (0, 0, -0.32 * s),
                )


def backdrop(crest):
    asset("MotorClub")
    ribs()
    for s in sides:
        shutter(10.26 * s, 1 if s < 0 else 2)
        tyre_stack(s * 15.88)
        tool_cart(s * 4.22)
    for i in range(-11, 12):
        box(ink, (i * 0.497, 5.02, 0.233), (0.443, 6.62, 0.23), 0.043)
    with transform((0, 6.81, 0.363), scale=(1.55, 1.55, 1.55)):
        crest()
    box(wine, (0, 4.311, 0.386), (10.772, 2.033, 0.176), 0.08)
    box(red, (0, 4.453, 0.49), (10.734, 1.921, 0.163), 0.078)
    label(ink, "BUMP BAY", (0, 4.4, 0.613), 1.369, 0.146)
    label(ice, "BUMP BAY", (0, 4.482, 0.727), 1.369, 0.083)
    label(amber, "M   O   T   O   R   S", (0, 2.571, 0.543), 0.536, 0.071)
    for s in sides:
        for i in range(3):
            box(
                cream,
                (s * (4.12 + i * 0.396), 4.45, 0.59),
                (0.162, 0.84, 0.057),
                0.022,
                (0, 0, -0.4),
            )
    asset("MotorSide")
    ribs()
    for s in sides:
        tyre_stack(s * 15.97)
        tool_cart(s * 10.17)
        box(ink, (s * 10.28, 5.43, 0.299), (6.57, 5.275, 0.34), 0.128)
        box(trim, (s * 10.28, 5.43, 0.478), (6.304, 4.99, 0.095), 0.043)
        for row in range(2):
            for j in range(12):
                box(
                    cream if (j + row) % 2 else ink,
                    (s * (7.375 + j * 0.524), 2.022 + row * 0.525, 0.287),
                    (0.524, 0.525, 0.097),
                )
    # Glass block clerestory and a suspended rack of spare alloy rims.
    for i in range(-4, 5):
        box("286183", (i * 1.219, 5.562, 0.236), (1.157, 4.253, 0.148), 0.05)
        for h in (4.14, 7.21):
            box(aqua, (i * 1.219, h, 0.332), (1.15, 0.132, 0.057))
    for j in range(2):
        for i in range(-2, 3):
            with transform((i * 2.11, 1.158 + j * 1.937, 0.725), (pi / 2, 0, 0)):
                lathe(
                    steel,
                    zero,
                    [
                        (0.765, -0.16),
                        (0.832, -0.13),
                        (0.832, 0.11),
                        (0.79, 0.17),
                        (0.71, 0.17),
                        (0.718, -0.14),
                    ],
                    32,
                )
                ring(trim, (0, 0.168, 0), 0.78, 0.041)
                post(ink, (0, -0.193, 0), (0, 0.11, 0), 0.714, n=24)
                post(gold, (0, 0.112, 0), (0, 0.213, 0), 0.196, n=16)
                for k in range(5 + j * 2):
                    with transform(rot=(0, tau * k / (5 + j * 2), 0)):
                        box(
                            trim if j else cream,
                            (0, 0.162, 0.409),
                            (0.157, 0.084, 0.563),
                            0.029,
                            (0, 0.18, 0),
                        )
    asset("MotorEntry")
    ribs()
    for s in sides:
        shutter(s * 10.26, 3 if s < 0 else 4)
        tool_cart(s * 15.87)
        box(steel, (s * 2.225, 2.579, 0.532), (0.395, 5.16, 1.036), 0.111)
        box(ice, (s * 2.225, 2.596, 1.061), (0.094, 4.762, 0.063), 0.022)
    box(ink, (0, 2.561, 0.283), (4.31, 5.13, 0.311))
    box(red, (0, 5.731, 0.589), (5.93, 1.342, 1.084), 0.137)
    label(ice, "LỐI RA", (0, 5.78, 1.189), 0.755, 0.062)
    for s in sides:
        asset("MotorLeaf" + ("L" if s < 0 else "R"))
        box(ink, (0, 2.51, 0), (2.062, 5.022, 0.184), 0.059)
        box("26618b", (0, 2.991, 0.097), (1.863, 3.576, 0.129), 0.051)
        for j in range(3):
            box(
                "4282a3",
                (0, 3.974 + j * 0.229, 0.172),
                (1.842, 0.104, 0.03),
                rot=(0, 0, 0.33),
            )
        box(marine, (0, 0.607, 0.087), (1.891, 1.009, 0.163), 0.06)
        for y in (0.158, 1.19, 4.78):
            box(gold, (0, y, 0.196), (2.011, 0.077, 0.048))
        x = -s * 0.641
        post(trim, (x, 1.828, 0.428), (x, 2.989, 0.428), 0.068)
        for y in (1.83, 2.988):
            post(gold, (x, y, 0.178), (x, y, 0.435), 0.099)


def gallery(crest):
    circuit()
    crown()
    backdrop(crest)
    plinth("GrandPrix", 4.09, 0.467, aqua)
    plinth("Touring", 3.767, 0.372, amber)
    plinth("Sprint", 2.734, 0.372, aqua)
