'use strict';
/* ---------- the magic sword and its shrine ----------
   makeSword()            a point-up sword: origin at the pommel, blade along +y, flat of the blade facing z
   swordLook(level, job)  evolves the held sword at levels 1, 10, 25 and 40; call it every frame, it only rebuilds on a change
   shrine, stuck, beam    the stone ring, the sword in the stone and its light */

/* ----- geometry helpers ----- */
const swordTint = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t);
/* Joins [geometry, colour] parts into one vertex-coloured, flat-shaded geometry. A colour may be a function of (normalY, x, y, z). */
const swordMerge = (parts) => {
  const pos = [],
    col = [],
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    tone = new T.Color();
  for (const [g, color] of parts) {
    const flat = g.index ? g.toNonIndexed() : g,
      p = flat.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1);
      c.fromBufferAttribute(p, i + 2);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      if (typeof color == 'function') {
        const x = (a.x + b.x + c.x) / 3,
          y = (a.y + b.y + c.y) / 3,
          z = (a.z + b.z + c.z) / 3;
        b.sub(a);
        c.sub(a);
        b.cross(c).normalize();
        tone.copy(color(b.y, x, y, z));
      } else tone.set(color);
      for (let k = 0; k < 3; k++) col.push(tone.r, tone.g, tone.b);
    }
    if (flat !== g) flat.dispose();
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
};
/* A square bar from a to b, used for every carved line */
const swordAim = new T.Object3D();
const swordBar = (a, b, w, d = w) => {
  const g = box(w, d, hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + w * 0.8);
  swordAim.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  swordAim.up.set(0, abs(b[1] - a[1]) > abs(b[2] - a[2]) ? 0 : 1, abs(b[1] - a[1]) > abs(b[2] - a[2]) ? 1 : 0);
  swordAim.lookAt(b[0], b[1], b[2]);
  swordAim.updateMatrix();
  return g.applyMatrix4(swordAim.matrix);
};
/* Rune alphabet: strokes on a grid 2 wide and 3 high */
const SWORD_RUNES = [
  [
    [1, 0, 1, 3],
    [1, 3, 2, 2],
    [1, 1.6, 0, 2.4],
  ],
  [
    [0, 0, 1, 1.5],
    [1, 1.5, 2, 0],
    [1, 1.5, 1, 3],
  ],
  [
    [0, 3, 2, 2],
    [2, 2, 0, 1],
    [0, 1, 2, 0],
  ],
  [
    [0, 0, 0, 3],
    [0, 3, 2, 1.5],
    [2, 1.5, 0, 0.6],
  ],
  [
    [1, 3, 0, 1.6],
    [0, 1.6, 1, 0.3],
    [1, 0.3, 2, 1.6],
    [2, 1.6, 1, 3],
  ],
  [
    [0, 0, 2, 3],
    [0, 3, 1, 1.5],
    [1.4, 0, 2, 0.8],
  ],
];
const swordRune = (n, x, y, z, size, w) =>
  SWORD_RUNES[n % 6].map(([a, b, c, d]) =>
    swordBar([x + (a - 1) * size, y + (b - 1.5) * size, z], [x + (c - 1) * size, y + (d - 1.5) * size, z], w),
  );
/* A flat plate cut from an outline, centred on z */
const swordPlate = (pts, depth, flip = 1) => {
  const g = new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x * flip, y))), {
    depth,
    bevelEnabled: false,
  });
  g.translate(0, 0, -depth / 2);
  return g;
};
const swordPair = (pts, depth, color) => [1, -1].map((s) => [swordPlate(pts, depth, s), color]);

/* ----- the blade ----- */
const SWORD_BASE = 0.34,
  SWORD_TIERS = [
    { len: 1.3, w: 0.105, guard: 1, runes: 3, gold: 0xc08d3e, glow: 0.22, light: 0.25 },
    { len: 1.42, w: 0.115, guard: 1.12, runes: 5, gold: 0xe0aa48, glow: 0.38, light: 0.45 },
    { len: 1.56, w: 0.128, guard: 1.3, runes: 6, gold: 0xf0bf58, glow: 0.55, light: 0.7 },
    { len: 1.7, w: 0.14, guard: 1.46, runes: 7, gold: 0xffd982, glow: 0.75, light: 1 },
  ];
