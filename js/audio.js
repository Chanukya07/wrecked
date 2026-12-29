'use strict';
/* ---------- sound ----------
   Everything is synthesised. Nothing exists until sound() is called from a click.

   effects ─┐
   ambience ┼─> master (.35, or 0 when muted) ─> compressor ─> soft clip ─> gate ─> speakers
   music ───┘   (each also feeds one small shared reverb, which returns to master)

   Other files use: sound(), beep(from,to,seconds,wave,volume), chord([hz],seconds), ac, master, muted. */
let ac,muted=false,master;
const AUDIO_MAX={fx:22,music:30},AUDIO_LEVEL={fx:2,music:.5,sea:.5,wind:.4};
let audioRig=null,audioTimer=0,audioSleepT=0;

/* ---------- building blocks ---------- */
const audioGain=(v,to)=>{const g=ac.createGain();g.gain.value=v;if(to)g.connect(to);return g};
const audioBiquad=(type,f,q,to)=>{const b=ac.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;if(to)b.connect(to);return b};
const audioGlide=(param,v,secs)=>{param.setTargetAtTime(v,ac.currentTime,secs/3)};

/* A voice is one played sound made of several sources. It removes itself when the last source ends. */
const audioFree=v=>{const i=v.pool.indexOf(v);if(i>=0)v.pool.splice(i,1)};
const audioSteal=v=>{const n=ac.currentTime;v.out.gain.setValueAtTime(1,n);v.out.gain.linearRampToValueAtTime(0,n+.02);for(const s of v.src)s.stop(n+.03);audioFree(v)};
const audioVoice=(kind,to)=>{
 const pool=audioRig.pool[kind];
 if(pool.length>=AUDIO_MAX[kind]){if(kind!='fx')return null;audioSteal(pool[0])}
 const v={out:audioGain(1,to),pool,src:[],left:0};pool.push(v);return v};
const audioRun=(v,s,t,end)=>{
 v.src.push(s);v.left++;s.stop(end);
 s.onended=()=>{s.disconnect();if(!--v.left){v.out.disconnect();audioFree(v)}}};
/* attack, optional hold, then an exponential fall to silence, so nothing clicks */
const audioEnv=(peak,t,dur,a,hold,to)=>{
 const g=audioGain(0,to),p=g.gain;peak=Math.max(peak,1e-4);
 p.setValueAtTime(0,t);p.linearRampToValueAtTime(peak,t+a);if(hold)p.setValueAtTime(peak,t+a+hold);
 p.exponentialRampToValueAtTime(peak*.001,t+dur);return g};
const audioTone=(v,t,dur,peak,f,{to=f,wave='sine',a=.004,hold=0,cents=0,into=v.out}={})=>{
 const o=ac.createOscillator();o.type=wave;o.detune.value=cents;
 o.frequency.setValueAtTime(f,t);if(to!=f)o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur*.8);
 o.connect(audioEnv(peak,t,dur,a,hold,into));o.start(t);audioRun(v,o,t,t+dur+.01);return o};
const audioHiss=(v,t,dur,peak,type,f,{to=f,q=.8,a=.002}={})=>{
 const s=ac.createBufferSource(),b=audioBiquad(type,f,q,audioEnv(peak,t,dur,a,0,v.out));
 b.frequency.setValueAtTime(f,t);if(to!=f)b.frequency.exponentialRampToValueAtTime(to,t+dur);
 s.buffer=audioRig.noise;s.loop=true;s.connect(b);s.start(t,random()*1.5);audioRun(v,s,t,t+dur+.01)};
/* a low-pass that closes over the note */
const audioSweep=(v,t,dur,f,to,q=.9)=>{const b=audioBiquad('lowpass',f,q,v.out);b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(to,t+dur);return b};

