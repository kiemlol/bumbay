"""Articulated muzzles. Distances are in the unscaled local face frame."""

from math import cos, sin, pi, sqrt
from mathutils import Vector

# Half-span, lip centre, corner lift, distance to hinge, full intake angle.
# The long bill and the crocodile's long mandible need very little rotation.
MOUTHS = {
    "Corgi": (0.252, 1.687, 0.045, 0.52, 0.307),
    "Mochi": (0.134, 1.717, 0.012, 0.41, 0.263),
    "Panda": (0.179, 1.697, 0.039, 0.46, 0.291),
    "Chirp": (0.374, 1.764, 0.000, 0.51, 0.302),
    "Calico": (0.166, 1.716, 0.018, 0.44, 0.274),
    "Tiger": (0.205, 1.713, 0.023, 0.49, 0.289),
    "Firefox": (0.181, 1.694, 0.038, 0.46, 0.284),
    "Koala": (0.149, 1.676, 0.026, 0.42, 0.252),
    "Fawn": (0.147, 1.671, 0.028, 0.47, 0.241),
    "Elephant": (0.286, 1.663, 0.046, 0.50, 0.295),
    "Croc": (0.656, 1.685, 0.084, 0.93, 0.241),
}


def ease(a, b, x):
    t = max(0, min((x - a) / (b - a), 1))
    return t * t * (3 - 2 * t)


def lip_curve(x):
    # A gentle saddle at the canines, then sweep back into the dimple.
    return 1.685 + 0.091 * ease(0.245, 0.682, abs(x)) - 0.009 * sin(8.8 * x) ** 2


def smile(name, x):
    w, y, lift, _, _ = MOUTHS[name]
    t = min(1, abs(x / w))
    if name == "Croc":
        return lip_curve(x)
    if name in ("Mochi", "Calico", "Tiger"):
        return y + lift * t**3 - 0.018 * sin(pi * t)
    tilt = 0.007 * x / w if name in ("Fawn", "Koala", "Panda") else 0
    return y + lift * t * t + tilt


def mouth_bones(name, head, at, empty):
    _, y, _, lever, angle = MOUTHS[name]
    z = 1.27 if name == "Chirp" else at(0, y)
    pivot = (0, y + 0.045, z - lever)
    jaw = empty("Jaw", pivot, head)
    jaw["gape"] = angle
    jaw["curl"] = 0.31 if name == "Croc" else 0.15
    jaw["lip"] = [0.0, y - pivot[1], lever]
    if name != "Chirp":
        empty("Tongue", (0, y - 0.052, z - lever * 0.46), jaw)
    return jaw


# Tooth centre, half breadth, crown length, recess into its dental arch.
# Pairs interdigitate. The smaller lower row sits inside the upper one.
UPPER = {
    "Croc": (
        (0.064, 0.056, 0.052, 0.067),
        (0.186, 0.052, 0.057, 0.072),
        (0.299, 0.047, 0.076, 0.051),
        (0.406, 0.041, 0.049, 0.073),
        (0.487, 0.029, 0.042, 0.070),
        (0.553, 0.022, 0.034, 0.069),
    ),
    "Mochi": ((0.028, 0.026, 0.037, 0.032),),
    "Corgi": ((0.148, 0.024, 0.036, 0.038),),
    "Calico": ((0.106, 0.018, 0.033, 0.025),),
    "Tiger": ((0.134, 0.024, 0.047, 0.030),),
    "Firefox": ((0.119, 0.017, 0.026, 0.032),),
}
LOWER = (
    (0, 0.045, 0.038, 0.115),
    (0.120, 0.045, 0.043, 0.117),
    (0.243, 0.039, 0.047, 0.109),
    (0.354, 0.043, 0.064, 0.106),
    (0.448, 0.028, 0.044, 0.093),
    (0.517, 0.020, 0.032, 0.071),
)


