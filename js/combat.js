'use strict';
/* ---------- player ---------- */
const P = {
  x: START.x,
  y: 0,
  z: START.z,
  a: 0,
  vx: 0,
  vz: 0,
  cd: 0,
  combo: 0,
  ct: 0,
  sw: 0,
  roll: 0,
  rcd: 0,
  inv: 0,
  q: 0,
  e: 0,
  r: 0,
  veil: 0,
  walk: 0,
  rise: 0,
  dash: 0,
  hurt: 0,
  dead: false,
  mx: 0,
  mz: 0,
  vy: 0,
  air: false,
  jumped: false,
  since: 0,
  ra: 0,
  buf: null,
  bt: 0,
  bad: 0,
  sx: START.x,
  sz: START.z,
}; // vx,vz fade as a shove does; mx,mz is his own running
let camA = 0,
  camP = 0.36,
  camD = 8.5,
  shake = 0,
  run = false,
  modal = null,
  frozen = false,
  wolf = null,
  portal = null,
  foe = null,
  foeT = 0,
  shipOut = null,
  clock = 0;
const shots = [],
  timers = [];
const later = (t, f) => timers.push({ t, f });
/* the nearest target wins, but where he is heading counts: something behind him has to be much closer */
let lock = null;
/* Lock on: the chosen foe is aimed at before anything else, until it dies or runs far off. */
const lockOn = () => {
  if (lock) return void (lock = null);
  const sx = -sin(camA),
    sz = -cos(camA);
  let b = null,
    bs = 1e9;
  for (const e of mobs) {
    const dx = e.x - P.x,
      dz = e.z - P.z,
      l = hypot(dx, dz) || 1,
      s = l - e.r + (1 - (dx * sx + dz * sz) / l) * 9;
    if (l - e.r < 24 && s < bs) {
      bs = s;
      b = e;
    }
  }
  lock = b;
  if (b) {
    foe = b;
    foeT = 2;
    beep(660, 880, 0.07, 'triangle', 0.1);
  }
};
const aim = (range) => {
  if (lock && (!mobs.includes(lock) || hypot(lock.x - P.x, lock.z - P.z) > 30 || P.dead)) lock = null;
  if (lock && hypot(lock.x - P.x, lock.z - P.z) - lock.r <= range + 1.5) return lock;
  const w = P.dead ? null : wish(),
    a = w ?? P.a,
    sx = sin(a),
    sz = cos(a);
  let b = null,
    bs = 1e9;
  for (const e of mobs) {
    const dx = e.x - P.x,
      dz = e.z - P.z,
      l = hypot(dx, dz) || 1,
      d = l - e.r;
    if (d > range) continue;
    const s = Math.max(0, d) + (1 - (dx * sx + dz * sz) / l) * (w === null ? 1.2 : 2.4);
    if (s < bs) {
      bs = s;
      b = e;
    }
  }
  return b;
};
const face = (e) => {
  if (e) P.a = atan2(e.x - P.x, e.z - P.z);
};
const pop = (x, y, z, t, c = '#fff') => {
  const n = $('nums');
  if (n.children.length > 24) n.firstChild.remove();
  const s = document.createElement('span');
  s.className = 'num';
  s.textContent = t;
  s.style.color = c;
  s._ = [x + rnd(-0.3, 0.3), y, z, 0.9];
  n.append(s);
};
/* how a hit looks: splinters fly away from you, a star marks the contact, frozen monsters get a shell */
const fxTall = (e) => (e.K.boss ? 5.2 : e.k == 'golem' ? 3.3 : 2.2) * e.s;
const fxHit = (e, o, crit) => {
  const a = atan2(e.x - P.x, e.z - P.z),
    y = e.g.position.y + 1.15 * e.s;
  if (o.edge) {
    const x = e.x - sin(a) * e.r * 0.8,
      z = e.z - cos(a) * e.r * 0.8,
      big = o.edge > 1 || crit;
    fxShards(
      x,
      y,
      z,
      crit ? [0xffe45c, 0xfff3c0] : o.edge > 1 ? [0xffc25e, 0xfff0c8] : [0x8ff5e6, 0xeafffb],
      big ? 13 : 7,
      { v: big ? 11 : 8, up: 4, g: 14, l: 0.32, s: 0.055, len: 5, a, wide: 0.75 },
    );
    fxStar(x, y, z, big ? 1.25 : 0.8);
  } else if (o.c && (o.slow || o.push || o.burn || o.crit))
    fxShards(e.x, y, e.z, [o.c, 0xffffff], 6, { v: 6, up: 4, l: 0.4, s: 0.07, len: o.slow ? 1 : 3, a, wide: 1.3 });
  if (o.ice && !e.shell) fxEncase(e);
  if (wolf && wolf.cd === 0.8 && o.css && !o.push)
    fxSwing({
      x: e.x - sin(wolf.a) * 0.6,
      y,
      z: e.z - cos(wolf.a) * 0.6,
      a: wolf.a,
      s: 1,
      r0: 0.5,
      r1: 1.3,
      c: 0xb6ffbd,
      life: 0.24,
      tilt: 0.9,
      al: 0.75,
    });
};
const fxShellG = fxKeep(
    merge(
      [0, 1, 2, 3, 4, 5, 6].map((i) => {
        const a = (i / 7) * PI * 2,
          x = sin(a),
          z = cos(a),
          h = [0.95, 0.6, 0.8, 0.55, 1, 0.65, 0.75][i];
        return shift(cone(0.5, h * 1.2, 5), x * 0.85, h * 0.55, z * 0.85, z * 0.16, -x * 0.16);
      }),
    ),
  ),
  fxShellM = fxKeep(M(0xa9e4fb, { emissive: 0x1f6f98, transparent: true, opacity: 0.72 }));
