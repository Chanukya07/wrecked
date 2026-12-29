'use strict';
/* ---------- the fifty floors ----------
   Everything here is dressing: the arena stays flat and open to radius 23.5, props stand outside it.
   Each realm and each curse is built once, the first time it is needed, then shown or hidden.
   Height is measured from the arena floor, the way up is at -z, the player arrives at +z. */
const slabM = M(0x6f8f4e),
  wallM = M(0x24402f),
  lampM = glow(0x9bd06a),
  slab = mesh(cyl(25, 26, 1.6, 40), slabM, 0, -0.8, 0, tower);
slab.receiveShadow = true;
const inlay = new T.Mesh(new T.RingGeometry(14.75, 15, 64), lampM);
inlay.rotation.x = -PI / 2;
inlay.position.y = 0.03;
tower.add(inlay);
mesh(cyl(24, 15, 46, 20), wallM, 0, -24.5, 0, tower).castShadow = false;

/* Props between the camera and the player dissolve, so the ring never hides a fight. */
const flCut = { value: new T.Vector3(1, 1, 0) };
const flSee = (m) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.flCut = flCut;
    s.fragmentShader =
      'uniform vec3 flCut;\n' +
      s.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\n float far=1./gl_FragCoord.w;if(far<flCut.z){vec2 q=(gl_FragCoord.xy-flCut.xy)/flCut.y*min(1.,far/9.);float n=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));if(length(q)<.62+n*.45)discard;}',
      );
  };
  return m;
};
const flStoneM = flSee(M(0xffffff, { vertexColors: true })),
  flLitM = flSee(glow(0xffffff, { vertexColors: true })),
  flFarM = M(0xffffff, { vertexColors: true }),
  flFarLitM = glow(0xffffff, { vertexColors: true });
const flGlassM = flSee(
  new T.MeshPhongMaterial({
    color: 0xffffff,
    vertexColors: true,
    flatShading: true,
    shininess: 90,
    specular: 0xffffff,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    side: T.DoubleSide,
  }),
);

/* light and air of each realm; "under" is what lies below: height, colour, own light, how rough */
const FLAIR = [
  {
    top: 0x1f4038,
    mid: 0x7f9a63,
    sun: 0xe6f29a,
    dir: [-0.4, 0.3, -0.8],
    hemi: [0xc4dca0, 0x3b3a24, 0.68],
    key: [0xf0eeb0, 0.62],
    crack: [0x33452a, 0x0c1206],
    under: [-9, 0x4a6238, 0x10180a, 1.6],
    step: 0x82906a,
    mote: [0xc8f08a, 0.13, 0.02, 0.25],
    light: 0xb8e87a,
    fog: [36, 125],
  },
  {
    top: 0x1c0a12,
    mid: 0x8e3423,
    sun: 0xffa04a,
    dir: [0.5, 0.08, -0.8],
    hemi: [0xf0a080, 0x4a1c14, 0.62],
    key: [0xffc090, 0.62],
    crack: [0x2c1008, 0x742606],
    under: [-13, 0xd8501c, 0xb03408, 1.2],
    step: 0x6d4a44,
    mote: [0xffa24a, 0.12, 0.2, 0.5],
    light: 0xff7a30,
    fog: [36, 120],
  },
  {
    top: 0x07324a,
    mid: 0x2f8c9c,
    sun: 0xc8fff4,
    dir: [0.15, 0.85, -0.5],
    hemi: [0xa4e6ec, 0x1c4a58, 0.7],
    key: [0xd8fff4, 0.55],
    crack: [0x14505e, 0x06242c],
    under: [-1.5, 0x1d7f8e, 0x06303a, 0.8],
    step: 0x86b0ac,
    mote: [0xc6fff6, 0.12, 0.09, 0.12],
    light: 0x7ff0ea,
    fog: [30, 112],
  },
  {
    top: 0x8a7078,
    mid: 0xdcc194,
    sun: 0xfff4d0,
    dir: [-0.7, 0.22, -0.6],
    hemi: [0xffeccc, 0x6a5440, 0.66],
    key: [0xffe2b0, 0.66],
    crack: [0x5c4a3a, 0x0a0806],
    under: [-8, 0xcdae7c, 0x201808, 2.6],
    step: 0xd9c8a0,
    mote: [0xfff0c8, 0.1, -0.015, 0.5],
    light: 0xffcf80,
    fog: [44, 150],
  },
  {
    top: 0x07040f,
    mid: 0x40205f,
    sun: 0xe05bd0,
    dir: [0.2, 0.2, -0.95],
    hemi: [0xb49ae8, 0x38204e, 0.7],
    key: [0xcfb6ff, 0.55],
    crack: [0x2c1246, 0x4a1668],
    under: [-60, 0x120820, 0x080310, 1],
    step: 0x6d5590,
    mote: [0xdc9cff, 0.11, 0.02, 0.1],
    light: 0xe05bd0,
    fog: [40, 140],
  },
];
/* floor 50: night over open sea, and the dawn that comes when the King falls */
const FLKING = {
  top: 0x0c1836,
  mid: 0x6b4a78,
  sun: 0xffc890,
  dir: [0.12, 0.1, -1],
  hemi: [0xb8b4e8, 0x3a2c50, 0.7],
  key: [0xe0c8ff, 0.58],
  crack: [0x1c2c44, 0x0a1c30],
  under: [-1.3, 0x23486a, 0x081426, 0.9],
  step: 0x7c6c98,
  mote: [0xffd9a0, 0.1, 0.03, 0.1],
  light: 0xffb870,
  fog: [46, 170],
};
const flDay = {
  top: skyU.top.value.clone(),
  mid: skyU.mid.value.clone(),
  sun: skyU.sunC.value.clone(),
  dir: skyU.dir.value.clone(),
  fog: scene.fog.color.clone(),
  near: scene.fog.near,
  far: scene.fog.far,
  h: hemi.color.clone(),
  g: hemi.groundColor.clone(),
  hi: hemi.intensity,
  k: sun.color.clone(),
  ki: sun.intensity,
};
const flHost = new T.Group();
tower.add(flHost);

/* what lies below: moss, lava, water, dunes or nothing */
const flUnderM = M(0x4a6238),
  flUnder = (() => {
    const g = new T.PlaneGeometry(330, 330, 46, 46);
    g.rotateX(-PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, p.getX(i) + (seed(i, 1) - 0.5) * 4);
      p.setZ(i, p.getZ(i) + (seed(i, 2) - 0.5) * 4);
      p.setY(i, seed(i, 4) - 0.5);
    }
    const o = mesh(g, flUnderM, 0, 0, 0, flHost);
    o.castShadow = false;
    return o;
  })();

/* ---------- arena paving ---------- */
const flTiles = [
  /* uneven flagstones and moss */
  (k) => {
    const C = [0x66785a, 0x70806a, 0x5b7048, 0x77876c, 0x4f6b3c];
    let r = 0;
    for (let i = 0; i < 11; i++) {
      const w = i ? 2.05 + seed(i, 4) * 0.5 : 2.2,
        n = i ? Math.max(6, round(((r + w / 2) * 2.5) / 2.3)) : 6;
      for (let j = 0; j < n; j++) {
        const a = ((j + seed(i, 1)) / n) * PI * 2,
          b = a + (PI * 2) / n - 0.09 / (r + 1),
          q = r + 0.1,
          e = Math.min(r + w, 24.7);
        if (q > 24) break;
        const c = C[floor(seed(i * 7, j) * 5)];
        k.poly(
          [
            [sin(a) * q, cos(a) * q],
            [sin(a) * e, cos(a) * e],
            [sin((a + b) / 2) * e * 1.004, cos((a + b) / 2) * e * 1.004],
            [sin(b) * e, cos(b) * e],
            [sin(b) * q, cos(b) * q],
          ],
          c,
          0.012,
        );
      }
      r += w;
    }
  },
  /* basalt hexagons over fire */
  (k) => {
    for (let j = -9; j <= 9; j++)
      for (let i = -10; i <= 10; i++) {
        const x = (i + (j & 1) * 0.5) * 2.75,
          z = j * 2.38;
        if (hypot(x, z) > 23.7) continue;
        const s = 1.4 + seed(i, j) * 0.13,
          c = [0x54403e, 0x4a3736, 0x5e4642][floor(seed(j, i) * 3)];
        k.poly(
          [0, 1, 2, 3, 4, 5].map((q) => [x + sin((q * PI) / 3) * s, z + cos((q * PI) / 3) * s]),
          c,
          0.012,
        );
      }
  },
  /* square marble with worn, sunken corners */
  (k) => {
    for (let j = -7; j <= 7; j++)
      for (let i = -7; i <= 7; i++) {
        const x = i * 3.2,
          z = j * 3.2,
          d = hypot(x, z);
        if (d > 23.2 || (d > 8 && seed(i + 3, j) < 0.09)) continue;
        const s = 1.54,
          q = seed(i, j) < 0.25 ? 0.7 : 0.12,
          c = (i + j) & 1 ? 0x5f9a9c : 0x76aeaa;
        k.poly(
          [
            [x - s, z - s + q],
            [x - s, z + s - 0.1],
            [x - s + 0.1, z + s],
            [x + s - q, z + s],
            [x + s, z + s - q],
            [x + s, z - s + 0.1],
            [x + s - 0.1, z - s],
            [x - s + q, z - s],
          ],
          c,
          0.012,
        );
      }
  },
  /* long ribs laid outward from a spine */
  (k) => {
    for (let j = 0; j < 40; j++) {
      const a = (j / 40) * PI * 2,
        b = a + ((PI * 2) / 40) * 0.9,
        m = (a + b) / 2;
      for (const [r, e] of [
        [3.2, 9.2 + (j % 2) * 1.8],
        [9.5 + (j % 2) * 1.8, 16.4 + (j % 3)],
        [16.8 + (j % 3), 24.6],
      ]) {
        const c = [0xcdb98e, 0xbfa97e, 0xd6c59c][floor(seed(j, r) * 3)];
        k.poly(
          [
            [sin(a) * r, cos(a) * r],
            [sin(a) * e, cos(a) * e],
            [sin(m) * (e + 0.25), cos(m) * (e + 0.25)],
            [sin(b) * e, cos(b) * e],
            [sin(b) * r, cos(b) * r],
          ],
          c,
          0.012,
        );
      }
    }
    k.poly(
      Array.from({ length: 14 }, (_, i) => [sin((i / 14) * PI * 2) * 2.95, cos((i / 14) * PI * 2) * 2.95]),
      0xb39d74,
      0.012,
    );
  },
  /* splinters of obsidian */
  (k) => {
    const at = (i, j) => [(i + (j & 1) * 0.5) * 3 + (seed(i, j) - 0.5) * 1.5, j * 2.7 + (seed(j, i) - 0.5) * 1.4];
    const tri = (a, b, c, n) => {
      const x = (a[0] + b[0] + c[0]) / 3,
        z = (a[1] + b[1] + c[1]) / 3;
      if (hypot(x, z) > 23.2) return;
      const q = (p) => {
        let X = lerp(x, p[0], 0.945),
          Z = lerp(z, p[1], 0.945),
          d = hypot(X, Z);
        if (d > 24.7) {
          X *= 24.7 / d;
          Z *= 24.7 / d;
        }
        return [X, Z];
      };
      k.poly([q(a), q(b), q(c)], [0x4c3a66, 0x43325c, 0x574372, 0x3d2d55][floor(n * 4)], 0.012);
    };
    for (let j = -10; j < 10; j++)
      for (let i = -10; i < 10; i++) {
        const o = j & 1,
          a = at(i, j),
          b = at(i + 1, j),
          c = at(i + o, j + 1),
          d = at(i + 1 + o, j + 1);
        tri(a, c, b, seed(i, j + 50));
        tri(b, c, d, seed(i + 50, j));
      }
  },
];

/* ---------- props ----------
   base: always there. v: four sets, two of them shown on each floor. sky: the far view.
   arch: frames the way up. warden: the great door on a tenth floor, standing at the top of the stair. */