def dentition(name, at, loft, col, mix, lower=False):
    """Tapered enamel inlaid under the lip. Tooth roots follow the arch."""
    incisor = name == "Mochi"
    direction = 1 if lower else -1
    # A rounded tip, minute waist and flared gum end. Reverse the ring
    # order for the maxilla to keep outward facing normals on both rows.
    sections = [
        (-0.43, 0),
        (-0.17, 0.89),
        (0.10, 1),
        (0.49, 0.82),
        (0.80, 0.54),
        (0.96, 0.25),
        (1, 0),
    ]
    if lower:
        # Seat the roots below the gum line, including the little incisors.
        sections = [
            (-1.15, 0),
            (-0.88, 0.91),
            (-0.40, 1),
            (0.05, 0.97),
            (0.52, 0.73),
            (0.85, 0.41),
            (0.97, 0.2),
            (1, 0),
        ]
    if incisor:
        sections = [(-0.45, 0), (-0.15, 0.89), (0.25, 1), (0.76, 1), (0.94, 0.94), (1, 0)]
    if not lower:
        sections.reverse()
    for x, radius, length, inset in LOWER if lower else UPPER.get(name, ()):
        y = smile(name, x)
        z = at(x, y) - inset
        slope = (
            at(x + radius, smile(name, x + radius)) - at(x - radius, smile(name, x - radius))
        ) / (2 * radius)
        for side in (-1, 1) if x else (1,):

            def tooth(row, a):
                v, r = row
                dx = radius * r * sin(a)
                dz = radius * r * cos(a) * (0.56 if incisor else 0.73)
                lean = -0.17 * radius * v * v
                return (
                    side * (x + lean) + dx,
                    y + direction * v * length,
                    z + slope * (side * dx + lean) + dz - 0.16 * radius * v * v,
                )

            def enamel(row, a):
                v, _ = row
                return mix(col("d9996a"), col("fff9df"), ease(-0.14, 0.56, v))

            loft(sections, tooth, None, 14 if not incisor else 18, 2, lining=enamel)


