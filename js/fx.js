'use strict';
/* ---------- particles and effects ----------
   Everything here is pooled or short lived, and nothing blinks: every effect rises once and fades once.
   Draw order keeps danger readable: effects 0 to 2, enemy warnings 6, health bars 9.
   game.js advances the particle arrays and the FX list; fxStep() (at the end) advances the rest. */
let fxFew = (calm ? 0.5 : 1) * qNow.few;
qHooks.push(() => (fxFew = (calm ? 0.5 : 1) * qNow.few));
const fxKeep = (a) => {
  a.userData.keep = true;
  return a;
}; // drop() leaves anything marked keep alone
/* colour plus some cover, so light still reads on pale sand */
const fxBlend = {
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
};

/* soft points */
const PN = 700,
  pp = new Float32Array(PN * 3),
  pc = new Float32Array(PN * 3),
  ps = new Float32Array(PN),
  PV = [];
let pi = 0;
for (let i = 0; i < PN; i++) PV.push({ l: 0, m: 1, vx: 0, vy: 0, vz: 0, g: 0, s: 0 });
const pg = new T.BufferGeometry();
pg.setAttribute('position', new T.BufferAttribute(pp, 3));
pg.setAttribute('color', new T.BufferAttribute(pc, 3));
pg.setAttribute('size', new T.BufferAttribute(ps, 1));
const pts = new T.Points(
  pg,
  new T.ShaderMaterial({
    ...fxBlend,
    uniforms: { dots: qDots },
    vertexShader:
      'uniform float dots;attribute float size;attribute vec3 color;varying vec3 c;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(size*480./max(-m.z,.1),110.)*dots;gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float a=smoothstep(.5,.12,d)*.85;vec3 h=mix(c,vec3(1.),smoothstep(.2,0.,d)*.4);gl_FragColor=vec4(h*a,a*.7);}',
  }),
);
pts.frustumCulled = false;
pts.renderOrder = 1;
scene.add(pts);
const tmpC = new T.Color();
const puff = (x, y, z, c, n = 10, v = 3, s = 0.3, l = 0.6, g = 4) => {
  tmpC.set(c);
  if (n > 3) n = Math.max(3, round(n * qNow.few));
  for (let i = 0; i < n; i++) {
    const k = pi++ % PN,
      p = PV[k],
      a = random() * 7,
      u = random() * 2 - 1,
      q = sqrt(1 - u * u) * v * rnd(0.4, 1);
    p.vx = cos(a) * q;
    p.vz = sin(a) * q;
    p.vy = u * v * 0.6 + v * 0.35;
    p.g = g;
    p.l = p.m = l * rnd(0.6, 1.2);
    p.s = s * rnd(0.6, 1.3);
    const j = k * 3;
    pp[j] = x;
    pp[j + 1] = y;
    pp[j + 2] = z;
    pc[j] = tmpC.r;
    pc[j + 1] = tmpC.g;
    pc[j + 2] = tmpC.b;
  }
};

/* timed effects: up(k) gets the life left, 1 to 0 */
const FX = [],
  fx = (o, life, up, p = scene) => {
    p.add(o);
    o.castShadow = false;
    FX.push({ o, l: life, m: life, up });
  };
const drop = (o) => {
  o.parent && o.parent.remove(o);
  o.traverse((q) => {
    if (q.geometry && !q.geometry.userData.keep) q.geometry.dispose();
    for (const m of [].concat(q.material || [])) m.userData.keep || m.dispose();
    q.isInstancedMesh && q.dispose();
    q.skeleton && q.skeleton.dispose();
  });
};
/* the same, but on the fight's own clock, so it lands with the blow even after a hit-stop or a menu */
const fxTimed = (o, life, up) => {
  const t0 = clock;
  fx(o, life, () => {
    const left = life - (clock - t0);
    f.l = left > 0 ? left + 0.06 : 0;
    up(Math.max(0, left / life));
  });
  const f = FX[FX.length - 1];
  f.sim = 1;
};

/* hit-stop: game.js passes the fight's dt through fxTime() */
let fxHold = 0,
  fxHoldCd = 0;
const fxStop = (t) => {
  if (fxHoldCd <= 0) {
    fxHold = t;
    fxHoldCd = t + 0.2;
  }
};
const fxTime = (dt) => {
  if (fxHold <= 0) return dt;
  fxHold -= dt;
  return dt * 0.08;
};
/* anything bright asks first, so bright moments stay under 3 a second */
const fxLast = {};
const fxMay = (what, gap = 0.36) => {
  if (perf - (fxLast[what] ?? -9) < gap) return false;
  fxLast[what] = perf;
  return true;
};
/* one lamp for the whole game; it swells and fades, it never strobes */
const fxLamp = new T.PointLight(0xffffff, 0, 15, 2);
scene.add(fxLamp);
let fxLampL = 0,
  fxLampM = 1,
  fxLampP = 0;
const fxLight = (x, y, z, c, power = 1.4, life = 0.5) => {
  if (calm || !fxMay('lamp', 0.45)) return;
  fxLamp.position.set(x, y, z);
  fxLamp.color.set(c);
  fxLampL = fxLampM = life;
  fxLampP = power * 0.75;
};
const fxShake = (v) => {
  if (!calm) shake = Math.max(shake, v);
};

