import numpy as np
from PIL import Image,ImageFilter
z=np.load('tex.npz');st=np.load('st.npz');px,nr,aw,cov=z['px'],z['nr'],z['aw'],z['cov']
hip,sh,nav=float(st['hipY']),float(st['shY']),float(st['nav']);bust=st['bust']
x,y,zz=abs(px[...,0]),px[...,1],px[...,2];front=np.clip((zz+.3)/1.3,0,1)
def ss(a,b,t):t=np.clip((t-a)/(b-a),0,1);return t*t*(3-2*t)
E=.022;TOM=np.array([.655,.40,.235])
aa=lambda d:ss(-E,E,d)
sk=np.asarray(Image.open('skin.png').filter(ImageFilter.GaussianBlur(1.0)),float)/255
big=np.asarray(Image.open('skin.png').filter(ImageFilter.GaussianBlur(26)),float)/255
face=(y>sh+1.15)
skin=np.where(face[...,None],sk,big*.55+sk*.45)
# tom quente e uniforme
lum=skin.mean(-1,keepdims=True);skin=skin*np.array([1.0,.9,.82])*1.03;skin=np.clip(skin,0,1)**.93
def col(h):return np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])
leg=np.where((y<1e9)[...,None],col('#271f38'),0);top=np.ones_like(px)*col('#8f5fd6')
waist=nav+.62-.18*front*np.exp(-(x/1.0)**2)
low=-7.488+.62
dl=np.minimum(waist-y,y-low);dl=np.where(aw>.3,-1,dl);ML=aa(dl)
# painel lateral e cós
# listra lateral, da cintura ao tornozelo
import json
J=json.load(open('part.json'))['bones'];B={b['n']:np.array(b['h']) for b in J}
hp_,kn_,an_=B['upperleg01.L'],B['lowerleg01.L'],B['foot.L']
t1=np.clip((hp_[1]-y)/(hp_[1]-kn_[1]),-.3,1);t2=np.clip((kn_[1]-y)/(kn_[1]-an_[1]),0,1);cz=hp_[2]+(kn_[2]-hp_[2])*t1+(an_[2]-kn_[2])*t2;cx=hp_[0]+(kn_[0]-hp_[0])*t1+(an_[0]-kn_[0])*t2
of=(zz-cz)-.02;outw=(x>cx+.05)
def st(c,w):return (np.clip((w-abs(of-c))/.022+.5,0,1)*outw)[...,None]
leg=leg*(1-st(0,.27))+np.array([.94,.92,.97])*st(0,.27);leg=leg*(1-st(0,.17))+np.array([.56,.36,.86])*st(0,.17)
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
# ---- rosto: pele uniforme, boca rosada, bochecha, olho marcado de leve; e a raiz do cabelo pintada na pele
ry_=y;x,y,zz=abs(z['p0'][...,0]),z['p0'][...,1],z['p0'][...,2];X=x;hz=y>sh+1.2
def blob(cx,cy,rx,ry,p=1):return np.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2)**p)*(zz>.4)*hz
soft=np.asarray(Image.open('skin.png').filter(ImageFilter.GaussianBlur(7)),float)/255*np.array([1.03,.93,.85]);soft=np.clip(soft,0,1)**.93;flat=np.median(soft[(hz)&(zz>.6)],0);soft=soft*.18+flat*.82
fr=np.asarray(Image.open('skin.png'),float)/255
red=(fr[...,0]-fr[...,1]);lz=blob(0,7.02,.42,.24,2);base=np.median(red[(hz)&(zz>.9)]) if hz.any() else .1
lip=np.clip((red-base-.035)/.07,0,1)*lz
lip=np.asarray(Image.fromarray((lip*255).astype('u1')).filter(ImageFilter.GaussianBlur(2)),float)/255
keep=np.clip(lz+0*lz,0,1)[...,None]
out=np.where((hz&(aw<.2))[...,None],out*(.35+.65*keep)+soft*(.65*(1-keep)),out)
def tint(o,m,c,k):
    m=np.clip(m*k,0,1)[...,None];return o*(1-m)+o*np.array(c)*m
out=tint(out,lip,[.98,.84,.85],.9);out=tint(out,blob(.56,7.28,.26,.17),[1,.86,.85],.6);out=tint(out,blob(0,7.27,.12,.08),[1,.88,.85],.5);out=tint(out,blob(.34,7.79,.24,.08),[.97,.86,.84],.4)
m=0
# pele morena e quente
cl=np.maximum(ML,MT);sk_=(1-cl)[...,None];g_=out.mean(-1,keepdims=True);g_=g_/np.median(g_[cov&(cl<.01)]);out=out*(1-sk_)+np.clip(g_,.55,1.25)**.8*TOM*sk_
# sombra do queixo no pescoço
nk_=np.exp(-((ry_-6.75)/.42)**2)*(1-cl)*(abs(px[...,0])<.8);out*=(1-.34*nk_)[...,None]
im=np.clip(out*255,0,255).astype('u1')
from scipy import ndimage as nd
ix=nd.distance_transform_edt(~nd.binary_erosion(cov,iterations=1),return_distances=False,return_indices=True);im=im[ix[0],ix[1]]
Image.fromarray(im).resize((1024,1024),Image.LANCZOS).save('body.webp',quality=88)
g=np.clip(np.maximum(ML,MT)*255,0,255).astype('u1');Image.fromarray(g).resize((512,512)).save('cloth.webp',quality=80)
D='../mh/n/package/public/data/proxies/'
import glob
s=Image.open(D+'clothes/shoes05/textures/shoes05_diffuse.png').convert('RGB').resize((512,512),Image.LANCZOS);a=np.asarray(s,float);l=a.mean(-1,keepdims=True);l=np.clip((l-128)*.8+140,0,255);sat=a.max(-1,keepdims=True)-a.min(-1,keepdims=True);a=np.where(sat>60,l*np.array([.72,.6,1.05]),np.clip(l*1.12+6,0,255));Image.fromarray(np.clip(a,0,255).astype('u1')).save('shoes.webp',quality=84)
