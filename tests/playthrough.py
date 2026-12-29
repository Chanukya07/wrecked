"""Plays Wrecked from the beach to the ship home, without a person and faster than real time.

Run:   pip install playwright && playwright install chromium      (or have Google Chrome installed)
       python3 tests/playthrough.py                               four lives: flame, frost, a hidden job and no power
       python3 tests/playthrough.py nature none --seed 4          choose the lives: a power, a hidden job, or none
       python3 tests/playthrough.py --checks                      only the short physics and state checks

It prints level, deaths and minutes played at floors 1, 10, 20, 30, 40 and 50 for every life, and exits
with 1 if a life does not end on the ship or the page reports an error.
The player it imitates is middling: about .35 s to notice a warning, and one warning in five missed
altogether (--react and --miss change that).
Minutes are fight time (the game's own clock); reading windows would come on top.
three.js comes from the CDN that index.html names, or from --three FILE when there is no network.
"""
import argparse, os, shutil, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BOT = r"""
self.bot=(()=>{
 const B={job:null,skipFirst:false,react:.3,miss:.125,marks:{},fights:[],kinds:{},log:[],seen:new WeakMap(),side:0,sideT:0,still:0,lx:0,lz:0,where:'',t0:0};
 const steer=a=>{if(a===null){stick.x=stick.y=0;return}const q=camA+PI-a;stick.x=sin(q);stick.y=-cos(q)};
 const go=(x,z)=>{let a=atan2(x-P.x,z-P.z);if(B.sideT>0)a+=B.side;steer(a)};
 const click=q=>{const b=document.querySelector(q);b&&b.click();return !!b};
 /* windows, handled through the same buttons a player presses */
 const windows=()=>{if(modal=='cat'){const l=catList(),k=catMode=='second'?(l.includes(B.second)?B.second:l[l.length-1]):catMode!='view'&&!B.skipFirst&&l.includes(B.job)?B.job:null;if(k)choose(k),$('take').click();else $('skip').click();B.skipFirst=false}
  else if(modal=='sys'){uiEven();close()}
  else if(modal=='book'){if(!click('#book .next'))click('#book .row button:last-child')}
  else if(modal=='end'){if($('end').querySelector('h2').textContent=='Home'){B.home=true;close()}else click('#end .row button')}};
 /* every warning on the ground, as the player sees it */
 const threats=()=>{const l=[];for(const f of FX){if(!f.sim)continue;const o=f.o,u=o.userData,left=f.l-.06;let t=null;
   if(u.band)t={x:o.position.x,z:o.position.z,r0:u.band[0],r:u.band[1]};
   else if(u.dry)t={flood:u.dry.dry,r:u.dry.r};
   else if(o.isGroup&&o.children[0]&&o.children[0].material&&o.children[0].material.uniforms&&o.children[0].renderOrder==6)t={x:o.position.x,z:o.position.z,r:o.children[0].material.uniforms.r?o.children[0].material.uniforms.r.value:o.children[0].geometry.boundingSphere?.radius||3};
   if(!t)continue;let s=B.seen.get(o);if(!s){s={at:clock,miss:random()<B.miss};B.seen.set(o,s)}if(s.miss||clock-s.at<B.react)continue;t.left=left;l.push(t)}return l};
 const inside=(t,x,z,m=.55)=>{if(t.flood)return !t.flood.some(d=>hypot(x-d.x,z-d.z)<t.r-.2);const d=hypot(x-t.x,z-t.z);return d<t.r+m&&!(t.r0&&d<t.r0-m)};
 const flee=()=>{const l=threats().filter(t=>inside(t,P.x,P.z));if(!l.length)return false;const all=threats(),soon=Math.min(...l.map(t=>t.left));
  let best=null,bs=1e9;for(let i=0;i<16;i++)for(const q of[1.5,3,5,8,12]){const a=i*PI/8,x=P.x+sin(a)*q,z=P.z+cos(a)*q;if(!canStand(x,z)||physDepth(x,z,.4)>0)continue;let s=q;for(const t of all)if(inside(t,x,z))s+=30;if(s<bs){bs=s;best=a}}
  if(best===null)return false;steer(best);if(soon<.24&&P.rcd<=0)dodge();return true};
 const shotsNear=()=>{for(const s of shots){if(s.mine)continue;const dx=P.x-s.x,dz=P.z-s.z,v=hypot(s.vx,s.vz)||1,al=(dx*s.vx+dz*s.vz)/v;if(al<0||al>v*.3)continue;if(abs(dx*s.vz-dz*s.vx)/v>s.r+.45)continue;let k=B.seen.get(s);if(!k){k={miss:random()<B.miss*2};B.seen.set(s,k)}if(!k.miss){if(P.rcd<=0){steer(atan2(s.vz,-s.vx));dodge()}else if(!P.air)jump();return}}};
 const fight=e=>{const d=hypot(e.x-P.x,e.z-P.z),gap=d-e.r;B.kinds[e.k]=(B.kinds[e.k]||0);
  if(S.job){const J=JOBS[S.job];if(S.lvl>=5&&P.r<=0&&S.mp>=J.r[2]&&gap<8&&(e.boss||mobs.filter(m=>m.st!='idle').length>1||e.hp>e.max*.6))castR();if(P.e<=0&&S.mp>=J.e[2]&&gap<(S.job=='nature'?3.5:11)&&(S.job!='nature'||S.hp<maxHp()*.8||S.mp>maxMp()*.7))castE();
   const can=k=>S.lvl>=SKILL_LV[k]&&P[k]<=0&&S.mp>=J[k][2],hot=e.boss||mobs.filter(m=>m.st!='idle').length>2;if(hot&&gap<9){if(can('k3'))castSkill('k3');else if(can('k2'))castSkill('k2');else if(can('k1'))castSkill('k1')}
   if(S.job2&&P.e>.5&&P.off.e<=0&&S.mp>20&&random()<.3)swapJob()}
  if(S.sword&&P.q<=0&&S.mp>(S.job?40:9)&&gap>2&&gap<12)wave();
  if(gap<2.1){if(random()<.75)strike();if(gap<1)steer(null);else go(e.x,e.z)}else go(e.x,e.z)};
 const mark=k=>{if(!B.marks[k])B.marks[k]={level:S.lvl,deaths:S.deaths,kills:S.kills,min:+(S.time/60).toFixed(1)}};
 const near1=()=>{let b=null,q=1e9;for(const e of mobs){const d=hypot(e.x-P.x,e.z-P.z)-(e.st=='idle'?0:6);if(d<q){q=d;b=e}}return b};
 const think=()=>{
  const at=S.mode+S.floor;if(at!=B.where||(P.dead&&B.t0)){if(B.where!=at){B.t0=S.time;B.where=at;B.d0=S.deaths;if(S.mode=='tower'&&(S.floor==1||S.floor%10==0))mark('floor '+S.floor)}}
  if(S.lvl>=10)mark('level 10');
  if(P.dead||P.rise>0){steer(null);return}
  /* people look around: a breath after each kill, longer on a new floor, and not every press is on time */
  if(S.kills!=B.kills){B.kills=S.kills;if(!mobs.some(m=>m.st!='idle'))B.look=rnd(1,3)}
  if(S.floor!=B.fl){B.fl=S.floor;B.look=1.5}
  if((B.look-=.1)>0&&!mobs.some(m=>m.st!='idle'&&hypot(m.x-P.x,m.z-P.z)<9)){steer(null);return}
  /* stuck against something: go round it for a moment */
  if(hypot(stick.x,stick.y)>.5&&P.roll<=0&&P.sw<=0&&hypot(P.x-B.lx,P.z-B.lz)<.25)B.still++;else B.still=0;B.lx=P.x;B.lz=P.z;if(B.still>3&&B.sideT<=0){B.side=(random()<.5?-1:1)*rnd(.8,1.9);B.sideT=rnd(.4,1.1);B.still=0}
  if(B.sideT>0)B.sideT-=.1;
  if(flee())return;shotsNear();
  for(const i of S.bag){const o=S.gear[i.s];if(!o||i.r>o.r||(i.r==o.r&&i.l>o.l+6)){lootWear(i);break}}
  if(S.pts>2&&S.sys&&!mobs.some(m=>m.st!='idle')){status();return}
  if(S.sys&&!S.job&&B.job&&S.lvl>=(HIDDEN.includes(B.job)?10:B.wait||1)){catalog();return}
  const u=findUse(),e=near1();
  if(S.mode=='tower'){
   if(mobs.length)return fight(e);
   if(portal||shipOut){if(B.t0>=0&&S.floor%10==0&&B.marks['won '+S.floor]===undefined)B.marks['won '+S.floor]={sec:round(S.time-(B.foughtAt||B.t0)),tries:S.deaths-B.d0+1};if(u&&!u[0].startsWith('Return'))return u[1]();return go(0,portal?-19.6:-21.5)}
   if(floorJob&&floorJob.k=='rest'&&!floorJob.done){if(u&&u[0].startsWith('Blessing'))return u[1]();return go(0,-5.4)}
   return steer(null)}
  B.foughtAt=0;
  if(!S.sword){if(u&&u[0].startsWith('Lift'))return u[1]();return go(SWORD.x,SWORD.z+2)}
  if(S.lvl>=10){if(e&&e.st!='idle'&&hypot(e.x-P.x,e.z-P.z)<7)return fight(e);if(!S.book){if(u&&u[0].startsWith('Kneel'))return u[1]();return P.z>-22?go(islePath(P.z-6),P.z-6):go(DYER.x-1,DYER.z+1.6)}if(u&&u[0].startsWith('Enter'))return u[1]();return P.z>-26?go(islePath(P.z-6),P.z-6):go(0,GATE.z+5)}
  /* rest when hurt, otherwise hunt where the monsters match */
  const hunting=mobs.some(m=>m.st!='idle');if(!hunting&&S.hp<maxHp()*.55)return steer(null);
  if(S.sys&&!(e&&e.st!='idle')&&!B.lost){const q=questGoal();if(u&&/crate|beacon/.test(u[0]))return u[1]();if(q&&q[1]){B.errand=B.errand==null||B.goalAt!=q[1]?S.time:B.errand;B.goalAt=q[1];if(S.time-B.errand<70)return go(q[1].x,q[1].z)}}
  const z=clamp(62-(S.lvl-1)*9.6,-26,60),d=e?hypot(e.x-P.x,e.z-P.z):99;
  if(e&&(e.st!='idle'||(d<26&&e.lvl<=S.lvl+1&&e.lvl>=S.lvl-2)))return fight(e);
  if(abs(P.z-z)>3){const n=P.z+clamp(z-P.z,-6,6);return go(islePath(n),n)}
  return go(islePath(P.z)+sin(S.time*.2)*16,z)};
 B.run=sec=>{const end=S.time+sec;let guard=0;while(S.time<end&&!B.home&&guard++<sec*80){if(modal){windows();continue}if(guard%6==0)think();
   if(S.mode=='tower'&&P.p0===undefined)0;tick(1/60,false);if(!isFinite(P.x+P.y+P.z+S.hp+S.mp+S.xp))throw Error('not a number');if(P.dead&&S.mode=='tower'&&S.floor%10==0)B.foughtAt=0}
  if(S.mode=='tower'&&S.floor%10==0&&0)0;
  return{home:!!B.home,lvl:S.lvl,mode:S.mode,floor:S.floor,deaths:S.deaths,min:+(S.time/60).toFixed(1),z:round(P.z),hp:round(S.hp),marks:B.marks,dead:P.dead,modal}};
 return B})();
"""

