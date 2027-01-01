"""Bake corner colour, normals, UV and contact shading, then pack indexed meshes.
Player format: zipped header + planar attributes, little-endian, see scenery.js.
The Blender file retains the full mesh of each prototype at an editable scale.
"""

import os, bpy, json, gzip, math, struct
from festival import venues
import numpy as np
from mathutils.bvhtree import BVHTree


def floats(seq, attr, width, dtype=np.float32):
    buf = np.empty(len(seq) * width, dtype)
    seq.foreach_get(attr, buf)
    return buf.reshape((-1, width))


def finish(obj, far):
    if far and len(obj.data.loop_triangles) > 100:
        mod = obj.modifiers.new("Distant silhouette", "DECIMATE")
        mod.ratio = min(0.56, max(0.145, 1200 / len(obj.data.loop_triangles)))
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    g = obj.data
    pts = floats(g.vertices, "co", 3)
    loops = floats(g.loops, "vertex_index", 1, np.int32).ravel()
    idx = floats(g.loop_triangles, "loops", 3, np.int32).ravel()
    norm = floats(g.corner_normals, "vector", 3)
    tint = floats(g.color_attributes["Pigment"].data, "color_srgb", 4)[:, :3].copy()
    # Preserve fixture IDs independently of occlusion and the vertex colours.
    # White paint and similar blues must not turn entire facades into lights.
    rgb = np.rint(tint * 255).astype(np.uint32)
    pigment = rgb[:, 0] * 65536 + rgb[:, 1] * 256 + rgb[:, 2]
    fixture = np.zeros(len(rgb), dtype=np.uint8)
    fixture[np.isin(pigment, (0xFFF090, 0xFFED88, 0xFFE998, 0xFFF197))] = 1
    fixture[np.isin(pigment, (0x58B6CE, 0x3A7893, 0x345879, 0x70C2D3))] = 2
    fixture[pigment == 0xFFF8C1] = 3
    if obj.name.removesuffix("_LOD") in {v[0] for v in venues}:
        # Protected exhibits, multicolour edge strips and cool floodlight lenses.
        fixture[fixture == 0] = 7
        fixture[np.isin(pigment, (0x21F1FF, 0xFF3655, 0x8EFF57, 0xFFBD26, 0xC87AFF))] = 5
        fixture[pigment == 0xE1FBFF] = 6
        # The bright faces transition to cooler or warmer enamel near the baseline.
        grad = np.clip((pts[loops, 2] - 5.12) / 0.88, 0, 1)[:, None]
        for paint, base, top in [
            (0xF9FDFE, (152, 234, 255), (255, 255, 246)),
            (0xFFDD41, (255, 142, 13), (255, 245, 89)),
        ]:
            face = (pigment == paint) & (pts[loops, 2] > 4.55)
            fixture[face] = 8
            tint[face] = ((1 - grad[face]) * base + grad[face] * top) / 255
    # The small spruce already has separate snow crests. Preserve the
    # green undersides, ornaments, snowman's hat and gift wrapping.
    # Water keeps the nozzle, inner bowl and whale free of snow.
    if obj.name in ("Fountain", "Fountain_LOD"):
        fixture[(fixture == 0) & (np.hypot(pts[loops, 0], pts[loops, 1]) < 3.595)] = 4
    if obj.name in ("Garage", "Garage_LOD"):
        # The two exhibits are indoors. Use the existing alcove lighting
        # for them while the snow collects on the exposed roof and sills.
        x, depth, height = pts[loops].T
        inside = (np.abs(x) > 1.34) & (depth < -2.22) & (height > 1.45) & (height < 3.79)
        fixture[(fixture == 0) & inside] = 7
    if obj.name in ("Noel", "Noel_LOD"):
        fixture[fixture == 0] = 4
    # Box projection in local space, matching texel density on adjacent facets.
    axis = np.abs(norm).argmax(1)
    coords = pts[loops]
    uv = np.column_stack(
        [
            np.where(axis == 0, coords[:, 1], coords[:, 0]),
            np.where(axis == 2, coords[:, 1], coords[:, 2]),
        ]
    )
    uv = uv / 3.4
    g.uv_layers.new(name="Surface")
    g.uv_layers.active.data.foreach_set("uv", np.ascontiguousarray(uv, dtype=np.float32).ravel())
    if not far:
        bvh = BVHTree.FromPolygons(pts.tolist(), [p.vertices[:] for p in g.polygons])
        # Cache visibility on the source vertices so seams share the same AO.
        shade = []
        for v in g.vertices:
            n = v.normal
            if n.length < 0.5:
                shade.append(1)
                continue
            u = n.orthogonal().normalized()
            w = n.cross(u)
            origin = v.co + n * 0.025
            total = 0
            for j in range(6):
                a = j * 2.39996
                ray = n * (0.45 + 0.48 * (j % 3)) + u * math.cos(a) + w * math.sin(a)
                d = bvh.ray_cast(origin, ray, 1.35)[3]
                if d is not None:
                    total += 1 - d / 1.35
            shade.append(1 - 0.045 * total)
        # The opal front of a channel letter is backlit and has no AO.
        occlusion = np.array(shade)[loops]
        occlusion[fixture == 8] = 1
        tint *= occlusion[:, None]
    tint *= 1 - 0.095 * np.clip(1 - coords[:, 2:3] * 2, 0, 1)
    # Three axes transformed from Blender Z-up to Three Y-up.
    v = np.round(coords[:, [0, 2, 1]] * [1000, 1000, -1000])
    assert np.abs(v).max() < 32767, obj.name
    n = np.rint(norm[:, [0, 2, 1]] * [127, 127, -127])
    data = np.empty(
        len(v),
        dtype=[("p", "<i2", 3), ("n", "i1", 3), ("c", "u1", 3), ("uv", "<i2", 2), ("fixture", "u1")],
    )
    data["fixture"] = fixture
    data["p"] = v
    data["n"] = n
    data["c"] = np.round(tint * 255)
    data["uv"] = np.round(uv * 2048)
    _, keep, remap = np.unique(data, return_index=True, return_inverse=True)
    keep.sort()
    order = np.empty(len(keep), np.uint32)
    order[remap[keep]] = np.arange(len(keep))
    face = order[remap[idx]].astype("<u2" if len(keep) <= 65535 else "<u4")
    return (
        len(keep),
        len(face),
        b"".join(data[k][keep].tobytes() for k in data.dtype.names) + face.tobytes(),
    )