const flSlots = (f) => {
  for (let i = 0; i < 16; i++) if (i != 7 && i != 8) f(((i + 0.5) / 16) * PI * 2, i);
};
const flEach = (k, off, n, r, f) => {
  for (let i = 0; i < n; i++) {
    let a = ((i + off) / n) * PI * 2;
    if (abs(a - PI) < 0.42) continue;
    k.rim(a, r + seed(i, off) * 1.2, (q) => f(q, i), 0.85 + seed(i, off * 3) * 0.35);
  }
};
const flSkull = (k, x, y, z, s, ry = 0, c = 0xe9dcbb) =>
  k.at(x, y, z, ry, s, (g) => {
    g.add(ico(1, 1), c, [0, 1.15, 0], [0, 0, 0], [0.92, 0.9, 1.08]);
    g.add(box(1, 0.62, 0.7), c, [0, 0.42, 0.52]);
    for (const e of [-1, 1]) {
      g.add(ico(0.29), 0x2c2018, [e * 0.38, 1.05, 0.86], [0, 0, 0], [1, 1.1, 0.6]);
      g.add(box(0.36, 0.3, 0.5), c, [e * 0.6, 0.72, 0.6]);
    }
    g.add(cone(0.13, 0.26, 3), 0x2c2018, [0, 0.72, 0.95]);
    for (let i = 0; i < 5; i++) g.add(box(0.13, 0.26, 0.12), 0xf7eed6, [-0.34 + i * 0.17, 0.1, 0.86]);
  });
