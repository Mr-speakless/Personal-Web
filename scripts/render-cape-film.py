"""CAPE product film, as transparent PNGs: 33 x 7 views (round x up and down) and four 14-frame close-ups (A sensor, B knit, C center island, D brace).

Blender -b --factory-startup --disable-autoexec "final modle.blend" -P scripts/render-cape-film.py -- <outdir> 1600 1094 64 turn,A,B,C,D
node scripts/encode-cape-film.mjs <outdir>

Opens the product file read-only and never saves it. Existing frames are skipped; `turn:16-3` or `A:13` renders a single frame.
The turn also writes anchors.json: where the leader lines end on each view.
"""
import bpy,bmesh,sys,math,time,json,os
from mathutils import Vector,Matrix
from bpy_extras.object_utils import world_to_camera_view as w2c
out,w,h,spp,shots=sys.argv[sys.argv.index('--')+1:]; w,h,spp=int(w),int(h),int(spp)
sc=bpy.context.scene; r=sc.render; O=bpy.data.objects
r.engine='CYCLES'; sc.cycles.samples=spp; sc.cycles.use_denoising=True; sc.cycles.transparent_max_bounces=32
p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices(); [setattr(d,'use',True) for d in p.devices]; sc.cycles.device='GPU'
r.film_transparent=True; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; r.use_persistent_data=True; r.use_compositing=False; r.use_sequencer=False
for lc in bpy.context.view_layer.layer_collection.children:
    if lc.name in('集合 8','Mada','Cam','Cape'): lc.exclude=True
    if lc.name=='Sensor': lc.exclude=False
O['面光.004'].hide_render=False
for n,e in zip(('面光.001','面光.002','面光.003','面光.004'),(3.6,1.2,.6,.9)): O[n].data.energy=e
fl=bpy.data.lights.new('fill','AREA'); fl.energy=5; fl.size=1.2; fo=bpy.data.objects.new('fill',fl); sc.collection.objects.link(fo); fo.location=(-1.5,.9,1.75); fo.rotation_euler=(Vector((-.03,0,1.45))-fo.location).to_track_quat('-Z','Y').to_euler()
dg=bpy.context.evaluated_depsgraph_get(); dg.update()
def islands(bm):
    seen=set(); res=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v]; seen.add(v); g=[]
        while st:
            x=st.pop(); g.append(x)
            for e in x.link_edges:
                y=e.other_vert(x)
                if y not in seen: seen.add(y); st.append(y)
        res.append(g)
    return res
src=O['分体爆炸侧翼']; W=src.matrix_world.copy()
cy=lambda g:sum((W@v.co).y for v in g)/len(g)
def part(name,test):
    me=bpy.data.meshes.new_from_object(src.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm,geom=[v for g in islands(bm) if not test(g) for v in g],context='VERTS'); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); o.matrix_world=W; sc.collection.objects.link(o); return o
wings=part('w',lambda g:len(g)>5000 or cy(g)<0); lid=part('lid',lambda g:len(g)<5000 and cy(g)>0); src.hide_render=True
s=O['Cube.001']; imu=bpy.data.objects.new('imu',bpy.data.meshes.new_from_object(s.evaluated_get(dg),depsgraph=dg)); sc.collection.objects.link(imu); s.hide_render=True
co=[v.co for v in imu.data.vertices]; mid=Vector([(min(c[i] for c in co)+max(c[i] for c in co))/2 for i in range(3)]); L=max(max(c[i] for c in co)-min(c[i] for c in co) for i in range(3))
C=Matrix(((1,0,0),(0,0,-1),(0,1,0))); R3=Matrix.Rotation(math.pi/2,3,'Y')@Matrix.Rotation(math.pi/2,3,'Z')   # tuned earlier in y-up space
RB=(C@R3@C.transposed()).to_4x4(); S=Matrix.Scale(.019/L,4); imu.data.transform(Matrix.Translation(-mid))
alpha=[]
for m in ('白色布面','白色','深色布面','深深色布面','底部网面披风.001'):
    for n in bpy.data.materials[m].node_tree.nodes:
        if n.type=='BSDF_PRINCIPLED':
            i=n.inputs['Alpha']; alpha.append((bpy.data.materials[m].node_tree,i,i.default_value,[l.from_socket for l in i.links]))
