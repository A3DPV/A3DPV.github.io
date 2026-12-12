// Dimensions and translations are in metres.
// Mesh-only width and length corrections. Catalog specifications are independent.
const paddleMeshScale = new Map(Object.entries({
  "aireo-cyclone-h":[0.9936901,1.0019001],
  "arc-e":[1,0.9927273],
  "aura-base-hyb":[1.0066479,1.0049565],
  "aura-e":[0.984,1],
  "aura-hyb":[1.0165246,1.0003054],
  "black-opal":[1.0066479,0.9969807],
  "boomstik":[0.9907611,1],
  "boomstik-st":[1.0001586,1],
  "boomstik-w":[0.985,1.0031472],
  "boulder-opal":[1.0066479,0.9969807],
  "c45-dynasty-16":[0.9870466,1.0061217],
  "cannon":[0.9868491,0.9976196],
  "cannon-original":[0.9868491,0.9976196],
  "cmd-wb":[1.0002328,1.000005],
  "coral-e":[1.0135674,0.9927273],
  "coral-hyb":[1.0199482,0.9969807],
  "coral-original-h":[1.0066479,0.9969807],
  "coral-w":[1.0100367,1.0051133],
  "cpx-hyper-plus":[1.0026316,0.9978572],
  "crbn-trufoam-barrage-2":[1.0031348,1],
  "crbn-trufoam-barrage-4":[1.0103584,0.9956911],
  "cyclone-e":[0.9986894,0.9951612],
  "e6-ignis":[1.0233683,1],
  "echo-e":[0.984,0.9927273],
  "echo-hyb":[0.9910611,0.9969807],
  "enhance-duo-elongated":[0.984,1],
  "enhance-mpp-echo-widebody":[0.985,1],
  "enhance-turbo-armor-widebody":[0.97875,1],
  "enhance-turbo-hybrid":[0.9910611,0.9969807],
  "enhance-turbo-original-e":[0.984,1],
  "flash":[1.0066479,0.9969807],
  "flash-ft":[1.0066479,0.9969807],
  "franklin":[0.9868421,0.9969325],
  "franklin-c45-parris-todd-13-25mm":[1,0.9969205],
  "frost":[1.0066479,0.9969807],
  "frozen-inferno":[0.9868491,0.9976196],
  "genesis-4":[1.0167742,0.9956911],
  "glider26":[0.9936016,0.9945184],
  "gx2-power-hybrid":[0.9936901,0.9956911],
  "holbrook-fuze-vantagrit-hybrid":[0.9845161,1],
  "honeyfoam":[0.992,0.9927273],
  "honolulu-j2fc-plus":[1.000101,1.0000121],
  "hurache":[1,0.9939394],
  "hurache-jb2":[1,0.9939394],
  "inferno-pro4":[0.9868491,0.9976196],
  "inferno2":[0.9895235,0.9976196],
  "j2cr":[0.9936901,0.9956911],
  "j2nf":[1.000101,1.0000121],
  "j6cr":[0.9973822,1.0012543],
  "j6cr-original":[0.9973822,1.0012543],
  "jelly":[0.997437,0.9969779],
  "kosmos-v":[0.9910611,0.9969807],
  "loco-e":[1.0008116,1],
  "loco-hyb":[1.0002072,1.0000121],
  "loco-original-e":[1.0008116,1],
  "loco-original-hyb":[1.0002072,1.0000121],
  "luzz-inferno2-m3-tama":[1.0002211,0.9915734],
  "m105":[0.9973822,1.0012543],
  "omni-e":[1.006871,1],
  "omni-w":[1,1.0031472],
  "p1-hybrid":[1.0066479,1],
  "pegasus":[0.9916062,1.0051133],
  "pegasus-jelly2":[0.9830684,1.0051133],
  "pressure-x-8e-h":[0.9936901,1.0030986],
  "pressure-x-8m-h":[0.9936901,1.0030986],
  "prism-flash16":[0.9910611,1.0049565],
  "q2":[0.984,1],
  "rpm-friction-pro":[0.984,1],
  "rush":[1.0028955,1.0030515],
  "spartus-p1-standard":[0.985,1],
  "sypik-triton":[1.0135674,1],
  "ultre":[0.997437,0.9969779],
  "vapor":[1,0.9926154],
  "vatic-pro-v-sol-pro-bloom":[0.985,1],
  "vatic-pro-v-sol-pro-flash":[0.9910611,0.9969807],
  "veyra-e":[1,0.9927273],
  "veyra-w":[1,0.9925],
  "vsol-el":[0.984,0.9927273],
  "zen-splus":[0.9936901,1.0000121],
}));

function scalePaddleVertices(vertices,[widthScale,lengthScale]){
  for(let i=0;i<vertices.length;i+=8){
    vertices[i]*=widthScale;
    vertices[i+1]*=lengthScale;
    // Normals use the inverse scale so lighting follows the new surface.
    const x=vertices[i+3]/widthScale,y=vertices[i+4]/lengthScale,z=vertices[i+5];
    const magnitude=Math.hypot(x,y,z)||1;
    vertices[i+3]=x/magnitude;
    vertices[i+4]=y/magnitude;
    vertices[i+5]=z/magnitude;
  }
}

