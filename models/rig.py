"""Blender 4.3+. Bind the authored rest surfaces and export the plush rig.
Run via npm run rig. Pass BAP_ONLY=1 for a pilot containing just Chirp.
"""

import bpy
import math
import os
import json
import re
import struct
from pathlib import Path
from mathutils import Vector, Matrix

folder = Path(__file__).resolve().parent
pilot = os.environ.get("BAP_ONLY") == "1"
species = ["Chirp"] if pilot else ["Chirp", "Mochi", "Panda", "Corgi"]
extra = os.environ.get("BAY_FRIENDS")=="1"
if extra:
    species = ["Calico","Tiger","Firefox","Koala","Fawn","Elephant","Croc"]
original = folder / ("FriendsRest.glb" if extra else "rest.glb")
bpy.ops.wm.open_mainfile(filepath=str(folder / ("FriendsRest.blend" if extra else "Crew.blend")))
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.render.fps = 30
scene.frame_start = 1
scene.frame_end = 61


def short(s):
    return re.sub(r"\.\d+$", "", s)


def game(v):
    return (v[0], v[2], -v[1])


def vec(p):
    return Vector((p[0], -p[2], p[1]))


def smooth(a, b, x):
    t = max(0, min((x - a) / (b - a), 1))
    return t * t * (3 - 2 * t)


# Match rest positions before/after the GLB exporter splits colour seams.
oral_weights = {}


def weights(who, part, name, p):
    # Work in the rest frame of the part, before applying the axis correction.
    x, y, z = p
    if part == "Tummy":
        h = y + 1.05
        neck = smooth(1.427, 1.94, h)
        oral = oral_weights[who].get(p)
        if oral:
            lower, tongue = oral
            return {
                "Chest": (1 - neck) ** 2,
                "Neck": 2 * neck * (1 - neck),
                "Face": neck * neck * (1 - lower),
                "Jaw": neck * neck * (lower - tongue),
                "Tongue": neck * neck * tongue,
            }
        if neck > 0 or h >= 1.94:
            cheek = math.exp(
                -(
                    (abs(x) - 0.445) ** 2 / 0.022
                    + (h - 2.123) ** 2 / 0.017
                    + (z - 0.61) ** 2 / 0.046
                )
            )
            cheek *= 0.64 * smooth(1.92, 2.081, h) * (1 - smooth(2.132, 2.288, h))
            return {
                "Chest": (1 - neck) ** 2,
                "Neck": 2 * neck * (1 - neck),
                "Face": neck * neck * (1 - cheek),
                "Cheek" + ("1" if x >= 0 else "-1"): neck * neck * cheek,
            }
        pelvis = 1 - smooth(0.56, 1.29, h)
        belly = (
            0.81
            * smooth(0.049, 0.614, z)
            * smooth(0.36, 0.87, h)
            * (1 - smooth(1.045, 1.425, h))
        )
        chest = smooth(0.95, 1.427, h)
        return {
            "Pelvis": pelvis * (1 - belly),
            "Belly": belly,
            "Waist": (1 - pelvis) * (1 - belly) * (1 - chest),
            "Chest": (1 - pelvis) * (1 - belly) * chest,
        }
    if part.startswith("Arm"):
        side = part[3:]
        fore = smooth(0.325, 0.735, -y)
        wrist = 0.095 * smooth(0.949, 1.18, -y)
        return {part: 1 - fore, "Elbow" + side: fore - wrist, "Paw" + side: wrist}
    if part.startswith("Leg"):
        amt = smooth(0.212, 0.49, -y) if name == "Classic" else smooth(0.106, 0.396, -y)
        return {part: 1 - amt, "Pad" + part[3:]: amt}
    if part.startswith("Ear"):
        tip = smooth(0.081, 0.823 if name == "bunny" else 0.521, y)
        return {part: 1 - tip, "EarTip" + part[3:]: tip}
    if part == "Tail":
        tip = smooth(0.032, 0.372, math.hypot(z, y - 0.016))
        return {part: 1 - tip, "TailTip": tip}
    if part == "Tuft":
        tip = smooth(0.006, 0.199, y)
        return {part: 1 - tip, "TuftTip": tip}
    return {part: 1.0}


