'use strict';
/* ---------- skills: what each power grows into, and the second job ----------
   e and r live in combat.js. k1, k2 and k3 (keys T, G and X) live here, with one passive gift per power.
   From level 10 he can hold two jobs. Both gifts always work; Z swaps which job's skills are on the bar. */
const SKILL_LV = { e: 1, r: 5, k1: 8, k2: 15, k3: 25 },
  SKILL_KEY = { e: 'E', r: 'R', k1: 'T', k2: 'G', k3: 'X' },
  SKILLS = Object.keys(SKILL_LV),
  SECOND_JOB = 10;
const hasJob = (j) => S.job == j || S.job2 == j;
/* with two jobs, or a hidden one, the names say enough without the rank */
const jobName = () =>
  !S.job
    ? 'No job'
    : S.job2
      ? `${JOBS[S.job].n} and ${JOBS[S.job2].n}`
      : S.rankName == 'Hidden'
        ? JOBS[S.job].n
        : `${S.rankName} ${JOBS[S.job].n}`;
Object.assign(P, { k1: 0, k2: 0, k3: 0, off: { e: 0, r: 0, k1: 0, k2: 0, k3: 0 } });

/* things that last: seconds left on each buff, and areas that act every so often */
const skillBuff = { shield: 0, armour: 0, bark: 0, blade: 0, over: 0, hits: 0 },
  skillZones = [];
const skillHere = () => S.mode + S.floor;
const skillZone = (z) => {
  skillZones.push(Object.assign({ n: 0, every: 0.5, where: skillHere() }, z));
};
const skillOff = () => {
  for (const k in skillBuff) skillBuff[k] = 0;
};
let skillAsk = 0,
  skillSpark = 0;
const skillStep = (dt) => {
  const quick = (skillBuff.over > 0 ? 1.6 : 1) * lootQuick();
  for (const k of SKILLS) {
    P[k] -= dt * (k == 'k2' && S.job == 'storm' ? 1 : quick);
    P.off[k] -= dt;
  }
  for (const k of ['armour', 'bark', 'blade', 'over'])
    if (skillBuff[k] > 0) {
      skillBuff[k] -= dt;
      if (k == 'armour' && skillBuff[k] <= 0) skillBuff.shield = 0;
    }
  for (let i = skillZones.length; i--;) {
    const z = skillZones[i];
    if (z.where != skillHere() || P.dead) {
      skillZones.splice(i, 1);
      z.off && z.off();
      continue;
    }
    z.t -= dt;
    z.move && z.move(dt);
    z.n -= dt;
    if (z.n <= 0) {
      z.n += z.every;
      z.act();
    }
    if (z.t <= 0) {
      skillZones.splice(skillZones.indexOf(z), 1);
      z.off && z.off();
      z.end && z.end();
    }
  }
  for (const s of shots)
    if (s.home) {
      if (!mobs.includes(s.home)) s.home = aim(16);
      const e = s.home;
      if (e) {
        const v = hypot(s.vx, s.vz),
          a = atan2(s.vx, s.vz),
          q = ((atan2(e.x - s.x, e.z - s.z) - a + PI * 5) % (PI * 2)) - PI,
          b = a + clamp(q, -dt * 7, dt * 7);
        s.vx = sin(b) * v;
        s.vz = cos(b) * v;
      }
    }
  if (hasJob('nature') && !P.dead && S.hp > 0)
    S.hp = Math.min(maxHp(), S.hp + maxHp() * 0.01 * dt * (curse() == 'Withering' ? 0.5 : 1));
  skillAllyStep(dt);
  skillSaved -= dt;
  skillSpark -= dt;
  if (skillSpark <= 0) {
    skillSpark = 0.09;
    const x = P.x + cos(P.a) * -0.5,
      z = P.z + sin(P.a) * 0.5;
    if (skillBuff.blade > 0)
      fxShards(x + sin(P.a) * 0.7, P.y + 1.1, z + cos(P.a) * 0.7, [0xffb25e, 0xff6a2b], 1, {
        v: 0.8,
        up: 2.4,
        g: -2,
        l: 0.45,
        s: 0.09,
      });
    if (skillBuff.over > 0)
      fxShards(P.x, P.y + 1, P.z, [0xffe45c, 0xfffbe0], 1, { v: 5, up: 2, l: 0.22, s: 0.045, len: 4, from: 0.4 });
    if (skillBuff.bark > 0)
      fxShards(P.x, P.y + 0.3, P.z, [0x4fae58, 0x9be08a], 1, { v: 0.4, up: 1.8, g: 0, l: 0.7, s: 0.07, from: 0.6 });
  }
  /* level 10: the System offers a second job, once, when he is on his feet */
  if (S.job && !S.job2 && !S.asked && S.lvl >= SECOND_JOB && !P.dead && P.rise <= 0) {
    skillAsk += dt;
    if (skillAsk > 1.4) {
      skillAsk = 0;
      S.asked = true;
      chord([196, 294, 392, 523]);
      catalog();
    }
  }
  /* ten levels with nothing but the sword: the hidden jobs show themselves */
  else if (!S.job && S.sys && !S.hinted && S.lvl >= SECOND_JOB && !P.dead && P.rise <= 0) {
    skillAsk += dt;
    if (skillAsk > 1.4) {
      skillAsk = 0;
      S.hinted = true;
      chord([131, 196, 262, 392, 523], 1.2);
      catalog();
    }
  } else skillAsk = 0;
};

/* hooks called from combat.js */
const skillMul = (e, o) =>
  (e.mark > clock ? 1.4 : 1) *
  (hasJob('star') && hypot(e.x - P.x, e.z - P.z) - e.r < 5 ? 1.15 : 1) *
  (hasJob('frost') && (e.slow > 0 || e.ice > 0) ? 1.2 : 1) *
  (o.edge && skillBuff.blade > 0 ? 1.45 : 1);
