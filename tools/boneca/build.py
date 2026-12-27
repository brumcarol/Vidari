import json,numpy as np,re,base64,io,sys
from PIL import Image,ImageFilter
M='../mh/'; D=M+'n/package/public/data/'
z=np.load(M+'w/makehuman/data/targets.npz')
J=json.load(open(D+'models/human_full_size.json')); md=J['metadata']
V=np.array(J['vertices'],float).reshape(-1,3); N=len(V)
def T(n,w):
    i=z['targets/'+n+'.index']; v=z['targets/'+n+'.vector'].astype(float)*1e-3; V[i]+=v*w
# rosto e corpo
eth={'caucasian':.62,'african':.2,'asian':.18}
for e,w in eth.items(): T(f'macrodetails/{e}-female-young',w)
mus=.45  # entre média e atlética
for m,w in(('averagemuscle',1-mus),('maxmuscle',mus)):
    for g,h in(('averageweight',.72),('minweight',.28)):
        k=w*h
        T(f'macrodetails/universal-female-young-{m}-{g}',k)
        T(f'macrodetails/proportions/female-young-{m}-{g}-idealproportions',k*.9)
        T(f'macrodetails/height/female-young-{m}-{g}-maxheight',k*.12)
        try:T(f'breast/female-young-{m}-{g}-averagecup-maxfirmness',k*.6)
        except KeyError: pass
for n,w in [('head/head-oval',.5),('head/head-scale-horiz-decr',.12),('cheek/r-cheek-bones-incr',.3),('cheek/l-cheek-bones-incr',.3),('eyes/r-eye-scale-incr',.35),('eyes/l-eye-scale-incr',.35),('eyes/r-eye-corner2-up',.35),('eyes/l-eye-corner2-up',.35),('nose/nose-scale-horiz-decr',.35),('nose/nose-point-up',.3),('nose/nose-volume-decr',.3),('mouth/mouth-upperlip-volume-incr',.45),('mouth/mouth-lowerlip-volume-incr',.4),('mouth/mouth-angles-up',.35),('chin/chin-width-decr',.3),('head/head-age-decr',.25),('expression/units/caucasian/mouth-corner-puller',.34)]:
    T(n,w)
mats=[m['DbgName'] for m in J['materials']]
def faces(j):
    f=j['faces'];i=0;out=[]
    while i<len(f):
        t=f[i];i+=1;q=4 if t&1 else 3;v=f[i:i+q];i+=q;m=0
        if t&2:m=f[i];i+=1
        if t&4:i+=1
        if t&8:u=f[i:i+q];i+=q
        if t&16:i+=1
        if t&32:i+=q
        if t&64:i+=1
        if t&128:i+=q
        out.append((v,u,m))
    return out
JP={k:V[ix].mean(0) for k,ix in md['joint_pos_idxs'].items()}
# ossos que ficam; o resto vai para o ancestral
keep='root spine05 spine04 spine03 spine02 spine01 neck01 neck02 neck03 head'.split()
for s in'LR':
    keep+=[f'{b}.{s}' for b in'pelvis upperleg01 upperleg02 lowerleg01 lowerleg02 foot toe1-1 clavicle shoulder01 upperarm01 upperarm02 lowerarm01 lowerarm02 wrist'.split()]
    keep+=[f'finger{a}-{b}.{s}' for a in range(1,6) for b in(1,2,3)]
B=J['bones'];names=[b['name'] for b in B];par=[b['parent'] for b in B];K={n:i for i,n in enumerate(keep)}
def anc(i):
    while i>=0:
        n=names[i].replace('____head','')
        if n in K:return n
        m=re.match(r'toe\d-\d\.([LR])$',n)
        if m:return f'toe1-1.{m[1]}'
        i=par[i]
    return'root'
