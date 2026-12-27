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
for n,w in [('head/head-oval',.55),('head/head-invertedtriangular',.12),('head/head-scale-horiz-decr',.3),('head/head-age-decr',.35),('forehead/forehead-scale-vert-decr',.18),('forehead/forehead-trans-backward',.1),
  ('hip/hip-scale-horiz-incr',.6),('measure/measure-waist-circ-decr',.3),('measure/measure-thigh-circ-incr',.35),('measure/measure-upperarm-circ-decr',.35),('stomach/stomach-tone-incr',.2),('buttocks/buttocks-volume-incr',.45),
  *[(f'{a}/{s_}-{b}',w) for s_ in'rl' for a,b,w in(('cheek','cheek-bones-incr',.3),('cheek','cheek-volume-decr',.12),('eyes','eye-scale-incr',.6),('eyes','eye-height2-incr',.02),('eyes','eye-height1-incr',.02),('eyes','eye-corner2-up',.3),('eyes','eye-bag-decr',.5),('eyes','eye-push1-out',.12))],
  ('nose/nose-scale-horiz-decr',.45),('nose/nose-scale-vert-decr',.25),('nose/nose-point-up',.35),('nose/nose-volume-decr',.35),('nose/nose-point-width-decr',.4),('nose/nose-width2-decr',.35),('nose/nose-width3-decr',.4),('nose/nose-hump-decr',.3),
  ('mouth/mouth-upperlip-volume-incr',.3),('mouth/mouth-lowerlip-volume-incr',.12),('mouth/mouth-upperlip-height-incr',.25),('mouth/mouth-cupidsbow-incr',.25),('mouth/mouth-scale-horiz-incr',.12),('mouth/mouth-angles-up',.4),
  ('chin/chin-width-decr',.35),('neck/neck-scale-horiz-decr',.45),('neck/neck-scale-depth-decr',.25),('chin/chin-prominent-incr',.18),('expression/units/caucasian/mouth-corner-puller',.12)]:
    T(n,w)
V0=V.copy()
# ---- estilo desenho animado: olhos grandes, nariz pequeno, bochecha cheia, cabeça maior
def joint(n):return V[md['joint_pos_idxs'][n]].mean(0)
hd_=V[:,1]>6.05
def fall(c,r,p=1):
    d=np.linalg.norm((V-c)/np.array(r),axis=1);return (np.exp(-(d**2)**p)*hd_)[:,None]
E0=joint('eye.L____head');front=(V[:,2]>.35)
# pescoço fino, cabeça grande
nk_=np.exp(-((V[:,1]-6.05)/.42)**2)*(abs(V[:,0])<.75);cz=joint('neck02____head')[2]
V[:,0]*=1-.17*nk_;V[:,2]=cz+(V[:,2]-cz)*(1-.12*nk_)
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
hj=np.array(JP['head____head']);nk=np.array(JP['neck02____head']);print('cab',hj,nk)
cz_=nk[2]+(V[:,1]-nk[1])*((hj[2]-nk[2])/(hj[1]-nk[1]));hi=V[:,1]>hj[1]+.5
rr_=np.hypot(V[:,0],V[:,2]-cz_);lim=.62;sq=(V[:,1]>nk[1]-.25)&(rr_>lim);wq=np.clip((V[:,1]-nk[1]+.25)/.45,0,1);f_=np.where(sq,1+wq*(lim/np.maximum(rr_,1e-6)-1),1);V[:,0]*=f_;V[:,2]=cz_+(V[:,2]-cz_)*f_
Nn=normals(V,body)
add('body',V,Nn,[(v,u) for v,u in body if not hi[np.array(v)].any()],UV,ix,ww,RG)
json.dump(out,open('part.json','w'))
np.savez('st.npz',V=V,Nn=Nn,W=W,vi=vi,uvv=uvv,tri=tri,bust=bust,hipY=hipY,shY=shY,nav=nav)
# ---------- textura: pele + roupa pintada pela posição
S=1536
sk=Image.open(D+'skins/young_caucasian_female/textures/young_lightskinned_female_diffuse.png').convert('RGB').resize((S,S),Image.LANCZOS)
px=np.zeros((S,S,3));p0=np.zeros((S,S,3));cov=np.zeros((S,S),bool);nr=np.zeros((S,S,3));aw=np.zeros((S,S))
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
    px[yy,xx]=L@V[t];p0[yy,xx]=L@V0[t];nr[yy,xx]=L@Nn[t];aw[yy,xx]=L@arm[t];cov[yy,xx]=True
