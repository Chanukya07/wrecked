'use strict';
/* ---------- windows ---------- */
const close=()=>{if(modal)$(modal).hidden=true;modal=null;frozen=false;document.body.classList.remove('windowed');canvas.focus()};
const open=id=>{if(modal)$(modal).hidden=true;modal=id;$(id).hidden=false;document.body.classList.add('windowed');$(id).scrollTop=0;for(const k in keys)keys[k]=false;stick.x=stick.y=0};
const btn=(t,f,c='')=>{const b=document.createElement('button');b.textContent=t;b.className=c;b.onclick=f;return b};

/* ---------- System window ---------- */
/* Each stat shows what it does right now, so a point is never spent blind. */
const STATS=[
 ['str','Strength',()=>`Sword hits for ${round(swordDmg())}`],
 ['agi','Agility',()=>`${round((.04+S.agi*.004+(S.job=='shadow'?.12:0))*100)}% critical hits, quicker feet`],
 ['mag','Magic',()=>(S.job?`Powers hit for ${round(magicDmg())}, `:'')+`${maxMp()} mana`],
 ['def','Defense',()=>`${maxHp()} health, blocks ${round(100-6000/(60+S.def*2.4))}% of damage`]];
/* n points into one stat; health and mana grow with their maximum */
const uiAdd=(k,n=1)=>{n=Math.min(n,S.pts);if(n<1)return;const h=maxHp(),m=maxMp();S.pts-=n;S[k]+=n;S.hp+=maxHp()-h;S.mp+=maxMp()-m};
const uiSpend=(k,n=1)=>{if(S.pts<1)return;uiAdd(k,n);beep(660,880,.1,'triangle',.2);save();uiStats(k)};
const uiEven=()=>{while(S.pts>0)uiAdd(STATS.map(s=>s[0]).sort((a,b)=>S[a]-S[b])[0]);chord([523,784],.2);save();uiStats('all')};
/* refresh numbers in place: the buttons survive, so holding one keeps working */
const uiStats=changed=>{const w=$('sys').firstElementChild,put=(q,t)=>w.querySelector(q).textContent=t,lost=document.activeElement;
 put('.hp',`${round(S.hp)} of ${maxHp()}`);put('.mp',`${round(S.mp)} of ${maxMp()}`);
 const p=w.querySelector('.pts');p.classList.toggle('none',!S.pts);p.firstElementChild.innerHTML=S.pts?`<b>${S.pts}</b> ${S.pts==1?'point':'points'} to spend`:'No points to spend. Each level brings three.';p.lastElementChild.hidden=S.pts<2;
 for(const[k,,f]of STATS){const r=w.querySelector(`.st[data-s=${k}]`);r.querySelector('small').textContent=f();r.children[1].textContent=S[k];r.children[2].disabled=!S.pts;r.children[3].style.visibility=S.pts>1?'':'hidden';if(changed==k||changed=='all'){r.classList.remove('up');void r.offsetWidth;r.classList.add('up')}}
 w.querySelector('.tip').hidden=!S.pts;
 if(!S.pts&&w.contains(lost)&&(lost.disabled||lost.hidden||lost.style.visibility=='hidden'))w.querySelector('.back').focus()};
let uiHold=0;
const uiHoldEnd=()=>{clearTimeout(uiHold);uiHold=0};
addEventListener('pointerup',uiHoldEnd);addEventListener('pointercancel',uiHoldEnd);addEventListener('blur',uiHoldEnd);
const status=first=>{if(!S.sword&&!S.sys)return say('Nothing answers. Not yet.');open('sys');const w=$('sys').firstElementChild,touch=document.body.classList.contains('touch');
 w.innerHTML=`<div class="top"><h2>${first?'System activated':'Status'}</h2><span>Level ${S.lvl}, ${S.job?S.rankName+' '+JOBS[S.job].n:'no job'}</span></div><dl><div><dt>Health</dt><dd class="hp"></dd></div><div><dt>Mana</dt><dd class="mp"></dd></div><div><dt>To level ${S.lvl+1}</dt><dd>${need(S.lvl)-S.xp} xp</dd></div></dl><div class="pts"><span></span><button class="quiet">Spend evenly</button></div>`
  +STATS.map(([k,n])=>`<div class="st" data-s="${k}"><span>${n}<small></small></span><b></b><button data-k="${k}" aria-label="Add a point to ${n}">+</button><button class="quiet" aria-label="Put all points in ${n}">All</button></div>`).join('')
  +`<p class="tip">${touch?'Hold + to keep adding.':'Hold + to keep adding, or press 1 to 4.'}</p><div class="row"></div>`;
 w.querySelector('.pts button').onclick=uiEven;
 w.querySelectorAll('.st').forEach(r=>{const k=r.dataset.s,plus=r.children[2];let byPointer=false;
  const again=()=>{if(modal!='sys'||!S.pts)return uiHoldEnd();uiSpend(k);uiHold=setTimeout(again,80)};
  plus.onpointerdown=e=>{if(e.button)return;byPointer=true;uiSpend(k);uiHoldEnd();uiHold=setTimeout(again,380)};
  plus.onpointerleave=uiHoldEnd;plus.oncontextmenu=e=>e.preventDefault();
  plus.onclick=()=>{if(!byPointer)uiSpend(k);byPointer=false}; /* keyboard and assistive tech */
  r.children[3].onclick=()=>uiSpend(k,S.pts)});
 const c=btn(S.mode=='tower'?'Back to the floor':'Back to the island',close,'back');w.querySelector('.row').append(c);uiStats();
 (S.pts&&!first?w.querySelector('[data-k]'):c).focus({preventScroll:true})};
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(modal=='sys'){const s=STATS['1234'.indexOf(e.code.replace(/^(Digit|Numpad)/,''))];if(s&&/^(Digit|Numpad)\d$/.test(e.code)){e.preventDefault();uiSpend(s[0],e.shiftKey?S.pts:1)}}
 const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.code];if(!d)return;
 if(modal=='cat'){e.preventDefault();const l=Object.keys(JOBS),k=l[(l.indexOf(sel)+d+l.length)%l.length];choose(k);$('cards').querySelector(`[data-j=${k}]`).focus()}
 if(modal=='book'){const b=$('book').querySelector(d>0?'.next':'.prev');b&&b.click()}});

