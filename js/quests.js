'use strict';
/* ---------- things to do besides killing ----------
   On the island: crates on the shore, three beacons, and Barnacle Jack.
   In the tower: floors that end in 3, 5, 7 and 8 ask for something else. */
const touchy = () => document.body.classList.contains('touch');

/* ----- island ----- */
const CRATES = [
    [-45, 89.4],
    [36.4, 88.6],
    [60, 70],
  ].map(([x, z]) => ({ x, z })),
  BEACONS = [
    [-48, 30],
    [45, 22.7],
    [-30, -8],
  ].map(([x, z]) => ({ x, z })),
  LAIR = { x: 42.2, z: -14.7 };
const bits = (n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
const questGlow = new T.MeshBasicMaterial({ color: 0xffe0a6 });
const crateSet = CRATES.map((c) => {
  const g = new T.Group(),
    y = ground(c.x, c.z);
  g.position.set(c.x, y, c.z);
  g.rotation.set(0.12, c.x, 0.08);
  mesh(box(1.15, 0.8, 0.85), 0x9a6a40, 0, 0.36, 0, g);
  for (const x of [-0.42, 0.42]) mesh(box(0.12, 0.86, 0.92), 0x4d3223, x, 0.36, 0, g);
  const lid = mesh(box(1.2, 0.12, 0.9), 0x7d5230, 0, 0.82, 0, g),
    l = mesh(box(0.2, 0.2, 0.1), questGlow, 0, 0.55, 0.45, g);
  island.add(g);
  solid(c.x, c.z, 0.7);
  return { g, lid, l };
});
const flameM = glow(0xffb25e),
  emberM = M(0x3a3038);
const beaconSet = BEACONS.map((c) => {
  const g = new T.Group();
  g.position.set(c.x, ground(c.x, c.z), c.z);
  mesh(cyl(1, 1.35, 0.7, 8), 0x857b86, 0, 0.25, 0, g);
  mesh(cyl(0.55, 0.8, 2.3, 7), 0x9a8d92, 0, 1.6, 0, g);
  mesh(cyl(1, 0.6, 0.5, 8), 0x6b5f6e, 0, 2.95, 0, g);
  const coal = mesh(ico(0.55), emberM, 0, 3.2, 0, g);
  coal.scale.y = 0.5;
  const f = new T.Group();
  f.position.y = 3.3;
  for (const [r, h, x, z] of [
    [0.5, 1.7, 0, 0],
    [0.3, 1.1, 0.32, 0.1],
    [0.28, 1, -0.28, -0.12],
  ]) {
    const m = mesh(cone(r, h, 6), flameM, x, h / 2, z, f);
    m.castShadow = false;
  }
  g.add(f);
  island.add(g);
  solid(c.x, c.z, 1.2);
  return { g, f };
});
const questLook = () => {
  crateSet.forEach((c, i) => {
    const o = (S.qc >> i) & 1;
    c.lid.rotation.x = o ? -1.2 : 0;
    c.lid.position.set(0, o ? 1.05 : 0.82, o ? -0.5 : 0);
    c.l.visible = !o && S.sys;
  });
  beaconSet.forEach((b, i) => (b.f.visible = !!((S.qb >> i) & 1)));
};
/* a share of the level he is on, so a reward is never stale */
const questXp = (k) => addXp(round(need(S.lvl) * k));
const questUse = () => {
  if (!S.sys) return null;
  for (let i = 0; i < 3; i++) {
    if (!((S.qc >> i) & 1) && near(P, CRATES[i].x, CRATES[i].z) < 2.4)
      return [
        'Open the crate',
        () => {
          S.qc |= 1 << i;
          questLook();
          const c = CRATES[i];
          puff(c.x, ground(c.x, c.z) + 1, c.z, 0xffe0a6, 14, 3, 0.3, 0.7, 1);
          beep(300, 520, 0.2, 'square', 0.12);
          lootDrop(
            gearMake(
              [pickOf(['str', 'mag']), pickOf(['leech', 'well']), pickOf(['keen', 'burn'])][bits(S.qc) - 1],
              i == 2 ? 1 : 0,
              Math.max(3, S.lvl),
            ),
            c.x,
            c.z + (c.z > 80 ? -1.9 : 1.9),
          );
          questXp(0.3);
          if (bits(S.qc) == 3) toast('Salvaged', 'Everything the sea gave back is yours');
        },
      ];
    if (!((S.qb >> i) & 1) && near(P, BEACONS[i].x, BEACONS[i].z) < 3)
      return [
        'Light the beacon',
        () => {
          S.qb |= 1 << i;
          questLook();
          const c = BEACONS[i],
            y = ground(c.x, c.z);
          fxPillar(c.x, c.z, 0xffb25e, 1.4, 12, 1.4);
          ring(c.x, c.z, 7, 0xffb25e, 1);
          fxShards(c.x, y + 3.4, c.z, [0xffb25e, 0xffe2a0], 26, { v: 5, up: 7, l: 1, s: 0.1 });
          chord([262, 392, 523]);
          const n = bits(S.qb);
          questXp(0.55);
          if (n == 3) toast('Three fires', 'The whole island can see you now');
          else say(`The fire takes. ${3 - n == 1 ? 'One beacon' : 'Two beacons'} left. Something saw the light.`);
          const l = mobLevel(c.z);
          for (let q = 0; q < 3; q++) {
            const a = random() * 7,
              x = c.x + sin(a) * 10,
              z = c.z + cos(a) * 10;
            if (canStand(x, z) && physDepth(x, z, 1) <= 0)
              spawn(l < 4 ? 'gloop' : pickOf(['boar', 'crab', 'wisp']), x, z, l).st = 'chase';
          }
        },
      ];
  }
  return null;
};
const jackHere = () => mobs.find((e) => e.mini);
const questStep = () => {
  if (S.mode != 'island' || !S.sys) return;
  if (!S.ql && S.lvl >= 6 && !jackHere() && near(P, LAIR.x, LAIR.z) < 34) {
    const e = spawn('crab', LAIR.x, LAIR.z, 8, { n: 'Barnacle Jack', s: 2.3, hp: 5.5 });
    e.mini = true;
  }
};
const questKill = (e) => {
  if (!e.mini) return;
  S.ql = true;
  fxPillar(e.x, e.z, 0xffc25e, 2, 10, 1.2);
  toast('Barnacle Jack is dead', 'He kept your captain’s compass');
  lootDrop(gearRelic('compass', S.lvl), e.x, e.z);
  questXp(0.9);
};
/* the next errand worth his level, with a place to walk to */
const questGoal = () => {
  const open = (l, n) => l.filter((c, i) => !((n >> i) & 1)).sort((a, b) => near(P, a.x, a.z) - near(P, b.x, b.z))[0];
  if (bits(S.qc) < 3 && S.lvl < 5)
    return ['Search the crates on the shore', open(CRATES, S.qc), `${bits(S.qc)} of 3 opened`];
  if (bits(S.qb) < 3 && S.lvl >= 3) {
    const c = open(
      BEACONS.filter((b, i) => !((S.qb >> i) & 1) && mobLevel(b.z) <= S.lvl + 1),
      0,
    );
    if (c) return ['Light the old beacons', c, `${bits(S.qb)} of 3 burning`];
  }
  if (!S.ql && S.lvl >= 7) return ['Hunt Barnacle Jack', LAIR, 'He dens under the east cliff'];
  return null;
};

/* ----- tower: floors with another task ----- */
const flLook = (n) => (n <= 50 ? n : ((n - 1) % 40) + 1); /* past the King the stair repeats its halls, never his */
KIND.seal = {
  n: 'Cursed seal',
  still: 1,
  hp: 1.3,
  sp: 0,
  dmg: 0,
  r: 0.85,
  range: -99,
  wind: 9,
  bar: 3.4,
  make(g) {
    const m = M(0x4a3560),
      c = glow(0xe05bd0);
    mesh(cyl(0.9, 1.15, 0.4, 6), m, 0, 0.2, 0, g);
    const s = mesh(new T.OctahedronGeometry(0.8, 0), c, 0, 1.7, 0, g);
    s.scale.y = 1.5;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.09,
        b = mesh(cone(0.16, 1.9, 4), m, sin(a) * 0.95, 1, cos(a) * 0.95, g);
      b.rotation.set(-cos(a) * 0.25, 0, sin(a) * 0.25);
    }
  },
};
KIND.thief = {
  n: 'Magpie',
  thief: 1,
  flee: 1,
  hp: 1.5,
  sp: 6.1,
  dmg: 0,
  r: 0.6,
  range: -99,
  wind: 9,
  make(g) {
    mesh(ico(0.5, 1), 0x1d2a3a, 0, 0.85, 0, g).scale.set(0.85, 0.9, 1.2);
    mesh(ico(0.3, 1), 0x1d2a3a, 0, 1.45, 0.35, g);
    const b = mesh(cone(0.1, 0.4, 5), 0xffc25e, 0, 1.42, 0.75, g);
    b.rotation.x = PI / 2;
    mesh(ico(0.42, 1), 0xc98d4e, 0, 1.2, -0.5, g);
    mesh(box(0.12, 0.12, 0.5), 0xfff1d6, 0, 0.75, -0.75, g);
    for (const x of [-0.18, 0.18]) mesh(cyl(0.05, 0.05, 0.5, 5), 0xffc25e, x, 0.25, 0, g);
    for (const x of [-0.45, 0.45]) {
      const w = mesh(box(0.08, 0.6, 0.8), 0xe8f1f4, x, 0.95, -0.05, g);
      w.rotation.z = x * 0.5;
    }
    for (const x of [-0.12, 0.12]) mesh(ico(0.05), glow(0xffffff), x, 1.52, 0.6, g);
  },
};
const restSet = new T.Group();
tower.add(restSet);
restSet.visible = false;
const BLESS = {
  might: ['Might', 'Everything you do hits 15% harder', 0xff8a4d, -6.5, -3],
  iron: ['Iron', 'You take 15% less damage', 0xbfd3df, 0, -7],
  tide: ['Tide', 'Mana returns 60% faster', 0x5fd0ff, 6.5, -3],
};
{
  for (const k in BLESS) {
    const [, , c, x, z] = BLESS[k],
      g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = atan2(-x, -z);
    mesh(box(1.5, 2.6, 0.6), 0x7c7280, 0, 1.3, 0, g);
    mesh(cone(1, 0.8, 4), 0x6b5f6e, 0, 2.95, 0, g).rotation.y = PI / 4;
    const s = mesh(new T.OctahedronGeometry(0.36, 0), glow(c), 0, 1.7, 0.42, g);
    s.castShadow = false;
    restSet.add(g);
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26,
      l = mesh(cyl(0.13, 0.13, 1.4, 6), 0x5a3a24, sin(a) * 0.35, 0.2, cos(a) * 0.35 + 1, restSet);
    l.rotation.set(1.35 * cos(a), 0, -1.35 * sin(a));
  }
  for (const [r, h, x] of [
    [0.45, 1.5, 0],
    [0.28, 1, 0.3],
    [0.26, 0.9, -0.28],
  ])
    mesh(cone(r, h, 6), flameM, x, h / 2 + 0.2, 1, restSet).castShadow = false;
  for (const x of [-2.4, 2.4]) {
    const l = mesh(cyl(0.32, 0.32, 2.2, 8), 0x6b4a3a, x, 0.32, 2.2, restSet);
    l.rotation.set(PI / 2, 0, x * 0.2);
  }
}
let floorJob = null;
const jobAt = (n) => (n == 50 ? null : { 3: 'hold', 5: 'rest', 7: 'thief', 8: 'seals' }[n % 10] || null);
const JOB_TEXT = {
  hold: 'Hold out until the bell',
  rest: 'A place to rest. Choose one blessing',
  thief: 'Catch the Magpie before it flies',
  seals: 'Break the three seals',
};
/* returns true when it has filled the floor itself */
const jobStart = (n, l, pool) => {
  const k = jobAt(n);
  restSet.visible = k == 'rest';
  floorJob = k ? { k, t: 0, next: 4, done: false } : null;
  if (!k) return false;
  const J = floorJob,
    s = 1 + floor(Math.min(n, 50) / 10) * 0.06,
    at = (i, m, r = 13) => {
      const a = PI + (i - (m - 1) / 2) * 0.62;
      return [sin(a) * r, cos(a) * r];
    };
  J.add = () => {
    const a = random() * 7,
      e = spawn(pickOf(pool), sin(a) * 19, cos(a) * 19, l, { s });
    e.st = 'chase';
    puff(e.x, 1, e.z, 0xe05bd0, 14, 3, 0.4, 0.7, 0);
    return e;
  };
  if (k == 'hold') {
    J.t = 34;
    for (let i = 0; i < 3; i++) spawn(pickOf(pool), ...at(i, 3), l, { s });
  }
  if (k == 'seals') {
    for (let i = 0; i < 3; i++) {
      const a = PI + (i - 1) * 1.5;
      spawn('seal', sin(a) * 14, cos(a) * 14, l);
    }
    for (let i = 0; i < 3; i++) spawn(pickOf(pool), ...at(i, 3, 9), l, { s });
  }
  if (k == 'thief') {
    J.t = 28;
    spawn('thief', 0, -11, l).st = 'chase';
    for (let i = 0; i < 3; i++) spawn(pickOf(pool), ...at(i, 3, 9), l, { s });
  }
  return true;
};
const jobEnd = () => {
  const J = floorJob;
  if (!J || J.done) return;
  J.done = true;
  later(0.5, floorClear);
};
const jobStep = (dt) => {
  const J = floorJob;
  if (!J || J.done || S.mode != 'tower' || P.dead) return;
  J.next -= dt;
  if (J.k == 'hold') {
    J.t -= dt;
    if (J.next <= 0 && J.t > 3) {
      J.next = 4.2;
      if (mobs.length < 5) J.add();
    }
    if (J.t <= 0) {
      chord([523, 392, 262], 1);
      for (const e of [...mobs]) {
        fxDie(e);
        removeMob(e);
      }
      jobEnd();
    }
  }
  if (J.k == 'seals') {
    const n = mobs.filter((e) => e.K.still).length;
    if (n && J.next <= 0) {
      J.next = 6;
      if (mobs.length - n < 3) J.add();
    }
    if (!mobs.length) jobEnd();
  }
  if (J.k == 'thief') {
    const m = mobs.find((e) => e.K.thief);
    if (m) {
      J.t -= dt;
      if (J.t <= 0) {
        puff(m.x, 1.2, m.z, 0xe8f1f4, 30, 5, 0.4, 0.8, -1);
        removeMob(m);
        beep(1400, 2200, 0.3, 'triangle', 0.16);
        say('The Magpie is gone, and so is its loot.');
      }
    }
    if (!mobs.length) jobEnd();
  }
};
const jobUse = () => {
  if (!floorJob || floorJob.k != 'rest' || floorJob.done) return null;
  for (const k in BLESS) {
    const [n, t, c, x, z] = BLESS[k];
    if (near(P, x, z) < 2.8)
      return [
        `Blessing of ${n}: ${t.toLowerCase()}`,
        () => {
          S.bless = k;
          S.hp = maxHp();
          S.mp = maxMp();
          ring(P.x, P.z, 5, c, 0.9);
          fxPillar(x, z, c, 1.2, 8, 1.1);
          chord([392, 523, 784], 0.8);
          toast('Blessing of ' + n, 'It lasts until the next warden falls');
          jobEnd();
        },
      ];
  }
  return null;
};
const jobGoal = () => {
  const J = floorJob;
  if (!J || J.done) return null;
  const at = `Floor ${S.floor}${S.floor > 50 ? '' : ' of 50'}, curse of ${curse()}`;
  if (J.k == 'hold') return [`Hold out for ${Math.ceil(J.t)} seconds`, null, at];
  if (J.k == 'rest') return ['Choose a blessing', { x: 0, z: -4.2 }, 'No one hunts you here'];
  if (J.k == 'seals') {
    const l = mobs.filter((e) => e.K.still).sort((a, b) => near(P, a.x, a.z) - near(P, b.x, b.z));
    return l.length ? [`Break the seals: ${l.length} left`, l[0], at] : ['Clear the floor', null, at];
  }
  const m = mobs.find((e) => e.K.thief);
  return m ? [`Catch the Magpie: ${Math.ceil(J.t)} seconds`, m, at] : ['Clear the floor', null, at];
};

