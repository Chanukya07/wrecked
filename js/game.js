'use strict';
/* ---------- interaction and goals ---------- */
let use = null;
const goalNow = () => {
  if (S.mode == 'tower') {
    const J = jobGoal();
    if (J) return J;
    if (shipOut) return ['Board the ship', { x: 0, z: -22 }, 'Or climb past the throne, by the way you came in'];
    if (portal) return ['Go up', { x: 0, z: -19 }, `Floor ${S.floor}${S.floor > 50 ? '' : ' of 50'} cleared`];
    return [
      S.floor == 50
        ? 'Defeat the Drowned King'
        : S.floor % 10
          ? 'Clear the floor'
          : 'Defeat ' + BOSSES[flLook(S.floor)],
      null,
      `Floor ${S.floor}${S.floor > 50 ? '' : ' of 50'}, curse of ${curse()}`,
    ];
  }
  if (!S.sword) return ['Follow the light inland', SWORD, 'Something is calling you'];
  if (!S.sys) return ['Kill a monster', null, 'The sword wants a fight'];
  {
    const q = questGoal();
    if (q) return q;
  }
  if (S.lvl < 10) {
    const l = mobLevel(P.z);
    return [
      `Reach level 10`,
      null,
      l < S.lvl - 1
        ? 'These are too weak now. Go north, toward the mountain'
        : l > S.lvl + 2
          ? 'These are too strong. Stay nearer the beach'
          : `Monsters here are about level ${l}`,
    ];
  }
  if (!S.book) return ['Go to the gate', DYER, 'Someone is waiting there'];
  return ['Enter the heart of the island', { x: 0, z: GATE.z + 4 }, 'Fifty floors, one ship'];
};
const findUse = () => {
  if (P.rise > 0 || P.dead) return null;
  if (S.mode == 'tower') {
    if (portal && near(P, 0, -20) < 3.6) return ['Climb to floor ' + (S.floor + 1), () => enterFloor(S.floor + 1)];
    if (shipOut && near(P, 0, -22) < 4) return ['Take the ship home', goHome];
    if (shipOut && near(P, 0, 18) < 3) return ['Climb past the King, to floor 51', () => enterFloor(51)];
    {
      const u = jobUse();
      if (u) return u;
    }
    if (portal && near(P, 0, 18) < 3) return ['Return to the island', leave];
    return null;
  }
  if (!S.sword && near(P, SWORD.x, SWORD.z) < 3) return ['Lift the sword', lift];
  if (S.lvl >= 10 && !S.book && near(P, DYER.x, DYER.z) < 3.2) return ['Kneel beside him', () => talk()];
  {
    const u = questUse();
    if (u) return u;
  }
  if (near(P, GATE.x, GATE.z + 2) < 4.6)
    return S.book
      ? [
          S.best > 1 ? 'Enter the gate to floor ' + S.best : 'Enter the gate',
          () => enterFloor(Math.max(1, S.best || 1)),
        ]
      : [
          'Push the gate',
          () =>
            say(
              S.lvl < 10
                ? 'The runes burn: level 10. It does not move.'
                : 'It gives a little. A voice behind you groans.',
            ),
        ];
  if (!S.sword && near(P, WRECK.x + 4, WRECK.z - 6) < 5)
    return ['Search the wreck', () => say('Split timbers and salt. Nothing here will ever float again.')];
  return null;
};
const lift = () => {
  S.sword = true;
  stuck.visible = false;
  blade.visible = true;
  beam.visible = false;
  const y = P.y;
  fxAwaken();
  chord([262, 392, 523, 784], 1.2);
  toast('The sword wakes', 'Click or J to strike. Q to send a wave of light');
  buildActs();
  save();
  for (const a of [0.5, -0.6]) spawn('gloop', SWORD.x + sin(a + PI) * 13, SWORD.z + cos(a + PI) * 13, 1).st = 'chase';
};
const ACT = [
  ['j', 'J', 'Strike', strike, 1],
  ['sp', '␣', 'Dodge', dodge, 1],
  ['v', 'V', 'Jump', jump, 1],
  ['q', 'Q', 'Light wave', wave],
  ['e', 'E', '', castE],
  ['r', 'R', '', castR],
  ['k1', 'T', '', () => castSkill('k1')],
  ['k2', 'G', '', () => castSkill('k2')],
  ['k3', 'X', '', () => castSkill('k3')],
  ['swap', 'Z', 'Swap', swapJob],
];
/* the bar shows what is awake, and the next skill to come */
const actShown = (k) => {
  const J = JOBS[S.job];
  if (k == 'q') return S.sword;
  if (k == 'swap') return !!S.job2;
  if (!SKILL_LV[k]) return true;
  if (!J) return false;
  const next = SKILLS.find((n) => SKILL_LV[n] > S.lvl);
  return SKILL_LV[k] <= S.lvl || k == next;
};
const buildActs = () => {
  const J = JOBS[S.job],
    touch = document.body.classList.contains('touch');
  $('acts').replaceChildren(
    ...ACT.filter((a) => actShown(a[0])).map((a) => {
      const k = a[0],
        b = document.createElement('button');
      b.dataset.a = k;
      b.innerHTML = '<kbd></kbd><span></span><u></u>';
      b.children[0].textContent = a[1];
      b.children[1].textContent = SKILL_LV[k] ? J[k][0] : k == 'swap' ? JOBS[S.job2].n : a[2];
      if (SKILL_LV[k]) b.style.setProperty('--c', J.css);
      if (k == 'swap') b.style.setProperty('--c', JOBS[S.job2].css);
      b.tabIndex = -1;
      if (k == 'v' && touch) {
        b.style.right = '0';
        b.style.bottom = '174px';
      } /* above the light wave, within reach of the thumb */
      b.onpointerdown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!run || modal) return;
        if (k == 'j' && S.sword) {
          keys.KeyJ = true;
          holdId = e.pointerId;
        }
        a[3]();
      };
      return b;
    }),
  );
  document.body.classList.toggle('manyacts', $('acts').children.length > 7);
  $('bB').hidden = !S.book;
  $('bI').hidden = !S.sys;
  $('bK').hidden = !S.sys;
};
let holdId = null; /* the finger that holds Strike */
/* write to the page only when something changed: untouched text costs the browser nothing */
const putText = (e, t) => {
    if (e.put_ !== t) {
      e.put_ = t;
      e.textContent = t;
    }
  },
  putWidth = (e, k) => {
    const w = (clamp(k, 0, 1) * 100).toFixed(1) + '%';
    if (e.wide_ !== w) {
      e.wide_ = w;
      e.style.width = w;
    }
  },
  putHidden = (e, h) => {
    if (e.hidden != h) e.hidden = h;
  };
