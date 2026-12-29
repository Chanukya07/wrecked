'use strict';
/* ---------- people: the hero and the last survivor ----------
   Each bone is one mesh with colours baked into its vertices, and qFuse() in scene.js draws them all as one skin, so a whole person is two draws.
   Local axes: +z is forward, +y is up, the person's right hand is at -x. */

/* parts: [geometry, colour, x,y,z, rx,ry,rz, sx,sy,sz] merged into one geometry */
const manBake=parts=>{const pos=[],col=[],c=new T.Color(),m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
 for(const[geo,hex,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1]of parts){
  m.compose(new T.Vector3(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),new T.Vector3(sx,sy,sz));
  const g=(geo.index?geo.toNonIndexed():geo).applyMatrix4(m),a=g.attributes.position;c.set(hex);
  for(let i=0;i<a.count;i++){const f=.94+seed(pos.length/9|0,hex%97)*.12;pos.push(a.getX(i),a.getY(i),a.getZ(i));col.push(c.r*f,c.g*f,c.b*f)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();return g};

const MAN_THIGH=.43,MAN_SHIN=.41,MAN_SOLE=.075;

const makeMan=(shirt,pants,hair,skin=0xd99a6c,old=false)=>{
 const g=new T.Group(),mat=M(0xffffff,{vertexColors:true}),sashM=M(old?0x5b4a35:0xb0402f);
 const bone=(p,x,y,z,order='YXZ')=>{const o=new T.Group();o.position.set(x,y,z);o.rotation.order=order;p.add(o);return o};
 const skinOn=(p,parts,m=mat)=>mesh(manBake(parts),m,0,0,0,p);
 const shade=(hex,f)=>{const c=new T.Color(hex);return c.setRGB(Math.min(1,c.r*f),Math.min(1,c.g*f),Math.min(1,c.b*f)).getHex()},dark=shade(shirt,.8),cuff=shade(pants,1.35),lite=shade(hair,1.3);
 const thin=old?.84:1;

 /* hips, with the sash and its loose end */
 const b=bone(g,0,.9,0);
 skinOn(b,[[cyl(.2,.21,.2,8),pants,0,.01,0,0,0,0,1,1,.76]]);
 skinOn(b,[[cyl(.245,.25,.09,8),0xffffff,0,.16,0,0,0,.07,1,1,.8],[cyl(.25,.24,.08,8),0xd8d8d8,0,.085,0,0,0,-.08,1,1,.8],[ico(.075),0xffffff,.2,.11,.12]],sashM);
 const tail=bone(b,.22,.09,.1);
 skinOn(tail,[[box(.11,.36,.025),0xffffff,.02,-.18,0,0,0,.1],[box(.08,.26,.025),0xdddddd,-.05,-.13,-.02,0,0,-.14],[cone(.055,.12,3),0xffffff,.04,-.4,0,PI,0,0,1,1,.3]],sashM);

 /* chest: wide shoulders, open torn shirt, ragged hem */
 const ch=bone(b,0,.12,0),torso=[[cyl(.3*thin,.2*thin,.44,8).rotateY(PI/8),shirt,0,.27,0,0,0,0,1,1,.64],[cyl(.15,.3*thin,.11,8).rotateY(PI/8),shirt,0,.545,0,0,0,0,1,1,.64],
  [cyl(.075,.085,.16,6),skin,0,.61,.01],[cone(.14*thin,.4,3).rotateY(PI),skin,0,.35,.16*thin,PI+.13,0,0,1,1,.2],[box(.045,.42,.03),dark,-.075,.36,.168*thin,.13,0,.3],[box(.045,.42,.03),dark,.075,.36,.168*thin,.13,0,-.3]];
 for(let i=0;i<9;i++){const a=i/9*PI*2+.3;torso.push([cone(.1,.2+seed(i,3)*.16,3),i%3?shirt:dark,sin(a)*.215,-.1-seed(i,3)*.05,cos(a)*.165,PI,a,0,1,1,.45])}
 if(!old)torso.push([box(.13,.07,.02),skin,-.09,.25,-.172,.12,0,.5],[box(.08,.05,.02),skin,.1,.4,-.187,.12,0,-.3]);
 else torso.push([box(.5,.7,.06),0x6a5747,0,.24,-.2,.06],[box(.2,.62,.05),0x5d4b3d,.29,.22,-.1,0,.9,.06],[box(.2,.5,.05),0x5d4b3d,-.29,.28,-.1,0,-.9,-.1],[cyl(.2,.3,.12,7),0x6a5747,0,.57,-.02,0,0,0,1,1,.75]);
 skinOn(ch,torso);

 /* head */
 const head=bone(ch,0,.8,.02),H=[[ico(.185,1),skin,0,0,0,0,0,0,.95,1.08,1],[cone(.036,.1,4),skin,0,-.005,.185,-.3],[box(.05,.09,.06),skin,-.18,-.01,.0],[box(.05,.09,.06),skin,.18,-.01,.0],
  [ico(.205,1),hair,0,.075,-.045,0,0,0,1,.86,1],[box(.3,.07,.06),hair,0,.135,.14,.35]];
 for(const x of[-.07,.07])H.push([box(.04,.05,.03),0x1b1210,x,.025,.17],[box(.085,.026,.04),hair,x,.077,.178,0,0,x*(old?-3:2.4)]);
 if(old){H.push([cone(.15,.46,6),hair,0,-.27,.1,PI-.12,0,0,1,1,.6],[cone(.04,.2,4),dark,-.065,-.11,.18,PI,0,-.75],[cone(.04,.2,4),dark,.065,-.11,.18,PI,0,.75],[cone(.07,.3,4),lite,.05,-.3,.14,PI-.1,0,-.1]);
  for(let i=0;i<7;i++){const a=PI/2+.25+i/6*(PI-.5);H.push([cone(.08,.38+seed(i,5)*.12,4),i%2?hair:lite,sin(a)*.17,-.1,cos(a)*.16,PI+.1*cos(a),0,.12*sin(a)])}}
 else{H.push([ico(.13,1),hair,0,-.105,.075,0,0,0,1.12,.72,.92],[box(.15,.032,.04),lite,0,-.062,.178]);
  /* messy hair: spikes [x,y,z, rx,rz, length] */
  for(const[x,y,z,rx,rz,l]of[[0,.26,.05,.5,.1,.24],[-.1,.23,.06,.55,.55,.22],[.11,.24,.03,.3,-.6,.24],[0,.25,-.1,-.75,0,.28],[-.13,.17,-.1,-.8,.9,.26],[.13,.16,-.12,-.9,-.8,.26],[0,.1,-.22,-1.75,.1,.26],[-.1,.0,-.18,-2.3,.3,.22],[.1,.01,-.18,-2.2,-.3,.24],[.08,.17,.16,1.5,-.4,.17],[-.05,.18,.17,1.7,.3,.19]])H.push([cone(.085,l,4),(x*50|0)%2?hair:lite,x,y,z,rx,0,rz])}
 skinOn(head,H);

 /* arms: left sleeve torn off at the shoulder, right sleeve rolled at the elbow */
 const arm=s=>{const a=bone(ch,s*.315*thin,.5,0),w=.082*thin,torn=s>0&&!old,A=[[ico(.1*thin,1),shirt,0,-.01,0,0,0,0,1,1.1,1],[cyl(w*1.12,w*.9,.32,6),torn?skin:shirt,0,-.17,0]];
  if(torn)for(let i=0;i<5;i++){const t=i/5*PI*2;A.push([cone(.06,.15,3),i%2?shirt:dark,sin(t)*.075,-.1,cos(t)*.075,PI,t,0,1,1,.5])}else A.push([cyl(w*1.35,w*1.35,.07,6),dark,0,-.3,0]);
  skinOn(a,A);
  const f=bone(a,0,-.33,0),F=[[ico(w*.92),skin,0,0,0],[cyl(w*.92,w*.66,.29,6),skin,0,-.15,0]];
  if(s>0||old)for(let i=0;i<3;i++)F.push([cyl(w*(1.03-i*.08),w*(.97-i*.08),.05,6),0xe6dcc2,0,-.11-i*.062,0,0,0,(i%2?.16:-.12)]);else F.push([cyl(w*.86,w*.84,.05,6),0x5a3825,0,-.25,0]);
  skinOn(f,F);
  const h=bone(f,0,-.33,0);skinOn(h,[[box(.095,.11,.12),skin],[box(.04,.05,.06),skin,-s*.055,.02,.04]]);return[a,f,h]};
 const[aL,fL,hL]=arm(1),[aR,fR,hR]=arm(-1);

 /* legs: rolled trousers, bare shins and feet */
 const leg=s=>{const l=bone(b,s*.115,0,0);skinOn(l,[[cyl(.125*thin,.1*thin,MAN_THIGH,7),pants,0,-MAN_THIGH/2,0]]);
  const k=bone(l,0,-MAN_THIGH,0),K=[[ico(.1*thin),pants,0,0,0],[cyl(.1*thin,.105*thin,.13,7),pants,0,-.06,0],[cyl(.118*thin,.122*thin,.06,7),cuff,0,-.13-(s>0?.03:0),0,0,0,s*.08],
   [cyl(.075*thin,.05,.3,6),skin,0,-.27,-.005],[box(.1,.075,.2),skin,0,-MAN_SHIN-.03,.045],[box(.12,.05,.09),skin,0,-MAN_SHIN-.045,.16]];
  if(old)for(let i=0;i<4;i++)K.push([cone(.07,.2,3),pants,sin(i*1.6)*.08,-.22,cos(i*1.6)*.08,PI,i*1.6,0,1,1,.4]);
  skinOn(k,K);return[l,k]};
 const[lL,kL]=leg(1),[lR,kR]=leg(-1);
 /* two draws for the whole body: skin and clothes, then the sash */
 const own=m=>{const l=[];g.traverse(o=>{if(o.isMesh&&o.material==m)l.push(o)});return l};
 for(const m of[mat,sashM]){const s=qFuse(g,own(m));s.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.8,0),2.2)}
 g.userData={b,ch,head,aL,aR,lL,lR,fL,fR,hL,hR,kL,kR,tail,mat,sashM};return g};

