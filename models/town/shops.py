"""Shop fronts and guest houses for Vịnh Bông. Coordinates in game metres."""

from kit import *

# Chalky stone, oiled timber and bronze tie the different rooflines together.
LIMESTONE = "ffe9c4"
IVORY = "fff9de"
SILL = "dcaf86"
INK = "233958"
WOOD = "945138"
BRASS = "ffb84b"
WARM = "fff197"
LEAF = "248466"
GLASS = "3a7893"
SKY = "70c2d3"
BLOOM = ("ff687e", "ffc04b", "ffeab6", "f04c67")

# Label, plaster, joinery, canvas, main & shaded roof, roofline.
HOUSES = {
    "Cafe": ("CÀ PHÊ", "ffe198", "176767", "30b5a0", "328e93", "236070", "hip"),
    "Bakery": ("BÁNH MÌ", "ffc380", "993d37", "ee6646", "e5653e", "ad4239", "gable"),
    "Bistro": ("BẾP VỊNH", "a6e1d2", "225178", "338ec4", "257593", "21516c", "parapet"),
    "Boutique": ("TỦ ĐỒ", "ffc4ce", "853e68", "e96998", "a5558a", "693c6c", "mansard"),
    "Gelato": ("KEM", "ffebbb", "a94060", "fc7593", "ed715f", "bb4948", "round"),
    "VillaSea": ("", "adede2", "1c6c78", "ff926b", "398098", "22557a", "hip"),
    "VillaRose": ("", "ffc7ac", "7e4053", "f87c72", "ae5d7b", "813b55", "mansard"),
    "Villa": ("", "ffdbb6", "197685", "48b8ae", "e7794c", "b74b43", "gable"),
    "Hotel": ("VỊNH BÔNG", "fff0c2", "155269", "25a99d", "259190", "1f697b", "hotel"),
}


def extrude(color, outline, z, depth):
    """Solid moulding, section on the building face."""
    count = len(outline)
    faces = [tuple(reversed(range(count))), tuple(range(count, 2 * count))]
    for i in range(count):
        j = (i + 1) % count
        faces.append((i, j, count + j, count + i))
    mesh(color, [(x, y, k) for k in (z - depth / 2, z + depth / 2) for x, y in outline], faces)


def fan(x, y, w, rise, k=10):
    return [(x + w * cos(pi * i / k), y + rise * sin(pi * i / k)) for i in range(k + 1)]


def flourish(x, y, z, c):
    with detail():
        box(SILL, (x, y - 0.12, z), (1.48, 0.31, 0.42), 0.045)
        box(LIMESTONE, (x, y - 0.03, z), (1.58, 0.11, 0.47))
        for i in range(6):
            dx = x - 0.61 + i * 0.246
            ell(LEAF if i % 2 else "48a779", (dx, y + 0.05, z), (0.24, 0.14 + 0.04 * cos(i), 0.19), 6, 3)
            ell(c if i % 2 else BLOOM[i % 4], (dx, y + 0.16, z + 0.085), (0.103, 0.096, 0.102), 6, 3)


def window(x, y, w, h, c, shutters=False, arch=False, flowers=False):
    """Window sill at y. Current origin is the surface of the plaster."""
    u = w / 2
    rise = 0.28 * w if arch else 0
    cut = h - rise
    box(INK, (x, y + cut / 2, 0.033), (w, cut, 0.085))
    box(GLASS, (x, y + cut / 2 - 0.07, 0.085), (w - 0.14, cut - 0.27, 0.04))
    if arch:
        extrude(IVORY, fan(x, y + cut, u + 0.12, rise + 0.12), 0.1, 0.2)
        extrude(SKY, fan(x, y + cut, u - 0.05, rise - 0.02), 0.2, 0.034)
        with detail():
            for s in (-1, 1):
                post(IVORY, (x, y + cut, 0.231), (x + s * 0.64 * u, y + cut + 0.73 * rise, 0.231), 0.036, n=5)
            box(LIMESTONE, (x, y + h + 0.024, 0.151), (0.26, 0.25, 0.23), 0.033)
    for s in (-1, 1):
        box(IVORY, (x + s * u, y + cut / 2, 0.099), (0.17, cut + 0.15, 0.19))
        if shutters:
            sw = min(0.41, 0.24 * w)
            sx = x + s * (u + 0.12 + sw / 2)
            box(c, (sx, y + cut / 2, 0.1), (sw, cut, 0.136))
            with detail():
                for j in range(5):
                    box(INK, (sx, y + cut * (j + 1) / 6, 0.17), (sw - 0.08, 0.048, 0.053))
                for j in (0.08, 0.92):
                    box(BRASS, (sx, y + cut * j, 0.17), (sw - 0.05, 0.063, 0.076))
    box(IVORY, (x, y + cut, 0.13), (w + 0.24, 0.17, 0.22))
    box(IVORY, (x, y + 0.045, 0.155), (w + 0.45, 0.18, 0.38))
    with detail():
        box(SKY, (x, y + cut * 0.71, 0.109), (w - 0.22, cut * 0.32, 0.018))
        box(LIMESTONE, (x, y + cut / 2, 0.14), (0.075, cut, 0.09))
        box(LIMESTONE, (x, y + cut * 0.654, 0.148), (w, 0.09, 0.094))
        if not arch:
            box(SILL, (x, y + cut + 0.16, 0.093), (w + 0.41, 0.12, 0.24))
        for sx in (-0.21, 0.21):
            box(
                "a2e2e1",
                (x + sx * w - 0.066, y + cut * 0.483, 0.116),
                (0.042, cut * 0.24, 0.024),
                0,
                (0, 0, -0.48),
            )
        if flowers:
            flourish(x, y + 0.061, 0.304, "fc5867")