const hudAt = {};
for (const k of [
  'hp',
  'mp',
  'xp',
  'lv',
  'jobn',
  'bS',
  'acts',
  'gt',
  'gs',
  'use',
  'foe',
  'fn',
  'fh',
  'mark',
  'md',
  'nums',
  'say',
  'toast',
  'red',
])
  hudAt[k] = $(k);
const hud = () => {
  const H = hudAt;
  putWidth(H.hp, S.hp / maxHp());
  putWidth(H.mp, S.mp / maxMp());
  putWidth(H.xp, S.xp / need(S.lvl));
  putText(H.lv, 'Level ' + S.lvl);
  putText(H.jobn, S.job2 && document.body.classList.contains('touch') ? JOBS[S.job].n : jobName());
  const hot = S.pts > 0 && S.sys;
  H.bS.classList.toggle('hot', hot);
  putText(H.bS, hot ? `Status: ${S.pts} points` : 'Status (C)');
  for (const b of H.acts.children) {
    const k = b.dataset.a,
      J = JOBS[S.job],
      cd = k == 'sp' ? P.rcd / 0.75 : k == 'q' ? P.q / 1.3 : SKILL_LV[k] ? P[k] / J[k][3] : 0,
      c = k == 'q' ? 9 : SKILL_LV[k] ? J[k][2] : 0,
      h = round(clamp(cd, 0, 1) * 100) + '%';
    if (b.cool_ !== h) {
      b.cool_ = h;
      b.children[2].style.height = h;
    }
    b.classList.toggle('off', S.mp < c || S.lvl < SKILL_LV[k]);
  }
  const g = goalNow();
  putText(H.gt, g[0]);
  putText(H.gs, g[2]);
  mark(g[1]);
  use = modal ? null : findUse();
  putHidden(H.use, !use);
  if (use) putText(H.use, use[0] + (document.body.classList.contains('touch') ? '' : ' (F)'));
  const f = foe && foeT > 0 ? foe : null;
  putHidden(H.foe, !f);
  if (f) {
    putText(H.fn, `${f.n}, level ${f.lvl}`);
    putWidth(H.fh, f.hp / f.max);
  }
};
const v3 = new T.Vector3();
const project = (x, y, z) => {
  v3.set(x, y, z).project(cam);
  return [((v3.x + 1) / 2) * innerWidth, ((1 - v3.y) / 2) * innerHeight, v3.z < 1];
};
const mark = (t) => {
  const m = $('mark');
  m.hidden = !t || !!modal;
  if (!t) return;
  const d = near(P, t.x, t.z);
  if (d < 4) {
    m.hidden = true;
    return;
  }
  let [x, y, f] = project(t.x, ground(t.x, t.z) + 3.4, t.z);
  if (!f) {
    x = innerWidth - x;
    y = innerHeight;
  }
  m.style.transform = `translate(${clamp(x, 30, innerWidth - 30)}px,${clamp(y, 130, innerHeight - 150)}px)`;
  $('md').textContent = round(d) + ' m';
};

