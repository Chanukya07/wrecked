'use strict';
/* ---------- prop kit, shared with tower.js ----------
   Collects many small shapes into two merged meshes (stone and light) with colour per face,
   so a whole ring of props costs two draw calls. Colours vary a little from face to face. */
const flUp = new T.Vector3(0, 1, 0);
const flKit = () => {
  const lists = [
      { p: [], c: [] },
      { p: [], c: [] },
    ],
    one = new T.Vector3(1, 1, 1),
    col = new T.Color(),
    eul = new T.Euler(),
    quat = new T.Quaternion();
  let frameM = new T.Matrix4(),
    n = 0;
  const put = (geo, c, m, lit) => {
    const g = geo.index ? geo.toNonIndexed() : geo,
      a = g.attributes.position,
      L = lists[lit ? 1 : 0],
      v = new T.Vector3(),
      w = new T.Matrix4().multiplyMatrices(frameM, m);
    col.set(c);
    n++;
    for (let i = 0; i < a.count; i += 3) {
      const f = lit ? 1 : 0.88 + seed(n, i) * 0.2;
      for (let j = 0; j < 3; j++) {
        v.fromBufferAttribute(a, i + j).applyMatrix4(w);
        L.p.push(v.x, v.y, v.z);
        L.c.push(col.r * f, col.g * f, col.b * f);
      }
    }
    geo.dispose();
    if (g != geo) g.dispose();
  };
  const k = {
    /* one shape: position, rotation, scale (number or [x,y,z]), lit = glowing */
    add(geo, c, p = [0, 0, 0], r = [0, 0, 0], s = 1, lit = false) {
      put(
        geo,
        c,
        new T.Matrix4().compose(
          new T.Vector3(...p),
          quat.setFromEuler(eul.set(...r)),
          s.length ? new T.Vector3(...s) : new T.Vector3(s, s, s),
        ),
        lit,
      );
      return k;
    },
    /* tapered limb from a to b */
    seg(a, b, ra, rb, c, sides = 6, lit = false) {
      const A = new T.Vector3(...a),
        d = new T.Vector3(...b).sub(A),
        h = d.length();
      const g = cyl(rb, ra, h, sides);
      g.translate(0, h / 2, 0);
      put(g, c, new T.Matrix4().compose(A, quat.setFromUnitVectors(flUp, d.divideScalar(h)), one), lit);
      return k;
    },
    /* limb through several points */
    path(ps, ra, rb, c, sides = 6, lit = false) {
      const m = ps.length - 1;
      for (let i = 0; i < m; i++)
        k.seg(ps[i], ps[i + 1], lerp(ra, rb, i / m), lerp(ra, rb, (i + 1) / m), c, sides, lit);
      return k;
    },
    /* run f in a local frame */
    at(x, y, z, ry, s, f) {
      const old = frameM;
      frameM = old
        .clone()
        .multiply(
          new T.Matrix4().compose(
            new T.Vector3(x, y, z),
            new T.Quaternion().setFromAxisAngle(flUp, ry),
            new T.Vector3(s, s, s),
          ),
        );
      f(k);
      frameM = old;
      return k;
    },
    /* local frame on a circle, +z looking at the centre */
    rim(a, r, f, s = 1, y = 0) {
      return k.at(sin(a) * r, y, cos(a) * r, a + PI, s, f);
    },
    /* flat polygon on the ground, points as [x,z] in either order, always facing up */
    poly(ps, c, y = 0, lit = false) {
      let turn = 0;
      ps.forEach(([x, z], i) => {
        const [X, Z] = ps[(i + 1) % ps.length];
        turn += x * Z - X * z;
      });
      if (turn > 0) ps = [...ps].reverse();
      const v = [];
      for (let i = 1; i < ps.length - 1; i++)
        v.push(ps[0][0], y, ps[0][1], ps[i][0], y, ps[i][1], ps[i + 1][0], y, ps[i + 1][1]);
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      put(g, c, new T.Matrix4(), lit);
      return k;
    },
    done(parent, stoneM, litM, shadow = true) {
      const g = new T.Group();
      lists.forEach((L, i) => {
        if (!L.p.length) return;
        const q = new T.BufferGeometry();
        q.setAttribute('position', new T.Float32BufferAttribute(L.p, 3));
        q.setAttribute('color', new T.Float32BufferAttribute(L.c, 3));
        q.computeVertexNormals();
        const o = new T.Mesh(q, i ? litM : stoneM);
        o.matrixAutoUpdate = false;
        o.castShadow = shadow && !i;
        o.receiveShadow = !i;
        g.add(o);
      });
      parent.add(g);
      return g;
    },
  };
  return k;
};

