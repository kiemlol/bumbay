"""Obsidian Manta 07 • compact open single-seater. See models/coachwork.py.
The central tub is open all the way down to the footwell, with a low halo
ahead of the motion envelope of the original Bump Bay character rig.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from coachwork import *

amethyst = paint("Amethyst pearl", "71349b", 0.48, 0.25)
flash = paint("Orchid pearl", "b578ef", 0.46, 0.245)
dusk = paint("Violet shadow", "40215a", 0.44, 0.275)
joint = paint("Violet titanium", "726284", 0.52, 0.285)
strip = paint("Aqua guide", "19f9ed", 0.23, 0.22, 0.72)
suede = paint("Alcantara", "363244", 0, 0.79)
for m in [amethyst, flash, dusk, carbon]:
    bs = m.node_tree.nodes["Principled BSDF"].inputs
    bs["Coat Weight"].default_value = 0.43
    bs["Coat Roughness"].default_value = 0.22

track, base, radius = 654, 970, 267
assembly("Chassis")


def wheel(s, z):
    x = track * s
    name = ("Front" if z > 0 else "Rear") + ("Left" if s > 0 else "Right")
    pivot = (x, radius, z)
    assembly("Carrier" + name, pivot, "Chassis")
    part("Brake duct • fixed upright, billet caliper")
    rod(dark, (x - s * 134, radius, z), (x + s * 24, radius, z), 52, 16, 6)
    oval(dusk, x - 27 * s, radius, z - 106, 36, 78, 32, 16, 0.55)
    for j in sides:
        fastener(x + 4 * s, radius + 37 * j, z - 109, 9, s)
    assembly(name, pivot, "Carrier" + name)
    part("Slick tyre • rolled shoulders, mould ring and bead")
    w = 1 if z > 0 else 1.13

    def spin(m, profile, quality=56):
        turn(m, z, radius, [(s * a * w, r) for a, r in profile], quality, x)

    spin(
        rubber,
        [
            (-117, 178),
            (-123, 189),
            (-128, 216),
            (-126, 234),
            (-118, 250),
            (-104, 261),
            (-86, 266),
            (-56, 267),
            (0, 267),
            (57, 267),
            (88, 265),
            (104, 260),
            (118, 249),
            (125, 235),
            (127, 215),
            (123, 188),
            (118, 178),
        ],
        res(64, 108),
    )
    for j in sides:
        spin(tread, [(121 * j, 192), (126 * j, 193), (129 * j, 200), (126 * j, 201)])
        spin(tread, [(125 * j, 225), (129 * j, 227), (127 * j, 231), (124 * j, 232)])
        spin(tread, [(87 * j, 264), (90 * j, 266), (94 * j, 265), (93 * j, 261)])
    part("Forged rim • diamond cut lips and split spokes")
    spin(black, [(-120, 183), (-119, 156), (-70, 153), (65, 150), (111, 155), (122, 163), (122, 185)])
    spin(steel, [(114, 177), (115, 167), (121, 166), (122, 175), (119, 178)])
    spin(alloy, [(94, 146), (97, 143), (110, 146), (115, 162), (107, 166)])
    rotor(z, radius, x - 16 * s, s, 130, alloy, res(18, 26))
    spin(black, [(-28, 11), (-24, 55), (48, 54), (76, 38), (74, 16)])
    spin(inlet, [(101, 136), (104, 117), (115, 144), (108, 150)])
    for i in range(10):
        a = tau * i / 10

        def p(offset, r, t=0):
            return (x + s * offset * w, radius + r * cos(a + t), z + r * sin(a + t))

        for m, d, h in [(alloy, 0, 16), (steel, 8, 5)]:
            sheet(
                m,
                [
                    [p(64 + d, 36, -0.24), p(68 + d, 47, 0.21)],
                    [p(72 + d, 91, -0.077), p(77 + d, 91, 0.11)],
                    [p(97 + d, 154, -0.006), p(98 + d, 154, 0.15)],
                ],
                (-s * h, 0, 0),
                2,
            )
        rod(brass, p(113, 163, 0.13), p(119, 163, 0.13), 3, 6)
        if i % 2:
            fastener(*p(73, 43), 5, s)
    spin(chrome, [(67, 37), (76, 39), (84, 34), (83, 27), (67, 24)], 28)
    rod(grey, p(77, 0), p(89, 0), 29, 12, 3)
    rod(black, p(87, 0), p(95, 0), 19, 6, 2)
    rod(brass, p(93, 0), p(96, 0), 9, 6)
    select("Chassis")
    part("Front and rear suspension • push rods and double wishbones")
    for j in sides:
        for k in sides:
            if z > 0:
                a = (
                    s * (61 if k > 0 else 107),
                    (239 if k > 0 else 308) + j * (28 if k > 0 else 52),
                    z + k * 213,
                )
            else:
                a = (s * (111 if k < 0 else 157), radius + j * 84, z + k * 213)
            b = (s * 542, radius + j * 62, z + k * 32)
            rod(alloy, a, b, 12, 10)
            rod(steel, V(a).lerp(V(b), 0.12), V(a).lerp(V(b), 0.9), 14, 12, 2)
            for t in [0.18, 0.76]:
                rod(joint, V(a).lerp(V(b), t), V(a).lerp(V(b), t + 0.08), 18, 10, 2)
            for x0, y0, z0 in [a, b]:
                oval(joint, x0, y0, z0, 24, 23, 23, 10)
                rod(chrome, (x0, y0 + 16, z0), (x0, y0 + 26, z0), 12, 6)
    rod(steel, (s * 74, 336 if z > 0 else 380, z - 44), (s * 530, 185, z), 13, 10, 2)
    rod(carbon, (s * 112, 245, z - 81), (s * 566, 252, z - 34), 12, 8)
    if z < 0:
        rod(ink, (s * 61, 267, z), (s * 527, 267, z), 25, 12)
        for j in range(6):
            rod(grey, (s * (435 + j * 12), 267, z), (s * (441 + j * 12), 267, z), 35, 12)


for s in sides:
    wheel(s, base)
    wheel(s, -base)


def aerofoil(mat, stations, depth):
    # Camber varies independently of chord at each outboard station.
    shell(
        mat,
        [
            [
                (x, y + rise * u + depth * v, z - chord * u)
                for u, v in [
                    (0, 0),
                    (0.028, 0.59),
                    (0.14, 0.94),
                    (0.3, 1),
                    (0.62, 0.69),
                    (0.98, 0.16),
                    (1, 0),
                    (0.66, -0.07),
                    (0.24, -0.32),
                    (0.04, -0.34),
                ]
            ]
            for x, y, z, chord, rise in sample(stations, 3)
        ],
    )


part("Twin keel • undertray and diffuser")
loft(
    carbon,
    [
        (-1393, 0, 108, 326, 46),
        (-1200, 0, 103, 358, 54),
        (-832, 0, 81, 411, 33),
        (-536, 0, 75, 566, 28),
        (-144, 0, 73, 682, 26),
        (314, 0, 68, 631, 24),
        (578, 0, 67, 445, 17),
        (685, 0, 83, 232, 22),
    ],
    shape=0.33,
    steps=3,
)
for i in range(-3, 4):
    x = i * 98
    side_panel(
        ink,
        1,
        [
            [(x, 174, -1410), (x, 42, -1404)],
            [(x, 143, -1174), (x, 44, -1197)],
            [(x, 104, -906), (x, 52, -900)],
        ],
        14,
    )
part("Rostrum • tapered carbon spine with raised shoulders")
# The black ribbon follows the curved upper envelope, narrowing at the tip.
nose = [
    (372, 384, 470, 153),
    (507, 300, 448, 131),
    (689, 202, 420, 111),
    (940, 149, 365, 83),
    (1212, 113, 290, 66),
    (1489, 61, 207, 40),
    (1631, 23, 163, 16),
    (1684, 4, 150, 4),
]
loft(amethyst, [(z, 0, y - b, x, b) for z, x, y, b in nose], shape=0.62, steps=4)
for s in sides:
    sheet(
        carbon,
        [
            [(0, y + 6, z), (s * x * 0.42, y - b * 0.012 + 5, z), (s * x * 0.78, y - b * 0.14 + 4, z)]
            for z, x, y, b in nose
        ],
        (0, -11, 0),
        4,
        2,
    )
    pipe(flash, [(s * x * 0.8, y - b * 0.15 + 2, z) for z, x, y, b in nose], [5, 6, 6, 5, 4, 3, 2, 1], 7, 3)
letters("07", (0, 338, 1081), (143, 0, 0), (0, 30, -114), silk, True)
part("Forward wing • paired manta tips and suspended flaps")
for s in sides:
    aerofoil(
        carbon,
        [
            (s * x, y, z, w, a)
            for x, y, z, w, a in [
                (0, 62, 1634, 206, 10),
                (198, 63, 1623, 196, 18),
                (434, 51, 1576, 194, 42),
                (575, 58, 1558, 183, 75),
                (704, 80, 1549, 172, 72),
            ]
        ],
        29,
    )
    aerofoil(
        amethyst,
        [
            (s * x, y, z, w, a)
            for x, y, z, w, a in [
                (0, 103, 1593, 197, 17),
                (202, 86, 1572, 204, 37),
                (410, 98, 1538, 235, 76),
                (603, 124, 1536, 189, 80),
                (702, 148, 1554, 151, 81),
            ]
        ],
        31,
    )
    pipe(dusk, [(0, 98, 1493), (s * 212, 99, 1471), (s * 461, 105, 1428), (s * 656, 163, 1418)], 11, 8, 2)
    tip = [
        [(741, 51, 1644), (731, 65, 1588), (713, 97, 1544)],
        [(749, 51, 1577), (732, 123, 1512), (702, 171, 1495)],
        [(719, 51, 1485), (711, 173, 1445), (684, 242, 1396)],
        [(699, 54, 1394), (702, 145, 1371), (671, 249, 1353)],
        [(656, 51, 1330), (657, 106, 1324), (658, 161, 1325)],
    ]
    side_panel(carbon, s, tip, 25, 3, 2)
    for edge in [0, -1]:
        pipe(strip, [(s * r[edge][0], r[edge][1] + 3, r[edge][2]) for r in tip], 5, 8, 3)
    # Running lights in recessed, dark bezels.
    pipe(ink, [(s * 402, 94, 1538), (s * 514, 109, 1539), (s * 614, 145, 1543)], 14, 10, 3)
    pipe(light, [(s * 406, 94, 1550), (s * 516, 110, 1550), (s * 611, 144, 1554)], 7, 8, 3)

part("Engine cover • raised spine and shoulders")
loft(
    carbon,
    [
        (-1406, 0, 276, 84, 45),
        (-1301, 0, 288, 136, 112),
        (-995, 0, 317, 189, 186),
        (-806, 0, 345, 297, 247),
        (-659, 0, 373, 413, 293),
        (-566, 0, 371, 451, 288),
        (-530, 0, 347, 451, 252),
    ],
    shape=0.69,
    steps=3,
)
loft(
    amethyst,
    [
        (-1298, 0, 380, 21, 14),
        (-953, 0, 486, 57, 40),
        (-743, 0, 570, 116, 58),
        (-628, 0, 604, 160, 68),
        (-572, 0, 605, 127, 48),
    ],
    shape=0.7,
)
loft(
    ink,
    [(-799, 0, 616, 57, 29), (-673, 0, 662, 112, 64), (-557, 0, 658, 102, 66), (-533, 0, 645, 82, 51)],
    shape=0.7,
)
rod(ink, (0, 696, -662), (0, 754, -662), 28, 16)
loft(carbon, [(739, 0, -662, 54, 24), (754, 0, -662, 76, 31), (769, 0, -662, 64, 25)], "y", 0.61)
loft(inlet, [(-535, 0, 667, 80, 36), (-523, 0, 667, 74, 32)], shape=0.62)
for s in sides:
    part("Coque • raised rim and interior wall")
    inner = [
        (-673, 322, 625),
        (-543, 418, 582),
        (-328, 456, 523),
        (-75, 469, 479),
        (153, 448, 468),
        (306, 391, 472),
        (451, 294, 465),
        (582, 218, 432),
    ]
    side_panel(carbon, s, [[(x, h, z), (x + 18, h - 150, z), (x - 8, 104, z)] for z, x, h in inner], -32, 3)
    pipe(joint, [(s * x, h, z) for z, x, h in inner], [5, 11, 12, 12, 12, 11, 8, 2], 10, 3)
    part("Continuous manta shoulder • tangent highlight and sunk cheek")
    # Cross-sections turn under the high shoulder; the skirt turns up to
    # meet them. Depth is independent of the outline in side elevation.
    shoulder = [
        (-1000, 140, 185, 314, 432),
        (-788, 254, 329, 390, 507),
        (-588, 381, 512, 448, 566),
        (-359, 432, 656, 429, 560),
        (-184, 465, 706, 415, 548),
        (38, 469, 716, 403, 520),
        (245, 408, 690, 392, 489),
        (412, 335, 594, 349, 452),
        (551, 259, 430, 301, 411),
        (649, 178, 256, 272, 388),
    ]
    # Both rails of the upper duct follow the same camber. Sink its floor
    # between them so that looking straight down still shows the vanes.
    rim_in = []
    rim_out = []
    floor = []
    ribs = []
    for z, x, w, k, h in sample(shoulder, 4):
        u = max(0, 1 - ((z - 18) / 396) ** 2)
        t = u**0.62
        split = x + (w - x) * 0.465
        a = split - (w - x) * 0.351 * t
        b = split + (w - x) * 0.338 * t
        h0 = h + 11
        h1 = h + 5 - (h - k) * 0.13 * t
        rim_in.append(
            [
                (x - 26, h - 31, z),
                (x - 9, h - 2, z),
                ((x + a) * 0.5, h + 6, z),
                (a - 2, h0, z),
                (a + 2, h0 - 4, z),
                (a + 2, h0 - 5 - 27 * t, z),
            ]
        )
        rim_out.append(
            [
                (b - 2, h1 - 7 - 25 * t, z),
                (b - 2, h1 - 5, z),
                (b + 1, h1, z),
                ((b + w) * 0.5, h1 - 10, z),
                (w - 10, k + 57, z),
                (w, k + 27, z + 4),
                (w - 15, k - 2, z + 7),
                (w - 57, k - 21, z + 11),
            ]
        )
        if t > 0:
            floor.append([(a - 2, h0 - 23, z), (split, h1 - 28, z), (b + 2, h1 - 22, z)])
            ribs.append((z, a, b, h0, h1))
    side_panel(amethyst, s, rim_in, 10, res(1, 2), 2)
    side_panel(amethyst, s, rim_out, 9, res(1, 2), 2)
    sheet(inlet, [[(x * s, y, z) for x, y, z in r] for r in floor], (0, -17, 0), 2)
    for i in range(6):
        t = (i + 1) / (6 + 1)
        z, a, b, h0, h1 = ribs[round(t * (len(ribs) - 1))]
        vane = []
        for j in range(5):
            d = j / 4
            x = a + (b - a) * d
            height = h0 * (1 - d) + h1 * d
            at = z - 27 * d - 23 * d * d
            vane.append(
                [
                    (s * x, height - 27, at - 17),
                    (s * x, height - 4, at + 1),
                    (s * x, height + 1, at + 13),
                    (s * x, height - 6, at + 34),
                    (s * x, height - 24, at + 57),
                ]
            )
        sheet(carbon, vane, (0, -7, 0), 2, 2)
        pipe(joint, [r[1] for r in vane], 3, 7, 3)
    side_panel(dusk, s, [[r[-2], r[-1], (r[0][0] - 27, r[-1][1] - 27, r[0][2])] for r in rim_out], 11, 1, 2)
    part("Skirt • double skinned return, integrated flow fence")
    skirt = [
        (-880, 279, 182),
        (-645, 467, 170),
        (-440, 597, 112),
        (-270, 655, 98),
        (-40, 705, 91),
        (169, 708, 90),
        (354, 651, 114),
        (503, 532, 145),
        (612, 320, 161),
        (651, 199, 102),
    ]
    side_panel(
        amethyst,
        s,
        [
            [
                (x - 194, h + 33, z),
                (x - 57, h + 36, z),
                (x - 12, h + 21, z),
                (x, h + 12, z),
                (x - 32, h - 16, z),
                (x - 101, 79, z),
            ]
            for z, x, h in skirt
        ],
        15,
        4,
        2,
    )
    side_panel(
        carbon,
        s,
        [[(x - 95, h, z), (x - 18, 81, z), (x + 3, 69, z), (x - 5, 58, z)] for z, x, h in skirt],
        18,
        4,
        2,
    )
    part("Venturi throat • asymmetric bellmouth and airfoil cascade")
    # A closed radiused lip with an inset throat, not a cutout plane.
    rim = sample(
        [
            (304, 393, 674),
            (175, 419, 711),
            (24, 425, 726),
            (-131, 414, 721),
            (-226, 387, 701),
            (-290, 347, 674),
            (-302, 307, 668),
            (-274, 257, 681),
            (-210, 198, 701),
            (-110, 148, 714),
            (10, 120, 721),
            (166, 113, 713),
            (280, 130, 686),
            (347, 178, 667),
            (392, 243, 638),
            (395, 314, 625),
        ],
        4,
        True,
    )

    def throat(scale, dx):
        return [(s * (w + dx), 272 + (y - 272) * scale, 47 + (z - 47) * scale) for z, y, w in rim]

    # Loft all the way around the aperture. These stations correspond
    # to the same points on the rolled lip, continuing under each rail.
    edge = sample(
        [
            (396, 419, 578),
            (201, 448, 684),
            (0, 461, 687),
            (-243, 476, 657),
            (-498, 493, 526),
            (-708, 453, 355),
            (-861, 334, 215),
            (-752, 199, 324),
            (-511, 114, 488),
            (-279, 88, 608),
            (-53, 81, 661),
            (199, 81, 661),
            (391, 114, 572),
            (573, 150, 379),
            (661, 220, 227),
            (575, 330, 376),
        ],
        4,
        True,
    )

    def mantle(u, fullness):
        return [
            (s * (w0 + u * (w1 - w0) + fullness), y0 + u * (y1 - y0), z0 + u * (z1 - z0))
            for (z0, y0, w0), (z1, y1, w1) in zip(rim, edge)
        ]

    shell(
        amethyst,
        [
            mantle(1, -23),
            mantle(1, 0),
            mantle(0.84, 16),
            mantle(0.59, 23),
            mantle(0.31, 21),
            mantle(0.16, 14),
            mantle(0.065, 6),
            throat(1, 0),
            throat(0.978, -9),
            throat(0.966, -24),
            throat(0.993, -43),
            mantle(0.19, -54),
        ],
        True,
    )
    shell(
        dusk,
        [throat(k, d) for k, d in [(1.012, -8), (0.985, -21), (0.916, -71), (0.86, -132), (0.97, -116)]],
        True,
    )
    shell(inlet, [throat(1.024, -44), throat(0.902, -95), throat(0.83, -128)])
    # Continuous inner liner between the sill and the floor. The cowl wraps
    # around a black plenum rather than opening to the road or cockpit.
    side_panel(
        inlet,
        s,
        [
            [(335, 441, -700), (319, 331, -680), (300, 96, -710)],
            [(470, 436, -462), (470, 282, -464), (460, 91, -452)],
            [(566, 432, -283), (548, 245, -283), (539, 90, -274)],
            [(582, 421, 18), (583, 216, 18), (564, 89, 9)],
            [(513, 403, 267), (497, 231, 269), (510, 94, 259)],
            [(439, 368, 403), (438, 238, 425), (436, 107, 409)],
            [(290, 356, 568), (305, 238, 564), (299, 104, 552)],
        ],
        64,
        3,
        2,
    )
    for j in range(5):
        top = 344 - j * 106
        bottom = 284 - j * 106
        high = [395, 407, 427, 425, 421][j]
        low = [131, 111, 115, 135, 188][j]
        w = [638, 676, 699, 697, 680][j]
        vane = []
        for t, z in [
            (0, bottom + 9),
            (0.11, bottom - 12),
            (0.36, bottom - 8),
            (0.71, top - 25),
            (1, top + 16),
        ]:
            y = low + (high - low) * t
            edge = w - 48 * (t - 0.52) ** 2 * 4
            vane.append(
                [
                    (edge - 116, y, z + 81),
                    (edge - 29, y, z + 61),
                    (edge - 7, y, z + 24),
                    (edge, y, z + 6),
                    (edge - 4, y, z - 4),
                    (edge - 34, y, z - 46),
                ]
            )
        side_panel(carbon, s, vane, 14, 4, 2)
        pipe(joint, [(s * r[3][0], r[3][1], r[3][2]) for r in vane], 3.5, 7, 4)
    # One swept carbon inset bounded by the sill and the trailing crease.
    rear = [
        [(246, 343, -854), (254, 291, -851), (278, 210, -814), (283, 185, -792)],
        [(343, 354, -774), (358, 328, -762), (360, 219, -743), (356, 160, -730)],
        [(472, 376, -648), (482, 348, -637), (474, 231, -629), (480, 149, -613)],
        [(581, 388, -507), (591, 357, -493), (579, 229, -505), (578, 153, -464)],
        [(642, 397, -372), (649, 337, -384), (627, 212, -399), (625, 159, -355)],
        [(667, 397, -268), (659, 356, -334), (642, 263, -359), (644, 178, -318)],
    ]
    side_panel(carbon, s, rear, 48, 4, 3)
    pipe(dusk, [(s * r[0][0], r[0][1], r[0][2]) for r in rear], [2, 5, 6, 7, 5, 1], 8, 4)
    letters("07", (s * 563, 268, -540), (-96, 0, -139 * s), (0, 117, 0), steel, True)
    part("Dorsal heat extractors")
    for j in range(6):
        z = -985 + 46 * j
        x = 110 + j * 23
        y = 493 + 21 * j
        path = [(s * (x - 38), y + 21, z - 21), (s * x, y, z), (s * (x + 54), y - 52, z + 26)]
        sheet(
            carbon,
            [[(a, b, c - 8), (a, b + 6, c + 2), (a, b - 4, c + 11)] for a, b, c in path],
            (0, -48, 0),
            3,
            2,
        )

part("Cockpit • footwell, quilted bucket seat, hip and shoulder bolsters")
loft(
    carbon,
    [
        (-580, 0, 246, 373, 124),
        (-434, 0, 119, 429, 56),
        (-120, 0, 110, 438, 51),
        (299, 0, 109, 391, 45),
        (561, 0, 182, 252, 83),
    ],
    shape=0.42,
)
loft(
    suede,
    [
        (-551, 0, 319, 324, 130),
        (-466, 0, 228, 332, 99),
        (-279, 0, 189, 338, 50),
        (-109, 0, 183, 340, 54),
        (58, 0, 162, 317, 58),
        (123, 0, 152, 278, 39),
    ],
    shape=0.48,
)
for j in range(5):
    loft(
        leather,
        [
            (185 + j * 96, 0, -448 - j * 13, 216, 30),
            (196 + j * 96, 0, -424 - j * 13, 223, 52),
            (270 + j * 96, 0, -446 - j * 13, 219, 48),
            (283 + j * 96, 0, -469 - j * 13, 209, 21),
        ],
        "y",
        0.48,
    )
for s in sides:
    loft(
        leather,
        [
            (159, s * 320, -300, 69, 191),
            (245, s * 326, -345, 87, 179),
            (417, s * 337, -441, 91, 98),
            (554, s * 307, -488, 68, 67),
            (592, s * 285, -526, 45, 26),
        ],
        "y",
        0.65,
    )
    pipe(
        dusk,
        [
            (s * 299, 227, 53),
            (s * 321, 259, -154),
            (s * 311, 319, -252),
            (s * 310, 489, -352),
            (s * 282, 572, -452),
        ],
        8,
        8,
        3,
    )
    pipe(ink, [(s * 171, 540, -428), (s * 140, 365, -361), (s * 119, 223, -265)], 22, 9, 3)
    edgeplate(
        alloy,
        [(s * 184, 440, -380), (s * 114, 440, -380), (s * 118, 399, -368), (s * 183, 399, -368)],
        (0, 0, 9),
    )
    part("Halo • swept sill, visibility cutout and mirrors")
    pipe(
        carbon,
        [
            (s * 371, 537, -461),
            (s * 439, 517, -192),
            (s * 447, 510, 38),
            (s * 405, 559, 233),
            (s * 327, 616, 340),
            (s * 157, 648, 406),
            (0, 657, 425),
        ],
        [28, 22, 17, 19, 22, 22, 21],
        14,
        3,
    )
    pipe(
        amethyst,
        [(s * 379, 523, -400), (s * 439, 501, -181), (s * 449, 498, 21), (s * 406, 543, 206)],
        7,
        7,
        3,
    )
    pipe(ink, [(s * 414, 466, 209), (s * 482, 506, 235), (s * 551, 542, 238)], [14, 11, 9], 9, 3)
    loft(
        ink,
        [
            (196, s * 554, 549, 68, 32),
            (212, s * 554, 549, 79, 41),
            (250, s * 550, 549, 69, 33),
            (277, s * 528, 541, 29, 17),
        ],
        shape=0.52,
    )
    loft(glass, [(194, s * 555, 548, 65, 28), (201, s * 555, 548, 66, 29)], shape=0.57)
    pipe(strip, [(s * 485, 563, 227), (s * 542, 584, 228), (s * 614, 571, 223)], 3.6, 6, 2)
pipe(carbon, [(0, 418, 527), (0, 546, 479), (0, 655, 425)], [27, 15, 19], 11, 3)
rod(grey, (0, 406, 510), (0, 585, 222), 33, 20)
# The wheel plane is normal to (0,.20,-.98), rearwards and slightly upward.
assembly("Steering", (0, 585, 216), "Chassis")
part("Yoke • leather grips, thumb rockers and gear display")


def dash(x, y, k=0):
    return (x, 585 + 0.98 * y + 0.2 * k, 216 + 0.2 * y - 0.98 * k)


for s in sides:
    pipe(
        leather,
        [
            dash(s * x, y)
            for x, y in [(139, 108), (203, 112), (225, 66), (229, -52), (211, -113), (116, -127)]
        ],
        [19, 31, 33, 33, 27, 19],
        12,
        3,
    )
    for j in range(6):
        rod(trim, dash(s * 230, -62 + j * 22), dash(s * 230, -56 + j * 22), 34, 12)
    pipe(steel, [dash(s * 100, -61, -44), dash(s * 143, 3, -35), dash(s * 171, 83, -38)], 11, 8, 2)
    pipe(carbon, [dash(0, -84), dash(s * 99, -131), dash(s * 162, -121)], 19, 10, 2)
for m, u, v, w in [(carbon, 199, 91, 0), (joint, 125, 66, 15), (lcd, 107, 54, 21)]:
    edgeplate(
        m,
        [
            dash(x * u, y * v, w)
            for x, y in [
                (-1, 0.49),
                (-0.79, 1),
                (0.79, 1),
                (1, 0.49),
                (1, -0.72),
                (0.69, -1),
                (-0.69, -1),
                (-1, -0.72),
            ]
        ],
        (0, -8, 42),
    )
for s in sides:
    for i, m in enumerate([race, amber, strip]):
        rod(m, dash(s * 154, 49 - 39 * i, 4), dash(s * 154, 49 - 39 * i, 16), 13, 12, 2)
for j in range(11):
    rod(
        bright if j < 6 else amber if j < 9 else red,
        dash(-92 + j * 17, 69, 22),
        dash(-81 + j * 17, 69, 22),
        5,
        8,
    )
letters("07", dash(0, 0, 26), (-86, 0, 0), (0, 82, 16), strip, True)
select("Chassis")
part("Rear wing • swan-neck pylons, convex scoop, DRS flap and endplates")
for s in sides:
    side_panel(
        carbon,
        s,
        [
            [(67, 280, -1114), (64, 300, -1244), (83, 231, -1315)],
            [(122, 402, -1174), (125, 398, -1263), (127, 379, -1338)],
            [(183, 510, -1204), (189, 510, -1296), (191, 484, -1391)],
            [(288, 582, -1276), (295, 583, -1377), (291, 561, -1438)],
        ],
        39,
        5,
        2,
    )
    pipe(
        joint,
        [(s * 75, 272, -1310), (s * 130, 392, -1344), (s * 192, 498, -1394), (s * 289, 572, -1440)],
        6,
        8,
        3,
    )
    aerofoil(
        amethyst,
        [
            (s * x, y, z, w, a)
            for x, y, z, w, a in [
                (0, 534, -1279, 196, 38),
                (304, 564, -1261, 231, 28),
                (486, 595, -1229, 249, 20),
                (586, 577, -1217, 252, 50),
            ]
        ],
        35,
    )
    aerofoil(
        carbon,
        [
            (s * x, y, z, w, a)
            for x, y, z, w, a in [
                (0, 581, -1406, 103, 37),
                (305, 611, -1408, 103, 31),
                (489, 632, -1360, 122, 31),
                (584, 624, -1344, 142, 38),
            ]
        ],
        16,
    )
    tip = [
        [(551, 604, -1192), (593, 559, -1216), (538, 517, -1248)],
        [(582, 637, -1281), (611, 518, -1282), (538, 436, -1289)],
        [(591, 652, -1399), (603, 528, -1389), (545, 460, -1382)],
        [(581, 666, -1490), (584, 607, -1473), (562, 544, -1454)],
    ]
    side_panel(carbon, s, tip, 20, 4, 2)
    pipe(strip, [(s * x, y, z) for (x, y, z) in [r[0] for r in tip]], 7, 9, 3)
    pipe(dusk, [(s * x, y - 14, z) for (x, y, z) in [r[0] for r in tip]], 8, 9, 3)
part("Central exhaust • rear rain lamp matrix")
collar(alloy, (0, 343, -1278), (0, 343, -1381), 62, 49)
rod(inlet, (0, 343, -1278), (0, 343, -1368), 48, 18)
loft(ink, [(-1430, 0, 213, 60, 73), (-1364, 0, 222, 83, 81), (-1281, 0, 231, 97, 91)], shape=0.4)
for i in range(-2, 3):
    for j in range(6):
        rod(red, (i * 18, 167 + j * 18, -1433), (i * 18, 167 + j * 18, -1441), 7, 9, 1)
finish_vehicle("Manta")
