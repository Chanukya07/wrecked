'use strict';
/* ---------- the four wardens and the Drowned King ----------
   Each boss is one entry in BOSS_BOOK, keyed by floor: numbers, model, pose, moves.
   KIND.boss reads the entry for the current floor, so tower.js spawns them all the same way.
   The step loop that drives them is bossStep() in mobai.js. */

/* ---- model helpers: a joint is a group, and its parts merge into one lit and one glowing mesh ---- */
const bossPart = (geo, color, pos = [0, 0, 0], rot = [0, 0, 0], size = [1, 1, 1], lit = false) => {
  geo.scale(...size);
  geo.rotateX(rot[0]);
  geo.rotateY(rot[1]);
  geo.rotateZ(rot[2]);
  geo.translate(...pos);
  return { geo, color, lit };
};
const bossGlow = (geo, color, pos, rot, size) => bossPart(geo, color, pos, rot, size, true);
const bossPaint = (parts, mat, parent) => {
  if (!parts.length) return;
  const col = [],
    c = new T.Color();
  for (const p of parts) {
    c.set(p.color);
    const n = (p.geo.index || p.geo.attributes.position).count;
    for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b);
  }
  const g = merge(parts.map((p) => p.geo));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const o = mesh(g, mat, 0, 0, 0, parent);
  parts.forEach((p) => p.geo.dispose());
  return o;
};
const bossRig = (g) => {
  const rig = {
    skin: M(0xffffff, { vertexColors: true }),
    light: glow(0xffffff, { vertexColors: true }),
    joint(parent, x, y, z, parts) {
      const j = new T.Group();
      j.position.set(x, y, z);
      (parent || g).add(j);
      bossPaint(
        parts.filter((p) => !p.lit),
        rig.skin,
        j,
      );
      const l = bossPaint(
        parts.filter((p) => p.lit),
        rig.light,
        j,
      );
      if (l) l.castShadow = false;
      return j;
    },
  };
  g.userData.bossRig = rig;
  return rig;
};
/* ease a joint toward a rotation; q is this frame's share of the way */
const bossTurnTo = (j, q, x = 0, y = 0, z = 0) => {
  const r = j.rotation;
  r.x += (x - r.x) * q;
  r.y += (y - r.y) * q;
  r.z += (z - r.z) * q;
};
const bossRound = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * PI * 2, i));

/* ---- fight helpers: every wait passes through bossPace, so warnings and hits stay together under Frenzy ---- */
const bossPace = () => (curse() == 'Frenzy' ? 0.85 : 1);
const bossAlive = (e) => e.hp > 0 && mobs.includes(e);
const bossLater = (e, t, f) => later(t * bossPace(), () => bossAlive(e) && f());
const bossAhead = (e, d, a = e.a) => ({ x: e.x + sin(a) * d, z: e.z + cos(a) * d });
const bossAim = (e) => atan2(P.x - e.x, P.z - e.z);
const bossInside = (x, z, r) => hypot(P.x - x, P.z - z) < r + 0.1;
/* effects that follow the fight clock, so they hold through hit-stop just as the timers do */
const bossFx = (o, life, up) => {
  const t0 = clock;
  fx(o, life, () => {
    const left = life - (clock - t0);
    f.l = left > 0 ? left + 0.06 : 0;
    up(clamp(left / life, 0, 1));
  });
  const f = FX[FX.length - 1];
  f.sim = 1;
};
const bossShake = (v) => {
  if (!calm) shake = Math.max(shake, v);
};
/* warn a circle, then strike it. o: d damage share, c colour, swing plays the weapon arm, then runs on impact */
const bossBlast = (e, x, z, r, wait, o = {}) => {
  warn(x, z, r, wait * bossPace());
  if (o.swing) {
    e.beat = e.beatMax = wait * bossPace();
  }
  bossLater(e, wait, () => {
    ring(x, z, r, o.c || 0xff8a6a, 0.4, r * 0.3);
    puff(x, 0.3, z, o.c || 0xcdbba4, o.n || 14, 5, 0.34, 0.6);
    if (o.swing) {
      e.beat = 0;
      e.follow = 0.32;
      bossShake(0.28);
      beep(90, 35, 0.35, 'sawtooth', 0.2);
    }
    if (bossInside(x, z, r)) hurt(e.dmg * (o.d || 1));
    o.then && o.then();
  });
};
/* the same for a band: safe inside r0 and outside r1 */
const bossBand = (e, x, z, r0, r1, wait, o = {}) => {
  const m = new T.Mesh(
    new T.RingGeometry(r0, r1, 56),
    glow(0xff4a3d, { transparent: true, opacity: 0.2, depthWrite: false }),
  );
  m.rotation.x = -PI / 2;
  m.position.set(x, 0.24, z);
  m.userData.band = [r0, r1];
  bossFx(m, wait * bossPace(), (k) => {
    m.material.opacity = 0.18 + 0.4 * (1 - k);
  });
  bossLater(e, wait, () => {
    ring(x, z, r1, o.c || 0xff8a6a, 0.45, r0);
    bossRound(16, (a) =>
      puff(x + (sin(a) * (r0 + r1)) / 2, 0.3, z + (cos(a) * (r0 + r1)) / 2, o.c || 0xcdbba4, 2, 4, 0.32, 0.5),
    );
    const d = hypot(P.x - x, P.z - z);
    if (d > r0 + 0.1 && d < r1 + 0.1) hurt(e.dmg * (o.d || 1));
    o.then && o.then();
  });
};
/* something that shoots up out of the floor and sinks back */
const bossSpike = (x, z, h, w, color, lit, life = 0.55) => {
  const o = new T.Mesh(cone(w, h, 5), lit ? glow(color, { transparent: true, opacity: 0.8 }) : M(color));
  o.rotation.set(rnd(-0.2, 0.2), random() * 7, rnd(-0.2, 0.2));
  fx(o, life, (k) => {
    o.position.set(x, h * (Math.min(1, sin(k * PI) * 1.6) - 0.55), z);
  });
};
/* orbs share one ball and one material per colour */
const bossBall = ico(0.38, 1),
  bossBallM = {};
const bossOrb = (e, x, z, a, speed, color, d = 0.7) => {
  const m = new T.Mesh(bossBall, bossBallM[color] || (bossBallM[color] = glow(color)));
  m.position.set(x, 1.6, z);
  scene.add(m);
  shots.push({
    x,
    y: 1.6,
    z,
    vx: sin(a) * speed,
    vz: cos(a) * speed,
    l: 30 / speed,
    r: 0.42,
    d: e.dmg * d,
    m,
    c: color,
  });
};
/* jump to a spot, landing as the warning closes */
const bossLeap = (e, x, z, r, wait, o) => {
  const l = hypot(x, z),
    k = l > 20 ? 20 / l : 1;
  x *= k;
  z *= k;
  const T0 = wait * bossPace();
  e.jump = { x0: e.x, z0: e.z, x1: x, z1: z, t: 0, T: T0 };
  bossBlast(e, x, z, r, wait, { n: 30, ...o });
};

