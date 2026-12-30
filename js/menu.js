'use strict';
/* ---------- pause, settings and controller ----------
   Settings belong to this browser, not to a life: starting over keeps them. */
const SET_KEY = 'wrecked-settings-1',
  SET_DEFAULT = {
    fx: 80,
    music: 80,
    look: 100,
    mouse: true,
    invert: false,
    shake: !calm,
    quality: 'auto',
    muted: false,
  };
const set = (() => {
  let s = {};
  try {
    s = JSON.parse(localStorage.getItem(SET_KEY)) || {};
  } catch (e) {}
  const o = { ...SET_DEFAULT };
  for (const k in o) if (typeof s[k] == typeof o[k] && s[k] === s[k]) o[k] = s[k];
  o.fx = clamp(o.fx, 0, 100);
  o.music = clamp(o.music, 0, 100);
  o.look = clamp(o.look, 30, 250);
  if (!['auto', 'best', 'fast'].includes(o.quality)) o.quality = 'auto';
  return o;
})();
/* 80 is the volume the game was mixed at; the ear hears squares */
const setLoud = (v) => (v / 80) ** 2;
const setApply = () => {
  muted = set.muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
  audioVolume(setLoud(set.fx), setLoud(set.music));
  if (ac && !muted) audioWake();
  qGov.on = set.quality == 'auto';
  if (set.quality == 'best') qSet(qBest, true);
  if (set.quality == 'fast') qSet(Q_STEPS.length - 1, true);
};
const setSave = () => {
  setApply();
  try {
    localStorage.setItem(SET_KEY, JSON.stringify(set));
  } catch (e) {}
};
const setMute = () => {
  set.muted = !set.muted;
  setSave();
  if (!modal) say(set.muted ? 'Sound off.' : 'Sound on.', 2);
};

const MENU_KEYS = [
    ['W A S D', 'Move'],
    ['Click or J', 'Strike, hold to keep swinging'],
    ['Space', 'Dodge'],
    ['V', 'Jump'],
    ['Q', 'Light wave'],
    ['E R T G X', 'Skills'],
    ['Z', 'Swap jobs'],
    ['Tab, wheel click', 'Lock on to a foe, or let go'],
    ['F', 'Interact'],
    ['C K I B', 'Status, powers, gear, book'],
    ['Mouse, wheel', 'Look, zoom'],
    ['Esc', 'Free the pointer and pause'],
    ['M', 'Sound on or off'],
    ['P', 'Pause'],
  ],
  MENU_PAD = [
    ['Left stick', 'Move'],
    ['Right stick', 'Look'],
    ['X', 'Strike'],
    ['B', 'Dodge'],
    ['Right stick press', 'Lock on'],
    ['A', 'Jump, interact, choose'],
    ['Y', 'Light wave'],
    ['LB RB LT RT', 'Skills'],
    ['D-pad up', 'Strongest skill'],
    ['D-pad left', 'Swap jobs'],
    ['D-pad right, down', 'Powers, book'],
    ['View, Menu', 'Status, pause'],
  ];