const flChain = (k, a, b, sag, c, n = 9) => {
  let p = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sin(t * PI) * sag, lerp(a[2], b[2], t)];
    k.seg(p, q, i % 2 ? 0.13 : 0.07, i % 2 ? 0.13 : 0.07, c, 4);
    p = q;
  }
};
const FLSET = [
  {
    /* The Rotting Steps: drowned forest growing through a stair */
    base(k) {
      flSlots((a, i) =>
        k.rim(a, 26.2, (g) => {
          if (i % 2) {
            const h = 7 + seed(i, 1) * 4,
              b = (seed(i, 2) - 0.5) * 3;
            g.path(
              [
                [0, -3, 0],
                [b * 0.3, h * 0.35, 0.2],
                [b, h * 0.7, -0.3],
                [b * 0.6, h, 0.5],
              ],
              1.15,
              0.42,
              0x5b4a36,
              7,
            );
            for (const q of [-1, 1]) {
              const y = h * (0.6 + seed(i, q + 3) * 0.2);
              g.path(
                [
                  [b * 0.8, y, 0],
                  [q * 2.2, y + 1.6, 0.7],
                  [q * 3.6, y + 1.2, 1.4],
                ],
                0.34,
                0.1,
                0x5b4a36,
                5,
              );
              g.add(ico(1.25), 0x5f7f3c, [q * 3.3, y + 1.6, 1], [i, q, 0], [1.3, 0.6, 1.1]);
              for (let v = 0; v < 3; v++) {
                const x = q * (2 + v * 0.7),
                  l = 1.4 + seed(i, v + q * 4) * 2.4;
                g.seg([x, y + 1.3, 1], [x + 0.1, y + 1.3 - l, 1], 0.05, 0.03, 0x7d9a4a, 3);
                g.add(ico(0.12), 0xd8f59a, [x + 0.1, y + 1.2 - l, 1], [0, 0, 0], 1, true);
              }
            }
            g.add(ico(1.7), 0x4f7034, [b * 0.6, h + 0.4, 0.3], [i, 0, 0], [1.4, 0.7, 1.3]);
            for (const q of [-1, 0, 1])
              g.path(
                [
                  [0, 0.6, 0.3],
                  [q * 1.3, 0.15, 1],
                  [q * 2.1, -0.5, 1.4],
                ],
                0.38,
                0.1,
                0x4c3e2c,
                5,
              );
          } else {
            const h = 2.4 + seed(i, 6) * 3.4;
            g.add(cyl(0.95, 1.1, h, 7), 0x75806a, [0, h / 2 - 0.4, 0], [0, i, 0]);
            g.add(box(2.6, 0.55, 2.6), 0x838d76, [0, -0.1, 0]);
            g.add(ico(0.95), 0x5f7f3c, [0.2, h - 0.3, 0], [i, 0, 0], [1.2, 0.5, 1.2]);
          }
        }),
      );
    },
    v: [
      (k) =>
        flEach(k, 0.35, 9, 25, (g, i) => {
          for (const [x, h, r] of [
            [0, 1.9, 1],
            [0.95, 1.15, 0.62],
            [-0.8, 0.8, 0.5],
          ]) {
            g.seg([x, -0.4, 0], [x * 1.1, h, 0.1], 0.17, 0.12, 0xd9cfae, 5);
            g.add(cone(r, r * 0.75, 8), i % 2 ? 0xb0643c : 0x8d5a86, [x * 1.1, h + r * 0.3, 0.1]);
            g.add(cyl(r * 0.86, r * 0.7, 0.09, 8), 0xd8f59a, [x * 1.1, h - 0.06, 0.1], [0, 0, 0], 1, true);
          }
        }),
      (k) =>
        flEach(k, 0.6, 5, 28, (g, i) => {
          for (let s = 0; s < 7; s++)
            if (s != 4)
              g.add(
                box(3.1, 0.5, 1.3),
                s % 2 ? 0x7b866c : 0x6a7760,
                [(s - 3) * 1.15, s * 0.62, 0],
                [0, 0, (seed(i, s) - 0.5) * 0.1],
              );
          g.add(cyl(0.5, 0.7, 7, 6), 0x5b4a36, [3.6, 0.4, 0]);
          g.add(cyl(0.5, 0.6, 6, 6), 0x5b4a36, [0, -1.6, 0]);
        }),
      (k) =>
        flEach(k, 0.15, 8, 25.3, (g) => {
          g.path(
            [
              [0, -0.5, 0],
              [0.2, 2.6, 0],
              [0, 4.4, 0.2],
              [0, 5, 1.2],
            ],
            0.2,
            0.1,
            0x4c3e2c,
            5,
          );
          g.seg([0, 5, 1.2], [0, 4.2, 1.2], 0.04, 0.04, 0x33452a, 3);
          g.add(cyl(0.34, 0.42, 0.9, 6), 0x43372a, [0, 3.7, 1.2]);
          g.add(cyl(0.38, 0.38, 0.55, 6), 0xd8f59a, [0, 3.7, 1.2], [0, 0.4, 0], 1, true);
          g.add(cone(0.5, 0.4, 6), 0x43372a, [0, 4.3, 1.2]);
        }),
      (k) =>
        flEach(k, 0.85, 6, 26, (g, i) => {
          g.path(
            [
              [-3.6, -1, 0],
              [-2.6, 1.8, 0.4],
              [-0.6, 3.1, 0.6],
              [1.6, 2.4, 0.5],
              [3.4, -1, 0],
            ],
            0.62,
            0.4,
            0x5b4a36,
            6,
          );
          g.add(ico(1.2), 0x6f7c64, [-1.2, 0.2, -0.8], [i, 1, 0]);
          g.add(ico(0.8), 0x5f7f3c, [1.1, 0.1, -0.4], [1, i, 0]);
          for (let c = 0; c < 4; c++)
            g.add(cone(0.09, 0.9, 3), 0x86a84e, [-2 + c * 1.2, 0.3, 0.5], [0, 0, (c - 1.5) * 0.2]);
        }),
    ],
    sky(k) {
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * PI * 2 + seed(i, 1) * 0.3,
          r = 48 + seed(i, 2) * 36,
          h = 20 + seed(i, 3) * 26;
        k.rim(a, r, (g) => {
          const b = (seed(i, 4) - 0.5) * 8;
          g.path(
            [
              [0, -14, 0],
              [b * 0.4, h * 0.3, 0],
              [b, h * 0.75, 0],
              [b * 1.3, h, 0],
            ],
            4.2,
            1.4,
            0x4c5a3c,
            7,
          );
          for (const q of [-1, 1])
            g.path(
              [
                [b, h * 0.7, 0],
                [b + q * 6, h * 0.86, 1],
                [b + q * 10, h * 0.8, 2],
              ],
              1.2,
              0.4,
              0x4c5a3c,
              5,
            );
          for (const [x, y, s] of [
            [b * 1.3, h + 1, 6],
            [b + 8, h * 0.84, 4],
            [b - 8, h * 0.84, 4.4],
          ])
            g.add(ico(s), 0x55703c, [x, y, 0], [i, s, 0], [1.3, 0.45, 1.2]);
          if (i % 2)
            for (let s = 0; s < 11; s++) {
              const t = s * 0.62;
              g.add(
                box(3.4, 0.7, 1.8),
                0x7d8a68,
                [(b * s) / 11 + sin(t) * 4, -6 + s * 2.1, cos(t) * 4],
                [0, t + PI / 2, 0],
              );
            }
        });
      }
    },
    arch(k) {
      for (const q of [-1, 1]) {
        k.path(
          [
            [q * 5.6, -2, 0],
            [q * 4.1, 1.2, 0],
            [q * 3.9, 4.2, 0],
            [q * 2.3, 6.6, 0],
            [q * -0.6, 7.4, 0],
          ],
          0.85,
          0.3,
          0x5b4a36,
          7,
        );
        k.path(
          [
            [q * 4, 2.6, 0],
            [q * 5.6, 4.4, 0.3],
            [q * 6.6, 4.2, 0.8],
          ],
          0.35,
          0.1,
          0x5b4a36,
          5,
        );
        k.add(ico(1.1), 0x5f7f3c, [q * 3, 6.7, 0], [0, q, 0], [1.5, 0.7, 1.1]);
      }
      for (let i = 0; i < 6; i++) {
        const x = -2.5 + i;
        k.seg([x, 6.9, 0], [x, 6 - seed(i, 2) * 1.4, 0], 0.05, 0.03, 0x86a84e, 3);
      }
    },
    warden(k) {
      for (const q of [-1, 1]) {
        k.path(
          [
            [q * 9, -14, 0],
            [q * 6, -4, 0],
            [q * 4.3, 1, 0],
            [q * 4, 7, -0.6],
            [q * 6.6, 13, -1],
            [q * 12, 17, -1],
          ],
          2.6,
          0.7,
          0x4e3f2d,
          8,
        );
        k.path(
          [
            [q * 4.4, 8, 0],
            [q * 3, 12, 0],
            [q * 4, 18, -1],
          ],
          1.5,
          0.4,
          0x5b4a36,
          6,
        );
        k.add(ico(4.6), 0x57753a, [q * 11, 17.5, -1], [0, q, 0], [1.4, 0.5, 1.2]);
        k.add(ico(0.55), 0xd8f59a, [q * 2, 8.6, 1.4], [0, 0, q * 0.4], [1.7, 0.6, 0.6], true);
      }
      k.path(
        [
          [-4.4, 6.4, 0],
          [-1.5, 8, 0.2],
          [1.5, 8, 0.2],
          [4.4, 6.4, 0],
        ],
        1.2,
        1.2,
        0x5b4a36,
        7,
      );
      k.add(ico(4), 0x4f7034, [0, 18, -1], [0, 0, 0], [1.6, 0.5, 1.2]);
      for (let i = 0; i < 7; i++) k.add(cone(0.3, 1.5, 4), 0x3a2f22, [-2.6 + i * 0.87, 6.3, 0.3], [PI, 0, 0]);
    },
    pillar: [6, 1.5, 1.1, 0x6b775c, 0x5f7f3c],
    banner: 0x4d6a2c,
  },
  {
    /* The Ember Halls: a forge the size of a mountain */
    base(k) {
      flSlots((a, i) =>
        k.rim(a, 26.2, (g) => {
          const h = 6.5 + seed(i, 3) * 5,
            w = i % 2 ? 1.9 : 1.45;
          g.add(new T.CylinderGeometry(w * 0.62, w, h, 4), 0x5a4240, [0, h / 2 - 0.6, 0], [0, PI / 4, 0]);
          for (const y of [0.25, 0.55, 0.85])
            g.add(new T.CylinderGeometry(w * 0.86, w * 0.92, 0.45, 4), 0x2f2424, [0, h * y, 0], [0, PI / 4, 0]);
          if (i % 2) {
            for (const y of [0.4, 0.7])
              g.add(box(0.34, h * 0.2, 0.2), 0xffa03c, [0, h * y, w * 0.62], [-0.08, 0, 0], 1, true);
            g.add(cone(w * 0.75, 1.5, 4), 0x2f2424, [0, h + 0.1, 0], [0, PI / 4, 0]);
          } else {
            g.add(cyl(1.35, 0.7, 0.7, 8), 0x2f2424, [0, h - 0.3, 0]);
            g.add(cone(0.8, 1.9, 5), 0xff8a30, [0, h + 0.8, 0], [0, i, 0], 1, true);
            g.add(cone(0.42, 1.3, 5), 0xffe08a, [0.1, h + 0.7, 0.3], [0, i, 0.1], 1, true);
          }
        }),
      );
    },
    v: [
      (k) =>
        flEach(k, 0.3, 8, 24.9, (g, i) => {
          for (let q = 0; q < 3; q++) {
            const t = (q / 3) * PI * 2;
            g.seg([sin(t) * 0.8, -0.3, cos(t) * 0.8], [sin(t) * 0.35, 1.5, cos(t) * 0.35], 0.1, 0.1, 0x2f2424, 4);
          }
          g.add(cyl(0.95, 0.5, 0.55, 8), 0x3a2a2a, [0, 1.6, 0]);
          g.add(cyl(0.82, 0.82, 0.1, 8), 0xffb04a, [0, 1.88, 0], [0, 0, 0], 1, true);
          g.add(cone(0.52, 1.3, 5), 0xff7a28, [0, 2.4, 0], [0, i, 0.08], 1, true);
        }),
      (k) =>
        flEach(k, 0.7, 7, 25.6, (g, i) => {
          if (i % 2) {
            g.add(box(1.1, 0.9, 0.9), 0x3a2c2c, [0, 0.2, 0]);
            g.add(box(2.2, 0.6, 1), 0x6a5652, [0, 0.95, 0]);
            g.add(cone(0.42, 1.1, 4), 0x6a5652, [1.5, 1, 0], [0, 0, -PI / 2]);
            g.seg([-0.4, 1.3, 0.2], [-1.5, 2.4, 0.2], 0.09, 0.09, 0x8a5a36, 4);
            g.add(box(0.9, 0.55, 0.55), 0x8a7570, [-0.35, 1.45, 0.2], [0, 0, -0.8]);
          } else {
            g.add(cyl(2.1, 2.1, 0.5, 12), 0x6a4c40, [0, 1.1, 0], [PI / 2, 0, 0.1]);
            g.add(cyl(0.6, 0.6, 0.7, 6), 0x2f2424, [0, 1.1, 0], [PI / 2, 0, 0]);
            for (let t = 0; t < 10; t++)
              g.add(
                box(0.6, 0.7, 0.5),
                0x6a4c40,
                [sin((t * PI) / 5) * 2.3, 1.1 + cos((t * PI) / 5) * 2.3, 0],
                [0, 0, (-t * PI) / 5],
              );
          }
        }),
      (k) =>
        flEach(k, 0.1, 6, 27, (g) => {
          for (const q of [-1, 1]) {
            g.add(cyl(0.28, 0.45, 8, 5), 0x3a2a2a, [q * 3.6, 3.2, 0]);
            g.add(box(1.4, 0.35, 0.5), 0x3a2a2a, [q * 3.3, 7, 0]);
          }
          flChain(g, [-3.4, 6.9, 0], [3.4, 6.9, 0], 2.6, 0x8a6a5c, 12);
          flChain(g, [0, 4.4, 0], [0, 2.7, 0], 0, 0x8a6a5c, 4);
          g.add(cone(0.8, 1.6, 6), 0x4a3432, [0, 2.1, 0]);
          g.add(cyl(0.84, 0.84, 0.16, 6), 0xff8a30, [0, 1.3, 0], [0, 0, 0], 1, true);
        }),
      (k) =>
        flEach(k, 0.5, 9, 26, (g, i) => {
          for (let q = 0; q < 6; q++) {
            const x = ((q % 3) - 1) * 1.15,
              z = (q > 2 ? 1 : 0) * -1.05,
              h = 1 + seed(i, q) * 4;
            g.add(cyl(0.66, 0.66, h + 1, 6), q % 2 ? 0x53403f : 0x473434, [x + (q > 2 ? 0.55 : 0), h / 2 - 0.6, z]);
            if (q % 3 == i % 3)
              g.add(cyl(0.5, 0.5, 0.1, 6), 0xff7a28, [x + (q > 2 ? 0.55 : 0), h - 0.07, z], [0, 0, 0], 1, true);
          }
        }),
    ],
    sky(k) {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * PI * 2 + 0.35 + seed(i, 5) * 0.25,
          r = 72 + seed(i, 2) * 26,
          h = 30 + seed(i, 3) * 24;
        k.rim(a, r, (g) => {
          g.add(cyl(5, 20, h, 8), 0x4c2622, [0, h / 2 - 15, 0], [0, i, 0]);
          g.add(cyl(4.7, 4.7, 0.8, 8), 0xffb04a, [0, h - 14.8, 0], [0, i, 0], 1, true);
          for (let q = -1; q < 2; q++) {
            let x = q * 2,
              y = h - 15,
              z = 5;
            for (let s = 0; s < 5; s++) {
              const X = x + (seed(i + s, q) - 0.5) * 4,
                Y = y - h * 0.17,
                Z = z + 2.7;
              g.seg([x, y, z], [X, Y, Z], 0.75 - s * 0.1, 0.65 - s * 0.1, 0xff6a24, 4, true);
              x = X;
              y = Y;
              z = Z;
            }
          }
        });
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * PI * 2 + 0.1,
          r = 46 + seed(i, 9) * 10,
          h = 16 + seed(i, 7) * 14;
        k.rim(a, r, (g) => {
          g.add(new T.CylinderGeometry(1.7, 2.7, h + 12, 4), 0x3a2224, [0, h / 2 - 10, 0], [0, PI / 4, 0]);
          g.add(box(4.4, 1, 4.4), 0x2b1a1c, [0, h - 4.6, 0]);
          for (let w = 0; w < 3; w++)
            g.add(box(0.7, 1.7, 0.2), 0xff9a3c, [0, h * 0.5 - 8 + w * 4.4, 1.75], [-0.08, 0, 0], 1, true);
        });
      }
    },
    arch(k) {
      for (const q of [-1, 1]) {
        k.add(new T.CylinderGeometry(1.1, 1.7, 7.6, 4), 0x5a4240, [q * 4.1, 3.3, 0], [0, PI / 4, 0]);
        k.add(box(0.3, 3.4, 0.2), 0xffa03c, [q * 4.1, 3.4, 1.02], [-0.07, 0, 0], 1, true);
        k.path(
          [
            [q * 4.1, 7.4, 0],
            [q * 5.6, 9, 0],
            [q * 5.3, 11, 0],
          ],
          0.75,
          0.08,
          0x2f2424,
          5,
        );
      }
      k.add(box(10.4, 1.2, 1.9), 0x3a2a2a, [0, 7.1, 0]);
      for (let i = 0; i < 7; i++) k.add(cone(0.34, 0.9, 4), 0x2f2424, [-2.7 + i * 0.9, 6.2, 0.3], [PI, 0, 0]);
    },
    warden(k) {
      for (const q of [-1, 1]) {
        k.add(new T.CylinderGeometry(3, 4.6, 26, 4), 0x4a3230, [q * 7, -1, -1], [0, PI / 4, 0]);
        k.add(box(0.7, 7, 0.3), 0xff8a30, [q * 6.4, 2, 2.1], [-0.05, 0, 0], 1, true);
        k.add(cyl(1.3, 1.7, 9, 6), 0x2f2424, [q * 7, 15, -1]);
        k.add(cone(1.1, 3, 5), 0xff8a30, [q * 7, 20.6, -1], [0, q, 0], 1, true);
        flChain(k, [q * 8, 13.6, 2.6], [q * 8, 8.4, 2.6], 0, 0xa8785a, 7);
        k.add(cyl(2.3, 1.3, 0.7, 10), 0xa8785a, [q * 8, 8, 2.6]);
        k.add(ico(1), 0xffb04a, [q * 8, 8.6, 2.6], [0, 0, 0], [1.3, 0.6, 1.3], true);
        k.add(ico(0.7), 0xffc860, [q * 1.7, 9.6, 1.5], [0, 0, q * 0.5], [1.5, 0.5, 0.5], true);
      }
      k.add(box(12, 5, 5), 0x4a3230, [0, 9.4, -1]);
      k.add(box(18, 0.9, 0.9), 0xa8785a, [0, 13.8, 2.6]);
      k.add(cone(1, 4, 4), 0xa8785a, [0, 14.6, 2.6]);
      for (let i = 0; i < 6; i++) k.add(cone(0.42, 1.7, 4), 0x2f2424, [-2.5 + i, 6.5, 1.2], [PI, 0, 0]);
    },
    pillar: [4, 2, 1.5, 0x54403e, 0x2f2424],
    banner: 0xa5310f,
  },
  {
    /* The Drowned Halls: a sunken palace with the sea still in it */
    base(k) {
      flSlots((a, i) =>
        k.rim(a, 26.2, (g) => {
          const whole = i % 2,
            h = whole ? 8.6 : 2.6 + seed(i, 3) * 3;
          g.add(box(2.7, 0.7, 2.7), 0x6fa3a3, [0, 0, 0]);
          g.add(cyl(0.86, 1, h, 10), 0x9cc8c0, [0, h / 2 + 0.2, 0], [0, 0, whole ? 0 : 0.05]);
          if (whole) {
            g.add(cyl(1.35, 0.9, 0.6, 10), 0x9cc8c0, [0, h + 0.4, 0]);
            g.add(box(2.8, 0.5, 2.8), 0x6fa3a3, [0, h + 0.95, 0]);
            if (i % 4 == 1) g.add(ico(0.55), 0xb6fff4, [0, h + 1.8, 0], [0, 0, 0], 1, true);
          } else g.add(cyl(0.8, 0.9, 2.8, 10), 0x86b8b2, [2.4, 0.35, 0.5], [0, 0.5, PI / 2]);
          for (let c = 0; c < 4; c++) {
            const t = c * 1.6 + i;
            g.path(
              [
                [sin(t) * 1.2, 0.2, cos(t) * 1.2],
                [sin(t) * 1.6, 1, cos(t) * 1.6],
                [sin(t + 0.3) * 1.9, 1.8 + seed(i, c), cos(t + 0.3) * 1.9],
              ],
              0.17,
              0.08,
              c % 2 ? 0xff8f7a : 0xe06a8a,
              4,
            );
          }
        }),
      );
    },
    v: [
      (k) =>
        flEach(k, 0.25, 9, 25.1, (g, i) => {
          const c = [0xff8f7a, 0xffc07a, 0xd06aa8][i % 3];
          for (let q = -2; q < 3; q++) {
            const x = q * 0.55;
            g.path(
              [
                [0, -0.2, 0],
                [x * 0.6, 1, 0],
                [x * 1.4, 2.1, 0.1],
                [x * 2, 2.9 + seed(i, q + 5), 0],
              ],
              0.24,
              0.08,
              c,
              5,
            );
            if (q % 2) g.seg([x * 1.4, 2.1, 0.1], [x * 1.4 + q * 0.45, 3, 0.3], 0.12, 0.06, c, 4);
          }
        }),
      (k) =>
        flEach(k, 0.55, 14, 25.6, (g, i) => {
          for (let q = 0; q < 3; q++) {
            const x = (q - 1) * 0.7,
              h = 4 + seed(i, q) * 4.4,
              w = 0.5 * (seed(q, i) > 0.5 ? 1 : -1);
            g.path(
              [
                [x, -0.5, 0],
                [x + w, h * 0.3, 0.2],
                [x - w, h * 0.6, 0],
                [x + w * 0.6, h, 0.3],
              ],
              0.2,
              0.04,
              q % 2 ? 0x2f8a5e : 0x4aa86a,
              3,
            );
            g.add(ico(0.2), 0xd2ffd8, [x - w, h * 0.6, 0.1], [0, 0, 0], 1, true);
          }
        }),
      (k) =>
        flEach(k, 0.75, 7, 25.2, (g, i) => {
          if (i % 2) {
            for (const u of [0, 1])
              for (let q = -3; q < 4; q++)
                g.add(
                  cone(0.34, 2, 3),
                  0xf2d6c4,
                  [sin(q * 0.4) * 0.95, u ? 1.1 : 0.2, cos(q * 0.4) * 0.9 - 0.6],
                  [u ? 0.55 : 1.45, q * 0.4, 0],
                );
            g.add(ico(0.42, 1), 0xffffff, [0, 0.75, 0.1], [0, 0, 0], 1, true);
          } else {
            g.add(ico(0.9), 0xb9825a, [0, 0.8, 0], [0, 0, 0], [0.85, 1.15, 0.85]);
            g.add(cyl(0.42, 0.26, 0.75, 8), 0xb9825a, [0, 1.95, 0]);
            g.add(cyl(0.5, 0.42, 0.2, 8), 0xd8a878, [0, 2.35, 0]);
            g.add(ico(0.7), 0xb9825a, [1.6, 0.3, 0.3], [0, 0, 1.3], [0.85, 1.2, 0.85]);
          }
        }),
      (k) =>
        flEach(k, 0.05, 5, 27.4, (g, i) => {
          if (i % 2) {
            g.seg([0, -0.5, 0], [1, 6, 0.3], 0.3, 0.24, 0x4d6a70, 6);
            g.path(
              [
                [-2.4, 1.9, -0.2],
                [-1.2, 0.4, 0],
                [0.2, 0, 0.1],
                [1.7, 0.2, 0.2],
                [2.6, 1.6, 0.3],
              ],
              0.32,
              0.2,
              0x4d6a70,
              5,
            );
            g.seg([-0.6, 5, 0.2], [2.4, 4.4, 0.3], 0.16, 0.16, 0x4d6a70, 5);
            g.add(new T.TorusGeometry(0.55, 0.14, 5, 9), 0x4d6a70, [1.1, 6.6, 0.3]);
          } else
            for (let r = 0; r < 5; r++)
              for (const q of [-1, 1])
                g.path(
                  [
                    [0, -1, r * -1.5 + 3],
                    [q * 2.1, 0.6, r * -1.5 + 3],
                    [q * 2.4, 2.6, r * -1.5 + 3],
                    [q * 1.6, 4 - r * 0.3, r * -1.5 + 3],
                  ],
                  0.24,
                  0.12,
                  0x6b4f3e,
                  4,
                );
        }),
    ],
    sky(k) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * PI * 2 + seed(i, 1) * 0.3,
          r = 50 + seed(i, 2) * 34;
        k.rim(a, r, (g) => {
          if (i % 3 == 0) {
            g.seg([0, -6, 0], [5, 26, 0], 0.9, 0.4, 0x3f5a5e, 6);
            g.seg([-3, 15, 0], [10, 12.6, 0], 0.35, 0.35, 0x3f5a5e, 5);
            const G = new T.PlaneGeometry(9, 8, 3, 3),
              p = G.attributes.position;
            for (let v = 0; v < p.count; v++) p.setZ(v, sin(p.getX(v) * 0.4) * 1.2);
            g.add(G, 0x7fb8b4, [3.2, 8.6, 0.6], [0, 0, -0.18]);
            const B = new T.PlaneGeometry(9, 8);
            B.rotateY(PI);
            g.add(B, 0x5f9a9c, [3.2, 8.6, 0.4], [0, 0, -0.18]);
          } else {
            for (const q of [-1, 1]) {
              g.add(cyl(1.7, 2, 26, 10), 0x6fa8a8, [q * 7, 8, 0], [0, 0, q * 0.03]);
              g.add(box(5, 1.6, 5), 0x5c9494, [q * 7, 21.6, 0]);
            }
            if (i % 2) g.add(box(21, 3, 4), 0x5c9494, [0, 24, 0], [0, 0, 0.04]);
            else
              g.path(
                [
                  [-7, 22, 0],
                  [-4.6, 27, 0],
                  [0, 29, 0],
                  [3, 28, 0],
                ],
                1.6,
                1.4,
                0x5c9494,
                6,
              );
            if (i % 3 == 2) g.add(cone(9, 6, 4), 0x4f8488, [0, 28, 0], [0, PI / 4, 0], [1.3, 1, 0.4]);
          }
        });
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2 + 0.5;
        k.rim(
          a,
          64,
          (g) => {
            g.add(cyl(8, 1.4, 0.8, 12), 0x8fe8e0, [0, 12 + i * 2, 0]);
            g.add(ico(4.4, 1), 0xb0fff4, [0, 13 + i * 2, 0], [0, 0, 0], [1, 0.6, 1], true);
            for (let t = 0; t < 6; t++)
              g.path(
                [
                  [sin(t) * 2.4, 12 + i * 2, cos(t) * 2.4],
                  [sin(t) * 2.8 + 1, 7 + i * 2, cos(t) * 2.8],
                  [sin(t) * 2, 2 + i * 2, cos(t) * 2],
                ],
                0.24,
                0.08,
                0x8fe8e0,
                3,
                true,
              );
          },
          0.55,
          6,
        );
      }
    },
    arch(k) {
      for (const q of [-1, 1]) {
        k.add(box(2.8, 0.7, 2.8), 0x6fa3a3, [q * 4.2, 0, 0]);
        k.add(cyl(0.95, 1.1, 6.2, 10), 0x9cc8c0, [q * 4.2, 3.2, 0]);
        k.add(cyl(1.4, 0.95, 0.6, 10), 0x9cc8c0, [q * 4.2, 6.5, 0]);
      }
      k.add(box(11.4, 1, 2.4), 0x6fa3a3, [0, 7.2, 0]);
      for (let i = -3; i < 4; i++)
        k.add(cone(0.5, 2.4, 3), 0xf2d6c4, [sin(i * 0.42) * 1.7, 7.6 + cos(i * 0.42) * 1.5, 0], [0, 0, -i * 0.42]);
      k.add(ico(0.4, 1), 0xffffff, [0, 8, 0.7], [0, 0, 0], 1, true);
    },
    warden(k) {
      for (let i = -6; i <= 6; i++) {
        const t = i * 0.21;
        k.add(
          new T.CylinderGeometry(1.75, 0.4, 15, 4),
          i % 2 ? 0xf2d6c4 : 0xe09a98,
          [sin(t) * 8.6, 1 + cos(t) * 8.6, -2],
          [0, 0, -t],
          [1, 1, 0.45],
        );
        k.add(ico(0.6, 1), 0xeafffb, [sin(t) * 16, 1 + cos(t) * 16, -1.6], [0, 0, 0], 1, true);
      }
      for (const q of [-1, 1]) {
        k.path(
          [
            [q * 5, -14, 0],
            [q * 4.6, 0, 0],
            [q * 4.4, 5.5, 0],
          ],
          2,
          1.3,
          0x9cc8c0,
          10,
        );
        k.path(
          [
            [q * 5, 3, 1],
            [q * 8.6, 6, 2],
            [q * 8, 10, 3],
            [q * 10.6, 12.4, 3],
          ],
          0.9,
          0.2,
          0x5a4a7a,
          6,
        );
        k.add(ico(0.5), 0xb6fff4, [q * 1.5, 8.4, 1.2], [0, 0, q * 0.4], [1.7, 0.6, 0.6], true);
      }
      k.path(
        [
          [-4.6, 5.6, 0],
          [-2.4, 7.6, 0],
          [2.4, 7.6, 0],
          [4.6, 5.6, 0],
        ],
        1.1,
        1.1,
        0x9cc8c0,
        8,
      );
    },
    pillar: [10, 1.5, 1.3, 0x9cc8c0, 0x6fa3a3],
    banner: 0x1c6590,
  },
  {
    /* The Bone Galleries: something enormous died here */
    base(k) {
      flSlots((a, i) =>
        k.rim(a, 26.6, (g) => {
          const h = 8 + seed(i, 2) * 3;
          g.path(
            [
              [0, -1.5, -0.4],
              [0, h * 0.34, -1.5],
              [0, h * 0.7, -1.1],
              [0, h * 0.95, 0.9],
              [0, h, 3],
            ],
            0.72,
            0.2,
            0xe9dcbb,
            6,
          );
          g.add(ico(1.05), 0xcdb98e, [0, 0, -0.2], [i, 0, 0], [1, 0.7, 1]);
          if (i % 2) {
            g.add(box(2.2, 1.2, 1.6), 0x8d7758, [2.4, 0.2, 0]);
            flSkull(g, 2.4, 0.8, 0.1, 0.62, seed(i, 3) - 0.5);
          }
        }),
      );
    },
    v: [
      (k) =>
        flEach(k, 0.3, 8, 25.3, (g, i) => {
          for (const [x, y, z, s] of [
            [-0.95, -0.1, 0, 0.75],
            [0.85, -0.1, 0.1, 0.8],
            [0, 1, -0.1, 0.72],
            [0, -0.1, 0.8, 0.6],
          ])
            flSkull(g, x, y, z, s, (seed(i, x + 3) - 0.5) * 1.4, i % 2 ? 0xe9dcbb : 0xd6c59c);
          g.seg([-1.7, 0.1, 0.9], [1.5, 0.2, 1.1], 0.13, 0.13, 0xe9dcbb, 5);
        }),
      (k) =>
        flEach(k, 0.62, 11, 24.9, (g, i) => {
          for (let q = 0; q < 5; q++) {
            const t = q * 1.3,
              r = q ? 0.5 + seed(i, q) * 0.35 : 0,
              h = 0.5 + seed(q, i) * 1.5;
            g.add(cyl(0.17, 0.21, h + 0.3, 6), 0xfff0d0, [sin(t) * r, h / 2 - 0.15, cos(t) * r]);
            g.add(cone(0.1, 0.42, 4), 0xffc860, [sin(t) * r, h + 0.24, cos(t) * r], [0, q, 0], 1, true);
          }
        }),
      (k) =>
        flEach(k, 0.1, 7, 27, (g, i) => {
          for (let q = 0; q < 9; q++) {
            const y = q * 1.05 - 0.3,
              s = 1.05 - q * 0.05,
              x = sin(q * 0.5 + i) * 0.35;
            g.add(cyl(0.62 * s, 0.72 * s, 0.8, 7), q % 2 ? 0xe9dcbb : 0xd6c59c, [x, y, 0]);
            for (const e of [-1, 1]) g.add(cone(0.2, 1.4 * s, 4), 0xe9dcbb, [x + e * 1.05 * s, y, 0], [0, 0, e * -1.4]);
          }
          flSkull(g, sin(4.5 + i) * 0.35, 8.9, 0.1, 0.85);
        }),
      (k) =>
        flEach(k, 0.85, 6, 27, (g, i) => {
          for (const q of [-1, 1]) g.add(box(0.9, 5.4, 1.3), 0x9c8560, [q * 1.9, 2.3, 0]);
          g.add(box(5.4, 0.9, 1.6), 0xb39d74, [0, 5.3, 0]);
          g.add(cone(1.9, 1.8, 4), 0xb39d74, [0, 6.5, 0], [0, PI / 4, 0], [1.5, 1, 0.5]);
          g.add(box(3, 4.9, 0.4), 0x54432f, [0, 2.4, -0.5]);
          flSkull(g, 0, 2.1, 0.1, 1, 0);
          g.add(cyl(0.5, 0.8, 2.1, 6), 0xb39d74, [0, 1, 0.1]);
          g.add(cone(0.12, 0.5, 4), 0xffc860, [1.05, 0.95, 0.7], [0, 0, 0], 1, true);
          g.add(cyl(0.16, 0.2, 0.9, 6), 0xfff0d0, [1.05, 0.35, 0.7]);
        }),
    ],
    sky(k) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * PI * 2 + 0.55;
        k.rim(
          a,
          66 + seed(i, 1) * 12,
          (g) => {
            const n = 6;
            g.path(
              [
                [-24, -5, -6],
                [-10, 1, -8],
                [10, 2, -8],
                [25, -4, -6],
              ],
              2.2,
              1.4,
              0xcdb98e,
              6,
            );
            for (let r = 0; r < n; r++) {
              const x = (r - 2.5) * 8,
                h = 30 - abs(r - 2.5) * 4;
              for (const q of [-1, 1])
                g.path(
                  [
                    [x, 0, -8],
                    [x + 1, h * 0.5, -8 + q * 12],
                    [x + 1.5, h * 0.9, -8 + q * 11],
                    [x + 2, h, -8 + q * 3],
                  ],
                  1.4,
                  0.4,
                  0xe0d0a8,
                  5,
                );
            }
          },
          1,
        );
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2 + 0.1;
        k.rim(a, 58 + seed(i, 4) * 24, (g) =>
          flSkull(g, 0, -9, 0, 8 + seed(i, 5) * 5, (seed(i, 6) - 0.5) * 0.8, 0xdccba2),
        );
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI * 2 + 0.3;
        k.rim(a, 95, (g) => g.add(cone(26, 18 + seed(i, 8) * 16, 5), 0xc4a678, [0, 0, 0], [0, i, 0], [1.6, 1, 1]));
      }
    },
    arch(k) {
      for (const q of [-1, 1]) {
        k.path(
          [
            [q * 3.6, -1, 0],
            [q * 5.1, 2.4, 0],
            [q * 4.6, 5.8, 0],
            [q * 2.4, 8.2, 0],
            [q * 0.3, 8.9, 0],
          ],
          0.95,
          0.14,
          0xf2e8cc,
          7,
        );
        k.add(cyl(1.3, 1.5, 0.9, 7), 0xb39d74, [q * 3.9, 0.1, 0]);
        flSkull(k, q * 6.4, 0, 0.3, 1, q * -0.3);
      }
      flSkull(k, 0, 6.4, 0.1, 1.15);
    },
    warden(k) {
      flSkull(k, 0, 4.2, -3.4, 6);
      for (const q of [-1, 1]) {
        k.add(ico(1.1), 0xffc860, [q * 2.3, 10.5, 1.7], [0, 0, 0], [1, 1.1, 0.5], true);
        k.path(
          [
            [q * 5.4, -12, 1],
            [q * 5.2, -2, 2],
            [q * 4.2, 5, 2.6],
          ],
          1.7,
          1,
          0xe0d0a8,
          7,
        );
        flSkull(k, q * 11.5, -3, 0, 3.4, q * -0.35);
        flSkull(k, q * 17, -6, -2, 2.7, q * -0.5);
        for (let c = 0; c < 4; c++)
          k.path(
            [
              [q * (2.6 + c * 1.6), 14.5 - c * 1.1, -5],
              [q * (3.8 + c * 2.8), 17.5 - c, -5],
              [q * (4.6 + c * 3.8), 21 - c * 2.2, -3],
            ],
            0.8,
            0.1,
            0xe9dcbb,
            5,
          );
      }
    },
    pillar: [7, 1.4, 1.4, 0xd6c59c, 0xe9dcbb],
    banner: 0x7b2f2a,
  },
  {
    /* The Last Dark: the top of the stair, with nothing round it */
    base(k) {
      flSlots((a, i) =>
        k.rim(a, 26.3, (g) => {
          const h = 5 + seed(i, 3) * 4,
            t = (seed(i, 1) - 0.5) * 0.3;
          g.add(new T.CylinderGeometry(0.75, 1.3, h, 4), 0x3b2a55, [0, h / 2 - 0.8, 0], [t * 0.4, i, t]);
          g.add(
            new T.CylinderGeometry(0.66, 0.72, 0.16, 4),
            0xe880dc,
            [t * -h * 0.55, h - 0.75, t * 0.2 * h],
            [t * 0.4, i, t],
            1,
            true,
          );
          if (i % 2) g.add(cone(0.85, 3.4 + seed(i, 6) * 2, 4), 0x46325f, [t * -h * 0.6, h + 2.4, 0], [t, i, t * 2]);
          else g.add(ico(0.7), 0x46325f, [t * -h * 0.6, h + 1.2, 0], [i, i, 0], [1, 1.4, 1]);
        }),
      );
    },
    v: [
      (k) =>
        flEach(k, 0.3, 9, 25.1, (g, i) => {
          for (let q = 0; q < 5; q++) {
            const t = q * 1.35 + i,
              l = 1 + seed(i, q) * 2.2,
              r = q ? 0.45 : 0;
            g.add(
              cone(0.34, l, 5),
              q % 2 ? 0xe05bd0 : 0x9a5ae0,
              [sin(t) * r + sin(t) * l * 0.18 * (q ? 1 : 0), l * 0.42 - 0.1, cos(t) * r],
              [q ? cos(t) * 0.4 : 0, 0, q ? sin(t) * -0.4 : 0],
              1,
              q % 3 == 0,
            );
          }
        }),
      (k) =>
        flEach(k, 0.65, 6, 26.8, (g, i) => {
          g.add(cyl(1.4, 1.8, 1.6, 6), 0x4c3a66, [0, 0.2, 0]);
          if (i % 2) {
            g.add(cone(1.9, 3.4, 6), 0x574372, [0, 2.4, 0]);
            g.add(ico(0.95), 0x6d5590, [0, 4.5, 0.1], [0, 0.3, 0], [0.85, 1.1, 0.9]);
            for (const e of [-1, 1]) g.add(ico(0.13), 0xe880dc, [e * 0.3, 4.6, 0.85], [0, 0, 0], 1, true);
            for (let c = 0; c < 5; c++)
              g.add(cone(0.16, 0.9, 4), 0x8a6ab8, [(c - 2) * 0.36, 5.7 - abs(c - 2) * 0.1, 0]);
          } else {
            g.path(
              [
                [0, 1, 0],
                [0.2, 3.2, 0],
                [0.9, 4.6, 0.4],
              ],
              1,
              0.55,
              0x574372,
              5,
            );
            g.add(ico(0.85), 0x6d5590, [1.9, 0.2, 1.4], [1, i, 0.4], [0.85, 1.1, 0.9]);
          }
        }),
      (k) =>
        flEach(k, 0.1, 5, 29, (g, i) => {
          for (let s = 0; s < 8; s++)
            g.add(
              box(2.7, 0.35, 1.2),
              s % 2 ? 0x4c3a66 : 0x574372,
              [(s - 3.5) * 1.35, s * 0.9 + 1 + seed(i, s) * 0.5, sin(s * 0.8) * 0.9],
              [(seed(s, i) - 0.5) * 0.3, s * 0.12, (seed(i, s + 9) - 0.5) * 0.25],
            );
          g.add(box(1.8, 2.9, 0.22), 0xc880ff, [5.8, 9.6, 0.4], [0, 0.5, 0], 1, true);
          g.add(box(2.4, 3.5, 0.2), 0x3b2a55, [5.8, 9.6, 0.25], [0, 0.5, 0]);
        }),
      (k) =>
        flEach(k, 0.5, 7, 26.2, (g, i) => {
          g.add(box(2, 6.4, 0.9), 0x3b2a55, [0, 2.8, 0], [0, 0, (seed(i, 2) - 0.5) * 0.16]);
          for (let q = 0; q < 4; q++)
            g.add(
              box(0.5 + seed(i, q) * 0.8, 0.13, 0.1),
              0xc880ff,
              [(seed(q, i) - 0.5) * 0.5, 1.2 + q * 1.15, 0.48],
              [0, 0, (seed(i, q + 4) - 0.5) * 1.2],
              1,
              true,
            );
          for (const e of [-1, 1]) flChain(g, [e * 0.95, 4.6, 0.2], [e * 2.9, -0.4, 0.8], 0.6, 0x7a6a92, 7);
        }),
    ],
    sky(k) {
      for (let i = 0; i < 34; i++) {
        if (i % 9 == 4) continue;
        const a = (i / 34) * PI * 2;
        k.rim(
          a,
          74,
          (g) =>
            g.add(
              box(11.5, 3 + seed(i, 1) * 3, 4),
              i % 2 ? 0x4a3468 : 0x3d2a58,
              [0, 0, 0],
              [seed(i, 2) * 0.3, 0, (seed(i, 3) - 0.5) * 0.2],
            ),
          1,
          14 + sin(a + 1) * 17,
        );
      }
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * PI * 2 + seed(i, 1) * 0.3,
          r = 44 + seed(i, 2) * 30,
          y = -12 + seed(i, 3) * 26,
          s = 2.4 + seed(i, 4) * 4;
        k.rim(
          a,
          r,
          (g) => {
            g.add(cone(s, s * 2.6, 6), 0x45315f, [0, -s * 1.3, 0], [PI, i, 0]);
            g.add(cyl(s * 0.95, s, 0.8, 6), 0x6d5590, [0, 0.2, 0], [0, i, 0]);
            if (i % 3 == 0) {
              g.add(box(1.3, 5, 1.3), 0x574372, [-0.6, 3, 0]);
              g.add(cone(1.2, 1.8, 4), 0x574372, [-0.6, 6.4, 0], [0, PI / 4, 0]);
              g.add(box(0.4, 0.8, 0.1), 0xffb0f4, [-0.6, 4, 0.68], [0, 0, 0], 1, true);
            } else if (i % 3 == 1)
              for (let q = 0; q < 3; q++)
                g.add(cone(0.5, 3 - q * 0.6, 4), 0xe05bd0, [q - 1, 1.6 - q * 0.3, 0], [0, 0, (1 - q) * 0.25], 1, true);
          },
          1,
          y,
        );
      }
    },
    arch(k) {
      for (const q of [-1, 1]) {
        k.add(new T.CylinderGeometry(0.8, 1.4, 6.4, 4), 0x46325f, [q * 4.1, 2.6, 0], [0, PI / 4, q * 0.05]);
        k.add(
          new T.CylinderGeometry(0.78, 0.82, 0.18, 4),
          0xe880dc,
          [q * 3.95, 5.95, 0],
          [0, PI / 4, q * 0.05],
          1,
          true,
        );
        k.add(cone(1, 4.6, 4), 0x574372, [q * 3.6, 8.8, 0], [0, PI / 4, q * 0.34]);
      }
      k.add(box(5, 0.9, 1.2), 0x46325f, [-0.5, 7.5, 0], [0, 0, 0.07]);
      k.add(box(1.5, 0.8, 1.1), 0x46325f, [2.7, 8.2, 0.1], [0.2, 0.3, -0.25]);
    },
    warden() {},
    pillar: [4, 1.7, 1.2, 0x46325f, 0x6d5590],
    banner: 0x6a2a8a,
  },
];

