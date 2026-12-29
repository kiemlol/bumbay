"""Two open miniatures on the Vịnh Bông four-wheel chassis. Millimetres, +Z forward.
Rebuild the named editable assemblies and both phone assets with npm run models:garage.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from coachwork import *

trail = "safari" in args
body = paint("Sunset enamel" if trail else "Lagoon lacquer", "ff712b" if trail else "09bcbd", 0.28, 0.25)
ridge = paint("Shoulder highlight", "ffaf39" if trail else "46e0d6", 0.24, 0.285)
shade = paint("Deep return", "b04219" if trail else "076775", 0.35, 0.28)
cream = paint("Vanilla ivory", "fff1c8", 0.13, 0.3)
hide = paint("Saddle hide", "564231" if trail else "a74c24", 0, 0.63)
padded = paint("Rolled leather", "bc793b" if trail else "df8546", 0, 0.59)
for mat in (body, ridge, shade):
    inputs = mat.node_tree.nodes["Principled BSDF"].inputs
    inputs["Coat Weight"].default_value = 0.48
    inputs["Coat Roughness"].default_value = 0.19
assembly("Chassis")


def wheel(s, z):
    x, y = s * 654, 267
    key = ("Rear" if z < 0 else "Front") + ("Left" if s > 0 else "Right")
    assembly("Carrier" + key, (x, y, z), "Chassis")
    part("Upright, ventilated brake and inboard axle")
    rod(dark, (x - 220 * s, y, z), (x, y, z), 46, 12, 6)
    rod(steel, (x + s * 12, y, z), (x + s * 26, y, z), 122, 28, 3)
    oval(race, x + s * 29, y, z - 108, 26, 64, 24, 12, 0.53)
    assembly(key, (x, y, z), "Carrier" + key)
    part("Crowned tread • bead and shoulder")

    def spin(m, profile, n=40):
        turn(m, z, y, [(s * w, r) for w, r in profile], res(n, n * 2), x)

    r = 139 if trail else 165
    spin(
        rubber,
        [
            (-89, r),
            (-104, r + 19),
            (-108, 219),
            (-99, 245),
            (-79, 259),
            (0, 261 if trail else 267),
            (79, 259),
            (99, 245),
            (108, 219),
            (104, r + 19),
            (89, r),
        ],
    )
    spin(trim, [(105, 204), (110, 207), (110, 211), (105, 214)])
    if trail:
        for j in sides:
            for i in range(26):

                def tread_point(w, h, a):
                    t = tau * (i + 0.32 * j) / 26 + a
                    return x + s * j * w, y + h * cos(t), z + h * sin(t)

                shell(
                    tread,
                    [
                        [
                            tread_point(w, h, t + b)
                            for b, h in [(-0.08, 242), (-0.065, d), (0.066, d), (0.08, 244)]
                        ]
                        for w, d, t in [(3, 267, 0), (73, 265, 0.071), (100, 245, 0.062)]
                    ],
                )
    else:
        spin(cream, [(102, 172), (108, 179), (111, 196), (107, 201), (99, 201)])
        for j in sides:
            spin(tread, [(j * 38, 261), (j * 40, 265), (j * 45, 265), (j * 46, 261)])
    part("Two-piece rim, recessed spokes, captive wheel nuts")
    spin(alloy, [(-90, r), (-88, r - 14), (83, r - 17), (91, r)])
    spin(chrome, [(79, r), (97, r + 6), (106, r + 2), (107, r - 8), (88, r - 13)])
    spin(brass if trail else body, [(87, r - 14), (97, r - 13), (99, r - 20), (83, r - 20)])
    for i in range(6 if trail else 8):
        angle = i * tau / (6 if trail else 8)

        def p(w, d, a=0):
            return (x + s * w, y + d * cos(angle + a), z + d * sin(angle + a))

        sheet(
            cream if trail else steel,
            [
                [p(w, d, a - b), p(w + 6, d, a), p(w, d, a + b)]
                for w, d, b, a in [
                    (73, 38, 0.4, 0),
                    (84, 80, 0.23, 0.04),
                    (78, r - 38, 0.15, 0.15),
                    (88, r - 13, 0.21, 0.21),
                ]
            ],
            (-s * 20, 0, 0),
            1,
        )
        rod(steel if trail else brass, p(93, 50), p(104, 50), 7, 6)
    rod(dark, p(35, 0), p(95, 0), 63, 16, 5)
    rod(chrome, p(92, 0), p(109, 0), 37, 18, 5)
    rod(body, p(105, 0), p(112, 0), 24, 18, 3)
    select("Chassis")


for s in sides:
    for z in [-970, 970]:
        wheel(s, z)

part("Keel and open footwell")
loft(
    dark,
    [
        (-1300, 0, 287, 396, 36),
        (-1080, 0, 253, 438, 96),
        (-627, 0, 223, 478, 104),
        (493, 0, 211, 483, 98),
        (1030, 0, 251, 448, 97),
        (1320, 0, 301, 419, 37),
    ],
    shape=0.36,
)
for x in [-310, 310]:
    pipe(alloy, [(x, 174, -1260), (x, 147, -700), (x, 114, 0), (x, 143, 706), (x, 181, 1301)], 31, 10, 2)
part("Boot and bonnet • longitudinal crown")
front = (
    [
        (410, 0, 450, 483, 211),
        (550, 0, 436, 508, 232),
        (922, 0, 454, 469, 211),
        (1289, 0, 457, 458, 197),
        (1373, 0, 443, 474, 186),
        (1398, 0, 442, 457, 166),
    ]
    if trail
    else [
        (413, 0, 424, 485, 182),
        (505, 0, 417, 521, 193),
        (937, 0, 385, 479, 191),
        (1243, 0, 371, 477, 167),
        (1376, 0, 351, 479, 149),
        (1448, 0, 341, 421, 116),
        (1462, 0, 338, 344, 87),
    ]
)
rear = (
    [
        (-1264, 0, 448, 471, 183),
        (-1193, 0, 451, 501, 205),
        (-843, 0, 449, 488, 215),
        (-603, 0, 445, 504, 192),
        (-568, 0, 433, 472, 164),
    ]
    if trail
    else [
        (-1356, 0, 361, 422, 107),
        (-1305, 0, 368, 489, 157),
        (-1067, 0, 417, 481, 173),
        (-732, 0, 448, 513, 182),
        (-613, 0, 451, 494, 182),
        (-567, 0, 439, 462, 141),
    ]
)
for rows in [front, rear]:
    loft(body, rows, shape=0.31 if trail else 0.55, n=res(32, 56), steps=3)
    if not trail:
        for s in sides:
            sheet(
                cream,
                [
                    [(s * x, y + h + 5 - (x / 110) ** 3 * 2, z) for x in (24, 74, 112)]
                    for z, _, y, w, h in rows
                ],
                (0, -9, 0),
                3,
            )
            pipe(cream, [(s * 138, y + h - 1, z) for z, _, y, w, h in rows], 4, 8, 3)
for s in sides:
    part("Deep drawn wings • wheel cutout and wired return")
    for sign in sides:
        # Negative stations face the cockpit. The lower edge follows the tyre,
        # the upper one rises to the lamp nacelle independently.
        stations = [
            (-478, 229, 624, 672),
            (-357, 247, 657, 719),
            (-306, 392, 661, 764),
            (-242, 496, 663, 788),
            (-138, 562, 668, 799),
            (0, 584, 668, 801),
            (138, 557, 666, 799),
            (248, 484, 657, 779),
            (307, 375, 630, 743),
            (327, 285, 604, 696),
            (372, 272, 543, 603),
        ]
        if not trail:
            stations = [
                (-488, 162, 528, 632),
                (-362, 156, 563, 677),
                (-320, 319, 593, 711),
                (-263, 449, 613, 747),
                (-173, 526, 637, 769),
                (-57, 571, 650, 788),
                (59, 574, 655, 785),
                (161, 537, 650, 773),
                (267, 441, 621, 738),
                (309, 339, 589, 708),
                (341, 237, 546, 662),
                (397, 226, 490, 574),
                (437, 265, 432, 446),
            ]
        if sign < 0 and trail:
            stations = stations[:8] + [(295, 303, 633, 746), (309, 266, 571, 631)]
        if sign < 0 and not trail:
            # Return the rear wings into the lamp bezels, not across the lenses.
            stations = stations[:10] + [(336, 247, 554, 676), (372, 232, 532, 629), (386, 248, 508, 586)]
        rows = []
        for dz, lo, hi, w in stations:
            z = sign * (970 + dz)
            rows.append(
                [
                    (418, hi - 55, z),
                    (516, hi - 8, z),
                    (w - 72, hi, z),
                    (w - 18, hi - (hi - lo) * 0.18, z),
                    (w, hi - (hi - lo) * 0.54, z),
                    (w - 2, lo, z),
                    (w - 39, lo - 6, z),
                ]
            )
        side_panel(body, s, rows, 14, 3, 2)
        edge = [(s * p[4][0], p[5][1] + 9, p[5][2]) for p in rows]
        pipe(dark if trail else chrome, edge, 24 if trail else 9, 10, 3)
        if trail:
            pipe(alloy, [(x + 12 * s, y + 7, z) for x, y, z in edge], 7, 8, 3)
            for x, y, z in edge[1:-1:2]:
                fastener(x + 19 * s, y, z, 6, s)
        else:
            pipe(ridge, [(s * (p[3][0] - 13), p[3][1] + 6, p[3][2]) for p in rows[1:-1]], 5, 7, 3)
    part("Door, lock barrel, inset coach line and sill")
    sections = (
        [
            (-674, 643, 667),
            (-517, 622, 675),
            (-310, 524, 662),
            (18, 516, 657),
            (298, 552, 664),
            (478, 621, 676),
            (643, 649, 698),
        ]
        if trail
        else [
            (-686, 608, 701),
            (-511, 552, 674),
            (-293, 499, 640),
            (37, 474, 628),
            (277, 491, 638),
            (467, 550, 663),
            (673, 590, 705),
        ]
    )

    def door(z, h, w):
        return [
            (412, h - 35, z),
            (444, h - 4, z),
            (w - 64, h, z),
            (w - 8, h - 34, z),
            (w, h - 110, z),
            (w - 9, 244, z),
            (w - 53, 171, z),
            (437, 174, z),
            (407, 260, z),
        ]

    shell(body, [[(s * x, y, z) for x, y, z in door(*v)] for v in sample(sections, 3)])
    pipe(hide, [(s * 439, h - 9, z) for z, h, w in sections], 18, 10, 3)
    pipe(cream if not trail else ridge, [(s * (w - 2), h - 56, z) for z, h, w in sections], 7, 8, 3)
    pipe(
        shade,
        [
            (s * x, y, z)
            for x, y, z in (
                [
                    (673, 552, -469),
                    (668, 489, -425),
                    (658, 272, -400),
                    (649, 236, -275),
                    (657, 234, 315),
                    (664, 265, 372),
                    (670, 531, 406),
                ]
                if trail
                else [
                    (657, 494, -447),
                    (658, 436, -429),
                    (637, 276, -354),
                    (624, 231, -246),
                    (622, 226, 200),
                    (640, 253, 294),
                    (651, 454, 373),
                ]
            )
        ],
        4,
        6,
        3,
    )
    h = 442 if trail else 396
    pipe(
        dark if trail else chrome,
        [
            (s * (665 if trail else 641), h, -320),
            (s * 693, h + 6, -302),
            (s * 693, h + 6, -211),
            (s * (663 if trail else 637), h, -196),
        ],
        10,
        10,
        3,
    )
    oval(chrome, s * (667 if trail else 644), h - 26, -281, 7, 10, 10)
    pipe(
        alloy if trail else chrome,
        [
            (s * 596, 188, -639),
            (s * 670, 169, -543),
            (s * 675, 161, 0),
            (s * 672, 169, 530),
            (s * 601, 191, 627),
        ],
        23 if trail else 17,
        12,
        3,
    )
    if trail:
        for k in range(2):
            rod(steel, (s * 634, 171, 300 - 600 * k), (s * 755, 171, 300 - 600 * k), 14, 9)
        for j in range(3):
            rod(dark, (s * (697 + 23 * j), 172, -361), (s * (697 + 23 * j), 172, 361), 14, 10)
        for y in [310, 421]:
            oval(alloy, s * 668, y, 380, 13, 21, 44, 10, 0.4)
            fastener(s * 679, y, 362, 7, s)
        for j in range(4):
            pipe(ink, [(s * 697, 513, 545 + j * 29), (s * 686, 569, 545 + j * 29)], 6, 8)
    else:
        for j in range(3):
            pipe(
                chrome, [(s * (646 + j * 4), 315, 359 + j * 34), (s * (653 + j * 5), 416, 403 + j * 34)], 6, 8
            )
    part("Twin bullet mirrors")
    pipe(
        chrome if not trail else dark,
        [(s * 563, 546, 395), (s * 628, 623, 364), (s * 706, 654, 345)],
        13,
        10,
        3,
    )
    loft(
        body if not trail else dark,
        [
            (316, s * 706, 673, 74, 49),
            (332, s * 706, 673, 85, 57),
            (365, s * 702, 672, 71, 51),
            (391, s * 697, 668, 37, 32),
            (396, s * 697, 668, 12, 11),
        ],
        shape=0.57 if trail else 0.88,
    )
    loft(glass, [(312, s * 706, 673, 67, 44), (319, s * 706, 673, 71, 46)], shape=0.57 if trail else 0.88)
part("Bucket • bolsters, piping, head restraint and fluted inserts")
oval(hide, 0, 314, -141, 384, 79, 371, 20, 0.48)
oval(hide, 0, 539, -483, 387, 261, 109, 20, 0.47)
for i in range(-3, 4):
    oval(padded, i * 77, 365, -116, 47, 28, 266, 10, 0.59)
    oval(padded, i * 77, 564, -383, 47, 184, 25, 10, 0.58)
for s in sides:
    loft(
        hide,
        [
            (-463, s * 326, 507, 48, 178),
            (-343, s * 326, 472, 74, 133),
            (-116, s * 346, 391, 53, 81),
            (121, s * 333, 365, 41, 49),
        ],
        shape=0.54,
    )
    pipe(
        cream,
        [
            (s * 293, 404, 92),
            (s * 284, 442, -142),
            (s * 275, 528, -312),
            (s * 285, 724, -405),
            (s * 210, 760, -421),
            (0, 761, -421),
        ],
        5,
        7,
        3,
    )
    rod(steel, (s * 103, 747, -501), (s * 103, 845, -519), 12, 9)
oval(hide, 0, 858, -524, 206, 87, 71, 16, 0.49)
oval(padded, 0, 868, -464, 169, 60, 18, 14, 0.56)
if trail:
    part("Safari • rear roll hoop, braces and strapped spare")
    for s in sides:
        pipe(
            dark,
            [
                (s * 499, 569, -626),
                (s * 498, 984, -675),
                (s * 476, 1064, -692),
                (s * 396, 1104, -703),
                (0, 1104, -703),
            ],
            33,
            12,
            3,
        )
        rod(dark, (s * 501, 665, -1113), (s * 498, 982, -668), 24, 12)
        rod(cream, (s * 498, 721, -644), (s * 498, 929, -667), 36, 14, 5)
        for j in range(2):
            rod(
                alloy,
                (s * 498, 742 + j * 152, -645 - j * 16),
                (s * 498, 754 + j * 152, -646 - j * 16),
                38,
                12,
            )
    revolved(
        rubber,
        (0, 576, -1318),
        (0, 0, 1),
        [(-92, 143), (-91, 206), (-66, 229), (64, 229), (86, 191), (85, 130)],
        36,
    )
    revolved(
        cream, (0, 576, -1318), (0, 0, 1), [(-97, 143), (-97, 130), (-62, 101), (-38, 95), (-43, 156)], 30
    )
    rod(dark, (0, 576, -1200), (0, 576, -1381), 103, 24, 7)
    rod(body, (0, 576, -1378), (0, 576, -1397), 49, 16, 5)
    for a, b in ring(6):
        rod(steel, (a * 73, 576 + b * 73, -1380), (a * 73, 576 + b * 73, -1394), 10, 6)
    for a, b in ring(28):
        oval(tread, 222 * a, 576 + 222 * b, -1318, 21, 21, 81, 8, 0.45)
else:
    part("Flip-up filler cap and slatted boot vent")
    rod(chrome, (343, 594, -878), (343, 627, -878), 63, 22, 6)
    rod(alloy, (343, 626, -878), (343, 635, -878), 46, 22, 3)
    rod(chrome, (331, 635, -905), (355, 635, -851), 9, 8)
    for s in sides:
        for i in range(4):
            z = -719 - i * 47
            y = 634 - i * 5
            pipe(
                shade,
                [(s * 204, y - 8, z), (s * 240, y + 6, z), (s * 336, y - 6, z), (s * 385, y - 33, z)],
                10,
                8,
                3,
            )

part("Raked screen • tinted glass, capping, chrome wiper")
frame = dark if trail else chrome
rows = []
for i in range(-6, 7):
    v = i / 6
    y = (660 if trail else 593) - 44 * v * v
    z = 517 - 114 * v * v
    rows.append([(v * 497, y, z), (v * 478, y + 94, z - 36), (v * 461, y + (273 if trail else 195), z - 86)])
sheet(lens, rows, (0, 0, 7), 1)
for j in [0, -1]:
    pipe(frame, [r[j] for r in rows], 16, 10)
    pipe(frame, rows[j], 21, 10)
pipe(dark, [(-273, 624, 481), (-85, 657, 483), (81, 713, 456)], 7, 8)
rod(trim, (-32, 712, 455), (296, 675, 415), 8, 8)
part("Instrument panel and column")
oval(carbon, 0, 497, 404, 493, 116, 86, 18, 0.46)
rod(dark, (0, 473, 435), (0, 585, 220), 42, 18)
for s in sides:
    for r, z, m in [(64, 319, chrome), (54, 314, lcd), (17, 305, brass)]:
        rod(m, (s * 317, 506, 345), (s * 317, 506, z), r, 18, 3)
    for a, b in ring(10):
        rod(cream, (s * 317 + a * 42, 506 + b * 42, 312), (s * 317 + a * 42, 506 + b * 42, 309), 3, 5)
    rod(race, (s * 317, 506, 301), (s * 293, 533, 302), 4, 6)
assembly("Steering", (0, 585, 216), "Chassis")
part("Leather-bound wheel and recessed digital binnacle")


def dash(x, y, d=0):
    return (x, 585 + 0.98 * y + 0.2 * d, 216 + 0.2 * y - 0.98 * d)


pipe(leather, [dash(a * 229, b * 166) for a, b in ring(34)], 23, 12, 1, True)
for s in sides:
    pipe(steel, [dash(0, 0), dash(s * 103, 0), dash(s * 217, 0)], [33, 33, 21], 12)
    for j in [-1, 1]:
        rod(cream, dash(s * 203, j * 74), dash(s * 194, j * 84), 23, 10)
rod(steel, dash(0, 0), dash(0, -158), 19, 12)
for w, h, d, m in [(125, 68, 15, body), (111, 56, 21, ink), (102, 49, 24, lcd)]:
    edgeplate(
        m,
        [
            dash(w * a, h * b, d)
            for a, b in [
                (-1, 0.8),
                (-0.89, 1),
                (0.89, 1),
                (1, 0.8),
                (1, -0.8),
                (0.89, -1),
                (-0.89, -1),
                (-1, -0.8),
            ]
        ],
        (0, -4, 19),
    )
letters("0", dash(0, 0, 26), (-64, 0, 0), (0, 66, 13), cream)
select("Chassis")
part("Front mask • recessed grille, bumpers and tow points")
if trail:
    loft(
        body,
        [
            (1253, 0, 463, 638, 186),
            (1375, 0, 465, 623, 179),
            (1414, 0, 470, 590, 167),
            (1423, 0, 476, 562, 151),
        ],
        shape=0.33,
    )
    for i in range(-3, 4):
        for z, m, r in [(1420, shade, 38), (1426, inlet, 30)]:
            loft(
                m,
                [
                    (z - 14, i * 82, 479, r, 121),
                    (z + 4, i * 82, 479, r, 119),
                    (z + 9, i * 82, 479, r - 5, 112),
                ],
                shape=0.55,
                n=16,
            )
        for j in range(5):
            rod(alloy, (i * 82 - 24, 418 + j * 32, 1436), (i * 82 + 24, 418 + j * 32, 1436), 3, 6)
    loft(
        dark,
        [(232, 0, 1418, 556, 80), (259, 0, 1425, 657, 95), (333, 0, 1417, 663, 92), (348, 0, 1412, 606, 76)],
        axis="y",
        shape=0.29,
    )
    pipe(
        steel,
        [
            (-312, 305, 1483),
            (-302, 358, 1483),
            (-249, 381, 1483),
            (249, 381, 1483),
            (302, 358, 1483),
            (312, 305, 1483),
        ],
        18,
        12,
        3,
    )
    for s in sides:
        rod(brass, (s * 427, 296, 1502), (s * 427, 296, 1523), 36, 16, 4)
        rod(ink, (s * 427, 296, 1520), (s * 427, 296, 1526), 25, 16)
else:
    loft(cream, [(1316, 0, 358, 529, 147), (1368, 0, 381, 536, 135), (1408, 0, 369, 491, 107)], shape=0.55)
    for m, d, w, h in [(chrome, 1468, 359, 111), (inlet, 1480, 338, 92)]:
        loft(m, [(1381, 0, 338, w, h), (d, 0, 335, w, h), (d + 7, 0, 335, w - 10, h - 12)], shape=0.76)
    for i in range(-2, 3):
        w = 316 - i * i * 16
        pipe(chrome, [(-w, 332 + i * 31, 1486), (0, 332 + i * 31, 1501), (w, 332 + i * 31, 1486)], 6, 9, 3)
    for s in sides:
        pipe(
            chrome,
            [(0, 202, 1493), (s * 426, 202, 1461), (s * 589, 215, 1391), (s * 649, 249, 1288)],
            25,
            14,
            3,
        )
        rod(steel, (s * 438, 179, 1463), (s * 438, 264, 1463), 28, 12, 9)
    oval(brass, 0, 510, 1373, 62, 21, 43, 12)
    oval(shade, 0, 522, 1373, 45, 13, 31, 12)
part("Paired projectors • concentric bezels, lens ribs and indicators")
for s in sides:
    x, y, z = (449 * s, 497, 1428) if trail else (527 * s, 481, 1370)
    loft(
        body,
        [(1101, x, 466, 176, 172), (z - 121, x, y, 154, 155), (z - 39, x, y, 133, 135), (z, x, y, 119, 116)],
        shape=0.52 if trail else 1,
        n=28,
    )
    if not trail:
        loft(
            body,
            [
                (882, x, 576, 115, 54),
                (998, x, 588, 138, 56),
                (1129, x, 555, 158, 87),
                (1238, x, 499, 149, 131),
                (1332, x, 468, 122, 131),
            ],
            shape=0.87,
            n=24,
        )
    for d, r, m in [(0, 116, dark if trail else chrome), (9, 100, black), (16, 91, glass), (23, 80, light)]:
        rod(m, (x, y, z + d - 22), (x, y, z + d + 6), r, 34, 5)
    revolved(led, (x, y, z + 28), (0, 0, 1), [(0, 70), (5, 71), (6, 77), (1, 79)], 32)
    for i in range(-2, 3):
        r = 52 - 3 * i * i
        rod(cream, (x + 20 * i, y - r, z + 30), (x + 20 * i, y + r, z + 30), 3, 5)
    sx, sy, sz = (s * 606, 555, 1397) if trail else (s * 515, 298, 1408)
    rod(chrome, (sx, sy, sz - 103), (sx, sy, sz), 36, 14)
    rod(amber, (sx, sy, sz - 4), (sx, sy, sz + 10), 31, 14, 6)
    part("Rear lights • gasket, ruby lens, reverse lamp and exhaust tips")
    x, y, z = (s * 480, 459, -1272) if trail else (s * 507, 420, -1369)
    for d, w, h, m in [(0, 98, 106, dark if trail else chrome), (10, 82, 91, wine), (19, 70, 80, red)]:
        loft(
            m,
            [(z + 143, x, y, w, h), (z - d, x, y, w, h), (z - d - 9, x, y, w - 6, h - 7)],
            shape=0.36 if trail else 0.91,
            n=20,
        )
    rod(cream, (x - 47, y - 33, z - 29), (x + 47, y - 33, z - 29), 9, 8)
    rod(amber, (x - 43, y + 35, z - 29), (x + 43, y + 35, z - 29), 8, 8)
    pipe(
        dark if trail else chrome,
        [(0, 247, z - 50), (s * 433, 247, z - 37), (s * 577, 259, z + 19), (s * 637, 266, z + 121)],
        49 if trail else 27,
        12,
        3,
    )
    collar(chrome, (s * 340, 168, -1106), (s * 340, 168, z - 42), 41, 32)
    rod(inlet, (s * 340, 168, -1106), (s * 340, 168, z - 29), 31, 16)
part("Embossed registration")
z = -1388 if trail else -1394
y = 241 if trail else 343
for m, w, h, d in [(dark, 170, 58, 0), (cream, 157, 49, -7)]:
    loft(m, [(z + 82, 0, y, w, h), (z + d, 0, y, w, h)], shape=0.26, n=16)
letters("BAY 08" if trail else "BAY 06", (0, y, z - 10), (-67, 0, 0), (0, 82, 0), ink)
finish_vehicle("Safari" if trail else "Roadster")
