'use strict';
/* ---------- loot: what monsters drop and what he wears ----------
   Three places: a ring, a charm and a sword stone. An item is {s place, k kind, v strength, r rarity, l level}.
   stat.str and the rest are his own points plus what he wears; every formula reads those. */
const RARITY = [
  ['Worn', 0xd8e6e8, '#d8e6e8'],
  ['Fine', 0x63d8ff, '#7fe0ff'],
  ['Royal', 0xffc25e, '#ffce78'],
  ['Relic', 0xf07fe2, '#f7a4ec'],
];
const SLOTS = { ring: 'Ring', charm: 'Charm', stone: 'Sword stone' },
  BAG_MAX = 12;
const ringPower = (l, r) => round((2 + l * 0.3) * [1, 1.5, 2.1, 1.1][r]);
/* name, what it does, strength by rarity */
const GEAR = {
  str: ['ring', 'Might', (v) => `+${v} Strength`],
  agi: ['ring', 'Haste', (v) => `+${v} Agility`],
  mag: ['ring', 'Wisdom', (v) => `+${v} Magic`],
  def: ['ring', 'Stone', (v) => `+${v} Defense`],
  leech: ['charm', 'the Tide', (v) => `Each kill heals ${v}% of your health`, [2, 3, 5]],
  cool: ['charm', 'the Hourglass', (v) => `Skills recover ${v}% faster`, [8, 13, 20]],
  well: ['charm', 'the Well', (v) => `Mana returns ${v}% faster`, [20, 35, 55]],
  luck: ['charm', 'Fortune', (v) => `${v}% more experience`, [8, 14, 22]],
  feather: ['charm', 'the Feather', (v) => `Dodge recovers ${v}% faster`, [15, 25, 40]],
  burn: ['stone', 'Embers', (v) => `Sword hits burn for ${v}% extra`, [12, 20, 32]],
  chill: ['stone', 'Frost', (v) => `Sword hits slow and deal ${v}% more`, [6, 10, 16]],
  keen: ['stone', 'the Edge', (v) => `${v}% more critical hits`, [5, 8, 13]],
  heavy: ['stone', 'Weight', (v) => `Every third strike hits ${v}% harder`, [15, 25, 40]],
};
/* one of a kind: from the wardens, and from the thing that lives by the east cliff */
const RELICS = {
  compass: ['charm', "Captain's compass", (v) => `${v}% more experience, and better finds`, 18],
  all: ['ring', 'Rotwood ring', (v) => `+${v} to every stat`, 0],
  coal: ['stone', "Judge's coal", (v) => `Sword hits burn and deal ${v}% more`, 25],
  pearl: ['charm', "Widow's pearl", (v) => `Every ${v} seconds, one blow does nothing`, 12],
  choir: ['charm', 'Choir bone', (v) => `Skills recover ${v}% faster and cost a quarter less`, 25],
  king: ['ring', "King's signet", (v) => `+${v} to every stat, and wardens take 20% more`, 0],
};
const RELIC_AT = { 10: 'all', 20: 'coal', 30: 'pearl', 40: 'choir', 50: 'king' };
const gearName = (i) =>
  i.r == 3 ? RELICS[i.k][1] : `${RARITY[i.r][0]} ${SLOTS[i.s].toLowerCase()} of ${GEAR[i.k][1]}`;
const gearText = (i) => (i.r == 3 ? RELICS : GEAR)[i.k][2](i.v);
const gearMake = (k, r, l) => {
  const g = GEAR[k];
  return { s: g[0], k, r, l, v: g[3] ? g[3][r] : ringPower(l, r) };
};
const gearRelic = (k, l) => {
  const g = RELICS[k];
  return { s: g[0], k, r: 3, l, v: g[3] || ringPower(l, 3) };
};
/* an item from a save: rebuilt from its kind, rarity and level, so nothing else can be smuggled in */
const gearMend = (i) => {
  if (!i || typeof i != 'object') return null;
  const l = clamp(floor(+i.l) || 1, 1, 999);
  if (i.r == 3 && Object.keys(RELICS).includes(i.k)) return gearRelic(i.k, l);
  return Object.keys(GEAR).includes(i.k) && [0, 1, 2].includes(i.r) ? gearMake(i.k, i.r, l) : null;
};
const worn = (k) => {
  for (const s in S.gear) {
    const i = S.gear[s];
    if (i && i.k == k) return i.v;
  }
  return 0;
};
const wornAll = () => worn('all') + worn('king');
const stat = {
  get str() {
    return S.str + worn('str') + wornAll();
  },
  get agi() {
    return S.agi + worn('agi') + wornAll();
  },
  get mag() {
    return S.mag + worn('mag') + wornAll();
  },
  get def() {
    return S.def + worn('def') + wornAll();
  },
};