/* Half width and sideways drift of the blade at t (0 guard, 1 tip): a leaf shape that each power bends its own way */
const swordEdge = (t, w, tier, job) => {
  let half = t < 0.06 ? 0.74 : lerp(1, 0.8, smooth(0.08, 0.42, t)) + smooth(0.42, 0.74, t) * 0.2,
    drift = 0;
  if (t > 0.76) half *= (1 - t) / 0.24;
  const k = tier / 3,
    body = smooth(0.06, 0.16, t) * smooth(1, 0.82, t);
  if (job == 'flame') half *= 1 + sin(t * 31) * 0.24 * k * body;
  if (job == 'frost') half *= 1 + (((t * 7) % 1) - 0.4) * 0.34 * k * body;
  if (job == 'storm') drift = (abs(((t * 3) % 2) - 1) - 0.5) * 0.075 * k * body;
  if (job == 'shadow') drift = sin(t * PI) * 0.05 * k - t * t * 0.05 * k;
  if (job == 'nature') half *= 1 + sin(t * PI) * 0.24 * k;
  return [Math.max(half * w, 0.002), drift];
};
const swordBlade = (tier, job, c) => {
  const { len, w } = SWORD_TIERS[tier],
    rows = 22,
    pos = [],
    col = [],
    loops = [],
    th = 0.034 + tier * 0.003;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      [h, x] = swordEdge(t, w, tier, job),
      y = SWORD_BASE + t * len,
      z = th * smooth(1, 0.8, t) + 0.001,
      f = lerp(z * 0.3, z * 1.25, smooth(0.66, 0.78, t));
    loops.push([
      [x + h, y, 0],
      [x + h * 0.46, y, z],
      [x, y, f],
      [x - h * 0.46, y, z],
      [x - h, y, 0],
      [x - h * 0.46, y, -z],
      [x, y, -f],
      [x + h * 0.46, y, -z],
    ]);
  }
  const steel = job == 'shadow' ? 0x8c7bc0 : 0xd3e6e8,
    cut = swordTint(0xffffff, c, 0.12),
    shade = swordTint(steel, c, 0.3),
    groove = swordTint(0x1c3346, c, 0.22 + tier * 0.03),
    lit = swordTint(groove, 0xffffff, 0.12);
  const tone = [shade, groove, lit, cut, shade, groove, lit, cut];
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < 8; j++) {
      const a = loops[i][j],
        b = loops[i + 1][j],
        d = loops[i][(j + 1) % 8],
        e = loops[i + 1][(j + 1) % 8],
        s = tone[j];
      pos.push(...a, ...b, ...d, ...d, ...b, ...e);
      const k = i / rows > 0.72 && (j % 4 == 1 || j % 4 == 2) ? (j % 4 == 1 ? shade : cut) : s;
      for (let q = 0; q < 6; q++) col.push(k.r, k.g, k.b);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
};
/* Growths beside the blade from level 10, one silhouette per power */
const SWORD_FINS = {
  none: [
    [0.1, 0.4],
    [0.17, 0.45],
    [0.19, 0.6],
    [0.15, 0.82],
    [0.13, 0.62],
  ],
  flame: [
    [0.1, 0.38],
    [0.2, 0.42],
    [0.25, 0.54],
    [0.2, 0.66],
    [0.23, 0.8],
    [0.14, 0.68],
    [0.15, 0.56],
    [0.1, 0.5],
  ],
  frost: [
    [0.1, 0.38],
    [0.17, 0.4],
    [0.3, 0.66],
    [0.2, 0.58],
    [0.2, 0.86],
    [0.13, 0.62],
  ],
  storm: [
    [0.1, 0.38],
    [0.21, 0.38],
    [0.18, 0.52],
    [0.27, 0.52],
    [0.16, 0.84],
    [0.18, 0.6],
    [0.1, 0.6],
  ],
  shadow: [
    [0.09, 0.5],
    [0.2, 0.55],
    [0.29, 0.5],
    [0.31, 0.38],
    [0.36, 0.54],
    [0.28, 0.67],
    [0.1, 0.64],
  ],
  grave: [
    [0.1, 0.4],
    [0.24, 0.36],
    [0.33, 0.5],
    [0.34, 0.7],
    [0.26, 0.58],
    [0.17, 0.56],
    [0.1, 0.6],
  ],
  time: [
    [0.1, 0.4],
    [0.22, 0.4],
    [0.22, 0.47],
    [0.14, 0.6],
    [0.22, 0.73],
    [0.22, 0.8],
    [0.1, 0.8],
  ],
  star: [
    [0.1, 0.42],
    [0.16, 0.52],
    [0.34, 0.56],
    [0.16, 0.6],
    [0.13, 0.86],
    [0.1, 0.62],
  ],
  nature: [
    [0.1, 0.4],
    [0.2, 0.42],
    [0.29, 0.54],
    [0.31, 0.72],
    [0.2, 0.66],
    [0.12, 0.54],
  ],
};
const swordFins = (tier, job, c) => {
  if (!tier) return [];
  const pts = SWORD_FINS[job] || SWORD_FINS.none,
    tone = swordTint(c, 0xffffff, 0.3),
    out = [],
    k = [0, 0.72, 1, 1.12][tier];
  out.push(
    ...swordPair(
      pts.map(([x, y]) => [x * k + 0.01, 0.38 + (y - 0.38) * k]),
      0.03,
      tone,
    ),
  );
  if (tier == 3)
    out.push(
      ...swordPair(
        pts.map(([x, y]) => [x * 0.62 + 0.045, 0.86 + (y - 0.38) * 0.62]),
        0.024,
        tone,
      ),
    );
  return out;
};
const swordHilt = (tier, c) => {
  const { guard, gold } = SWORD_TIERS[tier],
    dark = swordTint(gold, 0x3a2010, 0.42),
    parts = [];
  /* the guard is a pair of breaking waves */
  parts.push(
    ...swordPair(
      [
        [0, 0.27],
        [0.12, 0.255],
        [0.25, 0.285],
        [0.35, 0.37],
        [0.365, 0.5],
        [0.3, 0.43],
        [0.27, 0.4],
        [0.25, 0.45],
        [0.19, 0.375],
        [0.1, 0.365],
        [0, 0.39],
      ].map(([x, y]) => [x * guard, y]),
      0.075,
      gold,
    ),
  );
  parts.push([shift(box(0.15, 0.13, 0.13), 0, 0.32, 0), dark]);
  parts.push([shift(cyl(0.036, 0.043, 0.29, 8), 0, 0.135, 0), 0x3a241c]);
  for (let i = 0; i < 6; i++)
    parts.push([
      shift(cyl(0.05, 0.05, 0.026, 8), 0, 0.03 + i * 0.043, 0, 0.0, i % 2 ? 0.3 : 0.24),
      i % 2 ? 0x7d4a30 : 0x643824,
    ]);
  parts.push([shift(cyl(0.062, 0.04, 0.04, 8), 0, -0.02, 0), gold]);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    parts.push([
      swordBar([sin(a) * 0.055, -0.02, cos(a) * 0.055], [sin(a) * 0.078, -0.1, cos(a) * 0.078], 0.022),
      gold,
    ]);
  }
  return swordMerge(parts);
};
/* Everything that shines by itself: runes in the fuller, guard gem, pommel stone */
const swordShine = (tier, job, c) => {
  const { len, runes, w } = SWORD_TIERS[tier],
    ink = swordTint(c, 0xffffff, 0.55),
    parts = [];
  for (let i = 0; i < runes; i++) {
    const t = 0.13 + i * 0.092,
      x = swordEdge(t, w, tier, job)[1];
    for (const z of [0.026, -0.026])
      for (const g of swordRune(i + tier, x, SWORD_BASE + t * len, z, 0.025 + tier * 0.003, 0.016))
        parts.push([g, ink]);
  }
  const facet = (ny, x) => swordTint(c, 0xffffff, clamp(0.3 + ny * 0.25 - x * 3, 0, 0.85));
  const stone = ico(0.07 + tier * 0.006);
  stone.scale(1, 1.15, 1);
  parts.push([shift(stone, 0, -0.085, 0), facet]);
  for (const z of [0.07, -0.07]) parts.push([shift(new T.OctahedronGeometry(0.042 + tier * 0.006), 0, 0.32, z), facet]);
  return swordMerge(parts);
};
/* Soft light around the blade: two crossed cards that fade to black, drawn additively */
const swordHalo = (tier, c) => {
  const { len, w } = SWORD_TIERS[tier],
    pos = [],
    col = [],
    rows = [
      [-0.12, 0.25, 0],
      [0.02, 0.8, 0.7],
      [0.5, 0.9, 1],
      [0.85, 0.8, 1],
      [1, 0.5, 0.6],
      [1.2, 0.05, 0],
    ],
    out = w * 1.9 + tier * 0.05,
    k = new T.Color(c);
  for (const flat of [1, 0])
    for (let i = 0; i < 5; i++)
      for (const s of [1, -1]) {
        const [a, ra, ia] = rows[i],
          [b, rb, ib] = rows[i + 1],
          y = (v) => SWORD_BASE + v * len,
          p = (r, v) => (flat ? [s * r * out, y(v), 0] : [0, y(v), s * r * out * 0.8]);
        const A = [p(0, a), ia],
          B = [p(ra, a), 0],
          C = [p(0, b), ib],
          D = [p(rb, b), 0];
        for (const [q, m] of [A, B, C, C, B, D]) {
          const n = m * (flat ? 1 : 0.3);
          pos.push(...q);
          col.push(k.r * n, k.g * n, k.b * n);
        }
      }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
};
/* Level 40: splinters of light circling the blade */
const swordSplinters = (c) =>
  swordMerge(
    [0, 1, 2, 3, 4, 5].map((i) => {
      const g = new T.OctahedronGeometry(0.035 + (i % 2) * 0.012);
      g.scale(0.7, 2.2, 0.7);
      return [
        shift(g, sin((i * PI) / 3) * 0.27, 0.75 + i * 0.19, cos((i * PI) / 3) * 0.27),
        swordTint(c, 0xffffff, 0.45),
      ];
    }),
  );

