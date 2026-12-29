"""Formed panels and wheel hardware shared by the three miniature sports models.
Drawing axes in mm: +X port, +Y up, +Z nose. Blender uses Z up on disk.
"""

import tempfile
from motor import *

carbon = paint("Woven carbon", "22212e", 0.36, 0.36)
ink = paint("Deep lacquer", "161521", 0.36, 0.21)
bright = paint("Anodised cyan", "12c5dd", 0.48, 0.24)
brass = paint("Brushed gold", "e9ac4a", 0.61, 0.29)
race = paint("Signal red", "ff1a2b", 0.19, 0.22)
silk = paint("Platinum script", "f7f6fb", 0.23, 0.28)
alloy = paint("Gunmetal", "58596b", 0.58, 0.31)
inlet = paint("Intake", "0c0a14", 0, 0.81)
stitch = paint("Welting", "70697a", 0.15, 0.59)


def sheet(mat, rows, offset, steps=2, across=1):
    """A panel with two skins, rolled edge and closed ends. Preserve crease lines."""
    strips = [sample(row, across) for row in rows]
    pts = sample([tuple(t for p in row for t in p) for row in strips], steps)
    lines = []
    v = V(offset)
    for row in pts:
        rim = [V(row[j : j + 3]) for j in range(0, len(row), 3)]
        end = (rim[-1] - rim[-2]).normalized() * min(3, v.length * 0.31)
        start = (rim[0] - rim[1]).normalized() * min(3, v.length * 0.31)
        lines.append(
            [*rim, rim[-1] + 0.5 * v + end, *[p + v for p in reversed(rim)], rim[0] + 0.5 * v + start]
        )
    shell(mat, lines)


def side_panel(mat, side, rows, thickness=9, steps=2, across=1):
    sheet(mat, [[(side * x, y, z) for x, y, z in r] for r in rows], (-side * thickness, 0, 0), steps, across)


def stripe(mat, outline, side, thick=1.8, bevel=0.24):
    edgeplate(mat, [(side * x, y, z) for x, y, z in outline], (side * thick, 0, 0), bevel)


def revolved(mat, root, axis, profile, n=16):
    a = V(axis).normalized()
    u = a.orthogonal().normalized()
    v = a.cross(u)
    shell(mat, [[V(root) + a * d + (u * c + v * s) * r for c, s in ring(n)] for d, r in profile], True)


def collar(mat, a, b, outer, inner, n=24):
    d = (V(b) - V(a)).length
    lip = min((outer - inner) / 3, d * 0.22, 2.5)
    revolved(
        mat,
        a,
        V(b) - V(a),
        [(0, inner), (0, outer - lip), (lip, outer), (d - lip, outer), (d, outer - lip), (d, inner)],
        n,
    )


def rotor(z, y, x, side, r, spider, count, hubs=6):
    """Machined rotor with open ventilation slots and two lips around each slot."""

    def p(t, rad, depth=0):
        return (x + depth * side, y + rad * cos(t), z + rad * sin(t))

    unit = tau / count
    for lo, hi in [(r - 25, r - 17), (r - 7, r)]:
        turn(steel, z, y, [(x, lo), (x + side * 5, lo), (x + side * 5, hi), (x, hi)], count * 2)
    for i in range(count):
        t = i * unit
        # Alternating radius slots, visible through the spokes.
        a = 4.7 / r
        b = unit - 4.7 / r
        outline = [
            p(t + a, r - 17),
            p(t + a * 0.55, r - 12),
            p(t + a, r - 7),
            p(t + b, r - 7),
            p(t + unit - 0.55 * a, r - 12),
            p(t + b, r - 17),
        ]
        mesh(
            steel,
            outline + [(i + side * 5, j, k) for i, j, k in outline],
            [(0, 1, 2, 3, 4, 5), (11, 10, 9, 8, 7, 6)]
            + [(j, (j + 1) % 6, (j + 1) % 6 + 6, j + 6) for j in range(6)],
        )
    for i in range(hubs):
        t = i * tau / hubs
        for s in sides:
            edgeplate(
                spider,
                [
                    p(t - 0.19 * s, 34),
                    p(t + 0.12 * s, 40),
                    p(t + 0.37 * s, r - 23),
                    p(t + 0.24 * s, r - 20),
                    p(t + 0.06 * s, r - 40),
                ],
                (6 * side, 0, 0),
                0.35,
            )
        fastener(*p(t, r * 0.52, 5), 4, side)