/* ---------- floor 10: a walking stump that keeps the graves, mushroom hat, lantern, root club ---------- */
const bossWarden = {
  name: 'The Rot Warden',
  hp: 49,
  dmg: 1.75,
  sp: 3,
  r: 1.6,
  turns: [0.5],
  lines: ['The Warden shakes loose its young.'],
  adds: ['gloop', 'gloop'],
  make(g, c) {
    const R = bossRig(g),
      bark = 0x4a3327,
      dark = 0x33241d,
      pale = 0xd9c79a,
      cap = 0xb5533c,
      moss = 0x6fa04a;
    R.base = R.joint(null, 0, 0, 0, [
      bossPart(cyl(0.95, 1.45, 1.3, 8), dark, [0, 0.65, 0]),
      ...bossRound(8, (a, i) =>
        bossPart(cone(0.34, 1.9, 5), i % 2 ? bark : dark, [sin(a) * 1.45, 0.22, cos(a) * 1.45], [PI / 2 - 0.18, a, 0]),
      ),
    ]);
    R.body = R.joint(null, 0, 1.2, 0, [
      bossPart(cyl(1.35, 1, 2.1, 8), bark, [0, 1.05, 0]),
      bossPart(ico(1.05), moss, [0, 1.95, -0.55], [0, 0, 0], [1.35, 0.5, 0.9]),
      bossGlow(ico(0.52), c, [0, 1, 0.72], [0, 0, 0], [1, 1.3, 0.6]),
      ...[-0.42, -0.14, 0.14, 0.42].map((x, i) =>
        bossPart(cone(0.1, 1.5, 4), pale, [x, 1, 1.08], [0, 0, i % 2 ? PI : 0]),
      ),
      ...[
        [-1, 2.1, 0.4, 0.3],
        [-1.3, 1.7, -0.1, 0.22],
        [1.05, 2.3, -0.5, 0.32],
      ].flatMap(([x, y, z, s]) => [
        bossPart(cyl(s * 0.3, s * 0.4, s * 1.6, 5), pale, [x, y, z]),
        bossPart(cone(s, s * 0.9, 7), cap, [x, y + s * 1.1, z]),
      ]),
    ]);
    R.head = R.joint(R.body, 0, 2.15, 0.2, [
      bossPart(cyl(0.5, 0.62, 0.9, 7), pale, [0, 0.35, 0.1]),
      bossPart(cyl(0.7, 2.15, 0.95, 9), cap, [0, 1.15, 0]),
      bossPart(cone(0.72, 0.5, 9), cap, [0, 1.86, 0]),
      bossPart(cyl(2.1, 1.2, 0.22, 9), 0xe8d3ad, [0, 0.62, 0]),
      ...bossRound(6, (a, i) =>
        bossPart(
          ico(0.2 + (i % 3) * 0.07),
          0xf4e6c0,
          [sin(a + 0.4) * 1.42, 1.22, cos(a + 0.4) * 1.42],
          [0, 0, 0],
          [1, 0.7, 1],
        ),
      ),
      bossPart(box(0.5, 0.12, 0.1), dark, [0, 0.08, 0.66]),
      bossGlow(ico(0.13, 1), c, [-0.22, 0.36, 0.62]),
      bossGlow(ico(0.13, 1), c, [0.22, 0.36, 0.62]),
    ]);
    R.club = R.joint(R.body, 1.45, 1.75, 0.1, [
      bossPart(ico(0.55), bark, [0, 0, 0]),
      bossPart(cyl(0.3, 0.42, 1.7, 6), bark, [0, -0.85, 0]),
      bossPart(cyl(0.42, 0.72, 1.2, 7), dark, [0, -2.1, 0]),
      bossPart(ico(0.85), dark, [0, -2.8, 0]),
      ...bossRound(6, (a) => bossPart(cone(0.2, 0.75, 4), pale, [sin(a) * 0.95, -2.8, cos(a) * 0.95], [PI / 2, a, 0])),
      bossPart(ico(0.5), moss, [0.1, -2.45, -0.45], [0, 0, 0], [1, 0.5, 1]),
    ]);
    R.lamp = R.joint(R.body, -1.4, 1.7, 0.1, [
      bossPart(cyl(0.2, 0.13, 1.9, 5), bark, [-0.1, -0.85, 0], [0, 0, -0.12]),
      bossPart(cyl(0.05, 0.05, 1.1, 4), dark, [-0.2, -1.75, 0.4], [PI / 2, 0, 0]),
      bossPart(cone(0.34, 0.3, 6), dark, [-0.2, -1.95, 0.9]),
      bossGlow(cyl(0.2, 0.24, 0.5, 6), c, [-0.2, -2.35, 0.9]),
      bossPart(cyl(0.3, 0.3, 0.1, 6), dark, [-0.2, -2.65, 0.9]),
    ]);
  },
  pose(e, R, q) {
    const s = sin(e.ph * 0.5),
      up = e.beat > 0.13,
      hit = e.follow > 0 || (e.beat > 0 && !up);
    bossTurnTo(
      R.club,
      up ? q * 0.7 : hit ? 0.55 : q * 0.5,
      up ? -2.7 : hit ? -1.05 : e.mv == 'pods' && e.st == 'wind' ? -0.4 : 0.1 + s * 0.12,
      0,
      up ? 0.2 : 0.12,
    );
    bossTurnTo(R.body, q, up ? -0.22 : hit ? 0.42 : s * 0.03, up ? 0.35 : hit ? -0.45 : 0, s * 0.05);
    bossTurnTo(R.head, q, e.mv == 'pods' && e.st == 'wind' ? 0.55 + sin(e.ph * 8) * 0.07 : -s * 0.05, 0, -s * 0.07);
    bossTurnTo(R.lamp, q, e.mv == 'roots' && e.st == 'wind' ? -1.9 : -0.35 + s * 0.1, 0, -0.1);
  },
  moves: {
    maul: {
      far: 5,
      w: 3,
      time: 1.25,
      rest: 1.35,
      run(e) {
        const p = bossAhead(e, e.r + 1.7);
        bossBlast(e, p.x, p.z, 4, 1.2, { swing: 1, n: 26, c: 0xb9a26c });
      },
    },
    /* spore pods: one where you stand, two beside you; each leaves a pool for a while */
    pods: {
      w: 2,
      time: 1.3,
      rest: 1.4,
      run(e) {
        const a = random() * 7;
        for (const [k, r] of [
          [0, 0],
          [1, 4.6],
          [2, 4.6],
        ]) {
          const x = clamp(P.x + sin(a + k * 2.6) * r, -20, 20),
            z = clamp(P.z + cos(a + k * 2.6) * r, -20, 20),
            wait = 1.2 + k * 0.22;
          const o = new T.Mesh(ico(0.42), M(0xb5533c)),
            x0 = e.x,
            z0 = e.z;
          bossFx(o, wait * bossPace(), (t) =>
            o.position.set(lerp(x, x0, t), 4.6 * t + sin(t * PI) * 5, lerp(z, z0, t)),
          );
          bossBlast(e, x, z, 2.3, wait, {
            d: 0.8,
            c: 0x9bd06a,
            n: 22,
            then() {
              const m = new T.Mesh(
                new T.CircleGeometry(2.1, 18),
                glow(0x7fae3a, { transparent: true, opacity: 0.5, depthWrite: false }),
              );
              m.rotation.x = -PI / 2;
              m.position.set(x, 0.2, z);
              bossFx(m, 2.6, (t) => (m.material.opacity = Math.min(0.5, t * 1.5)));
              for (let i = 1; i < 5; i++)
                bossLater(e, i * 0.55, () => {
                  puff(x + rnd(-1.4, 1.4), 0.3, z + rnd(-1.4, 1.4), 0x9bd06a, 3, 1, 0.3, 0.7, -1);
                  if (hypot(P.x - x, P.z - z) < 2) hurt(e.dmg * 0.18);
                });
            },
          });
        }
      },
    },
    /* roots run along the ground toward you */
    roots: {
      w: 3,
      time: 1.5,
      rest: 1.2,
      run(e) {
        const a = e.a;
        for (let i = 0; i < 7; i++) {
          const p = bossAhead(e, 2.6 + i * 2.4, a);
          bossLater(e, i * 0.09 + 0.01, () =>
            bossBlast(e, p.x, p.z, 1.55, 1.05, {
              n: 5,
              then() {
                for (let k = 0; k < 3; k++)
                  bossSpike(p.x + rnd(-0.8, 0.8), p.z + rnd(-0.8, 0.8), rnd(1.6, 2.8), 0.32, 0x5a3d2c);
              },
            }),
          );
        }
      },
    },
  },
};

