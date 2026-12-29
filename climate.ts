import { Vector3 as V } from "three";
import { Tower } from "./tower";
export type Field = {
  name: string;
  life: number;
  side: number;
  x: number;
  y: number;
  z: number;
  q: number;
};
export const sky = {
  fields: [] as Field[],
  wind: new V(),
  heat: 0,
  humidity: 0,
  charge: 0,
  pulse: 0,
};
export function clearSky() {
  sky.fields = [];
  sky.wind.setScalar(0);
  sky.heat = sky.charge = sky.humidity = sky.pulse = 0;
}
export function field(
  name: string,
  life: number,
  side: number,
  p: V,
  q: number,
) {
  sky.fields.push({ name, life, side, x: p.x, y: p.y, z: p.z, q });
  if (sky.fields.length > 18) sky.fields.shift();
}
export function wind(id: number, index: number, angle: number, q: number) {
  const d = index ? -1 : 1,
    force = [0, 1.5, 3, 2.3, 5][id] * q;
  field(
    ["", "Gust", "Gale", "Vortex", "Hurricane"][id],
    [0, 3, 10, 12, 25][id],
    -1,
    new V(Math.sin(angle) * d * force, 0, -Math.cos(angle) * d * force),
    q,
  );
}
export function affect(
  t: Tower,
  p: V,
  id: number,
  tier: number,
  q: number,
  master: number,
) {
  const side = t.z ? 1 : 0,
    all = t.blocks.filter((b) => !b.loose && b.row && b.row < 16);
  const rain = sky.fields.some((f) => f.name === "Rain" && f.side === side);
  let intensity = q,
    combo = "";
  if (id === 0 || id === 3) {
    sky.heat = Math.min(1, sky.heat + 0.15 * tier);
    intensity *= 1 + sky.heat * 0.12 - (rain ? 0.32 : 0);
    if (tier === 2)
      for (let j of [-2, 2]) t.hit(p.clone().add(new V(j, 0, 0)), 0, q * 0.58);
    if (tier === 3) {
      const burning = all.filter((b) => b.burn);
      for (const b of burning) {
        b.health -= 0.58 * q;
        if (b.health <= 0) t.release(b, new V(b.p.x, 4, side ? -6 : 6));
      }
      if (burning.length) combo = "Inferno · " + burning.length + " ignited";
    }
  }
  if (id === 9) {
    sky.humidity = Math.min(1, sky.humidity + 0.19 * tier);
    sky.heat *= 0.66;
    if (tier === 2) field("Rain", 14, side, p, q);
    if (tier === 3) field("Jet", 2.5, side, p, q);
    if (tier === 4) {
      field("Tsunami", 3.5, side, p, q);
      intensity *= 1.25;
    }
  }
  if (id === 4) {
    sky.heat = Math.max(-1, sky.heat - 0.14 * tier);
    if (tier === 1) t.hit(p, 8, q * 0.85);
    if (tier === 2) intensity *= 1.2;
    if (tier === 3) {
      const frozen = all.filter((b) => b.frost);
      for (const b of frozen) {
        b.health -= 0.85 * q;
        b.frost = 0;
        if (b.health <= 0) t.release(b, new V(b.p.x, 3, side ? -5 : 5));
      }
      combo = "Rupture · " + frozen.length + " frozen";
    }
    if (tier === 4) {
      field("Avalanche", 2.5, side, p, q);
      t.hit(p, 3, q * 0.69);
    }
  }
  if (id === 1) {
    sky.charge = Math.min(1, sky.charge + 0.18 * tier);
    intensity *= 1 + sky.charge * 0.1 + sky.humidity * 0.1;
    if (tier === 2)
      for (const b of all.filter((b) => b.wet).slice(0, 24)) {
        b.charge = 8;
        b.health -= 0.24 * q;
      }
    if (tier === 3) {
      const charged = all.filter((b) => b.charge);
      for (const b of charged) {
        b.health -= 0.54 * q;
        b.charge = 0;
        if (b.health <= 0) t.release(b, new V(1, 3, 2));
      }
      combo = "Overload · " + charged.length + " discharged";
    }
    if (tier === 4) field("Wrath", 3.1, side, p, q);
  }
  if (id === 2 && tier === 3) field("Tornado", 12, side, p, q);
  const r = t.hit(p, id, intensity, tier, master);
  return { affected: r.affected, combo: combo || r.combo };
}
export function advance(dt: number, towers: Tower[], strike: (p: V) => void) {
  sky.wind.setScalar(0);
  sky.heat *= Math.exp(-dt * 0.042);
  sky.charge *= Math.exp(-dt * 0.06);
  sky.humidity *= Math.exp(-dt * 0.045);
  sky.pulse -= dt;
  for (const f of sky.fields) {
    f.life -= dt;
    if (f.side < 0) {
      sky.wind.x += f.x;
      sky.wind.z += f.z;
      continue;
    }
    const t = towers[f.side],
      p = new V(f.x, f.y, f.z);
    if (sky.pulse > 0) continue;
    if (f.name === "Rain")
      for (const b of t.blocks) {
        if (b.loose || !b.row || b.row > 15 || b.kind === "core") continue;
        b.burn = 0;
        b.wet = 5;
        if (sky.heat < -0.2) b.frost = 7;
      }
    if (f.name === "Tornado") {
      t.hit(p, 2, f.q * 0.24);
      for (const b of t.blocks)
        if (b.loose && b.body.isValid() && b.p.distanceTo(p) < 6)
          b.body.applyImpulse({ x: 2, y: 3, z: -b.p.x }, true);
    }
    if (f.name === "Jet") t.hit(p, 8, 0.89 * f.q);
    if (f.name === "Tsunami")
      t.hit(p.set(0, -13 + f.life * 2, f.z), 9, 0.51 * f.q, 2);
    if (f.name === "Avalanche") t.hit(p.setY(f.y - f.life), 2, 0.52 * f.q);
    if (f.name === "Wrath") {
      p.y += Math.sin(f.life * 13) * 3;
      strike(p);
      t.hit(p, 1, 0.58 * f.q);
    }
  }
  sky.wind.clampLength(0, 7);
  for (const t of towers) {
    for (const b of t.blocks)
      if (b.loose && b.body.isValid() && sky.wind.lengthSq() > 0.1)
        b.body.applyImpulse(sky.wind.clone().multiplyScalar(dt * 0.66), true);
    if (sky.pulse <= 0 && sky.wind.length() > 3 && t.weak > 10)
      t.resolve(0.5 * sky.wind.length(), sky.wind.x);
  }
  if (sky.pulse <= 0) sky.pulse = 0.55;
  sky.fields = sky.fields.filter((f) => f.life > 0);
}
