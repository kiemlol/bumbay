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
    # Pricked ears, long wedge of a canine muzzle, stout chest.
    "Corgi": Portrait(
        (.88, .97, .965, 2.14),
        (.6, .657, .764, .874, .935, .926, .889, .8, .68, .54, .334, .15, 0),
        (.56, .644, .711, .743, .748, .743, .718, .66, .577, .455, .28, .124, 0),
        (.279, .391, .044, 1.797), (.416, 1.979, .101, .114, .035, "bb5c28"),
        (.982, 1.067, .986, 1.058), (1.03, .99)),
    # A marshmallow jaw and a small nose set low between tall eyes.
    "Mochi": Portrait(
        (.815, .898, .988, 2.01),
        (.56, .696, .822, .921, .961, .943, .879, .794, .664, .519, .31, .131, 0),
        (.512, .657, .74, .789, .81, .796, .771, .694, .58, .449, .26, .11, 0),
        (.053, .33, .097, 1.74), (.369, 1.942, .101, .143, -.056, "be497f"),
        (.975, .878, .984, .884), (.89, .92)),
    # Broad brow, deep eye patches, low heavy belly.
    "Panda": Portrait(
        (.979, .963, .877, 2.28),
        (.59, .688, .779, .86, .899, .923, .925, .902, .82, .687, .47, .223, 0),
        (.518, .63, .697, .734, .756, .76, .759, .734, .669, .562, .374, .168, 0),
        (.161, .435, .039, 1.764), (.395, 1.94, .092, .089, -.19, "a37c58"),
        (1.115, 1.033, 1.135, 1.049), (1.11, 1.104)),
    # Egg-shaped crown, small neck, plump lower body.
    "Chirp": Portrait(
        (.814, .94, 1.022, 2.0),
        (.53, .623, .703, .782, .833, .852, .848, .808, .735, .616, .407, .187, 0),
        (.53, .632, .711, .779, .809, .826, .806, .765, .693, .574, .368, .159, 0),
        (.026, .373, .059, 1.769), (.457, 2.005, .09, .133, -.125, "426d8c"),
        (1.08, .899, 1.144, .91), (.94, .96)),
    # Short chin, angular whisker pads, almond eyes.
    "Calico": Portrait(
        (.913, .887, .919, 2.03),
        (.528, .639, .756, .888, .969, .987, .963, .861, .728, .567, .361, .162, 0),
        (.503, .589, .677, .722, .749, .757, .752, .704, .62, .495, .319, .142, 0),
        (.095, .329, .061, 1.772), (.4, 1.986, .139, .113, .235, "39c5a2"),
        (.907, .924, .935, .933), (.885, .961)),
    # Boxy, strong jaw, high shoulders and broad paws.
    "Tiger": Portrait(
        (.952, .981, .949, 2.54),
        (.619, .726, .826, .899, .934, .948, .936, .899, .821, .68, .473, .239, 0),
        (.553, .676, .713, .75, .75, .735, .719, .689, .651, .548, .378, .185, 0),
        (.186, .478, .051, 1.805), (.389, 1.993, .121, .112, .226, "f6a21d"),
        (1.007, 1.121, .991, 1.117), (1.152, 1.179)),
    # Red panda. Very wide, low cheek ruff above a dark chocolate coat.
    "Firefox": Portrait(
        (.976, .909, .874, 2.09),
        (.568, .696, .848, 1.003, 1.061, 1.045, .984, .876, .738, .554, .338, .151, 0),
        (.519, .621, .691, .728, .756, .753, .737, .691, .579, .465, .297, .134, 0),
        (.169, .368, .078, 1.799), (.44, 1.964, .105, .106, -.086, "b85327"),
        (1.042, .991, 1.063, .954), (.972, 1.05)),
    # Low-set eyes, padded temples and a plush oval snout.
    "Koala": Portrait(
        (.945, .946, .919, 2.18),
        (.59, .714, .86, .926, .953, .946, .938, .889, .774, .648, .4, .184, 0),
        (.529, .654, .742, .758, .754, .752, .74, .711, .625, .512, .306, .136, 0),
        (.055, .388, .062, 1.734), (.443, 1.924, .092, .079, -.068, "86698a"),
        (1.091, .967, 1.1, .984), (1.061, 1.082)),
    # Heart-shaped face tapering into an extended nose, slender torso.
    "Fawn": Portrait(
        (.816, .974, .992, 1.99),
        (.564, .591, .649, .719, .793, .841, .868, .849, .774, .623, .404, .176, 0),
        (.523, .618, .705, .752, .781, .764, .739, .696, .626, .494, .325, .148, 0),
        (.239, .347, .028, 1.779), (.432, 2.02, .115, .148, .146, "cd8047"),
        (.861, .909, .864, .907), (.852, .875)),
    # Large domed forehead; ears and trunk break the outline.
    "Elephant": Portrait(
        (.95, .97, 1.037, 2.15),
        (.584, .645, .712, .793, .846, .882, .901, .892, .823, .676, .468, .197, 0),
        (.52, .601, .673, .738, .757, .773, .784, .761, .682, .541, .372, .156, 0),
        (.043, .473, .068, 1.741), (.488, 1.874, .088, .104, -.095, "357799"),
        (1.104, 1.069, 1.111, 1.093), (1.14, 1.115)),
}
# fmt: on
