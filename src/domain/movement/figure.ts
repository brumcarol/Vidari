/**
 * O boneco dos exercícios (27/12), desenhado de lado e virado para a direita, aprovado na prévia.
 * Uma pose guarda só o quadril, a inclinação do tronco, a curva da coluna, a cabeça, as mãos e os pés; joelhos e cotovelos saem da conta.
 */
export type Pt = [number, number]
/** m mão, p tornozelo, f giro do pé, k lado do joelho, e lado do cotovelo, z encurtamento da perna (joelhos vindo para quem olha) */
export type Limb = { m: Pt; p: Pt; f?: number; k?: number; e?: number; z?: number }
/** h quadril, t inclinação do tronco (graus, 0 em pé), c curva da coluna, n cabeça, R/L lado de perto e de longe */
export type Pose = { h: Pt; t: number; c: number; n: number; R: Limb; L?: Limb }
export type Muscle = 'quad' | 'post' | 'pant' | 'gluteo' | 'peito' | 'costas' | 'ombro' | 'biceps' | 'triceps' | 'abdomen' | 'lombar'
export type Prop = 'halter' | 'barra'

const LEN={t:56,u:29,a:27,q:44,s:42}
const ik=(a:Pt,b:Pt,l1:number,l2:number,s:number):[Pt,Pt]=>{let dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;const D=Math.min(d,l1+l2-.4);if(D<d){dx*=D/d;dy*=D/d;d=D}const m=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-m*m)),ux=dx/d,uy=dy/d;return[[a[0]+ux*m+uy*h*s,a[1]+uy*m-ux*h*s],[a[0]+dx,a[1]+dy]]}
const f1=(n:number)=>n.toFixed(1)
const cap=(a:Pt,b:Pt,r1:number,r2:number)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/d,ny=(b[0]-a[0])/d;return`M${f1(a[0]+nx*r1)} ${f1(a[1]+ny*r1)}A${r1} ${r1} 0 0 1 ${f1(a[0]-nx*r1)} ${f1(a[1]-ny*r1)}L${f1(b[0]-nx*r2)} ${f1(b[1]-ny*r2)}A${r2} ${r2} 0 0 1 ${f1(b[0]+nx*r2)} ${f1(b[1]+ny*r2)}Z`}
const sm=(p:Pt[])=>{const n=p.length;let d=`M${f1(p[0]![0])} ${f1(p[0]![1])}`;for(let i=0;i<n;i++){const a=p[(i-1+n)%n]!,b=p[i]!,c=p[(i+1)%n]!,e=p[(i+2)%n]!;d+=`C${f1(b[0]+(c[0]-a[0])/6)} ${f1(b[1]+(c[1]-a[1])/6)} ${f1(c[0]-(e[0]-b[0])/6)} ${f1(c[1]-(e[1]-b[1])/6)} ${f1(c[0])} ${f1(c[1])}`}return d+'Z'}
// parte do corpo com contorno próprio: at(k) dá o ponto do osso e a direção da frente; fr/bk são as larguras da frente e das costas
type At=(k:number)=>number[]
const part=(at:At,ks:number[],fr:number[],bk:number[])=>{const F:Pt[]=[],B:Pt[]=[];ks.forEach((k,i)=>{const[x,y,fx,fy]=at(k) as [number,number,number,number];F.push([x+fx*fr[i]!,y+fy*fr[i]!]);B.unshift([x-fx*bk[i]!,y-fy*bk[i]!])});return sm([...F,...B])}
const bone=(a:Pt,b:Pt):At=>{const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;return(k:number)=>[a[0]+dx*k,a[1]+dy*k,dy/d,-dx/d]}
const KS=[0,.33,.7,1],neg=(a:number[])=>a.map(x=>-x),mul=(a:number[],k:number)=>a.map(x=>x*k)
const W_={th:[[11.5,12.6,10,7.8],[11,11.4,8.8,7]],cf:[[7.6,6.6,5,4.2],[7.2,9.8,6.4,4]],ua:[[6.4,6.8,5.8,4.6],[6.4,6.6,5.4,4.5]],fa:[[4.7,5.1,3.8,2.9],[4.6,4.9,3.6,2.8]]}
const seg=(cl:string,a:Pt,b:Pt,w:number[][],on?:(string|false)[]|0)=>{const at=bone(a,b),f=w[0]!,k=w[1]!;let h=`<path class="${cl}" d="${part(at,KS,f,k)}"/><path class="sh" d="${part(at,KS,neg(mul(k,.25)),mul(k,.98))}"/>`
if(on)for(const s of on.filter(Boolean)){const q=[.1,.38,.68,.93],i=[.35,.96,.86,.3];h+=s=='f'?`<path class="mu" d="${part(at,q,f.map((x,j)=>x*i[j]!),[1,2.5,1.5,1])}"/><path class="fb" d="${part(at,[.2,.4,.62,.82],f.map((x,j)=>x*[.3,.55,.5,.25][j]!),neg(f.map((x,j)=>x*[.25,.4,.36,.2][j]!)))}"/>`:`<path class="mu" d="${part(at,q,[1,2.5,1.5,1],k.map((x,j)=>x*i[j]!))}"/><path class="fb" d="${part(at,[.2,.4,.62,.82],neg(k.map((x,j)=>x*[.25,.4,.36,.2][j]!)),k.map((x,j)=>x*[.3,.55,.5,.25][j]!))}"/>`}return h}
const dotc=(c:string,p:Pt,r:number)=>`<circle class="${c}" cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}"/>`
const HEAD=(K:Pt,a:number,lag?:number[])=>{const g=a*Math.PI/180,W=(x:number,y:number):Pt=>[K[0]+x*Math.cos(g)-y*Math.sin(g),K[1]+x*Math.sin(g)+y*Math.cos(g)],B=W(-9,-7),b1=W(-15,-6),lx=lag?.[0]??0,ly=lag?.[1]??0,E:Pt=[b1[0]-lx*1.1,Math.min(200,b1[1]+17-ly*.5)],mid:Pt=[(B[0]+b1[0])/2+(b1[0]-B[0])*.9,(B[1]+b1[1])/2+(b1[1]-B[1])*.9-1]
const tail=`<path class="hr" d="M${f1(B[0])} ${f1(B[1]-3)}Q${f1(mid[0])} ${f1(mid[1]-4)} ${f1((mid[0]+E[0])/2-3)} ${f1((mid[1]+E[1])/2)}T${f1(E[0])} ${f1(E[1])}Q${f1(E[0]+3)} ${f1((mid[1]+E[1])/2+2)} ${f1(B[0]+1)} ${f1(B[1]+4)}Z"/>`
return tail+`<g transform="translate(${f1(K[0])} ${f1(K[1])}) rotate(${f1(a)})"><path class="sk" d="M-7 8C-12 2-11-11 0-12C7-12.5 9.3-7.4 8.9-3.6L11.4.9C11.6 1.9 10.2 2.2 9.5 2.3L9.9 4.3C9.9 5 9.3 5.3 9.3 5.8C9.6 9.2 7 11.2 4 11C0 10.6-3 9.6-7 8Z"/><path class="hr" d="M8.6-5.4C8.8-12.6 1-15.4-5.4-12.4C-11.6-9.4-12.4-1-9.4 5.6C-8.4 7.6-6.4 8.4-5.6 7.4C-4.6 5-4.8 2.4-3.8.4C-2.6-3 3.4-3.8 8.6-5.4Z"/><path class="sk" d="M-3.4-.4C-1-1.4.6.4-.4 2.4C-1 4-2.8 4.2-3.4 3Z"/><path class="ln_" d="M4.8-3.9Q6.4-4.9 7.9-4.2M5.4-.9Q6.8-1.7 7.9-.7M6.8 5.4Q8 5.9 9.2 5.4"/><circle class="el" cx="-8.6" cy="-7" r="1.9"/></g>`}
export function draw(p:Pose,M:readonly Muscle[],prop?:Prop,o:{lag?:number[];g?:number;cable?:Pt}={}){const has=(x:Muscle)=>M.includes(x),H=p.h,r=p.t*Math.PI/180,u:Pt=[Math.sin(r),-Math.cos(r)],F:Pt=[-u[1],u[0]]
const S:Pt=[H[0]+u[0]*LEN.t,H[1]+u[1]*LEN.t],C:Pt=[(H[0]+S[0])/2-F[0]*p.c,(H[1]+S[1])/2-F[1]*p.c]
const nr=(p.t+p.n)*Math.PI/180,N:Pt=[S[0]+Math.sin(nr)*10,S[1]-Math.cos(nr)*10],K:Pt=[S[0]+Math.sin(nr)*26+Math.cos(nr)*2,S[1]-Math.cos(nr)*26+Math.sin(nr)*2]
const limb=(l:Limb,far:number)=>{const z=l.z??1,[kn,an]=ik(H,l.p,LEN.q*z,LEN.s*z,l.k??1),[el,ha]=ik(S,l.m,LEN.u,LEN.a,l.e??-1),fr=(l.f??0)*Math.PI/180,c=Math.cos(fr),s=Math.sin(fr),ft=([[-5,-4],[-6.8,3],[-4.5,7.4],[6,6.6],[15,7.4],[18.6,5.2],[11,.4],[4,-4.6]] as Pt[]).map(([x,y]):Pt=>[an[0]+x*c-y*s,an[1]+x*s+y*c])
const leg=`<path class="sk" d="${sm(ft)}"/>`+seg('lg',kn,an,W_.cf,far?0:[has('pant')&&'b'])+dotc('lg',kn,7.4)+seg('lg',H,kn,W_.th,far?0:[has('quad')&&'f',has('post')&&'b'])+`<path class="cu" d="${part(bone(kn,an),[.93,.96,.985,1],[4.7,4.6,4.5,4.4],[4.6,4.5,4.4,4.3])}"/>`
const d=Math.hypot(ha[0]-el[0],ha[1]-el[1])||1,hx=(ha[0]-el[0])/d,hy=(ha[1]-el[1])/d,h2:Pt=[ha[0]+hx*4.5,ha[1]+hy*4.5]
const arm=seg('sk',el,ha,W_.fa)+dotc('sk',el,4.5)+`<path class="sk" d="${cap(ha,h2,3.6,2.9)}"/>`+seg('sk',S,el,W_.ua,far?0:[has('biceps')&&'f',has('triceps')&&'b'])+(far?'':has('ombro')?dotc('mu',S,6.7):dotc('tp',[S[0]-u[0]*-1,S[1]-u[1]*-1],6.6))+(prop=='barra'&&!far?`<circle class="hw" cx="${f1(ha[0])}" cy="${f1(ha[1])}" r="13"/><circle class="hc" cx="${f1(ha[0])}" cy="${f1(ha[1])}" r="4"/>`:'')+(o.cable&&!far?`<path class="cb" d="M${o.cable.join(' ')}L${f1(ha[0])} ${f1(ha[1])}"/>`:'')+(prop=='halter'?`<path class="hl" d="M${f1(ha[0]-10)} ${f1(ha[1]+3)}h20"/><path class="hp" d="M${f1(ha[0]-10)} ${f1(ha[1]-4)}v14M${f1(ha[0]+10)} ${f1(ha[1]-4)}v14"/><path class="hp hp2" d="M${f1(ha[0]-14)} ${f1(ha[1]-1)}v8M${f1(ha[0]+14)} ${f1(ha[1]-1)}v8"/>`:'')
return{leg,arm,an,ha}}
const L=limb(p.L??p.R,1),R=limb(p.R,0)
const at=(k:number)=>{const i=1-k,x=i*i*H[0]+2*i*k*C[0]+k*k*S[0],y=i*i*H[1]+2*i*k*C[1]+k*k*S[1],tx=2*i*(C[0]-H[0])+2*k*(S[0]-C[0]),ty=2*i*(C[1]-H[1])+2*k*(S[1]-C[1]),d=Math.hypot(tx,ty)||1;return[x,y,-ty/d,tx/d]}
const TK=[-.04,.16,.4,.74,.96,1.06],TF=[8,9.4,7.8,12.2,9.4,4],TB=[10,10.6,7.6,10,8.6,4]
const area=(a:number,b:number,i:number,w:number,sd:number)=>{const q=[a,a+(b-a)*.35,a+(b-a)*.7,b],m=[.5,1,1,.4];return`<path class="mu" d="${sd>0?part(at,q,m.map(x=>x*w),neg(m.map(()=>i))):part(at,q,neg(m.map(()=>i)),m.map(x=>x*w))}"/>`}
const g:Pt=[H[0]-F[0]*4.6-u[0]*2,H[1]-F[1]*4.6-u[1]*2],ga=`rotate(${f1(p.t)} ${f1(g[0])} ${f1(g[1])})`,glu=(c:string,x:number,y:number)=>`<ellipse class="${c}" cx="${f1(g[0])}" cy="${f1(g[1])}" rx="${x}" ry="${y}" transform="${ga}"/>`
const tor=`<path class="tp" d="${part(at,TK,TF,TB)}"/><path class="sh" d="${part(at,TK,neg(mul(TB,.3)),mul(TB,.98))}"/><path class="lg" d="${part(at,[-.08,.05,.14,.2],[8,9.6,9.5,9.2],[9,11,10.6,10])}"/>`
return`<g class="far">${L.arm}${L.leg}</g>${HEAD(K,p.t+p.n,o.lag)}<path class="sk" d="${cap(S,N,5.4,4.7)}"/>${tor}<g style="opacity:${o.g??1}">${has('peito')?area(.52,.96,1,11.6,1):''}${has('costas')?area(.36,.98,1,9.4,-1):''}${has('abdomen')?area(.14,.6,2,8.6,1):''}${has('lombar')?area(.06,.5,2,9.2,-1):''}</g>${glu('lg',10.4,12)}${R.leg}<g style="opacity:${o.g??1}">${has('gluteo')?glu('mu',7.6,9.6):''}</g>${R.arm}`}
const mixN=(a:number,b:number,k:number)=>a+(b-a)*k,mixP=(a:Pt,b:Pt,k:number):Pt=>[mixN(a[0],b[0],k),mixN(a[1],b[1],k)]
const mixS=(a:Limb,b:Limb,k:number):Limb=>({m:mixP(a.m,b.m,k),p:mixP(a.p,b.p,k),f:mixN(a.f??0,b.f??0,k),k:mixN(a.k??1,b.k??1,k),e:mixN(a.e??-1,b.e??-1,k),z:mixN(a.z??1,b.z??1,k)})
export const mix=(a:Pose,b:Pose,k:number):Pose=>{k=k*k*(3-2*k);return{h:mixP(a.h,b.h,k),t:mixN(a.t,b.t,k),c:mixN(a.c,b.c,k),n:mixN(a.n,b.n,k),R:mixS(a.R,b.R,k),L:mixS(a.L??a.R,b.L??b.R,k)}}
/** Onde está o ombro (usado pela setinha e pela sombra). */
export const shoulder = (p: Pose): Pt => [p.h[0] + Math.sin((p.t * Math.PI) / 180) * LEN.t, p.h[1] - Math.cos((p.t * Math.PI) / 180) * LEN.t]
/** Onde está a cabeça. */
export const headAt = (p: Pose): Pt => [shoulder(p)[0] + Math.sin(((p.t + p.n) * Math.PI) / 180) * 26, shoulder(p)[1] - Math.cos(((p.t + p.n) * Math.PI) / 180) * 26]

