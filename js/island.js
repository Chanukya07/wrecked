'use strict';
/* ---------- the island: shape of the land ---------- */
const island = new T.Group(),
  tower = new T.Group();
scene.add(island, tower);
tower.visible = false;
const SIZE = 300,
  SEG = 150,
  CELL = SIZE / SEG,
  HG = new Float32Array((SEG + 1) ** 2);
const seed = (x, z) => {
  const s = sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - floor(s);
};
const noise = (x, z) => {
  const a = floor(x),
    b = floor(z),
    u = smooth(0, 1, x - a),
    v = smooth(0, 1, z - b);
  return lerp(lerp(seed(a, b), seed(a + 1, b), u), lerp(seed(a, b + 1), seed(a + 1, b + 1), u), v);
};
const SWORD = { x: 0, z: 58 },
  GATE = { x: 0, z: -40 },
  WRECK = { x: -15, z: 103 },
  START = { x: 3, z: 92 },
  DYER = { x: 5.5, z: -33 };
const near = (p, x, z) => hypot(p.x - x, p.z - z);
/* centre line of the old road from beach to gate. The ground shader repeats this formula */
const islePath = (z) => sin(z * 0.06) * 7 * smooth(58, 40, z) * smooth(-36, -18, z);

/* the stream: from a pool under the mountain, over the road at a ford, out to the east shore */
const isleBrook = new T.CatmullRomCurve3(
  [
    [-20, -47],
    [-21, -40],
    [-17, -26],
    [-9, -8],
    [2, 5],
    [20, 13],
    [45, 11],
    [70, 19],
    [92, 25],
    [118, 29],
  ].map(([x, z]) => new T.Vector3(x, 0, z)),
).getPoints(72);
let isleBrookT = 0; /* how far along the last measured point was, 0 to 1 */
const isleBrookD = (x, z) => {
  let b = 1e9;
  const n = isleBrook.length - 1;
  for (let i = 0; i < n; i++) {
    const p = isleBrook[i],
      q = isleBrook[i + 1],
      dx = q.x - p.x,
      dz = q.z - p.z,
      k = clamp(((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz), 0, 1),
      d = (x - p.x - dx * k) ** 2 + (z - p.z - dz * k) ** 2;
    if (d < b) {
      b = d;
      isleBrookT = (i + k) / n;
    }
  }
  return sqrt(b);
};
const isleBrookY = (t) => (t < 0.42 ? lerp(5.2, 3, t / 0.42) : lerp(3, -0.3, smooth(0.42, 0.93, t))); /* water level */
const isleBrookW = (t) => lerp(4.4, 1.7, smooth(0, 0.13, t));

const raw = (x, z) => {
  const r = hypot(x * 0.94, z) + noise(x * 0.05 + 9, z * 0.05) * 18 - 9;
  let h =
    smooth(122, 84, r) * 3.4 -
    1.9 +
    smooth(100, 70, r) * (noise(x * 0.045, z * 0.045) * 6 + noise(x * 0.13, z * 0.13) * 1.4 - 1.6);
  for (const [p, rad, y] of [
    [SWORD, 11, 2.6],
    [{ x: 0, z: -32 }, 9, 4],
  ])
    h = lerp(y, h, smooth(rad * 0.5, rad * 1.6, near(p, x, z)));
  /* stream bed, with low banks where the land would otherwise fall below the water */
  const d = isleBrookD(x, z),
    t = isleBrookT,
    w = isleBrookW(t),
    y = isleBrookY(t),
    sea = smooth(0.95, 0.8, t);
  h = lerp(h, Math.max(h, y + 0.45), smooth(w + 9, w + 3, d) * sea);
  h = lerp(Math.min(h, y - 0.5), h, smooth(w, w + 5.5, d));
  /* the mountain: buttresses, a crater, and a cleft down the face above the gate */
  const m = hypot(x, z + 78),
    ribs = abs(noise(atan2(x, z + 78) * 3.2 + 20, m * 0.05) * 2 - 1);
  h +=
    smooth(39, 8, m) * 47 * (0.82 + noise(x * 0.09, z * 0.09) * 0.4) - smooth(35, 22, m) * smooth(3, 12, m) * ribs * 8;
  h -=
    smooth(9, 2, m) * 17 +
    smooth(4.6, 0.6, abs(x - sin(z * 0.3) * 1.8)) * smooth(-54, -61, z) * smooth(-80, -74, z) * 15;
  return h;
};
for (let j = 0; j <= SEG; j++)
  for (let i = 0; i <= SEG; i++) HG[j * (SEG + 1) + i] = raw(i * CELL - SIZE / 2, j * CELL - SIZE / 2);
const ground = (x, z) => {
  if (S.mode == 'tower') return 0;
  const fx = clamp((x + SIZE / 2) / CELL, 0, SEG - 0.001),
    fz = clamp((z + SIZE / 2) / CELL, 0, SEG - 0.001),
    i = floor(fx),
    j = floor(fz),
    u = fx - i,
    v = fz - j,
    k = j * (SEG + 1) + i,
    a = HG[k],
    d = HG[k + 1],
    b = HG[k + SEG + 1],
    c = HG[k + SEG + 2];
  return u + v <= 1 ? a + u * (d - a) + v * (b - a) : c + (1 - u) * (b - c) + (1 - v) * (d - c);
};

/* ---------- shader pieces ---------- */
const isleRgb = (h) => {
  const c = new T.Color(h);
  return `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`;
};
const isleFogU = (o) => ({
  ...T.UniformsUtils.clone(T.UniformsLib.fog),
  t: skyT,
  tex: { value: skyNoise },
  mid: skyU.mid,
  sunC: skyU.sunC,
  sunD: skyU.dir,
  ...o,
});
/* the slow breath of the tide, shared by wet sand and foam */
const isleTide = 'float isleTide(float n){return -.08+.13*sin(t*.55+n*7.);}';
const isleCurse = 'vec3(.88,.3,.78)';

/* ---------- ground ---------- */
const isleTiles = []; /* {o mesh, box, a to b full detail, b to c plain}: isleCull() picks */
const isleGroundM = new T.MeshLambertMaterial({ color: 0xffffff });
isleGroundM.onBeforeCompile = (s) => {
  s.uniforms.t = skyT;
  s.uniforms.tex = { value: skyNoise };
  s.vertexShader =
    'varying vec3 vW,vN;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN=normal;');
  s.fragmentShader = s.fragmentShader
    .replace(
      'void main() {',
      `varying vec3 vW,vN;uniform float t;uniform sampler2D tex;${isleTide}
  float isleRoad(float z){return sin(z*.06)*7.*smoothstep(58.,40.,z)*smoothstep(-36.,-18.,z);}
  void main() {`,
    )
    .replace(
      '#include <color_fragment>',
      `
  vec2 q=vW.xz;float big=texture2D(tex,q*.011).r,mid=texture2D(tex,q*.043+.3).r,fine=texture2D(tex,q*.19).b,y=vW.y,up=normalize(vN).y;
  float north=smoothstep(12.,-26.,q.y+(big-.5)*30.),inland=smoothstep(56.,4.,q.y+(mid-.5)*26.);
  /* sand, darker where the last wave reached */
  vec3 c=mix(${isleRgb(0xf3d39c)},${isleRgb(0xe2b67e)},smoothstep(.42,.6,mid));c*=.975+.05*smoothstep(.35,.65,fine);
  c=mix(c,${isleRgb(0xb08a63)},smoothstep(.34,.12,y-(mid-.5)*.25-isleTide(big)*.6));
  /* away from the shore the low ground is mud, not beach */
  c=mix(c,mix(${isleRgb(0x8f7350)},${isleRgb(0x54485c)},north)*(.94+.1*fine),smoothstep(74.,60.,q.y+(mid-.5)*10.)*smoothstep(.3,.8,y)*smoothstep(88.,74.,length(q)));
  /* grass in three tones with crisp but wandering edges */
  vec3 g=mix(${isleRgb(0x6cae4d)},${isleRgb(0x4c9447)},smoothstep(.42,.56,mid+(fine-.5)*.1));
  g=mix(g,${isleRgb(0xa3b957)},smoothstep(.56,.68,big+(fine-.5)*.08)*.55);
  vec3 floorC=mix(${isleRgb(0x35733f)},${isleRgb(0x4d6b3a)},smoothstep(.42,.58,mid+(fine-.5)*.12));g=mix(g,floorC,inland*.8);
  vec3 ash=mix(${isleRgb(0x4b4358)},${isleRgb(0x3a4a4c)},smoothstep(.4,.58,mid+(fine-.5)*.12));g=mix(g,ash,north*.92);
  c=mix(c,g,smoothstep(1.15,1.5,y+(mid-.5)*1.5+(fine-.5)*.35));
  /* the old road: trodden earth that frays into the grass */
  float d=abs(q.x-isleRoad(q.y))+(mid-.5)*2.4+(fine-.5)*.7,on=smoothstep(92.,84.,q.y)*smoothstep(-40.,-35.,q.y);
  vec3 road=mix(mix(${isleRgb(0xe6c48c)},${isleRgb(0xb08a5c)},inland),${isleRgb(0x6e5f70)},north);road*=.94+.1*smoothstep(.3,.7,fine)-.1*smoothstep(.55,.4,mid);
  c=mix(c,c*.86,smoothstep(3.2,1.7,d)*on*.8);c=mix(c,road,smoothstep(1.95,1.15,d)*on);
  /* bare rock on slopes, in tilted strata that turn violet with height */
  float band=fract((y+q.x*.14+mid*5.)*.16),rk=max(smoothstep(.8,.68,up+(fine-.5)*.12),smoothstep(9.,11.5,y));
  vec3 rock=mix(${isleRgb(0x85747a)},${isleRgb(0x6a5b69)},smoothstep(.45,.55,band));
  rock=mix(rock,mix(${isleRgb(0x5a4270)},${isleRgb(0x453058)},smoothstep(.4,.6,band)),smoothstep(7.,30.,y+(mid-.5)*12.));c=mix(c,rock,rk);
  diffuseColor.rgb=c;`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `
  /* the curse: veins in the rock, cracks around the gate, and the burning cleft */
  {float beat=.75+.25*sin(t*1.1-y*.12);
   float v=smoothstep(.13,.02,texture2D(tex,vec2(q.x*.021+q.y*.008,y*.017-q.y*.012)).g)*smoothstep(12.,26.,y)*smoothstep(.42,.56,big*.4+mid*.6);
   float f=smoothstep(.09,.015,texture2D(tex,q*.03).g)*smoothstep(-16.,-32.,q.y)*smoothstep(.5,.6,mid)*(1.-rk)*step(-60.,q.y);
   float cl=smoothstep(4.2,.4,abs(q.x-sin(q.y*.3)*1.8))*smoothstep(-55.,-62.,q.y)*smoothstep(-86.,-74.,q.y);
   float pit=smoothstep(13.,5.,distance(q,vec2(0.,-78.)))*smoothstep(1.,.55,up+.2);
   totalEmissiveRadiance+=${isleCurse}*(v*.8+f*.6+cl*(.55+.4*fine)+pit*.6)*beat+vec3(1.,.55,.85)*pow(cl,4.)*.45;
   totalEmissiveRadiance+=vec3(.2,.05,.19)*smoothstep(34.,8.,distance(q,vec2(0.,-52.)))*.45;}`,
    )
    /* the mountain keeps its shape through the haze */
    .replace(
      '#include <fog_fragment>',
      T.ShaderChunk.fog_fragment.replace(
        'fogColor, fogFactor )',
        'fogColor, fogFactor * mix( 1., .58, smoothstep( 8., 26., vW.y ) ) )',
      ),
    );
};
{
  let g = new T.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  g.rotateX(-PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, HG[i]);
  /* part flat, part smooth: facets stay readable without cutting the ground into triangles */
  g.computeVertexNormals();
  g = g.toNonIndexed();
  const soft = g.attributes.normal.clone();
  g.computeVertexNormals();
  const n = g.attributes.normal,
    v = new T.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.set(
      n.getX(i) * 0.28 + soft.getX(i) * 0.72,
      n.getY(i) * 0.28 + soft.getY(i) * 0.72,
      n.getZ(i) * 0.28 + soft.getZ(i) * 0.72,
    ).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  /* Cut into tiles that share one buffer, so only the ground in view is drawn; a tile far away uses every second or third
    point, with a skirt to hide the seam. What lies under opaque sea is left out */
  const from = g.attributes.position,
    N = 5,
    W = SIZE / N,
    Q = SEG / N,
    pos = [],
    nor = [],
    bare = (x, z, y) => y < -1.2 && hypot(x * 0.94, z) + noise(x * 0.05 + 9, z * 0.05) * 18 - 9 > 130;
  const soft2 = new Float32Array((SEG + 1) ** 2 * 3);
  for (let i = 0; i < from.count; i++) {
    const c = round((from.getX(i) + SIZE / 2) / CELL),
      r = round((from.getZ(i) + SIZE / 2) / CELL);
    soft2.set([soft.getX(i), soft.getY(i), soft.getZ(i)], (r * (SEG + 1) + c) * 3);
  }
  const rough = (i, j, drop = 0) => {
      const k = j * (SEG + 1) + i;
      pos.push(i * CELL - SIZE / 2, HG[k] - drop, j * CELL - SIZE / 2);
      nor.push(soft2[k * 3], soft2[k * 3 + 1], soft2[k * 3 + 2]);
    },
    under = (i, j) => bare(i * CELL - SIZE / 2, j * CELL - SIZE / 2, HG[j * (SEG + 1) + i]);
  for (let tz = 0; tz < N; tz++)
    for (let tx = 0; tx < N; tx++) {
      const a = pos.length / 3,
        box = new T.Box3();
      for (let z = 0; z < Q; z++)
        for (let x = 0; x < Q; x++) {
          const s = ((tz * Q + z) * SEG + tx * Q + x) * 6;
          for (let i = s; i < s + 6; i += 3) {
            if ([0, 1, 2].every((q) => bare(from.getX(i + q), from.getZ(i + q), from.getY(i + q)))) continue;
            for (let q = i; q < i + 3; q++) {
              pos.push(from.getX(q), from.getY(q), from.getZ(q));
              nor.push(n.getX(q), n.getY(q), n.getZ(q));
              box.expandByPoint(v.fromBufferAttribute(from, q));
            }
          }
        }
      const b = pos.length / 3;
      if (a == b) continue;
      const st = (tz == 1 && tx > 0 && tx < 4) || tz == 0 ? 2 : 3,
        x0 = tx * Q,
        z0 = tz * Q;
      for (let z = 0; z < Q; z += st)
        for (let x = 0; x < Q; x += st) {
          const i = x0 + x,
            j = z0 + z,
            e = i + st,
            f = j + st;
          if (under(i, j) && under(e, j) && under(i, f) && under(e, f)) continue;
          rough(i, j);
          rough(i, f);
          rough(e, j);
          rough(i, f);
          rough(e, f);
          rough(e, j);
          const skirt = (i0, j0, i1, j1) => {
            rough(i0, j0);
            rough(i0, j0, 2.5);
            rough(i1, j1);
            rough(i1, j1);
            rough(i0, j0, 2.5);
            rough(i1, j1, 2.5);
          };
          if (!x) skirt(i, f, i, j);
          if (x + st == Q) skirt(e, j, e, f);
          if (!z) skirt(i, j, e, j);
          if (z + st == Q) skirt(e, f, i, f);
        }
      isleTiles.push({ a, b, c: pos.length / 3, box });
    }
  const P3 = new T.Float32BufferAttribute(pos, 3),
    N3 = new T.Float32BufferAttribute(nor, 3);
  for (const t of isleTiles) {
    const q = new T.BufferGeometry();
    q.setAttribute('position', P3);
    q.setAttribute('normal', N3);
    q.setDrawRange(t.a, t.b - t.a);
    const o = (t.o = new T.Mesh(q, isleGroundM));
    o.matrixAutoUpdate = false;
    o.frustumCulled = false;
    o.receiveShadow = true;
    island.add(o);
  }
}