mp=np.array([K[anc(i)] for i in range(len(B))])
bones=[]
for n in keep:
    i=names.index(n);p=par[i]
    while p>=0 and names[p] not in K:p=par[p]
    bones.append({'n':n,'p':K[names[p]] if p>=0 else -1,'h':JP[n+'____head'].round(4).tolist(),'t':JP[n+'____tail'].round(4).tolist()})
HP=[]
for s_ in'LR':
    for nm,a,b,at,k in(('hk',('upperleg02','upperleg01'),('lowerleg01','lowerleg02'),'lowerleg01',.1),('he',('upperarm02','upperarm01'),('lowerarm01','lowerarm02'),'lowerarm01',.07),('hh',('pelvis',),('upperleg01','upperleg02'),'upperleg01',.03),('hs',('shoulder01','clavicle'),('upperarm01','upperarm02'),'upperarm01',.02),('hw',('lowerarm02',),('wrist',),'wrist',.03),('ha',('lowerleg02',),('foot',),'foot',.02)):
        HP.append(([K[f'{x}.{s_}'] for x in a],[K[f'{x}.{s_}'] for x in b],len(keep)+len(HP)))
        e=bones[K[f'{at}.{s_}']];bones.append({'n':f'{nm}.{s_}','p':K[f'{a[0]}.{s_}'],'h':e['h'],'t':e['t'],'of':[f'{a[0]}.{s_}',f'{b[0]}.{s_}'],'k':k})
def skin(j):
    ipv=j['influencesPerVertex'];w=np.array(j['skinWeights'],float).reshape(-1,ipv);s=mp[np.array(j['skinIndices']).reshape(-1,ipv)]
    W=np.zeros((len(w),len(bones)))
    for k in range(ipv):np.add.at(W,(np.arange(len(w)),s[:,k]),w[:,k])
    W0=W.copy()
    for a,b,h in HP:
        ta=W[:,a].sum(1);tb=W[:,b].sum(1);c=np.minimum(ta,tb)
        for g,t in((a,ta),(b,tb)):W[:,g]*=(1-c/np.maximum(t,1e-9))[:,None]
        W[:,h]+=2*c
    ix=np.argsort(-W,1)[:,:4];ww=np.take_along_axis(W,ix,1);ww/=ww.sum(1,keepdims=True)+1e-9
    return W0,ix,ww
W,_,_=skin(J)
F=faces(J);body=[(v,u) for v,u,m in F if mats[m]=='body']
used=np.unique([x for v,u in body for x in v])
# alisa o que a roupa cobre
nb=[set() for _ in range(N)]
for v,u in body:
    for a in range(len(v)):nb[v[a]]|={v[a-1],v[(a+1)%len(v)]}
def wsum(*b):return sum(W[:,K[x]] for x in b)
y0=V[used][:,1].min();H=V[used][:,1].max()-y0
hipY=(JP['upperleg01.L____head'][1]);shY=JP['upperarm01.L____head'][1];nav=JP['spine04____head'][1];chest=JP['spine01____head'][1]
json.dump({'y0':y0,'H':H,'hip':hipY,'sh':shY,'nav':nav,'chest':chest,'knee':JP['lowerleg01.L____head'].tolist(),'ank':JP['foot.L____head'].tolist()},sys.stdout);print()
bustY=V[used][(abs(V[used][:,0])<1.6)&(V[used][:,1]>chest-1.5)&(V[used][:,1]<shY)];bust=bustY[bustY[:,2].argmax()];print('busto',bust,'bones',len(bones))
def smooth(mask,it,k=.5):
    global V
    ix=np.where(mask>0)[0]
    for _ in range(it):
        nv=V.copy()
        for i in ix:
            if nb[i]:nv[i]=V[i]+(V[list(nb[i])].mean(0)-V[i])*k*mask[i]
        V=nv