/* ---------- the hero ---------- */
const man=makeMan(0xf4ead3,0x3f6a78,0x4a2a18);scene.add(man);const U=man.userData;
/* the grip sits in the right fist; pose() aims the hand, so the blade always leaves the fist along the hand's +y */
const blade=makeSword();blade.position.set(0,-.15,0);blade.visible=false;U.hR.add(blade);

/* what each power gives him to wear on the left shoulder */
const manGear={};{const put=(k,parts)=>{const o=mesh(manBake(parts),U.mat,.31,.52,0,U.ch);o.visible=false;manGear[k]=o};
 put('flame',[[ico(.17,1),0x6b2416,0,.02,0,0,0,0,1.1,.75,1.1],[cyl(.17,.2,.06,7),0xffb25e,.02,-.05,0,0,0,-.3],[cone(.06,.26,4),0xff6a2b,.02,.17,.08,.3,0,-.3],[cone(.07,.34,4),0xff8a4d,.05,.2,-.02,0,0,-.4],[cone(.06,.24,4),0xff6a2b,.02,.16,-.12,-.4,0,-.3]]);
 put('frost',[[ico(.16),0x4d9fc4,0,.02,0,0,0,0,1.1,.7,1.1],[cone(.07,.36,5),0xbff0ff,.09,.17,0,0,0,-.7],[cone(.06,.28,5),0x7fdcff,.0,.18,.09,.5,0,-.15],[cone(.055,.26,5),0xe8fbff,.02,.17,-.1,-.5,0,-.25],[cone(.05,.2,5),0x7fdcff,.16,.03,.03,0,0,-1.4]]);
 put('storm',[[box(.3,.05,.32),0x4a4f63,.03,.09,0,0,0,-.35],[box(.26,.05,.28),0xffe45c,.09,.03,0,0,0,-.75],[box(.22,.05,.24),0x4a4f63,.12,-.06,0,0,0,-1.15],[box(.05,.2,.05),0xfff7c9,-.02,.2,0,0,0,.5],[box(.05,.2,.05),0xffe45c,.02,.32,0,0,0,-.5]]);
 put('shadow',[[cyl(.14,.3,.15,7),0x3a2560,-.3,.05,0,0,0,0,1.05,1,.85],[box(.34,.62,.035),0x2c1b4d,-.06,-.22,-.23,.12,.15,.06],[box(.25,.5,.035),0x3a2560,-.34,-.16,-.24,.1,0,-.05],[cone(.13,.3,3),0x2c1b4d,.02,-.62,-.27,PI,0,0,1,1,.25],[ico(.055),0xc39bff,-.2,.05,.2]]);
 const leaves=[[ico(.13),0x5b3f28,0,.0,0,0,0,0,1.1,.7,1.1]];for(let i=0;i<8;i++){const a=i/8*PI*2;leaves.push([cone(.085,.3,4),i%2?0x79e07a:0x3f9a4f,.03+sin(a)*.12,.05,cos(a)*.13,cos(a)*1.9,0,-sin(a)*1.9,1,1,.45])}leaves.push([ico(.05),0xffe0a6,.03,.13,.03]);
 put('nature',leaves);
 put('grave',[[ico(.16,1),0xe9e2c4,.02,.04,0,0,0,0,1,1,1.1],[ico(.045),0x2c3a12,.13,.06,.07],[ico(.045),0x2c3a12,.13,.06,-.07],[cone(.05,.3,4),0xd8f78a,-.02,.2,.1,.4,0,.1],[cone(.05,.3,4),0xd8f78a,-.02,.2,-.1,-.4,0,.1]]);
 put('time',[[cyl(.19,.19,.06,12),0xe2b974,.05,.07,0,0,0,-.55],[cyl(.15,.15,.08,12),0xffe6f0,.055,.075,0,0,0,-.55],[box(.02,.03,.13),0x7a2f52,.1,.12,.05,0,0,-.55],[box(.09,.03,.02),0x7a2f52,.07,.14,0,0,0,-.55]]);
 put('star',[[ico(.13,1),0x25307e,0,.03,0],[cone(.05,.34,4),0xffffff,.03,.2,0,0,0,-.2],[cone(.05,.28,4),0xb7c1ff,.17,.05,0,0,0,-1.5],[cone(.04,.24,4),0xb7c1ff,.03,.06,.17,1.5,0,0],[cone(.04,.24,4),0xb7c1ff,.03,.06,-.17,-1.5,0,0]])}

