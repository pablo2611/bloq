import bpy, bmesh, json, sys, math
from math import pi, sin, cos, radians, degrees, atan2, asin
from mathutils import Vector, Euler, Matrix
from functools import lru_cache
from PIL import Image
from pathlib import Path

land = json.loads(Path('land.json').read_text())
studio=json.loads(Path(__file__).with_name('materials.json').read_text())
white,gold,yellow,orange,red,blue,navy,grass=[studio['palette'][name] for name in ('white','gold','yellow','orange','red','blue','navy','grass')]
zero=Vector((0,0,0))
identity=Matrix.Identity(3)
view=Euler((radians(studio['camera']['inclination']),0,radians(studio['camera']['azimuth']))).to_matrix()

@lru_cache(None)
def plastic(hexcode):
    material=bpy.data.materials.new(hexcode)
    material.use_nodes=True
    shader=material.node_tree.nodes.get('Principled BSDF')
    rgb=[(int(hexcode[index:index+2],16)/255)**2.2 for index in (0,2,4)]
    shader.inputs['Base Color'].default_value=(*rgb,1)
    shader.inputs['Roughness'].default_value=.245
    shader.inputs['Coat Weight'].default_value=studio['plastic']['coat']
    return material

@lru_cache(None)
def geometry(size,tint,cylinder):
    mesh=bpy.data.meshes.new('ABS')
    body=bmesh.new()
    if cylinder:
        bmesh.ops.create_cone(body,cap_ends=True,segments=28,radius1=.5,radius2=.5,depth=1)
    else:
        bmesh.ops.create_cube(body,size=1)
    bmesh.ops.scale(body,vec=size,verts=list(body.verts))
    body.normal_update()
    edges=[edge for edge in body.edges if edge.calc_face_angle()>.5]
    bmesh.ops.bevel(body,geom=edges,offset=min(min(size)*.12,max(size)*.034),segments=3,affect='EDGES')
    body.to_mesh(mesh)
    body.free()
    mesh.materials.append(plastic(tint))
    return mesh

def shape(point,size,tint,frame=identity,cylinder=False):
    mesh=geometry(tuple(round(value,5) for value in size),tint,cylinder)
    obj=bpy.data.objects.new('Piece',mesh)
    obj.location=point
    obj.rotation_euler=frame.to_euler()
    scene.collection.objects.link(obj)

def block(point,size,tint,columns=1,rows=1,frame=identity):
    shape(point,size,tint,frame)
    if not columns:return
    width,depth,height=size
    pitch=min(width/columns,depth/rows)
    for column in range(columns):
        for row in range(rows):
            offset=Vector((width*((column+.5)/columns-.5),depth*((row+.5)/rows-.5),height*.5+.087*pitch))
            diameter=pitch*studio['stud']['diameter']
            shape(Vector(point)+frame@offset,(diameter,diameter,pitch*studio['stud']['height']),tint,frame,True)

def ball(center,radius,bands,body):
    pitch=pi*radius/bands
    for row in range(bands):
        angle=pi*(row+.5)/bands
        count=max(4,round(2*bands*sin(angle)))
        for col in range(count):
            lon=2*pi*(col+.5)/count
            frame=Euler((angle,0,lon)).to_matrix()
            axis=frame.col[2]
            lift=0
            tint=body
            if body=='atlas':
                latitude=90-degrees(angle)
                longitude=(degrees(lon)-10+180)%360-180
                strip=land[min(719,int((90-latitude)*4))]
                continent=any(first<=(longitude+180)*4<last for first,last,code in strip)
                tint='0976e9' if row%4 else '0982f0'
                if continent:
                    tint='61c52b' if row%4 else '79d831'
                    lift=.18
                if abs(latitude)>74:tint=white
            if body=='moon':
                tint='e1e6f0' if row%4 else 'd4dae6'
                for latitude,position,span in [(46,6,21),(65,58,15),(36,80,13),(5,14,19),(23,-25,11),(20,45,8)]:
                    crater=Euler((radians(90-latitude),0,radians(position))).to_matrix().col[2]
                    ratio=degrees(axis.angle(crater))/span
                    if ratio<1:tint='8b97ac';lift=-.18
                    elif ratio<1.32:tint=white;lift=.13
            if body=='sun':tint=gold if row%4==0 else yellow
            if body=='saturn':tint=['ea8140','ffc774','ffda97'][row%3]
            block(Vector(center)+axis*(radius-pitch*(.34-lift)),(2*pi*radius*sin(angle)/count*.994,pitch*.99,pitch*.74),tint,1,1,frame)

def hoop(center,radius,width,tint,frame=identity):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius,minor_radius=width,major_segments=96,minor_segments=10,location=center,rotation=frame.to_euler())
    bpy.context.object.data.materials.append(plastic(tint))

def rays(center,radius):
    for index in range(12):
        angle=index*pi/6
        frame=view@Euler((0,0,angle)).to_matrix()
        block(Vector(center)+frame.col[1]*radius*1.19,(.255*radius,.43*radius,.255*radius),gold if index%2 else orange,1,2,frame)