/* ---------- sea ---------- */
/* game.js still moves the vertices of seaG each frame; the swell now lives in the shader, so seaG is a stub */
const seaG = new T.PlaneGeometry(1, 1);
seaG.rotateX(-PI / 2);
/* land heights as a picture, so the water knows how deep it is. r: height near the waterline, g: distance offshore */
const isleDepth = (() => {
  const N = 256,
    W = 320,
    d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N - 0.5) * W,
        z = ((j + 0.5) / N - 0.5) * W,
        edge = Math.max(abs(x), abs(z)) < 149,
        r = hypot(x * 0.94, z) + noise(x * 0.05 + 9, z * 0.05) * 18 - 9;
      const k = clamp((x + 150) / 2, 0, 149.9),
        l = clamp((z + 150) / 2, 0, 149.9),
        a = floor(k),
        b = floor(l),
        q = b * 151 + a,
        h = edge ? lerp(lerp(HG[q], HG[q + 1], k - a), lerp(HG[q + 151], HG[q + 152], k - a), l - b) : -2;
      d.set([255 * clamp((h + 2) / 3, 0, 1), 255 * clamp((r - 96) / 62, 0, 1), 0, 255], (j * N + i) * 4);
    }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
const isleSeaG = (() => {
  const A = 112,
    rs = [];
  for (let r = 58; r < 128; r += 3.5) rs.push(r);
  for (let r = 130; r < 590; r *= 1.12) rs.push(r);
  rs.push(600);
  const v = [],
    id = [];
  rs.forEach((r, i) => {
    for (let a = 0; a < A; a++) {
      const w = ((a + (i % 2) * 0.5) / A) * PI * 2;
      v.push(sin(w) * r, 0, cos(w) * r);
      if (i) {
        const b = (a + 1) % A,
          p = (i - 1) * A,
          q = i * A;
        i % 2 ? id.push(p + a, q + a, p + b, p + b, q + a, q + b) : id.push(p + a, q + a, q + b, p + a, q + b, p + b);
      }
    }
  });
  /* cut into wedges, so the sea behind the camera is not drawn. Pieces that lie wholly under dry land are left out */
  const pos = new T.Float32BufferAttribute(v, 3),
    cut = Array.from({ length: 12 }, () => []),
    dry = (a, b, c) => {
      for (let i = 0; i <= 4; i++)
        for (let j = 0; i + j <= 4; j++) {
          const p = i / 4,
            q = j / 4,
            r = 1 - p - q,
            x = v[a * 3] * p + v[b * 3] * q + v[c * 3] * r,
            z = v[a * 3 + 2] * p + v[b * 3 + 2] * q + v[c * 3 + 2] * r;
          if (hypot(x, z) > 118) return false;
          const k = floor((x + SIZE / 2) / CELL),
            l = floor((z + SIZE / 2) / CELL),
            n = l * (SEG + 1) + k;
          if (Math.min(HG[n], HG[n + 1], HG[n + SEG + 1], HG[n + SEG + 2]) < 0.45) return false;
        }
      return true;
    };
  for (let i = 0; i < id.length; i += 3) {
    const [a, b, c] = [id[i], id[i + 1], id[i + 2]];
    if (dry(a, b, c)) continue;
    const w = (a % A) / A;
    cut[hypot(v[a * 3], v[a * 3 + 2]) < 127 ? floor(w * 8) : 8 + floor(w * 4)].push(a, b, c);
  }
  return cut
    .filter((ix) => ix.length)
    .map((ix) => {
      const g = new T.BufferGeometry(),
        b = new T.Box3(),
        p = new T.Vector3();
      g.setAttribute('position', pos);
      g.setIndex(ix);
      for (const i of ix) b.expandByPoint(p.fromBufferAttribute(pos, i));
      b.expandByScalar(1);
      g.boundingBox = b;
      g.boundingSphere = b.getBoundingSphere(new T.Sphere());
      return g;
    });
})();
const isleSeaM = new T.ShaderMaterial({
  transparent: true,
  fog: true,
  extensions: { derivatives: true },
  uniforms: isleFogU({ land: { value: isleDepth }, top: skyU.top }),
  vertexShader: `uniform float t;varying vec3 vW;varying float fogDepth;void main(){vec3 p=position;float r=length(p.xz),a=smoothstep(92.,135.,r);
  p.y=-.08+a*(sin(p.x*.13+t*.9)*.2+cos(p.z*.16+t*.7)*.2+sin((p.x-p.z)*.07+t*.5)*.18);vW=p;vec4 m=modelViewMatrix*vec4(p,1.);fogDepth=-m.z;gl_Position=projectionMatrix*m;}`,
  fragmentShader: `uniform float t,fogNear,fogFar;uniform vec3 fogColor,mid,top,sunC,sunD;uniform sampler2D tex,land;varying vec3 vW;varying float fogDepth;${isleTide}
 void main(){vec2 q=vW.xz;vec4 L=texture2D(land,q/320.+.5);float off=L.g,h=L.r*3.-2.;
  float big=texture2D(tex,q*.011).r,n1=texture2D(tex,q*.035+vec2(t*.008,t*.005)).r,n2=texture2D(tex,q*.09-vec2(t*.012,-t*.006)).r;
  float lace=texture2D(tex,q*.075+vec2(n1*.12,t*.006)).g,depth=isleTide(big)-h;if(depth<-.02&&off<.5)discard;
  /* shallow to deep in soft steps */
  float o=off+(n1-.5)*.14;vec3 c=mix(${isleRgb(0xa5ead0)},${isleRgb(0x4fc9b8)},smoothstep(.1,.75,depth));
  c=mix(c,${isleRgb(0x25a3a6)},smoothstep(.2,.36,o));c=mix(c,${isleRgb(0x14808f)},smoothstep(.45,.62,o));c=mix(c,${isleRgb(0x0e5f7a)},smoothstep(.78,1.05,o+(n2-.5)*.12));
  /* facets from the swell plus ripples, then sky and sun on top */
  vec3 f=normalize(cross(dFdx(vW),dFdy(vW)));f*=sign(f.y);float dist=length(cameraPosition-vW),calmF=smoothstep(260.,30.,dist);
  vec3 N=normalize(f+vec3(n1-.5,0.,n2-.5)*(.25+.45*calmF)),V=(cameraPosition-vW)/dist;
  float fres=pow(1.-max(dot(N,V),0.),4.);c=mix(c,mix(mid,top,.35),fres*.5);c*=.9+.2*smoothstep(-.25,.35,dot(N.xz,sunD.xz));
  float glit=pow(max(dot(reflect(-V,N),normalize(sunD)),0.),70.);c+=sunC*(smoothstep(.25,.6,glit)*.5+glit*.25);
  /* foam: a lip on the sand, two broken lines rolling in, flecks far out */
  float roll=fract(depth*.62+t*.09+big*1.7),line=smoothstep(.2,.04,abs(roll-.5)*2.*(.55+depth*.5))*smoothstep(1.5,.5,depth)*smoothstep(.5,.2,lace);
  float lip=smoothstep(.16,.06,depth+(n2-.5)*.16),web=smoothstep(.16,.05,lace)*smoothstep(1.3,.1,depth)*.55,fleck=smoothstep(.1,.03,lace)*smoothstep(.6,.68,n1)*step(.3,off)*calmF*.55;
  float foam=clamp(lip+line+web+fleck,0.,1.);c=mix(c,mix(vec3(1.,.98,.94),mid,.12),foam);
  float a=mix(mix(.34,.93,smoothstep(.05,1.25,depth)),1.,max(foam*.9,smoothstep(.25,.5,off)));
  gl_FragColor=vec4(mix(c,fogColor,smoothstep(fogNear,fogFar*1.9,fogDepth)*.8),a);}`,
});
const isleSeas = isleSeaG.map((g) => {
  const o = new T.Mesh(g, isleSeaM);
  o.matrixAutoUpdate = false;
  o.frustumCulled = false;
  o.name = 'sea';
  island.add(o);
  return o;
});

/* ---------- building blocks for plants and stone ---------- */
const solids = [];
const solid = (x, z, r) => solids.push({ x, z, r });
const shift = (g, x, y, z, rx = 0, rz = 0) => {
  g.rotateX(rx);
  g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};
