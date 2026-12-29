'use strict';
/* ---------- renderer and light ---------- */
const canvas = $('view'),
  R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(58, 1, 0.1, 700);
scene.fog = new T.Fog(0xf3b99a, 60, 250);
const hemi = new T.HemisphereLight(0xb9dcee, 0x5c4a3a, 0.6),
  sun = new T.DirectionalLight(0xffd6a6, 0.72);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { near: 1, far: 150 });
sun.shadow.bias = -0.0015;
scene.add(hemi, sun, sun.target);

/* ---------- quality ----------
   Five steps from full to lightest. qSet() moves between them and the governor at the end of this file decides when.
   px and phone cap the pixel ratio. map is the shadow map size and reach half the width of ground it covers.
   far scales how far plants are drawn, thick how many of the small ones, few how many particles. */
const Q_STEPS = [
  { px: 1.75, phone: 1.5, map: 1280, reach: 27, far: 1, thick: 1, few: 1 },
  { px: 1.4, phone: 1.5, map: 1024, reach: 24, far: 0.85, thick: 0.85, few: 0.85 },
  { px: 1.15, phone: 1.4, map: 1024, reach: 20, far: 0.68, thick: 0.7, few: 0.7 },
  { px: 0.9, phone: 1.1, map: 768, reach: 16, far: 0.55, thick: 0.5, few: 0.5 },
  { px: 0.7, phone: 0.85, map: 512, reach: 12, far: 0.45, thick: 0.35, few: 0.35 },
];
const qPhone = matchMedia('(pointer:coarse)').matches || innerWidth < 800,
  qBest = qPhone ? 2 : 0,
  Q_KEY = 'wrecked-quality';
let qLevel = qBest;
try {
  qLevel = clamp(+localStorage.getItem(Q_KEY) || 0, qBest, Q_STEPS.length - 1) | 0;
} catch (e) {}
let qNow = Q_STEPS[qLevel];
const qDots = { value: 1 }; /* canvas height over 700: keeps points the same size on screen at every pixel ratio */
const qHooks = []; /* called after every change of step */
const resize = () => {
  const w = innerWidth,
    h = innerHeight;
  R.setPixelRatio(Math.min(devicePixelRatio || 1, qPhone ? qNow.phone : qNow.px));
  R.setSize(w, h, false);
  qDots.value = canvas.height / 700;
  cam.aspect = w / h;
  cam.fov = w < h ? 70 : 58;
  cam.updateProjectionMatrix();
};
addEventListener('resize', resize);
resize();

/* ---------- shadows ----------
   The lit square follows the hero, leans the way the camera looks and moves in whole texels, so edges do not crawl.
   Things in qCast exist only in the shadow pass: plain stand-ins for detailed models. */
const qCast = new T.Group();
qCast.visible = false;
scene.add(qCast);
const qSunX = new T.Vector3(),
  qSunY = new T.Vector3(),
  qSunZ = new T.Vector3(-38, 46, 52).normalize(),
  qLit = new T.Vector3(),
  qLook = new T.Vector3(),
  qSunAt = new T.Vector3();