/* ---------- input ---------- */
const press = (c) => {
  if (!run || (document.activeElement && document.activeElement.id == 'save-code' && c != 'Escape')) return;
  if (c == 'KeyM') return setMute();
  if (modal) {
    if (
      (c == 'Escape' && (modal == 'sys' || modal == 'book' || modal == 'gear')) ||
      (modal == 'gear' && c == 'KeyI') ||
      (modal == 'menu' && (c == 'Escape' || c == 'KeyP'))
    )
      close();
    else if (modal == 'cat') {
      const n = '12345'.indexOf(c.replace('Digit', ''));
      if (c.startsWith('Digit') && n >= 0 && catList()[n]) choose(catList()[n]);
      if (c == 'KeyK' && catMode == 'view') close();
      if (c == 'Escape') $('skip').click();
    } else if (modal == 'sys' && c == 'KeyC') close();
    return;
  }
  if (P.dead) return;
  if (c == 'Escape' || c == 'KeyP') return menu();
  ({
    KeyJ: strike,
    Space: dodge,
    KeyV: jump,
    KeyQ: wave,
    KeyE: castE,
    KeyR: castR,
    KeyT: () => castSkill('k1'),
    KeyG: () => castSkill('k2'),
    KeyX: () => castSkill('k3'),
    KeyZ: swapJob,
    KeyF: () => use && use[1](),
    KeyC: () => status(),
    KeyK: () => catalog(),
    KeyB: () => S.book && readBook(),
    KeyI: () => gear(),
    Tab: lockOn,
  })[c]?.();
};
const letGo = () => {
  for (const k in keys) keys[k] = false;
  P.buf = null;
  drag = null;
  holdId = null;
  sid = null;
  stick.x = stick.y = 0;
  $('stick').firstElementChild.style.transform = '';
};
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (run && !modal && /^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault();
  if (e.repeat) {
    if (run && !modal) keys[e.code] = true;
    return;
  } /* a key held through a window works again once it closes */
  if (!modal) keys[e.code] = true;
  if (modal && /^(Enter|Space|Tab)$/.test(e.code)) return;
  press(e.code);
});
/* while Command is down, macOS never reports other keys coming up */
addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.key == 'Meta') letGo();
});
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    letGo();
    if (run) save();
  }
});
addEventListener('pagehide', () => {
  if (run) save();
});
for (const k of ['pointerup', 'pointercancel'])
  addEventListener(k, (e) => {
    if (e.pointerId === holdId) {
      holdId = null;
      keys.KeyJ = false;
    }
  });
