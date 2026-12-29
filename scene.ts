import { sky as climate } from "./climate";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Tower } from "./tower";
import { c, debug } from "./config";
export const V = T.Vector3,
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(52, 1, 0.08, 280),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
onresize = () => {
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.45));
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
};
window.dispatchEvent(new Event("resize"));
scene.fog = new T.FogExp2(0x9685ad, 0.014);
export const sun = new T.DirectionalLight(0xffcea4, 2.5),
  flash = new T.DirectionalLight(0xadcfff, 0);
sun.position.set(6, 5, -4);
flash.position.set(1, 5, 3);
scene.add(sun, flash, new T.HemisphereLight(0xb2caff, 0x715981, 1.38));
const sky = new T.Mesh(
  new T.SphereGeometry(210, 40, 24),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { time: { value: 0 }, storm: { value: 0 } },
    vertexShader:
      "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 v;uniform float time,storm;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.54);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
vec3 d=normalize(v);float h=d.y;
vec2 p=d.xz/(abs(h+.09)+.16)*2.+time*.014;
float n=0.,a=.56;
for(int i=0;i<6;i++){n+=a*noise(p);p=mat2(1.7,1.1,-1.1,1.7)*p;a*=.51;}
float m=distance(d,normalize(vec3(.285,.097,-1)));
vec3 col=mix(vec3(.97,.56,.41),vec3(.054,.064,.18),smoothstep(-.09,.35,h));
col+=vec3(.43,.28,.15)*exp(-5.*m);
col+=vec3(.65,.7,.6)*(1.-smoothstep(.061,.063,m));
col=mix(col,vec3(.088,.085,.19)+.18*n,smoothstep(.39,.69,n)*smoothstep(-.08,.15,h)*.94);
col=mix(vec3(.45,.4,.59),col,smoothstep(-.36,-.035,h));
gl_FragColor=vec4(col*(1.-storm*.48),1.);}`,
  }),
);
scene.add(sky);
let seed = 703;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const texture = document.createElement("canvas");
texture.width = texture.height = 128;
const ctx = texture.getContext("2d")!,
  grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
for (const [i, a] of [1, 0.5, 0.19, 0.08, 0.025, 0].entries())
  grad.addColorStop(i / 5, "rgba(255,255,255," + a + ")");
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 128, 128);
export const halo = new T.CanvasTexture(texture);
export function glow(parent: T.Object3D, color: number, size: number) {
  const o = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  o.scale.setScalar(size);
  parent.add(o);
  return o;
}
export function mesh(
  parent: T.Object3D,
  g: T.BufferGeometry,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  lit = true,
) {
  const m = new T.Mesh(
    g,
    lit
      ? new T.MeshStandardMaterial({ color, flatShading: true })
      : new T.MeshBasicMaterial({ color }),
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const peaks: T.BufferGeometry[] = [];
function peak(x: number, y: number, z: number, w: number, h: number) {
  const g = new T.CylinderGeometry(0.015, 1, 1, 16, 13, true).toNonIndexed(),
    p = g.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    let a = p.getX(i),
      b = p.getY(i),
      d = p.getZ(i),
      k =
        1 +
        0.35 * Math.sin(a * 39 + d * 17 + b * 8) +
        0.13 * Math.cos(d * 35 + b * 23);
    p.setXYZ(
      i,
      x + w * (a * k + b * 0.26),
      y + h * (b - 0.5 + 0.095 * Math.sin(a * 53 + d * 13)),
      z + w * d * k,
    );
    colors.push(
      ...new T.Color(
        b > 0.31 + 0.11 * Math.cos(32 * a) && y > 5 ? 0x9796ae : 0x29273e,
      )
        .multiplyScalar(0.68 + b * 0.55)
        .toArray(),
    );
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  peaks.push(g);
}
for (let i = 0; i < 125; i++) {
  const a = i * 2.4,
    r = 38 + rand() * 79;
  peak(
    Math.sin(a) * r,
    rand() * 19 - 10 - 7 * Math.max(0, 1 - Math.abs(Math.sin(a)) * 4),
    -16 + Math.cos(a) * r,
    10 + rand() * 23,
    58,
  );
}
for (const z of [0, -29]) {
  peak(0, -15, z, 12, 44);
  for (let i = 0; i < 12; i++)
    peak(
      Math.sin(i * 2.4) * 5,
      -17 - rand() * 6,
      z + Math.cos(i * 2.4) * 5,
      6,
      32,
    );
}
scene.add(
  new T.Mesh(
    mergeGeometries(peaks),
    new T.MeshStandardMaterial({ flatShading: true, vertexColors: true }),
  ),
);
const mist = Array.from({ length: 56 }, () => {
  let a = glow(scene, 0xc8b2ff, 1);
  a.scale.set(57, 9, 1);
  a.position.set(rand() * 120 - 60, -8 - rand() * 22, -18 - rand() * 48);
  a.material.opacity = 0.24;
  return a;
});
const dust = new T.Points(
  new T.BufferGeometry().setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 2400 }, () => rand() * 48 - 24),
      3,
    ),
  ),
  new T.PointsMaterial({
    color: 0xffdc97,
    size: 0.042,
    transparent: true,
    opacity: 0.72,
  }),
);
scene.add(dust);
const precipitation = new T.LineSegments(
  new T.BufferGeometry(),
  new T.LineBasicMaterial({
    color: 0x9ee7ff,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  }),
);
const drops = new T.BufferAttribute(new Float32Array(12000), 3);
precipitation.geometry.setAttribute("position", drops);
precipitation.frustumCulled = false;
scene.add(precipitation);
const waves = [0, -29].map((z) => {
  const wave = new T.Mesh(
    new T.PlaneGeometry(16, 8, 32, 10),
    new T.MeshStandardMaterial({
      color: 0x238abc,
      emissive: 0x063465,
      transparent: true,
      opacity: 0.75,
      side: T.DoubleSide,
      flatShading: true,
    }),
  );
  scene.add(wave);
  wave.position.z = z;
  return wave;
});
export function weather(t: number, storm: number) {
  let k = 0;
  const wind = climate.wind;
  const snow = climate.heat < -0.2;
  waves.forEach((w) => (w.visible = false));
  function line(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
  ) {
    if (k >= drops.count) return;
    drops.setXYZ(k++, x, y, z);
    drops.setXYZ(k++, x + dx, y + dy, z + dz);
  }
  for (const f of climate.fields) {
    const z = f.side === 1 ? -29 : 0;
    if (f.name === "Rain" || f.name === "Avalanche") {
      for (let j = 0; j < 530; j++) {
        const y = 12 - ((t * (snow ? 4 : 17) + j * 7.81) % 31),
          x = Math.sin(j * 1.236) * 5 - y * 0.055 * wind.x;
        line(
          x,
          y,
          z + Math.cos(j * 5) * 5,
          wind.x * 0.035,
          snow ? -0.11 : -0.7,
          wind.z * 0.035,
        );
      }
    }
    if (f.name === "Tornado" || f.name === "Hurricane") {
      const r = f.side === -1 ? 15 : 4;
      for (let j = 0; j < 420; j++) {
        const a = j * 1.1 + t * 7,
          y = ((j * 0.107) % 23) - 15,
          d = r * (0.9 + y * 0.038);
        line(
          Math.sin(a) * d,
          y,
          f.z + Math.cos(a) * d,
          Math.cos(a) * 0.71,
          0.14,
          -Math.sin(a) * 0.71,
        );
      }
    }
    if (f.name === "Jet")
      for (let j = 0; j < 50; j++) {
        const h = j / 50,
          x = h * f.x + Math.sin(t * 22 + j) * 0.16;
        line(
          x,
          2 + (f.y - 2) * h,
          (f.side ? 0 : -29) * (1 - h) + f.z * h,
          0,
          (f.y - 2) / 50,
          f.side ? -0.9 : 0.9,
        );
      }
    if (f.name === "Tsunami") {
      const w = waves[f.side];
      w.visible = true;
      w.position.set(
        0,
        -10 + Math.sin(f.life) * 2,
        z + (f.side ? 1 : -1) * (f.life * 2 - 2),
      );
      const p = w.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const h = 4 - Math.floor(i / 33) * 0.8;
        p.setY(i, h + Math.sin(t * 5 + p.getX(i)) * 0.65);
        p.setZ(i, Math.sin(i * 0.23 + t * 4) * 0.4 + h * h * 0.06);
      }
      p.needsUpdate = true;
    }
  }
  if (wind.length() > 0.1)
    for (let j = 0; j < 105; j++) {
      const u = ((j * 0.69 + t * 0.45) % 3) - 1.5;
      line(
        Math.sin(j * 7) * 12 + u * wind.x,
        Math.sin(j * 23) * 9 - 2,
        -15 + Math.cos(j) * 15 + u * wind.z,
        wind.x * 0.34,
        0,
        wind.z * 0.34,
      );
    }
  drops.needsUpdate = true;
  precipitation.geometry.setDrawRange(0, k);
  precipitation.material.color.set(snow ? 0xffffff : 0x93dafa);
  storm = Math.min(
    1,
    storm +
      climate.humidity * 0.45 +
      climate.charge * 0.35 +
      wind.length() * 0.07,
  );
  sun.color.set(climate.heat > 0.25 ? 0xff9250 : snow ? 0x90cdff : 0xffcea4);

  sky.position.copy(cam.position);
  sky.material.uniforms.time.value = t;
  sky.material.uniforms.storm.value = storm;
  sun.intensity = c.light * (2.5 - storm * 1.7);
  dust.rotation.y = t * 0.038;
  dust.position.y = Math.sin(t) * 0.6;
  for (const a of mist) {
    a.position.x += 0.012 + climate.wind.x * 0.026;
    if (a.position.x < -65) a.position.x = 65;
    if (a.position.x > 65) a.position.x = -65;
  }
}
const brick = new RoundedBoxGeometry(1, 1, 1, 1, 0.045),
  mat = new T.MeshStandardMaterial({ flatShading: true });
const tmp = new T.Object3D();
export class Fort {
  stones = new T.InstancedMesh(brick, mat, 330);
  group = new T.Group();
  links = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0x41ffad }),
  );
  wire = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xffdd51 }),
  );
  colors: T.Color[];
  details: { o: T.Group; i: number }[] = [];
  constructor(public sim: Tower) {
    scene.add(this.group);
    this.group.add(this.stones, this.links, this.wire);
    this.stones.count = sim.blocks.length;
    this.stones.frustumCulled = false;
    this.colors = sim.blocks.map((b) =>
      new T.Color(
        b.kind === "core" ? 0x596778 : b.kind === "wall" ? 0x777585 : 0xaaa2a1,
      ).multiplyScalar(0.64 + 0.42 * rand()),
    );
    const roof = new T.Group();
    this.group.add(roof);
    this.details.push({ o: roof, i: sim.blocks.indexOf(sim.roof) });
    mesh(roof, new T.CylinderGeometry(3.39, 3.21, 0.31, 28), 0x73717f);
    for (const radius of [1.93, 2.04, 2.76, 3.14]) {
      const ring = mesh(
        roof,
        new T.RingGeometry(radius, radius + 0.024, 56),
        0xcca365,
        0,
        0.166,
        0,
      );
      ring.rotation.x = -Math.PI / 2;
    }
    for (let i = 0; i < 28; i++) {
      const a = (i * Math.PI) / 14;
      const rune = mesh(
        roof,
        new T.OctahedronGeometry(0.06),
        0xcba168,
        2.39 * Math.sin(a),
        0.17,
        2.39 * Math.cos(a),
      );
      rune.scale.set(1, 0.18, 3);
      rune.rotation.y = a;
    }
    sim.blocks.forEach((b, i) => {
      if (!["cap", "trim"].includes(b.kind)) return;
      const o = new T.Group();
      this.group.add(o);
      this.details.push({ o, i });
      if (b.kind === "cap") {
        mesh(o, new T.BoxGeometry(0.88, 0.125, 0.77), 0xaaa4a0, 0, 0.38);
        mesh(o, new T.BoxGeometry(0.82, 0.045, 0.72), 0x534859, 0, 0.265);
      } else if (b.row === 7 || b.row === 14 || b.row === 1) {
        mesh(o, new T.BoxGeometry(1.38, 0.13, 1.36), 0xbfb2a2, 0, 0.4);
        mesh(o, new T.BoxGeometry(1.32, 0.07, 1.26), 0x4b3a44, 0, 0.245);
        if (b.row === 14 && i % 3 === 0) {
          const flag = mesh(
            o,
            new T.BoxGeometry(0.71, 2.91, 0.04),
            sim.z ? 0x892537 : 0x313671,
            0,
            -1.29,
            0.619,
          );
          mesh(
            flag,
            new T.OctahedronGeometry(0.175),
            0xf8bf65,
            0,
            -0.5,
            0.03,
          ).scale.set(1, 2.9, 0.15);
          mesh(
            flag,
            new T.BoxGeometry(0.72, 0.069, 0.055),
            0xe0ab51,
            0,
            -1.31,
            0,
          );
        }
      }
    });
    const pos = [];
    for (const b of sim.blocks)
      for (const a of b.links) pos.push(...b.p.toArray(), ...a.p.toArray());
    this.links.geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(pos, 3),
    );
    this.update();
  }
  update() {
    for (const { o, i } of this.details) {
      const b = this.sim.blocks[i];
      o.visible = b.body.isValid();
      if (o.visible) {
        o.position.copy(b.body.translation());
        o.quaternion.copy(b.body.rotation());
      }
    }
    this.links.visible = debug.links;
    this.wire.visible = debug.colliders;
    if (debug.colliders)
      this.wire.geometry.setAttribute(
        "position",
        new T.BufferAttribute(this.sim.world.debugRender().vertices, 3),
      );
    this.sim.blocks.forEach((b, i) => {
      if (!b.body.isValid()) tmp.scale.setScalar(0);
      else {
        tmp.position.copy(b.body.translation());
        tmp.quaternion.copy(b.body.rotation());
        tmp.scale.copy(b.size);
      }
      tmp.updateMatrix();
      this.stones.setMatrixAt(i, tmp.matrix);
      this.stones.setColorAt(
        i,
        b.burn
          ? new T.Color(0xff4918).multiplyScalar(1.45)
          : b.charge
            ? new T.Color(0xbca2ff).multiplyScalar(1.7)
            : b.wet
              ? new T.Color(0x2574ae)
              : b.frost > 0
                ? new T.Color(0x58e6ff).multiplyScalar(2.5)
                : debug.damage && b.health < 1
                  ? new T.Color("red")
                  : this.colors[i]
                      .clone()
                      .multiplyScalar(0.19 + 0.81 * Math.max(0, b.health)),
      );
    });
    this.stones.instanceMatrix.needsUpdate = true;
    this.stones.instanceColor!.needsUpdate = true;
  }
  dispose() {
    scene.remove(this.group);
    for (const { o } of this.details)
      o.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
    this.stones.dispose();
    this.links.geometry.dispose();
    this.wire.geometry.dispose();
    this.sim.world.free();
  }
}
export function wizard(z: number) {
  const root = new T.Group(),
    body = new T.Group(),
    enemy = z !== 0;
  scene.add(root);
  root.add(body);
  root.position.z = z;
  root.rotation.y = enemy ? Math.PI : 0;
  const cloth = enemy ? 0x9d253c : 0x31367c,
    shadow = enemy ? 0x521830 : 0x191937,
    gold = 0xe5ad51;
  const cyl = (
    p: T.Object3D,
    a: number,
    b: number,
    h: number,
    col: number,
    y: number,
    x = 0,
    d = 0,
  ) => mesh(p, new T.CylinderGeometry(a, b, h, 12), col, x, y, d);
  const robe = cyl(body, 0.28, 0.61, 1.65, cloth, 0.84);
  cyl(robe, 0.604, 0.62, 0.054, gold, -0.78);
  cyl(body, 0.457, 0.47, 0.103, gold, 1.04);
  for (let i = -1; i <= 1; i++) {
    const band = mesh(
      robe,
      new T.BoxGeometry(0.026, 1.5, 0.022),
      gold,
      0.21 * i,
      -0.03,
      0.449 - 0.05 * Math.abs(i),
    );
    band.rotation.x = -0.213;
    band.rotation.z = 0.082 * i;
  }
  for (let i = 0; i < 4; i++)
    mesh(
      robe,
      new T.OctahedronGeometry(0.059),
      gold,
      0,
      -0.59 + i * 0.17,
      0.58 - i * 0.035,
    ).scale.y = 1.57;
  cyl(body, 0.4, 0.43, 0.15, shadow, 1.15);
  cyl(body, 0.26, 0.61, 0.45, shadow, 1.62);
  cyl(body, 0.34, 0.45, 0.14, cloth, 1.78);
  cyl(body, 0.57, 0.61, 0.045, gold, 1.42);
  cyl(body, 0.23, 0.24, 0.46, 0xba826d, 1.98);
  const beard = cyl(body, 0.236, 0.018, 1.16, 0xeee1cb, 1.36, 0, -0.33);
  beard.rotation.x = 0.22;
  for (let i = -2; i <= 2; i++)
    cyl(
      body,
      0.093,
      0.014,
      1.04,
      0xdad4d3,
      1.69,
      i * 0.089,
      0.251 - Math.abs(i) * 0.035,
    );
  for (const x of [-0.14, 0, 0.14]) {
    const lock = cyl(body, 0.078, 0.011, 0.73, 0xcac0b3, 1.64, x, 0.35);
    lock.rotation.x = -0.41;
  }
  const hat = cyl(body, 0.73, 0.78, 0.084, shadow, 2.16);
  hat.rotation.z = -0.105;
  cyl(hat, 0.793, 0.79, 0.022, gold, -0.034);
  const crown = new T.CylinderGeometry(0.013, 0.486, 1.29, 12, 8),
    p = crown.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getY(i) / 1.29 + 0.5;
    p.setX(i, p.getX(i) - 0.64 * u ** 4 + 0.09 * u);
    p.setY(i, p.getY(i) - 0.29 * u ** 9);
  }
  mesh(hat, crown, cloth, 0, 0.66);
  cyl(hat, 0.443, 0.484, 0.112, gold, 0.11);
  for (let i = 0; i < 8; i++) {
    let a = (i * Math.PI) / 4;
    mesh(
      hat,
      new T.OctahedronGeometry(0.065),
      gold,
      0.36 * Math.sin(a),
      0.41,
      0.36 * Math.cos(a),
    ).scale.y = 1.8;
  }
  const arms = [-1, 1].map((i) => {
    let a = new T.Group();
    body.add(a);
    a.position.set(0.31 * i, 1.64, 0);
    cyl(a, 0.155, 0.29, 0.76, cloth, -0.34);
    cyl(a, 0.28, 0.3, 0.078, gold, -0.69);
    a.rotation.z = i * 0.51;
    return a;
  });
  const staff = new T.Group();
  body.add(staff);
  staff.position.set(0.8, 1.14, -0.3);
  cyl(staff, 0.056, 0.038, 2.48, 0x66361e, 0.1);
  for (const y of [0.1, 1.08, 1.21]) cyl(staff, 0.08, 0.08, 0.095, gold, y);
  for (let i of [-1, 1])
    cyl(staff, 0.018, 0.072, 0.48, gold, 1.4, 0.12 * i).rotation.z = -i * 0.51;
  const gem = mesh(
    staff,
    new T.OctahedronGeometry(0.17),
    enemy ? 0xff491f : 0x62eaff,
    0,
    1.6,
    0,
    false,
  );
  gem.scale.y = 1.76;
  const aura = glow(gem, gem.material.color.getHex(), 1.55),
    light = new T.PointLight(0x71caff, 3, 9);
  gem.add(light);
  const runes = new T.Group();
  root.add(runes);
  runes.position.y = 0.06;
  for (const r of [1.42, 1.96])
    mesh(
      runes,
      new T.RingGeometry(r, r + 0.024, 64),
      gold,
      0,
      0,
      0,
      false,
    ).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 16; i++)
    mesh(
      runes,
      new T.OctahedronGeometry(0.083),
      gold,
      1.68 * Math.sin(i * 0.393),
      0,
      1.68 * Math.cos(i * 0.393),
      false,
    ).scale.z = 2;
  const fabrics: { mat: T.MeshStandardMaterial; base: number }[] = [];
  body.traverse((m) => {
    if (m instanceof T.Mesh && m.material instanceof T.MeshStandardMaterial) {
      const base = m.material.color.getHex();
      if ([cloth, shadow, gold].includes(base))
        fabrics.push({ mat: m.material, base });
    }
  });
  const ornaments = Array.from({ length: 12 }, (_, i) =>
    mesh(body, new T.OctahedronGeometry(0.066), gold, 0, 0, 0, false),
  );
  const haloBand = mesh(
    body,
    new T.TorusGeometry(0.69, 0.021, 6, 42),
    gold,
    0,
    2.0,
    0.43,
    false,
  );
  const crest = mesh(
    root,
    new T.TorusGeometry(3.18, 0.047, 5, 56),
    gold,
    0,
    0.04,
    0,
    false,
  );
  crest.rotation.x = Math.PI / 2;
  const sigils = Array.from({ length: 14 }, (_, i) => {
    const a = (i * Math.PI) / 7;
    const o = mesh(
      root,
      new T.OctahedronGeometry(0.132),
      0xffffff,
      3.16 * Math.sin(a),
      -1.04,
      3.16 * Math.cos(a),
      false,
    );
    o.rotation.y = a;
    return o;
  });
  let jewel = 0xece5dc;
  return {
    root,
    gem,
    attune(
      id: number,
      level: number,
      color: number,
      secondary: number,
      t: number,
    ) {
      const dye = new T.Color(color),
        depth = level / 4;
      jewel = level ? color : 0xece5dc;
      for (const { mat, base } of fabrics) {
        if (base === gold) {
          mat.color.set(0xa38b62).lerp(new T.Color(secondary || color), depth);
          mat.emissive.copy(dye).multiplyScalar(depth * 0.72);
        } else
          mat.color
            .set(base === cloth ? (enemy ? 0x826e64 : 0x575463) : 0x272636)
            .lerp(
              dye.clone().multiplyScalar(base === cloth ? 0.56 : 0.12),
              depth,
            );
      }
      haloBand.visible = level >= 3;
      haloBand.material.color.set(color);
      haloBand.rotation.x = id === 7 ? 0 : 1.15;
      haloBand.position.y = id === 7 ? 2.05 : 3.25;
      sigils.forEach((m, i) => {
        m.visible = level >= 2 && !root.userData.fallen;
        m.material.color.set(i % 2 && secondary ? secondary : color);
        m.scale.y = level * (id === 4 ? 2.6 : 1.1) + Math.sin(t * 2 + i) * 0.4;
        m.rotation.z = id === 2 ? 0.8 : id === 1 ? Math.sin(i * 2) * 0.5 : 0;
      });
      crest.visible = level >= 2;
      crest.material.color.set(color);
      ornaments.forEach((m, i) => {
        m.visible = i < level * 3;
        if (!m.visible) return;
        const a = i * 2.4 + t * (id === 2 ? 3 : 1);
        m.material.color.set(i % 3 === 2 && secondary ? secondary : color);
        const radius = id === 4 ? 0.48 : id === 0 ? 0.61 : 0.84;
        m.position.set(
          radius * Math.cos(a),
          id === 0
            ? 0.14 + 0.13 * Math.sin(4 * a)
            : id === 4
              ? 1.68
              : 1.6 + Math.sin(a * 1.5),
          radius * Math.sin(a),
        );
        m.scale.set(1, id === 4 ? 3.8 : id === 9 ? 1.3 : id === 1 ? 4 : 2, 1);
        m.rotation.z = id === 2 ? 1.4 : id === 1 ? Math.sin(a * 9) : 0;
      });
    },
    animate(t: number, q: number, col: number, kick: number, sim: Tower) {
      root.userData.fallen = sim.cut >= 0;
      const roof = sim.roof.body,
        fall = sim.fall;
      root.position.copy(roof.translation());
      root.position.y += 0.16 - 5 * fall * fall;
      root.position.x += fall * 3;
      root.quaternion.copy(roof.rotation());
      root.rotateY(enemy ? Math.PI : 0);
      root.rotateZ(fall * 2);
      body.position.y = 0.03 * Math.sin(t * 2) + q ** 3 * 0.51;
      body.rotation.z = 0.022 * Math.sin(t * 2) + kick * 0.23;
      robe.rotation.x =
        climate.wind.z * 0.045 + 0.04 + (0.04 + q * 0.12) * Math.sin(t * 5);
      beard.rotation.z =
        climate.wind.x * 0.11 + 0.13 * Math.sin(t * 4) + q * 0.45;
      arms.forEach((a, i) => {
        a.rotation.x = 0.36 + q * (i ? 1.9 : 1.1) - kick;
        a.rotation.z = (i ? 1 : -1) * (0.62 + q * 0.81);
      });
      staff.position.y = 1.14 + q * 0.82;
      staff.rotation.x = -0.11 - kick * 0.92 + 0.16 * q;
      runes.visible = q > 0;
      runes.rotation.y = t * q;
      gem.material.color.set(q ? col : jewel);
      light.color.copy(gem.material.color);
      light.intensity = 3 + q * 30;
      aura.material.color.copy(light.color);
      aura.scale.setScalar((1.45 + q * 2.3) * c.bloom);
    },
  };
}