const merge = (a) => {
  a = a.map((g) => (g.index ? g.toNonIndexed() : g));
  const n = a.reduce((s, g) => s + g.attributes.position.count, 0),
    p = new Float32Array(n * 3);
  let o = 0;
  for (const g of a) {
    p.set(g.attributes.position.array, o);
    o += g.attributes.position.count * 3;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
};
const openGround = (x, z, r = 0) =>
  near(SWORD, x, z) > 12 + r &&
  near(GATE, x, z) > 18 + r &&
  near(START, x, z) > 9 &&
  near(WRECK, x, z) > 13 &&
  abs(x - islePath(z)) > 3 + r;
/* the same island every time, so the road tested here is the road played */
let isleSeed = 20261;
const isleRnd = (a = 0, b = 1) => {
  isleSeed = (isleSeed + 0x6d2b79f5) | 0;
  let v = Math.imul(isleSeed ^ (isleSeed >>> 15), 1 | isleSeed);
  v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
  return a + (((v ^ (v >>> 14)) >>> 0) / 4294967296) * (b - a);
};
const isleGeo = (v) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  return g;
};
/* join coloured parts into one mesh. Each part: [geometry, colour, colour at its foot, colour of faces that look up] */
const islePaint = (parts) => {
  const g = merge(parts.map((p) => p[0])),
    pos = g.attributes.position,
    nor = g.attributes.normal,
    col = new Float32Array(pos.count * 3),
    c = new T.Color(),
    d = new T.Color();
  let o = 0;
  for (const [part, hi, lo = hi, cap] of parts) {
    const n = part.index ? part.index.count : part.attributes.position.count;
    let a = 1e9,
      b = -1e9;
    for (let i = o; i < o + n; i++) {
      const y = pos.getY(i);
      a = Math.min(a, y);
      b = Math.max(b, y);
    }
    for (let i = o; i < o + n; i += 3) {
      const f = 0.94 + seed(i * 0.37, n) * 0.12;
      for (let k = i; k < i + 3; k++) {
        c.set(lo).lerp(d.set(hi), b - a > 0.01 ? (pos.getY(k) - a) / (b - a) : 1);
        if (cap !== undefined && nor.getY(k) > 0.62) c.lerp(d.set(cap), 0.8);
        col.set([c.r * f, c.g * f, c.b * f], k * 3);
      }
    }
    o += n;
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  return g;
};
/* a tapering limb through points */
const isleLimb = (pts, r0, r1, n = 5) => {
  const v = [],
    ring = (i) => {
      const k = i / (pts.length - 1),
        r = lerp(r0, r1, k),
        p = pts[i],
        q = pts[Math.min(i + 1, pts.length - 1)],
        o = pts[Math.max(i - 1, 0)],
        ax = new T.Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(),
        s = new T.Vector3(0, 0, 1).cross(ax);
      if (s.length() < 0.05) s.set(1, 0, 0);
      s.normalize();
      const w = ax.clone().cross(s);
      return Array.from({ length: n }, (_, j) => {
        const a = (j / n) * PI * 2;
        return [0, 1, 2].map((e) => p[e] + (s.getComponent(e) * cos(a) + w.getComponent(e) * sin(a)) * r);
      });
    };
  let A = ring(0);
  for (let i = 1; i < pts.length; i++) {
    const B = ring(i);
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      v.push(...A[j], ...A[k], ...B[j], ...A[k], ...B[k], ...B[j]);
    }
    A = B;
  }
  return isleGeo(v);
};
/* a folded, notched leaf along +z */
const isleLeaf = (len, w, rise, droop, seg = 5, turn = 0, tilt = 0) => {
  const v = [],
    at = (i) => {
      const k = i / seg;
      return [0, rise * k - droop * k * k, len * k];
    },
    wd = (i) => w * Math.pow(sin(PI * clamp((i / seg) * 0.86 + 0.12, 0, 1)), 0.8);
  for (let i = 0; i < seg; i++) {
    const a = at(i),
      b = at(i + 1),
      p = wd(i),
      q = wd(i + 1) * (i == seg - 1 ? 0 : 0.72);
    for (const s of [1, -1]) {
      const e = [s * p, a[1] - p * 0.4, a[2] + len * 0.03],
        f = [s * q, b[1] - q * 0.4, b[2] + len * 0.06],
        t = s > 0 ? [a, b, e, b, f, e] : [a, e, b, b, e, f];
      for (const x of t) v.push(...x);
    }
  }
  const g = isleGeo(v);
  g.rotateX(tilt);
  g.rotateY(turn);
  return g;
};
/* a lumpy ball for leaves, bushes and boulders */
const isleBlob = (r, x, y, z, sy = 0.8, rough = 0.24, det = 1, k = 1) => {
  const g = ico(r, det),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      b = p.getY(i),
      c = p.getZ(i),
      w = 1 - rough / 2 + seed(round((a / r) * 20) + k * 3, round((b / r) * 20) * 7 + round((c / r) * 20) * 13) * rough;
    p.setXYZ(i, a * w + x, b * w * sy + y, c * w + z);
  }
  return g;
};

/* one leaf material for trees, one for low growth: both sway, both take the curse's light, trees thin out in front of the hero */
const isleReach = { value: 0 },
  isleHero = { value: new T.Vector3() };
const isleGreen = (low) => {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  m.customProgramCacheKey = () => 'isleGreen' + low;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { t: skyT, reach: isleReach, hero: isleHero });
    s.vertexShader =
      'uniform float t;uniform vec3 hero;varying vec3 vP;varying float vGlow;\n' +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
   {vec3 at=instanceMatrix[3].xyz;float y=transformed.y,b=${low ? 'y*y*.16' : 'y*y*.0028'};vec3 push=vec3(sin(t*1.3+at.x*.31+at.z*.17),0.,cos(t*1.05+at.z*.29))*b;
   ${low ? 'vec2 away=at.xz-hero.xz;float l=length(away);push.xz+=away/max(l,.05)*smoothstep(1.5,.2,l)*y*.9;push.y-=smoothstep(1.2,.1,l)*y*.45;' : ''}
   transformed+=push*mat3(instanceMatrix)/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
   vGlow=smoothstep(36.,10.,distance(at.xz,vec2(0.,-54.)));
   /* life drains out of the leaves on the way north */
   float north=smoothstep(10.,-26.,at.z+sin(at.x*.4+at.z*.3)*5.);vColor=mix(vColor,dot(vColor,vec3(.3,.55,.15))*mix(vec3(.78,.7,1.),vec3(1.05,.62,.98),step(.62,fract(at.x*3.7))),north*.88);}`,
        )
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvP=mvPosition.xyz;');
    s.fragmentShader =
      'uniform float reach;varying vec3 vP;varying float vGlow;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
   ${
     low
       ? ''
       : `{float z=-vP.z,k=smoothstep(.34,.2,length(vP.xy/z))*step(z,reach-.9);k=max(k*.86,smoothstep(2.6,1.5,z)*1.1);vec2 g=mod(floor(gl_FragCoord.xy),4.);
   float th=mod(g.x*5.+g.y*7.+g.x*g.y*3.,16.)/16.;if(k>th+.02)discard;}`
   }
   totalEmissiveRadiance+=diffuseColor.rgb*vec3(.75,.12,.7)*vGlow*.5;`,
      );
  };
  return m;
};
const isleTreeM = isleGreen(0),
  isleLowM = isleGreen(1),
  isleStoneM = new T.MeshLambertMaterial({ vertexColors: true });

/* places the scatter must leave free: [x, z, radius] */
/* clearings: ruins, the stream's pool, and the errands of quests.js (crates, beacons, Barnacle Jack's den) */
const isleKeep = [
  [-45, 89.4, 6],
  [36.4, 88.6, 6],
  [60, 70, 6],
  [-48, 30, 9.5],
  [45, 22.7, 9.5],
  [-30, -8, 9.5],
  [42.2, -14.7, 13],
  [24, 33, 8.5],
  [islePath(18), 18, 5.5],
  [-15, -15, 4.5],
  [17, 81, 5.5],
  [-14, 30, 5],
  [13, -14, 4],
];
/* nothing tall here: the title's view of the wreck, and the line of sight from START to the sword */
const isleView = (x, z) =>
  (z > 71 && z < 99 && x > -25 && x < 17) ||
  (z > 56 && z <= 71 && abs(x - lerp(SWORD.x, START.x, (z - 58) / 34)) < 7.5);
const isleWet = (x, z, r = 0) => {
  const d = isleBrookD(x, z);
  return isleBrookT < 0.97 && d < isleBrookW(isleBrookT) + 1.6 + r;
};
const isleFree = (x, z, r = 0) =>
  openGround(x, z, r) && !isleWet(x, z, r) && !isleKeep.some((k) => hypot(k[0] - x, k[1] - z) < k[2] + r);
/* small shifts of tone per plant; stone cools toward the gate */
const isleTone = (c, x, z) => {
  const b = isleRnd(0.84, 1.14),
    w = isleRnd(-0.09, 0.09);
  return c.setRGB((1 + w) * b, b, (1 - w) * b);
};
const isleCold = (c, x, z) => {
  const k = smooth(8, -28, z),
    b = isleRnd(0.85, 1.12);
  return c.setRGB(lerp(1, 0.68, k) * b, lerp(1, 0.58, k) * b, lerp(1, 0.86, k) * b);
};
const isleNoTone = (c) => {
  const b = isleRnd(0.85, 1.12);
  return c.setRGB(b, b, b);
};
/* ---------- what is drawn of all this ----------
   Every kind keeps its full list here and sends the GPU only what the camera can see: the full model near by, a plain
   one further off, nothing past `far` (it shrinks away over the last stretch). Shadows come from the plain models near
   the hero. Lists are cut into squares of ground, so most of the island is skipped at a glance. */
const isleFlock = [],
  isleSeen = { ok: false, at: new T.Vector3(), dir: new T.Vector3() },
  isleDir = new T.Vector3(),
  isleEye = new T.Frustum(),
  isleEyeM = new T.Matrix4(),
  ISLE_CELL = 16;
