'use strict';
/* ---------- windows ---------- */
const close = () => {
  if (modal) $(modal).hidden = true;
  modal = null;
  frozen = false;
  document.body.classList.remove('windowed');
  canvas.focus();
  grab();
};
const open = (id) => {
  if (modal) $(modal).hidden = true;
  modal = id;
  $(id).hidden = false;
  document.body.classList.add('windowed');
  $(id).scrollTop = 0;
  for (const k in keys) keys[k] = false;
  stick.x = stick.y = 0;
  loose();
};
const btn = (t, f, c = '') => {
  const b = document.createElement('button');
  b.textContent = t;
  b.className = c;
  b.onclick = f;
  return b;
};

/* ---------- System window ---------- */
/* Each stat shows what it does right now, so a point is never spent blind. */
const STATS = [
  ['str', 'Strength', () => `Sword hits for ${round(swordDmg())}`],
  [
    'agi',
    'Agility',
    () =>
      `${round((0.04 + stat.agi * 0.004 + worn('keen') / 100 + (hasJob('shadow') ? 0.12 : 0)) * 100)}% critical hits, quicker feet`,
  ],
  ['mag', 'Magic', () => (S.job ? `Powers hit for ${round(magicDmg())}, ` : '') + `${maxMp()} mana`],
  ['def', 'Defense', () => `${maxHp()} health, blocks ${round(100 - 6000 / (60 + stat.def * 2.4))}% of damage`],
];
/* n points into one stat; health and mana grow with their maximum */
const uiAdd = (k, n = 1) => {
  n = Math.min(n, S.pts);
  if (n < 1) return;
  const h = maxHp(),
    m = maxMp();
  S.pts -= n;
  S[k] += n;
  S.hp += maxHp() - h;
  S.mp += maxMp() - m;
};
const uiSpend = (k, n = 1) => {
  if (S.pts < 1) return;
  uiAdd(k, n);
  beep(660, 880, 0.1, 'triangle', 0.2);
  save();
  uiStats(k);
};
const uiEven = () => {
  while (S.pts > 0) uiAdd(STATS.map((s) => s[0]).sort((a, b) => S[a] - S[b])[0]);
  chord([523, 784], 0.2);
  save();
  uiStats('all');
};
/* refresh numbers in place: the buttons survive, so holding one keeps working */
const uiStats = (changed) => {
  const w = $('sys').firstElementChild,
    put = (q, t) => (w.querySelector(q).textContent = t),
    lost = document.activeElement;
  put('.hp', `${round(S.hp)} of ${maxHp()}`);
  put('.mp', `${round(S.mp)} of ${maxMp()}`);
  const p = w.querySelector('.pts');
  p.classList.toggle('none', !S.pts);
  p.firstElementChild.innerHTML = S.pts
    ? `<b>${S.pts}</b> ${S.pts == 1 ? 'point' : 'points'} to spend`
    : 'No points to spend. Each level brings three.';
  p.lastElementChild.hidden = S.pts < 2;
  for (const [k, , f] of STATS) {
    const r = w.querySelector(`.st[data-s=${k}]`);
    r.querySelector('small').textContent = f();
    r.children[1].textContent = stat[k];
    r.children[2].disabled = !S.pts;
    r.children[3].style.visibility = S.pts > 1 ? '' : 'hidden';
    if (changed == k || changed == 'all') {
      r.classList.remove('up');
      void r.offsetWidth;
      r.classList.add('up');
    }
  }
  w.querySelector('.tip').hidden = !S.pts;
  if (!S.pts && w.contains(lost) && (lost.disabled || lost.hidden || lost.style.visibility == 'hidden'))
    w.querySelector('.back').focus();
};
let uiHold = 0;
const uiHoldEnd = () => {
  clearTimeout(uiHold);
  uiHold = 0;
};
addEventListener('pointerup', uiHoldEnd);
addEventListener('pointercancel', uiHoldEnd);
addEventListener('blur', uiHoldEnd);
const status = (first) => {
  if (!S.sword && !S.sys) return say('Nothing answers. Not yet.');
  open('sys');
  const w = $('sys').firstElementChild,
    touch = document.body.classList.contains('touch');
  w.innerHTML =
    `<div class="top"><h2>${first ? 'System activated' : 'Status'}</h2><span>Level ${S.lvl}, ${S.job ? jobName() : 'no job'}</span></div><dl><div><dt>Health</dt><dd class="hp"></dd></div><div><dt>Mana</dt><dd class="mp"></dd></div><div><dt>To level ${S.lvl + 1}</dt><dd>${need(S.lvl) - S.xp} xp</dd></div></dl><div class="pts"><span></span><button class="quiet">Spend evenly</button></div>` +
    STATS.map(
      ([k, n]) =>
        `<div class="st" data-s="${k}"><span>${n}<small></small></span><b></b><button data-k="${k}" aria-label="Add a point to ${n}">+</button><button class="quiet" aria-label="Put all points in ${n}">All</button></div>`,
    ).join('') +
    `<p class="tip">${touch ? 'Hold + to keep adding.' : 'Hold + to keep adding, or press 1 to 4.'}</p><div class="row"></div>`;
  w.querySelector('.pts button').onclick = uiEven;
  w.querySelectorAll('.st').forEach((r) => {
    const k = r.dataset.s,
      plus = r.children[2];
    let byPointer = false;
    const again = () => {
      if (modal != 'sys' || !S.pts) return uiHoldEnd();
      uiSpend(k);
      uiHold = setTimeout(again, 80);
    };
    plus.onpointerdown = (e) => {
      if (e.button) return;
      byPointer = true;
      uiSpend(k);
      uiHoldEnd();
      uiHold = setTimeout(again, 380);
    };
    plus.onpointerleave = uiHoldEnd;
    plus.oncontextmenu = (e) => e.preventDefault();
    plus.onclick = () => {
      if (!byPointer) uiSpend(k);
      byPointer = false;
    }; /* keyboard and assistive tech */
    r.children[3].onclick = () => uiSpend(k, S.pts);
  });
  const c = btn(S.mode == 'tower' ? 'Back to the floor' : 'Back to the island', close, 'back');
  w.querySelector('.row').append(c);
  uiStats();
  (S.pts && !first ? w.querySelector('[data-k]') : c).focus({ preventScroll: true });
};
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (modal == 'sys') {
    const s = STATS['1234'.indexOf(e.code.replace(/^(Digit|Numpad)/, ''))];
    if (s && /^(Digit|Numpad)\d$/.test(e.code)) {
      e.preventDefault();
      uiSpend(s[0], e.shiftKey ? S.pts : 1);
    }
  }
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code];
  if (!d) return;
  if (modal == 'cat') {
    e.preventDefault();
    const l = catList(),
      k = l[(l.indexOf(sel) + d + l.length) % l.length];
    choose(k);
    $('cards').querySelector(`[data-j=${k}]`).focus();
  }
  if (modal == 'book') {
    const b = $('book').querySelector(d > 0 ? '.next' : '.prev');
    b && b.click();
  }
});