const fxEncase = (e) => {
  const o = (e.shell = new T.Mesh(fxShellG, fxShellM)),
    h = fxTall(e);
  scene.add(o);
  let y = e.g.position.y;
  fxWhile(
    (dt, t) => {
      if (e.ice <= 0 || e.hp <= 0 || !mobs.includes(e)) return false;
      y = e.g.position.y;
      const k = smooth(0, 0.18, t);
      o.position.set(e.x, y - 0.1, e.z);
      o.scale.set(e.r * 1.35 * k + 0.01, h * 0.85 * k + 0.01, e.r * 1.35 * k + 0.01);
    },
    (here) => {
      scene.remove(o);
      e.shell = null;
      if (here) {
        fxShards(e.x, y + h * 0.4, e.z, [0xbff0ff, 0x7fdcff, 0xffffff], 14, {
          v: 5,
          up: 4,
          l: 0.7,
          s: 0.13,
          from: e.r * 0.6,
        });
      }
    },
  );
};
/* Enough damage in a short time breaks an ordinary monster's attack and leaves it reeling. Wardens never reel. */
const stagger = (e, d, o) => {
  if (e.boss || e.hp <= 0 || clock < (e.steady || 0)) return;
  if (clock - (e.poiseAt ?? -9) > 2.5) e.poise = 0;
  e.poiseAt = clock;
  e.poise += (d / e.max) * (o.edge > 1 ? 2 : 1);
  if (e.poise < (e.K.slam ? 0.6 : 0.42)) return;
  e.poise = 0;
  e.steady = clock + 1.8;
  e.st = 'stun';
  e.stun = Math.max(e.stun || 0, 0.45);
  e.cd = Math.max(e.cd, 0.7);
  if (e.warns) {
    for (const f of e.warns) f.l = 0;
    e.warns = null;
  }
  puff(e.x, e.g.position.y + fxTall(e), e.z, 0xffe45c, 6, 2.5, 0.2, 0.45, 1);
};
const hitMob = (e, d, o = {}) => {
  if (e.hp <= 0) return;
  d *= skillMul(e, o) * lootMul(e, o);
  if (o.edge) o = lootEdge(o);
  if (o.edge && skillBuff.blade > 0) o = { ...o, burn: Math.max(o.burn || 0, magicDmg() * 0.15) };
  const crit = o.crit || random() < 0.04 + stat.agi * 0.004 + (hasJob('shadow') ? 0.12 : 0) + worn('keen') / 100;
  if (crit) d *= 1.8;
  if (curse() == 'Glass') d *= 1.4;
  d = round(d * rnd(0.92, 1.08));
  e.hp -= d;
  e.hit = 0.14;
  e.st == 'idle' && (e.st = 'chase');
  foe = e;
  foeT = 4;
  pop(e.x, e.g.position.y + (e.K.boss ? 5 : 2) * e.s, e.z, d, crit ? '#ffe45c' : o.css || '#fff');
  puff(e.x, e.g.position.y + 1.1 * e.s, e.z, o.c || 0xc9fff7, crit ? 10 : 5, 4, 0.2, 0.35);
  fxHit(e, o, crit);
  if (o.push && !e.boss) {
    const a = atan2(e.x - P.x, e.z - P.z);
    e.vx += sin(a) * o.push;
    e.vz += cos(a) * o.push;
  }
  if (o.burn) {
    e.burn = 3;
    e.bd = o.burn;
  }
  if (o.slow) e.slow = Math.max(e.slow, o.slow);
  if (o.ice) e.ice = Math.max(e.ice, e.boss ? o.ice * 0.35 : o.ice);
  beep(crit ? 420 : 260, 90, 0.1, 'square', 0.12);
  if (e.hp <= 0) die(e);
  else {
    stagger(e, d, o);
    if (o.edge) skillEdge(e);
  }
};
const area = (x, z, r, d, o) => {
  for (const e of [...mobs]) if (hypot(e.x - x, e.z - z) < r + e.r) hitMob(e, d, o);
};
/* the body breaks up from the top while the curse leaves it */
const fxDie = (e) => {
  const y = e.g.position.y,
    b = e.boss,
    c = b ? 0xffc25e : 0xe05bd0,
    h = fxTall(e);
  fxDissolve(e.g, h, c, b ? 1.7 : 0.7);
  fxShards(e.x, y + h * 0.45, e.z, [c, b ? 0xe05bd0 : 0x8c3f9c, 0x2b1a3c], b ? 46 : 15, {
    v: b ? 6 : 2.6,
    up: b ? 8 : 4.5,
    g: b ? 5 : 3,
    l: b ? 1.5 : 0.8,
    s: 0.1 * e.s,
    from: e.r * 0.6,
  });
  puff(e.x, y + 1, e.z, c, b ? 50 : 12, b ? 7 : 3, 0.3, 0.9, b ? 1 : -1);
  if (b) {
    ring(e.x, e.z, 9, c, 1.2);
    fxPillar(e.x, e.z, c, 2.2, 13, 1.5);
    fxLight(e.x, y + 3, e.z, c, 1.8, 1.3);
    fxStop(0.12);
    fxShake(0.45);
  }
};
const die = (e) => {
  S.kills++;
  fxDie(e);
  beep(180, 50, 0.3, 'sawtooth', 0.16);
  if (curse() == 'Echo' && !e.boss) {
    const { x, z, dmg } = e;
    warn(x, z, 2.8, 0.8);
    later(0.8, () => {
      ring(x, z, 2.8, 0xff4a3d);
      if (hypot(P.x - x, P.z - z) < 2.8) hurt(dmg * 0.9);
    });
  }
  removeMob(e);
  if (foe == e) foeT = 0.4;
  S.mp = Math.min(maxMp(), S.mp + 6);
  const gain = round(
    mobXp(e.lvl) *
      (e.boss ? 4 : 1) *
      clamp(1 - (S.lvl - e.lvl - 1) * 0.18, 0.25, 1) *
      (1 + (worn('luck') + worn('compass')) / 100),
  );
  lootKill(e);
  questKill(e);
  addXp(gain);
  skillKill(e);
  if (!S.sys) later(0.45, sysWake);
  if (S.mode == 'tower' && !mobs.length && !P.dead) later(0.6, floorClear);
};
/* never over a fallen body: wait until he stands again */
const sysWake = () => {
  if (P.dead) later(0.5, sysWake);
  else awaken();
};
const addXp = (n) => {
  S.xp += n;
  let up = false;
  while (S.xp >= need(S.lvl)) {
    S.xp -= need(S.lvl);
    S.lvl++;
    S.pts += 3;
    up = true;
  }
  if (up) {
    S.hp = maxHp();
    S.mp = maxMp();
    fxLevelUp();
    chord([392, 523, 659, 784]);
    const u = skillNews()
      ? skillNews()
      : S.lvl == 10 && !S.book
        ? 'The gate has felt you. Someone is waiting there'
        : '3 points to spend';
    toast('Level ' + S.lvl, u);
    save();
  }
};
const heal = (n) => {
  if (curse() == 'Withering') n *= 0.5;
  n = round(Math.min(n, maxHp() - S.hp));
  if (n > 0) {
    S.hp += n;
    pop(P.x, P.y + 2.2, P.z, '+' + n, '#8dea8e');
    fxShards(P.x, P.y + 0.4, P.z, [0x8dea8e, 0xd8ffd0], 8, {
      v: 0.5,
      up: 3,
      g: 0.5,
      l: 0.9,
      s: 0.07,
      from: 0.7,
      turn: 1.4,
    });
  }
};
const hurt = (d) => {
  if (P.inv > 0 || P.dead || modal || P.rise > 0) return;
  d *= 60 / (60 + stat.def * 2.4);
  d *= 1 - Math.min(S.hard ? 0.2 : 0.4, S.falls * (S.hard ? 0.03 : 0.06));
  if (curse() == 'Glass') d *= 1.4;
  d = round(lootGuard(skillGuard(Math.max(1, d * rnd(0.9, 1.1)))));
  if (d < 1) {
    P.inv = 0.45;
    return;
  }
  S.hp -= d;
  P.inv = 0.45;
  P.hurt = 1;
  {
    let n = null,
      b = 9;
    for (const e of mobs) {
      const q = hypot(e.x - P.x, e.z - P.z);
      if (q < b) {
        b = q;
        n = e;
      }
    }
    if (n && b > 0.01) {
      P.vx += ((P.x - n.x) / b) * 4;
      P.vz += ((P.z - n.z) / b) * 4;
    }
  }
  shake = calm ? 0 : 0.3;
  pop(P.x, P.y + 2.2, P.z, '-' + d, '#ff9a86');
  fxShards(P.x, P.y + 1.1, P.z, [0xff7d5c, 0xffc0a0], 8, { v: 5, up: 3, l: 0.4, s: 0.06, len: 3 });
  beep(120, 55, 0.18, 'sawtooth', 0.25);
  if (S.hp <= 0 && skillRewind()) return;
  if (S.hp <= 0) {
    S.hp = 0;
    P.dead = true;
    skillOff();
    P.roll = P.veil = P.mx = P.mz = 0;
    P.buf = null;
    S.deaths++;
    S.falls++;
    puff(P.x, P.y + 1, P.z, 0xff7d5c, 30, 4);
    later(1.3, () =>
      endBox(
        'You fell',
        S.mode == 'tower'
          ? 'Floor ' + S.floor + ' keeps its curse. You keep everything you earned.'
          : 'The tide carries you back to the wreck. You keep everything you earned.',
        [['Get up', respawn]],
      ),
    );
  }
};
/* each fall teaches him something: until the next floor is reached, blows weigh 6% less per fall, down to 60% */
const respawn = () => {
  close();
  S.hp = maxHp();
  S.mp = maxMp();
  dropShots();
  if (S.mode == 'tower') {
    enterFloor(S.floor);
    if (S.falls > 1) say('You know its tricks better now. Its blows hurt less.');
  } else {
    clearMobs();
    place(START);
  }
  P.inv = 1.5;
  save();
};
const dropShots = () => {
  for (const s of shots.splice(0)) scene.remove(s.m);
};
/* a new spot, and a clean start there: nothing left over from a dash, a fall or a death */
let placeAt = '';
const place = (p) => {
  if (placeAt != S.mode + S.floor) {
    placeAt = S.mode + S.floor;
    if (run) S.falls = 0;
  }
  P.x = P.sx = p.x;
  P.z = P.sz = p.z;
  P.y = ground(p.x, p.z);
  P.vx = P.vz = P.vy = P.mx = P.mz = P.roll = P.bad = 0;
  P.air = P.jumped = P.dead = false;
  P.buf = null;
  P.p0 = null;
  if (S.hp <= 0) S.hp = maxHp();
  if (wolf) {
    wolf.x = P.x + 1;
    wolf.z = P.z + 1;
    wolf.p0 = null;
  }
};

