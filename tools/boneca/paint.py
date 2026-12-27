import numpy as np
from PIL import Image,ImageFilter
z=np.load('tex.npz');st=np.load('st.npz');px,nr,aw,cov=z['px'],z['nr'],z['aw'],z['cov']
hip,sh,nav=float(st['hipY']),float(st['shY']),float(st['nav']);bust=st['bust']
x,y,zz=abs(px[...,0]),px[...,1],px[...,2];front=np.clip((zz+.3)/1.3,0,1)
def ss(a,b,t):t=np.clip((t-a)/(b-a),0,1);return t*t*(3-2*t)
E=.022
aa=lambda d:ss(-E,E,d)
sk=np.asarray(Image.open('skin.png').filter(ImageFilter.GaussianBlur(1.2)),float)/255
big=np.asarray(Image.open('skin.png').filter(ImageFilter.GaussianBlur(26)),float)/255
face=(y>sh+1.15)
skin=np.where(face[...,None],sk,big*.55+sk*.45)
# tom quente e uniforme
lum=skin.mean(-1,keepdims=True);skin=skin*np.array([1.0,.9,.82])*1.03;skin=np.clip(skin,0,1)**.93
def col(h):return np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])
leg=np.where((y<1e9)[...,None],col('#54408a'),0);top=np.ones_like(px)*col('#c3aaf0')
waist=nav+.62-.18*front*np.exp(-(x/1.0)**2)
low=-7.488+.62
dl=np.minimum(waist-y,y-low);dl=np.where(aw>.3,-1,dl);ML=aa(dl)
# painel lateral e cós
side=ss(.1,-.1,abs(nr[...,2])-.33)*(y<hip+.2);leg=leg*(1-.16*side[...,None])
band=aa(y-(waist-.62));leg=leg*(1-.18*band[...,None]);leg=leg*(1-.35*np.exp(-((y-(waist-.62))/.03)**2))[...,None]
under=bust[1]-1.18
strapI,strapO=.72,1.22
nk=bust[1]+.5+.25*ss(-.8,.8,zz);scoop=nk+1.6*(np.clip(x/strapI,0,1)**3.2)
arm=1.92-.72*ss(bust[1]-.1,sh-.1,y)
d1=y-under;d2=np.where(x>strapI,9,scoop-y);d3=arm-x
dt=np.minimum(np.minimum(d1,d2),d3);dt=np.where(aw>.62,-1,dt);dt=np.where(y>sh+.95,-1,dt);MT=aa(dt)
top=top*(1-.16*aa(.34-d1))[...,None];top=top*(1-.3*np.exp(-((d1-.34)/.025)**2))[...,None];edge=np.exp(-((dt-.07)/.022)**2);top=top*(1-.2*edge)[...,None]
out=skin*(1-ML[...,None])+leg*ML[...,None];out=out*(1-MT[...,None])+top*MT[...,None]
# sombra leve da borda na pele
for d in(dl,dt):out*=(1-.05*np.exp(-((d+.05)/.05)**2)*(d<0))[...,None]
im=np.clip(out*255,0,255).astype('u1')
from scipy import ndimage as nd
ix=nd.distance_transform_edt(~nd.binary_erosion(cov,iterations=1),return_distances=False,return_indices=True);im=im[ix[0],ix[1]]
Image.fromarray(im).resize((1024,1024),Image.LANCZOS).save('body.webp',quality=88)
g=np.clip(np.maximum(ML,MT)*255,0,255).astype('u1');Image.fromarray(g).resize((512,512)).save('cloth.webp',quality=80)
D='../mh/n/package/public/data/proxies/'
Image.open(D+'hair/ponytail01/textures/ponytail01_diffuse.png').convert('RGBA').resize((512,512),Image.LANCZOS).save('hair.webp',quality=86)
Image.open(D+'eyes/HighPolyEyes/textures/brownlight_eye.png').convert('RGBA').resize((256,256),Image.LANCZOS).save('eyes.webp',quality=88)
import glob
for a,b in(('eyelashes/eyelashes02','lash'),('eyebrows/eyebrow001','brow')):Image.open(glob.glob(D+a+'/textures/*.png')[0]).convert('RGBA').resize((256,256),Image.LANCZOS).save(b+'.webp',quality=86)
s=Image.open(D+'clothes/shoes05/textures/shoes05_diffuse.png').convert('RGB').resize((512,512),Image.LANCZOS);a=np.asarray(s,float);l=a.mean(-1,keepdims=True);l=np.clip((l-128)*.8+140,0,255);sat=a.max(-1,keepdims=True)-a.min(-1,keepdims=True);a=np.where(sat>60,l*np.array([.72,.6,1.05]),np.clip(l*1.12+6,0,255));Image.fromarray(np.clip(a,0,255).astype('u1')).save('shoes.webp',quality=84)