/* ---------- the fixed graph ---------- */
const audioBuild=ctx=>{
 ac=ctx;const rate=ac.sampleRate,r=audioRig={pool:{fx:[],music:[]},decks:[],recent:new Map(),heat:0,mood:'',want:'',wantT:0,duck:'',sea:-1,wind:-1,pan:9};
 r.gate=audioGain(1,ac.destination);
 const clip=ac.createWaveShaper(),curve=new Float32Array(1025);
 for(let i=0;i<1025;i++){const x=i/512-1,m=abs(x);curve[i]=Math.sign(x)*(m<.6?m:.6+.35*Math.tanh((m-.6)/.35))}
 clip.curve=curve;clip.connect(r.gate);
 const comp=ac.createDynamicsCompressor();comp.threshold.value=-12;comp.knee.value=8;comp.ratio.value=10;comp.attack.value=.003;comp.release.value=.18;
 comp.connect(audioGain(.62,clip)); // takes back the make-up gain the compressor adds
 master=audioGain(muted?0:.35,comp);
 /* white noise for effects, slow brown noise for sea and wind */
 r.noise=ac.createBuffer(1,rate*2,rate);const w=r.noise.getChannelData(0);for(let i=0;i<w.length;i++)w[i]=random()*2-1;
 const N=rate*6,X=rate>>1,brown=ac.createBuffer(1,N,rate),d=brown.getChannelData(0),raw=new Float32Array(N+X);let v=0;
 for(let i=0;i<N+X;i++){v=(v+(random()*2-1)*.06)*.985;raw[i]=v}
 for(let i=0;i<N;i++){const k=i<X?i/X:1;d[i]=raw[i]*sqrt(k)+(i<X?raw[N+i]*sqrt(1-k):0)} // the ends blend, so the loop has no seam
 /* reverb: a short burst of darkening noise */
 const len=floor(rate*1.5),ir=ac.createBuffer(2,len,rate);
 for(let c=0;c<2;c++){const b=ir.getChannelData(c);let y=0;for(let i=0;i<len;i++){const k=i/len;y+=((random()*2-1)-y)*lerp(.55,.08,k);b[i]=y*(1-k)**3.2*Math.min(1,i/(rate*.006))}}
 const verb=ac.createConvolver();verb.buffer=ir;verb.connect(audioGain(.9,master));
 /* the player's volume sits after each group, so it reaches the reverb too */
 r.volFx=audioGain(audioVol.fx,master);r.fxSend=audioGain(.14,verb);r.volFx.connect(r.fxSend);r.volMusic=audioGain(audioVol.music,master);r.volMusic.connect(audioGain(.3,verb));r.volAir=audioGain(audioVol.fx,master);
 r.fx=audioGain(AUDIO_LEVEL.fx,r.volFx);
 r.music=audioGain(AUDIO_LEVEL.music,r.volMusic);r.tone=audioBiquad('lowpass',14000,.5,r.music);
 /* sea: a rumble and a hiss that swell together. wind: a wandering whistle */
 const loop=(buffer,to)=>{const s=ac.createBufferSource();s.buffer=buffer;s.loop=true;s.connect(to);s.start()};
 const lfo=(hz,depth,param)=>{const o=ac.createOscillator();o.frequency.value=hz;o.connect(audioGain(depth)).connect(param);o.start()};
 r.seaG=audioGain(0);if(ac.createStereoPanner){r.seaPan=ac.createStereoPanner();r.seaG.connect(r.seaPan).connect(r.volAir)}else r.seaG.connect(r.volAir);
 const body=audioGain(.55,r.seaG),foam=audioGain(.05,r.seaG);
 loop(brown,audioBiquad('lowpass',620,.4,body));loop(r.noise,audioBiquad('highpass',1500,.4,audioBiquad('lowpass',5200,.4,foam)));
 lfo(.083,.3,body.gain);lfo(.131,.12,body.gain);lfo(.083,.032,foam.gain);lfo(.131,.012,foam.gain);
 r.windG=audioGain(0,r.volAir);const whistle=audioBiquad('bandpass',420,3.5,r.windG);
 loop(brown,whistle);lfo(.071,170,whistle.frequency);lfo(.19,60,whistle.frequency)};