isb=np.zeros(N,bool);isb[used]=True
el_=np.array([np.mean([np.linalg.norm(V[i]-V[j]) for j in nb[i]]) if nb[i] else 9 for i in range(N)])
el2=np.array([el_[list(nb[i])].mean()+el_[i] if nb[i] else 9 for i in range(N)])
cand=np.where(isb&(V[:,0]>.5)&(V[:,0]<2.1)&(abs(V[:,1]-bust[1])<.9)&(V[:,2]>.6))[0];bust=V[cand[el2[cand].argmin()]].copy();print('ponto',bust)
r=np.minimum(np.linalg.norm(V-[bust[0],bust[1],bust[2]],axis=1),np.linalg.norm(V-[-bust[0],bust[1],bust[2]],axis=1))
smooth(np.clip(1.5-r/.75,0,1)*isb,10)
for sg in(1,-1):
    c=bust*[sg,1,1];d=np.hypot(V[:,0]-c[0],V[:,1]-c[1]);fr=isb&(V[:,2]>.5)
    ring=fr&(d>.42)&(d<.95);A=lambda q:np.stack([np.ones(len(q)),*(q-c)[:,:2].T,(q-c)[:,0]**2,(q-c)[:,1]**2,(q-c)[:,0]*(q-c)[:,1]],1)
    k=np.linalg.lstsq(A(V[ring]),V[ring][:,2],rcond=None)[0];inn=np.where(fr&(d<.6))[0];t=np.clip((.6-d[inn])/.2,0,1);V[inn,2]+=(A(V[inn])@k-V[inn,2])*t
    print('ajuste',len(inn),k.round(2))
smooth(np.clip(2-np.minimum(np.linalg.norm(V-bust,axis=1),np.linalg.norm(V-bust*[-1,1,1],axis=1))/.6,0,1)*isb,8)
cr=np.linalg.norm((V-[0,hipY-.35,.1])*[1,.8,.7],axis=1)
smooth(np.clip(1.4-cr/1.0,0,1)*isb,10)
# malha com uv única
def pack(verts,fc,uvs,extra):
    m={};o=[];tri=[]
    for v,u in fc:
        ids=[]
        for a,b in zip(v,u):
            k=(a,b)
            if k not in m:m[k]=len(o);o.append(k)
            ids.append(m[k])
        tri+=[[ids[0],ids[1],ids[2]]]+([[ids[0],ids[2],ids[3]]] if len(ids)==4 else [])
    vi=np.array([k[0] for k in o]);ui=np.array([k[1] for k in o]);return vi,uvs[ui],np.array(tri)
def normals(P,fc):
    n=np.zeros_like(P)
    for v,u in fc:
        t=[v[:3]]+([[v[0],v[2],v[3]]] if len(v)==4 else [])
        for a,b,c in t:
            q=np.cross(P[b]-P[a],P[c]-P[a]);n[a]+=q;n[b]+=q;n[c]+=q
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)
out={'bones':bones,'meshes':{}}
Nn=normals(V,body)
b64=lambda a:base64.b64encode(a.tobytes()).decode()
def add(name,P,Nr,fc,uv,ix,ww,ex=None):
    vi,uvv,tri=pack(P,fc,uv,None)
    e={'p':b64(P[vi].astype('<f4')),'n':b64((Nr[vi]*127).round().astype('i1')),'uv':b64(uvv.astype('<f4')),'si':b64(ix[vi].astype('u1')),'sw':b64((ww[vi]*255).round().astype('u1')),'i':b64(tri.astype('<u2'))}
    if ex is not None:e['m']=b64((ex[vi]*255).round().astype('u1'))
    out['meshes'][name]=e;print(name,len(vi),len(tri));return vi,uvv,tri