def palette(who, part, name, p):
    a = sorted(
        ((k, v) for k, v in weights(who, part, name, p).items() if v > 1e-6),
        key=lambda t: -t[1],
    )
    assert len(a) <= 4
    return a


def hierarchy(root):
    controls = {short(o.name): o for o in root.children_recursive if o.type == "EMPTY"}
    table = {}

    def joint(key, head, parent, axis=(0, 0.145, 0)):
        table[key] = (head, parent, axis)

    joint("Root", (0, -0.114, 0), None, (0, 0.21, 0))
    joint("Pelvis", (0, 0.639, 0), "Root", (0, 0.411, 0))
    joint("Waist", (0, 0.846, 0), "Pelvis", (0, 0.204, 0))
    joint("Tummy", (0, 1.05, 0), "Waist", (0, 0.214, 0))
    joint("Chest", (0, 1.264, 0), "Tummy", (0, 0.306, 0))
    joint("Belly", (0, 0.974, 0.26), "Waist", (0, 0.01, 0.245))
    joint("Neck", (0, 1.57, 0), "Chest", (0, 0.153, 0.038))
    joint("Face", (0, 1.723, 0.038), "Neck", (0, 0.61, 0))

    def under(key, parent, axis):
        if key in controls:
            joint(
                key,
                game(
                    controls[key].matrix_world.translation
                    - root.matrix_world.translation
                ),
                parent,
                axis,
            )

    for side in ["-1", "1"]:
        sign = int(side)
        joint(
            "Cheek" + side,
            (sign * 0.443, 2.111, 0.557),
            "Face",
            (sign * 0.116, 0.004, 0.067),
        )
        under("Arm" + side, "Chest", (0, -0.52, 0))
        under("Elbow" + side, "Arm" + side, (0, -0.486, 0))
        under("Paw" + side, "Elbow" + side, (0, -0.133, 0))
        under("Leg" + side, "Pelvis", (0, -0.291, 0))
        joint("Pad" + side, (sign * 0.32, 0.286, 0), "Leg" + side, (0, -0.206, 0.014))
        if root.name != "Chirp":
            under("Ear" + side, "Face", (0, 0.181, 0))
            v = table["Ear" + side][0]
            joint(
                "EarTip" + side,
                (v[0], v[1] + 0.2, v[2]),
                "Ear" + side,
                (0, 0.29 if root.name == "Mochi" else 0.147, 0),
            )
    under("Tail", "Pelvis", (0, 0.024, -0.19))
    joint("TailTip", (0, 0.818, -0.687), "Tail", (0, 0.144, -0.111))
    under("Jaw", "Face", (0, -0.045, controls["Jaw"]["lip"][2]))
    under("Tongue", "Jaw", (0, 0.024, 0.145))
    under("BillLower", "Jaw", (0, -0.02, 0.29))
    for key in ("Eyes", "Lids", "Bill", "Tuft", "Bow"):
        under(
            key,
            "Ear-1" if key == "Bow" else "Face",
            (0, 0.103, 0) if key == "Tuft" else (0, 0, 0.105),
        )
    if "Tuft" in table:
        x, y, z = table["Tuft"][0]
        joint("TuftTip", (x, y + 0.063, z), "Tuft", (0, 0.132, 0))
    return table