/* ---------- floor 20: a furnace in black robes, with a gavel and burning scales ---------- */
const bossJudge = {
  name: 'The Ember Judge',
  hp: 47,
  dmg: 1.95,
  sp: 2.9,
  r: 1.5,
  turns: [0.5],
  lines: ['“The court finds you guilty.”'],
  adds: [],
  make(g, c) {
    const R = bossRig(g),
      iron = 0x2b2427,
      robe = 0x3d2028,
      trim = 0xc9803a,
      ash = 0xb9a9a0;
    R.robe = R.joint(null, 0, 0, 0, [
      bossPart(cyl(0.85, 1.75, 2.7, 8), robe, [0, 1.35, 0]),
      bossPart(cyl(1.78, 1.86, 0.22, 8), trim, [0, 0.12, 0]),
      bossPart(box(0.62, 2.5, 0.12), iron, [0, 1.35, 1.28], [-0.3, 0, 0]),
      ...[0.55, 1.15, 1.75].map((y, i) => bossGlow(box(0.3, 0.14, 0.1), c, [0, y, 1.62 - i * 0.2], [-0.3, 0, 0])),
    ]);
    R.body = R.joint(null, 0, 2.6, 0, [
      bossPart(cyl(1.15, 0.8, 1.6, 8), iron, [0, 0.75, 0], [0, 0, 0], [1, 1, 0.8]),
      bossGlow(box(0.95, 0.95, 0.2), 0xffb25e, [0, 0.75, 0.72]),
      ...[-0.33, -0.11, 0.11, 0.33].map((x) => bossPart(box(0.09, 1.1, 0.12), iron, [x, 0.75, 0.86])),
      bossPart(cyl(0.6, 1.25, 0.35, 8), ash, [0, 1.6, 0]),
      ...[-1, 1].flatMap((s) => [
        bossPart(cone(0.62, 1.7, 5), robe, [s * 1.25, 1.55, 0], [0, 0, -s * 1.05]),
        bossPart(cone(0.2, 0.8, 4), trim, [s * 2, 1.95, 0], [0, 0, -s * 0.8]),
      ]),
      bossPart(box(1.5, 2.6, 0.12), robe, [0, -0.1, -0.95], [0.13, 0, 0]),
    ]);
    R.head = R.joint(R.body, 0, 1.75, 0.1, [
      bossPart(cyl(0.42, 0.34, 0.95, 6), iron, [0, 0.45, 0]),
      bossPart(box(0.95, 0.2, 0.86), ash, [0, 0.55, 0]),
      bossGlow(box(0.42, 0.07, 0.1), c, [0, 0.18, 0.4]),
      bossPart(cyl(0.72, 0.5, 0.28, 6), trim, [0, 1.02, 0]),
      ...[-1, 1].map((s) => bossPart(box(0.2, 1, 0.4), ash, [s * 0.5, 0.1, -0.05])),
      bossGlow(cone(0.42, 1.3, 6), 0xff8a4d, [0, 1.7, 0]),
      ...bossRound(5, (a) => bossGlow(cone(0.2, 0.75, 4), 0xffc46b, [sin(a) * 0.42, 1.4, cos(a) * 0.42])),
    ]);
    R.arm = R.joint(R.body, 1.4, 1.3, 0.1, [
      bossPart(cyl(0.34, 0.26, 1.7, 6), robe, [0, -0.8, 0]),
      bossPart(ico(0.27), iron, [0, -1.75, 0]),
    ]);
    R.gavel = R.joint(R.arm, 0, -1.75, 0, [
      bossPart(cyl(0.1, 0.12, 3.4, 6), 0x5a3423, [0, 0.9, 0]),
      bossPart(cyl(0.68, 0.68, 1.8, 8), iron, [0, 2.7, 0], [PI / 2, 0, 0]),
      ...[-0.8, 0.8].map((z) => bossPart(cyl(0.78, 0.78, 0.26, 8), trim, [0, 2.7, z], [PI / 2, 0, 0])),
      bossGlow(cyl(0.7, 0.7, 0.12, 8), c, [0, 2.7, 0], [PI / 2, 0, 0]),
    ]);
    R.scales = R.joint(R.body, -1.4, 1.3, 0.1, [
      bossPart(cyl(0.34, 0.24, 1.6, 6), robe, [0, -0.75, 0]),
      bossPart(ico(0.25), iron, [0, -1.65, 0]),
    ]);
    R.beam = R.joint(R.scales, 0, -1.7, 0, [
      bossPart(cyl(0.05, 0.05, 0.9, 4), trim, [0, 0.35, 0]),
      bossPart(box(2.2, 0.09, 0.09), trim, [0, 0.75, 0]),
      ...[-1, 1].flatMap((s) => [
        bossPart(cyl(0.025, 0.025, 0.9, 3), trim, [s * 1.05, 0.3, 0]),
        bossPart(cyl(0.42, 0.2, 0.22, 7), iron, [s * 1.05, -0.2, 0]),
        bossGlow(cone(0.28, 0.6, 5), 0xffb25e, [s * 1.05, 0.15, 0]),
      ]),
    ]);
  },
  pose(e, R, q) {
    const s = sin(e.ph * 0.5),
      up = e.beat > 0.13,
      hit = e.follow > 0 || (e.beat > 0 && !up),
      call = e.st == 'wind' && e.mv != 'gavel';
    const a = up ? -2.75 : hit ? -1.1 : -0.75 + s * 0.06;
    bossTurnTo(R.arm, hit ? 0.55 : q * 0.8, a, 0, 0.12);
    bossTurnTo(R.gavel, hit ? 0.55 : q * 0.8, (up ? -0.5 : hit ? 1.75 : 0.05) - a);
    bossTurnTo(R.body, q, up ? -0.2 : hit ? 0.35 : 0.02, up ? 0.3 : hit ? -0.5 : 0, s * 0.03);
    bossTurnTo(R.head, q, call ? -0.3 : 0, s * 0.1);
    const b = call ? -2.5 : -1.15;
    bossTurnTo(R.scales, q * 0.7, b + s * 0.05, 0, -0.15);
    bossTurnTo(R.beam, q * 0.7, -b, 0, call ? sin(e.ph * 5) * 0.4 : s * 0.12);
    R.robe.rotation.y = s * 0.07;
    if (random() < 0.25) {
      const y = e.g.position.y + 6.2 * e.s;
      puff(e.x, y, e.z, 0xff8a4d, 1, 0.8, 0.35, 0.7, -2);
    }
  },
  moves: {
    /* three knocks of the gavel, each one step closer */
    gavel: {
      far: 6,
      w: 3,
      time: 2.85,
      rest: 1.5,
      run(e) {
        for (let i = 0; i < 3; i++)
          bossLater(e, i * 0.85 + 0.01, () => {
            e.a = bossAim(e);
            e.lunge = 0.4;
            const p = bossAhead(e, e.r + 2);
            bossBlast(e, p.x, p.z, i == 2 ? 4.3 : 3.4, i == 2 ? 1.05 : 0.8, {
              swing: 1,
              d: i == 2 ? 1.15 : 0.8,
              c: 0xff8a4d,
              n: 24,
            });
          });
      },
    },
    /* five pillars that follow your steps */
    sentence: {
      w: 2,
      time: 2.4,
      rest: 1.2,
      run(e) {
        for (let i = 0; i < 5; i++)
          bossLater(e, i * 0.42 + 0.01, () => {
            const x = P.x,
              z = P.z;
            bossBlast(e, x, z, 2.1, 0.95, {
              d: 0.85,
              c: 0xffb25e,
              n: 26,
              then() {
                bossSpike(x, z, 6, 1.1, 0xff8a4d, 1, 0.45);
                beep(150, 50, 0.25, 'sawtooth', 0.14);
              },
            });
          });
      },
    },
    /* a burning cross on the floor, then the same cross turned */
    cross: {
      near: 1,
      w: 2,
      time: 2.7,
      rest: 1.4,
      run(e) {
        const x = e.x,
          z = e.z,
          a0 = e.a;
        for (const [k, t] of [
          [0, 0.01],
          [1, 1.2],
        ])
          bossLater(e, t, () => {
            for (let i = 0; i < 4; i++)
              for (let n = 0; n < 5; n++) {
                const a = a0 + ((i + k * 0.5) * PI) / 2,
                  r = 3.3 + n * 3,
                  X = x + sin(a) * r,
                  Z = z + cos(a) * r;
                if (hypot(X, Z) < 24)
                  bossBlast(e, X, Z, 1.55, 1.2, {
                    c: 0xff6a2b,
                    n: 4,
                    then() {
                      bossSpike(X, Z, 2.6, 0.7, 0xff8a4d, 1, 0.4);
                    },
                  });
              }
            bossLater(e, 1.2, () => beep(200, 50, 0.35, 'sawtooth', 0.2));
          });
      },
    },
  },
};

