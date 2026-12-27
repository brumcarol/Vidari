const {chromium}=require('playwright'),fs=require('fs')
const page=`<canvas id=b width=1200 height=1300></canvas><canvas id=f width=1200 height=1300></canvas><script>
let sd=11;const R=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},U=(a,b)=>a+(b-a)*R()
const cr=(P,t)=>{const n=P.length-1,x=Math.min(n-1e-4,t*n),i=x|0,k=x-i,g=j=>P[Math.max(0,Math.min(n,j))],[a,b,c,d]=[g(i-1),g(i),g(i+1),g(i+2)];return[0,1].map(q=>.5*(2*b[q]+(c[q]-a[q])*k+(2*a[q]-5*b[q]+4*c[q]-d[q])*k*k+(3*b[q]-a[q]-3*c[q]+d[q])*k*k*k))}
// uma mecha: fita larga que ondula de leve; luz na crista da onda, sombra na dobra
function lock(c,P,w,amp,waves,ph,tone,fade){const N=90,pts=[];for(let i=0;i<=N;i++){const t=i/N,p=cr(P,t),q=cr(P,Math.min(1,t+.01)),o=cr(P,Math.max(0,t-.01));let dx=q[0]-o[0],dy=q[1]-o[1],l=Math.hypot(dx,dy)||1;const nx=-dy/l,ny=dx/l,a=ph+waves*6.283*t**.92,s=Math.sin(a)*amp*Math.min(1,t*2.2)*(1+.25*t);pts.push({x:p[0]+nx*s,y:p[1]+ny*s,nx,ny,a,t})}
 const W=t=>w*(.62+.38*Math.min(1,t*4))*(1-Math.pow(Math.max(0,(t-.45)/.55),1.7)*.93)
 const S=Math.round(w*1.5);for(let j=0;j<=S;j++){const u=j/S*2-1,jit=U(-.05,.05),st=tone*U(.72,1.2),end=U(.9,1);let e=1-u*u;
  for(let i=0;i<N*end;i++){const A=pts[i],B=pts[i+1],k=(p)=>{const h=W(p.t)*(u+jit)*.5*(1+.18*Math.sin(p.a+1.2));return[p.x+p.nx*h,p.y+p.ny*h]};const[a0,a1]=k(A),[b0,b1]=k(B);let L=.30+.34*e*e+.42*Math.pow(Math.max(0,Math.sin(A.a+.9+u*.7)),2.4)*(.45+.55*e);L*=st*(.62+.5*Math.min(1,A.t*2.6));const h=Math.max(0,L);c.strokeStyle='rgba('+[20+h*112,11+h*70,8+h*50].map(Math.round)+','+(fade?Math.min(1,A.t*6)*(A.t>.8?1-(A.t-.8)*2.2:1):(A.t>.8?1-(A.t-.8)*2.6:1))+')';c.lineWidth=2.1;c.lineCap='round';c.beginPath();c.moveTo(a0,a1);c.lineTo(b0,b1);c.stroke()}}}
const B=b.getContext('2d'),F=f.getContext('2d'),O=[90,60]
B.translate(...O);F.translate(...O)
// as ondas andam juntas (fase pela altura), por isso o cabelo ondula macio em vez de embaralhar
for(let i=0;i<16;i++){const x=400+i*18;lock(B,[[540,U(200,280)],[x,430],[x+U(-12,12),650],[540+(x-540)*1.15,U(820,930)]],U(60,80),10,1.6,U(0,.8),.5,false)}
for(let i=0;i<54;i++){const s=i%2?1:-1,k=i/54,out=(k*1.7)%1;lock(B,[[540+s*U(60,190),U(190,290)],[540+s*(185+95*out),420],[540+s*(175+195*out),700],[540+s*(110+215*out),U(960,1120)]],U(50,76),U(20,27),U(2,2.35),(s>0?0:3.1)+U(-.45,.45)+out*.6,.66+.26*out,false)}
const L=[]
for(let i=0;i<13;i++){const o=i/12;L.push([-1,o]);L.push([1,o])}
L.sort((a,b)=>b[1]-a[1])
for(const [s,o] of L){const x=s<0?[455-95*o,352-122*o,322-118*o,262-118*o,292-112*o]:[625+75*o,735+100*o,768+118*o,826+92*o,792+108*o];lock(F,[[x[0],96+95*o+U(-8,8)],[x[1],250+20*o],[x[2],450],[x[3],690],[x[4],U(890,1050)]],U(46,60),U(17,23),U(2,2.25),(s>0?-.2:2.9)+U(-.28,.28)+o*.7,U(.86,1.12),true)}
</script>`
;(async()=>{const br=await chromium.launch(),p=await br.newPage();await p.setContent(page);for(const k of['b','f'])fs.writeFileSync('h'+k+'.png',Buffer.from((await p.evaluate(k=>document.getElementById(k).toDataURL(),k)).split(',')[1],'base64'));await br.close()})()
