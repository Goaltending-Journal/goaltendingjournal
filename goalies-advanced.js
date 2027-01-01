/* Goalie Analyst, part two: the contour heat maps used by Depth Charts and the goalie sidebar, and the loader for Scoring Maps (scoring-maps.js).
   Loaded after the page's main script, so it reuses its helpers and its heat-map colour helpers (zPalette, ZRAMP, ZDIV, zPlus).
   goal-map-data.js is rebuilt each morning by build_goal_map.py from the NHL play-by-play feed. */

function normName(n){ return String(n||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z]/g,""); }
const signed = (v,d=1) => v==null||isNaN(v) ? "–" : (v>0?"+":v<0?"−":"±")+Math.abs(v).toFixed(d);
const pct = v => (100*v).toFixed(0)+"%";
const segBtns = (opts, cur) => opts.map(([k,t])=>`<button type="button" data-v="${k}" aria-pressed="${k===cur}">${t}</button>`).join("");

/* ======================= goals heat map ======================= */
const GM = window.GOAL_MAP;
// Map geometry, in feet: x across the ice (0-85), y down from the end boards, goal line y=11, blue line y=75.
const GM_RINK = `M0 75 V28 A28 28 0 0 1 28 0 H57 A28 28 0 0 1 85 28 V75 Z`;
const GM_VIEWS = [["goals","Goals"],["shots","Shots"],["sv","Save %"]];
const GM_BLUR = {goals:3, shots:2.5, sv:4.5};   // how far each shot spreads into the heat, in feet
const GM_MIN = {goalie:6, league:25};             // fewest shots around a spot to colour it by save %
// Each shot type gets one bold colour on every map and in the goalie sidebar (Goldy, 2026-12-25, --gs-* in goalies.html), so goal marks on the map
// match the bars under "How the goals went in"
const SHOT_TOK = {wrist:"--gs-wrist",snap:"--gs-snap",slap:"--gs-slap",backhand:"--gs-back","tip-in":"--gs-tip",deflected:"--gs-tip","wrap-around":"--gs-wrap",poke:"--gs-other",bat:"--gs-other"};
const shotTok = s => SHOT_TOK[GM.shotTypes[s[5]]] || "--fog";
const SHOT_NAMES = {wrist:"Wrist",snap:"Snap",slap:"Slap",backhand:"Backhand","tip-in":"Tip-in",deflected:"Deflection","wrap-around":"Wrap-around",poke:"Poke",bat:"Batted","between-legs":"Between the legs",cradle:"Lacrosse"};
// x,y in feet (feed coordinates, goal at x=89, positive y on the left as drawn) to map units
const gmX = y => 42.5 - y, gmY = x => 100 - x;
const gmDist = s => Math.hypot(89 - s[1], s[2]);
const GM_ZONES = [
  ["behind","Behind the net"],["crease","Crease"],["lowslot","Low slot"],["highslot","High slot"],
  ["lowL","Low wing (left)"],["lowR","Low wing (right)"],["circL","Upper circle (left)"],["circR","Upper circle (right)"],
  ["pointL","Left point"],["pointC","Center point"],["pointR","Right point"],["long","Outside the zone"]
].map(([id,name])=>({id,name}));
// Areas: crease and slots down the middle, wings and circles either side, points up to the blue line.
function gmZone(x, y){
  if(x>89) return "behind";
  if(x<25) return "long";
  if(x>=69){ if(Math.abs(y)<=8) return x>=80?"crease":"lowslot"; return y>0?"lowL":"lowR"; }
  if(x>=54){ if(Math.abs(y)<=10) return "highslot"; return y>0?"circL":"circR"; }
  return y>15?"pointL":y<-15?"pointR":"pointC";
}
if(GM) GM.shots.forEach((s,i)=>{ s.i=i; });
/* Contour Lines (Goldy's pick, 2026-12-22, in place of the hexagons): every shot is spread over a few feet of ice on a half-foot
   grid, and the heat is drawn in clean steps with a fine line at each one. */