def solid(k):
    for nt,i,v,ls in alpha:
        for l in list(i.links): nt.links.remove(l)
        if k>=1:
            i.default_value=v
            for f in ls: nt.links.new(f,i)
        else: i.default_value=k
cam=bpy.data.objects.new('orbit',bpy.data.cameras.new('orbit')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.sensor_fit='VERTICAL'; cam.data.angle=math.radians(24); cam.data.clip_start=.01
r.resolution_x,r.resolution_y,r.resolution_percentage=w,h,100
HOME=(-34,18,.95,(-.03,0,1.452))
END={'A':(-60,14,.36,(-.13,.112,1.455)),'B':(-36,6,.36,(-.09,.105,1.42)),'C':(-16,20,.5,(-.09,.002,1.53)),'D':(-34,26,.95,(-.03,0,1.462))}
ANCH={'A':(-.119,.115,1.457),'B':(-.088,.09,1.40),'C':(-.103,-.012,1.535),'D':(-.045,.165,1.55)}
def view(v):
    y,pt=math.radians(v[0]),math.radians(v[1]); d=Vector((-math.cos(y)*math.cos(pt),-math.sin(y)*math.cos(pt),math.sin(pt)))
    cam.location=Vector(v[3])+d*v[2]; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
ez=lambda t:t*t*(3-2*t)
def pose(o,dim):
    lid.matrix_world=Matrix.Translation((-.036*o,.006*o,.004*o))@W
    imu.hide_render=o<.02; imu.matrix_world=Matrix.Translation((-.113-.016*o,.115+.003*o,1.457))@RB@S; solid(1-dim*.88)
view(HOME); pose(0,0); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
def hit(x,y):
    fr=cam.data.view_frame(scene=sc); a=[cam.matrix_world@v for v in fr]; xs=lambda u,v:(a[1]+(a[0]-a[1])*0)
    tr,br,bl,tl=a; q=tl+(tr-tl)*x+(bl-tl)*y; d=(q-cam.location).normalized(); ok,loc,_,_,ob,_=sc.ray_cast(dg,cam.location,d); print('T hit',ok,ob and ob.name,[round(c,3) for c in loc]); return tuple(loc)
ANCH['A']=hit(.323,.255); ANCH['D']=hit(.716,.235)
YAWS=[-74+2.5*i for i in range(33)]; PITCH=[6,10,14,18,22,26,30]; K=14; pts={}
def shoot(f,tag,one):
    if os.path.exists(f) and not one: return
    r.filepath=f; t0=time.time(); bpy.ops.render.render(write_still=True); print('T',tag,round(time.time()-t0,1),flush=True)
for shot in shots.split(','):
    nm,_,one=shot.partition(':')
    if nm=='turn':
        for y in range(len(YAWS)):
            for p in range(len(PITCH)):
                if one and one!=f'{y}-{p}': continue
                cam.data.shift_x=0; view((YAWS[y],PITCH[p])+HOME[2:]); pose(0,0); bpy.context.view_layer.update()
                pts[f'{y}-{p}']=[[round(c.x,3),round(1-c.y,3)] for c in (w2c(sc,cam,Vector(ANCH[k])) for k in 'ABCD')]
                shoot(f'{out}/turn-{y:02d}-{p}.png',f'turn {y} {p}',one)
        if not one: json.dump([[pts[f'{y}-{p}'] for p in range(len(PITCH))] for y in range(len(YAWS))],open(out+'/anchors.json','w'))
    else:
        for i in range(K) if not one else [int(one)]:
            t=ez((i+1)/K); a,b=HOME,END[nm]; view(tuple(a[j]+(b[j]-a[j])*t for j in range(3))+(tuple(a[3][j]+(b[3][j]-a[3][j])*t for j in range(3)),))
            cam.data.shift_x={'A':-.07,'B':-.05}.get(nm,0)*t
            q=ez(min(1,max(0,((i+1)/K-.35)/.65))); pose(q if nm=='A' else 0, q if nm=='D' else 0); bpy.context.view_layer.update()
            shoot(f'{out}/{nm}-{i:02d}.png',f'{nm} {i}',one)
print('T done')