/* ---------- animation ----------
   A pose is a list of joint angles. Every state gives a target pose; when the state changes the body fades from where it was.
   x swings back (+) and forward (-), y turns left (+) and right (-), z lifts the left arm (+) or the right arm (-).
   c chest, h head, a upper arm, f elbow, l thigh, k knee. w is the blade seen from the hips: wy turn, wp upward tilt, wr edge roll.
   Height is found from the lower foot or knee, plus y. With lie at 1, y alone is the height of the hips. */
const MAN_J='y z lie bx by bz lLx lLz lRx lRz kL kR cx cy cz hx hy aLx aLy aLz aRx aRy aRz fL fR wy wp wr'.split(' '),MJ={};MAN_J.forEach((n,i)=>MJ[n]=i);
const MAN_LOWER=MJ.kR,MAN_N=MAN_J.length;
const manPose=o=>{const p=new Float32Array(MAN_N);for(const k in o)p[MJ[k]]=o[k];return p};
const manStand={lLz:.09,lRz:-.09,lLx:-.1,kL:.14,lRx:.02,kR:.08,aLz:.17,aRz:-.17,aLx:.04,aRx:.04,fL:-.28,fR:-.28,wy:-1,wp:-.25};
const manProne={lie:1,y:.2,bx:1.5,lLz:.16,lRz:-.12,lRx:.05,kR:.1,cx:.06,hx:-.25,hy:.9,aLz:2.5,aRz:-2.05,fL:-.12,fR:-.1,wy:-1.7,wp:.55};
const MP={
 idle:manPose(manStand),
 guard:manPose({lLz:.12,lRz:-.14,lLx:-.34,kL:.36,lRx:.2,kR:.26,bx:.04,by:-.18,cx:.08,cy:-.12,hy:.28,aLx:-.25,aLz:.34,fL:-.85,aRx:.02,aRz:-.5,fR:-.45,wy:-.85,wp:-.2}),
 /* three-hit combo: right to left, back again, then a two-handed chop */
 s0a:manPose({bx:.08,lLx:-.4,kL:.4,lRx:.3,kR:.2,cx:.05,cy:-.7,hy:.6,aRx:-1.3,aRy:-.9,fR:-.5,wy:-2.2,wp:.3,aLx:-.6,aLz:.5,fL:-.9}),
 s0b:manPose({bx:.16,by:.25,lRx:-.8,kR:.8,lLx:.5,kL:.3,cx:.18,cy:.65,hy:-.6,aRx:-1.3,aRy:.75,fR:-.25,wy:1.75,wp:-.08,aLx:.6,aLz:.6,fL:-.6}),
 s1b:manPose({bx:.14,by:-.25,lLx:-.85,kL:.85,lRx:.5,kR:.3,cx:.1,cy:-.7,hy:.65,aRx:-1.45,aRy:-1,fR:-.12,wy:-1.95,wp:.2,aLx:.3,aLz:.8,fL:-.5}),
 s2a:manPose({y:.12,bx:-.06,lLx:-.7,kL:1.1,lRx:.15,kR:.5,cx:-.28,cy:-.1,hx:.15,aRx:-2.75,aRy:.25,fR:-.8,aLx:-2.6,aLy:-.4,fL:-.9,wy:0,wp:2.35,wr:1.57}),
 s2b:manPose({bx:.32,lLx:-1.35,kL:1.15,lRx:.45,kR:.45,cx:.42,cy:.05,hx:-.5,aRx:-1.05,aRy:.42,fR:-.15,aLx:-1.1,aLy:-.5,fL:-.3,wy:.05,wp:.02,wr:1.57}),
 /* light wave, left-hand cast, two-armed cast, first lift of the sword */
 q0:manPose({bx:.12,lLx:-.5,kL:.55,lRx:.3,kR:.35,cy:-.65,cx:.2,hy:.6,aRx:-.35,aRy:-.6,aRz:-.3,fR:-.4,wy:-1.9,wp:-.15,aLx:-.7,aLz:.4,fL:-.9}),
 q1:manPose({bx:.02,lLx:-.6,kL:.5,lRx:.45,kR:.2,cy:.5,cx:-.12,hy:-.45,aRx:-2.1,aRy:.55,fR:-.2,wy:.9,wp:.85,aLx:.6,aLz:.6,fL:-.5}),
 e0:manPose({lLx:-.2,kL:.4,lRx:.2,kR:.35,cy:.45,hy:-.4,aLx:-.7,aLz:.25,fL:-2,aRx:.2,aRz:-.6,fR:-.5,wy:-1.7,wp:-.1}),
 e1:manPose({bx:.14,lLx:-.85,kL:.75,lRx:.5,kR:.2,cy:-.6,cx:.08,hy:.55,aLx:-1.6,aLy:.6,fL:-.05,aRx:.55,aRz:-.75,fR:-.35,wy:-2.1,wp:.05}),
 r0:manPose({y:.1,bx:-.06,lLx:-.15,kL:.35,lRx:.2,kR:.35,lLz:.12,lRz:-.12,cx:-.3,hx:-.35,aLx:-2.75,aLz:.4,fL:-.25,aRx:-2.75,aRz:-.4,fR:-.25,wy:-.3,wp:1.5}),
 r1:manPose({bx:.3,lLx:-1.2,kL:1.25,lRx:.1,kR:.95,lLz:.18,lRz:-.18,cx:.35,hx:-.4,aLx:-.75,aLz:.85,fL:-.15,aRx:-.75,aRz:-.85,fR:-.15,wy:-1.15,wp:.12}),
 lift:manPose({y:.02,bx:-.03,lLz:.14,lRz:-.14,lLx:-.12,kL:.1,lRx:.1,kR:.08,cx:-.16,cy:.12,hx:-.45,aRx:-2.95,aRz:-.12,fR:-.12,aLx:.15,aLz:.5,fL:-.5,wy:0,wp:1.52}),
 /* falling, and waking on the sand */
 d0:manPose({bx:-.14,lLx:-.35,kL:.5,lRx:.3,kR:.35,cx:-.4,hx:-.35,aLx:-.4,aLz:1,fL:-.6,aRx:-.2,aRz:-1,fR:-.4,wy:-1.3,wp:.3}),
 d1:manPose({bx:.05,lLx:-.05,kL:1.6,lRx:.0,kR:1.6,cx:.4,hx:.55,aLz:.35,aRz:-.5,fL:-.15,fR:-.15,wy:-1.4,wp:-.12}),
 prone:manPose(manProne),
 stir:manPose({...manProne,cx:-.12,hx:-.5,hy:.35,lRx:-.1,kR:.45,lRz:-.35,aLz:2.2,aRz:-1.7}),
 push:manPose({lie:1,y:.22,bx:.85,lLx:.72,lRx:.62,kR:.3,cx:-.05,hx:-.1,aLx:-.85,aLz:.25,aRx:-.85,aRz:-.25,fL:-.1,fR:-.1}),
 kneel:manPose({bx:.4,lLx:-1.8,kL:1.45,lRx:-.35,kR:1.55,cx:.25,hx:-.15,aLx:-1,aLz:.15,fL:-.6,aRx:-.45,aRz:-.3,fR:-.2}),
 rise:manPose({bx:.34,lLx:-1.05,kL:1,lRx:-.1,kR:.45,cx:.22,hx:-.35,aLx:-.5,aLz:.3,fL:-.5,aRx:-.1,aRz:-.4,fR:-.3})};