/* ---------- on the ground ---------- */
const drops = [],
  dropG = [
    fxKeep(ico(0.2, 1)),
    fxKeep(new T.TorusGeometry(0.2, 0.07, 6, 14)),
    fxKeep(new T.OctahedronGeometry(0.27, 0)),
  ],
  dropM = RARITY.map((r) => fxKeep(M(r[1], { emissive: new T.Color(r[1]).multiplyScalar(0.45) }))),
  dropBeamG = fxKeep(cyl(0.05, 0.16, 3.4, 6)),
  dropBeamM = RARITY.map((r) =>
    fxKeep(glow(r[1], { transparent: true, opacity: 0.34, depthWrite: false, blending: T.AdditiveBlending })),
  );
const lootDrop = (i, x, z) => {
  const g = new T.Group(),
    m = new T.Mesh(dropG[{ charm: 0, ring: 1, stone: 2 }[i.s]], dropM[i.r]),
    b = new T.Mesh(dropBeamG, dropBeamM[i.r]);
  b.position.y = 1.6;
  b.visible = i.r > 0;
  m.castShadow = true;
  g.add(m, b);
  g.position.set(x, ground(x, z), z);
  scene.add(g);
  drops.push({ g, m, x, z, i, t: 0, where: S.mode + S.floor });
  ring(x, z, 1.4, RARITY[i.r][1], 0.5);
  beep(880 + i.r * 220, 1320 + i.r * 220, 0.18, 'triangle', 0.14);
};
const lootGrab = (d) => {
  drops.splice(drops.indexOf(d), 1);
  scene.remove(d.g);
  lootTake(d.i);
};
const lootStep = (dt) => {
  for (let n = drops.length; n--;) {
    const d = drops[n];
    d.t += dt;
    if (d.where != S.mode + S.floor) {
      lootGrab(d);
      continue;
    } /* nothing is left behind on a floor */
    const y = ground(d.x, d.z);
    d.m.position.y = 0.55 + sin(d.t * 3) * 0.1 + Math.max(0, 0.4 - d.t) * 3;
    d.m.rotation.set(0.5, d.t * 2.2, 0);
    d.g.position.y = y;
    if (d.t > 0.45 && !P.dead && hypot(P.x - d.x, P.z - d.z) < 1.5) lootGrab(d);
  }
  lootPearl -= dt;
};
let lootDry = 0,
  lootPearl = 0,
  lootNew = 0;
/* roughly one kill in ten, and never more than sixteen without */
const lootRoll = (l, best = 0) => {
  const q = random() - (worn('compass') ? 0.06 : 0) - (S.hard ? 0.05 : 0) - best * 0.3,
    r = q < 0.05 ? 2 : q < 0.3 ? 1 : 0;
  return gearMake(pickOf(Object.keys(GEAR)), r, l);
};
const lootKill = (e) => {
  if (!S.sys && S.kills < 2) return;
  if (e.boss) {
    const at = S.floor > 50 ? flLook(S.floor) : S.floor,
      k = RELIC_AT[at];
    lootDrop(k ? gearRelic(k, e.lvl) : lootRoll(e.lvl, 1), clamp(e.x, -15, 15), clamp(e.z, -15, 15));
    lootDry = 0;
    return;
  }
  if (e.K.still) return;
  lootDry++;
  if (e.K.thief) {
    lootDrop(lootRoll(e.lvl, 1), e.x + 0.7, e.z);
    lootDrop(lootRoll(e.lvl, 1), e.x - 0.7, e.z);
    return;
  }
  if (random() < (S.hard ? 0.13 : 0.095) || lootDry > 15) {
    lootDry = 0;
    lootDrop(lootRoll(e.lvl), e.x, e.z);
  }
};
const lootTake = (i) => {
  const old = S.gear[i.s],
    line = `${gearName(i)}: ${gearText(i).replace(/^[A-Z]/, (c) => c.toLowerCase())}.`;
  if (!old) {
    S.gear[i.s] = i;
    lootFit();
    if (i.r > 1) toast(gearName(i), gearText(i));
    else say(line + ' You put it on.', 5);
  } else {
    if (S.bag.length >= BAG_MAX)
      lootBreak(
        S.bag.reduce((a, b) => (b.r < a.r || (b.r == a.r && b.l < a.l) ? b : a)),
        true,
      );
    S.bag.push(i);
    lootNew++;
    if (i.r > 1) toast(gearName(i), gearText(i));
    else say(line + (document.body.classList.contains('touch') ? ' Compare it in Gear.' : ' Press I to compare.'), 5);
  }
  chord(i.r > 1 ? [523, 659, 784, 1046] : [523, 784], 0.35);
  buildActs();
  save();
};
/* health and mana follow their maximum up, never past it */
const lootFit = (h = 0, m = 0) => {
  S.hp = clamp(S.hp + Math.max(0, maxHp() - h) * (h > 0), 1, maxHp());
  S.mp = Math.min(S.mp, maxMp());
};
const lootWear = (i) => {
  const h = maxHp(),
    old = S.gear[i.s],
    n = S.bag.indexOf(i);
  if (n < 0) return;
  S.bag.splice(n, 1);
  if (old) S.bag.push(old);
  S.gear[i.s] = i;
  lootFit(h);
  beep(520, 1040, 0.16, 'triangle', 0.2);
  save();
};
const lootWorth = (i) => round(mobXp(Math.min(i.l, S.lvl)) * [0.4, 0.9, 2, 4][i.r]);
const lootBreak = (i, quiet) => {
  const n = S.bag.indexOf(i);
  if (n < 0) return;
  S.bag.splice(n, 1);
  if (!quiet) beep(700, 180, 0.2, 'square', 0.1);
  addXp(lootWorth(i));
  save();
};

