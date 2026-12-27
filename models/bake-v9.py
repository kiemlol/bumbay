"""Bake real V9 Rapier poses into a separate Blender file. Blender 4.3.2.
Run tools/record-rig.mjs first. The original bind pose and web GLB never change.
"""

import bpy
from mathutils import Matrix
from pathlib import Path
import math, json, sys

folder = Path(__file__).resolve().parent
inputs = (
    Path(sys.argv[sys.argv.index("--") + 1])
    if "--" in sys.argv
    else folder / "recording.json"
)
data = json.loads(inputs.read_text())
bpy.ops.wm.open_mainfile(filepath=str(folder / "BayRig.blend"))
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.frame_start = 1
scene.frame_end = 136
scene.render.fps = 30
C = Matrix.Rotation(math.pi / 2, 4, "X")
inv = C.transposed()


def world(raw):
    m = Matrix([raw[i : i + 4] for i in range(0, 16, 4)]).transposed()
    return C @ m @ inv


def record(who, clips):
    rig = bpy.data.objects[who + "Rig"]
    anim = rig.animation_data
    pose = rig.pose.bones
    names = [b.name for b in pose]
    bone = {b.name: b.bone.matrix_local.copy() for b in pose}
    parent = {b.name: b.parent.name if b.parent else None for b in pose}
    for label, frames in clips.items():
        assert not set(names) - set(frames[0]), set(names) - set(frames[0])
        action = bpy.data.actions.new(who + "_V9_" + label)
        action.use_fake_user = True
        values = {n: [] for n in names}
        last = {}
        for i, row in enumerate(frames):
            # Pose matrices are skinning deltas times rest matrices, in the
            # armature coordinate system. The runtime hierarchy is flatter.
            D = {name: world(row[name]) for name in names}
            for n in names:
                basis = (
                    bone[n].inverted()
                    @ (D[parent[n]].inverted_safe() @ D[n] if parent[n] else D[n])
                    @ bone[n]
                )
                t, q, s = basis.decompose()
                if n in last and last[n].dot(q) < 0:
                    q.negate()
                last[n] = q
                values[n].append((*t, *q, *s))
        for n in names:
            b = pose[n]
            b.rotation_mode = "QUATERNION"
            for key, first, size in [
                ("location", 0, 3),
                ("rotation_quaternion", 3, 4),
                ("scale", 7, 3),
            ]:
                for k in range(size):
                    samples = [v[first + k] for v in values[n]]
                    assert all(math.isfinite(x) for x in samples)
                    c = action.fcurves.new(b.path_from_id(key), index=k, action_group=n)
                    c.keyframe_points.add(len(frames))
                    c.keyframe_points.foreach_set(
                        "co", [x for i, y in enumerate(samples) for x in (i + 1, y)]
                    )
                    for point in c.keyframe_points:
                        point.interpolation = "LINEAR"
                    c.update()
        track = anim.nla_tracks.new()
        track.name = action.name
        strip = track.strips.new(action.name, 1, action)
        strip.extrapolation = "HOLD_FORWARD"
        # Read back world poses after Blender's own parent-space evaluation.
        errors = []
        for i in [
            1,
            len(frames) // 3,
            len(frames) // 2,
            2 * len(frames) // 3,
            len(frames),
        ]:
            scene.frame_set(i)
            bpy.context.view_layer.update()
            for n in names:
                want = world(frames[i - 1][n]) @ bone[n]
                errors.append((pose[n].matrix.translation - want.translation).length)
        print(
            "BAKED",
            action.name,
            len(frames),
            "max sampled position deviation",
            round(max(errors), 5),
            flush=True,
        )
        assert max(errors) < 0.12
        track.mute = True
        anim.action = None
        for b in pose:
            b.matrix_basis = Matrix.Identity(4)
    return rig


rigs = [record(w, data[w]) for w in ["Chirp", "Corgi", "Mochi", "Panda"]]
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(folder / "BayMotion-V9.blend"), compress=True)
# Export only the new takes, keep the original target actions in the .blend.
for r in rigs:
    tracks = r.animation_data.nla_tracks
    for tr in list(tracks):
        if "_V9_" in tr.name:
            tr.mute = False
        else:
            tracks.remove(tr)
bpy.ops.export_scene.gltf(
    filepath=str(folder / "BayMotion-V9.glb"),
    export_format="GLB",
    export_skins=True,
    export_animations=True,
    export_animation_mode="NLA_TRACKS",
    export_yup=True,
    export_materials="NONE",
    export_vertex_color="ACTIVE",
    export_active_vertex_color_when_no_material=True,
    export_texcoords=False,
    use_visible=True,
    export_extras=True,
)