/* ----- putting a sword together ----- */
const swordDress = (g, tier, job) => {
  const q = g.userData.sword,
    c = JOBS[job] ? JOBS[job].c : 0x5fead9,
    wear = (m, geo) => {
      m.geometry.dispose();
      m.geometry = geo;
    };
  const body = swordBlade(tier, job, c),
    fins = swordFins(tier, job, c);
  if (fins.length) {
    const f = swordMerge(fins),
      join = (n) => {
        const a = body.attributes[n].array,
          b = f.attributes[n].array,
          r = new Float32Array(a.length + b.length);
        r.set(a);
        r.set(b, a.length);
        body.setAttribute(n, new T.BufferAttribute(r, 3));
      };
    join('position');
    join('color');
    f.dispose();
  }
  body.computeVertexNormals();
  wear(q.blade, body);
  wear(q.hilt, swordHilt(tier, c));
  wear(q.shine, swordShine(tier, job, c));
  wear(q.halo, swordHalo(tier, c));
  q.blade.material.emissive.copy(swordTint(0x000000, c, 0.2 + tier * 0.02));
  q.halo.material.color.setScalar(SWORD_TIERS[tier].glow);
  q.splinters.visible = tier == 3;
  wear(q.splinters, swordSplinters(c));
  return g;
};
const makeSword = () => {
  const g = new T.Group(),
    none = () => new T.BufferGeometry();
  const blade = mesh(none(), M(0xffffff, { vertexColors: true, specular: 0x9fc4cc, shininess: 40 }), 0, 0, 0, g),
    hilt = mesh(none(), M(0xffffff, { vertexColors: true, specular: 0x554422, shininess: 25 }), 0, 0, 0, g);
  const shine = mesh(none(), glow(0xffffff, { vertexColors: true }), 0, 0, 0, g),
    splinters = mesh(none(), shine.material, 0, 0, 0, g);
  /* Not flagged transparent, because pose() resets that flag on the man; renderOrder draws it after solid things instead */
  const halo = mesh(
    none(),
    glow(0xffffff, {
      vertexColors: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
    }),
    0,
    0,
    0,
    g,
  );
  halo.renderOrder = 1;
  shine.castShadow = halo.castShadow = splinters.castShadow = false;
  if (!calm)
    splinters.onBeforeRender = () => {
      splinters.rotation.y = perf * 1.4;
    };
  g.userData.sword = { blade, hilt, shine, halo, splinters };
  return swordDress(g, 0, null);
};

