"""Bump Bay character sheets. Distances are in the common bind space.
Horizontal sections are radii, from the nape up to the pole. Head-space
landmarks also drive the eyes, lid curves and accessory sockets.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Portrait:
    # Scale at the head pivot, followed by the cross-section exponent.
    head: tuple
    breadth: tuple
    depth: tuple
    # Muzzle projection, width, cheek volume, height of fullness.
    muzzle: tuple
    # Half separation, height, radii, outer corner rise, iris colour.
    eyes: tuple
    # Belly / shoulder widths, belly / shoulder depths (garment pattern).
    cut: tuple
    # Upper limb and paw fullness.
    arms: tuple

    def crown(self):
        heights = (
            1.399,
            1.484,
            1.573,
            1.68,
            1.799,
            1.905,
            2.024,
            2.183,
            2.334,
            2.456,
            2.551,
            2.599,
            2.611,
        )
        centers = (
            0.007,
            0.017,
            0.021,
            0.021,
            0.009,
            0,
            -0.008,
            -0.015,
            -0.021,
            -0.026,
            -0.034,
            -0.037,
            -0.038,
        )
        return list(zip(heights, self.breadth, self.depth, centers, strict=True))


# fmt: off
PORTRAITS = {
    # Corgi. Rounded brow behind a long, slightly tapering snout.
    "Corgi": Portrait(
        (.843, .928, 1.068, 2.045),
        (.569, .657, .754, .827, .863, .869, .852, .792, .692, .555, .36, .168, 0),
        (.531, .623, .682, .718, .732, .732, .725, .684, .602, .471, .302, .139, 0),
        (.324, .389, .041, 1.773), (.421, 1.954, .088, .078, -.028, "9e532e"),
        (.982, 1.067, .986, 1.058), (1.03, .99)),
    # Rabbit. Light jaw, continuous curve up into the base of the ears.
    "Mochi": Portrait(
        (.803, .902, 1.075, 1.99),
        (.509, .61, .714, .801, .842, .853, .831, .765, .657, .521, .339, .155, 0),
        (.513, .614, .7, .75, .772, .783, .775, .732, .644, .522, .338, .155, 0),
        (.166, .322, .062, 1.75), (.41, 1.927, .093, .084, .018, "8f4657"),
        (.975, .878, .984, .884), (.89, .92)),
    # Panda cub. Full round cranium, wide nose pad and deep eye patches.
    "Panda": Portrait(
        (.862, .962, 1.114, 2.05),
        (.539, .661, .753, .831, .877, .894, .892, .843, .755, .608, .395, .18, 0),
        (.552, .654, .732, .774, .795, .798, .787, .746, .67, .541, .356, .164, 0),
        (.152, .419, .039, 1.773), (.382, 1.949, .091, .075, -.08, "765340"),
        (1.115, 1.033, 1.135, 1.049), (1.11, 1.104)),
    # Duckling. Spherical vault, narrow at the neck with a high forehead.
    "Chirp": Portrait(
        (.781, .894, 1.057, 2.0),
        (.504, .605, .693, .772, .826, .848, .85, .809, .72, .576, .375, .173, 0),
        (.53, .632, .711, .767, .801, .82, .813, .762, .675, .538, .351, .161, 0),
        (.026, .373, .034, 1.769), (.493, 1.992, .087, .092, -.053, "394555"),
        (1.08, .899, 1.144, .91), (.94, .96)),
    # Calico kitten. A small chin and a short, round forehead-to-nose stop.
    "Calico": Portrait(
        (.833, .901, 1.057, 2.015),
        (.518, .604, .71, .805, .861, .879, .875, .822, .708, .557, .358, .165, 0),
        (.497, .588, .671, .727, .75, .754, .742, .691, .602, .478, .309, .144, 0),
        (.086, .335, .056, 1.777), (.404, 1.957, .116, .091, .099, "36ae93"),
        (.907, .924, .935, .933), (.885, .961)),
    # Tiger cub. Slightly fuller jaw at the whisker pads, high temples.
    "Tiger": Portrait(
        (.859, .951, 1.089, 2.116),
        (.573, .676, .775, .846, .88, .884, .871, .821, .732, .591, .387, .178, 0),
        (.55, .636, .718, .758, .769, .762, .749, .705, .62, .499, .32, .148, 0),
        (.219, .414, .046, 1.772), (.419, 1.977, .101, .084, .063, "c9751c"),
        (1.007, 1.121, .991, 1.117), (1.152, 1.179)),
    # Red panda. A high dome above the pale cheek markings and short muzzle.
    "Firefox": Portrait(
        (.848, .934, 1.079, 2.008),
        (.532, .633, .741, .83, .877, .89, .878, .812, .713, .564, .367, .17, 0),
        (.515, .622, .701, .744, .76, .766, .755, .723, .638, .513, .332, .15, 0),
        (.175, .362, .048, 1.748), (.43, 1.931, .094, .083, -.033, "9e5131"),
        (1.042, .991, 1.063, .954), (.972, 1.05)),
    # Koala. Round jaw with a broad nasal bridge, pendant rounded ears.
    "Koala": Portrait(
        (.859, .942, 1.101, 2.056),
        (.574, .697, .793, .858, .889, .9, .89, .848, .744, .595, .388, .176, 0),
        (.55, .651, .725, .762, .774, .773, .756, .7, .61, .478, .31, .145, 0),
        (.078, .398, .034, 1.755), (.434, 1.931, .081, .069, -.06, "704353"),
        (1.091, .967, 1.1, .984), (1.061, 1.082)),
    # Fawn. High brows, oval temples and a narrower, longer muzzle.
    "Fawn": Portrait(
        (.776, .945, 1.093, 2.0),
        (.523, .573, .633, .696, .755, .803, .837, .826, .744, .586, .386, .177, 0),
        (.527, .638, .723, .763, .774, .762, .744, .707, .634, .507, .333, .151, 0),
        (.255, .345, .026, 1.736), (.471, 1.982, .112, .093, .075, "ae613c"),
        (.861, .909, .864, .907), (.852, .875)),
    # Elephant calf. The crown sits above the eyes and joins the trunk.
    "Elephant": Portrait(
        (.854, .958, 1.14, 2.079),
        (.576, .634, .699, .765, .816, .851, .875, .87, .785, .63, .413, .19, 0),
        (.514, .6, .663, .716, .747, .773, .789, .771, .701, .564, .371, .173, 0),
        (.054, .431, .052, 1.715), (.479, 1.886, .08, .071, -.068, "3d667c"),
        (1.104, 1.069, 1.111, 1.093), (1.14, 1.115)),
}
# fmt: on
