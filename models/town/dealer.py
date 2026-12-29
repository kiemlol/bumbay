"""Streamline Moderne garage and the turntable hall of Vịnh Bông."""

import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from kit import _surface
from shops import extrude

navy = "1e344b"
blue = "16485a"
teal = "077b88"
mint = "3ed5c0"
ivory = "fff0cf"
red = "ef5540"
wine = "a22c33"
gold = "ffbd4c"
lit = "fff8c1"
sun = "fff197"
tyre = "1c2030"
silver = "aec6d6"
sides = (-1, 1)


def crest():
    for s in sides:
        for i in range(3):
            y = 0.27 - i * 0.28
            extrude(
                gold,
                [
                    (s * 0.53, y - 0.06),
                    (s * (1.98 - i * 0.37), y + 0.31),
                    (s * (1.79 - i * 0.37), y + 0.03),
                    (s * 0.57, y - 0.28),
                ],
                0,
                0.12,
            )
    for r, d, c in [
        (0.83, 0.08, navy),
        (0.764, 0.14, gold),
        (0.704, 0.186, teal),
        (0.568, 0.242, tyre),
        (0.35, 0.284, silver),
        (0.295, 0.32, navy),
    ]:
        post(c, (0, 0, -0.126), (0, 0, d), r, n=36)
    ring(lit, (0, 0, 0.198), 0.65, 0.029, "z", 36)
    with detail():
        for i in range(24):
            with transform(rot=(0, 0, i * tau / 24)):
                box("303345", (0, 0.476, 0.25), (0.068, 0.13, 0.03), 0.012, (0, 0, 0.3))
        for i in range(5):
            with transform(rot=(0, 0, i * tau / 5)):
                box(ivory, (0, 0.18, 0.335), (0.084, 0.26, 0.068), 0.018, (0, 0, 0.19))
        post(red, (0, 0, 0.26), (0, 0, 0.396), 0.125, n=14)
        ring(gold, (0, 0, 0.386), 0.11, 0.026, "z", 16)


def miniature(offroad):
    shade = "ff762c" if offroad else "07ceb9"
    # Window maquettes face the centre doors. Each skin follows a series
    # of changing cross-sections over the two arches.
    rows = [
        (-1.09, 0.198, 0.515, 0.365),
        (-0.87, 0.159, 0.551, 0.52),
        (-0.52, 0.154, 0.576, 0.504),
        (-0.26, 0.168, 0.498, 0.46),
        (0.19, 0.172, 0.473, 0.451),
        (0.59, 0.163, 0.596, 0.49),
        (0.91, 0.159, 0.578, 0.504),
        (1.119, 0.206, 0.424, 0.409),
    ]
    _surface(
        shade,
        [
            [
                (
                    x,
                    (lo + hi) / 2 + (hi - lo) * copysign(abs(cos(i * pi / 8)) ** 0.56, cos(i * pi / 8)) / 2,
                    w * copysign(abs(sin(i * pi / 8)) ** 0.55, sin(i * pi / 8)),
                )
                for i in range(16)
            ]
            for x, lo, hi, w in rows
        ],
        caps=True,
    )
    box(navy, (0, 0.476, 0), (0.72, 0.056, 0.75), 0.025)
    for s in sides:
        x = 0.697 * s
        for d in sides:
            z = 0.514 * d
            post(tyre, (x, 0.228, 0.301 * d), (x, 0.228, z), 0.233, n=16)
            post(silver, (x, 0.228, z), (x, 0.228, z + 0.024 * d), 0.147, n=16)
            post(teal, (x, 0.228, z), (x, 0.228, z + 0.04 * d), 0.09, n=12)
            post(gold, (x, 0.228, z), (x, 0.228, z + 0.054 * d), 0.045, n=10)
            if offroad:
                tube(
                    navy,
                    [(x + 0.268 * cos(i * pi / 10), 0.225 + 0.268 * sin(i * pi / 10), z) for i in range(11)],
                    0.034,
                    6,
                )
        box("7a3829", (-0.243, 0.57, s * 0.169), (0.177, 0.31, 0.266), 0.063, (0, 0, 0.22))
        post(ivory, (0.39, 0.452, 0.424 * s), (0.192, 0.755, 0.36 * s), 0.026)
        post(lit, (0.843, 0.41, 0.316 * s), (1.114, 0.415, 0.315 * s), 0.096)
        box(red, (-1.087, 0.394, 0.282 * s), (0.04, 0.101, 0.121), 0.02)
        if offroad:
            post(navy, (-0.481, 0.48, 0.398 * s), (-0.502, 0.89, 0.38 * s), 0.033)
    if offroad:
        post(navy, (-0.502, 0.89, -0.381), (-0.502, 0.89, 0.381), 0.033)
    post(ivory, (0.192, 0.755, -0.36), (0.192, 0.755, 0.36), 0.026)
    box(silver, (1.094, 0.202, 0), (0.113, 0.079, 0.898), 0.03)
    box(tyre, (1.115, 0.334, 0), (0.054, 0.146, 0.364), 0.021)