let drag = null;
canvas.onpointerdown = (e) => {
  canvas.focus();
  if (!run || modal) return;
  if (e.pointerType == 'mouse') grab();
  if (e.button == 1) {
    e.preventDefault();
    return lockOn();
  }
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0, t: e.pointerType, b: e.button, at: e.timeStamp };
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (_) {}
};
canvas.onpointermove = (e) => {
  if (!drag || drag.id != e.pointerId) return;
  if (modal) {
    drag = null;
    return;
  }
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  drag.m += abs(dx) + abs(dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (drag.m > 6) {
    const q = set.look / 100;
    camA -= dx * 0.006 * q;
    camP = clamp(camP + dy * 0.004 * q * (set.invert ? -1 : 1), 0.08, 1.1);
    lastLook = clock;
  }
};
canvas.onpointerup = canvas.onpointercancel = (e) => {
  if (drag && drag.id == e.pointerId) {
    if (
      (drag.m <= 6 || (drag.m < 45 && e.timeStamp - drag.at < 170)) &&
      drag.t != 'touch' &&
      drag.b == 0 &&
      !modal &&
      e.type == 'pointerup'
    )
      strike();
    drag = null;
  }
};
canvas.oncontextmenu = (e) => e.preventDefault();
/* Mouse look: a click holds the pointer, moving it turns the camera, Esc lets go and pauses. */
const held = () => document.pointerLockElement === canvas;
const grab = () => {
  if (!set.mouse || !run || modal || held() || document.body.classList.contains('touch') || !canvas.requestPointerLock)
    return;
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (_) {}
};
const loose = () => {
  if (held()) document.exitPointerLock();
};
document.addEventListener('pointerlockchange', () => {
  if (!held() && run && !modal && !P.dead) menu(); /* Esc is eaten while the pointer is held, so lost grip pauses */
});
document.addEventListener('mousemove', (e) => {
  if (!held() || modal || abs(e.movementX) > 500 || abs(e.movementY) > 500) return;
  const q = set.look / 100;
  camA -= e.movementX * 0.0035 * q;
  camP = clamp(camP + e.movementY * 0.0025 * q * (set.invert ? -1 : 1), 0.08, 1.1);
  lastLook = clock;
});
addEventListener(
  'wheel',
  (e) => {
    if (!modal && run) camD = clamp(camD + e.deltaY * 0.006, 4.5, 14);
  },
  { passive: true },
);
let lastLook = -9,
  sid = null;
const sk = $('stick'),
  mv = (e) => {
    const r = sk.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / 46,
      y = (e.clientY - r.top - r.height / 2) / 46;
    const l = Math.max(1, hypot(x, y));
    stick.x = x / l;
    stick.y = y / l;
    sk.firstElementChild.style.transform = `translate(${stick.x * 36}px,${stick.y * 36}px)`;
  };
sk.onpointerdown = (e) => {
  sid = e.pointerId;
  sk.setPointerCapture(sid);
  mv(e);
};
sk.onpointermove = (e) => e.pointerId == sid && mv(e);
sk.onpointerup = sk.onpointercancel = () => {
  sid = null;
  stick.x = stick.y = 0;
  sk.firstElementChild.style.transform = '';
};
$('use').onclick = () => use && !modal && !P.dead && use[1]();
$('bS').onclick = () => modal || P.dead || status();
$('bK').onclick = () => modal || P.dead || catalog();
$('bI').onclick = () => modal || P.dead || gear();
$('bB').onclick = () => modal || P.dead || readBook();
$('bM').onclick = () => modal || menu();
for (const b of document.querySelectorAll('#side button')) b.tabIndex = -1;

/* ---------- simulation ----------
   The fight always advances in steps of 1/60 s, whatever the screen does, so it plays the same at 30, 60 and 144 Hz.
   tick() saves up real time and spends it in whole steps; drawing blends between the last two steps. */
const STEP = 1 / 60,
  MOST_STEPS = 8;
const simTimers = (dt) => {
  for (const t of timers) t.t -= dt;
  /* earliest first; a timer may clear the list (a new floor) or open a window (the rest wait) */
  for (;;) {
    let t = null;
    for (const q of timers) if (q.t <= 0 && (!t || q.t < t.t)) t = q;
    if (!t) return;
    timers.splice(timers.indexOf(t), 1);
    t.f();
    if (modal) return;
  }
};
/* a hunter stopped by a stone or a trunk walks round it, first one way, then the other */
const simRound = (e, x0, z0, dt) => {
  if (e.round > 0) {
    e.round -= dt;
    const a = atan2(P.x - e.x, P.z - e.z) + e.turn * e.wide,
      v = e.K.sp * 1.7 * dt * (e.slow > 0 ? 0.45 : 1);
    if (!(e.ice > 0)) step(e, sin(a) * v, cos(a) * v);
    return;
  }
  const free = hypot(P.x - e.x, P.z - e.z) - e.r > e.K.range + 0.6 && !(e.ice > 0);
  e.halt = free && hypot(e.x - x0, e.z - z0) < e.K.sp * dt * 0.25 ? (e.halt || 0) + dt : 0;
  if (e.halt > 0.3) {
    e.halt = 0;
    e.wide = e.wide == 1.4 ? 2.2 : 1.4;
    e.turn = -(e.turn || (random() < 0.5 ? 1 : -1));
    e.round = rnd(0.5, 1.3);
  }
};
/* one monster: remember the warnings it puts down, so a broken attack can take them back */
const simMob = (e, dt) => {
  if (e.K.still) {
    e.vx = e.vz = 0;
    const x = e.hx,
      z = e.hz;
    simMobMove(e, dt);
    if (mobs.includes(e)) {
      e.hx = e.x = x;
      e.hz = e.z = z;
      e.g.position.x = x;
      e.g.position.z = z;
      e.g.rotation.set(0, e.ph * 0.12, 0);
    }
    return;
  }
  simMobMove(e, dt);
};
const simMobMove = (e, dt) => {
  if (e.st == 'stun') {
    e.stun -= dt;
    if (e.stun <= 0) e.st = 'chase';
  }
  const n = FX.length,
    x0 = e.x,
    z0 = e.z;
  mobStep(e, dt);
  if (S.mode == 'island' && e.st == 'chase') simRound(e, x0, z0, dt);
  if (e.st == 'wind') {
    if (FX.length > n && !e.boss) e.warns = FX.slice(n).filter((f) => f.sim);
  } else e.warns = null;
};
const sim = (dt) => {
  S.time += dt;
  clock += dt;
  foeT -= dt;
  if (lock) foeT = Math.max(foeT, 0.5);
  for (const k of ['cd', 'ct', 'sw', 'rcd', 'inv', 'q']) P[k] -= dt;
  skillStep(dt);
  lootStep(dt);
  if (modal) return;
  questStep();
  jobStep(dt);
  tipStep(dt);
  if (P.veil > 0) P.veil -= dt;
  simTimers(dt);
  if (modal) return;
  if (P.rise > 0) P.rise -= dt;
  if (keys.KeyJ && S.sword && P.cd <= 0 && P.roll <= 0 && !P.buf) strike(); /* holding the key keeps swinging */
  wantStep(dt);
  if (keys.ArrowLeft) camA += (dt * 2 * set.look) / 100;
  if (keys.ArrowRight) camA -= (dt * 2 * set.look) / 100;
  physPlayer(dt);
  if (portal || shipOut) S.best = Math.max(S.best || 1, S.floor + 1);
  if (!P.dead) {
    S.mp = Math.min(
      maxMp(),
      S.mp +
        dt *
          (3 + stat.mag * 0.12) *
          (curse() == 'Hunger' ? 0.5 : 1) *
          (1 + worn('well') / 100) *
          (S.bless == 'tide' ? 1.6 : 1),
    );
    if (!mobs.some((e) => e.st != 'idle'))
      S.hp = Math.min(maxHp(), S.hp + dt * maxHp() * 0.03 * (curse() == 'Withering' ? 0.5 : 1));
  }
  for (const e of [...mobs]) if (mobs.includes(e)) simMob(e, dt);
  if (modal) return;
  for (let i = shots.length; i--;) {
    const s = shots[i];
    if (!s) continue;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.l -= dt;
    if (s.mine) {
      const gy = ground(s.x, s.z) + 1.1;
      s.y = lerp(s.y, gy, 0.2);
    } else s.y = lerp(s.y, ground(s.x, s.z) + 1.1, 0.06);
    s.m.position.set(s.x, s.y, s.z);
    if (random() < 0.7) puff(s.x, s.y, s.z, s.c, 1, 0.5, 0.32, 0.35, 0);
    let end = s.l <= 0;
    if (s.mine) {
      for (const e of [...mobs])
        if (hypot(e.x - s.x, e.z - s.z) < e.r + s.r && !(s.pierce && s.pierce.has(e))) {
          if (s.pierce) {
            s.pierce.add(e);
            hitMob(e, s.d, { c: s.c, push: 3, ...s.o });
          } else {
            end = true;
            if (s.boom) break;
            hitMob(e, s.d, s.o);
            break;
          }
        }
      if (end && s.boom) {
        ring(s.x, s.z, s.boom, s.c);
        puff(s.x, s.y, s.z, s.c, 40, 7, 0.45, 0.7);
        beep(130, 40, 0.35, 'sawtooth', 0.25);
        area(s.x, s.z, s.boom, s.d, s.o);
      }
    } else if (hypot(P.x - s.x, P.z - s.z) < s.r + 0.35 && P.y < s.y - 0.4) {
      if (P.inv <= 0 || P.roll <= 0) {
        end = true;
        hurt(s.d);
      }
    }
    if (end) {
      scene.remove(s.m);
      const k = shots.indexOf(s);
      k >= 0 && shots.splice(k, 1);
    }
  }
  if (wolf) {
    wolf.t -= dt;
    wolf.cd -= dt;
    let t = null,
      b = 14;
    for (const e of mobs) {
      const d = hypot(e.x - wolf.x, e.z - wolf.z);
      if (d < b) {
        b = d;
        t = e;
      }
    }
    const tx = t ? t.x : P.x + cos(P.a) * 1.6,
      tz = t ? t.z : P.z - sin(P.a) * 1.6,
      d = hypot(tx - wolf.x, tz - wolf.z),
      stop = t ? t.r + 0.9 : 0.6;
    if (d > stop) {
      wolf.a = atan2(tx - wolf.x, tz - wolf.z);
      const s = Math.min(d, 9 * dt);
      wolf.x += sin(wolf.a) * s;
      wolf.z += cos(wolf.a) * s;
    } else if (t && wolf.cd <= 0) {
      wolf.cd = 0.8;
      hitMob(t, magicDmg() * 0.5, { c: 0x79e07a, css: '#8dea8e' });
    }
    wolf.g.position.set(wolf.x, ground(wolf.x, wolf.z) + abs(sin(clock * 11)) * 0.12, wolf.z);
    wolf.g.rotation.y = wolf.a;
    if (wolf.t <= 0) {
      puff(wolf.x, P.y + 0.8, wolf.z, 0x79e07a, 20, 2, 0.3, 0.7, 0);
      drop(wolf.g);
      wolf = null;
    }
  }
  if (S.mode == 'island' && S.sword) {
    for (const e of [...mobs]) if (hypot(e.x - P.x, e.z - P.z) > 75) removeMob(e);
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnT = S.sys ? 1.3 : 3;
      /* no room left: the farthest idle one of the wrong strength leaves, unseen, so there is always a fair fight near him */
      if (mobs.length >= 9) {
        const l = mobLevel(P.z);
        let b = null,
          q = 32;
        for (const e of mobs) {
          const dx = e.x - P.x,
            dz = e.z - P.z,
            d = hypot(dx, dz);
          if (
            e.st == 'idle' &&
            !e.mini &&
            d > q &&
            abs(e.lvl - l) > 1 &&
            (d > 58 || dx * sin(camA) + dz * cos(camA) > 0)
          ) {
            q = d;
            b = e;
          }
        }
        if (b) removeMob(b);
      }
      if (mobs.length < 9 && (S.sys || mobs.length < 3)) seedIsland();
    }
  }
  saveT -= dt;
  if (saveT <= 0) {
    saveT = 10;
    save();
  }
};
let spawnT = 2,
  saveT = 10;