/* volumes from the settings: 1 is the level the game was mixed at */
const audioVol={fx:1,music:1};
const audioVolume=(fx,music)=>{audioVol.fx=fx;audioVol.music=music;const r=audioRig;if(!r||!r.volFx)return;audioGlide(r.volFx.gain,fx,.05);audioGlide(r.volAir.gain,fx,.05);audioGlide(r.volMusic.gain,music,.05)};

/* Starts the sound. Call it from a click; later calls only wake a sleeping context. */
const sound=()=>{
 if(ac)return audioWake();
 try{audioBuild(new (self.AudioContext||self.webkitAudioContext)());audioRig.born=performance.now();audioWake()}catch(e){ac=null;audioRig=null}};
const audioWake=()=>{
 if(!ac||muted||document.hidden)return;clearTimeout(audioSleepT);audioSleepT=0;
 if(ac.state!='running')ac.resume().catch(()=>{});
 const g=audioRig.gate.gain;g.cancelScheduledValues(ac.currentTime);audioGlide(g,1,.25);
 if(!audioTimer)audioTimer=setInterval(audioTick,200)};
/* fade, then stop the audio clock: no sound and no work */
const audioSleep=()=>{
 if(!ac||audioSleepT)return;audioGlide(audioRig.gate.gain,0,.12);
 audioSleepT=setTimeout(()=>{audioSleepT=0;if(ac&&(muted||document.hidden))ac.suspend().catch(()=>{})},200)};
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInterval(audioTimer);audioTimer=0;audioSleep()}else if(ac){if(muted){if(!audioTimer)audioTimer=setInterval(audioTick,200)}else audioWake()}});
/* phones pause audio for calls and the like: the next touch or key brings it back */
for(const k of['pointerdown','keydown'])addEventListener(k,()=>{if(ac&&!muted&&ac.state!='running')audioWake()},true);
const audioReady=()=>ac&&!muted&&!document.hidden&&(ac.state=='running'||!audioRig.born||performance.now()-audioRig.born<800);

/* ---------- effects ---------- */
/* Many identical sounds in one instant (a blast hitting ten monsters) become at most three, each softer. */
const audioCrowd=key=>{
 const m=audioRig.recent,n=ac.currentTime,e=m.get(key);
 if(e&&n-e.t<.045){e.n++;return e.n>3?0:1/e.n}
 if(m.size>60)m.clear();m.set(key,{t:n,n:1});return 1};
const beep=(f,to,t=.15,type='sine',v=.3)=>{
 if(!audioReady())return;
 v*=audioCrowd(type+round(f));if(!v)return;
 const n=ac.currentTime+.004,q=audioVoice('fx',audioRig.fx),bend=1+rnd(-.03,.03),rising=to>f,top=Math.max(f,to),len=t*1.3+.03;
 f=Math.max(20,f*bend);to=Math.max(20,to*bend);const a=rising?Math.min(.05,t*.25):.004;
 if(type=='sawtooth'){ // growls, blasts, cuts
  const lp=audioSweep(q,n,len,Math.min(9000,top*9),Math.max(140,Math.min(f,to)*2.2),1.6);
  for(const c of[-9,9])audioTone(q,n,len,v*.42,f,{to,wave:type,a,cents:c,into:lp});
  if(top<300){audioHiss(q,n,len*.8,v*(rising?.35:.95),'lowpass',rising?500:1700,{to:rising?1400:140});if(!rising&&t>.17)audioTone(q,n,len*1.2,v*.9,Math.max(58,f*.7),{to:34})}
  else audioHiss(q,n,len*.7,v*.7,'bandpass',Math.min(8000,f*3),{to:Math.max(300,to*3),q:.9})}
 else if(type=='square'){ // a blade landing
  const lp=audioSweep(q,n,len,Math.min(6000,f*9),f*1.6,1.2);
  audioTone(q,n,len,v*.5,f,{to,wave:type,into:lp});audioTone(q,n,len*1.1,v*.8,f*.6,{to:55});
  audioHiss(q,n,.06,v*2,'bandpass',2800,{to:1200});audioTone(q,n,.16,v*.14,f*7.3)}
 else if(type=='triangle'){ // light, ice, small signals
  audioTone(q,n,len,v*.7,f,{to,wave:type,a});audioTone(q,n,len*1.2,v*.35,f,{to,wave:type,a,cents:8});audioTone(q,n,len*.6,v*.16,f*2.01,{to:to*2.01,a});
  if(t>.1)audioHiss(q,n,len*.9,v*(top<600?1.5:.6),'bandpass',Math.min(7000,f*3.2),{to:Math.min(7000,to*3.2),q:1.4,a})}
 else{ // soft magic and movement
  audioTone(q,n,len,v*.85,f,{to,wave:type,a});audioTone(q,n,len*.8,v*.2,f*1.5,{to:to*1.5,a:a*1.6});
  audioHiss(q,n,len*.9,v*1.1,'bandpass',Math.max(400,f*2.2),{to:Math.max(400,to*2.2),q:1.1,a:Math.max(a,t*.2)})}};