/* ---------- catalog of powers ---------- */
let sel = 'flame',
  firstCat = false;
$('cards').innerHTML = Object.entries(JOBS)
  .map(
    ([k, j]) =>
      `<button data-j="${k}" aria-pressed="false" style="--b:${j.b}"><svg viewBox="0 0 100 95" aria-hidden="true">${ART[k]}</svg><strong>${j.n}</strong><span>${j.t}</span></button>`,
  )
  .join('');
/* first: his first job. hidden: ten levels with only the sword. second: a job beside the first. view: what he already has */
let catMode = 'first';
const catList = () =>
  catMode == 'hidden'
    ? HIDDEN
    : catMode == 'view'
      ? [S.job, S.job2].filter(Boolean)
      : catMode == 'second'
        ? COMMON.filter((k) => k != S.job)
        : COMMON;
const choose = (k, show = true) => {
  if (!catList().includes(k)) return;
  sel = k;
  const j = JOBS[k],
    touch = document.body.classList.contains('touch');
  document.querySelectorAll('#cards button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.j == k));
  $('pinfo').style.setProperty('--c', j.css);
  $('pinfo').innerHTML =
    `<div><b>${j.p[0]}</b>${j.p[1]}.<small>Always on</small></div>` +
    SKILLS.map((s) => {
      const [n, t, mana, wait] = j[s],
        lv = SKILL_LV[s],
        off = S.lvl < lv;
      return `<div${off ? ' class="later"' : ''}><b>${n}</b>${t}.<small>${off ? `From level ${lv}` : touch ? 'Awake' : 'Key ' + SKILL_KEY[s]}, ${mana} mana, every ${wait} s</small></div>`;
    }).join('');
  $('take').textContent = 'Take ' + j.n;
  if (show && catMode != 'view') preview(k);
};
const preview = (k) => {
  const c = JOBS[k].c,
    x = P.x + sin(P.a) * 3,
    z = P.z + cos(P.a) * 3;
  beep(300, 600, 0.2, 'triangle', 0.15);
  ring(P.x, P.z, 5, c, 0.8);
  puff(P.x, P.y + 1.2, P.z, c, 45, 5, 0.4, 1, k == 'nature' ? -2 : 1);
  if (k == 'flame') puff(x, P.y + 0.5, z, 0xffb25e, 50, 7, 0.5, 1);
  if (k == 'storm')
    for (let i = 0; i < 5; i++)
      bolt({ x: P.x, y: P.y + 7, z: P.z }, { x: P.x + rnd(-4, 4), y: P.y, z: P.z + rnd(-4, 4) }, c);
  if (k == 'nature') thorns(3.5);
  if (k == 'frost')
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628,
        o = new T.Mesh(cone(0.25, 2.2, 4), glow(0xbff0ff));
      o.position.set(P.x + sin(a) * 3, P.y + 0.6, P.z + cos(a) * 3);
      fx(o, 1, (k) => o.scale.setScalar(Math.max(0.01, sin(k * PI))));
    }
};
const catalog = (first) => {
  if (!S.sword || (!S.sys && !first)) return;
  const touch = document.body.classList.contains('touch');
  catMode = !S.job ? (S.lvl >= SECOND_JOB ? 'hidden' : 'first') : S.lvl >= SECOND_JOB && !S.job2 ? 'second' : 'view';
  firstCat = first;
  open('cat');
  frozen = true;
  const v = catMode == 'view',
    l = catList(),
    r = rankAt(S.lvl),
    i = RANKS.indexOf(r),
    up = RANKS[i - 1];
  $('cat').className = 'modal ' + catMode;
  $('cat').querySelector('h2').textContent = {
    first: 'Choose your power',
    hidden: 'The hidden jobs',
    second: 'Choose a second job',
    view: S.job2 ? 'Your powers' : 'Your power',
  }[catMode];
  $('rank').textContent =
    catMode == 'hidden'
      ? 'You came this far with nothing but the sword. Three jobs the System never lists now stand open, and each is stronger than any it would have offered you.'
      : catMode == 'second'
        ? `At level ${SECOND_JOB} the System offers a second job beside ${JOBS[S.job].n}. You keep both, and ${touch ? 'the Swap button' : 'Z'} changes which one you hold.`
        : v
          ? S.job2
            ? `Both gifts are always on. ${touch ? 'Swap' : 'Press Z'} to change which skills you hold.`
            : `Your job is ${jobName()}. At level ${SECOND_JOB} you may take a second job.`
          : `Time has stopped. At level ${S.lvl} the job on offer is ${r[1]}.` +
            (S.lvl < 7 ? ` Wait until level ${up[0]} and it becomes ${up[1]}, with stronger magic.` : '') +
            ' Some say the System hides something from those who never choose.';
  for (const b of $('cards').children) b.hidden = !l.includes(b.dataset.j);
  $('cards').style.setProperty('--n', l.length);
  $('take').hidden = v;
  $('skip').textContent = v ? 'Close' : 'Skip for later';
  choose(l.includes(sel) ? sel : l[0], false);
  $('cards').querySelector(`[data-j=${sel}]`).focus({ preventScroll: true });
};
$('cards').onclick = (e) => {
  const b = e.target.closest('button');
  b && choose(b.dataset.j);
};
const afterCat = () => {
  close();
  buildActs();
  save();
  if (firstCat) {
    S.sys = true;
    save();
    later(0.5, () => {
      chord([523, 659, 784, 1046]);
      status(true);
    });
  }
};
$('take').onclick = () => {
  const n = JOBS[sel].n,
    key = document.body.classList.contains('touch') ? '' : 'Press ';
  if (catMode == 'second') {
    S.job2 = sel;
    const r = S.rankName == 'Hidden' ? RANKS.find((q) => q[1] == 'Legendary') : RANKS.find((q) => q[1] == S.rankName);
    S.rank2 = r[2];
    S.rankName2 = r[1];
    toast(n + ' joins you', key ? 'Press Z to swap jobs' : 'Use Swap to change jobs');
  } else {
    const r = catMode == 'hidden' ? RANKS[0] : rankAt(S.lvl);
    S.job = sel;
    S.rank = r[2];
    S.rankName = r[1];
    toast(catMode == 'hidden' ? n : r[1] + ' ' + n, (key ? 'E: ' : '') + JOBS[sel].e[0]);
  }
  preview(sel);
  afterCat();
};
$('skip').onclick = () => {
  if (catMode != 'view') say('The catalog closes, but it does not leave. Open it again from Powers.');
  afterCat();
};
const awaken = () => {
  if (S.sys || modal) return;
  chord([196, 294, 392]);
  catalog(true);
};

