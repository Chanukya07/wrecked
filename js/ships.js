'use strict';
/* ---------- the two ships ----------
   ship(false) is the wreck on the beach, ship(true) is the ship home.
   Both are cut from one hull form: t runs stern (0) to stem (1), v runs keel (0) to rail (1).
   A kit collects coloured triangles, so each ship is a handful of draw calls. */
const shipTime = { value: 0 };
const shipTick = () => {
  if (!calm) shipTime.value = performance.now() / 1000;
};
/* vertex attribute fxs: x = warm self-light (lamps, sun through cloth), y = how much the cloth moves */
const shipFx = (s) => {
  s.uniforms.uT = shipTime;
  s.vertexShader =
    'attribute vec2 fxs;varying float vWarm;uniform float uT;\n' +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvWarm=fxs.x;transformed+=fxs.y*vec3(sin(uT*1.9+position.y*1.4+position.z*.8)*.16,sin(uT*2.7+position.z*2.)*.05,sin(uT*2.3+position.y*1.7)*.09);',
    );
  s.fragmentShader =
    'varying float vWarm;\n' +
    s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*vWarm;',
    );
};
const shipMat = M(0xffffff, { vertexColors: true, side: T.DoubleSide });
shipMat.onBeforeCompile = shipFx;
const shipLampMat = glow(0xffffff, { vertexColors: true, side: T.DoubleSide });
const shipTones = {};
const shipTone = (hex, k = 1) => {
  const c = shipTones[hex] || (shipTones[hex] = new T.Color(hex));
  return [Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)];
};

const shipKit = (baseWarm = 0) => {
  const pos = [],
    col = [],
    fxs = [],
    v = new T.Vector3(),
    one = new T.Matrix4(),
    up = new T.Vector3(0, 1, 0),
    q = new T.Quaternion(),
    e = new T.Euler();
  const k = { at: one.clone() };
  const put = (p, c, w, f) => {
    v.set(p[0], p[1], p[2]).applyMatrix4(k.at);
    pos.push(v.x, v.y, v.z);
    col.push(c[0], c[1], c[2]);
    fxs.push(baseWarm + w, f);
  };
  /* place everything that follows in its own frame */
  k.frame = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
    k.at = new T.Matrix4().compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new T.Vector3(s, s, s));
    return k;
  };
  k.spot = (p) => new T.Vector3(...p).applyMatrix4(k.at).toArray();
  k.tri = (a, b, c, tone, w = 0, f = 0) => {
    const g = (i) => (f.length ? f[i] : f);
    put(a, tone, w, g(0));
    put(b, tone, w, g(1));
    put(c, tone, w, g(2));
  };
  k.quad = (a, b, c, d, tone, w = 0, f = 0) => {
    const g = (i) => (f.length ? f[i] : f);
    k.tri(a, b, c, tone, w, [g(0), g(1), g(2)]);
    k.tri(a, c, d, tone, w, [g(0), g(2), g(3)]);
  };
  /* any three.js geometry, moved and turned */
  k.geo = (g, tone, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, w = 0) => {
    const n = g.index ? g.toNonIndexed() : g,
      p = n.attributes.position,
      m = new T.Matrix4().makeRotationFromEuler(e.set(rx, ry, rz)).setPosition(x, y, z),
      u = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      u.fromBufferAttribute(p, i).applyMatrix4(m);
      put([u.x, u.y, u.z], tone, w, 0);
    }
    n.dispose();
    g.dispose();
  };
  /* a spar, rib or rope between two points */
  k.beam = (a, b, r, tone, r2 = r, n = 4, open = false) => {
    const A = new T.Vector3(...a),
      d = new T.Vector3(...b).sub(A),
      l = d.length();
    if (l < 0.001) return;
    const g = new T.CylinderGeometry(r2, r, l, n, 1, open);
    g.translate(0, l / 2, 0);
    const rot = new T.Quaternion().setFromUnitVectors(up, d.normalize()),
      e2 = new T.Euler().setFromQuaternion(rot);
    k.geo(g, tone, a[0], a[1], a[2], e2.x, e2.y, e2.z);
  };
  k.line = (ps, r, tone, n = 4) => {
    for (let i = 1; i < ps.length; i++) k.beam(ps[i - 1], ps[i], r, tone, r, n);
  };
  k.rope = (a, b, sag = 0, r = 0.028, tone = shipTone(0x8a7350)) => {
    const n = sag ? 7 : 1,
      ps = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      ps.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sin(t * PI) * sag, lerp(a[2], b[2], t)]);
    }
    for (let i = 1; i < ps.length; i++) k.beam(ps[i - 1], ps[i], r, tone, r, 3, true);
    return ps;
  };
  k.done = (p, lamps = [], mat = shipMat) => {
    for (const L of lamps)
      for (let i = 0; i < fxs.length; i += 2) {
        const j = (i / 2) * 3,
          d = (pos[j] - L[0]) ** 2 + (pos[j + 1] - L[1]) ** 2 + (pos[j + 2] - L[2]) ** 2;
        fxs[i] += (L[3] || 0.6) / (1 + d * 3);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('fxs', new T.Float32BufferAttribute(fxs, 2));
    g.computeVertexNormals();
    const o = new T.Mesh(g, mat);
    o.castShadow = mat == shipMat;
    o.receiveShadow = false;
    if (p) p.add(o);
    return o;
  };
  return k;
};

/* what a model leaves on the ground: only its larger faces, drawn in the shadow pass alone */
const shipShade = (o, least) => {
  const p = o.geometry.attributes.position,
    ix = [],
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    if (b.cross(c).length() / 2 > least) ix.push(i, i + 1, i + 2);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', p);
  g.setIndex(ix);
  const s = new T.Mesh(g, shipMat);
  s.castShadow = true;
  o.updateWorldMatrix(true, false);
  s.matrixAutoUpdate = false;
  s.matrix.copy(o.matrixWorld);
  o.castShadow = false;
  isleCast.add(s);
  return s;
};

/* ---------- hull form ---------- */
const shipBeamAt = (t) =>
  t < 0.42
    ? lerp(1.45, 2.25, sin(((t / 0.42) * PI) / 2))
    : 2.25 * Math.pow(Math.max(0, 1 - ((t - 0.42) / 0.58) ** 2.6), 0.8);
const shipRailAt = (t) =>
  2.62 +
  1.15 * Math.max(0, (t - 0.45) / 0.55) ** 2 +
  0.7 * Math.max(0, (0.42 - t) / 0.42) ** 2 +
  smooth(0.29, 0.255, t) * 0.7;