const skillEdge = (e) => {
  if (!hasJob('storm') || e.hp <= 0) return;
  if (++skillBuff.hits < 5) return;
  skillBuff.hits = 0;
  skillSky(e, magicDmg() * 0.7);
};
const skillKill = (e) => {
  if (hasJob('grave')) skillRaise(1, 12, e.x, e.z);
  if (hasJob('shadow')) heal(maxHp() * 0.05);
  if (hasJob('flame') && e.burn > 0) {
    const { x, z } = e,
      d = magicDmg() * 0.5;
    later(0.12, () => {
      ring(x, z, 3.2, 0xff8a4d, 0.45);
      fxShards(x, ground(x, z) + 0.6, z, [0xffb25e, 0xff6a2b], 14, { v: 7, up: 5, l: 0.6, s: 0.11 });
      area(x, z, 3, d, { c: 0xff6a2b, css: '#ff8a4d', burn: d * 0.2 });
    });
  }
};
/* damage on its way to him: bark halves it and bites back, ice takes what it can */
const skillGuard = (d) => {
  let n = null,
    b = 5;
  for (const e of mobs) {
    const q = hypot(e.x - P.x, e.z - P.z) - e.r;
    if (q < b) {
      b = q;
      n = e;
    }
  }
  if (skillBuff.bark > 0) {
    d *= 0.5;
    if (n) {
      const e = n;
      later(0.01, () => mobs.includes(e) && hitMob(e, magicDmg() * 0.6, { c: 0x79e07a, css: '#8dea8e', push: 3 }));
    }
  }
  if (skillBuff.shield > 0) {
    const t = Math.min(d, skillBuff.shield);
    skillBuff.shield -= t;
    d -= t;
    if (n) n.slow = Math.max(n.slow, 2.5);
    fxShards(P.x, P.y + 1.1, P.z, [0xbff0ff, 0xffffff], 10, { v: 5, up: 3, l: 0.45, s: 0.1 });
    beep(1500, 700, 0.12, 'triangle', 0.18);
    if (skillBuff.shield <= 0) skillBuff.armour = 0;
  }
  return d;
};
/* hold an ordinary monster still and break its attack; wardens only slow down */
const skillHold = (e, t) => {
  if (e.hp <= 0) return;
  if (e.boss) {
    e.slow = Math.max(e.slow, t);
    return;
  }
  e.st = 'stun';
  e.stun = Math.max(e.stun || 0, t);
  if (e.warns) {
    for (const f of e.warns) f.l = 0;
    e.warns = null;
  }
};
const skillSky = (e, d) => {
  const y = ground(e.x, e.z),
    c = JOBS.storm.c;
  bolt({ x: e.x + rnd(-2, 2), y: y + 13, z: e.z + rnd(-2, 2) }, { x: e.x, y: y + 0.3, z: e.z }, c);
  ring(e.x, e.z, 2, c, 0.4);
  fxShards(e.x, y + 0.8, e.z, [c, 0xfffbe0], 9, { v: 7, up: 5, l: 0.4, s: 0.05, len: 4 });
  beep(1300, 70, 0.25, 'sawtooth', 0.16);
  hitMob(e, d, { c, css: '#ffe45c' });
};
const skillNear = (r) => mobs.filter((e) => hypot(e.x - P.x, e.z - P.z) - e.r < r);
/* where a thrown skill lands: on the target, or a few steps ahead */
const skillSpot = (t, q = 6) => (t ? { x: t.x, z: t.z } : { x: P.x + sin(P.a) * q, z: P.z + cos(P.a) * q });

const skillFlameG = fxKeep(
    merge([
      shift(cone(0.42, 1.9, 6), 0, 0.8, 0),
      shift(cone(0.26, 1.2, 5), 0.3, 0.5, 0.12),
      shift(cone(0.24, 1, 5), -0.3, 0.45, -0.1),
    ]),
  ),
  skillFlameM = fxKeep(glow(0xff8a35, { transparent: true, opacity: 0.82 }));
const skillBeastG = fxKeep(
    (() => {
      const lump = (r, x, y, z, a, b, c) => {
        const g = ico(r, 1);
        g.scale(a, b, c);
        g.translate(x, y, z);
        return g;
      };
      return merge([
        lump(0.4, 0, 0, 0.1, 0.8, 0.85, 1.9),
        lump(0.27, 0, 0.32, 0.95, 0.9, 0.9, 1.2),
        shift(cone(0.13, 0.45, 5), 0, 0.24, 1.38, PI / 2),
        shift(cone(0.09, 0.34, 4), -0.13, 0.62, 0.85),
        shift(cone(0.09, 0.34, 4), 0.13, 0.62, 0.85),
        shift(cone(0.18, 1.1, 5), 0, 0.1, -1.05, -1.75),
        ...[
          [-0.2, 0.6],
          [0.2, 0.45],
          [-0.18, -0.5],
          [0.18, -0.35],
        ].map(([x, z], i) => shift(cone(0.09, 0.8, 4), x, -0.5, z + (i % 2 ? 0.25 : -0.1), i % 2 ? 2.6 : 3.6)),
      ]);
    })(),
  ),
  skillBeastM = fxKeep(M(0x9ff5a5, { emissive: 0x3f9a66, transparent: true, opacity: 0.8 }));