/* ---------- gate to the heart of the island ----------
   A drowned king's face cut into the mountain: the door is his mouth. */
const gate = new T.Group();
gate.position.set(GATE.x, ground(GATE.x, GATE.z + 5), GATE.z);
island.add(gate);
const gateStoneM = M(0xffffff, { vertexColors: true }),
  gateEyeM = glow(0x3a2450),
  gateFlameM = glow(0x3a2450);
{
  const s = 0x5a4a68,
    dark = 0x3a2d47,
    pale = 0x7a6888,
    k = flKit();
  /* rock face, split round the doorway so the door can open inward */
  for (const q of [-1, 1]) {
    k.add(box(7.5, 17, 5), dark, [q * 6.7, 5, -3.2]);
    k.add(box(4.6, 12, 4), s, [q * 11.4, 2.5, -2.6], [0, q * -0.25, 0]);
    /* tusk columns: stacked, tapering drums */
    for (let i = 0; i < 5; i++)
      k.add(
        cyl(1.18 - i * 0.05, 1.3 - i * 0.05, 1.62, 8),
        i % 2 ? s : pale,
        [q * 3.75, 0.5 + i * 1.66, 0.35],
        [0, i * 0.4, 0],
      );
    k.add(cyl(1.75, 1.9, 0.7, 8), pale, [q * 3.75, -0.1, 0.35]);
    k.add(box(2.7, 0.6, 2.7), pale, [q * 3.75, 8.75, 0.35]);
    /* cheek carvings */
    for (let i = 0; i < 4; i++)
      k.add(
        box(2.1 - i * 0.3, 0.28, 0.5),
        pale,
        [q * (6.6 + i * 0.12), 2.2 + i * 1.15, -0.55],
        [0, 0, q * (0.5 - i * 0.1)],
      );
    /* brow, eye socket */
    k.add(box(5.6, 1.3, 2.4), pale, [q * 3.1, 12.7, -0.1], [0.12, 0, q * 0.2]);
    k.add(ico(1.3), 0x1c1226, [q * 2.9, 11, -0.85], [0, 0, 0], [1.25, 0.8, 0.6]);
    /* braziers */
    k.add(cyl(0.34, 0.6, 1.7, 6), dark, [q * 6.4, 0.7, 3.2]);
    k.add(cyl(0.95, 0.45, 0.6, 8), pale, [q * 6.4, 1.8, 3.2]);
    /* hooded guardian leaning on a sword */
    k.at(q * 9.3, -0.6, 1.6, q * -0.35, 1, (g) => {
      g.add(cone(2.2, 7, 7), s, [0, 3.4, 0]);
      g.add(ico(1.45), pale, [0, 6.2, 0.1], [0, 0.4, 0], [1.25, 0.75, 0.9]);
      g.add(cone(1.05, 2.3, 6), pale, [0, 8, 0], [0.16, 0, 0]);
      g.add(ico(0.62), 0x1c1226, [0, 7.5, 0.42]);
      for (const e of [-1, 1])
        g.path(
          [
            [e * 1.45, 6.1, 0.2],
            [e * 1.25, 4.9, 1.3],
            [e * 0.2, 4.7, 1.75],
          ],
          0.46,
          0.3,
          s,
        );
      g.add(box(0.62, 4.7, 0.22), pale, [0, 2.5, 1.8]);
      g.add(box(1.9, 0.3, 0.36), pale, [0, 4.8, 1.8]);
      g.add(cyl(0.13, 0.13, 0.9, 5), dark, [0, 5.3, 1.8]);
    });
  }
  /* lintel, waves and the ship carved over the door */
  k.add(box(10.6, 1.5, 3), s, [0, 9.6, 0.1]);
  for (let i = 0; i < 13; i++)
    k.add(cone(0.42, 0.6, 3), pale, [-4.8 + i * 0.8, 9.25, 1.62], [0, PI / 2, 0], [0.35, 1, 1]);
  k.add(box(1.7, 0.32, 0.3), 0xb39a6a, [0, 9.95, 1.65]);
  k.add(box(0.1, 1, 0.2), 0xb39a6a, [0, 10.4, 1.65]);
  k.add(cone(0.46, 0.8, 3), 0xb39a6a, [0.02, 10.55, 1.65], [0, PI / 2, 0], [0.3, 1, 1]);
  k.add(cone(1, 2.2, 4), pale, [0, 11.2, -0.1], [0, PI / 4, 0]); /* nose */
  k.add(box(11, 3.4, 4), dark, [0, 12, -2.8]);
  k.add(box(13.4, 1.1, 3), s, [0, 14, -1.6]);
  /* broken crown */
  [
    [-5.4, 3],
    [-3.6, 4.4],
    [-1.8, 3.4],
    [0, 6],
    [1.8, 4],
    [3.6, 1.7],
    [5.4, 3.6],
  ].forEach(([x, h], i) => k.add(cone(0.95, h, 4), i % 2 ? s : pale, [x, 14.3 + h / 2, -1.6], [0, PI / 4, x * -0.02]));
  /* recess: floor, ceiling and a stair laid over the rising rock */
  for (let i = 0; i < 8; i++) {
    const z = 0.05 - i * 0.4,
      y = Math.max(...[-2.6, 0, 2.6].map((x) => ground(GATE.x + x, GATE.z + z - 0.42))) - gate.position.y + 0.14;
    k.add(box(5.3, 1.6, 0.42), i % 2 ? s : 0x6a5a78, [0, y - 0.8, z - 0.21]);
    k.add(box(4.6, 0.07, 0.07), 0xffffff, [0, y + 0.01, z], [0, 0, 0], 1, true);
  }
  k.done(gate, gateStoneM, gateEyeM);
}
/* paving that follows the ground */
{
  const k = flKit();
  for (let r = 0; r < 6; r++)
    for (let c = -2; c <= 2; c++) {
      const x = c * 1.55 + (r % 2 ? 0.4 : -0.2),
        z = 1.9 + r * 1.5;
      if (seed(r, c + 9) < 0.12) continue;
      k.add(
        box(1.4, 0.2, 1.35),
        r % 2 ? 0x7a6888 : 0x6a5a78,
        [x, ground(GATE.x + x, GATE.z + z) - gate.position.y - 0.02, z],
        [0, (seed(c, r) - 0.5) * 0.14, 0],
      );
    }
  k.done(gate, gateStoneM, gateEyeM, false);
}
for (const q of [-1, 1]) {
  const e = mesh(ico(0.42), gateEyeM, q * 2.9, 11, -0.05, gate);
  e.scale.set(1.5, 0.55, 0.6);
  e.rotation.z = q * 0.25;
  e.castShadow = false;
}
const gateFlames = [-1, 1].map((q) => {
  const f = mesh(
    merge([
      shift(cone(0.55, 1.6, 5), 0, 0.8, 0),
      shift(cone(0.32, 1, 4), 0.35, 0.5, 0.1),
      shift(cone(0.3, 0.9, 4), -0.32, 0.45, -0.1),
    ]),
    gateFlameM,
    q * 6.4,
    2,
    3.2,
    gate,
  );
  f.castShadow = false;
  return f;
});
/* the light behind the door: game.js colours doorM when the book is yours */
const doorM = glow(0x2b1a3c),
  door = mesh(box(5.6, 8.6, 0.2), doorM, 0, 5.4, -3.15, gate);