qHooks.push(() => (isleSeen.ok = false));
const isleCast = new T.Group();
qCast.add(isleCast); /* shadow stand-ins */
const isleBox = new T.Box3();
const isleSend = (o, k, f, i, size) => {
  const A = o.instanceMatrix.array,
    e = k * 16,
    b = i * 16,
    at = f.at;
  for (let q = 0; q < 12; q++) A[e + q] = at[b + q] * size;
  A[e + 12] = at[b + 12];
  A[e + 13] = at[b + 13];
  A[e + 14] = at[b + 14];
  A[e + 15] = 1;
  if (o.instanceColor) {
    const C = o.instanceColor.array,
      t = f.tint;
    C[k * 3] = t[i * 3];
    C[k * 3 + 1] = t[i * 3 + 1];
    C[k * 3 + 2] = t[i * 3 + 2];
  }
  return k + 1;
};
const isleSent = (o, k) => {
  if (!o) return;
  o.count = k;
  o.visible = k > 0;
  if (!k) return;
  o.instanceMatrix.updateRange.count = k * 16;
  o.instanceMatrix.needsUpdate = true;
  if (o.instanceColor) {
    o.instanceColor.updateRange.count = k * 3;
    o.instanceColor.needsUpdate = true;
  }
};
const isleCull = () => {
  isleCast.visible = island.visible;
  if (!island.visible) return;
  const c = cam.position,
    seen = isleSeen;
  cam.getWorldDirection(isleDir);
  if (seen.ok && isleDir.dot(seen.dir) > 0.9985 && c.distanceToSquared(seen.at) < 1.8) return;
  seen.ok = true;
  seen.at.copy(c);
  seen.dir.copy(isleDir);
  const P4 = isleEye.setFromProjectionMatrix(
      isleEyeM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    ).planes,
    cx = c.x,
    cy = c.y,
    cz = c.z;
  /* slack covers how far the camera may move or turn before the next look */
  const out = (x, y, z, r, d) => {
    r += 1.5 + d * 0.065;
    for (let i = 0; i < 4; i++) {
      const p = P4[i],
        n = p.normal;
      if (n.x * x + n.y * y + n.z * z + p.constant < -r) return true;
    }
    return false;
  };
  for (const t of isleTiles) {
    const d = t.box.distanceToPoint(c);
    t.o.visible = isleEye.intersectsBox(isleBox.copy(t.box).expandByScalar(2 + d * 0.07));
    if (t.o.visible) {
      const plain = d > 75 * qNow.far;
      t.o.geometry.setDrawRange(plain ? t.b : t.a, plain ? t.c - t.b : t.b - t.a);
    }
  }
  for (const o of isleSeas) o.visible = isleEye.intersectsBox(isleBox.copy(o.geometry.boundingBox).expandByScalar(6));
  const lx = qLit.dot(qSunX),
    ly = qLit.dot(qSunY),
    reach = qNow.reach + 3,
    X = qSunX,
    Y = qSunY;
  for (const f of isleFlock) {
    const far = f.far * (f.big ? Math.max(qNow.far, 0.8) : qNow.far),
      split = f.low ? f.split * qNow.far : 1e9,
      wee = f.tiny ? 64 * qNow.far : 1e9,
      B = f.ball;
    let near_ = 0,
      low = 0,
      tiny = 0,
      cast = 0;
    for (const q of f.cells) {
      const ux = q.x - cx,
        uz = q.z - cz,
        d = sqrt(ux * ux + uz * uz) - q.r,
        dark =
          f.cast &&
          abs(q.x * X.x + q.y * X.y + q.z * X.z - lx) < reach + q.r &&
          abs(q.x * Y.x + q.y * Y.y + q.z * Y.z - ly) < reach + q.r,
        shown = d < far && (d < 0 || !out(q.x, q.y, q.z, q.r, d + q.r));
      if (!shown && !dark) continue;
      for (let i = q.a; i < q.b; i++) {
        if (f.thin && f.rank[i] > qNow.thick) continue;
        const e = i * 4,
          x = B[e],
          y = B[e + 1],
          z = B[e + 2],
          r = B[e + 3];
        if (shown) {
          const vx = x - cx,
            vy = y - cy,
            vz = z - cz,
            l = sqrt(vx * vx + vy * vy + vz * vz);
          if (l < far && !out(x, y, z, r, l)) {
            const k = l < far * 0.75 ? 1 : smooth(far, far * 0.75, l);
            if (l < split) near_ = isleSend(f.o, near_, f, i, k);
            else if (l < wee) low = isleSend(f.low, low, f, i, k);
            else tiny = isleSend(f.tiny, tiny, f, i, k);
          }
        }
        if (
          dark &&
          abs(x * X.x + y * X.y + z * X.z - lx) < reach + r &&
          abs(x * Y.x + y * Y.y + z * Y.z - ly) < reach + r
        )
          cast = isleSend(f.cast, cast, f, i, 1);
      }
    }
    isleSent(f.o, near_);
    isleSent(f.low, low);
    isleSent(f.tiny, tiny);
    isleSent(f.cast, cast);
  }
};
{
  const was = scene.onBeforeRender;
  scene.onBeforeRender = (...a) => {
    was(...a);
    isleCull();
  };
}
/* low: the plain model, used past `split` metres and for shadows. tiny: plainer still, past 64. far: where it is no longer drawn. Only plants you can walk through thin out */
const isleScatter = (
  g,
  m,
  n,
  where,
  {
    size = [0.8, 1.2],
    rad = 0,
    lean = 0.07,
    tone = isleTone,
    shade = true,
    sink = 0.1,
    tall = rad > 0,
    area = [-112, 112, -70, 112],
    low = null,
    tiny = null,
    split = 26,
    far = rad > 0 ? 230 : 60,
  } = {},
) => {
  const at = new Float32Array(n * 16),
    tint = new Float32Array(n * 3),
    d = new T.Object3D(),
    c = new T.Color();
  let k = 0,
    tries = 0;
  while (k < n && tries++ < n * 50) {
    const x = isleRnd(area[0], area[1]),
      z = isleRnd(area[2], area[3]),
      y = ground(x, z);
    if (!where(x, z, y) || (tall && isleView(x, z))) continue;
    const s = isleRnd(...size);
    d.position.set(x, y - sink * s, z);
    d.rotation.set(isleRnd(-lean, lean), isleRnd(0, 6.28), isleRnd(-lean, lean));
    d.scale.set(s, s * isleRnd(0.88, 1.18), s);
    d.updateMatrix();
    d.matrix.toArray(at, k * 16);
    tone(c, x, z).toArray(tint, k * 3);
    if (rad) solid(x, z, rad * s);
    k++;
  }
  /* sort by square */
  const cell = (i) => floor((at[i * 16 + 12] + 160) / ISLE_CELL) * 1000 + floor((at[i * 16 + 14] + 160) / ISLE_CELL),
    order = Array.from({ length: k }, (_, i) => i).sort((a, b) => cell(a) - cell(b));
  const f = {
    n: k,
    at: new Float32Array(k * 16),
    tint: new Float32Array(k * 3),
    ball: new Float32Array(k * 4),
    rank: new Float32Array(k),
    cells: [],
    far,
    split,
    big: rad > 0,
    thin: !rad && !tall,
  };
  g.computeBoundingSphere();
  const S0 = g.boundingSphere,
    v = new T.Vector3(),
    b = new T.Box3();
  let last = null;
  order.forEach((i, j) => {
    f.at.set(at.subarray(i * 16, i * 16 + 16), j * 16);
    f.tint.set(tint.subarray(i * 3, i * 3 + 3), j * 3);
    f.rank[j] = seed(i * 0.73, n);
    d.matrix.fromArray(at, i * 16);
    const r = S0.radius * d.matrix.getMaxScaleOnAxis();
    v.copy(S0.center).applyMatrix4(d.matrix);
    f.ball.set([v.x, v.y, v.z, r], j * 4);
    if (!last || last.k != cell(i))
      f.cells.push((last = { k: cell(i), a: j, b: j, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, m: 0 }));
    last.b = j + 1;
    last.x0 = Math.min(last.x0, v.x);
    last.x1 = Math.max(last.x1, v.x);
    last.y0 = Math.min(last.y0, v.y);
    last.y1 = Math.max(last.y1, v.y);
    last.z0 = Math.min(last.z0, v.z);
    last.z1 = Math.max(last.z1, v.z);
    last.m = Math.max(last.m, r);
  });
  f.cells = f.cells.map((q) => ({
    a: q.a,
    b: q.b,
    x: (q.x0 + q.x1) / 2,
    y: (q.y0 + q.y1) / 2,
    z: (q.z0 + q.z1) / 2,
    r: hypot(q.x1 - q.x0, q.y1 - q.y0, q.z1 - q.z0) / 2 + q.m,
  }));
  const make = (geo, colour, p) => {
    const o = new T.InstancedMesh(geo, m, k);
    o.matrixAutoUpdate = false;
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (colour) {
      o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(k * 3), 3);
      o.instanceColor.setUsage(T.DynamicDrawUsage);
    }
    o.count = 0;
    p.add(o);
    return o;
  };
  f.o = make(g, true, island);
  f.o.receiveShadow = true;
  if (low) {
    f.low = make(low, true, island);
    f.low.receiveShadow = true;
  }
  if (tiny) f.tiny = make(tiny, true, island);
  if (shade) {
    f.cast = make(tiny || low || g, false, isleCast);
    f.cast.castShadow = true;
  }
  isleFlock.push(f);
  return f.o;
};