/* ---------- book, dialogue, endings ---------- */
const readBook = (i = 0, done) => {
  open('book');
  const w = $('book').firstElementChild,
    [h, t] = BOOK[i],
    last = i == bookPages() - 1;
  w.innerHTML = '<h2></h2><p></p><div class="row"></div>';
  w.children[0].textContent = h;
  w.children[1].textContent = t;
  const r = w.children[2],
    s = document.createElement('span');
  s.textContent = `Page ${i + 1} of ${bookPages()}`;
  const n = btn(
    last ? 'Close the book' : 'Turn the page',
    () => (last ? (close(), done && done()) : readBook(i + 1, done)),
    last ? '' : 'next',
  );
  if (i) r.append(btn('Back a page', () => readBook(i - 1, done), 'quiet prev'));
  r.append(s, n);
  n.focus({ preventScroll: true });
  beep(900, 500, 0.06, 'triangle', 0.08);
};
const endFill = (h, t, bs, kind = '') => {
  $('end').className = 'modal ' + kind;
  const w = $('end').firstElementChild;
  w.innerHTML = '<h2></h2><p></p><div class="row"></div>';
  w.children[0].textContent = h;
  w.children[1].textContent = t;
  bs.forEach(([a, f, c]) => w.children[2].append(btn(a, f, c || '')));
  w.querySelector('button').focus({ preventScroll: true });
};
const talk = (i = 0) => {
  open('end');
  endFill(
    'The last survivor',
    DYING[i],
    [
      [
        i < DYING.length - 1 ? 'Listen' : 'Take the book',
        () => {
          if (i < DYING.length - 1) return talk(i + 1);
          close();
          S.book = true;
          save();
          chord([330, 392, 494]);
          buildActs();
          dyer.userData.head.rotation.x = 0.9;
          readBook(0, () => toast('The gate is open', 'Fifty floors. One ship.'));
        },
      ],
    ],
    'talk',
  );
};
const endBox = (h, t, bs) => {
  open('end');
  endFill(h, t, bs, { 'You fell': 'fell', Home: 'home' }[h]);
};
let sayT = 0,
  toastT = 0;