/* clips: [time, pose] keys. fade is how long the change into the clip takes, move lets the legs keep running under it */
const MAN_CLIPS={
 strike0:{fade:.045,move:1,keys:[[0,MP.s0a],[.13,MP.s0b],[.36,MP.s0b]]},
 strike1:{fade:.045,move:1,keys:[[0,MP.s0b],[.13,MP.s1b],[.36,MP.s1b]]},
 strike2:{fade:.045,move:1,keys:[[0,MP.s1b],[.07,MP.s2a],[.17,MP.s2b],[.52,MP.s2b]]},
 castQ:{fade:.05,move:1,keys:[[0,MP.q0],[.15,MP.q1],[.36,MP.q1]]},
 castE:{fade:.05,move:1,keys:[[0,MP.e0],[.1,MP.e1],[.38,MP.e1]]},
 castR:{fade:.09,move:1,keys:[[0,MP.r0],[.2,MP.r0],[.32,MP.r1],[.62,MP.r1]]},
 lift:{fade:.28,move:1,keys:[[0,MP.lift],[1.5,MP.lift]]},
 dead:{fade:.09,keys:[[0,MP.d0],[.2,MP.d0],[.55,MP.d1],[.68,MP.d1],[1.05,MP.prone]]},
 wake:{fade:0,keys:[[0,MP.prone],[.55,MP.prone],[.95,MP.stir],[1.4,MP.push],[1.85,MP.kneel],[2.2,MP.rise],[2.6,MP.idle]]},
 roll:{fade:.05},free:{fade:.17}};