/* ---------- trees ---------- */
const isleRing = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * PI * 2, i));
{
  const top = [0.95, 5.9, 0],
    bark = [0, 1.4, 2.8, 4.4, 5.9].map((y, i) => [[0, 0.12, 0.34, 0.66, 0.95][i], y - 0.1, 0]);
  isleScatter(
    islePaint([
      [isleLimb(bark, 0.3, 0.15, 6), 0xb08a5e, 0x7d5a3e],
      [merge(isleRing(3, (a) => isleBlob(0.2, 0.95 + sin(a) * 0.24, 5.6, cos(a) * 0.24, 1, 0, 0))), 0x6e4526],
      ...isleRing(9, (a, i) => {
        const g = isleLeaf(3.1 + (i % 3) * 0.3, 0.5, i % 2 ? 1.3 : 0.5, 2.6 + (i % 3) * 0.35, 5, a + i * 0.13);
        g.translate(...top);
        return [g, i % 2 ? 0x6cc463 : 0x4fae58, 0x2f7f48];
      }),
    ]),
    isleTreeM,
    105,
    (x, z, y) => y > 0.45 && y < 2.4 && z > 14 && isleFree(x, z),
    {
      size: [0.8, 1.35],
      rad: 0.38,
      split: 30,
      low: islePaint([
        [isleLimb([bark[0], bark[2], bark[4]], 0.3, 0.15, 3), 0xb08a5e, 0x7d5a3e],
        ...isleRing(9, (a, i) => {
          const g = isleLeaf(3.1 + (i % 3) * 0.3, 0.55, i % 2 ? 1.3 : 0.5, 2.6 + (i % 3) * 0.35, 2, a + i * 0.13);
          g.translate(...top);
          return [g, i % 2 ? 0x6cc463 : 0x4fae58, 0x2f7f48];
        }),
      ]),
      tiny: islePaint([
        [isleLimb([bark[0], bark[4]], 0.3, 0.15, 3), 0xb08a5e, 0x7d5a3e],
        ...isleRing(6, (a, i) => {
          const g = isleLeaf(3.2, 0.75, i % 2 ? 1.3 : 0.7, 2.6 + (i % 3) * 0.35, 2, a + i * 0.13);
          g.translate(...top);
          return [g, i % 2 ? 0x6cc463 : 0x4fae58, 0x2f7f48];
        }),
      ]),
    },
  );
  const roots = (a) => {
    const x = sin(a),
      z = cos(a);
    return isleLimb(
      [
        [x * 0.95, -0.2, z * 0.95],
        [x * 0.4, 0.35, z * 0.4],
        [x * 0.12, 1.3, z * 0.12],
      ],
      0.2,
      0.08,
      4,
    );
  };
  /* round-crowned tree */
  isleScatter(
    islePaint([
      [
        merge([
          isleLimb(
            [
              [0, -0.3, 0],
              [0.1, 1.4, 0],
              [-0.05, 3.1, 0.05],
            ],
            0.4,
            0.24,
            6,
          ),
          isleLimb(
            [
              [0, 1.7, 0],
              [0.6, 2.5, 0.1],
              [1.1, 3.1, 0.3],
            ],
            0.15,
            0.08,
            4,
          ),
          ...isleRing(4, roots),
        ]),
        0x7a5743,
        0x4c3430,
      ],
      [isleBlob(1.75, 0, 4.1, 0, 0.78, 0.26, 1, 1), 0x55ab4e, 0x1f5f3c],
      [isleBlob(1.2, 1.35, 3.3, 0.35, 0.75, 0.26, 1, 2), 0x4a9d4b, 0x1f5f3c],
      [isleBlob(1.15, -1.2, 3.5, -0.4, 0.75, 0.26, 0, 3), 0x3f8f48, 0x1c5638],
      [isleBlob(1.05, -0.3, 5.2, -0.2, 0.72, 0.26, 0, 4), 0x86c95c, 0x3f8f48],
    ]),
    isleTreeM,
    150,
    (x, z, y) => y > 2.1 && y < 9 && z < 78 && z > -34 && isleFree(x, z, 0.6) && noise(x * 0.07 + 3, z * 0.07) > 0.38,
    {
      size: [0.85, 1.55],
      rad: 0.5,
      low: islePaint([
        [
          merge([
            isleLimb(
              [
                [0, -0.3, 0],
                [0.1, 1.4, 0],
                [-0.05, 3.1, 0.05],
              ],
              0.42,
              0.24,
              4,
            ),
            isleLimb(
              [
                [0, 1.7, 0],
                [1.1, 3.1, 0.3],
              ],
              0.15,
              0.08,
              3,
            ),
          ]),
          0x7a5743,
          0x4c3430,
        ],
        [isleBlob(1.9, 0, 4.1, 0, 0.78, 0.2, 0, 1), 0x55ab4e, 0x1f5f3c],
        [isleBlob(1.3, 1.35, 3.3, 0.35, 0.75, 0.2, 0, 2), 0x4a9d4b, 0x1f5f3c],
        [isleBlob(1.15, -1.2, 3.5, -0.4, 0.75, 0.26, 0, 3), 0x3f8f48, 0x1c5638],
        [isleBlob(1.05, -0.3, 5.2, -0.2, 0.72, 0.26, 0, 4), 0x86c95c, 0x3f8f48],
      ]),
      tiny: islePaint([
        [
          isleLimb(
            [
              [0, -0.3, 0],
              [-0.05, 3.1, 0.05],
            ],
            0.42,
            0.24,
            3,
          ),
          0x7a5743,
          0x4c3430,
        ],
        [isleBlob(2.1, 0.1, 3.9, 0, 0.74, 0.2, 0, 1), 0x4f9f4a, 0x1f5f3c],
        [isleBlob(1.15, -0.3, 5.1, -0.2, 0.75, 0.26, 0, 4), 0x7fc45a, 0x3f8f48],
      ]),
    },
  );
  /* slender tree in flat tiers */
  isleScatter(
    islePaint([
      [
        isleLimb(
          [
            [0, -0.3, 0],
            [0.12, 1.8, 0.05],
            [-0.1, 3.6, 0],
            [0.05, 5.2, 0],
          ],
          0.26,
          0.1,
          5,
        ),
        0x8b6a50,
        0x523a33,
      ],
      [isleBlob(1.5, 0.2, 2.9, 0.1, 0.34, 0.3, 1, 5), 0x3f9650, 0x1d5b40],
      [isleBlob(1.2, -0.35, 3.9, 0, 0.36, 0.3, 1, 6), 0x53aa52, 0x26704a],
      [isleBlob(0.85, 0.1, 4.9, 0, 0.42, 0.3, 1, 7), 0x8ccf62, 0x4a9d4b],
    ]),
    isleTreeM,
    105,
    (x, z, y) => y > 2.2 && y < 9 && z < 70 && z > -30 && isleFree(x, z, 0.4) && noise(x * 0.06 + 30, z * 0.06) > 0.42,
    {
      size: [0.8, 1.5],
      rad: 0.38,
      low: islePaint([
        [
          isleLimb(
            [
              [0, -0.3, 0],
              [0.05, 2.4, 0.02],
              [0.05, 5.2, 0],
            ],
            0.26,
            0.1,
            3,
          ),
          0x8b6a50,
          0x523a33,
        ],
        [isleBlob(1.62, 0.2, 2.9, 0.1, 0.34, 0.22, 0, 5), 0x3f9650, 0x1d5b40],
        [isleBlob(1.3, -0.35, 3.9, 0, 0.36, 0.22, 0, 6), 0x53aa52, 0x26704a],
        [isleBlob(0.92, 0.1, 4.9, 0, 0.42, 0.22, 0, 7), 0x8ccf62, 0x4a9d4b],
      ]),
      tiny: islePaint([
        [
          isleLimb(
            [
              [0, -0.3, 0],
              [0.05, 5.2, 0],
            ],
            0.26,
            0.1,
            3,
          ),
          0x8b6a50,
          0x523a33,
        ],
        ...[
          [1.65, 0.2, 2.5, 0x3f9650, 0x1d5b40],
          [1.3, -0.35, 3.6, 0x53aa52, 0x26704a],
          [0.95, 0.1, 4.6, 0x8ccf62, 0x4a9d4b],
        ].map(([r, x, y, c, d]) => [new T.ConeGeometry(r, 1, 6, 1, true).translate(x, y + 0.35, 0), c, d]),
      ]),
    },
  );
  /* giants with buttress roots and hanging vines */
  const vine = (x, z, l) => isleLeaf(l, 0.09, 0, 0, 3, isleRnd(0, 6), PI / 2).translate(x, 7.4, z);
  isleScatter(
    islePaint([
      [
        merge([
          isleLimb(
            [
              [0, -0.3, 0],
              [0.1, 2.6, 0],
              [-0.15, 5.4, 0.1],
              [0, 8, 0],
            ],
            0.62,
            0.3,
            7,
          ),
          isleLimb(
            [
              [0, 5.6, 0],
              [1.2, 6.8, 0.4],
              [2.2, 7.6, 0.6],
            ],
            0.2,
            0.1,
            4,
          ),
          isleLimb(
            [
              [0, 5.2, 0],
              [-1.1, 6.6, -0.6],
              [-1.9, 7.5, -1],
            ],
            0.2,
            0.1,
            4,
          ),
          ...isleRing(5, (a) =>
            isleLimb(
              [
                [sin(a) * 1.7, -0.3, cos(a) * 1.7],
                [sin(a) * 0.8, 0.6, cos(a) * 0.8],
                [sin(a) * 0.3, 2.4, cos(a) * 0.3],
              ],
              0.24,
              0.1,
              4,
            ),
          ),
        ]),
        0x8a6a58,
        0x46322f,
      ],
      [isleBlob(2.7, 0, 8.7, 0, 0.42, 0.24, 1, 8), 0x5fb455, 0x1b5a3a],
      [isleBlob(1.9, 2.4, 8, 0.7, 0.42, 0.24, 1, 9), 0x4a9d4b, 0x1b5a3a],
      [isleBlob(1.8, -2.1, 8.1, -1.1, 0.45, 0.24, 1, 10), 0x3d8d48, 0x194f36],
      [isleBlob(1.5, -0.3, 9.9, 0.4, 0.45, 0.24, 1, 11), 0x95d266, 0x4a9d4b],
      [
        merge([
          vine(1.7, 1.3, 3.4),
          vine(-1.6, 0.6, 2.6),
          vine(0.6, -1.9, 3),
          vine(2.9, -0.2, 2.2),
          vine(-2.6, -1.9, 3.2),
        ]),
        0x4f8f4a,
      ],
    ]),
    isleTreeM,
    34,
    (x, z, y) => y > 2.4 && y < 9 && z < 48 && z > -26 && isleFree(x, z, 2) && hypot(x, z - 20) < 92,
    {
      size: [0.85, 1.25],
      rad: 0.95,
      lean: 0.03,
      split: 32,
      low: islePaint([
        [
          merge([
            isleLimb(
              [
                [0, -0.3, 0],
                [0.1, 2.6, 0],
                [0, 8, 0],
              ],
              0.68,
              0.3,
              5,
            ),
            isleLimb(
              [
                [0, 5.6, 0],
                [2.2, 7.6, 0.6],
              ],
              0.2,
              0.1,
              3,
            ),
            isleLimb(
              [
                [0, 5.2, 0],
                [-1.9, 7.5, -1],
              ],
              0.2,
              0.1,
              3,
            ),
            ...isleRing(5, (a) =>
              isleLimb(
                [
                  [sin(a) * 1.7, -0.3, cos(a) * 1.7],
                  [sin(a) * 0.4, 1.8, cos(a) * 0.4],
                ],
                0.24,
                0.12,
                3,
              ),
            ),
          ]),
          0x8a6a58,
          0x46322f,
        ],
        [isleBlob(2.95, 0, 8.7, 0, 0.42, 0.2, 0, 8), 0x5fb455, 0x1b5a3a],
        [isleBlob(2.05, 2.4, 8, 0.7, 0.42, 0.2, 0, 9), 0x4a9d4b, 0x1b5a3a],
        [isleBlob(1.95, -2.1, 8.1, -1.1, 0.45, 0.2, 0, 10), 0x3d8d48, 0x194f36],
        [isleBlob(1.6, -0.3, 9.9, 0.4, 0.45, 0.2, 0, 11), 0x95d266, 0x4a9d4b],
      ]),
      tiny: islePaint([
        [
          isleLimb(
            [
              [0, -0.3, 0],
              [0, 8, 0],
            ],
            0.8,
            0.35,
            3,
          ),
          0x8a6a58,
          0x46322f,
        ],
        [isleBlob(3.5, 0, 8.3, 0, 0.42, 0.2, 0, 8), 0x55a851, 0x1b5a3a],
        [isleBlob(2, -0.3, 9.8, 0.3, 0.45, 0.2, 0, 11), 0x95d266, 0x4a9d4b],
      ]),
    },
  );
  /* dead, clutching trees of the cursed north */
  const claw = (a, y, l, k) => {
    const x = sin(a),
      z = cos(a);
    return isleLimb(
      [
        [0, y, 0],
        [x * l * 0.5, y + l * 0.25, z * l * 0.5],
        [x * l * 0.8, y + l * 0.9, z * l * 0.75],
        [x * l * 0.55, y + l * 1.35, z * l * 0.6],
      ],
      0.13 * k,
      0.02,
      4,
    );
  };
  isleScatter(
    islePaint([
      [
        merge([
          isleLimb(
            [
              [0, -0.3, 0],
              [0.25, 1.2, 0.1],
              [-0.1, 2.5, 0.2],
              [0.3, 3.8, 0],
              [0.15, 5, -0.2],
            ],
            0.34,
            0.05,
            5,
          ),
          claw(0.4, 1.9, 1.5, 1),
          claw(2.4, 2.5, 1.7, 1),
          claw(4.3, 2.9, 1.3, 0.9),
          claw(5.6, 3.4, 1, 0.7),
          ...isleRing(4, roots),
        ]),
        0x6b5a70,
        0x2f2638,
      ],
    ]),
    isleTreeM,
    85,
    (x, z, y) => y > 1.2 && y < 12.5 && z < 4 && isleFree(x, z, 0.4) && isleRnd() < smooth(6, -26, z),
    {
      size: [0.8, 1.7],
      rad: 0.36,
      tone: isleNoTone,
      lean: 0.14,
      area: [-85, 85, -64, 4],
      low: (() => {
        const claw = (a, y, l, k) => {
          const x = sin(a),
            z = cos(a);
          return isleLimb(
            [
              [0, y, 0],
              [x * l * 0.65, y + l * 0.6, z * l * 0.6],
              [x * l * 0.55, y + l * 1.35, z * l * 0.6],
            ],
            0.13 * k,
            0.02,
            3,
          );
        };
        return islePaint([
          [
            merge([
              isleLimb(
                [
                  [0, -0.3, 0],
                  [0.25, 1.2, 0.1],
                  [-0.1, 2.5, 0.2],
                  [0.15, 5, -0.2],
                ],
                0.34,
                0.05,
                4,
              ),
              claw(0.4, 1.9, 1.5, 1),
              claw(2.4, 2.5, 1.7, 1),
              claw(4.3, 2.9, 1.3, 0.9),
              claw(5.6, 3.4, 1, 0.7),
            ]),
            0x6b5a70,
            0x2f2638,
          ],
        ]);
      })(),
      tiny: islePaint([
        [
          merge([
            isleLimb(
              [
                [0, -0.3, 0],
                [0.1, 2.4, 0.1],
                [0.15, 5, -0.2],
              ],
              0.36,
              0.06,
              3,
            ),
            ...[
              [0.4, 1.9, 1.5],
              [2.4, 2.5, 1.7],
              [4.3, 2.9, 1.3],
            ].map(([a, y, l]) =>
              isleLimb(
                [
                  [0, y, 0],
                  [sin(a) * l * 0.7, y + l * 1.1, cos(a) * l * 0.7],
                ],
                0.16,
                0.03,
                3,
              ),
            ),
          ]),
          0x6b5a70,
          0x2f2638,
        ],
      ]),
    },
  );
}
/* ---------- undergrowth ---------- */
{
  const leaves = (n, len, w, rise, droop, seg) =>
    isleRing(n, (a, i) =>
      isleLeaf(len * (0.85 + (i % 3) * 0.14), w, rise * (0.8 + (i % 2) * 0.4), droop, seg, a + i * 0.21),
    );
  isleScatter(
    islePaint(leaves(7, 1.9, 0.36, 2.6, 1.5, 4).map((g, i) => [g, i % 2 ? 0x7fcb58 : 0x58ad4e, 0x2a7043])),
    isleLowM,
    150,
    (x, z, y) => y > 1.7 && y < 8 && z > -18 && isleFree(x, z, 0.2) && noise(x * 0.09 + 7, z * 0.09) > 0.45,
    {
      size: [0.6, 1.25],
      lean: 0.1,
      tall: true,
      far: 63,
      split: 20,
      tiny: islePaint(leaves(5, 1.8, 0.5, 2.1, 1.3, 2).map((g) => [g, 0x58ad4e])),
      low: islePaint(leaves(7, 1.9, 0.38, 2.6, 1.5, 2).map((g, i) => [g, i % 2 ? 0x7fcb58 : 0x58ad4e, 0x2a7043])),
    },
  );
  isleScatter(
    islePaint(leaves(7, 1, 0.17, 0.7, 0.75, 3).map((g, i) => [g, i % 2 ? 0x62b651 : 0x3f9048, 0x25613c])),
    isleLowM,
    420,
    (x, z, y) => y > 1.7 && y < 9 && isleFree(x, z, -1) && noise(x * 0.1 + 12, z * 0.1) > 0.4,
    {
      size: [0.6, 1.5],
      shade: false,
      far: 48,
      split: 18,
      low: islePaint(leaves(5, 1.05, 0.2, 0.7, 0.75, 2).map((g, i) => [g, i % 2 ? 0x62b651 : 0x3f9048, 0x25613c])),
    },
  );
  isleScatter(
    islePaint([
      [isleBlob(0.8, 0, 0.4, 0, 0.75, 0.3, 1, 12), 0x62b050, 0x215a3a],
      [isleBlob(0.55, 0.7, 0.28, 0.2, 0.75, 0.3, 0, 13), 0x86c95c, 0x2f7443],
    ]),
    isleTreeM,
    170,
    (x, z, y) => y > 1.6 && y < 9 && z < 86 && isleFree(x, z),
    {
      size: [0.6, 1.4],
      shade: false,
      tall: true,
      far: 95,
      split: 22,
      low: islePaint([
        [isleBlob(0.86, 0, 0.4, 0, 0.75, 0.24, 0, 12), 0x62b050, 0x215a3a],
        [isleBlob(0.55, 0.7, 0.28, 0.2, 0.75, 0.3, 0, 13), 0x86c95c, 0x2f7443],
      ]),
    },
  );
  /* bamboo */
  const cane = (x, z, h, l) =>
    isleLimb(
      [
        [x, -0.2, z],
        [x * 1.1 + l * 0.2, h * 0.5, z * 1.1],
        [x * 1.3 + l, h, z * 1.3],
      ],
      0.075,
      0.045,
      5,
    );
  isleScatter(
    islePaint([
      [
        merge([
          cane(0, 0, 5.4, 0.3),
          cane(0.4, 0.2, 4.6, 0.6),
          cane(-0.35, 0.3, 5, -0.5),
          cane(0.1, -0.45, 4.2, 0.2),
          cane(-0.3, -0.25, 3.6, -0.6),
        ]),
        0xa9c96a,
        0x6f9a4a,
      ],
      [
        merge(
          [
            [0.3, 5.1, 0],
            [0.9, 4.4, 0.2],
            [-0.8, 4.7, 0.3],
            [0.3, 3.9, -0.5],
            [-0.9, 3.4, -0.3],
            [0.2, 3.6, 0.1],
          ].flatMap(([x, y, z], i) =>
            [0, 2.1, 4.2].map((a) => isleLeaf(0.85, 0.11, 0.15, 0.6, 2, a + i).translate(x, y, z)),
          ),
        ),
        0x7cc25a,
      ],
    ]),
    isleTreeM,
    44,
    (x, z, y) => y > 2 && y < 7 && z < 60 && z > -10 && isleFree(x, z, 0.4) && noise(x * 0.11 + 50, z * 0.11) > 0.6,
    {
      size: [0.8, 1.2],
      rad: 0.55,
      lean: 0.04,
      far: 140,
      low: (() => {
        const cane = (x, z, h, l) =>
          isleLimb(
            [
              [x, -0.2, z],
              [x * 1.3 + l, h, z * 1.3],
            ],
            0.075,
            0.05,
            3,
          );
        return islePaint([
          [
            merge([
              cane(0, 0, 5.4, 0.3),
              cane(0.4, 0.2, 4.6, 0.6),
              cane(-0.35, 0.3, 5, -0.5),
              cane(0.1, -0.45, 4.2, 0.2),
              cane(-0.3, -0.25, 3.6, -0.6),
            ]),
            0xa9c96a,
            0x6f9a4a,
          ],
          [
            merge(
              [
                [0.3, 5.1, 0],
                [0.9, 4.4, 0.2],
                [-0.8, 4.7, 0.3],
                [0.3, 3.9, -0.5],
                [-0.9, 3.4, -0.3],
                [0.2, 3.6, 0.1],
              ].flatMap(([x, y, z], i) =>
                [0, 2.6].map((a) => isleLeaf(0.9, 0.17, 0.15, 0.6, 2, a + i).translate(x, y, z)),
              ),
            ),
            0x7cc25a,
          ],
        ]);
      })(),
    },
  );
  /* grass and beach grass */
  const blades = (n, h, sp) =>
    merge(
      isleRing(n, (a, i) => {
        const s = sp * (0.4 + (i % 3) * 0.3),
          x = sin(a) * s,
          z = cos(a) * s,
          k = h * (0.7 + (i % 4) * 0.17),
          w = 0.055;
        return isleGeo([x - cos(a) * w, 0, z + sin(a) * w, x + cos(a) * w, 0, z - sin(a) * w, x * 2.3, k, z * 2.3]);
      }),
    );
  isleScatter(
    islePaint([[blades(8, 0.72, 0.17), 0xa4d763, 0x3f8d44]]),
    isleLowM,
    3000,
    (x, z, y) =>
      y > 1.75 &&
      y < 9 &&
      !isleWet(x, z, -1) &&
      abs(x - islePath(z)) > 1.5 &&
      near(SWORD, x, z) > 5 &&
      noise(x * 0.16, z * 0.16) > 0.3,
    { size: [0.65, 1.6], shade: false, lean: 0, sink: 0, area: [-95, 95, -52, 88], far: 58 },
  );
  isleScatter(
    islePaint([[blades(9, 1, 0.14), 0xe3d28a, 0x9aa35e]]),
    isleLowM,
    230,
    (x, z, y) => y > 0.75 && y < 1.7 && isleFree(x, z, -1.5),
    { size: [0.6, 1.3], shade: false, lean: 0, sink: 0, far: 75 },
  );
  /* flowers grow in drifts of one colour */
  const petals = isleRing(5, (a) => isleLeaf(0.17, 0.085, 0.05, 0.03, 1, a).translate(0.05, 0.5, 0)),
    stem = isleLimb(
      [
        [0, 0, 0],
        [0.05, 0.5, 0],
      ],
      0.018,
      0.014,
      3,
    );
  const drift = [0xff8a70, 0xffd45e, 0xfff3e2, 0xe884c4].map((h) => new T.Color(h));
  isleScatter(
    islePaint([
      [merge(petals), 0xffffff],
      [cone(0.05, 0.05, 4).translate(0.05, 0.53, 0), 0xffc93c],
      [stem, 0x5fa04a],
    ]),
    isleLowM,
    620,
    (x, z, y) =>
      y > 1.7 &&
      y < 8 &&
      z > -14 &&
      !isleWet(x, z, -0.5) &&
      abs(x - islePath(z)) > 1.7 &&
      noise(x * 0.12 + 80, z * 0.12) > 0.58,
    {
      size: [0.8, 1.7],
      shade: false,
      lean: 0.1,
      sink: 0.05,
      far: 46,
      split: 16,
      low: islePaint([
        [merge(isleRing(5, (a) => isleLeaf(0.17, 0.11, 0.05, 0.03, 1, a).translate(0.05, 0.5, 0))), 0xffffff],
      ]),
      tone: (c, x, z) => c.copy(drift[floor(noise(x * 0.05 + 4, z * 0.05 + 9) * 3.99)]),
    },
  );
  stem.dispose();
  /* glowing mushrooms, then curse crystals further north */
  isleScatter(
    merge([
      shift(cyl(0.05, 0.08, 0.4, 5), 0, 0.2, 0),
      shift(cone(0.27, 0.24, 7), 0, 0.48, 0),
      shift(cone(0.16, 0.16, 6), 0.24, 0.26, 0.1),
    ]),
    glow(0x74f0dc),
    130,
    (x, z, y) =>
      y > 2.2 && y < 9 && z < 30 && z > -34 && noise(x * 0.1 + 22, z * 0.1) > 0.5 && abs(x - islePath(z)) > 1.8,
    {
      size: [0.6, 1.6],
      shade: false,
      tone: isleNoTone,
      far: 65,
      split: 18,
      low: merge([
        shift(cyl(0.05, 0.08, 0.4, 3), 0, 0.2, 0),
        shift(cone(0.27, 0.24, 5), 0, 0.48, 0),
        shift(cone(0.16, 0.16, 4), 0.24, 0.26, 0.1),
      ]),
    },
  );
  const shard = (h, r, x, z, rx, rz) =>
    merge([shift(cone(r, h * 0.7, 5), 0, h * 0.35, 0), shift(cone(r, h * 0.3, 5), 0, -h * 0.15, 0, PI)])
      .translate(0, h * 0.3, 0)
      .rotateX(rx)
      .rotateZ(rz)
      .translate(x, -0.1, z);
  isleScatter(
    merge([
      shard(1.7, 0.26, 0, 0, 0.05, -0.1),
      shard(1.1, 0.2, 0.32, 0.1, 0.2, -0.5),
      shard(0.9, 0.17, -0.28, 0.15, 0.3, 0.5),
      shard(0.7, 0.14, 0, -0.3, -0.6, 0.1),
    ]),
    glow(0xd558c6),
    64,
    (x, z, y) => y > 1 && y < 13 && z < -4 && isleFree(x, z, -1) && isleRnd() < smooth(-2, -34, z),
    {
      size: [0.5, 1.5],
      shade: false,
      rad: 0.3,
      area: [-70, 70, -62, -4],
      split: 22,
      far: 115,
      low: merge(
        [
          [1.7, 0.26, 0, 0, 0.05, -0.1],
          [1.1, 0.2, 0.32, 0.1, 0.2, -0.5],
          [0.9, 0.17, -0.28, 0.15, 0.3, 0.5],
        ].map(([h, r, x, z, rx, rz]) =>
          shift(cone(r, h, 4), 0, h * 0.5, 0)
            .rotateX(rx)
            .rotateZ(rz)
            .translate(x, -0.1, z),
        ),
      ),
      tone: (c, x, z) => {
        const b = isleRnd(0.6, 1.15);
        return c.setRGB(b, b * isleRnd(0.7, 1.3), b);
      },
    },
  );
  /* driftwood, shells and starfish */
  isleScatter(
    islePaint([
      [
        merge([
          isleLimb(
            [
              [-1.1, 0.05, 0],
              [-0.2, 0.16, 0.12],
              [0.8, 0.1, -0.1],
              [1.5, 0.3, 0.1],
            ],
            0.14,
            0.05,
            5,
          ),
          isleLimb(
            [
              [0.2, 0.14, 0],
              [0.6, 0.4, 0.35],
            ],
            0.07,
            0.03,
            4,
          ),
        ]),
        0xd8c4a4,
        0xa08a70,
      ],
    ]),
    isleStoneM,
    26,
    (x, z, y) => y > 0.25 && y < 1.2 && isleFree(x, z, -1),
    { size: [0.7, 1.5], lean: 0, sink: 0.02, tone: isleNoTone, far: 80 },
  );
  isleScatter(
    islePaint([
      [merge(isleRing(5, (a) => isleLeaf(0.24, 0.06, 0.02, 0.02, 2, a).translate(0, 0.06, 0))), 0xf08a6a],
      [isleBlob(0.11, 0.6, 0.05, 0.3, 0.6, 0.1, 0), 0xfff0df],
      [isleBlob(0.08, 0.75, 0.04, 0.1, 0.6, 0.1, 0), 0xf0b8a8],
    ]),
    isleStoneM,
    110,
    (x, z, y) => y > 0.1 && y < 0.95,
    { size: [0.7, 1.4], shade: false, sink: 0, tone: isleNoTone, far: 30 },
  );
}