/* A key pressed a moment too early is remembered and used as soon as it can be. */
const WANT = {
  strike: () => strike(),
  dodge: () => dodge(),
  jump: () => jump(),
  q: () => wave(),
  e: () => castE(),
  r: () => castR(),
};
let wantAgain = false;
const want = (k, t = 0.22) => {
  if (!wantAgain) {
    P.buf = k;
    P.bt = t;
  }
};
const wantStep = (dt) => {
  if (!P.buf) return;
  P.bt -= dt;
  const k = P.buf;
  const ready =
    k == 'strike'
      ? P.cd <= 0 && P.roll <= 0
      : k == 'dodge'
        ? P.rcd <= 0
        : k == 'jump'
          ? !P.air && P.roll <= 0
          : P[k] <= 0 && P.roll <= 0;
  if (ready && !P.dead && P.rise <= 0) {
    P.buf = null;
    wantAgain = true;
    WANT[k]();
    wantAgain = false;
  } else if (P.bt <= 0) P.buf = null;
};

/* attacks */
const strike = () => {
  if (P.dead || P.rise > 0 || modal) return;
  if (P.cd > 0 || P.roll > 0) return want('strike', Math.max(0.22, Math.min(P.roll, 0.34) + 0.05));
  if (!S.sword) {
    P.cd = 0.5;
    P.sw = 0.25;
    P.ct = 0;
    say('Bare hands will not be enough here. Follow the light inland.');
    return;
  }
  const t = aim(3.4);
  face(t);
  P.combo = P.ct > 0 ? (P.combo + 1) % 3 : 0;
  P.ct = 0.9;
  const big = P.combo == 2;
  P.cd = (big ? 0.5 : 0.34) / (1 + stat.agi * 0.012) / (skillBuff.over > 0 ? 1.5 : 1);
  P.sw = 0.22;
  P.swm = 0.22;
  const gap = t ? hypot(t.x - P.x, t.z - P.z) - t.r : 0,
    go = t ? clamp((gap - 1.1) * 9, 0, 14) : 2;
  P.vx += sin(P.a) * go;
  P.vz += cos(P.a) * go;
  P.mx *= 0.3;
  P.mz *= 0.3;
  slash(big);
  beep(big ? 300 : 480, 140, 0.13, 'triangle', 0.18);
  let d = swordDmg() * (big ? 1.6 : 1),
    crit = false;
  if (P.veil > 0) {
    d *= 1.7;
    crit = true;
    P.veil = 0;
  }
  let hit = false;
  for (const e of [...mobs]) {
    const dx = e.x - P.x,
      dz = e.z - P.z,
      q = hypot(dx, dz) - e.r;
    if (q > (big ? 2.9 : 2.4)) continue;
    const c = (dx * sin(P.a) + dz * cos(P.a)) / (hypot(dx, dz) || 1);
    if (c > -0.1 || q < 0.5) {
      hit = true;
      hitMob(e, d, { push: big ? 9 : 4, crit, edge: big ? 2 : 1 });
    }
  }
  if (hit) fxStop(big || crit ? 0.08 : 0.04);
  if (big) {
    fxThird(hit);
  }
};
/* third cut of the combo: the ground feels it */
const fxThird = (hit) =>
  later(0.13, () => {
    const x = P.x + sin(P.a) * 1.9,
      z = P.z + cos(P.a) * 1.9;
    ring(x, z, 1.7, 0xffc25e, 0.4, 0.4);
    fxShards(x, ground(x, z) + 0.15, z, [0xe9d2a2, 0xcdbba4, 0xffc25e], 12, {
      v: 6,
      up: 4.5,
      l: 0.5,
      s: 0.1,
      a: P.a,
      wide: 1.8,
      from: 0.3,
    });
    if (hit) fxShake(0.14);
  });
const fxAt =
  (h, side = 0) =>
  (v) => (v.set(P.x + cos(P.a) * side, P.y + h, P.z - sin(P.a) * side), true);
const fxDodge = () => {
  const c = S.job && S.job != 'flame' ? JOBS[S.job].c : 0x9ffff0,
    on = (f) => (v) => P.roll > 0 && f(v);
  fxGhost(c);
  fxTrail(on(fxAt(1.15, 0.22)), c, 0.13, 0.6);
  fxTrail(on(fxAt(0.6, -0.22)), 0xeafffb, 0.1, 0.5);
  fxShards(P.x, P.y + 0.1, P.z, [0xe9d2a2, 0xcdbba4], 7, { v: 3.5, up: 2.4, l: 0.4, s: 0.08, a: P.a + PI, wide: 0.8 });
};
/* the dodge cuts any swing short, and nothing can touch him until just after it ends */
const dodge = () => {
  if (P.dead || P.rise > 0 || modal) return;
  if (P.rcd > 0) return want('dodge', 0.18);
  const m = wish();
  if (m !== null) P.a = m;
  P.ra = P.a;
  P.roll = 0.34;
  P.rcd = 0.75 / (1 + worn('feather') / 100);
  P.sw = 0;
  P.cd = Math.min(P.cd, 0.34);
  P.inv = Math.max(P.inv, 0.4);
  P.buf = null;
  fxDodge();
  beep(200, 420, 0.12, 'sine', 0.12);
};
const jump = () => {
  if (P.dead || P.rise > 0 || modal) return;
  if (P.roll > 0 || (P.air && (P.jumped || P.since > MOVE.coyote))) return want('jump', 0.16);
  P.air = P.jumped = true;
  P.vy = MOVE.jump;
  P.y = Math.max(P.y, ground(P.x, P.z));
  P.buf = null;
  fxShards(P.x, P.y + 0.05, P.z, [0xe9d2a2, 0xcdbba4], 5, { v: 2, up: 2, l: 0.35, s: 0.07 });
  beep(240, 380, 0.12, 'sine', 0.1);
};
const shoot = (o) =>
  shots.push(
    Object.assign(
      {
        x: P.x + sin(P.a) * 0.7,
        y: P.y + 1.1,
        z: P.z + cos(P.a) * 0.7,
        vx: sin(P.a) * 18,
        vz: cos(P.a) * 18,
        l: 1.4,
        r: 0.5,
        mine: true,
      },
      o,
    ),
  );
