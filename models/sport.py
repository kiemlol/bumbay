"""Two lightweight underbones. Run through npm run models:sport.
Lime has a fully cowled nose and welded megaphone. The Satria has an exposed
radiator, trussed arm, stepped cowling and polished fork crown.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from coachwork import *

lime = "lime" in args
body = paint("Acid yellow", "ceff00", 0.06, 0.245) if lime else paint("Anthracite", "32313d", 0.36, 0.22)
facet = paint("Volt bevel", "b9fa00", 0.09, 0.255) if lime else paint("Graphite bevel", "555464", 0.33, 0.225)
deep = paint("Racing lime", "81ca00", 0.15, 0.28) if lime else ink
cyan = paint("Blue steel", "116ccd", 0.55, 0.23)
temper = paint("Temper", "ffffff", 0.53, 0.255)
steelblue = paint("Blued steel", "8494a4", 0.45, 0.245)
for m in [body, facet, ink]:
    bs = m.node_tree.nodes["Principled BSDF"].inputs
    bs["Coat Weight"].default_value = 0.48
    bs["Coat Roughness"].default_value = 0.21


def rim(z):
    part("Tyre • shoulders and directional sipes")
    w = 1 if z > 0 else 1.16
    turn(
        rubber,
        z,
        300,
        [
            (w * x, r)
            for x, r in [
                (-26, 248),
                (-33, 253),
                (-36, 267),
                (-33, 280),
                (-24, 292),
                (-13, 299),
                (0, 300),
                (13, 299),
                (24, 292),
                (33, 280),
                (36, 267),
                (33, 253),
                (26, 248),
            ]
        ],
        res(64, 112),
    )
    for s in sides:
        for band in [257, 274]:
            turn(tread, z, 300, [(s * w * x, band + r) for x, r in [(33, 0), (37, 1), (37, 3), (33, 3)]], 56)
        for i in range(38):
            t = tau * i / 38 + s * 0.038
            pipe(
                tread,
                [
                    (x * s * w, 300 + r * cos(t + k), z + r * sin(t + k))
                    for x, r, k in [(3, 299, 0), (15, 297, 0.054), (24, 291, 0.065), (32, 280, 0.13)]
                ],
                2.65,
                5,
            )
    part("Anodised rims • double cross lacing and spoke ends")
    turn(
        black,
        z,
        300,
        [(-28, 252), (-30, 242), (-19, 239), (-12, 227), (12, 227), (19, 239), (30, 242), (28, 252)],
        64,
    )
    turn(alloy, z, 300, [(-27, 240), (-27, 237), (-18, 236), (18, 236), (27, 237), (27, 240)], 64)
    turn(
        steelblue,
        z,
        300,
        [
            (-43, 12),
            (-43, 42),
            (-37, 50),
            (-32, 50),
            (-26, 35),
            (26, 35),
            (32, 50),
            (37, 50),
            (43, 42),
            (43, 12),
        ],
        32,
    )
    for s in sides:
        for i in range(18):
            a = tau * (i + s * 0.25) / 18
            t = a + (0.84 if i % 2 else -0.84)

            def pt(r):
                return (10 * s, 300 + r * cos(a), z + r * sin(a))

            rod(steel, (s * (31 if i % 2 else 38), 300 + 43 * cos(t), z + 43 * sin(t)), pt(231), 1.87, 5)
            rod(grey, pt(217), pt(230), 3.55, 6)
        collar(chrome, (s * 41, 300, z), (s * 63, 300, z), 26, 12)
    part("Slotted rotors • floating spider")
    if z > 0:
        rotor(z, 300, -49, -1, 133 if not lime else 118, steel if not lime else alloy, 28)
    else:
        rotor(z, 300, -54, -1, 91, grey, 19, 5)
        part("Drive sprocket • teeth and carrier")
        turn(steel, z, 300, [(86, 65), (86, 81), (96, 81), (96, 65)], 48)
        for i in range(6):
            a = i * tau / 6
            rod(
                steel,
                (92, 300 + 36 * cos(a), z + 36 * sin(a)),
                (92, 300 + 70 * cos(a + 0.4), z + 70 * sin(a + 0.4)),
                8,
                7,
            )
        for i in range(24):
            a = i * tau / 24
            rod(
                brass,
                (91, 300 + 78 * cos(a), z + 78 * sin(a)),
                (91, 300 + 85 * cos(a), z + 85 * sin(a)),
                4,
                5,
            )


def suspension():
    part("Box section swingarm • relieved webs and tensioners")
    for s in sides:
        x = 113 * s
        for j in [-1, 1]:
            pipe(
                steel,
                [
                    (x, 300 + j * 25, -690),
                    (x, 300 + j * 24, -490),
                    (x, 305 + j * 25, -260),
                    (x, 309 + j * 31, -90),
                ],
                [12, 11, 11, 16],
                10,
                2,
            )
        if lime:
            stripe(steel, [(112, 327, -684), (112, 332, -104), (112, 275, -90), (112, 276, -692)], s, 11)
            stripe(
                steelblue,
                [(124, 318, -558), (124, 320, -294), (124, 315, -271), (124, 295, -298), (124, 294, -560)],
                s,
                2,
            )
        else:
            for j in range(6):
                z = -555 + j * 77
                for k in sides:
                    rod(chrome, (x, 281, z), (x, 327, z + k * 48), 9, 8)
        stripe(grey, [(111, 335, -688), (111, 325, -556), (111, 277, -557), (111, 264, -690)], s, 13)
        rod(alloy, (127 * s, 302, -619), (127 * s, 301, -690), 16, 10)
        fastener(s * 147, 300, -674, 15, s)
        fastener(s * 129, 306, -103, 18, s)
        for z in (-569, -498, -417, -339, -253):
            fastener(s * 124, 322, z, 4, s)
        rod(steel, (s * 41, 300, -674), (s * 144, 300, -674), 12, 12)
        # Passenger heel bracket and splined footpeg.
        a, b, c = (144 * s, 333, -110), (158 * s, 476, -284), (147 * s, 415, -96)
        for u, v in [(a, b), (b, c), (c, a)]:
            rod(steel, u, v, 12, 9, 2)
        fastener(*b, 9, s)
        rod(grey, b, (205 * s, 476, -284), 13, 12)
        for j in range(4):
            rod(chrome, ((168 + 10 * j) * s, 476, -284), ((173 + 10 * j) * s, 476, -284), 15, 10)
    part("Monoshock • reservoir, preload adjusters and spring")
    base = V((0, 340, -368))
    axis = V((0, 302, 85 if not lime else 148))
    normal = axis.normalized()
    side = normal.cross(V((1, 0, 0)))

    def at(t):
        return base + axis * t

    rod(chrome, at(0), at(1), 21, 14)
    for t, m, r, w in [
        (0, grey, 36, 0.09),
        (0.09, steel, 52, 0.055),
        (0.73, black, 53, 0.07),
        (0.8, brass, 50, 0.05),
        (0.85, chrome, 43, 0.15),
    ]:
        rod(m, at(t), at(t + w), r, 18, 3)
    pipe(
        bright,
        [
            at(0.14 + 0.59 * i / 90) + V((45 * cos(tau * i / 15), 0, 0)) + side * 45 * sin(tau * i / 15)
            for i in range(91)
        ],
        10.8,
        8,
    )
    if not lime:
        rod(steel, (118, 502, -345), (118, 631, -450), 32, 16, 2)
        rod(brass, (118, 621, -443), (118, 641, -460), 34, 16, 2)
    part("Gold roller chain • side links and rivets")
    pts = []
    for i in range(24):
        pts.append((92, 382 - i * 1.54, -674 + 594 * i / 24))
    for i in range(6):
        pts.append((92, 300 + 45 * cos(pi * i / 6), -80 + 45 * sin(pi * i / 6)))
    for i in range(24):
        pts.append((92, 255 - i * 1.54, -80 - 594 * i / 24))
    for i in range(10):
        pts.append((92, 300 - 82 * cos(pi * i / 10), -674 - 82 * sin(pi * i / 10)))
    pipe(brass, pts, 6.7, 6, loop=True)
    for x, y, z in pts:
        rod(steel if lime else brass, (83, y, z), (101, y, z), 7.9, 7)
        rod(grey, (99, y, z), (103, y, z), 3.7, 6)


def engine():
    part("Twin spars • engine cradle")
    for s in sides:
        pipe(
            black,
            [
                (s * 34, 930, 408),
                (s * 65, 790, 282),
                (s * 92, 630, 91),
                (s * 108, 516, -44),
                (s * 90, 343, -112),
                (s * 72, 304, -8),
            ],
            [38, 42, 54, 39, 31, 25],
            10,
            2,
        )
        pipe(
            dark,
            [(s * 89, 362, -92), (s * 96, 596, -311), (s * 74, 812, -613), (s * 56, 860, -794)],
            25,
            10,
            2,
        )
        pipe(black, [(s * 91, 569, -20), (s * 102, 738, -256), (s * 76, 836, -631)], 24, 10)
        for y, z in [(349, -120), (416, -98), (489, -73), (536, 23), (617, 100)]:
            fastener(s * 116, y, z, 9, s)
    part("Crankcase • split covers and inspection plugs")
    loft(
        dark,
        [
            (-146, 0, 324, 66, 92),
            (-74, 0, 330, 113, 137),
            (86, 0, 355, 147, 158),
            (201, 0, 354, 114, 126),
            (248, 0, 355, 47, 63),
        ],
        shape=0.66,
    )
    for s in sides:

        def cap(m, x, d, r, y=338, z=74):
            rod(m, (s * x, y, z), (s * (d + x), y, z), r, 32, 3)

        cap(alloy, 110, 33, 106)
        cap(grey if lime else black, 143, 15, 99)
        cap((deep if s < 0 else steel) if lime else dark, 158, 15, 88)
        if lime:
            collar(steel if s > 0 else body, (s * 171, 338, 74), (s * 180, 338, 74), 51, 45)
            rod(deep if s < 0 else chrome, (s * 169, 338, 74), (s * 178, 338, 74), 46, 24, 3)
        else:
            cap(grey, 173, 5, 47)
        cap(steelblue, 115, 25, 51, 348, -68)
        cap(black, 140, 22, 42, 348, -68)
        if not lime:
            letters("SUZUKI", (s * 179, 339, 74), (0, 0, -s * 19), (0, 18, 0), steel, True)
        for i in range(10):
            t = tau * i / 10
            fastener(s * 154, 338 + 99 * cos(t), 74 + 99 * sin(t), 6, s)
            if lime and s < 0:
                fastener(s * 172, 338 + 78 * cos(t), 74 + 78 * sin(t), 5, s)
        for y, z in [(383, 187), (411, 154), (257, 184), (253, 7), (318, -84), (412, -23), (450, 67)]:
            fastener(s * 132, y, z, 7, s)
        rod(grey, (s * 85, 262, -75), (s * 227, 262, -75), 14, 12)
        for j in range(6):
            rod(rubber, (s * (168 + 10 * j), 262, -75), (s * (174 + 10 * j), 262, -75), 17, 10)
        pipe(steel, [(s * 155, 292, -61), (s * 178, 267, 38), (s * 182, 281, 162)], 8, 8, 2)
        rod(trim, (s * 182, 281, 162), (s * 214, 281, 162), 11, 10, 1)
        pipe(
            rubber,
            [(s * 116, 405, 18), (s * 135, 470, -15), (s * 111, 519, 123), (s * 82, 657, 205)],
            8,
            8,
            3,
        )
        pipe(race, [(s * 66, 730, 179), (s * 104, 557, 69), (s * 54, 497, 142)], 3.5, 6, 2)
    # Starter, coolant lines, clutch inspection plug and sprocket shroud.
    for s in sides:
        pipe(grey, [(s * 121, 278, 11), (s * 131, 242, 63), (s * 113, 232, 156), (s * 95, 319, 219)], 6, 7, 2)
        pipe(
            black, [(s * 99, 359, -123), (s * 132, 419, -62), (s * 116, 485, 42), (s * 87, 451, 113)], 8, 9, 3
        )
        pipe(steel, [(s * 134, 304, -85), (s * 146, 331, -43), (s * 141, 390, -9)], 4.5, 7, 3)
        rod(grey, (s * 103, 419, 148), (s * 140, 419, 148), 32, 14, 3)
        rod(black, (s * 139, 419, 148), (s * 145, 419, 148), 26, 14, 2)
        fastener(s * 146, 419, 148, 11, s)
        for i in range(5):
            rod(grey if i % 2 else alloy, (s * 127, 284 + i * 8, 142), (s * 130, 288 + i * 8, 210), 3.5, 6)
        fastener(s * 156, 387, -34, 8, s)
    part("Finned head • oil cooler, intake and pleated air filter")
    rod(dark, (0, 360, 120), (0, 525, 234), 100, 16)
    for i in range(6):
        rod(alloy, (0, 422 + i * 14, 142 + i * 10), (0, 430 + i * 14, 148 + i * 10), 108, 16, 1)
    rod(steel, (0, 530, 222), (0, 574, 253), 108, 16, 3)
    rod(black, (0, 522, 124), (0, 532, -192), 56, 12)
    for i in range(14):
        rod(wine, (0, 536, -129 - i * 8), (0, 536, -134 - i * 8), 61, 16)
    collar(brass, (0, 536, -242), (0, 536, -251), 62, 44)
    loft(grey, [(476, 0, 385, 103, 19), (677, 0, 421, 124, 22)], "y", 0.22)
    for j in range(10):
        rod(
            grey if lime else steelblue,
            (-104, 491 + j * 19, 406 + j * 3.45),
            (104, 491 + j * 19, 406 + j * 3.45),
            4,
            6,
        )
    for s in sides:
        rod(chrome, (s * 104, 485, 386), (s * 116, 688, 426), 13, 9)
        pipe(rubber, [(s * 89, 491, 386), (s * 119, 428, 352), (s * 99, 436, 247)], 13, 9, 3)
    if not lime:
        for s in sides:
            stripe(
                ink,
                [(129, 455, 230), (129, 375, 301), (129, 227, 346), (129, 196, 262), (129, 240, 268)],
                s,
                14,
            )
        loft(
            ink,
            [(80, 0, 182, 74, 9), (157, 0, 190, 124, 21), (260, 0, 228, 123, 51), (337, 0, 204, 76, 13)],
            shape=0.54,
        )


def exhaust():
    part("Bent and welded exhaust header • heat tint at joints")
    points = sample(
        [
            (-58, 468, 277),
            (-91, 307, 273),
            (-100, 177, 190),
            (-109, 159, 22),
            (-127, 162, -211),
            (-168, 195, -302),
            (-194, 286, -397),
            (-201, 309, -442),
        ],
        5,
    )
    pipe(steel if lime else temper, sample(points, 3), 24.85, 22)
    for i in range(4, len(points) - 1):
        a, b = V(points[i]), V(points[i + 1])
        if i % 3 == 0:
            rod(grey if lime else steel, a, a.lerp(b, 0.067), 25.6, 20)
    part("Carbon silencer • end cap, baffle and riveted straps")
    a, b = V(points[-1]), V((-222, 463, -818) if lime else (-215, 431, -701))

    def pos(t):
        return a.lerp(b, t)

    for mat, t, u, r in [(steel, 0, 0.12, 43), (carbon, 0.1, 0.85, 58), (steel, 0.84, 0.92, 55)]:
        rod(mat, pos(t), pos(u), r, 22, 4)
    for t in [0.09, 0.22, 0.74, 0.85]:
        rod(chrome, pos(t), pos(t + 0.031), 60, 20, 2)
        fastener(pos(t).x - 59, pos(t).y, pos(t).z, 4, -1)
    collar(cyan if lime else grey, pos(0.92), b, 43, 32)
    collar(inlet, pos(0.88), pos(0.99), 32, 30)
    rod(inlet, pos(0.74), pos(0.94), 32.6, 20)
    # Hanger and strap at the passenger peg, linked back to the frame.
    bracket = V((-145, 492, -272))
    end = pos(0.27)
    rod(steel, (-114, 427, -174), bracket, 12, 10, 1)
    rod(steel, (-133, 536, -354), bracket, 10, 10, 1)
    rod(alloy, bracket, end, 9, 10, 2)
    rod(steel, pos(0.243), pos(0.282), 60, 22, 2)
    fastener(-161, 492, -272, 8, -1)
    if lime:
        pipe(
            race,
            [(-128, 475, -305), (-165, 468, -434), (-158, 473, -571), (-112, 447, -616), (-79, 386, -637)],
            3.5,
            7,
            4,
        )
        pipe(
            steel,
            [(-198, 447, -658), (-187, 478, -602), (-179, 482, -576), (-176, 482, -556), (-192, 444, -521)],
            5,
            8,
            3,
        )
        stripe(silk, [(266, 406, -649), (269, 449, -625), (264, 411, -526), (265, 366, -551)], -1)
        letters("R", (-273, 407, -589), (0, -22, 54), (0, 53, 21), race, True)


def saddle():
    part("Stepped saddle • raised passenger pad and stitched welt")
    outline = [
        (-794, 926, 43, 11),
        (-728, 917, 97, 25),
        (-602, 885, 131, 34),
        (-428, 822, 141, 44),
        (-268, 770, 135, 45),
        (-110, 748, 122, 44),
        (-3, 740, 101, 40),
        (29, 729, 49, 17),
        (31, 729, 26, 10),
    ]
    if lime:
        outline = [
            (-840, 922, 28, 7),
            (-796, 918, 82, 20),
            (-633, 882, 116, 27),
            (-412, 835, 125, 36),
            (-275, 794, 122, 41),
            (-135, 773, 119, 50),
            (-44, 776, 113, 47),
            (-4, 762, 71, 39),
            (8, 748, 41, 19),
        ]
        for s in sides:
            for z in (-236, -67):
                rod(steel, (s * 76, 571, z), (s * 90, 722, z - 17), 13, 10, 2)
                for i in range(4):
                    rod(
                        brass if i == 3 else grey,
                        (s * 89, 689 + i * 6, z - 10),
                        (s * 89, 692 + i * 6, z - 10),
                        17,
                        12,
                    )
                fastener(s * 103, 687, z - 10, 9, s)
    for m, d in [(leather, 0), (rubber, -27)]:
        loft(m, [(z, 0, y + d, r, h * (0.6 if d else 1)) for z, y, r, h in outline], shape=0.62, steps=3)
    for s in sides:
        pipe(trim, [(s * r, y - 9, z) for z, y, r, h in outline], 3.6, 7, 3)
        path = sample([(s * r * 0.937, y + h * 0.61, z) for z, y, r, h in outline], 7)
        for j in range(1, len(path) - 1, 2):
            rod(stitch, path[j], path[j + 1], 1.36, 5)
    part("Rear undertray • LED comb and clear indicators")
    loft(
        ink,
        [
            (-876, 0, 889, 57, 14),
            (-810, 0, 875, 87, 48),
            (-685, 0, 799, 113, 46),
            (-419, 0, 718, 103, 33),
            (-87, 0, 644, 70, 33),
        ],
        shape=0.64,
    )
    if lime:
        loft(
            black,
            [
                (-876, 0, 875, 64, 14),
                (-855, 0, 871, 97, 28),
                (-803, 0, 858, 116, 51),
                (-706, 0, 818, 113, 33),
            ],
            shape=0.51,
        )
        loft(
            black,
            [(-921, 0, 929, 17, 6), (-909, 0, 923, 45, 8), (-881, 0, 910, 65, 13), (-856, 0, 899, 81, 16)],
            shape=0.51,
        )
        loft(
            ink,
            [
                (-886, 0, 878, 62, 14),
                (-848, 0, 871, 97, 35),
                (-707, 0, 790, 113, 32),
                (-559, 0, 668, 112, 41),
                (-428, 0, 597, 112, 25),
            ],
            shape=0.44,
        )
        loft(red, [(-900, 0, 886, 57, 8), (-888, 0, 881, 70, 14), (-835, 0, 869, 73, 19)], shape=0.47)
    else:
        loft(
            red,
            [(-879, 0, 883, 51, 13), (-865, 0, 877, 68, 26), (-839, 0, 863, 79, 35), (-802, 0, 860, 52, 12)],
            shape=0.58,
        )
    for s in sides:
        if not lime:
            pipe(
                wine,
                [(0, 837, -863), (s * 54, 850, -871), (s * 77, 894, -857), (s * 44, 918, -845)],
                [6, 11, 9, 3],
                9,
                3,
            )
        if not lime:
            pipe(led, [(s * 15, 869, -883), (s * 34, 876, -882), (s * 47, 894, -872)], 2.5, 6, 2)
        for i in range(1 if lime else 3):
            rod(red, (s * 4, 865 + 8 * i, -879), (s * (43 + i * 7), 876 + 6 * i, -868), 3.4, 7)
        if not lime:
            pipe(
                ink,
                [(s * 17, 820, -839), (s * 75, 844, -834), (s * 96, 887, -805), (s * 108, 906, -794)],
                [5, 15, 14, 4],
                11,
                3,
            )
            oval(glass, s * 68, 863, -851, 26, 23, 24, 14)
            oval(amber, s * 68, 867, -871, 12, 12, 12, 10)
    if not lime:
        part("Tail tidy • number plate with recessed fixing points")
        pipe(black, [(0, 804, -714), (0, 801, -859), (0, 571, -1017)], [34, 28, 16], 10)
        edgeplate(dark, [(-84, 798, -880), (84, 798, -880), (63, 561, -1036), (-63, 561, -1036)], (0, 8, 7))
        edgeplate(pearl, [(-79, 770, -911), (79, 770, -911), (79, 661, -984), (-79, 661, -984)], (0, 5, 7))
        for i, txt in enumerate(["59-BB", "150.03"]):
            letters(txt, (0, 735 - i * 40, -939 - i * 26), (-38, 0, 0), (0, 38, 25), ink)
        rod(red, (-39, 791, -889), (39, 791, -889), 8, 9)
        for s in sides:
            pipe(
                alloy,
                [(s * 120, 825, -535), (s * 131, 890, -627), (s * 115, 976, -806), (s * 105, 992, -854)],
                [11, 23, 15, 4],
                12,
                3,
            )


def badge(text, side, centre, width, height, rise, material, shear):
    """Enamel transfers in elevation, with slope and shear independent of the text direction."""
    curve = bpy.data.curves.new("Transfer", "FONT")
    file = Path("/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf")
    if file.exists():
        curve.font = bpy.data.fonts.load(str(file), check_existing=True)
    curve.body = text
    curve.extrude = 0.009
    curve.resolution_u = 4
    curve.space_character = 0.98
    o = bpy.data.objects.new("script", curve)
    C.collection.objects.link(o)
    C.view_layer.update()
    g = o.to_mesh()
    g.calc_loop_triangles()
    vertices = [v.co for v in g.vertices]
    x0, x1 = min(p.x for p in vertices), max(p.x for p in vertices)
    y0, y1 = min(p.y for p in vertices), max(p.y for p in vertices)
    x, y, z = centre

    def point(p):
        h = ((p.y - y0) / (y1 - y0) - 0.5) * height
        d = side * (((p.x - x0) / (x1 - x0) - 0.5) * width + shear * h)
        return (
            side * (x + p.z * height),
            y + d * sin(rise) + h * cos(rise),
            z - d * cos(rise) + h * sin(rise),
        )

    mesh(material, [point(p) for p in vertices], [tuple(t.vertices) for t in g.loop_triangles])
    o.to_mesh_clear()
    bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.curves.remove(curve)


def racing_mark(text, side, centre, width, height, rise, material, shear):
    """Cut vinyl lettering. Open counters and pointed terminals follow the panel rake."""
    cuts = {
        "F": [
            (0, -1),
            (0, 10),
            (1.7, 12),
            (12, 12),
            (10.3, 9.1),
            (3.5, 9.1),
            (3.5, 7),
            (10.6, 7),
            (8.9, 4.3),
            (3.5, 4.3),
            (3.5, 1),
        ],
        "1": [(0, 8.6), (3.3, 12), (6.5, 12), (6.5, 0), (2.7, 0), (2.7, 8.6)],
        "5": [
            (0, 2.8),
            (8.2, 2.8),
            (8.2, 4.6),
            (0, 4.6),
            (0, 12),
            (12.5, 12),
            (10.7, 9.1),
            (3.5, 9.1),
            (3.5, 7.3),
            (9.8, 7.3),
            (11.7, 5.2),
            (11.7, 2.5),
            (9.1, 0),
            (1.7, 0),
        ],
        "0": [
            (0, 2.9),
            (0, 9.2),
            (2.9, 12),
            (9.3, 12),
            (12, 9.2),
            (12, 3),
            (9.2, 0),
            (5.1, 0),
            (6.2, 2.8),
            (7.7, 2.8),
            (8.5, 3.8),
            (8.5, 8.5),
            (7.7, 9.3),
            (4.4, 9.3),
            (3.6, 8.4),
            (3.6, 3.5),
            (4.6, 2.8),
            (3.3, 0),
            (2.7, 0),
        ],
        "S": [
            (-0.4, 2.9),
            (8, 2.9),
            (8, 4.5),
            (2.1, 4.5),
            (0, 6.6),
            (0, 9.6),
            (2.5, 12),
            (13, 12),
            (10.7, 9.3),
            (3.4, 9.3),
            (3.4, 7.6),
            (9.8, 7.6),
            (11.9, 5.6),
            (11.9, 2.7),
            (9.3, 0),
            (-2.7, 0),
        ],
        "A": [
            (-0.9, 0),
            (3.1, 12),
            (10, 12),
            (14, 0),
            (10.3, 0),
            (9.5, 2.6),
            (4.1, 2.6),
            (5.4, 5.4),
            (8.6, 5.4),
            (7.3, 9),
            (6, 9),
            (2.7, 0),
        ],
        "T": [(-1.3, 12), (12.6, 12), (10.4, 9), (7.6, 9), (7.6, 1.8), (3.9, -1), (3.9, 9), (0.7, 9)],
        "R": [
            (0, 0),
            (0, 12),
            (10, 12),
            (12, 10),
            (12, 6.6),
            (10.5, 5),
            (8.5, 5),
            (13, -0.7),
            (7.9, 0),
            (3.8, 6.3),
            (5, 7.2),
            (8.4, 7.2),
            (8.4, 9.2),
            (3.6, 9.2),
            (3.6, 1.1),
        ],
        "I": [(0, 0), (0, 10.4), (3.6, 12.8), (3.6, 0)],
    }
    advances = {"F": 11.2, "1": 8, "5": 13, "0": 12, "S": 13, "A": 14.5, "T": 11.3, "R": 13.9, "I": 5.5}
    span = sum(advances[c] for c in text)
    x, y, z = centre
    origin = -span / 2
    for c in text:
        outline = []
        for u, v in cuts[c]:
            h = (v / 12 - 0.5) * height
            d = side * ((origin + u) * width / span + shear * h)
            outline.append((x, y + d * sin(rise) + h * cos(rise), z - d * cos(rise) + h * sin(rise)))
        stripe(material, outline, side, 1, 0.06)
        origin += advances[c]


def rear_cowl():
    part("Rising side cowl • underside return")
    if lime:
        loft(
            body,
            [
                (-932, 0, 933, 8, 2),
                (-901, 0, 935, 47, 8),
                (-844, 0, 924, 103, 17),
                (-774, 0, 908, 121, 26),
                (-661, 0, 841, 121, 34),
            ],
            shape=0.56,
        )
    for s in sides:
        if lime:
            # Full-length crease from the junction of the side panels to
            # the upswept tail. Each station is height off the tyre plane,
            # half breadth, distance from the axle midpoint (all in mm).
            sections = [
                (-930, 9, 927, 942),
                (-849, 108, 864, 929),
                (-701, 146, 747, 883),
                (-568, 171, 639, 829),
                (-447, 177, 564, 777),
                (-390, 178, 546, 759),
                (-304, 177, 538, 705),
                (-206, 175, 516, 655),
                (-118, 167, 498, 606),
                (-60, 163, 488, 575),
                (-31, 159, 484, 556),
                (7, 150, 484, 519),
                (36, 136, 486, 490),
            ]
            rows = [
                [
                    (x - 31, h - 7, z),
                    (x - 3, h, z),
                    (x, h - 4, z),
                    (x - 3, 0.77 * h + 0.23 * b, z),
                    (x - 22, 0.27 * h + 0.73 * b, z),
                    (x - 47, b, z),
                    (x - 68, b + 4, z),
                ]
                for z, x, b, h in sections
            ]
            rows[0] = [(max(1, x), y, z) for x, y, z in rows[0]]
            side_panel(body, s, rows, 10, 3)
            side_panel(facet, s, [[(x + 1, y, z) for x, y, z in r[-3:]] for r in rows[1:]], 5, 3)
            side_panel(ink, s, [[(x - 45, b, z), (x - 72, b - 3, z)] for z, x, b, h in sections[1:]], 13, 3)
            pipe(body, [(s * r[1][0], r[1][1], r[1][2]) for r in rows], 3, 7, 3)
        else:
            rows = [
                [(58, 932, -880), (64, 936, -877), (62, 927, -866), (47, 891, -849)],
                [(80, 912, -803), (114, 914, -804), (109, 886, -788), (85, 840, -786)],
                [(119, 857, -664), (153, 867, -679), (155, 819, -654), (110, 733, -656)],
                [(121, 782, -437), (158, 792, -452), (159, 712, -432), (128, 628, -453)],
                [(119, 702, -239), (154, 712, -245), (151, 641, -235), (129, 551, -270)],
                [(96, 643, -112), (138, 649, -100), (133, 575, -76), (110, 550, -124)],
            ]
            side_panel(black, s, rows, 12)
            # Flat race-number panel on the folded shoulder, rising into the rear light.
            stripe(
                body,
                [
                    (158, 851, -687),
                    (158, 790, -480),
                    (158, 717, -248),
                    (158, 628, -71),
                    (158, 556, -113),
                    (158, 610, -389),
                    (158, 670, -503),
                ],
                s,
                7,
            )
            stripe(
                facet,
                [
                    (166, 839, -680),
                    (166, 780, -491),
                    (166, 670, -214),
                    (166, 591, -109),
                    (166, 619, -371),
                    (166, 681, -488),
                ],
                s,
            )
            stripe(ink, [(168, 791, -550), (168, 783, -486), (168, 647, -272), (168, 630, -309)], s, 2)
            racing_mark("F150", s, (173, 731, -442), 226, 72, 0.468, race, 0.58)
            stripe(race, [(175, 699, -307), (175, 716, -342), (175, 625, -296), (175, 613, -267)], s)
            stripe(race, [(175, 809, -563), (175, 824, -591), (175, 754, -552), (175, 743, -533)], s)
            stripe(steel, [(169, 654, -173), (169, 743, -318), (169, 738, -327), (169, 650, -180)], s)
            stripe(body, [(168, 641, -175), (168, 782, -491), (168, 738, -341)], s)
            stripe(steelblue, [(171, 772, -503), (171, 794, -547), (171, 785, -539)], s)
            for y, z in [(817, -688), (830, -734), (849, -763)]:
                fastener(s * 142, y, z, 6, s)


def lime_apron(s):
    part("Arrow fairing • folded nose with inset chevron and shaded lower return")
    # Each outer scallop is swept back in plan and cut away below.
    nose = [
        [(0, 890, 540), (66, 891, 505), (128, 896, 449), (185, 916, 383), (204, 922, 351)],
        [(0, 852, 631), (66, 856, 603), (138, 863, 527), (194, 897, 427), (216, 899, 387)],
        [(0, 796, 700), (67, 803, 669), (135, 824, 593), (200, 857, 487), (221, 858, 426)],
        [(0, 726, 763), (68, 741, 718), (131, 770, 639), (196, 813, 536), (223, 822, 471)],
        [(0, 660, 795), (61, 690, 740), (121, 727, 664), (177, 768, 572), (209, 787, 514)],
        [(0, 639, 803), (47, 654, 758), (99, 681, 697), (157, 717, 618), (194, 750, 554)],
    ]

    def surface(m, rows, depth, steps=3, across=2):
        sheet(m, [[(s * x, y, z) for x, y, z in row] for row in rows], depth, steps, across)

    surface(body, nose, (0, -12, -12), 4)
    # Narrow return, then a shaded black panel under the whole chin.
    hem = [*nose[-1], *[r[-1] for r in reversed(nose[:-1])]]
    side_panel(
        facet,
        s,
        [[(x, y, z), (x * 0.98, y - 11, z - 11), (x * 0.93, y - 18, z - 23)] for x, y, z in hem],
        9,
        3,
    )
    surface(
        ink,
        [
            [
                (x * 0.94, y - 12, z - 16),
                (x * 0.92, max(628, y - 21), max(345, z - 32)),
                (x * 0.81, max(630, y - 35), max(350, z - 65)),
                (x * 0.65, max(627, y - 56), max(368, z - 110)),
            ]
            for x, y, z in hem
        ],
        (0, -6, -15),
        3,
    )
    surface(
        black,
        [
            [(55, 855, 392), (104, 858, 374), (137, 875, 333)],
            [(56, 766, 499), (136, 762, 469), (161, 827, 392)],
            [(94, 698, 603), (149, 705, 562), (181, 768, 465)],
            [(106, 662, 641), (126, 671, 633), (180, 719, 513)],
        ],
        (0, -26, -18),
    )
    # V follows the face of the nose, with a dark bevel around a graphite inlay.
    inset = [
        [(0, 810, 691), (0, 798, 706), (0, 780, 722)],
        [(35, 821, 667), (34, 811, 680), (33, 798, 695)],
        [(74, 833, 632), (73, 827, 641), (71, 817, 655)],
        [(116, 845, 585), (114, 842, 595), (112, 837, 604)],
    ]
    surface(ink, inset, (0, -7, -11))
    surface(grey, [[(x * 0.94, y + 2, z + 3) for x, y, z in row[:2]] for row in inset], (0, -3, -4))
    part("Air duct • open lip blending into the one-piece lightning fairing")

    # In elevation the scoop and the lower knife share a narrow waist.
    # Each tuple gives body half breadth and the two coordinates in side elevation.
    def station(row):
        return [(x, (397 - v) * 3.17, (316.5 - u) * 3.275) for x, u, v in row]

    lip = [
        [
            (134, 112, 200),
            (163, 118, 194),
            (184, 132, 184),
            (200, 163, 175),
            (202, 193, 174),
            (177, 218, 177),
            (148, 242, 186),
        ],
        [
            (155, 120, 200),
            (191, 127, 196),
            (209, 145, 186),
            (217, 170, 180),
            (211, 198, 177),
            (182, 220, 180),
            (157, 239, 188),
        ],
        [
            (189, 140, 203),
            (211, 146, 199),
            (222, 156, 195),
            (229, 173, 189),
            (214, 194, 185),
            (196, 213, 184),
            (169, 229, 194),
        ],
        [
            (207, 174, 207),
            (215, 177, 205),
            (219, 182, 203),
            (220, 188, 202),
            (211, 195, 200),
            (199, 205, 198),
            (180, 213, 205),
        ],
        [
            (209, 178, 211),
            (211, 181, 211),
            (215, 186, 211),
            (216, 192, 211),
            (210, 199, 211),
            (202, 207, 211),
            (187, 210, 210),
        ],
    ]
    lip = [station(row) for row in lip]
    side_panel(body, s, lip, 16, 3, 2)
    # The underside of the lip becomes the roof of the dark fork duct.
    arc = [r[0] for r in lip]
    surface(
        facet,
        [[(x, y, z), (x - 10, y - 6, z - 8), (x - 23, y - 8, z - 16)] for x, y, z in arc],
        (0, 1, -7),
        3,
    )
    # A continuous outer cheek surrounds the mouth of each duct.
    # Join both rims at the inboard edge. The lateral silhouette stays
    # unbroken while the black mouth remains open to the front.
    duct = [
        [(211, 634, 488), (217, 627, 485), (211, 612, 470), (202, 604, 463)],
        [(223, 613, 475), (221, 606, 469), (210, 597, 458), (201, 593, 454)],
        [(219, 595, 453), (218, 594, 451), (210, 586, 447), (200, 584, 443)],
        [(221, 582, 458), (220, 578, 456), (211, 576, 449), (201, 574, 449)],
        [(226, 558, 473), (223, 555, 469), (214, 552, 462), (207, 550, 457)],
        [(225, 540, 472), (221, 544, 470), (213, 544, 462), (201, 545, 461)],
    ]
    side_panel(body, s, duct, 9, 2, 2)
    surface(
        inlet,
        [
            [(136, 627, 627), (156, 620, 565), (184, 614, 531), (200, 605, 461)],
            [(134, 606, 550), (149, 602, 521), (178, 600, 489), (206, 592, 451)],
            [(133, 564, 510), (150, 564, 503), (179, 565, 482), (201, 573, 450)],
            [(133, 542, 445), (156, 539, 468), (184, 547, 460), (209, 552, 454)],
        ],
        (0, 0, -34),
    )
    # Cavity backing on either side of the radiator.
    side_panel(
        ink,
        s,
        [
            [(120, 767, 421), (145, 689, 442), (137, 548, 405)],
            [(105, 779, 315), (169, 677, 291), (140, 570, 217)],
            [(95, 697, 157), (147, 640, 128), (126, 531, 44)],
            [(72, 658, 31), (132, 590, -31), (119, 522, -14)],
        ],
        22,
        3,
    )
    # A tucked-in rib is visible through the V-notch under the upper wing.
    surface(
        black,
        [
            [(121, 697, 285), (156, 670, 295), (152, 623, 367)],
            [(105, 685, 217), (171, 646, 234), (162, 594, 302)],
            [(109, 657, 130), (152, 625, 147), (121, 549, 146)],
        ],
        (0, 0, -32),
    )
    blade = [
        lip[-1],
        station(
            [
                (216, 174, 216),
                (222, 180, 214),
                (227, 192, 213),
                (220, 207, 211),
                (197, 225, 208),
                (180, 249, 203),
                (168, 269, 200),
            ]
        ),
        station(
            [
                (221, 168, 225),
                (225, 177, 222),
                (230, 198, 219),
                (226, 225, 216),
                (209, 252, 211),
                (191, 272, 206),
                (172, 297, 209),
            ]
        ),
        station(
            [
                (222, 190, 241),
                (229, 197, 235),
                (234, 216, 223),
                (223, 245, 218),
                (210, 269, 212),
                (191, 298, 213),
                (172, 327, 219),
            ]
        ),
        station(
            [
                (210, 207, 259),
                (220, 213, 251),
                (226, 221, 241),
                (218, 250, 229),
                (202, 272, 221),
                (187, 290, 220),
                (173, 306, 242),
            ]
        ),
        station(
            [
                (196, 218, 275),
                (204, 222, 266),
                (213, 231, 255),
                (210, 248, 242),
                (195, 267, 233),
                (182, 285, 234),
                (164, 290, 253),
            ]
        ),
        station(
            [
                (190, 217, 287),
                (199, 223, 278),
                (203, 237, 266),
                (198, 251, 257),
                (192, 259, 250),
                (182, 274, 253),
                (161, 276, 267),
            ]
        ),
        station(
            [
                (179, 214, 301),
                (182, 222, 296),
                (184, 231, 293),
                (181, 243, 290),
                (178, 251, 286),
                (173, 257, 286),
                (160, 255, 294),
            ]
        ),
        station(
            [
                (156, 208, 326),
                (162, 219, 319),
                (169, 229, 313),
                (168, 243, 307),
                (166, 253, 302),
                (164, 263, 294),
                (161, 281, 276),
            ]
        ),
        station(
            [
                (138, 204, 343),
                (141, 212, 339),
                (145, 219, 335),
                (146, 229, 328),
                (146, 245, 312),
                (153, 254, 302),
                (158, 264, 297),
            ]
        ),
        station(
            [
                (115, 201, 362),
                (117, 205, 359),
                (121, 212, 353),
                (127, 219, 347),
                (131, 225, 341),
                (136, 232, 334),
                (141, 242, 324),
            ]
        ),
        station(
            [
                (113, 200, 365),
                (113, 201, 365),
                (113, 202, 364),
                (113, 203, 363),
                (114, 204, 362),
                (114, 205, 361),
                (114, 206, 360),
            ]
        ),
    ]
    side_panel(body, s, blade, 15, 1, 2)
    side_panel(facet, s, [[(x + 1, y, z) for x, y, z in row[:2]] for row in blade], 5, 1, 2)
    side_panel(ink, s, [[(x - 9, y, z) for x, y, z in r[4:]] for r in blade[4:10]], 19, 1)
    side_panel(
        ink,
        s,
        [
            station(row)
            for row in [
                [(85, 206, 122), (104, 205, 149), (123, 204, 164), (112, 198, 176)],
                [(83, 210, 146), (140, 215, 160), (151, 231, 165), (148, 236, 189)],
                [(106, 232, 165), (134, 249, 177), (146, 268, 192), (141, 269, 204)],
                [(112, 284, 193), (118, 296, 196), (135, 313, 203), (125, 322, 219)],
                [(120, 318, 201), (121, 325, 201), (134, 333, 209), (133, 339, 220)],
            ]
        ],
        14,
        3,
        2,
    )
    pipe(
        black,
        [
            (s * x, y, z)
            for x, y, z in station([(134, 212, 153), (146, 222, 161), (141, 259, 183), (117, 317, 201)])
        ],
        5.5,
        9,
        3,
    )
    fastener(s * 148, 720, 286, 13, s)
    # Bosses in the black seat bridge, contrast cut against the body panels.
    pipe(
        ink,
        [(s * 135, 620, 8), (s * 139, 626, 59), (s * 155, 648, 131), (s * 153, 701, 281)],
        [11, 11, 12, 9],
        10,
        3,
    )
    fastener(s * 153, 710, 282, 8, s)


def front_cowl():
    part("Headstock • top bridge and recessed centre")
    pipe(
        ink,
        [(0, 876, 392), (0, 725, 287), (0, 662, 166), (0, 628, 18), (0, 654, -126)],
        [83, 113, 85, 55, 58],
        14,
        3,
    )
    if lime:
        # A single visible central tank seam below the saddle.
        loft(
            ink,
            [
                (-158, 0, 595, 112, 59),
                (-57, 0, 593, 124, 27),
                (60, 0, 619, 126, 31),
                (204, 0, 664, 111, 66),
                (294, 0, 729, 94, 91),
            ],
            shape=0.57,
        )
        loft(black, [(-113, 0, 536, 115, 26), (-27, 0, 535, 121, 25), (85, 0, 543, 121, 35)], shape=0.58)
    for s in sides:
        if lime:
            lime_apron(s)
        else:
            part("Satria • glass black triangular side scoop and return flange")
            base = [
                [(85, 819, 313), (138, 812, 335), (142, 744, 448), (98, 704, 525)],
                [(94, 803, 256), (152, 797, 267), (166, 733, 339), (151, 672, 410)],
                [(92, 748, 155), (156, 762, 160), (172, 712, 176), (150, 636, 262)],
                [(85, 682, 32), (138, 705, 54), (152, 679, 57), (141, 606, 120)],
            ]
            side_panel(ink, s, base, 27, 3)
            # Lower keel folds behind the radiator, then clears the cylinder.
            lower = [
                [(142, 689, -83), (159, 644, -81), (144, 557, -103), (129, 532, -54)],
                [(148, 652, 82), (171, 570, 81), (154, 466, 67), (122, 452, 104)],
                [(149, 619, 231), (172, 500, 220), (154, 407, 183), (135, 362, 193)],
                [(132, 593, 312), (159, 476, 277), (151, 378, 250), (141, 266, 254)],
                [(114, 603, 328), (135, 454, 306), (129, 293, 317), (118, 221, 346)],
            ]
            side_panel(body, s, lower, 21, 3)
            side_panel(ink, s, [[r[2], r[3]] for r in lower], 24, 3)
            # The folded black return closes the leading edge at the radiator.
            stripe(
                ink,
                [(127, 807, 309), (127, 701, 38), (127, 569, 181), (127, 577, 263), (127, 662, 561)],
                s,
                42.25,
                1.7,
            )
            stripe(
                body,
                [
                    (141, 552, 280),
                    (141, 641, 63),
                    (141, 725, -266),
                    (141, 611, -139),
                    (141, 503, 85),
                    (141, 437, 297),
                ],
                s,
                31.1,
                1.25,
            )
            stripe(ink, [(172, 803, 310), (172, 688, 37), (172, 581, 260), (172, 662, 561)], s, 3.3, 0.45)
            # A single stepped graphic runs from the shroud into the seat cowl.
            stripe(
                ink,
                [(169, 810, 310), (169, 688, 37), (169, 591, 150), (169, 577, 260), (169, 662, 562)],
                s,
                6,
            )
            stripe(
                facet,
                [
                    (175.15, 802, 310),
                    (175.15, 692, 493),
                    (175.15, 667, 455),
                    (175.15, 680, 343),
                    (175.15, 694, 148),
                ],
                s,
            )
            stripe(race, [(177.35, 669, 547), (177.35, 680, 526), (177.35, 707, 470), (177.35, 685, 488)], s)
            stripe(
                body,
                [
                    (175.3, 686, 355),
                    (175.3, 705, 63),
                    (175.3, 636, 167),
                    (175.3, 588, 248),
                    (175.3, 630, 399),
                ],
                s,
            )
            stripe(black, [(177.22, 665, 416), (177.22, 693, 92), (177.22, 606, 182), (177.22, 590, 271)], s)
            stripe(
                race,
                [
                    (179.21, 641, 421),
                    (179.21, 603, 255),
                    (179.21, 660, 110),
                    (179.21, 602, 161),
                    (179.21, 578, 254),
                ],
                s,
            )
            stripe(
                facet,
                [
                    (172, 558, 280),
                    (172, 608, 99),
                    (172, 688, -98),
                    (172, 730, -271),
                    (172, 615, -139),
                    (172, 511, 85),
                    (172, 435, 297),
                ],
                s,
                4,
            )
            stripe(
                race,
                [
                    (178.2, 684, 506),
                    (178.2, 706, 487),
                    (178.2, 701, 461),
                    (178.2, 670, 504),
                    (178.2, 664, 538),
                ],
                s,
            )
            stripe(steel, [(179.5, 681, 440), (179.5, 687, 413), (179.5, 681, 369), (179.5, 679, 391)], s)
            stripe(steelblue, [(179.5, 669, 384), (179.5, 672, 303), (179.5, 656, 369)], s)
            badge("SUZUKI", s, (177.55, 732, 324), 164, 27, -0.391, silk, 0.18)
            racing_mark("SATRIA", s, (180.49, 650, 229), 190, 30, 0.121, silk, 0.77)
            badge("R", s, (181.2, 612, 168), 58, 20, 0.12, silk, 0.53)
            racing_mark("SATRIA", s, (177.12, 583, 28), 350, 61, 0.394, ink, 0.62)
            badge("6 SPEED", s, (176.52, 475, 246), 80, 15, 0.4, pearl, 0.22)
            pipe(black, [(s * 122, 358, 305), (s * 146, 458, 289), (s * 151, 533, 270)], 8, 7, 3)
            for y, z in [(691, 60), (675, 422), (595, 133), (395, 264)]:
                fastener(s * 169, y, z, 5, s)


def forks():
    part("Fork sliders, caliper, hydraulic hose and triple clamps")
    for s in sides:
        # Same rake and pivot used by the rider's steering solver.
        def fork(y):
            return (s * 94, y, 674 - (y - 300) * 0.344)

        for m, u, v, r in [
            (chrome, 300, 1089, 19),
            (steel if lime else ink, 292, 617, 28),
            (black, 607, 634, 30),
            (grey, 889, 931, 30),
            (steel, 994, 1031, 31),
            (bright, 1079, 1091, 23),
        ]:
            if lime and u > 1040:
                continue
            rod(m, fork(u), fork(min(v, 1034) if lime else v), r, 16, 2)
        if s > 0:
            rod(steel, (-113, 300, 674), (113, 300, 674), 13, 10)
        rod(alloy, (s * 104, 300, 674), (s * 124, 300, 674), 20, 16, 2)
        fastener(s * 124, 300, 674, 13, s)
        fastener(s * 120, 355, 655, 6, s)
        if s == -1:
            stripe(
                black if not lime else steel,
                [(100, 382, 656), (100, 416, 599), (100, 349, 570), (100, 307, 608)],
                s,
                8,
            )
        pipe(black, [(s * 85, 1013, 401), (s * 120, 945, 397), (s * 112, 810, 450)], 7, 7, 3)
        rod(grey, (s * 96, 906, 466), (0, 900, 433), 26, 10)
        rod(steel, (s * 93, 1014, 430), (0, 1010, 396), 18, 10)
        rod(chrome, (s * 43, 1017, 412), (s * 54, 1048, 354), 15, 10, 2)
        if not lime:
            pipe(
                black,
                [(s * 174, 1042, 312), (s * 121, 1006, 327), (s * 133, 859, 414), (s * 92, 685, 411)],
                6,
                7,
                3,
            )
            for h in [969, 1002, 1030]:
                rod(steel, fork(h), fork(h + 12), 29, 14, 2)
                fastener(s * 121, h + 6, fork(h + 6)[2], 5, s)
        if lime:
            rod(steelblue, fork(545), fork(567), 29, 18, 2)
            rod(chrome, fork(346), fork(355), 30, 18, 1)
            rod(grey, fork(365), fork(371), 28.5, 18, 1)
            fastener(s * 114, 400, 640, 6, s)
            rod(bright, (s * 139, 300, 674), (s * 143, 300, 674), 11, 8)
        rod(steelblue, (s * 89, 300, 673), (s * 94, 398, 640), 17, 10)
        fastener(s * 114, 368, 652, 6, s)
    for j in range(2):
        z = 566 if not lime else 581
        oval(grey, -65, 318 + j * 44, z, 22, 42, 32, 12, 0.65)
        rod(race if not lime else steel, (-80, 321 + j * 44, z), (-91, 321 + j * 44, z), 15, 13, 2)
    pipe(
        black,
        [
            (-73, 353, 560),
            (-102, 425, 572),
            (-113, 599, 552),
            (-105, 823, 479),
            (-143, 996, 377),
            (-155, 1034, 364),
        ],
        5,
        6,
        3,
    )
    for t in [375, 387, 407, 455]:
        rod(chrome if t != 407 else brass, (-101, t, 572), (-101, t + 6, 572), 8.8, 8)
    # The lime bike exposes the full tread all the way up to the nose.
    if lime:
        return
    satria_fender()


def satria_fender():
    part("F150 • short tapered front guard and return lip")
    lacquer = paint("Smoke black pearl", "282932", 0.32, 0.245)
    # In side elevation the leading cut is almost horizontal. The full
    # crown sits above the contact line and tapers rapidly at the front.
    # Station along fork, crown, lower cut, half width and corner sweep.
    profile = [
        (430, 520, 505, 40, 3),
        (467, 564, 523, 56, 6),
        (506, 590, 549, 62, 6),
        (558, 612, 567, 65, 2),
        (624, 629, 581, 67, -2),
        (685, 633, 587, 66, -3),
        (738, 628, 585, 64, -5),
        (785, 613, 582, 61, -9),
        (819, 596, 578, 53, -11),
        (837, 585, 576, 36, -8),
        (846, 576, 573, 13, -3),
        (848, 574, 572, 3, -1),
    ]
    # The lower edge sweeps directly into each mounting ear. Both the
    # inner and outer surfaces follow it, with no seam across the lacquer.
    extension = [
        (430, 0),
        (470, 2),
        (516, 11),
        (564, 39),
        (599, 67),
        (624, 77),
        (639, 73),
        (651, 57),
        (663, 27),
        (677, 10),
        (697, 2),
        (741, 0),
        (848, 0),
    ]
    rail = sample(extension, 6)

    def flare(z):
        for (a, u), (b, v) in zip(rail, rail[1:]):
            if a <= z <= b:
                return max(0, u + (v - u) * (z - a) / (b - a))
        return 0

    sections = []
    for z, top, edge, w, sweep in sample(profile, res(6, 8)):
        depth = flare(z + sweep)
        spread = top - edge

        def pt(offset, dip, under=0, reach=0):
            return (
                w * offset + reach * depth * 0.055,
                top - spread * dip - under - reach * depth,
                z + sweep * abs(offset) ** 1.7,
            )

        outer = [pt(u, d) for u, d in [(0, 0), (0.22, 0.021), (0.52, 0.106), (0.74, 0.247), (0.83, 0.323)]]
        outer.extend(
            [
                pt(0.915, 0.493, 0, 0.025),
                pt(0.975, 0.746, 0, 0.122),
                pt(0.994, 0.85, 0, 0.32),
                pt(1, 0.926, 0, 0.69),
                pt(1, 0.98, 0, 0.962),
                pt(0.985, 1, 0, 1),
            ]
        )
        inside = [
            pt(0.956, 1, 1.3, 1),
            pt(0.92, 1, 1, 1),
            pt(0.907, 0.984, 0.6, 0.963),
            pt(0.903, 0.91, 1, 0.67),
            pt(0.89, 0.79, 1.9, 0.35),
            pt(0.867, 0.74, 2.2, 0.15),
            pt(0.788, 0.49, 3, 0.04),
            pt(0.675, 0.30, 4),
            pt(0.47, 0.134, 5),
            pt(0.21, 0.024, 5.5),
            pt(0, 0, 5.5),
        ]
        half = outer + inside
        sections.append(half + [(-x, y, z0) for x, y, z0 in reversed(half[1:-1])])
    shell(lacquer, sections)
    part("F150 • fork brace, boss and recessed shouldered screw")
    for s in sides:
        side_panel(
            alloy,
            s,
            [
                [(62, 565, 584), (63, 539, 591)],
                [(66, 559, 616), (66, 523, 622)],
                [(66, 549, 643), (65, 528, 642)],
            ],
            10,
        )
        rod(black, (s * 65, 539, 638), (s * 75, 539, 638), 16, 18, 1.5)
        collar(grey, (s * 73, 539, 638), (s * 77, 539, 638), 12, 8, 18)
        fastener(s * 74, 539, 638, 7, s)


def headset():
    part("Handlebar • separate switches, ribbed grip and forged levers")
    for s in sides:
        rod(alloy, (0, 1047, 364), (s * 367, 1043, 318), 16, 16)
        rod(black, (s * 151, 1045, 345), (s * 218, 1043, 336), 34, 16, 4)
        rod(rubber, (s * 216, 1043, 338), (s * 369, 1043, 314), 22, 16, 3)
        for i in range(11):
            x = 232 + i * 11
            rod(trim, (s * x, 1043, 336 - i * 1.75), (s * (x + 4), 1043, 335 - i * 1.75), 23.7, 12)
        for x, z, m, r in [(220, 337, black, 31), (364, 315, grey, 24), (374, 313, ink, 20)]:
            rod(m, (s * x, 1043, z), (s * (x + 9), 1043, z - 2), r, 16, 2)
        oval(race, 183 * s, 1066, 319, 17, 8, 9, 10, 0.47)
        oval(bright if s == 1 else amber, 181 * s, 1039, 310, 7, 7, 6, 10)
        rod(grey, (s * 135, 1044, 356), (s * 157, 1032, 396), 16, 10)
        pipe(
            alloy if lime else chrome,
            [(s * 147, 1026, 386), (s * 201, 1023, 431), (s * 253, 1021, 425), (s * 360, 996, 397)],
            7,
            9,
            3,
        )
        oval(black if lime else steel, s * 362, 996, 396, 10, 10, 10, 10)
        pipe(
            black,
            [(s * 178, 1042, 333), (s * 148, 1015, 306), (s * 78, 938, 335), (s * 72, 829, 394)],
            5,
            6,
            3,
        )
    # Split clamp and hydraulic master cylinder behind the right control.
    loft(ink, [(323, -154, 1075, 40, 24), (354, -154, 1076, 48, 26), (379, -154, 1076, 44, 20)], shape=0.33)
    for i in [-1, 1]:
        rod(chrome, (-154 + i * 24, 1095, 348), (-154 + i * 24, 1102, 348), 5, 8)
    for s in sides:
        collar(grey, (s * 63, 1045, 365), (s * 96, 1045, 361), 22, 15, 16)
    part("Cluster • inclined LCD with shift warning lights")

    def dial(x, v, k=0):
        return (x, 1107 + v * 0.7 + k * 0.714, 293 + v * 0.714 - k * 0.7)

    for w, h, m, k in [(98, 55, ink, -39), (92, 51, alloy, -7), (86, 45, black, -2), (75, 36, lcd, 0)]:
        edgeplate(
            m,
            [
                dial(w * u, h * v, k)
                for u, v in [
                    (-1, -0.8),
                    (-0.8, -1),
                    (0.8, -1),
                    (1, -0.8),
                    (1, 0.79),
                    (0.74, 1),
                    (-0.74, 1),
                    (-1, 0.79),
                ]
            ],
            (0, -23, 22),
            0.6,
        )
    for j in range(10):
        rod(
            bright if j < 6 else amber if j < 8 else red,
            dial(-59 + 12 * j, 28, 1),
            dial(-50 + 12 * j, 28, 1),
            2.8,
            6,
        )
    letters("km/h", dial(-54, -9, 3), (-16, 0, 0), (0, 9, 9), silk)
    letters("0", dial(0, 0, 2), (-39, 0, 0), (0, 32, 32), light)
    if lime:
        lime_headset()
    else:
        satria_headset()


def lime_headset():
    part("Cut visor • graphite facets, recessed screws and rolled screen")
    graphite = paint("Visor graphite", "393b47", 0.32, 0.32)
    optic = paint("Iris", "85932c", 0.56, 0.18)
    # The tapered black nacelle under the lens leaves a crisp black neck.
    loft(
        black,
        [
            (822, 0, 401, 63, 47),
            (874, 0, 453, 89, 100),
            (896, 0, 450, 105, 110),
            (948, 0, 447, 132, 113),
            (989, 0, 419, 147, 99),
            (1041, 0, 388, 126, 82),
            (1117, 0, 368, 91, 35),
        ],
        "y",
        0.53,
        steps=3,
    )
    for s in sides:
        brow = [
            [
                (0, 965, 579),
                (22, 969, 573),
                (49, 978, 564),
                (85, 988, 552),
                (125, 1007, 511),
                (145, 1021, 471),
            ],
            [
                (0, 988, 558),
                (36, 994, 551),
                (58, 1003, 541),
                (91, 1012, 518),
                (130, 1024, 485),
                (139, 1033, 444),
            ],
            [
                (0, 1041, 511),
                (41, 1043, 503),
                (70, 1048, 490),
                (87, 1052, 473),
                (123, 1058, 439),
                (129, 1063, 408),
            ],
            [
                (0, 1101, 447),
                (52, 1100, 442),
                (78, 1097, 437),
                (92, 1093, 426),
                (112, 1091, 401),
                (119, 1086, 383),
            ],
            [
                (0, 1134, 397),
                (52, 1132, 394),
                (77, 1129, 393),
                (92, 1126, 390),
                (105, 1119, 373),
                (107, 1109, 347),
            ],
        ]
        sheet(graphite, [[(s * x, y, z) for x, y, z in r] for r in brow], (0, -10, -16), 3)
        pipe(ink, [(s * a, b - 4, c - 2) for a, b, c in brow[0]], 5, 8, 3)
        # Double highlight cut into the cowl. Keep a crease down the centre.
        sheet(
            alloy,
            [
                [(s * (a - 5), b + 2, c + 3), (s * (a + 1), b + 2, c + 3), (s * (a + 9), b - 1, c - 2)]
                for a, b, c in [
                    (14, 982, 564),
                    (32, 1005, 543),
                    (53, 1045, 502),
                    (66, 1099, 441),
                    (79, 1130, 392),
                ]
            ],
            (0, -3, -4),
            3,
        )
        pipe(
            steel,
            [
                (s * a, b, c)
                for a, b, c in [(0, 1144, 374), (44, 1143, 373), (88, 1136, 375), (98, 1123, 381)]
            ],
            [4.3, 4.3, 4, 1],
            8,
            3,
        )
        sheet(
            ink,
            [
                [(s * x, y, z) for x, y, z in r]
                for r in [
                    [(0, 1134, 396), (70, 1130, 395), (105, 1119, 373)],
                    [(0, 1146, 367), (74, 1144, 363), (104, 1114, 353)],
                    [(0, 1135, 329), (70, 1130, 327), (103, 1103, 314)],
                ]
            ],
            (0, -20, 0),
            3,
        )
        # Rear of the headset blends into the instrument cluster.
        side_panel(
            black,
            s,
            [
                [(69, 865, 370), (89, 876, 450), (81, 888, 519), (46, 891, 552)],
                [(90, 907, 352), (108, 898, 420), (104, 909, 512), (54, 914, 570)],
                [(103, 975, 322), (138, 954, 411), (127, 944, 513), (93, 977, 558)],
                [(119, 1010, 294), (147, 1014, 399), (150, 1013, 471), (108, 993, 542)],
                [(89, 1101, 306), (120, 1088, 382), (126, 1051, 426), (105, 1026, 487)],
            ],
            24,
            3,
        )
        rod(black, (s * 118, 1044, 427), (s * 118, 1044, 465), 11, 16, 2)
        rod(steel, (s * 118, 1044, 465), (s * 118, 1044, 470), 7, 12, 1)
        rod(ink, (s * 118, 1044, 469), (s * 118, 1044, 471), 4, 6)
        part("V light • split prisms, continuous DRL and dark eye")
        # The light is a single, very low trapezoid, its two halves meet on a ridge.
        top = [(0, 959, 582), (22, 963, 579), (52, 971, 571), (81, 979, 561)]
        bot = [(0, 916, 571), (18, 919, 568), (39, 923, 564), (51, 926, 559)]

        def lenspoint(i, t, dx):
            a, b = top[i], bot[i]
            return (s * (a[0] + (b[0] - a[0]) * t), a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + dx)

        # Recess the side of the glass in its black return, all the way to the brow.
        sheet(
            ink,
            [
                [(0, 894, 561), (s * 45, 900, 565), (s * 51, 911, 561), (s * 70, 930, 539)],
                [(0, 913, 573), (s * 50, 925, 563), (s * 65, 942, 559), (s * 95, 949, 536)],
                [(0, 943, 580), (s * 51, 949, 567), (s * 88, 974, 555), (s * 115, 971, 531)],
                [(0, 966, 580), (s * 55, 976, 561), (s * 88, 990, 552), (s * 113, 991, 516)],
            ],
            (0, 0, -51),
            2,
            2,
        )
        sheet(chrome, [[lenspoint(i, t, 0) for i in range(4)] for t in [-0.05, 0.45, 1.12]], (0, 0, -18))
        sheet(optic, [[lenspoint(i, t, 4) for i in range(4)] for t in [0.02, 0.5, 0.95]], (0, 0, -4))
        for i in range(3):
            sheet(
                optic if i != 1 else glass,
                [
                    [lenspoint(i, 0.08, 6), lenspoint(i + 1, 0.08, 6)],
                    [lenspoint(i, 0.5, 9), lenspoint(i + 1, 0.39, 8)],
                    [lenspoint(i, 0.84, 5), lenspoint(i + 1, 0.88, 6)],
                ],
                (0, 0, -5),
                1,
            )
            pipe(chrome, [lenspoint(i, t, 10) for t in [0.07, 0.47, 0.79]], 1.35, 6)
            for v in (0.23, 0.39, 0.64):
                a, b = V(lenspoint(i, v, 10)), V(lenspoint(i + 1, v, 10))
                pipe(steel if v == 0.39 else optic, [a, a.lerp(b, 0.4) + V((0, -6, 0)), b], 1.6, 6)
        pipe(
            light,
            [
                lenspoint(3, 0.03, 7),
                lenspoint(3, 0.43, 8),
                lenspoint(3, 0.90, 9),
                lenspoint(2, 0.98, 10),
                lenspoint(1, 0.99, 10),
                lenspoint(0, 1, 10),
            ],
            [3.5, 5.3, 5, 3.5, 3, 2],
            9,
            3,
        )
        pipe(
            led, [lenspoint(3, 0.03, 10), lenspoint(3, 0.5, 11), lenspoint(3, 0.87, 11)], [1.5, 2.8, 2], 7, 2
        )
        pipe(chrome, [lenspoint(i, 0, 10) for i in range(4)], 2.6, 7, 2)
        pipe(
            black,
            [(s * 94, 991, 552), (s * 85, 972, 556), (s * 52, 920, 561), (0, 907, 569)],
            [6, 10, 9, 8],
            10,
            3,
        )
    rod(black, (0, 898, 533), (0, 898, 568), 15, 16)
    collar(chrome, (0, 898, 566), (0, 898, 572), 11, 6, 16)
    rod(alloy, (0, 898, 566), (0, 898, 571), 6, 6)


def satria_headset():
    part("Optical unit • visor, separate prismatic reflectors and DRL")
    mask = [
        (706, 0, 591, 31, 41),
        (739, 0, 564, 72, 74),
        (849, 0, 545, 121, 88),
        (954, 0, 506, 132, 93),
        (1027, 0, 473, 77, 40),
        (1048, 0, 447, 29, 16),
    ]
    profile = [(721, 666, 19), (768, 669, 57), (845, 647, 97), (882, 625, 110)]
    loft(ink, mask, "y", 0.59, steps=3)
    # Sculpted cheeks around the headlight replace the round back of the shell.
    for s in sides:
        rows = [
            [(34, 713, 526), (59, 714, 583), (38, 714, 638), (21, 717, 677)],
            [(62, 775, 458), (106, 766, 526), (91, 734, 589), (51, 754, 655)],
            [(82, 836, 445), (138, 842, 518), (126, 829, 592), (94, 872, 644)],
            [(101, 926, 423), (133, 931, 496), (139, 936, 552), (106, 929, 619)],
            [(69, 978, 419), (102, 994, 452), (107, 990, 502), (63, 1004, 563)],
        ]
        side_panel(black, s, rows, 17, 2)
        side_panel(body, s, [[(x + 1, y, z) for x, y, z in r[1:3]] for r in rows], 6)
        pipe(grey, [(s * r[2][0], r[2][1], r[2][2]) for r in rows], 2, 6, 2)
        fastener(s * 124, 913, 493, 7, s)
    for s in sides:

        def face(layer, w=1):
            return [
                [
                    (0, y, z + layer),
                    (s * x * 0.61 * w, y + 13, z - 7 + layer),
                    (s * x * w, y + 33, z - 24 + layer),
                ]
                for y, z, x in profile
            ]

        sheet(steel, face(0, 1.09), (0, 0, -32))
        sheet(glass, face(4, 0.94), (0, 0, -8))
        cy, cz = (826, 655)
        for j in range(2):
            x = s * (21 + 29 * j)
            loft(
                chrome, [(cz - 29, x, cy + 8 * j, 11, 10), (cz - 6, x, cy + 8 * j, 19, 19)], shape=0.83, n=12
            )
            loft(lcd, [(cz - 5, x, cy + 8 * j, 14, 14), (cz, x, cy + 8 * j, 13, 12)], shape=0.9, n=12)
            oval(light, x, cy + 8 * j, cz + 1, 9, 9, 4, 10)
        for j in range(1, 5):
            k = j / 5
            pipe(
                steel if j % 2 else glass,
                [(s * k * x, y + k * 28, z + 9 - k * k * 23) for y, z, x in profile],
                2.7,
                5,
                2,
            )
        pipe(led, [(s * x * 0.85, y + 26, z - 9) for y, z, x in profile], 3.3, 7, 2)
        # The DRL follows the shoulder of the reflector, visible in three-quarter elevation.
        pipe(light, [(s * x * 0.91, y + 26, z - 6) for y, z, x in profile], [2, 5, 5, 3], 9, 3)
        pipe(chrome, [(s * x * 0.91, y + 29, z - 9) for y, z, x in profile], [4, 7, 7, 4], 9, 3)
        for j in range(3):
            rod(
                chrome,
                (s * 11, 770 + j * 34, 674 - j * 10),
                (s * (42 + 15 * j), 790 + j * 34, 655 - j * 11),
                4,
                6,
            )
        # Brow flares out from the centre ridge over the crystal.
        y, z, x = profile[-1]
        top = 1033
        sheet(
            black,
            [
                [(0, y, z + 11), (s * x, y + 34, z - 18), (s * (x + 16), y + 41, z - 58)],
                [(0, y + 57, z - 9), (s * (x + 11), y + 73, z - 45), (s * (x + 19), y + 56, z - 113)],
                [(0, top, z - 122), (s * (x - 24), top - 14, z - 148), (s * x, top - 29, z - 177)],
            ],
            (0, -3, -19),
            3,
        )
        rod(alloy, (s * 105, y + 37, z - 20), (s * 118, y + 69, z - 58), 4, 8)
    letters("S", (0, 916, 631), (31, 0, 0), (0, 25, -8), chrome, True)


assembly("Chassis")
engine()
suspension()
exhaust()
saddle()
rear_cowl()
front_cowl()
assembly("Steering", (0, 1020, 426), "Chassis")
forks()
headset()
assembly("FrontWheel", (0, 300, 674), "Steering")
rim(674)
assembly("RearWheel", (0, 300, -674), "Chassis")
rim(-674)
finish_vehicle("Lime" if lime else "Satria")