/* a rolled chord on small bells */
const chord=(a,t=.7)=>{
 if(!audioReady())return;
 a.forEach((f,i)=>{const n=ac.currentTime+.004+i*.085,q=audioVoice('fx',audioRig.fx),d=t*1.7;
  audioTone(q,n,d,.085,f,{a:.006});audioTone(q,n,d*.8,.045,f,{wave:'triangle',a:.006,cents:5});
  audioTone(q,n,d*.45,.03,f*2.005);audioTone(q,n,d*.22,.018,f*4.1);audioTone(q,n,d,.018,f/2,{a:.03})})};

/* ---------- instruments ---------- v voice, t time, f pitch, g volume, d length of one step */
const AUDIO_PLAY={
 kalimba(v,t,f,g){audioTone(v,t,1.3,g,f);audioTone(v,t,.5,g*.25,f*2);audioTone(v,t,.07,g*.22,f*5.4)},
 marimba(v,t,f,g){audioTone(v,t,.55,g,f);audioTone(v,t,.11,g*.3,f*3.98);audioHiss(v,t,.02,g*.25,'bandpass',1500)},
 bell(v,t,f,g){audioTone(v,t,2.8,g*.8,f);audioTone(v,t,1.7,g*.35,f*2.76);audioTone(v,t,.6,g*.14,f*5.4)},
 flute(v,t,f,g,d){const l=d*2.6,h=l*.45,o=audioTone(v,t,l,g*.8,f,{a:.08,hold:h}),w=ac.createOscillator();audioTone(v,t,l,g*.14,f*2,{a:.1,hold:h});audioHiss(v,t,l*.8,g*.1,'bandpass',f*2,{q:3,a:.06});
  w.frequency.value=4.8;w.connect(audioGain(f*.006)).connect(o.frequency);w.start(t);audioRun(v,w,t,t+l)},
 bass(v,t,f,g,d){const l=d*2.4;audioTone(v,t,l,g,f,{a:.012});audioTone(v,t,l*.7,g*.35,f,{wave:'triangle',a:.012});audioTone(v,t,l*.4,g*.12,f*2)},
 drive(v,t,f,g,d){const l=d*1.5,b=audioSweep(v,t,l,Math.min(2200,f*14),f*2,2);audioTone(v,t,l,g*.6,f,{wave:'sawtooth',into:b});audioTone(v,t,l*.8,g*.4,f*2,{wave:'sawtooth',cents:6,into:b});audioTone(v,t,l,g*.4,f)},
 brass(v,t,f,g,d){const l=d*3.2,b=audioBiquad('lowpass',f*1.5,1,v.out);b.frequency.setValueAtTime(f*1.5,t);b.frequency.linearRampToValueAtTime(f*5,t+.09);b.frequency.exponentialRampToValueAtTime(f*1.4,t+l);for(const c of[-7,6])audioTone(v,t,l,g*.45,f,{wave:'sawtooth',a:.035,hold:l*.3,cents:c,into:b})},
 organ(v,t,f,g,d){const l=d*3.6;[[1,.6],[2,.3],[3,.18],[4,.08]].forEach(([k,a])=>audioTone(v,t,l,g*a,f*k,{a:.05,hold:l*.55}))},
 drum(v,t,f,g){audioTone(v,t,.32,g,150,{to:52});audioHiss(v,t,.03,g*.3,'lowpass',1200)},
 hand(v,t,f,g){audioTone(v,t,.2,g,260,{to:165});audioHiss(v,t,.05,g*.35,'bandpass',900)},
 taiko(v,t,f,g){audioTone(v,t,.5,g*.75,112,{to:46});audioTone(v,t,.22,g*.5,230,{to:110});audioHiss(v,t,.1,g*.8,'bandpass',1100,{to:300})},
 shake(v,t,f,g){audioHiss(v,t,.07,g*2.4,'highpass',4600,{a:.012})},
 bone(v,t,f,g){const k=rnd(.92,1.1);audioTone(v,t,.07,g*.8,1150*k,{to:900*k});audioHiss(v,t,.03,g*2,'bandpass',2600*k,{q:3})},
 anvil(v,t,f,g){for(const[k,a,l]of[[1,.4,.7],[1.51,.3,.5],[2.46,.22,.3]])audioTone(v,t,l,g*a,620*k)},
 drip(v,t,f,g){const k=rnd(.8,1.4);audioTone(v,t,.1,g,620*k,{to:1500*k});audioTone(v,t+.13,.08,g*.4,800*k,{to:1700*k})},
 bird(v,t,f,g){const k=rnd(2100,3100),n=2+floor(random()*3);for(let i=0;i<n;i++)audioTone(v,t+i*.11,.08,g,k*(1+i*.04),{to:k*rnd(1.15,1.4),a:.015})}};
