// GRP live frames, DRAFT (levels, trace, ladder). Works round any panel, on any page; no images, no other files.
//   const f = GRP_FRAME(panel, { skin: "levels", color: "#4f86e8", color2: "#ffffff", series: [{ s: 31, sv: .935 }, ...] });
//   f.set({ skin, color, color2, series })  change anything, any time;  f.stop()  take the frame off
// series: one entry per bar or point, s = height value (shots), sv = save percentage (ladder's right side). Leave series out for the quiet frame.
// slots: how many marks ladder has room for (82 games by default; 60 for the minutes of a game).
// tight: true keeps everything within 15px of the panel's sides; on by itself on phones (620px and under).
// The panel needs position:relative and overflow:visible. Clear space outside it: 48px above, 40px left and right, 20px below. Nothing is drawn inside.
(()=>{const P=40,LOOP=6;
const H=c=>{c=c.length<5?'#'+[...c.slice(1)].map(x=>x+x).join(''):c;return[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))},rgba=(c,a)=>`rgba(${H(c).join()},${a})`,mix=(c,q,a=1)=>`rgba(${H(c).map(v=>Math.round(v+(255-v)*q)).join()},${a})`,dk=(c,q,a=1)=>`rgba(${H(c).map(v=>Math.round(v*q)).join()},${a})`;
const cl=(v,a,b)=>Math.min(b,Math.max(a,v)),ease=x=>x*x*(3-2*x);
const poly=(x,p)=>{x.beginPath();p.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));x.closePath()};
const metal=(x,p,k,y0,y1,b=1)=>{poly(x,p);const g=x.createLinearGradient(0,y0,0,y1);g.addColorStop(0,mix(k,.38,b));g.addColorStop(.16,dk(k,.62,b));g.addColorStop(1,dk(k,.24,b));x.fillStyle=g;x.fill();x.strokeStyle=mix(k,.3,.75*b);x.lineWidth=.8;x.stroke()};
const glow=(x,c,b,f)=>{x.save();x.shadowColor=c;x.shadowBlur=b*2;f();x.restore()};
const line=(x,a,b,c,d,col,w=1)=>{x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.strokeStyle=col;x.lineWidth=w;x.stroke()};
const sides=(x,w,h,k,a=.8)=>{for(const X of[-.6,w+.6]){const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,mix(k,.15,a));g.addColorStop(1,rgba(k,a*.45));x.fillStyle=g;x.fillRect(X-.7,0,1.4,h)}x.fillStyle=rgba(k,a*.5);x.fillRect(-1.3,h-.1,w+2.6,1.4)};
const D={
levels(x,w,h,k,k2,G,t,i){          // Analyzer + Deck: a slim rail with one LED column per game. White cap = shots faced that night
  sides(x,w,h,k);const T=-38,m=w/2,flip=p=>p.map(([a,b])=>[w-a,b]);
  if(i){metal(x,[[-5,1],[-5,-7],[3,-13],[w-3,-13],[w+5,-7],[w+5,1]],k,-13,1);glow(x,rgba(k,1),7,()=>{x.fillStyle=mix(k,.55);x.fillRect(14,-6.4,w-28,1.4)});return}
  metal(x,[[-6,64],[-6,T+12],[6,T],[w-6,T],[w+6,T+12],[w+6,64],[w+1,56],[w+1,1],[-1,1],[-1,56]],k,T,20);
  poly(x,[[4,-4],[4,T+14],[11,T+6],[w-11,T+6],[w-4,T+14],[w-4,-4]]);x.fillStyle='#070b0b';x.fill();x.strokeStyle='rgba(0,0,0,.8)';x.lineWidth=1;x.stroke();
  const n=G.length,lo=Math.min(...G.map(g=>g.s))-3,hi=Math.max(...G.map(g=>g.s)),a=16,sp=(w-2*a)/n,R=7,st=3.45,bw=sp-Math.min(5,sp*.22);
  G.forEach((g,j)=>{const v=cl((g.s-lo)/(hi-lo),.16,1)*R,X=a+j*sp+(sp-bw)/2,l=v*(.74+.26*Math.pow(.5+.5*Math.sin(2*Math.PI*(t/LOOP*3+j*.137)+Math.sin(j*2.3)*2),1.3));
   for(let r=0;r<R;r++){const Y=-8.2-r*st,on=r<l-.25;x.fillStyle=on?(r>4?mix(k,.62):mix(k,r*.07,.95)):'rgba(255,255,255,.055)';x.fillRect(X,Y,bw,2.15)}
   glow(x,'rgba(255,255,255,.7)',3,()=>{x.fillStyle=j===n-1?mix(k2,.35):'#fff';x.fillRect(X,-8.2-Math.ceil(v-.25)*st+.5,bw,1.2)})});
  glow(x,rgba(k,1),9,()=>{x.fillStyle=mix(k,.6);x.fillRect(4,-1.3,w-8,1.3)});
  for(const s of[0,1]){x.save();if(s){x.translate(w,0);x.scale(-1,1)}glow(x,rgba(k,1),5,()=>{x.fillStyle=mix(k,.5);x.fillRect(-4.2,8,1.3,38)});x.restore()}
},
trace(x,w,h,k,k2,G,t,i){          // Signal: the top edge itself is the line. Every game's shots faced, start of season to last night, with a pulse running along it
  sides(x,w,h,k);const A=74,n=G.length,lo=Math.min(...G.map(g=>g.s)),hi=Math.max(...G.map(g=>g.s)),pt=G.map((g,j)=>[A+(w-2*A)*j/(n-1),-5-cl((g.s-lo)/(hi-lo),0,1)*31]);
  for(const s of[0,1]){x.save();if(s){x.translate(w,0);x.scale(-1,1)}
   metal(x,[[-8,92],[-8,-4],[2,-14],[52,-14],[62,-6],[74,-6],[74,-1],[0,-1],[-1,0],[-1,82]],k,-14,90);poly(x,[[-5.4,78],[-5.4,-3],[3,-11.2],[48,-11.2],[55,-5.4],[4,-5.4],[-2.6,1],[-2.6,74]]);x.fillStyle='rgba(6,10,10,.75)';x.fill();
   glow(x,rgba(k,1),6,()=>{x.fillStyle=mix(k,.55);x.fillRect(8,-9,38,1.3);x.fillRect(-4.6,8,1.3,52)});
   for(let q=0;q<26;q++){x.fillStyle=rgba(k,.75*(1-q/26));x.fillRect(-8-(q%5?0:3),104+q*7,q%5?4:7,1)}
   metal(x,[[-6,h-46],[-6,h+1],[0,h+7],[60,h+7],[68,h+1.4],[-1,h+1.4],[-1,h-52]],k,h-50,h+7,.85);x.restore()}
  if(i){glow(x,rgba(k,1),8,()=>line(x,A,-3.4,w-A,-3.4,mix(k,.5),1.4));return}
  const path=()=>{x.beginPath();x.moveTo(...pt[0]);for(let j=1;j<n;j++){const a=pt[j-1],b=pt[j],q=(b[0]-a[0])*.45;x.bezierCurveTo(a[0]+q,a[1],b[0]-q,b[1],b[0],b[1])}};
  path();x.lineTo(w-A,-1);x.lineTo(A,-1);x.closePath();let g=x.createLinearGradient(A,0,w-A,0);g.addColorStop(0,rgba(k,0));g.addColorStop(.06,rgba(k,.26));g.addColorStop(.94,rgba(k,.26));g.addColorStop(1,rgba(k,0));x.fillStyle=g;x.fill();line(x,A,-1,w-A,-1,rgba(k,.8),1.4);
  glow(x,rgba(k,.9),5,()=>{path();x.strokeStyle=mix(k,.12);x.lineWidth=1.5;x.stroke()});
  const u=cl(t/LOOP*1.25-.02,0,1.16),X=A+(w-2*A)*u;g=x.createLinearGradient(X-230,0,X,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,'#fff');
  x.save();x.beginPath();x.rect(X-230,-60,230,70);x.clip();glow(x,mix(k,.4),10,()=>{path();x.strokeStyle=g;x.lineWidth=2;x.stroke()});x.restore();
  const e=pt[n-1],q=u>=1?1-(u-1)/.16:.35;glow(x,mix(k2,.4),4+12*Math.max(q,.35),()=>{x.beginPath();x.arc(e[0],e[1],2.6+2*Math.max(0,q-.35),0,7);x.fillStyle='#fff';x.fill()})
},
ladder(x,w,h,k,k2,G,t,i){          // Scope: 82 marks down each side, one per game. The season fills them in; the pointer sits on the last game
  sides(x,w,h,k,.9);const n=G.length,y0=30,y1=h-30,N=G.slots||82,sp=(y1-y0)/(N-1);
  line(x,-1.3,-.7,w/2-30,-.7,mix(k,.12),1.4);line(x,w/2+30,-.7,w+1.3,-.7,mix(k,.12),1.4);
  for(const s of[0,1]){x.save();if(s){x.translate(w,0);x.scale(-1,1)}
   metal(x,[[-11,34],[-11,-11],[70,-11],[74,-7.6],[-7.6,-7.6],[-7.6,30]],k,-11,34);metal(x,[[-11,h-34],[-11,h+11],[52,h+11],[56,h+7.6],[-7.6,h+7.6],[-7.6,h-30]],k,h-34,h+11,.85);
   for(let q=0;q<30;q++){x.fillStyle=mix(k,.2,.8*(1-q/30));x.fillRect(84+q*7,-4-(q%5?3:6.5),1.1,q%5?3:6.5)}
   if(G.tight){x.translate(-2,0);x.scale(.36,1);x.translate(5,0)}
   if(!i){const head=n-1,u=ease(cl(t/LOOP/.55,0,1))*head,pul=t/LOOP>.55?Math.sin((t/LOOP-.55)/.45*Math.PI):0;
    for(let j=0;j<N;j++){const Y=y0+j*sp,g=G[j],L=g?4+cl(s?(g.sv-.82)/.16:(g.s-14)/30,0,1)*17:3,near=g?Math.max(0,1-Math.abs(j-u)/5):0;
     x.fillStyle=g?mix(k,.12+.75*near,.62+.38*near):'rgba(255,255,255,.17)';if(near>.3)glow(x,mix(k,.3),6*near,()=>x.fillRect(-13-L,Y-1,L,2.1));else x.fillRect(-13-L,Y-.9,L,g?1.9:1)}
    line(x,-12,y0-6,-12,y1+6,rgba(k,.55),1);const Y=y0+u*sp;x.globalAlpha=Math.min(1,cl((LOOP-t)/.5,0,1),cl(t/.3,0,1));glow(x,mix(k2,.3),6+12*pul,()=>{poly(x,[[-10.6,Y],[-2.6,Y-4.6],[-2.6,Y+4.6]]);x.fillStyle='#fff';x.fill()});x.globalAlpha=1}
   else for(let q=0;q<9;q++){x.fillStyle=mix(k,.12,.7*(1-q/9));x.fillRect(-13-(q%4?5:11),30+q*sp,q%4?5:11,1.4)}
   x.restore()}
  const b=i?.4:.5+.5*Math.sin(t/LOOP*2*Math.PI*2);glow(x,rgba(k,1),6+7*b,()=>{x.beginPath();x.arc(w/2,-.7,3.2+b,0,7);x.fillStyle=mix(k,.75);x.fill()})
}};
window.GRP_FRAME=(el,o)=>{const c=document.createElement('canvas'),calm=matchMedia('(prefers-reduced-motion: reduce)');let live=true,seen=true,last=0;o={skin:'levels',color:'#d9b872',color2:'#ffffff',...o};
 c.setAttribute('aria-hidden','true');c.style.cssText=`position:absolute;left:-${P}px;top:-${P+10}px;z-index:7;pointer-events:none`;if(getComputedStyle(el).position==='static')el.style.position='relative';el.append(c);
 const draw=t=>{const tight=o.tight??innerWidth<=620,E=tight?15:P,w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio||1);if(!w||!h)return;const cw=w+2*E,ch=h+2*P+10;if(c.width!==Math.round(cw*d)||c.height!==Math.round(ch*d)){c.width=Math.round(cw*d);c.height=Math.round(ch*d);c.style.width=cw+'px';c.style.height=ch+'px'}
  const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,cw,ch);c.style.left=-E+'px';x.translate(E,P+10);const G=(o.series||[]).slice();G.tight=tight;G.slots=Math.max(o.slots||82,G.length);D[o.skin](x,w,h,o.color,o.color2,G,t%LOOP,G.length<2?1:0)};
 const still=4.4,io=new IntersectionObserver(e=>{seen=e[0].isIntersecting});io.observe(el);const ro=new ResizeObserver(()=>draw(calm.matches?still:performance.now()/1000));ro.observe(el);
 const run=n=>{if(!live)return;if(seen&&!calm.matches&&n-last>32){last=n;draw(n/1000)}requestAnimationFrame(run)};requestAnimationFrame(run);
 return{set(q){Object.assign(o,q);draw(calm.matches?still:performance.now()/1000)},stop(){live=false;io.disconnect();ro.disconnect();c.remove()},draw}}})();