/* the grand ring of a tenth floor: double-height pillars, broken beams, long banners, a marked duelling floor */
const flGrand = (k, r) => {
  const [n, w, t, c, cap] = FLSET[r].pillar,
    col = FLSET[r].banner,
    lit = REALMS[r][3];
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * PI * 2,
      h = 15 + (i % 2) * 2;
    if (i == 5 || i == 6) continue;
    k.rim(a, 30.5, (g) => {
      g.add(new T.CylinderGeometry(t, w, h + 3, n), c, [0, h / 2 - 1.5, 0], [0, PI / 4, 0]);
      g.add(box(w * 2.6, 1, w * 2.6), cap, [0, 0.2, 0]);
      g.add(box(w * 2.4, 1.1, w * 2.4), cap, [0, h + 0.4, 0]);
      g.add(cone(w * 0.9, 3, 4), cap, [0, h + 2.4, 0], [0, PI / 4, 0]);
      g.add(box(3.6, 0.24, 0.3), 0xb39a6a, [0, h - 1.6, w + 0.5]);
      g.add(box(2.8, 8.4, 0.12), col, [0, h - 5.9, w + 0.55]);
      g.add(cone(1.4, 1.8, 3), col, [0, h - 10.9, w + 0.55], [PI, 0, 0], [1.15, 1, 0.05]);
      g.add(ico(0.62), lit, [0, h - 5.2, w + 0.64], [0, 0, PI / 4], [1, 1.5, 0.12], true);
      for (const e of [-1, 1]) g.add(box(0.16, 8, 0.14), 0xb39a6a, [e * 1.2, h - 5.9, w + 0.58]);
    });
    if (i != 4 && i != 11 && i != 2)
      k.rim(((i + 1) / 12) * PI * 2, 29.6, (g) =>
        g.add(box(13.5, 1.2, 1.6), cap, [0, 16.4, 0], [0, 0, i % 2 ? 0.12 : -0.12]),
      );
  }
  for (const q of [-1, 1])
    k.at(q * (r == 4 ? 12.4 : 7.2), 0, r == 4 ? -22.4 : -24.8, 0, 1, (g) => {
      g.add(cyl(0.7, 1.1, 2.6, n), c, [0, 0.9, 0]);
      g.add(cyl(1.4, 0.7, 0.8, 8), cap, [0, 2.5, 0]);
      g.add(cone(0.95, 2.4, 5), lit, [0, 3.9, 0], [0, q, 0], 1, true);
      g.add(cone(0.5, 1.5, 5), 0xfff2d0, [0.15, 3.6, 0.35], [0, q, 0], 1, true);
    });
};
/* two gold bands and twelve wedges on the floor */
const flBands = (k) => {
  const arc = (r0, r1, a, b) =>
    k.poly(
      [
        [sin(a) * r0, cos(a) * r0],
        [sin(a) * r1, cos(a) * r1],
        [sin(b) * r1, cos(b) * r1],
        [sin(b) * r0, cos(b) * r0],
      ],
      0xb39a6a,
      0.02,
    );
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * PI * 2,
      b = ((i + 1) / 48) * PI * 2;
    arc(21.2, 21.6, a, b);
    arc(8.6, 8.9, a, b);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    k.poly(
      [
        [sin(a - 0.05) * 20.9, cos(a - 0.05) * 20.9],
        [sin(a + 0.05) * 20.9, cos(a + 0.05) * 20.9],
        [sin(a) * 16, cos(a) * 16],
      ],
      0xb39a6a,
      0.02,
    );
  }
};