/* ---------- floor 30: a veiled mourner grown into a crab, pearls for tears ---------- */
const bossWidow = {
  name: 'The Tide Widow',
  hp: 48,
  dmg: 2.1,
  sp: 3.9,
  r: 1.8,
  turns: [0.5],
  lines: ['“Stay. Everyone stays.”'],
  adds: ['wisp', 'wisp'],
  make(g, c) {
    const R = bossRig(g),
      shell = 0x34495c,
      rim = 0xe57b86,
      veil = 0xd3e9e6,
      skin = 0xa9c4c0,
      gown = 0x222c3d;
    R.body = R.joint(null, 0, 1.7, 0, [
      bossPart(ico(1.55, 1), shell, [0, 0, -0.7], [0, 0, 0], [1.25, 0.62, 1.2]),
      ...bossRound(9, (a) =>
        bossPart(cone(0.24, 0.75, 4), rim, [sin(a) * 1.75, 0.15, -0.7 + cos(a) * 1.65], [1.2, a, 0]),
      ),
      ...[
        [-0.7, 0.85, -1.1, 0.3],
        [0.5, 0.95, -1.4, 0.36],
        [0.1, 0.98, -0.5, 0.24],
      ].map(([x, y, z, s]) => bossPart(cone(s, s * 2.4, 5), 0xf0a7a0, [x, y, z], [-0.3, 0, x * 0.4])),
      ...[-0.45, 0, 0.45].map((x) => bossGlow(ico(0.14, 1), 0xeafffb, [x, -0.1, 1.12])),
    ]);
    R.torso = R.joint(R.body, 0, 0.5, 0.45, [
      bossPart(cyl(0.42, 0.85, 1.3, 7), gown, [0, 0.55, 0]),
      bossPart(cyl(0.52, 0.4, 0.75, 7), gown, [0, 1.45, 0], [0, 0, 0], [1.2, 1, 0.8]),
      bossPart(cyl(0.14, 0.17, 0.4, 5), skin, [0, 1.95, 0]),
      ...bossRound(9, (a) => bossGlow(ico(0.075), 0xeafffb, [sin(a) * 0.44, 1.8, cos(a) * 0.33])),
    ]);
    R.head = R.joint(R.torso, 0, 2.3, 0.05, [
      bossPart(ico(0.34, 1), skin, [0, 0, 0], [0, 0, 0], [0.85, 1.1, 0.9]),
      bossPart(cone(0.62, 1.1, 8), veil, [0, 0.42, -0.1]),
      bossPart(cyl(0.6, 1.15, 2.5, 7), veil, [0, -1.1, -0.62], [0.16, 0, 0], [1, 1, 0.45]),
      ...[-1, 1].map((s) => bossPart(box(0.12, 1.7, 0.5), veil, [s * 0.5, -0.65, -0.05], [0, 0, s * 0.12])),
      bossGlow(ico(0.085, 1), c, [-0.14, 0, 0.3]),
      bossGlow(ico(0.085, 1), c, [0.14, 0, 0.3]),
      bossGlow(cone(0.05, 0.5, 4), c, [-0.15, -0.28, 0.32]),
      bossGlow(cone(0.05, 0.5, 4), c, [0.15, -0.28, 0.32]),
      ...bossRound(6, (a) => bossPart(cone(0.08, 0.5, 4), rim, [sin(a) * 0.36, 0.62, cos(a) * 0.36 - 0.08])),
    ]);
    R.torso.scale.setScalar(1.22);
    R.arms = [-1, 1].map((s) =>
      R.joint(R.torso, s * 0.6, 1.6, 0.05, [
        bossPart(cyl(0.13, 0.1, 1.3, 5), skin, [0, -0.6, 0]),
        bossPart(cyl(0.1, 0.07, 1.2, 5), skin, [0, -1.55, 0.32], [-0.55, 0, 0]),
        ...[-0.12, 0, 0.12].map((x) => bossPart(cone(0.06, 0.6, 4), rim, [x, -2.3, 0.72], [PI - 0.5, 0, 0])),
      ]),
    );
    R.legs = [];
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const L = R.joint(R.body, s * 1.35, 0, 0.55 - i * 0.72, [
          bossPart(cyl(0.2, 0.26, 1.7, 5), i ? shell : rim, [s * 0.68, 0.42, 0], [0, 0, -s * 1.05]),
          bossPart(ico(0.27), rim, [s * 1.42, 0.82, 0]),
          bossPart(cone(0.23, 2.9, 5), i ? rim : shell, [s * 1.85, -0.55, 0], [0, 0, s * 2.86]),
        ]);
        L.userData = { s, i, yaw: s * (i - 1.3) * 0.34 };
        L.rotation.y = L.userData.yaw;
        R.legs.push(L);
      }
  },
  pose(e, R, q) {
    const s = sin(e.ph * 0.5),
      w = e.st == 'wind',
      pull = w && e.mv == 'undertow',
      cry = w && e.mv == 'tears',
      air = !!e.jump;
    for (const L of R.legs) {
      const u = L.userData,
        p = e.ph + (u.i % 2 ? PI : 0) + (u.s > 0 ? PI / 2 : 0);
      L.rotation.y = u.yaw + (e.moving ? sin(p) * 0.22 : 0);
      L.rotation.z = u.s * (air ? -0.5 : e.moving ? Math.max(0, cos(p)) * 0.24 : sin(e.ph * 0.4 + u.i) * 0.02);
    }
    R.body.position.y = lerp(R.body.position.y, air ? 1.9 : w && e.mv == 'pounce' ? 1.1 : 1.7 + s * 0.06, q);
    bossTurnTo(R.torso, q, air ? 0.5 : cry ? -0.35 : pull ? 0.2 : s * 0.05, 0, s * 0.05);
    bossTurnTo(R.head, q, cry ? -0.45 : 0.12, s * 0.15, cry ? sin(e.ph * 3) * 0.12 : 0);
    R.arms.forEach((a, i) => {
      const m = i ? 1 : -1;
      bossTurnTo(
        a,
        q,
        pull ? -1.5 + sin(e.ph * 4) * 0.25 : cry ? -2.5 : air ? -2 : -0.5 + s * 0.1 * m,
        0,
        m * (cry ? 0.5 : pull ? 0.5 : 0.25),
      );
    });
  },
  moves: {
    pounce: {
      w: 3,
      time: 1.2,
      rest: 1.45,
      run(e) {
        bossLeap(e, P.x, P.z, 3.7, 1.15, { swing: 1, c: 0x6fe6ef });
      },
    },
    /* drags you in while the circle closes: run or roll out */
    undertow: {
      near: 0,
      far: 11,
      w: 2,
      time: 2.1,
      rest: 1.5,
      run(e) {
        e.pull = 2 * bossPace();
        e.pullSp = 3;
        bossBlast(e, e.x, e.z, 7, 2.05, {
          d: 1.3,
          swing: 1,
          c: 0x6fe6ef,
          n: 50,
          then() {
            bossRound(10, (a) => bossSpike(e.x + sin(a) * 5, e.z + cos(a) * 5, 3, 0.6, 0x6fe6ef, 1, 0.5));
          },
        });
        beep(60, 140, 1.6, 'sine', 0.2);
      },
    },
    /* two rings of tears; the gap faces you in the first and has moved in the second */
    tears: {
      w: 2,
      time: 1.9,
      rest: 1.1,
      run(e) {
        bossBlast(e, e.x, e.z, 3, 0.8, { d: 0.6, c: 0x9ff4ff });
        const gap = bossAim(e) + rnd(-0.35, 0.35);
        for (const [k, t] of [
          [0, 0.8],
          [1, 1.55],
        ])
          bossLater(e, t, () => {
            const n = 18,
              g0 = gap + k * 0.8;
            for (let i = 2; i < n - 1; i++) {
              const a = g0 + ((i - 0.5) / n) * PI * 2;
              bossOrb(e, e.x + sin(a) * 1.8, e.z + cos(a) * 1.8, a, 7, 0x9ff4ff, 0.75);
            }
            beep(700, 300, 0.35, 'triangle', 0.18);
          });
      },
    },
  },
};

