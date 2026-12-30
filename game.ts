import { sky, field, clearSky, wind, advance, affect } from "./climate";
import { link, hooks, send } from "./peer";
import {
  rules,
  collection,
  schools,
  verses,
  remember,
  rituals,
} from "./config";
import { speech } from "./speech";
import * as T from "three";
import { Tower } from "./tower";
import { c, debug, spells, clamp, forms, book, verse } from "./config";
import { V, Fort, cam, wizard, weather, scene, renderer } from "./scene";
import { Chant, sound, listen, live, updateAudio } from "./audio";
import { spark, burst, bolt, orb, tickFX } from "./effects";
const rand = Math.random,
  ray = new T.Raycaster();
const actor = () => ({
  chosen: 1,
  energy: spells.map(() => 0),
  favorite: spells.map(() => 1),
  ritual: -1,
  uses: 0,
  combos: 0,
  tier: 0,
  goal: 1,
  quality: 0,
  quiet: 0,
  nextBeat: 0,
  slow: 0,
  wet: 0,
  burning: 0,
  resist: 0,
  mirror: 0,
  regen: 0,
  dispel: 0,
  xp: spells.map(() => 0),
  style: book[Math.floor(rand() * 5)],
  id: 0,
  cd: spells.map(() => 0),
  stun: 0,
  q: 0,
  kick: 0,
  chant: null as Chant | null,
  ready: false,
});
export const me = actor(),
  ai = actor(),
  forts = [new Fort(new Tower(0)), new Fort(new Tower(-29))];
const wizards = [wizard(0), wizard(-29)],
  balls = [orb(), orb()],
  meteor = orb();
