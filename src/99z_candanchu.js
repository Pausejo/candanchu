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
 function trail(x,z){
   let best=Infinity,run;
   for(const r of D.runs){
     const path=r[2];
     for(let i=1;i<path.length;i++){
       const [a,b]=path[i-1],dx=path[i][0]-a,dz=path[i][1]-b;
       const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1);
       const dist=(x-a-dx*t)**2+(z-b-dz*t)**2;
       if(dist<best){best=dist;run=r}
     }
   }
   return best<625?run:null;
 }
 const startPoint=D.runs.find(r=>r[0]==="Rey Juan Carlos")[2][1];
 let ride=null,expanded=false,spawn=null,heading=0,dist=0;
 function direction(x,z,v){
   const dx=C.height(x-6,z)-C.height(x+6,z),dz=C.height(x,z-6)-C.height(x,z+6);
   const moving=v&&hypot(v[0],v[2])>2;
   return moving?atan2(v[0],-v[2]):atan2(dx,-dz);
 }
 G.reset=function(s=14){
   if(!R.active)return reset(s);
   expanded=false;panel.hidden=true;
   const [x,z]=spawn||(s===14?startPoint:[0,-s]);ride=null;dist=0;R.x=x;R.z=z;R.spawn=x;
   R.yaw=heading=direction(x,z);reset(-z);R.spawn=null;
 };
 function relocate(p){
   expanded=false;ride=null;panel.hidden=true;
   spawn=p;
   try{App.swap(()=>G.reset())}finally{spawn=null}
 }
 function board(){
   if(!R.active||G.mode!=='run'||App.swapping||expanded)return;
   if(ride){relocate(ride.lift.top);return}
   const {lift,dist}=closest(G.s.p[0],G.s.p[2]);
   if(dist>45)return;
   ride={lift,t:0};G.s.v.fill(0);G.s.speed=0;
 }
 function ascend(dt){
   const {lift}=ride;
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
   if(ride&&G.mode==='run')return ascend(dt);
   const s=G.s,[x,,z]=s.p;
   R.x=x;R.z=z;
   const a=direction(x,z,s.v);
   heading+=atan2(sin(a-heading),cos(a-heading))*min(1,dt*4);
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
 #cand-hud button,#cand-hud select{font:600 13px system-ui;cursor:pointer;border:none;border-radius:9px;padding:10px 14px;background:#102d41e8;color:white;pointer-events:auto}
 #cand-hud button:hover{background:#1b516a}
 #cand-hud .cand-status{position:absolute;left:50%;transform:translateX(-50%);top:3%;display:flex;gap:6px;align-items:center;white-space:nowrap}
 #cand-hud .cand-ride{background:#c94415}
 #cand-hud .cand-panel{position:absolute;inset:4% 7%;background:#102a3af7;border:1px solid #ffffff50;border-radius:18px;padding:16px;display:grid;grid-template-columns:1fr minmax(195px,30%);gap:16px;pointer-events:auto;box-shadow:0 10px 40px #041e3280}
 #cand-hud canvas{width:100%;height:100%;object-fit:contain;min-width:0;min-height:0;position:static}
 #cand-hud .cand-panel>div{overflow:auto;touch-action:pan-y}
 #cand-hud h2{color:white;font:700 26px system-ui;margin:0 0 7px}
 #cand-hud p{margin:8px 0;color:#d4e5ed}
 #cand-hud .cand-panel button,#cand-hud select{background:#285066;margin:4px 0;width:100%}
 #cand-hud .cand-panel .cand-go{background:#dc5527}
 #cand-hud small{font:11px system-ui;color:#bad2de}
 </style>
 <div class="cand-status"><button id="cand-map"></button><button class="cand-ride" id="cand-up"></button></div>
 <section class="cand-panel" hidden><canvas width="1120" height="880"></canvas><div>
 <h2>Candanchú</h2><p id="cand-place"></p>
 <button class="cand-go" id="cand-close">Seguir · B</button>
 <p>Verde · Azul · Roja · Negra<br>Violeta · Fuera de pista<br>Discontinua · Remonte</p>
 <p>Acércate a menos de 45 m de la base y pulsa E para subir. Pulsa E de nuevo para saltar el trayecto.</p>
 <p>Traslado libre</p><select id="cand-station"></select>
 <button id="cand-bottom">Ir a la base</button><button id="cand-top">Ir a la llegada</button>
 <button id="cand-home">Volver a Tuca Blanca</button>
 <p><small>Relieve MDT05 © IGN de España · CC BY 4.0<br>© OpenStreetMap contributors · ODbL<br>Simulación para jugar. No usar para orientarse.</small></p></div></section>`;
 document.getElementById('app').appendChild(host);host.hidden=true;
 const el=id=>host.querySelector('#cand-'+id),panel=host.querySelector('section'),canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d');
 for(const [i,l] of lifts.entries())el('station').add(new Option(l.name,i));
 const X=x=>170+x*.32,Y=z=>754+z*.32;
 function map(){
   const w=canvas.width,h=canvas.height;
   if(!R.map){
     const a=ctx.createImageData(w,h);
     for(let j=0;j<h;j++)for(let i=0;i<w;i++){
       const x=(i-170)/.32,z=(j-754)/.32,y=R.altitude(x,z),k=4*(i+j*w);
       const shade=clamp((R.altitude(x+6,z+6)-y)*3,-32,23)-(y%50<1.6?18:0);
       a.data.set([201+shade,221+shade,230+shade,255],k)
     }
     R.map=a;
   }
   ctx.putImageData(R.map,0,0);ctx.lineJoin='round';
   function path(p,c,width){
     ctx.beginPath();for(const [x,z] of p)ctx.lineTo(X(x),Y(z));
     ctx.lineWidth=width;ctx.strokeStyle=c;ctx.stroke()
   }
   for(const [,type,p] of D.runs){path(p,'#fffa',6);path(p,colors[type]||'#36739d',3.3)}
   for(const l of lifts){
     ctx.setLineDash([6,4]);path(l.path,'#162534',2);ctx.setLineDash([]);
     const [x,z]=l.base;ctx.fillStyle='#132838';ctx.fillRect(X(x)-4,Y(z)-4,8,8);
   }
   ctx.font='bold 20px system-ui';ctx.lineWidth=4;ctx.strokeStyle='#fffd';ctx.fillStyle='#15364b';
   for(const [n,x,y] of [['N ↑',1040,52],['Tuca Blanca',50,847],['Tobazo',775,716],['Rinconada',315,438],['Pista Grande',505,76],['500 m',64,51]]){
     ctx.strokeText(n,x,y);ctx.fillText(n,x,y)
   }
   path([[-340,-2140],[160,-2140]],'#14364d',4);
   const [x,,z]=G.s.p;ctx.save();ctx.translate(clamp(X(x),15,w-15),clamp(Y(z),15,h-15));ctx.rotate(heading);
   ctx.beginPath();ctx.moveTo(0,-19);ctx.lineTo(13,13);ctx.lineTo(0,8);ctx.lineTo(-13,13);ctx.closePath();ctx.strokeStyle='white';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle='#ff530f';ctx.fill();ctx.restore();
   const {lift,dist}=closest(x,z);
   el('station').value=lifts.indexOf(lift);
   el('place').textContent=(trail(x,z)?.[0]||'Fuera de pista')+' · '+Math.round(R.altitude(x,z))+' m. Base más cercana: '+lift.name+' a '+Math.round(dist)+' m.';
 }
 function toggle(on){
   if(!R.active||G.mode!=='run'||App.swapping)return;
   expanded=on;panel.hidden=!on;if(on)map()
 }
 el('map').onclick=()=>toggle(!expanded);el('close').onclick=()=>toggle(false);el('up').onclick=board;
 el('bottom').onclick=()=>relocate(lifts[el('station').value].base);
 el('top').onclick=()=>relocate(lifts[el('station').value].top);
 el('home').onclick=()=>relocate(startPoint);
 addEventListener('keydown',e=>{
   if(!R.active||G.mode!=='run'||UI.open||App.swapping)return;
   if(e.code==='KeyB'||expanded&&e.code==='Escape'||e.code==='KeyE'){
     e.stopImmediatePropagation();e.preventDefault();if(!e.repeat){if(e.code==='KeyE')board();else toggle(!expanded)}
   }
 },true);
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
   function project(a,y,b){
     const u=a-e[0],v=y-e[1],q=b-e[2],dot=t=>u*t[0]+v*t[1]+q*t[2],d=dot(c.fwd);
     if(d<2||d>270)return;
     const X=w/2+dot(c.right)*k/d,Y=h/2-dot(c.up)*k/d;
     if(X<0||X>w||Y<-50||Y>h+50)return;
     for(let j=6;j<d-2;j+=8)if(C.height(e[0]+u*j/d,e[2]+q*j/d)>e[1]+v*j/d+.5)return;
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
   if(label&&!ride){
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
   el('map').textContent='Mapa [B] · '+(ride?ride.lift.name:trail(x,z)?.[0]||'Fuera de pista')+' · '+Math.round(R.altitude(x,z))+' m';
   el('up').hidden=!ride&&dist>45;
   el('up').textContent=ride?'E · Saltar subida '+Math.floor(ride.t*100)+'%':'E · Subir '+lift.name;
 });
})();