const say = (t, d = 5) => {
    $('say').textContent = t;
    sayT = d;
  },
  toast = (t, s = '') => {
    const e = $('toast');
    e.textContent = t;
    if (s) {
      const m = document.createElement('small');
      m.textContent = s;
      e.append(m);
    }
    e.style.opacity = 1;
    toastT = 2.8;
  };
/* starting over erases a life: ask once, on the button itself */
{
  let sure = false;
  $('fresh').addEventListener(
    'click',
    (e) => {
      if (sure) return;
      sure = true;
      $('hard').hidden = false;
      e.stopImmediatePropagation();
      $('fresh').textContent = 'Erase this life and start over';
    },
    true,
  );
}

/* ---------- HUD details ---------- */
const UI_ICON = {
  j: '<path fill="#e6fffa" d="M92 6 80 9 37 56l9 9L89 20z"/><path fill="#7df3e4" d="M92 6 46 65l-5-5z"/><path fill="#ffe0a6" d="m25 51 26 26-6 6-26-26z"/><path fill="#a9713f" d="m29 64 9 9-17 17-9-9z"/>',
  sp: '<path fill="none" stroke="#ffe0a6" stroke-width="10" d="M25 70a31 31 0 1 1 30 13"/><path fill="#ffe0a6" d="M61 66v32L36 83z"/><path stroke="#b4d3d1" stroke-width="7" stroke-linecap="round" d="M6 90h16M40 50h20"/>',
  v: '<path fill="#ffe0a6" d="M50 8 80 42H62v26H38V42H20z"/><path fill="none" stroke="#b4d3d1" stroke-width="7" stroke-linecap="round" d="M16 90h68M30 78h40"/>',
  q: '<path fill="#7df3e4" d="M58 4c44 26 44 66 0 92 20-30 20-62 0-92z"/><path fill="#c9fff7" opacity=".75" d="M32 18c28 18 28 46 0 64 12-22 12-42 0-64z"/><path fill="#c9fff7" opacity=".45" d="M11 31c17 11 17 27 0 38 7-13 7-25 0-38z"/>',
  flame:
    '<path fill="#ff8a4d" d="M96 4 66 58 42 34z"/><path fill="#ffd98a" d="m82 16-20 36-14-14z"/><circle cx="37" cy="63" r="28" fill="#d94a1c"/><path fill="#ffb25e" d="m22 52 16-7 9 15-14 9zM41 74l13-6-3 14-9 2z"/>',
  frost:
    '<path fill="#7fdcff" d="m50 4 17 34-9 56H42l-9-56z"/><path fill="#e4faff" d="M50 4v90h-8l-9-56z"/><path fill="#4bb3df" d="m16 36 14 18 6 40H20L6 62zM84 36 70 54l-6 40h16l14-32z"/>',
  storm:
    '<path fill="#ffe45c" d="M70 6 42 48h18l-9 46 42-58H72z"/><path stroke="#fff7c9" stroke-width="7" stroke-linecap="round" d="M8 32h30M4 52h24M12 72h26"/>',
  shadow:
    '<path fill="none" stroke="#c39bff" stroke-width="8" stroke-linecap="round" d="M8 42c22 30 62 30 84 0M50 65v19M27 59 17 75M73 59l10 16"/>',
  nature:
    '<path fill="#8dea8e" d="m14 6 24 20h24L86 6l2 46-24 24-14 18-14-18-24-24z"/><path fill="#1c5a30" d="m26 44 17 8-13 5zM74 44l-17 8 13 5zM42 78h16l-8 10z"/>',
};
/* one picture per new skill, in the colours of its job */
const SKILL_ICON = (() => {
  const C = {
    flame: ['#ff8a4d', '#ffd98a'],
    frost: ['#7fdcff', '#e4faff'],
    storm: ['#ffe45c', '#fff7c9'],
    shadow: ['#c39bff', '#efe4ff'],
    nature: ['#8dea8e', '#d8ffd0'],
    grave: ['#c8f06a', '#f4ffd0'],
    time: ['#ffa6c9', '#ffe6f0'],
    star: ['#8f9bff', '#e6eaff'],
  };
  const flame = 'M0 30c-12-4-16-16-8-28 3-5 6-8 8-14 2 6 5 9 8 14 8 12 4 24-8 28z',
    f = (x, y, s, c) => `<path fill="${c}" transform="translate(${x} ${y}) scale(${s})" d="${flame}"/>`,
    l = (d, c, w = 7) =>
      `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`,
    p = (d, c) => `<path fill="${c}" d="${d}"/>`,
    o = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`,
    star = (x, y, r, c) =>
      p(
        `M${x} ${y - r}l${r * 0.28} ${r * 0.72} ${r * 0.72} ${r * 0.28}-${r * 0.72} ${r * 0.28}-${r * 0.28} ${r * 0.72}-${r * 0.28}-${r * 0.72}-${r * 0.72}-${r * 0.28} ${r * 0.72}-${r * 0.28}z`,
        c,
      );
  const D = {
    flame: ([a, b]) => ({
      k1: f(20, 58, 1.1, a) + f(50, 50, 1.4, a) + f(80, 58, 1.1, a) + f(50, 62, 0.7, b) + l('M8 92h84', b, 6),
      k2: p('M84 8 44 56l10 10L92 18z', b) + l('M34 60l14 14M28 78l12-12', a, 9) + f(76, 42, 0.8, a),
      k3: o(24, 64, 12, a) + o(54, 80, 12, a) + o(78, 52, 12, a) + l('M32 52 48 22M62 68 80 32M86 42 96 18', b, 6),
    }),
    frost: ([a, b]) => ({
      k1: p('M50 6 88 20v28c0 24-18 38-38 46C30 86 12 72 12 48V20z', a) + l('M50 26v48M30 38l40 24M70 38 30 62', b, 6),
      k2: p('M94 6 62 58 42 38z', b) + p('M62 58 42 38 6 94z', a),
      k3:
        l('M12 30h52c16 0 16-20 2-20M12 50h70c16 0 16 22 0 22M12 70h40c14 0 14 20 0 20', a, 8) +
        o(84, 30, 5, b) +
        o(26, 14, 5, b) +
        o(76, 92, 5, b),
    }),
    storm: ([a, b]) => ({
      k1:
        o(50, 50, 24, a) +
        o(50, 50, 12, b) +
        l('M50 4v14M50 82v14M4 50h14M82 50h14M18 18l10 10M72 72l10 10M82 18 72 28M28 72 18 82', a, 6),
      k2: p('M58 6 28 52h18l-8 42 38-56H56z', b) + l('M14 24 4 50l10 26M86 24l10 26-10 26', a, 7),
      k3:
        l('M14 26h72', b, 10) +
        p('M26 34 14 62h10l-6 30 20-38H28zM56 34 44 62h10l-6 30 20-38H58zM84 34 74 58h8l-4 24 16-32H86z', a),
    }),
    shadow: ([a, b]) => ({
      k1:
        p('M50 4l8 40-8 14-8-14z', b) +
        p('M12 24l28 30-2 16-14-8zM88 24 60 54l2 16 14-8zM30 92l12-28 8 6-4 16zM70 92 58 64l-8 6 4 16z', a),
      k2: p('M14 94c-2-30 4-52 8-62l8 28 6-44 10 40 8-46 6 46 12-34v42l14-16c-4 24-12 40-20 46z', a) + o(50, 72, 8, b),
      k3: l('M10 80 60 14M26 92 82 22M46 94l46-56', a, 7) + l('M16 20l70 66', b, 5),
    }),
    nature: ([a, b]) => ({
      k1: l('M10 88c30 4 20-30 40-30s8 30 40 14M50 58c-16-10-16-32 0-44 16 12 16 34 0 44', a, 8) + l('M50 26v24', b, 5),
      k2: p('M50 6 88 20v28c0 24-18 38-38 46C30 86 12 72 12 48V20z', a) + l('M34 24v44M50 18v62M66 24v44', b, 6),
      k3:
        p('M6 70 20 40l16 6 22-6 14-20 6 12 16 8-8 12-16 2-8 18 6 20h-8L56 74 38 72 28 92h-8l4-26z', a) +
        l('M4 24h30M2 12h20', b, 6),
    }),
    grave: ([a, b]) => ({
      e: l('M22 92 62 22', b, 8) + p('M58 10c20-4 34 8 36 32-10-14-24-18-42-14z', a),
      r:
        p('M28 92V52a22 24 0 0 1 44 0v40l-8-8-7 8-7-8-7 8-7-8z', a) +
        o(42, 54, 5, '#2c3a12') +
        o(58, 54, 5, '#2c3a12') +
        l('M50 6v14M20 18l8 10M80 18 72 28', b, 6),
      k1:
        l('M18 92C10 50 24 20 50 10c26 10 40 40 32 82M38 92c-4-34 2-56 12-70 10 14 16 36 12 70', b, 8) +
        l('M10 92h80', a, 8),
      k2:
        l('M50 6v18M50 76v18M6 50h18M76 50h18', b, 8) +
        `<circle cx="50" cy="50" r="30" fill="none" stroke="${a}" stroke-width="8"/>` +
        o(50, 50, 9, a),
      k3: [22, 50, 78]
        .map((x, i) => p(`M${x - 13} 94V${i % 2 ? 40 : 56}a13 14 0 0 1 26 0v${i % 2 ? 54 : 38}z`, i % 2 ? b : a))
        .join(''),
    }),
    time: ([a, b]) => ({
      e:
        `<circle cx="50" cy="50" r="38" fill="none" stroke="${a}" stroke-width="8"/>` +
        l('M50 50V22M50 50l22 12', b, 8),
      r:
        `<circle cx="50" cy="50" r="40" fill="none" stroke="${a}" stroke-width="7"/>` +
        p('M34 30h11v40H34zM55 30h11v40H55z', b),
      k1:
        p('M20 8h60v8C80 34 60 40 56 50c4 10 24 16 24 34v8H20v-8c0-18 20-24 24-34-4-10-24-16-24-34z', a) +
        p('M30 84c4-10 16-12 20-20 4 8 16 10 20 20z', b),
      k2: l('M24 30a36 36 0 1 1-8 28', a, 9) + p('M8 14l6 32 26-16z', a) + l('M52 32v22l14 8', b, 7),
      k3:
        l('M50 6v12M50 82v12M6 50h12M82 50h12M19 19l8 8M73 73l8 8M81 19l-8 8M27 73l-8 8', a, 8) +
        l('M30 74 70 26M34 30l32 40', b, 7),
    }),
    star: ([a, b]) => ({
      e: star(28, 66, 24, a) + star(56, 32, 28, b) + star(82, 72, 18, a),
      r: star(36, 66, 32, b) + l('M58 44 90 10M66 58l26-24M44 32l22-24', a, 7),
      k1:
        `<ellipse cx="50" cy="50" rx="46" ry="17" fill="none" stroke="${a}" stroke-width="8" transform="rotate(-20 50 50)"/>` +
        o(50, 50, 20, '#05060f') +
        l('M34 40a20 20 0 0 1 30-4', b, 5),
      k2:
        l('M14 70 34 26l32 14 22-26M66 40l8 44', a, 4) +
        [
          [14, 70],
          [34, 26],
          [66, 40],
          [88, 14],
          [74, 84],
        ]
          .map((q) => star(...q, 14, b))
          .join(''),
      k3: star(50, 50, 48, a) + `<g transform="rotate(45 50 50)">${star(50, 50, 36, b)}</g>` + o(50, 50, 12, '#fff'),
    }),
  };
  const out = {};
  for (const j in D) out[j] = D[j](C[j]);
  return out;
})();
UI_ICON.swap =
  '<path fill="none" stroke="#ffe0a6" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" d="M14 36h62M58 14l22 22-22 22M86 70H24M42 50 20 70l22 22"/>';
const uiPicture = (k) =>
  SKILL_LV[k] ? SKILL_ICON[S.job]?.[k] || (k == 'e' ? ART[S.job] : UI_ICON[S.job]) : UI_ICON[k];
const uiCost = { q: () => 9 };
for (const k of SKILLS) uiCost[k] = () => JOBS[S.job][k][2];
/* buildActs() in game.js makes the buttons; the picture, mana cost and countdown are added here */
const uiDress = () => {
  for (const b of $('acts').children) {
    if (b.ui) continue;
    const k = b.dataset.a;
    b.insertAdjacentHTML(
      'beforeend',
      `<svg viewBox="0 0 100 100" aria-hidden="true">${uiPicture(k)}</svg><small></small><em></em>`,
    );
    if (k == 'sp') b.children[0].textContent = 'Space';
    b.ui = { cost: b.querySelector('small'), wait: b.querySelector('em'), busy: false };
    b.onanimationend = () => b.classList.remove('ready');
  }
  uiSafeT = 0;
};
new MutationObserver(uiDress).observe($('acts'), { childList: true });
const uiText = (e, t) => {
  if (e.ui_ !== t) {
    e.ui_ = t;
    e.textContent = t;
  }
};
const uiSafe = { b: 0, top: [] };
let uiSafeT = 0;
/* the part of the screen the objective marker may use, measured three times a second */
const uiMeasure = () => {
  let b = innerHeight - 20;
  uiSafe.top.length = 0;
  for (const i of ['me', 'goal', 'side', 'foe', 'acts', 'stick', 'say']) {
    const r = $(i).getBoundingClientRect();
    if (!r.height || (i == 'say' && !$(i).textContent)) continue;
    if (r.top < innerHeight * 0.4) uiSafe.top.push(r);
    else b = Math.min(b, r.top);
  }
  uiSafe.b = b - 48;
};
const uiMark = () => {
  const m = $('mark'),
    t = goalNow()[1];
  if (m.hidden || !t) return;
  if (use) {
    m.hidden = true;
    return;
  }
  let [x, y, front] = project(t.x, ground(t.x, t.z) + 3.4, t.z);
  if (!front) {
    x = innerWidth - x;
    y = innerHeight + 99;
  }
  const X = clamp(x, 34, innerWidth - 34);
  let top = 26;
  for (const r of uiSafe.top) if (X > r.left - 44 && X < r.right + 44) top = Math.max(top, r.bottom + 20);
  const Y = clamp(y, top, Math.max(top, uiSafe.b)),
    out = abs(X - x) > 1 || abs(Y - y) > 1;
  m.classList.toggle('edge', out);
  if (out) m.style.setProperty('--r', atan2(y - Y, x - X) + 'rad');
  const half = $('md').textContent.length * 4 + 12;
  m.style.transform = `translate(${clamp(X, half, innerWidth - half)}px,${Y}px)`;
};
const uiLock = () => {
  const r = $('lock');
  if (!lock || !mobs.includes(lock)) return void (r.hidden = true);
  const [x, y, front] = project(lock.x, lock.g.position.y + fxTall(lock) * 0.5, lock.z);
  r.hidden = !front;
  r.style.transform = `translate(${x}px,${y}px)`;
};
const uiLoop = () => {
  requestAnimationFrame(uiLoop);
  if (!run || modal) return;
  $('hud').classList.toggle('unarmed', !S.sword);
  uiText($('badge'), S.pts && S.sys ? String(S.pts) : '');
  uiText($('hpNum'), `${Math.ceil(S.hp)} / ${maxHp()}`);
  uiText($('mpNum'), `${floor(S.mp)} / ${maxMp()}`);
  $('hpGhost').style.width = $('hp').style.width;
  const w = mobs.find((e) => e.boss),
    f = w || (foeT > 0 ? foe : null);
  if (f) {
    $('foe').hidden = false;
    $('foe').classList.toggle('boss', !!w);
    const k = clamp(f.hp / f.max, 0, 1) * 100 + '%',
      fresh = uiLoop.f != f,
      g = $('fhGhost');
    if (fresh) g.style.transition = 'none';
    $('fn').textContent = w ? f.n : `${f.n}, level ${f.lvl}`;
    $('fh').style.width = g.style.width = k;
    if (fresh) {
      void g.offsetWidth;
      g.style.transition = '';
    }
  }
  uiLoop.f = f;
  for (const b of $('acts').children) {
    if (!b.ui) continue;
    const k = b.dataset.a,
      left = k == 'sp' ? P.rcd : P[k] || 0,
      busy = left > 0 && k != 'j',
      locked = S.lvl < SKILL_LV[k];
    uiText(b.ui.cost, locked ? 'Lv ' + SKILL_LV[k] : uiCost[k] ? String(uiCost[k]()) : '');
    uiText(b.ui.wait, busy && left > 1 ? String(Math.ceil(left)) : '');
    if (b.ui.busy && !busy && k != 'sp') b.classList.add('ready');
    b.ui.busy = busy;
  }
  if (--uiSafeT < 0) {
    uiSafeT = 20;
    uiMeasure();
  }
  uiMark();
  uiLock();
};
/* started after game.js, so it always runs after the frame that wrote the HUD */
addEventListener('load', () => requestAnimationFrame(uiLoop));
addEventListener('resize', () => (uiSafeT = 0));