const manCur=MP.prone.slice(),manFrom=MP.prone.slice(),manGoal=new Float32Array(MAN_N),manFree=new Float32Array(MAN_N);
/* what pose() remembers between frames */
const MS={clip:'wake',t:0,run:0,a:0,turn:0,sw:0,q:0,e:0,r:0,k:0,sword:false,live:false,veil:false,job:0,rank:0};
const manQ=new T.Quaternion(),manQ2=new T.Quaternion(),manUp=new T.Vector3(0,1,0),manSide=new T.Vector3(1,0,0);

const manSample=(keys,t,out)=>{let i=0;while(i<keys.length-1&&t>=keys[i+1][0])i++;const a=keys[i],b=keys[i+1]||a,u=b==a?0:smooth(a[0],b[0],t);for(let j=0;j<MAN_N;j++)out[j]=lerp(a[1][j],b[1][j],u)};
const manPlay=c=>{MS.clip=c;MS.t=0;manFrom.set(manCur);if(manFrom[MJ.bx]>PI)manFrom[MJ.bx]-=PI*2};

/* standing and running, mixed by how much he is moving */
const manLocomotion=(o,m)=>{const armed=S.sword,base=armed?MP.guard:MP.idle,br=sin(perf*1.9),slow=sin(perf*.6);o.set(base);
 o[MJ.cx]+=br*.028;o[MJ.hx]-=br*.02;o[MJ.aLz]+=br*.03;o[MJ.aRz]-=br*.03;o[MJ.wp]+=br*.035;o[MJ.bz]+=slow*.02;o[MJ.cz]-=slow*.02;o[MJ.hy]+=slow*slow*slow*(armed?.15:.4);
 if(m<.001)return;
 const s=sin(P.walk),c=cos(P.walk),air=abs(s);const set=(k,v)=>{const i=MJ[k];o[i]=lerp(o[i],v,m)};
 set('y',.02+air*.07);set('bx',.2);set('by',-.14*s);set('bz',-MS.turn*.035);
 set('lLx',-.38-.82*s);set('lRx',-.38+.82*s);set('lLz',.03);set('lRz',-.03);
 set('kL',.28+1.35*Math.max(0,cos(P.walk+.35)));set('kR',.28+1.35*Math.max(0,-cos(P.walk+.35)));
 set('cx',.1);set('cy',.3*s);set('cz',c*.03);set('hx',-.2);set('hy',-.16*s);
 set('aLx',-.05+.85*s);set('aLz',.2);set('fL',-1.35+.25*s);
 if(armed){set('aRx',.3-.3*s);set('aRz',-.5);set('fR',-.5);set('wy',-2.05+.12*s);set('wp',.02+.05*c)}else{set('aRx',-.05-.85*s);set('aRz',-.2);set('fR',-1.35-.25*s)}};

