'use strict';
/* ---------- monster behaviour and attacks ---------- */
const mobStep = (e, dt) => {
  e.born = Math.min(1, e.born + dt * 3);
  e.hit -= dt;
  e.slow -= dt;
  e.cd -= dt;
  if (e.burn > 0) {
    e.burn -= dt;
    e.bt -= dt;
    if (e.bt <= 0) {
      e.bt = 0.5;
      puff(e.x, e.g.position.y + 1, e.z, 0xff6a2b, 5, 2, 0.3, 0.4, -2);
      hitMob(e, e.bd, { c: 0xff6a2b, css: '#ff8a4d' });
      if (e.hp <= 0) return;
    }
  }
  if (e.boss) return bossStep(e, dt);
  const K = e.K,
    frozen = e.ice > 0;
  if (frozen) e.ice -= dt;
  const sl = (frozen ? 0 : e.slow > 0 ? 0.45 : 1) * (curse() == 'Frenzy' ? 1.35 : 1),
    dx = P.x - e.x,
    dz = P.z - e.z,
    d = hypot(dx, dz) || 1,
    gap = d - e.r - 0.4,
    see = mobSees();
  let mvx = 0,
    mvz = 0,
    moving = false;
  const go = (a, s) => {
    mvx = sin(a) * s;
    mvz = cos(a) * s;
    moving = true;
  };
  if (!frozen) {
    if (e.st == 'idle') {
      e.t -= dt;
      if (see && d < (S.mode == 'tower' ? 60 : 14)) e.st = 'chase';
      else {
        if (e.t <= 0) {
          e.t = rnd(1.5, 4);
          e.a = hypot(e.x - e.hx, e.z - e.hz) > 7 ? atan2(e.hx - e.x, e.hz - e.z) : random() * 7;
          e.go = random() < 0.6;
        }
        if (e.go) go(e.a, K.sp * 0.35);
      }
    } else if (e.st == 'chase') {
      if (!see || (S.mode == 'island' && d > 26)) {
        e.st = 'idle';
        e.hx = e.x;
        e.hz = e.z;
      } else if (K.flee) {
        const r = hypot(e.x, e.z);
        let a = atan2(-dx, -dz);
        if (r > 16.5) {
          const q = atan2(-e.x, -e.z);
          a = q + (sin(a - q) > 0 ? 1 : -1) * 1.15;
        }
        mobFace(e, sin(a), cos(a), dt * 9);
        go(e.a, d < 13 ? K.sp : K.sp * 0.35);
      } else {
        mobFace(e, dx, dz, dt * 7);
        if (gap <= K.range && e.cd <= 0) windup(e, d);
        else {
          const f = K.shoot ? (d < 6 ? -0.7 : d > 9 ? 1 : 0) : gap < 1 ? 0 : 1;
          if (f) go(e.a, K.sp * f);
        }
      }
    } else if (e.st == 'wind') {
      e.t -= dt * mobHaste();
      if (e.t <= 0) release(e);
    } else if (e.st == 'charge') {
      e.t -= dt;
      go(e.a, 15);
      puff(e.x, e.g.position.y + 0.2, e.z, 0xe9c98f, 1, 1.5, 0.35, 0.4);
      if (!e.done && d < e.r + 0.9) {
        e.done = 1;
        hurt(e.dmg);
      }
      if (e.t <= 0) {
        e.st = 'chase';
        e.cd = rnd(1.4, 2.2);
      }
    }
  }
  mobMove(e, mvx * sl, mvz * sl, dt);
  e.ph += dt * sl * (moving ? 9 : 3);
  /* body: gloops squash and hop, wisps bob, the rest step, rear back in the windup and lunge out of it */
  const y = ground(e.x, e.z),
    g = e.g,
    w = e.st == 'wind' ? 1 - e.t / e.wt : 0;
  let sy = 1,
    oy = 0,
    lean = 0;
  e.snap = Math.max(0, (e.snap || 0) - dt * 5);
  if (e.k == 'gloop') {
    sy = 1 + sin(e.ph) * 0.13 - w * 0.3 + e.snap * 0.35;
    oy = moving ? abs(sin(e.ph * 0.5)) * 0.5 : 0;
  } else {
    lean = e.st == 'charge' ? 0.16 : -w * 0.3 + e.snap * 0.4;
    if (K.fly) oy = sin(e.ph * 0.6) * 0.25 + w * 0.25;
    else if (moving) oy = abs(sin(e.ph)) * 0.1;
  }
  g.position.set(e.x, y + oy * e.s, e.z);
  const s = e.s * e.born * (e.hit > 0 ? 1.09 : 1);
  g.scale.set(s * (2 - sy), s * sy, s * (2 - sy));
  g.rotation.set(lean, e.a, moving && !K.fly ? sin(e.ph) * 0.05 : 0);
  if (frozen && random() < 0.3) puff(e.x, y + 1, e.z, 0xbff0ff, 1, 0.6, 0.25, 0.5, 0);
  const [b, h] = e.bar,
    on = e.hp < e.max;
  b.visible = h.visible = on;
  if (on) {
    const Y = y + (K.bar || (e.k == 'golem' ? 3.6 : 2.5)) * e.s,
      W = 1.5,
      k = clamp(e.hp / e.max, 0, 1);
    b.position.set(e.x, Y, e.z);
    b.scale.set(W, 0.17, 1);
    h.position.set(e.x - (cos(camA) * W) / 2, Y, e.z + (sin(camA) * W) / 2);
    h.scale.set(W * k + 0.001, 0.11, 1);
  }
};
const mobSees = () => S.sword && !P.dead && P.veil <= 0 && P.rise <= 0;
const mobHaste = () => (curse() == 'Frenzy' ? 1.2 : 1);
const mobFace = (e, dx, dz, max) => {
  const q = ((atan2(dx, dz) - e.a + PI * 3) % (PI * 2)) - PI;
  e.a += clamp(q, -max, max);
};
/* walk, keep clear of the others, and let knockback fade */
const mobMove = (e, mvx, mvz, dt) => {
  for (const o of mobs)
    if (o != e) {
      const x = e.x - o.x,
        z = e.z - o.z,
        m = (e.r + o.r) * 0.85,
        l = hypot(x, z);
      if (l < m && l > 0.01 && !(e.boss && !o.boss)) {
        mvx += (x / l) * 2.5;
        mvz += (z / l) * 2.5;
      }
    }
  step(e, (mvx + e.vx) * dt, (mvz + e.vz) * dt);
  const f = Math.exp(-7 * dt);
  e.vx *= f;
  e.vz *= f;
};