def facade():
    asset("Garage")
    box(ivory, (0, 3.68, -0.66), (8.46, 7.36, 5.62), 0.204)
    box(navy, (0, 2.03, 2.19), (8.48, 4.06, 0.24), 0.069)
    for y, c, w, d, h in [
        (0.23, navy, 8.57, 7.04, 0.459),
        (0.49, teal, 8.56, 7, 0.13),
        (3.98, teal, 8.61, 7.11, 0.33),
        (4.17, navy, 8.76, 7.39, 0.17),
        (4.29, sun, 8.77, 7.4, 0.046),
        (4.44, red, 8.89, 7.58, 0.254),
        (5.96, red, 8.61, 7.28, 0.29),
        (6.14, ivory, 8.7, 7.35, 0.15),
        (7.31, teal, 8.67, 7.21, 0.22),
        (7.465, gold, 8.71, 7.25, 0.088),
        (7.603, navy, 8.74, 7.3, 0.181),
    ]:
        box(c, (0, y, 0), (w, h, d), min(0.08, h / 3))
    box(blue, (0, 5.17, 0), (8.55, 1.46, 7.07), 0.11)
    box(teal, (0, 6.742, 0), (8.43, 1.09, 7), 0.081)
    # Vertical fins and bronze lintels wrap three elevations.
    for i in (-1, 0, 1):
        with transform((i * 4.197, 0, 0 if i else -3.51), (0, pi * i / 2 if i else pi, 0)):
            for x in (-2.21, 0, 2.21):
                box(blue, (x, 2.494, 0.038), (1.994, 2.309, 0.152), 0.071)
                box("3a7893", (x, 2.494, 0.129), (1.806, 2.124, 0.073), 0.025)
                with detail():
                    for y in (1.39, 2.97, 3.54):
                        box(gold, (x, y, 0.211), (1.951, 0.057, 0.061), 0.011)
                    for pos in (-0.41, 0.41):
                        box(navy, (x + pos, 2.51, 0.211), (0.071, 2.136, 0.083), 0.015)
                    box(silver, (x, 1.274, 0.19), (2.138, 0.172, 0.27), 0.045)
            for x in range(-3, 4):
                box("345879", (x, 6.743, 0.069), (0.913, 0.794, 0.13), 0.052)
            with detail():
                for y in (4.804, 5.089, 5.375):
                    box(mint, (0, y, 0.132), (6.937, 0.085, 0.082), 0.024)
    for x in range(-4, 5):
        box("70c2d3", (x * 0.907, 6.757, 3.532), (0.817, 0.779, 0.119), 0.044)
    for s in sides:
        for a in (1.19, 4.035):
            x = s * a
            box(ivory, (x, 2.07, 2.834), (0.395, 4.14, 1.48), 0.108)
            box(red, (x, 2.101, 3.582), (0.28, 3.829, 0.162), 0.07)
            for y in (0.55, 3.5):
                box(gold, (x, y, 3.601), (0.394, 0.117, 0.217), 0.038)
            box(lit, (x, 2.043, 3.675), (0.073, 2.593, 0.047), 0.021)
        x = s * 2.603
        box(teal, (x, 2.207, 2.336), (2.519, 3.33, 0.15))
        box(blue, (x, 1.016, 2.968), (2.505, 0.939, 1.165), 0.116)
        box(gold, (x, 1.482, 2.968), (2.518, 0.103, 1.196), 0.037)
        box(mint, (x, 0.82, 3.567), (2.379, 0.098, 0.049), 0.012)
        with detail():
            for i in range(10):
                for j in range(2):
                    box(
                        ivory if (i + j) % 2 else navy,
                        (x + (i - 4.5) * 0.251, 3.291 + 0.25 * j, 2.428),
                        (0.251, 0.251, 0.033),
                    )
            with transform((x, 1.543, 2.968), (0, pi if s > 0 else 0, 0)):
                miniature(s > 0)
            label(ivory, "SAFARI" if s > 0 else "ROADSTER", (x, 1.133, 3.575), 0.243, 0.044)
            for k in (-1, 0, 1):
                post(navy, (x + k * 0.704, 3.83, 3.244), (x + k * 0.704, 3.638, 3.244), 0.121, 0.174)
                post(sun, (x + k * 0.704, 3.61, 3.244), (x + k * 0.704, 3.649, 3.244), 0.132)
        # Twin glazed centre leaves with kick plates and tubular handles.
        x = 0.517 * s
        box(navy, (x, 1.89, 2.924), (1.033, 3.78, 0.232), 0.042)
        box("3a7893", (x, 2.13, 3.051), (0.883, 2.694, 0.079), 0.023)
        box(teal, (x, 0.51, 3.046), (0.928, 0.487, 0.117), 0.029)
        with detail():
            for y in (0.209, 0.772, 2.878, 3.489):
                box(gold, (x, y, 3.109), (0.998, 0.056, 0.06), 0.016)
            tube(
                gold,
                [
                    (0.156 * s, 1.39, 3.074),
                    (0.156 * s, 1.39, 3.256),
                    (0.156 * s, 2.064, 3.256),
                    (0.156 * s, 2.064, 3.074),
                ],
                0.041,
            )
        for j in range(3):
            box(
                ivory,
                (s * (3.061 + j * 0.319), 5.195, 3.611),
                (0.152, 0.786, 0.174),
                0.035,
                (0, 0, -0.337 * s),
            )
        with detail():
            for j in range(7):
                ell(sun, (s * (0.302 + j * 0.562), 4.119, 3.751), (0.067, 0.062, 0.077), 8, 5)
        box(blue, (s * 2.924, 7.922, -0.8), (1.988, 0.534, 2.67), 0.114)
        for j in range(6):
            box(silver, (s * 2.924, 8.207, -1.76 + j * 0.363), (1.723, 0.049, 0.169), 0.018)
    box("d3bd98", (0, 0.061, 3.43), (2.448, 0.121, 1.071), 0.047)
    box(red, (0, 0.135, 3.552), (1.727, 0.034, 1.05), 0.012)
    for c, w, h, d, z in [
        (wine, 5.746, 1.648, 0.278, 3.688),
        (gold, 5.681, 1.59, 0.198, 3.844),
        (navy, 5.515, 1.449, 0.142, 3.974),
    ]:
        box(c, (0, 5.184, z), (w, h, d), 0.069)
    label(red, "GARA Ô TÔ", (0, 5.165, 4.07), 0.748, 0.126)
    label(lit, "GARA Ô TÔ", (0, 5.214, 4.136), 0.748, 0.074)
    with transform((0, 7.18, 3.668), scale=(1.58, 1.58, 1.58)):
        crest()