/* ---------- on the ground: discs and rings that follow the slope ---------- */
const fxGroundVS =
  'attribute float q,a;varying float vq,va;void main(){vq=q;va=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fxGroundFS = `uniform vec3 col;uniform float k,r,mode,x;varying float vq,va;
void main(){float d=(1.-vq)*r,rim=1.-smoothstep(.1,.14,mode>.5&&mode<1.5?d/max(1.,r*.35):d),a;vec3 c=col;
 if(mode<.5){ /* danger: filled, thick rim, dark line inside the rim */
  float f=1.-k,line=smoothstep(.12,.0,abs(vq-f)*r)*step(.02,f);
  float dark=smoothstep(.1,.14,d)*(1.-smoothstep(.2,.26,d));
  a=.26+.3*step(vq,f)+line*.25;c=mix(col,vec3(1.,.93,.82),rim*.35+line*.4);c*=1.-dark*.75;a=max(a,max(rim*.96,dark*.6));}
 else if(mode<1.5){float s=clamp((vq-.55)/.45,0.,1.);a=(s*s*.5+rim*.45)*k;c=mix(col,vec3(1.),rim*.35);}
 else if(mode<2.5){ /* yours: thin turning dashes, almost no fill */
  float dash=smoothstep(-.1,.1,sin(va*12.+k*5.));a=(rim*dash*.85+.07)*min(1.,min(k,1.-k)*8.);}
 else{float w=sin(va*5.+1.)*.04+sin(va*11.+vq*5.)*.03;a=k*.5*(1.-smoothstep(.6,.96,vq+w));}
 a*=x;gl_FragColor=vec4(c*a,a);}`;
const fxGroundMat = (c, r, mode) =>
  new T.ShaderMaterial({
    ...fxBlend,
    vertexShader: fxGroundVS,
    fragmentShader: fxGroundFS,
    uniforms: {
      col: { value: new T.Color(c) },
      k: { value: 1 },
      r: { value: r },
      mode: { value: mode },
      x: { value: 1 },
    },
  });
const fxDiscGeo = (x, z, r, qs) => {
  const n = 40,
    p = [],
    q = [],
    an = [],
    ix = [],
    y = ground(x, z);
  qs.forEach((t, j) => {
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * PI * 2,
        dx = sin(a) * t * r,
        dz = cos(a) * t * r;
      p.push(dx, ground(x + dx, z + dz) - y, dz);
      q.push(t);
      an.push(a);
      if (j && i < n) {
        const v = j * (n + 1) + i,
          w = v - n - 1;
        ix.push(w, v, w + 1, v, v + 1, w + 1);
      }
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('q', new T.Float32BufferAttribute(q, 1));
  g.setAttribute('a', new T.Float32BufferAttribute(an, 1));
  g.setIndex(ix);
  return g;
};
const fxFull = [0, 0.25, 0.5, 0.75, 1];
const ring = (x, z, r, c, life = 0.5, from = 0.2) => {
  const m = fxGroundMat(c, r, 1),
    o = new T.Mesh(fxDiscGeo(x, z, r, [0.55, 0.78, 1]), m);
  o.position.set(x, ground(x, z) + 0.25, z);
  fx(o, life, (k) => {
    o.scale.setScalar(lerp(from, r, 1 - k * k) / r);
    m.uniforms.k.value = k;
  });
};
/* red filled disc: always something that will hurt you. A faint copy shows through whatever stands in front */
const warn = (x, z, r, life, c = 0xff4a3d) => {
  const g = new T.Group(),
    geo = fxDiscGeo(x, z, r, fxFull),
    m = fxGroundMat(c, r, 0),
    m2 = fxGroundMat(c, r, 0);
  m2.uniforms = { ...m.uniforms, x: { value: 0.3 } };
  m2.depthTest = false;
  for (const q of [m2, m]) {
    const o = new T.Mesh(geo, q);
    o.renderOrder = 6;
    g.add(o);
  }
  g.position.set(x, ground(x, z) + 0.24, z);
  fxTimed(g, life, (k) => (m.uniforms.k.value = k));
};
/* where your own power will land */
const fxMark = (x, z, r, life, c) => {
  const m = fxGroundMat(c, r, 2),
    o = new T.Mesh(fxDiscGeo(x, z, r, fxFull), m);
  o.position.set(x, ground(x, z) + 0.2, z);
  fxTimed(o, life, (k) => (m.uniforms.k.value = k));
};
/* a stain that fades: scorch, frost */
const fxStain = (x, z, r, c, life = 2.4) => {
  const m = fxGroundMat(c, r, 3),
    o = new T.Mesh(fxDiscGeo(x, z, r, fxFull), m);
  o.position.set(x, ground(x, z) + 0.12, z);
  o.renderOrder = -1;
  fx(o, life, (k) => (m.uniforms.k.value = Math.min(1, k * 1.6)));
};

/* ---------- shards: solid low-poly splinters, one instanced mesh ---------- */
const FXS = 240,
  fxSh = [];
let fxShI = 0;
const fxShG = new T.OctahedronGeometry(1, 0);
{
  const c = [];
  for (let i = 0; i < 8; i++) {
    const v = [1, 0.72, 0.88, 0.6, 0.95, 0.66, 0.8, 0.56][i];
    for (let j = 0; j < 9; j++) c.push(v);
  }
  fxShG.setAttribute('color', new T.Float32BufferAttribute(c, 3));
}
const fxShM = new T.InstancedMesh(fxShG, glow(0xffffff, { vertexColors: true }), FXS);
fxShM.frustumCulled = false;
fxShM.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(fxShM);
const fxNone = new T.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < FXS; i++) {
  fxSh.push({ l: 0, m: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, s: 0, n: 1, r: 0, w: 0, gy: 0 });
  fxShM.setMatrixAt(i, fxNone);
  fxShM.setColorAt(i, tmpC.set(0xffffff));
}
/* o: v speed, up lift, g gravity, l life, s size, len streak length (1 tumbles), a direction, wide spread, from start radius, turn swirl */
const fxShards = (x, y, z, c, n, o = {}) => {
  const { v = 5, up = 3, g = 11, l = 0.5, s = 0.09, len = 1, a = 0, wide = PI, from = 0, turn = 0 } = o,
    gy = ground(x, z) + 0.05;
  c = [].concat(c);
  for (n = Math.max(1, round(n * fxFew)); n--;) {
    const i = fxShI++ % FXS,
      p = fxSh[i],
      t = a + rnd(-wide, wide),
      q = v * rnd(0.45, 1);
    Object.assign(p, {
      x: x + sin(t) * from,
      y: y + rnd(-0.1, 0.1),
      z: z + cos(t) * from,
      vx: sin(t + turn) * q,
      vz: cos(t + turn) * q,
      vy: up * rnd(0.3, 1.1),
      g,
      s: s * rnd(0.6, 1.4),
      n: len,
      r: random() * 7,
      w: rnd(-9, 9),
      gy,
    });
    p.l = p.m = l * rnd(0.6, 1.25);
    fxShM.setColorAt(i, tmpC.set(pickOf(c)));
  }
  fxShM.instanceColor.needsUpdate = true;
};
const fxO = new T.Object3D(),
  fxV = new T.Vector3(),
  fxW = new T.Vector3(),
  fxN = new T.Vector3(),
  fxZ = new T.Vector3(0, 0, 1);
const fxShStep = (dt) => {
  let any = false;
  for (let i = 0; i < FXS; i++) {
    const p = fxSh[i];
    if (p.l <= 0) continue;
    any = true;
    p.l -= dt;
    if (p.l <= 0) {
      fxShM.setMatrixAt(i, fxNone);
      continue;
    }
    p.vy -= p.g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.g > 0 && p.y < p.gy && p.vy < 0) {
      p.y = p.gy;
      p.vy *= -0.35;
      p.vx *= 0.6;
      p.vz *= 0.6;
    }
    const s = p.s * Math.min(1, (p.l / p.m) * 1.8);
    fxO.position.set(p.x, p.y, p.z);
    if (p.n > 1) {
      fxV.set(p.vx, p.vy, p.vz).normalize();
      fxO.quaternion.setFromUnitVectors(fxZ, fxV);
      fxO.scale.set(s, s, s * p.n);
    } else {
      p.r += p.w * dt;
      fxO.rotation.set(p.r, p.r * 0.7, 0);
      fxO.scale.set(s, s * 1.5, s * 0.8);
    }
    fxO.updateMatrix();
    fxShM.setMatrixAt(i, fxO.matrix);
  }
  if (any) fxShM.instanceMatrix.needsUpdate = true;
};

/* ---------- vertex-tinted light: ribbons, lightning, pillars, stars ----------
   Depth is judged a little nearer than it is, so light on a monster is not lost inside its body. */
const fxTintMat = () =>
  new T.ShaderMaterial({
    ...fxBlend,
    uniforms: { k: { value: 1 } },
    vertexShader:
      'attribute vec4 tint;varying vec4 c;void main(){c=tint;vec4 m=modelViewMatrix*vec4(position,1.),q=projectionMatrix*vec4(m.xyz-normalize(m.xyz)*.8,1.);gl_Position=projectionMatrix*m;gl_Position.z=q.z/q.w*gl_Position.w;}',
    fragmentShader: 'uniform float k;varying vec4 c;void main(){float a=c.a*k;gl_FragColor=vec4(c.rgb*a,a*.8);}',
  });
const fxTintGeo = (p, t, ix) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('tint', new T.Float32BufferAttribute(t, 4));
  g.setIndex(ix);
  return g;
};
/* ribbons follow a moving point. src(v) writes the point and returns false when it is gone */
const FXR = 8,
  FXRN = 16,
  fxRib = [],
  fxRibG = fxTintGeo(
    new Float32Array(FXR * FXRN * 6),
    new Float32Array(FXR * FXRN * 8),
    (() => {
      const a = [];
      for (let r = 0; r < FXR; r++)
        for (let i = 0; i < FXRN - 1; i++) {
          const v = (r * FXRN + i) * 2;
          a.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
        }
      return a;
    })(),
  );
{
  const o = new T.Mesh(fxRibG, fxTintMat());
  o.frustumCulled = false;
  o.renderOrder = 1;
  scene.add(o);
}
for (let r = 0; r < FXR; r++)
  fxRib.push({ on: 0, p: new Float32Array(FXRN * 3), src: null, c: new T.Color(), w: 0, t: 0, a: 1 });
const fxTrail = (src, c, w = 0.3, a = 0.7) => {
  if (!src(fxV)) return;
  const r = fxRib.find((r) => !r.on) || fxRib.reduce((a, b) => (a.on < b.on ? a : b));
  r.on = 1;
  r.src = src;
  r.c.set(c);
  r.w = w;
  r.a = a;
  r.t = 0;
  for (let i = 0; i < FXRN; i++) fxV.toArray(r.p, i * 3);
};
const fxRibStep = (dt) => {
  const P3 = fxRibG.attributes.position,
    C4 = fxRibG.attributes.tint;
  let any = false;
  fxRib.forEach((r, ri) => {
    if (!r.on) return;
    any = true;
    const p = r.p;
    if (r.src && r.src(fxV)) {
      r.t += dt;
      if (r.t > 0.016) {
        r.t = 0;
        p.copyWithin(3, 0, (FXRN - 1) * 3);
      }
      fxV.toArray(p, 0);
    } else {
      r.src = null;
      r.on = Math.max(0, r.on - dt * 4);
    }
    for (let i = 0; i < FXRN; i++) {
      const j = Math.max(0, i - 1) * 3,
        l = Math.min(FXRN - 1, i + 1) * 3,
        k = 1 - i / (FXRN - 1),
        v = (ri * FXRN + i) * 2,
        a = k * k * r.a * r.on;
      fxW.set(p[j] - p[l], p[j + 1] - p[l + 1], p[j + 2] - p[l + 2]);
      fxN.set(cam.position.x - p[i * 3], cam.position.y - p[i * 3 + 1], cam.position.z - p[i * 3 + 2]);
      fxW
        .cross(fxN)
        .normalize()
        .multiplyScalar(r.w * (0.25 + 0.75 * k) * r.on);
      for (const q of [0, 1]) {
        const s = q ? 1 : -1;
        P3.setXYZ(v + q, p[i * 3] + fxW.x * s, p[i * 3 + 1] + fxW.y * s, p[i * 3 + 2] + fxW.z * s);
        C4.setXYZW(v + q, r.c.r, r.c.g, r.c.b, a);
      }
    }
  });
  if (any) P3.needsUpdate = C4.needsUpdate = true;
};
/* lightning: a jagged strip turned to the camera, pale core inside a coloured edge, with two forks */
const bolt = (a, b, c) => {
  const L = hypot(a.x - b.x, a.y - b.y, a.z - b.z),
    n = clamp(round(L * 1.1), 5, 14),
    j = clamp(L * 0.06, 0.15, 0.5),
    p = [],
    t = [],
    ix = [],
    hot = new T.Color(c).lerp(new T.Color(0xffffff), 0.75);
  tmpC.set(c);
  const strip = (v, w, q, al) => {
    const s = p.length / 3;
    v.forEach((o, i) => {
      const d = v[Math.min(i + 1, v.length - 1)],
        e = v[Math.max(i - 1, 0)];
      fxW.subVectors(d, e);
      fxN.subVectors(cam.position, o);
      fxW
        .cross(fxN)
        .normalize()
        .multiplyScalar(w * (1 - (i / v.length) * 0.45));
      p.push(o.x - fxW.x, o.y - fxW.y, o.z - fxW.z, o.x + fxW.x, o.y + fxW.y, o.z + fxW.z);
      t.push(q.r, q.g, q.b, al, q.r, q.g, q.b, al);
      if (i) {
        const k = s + i * 2;
        ix.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    });
  };
  const walk = (f, g, n, j) => {
    const v = [];
    for (let i = 0; i <= n; i++) {
      const e = i % n ? j : 0;
      v.push(
        new T.Vector3()
          .lerpVectors(f, g, i / n)
          .add(fxV.set(rnd(-e, e), rnd(-e, e) + sin((i / n) * PI) * j, rnd(-e, e))),
      );
    }
    return v;
  };
  const main = walk(a, b, n, j),
    lines = [[main, 1]];
  for (let i = 0; i < 2; i++) {
    const f = main[1 + floor(random() * (n - 1))];
    lines.push([
      walk(f, new T.Vector3(f.x + rnd(-1.4, 1.4), f.y + rnd(-0.9, 0.9), f.z + rnd(-1.4, 1.4)), 3, 0.18),
      0.5,
    ]);
  }
  for (const [v, w] of lines) strip(v, 0.17 * w, tmpC, 0.55);
  for (const [v, w] of lines) strip(v, 0.06 * w, hot, 1);
  const m = fxTintMat(),
    o = new T.Mesh(fxTintGeo(p, t, ix), m);
  o.frustumCulled = false;
  o.renderOrder = 1;
  fx(o, 0.34, (k) => (m.uniforms.k.value = k));
};
/* a column of light that opens and thins out */
const fxPillar = (x, z, c, r, h, life = 0.9) => {
  const p = [],
    t = [],
    ix = [],
    n = 20,
    y = ground(x, z);
  tmpC.set(c);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * PI * 2,
      b = i % 2 ? 0.55 : 0.3;
    p.push(sin(a), 0, cos(a), sin(a) * 0.8, 1, cos(a) * 0.8);
    t.push(tmpC.r, tmpC.g, tmpC.b, b, tmpC.r, tmpC.g, tmpC.b, 0);
    if (i < n) {
      const v = i * 2;
      ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const m = fxTintMat(),
    o = new T.Mesh(fxTintGeo(p, t, ix), m);
  o.position.set(x, y, z);
  o.renderOrder = 1;
  fx(o, life, (k) => {
    const q = 1 - k;
    o.scale.set(r * (1 - q * 0.45), h * smooth(0, 0.35, q) + 0.01, r * (1 - q * 0.45));
    o.rotation.y = q * 1.5;
    m.uniforms.k.value = smooth(0, 0.55, k) * smooth(0, 0.1, q);
  });
};
/* four-point star at the point of contact */
const fxStarG = fxKeep(
  (() => {
    const p = [0, 0, 0],
      t = [1, 1, 1, 1],
      ix = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2,
        r = i % 2 ? 0.16 : i % 4 ? 0.6 : 1;
      p.push(cos(a) * r, sin(a) * r, 0);
      t.push(1, 0.96, 0.86, i % 2 ? 0.8 : 0);
      ix.push(0, i + 1, ((i + 1) % 8) + 1);
    }
    return fxTintGeo(p, t, ix);
  })(),
);
const fxStar = (x, y, z, s) => {
  if (!fxMay('star')) return;
  const m = fxTintMat(),
    o = new T.Mesh(fxStarG, m),
    a = rnd(-0.5, 0.5);
  o.position.set(x, y, z);
  o.renderOrder = 2;
  fx(o, 0.16, (k) => {
    o.quaternion.copy(cam.quaternion);
    o.rotateZ(a);
    o.scale.setScalar(s * (1.25 - k * 0.5));
    m.uniforms.k.value = k * 0.85;
  });
};

/* ---------- arcs: sword swings and crescents ----------
   One strip bent in the shader. head and len move the bright end along it; len 0 means a whole crescent. */
const fxArcG = fxKeep(
  (() => {
    const p = [],
      ix = [],
      n = 30;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < 4; j++) {
        p.push(i / n, j / 3, 0);
        if (i < n && j < 3) {
          const v = i * 4 + j;
          ix.push(v, v + 4, v + 1, v + 1, v + 4, v + 5);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    return g;
  })(),
);
const fxArcMat = (c) =>
  new T.ShaderMaterial({
    ...fxBlend,
    uniforms: {
      col: { value: new T.Color(c) },
      s0: { value: -1.5 },
      s1: { value: 1.5 },
      r0: { value: 1 },
      r1: { value: 2.4 },
      lift: { value: 0.2 },
      head: { value: 1 },
      len: { value: 0 },
      al: { value: 1 },
    },
    vertexShader: `uniform float s0,s1,r0,r1,lift,head,len;varying float p,v;void main(){float u=position.x,w;v=position.y;
 if(len>0.){p=(head-u)/len;w=clamp(1.-p,0.,1.)*clamp(p*9.,0.,1.);}else{p=abs(u-.5)*2.;w=sqrt(max(0.,1.-p*p));}
 float a=mix(s0,s1,u),r=mix(r1-(r1-r0)*w,r1,v);
 /* judged 1.1 m nearer than it is, so a cut shows on the monster it lands on but still passes behind you */
 vec4 m=modelViewMatrix*vec4(sin(a)*r,lift*v,cos(a)*r,1.),q=projectionMatrix*vec4(m.xyz-normalize(m.xyz)*1.1,1.);gl_Position=projectionMatrix*m;gl_Position.z=q.z/q.w*gl_Position.w;}`,
    fragmentShader: `uniform vec3 col;uniform float al;varying float p,v;void main(){if(p<0.||p>1.)discard;float e=smoothstep(.72,.95,v),f=pow(1.-p,.8);
 float a=al*f*(.42+.35*v*v+.5*e)*(.86+.14*sin(v*34.+p*4.));gl_FragColor=vec4(mix(col,vec3(1.),e*(.35+.55*f))*a,a*.8);}`,
  });
const fxArcs = [];
for (let i = 0; i < 8; i++) {
  const o = new T.Mesh(fxArcG, fxArcMat(0xffffff));
  o.frustumCulled = false;
  o.renderOrder = 1;
  o.rotation.order = 'YXZ';
  o.material.uniforms.al.value = 0;
  scene.add(o);
  fxArcs.push({ o, t: 9, life: 0.1, wait: 0, al: 1, follow: false });
}
/* one swing. It runs from angle -s to s, his right to his left (he faces +z, right hand at -x); back reverses it.
   s0 and s1 set the ends one by one; follow keeps it on the player */
const fxSwing = ({
  back = false,
  x = P.x,
  y = P.y + 1.05,
  z = P.z,
  a = P.a,
  tilt = 0,
  pitch = -0.2,
  s = 1.55,
  s0 = back ? s : -s,
  s1 = back ? -s : s,
  r0 = 0.9,
  r1 = 2.4,
  lift = 0.25,
  c = 0xaef5ea,
  life = 0.26,
  wait = 0,
  al = 0.9,
  follow = false,
}) => {
  const q = fxArcs.reduce((m, n) => (m.t / m.life > n.t / n.life ? m : n)),
    u = q.o.material.uniforms;
  q.o.position.set(x, y, z);
  q.o.rotation.set(pitch, a, tilt);
  u.col.value.set(c);
  u.s0.value = s0;
  u.s1.value = s1;
  u.r0.value = r0;
  u.r1.value = r1;
  u.lift.value = lift;
  Object.assign(q, { t: 0, life, wait, al, follow, dy: y - P.y });
};
const fxArcStep = (dt) => {
  for (const q of fxArcs) {
    if (q.t >= q.life) {
      q.o.visible = fxWarm > 0;
      continue;
    }
    if (q.wait > 0) {
      q.wait -= dt;
      q.o.visible = false;
      continue;
    }
    q.t += dt;
    const k = clamp(q.t / q.life, 0, 1),
      u = q.o.material.uniforms,
      h = 1 - (1 - Math.min(1, k * 1.9)) ** 2;
    q.o.visible = true;
    if (q.follow) q.o.position.set(P.x, P.y + q.dy, P.z);
    u.head.value = h;
    u.len.value = Math.max(0.02, 0.95 * (1 - smooth(0.45, 1, k)));
    u.al.value = q.al * (1 - smooth(0.6, 1, k));
  }
};
/* the sword, matched to the hero's clips in people.js: right to left, left to right, then an overhead chop.
   A big cut given a colour is a power's cut: a wide level double sweep */
const slash = (big, c) => {
  if (big && c) {
    fxSwing({ c, r0: 1.05, r1: 2.95, s: 1.9, life: 0.42, lift: 0.4, pitch: -0.12, tilt: -0.12, follow: true });
    fxSwing({
      c: 0xe9d6ff,
      r0: 1.5,
      r1: 2.35,
      s: 1.75,
      life: 0.38,
      wait: 0.05,
      al: 0.7,
      lift: -0.35,
      pitch: -0.3,
      tilt: 0.16,
      follow: true,
    });
  } else if (big) {
    /* he lifts for .07 s, then cuts from behind the head down to the ground in front. Two leaves make a wedge that shows from behind too */
    const chop = { y: P.y + 1.05, s0: 2.5, s1: -0.3, pitch: 0, wait: 0.06, life: 0.4, follow: true };
    fxSwing({ ...chop, c: 0xffa02e, al: 1, r0: 0.95, r1: 2.75, tilt: PI / 2 - 0.16, lift: 0.55 });
    fxSwing({ ...chop, c: 0xfff0c8, r0: 1.2, r1: 2.6, tilt: PI / 2 + 0.16, lift: -0.55, al: 0.75 });
    fxSwing({
      c: 0xffc25e,
      y: P.y + 0.4,
      r0: 1.5,
      r1: 2.9,
      s: 1.65,
      life: 0.36,
      wait: 0.15,
      lift: 0.1,
      pitch: 0,
      al: 0.7,
      follow: true,
    });
  } else {
    const b = P.combo % 2 == 1;
    fxSwing({
      c: c || 0x7ff0e0,
      back: b,
      s: 1.8,
      y: P.y + (b ? 1.15 : 1.25),
      tilt: b ? -0.2 : -0.32,
      pitch: b ? -0.12 : -0.3,
      life: 0.3,
      follow: true,
    });
  }
};
/* a whole crescent as a flying thing */
const fxCrescent = (c, r0, r1, s) => {
  const m = fxKeep(fxArcMat(c)),
    u = m.uniforms;
  u.r0.value = r0;
  u.r1.value = r1;
  u.s0.value = -s;
  u.s1.value = s;
  u.lift.value = 0;
  const o = new T.Mesh(fxArcG, m);
  o.frustumCulled = false;
  o.renderOrder = 1;
  return o;
};

/* ---------- bursts: a faceted shell that swells and loses its faces ---------- */
const fxBlastG = fxKeep(
  (() => {
    const g = ico(1, 3),
      n = g.attributes.position.count,
      f = new Float32Array(n),
      m = new Float32Array(n * 3),
      p = g.attributes.position;
    for (let i = 0; i < n; i += 3) {
      const r = random(),
        x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3,
        y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3,
        z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      for (let j = 0; j < 3; j++) {
        f[i + j] = r;
        m.set([x, y, z], (i + j) * 3);
      }
    }
    g.setAttribute('f', new T.BufferAttribute(f, 1));
    g.setAttribute('mid', new T.BufferAttribute(m, 3));
    return g;
  })(),
);
const fxBlastMat = (c, hot) =>
  new T.ShaderMaterial({
    ...fxBlend,
    uniforms: { col: { value: new T.Color(c) }, hot: { value: new T.Color(hot) }, t: { value: 0 } },
    vertexShader:
      'uniform float t;attribute float f;attribute vec3 mid;varying float vf,e;void main(){vf=f;vec3 p=mix(position,mid,t*t*.5)+mid*f*t*.35;vec4 m=modelViewMatrix*vec4(p,1.);e=1.-abs(dot(normalize(normalMatrix*mid),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'uniform vec3 col,hot;uniform float t;varying float vf,e;void main(){if(vf<smoothstep(.1,1.,t)*1.02)discard;float a=(.3+.55*e)*(1.-t*t);gl_FragColor=vec4(mix(hot,col,clamp(t*1.6+vf*.3,0.,1.))*a,a*.85);}',
  });
const fxBlast = (x, y, z, r, c, hot, life = 0.5) => {
  const m = fxBlastMat(c, hot),
    o = new T.Mesh(fxBlastG, m);
  o.position.set(x, y, z);
  o.rotation.y = random() * 7;
  o.renderOrder = 1;
  fx(o, life, (k) => {
    o.scale.setScalar(r * (1 - k ** 4) * 0.95 + 0.05);
    m.uniforms.t.value = 1 - k;
  });
};

/* ---------- spikes from the ground: ice, thorns ---------- */
/* list of {x,z,s size,rx,rz lean,wait 0..1}; they shoot up in order and sink together */
const fxSpikes = (list, geo, mat, life) => {
  const o = new T.InstancedMesh(geo, mat, list.length);
  o.frustumCulled = false;
  for (const q of list) {
    q.y = ground(q.x, q.z) - 0.1;
    q.ry = random() * 7;
  }
  fx(o, life, (k) => {
    const t = 1 - k;
    list.forEach((q, i) => {
      const g = smooth(0, 0.16, t - q.wait) * smooth(0, 0.25, k) + 0.001;
      fxO.position.set(q.x, q.y, q.z);
      fxO.rotation.set(q.rx, q.ry * 0.1, q.rz);
      fxO.scale.set(q.s * Math.min(1, g * 1.3), q.s * g, q.s * Math.min(1, g * 1.3));
      fxO.updateMatrix();
      o.setMatrixAt(i, fxO.matrix);
    });
    o.instanceMatrix.needsUpdate = true;
  });
};
const fxIceG = fxKeep(merge([shift(cyl(0.17, 0.24, 1.3, 5), 0, 0.65, 0), shift(cone(0.17, 0.55, 5), 0, 1.57, 0)])),
  fxIceM = fxKeep(M(0xa9e4fb, { emissive: 0x1f6f98, transparent: true, opacity: 0.9 }));
const fxThornG = fxKeep(
    merge([shift(cyl(0.13, 0.21, 0.9, 5), 0, 0.45, 0), shift(cone(0.13, 1, 5), 0.1, 1.3, 0, 0, -0.22)]),
  ),
  fxThornM = fxKeep(M(0x3f9a50, { emissive: 0x0c3318 }));

/* ---------- monsters come apart ---------- */
const fxGoneVS =
  'varying vec3 w,e,t;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;vec4 m=viewMatrix*q;e=m.xyz;t=vec3(1.);\n#ifdef USE_COLOR\nt=color;\n#endif\ngl_Position=projectionMatrix*m;}';
const fxGoneFS = `uniform vec3 col,edge;uniform float k,lit,y0,tall;varying vec3 w,e,t;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){float d=h(floor(w*6.))-(k*1.5-.5*(1.-clamp((w.y-y0)/tall,0.,1.)));if(d<0.)discard;
 vec3 n=normalize(cross(dFdx(e),dFdy(e)));vec3 c=col*t*mix(.45+.55*clamp(n.y*.7+n.z*.5,0.,1.),1.,lit);gl_FragColor=vec4(mix(edge,c,smoothstep(.0,.2,d)*(1.-k*.6)),1.);}`;
const fxGoneMat = (m, k, edge, y0, tall) =>
  new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: !!m.vertexColors,
    extensions: { derivatives: true },
    vertexShader: fxGoneVS,
    fragmentShader: fxGoneFS,
    uniforms: {
      k,
      edge,
      y0: { value: y0 },
      tall: { value: tall },
      lit: { value: m.isMeshBasicMaterial ? 1 : 0 },
      col: { value: m.color ? m.color.clone() : new T.Color(0xffffff) },
    },
  });
/* takes the parts out of group g and dissolves them from the top down. g is left empty for its owner to drop.
   Rigged monsters (userData.rig) share shapes and materials, so those are left alone */
const fxDissolve = (g, tall, c, life = 0.7) => {
  const o = new T.Group(),
    k = { value: 0 },
    edge = { value: new T.Color(c) };
  o.position.copy(g.position);
  o.quaternion.copy(g.quaternion);
  o.scale.copy(g.scale);
  const shared = !!g.userData.rig;
  if (shared) {
    for (const s of g.userData.skins) g.remove(s);
    for (const n in g.userData.rig) g.userData.rig[n].layers.set(0);
  }
  while (g.children.length) o.add(g.children[0]);
  o.traverse((q) => {
    if (q == o) return;
    q.castShadow = false;
    q.onBeforeRender = () => {};
    if (shared && q.geometry) fxKeep(q.geometry);
    if (!q.material) return;
    if (!q.isMesh || q.isInstancedMesh || q.isSkinnedMesh || Array.isArray(q.material) || q.material.isShaderMaterial) {
      q.visible = false;
      return;
    }
    const m = q.material;
    q.material = fxGoneMat(m, k, edge, g.position.y, tall);
    shared || m.userData.keep || m.dispose();
  });
  fx(o, life, (q) => (k.value = 1 - q));
};

/* ---------- after-image of the player ---------- */
const fxGhost = (c, life = 0.32, al = 0.42) => {
  const g = new T.Group(),
    o = { transparent: true, opacity: al, depthWrite: false },
    m = glow(c, o),
    k = glow(c, { ...o, skinning: true });
  man.traverseVisible((q) => {
    if (!q.isMesh || q.isInstancedMesh || !q.layers.test(cam.layers) || q.material.blending == T.AdditiveBlending)
      return;
    fxKeep(q.geometry);
    let e;
    /* a skin freezes in the pose it has now: its bones are copied, not shared */
    if (q.isSkinnedMesh) {
      e = new T.SkinnedMesh(q.geometry, k);
      e.bind(
        new T.Skeleton(
          q.skeleton.bones.map((b) => ({ matrixWorld: b.matrixWorld.clone() })),
          q.skeleton.boneInverses,
        ),
        qOne,
      );
      e.frustumCulled = false;
    } else {
      e = new T.Mesh(q.geometry, m);
      e.matrixAutoUpdate = false;
      e.matrix.copy(q.matrixWorld);
    }
    g.add(e);
  });
  fx(g, life, (q) => (m.opacity = k.opacity = al * q));
};

/* ---------- things that live as long as something else does ---------- */
const fxLive = []; // {step(dt,t) returns false when done, end()}
const fxWhile = (step, end) => fxLive.push({ step, end, t: 0, where: S.mode + S.floor });
const fxLiveStep = (dt) => {
  for (let i = fxLive.length; i--;) {
    const f = fxLive[i];
    f.t += dt;
    if (f.step(dt, f.t) === false) {
      fxLive.splice(i, 1);
      f.end && f.end(f.where == S.mode + S.floor);
    }
  }
};

/* big moments */
const fxLevelUp = () => {
  const { x, z, y } = P,
    c = 0xffd27a;
  fxPillar(x, z, c, 1.5, 6.5, 1.1);
  ring(x, z, 5, c, 0.9);
  fxSwing({ x, z, y: y + 0.4, s: PI, r0: 1.5, r1: 2.1, c, life: 0.7, al: 0.7, pitch: 0, lift: 0.1, follow: true });
  fxSwing({
    x,
    z,
    y: y + 1.5,
    s: PI,
    r0: 1.1,
    r1: 1.6,
    c: 0xfff0c8,
    life: 0.7,
    wait: 0.15,
    al: 0.6,
    pitch: 0,
    lift: 0.1,
    back: true,
    follow: true,
  });
  fxShards(x, y + 0.2, z, [c, 0xfff0c8, 0x9ffff0], 26, { v: 1.2, up: 5.5, g: 1, l: 1.1, s: 0.1, from: 1.2, turn: 1.3 });
  puff(x, y + 1, z, c, 24, 3, 0.28, 1.1, -1);
  fxLight(x, y + 2, z, c, 1.3, 0.9);
};
/* lifting the sword */
const fxAwaken = () => {
  const { x, z, y } = P,
    c = 0x8ff5e6;
  fxPillar(x, z, c, 2.2, 16, 1.6);
  fxPillar(x, z, 0xdffffa, 0.8, 20, 1.3);
  ring(x, z, 9, c, 1.1);
  ring(x, z, 5, 0xffe0a6, 1.5);
  fxStain(x, z, 5.5, 0x57cfc2, 2.6);
  fxBlast(x, y + 1.4, z, 4.2, c, 0xeafffb, 0.8);
  for (let i = 0; i < 4; i++)
    fxSwing({
      x,
      z,
      y: y + 0.7 + i * 0.5,
      a: P.a + i * 1.6,
      s: 2.4,
      r0: 2.2 - i * 0.2,
      r1: 3.4 - i * 0.35,
      c: i % 2 ? 0xffe0a6 : c,
      life: 0.8,
      wait: i * 0.1,
      al: 0.65,
      pitch: 0,
      tilt: i % 2 ? 0.2 : -0.2,
      back: i % 2 == 1,
    });
  fxShards(x, y + 0.3, z, [c, 0xdffffa, 0xffe0a6], 60, { v: 3, up: 8, g: 3, l: 1.4, s: 0.12, from: 1.6, turn: 1.2 });
  fxShards(x, y + 0.3, z, [0x9a8d92, 0x857b86], 16, { v: 7, up: 5, l: 0.9, s: 0.16, from: 1 });
  puff(x, y + 1.5, z, c, 50, 7, 0.36, 1.3, -1);
  fxLight(x, y + 3, z, c, 1.8, 1.3);
  fxShake(0.5);
};

/* ---------- the clock for all of the above ---------- */
let fxWarm = 3,
  fxPrev = 0;
/* draw one of each material during the first frames, so the first fight does not stutter */
const fxWarmG = new T.Group();
fxWarmG.scale.setScalar(0.0001);
{
  const one = new T.PlaneGeometry(1, 1);
  for (const m of [
    fxGroundMat(0, 1, 1),
    fxTintMat(),
    fxBlastMat(0, 0),
    fxGoneMat(M(0), { value: 1 }, { value: new T.Color() }, 0, 1),
    fxIceM,
  ])
    fxWarmG.add(new T.Mesh(one, m));
  fxWarmG.children.forEach((o) => (o.frustumCulled = false));
}
scene.add(fxWarmG);
const fxStep = () => {
  const dt = clamp(perf - fxPrev, 0, 0.1);
  fxPrev = perf;
  if (fxWarm > 0 && !--fxWarm) fxWarmG.visible = false;
  if (fxHoldCd > 0) fxHoldCd -= dt;
  fxLampL = Math.max(0, fxLampL - dt);
  const k = fxLampL / fxLampM;
  fxLamp.intensity = fxLampP * k * smooth(0, 0.12, 1 - k);
  fxLiveStep(dt);
  fxShStep(dt);
  fxRibStep(dt);
  fxArcStep(dt);
};
FX.push({ o: new T.Object3D(), l: Infinity, m: 1, up: fxStep });