/* each gets (damage, target, colours) once level, mana and cooldown are paid */
const SKILL_CAST = {
  flame: {
    k1(d, t, o) {
      const q = t ? clamp(hypot(t.x - P.x, t.z - P.z) - 0.5, 2.5, 8) : 4,
        a = P.a,
        cx = P.x + sin(a) * q,
        cz = P.z + cos(a) * q,
        l = [];
      for (let i = -6; i <= 6; i++)
        l.push({
          x: cx + cos(a) * i * 0.9,
          z: cz - sin(a) * i * 0.9,
          s: rnd(0.8, 1.25),
          rx: 0,
          rz: 0,
          wait: abs(i) * 0.03,
        });
      fxSpikes(l, skillFlameG, skillFlameM, 6);
      beep(120, 300, 0.5, 'sawtooth', 0.2);
      for (const i of [-3.6, 0, 3.6]) fxStain(cx + cos(a) * i, cz - sin(a) * i, 2.3, 0x3a1710, 6);
      skillZone({
        t: 6,
        every: 0.5,
        act() {
          for (let i = 0; i < 5; i++) {
            const u = rnd(-5.4, 5.4),
              x = cx + cos(a) * u,
              z = cz - sin(a) * u;
            fxShards(x, ground(x, z) + 0.8, z, [0xffb25e, 0xff6a2b], 1, { v: 1, up: 4, g: -1, l: 0.7, s: 0.13 });
          }
          for (const e of [...mobs]) {
            const dx = e.x - cx,
              dz = e.z - cz;
            if (abs(dx * cos(a) - dz * sin(a)) < 5.9 && abs(dx * sin(a) + dz * cos(a)) < 1.1 + e.r)
              hitMob(e, d * 0.5, { ...o, burn: d * 0.15 });
          }
        },
      });
    },
    k2() {
      skillBuff.blade = 9;
      ring(P.x, P.z, 3, 0xff8a4d, 0.6);
      fxPillar(P.x, P.z, 0xff8a4d, 1, 5, 0.8);
      fxShards(P.x, P.y + 1, P.z, [0xffb25e, 0xff6a2b], 24, { v: 4, up: 6, g: 1, l: 0.9, s: 0.1 });
      beep(200, 500, 0.4, 'sawtooth', 0.18);
    },
    k3(d, t, o) {
      const n = 9;
      for (let i = 0; i < n; i++)
        later(0.05 + i * 0.24, () => {
          if (P.dead) return;
          const l = skillNear(17),
            e = l.length && i % 3 != 2 ? pickOf(l) : null,
            a = random() * 7,
            r = rnd(3, 11);
          let x = e ? e.x : P.x + sin(a) * r,
            z = e ? e.z : P.z + cos(a) * r;
          later(
            0.75,
            meteor(x, z, () => area(x, z, 4.4, d * 1.35, { ...o, burn: d * 0.2 })),
          );
        });
    },
  },
  frost: {
    k1() {
      skillBuff.armour = 10;
      skillBuff.shield = maxHp() * 0.25 + stat.mag * 3;
      const g = new T.Group(),
        l = [0, 1, 2, 3, 4, 5].map(() => {
          const m = new T.Mesh(fxIceShotG, fxIceM);
          g.add(m);
          return m;
        });
      scene.add(g);
      ring(P.x, P.z, 2.6, 0x7fdcff, 0.6);
      puff(P.x, P.y + 1, P.z, 0xcdf3ff, 18, 3, 0.4, 0.8, 0);
      beep(900, 1500, 0.3, 'triangle', 0.18);
      if (skillArmour) skillArmour.on = false;
      const me = (skillArmour = { on: true });
      fxWhile(
        (dt, q) => {
          if (!me.on || skillBuff.shield <= 0 || P.dead) return false;
          const k = smooth(0, 0.3, q) * smooth(0, 0.5, skillBuff.armour);
          g.position.set(P.x, P.y + 1.05, P.z);
          l.forEach((m, i) => {
            const a = q * 1.8 + (i / 6) * PI * 2;
            m.position.set(sin(a) * 1.05, sin(q * 2 + i) * 0.18, cos(a) * 1.05);
            m.rotation.set(0, a, 0.15);
            m.scale.setScalar(0.95 * k + 0.01);
          });
        },
        () => scene.remove(g),
      );
    },
    k2(d, t, o) {
      const m = fxIceShot();
      m.scale.setScalar(3.4);
      shoot({
        m,
        vx: sin(P.a) * 27,
        vz: cos(P.a) * 27,
        l: 1.1,
        r: 1.25,
        d: d * 2.4,
        pierce: new Set(),
        o: { ...o, ice: 1.8, slow: 4, push: 5 },
        c: o.c,
      });
      ring(P.x, P.z, 2.2, o.c, 0.4);
      fxShake(0.12);
      beep(1500, 250, 0.4, 'triangle', 0.22);
    },
    k3(d, t, o) {
      const R0 = 9;
      ring(P.x, P.z, R0, o.c, 0.8);
      beep(500, 180, 1.2, 'triangle', 0.2);
      skillZone({
        t: 6,
        every: 0.5,
        act() {
          const { x, z } = P;
          area(x, z, R0, d * 0.42, { ...o, slow: 1.6 });
          ring(x, z, R0, 0x7fdcff, 0.55, 0.8);
          for (let i = 0; i < 16; i++) {
            const a = random() * 7,
              q = sqrt(random()) * R0,
              X = x + sin(a) * q,
              Z = z + cos(a) * q;
            fxShards(X, ground(X, Z) + rnd(3, 5.5), Z, [0xffffff, 0xbff0ff], 1, {
              v: 2.5,
              up: -4,
              g: 7,
              l: 0.75,
              s: 0.08,
              len: 2,
            });
          }
          puff(x, P.y + 1.2, z, 0xe6fbff, 12, 8, 0.6, 0.8, 0.5);
        },
        end() {
          fxDeepFreeze(R0);
          area(P.x, P.z, R0, d * 1.6, { ...o, ice: 2.5, slow: 4 });
          beep(1600, 300, 0.5, 'triangle', 0.25);
        },
      });
    },
  },
  storm: {
    k1(d, t, o) {
      const m = orb(0.5, o.c),
        q = { x: P.x + sin(P.a), z: P.z + cos(P.a), a: P.a };
      fxTrail((v) => (m.parent ? (v.copy(m.position), true) : false), o.c, 0.3);
      beep(700, 1100, 0.4, 'sawtooth', 0.12);
      skillZone({
        t: 4.5,
        every: 0.42,
        move(dt) {
          let n = null,
            b = 14;
          for (const e of mobs) {
            const h = hypot(e.x - q.x, e.z - q.z);
            if (h < b) {
              b = h;
              n = e;
            }
          }
          if (n && b > 1) q.a = atan2(n.x - q.x, n.z - q.z);
          if (!n || b > 1) {
            const X = q.x + sin(q.a) * 6 * dt,
              Z = q.z + cos(q.a) * 6 * dt;
            if (canStand(X, Z)) {
              q.x = X;
              q.z = Z;
            }
          }
          m.position.set(q.x, ground(q.x, q.z) + 1.5 + sin(clock * 7) * 0.15, q.z);
          m.scale.setScalar(1 + sin(clock * 23) * 0.12);
        },
        act() {
          const l = mobs.filter((e) => hypot(e.x - q.x, e.z - q.z) < 6.5 + e.r).slice(0, 3);
          for (const e of l) {
            bolt(m.position, { x: e.x, y: e.g.position.y + 1.1, z: e.z }, o.c);
            hitMob(e, d * 0.42, o);
          }
          if (l.length) beep(1500, 300, 0.1, 'sawtooth', 0.09);
        },
        off() {
          scene.remove(m);
        },
        end() {
          ring(q.x, q.z, 2.6, o.c, 0.4);
          fxShards(q.x, ground(q.x, q.z) + 1.4, q.z, [o.c, 0xfffbe0], 14, { v: 8, up: 4, l: 0.4, s: 0.05, len: 4 });
        },
      });
    },
    k2() {
      skillBuff.over = 8;
      fxPillar(P.x, P.z, 0xffe45c, 1, 6, 0.8);
      ring(P.x, P.z, 3, 0xffe45c, 0.5);
      for (let i = 0; i < 3; i++)
        bolt(
          { x: P.x, y: P.y + 1.2, z: P.z },
          { x: P.x + rnd(-3, 3), y: P.y + rnd(0.2, 3), z: P.z + rnd(-3, 3) },
          0xffe45c,
        );
      beep(300, 1200, 0.35, 'sawtooth', 0.16);
    },
    k3(d, t) {
      fxLight(P.x, P.y + 5, P.z, 0xffefa0, 1.6, 0.8);
      for (let i = 0; i < 4; i++)
        later(0.1 + i * 0.42, () => {
          if (P.dead) return;
          for (const e of skillNear(15).slice(0, 8)) skillSky(e, d * 1.25);
          fxShake(0.2);
        });
    },
  },
  shadow: {
    k1(d, t, o) {
      const a = P.a;
      for (let i = 0; i < 5; i++) {
        const b = a + (i - 2) * 0.42,
          m = orb(0.17, o.c);
        fxTrail((v) => (m.parent ? (v.copy(m.position), true) : false), 0x8a55e6, 0.16, 0.7);
        shoot({
          m,
          x: P.x + sin(b) * 0.8,
          z: P.z + cos(b) * 0.8,
          vx: sin(b) * 15,
          vz: cos(b) * 15,
          l: 2.2,
          home: t || null,
          d: d * 0.5,
          o,
          c: o.c,
        });
      }
      beep(700, 250, 0.3, 'sine', 0.2);
    },
    k2(d, t, o) {
      const { x, z } = skillSpot(t);
      fxStain(x, z, 7, 0x1d0f45, 2.2);
      ring(x, z, 7, o.c, 0.7);
      puff(x, ground(x, z) + 1, z, 0x4a2590, 34, -6, 0.7, 0.8, -0.4);
      fxShards(x, ground(x, z) + 0.3, z, fxShadowC, 26, { v: 1.5, up: 5, g: 2, l: 1, s: 0.14, from: 5 });
      beep(260, 45, 0.7, 'sine', 0.28);
      fxShake(0.15);
      for (const e of [...mobs]) {
        const dx = x - e.x,
          dz = z - e.z;
        if (hypot(dx, dz) > 7 + e.r) continue;
        skillHold(e, e.boss ? 3 : 1.9);
        if (!e.boss) {
          e.vx = dx * 5.5;
          e.vz = dz * 5.5;
        }
        hitMob(e, d * (e.boss ? 1.6 : 1.1), o);
      }
    },
    k3(d, t, o) {
      const n = 10;
      P.inv = Math.max(P.inv, n * 0.13 + 0.5);
      fxShadowOut();
      for (let i = 0; i < n; i++)
        later(0.04 + i * 0.13, () => {
          if (P.dead) return;
          const l = skillNear(14);
          if (!l.length) return;
          const e = l[i % l.length],
            a = random() * 7,
            to = physFree(e.x + sin(a) * (e.r + 1), e.z + cos(a) * (e.r + 1));
          if (to) {
            P.x = to.x;
            P.z = to.z;
            P.p0 = null;
            P.vx = P.vz = 0;
            if (!P.air) P.y = ground(P.x, P.z);
          }
          face(e);
          P.combo = i % 3;
          P.sw = 0.22;
          slash(i % 3 == 2, o.c);
          puff(P.x, P.y + 1, P.z, 0x7a4bd0, 6, 2.5, 0.4, 0.4, 0);
          hitMob(e, d * 0.85, { ...o, crit: i == n - 1 });
          beep(500 + i * 50, 200, 0.1, 'triangle', 0.16);
          if (i == n - 1) {
            fxStop(0.09);
            ring(P.x, P.z, 4, o.c, 0.5);
          }
        });
    },
  },
  nature: {
    k1(d, t, o) {
      const { x, z } = skillSpot(t),
        r = 5,
        l = [];
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          q = sqrt(i / 26) * r;
        l.push({
          x: x + sin(a) * q,
          z: z + cos(a) * q,
          s: rnd(0.7, 1.15),
          rx: rnd(-0.5, 0.5),
          rz: rnd(-0.5, 0.5),
          wait: q * 0.03,
        });
      }
      fxSpikes(l, fxThornG, fxThornM, 2.5);
      fxStain(x, z, r, 0x2f7a4c, 2.8);
      ring(x, z, r, o.c, 0.6);
      beep(180, 420, 0.35, 'triangle', 0.2);
      for (const e of [...mobs])
        if (hypot(e.x - x, e.z - z) < r + e.r) {
          skillHold(e, 2.6);
          hitMob(e, d * 1.3, o);
        }
    },
    k2() {
      skillBuff.bark = 9;
      ring(P.x, P.z, 3, 0x4fae58, 0.7);
      fxPillar(P.x, P.z, 0x79e07a, 1.1, 4, 0.9);
      fxShards(P.x, P.y + 0.4, P.z, [0x6b4a3a, 0x4fae58, 0x9be08a], 26, {
        v: 2.5,
        up: 5,
        g: 5,
        l: 0.9,
        s: 0.13,
        from: 0.6,
      });
      beep(140, 260, 0.4, 'triangle', 0.24);
    },
    k3(d, t, o) {
      heal(maxHp() * 0.35);
      const a = P.a,
        x0 = P.x,
        z0 = P.z;
      for (let w = 0; w < 2; w++)
        later(0.05 + w * 0.55, () => {
          if (P.dead) return;
          for (let i = -3; i <= 3; i++) {
            const s = i * 1.75 + (w ? 0.85 : 0),
              m = new T.Mesh(skillBeastG, skillBeastM),
              x = x0 + cos(a) * s - sin(a) * 2.5,
              z = z0 - sin(a) * s - cos(a) * 2.5;
            m.rotation.y = a;
            m.scale.setScalar(rnd(0.95, 1.25));
            scene.add(m);
            shoot({
              m,
              x,
              y: ground(x, z) + 1,
              z,
              vx: sin(a) * 17,
              vz: cos(a) * 17,
              l: 1.45,
              r: 1.1,
              d: d * 1.45,
              pierce: new Set(),
              o: { ...o, push: 7 },
              c: o.c,
            });
            puff(x, ground(x, z) + 0.6, z, 0x79e07a, 4, 2, 0.35, 0.6, 0);
          }
          fxShake(0.2);
          beep(110, 70, 0.5, 'sawtooth', 0.2);
        });
    },
  },
};
let skillArmour = null;
const castSkill = (k) => {
  const J = JOBS[S.job];
  if (!J || P.dead || P.rise > 0 || modal) return;
  if (S.lvl < SKILL_LV[k]) return say(`${J[k][0]} wakes at level ${SKILL_LV[k]}.`);
  if (S.job == 'shadow' && k == 'k3' && !skillNear(14).length) return say('No one is near enough.');
  if (!spend(k, J[k][2], J[k][3])) return;
  const t = aim(18);
  face(t);
  SKILL_CAST[S.job][k](magicDmg(), t, { c: J.c, css: J.css });
};
for (const k of ['k1', 'k2', 'k3']) WANT[k] = () => castSkill(k);
/* the other job steps forward; each keeps its own cooldowns */
const swapJob = () => {
  if (!S.job2 || P.dead || P.rise > 0 || modal) return;
  [S.job, S.job2] = [S.job2, S.job];
  [S.rank, S.rank2] = [S.rank2, S.rank];
  [S.rankName, S.rankName2] = [S.rankName2, S.rankName];
  for (const k of SKILLS) {
    const t = P[k];
    P[k] = P.off[k];
    P.off[k] = t;
  }
  MS.e = P.e;
  MS.r = P.r;
  MS.k = skillCd();
  P.buf = null;
  const J = JOBS[S.job];
  ring(P.x, P.z, 2.6, J.c, 0.5);
  fxShards(P.x, P.y + 0.6, P.z, [J.c, 0xffffff], 14, { v: 3, up: 4, l: 0.6, s: 0.08, from: 0.4, turn: 1.4 });
  beep(420, 840, 0.16, 'triangle', 0.18);
  buildActs();
};
/* what woke at this level, for the level-up message */
const skillCd = () => P.k1 * (P.k1 > 0) + P.k2 * (P.k2 > 0) + P.k3 * (P.k3 > 0);
const skillNews = () => {
  const k = SKILLS.find((k) => k != 'e' && SKILL_LV[k] == S.lvl);
  if (!k || !S.job) return '';
  const a = JOBS[S.job][k][0];
  return S.job2
    ? `New skills: ${a} and ${JOBS[S.job2][k][0]}`
    : `New skill: ${a}` + (document.body.classList.contains('touch') ? '' : `. Press ${SKILL_KEY[k]}`);
};