def gallery():
    asset("Salon")
    box("427088", (0, -0.298, 0), (17, 0.143, 15))
    for i in range(-8, 9):
        for j in range(-5, 6):
            box("87adbc" if (i + j) % 2 else "97bcc7", (i, -0.237, j), (0.994, 0.054, 0.994), 0.012)
    lathe(
        navy,
        zero,
        [
            (0, -0.2),
            (2.083, -0.2),
            (2.082, -0.133),
            (2.045, -0.062),
            (1.991, -0.034),
            (1.945, -0.017),
            (0, -0.017),
        ],
        80,
    )
    ring(mint, (0, -0.119, 0), 2.081, 0.024, n=80)
    lathe("ecf4ea", zero, [(0, -0.036), (1.949, -0.036), (1.938, -0.005), (0, -0.005)], 80)
    ring("83cad0", (0, -0.005, 0), 1.811, 0.012, n=80)
    ring(gold, (0, -0.005, 0), 1.89, 0.018, n=80)
    for j in range(48):
        with transform(rot=(0, j * tau / 48, 0)):
            box(ivory, (0, -0.167, 2.086), (0.113, 0.024, 0.007))
    box(blue, (0, 2.36, -4.271), (17, 5.281, 0.217))
    for i in range(-20, 21):
        box("286679", (i * 0.39, 2.25, -4.101), (0.381, 5, 0.06), 0.017)
    for y, h, c in [
        (0.145, 0.693, navy),
        (0.534, 0.092, mint),
        (1.391, 0.12, red),
        (1.52, 0.086, ivory),
        (2.914, 0.132, mint),
        (3.2, 0.348, navy),
    ]:
        box(c, (0, y, -4.01), (16, h, 0.146), 0.023)
    for i in range(-30, 31):
        for j in (0, 1):
            box(navy if (i + j) % 2 else ivory, (i * 0.26, 1.714 + j * 0.26, -4.028), (0.26, 0.26, 0.093))
    with transform((0, 1.403, -3.798), scale=(0.744, 0.744, 0.744)):
        crest()
    for s in sides:
        for k in range(3):
            with transform((s * (2.7 + k * 2.847), 0, -3.78), (0, -s * 0.145, 0)):
                box(navy, (0, 1.452, 0), (0.253, 3.42, 0.366), 0.049)
                box("befffb", (0, 1.419, 0.194), (0.103, 3.095, 0.043), 0.019)
                tube(
                    navy, [(0, 2.993, 0.064), (0, 3.362, 0.313), (0, 3.441, 1.009), (0, 3.441, 6.721)], 0.141
                )
                post(lit, (0, 3.312, 0.85), (0, 3.312, 5.809), 0.059)
        for k in range(2):
            x = s * (2.12 + k * 2.01)
            box(wine, (x, 0.237, -3.383), (0.791, 0.914, 0.684), 0.04)
            box(navy, (x, 0.681, -3.383), (0.838, 0.091, 0.724), 0.021)
            for j in range(4):
                box(red, (x, -0.069 + j * 0.201, -3.026), (0.73, 0.176, 0.049), 0.01)
                box(ivory, (x, 0.005 + j * 0.201, -2.994), (0.537, 0.024, 0.023), 0.009)
            for j in range(3):
                lathe(
                    tyre,
                    (x + s * 0.899, -0.201 + j * 0.239, -3.271),
                    [
                        (0.207, 0),
                        (0.336, 0.006),
                        (0.369, 0.042),
                        (0.37, 0.18),
                        (0.338, 0.228),
                        (0.207, 0.229),
                    ],
                    24,
                )
                ring("3a4353", (x + s * 0.899, -0.086 + j * 0.239, -3.271), 0.368, 0.008, n=24)