qSunX.set(0, 1, 0).cross(qSunZ).normalize();
qSunY.copy(qSunZ).cross(qSunX);
const qShadowFit = () => {
  const c = sun.shadow.camera,
    r = qNow.reach;
  c.left = c.bottom = -r;
  c.right = c.top = r;
  c.updateProjectionMatrix();
  if (sun.shadow.mapSize.x != qNow.map) {
    sun.shadow.mapSize.set(qNow.map, qNow.map);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
};
qShadowFit();
/* world matrices are fresh when this runs, so moving them here moves the light for this frame only */
const qShadowAim = () => {
  const at = sun.target.position,
    ahead = run ? qNow.reach * 0.4 : 0,
    px = (qNow.reach * 2) / qNow.map,
    l = cam.getWorldDirection(qLook),
    f = hypot(l.x, l.z) || 1;
  qLit.set(at.x + (l.x / f) * ahead, at.y, at.z + (l.z / f) * ahead);
  const x = qLit.dot(qSunX),
    y = qLit.dot(qSunY);
  qLit.addScaledVector(qSunX, round(x / px) * px - x).addScaledVector(qSunY, round(y / px) * px - y);
  sun.target.matrixWorld.setPosition(qLit);
  sun.matrixWorld.setPosition(qSunAt.copy(qLit).addScaledVector(qSunZ, 79));
};
scene.onBeforeRender = qShadowAim;
/* every frame in play; now and then while the title or a window holds the world still */
let qBeat = 0;
const qShadowHook = () => {
  const draw = R.shadowMap.render;
  R.shadowMap.render = (lights, s, c) => {
    if (s !== scene || (sun.shadow.map && (!run || modal) && ++qBeat % 6)) return;
    qCast.visible = true;
    draw.call(R.shadowMap, lights, s, c);
    qCast.visible = false;
  };
};
qShadowHook();
canvas.addEventListener('webglcontextrestored', qShadowHook); /* three.js builds a new shadow pass then */

/* ---------- many moving parts, one draw ----------
   qFuse() draws parts that share a material as one rigid skin. The parts stay in the scene as its bones, on a layer
   the camera does not see, so everything that turns them works as before. Only rigid skins exist here, so one bone per vertex. */
const Q_BONES = 1;
T.ShaderChunk.skinbase_vertex = '#ifdef USE_SKINNING\nmat4 boneMat=getBoneMatrix(skinIndex.x);\n#endif';
T.ShaderChunk.skinnormal_vertex =
  '#ifdef USE_SKINNING\nobjectNormal=(bindMatrixInverse*(boneMat*vec4(objectNormal,0.))).xyz;\n#endif';
T.ShaderChunk.skinning_vertex =
  '#ifdef USE_SKINNING\ntransformed=(bindMatrixInverse*(boneMat*vec4(transformed,1.))).xyz;\n#endif';
const qOne = new T.Matrix4(),
  qOnes = [];
/* a twin of a material for skins. It shares the colour objects, so tinting one tints both */
const qSkinMat = (m) => {
  const u = m.userData;
  if (!u.skin) {
    const s = (u.skin = m.clone());
    s.skinning = true;
    s.userData = {};
    s.color = m.color;
    if (m.emissive) s.emissive = m.emissive;
  }
  return u.skin;
};
const qSkinGeo = (parts) => {
  const n = parts.reduce((s, o) => s + o.geometry.attributes.position.count, 0),
    g = new T.BufferGeometry(),
    b = new Float32Array(n);
  let at = 0;
  for (const k of ['position', 'normal', 'color']) {
    const d = new Float32Array(n * 3);
    let i = 0;
    for (const o of parts) {
      d.set(o.geometry.attributes[k].array, i);
      i += o.geometry.attributes[k].array.length;
    }
    g.setAttribute(k, new T.BufferAttribute(d, 3));
  }
  parts.forEach((o, i) => {
    const c = o.geometry.attributes.position.count;
    b.fill(i, at, at + c);
    at += c;
  });
  g.setAttribute('skinIndex', new T.BufferAttribute(b, 1));
  return g;
};
const qFuse = (host, parts, geo = qSkinGeo(parts)) => {
  while (qOnes.length < parts.length) qOnes.push(qOne);
  const o = new T.SkinnedMesh(geo, qSkinMat(parts[0].material));
  o.bind(new T.Skeleton(parts, qOnes.slice(0, parts.length)), qOne);
  o.castShadow = parts[0].castShadow;
  for (const p of parts) p.layers.set(Q_BONES);
  host.add(o);
  return o;
};

const M = (c, o = {}) => new T.MeshPhongMaterial({ color: c, flatShading: true, shininess: 0, specular: 0, ...o }),
  glow = (c, o = {}) => new T.MeshBasicMaterial({ color: c, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0, p) => {
  const o = new T.Mesh(g, m.isMaterial ? m : M(m));
  o.position.set(x, y, z);
  o.castShadow = true;
  if (p) p.add(o);
  return o;
};
const box = (w, h, d) => new T.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = 7) => new T.CylinderGeometry(a, b, h, n),
  ico = (r, d = 0) => new T.IcosahedronGeometry(r, d),
  cone = (r, h, n = 6) => new T.ConeGeometry(r, h, n);

/* ---------- shared clock, noise and mood for sky, sea and land ---------- */
/* skyT is the one clock every ambient shader reads. With reduced motion it stands still. */
const skyT = { value: 9 },
  skyTicks = [];
/* 128x128 tiling noise. r: soft hills, g: distance to cell edges (cracks, foam lace), b: fine grain */
const skyNoise = (() => {
  const N = 128,
    d = new Uint8Array(N * N * 4),
    h = (x, y, s) => {
      const v = sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
      return v - floor(v);
    };
  const soft = (x, y, f, s) => {
    x = (x / N) * f;
    y = (y / N) * f;
    const a = floor(x),
      b = floor(y),
      u = smooth(0, 1, x - a),
      v = smooth(0, 1, y - b),
      q = (i, j) => h((a + i) % f, (b + j) % f, s);
    return lerp(lerp(q(0, 0), q(1, 0), u), lerp(q(0, 1), q(1, 1), u), v);
  };
  const cells = (x, y, f) => {
    x = (x / N) * f;
    y = (y / N) * f;
    let a = 9,
      b = 9;
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++) {
        const cx = floor(x) + i,
          cy = floor(y) + j,
          wx = (cx + f) % f,
          wy = (cy + f) % f,
          l = hypot(cx + h(wx, wy, 5) - x, cy + h(wx, wy, 6) - y);
        if (l < a) {
          b = a;
          a = l;
        } else if (l < b) b = l;
      }
    return clamp((b - a) * 1.3, 0, 1);
  };
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      d.set(
        [
          255 *
            (soft(x, y, 4, 1) * 0.5 + soft(x, y, 8, 2) * 0.28 + soft(x, y, 16, 3) * 0.15 + soft(x, y, 32, 4) * 0.07),
          255 * cells(x, y, 7),
          255 * (soft(x, y, 24, 7) * 0.5 + soft(x, y, 64, 8) * 0.5),
          255,
        ],
        (y * N + x) * 4,
      );
  const t = new T.DataTexture(d, N, N, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
})();

/* ---------- sky ---------- */
/* top, mid and sunC belong to setLook(). The rest is set below from where the hero stands. */
const skyU = {
  top: { value: new T.Color(0x2f8fa8) },
  mid: { value: new T.Color(0xf3b99a) },
  sunC: { value: new T.Color(0xfff0c4) },
  dir: { value: new T.Vector3(-0.55, 0.26, 0.8).normalize() },
  heart: { value: new T.Vector3(0, 0.2, -1) },
  omen: { value: 0 },
  veil: { value: 1 },
  t: skyT,
  tex: { value: skyNoise },
};
const skyBall = new T.SphereGeometry(500, 24, 16);
const sky = new T.Mesh(
  skyBall,
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyU,
    vertexShader:
      'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top,mid,sunC,dir,heart;uniform float t,omen,veil;uniform sampler2D tex;varying vec3 p;
 void main(){vec3 n=normalize(p);float d=max(dot(n,dir),0.);
  float grain=texture2D(tex,n.xz*.35).r-.5,h=clamp(n.y*2.1+grain*.1,0.,1.);
  vec3 c=mix(mid,top,pow(h,.68));
  c=mix(c,mid*vec3(1.08,.93,.98),smoothstep(.17,.03,abs(n.y-.12+grain*.08))*.35);
  c+=sunC*(pow(d,5.)*.16+pow(d,40.)*.2);
  /* two sheets of high cloud sliding over each other */
  if(n.y>.02){vec2 u=n.xz/(n.y+.16);
   float a=texture2D(tex,u*vec2(.045,.12)+vec2(t*.0011,0.)).r,b=texture2D(tex,u*vec2(.11,.26)-vec2(t*.0021,.3)).r;
   float far=smoothstep(.04,.22,n.y),s1=smoothstep(.5,.68,a*.72+b*.3),s2=smoothstep(.55,.63,b*.7+a*.33);
   vec3 lit=mix(mid,vec3(1.,.95,.86),.55)+sunC*pow(d,6.)*.25;
   c=mix(c,mix(lit,top,.35),s1*far*.5*veil);c=mix(c,lit,s2*far*.55*veil);}
  /* the bruise that hangs over the mountain */
  float m=max(dot(n,heart),0.),sw=texture2D(tex,n.xy*.5+vec2(t*.002,-t*.003)).r;
  c=mix(c,vec3(.2,.11,.3),omen*smoothstep(.72,1.,m+(sw-.5)*.22)*.8);
  c+=vec3(.75,.16,.6)*omen*pow(m,46.)*(.4+.12*sin(t*.8));
  c=mix(c,sunC+.12,smoothstep(.9975,.9982,d)*step(-.02,n.y));c+=sunC*pow(d,420.)*.45;
  gl_FragColor=vec4(c,1.);}`,
  }),
);
sky.frustumCulled = false;
scene.add(sky);

/* cloud banks: flat-bottomed low-poly heaps in three rings, coloured from the sky uniforms */
const skyBanks = new T.Group();
sky.add(skyBanks);
{
  const vs =
    'varying vec3 n;varying float h;attribute float lift;void main(){n=normalize(mat3(modelMatrix)*normal);h=lift;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const fs = `uniform vec3 top,mid,sunC,dir;uniform float omen;varying vec3 n;varying float h;void main(){float l=dot(normalize(n),normalize(dir+vec3(0.,.55,0.)))*.5+.5;
  vec3 lo=mix(mid,top,.38)*.93,hi=mix(mid,vec3(1.,.96,.88),.72);vec3 c=mix(lo,hi,smoothstep(.3,.62,l)*.6+smoothstep(.66,.8,l)*.4);
  gl_FragColor=vec4(mix(mid,c,smoothstep(-.1,.75,h)*.9),1.);}`;
  const mat = new T.ShaderMaterial({ uniforms: skyU, vertexShader: vs, fragmentShader: fs, fog: false });
  const h = (a, b) => {
    const v = sin(a * 12.9898 + b * 78.233) * 43758.5453;
    return v - floor(v);
  };
  [
    [9, 430, 20, 1, 0.0016],
    [8, 400, 58, 0.8, 0.0026],
    [7, 370, 104, 0.62, 0.0038],
  ].forEach(([n, r, y, size, sp], k) => {
    const P = [],
      N = [],
      L = [];
    for (let i = 0; i < n; i++) {
      const a = ((i + h(i, k) * 0.7) / n) * PI * 2,
        len = (22 + h(i, k + 3) * 30) * size,
        puffs = 8,
        of = (j) => {
          const u = ((j + 0.5) / puffs) * 2 - 1;
          return [u, (1 - u * u * 0.6) * (7 + h(i * 7 + j, k) * 13) * size];
        };
      /* a face buried in a neighbouring puff is never seen */
      const inside = (q, v, j) => {
        for (let o = 0; o < puffs; o++) {
          if (o == j) continue;
          const [u, s] = of(o),
            r = s * 0.86;
          if (
            ((q.getX(v) - u * len) / (r * 1.35)) ** 2 + (q.getY(v) / (r * 1.05)) ** 2 + (q.getZ(v) / (r * 0.8)) ** 2 <
            1
          )
            return true;
        }
        return false;
      };
      for (let j = 0; j < puffs; j++) {
        const [u, s] = of(j),
          g = new T.IcosahedronGeometry(1, qPhone ? 0 : 1),
          q = g.attributes.position;
        for (let v = 0; v < q.count; v++) {
          const w =
            1 + h(floor(q.getX(v) * 9 + 0.5) + j, floor(q.getY(v) * 9 + 0.5) + floor(q.getZ(v) * 9 + 0.5) * 3) * 0.16;
          q.setXYZ(
            v,
            q.getX(v) * w * s * 1.35 + u * len,
            Math.max(q.getY(v) * w * s * 1.05, -1.2),
            q.getZ(v) * w * s * 0.8,
          );
        }
        g.computeVertexNormals();
        const m = g.attributes.normal;
        for (let v = 0; v < q.count; v++) {
          if (v % 3 == 0 && inside(q, v, j) && inside(q, v + 1, j) && inside(q, v + 2, j)) {
            v += 2;
            continue;
          }
          const c = cos(a),
            e = sin(a),
            x = q.getX(v),
            z = q.getZ(v) - r;
          P.push(x * c + z * e, q.getY(v) + y + h(i, k + 9) * 14, -x * e + z * c);
          N.push(m.getX(v) * c + m.getZ(v) * e, m.getY(v), -m.getX(v) * e + m.getZ(v) * c);
          L.push((q.getY(v) + 2) / (17 * size));
        }
      }
    }
    /* the camera is always at the centre, so faces turned away from it are left out */
    const seen = [];
    for (let i = 0; i < L.length; i += 3) {
      const a = i * 3,
        ux = P[a + 3] - P[a],
        uy = P[a + 4] - P[a + 1],
        uz = P[a + 5] - P[a + 2],
        vx = P[a + 6] - P[a],
        vy = P[a + 7] - P[a + 1],
        vz = P[a + 8] - P[a + 2];
      if ((uy * vz - uz * vy) * P[a] + (uz * vx - ux * vz) * P[a + 1] + (ux * vy - uy * vx) * P[a + 2] < 0)
        seen.push(i);
    }
    const keep = (A, n) =>
      new T.Float32BufferAttribute(
        seen.flatMap((i) => A.slice(i * n, i * n + 3 * n)),
        n,
      );
    const g = new T.BufferGeometry();
    g.setAttribute('position', keep(P, 3));
    g.setAttribute('normal', keep(N, 3));
    g.setAttribute('lift', keep(L, 1));
    const o = new T.Mesh(g, mat);
    o.frustumCulled = false;
    o.userData.sp = sp;
    skyBanks.add(o);
  });
}

/* ---------- mood: beach, jungle, cursed north ---------- */
/* Blended by how far north the hero stands. In the tower setLook() keeps full control. */
const skyMoods = [
  /* z, top, mid and fog, sun glow, fog near, fog far, hemi, sun, omen */
  [82, 0x2f8fa8, 0xf3b99a, 0xfff0c4, 60, 270, 0.6, 0.72, 0.5],
  [34, 0x2b8f98, 0xdccb9c, 0xffedb8, 46, 230, 0.6, 0.76, 0.62],
  [2, 0x2f6d84, 0xb79a9e, 0xf6cfae, 36, 205, 0.58, 0.64, 0.85],
  [-26, 0x2a2650, 0x7b5480, 0xd9a0b8, 24, 175, 0.64, 0.54, 1],
].map((m) => m.map((v, i) => (i > 0 && i < 4 ? new T.Color(v) : v)));
let skyZ = null;
const skyMood = () => {
  const isle = island.visible;
  skyBanks.visible = isle;
  skyU.veil.value = isle ? 1 : 0.3;
  if (!isle) {
    skyU.omen.value = 0;
    skyZ = null;
    return;
  }
  const z = sun.target.position.z;
  skyZ = skyZ === null ? z : lerp(skyZ, z, 0.03);
  let i = 0;
  while (i < 2 && skyZ < skyMoods[i + 1][0]) i++;
  const a = skyMoods[i],
    b = skyMoods[i + 1],
    k = smooth(a[0], b[0] - 1e-3, skyZ);
  skyU.top.value.copy(a[1]).lerp(b[1], k);
  skyU.mid.value.copy(a[2]).lerp(b[2], k);
  skyU.sunC.value.copy(a[3]).lerp(b[3], k);
  scene.fog.color.copy(skyU.mid.value);
  scene.fog.near = lerp(a[4], b[4], k);
  scene.fog.far = lerp(a[5], b[5], k);
  hemi.intensity = lerp(a[6], b[6], k);
  sun.intensity = lerp(a[7], b[7], k);
  skyU.omen.value = lerp(a[8], b[8], k);
  skyU.heart.value.set(-cam.position.x, 46 - cam.position.y, -78 - cam.position.z).normalize();
};
sky.onBeforeRender = () => {
  if (!calm) skyT.value = (performance.now() / 1000) % 3600;
  for (const o of skyBanks.children) o.rotation.y = skyT.value * o.userData.sp;
  skyMood();
  for (const f of skyTicks) f(skyT.value);
};

/* ---------- work done ahead of time ----------
   Building a floor or a shader the moment it is needed makes a frame late. Jobs added here run one at a time: freely
   behind the title or an open window, and in play only when nothing is happening, or a small one now and then. */
const qJobs = [];
let qJobAt = 0;
const qLater = (f) => qJobs.push(f);
const qWork = (now) => {
  if (!qJobs.length || document.hidden) return;
  const free = !run || modal,
    calmNow = !P.moving && P.roll <= 0 && P.sw <= 0 && !mobs.some((e) => e.st != 'idle');
  if (now - qJobAt < (free ? 34 : calmNow ? 250 : 1500)) return;
  const t = performance.now();
  do qJobs.shift()();
  while (qJobs.length && performance.now() - t < (free ? 7 : 2));
  qJobAt = performance.now();
};
/* send a shape to the graphics card before it is first seen, by drawing it once into a single pixel */
const qSend = (() => {
  const s = new T.Scene(),
    o = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial()),
    c = new T.Camera(),
    to = new T.WebGLRenderTarget(1, 1);
  o.frustumCulled = false;
  s.add(o);
  return (root) => {
    R.setRenderTarget(to);
    root.traverse((q) => {
      if (!q.geometry || q.geometry.userData.sent || !q.geometry.attributes.position) return;
      q.geometry.userData.sent = true;
      o.geometry = q.geometry;
      R.render(s, c);
    });
    R.setRenderTarget(null);
  };
})();
/* build the shaders of one object under the lights of the real scene */
const qBuild = (o) => {
  const lamps = [];
  scene.traverseVisible((l) => {
    if (l.isLight) lamps.push(l);
  });
  R.compile(
    {
      isScene: true,
      fog: scene.fog,
      environment: null,
      traverseVisible: (f) => lamps.forEach(f),
      traverse: (f) => f(o),
    },
    cam,
  );
};
/* one job for each kind of shader found under root. Hidden parts are skipped */
const qBuilt = new Set(),
  qBuildAll = (root) =>
    root.traverse((o) => {
      for (const m of [].concat(o.material || [])) {
        const k = m.uuid + (o.isInstancedMesh ? 1 : 0);
        if (qBuilt.has(k) || !o.layers.test(cam.layers)) continue;
        qBuilt.add(k);
        qLater(() => qBuild(o));
      }
    });

/* ---------- the governor ----------
   Watches the real time between frames, in windows of a second and a half, and moves one step at a time.
   Down after two slow windows. Up only after a long smooth stretch, and the wait doubles whenever going up proved too much.
   If going all the way down gains nothing the browser itself is holding the frame rate, so it goes back and leaves it alone.
   Hidden tabs, long stalls and calls to tick() from outside the frame loop are not counted. */
const qSet = (l, quiet) => {
  l = clamp(l, qBest, Q_STEPS.length - 1);
  if (l == qLevel) return;
  qLevel = l;
  qNow = Q_STEPS[l];
  qShadowFit();
  resize();
  for (const f of qHooks) f();
  if (!quiet)
    try {
      localStorage.setItem(Q_KEY, l);
    } catch (e) {}
};
const qGov = {
  on: true,
  ready: false,
  last: 0,
  n: 0,
  span: 0,
  d: new Float32Array(240),
  rest: 0,
  bad: 0,
  good: 0,
  wait: 12e3,
  upAt: -1e9,
  from: null,
  held: 0,
  hold: 18e4,
  med: 0,
  perf: 0,
  step: 0,
};
const qRest = (now, ms) => {
  qGov.rest = Math.max(qGov.rest, now + ms);
  qGov.n = qGov.span = 0;
};
const qJudge = (now, med, slow) => {
  const q = qGov;
  q.med = med;
  if (med > 21) {
    q.good = 0;
    if (now < q.held || ++q.bad < 2) return;
    q.bad = 0;
    if (now - q.upAt < 3e4) {
      q.wait = Math.min(q.wait * 2, 6e5);
      q.upAt = -1e9;
    } /* the last step up was a mistake */
    if (!q.from) q.from = { level: qLevel, med };
    if (qLevel == Q_STEPS.length - 1) {
      if (med > q.from.med * 0.88 && q.from.level < qLevel) {
        q.held = now + q.hold;
        q.hold *= 3;
        qSet(q.from.level);
        qRest(now, 700);
      }
      q.from = null;
      return;
    }
    qSet(qLevel + (med > 45 ? 2 : 1));
    qRest(now, 700);
    return;
  }
  q.bad = 0;
  if (slow > 19.5) {
    q.good = 0;
    return;
  }
  q.from = null;
  q.good += q.span;
  if (qLevel > qBest && q.good >= q.wait) {
    q.good = 0;
    q.upAt = now;
    qSet(qLevel - 1);
    qRest(now, 700);
  }
};
/* first in line each frame, so the canvas is never resized after it was drawn */
const qWatch = (now) => {
  requestAnimationFrame(qWatch);
  const q = qGov,
    d = now - q.last;
  q.last = now;
  if (!q.ready) return;
  qWork(now);
  if (!q.on || d <= 0) return;
  /* tick() moves perf on by one frame's worth. More than that means someone else is calling it */
  const outside = perf - q.perf > q.step + 0.004;
  q.perf = perf;
  q.step = d / 1000;
  if (document.hidden || d > 250 || outside) {
    qRest(now, 600);
    q.bad = 0;
    return;
  }
  if (now < q.rest) return;
  q.d[q.n++] = d;
  q.span += d;
  if ((q.span < 1500 || q.n < 8) && q.n < q.d.length) return;
  const s = q.d.subarray(0, q.n).sort();
  qJudge(now, s[q.n >> 1], s[floor(q.n * 0.9)]);
  q.n = q.span = 0;
};
requestAnimationFrame(qWatch);
addEventListener('load', () => {
  qGov.ready = true;
  qRest(performance.now(), 2500);
});
addEventListener('visibilitychange', () => qRest(performance.now(), 1500));
addEventListener('resize', () => qRest(performance.now(), 600));