/* one long soft chord under everything */
const audioPad=(to,t,len,fs,g,cut,wave)=>{
 const v=audioVoice('music',to);if(!v)return;
 const b=audioBiquad('lowpass',cut*.6,.6,v.out),p=b.frequency;p.setValueAtTime(cut*.6,t);p.linearRampToValueAtTime(cut,t+len*.5);p.linearRampToValueAtTime(cut*.6,t+len);
 const env=audioGain(0,b),e=env.gain,rise=Math.min(1.6,len*.35),end=t+len+rise*.9;
 e.setValueAtTime(0,t);e.linearRampToValueAtTime(g,t+rise);e.setValueAtTime(g,t+len);e.linearRampToValueAtTime(0,end);
 for(const f of fs)for(const c of[-6,6]){const o=ac.createOscillator();o.type=wave;o.frequency.value=f;o.detune.value=c;o.connect(env);o.start(t);audioRun(v,o,t,end+.01)}};

/* ---------- moods ----------
   root: lowest note (MIDI). scale: semitones. prog: one chord (scale step) for every `hold` bars. bar: steps in a bar.
   tracks: [instrument, octave, volume, pattern, least danger 0-1, chance]. In a pattern a digit is a step above the chord,
   x is a hit, o a soft hit and . a rest. lead: the instrument that improvises a tune from a small motif. */