# regiões de músculo
def cl(x):return np.clip(x,0,1)
def ss(a,b,x):t=cl((x-a)/(b-a));return t*t*(3-2*t)
def region():
    R=[]
    knee=JP['lowerleg01.L____head'];ank=JP['foot.L____head']
    th=wsum('upperleg01.L','upperleg02.L','upperleg01.R','upperleg02.R');sh=wsum('lowerleg01.L','lowerleg02.L','lowerleg01.R','lowerleg02.R')
    pel=wsum('pelvis.L','pelvis.R','root','spine05');tr=wsum('root','spine05','spine04','spine03','spine02','spine01','clavicle.L','clavicle.R','shoulder01.L','shoulder01.R','pelvis.L','pelvis.R','upperarm01.L','upperarm01.R')
    ua=wsum('upperarm01.L','upperarm01.R','upperarm02.L','upperarm02.R');nz=Nn[:,2];y=V[:,1];x=abs(V[:,0]);f=ss(-.15,.55,nz);bk=ss(-.15,.55,-nz)
    ty=(y-knee[1])/(hipY-knee[1]);sy=(y-ank[1])/(knee[1]-ank[1])
    R+=[cl(th+pel*.4)*f*ss(.05,.3,ty)*(1-ss(.8,1.02,ty)),cl(th)*bk*ss(.05,.3,ty)*(1-ss(.62,.86,ty)),cl(sh)*bk*ss(.38,.62,sy)*(1-ss(.86,1.02,sy))]
    R+=[cl(th+pel)*bk*ss(.68,.92,ty)*(1-ss(1.22,1.46,ty))*ss(.05,.45,x)]
    bu=bust[1]
    R+=[tr*f*ss(bu-.75,bu-.1,y)*(1-ss(shY-.25,shY+.25,y))*(1-ss(1.9,2.4,x))*ss(.04,.35,x),tr*bk*ss(nav+.7,nav+1.7,y)*(1-ss(shY+.1,shY+.8,y))*ss(.05,.5,x)]
    sj=JP['upperarm01.L____head'];d=np.linalg.norm(np.c_[x-sj[0]-.18,y-sj[1]-.02,(V[:,2]-sj[2])*.8],axis=1);R+=[(1-ss(.55,1.0,d))*ss(-.5,.2,Nn[:,1]+abs(Nn[:,0]))]
    el=JP['lowerarm01.L____head'];a=np.array(el)-sj;q=((np.c_[x,y,V[:,2]]-sj)@a)/(a@a);ax=sj+q[:,None]*a
    rel=np.c_[x,y,V[:,2]]-ax;R+=[ua*ss(.25,.45,q)*(1-ss(.78,.98,q))*ss(-.05,.25,rel[:,2]),ua*ss(.18,.4,q)*(1-ss(.78,.98,q))*ss(-.05,.25,-rel[:,2])]
    R+=[tr*f*ss(hipY+.55,hipY+1.2,y)*(1-ss(bu-1.35,bu-.75,y))*(1-ss(.85,1.4,x)),tr*bk*ss(hipY+.9,hipY+1.4,y)*(1-ss(nav+.7,nav+1.5,y))*(1-ss(.9,1.5,x))]
    return np.stack(R,1)
RG=region()
for _ in range(5):
    nv=RG.copy()
    for i in used:nv[i]=RG[i]*.4+RG[list(nb[i])].mean(0)*.6
    RG=nv
