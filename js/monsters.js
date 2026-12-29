'use strict';
/* ---------- monsters ---------- */
const eyes=(g,x,y,z,s=.09,c=0xffffff)=>{for(const q of[-x,x])mesh(ico(s,1),glow(c),q,y,z,g)};

/* Every ordinary monster is a handful of merged, vertex-coloured parts. Geometry and materials are built
   once per kind and shared by every monster of that kind, so they are never disposed (see removeMob). */
const mobLit=M(0xffffff,{vertexColors:true}),mobFlash=M(0xffffff,{vertexColors:true,emissive:0x7a4a40}),mobCold=M(0x9fdcff,{vertexColors:true,emissive:0x16405c}),
 mobLight=glow(0xffffff,{vertexColors:true}),mobJelly=M(0xffffff,{vertexColors:true,transparent:true,opacity:.68});

/* one coloured piece: geometry, colour, position, rotation, scale */
const mobBit=(g,c,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>{g=g.index?g.toNonIndexed():g;
 g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz)));return{g,c}};
/* a tapering limb through a list of points: tusks, legs, ribs, chains, kelp */
const mobTube=(pts,r0,r1,c,n=5)=>{const out=[],up=new T.Vector3(0,1,0),k=pts.length-1;for(let i=0;i<k;i++){const a=new T.Vector3(...pts[i]),d=new T.Vector3(...pts[i+1]).sub(a),l=d.length(),g=cyl(lerp(r0,r1,(i+1)/k),lerp(r0,r1,i/k),l*1.04,n);
 g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up,d.clone().normalize())));g.translate(a.x+d.x/2,a.y+d.y/2,a.z+d.z/2);out.push(mobBit(g,c))}return out};
/* a turned shape from [radius,height] pairs */
const mobLathe=(p,n)=>new T.LatheGeometry(p.map(q=>new T.Vector2(q[0],q[1])),n);
/* a flat cut-out with some thickness, for hats, blades and sails */
const mobCut=(p,d)=>{const g=new T.ExtrudeGeometry(new T.Shape(p.map(q=>new T.Vector2(q[0],q[1]))),{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);return g};
/* merge pieces, baking in a little shade towards the feet and a little variety per face */
const mobMerge=(bits,lit=true)=>{bits=bits.flat(9);const n=bits.reduce((s,b)=>s+b.g.attributes.position.count,0),p=new Float32Array(n*3),q=new Float32Array(n*3),c=new T.Color();let o=0,lo=1e9,hi=-1e9;
 for(const b of bits){const a=b.g.attributes.position.array;p.set(a,o*3);c.set(b.c);for(let i=0;i<a.length/3;i++)q.set([c.r,c.g,c.b],(o+i)*3);o+=a.length/3;b.g.dispose()}
 if(lit){for(let i=1;i<n*3;i+=3){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i])}for(let i=0;i<n;i++){const f=lerp(.74,1.1,(p[i*3+1]-lo)/(hi-lo||1))*(.94+seed(floor(i/3),7)*.12);for(let k=0;k<3;k++)q[i*3+k]*=f}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(q,3));g.computeVertexNormals();return g};

/* build a kind's parts from {name:{bits,at,on,mat}}: `at` is the pivot, `on` the parent part, `mat` lit|light|jelly */
const mobParts={};
const mobRig=(g,k,plan,size=1)=>{const defs=mobParts[k]||(mobParts[k]=Object.entries(plan()).map(([n,d])=>({n,at:(d.at||[0,0,0]).map(v=>v*size),on:d.on,mat:d.mat||'lit',geo:mobMerge(d.bits,d.mat!='light').scale(size,size,size)}))),r={};
 for(const d of defs){const o=new T.Mesh(d.geo,d.mat=='light'?mobLight:d.mat=='jelly'?mobJelly:mobLit);o.position.set(...d.at);o.castShadow=d.mat!='light';(d.on?r[d.on]:g).add(o);r[d.n]=o}
 /* the parts are never drawn themselves: one skin per material draws them all */
 const all=Object.values(r);g.userData.rig=r;g.userData.skins=['lit','jelly','light'].map(m=>{const own=defs.map((d,i)=>d.mat==m?all[i]:null).filter(Boolean);if(!own.length)return null;
  const s=qFuse(g,own,defs[m]);if(!defs[m]){defs[m]=s.geometry;s.geometry.boundingSphere=mobBounds(defs)}return s}).filter(Boolean);return r};
/* a sphere round the whole monster with room for swinging limbs */
const mobBounds=defs=>{const b=new T.Box3(),q=new T.Box3(),off=new T.Vector3();for(const d of defs){d.geo.computeBoundingBox();off.set(...d.at);const p=d.on&&defs.find(o=>o.n==d.on);if(p)off.add(new T.Vector3(...p.at));b.union(q.copy(d.geo.boundingBox).translate(off))}const s=b.getBoundingSphere(new T.Sphere());s.radius*=1.3;return s};
/* Limbs, blinks and hit colours. Runs just before a monster is drawn, so unseen monsters cost nothing.
   Time comes from e.ph, which js/mobai.js already slows and freezes. */
const mobAnimate=(e,r,m)=>{const d=Math.max(0,e.ph-m.ph),go=d>0?clamp(hypot(e.x-m.x,e.z-m.z)/d*4,0,1):m.go;m.ph=e.ph;m.x=e.x;m.z=e.z;m.go+=(go-m.go)*Math.min(1,d*1.5);
 const w=e.st=='wind'?clamp(1-e.t/e.wt,0,1):0;if(m.st=='wind'&&e.st!='wind')m.hit=1;m.st=e.st;m.hit=Math.max(0,m.hit-d*.9);
 const mat=e.ice>0?mobCold:e.hit>0&&!calm?mobFlash:mobLit;if(mat!=m.mat){m.mat=mat;m.lit.material=qSkinMat(mat)}
 if(r.eyes)r.eyes.scale.set(1+w*.2,(e.ph+m.seed)%13<.55&&!w?.12:1+w*.3,1);
 e.K.anim(r,e.ph,m.go,w,m.hit,e)};

