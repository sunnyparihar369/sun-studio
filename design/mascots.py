"""Sunny Studio cast. Use Blender 4.3's bpy in an isolated Python 3.11 environment.
The model builder also works from Blender's Scripting workspace with the project as cwd.
Each character has its own collection and parent for posing and turning.
"""
import os, sys, math, random, time
from pathlib import Path
from math import sin, cos, radians as rad, pi, sqrt
import bpy
from mathutils import Vector

BASE=Path(__file__).resolve().parent.parent
OUT=BASE/'out'/'mascot-tools'/'renders'
OUT.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.render.resolution_percentage=100
scene.render.resolution_x=scene.render.resolution_y=int(os.getenv('CAST_SIZE','640'))
scene.render.threads_mode='FIXED'
scene.render.threads=8
scene.cycles.samples=int(os.getenv('CAST_SAMPLES','18'))
scene.cycles.use_denoising=True
scene.cycles.max_bounces=4
scene.cycles.diffuse_bounces=2
scene.cycles.glossy_bounces=2
scene.cycles.transparent_max_bounces=3
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - High Contrast'
scene.view_settings.exposure=0
scene.world=bpy.data.worlds.new('Softbox')
scene.world.use_nodes=True
sky=scene.world.node_tree.nodes['Background']
sky.inputs[0].default_value=(0.74,0.82,1,1)
sky.inputs[1].default_value=.29

def point(o,target=(0,0,0)):
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,pos,power,color,size):
    d=bpy.data.lights.new(name,'AREA')
    d.shape='DISK'
    d.energy=power
    d.color=color
    d.size=size
    o=bpy.data.objects.new(name,d)
    scene.collection.objects.link(o)
    o.location=pos
    point(o)
light('Apricot softbox',(-3.9,-4.6,5.8),505,(1,.865,.745),4.0)
light('Cool fill',(4.2,-4,2),237,(.7,.84,1),3.3)
light('Sunrise edge',(2.8,2.5,4.5),850,(1,.84,.65),3.1)
light('Periwinkle edge',(-3,1.9,1.4),360,(.64,.76,1),2.4)
light('Peach bounce',(0,-2.1,-3.4),70,(1,.57,.4),3.5)
cam=bpy.data.cameras.new('Orthographic portrait')
camera=bpy.data.objects.new('Portrait',cam)
scene.collection.objects.link(camera)
camera.location=(0,-13,1.9)
cam.type='ORTHO'
scene.camera=camera
point(camera)
mats={}
def linear(c):
    return tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
def fabric(c,kind='felt'):
    if not isinstance(c,str):return c
    key=(c,kind)
    if key in mats:return mats[key]
    m=bpy.data.materials.new(kind+' · '+c)
    m.use_nodes=True
    m.diffuse_color=linear(c)
    nd=m.node_tree.nodes
    sh=nd.get('Principled BSDF')
    sh.inputs['Base Color'].default_value=linear(c)
    sh.inputs['Roughness'].default_value={'felt':.69,'ink':.34,'gloss':.2,'foil':.25,'pearl':.29,'shine':.2}.get(kind,.48)
    if kind=='felt':
        sh.inputs['Sheen Weight'].default_value=.10
        sh.inputs['Sheen Roughness'].default_value=.58
        tex=nd.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value=73
        tex.inputs['Detail'].default_value=2.7
        bump=nd.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value=.016
        bump.inputs['Strength'].default_value=.57
        uv=nd.new('ShaderNodeTexCoord')
        links=m.node_tree.links
        links.new(uv.outputs['Object'],tex.inputs['Vector'])
        links.new(tex.outputs['Fac'],bump.inputs['Height'])
        links.new(bump.outputs['Normal'],sh.inputs['Normal'])
        uv.location=(-850,-30);tex.location=(-610,0);bump.location=(-320,-80)
    if kind=='foil':sh.inputs['Metallic'].default_value=.72
    if kind=='shine':
        sh.inputs['Emission Color'].default_value=linear(c)
        sh.inputs['Emission Strength'].default_value=1.7
    mats[key]=m
    return m