/* ---------- stone ---------- */
isleScatter(
  islePaint([[isleBlob(1, 0, 0.1, 0, 0.8, 0.34, 1, 20), 0x9a8f94, 0x5d5462, 0x74955a]]),
  isleStoneM,
  85,
  (x, z, y) => y > 1.5 && y < 14 && isleFree(x, z),
  {
    size: [0.4, 1.6],
    rad: 0.88,
    lean: 0.3,
    tone: isleCold,
    far: 150,
    split: 24,
    low: islePaint([[isleBlob(1.06, 0, 0.1, 0, 0.8, 0.28, 0, 20), 0x9a8f94, 0x5d5462, 0x74955a]]),
  },
);
isleScatter(
  islePaint([[isleBlob(1, 0, 0.05, 0, 0.6, 0.36, 1, 21), 0xb09c90, 0x6e6064]]),
  isleStoneM,
  60,
  (x, z, y) => y > -1.2 && y < 1 && isleFree(x, z),
  {
    size: [0.4, 1.7],
    rad: 0.88,
    lean: 0.3,
    tone: isleNoTone,
    far: 150,
    split: 24,
    low: islePaint([[isleBlob(1.06, 0, 0.05, 0, 0.6, 0.3, 0, 21), 0xb09c90, 0x6e6064]]),
  },
);
/* worn paving of the old road */
isleScatter(
  islePaint([[cyl(0.5, 0.56, 0.16, 6), 0xa89a92, 0x6e6064, 0x9d9284]]),
  isleStoneM,
  150,
  (x, z, y) => {
    const d = abs(x - islePath(z));
    return d < 1.6 && z < 47 && !(z < -20 && isleRnd() < 0.3) && !isleWet(x, z, -2) && (d > 0.5 || isleRnd() < 0.4);
  },
  {
    size: [0.45, 1.1],
    sink: 0.02,
    lean: 0.05,
    shade: false,
    tone: isleCold,
    area: [-10, 10, -35, 47],
    far: 75,
    split: 12,
    low: islePaint([
      [new T.CylinderGeometry(0.5, 0.56, 0.16, 6, 1, true), 0xa89a92, 0x6e6064],
      [
        new T.CircleGeometry(0.5, 6)
          .rotateX(-PI / 2)
          .rotateY(PI / 6)
          .translate(0, 0.08, 0),
        0x9d9284,
      ],
    ]),
  },
);
/* cobbles in and beside the stream, stepping stones at the ford */
isleScatter(
  islePaint([[isleBlob(0.5, 0, 0.05, 0, 0.6, 0.3, 0, 22), 0x9aa3a0, 0x55606a]]),
  isleStoneM,
  150,
  (x, z, y) => {
    const d = isleBrookD(x, z);
    return isleBrookT < 0.9 && abs(d - isleBrookW(isleBrookT) - 0.7) < 1 && abs(x - islePath(z)) > 1.6;
  },
  { size: [0.4, 1.5], tone: isleNoTone, area: [-30, 105, -52, 34], shade: false, far: 60 },
);