door.castShadow = false;
/* two leaves, five runes on each; rune i lights at level i+1 */
const gateLeaves = [-1, 1].map((q) => {
  const g = new T.Group();
  g.position.set(q * 2.72, 0, 0.15);
  gate.add(g);
  const k = flKit(),
    x = -q * 1.36;
  k.add(box(2.68, 8.7, 0.45), 0x4a3c5c, [x, 4.35, 0]);
  for (const y of [0.35, 8.35]) k.add(box(2.68, 0.5, 0.62), 0x7a6888, [x, y, 0]);
  for (const e of [-1.12, 1.12]) k.add(box(0.34, 8.2, 0.6), 0x6a5a78, [x + e, 4.35, 0]);
  for (let i = 0; i < 4; i++) k.add(box(1.9, 0.12, 0.56), 0x6a5a78, [x, 2.12 + i * 1.5, 0]);
  k.add(new T.TorusGeometry(0.36, 0.09, 4, 8), 0xb39a6a, [x - q * 0.86, 4.35, 0.42]);
  k.done(g, gateStoneM, gateEyeM);
  return g;
});
const runes = [],
  gateSigns = [[], []];
for (let i = 0; i < 10; i++) {
  const q = i % 2 ? 1 : -1,
    b = (w, h, x, y, rz = 0) => shift(box(w, h, 0.1), x, y, 0, 0, rz),
    bend = floor(i / 2);
  /* each sign is one stem and a different set of strokes */
  const parts = [b(0.12, 0.95, 0, 0)];
  if (i % 3 != 1) parts.push(shift(box(0.5, 0.12, 0.1), 0.2, 0.28 - bend * 0.06, 0, 0, 0));
  if (i % 3 != 2) parts.push(b(0.5, 0.12, -0.2, -0.2 + bend * 0.08));
  if (i % 2) parts.push(b(0.12, 0.42, 0.42, 0.08));
  if (i > 4) parts.push(b(0.12, 0.42, -0.42, -0.02));
  if (i % 4 == 0) parts.push(b(0.3, 0.3, 0, 0));
  gateSigns[i % 2].push(merge(parts).translate(-q * 1.36, 1.32 + bend * 1.5, 0.29));
  runes.push({ material: { color: new T.Color(0x7a4a86) }, seen: -1 });
}
/* game.js colours each rune through runes[i].material.color. They are drawn as one mesh a leaf, so the colours are copied into its corners */
const gateSignM = glow(0xffffff, { vertexColors: true }),
  gateSignO = gateSigns.map((l, q) => {
    const g = merge(l),
      n = g.attributes.position.count;
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const o = mesh(g, gateSignM, 0, 0, 0, gateLeaves[q]);
    o.castShadow = false;
    let at = 0;
    l.forEach((p, i) => {
      const r = runes[i * 2 + q];
      r.from = at;
      r.to = at += p.attributes.position.count;
      p.dispose();
    });
    return o;
  });