def finish_surfaces():
    """Bake short-range occlusion into glTF. Limit it to contact shadows
    so the moving sun still controls the large forms. Carbon uses planar
    charts per face, aligned across adjacent faces of the same projection.
    """
    from mathutils.bvhtree import BVHTree

    objects = [o for o in C.scene.objects if o.type == "MESH"]
    points = []
    faces = []
    for o in objects:
        me = o.data
        if me.materials[0] == carbon:
            uv = me.uv_layers.new(name="Twill")
            for f in me.polygons:
                n = f.normal
                i = max(range(3), key=lambda i: abs(n[i]))
                for j in f.loop_indices:
                    v = me.vertices[me.loops[j].vertex_index].co
                    uv.data[j].uv = (v[(i + 1) % 3] * 6, v[(i + 2) % 3] * 6)
        if not web:
            continue
        offset = len(points)
        me.calc_loop_triangles()
        points.extend(o.matrix_world @ v.co for v in me.vertices)
        faces.extend(tuple(offset + i for i in t.vertices) for t in me.loop_triangles)
    if not web:
        # Use the same temper ramp on the editable titanium header.
        for o in objects:
            if o.data.materials[0].name == "Temper":
                m = o.data.materials[0]
                nodes = m.node_tree.nodes
                links = m.node_tree.links
                tex = nodes.new("ShaderNodeTexCoord")
                split = nodes.new("ShaderNodeSeparateXYZ")
                ramp = nodes.new("ShaderNodeValToRGB")
                ramp.color_ramp.elements[0].color = (0.63, 0.32, 0.17, 1)
                ramp.color_ramp.elements[1].color = (0.5, 0.25, 0.13, 1)
                for t in [0.21, 0.4, 0.64, 0.84]:
                    for v, color in [
                        (-0.055, (0.63, 0.29, 0.08)),
                        (-0.018, (0.3, 0.034, 0.18)),
                        (0, (0.024, 0.16, 0.49)),
                        (0.048, (0.5, 0.29, 0.18)),
                    ]:
                        ramp.color_ramp.elements.new(t + v).color = (*color, 1)
                links.new(tex.outputs["Generated"], split.inputs[0])
                links.new(split.outputs["Y"], ramp.inputs[0])
                links.new(ramp.outputs[0], nodes.get("Principled BSDF").inputs["Base Color"])
        return
    tree = BVHTree.FromPolygons(points, faces, all_triangles=True)
    dirs = []
    for i in range(36):
        z = (i + 0.5) / 18 - 1
        r = sqrt(1 - z * z)
        dirs.append(V((r * cos(i * 2.39996), r * sin(i * 2.39996), z)))
    offset = 0
    for o in objects:
        me = o.data
        mat = me.materials[0]
        if mat in [red, led, light, silk, amber, race]:
            offset += len(me.vertices)
            continue
        values = []
        for v in me.vertices:
            n = v.normal
            p = points[offset + v.index] + n * 0.001
            shade = 0
            for d in dirs:
                w = n.dot(d)
                if w < 0.06:
                    continue
                dist = tree.ray_cast(p, d, 0.17)[3]
                if dist is not None:
                    shade += w * (1 - dist / 0.17) ** 2
            k = round(max(0.31, 1 - shade * 0.086) * 32) / 32
            if mat.name == "Temper":
                # Thin-film colour near the welded sections. Interpolate
                # across rings, keeping the unwelded pipe brushed bronze.
                z = points[offset + v.index].y
                rgb = V((0.54, 0.37, 0.24))
                for joint_z in [-0.156, -0.015, 0.161, 0.289]:
                    v0 = (z - joint_z + 0.006) * 20
                    f = abs(v0)
                    if f > 1:
                        continue
                    tint = V((0.035, 0.173, 0.493)) if v0 < 0 else V((0.095, 0.071, 0.374))
                    if f > 0.31:
                        tint = tint.lerp(V((0.39, 0.075, 0.129)), min(1, (f - 0.31) * 2.4))
                    if f > 0.54:
                        tint = tint.lerp(V((0.66, 0.348, 0.132)), min(1, (f - 0.54) * 3))
                    rgb = tint.lerp(rgb, max(0, (f - 0.82) * 5.5))
                values.extend((*[c * k for c in rgb], 1))
            else:
                values.extend((k, k, k, 1))
        attr = me.color_attributes.new(name="Occlusion", domain="POINT", type="BYTE_COLOR")
        attr.data.foreach_set("color", values)
        me.color_attributes.active_color = attr
        offset += len(me.vertices)


def finish_vehicle(name):
    finish()
    finish_surfaces()
    if web:
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / (name + ".glb")
            bpy.ops.export_scene.gltf(
                filepath=str(file),
                export_format="GLB",
                export_cameras=False,
                export_lights=False,
                export_yup=True,
                export_vertex_color="ACTIVE",
                export_tangents=False,
            )
            data = gzip.compress(file.read_bytes(), compresslevel=9, mtime=0)
            (root / ("public/" + name.lower() + ".bin")).write_bytes(data)
            print(name, len(data), "bytes")
    else:
        for area in C.screen.areas:
            if area.type == "VIEW_3D":
                view = area.spaces.active
                view.region_3d.view_location = (0, 0, 0.4 if name == "Manta" else 0.55)
                view.region_3d.view_distance = 4.6 if name == "Manta" else 3.1
                view.shading.type = "MATERIAL"
                view.overlay.show_overlays = False
        bpy.ops.wm.save_as_mainfile(filepath=str(root / ("models/" + name + ".blend")), compress=True)
