// One coordinate system for snow, the skier, the terrain workers and the map.
const Resort = (() => {
  const C=Course,D=CandanchuData;
  // The kinds of run: what it is called, its colour on the sheet, and how far its packed snow goes to each side of its line, m (the off-piste routes have none).
  const KINDS={novice:{name:'Verde',color:'#158756',wide:20.5},easy:{name:'Azul',color:'#086fc2',wide:15.5},intermediate:{name:'Roja',color:'#d13236',wide:12.5},
    advanced:{name:'Negra',color:'#162531',wide:10.5},freeride:{name:'Fuera de pista',color:'#9d4db7',wide:0}};
  function bytes(s){const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
  // The heights (0.1 m) are kept as what each differs by from its neighbours' guess, left + above - above left: small numbers, a byte each, 0 -1 1 -2 2 as
  // 0 1 2 3 4 (255: the two bytes after it have it). Put together in the order they are read.
  function heights(s){
    const b=bytes(s),w=D.w,a=new Uint16Array(w*D.h);
    for(let j=0,k=0,at=0;j<D.h;j++)for(let i=0;i<w;i++,k++){
      let q=b[at++];if(q===255){q=b[at]|b[at+1]<<8;at+=2}
      a[k]=(i?a[k-1]:0)+(j?a[k-w]:0)-(i&&j?a[k-w-1]:0)+(q>>1^-(q&1));
    }
    return a;
  }
  // The sun of the game keeps to one bearing all day, a little to the left of straight down the z axis. So that the first run goes down toward it, the whole
  // resort is turned a quarter round under it as it is read: what is east on the ground is down the axis (-z), and north lies to the left (-x).
  // (x, z) -> (z, -x): the grids are read off in another order, nothing is resampled. The data file and tools/candanchu-obra.js keep the true bearings.
  function quarter(F){const o=new F.constructor(F.length),W=D.w,H=D.h;for(let j=0;j<W;j++)for(let i=0,k=j*H;i<H;i++,k++)o[k]=F[i*W+W-1-j];return o}
  const dem=quarter(heights(D.dem)),edge=quarter(bytes(D.edge)),turn=p=>p.map(([x,z])=>[z,-x]);
  D.dem=D.edge=null;          // (megabytes of text nobody reads again)
  for(const q of D.runs)q[2]=turn(q[2]);for(const q of D.lifts)q[2]=turn(q[2]);for(const q of CandanchuObra.houses)q[3]=turn(q[3]);
  [D.x0,D.z0,D.w,D.h]=[D.z0,-(D.x0+5*(D.w-1)),D.h,D.w];
  const {w,h,x0,z0}=D;
  function sample(field,x,z){
    const u=clamp((x-x0)*.2,0,w-1.00001),v=clamp((z-z0)*.2,0,h-1.00001);
    const i=u|0,j=v|0,k=j*w+i;
    return lerp(lerp(field[k],field[k+1],u-i),lerp(field[k+w],field[k+w+1],u-i),v-j);
  }
  const altitude=(x,z)=>sample(dem,x,z)*.1;
  // How far it is to the edge of the packed snow (m, below 0 on it), from the runs' own lines: as wide as the poles beside them stand. The tracks of
  // the drag lifts, the belts and the foot and the top of every lift are packed too; the off-piste routes are not. Kept on the same grid, in 2 cm.
  const REACH=44,near=new Int16Array(w*h).fill(32767);
  function pack(ax,az,bx,bz,half){
    const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz||1,r=half+REACH;
    const i0=Math.max(0,Math.floor((Math.min(ax,bx)-r-x0)*.2)),i1=Math.min(w-1,Math.ceil((Math.max(ax,bx)+r-x0)*.2)),j0=Math.max(0,Math.floor((Math.min(az,bz)-r-z0)*.2)),j1=Math.min(h-1,Math.ceil((Math.max(az,bz)+r-z0)*.2));
    for(let j=j0;j<=j1;j++)for(let i=i0,k=j*w+i0;i<=i1;i++,k++){
      const x=x0+i*5-ax,z=z0+j*5-az,t=clamp((x*dx+z*dz)/L,0,1),d=(Math.hypot(x-dx*t,z-dz*t)-half)*50;if(d<near[k])near[k]=d;
    }
  }
  for(const [,type,p] of D.runs)if(KINDS[type].wide)for(let i=1;i<p.length;i++)pack(...p[i-1],...p[i],KINDS[type].wide);
  for(const [,type,p] of D.lifts){
    const a=p[0],b=p[p.length-1];pack(...a,...a,13);pack(...b,...b,11);
    if(type!=='chair_lift')for(let i=1;i<p.length;i++)pack(...p[i-1],...p[i],3);
  }
  const off=(x,z)=>{const e=sample(near,x,z)*.02;return e<28?e:Math.max(28,lerp(e,sample(edge,x,z)-64,smooth(28,42,e)))};
  // (dead level ground has no way down, and the skier would have nowhere to face: a hair of a slope, 1 cm in a kilometre, gives it one)
  // Off the packed snow lies the winter's own: a hand and a half deeper, lumpy where the wind has been at it, and along the edge the ridge the groomer's
  // blade leaves. (c: how coarse a look is taken; from afar the lumps are left out)
  const FRESH=.38,RIDGE=.20;
  const fresh=(x,z,c)=>{
    const e=off(x,z);if(e<-.6)return 0;
    // (to the body, C.rockCap, the edge is only a long low swell, as a boulder is: the legs take the rest, and nobody is thrown off a hand of snow)
    if(C.rockCap)return FRESH*smooth(-3,6,e)+(e>2?smooth(2,9,e)*.10*vnoise2(x/8.3,z/8.3,401):0);
    let y=FRESH*smooth(0,1.9,e);if(e<2.8)y+=RIDGE*smooth(-.5,.7,e)*smooth(2.8,1,e);
    if(e>1.5&&!(c>2))y+=smooth(1.5,7,e)*(.15*vnoise2(x/8.3,z/8.3,401)+.06*vnoise2(x/2.9,z/2.9,402));
    return y;
  };
  const height=(x,z,c)=>altitude(x,z)-2240+(x-z)*1e-5+fresh(x,z,c);
  const R={kinds:KINDS,altitude,off,height,active:false,x:0,yaw:0};
  const seed=C.setSeed, home=C.mountains[0],native={};
  home.en=home.zh='Candanchú';
  function at(s,out={}){
    const x=R.x,z=-s,d=off(x,z);
    out.cx=x;out.s=s;out.baseY=height(x,z);out.hw=16;out.powder=d<0?.04:lerp(.2,.95,smooth(.5,6,d));
    out.forest=smooth(1950,1660,out.baseY+2240);
    out.dish=out.shoulder=out.gul=out.goff=out.roll=out.mog=out.glade=out.ridge=0;
    out.wall=out.rtail=out.tilt=out.bank=out.enc=out.gU=0;out.gw=14;return out;
  }
  // No trees under the lines of the lifts nor against the buildings (one byte to a cell of the same grid).
  const clear=new Uint8Array(w*h);
  function keep(x,z,r){
    const a=Math.round((x-x0)*.2),b=Math.round((z-z0)*.2),n=Math.ceil(r*.2);
    for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++)if(i*i+j*j<=(r*.2+.5)**2)clear[clamp(b+j,0,h-1)*w+clamp(a+i,0,w-1)]=1;
  }
  for(const l of D.lifts){const p=l[2];for(let i=1;i<p.length;i++)for(let k=0;k<=1;k+=4/Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]))keep(lerp(p[i-1][0],p[i][0],k),lerp(p[i-1][1],p[i][1],k),8)}
  for(const [,,,p] of CandanchuObra.houses){
    const X=p.map(q=>q[0]),Z=p.map(q=>q[1]);
    for(let x=Math.min(...X)-5;x<=Math.max(...X)+5;x+=5)for(let z=Math.min(...Z)-5;z<=Math.max(...Z)+5;z+=5)keep(x,z,4);
  }
  // What the snow's shader asks (04b_snow.js, 04_terrain.js): how much of a patch `c` metres wide is packed, and the sixteen stretches of run nearest the
  // lens, which the groomer's ribs follow.
  const groomAt=(x,z,c=1)=>{const r=Math.max(.7,c*.6);return smooth(r,-r,off(x,z))};
  const ways=[];
  for(const [,type,line] of D.runs)if(KINDS[type].wide){
    // (a groomer turns in curves: the corners of the line are cut, twice over)
    let p=line;for(let n=0;n<2;n++){const q=[p[0]];for(let i=1;i<p.length;i++){const [a,b]=p[i-1],[c,d]=p[i];q.push([a*.75+c*.25,b*.75+d*.25],[a*.25+c*.75,b*.25+d*.75])}q.push(p[p.length-1]);p=q}
    // (a point that bends the line by less than a foot is left out: fewer, longer stretches)
    let a=0;for(let i=1;i<p.length;i++){
      let keepIt=i===p.length-1;
      if(!keepIt){const [ax,az]=p[a],[bx,bz]=p[i+1],L=Math.hypot(bx-ax,bz-az)||1;for(let k=a+1;k<=i;k++)if(Math.abs((p[k][0]-ax)*(bz-az)-(p[k][1]-az)*(bx-ax))/L>.25)keepIt=true}
      if(keepIt){ways.push([...p[a],...p[i]]);a=i}
    }
  }
  const pick=[];
  function runLines(x,z,put){
    pick.length=0;
    for(const s of ways){const dx=s[2]-s[0],dz=s[3]-s[1],t=clamp(((x-s[0])*dx+(z-s[1])*dz)/(dx*dx+dz*dz||1),0,1),d=Math.hypot(x-s[0]-dx*t,z-s[1]-dz*t);if(d<150)pick.push([d,s])}
    pick.sort((a,b)=>a[0]-b[0]);for(let i=0;i<16;i++)put(i,pick[i]?pick[i][1]:null);
  }
  const overrides={deepK:2.2,groomAt,runLines,height,at,offRun:off,bumps:()=>0,rockAt:()=>0,rockHit:(x,z,out)=>R.hit?R.hit(x,z,out):false,markers:()=>{},
    mountain:(x,z)=>smooth(12,150,off(x,z)),
    treeDensity:(x,z)=>clear[clamp(Math.round((z-z0)*.2),0,h-1)*w+clamp(Math.round((x-x0)*.2),0,w-1)]?0:.56*smooth(4,28,off(x,z))*smooth(1890,1660,altitude(x,z)),
    yawAt:()=>R.yaw,ways:()=>[0],waysK:()=>[],feats:new Map()};
  for(const k of Object.keys(overrides))native[k]=C[k];
  C.reset=C.setSeed=function(n){
    Object.assign(C,native);const result=seed(n);
    R.active=C.seed===home.seed;R.x=0;R.yaw=0;
    if(R.active){Object.assign(C,overrides);C.rich=true}
    return result;
  };
  C.setSeed(C.seed);
  return R;
})();
