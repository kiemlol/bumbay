"""Bump Bay's Dream II. Dimensions in mm, with separate axles and headset."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from motor import *

plum = paint("Black cherry lacquer", "54182e", 0.26, 0.225)
deep = paint("Bordeaux edge", "380f22", 0.22, 0.268)
glaze = paint("Candy highlight", "84314a", 0.25, 0.22)
ivory = paint("Ivory leg shield", "fff5de", 0.055, 0.32)
gasket = paint("Apron welt", "e6daba", 0.08, 0.54)
gold = paint("Champagne pinstripe", "ffc052", 0.34, 0.25)
sticker = paint("Vermilion flash", "e51e42", 0.12, 0.24)
reflector = paint("Amber prismatic", "ff730e", 0.16, 0.21, 0.18)
for m in (plum, glaze, deep):
    bs = m.node_tree.nodes.get("Principled BSDF").inputs
    bs["Coat Weight"].default_value = 0.61
    bs["Coat Roughness"].default_value = 0.18


def engine_disc(mat, x, y, z, rad, width, side=1, n=36):
    rod(mat, (x, y, z), (x + width * side, y, z), rad, n, 1.4)


def rim(z):
    part("Tyre • centre groove and chevron tread")
    turn(
        rubber,
        z,
        300,
        [
            (-26, 239),
            (-36, 250),
            (-36, 271),
            (-31, 283),
            (-21, 295),
            (-9, 300),
            (9, 300),
            (21, 295),
            (31, 283),
            (36, 271),
            (36, 250),
            (26, 239),
        ],
        res(64, 112),
    )
    for side in sides:
        for band in (253, 265, 277):
            turn(
                tread,
                z,
                300,
                [(34 * side, band), (37 * side, band), (37 * side, band + 2), (34 * side, band + 2)],
                48,
            )
        for i in range(44):
            t = i * tau / 44

            def treadpoint(x, r, a):
                return (side * x, 300 + r * cos(a), z + r * sin(a))

            pipe(
                tread,
                [treadpoint(4, 299, t), treadpoint(20, 294, t + 0.057), treadpoint(31, 281, t + 0.075)],
                2.28,
                5,
            )
    part("Rolled rim • cross-laced spokes and nipples")
    turn(
        chrome,
        z,
        300,
        [
            (-27, 246),
            (-29, 241),
            (-22, 237),
            (-14, 234),
            (-11, 228),
            (11, 228),
            (14, 234),
            (22, 237),
            (29, 241),
            (27, 246),
        ],
        64,
    )
    turn(
        steel,
        z,
        300,
        [
            (-42, 71),
            (-47, 77),
            (-41, 83),
            (-33, 83),
            (-29, 75),
            (29, 75),
            (33, 83),
            (41, 83),
            (47, 77),
            (42, 71),
        ],
        48,
    )
    for j in range(36):
        a = j * tau / 36
        s = 1 if j % 2 else -1
        b = a + (0.88 if j % 4 < 2 else -0.88)
        base = V((s * 37, 300 + 76 * cos(b), z + 76 * sin(b)))
        tip = V((s * 7, 300 + 231 * cos(a), z + 231 * sin(a)))
        rod(chrome, base, tip, 1.85, 6)
        rod(steel, tip.lerp(base, 0.075), tip, 3.63, 6)
        oval(chrome, *base, 4, 4, 4, 6)
    engine_disc(steel, -45, 300, z, 76, 90)
    for s in sides:
        engine_disc(chrome, s * 44, 300, z, 65, 6, s)
        engine_disc(edge, s * 49, 300, z, 58, 5, s)
        engine_disc(grey, s * 52, 300, z, 29, 6, s)
        engine_disc(steel, s * 58, 300, z, 23, 9, s)
        for i in range(6):
            t = i * pi / 3
            fastener(s * 52, 300 + 48 * cos(t), z + 48 * sin(t), 3, s)
    rod(black, (0, 65, z), (0, 88, z), 4.6, 8)


def fender(z, begin, end, width, rad):
    rows = []
    for j in range(35):
        a = begin + (end - begin) * j / 34
        rows.append(
            [
                (x * width, 300 + (rad + k) * cos(a), z + (rad + k) * sin(a))
                for x, k in [
                    (-1, -42),
                    (-1, -12),
                    (-0.81, 1),
                    (-0.51, 7),
                    (0, 9),
                    (0.51, 7),
                    (0.81, 1),
                    (1, -12),
                    (1, -42),
                    (0.88, -42),
                    (0.86, -12),
                    (0.54, -4),
                    (0, -1),
                    (-0.54, -4),
                    (-0.86, -12),
                    (-0.88, -42),
                ]
            ]
        )
    shell(plum, rows)
    for i in (0, 8):
        pipe(glaze, [q[i] for q in rows], 2.4, 7)


assembly("Chassis")
assembly("Steering", (0, 1020, 420), "Chassis")
assembly("FrontWheel", (0, 300, 674), "Steering")
rim(674)
assembly("RearWheel", (0, 300, -674), "Chassis")
rim(-674)
select("Chassis")
part("Pressed backbone and rear arches")
fender(-674, -1.31, 1.49, 65, 352)
loft(
    plum,
    [
        (-992, 0, 731, 68, 19),
        (-918, 0, 722, 102, 56),
        (-684, 0, 738, 118, 84),
        (-318, 0, 682, 133, 120),
        (-176, 0, 642, 121, 136),
        (-51, 0, 507, 114, 146),
        (21, 0, 412, 93, 87),
        (294, 0, 534, 54, 66),
    ],
)
loft(
    deep,
    [
        (341, 0, -169, 80, 112),
        (409, 0, -233, 122, 191),
        (548, 0, -265, 131, 159),
        (698, 0, -267, 124, 113),
        (777, 0, -293, 101, 107),
    ],
    "y",
)
for s in sides:
    part("Pressed side cover and layered racing stripe")
    outline = [(-66, 563), (-192, 633), (-354, 632), (-398, 599), (-348, 483), (-273, 444), (-85, 440)]
    edgeplate(plum, [(s * 108, y, z) for z, y in outline], (s * 29, 0, 0), 1.6, 4)
    for mat, off, coords in [
        (deep, 139, [(-81, 476), (-91, 528), (-325, 582), (-386, 572), (-353, 490), (-262, 466)]),
        (sticker, 142, [(-77, 469), (-175, 498), (-361, 548), (-378, 570), (-279, 549), (-222, 522)]),
        (gold, 143, [(-126, 453), (-309, 476), (-350, 504), (-208, 474)]),
        (glaze, 144, [(-193, 558), (-362, 605), (-371, 588)]),
        (chrome, 145, [(-76, 485), (-161, 519), (-317, 541), (-134, 500)]),
    ]:
        edgeplate(mat, [(s * off, y, z) for z, y in coords], (s * 1.3, 0, 0), 0)
    letters("Dream II", (s * 148, 519, -243), (0, 3, -s * 42), (0, 36, 0), ivory, True)
    edgeplate(
        deep,
        [(s * 122, 723, -739), (s * 122, 797, -733), (s * 122, 792, -99), (s * 122, 690, -165)],
        (s * 9, 0, 0),
        1,
        3,
    )
    for y, mat, k in [(705, sticker, 8), (716, chrome, 3), (698, gold, 2)]:
        pipe(mat, [(s * 135, y, -384), (s * 135, y + 28, -908)], k, 8)
    letters("HONDA", (s * 138, 730, -245), (0, 0, -s * 34), (0, 32, 0), chrome)
    part("Passenger foot pegs and swing arm")
    edgeplate(
        steel,
        [(s * 58, 268, -701), (s * 58, 337, -697), (s * 58, 346, -241), (s * 58, 278, -201)],
        (s * 21, 0, 0),
        1.2,
    )
    for z in (-677, -301):
        fastener(s * 89, 301, z, 15, s)
    rod(grey, (s * 90, 306, -437), (s * 153, 354, -412), 17, 14, 4)
    rod(rubber, (s * 152, 354, -412), (s * 179, 447, -454), 18, 14, 4)
    for k in range(6):
        rod(
            trim,
            (s * (152 + 4 * k), 356 + k * 14, -412 - 6 * k),
            (s * (153 + 4 * k), 360 + k * 14, -414 - 6 * k),
            18.5,
            10,
        )
    part("Oil shocks • ferrules, spindles and spring")

    def shock(u):
        return (s * 117, 326 + 408 * u, -650 + 70 * u)

    for a, b, r, m in [
        (0, 1, 13, grey),
        (0.03, 0.53, 22, steel),
        (0.42, 0.936, 31, chrome),
        (0.41, 0.46, 34, grey),
        (0.54, 0.58, 33, steel),
        (0.896, 0.94, 34, dark),
    ]:
        rod(m, shock(a), shock(b), r, 20, 3)
    coil = []
    for j in range(100):
        x, y, z = shock(0.055 + 0.348 * j / 99)
        coil.append((x + 20 * cos(j * 0.53), y, z + 20 * sin(j * 0.53)))
    pipe(chrome, coil, 3.8, 6)
    for u in (0, 1):
        x, y, z = shock(u)
        engine_disc(steel, s * 93, y, z, 29, 49, s)
        fastener(s * 143, y, z, 14, s)
part("Channel chain guard • left")
edgeplate(
    edge,
    [
        (88, y, z)
        for z, y in [
            (-738, 289),
            (-712, 368),
            (-620, 391),
            (-152, 386),
            (-96, 355),
            (-113, 277),
            (-189, 249),
            (-641, 223),
            (-705, 240),
        ]
    ],
    (27, 0, 0),
    1,
    4,
)
pipe(chrome, [(117, 300, -723), (118, 308, -227)], 4.1, 8)
pipe(deep, [(120, 301, -674), (120, 317, -227)], 20, 14, 1, 6)
for z in (-671, -225):
    fastener(141, 304, z, 11)
part("Cast aluminium crankcase")
loft(
    edge,
    [
        (-220, 0, 320, 47, 36),
        (-174, 0, 320, 118, 89),
        (-83, 0, 346, 137, 105),
        (24, 0, 355, 136, 109),
        (78, 0, 351, 107, 78),
        (139, 0, 354, 79, 62),
    ],
)
for s in sides:
    for m, x, r in [(grey, 119, 92), (chrome, 133, 88), (steel, 147, 80), (edge, 157, 75)]:
        engine_disc(m, s * x, 346, -58, r, 16, s)
    letters("HONDA", (s * 176, 348, -58), (0, 0, -s * 23), (0, 21, 0), grey)
    for j in range(6):
        a = j * tau / 6
        fastener(s * 152, 346 + 86 * sin(a), -58 + 86 * cos(a), 5, s)
    rod(dark, (s * 87, 241, -46), (s * 215, 241, -46), 12, 14)
    rod(rubber, (s * 170, 242, -46), (s * 249, 242, -46), 22, 14, 3)
    for j in range(7):
        x = 177 + 10 * j
        rod(trim, (s * x, 242, -46), (s * (x + 3), 242, -46), 23, 12)
    pipe(steel, [(s * 146, 289, -77), (s * 154, 252, -19), (s * 197, 273, 81)], 7, 10)
    rod(dark, (s * 175, 275, 81), (s * 247, 275, 81), 11, 14)
for j in range(9):
    z = 69 + 14 * j
    oval(grey if j % 2 else steel, 0, 343, z, 93, 77, 7.3, 16, 0.42)
oval(chrome, 0, 344, 202, 94, 80, 27, 16, 0.66)
part("Chromed silencer and kick start • right")
pipe(
    steel,
    [(-58, 312, 165), (-68, 229, 139), (-146, 192, 25), (-162, 198, -183), (-167, 216, -436)],
    19,
    14,
    4,
)
loft(
    chrome,
    [
        (-958, -155, 244, 49, 52),
        (-930, -155, 244, 56, 57),
        (-624, -155, 231, 55, 54),
        (-356, -158, 217, 46, 44),
        (-187, -161, 202, 24, 23),
    ],
    shape=0.92,
)
rod(grey, (-155, 244, -945), (-155, 244, -962), 46, 24)
rod(black, (-155, 244, -960), (-155, 244, -966), 32, 24)
pipe(steel, [(-131, 318, -166), (-188, 320, -149), (-198, 535, -225), (-252, 539, -231)], 9, 12, 3)
rod(rubber, (-212, 537, -229), (-262, 539, -231), 14)
part("Burgundy centre channel")
pipe(plum, [(0, 398, -9), (0, 412, 96), (0, 541, 292), (0, 823, 487), (0, 981, 448)], 63, 22, 3)
# Cream leg shield: flare out at the knees and sweep back under the seat.
part("Ivory wings and centre tunnel")
for s in sides:
    rows = []
    for y, z, w, r in [
        (216, 207, 144, 43),
        (256, 216, 174, 66),
        (358, 267, 194, 89),
        (494, 332, 215, 93),
        (646, 394, 236, 78),
        (780, 445, 216, 73),
        (902, 463, 130, 47),
        (957, 457, 86, 43),
    ]:
        rows.append(
            [
                (s * x * w, y, z + k * r)
                for x, k in [
                    (0, 0.37),
                    (0.3, 0.22),
                    (0.7, -0.21),
                    (0.972, -0.85),
                    (1, -1.08),
                    (0.95, -1.13),
                    (0.86, -0.92),
                    (0.65, -0.52),
                    (0.31, -0.13),
                    (0, 0),
                ]
            ]
        )
    shell(ivory, rows)
    pipe(gasket, [a[4] for a in rows], 4, 8, 3)
    edgeplate(
        ivory,
        [
            (s * 75, y, z)
            for z, y in [
                (-31, 553),
                (21, 534),
                (140, 552),
                (258, 658),
                (393, 827),
                (327, 472),
                (225, 267),
                (159, 258),
                (82, 441),
                (-16, 442),
            ]
        ],
        (s * 23, 0, 0),
        0.73,
        3,
    )
    pipe(
        rubber,
        [
            (s * 88, 556, -17),
            (s * 99, 538, 57),
            (s * 101, 579, 169),
            (s * 100, 668, 261),
            (s * 96, 793, 359),
        ],
        9.3,
        9,
        4,
    )
    engine_disc(dark, s * 146, 522, 177, 42, 15, s)
    engine_disc(black, s * 159, 522, 177, 31, 8, s)
    fastener(s * 168, 522, 177, 7, s)
    fastener(s * 182, 385, 186, 6, s)
    pipe(plum, [(s * 101, 441, -15), (s * 105, 542, -35)], 13, 10)
    edgeplate(
        grey,
        [(s * 118, 463, -37), (s * 118, 512, -37), (s * 118, 512, -9), (s * 118, 463, -9)],
        (3 * s, 0, 0),
    )
    for i in range(4):
        rod(chrome, (s * 121, 472 + i * 7, -32), (s * 121, 472 + i * 7, -12), 2)
loft(
    plum, [(584, 0, 517, 41, 39), (722, 0, 497, 55, 43), (835, 0, 463, 55, 54), (988, 0, 428, 45, 46)], "y"
)
letters("HONDA", (0, 879, 511), (21, 0, 0), (0, 24, -6), chrome)
letters("Dream", (0, 839, 521), (23, 0, 0), (0, 24, -6), ivory, True)
letters("II", (0, 811, 530), (26, 0, 0), (0, 23, -6), chrome)
for j in range(5):
    rod(dark, (-31, 712 + 12 * j, 541 - j * 3), (31, 712 + 12 * j, 541 - j * 3), 3.1, 8)

part("Two-up saddle • pressed ribs with welt and grab strap")
profile = [
    (-846, 84, 872),
    (-812, 124, 901),
    (-672, 146, 903),
    (-498, 151, 892),
    (-336, 149, 877),
    (-114, 130, 867),
    (10, 107, 862),
    (64, 91, 846),
    (80, 34, 814),
]
loft(leather, [(z, 0, (y + 745) / 2, w, (y - 745) / 2) for z, w, y in profile], shape=0.5, n=26, steps=3)
for s in sides:
    pipe(trim, [(s * w * 0.95, 771, z) for z, w, y in profile], 3.6, 7, 3)
    pipe(trim, [(s * w * 0.65, y - 5, z) for z, w, y in profile], 1.9, 6, 3)
for j in range(17):
    z = -778 + 46 * j
    y = 867 + 36 * min(1, max(0, (-z - 90) / 590))
    w = min(149, 120 - z * 0.07)
    pipe(
        dark,
        [
            (w * power(sin(t), 0.52), (y + 745) / 2 + (y - 745) / 2 * power(cos(t), 0.52) + 1, z)
            for t in [i * 0.12 for i in range(-13, 14)]
        ],
        2.05,
        6,
    )
for z, r, m in [(-418, 18, black), (-432, 2.4, trim), (-405, 2.4, trim)]:
    pipe(
        m,
        [
            (x, y, z)
            for x, y in [
                (-135, 748),
                (-154, 821),
                (-138, 872),
                (-92, 885),
                (0, 889),
                (92, 885),
                (138, 872),
                (154, 821),
                (135, 748),
            ]
        ],
        r,
        12,
        3,
    )
part("Grab rail, baggage rack and rear light")
for s in sides:
    pipe(
        chrome,
        [
            (s * 136, 728, -491),
            (s * 139, 744, -796),
            (s * 133, 776, -844),
            (s * 118, 836, -877),
            (s * 105, 836, -1006),
            (s * 53, 836, -1026),
            (0, 836, -1026),
        ],
        12.5,
        12,
        4,
    )
    pipe(steel, [(s * 105, 836, -998), (s * 109, 785, -935), (s * 126, 765, -835)], 6.5, 10, 2)
    for z in (-530, -744, -831):
        fastener(s * 139, 727, z, 7, s)
for z in (-887, -927, -967):
    rod(chrome, (-103, 836, z), (103, 836, z), 6.5, 10)
loft(dark, [(-989, 0, 724, 130, 54), (-955, 0, 718, 136, 56), (-899, 0, 727, 103, 62)])
loft(red, [(-1019, 0, 720, 76, 44), (-1012, 0, 720, 86, 55), (-963, 0, 720, 88, 53)], shape=0.38)
for j in range(-6, 7):
    rod(wine, (j * 11, 687, -1021), (j * 11, 752, -1021), 2, 6)
for s in sides:
    loft(
        reflector,
        [(-1006, s * 112, 719, 25, 37), (-998, s * 112, 719, 31, 47), (-951, s * 112, 719, 32, 48)],
        shape=0.42,
    )
    for j in range(4):
        rod(amber, (s * 92, 693 + 15 * j, -1009), (s * 131, 693 + 15 * j, -1009), 2, 6)
pipe(plum, [(0, 657, -927), (0, 564, -954), (0, 467, -1008), (0, 346, -1038)], 57, 16, 4)
edgeplate(rubber, [(-72, 453, -1010), (72, 453, -1010), (61, 298, -1062), (-61, 298, -1062)], (0, 0, 12))
edgeplate(deep, [(-91, 653, -994), (91, 653, -994), (76, 546, -1019), (-76, 546, -1019)], (0, 0, 21))
letters("HONDA", (0, 613, -1008), (-33, 0, 0), (0, 32, 6), ivory)
select("Steering")
part("Swept front mudguard and telescoping forks")
fender(674, -1.267, 0.984, 74, 368)
for s in sides:

    def shock(u):
        return (s * (75 + 14 * u), 300 + 641 * u, 674 - 228 * u)

    for a, b, r, m in [
        (0, 0.96, 21, chrome),
        (-0.013, 0.339, 30, steel),
        (0.33, 0.367, 31, chrome),
        (0.36, 0.57, 21, chrome),
        (0.55, 1, 34, plum),
        (0.57, 0.604, 35, glaze),
    ]:
        rod(m, shock(a), shock(b), r, 20, 4)
    engine_disc(steel, s * 52, 300, 674, 33, 48, s)
    fastener(s * 101, 300, 674, 14, s)
    fastener(s * 121, 727, 523, 7, s)
    pipe(
        black, [(s * 68, 877, 439), (s * 131, 738, 491), (s * 115, 499, 577), (s * 87, 311, 658)], 4.2, 7, 3
    )
pipe(steel, [(s * 191, 1036, 375) for s in sides], 20, 12)
part("Nacelle and fluted rectangular headlight")
loft(
    plum,
    [
        (291, 0, 1038, 91, 44),
        (322, 0, 1043, 148, 73),
        (422, 0, 1049, 181, 78),
        (528, 0, 1054, 132, 66),
        (571, 0, 1051, 102, 62),
    ],
    shape=0.42,
)
loft(chrome, [(554, 0, 1057, 91, 60), (589, 0, 1057, 89, 59)], shape=0.42)
loft(light, [(588, 0, 1057, 81, 52), (596, 0, 1057, 79, 50)], shape=0.46)
for i in range(-7, 8):
    rod(led, (10 * i, 1017, 597), (10 * i, 1097, 597), 1.52, 6)
for s in sides:
    part("Indicators")
    loft(black, [(419, s * 138, 1044, 43, 47), (535, s * 138, 1044, 39, 42)], shape=0.43)
    loft(reflector, [(509, s * 139, 1044, 36, 39), (545, s * 138, 1044, 32, 37)], shape=0.36)
    for j in range(5):
        rod(amber, (s * 115, 1023 + j * 10, 546), (s * 162, 1023 + j * 10, 546), 1.71, 6)
    part("Handlebar, controls, brake levers")
    rod(grey, (s * 96, 1044, 384), (s * 342, 1043, 318), 17, 14)
    rod(black, (s * 161, 1043, 367), (s * 232, 1043, 348), 34, 17, 4)
    rod(rubber, (s * 220, 1043, 348), (s * 365, 1043, 312), 23, 16, 3)
    for j in range(13):
        x = s * (229 + 10 * j)
        z = 345 - j * 2.5
        rod(trim, (x, 1043, z), (x + s * 3, 1043, z - 0.7), 24.2, 14)
    edgeplate(
        sticker,
        [(s * 183, 1054, 327), (s * 213, 1054, 321), (s * 213, 1038, 321), (s * 183, 1038, 327)],
        (0, 0, -6),
    )
    oval(grey, s * 198, 1019, 320, 10, 8, 6, 10)
    pipe(
        steel,
        [(s * 183, 1035, 364), (s * 223, 1038, 411), (s * 247, 1036, 418), (s * 369, 1022, 392)],
        6.1,
        10,
        4,
    )
    oval(chrome, s * 372, 1022, 391, 10, 10, 10, 10)
    part("Stalk with rectangular rearview mirror")
    pipe(
        chrome,
        [(s * 204, 1057, 374), (s * 204, 1109, 378), (s * 246, 1189, 398), (s * 337, 1231, 401)],
        6.6,
        12,
        3,
    )
    rod(dark, (s * 204, 1063, 374), (s * 204, 1101, 377), 12, 10, 2)
    loft(
        black,
        [
            (379, s * 359, 1244, 63, 45),
            (394, s * 359, 1244, 69, 49),
            (418, s * 359, 1244, 57, 43),
            (428, s * 359, 1244, 31, 27),
        ],
        shape=0.49,
    )
    loft(glass, [(373, s * 359, 1244, 58, 39), (379, s * 359, 1244, 59, 40)], shape=0.47)
part("Analogue dial • gear telltales and needle")


def dial(x, v, k=0):
    return (x, 1107 + v * 0.7 + k * 0.714, 293 + v * 0.714 - k * 0.7)


for w, h, m, k in [(105, 51, grey, 0), (100, 46, black, 4), (93, 39, lcd, 8)]:
    edgeplate(
        m, [dial(x, v, k) for x, v in [(-w, -h), (w, -h), (w * 0.88, h), (-w * 0.88, h)]], (0, 4, -4), 0.76
    )
for i in range(21):
    a = i * 2.42 / 20 - 1.21

    def pt(r):
        return dial(r * sin(a), r * cos(a) - 46, 14)

    rod(ivory if i < 17 else sticker, pt(72), pt(59 if i % 4 == 0 else 66), 1.33, 6)
for s in sides:
    oval(amber, s * 79, 1099, 269, 5, 5, 6, 8)
for j in range(4):
    oval(chrome, 49 + j * 11, 1105, 274, 3, 3, 3, 8)
if not web:
    pipe(red, [dial(0, -22, 18), dial(-47, 2, 18)], 2.4, 7)
finish()
if web:
    import tempfile

    with tempfile.TemporaryDirectory(dir=root) as folder:
        file = Path(folder) / "Dream.glb"
        glb(file)
        (root / "public/dream.bin").write_bytes(gzip.compress(file.read_bytes(), compresslevel=9, mtime=0))
else:
    for area in C.screen.areas:
        if area.type == "VIEW_3D":
            area.spaces.active.region_3d.view_location = (0, 0, 0.62)
            area.spaces.active.region_3d.view_distance = 3.15
            area.spaces.active.shading.type = "MATERIAL"
            area.spaces.active.overlay.show_overlays = False
    bpy.ops.wm.save_as_mainfile(filepath=str(root / "models/Dream-II.blend"), compress=True)
