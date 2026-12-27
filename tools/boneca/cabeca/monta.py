import numpy as np
from PIL import Image,ImageDraw,ImageFilter
im=Image.open('a.webp').convert('RGB').crop((50,20,470,440)).resize((1024,1024),Image.LANCZOS)
m=np.asarray(Image.open('mask.png'),float)/255
# do retrato ficam: rosto, orelha e a parte de cima do cabelo
k=Image.new('L',(1024,1024),0);d=ImageDraw.Draw(k)
d.polygon([(330,300),(300,170),(360,70),(480,15),(600,15),(700,75),(770,170),(740,330),(722,440),(698,452),(676,494),(640,540),(595,578),(545,596),(492,580),(440,550),(395,500),(368,440),(360,400)],fill=255)
k=np.asarray(k.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.6)),float)/255
yy,xx=np.mgrid[0:1024,0:1024]
# a parte alta some aos poucos dentro das mechas novas
a=k*np.where(yy<330,m,1)
P=np.zeros((1300,1200,4));P[60:1084,90:1114,:3]=np.asarray(im,float)/255;P[60:1084,90:1114,3]=a
L=lambda n:np.asarray(Image.open(n).convert('RGBA'),float)/255
def over(A,B):
    a=A[...,3:]+B[...,3:]*(1-A[...,3:]);return np.concatenate([(A[...,:3]*A[...,3:]+B[...,:3]*B[...,3:]*(1-A[...,3:]))/np.maximum(a,1e-6),a],2)
# o topo da foto entra por cima da raiz das mechas e se desfaz nelas
T=P.copy();Y,X=np.mgrid[0:1300,0:1200];Y=Y-60;X=X-90
g=np.clip((np.where(X<470,300-(470-X)*.35,np.where(X>640,270-(X-640)*.2,330))-Y)/130,0,1);T[...,3]*=g*g*(3-2*g)
F=over(T,over(L('hf.png'),P));B=L('hb.png')
sv=lambda A,n:Image.fromarray((np.clip(A,0,1)*255).astype('u1')).save(n)
sv(F,'front.png');sv(B,'back.png')
bg=np.ones((1300,1200,4))*[.93,.9,.98,1];sv(over(F,over(B,bg)),'v.png')
