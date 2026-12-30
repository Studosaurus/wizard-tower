import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { port: 5192, host: "127.0.0.1" },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1152, height: 720 },
    permissions: [],
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(server.resolvedUrls.local[0]);
  await click("Microphone Calibration");
  await click("Calibrate");
  await p.waitForFunction(() =>
    document.querySelector("#msg").textContent.includes("access blocked"),
  );
  await click("Use keyboard");
  await click("Training");
  assert.equal(await p.locator(".card").count(), 8);
  await p.waitForTimeout(500);
  await p.mouse.down({ button: "right" });
  await p.keyboard.down("f");
  await p.waitForFunction(() => window.lab.me.tier === 1);
  await p.keyboard.up("f");
  await p.mouse.up({ button: "right" });
  await p.mouse.down();
  await p.mouse.up();
  await p.waitForFunction(
    () => window.lab.forts[1].sim.blocks.some((b) => b.health < 1),
    null,
    { timeout: 6000 },
  );
  console.log("Permission denial, keyboard chant and aimed Fireball passed");
  await p.keyboard.press("r");
  await p.waitForFunction(() =>
    window.lab.forts.every((f) => f.sim.blocks.every((b) => b.health === 1)),
  );
  const report = await p.evaluate(async () => {
    const { me, ai, g, forts, frame, cast, reset, c } = window.lab;
    const { analyze, Chant } = await import("/audio.ts");
    const { renderer, cam, scene } = await import("/scene.ts");
    const render = renderer.render;
    renderer.render = () => {
      cam.updateMatrixWorld();
      scene.updateMatrixWorld();
    };
    function step(n) {
      for (let i = 0; i < n && !g.result; i++) frame(0.06);
    }
    const tone = analyze(
      Float32Array.from(
        { length: 2048 },
        (_, i) => 0.06 * Math.sin((2 * Math.PI * 180 * i) / 48000),
      ),
      48000,
    );
    const ch = new Chant(3, 1.8),
      quiet = new Chant(3, 1.8);
    for (let i = 0; i < 108; i++) {
      ch.tick(1 / 60, tone.rms * 16, tone.pitch, false);
      quiet.tick(1 / 60, 0, 0, false);
    }
    step(65);
    const stable = forts.every((f) => !f.sim.active && f.sim.cut < 0);
    const { keys, select, prepare, finish } = window.lab;
    const checks = {};
    const force = (a, id) => {
      a.id = id;
      a.ready = true;
      a.q = 1;
      cast(a === ai ? 1 : 0);
    };
    reset();
    step(2);
    force(me, 4);
    step(18);
    const frost = forts[1].sim.blocks.filter((b) => b.frost > 0);
    checks.freeze = frost.length > 0 && frost.some((b) => b.health === 1);
    force(me, 0);
    step(22);
    checks.shatter = frost.some((b) => b.loose);
    reset();
    step(2);
    const mine = forts[0].sim;
    const stone = mine.blocks.find((b) => b.row === 8 && b.kind === "wall");
    const old = stone.p.clone();
    force(me, 6);
    step(14);
    checks.turn =
      Math.abs(stone.p.x - old.z) < 0.001 &&
      Math.abs(stone.p.z + old.x) < 0.001;
    mine.hit(stone.p, 0, 1.2);
    const count = () =>
      mine.blocks.filter((b) => b.loose || b.health < 1).length;
    const before = count();
    keys.add("ShiftLeft");
    select(7);
    prepare();
    g.key = true;
    step(36);
    const first = count();
    step(36);
    checks.mend = before > first && count() < first;
    finish();
    g.key = false;
    reset();
    step(2);
    const base = forts[0].sim;
    base.hit(base.blocks.find((b) => b.row === 8).p, 0, 1.2);
    const missing = () =>
      base.blocks.filter((b) => b.health < 1 || b.loose).length;
    const prior = missing();
    select(7);
    prepare();
    g.key = true;
    step(41);
    checks.drain =
      missing() < prior && forts[1].sim.blocks.some((b) => b.health < 1);
    reset();
    step(2);
    g.mark = g.move.clone().setY(1.63);
    keys.add("KeyD");
    step(7);
    keys.clear();
    force(ai, 1);
    step(9);
    checks.dodge = g.move.x > 1 && !me.stun;
    g.mark = g.move.clone().setY(1.63);
    force(ai, 1);
    step(9);
    checks.stun = me.stun > 0;
    reset();
    step(2);
    window.lab.arm();
    g.key = true;
    step(1);
    g.key = false;
    g.mark = g.move.clone().setY(1.63);
    force(ai, 1);
    step(24);
    checks.mirror = !me.stun && ai.stun > 0 && !g.mirror;
    reset();
    step(2);
    const dest = g.move.clone().set(0, 1.63, -29).project(cam);
    g.x = dest.x;
    g.y = dest.y;
    force(me, 4);
    step(20);
    checks.wizard =
      ai.slow > 0 &&
      forts[1].sim.blocks.every((b) => !b.frost && b.health === 1);
    reset();
    step(2);
    prepare();
    g.key = true;
    step(42);
    checks.base = me.ready && me.tier === 1;
    reset();
    select(0);
    me.chosen = 4;
    prepare();
    g.key = true;
    step(126);
    checks.meteor = me.ready && me.tier === 4;
    reset();
    step(2);
    force(me, 9);
    step(20);
    const f = forts[1].sim;
    checks.wet = f.blocks.some((b) => b.wet);
    force(me, 1);
    step(10);
    checks.conduct = f.blocks.some(
      (b) => b.kind === "core" && b.charge && b.health < 1,
    );
    checks.affinity = me.xp[1] >= 1;
    reset();
    step(2);
    force(ai, 0);
    step(22);
    const tower = forts[0].sim;
    const hot = () => tower.blocks.filter((b) => b.burn && !b.loose).length;
    const initial = hot();
    force(ai, 2);
    step(26);
    checks.spread = initial > 0 && hot() > initial;
    keys.add("ShiftLeft");
    force(me, 9);
    step(1);
    checks.cleanse = !hot() && tower.blocks.some((b) => b.wet);
    select(7);
    prepare();
    g.key = true;
    step(1);
    checks.immediate = g.channel && me.nextBeat > 0;
    g.key = false;
    step(11);
    checks.silenceStop = !g.channel && !me.chant;
    reset();
    step(2);
    window.lab.arm();
    g.key = true;
    step(1);
    g.key = false;
    step(18);
    checks.expire = !g.mirror && me.cd[5] > 0;
    reset();
    step(2);
    const { choose, unlocked } = await import("/game.ts");
    const { sky } = await import("/climate.ts");
    choose(9, 2);
    prepare();
    g.key = true;
    step(46);
    cast();
    step(24);
    checks.rain =
      sky.fields.some((x) => x.name === "Rain") &&
      forts[1].sim.blocks.some((b) => b.wet > 0);
    choose(2, 2);
    g.angle = Math.PI / 2;
    prepare();
    step(60);
    cast();
    step(4);
    checks.crosswind = sky.wind.x > 1;
    // This check requires two hits. A random AI Mirror cancels one.
    const previousAI = c.ai;
    c.ai = false;
    reset();
    g.training = false;
    step(2);
    force(me, 0);
    step(24);
    checks.locked = unlocked(me, 0) === 1;
    force(me, 0);
    step(23);
    checks.progress = unlocked(me, 0) === 2;
    c.ai = previousAI;
    g.training = true;
    reset();
    const damaged = [];
    for (const id of [0, 1, 2, 3]) {
      reset();
      step(2);
      me.id = id;
      me.ready = true;
      me.q = 1;
      cast();
      step(36);
      damaged.push(forts[1].sim.blocks.filter((x) => x.health < 1).length);
    }
    for (let i = 0; i < 4 && !g.result; i++) {
      me.ready = true;
      me.q = 1;
      cast();
      step(58);
    }
    step(150);
    const win = g.result;
    reset();
    g.training = false;
    c.meteorChance = 1;
    c.accuracy = 1;
    c.frequency = 3;
    step(150);
    const enemy = !!ai.chant || ai.cd.some((x) => x > 0);
    const a = forts[0].sim;
    for (let i = 0; i < 5 && a.cut < 0; i++)
      a.hit(a.blocks.find((b) => b.row === 8 && b.kind === "core").p, 3, 1);
    step(170);
    const loss = g.result;
    reset();
    renderer.render = render;
    return {
      checks,
      tone,
      power: ch.power,
      silence: quiet.power,
      stable,
      damaged,
      win,
      enemy,
      loss,
    };
  });
  console.log(report, errors);
  assert.ok(
    report.stable &&
      report.enemy &&
      report.power > 0.9 &&
      !report.silence &&
      Math.abs(report.tone.pitch - 180) < 4,
  );
  assert.ok(Object.values(report.checks).every(Boolean));
  assert.ok(report.damaged.every((n) => n > 0));
  assert.equal(report.win, "Victory");
  assert.equal(report.loss, "Defeat");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}