const shipKeelAt = (t) => smooth(0.22, 0, t) * 0.55;
/* a point on the skin: s is the side, off pushes it outward */
const shipSkin = (t, v, s, off = 0) => {
  const low = (1 - v) ** 2,
    k = shipKeelAt(t),
    bow = smooth(0.62, 1, t);
  return [
    lerp(-6 + low * 0.8, 7 - low * 2.9, t),
    k + (shipRailAt(t) - k) * Math.pow(v, 1.18),
    s *
      (shipBeamAt(t) *
        Math.pow(sin((Math.min(1, v * 1.2 + 0.001) * PI) / 2) - Math.max(0, v - 0.84) * 0.55, 0.72 + bow * 0.95) +
        off),
  ];
};
const shipGirth = (t, y) => Math.pow(clamp((y - shipKeelAt(t)) / (shipRailAt(t) - shipKeelAt(t)), 0, 1), 1 / 1.18);
const SHIP_STRAKES = 10;
/* overlapping planks. from/to give each strake its own ends, so a break is jagged */
const shipPlanking = (k, { from = () => 0, to = () => 1, tone, broken = false, gone = () => false }) => {
  const N = SHIP_STRAKES;
  for (const s of [1, -1])
    for (let j = 0; j < N; j++) {
      const a = from(j, s),
        b = to(j, s),
        n = Math.max(2, Math.ceil((b - a) * 26)),
        v0 = j / N,
        v1 = (j + 1) / N;
      for (let i = 0; i < n; i++) {
        let t0 = lerp(a, b, i / n),
          t1 = lerp(a, b, (i + 1) / n);
        if (gone(j, (t0 + t1) / 2, s)) continue;
        /* a snapped plank ends on a slant */
        const cut = broken ? (seed(j + 3, s * 7 + i) - 0.5) * 0.045 : 0,
          u0 = i == 0 && a > 0 ? t0 + cut : t0,
          u1 = i == n - 1 && b < 1 ? t1 + cut : t1;
        const c = tone(j, (t0 + t1) / 2, s),
          A = shipSkin(t0, v0, s, 0.075),
          B = shipSkin(t1, v0, s, 0.075),
          C = shipSkin(u1, v1, s, 0.01),
          D = shipSkin(u0, v1, s, 0.01);
        k.quad(A, B, C, D, c);
        k.quad(
          A,
          B,
          shipSkin(t1, v0, s, -0.01),
          shipSkin(t0, v0, s, -0.01),
          c.map((q) => q * 0.42),
        );
        if (broken) {
          const inn = c.map((q) => q * 0.6),
            A2 = shipSkin(t0, v0, s, -0.08),
            B2 = shipSkin(t1, v0, s, -0.08),
            C2 = shipSkin(u1, v1, s, -0.08),
            D2 = shipSkin(u0, v1, s, -0.08);
          k.quad(A2, B2, C2, D2, inn);
          const raw = shipTone(0xd9b079);
          k.quad(B, C, C2, B2, raw);
          k.quad(A, D, D2, A2, raw);
        }
      }
    }
};
const shipRib = (k, t, top, s, tone, r = 0.12) => {
  const ps = [];
  for (let i = 0; i <= 6; i++) ps.push(shipSkin(t, (top * i) / 6, s, -0.17));
  for (let i = 1; i <= 6; i++)
    k.beam(ps[i - 1], ps[i], r * lerp(1.25, 0.85, i / 6), tone, r * lerp(1.25, 0.85, (i + 1) / 6));
};
/* deck boards follow the curve of the sides */
const shipDeck = (k, from, to, y, tone, lanes = 9) => {
  const half = (t) => shipSkin(t, shipGirth(t, y), 1, -0.06)[2];
  for (let i = 0; i < lanes; i++) {
    const a = from(i),
      b = to(i),
      n = Math.max(1, Math.ceil((b - a) * 14)),
      s0 = (i / lanes) * 2 - 1,
      s1 = ((i + 0.94) / lanes) * 2 - 1,
      x = (t) => shipSkin(t, shipGirth(t, y), 1)[0];
    for (let j = 0; j < n; j++) {
      const t0 = lerp(a, b, j / n),
        t1 = lerp(a, b, (j + 1) / n);
      k.quad(
        [x(t0), y, half(t0) * s0],
        [x(t1), y, half(t1) * s0],
        [x(t1), y, half(t1) * s1],
        [x(t0), y, half(t0) * s1],
        tone(i, j),
      );
    }
  }
  return half;
};
const shipRail = (k, t0, t1, tone, r = 0.1) => {
  for (const s of [1, -1]) {
    const n = Math.ceil((t1 - t0) * 24);
    for (let i = 0; i < n; i++)
      k.beam(shipSkin(lerp(t0, t1, i / n), 1, s, 0.02), shipSkin(lerp(t0, t1, (i + 1) / n), 1, s, 0.02), r, tone);
  }
};
const shipTransom = (k, tone) => {
  const N = SHIP_STRAKES;
  for (let j = 0; j < N; j++)
    k.quad(
      shipSkin(0, j / N, -1, 0.05),
      shipSkin(0, j / N, 1, 0.05),
      shipSkin(0, (j + 1) / N, 1),
      shipSkin(0, (j + 1) / N, -1),
      tone(j),
    );
};
/* square sail hanging from y=0 in the frame, normal along +x. keep() leaves holes, hang() sets each column's length */
const shipSail = (
  k,
  { top, foot, h, belly, tone, warm = 0.2, flap = 0.5, nu = 8, nv = 7, keep = () => true, hang = () => 1 },
) => {
  const at = (u, v) => [
    belly * Math.pow(Math.max(0, cos(u * PI)), 0.7) * sin(PI * (0.1 + v * 0.75)),
    -h * (v - v ** 3 * 0.16 * Math.max(0, cos(u * PI))),
    lerp(top, foot, v) * u,
  ];
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      if (!keep(i, j)) continue;
      const u0 = i / nu - 0.5,
        u1 = (i + 1) / nu - 0.5,
        v0 = j / nv,
        v1 = (j + 1) / nv,
        L = hang(i),
        Q = hang(i + 1);
      k.quad(at(u0, v0 * L), at(u1, v0 * Q), at(u1, v1 * Q), at(u0, v1 * L), tone(i, j), warm, [
        v0 * flap,
        v0 * flap,
        v1 * flap,
        v1 * flap,
      ]);
    }
  return at;
};
const shipBarrel = (k, x, y, z, rx, ry, rz, s = 1, tone = 0x9a6538) => {
  const o = k.at.clone();
  k.at = o
    .clone()
    .multiply(
      new T.Matrix4().compose(
        new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
        new T.Vector3(s, s, s),
      ),
    );
  for (const [a, b, h, m, c] of [
    [0.33, 0.42, 0.34, -0.36, tone],
    [0.42, 0.42, 0.4, 0, tone],
    [0.42, 0.33, 0.34, 0.36, tone],
  ])
    k.geo(cyl(b, a, h, 10), shipTone(c, 0.9 + m * 0.2), 0, m, 0);
  for (const m of [-0.4, -0.18, 0.18, 0.4])
    k.geo(cyl(0.425 - abs(m) * 0.08, 0.425 - abs(m) * 0.08, 0.07, 10), shipTone(0x4a4a50), 0, m, 0);
  k.at = o;
};
const shipCrate = (k, x, y, z, rx, ry, rz, s = 1) => {
  const o = k.at.clone();
  k.at = o
    .clone()
    .multiply(
      new T.Matrix4().compose(
        new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
        new T.Vector3(s, s, s),
      ),
    );
  k.geo(box(0.86, 0.86, 0.86), shipTone(0xa8743f));
  const f = shipTone(0xd6a164),
    h = 0.45;
  for (const a of [-h, h])
    for (const b of [-h, h]) {
      k.geo(box(1, 0.13, 0.13), f, 0, a, b);
      k.geo(box(0.13, 1, 0.13), f, a, 0, b);
      k.geo(box(0.13, 0.13, 1), f, a, b, 0);
    }
  for (const z of [-h, h]) k.beam([-0.4, -0.4, z], [0.4, 0.4, z], 0.06, f);
  k.at = o;
};
const shipCoil = (k, x, y, z, r = 0.42) => {
  for (let i = 0; i < 3; i++)
    k.geo(new T.TorusGeometry(r - i * 0.05, 0.055, 4, 12), shipTone(0xb79a68, 1 - i * 0.08), x, y + i * 0.1, z, PI / 2);
};