/* a pale heart, a coloured shell and a dark edge, so shots read against sand, sky and spells. Shapes and materials are shared */
const fxOrbs = {};
const orb = (s, c) => {
  const k = s + '_' + c,
    q =
      fxOrbs[k] ||
      (fxOrbs[k] = [
        fxKeep(ico(s, 1)),
        fxKeep(glow(c, { transparent: true, opacity: 0.72 })),
        fxKeep(ico(s * 0.62, 1)),
        fxKeep(glow(new T.Color(c).lerp(new T.Color(0xffffff), 0.85))),
        fxKeep(ico(s * 1.28, 1)),
        fxKeep(glow(new T.Color(c).multiplyScalar(0.28), { side: T.BackSide })),
      ]),
    m = new T.Mesh(q[0], q[1]);
  m.renderOrder = 3;
  m.add(new T.Mesh(q[2], q[3]), new T.Mesh(q[4], q[5]));
  scene.add(m);
  return m;
};
/* what flies with a shot, and what it leaves. The shot is gone once its mesh leaves the scene */
const fxFly = (m, c, w, step, end) => {
  fxTrail((v) => (m.parent ? (v.copy(m.position), true) : false), c, w);
  fxWhile(
    (dt, t) => {
      if (!m.parent) return false;
      step && step(dt, t);
    },
    (here) => here && end && end(m.position.x, m.position.y, m.position.z),
  );
};
const fxFireG = [fxKeep(ico(0.27, 1)), fxKeep(ico(0.4, 1)), fxKeep(shift(cone(0.34, 1.15, 6), 0, 0, -0.5, -PI / 2))],
  fxFireM = [
    fxKeep(glow(0xfff0c0)),
    fxKeep(glow(0xffa53d, { transparent: true, opacity: 0.55, depthWrite: false })),
    fxKeep(glow(0xff6a2b, { transparent: true, opacity: 0.45, depthWrite: false })),
  ];
const fxFireball = () => {
  const g = new T.Group(),
    q = fxFireG.map((x, i) => new T.Mesh(x, fxFireM[i]));
  g.add(...q);
  g.rotation.y = P.a;
  scene.add(g);
  let n = 0;
  fxFly(
    g,
    0xff7a2e,
    0.26,
    (dt, t) => {
      q[1].rotation.set(t * 9, t * 7, 0);
      q[2].scale.set(1, 1, 1 + sin(t * 14) * 0.12);
      n += dt;
      if (n > 0.03) {
        n = 0;
        fxShards(g.position.x, g.position.y, g.position.z, [0xffb25e, 0xff6a2b, 0xd9401c], 1, {
          v: 1.2,
          up: 2,
          g: -2,
          l: 0.45,
          s: 0.11,
        });
      }
    },
    (x, y, z) => {
      fxBlast(x, y, z, 2.9, 0xff5a1f, 0xffe2a0, 0.5);
      fxShards(x, y, z, [0xffb25e, 0xff6a2b, 0x5a2418], 20, { v: 8, up: 6, l: 0.7, s: 0.12 });
      fxStain(x, z, 2.4, 0x3a1710, 1.8);
      fxLight(x, y + 1, z, 0xff8a4d, 1.5, 0.45);
      fxShake(0.12);
    },
  );
  return g;
};
const fxIceShotG = fxKeep(merge([shift(cone(0.17, 0.95, 5), 0, 0.4, 0), shift(cone(0.17, 0.4, 5), 0, -0.27, 0, PI)]));
const fxIceShot = () => {
  const m = new T.Mesh(fxIceShotG, fxIceM);
  m.rotation.order = 'YXZ';
  m.rotation.set(PI / 2, P.a, 0);
  m.scale.setScalar(1.15);
  scene.add(m);
  fxFly(m, 0xbff0ff, 0.15, null, (x, y, z) => {
    fxShards(x, y, z, [0xbff0ff, 0x7fdcff, 0xffffff], 10, { v: 5, up: 4, l: 0.5, s: 0.09 });
    fxStain(x, z, 1.3, 0xbff0ff, 1.4);
  });
  return m;
};
const spend = (k, m, cd) => {
  if (P.dead || P.rise > 0 || modal) return false;
  if (P[k] > 0 || P.roll > 0) {
    if (P[k] < 0.35) want(k, Math.max(0.36, P.roll + 0.05));
    return false;
  }
  if (worn('choir') && k != 'q') m *= 0.75;
  if (S.mp < m) {
    say('Not enough mana.');
    return false;
  }
  S.mp -= m;
  P[k] = cd;
  P.sw = 0.22;
  return true;
};
const fxWaveM = [fxCrescent(0x7ff5e4, 0.55, 1.35, 1.5), fxCrescent(0xd6fff8, 0.7, 1.15, 1.1)];
const fxLightWave = () => {
  const g = new T.Group();
  fxWaveM.forEach((o, i) => {
    const m = new T.Mesh(o.geometry, o.material);
    m.renderOrder = 1;
    m.frustumCulled = false;
    m.rotation.z = i ? PI / 2 : 0.28;
    g.add(m);
  });
  g.rotation.set(0, P.a, 0);
  scene.add(g);
  const a = P.a,
    off = (q) => (v) =>
      g.parent ? (v.set(g.position.x + cos(a) * q, g.position.y + q * 0.28, g.position.z - sin(a) * q), true) : false;
  let n = 0;
  fxSwing({ a, c: 0xaef5ea, tilt: 0.5, follow: true });
  fxTrail(off(1.05), 0x7ff5e4, 0.12, 0.6);
  fxTrail(off(-1.05), 0x7ff5e4, 0.12, 0.6);
  fxWhile((dt, t) => {
    if (!g.parent) return false;
    g.scale.setScalar(smooth(-0.05, 0.12, t));
    n += dt;
    if (n > 0.05) {
      n = 0;
      fxShards(g.position.x, g.position.y - 0.7, g.position.z, [0x9ffff0, 0xeafffb], 1, {
        v: 1.5,
        up: 2.5,
        l: 0.4,
        s: 0.06,
        from: 0.8,
      });
    }
  });
  return g;
};
const wave = () => {
  if (!S.sword || !spend('q', 9, 1.3)) return;
  face(aim(16));
  const m = fxLightWave();
  shoot({ m, flat: 1, r: 1.1, d: swordDmg() * 0.7 + stat.mag, pierce: new Set(), c: 0x9ffff0 });
  beep(700, 250, 0.2, 'triangle', 0.2);
};
/* shadow: smoke folds in where you were and opens where you are */
const fxShadowC = [0xb07bff, 0x5a2f9e, 0x2a1650];
let fxShadowFrom = null;
const fxShadowOut = () => {
  const { x, y, z } = P;
  fxShadowFrom = [x, y, z];
  fxGhost(0x7a4bd0, 0.5, 0.6);
  puff(x, y + 1, z, 0x4a2590, 16, 2.2, 0.6, 0.7, -0.5);
  fxShards(x, y + 1, z, fxShadowC, 12, { v: 2.5, up: 3.5, g: 1, l: 0.7, s: 0.12, from: 0.4, turn: 1.5 });
  ring(x, z, 1.8, 0xb07bff, 0.45);
};
const fxShadowIn = () => {
  const [x, y, z] = fxShadowFrom;
  let k = 0;
  fxTrail(
    (v) => {
      k += 0.1;
      v.set(lerp(x, P.x, Math.min(1, k)), lerp(y, P.y, Math.min(1, k)) + 1.1, lerp(z, P.z, Math.min(1, k)));
      return k < 1.6;
    },
    0x8a55e6,
    0.4,
    0.65,
  );
  puff(P.x, P.y + 1, P.z, 0x7a4bd0, 16, 3, 0.45, 0.6, 0);
  fxShards(P.x, P.y + 0.8, P.z, fxShadowC, 14, { v: 4.5, up: 4, g: 6, l: 0.55, s: 0.12, turn: 0.8 });
  ring(P.x, P.z, 2.4, 0xb07bff, 0.5);
};
const castE = () => {
  if (SKILL_CAST[S.job]?.e) return castSkill('e');
  const J = JOBS[S.job];
  if (!J || !spend('e', J.e[2], J.e[3])) return;
  const d = magicDmg(),
    t = aim(17);
  face(t);
  const o = { c: J.c, css: J.css };
  if (S.job == 'flame') {
    shoot({ m: fxFireball(), d: d * 1.15, o: { ...o, burn: d * 0.18 }, boom: 3.2, c: J.c });
    beep(160, 320, 0.25, 'sawtooth', 0.15);
  }
  if (S.job == 'frost') {
    const a = P.a;
    for (const q of [-0.2, 0, 0.2]) {
      P.a = a + q;
      const m = fxIceShot();
      shoot({ m, keep: 1, d: d * 0.62, o: { ...o, slow: 3.5 }, c: J.c });
    }
    P.a = a;
    beep(1200, 700, 0.2, 'triangle', 0.16);
  }
  if (S.job == 'storm') {
    let f = { x: P.x, y: P.y + 1.4, z: P.z },
      hit = new Set(),
      k = 0;
    let n = t;
    if (!n) bolt(f, { x: P.x + sin(P.a) * 9, y: P.y + 1, z: P.z + cos(P.a) * 9 }, J.c);
    while (n && k < 4) {
      const b = { x: n.x, y: n.g.position.y + 1.2, z: n.z };
      bolt(f, b, J.c);
      fxShards(b.x, b.y, b.z, [J.c, 0xfffbe0], 9, { v: 7, up: 4, l: 0.35, s: 0.05, len: 4 });
      ring(b.x, b.z, 1.7, J.c, 0.4);
      if (!k) fxLight(b.x, b.y + 1, b.z, 0xffefa0, 1.3, 0.35);
      hit.add(n);
      hitMob(n, d * (1 - 0.15 * k), o);
      f = b;
      k++;
      n = mobs
        .filter((e) => !hit.has(e) && hypot(e.x - b.x, e.z - b.z) < 9)
        .sort((a, c) => hypot(a.x - b.x, a.z - b.z) - hypot(c.x - b.x, c.z - b.z))[0];
    }
    beep(1500, 120, 0.18, 'sawtooth', 0.18);
  }
  if (S.job == 'shadow') {
    fxShadowOut();
    if (t) {
      const a = atan2(t.x - P.x, t.z - P.z);
      const to = physFree(t.x + sin(a) * (t.r + 1), t.z + cos(a) * (t.r + 1));
      if (to) {
        P.x = to.x;
        P.z = to.z;
        P.p0 = null;
        if (!P.air) P.y = ground(P.x, P.z);
      }
      face(t);
      slash(true, J.c);
      hitMob(t, d * 1.35, { ...o, crit: true });
      fxStop(0.07);
    } else tryMove(sin(P.a) * 6, cos(P.a) * 6);
    P.inv = Math.max(P.inv, 0.4);
    fxShadowIn();
    beep(300, 900, 0.15, 'sine', 0.2);
  }
  if (S.job == 'nature') {
    heal(maxHp() * 0.16 + stat.mag * 2);
    area(P.x, P.z, 4.6, d * 0.75, { ...o, push: 5 });
    thorns(4.6);
    beep(440, 880, 0.3, 'sine', 0.2);
  }
};
const thorns = (r) => {
  const l = [];
  for (let i = 0; i < 30; i++) {
    const o = i % 3,
      a = (i / 30) * PI * 2 + rnd(-0.08, 0.08),
      q = r * [0.4, 0.65, 0.83][o];
    l.push({
      x: P.x + sin(a) * q,
      z: P.z + cos(a) * q,
      s: [0.75, 1.05, 1.25][o] * rnd(0.8, 1.15),
      rx: cos(a) * 0.45,
      rz: -sin(a) * 0.45,
      wait: o * 0.09,
    });
  }
  fxSpikes(l, fxThornG, fxThornM, 1.05);
  ring(P.x, P.z, r, 0x79e07a, 0.7);
  fxStain(P.x, P.z, r, 0x2f7a4c, 1.6);
  fxShards(P.x, P.y + 0.5, P.z, [0xffb3d1, 0xfff1f5, 0x9be08a, 0x4fae58], 26, {
    v: 4.5,
    up: 5.5,
    g: 5,
    l: 1.1,
    s: 0.1,
    from: 1,
    turn: 0.7,
  });
  puff(P.x, P.y + 0.6, P.z, 0x8dea8e, 12, 2, 0.28, 1, -1.5);
};
const fxMeteorG = [fxKeep(ico(1.05)), fxKeep(ico(1.35, 1)), fxKeep(shift(cone(1.25, 6.5, 7), 0, 3.1, 0))],
  fxMeteorM = [
    fxKeep(M(0x4a2018, { emissive: 0x7a2408 })),
    fxKeep(glow(0xffa53d, { transparent: true, opacity: 0.45, depthWrite: false })),
    fxKeep(glow(0xff6a2b, { transparent: true, opacity: 0.38, depthWrite: false })),
  ];