/* ---------- the three hidden jobs: offered only to those who reach level 10 with nothing but the sword ---------- */
/* Gravecaller's spirits: up to ten, each follows him, finds a monster and strikes it */
const skillAllies = [],
  skillSoulG = fxKeep(
    merge([
      shift(cone(0.34, 1.25, 7), 0, 0.75, 0),
      shift(ico(0.2, 1), 0, 1.52, 0),
      shift(cone(0.3, 0.16, 7), 0, 1.66, 0),
      shift(cone(0.09, 0.7, 5), -0.3, 1.05, 0.22, 1.2),
      shift(cone(0.09, 0.7, 5), 0.3, 1.05, 0.22, 1.2),
    ]),
  ),
  skillSoulM = fxKeep(M(0xd8f78a, { emissive: 0x5c8a1f, transparent: true, opacity: 0.72 }));
const skillRaise = (n, t, x = P.x, z = P.z) => {
  for (let i = 0; i < n; i++) {
    if (skillAllies.length >= 10) {
      const o = skillAllies.reduce((a, b) => (a.t < b.t ? a : b));
      o.t = Math.max(o.t, t);
      continue;
    }
    const a = random() * 7,
      X = x + sin(a) * 1.6,
      Z = z + cos(a) * 1.6,
      m = new T.Mesh(skillSoulG, skillSoulM);
    scene.add(m);
    m.position.set(X, ground(X, Z), Z);
    skillAllies.push({ m, x: X, z: Z, t: t + random(), cd: rnd(0.2, 0.9), a, k: random() * 7 });
    puff(X, ground(X, Z) + 0.7, Z, 0xc8f06a, 6, 2, 0.35, 0.6, -1);
  }
  beep(160, 320, 0.4, 'triangle', 0.16);
};
const skillAllyStep = (dt) => {
  for (let i = skillAllies.length; i--;) {
    const q = skillAllies[i];
    q.t -= dt;
    q.cd -= dt;
    q.k += dt;
    if (q.t <= 0 || P.dead) {
      puff(q.x, q.m.position.y + 0.8, q.z, 0xc8f06a, 8, 2, 0.3, 0.6, -1);
      scene.remove(q.m);
      skillAllies.splice(i, 1);
      continue;
    }
    if (hypot(q.x - P.x, q.z - P.z) > 24) {
      q.x = P.x + rnd(-2, 2);
      q.z = P.z + rnd(-2, 2);
    }
    let e = null,
      b = 15;
    for (const n of mobs) {
      const h = hypot(n.x - q.x, n.z - q.z) - n.r;
      if (h < b) {
        b = h;
        e = n;
      }
    }
    const s = i * 2.4,
      tx = e ? e.x + sin(s) * e.r : P.x + sin(s) * 2.2,
      tz = e ? e.z + cos(s) * e.r : P.z + cos(s) * 2.2,
      h = hypot(tx - q.x, tz - q.z);
    if (h > 0.7) {
      q.a = atan2(tx - q.x, tz - q.z);
      const v = Math.min(h, 8.5 * dt);
      q.x += sin(q.a) * v;
      q.z += cos(q.a) * v;
    } else if (e && q.cd <= 0) {
      q.cd = 0.9;
      q.a = atan2(e.x - q.x, e.z - q.z);
      hitMob(e, magicDmg() * 0.1, { c: 0xc8f06a, css: '#d8f78a' });
    }
    q.m.position.set(q.x, ground(q.x, q.z) + 0.15 + sin(q.k * 3) * 0.12, q.z);
    q.m.rotation.set(0.12, q.a, sin(q.k * 2) * 0.08);
    q.m.scale.setScalar(smooth(0, 0.5, q.t));
  }
};
/* Timekeeper: once a minute, a blow that would kill him is taken back */
let skillSaved = 0;
const skillRewind = () => {
  if (!hasJob('time') || skillSaved > 0) return false;
  skillSaved = 60;
  S.hp = round(maxHp() * 0.5);
  P.inv = 2;
  P.hurt = 0;
  ring(P.x, P.z, 6, 0xffa6c9, 0.9);
  fxPillar(P.x, P.z, 0xffa6c9, 1.4, 7, 1);
  for (const e of mobs) skillHold(e, 2);
  dropFoeShots();
  chord([784, 523, 392, 784], 0.4);
  toast('Not yet', 'Time takes the blow back');
  return true;
};
const dropFoeShots = () => {
  for (let i = shots.length; i--;)
    if (!shots[i].mine) {
      puff(shots[i].x, shots[i].y, shots[i].z, 0xffa6c9, 5, 2, 0.25, 0.4, 0);
      scene.remove(shots[i].m);
      shots.splice(i, 1);
    }
};
/* a clock face on the ground: twelve marks and a sweeping hand */
const skillClock = (x, z, r, life) => {
  const c = JOBS.time.c;
  ring(x, z, r, c, 0.6);
  fxStain(x, z, r, 0x5a2440, life);
  const l = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    l.push({ x: x + sin(a) * r * 0.86, z: z + cos(a) * r * 0.86, s: i % 3 ? 0.45 : 0.8, rx: 0, rz: 0, wait: i * 0.02 });
  }
  fxSpikes(l, fxIceG, skillClockM, life);
};
const skillClockM = fxKeep(M(0xffc2da, { emissive: 0x8a3a5e, transparent: true, opacity: 0.9 }));
const skillBlades = (list, c) =>
  list.forEach((e, i) => {
    const a = clock * 3 + i * 1.7;
    fxSwing({
      x: e.x,
      y: e.g.position.y + 1.1 * e.s,
      z: e.z,
      a,
      s: 1.4,
      r0: 0.6,
      r1: 2.1 * Math.max(1, e.r),
      c,
      life: 0.3,
      tilt: (i % 2 ? 1 : -1) * 0.7,
    });
  });
