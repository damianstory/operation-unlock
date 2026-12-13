"""Build a standalone basketball lock in a fresh, background Blender. No render calls."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

if not bpy.app.background or "--factory-startup" not in sys.argv:
    raise RuntimeError("Use a fresh background session with --factory-startup")
output = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
if output.suffix != ".blend" or output.exists():
    raise ValueError("Supply a new .blend file path after --")

bpy.context.preferences.filepaths.file_preview_type = "NONE"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.file_preview_type = "NONE"
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "GPU"
scene.cycles.samples = 32
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 768
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.fps = 30
scene.frame_end = 22


def finish(name, rgb, metal=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    mat.diffuse_color = (*rgb, 1)
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = .31
    return mat


ink = finish("Midnight ink", (.012, .014, .042))
brass = finish("Warm brass", (.98, .44, .055), .64)
gold = finish("Polished trim", (1, .74, .23), .53)
pine = finish("Pine enamel", (.012, .21, .13), .17)
orange = finish("Tangerine", (.96, .145, .018))
red = finish("Alignment mark", (.68, .022, .046))

bpy.ops.object.empty_add(type="PLAIN_AXES")
dial = bpy.context.object
dial.name = "Rotating dial"


def piece(name, mat, bevel=.02, parent=None):
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    obj.parent = parent
    if bevel:
        edge = obj.modifiers.new("Rolled edges", "BEVEL")
        edge.width = bevel
        edge.segments = 3
    return obj


def disc(name, radius, z, depth, mat, parent=None, x=0, y=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=radius, depth=depth,
                                       location=(x, y, z))
    return piece(name, mat, min(.028, depth / 3), parent)


def block(name, pos, size, mat, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return piece(name, mat, .023, parent)


# The outer shell and opposing bolts stay independent of the rotating cartridge.
disc("Case outline", 1.63, 0, .38, ink)
disc("Cast bezel", 1.56, .15, .29, brass)
disc("Machined lip", 1.40, .30, .075, gold)
disc("Recess", 1.33, .33, .1, ink)
for side in (-1, 1):
    bolt = block("Latch", (0, 0, -.06), (1.04, .46, .24), brass)
    block("End band", (side * .38, 0, 0), (.09, .48, .26), gold, bolt)
    for frame, offset in [(1, 1.79), (10, 1.79), (15, 1.10), (18, 1.16), (22, 1.16)]:
        bolt.location.x = side * offset
        bolt.keyframe_insert(data_path="location", frame=frame)

for i in range(12):
    a = i * math.tau / 12
    x, y = 1.465 * math.sin(a), 1.465 * math.cos(a)
    disc("Stud", .063, .305, .065, red if i == 0 else gold, x=x, y=y)
disc("Drive", 1.19, .41, .19, brass, dial)
for i in range(24):
    a = i * math.tau / 24
    block("Tooth", (1.2 * math.sin(a), 1.2 * math.cos(a), .46),
          (.135, .17, .12), gold, dial).rotation_euler.z = -a
disc("Enamel", 1.09, .52, .1, pine, dial)
disc("Emblem outline", .825, .6, .09, ink, dial)
disc("Basketball", .77, .66, .09, orange, dial)

# Inlaid grooves follow the face of the basketball.
for edge in (-1, 0, 1, 2):
    curve = bpy.data.curves.new("Seam", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = .022
    curve.bevel_resolution = 3
    path = curve.splines.new("POLY")
    path.points.add(40)
    for i, pt in enumerate(path.points):
        t = (i - 20) / 20
        x, y = (t * .76, 0) if edge == 2 else (edge * (.34 + .28*t*t), t * (.45 if edge else .76))
        pt.co = (x, y, .705, 1)
    seam = bpy.data.objects.new("Basketball seam", curve)
    scene.collection.objects.link(seam)
    curve.materials.append(ink)
    seam.parent = dial

for frame, angle in [(1, -136), (5, -121), (12, 16), (15, 3), (19, 9), (22, 8)]:
    dial.rotation_euler.z = math.radians(angle)
    dial.keyframe_insert(data_path="rotation_euler", frame=frame)

for pos, energy, tint in [((-3, 4, 5), 620, (1, .84, .60)), ((4, 2, 3), 390, (.64, .82, 1)),
                          ((0, -4, 2), 225, (1, .54, .24))]:
    bpy.ops.object.light_add(type="AREA", location=pos)
    lamp = bpy.context.object
    lamp.rotation_euler = (-Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    lamp.data.energy, lamp.data.size, lamp.data.color = energy, 4, tint

bpy.ops.object.camera_add(location=(.75, -1.7, 10))
camera = bpy.context.object
camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
camera.data.type = "ORTHO"
camera.data.ortho_scale = 5.05
scene.camera = camera
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True)