/* ordinary attacks: warnings close exactly when the blow lands, Frenzy included */
const windup = (e, d) => {
  const K = e.K;
  e.st = 'wind';
  e.mv = K.charge ? 'charge' : K.shoot ? 'shot' : K.slam ? 'slam' : 'bite';
  e.wt = e.t = K.wind;
  const show = e.t / mobHaste(),
    bite = e.r + 0.7;
  if (e.mv == 'slam') {
    e.tx = e.x + sin(e.a) * e.r * 0.7;
    e.tz = e.z + cos(e.a) * e.r * 0.7;
    warn(e.tx, e.tz, K.slam * e.s, show);
  } else if (e.mv == 'bite') warn(e.x + sin(e.a) * bite, e.z + cos(e.a) * bite, 1.35 * e.s, show);
  else if (e.mv == 'charge')
    for (let i = 1; i < 5; i++) warn(e.x + sin(e.a) * i * 1.9, e.z + cos(e.a) * i * 1.9, 0.7, show);
};
const enemyShot = (e, a, sp, c = 0xff7d5c) =>
  shots.push({
    x: e.x,
    y: ground(e.x, e.z) + 1.5,
    z: e.z,
    vx: sin(a) * sp,
    vz: cos(a) * sp,
    l: 3,
    r: 0.45,
    d: e.dmg,
    m: orb(0.27, c),
    c,
  });
const release = (e) => {
  e.st = 'chase';
  e.cd = rnd(1.1, 2);
  e.snap = 1;
  const hitAt = (x, z, r) => {
    ring(x, z, r, 0xff8a6a, 0.4);
    if (hypot(P.x - x, P.z - z) < r + 0.25) hurt(e.dmg);
  };
  if (e.mv == 'charge') {
    e.st = 'charge';
    e.t = 0.52;
    e.done = 0;
    beep(150, 260, 0.2, 'sawtooth', 0.12);
  } else if (e.mv == 'shot') {
    enemyShot(e, atan2(P.x - e.x, P.z - e.z), 10);
    beep(500, 300, 0.15, 'sine', 0.12);
  } else if (e.mv == 'slam') {
    hitAt(e.tx, e.tz, e.K.slam * e.s);
    shake = calm ? 0 : 0.25;
    beep(90, 35, 0.35, 'sawtooth', 0.2);
    puff(e.tx, ground(e.tx, e.tz) + 0.3, e.tz, 0xcdbba4, 20, 6, 0.35, 0.6);
  } else hitAt(e.x + sin(e.a) * (e.r + 0.7), e.z + cos(e.a) * (e.r + 0.7), 1.35 * e.s);
};