/* a tucked ball that turns about its own middle; the blade lies along the axle so it never cuts the ground */
const manRoll=(o,k)=>{const tuck=smooth(0,.18,k)*smooth(1,.8,k),a=k*PI*2;o.set(S.sword?MP.guard:MP.idle);const set=(n,v)=>{const i=MJ[n];o[i]=lerp(o[i],v,tuck)};
 set('lie',1);set('y',.56-(.27*cos(a)-.2*sin(a)));set('z',-(.27*sin(a)+.2*cos(a)));o[MJ.bx]=a;
 for(const n of['lLx','lRx'])set(n,-2.15);for(const n of['kL','kR'])set(n,2.2);set('by',0);set('cx',.75);set('cy',0);set('hx',.7);set('hy',0);
 set('aLx',-1.1);set('aRx',-.9);set('aLz',.1);set('aRz',-.35);set('fL',-1.5);set('fR',-.9);set('wy',-1.57);set('wp',0)};

/* write the joint angles onto the bones */
const manApply=p=>{const v=n=>p[MJ[n]],reach=(x,k)=>Math.max(MAN_THIGH*cos(x)+.09,MAN_THIGH*cos(x)+MAN_SHIN*cos(x+k)+MAN_SOLE*abs(cos(x+k))+.19*Math.max(0,sin(x+k)));
 const bx=v('bx'),foot=Math.max(reach(bx+v('lLx'),v('kL')),reach(bx+v('lRx'),v('kR')));
 U.b.position.set(0,v('y')+foot*(1-v('lie')),v('z'));U.b.rotation.set(bx,v('by'),v('bz'));
 U.ch.rotation.set(v('cx'),v('cy'),v('cz'));U.head.rotation.set(v('hx'),v('hy'),0);
 U.aL.rotation.set(v('aLx'),v('aLy'),v('aLz'));U.aR.rotation.set(v('aRx'),v('aRy'),v('aRz'));U.fL.rotation.x=v('fL');U.fR.rotation.x=v('fR');
 U.lL.rotation.set(v('lLx'),0,v('lLz'));U.lR.rotation.set(v('lRx'),0,v('lRz'));U.kL.rotation.x=v('kL');U.kR.rotation.x=v('kR');
 if(S.sword){/* aim the fist: undo chest and arm, then point the blade */
  manQ.copy(U.ch.quaternion).multiply(U.aR.quaternion).multiply(U.fR.quaternion).invert();
  manQ.multiply(manQ2.setFromAxisAngle(manUp,v('wy'))).multiply(manQ2.setFromAxisAngle(manSide,PI/2-v('wp'))).multiply(manQ2.setFromAxisAngle(manUp,v('wr')));U.hR.quaternion.copy(manQ)}else U.hR.quaternion.set(0,0,0,1)};