def export():
    import pack, json, struct, gzip
    from pathlib import Path

    bpy.ops.wm.read_factory_settings(use_empty=True)
    facade()
    gallery()

    # Repack only these two prototypes so neighbouring shops and minigame
    # entrances keep their byte-identical geometry across Blender versions.
    def unpack(path):
        data = gzip.decompress(path.read_bytes())
        base = 4 + struct.unpack_from("<I", data)[0]
        header = json.loads(data[4:base])
        offsets = [v[2] for v in header.values()] + [len(data) - base]
        return {
            key: (n, m, data[base + i : base + offsets[j + 1]])
            for j, (key, (n, m, i)) in enumerate(header.items())
        }

    def write(path, parts):
        offset = 0
        header = {}
        for key, (n, m, block) in parts.items():
            header[key] = [n, m, offset]
            offset += len(block)
        buf = json.dumps(header).encode()
        path.write_bytes(
            gzip.compress(
                struct.pack("<I", len(buf)) + buf + b"".join(b for n, m, b in parts.values()), 7, mtime=0
            )
        )

    gallery_file = Path("public/salon.bin")
    pack.save(models, construct, binary_path=str(gallery_file), blend_path="models/Garage.blend")
    new = unpack(gallery_file)
    town = Path("public/bay.bin")
    old = unpack(town)
    for key in ("Bakery", "Bakery_LOD"):
        old.pop(key, None)
    old.update({k: new[k] for k in ("Garage", "Garage_LOD")})
    write(town, old)
    write(gallery_file, {"Salon": new["Salon"]})


if __name__ == "__main__":
    export()