/* ---------- floor 40: three singers in one ribcage, with organ pipes of bone ---------- */
const bossChoir = {
  name: 'The Bone Choir',
  hp: 54,
  dmg: 2.3,
  sp: 2.5,
  r: 1.7,
  turns: [0.6, 0.3],
  lines: ['The second voice joins.', 'All three voices scream.'],
  adds: ['knight'],
  make(g, c) {
    const R = bossRig(g),
      bone = 0xe9dcbc,
      old = 0xb9a57c,
      cloth = 0x4a2f5e,
      deep = 0x2c1c3b;
    R.base = R.joint(null, 0, 0, 0, [
      bossPart(cyl(1, 2, 1.7, 9), cloth, [0, 1.15, 0]),
      ...bossRound(9, (a, i) =>
        bossPart(cone(0.36, 1.1, 4), i % 2 ? cloth : deep, [sin(a) * 1.72, 0.35, cos(a) * 1.72], [PI, 0, 0]),
      ),
      ...bossRound(6, (a) => bossPart(ico(0.3), old, [sin(a + 0.3) * 1.75, 1, cos(a + 0.3) * 1.75])),
    ]);
    const rib = (y, r) =>
      bossRound(6, (a, i) =>
        bossPart(box(0.8, 0.17, 0.16), bone, [sin(a + 0.52) * r, y, cos(a + 0.52) * r * 0.8], [0, a + 0.52, 0]),
      );
    R.body = R.joint(null, 0, 1.9, 0, [
      bossPart(cyl(0.2, 0.26, 2.4, 6), old, [0, 1.1, -0.3]),
      ...rib(0.3, 0.95),
      ...rib(0.75, 1.12),
      ...rib(1.2, 1.18),
      ...rib(1.65, 1.05),
      bossGlow(ico(0.5, 1), c, [0, 1, 0]),
      bossPart(cyl(1.05, 1.3, 0.35, 8), cloth, [0, 2.05, 0]),
      ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((i) => {
        const h = 3.6 - abs(i) * 0.42;
        return [
          bossPart(cyl(0.2, 0.15, h, 6), i % 2 ? bone : old, [i * 0.44, h / 2 + 0.5, -1.15 - (4 - abs(i)) * 0.06]),
          bossPart(cyl(0.27, 0.2, 0.2, 6), old, [i * 0.44, h + 0.5, -1.15 - (4 - abs(i)) * 0.06]),
          bossPart(box(0.16, 0.3, 0.1), deep, [i * 0.44, 1.1, -0.97 - (4 - abs(i)) * 0.06]),
        ];
      }),
    ]);
    R.heads = [
      [-1.55, 1.95, 0.6, 0.6],
      [0, 2.45, 0.75, 0],
      [1.55, 1.95, 0.6, -0.6],
    ].map(([x, y, z, tilt]) => {
      const n = R.joint(R.body, x * 0.45, y, 0.1, [
        bossPart(cyl(0.12, 0.16, 1.3, 5), old, [x * 0.28, 0.5, z * 0.45], [0.45, 0, tilt]),
      ]);
      const h = R.joint(n, x * 0.55, 1.15, z, [
        bossPart(ico(0.6, 1), bone, [0, 0.14, 0], [0, 0, 0], [0.9, 1, 1]),
        bossPart(box(0.62, 0.26, 0.46), bone, [0, -0.32, 0.24]),
        bossPart(cone(0.8, 1.5, 7), cloth, [0, 0.62, -0.42], [-0.5, 0, 0]),
        ...[-0.24, 0.24].flatMap((x) => [
          bossPart(ico(0.2), 0x1c1026, [x, 0.1, 0.48], [0, 0, 0], [1, 1.1, 0.6]),
          bossGlow(ico(0.085), c, [x, 0.1, 0.6]),
        ]),
        bossPart(cone(0.08, 0.18, 3), 0x1c1026, [0, -0.16, 0.58]),
        ...[-0.18, 0, 0.18].map((x) => bossPart(box(0.03, 0.16, 0.03), 0x1c1026, [x, -0.38, 0.47])),
      ]);
      const j = R.joint(h, 0, -0.44, 0, [
        bossPart(box(0.54, 0.18, 0.5), old, [0, -0.1, 0.23]),
        bossGlow(box(0.4, 0.05, 0.36), c, [0, 0.005, 0.22]),
      ]);
      return { n, h, j };
    });
    R.hands = [-1, 1].map((s) =>
      R.joint(R.body, s * 2, 1, 0.7, [
        bossPart(cyl(0.12, 0.16, 1.1, 5), old, [s * -0.35, -0.35, -0.35], [0.7, 0, s * -0.7]),
        bossPart(ico(0.3), bone),
        ...[-0.2, 0, 0.2].map((x) => bossPart(cone(0.08, 0.8, 4), bone, [x, 0.45, 0.12], [0.25, 0, -x])),
        bossPart(cone(0.07, 0.5, 4), bone, [-s * 0.3, 0.15, 0.1], [0, 0, s * 0.9]),
      ]),
    );
  },
  pose(e, R, q) {
    const s = sin(e.ph * 0.5),
      w = e.st == 'wind';
    R.body.position.y = 1.9 + s * 0.1;
    bossTurnTo(R.body, q, w ? -0.08 : 0.03, 0, s * 0.03);
    R.heads.forEach((H, i) => {
      const awake = e.phase > 1 || i == 1 || (e.phase > 0 && i == 0),
        sing = (w && awake) || (e.voice == i && e.follow > 0);
      H.j.rotation.x = lerp(H.j.rotation.x, sing ? 0.6 + sin(e.ph * 6 + i) * 0.15 : 0.04, q);
      bossTurnTo(H.h, q, sing ? -0.35 : awake ? 0 : 0.6, sin(e.ph * 0.4 + i * 2) * 0.2, sin(e.ph * 0.5 + i) * 0.09);
    });
    R.hands.forEach((h, i) => {
      const m = i ? 1 : -1,
        up = w ? 1.4 : 0;
      h.position.y = lerp(h.position.y, 1 + up + sin(e.ph * (w ? 3 : 0.6) + i * PI) * (w ? 0.4 : 0.15), q);
      bossTurnTo(h, q, e.mv == 'rain' && w ? -0.6 : 0.2, 0, m * (w ? -0.3 : 0.15));
    });
  },
  moves: {
    /* near then far, or far then near: step in, step out */
    chorus: {
      far: 9,
      w: 3,
      time: 2.6,
      rest: 1.4,
      run(e) {
        const x = e.x,
          z = e.z,
          inner = (t) => bossBlast(e, x, z, 5.6, t, { c: 0xffe0a6, n: 40, swing: 1 }),
          outer = (t) =>
            bossBand(e, x, z, 5.6, 12, t, {
              c: 0xffe0a6,
              then() {
                beep(520, 130, 0.5, 'triangle', 0.25);
              },
            });
        const out = random() < 0.5;
        (out ? outer : inner)(1.3);
        bossLater(e, 1.3, () => (out ? inner : outer)(1.25));
      },
    },
    /* each waking head sings a fan of notes at you */
    solo: {
      w: 3,
      time: 2.3,
      rest: 1.1,
      run(e) {
        bossBlast(e, e.x, e.z, 2.8, 0.75, { d: 0.6, c: 0xffd27a });
        const v = [1, 0, 2].slice(0, 1 + e.phase);
        for (let i = 0; i < 3; i++)
          bossLater(e, 0.75 + i * 0.6, () => {
            const h = v[i % v.length];
            e.voice = h;
            e.follow = 0.3;
            const x = e.x + cos(e.a) * (h - 1) * 1.4,
              z = e.z - sin(e.a) * (h - 1) * 1.4,
              a = atan2(P.x - x, P.z - z),
              n = i % 2 ? 4 : 5;
            for (let k = 0; k < n; k++) bossOrb(e, x, z, a + (k - (n - 1) / 2) * 0.3, 9, 0xffd27a, 0.7);
            beep([392, 523, 330][h], [380, 500, 320][h], 0.45, 'triangle', 0.22);
          });
      },
    },
    rain: {
      w: 2,
      time: 2.1,
      rest: 1.2,
      run(e) {
        for (let i = 0; i < 11; i++)
          bossLater(e, i * 0.1 + 0.01, () => {
            const a = random() * 7,
              r = i % 4 ? rnd(3, 9.5) : 0;
            let x = P.x + sin(a) * r,
              z = P.z + cos(a) * r;
            const l = hypot(x, z);
            if (l > 22) {
              x *= 22 / l;
              z *= 22 / l;
            }
            const o = new T.Mesh(cone(0.42, 2.6, 5), M(0xe9dcbc));
            o.rotation.x = PI;
            bossFx(o, 1.25 * bossPace(), (k) => o.position.set(x, 1 + k * 17, z));
            bossBlast(e, x, z, 2, 1.25, {
              d: 0.85,
              c: 0xe9dcbc,
              n: 9,
              then() {
                beep(240, 70, 0.12, 'square', 0.08);
              },
            });
          });
      },
    },
  },
};