/* ---------- the wreck ---------- */
const shipWrecked = (g) => {
  const k = shipKit(0.32),
    old = shipTone(0x54392a),
    pale = shipTone(0xd9b079);
  const worn = (j, t, s) => {
    const n = 0.86 + seed(j * 3.1 + floor(t * 7 + j * 0.37), s * 5) * 0.3,
      c = j < 3 ? 0x47614f : j == 7 ? 0x2f7c80 : j == 9 ? 0xa5503a : 0x94694a;
    return shipTone(c, n);
  };
  const board = (i, j) => shipTone(0xb58c5e, 0.72 + seed(i, j + 4) * 0.32);
  /* stern half: upright enough to keep its mast, its torn mouth open to the beach */
  k.frame(-1.2, -0.35, 0, -0.2, 0, -0.1);
  const rip = (j, s) => 0.47 + (s < 0 ? -0.12 : 0.03) + (seed(j, s * 9 + 2) - 0.5) * 0.15 - (j > 6 ? 0.03 : 0);
  shipPlanking(k, {
    to: rip,
    tone: worn,
    broken: true,
    gone: (j, t, s) =>
      s < 0 && ((j == 5 && t > 0.17 && t < 0.29) || (j == 6 && t > 0.2 && t < 0.25) || (j == 3 && t > 0.3 && t < 0.36)),
  });
  shipTransom(k, (j) => worn(j, 0.02, 1));
  for (let t = 0.07; t < 0.68; t += 0.062)
    for (const s of [1, -1])
      shipRib(
        k,
        t,
        t < 0.42 ? 0.97 : 0.99 - (t - 0.42) * seed(t * 50, s + 4) * 1.5,
        s,
        t > 0.36 ? shipTone(0xc09a6c) : old,
        0.125,
      );
  for (let i = 0; i < 9; i++) k.beam(shipSkin(i * 0.08, 0, 0, 0), shipSkin((i + 1) * 0.08, 0, 0, 0), 0.17, old);
  shipDeck(
    k,
    () => 0.24,
    (i) => 0.42 + (seed(i, 3) - 0.5) * 0.13,
    1.95,
    board,
  );
  shipDeck(
    k,
    () => 0.01,
    (i) => 0.245 + (seed(i, 8) - 0.5) * 0.03,
    3.05,
    board,
    8,
  );
  for (let i = 0; i < 7; i++) {
    const z = -1.8 + i * 0.6;
    k.geo(
      box(0.09, 1.08, 0.56),
      i == 2 ? shipTone(0x1d1512) : shipTone(0x8a6143, 0.8 + seed(i, 1) * 0.3),
      -2.72,
      2.5,
      z,
    );
  }
  for (const t of [0.3, 0.36, 0.42])
    k.beam(shipSkin(t, shipGirth(t, 1.85), 1, -0.1), shipSkin(t, shipGirth(t, 1.85), -1, -0.1), 0.1, old);
  shipRail(k, 0, 0.24, pale, 0.09);
  shipRail(k, 0.3, 0.38, pale, 0.09);
  /* stern windows, blind now */
  for (const z of [-0.85, 0, 0.85]) {
    k.geo(box(0.12, 0.74, 0.6), shipTone(0xc79a5a), -6.02, 2.75, z, 0, 0, 0.12);
    k.geo(box(0.14, 0.54, 0.4), shipTone(0x14282c), -6.03, 2.75, z, 0, 0, 0.12);
  }
  k.geo(box(0.7, 2.1, 0.12), old, -6.05, 0.9, 0, 0, 0.25, 0.1);
  /* mast: snapped, its top hanging in its own rigging */
  const foot = [-1.1, 0.3, 0],
    neck = [-0.35, 8.3, -0.15];
  k.beam(foot, neck, 0.25, shipTone(0x7a563b), 0.17, 7);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    k.beam(
      [neck[0] + cos(a) * 0.09, neck[1] - 0.1, neck[2] + sin(a) * 0.09],
      [neck[0] + cos(a) * 0.17, neck[1] + 0.45 + seed(i, 6) * 0.75, neck[2] + sin(a) * 0.17],
      0.07,
      pale,
      0.008,
      3,
    );
  }
  for (const y of [2.6, 5.2]) {
    const t = (y - 0.3) / 8;
    k.geo(cyl(0.27, 0.27, 0.18, 8), shipTone(0x3d3a3c), lerp(foot[0], neck[0], t), y, lerp(foot[2], neck[2], t));
  }
  const base = k.at.clone(),
    inside = (x, y, z, rx, ry, rz) =>
      (k.at = base
        .clone()
        .multiply(
          new T.Matrix4().compose(
            new T.Vector3(x, y, z),
            new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
            new T.Vector3(1, 1, 1),
          ),
        ));
  /* the main sail in rags on a yard that has slipped its lifts */
  inside(-0.38, 7.15, -0.2, 0.3, 0.62, 0);
  k.beam([0.18, 0, -2.75], [0.18, 0, 2.55], 0.1, shipTone(0x6b4a33), 0.075, 6);
  const rag = [0.62, 0.95, 0.5, 0.78, 1, 0.7, 0.36, 0.52, 0.86, 0.44, 0.3];
  shipSail(k, {
    top: 4.9,
    foot: 4.3,
    h: 4.3,
    belly: 0.75,
    nu: 10,
    nv: 8,
    warm: 0.34,
    flap: 1,
    tone: (i, j) =>
      (i == 3 || i == 6) && j < 7
        ? shipTone(0xc4644a, 0.92 + seed(i, j) * 0.12)
        : shipTone(0xf1dfbd, 0.86 + seed(i, j) * 0.16),
    hang: (i) => rag[i],
    keep: (i, j) => !((i == 2 && j > 2 && j < 5) || (i == 7 && j == 2) || (i == 5 && j == 5) || (i == 8 && j > 5)),
  });
  for (const [z, l] of [
    [-2.6, 3.4],
    [2.4, 2.5],
    [0.9, 3.7],
  ])
    k.rope([0.1, 0, z], [0.35, -l, z * 0.86], 0, 0.026);
  k.at = base;
  /* fallen topmast, still tied on */
  const tip = [4.9, -0.15, -3.3],
    hinge = [0.15, 7.35, -0.5];
  k.beam([0.5, 5.7, -0.75], tip, 0.13, shipTone(0x7a563b), 0.09, 6);
  k.rope(neck, [0.5, 5.7, -0.75], 0.25, 0.04);
  k.rope(hinge, [1.7, 4.2, -1.6], 0.5, 0.03);
  k.beam([2.2, 3.9, -3.1], [2.9, 2.1, 0.4], 0.075, shipTone(0x6b4a33), 0.06, 5);
  /* what is left of the shrouds */
  for (const s of [1, -1])
    for (let i = 0; i < 4; i++) {
      const t = 0.27 + i * 0.035,
        a = shipSkin(t, 1, s, 0.05);
      if (s < 0 && i == 3) k.rope(neck, [a[0] + 1.6, a[1] + 1.2, a[2] - 0.3], 0.7);
      else k.rope([neck[0] - 0.05, neck[1] - 0.35, neck[2]], a);
    }
  for (let i = 1; i < 9; i++) {
    const f = i / 10,
      r = (t, s) => {
        const a = shipSkin(t, 1, s, 0.05);
        return [lerp(a[0], neck[0] - 0.05, f), lerp(a[1], neck[1] - 0.35, f), lerp(a[2], neck[2], f)];
      };
    if (i != 4) k.rope(r(0.27, 1), r(0.375, 1), 0, 0.02);
    if (i < 3 || i > 5) k.rope(r(0.27, -1), r(0.34, -1), 0, 0.02);
  }
  k.rope([neck[0], neck[1] - 0.4, neck[2]], shipSkin(0, 1, 0, 0), 0.2);
  /* bow half: thrown up the sand, stem to the sky */
  k.frame(4.1, -1, -1.5, -0.45, -0.5, 0.27);
  const rip2 = (j, s) => 0.7 + (s < 0 ? 0.06 : -0.03) + (seed(j, s * 4 + 11) - 0.5) * 0.12;
  shipPlanking(k, { from: rip2, tone: worn, broken: true, gone: (j, t, s) => s < 0 && j == 5 && t > 0.8 && t < 0.86 });
  for (let t = 0.6; t < 0.95; t += 0.062)
    for (const s of [1, -1])
      shipRib(k, t, t < 0.68 ? 0.6 + seed(t * 40, s + 8) * 0.38 : 0.95, s, t < 0.78 ? shipTone(0xc09a6c) : old, 0.12);
  for (let i = 0; i < 9; i++) k.beam(shipSkin(1, i / 9, 0), shipSkin(1, (i + 1) / 9, 0), 0.13, old);
  for (let i = 0; i < 5; i++)
    k.beam(shipSkin(0.56 + i * 0.088, 0, 0), shipSkin(0.56 + (i + 1) * 0.088, 0, 0), 0.17, old);
  shipDeck(
    k,
    (i) => 0.74 + (seed(i, 5) - 0.5) * 0.1,
    () => 0.95,
    2.35,
    board,
    7,
  );
  shipRail(k, 0.76, 1, pale, 0.09);
  k.beam([5.3, 2.9, 0], [8.5, 4.9, 0], 0.17, shipTone(0x7a563b), 0.11, 6);
  for (let i = 0; i < 4; i++)
    k.beam(
      [8.45, 4.87, cos(i * 1.6) * 0.06],
      [8.8 + seed(i, 2) * 0.5, 5.15 + sin(i * 1.6) * 0.15, cos(i * 1.6) * 0.12],
      0.05,
      pale,
      0.006,
      3,
    );
  k.rope([8.2, 4.7, 0], [6.2, 1.2, -0.6], 0.3);
  k.rope([7.4, 4.2, 0], [5.2, 3.6, -1.3], 0.5);
  const o = k.done(g);
  o.onBeforeRender = shipTick;
};

