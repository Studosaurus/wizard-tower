import * as T from "three";
import { scene, glow, V, mesh, flash } from "./scene";
import { spells, c } from "./config";
import { sound } from "./audio";
const rand = Math.random;
const pool = Array.from({ length: 380 }, () => {
  const m = glow(scene, 0xffffff, 1);
  m.visible = false;
  return { m, v: new V(), life: 0, max: 0, size: 1, gravity: 0 };
});
let cursor = 0;
export function spark(
  p: T.Vector3,
  v: T.Vector3,
  col: number,
  len: number,
  size: number,
  g = 0,
) {
  const a = pool[cursor++ % pool.length];
  a.m.visible = true;
  a.m.position.copy(p);
  a.m.material.color.set(col);
  a.v.copy(v);
  a.life = a.max = len;
  a.size = size;
  a.gravity = g;
}
const lines: { m: T.Line; life: number }[] = [];
export function bolt(p: T.Vector3, h = 23) {
  let a = p.clone(),
    pts = [p];
  for (let i = 1; i <= 16; i++) {
    a = a
      .clone()
      .add(new V((rand() - 0.5) * h * 0.14, h / 16, (rand() - 0.5) * h * 0.09));
    if (h > 10 && i % 5 === 0) bolt(a, 5);
    pts.push(a);
    spark(a, new V(), 0x688fff, 0.35, 3);
  }
  const m = new T.Line(
    new T.BufferGeometry().setFromPoints(pts),
    new T.LineBasicMaterial({ color: 0xffffff }),
  );
  scene.add(m);
  lines.push({ m, life: 0.24 });
  flash.intensity = 5;
}
export function orb() {
  const group = new T.Group();
  const ball = mesh(
    group,
    new T.DodecahedronGeometry(1, 1),
    0xffefb7,
    0,
    0,
    0,
    false,
  );
  const shine = glow(group, 0xff621d, 7);
  const light = new T.PointLight(0xff6711, 14, 10);
  group.add(light);
  const chunks = Array.from({ length: 13 }, (_, i) => {
    const m = mesh(group, new T.DodecahedronGeometry(0.54), 0x3a1d24);
    m.position.setFromSphericalCoords(
      0.78,
      Math.acos(1 - ((i + 0.5) * 2) / 13),
      i * 2.4,
    );
    return m;
  });
  scene.add(group);
  group.visible = false;
  return {
    group,
    show(p: T.Vector3, id: number, r: number, t: number) {
      group.visible = true;
      group.position.copy(p);
      group.scale.setScalar(r);
      group.rotation.set(t, t * 1.7, t * 0.5);
      chunks.forEach((m) => (m.visible = id === 3));
      shine.material.color.set(spells[id].color);
      shine.scale.setScalar(7 * c.bloom);
      light.color.copy(shine.material.color);
      light.intensity = 30 * r;
      ball.material.color.set(id === 3 ? 0xff5412 : 0xfff6dc);
    },
  };
}
export function burst(p: T.Vector3, id: number, q: number) {
  const col = spells[id].color;
  if (id === 1) bolt(p);
  for (let i = 0; i < (id === 3 ? 144 : 68) * c.particles; i++) {
    const v = new V().randomDirection().multiplyScalar((3 + rand() * 13) * q);
    spark(
      p,
      v,
      i % 3 ? col : 0xfff4ac,
      0.28 + rand() * 0.84,
      0.45 + rand() * 1.6,
      12,
    );
  }
  if (id === 0 || id === 3)
    for (let i = 0; i < 25; i++)
      spark(
        p.clone().add(new V().randomDirection()),
        new V(0, rand(), 0),
        col,
        1 + rand() * 2,
        1.4,
      );
  spark(p, new V(), col, 0.44, 10 * q);
  sound(id === 1 ? 14000 : 3400, 90, 1.4, 1, true);
  sound(109, 24, 1.7, 0.9);
  if (id === 3) sound(64, 21, 3, 1, true);
}
export function tickFX(dt: number) {
  flash.intensity *= Math.exp(-dt * 10);
  for (const a of pool)
    if (a.m.visible) {
      a.life -= dt;
      a.v.y -= a.gravity * dt;
      a.m.position.addScaledVector(a.v, dt);
      a.m.visible = a.life > 0;
      a.m.scale.setScalar((a.size * a.life) / a.max);
    }
  for (let i = lines.length - 1; i >= 0; i--)
    if ((lines[i].life -= dt) <= 0) {
      const m = lines.splice(i, 1)[0].m;
      scene.remove(m);
      m.geometry.dispose();
      (m.material as T.Material).dispose();
    }
}
