"""blender -b models/BayRig.blend --python-exit-code 1 -P tools/check_blend.py"""

import bpy
import math

rigs = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
assert len(rigs) == 4
for rig in rigs:
    bones = rig.data.bones
    tracks = rig.animation_data.nla_tracks
    captures = bpy.data.filepath.endswith("BayMotion-V9.blend")
    assert len(tracks) == (19 if captures else 12)
    if captures:
        assert {t.name.split("_V9_")[-1] for t in tracks if "_V9_" in t.name} == {
            "StrideTurn",
            "Sprint",
            "TreeGlance",
            "BodyContact",
            "Combo",
            "StumbleRise",
            "CarryThrow",
        }
    assert all(t.mute for t in tracks)
    assert all(
        bones.get(k)
        for k in [
            "Tummy",
            "Face",
            "Pelvis",
            "Waist",
            "Chest",
            "Neck",
            "Belly",
            "TailTip",
            "Leg1",
            "Leg-1",
        ]
    )
    assert all(not any(key in b.name for key in ["Knee", "Ankle"]) for b in bones)
    meshes = [o for o in rig.children if o.type == "MESH"]
    assert len(meshes) >= 12
    for o in meshes:
        assert o.modifiers.get("Stuffing").object == rig
        assert len(o.data.color_attributes)
        for v in o.data.vertices:
            assert abs(sum(g.weight for g in v.groups) - 1) < 1e-5
    for track in tracks:
        track.mute = False
        strip = track.strips[0]
        assert strip.action and strip.frame_end > 5
        bpy.context.scene.frame_set(round((strip.frame_start + strip.frame_end) * 0.5))
        graph = bpy.context.evaluated_depsgraph_get()
        for obj in meshes:
            mesh = obj.evaluated_get(graph)
            assert all(math.isfinite(c) for corner in mesh.bound_box for c in corner)
        track.mute = True
    print(
        "PASS",
        rig.name,
        len(meshes),
        "meshes,",
        len(bones),
        "bones,",
        len(tracks),
        "actions",
    )
print("BLENDER OK")