/* ruins: one mesh, set by hand */
const isleRuns = []; /* cursed letters cut into the stones */
{
  const parts = [],
    put = (g, x, z, y = 0, ry = 0, rx = 0, rz = 0, cols = [0xa99ca0, 0x655a68, 0x7a9a5c]) => {
      g.rotateX(rx);
      g.rotateZ(rz);
      g.rotateY(ry);
      g.translate(x, ground(x, z) + y, z);
      parts.push([g, ...cols]);
    };
  const rough = (g, k = 0.08) => {
    g = g.toNonIndexed();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i);
      p.setXYZ(
        i,
        a + (seed(a * 9 + b, c * 7) - 0.5) * k,
        b + (seed(b * 9 + c, a * 7) - 0.5) * k,
        c + (seed(c * 9 + a, b * 7) - 0.5) * k,
      );
    }
    return g;
  };
  const column = (x, z, h, lean = 0) => {
    put(rough(box(1.5, 0.5, 1.5)), x, z, 0.1, seed(x, z));
    let y = 0.35;
    for (let i = 0; y < h; i++) {
      const s = 1.15;
      put(rough(cyl(0.5, 0.54, s, 8)), x + lean * y * 0.1, z, y + s / 2, i * 0.7, 0, -lean * 0.1);
      y += s;
    }
    if (h > 4.4) put(rough(box(1.4, 0.42, 1.4)), x + lean * y * 0.1, z, y + 0.2, 0.3);
    solid(x, z, 0.8);
  };
  /* arch over the road */
  {
    const z0 = 18,
      x0 = islePath(z0),
      ry = atan2(islePath(z0 - 1) - islePath(z0 + 1), 2) * -1,
      c = cos(ry),
      s = sin(ry),
      base = Math.max(ground(x0 - 3.7 * c, z0), ground(x0 + 3.7 * c, z0));
    const at = (u, y, g, tilt) => {
      const x = x0 + u * c,
        z = z0 - u * s;
      put(g, x, z, base - ground(x, z) + y, ry, 0, tilt);
    };
    for (const u of [-3.7, 3.7]) {
      for (let i = -1; i < 4; i++)
        at(u + (i % 2) * 0.06, i * 1.05 + 0.5, rough(box(1.35 - (i % 2) * 0.12, 1.02, 1.5 - (i % 2) * 0.1), 0.1), 0);
      solid(x0 + u * c, z0 - u * s, 1);
    }
    for (let i = 0; i < 11; i++) {
      if (i == 7 || i == 8) continue;
      const a = ((i + 0.5) / 11) * PI;
      at(cos(a) * 3.7, 4.1 + sin(a) * 3.1, rough(box(1.2, 1, 1.4), 0.1), a - PI / 2);
    }
    put(rough(box(1.2, 1, 1.4)), x0 + 2.9, z0 + 2.6, 0.3, 0.7, 0.3);
    solid(x0 + 2.9 + 1.2, z0 + 2.6, 0.5);
  }
  /* ring of columns */
  isleRing(7, (a, i) => column(24 + sin(a) * 5.6, 33 + cos(a) * 5.6, [5, 2.2, 5.4, 3.4, 1.2, 5, 2.8][i], (i % 3) - 1));
  put(rough(cyl(1.7, 2, 0.7, 9)), 24, 33, 0.2);
  put(rough(cyl(0.5, 0.5, 2.6, 8)), 26.6, 35, 0.45, 1.1, PI / 2);
  solid(24, 33, 1.9);
  /* fallen wall */
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < [3, 3, 2, 3, 1, 2, 1][i]; j++)
      put(rough(box(1.25, 0.8, 1.1), 0.1), -17 + i * 1.2, 30 + sin(i) * 0.12, j * 0.8 + 0.3, j * 0.05);
  for (let i = 0; i < 4; i++) solid(-16.6 + i * 1.9, 30, 0.95);
  /* two leaning obelisks, letters still burning */
  for (const [x, z, h, l, r] of [
    [-15, -15, 5.4, 0.12, 0.5],
    [13, -14, 4.2, -0.16, -0.6],
  ]) {
    const g = cyl(0.42, 0.85, h, 4);
    g.translate(0, h / 2 - 0.4, 0);
    const t = cone(0.6, 0.8, 4);
    t.translate(0, h, 0);
    const dark = [0x6a5a76, 0x372c44, 0x5c5068];
    put(rough(g), x, z, 0, r, 0, l, dark);
    put(t, x, z, 0, r, 0, l, dark);
    put(rough(box(2.4, 0.5, 2.4)), x, z, 0.05, r, 0, 0, dark);
    solid(x, z, 1.25);
    for (let i = 0; i < 5; i++)
      for (const q of [0, 1]) {
        const b = box(0.09, 0.34, 0.05);
        b.rotateZ(i * 1.3 + q * 1.4);
        b.rotateX(-0.075);
        b.translate((q - 0.5) * 0.2, 1 + i * 0.62, 0.62 - i * 0.045);
        b.rotateY((PI / 4) * 0);
        b.rotateY(PI / 4 + (q ? 0 : 0));
        b.rotateZ(l);
        b.rotateY(r + (PI / 2) * 0);
        b.translate(x, ground(x, z), z);
        isleRuns.push(b);
      }
  }
  /* the head of a drowned king, washed up long before you */
  {
    const x = 17,
      z = 81,
      H = [0xb3a59a, 0x6f6468, 0x7f9a68],
      G = [],
      add = (g, cx, cy, cz) => {
        g = g.index ? g.toNonIndexed() : g;
        g.translate(cx, cy, cz);
        G.push(g);
      };
    add(isleBlob(2.1, 0, 0, 0, 1.18, 0.1, 1, 30), 0, 1.2, 0);
    add(rough(box(2.9, 0.5, 0.9)), 0, 1.95, 1.55);
    const n = cone(0.5, 1.5, 4);
    n.rotateX(-0.25);
    add(n, 0, 1.15, 2.15);
    add(rough(box(1.5, 0.24, 0.5)), 0, 0.15, 1.95);
    add(isleBlob(1.3, 0, 0, 0, 0.95, 0.3, 1, 31), 0, -0.9, 1.3);
    const b = cyl(2.2, 2.05, 0.75, 11);
    add(rough(b), 0, 2.95, -0.1);
    isleRing(8, (a, i) => {
      if (i == 5) return;
      const k = cone(0.42, i % 2 ? 1.1 : 1.7, 4);
      add(k, sin(a) * 1.95, 3.3 + (i % 2 ? 0.5 : 0.8), cos(a) * 1.95 - 0.1);
    });
    const g = merge(G),
      D = [box(0.75, 0.3, 0.3).translate(-0.72, 1.5, 1.93), box(0.75, 0.3, 0.3).translate(0.72, 1.5, 1.93)];
    for (const [o, c] of [[g, H], ...D.map((d) => [d, [0x2c2430]])]) {
      o.rotateX(-0.42);
      o.rotateZ(0.2);
      o.rotateY(-0.75);
      o.translate(x, ground(x, z) + 0.1, z);
      parts.push([o, ...c]);
    }
    solid(x, z, 2.6);
  }
  const ruins = new T.Mesh(islePaint(parts), isleStoneM);
  ruins.castShadow = ruins.receiveShadow = true;
  island.add(ruins);
}
const isleRuneM = glow(0xe05bd0);
island.add(new T.Mesh(merge(isleRuns), isleRuneM));