const meteor = (x, z, hit) => {
  fxMark(x, z, 4.4, 0.75, 0xffd08a);
  const o = new T.Group(),
    y = ground(x, z),
    q = fxMeteorG.map((g, i) => new T.Mesh(g, fxMeteorM[i])),
    at = (k) => o.position.set(x + k * 9, y + k * 24, z - k * 5);
  o.add(...q);
  at(1);
  q[2].quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(9, 24, -5).normalize());
  fxTimed(o, 0.75, (k) => {
    at(k);
    q[0].rotation.set(k * 9, k * 5, 0);
    puff(o.position.x, o.position.y + 0.6, o.position.z, 0xff6a2b, 2, 1.4, 0.8, 0.5, -1);
    fxShards(o.position.x, o.position.y + 1, o.position.z, [0xffb25e, 0xff6a2b, 0x5a2418], 1, {
      v: 2,
      up: 3,
      g: 2,
      l: 0.6,
      s: 0.15,
    });
  });
  fxTrail((v) => (o.parent ? (v.copy(o.position), true) : false), 0xff7a2e, 0.9, 0.6);
  return () => {
    ring(x, z, 5, 0xffb25e, 0.6);
    ring(x, z, 3.4, 0xffe2a0, 0.45);
    fxBlast(x, y + 0.4, z, 4.4, 0xff5a1f, 0xffe2a0, 0.75);
    fxPillar(x, z, 0xff8a4d, 2, 6, 0.6);
    fxStain(x, z, 4.8, 0x3a1710, 3);
    puff(x, y + 0.5, z, 0xff6a2b, 34, 8, 0.5, 0.9);
    fxShards(x, y + 0.4, z, [0x4a2018, 0x6b3524, 0xffb25e, 0xff6a2b], 36, {
      v: 9,
      up: 10,
      g: 15,
      l: 1,
      s: 0.19,
      from: 0.8,
    });
    fxLight(x, y + 2, z, 0xff8a4d, 2, 0.8);
    fxStop(0.09);
    fxShake(0.45);
    beep(110, 30, 0.5, 'sawtooth', 0.3);
    hit && hit();
  };
};
const fxDeepFreeze = (r) => {
  const { x, z } = P,
    y = P.y,
    l = [];
  for (let i = 0; i < 34; i++) {
    const o = i < 8 ? 0 : i < 19 ? 1 : 2,
      n = [8, 11, 15][o],
      a = ((i - [0, 8, 19][o]) / n) * PI * 2 + rnd(-0.12, 0.12),
      q = r * [0.32, 0.58, 0.82][o] * rnd(0.93, 1.07);
    l.push({
      x: x + sin(a) * q,
      z: z + cos(a) * q,
      s: [0.55, 0.8, 1.05][o] * rnd(0.75, 1.2),
      rx: cos(a) * 0.5,
      rz: -sin(a) * 0.5,
      wait: o * 0.1,
    });
  }
  fxSpikes(l, fxIceG, fxIceM, 1.5);
  ring(x, z, r, 0x7fdcff, 0.7);
  ring(x, z, r * 0.7, 0xe6fbff, 0.9);
  fxStain(x, z, r, 0xbff0ff, 3.2);
  fxBlast(x, y + 0.6, z, 3.2, 0x7fdcff, 0xeefcff, 0.5);
  fxShards(x, y + 0.6, z, [0xbff0ff, 0x7fdcff, 0xffffff], 30, { v: 10, up: 5, g: 7, l: 0.9, s: 0.1 });
  puff(x, y + 0.5, z, 0xcdf3ff, 26, 7, 0.45, 1.1, 0.5);
  fxLight(x, y + 2, z, 0x7fdcff, 1.6, 0.7);
  fxShake(0.2);
};
const fxThunder = (x0, z0, c) => {
  const x1 = P.x,
    z1 = P.z,
    y = P.y,
    L = hypot(x1 - x0, z1 - z0),
    a = { x: x0, y: ground(x0, z0) + 1, z: z0 },
    b = { x: x1, y: y + 1, z: z1 };
  fxGhost(c, 0.45, 0.55);
  bolt(a, b, c);
  bolt({ ...a, y: a.y + 0.5 }, { ...b, y: b.y - 0.4 }, c);
  for (let i = 1; i < 4; i++) {
    const k = i / 4,
      x = lerp(x0, x1, k),
      z = lerp(z0, z1, k),
      g = ground(x, z);
    bolt({ x, y: g + 1.1, z }, { x: x + rnd(-2.2, 2.2), y: g + 0.1, z: z + rnd(-2.2, 2.2) }, c);
    fxShards(x, g + 0.6, z, [c, 0xfffbe0], 5, { v: 7, up: 4, l: 0.4, s: 0.05, len: 5 });
  }
  ring(x0, z0, 1.8, c, 0.4);
  ring(x1, z1, 3, c, 0.5);
  fxStain(lerp(x0, x1, 0.5), lerp(z0, z1, 0.5), Math.max(1.5, L * 0.32), 0x4a4020, 1.2);
  fxShards(x1, y + 0.8, z1, [c, 0xfffbe0], 14, { v: 9, up: 5, l: 0.45, s: 0.06, len: 5, a: P.a, wide: 1.2 });
  fxLight(x1, y + 1.5, z1, 0xffefa0, 1.5, 0.45);
  fxStop(0.07);
  fxShake(0.22);
};
/* veil: slow shrouds turn around you for as long as it holds */
const fxVeil = () => {
  const { x, y, z } = P;
  ring(x, z, 3.4, 0xb07bff, 0.7);
  fxStain(x, z, 3, 0x2a1650, 1.8);
  puff(x, y + 1, z, 0x4a2590, 30, 2.6, 0.65, 1.1, -0.6);
  fxShards(x, y + 0.6, z, fxShadowC, 20, { v: 2, up: 4.5, g: 1, l: 1, s: 0.12, from: 0.8, turn: 1.4 });
  const g = new T.Group(),
    ms = [0, 1, 2].map((i) => {
      const o = fxCrescent(i == 1 ? 0xc9a6ff : 0x7a4bd0, 0.5 + i * 0.12, 0.85 + i * 0.12, 1.15);
      o.material.userData.keep = false;
      o.material.uniforms.lift.value = 0.3;
      o.position.y = 0.45 + i * 0.55;
      g.add(o);
      return o;
    });
  scene.add(g);
  let n = 0;
  fxWhile(
    (dt, t) => {
      if (P.veil <= 0 || P.dead) return false;
      const k = smooth(0, 0.3, t) * smooth(0, 0.6, P.veil);
      g.position.set(P.x, P.y, P.z);
      ms.forEach((o, i) => {
        o.rotation.y = t * (i % 2 ? -1.6 : 1.9) + i * 2;
        o.material.uniforms.al.value = 0.85 * k;
      });
      n += dt;
      if (n > 0.12) {
        n = 0;
        fxShards(P.x, P.y + 0.2, P.z, fxShadowC, 1, { v: 0.4, up: 2, g: 0, l: 0.8, s: 0.08, from: 0.6 });
      }
    },
    () => {
      puff(P.x, P.y + 1, P.z, 0x7a4bd0, 12, 2.5, 0.4, 0.5, 0);
      drop(g);
    },
  );
};
const castR = () => {
  if (SKILL_CAST[S.job]?.r) return castSkill('r');
  const J = JOBS[S.job];
  if (!J) return;
  if (S.lvl < 5) {
    say('Your second power wakes at level 5.');
    return;
  }
  if (!spend('r', J.r[2], J.r[3])) return;
  const d = magicDmg(),
    t = aim(18),
    o = { c: J.c, css: J.css };
  face(t);
  if (S.job == 'flame') {
    const x = t ? t.x : P.x + sin(P.a) * 7,
      z = t ? t.z : P.z + cos(P.a) * 7;
    later(
      0.75,
      meteor(x, z, () => area(x, z, 4.4, d * 2.6, { ...o, burn: d * 0.25 })),
    );
  }
  if (S.job == 'frost') {
    fxDeepFreeze(8);
    area(P.x, P.z, 8, d * 1.2, { ...o, ice: 3.2, slow: 5 });
    beep(1600, 300, 0.5, 'triangle', 0.25);
  }
  if (S.job == 'storm') {
    const x0 = P.x,
      z0 = P.z,
      sx = sin(P.a),
      sz = cos(P.a);
    tryMove(sx * 10, sz * 10);
    P.inv = Math.max(P.inv, 0.5);
    fxThunder(x0, z0, J.c);
    const L = hypot(P.x - x0, P.z - z0) || 1;
    for (const e of [...mobs]) {
      const k = clamp(((e.x - x0) * (P.x - x0) + (e.z - z0) * (P.z - z0)) / (L * L), 0, 1);
      if (hypot(e.x - lerp(x0, P.x, k), e.z - lerp(z0, P.z, k)) < 2.6 + e.r) hitMob(e, d * 1.8, { ...o, push: 4 });
    }
    beep(900, 60, 0.35, 'sawtooth', 0.25);
  }
  if (S.job == 'shadow') {
    P.veil = 5;
    for (const e of mobs) if (!e.boss) ((e.st = 'idle'), (e.t = 2));
    fxVeil();
    beep(500, 100, 0.5, 'sine', 0.2);
  }
  if (S.job == 'nature') callWolf(20);
};
/* the spirit wolf: solid enough to have a shape, lit from within */
const callWolf = (t) => {
  if (wolf) {
    wolf.t = t;
    return;
  }
  const g = new T.Group(),
    mat = (c, e, o) => M(c, { emissive: e, transparent: true, opacity: o }),
    coat = mat(0x6fd486, 0x1f6b40, 0.88),
    light = mat(0xd6ffd9, 0x4f9f62, 0.92),
    dark = mat(0x3f9a66, 0x124a30, 0.88),
    add = (l, m) => {
      const o = mesh(merge(l), m, 0, 0, 0, g);
      o.castShadow = false;
      return o;
    };
  const lump = (r, x, y, z, sx, sy, sz) => {
    const q = ico(r, 1);
    q.scale(sx, sy, sz);
    q.translate(x, y, z);
    return q;
  };
  add(
    [
      lump(0.34, 0, 0.92, 0.32, 0.95, 1.1, 1.15),
      lump(0.27, 0, 0.88, -0.32, 0.85, 0.95, 1.6),
      lump(0.21, 0, 1.3, 0.78, 0.95, 0.9, 1.05),
    ],
    coat,
  );
  add(
    [
      lump(0.3, 0, 1.1, 0.5, 1.05, 1.05, 0.8),
      shift(cone(0.1, 0.36, 5), 0, 1.22, 1.08, PI / 2),
      shift(cone(0.15, 0.75, 5), 0, 1.02, -1, -2.1),
    ],
    light,
  );
  add(
    [
      shift(cone(0.08, 0.27, 4), -0.12, 1.57, 0.72, 0, 0.12),
      shift(cone(0.08, 0.27, 4), 0.12, 1.57, 0.72, 0, -0.12),
      ...[0, 1, 2, 3].map((i) => shift(cone(0.09, 0.34, 4), 0, 1.38 - i * 0.09, 0.36 - i * 0.24, -0.7)),
    ],
    dark,
  );
  for (const x of [-0.09, 0.09]) {
    const e = mesh(ico(0.035), glow(0xffffff), x, 1.36, 0.97, g);
    e.castShadow = false;
  }
  const legs = [
    [-0.17, 0.42],
    [0.17, 0.42],
    [-0.15, -0.55],
    [0.15, -0.55],
  ].map(([x, z]) => {
    const p = new T.Group();
    p.position.set(x, 0.8, z);
    const o = mesh(
      merge([
        shift(cyl(0.085, 0.06, 0.45, 5), 0, -0.2, 0, 0.12),
        shift(cyl(0.05, 0.045, 0.42, 5), 0, -0.57, 0, -0.1),
        lump(0.075, 0, -0.77, 0.05, 1, 0.6, 1.4),
      ]),
      dark,
      0,
      0,
      0,
      p,
    );
    o.castShadow = false;
    g.add(p);
    return p;
  });
  scene.add(g);
  const w = (wolf = { g, x: P.x + 1, z: P.z + 1, t, cd: 0, a: 0 }),
    y = ground(w.x, w.z);
  g.position.set(w.x, y, w.z);
  ring(w.x, w.z, 3, 0x79e07a, 0.7);
  fxPillar(w.x, w.z, 0x8dea8e, 1.1, 4.5, 0.9);
  fxShards(w.x, y + 0.4, w.z, [0x8dea8e, 0xd8ffd0, 0x4fae58], 22, {
    v: 3,
    up: 5,
    g: 3,
    l: 1,
    s: 0.1,
    from: 0.5,
    turn: 1.2,
  });
  puff(w.x, y + 0.8, w.z, 0x79e07a, 14, 3, 0.35, 0.8, 0);
  let n = 0,
    x0 = w.x,
    z0 = w.z;
  fxTrail(
    (v) => (w == wolf ? (v.set(w.x - sin(w.a) * 0.95, g.position.y + 1.1, w.z - cos(w.a) * 0.95), true) : false),
    0x8dea8e,
    0.17,
    0.5,
  );
  fxWhile((dt, q) => {
    if (w != wolf) return false;
    const go = hypot(w.x - x0, w.z - z0) > dt * 1.5;
    x0 = w.x;
    z0 = w.z;
    g.scale.setScalar(smooth(-0.05, 0.35, q));
    legs.forEach((l, i) => (l.rotation.x = go ? sin(q * 15 + (i % 3 ? PI : 0)) * 0.75 : l.rotation.x * 0.85));
    n += dt;
    if (n > 0.14) {
      n = 0;
      fxShards(w.x, g.position.y + 0.8, w.z, [0x8dea8e, 0xd8ffd0], 1, {
        v: 0.5,
        up: 1.6,
        g: 0,
        l: 0.7,
        s: 0.05,
        from: 0.4,
      });
    }
  });
};