const AUDIO_MOODS={
 beach:{bpm:74,div:2,bar:8,root:50,scale:[0,2,4,6,7,9,11],prog:[0,4,1,0,5,1],hold:2,pad:[.05,900,'triangle'],lead:['kalimba',2,.17,.5],
  tracks:[['kalimba',1,.085,'0..4..2.0..4.2..',0],['bass',-1,.15,'0.......0.....4.',0],['shake',0,.03,'..x...x.',.3],['hand',0,.12,'x..o..x.',.3]]},
 jungle:{bpm:94,div:2,bar:8,root:43,scale:[0,2,3,5,7,9,10],prog:[0,0,3,6,0,4],hold:2,pad:[.036,700,'triangle'],lead:['flute',2,.085,.42],
  tracks:[['marimba',1,.13,'0.42.4.20.47.2.4',0],['bass',0,.16,'0..0..4.',0],['shake',0,.035,'x.oxx.ox',0],['hand',0,.12,'x..x..o.',0],['drum',0,.26,'x...x.x.',.3],['bone',0,.06,'.xx.x.xx',.6],['bird',0,.022,'...x............',0,.22]]},
 north:{bpm:58,div:2,bar:8,root:40,scale:[0,1,3,5,6,8,10],prog:[0,1,0,4],hold:2,pad:[.036,520,'sawtooth'],lead:['bell',2,.075,.28],
  tracks:[['bass',0,.2,'0.......',0],['drum',0,.2,'x.o.....',0],['bell',1,.045,'....4.......1...',0,.6],['taiko',0,.3,'x..x..x.',.3],['bone',0,.07,'..x.xx.x',.3]]},
 /* one for each realm of the tower */
 realm0:{bpm:80,div:2,bar:8,root:41,scale:[0,2,3,5,7,8,10],prog:[0,5,3,4],hold:2,pad:[.032,520,'sawtooth'],lead:['marimba',2,.11,.4],
  tracks:[['bass',0,.18,'0..0....',0],['marimba',1,.08,'0.2.4.2.',0],['drip',0,.03,'.....x..........',0,.5],['drum',0,.28,'x..x..x.',.25],['shake',0,.04,'.xox.xox',.25],['hand',0,.15,'..x..x.x',.5]]},
 realm1:{bpm:100,div:2,bar:8,root:38,scale:[0,1,4,5,7,8,10],prog:[0,1,0,6],hold:2,pad:[.03,640,'sawtooth'],lead:['brass',1,.075,.36],
  tracks:[['bass',0,.18,'0.0.0.4.',0],['anvil',0,.05,'....x...',0],['taiko',0,.3,'x..x.x..',.25],['shake',0,.045,'xoxoxoxo',.25],['marimba',2,.07,'0142.142',.5]]},
 realm2:{bpm:66,div:2,bar:8,root:45,scale:[0,2,4,6,8,10],prog:[0,1,3,2],hold:2,pad:[.044,620,'triangle'],lead:['bell',1,.085,.34],
  tracks:[['kalimba',1,.08,'0.2.4.5.7.5.4.2.',0],['bass',-1,.16,'0.......',0],['drip',0,.045,'..x....x...x....',0,.55],['drum',0,.28,'x...x..x',.25],['shake',0,.035,'..x...x.',.25],['kalimba',2,.05,'.4.2.5.4',.5]]},
 realm3:{bpm:92,div:2,bar:6,root:45,scale:[0,2,3,5,7,8,11],prog:[0,3,4,0,5,4],hold:2,pad:[.032,600,'sawtooth'],lead:['marimba',2,.11,.46],
  tracks:[['bass',-1,.18,'0.....',0],['bone',0,.075,'..x.x.',0],['organ',1,.035,'..2.4.',0],['taiko',0,.26,'x....x',.25],['bone',0,.075,'xxoxxo',.25],['hand',0,.14,'..x.x.',.5]]},
 realm4:{bpm:62,div:2,bar:8,root:36,scale:[0,1,3,4,6,8,9],prog:[0,3,1,5],hold:2,pad:[.036,480,'sawtooth'],lead:['bell',2,.065,.3],
  tracks:[['bass',0,.22,'0.....1.',0],['organ',1,.035,'0...3...',0],['drum',0,.22,'x.o.....',0],['taiko',0,.34,'x..x.xx.',.25],['bone',0,.06,'.x.x.xx.',.5]]},
 /* wardens borrow root and scale from their realm; danger here is the health they have lost */
 boss:{bpm:126,div:4,bar:16,root:38,scale:[0,1,3,5,7,8,10],prog:[0,0,5,1],hold:2,pad:[.024,800,'sawtooth'],lead:['brass',2,.07,.3],
  tracks:[['drive',0,.17,'0.00.0100.00.410',0],['taiko',0,.36,'x.....x...x.....',0],['shake',0,.045,'x.o.x.o.x.o.x.oo',0],['anvil',0,.05,'....x.......x...',.3],['brass',1,.05,'0.....0.........',.3],['hand',0,.15,'..x..x....x..x.x',.6]]},
 king:{bpm:112,div:4,bar:16,root:36,scale:[0,2,3,5,7,8,11],prog:[0,5,3,4],hold:2,pad:[.03,700,'sawtooth'],lead:['organ',2,.075,.34],
  tracks:[['drive',0,.17,'0..0..0.0..0..4.',0],['taiko',0,.4,'x..x..x.........',0],['bell',2,.045,'0...............',0],['organ',1,.055,'0.....2.4.......',0],['shake',0,.045,'x.x.x.x.x.x.x.xx',.3],['brass',1,.055,'0.....4...2.....',.3],['hand',0,.16,'..x.x...x.x...xx',.6]]}};