/* ---------- drawing ---------- */
/* Between two steps everything that moves is drawn part of the way, then put back. */
const mixAll = (f) => {
  for (const e of mobs) f(e, e.g, e.bar);
  for (const s of shots) f(s, s.m);
  if (wolf) f(wolf, wolf.g);
};
const mixMark = () => {
  P.p0 = P.p0 || {};
  P.p0.x = P.x;
  P.p0.y = P.y;
  P.p0.z = P.z;
  mixAll((o, g) => {
    (o.p0 || (o.p0 = new T.Vector3())).copy(g.position);
  });
};
const mixOff = new T.Vector3(),
  mixP = { x: 0, y: 0, z: 0 };
const mixIn = (k) => {
  mixP.x = P.x;
  mixP.y = P.y;
  mixP.z = P.z;
  const q = P.p0;
  if (q && hypot(P.x - q.x, P.z - q.z) < 2.5) {
    P.x = lerp(q.x, P.x, k);
    P.y = lerp(q.y, P.y, k);
    P.z = lerp(q.z, P.z, k);
  }
  mixAll((o, g, bar) => {
    (o.p1 || (o.p1 = new T.Vector3())).copy(g.position);
    if (!o.p0 || o.p0.distanceToSquared(g.position) > 6) return;
    mixOff
      .copy(o.p0)
      .sub(g.position)
      .multiplyScalar(1 - k);
    g.position.add(mixOff);
    if (bar) for (const b of bar) b.position.add(mixOff);
    o.off = (o.off || new T.Vector3()).copy(mixOff);
  });
};
const mixBack = () => {
  P.x = mixP.x;
  P.y = mixP.y;
  P.z = mixP.z;
  mixAll((o, g, bar) => {
    if (o.p1) g.position.copy(o.p1);
    if (bar && o.off) {
      for (const b of bar) b.position.sub(o.off);
      o.off.set(0, 0, 0);
    }
  });
};