/* ----- the shrine ----- */
const shrine = new T.Group();
shrine.position.set(SWORD.x, ground(SWORD.x, SWORD.z), SWORD.z);
island.add(shrine);
const SHRINE_STONES = [
  [34, 1.5],
  [-31, 1.9],
  [64, 2.3],
  [-63, 0.95],
  [97, 2.9],
  [-95, 2.7],
  [130, 3.3],
  [-129, 3.6],
  [159, 4.5],
  [-159, 4.5],
];
{
  const rock = [],
    light = [],
    R = 4.9;
  const roughen = (g, n) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k = round(x * 40) + round(z * 40) * 1.7,
        q = round(y * 40);
      p.setXYZ(i, x + (seed(k, q) - 0.5) * n, y + (seed(q, k + 5) - 0.5) * n, z + (seed(k + 9, q) - 0.5) * n);
    }
    return g;
  };
  /* old stone: pale edges, damp feet, moss wherever rain can settle */
  const old = (base) => (ny, x, y, z) => {
    const c = swordTint(base, 0x5d5566, smooth(1.1, -0.1, y) * 0.5);
    if (ny > 0.3 && y > 0.5 && seed(round(x * 9), round(z * 9)) > 0.2) c.lerp(new T.Color(0x5f9440), 0.8);
    else if (ny < 0.3 && y < 1.1 && seed(x * 5, z * 5 + y) > 0.6) c.lerp(new T.Color(0x5b7f4c), 0.45);
    return c.multiplyScalar(0.9 + seed(x * 3, y * 3 + z) * 0.2);
  };
  const place = (g, a, r, y, lean = 0) => {
    g.rotateX(lean);
    g.rotateY(a);
    g.translate(sin(a) * r, y, cos(a) * r);
    return g;
  };
  SHRINE_STONES.forEach(([deg, h], i) => {
    const a = (deg * PI) / 180,
      arch = i > 7,
      w = arch ? 1.05 : 0.85 + seed(i, 3) * 0.25,
      s = new T.BoxGeometry(w, h, 0.62, 1, 4, 1),
      p = s.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) / h + 0.5,
        f = 1 - t * (arch ? 0.12 : 0.26);
      p.setX(k, p.getX(k) * f);
      p.setZ(k, p.getZ(k) * f);
      if (!arch && t > 0.99) p.setY(k, p.getY(k) + p.getX(k) * (i % 2 ? 0.5 : -0.5));
    }
    const lean = arch ? 0 : -0.05 - seed(i, 7) * 0.06;
    rock.push([place(roughen(s, 0.09), a, R, h / 2 - 0.12, lean), old(i % 2 ? 0x857a86 : 0x978a8c)]);
    solid(SWORD.x + sin(a) * R, SWORD.z + cos(a) * R, 0.6);
    /* runes on the inner face, and on the outer face of the stones that meet you coming from the beach */
    const n = h < 1.2 ? 1 : h < 2.5 ? 2 : h < 4 ? 3 : 4;
    for (let k = 0; k < n; k++) {
      const y = (h * (k + 0.8)) / (n + 0.6) - h / 2;
      for (const f of abs(deg) < 90 ? [-1, 1] : [-1])
        for (const b of swordRune(i + k * 2, 0, y, f * 0.3 * (1 - (y / h + 0.5) * (arch ? 0.12 : 0.26)), 0.14, 0.05))
          light.push([place(b, a, R, h / 2 - 0.12, lean), 0xffffff]);
    }
  });
  /* the high arch stands behind the sword, seen from the beach */
  rock.push([shift(roughen(new T.BoxGeometry(5.1, 0.68, 0.86, 4, 1, 1), 0.12), 0, 4.62, -R * 0.934), old(0x978a8c)]);
  for (let k = 0; k < 5; k++)
    for (const b of swordRune(k + 1, (k - 2) * 0.8, 4.62, -R * 0.934 + 0.45, 0.12, 0.05)) light.push([b, 0xffffff]);
  rock.push([shift(roughen(box(0.8, 0.55, 1.5), 0.12), -3.4, 0.2, 3.0, 0.12, 0.1), old(0x9c9097)]);
  /* flagstones with worn gaps */
  for (const [r0, r1, n] of [
    [1.3, 2.45, 8],
    [2.55, 3.95, 13],
  ])
    for (let i = 0; i < n; i++) {
      if (n > 8 && (i == 3 || i == 10)) continue;
      const a = ((i + 0.04) / n) * PI * 2,
        b = ((i + 0.96) / n) * PI * 2,
        y = seed(i, n) * 0.05 + 0.05,
        q = (t, r) => new T.Vector2(sin(t) * r, -cos(t) * r);
      const g = new T.ExtrudeGeometry(
        new T.Shape([q(a, r0), q(a, r1), q((a + b) / 2, r1 * 1.02), q(b, r1), q(b, r0)]),
        { depth: 0.3, bevelEnabled: false },
      );
      g.rotateX(-PI / 2);
      g.translate(0, y - 0.3, 0);
      rock.push([g, old(i % 3 ? 0xb5a69d : 0xa1949a)]);
    }
  /* the stone that holds the sword */
  rock.push(
    [shift(roughen(cyl(1.02, 1.3, 0.6, 9), 0.1), 0, 0.2, 0), old(0x8d828c)],
    [shift(roughen(cyl(0.62, 0.98, 0.55, 8), 0.1), 0.03, 0.7, -0.02), old(0x9a8e94)],
    [shift(roughen(cyl(0.36, 0.6, 0.35, 7), 0.08), 0, 1.08, 0), old(0xa5999b)],
  );
  /* light leaking out where the blade went in, running down and across the floor */
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2,
      v = (t, r, y) => [sin(a + t) * r, y, cos(a + t) * r],
      line = [
        v(0, 0.04, 1.25),
        v(0.12, 0.34, 1.245),
        v(-0.1, 0.59, 0.95),
        v(0.08, 0.95, 0.44),
        v(-0.04, 1.24, 0.07),
        v(0, 2.5, 0.075),
        v(0.06, 3.9, 0.075),
      ];
    for (let k = 0; k < 6; k++)
      light.push([swordBar(line[k], line[k + 1], k > 3 ? 0.07 : 0.055, k > 3 ? 0.09 : 0.07), 0xffffff]);
  }
  mesh(swordMerge(rock), M(0xffffff, { vertexColors: true }), 0, 0, 0, shrine).receiveShadow = true;
  const veins = mesh(swordMerge(light), glow(0x7df3e4), 0, 0, 0, shrine),
    awake = new T.Color(0x8ffbec),
    asleep = new T.Color(0x4f6f72);
  veins.castShadow = false;
  /* carved shards that float round the sword until it is taken, then settle */
  const slab = [],
    mark = [],
    turn = (g, a, y) => {
      g.rotateY(a);
      g.translate(sin(a) * 1.75, y, cos(a) * 1.75);
      return g;
    };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2,
      y = sin(i * 2.4) * 0.22,
      g = new T.OctahedronGeometry(0.25);
    g.scale(0.8, 1.35, 0.42);
    slab.push([turn(g, a, y), old(0xa89a98)]);
    for (const b of swordRune(i, 0, 0, 0.1, 0.055, 0.028)) mark.push([turn(b, a, y), 0xffffff]);
  }
  const shards = new T.Group();
  shards.position.y = 2.25;
  shrine.add(shards);
  mesh(swordMerge(slab), M(0xffffff, { vertexColors: true }), 0, 0, 0, shards);
  mesh(swordMerge(mark), veins.material, 0, 0, 0, shards).castShadow = false;
  let last = 0,
    mote = 0,
    power = 1;
  veins.onBeforeRender = () => {
    const dt = clamp(perf - last, 0, 0.1),
      on = stuck.visible;
    last = perf;
    power = lerp(power, on ? 1 : 0, 1 - Math.exp(-dt * 1.6));
    veins.material.color.copy(asleep).lerp(awake, power * (calm ? 1 : 0.86 + sin(perf * 2) * 0.14));
    shards.position.y = on ? 2.25 + (calm ? 0 : sin(perf * 0.9) * 0.1) : Math.max(0.12, shards.position.y - dt * 3.5);
    if (!calm) shards.rotation.y += dt * 0.32 * power;
    if (on && !calm && (mote += dt) > 0.16) {
      mote = 0;
      const a = random() * 7,
        r = rnd(0.3, 2.6);
      puff(
        SWORD.x + sin(a) * r,
        shrine.position.y + rnd(0.2, 1.6),
        SWORD.z + cos(a) * r,
        0x8ffbec,
        1,
        0.25,
        0.13,
        2.6,
        -0.35,
      );
    }
  };
}
/* game.js rests the sword at height 2.3, so a lifted holder sets it properly into the taller stone */
const stuckHold = new T.Group();
stuckHold.position.y = 0.95;
shrine.add(stuckHold);
const stuck = makeSword();
stuck.rotation.x = PI;
stuck.position.y = 2.3;
stuck.scale.setScalar(1.7);
stuckHold.add(stuck);
stuck.userData.sword.halo.material.color.setScalar(0.6);