/* ---------- bosses: walk in, choose a move from their book, rest, repeat ---------- */
const bossStep = (e, dt) => {
  const B = e.g.userData.boss,
    rig = e.g.userData.bossRig,
    frozen = e.ice > 0;
  if (!e.ready) {
    e.ready = 1;
    e.phase = 0;
    e.beat = e.follow = e.pull = e.lunge = 0;
    e.cd = 1.8;
    e.a = atan2(P.x - e.x, P.z - e.z);
    e.wt = 1;
  }
  if (frozen) {
    e.ice -= dt;
    e.cd += dt;
  } /* ice stops the feet and delays the next move; a blow already falling still lands */
  e.beat = Math.max(0, e.beat - dt);
  e.follow -= dt;
  e.lunge -= dt;
  const dx = P.x - e.x,
    dz = P.z - e.z,
    d = hypot(dx, dz) || 1,
    gap = d - e.r - 0.4,
    sl = (frozen ? 0 : e.slow > 0 ? 0.45 : 1) * (mobHaste() > 1 ? 1.2 : 1);
  let mvx = 0,
    mvz = 0;
  e.moving = false;
  const go = (s) => {
    mvx = sin(e.a) * s;
    mvz = cos(e.a) * s;
    e.moving = true;
  };
  if (foeT <= 0 && !P.dead) {
    foe = e;
    foeT = 0.5;
  } /* its health stays on screen */
  if (e.st == 'wind') {
    e.t -= dt;
    if (e.lunge > 0 && gap > 0.6) go(5);
    if (e.t <= 0) {
      e.st = 'chase';
      e.cd = e.rest;
    }
  } else if (!mobSees()) {
    e.st = 'idle';
  } else {
    e.st = 'chase';
    mobFace(e, dx, dz, dt * 4.5 * (frozen ? 0 : 1));
    if (e.phase < B.turns.length && e.hp < e.max * B.turns[e.phase]) bossRage(e, B);
    else if (e.cd <= 0 && !frozen) bossPick(e, B, gap);
    else if (gap > 1.2) go(B.sp);
  }
  if (e.pull > 0) {
    e.pull -= dt;
    if (!P.dead && P.roll <= 0 && d > e.r + 0.8) step(P, (-dx / d) * e.pullSp * dt, (-dz / d) * e.pullSp * dt);
    const a = random() * 7;
    puff(e.x + sin(a) * 7, 0.4, e.z + cos(a) * 7, 0x6fe6ef, 1, 0.5, 0.35, 0.4, 0);
  }
  let oy = 0;
  const j = e.jump;
  if (j) {
    j.t += dt;
    const k = smooth(0.35, 1, j.t / j.T);
    e.x = lerp(j.x0, j.x1, k);
    e.z = lerp(j.z0, j.z1, k);
    oy = sin(k * PI) * 5;
    if (j.t >= j.T) e.jump = null;
  } else mobMove(e, mvx * sl, mvz * sl, dt);
  e.ph += dt * (frozen ? 0.1 : e.moving ? 7 * sl : 3);
  const s = e.s * e.born;
  e.g.position.set(e.x, oy + (e.moving ? abs(sin(e.ph * 0.6)) * 0.1 : 0), e.z);
  e.g.scale.setScalar(s);
  e.g.rotation.set(0, e.a, 0);
  rig.skin.emissive.setHex(frozen ? 0x1f5a78 : e.hit > 0 ? 0x4a3a34 : e.phase > 1 ? 0x1c0a1c : 0);
  if (!frozen) B.pose(e, rig, 1 - Math.exp(-11 * dt));
  else if (random() < 0.4) puff(e.x + rnd(-1.5, 1.5), rnd(1, 4), e.z + rnd(-1.5, 1.5), 0xbff0ff, 1, 0.6, 0.3, 0.5, 0);
};
const bossPick = (e, B, gap) => {
  let list = Object.entries(B.moves).filter(
    ([k, m]) => e.phase >= (m.phase || 0) && gap >= (m.near || -9) && gap <= (m.far || 99),
  );
  const other = list.filter(([k]) => k != e.mv);
  if (other.length) list = other;
  let pick = list.find(([k, m]) => m.first && !e['did_' + k]);
  if (!pick) {
    let w = random() * list.reduce((s, [, m]) => s + m.w, 0);
    pick = list.find(([, m]) => (w -= m.w) <= 0) || list[0];
  }
  const [k, m] = pick;
  e['did_' + k] = 1;
  e.mv = k;
  e.st = 'wind';
  e.a = atan2(P.x - e.x, P.z - e.z);
  e.wt = e.t = m.time * bossPace();
  e.rest = m.rest * (1 - 0.12 * e.phase) * rnd(0.9, 1.15);
  m.run(e);
};
/* a new phase: a harmless shove, a line, and sometimes company */
const bossRage = (e, B) => {
  const line = B.lines[e.phase];
  e.phase++;
  e.mv = 'roar';
  e.st = 'wind';
  e.wt = e.t = 1.1;
  e.rest = 0.5;
  if (line) say(line);
  ring(e.x, e.z, 9, 0xe05bd0, 0.8, 2);
  puff(e.x, 3, e.z, 0xe05bd0, 40, 8, 0.4, 0.9);
  bossShake(0.4);
  beep(70, 40, 1, 'sawtooth', 0.25);
  const dx = P.x - e.x,
    dz = P.z - e.z,
    d = hypot(dx, dz) || 1;
  if (d < 8) {
    P.vx += (dx / d) * 16;
    P.vz += (dz / d) * 16;
  }
  B.adds.forEach((k, i) =>
    spawn(k, clamp(e.x + (i % 2 ? 5 : -5), -17, 17), clamp(e.z - 1, -17, 17), e.lvl - 2, { hp: 0.7 }),
  );
};