/* floor 50: a giant's seat built from the ships he sank. It is an open arch: the dock runs out beneath it and the ship shows on every side */
const flThrone = (k) => {
  const wood = 0x8a5a40,
    old = 0x5e4032,
    gold = 0xd9a441,
    iron = 0x5d6c80,
    red = 0xa03050;
  k.at(0, 0, -25, 0, 1, (g) => {
    for (const e of [-1, 1]) {
      /* hull ribs: legs, back posts and horns in one sweep */
      g.path(
        [
          [e * 3.5, -1.2, 0],
          [e * 4, 1.8, 0],
          [e * 3.6, 4.2, 0],
          [e * 2.9, 7, -0.4],
          [e * 3.1, 9.4, -0.4],
          [e * 4.4, 11.4, -0.2],
        ],
        0.52,
        0.12,
        wood,
        6,
      );
      g.path(
        [
          [e * 3.4, 3.8, -0.4],
          [e * 4.8, 5.8, -0.6],
          [e * 5.2, 7.8, -0.6],
          [e * 4.9, 9.2, -0.5],
        ],
        0.3,
        0.08,
        old,
        5,
      );
      g.add(box(2.4, 0.7, 2.6), 0x6d5590, [e * 4.1, 0.1, 0.1]);
      g.add(box(1.7, 0.5, 1.9), 0x5c477c, [e * 4.1, 0.65, 0.1]);
      g.add(box(0.7, 1.2, 2.2), old, [e * 2.55, 5.5, 0.4]);
      g.add(box(0.9, 0.25, 2.4), gold, [e * 2.55, 6.2, 0.4]);
      flSkull(g, e * 2.55, 6.3, 1, 0.5);
      g.seg([e * 5.9, -0.4, 0.9], [e * 4.4, 4, 0.2], 0.2, 0.16, iron, 5);
      g.path(
        [
          [e * 4.6, 1.2, 1],
          [e * 5.1, 0.2, 1.1],
          [e * 6.1, 0.1, 1.1],
          [e * 7, 1, 1],
        ],
        0.24,
        0.12,
        iron,
        5,
      );
      g.add(new T.TorusGeometry(0.4, 0.1, 4, 8), iron, [e * 4.3, 4.3, 0.2]);
      g.add(ico(0.3), 0xffd08a, [e * 3.05, 3.2, 0.75], [0, 0, 0], 1, true);
      g.seg([e * 3.05, 3.4, 0.75], [e * 3.05, 4.5, 0.75], 0.04, 0.04, old, 3);
    }
    g.add(box(6.6, 0.6, 2.4), old, [0, 4.7, 0.2]);
    g.add(box(6.9, 0.25, 0.3), gold, [0, 4.85, 1.4]);
    g.add(box(4.2, 0.3, 2), red, [0, 5.15, 0.3]);
    for (let i = 0; i < 5; i++)
      g.add(cone(0.6, 1.3 - (i % 2) * 0.4, 3), red, [-2 + i, 4 - (i % 2) * -0.1, 1.35], [PI, 0, 0], [1, 1, 0.12]);
    /* a ship's wheel for a halo */
    g.add(new T.TorusGeometry(1.75, 0.17, 5, 18), gold, [0, 8.1, -0.5]);
    g.add(new T.TorusGeometry(0.5, 0.14, 5, 10), gold, [0, 8.1, -0.5]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      g.seg([sin(a) * 0.5, 8.1 + cos(a) * 0.5, -0.5], [sin(a) * 2.45, 8.1 + cos(a) * 2.45, -0.5], 0.09, 0.13, gold, 5);
    }
  });
  /* drowned colonnade of broken masts, lanterns and rags, along both sides of the approach */
  for (const q of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const a = PI + q * (0.62 + i * 0.36),
        h = [13, 10, 14, 8.5][i];
      k.rim(a, 25.9, (g) => {
        g.seg([0, -1, 0], [q * 0.5, h, 0], 0.5, 0.3, old, 6);
        g.seg([-2.3, h * 0.78, 0.1], [2.6, h * 0.74, 0.1], 0.17, 0.17, wood, 5);
        const s = new T.PlaneGeometry(3.6, h * 0.42, 4, 3),
          p = s.attributes.position;
        for (let v = 0; v < p.count; v++) {
          p.setZ(v, sin(v * 1.7) * 0.25);
          if (p.getY(v) < -h * 0.2) p.setY(v, p.getY(v) + seed(v, i) * 1.8);
        }
        const b = s.clone();
        b.rotateY(PI);
        g.add(s, 0x6a5a86, [0.1, h * 0.55, 0.3]);
        g.add(b, 0x57486f, [0.1, h * 0.55, 0.28]);
        g.seg([2.4, h * 0.74, 0.2], [2.4, h * 0.74 - 1.6, 0.2], 0.04, 0.04, old, 3);
        g.add(ico(0.42), 0xffd08a, [2.4, h * 0.74 - 1.9, 0.2], [0, 0, 0], 1, true);
      });
    }
  /* what he kept: heaps of gold */
  for (const q of [-1, 1])
    k.at(q * 10.2, 0, -23.3, 0, 1, (g) => {
      g.add(cone(1.7, 1.3, 8), gold, [0, 0.4, 0]);
      g.add(cone(1.1, 0.9, 7), 0xc48f34, [q * 1.6, 0.25, 0.2]);
      for (let i = 0; i < 8; i++)
        g.add(
          cyl(0.2, 0.2, 0.07, 6),
          0xffd98a,
          [sin(i * 2.1) * (1 + i * 0.08), 0.45 + seed(i, 2) * 0.4, cos(i * 2.1) * 0.9],
          [seed(i, 1), i, seed(i, 3)],
        );
      g.add(box(1.2, 0.7, 0.8), wood, [q * -0.5, 0.9, -0.4], [0.2, 0.4, 0.2]);
    });
};
/* ---------- build once, show or hide ---------- */
const flCache = {},
  flOnce = (key, f) => flCache[key] || (flCache[key] = f());
