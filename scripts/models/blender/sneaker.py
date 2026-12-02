# Deja un solo tenis de baloncesto, sin hilos de costura ni logo, con materiales por zona, y lo exporta a GLB
import bpy, sys
from mathutils import Vector
out = sys.argv[sys.argv.index("--") + 1]

def center(o):
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return sum(pts, Vector()) / 8

# 1) fuera: cámaras, hilos de costura (cientos de miles de caras) y la franja de la marca
for o in list(bpy.data.objects):
    n = o.name
    if o.type != "MESH" or n.startswith("Cylinder") or n.startswith("MAIN THREAD") or n.startswith("Nike"):
        bpy.data.objects.remove(o, do_unlink=True)

# 2) un solo zapato: se separan por el eje en que más se alejan las dos suelas
a, b = center(bpy.data.objects["Sole"]), center(bpy.data.objects["Sole.003"])
axis = max(range(3), key=lambda i: abs(a[i] - b[i]))
mid = (a[axis] + b[axis]) / 2
keep_side = a[axis] > mid
for o in list(bpy.data.objects):
    if (center(o)[axis] > mid) != keep_side:
        bpy.data.objects.remove(o, do_unlink=True)
print("EJE", axis, "objetos", len(bpy.data.objects))

# 3) materiales por zona (los nombres los lee src/three/gltf.ts)
zones = {}
def zone(mat_name, obj_name):
    if obj_name.startswith("Lace"): return "lace"
    if mat_name.startswith("sole"): return "sole"
    if mat_name.startswith("Cushion"): return "lining"
    return "upper"
for o in bpy.data.objects:
    for slot in o.material_slots:
        z = zone(slot.material.name if slot.material else "", o.name)
        if z not in zones:
            m = bpy.data.materials.new(z)  # si el nombre ya existe Blender agrega .00x; build-sneaker.mjs lo limpia
            m.use_nodes = False
            zones[z] = m
        slot.material = zones[z]
for o in bpy.data.objects:
    print("KEEP", o.name, len(o.data.polygons), [s.material.name for s in o.material_slots])

bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_yup=True, export_image_format="NONE", export_materials="EXPORT")
print("EXPORTED", out)
