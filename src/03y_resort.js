// One coordinate system for snow, the skier, the terrain workers and the map.
const Resort = (() => {
  const C=Course,D=CandanchuData,{w,h,x0,z0}=D;
  function bytes(s){const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
  const dem=new Uint16Array(bytes(D.dem).buffer),edge=bytes(D.edge);
  function sample(field,x,z){
    const u=clamp((x-x0)*.2,0,w-1.00001),v=clamp((z-z0)*.2,0,h-1.00001);
    const i=u|0,j=v|0,k=j*w+i;
    return lerp(lerp(field[k],field[k+1],u-i),lerp(field[k+w],field[k+w+1],u-i),v-j);
  }
  const altitude=(x,z)=>sample(dem,x,z)*.1, off=(x,z)=>sample(edge,x,z)-64;
  const height=(x,z)=>altitude(x,z)-2240;
  const R={altitude,off,active:false,x:0,z:-14,yaw:0,spawn:null};
  const seed=C.setSeed, home=C.mountains[0],native={};
  home.en=home.zh='Candanchú';
  function at(s,out={}){
    const x=R.spawn!=null?R.spawn:R.x,z=-s,d=off(x,z);
    out.cx=x;out.s=s;out.baseY=height(x,z);out.hw=16;out.powder=.12+.65*smooth(0,12,d);
    out.forest=smooth(1950,1660,out.baseY+2240);
    out.dish=out.shoulder=out.gul=out.goff=out.roll=out.mog=out.glade=out.ridge=0;
    out.wall=out.rtail=out.tilt=out.bank=out.enc=out.gU=0;out.gw=14;return out;
  }
  const overrides={height,at,offRun:off,bumps:()=>0,rockAt:()=>0,rockHit:()=>false,markers:()=>{},
    mountain:(x,z)=>smooth(12,150,off(x,z)),
    treeDensity:(x,z)=>.56*smooth(4,28,off(x,z))*smooth(1890,1660,altitude(x,z)),
    yawAt:()=>R.yaw,ways:()=>[0],waysK:()=>[],feats:new Map()};
  for(const k of Object.keys(overrides))native[k]=C[k];
  C.reset=C.setSeed=function(n){
    Object.assign(C,native);const result=seed(n);
    R.active=C.seed===home.seed;R.x=0;R.z=-14;R.yaw=0;
    if(R.active){Object.assign(C,overrides);C.rich=true}
    return result;
  };
  C.setSeed(C.seed);
  return R;
})();
