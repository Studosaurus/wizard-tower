import R from "@dimforge/rapier3d-compat";
import { Vector3 as V, Quaternion, Euler } from "three";
import { c, spells } from "./config";
export class Stone {
  body!: R.RigidBody;
  links: Stone[] = [];
  burn = 0;
  wet = 0;
  charge = 0;
  bind = 0;
  get weight() {
    return this.kind === "core" ? 2 : this.size.x / 1.15;
  }
  frost = 0;
  health = 1;
  loose = false;
  age = 0;
  last = 0;
  constructor(
    public p: V,
    public size: V,
    public angle: number,
    public row: number,
    public kind: string,
  ) {}
}
export class Tower {
  world = new R.World({ x: 0, y: -16, z: 0 });
  blocks: Stone[] = [];
  roof!: Stone;
  fall = 0;
  cut = -1;
  weak = 0;
  active = 0;
  crash = 0;
  affinity = spells.map(() => 0);
  private wasBound = false;
  private heatTick = 0;
  defend(id: number, q: number) {
    let n = 0;
    for (const b of this.blocks) {
      if (b.loose || !b.row || b === this.roof) continue;
      if (id === 9) {
        if (b.burn || b.charge) n++;
        b.burn = b.charge = 0;
        b.wet = 6;
      }
      if (id === 0) {
        if (b.frost || b.wet) n++;
        b.frost = b.wet = b.bind = 0;
      }
      if (id === 4 && b.health < 0.999) {
        b.bind = 6 + q * 4;
        b.frost = b.bind;
        n++;
      }
      if (id === 1 && b.charge) {
        b.charge = 0;
        n++;
      }
      if (id === 2 && b.wet) {
        b.wet = 0;
        n++;
      }
    }
    return n;
  }
  constructor(public z: number) {
    const add = (
      x: number,
      y: number,
      d: number,
      w: number,
      h: number,
      b: number,
      a: number,
      r: number,
      k = "wall",
    ) => {
      const s = new Stone(new V(x, y, z + d), new V(w, h, b), a, r, k);
      s.body = this.world.createRigidBody(
        R.RigidBodyDesc.fixed()
          .setTranslation(x, y, z + d)
          .setRotation(new Quaternion().setFromEuler(new Euler(0, a, 0))),
      );
      this.world.createCollider(
        R.ColliderDesc.cuboid(w * 0.47, h * 0.49, b * 0.47).setMass(
          k === "roof" ? 12 : c.mass,
        ),
        s.body,
      );
      this.blocks.push(s);
      return s;
    };
    for (let r = 0; r < 16; r++) {
      const count = [0, 1, 7, 14, 15].includes(r)
        ? 14
        : [16, 12, 18, 12, 16][r % 5];
      for (let i = 0; i < count; i++) {
        const a = ((i + (r % 2) * 0.5) * 2 * Math.PI) / count;
        if ([4, 5, 10, 11].includes(r) && i % 4 === 0) continue;
        const trim = [0, 1, 7, 14, 15].includes(r);
        add(
          Math.sin(a) * 2.55,
          r - 15.8,
          Math.cos(a) * 2.55,
          16.1 / count,
          1,
          trim ? 1.18 : 0.87,
          a,
          r,
          trim ? "trim" : "wall",
        );
      }
      for (const x of [-0.67, 0.67])
        for (const d of [-0.67, 0.67])
          add(x, r - 15.8, d, 1.2, 1, 1.2, 0, r, "core");
    }
    this.roof = add(0, -0.16, 0, 4.6, 0.32, 4.6, 0, 16, "roof");
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7;
      add(Math.sin(a) * 3, 0.4, Math.cos(a) * 3, 0.77, 0.8, 0.66, a, 17, "cap");
    }
    for (const b of this.blocks)
      b.links = this.blocks.filter(
        (a) =>
          a.row === b.row - 1 && (b.row >= 16 || a.p.distanceTo(b.p) < 1.85),
      );
  }
  release(b: Stone, v: V) {
    if (b.loose || !b.row) return;
    b.loose = true;
    b.body.setBodyType(R.RigidBodyType.Dynamic, true);
    b.body.setLinvel(v, true);
    b.body.setAngvel(
      { x: v.z * 0.32, y: Math.random() - 0.5, z: -v.x * 0.32 },
      true,
    );
  }
  turn = 0;
  rotate(dt: number) {
    if (this.turn <= 0 || this.cut >= 0) return;
    const delta = Math.min(this.turn, dt * 2.45);
    this.turn -= delta;
    for (const b of this.blocks) {
      if (b === this.roof) continue;
      b.p.z -= this.z;
      b.p.applyAxisAngle(new V(0, 1, 0), delta);
      b.p.z += this.z;
      b.angle += delta;
      if (b.loose) continue;
      b.body.setTranslation(b.p, true);
      b.body.setRotation(
        new Quaternion().setFromEuler(new Euler(0, b.angle, 0)),
        true,
      );
    }
  }
  mend(count: number, focus?: V) {
    if (this.cut >= 0) return [];
    const targets = this.blocks.filter(
      (b) => b.row && (b.loose || b.health < 1 || b.frost > 0),
    );
    const rank = (b: Stone) =>
      (b.kind === "core" ? 4 : 0) + (b.loose ? 2 : 1 - b.health);
    const repaired = targets
      .sort(
        (a, b) =>
          rank(b) -
          rank(a) +
          (focus ? a.p.distanceTo(focus) - b.p.distanceTo(focus) : 0),
      )
      .slice(0, count);
    for (const b of repaired) {
      if (b.loose) {
        if (b.body.isValid()) this.world.removeRigidBody(b.body);
        b.body = this.world.createRigidBody(
          R.RigidBodyDesc.fixed()
            .setTranslation(b.p.x, b.p.y, b.p.z)
            .setRotation(
              new Quaternion().setFromEuler(new Euler(0, b.angle, 0)),
            ),
        );
        this.world.createCollider(
          R.ColliderDesc.cuboid(
            b.size.x * 0.47,
            b.size.y * 0.49,
            b.size.z * 0.47,
          ).setMass(c.mass),
          b.body,
        );
        b.age = b.last = 0;
        b.loose = false;
      }
      b.frost = b.wet = b.charge = b.burn = b.bind = 0;
      b.health = 1;
    }
    this.weak = this.blocks.filter((b) => b.health < 0.7 && !b.loose).length;
    return repaired;
  }
  hit(p: V, id: number, power: number, tier = 1, mastery = 0) {
    const source = this.blocks.filter(
      (b) => !b.loose && b.row && b.row < 16 && b.p.distanceTo(p) < 3.5,
    );
    const water = source.some((b) => b.wet),
      fire = source.some((b) => b.burn),
      ice = source.some((b) => b.frost);
    const combo =
      water && id === 1
        ? "Conduction"
        : water && id === 4
          ? "Deep freeze"
          : fire && id === 2
            ? "Firestorm"
            : ice && id === 2
              ? "Shatter"
              : ice && (id === 0 || id === 3)
                ? "Thermal shock"
                : fire && id === 9
                  ? "Steam burst"
                  : fire && id === 1
                    ? "Overheat"
                    : "";
    let affected = 0;
    const radius =
      spells[id].radius * (1 + 0.19 * (tier - 1)) +
      (water && (id === 4 || id === 1) ? 1.6 : 0);

    const s = spells[id],
      dir = this.z ? -1 : 1;
    const wall = this.blocks.some(
      (b) =>
        !b.loose && b.kind !== "core" && b.p.distanceTo(p) < 1.15 && b.row < 16,
    );
    for (const b of this.blocks) {
      if (!b.body.isValid() || !b.row || b === this.roof) continue;
      const d = new V().copy(b.body.translation()).sub(p);
      const core = b.kind === "core";
      const f =
        id === 1 && core
          ? 1 -
            (Math.abs(d.y) + Math.abs(d.x) * 0.46 + Math.abs(d.z) * 0.16) /
              (2.05 + tier * 0.55 + mastery * 0.22 + (water ? 1.3 : 0))
          : 1 - d.length() / radius;
      if (f <= 0 || (id === 2 && d.z * dir < -1)) continue;
      const v = d
        .normalize()
        .add(new V(0.13, id === 3 ? -0.8 : 0.28, dir * (id === 2 ? 1.6 : 0.68)))
        .multiplyScalar((s.force * f * power) / c.mass);
      if (b.loose) {
        b.body.applyImpulse(v, true);
        continue;
      }
      affected++;
      if (id === 9) {
        b.burn = 0;
        b.wet = 10 + tier * 2 + mastery;
        b.health -=
          (s.damage * power * (0.16 + 0.84 * f) * (tier === 2 ? 0.32 : 1)) /
          (core ? 3 : b.weight);
        if (b.health <= 0) this.release(b, v);
        continue;
      }
      if (id === 4) {
        b.frost = 6 + power * 6 + mastery;
        b.wet = b.burn = 0;
        continue;
      }
      let damage = s.damage * power * (0.2 + 0.8 * f);
      if (id === 0 || id === 3) {
        if (id === 0) damage *= 0.54;
        if (b.wet) {
          b.wet = 0;
          damage *= 0.5;
        } else b.burn = (5 + tier + mastery) * (1 - this.affinity[9] * 0.09);
        if (b.charge) damage *= 1.5;
      }
      if (id === 1) {
        damage *= core ? 0.59 : 0.09;
        if (b.burn) damage *= 1.35;
        if (water)
          damage *= 1.38 + 0.08 * (this.affinity[9] + this.affinity[1]);
        b.charge = 9;
      } else if (core && wall) damage *= 0.25;
      if (id === 2 && fire) {
        b.burn = 9;
        damage += 0.15;
      }
      if (b.frost)
        damage =
          damage * (2.4 + this.affinity[4] * 0.16) + (id === 2 ? 0.55 : 0);
      if (b.bind && !b.frost) damage *= 0.5;
      b.health -= damage / (core ? c.support : c.stone * b.weight);
      b.frost = b.bind = 0;
      if (b.health <= 0 || (id === 2 && b.health < 0.46 * f + 0.16))
        this.release(b, v);
    }
    this.resolve(id === 2 ? 1.6 * power : 0, p.x);
    return { combo, affected };
  }
  resolve(push = 0, x = 0) {
    if (this.cut >= 0) return;
    this.weak = 0;
    for (let r = 1; r <= 15; r++) {
      const row = this.blocks.filter((b) => b.row === r && !b.loose);
      let load = 0;
      for (const b of row) {
        if (!b.links.some((a) => !a.loose) && b.health * c.bond < 0.8)
          this.release(b, new V(0.4, -1, 0.1));
        if (!b.loose)
          load += b.weight * (b.bind ? 1.5 : 1) * Math.min(1, b.health * 1.85);
        if (b.health < 0.7 || b.loose) this.weak++;
      }
      if (load < c.threshold / c.bond + push) {
        this.cut = r;
        const v = new V(x * 0.42 + 0.55, 0, this.z ? -2 : 2);
        for (const b of this.blocks)
          if (b.row > r && !b.loose)
            this.release(b, v.clone().multiplyScalar((b.row - r) * 0.26));
        break;
      }
    }
  }
  step(dt: number) {
    this.rotate(dt);
    this.heatTick += dt;
    let dirty = false;
    for (const b of this.blocks) {
      if (b.loose) continue;
      b.wet = Math.max(0, b.wet - dt);
      b.frost = Math.max(0, b.frost - dt);
      b.charge = Math.max(0, b.charge - dt);
      b.bind = Math.max(0, b.bind - dt);
      if (b.burn > 0) {
        b.burn = Math.max(0, b.burn - dt);
        b.health -=
          (dt *
            (b.kind === "core" ? 0.016 : 0.068) *
            (1 - 0.09 * this.affinity[4])) /
          b.weight;
        if (b.health <= 0) this.release(b, new V(0, -1, 0.6));
        dirty = true;
      }
    }
    if (this.heatTick > 0.35) {
      if (dirty || this.wasBound) this.resolve();
      this.wasBound = this.blocks.some((b) => b.bind);
      this.heatTick = 0;
    }
    this.world.gravity.y = -c.gravity;
    this.world.timestep = dt;
    this.world.step();
    this.active = 0;
    this.crash = 0;
    if (this.cut >= 0 && !this.fall) {
      const b = this.roof.body;
      b.applyTorqueImpulse({ x: dt * 125, y: 0, z: dt * 45 }, true);
      b.applyImpulse({ x: dt * 48, y: 0, z: dt * (this.z ? -110 : 110) }, true);
    }
    for (const b of this.blocks)
      if (b.loose && b.body.isValid()) {
        b.age += dt;
        const speed = b.body.linvel().y;
        if (speed - b.last > 5 && b.last < -5) {
          this.crash = Math.max(this.crash, -b.last);
          const p = new V().copy(b.body.translation());
          for (const a of this.blocks)
            if (
              !a.loose &&
              a.row &&
              a !== this.roof &&
              a.p.distanceToSquared(p) < 2.8
            ) {
              a.health += Math.max(-0.12, b.last * 0.009);
              if (a.health < 0) this.release(a, new V(0.4, -2, 1));
            }
        }
        b.last = speed;
        if (
          b !== this.roof &&
          (b.age > 8 ||
            b.body.translation().y < -35 ||
            this.active >= c.maxBodies)
        )
          this.world.removeRigidBody(b.body);
        else this.active++;
      }
    if (this.crash) this.resolve();
    const roof = this.roof.body;
    if (
      this.fall ||
      roof.translation().y < -1.6 ||
      Math.abs(roof.rotation().w) < 0.94
    )
      this.fall += dt;
  }
}
