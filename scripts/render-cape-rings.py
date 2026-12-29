"""Glossy rings of the practice record, one PNG per colour. Blender -b --factory-startup -P rings.py -- <outdir>"""
import bpy,sys,math
from mathutils import Vector
out=sys.argv[sys.argv.index('--')+1]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; r=sc.render; r.engine='CYCLES'; sc.cycles.samples=128; sc.cycles.use_denoising=True
p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices(); [setattr(d,'use',True) for d in p.devices]; sc.cycles.device='GPU'
r.film_transparent=True; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; r.resolution_x=r.resolution_y=640; sc.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.62
def light(at,e,s):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=s; o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=at; o.rotation_euler=(-Vector(at)).to_track_quat('-Z','Y').to_euler()
light((-2.2,2.6,2.6),95,1.2); light((2.5,-2,3),12,3)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=2; cam.location=(0,0,5)
lin=lambda c:tuple((v/255/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4) for v in c)+(1,)
def ring(R,c):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=.066,major_segments=256,minor_segments=48); o=bpy.context.object; bpy.ops.object.shade_smooth()
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree.nodes['Principled BSDF']; n.inputs['Base Color'].default_value=lin(c); n.inputs['Roughness'].default_value=.28; o.data.materials.append(m); return o
R=(.88,.72,.56)
for name,parts in (('track',[(x,(246,240,238)) for x in R]),('neck',[(R[0],(247,222,70))]),('shoulder',[(R[1],(245,158,112))]),('back',[(R[2],(245,120,124))])):
    os_=[ring(*q) for q in parts]; r.filepath=f'{out}/ring-{name}.png'; bpy.ops.render.render(write_still=True); [bpy.data.objects.remove(o) for o in os_]; print('T',name)