ink=fabric('171529','ink')
onyx=fabric('100D19','gloss')
white=fabric('FFF8E7','pearl')
glint=fabric('FFFDF2','shine')
gold=fabric('FFB126','foil')
cream='FFF0CE'
yellow='FFB400'
def create(mesh,name,loc,c=None,angle=0,tilt=0,turn=0):
    o=bpy.data.objects.new(name,mesh)
    group.objects.link(o)
    o.parent=parent
    x,z,d=loc
    o.location=(x,-d,z)
    o.rotation_euler=(rad(tilt),rad(angle),rad(turn))
    if c is not None:o.data.materials.append(fabric(c))
    return o
def shape(name,verts,faces,p,c,**rot):
    m=bpy.data.meshes.new(name)
    m.from_pydata(verts,[],faces);m.update()
    m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    return create(m,name,p,c,**rot)
def expn(t,p):return math.copysign(abs(t)**p,t)
def blob(c,p,size,s=.94,angle=0,name='Plush',tilt=0,turn=0,warp=None):
    w,h,d=size
    k=48 if max(size)>.28 else 28
    v=[(0,0,-h)]
    for i in range(1,k//2):
        a=2*pi*i/k-pi/2
        for j in range(k):
            b=2*pi*j/k
            x=w*expn(cos(a),s)*expn(cos(b),s)
            z=h*expn(sin(a),s)
            y=d*expn(cos(a),s)*expn(sin(b),s)
            v.append(warp(x,y,z) if warp else (x,y,z))
    v.append((0,0,h))
    f=[]
    for j in range(k):
        j2=(j+1)%k
        f.append((0,1+j2,1+j))
        for i in range(k//2-2):
            p1=i*k+1
            f.append((p1+j,p1+j2,p1+k+j2,p1+k+j))
        t=len(v)-1
        f.append((t-k+j,t-k+j2,t))
    return shape(name,v,f,p,c,angle=angle,tilt=tilt,turn=turn)
def tube(c,points,r,cyclic=False,name='Piping',smooth=True):
    m=bpy.data.curves.new(name,'CURVE')
    m.dimensions='3D';m.bevel_depth=r;m.resolution_u=6;m.bevel_resolution=3
    m.use_fill_caps=True
    a=m.splines.new('BEZIER' if smooth else 'POLY')
    pts=a.bezier_points if smooth else a.points
    pts.add(len(points)-1)
    for pt,(x,z,d) in zip(pts,points):
        if smooth:
            pt.co=(x,-d,z);pt.handle_left_type='AUTO';pt.handle_right_type='AUTO'
        else:pt.co=(x,-d,z,1)
    a.use_cyclic_u=cyclic
    return create(m,name,(0,0,0),c)
def hoop(c,x,z,d,w,h,r,a=0,b=360,angle=0,name='Rim'):
    closed=b-a>=359.99
    count=32 if closed else 18
    path=[]
    for i in range(count if closed else count+1):
        u=rad(a+(b-a)*i/count);ang=rad(angle)
        path.append((x+w*cos(u)*cos(ang)+h*sin(u)*sin(ang),z+h*sin(u)*cos(ang)-w*cos(u)*sin(ang),d))
    return tube(c,path,r,closed,name)
def disc(c,x,z,d,r,thick=.036):
    return blob(c,(x,z,d),(r,r,thick),1)
def eyes(z=.08,d=.55,gaze=-.054,r=.265,gap=.262,glasses=None,upper=.015,frame='round'):
    for side in [-1,1]:
        x=side*gap
        blob(white,(x,z,d),(r,r*1.114,r*.86),1,name='Porcelain eye')
        xx=x+gaze;zz=z+upper
        blob(fabric('462337','gloss'),(xx,zz,d+r*.692),(r*.671,r*.753,r*.36),1,name='Iris')
        blob(onyx,(xx,zz,d+r*.823),(r*.569,r*.648,r*.34),1,name='Pupil')
        blob(glint,(xx-r*.204,zz+r*.24,d+r*1.137),(r*.116,r*.14,r*.041),1,name='Catchlight')
        if glasses:
            clr=glasses[0 if side<0 else 1] if isinstance(glasses,tuple) else glasses
            if frame=='round':hoop(clr,x*1.16,z,d+r*.943,r*1.096,r*1.125,.041)
            else:
                tube(clr,[(x*1.16+1.079*r*expn(cos(j*pi/16),.52),z+1.01*r*expn(sin(j*pi/16),.52),d+r*.95) for j in range(32)],.047,True,'Frames')
    if glasses:tube(ink,[(-.05,z+.04,d+r*.94),(0,z+.06,d+r*.95),(.05,z+.04,d+r*.94)],.04)
def feet(c,span=.345,z=-.79):
    for k in (-1,1):
        blob(c,(k*span,z,.16),(.292,.185,.35),.78,name='Slipper',turn=k*14)
def hands(c,w=.81,z=-.28,d=.17):
    for k in (-1,1):
        blob(c,(k*w,z,d),(.149,.227,.2),.9,-k*28,name='Mitten')
def smile(z,d,w=.092):
    tube(ink,[(-w,z+.024,d),(0,z-.022,d+.008),(w,z+.024,d)],.018,name='Smile')
def patch(x,z,d,r=.132):
    disc(gold,x,z,d,r,.039)
    disc(fabric('FC9B12','ink'),x,z,d+.024,r*.83,.029)
    tube(ink,[(x-r*.23,z+r*.35,d+.059),(x+r*.37,z,d+.059),(x-r*.23,z-r*.35,d+.059)],r*.097,True,'Sunny play',False)
def phones(c,wide=.83,z=.02,h=.95,boom=False):
    hoop(ink,0,z,-.04,wide,h,.068,0,180)
    hoop(c,0,z,-.038,wide+.013,h+.015,.072,43,137)
    for side in (-1,1):
        blob(ink,(side*wide,z,.03),(.163,.344,.316),.7,name='Earmuff')
        blob(c,(side*(wide+.08),z,.053),(.129,.288,.283),.66,name='Ear cup')
        blob(gold,(side*(wide+.193),z,.054),(.033,.126,.134),1)
    if boom:
        tube(ink,[(wide+.04,z,.15),(wide+.015,-.297,.49),(.613,-.409,.684),(.345,-.425,.8)],.029)
        blob(ink,(.309,-.427,.808),(.158,.083,.084),.66,name='Boom mic')
def sun():
    for i in range(10):
        a=i*36
        if i==5:continue
        blob('FF880B',(sin(rad(a))*.782,cos(rad(a))*.788+.01,-.035),(.175,.292,.217),.79,a,name='Sunbeam')
    blob('FFB00A',(0,0,.02),(.822,.812,.624),1,name='Daylight')
    feet('FA790B',.365,-.778)
    eyes(.066,.555,-.062,.288,.282)
    smile(-.315,.592,.105)
    phones('322941',.887,.007,.93,True)
    patch(-.046,.824,.38,.135)
def book():
    feet('6950D4')
    for side in [-1,1]:
        blob('8152E3',(side*.43,-.022,-.085),(.498,.784,.438),.39,side*6)
        blob(cream,(side*.42,.024,-.02),(.434,.774,.415),.4,side*6,name='Paper')
        blob('A477FE',(side*.424,-.044,.153),(.468,.736,.398),.42,side*6,name='Cover')
    blob('7544CF',(0,-.04,.212),(.113,.74,.329),.37)
    hands('814CE0',.91)
    eyes(.056,.556,-.073,.254,.29,ink,.016)
    smile(-.327,.569)
    blob('F46077',(-.375,-.735,.559),(.094,.23,.035),.25,-4,name='Bookmark')
    pencil(.70,.553,.388,26,.78)
def pencil(x,z,d,a,k):
    def part(m,offset,w,h):
        blob(m,(x+sin(rad(a))*offset*k,z+cos(rad(a))*offset*k,d),(w*k,h*k,.093*k),.39,a,name='Pencil')
    part(yellow,0,.104,.513)
    part(gold,.412,.106,.065)
    part('F56E81',.548,.1,.095)
    part('F6C587',-.572,.087,.086)
    part(ink,-.68,.052,.066)
def sound():
    feet('116F81')
    for i in range(-2,3):
        z=[-.073,.02,.011,-.018,.075][i+2]
        blob(['0B8298','11C4BA','2BE1C5','16BCB7','1489A3'][i+2],(i*.315,z,0),(.214,[.386,.693,.836,.624,.467][i+2],.492 if abs(i)<2 else .36),.75,name='Waveform')
    eyes(.036,.457,.067,.26,.256)
    phones('2D394C',.87,.025,.946)
    smile(-.337,.48)
    for k in (-1,1):blob('21B6B4',(k*.716,-.466,.171),(.137,.182,.162),.76,-34*k)


def beret(c):
    blob(c,(-.092,.782,.061),(.625,.195,.467),.79,-12,'Beret')
    blob(c,(-.25,.981,.073),(.07,.095,.069),.79,-27)
    blob(c,(.009,.691,.101),(.47,.107,.432),.65,-9)
def art():
    for k in range(8):
        a=rad(22.5+k*45)
        blob('EC3851',(sin(a)*.647,cos(a)*.614-.015,.01),(.341,.395,.427),.89,22.5+k*45,name='Petal')
    blob('FF6145',(0,-.012,0),(.738,.687,.604),.95)
    feet('BE2854',.377,-.857)
    beret('302340')
    patch(.137,.825,.518,.091)
    eyes(.063,.552,-.087,.286,.28,upper=.023)
    smile(-.304,.542)
    for ix,(x,z,c) in enumerate(((.683,-.333,'1FCFFF'),(.536,-.478,'FCBC21'),(.329,-.596,'FFEACA'))):
        blob(c,(x,z,.441),(.083,.08,.056),.89)
def pen():
    feet('2465CA',.34,-.834)
    blob('249EF3',(0,-.061,0),(.855,.827,.64),.94,warp=lambda x,y,z:(x*(1-.191*z),y*(1-.12*z),z))
    blob('259FFA',(-.209,.626,-.008),(.377,.52,.385),.97,-31,
         warp=lambda x,y,z:(x*(1-.98*z),y*(1-.9*z),z),name='Ink curl')
    blob('52CAFF',(-.592,.561,.095),(.134,.296,.214),1,-39)
    hands('2076CD',.829,-.389,.14)
    eyes(.031,.548,.064,.299,.295,upper=.047)
    smile(-.373,.571)
    for k in (-1,1):
        for j in range(3):
            disc('82E6FF',k*(.491+.089*j),-.276+.064*(j%2),.545-j*.03,.029,.024)
    # Wood, ferrule and bristles sit in the same angled grip.
    for c,h,r,l in [('FF962F',-.06,.077,.534),(gold,.441,.104,.121),('572C45',.681,.122,.216),('F73B70',.808,.097,.138)]:
        blob(c,(.792+.285*h,h,.429),(r,l,r),.78 if h>.5 else .51,16,name='Brush')
    blob('268DDC',(.741,-.376,.472),(.179,.201,.146),.95,13)
def mic():
    feet('AB297B')
    blob('F45399',(0,.067,0),(.684,.89,.513),.72,name='Voice capsule')
    for j in range(3):
        wide=.355-j*.047
        z=.548+j*.123
        d=[.48,.445,.393][j]
        blob('8C235E',(0,z,d),(wide,.031,.033),.62,name='Mic vent')
    blob('DF387E',(0,-.407,.015),(.685,.238,.488),.73)
    hoop('992360',0,-.032,0,.814,.753,.093,180,360)
    for side in [-1,1]:
        blob('852753',(side*.761,-.032,0),(.143,.21,.212),.56)
        blob(gold,(side*.848,-.032,.046),(.087,.14,.144),.81)
    eyes(.089,.484,-.064,.282,.275)
    blob(ink,(0,-.324,.534),(.074,.099,.031),1)
    blob('FF9587',(0,-.374,.56),(.058,.026,.017))
    for k in [-1,1]:blob('FFB9BA',(k*.481,-.235,.429),(.085,.045,.036))
    tube(gold,[(.65,.558,.125),(.65,.94,.125),(.921,1.021,.125),(.921,.63,.125)],.029,False,smooth=False)
    for x,z in ((.621,.575),(.889,.646)):blob(yellow,(x,z,.125),(.101,.075,.067),.87,-22,name='Note')
def cut():
    feet('287D53')
    hands('229761',.854,-.36)
    blob('5DCC5F',(0,-.149,0),(.848,.619,.559),.48,name='Slate')
    eyes(-.054,.524,-.068,.257,.26)
    smile(-.384,.555)
    for j in [0,1]:
        x=-.003 if j==0 else -.022
        z=.442 if j==0 else .829
        a=0 if j==0 else -13
        blob(ink,(x,z,.071),(.867,.12,.434),.299,a,name='Clapper')
        for u in [-.57,-.205,.16,.52]:
            blob(cream,(x+u*cos(rad(a)),z-u*sin(rad(a)),.5),(.081,.105,.025),.28,a+(25 if j==0 else -25),name='Chevrons')
    blob(fabric('213740','ink'),(-.719,.525,.495),(.16,.194,.056),.57,turn=-6)
    disc(gold,-.723,.527,.553,.072)
    tube('C5FC90',[(-.46,-.541,.527),(0,-.541,.548),(.46,-.541,.527)],.012)
def find():
    feet('066A65',.34,-.806)
    blob('18B990',(0,-.019,0),(.818,.806,.568),.77)
    hands('0D9378',.805,-.408,.08)
    blob('036660',(0,.589,.097),(.884,.082,.691),.84,-8,name='Brim')
    blob('10AB87',(-.061,.745,0),(.6,.336,.476),.76,-8,name='Scout cap')
    blob('FFAE21',(-.046,.666,.038),(.586,.083,.463),.6,-8)
    patch(-.057,.781,.476,.113)
    eyes(.096,.508,.06,.265,.26,upper=-.018)
    smile(-.294,.537)
    hoop(gold,.389,.072,.846,.375,.375,.051)
    blob(ink,(.777,-.486,.78),(.093,.327,.093),.58,-35,name='Lens handle')
    blob('0B937B',(.713,-.502,.765),(.178,.18,.13),.97)
    hoop(cream,.389,.072,.871,.318,.318,.015,43,81)
def rocket():
    for k in (-1,1):
        blob('CE2945',(k*.665,-.454,-.03),(.239,.464,.326),.74,-k*25,name='Fin')
    blob('FE4B31',(0,.024,0),(.703,.91,.636),.87,warp=lambda x,y,z:(x*(1-.23*z),y*(1-.21*z),z),name='Fuselage')
    blob('FFBC30',(0,.731,.025),(.436,.434,.396),.93,warp=lambda x,y,z:(x*(1-.8*z),y*(1-.73*z),z),name='Nose')
    blob(cream,(0,.586,.017),(.536,.074,.504),.8)
    eyes(.09,.595,-.078,.268,.263,upper=.054)
    smile(-.262,.641)
    blob(ink,(0,-.785,.04),(.525,.155,.422),.61)
    for i in [-1,0,1]:
        blob('FFB219',(i*.194,-1+.059*abs(i),0),(.132,.249-.06*abs(i),.152),.94,i*-14,name='Flame')
    patch(0,-.528,.578,.119)
def qa():
    feet('245596',.361,-.764)
    blob('447BF2',(0,.007,0),(.872,.842,.534),.63,warp=lambda x,y,z:(x*(1+.23*z),y,z),name='Shield')
    hands('2554B2',.829,-.31)
    blob('293665',(0,.135,.495),(.746,.377,.16),.66,name='Inspection mask')
    eyes(.118,.59,-.038,.264,.273,upper=-.021)
    tick=[(-.16,-.384,.572),(-.05,-.48,.581),(.176,-.282,.578)]
    tube('8CFFCF',tick,.047,False,'Check',False)
    for p in tick:blob('8CFFCF',p,(.047,.047,.047))
    for k in (-1,1):
        blob('9AD5FF',(k*.626,.526,.488),(.16,.044,.039),.86,-k*12)
def critic():
    feet('8131A5')
    hands('9D39B8',.771,-.354,.055)
    blob('B951B5',(0,-.09,0),(.724,.706,.587),.63,warp=lambda x,y,z:(x*(1+.22*z),y,z),name='Popcorn')
    for i in [-2,-1,0,1,2]:
        blob('F397CD' if i%2==0 else '8E298F',(i*.216,-.532,.549-abs(i)*.034),(.049,.177,.049),.48,i*6)
    blob('F783AF',(0,.478,.01),(.81,.095,.638),.68)
    for j in range(11):
        x=(j%6-2.5)*.251+(j//6)*.11
        z=.653+(j//6)*.22-.11*abs(x)
        for off,pop in enumerate(((-.09,-.032),(.076,0),(.026,.082))):
            blob('FFF1B9' if j%4 else 'FFD283',(x+pop[0],z+pop[1],.043+(j%2)*.154),(.156,.146,.196),.89,j*14,name='Kernel')
    eyes(.067,.57,.056,.254,.301,(fabric('F62E57','ink'),fabric('1BBDF2','ink')),.054,'square')
    smile(-.286,.612)
def motion():
    for i in range(5):
        a=rad(72*i)
        blob('8150F4',(sin(a)*.606,cos(a)*.608,.015),(.377,.525,.379),.869,72*i,name='Star point',
             warp=lambda x,y,z:(x*(1-.59*z),y*(1-.42*z),z))
    blob('9853FC',(0,.021,.051),(.789,.738,.526),.939)
    eyes(.085,.557,-.074,.277,.267,upper=.04)
    smile(-.28,.539)
    hoop('FFBA24',0,-.061,-.1,1.198,.387,.034,0,180,-19)
    points=[]
    for i in range(33):
        a=pi+pi*i/32; x=1.198*cos(a);z=.424*sin(a)
        points.append((x*.946-z*.326,z*.946+x*.326-.061,-.1-.82*sin(a)))
    tube('FFBF30',points,.034,name='Path')
    blob('FFE783',points[21],(.11,.11,.11))
    blob('FD5C9B',points[6],(.169,.169,.169))

def build(cast):
    global parent,group
    for ix,(slug,fn,yaw,roll) in enumerate(cast):
        group=bpy.data.collections.new(slug)
        scene.collection.children.link(group)
        parent=bpy.data.objects.new(slug+' · turntable',None)
        group.objects.link(parent)
        fn()
        parent.rotation_euler=(0,rad(roll),rad(yaw))
        bpy.context.view_layer.update()
        for o in group.objects:
            if o.type=='EMPTY':continue
            o.hide_render=False
        coords=[camera.matrix_world.inverted() @ o.matrix_world @ Vector(p) for o in group.objects if o.type!='EMPTY' for p in o.bound_box]
        xmin,xmax=min(p.x for p in coords),max(p.x for p in coords)
        ymin,ymax=min(p.y for p in coords),max(p.y for p in coords)
        camera.location=Vector((0,-13,1.9))+camera.rotation_euler.to_matrix()@Vector(((xmin+xmax)/2,(ymin+ymax)/2,0))
        cam.ortho_scale=max((xmax-xmin),(ymax-ymin))*1.047
        if not os.getenv('ONLY') or slug in os.getenv('ONLY').split(','):
            scene.render.filepath=str(OUT/(slug+'.png'))
            bpy.ops.render.render(write_still=True)
            print('Finished '+slug,flush=True)
        camera.location=(0,-13,1.9)
        group.hide_render=True
        parent.location.x=(ix%4-1.5)*2.78
        parent.location.z=(1-ix//4)*2.68
    for col in scene.collection.children:col.hide_render=False
    cam.ortho_scale=12.4
    if os.getenv('SAVE_CAST'):
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT.parent/'Sunny-Cast.blend'),compress=True)

CAST=[
 ('director',sun,-12,-5),('researcher',find,-13,-3),('publisher',rocket,-13,-11),
 ('script-editor',book,-10,3),('art-director',art,-11,4),('illustrator',pen,-11,-2),
 ('creative-animator',motion,-11,7),('voice-artist',mic,-9,-5),('sound-designer',sound,12,4),
 ('video-editor',cut,-9,-3),('quality-check',qa,-10,4),('video-critic',critic,11,-4)]
if __name__=='__main__':build(CAST)