const V = {
  add: (a,b)=>a.map((x,i)=>x+b[i]),
  sub: (a,b)=>a.map((x,i)=>x-b[i]),
  dot: (a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0),
  cross: (a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  norm: v=>{const l=Math.hypot(...v);return v.map(x=>x/l);},
  lerp:(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
};
const M = {
  id:()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
  mul(a,b){
    const r=new Array(16);
    for(let c=0;c<4;c++)for(let j=0;j<4;j++)r[c*4+j]=a[j]*b[c*4]+a[4+j]*b[c*4+1]+a[8+j]*b[c*4+2]+a[12+j]*b[c*4+3];
    return r;
  },
  chain(...mats){return mats.reduce(M.mul);},
  translate(x,y,z){const m=M.id();m[12]=x;m[13]=y;m[14]=z;return m;},
  scale(s){const m=M.id();m[0]=s;m[5]=s;m[10]=s;return m;},
  rx(a){const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];},
  ry(a){const c=Math.cos(a),s=Math.sin(a);return [c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1];},
  rz(a){const c=Math.cos(a),s=Math.sin(a);return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1];},
  axes(x,y,z){return [...x,0,...y,0,...z,0,0,0,0,1];},
  point(m,p){return [0,1,2].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);},
  ortho(w,h,n=.015,f=5){return [2/w,0,0,0,0,2/h,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1];},
  view(eye,center,up=[0,1,0]){
    const z=V.norm(V.sub(eye,center)),x=V.norm(V.cross(up,z)),y=V.cross(z,x);
    return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(eye,x),-V.dot(eye,y),-V.dot(eye,z),1];
  }
};
const BALL_SCALE=.9, RAD=Math.PI/180, BALL_RADIUS=.037, R=BALL_RADIUS*BALL_SCALE;
const BALL_SQUEEZE=.09, BALL_CAP=.19, BALL_INDENT=BALL_SQUEEZE+BALL_CAP;
const CONTACT_Y=.287, FLEX_RADIUS=.052, FLEX_DEPTH=.0055;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
function decodeBytes(s){
  const raw=atob(s),out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
  return out;
}
function compileGL(gl,vs,fs){
  function shader(type,source){
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const a=shader(gl.VERTEX_SHADER,vs),b=shader(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();
  gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p;
}
// Cut only the contact patch into a shared 5.2 mm grid. Fixed split planes
// line up across triangles, even on models made of long, narrow face strips.
function contactMesh(vertices,indices){
  const data=Array.from(vertices),triangles=[];
  const radius=FLEX_RADIUS,steps=10,step=radius/steps;
  function emit(poly){
    for(let i=2;i<poly.length;i++)triangles.push(poly[0],poly[i-1],poly[i]);
  }
  function slice(poly,axis){
    const origin=axis===0?0:CONTACT_Y;
    let min=Infinity,max=-Infinity;
    for(const i of poly){
      const value=data[i*8+axis];
      min=Math.min(min,value);max=Math.max(max,value);
    }
    if(min>=origin+radius||max<=origin-radius){emit(poly);return;}
    const next=axis===0?emit:part=>slice(part,0);
    for(let k=Math.max(-steps,Math.floor((min-origin)/step)+1);k<=steps;k++){
      const cut=origin+k*step;
      if(cut>=max)break;
      const low=[],high=[];
      let a=poly[poly.length-1],da=data[8*a+axis]-cut;
      for(const b of poly){
        const db=data[8*b+axis]-cut;
        if(da*db<0){
          const idx=data.length/8,t=da/(da-db);
          for(let j=0;j<8;j++)data.push(data[a*8+j]*(1-t)+data[b*8+j]*t);
          low.push(idx);high.push(idx);
        }
        if(db<=0)low.push(b);
        if(db>=0)high.push(b);
        a=b;da=db;
      }
      if(k===-steps)emit(low);else next(low);
      poly=high;
    }
    if(max>origin+radius)emit(poly);else next(poly);
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(Math.min(data[a*8],data[b*8],data[c*8])>=radius||Math.max(data[a*8],data[b*8],data[c*8])<=-radius)triangles.push(a,b,c);
    else slice([a,b,c],1);
  }
  return [new Float32Array(data),new Uint32Array(triangles)];
}
const flexShader=`
uniform float uFlex;
uniform vec4 uImpact;
vec3 flexPoint(vec3 p,inout vec3 normal){
  if(uImpact.w>0.){
    // The near hemisphere yields more than the far one. Use the local
    // derivative for the lighting on the shell and inside each hole.
    vec3 axis=uImpact.xyz;
    float h=dot(p,axis), cap=max(0.,-h/${BALL_RADIUS});
    float radial=1.+.05*uImpact.w, axial=1.-${BALL_SQUEEZE}*uImpact.w;
    float flatten=${BALL_CAP}*uImpact.w*cap*cap;
    float slope=axial-3.*flatten;
    normal=slope*normal+(radial-slope)*dot(axis,normal)*axis;
    return p*radial+axis*h*(axial-flatten-radial);
  }
  if(uFlex==0.)return p;
  vec2 d=p.xy-vec2(0.,${CONTACT_Y});
  float falloff=max(0.,1.-dot(d,d)/(${FLEX_RADIUS}*${FLEX_RADIUS}));
  normal.xy-=4.*uFlex*falloff*d/(${FLEX_RADIUS}*${FLEX_RADIUS});
  return p-vec3(0.,0.,uFlex*falloff*falloff);
}
`;
const vertexSource=String.raw`#version 300 es
precision highp float;
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec2 aUV;
uniform mat4 uModel,uVP,uLamp;
out vec3 vP,vN;
out vec2 vUV;
out vec4 vShadow;
${flexShader}
void main(){
  vec3 n=aN;
  vec3 p=flexPoint(aP,n);
  vec4 world=uModel*vec4(p,1.0);vP=world.xyz;vN=mat3(uModel)*n;vUV=aUV;
  vShadow=uLamp*world;gl_Position=uVP*world;
}`;
const fragmentSource=String.raw`#version 300 es
precision highp float;
uniform vec3 uColor,uEye,uLight,uBall,uHead,uGrip;
uniform float uRough,uMetal,uHasTex,uShadowOn,uShadowSize,uFloor,uDark,uDecal,uInner,uWrap,uGuard;
uniform sampler2D uTex,uDepth,uMetalRoughTex;
uniform float uHasMetalRough,uPbr;
in vec3 vP,vN;in vec2 vUV;in vec4 vShadow;out vec4 color;
float shadowAt(vec3 n){
  if(uShadowOn<.5)return 1.0;
  vec3 q=vShadow.xyz/vShadow.w*.5+.5;
  if(q.x<0.0 || q.x>1.0 || q.y<0.0 || q.y>1.0 || q.z<0.0 || q.z>1.0)return 1.0;
  float bias=.00036+.00048*(1.0-max(dot(n,uLight),0.0));
  float sum=0.0;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    float radius=mix(1.55,9.0,uFloor);
    float d=texture(uDepth,q.xy+vec2(float(i),float(j))*radius/uShadowSize).r;sum+=step(q.z-bias,d);
  }
  return sum/9.0;
}
float floorBlob(vec2 p,vec2 c,vec2 a,vec2 b,vec2 radius){
  vec2 d=p-c;vec2 uv=vec2(dot(d,a),dot(d,b))/radius;return exp(-dot(uv,uv)*1.4);
}
void main(){
  if(uFloor>.5){
    vec2 axis=normalize(uHead.xz-uGrip.xz), across=vec2(-axis.y,axis.x);
    vec2 drift=-uLight.xz/uLight.y;
    float blade=floorBlob(vP.xz,uHead.xz+drift*uHead.y*.58,axis,across,vec2(.157,.085));
    vec2 stemCentre=mix(uGrip.xz,uHead.xz,.17)+drift*uGrip.y*.52;
    float stem=floorBlob(vP.xz,stemCentre,axis,across,vec2(.100,.035));
    vec2 bd=vP.xz-(uBall.xz+drift*uBall.y*.65);
    float ball=exp(-dot(bd,bd)/(.0007+.012*uBall.y));
    float alpha=.26*blade+.13*stem+.14*ball+.18*(1.0-shadowAt(vec3(0.,1.,0.)));
    if(alpha<.001)discard;color=vec4(.012,.035,.094,alpha);return;
  }
  vec4 sampled=vec4(1.);
  if(uHasTex>.5)sampled=texture(uTex,vUV);
  if(uDecal>.5 && sampled.a<.27)discard;
  vec3 base=uColor*pow(max(sampled.rgb,vec3(0.)),vec3(2.2));
  vec3 N=normalize(vN),V=normalize(uEye-vP);
  if(dot(N,V)<0.)N=-N;
  float materialRoughness=uRough;
  float metallic=uMetal;
  if(uHasMetalRough>.5){
    vec2 mr=texture(uMetalRoughTex,vUV).gb;
    materialRoughness=mr.x;
    metallic=mr.y;
  }
  if(uGuard>.5){
    vec3 dx=dFdx(N),dy=dFdy(N);
    float normalVariance=min(.14,.18*(dot(dx,dx)+dot(dy,dy)));
    materialRoughness=sqrt(min(1.,materialRoughness*materialRoughness+normalVariance));
  }
  float ndl=max(dot(N,uLight),0.);
  float visible=shadowAt(N);
  vec3 H=normalize(V+uLight);
  vec3 refl=reflect(-V,N);
  float reflectedStrip=exp(-pow((refl.y-.66)/(.043+.24*materialRoughness),2.))*exp(-pow((refl.x+.18)/.82,2.));
  float upperPanel=smoothstep(.24,.94,refl.y);
  float sideStrip=exp(-pow((refl.z+.16)/(.065+.16*materialRoughness),2.))*.62;
  float strength=(.18+1.7*reflectedStrip+.64*upperPanel+sideStrip)*(1.-.48*materialRoughness);
  float fres=pow(1.-max(dot(V,N),0.),5.);
  vec3 f0=mix(vec3(.038),base,metallic);
  vec3 shade=base*((.67+.20*(.5+.5*N.y))*(1.-.26*metallic)+(.43*ndl*visible)*(1.-.35*metallic));
  shade+=strength*(f0+(1.-f0)*fres*.35)*(.98-.55*materialRoughness);
  shade+=pow(max(dot(N,H),0.),mix(160.,7.,materialRoughness*materialRoughness))*f0*(.9*(1.-materialRoughness))*visible;
  // A small studio softbox appears in a smooth clear coat as the dome turns.
  float clearCoat=1.-smoothstep(.14,.24,materialRoughness);
  vec2 softbox=(refl.xy-vec2(-.22,.08))/vec2(.17,.06);
  float glint=exp(-dot(softbox*softbox,softbox*softbox))*smoothstep(.65,.96,refl.z);
  shade+=clearCoat*(1.-metallic)*glint*vec3(.42,.46,.50);
  if(uPbr>.5 && metallic>.0001){
    // Colored metal reflects the studio panels. Roughness spreads their edges;
    // changing the viewing direction moves the reflections across the foil.
    float spread=.045+.24*materialRoughness;
    vec3 keyDirection=normalize(vec3(-.34,.16,.78)-vP);
    vec3 fillDirection=normalize(vec3(.57,-.23,.38)-vP);
    vec2 keyDelta=(refl.xy-keyDirection.xy)/vec2(.23+spread,.08+spread);
    vec2 fillDelta=(refl.xy-fillDirection.xy)/vec2(.10+spread,.56+spread);
    float nearPanels=smoothstep(.0,.38,refl.z);
    float key=exp(-dot(keyDelta,keyDelta))*nearPanels;
    float fill=exp(-dot(fillDelta,fillDelta))*nearPanels;
    vec3 incident=vec3(.29+.27*upperPanel)+vec3(2.9,2.73,2.60)*key
      +vec3(1.62,1.82,2.16)*fill+vec3(1.58,1.55,1.53)*reflectedStrip;
    vec3 grazing=mix(base,vec3(1.),fres*(1.-.65*materialRoughness));
    vec3 foil=grazing*incident+base*.11*ndl*visible;
    shade=mix(shade,foil,metallic);
  }else if(uPbr<.5 && uMetal>.35){
    vec3 cardA=normalize(vec3(.035,.18,.65)-vP),cardB=normalize(vec3(-.12,-.16,.55)-vP);
    float a=exp(-pow((refl.y-cardA.y)/.115,2.)-pow((refl.x-cardA.x)/.63,2.));
    float b=exp(-pow((refl.y-cardB.y)/.148,2.)-pow((refl.x-cardB.x)/.58,2.));
    float reflection=.12+.48*upperPanel+1.10*a+.72*b+1.08*reflectedStrip+.36*sideStrip;
    shade=base*(.20+.17*ndl*visible+1.42*reflection)+vec3(.065,.088,.115)*(a+.6*b+.5*reflectedStrip)+fres*.035;
  }
  if(uWrap>.5)shade=base*(.80+.36*ndl*visible+.12*max(N.y,0.))+vec3(.00075+.0025*pow(max(dot(N,H),0.),9.));
  if(uGuard>.5){
    // Preserve color and rolled-edge highlights on pale molded guards.
    float peak=max(shade.r,max(shade.g,shade.b)),shoulder=max(peak-.75,0.);
    float mapped=min(peak,.75)+shoulder/(1.+4.*shoulder);
    shade*=mapped/max(.000001,peak);
  }
  if(uInner>.5)shade*=.52;
  if(uDecal>.5)shade=mix(shade,base,.6);
  color=vec4(pow(clamp(shade,0.,1.),vec3(1./2.2)),uDecal>.5?sampled.a:1.);
}`;
const depthVertex=String.raw`#version 300 es
precision highp float;
layout(location=0) in vec3 aP;uniform mat4 uVP,uModel;
${flexShader}
void main(){
  vec3 unused=vec3(0.);
  gl_Position=uVP*uModel*vec4(flexPoint(aP,unused),1.0);
}`;
const depthFragment=String.raw`#version 300 es
precision highp float;void main(){}`;
const layerVertex=`#version 300 es
precision highp float;
out vec2 uv;
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  uv=p;
  gl_Position=vec4(p*2.0-1.0,0.,1.);
}`;
const layerFragment=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D uA,uB,uZA,uZB;
uniform float uSecond,uOverlay,uDark,uDpr,uStudioFade;
uniform vec2 uOutlines;
vec4 over(vec4 top,vec4 bottom){return top+bottom*(1.-top.a);}
// Keep a single framebuffer pixel on the *inside* of each silhouette.
// The layer samplers clamp outside the viewport, so cropped faces get no false edge.
float silhouette(sampler2D layer,float center){
  float horizontal=min(textureOffset(layer,uv,ivec2(-1,0)).a,textureOffset(layer,uv,ivec2(1,0)).a);
  float vertical=min(textureOffset(layer,uv,ivec2(0,-1)).a,textureOffset(layer,uv,ivec2(0,1)).a);
  return max(0.,center-min(horizontal,vertical));
}
void main(){
  vec4 a=texture(uA,uv),b=texture(uB,uv);
  // Object colors are premultiplied in their transparent render targets.
  if(uStudioFade>.5){
    vec4 mixed=mix(a,b,uSecond);
    color=vec4(mixed.rgb/max(.000001,mixed.a),mixed.a);
    return;
  }
  float secondAlpha=b.a;
  b*=uSecond;
  bool bInFront=uOverlay>.5||texture(uZB,uv).r<=texture(uZA,uv).r;
  vec4 combined=bInFront?over(b,a):over(a,b);
  if(any(greaterThan(uOutlines,vec2(.5)))){
    float first=uOutlines.x*silhouette(uA,a.a),second=uOutlines.y*silhouette(uB,secondAlpha);
    vec3 firstInk=mix(vec3(.0,.32,1.),vec3(.19,.60,1.),uDark);
    vec3 secondInk=mix(vec3(.96,.045,.10),vec3(1.,.24,.28),uDark);
    // Only alternate colors at shared pixels. Both traces remain solid everywhere else.
    vec2 cell=floor(gl_FragCoord.xy/(4.*uDpr));
    float phase=mod(cell.x+cell.y,2.);
    float ink=second*(1.-first*phase);
    combined=over(vec4(firstInk*first,first),combined);
    combined=over(vec4(secondInk*ink,ink),combined);
  }
  color=vec4(combined.rgb/max(.000001,combined.a),combined.a);
}`;
// A thin tapered ribbon in the same depth buffer as the paddle. Reuse one
// program, with just three points from the current ball flight per frame.
const trailVertex=`#version 300 es
precision highp float;
uniform mat4 vp;
uniform vec3 head,mid,tail;
out vec2 coord;
void main(){
  float t=float(gl_VertexID/2)/12.;
  float side=float(gl_VertexID%2)*2.-1.;
  vec3 ctrl=2.*mid-.5*(head+tail);
  vec3 l=mix(head,ctrl,t),r=mix(ctrl,tail,t);
  vec3 wing=normalize(cross(vec3(0.,.315,1.),r-l));
  gl_Position=vp*vec4(mix(l,r,t)+wing*side*.018*(1.-.93*t),1.);
  coord=vec2(t,side);
}`;
const trailFragment=`#version 300 es
precision highp float;
in vec2 coord;
out vec4 color;
void main(){
  float inner=1.-smoothstep(.02,.17,abs(coord.y));
  float alpha=(1.-coord.x)*(.23*(1.-coord.y*coord.y)+.53*inner);
  color=vec4(.91,1.,.42,alpha*smoothstep(.15,.34,coord.x));
}`;
// Some legacy guard lips sample the background of the cutout. For solid
// rims with bleed through the full lip, match a clean section in sRGB.
// The printed sidewall, logos, face maps and mesh stay untouched.
const matchedRims={
  'vsol-tour-bloom':0x201f20, 'rpm-friction-pro':0x151517, 'cannon-original':0x252327,
  'loco-original-hyb':0x205ba9, 'q2-w':0x111115, 'pressure-x-8e-h':0x262629,
  'owl-cxe':0x333335, 'inferno-pro4':0x60adcf, 'spartus-p1-standard':0x171722,
  'enhance-turbo-hybrid':0x7c9c86, 'enhance-turbo-armor-widebody':0x1b1b1e, 'aura-base-hyb':0x292b2b,
  'p1-hybrid':0x16161a, 'pressure-x-8m-h':0x1a1b1d, 'gx2-power-hybrid':0x1b1b1c,
  'prism-flash16':0x1e1d1e, 'genesis-4':0xd5e3f0, 'vatic-pro-v-sol-pro-bloom':0x19191c,
  'head-project-flex-2026':0x2a2728, 'luzz-inferno2-m3-tama':0xd72a44
};
const insetRims=new Set([
  'pegasus-jelly2', 'cmd-wb', 'vatic-pro-v-sol-pro-flash', '11six24-vapor-jelly-bean-2',
  'hurache-jb2', 'zen-splus', 'loco-original-e', 'glider26',
  'loco-original-s', 'j6cr-original', 'draco-op-h', 'joola-perseus-power-fx',
  'honolulu-j2fc-plus', 'diadem-hush', 'draco-e', 'aireo-cyclone-h',
  'draco-h', 'enhance-duo-elongated', 'gherkin-draco-op-elongated'
]);
// Multicolor lips keep their own artwork. Pull only the outer bevel's
// samples about 1.4 mm into the photo, tapering off at the flat of the lip.
// The back photograph uses mirrored U and both images run top to bottom.
function cleanGuardLip(id,part,v){
  const side=part.name==='Guard front return'?1:part.name==='Guard back return'?-1:0;
  if(!side)return;
  const tint=matchedRims[id];
  if(tint)return [16,8,0].map(shift=>(((tint>>shift)&255)/255)**2.2);
  if(!insetRims.has(id))return;
  let width=0,height=0;
  for(let i=0;i<v.length;i+=8){
    width=Math.max(width,2*Math.abs(v[i]));
    height=Math.max(height,v[i+1]);
  }
  for(let i=0;i<v.length;i+=8){
    const nx=v[i+3],ny=v[i+4],nz=Math.abs(v[i+5]);
    if(v[i]*nx+(v[i+1]-.68*height)*ny<=0)continue;
    const inset=.00138*Math.min(1,(1-nz)*22)/Math.max(1e-6,Math.hypot(nx,ny));
    v[i+6]-=side*nx*inset/width;
    v[i+7]+=ny*inset/height;
  }
}
function webglScene(canvas,assetsById,onTextureReady=()=>{},{lazy=false}={}){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  if(!gl)throw Error('WebGL 2 unavailable.');
  const main=compileGL(gl,vertexSource,fragmentSource),shadow=compileGL(gl,depthVertex,depthFragment);
  const composite=compileGL(gl,layerVertex,layerFragment);
  const loc=(p,names)=>Object.fromEntries(names.split(' ').map(k=>[k,gl.getUniformLocation(p,k)]));
  const u=loc(main,'uImpact uFlex uModel uVP uLamp uColor uEye uLight uBall uHead uGrip uRough uMetal uHasTex uShadowOn uShadowSize uFloor uDark uDecal uInner uWrap uGuard uTex uDepth uHasMetalRough uMetalRoughTex uPbr');
  const d=loc(shadow,'uImpact uFlex uModel uVP');
  let trail;
  function drawTrail(vp,points){
    if(!trail){
      const program=compileGL(gl,trailVertex,trailFragment);
      trail={program,...loc(program,'vp head mid tail')};
    }
    gl.bindVertexArray(null);gl.useProgram(trail.program);
    gl.uniformMatrix4fv(trail.vp,false,vp);
    gl.uniform3fv(trail.head,points[0]);gl.uniform3fv(trail.mid,points[1]);gl.uniform3fv(trail.tail,points[2]);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,26);
    gl.disable(gl.BLEND);gl.depthMask(true);
  }
  const blend=loc(composite,'uA uB uZA uZB uSecond uOverlay uOutlines uDark uDpr uStudioFade');
  function geometry(vertices,indices){
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const v=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    for(const [idx,size,offset] of [[0,3,0],[1,3,12],[2,2,24]]){gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,size,gl.FLOAT,false,32,offset);}
    const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);gl.bindVertexArray(null);
    return {vao,vertices:v,indices:ib,count:indices.length,indexType:indices instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT};
  }
  const floor=geometry(new Float32Array([-2,0,-2,0,1,0,0,0, 2,0,-2,0,1,0,0,0, 2,0,2,0,1,0,0,0, -2,0,2,0,1,0,0,0]),new Uint16Array([0,1,2,0,2,3]));
  const anis=gl.getExtension('EXT_texture_filter_anisotropic');
  function createTexture(){
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;
  }
  const white=createTexture();
  const models=new Map(),versions=new Map();
  function disposeModel(model){
    if(model.disposed)return;
    model.disposed=true;
    for(const part of [...model.parts,...model.ballParts]){
      gl.deleteVertexArray(part.vao);gl.deleteBuffer(part.vertices);gl.deleteBuffer(part.indices);
    }
    model.textures.forEach(t=>gl.deleteTexture(t));
  }
  function loadTexture(model,texture,src,dataTexture){
    return new Promise((resolve,reject)=>{
      const im=new Image();
      im.onload=()=>{
        if(model.disposed){resolve();return;}
        try{
          gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
          gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,dataTexture?gl.NONE:gl.BROWSER_DEFAULT_WEBGL);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          if(anis)gl.texParameterf(gl.TEXTURE_2D,anis.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(6,gl.getParameter(anis.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
          resolve();
        }catch(error){reject(error);}
      };
      im.onerror=()=>reject(Error('A paddle texture could not be decoded.'));
      im.crossOrigin='anonymous';im.src=src;
    });
  }
  function uploadModel(id,asset){
    const model={parts:[],ballParts:[],textures:[],width:0,height:0,depth:0,disposed:false};
    const meshScale=paddleMeshScale.get(id);
    try{
      model.textures=asset.textures.map(()=>createTexture());
      const materialMaps=new Set();
      for(const m of asset.parts){
        const raw=decodeBytes(m.v);
        let vert;
        if(m.quantized){
          const packed=new Int16Array(raw.buffer);vert=new Float32Array(packed.length);
          for(let i=0;i<packed.length;i++)vert[i]=packed[i]*(i%8<3?.000025:1/32767);
        }else vert=new Float32Array(raw.buffer);
        const idx=new Uint16Array(decodeBytes(m.i).buffer);
        if(!vert.length||vert.length%8||!idx.length||m.tex>=model.textures.length)throw Error('Incomplete paddle geometry or material.');
        const rimColor=cleanGuardLip(id,m,vert);
        if(meshScale&&m.group!=='ball')scalePaddleVertices(vert,meshScale);
        if(m.metalRoughTex!=null){
          if(!Number.isInteger(m.metalRoughTex)||!model.textures[m.metalRoughTex])throw Error('Invalid metallic-roughness texture.');
          materialMaps.add(m.metalRoughTex);
        }
        // Only the blade's front flexes. The ball has its own deformation.
        const flexFace=m.group!=='ball'&&!m.guardSurface&&vert[5]>.95&&vert[2]>0&&
          vert.every((value,i)=>i%8!==5||value>.95);
        const part={...geometry(...(flexFace?contactMesh(vert,idx):[vert,idx])),flexFace,
          color:rimColor||m.color,rough:m.rough,metal:m.metal,texture:rimColor?null:model.textures[m.tex],
          metalRoughTexture:model.textures[m.metalRoughTex],pbr:!!m.pbr||m.metalRoughTex!=null,
          decal:!!m.decal,interior:m.interior,wrap:m.name.startsWith('Flattened'),guard:!!m.guardSurface};
        if(m.group==='ball'){model.ballParts.push(part);continue;}
        model.parts.push(part);
        for(let i=0;i<vert.length;i+=8){
          model.width=Math.max(model.width,2*Math.abs(vert[i]));
          model.height=Math.max(model.height,vert[i+1]);
          model.depth=Math.max(model.depth,2*Math.abs(vert[i+2]));
        }
      }
      if(!(model.width>0 && model.height>0 && model.depth>0))throw Error('Paddle measurements are unavailable.');
      model.loaded=Promise.all(asset.textures.map((src,i)=>loadTexture(model,model.textures[i],src,materialMaps.has(i))));
      return model;
    }catch(error){disposeModel(model);throw error;}
  }
  const firstId=Object.keys(assetsById)[0];
  const ballId=Object.keys(assetsById).find(id=>assetsById[id].parts.some(part=>part.group==='ball'))||firstId;
  function getModel(id){
    if(models.has(id)){
      const model=models.get(id);models.delete(id);models.set(id,model);return model;
    }
    if(!assetsById[id])return null;
    const model=uploadModel(id,assetsById[id]);models.set(id,model);
    model.loaded.then(()=>{if(!model.disposed)onTextureReady();},()=>{if(!model.disposed)console.warn('Could not decode one paddle texture:',id);});
    return model;
  }
  function pruneModels(inUse){
    const retain=new Set(inUse);
    for(const [id,model] of models){
      if(models.size<=5)break;
      if(!retain.has(id)){models.delete(id);disposeModel(model);}
    }
  }
  const loaded=lazy?Promise.resolve():getModel(ballId).loaded;
  async function replaceModel(id,asset){
    if(!assetsById[id])throw Error('Unknown paddle model.');
    const version=(versions.get(id)||0)+1;
    versions.set(id,version);
    const candidate=uploadModel(id,asset);
    try{
      await candidate.loaded;
      if(versions.get(id)!==version){disposeModel(candidate);return false;}
      const previous=models.get(id);
      assetsById[id]=asset;models.set(id,candidate);if(previous)disposeModel(previous);
      return true;
    }catch(error){disposeModel(candidate);throw error;}
  }
  const shadowSize=Math.min(1024,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const depth=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,depth);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,shadowSize,shadowSize,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  const shadowOK=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const lampEye=[-.47,.97,.58],lampTarget=[.015,.091,-.02],light=V.norm(V.sub(lampEye,lampTarget));
  const lightVP=M.mul(M.ortho(.82,.77,.20,2.1),M.view(lampEye,lampTarget));
  const draw=g=>{gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,g.count,g.indexType,0);};
  function resize(pair){
    const r=canvas.getBoundingClientRect(),ratio=Math.min(Math.max(window.devicePixelRatio||1,pair?1.4:1),1.75);
    const w=Math.max(2,Math.round(r.width*ratio)),h=Math.max(2,Math.round(r.height*ratio));
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;}
    return w/h;
  }
  // Keep each photographed paddle in its own color/depth layer. The overlay
  // can then fade a complete object without sorting its individual triangles.
  const layers=[];
  let layerWidth=0,layerHeight=0;
  function targetTexture(internalFormat,format,type,filter){
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,internalFormat,canvas.width,canvas.height,0,format,type,null);
    return texture;
  }
  function prepareLayers(){
    if(layerWidth===canvas.width && layerHeight===canvas.height)return;
    layerWidth=canvas.width;layerHeight=canvas.height;
    for(const l of layers){gl.deleteTexture(l.color);gl.deleteTexture(l.z);gl.deleteFramebuffer(l.fb);}
    layers.length=0;
    gl.activeTexture(gl.TEXTURE0);
    for(let i=0;i<2;i++){
      const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      const color=targetTexture(gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);
      const z=targetTexture(gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,gl.NEAREST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,z,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Comparison surface is unavailable.');
      layers.push({fb,color,z});
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  function drawObject(parts,transform,flex=0){
    gl.uniformMatrix4fv(u.uModel,false,transform);
    for(const isDecal of [false,true]){
      if(isDecal){
        gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      }else gl.disable(gl.BLEND);
      for(const part of parts){
        if(part.decal!==isDecal)continue;
        gl.uniform1f(u.uFlex,part.flexFace?flex:0);
        gl.uniform3fv(u.uColor,part.color);gl.uniform1f(u.uRough,part.rough);gl.uniform1f(u.uMetal,part.metal);
        gl.uniform1f(u.uDecal,isDecal?1:0);gl.uniform1f(u.uInner,part.interior?1:0);gl.uniform1f(u.uWrap,part.wrap?1:0);gl.uniform1f(u.uGuard,part.guard?1:0);
        gl.uniform1f(u.uHasTex,part.texture?1:0);gl.bindTexture(gl.TEXTURE_2D,part.texture||white);
        gl.uniform1f(u.uPbr,part.pbr?1:0);
        gl.uniform1f(u.uHasMetalRough,part.metalRoughTexture?1:0);
        if(part.metalRoughTexture){
          gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,part.metalRoughTexture);gl.activeTexture(gl.TEXTURE0);
        }
        draw(part);
      }
    }
    gl.depthMask(true);gl.disable(gl.BLEND);
  }
  function render(options){
    const {studio,inspect,dark}=options;
    const ids=studio?[options.heroId,options.heroNextId].filter(Boolean):(options.selected||options.ids||[]);
    const objects=ids.map(getModel).filter(Boolean).slice(0,2);
    if(!objects.length)objects.push(getModel(firstId));
    const studioBallId=options.studioBallId||ballId;
    pruneModels([...ids,options.preloadId,studio?studioBallId:null]);
    const pair=!studio&&objects.length===2,aspect=resize(pair);
    const ballParts=studio?(getModel(studioBallId)?.ballParts||[]):[];
    const position=options.position??inspect?.placement??'side';
    const matrices=[];
    let eye,vp,spanY;
    if(studio){
      objects.forEach((_,i)=>matrices.push(options.poses[i].paddle));
      const center=[0,.222,0];eye=[0,.647,1.35];
      const width=Math.max(.55,.453*aspect);spanY=width/aspect;
      vp=M.mul(M.ortho(width,spanY),M.view(eye,center));
    }else{
      const {pitch,yaw,zoom,panX,panY}=inspect;
      const height=Math.max(...objects.map(m=>m.height)),pivot=M.translate(0,-height/2,0);
      eye=[0,0,1.2];
      const spread=pair&&(position==='side'||position==='edge');
      const widthNeeded=spread?objects[0].width+objects[1].width+.075:Math.max(...objects.map(m=>m.width))+.075;
      const frame=options.frame||{x:0,y:0,height:1,width:1};
      spanY=Math.max(height+.074,height/frame.height,widthNeeded/(aspect*frame.width))/zoom;
      const orbit=M.chain(M.translate(panX+frame.x*spanY,panY+frame.y*spanY,0),M.rx(pitch),M.ry(yaw));
      vp=M.mul(M.ortho(spanY*aspect,spanY),M.view(eye,[0,0,0]));
      const widths=objects.map(m=>Math.abs(Math.cos(yaw))*m.width+Math.abs(Math.sin(yaw))*m.depth);
      objects.forEach((model,i)=>{
        if(spread){
          const offset=(i===0?-1:1)*(widths[1-i]+.034)/2;
          matrices.push(M.chain(M.translate(offset,0,0),orbit,pivot));
        }else if(pair&&position==='face'){
          const offset=(i===0?-1:1)*(model.depth/2+.002);
          matrices.push(M.chain(orbit,M.translate(0,0,offset),M.ry(i*Math.PI),pivot));
        }else matrices.push(M.mul(orbit,pivot));
      });
    }
    const layered=pair||studio;
    if(layered)prepareLayers();
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.depthMask(true);
    objects.forEach((model,i)=>{
    const pose=options.poses?.[i];
    if(shadowOK&&studio){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,shadowSize,shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.BLEND);gl.useProgram(shadow);
      gl.uniformMatrix4fv(d.uVP,false,lightVP);
      gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.1,2.0);
      for(const [parts,transform] of [[model.parts,matrices[i]],[ballParts,pose.ball]]){
        if(parts===ballParts&&pose.impact)gl.uniform4fv(d.uImpact,pose.impact);
        gl.uniformMatrix4fv(d.uModel,false,transform);for(const part of parts)if(!part.decal){gl.uniform1f(d.uFlex,part.flexFace?pose.flex:0);draw(part);}
      }
      if(pose.impact)gl.uniform4f(d.uImpact,0,0,0,0);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,layered?layers[i].fb:null);gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(main);
    gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniformMatrix4fv(u.uLamp,false,lightVP);
    gl.uniform3fv(u.uEye,eye);gl.uniform3fv(u.uLight,light);
    gl.uniform1f(u.uShadowSize,shadowSize);gl.uniform1f(u.uShadowOn,shadowOK&&studio?1:0);gl.uniform1f(u.uDark,dark?1:0);
    gl.uniform1i(u.uTex,0);gl.uniform1i(u.uDepth,1);gl.uniform1i(u.uMetalRoughTex,2);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,white);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,white);
    if(studio){
      gl.uniform1f(u.uFlex,0);
      gl.uniform3fv(u.uBall,pose.centre);gl.uniform3fv(u.uHead,M.point(matrices[0],[0,.285,0]));gl.uniform3fv(u.uGrip,M.point(matrices[0],[0,.05,0]));
      gl.uniformMatrix4fv(u.uModel,false,M.id());gl.uniform1f(u.uFloor,1);
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);draw(floor);gl.depthMask(true);
    }
    gl.uniform1f(u.uFloor,0);
    drawObject(model.parts,matrices[i],studio?pose.flex:0);
    if(studio){
      if(pose.impact)gl.uniform4fv(u.uImpact,pose.impact);
      drawObject(ballParts,pose.ball);
      if(pose.impact)gl.uniform4f(u.uImpact,0,0,0,0);
      if(pose.trace)drawTrail(vp,pose.trace);
    }
    });
    if(layered){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(composite);gl.bindVertexArray(null);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      const second=layers[objects.length-1];
      const bindings=[[blend.uA,layers[0].color],[blend.uB,second.color],[blend.uZA,layers[0].z],[blend.uZB,second.z]];
      bindings.forEach(([location,texture],i)=>{
        gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(location,i);
      });
      const dpr=canvas.width/Math.max(1,canvas.clientWidth),overlay=position==='overlay';
      gl.uniform1f(blend.uDpr,dpr);gl.uniform1f(blend.uDark,dark?1:0);
      gl.uniform1f(blend.uStudioFade,studio?1:0);
      gl.uniform1f(blend.uSecond,clamp(studio?(options.heroMix||0):(options.opacity??inspect?.opacity??(overlay?.55:1)),0,1));
      gl.uniform1f(blend.uOverlay,overlay?1:0);
      const fallbackOutline=options.outlines??inspect?.outline??overlay;
      const [outlineA,outlineB]=options.outlineMask??[fallbackOutline,fallbackOutline];
      gl.uniform2f(blend.uOutlines,Number(outlineA),Number(outlineB));
      gl.drawArrays(gl.TRIANGLES,0,3);
      // Detach sampled layer textures before the next off-screen draw.
      bindings.forEach((_,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,null);});
      gl.activeTexture(gl.TEXTURE0);gl.enable(gl.DEPTH_TEST);
    }
    gl.bindVertexArray(null);gl.disable(gl.BLEND);
    return {vp,paddle:matrices[0],models:matrices,spanY};
  }
  return {render,loaded,replaceModel,preloadModel:id=>getModel(id).loaded};
}