def balcony(x, y, w, c):
    box(SILL, (x, y - 0.103, 0.44), (w, 0.23, 1.06), 0.046)
    box(IVORY, (x, y + 0.033, 0.46), (w + 0.11, 0.089, 1.09))
    for s in (-1, 1):
        end = x + s * (w / 2 - 0.1)
        box(c, (end, y + 0.568, 0.92), (0.13, 1.08, 0.13))
        box(c, (end, y + 1.11, 0.46), (0.113, 0.132, 0.967))
        with detail():
            ell(BRASS, (end, y + 1.275, 0.92), (0.103, 0.13, 0.103), 7, 4)
            box(SILL, (end, y - 0.406, 0.346), (0.23, 0.16, 0.785), 0, (-0.597, 0, 0))
    box(c, (x, y + 1.098, 0.92), (w, 0.15, 0.141))
    box(c, (x, y + 0.248, 0.92), (w - 0.11, 0.106, 0.08))
    with detail():
        box(BRASS, (x, y + 1.15, 0.92), (w + 0.036, 0.048, 0.16))
        n = ceil(w / 0.33)
        for i in range(1, n):
            xx = x + (w - 0.16) * (i / n - 0.5)
            post(c, (xx, y + 0.24, 0.92), (xx, y + 1.1, 0.92), 0.037, n=5)