const flMake = (f, far) => {
  const k = flKit();
  f(k);
  const g = k.done(flHost, far ? flFarM : flStoneM, far ? flFarLitM : flLitM, !far);
  g.visible = false;
  return g;
};
/* a realm in pieces, each built on its own, so none of them takes long */
const FLPIECE = {
  floor: (r) => {
    const g = flMake((k) => flTiles[r](k), true);
    g.children[0].castShadow = false;
    return g;
  },
  ring: (r) =>
    flMake((k) => {
      FLSET[r].base(k);
      const c = FLAIR[r].step;
      for (let i = 0; i < 44; i++)
        if (abs(i - 22) > 1 && seed(i, r + 20) > 0.16)
          k.rim((i / 44) * PI * 2, 24.45, (g) =>
            g.add(box(3.1, 0.5, 0.8), c, [0, 0.1, 0], [(seed(i, r) - 0.5) * 0.16, 0, (seed(r, i) - 0.5) * 0.1]),
          );
    }),
  sky: (r) => flMake(FLSET[r].sky, true),
  arch: (r) => flMake((k) => k.at(0, 0, -24.9, 0, 1, FLSET[r].arch)),
};
const flPiece = (r, n) => flOnce(n + r, () => FLPIECE[n](r));
const flProp = (r, v) => flOnce('prop' + r + v, () => flMake(FLSET[r].v[v]));
const flWarden = (r) =>
  flOnce('warden' + r, () =>
    flMake((k) => {
      flGrand(k, r);
      k.at(0, 3.6, -39, 0, 0.85, FLSET[r].warden);
    }),
  );
const flMarks = () => flOnce('marks', () => flMake(flBands, true));
const flKing = () => flOnce('king', () => flMake(flThrone));

/* ---------- curses ----------
   One sign each: burned into the floor, hung over the way up, and dressing the edge of the arena. */
const flArc = (r, w, a, b, n) => {
  const p = [];
  for (let i = 0; i <= n; i++) {
    const t = lerp(a, b, i / n);
    p.push([sin(t) * r, cos(t) * r]);
  }
  for (let i = n; i >= 0; i--) {
    const t = lerp(a, b, i / n);
    p.push([sin(t) * (r - w), cos(t) * (r - w)]);
  }
  const q = [];
  for (let i = 0; i < n; i++) q.push([p[i], p[i + 1], p[2 * n - i], p[2 * n + 1 - i]]);
  return q;
};
const flSpin = (p, t, x = 0, y = 0, s = 1) =>
  p.map(([a, b]) => [x + (a * cos(t) + b * sin(t)) * s, y + (b * cos(t) - a * sin(t)) * s]);
const FLCURSE = [
  {
    c: 0x9fb8e8,
    mote: [-0.42, 0, 0, 0.1],
    sign: () => [
      [
        [-0.34, 0.12],
        [0.34, 0.12],
        [0.68, -0.66],
        [-0.68, -0.66],
      ],
      ...flArc(0.36, 0.13, -1.9, 1.9, 10).map((q) => q.map(([x, y]) => [x, y + 0.36])),
    ],
    /* iron weights on leaning gallows */
    rim(k) {
      flEach(k, 0.42, 8, 25.4, (g, i) => {
        g.path(
          [
            [0, -0.5, -0.5],
            [0, 5.4, -0.7],
            [0, 6, 1],
          ],
          0.22,
          0.15,
          0x4a4038,
          5,
        );
        flChain(g, [0, 6, 1], [0, 2.4, 1], 0, 0x8a92a0, 8);
        g.add(ico(1.05, 1), 0x59627a, [0, 1.5, 1], [i, 0, 0]);
        g.add(cyl(1.08, 1.08, 0.22, 9), 0x9fb8e8, [0, 1.5, 1], [0, 0, 0], 1, true);
      });
    },
  },
  {
    c: 0xc9b06a,
    mote: [-0.05, 0.35, 0, 0.2],
    sign: () => [
      [
        [-0.08, 0.42],
        [-0.4, 0.72],
        [-0.76, 0.42],
        [-0.7, 0],
        [-0.12, -0.72],
        [0.02, -0.32],
        [-0.2, -0.05],
        [0.02, 0.16],
      ],
      [
        [0.08, 0.46],
        [0.16, 0.18],
        [-0.05, -0.05],
        [0.16, -0.34],
        [0.02, -0.74],
        [0.72, 0],
        [0.78, 0.42],
        [0.42, 0.72],
      ],
    ],
    /* dead saplings that keep dropping leaves */
    rim(k) {
      flEach(k, 0.42, 10, 25.2, (g, i) => {
        const b = seed(i, 1) - 0.5;
        g.path(
          [
            [0, -0.4, 0],
            [b, 1.6, 0.2],
            [b * 3, 2.7, 0.6],
            [b * 4, 2.3, 1.3],
          ],
          0.17,
          0.05,
          0x7c725c,
          4,
        );
        for (const q of [-1, 1])
          g.path(
            [
              [b, 1.6, 0.2],
              [b + q * 0.9, 2.6, 0],
              [b + q * 1.5, 2.2, 0.4],
            ],
            0.1,
            0.03,
            0x7c725c,
            4,
          );
        for (let l = 0; l < 6; l++)
          g.add(
            ico(0.2),
            l % 2 ? 0xb08a48 : 0x8f6a44,
            [(seed(i, l) - 0.5) * 3, l < 3 ? 0.12 : 2 + seed(l, i) * 0.7, seed(i, l + 8) * 1.6 - 0.3],
            [l, i, 0],
            [1.4, 0.2, 0.8],
          );
      });
    },
  },
  {
    c: 0xe88a98,
    mote: [0.02, 0.5, 1, 0.13],
    sign: () => [
      ...Array.from({ length: 11 }, (_, i) =>
        flSpin(
          [
            [-0.21, 0.78],
            [0.21, 0.78],
            [0, 0.24],
          ],
          (i / 11) * PI * 2,
        ),
      ),
    ],
    /* the arena is a mouth */
    rim(k) {
      for (let i = 0; i < 46; i++) {
        const a = ((i + 0.5) / 46) * PI * 2;
        if (abs(a - PI) < 0.24) continue;
        const h = 1.3 + seed(i, 3) * 1.1;
        k.rim(a, 24.75, (g) => {
          g.add(cone(0.52, h, 5), 0xf0e0cc, [0, h / 2 - 0.1, 0.12], [0.24, i, 0]);
          g.add(ico(0.62), 0x9a4452, [0, 0, -0.2], [i, 0, 0], [1.35, 0.7, 1]);
        });
      }
    },
  },
  {
    c: 0xffb52e,
    mote: [0.55, 1.3, 0, 0.12],
    sign: () =>
      [-1, 0, 1].map((i) => [
        [0.42 + i * 0.42, 0.78 - abs(i) * 0.14],
        [0.1 + i * 0.42, 0.1],
        [-0.42 + i * 0.36, -0.78 + abs(i) * 0.14],
        [-0.1 + i * 0.42, 0.12],
      ]),
    /* torn war flags */
    rim(k) {
      flEach(k, 0.42, 11, 25.3, (g, i) => {
        g.seg([0, -0.5, 0], [0.25, 6, 0], 0.12, 0.08, 0x4a3a34, 5);
        g.add(cone(0.18, 0.8, 4), 0xffd06a, [0.27, 6.3, 0], [0, 0, 0], 1, true);
        for (let q = 0; q < 3; q++)
          g.add(
            cone(0.42 - q * 0.06, 2.8 - q * 0.5 + seed(i, q), 3),
            q % 2 ? 0xd8801c : 0xb84a1c,
            [1.5, 5.4 - q * 0.85, 0.1 * q],
            [0, 0, -1.45 - q * 0.12 - seed(q, i) * 0.2],
            [1, 1, 0.2],
          );
      });
    },
  },
  {
    c: 0xc8f6ff,
    mote: [0.004, 0.06, 0, 0.17],
    sign: () =>
      Array.from({ length: 6 }, (_, i) =>
        flSpin(
          [
            [0, 0.02],
            [-0.42, 0.7],
            [0.42, 0.7],
          ],
          (i / 6) * PI * 2,
          sin((i / 6) * PI * 2) * (0.06 + seed(i, 2) * 0.16),
          cos((i / 6) * PI * 2) * (0.06 + seed(i, 2) * 0.16),
          0.92,
        ),
      ),
    /* standing panes and splinters */
    glass: 1,
    rim(k) {
      flEach(k, 0.42, 13, 25.2, (g, i) => {
        for (let q = 0; q < 4; q++) {
          const h = 1.4 + seed(i, q) * 3.4;
          g.add(
            new T.CylinderGeometry(0.06, 0.62, h, 4),
            q % 2 ? 0xc8f6ff : 0x9fdcf0,
            [(q - 1.5) * 0.75, h / 2 - 0.2, seed(q, i) * 0.7],
            [(seed(i, q + 5) - 0.5) * 0.3, i + q, (q - 1.5) * -0.16],
            [1, 1, 0.35],
          );
        }
      });
    },
  },
  {
    c: 0xc6a2ff,
    mote: [0.03, 0.15, 0, 0.12],
    sign: () => [
      ...flArc(0.86, 0.1, 0.25, 2.6, 12),
      ...flArc(0.86, 0.1, 3.4, 5.75, 12),
      ...flArc(0.58, 0.1, -0.9, 1.7, 10),
      ...flArc(0.58, 0.1, 2.2, 4.9, 10),
      ...flArc(0.3, 0.3, 0, PI * 2, 10),
    ],
    /* bells that never stop ringing */
    rim(k) {
      flEach(k, 0.42, 8, 25.5, (g, i) => {
        for (const q of [-1, 1]) g.seg([q * 1.3, -0.5, 0], [q * 1, 4.2, 0], 0.17, 0.14, 0x5a4a5e, 5);
        g.add(box(2.9, 0.3, 0.4), 0x5a4a5e, [0, 4.2, 0]);
        g.add(cyl(0.38, 0.95, 1.5, 8), 0xb08a5a, [0, 3.1, 0], [0.12 * (i % 2 ? 1 : -1), 0, 0]);
        g.add(cyl(0.98, 1.02, 0.16, 8), 0xc6a2ff, [0, 2.35, 0.08 * (i % 2 ? -1 : 1)], [0, 0, 0], 1, true);
        g.add(ico(0.22), 0x5a4a5e, [0, 2.1, 0]);
      });
    },
  },
];
const flSignM = glow(0xffffff, { transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide }),
  flSignTopM = glow(0xffffff, { transparent: true, side: T.DoubleSide });