def save(
    models,
    construct,
    *,
    binary_path="public/bay.bin",
    blend_path="models/Vinh-Bong.blend",
    setup=None,
    include=(),
):
    mat = bpy.data.materials.new("Vịnh Bông • Finish")
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    color = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Pigment"
    mat.node_tree.links.new(color.outputs[0], shader.inputs[0])
    shader.inputs["Roughness"].default_value = 0.84
    mat.node_tree.nodes.active = color
    manifest = {}
    binary = bytearray()
    # Retain retired props in the editable library, not in the phone download.
    archive = {
        "Villa",
        "VillaSea",
        "VillaRose",
        "Stadium",
        "Palm",
        "Blossom",
        "Hedge",
        "Grass",
        "Daisy",
        "Bollard",
        "Curb",
        "TerraceGarden",
        "Span",
        "Rigging",
        "Rail",
        "Parasol",
        "Terrace",
    }
    archive.difference_update(include)
    for i, (name, parts) in enumerate(models.items()):
        for far in (False, True):
            if far and (name in archive or name in ("Changing", "HeavyBag", "Safety")):
                continue
            key = name + ("_LOD" if far else "")
            obj = construct(key, parts, far)
            if not obj:
                continue
            n, m, block = finish(obj, far)
            if name not in archive:
                manifest[key] = [n, m, len(binary)]
                binary.extend(block)
            print(key, n, m // 3, flush=True)
            if far:
                data = obj.data
                bpy.data.objects.remove(obj, do_unlink=True)
                bpy.data.meshes.remove(data)
            else:
                obj.data.materials.append(mat)
                obj.location = (30 * (i % 6), -28 * (i // 6), 0)
    header = json.dumps(manifest).encode()
    with open(binary_path, "wb") as f:
        f.write(gzip.compress(struct.pack("<I", len(header)) + header + binary, compresslevel=7, mtime=0))
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.shading.color_type = "VERTEX"
            space.region_3d.view_location = (75, -70, 0)
            space.region_3d.view_distance = 235
    if setup:
        setup()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend_path), compress=True)