/* Starborn: a star that falls */
const skillComet = (x, z, r, hit) => {
  fxMark(x, z, r, 0.7, 0xc9d2ff);
  const m = orb(0.8, 0x8f9bff),
    y = ground(x, z);
  let t = 0;
  const at = () => {
    const k = 1 - t / 0.7;
    m.position.set(x - k * 7, y + k * 22, z + k * 6);
  };
  at();
  fxTrail((v) => (m.parent ? (v.copy(m.position), true) : false), 0xaab6ff, 0.8, 0.7);
  skillZone({
    t: 0.7,
    every: 9,
    act() {},
    move(dt) {
      t = Math.min(0.7, t + dt);
      at();
    },
    off() {
      scene.remove(m);
    },
    end() {
      ring(x, z, r + 0.6, 0xaab6ff, 0.6);
      fxBlast(x, y + 0.4, z, r, 0x5a6bff, 0xffffff, 0.65);
      fxShards(x, y + 0.4, z, [0xffffff, 0xaab6ff, 0x5a6bff], 26, { v: 9, up: 8, g: 9, l: 0.9, s: 0.12 });
      fxLight(x, y + 2, z, 0xaab6ff, 1.8, 0.6);
      fxStop(0.06);
      fxShake(0.3);
      beep(900, 60, 0.45, 'triangle', 0.28);
      hit();
    },
  });
};
SKILL_CAST.grave = {
  e(d, t, o) {
    fxSwing({ s: 2, r0: 1.6, r1: 5, c: o.c, life: 0.36, tilt: 0.15, follow: true });
    fxSwing({ s: 2, r0: 1, r1: 3.4, c: 0xf4ffd0, life: 0.3, wait: 0.04 });
    let n = 0;
    for (const e of [...mobs]) {
      const dx = e.x - P.x,
        dz = e.z - P.z,
        h = hypot(dx, dz) || 1;
      if (h - e.r < 5 && (dx * sin(P.a) + dz * cos(P.a)) / h > -0.2) {
        n++;
        hitMob(e, d * 1.25, { ...o, push: 3 });
      }
    }
    if (n) {
      heal(maxHp() * 0.035 * Math.min(n, 4));
      fxStop(0.05);
    }
    beep(420, 90, 0.3, 'sawtooth', 0.18);
  },
  r(d, t, o) {
    ring(P.x, P.z, 3.4, o.c, 0.7);
    fxStain(P.x, P.z, 3.2, 0x2c3a12, 2);
    skillRaise(3, 18);
  },
  k1(d, t, o) {
    const { x, z } = skillSpot(t),
      r = 5.5,
      l = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * PI * 2,
        q = r * (i % 2 ? 0.95 : 0.6);
      l.push({
        x: x + sin(a) * q,
        z: z + cos(a) * q,
        s: rnd(0.9, 1.35),
        rx: -cos(a) * 0.4,
        rz: sin(a) * 0.4,
        wait: (i % 2) * 0.06,
      });
    }
    fxSpikes(l, fxThornG, skillBoneM, 3);
    ring(x, z, r, o.c, 0.6);
    fxShake(0.18);
    beep(240, 60, 0.4, 'square', 0.14);
    for (const e of [...mobs])
      if (hypot(e.x - x, e.z - z) < r + e.r) {
        skillHold(e, 3);
        hitMob(e, d * 1.5, o);
      }
  },
  k2(d, t, o) {
    ring(P.x, P.z, 13, o.c, 0.8);
    beep(300, 75, 0.7, 'triangle', 0.24);
    for (const e of [...skillNear(13)]) {
      e.mark = clock + 8;
      fxPillar(e.x, e.z, o.c, 0.7, 4, 0.7);
      hitMob(e, d * 0.5, o);
    }
  },
  k3(d, t, o) {
    fxPillar(P.x, P.z, o.c, 2.4, 14, 1.4);
    ring(P.x, P.z, 12, o.c, 1);
    fxShake(0.35);
    area(P.x, P.z, 12, d * 2, { ...o, push: 6 });
    for (const s of skillAllies) s.t = Math.max(s.t, 16);
    skillRaise(8, 16);
    chord([98, 147, 196, 294], 0.9);
  },
};
SKILL_CAST.time = {
  e(d, t, o) {
    const a = P.a,
      q = { x: P.x, z: P.z, k: 0 },
      m = new T.Group(),
      h = fxSwingDisc(o.c);
    m.add(h);
    scene.add(m);
    let hit = new Set();
    const v = 22;
    beep(800, 1300, 0.25, 'triangle', 0.18);
    fxTrail((u) => (m.parent ? (u.copy(m.position), true) : false), o.c, 0.3);
    skillZone({
      t: 1.7,
      every: 9,
      act() {},
      move(dt) {
        const back = q.k >= 0.55;
        q.k += dt;
        if (back && hit.size !== undefined && !q.back) {
          q.back = 1;
          hit = new Set();
        }
        const b = back ? atan2(P.x - q.x, P.z - q.z) : a;
        q.x += sin(b) * v * dt;
        q.z += cos(b) * v * dt;
        m.position.set(q.x, ground(q.x, q.z) + 1.1, q.z);
        h.rotation.y += dt * 24;
        for (const e of [...mobs])
          if (!hit.has(e) && hypot(e.x - q.x, e.z - q.z) < e.r + 1.2) {
            hit.add(e);
            hitMob(e, d * 0.95, { ...o, slow: 1.5 });
          }
        if (back && hypot(P.x - q.x, P.z - q.z) < 1) this.t = 0;
      },
      off() {
        scene.remove(m);
      },
    });
  },
  r(d, t, o) {
    skillClock(P.x, P.z, 12, 3);
    dropFoeShots();
    beep(1200, 60, 0.9, 'sine', 0.26);
    for (const e of mobs)
      if (hypot(e.x - P.x, e.z - P.z) < 18) {
        skillHold(e, 4);
        if (e.boss) e.ice = Math.max(e.ice, 1.5);
      }
  },
  k1(d, t, o) {
    const { x, z } = skillSpot(t),
      r = 6;
    skillClock(x, z, r, 5);
    beep(600, 200, 0.6, 'triangle', 0.18);
    skillZone({
      t: 5,
      every: 0.5,
      act() {
        ring(x, z, r * 0.7, o.c, 0.4);
        for (const e of [...mobs]) if (hypot(e.x - x, e.z - z) < r + e.r) hitMob(e, d * 0.42, { ...o, slow: 1.2 });
      },
    });
  },
  k2() {
    heal(maxHp() * 0.35);
    for (const k of ['e', 'r', 'k1']) P[k] = 0;
    for (const k of SKILLS) P.off[k] = 0;
    P.rcd = 0;
    ring(P.x, P.z, 4, 0xffa6c9, 0.7);
    fxGhost(0xffa6c9, 0.6, 0.5);
    fxPillar(P.x, P.z, 0xffa6c9, 1, 5, 0.8);
    chord([659, 523, 392], 0.3);
  },
  k3(d, t, o) {
    skillClock(P.x, P.z, 15, 3.4);
    dropFoeShots();
    P.inv = Math.max(P.inv, 1.2);
    beep(70, 50, 1, 'sawtooth', 0.24);
    const l = skillNear(16);
    for (const e of l) {
      skillHold(e, 3.6);
      if (e.boss) e.ice = Math.max(e.ice, 1.8);
    }
    for (let i = 0; i < 8; i++)
      later(0.35 + i * 0.3, () => {
        if (P.dead) return;
        const n = skillNear(17);
        skillBlades(n.slice(0, 6), i % 2 ? 0xffffff : o.c);
        for (const e of n) hitMob(e, d * (i == 7 ? 2.4 : 0.9), { ...o, crit: i == 7 });
        beep(900 + i * 90, 400, 0.08, 'square', 0.1);
        if (i == 7) {
          fxStop(0.1);
          fxShake(0.35);
        }
      });
  },
};
const fxSwingDisc = (c) => {
  const g = [];
  for (let i = 0; i < 4; i++) g.push(shift(box(0.16, 0.07, 1.15), 0, 0, 0.6).rotateY((i * PI) / 2));
  g.push(shift(cyl(0.75, 0.75, 0.05, 16), 0, 0, 0));
  const m = new T.Mesh(merge(g), glow(c, { transparent: true, opacity: 0.85, side: T.DoubleSide }));
  return m;
};
const skillBoneM = fxKeep(M(0xe9e2c4, { emissive: 0x4a4a1f }));
SKILL_CAST.star = {
  e(d, t, o) {
    const a = P.a;
    for (let i = 0; i < 3; i++) {
      const b = a + (i - 1) * 0.5,
        m = orb(0.24, o.c);
      fxTrail((v) => (m.parent ? (v.copy(m.position), true) : false), 0xaab6ff, 0.2, 0.7);
      shoot({
        m,
        x: P.x + sin(b) * 0.8,
        z: P.z + cos(b) * 0.8,
        vx: sin(b) * 16,
        vz: cos(b) * 16,
        l: 2,
        home: t || null,
        d: d * 0.62,
        boom: 2.2,
        o,
        c: o.c,
      });
    }
    beep(1200, 600, 0.25, 'sine', 0.2);
  },
  r(d, t, o) {
    const { x, z } = skillSpot(t, 7);
    skillComet(x, z, 5.2, () => area(x, z, 5.2, d * 2.9, { ...o, push: 4 }));
  },
  k1(d, t, o) {
    const { x, z } = skillSpot(t, 7),
      y = ground(x, z) + 1.8,
      m = new T.Mesh(ico(0.9, 2), glow(0x05060f)),
      h = new T.Mesh(
        new T.RingGeometry(1.15, 1.75, 28),
        glow(0xaab6ff, { transparent: true, opacity: 0.75, side: T.DoubleSide }),
      );
    const g = new T.Group();
    h.rotation.x = 1.2;
    g.add(m, h);
    g.position.set(x, y, z);
    scene.add(g);
    let k = 0;
    beep(200, 40, 1.2, 'sine', 0.28);
    skillZone({
      t: 3.6,
      every: 0.4,
      move(dt) {
        k += dt;
        g.scale.setScalar(smooth(0, 0.35, k) * (1 + sin(k * 9) * 0.05) + 0.01);
        h.rotation.z += dt * 5;
        for (const e of mobs)
          if (!e.boss) {
            const dx = x - e.x,
              dz = z - e.z,
              q = hypot(dx, dz);
            if (q < 8.5 && q > 0.8) {
              e.vx += (dx / q) * 46 * dt;
              e.vz += (dz / q) * 46 * dt;
            }
          }
      },
      act() {
        puff(x, y, z, 0x8f9bff, 8, -5, 0.35, 0.6, 0);
        for (const e of [...mobs]) if (hypot(e.x - x, e.z - z) < 4.5 + e.r) hitMob(e, d * 0.4, { ...o, slow: 0.8 });
      },
      off() {
        drop(g);
      },
      end() {
        fxBlast(x, y, z, 5, 0x5a6bff, 0xffffff, 0.6);
        ring(x, z, 5.5, o.c, 0.6);
        fxShake(0.3);
        beep(80, 600, 0.3, 'sawtooth', 0.2);
        area(x, z, 5.5, d * 1.5, { ...o, push: 9 });
      },
    });
  },
  k2(d, t, o) {
    const g = new T.Group(),
      l = [0, 1, 2, 3, 4, 5].map(() => {
        const m = new T.Mesh(ico(0.2, 1), glow(0xe6eaff));
        g.add(m);
        return m;
      });
    scene.add(g);
    let k = 0;
    ring(P.x, P.z, 3.2, o.c, 0.6);
    chord([784, 988, 1175], 0.4);
    skillZone({
      t: 10,
      every: 0.4,
      move(dt) {
        k += dt;
        g.position.set(P.x, P.y + 1.1, P.z);
        l.forEach((m, i) => {
          const a = k * 3.2 + (i / 6) * PI * 2;
          m.position.set(sin(a) * 2.7, sin(k * 2 + i * 2) * 0.35, cos(a) * 2.7);
          m.scale.setScalar(smooth(0, 0.4, k));
        });
      },
      act() {
        for (const e of [...mobs]) if (hypot(e.x - P.x, e.z - P.z) < 3.4 + e.r) hitMob(e, d * 0.32, { ...o, push: 2 });
        const m = l[floor(random() * 6)];
        fxShards(P.x + m.position.x, P.y + 1.1, P.z + m.position.z, [0xffffff, 0xaab6ff], 1, {
          v: 0.6,
          up: 1,
          g: 1,
          l: 0.7,
          s: 0.06,
        });
      },
      off() {
        drop(g);
      },
    });
  },
  k3(d, t, o) {
    P.inv = Math.max(P.inv, 1.9);
    const m = new T.Mesh(ico(1, 2), glow(0xffffff));
    scene.add(m);
    let k = 0;
    beep(80, 900, 1.1, 'sine', 0.24);
    ring(P.x, P.z, 16, 0xaab6ff, 1.1);
    skillZone({
      t: 1.15,
      every: 0.12,
      move(dt) {
        k += dt;
        m.position.set(P.x, P.y + 3.4, P.z);
        m.scale.setScalar(0.15 + smooth(0, 1.1, k) * 1.25);
      },
      act() {
        const a = random() * 7;
        fxShards(P.x + sin(a) * 3, P.y + 3.4, P.z + cos(a) * 3, [0xffffff, 0xaab6ff], 2, {
          v: 1,
          up: 1,
          g: 0,
          l: 0.4,
          s: 0.08,
        });
      },
      off() {
        drop(m);
      },
      end() {
        const { x, z } = P,
          y = P.y;
        fxBlast(x, y + 1.5, z, 13, 0x5a6bff, 0xffffff, 0.9);
        fxPillar(x, z, 0xc9d2ff, 4, 18, 1.2);
        ring(x, z, 16, 0xffffff, 0.8);
        ring(x, z, 11, 0x8f9bff, 1);
        fxShards(x, y + 2, z, [0xffffff, 0xaab6ff, 0x5a6bff], 44, { v: 15, up: 8, g: 5, l: 1.1, s: 0.15 });
        fxLight(x, y + 4, z, 0xdfe4ff, 2, 0.8);
        fxStop(0.12);
        fxShake(0.5);
        beep(120, 25, 0.9, 'sawtooth', 0.32);
        area(x, z, 16, d * 6.5, { ...o, push: 12 });
      },
    });
  },
};