/* ----- hints: each is said once in a life, when it is needed and nothing else is being said ----- */
const TIPS = [
  [
    () => mobs.some((e) => e.st == 'wind' && near(P, e.x, e.z) < 7),
    () => `When the ground turns red, a blow is coming. Dodge with ${touchy() ? 'the Dodge button' : 'Space'}.`,
  ],
  [
    () => S.sys && S.pts >= 3 && S.lvl > 1 && !mobs.some((e) => e.st != 'idle'),
    () => `You have points to spend. Open Status${touchy() ? '' : ' with C'}.`,
  ],
  [
    () => S.job && P.e <= -6 && S.mp > 20 && mobs.some((e) => e.st == 'chase' && near(P, e.x, e.z) < 9),
    () => `${touchy() ? 'Tap' : 'Press E for'} ${JOBS[S.job].e[0]}. Skills cost mana, the blue bar.`,
  ],
  [
    () => S.job2 && P.off.e <= 0 && P.e > 1 && mobs.some((e) => e.st == 'chase'),
    () => `Swap jobs mid-fight${touchy() ? '' : ' with Z'}: each keeps its own cooldowns.`,
  ],
  [
    () => S.sys && S.hp < maxHp() * 0.35 && !mobs.some((e) => e.st != 'idle'),
    () => 'Out of a fight, your health grows back by itself.',
  ],
];
let tipT = 0;
const tipStep = (dt) => {
  tipT -= dt;
  if (tipT > 0 || sayT > 0 || P.dead || P.rise > 0) return;
  tipT = 0.5;
  for (let i = 0; i < TIPS.length; i++)
    if (!((S.tips >> i) & 1) && TIPS[i][0]()) {
      S.tips |= 1 << i;
      say(TIPS[i][1](), 6);
      tipT = 9;
      return;
    }
};