const flCurse = (i) =>
  flOnce('curse' + i, () => {
    const v = [];
    for (const p of [...FLCURSE[i].sign(), ...flArc(1.06, 0.05, 0, PI * 2, 40)])
      for (let j = 1; j < p.length - 1; j++) v.push(...p[0], 0, ...p[j], 0, ...p[j + 1], 0);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    const g = new T.Group(),
      a = new T.Mesh(geo, flSignM),
      b = new T.Mesh(geo, flSignTopM);
    a.rotation.x = -PI / 2;
    a.position.y = 0.05;
    a.scale.setScalar(3.6);
    b.position.set(0, 11.3, -24.6);
    b.scale.setScalar(1.55);
    g.add(a, b);
    const k = flKit();
    FLCURSE[i].rim(k);
    k.done(g, FLCURSE[i].glass ? flGlassM : flStoneM, flLitM, !FLCURSE[i].glass);
    flHost.add(g);
    g.visible = false;
    return g;
  });
/* Echo also sends a slow ring across the floor */
const flEcho = new T.Mesh(
  new T.RingGeometry(0.975, 1, 64),
  glow(0xc6a2ff, { transparent: true, opacity: 0, depthWrite: false }),
);
flEcho.rotation.x = -PI / 2;
flEcho.position.y = 0.045;
flHost.add(flEcho);

/* drifting motes, moved on the graphics card: one cloud for the realm, one for the curse */
const flTime = { value: 0 },
  flMotes = (n) => {
    const p = [];
    for (let i = 0; i < n; i++) p.push(random(), random(), random());
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        t: flTime,
        dots: qDots,
        c: { value: new T.Color() },
        rise: { value: 0 },
        swirl: { value: 0 },
        pull: { value: 0 },
        size: { value: 0.1 },
      },
      vertexShader:
        'uniform float dots,t,rise,swirl,pull,size;varying float k;void main(){float r=mix(3.+30.*sqrt(position.z),30.*(1.-fract(position.z+t*.07)),pull),y=fract(position.y+t*rise*(.6+position.z*.8)),a=position.x*6.283+t*swirl*(.25+position.y*.3);vec4 m=modelViewMatrix*vec4(sin(a)*r+sin(t*.7+position.y*40.)*.5,y*14.,cos(a)*r+cos(t*.6+position.x*40.)*.5,1.);k=smoothstep(0.,.08,y)*smoothstep(1.,.75,y)*(.65+.35*sin(t*2.+position.x*60.))*smoothstep(2.,5.,-m.z);gl_PointSize=min(size*480./max(-m.z,.1),18.)*dots;gl_Position=projectionMatrix*m;}',
      fragmentShader:
        'uniform vec3 c;varying float k;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c,smoothstep(.5,.05,d)*k*.8);}',
    });
    const o = new T.Points(g, m);
    o.frustumCulled = false;
    flHost.add(o);
    return m.uniforms;
  };
const flAir = flMotes(130),
  flHex = flMotes(110);

/* ---------- the way up ---------- */
const flStairM = flSee(M(0x82906a)),
  flWayM = glow(0x222222),
  flStairK = [];