/* ---------- the player ---------- */
const audioHz=(m,deg,oct=0)=>{const n=m.scale.length;return 440*2**((m.root+12*(oct+floor(deg/n))+m.scale[((deg%n)+n)%n]-69)/12)};
/* a motif: which steps of a bar sound, and how far above the chord. Strong steps stay on the chord. */
const audioMotif=(m,chance)=>{let d=pickOf([0,2,4]);return Array.from({length:m.bar},(_,i)=>{const strong=i%(m.div*2)==0;d=clamp(d+pickOf([-2,-1,1,2]),0,8);if(random()>(strong?chance+.3:m.div>2&&i%2?chance*.3:chance))return null;return strong?pickOf([0,2,4,7]):d})};
/* tune, answer, rest: two eight-bar halves with room to breathe */
const AUDIO_FORM='AaB.A...aAB.B...';
const audioDeck=name=>{
 const [id,realm]=name.split(':');let m=AUDIO_MOODS[id];
 if(realm){const q=AUDIO_MOODS['realm'+realm];m={...m,root:q.root>42?q.root-7:q.root,scale:q.scale.length==7?q.scale:m.scale,bpm:m.bpm+realm*2}}
 const d={name,m,out:audioGain(0,audioRig.tone),step:0,next:ac.currentTime+.12,dur:60/m.bpm/m.div,A:audioMotif(m,m.lead[3]),B:audioMotif(m,m.lead[3]),off:0};
 audioRig.decks.push(d);return d};
const audioStep=(d,t)=>{
 const m=d.m,heat=audioRig.heat,i=d.step%m.bar,bar=floor(d.step/m.bar),root=m.prog[floor(bar/m.hold)%m.prog.length];
 if(i==0&&bar%m.hold==0){const[g,cut,wave]=m.pad;audioPad(d.out,t,d.dur*m.bar*m.hold,[0,2,4].map(k=>{const f=audioHz(m,root+k,1);return f>420?f/2:f}),g,cut*(1+heat*.6),wave)}
 const play=(name,oct,g,k)=>{const v=audioVoice('music',d.out);if(v)AUDIO_PLAY[name](v,t+random()*.008,audioHz(m,root+k,oct),g*rnd(.85,1.08),d.dur)};
 for(const[name,oct,g,pat,least,chance]of m.tracks){const c=pat[d.step%pat.length];if(c=='.'||heat<least||(chance&&random()>chance))continue;play(name,oct,c=='o'?g*.5:g,c>='0'&&c<='9'?+c:0)}
 const form=AUDIO_FORM[bar%AUDIO_FORM.length];
 if(bar>0&&form!='.'){const k=(form=='B'?d.B:d.A)[i];if(k!=null)play(m.lead[0],m.lead[1],m.lead[2],form=='a'&&i>=m.bar/2?k+1:k)}
 if(i==m.bar-1&&bar%16==15){d.A=d.B;d.B=audioMotif(m,m.lead[3])}};