/* ---------- stream and waterfall ---------- */
{
  const pos = [],
    info = [],
    id = [];
  let row = 0,
    run = 0;
  const A = 9;
  const line = (n, f) => {
    for (let i = 0; i <= n; i++) {
      for (let a = 0; a < A; a++) {
        const r = f(i / n, (a / (A - 1)) * 2 - 1, i);
        pos.push(r[0], r[1], r[2]);
        info.push((a / (A - 1)) * 2 - 1, run, r[3], r[4]);
      }
      if (i)
        for (let a = 0; a < A - 1; a++) {
          const p = (row - 1) * A + a,
            q = row * A + a;
          id.push(p, q, p + 1, p + 1, q, q + 1);
        }
      row++;
      run += 0.8;
    }
  };
  /* the fall: hugs the rock from the shoulder of the mountain down to the pool */
  const fa = [-11, -62],
    fb = [-20.2, -45.6],
    dx = fb[0] - fa[0],
    dz = fb[1] - fa[1],
    fl = hypot(dx, dz);
  line(40, (k, u) => {
    const w = lerp(1.6, 3.2, k) + sin(k * 11) * 0.35,
      b = sin(k * 7) * 0.8 * (1 - k),
      x = fa[0] + dx * k - (dz / fl) * (u * w + b),
      z = fa[1] + dz * k + (dx / fl) * (u * w + b);
    return [x, Math.max(ground(x, z) + 0.5 - abs(u) * 0.35, 5.3), z, 1, 1 - smooth(0.93, 1, k) * 0.5];
  });
  const n = isleBrook.length - 1;
  line(n, (k, u, i) => {
    const p = isleBrook[i],
      q = isleBrook[Math.min(i + 1, n)],
      o = isleBrook[Math.max(i - 1, 0)],
      tx = q.x - o.x,
      tz = q.z - o.z,
      l = hypot(tx, tz),
      w = isleBrookW(k) + 2.2,
      x = p.x - (tz / l) * u * w,
      z = p.z + (tx / l) * u * w,
      y = isleBrookY(k);
    return [x, y, z, y - ground(x, z), 0];
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('info', new T.Float32BufferAttribute(info, 4));
  g.setIndex(
    id.filter((_, i) => {
      const r = floor(id[i - (i % 3)] / A);
      return r != 40;
    }),
  );
  const o = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      side: T.DoubleSide,
      uniforms: isleFogU(),
      vertexShader:
        'attribute vec4 info;varying vec4 v;varying float fogDepth;void main(){v=info;vec4 m=modelViewMatrix*vec4(position,1.);fogDepth=-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: `uniform float t,fogNear,fogFar;uniform vec3 fogColor,mid;uniform sampler2D tex;varying vec4 v;varying float fogDepth;
  void main(){float fall=v.w,sp=mix(.16,.75,fall),a=texture2D(tex,vec2(v.x*mix(.22,.5,fall),v.y*mix(.09,.028,fall)-t*sp*.5)).r,b=texture2D(tex,vec2(v.x*.3+.4,v.y*.06-t*sp*.33)).g;
   vec3 c=mix(${isleRgb(0x7fdccb)},${isleRgb(0x2b9ba6)},smoothstep(.1,.6,v.z));c=mix(c,mid,.14);
   float rim=smoothstep(.13,.03,v.z+(a-.5)*.16),web=smoothstep(.62,.78,a+b*.12)*.35,white=mix(max(rim,web),smoothstep(.36,.57,a),fall);
   c=mix(c,mix(vec3(.97,1.,.98),mid,.25*fall),white*mix(.85,.8,fall));float al=mix(smoothstep(-.02,.06,v.z)*mix(.55,.9,white),smoothstep(1.,.75,abs(v.x)+(a-.5)*.9)*.92,fall);
   gl_FragColor=vec4(mix(c,fogColor,smoothstep(fogNear,fogFar,fogDepth)*.85),al);}`,
    }),
  );
  island.add(o);
}

/* ---------- the cursed heart ---------- */
const isleBlur = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,.42)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
})();
const isleGlows = [];
const isleHalo = (x, y, z, s, c, o, add = true) => {
  const m = new T.Sprite(
    new T.SpriteMaterial({
      map: isleBlur,
      color: c,
      opacity: o,
      transparent: true,
      depthWrite: false,
      fog: !add,
      blending: add ? T.AdditiveBlending : T.NormalBlending,
    }),
  );
  m.position.set(x, y, z);
  m.scale.set(s, s, 1);
  island.add(m);
  if (add) isleGlows.push([m.material, o]);
  return m;
};
/* things seen through the haze: their own colour, washed toward the sky by a fixed amount */
const isleFar = (g, haze) =>
  new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { mid: skyU.mid, top: skyU.top, sunD: skyU.dir, haze: { value: haze } },
      vertexShader:
        'attribute vec3 color;varying vec3 c,n;varying float y;void main(){c=color;n=normalize(mat3(modelMatrix)*normal);y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform vec3 mid,top,sunD;uniform float haze;varying vec3 c,n;varying float y;void main(){float l=.62+.5*max(dot(normalize(n),sunD),0.);gl_FragColor=vec4(mix(c*l,mix(mid,top,.12),clamp(haze+smoothstep(14.,0.,y)*.2,0.,1.)),1.);}',
    }),
  );
const isleCrown = new T.Group(),
  isleShards = new T.Group();
island.add(isleCrown, isleShards);
isleCrown.position.set(0, 0, -78);
isleShards.position.set(0, 0, -78);
{
  /* slow ring of storm cloud, broken rock drifting the other way */
  const c = [],
    r = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * PI * 2 + isleRnd(-0.1, 0.1),
      d = isleRnd(21, 33),
      s = isleRnd(4.5, 9);
    c.push([
      isleBlob(s, sin(a) * d, 33 + (d - 27) * -0.35 + isleRnd(-1, 1), cos(a) * d, 0.26, 0.34, qPhone ? 0 : 1, i),
      0x6b5088,
      i % 3 ? 0x3a2a52 : 0xa8468f,
    ]);
  }
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * PI * 2,
      d = isleRnd(9, 20);
    r.push([isleBlob(isleRnd(0.7, 2.1), sin(a) * d, isleRnd(50, 62), cos(a) * d, 1.5, 0.5, 0, i), 0x4c3a60, 0xb04a9c]);
  }
  isleCrown.add(isleFar(islePaint(c), 0.3));
  isleShards.add(isleFar(islePaint(r), 0.25));
  const core = mesh(
    merge([shard5(5.5, 1.5, 0, 0), shard5(3.6, 1, 1.5, 0.4), shard5(3.2, 0.9, -1.4, -0.3)]),
    glow(0xff9be6, { fog: false }),
    0,
    40,
    -78,
    island,
  );
  core.castShadow = false;
  core.scale.setScalar(1.5);
  isleShards.userData.core = core;
  function shard5(h, w, x, z) {
    return merge([
      shift(cone(w, h * 0.65, 5), 0, h * 0.32, 0),
      shift(cone(w, h * 0.35, 5), 0, -h * 0.17, 0, PI),
    ]).translate(x, h * 0.1, z);
  }
  isleHalo(0, 44, -77, 62, 0xd548bd, 0.62);
  isleHalo(0, 45, -77, 22, 0xffb0ea, 0.75);
  isleHalo(0, 25, -56, 30, 0xc43cae, 0.34);
  isleHalo(0, 7.4, -37.5, 15, 0xc43cae, 0.13);
  /* shaft of light out of the crater */
  const b = new T.Mesh(
    new T.CylinderGeometry(11, 3.2, 95, 18, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { t: skyT, tex: { value: skyNoise } },
      vertexShader:
        'varying vec2 u;varying float e;void main(){u=uv;vec4 m=modelViewMatrix*vec4(position,1.);e=abs(dot(normalize(normalMatrix*normal),normalize(m.xyz)));gl_Position=projectionMatrix*m;}',
      fragmentShader:
        'uniform float t;uniform sampler2D tex;varying vec2 u;varying float e;void main(){float s=texture2D(tex,vec2(u.x*2.,u.y*.25-t*.02)).r;float a=pow(1.-u.y,1.6)*smoothstep(0.,.8,e)*(.35+s*.7)*.42;gl_FragColor=vec4(vec3(.9,.3,.8)*a,a);}',
    }),
  );
  b.position.set(0, 86, -78);
  island.add(b);
}
/* spray where the fall lands */
const isleMist = [
  [-20, 6, -47.6, 6],
  [-19, 6.6, -49.4, 5],
  [-21.6, 6, -46, 5],
].map(([x, y, z, s]) => isleHalo(x, y, z, s, 0xf2fffb, 0.4, false));

/* ---------- distant islets ---------- */
{
  const parts = [];
  for (const [a, d, s, k] of [
    [0.35, 330, 1, 1],
    [0.78, 300, 0.55, 2],
    [-0.5, 360, 1.3, 3],
    [-1.15, 310, 0.8, 4],
    [1.5, 340, 1.1, 5],
    [2.2, 380, 1.2, 6],
    [-2.1, 350, 0.9, 7],
    [-0.12, 410, 0.7, 8],
  ]) {
    const x = sin(a) * d,
      z = cos(a) * d,
      peaks = 3 + (k % 3);
    for (let i = 0; i < peaks; i++) {
      const u = (i / (peaks - 1) - 0.5) * 2,
        h = (12 + seed(k, i) * 24) * s * (1.15 - abs(u) * 0.6),
        w = (13 + seed(i, k) * 9) * s,
        g = cone(w, h, 7),
        p = g.attributes.position;
      for (let v = 0; v < p.count; v++) if (p.getY(v) > 0) p.setX(v, p.getX(v) + (seed(k, i + 9) - 0.5) * w * 0.7);
      g.translate(x + cos(a) * u * 26 * s, h / 2 - 2, z - sin(a) * u * 26 * s + seed(i, k + 4) * 9);
      parts.push([g, 0x5d8f72, 0x4a6f78]);
    }
    if (k % 2) parts.push([isleBlob(6 * s, x + cos(a) * 46 * s, 1, z - sin(a) * 46 * s, 1.3, 0.4, 0, k), 0x6f7f86]);
  }
  const o = isleFar(islePaint(parts), 0.5);
  island.add(o);
}

/* ---------- drifting pollen, embers in the north ---------- */
{
  const n = innerWidth < 800 ? 170 : 280,
    p = new Float32Array(n * 3),
    k = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    p.set([isleRnd(0, 30), isleRnd(0, 11), isleRnd(0, 30)], i * 3);
    k[i] = isleRnd();
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setAttribute('k', new T.BufferAttribute(k, 1));
  const o = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { t: skyT, hero: isleHero, px: { value: 1 } },
      vertexShader: `uniform float t,px;uniform vec3 hero;attribute float k;varying vec4 c;void main(){float z=hero.z,north=smoothstep(4.,-24.,z),sand=smoothstep(66.,84.,z);
   vec3 d=vec3(t*(.35+k*.3)+sin(t*.6+k*40.)*.7,mix(sin(t*.5+k*30.)*.5,t*(.5+k*.7),north),t*.2+cos(t*.5+k*50.)*.7),s=vec3(30.,11.,30.);
   vec3 w=mod(position+d-hero,s)-s*vec3(.5,.14,.5);float edge=smoothstep(15.,10.,length(w.xz));vec4 m=viewMatrix*vec4(w+hero,1.);
   c=vec4(mix(mix(vec3(1.,.9,.5),vec3(.8,1.,.6),step(.7,k)),vec3(1.,.4,.85),north),edge*(.35+.5*k)*(.65+.35*sin(t*2.+k*60.))*mix(1.,.25,sand)*smoothstep(1.,2.5,-m.z));
   gl_PointSize=px*(26.+34.*k)/max(-m.z,1.);gl_Position=projectionMatrix*m;}`,
      fragmentShader:
        'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.12,d));}',
    }),
  );
  o.frustumCulled = false;
  o.onBeforeRender = () => (o.material.uniforms.px.value = canvas.height / 620);
  island.add(o);
}

/* ---------- gulls over the shore, dark birds over the mountain ---------- */
{
  const tri = [],
    w = [],
    put = (a, b, c) => {
      tri.push(...a, ...b, ...c);
      w.push(abs(a[0]), abs(b[0]), abs(c[0]));
    },
    nose = [0, 0.02, 0.62],
    tail = [0, 0.02, -0.55],
    U = [0, 0.13, 0.05],
    D = [0, -0.1, 0.1];
  for (const s of [1, -1]) {
    const m = [0.1 * s, 0, 0.1];
    put(nose, U, m);
    put(U, tail, m);
    put(nose, m, D);
    put(D, m, tail);
    put([0.06 * s, 0.04, 0.26], [0.75 * s, 0.04, 0.2], [0.06 * s, 0.04, -0.14]);
    put([0.75 * s, 0.04, 0.2], [0.7 * s, 0.04, -0.1], [0.06 * s, 0.04, -0.14]);
    put([0.75 * s, 0.04, 0.2], [1.5 * s, 0.04, -0.22], [0.7 * s, 0.04, -0.1]);
    put([0, 0.02, -0.45], [0.17 * s, 0.02, -0.85], [0, 0.02, -0.8]);
  }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(tri, 3));
  g.setAttribute('wing', new T.Float32BufferAttribute(w, 1));
  const orb = [],
    fly = [];
  for (let i = 0; i < 15; i++) {
    const c = pickAt(
      [
        [-15, 108],
        [30, 112],
        [-60, 88],
        [8, 128],
      ],
      i,
    );
    orb.push(c[0], c[1], isleRnd(9, 30), isleRnd(9, 20));
    fly.push(isleRnd(0.16, 0.3) * (i % 3 ? 1 : -1), isleRnd(0, 6.28), isleRnd(0.8, 1.15), 0);
  }
  for (let i = 0; i < 10; i++) {
    orb.push(0, -74, isleRnd(17, 36), isleRnd(22, 46));
    fly.push(isleRnd(0.14, 0.26), isleRnd(0, 6.28), isleRnd(1.2, 1.9), 1);
  }
  function pickAt(a, i) {
    return a[i % a.length];
  }
  g.setAttribute('orb', new T.InstancedBufferAttribute(new Float32Array(orb), 4));
  g.setAttribute('fly', new T.InstancedBufferAttribute(new Float32Array(fly), 4));
  const o = new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      fog: true,
      uniforms: isleFogU(),
      vertexShader: `uniform float t;attribute vec4 orb,fly;attribute float wing;varying vec3 c;varying float fogDepth;
  void main(){float a=t*fly.x+fly.y,s=sign(fly.x),beat=sin(t*7.+fly.y*9.)*smoothstep(-.1,.6,sin(t*.45+fly.y*5.)),r=orb.z*(1.+.18*sin(a*2.3+fly.y));vec3 p=position*fly.z;
   p.y+=wing*(.12+beat*.55)*fly.z*(.6+wing*.4);float b=-s*.38;p.xy=mat2(cos(b),sin(b),-sin(b),cos(b))*p.xy;
   vec3 f=vec3(cos(a)*s,0.,-sin(a)*s),side=vec3(f.z,0.,-f.x);vec3 q=vec3(orb.x+sin(a)*r,orb.w+sin(t*.3+fly.y*3.)*1.6,orb.y+cos(a)*r)+side*p.x+vec3(0.,p.y,0.)+f*p.z;
   vec3 gull=mix(vec3(1.,.97,.93),vec3(.5,.54,.6),smoothstep(.9,1.4,wing));c=mix(gull*(.86+position.y),vec3(.16,.09,.2),fly.w);vec4 m=viewMatrix*vec4(q,1.);fogDepth=-m.z;gl_Position=projectionMatrix*m;}`,
      fragmentShader:
        'uniform vec3 fogColor;uniform float fogNear,fogFar;varying vec3 c;varying float fogDepth;void main(){gl_FragColor=vec4(mix(c,fogColor,smoothstep(fogNear,fogFar,fogDepth)*.75),1.);}',
    }),
  );
  o.frustumCulled = false;
  island.add(o);
}

/* ---------- per-frame: a handful of uniforms and two rotations ---------- */
skyTicks.push((t) => {
  if (!island.visible) return;
  isleHero.value.copy(sun.target.position);
  isleReach.value = run ? cam.position.distanceTo(sun.target.position) : 0;
  isleCrown.rotation.y = t * 0.035;
  isleShards.rotation.y = -t * 0.05;
  const c = isleShards.userData.core;
  c.rotation.y = t * 0.4;
  c.position.y = 40 + sin(t * 0.8) * 0.6;
  const k = 0.86 + sin(t * 1.1) * 0.14;
  for (const g of isleGlows) g[0].opacity = g[1] * k;
  isleMist.forEach((m, i) => {
    const u = (t * 0.22 + i / 3) % 1;
    m.position.y = 5.6 + u * 2.2;
    m.material.opacity = 0.42 * sin(u * PI);
  });
  isleRuneM.color.setRGB(0.88 * k, 0.36 * k, 0.82 * k);
});