/* ---------- in the fight ---------- */
const lootMul = (e, o) => {
  let k = e.boss && worn('king') ? 1.2 : 1;
  if (S.bless == 'might') k *= 1.15;
  if (o.edge) {
    k *= 1 + (worn('chill') + worn('coal')) / 100;
    if (o.edge > 1) k *= 1 + worn('heavy') / 100;
  }
  return k;
};
/* stones that burn or slow ride on the hit itself */
const lootEdge = (o) => {
  const b = worn('burn') + (worn('coal') ? 18 : 0);
  return b || worn('chill')
    ? {
        ...o,
        burn: Math.max(o.burn || 0, (swordDmg() * b) / 600),
        slow: Math.max(o.slow || 0, worn('chill') ? 1.5 : 0),
      }
    : o;
};
const lootGuard = (d) => {
  if (worn('pearl') && lootPearl <= 0) {
    lootPearl = worn('pearl');
    fxShards(P.x, P.y + 1.1, P.z, [0xf6e9ff, 0xe57b86], 14, { v: 5, up: 4, l: 0.6, s: 0.1 });
    ring(P.x, P.z, 2.2, 0xf6e9ff, 0.5);
    beep(1300, 900, 0.2, 'sine', 0.2);
    return 0;
  }
  return S.bless == 'iron' ? d * 0.85 : d;
};
const lootQuick = () => 1 + (worn('cool') + worn('choir')) / 100;

/* ---------- the window ---------- */
const GEAR_ICON = {
  ring: '<circle cx="50" cy="60" r="30" fill="none" stroke="currentColor" stroke-width="12"/><path fill="currentColor" d="M50 4l16 15-16 17-16-17z"/>',
  charm:
    '<path fill="none" stroke="currentColor" stroke-width="7" d="M18 6c4 26 16 34 32 38 16-4 28-12 32-38"/><circle cx="50" cy="66" r="24" fill="currentColor"/>',
  stone:
    '<path fill="currentColor" d="M50 6l34 28-34 60-34-60z"/><path fill="#02171d" opacity=".35" d="M50 6v88l34-60z"/>',
};
const gearRow = (i, s, on) =>
  `<div class="item" style="--r:${i ? RARITY[i.r][2] : '#6f9296'}"><svg viewBox="0 0 100 100" aria-hidden="true">${GEAR_ICON[s]}</svg><div><b>${i ? gearName(i) : 'No ' + SLOTS[s].toLowerCase()}</b><span>${i ? gearText(i) : 'Monsters sometimes drop one'}</span></div>${on}</div>`;
const gear = () => {
  if (!run || P.dead) return;
  if (!S.sys) return say('You own nothing but wet clothes.');
  open('gear');
  lootNew = 0;
  gearDraw();
};
const gearDraw = (at) => {
  const w = $('gear').firstElementChild,
    bag = [...S.bag].sort((a, b) => b.r - a.r || b.l - a.l);
  w.innerHTML = `<h2>Gear</h2><div class="worn">${Object.keys(SLOTS)
    .map((s) => gearRow(S.gear[s], s, ''))
    .join(
      '',
    )}</div><h3>In your bag <small>${S.bag.length} of ${BAG_MAX}</small></h3><div class="bag">${bag.map((i, n) => gearRow(i, i.s, `<div class="do"><button data-n="${n}" class="wear">Wear</button><button data-n="${n}" class="quiet break" aria-label="Break ${gearName(i)} for ${lootWorth(i)} experience">Break, ${lootWorth(i)} xp</button></div>`)).join('') || '<p>Empty. Anything you find beyond what you wear lands here.</p>'}</div><div class="row"><button class="back">Close</button>${bag.filter((i) => i.r == 0).length > 1 ? '<button class="quiet worst">Break everything worn out</button>' : ''}</div>`;
  w.querySelectorAll('.wear').forEach(
    (b) =>
      (b.onclick = () => {
        lootWear(bag[b.dataset.n]);
        gearDraw(+b.dataset.n);
      }),
  );
  w.querySelectorAll('.break').forEach(
    (b) =>
      (b.onclick = () => {
        lootBreak(bag[b.dataset.n]);
        if (modal == 'gear') gearDraw(+b.dataset.n);
      }),
  );
  const q = w.querySelector('.worst');
  if (q)
    q.onclick = () => {
      for (const i of bag) if (i.r == 0) lootBreak(i, true);
      beep(700, 180, 0.2, 'square', 0.1);
      gearDraw();
    };
  w.querySelector('.back').onclick = close;
  const l = w.querySelectorAll('.wear');
  (at === undefined || !l.length ? w.querySelector('.back') : l[Math.min(at, l.length - 1)]).focus({
    preventScroll: at === undefined,
  });
};