/* ---------- movement ----------
   Metres and seconds. game.js calls physPlayer() once per fixed step; step() also moves monsters. */
const MOVE = {
  walk: 6.6,
  accel: 62,
  brake: 48,
  air: 0.4,
  dash: 15,
  jump: 8,
  gravity: 23,
  coyote: 0.1,
  slope: 1.25,
  deep: -0.75,
  high: 13,
  rim: 22.8,
};
const keys = {},
  stick = { x: 0, y: 0 };
let wishPull = 1;
/* the direction asked for, seen from the camera, or null */
const wish = () => {
  const x = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x,
    y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y,
    l = hypot(x, y);
  if (l < 0.15) return null;
  wishPull = clamp(l * 1.15, 0.3, 1);
  return -atan2(x, y) + camA + PI;
};
const canStand = (x, z) => {
  if (S.mode == 'tower') return hypot(x, z) < MOVE.rim;
  const y = ground(x, z);
  return y > MOVE.deep && y < MOVE.high;
};

/* solids sit in a grid of 4 m squares, each listing what can touch a body inside it */
const PHYS_CELL = 4,
  PHYS_PAD = 1.6,
  PHYS_NONE = [],
  physGrid = new Map();
let physCount = -1;
const physKey = (i, j) => (i + 500) * 1000 + j + 500;
const physNear = (x, z) => {
  if (physCount != solids.length) {
    physCount = solids.length;
    physGrid.clear();
    for (const s of solids) {
      const q = s.r + PHYS_PAD,
        c = (v) => floor(v / PHYS_CELL);
      for (let i = c(s.x - q); i <= c(s.x + q); i++)
        for (let j = c(s.z - q); j <= c(s.z + q); j++) {
          const k = physKey(i, j);
          physGrid.has(k) ? physGrid.get(k).push(s) : physGrid.set(k, [s]);
        }
    }
  }
  return physGrid.get(physKey(floor(x / PHYS_CELL), floor(z / PHYS_CELL))) || PHYS_NONE;
};
/* how far a circle reaches into the nearest solid; 0 when clear */
const physDepth = (x, z, r) => {
  if (S.mode == 'tower') return 0;
  let d = 0;
  for (const s of physNear(x, z)) d = Math.max(d, s.r + r - hypot(x - s.x, z - s.z));
  return d;
};
/* slide out of every solid it touches; a few rounds settle corners between two of them */
const push = (o, r) => {
  if (S.mode == 'tower') return;
  for (let n = 0; n < 4; n++) {
    let hit = false;
    for (const s of physNear(o.x, o.z)) {
      let dx = o.x - s.x,
        dz = o.z - s.z;
      const m = s.r + r;
      if (abs(dx) >= m || abs(dz) >= m) continue;
      let d = hypot(dx, dz);
      if (d >= m - 1e-4) continue;
      if (d < 1e-3) {
        dx = 1;
        dz = 0;
        d = 1;
      }
      o.x = s.x + (dx / d) * m;
      o.z = s.z + (dz / d) * m;
      hit = true;
    }
    if (!hit) return;
  }
};
const physOut = (x, z) => {
  const y = ground(x, z);
  return Math.max(MOVE.deep - y, y - MOVE.high, 0);
};
/* may o go from where it is to x,z? Out of bounds it may only head back in */
const physMay = (o, x, z, d) => {
  if (!canStand(x, z)) return !canStand(o.x, o.z) && S.mode != 'tower' && physOut(x, z) <= physOut(o.x, o.z);
  if (S.mode == 'tower') return true;
  const h = ground(x, z);
  return o.air ? h <= o.y + 0.35 : h - ground(o.x, o.z) < MOVE.slope * d + 0.02;
};
/* P.r is the cooldown of his second power, not a radius: his body is .4 wide. Monsters brush past stones, so none gets wedged */
const physHop = (o, dx, dz) => {
  const x0 = o.x,
    z0 = o.z,
    r = o === P ? 0.4 : Math.min(o.r, 0.6),
    d = hypot(dx, dz),
    x = x0 + dx,
    z = z0 + dz;
  if (physMay(o, x, z, d)) {
    o.x = x;
    o.z = z;
  } else if (S.mode == 'tower') {
    const l = hypot(x, z) || 1,
      k = (MOVE.rim - 0.01) / l;
    o.x = x * k;
    o.z = z * k;
  } else {
    /* too steep or too deep: go along the slope instead of stopping dead */
    let gx = ground(x + 0.3, z) - ground(x - 0.3, z),
      gz = ground(x, z + 0.3) - ground(x, z - 0.3);
    const g = hypot(gx, gz) || 1;
    gx /= g;
    gz /= g;
    const t = dx * -gz + dz * gx,
      sx = -gz * t,
      sz = gx * t;
    if (physMay(o, x0 + sx, z0 + sz, d)) {
      o.x = x0 + sx;
      o.z = z0 + sz;
    } else if (physMay(o, x, z0, d)) o.x = x;
    else if (physMay(o, x0, z, d)) o.z = z;
  }
  const was = physDepth(x0, z0, r);
  push(o, r);
  /* a gap too narrow to pass: stay put rather than be squeezed through or out to sea */
  if (physDepth(o.x, o.z, r) > Math.max(0.03, was) || (!canStand(o.x, o.z) && canStand(x0, z0))) {
    o.x = x0;
    o.z = z0;
  }
};
/* long moves are cut into short hops, so nothing thin is ever skipped */
const step = (o, dx, dz) => {
  const d = hypot(dx, dz);
  if (!(d > 1e-6)) return;
  const n = Math.ceil(d / 0.22);
  for (let i = 0; i < n; i++) physHop(o, dx / n, dz / n);
};
const tryMove = (dx, dz) => step(P, dx, dz);
/* the closest clear spot to x,z, or null */
const physFree = (x, z, r = 0.4) => {
  for (const q of [0, 0.7, 1.4, 2.1])
    for (let i = 0; i < (q ? 8 : 1); i++) {
      const X = x + sin(i * 0.785) * q,
        Z = z + cos(i * 0.785) * q;
      if (canStand(X, Z) && physDepth(X, Z, r) < 0.02) return { x: X, z: Z };
    }
  return null;
};