CHECKS = r"""
(()=>{const bad=[],ok=(n,v)=>{if(!v)bad.push(n)},run=(s,hz=60)=>{for(let i=0;i<s*hz;i++)tick(1/hz,false)},shut=()=>{if(modal)close()},btn=()=>document.querySelector('#end .row button').click();
 const clean=o=>{shut();for(const k in keys)keys[k]=false;clearMobs();timers.length=0;dropShots();S=Object.assign(fresh(),o);buildActs();setLook();place(START);P.rise=0;P.inv=P.cd=P.rcd=P.q=P.e=P.r=P.k1=P.k2=P.k3=P.veil=0;for(const k in P.off)P.off[k]=0;skillOff();skillSaved=0;spawnT=1e9};
 run(4);
 /* the same walk, dodge and jump at any frame rate */
 {const r=[24,30,60,144].map(hz=>{clean({});camA=0;lastLook=1e9;keys.KeyD=true;run(1.5,hz);keys.KeyD=false;dodge();run(.6,hz);jump();let top=0;for(let i=0;i<hz;i++){tick(1/hz,false);top=Math.max(top,P.y-ground(P.x,P.z))}return[P.x,P.z,top]});lastLook=-9;ok('frame rate '+JSON.stringify(r),r.every(a=>hypot(a[0]-r[2][0],a[1]-r[2][1])<.12&&a[2]>1.1))}
 /* wander, dash and jump over the whole island: never inside a solid, out at sea, under ground or trapped */
 clean({sword:true,sys:true});{let deep=0,off=0,trapped=0;for(let r=0;r<120;r++){let x,z;do{x=rnd(-105,105);z=rnd(-60,105)}while(!canStand(x,z)||physDepth(x,z,.4)>0);place({x,z});lastLook=1e9;keys.KeyW=true;for(let i=0;i<200;i++){if(i%45==0)dodge();if(i%70==30)jump();if(i%50==0)camA=random()*7;tick(1/60,false);deep=Math.max(deep,physDepth(P.x,P.z,.4));if(!canStand(P.x,P.z)||P.y<ground(P.x,P.z)-.2)off++}
   let far=0;const a=P.x,b=P.z;for(let k=0;k<8;k++){camA=k*PI/4;run(.6);far=Math.max(far,hypot(P.x-a,P.z-b))}if(far<1)trapped++}keys.KeyW=false;lastLook=-9;ok('in a solid '+deep,deep<.05);ok('off the island '+off,!off);ok('trapped '+trapped,!trapped)}
 /* a key pressed a little early still counts, and nothing hurts him inside a dodge */
 clean({sword:true,sys:true});dodge();ok('dodging',P.roll>0);strike();ok('buffered',P.buf=='strike');hurt(50);ok('dodge is safe',S.hp==100);let struck=false;for(let i=0;i<40;i++){tick(1/60,false);struck=struck||P.sw>0}ok('early strike is kept',struck);
 /* death: at once, in a dash, in the air, with a window about to open, on a warden's floor */
 for(const[name,f]of[['plain',()=>{}],['dash',()=>dodge()],['air',()=>{jump();run(.2)}],['window',()=>later(.4,()=>P.dead||status())]]){clean({sword:true,sys:true});f();P.inv=0;hurt(9999);ok('dies '+name,P.dead);run(2);ok('box '+name,modal=='end');btn();run(.3);ok('up '+name,!P.dead&&!modal&&S.hp>50)}
 clean({sword:true,sys:true,book:true,lvl:12,hinted:true});for(const n of[10,20,30,40,50]){enterFloor(n);run(2);P.inv=0;hurt(99999);run(2);ok('box '+n,modal=='end');btn();ok('again '+n,S.floor==n&&mobs.length==1&&!P.dead)}
 /* the first kill opens the catalog even if he falls with it; skip now, choose later */
 clean({sword:true});const g=spawn('gloop',P.x,P.z-2,1);hitMob(g,999);P.inv=0;hurt(9999);run(2);ok('fell first',modal=='end');btn();run(1.5);ok('catalog waits',modal=='cat');$('skip').click();run(1);ok('system',modal=='sys'&&S.sys);close();catalog();ok('catalog again',modal=='cat');choose('storm',false);$('take').click();ok('storm',S.job=='storm'&&!modal);run(1);ok('no second system window',!modal);
 /* windows in the middle of things; keys do not stick */
 dodge();keys.KeyW=true;status();ok('keys freed',!keys.KeyW);const t=S.time;run(1);ok('time stands',S.time==t);close();run(.5);ok('dash ends',P.roll<=0);keys.KeyA=true;dispatchEvent(new Event('blur'));ok('focus lost',!keys.KeyA);
 /* warnings and timers do not follow him to the next floor; a timer may change the floor */
 S.book=true;enterFloor(3);later(.2,()=>enterFloor(4));later(.2,()=>hurt(9999));later(.1,()=>0);run(1);ok('timers cleared',S.floor==4&&!P.dead&&timers.length==0);
 /* every skill of every job, among ordinary monsters and against a warden: it hits something or helps him, and leaves nothing behind */
 for(const j in JOBS){clean({sword:true,sys:true,book:true,lvl:30,mag:40,job:j,rank:1.4,rankName:'Epic',asked:true});
  for(const fl of[4,10])for(const k of SKILLS){enterFloor(fl);run(1.2);place({x:mobs[0].x*.8,z:mobs[0].z+mobs[0].r+2.5});for(const e of mobs){e.hp=e.max=1e7;e.cd=99}S.hp=maxHp()*.5;S.mp=maxMp();for(const n of SKILLS)P[n]=0;const f=mobs[0],n0=scene.children.length,hp=mobs.reduce((a,e)=>a+e.hp,0);P.a=atan2(f.x-P.x,f.z-P.z);
   P.inv=99;k=='e'?castE():k=='r'?castR():castSkill(k);const paid=S.mp<maxMp()-5;run(1);const buff=skillBuff.shield>0||skillBuff.bark>0||skillBuff.blade>0||skillBuff.over>0||P.veil>0||S.hp>maxHp()*.6||mobs.some(e=>e.st=='stun'||e.ice>0);run(3);const dealt=hp-mobs.reduce((a,e)=>a+e.hp,0);ok(`${j} ${k} on ${fl}: paid ${paid}, dealt ${dealt}`,paid&&(dealt>0||buff));
   run(20);skillAllies.forEach(a=>a.t=0);run(6);ok(`${j} ${k} leaves ${scene.children.length-n0} behind`,scene.children.length-n0<=1&&!skillZones.length);shut()}}
 /* leaving in the middle of a lasting skill */
 clean({sword:true,sys:true,book:true,lvl:30,mag:40,job:'star',job2:'frost',rank:2.2,rankName:'Hidden',rank2:1.7,rankName2:'Legendary',asked:true});enterFloor(4);run(1);castSkill('k1');castSkill('k2');swapJob();ok('swapped',S.job=='frost'&&S.rank==1.7&&P.k1<=0&&P.off.k1>0);castSkill('k3');run(.5);enterFloor(5);run(.2);ok('areas end with the floor',!skillZones.length);swapJob();ok('cooldowns kept',P.k1>5);P.inv=0;hurt(9e9);run(2);btn();ok('falls with two jobs',!P.dead);
 /* the second job at level 10, and the hidden ones for those who never chose */
 clean({sword:true,sys:true,lvl:9,job:'flame',rank:1,rankName:'Common'});run(2.5);ok('no second job yet',!modal);S.lvl=10;run(2.5);ok('second job offered',modal=='cat'&&catMode=='second'&&!catList().includes('flame'));choose('flame',false);choose('storm',false);$('take').click();ok('second job taken',S.job=='flame'&&S.job2=='storm'&&S.rank2==1&&!modal);catalog();ok('powers in view',catMode=='view');close();
 clean({sword:true,sys:true,lvl:10});run(2.5);ok('hidden jobs offered',modal=='cat'&&catMode=='hidden'&&catList().length==3);$('skip').click();run(3);ok('offered once',!modal);catalog();choose('time',false);$('take').click();ok('hidden job',S.job=='time'&&S.rank==2.2);run(2.5);ok('then a second',catMode=='second'&&modal=='cat');choose('nature',false);$('take').click();ok('legendary second',S.rank2==1.7);
 P.inv=0;S.hp=5;hurt(9999);ok('time takes it back',!P.dead&&S.hp>50);P.inv=0;S.hp=5;hurt(9999);ok('only once a minute',P.dead);run(2);btn();
 {const m=mend(JSON.parse(JSON.stringify(S)));ok('two jobs saved',m.job=='time'&&m.job2=='nature'&&m.rank==2.2&&m.rank2==1.7);ok('old save',mend({lvl:12,sword:true,sys:true,job:'frost',rankName:'Rare'}).job2===null)}
 /* past the King: the stair goes on, with wardens in the right places */
 S.won=true;for(const n of[51,53,55,57,58,60,90,100,137]){enterFloor(n);run(.3);ok('endless '+n,mobs.length>0||jobAt(n)=='rest');if(n%10==0)ok('warden '+n,mobs[0].boss&&!mobs[0].final&&mobs[0].n==BOSSES[flLook(n)])}ok('deep save',mend({...S,floor:137,best:137,won:true}).floor==137);
 /* loot: drops, wearing, breaking, and what each piece does */
 clean({sword:true,sys:true,lvl:20});for(const k in GEAR)for(const r of[0,1,2]){const i=gearMake(k,r,20);ok('item '+k,i.v>0&&gearName(i).length>8&&gearText(i).includes(i.v)&&gearMend(JSON.parse(JSON.stringify(i))).v==i.v)}
 {const h=maxHp(),d=swordDmg();lootTake(gearMake('def',2,20));ok('worn at once',S.gear.ring&&maxHp()>h);lootTake(gearMake('str',2,20));ok('second goes in the bag',S.bag.length==1);lootWear(S.bag[0]);ok('swapped rings',S.gear.ring.k=='str'&&S.bag[0].k=='def'&&swordDmg()>d&&maxHp()==h&&S.hp<=maxHp());const x=S.xp+S.lvl*1e6;lootBreak(S.bag[0]);ok('broken for experience',!S.bag.length&&S.xp+S.lvl*1e6>x);
  for(let i=0;i<20;i++)lootTake(gearMake('keen',0,5));ok('bag has an end',S.bag.length<=BAG_MAX);press('KeyI');ok('gear opens',modal=='gear');press('KeyI');ok('gear closes',!modal);lootDrop(gearMake('burn',1,9),P.x+.5,P.z);run(1);ok('picked up',!drops.length);S.gear={charm:gearRelic('pearl',9)};lootPearl=0;P.inv=0;const p=S.hp;hurt(30);ok('pearl',S.hp==p);
  const m=mend(JSON.parse(JSON.stringify({...S,bag:[{k:'constructor',r:1,l:2},{k:'str',r:9},null,{k:'str',r:1,l:5,v:99999}],gear:{ring:{k:'keen',r:1,l:3}}})));ok('bad items thrown out',m.bag.length==1&&m.bag[0].v<20&&!m.gear.ring)}
 /* errands on the island */
 clean({sword:true,sys:true,lvl:3,hinted:true});for(let i=0;i<3;i++){place({x:CRATES[i].x,z:CRATES[i].z+(CRATES[i].z>80?-1.6:1.6)});const u=findUse();ok('crate '+i,u&&u[0]=='Open the crate');if(u)u[1]()}run(1);ok('all crates',S.qc==7);
 clearMobs();S.lvl=8;for(let i=0;i<3;i++){const b=BEACONS[i],a=[0,1,2,3,4,5].find(a=>canStand(b.x+sin(a)*2.2,b.z+cos(a)*2.2)&&physDepth(b.x+sin(a)*2.2,b.z+cos(a)*2.2,.4)<=0);place({x:b.x+sin(a)*2.2,z:b.z+cos(a)*2.2});const u=findUse();ok('beacon '+i,u&&u[0]=='Light the beacon');if(u)u[1]();clearMobs();shut()}ok('all beacons',S.qb==7);
 place({x:LAIR.x+9,z:LAIR.z+4});run(.3);const jack=jackHere();ok('Jack',!!jack);if(jack){P.inv=9;hitMob(jack,1e9);run(2);ok('Jack falls',S.ql&&(S.gear.charm?.k=='compass'||S.bag.some(i=>i.k=='compass')||drops.some(d=>d.i.k=='compass')))}run(3);ok('Jack stays dead',!jackHere());
 /* tasks in the tower end the way they should */
 S.book=true;S.asked=S.hinted=true;enterFloor(7);run(.3);floorJob.t=.05;P.inv=99;run(.3);ok('Magpie flies',!mobs.some(e=>e.K.thief)&&mobs.length>0);enterFloor(8);run(9);ok('seals stay put',mobs.filter(e=>e.K.still).every(e=>abs(hypot(e.x,e.z)-14)<.01));enterFloor(3);P.inv=99;const m0=floorJob.t;run(5);ok('the bell nears',floorJob.t<m0-4&&!portal);
 {const c=codeMake(),l=S.lvl;ok('save code',codeRead(c).lvl==l&&codeRead('junk')===null&&codeRead(CODE_HEAD+'%%')===null)}
 /* pause and settings: time stands still, choices are kept, bad ones are mended */
 clean({sword:true,sys:true});press('KeyP');ok('paused',modal=='menu');const t0=S.time;run(1);ok('nothing moves',S.time==t0);{const r=$('set-look');r.value=200;r.oninput();r.onchange();$('set-shake').click();$('set-quality-fast').click()}ok('settings kept',set.look==200&&JSON.parse(localStorage.getItem(SET_KEY)).look==200&&qLevel==Q_STEPS.length-1&&!qGov.on);press('Escape');ok('resumed',!modal);run(.2);ok('time runs',S.time>t0);Object.assign(set,SET_DEFAULT);setSave();
 /* a controller: walk, strike, jump, skills, pause, and moving through a window */
 {const g={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))},real=navigator.getGamepads;Object.defineProperty(navigator,'getGamepads',{value:()=>[g],configurable:true});
  const tap=i=>{g.buttons[i]={pressed:true,value:1};padStep(.016);tick(.016,false);g.buttons[i]={pressed:false,value:0};padStep(.016);tick(.016,false)},x=P.x,z=P.z;
  g.axes[1]=-1;for(let i=0;i<40;i++){padStep(.016);tick(.016,false)}ok('pad walks',hypot(P.x-x,P.z-z)>1.5);g.axes[1]=0;padStep(.016);ok('pad stops',stick.y===0);const c=camA;g.axes[2]=1;padStep(.1);g.axes[2]=0;ok('pad looks',camA<c);
  tap(2);ok('pad strikes',P.sw>0||P.cd>0);ok('strike let go',!keys.KeyJ);run(1);tap(1);ok('pad dodges',P.roll>0);run(1);tap(9);ok('pad pauses',modal=='menu');const f=document.activeElement;tap(13);ok('pad moves on',document.activeElement!==f&&$('menu').contains(document.activeElement));tap(1);ok('pad back',!modal);tap(8);ok('pad status',modal=='sys');tap(1);ok('pad closes',!modal);
  Object.defineProperty(navigator,'getGamepads',{value:real,configurable:true});padStep(.016)}
 /* the level 10 survivor */
 clean({sword:true,sys:true,lvl:10});place({x:DYER.x-1,z:DYER.z+2});const u=findUse();ok('survivor',u&&u[0].startsWith('Kneel'));if(u)u[1]();for(let i=0;i<20&&modal;i++)(document.querySelector('#'+modal+' .next')||document.querySelector('#'+modal+' .row button:last-child')).click();ok('book',S.book&&!modal);
 place({x:0,z:GATE.z+5});ok('gate',findUse()&&findUse()[0].startsWith('Enter'));
 /* every floor: opens, clears, leads on */
 for(let n=1;n<=50;n++){enterFloor(n);run(.4);ok('monsters '+n,mobs.length>0||jobAt(n)=='rest');if(floorJob&&floorJob.k=='rest'){place({x:0,z:-5.5});const u=findUse();ok('blessing '+n,u&&u[0].startsWith('Blessing'));if(u)u[1]()}if(floorJob&&floorJob.k=='hold')floorJob.t=.1;for(let i=0;i<9&&mobs.length;i++){for(const e of[...mobs])hitMob(e,1e9);P.inv=9;run(.2)}run(1);ok('cleared '+n,n<50?portal:shipOut);S.hp=maxHp();shut()}
 place({x:0,z:-21.4});const h=findUse();ok('ship',h&&h[0].startsWith('Take the ship'));if(h)h[1]();ok('home',modal=='end'&&S.won);close();
 leave;enterFloor(7);run(.3);for(const e of[...mobs])hitMob(e,1e9);P.inv=9;run(1.5);leave();place({x:0,z:GATE.z+5});ok('climb is remembered',S.best==51);
 /* saves: round trip, broken values, an empty life */
 clean({sword:true,sys:true,lvl:7,mode:'island'});save();ok('saved',load()&&load().lvl==7);const m=mend({lvl:'x',hp:null,job:'pirate',floor:900,mode:'tower',xp:-5});ok('mended',m.lvl==1&&m.hp>0&&m.job===null&&m.floor==50&&m.sword);
 for(const s of[{lvl:6,sword:true,sys:true},{lvl:20,sword:true,sys:true,book:true,mode:'tower',floor:20,hp:0},{lvl:1,sword:true}]){clean({});begin(s);run(1);shut();ok('continue '+JSON.stringify(s),run&&!P.dead&&S.hp>0&&S.lvl==s.lvl)}
 clean({});begin(null);ok('start over',S.lvl==1&&!S.sword&&P.rise>0&&S.mode=='island');run(4);ok('awake',P.rise<=0);
 shut();return bad})()
"""