/* The camera hangs on a boom behind him. The boom shortens for hillsides and the tower's rim, swings round rocks and trunks,
   and draws in when something as big as the gate or the wreck stays in the way. Leaves fade by themselves (island.js). */
let perf = 0,
  camX = 0,
  camY = 3,
  camZ = 0,
  camBoom = 1,
  camHid = 0,
  camRim = 0;
const look = new T.Vector3(),
  CAM_CLEAR = 0.55,
  CAM_RIM = 24;
const camAside = (p, pad) => {
  for (let n = 0; n < 3; n++)
    for (const s of physNear(p.x, p.z)) {
      const dx = p.x - s.x,
        dz = p.z - s.z,
        d = hypot(dx, dz) || 0.01,
        m = s.r + pad;
      if (d < m && p.y < ground(s.x, s.z) + (s.r > 1.5 ? 9 : 7)) {
        p.x = s.x + (dx / d) * m;
        p.z = s.z + (dz / d) * m;
      }
    }
};
const camSpot = { x: 0, y: 0, z: 0 },
  camAt = { x: 0, z: 0 };
const view = (dt) => {
  if (!run) {
    const a = perf * 0.03;
    const cx = WRECK.x + 21 + sin(a) * 3,
      cz = WRECK.z - 23;
    cam.position.set(cx, ground(cx, cz) + 3.1, cz);
    cam.lookAt(WRECK.x + 5, 3.2, WRECK.z);
    return;
  }
  if (hypot(P.x - camAt.x, P.z - camAt.z) > 12) camSnap();
  camAt.x = P.x;
  camAt.z = P.z; /* a new place: cut, do not fly there */
  const inTower = S.mode == 'tower',
    d = camD * (inTower ? (S.floor == 50 ? 1.45 : 1.15) : 1) * (innerWidth < innerHeight ? 1.15 : 1),
    sx = sin(camA),
    sz = cos(camA),
    flat = cos(camP) * d,
    up = sin(camP) * d,
    y0 = P.y + 1.4;
  let k = 1,
    rim = 0;
  if (inTower) {
    /* room behind him before the pillars begin */
    const b = P.x * sx + P.z * sz,
      room = Math.max(1.6, -b + sqrt(Math.max(0, b * b + CAM_RIM * CAM_RIM - P.x * P.x - P.z * P.z)));
    k = Math.min(1, room / flat);
    rim = smooth(5.5, 1.6, room);
  } else {
    const n = 14;
    for (let i = 2; i <= n; i++) {
      const t = i / n;
      if (ground(P.x + sx * flat * t, P.z + sz * flat * t) + CAM_CLEAR > y0 + up * t) {
        k = Math.max(0.2, (i - 1.5) / n);
        break;
      }
    }
    let big = 1;
    for (const s of solids)
      if (s.r >= 1.6) {
        const ax = s.x - P.x,
          az = s.z - P.z,
          t = ax * sx + az * sz;
        if (
          t > s.r * 0.6 &&
          t < flat &&
          abs(ax * sz - az * sx) < s.r * 0.8 &&
          ground(s.x, s.z) + 4 > y0 + (up * t) / flat
        )
          big = Math.min(big, Math.max(0.3, (t - s.r - 0.4) / flat));
      }
    camHid = big < 1 ? camHid + dt : 0;
    if (camHid > 0.3) k = Math.min(k, big);
  }
  /* in at once, out slowly */
  camBoom = lerp(camBoom, k, 1 - Math.exp(-(k < camBoom ? 16 : 3) * dt));
  camRim = lerp(camRim, rim, 1 - Math.exp(-6 * dt));
  const c = camSpot,
    e = 1 - Math.exp(-9 * dt);
  c.x = P.x + sx * flat * camBoom;
  c.z = P.z + sz * flat * camBoom;
  c.y = y0 + up * Math.max(camBoom, camRim * 0.8);
  if (!inTower) {
    c.y = Math.max(c.y, ground(c.x, c.z) + CAM_CLEAR);
    camAside(c, 0.6);
  }
  camX = lerp(camX, c.x, e);
  camZ = lerp(camZ, c.z, e);
  camY = lerp(camY, c.y, e);
  /* whatever the smoothing did, never inside the ground, a trunk or the rim */
  c.x = camX;
  c.y = camY;
  c.z = camZ;
  if (inTower) {
    const l = hypot(c.x, c.z);
    if (l > CAM_RIM + 0.3) {
      c.x *= (CAM_RIM + 0.3) / l;
      c.z *= (CAM_RIM + 0.3) / l;
    }
    c.y = Math.max(c.y, 0.6);
  } else {
    camAside(c, 0.3);
    c.y = Math.max(c.y, ground(c.x, c.z) + 0.4);
  }
  camX = c.x;
  camY = c.y;
  camZ = c.z;
  shake = set.shake ? Math.max(0, shake - dt) : 0;
  cam.position.set(camX + rnd(-1, 1) * shake * 0.5, camY + rnd(-1, 1) * shake * 0.5, camZ);
  /* with his back to the rim the camera stands close above him, so look past him to the fight */
  look.set(
    P.x - sx * camRim * 3.6,
    P.y + (inTower && S.floor == 50 ? 2.6 : 1.5) - camRim * 0.3,
    P.z - sz * camRim * 3.6,
  );
  cam.lookAt(look);
};
const camSnap = () => {
  camX = P.x + sin(camA) * 7;
  camZ = P.z + cos(camA) * 7;
  camY = P.y + 4;
  camBoom = 1;
  camHid = 0;
};