/* which music fits this moment. The borders overlap a little so that walking along one does not flicker */
const audioMood=()=>{
 if(S.mode=='tower'){
  if(shipOut)return'beach';
  const realm=clamp(floor((flLook(S.floor)-1)/10),0,4),b=mobs.find(e=>e.boss);
  return b?(b.final?'king':'boss:'+realm):'realm'+realm}
 const now=audioRig.mood,z=P.z;
 if(z>(now=='beach'?66:73))return'beach';
 return z<(now=='north'?7:-1)?'north':'jungle'};
const audioDanger=()=>{
 const b=mobs.find(e=>e.boss);if(b)return clamp(1-b.hp/b.max,0,1);
 let n=0;for(const e of mobs)if(e.st!='idle'&&hypot(e.x-P.x,e.z-P.z)<24)n++;return Math.min(1,n*.34)};

/* five times a second: follow the game, then write the next half second of music */
const audioTick=()=>{
 if(!ac)return;
 if(muted)return ac.state=='running'&&audioSleep();
 if(ac.state!='running'||audioSleepT)return audioWake();
 audioUpdate()};
const audioUpdate=()=>{
 const r=audioRig,n=ac.currentTime,tower=S.mode=='tower',out=hypot(P.x*.94,P.z);
 const danger=audioDanger();r.heat+=(danger-r.heat)*(danger>r.heat?.25:.04);if(r.heat<.01)r.heat=0;
 /* pick the mood; a new one must hold for a second, except a boss */
 const want=audioMood();if(want!=r.want){r.want=want;r.wantT=n}
 const urgent=!r.mood||/^(boss|king)/.test(want);
 if(want!=r.mood&&(urgent||n-r.wantT>=1)){
  const inT=!r.mood?3:urgent?1:4;r.mood=want;let d=r.decks.find(d=>d.name==want);if(!d)d=audioDeck(want);
  for(const o of r.decks){const p=o.out.gain;if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(n);else p.cancelScheduledValues(n);audioGlide(p,o==d?1:0,inT);o.off=o==d?0:o.off||n+inT*1.8}}
 for(let i=r.decks.length;i--;){const d=r.decks[i];
  if(d.off&&n>d.off){r.decks.splice(i,1);d.out.gain.cancelScheduledValues(n);d.out.gain.setTargetAtTime(0,n,.05);const o=d.out;setTimeout(()=>o.disconnect(),400);continue}
  if(d.next<n)d.next=n+.03; // the page stalled: carry on from here, do not cram or drop notes
  while(d.next<n+.6){audioStep(d,d.next);d.next+=d.dur;d.step++}}
 /* windows and death push the music back and muffle it */
 const duck=P.dead?'dead':modal?'modal':'';
 if(duck!=r.duck){r.duck=duck;audioGlide(r.music.gain,AUDIO_LEVEL.music*(duck?.5:1),.8);audioGlide(r.tone.frequency,duck=='dead'?480:duck?900:14000,.8)}
 /* the sea is loud on the sand and gone inland; it comes from the outer side */
 const flooded=tower&&flLook(S.floor)>20&&flLook(S.floor)<=30,sea=shipOut?.7:tower?(flooded?.16:0):.06+.94*smooth(52,98,out),wind=tower?(S.floor>40?.5:.12):smooth(15,-25,P.z);
 if(abs(sea-r.sea)>.015){r.sea=sea;audioGlide(r.seaG.gain,sea*AUDIO_LEVEL.sea,1.2)}
 if(abs(wind-r.wind)>.015){r.wind=wind;audioGlide(r.windG.gain,wind*AUDIO_LEVEL.wind,2)}
 const pan=tower||out<1?0:clamp((P.x*cos(camA)-P.z*sin(camA))/out,-1,1)*.5;if(r.seaPan&&abs(pan-r.pan)>.04){r.pan=pan;audioGlide(r.seaPan.pan,pan,.6)}
 const wet=tower?.3:.14;if(wet!=r.wet){r.wet=wet;audioGlide(r.fxSend.gain,wet,1)}};