const manFade=(m,v)=>{const u=m.userData;if(v){if(!u.solid)u.solid=[m.transparent,m.opacity];m.transparent=true;m.opacity=u.solid[1]*.3}else if(u.solid){[m.transparent,m.opacity]=u.solid;u.solid=null}m.needsUpdate=true};
const manDress=()=>{const v=P.veil>0;if(v!=MS.veil){MS.veil=v;man.traverse(o=>{if(o.material&&!!o.material.userData.solid!=v)manFade(o.material,v)})}
 if(S.job!==MS.job||S.rank!==MS.rank){MS.job=S.job;MS.rank=S.rank;for(const k in manGear){manGear[k].visible=k==S.job;manGear[k].scale.setScalar(1+((S.rank||1)-1)*.25)}U.sashM.color.set(S.job?JOBS[S.job].c:0xb0402f);if(S.job)U.sashM.color.multiplyScalar(.85)}
 blade.visible=S.sword;if(typeof swordLook=='function')swordLook(S.lvl,S.job)};

/* pose() runs every drawn frame */
const pose=dt=>{
 /* which clip: read new strikes and casts from the timers that combat.js sets */
 const cast=P.q>MS.q+.01?'castQ':P.e>MS.e+.01?'castE':P.r>MS.r+.01||skillCd()>MS.k+.01?'castR':null,swing=P.sw>MS.sw+.01,lifted=MS.live&&S.sword&&!MS.sword;
 MS.q=P.q;MS.e=P.e;MS.r=P.r;MS.k=skillCd();MS.sw=P.sw;MS.sword=S.sword;MS.live=run;MS.t+=dt;
 const clip=MAN_CLIPS[MS.clip],over=clip.keys&&MS.clip!='dead'&&MS.t>clip.keys[clip.keys.length-1][0];
 if(!run||P.rise>0){if(MS.clip!='wake')manPlay('wake');MS.t=run?2.6-P.rise:0}
 else if(P.dead){if(MS.clip!='dead')manPlay('dead')}
 else if(P.roll>0){if(MS.clip!='roll')manPlay('roll')}
 else if(lifted)manPlay('lift');else if(cast)manPlay(cast);else if(swing)manPlay('strike'+(S.sword?P.combo:0));
 else if(over||MS.clip=='dead'||MS.clip=='roll'||MS.clip=='wake'||(MS.clip=='lift'&&P.moving)){if(MS.clip!='free')manPlay('free')}

 /* facing, turning lean, walk weight */
 let da=((P.a-MS.a+PI)%(PI*2)+PI*2)%(PI*2)-PI;const st=da*(1-Math.exp(-32*dt));MS.a+=st;MS.turn=lerp(MS.turn,dt>0?clamp(st/dt,-6,6):0,1-Math.exp(-8*dt));
 MS.run=lerp(MS.run,P.moving&&!P.dead&&P.roll<=0?1:0,1-Math.exp(-13*dt));
 man.position.set(P.x,P.y,P.z);man.rotation.set(0,MS.a,0);

 /* target pose, then fade from the pose we were in */
 const now=MAN_CLIPS[MS.clip];manLocomotion(manFree,MS.run);
 if(MS.clip=='free')manGoal.set(manFree);else if(MS.clip=='roll')manRoll(manGoal,clamp(1-P.roll/.34,0,1));
 else{manSample(now.keys,MS.t*(MS.clip.startsWith('strike')?1+stat.agi*.012:1),manGoal);if(now.move&&MS.run>.001)for(let i=0;i<=MAN_LOWER;i++)manGoal[i]=lerp(manGoal[i],manFree[i],MS.run)}
 const u=now.fade?smooth(0,now.fade,MS.t):1;for(let i=0;i<MAN_N;i++)manCur[i]=lerp(manFrom[i],manGoal[i],u);
 manApply(manCur);
 /* a flinch on top of whatever he is doing */
 if(P.hurt>0&&!P.dead){const h=P.hurt*P.hurt;U.ch.rotation.x-=.4*h;U.ch.rotation.z+=.18*h;U.head.rotation.x-=.35*h;U.aL.rotation.z+=.5*h;U.b.position.z-=.12*h}
 U.tail.rotation.set(clamp(MS.run*(.85+sin(perf*17)*.14)-U.b.rotation.x*.6*(MS.clip!='roll'),-1,1.1)+sin(perf*1.7)*.05,0,.08+sin(perf*2.3)*.05+MS.run*sin(perf*11)*.12);
 manDress();if(dyer.visible)dyerPose(dt)};