/* ----- the beam: a soft column that always faces the camera and stays behind the sword; game.js drives its opacity ----- */
const beamGlow = (o = {}) =>
  glow(0xffffff, {
    vertexColors: true,
    transparent: true,
    premultipliedAlpha: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: T.DoubleSide,
    ...o,
  });
const beam = (() => {
  const g = new T.PlaneGeometry(6, 64, 20, 20);
  g.translate(0, 32, 0);
  const p = g.attributes.position,
    col = [],
    edge = new T.Color(0x35d9cd),
    core = new T.Color(0xd8fff8),
    c = new T.Color(),
    add = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i) / 64,
      y = 0.5 + v * v * 62,
      x = p.getX(i) / 3,
      thin = lerp(1, 1.35, v);
    p.setY(i, y);
    p.setX(i, x * 3 * thin);
    const soft = Math.exp(-x * x * 5) * smooth(1, 0.75, abs(x)),
      hot = Math.exp(-x * x * 45),
      k = lerp(0.3, 1, smooth(2.5, 6, y)) * smooth(0.4, 1.6, y) * Math.pow(1 - v, 0.8);
    c.copy(edge)
      .multiplyScalar(soft * 2.6)
      .add(add.copy(core).multiplyScalar(hot * 3.6))
      .multiplyScalar(k);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return mesh(g, beamGlow({ opacity: 0.2 }), 0, 0, 0, shrine);
})();
beam.castShadow = false;
beam.onBeforeRender = (r, s, c) => {
  const a = atan2(c.position.x - SWORD.x, c.position.z - SWORD.z);
  beam.rotation.y = a;
  beam.position.set(-sin(a) * 0.8, 0, -cos(a) * 0.8);
  beam.updateMatrixWorld();
};
/* the pool of light at its foot */
{
  const g = new T.CircleGeometry(4.6, 28),
    n = g.attributes.position.count,
    col = [];
  for (let i = 0; i < n; i++) col.push(...(i ? [0, 0, 0] : [0.2, 0.62, 0.58]));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.rotateX(-PI / 2);
  const pool = mesh(g, beamGlow({ polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0.16, 0, beam);
  pool.castShadow = false;
}
solid(SWORD.x, SWORD.z, 1.1);

/* ----- one small light, shared: it sits in the shrine until the sword is lifted, then travels with the player ----- */
const swordLight = new T.PointLight(0x7df3e4, 1.3, 10, 1.6);
swordLight.position.set(SWORD.x, shrine.position.y + 2.4, SWORD.z + 0.9);
scene.add(swordLight);

/* ----- evolution ----- */
const swordTier = (level) => (level >= 40 ? 3 : level >= 25 ? 2 : level >= 10 ? 1 : 0);
let swordKey = '',
  swordOwner = null;
const swordLook = (level, job) => {
  const tier = swordTier(level),
    key = tier + (job || '');
  if (key !== swordKey) {
    /* a burst only when the sword changes in the player's hand, not when a save loads */
    const grew = swordOwner === S && S.sword && run;
    swordKey = key;
    swordDress(blade, tier, job);
    if (grew) {
      const c = JOBS[job] ? JOBS[job].c : 0x7df3e4;
      ring(P.x, P.z, 3 + tier, c, 0.8);
      puff(P.x, P.y + 1.3, P.z, c, calm ? 12 : 40, 4, 0.3, 1, -1);
    }
  }
  swordOwner = S;
  if (S.sword) {
    swordLight.color.set(JOBS[job] ? JOBS[job].c : 0x7df3e4);
    swordLight.intensity = SWORD_TIERS[tier].light;
    swordLight.position.set(P.x + sin(P.a) * 0.8, P.y + 1.3, P.z + cos(P.a) * 0.8);
  } else {
    swordLight.color.set(0x7df3e4);
    swordLight.intensity = 1.3;
    swordLight.position.set(SWORD.x, shrine.position.y + 2.4, SWORD.z + 0.9);
  }
};