/* cargo, rope and prints lie on the real sand, so they are laid in world space */
const shipLitter = () => {
  const k = shipKit(0.2),
    at = (x, z, up = 0) => [x, ground(x, z) + up, z];
  const crate = (x, z, s, ry, tilt = 0.12) => {
      const p = at(x, z, 0.38 * s);
      shipCrate(k, ...p, tilt, ry, tilt * 0.7, s);
    },
    keg = (x, z, ry, up = false, s = 1.15) => {
      const p = at(x, z, (up ? 0.42 : 0.3) * s);
      shipBarrel(k, ...p, up ? 0.1 : PI / 2, up ? 0 : 0, up ? 0.12 : ry, s);
    };
  crate(-9.6, 92.6, 1.25, 0.4);
  crate(-8.2, 92.2, 0.95, 1.1, 0.3);
  crate(-9.2, 92.5, 0.8, 0.8);
  crate(-3.3, 90.8, 1, 0.2, -0.25);
  crate(-14.6, 90.6, 1.1, 0.9, 0.2);
  {
    const p = at(-9.1, 92.5, 1.55);
    shipCrate(k, ...p, 0, 0.7, 0, 0.75);
  }
  keg(-11.5, 91.4, 0.7);
  keg(-7, 91.2, 2.1);
  keg(-6.9, 93, 0, true);
  keg(-1.2, 88.7, 1.2);
  keg(-13.1, 92.2, 0, true);
  /* a crate burst open, fruit rolling inland */
  for (let i = 0; i < 12; i++) {
    const x = -3 + seed(i, 1) * 3.4,
      z = 90.3 - seed(i, 2) * 3.2;
    k.geo(ico(0.13), shipTone(i % 3 ? 0xf0913a : 0xd9573a), ...at(x, z, 0.1));
  }
  /* broken planks, thickest near the hull, thinning toward the light */
  for (let i = 0; i < 34; i++) {
    const f = seed(i, 9),
      x = lerp(-14, 2.5, f) + (seed(i, 3) - 0.5) * 5,
      z = lerp(94.5, 85, f * f) + (seed(i, 4) - 0.5) * 3.6;
    if (near(START, x, z) < 1.6) continue;
    const l = 0.7 + seed(i, 5) * 1.9,
      a = seed(i, 6) * 3,
      dx = (cos(a) * l) / 2,
      dz = (sin(a) * l) / 2,
      A = at(x - dx, z - dz, 0.02),
      B = at(x + dx, z + dz, 0.04 + seed(i, 7) * 0.05);
    const c = shipTone(i % 5 == 0 ? 0x2f7c80 : i % 3 ? 0x94694a : 0xb58c5e, 0.8 + seed(i, 8) * 0.35);
    const n = [-sin(a) * 0.15, 0, cos(a) * 0.15],
      T0 = [A[0] - n[0], A[1], A[2] - n[2]],
      T1 = [A[0] + n[0], A[1], A[2] + n[2]],
      E0 = [B[0] - n[0], B[1], B[2] - n[2]],
      E1 = [B[0] + n[0], B[1], B[2] + n[2]],
      up = (p) => [p[0], p[1] + 0.09, p[2]];
    k.quad(up(T0), up(T1), up(E1), up(E0), c);
    k.quad(
      T0,
      up(T0),
      up(E0),
      E0,
      c.map((q) => q * 0.55),
    );
    k.quad(
      T1,
      up(T1),
      up(E1),
      E1,
      c.map((q) => q * 0.55),
    );
    k.quad(E0, E1, up(E1), up(E0), shipTone(0xd9b079));
    k.quad(T0, T1, up(T1), up(T0), shipTone(0xd9b079));
  }
  /* ropes snake over the sand */
  const snake = (x, z, a, n, r) => {
    const ps = [];
    for (let i = 0; i < n; i++) {
      ps.push(at(x, z, 0.05));
      const b = a + sin(i * 0.8 + r) * 1.15;
      x += cos(b) * 0.36;
      z += sin(b) * 0.36;
    }
    k.line(ps, 0.05, shipTone(0xb79a68), 4);
  };
  snake(-10.2, 93.6, -0.9, 20, 1);
  snake(-5.6, 92.4, -0.5, 15, 3);
  {
    const p = at(-5.4, 90.2, 0.05);
    shipCoil(k, ...p, 0.5);
  }
  {
    const p = at(-12.4, 89.6, 0.05);
    shipCoil(k, ...p, 0.4);
  }
  /* ship's wheel, half buried */
  {
    const p = at(-6.6, 88.6, 0.35),
      o = k.at;
    k.at = new T.Matrix4().compose(
      new T.Vector3(...p),
      new T.Quaternion().setFromEuler(new T.Euler(-0.5, -0.5, 0.3)),
      new T.Vector3(1, 1, 1),
    );
    k.geo(new T.TorusGeometry(0.72, 0.075, 5, 14), shipTone(0xa8743f));
    k.geo(cyl(0.16, 0.16, 0.16, 8), shipTone(0xd6a164), 0, 0, 0, PI / 2);
    for (let i = 0; i < 8; i++) {
      if (i == 2) continue;
      const a = (i * PI) / 4;
      k.beam([0, 0, 0], [cos(a) * 1.02, sin(a) * 1.02, 0], 0.045, shipTone(0xa8743f));
    }
    k.at = o;
  }
  /* anchor and chain by the bow */
  {
    const p = at(-1.4, 94.6, 0.12),
      o = k.at,
      c = shipTone(0x55595f);
    k.at = new T.Matrix4().compose(
      new T.Vector3(...p),
      new T.Quaternion().setFromEuler(new T.Euler(-1.25, 0.7, 0.1)),
      new T.Vector3(1, 1, 1),
    );
    k.beam([0, -0.9, 0], [0, 1.1, 0], 0.1, c);
    k.geo(new T.TorusGeometry(0.2, 0.055, 5, 9), c, 0, 1.3, 0);
    k.beam([-0.55, 0.85, 0], [0.55, 0.85, 0], 0.07, shipTone(0x7a563b));
    k.line(
      [
        [-0.85, -0.3, 0],
        [-0.6, -0.75, 0],
        [0, -0.98, 0],
        [0.6, -0.75, 0],
        [0.85, -0.3, 0],
      ],
      0.09,
      c,
    );
    for (const s of [-1, 1]) k.geo(cone(0.2, 0.42, 4), c, s * 0.88, -0.2, 0);
    k.at = o;
    for (let i = 0; i < 9; i++) {
      const q = at(-2 - i * 0.27, 95.4 + sin(i * 0.9) * 0.25, 0.06);
      k.geo(new T.TorusGeometry(0.13, 0.04, 4, 7), c, ...q, i % 2 ? PI / 2 : 0.5, i * 0.4, 0);
    }
  }
  /* wet prints from the hull to where he wakes: steps, then a crawl */
  const wet = shipTone(0x8f6a45),
    A = [-6.6, 93.6],
    B = [START.x - 0.4, START.z + 0.5],
    L = hypot(B[0] - A[0], B[1] - A[1]),
    ux = (B[0] - A[0]) / L,
    uz = (B[1] - A[1]) / L,
    mark = (x, z, l, w) => {
      const c = (a, b) => at(x + ux * a - uz * b, z + uz * a + ux * b, 0.045);
      k.quad(c(-l, -w * 0.7), c(l * 0.7, -w), c(l, 0), c(-l * 0.6, w * 0.8), wet);
      k.tri(c(l * 0.7, -w), c(l, 0), c(l * 0.7, w), wet);
    };
  for (let i = 0; i * 0.62 < L * 0.62; i++) {
    const d = i * 0.62,
      s = i % 2 ? 0.2 : -0.2;
    mark(A[0] + ux * d - uz * s + sin(i * 0.7) * 0.1, A[1] + uz * d + ux * s, 0.2, 0.11);
  }
  for (let i = 0; i < 8; i++) {
    const d = L * lerp(0.64, 0.97, i / 8);
    mark(A[0] + ux * d, A[1] + uz * d, 0.26, 0.2);
    const s = i % 2 ? 0.42 : -0.42;
    mark(A[0] + ux * d - uz * s, A[1] + uz * d + ux * s, 0.13, 0.1);
  }
  const o = k.done(island);
  o.receiveShadow = true;
  return o;
};

