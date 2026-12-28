"""Two-colour channel letters cast from the same Nunito Black used by the HUD."""

from functools import lru_cache
from tempfile import TemporaryDirectory
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps
from festival import venues
from kit import *


@lru_cache(maxsize=1)
def faces():
    result = {}
    # Keep the packaged Latin and Vietnamese subsets separate. A composite
    # accent references glyphs from its own file, even for a shared base.
    with TemporaryDirectory() as tmp:
        for subset in ("vietnamese", "latin"):
            font = TTFont(f"node_modules/@fontsource/nunito/files/nunito-{subset}-1000-normal.woff2")
            # The heaviest Nunito contains overlapping strokes at diagonal
            # joins. Union them before meshing so bevels do not cut through A/N.
            titles = set("".join(title for _, title, *_ in venues))
            names = [name for code, name in font.getBestCmap().items() if chr(code) in titles]
            removeOverlaps(font, names)
            font.flavor = None
            path = Path(tmp) / (subset + ".ttf")
            font.save(path)
            face = bpy.data.fonts.load(str(path))
            for code in font.getBestCmap():
                result[chr(code)] = face
            font.close()
    return result


@lru_cache(maxsize=None)
def glyph(char, backing):
    curve = bpy.data.curves.new("Channel letter", "FONT")
    curve.font = faces()[char]
    curve.body = char
    curve.resolution_u = 3
    curve.extrude = 0.042 if backing else 0.075
    curve.bevel_depth = 0.033 if backing else 0.008
    curve.bevel_resolution = 0
    obj = bpy.data.objects.new("Letter", curve)
    bpy.context.collection.objects.link(obj)
    geo = obj.to_mesh()
    verts = [v.co.copy() for v in geo.vertices]
    faces_in = [tuple(p.vertices) for p in geo.polygons]
    depth = max(v.z for v in verts)
    # Rear, bevel and face are distinct. Preserve the inner walls of letters
    # such as B and Đ that would otherwise look like a flat decal.
    region = []
    for face in faces_in:
        z = min(verts[i].z for i in face)
        region.append(2 if z > depth - 0.0001 else 1 if z > depth - 0.009 else 0)
    obj.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(curve)
    return verts, faces_in, region


def lettering(text):
    scale = 1 / max(v.y for v in glyph("H", False)[0])
    x = 0
    glyphs = []
    shade = 0
    for char in text:
        if char == " ":
            x += 0.267
            shade = 1
            continue
        vs = glyph(char, False)[0]
        l = min(v.x for v in vs) * scale
        r = max(v.x for v in vs) * scale
        glyphs.append((char, x - l, shade))
        x += r - l + 0.086
    width = x - 0.086
    low = min(v.y for c, _, _ in glyphs for v in glyph(c, False)[0]) * scale
    high = max(v.y for c, _, _ in glyphs for v in glyph(c, False)[0]) * scale
    sy = min(1.107, 1.48 / (high - low))
    sx = min(8.683 / width, max(6.61 / width, sy * 1.038), 1.27)
    for c, left, tone in glyphs:
        for back in [True, False]:
            vs, polys, regions = glyph(c, back)
            tint = (
                ("132344", "132344", "132344")
                if back
                else ("087198", "9cffff", "f9fdfe") if not tone else ("bb4814", "fff382", "ffdd41")
            )
            points = []
            for v in vs:
                h = (v.y * scale - (low + high) / 2) * sy
                dx = (left + v.x * scale - width / 2) * sx
                points.append(
                    (
                        dx + 0.077 * h,
                        5.646 + h - (0.078 if back else 0),
                        (0.991 if back else 1.144) + v.z * scale,
                    )
                )
            mesh([tint[r] for r in regions], points, polys)