def open_page(p, three):
    exe = next((shutil.which(n) for n in ('google-chrome', 'chromium', 'chromium-browser') if shutil.which(n)), None)
    b = p.chromium.launch(executable_path=exe, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    page = b.new_page(viewport={'width': 640, 'height': 400})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'ERR_' not in m.text else None)
    if three:
        page.route('**/three.min.js', lambda r: r.fulfill(path=three, content_type='text/javascript'))
    page.route('**/fonts.g*/**', lambda r: r.abort())
    page.goto('file://' + ROOT + '/index.html')
    page.wait_for_timeout(2500)
    # from here on only the test moves time, and nothing is drawn; sound stays off
    page.evaluate("self.requestAnimationFrame=()=>0;R.render=()=>{};localStorage.clear();muted=true;1")
    page.wait_for_timeout(200)
    return b, page, errors


def main():
    a = argparse.ArgumentParser()
    a.add_argument('lives', nargs='*', default=['flame', 'frost', 'grave', 'none'])
    a.add_argument('--seed', type=int, default=1)
    a.add_argument('--three')
    a.add_argument('--react', type=float, default=.35, help='seconds before a warning is noticed')
    a.add_argument('--miss', type=float, default=.2, help='share of warnings missed altogether')
    a.add_argument('--hard', action='store_true', help='play the lives in Hard mode')
    a.add_argument('--checks', action='store_true')
    a.add_argument('--hours', type=float, default=6, help='give up after this many hours of play')
    o = a.parse_args()
    if not o.three and os.path.exists(ROOT + '/package/build/three.min.js'):
        o.three = ROOT + '/package/build/three.min.js'
    failed = False
    with sync_playwright() as p:
        b, page, errors = open_page(p, o.three)
        page.evaluate("$('go').click()")
        bad = page.evaluate(CHECKS)
        print('checks:', 'all passed' if not bad and not errors else bad + errors, flush=True)
        failed |= bool(bad or errors)
        b.close()
        for job in ([] if o.checks else o.lives):
            b, page, errors = open_page(p, o.three)
            page.evaluate("s=>{let v=s*7919+1;Math.random=()=>{v=v+0x6D2B79F5|0;let t=Math.imul(v^v>>>15,1|v);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}", o.seed)
            page.evaluate(BOT)
            page.evaluate("([j,r,m,h])=>{bot.job=j=='none'?null:j;bot.react=r;bot.miss=m;hardPick=h;$('go').click()}", [job, o.react, o.miss, o.hard])
            start, r = time.time(), None
            while True:
                r = page.evaluate("bot.run(120)")
                if r['home'] or r['min'] > o.hours * 60 or errors:
                    break
            print(f"\n{job}: {'home' if r['home'] else 'NOT home, floor %s' % r['floor']} at level {r['lvl']}, {r['deaths']} deaths, {r['min']} minutes  ({time.time() - start:.0f} s to run)")
            for k, m in r['marks'].items():
                print(f"  {k:9}", '  '.join(f'{n} {v}' for n, v in m.items()))
            if errors:
                print('  errors:', errors[:5])
            failed |= not r['home'] or bool(errors)
            sys.stdout.flush()
            b.close()
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