np.savez_compressed('tex.npz',px=px.astype('f4'),p0=p0.astype('f4'),nr=nr.astype('f4'),aw=aw.astype('f4'),cov=cov);sk.save('skin.png')
# ---------- peças
i_=len(bones);HB=['cabE','cabD','cabT']
def curls(cap):
    rg=np.random.default_rng(7);cap=cap[(cap[:,1]>joint('head____head')[1]+.5)&((cap[:,2]<.9)|(cap[:,1]>cap[:,1].max()-1.2))];hcen=np.array([0,cap[:,1].max()-1.25,cap[:,2].mean()-.05]);rad=np.array([1.22,1.28,1.45])
    pick=[cap[0]]
    d=np.full(len(cap),9.)
    for _ in range(169):
        d=np.minimum(d,np.linalg.norm(cap-pick[-1],axis=1));pick.append(cap[d.argmax()])
    for n,x,z_ in(('cabE',.7,-.1),('cabD',-.7,-.1),('cabT',0,-.8)):
        h=hcen+[x,.55,z_];bones.append({'n':n,'p':K['head'],'h':h.round(4).tolist(),'t':(h-[0,3,0]).round(4).tolist()})
    ST=[];MT_=[];y_sh=joint('upperarm01.L____head')[1]
    for c,r0 in enumerate(pick):
        n=(r0-hcen)/rad;n/=np.linalg.norm(n);top=n[1];sgn=np.sign(r0[0]) if abs(r0[0])>.05 else (1 if c%2 else -1)
        fr=max(0,n[2]);L=rg.uniform(3.5,4.4)*(1-.12*max(0,top))*(.82 if fr>.6 else 1);seg=48;st=L/seg
        p=r0-n*.05;dr=n*.9+np.array([sgn*.75*fr,.35*(1-top)*.6,-.35*fr]);dr/=np.linalg.norm(dr);path=[];puff=rg.uniform(.75,1.25)
        for k in range(seg+1):
            path.append(p.copy());t=k/seg;g=np.array([0,-1.,0]);ou=np.array([n[0]+.25*sgn,0,n[2]*.6-.25])*puff
            dr=dr+g*st*(1.5+1.6*t)+ou*st*.62*(1-t)
            q=p+dr*st;e=(q-hcen)/(rad*1.05);m=np.linalg.norm(e)
            if m<1:dr=dr+e/m*(1-m)*4
            # deixa o rosto livre
            if p[2]>hcen[2]+.35 and p[1]<hcen[1]+.75:
                lim=1.02+.22*min(1,max(0,hcen[1]+.75-p[1]));
                if abs(p[0])<lim:dr=dr+np.array([sgn*(lim-abs(p[0]))*3.2,0,-.25])
            # não entra no ombro
            if p[1]<y_sh+1.05 and abs(p[0])<2.1 and -1.0<p[2]<1.3:dr=dr+np.array([sgn*.25,.75,.45 if p[2]>.1 else -.75])*st*4
            dr/=np.linalg.norm(dr);p=p+dr*st
        ps=np.array(path)[::3];side=0 if r0[0]>.45 else 1 if r0[0]<-.45 else 2
        dp=np.clip(np.linalg.norm((ps-hcen)/rad,axis=1)-1,0,1.4)/1.4
        ST.append(np.c_[ps,dp]);MT_.append([side,rg.uniform(0,6.28),rg.choice([-1,1])*rg.uniform(4.4,6.2),rg.uniform(.13,.2),rg.uniform(.115,.15),rg.uniform(.8,1.2)])
    out['curls']={'n':len(ST),'k':len(ST[0]),'p':b64(np.array(ST).astype('<f4')),'m':b64(np.array(MT_).astype('<f4')),'b':i_,'h':K['head']}
def proxy(path,name,mat=0,grow=0):
    k=json.load(open(D+'proxies/'+path+'.json'));m=k['metadata']
    w=np.array(m['weights'],float);r=np.array(m['ref_vIdxs']);o=np.array(m['offsets'],float)
    P=(V[r]*w[:,:,None]).sum(1)+o
    fc=[(v,u) for v,u,_ in faces(k)];Nr=normals(P,fc);uv=np.array(k['uvs'][0]).reshape(-1,2);_,i,q=skin(k)
    if name=='hair':
        im=np.asarray(Image.open(D+'proxies/hair/ponytail01/textures/ponytail01_diffuse.png').convert('RGBA'),float);uvv={}
        for v,u in fc:
            for a,b in zip(v,u):uvv[a]=uv[b]
        al=np.array([im[int((1-uvv[a][1])%1*(im.shape[0]-1)),int(uvv[a][0]%1*(im.shape[1]-1)),3] if a in uvv else 0 for a in range(len(P))])
        hb=joint('head____head');tail=(P[:,2]<P[P[:,1]>hb[1]+1.2][:,2].min()+.12)&(P[:,1]<P[:,1].max()-.2)
        cap=P[(al>150)&~tail];np.save('hairp.npy',cap);curls(cap);fc=[(v,u) for v,u in fc if not tail[v].any()]
    add(name,P,Nr,fc,uv,i,q)
proxy('clothes/shoes05/shoes05','shoes')
np.savez('face.npz',mouth=JP.get('special03____head',V[used].mean(0)),head=JP['head____head'],eye=JP['eye.L____head'] if 'eye.L____head' in JP else [.6,7.3,1.2])
print({k:v.round(2).tolist() for k,v in JP.items() if re.match('eye|oris|special|levator|risorius',k) and 'head' in k})
json.dump(out,open('model.json','w'))