def build(name):
    if name=='atlas':ball(zero,5,23,'atlas')
    if name=='air':
        sun=view@Vector((-2.3,.65,-1.3))
        rays(sun,2.7)
        ball(sun,2.7,12,'sun')
        ball(view@Vector((2.1,-.87,2.1)),2.77,15,'moon')
    if name=='space':
        plane=Euler((radians(17),radians(-18),0)).to_matrix()
        ball(zero,2.05,10,'sun')
        for distance in [3.1,4.45,5.85]:hoop(zero,distance,.07,'9186eb',plane)
        for distance,angle,radius,tint in [(3.1,181,.61,red),(4.45,119,.88,'35b5ff'),(4.45,325,.73,'4883fb'),(5.85,225,1.18,'atlas'),(5.85,30,1.18,'saturn'),(5.85,153,.61,'ad66e6'),(5.85,288,.53,'39bfb1')]:
            point=plane@Vector((distance*cos(radians(angle)),distance*sin(radians(angle)),0))
            ball(point,radius,8,tint)
            if tint=='saturn':hoop(point,1.71,.21,'ffc95c',Euler((0,.36,.1)).to_matrix())
    if name=='quakes':
        for row,split in enumerate([4,4,5,4,5,6,5,6]):
            shape((split-5,row-3.5,-2.55),(1.7,1,.32),'281c28',identity)
            for col in range(10):
                side=col>=split
                across=col-4.5+(.76 if side else -.76)
                depth=row-3.5
                level=-.8 if side else 0
                for index,tint in enumerate(['623823','bd6937','f6b957','965032',grass]):
                    if index<4 and (col+1+row*2)%4==index:tint=['845037','d48c4c','eb9c37','ad6533'][index]
                    block((across,depth,level+index*.55-2.2),(.994,.994,.548),tint,int(index==4))
        for radius in [1.38,2.45,3.55]:hoop((0,0,.6),radius,.16,red)
        shape((0,0,.48),(1.45,1.45,.4),red,identity,True)
        shape((0,0,1.58),(.56,.56,2.2),red,identity,True)
        for offset,diameter,thickness,tint in [(0,2.42,.84,red),(.46,1.27,.18,white),(.6,.7,.17,red)]:
            shape(Vector((0,0,2.98))+view.col[2]*offset,(diameter,diameter,thickness),tint,view,True)
    if name in ('clear','night'):
        if name=='clear':rays(zero,3)
        ball(zero,3,15,'moon' if name=='night' else 'sun')
    if name in ('weather','partly','evening','overcast','rain','snow'):
        point=view@Vector((1.4,1.35,-2))
        if name in ('weather','partly'):
            rays(point,2.28)
            ball(point,2.28,10,'sun')
        if name=='evening':ball(point,2.28,12,'moon')
        for layer,(left,count) in enumerate([(-4,8),(-4,8),(-3,6),(-2,3)]):
            for col in range(left,left+count):
                block((col+.5,-.5,layer*.8-.75),(.986,2.97,.79),white if layer else 'c5ddfa',1,3)
        if name in ('weather','rain','snow'):
            for col in [-3,-1,1,3]:
                block((col,-.5,-2.29),(.52,.63,.6 if name=='snow' else 1.39),white if name=='snow' else blue,1,1,Euler((0,.28,0)).to_matrix())

def render(name):
    global scene
    geometry.cache_clear()
    plastic.cache_clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.render.film_transparent=True
    scene.render.resolution_x=scene.render.resolution_y=600
    scene.cycles.samples=8
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=3
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Very High Contrast'
    scene.world=bpy.data.worlds.new('Softbox')
    scene.world.color=(.67,.73,.86)
    build(name)
    bpy.context.view_layer.update()
    coords=[view.transposed()@(obj.matrix_world@Vector(corner)) for obj in scene.objects for corner in obj.bound_box]
    ranges=[(min(values),max(values)) for values in zip(*coords)]
    center=view@Vector([(low+high)/2 for low,high in ranges])
    bpy.ops.object.camera_add(location=center+view.col[2]*45,rotation=view.to_euler())
    scene.camera=bpy.context.object
    scene.camera.data.type='ORTHO'
    scene.camera.data.ortho_scale=max(high-low for low,high in ranges[:2])*1.06
    for point,power,width in studio['lights']:
        bpy.ops.object.light_add(type='AREA',location=point)
        light=bpy.context.object
        light.rotation_euler=Vector(point).to_track_quat('Z','Y').to_euler()
        light.data.energy=power
        light.data.size=width
    scene.render.filepath='/tmp/'+name+'.png'
    bpy.ops.render.render(write_still=True)
    image=Image.open(scene.render.filepath).convert('RGBA')
    image=image.crop(image.getbbox())
    image.thumbnail((512,448),Image.Resampling.LANCZOS)
    image.save('public/'+name+'.webp',quality=93,method=6)
    if name=='quakes':
        Path('studio/seismic-fault.webp').write_bytes(Path('public/quakes.webp').read_bytes())
        image.save('quakes.png')

for name in sys.argv[1:] or ['atlas','space','air','quakes','weather','clear','night','partly','evening','overcast','rain','snow']:
    render(name)