const gateInk = () =>
  runes.forEach((r, i) => {
    const c = r.material.color,
      h = c.getHex();
    if (h == r.seen) return;
    r.seen = h;
    const a = gateSignO[i % 2].geometry.attributes.color;
    for (let k = r.from; k < r.to; k++) a.setXYZ(k, c.r, c.g, c.b);
    a.needsUpdate = true;
  });
const gateLight = new T.PointLight(0xe05bd0, 0, 26, 1.6);
gateLight.position.set(0, 5, 4.5);
gate.add(gateLight);
let gateOpen = 0,
  gateT = 0;
/* runs when the gate is on screen, so the player sees it open */
door.frustumCulled = false;
door.onBeforeRender = () => {
  const dt = clamp(perf - gateT, 0, 0.05);
  gateT = perf;
  gateInk();
  if (!run || hypot(P.x - GATE.x, P.z - GATE.z) > 70) return;
  const lv = clamp(S.lvl / 10, 0, 1),
    w = calm ? 1 : 0.88 + sin(perf * 7) * 0.07 + sin(perf * 11.3) * 0.05;
  if (S.book && gateOpen < 1 && hypot(P.x - GATE.x, P.z - GATE.z) < 24 && !modal) {
    if (!gateOpen) beep(58, 34, 1.8, 'sawtooth', 0.2);
    gateOpen = Math.min(1, gateOpen + dt * 0.42);
  }
  if (!S.book) gateOpen = 0;
  const o = smooth(0, 1, gateOpen);
  gateLeaves[0].rotation.y = o * 1.42;
  gateLeaves[1].rotation.y = -o * 1.42;
  gateEyeM.color.setRGB(0.88, 0.36, 0.82).multiplyScalar(S.book ? 1 : 0.18 + lv * 0.62);
  gateFlameM.color.setRGB(0.95, 0.45, 0.9).multiplyScalar(S.book ? 1 : 0.25 + lv * 0.45);
  const f = S.book ? 1 : 0.25 + lv * 0.5;
  for (const g of gateFlames) g.scale.set(f, f * w * 1.1, f);
  gateLight.intensity = (S.book ? 0.5 + o * 1.1 : lv * 0.6) * w;
  if (o > 0.5 && !modal && random() < dt * 9)
    puff(GATE.x + rnd(-2, 2), gate.position.y + rnd(0.5, 6), GATE.z - 1, 0xe05bd0, 1, 1, 0.28, 1.4, -0.6);
};
solid(-3.6, GATE.z, 2);
solid(3.6, GATE.z, 2);
solid(0, GATE.z - 1.5, 2.8);
for (const q of [-1, 1]) {
  solid(q * 6.4, GATE.z + 3.2, 1);
  solid(q * 9.3, GATE.z + 1.6, 2.2);
}