/* ---------- catalog of powers ---------- */
let sel='flame',firstCat=false;
$('cards').innerHTML=Object.entries(JOBS).map(([k,j])=>`<button data-j="${k}" aria-pressed="false" style="--b:${j.b}"><svg viewBox="0 0 100 95" aria-hidden="true">${ART[k]}</svg><strong>${j.n}</strong><span>${j.t}</span></button>`).join('');
const choose=(k,show=true)=>{sel=k;const j=JOBS[k];document.querySelectorAll('#cards button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.j==k));$('pinfo').style.setProperty('--c',j.css);
 $('pinfo').innerHTML=[j.e,j.r].map(([n,t,mana,wait],i)=>`<div><b>${n}</b>${t}.<small>${i?'From level 5. ':''}${mana} mana, every ${wait} seconds</small></div>`).join('');$('take').textContent='Take '+j.n;if(show)preview(k)};
const preview=k=>{const c=JOBS[k].c,x=P.x+sin(P.a)*3,z=P.z+cos(P.a)*3;beep(300,600,.2,'triangle',.15);ring(P.x,P.z,5,c,.8);puff(P.x,P.y+1.2,P.z,c,45,5,.4,1,k=='nature'?-2:1);if(k=='flame')puff(x,P.y+.5,z,0xffb25e,50,7,.5,1);if(k=='storm')for(let i=0;i<5;i++)bolt({x:P.x,y:P.y+7,z:P.z},{x:P.x+rnd(-4,4),y:P.y,z:P.z+rnd(-4,4)},c);if(k=='nature')thorns(3.5);if(k=='frost')for(let i=0;i<10;i++){const a=i*.628,o=new T.Mesh(cone(.25,2.2,4),glow(0xbff0ff));o.position.set(P.x+sin(a)*3,P.y+.6,P.z+cos(a)*3);fx(o,1,k=>o.scale.setScalar(Math.max(.01,sin(k*PI))))}};
const catalog=first=>{if(!S.sword||(!S.sys&&!first))return;if(S.job)return say('Your job is set: '+S.rankName+' '+JOBS[S.job].n+'.');firstCat=first;open('cat');frozen=true;const r=rankAt(S.lvl),i=RANKS.indexOf(r);$('rank').textContent=`Time has stopped. At level ${S.lvl} the job on offer is ${r[1]}.`+(i>0?` Wait until level ${RANKS[i-1][0]} and it becomes ${RANKS[i-1][1]}, with stronger magic. Until then you have only the sword.`:' It gets no stronger than this.');choose(sel,false);$('cards').querySelector(`[data-j=${sel}]`).focus({preventScroll:true})};
$('cards').onclick=e=>{const b=e.target.closest('button');b&&choose(b.dataset.j)};
const afterCat=()=>{close();buildActs();save();if(firstCat){S.sys=true;save();later(.5,()=>{chord([523,659,784,1046]);status(true)})}};
$('take').onclick=()=>{const r=rankAt(S.lvl);S.job=sel;S.rank=r[2];S.rankName=r[1];toast(r[1]+' '+JOBS[sel].n,(document.body.classList.contains('touch')?'':'E: ')+JOBS[sel].e[0]);preview(sel);afterCat()};
$('skip').onclick=()=>{say('The catalog closes, but it does not leave. Open it again from Powers.');afterCat()};
const awaken=()=>{if(S.sys||modal)return;chord([196,294,392]);catalog(true)};

/* ---------- book, dialogue, endings ---------- */
const readBook=(i=0,done)=>{open('book');const w=$('book').firstElementChild,[h,t]=BOOK[i],last=i==BOOK.length-1;w.innerHTML='<h2></h2><p></p><div class="row"></div>';w.children[0].textContent=h;w.children[1].textContent=t;const r=w.children[2],s=document.createElement('span');s.textContent=`Page ${i+1} of ${BOOK.length}`;
 const n=btn(last?'Close the book':'Turn the page',()=>last?(close(),done&&done()):readBook(i+1,done),last?'':'next');if(i)r.append(btn('Back a page',()=>readBook(i-1,done),'quiet prev'));r.append(s,n);n.focus({preventScroll:true});beep(900,500,.06,'triangle',.08)};
const endFill=(h,t,bs,kind='')=>{$('end').className='modal '+kind;const w=$('end').firstElementChild;w.innerHTML='<h2></h2><p></p><div class="row"></div>';w.children[0].textContent=h;w.children[1].textContent=t;bs.forEach(([a,f,c])=>w.children[2].append(btn(a,f,c||'')));w.querySelector('button').focus({preventScroll:true})};
const talk=(i=0)=>{open('end');endFill('The last survivor',DYING[i],[[i<DYING.length-1?'Listen':'Take the book',()=>{if(i<DYING.length-1)return talk(i+1);close();S.book=true;save();chord([330,392,494]);buildActs();dyer.userData.head.rotation.x=.9;readBook(0,()=>toast('The gate is open','Fifty floors. One ship.'))}]],'talk')};
const endBox=(h,t,bs)=>{open('end');endFill(h,t,bs,{'You fell':'fell',Home:'home'}[h])};
let sayT=0,toastT=0;
const say=(t,d=5)=>{$('say').textContent=t;sayT=d},toast=(t,s='')=>{const e=$('toast');e.textContent=t;if(s){const m=document.createElement('small');m.textContent=s;e.append(m)}e.style.opacity=1;toastT=2.8};
/* starting over erases a life: ask once, on the button itself */
{let sure=false;$('fresh').addEventListener('click',e=>{if(sure)return;sure=true;e.stopImmediatePropagation();$('fresh').textContent='Erase this life and start over'},true)}

/* ---------- HUD details ---------- */
const UI_ICON={
 j:'<path fill="#e6fffa" d="M92 6 80 9 37 56l9 9L89 20z"/><path fill="#7df3e4" d="M92 6 46 65l-5-5z"/><path fill="#ffe0a6" d="m25 51 26 26-6 6-26-26z"/><path fill="#a9713f" d="m29 64 9 9-17 17-9-9z"/>',
 sp:'<path fill="none" stroke="#ffe0a6" stroke-width="10" d="M25 70a31 31 0 1 1 30 13"/><path fill="#ffe0a6" d="M61 66v32L36 83z"/><path stroke="#b4d3d1" stroke-width="7" stroke-linecap="round" d="M6 90h16M40 50h20"/>',
 v:'<path fill="#ffe0a6" d="M50 8 80 42H62v26H38V42H20z"/><path fill="none" stroke="#b4d3d1" stroke-width="7" stroke-linecap="round" d="M16 90h68M30 78h40"/>',
 q:'<path fill="#7df3e4" d="M58 4c44 26 44 66 0 92 20-30 20-62 0-92z"/><path fill="#c9fff7" opacity=".75" d="M32 18c28 18 28 46 0 64 12-22 12-42 0-64z"/><path fill="#c9fff7" opacity=".45" d="M11 31c17 11 17 27 0 38 7-13 7-25 0-38z"/>',
 flame:'<path fill="#ff8a4d" d="M96 4 66 58 42 34z"/><path fill="#ffd98a" d="m82 16-20 36-14-14z"/><circle cx="37" cy="63" r="28" fill="#d94a1c"/><path fill="#ffb25e" d="m22 52 16-7 9 15-14 9zM41 74l13-6-3 14-9 2z"/>',
 frost:'<path fill="#7fdcff" d="m50 4 17 34-9 56H42l-9-56z"/><path fill="#e4faff" d="M50 4v90h-8l-9-56z"/><path fill="#4bb3df" d="m16 36 14 18 6 40H20L6 62zM84 36 70 54l-6 40h16l14-32z"/>',
 storm:'<path fill="#ffe45c" d="M70 6 42 48h18l-9 46 42-58H72z"/><path stroke="#fff7c9" stroke-width="7" stroke-linecap="round" d="M8 32h30M4 52h24M12 72h26"/>',
 shadow:'<path fill="none" stroke="#c39bff" stroke-width="8" stroke-linecap="round" d="M8 42c22 30 62 30 84 0M50 65v19M27 59 17 75M73 59l10 16"/>',
 nature:'<path fill="#8dea8e" d="m14 6 24 20h24L86 6l2 46-24 24-14 18-14-18-24-24z"/><path fill="#1c5a30" d="m26 44 17 8-13 5zM74 44l-17 8 13 5zM42 78h16l-8 10z"/>'};
const uiCost={q:()=>9,e:()=>JOBS[S.job].e[2],r:()=>JOBS[S.job].r[2]};
/* buildActs() in game.js makes the buttons; the picture, mana cost and countdown are added here */
const uiDress=()=>{for(const b of $('acts').children){if(b.ui)continue;const k=b.dataset.a;b.insertAdjacentHTML('beforeend',`<svg viewBox="0 0 100 100" aria-hidden="true">${k=='e'?ART[S.job]:UI_ICON[k=='r'?S.job:k]}</svg><small></small><em></em>`);if(k=='sp')b.children[0].textContent='Space';b.ui={cost:b.querySelector('small'),wait:b.querySelector('em'),busy:false};b.onanimationend=()=>b.classList.remove('ready')}uiSafeT=0};
new MutationObserver(uiDress).observe($('acts'),{childList:true});
const uiText=(e,t)=>{if(e.ui_!==t){e.ui_=t;e.textContent=t}};
const uiSafe={b:0,top:[]};let uiSafeT=0;
/* the part of the screen the objective marker may use, measured three times a second */
const uiMeasure=()=>{let b=innerHeight-20;uiSafe.top.length=0;for(const i of['me','goal','side','foe','acts','stick','say']){const r=$(i).getBoundingClientRect();if(!r.height||(i=='say'&&!$(i).textContent))continue;if(r.top<innerHeight*.4)uiSafe.top.push(r);else b=Math.min(b,r.top)}uiSafe.b=b-48};
const uiMark=()=>{const m=$('mark'),t=goalNow()[1];if(m.hidden||!t)return;if(use){m.hidden=true;return}
 let[x,y,front]=project(t.x,ground(t.x,t.z)+3.4,t.z);if(!front){x=innerWidth-x;y=innerHeight+99}
 const X=clamp(x,34,innerWidth-34);let top=26;for(const r of uiSafe.top)if(X>r.left-44&&X<r.right+44)top=Math.max(top,r.bottom+20);
 const Y=clamp(y,top,Math.max(top,uiSafe.b)),out=abs(X-x)>1||abs(Y-y)>1;m.classList.toggle('edge',out);if(out)m.style.setProperty('--r',atan2(y-Y,x-X)+'rad');
 const half=$('md').textContent.length*4+12;m.style.transform=`translate(${clamp(X,half,innerWidth-half)}px,${Y}px)`};
const uiLoop=()=>{requestAnimationFrame(uiLoop);if(!run||modal)return;
 $('hud').classList.toggle('unarmed',!S.sword);$('bM').classList.toggle('mute',muted);uiText($('badge'),S.pts&&S.sys?String(S.pts):'');
 uiText($('hpNum'),`${Math.ceil(S.hp)} / ${maxHp()}`);uiText($('mpNum'),`${floor(S.mp)} / ${maxMp()}`);$('hpGhost').style.width=$('hp').style.width;
 const w=mobs.find(e=>e.boss),f=w||(foeT>0?foe:null);
 if(f){$('foe').hidden=false;$('foe').classList.toggle('boss',!!w);const k=clamp(f.hp/f.max,0,1)*100+'%',fresh=uiLoop.f!=f,g=$('fhGhost');if(fresh)g.style.transition='none';$('fn').textContent=w?f.n:`${f.n}, level ${f.lvl}`;$('fh').style.width=g.style.width=k;if(fresh){void g.offsetWidth;g.style.transition=''}}
 uiLoop.f=f;
 for(const b of $('acts').children){if(!b.ui)continue;const k=b.dataset.a,left=k=='sp'?P.rcd:P[k]||0,busy=left>0&&k!='j',locked=k=='r'&&S.lvl<5;
  uiText(b.ui.cost,locked?'Lv 5':uiCost[k]?String(uiCost[k]()):'');uiText(b.ui.wait,busy&&left>1?String(Math.ceil(left)):'');
  if(b.ui.busy&&!busy&&k!='sp')b.classList.add('ready');b.ui.busy=busy}
 if(--uiSafeT<0){uiSafeT=20;uiMeasure()}uiMark()};
/* started after game.js, so it always runs after the frame that wrote the HUD */
addEventListener('load',()=>requestAnimationFrame(uiLoop));addEventListener('resize',()=>uiSafeT=0);