const frame = (now) => {
  requestAnimationFrame(frame);
  const dt = clamp((now - (frame.t || now)) / 1000, 0, 0.1);
  frame.t = now;
  padStep(dt);
  tick(dt);
};
/* banked: real time not yet spent. owed: fight time not yet simulated (they differ during a hit-stop) */
let banked = 0,
  owed = 0;
const advance = (dt) => {
  banked = Math.min(banked + dt, STEP * MOST_STEPS);
  while (banked >= STEP - 1e-9) {
    banked -= STEP;
    owed += fxTime(STEP);
    if (owed < STEP - 1e-9) continue;
    owed -= STEP;
    mixMark();
    sim(STEP);
    if (modal) {
      banked = owed = 0;
      return;
    }
  }
};
const tick = (dt, draw = true) => {
  perf += dt;
  if (run && !modal) advance(dt);
  for (let i = 0; i < PN; i++) {
    const p = PV[i];
    if (p.l <= 0) {
      ps[i] = 0;
      continue;
    }
    p.l -= dt;
    p.vy -= p.g * dt;
    pp[i * 3] += p.vx * dt;
    pp[i * 3 + 1] += p.vy * dt;
    pp[i * 3 + 2] += p.vz * dt;
    ps[i] = p.s * clamp(p.l / p.m, 0, 1);
  }
  for (let i = FX.length; i--;) {
    const f = FX[i];
    if (f.sim && modal) continue;
    f.l -= dt;
    if (f.l <= 0) {
      FX.splice(i, 1);
      drop(f.o);
    } else f.up(f.l / f.m);
  }
  if (!draw) return;
  pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = pg.attributes.size.needsUpdate = true;
  mixIn(modal ? 1 : clamp((owed + banked * (fxHold > 0 ? 0.08 : 1)) / STEP, 0, 1));
  swordLook(S.lvl, S.job);
  pose(dt);
  view(dt);
  sky.position.copy(cam.position);
  if (island.visible) {
    stuck.position.y = 2.3 + sin(perf * 1.5) * 0.05;
    beam.material.opacity = 0.17 + sin(perf * 2) * 0.06;
    dyer.visible = S.lvl >= 10;
    const op = S.book;
    doorM.color.set(op ? 0xe05bd0 : 0x2b1a3c);
    runes.forEach((r, i) => r.material.color.set(op ? 0xffffff : S.lvl > i ? 0xe05bd0 : 0x5a3a66));
  }
  portalG.children[0].rotation.z = perf;
  const s = P;
  sun.target.position.set(s.x, s.y, s.z);
  if (!run) sun.target.position.set(WRECK.x + 4, 1, WRECK.z - 4);
  sun.position.copy(sun.target.position).add(v3.set(-38, 46, 52));
  if (run) {
    hud();
    for (const n of [...hudAt.nums.children]) {
      const q = n._;
      q[3] -= dt;
      if (q[3] <= 0) {
        n.remove();
        continue;
      }
      q[1] += dt * 1.6;
      const [x, y, f] = project(q[0], q[1], q[2]);
      n.style.transform = `translate(${x - 12}px,${y - 12}px)`;
      n.style.opacity = f ? clamp(q[3] * 2.5, 0, 1) : 0;
    }
    if (!modal) {
      sayT -= dt;
      if (sayT < 0 && hudAt.say.textContent) hudAt.say.textContent = '';
    }
    toastT -= dt;
    if (toastT < 0) hudAt.toast.style.opacity = 0;
    P.hurt = Math.max(0, P.hurt - dt * 2.5);
    hudAt.red.style.opacity = Math.max(P.hurt * 0.7, S.hp < maxHp() * 0.25 ? 0.35 : 0);
  }
  R.render(scene, cam);
  mixBack();
};