const shots: {
  ball: ReturnType<typeof orb>;
  p: T.Vector3;
  to: T.Vector3;
  id: number;
  index: number;
  q: number;
  hit: boolean;
  direct: boolean;
  tier: number;
  delay: number;
  canParry: boolean;
  reflected?: boolean;
  drift?: number;
  angle?: number;
}[] = [];
const mirrors = [0, -29].map((z, i) => {
  const group = new T.Group();
  scene.add(group);
  group.position.set(0, 1.25, z + (i ? 3 : -3));
  const mat = new T.MeshBasicMaterial({
    color: 0xffe5a3,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  for (const radius of [2.8, 3.13, 3.3])
    group.add(new T.Mesh(new T.RingGeometry(radius, radius + 0.045, 64), mat));
  for (let j = 0; j < 3; j++) {
    const m = new T.Mesh(new T.RingGeometry(2.74, 2.79, 3), mat);
    m.rotation.z = j * 0.7;
    group.add(m);
  }
  group.add(
    new T.Mesh(
      new T.CircleGeometry(3.3, 56),
      new T.MeshBasicMaterial({
        color: 0xbdefff,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.17,
        depthWrite: false,
      }),
    ),
  );
  return group;
});
const spare: ReturnType<typeof orb>[] = [];
export const game = {
  angle: 0,
  expanded: false,
  openUntil: 0,
  move: new V(),
  zoom: 0,
  orbit: 0,
  parry: 0,
  impact: "",
  mirror: 0,
  mark: null as T.Vector3 | null,
  notice: "",
  noticeTime: 0,
  auto: false,
  channel: false,
  playing: false,
  home: true,
  training: false,
  key: false,
  x: 0,
  y: 0,
  ward: 0,
  shield: 0,
  wait: 7,
  intensity: 0,
  result: "",
  t: 0,
};
let rumble = 0;
let shake = 0,
  storm = 0,
  clock = 0,
  thunder = 7,
  previous = new V(0, -7, 2.7);
export function resetTower(i: number) {
  forts[i].dispose();
  forts[i] = new Fort(new Tower(i ? -29 : 0));
}
export function reset() {
  clearSky();
  resetNetwork();
  game.angle = 0;
  game.expanded = false;
  accumulator = 0;
  rivalOffset = 0;
  game.parry = 0;
  game.impact = "";
  keys.clear();
  game.move.setScalar(0);
  game.zoom = game.orbit = game.mirror = game.noticeTime = 0;
  game.mark = null;
  game.auto = game.channel = false;
  previous.set(0, -7, 2.7);
  speech.command = -1;
  resetTower(0);
  resetTower(1);
  Object.assign(me, actor());
  Object.assign(ai, actor());
  me.id = slots()[0];
  Object.assign(game, {
    result: "",
    ward: 0,
    shield: 0,
    wait: 7,
    x: 0,
    y: 0,
    key: false,
    t: 0,
  });
  for (const s of shots.splice(0)) {
    s.ball.group.visible = false;
    spare.push(s.ball);
  }
  shake = storm = 0;
  tickFX(10);
}
export const keys = new Set<string>();
export function tell(text: string) {
  game.notice = text;
  game.noticeTime = 2;
}
type Mage = typeof me;
export function slots() {
  return game.training ? schools : collection.slots;
}
export function unlocked(a: Mage, id: number) {
  return !forms[id]
    ? 1
    : game.training || (link.active ? link.all : rules.all)
      ? 4
      : Math.min(4, 1 + Math.floor(a.xp[id] / rules.step));
}
export function choose(id: number, tier?: number, cycle = 0) {
  if (me.stun) return;
  if (!slots().includes(id) && id !== 6 && id !== 5) {
    tell("Equip " + spells[id].name + " first");
    return;
  }
  const max = unlocked(me, id);
  if (tier && tier > max) {
    tell(
      forms[id][tier - 1] +
        " · " +
        Math.ceil((tier - 1) * rules.step - me.xp[id]) +
        " more casts",
    );
    return;
  }
  let n = tier || Math.min(max, me.favorite[id]);
  if (cycle) n = ((n - 1 + cycle + max) % max) + 1;
  select(id);
  me.chosen = me.favorite[id] = n;
  game.expanded = !!forms[id];
  game.openUntil = game.t + 5;
  game.auto = true;
}
export function ritualProgress(a: Mage, i: number) {
  const r = rituals[i],
    foe = forts[a === me ? 1 : 0].sim;
  return [
    game.training || link.active || rules.all || collection.rounds > i,
    ...r.req.map((id, j) => unlocked(a, id) >= r.level[j]),
    i === 0
      ? sky.fields.some((f) => f.name === "Rain")
      : i === 1
        ? foe.blocks.some((b) => b.wet)
        : foe.blocks.some((b) => b.burn) && sky.heat > 0.2,
  ];
}
export function rank(a: Mage, id: number) {
  return a.dispel ? 0 : Math.min(4, Math.floor(a.xp[id] / rules.step));
}
export function leading(a: Mage) {
  return book.slice(0, 6).sort((x, y) => a.xp[y] - a.xp[x]);
}
function earn(a: Mage, id: number, n: number) {
  if (id === 3) id = 0;
  if (id === 8) id = 7;
  if (!book.slice(0, 6).includes(id)) return;
  const before = unlocked(a, id);
  a.xp[id] = Math.min(rules.step * 4, a.xp[id] + n);
  if (a.chosen <= 2) a.energy[id] = Math.min(8, a.energy[id] + n);
  if (unlocked(a, id) > before) {
    const name = forms[id][before];
    if (a === me) {
      tell("Unlocked · " + name);
      if (!game.training && !collection.discoveries.includes(name)) {
        collection.discoveries.push(name);
        remember();
      }
    }
  }
}
export const self = () =>
  keys.has("ShiftLeft") ||
  keys.has("ShiftRight") ||
  (game.y < -0.61 && game.x < 0.12);
export function phrase(a: Mage) {
  return a.ritual >= 0
    ? "SOL VAR AER KHA OR THUL"
    : verses[a.id]?.[a.chosen - 1] || spells[a.id].words;
}
export function form(a: Mage) {
  return a.ritual >= 0
    ? rituals[a.ritual].name
    : forms[a.id]?.[a.chosen - 1] || spells[a.id].name;
}
function next(a: Mage) {
  const s = spells[a.id];
  a.chant = new Chant(
    phrase(a).split(" ").length,
    (a.ritual >= 0 ? 5 : s.time + [0, 0, 0.94, 2.1, 4.15][a.chosen]) *
      c.duration *
      (1 - rank(a, a.id) * 0.041),
  );
}
export function invoke(i: number) {
  if (!ritualProgress(me, i).every(Boolean) || me.stun || me.cd[me.id]) return;
  const id = [1, 4, 0][i];
  if (!slots().includes(id) || me.cd[id]) return;
  select(id);
  me.ritual = i;
  prepare();
}
export function arm() {
  if (me.stun || (me.cd[5] && !debug.free)) return;
  if (game.channel) finish();
  game.parry = 1.35;
}
export function tapParry() {
  if (game.parry && !me.stun) parry();
}
function parry() {
  game.parry = 0;
  if (guest()) command("parry");
  game.mirror = 1;
  me.cd[5] = debug.free ? 0 : 10;
  me.kick = 0.8;
  sound(380, 1530, 0.68, 0.28);
  game.noticeTime = 0;
}
export function select(id: number) {
  if (me.stun) return;
  if (game.channel) finish();
  game.parry = 0;
  game.auto = false;
  me.tier = me.quality = me.quiet = me.nextBeat = 0;
  me.id = id;
  me.chosen = 1;
  me.ritual = -1;
  me.ready = false;
  me.q = 0;
  me.chant = null;
}
export function prepare() {
  if (me.stun) return;
  game.auto = false;
  if (me.ready || me.chant || (me.cd[me.id] > 0 && !debug.free)) return;
  me.tier = me.quality = me.quiet = me.nextBeat = 0;
  if (
    !link.active &&
    rules.energy &&
    me.chosen >= 3 &&
    me.energy[me.id] < (me.chosen === 4 ? 5 : 2)
  ) {
    tell("Build elemental energy with basic casts");
    return;
  }
  game.expanded = false;
  next(me);
  sound(480, 1600, 0.45, 0.34, true);
}
export function finish() {
  const ch = me.chant;
  if (!ch) return;
  if ((me.id === 7 && me.chosen === 1) || me.id === 8) {
    if (game.channel) me.cd[me.id] = debug.free ? 0 : spells[me.id].cooldown;
    game.channel = game.auto = false;
    me.chant = null;
    me.q = 0;
    return;
  }
  game.auto = false;
  me.ready =
    ch.power >= (me.chosen === 1 ? 0.25 : 0.5) &&
    ch.time >= ch.duration * (me.chosen === 1 ? 0.28 : 0.85);
  if (me.ready && !me.tier) {
    me.tier = me.chosen;
    me.quality = ch.power;
  }
  me.q = me.ready ? me.quality : 0;
  me.chant = null;
  sound(me.ready ? 440 : 190, me.ready ? 880 : 74, 0.56, 0.23);
}
const up = new V(0, 1, 0);
function center(i: number) {
  return i
    ? new V(remoteMove.x, 1.63, -29 - rivalOffset + remoteMove.z)
    : game.move.clone().addScaledVector(up, 1.63);
}
function wizardTarget() {
  const p = center(1);
  return (
    ray.ray.distanceSqToSegment(
      p.clone().addScaledVector(up, -1.05),
      p.clone().addScaledVector(up, 1.05),
    ) < 0.72
  );
}
export function aimed() {
  ray.setFromCamera(new T.Vector2(game.x, game.y), cam);
  return wizardTarget();
}
function repair(n: number) {
  const healed = forts[0].sim.mend(n);
  if (healed.length) earn(me, 7, 0.27);
  for (const b of healed) spark(b.p, new V(0, 2, 0), 0x54ff99, 1, 2);
  tell(
    healed.length
      ? "Restored " +
          healed.length +
          (healed.length === 1 ? " stone" : " stones")
      : "Tower intact",
  );
  sound(320, 720, 0.8, 0.19);
}
function stun(i: number, q: number) {
  const a = i ? ai : me;
  if (a.resist) {
    tell("Interrupt resisted");
    return;
  }
  if (i) a.nextBeat = 0;
  if (!i) {
    game.parry = 0;
    if (game.channel) finish();
  }
  a.resist = 4;
  a.stun = 0.75 + 0.88 * q;
  if (a.chant && a.chosen >= 2) burst(center(i), a.id, 0.7);
  a.tier = 0;
  a.chant = null;
  a.q = 0;
  a.ready = false;
  a.kick = 1;
  if (i) {
    game.wait = 2;
    game.mark = null;
  } else game.auto = false;
  tell(i ? "Rival stunned" : "Stunned");
}
function target() {
  ray.setFromCamera(new T.Vector2(game.x, game.y), cam);
  const f = forts[1],
    hits = ray.intersectObject(f.stones);
  const hit = hits.find((h) => !f.sim.blocks[h.instanceId!].loose);
  return {
    block: hit ? f.sim.blocks[hit.instanceId!] : null,
    to: hit?.point || ray.ray.at(36, new V()),
    hit: !!hit,
  };
}
export function inspect() {
  return target().block;
}
export function cast(index = 0) {
  const a = index ? ai : me;
  if (!index && a.chant && a.tier) finish();
  if (!a.ready || a.stun) return;
  a.uses++;
  const tier = Math.max(1, a.tier);
  const id = a.id === 0 && tier >= 4 ? 3 : a.id,
    s = spells[id],
    q =
      (0.52 + a.q * 0.58) *
      c.power *
      (id === 3 ? 1 : 1 + (tier - 1) * 0.21) *
      (id === 2 ? 1 + rank(a, 2) * 0.065 : 1);
  let { to, hit } = target();
  let direct = !index && aimed();
  if (direct) {
    to = center(1);
    hit = true;
  }
  if (index && !link.active) {
    const accuracy =
      c.accuracy *
      (c.difficulty === "Novice"
        ? 0.69
        : c.difficulty === "Archmage"
          ? 1.24
          : 1);
    const dest =
      rand() < 0.55 ||
      forts[0].sim.blocks.some((b) => b.wet || b.burn || b.frost)
        ? previous.clone()
        : new V(rand() * 3 - 1.5, -3 - rand() * 10, 2.5);
    dest.x += (rand() - 0.5) * (1.1 + 7 * (1 - accuracy));
    if (game.training) dest.set(0, -7, 0);
    ray.set(new V(dest.x, dest.y, -10), new V(0, 0, 1));
    const h = ray
      .intersectObject(forts[0].stones)
      .find((h) => !forts[0].sim.blocks[h.instanceId!].loose);
    hit = !!h && (game.training || rand() < accuracy + 0.12);
    to = hit ? h!.point : dest.setX(rand() > 0.5 ? 5 : -5);
    if (hit) previous = to.clone();
    if (game.mark) {
      direct = true;
      to = game.mark;
      hit = true;
      game.mark = null;
    }
  }
  const p = wizards[index].gem.getWorldPosition(new V());

  const home = index ? remoteAction?.home : self();
  if (index && link.active && remoteAction) {
    to = remoteAction.to;
    hit = remoteAction.hit;
    direct = remoteAction.direct;
  }
  if (id === 3) p.copy(to).add(new V(5, 27, index ? -7 : 7));
  if (!index && guest()) {
    command("cast", {
      id: a.id,
      q: a.q,
      tier,
      ritual: a.ritual,
      home,
      direct,
      hit,
      to: to.toArray(),
      angle: game.angle,
    });
  } else if (a.ritual >= 0) {
    const f = forts[1 - index].sim;
    const list = [
      [9, 2, 1],
      [9, 4, 4],
      [0, 1, 3],
    ][a.ritual];
    if (a.ritual === 0) {
      wind(4, index, 0, q);
      field("Rain", 16, 1 - index, to, q);
    }
    if (a.ritual === 1)
      for (const b of f.blocks)
        if (b.row && b.row < 16 && !b.loose) {
          b.frost = 18;
          b.burn = b.wet = 0;
        }
    if (a.ritual === 2)
      for (const b of f.blocks)
        if (b.burn && !b.loose) f.release(b, new V(b.p.x, 5, index ? 6 : -6));
    for (const code of list) affect(f, to, code, code === 3 ? 1 : 4, q, 3);
    burst(to, id, 1.7);
    tell(form(a));
  } else if (a.id === 7 && tier > 1) {
    const restored = forts[index].sim.mend(
      [0, 0, 9, 25, 300][tier],
      tier === 3 ? new V(0, -8, forts[index].sim.z) : undefined,
    );
    if (restored.length) earn(a, 7, 1);
    burst(center(index), 7, 1);
    tell("Restored " + restored.length + " stones");
  } else if (home && forms[a.id]) {
    const n = forts[index].sim.defend(a.id, q);
    if (n) earn(a, a.id, 1);
    if (a.id === 9) a.burning = 0;
    if (a.id === 0 || a.id === 2) a.wet = 0;
    tell(
      [
        "Thawed",
        "Grounded",
        "Dried",
        "",
        "Ice braces",
        "",
        "",
        "",
        "",
        "Drenched",
      ][a.id] + " · Your tower",
    );
    burst(center(0), a.id, 0.55);
  } else if (id === 5) {
    parry();
  } else if (id === 6) {
    forts[index].sim.turn = Math.PI / 2;
    tell("Turning a quarter circle");
  } else
    shots.push({
      angle: index ? (remoteAction?.angle ?? 0) : game.angle,
      tier: id === 3 ? 1 : tier,
      delay: id === 1 ? 0.38 : 0,
      canParry:
        !link.active &&
        !game.training &&
        c.ai &&
        rand() <
          (c.difficulty === "Archmage"
            ? 0.58
            : c.difficulty === "Novice"
              ? 0.08
              : 0.26),
      ball: spare.pop() || orb(),
      p,
      to,
      id,
      index,
      q,
      hit,
      direct,
    });
  if (a.id === 2 && !home && !guest() && tier !== 3)
    wind(tier, index, index ? (remoteAction?.angle ?? 0) : game.angle, q);
  if (rules.energy && tier >= 3)
    a.energy[a.id] = Math.max(0, a.energy[a.id] - (tier === 4 ? 5 : 2));
  a.ritual = -1;
  a.cd[a.id] = debug.free && !index ? 0 : id === 3 ? 8 : s.cooldown;
  a.tier = 0;
  a.ready = false;
  a.q = 0;
  a.kick = 1;
  shake = 0.106;
  sound(2400, 130, 0.87, 0.58, true);
  sound(144, 38, 0.46, 0.49);
}
export function practice(wizard: boolean) {
  if (!game.training || ai.chant || ai.stun) return;
  ai.tier = 0;
  ai.chosen = ai.goal = 1;
  ai.id = wizard ? 1 : 0;
  game.mark = wizard ? center(0) : null;
  const s = spells[ai.id];
  ai.chant = new Chant(s.words.split(" ").length, s.time * c.duration);
}
function enemy(dt: number) {
  if (
    ai.stun ||
    (!game.training && !c.ai) ||
    (game.training && !ai.chant) ||
    debug.freeze
  )
    return;
  game.wait -= dt * c.frequency * (me.chant && me.chosen >= 2 ? 2.8 : 1);
  if (!game.training && game.wait <= 0 && !ai.chant) {
    const f = forts[0].sim;
    const combo = f.blocks.find(
      (b) => !b.loose && (b.burn || b.wet || b.frost),
    );
    const hunt =
      !!(me.chant && (me.chosen > 1 || game.channel)) || rand() < 0.21;
    const big = rand() < c.meteorChance;
    let id = hunt
      ? 1
      : combo
        ? combo.wet
          ? 1
          : 2
        : big
          ? 0
          : rand() < 0.49
            ? ai.style
            : book[Math.floor(rand() * 5)];
    if (combo) previous.copy(combo.p);
    if (ai.cd[id]) id = book.slice(0, 5).find((i) => !ai.cd[i]) ?? -1;
    if (id < 0) return;
    ai.tier = 0;
    ai.id = id;
    ai.chosen = ai.goal = hunt
      ? 1
      : Math.min(
          unlocked(ai, id),
          big ? 4 : rand() < 0.8 ? unlocked(ai, id) : 1,
        );
    const own = forts[1].sim;
    if (!hunt && !ai.cd[7] && own.weak > 9 && rand() < 0.3) {
      ai.id = 7;
      ai.chosen = 1;
      ai.goal = 1;
      next(ai);
      return;
    }
    if (
      !hunt &&
      own.blocks.filter((b) => !b.loose && b.burn).length > 9 &&
      !ai.cd[9] &&
      rand() < 0.6
    ) {
      own.defend(9, 1);
      earn(ai, 9, 1);
      ai.cd[9] = 4;
      game.wait = 2;
      tell("Rival doused the flames");
      return;
    }
    game.mark = hunt && (id === 1 || id === 4) ? center(0) : null;
    next(ai);
  }
  const ch = ai.chant;
  if (ch) {
    if (
      !ch.time ||
      Math.floor(ch.beat) !==
        Math.floor(ch.beat + (dt / ch.duration) * ch.count)
    ) {
      sound(96, 68, 0.69, 0.38, false, 0.32);
      sound(290, 186, 0.52, 0.11, false, 0.32);
    }
    if (ai.id === 7 && ch.time >= ai.nextBeat) {
      if (forts[1].sim.mend(2).length) earn(ai, 7, 0.35);
      ai.nextBeat = ch.time + 0.56;
      spark(center(1), new V(0, 1, 0), 0xffda75, 0.8, 4);
    }
    ch.tick(dt * (ai.slow ? 0.55 : 1) * (ai.burning ? 0.7 : 1), 1, 0, true);
    ai.q = clamp(ch.time / ch.duration);
    if (ai.q >= 1) {
      if (ai.id === 7) {
        ai.cd[7] = 6;
        ai.nextBeat = 0;
        ai.chant = null;
        ai.q = 0;
        game.wait = 3;
        return;
      }
      ai.tier = ai.chosen;
      ai.chant = null;
      ai.ready = true;
      ai.q = 0.62 + rand() * 0.38;
      cast(1);
      game.wait =
        (c.difficulty === "Novice"
          ? 12
          : c.difficulty === "Archmage"
            ? 4
            : 8.5) / c.aggression;
    }
  }
}
function strike(index: number, id: number, q: number) {
  const a = index ? me : ai,
    src = index ? ai : me;
  earn(src, id, 1);
  if (id === 1)
    stun(1 - index, q * (a.wet ? 1.4 : 1) * (1 + rank(src, 1) * 0.09));
  else if (id === 4) {
    a.slow = a.wet ? 7 : 4;
    tell(index ? "Slowed" : "Rival slowed");
  } else if (id === 9) {
    a.wet = 8 + rank(a, 0);
    a.burning = 0;
    tell(index ? "Soaked" : "Rival soaked");
  } else if (id === 2) {
    a.kick = 1.6;
    if (index)
      game.move.z = Math.min(2, game.move.z + 1.65 / (1 + rank(me, 2) * 0.18));
    else rivalOffset = Math.min(2, rivalOffset + 1.7);
    tell("Knockback");
  } else {
    a.burning = a.wet ? 0 : 4;
    a.wet = 0;
    tell(a.burning ? "Focus disrupted" : "Steam");
  }
}
let rivalOffset = 0;
function projectiles(dt: number) {
  game.impact = "";
  for (let j = shots.length - 1; j >= 0; j--) {
    const { p, to, id, index, q, ball, hit, direct, reflected, tier } =
        shots[j],
      s = spells[id],
      d = p.distanceTo(to);
    const shot = shots[j],
      src = index ? ai : me;
    const eta = id === 1 && !reflected ? shot.delay : d / (s.speed || 35);
    if (index && eta < 1.45)
      game.impact = s.name + " · " + Math.max(0, eta).toFixed(1) + "s";
    if (
      !link.active &&
      !game.training &&
      c.ai &&
      !index &&
      eta < 0.36 &&
      shot.canParry &&
      !ai.stun &&
      !ai.cd[5] &&
      !debug.freeze
    ) {
      ai.mirror = 1;
      ai.cd[5] = 10;
      tell("Rival mirror");
    }
    if (shot.delay > 0) {
      shot.delay -= dt;
      spark(to, new V(0, 2, 0), s.color, 0.42, 2);
      continue;
    }
    if ((id === 1 && !reflected) || d <= (s.speed || 35) * dt) {
      if (shot.drift && Math.abs(to.x) > 3.35 && !direct) {
        ball.group.visible = false;
        spare.push(ball);
        shots.splice(j, 1);
        tell("Wind carried the shot wide");
        continue;
      }
      if (hit && (index ? game.mirror : ai.mirror) > 0) {
        if (index) game.mirror = 0;
        else ai.mirror = 0;
        const dest = direct
          ? center(index)
          : new V(0, Math.max(-14, to.y), index ? -26.5 : -2.5);
        shots[j] = {
          ball,
          p: to.clone(),
          to: dest,
          index: 1 - index,
          tier,
          delay: 0,
          canParry: !link.active,
          direct,
          hit: true,
          id,
          q: id === 2 ? q * 0.52 : q,
          reflected: true,
        };
        burst(to, 5, 0.7);
        tell("Reflected " + s.name);
        continue;
      }
      ball.group.visible = false;
      spare.push(ball);
      shots.splice(j, 1);
      const guard = index ? game.shield > 0 : remoteShield > 0;
      if (link.active)
        command("burst", { p: to.toArray(), id: guard ? 2 : id, q });
      burst(guard ? new V(0, 2, -2) : to, guard ? 2 : id, q);
      if (hit && !guard && direct) {
        if (center(1 - index).distanceTo(to) < 0.95) strike(index, id, q);
        else tell("Dodged");
      } else if (hit && !guard) {
        const f = forts[1 - index].sim;
        const r = affect(f, to, id, tier, q, rank(src, id === 3 ? 0 : id));
        if (r.affected) earn(src, id, 1);
        if (r.combo) {
          src.combos++;
          tell(r.combo + " · " + r.affected + " stones");
          if (r.combo === "Steam burst")
            for (let k = 0; k < 32; k++)
              spark(
                to,
                new V().randomDirection().add(up).multiplyScalar(2),
                0xb5cadd,
                1.5,
                2.8,
              );
        }
        if (id === 1)
          for (const b of f.blocks
            .filter((b) => b.charge && b.kind === "core")
            .slice(0, 4))
            spark(b.p, new V(0, 2, 0), 0xbb99ff, 0.7, 4);
        shake = q * (id === 3 ? 0.42 : 0.19);
        (index ? me : ai).kick = 0.46;
        sound(900, 120, 1.9, 0.67, true);
        if (f.cut >= 0) sound(83, 26, 3, 0.85);
      }
      continue;
    }
    const drag =
      id === 1 || id === 2 ? 0 : id === 3 ? 0.06 : id === 4 ? 0.32 : 1;
    const speed = Math.max(
      6,
      (s.speed || 35) + sky.wind.z * (index ? 1 : -1) * drag * 2,
    );
    const offset = sky.wind.x * drag * dt;
    if (offset) {
      p.x += offset;
      to.x += offset;
      shot.drift = (shot.drift || 0) + offset;
    }
    p.lerp(to, Math.min(1, (speed * dt) / d));
    ball.show(p, id, (id === 3 ? 1.66 : id === 2 ? 0.15 : 0.41) * q, clock);
    for (let i = 0; i < 6 * c.particles; i++) {
      const v = new V().randomDirection();
      spark(
        p.clone().addScaledVector(v, id === 2 ? 2.6 : id === 3 ? 1 : 0.2),
        v,
        s.color,
        0.48,
        id === 3 ? 3 : 1,
      );
    }
  }
}
function charge(dt: number) {
  const talking = link.active && keys.has("KeyV");
  speech.enabled =
    !talking && game.playing && !me.stun && !me.chant && !me.ready;
  if (speech.command >= 0) {
    const id = speech.command;
    speech.command = -1;
    if (speech.enabled) {
      if (id === 5) {
        arm();
        return;
      }
      if (id >= 10) {
        choose(me.id, undefined, id === 10 ? 1 : -1);
        return;
      }
      if (id !== 6 && !slots().includes(id)) {
        tell("School not equipped");
        return;
      }
      if (speech.tier > unlocked(me, id)) {
        choose(id, speech.tier);
        return;
      }
      choose(id, speech.tier);
      if (!speech.tier && forms[id]) return;
      prepare();
      game.auto = false;
      tell(spells[id].name + (me.chant ? " · Chant now" : " · Recovering"));
    }
  }
  if (me.stun) return;
  const mic = talking ? { intensity: 0, pitch: 0, rms: 0 } : listen(),
    ch = me.chant;
  game.intensity = game.key ? 1 : mic.intensity;
  if (game.parry > 0) {
    game.parry = Math.max(0, game.parry - dt);
    if (game.intensity >= c.minimum) parry();
    return;
  }
  if (
    game.auto &&
    !ch &&
    !me.ready &&
    game.intensity > Math.max(0.32, c.minimum)
  ) {
    game.auto = false;
    prepare();
  }
  if (ch) {
    const i = Math.floor(ch.beat),
      before = ch.score[i];
    const active = game.intensity >= c.minimum;
    me.quiet = active ? 0 : me.quiet + dt;
    const pace = dt * (me.slow ? 0.56 : 1);
    if ((me.id === 7 && me.chosen === 1) || me.id === 8) {
      if (!active && me.quiet > (game.channel ? 0.55 : 1.6)) {
        finish();
        return;
      }
      if (!game.channel && !active) return;
      if (!game.channel) me.uses++;
      game.channel = true;
      ch.time += pace;
      const phase = (ch.time / 0.56) % 1;
      if (active && !ch.held && Math.min(phase, 1 - phase) < c.tolerance) {
        me.quality = clamp(me.quality + 0.24);
        sound(310, 530, 0.27, 0.14);
      }
      ch.held = active;
      me.quality = clamp(me.quality - pace * (active ? 0.04 : 0.38));
      me.q = clamp(
        0.22 +
          Math.min(0.58, ch.time * 0.13) +
          me.quality * 0.35 -
          me.quiet * 0.3,
      );
      if (active && ch.time >= me.nextBeat) {
        const amount = 1 + Math.floor(me.q * 1.5 + rank(me, 7) * 0.35);
        me.nextBeat = (Math.floor(ch.time / 0.56) + 1) * 0.56;
        const { to, hit } = target();
        if (guest())
          command("channel", {
            home: self() || (!hit && !aimed()),
            direct: aimed(),
            to: to.toArray(),
            amount,
          });
        else if (self() || (!hit && !aimed() && me.id === 7)) repair(amount);
        else if (aimed()) {
          if (!ai.dispel) earn(me, 7, 0.4);
          ai.dispel = 3;
          tell("Rival affinity suppressed");
        } else if (hit) {
          const f = forts[1].sim;
          const strength = () =>
            f.blocks.reduce((n, b) => n + (b.loose ? 0 : b.health), 0);
          const before = strength();
          f.hit(to, 8, 0.33 + me.q * 0.18);
          if (strength() < before) {
            earn(me, 7, 0.17);
            repair(1);
          }
          for (let k = 0; k < 14; k++)
            spark(
              to.clone().add(new V().randomDirection()),
              center(0).sub(to),
              0xe88bff,
              1.1,
              0.6,
            );
        }
        spark(center(0), new V(0, 1, 0), 0xffdc86, 0.7, 2);
      }
      return;
    }
    if (me.tier && me.quiet > 0.72) {
      finish();
      return;
    }
    ch.tick(
      pace,
      game.intensity * (me.burning ? 0.52 : 1),
      mic.pitch,
      game.key,
    );
    me.q = Math.min(1, 0.08 + 0.2 * me.tier + 0.72 * ch.power);
    if (before < 0.35 && ch.score[i] >= 0.35) {
      sound(290 + i * 62, 550 + i * 70, 0.45, 0.2);
      sound(72, 121, 0.41, 0.31);
      shake = 0.047;
      spark(
        wizards[0].gem.getWorldPosition(new V()),
        new V(),
        spells[me.id].color,
        0.43,
        4,
      );
    }
    if (ch.time >= ch.duration) finish();
  }
}
let accumulator = 0;
export function frame(dt: number) {
  clock += dt;
  const fs = forts.map((f) => f.sim),
    loser = fs.findIndex((f) => f.cut >= 0);
  if (game.playing) {
    if ((rumble -= dt) < 0) {
      rumble = 0.85 + rand() * 0.8;
      const weak = fs.findIndex((f) => f.weak > 9 && f.cut < 0);
      if (weak >= 0) {
        sound(116, 54, 0.83, 0.14, false, weak ? 0.35 : -0.2);
        sound(720, 130, 0.42, 0.18, true);
      }
      if (me.chant || ai.chant) sound(97, 176, 1.28, 0.15);
    }
    game.t += dt;
    remoteShield = Math.max(0, remoteShield - dt);
    remoteWard = Math.max(0, remoteWard - dt);
    for (const a of [me, ai]) a.stun = Math.max(0, a.stun - dt);
    rivalOffset = Math.max(0, rivalOffset - dt * 0.6);
    [me, ai].forEach((a, i) => {
      for (const key of [
        "mirror",
        "slow",
        "burning",
        "wet",
        "resist",
        "dispel",
      ] as const)
        a[key] = Math.max(0, a[key] - dt);
      fs[i].affinity = a.xp.map((_, id) => rank(a, id));
      if (!guest() && rank(a, 7) && (a.regen -= dt) <= 0) {
        fs[i].mend(1);
        a.regen = 12 - rank(a, 7) * 2;
      }
    });
    game.noticeTime = Math.max(0, game.noticeTime - dt);
    game.mirror = Math.max(0, game.mirror - dt);
    const axis = (a: string, b: string) =>
      Number(keys.has(a)) - Number(keys.has(b));
    if (!me.stun && loser < 0)
      game.move
        .addScaledVector(
          new V(axis("KeyD", "KeyA"), 0, axis("KeyS", "KeyW"))
            .normalize()
            .applyAxisAngle(up, game.orbit),
          dt * 3.85 * (1 + rank(me, 2) * 0.1) * (me.slow ? 0.42 : 1),
        )
        .clampLength(0, 2.24);
    if (game.zoom) game.orbit += axis("KeyE", "KeyQ") * dt * 1.85;
    else game.orbit = 0;
    if (game.mark)
      spark(
        game.mark
          .clone()
          .setY(0.17)
          .add(
            new V(0.86 * Math.sin(clock * 36), 0, 0.86 * Math.cos(clock * 36)),
          ),
        new V(0, 0.4, 0),
        0xff3811,
        0.48,
        1,
      );
    if (game.mirror)
      spark(
        new V(
          Math.sin(clock * 32) * 3,
          1.35 + Math.sin(clock * 9),
          3 * Math.cos(clock * 32),
        ),
        new V(0, 0.5, 0),
        0xffd77b,
        0.75,
        0.65,
      );
    game.ward = Math.max(0, game.ward - dt);
    game.shield = Math.max(0, game.shield - dt);
    for (const a of [me, ai]) a.cd = a.cd.map((v) => Math.max(0, v - dt));
    charge(dt);
    if (!link.active) enemy(dt);
    if (!guest()) {
      advance(dt, fs, (p) => bolt(p));
      projectiles(dt);
    }
    const scale = loser >= 0 ? 1 - c.slowMotion : 1;
    accumulator += dt * scale;
    const steps = Math.floor(accumulator * 60);
    accumulator -= steps / 60;
    for (const f of forts) {
      if (!guest()) for (let j = 0; j < steps; j++) f.sim.step(1 / 60);
      if (f.sim.crash > 6 && rand() < 0.3) sound(1200, 180, 0.36, 0.35, true);
      f.update();
    }
    if (!guest() && fs.some((f) => f.fall > 1.36))
      game.result = fs.every((f) => f.fall)
        ? "Draw"
        : fs[0].fall
          ? "Defeat"
          : "Victory";
  }
  if (game.playing && link.active) sync(dt);
  if (game.playing || game.home) {
    tickFX(dt);
    shake *= Math.exp(-dt * 7);
    if ((thunder -= dt) < 0) {
      bolt(new V(rand() * 60 - 30, -5, -62), 45);
      sound(400, 44, 2.9, 0.52, true);
      thunder = 10 + rand() * 17;
    }
  }
  if (game.shield && game.playing)
    spark(
      new V(Math.sin(clock * 42) * 2, 1 + Math.sin(clock * 14), -1.65),
      new V(0, 2, 0),
      0x72ddff,
      0.45,
      1.4,
    );
  const power = Math.max(
    me.id === 0 && me.chosen >= 3 ? me.q : 0,
    ai.id === 0 && ai.chosen >= 3 ? ai.q : 0,
  );
  storm += (power - storm) * dt * 4;
  meteor.group.visible = false;
  [me, ai].forEach((a, i) => {
    a.kick *= Math.exp(-dt * 6);
    const w = wizards[i],
      col = spells[a.id].color;
    const [lead, second] = leading(a),
      depth = rank(a, lead);
    w.attune(
      lead,
      depth,
      spells[lead].color,
      rank(a, second) ? spells[second].color : 0,
      clock,
    );
    const mirror = i ? a.mirror : game.mirror;
    mirrors[i].visible = !!mirror;
    mirrors[i].rotation.z = clock * 2;
    mirrors[i].scale.setScalar(Math.min(1, mirror * 6));
    if (game.playing) {
      const blocks = fs[i].blocks;
      for (const b of blocks)
        if (b.burn && !b.loose && rand() < dt * 4)
          spark(
            b.p
              .clone()
              .add(
                new V(Math.sin(b.angle) * 0.55, 0.2, Math.cos(b.angle) * 0.55),
              ),
            new V(0, 1.8, 0),
            0xff550a,
            0.75,
            1.25,
          );
      if (depth >= 2) {
        const theta = clock * 2;
        const at = new V(
          3.2 * Math.cos(theta),
          -1.6 - 6 * (0.5 + 0.5 * Math.sin(theta * 0.45)),
          fs[i].z + 3.2 * Math.sin(theta),
        );
        spark(
          at,
          new V(0, lead === 4 ? -1 : 1, 0),
          spells[lead].color,
          0.26 * depth,
          0.23 * depth,
        );
      }
      if (depth) {
        const t = clock * (lead === 2 ? 4 : 1);
        spark(
          center(i).add(
            new V(0.8 * Math.sin(t), Math.sin(t * 2), 0.8 * Math.cos(t)),
          ),
          new V(0, 1, 0),
          spells[lead].color,
          0.26 * depth,
          0.09 * depth,
        );
      }
    }
    w.animate(clock, a.q, col, a.kick, fs[i]);
    if (!i) w.root.position.add(game.move);
    else {
      w.root.position.add(remoteMove);
      w.root.position.z -= rivalOffset;
    }
    if (a.stun) {
      w.root.rotateZ(0.23);
      spark(
        center(i).add(
          new V(0.7 * Math.sin(clock * 9), 1.65, 0.7 * Math.cos(clock * 9)),
        ),
        new V(),
        0x84efff,
        0.43,
        0.67,
      );
    }
    balls[i].group.visible = false;
    if (a.q) {
      const p = w.gem.getWorldPosition(new V());
      balls[i].show(
        p,
        a.id === 3 ? 0 : a.id,
        0.11 + (0.25 + 0.09 * a.tier) * a.q,
        clock,
      );
      if (a.id === 0 && a.chosen === 4) {
        meteor.show(new V(5, 3.4, -20), 3, a.q * 1.45, clock);
      }
      if (game.playing && a.id === 0 && a.chosen === 4 && a.q > 0.38) {
        for (let j = 0; j < 3; j++) {
          const theta = clock * 1.7 + j * 2.1;
          spark(
            new V(
              1.6 * Math.cos(theta),
              0.1 + a.q * (1 + Math.sin(theta)),
              fs[i].z + 1.6 * Math.sin(theta),
            ),
            new V(0, 1, 0),
            0xff8833,
            0.36,
            0.32,
          );
        }
      }
      if (game.playing)
        for (let k = 0; k < 3 * c.particles; k++) {
          const v = new V().randomDirection().multiplyScalar(2 + rand() * 2);
          spark(p.clone().add(v), v.multiplyScalar(-2), col, 0.51, 0.28);
        }
    }
  });
  updateAudio(me.q, game.playing);
  const pos = cam.position;
  if (game.home) {
    pos.set(-2.25, 2.65, 5.64);
    cam.lookAt(-5, 0.52, -29);
  } else if (loser >= 0) {
    const f = fs[loser],
      u = clamp(f.fall);
    pos.set(10 + u * 3, 4 - u * 5, f.z + 15);
    cam.lookAt(0, -4 - u * 4, f.z);
  } else {
    const z = game.zoom;
    pos
      .set(2.65 + 16 * z, 5.03 + 4 * z, c.distance + me.q * 0.31 + 13 * z)
      .applyAxisAngle(up, game.orbit)
      .addScaledVector(game.move, 1 - z);
    pos.addScaledVector(
      new V().randomDirection(),
      c.shake * (shake + me.q ** 2 * 0.018),
    );
    cam.lookAt(0, -7.15, -29 + 29 * z);
  }
  weather(clock, storm);
  renderer.render(scene, cam);
}
// Each client looks down -Z. Rotate incoming coordinates around the midpoint.
const remoteMove = new V();
let remoteShield = 0,
  remoteWard = 0,
  lastPulse = -1,
  elapsed = 0,
  remoteAction: {
    home: boolean;
    to: T.Vector3;
    hit: boolean;
    direct: boolean;
    angle: number;
  } | null = null;
const guest = () => link.active && !link.host;
const command = (action: string, data: object = {}) =>
  send({ round: link.round, action, ...data });
export function ward() {
  if (game.ward || me.stun) return;
  game.ward = 18;
  game.shield = 3;
  sound(200, 700, 1, 0.32);
  if (guest()) command("ward");
}
const remoteBalls: ReturnType<typeof orb>[] = [];
const cache = [new Map<number, string>(), new Map<number, string>()];
function resetNetwork() {
  remoteMove.setScalar(0);
  remoteShield = remoteWard = elapsed = 0;
  lastPulse = -1;
  remoteAction = null;
  cache.forEach((m) => m.clear());
  remoteBalls.forEach((o) => (o.group.visible = false));
}
function flip(p: number[]) {
  return new V(-p[0], p[1], -29 - p[2]);
}
const round2 = (n: number) => Math.round(n * 100) / 100;
function towerPacket(sim: Tower, i: number) {
  const changes: number[][] = [];
  sim.blocks.forEach((b, k) => {
    const body = b.body;
    let v = [
      k,
      round2(b.health),
      Math.ceil(b.wet),
      Math.ceil(b.frost),
      Math.ceil(b.burn),
      Math.ceil(b.charge),
      +b.loose,
      round2(b.angle),
    ];
    if (!body.isValid()) v = [k, -100];
    else if (b.loose) {
      const p = body.translation(),
        r = body.rotation();
      v.push(...[p.x, p.y, p.z, r.x, r.y, r.z, r.w].map(round2));
    }
    const key = v.join(",");
    if (cache[i].get(k) !== key) {
      changes.push(v);
      cache[i].set(k, key);
    }
  });
  return { changes, cut: sim.cut, fall: sim.fall };
}
function applyTower(sim: Tower, data: any) {
  sim.cut = data.cut;
  sim.fall = data.fall;
  for (const v of data.changes) {
    const b = sim.blocks[v[0]];
    if (!b) continue;
    const body = b.body;
    if (v.length === 2) {
      b.loose = true;
      b.health = 0;
      body.setTranslation({ x: 0, y: -500, z: 0 }, true);
      continue;
    }
    b.health = v[1];
    b.wet = v[2];
    b.frost = v[3];
    b.burn = v[4];
    b.charge = v[5];
    b.loose = !!v[6];
    const angle = v[7] + Math.PI;
    b.p.z -= sim.z;
    b.p.applyAxisAngle(up, angle - b.angle);
    b.p.z += sim.z;
    b.angle = angle;
    const p = b.loose ? flip(v.slice(8)) : b.p;
    body.setTranslation(p, true);
    const q = new T.Quaternion().setFromAxisAngle(
      up,
      b.loose ? Math.PI : angle,
    );
    if (b.loose) q.multiply(new T.Quaternion().fromArray(v, 11)).normalize();
    body.setRotation(q, true);
  }
}
function sync(dt: number) {
  elapsed += dt;
  if (elapsed < 0.058 && !game.result) return;
  elapsed = 0;
  const pose = {
    round: link.round,
    action: "state",
    id: me.id,
    q: me.q,
    chosen: me.chosen,
    move: game.move.toArray(),
    chant: me.chant ? [me.chant.time, me.chant.duration] : null,
  };
  if (guest()) {
    send(pose, true);
    return;
  }
  const stats = (a: Mage) => ({
    combos: a.combos,
    xp: a.xp,
    energy: a.energy,
    stun: a.stun,
    slow: a.slow,
    wet: a.wet,
    burning: a.burning,
    dispel: a.dispel,
  });
  send({
    ...pose,
    host: stats(me),
    guest: stats(ai),
    mirror: game.mirror,
    shield: game.shield,
    climate: sky,
    result: game.result,
    towers: forts.map((f, i) => towerPacket(f.sim, i)),
    shots: shots.map((s) => [s.id, s.q, s.index, ...s.p.toArray()]),
  });
}
hooks.message = (m) => {
  const n = Number.isFinite;
  if (m.action === "state") {
    if (
      !Number.isInteger(m.id) ||
      !spells[m.id] ||
      !m.move?.every(n) ||
      !n(m.q)
    )
      return;
    remoteMove.set(-m.move[0], 0, -m.move[2]).clampLength(0, 2.24);
    ai.id = m.id;
    ai.q = clamp(m.q);
    ai.chosen = ai.goal = Math.min(4, Math.max(1, m.chosen | 0));
    ai.chant = m.chant ? new Chant(3, m.chant[1]) : null;
    if (ai.chant) ai.chant.time = m.chant[0];
    if (guest()) {
      for (const k of [
        "combos",
        "xp",
        "energy",
        "stun",
        "slow",
        "wet",
        "burning",
        "dispel",
      ] as const) {
        Object.assign(ai, { [k]: m.host[k] });
        Object.assign(me, { [k]: m.guest[k] });
      }
      if (me.stun) {
        me.ready = false;
        me.chant = null;
        me.q = 0;
        game.channel = false;
      }
      ai.mirror = m.mirror;
      remoteShield = m.shield;
      m.towers.forEach((t: any, i: number) => applyTower(forts[1 - i].sim, t));
      sky.charge = m.climate.charge;
      sky.heat = m.climate.heat;
      sky.humidity = m.climate.humidity;
      sky.wind.set(-m.climate.wind.x, 0, -m.climate.wind.z);
      sky.fields = m.climate.fields.map((f: any) => ({
        ...f,
        side: f.side < 0 ? -1 : 1 - f.side,
        x: -f.x,
        z: f.side < 0 ? -f.z : -29 - f.z,
      }));
      remoteBalls.forEach((o) => (o.group.visible = false));
      game.impact = "";
      for (const [j, s] of m.shots.slice(0, 18).entries()) {
        const p = flip(s.slice(3)),
          id = s[0];
        if (!spells[id]) continue;
        const o = (remoteBalls[j] ??= orb());
        o.show(p, id, (id === 3 ? 1.66 : 0.41) * s[1], clock);
        spark(p, new V(), spells[id].color, 0.45, 1.6);
        if (!s[2]) game.impact = "Incoming " + spells[id].name;
      }
      if (m.result)
        game.result =
          m.result === "Draw"
            ? "Draw"
            : m.result === "Victory"
              ? "Defeat"
              : "Victory";
    }
    return;
  }
  if (guest()) {
    if (m.action === "burst" && spells[m.id]) {
      burst(flip(m.p), m.id, m.q);
      shake = 0.19;
    }
    return;
  }
  if (ai.stun) return;
  if (m.action === "ward" && !remoteWard) {
    remoteShield = 3;
    remoteWard = 18;
  }
  if (m.action === "parry" && !ai.cd[5]) {
    ai.mirror = 1 + Math.min(0.12, link.latency / 2000);
    ai.cd[5] = 10;
  }
  if (!Array.isArray(m.to) || m.to.length !== 3 || !m.to.every(n)) return;
  const to = flip(m.to);
  if (m.action === "channel" && game.t - lastPulse > 0.39) {
    lastPulse = game.t;
    if (m.home) {
      if (forts[1].sim.mend(Math.min(4, Math.max(1, m.amount | 0))).length)
        earn(ai, 7, 0.27);
    } else if (m.direct) me.dispel = 3;
    else if (forts[0].sim.hit(to, 8, 0.43).affected) {
      forts[1].sim.mend(1);
      earn(ai, 7, 0.27);
    }
  }
  if (
    m.action === "cast" &&
    book.includes(m.id) &&
    !ai.cd[m.id] &&
    n(m.q) &&
    n(m.angle)
  ) {
    ai.id = m.id;
    ai.chosen = ai.tier = Math.min(unlocked(ai, m.id), Math.max(1, m.tier | 0));
    ai.ritual =
      rituals[m.ritual] && ritualProgress(ai, m.ritual).every(Boolean)
        ? m.ritual
        : -1;
    ai.ready = true;
    ai.q = clamp(m.q);
    remoteAction = {
      to,
      home: !!m.home,
      direct: !!m.direct,
      hit: !!m.hit,
      angle: m.angle,
    };
    cast(1);
    remoteAction = null;
  }
};
