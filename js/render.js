'use strict';
/* Motor de dibujo WebGL2 propio: instancias, sombras, reflejo en el piso, agujero negro, brillo HDR */
const R = (() => {
  let gl, cv, W = 0, H = 0, scale = 1, px = 1;
  const FL = 20, ML = 12;
  const mesh = {}, meshes = [];
  const T = {}, P = {};
  let instBuf, segBuf, segVao, emptyVao;
  let layer = 0, kind = 0, gloss = .4, flash = 0, diss = 0, capture = null;
  const seg = { d: new Float32Array(12 * 9000), n: 0, cap: 9000 };
  const lights = [], pulses = [];
  const q = { shadows: true, reflect: true, bloom: true, auto: true, max: 1 };
  const theme = { sun: [1.9, 1.15, .62], ambU: [.12, .15, .24], ambD: [.07, .05, .06], acc: [1, .55, .15], acc2: [.25, .75, 1], fog: [.02, .02, .035], disk: [1, .62, .28], neb: [.16, .22, .4] };
  const post = { hurt: 0, low: 0, chroma: 0, over: 0, flash: 0, fade: 0, exp: 1 };
  const SUN = (() => { const v = [.35, .62, -.86], l = Math.hypot(...v); return v.map(x => x / l); })();
  const HOLE = (() => { const e = .33; return [.38 * Math.cos(e), Math.sin(e), -.925 * Math.cos(e)]; })();

  /* ---------- mallas ---------- */
  function addMesh(name, v) {
    const m = { name, count: v.length / 6, b: [0, 1, 2, 3, 4].map(() => ({ d: new Float32Array(FL * 32), n: 0, cap: 32, off: 0 })) };
    m.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    for (let i = 2; i < 7; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null); mesh[name] = m; meshes.push(m);
  }
  const tri = (v, a, b, c, na, nb, nc) => {
    if (!na) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; na = nb = nc = n.map(x => x / l); }
    v.push(...a, ...na, ...b, ...nb, ...c, ...nc);
  };
  function boxV() {
    const v = [], f = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    for (const [a, b, c] of f) for (const s of [-1, 1]) {
      const p = (u, w) => { const r = [0, 0, 0]; r[a] = s * .5; r[b] = u * .5; r[c] = w * .5; return r; };
      const A = p(-1, -1), B = p(1, -1), C = p(1, 1), D = p(-1, 1);
      if (s > 0) { tri(v, A, B, C); tri(v, A, C, D); } else { tri(v, A, C, B); tri(v, A, D, C); }
    }
    return v;
  }
  function prismV(n, top, sm, ph = 0) {
    const v = [], P2 = (i, r, y) => { const a = (i + ph) / n * TAU; return [Math.cos(a) * r * .5, y, Math.sin(a) * r * .5]; }, N = i => { const a = (i + ph) / n * TAU, k = (1 - top) * .5, l = Math.hypot(1, k); return [Math.cos(a) / l, k / l, Math.sin(a) / l]; };
    for (let i = 0; i < n; i++) {
      const a = P2(i, 1, -.5), b = P2(i + 1, 1, -.5), c = P2(i + 1, top, .5), d = P2(i, top, .5);
      if (sm) { tri(v, a, c, b, N(i), N(i + 1), N(i + 1)); if (top > 0) tri(v, a, d, c, N(i), N(i), N(i + 1)); } else { tri(v, a, c, b); if (top > 0) tri(v, a, d, c); }
      tri(v, [0, -.5, 0], a, b); if (top > 0) tri(v, [0, .5, 0], c, d);
    }
    return v;
  }
  function icoV(sub, flat) {
    const t = (1 + Math.sqrt(5)) / 2, nm = p => { const l = Math.hypot(...p); return p.map(x => x / l); };
    const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nm);
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map(f => f.map(i => V[i]));
    for (let s = 0; s < sub; s++) { const G = []; for (const [a, b, c] of F) { const m = (p, r) => nm([p[0] + r[0], p[1] + r[1], p[2] + r[2]]), ab = m(a, b), bc = m(b, c), ca = m(c, a); G.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); } F = G; }
    const v = [], h = p => p.map(x => x * .5); for (const [a, b, c] of F) flat ? tri(v, h(a), h(b), h(c)) : tri(v, h(a), h(b), h(c), a, b, c); return v;
  }
  function octaV() { const v = [], X = [[.5, 0, 0], [0, 0, .5], [-.5, 0, 0], [0, 0, -.5]]; for (let i = 0; i < 4; i++) { const a = X[i], b = X[(i + 1) % 4]; tri(v, a, [0, .5, 0], b); tri(v, a, b, [0, -.5, 0]); } return v; }
  function torusV(n, m, r) {
    const v = [], p = (i, j) => { const a = i / n * TAU, b = j / m * TAU, c = .5 - r + Math.cos(b) * r; return [Math.cos(a) * c, Math.sin(b) * r, Math.sin(a) * c]; }, nn = (i, j) => { const a = i / n * TAU, b = j / m * TAU; return [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = [i, j], B = [i + 1, j], C = [i + 1, j + 1], D = [i, j + 1]; tri(v, p(...A), p(...C), p(...B), nn(...A), nn(...C), nn(...B)); tri(v, p(...A), p(...D), p(...C), nn(...A), nn(...D), nn(...C)); } return v;
  }
  function ringV(n, k) { const v = [], u = [0, 1, 0]; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, A = [Math.cos(a), 0, Math.sin(a)], B = [Math.cos(b), 0, Math.sin(b)], C = [B[0] * k, 0, B[2] * k], D = [A[0] * k, 0, A[2] * k]; tri(v, A, C, B, u, u, u); tri(v, A, D, C, u, u, u); } return v; }
  function discV(n) { const v = [], u = [0, 1, 0]; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; tri(v, [0, 0, 0], [Math.cos(b), 0, Math.sin(b)], [Math.cos(a), 0, Math.sin(a)], u, u, u); } return v; }

  /* ---------- sombreadores ---------- */
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n';
  const FSV = HEAD + 'out vec2 vU;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vU=p;gl_Position=vec4(p*2.-1.,1.,1.);}';
  const INST = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 i0;layout(location=3)in vec4 i1;layout(location=4)in vec4 i2;layout(location=5)in vec4 iC;layout(location=6)in vec4 iM;`;
  const VS = HEAD + INST + `uniform mat4 uVP;out vec3 vW,vN,vL,vQ;flat out vec3 vS;flat out vec4 vC,vM;
  void main(){vec4 p=vec4(aP,1.);vec3 w=vec3(dot(i0,p),dot(i1,p),dot(i2,p));vec3 a=vec3(i0.x,i1.x,i2.x),b=vec3(i0.y,i1.y,i2.y),c=vec3(i0.z,i1.z,i2.z);
  float A=max(dot(a,a),1e-9),B=max(dot(b,b),1e-9),C=max(dot(c,c),1e-9);vN=a*aN.x/A+b*aN.y/B+c*aN.z/C;vS=sqrt(vec3(A,B,C));vL=aP;vQ=aN;vW=w;vC=iC;vM=iM;gl_Position=uVP*vec4(w,1.);}`;
  const FS = HEAD + `in vec3 vW,vN,vL,vQ;flat in vec3 vS;flat in vec4 vC,vM;out vec4 o;
  uniform vec3 uCam,uSunD,uSunC,uAU,uAD,uAcc,uAcc2,uFog;uniform float uT,uShOn,uBeat;uniform int uNL,uMode,uRefOn;uniform vec4 uLP[10];uniform vec3 uLC[10];
  uniform sampler2DShadow uSh;uniform mat4 uSM;uniform sampler2D uRef,uNoi;uniform vec2 uRes;uniform vec4 uPul[6];
  float hx(vec2 p,out vec2 id){const vec2 s=vec2(1.,1.7320508);vec2 a=mod(p,s)-s*.5,b=mod(p-s*.5,s)-s*.5;vec2 g=dot(a,a)<dot(b,b)?a:b;id=p-g;vec2 k=abs(g);return .5-max(dot(k,s*.5),k.x);}
  float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  float ln(float d,float w){float f=fwidth(d);return 1.-smoothstep(w-f,w+f,abs(d));}
  float pul(vec2 p){float s=0.;for(int i=0;i<6;i++){float d=length(p-uPul[i].xy)-uPul[i].z;s+=uPul[i].w*exp(-abs(d)*(d>0.?2.4:.55));}return s;}
  void main(){
   int k=int(vM.x+.5);vec3 N=normalize(vN),V=uCam-vW;float dist=length(V);V/=dist;vec3 al=vC.rgb,em=vec3(0.);float gls=vM.y;
   if(uMode==2){ // aditivo
     float f=pow(1.-abs(dot(N,V)),2.);float a=k==4?(.08+f*1.3)*(.7+.3*sin(vW.y*9.-uT*6.)):1.;
     if(k==4){vec2 id;float e=hx(vW.xy*2.3+vW.z*1.7,id);a+=.35*(1.-smoothstep(0.,.07,e))*f;}
     o=vec4(vC.rgb*vC.a*a*(1.-vM.w)*(1.+vM.z*3.),0.);return;}
   if(vM.w>0.){float n=texture(uNoi,vW.xy*.31+vW.z*.17).r*.6+texture(uNoi,vW.zy*.9).g*.4;float d=n-(vM.w*1.15-.08);if(d<0.)discard;em+=vC.rgb*vC.a*.2+mix(uAcc2,vec3(1.,.35,.2),.6)*7.*smoothstep(.07,0.,d);}
   float ref=0.;
   if(k==1){ // bloque de arena
     vec3 A=abs(vQ);vec2 u,h;if(A.y>.5){u=vL.xz*vS.xz;h=vS.xz*.5;}else if(A.x>.5){u=vL.zy*vS.zy;h=vS.zy*.5;}else{u=vL.xy*vS.xy;h=vS.xy*.5;}
     vec2 q=h-abs(u);float e=min(q.x,q.y);vec2 pc=u/1.5+vec2(.5);vec2 pf=abs(fract(pc)-.5);float pn=max(pf.x,pf.y);float r=h1(floor(pc)+floor(vS.xy*7.));
     al*=.75+.4*r;al*=1.-.65*smoothstep(.475,.49,pn);gls=.35+.4*r;
     float tr=ln(e-.16,.035);float p2=pul(vW.xz);em+=uAcc*tr*(1.1+1.6*p2+.5*uBeat);
     if(A.y<.5){float sc=smoothstep(.985,1.,sin(vW.y*1.1-uT*1.3+r*2.));em+=uAcc2*sc*.35*step(.72,r);}
     al*=1.-.5*smoothstep(.3,.0,e);
   }else if(k==5){ // piso
     vec2 id;float e=hx(vW.xz*.5,id);float r=h1(id),rad=length(vW.xz);float far=smoothstep(60.,10.,dist);
     al=vec3(.030,.033,.042)*(.6+.8*r);gls=.72;N=normalize(N+vec3(h1(id+3.)-.5,0.,h1(id+9.)-.5)*.018);
     float L=1.-smoothstep(.012,.03+fwidth(e),e);float p2=pul(id*2.);
     em+=uAcc*L*(.10+p2*1.9)*far;em+=uAcc*p2*.10*r;
     float hot=smoothstep(.93,1.,r)*(.5+.5*sin(uT*1.4+r*400.));em+=uAcc2*hot*.09*step(.06,e);
     float rg=ln(rad-13.,.05)+ln(rad-13.4,.02)+ln(rad-25.,.05)+ln(rad-35.6,.12)*2.2;em+=uAcc2*rg*(.55+.7*uBeat);
     al*=1.-.5*L;ref=1.;
   }else if(k==6){ // monolitos lejanos con ventanas
     vec3 A=abs(vQ);vec2 u=A.x>.5?vL.zy*vS.zy:vL.xy*vS.xy;vec2 c=floor(u/vec2(1.3,2.));vec2 f=fract(u/vec2(1.3,2.));float r=h1(c+vS.xy);
     em+=(r>.86?1.:0.)*step(.25,f.x)*step(f.x,.75)*step(.3,f.y)*step(f.y,.6)*mix(uAcc,uAcc2,step(.95,r))*.8*step(A.y,.5);gls=.2;
   }
   em+=vC.rgb*vC.a;
   if(k==3){o=vec4(em*(1.+vM.z*2.),1.);return;}
   float nv=max(dot(N,V),0.);
   float sh=1.;if(uShOn>.5){vec4 s=uSM*vec4(vW+N*.06,1.);vec3 c=s.xyz*.5+.5;if(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.){vec2 t=vec2(1./1024.);sh=(texture(uSh,vec3(c.xy+t*vec2(-.6,-.6),c.z-.0017))+texture(uSh,vec3(c.xy+t*vec2(.7,-.5),c.z-.0017))+texture(uSh,vec3(c.xy+t*vec2(-.5,.7),c.z-.0017))+texture(uSh,vec3(c.xy+t*vec2(.6,.6),c.z-.0017)))*.25;}}
   float pw=exp2(3.+gls*7.);float sm=.25+gls*1.6;
   vec3 li=mix(uAD,uAU,N.y*.5+.5);vec3 sp=vec3(0.);
   float nl=max(dot(N,uSunD),0.)*sh;li+=uSunC*nl;sp+=uSunC*pow(max(dot(N,normalize(uSunD+V)),0.),pw)*nl*sm;
   for(int i=0;i<uNL;i++){vec3 L=uLP[i].xyz-vW;float d2=dot(L,L),r2=uLP[i].w*uLP[i].w;if(d2>r2)continue;float at=1.-d2/r2;at=at*at/(1.+d2*.12);L*=inversesqrt(d2+1e-4);float n=max(dot(N,L),0.);li+=uLC[i]*(n*.85+.15)*at;sp+=uLC[i]*pow(max(dot(N,normalize(L+V)),0.),pw)*n*at*sm;}
   vec3 c=al*li+sp*(.10+al*.5);
   if(k==2){float rim=pow(1.-nv,3.);c+=(vec3(.35,.5,.8)*.5+uSunC*.12)*rim*(.4+.6*N.y);}
   if(k!=5&&k!=6)c+=al*uAU*pow(1.-nv,4.)*2.;
   if(ref>0.&&uRefOn==1){vec2 u=gl_FragCoord.xy/uRes;float nz=texture(uNoi,vW.xz*.13).r;float b=.0025+.006*nz;vec3 rf=texture(uRef,u).rgb*.4+texture(uRef,u+vec2(b,b*2.)).rgb*.2+texture(uRef,u+vec2(-b,b*3.)).rgb*.2+texture(uRef,u+vec2(b*.5,-b*2.)).rgb*.2;
     float F=.10+.75*pow(1.-nv,3.5);c+=min(rf,vec3(6.))*F*(.55+.6*nz);}
   c+=em;c=mix(c,vec3(2.6),vM.z);
   float fg=1.-exp(-max(dist-18.,0.)*(k==6?.0035:.0065));c=mix(c,uFog,fg);
   o=vec4(c,1.);}`;
  const SHV = HEAD + INST + 'uniform mat4 uVP;out vec3 vW;flat out float vD;void main(){vec4 p=vec4(aP,1.);vW=vec3(dot(i0,p),dot(i1,p),dot(i2,p));vD=iM.w;gl_Position=uVP*vec4(vW,1.);}';
  const SHF = HEAD + 'in vec3 vW;flat in float vD;void main(){if(vD>.6)discard;}';
  const SEGV = HEAD + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;uniform mat4 uV,uPr;out vec2 vU;flat out vec4 vC;flat out float vT,vR;
  void main(){vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;vec3 A=(uV*vec4(a.xyz,1.)).xyz,B=(uV*vec4(b.xyz,1.)).xyz;float w=a.w;vec3 d=B-A;float l=length(d);vec3 p;
  if(l<1e-4){p=A+vec3(q*w,0.);vU=q;vR=0.;}else{d/=l;vec3 s=cross(d,normalize(A+B));float sl=length(s);s=sl>1e-3?s/sl:vec3(1.,0.,0.);p=mix(A,B,q.y*.5+.5)+d*q.y*w+s*q.x*w;vR=l/(2.*w);vU=vec2(q.x,q.y*(vR+1.));}
  vC=c;vT=b.w;if(b.w<.5||b.w>1.5)vC.a*=smoothstep(.35,2.4,-A.z);gl_Position=uPr*vec4(p,1.);}`;
  const SEGF = HEAD + `in vec2 vU;flat in vec4 vC;flat in float vT,vR;out vec4 o;uniform float uT;
  void main(){float y=max(abs(vU.y)-vR,0.);float d=length(vec2(vU.x,y));if(d>1.)discard;float f=1.-d;int t=int(vT+.5);
  if(t==0){f=f*f;o=vec4(vC.rgb*f*vC.a+vec3(1.)*pow(f,5.)*vC.a*.6*dot(vC.rgb,vec3(.33)),0.);}
  else if(t==1){float c=smoothstep(.72,.86,f);o=vec4((vC.rgb*(f*f*.7+c*1.2)+vec3(1.)*c*.9)*vC.a,0.);}
  else if(t==2){f=smoothstep(0.,.7,f)*vC.a;o=vec4(vC.rgb*f,f);}
  else{float r=smoothstep(.62,.8,d)*smoothstep(1.,.88,d);o=vec4(vC.rgb*r*vC.a,0.);}}`;
  const SKYF = HEAD + `in vec2 vU;out vec4 o;uniform mat3 uIV;uniform vec2 uTan;uniform sampler2D uHA,uHB,uStar,uNoi;uniform vec3 uHF,uHR,uHU,uDisk,uNeb;uniform float uT,uEv;
  vec3 st(vec3 d){vec2 u=vec2(atan(d.z,d.x)/6.2831853+.5,acos(clamp(d.y,-1.,1.))/3.14159265);vec4 s=textureLod(uStar,u,0.);return s.rgb*s.rgb*uNeb*1.1+vec3(1.,.95,.9)*s.a*s.a*2.2;}
  vec4 disk(vec2 p){float r=length(p);float m=smoothstep(2.55,3.3,r)*smoothstep(8.6,4.6,r);if(m<=0.)return vec4(0.);float a=atan(p.y,p.x)/6.2831853;float w=.9*pow(r,-1.5);float n=0.;
   for(int i=0;i<2;i++){float ph=fract(uT/40.+float(i)*.5);float an=a+w*(ph-.5)*40.*.30;float k=1.-abs(ph*2.-1.);n+=k*(textureLod(uNoi,vec2(an*2.,r*.21+float(i)*.37),0.).r*.65+textureLod(uNoi,vec2(an*5.,r*.75),0.).g*.45);}
   n=pow(n,1.7);float dop=pow(1.+.52*p.x/r,3.);float hot=smoothstep(7.,2.6,r);vec3 c=mix(uDisk*vec3(1.,.55,.4),mix(uDisk,vec3(1.,.93,.86),.6),hot);return vec4(c*n*dop*(.5+2.6*hot*hot)*uEv,clamp(m*(.35+n*1.4),0.,1.))*vec4(vec3(m),1.);}
  void main(){vec3 d=normalize(uIV*vec3((vU*2.-1.)*uTan,-1.));vec3 c;float f=dot(d,uHF);bool in_=false;vec2 h=vec2(9.);if(f>0.){h=vec2(dot(d,uHR),dot(d,uHU))/f/.9;in_=max(abs(h.x),abs(h.y))<1.;}
   if(in_){vec4 a=texture(uHA,h*.5+.5),b=texture(uHB,h*.5+.5);float ed=smoothstep(1.,.75,max(abs(h.x),abs(h.y)));vec3 dd=normalize(mix(d,b.xyz+1e-4,ed));c=st(dd)*(1.-b.w);vec4 k2=disk(a.zw),k1=disk(a.xy);c=c*(1.-k2.a)+k2.rgb;c=c*(1.-k1.a)+k1.rgb;float r=length(h);c+=uDisk*.07*exp(-max(r-.2,0.)*3.6)*ed*uEv*(1.-b.w);}
   else c=st(d);
   c*=smoothstep(-.9,.05,d.y)*.9+.1;o=vec4(c,1.);}`;
  /* geodésicas de luz alrededor del agujero negro, calculadas una sola vez */
  const HOLEF = HEAD + `in vec2 vU;layout(location=0)out vec4 oA;layout(location=1)out vec4 oB;uniform vec3 uHF,uHR,uHU;
  void main(){vec2 h=(vU*2.-1.)*.9;vec3 v=normalize(vec3(h,-1.));vec3 p=vec3(0.,0.,15.);float ti=.17,ro=-.22;vec3 n=normalize(vec3(sin(ro),cos(ro),ti));vec3 e1=normalize(cross(n,vec3(0.,0.,1.))),e2=cross(n,e1);
   vec3 L=cross(p,v);float h2=dot(L,L);vec4 a=vec4(0.);int c=0;float cap=0.;float s0=dot(p,n);
   for(int i=0;i<420;i++){float r=length(p);if(r<1.02){cap=1.;break;}if(r>24.&&dot(p,v)>0.)break;float dt=clamp(r*.045,.03,.6);vec3 q=p;v+=-1.5*h2*p/pow(r,5.)*dt;p+=v*dt;float s=dot(p,n);if(s*s0<0.){vec3 x=mix(q,p,s0/(s0-s));if(c==0)a.xy=vec2(dot(x,e1),dot(x,e2));else if(c==1)a.zw=vec2(dot(x,e1),dot(x,e2));c++;}s0=s;}
   v=normalize(v);oA=a;oB=vec4(uHR*v.x+uHU*v.y-uHF*v.z,cap);}`;
  const STARF = HEAD + `in vec2 vU;out vec4 o;uniform sampler2D uNoi;
  float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
  void main(){float t=vU.y*3.14159265,p=(vU.x-.5)*6.2831853;vec3 d=vec3(sin(t)*cos(p),cos(t),sin(t)*sin(p));
   vec3 w=vec3(fb(d*2.+3.),fb(d*2.+11.),fb(d*2.+19.));float a=fb(d*2.4+w*2.2),b=fb(d*3.1-w*1.7+30.);float ba=exp(-pow(dot(d,normalize(vec3(.3,.8,.35))),2.)*7.);
   vec3 c=vec3(.10,.13,.26)*pow(a,2.)*2.4+vec3(.42,.16,.34)*pow(b,3.)*2.6*ba+vec3(.16,.32,.42)*pow(a*b,2.)*7.*ba;c*=.35+.9*smoothstep(.35,.7,a);
   float s=0.;for(int k=0;k<3;k++){vec3 q=d*(60.+float(k)*70.);vec3 i=floor(q);float r=h3(i+float(k)*31.);if(r>.965){vec3 o_=vec3(h3(i+5.),h3(i+9.),h3(i+13.))*.6+.2;float l=length(q-i-o_);s+=smoothstep(.22,.0,l)*pow(h3(i+2.),3.)*1.3;}}
   o=vec4(sqrt(clamp(c,0.,1.)),sqrt(clamp(s,0.,1.)));}`;
  const DOWN = HEAD + `in vec2 vU;out vec4 o;uniform sampler2D uA;uniform vec2 uPx;uniform float uTh;void main(){vec3 c=texture(uA,vU+uPx*vec2(-1,-1)).rgb+texture(uA,vU+uPx*vec2(1,-1)).rgb+texture(uA,vU+uPx*vec2(-1,1)).rgb+texture(uA,vU+uPx*vec2(1,1)).rgb;c*=.25;if(uTh>0.){c=min(c,vec3(14.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(uTh*.6,uTh*2.,l);}o=vec4(c,1.);}`;
  const UP = HEAD + `in vec2 vU;out vec4 o;uniform sampler2D uA;uniform vec2 uPx;uniform float uK;void main(){vec3 c=texture(uA,vU).rgb*4.;c+=(texture(uA,vU+uPx*vec2(1,0)).rgb+texture(uA,vU-uPx*vec2(1,0)).rgb+texture(uA,vU+uPx*vec2(0,1)).rgb+texture(uA,vU-uPx*vec2(0,1)).rgb)*2.;c+=texture(uA,vU+uPx).rgb+texture(uA,vU-uPx).rgb+texture(uA,vU+uPx*vec2(1,-1)).rgb+texture(uA,vU+uPx*vec2(-1,1)).rgb;o=vec4(c/16.*uK,1.);}`;
  const COMP = HEAD + `in vec2 vU;out vec4 o;uniform sampler2D uA,uB;uniform float uBl,uT,uHurt,uLow,uChr,uOv,uFl,uFade,uExp;
  vec3 ac(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 q=vU-.5;float r=dot(q,q);vec2 k=q*(r*.9+.12)*(uChr*.05+.0018);vec3 c=vec3(texture(uA,vU-k).r,texture(uA,vU).g,texture(uA,vU+k).b);if(uChr>.05){vec3 b=vec3(0.);for(int i=1;i<5;i++)b+=texture(uA,vU-q*uChr*.05*float(i)).rgb;c=mix(c,b*.25,.5*min(uChr,1.)*smoothstep(.02,.2,r));}
   c+=texture(uB,vU).rgb*uBl;c*=uExp;
   if(uOv>0.){float l=dot(c,vec3(.3,.6,.1));c=mix(c,mix(vec3(l),c,.45)*vec3(.72,.95,1.35),uOv);c+=vec3(.1,.35,.6)*uOv*smoothstep(.12,.5,r);}
   c=ac(c);c*=1.-r*.75;float e=smoothstep(.08,.5,r);c=mix(c,vec3(.8,.03,.05),e*clamp(uHurt+uLow*(.45+.25*sin(uT*5.)),0.,.85));
   c+=uFl;c=mix(c,vec3(.01,.01,.016),uFade);c=pow(c,vec3(1./2.2));
   c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;o=vec4(c,dot(c,vec3(.299,.587,.114)));}`;
  const FXAA = HEAD + `in vec2 vU;out vec4 o;uniform sampler2D uA;uniform vec2 uPx;void main(){vec4 m=texture(uA,vU);float a=texture(uA,vU+uPx*vec2(-1,-1)).a,b=texture(uA,vU+uPx*vec2(1,-1)).a,c=texture(uA,vU+uPx*vec2(-1,1)).a,d=texture(uA,vU+uPx*vec2(1,1)).a;float mn=min(m.a,min(min(a,b),min(c,d))),mx=max(m.a,max(max(a,b),max(c,d)));if(mx-mn<max(.035,mx*.11)){o=vec4(m.rgb,1.);return;}
   vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float rd=max((a+b+c+d)*.03,.0078);g=clamp(g/(min(abs(g.x),abs(g.y))+rd),-8.,8.)*uPx;vec4 A=.5*(texture(uA,vU+g*(1./3.-.5))+texture(uA,vU+g*(2./3.-.5)));vec4 B=A*.5+.25*(texture(uA,vU-g*.5)+texture(uA,vU+g*.5));o=vec4((B.a<mn||B.a>mx)?A.rgb:B.rgb,1.);}`;

  function prog(name, vs, fs) {
    const mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(h)); return h; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, a.name); }
    P[name] = { p, u };
  }
  function tex(w, h, ifmt, fmt, type, filt, wrap, data) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt === gl.NEAREST ? filt : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
  }
  function target(w, h, hdr, depth) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0);
    const t = { w, h, fb: gl.createFramebuffer() }; t.t = hdr ? tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE) : tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0);
    if (depth) { t.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, t.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.d); }
    return t;
  }
  const kill = t => { if (!t) return; gl.deleteTexture(t.t); gl.deleteFramebuffer(t.fb); if (t.d) gl.deleteRenderbuffer(t.d); };
  const bind = (i, t, u) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, i); };
  const full = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  function resize(force) {
    const w = Math.round(Math.max(320, innerWidth) * px), h = Math.round(Math.max(200, innerHeight) * px), sw = Math.round(w * scale), sh = Math.round(h * scale);
    if (!force && cv.width === w && cv.height === h && W === sw && H === sh) return;
    cv.width = w; cv.height = h; W = sw; H = sh;
    kill(T.main); kill(T.ref); kill(T.ldr); (T.bl || []).forEach(kill);
    T.main = target(W, H, true, true); T.ref = target(W * .42, H * .42, true, true); T.ldr = target(W, H, false, false);
    T.bl = []; let a = W, b = H; for (let i = 0; i < 5; i++) { a = Math.max(4, a >> 1); b = Math.max(4, b >> 1); T.bl.push(target(a, b, true, false)); }
  }
  function noiseTex() {
    const n = 256, d = new Uint8Array(n * n * 4), rg = makeRng(77);
    for (let c = 0; c < 4; c++) {
      const acc = new Float32Array(n * n); let amp = 1, tot = 0;
      for (let f = 4 << (c & 1); f <= 128; f *= 2) { const g = new Float32Array(f * f).map(() => rg()); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * f, v = y / n * f, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const i1 = (i + 1) % f, j1 = (j + 1) % f; acc[y * n + x] += amp * lerp(lerp(g[j * f + i], g[j * f + i1], a), lerp(g[j1 * f + i], g[j1 * f + i1], a), b); } tot += amp; amp *= .55; }
      let mn = 9, mx = -9; for (const v of acc) { if (v < mn) mn = v; if (v > mx) mx = v; } for (let i = 0; i < n * n; i++) d[i * 4 + c] = (acc[i] - mn) / (mx - mn) * 255;
    }
    const t = tex(n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT, d); gl.generateMipmap(gl.TEXTURE_2D); return t;
  }
  let HR, HU;
  function bake() {
    const F = HOLE; HR = [-F[2], 0, F[0]]; let l = Math.hypot(...HR); HR = HR.map(x => x / l); HU = [HR[1] * F[2] - HR[2] * F[1], HR[2] * F[0] - HR[0] * F[2], HR[0] * F[1] - HR[1] * F[0]];
    const n = 1024; T.hA = tex(n, n, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE); T.hB = tex(n, n, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.hA, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, T.hB, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.useProgram(P.hole.p); gl.uniform3fv(P.hole.u.uHF, F); gl.uniform3fv(P.hole.u.uHR, HR); gl.uniform3fv(P.hole.u.uHU, HU);
    gl.viewport(0, 0, n, n); gl.enable(gl.SCISSOR_TEST); for (let i = 0; i < 16; i++) { gl.scissor(0, i * n / 16, n, n / 16); full(); gl.flush(); } gl.disable(gl.SCISSOR_TEST);
    gl.deleteFramebuffer(fb); const s = target(2048, 1024, false, false); gl.viewport(0, 0, 2048, 1024); gl.useProgram(P.star.p); full(); T.star = s.t;
  }

  function init(canvas) {
    cv = canvas; gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('Este navegador no tiene WebGL2 activo.');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('La tarjeta gráfica no admite color HDR.');
    prog('main', VS, FS); prog('shadow', SHV, SHF); prog('seg', SEGV, SEGF); prog('sky', FSV, SKYF); prog('hole', FSV, HOLEF); prog('star', FSV, STARF); prog('down', FSV, DOWN); prog('up', FSV, UP); prog('comp', FSV, COMP); prog('fxaa', FSV, FXAA);
    addMesh('box', boxV()); addMesh('ball', icoV(2)); addMesh('gem', icoV(0, true)); addMesh('octa', octaV()); addMesh('cyl', prismV(14, 1, true)); addMesh('cone', prismV(14, 0, true)); addMesh('hex', prismV(6, 1, false)); addMesh('taper', prismV(4, .55, false, .5)); addMesh('oct', prismV(8, 1, false, .5)); addMesh('spike', prismV(4, 0, false)); addMesh('torus', torusV(28, 8, .06)); addMesh('fat', torusV(20, 8, .13)); addMesh('ring', ringV(56, .86)); addMesh('disc', discV(64));
    instBuf = gl.createBuffer(); emptyVao = gl.createVertexArray(); segBuf = gl.createBuffer(); segVao = gl.createVertexArray(); gl.bindVertexArray(segVao); gl.bindBuffer(gl.ARRAY_BUFFER, segBuf);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    T.noi = noiseTex(); bake();
    T.sh = { w: 1024, h: 1024, fb: gl.createFramebuffer() }; T.sh.t = tex(1024, 1024, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.sh.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, T.sh.t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    /* matriz de sombra */
    const y = yawTo(-SUN[0], -SUN[2]), p = Math.asin(-SUN[1]); T.sm = M4.mul(M4.ortho(44, 44, 1, 130), M4.viewOf(FR.make(null, SUN[0] * 60, SUN[1] * 60, SUN[2] * 60, p, y, 0)));
    resize(true);
  }

  /* ---------- órdenes de dibujo ---------- */
  function put(m, F, x, y, z, sx, sy, sz, c, em, rx, ry, rz) {
    const b = m.b[layer]; if (b.n >= b.cap) { const nd = new Float32Array(b.cap * 2 * FL); nd.set(b.d); b.d = nd; b.cap *= 2; }
    const d = b.d, o = b.n++ * FL; let a0 = 1, a1 = 0, a2 = 0, b0 = 0, b1 = 1, b2 = 0, c0 = 0, c1 = 0, c2 = 1;
    if (rx || ry || rz) { const X = rx || 0, Y = ry || 0, Z = rz || 0, cy = Math.cos(Y), sy_ = Math.sin(Y), cx = Math.cos(X), sx_ = Math.sin(X), cz = Math.cos(Z), sz_ = Math.sin(Z); a0 = cy * cz + sy_ * sx_ * sz_; a1 = -cy * sz_ + sy_ * sx_ * cz; a2 = sy_ * cx; b0 = cx * sz_; b1 = cx * cz; b2 = -sx_; c0 = -sy_ * cz + cy * sx_ * sz_; c1 = sy_ * sz_ + cy * sx_ * cz; c2 = cy * cx; }
    for (let r = 0; r < 12; r += 4) { const p = F[r], q_ = F[r + 1], w = F[r + 2]; d[o + r] = (p * a0 + q_ * b0 + w * c0) * sx; d[o + r + 1] = (p * a1 + q_ * b1 + w * c1) * sy; d[o + r + 2] = (p * a2 + q_ * b2 + w * c2) * sz; d[o + r + 3] = p * x + q_ * y + w * z + F[r + 3]; }
    d[o + 12] = c[0]; d[o + 13] = c[1]; d[o + 14] = c[2]; d[o + 15] = em || 0; d[o + 16] = kind; d[o + 17] = gloss; d[o + 18] = flash; d[o + 19] = diss;
    if (capture) capture.push(m, d.slice(o, o + FL));
  }
  function raw(m, a) { const b = m.b[layer]; const n = a.length / FL; while (b.n + n > b.cap) { const nd = new Float32Array(b.cap * 2 * FL); nd.set(b.d); b.d = nd; b.cap *= 2; } b.d.set(a, b.n * FL); b.n += n; }
  function sg(x, y, z, X, Y, Z, w, t, r, g, b, a) { if (seg.n >= seg.cap) return; const d = seg.d, o = seg.n++ * ML; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; d[o + 4] = X; d[o + 5] = Y; d[o + 6] = Z; d[o + 7] = t; d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = a; }
  function begin() { FR.reset(); for (const m of meshes) for (const b of m.b) b.n = 0; seg.n = 0; lights.length = 0; layer = 0; kind = 0; gloss = .4; flash = diss = 0; }

  function drawLayer(l) {
    for (const m of meshes) { const b = m.b[l]; if (!b.n) continue; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); for (let i = 0; i < 5; i++) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, FL * 4, b.off + i * 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, b.n); }
  }
  function sky(view, tx, ty, t, ev) {
    const s = P.sky; gl.useProgram(s.p); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix3fv(s.u.uIV, false, [view[0], view[4], view[8], view[1], view[5], view[9], view[2], view[6], view[10]]);
    gl.uniform2f(s.u.uTan, tx, ty); bind(0, T.hA, s.u.uHA); bind(1, T.hB, s.u.uHB); bind(2, T.star, s.u.uStar); bind(3, T.noi, s.u.uNoi);
    gl.uniform3fv(s.u.uHF, HOLE); gl.uniform3fv(s.u.uHR, HR); gl.uniform3fv(s.u.uHU, HU); gl.uniform3fv(s.u.uDisk, theme.disk); gl.uniform3fv(s.u.uNeb, theme.neb); gl.uniform1f(s.u.uT, t); gl.uniform1f(s.u.uEv, ev);
    full(); gl.enable(gl.CULL_FACE); gl.depthMask(true);
  }
  function segs(view, pr, t) { if (!seg.n) return; gl.useProgram(P.seg.p); gl.uniformMatrix4fv(P.seg.u.uV, false, view); gl.uniformMatrix4fv(P.seg.u.uPr, false, pr); gl.bindVertexArray(segVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, seg.n); }
  const lp = new Float32Array(40), lc = new Float32Array(30), pu = new Float32Array(24);

  function render(cam, t, beat = 0) {
    resize();
    const F = FR.make(null, cam.x, cam.y, cam.z, cam.pitch, cam.yaw, cam.roll || 0), view = M4.viewOf(F), asp = W / H, fy = cam.fov, pr = M4.persp(fy, asp, .06, 420), VP = M4.mul(pr, view), ty = Math.tan(fy / 2), tx = ty * asp;
    let n = 0; for (const m of meshes) for (const b of m.b) { b.off = n * FL * 4; n += b.n; }
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferData(gl.ARRAY_BUFFER, Math.max(1, n) * FL * 4, gl.DYNAMIC_DRAW); for (const m of meshes) for (const b of m.b) if (b.n) gl.bufferSubData(gl.ARRAY_BUFFER, b.off, b.d, 0, b.n * FL);
    if (seg.n) { gl.bindBuffer(gl.ARRAY_BUFFER, segBuf); gl.bufferData(gl.ARRAY_BUFFER, seg.d.subarray(0, seg.n * ML), gl.DYNAMIC_DRAW); }
    for (const l of lights) l.k = (l.r + l.g + l.b) * l.R / (6 + Math.hypot(l.x - cam.x, l.y - cam.y, l.z - cam.z)); lights.sort((a, b) => b.k - a.k); const nl = Math.min(10, lights.length);
    for (let i = 0; i < nl; i++) { const l = lights[i]; lp[i * 4] = l.x; lp[i * 4 + 1] = l.y; lp[i * 4 + 2] = l.z; lp[i * 4 + 3] = l.R; lc[i * 3] = l.r; lc[i * 3 + 1] = l.g; lc[i * 3 + 2] = l.b; }
    pu.fill(0); for (let i = 0; i < Math.min(6, pulses.length); i++) { const p = pulses[pulses.length - 1 - i]; pu[i * 4] = p.x; pu[i * 4 + 1] = p.z; pu[i * 4 + 2] = p.r; pu[i * 4 + 3] = p.s; }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    if (q.shadows) { gl.bindFramebuffer(gl.FRAMEBUFFER, T.sh.fb); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(P.shadow.p); gl.uniformMatrix4fv(P.shadow.u.uVP, false, T.sm); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); drawLayer(0); gl.disable(gl.POLYGON_OFFSET_FILL); }
    const s = P.main, setup = (vp, mode, shadow, w, h) => {
      gl.useProgram(s.p); const u = s.u; gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3f(u.uCam, cam.x, mode === 1 ? -cam.y : cam.y, cam.z); gl.uniform3fv(u.uSunD, SUN); gl.uniform3fv(u.uSunC, theme.sun); gl.uniform3fv(u.uAU, theme.ambU); gl.uniform3fv(u.uAD, theme.ambD); gl.uniform3fv(u.uAcc, theme.acc); gl.uniform3fv(u.uAcc2, theme.acc2); gl.uniform3fv(u.uFog, theme.fog);
      gl.uniform1f(u.uT, t); gl.uniform1f(u.uShOn, shadow ? 1 : 0); gl.uniform1f(u.uBeat, beat); gl.uniform1i(u.uNL, mode === 1 ? Math.min(4, nl) : nl); gl.uniform4fv(u.uLP, lp); gl.uniform3fv(u.uLC, lc); gl.uniform4fv(u.uPul, pu); gl.uniform1i(u.uMode, mode); gl.uniform1i(u.uRefOn, q.reflect && mode === 0 ? 1 : 0); gl.uniform2f(u.uRes, w, h); gl.uniformMatrix4fv(u.uSM, false, T.sm);
      bind(0, T.sh.t, u.uSh); bind(1, w === T.ref.w ? T.noi : T.ref.t, u.uRef); bind(2, T.noi, u.uNoi);
    };
    const add = on => { if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); } else { gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE); } };
    const ev = 1 + (theme.pulse || 0);
    if (q.reflect) {
      const mv = M4.mirrorY(view), mvp = M4.mul(pr, mv); gl.bindFramebuffer(gl.FRAMEBUFFER, T.ref.fb); gl.viewport(0, 0, T.ref.w, T.ref.h); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.frontFace(gl.CW); gl.enable(gl.CULL_FACE); setup(mvp, 1, false, T.ref.w, T.ref.h); drawLayer(0); gl.frontFace(gl.CCW); sky(mv, tx, ty, t, ev); setup(mvp, 2, false, T.ref.w, T.ref.h); add(true); drawLayer(1); segs(mv, pr, t); add(false);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.main.fb); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT);
    setup(VP, 0, q.shadows, W, H); drawLayer(0); drawLayer(4); sky(view, tx, ty, t, ev);
    setup(VP, 2, false, W, H); add(true); drawLayer(1); segs(view, pr, t); add(false);
    if (cam.gunFov) { gl.clear(gl.DEPTH_BUFFER_BIT); const gp = M4.mul(M4.persp(cam.gunFov, asp, .02, 20), view); setup(gp, 0, q.shadows, W, H); drawLayer(2); setup(gp, 2, false, W, H); add(true); drawLayer(3); add(false); }
    /* brillo y acabado */
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); let src = T.main; const B = T.bl;
    if (q.bloom) {
      gl.useProgram(P.down.p); for (let i = 0; i < B.length; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, B[i].fb); gl.viewport(0, 0, B[i].w, B[i].h); bind(0, src.t, P.down.u.uA); gl.uniform2f(P.down.u.uPx, .5 / B[i].w, .5 / B[i].h); gl.uniform1f(P.down.u.uTh, i ? 0 : 1.05); full(); src = B[i]; }
      gl.useProgram(P.up.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 2; i >= 0; i--) { gl.bindFramebuffer(gl.FRAMEBUFFER, B[i].fb); gl.viewport(0, 0, B[i].w, B[i].h); bind(0, B[i + 1].t, P.up.u.uA); gl.uniform2f(P.up.u.uPx, 1 / B[i + 1].w, 1 / B[i + 1].h); gl.uniform1f(P.up.u.uK, .85); full(); } gl.disable(gl.BLEND);
    }
    const c = P.comp; gl.bindFramebuffer(gl.FRAMEBUFFER, T.ldr.fb); gl.viewport(0, 0, W, H); gl.useProgram(c.p); bind(0, T.main.t, c.u.uA); bind(1, B[0].t, c.u.uB); gl.uniform1f(c.u.uBl, q.bloom ? .16 : 0); gl.uniform1f(c.u.uT, t); gl.uniform1f(c.u.uHurt, post.hurt); gl.uniform1f(c.u.uLow, post.low); gl.uniform1f(c.u.uChr, post.chroma); gl.uniform1f(c.u.uOv, post.over); gl.uniform1f(c.u.uFl, post.flash); gl.uniform1f(c.u.uFade, post.fade); gl.uniform1f(c.u.uExp, post.exp); full();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(P.fxaa.p); bind(0, T.ldr.t, P.fxaa.u.uA); gl.uniform2f(P.fxaa.u.uPx, 1 / W, 1 / H); full();
    R.VP = VP;
  }
  return {
    init, begin, put, raw, seg: sg, render, mesh, theme, post, q, pulses, SUN, HOLE,
    light(x, y, z, Rr, r, g, b) { lights.push({ x, y, z, R: Rr, r, g, b, k: 0 }); },
    layer(l) { layer = l; }, mat(k, g = .4) { kind = k; gloss = g; }, fx(f = 0, d = 0) { flash = f; diss = d; },
    capture(a) { capture = a; },
    get px() { return px; }, set px(v) { px = v; }, get scale() { return scale; }, set scale(s) { scale = s; },
    get gl() { return gl; },
    pulse(x, z, s = 1, sp = 16) { pulses.push({ x, z, r: 0, s, sp }); if (pulses.length > 6) pulses.shift(); },
    tick(dt) { for (let i = pulses.length - 1; i >= 0; i--) { const p = pulses[i]; p.r += p.sp * dt; p.s *= Math.exp(-dt * 1.9); if (p.s < .02) pulses.splice(i, 1); } },
    project(x, y, z) { const m = R.VP; if (!m) return null; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return { x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * cv.width / px, y: (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * cv.height / px, w }; }
  };
})();