/* ---------- floor 50: the Drowned King, three phases ---------- */
const bossKing = {
  name: 'The Drowned King',
  hp: 45,
  dmg: 2.6,
  sp: 3.2,
  r: 1.45,
  turns: [0.68, 0.34],
  lines: ['“Another one, for the deep.”', '“Then drown with me!”'],
  adds: ['knight', 'knight'],
  make(g, c) {
    const R = bossRig(g),
      plate = 0x2f6b70,
      dark = 0x163a45,
      gold = 0xe0ad48,
      flesh = 0x8fb5a8,
      kelp = 0x2f7a4c,
      sail = 0x5a2a55,
      shell = 0xd9c9b0,
      coral = 0xe8697a;
    R.legs = [-1, 1].map((s) =>
      R.joint(null, s * 0.55, 1.75, 0, [
        bossPart(cyl(0.42, 0.34, 1, 7), dark, [0, -0.45, 0]),
        bossPart(cyl(0.36, 0.52, 0.95, 7), plate, [0, -1.2, 0.02]),
        bossPart(box(0.72, 0.3, 1.15), plate, [0, -1.6, 0.2]),
        bossPart(cone(0.2, 0.6, 4), gold, [0, -0.75, 0.42], [0.5, 0, 0]),
      ]),
    );
    R.body = R.joint(null, 0, 1.7, 0, [
      bossPart(cyl(1.25, 0.75, 1.75, 8), plate, [0, 1.05, 0], [0, 0, 0], [1, 1, 0.78]),
      bossPart(cyl(0.86, 0.9, 0.3, 8), gold, [0, 0.2, 0], [0, 0, 0], [1, 1, 0.82]),
      ...bossRound(8, (a, i) =>
        bossPart(box(0.62, 1.05, 0.14), i % 2 ? dark : plate, [sin(a) * 0.88, -0.35, cos(a) * 0.74], [-0.2, a, 0]),
      ),
      bossPart(ico(0.5), gold, [0, 0.2, 0.72], [0, 0, 0], [0.8, 0.8, 0.4]),
      bossGlow(ico(0.3), c, [0, 1.25, 0.95], [0, 0, 0], [1, 1.35, 0.5]),
      ...[-1, 1].flatMap((s) => [
        bossPart(box(0.12, 0.95, 0.12), gold, [s * 0.42, 1.25, 0.95], [0, 0, s * 0.35]),
        bossPart(ico(0.85), shell, [s * 1.5, 1.95, 0], [0, 0, -s * 0.3], [1.1, 0.72, 1]),
        ...[-0.45, 0, 0.45].map((z) => bossPart(cone(0.2, 1, 4), coral, [s * 1.75, 2.55, z], [z * 0.6, 0, -s * 0.5])),
      ]),
      ...[
        [-0.7, 0.7, 0.72],
        [0.75, 1.7, 0.7],
        [0.6, 0.6, 0.7],
        [-0.85, 1.6, 0.6],
      ].map(([x, y, z]) => bossPart(cyl(0.08, 0.2, 0.18, 6), shell, [x, y, z], [PI / 2, 0, 0])),
    ]);
    R.cape = R.joint(R.body, 0, 2, -0.75, [
      ...[-1, -0.5, 0, 0.5, 1].map((x, i) =>
        bossPart(
          box(0.56, 3.3 + (i % 2) * 0.4, 0.1),
          i % 2 ? sail : 0x47203f,
          [x * 1.05, -1.65 - (i % 2) * 0.2, -abs(x) * 0.12],
          [0.14, -x * 0.18, x * 0.09],
        ),
      ),
      bossPart(cyl(0.95, 1.35, 0.5, 8), 0x47203f, [0, 0.05, 0.55]),
    ]);
    R.head = R.joint(R.body, 0, 2.15, 0.25, [
      bossPart(ico(0.56, 1), flesh, [0, 0.42, 0], [0, 0, 0], [0.9, 1.05, 0.95]),
      bossPart(box(0.85, 0.17, 0.3), dark, [0, 0.6, 0.42]),
      bossPart(cone(0.13, 0.35, 4), flesh, [0, 0.42, 0.58], [0.3, 0, 0]),
      ...[-0.45, -0.27, -0.09, 0.09, 0.27, 0.45].map((x, i) =>
        bossPart(
          cone(0.17, 1.25 + (i % 3) * 0.28, 4),
          i % 2 ? kelp : 0x3f9360,
          [x, -0.4 - (i % 3) * 0.1, 0.42 - abs(x) * 0.4],
          [PI + 0.12, 0, 0],
        ),
      ),
      ...[-1, 1].map((s) => bossPart(cone(0.2, 1.5, 4), kelp, [s * 0.52, -0.15, -0.05], [PI, 0, s * 0.12])),
      bossPart(cyl(0.68, 0.58, 0.34, 8), gold, [0, 0.92, 0]),
      ...bossRound(8, (a, i) =>
        bossPart(
          cone(0.15, i % 2 ? 0.75 : 1.25, 4),
          gold,
          [sin(a) * 0.62, i % 2 ? 1.35 : 1.6, cos(a) * 0.62],
          [cos(a) * 0.16, 0, -sin(a) * 0.16],
        ),
      ),
      ...bossRound(4, (a) => bossGlow(ico(0.12), c, [sin(a) * 0.66, 0.94, cos(a) * 0.66])),
      bossGlow(ico(0.12, 1), c, [-0.22, 0.45, 0.48]),
      bossGlow(ico(0.12, 1), c, [0.22, 0.45, 0.48]),
    ]);
    R.arm = R.joint(R.body, 1.65, 1.75, 0.05, [
      bossPart(cyl(0.36, 0.3, 1.1, 7), flesh, [0, -0.6, 0]),
      bossPart(cyl(0.3, 0.44, 0.95, 7), plate, [0, -1.45, 0]),
      bossPart(ico(0.34), flesh, [0, -2, 0]),
    ]);
    R.fork = R.joint(R.arm, 0, -2, 0, [
      bossPart(cyl(0.1, 0.12, 5.4, 6), dark, [0, 0.6, 0]),
      bossPart(cone(0.17, 0.6, 5), gold, [0, -2.3, 0], [PI, 0, 0]),
      bossPart(cyl(0.2, 0.2, 0.4, 6), gold, [0, 3.2, 0]),
      bossPart(box(1.7, 0.2, 0.2), gold, [0, 3.45, 0]),
      ...[-0.78, 0, 0.78].flatMap((x) => [
        bossPart(cyl(0.1, 0.12, 1, 5), gold, [x, 3.95 - (x ? 0 : -0.15), 0]),
        bossGlow(cone(0.2, 0.8, 4), c, [x, x ? 4.8 : 5.05, 0]),
      ]),
    ]);
    R.fist = R.joint(R.body, -1.65, 1.75, 0.05, [
      bossPart(cyl(0.36, 0.3, 1.1, 7), flesh, [0, -0.6, 0]),
      bossPart(cyl(0.3, 0.46, 0.95, 7), plate, [0, -1.45, 0]),
      bossPart(ico(0.38), flesh, [0, -2, 0]),
      ...bossRound(5, (a) =>
        bossPart(
          new T.TorusGeometry(0.42, 0.07, 4, 7),
          0x6b5a4a,
          [0, -1.2 - a * 0.09, 0],
          [PI / 2 + 0.2 * sin(a), 0, 0],
        ),
      ),
      bossPart(cyl(0.08, 0.08, 1.3, 5), 0x6b5a4a, [0, -2.75, 0.1]),
      bossPart(box(0.9, 0.12, 0.12), 0x6b5a4a, [0, -2.4, 0.1]),
      ...[-1, 1].map((s) => bossPart(cone(0.14, 0.8, 4), 0x6b5a4a, [s * 0.38, -3.15, 0.1], [0, 0, s * 0.75])),
    ]);
  },
  pose(e, R, q) {
    const s = sin(e.ph * 0.5),
      w = e.st == 'wind',
      up = e.beat > 0.14,
      hit = e.follow > 0 || (e.beat > 0 && !up),
      mv = w || e.follow > 0 ? e.mv : '',
      thrust = mv == 'thrust',
      call = mv == 'pools' || mv == 'flood' || mv == 'roar' || mv == 'orbs',
      st = e.moving ? sin(e.ph * 0.6) : 0;
    R.legs[0].rotation.x = e.jump ? 0.5 : st * 0.5;
    R.legs[1].rotation.x = e.jump ? 0.9 : -st * 0.5;
    /* a is the arm, b the trident's tilt against the world: 0 upright, PI/2 pointing ahead */
    const a = thrust ? (up ? 0.5 : -1.45) : up ? -2.6 : hit ? -1.2 : call ? -2.3 : -0.8 + s * 0.05,
      b = thrust ? PI / 2 : up ? 0.3 - (mv == 'leap' ? -2.2 : 0) : hit ? (mv == 'leap' ? 2.6 : 1.65) : 0;
    const k = hit ? 0.5 : q * 0.8;
    bossTurnTo(R.arm, k, a, 0, 0.16);
    bossTurnTo(R.fork, k, b - a, 0, call ? 0 : -0.1);
    bossTurnTo(R.body, q, up ? -0.18 : hit ? 0.38 : s * 0.025, thrust ? (up ? 0.5 : -0.68) : hit ? -0.3 : 0, st * 0.04);
    bossTurnTo(R.head, q, call ? -0.3 : up ? 0.15 : 0, s * 0.12);
    bossTurnTo(R.fist, q, call ? -2.2 : -0.2 - st * 0.35 + s * 0.06, 0, -0.18);
    bossTurnTo(R.cape, q * 0.6, e.jump ? 1.1 : e.moving ? 0.42 : 0.1 + s * 0.05);
    if (e.phase > 1 && random() < 0.4)
      puff(e.x + rnd(-1.5, 1.5), rnd(0.5, 7), e.z + rnd(-1.5, 1.5), 0x6fe6ef, 1, 0.8, 0.4, 0.8, -1.5);
  },
  moves: {
    /* a long straight thrust; later phases thrust again */
    thrust: {
      near: 0,
      w: 3,
      time: 1.3,
      rest: 1.3,
      more: 1,
      run(e) {
        const n = 1 + e.phase;
        e.t = e.wt = (1.25 + (n - 1) * 0.95) * bossPace();
        for (let k = 0; k < n; k++)
          bossLater(e, k * 0.95 + 0.01, () => {
            e.a = bossAim(e);
            for (let i = 0; i < 5; i++) {
              const p = bossAhead(e, 3.2 + i * 2.8);
              bossBlast(e, p.x, p.z, 1.9, k ? 0.92 : 1.2, { swing: !i, n: 7, c: 0x9ff4ff });
            }
          });
      },
    },
    crush: {
      far: 5,
      w: 3,
      time: 1.3,
      rest: 1.4,
      run(e) {
        const p = bossAhead(e, e.r + 1.4);
        bossBlast(e, p.x, p.z, 5.4, 1.25, { swing: 1, d: 1.2, n: 44, c: 0xe05bd0 });
      },
    },
    orbs: {
      w: 2,
      time: 1.7,
      rest: 1.1,
      run(e) {
        bossBlast(e, e.x, e.z, 3.6, 0.85, { d: 0.6, c: 0xe05bd0 });
        const o = random();
        for (let k = 0; k < 1 + Math.min(1, e.phase); k++)
          bossLater(e, 0.85 + k * 0.7, () => {
            const n = 14;
            for (let i = 0; i < n; i++) {
              const a = ((i + o + k * 0.5) / n) * PI * 2;
              bossOrb(e, e.x + sin(a) * 2, e.z + cos(a) * 2, a, 7.5, 0xe05bd0, 0.65);
            }
            beep(300, 120, 0.4, 'triangle', 0.2);
          });
      },
    },
    /* phase two: leap with a wave after it, and whirlpools */
    leap: {
      phase: 1,
      w: 3,
      time: 1.5,
      rest: 1.6,
      run(e) {
        bossLeap(e, P.x, P.z, 4.8, 1.4, {
          swing: 1,
          d: 1.2,
          c: 0x6fe6ef,
          then() {
            bossShake(0.45);
            bossBand(e, e.x, e.z, 5.2, 9.5, 1.05, { d: 0.8, c: 0x6fe6ef });
          },
        });
      },
    },
    pools: {
      phase: 1,
      w: 2,
      time: 2,
      rest: 1.2,
      run(e) {
        for (let i = 0; i < 4; i++)
          bossLater(e, i * 0.4 + 0.01, () => {
            const x = P.x,
              z = P.z;
            bossBlast(e, x, z, 2.9, 1.15, {
              d: 0.9,
              c: 0x6fe6ef,
              n: 26,
              then() {
                bossSpike(x, z, 8, 1.7, 0x6fe6ef, 1, 0.6);
                beep(120, 300, 0.3, 'sine', 0.18);
              },
            });
          });
      },
    },
    /* phase three: the sea covers the floor; only the lit bubbles stay dry */
    flood: {
      phase: 2,
      w: 1.4,
      first: 1,
      time: 2.7,
      rest: 2,
      run(e) {
        const wait = 2.6,
          dry = [],
          a0 = random() * 7;
        for (let i = 0; i < 3; i++) {
          const a = a0 + i * 2.1;
          let x = i ? sin(a) * 13 : P.x + sin(a) * 6,
            z = i ? cos(a) * 13 : P.z + cos(a) * 6;
          const l = hypot(x, z);
          if (l > 19) {
            x *= 19 / l;
            z *= 19 / l;
          }
          dry.push({ x, z });
        }
        bossFlood(e, dry, 3.2, wait);
      },
    },
  },
};
/* everything outside the dry circles is struck */
const bossFlood = (e, dry, r, wait) => {
  const life = wait * bossPace();
  const sea = new T.Mesh(
    new T.CircleGeometry(24.5, 48),
    glow(0xff4a3d, { transparent: true, opacity: 0.2, depthWrite: false }),
  );
  sea.rotation.x = -PI / 2;
  sea.position.y = 0.16;
  sea.userData.dry = { dry, r };
  bossFx(sea, life, (k) => {
    sea.material.opacity = 0.14 + 0.3 * (1 - k);
  });
  for (const d of dry) {
    const b = new T.Mesh(ico(r, 2), glow(0x9ff4ff, { transparent: true, opacity: 0.3, depthWrite: false }));
    b.position.set(d.x, 0, d.z);
    bossFx(b, life + 0.5, (k) => b.scale.setScalar(Math.min(1, (1 - k) * 7)));
    const f = new T.Mesh(
      new T.CircleGeometry(r, 36),
      glow(0x2fd6c8, { depthWrite: false, transparent: true, opacity: 0.85 }),
    );
    f.rotation.x = -PI / 2;
    f.position.set(d.x, 0.27, d.z);
    bossFx(f, life, () => {});
  }
  beep(50, 180, wait, 'sine', 0.25);
  bossLater(e, wait, () => {
    const w = new T.Mesh(cyl(24, 24, 2.4, 40), glow(0x2b9fb0, { transparent: true, opacity: 0.55, depthWrite: false }));
    fx(w, 0.8, (k) => {
      w.position.y = -1.3 + sin(k * PI) * 1.6;
    });
    bossShake(0.5);
    beep(140, 30, 0.8, 'sawtooth', 0.3);
    if (!dry.some((d) => hypot(P.x - d.x, P.z - d.z) < r + 0.3)) hurt(e.dmg * 1.6);
  });
};

const BOSS_BOOK = { 10: bossWarden, 20: bossJudge, 30: bossWidow, 40: bossChoir, 50: bossKing };
const bossHere = () => BOSS_BOOK[flLook(S.floor)] || bossWarden;
KIND.boss = {
  n: 'Warden',
  boss: 1,
  range: 4,
  wind: 1,
  get hp() {
    return bossHere().hp;
  },
  get dmg() {
    return bossHere().dmg;
  },
  get sp() {
    return bossHere().sp;
  },
  get r() {
    return bossHere().r;
  },
  make(g, c) {
    const B = bossHere();
    B.make(g, c);
    g.userData.boss = B;
  },
};
