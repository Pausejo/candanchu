// The resort adds no dependencies. Workers only need the terrain and ways.
if (!Par.W) (() => {
 const R=Resort,D=CandanchuData,G=Game,C=Course,reset=G.reset,update=G.update;
 const {hypot,abs,min,max,atan2,sin,cos}=Math;
 const colors={novice:'#158756',easy:'#086fc2',intermediate:'#d13236',advanced:'#162531',freeride:'#9d4db7'};
 const lifts=D.lifts.map(([name,type,path,id])=>{
   const d=[0];for(let i=1;i<path.length;i++)d.push(d[i-1]+hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
   const len=d[d.length-1],base=path[0],top=path[path.length-1];
   function point(t){
     let i=1;const s=clamp(t,0,1)*len;
     while(i<path.length-1&&s>d[i])i++;
     const f=(s-d[i-1])/max(.001,d[i]-d[i-1]);
     return path[i].map((x,j)=>lerp(path[i-1][j],x,f));
   }
   return {name,type,path,id,base,top,len,point};
 });
 function closest(x,z){
   let lift,dist=Infinity;
   for(const l of lifts){const d=hypot(l.base[0]-x,l.base[1]-z);if(d<dist){dist=d;lift=l}}
   return {lift,dist};
 }
 function nearest(x,z){
   let best=Infinity,run,px,pz;
   for(const r of D.runs){
     const path=r[2];
     for(let i=1;i<path.length;i++){
       const [a,b]=path[i-1],dx=path[i][0]-a,dz=path[i][1]-b;
       const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1);
       const dist=(x-a-dx*t)**2+(z-b-dz*t)**2;
       if(dist<best){best=dist;run=r;px=a+dx*t;pz=b+dz*t}
     }
   }
   return {run,d:Math.sqrt(best),x:px,z:pz};
 }
 const trail=(x,z)=>{const n=nearest(x,z);return n.d<25?n.run:null};
 const startPoint=D.runs.find(r=>r[0]==="Rey Juan Carlos")[2][1];
 let ride=null,expanded=false,spawn=null,heading=0,dist=0;
 function direction(x,z,v){
   const dx=C.height(x-6,z)-C.height(x+6,z),dz=C.height(x,z-6)-C.height(x,z+6);
   // (skiing, it is the skier's own heading that counts, not the way the slope falls)
   if(v&&G.heading)return G.heading();
   return v&&hypot(v[0],v[2])>2?atan2(v[0],-v[2]):atan2(dx,-dz);
 }
 G.reset=function(s=14){
   if(!R.active)return reset(s);
   expanded=false;panel.hidden=true;
   const [x,z]=spawn||(s===14?startPoint:[0,-s]);getOff();dist=0;R.x=x;R.z=z;R.spawn=x;
   R.yaw=heading=direction(x,z);reset(-z);R.spawn=null;
 };
 // Off the lift (its line slows down again and the body is the game's own).
 const getOff=()=>{ride?.seat?.leave();ride=null};
 // Where a skier is set down at either end of a lift: by its foot with room around, and a few metres down the run that starts at its top
 // (the one that shares its name, if there is one; else the nearest).
 const foot=l=>R.beside?R.beside(...l.base):l.base;
 function head(l){
   let best=70,at=null;
   for(const [name,type,p] of D.runs){
     const d=hypot(p[0][0]-l.top[0],p[0][1]-l.top[1])-(name===l.name?1e3:0);if(type==='freeride'||d>=best||d>-1e3+70&&d<0)continue;
     const k=min(1,14/hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]));best=d;at=[lerp(p[0][0],p[1][0],k),lerp(p[0][1],p[1][1],k)];
   }
   return at?R.free?R.free(...at):at:R.beside?R.beside(...l.top):l.top;
 }
 function relocate(p){
   expanded=false;getOff();panel.hidden=true;
   spawn=p;
   try{App.swap(()=>G.reset())}finally{spawn=null}
 }
 function board(){
   if(!R.active||G.mode!=='run'||App.swapping||expanded||R.flying)return;
   if(ride){relocate(head(ride.lift));return}
   const {lift,dist}=closest(G.s.p[0],G.s.p[2]);
   if(dist>45)return;
   ride={lift,t:0,seat:R.board?.(lifts.indexOf(lift))};G.s.v.fill(0);G.s.speed=0;
 }
 function ascend(dt){
   const {lift,seat}=ride;
   if(seat){
     ride.t=seat.step(dt);R.x=G.s.p[0];R.z=G.s.p[2];
     if(ride.t>=1){getOff();spawn=head(lift);G.reset();spawn=null;G.start();update(0.001)}
     return;
   }
   ride.t=min(1,ride.t+dt/max(6,lift.len/32));
   const [x,z]=lift.point(ride.t),[a,b]=lift.point(min(1,ride.t+.018));
   const y=C.height(x,z),clearance=lift.type==='chair_lift'?10:2.6;
   R.x=x;R.z=z;
   const s=G.s;s.p[0]=x;s.p[1]=y;s.p[2]=z;s.h=y;s.air=true;
   const dx=a-x,dz=b-z,L=hypot(dx,dz)||1;
   const eye=[x,y+clearance,z],aim=[x+dx/L*24,y+clearance+(C.height(a,b)-y)*18/L-2,z+dz/L*24];
   if(ride.t<1)Render.setCamera(eye,aim,[0,1,0],1.12,0);
   G.root.pos[0]=x;G.root.pos[1]=y-12;G.root.pos[2]=z;
   if(ride.t>=1){ride=null;spawn=lift.top;G.reset();spawn=null;G.start();update(0.001)}
 }
 G.update=function(dt){
   if(!R.active)return update(dt);
   if(expanded&&G.mode==='run')return;
   if(ride&&G.mode==='hold')return;
   if(ride&&G.mode==='run')return ascend(dt);
   const s=G.s,[x,,z]=s.p;
   R.x=x;R.z=z;
   const a=direction(x,z,s.v);
   heading+=atan2(sin(a-heading),cos(a-heading))*min(1,dt*(hypot(s.v[0],s.v[2])>3?4:2));
   R.yaw=heading;
   update(dt);
   if(G.mode==='run'){
     dist+=hypot(s.p[0]-x,s.p[2]-z);G.dist=dist;
     if(s.p[0]<D.x0+25||s.p[0]>D.x0+5*(D.w-1)-25||s.p[2]<D.z0+25||s.p[2]>D.z0+5*(D.h-1)-25)toggle(true);
   }
 };
 const host=document.createElement('div');host.id='cand-hud';
 host.innerHTML=`<style>
 #cand-hud{position:absolute;inset:0;pointer-events:none;z-index:32;font:13px/1.35 system-ui;color:#fff;letter-spacing:normal}
 #cand-hud [hidden]{display:none!important}
 #cand-hud button{font:600 13px system-ui;cursor:pointer;border:none;border-radius:9px;padding:10px 14px;background:#102d41e8;color:white;pointer-events:auto}
 #cand-hud button:hover{background:#1b516a}
 #cand-hud .cand-status{position:absolute;left:50%;transform:translateX(-50%);top:3%;display:flex;gap:6px;align-items:center;white-space:nowrap}
 #cand-hud .cand-ride{background:#c94415}
 #cand-hud .cand-panel canvas{cursor:pointer;touch-action:none;-webkit-touch-callout:none;user-select:none}
 #cand-hud .cand-tip{position:absolute;pointer-events:none;background:#0b263af0;border-radius:8px;padding:6px 10px;font:600 13px/1.4 system-ui;white-space:nowrap;border-left:5px solid #fff}
 #cand-hud .cand-tip small{display:block;font-weight:400}
 #cand-hud .cand-panel{position:absolute;inset:2.5% 3%;background:#102a3af7;border:1px solid #ffffff50;border-radius:18px;padding:12px 14px 10px;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:8px;pointer-events:auto;box-shadow:0 10px 40px #041e3280}
 #cand-hud canvas{width:100%;height:100%;object-fit:contain;min-width:0;min-height:0;position:static}
 #cand-hud small{font:11px system-ui;color:#bad2de}
 #cand-hud .cand-foot{display:flex;flex-wrap:wrap;align-items:center;gap:4px 18px;color:#d4e5ed} #cand-hud .cand-foot b{font-weight:700;color:#fff} #cand-hud .cand-foot small{width:100%;opacity:.75} #cand-hud .cand-foot a{color:inherit}
 #cand-hud .cand-key{display:inline-flex;align-items:center} #cand-hud .cand-key i{width:16px;height:4px;border-radius:2px;margin:0 6px 0 12px;box-shadow:0 0 0 1px #ffffff55} #cand-hud .cand-key i:first-child{margin-left:0}
 #cand-hud .cand-x{position:absolute;right:14px;top:12px;width:40px;height:40px;padding:0;border-radius:50%;background:#285066;font-size:16px;z-index:1}
 </style>
 <div class="cand-status"><button id="cand-map"></button><button class="cand-ride" id="cand-up"></button><button id="cand-fly"></button></div>
 <section class="cand-panel" hidden><canvas width="2520" height="1320"></canvas><button class="cand-x" id="cand-close" aria-label="Cerrar el plano">✕</button>
 <div class="cand-foot"><b id="cand-place"></b><span class="cand-key"><i style="background:#158756"></i>Verde<i style="background:#086fc2"></i>Azul<i style="background:#d13236"></i>Roja<i style="background:#162531"></i>Negra<i style="background:#9d4db7"></i>Fuera de pista<i style="background:#ff6a1f"></i>Red</span><span id="cand-tell"></span>
 <small>Relieve MDT05 © IGN de España · CC BY 4.0 · © OpenStreetMap contributors · ODbL · Basado en Cold Smoke, de Huisky · MIT · <a href="https://github.com/Pausejo/cold-smoke" target="_blank" rel="noopener">código y datos</a> · Simulación para jugar, no para orientarse</small></div><div class="cand-tip" hidden></div></section>`;
 document.getElementById('app').appendChild(host);host.hidden=true;
 const el=id=>host.querySelector('#cand-'+id),panel=host.querySelector('section'),canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d');
 // South is up, as on the resort's own piste map: the valley and the green runs (north) lie at the foot of the sheet.
 // (a place on the snow to a place on the sheet: the resort lies a quarter turned in the game, 03y_resort.js, and the sheet has its true south up)
 const X=p=>1230+p[1]*.32,Y=p=>126-p[0]*.32,ground=(u,v)=>[(126-v)/.32,(u-1230)/.32];
 // The names of the runs, each laid along its own line where it covers least of the others; one that fits nowhere is left to the pointer.
 const W=1680,H=880,FONT='600 15px system-ui';
 let tags=null,over=null;
 function names(){
   const ink=[],taken=[],out=[];
   const walk=(p,step)=>{const q=[];let left=0;for(let i=1;i<p.length;i++){const a=[X(p[i-1]),Y(p[i-1])],b=[X(p[i]),Y(p[i])],L=hypot(b[0]-a[0],b[1]-a[1]);for(;left<=L;left+=step)q.push([lerp(a[0],b[0],left/(L||1)),lerp(a[1],b[1],left/(L||1))]);left-=L}return q};
   const runs=D.runs.filter((r,i)=>r[0]&&D.runs.findIndex(q=>q[0]===r[0])===i).map(r=>({r,q:walk(r[2],3)})).sort((a,b)=>b.q.length-a.q.length);
   for(const r of D.runs)for(const q of walk(r[2],6))ink.push(q);
   for(const l of lifts)for(const q of walk(l.path,9))ink.push(q);
   for(const [n,x,y,s] of PLACES)for(let i=0;i<n.length*s*.56;i+=8)taken.push([x+i,y-s*.35,s*.62]);
   ctx.font=FONT;
   for(const {r,q} of runs){
     const tw=ctx.measureText(r[0]).width,n=Math.round(tw/3);let best=null;
     for(let i=0;i<q.length;i+=3){
       const a=q[max(0,i-(n>>1))],b=q[min(q.length-1,i+(n>>1))];let t=atan2(b[1]-a[1],b[0]-a[0]);if(abs(t)>Math.PI/2)t-=Math.sign(t)*Math.PI;
       for(const ang of q.length<n*.8?[0,t]:[t])for(const off of [-13,13,-19,19]){
         const cx=q[i][0]-sin(ang)*off,cy=q[i][1]+cos(ang)*off,c=[];for(let k=-tw/2+5;k<=tw/2-4;k+=7)c.push([cx+cos(ang)*k,cy+sin(ang)*k]);
         if(c.some(([x,y])=>x<14||x>W-14||y<14||y>H-14||taken.some(k=>hypot(k[0]-x,k[1]-y)<k[2]+8)))continue;
         let s=abs(off)*.12+abs(i/q.length-.5)*2;for(const [x,y] of c)for(const k of ink)if(abs(k[0]-x)<8&&abs(k[1]-y)<8)s+=.5;
         if(!best||s<best.s)best={s,cx,cy,ang,c};
       }
     }
     if(best&&best.s<14){for(const [x,y] of best.c)taken.push([x,y,8]);out.push({r,x:best.cx,y:best.cy,ang:best.ang})}
   }
   return out;
 }
 const PLACES=[['N ↓',1600,846,20],['TUCA BLANCA',1210,36,17],['TOBAZO',530,160,17],['RINCONADA',1015,500,17],['PISTA GRANDE',750,840,17],['500 m',64,51,17]];
 function map(){
   const w=W,h=H;
   if(!R.map){
     const a=ctx.createImageData(w,h);
     for(let j=0;j<h;j++)for(let i=0;i<w;i++){
       const [x,z]=ground(i,j),y=R.altitude(x,z),k=4*(i+j*w);
       const shade=clamp((R.altitude(x-6,z+6)-y)*3,-32,23)-(y%50<1.6?18:0);          // (lit from the top left of the sheet)
       a.data.set([201+shade,221+shade,230+shade,255],k)
     }
     R.map=document.createElement('canvas');R.map.width=w;R.map.height=h;R.map.getContext('2d').putImageData(a,0,0);
   }
   ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);ctx.drawImage(R.map,0,0);ctx.lineJoin='round';
   function path(p,c,width){
     ctx.beginPath();for(const q of p)ctx.lineTo(X(q),Y(q));
     ctx.lineWidth=width;ctx.strokeStyle=c;ctx.stroke()
   }
   ctx.fillStyle='#6b7c88';for(const [,,,p] of CandanchuObra.houses){ctx.beginPath();for(const q of p)ctx.lineTo(X(q),Y(q));ctx.fill()}
   for(const [,type,p] of D.runs){path(p,'#fffa',6);path(p,colors[type]||'#36739d',3.3)}
   for(const l of R.nets||[])path(l,'#ff6a1f',2.4);
   if(R.target)path(R.target.run[2],'#ff8a3d',8);
   if(over){path(over[2],'#fff',10);path(over[2],colors[over[1]]||'#36739d',6)}
   for(const l of lifts){
     ctx.setLineDash([6,4]);path(l.path,'#162534',2);ctx.setLineDash([]);
     ctx.fillStyle='#132838';ctx.fillRect(X(l.base)-4,Y(l.base)-4,8,8);
   }
   ctx.lineWidth=4;ctx.strokeStyle='#fffd';ctx.fillStyle='#15364b9c';
   for(const [n,x,y,s] of PLACES){ctx.font='800 '+s+'px system-ui';ctx.strokeText(n,x,y);ctx.fillText(n,x,y)}
   tags=tags||names();ctx.font=FONT;ctx.textAlign='center';ctx.textBaseline='middle';
   for(const {r,x,y,ang} of tags){
     ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.lineWidth=4.5;ctx.strokeStyle='#ffffffe6';ctx.strokeText(r[0],0,0);ctx.fillStyle=colors[r[1]]||'#36739d';ctx.fillText(r[0],0,0);ctx.restore()
   }
   ctx.textAlign='left';ctx.textBaseline='alphabetic';
   ctx.fillStyle='#14364d';ctx.fillRect(61,67,160,4);
   if(R.target){
     const at=[R.target.x,R.target.z],u=X(at),v=Y(at);ctx.beginPath();ctx.arc(u,v,13,0,7);ctx.lineWidth=7;ctx.strokeStyle='white';ctx.stroke();
     ctx.lineWidth=4;ctx.strokeStyle='#ff530f';ctx.stroke();ctx.beginPath();ctx.arc(u,v,4,0,7);ctx.fillStyle='#ff530f';ctx.fill();
   }
   const hand=UI.hh;
   el('tell').textContent=(hand?'Toca':'Clic')+' para aparecer ahí'+(R.fly?R.target?' · Destino: '+R.target.name+', vuela con '+(hand?'«Volar»':'G'):hand?' · Mantén pulsado para marcar un destino y volar':' · Clic derecho para marcar un destino y volar':'');
   const [x,,z]=G.s.p;ctx.save();const me=[x,z],way=R.flying?atan2(G.root.fwd[0],-G.root.fwd[2]):heading;
   ctx.translate(clamp(X(me),15,w-15),clamp(Y(me),15,h-15));ctx.rotate(way+Math.PI*1.5);
   ctx.beginPath();ctx.moveTo(0,-19);ctx.lineTo(13,13);ctx.lineTo(0,8);ctx.lineTo(-13,13);ctx.closePath();ctx.strokeStyle='white';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle='#ff530f';ctx.fill();ctx.restore();
   el('place').textContent=(trail(x,z)?.[0]||'Fuera de pista')+' · '+Math.round(R.altitude(x,z))+' m';
 }
 function toggle(on){
   if(!R.active||G.mode!=='run'||App.swapping)return;
   expanded=on;panel.hidden=!on;if(on)map()
 }
 el('map').onclick=()=>toggle(!expanded);el('close').onclick=()=>toggle(false);el('up').onclick=board;
 el('fly').onclick=()=>R.flying?R.fly.wing():R.fly.launch();
 // A click on the sheet picks the run nearest to it (the canvas is fitted inside its box, so the empty margins are taken off first).
 function under(e){
   const b=canvas.getBoundingClientRect(),k=min(b.width/W,b.height/H),u=(e.clientX-b.left-(b.width-W*k)/2)/k,v=(e.clientY-b.top-(b.height-H*k)/2)/k;
   if(u<0||v<0||u>W||v>H)return null;
   const [x,z]=ground(u,v);return {x,z,near:nearest(x,z)};
 }
 const DIFF={novice:'Verde',easy:'Azul',intermediate:'Roja',advanced:'Negra',freeride:'Fuera de pista'},tip=host.querySelector('.cand-tip');
 const titled=r=>r[0]||'Pista sin nombre';
 let held=0;
 // A click puts the skier there at once: on the run, if one passes close by.
 canvas.onclick=e=>{
   if(performance.now()-held<700)return;
   const p=under(e);if(!p)return;
   const on=p.near.d<45,[x,z]=on?[p.near.x,p.near.z]:[p.x,p.z];
   over=null;tip.hidden=true;relocate(R.free?R.free(x,z):[x,z]);
 };
 // The right button, or a finger held down, marks where to fly to.
 canvas.oncontextmenu=e=>{
   e.preventDefault();held=performance.now();const p=under(e);if(!R.fly||!p)return;
   R.target=p.near.d<90?{run:p.near.run,name:titled(p.near.run),x:p.near.x,z:p.near.z}:null;map();
 };
 canvas.onpointermove=e=>{
   if(e.pointerType==='touch')return;
   const p=under(e),r=p&&p.near.d<45?p.near.run:null;
   if(r!==over){over=r;map()}
   tip.hidden=!p;if(!p)return;
   const b=panel.getBoundingClientRect(),q=r?r[2]:null;
   tip.style.borderColor=r?colors[r[1]]||'#36739d':'#fff';
   tip.innerHTML=r?'<span></span><small>'+(DIFF[r[1]]||'')+' · '+Math.round(R.altitude(...q[0]))+' → '+Math.round(R.altitude(...q[q.length-1]))+' m</small>':'<span></span><small>Clic para aparecer aquí</small>';
   tip.firstChild.textContent=r?titled(r):Math.round(R.altitude(p.x,p.z))+' m';
   const right=e.clientX-b.left>b.width*.55;tip.style.left=e.clientX-b.left+(right?-16:16)+'px';tip.style.transform=right?'translateX(-100%)':'';tip.style.top=e.clientY-b.top+12+'px';
 };
 canvas.onpointerleave=()=>{tip.hidden=true;if(over){over=null;map()}};
 addEventListener('keydown',e=>{
   if(!R.active||G.mode!=='run'||UI.open||App.swapping)return;
   if(R.fly&&(e.code==='KeyG'||R.flying&&e.code==='Space'&&!expanded)){
     e.stopImmediatePropagation();e.preventDefault();if(e.repeat)return;
     if(e.code==='Space')R.fly.wing();else{if(expanded)toggle(false);R.fly.launch()}
     return;
   }
   if(e.code==='KeyB'||expanded&&e.code==='Escape'||e.code==='KeyE'){
     e.stopImmediatePropagation();e.preventDefault();if(!e.repeat){if(e.code==='KeyE')board();else toggle(!expanded)}
   }
 },true);
 // What the flight (99zb_candanchu_vuelo.js) needs from here.
 Object.assign(R,{colors,flying:false,target:null,mapOpen:()=>expanded,riding:()=>!!ride,heading:()=>heading,north:[-1,0],
   // (for test scripts: to one end of a lift by its name)
   toLift(name,top){const l=lifts.find(q=>q.name===name);relocate(top?head(l):foot(l))},lifts:lifts.map(l=>l.name),
   leaveLift:getOff,
   // Set down on the snow at (x, z) facing `yaw`, without a veil: the same run goes on, so the distance skied so far is kept.
   place(x,z,yaw){const d=dist;spawn=[x,z];try{G.reset()}finally{spawn=null}dist=d;R.yaw=heading=yaw}});
 window.__ski.resort=R;
 // Spatially projected route markers. Check sight lines against the same DEM.
 const signs=document.createElement('canvas'),pen=signs.getContext('2d');
 signs.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
 host.prepend(signs);
 const poles=[];
 for(const [,type,path] of D.runs){
   if(type==='freeride')continue;
   let next=12;
   for(let i=1;i<path.length;i++){
     const [a,b]=path[i-1],dx=path[i][0]-a,dz=path[i][1]-b,len=hypot(dx,dz);
     const half={novice:19,easy:14,intermediate:11,advanced:9}[type]||12;
     for(;next<len;next+=48)for(const side of [-half,half]){
       const x=a+(dx*next+dz*side)/len,z=b+(dz*next-dx*side)/len;
       if(R.off(x,z)>-7)poles.push([x,C.height(x,z),z,colors[type]]);
     }
     next-=len;
   }
 }
 function guides(x,z){
   const w=host.clientWidth,h=host.clientHeight;
   if(!w||!h)return;
   if(signs.width!==w||signs.height!==h){signs.width=w;signs.height=h}
   pen.clearRect(0,0,w,h);
   const c=Render.cam,e=c.pos,k=h/(2*Math.tan(c.fovY/2));
   function project(a,y,b,far=270){
     const u=a-e[0],v=y-e[1],q=b-e[2],dot=t=>u*t[0]+v*t[1]+q*t[2],d=dot(c.fwd);
     if(d<2||d>far)return;
     const X=w/2+dot(c.right)*k/d,Y=h/2-dot(c.up)*k/d;
     if(X<0||X>w||Y<-50||Y>h+50)return;
     for(let j=6,step=max(8,d/40);j<d-2;j+=step)if(C.height(e[0]+u*j/d,e[2]+q*j/d)>e[1]+v*j/d+.5)return;
     return [X,Y,k/d];
   }
   for(const [a,y,b,color] of poles){
     if(abs(x-a)>155||abs(z-b)>155)continue;
     const v=project(a,y,b);if(!v)continue;
     const [X,Y,f]=v,sz=clamp(f*.13,1,7);
     pen.globalAlpha=clamp(f/3,.35,.92);pen.fillStyle='#314358';pen.fillRect(X,Y-1.6*f,sz*.65,1.6*f);
     pen.fillStyle=color;pen.fillRect(X,Y-1.6*f,sz*2.7,sz*2);
   }
   pen.globalAlpha=1;
   let label=null;
   for(const l of lifts){
     const [a,b]=l.base,d=hypot(x-a,z-b);if(d>240||d<15||label&&label.d<d)continue;
     const v=project(a,C.height(a,b)+3,b);if(v)label={v,d,l};
   }
   if(R.flying)R.fly.labels(pen,project,w,h);
   else if(label&&!ride){
     const [X,Y]=label.v,t='↑ '+label.l.name+' · '+Math.round(label.d)+' m';
     pen.font='600 12px system-ui';pen.textAlign='center';const size=pen.measureText(t).width+18;
     pen.fillStyle='#0b263adb';pen.fillRect(X-size/2,Y-21,size,23);pen.fillStyle='#fff';pen.fillText(t,X,Y-5);
   }
 }
 App.onTick.push((dt,draw)=>{
   host.hidden=!R.active||G.mode!=='run'||UI.open||!!App.swapping;
   const seg=document.getElementById('seg');if(seg)seg.hidden=R.active;
   if(host.hidden||expanded)return;
   if(draw)guides(G.s.p[0],G.s.p[2]);
   const [x,,z]=G.s.p,{lift,dist}=closest(x,z);
   el('map').textContent='Mapa [B] · '+(ride?ride.lift.name:trail(x,z)?.[0]||'Fuera de pista')+' · '+(R.flying?R.fly.status():Math.round(R.altitude(x,z))+' m');
   el('fly').hidden=!R.fly||R.flying&&!R.fly.wingLabel();
   el('fly').textContent=R.flying?R.fly.wingLabel():'G · Volar';
   el('up').hidden=R.flying||!ride&&dist>45;
   el('up').textContent=ride?'E · Saltar subida '+Math.floor(ride.t*100)+'%':'E · Subir '+lift.name;
 });
})();