const GF = 2, GF_W = 85*GF+1, GF_H = 75*GF+1, GF_PX = 10, GF_STEPS = 6, SV_STEPS = 3;   // grid points per foot, grid size, pixels per foot
function gmBlur(shots, feet, goalsOnly){
  const a=new Float32Array(GF_W*GF_H), sg=feet*GF, R=Math.ceil(sg*3), k=[...Array(2*R+1)].map((_,i)=>Math.exp(-((i-R)**2)/(2*sg*sg))), t=k.reduce((x,y)=>x+y,0);
  for(const s of shots){
    if(s[1]<25 || (goalsOnly && !s[3])) continue;   // outside the zone: counted in the table, not drawn
    a[Math.max(0,Math.min(GF_H-1,Math.round(gmY(s[1])*GF)))*GF_W + Math.max(0,Math.min(GF_W-1,Math.round(gmX(s[2])*GF)))]++;
  }
  const pass=(src,across)=>{ const o=new Float32Array(a.length);
    for(let y=0;y<GF_H;y++) for(let x=0;x<GF_W;x++){ const v=src[y*GF_W+x]; if(!v) continue;
      const at=across?x:y, end=across?GF_W:GF_H, step=across?1:GF_W, base=across?y*GF_W:x;
      for(let j=Math.max(0,at-R), J=Math.min(end-1,at+R); j<=J; j++) o[base+j*step]+=v*k[j-at+R]/t; }
    return o; };
  return pass(pass(a,true),false);
}
// Value at a map point (feet), between the four grid points around it
function gmAt(a, x, y){
  const X=Math.max(0,Math.min(GF_W-1.001,x*GF)), Y=Math.max(0,Math.min(GF_H-1.001,y*GF)), i=X|0, j=Y|0, u=X-i, v=Y-j, k=j*GF_W+i;
  return (a[k]*(1-u)+a[k+1]*u)*(1-v)+(a[k+GF_W]*(1-u)+a[k+GF_W+1]*u)*v;
}
// o is the map to draw (Depth Charts, the goalie sidebar): {g, view, dots, shots, league, id}
const gmCells = o => ({...o, league: o.view==="sv"&&o.g ? o.league : null});
// The heat behind a map: v = the value each step is cut from, a = how sure we are (0-1), h = height for the 3D rink
function gmHeat(c){
  if(c.heat) return c.heat;
  const N=GF_W*GF_H, v=new Float32Array(N), a=new Float32Array(N).fill(1), h=new Float32Array(N), top=f=>f.reduce((m,x)=>Math.max(m,x),0)||1;
  if(c.view!=="sv"){
    const f=gmBlur(c.shots, GM_BLUR[c.view], c.view==="goals"), m=top(f);
    for(let i=0;i<N;i++){ v[i]=Math.pow(f[i]/m,.62); h[i]=Math.max(0,(v[i]-1/GF_STEPS)/(1-1/GF_STEPS)); }
    return c.heat={v,a,h,steps:GF_STEPS};
  }
  const b=GM_BLUR.sv, n=gmBlur(c.shots,b), gl=gmBlur(c.shots,b,true), m=top(n), near=4*Math.PI*(b*GF)**2, min=c.g?GM_MIN.goalie:GM_MIN.league;
  const ln=c.league&&gmBlur(c.league,b), lg=c.league&&gmBlur(c.league,b,true);
  for(let i=0;i<N;i++){
    const miss=n[i]>1e-7 ? gl[i]/n[i] : 0;
    v[i] = c.league ? (n[i]>1e-7&&ln[i]>1e-7 ? Math.max(-1.4,Math.min(1.4,(lg[i]/ln[i]-miss)/ZDIV_MAX)) : 0) : Math.min(1.4, miss/(1-ZSEQ_LO));
    a[i]=Math.min(1, n[i]*near/min); h[i]=Math.pow(n[i]/m,.8);
  }
  return c.heat={v,a,h,steps:c.league?SV_STEPS:GF_STEPS};
}
// Draw the steps and their lines. Clear where there is little to show, so the ice comes through.
function gmPaint(c){
  const H=gmHeat(c), W=85*GF_PX, HH=75*GF_PX, cv=document.createElement("canvas"); cv.width=W; cv.height=HH;
  const x=cv.getContext("2d"), img=x.createImageData(W,HH), d=img.data, div=!!c.league, n=H.steps, slope=new Float32Array(GF_W*GF_H);
  for(let j=0;j<GF_H;j++) for(let i=0;i<GF_W;i++){ const k=j*GF_W+i, l=i?k-1:k, r=i<GF_W-1?k+1:k, u=j?k-GF_W:k, w=j<GF_H-1?k+GF_W:k;
    slope[k]=Math.hypot((H.v[r]-H.v[l])/(r-l||1),(H.v[w]-H.v[u])/((w-u)/GF_W||1))*n*GF/GF_PX; }   // steps per pixel
  const ramp=ZRAMP.map(hex), line=hex(ZC.line), good=hex(ZDIV.good), bad=hex(ZDIV.bad);
  const heat=t=>{ const u=Math.min(.9999,Math.max(0,t))*(ramp.length-1), i=u|0; return ramp[i].map((v,q)=>v+(ramp[i+1][q]-v)*(u-i)); };
  const steps=[...Array(n+1)].map((_,i)=>heat(i/n));
  for(let j=0,k=0;j<HH;j++) for(let i=0;i<W;i++,k+=4){
    const X=(i+.5)/GF_PX, Y=(j+.5)/GF_PX, w=gmAt(H.v,X,Y)*n, near=Math.round(w), step=Math.min(n,Math.abs(div?Math.trunc(w):Math.floor(w)));
    let e=0; if(near && Math.abs(near)<=n) e=Math.max(0,Math.min(1, 1.5-Math.abs(w-near)/Math.max(gmAt(slope,X,Y),1e-5)));
    if(!step && !e) continue;
    const sure=gmAt(H.a,X,Y), col=div?(w<0?bad:good):steps[step]; let al=div?step/n:step?1:0, out=col;
    if(e){ const la=div?.9*e:.55*e, tot=la+al*(1-la), lc=div?col:line; out=col.map((v,q)=>(lc[q]*la+v*al*(1-la))/tot); al=tot; }
    d[k]=out[0]; d[k+1]=out[1]; d[k+2]=out[2]; d[k+3]=255*al*sure;
  }
  x.putImageData(img,0,0);
  return cv;
}
const GM_LINES = `M36.5 11 A6 6 0 0 0 48.5 11 M39.5 11 V7.7 H45.5 V11 M35.5 31 A15 15 0 1 0 5.5 31 A15 15 0 1 0 35.5 31 M79.5 31 A15 15 0 1 0 49.5 31 A15 15 0 1 0 79.5 31`;
function gmMap(c){
  let s=`<svg viewBox="-1 -1 87 92" role="img" aria-label="Heat map of ${c.view==="goals"?"goals against":c.view==="shots"?"shots on goal":"save percentage"} by location, goal at the top"><defs>
    <clipPath id="${c.id}Clip"><path d="${GM_RINK}"/></clipPath></defs>
    <path class="gm-ice" d="${GM_RINK}" fill="var(--ice)"/><g clip-path="url(#${c.id}Clip)">${c.shots.length?`<image href="${gmPaint(c).toDataURL()}" width="85" height="75" preserveAspectRatio="none"/>`:""}</g>
    <g class="mk"><path d="${GM_RINK}"/><line x1="0" y1="11" x2="85" y2="11" clip-path="url(#${c.id}Clip)"/><path d="${GM_LINES}"/></g>
    <line x1="0" y1="75" x2="85" y2="75" stroke="var(--crease)" stroke-opacity=".7" stroke-width="1.2"/>`;
  if(c.dots && c.view!=="sv"){
    const goals=c.shots.filter(s=>s[3] && s[1]>=25);
    const big = goals.length<=250;
    s += `<g class="gdots${big?" big":""}">` + goals.map(s=>`<circle class="gd" data-gi="${s.i}" cx="${gmX(s[2]).toFixed(1)}" cy="${gmY(s[1]).toFixed(1)}" r="${big?.78:.48}" style="fill:var(${shotTok(s)})"/>`).join("") + `</g>`;
  }
  const long=c.shots.filter(s=>s[1]<25), lg=long.reduce((a,s)=>a+s[3],0);
  s += `<text x="42.5" y="83" font-size="2.5" fill="var(--fog)">${long.length} shots from outside the zone · ${lg} goal${lg===1?"":"s"}</text>`;
  return s+`</svg>`;
}
// Hover anywhere on the ice: what happened within a few feet of that spot
const GM_NEAR = 5;
function gmSpotTip(e, c, x, y){
  const near=l=>{ let n=0,g=0; for(const s of l) if(s[1]>=25 && (gmX(s[2])-x)**2+(gmY(s[1])-y)**2<=GM_NEAR**2){ n++; g+=s[3]; } return {n,g,sv:n?1-g/n:null}; };
  const b=near(c.shots); if(!b.n) return hideTip();
  const L=c.league&&near(c.league), thin=b.n<(c.g?GM_MIN.goalie:GM_MIN.league);
  showTip(e,`<b>${b.g} goal${b.g===1?"":"s"} on ${b.n.toLocaleString()} shot${b.n===1?"":"s"}</b>Within ${GM_NEAR} ft of here<br>Save % ${fmtSv(b.sv)}${L&&L.n?`<br>League here ${fmtSv(L.sv)}${thin?"":` · ${zPlus(b.sv-L.sv)}`}`:""}${thin&&c.view==="sv"?"<br>Too few shots to judge":""}`);
}
function gmHover(e, c){
  const d=e.target.closest("[data-gi]"), svg=c&&!d&&e.target.closest("svg");
  if(d){
    const s=GM.shots[+d.dataset.gi], g=GM.goalies[s[0]];
    return showTip(e,`<b>${esc(GM.shooters[s[6]]||"Goal")}</b>${esc(GM.dates[s[7]]||"")} · ${s[8]>3?"OT":"Period "+s[8]} · ${esc(s[9])}<br>${esc(SHOT_NAMES[GM.shotTypes[s[5]]]||"Shot")} from ${gmDist(s).toFixed(0)} ft · ${esc(GM.strengths[s[4]]||"")}<br>On ${esc(g[1])}`);
  }
  if(svg && !e.target.closest("text") && svg.querySelector(".gm-ice")){
    const m=svg.getScreenCTM(), p=m&&new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
    if(p && p.x>=0 && p.x<=85 && p.y>=0 && p.y<=75) return gmSpotTip(e,c,p.x,p.y);
  }
  hideTip();
}
zPalette();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",zPalette);

/* ======================= Scoring Maps ======================= */
// scoring-maps.js and its 3D rink load the first time the section opens
if(!GM || !GM.shots.length) $("#gmSec").hidden=true;
else { const s=$("#gmSec"); let on=false; const open=()=>{ if(on || !s.classList.contains("on")) return; on=true; import("./scoring-maps.js").catch(()=>{ on=false; s.innerHTML=`<p class="sm-no">Scoring Maps couldn't load. Check your connection and open it again.</p>`; }); };
  new MutationObserver(open).observe(s,{attributes:true,attributeFilter:["class"]}); open(); }