const menu = () => {
  if (!run || modal) return;
  save();
  open('menu');
  menuDraw();
  $('menu').querySelector('.resume').focus({ preventScroll: true });
};
const menuDraw = () => {
  const w = $('menu').firstElementChild,
    touch = document.body.classList.contains('touch'),
    pad = padOn();
  const slide = (k, n, min, max) =>
      `<label class="line"><span>${n}</span><input id="set-${k}" type="range" min="${min}" max="${max}" step="5" value="${set[k]}"><output>${set[k]}%</output></label>`,
    tick = (k, n) =>
      `<label class="line check"><span>${n}</span><input id="set-${k}" type="checkbox" ${set[k] ? 'checked' : ''}></label>`;
  w.innerHTML =
    `<h2>Paused</h2><div class="row"><button class="resume">Resume</button><button class="quiet quit">Save and quit</button></div><div class="cols"><section><h3>Settings</h3>` +
    slide('fx', 'Effects', 0, 100) +
    slide('music', 'Music', 0, 100) +
    tick('muted', 'Mute everything') +
    slide('look', 'Look speed', 30, 250) +
    (touch && !pad ? '' : tick('mouse', 'Mouse look (click to hold the pointer)')) +
    tick('invert', 'Flip up and down') +
    tick('shake', 'Camera shake') +
    `<label class="line check"><span>Hard mode</span><input id="set-hard" type="checkbox" ${S.hard ? 'checked' : ''}></label>` +
    `<div class="line"><span id="set-q">Graphics</span><div class="pick" role="radiogroup" aria-labelledby="set-q">${[
      ['auto', 'Automatic'],
      ['best', 'Best'],
      ['fast', 'Fastest'],
    ]
      .map(
        ([v, n]) =>
          `<label><input type="radio" name="set-quality" id="set-quality-${v}" value="${v}" ${set.quality == v ? 'checked' : ''}><span>${n}</span></label>`,
      )
      .join('')}</div></div></section>` +
    (touch && !pad
      ? ''
      : `<section><h3>${pad ? 'Controller' : 'Controls'}</h3><dl>${(pad ? MENU_PAD : MENU_KEYS).map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`).join('')}</dl></section>`) +
    `</div><section class="carry"><h3>Play on another device</h3><p class="told">Copy this life as a code, then paste it there and press Load.</p><div class="row"><input class="code" id="save-code" type="text" autocomplete="off" spellcheck="false" aria-label="Save code" placeholder="Paste a code here"><button class="quiet copy">Copy my code</button><button class="quiet load">Load</button></div></section>`;
  w.querySelector('.resume').onclick = close;
  w.querySelector('.quit').onclick = () => {
    save();
    location.reload();
  };
  for (const i of w.querySelectorAll('.cols input')) {
    const k = i.id.slice(4);
    if (i.type == 'range') {
      i.oninput = () => {
        set[k] = +i.value;
        i.nextElementSibling.textContent = i.value + '%';
        setApply();
      };
      i.onchange = () => {
        setSave();
        if (k == 'fx') beep(420, 140, 0.13, 'triangle', 0.18);
      };
    } else if (i.type == 'radio')
      i.onchange = () => {
        set.quality = i.value;
        setSave();
      };
    else if (k == 'hard')
      i.onchange = () => {
        S.hard = i.checked;
        save();
      }; /* new monsters follow it; those already here do not change */
    else
      i.onchange = () => {
        set[k] = i.checked;
        setSave();
      };
  }
  const code = w.querySelector('.code');
  w.querySelector('.copy').onclick = () => {
    code.value = codeMake();
    code.select();
    const done = (t) => (w.querySelector('.told').textContent = t);
    try {
      navigator.clipboard.writeText(code.value).then(
        () => done('Copied. Paste it on your other device.'),
        () => done('Select the code and copy it.'),
      );
    } catch (e) {
      done('Select the code and copy it.');
    }
  };
  w.querySelector('.load').onclick = () => {
    const s = codeRead(code.value);
    if (!s) {
      w.querySelector('.told').textContent = 'That is not a Wrecked save code.';
      return;
    }
    close();
    begin(s);
    say('Welcome back.');
  };
};
/* a life as text, to carry to another browser */
const CODE_HEAD = 'WRECKED1.';
const codeMake = () => CODE_HEAD + btoa(unescape(encodeURIComponent(JSON.stringify(S))));
const codeRead = (t) => {
  t = String(t).trim();
  if (!t.startsWith(CODE_HEAD)) return null;
  try {
    const s = JSON.parse(decodeURIComponent(escape(atob(t.slice(CODE_HEAD.length)))));
    return s && s.lvl ? s : null;
  } catch (e) {
    return null;
  }
};
/* leaving the page is a pause too */
document.addEventListener('visibilitychange', () => {
  if (document.hidden && run && !modal && !P.dead) menu();
});

/* ---------- controller: the standard layout, read once per drawn frame ---------- */
const pad = { was: [], stick: false, hold: false, nav: 0, seen: false };
const padRead = () => {
  try {
    for (const g of navigator.getGamepads?.() || []) if (g && g.connected && g.mapping == 'standard') return g;
  } catch (e) {}
  return null;
};
const padOn = () => pad.seen && !!padRead();
const padDead = (x, y) => {
  const l = hypot(x, y);
  if (l < 0.18) return [0, 0];
  const k = Math.min(1, (l - 0.18) / 0.78) / l;
  return [x * k, y * k];
};
/* in a window: the stick or the arrows walk through the buttons, A presses, B goes back */
const padFocus = (d) => {
  const l = [...$(modal).querySelectorAll('button,input')].filter(
    (e) => !e.disabled && e.getClientRects().length && (e.type != 'radio' || e.checked || true),
  );
  if (!l.length) return;
  const i = l.indexOf(document.activeElement);
  const e = l[i < 0 ? 0 : (i + d + l.length) % l.length];
  e.focus();
  e.scrollIntoView({ block: 'nearest' });
};
const padSlide = (d) => {
  const e = document.activeElement;
  if (e && e.type == 'range') {
    e.value = +e.value + d * 5;
    e.oninput();
    e.onchange();
    return true;
  }
  return false;
};
const padStep = (dt) => {
  const g = padRead();
  if (!g) {
    if (pad.stick) {
      pad.stick = false;
      stick.x = stick.y = 0;
    }
    if (pad.hold) {
      pad.hold = false;
      keys.KeyJ = false;
    }
    pad.was = [];
    return;
  }
  const now = g.buttons.map((b) => b.pressed || b.value > 0.5),
    hit = (i) => now[i] && !pad.was[i],
    [mx, my] = padDead(g.axes[0] || 0, g.axes[1] || 0),
    [lx, ly] = padDead(g.axes[2] || 0, g.axes[3] || 0);
  if (!pad.seen && (now.some(Boolean) || mx || my)) pad.seen = true;
  if (!run || modal) {
    if (pad.hold) {
      pad.hold = false;
      keys.KeyJ = false;
    }
    pad.stick = false;
    pad.nav -= dt;
    const v = now[13] || my > 0.6 ? 1 : now[12] || my < -0.6 ? -1 : 0,
      h = now[15] || mx > 0.6 ? 1 : now[14] || mx < -0.6 ? -1 : 0;
    if (!v && !h) pad.nav = 0;
    else if (pad.nav <= 0) {
      pad.nav = pad.nav === 0 && !pad.again ? 0.35 : 0.16;
      pad.again = true;
      if (modal) {
        if (v) padFocus(v);
        else if (!padSlide(h)) padFocus(h);
      }
    }
    if (!v && !h) pad.again = false;
    if (hit(0) || (!run && hit(9))) {
      if (!run) {
        const b = $('go');
        b.disabled || b.click();
      } else {
        const e = document.activeElement;
        $(modal).contains(e) ? e.click() : padFocus(1);
      }
    } else if (modal && (hit(1) || (modal == 'menu' && hit(9)))) press('Escape');
  } else {
    if (sid === null) {
      if (mx || my) {
        stick.x = mx;
        stick.y = my;
        pad.stick = true;
      } else if (pad.stick) {
        stick.x = stick.y = 0;
        pad.stick = false;
      }
    }
    if (lx || ly) {
      const k = set.look / 100;
      camA -= lx * dt * 3 * k;
      camP = clamp(camP + ly * dt * 1.9 * k * (set.invert ? -1 : 1), 0.08, 1.1);
      lastLook = clock;
    }
    if (hit(2)) press('KeyJ');
    if (now[2] != pad.hold) {
      pad.hold = !!now[2];
      keys.KeyJ = pad.hold;
    }
    if (hit(0)) press(use ? 'KeyF' : 'KeyV');
    const map = {
      1: 'Space',
      3: 'KeyQ',
      4: 'KeyE',
      5: 'KeyR',
      6: 'KeyT',
      7: 'KeyG',
      12: 'KeyX',
      14: 'KeyZ',
      15: 'KeyK',
      13: 'KeyB',
      8: 'KeyC',
      9: 'KeyP',
    };
    for (const i in map) if (hit(i) && !modal) press(map[i]);
  }
  pad.was = now;
};
setApply();