/* `bar` is how high the health bar floats, for kinds taller than usual */
const PALE=0xfff1d6,INK=0x10202a;
const KIND={
 /* a greedy jelly that has already eaten part of your ship */
 gloop:{n:'Gloop',hp:1,sp:3.1,dmg:1,r:.75,range:1.7,wind:.55,make(g){mobRig(g,'gloop',()=>{
   const body=mobLathe([[0,0],[.86,0],[.98,.16],[.86,.46],[.7,.78],[.46,1.08],[.24,1.34],[.1,1.6],[0,1.74]],9),p=body.attributes.position;
   for(let i=0;i<p.count;i++){const q=Math.max(0,p.getY(i)-.95);p.setZ(i,p.getZ(i)-q*q*1.1);p.setX(i,p.getX(i)+q*q*.5);p.setY(i,p.getY(i)-q*q*.45)}
   return{
   solid:{bits:[
     mobBit(ico(.3,1),0x0d3b40,0,.42,.72,.15,0,0,1.25,.62,.55),mobBit(ico(.16),0xff7d8a,.05,.3,.86,0,0,0,1.2,.5,.8),
     mobBit(cone(.06,.15,4),PALE,-.17,.52,.88,PI),mobBit(cone(.05,.12,4),PALE,.2,.5,.87,PI),
     mobBit(cyl(.15,.17,.42,6),0x2c5a34,-.3,.55,-.2,.3,0,.9),mobBit(cyl(.05,.1,.24,6),0x2c5a34,-.02,.74,-.29,.3,0,-.9+PI),
     mobBit(ico(.13),0xffc94d,.36,.36,-.1,0,0,0,1,.4,1),
     mobTube([[.1,1,-.05],[.3,.72,-.2],[.42,.5,-.35]],.035,.03,PALE,4),[.25,.5,.75].map(t=>mobBit(box(.26,.03,.03),PALE,.12+t*.3,1-t*.5,-.05-t*.3,0,0,.7))]},
   jelly:{mat:'jelly',bits:[mobBit(body,0x4fd9b4),[0,1,2,3,4,5,6].map(i=>mobBit(ico(.2+seed(i,4)*.12),0x38b99c,sin(i*.9+.5)*.88,.12,cos(i*.9+.5)*.88,0,i,0,1,.6,1)),mobBit(ico(.13),0xc8fff0,-.42,1,.42,0,0,0,1,1.5,.5)]},
   eyes:{mat:'light',at:[0,.95,.5],bits:[mobBit(ico(.23,1),0xffffff,-.25,.02,0),mobBit(ico(.16,1),0xffffff,.24,-.03,.06),mobBit(ico(.11,1),INK,-.21,0,.17),mobBit(ico(.08,1),INK,.23,-.05,.17),mobBit(ico(.035),0xffffff,-.24,.06,.27)]}}})},
  anim(r,t,go,w,hit){r.eyes.position.y=.95-w*.1+sin(t*.8)*.02;r.eyes.position.z=.5+hit*.1;r.solid.rotation.y=sin(t*.35)*.07}},

 /* all shoulder and bad temper; the bramble hedge on its back stands up when it is about to charge */
 boar:{n:'Thornback',hp:1.15,sp:4,dmg:1.15,r:.85,range:6.5,wind:.7,charge:1,make(g){mobRig(g,'boar',()=>({
   body:{at:[0,.55,0],bits:[
     mobBit(ico(.78,1),0x7a4634,0,.55,.22,0,0,0,.95,.98,.95),mobBit(ico(.6,1),0x6a3b2e,0,.3,-.62,0,0,0,.92,.88,1.1),mobBit(ico(.5,1),0xa56f50,0,.12,0,0,0,0,1,.7,1.5),
     mobTube([[0,.45,-1.2],[.05,.7,-1.42],[.12,.62,-1.6]],.06,.03,0x4a2820,4),mobBit(ico(.09),0x6fae4b,.13,.6,-1.62)]},
   thorns:{at:[0,1.05,-.3],bits:[[[0,.5,.75,1.05,.5],[0,.5,.35,1.2,.1],[0,.36,-.06,1,-.25],[0,.16,-.42,.75,-.55],[-.33,.38,.55,.8,.4],[.33,.38,.55,.8,.4],[-.38,.3,.12,.8,-.1],[.38,.3,.12,.8,-.1],[-.3,.12,-.3,.6,-.45],[.3,.12,-.3,.6,-.45],[-.17,.5,.36,.95,.2],[.17,.46,.12,.95,.05]].map(([x,y,z,h,a],i)=>[mobBit(cone(.2,h,4),i%2?0x4d8f3e:0x6fae4b,x,y+h*.2,z,-.5+a*.3,0,-x*1.5),mobBit(cone(.066,h*.32,4),0xf6e7a0,x*1.0+x*h*.5,y+h*.55,z-h*.18+a*h*.12,-.5+a*.3,0,-x*1.5)])]},
   head:{at:[0,.95,.85],bits:[
     mobBit(ico(.46,1),0x8a523c,0,-.05,.12,0,0,0,1,.95,1.1),mobBit(cyl(.2,.3,.42,7),0x9c614a,0,-.17,.52,PI/2-.1),mobBit(cyl(.23,.21,.1,7),0xe3a184,0,-.19,.75,PI/2-.1),
     [-1,1].map(s=>[mobBit(ico(.05),0x3b1a18,s*.085,-.17,.81),mobTube([[s*.22,-.3,.5],[s*.42,-.3,.66],[s*.5,-.05,.78],[s*.44,.2,.8]],.095,.012,PALE,5),mobBit(cone(.15,.38,4),0x6a3b2e,s*.4,.33,-.05,-.3,0,-s*.75),mobBit(box(.3,.1,.16),0x42211c,s*.19,.2,.5,.2,0,s*.42)])]},
   eyes:{on:'head',mat:'light',at:[0,.1,.5],bits:[-1,1].map(s=>[mobBit(ico(.085,1),0xffd24d,s*.2,0,0),mobBit(ico(.04),0x2a0f0a,s*.18,-.01,.07)])},
   front:{at:[0,.62,.42],bits:[-1,1].map(s=>[mobBit(cyl(.17,.12,.5,6),0x5a3024,s*.38,-.22,0),mobBit(cyl(.13,.16,.17,6),0x2b1a1a,s*.38,-.53,.03)])},
   back:{at:[0,.55,-.7],bits:[-1,1].map(s=>[mobBit(ico(.24),0x6a3b2e,s*.36,0,0),mobBit(cyl(.13,.1,.4,6),0x5a3024,s*.36,-.2,0),mobBit(cyl(.11,.14,.15,6),0x2b1a1a,s*.36,-.47,.03)])}}))},
  anim(r,t,go,w,hit,e){const ch=e.st=='charge'?1:0;r.front.rotation.x=sin(t)*.65*go+(w?sin(t*7)*.5*w:0);r.back.rotation.x=-sin(t+.5)*.65*go;r.head.rotation.x=w*.5+ch*.35+sin(t*.5)*.05;r.head.rotation.y=(1-go)*(1-w)*sin(t*.3)*.35;r.thorns.rotation.x=w*.28+ch*.1+sin(t)*.05*go;r.thorns.scale.y=1+w*.3}},

 /* the ship's own lamp, still lit, with something mischievous living in the flame */
 wisp:{n:'Lantern wisp',bar:3,hp:.8,sp:3.2,dmg:.9,r:.6,range:11,wind:.7,shoot:1,fly:1,make(g){mobRig(g,'wisp',()=>({
   frame:{at:[0,1.6,0],bits:[
     mobBit(cyl(.5,.6,.12,4),0x3a2c33,0,-.48,0,0,PI/4),mobBit(cyl(.34,.46,.1,4),0xb9803a,0,-.38,0,0,PI/4),mobBit(cyl(.6,.52,.09,4),0xb9803a,0,.44,0,0,PI/4),
     mobBit(cyl(.16,.6,.36,4),0x3a2c33,.02,.64,0,0,PI/4,-.06),mobBit(cyl(.12,.16,.12,4),0xb9803a,.04,.86,0,0,PI/4,-.06),mobBit(new T.TorusGeometry(.15,.035,4,8),0x3a2c33,.06,1.04,0,0,.5,-.1),
     [[1,1],[1,-1],[-1,1],[-1,-1]].map(([x,z])=>mobTube([[x*.33,-.42,z*.33],[x*.4,0,z*.4],[x*.36,.42,z*.36]],.04,.04,0x3a2c33,4)),mobBit(box(.16,.5,.02),0xffd9a0,-.3,.12,-.34,0,0,.4)]},
   flame:{mat:'light',at:[0,1.25,0],bits:[mobBit(ico(.35,1),0xff9a3d,0,.33,0,0,0,0,1,1.05,.95),mobBit(cone(.2,.42,6),0xff9a3d,.05,.7,0,0,0,-.2),mobBit(cone(.1,.3,5),0xffb25e,-.2,.6,.05,0,0,.4),mobBit(ico(.27,1),0xffe08a,0,.3,.13)]},
   eyes:{mat:'light',at:[0,1.62,.36],bits:[-1,1].map(s=>[mobBit(ico(.085,1),0x4a1220,s*.14,0,.03,0,0,s*.5,1.25,.95,.6),mobBit(ico(.026),0xffffff,s*.12,.035,.09)]).concat([mobTube([[-.15,-.15,.03],[-.05,-.21,.05],[.07,-.21,.05],[.17,-.12,.03]],.024,.024,0x4a1220,4)])},
   rags:{at:[0,1.1,0],bits:[[[-.3,.1,.75,.3],[.3,.12,.65,-.3],[0,.22,.55,0],[-.14,-.22,.95,.1],[.16,-.2,.85,-.12]].map(([x,z,h,a],i)=>mobBit(cone(.19,h,4),[0xd94f5f,0xb83a55,0xe8705f,0x8e2c4a,0xb83a55][i],x,-h/2+.05,z,PI+z*.9,0,a,1,1,.45)),mobTube([[0,0,-.05],[0,-.45,-.15],[.05,-.8,-.4],[-.03,-.95,-.75]],.24,.02,0x8e2c4a,5)]},
   hands:{mat:'light',at:[0,1.35,.15],bits:[-1,1].map(s=>[mobBit(ico(.12),0xffb25e,s*.72,0,.12),mobBit(cone(.045,.17,4),0xffe08a,s*.68,.14,.14),mobBit(cone(.045,.15,4),0xffe08a,s*.78,.12,.14,0,0,-s*.5)])}}))},
  anim(r,t,go,w,hit){r.flame.scale.set(1+sin(t*3.1)*.05+w*.12,1+sin(t*4.3)*.1+w*.3,1+w*.1);r.frame.rotation.z=sin(t*.7)*.09;r.rags.rotation.x=go*.35+sin(t*.8)*.12;r.rags.rotation.z=sin(t*.6+1)*.12;r.hands.position.y=1.35+sin(t+1)*.06+w*.55;r.hands.position.z=.15+hit*.6}},

 /* an old hill that would rather be gardening */
 golem:{n:'Moss golem',bar:4.4,hp:1.9,sp:2.3,dmg:1.55,r:1.15,range:2.9,wind:.95,slam:3.4,make(g){const S1=0x8b8189,S2=0x766c79,S3=0x9d939a,G1=0x5da34a,G2=0x7cc257;mobRig(g,'golem',()=>({
   body:{bits:[
     mobBit(ico(1,1),S1,0,1.95,-.1,0,.3,0,1.3,.95,.9),mobBit(ico(.72),S2,0,1.15,0,.4,.2,0,1.15,.8,.9),mobBit(ico(.6),S3,.95,2.45,-.1,.5,0,.3),mobBit(ico(.72),S3,-1,2.5,-.1,.2,.7,0),
     mobBit(ico(.95,1),G1,-.1,2.62,-.3,0,0,.08,1.45,.42,.95),mobBit(ico(.42),G2,-1.02,3,-.1,0,0,0,1.35,.45,1.2),mobBit(ico(.35),G2,.95,2.88,-.05,0,1,0,1.4,.45,1.2),
     [[-.7,2.35,.55],[.55,2.3,.6],[.1,2.4,.62]].map(([x,y,z],i)=>mobBit(cone(.13,.5+i*.1,4),i%2?G2:G1,x,y-.12,z,PI-.15)),
     mobTube([[-1.05,3.1,-.2],[-1.12,3.45,-.2],[-1,3.8,-.25]],.08,.05,0x6b4a3a),mobBit(ico(.36),G1,-1,3.95,-.25),mobBit(ico(.24),G2,-.78,3.78,-.12),
     [[.85,3.02,.22,1],[1.15,2.98,.05,.7]].map(([x,y,z,s])=>[mobBit(cyl(.05,.07,.26,5),0xe9ddc4,x,y,z,0,0,0,s),mobBit(cone(.2,.18,7),0xff7d5c,x,y+.18*s,z,0,0,0,s)]),
     mobTube([[-.28,2.12,.72],[-.05,1.9,.83],[-.14,1.72,.82],[.16,1.45,.72]],.045,.02,0x7df3e4,4),mobTube([[-.05,1.9,.83],[.25,1.98,.78]],.035,.012,0x7df3e4,4)]},
   head:{at:[0,2.55,.6],bits:[mobBit(ico(.5,1),S3,0,.12,.1,0,.4,0,1.1,.85,.95),mobBit(box(.95,.2,.36),S2,0,.3,.4,.18,0,.04),mobBit(box(.62,.26,.34),S1,0,-.24,.36,-.12),mobBit(ico(.12),S1,0,.08,.6),[-.19,.19].map(x=>mobBit(cone(.075,.18,4),PALE,x,-.06,.48)),
     mobBit(ico(.42),G1,0,.46,0,0,0,0,1.15,.42,1),mobTube([[.15,.55,.1],[.2,.82,.12]],.025,.02,0x3f7a3a,4),[0,1,2,3,4].map(i=>mobBit(ico(.075),0xffd9ec,.2+sin(i*1.257)*.1,.86,.13+cos(i*1.257)*.1,0,0,0,1,.5,1)),mobBit(ico(.06),0xffc94d,.2,.88,.13)]},
   eyes:{on:'head',mat:'light',at:[0,.13,.53],bits:[-.24,.24].map(x=>[mobBit(ico(.105,1),0x7df3e4,x,0,0,0,0,0,1.2,.8,.7),mobBit(ico(.04),0xffffff,x,.01,.07)])},
   armL:{at:[-1.3,2.35,0],bits:[mobBit(ico(.42),S2,-.18,-.45,.08,0,.5,0,1,1.2,1),mobBit(ico(.68,1),S1,-.3,-1.3,.25,.2,.2,0,1,1.05,1),[-.28,0,.28].map(x=>mobBit(box(.24,.3,.26),S3,-.3+x,-1.62,.72,.2,-x*.6)),mobBit(ico(.4),G1,-.42,-.9,.1,0,0,.4,1.2,.4,1.1)]},
   armR:{at:[1.25,2.3,0],bits:[mobBit(ico(.36),S2,.14,-.45,.08,0,.9,0,1,1.2,1),mobBit(ico(.46,1),S1,.2,-1.15,.22,.3,.6,0,1,1.1,1),[-.17,.12].map(x=>mobBit(box(.22,.24,.2),S3,.2+x,-1.4,.55,.2)),mobTube([[.2,-.2,.35],[.35,-.6,.5],[.2,-1,.6]],.04,.02,G2,4)]},
   legL:{at:[-.52,.95,0],bits:[mobBit(cyl(.36,.44,.6,6),S2,0,-.4,0),mobBit(ico(.46),S1,0,-.72,.12,0,.4,0,1,.6,1.15)]},
   legR:{at:[.52,.95,0],bits:[mobBit(cyl(.36,.44,.6,6),S2,0,-.4,0),mobBit(ico(.46),S1,0,-.72,.12,0,1.2,0,1,.6,1.15)]}}))},
  anim(r,t,go,w,hit){const s=sin(t*.6)*go,up=-w*2.5-hit*.9;r.legL.rotation.x=s*.5;r.legR.rotation.x=-s*.5;r.armL.rotation.x=up-s*.4;r.armR.rotation.x=up+s*.4;r.armL.rotation.z=-w*.1-.05-sin(t*.4)*.03;r.armR.rotation.z=w*.1+.05+sin(t*.4)*.03;r.head.rotation.z=(1-go)*(1-w)*sin(t*.25)*.16;r.head.rotation.x=-w*.3+hit*.3}},

 /* one of the first crew, still on watch */
 knight:{n:'Cursed sailor',bar:2.9,hp:1.25,sp:3.7,dmg:1.25,r:.7,range:2.3,wind:.6,make(g){const C1=0x2f4a63,C2=0x22344a,B=0xd9a441,K=0xe2dcc4,W=0x3f9a6b;mobRig(g,'knight',()=>({
   body:{bits:[
     mobBit(cyl(.42,.27,.62,7),C1,0,1.38,0,.08,0,0,1,1,.75),mobBit(cyl(.29,.3,.13,7),0x7c3240,0,1.05,0,0,0,0,1,1,.85),mobBit(cyl(.26,.16,.5,5),K,0,1.4,.14,.08,0,0,.6,1,.55),
     [1.22,1.36,1.5].map(y=>mobBit(box(.24,.035,.05),0x8d876f,0,y,.27,.08)),[-1,1].map(s=>[mobBit(box(.13,.62,.09),C2,s*.21,1.4,.27,.08,0,-s*.12),mobBit(ico(.2),B,s*.46,1.68,0,0,0,0,1.2,.5,1),mobBit(cone(.05,.18,4),B,s*.62,1.6,0,PI),
       mobBit(mobCut([[-.18,0],[.2,0],[.28,-.62],[.12,-.52],[.02,-.74],[-.12,-.56],[-.26,-.7]],.05),C1,s*.3,1.05,-.08,0,s*1.25)]),
     mobBit(mobCut([[-.3,0],[.3,0],[.42,-.72],[.2,-.6],[.06,-.86],[-.14,-.6],[-.36,-.8]],.05),C2,0,1.06,-.24,.16),
     mobBit(box(.12,.12,.05),B,0,1.05,.27),[[-.3,1.62,.22],[-.4,1.5,.12],[.3,1.24,-.2]].map(([x,y,z],i)=>mobBit(cone(.075,.1,5),0xb9c7b4,x,y,z,1.2,0,-x*2)),mobTube([[.44,1.72,.08],[.2,1.45,.32],[-.12,1.2,.34],[-.3,1.02,.22]],.04,.03,W,4)]},
   head:{at:[0,1.78,.06],bits:[
     mobBit(ico(.29,1),K,0,.24,0,0,0,0,1,1.05,1),mobBit(box(.3,.13,.24),K,0,.02,.1,.1),[-.09,-.03,.03,.09].map(x=>mobBit(box(.035,.06,.03),PALE,x,.09,.24)),mobBit(box(.3,.025,.03),INK,0,.055,.23),mobBit(cone(.045,.09,3),INK,0,.17,.285),
     [-1,1].map(s=>mobBit(ico(.095,1),INK,s*.115,.27,.215,0,0,0,1,1,.6)),mobBit(box(.6,.045,.02),0x1b1626,0,.33,.27,0,0,.35),mobBit(ico(.1),0x1b1626,.115,.27,.25,0,0,0,1,1,.5),
     mobBit(mobCut([[-.68,-.1],[-.5,.02],[0,-.02],[.5,.02],[.68,-.1],[.5,.26],[.2,.46],[-.12,.48],[-.46,.3]],.34),0x241c30,0,.47,-.02,-.1,0,.05),mobBit(mobCut([[-.7,-.12],[-.5,.03],[0,-.01],[.5,.03],[.7,-.12],[.52,.1],[0,.07],[-.52,.1]],.4),B,0,.465,-.02,-.1,0,.05),
     mobBit(ico(.085),K,0,.68,.13,0,0,0,1,1,.5),
     [-.14,-.05,.05,.14].map((x,i)=>mobTube([[x,-.02,.2],[x*1.2,-.2,.27],[x*1.1+.02,-.34-i%2*.12,.22]],.05,.015,i%2?W:0x2f7a58,4))]},
   eyes:{on:'head',mat:'light',at:[0,.27,.25],bits:[mobBit(ico(.065,1),0xe05bd0,-.115,0,.01),mobBit(ico(.03),0xffd9f8,-.115,.01,.06)]},
   sword:{at:[.47,1.62,.02],bits:[mobBit(cyl(.12,.1,.42,6),C1,.03,-.2,.03,-.15),mobBit(cyl(.13,.14,.14,6),B,.04,-.42,.09,-.5),mobBit(cyl(.07,.07,.3,5),K,.04,-.5,.22,-1.2),mobBit(ico(.1),K,.04,-.54,.38),
     mobBit(new T.TorusGeometry(.13,.03,4,7,PI*1.2),B,.04,-.5,.42,0,PI/2),mobBit(mobCut([[-.07,0],[.07,0],[.13,.45],[.26,.9],[.46,1.28],[.16,1.08],[-.02,.6]],.045),0xc3d4d6,.04,-.5,.42,.35,PI/2,0),mobBit(mobCut([[.06,.02],[.1,.02],[.17,.45],[.3,.9],[.47,1.28],[.27,.94],[.13,.45]],.055),0xe05bd0,.04,-.5,.42,.35,PI/2,0)]},
   hook:{at:[-.47,1.62,.02],bits:[mobBit(cyl(.12,.1,.42,6),C1,-.04,-.2,.02,-.1),mobBit(cyl(.13,.15,.14,6),B,-.05,-.43,.05,-.3),mobTube([[-.05,-.48,.06],[-.05,-.68,.1],[-.05,-.8,.24],[-.05,-.72,.38],[-.05,-.58,.36]],.05,.012,0xb9c7c9,5)]},
   legL:{at:[-.17,1,0],bits:[mobBit(cyl(.13,.1,.55,6),0x4a3d4c,0,-.28,0),mobBit(cyl(.14,.12,.4,6),0x1f1a26,0,-.72,0),mobBit(box(.2,.14,.36),0x1f1a26,0,-.92,.08)]},
   legR:{at:[.17,1,0],bits:[mobBit(cyl(.13,.12,.45,6),0x4a3d4c,0,-.24,0),mobBit(cyl(.1,.05,.55,5),0x8a5a36,0,-.71,0),mobBit(cyl(.13,.13,.07,6),B,0,-.47,0)]}}))},
  anim(r,t,go,w,hit){const s=sin(t)*go;r.legL.rotation.x=s*.6;r.legR.rotation.x=-s*.6;r.sword.rotation.x=-.25-w*2.1+hit*.9-s*.25;r.sword.rotation.z=.12+w*.3;r.hook.rotation.x=-.35+s*.45-w*.4;r.hook.rotation.z=-.15-w*.35;r.head.rotation.z=sin(t*.45)*.13;r.head.rotation.y=(1-go)*(1-w)*sin(t*.22)*.4}},

 /* island, levels 2 to 6: a hermit crab that moved into a rum barrel from the wreck. One claw is far too big. */
 crab:{n:'Keg crab',hp:1.35,sp:2.7,dmg:1.1,r:.9,range:2,wind:.8,slam:2.3,make(g){const R1=0xd9573f,R2=0xb03d38,R3=0xf08a5a,W1=0x9a6a40,W2=0x7d5230,I=0x3b3f4a;mobRig(g,'crab',()=>{
   const tilt=-.62,keg=(b)=>{b.g.rotateX(tilt);b.g.translate(0,1.02,-.32);return b};
   return{
   body:{bits:[
     [0,1,2,3,4,5,6,7,8,9].map(i=>{const a=i/10*PI*2,h=1.3+(i%3)*.05-(i==3?.3:0);return keg(mobBit(box(.37,h,.09),i%2?W1:W2,sin(a)*.55,(h-1.3)/2,cos(a)*.55,0,a))}),
     [-.42,.05,.45].map((y,i)=>keg(mobBit(cyl(i==1?.65:.64,i==1?.65:.64,.09,10),I,0,y,0,0,PI/10))),keg(mobBit(cyl(.5,.5,.05,10),0x2a1a18,0,-.6,0)),keg(mobBit(cyl(.52,.52,.05,10),W2,0,.6,0,0,PI/10)),keg(mobBit(cyl(.07,.07,.16,6),W1,.1,.68,.1)),
     [[.35,.2,.52,.12],[-.45,-.1,.42,.1],[-.55,.3,.2,.13]].map(([x,y,z,s])=>keg(mobBit(cone(s,s*1.2,6),0xd9d2bd,x,y,z,1.2,atan2(x,z)))),
     [0,1,2,3,4].map(i=>keg(mobBit(cone(.075,.28,4),0xffb25e,.42+sin(i*1.257)*.11*.7,.42+cos(i*1.257)*.12,-.5,0,0,-i*1.257))),
     mobBit(ico(.55,1),R1,0,.52,.38,0,0,0,1.2,.62,.95),mobBit(ico(.4,1),R3,0,.4,.6,0,0,0,1.15,.55,.8),[-.12,0,.12].map(x=>mobBit(cone(.04,.2,4),R2,x,.36,.92,PI-.3)),
     [-1,1].map(s=>[mobTube([[s*.2,.72,.62],[s*.24,.98,.72],[s*.22,1.16,.78]],.06,.05,R1),mobTube([[s*.1,.7,.8],[s*.3,.95,1.1],[s*.55,.95,1.3]],.02,.008,R2,3)])]},
   eyes:{mat:'light',at:[0,1.25,.8],bits:[mobBit(ico(.135,1),0xffffff,-.22,.02,0),mobBit(ico(.115,1),0xffffff,.22,-.03,0),mobBit(ico(.065,1),INK,-.19,0,.09),mobBit(ico(.06,1),INK,.19,-.04,.08)]},
   claw:{at:[.52,.62,.55],bits:[mobTube([[0,0,0],[.32,.12,.12],[.42,.05,.4]],.13,.16,R2),mobBit(ico(.42,1),R1,.4,.12,.68,0,.1,0,.72,.95,1.1),mobTube([[.42,.28,.85],[.4,.5,1.2],[.36,.38,1.52],[.32,.16,1.62]],.24,.03,R1),mobTube([[.4,-.08,.9],[.36,-.12,1.2],[.33,.02,1.42]],.17,.03,R3),[[.38,.27,1.18],[.36,.22,1.36],[.37,.06,1.1]].map(q=>mobBit(ico(.06),PALE,...q)),mobBit(ico(.12),R3,.62,.32,.6),mobBit(ico(.09),R3,.6,.05,.72)]},
   nip:{at:[-.52,.55,.55],bits:[mobTube([[0,0,0],[-.25,.06,.14],[-.24,.02,.4]],.09,.08,R2),mobBit(ico(.17),R1,-.22,.03,.46,0,0,0,.8,1,1.1),mobTube([[-.22,.1,.55],[-.16,.12,.78]],.07,.015,R1,4),mobTube([[-.22,-.03,.55],[-.2,-.02,.74]],.06,.015,R3,4)]},
   legsL:{at:[-.4,.5,.25],bits:[-.42,0,.38].map((z,i)=>mobTube([[0,0,z*.6],[-.42,.22,z*1.1],[-.62,-.12,z*1.35],[-.7,-.5,z*1.45]],.085,.025,i%2?R2:R1))},
   legsR:{at:[.4,.5,.25],bits:[-.42,0,.38].map((z,i)=>mobTube([[0,0,z*.6],[.42,.22,z*1.1],[.62,-.12,z*1.35],[.7,-.5,z*1.45]],.085,.025,i%2?R1:R2))}}})},
  anim(r,t,go,w,hit){r.legsL.rotation.y=sin(t*1.6)*.28*go;r.legsR.rotation.y=sin(t*1.6+1)*.28*go;r.legsL.rotation.z=sin(t*1.6+1.5)*.08*go;r.legsR.rotation.z=sin(t*1.6+2.5)*.08*go;r.claw.rotation.x=-w*1.5+hit*.35+sin(t*.5)*.08;r.claw.rotation.y=-.1+(1-go)*(1-w)*sin(t*.4)*.15;r.nip.rotation.x=sin(t*1.3)*.2-.1;r.body.rotation.z=sin(t*.8)*.05*go;r.eyes.position.x=sin(t*.35)*.03}},

 /* cursed floors: a hound put together from a broken hull, with a cursed ember where its heart was */
 hound:{n:'Keel hound',bar:2.8,hp:.85,sp:4.8,dmg:1,r:.75,range:6.8,wind:.55,charge:1,make(g){const D=0x5b3d33,D2=0x432b28,N=0xd9cdb0,N2=0xb5a586;mobRig(g,'hound',()=>({
   body:{at:[0,1.05,0],bits:[
     mobTube([[0,-.02,-1.02],[0,.14,-.6],[0,.2,-.1],[0,.3,.4],[0,.52,.78]],.09,.12,D,5),mobTube([[0,-.5,.55],[0,-.56,.2],[0,-.42,-.2]],.07,.05,D,4),
     [[.5,.27,.4,.72],[.24,.24,.45,.78],[-.04,.2,.4,.68],[-.3,.17,.31,.52]].map(([z,y,x,h],i)=>[-1,1].map(s=>mobTube([[0,y,z],[s*x*.8,y-.08,z+.02],[s*x,y-h*.45,z+.04],[s*x*.72,y-h*.85,z+.06],[s*.08,y-h*1.05,z+.05]],.055,.04,i%2?N2:N,4))),
     mobBit(ico(.2),D2,0,.05,-.72,0,0,0,1.3,1,1.3),[0,1,2,3,4].map(i=>mobBit(cone(.05,.24,4),N,0,.34+.03*i,-.45+i*.24,-.5)),
     mobTube([[0,.3,.1],[.03,.75,-.02],[.02,1.2,-.16]],.055,.035,D2,5),mobBit(mobCut([[0,1.15],[-.24,.95],[-.42,1],[-.62,.72],[-.55,.56],[-.8,.38],[-.45,.4],[-.3,.26],[0,.32]],.03),0xb9a7a0,.02,.02,-.06,0,-PI/2+.18+PI,0),
     mobTube([[0,-.02,-1],[0,.25,-1.3],[.04,.6,-1.42]],.075,.012,D,4)]},
   heart:{on:'body',mat:'light',at:[0,-.12,.24],bits:[mobBit(ico(.17,1),0xe05bd0),mobBit(ico(.1),0xffd9f8,0,.02,.05),mobBit(cone(.07,.22,4),0xe05bd0,0,.2,-.02)]},
   head:{at:[0,1.6,.8],bits:[
     mobBit(ico(.27,1),N,0,.04,.08,0,0,0,.95,.85,1.1),mobBit(cyl(.1,.2,.52,5),N,0,-.02,.46,PI/2+.08),mobBit(box(.2,.06,.5),N2,0,-.2,.38,.24),mobBit(ico(.05),INK,0,.04,.72),
     [-1,1].map(s=>[mobBit(ico(.09),INK,s*.14,.07,.28,0,0,0,1.1,.8,.8),mobBit(cone(.09,.46,4),D,s*.18,.3,-.1,-.75,0,-s*.3),[.34,.48,.62].map((z,i)=>mobBit(cone(.025,.13-i*.01,3),PALE,s*.09,-.13,z,PI)),[.42,.56].map(z=>mobBit(cone(.022,.1,3),PALE,s*.075,-.17-(z-.3)*.1,z)),mobBit(box(.16,.05,.1),D2,s*.13,.17,.27,.2,0,s*.45)])]},
   eyes:{on:'head',mat:'light',at:[0,.07,.31],bits:[-1,1].map(s=>mobBit(ico(.055,1),0xe05bd0,s*.145,0,.02,0,0,0,1.2,1,1))},
   front:{at:[0,1.05,.5],bits:[-1,1].map(s=>[mobTube([[s*.26,0,0],[s*.32,-.42,-.14],[s*.3,-.88,.04]],.1,.045,D,5),mobBit(box(.17,.1,.26),D2,s*.3,-.98,.1),[-.05,.05].map(x=>mobBit(cone(.025,.11,3),N,s*.3+x,-1,.26,PI/2))])},
   back:{at:[0,1,-.75],bits:[-1,1].map(s=>[mobTube([[s*.2,0,0],[s*.28,-.36,.16],[s*.27,-.58,-.18],[s*.26,-.86,0]],.13,.045,D,5),mobBit(box(.16,.1,.24),D2,s*.26,-.93,.06)])}}),1.18)},
  anim(r,t,go,w,hit,e){const ch=e.st=='charge'?1:0;r.front.rotation.x=-sin(t*1.15)*.75*go+w*-.35;r.back.rotation.x=sin(t*1.15+.6)*.75*go+w*.3;r.head.rotation.x=w*.4+ch*.15+sin(t*.6)*.06;r.head.position.y=1.89-w*.4;r.head.rotation.y=(1-go)*(1-w)*sin(t*.4)*.5;const b=1+sin(t*1.5)*.12+w*.7;r.heart.scale.set(b,b,b);r.body.rotation.x=w*.1+sin(t*1.15)*.05*go}},

 /* cursed floors: the ship's bell went down ringing. Its toll shakes the floor around it. */
 bell:{n:'Drowned bell',bar:2.9,hp:1.5,sp:2.6,dmg:1.35,r:.95,range:2.8,wind:1,slam:3.7,fly:1,make(g){const Z=0xb07a3c,Z2=0x8c5a30,V=0x4fa58d,W=0x4d3328,H=0x3d4350;mobRig(g,'bell',()=>({
   body:{at:[0,2.3,0],bits:[
     mobBit(mobLathe([[.78,-1.34],[.9,-1.34],[.88,-1.24],[.7,-1.08],[.54,-.82],[.46,-.5],[.42,-.16],[.3,-.02],[0,0]],10),Z),mobBit(mobLathe([[0,-.5],[.44,-.7],[.6,-1.1],[.78,-1.34]],10),0x2a1424),
     mobBit(cyl(.485,.5,.08,10),Z2,0,-.42,0),mobBit(cyl(.74,.82,.08,10),V,0,-1.12,0),[[.32,-.12,.2,.17],[-.3,-.2,.26,.2],[-.42,-.72,-.3,.2],[.52,-.9,.24,.18],[.1,-.05,-.3,.22]].map(([x,y,z,s],i)=>mobBit(ico(s),V,x,y,z,i,i,0,1,.8,.8)),
     mobBit(box(1.5,.2,.24),W,0,.16,0,0,0,.05),mobBit(box(.16,.32,.32),H,-.3,.12,0),mobBit(box(.16,.32,.32),H,.3,.12,0),[-1,1].map(s=>mobBit(cone(.1,.26,4),W,s*.84,.17+s*.04,0,0,0,-s*PI/2)),
     [-1,1].map(s=>[mobBit(ico(.15,1),0x1d0f1c,s*.2,-.52,.44,.2,0,0,1.15,1.1,.6),mobBit(box(.34,.1,.16),Z2,s*.21,-.34,.5,.1,0,s*.38)]),
     [0,1,2,3,4,5,6].map(i=>{const a=(i-3)*.24;return mobBit(cone(.085,i%2?.2:.27,4),PALE,sin(a)*.84,-1.42,cos(a)*.84,PI)}),
     mobTube([[.32,-.1,.36],[.24,-.3,.47],[.4,-.55,.42]],.022,.03,0x1d0f1c,4)]},
   eyes:{on:'body',mat:'light',at:[0,-.52,.52],bits:[-1,1].map(s=>[mobBit(ico(.085,1),0xe05bd0,s*.2,0,0),mobBit(ico(.035),0xffd9f8,s*.19,.01,.07)])},
   tongue:{on:'body',at:[0,-.55,0],bits:[mobBit(cyl(.045,.06,.8,5),H,0,-.4,0),mobBit(ico(.23,1),0xb8445e,0,-.92,0,0,0,0,1,1.1,1),mobTube([[-.12,-1,0],[-.2,-1.35,.05],[-.1,-1.62,0]],.07,.01,0x2f7a58,4),mobTube([[.1,-1,-.05],[.14,-1.3,-.1],[.24,-1.52,-.05]],.06,.01,0x3f9a6b,4)]},
   armL:{at:[-.78,2.4,0],bits:[[0,1,2,3,4].map(i=>mobBit(new T.TorusGeometry(.085,.032,4,6),H,-.04-i*.02,-.12-i*.17,i*.03,0,i%2*PI/2,0,1,1.25,1)),mobTube([[-.13,-.95,.13],[-.13,-1.25,.13]],.055,.055,H,5),mobTube([[-.42,-1.08,.13],[-.33,-1.28,.13],[-.13,-1.36,.13],[.07,-1.28,.13],[.16,-1.08,.13]],.05,.05,H,4),[-.42,.16].map(x=>mobBit(cone(.09,.2,4),0x5c6472,x,-1.02,.13))]},
   armR:{at:[.78,2.4,0],bits:[[0,1,2,3,4].map(i=>mobBit(new T.TorusGeometry(.085,.032,4,6),H,.04+i*.02,-.12-i*.17,i*.03,0,i%2*PI/2,0,1,1.25,1)),mobTube([[.13,-.95,.13],[.13,-1.25,.13]],.055,.055,H,5),mobTube([[.42,-1.08,.13],[.33,-1.28,.13],[.13,-1.36,.13],[-.07,-1.28,.13],[-.16,-1.08,.13]],.05,.05,H,4),[.42,-.16].map(x=>mobBit(cone(.09,.2,4),0x5c6472,x,-1.02,.13))]}}))},
  anim(r,t,go,w,hit){const q=sin(t*.7)*.1;r.body.rotation.z=q+hit*sin(t*5)*.35;r.body.rotation.x=-w*.55+hit*.4;r.tongue.rotation.z=-q*2.4-hit*sin(t*5+1)*.8;r.tongue.rotation.x=w*.7;r.armL.rotation.z=-.1-w*1.5+q*.6;r.armR.rotation.z=.1+w*1.5+q*.6;r.armL.rotation.x=r.armR.rotation.x=go*.3-hit*.6}}};