def carve(name, points, colors, faces, segments, row, scales, origin, at, paint, col, mix):
    """Split a facial ring and suture it through the interior of the mouth.

    Each side ends in a shared corner. The lips, gum ridges, raised tongue,
    throat, and palate remain one closed surface even at maximum rotation.
    """
    sx, sy, sz = scales
    height, face_y = origin
    width, _, _, lever, _ = MOUTHS[name]
    weights = {}

    def index(k, step=0):
        return 1 + (row + step - 1) * segments + k % segments

    def point(x, y, z):
        return Vector((sx * x, -sz * z - 0.038, height + sy * (y - face_y)))

    span = min(range(1, segments // 4), key=lambda k: abs(points[index(k)].x / sx - width))
    width = points[index(span)].x / sx
    croc = name == "Croc"
    upper = {}
    prev = None
    for k in range(-span - 8, span + 9):
        base = index(k)
        x = points[base].x / sx
        q = abs(x / width)
        t = min(1, q)
        y = smile(name, x)
        blend = ease(span + 8, span, abs(k))
        spread = sqrt(1 - t * t)
        influence = 1 - t**6 if croc else spread**1.39
        lip = (0.027 if croc else 0.016) * spread
        # Compress adjacent rings very gradually. The surrounding cheek
        # follows the jaw below the corner, avoiding a vertical pinched seam.
        for step in range(-19, 23):
            i = index(k, step)
            p = points[i]
            h = face_y + (p.z - height) / sy
            u = p.x / sx
            if abs(h - 1.68) < 0.18:
                bias = lip if step > 0 else -lip
                new_h = h + (y - 1.68 + bias) * blend * ease(0.18, 0, abs(h - 1.68))
                d = -(p.y + 0.038) / sz + (at(u, new_h) - at(u, h)) * ease(1.52, 1.638, h)
                if step < 0:
                    # Rounded chin under the lower rim, with a small labial fold.
                    d += (0.025 if croc else 0.014) * spread * sin(pi * ease(1.68, 1.53, h))
                points[i] = point(u, new_h, d)
                colors[i] = paint(u * sx, points[i].z, -points[i].y)
            if step <= 0:
                falloff = ease(1.364, 1.591 if croc else 1.659, h)
                f = ease(1.68, 1.569, h)
                broad = ease(1.14 if croc else 1.68, 0.34, q)
                weights[i] = ((influence + (broad - influence) * f) * falloff, 0)
        if abs(k) > span:
            continue
        if abs(k) == span:
            column = None
        else:
            z = at(x, y)
            depth = lever * (1 - t**4) ** 0.5
            # The depth of each lip follows the actual muzzle, including
            # the sloped chin on the deer and the two pads of the cats.
            z0 = -(points[base].y + 0.038) / sz
            z1 = at(x, y + lip)
            column = [base]

            def edge(d, rise, ink, lower, muscle=0):
                i = len(points)
                points.append(point(x, y + rise * spread, d))
                colors.append(ink)
                weights[i] = (lower * influence, muscle * influence)
                column.append(i)

            def inner(inset, rise, ink, lower, muscle=0):
                edge(z - inset * depth, rise, ink, lower, muscle)

            # A rolled, warm edge on each lip. The crocodile has a thicker
            # ivory rim below the green snout and a recessed terracotta gum.
            edge(z0 + 0.008 * spread, -0.016 if croc else -0.011, "edbe82" if croc else "915651", 1)
            edge(z0 + 0.003 * spread, -0.003, "8c483a" if croc else "512735", 1)
            inner(0.027, -0.012, "4a1e29", 1)
            inner(0.054, -0.026, "913a40", 1)
            inner(0.077, -0.022, "c46059" if croc else "973848", 1)
            inner(0.108, -0.035, "812b37", 1)
            inner(0.126, -0.060, "441127", 1)

            # Recessed sides, a rounded narrow tip and a longitudinal sulcus.
            # The tongue broadens towards its root. Its middle sits below
            # the closed rims and lifts independently with the mandible.
            groove = ease(0.115, 0, t)
            for inset, radius, arch, ink, muscle in (
                (0.140, 0.37, 0.012, "a33948", 0.74),
                (0.156, 0.43, 0.028, "dc555f", 0.91),
                (0.199, 0.48, 0.042, "ff8a8d", 1),
                (0.256, 0.53, 0.046, "ff9b94", 0.96),
                (0.338, 0.54, 0.042, "f77b83", 0.68),
                (0.416, 0.47, 0.032, "c34558", 0.32),
                (0.471, 0.36, 0.019, "8c2c46", 0.12),
            ):
                if croc:
                    radius *= 0.78
                pad = ease(radius + 0.09, radius - 0.16, t)
                lift = arch * (1 - 0.15 * groove - 0.31 * t * t) * pad
                rise = (-0.085 + 1.48 * lift if croc else -0.064 + lift) + 0.23 * (
                    MOUTHS[name][1] - y
                ) * pad
                dye = mix(col("551529"), col(ink), pad * (1 - 0.23 * groove))
                inner(inset + (0.055 if croc else 0), rise, dye, 1, muscle * pad)
            inner(0.546, -0.048, "47152b", 0.86)
            inner(0.593, -0.025, "2b1020", 0.67)
            inner(0.605, 0.012, "240e1b", 0.38)
            inner(0.562, 0.044, "341325", 0.12)
            inner(0.455, 0.072, "4e1729", 0)
            inner(0.301, 0.065, "5e2035", 0)
            inner(0.177, 0.051, "722632", 0)
            inner(0.109, 0.026, "8c3440", 0)
            inner(0.075, 0.019, "bd5957" if croc else "8d3544", 0)
            inner(0.043, 0.023, "692131", 0)
            inner(0.022, 0.009, "361828", 0)
            edge(z1 + 0.003 * spread, 0.003, "41242a", 0)
            edge(z1 + 0.007 * spread, 0.016 if croc else 0.012, "557740" if croc else "663a3d", 0)
            edge(
                z1,
                lip / spread,
                paint(x * sx, height + (y + lip - face_y) * sy, z1 * sz + 0.038),
                0,
            )
            upper[base] = column[-1]

        if k > -span:
            left = prev or [index(k - 1)] * len(column)
            right = column or [base] * len(left)
            for a, b, c, d in zip(left, right, right[1:], left[1:]):
                faces.append((a, b, c) if a == d else (a, b, d) if b == c else (a, b, c, d))
        prev = column

    for k in range(-span, span):
        face = row * segments + k % segments
        faces[face] = tuple(upper.get(i, i) for i in faces[face])
    return weights
