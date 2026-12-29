'use strict';
const $ = (i) => document.getElementById(i),
  T = self.THREE;
if (!T) {
  $('go').textContent = 'The 3D library did not load. Reload to try again';
  throw Error('three.js missing');
}
const { sin, cos, PI, hypot, atan2, random, floor, round, abs, sqrt } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, v) => {
    v = clamp((v - a) / (b - a), 0, 1);
    return v * v * (3 - 2 * v);
  };
const rnd = (a, b) => a + random() * (b - a),
  pickOf = (a) => a[floor(random() * a.length)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
if (matchMedia('(pointer:coarse)').matches) {
  document.body.classList.add('touch');
  $('how').textContent =
    'Left stick moves. Drag the right side to look around. The buttons strike, dodge, jump and cast.';
}

/* ---------- story and rules data ---------- */
const JOBS = {
  flame: {
    n: 'Flame',
    c: 0xff6a2b,
    css: '#ff8a4d',
    b: '#a5310f',
    t: 'Heavy damage that keeps burning.',
    e: ['Fireball', 'Explodes and sets monsters alight', 14, 3],
    r: ['Meteor', 'Falls on the nearest monster', 34, 11],
    p: ['Embers', 'Burning monsters burst when they die'],
    k1: ['Wall of fire', 'Burns whatever crosses it', 24, 10],
    k2: ['Burning blade', 'Your sword burns and hits harder', 26, 20],
    k3: ['Firestorm', 'Nine meteors fall around you', 60, 42],
  },
  frost: {
    n: 'Frost',
    c: 0x7fdcff,
    css: '#8fe0ff',
    b: '#1c6590',
    t: 'Slow them, then stop them.',
    e: ['Ice shards', 'Three shards that slow', 12, 2.6],
    r: ['Deep freeze', 'Freezes everything near you', 32, 12],
    p: ['Brittle', 'Slowed and frozen monsters take 20% more'],
    k1: ['Frost armour', 'Ice takes the blows for you', 24, 18],
    k2: ['Ice lance', 'Pierces and freezes a whole line', 28, 9],
    k3: ['Blizzard', 'A storm follows you, then freezes all', 60, 42],
  },
  storm: {
    n: 'Storm',
    c: 0xffe45c,
    css: '#ffe45c',
    b: '#6a5a10',
    t: 'Speed and leaping lightning.',
    e: ['Chain lightning', 'Jumps between four monsters', 14, 2.8],
    r: ['Thunder dash', 'Dash through, striking all', 26, 7],
    p: ['Static', 'Every fifth sword hit calls lightning'],
    k1: ['Ball lightning', 'Hunts and shocks for you', 24, 10],
    k2: ['Overcharge', 'Move, strike and recover faster', 26, 20],
    k3: ['Skybreak', 'The sky strikes everyone, four times', 60, 42],
  },
  shadow: {
    n: 'Shadow',
    c: 0xb07bff,
    css: '#c39bff',
    b: '#46278a',
    t: 'Strike from where they are not looking.',
    e: ['Shadow step', 'Appear behind and strike hard', 14, 3.4],
    r: ['Veil', 'Vanish. Your next strike is tripled', 28, 13],
    p: ['Reaper', 'Each kill heals you'],
    k1: ['Shadow blades', 'Five blades that find their mark', 22, 8],
    k2: ['Dark grasp', 'Drags monsters together and holds them', 28, 15],
    k3: ['Thousand cuts', 'You are everywhere at once', 60, 42],
  },
  nature: {
    n: 'Nature',
    c: 0x79e07a,
    css: '#8dea8e',
    b: '#236b3a',
    t: 'Outlast them, with company.',
    e: ['Thorn bloom', 'Heals you and hurts those near', 16, 4.5],
    r: ['Spirit wolf', 'A wolf fights beside you', 34, 18],
    p: ['Deep roots', 'Your health always grows back'],
    k1: ['Vine snare', 'Roots monsters to the ground', 24, 11],
    k2: ['Stone bark', 'Half damage, and it bites back', 26, 20],
    k3: ['Wild hunt', 'Heals you as spirit beasts charge', 60, 42],
  },
  /* hidden: only for those who reach level 10 with nothing but the sword */
  grave: {
    hidden: 1,
    n: 'Gravecaller',
    c: 0xc8f06a,
    css: '#d8f78a',
    b: '#3c4a14',
    t: 'What you kill gets up and fights for you.',
    e: ['Soul reap', 'A great sweep that heals you', 14, 3],
    r: ['Raise the dead', 'Three spirits fight beside you', 32, 14],
    p: ['Harvest', 'Each kill leaves a spirit on your side'],
    k1: ['Bone cage', 'Locks monsters in and crushes them', 26, 10],
    k2: ['Death mark', 'Marked monsters take 40% more', 26, 16],
    k3: ['Drowned army', 'Eight spirits rise at once', 62, 42],
  },
  time: {
    hidden: 1,
    n: 'Timekeeper',
    c: 0xffa6c9,
    css: '#ffb9d5',
    b: '#7a2f52',
    t: 'Stop the fight. Take a mistake back.',
    e: ['Second hand', 'A blade that flies out and returns', 14, 2.8],
    r: ['Time stop', 'Everything near you stands still', 34, 14],
    p: ['Borrowed time', 'Once a minute, a killing blow is undone'],
    k1: ['Wither', 'Years pass for whatever stands here', 26, 10],
    k2: ['Rewind', 'Heals you and readies your other skills', 30, 26],
    k3: ['The last hour', 'Time stops while eight cuts land', 62, 42],
  },
  star: {
    hidden: 1,
    n: 'Starborn',
    c: 0x8f9bff,
    css: '#b7c1ff',
    b: '#25307e',
    t: 'Pull them in. Bring the sky down.',
    e: ['Star shards', 'Three stars that seek and burst', 14, 2.8],
    r: ['Comet', 'A star falls on your target', 34, 9],
    p: ['Gravity', 'Monsters close to you take 15% more'],
    k1: ['Black hole', 'Drags monsters in, then bursts', 28, 12],
    k2: ['Star ring', 'Six stars circle you and strike', 28, 20],
    k3: ['Supernova', 'One blast that ends most fights', 64, 44],
  },
};
const COMMON = Object.keys(JOBS).filter((k) => !JOBS[k].hidden),
  HIDDEN = Object.keys(JOBS).filter((k) => JOBS[k].hidden);
const ART = {
  flame:
    '<path fill="#ff8a4d" d="M50 8c4 20 26 28 26 52a26 26 0 0 1-52 0c0-14 9-20 13-32 3 8 6 10 8 12 4-10 4-20 5-32z"/><path fill="#ffd98a" d="M51 42c2 11 12 15 12 27a13 13 0 0 1-26 0c0-9 11-14 14-27z"/>',
  frost:
    '<g stroke="#bff0ff" stroke-width="5" stroke-linecap="round"><path d="M50 12v76M17 31l66 38M83 31L17 69"/><path d="M40 18l10 9 10-9M40 82l10-9 10 9M17 44l13-5-2-13M83 56l-13 5 2 13M28 74l2-13-13-5M72 26l-2 13 13 5" fill="none"/></g>',
  storm:
    '<path fill="#ffe45c" d="M60 6L24 55h22l-9 39 40-53H53z"/><path fill="#fff7c9" d="M56 20L36 49h15l-4 21 18-24H50z"/>',
  shadow:
    '<path fill="#c39bff" d="M50 12c26 4 34 30 30 72-8-7-12-6-17 2-5-8-9-9-13-2-4-7-8-6-13 2-5-8-9-9-17-2C16 42 24 16 50 12z"/><path fill="#1d0f45" d="M50 26c14 2 19 14 17 27-7 9-27 9-34 0-2-13 3-25 17-27z"/><path fill="#fff" d="M38 43l10 4-9 4zM62 43l-10 4 9 4z"/>',
  nature:
    '<path fill="#8dea8e" d="M50 90C48 60 20 62 16 24c30 0 38 16 36 40 4-20 12-30 34-32 0 24-16 32-32 36z"/><path stroke="#1c5a30" stroke-width="3" fill="none" d="M51 88C50 60 38 44 26 32M53 68c6-14 14-20 24-28"/>',
  grave:
    '<path fill="#d8f78a" d="M20 92V46a30 32 0 0 1 60 0v46z"/><path fill="#3c4a14" d="M34 50a7 8 0 1 0 14 0 7 8 0 1 0-14 0zM52 50a7 8 0 1 0 14 0 7 8 0 1 0-14 0zM46 66l4-7 4 7z"/><path stroke="#3c4a14" stroke-width="4" d="M38 76v12M46 74v14M54 74v14M62 76v12"/>',
  time: '<path fill="#ffb9d5" d="M22 8h56v9c0 18-18 24-22 33 4 9 22 15 22 33v9H22v-9c0-18 18-24 22-33-4-9-22-15-22-33z"/><path fill="#7a2f52" d="M32 20h36c-3 10-14 14-18 21-4-7-15-11-18-21zM32 84c2-9 14-12 18-20 4 8 16 11 18 20z"/><path stroke="#fff" stroke-width="5" stroke-linecap="round" d="M18 8h64M18 92h64"/>',
  star: '<path fill="#b7c1ff" d="M50 4l10 32 32 10-32 10-10 36-10-36L8 46l32-10z"/><path fill="#fff" d="M50 24l5 17 17 5-17 5-5 19-5-19-17-5 17-5z"/><path fill="#b7c1ff" d="M80 10l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM18 70l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/>',
};
const RANKS = [
  [999, 'Hidden', 2.2],
  [10, 'Legendary', 1.7],
  [7, 'Epic', 1.4],
  [4, 'Rare', 1.2],
  [0, 'Common', 1],
];
const rankAt = (l) => RANKS.find((r) => l >= r[0]);
const CURSES = [
  ['Weight', 'You move slower.'],
  ['Withering', 'Healing is halved.'],
  ['Hunger', 'Mana returns at half speed.'],
  ['Frenzy', 'Monsters are faster.'],
  ['Glass', 'Everyone hits 40% harder.'],
  ['Echo', 'Slain monsters burst.'],
];
const REALMS = [
  ['The Rotting Steps', 0x24402f, 0x6f8f4e, 0x9bd06a],
  ['The Ember Halls', 0x4a1f1b, 0x9c5138, 0xff8a4d],
  ['The Drowned Halls', 0x0c3f55, 0x3f7f8d, 0x6fe6ef],
  ['The Bone Galleries', 0x4b4438, 0xc9b993, 0xffe0a6],
  ['The Last Dark', 0x26103d, 0x5f3b86, 0xe05bd0],
];
const BOSSES = {
  10: 'The Rot Warden',
  20: 'The Ember Judge',
  30: 'The Tide Widow',
  40: 'The Bone Choir',
  50: 'The Drowned King',
};
const BOOK = [
  ['The first page', 'I washed ashore as you did. I found a blade, as you did. I thought the island was a gift.'],
  [
    'The curses',
    'The heart of the island is a stair of fifty floors, and every floor carries a curse. Read the curse before you fight. It is the curse that kills you, not the monsters.',
  ],
  [
    'The wardens',
    'Something greater waits on every tenth floor. When the ground glows, move. I learned that on the tenth, and paid for it on the thirtieth.',
  ],
  [
    'The last page',
    'On the fiftieth floor sits the Drowned King. Behind him there is a ship, whole and rigged, the only way off this island. I saw its sails once. Take it home for both of us.',
  ],
  /* the rest of the book is scattered: each warden carries a page */
  [
    'A page from the Rot Warden',
    'Under the moss he wore a captain’s coat. They all came here by sea. The wardens are not monsters. They are the ones who climbed, and stopped.',
  ],
  [
    'A page from the Ember Judge',
    'She asked what I would give to go home. Anything, I said. That is how it takes you. When she asks you, keep something back.',
  ],
  [
    'A page from the Tide Widow',
    'She waits for a man whose ship I have seen. It is the one behind the King. I did not have the heart to tell her who sits in front of it.',
  ],
  [
    'A page from the Bone Choir',
    'They sing names, all night, in the order we were wrecked. Mine was near the end. Listen, and you will hear yours.',
  ],
  [
    'A page from the King',
    'He was the first of us. He built the stair to reach his ship, sat down to rest, and never stood up again. Whatever you do, do not sit down.',
  ],
];
/* pages he owns: four from the survivor, one from each warden he has beaten */
const bookPages = () => 4 + Math.min(5, floor(((S.best || 1) - 1) / 10));
const DYING = [
  '“You carry a sword… so it found another one of us.”',
  '“I climbed for years. The heart of this island is cursed, all fifty floors of it.”',
  '“There is a ship. Behind the King, on the last floor. It still floats.”',
  '“Take my book. It is everything I learned. Go… home.”',
];

/* ---------- state ---------- */
const KEY = 'wrecked-save-1';
const fresh = () => ({
  lvl: 1,
  xp: 0,
  pts: 3,
  str: 5,
  agi: 5,
  mag: 5,
  def: 5,
  hp: 100,
  mp: 50,
  sword: false,
  job: null,
  rank: 1,
  rankName: '',
  job2: null,
  rank2: 1,
  rankName2: '',
  asked: false,
  hinted: false,
  sys: false,
  book: false,
  mode: 'island',
  floor: 0,
  best: 0,
  falls: 0,
  kills: 0,
  deaths: 0,
  won: false,
  time: 0,
  hard: false,
  gear: {},
  bag: [],
  bless: '',
  qc: 0,
  qb: 0,
  ql: false,
  tips: 0,
});
let S = fresh(),
  saved = null;
const load = () => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s && s.lvl ? s : null;
  } catch (e) {
    return null;
  }
};
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
};
const maxHp = () => 100 + (S.lvl - 1) * 12 + (stat.def - 5) * 6,
  maxMp = () => 50 + (S.lvl - 1) * 4 + (stat.mag - 5) * 5;
const mobXp = (l) => 12 + 8 * l,
  need = (l) => round(mobXp(l) * (l < 10 ? 5 + l * 0.8 : 5));
const swordDmg = () => 10 + stat.str * 1.6 + S.lvl * 1.5,
  magicDmg = () => (12 + stat.mag * 2.2 + S.lvl * 2) * S.rank;
const curse = () => (S.mode == 'tower' ? CURSES[(S.floor - 1) % 6][0] : '');