def animate(rig, who):
    # Independent, editable target actions. World impacts are solved in Rapier.
    anim = rig.animation_data_create()

    def clip(label, frames, pose):
        action = bpy.data.actions.new(who + "_" + label)
        action.use_fake_user = True
        anim.action = action
        for f in range(1, frames + 1):
            t = (f - 1) / (frames - 1)
            targets = pose(t)
            for k, values in targets.items():
                if k not in rig.pose.bones:
                    continue
                b = rig.pose.bones[k]
                b.rotation_mode = "QUATERNION"
                # Rotations below are around axes in model space.
                rot = (
                    Matrix.Rotation(values[0], 3, "X")
                    @ Matrix.Rotation(values[1], 3, "Z")
                    @ Matrix.Rotation(-values[2], 3, "Y")
                )
                base = b.bone.matrix_local.to_3x3()
                b.rotation_quaternion = (base.transposed() @ rot @ base).to_quaternion()
                b.keyframe_insert("rotation_quaternion", frame=f, group=k)
                if len(values) > 3:
                    b.location = base.transposed() @ vec(values[3:6])
                    b.keyframe_insert("location", frame=f, group=k)
                if len(values) > 6:
                    amt = values[6]
                    b.scale = (amt**-0.5, amt, amt**-0.5)
                    b.keyframe_insert("scale", frame=f, group=k)
        anim.action = None
        for b in rig.pose.bones:
            b.matrix_basis = Matrix.Identity(4)
        track = anim.nla_tracks.new()
        track.name = action.name
        track.strips.new(action.name, 1, action)
        track.mute = True

    sin, pi = math.sin, math.pi

    def stride(t, speed=1.0):
        u = sin(t * 2 * pi)
        w = sin(t * 2 * pi - 0.43)
        return {
            "Root": (0, 0, 0, u * 0.044, 0.031 * (1 + sin(t * 4 * pi)), 0),
            "Pelvis": (0.031 * speed, -0.152 * u * speed, 0.053 * w),
            "Waist": (0.097 * speed, 0.103 * w * speed, -0.019 * w),
            "Chest": (0.099 * speed, 0.246 * w * speed, 0.044 * w),
            "Tummy": (0, 0, 0, 0, 0, 0, 1 + 0.017 * speed * math.cos(4 * pi * t)),
            "Face": (-0.099 * speed, -0.126 * u, -0.063 * u),
            "Leg1": (-0.594 * u * speed, 0, 0.06),
            "Leg-1": (0.594 * u * speed, 0, -0.06),
            "Arm1": (0.745 * w * speed, 0, 0.207),
            "Arm-1": (-0.745 * w * speed, 0, -0.207),
            "Elbow1": (-0.33, 0, 0),
            "Elbow-1": (-0.33, 0, 0),
            "Tail": (0.127 * math.cos(4 * pi * t), 0.24 * w, 0),
        }

    def punch(t, sign):
        def pulse(start, peak, release, end):
            return smooth(start, peak, t) * (1 - smooth(release, end, t))

        wind = pulse(0, 0.125, 0.13, 0.27)
        foot = pulse(0.055, 0.23, 0.36, 0.79)
        hip = pulse(0.083, 0.28, 0.402, 0.88)
        rib = pulse(0.119, 0.34, 0.44, 0.94)
        arm = pulse(0.16, 0.35, 0.39, 0.78)
        late = pulse(0.32, 0.51, 0.53, 1)
        d = str(sign)
        return {
            "Pelvis": (
                0.06 * foot,
                sign * (0.15 * wind - 0.32 * foot),
                sign * (0.075 * wind - 0.13 * hip),
            ),
            "Waist": (
                0.11 * hip,
                sign * (0.106 * wind - 0.177 * hip),
                -sign * 0.063 * hip,
            ),
            "Tummy": (0, 0, 0, 0, 0, 0, 1 - 0.058 * wind + 0.036 * foot),
            "Chest": (
                0.134 * rib - 0.113 * wind,
                sign * (0.163 * wind - 0.336 * rib - 0.162 * late),
                -sign * 0.133 * rib,
            ),
            "Arm" + d: (
                -1.57 * arm + 0.534 * wind - 0.274 * late,
                -sign * 0.12 * arm,
                sign * (0.173 + 0.207 * wind),
            ),
            "Elbow" + d: (-0.124 - 0.69 * wind - 0.63 * late, 0, 0),
            "Leg" + d: (-0.34 * foot, 0, 0.044 * sign),
            "Leg" + str(-sign): (0.24 * rib, 0, -0.063 * sign),
            "Face": (
                -0.187 * arm,
                sign * (0.527 * rib - 0.242 * wind),
                0.127 * sign * late,
            ),
            "Arm" + str(-sign): (
                0.61 * rib - 0.421 * wind,
                0,
                -sign * (0.202 + 0.29 * rib),
            ),
            "Root": (
                0,
                0,
                0,
                sign * (0.146 * hip - 0.093 * wind),
                -0.126 * wind - 0.043 * late,
                0.201 * foot - 0.117 * wind,
            ),
        }

    def floor_push(t, sign):
        fold = 1 - smooth(0.21, 0.94, t)
        push = smooth(0, 0.29, t) * (1 - smooth(0.37, 0.92, t))
        tuck = sin(pi * t)
        return {
            "Root": (
                sign * 1.47 * fold,
                0,
                0.35 * push,
                0,
                -0.403 * fold - 0.095 * tuck,
                0,
            ),
            "Pelvis": (-0.28 * tuck, 0, -0.25 * push),
            "Waist": (0.26 * tuck, 0.21 * push, 0),
            "Chest": (0.27 * tuck, -0.15 * push, 0),
            "Face": (-sign * 0.32 * tuck, 0, 0),
            **{
                "Arm" + str(s): (
                    -sign * 1.31 * fold - 0.55 * push,
                    0,
                    s * (0.22 + 0.43 * fold),
                )
                for s in (-1, 1)
            },
            **{"Elbow" + str(s): (-0.67 * push, 0, 0) for s in (-1, 1)},
            **{
                "Leg" + str(s): (-0.88 * tuck - 0.29 * fold, 0, s * 0.265 * fold)
                for s in (-1, 1)
            },
        }

    clip("Push_Up", 25, lambda t: floor_push(t, 1))
    clip("Roll_Up", 27, lambda t: floor_push(t, -1))

    def leap(t):
        flight = max(0, sin(pi * (t - 0.132) / 0.73))
        crouch = math.exp(-(((t - 0.11) / 0.074) ** 2)) + 0.74 * math.exp(
            -(((t - 0.87) / 0.076) ** 2)
        )
        return {
            "Root": (0, 0, 0, 0, 1.14 * flight - 0.133 * crouch, 0),
            "Pelvis": (0, 0, 0, 0, 0, 0, 1 - 0.106 * crouch + 0.046 * flight),
            "Arm1": (-0.32 * flight, 0, 0.2 + 0.8 * flight),
            "Arm-1": (-0.36 * flight, 0, -0.2 - 0.8 * flight),
            "Leg1": (-0.64 * flight, 0, 0.2 * flight),
            "Leg-1": (0.38 * flight, 0, -0.18 * flight),
            "Tummy": (0.224 * crouch, 0, 0),
        }

    clip(
        "Breath",
        61,
        lambda t: {
            "Tummy": (
                0.017 * sin(2 * pi * t),
                0,
                0,
                0,
                0,
                0,
                1 + 0.015 * sin(2 * pi * t),
            ),
            "Face": (-0.056, 0.122 * sin(2 * pi * t), 0.058 * sin(2 * pi * t)),
            "Belly": (0, 0, 0, 0, 0, 0.022 * sin(2 * pi * t)),
        },
    )
    clip("Walk", 23, lambda t: stride(t, 0.61))
    clip("Run", 13, stride)
    clip("Strike_L", 13, lambda t: punch(t, -1))
    clip("Strike_R", 13, lambda t: punch(t, 1))
    clip("Jump_Land", 31, leap)

    def carry(t):
        a = sin(pi * t) ** 0.75
        return {
            "Tummy": (-0.148 * a, 0, 0),
            "Arm1": (-1.96 * a, 0, 0.213),
            "Arm-1": (-1.96 * a, 0, -0.213),
            "Elbow1": (-0.347 * a, 0, 0),
            "Elbow-1": (-0.367 * a, 0, 0),
            "Root": (0, 0, 0, 0, -0.064 * a, 0),
        }

    clip("Lift", 41, carry)

    def seat(t):
        k = t * t * (3 - 2 * t)
        return {
            "Tummy": (0.294 * sin(pi * t) - 0.081 * k, 0, 0),
            "Root": (0, 0, 0, 0, 0.915 * k, -1.18 * k),
            "Leg1": (-0.435 * k, 0, 0.035, 0, -0.065 * k, 0.412 * k),
            "Leg-1": (-0.435 * k, 0, -0.035, 0, -0.065 * k, 0.412 * k),
            "Arm1": (-0.247 * k, 0, 0.177),
            "Arm-1": (-0.241 * k, 0, -0.177),
        }

    clip("Sit", 23, seat)
    clip("Rise", 23, lambda t: seat(1 - t))
    clip(
        "Cast",
        39,
        lambda t: {
            "Tummy": (-0.183 * sin(2 * pi * t), 0.144 * sin(2 * pi * t), 0),
            "Face": (0.114 * sin(pi * t), 0, 0),
            "Arm1": (-0.593 - 0.825 * sin(pi * t), -0.362, 0.172),
            "Arm-1": (-0.686 - 0.854 * sin(pi * t), 0.301, -0.241),
            "Elbow-1": (-0.521, 0, 0),
            "Elbow1": (-0.799, 0, 0),
        },
    )


