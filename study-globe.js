/* Small globe for a Breakdown (Goldy, 2026-12-24): every study at its real place in the Master Oracle (oracle-3d-layout.js),
   colored by its first topic, with one study lit and linked to its five closest matches. Use: <canvas data-study="12"> with the id from data.js.
   It sways around the lit study and only runs while it is on screen. */
(() => {
const LAY = window.GRP_ORACLE3D_LAYOUT; if (!LAY || typeof REC === "undefined") return;
const root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const tone = (k) => getComputedStyle(root).getPropertyValue("--t-" + k).trim() || "#3fd8cf";
const G = REC.filter((r) => LAY.dirs[r.i] && (r.tp || []).length).map((r) => [r.i, ...LAY.dirs[r.i], r.tp[0]]);
document.querySelectorAll("canvas[data-study]").forEach((cv) => {
const id = +cv.dataset.study, me = G.find((g) => g[0] === id), N = [...new Set([...((LAY.near || {})[id] || []), ...Object.keys(LAY.near || {}).filter((k) => (LAY.near[k] || []).includes(id)).map(Number)])]; if (!me) return;
const x = cv.getContext("2d"); let W = 0, H = 0, on = false;
const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); };
const lon0 = Math.atan2(me[1], me[3]), lat0 = Math.asin(me[2]);
function draw(t){const c=tone(me[4]);const a=lon0+Math.sin(t/4200)*.42+.12,b=lat0-.18,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),R=.44*Math.min(W,H),cx=W/2,cy=H*.5;
const P=(X,Y,Z)=>{const u=X*ca-Z*sa,z=X*sa+Z*ca;return[cx+R*u,cy-R*(Y*cb-z*sb),Y*sb+z*cb]};x.clearRect(0,0,W,H);
const g=x.createRadialGradient(cx,cy,R*.2,cx,cy,R*1.25);g.addColorStop(0,c+'22');g.addColorStop(1,c+'00');x.fillStyle=g;x.fillRect(0,0,W,H);
x.strokeStyle='rgba(130,165,160,.28)';x.lineWidth=1;x.beginPath();x.arc(cx,cy,R,0,7);x.stroke();for(let i=0;i<12;i++){x.beginPath();let on=0;for(let j=0;j<=40;j++){const la=-Math.PI/2+j*Math.PI/40,lo=i*Math.PI/6,p=P(Math.cos(la)*Math.sin(lo),Math.sin(la),Math.cos(la)*Math.cos(lo));if(p[2]>0){on?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]);on=1}else on=0}x.stroke()}
for(let i=-2;i<=2;i++){x.beginPath();let on=0;const la=i*Math.PI/6;for(let j=0;j<=60;j++){const lo=j*Math.PI/30,p=P(Math.cos(la)*Math.sin(lo),Math.sin(la),Math.cos(la)*Math.cos(lo));if(p[2]>0){on?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]);on=1}else on=0}x.stroke()}
const m=P(me[1],me[2],me[3]);N.forEach(id=>{const o=G.find(q=>q[0]===id);if(!o)return;const p=P(o[1],o[2],o[3]);x.strokeStyle=c+'88';x.beginPath();x.moveTo(m[0],m[1]);x.lineTo(p[0],p[1]);x.stroke()});
G.map(q=>[q,P(q[1],q[2],q[3])]).sort((a,b)=>a[1][2]-b[1][2]).forEach(([q,p])=>{const col=tone(q[4]),f=p[2]>0;x.globalAlpha=f?.35+.65*p[2]:.12;x.fillStyle=col;x.shadowColor=col;x.shadowBlur=f?7:0;x.beginPath();x.arc(p[0],p[1],3*(f?1:.6),0,7);x.fill()});x.globalAlpha=1;
const pu=still?.5:(t/1800%1);x.shadowColor=c;x.shadowBlur=22;x.fillStyle=root.dataset.theme==='light'?c:'#e9fffd';x.beginPath();x.arc(m[0],m[1],6.5,0,7);x.fill();x.shadowBlur=0;x.strokeStyle=c;x.lineWidth=2;x.globalAlpha=1-pu;x.beginPath();x.arc(m[0],m[1],9+pu*22,0,7);x.stroke();x.globalAlpha=1}
new ResizeObserver(() => { size(); if (W && H) draw(performance.now()); }).observe(cv);
addEventListener("themechange", () => { if (W && H) draw(performance.now()); });
const loop = (t) => { if (!on) return; if (W && H) draw(t); requestAnimationFrame(loop); };
if (!still) new IntersectionObserver((es) => { const v = es[es.length - 1].isIntersecting; if (v && !on) { on = true; requestAnimationFrame(loop); } else if (!v) on = false; }).observe(cv);
});
})();