const flStair = (() => {
  const g = new T.Group(),
    s = [],
    e = [];
  for (let i = 0; i < 12; i++) {
    const y = 0.25 + i * 0.5,
      z = -25.9 - i * 0.85;
    s.push(shift(box(6, 0.5 + i * 0.25, 0.9), 0, y - i * 0.125, z));
    e.push(shift(box(5.2, 0.07, 0.16), 0, y + 0.28, z + 0.38));
  }
  s.push(shift(box(8, 1.6, 5), 0, 5.5, -38.2), shift(cyl(3, 1.2, 24, 6), 0, -7, -38.4));
  for (const q of [-1, 1]) {
    s.push(shift(box(0.7, 5.2, 0.7), q * 2.3, 8.6, -39));
    for (const i of [1, 5, 9]) s.push(shift(box(0.5, 1.5, 0.5), q * 3.15, 1 + i * 0.5, -25.9 - i * 0.85));
  }
  s.push(shift(box(5.8, 0.8, 0.9), 0, 11.4, -39));
  mesh(merge(s), flStairM, 0, 0, 0, g);
  const l = mesh(merge(e), flWayM, 0, 0, 0, g);
  l.castShadow = false;
  flStairK.push(l.geometry);
  const d = mesh(box(3.9, 4.8, 0.15), flWayM, 0, 8.7, -39.1, g);
  d.castShadow = false;
  flHost.add(g);
  return g;
})();
/* portal: children[0] is turned by game.js */
const portalG = new T.Group();
{
  const o = new T.Mesh(new T.TorusGeometry(1.75, 0.2, 6, 8), lampM),
    d = new T.Mesh(
      new T.CircleGeometry(1.62, 26),
      glow(0xfff6e0, { transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false }),
    );
  const add = (g, m, x, y, z, p = portalG) => {
      const q = new T.Mesh(g, m);
      q.position.set(x, y, z);
      p.add(q);
      return q;
    },
    flat = (g, m, x, z) => {
      const q = add(g, m, x, -1.75, z);
      q.rotation.x = -PI / 2;
      return q;
    };
  portalG.add(o, d);
  add(new T.TorusGeometry(1.32, 0.07, 5, 6), lampM, 0, 0, 0);
  const beamM = glow(0xffffff, {
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  });
  add(new T.CylinderGeometry(1.5, 1.9, 34, 20, 1, true).translate(0, 17, 0), beamM, 0, -1.8, 0);
  flat(new T.RingGeometry(2.5, 2.75, 40), lampM, 0, 0);
  /* arrows along the floor toward the stair */
  for (let i = 0; i < 3; i++)
    flat(
      merge([shift(box(0.32, 1.5, 0.01), -0.46, 0, 0, 0, -0.72), shift(box(0.32, 1.5, 0.01), 0.46, 0, 0, 0, 0.72)]),
      glow(0xfff6e0, { transparent: true, depthWrite: false }),
      0,
      8.6 - i * 1.7,
    ).name = 'arrow';
  /* where the player came in: the sea-coloured ring that leads back to the island */
  const backM = glow(0x7df3e4, { transparent: true, opacity: 0.75, depthWrite: false });
  flat(new T.RingGeometry(1.7, 1.95, 36), backM, 0, 38);
  flat(new T.RingGeometry(0.9, 1, 6), backM, 0, 38);
  flat(
    merge([shift(box(0.2, 0.95, 0.01), -0.3, 0, 0, 0, 0.72), shift(box(0.2, 0.95, 0.01), 0.3, 0, 0, 0, -0.72)]),
    backM,
    0,
    38,
  );
  add(
    new T.CylinderGeometry(1.7, 1.8, 2.4, 28, 1, true),
    glow(0x7df3e4, {
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
    0,
    -0.6,
    38,
  );
}
portalG.position.set(0, 1.8, -20);
portalG.visible = false;
tower.add(portalG);
const flArrows = portalG.children.filter((o) => o.name == 'arrow');

/* the ship home. ships.js fits its gangplank to these positions, and the dock runs under the throne */
const home = ship(true);
home.position.set(0, -1.4, -32);
home.rotation.y = PI * 0.92;
home.scale.setScalar(1.7);
home.visible = false;
tower.add(home);
const dock = mesh(
  merge([
    ...Array.from({ length: 10 }, (_, i) => shift(box(5, 0.3, 0.82), 0, 0.1, 4.05 - i * 0.9)),
    ...[-1, 1].flatMap((q) => [
      shift(box(0.3, 0.3, 9), q * 2.1, -0.18, 0),
      shift(box(0.34, 2.6, 0.34), q * 2.5, -0.7, 1),
      shift(box(0.34, 2.6, 0.34), q * 2.5, -0.7, -4.2),
    ]),
  ]),
  0x8a5a36,
  0,
  -0.3,
  -26.5,
  tower,
);
dock.visible = false;
const flLamp = new T.PointLight(0xffffff, 0.8, 46, 1.5);
flLamp.position.set(0, 6, -19);
flHost.add(flLamp);

/* ---------- dressing a floor ---------- */
let flNow = 0,
  flOpen = 0,
  flDawn = 0,
  flT = 0,
  flAirNow = FLAIR[0];
const flMidA = new T.Color(),
  flTopA = new T.Color(),
  flTmp = new T.Color(),
  flSize = new T.Vector2();
const FLPAIR = [
  [0, 1],
  [2, 3],
  [1, 2],
  [0, 3],
  [1, 3],
  [0, 2],
];
const flDress = (n) => {
  const r = clamp(floor((n - 1) / 10), 0, 4),
    i = (n - 1) % 10,
    boss = n % 10 == 0,
    king = n == 50,
    A = king ? FLKING : FLAIR[r],
    [, wall, , lamp] = REALMS[r],
    R0 = { floor: flPiece(r, 'floor'), ring: flPiece(r, 'ring'), sky: flPiece(r, 'sky'), arch: flPiece(r, 'arch') },
    cu = (n - 1) % 6,
    C = FLCURSE[cu];
  for (const key in flCache) flCache[key].visible = false;
  const flip = i & 1 ? -1 : 1,
    turn = i * 0.63;
  R0.floor.visible = true;
  R0.floor.rotation.y = (i * PI) / 2 + (r == 1 || r == 4 ? i * 0.3 : 0);
  R0.ring.visible = true;
  R0.ring.scale.x = flip;
  R0.sky.visible = !king;
  R0.sky.rotation.y = turn;
  R0.arch.visible = !king;
  R0.arch.scale.x = flip;
  if (!boss)
    FLPAIR[(i + r) % 6].forEach((v, q) => {
      const g = flProp(r, v);
      g.visible = true;
      g.scale.x = q ? -flip : flip;
    });
  if (boss) flWarden(r).visible = flMarks().visible = true;
  if (king) flKing().visible = true;
  flStair.visible = !king;
  flStair.scale.y = boss ? 0.56 : 1;
  const cg = flCurse(cu);
  cg.visible = true;
  cg.children[1].position.y = king ? 13.5 : boss ? 9.6 : 11.3;
  cg.children[1].scale.setScalar(boss && !king ? 1.05 : 1.55);
  flEcho.visible = cu == 5;
  flSignM.color.set(C.c);
  flSignTopM.color.set(C.c);
  slabM.color.set(A.crack[0]);
  slabM.emissive.set(A.crack[1]);
  wallM.color.set(wall).lerp(flTmp.set(A.step), 0.3);
  lampM.color.set(lamp);
  flStairM.color.set(A.step);
  flUnder.position.y = A.under[0];
  flUnder.scale.y = A.under[3];
  flUnder.visible = r != 4 || king;
  flUnderM.color.set(A.under[1]);
  flUnderM.emissive.set(A.under[2]);
  const air = (u, c, rise, swirl, pull, size) => {
    u.c.value.set(c);
    u.rise.value = rise;
    u.swirl.value = swirl;
    u.pull.value = pull;
    u.size.value = size;
  };
  air(flAir, A.mote[0], A.mote[2], A.mote[3], 0, A.mote[1]);
  air(flHex, C.c, C.mote[0], C.mote[1], C.mote[2], C.mote[3]);
  flLamp.color.set(A.light);
  if (n != flNow || !portal) flOpen = 0;
  flDawn = 0;
  flNow = n;
  flAirNow = A;
  /* the air thickens and leans toward the next realm as you climb */
  const next = FLAIR[Math.min(r + 1, 4)],
    k = king ? 0 : i / 9;
  flMidA.set(A.mid).lerp(flTmp.set(next.mid), k * 0.22);
  flTopA.set(A.top).lerp(flTmp.set(next.top), k * 0.3);
  skyU.top.value.copy(flTopA);
  skyU.mid.value.copy(flMidA);
  skyU.sunC.value.set(A.sun);
  skyU.dir.value.set(...A.dir).normalize();
  scene.fog.color.copy(flMidA);
  scene.fog.near = A.fog[0] - k * 4;
  scene.fog.far = A.fog[1] - k * 14;
  hemi.color.set(A.hemi[0]);
  hemi.groundColor.set(A.hemi[1]);
  hemi.intensity = A.hemi[2];
  sun.color.set(A.key[0]);
  sun.intensity = A.key[1];
};
/* once per drawn frame, only while the tower is on screen */
slab.frustumCulled = false;
slab.onBeforeRender = () => {
  const t = perf,
    dt = clamp(t - flT, 0, 0.05),
    A = flAirNow,
    open = portal || shipOut;
  flT = t;
  flTime.value = calm ? t * 0.3 : t;
  flOpen = open ? Math.min(1, flOpen + dt * 0.8) : 0;
  R.getDrawingBufferSize(flSize);
  flCut.value.set(
    flSize.x / 2,
    flSize.y / 2,
    Math.max(0, hypot(cam.position.x - P.x, cam.position.y - P.y - 1.5, cam.position.z - P.z) - 1.6),
  );
  const beat = calm ? 0 : sin(t * (flNow % 6 == 4 ? 7 : 1.8)),
    quiet = 1 - flOpen * 0.75;
  flSignM.opacity = (0.5 + beat * 0.08) * quiet;
  flSignTopM.color.set(FLCURSE[(flNow - 1) % 6].c).multiplyScalar(0.9 + beat * 0.1);
  flSignTopM.opacity = 1 - flOpen * 0.9;
  if (flEcho.visible) {
    const e = (t * 0.22) % 1;
    flEcho.scale.setScalar(3.6 + e * 20);
    flEcho.material.opacity = calm ? 0 : (1 - e) * 0.4 * quiet;
  }
  /* the steps light one after another, then the door at the top */
  flWayM.color.copy(lampM.color).multiplyScalar(0.12 + flOpen * 0.66);
  flStairK[0].setDrawRange(0, flOpen ? 36 * Math.ceil(flOpen * 12) : Infinity);
  flArrows.forEach((o, i) => (o.material.opacity = calm ? 0.7 : 0.3 + 0.6 * Math.max(0, sin(t * 4 - i * 0.9))));
  flLitM.color.setScalar(calm ? 1 : 0.94 + sin(t * 9) * 0.03 + sin(t * 5.3) * 0.03);
  flLamp.intensity = (0.7 + flOpen * 0.15) * (calm ? 1 : 0.95 + sin(t * 8.1) * 0.05);
  if (flNow != 50) {
    flUnder.position.y = A.under[0] + (calm ? 0 : sin(t * 0.6) * 0.12);
    return;
  }
  /* the King is dead: morning comes up behind the ship */
  if (shipOut && flDawn < 1) {
    flDawn = Math.min(1, flDawn + dt * 0.25);
    const k = smooth(0, 1, flDawn);
    skyU.top.value.copy(flTopA).lerp(flDay.top, k);
    skyU.mid.value.copy(flMidA).lerp(flDay.mid, k);
    skyU.sunC.value.set(A.sun).lerp(flDay.sun, k);
    scene.fog.color.copy(skyU.mid.value);
    hemi.color.set(A.hemi[0]).lerp(flDay.h, k);
    sun.color.set(A.key[0]).lerp(flDay.k, k);
    flUnderM.color.set(A.under[1]).lerp(flTmp.set(0x1c8d96), k);
  }
};
const setLook = () => {
  const t = S.mode == 'tower';
  island.visible = !t;
  tower.visible = t;
  if (t) {
    flDress(flLook(Math.max(1, S.floor)));
    return;
  }
  const D = flDay;
  skyU.top.value.copy(D.top);
  skyU.mid.value.copy(D.mid);
  skyU.sunC.value.copy(D.sun);
  skyU.dir.value.copy(D.dir);
  scene.fog.color.copy(D.fog);
  scene.fog.near = D.near;
  scene.fog.far = D.far;
  hemi.color.copy(D.h);
  hemi.groundColor.copy(D.g);
  hemi.intensity = D.hi;
  sun.color.copy(D.k);
  sun.intensity = D.ki;
};
const enterFloor = (n) => {
  clearMobs();
  shots.splice(0).forEach((s) => scene.remove(s.m));
  timers.length = 0;
  S.mode = 'tower';
  S.floor = n;
  setLook();
  portal = null;
  portalG.visible = false;
  shipOut = null;
  home.visible = dock.visible = n == 50;
  place({ x: 0, z: 18 });
  P.a = PI;
  camA = 0;
  P.inv = 1.2;
  const l = 9 + n,
    v = flLook(n),
    c = REALMS[floor((v - 1) / 10)][3];
  floorJob = null;
  restSet.visible = false;
  if (n % 10 == 0) {
    spawn('boss', 0, -8, l, { n: BOSSES[v], c, s: n == 50 ? 1.5 : 1.05, hp: n == 50 ? 2.1 : 1, final: n == 50 });
  } else {
    const k = 3 + floor((n % 10) / 3),
      pool =
        v < 11
          ? ['gloop', 'boar', 'knight', 'hound']
          : v < 21
            ? ['wisp', 'boar', 'knight', 'bell']
            : v < 31
              ? ['gloop', 'wisp', 'knight', 'golem', 'bell']
              : ['wisp', 'boar', 'knight', 'golem', 'hound', 'bell'];
    if (!jobStart(n, l, pool))
      for (let i = 0; i < k; i++) {
        const a = PI + (i - (k - 1) / 2) * 0.62;
        spawn(pickOf(pool), sin(a) * 13, cos(a) * 13, l, { s: 1 + floor(Math.min(n, 50) / 10) * 0.06 });
      }
  }
  const q = CURSES[(n - 1) % 6];
  toast(
    n == 50 ? 'The last floor' : 'Floor ' + n,
    floorJob
      ? floorJob.k == 'rest'
        ? JOB_TEXT.rest
        : `${JOB_TEXT[floorJob.k]}. Curse of ${q[0]}`
      : `Curse of ${q[0]}. ${q[1]}`,
  );
  beep(90, 60, 0.9, 'sawtooth', 0.2);
  save();
};
const floorClear = () => {
  if (S.mode != 'tower' || mobs.length || portal || shipOut || (floorJob && !floorJob.done)) return;
  if (S.floor % 10 == 0) S.bless = '';
  if (S.floor == 50) {
    S.won = true;
    shipOut = true;
    toast('The King is dead', 'Your ship is waiting');
    chord([392, 494, 587, 784, 988], 1.3);
    save();
    return;
  }
  portal = true;
  portalG.visible = true;
  heal(maxHp() * 0.35);
  S.mp = maxMp();
  chord([392, 523, 659]);
  say(
    S.floor % 10 == 0
      ? S.floor < 50
        ? `A warden falls. It carried a page${touchy() ? '. Open the book' : '. Press B to read it'}.`
        : 'A warden falls. The stair goes on.'
      : floorJob?.k == 'rest'
        ? 'Rested. The way up is open.'
        : 'The floor falls quiet. The way up is open.',
  );
};
const leave = () => {
  floorJob = null;
  S.mode = 'island';
  S.floor = 0;
  S.xp = S.xp;
  clearMobs();
  timers.length = 0;
  setLook();
  place({ x: 0, z: -31 });
  P.a = 0;
  camA = PI;
  save();
};
const goHome = () => {
  const m = floor(S.time / 60);
  endBox(
    'Home',
    `The sails fill. Behind you the island sinks into the morning. You leave at level ${S.lvl}, ${S.job ? (/^[AEIOU]/.test(jobName()) ? 'an ' : 'a ') + jobName() : 'with only a sword'}, after ${S.kills} monsters, ${S.deaths} ${S.deaths == 1 ? 'death' : 'deaths'} and ${m} minutes.`,
    [
      [
        'Start a new life',
        () => {
          S = fresh();
          save();
          location.reload();
        },
      ],
      ['Stay a while', close, 'quiet'],
    ],
  );
};

/* ---------- ready before it is needed ----------
   Every monster's model and shader, then every piece of every floor, nearest first, as small jobs (see qLater in scene.js). */
addEventListener('load', () => {
  for (const k in KIND)
    if (k != 'boss')
      qLater(() => {
        const g = new T.Group();
        KIND[k].make(g);
        qSend(g);
        qBuildAll(g);
      });
  qLater(() => {
    const g = new T.Group(),
      ghost = new T.SkinnedMesh(
        man.children.find((o) => o.isSkinnedMesh).geometry,
        glow(0, { skinning: true, transparent: true }),
      );
    g.add(ghost);
    ghost.bind(new T.Skeleton([], []), qOne);
    g.add(
      new T.InstancedMesh(fxIceG, fxIceM, 1),
      new T.Mesh(ghost.geometry, fxGoneMat(mobLit, { value: 1 }, { value: new T.Color() }, 0, 1)),
    );
    qBuildAll(g);
  }); /* after-images, spikes, a monster's end */
  qLater(() => qBuildAll(scene));
  const first = saved && saved.mode == 'tower' ? clamp(saved.floor, 1, 50) : 1,
    seen = new Set(),
    job = (key, f) => {
      if (!seen.has(key)) {
        seen.add(key);
        qLater(() => qSend(f()));
      }
    };
  for (let q = 0; q < 50; q++) {
    const n = ((first - 1 + q) % 50) + 1,
      r = floor((n - 1) / 10),
      i = (n - 1) % 10;
    for (const p of ['floor', 'ring', 'arch', 'sky']) job(p + r, () => flPiece(r, p));
    if (n % 10) for (const v of FLPAIR[(i + r) % 6]) job('prop' + r + v, () => flProp(r, v));
    else {
      job('warden' + r, () => flWarden(r));
      job('marks', flMarks);
    }
    job('curse' + ((n - 1) % 6), () => flCurse((n - 1) % 6));
    if (n == 50) job('king', flKing);
  }
  qLater(() => {
    qSend(tower);
    qBuildAll(tower);
  });
});