const physPlayer = (dt) => {
  const m = P.dead || P.rise > 0 ? null : wish(),
    sp =
      MOVE.walk *
      (1 + stat.agi * 0.007) *
      (hasJob('storm') ? 1.1 : 1) *
      (P.veil > 0 ? 1.25 : 1) *
      (skillBuff.over > 0 ? 1.25 : 1) *
      (curse() == 'Weight' ? 0.78 : 1);
  let moving = false;
  if (P.roll > 0) {
    const t = Math.min(P.roll, dt);
    P.roll -= dt;
    step(P, sin(P.ra) * MOVE.dash * t, cos(P.ra) * MOVE.dash * t);
    if (P.roll <= 0) {
      const k = m === null ? 0.35 : 0.9;
      P.mx = sin(P.ra) * sp * k;
      P.mz = cos(P.ra) * sp * k;
    }
  } else {
    let tx = 0,
      tz = 0;
    if (m !== null) {
      moving = true;
      const q = ((m - P.a + PI * 5) % (PI * 2)) - PI;
      if (P.sw <= 0) P.a += clamp(q, -dt * 13, dt * 13);
      const s = sp * wishPull * (P.sw > 0 ? 0.45 : 1) * (!P.air && P.y < -0.25 ? 0.8 : 1);
      tx = sin(m) * s;
      tz = cos(m) * s;
      if (clock - lastLook > 1.6 && !drag) {
        const b = ((P.a + PI - camA + PI * 5) % (PI * 2)) - PI;
        if (abs(b) < 2.4) camA += b * dt * 0.7;
      }
    }
    /* speed up and slow down over a few steps; less grip in the air */
    const dx = tx - P.mx,
      dz = tz - P.mz,
      l = hypot(dx, dz),
      most = (moving ? MOVE.accel : MOVE.brake) * (P.air ? MOVE.air : 1) * dt,
      k = l > most ? most / l : 1;
    P.mx += dx * k;
    P.mz += dz * k;
    const x0 = P.x,
      z0 = P.z;
    step(P, P.mx * dt, P.mz * dt);
    /* running into something takes the speed away, so he does not slide off it later */
    const w = hypot(P.mx, P.mz) * dt,
      got = hypot(P.x - x0, P.z - z0);
    if (w > 0.01 && got < w * 0.5) {
      P.mx *= 0.7;
      P.mz *= 0.7;
    }
  }
  if (P.vx || P.vz) {
    step(P, P.vx * dt, P.vz * dt);
    const f = Math.exp(-9 * dt);
    P.vx *= f;
    P.vz *= f;
    if (abs(P.vx) + abs(P.vz) < 0.02) P.vx = P.vz = 0;
  }
  /* monsters shoulder him aside, gently, and he rolls between them */
  if (P.roll <= 0 && !P.dead)
    for (const e of mobs) {
      const dx = P.x - e.x,
        dz = P.z - e.z,
        l = hypot(dx, dz),
        q = e.r + 0.3;
      if (l < q) {
        const s = Math.min(q - l, 9 * dt);
        l > 0.01 ? step(P, (dx / l) * s, (dz / l) * s) : step(P, s, 0);
      }
    }
  /* height */
  const g = ground(P.x, P.z);
  if (P.air) {
    P.since += dt;
    if (P.roll > 0) P.vy = 0;
    else P.vy -= MOVE.gravity * dt;
    P.y += P.vy * dt;
    if (P.y <= g && P.vy <= 0) {
      const v = P.vy;
      P.y = g;
      P.vy = 0;
      P.air = P.jumped = false;
      if (v < -5) {
        fxShards(P.x, g + 0.08, P.z, [0xe9d2a2, 0xcdbba4], 6, { v: 3, up: 1.8, l: 0.35, s: 0.08 });
        beep(130, 60, 0.1, 'sine', 0.12);
      }
    } else if (P.y < g) P.y = g;
  } else if (P.y - g > 0.6) {
    P.air = true;
    P.jumped = false;
    P.since = 0;
    P.vy = 0;
  } else {
    P.y = Math.max(g - 0.15, lerp(P.y, g, 1 - Math.exp(-30 * dt)));
    P.since = 0;
  }
  /* safety: remember good footing, and return to it if he is ever left where nobody can stand */
  if (canStand(P.x, P.z) && physDepth(P.x, P.z, 0.4) < 0.2) {
    P.bad = 0;
    if (!P.air) {
      P.sx = P.x;
      P.sz = P.z;
    }
  } else if ((P.bad += dt) > 1.2) {
    P.x = P.sx;
    P.z = P.sz;
    P.y = ground(P.x, P.z);
    P.p0 = null;
    P.bad = 0;
  }
  P.walk += dt * (moving && !P.air ? sp * wishPull * 1.6 : 0);
  P.moving = moving;
};