def build(root):
    oral_weights[root.name] = {}
    table = hierarchy(root)
    data = bpy.data.armatures.new(root.name + "Rig")
    rig = bpy.data.objects.new(root.name + "Rig", data)
    bpy.context.collection.objects.link(rig)
    rig.location = root.location
    rig.show_in_front = True
    data.display_type = "BBONE"
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for k, (p, parent, d) in table.items():
        b = data.edit_bones.new(k)
        b.head = vec(p)
        b.tail = b.head + vec(d)
        if parent:
            b.parent = data.edit_bones[parent]
        b.bbone_x = b.bbone_z = 0.027
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()
    for o in list(root.children_recursive):
        if o.type != "MESH":
            continue
        world = o.matrix_world.copy()
        parent = short(o.parent.name)
        name = short(o.name)
        if parent.startswith("Ear") and root.name == "Mochi":
            name = "bunny"
        o.parent = rig
        o.matrix_parent_inverse = Matrix.Identity(4)
        o.matrix_world = world
        if parent == "Tummy":
            jaw = o.data.attributes["jaw"].data
            tongue = o.data.attributes["tongue"].data
            oral_weights[root.name] = {
                game(v.co): (jaw[v.index].value, tongue[v.index].value)
                for v in o.data.vertices
                if jaw[v.index].value > 0
            }
        groups = {}
        for v in o.data.vertices:
            for k, w in palette(root.name, parent, name, game(v.co)):
                assert k in table, (k, o.name)
                if k not in groups:
                    groups[k] = o.vertex_groups.new(name=k)
                groups[k].add([v.index], w, "REPLACE")
        a = o.modifiers.new("Stuffing", "ARMATURE")
        a.object = rig
        a.use_deform_preserve_volume = True
        o["control"] = parent
        o.name = root.name + "_" + o.name
    for o in list(root.children_recursive):
        if o.type == "EMPTY":
            bpy.data.objects.remove(o, do_unlink=True)
    who = root.name
    bpy.data.objects.remove(root, do_unlink=True)
    animate(rig, who)
    return table