/* ---------- the ship home ---------- */
const shipHaloMat = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,236,190,1)');
  r.addColorStop(0.18, 'rgba(255,205,120,.55)');
  r.addColorStop(1, 'rgba(255,150,60,0)');
  x.fillStyle = r;
  x.fillRect(0, 0, 64, 64);
  return new T.PointsMaterial({
    size: 3.4,
    map: new T.CanvasTexture(c),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  });
})();
const shipHome = (g) => {
  const hull = new T.Group();
  g.add(hull);
  const k = shipKit(0.06),
    lit = shipKit(),
    lamps = [],
    dark = shipTone(0x5a3a28),
    gold = shipTone(0xc8923a),
    honey = shipTone(0xb0743e),
    cream = 0xd6c09a,
    coral = 0xcf5c42;
  const lamp = (p, r = 0.15, w = 0.5) => {
    lamps.push([...p, w]);
    lit.geo(ico(r), shipTone(0xffe2a0), ...p);
    k.geo(cone(r * 1.25, r * 1.1, 6), gold, p[0], p[1] + r * 1.35, p[2]);
    k.geo(cyl(r * 0.9, r * 0.9, r * 0.35, 6), gold, p[0], p[1] - r * 1.05, p[2]);
  };
  const paint = (j, t, s) => {
    const n = 0.93 + seed(j * 2.3 + floor(t * 6 + j * 0.41), s * 3) * 0.14;
    return shipTone(j < 3 ? 0x3c5a5e : j == 3 ? cream : j == 7 ? 0x1f8a90 : j == 9 ? 0xc4553c : 0x9a6238, n);
  };
  shipPlanking(k, { tone: paint });
  shipTransom(k, (j) => paint(j, 0.02, 1));
  for (let i = 0; i < 10; i++) k.beam(shipSkin(1, i / 10, 0), shipSkin(1, (i + 1) / 10, 0), 0.13, dark);
  for (let i = 0; i < 12; i++) k.beam(shipSkin(i / 12, 0, 0), shipSkin((i + 1) / 12, 0, 0), 0.17, dark);
  k.geo(box(0.62, 1.9, 0.13), dark, -5.72, 1.1, 0, 0, 0, 0.3);
  shipRail(k, 0, 1, gold, 0.1);
  for (const s of [1, -1])
    for (let i = 0; i < 20; i++)
      k.beam(shipSkin(i / 20, 0.7, s, 0.05), shipSkin((i + 1) / 20, 0.7, s, 0.05), 0.06, gold);
  const board = (i, j) => shipTone(0xdcae74, 0.86 + seed(i, j + 2) * 0.18);
  shipDeck(
    k,
    () => 0.25,
    () => 0.82,
    1.95,
    board,
    11,
  );
  shipDeck(
    k,
    () => 0.01,
    () => 0.262,
    3.05,
    board,
    9,
  );
  shipDeck(
    k,
    () => 0.8,
    () => 0.985,
    2.5,
    board,
    7,
  );
  /* cabin front under the quarterdeck, door ajar with light inside */
  for (let i = 0; i < 8; i++)
    k.geo(box(0.1, 1.1, 0.5), shipTone(0xa86d3d, 0.9 + seed(i, 1) * 0.2), -2.62, 2.5, -1.84 + i * 0.525);
  lit.geo(box(0.06, 0.86, 0.55), shipTone(0xffc873), -2.54, 2.4, 0);
  k.geo(box(0.08, 0.9, 0.56), dark, -2.32, 2.41, -0.52, 0, -0.9, 0);
  for (const z of [-1.2, 1.2]) lit.geo(box(0.06, 0.36, 0.4), shipTone(0xffc873), -2.55, 2.55, z);
  k.beam([-2.62, 3.12, -2], [-2.62, 3.12, 2], 0.09, gold);
  for (let i = 0; i < 6; i++) k.beam([-2.62, 3.1, -1.7 + i * 0.68], [-2.62, 3.62, -1.7 + i * 0.68], 0.05, gold);
  k.beam([-2.62, 3.64, -1.95], [-2.62, 3.64, 1.95], 0.06, gold);
  for (let i = 0; i < 4; i++) k.geo(box(0.26, 0.1, 0.7), honey, -2.4 + i * 0.24, 2.85 - i * 0.25, 1.45);
  /* wheel, hatch, chests */
  k.beam([-3.7, 3.05, 0], [-3.7, 3.75, 0], 0.1, dark);
  k.geo(new T.TorusGeometry(0.42, 0.05, 5, 12), honey, -3.6, 3.95, 0, 0, PI / 2);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 4;
    k.beam([-3.6, 3.95 + cos(a) * 0.62, sin(a) * 0.62], [-3.6, 3.95 - cos(a) * 0.62, -sin(a) * 0.62], 0.03, honey);
  }
  k.geo(box(1.3, 0.22, 1.2), dark, 0.9, 2.05, 0);
  for (let i = 0; i < 4; i++) k.geo(box(0.08, 0.06, 1.1), gold, 0.45 + i * 0.3, 2.18, 0);
  shipBarrel(k, -1.9, 2.45, -1.35, 0, 0, 0, 0.85);
  shipBarrel(k, -1.2, 2.4, -1.6, 0, 0, 0, 0.75);
  shipCrate(k, 2.1, 2.35, -1.35, 0, 0.3, 0, 0.7);
  shipCoil(k, 3.9, 2.02, -0.8, 0.32);
  /* stern: three lit windows and a sun with no name under it */
  for (const z of [-0.82, 0, 0.82]) {
    lit.geo(box(0.06, 0.62, 0.48), shipTone(0xffc873), -6.1, 2.72, z);
    k.geo(box(0.09, 0.76, 0.09), gold, -6.12, 2.72, z - 0.28);
    k.geo(box(0.09, 0.76, 0.09), gold, -6.12, 2.72, z + 0.28);
    k.geo(box(0.09, 0.09, 0.62), gold, -6.12, 3.08, z);
    k.geo(box(0.1, 0.04, 0.5), gold, -6.13, 2.72, z);
    k.geo(box(0.12, 0.1, 0.66), gold, -6.13, 2.36, z);
  }
  k.geo(cyl(0.24, 0.24, 0.1, 12), gold, -6.12, 3.56, 0, 0, 0, PI / 2);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * PI;
    k.beam(
      [-6.12, 3.56 + cos(a) * 0.3, sin(a) * 0.3],
      [-6.12, 3.56 + cos(a) * 0.62, sin(a) * 0.62],
      0.05,
      gold,
      0.01,
      4,
    );
  }
  /* lit ports along each side */
  for (const s of [1, -1])
    for (const t of [0.08, 0.15, 0.36, 0.48, 0.6, 0.72]) {
      const v = t < 0.2 ? 0.66 : 0.53,
        p = shipSkin(t, v, s, 0.1);
      lit.geo(cyl(0.17, 0.17, 0.05, 8), shipTone(0xffc873), ...p, PI / 2);
      k.geo(new T.TorusGeometry(0.2, 0.05, 4, 10), gold, ...p);
    }
  /* gilded curl at the stem */
  {
    const b = shipSkin(1, 1, 0),
      ps = [];
    for (let i = 0; i <= 12; i++) {
      const a = -1.9 + i * 0.5,
        r = 0.62 * (1 - i / 15);
      ps.push([b[0] + 0.35 + cos(a) * r, b[1] - 0.35 + sin(a) * r, 0]);
    }
    k.line(ps, 0.1, gold);
  }
  /* masts, braced yards, full sails */
  const root = [],
    mast = (x, h) => {
      k.beam([x, 1.6, 0], [x - 0.25, h, 0], 0.21, honey, 0.1, 8);
      k.geo(ico(0.15), gold, x - 0.25, h + 0.1, 0);
      root.push([x, h]);
      const y = h * 0.6 + 0.55;
      k.geo(cyl(0.52, 0.4, 0.18, 9), dark, x - 0.14, y, 0);
    };
  const sails = shipKit(0.04),
    yaw = 0.72;
  const sail = (x, y, top, foot, h, belly, sun) => {
    for (const q of [k, sails]) q.frame(x, y, 0, 0, yaw, 0);
    k.beam([0.2, 0, -top / 2 - 0.3], [0.2, 0, top / 2 + 0.3], 0.075, dark, 0.075, 6);
    const pt = shipSail(sails, {
      top,
      foot,
      h,
      belly,
      warm: 0.1,
      flap: 0.28,
      nu: 10,
      nv: 7,
      tone: (i, j) => shipTone(i == 1 || i == 8 ? coral : cream, 0.97 + ((i + j) % 2) * 0.03),
    });
    if (sun) {
      const on = (a, r) => {
        const u = (cos(a) * r) / foot,
          v = 0.52 - (sin(a) * r) / h,
          p = pt(u, v);
        p[0] += 0.05;
        return p;
      };
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * PI * 2,
          b = ((i + 1) / 14) * PI * 2;
        for (let q = 0; q < 3; q++)
          sails.quad(
            on(a, q * 0.24),
            on(b, q * 0.24),
            on(b, (q + 1) * 0.24),
            on(a, (q + 1) * 0.24),
            shipTone(0xf0a63c),
            0.25,
            0.14,
          );
        if (i % 2 == 0)
          sails.tri(on(a - 0.05, 0.86), on(b + 0.05, 0.86), on((a + b) / 2, 1.24), shipTone(0xf0a63c), 0.25, 0.14);
      }
    }
    const ends = [-1, 1].map((s) => k.spot([pt(0.5 * s, 1)[0], -h, (foot / 2) * s]));
    k.frame();
    sails.frame();
    return ends;
  };
  mast(-1.5, 11);
  mast(2.9, 10.2);
  for (const e of [...sail(-1.6, 6.9, 4.9, 5.3, 3.5, 1.35, true), ...sail(2.75, 6.5, 4.6, 4.9, 3.2, 1.25)])
    k.rope(e, [e[0] - 0.5, 2.7, clamp(e[2], -2, 2)], 0, 0.025);
  sail(-1.7, 9.9, 3.4, 4.5, 2.6, 0.95);
  sail(2.65, 9.3, 3.2, 4.2, 2.45, 0.9);
  /* bowsprit, jibs and the after sail */
  const sprit = [10.3, 5, 0];
  k.beam([5.6, 3.1, 0], sprit, 0.17, honey, 0.07, 7);
  const fore = (a, b, c, tone) => {
    const n = 6,
      p = (u, v) => {
        const l = lerp3(a, b, v),
          r = lerp3(a, c, v),
          q = lerp3(l, r, u);
        q[2] -= sin(u * PI) * sin(v * PI * 0.9) * 0.75;
        return q;
      };
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 4; j++)
        sails.quad(
          p(j / 4, i / n),
          p((j + 1) / 4, i / n),
          p((j + 1) / 4, (i + 1) / n),
          p(j / 4, (i + 1) / n),
          shipTone(tone, 0.96 + ((i + j) % 2) * 0.04),
          0.14,
          0.12,
        );
  };
  const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  fore([3.3, 9.2, 0], [9.9, 4.95, 0], [5, 3.9, -0.5], cream);
  fore([3.2, 6.9, 0], [8, 4.15, 0], [4.6, 3.3, -0.45], coral);
  k.beam([-1.6, 3.9, 0], [-6.2, 4.5, -0.5], 0.09, honey, 0.06, 6);
  k.beam([-1.65, 7.2, 0], [-5.3, 8.4, -0.4], 0.08, honey, 0.05, 6);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const p = (u, v) => {
        const q = lerp3(
          lerp3([-1.85, 4.05, 0], [-5.9, 4.6, -0.5], u),
          lerp3([-1.9, 7.15, 0], [-5.1, 8.25, -0.4], u),
          v,
        );
        q[2] -= sin(u * PI) * sin(v * PI) * 0.6;
        return q;
      };
      sails.quad(
        p(i / 5, j / 5),
        p((i + 1) / 5, j / 5),
        p((i + 1) / 5, (j + 1) / 5),
        p(i / 5, (j + 1) / 5),
        shipTone(cream, 0.95 + ((i + j) % 2) * 0.04),
        0.14,
        0.1,
      );
    }
  /* standing rigging with ratlines */
  const rope = shipTone(0x6d5237);
  for (const [x, h] of root)
    for (const s of [1, -1]) {
      const t0 = (x + 5.6) / 13 - 0.045,
        top = [x - 0.17, h * 0.62 + 0.5, 0],
        f = (i) => shipSkin(t0 + i * 0.032, 1, s, 0.08);
      for (let i = 0; i < 4; i++) k.rope(f(i), top, 0, 0.028, rope);
      for (let i = 1; i < 10; i++) k.rope(lerp3(f(0), top, i / 11), lerp3(f(3), top, i / 11), 0, 0.018, rope);
      k.rope([x - 0.15, h * 0.62 + 0.6, 0.45 * s], [x - 0.25, h - 0.2, 0], 0, 0.022, rope);
    }
  const foreTop = [2.65, 10, 0],
    mainTop = [-1.75, 10.8, 0],
    taff = shipSkin(0, 1, 0);
  k.rope(sprit, foreTop, 0.1, 0.028, rope);
  k.rope(foreTop, mainTop, 0.3, 0.028, rope);
  k.rope(mainTop, taff, 0.15, 0.028, rope);
  /* pennant */
  for (let i = 0; i < 6; i++) {
    const w = 0.24 * (1 - i / 6),
      q = 0.24 * (1 - (i + 1) / 6),
      x = -1.78 - i * 0.34;
    sails.quad(
      [x, 10.9 + w, 0],
      [x - 0.34, 10.9 + q, 0],
      [x - 0.34, 10.9 - q, 0],
      [x, 10.9 - w, 0],
      shipTone(coral),
      0.3,
      [i * 0.35, i * 0.35 + 0.35, i * 0.35 + 0.35, i * 0.35],
    );
  }
  /* lanterns: one great stern light, the rails, and strings between the masts */
  k.beam([-5.9, 3.9, 0], [-6.25, 5.05, 0], 0.06, gold);
  lamp([-6.25, 5.28, 0], 0.25, 1);
  for (const s of [1, -1])
    for (const t of [0.2, 0.5, 0.66, 0.84]) {
      const p = shipSkin(t, 1, s, 0.02);
      k.beam(p, [p[0], p[1] + 0.42, p[2]], 0.035, gold);
      lamp([p[0], p[1] + 0.6, p[2]], 0.13);
    }
  lamp([-2.3, 3.35, 0], 0.13);
  {
    const p = shipSkin(1, 1, 0);
    lamp([p[0] + 0.9, p[1] + 0.75, 0], 0.17, 0.9);
  }
  for (const [a, b, sag, n] of [
    [sprit, foreTop, 0.1, 5],
    [foreTop, mainTop, 0.3, 3],
    [mainTop, taff, 0.15, 5],
  ])
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1),
        p = lerp3(a, b, t);
      p[1] -= sin(t * PI) * sag + 0.2;
      lamp(p, 0.1, 0.35);
    }
  /* the way aboard: a railed plank down to the dock */
  const plank = (z0, z1, y0, y1, x) => {
    for (let i = 0; i < 9; i++) {
      const a = i / 9,
        b = (i + 0.86) / 9,
        p = (t, u) => [x + u, lerp(y0, y1, t), lerp(z0, z1, t)];
      k.quad(p(a, -0.42), p(a, 0.42), p(b, 0.42), p(b, -0.42), shipTone(0xdcae74, 0.9 + seed(i, 3) * 0.15));
    }
    for (const u of [-0.42, 0.42]) {
      k.beam([x + u, y0 - 0.05, z0], [x + u, y1 - 0.05, z1], 0.06, dark);
      for (const t of [0.05, 0.5, 0.97])
        k.beam(
          [x + u, lerp(y0, y1, t), lerp(z0, z1, t)],
          [x + u, lerp(y0, y1, t) + 0.55, lerp(z0, z1, t)],
          0.035,
          gold,
        );
      k.rope(
        [x + u, lerp(y0, y1, 0.05) + 0.55, lerp(z0, z1, 0.05)],
        [x + u, lerp(y0, y1, 0.97) + 0.55, lerp(z0, z1, 0.97)],
        0.08,
        0.025,
      );
    }
    lamp([x - 0.42, y1 + 0.7, z1], 0.13);
    lamp([x + 0.42, y1 + 0.7, z1], 0.13);
  };
  plank(-2.15, -4.3, 2.72, 0.86, -0.5);
  k.done(hull, lamps);
  const cloth = sails.done(hull);
  lit.done(hull, [], shipLampMat);
  const hp = new T.BufferGeometry();
  hp.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      lamps.flatMap((l) => l.slice(0, 3)),
      3,
    ),
  );
  hull.add(new T.Points(hp, shipHaloMat));
  /* she rides a slow swell */
  cloth.onBeforeRender = () => {
    shipTick();
    const t = shipTime.value;
    hull.rotation.x = sin(t * 0.7) * 0.012;
    hull.rotation.z = sin(t * 0.5 + 1) * 0.006;
    hull.position.y = sin(t * 0.8) * 0.035;
  };
};