dv=np.array(json.load(open(D+'proxies/clothes/shoes05/shoes05.json'))['metadata']['deleteVerts']);print('dv',dv.shape,dv.sum());RG=np.c_[RG,dv[:N]*1.];RG[~isb]=0
vi,uvv,tri=pack(V,body,np.array(J['uvs'][0]).reshape(-1,2),None)
_,ix,ww=skin(J)
UV=np.array(J['uvs'][0]).reshape(-1,2)
add('body',V,Nn,body,UV,ix,ww,RG)
json.dump(out,open('part.json','w'))
np.savez('st.npz',V=V,Nn=Nn,W=W,vi=vi,uvv=uvv,tri=tri,bust=bust,hipY=hipY,shY=shY,nav=nav)
# ---------- textura: pele + roupa pintada pela posição
S=1536
sk=Image.open(D+'skins/young_caucasian_female/textures/young_lightskinned_female_diffuse.png').convert('RGB').resize((S,S),Image.LANCZOS)
px=np.zeros((S,S,3));cov=np.zeros((S,S),bool);nr=np.zeros((S,S,3));aw=np.zeros((S,S))
arm=wsum(*[b for b in keep if re.match('upperarm|lowerarm|wrist|finger',b)])
hd=wsum('head','neck03')
for a,b,c in tri:
    p=uvv[[a,b,c]]*[S,-S]+[0,S];lo=np.floor(p.min(0)-1).astype(int);hi=np.ceil(p.max(0)+1).astype(int);lo=np.maximum(lo,0);hi=np.minimum(hi,S-1)
    if(hi<lo).any():continue
    gx,gy=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5)
    d=(p[1,1]-p[2,1])*(p[0,0]-p[2,0])+(p[2,0]-p[1,0])*(p[0,1]-p[2,1])
    if abs(d)<1e-9:continue
    l0=((p[1,1]-p[2,1])*(gx-p[2,0])+(p[2,0]-p[1,0])*(gy-p[2,1]))/d;l1=((p[2,1]-p[0,1])*(gx-p[2,0])+(p[0,0]-p[2,0])*(gy-p[2,1]))/d;l2=1-l0-l1
    e=-.12;m=(l0>=e)&(l1>=e)&(l2>=e)
    if not m.any():continue
    yy=(gy-.5).astype(int)[m];xx=(gx-.5).astype(int)[m];L=np.stack([l0[m],l1[m],l2[m]],1);t=vi[[a,b,c]]
    px[yy,xx]=L@V[t];nr[yy,xx]=L@Nn[t];aw[yy,xx]=L@arm[t];cov[yy,xx]=True
np.savez_compressed('tex.npz',px=px.astype('f4'),nr=nr.astype('f4'),aw=aw.astype('f4'),cov=cov);sk.save('skin.png')
# ---------- peças
i_=len(bones);tie=None
def pony(P,ix,ww):
    # onde o rabo prende: atrás da cabeça
    global tie
    hb=JP['head____head'];b=P[P[:,2]<P[:,2].min()+1.2];tie=np.array([0,b[:,1].max()-.35,b[b[:,1]>b[:,1].max()-.9][:,2].mean()+.45])
    bones.append({'n':'pony','p':K['head'],'h':tie.round(4).tolist(),'t':(tie+[0,-3,0]).round(4).tolist()})
    d=np.clip((tie[1]-.1-P[:,1])/1.5,0,1)*(P[:,2]<tie[2]+.35);w=d*d*(3-2*d)
    print('rabo',tie,P.min(0),P.max(0),(w>.5).sum())
    ix[:]=np.array([K['head'],i_,0,0]);ww[:]=np.stack([1-w,w,w*0,w*0],1)
def proxy(path,name,mat=0,grow=0):
    k=json.load(open(D+'proxies/'+path+'.json'));m=k['metadata']
    w=np.array(m['weights'],float);r=np.array(m['ref_vIdxs']);o=np.array(m['offsets'],float)
    P=(V[r]*w[:,:,None]).sum(1)+o
    fc=[(v,u) for v,u,_ in faces(k)];Nr=normals(P,fc);uv=np.array(k['uvs'][0]).reshape(-1,2);_,i,q=skin(k)
    if name=='hair':pony(P,i,q)
    add(name,P,Nr,fc,uv,i,q)
proxy('hair/ponytail01/ponytail01','hair');proxy('eyes/HighPolyEyes/HighPolyEyes','eyes');proxy('eyelashes/eyelashes02/eyelashes02','lash');proxy('eyebrows/eyebrow001/eyebrow001','brow');proxy('clothes/shoes05/shoes05','shoes')
json.dump(out,open('model.json','w'))