/* ---------- beginning ---------- */
/* a save may be old, half written or edited: keep only what makes sense */
const mend = (s) => {
  const f = fresh();
  for (const k in f) {
    const v = s[k];
    if (typeof f[k] == 'number') {
      if (Number.isFinite(v)) f[k] = v;
    } else if (typeof f[k] == 'boolean') f[k] = !!v;
  }
  f.lvl = clamp(floor(f.lvl), 1, 200);
  for (const k of ['str', 'agi', 'mag', 'def']) f[k] = Math.max(5, floor(f[k]));
  f.pts = Math.max(0, floor(f.pts));
  f.xp = clamp(floor(f.xp), 0, need(f.lvl) - 1);
  {
    const top = f.won ? 9999 : 50;
    f.floor = clamp(floor(f.floor), 0, top);
    f.best = clamp(floor(f.best), 0, f.won ? 9999 : 51);
  }
  f.qc &= 7;
  f.qb &= 7;
  if (BLESS[s.bless]) f.bless = s.bless;
  for (const k in SLOTS) {
    const i = gearMend(s.gear && s.gear[k]);
    if (i && i.s == k) f.gear[k] = i;
  }
  if (Array.isArray(s.bag)) f.bag = s.bag.slice(0, BAG_MAX).map(gearMend).filter(Boolean);
  if (JOBS[s.job]) {
    f.job = s.job;
    f.rankName = RANKS.some((r) => r[1] == s.rankName) ? s.rankName : 'Common';
    f.rank = RANKS.find((r) => r[1] == f.rankName)[2];
    if (JOBS[s.job2] && s.job2 != s.job) {
      f.job2 = s.job2;
      f.rankName2 = RANKS.some((r) => r[1] == s.rankName2) ? s.rankName2 : 'Common';
      f.rank2 = RANKS.find((r) => r[1] == f.rankName2)[2];
    }
  }
  f.mode = s.mode == 'tower' && f.floor ? 'tower' : 'island';
  if (f.mode == 'tower') f.book = true;
  if (f.book || f.job) f.sys = true;
  if (f.sys) f.sword = true;
  f.hp = clamp(f.hp, 1, ((S = f), maxHp()));
  f.mp = clamp(f.mp, 0, maxMp());
  return f;
};
const begin = (s) => {
  sound();
  S = s ? mend(s) : fresh();
  if (!s) S.hard = !!hardPick;
  letGo();
  $('title').hidden = true;
  $('hud').hidden = false;
  run = true;
  stuck.visible = beam.visible = !S.sword;
  setLook();
  questLook();
  buildActs();
  canvas.focus();
  if (S.mode == 'tower' && S.floor) {
    S.hp = Math.max(S.hp, maxHp() * 0.6);
    enterFloor(Math.max(1, S.floor));
  } else {
    S.mode = 'island';
    if (!s) {
      place(START);
      P.a = PI;
      camA = 0;
      P.rise = 2.6;
      say('Salt. Sand. Silence. The storm took the ship and everyone on it.', 5);
      later(5.2, () =>
        say(
          document.body.classList.contains('touch')
            ? 'A light is burning inland. Use the stick to walk.'
            : 'A light is burning inland. Walk with W A S D.',
          7,
        ),
      );
    } else {
      place(S.lvl >= 10 ? { x: 0, z: -26 } : S.sword ? { x: 0, z: 66 } : START);
      P.a = PI;
      camA = 0;
      S.hp = Math.max(S.hp, maxHp() * 0.6);
      if (S.sword && !S.sys) spawn('gloop', SWORD.x, SWORD.z - 13, 1);
    }
  }
  camSnap();
  save();
};
/* Normal or Hard is picked on the title screen, for a new life only */
let hardPick = false;
for (const k of ['no', 'yes']) $('hard-' + k).onchange = () => (hardPick = $('hard-yes').checked);
const start = (d) => {
  const used = (s) => (s && s.lvl && (s.sword || s.lvl > 1 || s.time > 30) ? s : null);
  saved = used(d) || used(load()); /* a life not yet begun is not worth continuing */
  $('hard').hidden = !!saved;
  const g = $('go');
  g.disabled = false;
  if (saved) {
    g.textContent = saved.mode == 'tower' ? `Continue on floor ${saved.floor}` : `Continue at level ${saved.lvl}`;
    $('fresh').hidden = false;
  } else g.textContent = 'Wake on the beach';
  g.onclick = () => begin(saved);
  $('fresh').onclick = () => begin(null);
};
self.wrecked = {
  get S() {
    return S;
  },
  P,
  mobs,
  tick,
  enterFloor,
  addXp,
  strike,
  dodge,
  jump,
  wave,
  castE,
  castR,
  keys,
  get modal() {
    return modal;
  },
  get use() {
    return use;
  },
  setCam: (a, p, d) => {
    camA = a;
    camP = p ?? camP;
    camD = d ?? camD;
  },
};
const hot = self.claude && self.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => S);
if (hot && hot.ready) hot.ready((d) => start(d || {}));
else start((hot && hot.data) || {});
requestAnimationFrame(frame);