def canopy(x, w, c, top=4.79, reach=1.257):
    """A curved canvas with continuous stripes and individually hemmed scallops."""
    n = 2 * round(w / 1.22) + 1
    sw = w / n
    for i in range(n):
        xx = x + (i - n // 2) * sw
        tone = IVORY if i % 2 else c
        verts = []
        for j in range(6):
            a = j * pi / 11
            dy = top + 0.56 * (cos(a) - 1)
            dz = 0.13 + reach * sin(a)
            verts.extend([(xx - sw * 0.5, dy, dz), (xx + sw * 0.5, dy, dz)])
        _, yt, zt = verts[-1]
        shell = verts + [(xx, yy - 0.026, zz) for xx, yy, zz in verts]
        skin = [(k, k + 2, k + 3, k + 1) for k in range(0, 10, 2)]
        lining = [(k + 1, k + 3, k + 2, k) for k in range(12, 22, 2)]
        ends = [(0, 1, 13, 12), (10, 22, 23, 11)]
        if i == 0:
            ends.extend((k, k + 12, k + 14, k + 2) for k in range(0, 10, 2))
        if i == n - 1:
            ends.extend((k, k + 2, k + 14, k + 12) for k in range(1, 11, 2))
        mesh(tone, shell, skin + lining + ends)
        section = [(xx - sw * 0.5, yt + 0.013)]
        section += [(xx - sw * 0.5 * cos(j * pi / 6), yt - 0.24 - 0.183 * sin(j * pi / 6)) for j in range(7)]
        section.append((xx + sw * 0.5, yt + 0.013))
        extrude(tone, section, zt, 0.047)
    with detail():
        for s in (-1, 1):
            post(
                BRASS,
                (x + s * (w * 0.5 - 0.07), top - 1.02, 0),
                (x + s * (w * 0.5 - 0.07), top - 0.541, zt - 0.07),
                0.052,
                n=6,
            )
        post(WOOD, (x - w / 2, yt - 0.1, zt - 0.065), (x + w / 2, yt - 0.1, zt - 0.065), 0.061, n=7)


def lamp(x, y, z, c):
    with detail():
        post(INK, (x, y + 0.43, z), (x, y + 0.43, z + 0.5), 0.051, n=6)
        lathe(
            c,
            (x, y, z + 0.418),
            [(0, -0.41), (0.188, -0.265), (0.234, 0.207), (0.264, 0.26), (0, 0.469)],
            6,
        )
        lathe(WARM, (x, y, z + 0.418), [(0.183, -0.238), (0.246, 0.2)], 6)
        ell(BRASS, (x, y - 0.412, z + 0.418), (0.079, 0.12, 0.079), 6, 4)


def door(x, c):
    # Recessed glass, brass pull, stone threshold and an arched fanlight.
    box(INK, (x, 1.87, -0.1), (1.94, 3.74, 0.2))
    box(c, (x, 1.685, 0.014), (1.75, 3.37, 0.081))
    box(GLASS, (x, 2.116, 0.064), (1.46, 2.13, 0.039))
    box(SKY, (x, 2.862, 0.096), (1.43, 0.58, 0.041))
    for s in (-1, 1):
        box(IVORY, (x + s * 0.94, 1.82, 0.096), (0.181, 3.62, 0.169))
    box(IVORY, (x, 3.4, 0.1), (1.94, 0.19, 0.182))
    box(SILL, (x, 0.079, 0.105), (2.09, 0.158, 0.366), 0.034)
    with detail():
        box(IVORY, (x, 2.12, 0.132), (0.066, 2.205, 0.072))
        box(IVORY, (x, 2.603, 0.135), (1.46, 0.071, 0.078))
        box(IVORY, (x, 1.156, 0.135), (1.51, 0.065, 0.078))
        box(BRASS, (x - 0.54, 1.76, 0.168), (0.107, 0.742, 0.186), 0.035)
        box(INK, (x, 0.635, 0.057), (1.45, 0.526, 0.064))
        box(c, (x, 0.635, 0.105), (1.34, 0.437, 0.064))
        extrude(SKY, fan(x, 3.5, 0.825, 0.354), 0.034, 0.061)
        for side in (-1, 1):
            post(IVORY, (x, 3.5, 0.087), (x + 0.52 * side, 3.769, 0.087), 0.032, n=6)


def souvenir(name, c, fabric, shirt="ffd486"):
    """Silhouette of each store's enamel crest, repeated in its shop window."""
    if name == "Cafe":
        ring(IVORY, (0.344, 0.049, 0), 0.17, 0.055, "z", 14, 5)
        lathe(
            IVORY,
            (0, 0, 0),
            [
                (0, -0.245),
                (0.157, -0.246),
                (0.296, -0.119),
                (0.374, 0.143),
                (0.364, 0.197),
                (0.312, 0.205),
                (0.26, 0.076),
            ],
            14,
        )
        post("522636", (0, 0.14, 0), (0, 0.183, 0), 0.321, n=14)
        lathe(BRASS, (0, 0, 0), [(0.11, -0.346), (0.421, -0.272), (0.458, -0.223)], 12)
        for d in (-1, 1):
            tube(
                "ffecb3",
                [(0.128 * d + 0.048 * sin(i * 1.06), 0.28 + i * 0.06, 0) for i in range(6)],
                0.032,
                5,
            )
    elif name == "Bakery":
        with transform(rot=(0, 0, -0.32)):
            ell("e07a2b", (0, 0, 0), (0.539, 0.322, 0.282), 12, 6)
            for a in (-0.273, 0, 0.273):
                ell(
                    "ffe18c",
                    (a, 0.1, 0.206 if a == 0 else 0.166),
                    (0.061, 0.19, 0.065),
                    7,
                    4,
                    (0, 0, -0.377),
                )
        post(IVORY, (0, -0.392, 0), (0, -0.344, 0), 0.41, 0.462, n=12)
    elif name == "Bistro":
        ell("54cbd9", (0, 0, 0), (0.492, 0.304, 0.166), 12, 6)
        extrude(BRASS, [(0.235, 0), (0.626, -0.299), (0.537, 0), (0.626, 0.296)], 0, 0.176)
        ell(INK, (-0.253, 0.056, 0.146), (0.068, 0.068, 0.064), 7, 4)
        ell(BRASS, (0.071, -0.041, 0.145), (0.156, 0.075, 0.041), 7, 4, (0, 0, -0.49))
        tube(
            IVORY,
            [(-0.127, -0.277, 0.033), (-0.038, -0.129, 0.17), (-0.038, 0.11, 0.17), (-0.125, 0.267, 0.039)],
            0.033,
            5,
        )
    elif name == "Boutique":
        silhouette = [
            (0.203, 0.324),
            (0.44, 0.249),
            (0.615, 0.042),
            (0.46, -0.071),
            (0.339, 0.011),
            (0.352, -0.387),
        ]
        extrude(shirt, silhouette + [(-x, y) for x, y in silhouette[::-1]], 0, 0.15)
        tube(
            IVORY,
            [(-0.215, 0.315, 0.098), (-0.089, 0.184, 0.098), (0.087, 0.184, 0.098), (0.215, 0.315, 0.098)],
            0.047,
            6,
        )
        box(fabric, (0, -0.231, 0.083), (0.701, 0.092, 0.051))
        for i in range(2):
            ell(c, (0, 0.049 - i * 0.131, 0.106), (0.042, 0.042, 0.034), 6, 3)
    elif name == "Gelato":
        post("f2ad52", (0, -0.576, 0), (0, 0.11, 0), 0.054, 0.301, n=10)
        post("ffe3a3", (0, 0.03, 0), (0, 0.14, 0), 0.309, 0.34, n=10)
        ell("91e7ca", (0, 0.191, 0), (0.368, 0.278, 0.346), 10, 5)
        ell("ffaaaf", (0, 0.436, 0), (0.257, 0.224, 0.212), 10, 5)
        ell("e64b49", (0.092, 0.641, 0), (0.106, 0.111, 0.097), 8, 4)
    else:
        for s in (-1, 1):
            ell(IVORY, (s * 0.173, 0.056, 0), (0.132, 0.176, 0.093), 7, 4, (0, 0, -0.583 * s))
            ell(IVORY, (s * 0.343, -0.11, 0.017), (0.098, 0.128, 0.085), 7, 4, (0, 0, -0.94 * s))
        ell(IVORY, (0, -0.234, 0), (0.255, 0.167, 0.127), 9, 4)


def display_case(name, x, c, fabric):
    # Window box backed by a staggered pair of shelves and a pendant lamp.
    box("703e38", (x, 1.985, -1.246), (2.932, 3.286, 0.09))
    box("d68d5d", (x, 2.391, -1.193), (2.713, 2.184, 0.035))
    box(WOOD, (x, 1.22, -0.526), (2.819, 0.338, 1.031))
    box(BRASS, (x, 1.37, -0.55), (2.864, 0.11, 1.19))
    with detail():
        for i in (-1, 0, 1):
            color = [fabric, BRASS, LEAF][i + 1]
            xx = x + 0.816 * i
            if name == "Boutique":
                post(BRASS, (xx, 1.39, -0.46), (xx, 2.42, -0.46), 0.055, n=6)
                with transform((xx, 1.962, -0.468), scale=(0.641, 0.881, 0.742)):
                    souvenir(name, c, color, ("fff492", "99e8cb", "ffa1cb")[i])
            elif name == "Hotel":
                lathe(
                    "ce6351",
                    (xx, 1.415, -0.46),
                    [(0.177, 0), (0.22, 0.271), (0.24, 0.324), (0.239, 0.392)],
                    8,
                )
                for leaf in range(5):
                    a = pi * leaf * 0.4
                    with transform((xx, 1.823, -0.46), (0, a, 0)):
                        ell(
                            LEAF if leaf % 2 else "65ad65",
                            (0.168, 0.223, 0),
                            (0.112, 0.37, 0.097),
                            6,
                            3,
                            (0, 0, -0.587 - 0.142 * i),
                        )
            else:
                with transform(
                    (xx, 1.81 - 0.052 * i, -0.395 + 0.046 * i),
                    rot=(0, i * 0.31, 0),
                    scale=(0.67, 0.713 - 0.102 * i, 0.641),
                ):
                    souvenir(name, c, color, ("fff492", "99e8cb", "ffa1cb")[i])
        box(SILL, (x, 2.498, -0.93), (2.76, 0.131, 0.572))
        for i in range(6):
            xx = x - 0.989 + 0.396 * i
            lathe(
                [fabric, IVORY, BRASS, c][i % 4],
                (xx, 2.563, -0.887),
                [(0.108, 0), (0.107, 0.31), (0.065, 0.35), (0.058, 0.47), (0, 0.48)],
                6,
            )
        post(WOOD, (x, 3.916, -0.384), (x, 3.417, -0.384), 0.04, n=6)
        post(c, (x, 3.141, -0.384), (x, 3.529, -0.384), 0.307, 0.096, n=10)
        ell(WARM, (x, 3.124, -0.384), (0.164, 0.151, 0.138), 8, 4)
    box(c, (x, 0.554, 0.044), (2.901, 1.074, 0.155))
    box(SILL, (x, 1.109, 0.081), (2.97, 0.139, 0.23))
    box(c, (x, 3.517, 0.08), (2.946, 0.102, 0.134))
    for s in (-1, 1):
        box(c, (x + s * 1.417, 2.153, 0.053), (0.16, 3.991, 0.143))
        with detail():
            box(LIMESTONE, (x + s * 0.639, 0.63, 0.141), (1.17, 0.585, 0.077))
            box(c, (x + s * 0.639, 0.63, 0.188), (1.075, 0.482, 0.052))
            box(c, (x + s * 0.964, 2.37, 0.036), (0.061, 2.43, 0.096))
            box(SKY, (x + s * 0.713, 3.711, 0.022), (1.28, 0.251, 0.055))


def storefront(name, text, c, fabric):
    # A real opening in the shell leaves space for the window displays.
    for s in (-1, 1):
        box(WOOD, (s * 0.978, 1.964, -0.661), (0.147, 3.929, 1.323))
        x = s * 3.966
        box(c, (x, 2.117, -0.547), (0.482, 4.232, 1.294))
        box(IVORY, (x, 2.045, 0.094), (0.297, 3.94, 0.112))
        box(SILL, (x, 0.465, 0.112), (0.529, 0.93, 0.19), 0.047)
        box(LIMESTONE, (x, 3.904, 0.132), (0.571, 0.34, 0.268), 0.035)
        lamp(x, 2.82, 0.164, c)
        display_case(name, s * 2.402, c, fabric)
    door(0, c)
    box(c, (0, 4.525, 0.04), (8.41, 1.232, 0.159))
    canopy(0, 7.691, fabric, 4.37)
    box(BRASS, (0, 4.774, 0.153), (6.843, 1.199, 0.283), 0.103)
    box(c, (0, 4.768, 0.266), (6.718, 1.093, 0.17), 0.068)
    with detail():
        for s in (-1, 1):
            for i in (-1, 1):
                ell(BRASS, (s * 3.118, 4.781 + 0.32 * i, 0.37), (0.069, 0.072, 0.042), 6, 3)
        for j in range(19):
            xbulb = (j - 9) * 0.42
            ell(WARM, (xbulb, 4.03, 1.29), (0.064, 0.09, 0.064), 6, 4)
        label("fff8c1", text, (0.753, 4.761, 0.375), 0.60 if name == "Hotel" else 0.687)
    post(IVORY, (-2.415, 5.038, 0.309), (-2.415, 5.038, 0.482), 0.91, n=22)
    post(c, (-2.415, 5.038, 0.413), (-2.415, 5.038, 0.522), 0.818, n=22)
    ring(BRASS, (-2.415, 5.038, 0.488), 0.838, 0.048, "z", 24, 5)
    with transform((-2.415, 5.029, 0.793), scale=(1.078, 1.078, 1.078)):
        souvenir(name, c, fabric)


def body(name, text, plaster, c, fabric, width, depth, floors):
    x, z = width / 2, depth / 2
    base = 5.52
    height = base + floors * 3.469
    # The two street-facing display niches are 1.2m deep.
    box(plaster, (0, height / 2, -0.673), (width, height, depth - 1.346))
    box(plaster, (0, (height + 3.9) * 0.5, z - 0.673), (width, height - 3.9, 1.346))
    for s in (-1, 1):
        edge = (x + 3.902) * 0.5
        box(plaster, (s * edge, 2.083, z - 0.679), (x - 3.902, 4.164, 1.358))
    for y, w, h, shade in [
        (0.275, 0.09, 0.55, SILL),
        (0.567, 0.136, 0.134, LIMESTONE),
        (4.232, 0.138, 0.21, c),
        (5.29, 0.119, 0.288, SILL),
        (5.509, 0.223, 0.2, IVORY),
    ]:
        if y < 4:
            box(shade, (0, y, -0.721), (width + w, h, depth - 1.44 + w))
            for s in (-1, 1):
                box(shade, (s * (x + 4) * 0.5, y, z - 0.716), (x - 4 + w, h, 1.446 + w))
        else:
            box(shade, (0, y, 0), (width + w, h, depth + w))
    for side in (-1, 1):
        for end in (-1, 1):
            box(LIMESTONE, (side * (x - 0.093), height * 0.5, end * (z - 0.087)), (0.269, height, 0.283))
            with detail():
                for i in range(7):
                    box(
                        IVORY,
                        (side * (x - 0.106), 0.499 + i * 0.608, end * (z - 0.092)),
                        (0.41, 0.356, 0.336),
                    )
    with transform((0, 0, z)):
        if name == "Villa":
            box(plaster, (0, 2.05, -0.69), (8.311, 4.1, 1.38))
            door(0, c)
            for side in (-1, 1):
                window(side * 2.518, 0.799, 1.481, 2.451, c, True, True, True)
            canopy(0, 3.023, fabric, 4.36, 1.013)
            lamp(-1.198, 2.752, 0, c)
        else:
            storefront(name, text, c, fabric)
            if name == "Hotel":
                for side in (-1, 1):
                    window(side * 6.203, 0.692, 2.166, 3.06, c, False, True, True)
                    box(c, (side * 4.651, 2.014, 0.07), (0.423, 4.04, 0.217))
    # All sides get windows, returning cornices and additional shutters.
    for face in range(4):
        span, offset = (width, z) if face % 2 == 0 else (depth, x)
        count = round(span / 3.37)
        if face == 0 and name in ("Bistro", "Boutique", "Gelato"):
            count = 2
        with transform(
            (offset * sin(face * pi * 0.5), 0, offset * cos(face * pi * 0.5)), (0, face * pi * 0.5, 0)
        ):
            if face:
                for j in range(count):
                    xx = (j - (count - 1) / 2) * span / count
                    window(xx, 0.932, 1.456, 2.727, c, face == 2, True, False)
                box(c, (0, 4.707, 0.043), (span - 0.481, 0.716, 0.123))
                with detail():
                    box(BRASS, (0, 4.714, 0.124), (span - 0.861, 0.073, 0.035))
                    for side in (-1, 1):
                        box(
                            IVORY,
                            (side * (span * 0.5 - 0.672), 4.714, 0.16),
                            (0.193, 0.193, 0.107),
                            0,
                            (0, 0, pi * 0.25),
                        )
                    # End drains follow the wall line clear of the shutters.
                    if face != 2:
                        sx = span / 2 - 0.303
                        tube(
                            c,
                            [
                                (sx, 0.21, 0.238),
                                (sx, 0.629, 0.142),
                                (sx, 4.04, 0.142),
                                (sx, 4.426, 0.241),
                                (sx, 5.772, 0.241),
                                (sx, 6.172, 0.138),
                                (sx, height - 0.587, 0.138),
                                (sx, height - 0.198, 0.323),
                            ],
                            0.064,
                            6,
                        )
                        for y in (0.87, 3.77, 6.452, height - 0.786):
                            post(BRASS, (sx, y, 0.138), (sx, y + 0.083, 0.138), 0.092, n=7)
            for i in range(floors):
                bottom = base + i * 3.469
                if i > 0:
                    box(IVORY, (0, bottom, 0.091), (span + 0.24, 0.13, 0.227))
                for j in range(count):
                    xx = (j - (count - 1) / 2) * span / count
                    tall = (
                        not face
                        and name in ("Hotel", "Boutique", "Cafe", "Villa")
                        and (j % 2 == 0 or count == 2)
                    )
                    h = 2.58 if tall else 2.132
                    arched = (name in ("Bistro", "Bakery", "Hotel", "Gelato") and face == 0) or (
                        face != 0 and i == 1
                    )
                    window(
                        xx,
                        bottom + 2.947 - h,
                        min(span / count * 0.489, 1.819),
                        h,
                        c,
                        shutters=(face == 0 or face == 2) and not tall,
                        arch=arched,
                        flowers=(not tall and face != 2 and (face == 0 or j == 0)),
                    )
                    if tall:
                        balcony(xx, bottom + 0.247, span / count * 0.75, c)
                        if name == "Boutique" or name == "Villa":
                            flourish(xx, bottom + 1.359, 0.99, canvas if face else "f65b69")
    return height


def hip(w, d, h, shade, ridge, rim):
    # Eaves flare out slightly before the shorter ridge.
    topw = max(0.46, w - 2 * rim)
    topd = max(0.46, d - 2 * rim)
    layers = []
    for k, dy in ((0, 0), (0.21, h * 0.134), (0.875, h * 0.786), (1, h)):
        a = (w + (topw - w) * k) * 0.5
        b = (d + (topd - d) * k) * 0.5
        layers.append([(-a, dy, b), (a, dy, b), (a, dy, -b), (-a, dy, -b)])
    mesh(
        shade,
        [p for layer in layers for p in layer],
        [(3, 2, 1, 0), (12, 13, 14, 15)]
        + [(i + j, i + (j + 1) % 4, i + 4 + (j + 1) % 4, i + 4 + j) for i in (0, 4, 8) for j in range(4)],
    )
    box(ridge, (0, h + 0.041, 0), (topw + 0.197, 0.17, topd + 0.19), 0.068)
    for i in range(4):
        tube(ridge, [p[i] for p in layers], 0.11, 6)
    with detail():
        for i in range(4):
            edge = (i + 1) % 4
            count = round((w if i % 2 == 0 else d) / 0.669)
            for j in range(1, count):
                a = j / count
                tube(
                    ridge,
                    [tuple(x * (1 - a) + y * a for x, y in zip(p[i], p[edge])) for p in layers],
                    0.041,
                    5,
                )


def gable(half, deep, h, wall, roof, shade):
    extrude(wall, [(-half, 0), (half, 0), (0, h)], 0, deep)
    box(shade, (0, h + 0.063, 0), (0.305, 0.318, deep + 0.88), 0.081)
    beta = atan2(h, half)
    length = hypot(half, h)
    for side in (-1, 1):
        box(
            roof,
            (side * (half * 0.5 + 0.11 * cos(beta)), h * 0.5 - 0.11 * sin(beta), 0),
            (length + 0.457, 0.217, deep + 0.744),
            0.062,
            (0, 0, -beta * side),
        )
        for s in (-1, 1):
            box(
                IVORY,
                (
                    side * (half * 0.5 + 0.11 * cos(beta)),
                    h * 0.5 - 0.11 * sin(beta),
                    s * (deep / 2 + 0.349),
                ),
                (length + 0.533, 0.271, 0.161),
                0.056,
                (0, 0, -beta * side),
            )
        with detail():
            for i in range(9):
                t = (i + 0.64) / 9
                xx = side * (half * t + 0.086 * sin(beta))
                yy = h * (1 - t) + 0.092 * cos(beta)
                post(shade, (xx, yy, -deep / 2 - 0.292), (xx, yy, deep / 2 + 0.292), 0.058, n=6)


def porthole(x, y, z, r, c):
    post(IVORY, (x, y, z - 0.04), (x, y, z + 0.098), r, n=16)
    post(c, (x, y, z + 0.085), (x, y, z + 0.167), r * 0.801, n=16)
    post(SKY, (x, y, z + 0.136), (x, y, z + 0.193), r * 0.654, n=16)
    with detail():
        for side in (-1, 1):
            box(IVORY, (x, y, z + 0.251), (r * 1.382, 0.073, 0.093), 0, (0, 0, pi * 0.25 * side))
        ring(BRASS, (x, y, z + 0.155), r * 0.739, 0.034, "z", 16, 5)


def roofline(style, plaster, c, canvas, roof, shade, w, d):
    box(shade, (0, -0.148, 0), (w + 0.272, 0.313, d + 0.297))
    box(IVORY, (0, 0.086, 0), (w + 0.694, 0.227, d + 0.694), 0.069)
    box(shade, (0, 0.235, 0), (w + 0.756, 0.148, d + 0.756))
    if style == "gable":
        gable(w * 0.5, d, 3.024, plaster, roof, shade)
        for side in (-1, 1):
            with transform((0, 0, side * d * 0.5), (0, 0 if side > 0 else pi, 0)):
                porthole(0, 1.286, 0, 0.834, c)
                for s in (-1, 1):
                    box(IVORY, (s * 1.436, 0.834, 0.14), (0.203, 1.144, 0.264), 0.036)
        with detail():
            box(SILL, (0, 0.427, d * 0.5 + 0.08), (8.568, 0.125, 0.136))
    elif style == "round":
        # A fan of glazed ceramic tiles around a gelato-inspired crown.
        hip(w + 0.683, d + 0.676, 1.622, roof, shade, 1.536)
        z = d * 0.5 + 0.18
        extrude(plaster, fan(0, 0, 2.169, 2.221, 20), z, 0.452)
        tube(IVORY, [(x, y, z + 0.237) for x, y in fan(0, 0, 2.19, 2.222, 20)], 0.148, 7)
        porthole(0, 1.052, z + 0.225, 0.755, c)
        ell(BRASS, (0, 2.444, z), (0.298, 0.36, 0.298), 8, 5)
        for s in (-1, 1):
            ell(IVORY, (s * 3.911, 0.563, z), (0.277, 0.343, 0.277), 8, 5)
    elif style == "parapet":
        # Stepped coastal parapet with returns and a curved shell ornament.
        hip(w + 0.77, d + 0.752, 1.275, roof, shade, 2.74)
        for s in (-1, 1):
            with transform((0, 0, s * (d * 0.5 + 0.176)), (0, 0 if s > 0 else pi, 0)):
                for j, (a, h) in enumerate(((w + 0.25, 0.693), (5.611, 1.126), (3.536, 1.629))):
                    box(plaster, (0, h / 2, 0.036 * j), (a, h, 0.474))
                    box(IVORY, (0, h, 0.036 * j), (a + 0.172, 0.177, 0.547), 0.042)
                with detail():
                    for j in range(-3, 4):
                        angle = j * 0.296
                        ell(
                            BRASS,
                            (0.585 * sin(angle), 0.356 + 0.585 * cos(angle), 0.34),
                            (0.146, 0.54, 0.112),
                            7,
                            4,
                            (0, 0, -angle),
                        )
                    ell(IVORY, (0, 0.542, 0.458), (0.264, 0.251, 0.176), 7, 4)
    else:
        h = 2.917 if style == "mansard" else 2.354
        hip(w + 0.866, d + 0.831, h, roof, shade, 1.533 if style == "mansard" else 2.512)
        for side in (-1, 1):
            for x in [-5.82, 5.82] if style == "hotel" else [-1.893, 1.893]:
                with transform((x, 0.154, side * (d / 2 - 0.562)), (0, 0 if side > 0 else pi, 0)):
                    box(plaster, (0, 0.613, -0.012), (1.693, 1.225, 1.823))
                    with transform((0, 1.204, 0)):
                        gable(0.846, 0.908 * 2, 0.676, plaster, roof, shade)
                    with transform((0, 0, 0.904)):
                        window(0, 0.056, 0.954, 0.966, c)
    with detail():
        # Shadowed eave brackets sit under the cornice on both long faces.
        for s in (-1, 1):
            n = int(w / 0.788)
            for j in range(n):
                box(
                    LIMESTONE,
                    ((j - (n - 1) * 0.5) * w / n, -0.274, s * (d * 0.5 + 0.082)),
                    (0.211, 0.311, 0.368),
                )
    if style != "hotel":
        sx = 2.716 if style in ("hip", "round") else -2.633
        with transform((sx, 0.203, -1.595)):
            box(plaster, (0, 1.22, 0), (0.879, 2.512, 0.771))
            box(IVORY, (0, 2.447, 0), (1.063, 0.272, 0.968), 0.068)
            for s in (-1, 1):
                post(shade, (s * 0.252, 2.546, 0), (s * 0.252, 2.947, 0), 0.171, 0.227, n=8)
                post(INK, (s * 0.252, 2.944, 0), (s * 0.252, 2.978, 0), 0.152, n=8)
    else:
        # Lantern and lookout above the roof of the resort.
        post(plaster, (0, 1.428, 0), (0, 4.583, 0), 2.367, 2.105, n=8)
        post(c, (0, 2.79, 0), (0, 4.556, 0), 2.251, 2.21, n=8)
        with detail():
            for j in range(8):
                a = tau * (j + 0.5) / 8
                with transform((2.077 * sin(a), 2.916, 2.077 * cos(a)), (0, a, 0)):
                    box(GLASS, (0, 0.709, 0.015), (1.44, 1.365, 0.054))
                    box(SKY, (0, 0.909, 0.059), (1.398, 0.444, 0.068))
                    box(IVORY, (0, 0.694, 0.098), (0.076, 1.484, 0.085))
        for j in range(8):
            angle = 2 * pi * j / 8
            post(
                IVORY,
                (2.227 * sin(angle), 2.66, 2.227 * cos(angle)),
                (2.164 * sin(angle), 4.675, 2.164 * cos(angle)),
                0.117,
                n=6,
            )
        lathe(
            roof,
            (0, 4.499, 0),
            [(2.691, 0), (2.692, 0.189), (1.948, 0.422), (1.481, 0.724), (0.271, 2.171), (0, 2.536)],
            8,
        )
        post(BRASS, (0, 6.7, 0), (0, 8.529, 0), 0.089, 0.048, n=8)
        ell(BRASS, (0, 6.967, 0), (0.211, 0.198, 0.211), 8, 5)
        extrude("f76c55", [(0, 7.669), (1.642, 7.968), (0, 8.37)], 0, 0.068)


def build():
    for name, scheme in HOUSES.items():
        text, plaster, joinery, canvas, roof, shade, style = scheme
        asset(name)
        width, depth, floors = (17, 10, 2) if name == "Hotel" else (8.6, 7, 1)
        height = body(
            "Villa" if name.startswith("Villa") else name,
            text,
            plaster,
            joinery,
            canvas,
            width,
            depth,
            floors,
        )
        with transform((0, height, 0)):
            roofline(style, plaster, joinery, canvas, roof, shade, width, depth)