const mobs=[];
/* the tower hardens as he climbs, to keep pace with skills, gear and blessings */
const deep=k=>S.mode=='tower'?1+k*S.floor:1;
const spawn=(k,x,z,lvl,o={})=>{const K=KIND[k],g=new T.Group();K.make(g,o.c||0xe05bd0);const e={k,K,g,x,z,lvl,s:o.s||1,n:o.n||K.n,a:random()*7,t:rnd(0,3),cd:rnd(.6,1.6),st:'idle',slow:0,ice:0,burn:0,bt:0,hit:0,hx:x,hz:z,ph:0,boss:!!K.boss,vx:0,vz:0,born:0,adds:0,final:!!o.final};
 e.max=e.hp=round((30+14*lvl)*K.hp*(o.hp||1)*(S.hard?1.35:1)*deep(.014)*(K.boss?1.3:1));e.dmg=(6+1.6*lvl)*K.dmg*(S.hard?2.1:1)*deep(.01);e.r=K.r*e.s;g.scale.setScalar(.01);g.position.set(x,ground(x,z),z);
 const bg=new T.Sprite(new T.SpriteMaterial({color:0x02171d,transparent:true,opacity:.7,depthTest:false})),f=new T.Sprite(new T.SpriteMaterial({color:0xff7d5c,depthTest:false}));f.center.set(0,.5);e.bar=[bg,f];if(!K.boss){for(const q of e.bar){q.visible=false;q.renderOrder=9;scene.add(q)}f.renderOrder=10}
 const r=g.userData.rig;if(r){const lit=g.userData.skins[0],m={ph:0,x,z,go:0,st:'',hit:0,seed:random()*13,mat:mobLit,lit};lit.onBeforeRender=()=>mobAnimate(e,r,m)}
 scene.add(g);mobs.push(e);return e};
const removeMob=e=>{const i=mobs.indexOf(e);if(i>=0)mobs.splice(i,1);if(e.g.userData.rig){scene.remove(e.g);for(const s of e.g.userData.skins)s.skeleton.dispose()}else drop(e.g);e.bar.forEach(q=>{scene.remove(q);q.material.dispose()})};
const clearMobs=()=>{while(mobs.length)removeMob(mobs[0])};
const mobLevel=z=>clamp(round(1+(62-z)/9.6),1,10);
const seedIsland=()=>{for(let t=0;t<40;t++){const a=random()*7,r=rnd(24,52),x=P.x+sin(a)*r,z=P.z+cos(a)*r,y=ground(x,z);if(y<1||y>9||z>84||z<-32||near(SWORD,x,z)<13||near(GATE,x,z)<13||solids.some(s=>hypot(s.x-x,s.z-z)<s.r+1.2))continue;const l=mobLevel(z),k=l<2?'gloop':l<3?pickOf(['gloop','gloop','crab']):l<5?pickOf(['gloop','boar','crab']):l<7?pickOf(['boar','boar','wisp','crab']):pickOf(['wisp','golem','boar','golem']);spawn(k,x,z,l);return}};