/* ---------- the last survivor ----------
   He sits against a fallen stone by the gate, one leg out, his book under his hand. */
const dyerSeat=new T.Group();island.add(dyerSeat);dyerSeat.position.set(DYER.x,ground(DYER.x,DYER.z),DYER.z);dyerSeat.rotation.y=-.5;
mesh(manBake([[box(1.5,1.25,.6),0x5a4a66,0,.45,-.62,-.22,0,.05],[box(.7,.5,.6),0x4c3e58,.95,.12,-.5,.2,.5,.1],[ico(.3),0x6b5b78,-.95,.08,-.35],[box(.5,.12,.06),0x7a4a86,-.2,.8,-.38,-.22,0,.4]]),M(0xffffff,{vertexColors:true}),0,0,0,dyerSeat).receiveShadow=true;
solid(DYER.x+sin(-.5)*-.6,DYER.z+cos(-.5)*-.6,.75);
const dyer=makeMan(0x8d8574,0x4c4a44,0xc9c4ba,0xb98d74,true);dyer.visible=false;island.add(dyer);dyer.position.copy(dyerSeat.position);dyer.rotation.y=-.5;
/* his book, and the snapped sword he carried */
const dyerBook=mesh(manBake([[box(.34,.03,.44),0x7b2f2a,0,.0,0],[box(.31,.07,.41),0xe9dcbc,.01,.05,0],[box(.34,.03,.44),0x7b2f2a,0,.1,0],[box(.05,.13,.44),0x5c211d,-.165,.05,0],[box(.12,.02,.12),0xd9a441,.02,.12,0,0,PI/4]]),dyer.userData.mat,.5,.03,.38,dyer);dyerBook.rotation.y=.35;
mesh(manBake([[cyl(.03,.035,.26,5),0x4d3223,0,.62,0],[box(.32,.05,.08),0x8a7a5a,0,.48,0],[box(.09,.46,.03),0x8b97a0,0,.24,0],[ico(.045),0x8a7a5a,0,.77,0]]),dyer.userData.mat,-.78,-.02,.3,dyer).rotation.set(.12,.5,.24);
const DS={gone:0,look:0};
{const d=dyer.userData;d.b.position.set(0,.17,-.08);d.b.rotation.set(-.32,0,.04);d.lL.rotation.set(-1.25,0,.16);d.kL.rotation.x=.08;d.lR.rotation.set(-2,0,-.12);d.kR.rotation.x=1.45;
 d.aL.rotation.set(-.35,.1,.42);d.fL.rotation.x=-.35;d.aR.rotation.set(-.55,.35,-.1);d.fR.rotation.set(-1.45,0,.55);d.tail.rotation.x=-1.1;d.tail.scale.setScalar(.7)}
const dyerPose=dt=>{const d=dyer.userData,near2=hypot(P.x-dyer.position.x,P.z-dyer.position.z)<6,k=1-Math.exp(-2.2*dt);
 DS.gone=lerp(DS.gone,S.book?1:0,k*.6);DS.look=lerp(DS.look,near2&&!S.book?1:0,k);dyerBook.visible=!S.book;
 /* short breath in, long breath out, now and then a shudder */
 const live=1-DS.gone,t=(perf%3.6)/3.6,br=(t<.3?smooth(0,.3,t):1-smooth(.3,.85,t))*live,sh=Math.max(0,sin(perf*.53)-.93)*14*sin(perf*31)*live;
 d.ch.rotation.set(.16-br*.09+DS.gone*.22+sh*.02,0,.05+DS.gone*.12);d.ch.scale.set(1+br*.025,1,1+br*.07);
 const a=((atan2(P.x-dyer.position.x,P.z-dyer.position.z)+.5+PI*3)%(PI*2))-PI;
 d.head.rotation.set(lerp(.52,.0,DS.look)*live+DS.gone*.9-br*.07,clamp(a,-.8,.8)*DS.look,lerp(.2,.06,DS.look)+DS.gone*.18);
 d.aL.rotation.z=.42+br*.03;d.fR.rotation.x=-1.45+br*.06};