export type TrailKey = 'h' | 'm' | 'p' | 's' | 'c'
const joint = (p: Pose, k: TrailKey): Pt => (k === 'm' ? p.R.m : k === 'p' ? p.R.p : k === 's' ? shoulder(p) : k === 'c' ? [(p.h[0] + shoulder(p)[0]) / 2 - p.c * 0.9 * Math.cos((p.t * Math.PI) / 180), (p.h[1] + shoulder(p)[1]) / 2 - p.c * 0.9 * Math.sin((p.t * Math.PI) / 180) - 10] : p.h)
/** A setinha pontilhada do movimento, da primeira para a segunda pose. */
export function trail(a: Pose, b: Pose, key: TrailKey, off: Pt): { path: string; head: string } {
  const P = Array.from({ length: 9 }, (_, i): Pt => {
    const q = joint(mix(a, b, i / 8), key)
    return [q[0] + off[0], q[1] + off[1]]
  })
  const e = P[8]!
  const z = P[6]!
  const n = Math.atan2(e[1] - z[1], e[0] - z[0])
  const h = (t: number) => `${f1(e[0] - Math.cos(n + t) * 8)} ${f1(e[1] - Math.sin(n + t) * 8)}`
  return { path: `M${P.map((q) => `${f1(q[0])} ${f1(q[1])}`).join('L')}`, head: `M${h(0.55)}L${f1(e[0])} ${f1(e[1])}L${h(-0.55)}` }
}