/* a pool of lit water round the hull; it fades out by itself, so it needs no edge */
const shipPool = (g) => {
  const pos = [],
    col = [],
    put = (a, r) => {
      const j = r * (0.94 + seed(floor(a * 9), r * 3) * 0.12),
        k = Math.pow(1 - r, 1.5),
        w = Math.pow(1 - r, 4);
      pos.push(cos(a) * j * 15, 0, sin(a) * j * 10);
      col.push(0.05 * k + 0.5 * w, 0.42 * k + 0.12 * w, 0.46 * k);
    };
  for (let q = 0; q < 6; q++)
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * PI * 2,
        b = ((i + 1) / 36) * PI * 2,
        r = q / 6,
        R = (q + 1) / 6;
      put(a, r);
      put(b, R);
      put(a, R);
      put(a, r);
      put(b, r);
      put(b, R);
    }
  const G = new T.BufferGeometry();
  G.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  G.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const o = new T.Mesh(
    G,
    glow(0xffffff, {
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      fog: false,
    }),
  );
  o.position.y = 0.4;
  g.add(o);
};

const ship = (whole) => {
  const g = new T.Group();
  if (whole) {
    shipHome(g);
    shipPool(g);
  } else shipWrecked(g);
  return g;
};

/* ---------- on the beach ---------- */
const wreck = ship(false);
wreck.position.set(WRECK.x, ground(WRECK.x, WRECK.z - 5) + 0.25, WRECK.z - 5);
wreck.rotation.y = 0.12;
wreck.scale.setScalar(1.5);
island.add(wreck);
const wreckLitter = shipLitter();
shipShade(wreck.children[0], qPhone ? 0.06 : 0.035);
shipShade(wreckLitter, qPhone ? 0.05 : 0.03);
/* round blockers strung along each half, given in the wreck's own frame */
{
  wreck.updateMatrixWorld();
  const v = new T.Vector3();
  for (const [x, z, r] of [
    [-6.2, 0, 2.4],
    [-4.2, 0, 3],
    [-2, 0, 3.1],
    [0.2, 0, 2.7],
    [7, 0.1, 1.6],
    [8.5, 0.8, 1.7],
    [9.8, 1.4, 1],
  ]) {
    v.set(x, 0, z).applyMatrix4(wreck.matrixWorld);
    solid(v.x, v.z, r);
  }
  for (const [x, z, r] of [
    [-9.2, 92.5, 1.1],
    [-14.6, 90.6, 0.7],
    [-3.3, 90.8, 0.6],
  ])
    solid(x, z, r);
}
