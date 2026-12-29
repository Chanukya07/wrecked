'use strict';
const $=i=>document.getElementById(i),T=self.THREE;
if(!T){$('go').textContent='The 3D library did not load. Reload to try again';throw Error('three.js missing')}
const {sin,cos,PI,hypot,atan2,random,floor,round,abs,sqrt}=Math;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const rnd=(a,b)=>a+random()*(b-a),pickOf=a=>a[floor(random()*a.length)];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
if(matchMedia('(pointer:coarse)').matches){document.body.classList.add('touch');$('how').textContent='Left stick moves. Drag the right side to look around. The buttons strike, dodge, jump and cast.'}

/* ---------- story and rules data ---------- */
const JOBS={
 flame:{n:'Flame',c:0xff6a2b,css:'#ff8a4d',b:'#a5310f',t:'Heavy damage that keeps burning.',e:['Fireball','Explodes and sets monsters alight',14,3],r:['Meteor','Falls on the nearest monster',34,11]},
 frost:{n:'Frost',c:0x7fdcff,css:'#8fe0ff',b:'#1c6590',t:'Slow them, then stop them.',e:['Ice shards','Three shards that slow',12,2.6],r:['Deep freeze','Freezes everything near you',32,12]},
 storm:{n:'Storm',c:0xffe45c,css:'#ffe45c',b:'#6a5a10',t:'Speed and leaping lightning.',e:['Chain lightning','Jumps between four monsters',14,2.8],r:['Thunder dash','Dash through, striking all',26,7]},
 shadow:{n:'Shadow',c:0xb07bff,css:'#c39bff',b:'#46278a',t:'Strike from where they are not looking.',e:['Shadow step','Appear behind and strike hard',14,3.4],r:['Veil','Vanish. Your next strike is tripled',28,13]},
 nature:{n:'Nature',c:0x79e07a,css:'#8dea8e',b:'#236b3a',t:'Outlast them, with company.',e:['Thorn bloom','Heals you and hurts those near',16,4.5],r:['Spirit wolf','A wolf fights beside you',34,18]}};
const ART={
 flame:'<path fill="#ff8a4d" d="M50 8c4 20 26 28 26 52a26 26 0 0 1-52 0c0-14 9-20 13-32 3 8 6 10 8 12 4-10 4-20 5-32z"/><path fill="#ffd98a" d="M51 42c2 11 12 15 12 27a13 13 0 0 1-26 0c0-9 11-14 14-27z"/>',
 frost:'<g stroke="#bff0ff" stroke-width="5" stroke-linecap="round"><path d="M50 12v76M17 31l66 38M83 31L17 69"/><path d="M40 18l10 9 10-9M40 82l10-9 10 9M17 44l13-5-2-13M83 56l-13 5 2 13M28 74l2-13-13-5M72 26l-2 13 13 5" fill="none"/></g>',
 storm:'<path fill="#ffe45c" d="M60 6L24 55h22l-9 39 40-53H53z"/><path fill="#fff7c9" d="M56 20L36 49h15l-4 21 18-24H50z"/>',
 shadow:'<path fill="#c39bff" d="M50 12c26 4 34 30 30 72-8-7-12-6-17 2-5-8-9-9-13-2-4-7-8-6-13 2-5-8-9-9-17-2C16 42 24 16 50 12z"/><path fill="#1d0f45" d="M50 26c14 2 19 14 17 27-7 9-27 9-34 0-2-13 3-25 17-27z"/><path fill="#fff" d="M38 43l10 4-9 4zM62 43l-10 4 9 4z"/>',
 nature:'<path fill="#8dea8e" d="M50 90C48 60 20 62 16 24c30 0 38 16 36 40 4-20 12-30 34-32 0 24-16 32-32 36z"/><path stroke="#1c5a30" stroke-width="3" fill="none" d="M51 88C50 60 38 44 26 32M53 68c6-14 14-20 24-28"/>'};
const RANKS=[[10,'Legendary',1.7],[7,'Epic',1.4],[4,'Rare',1.2],[0,'Common',1]];
const rankAt=l=>RANKS.find(r=>l>=r[0]);
const CURSES=[['Weight','You move slower.'],['Withering','Healing is halved.'],['Hunger','Mana returns at half speed.'],['Frenzy','Monsters are faster.'],['Glass','Everyone hits 40% harder.'],['Echo','Slain monsters burst.']];
const REALMS=[['The Rotting Steps',0x24402f,0x6f8f4e,0x9bd06a],['The Ember Halls',0x4a1f1b,0x9c5138,0xff8a4d],['The Drowned Halls',0x0c3f55,0x3f7f8d,0x6fe6ef],['The Bone Galleries',0x4b4438,0xc9b993,0xffe0a6],['The Last Dark',0x26103d,0x5f3b86,0xe05bd0]];
const BOSSES={10:'The Rot Warden',20:'The Ember Judge',30:'The Tide Widow',40:'The Bone Choir',50:'The Drowned King'};
const BOOK=[['The first page','I washed ashore as you did. I found a blade, as you did. I thought the island was a gift.'],
 ['The curses','The heart of the island is a stair of fifty floors, and every floor carries a curse. Read the curse before you fight. It is the curse that kills you, not the monsters.'],
 ['The wardens','Something greater waits on every tenth floor. When the ground glows, move. I learned that on the tenth, and paid for it on the thirtieth.'],
 ['The last page','On the fiftieth floor sits the Drowned King. Behind him there is a ship, whole and rigged, the only way off this island. I saw its sails once. Take it home for both of us.']];
const DYING=['“You carry a sword… so it found another one of us.”','“I climbed for years. The heart of this island is cursed, all fifty floors of it.”','“There is a ship. Behind the King, on the last floor. It still floats.”','“Take my book. It is everything I learned. Go… home.”'];

/* ---------- state ---------- */
const KEY='wrecked-save-1';
const fresh=()=>({lvl:1,xp:0,pts:3,str:5,agi:5,mag:5,def:5,hp:100,mp:50,sword:false,job:null,rank:1,rankName:'',sys:false,book:false,mode:'island',floor:0,best:0,falls:0,kills:0,deaths:0,won:false,time:0});
let S=fresh(),saved=null;
const load=()=>{try{const s=JSON.parse(localStorage.getItem(KEY));return s&&s.lvl?s:null}catch(e){return null}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const maxHp=()=>100+(S.lvl-1)*12+(S.def-5)*6,maxMp=()=>50+(S.lvl-1)*4+(S.mag-5)*5;
const mobXp=l=>12+8*l,need=l=>round(mobXp(l)*(l<10?5+l*.8:5));
const swordDmg=()=>10+S.str*1.6+S.lvl*1.5,magicDmg=()=>(12+S.mag*2.2+S.lvl*2)*S.rank;
const curse=()=>S.mode=='tower'?CURSES[(S.floor-1)%6][0]:'';
