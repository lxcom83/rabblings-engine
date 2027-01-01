"""Rabblings Engine: a contact sheet of our plane models. Our own code.

Loads each <slug>.glb (as tools/rabblings_plane.py exports them) and renders it three ways with Cycles on the processor: from
ahead and above, from the side and from overhead (the last two without perspective, to lay against a published three-view).
The pictures are put together in one sheet, a row a plane.

  python3 tools/rabblings_plane_sheet.py -- <folder of .glb> <sheet.png> [slug ...] [--lod] [--px 560]
      [--views quarter,side,top,front,rear]   which views, in order (front: from dead ahead, without perspective)
      [--beside picture.jpg]                  a picture (a concept, a three-view) set at the left of each row, to compare
"""
import bpy, math, os, sys
from mathutils import Vector

def scene_setup(px, py, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
    sc.cycles.use_denoising = False; sc.cycles.max_bounces = 3; sc.render.resolution_x = px; sc.render.resolution_y = py
    sc.render.film_transparent = False; sc.render.image_settings.file_format = 'PNG'; sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .70, .80, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.2; sun.data.angle = .05
    sun.rotation_euler = (math.radians(48), 0, math.radians(-40)); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    return sc, cam

def look(cam, eye, at):
    cam.location = eye; d = Vector(at)-Vector(eye); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

def main():
    a = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    lod = '--lod' in a; px = int(a[a.index('--px')+1]) if '--px' in a else 560
    views = a[a.index('--views')+1].split(',') if '--views' in a else ['quarter', 'side', 'top']
    beside = a[a.index('--beside')+1] if '--beside' in a else None
    a = [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i-1] not in ('--px', '--views', '--beside'))]
    folder, out = a[0], a[1]; slugs = a[2:] or sorted(f[:-4] for f in os.listdir(folder) if f.endswith('.glb') and not f.endswith('_lod1.glb'))
    py = int(px*.62); sc, cam = scene_setup(px, py, 20); tmp = os.path.join(os.path.dirname(out) or '.', '_sheet'); os.makedirs(tmp, exist_ok=True); tiles = []
    for slug in slugs:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(folder, slug + ('_lod1' if lod else '') + '.glb'))
        obs = [o for o in bpy.data.objects if o not in before]
        pts = [o.matrix_world @ v.co for o in obs if o.type == 'MESH' for v in o.data.vertices]
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        c = (lo+hi)/2; size = max(hi.x-lo.x, hi.y-lo.y); row = []; far = max(size, (hi.z-lo.z)*1.8)   # a tall craft (an airship) seen whole
        for k, view in enumerate(views):
            if view == 'quarter': cam.data.type = 'PERSP'; cam.data.lens = 55; look(cam, c + Vector((far*.95, far*1.25, far*.55)), c)
            elif view == 'rear': cam.data.type = 'PERSP'; cam.data.lens = 55; look(cam, c + Vector((-far*.95, -far*1.15, far*.45)), c)
            elif view == 'side': cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(size, (hi.z-lo.z)/.62)*1.08; look(cam, c + Vector((40, 0, 0)), c)
            elif view == 'front': cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(hi.x-lo.x, (hi.z-lo.z)/.62)*1.12; look(cam, c + Vector((0, 40, 0)), c)
            else: cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(hi.x-lo.x, (hi.y-lo.y)/.62)*1.12; cam.location = c + Vector((0, 0, 40)); cam.rotation_euler = (0, 0, 0)   # nose up the page
            f = os.path.join(tmp, f'{slug}-{view}.png'); sc.render.filepath = f; bpy.ops.render.render(write_still=True); row.append(f)
        tiles.append(row)
        for o in obs: bpy.data.objects.remove(o, do_unlink=True)
        print('rendered', slug, 'span %.2f length %.2f height %.2f' % (hi.x-lo.x, hi.y-lo.y, hi.z-lo.z))
    import numpy as np
    nv = len(views) + (1 if beside else 0); sheet = np.zeros((py*len(tiles), px*nv, 4), np.float32)
    if beside:                                                      # the picture to compare, fitted into the first tile of every row
        from PIL import Image
        b = Image.open(beside).convert('RGBA'); b.thumbnail((px, py)); t = Image.new('RGBA', (px, py), (255, 255, 255, 255)); t.paste(b, ((px-b.width)//2, (py-b.height)//2))
        bt = np.asarray(t, np.float32)[::-1]/255
        for r in range(len(tiles)): sheet[r*py:(r+1)*py, 0:px] = bt
        tiles = [[None] + row for row in tiles]
    for r, row in enumerate(tiles):
        for k, f in enumerate(row):
            if f is None: continue
            im = bpy.data.images.load(f); im.colorspace_settings.name = 'Non-Color'; px_ = np.array(im.pixels[:], np.float32).reshape(py, px, 4)
            r0 = (len(tiles)-1-r)*py; sheet[r0:r0+py, k*px:(k+1)*px] = px_; bpy.data.images.remove(im)
    im = bpy.data.images.new('sheet', px*nv, py*len(tiles)); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(sheet.ravel()); im.filepath_raw = out; im.file_format = 'PNG'; im.save()
    print('sheet written to', out)

if __name__ == '__main__': main()