tables = {}
for who in (species if extra else ["Corgi", "Mochi", "Panda", "Chirp"]):
    o = bpy.data.objects[who]
    if who in species:
        tables[who] = build(o)
    else:
        for c in list(o.children_recursive) + [o]:
            bpy.data.objects.remove(c, do_unlink=True)
scene.frame_set(1)
for o in scene.objects:
    if o.type == "MESH" and (
        "Puff." in o.name or "_Lids" in o.name or o.name.endswith("_Puff")
    ):
        o.hide_set(True)
        o.hide_render = True
bpy.ops.wm.save_as_mainfile(filepath=str(folder / ("Friends.blend" if extra else "BayRig.blend")), compress=True)
# The interchange GLB shows the standard leg and open eyes. The editable
# .blend retains both skins and eyelids, as does the compact web GLB.
for o in scene.objects:
    if o.type == "ARMATURE":
        for track in o.animation_data.nla_tracks:
            track.mute = False
bpy.ops.export_scene.gltf(
    filepath=str(folder / ("Friends.glb" if extra else "BayRig.glb")),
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
# Embed the same weight field directly into the original indexed vertex
# order. No position, colour or normal attribute is resampled or repacked.
raw = original.read_bytes()
i = struct.unpack_from("<I", raw, 12)[0] + 20
doc = json.loads(raw[20:i])
data = bytearray(raw[i + 8 :])


def add(raw, normalized=False):
    v = len(doc["bufferViews"])
    doc["bufferViews"].append(
        dict(buffer=0, byteOffset=len(data), byteLength=len(raw), target=34962)
    )
    data.extend(raw)
    a = len(doc["accessors"])
    doc["accessors"].append(
        dict(
            bufferView=v,
            componentType=5121,
            count=len(raw) // 4,
            type="VEC4",
            normalized=normalized,
        )
    )
    return a


def visit(index, who, parent=""):
    n = doc["nodes"][index]
    name = short(n["name"])
    if "mesh" in n and parent.startswith(
        ("Arm", "Leg", "Tummy", "Ear", "Tail", "Tuft")
    ):
        prim = doc["meshes"][n["mesh"]]["primitives"][0]
        at = prim["attributes"]
        a = doc["accessors"][at["POSITION"]]
        v = doc["bufferViews"][a["bufferView"]]
        pos = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        names = []
        ids = bytearray()
        ws = bytearray()
        typ = "bunny" if who == "Mochi" and parent.startswith("Ear") else name
        for j in range(a["count"]):
            p = struct.unpack_from(
                "<fff", raw, i + 8 + pos + v.get("byteStride", 12) * j
            )
            vals = palette(who, parent, typ, p)
            keys = [k for k, w in vals]
            for k in keys:
                if k not in names:
                    names.append(k)
            l = [round(w * 255) for k, w in vals]
            l[0] += 255 - sum(l)
            ids.extend([names.index(k) for k in keys] + [0] * (4 - len(keys)))
            ws.extend(l + [0] * (4 - len(l)))
        if parent == "Tummy" and who != "Chirp":
            assert "Jaw" in names and "Tongue" in names, (who, names)
        at["_FURJOINTS"] = add(ids)
        at["_FURWEIGHTS"] = add(ws, True)
        n.setdefault("extras", {})["plushBones"] = names
    for c in n.get("children", []):
        visit(c, who, name)


for k in doc["scenes"][0]["nodes"]:
    name = doc["nodes"][k]["name"]
    if name in tables:
        doc["nodes"][k].setdefault("extras", {})["anchors"] = {
            k: [round(a, 7) for a in v[0]] for k, v in tables[name].items()
        }
        visit(k, name)
doc["buffers"][0]["byteLength"] = len(data)
out = json.dumps(doc, separators=(",", ":")).encode()
out += b" " * (-len(out) % 4)
packed = (
    struct.pack("<4sIII4s", b"glTF", 2, 28 + len(out) + len(data), len(out), b"JSON")
    + out
    + struct.pack("<I4s", len(data), b"BIN\0")
    + data
)
if extra:
    import gzip
    (folder.parent / "public" / "friends.bin").write_bytes(gzip.compress(packed,mtime=0))
else:
    (folder.parent / "public" / "crew.glb").write_bytes(packed)
print("RIG OK", list(tables), len(packed))
