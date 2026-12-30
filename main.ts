import { link, openRoom, hooks, leave, ready } from "./peer";
import { openMic, voiceFrame, muteOutput } from "./audio";
import {
  choose,
  unlocked,
  ward,
  slots,
  invoke,
  ritualProgress,
  inspect,
} from "./game";
import {
  rules,
  collection,
  remember,
  descriptions,
  schools,
  rituals,
} from "./config";
import { sky } from "./climate";
import { book, hymn, forms } from "./config";
import { self, tapParry, arm, rank, leading, form, phrase } from "./game";
import { speech } from "./speech";
import { keys, select, aimed, practice } from "./game";
import GUI from "lil-gui";
import { c, debug, spells, save, restore } from "./config";
import {
  db,
  manual,
  threshold,
  start,
  silence,
  live,
  listen,
  calibrate,
  sound,
} from "./audio";
import {
  game as g,
  frame,
  me,
  ai,
  forts,
  reset,
  resetTower,
  prepare,
  finish,
  cast,
} from "./game";
const $ = (id: string) => document.getElementById(id)!;
const page = $("page"),
  hud = $("hud"),
  shade = $("shade"),
  canvas = document.querySelector("canvas")!;
let score = [0, 0],
  paused = false,
  calibrating = false;
function button(name: string, fn: () => void, cls = "") {
  const el = document.createElement("button");
  el.textContent = name;
  el.className = cls;
  el.onclick = fn;
  page.append(el);
}
function show(title = "") {
  shade.hidden = false;
  hud.hidden = true;
  shade.classList.toggle("sub", !!title);
  page.innerHTML = title ? "<h2>" + title + "</h2>" : "";
}
function menu() {
  paused = false;
  g.home = true;
  g.playing = false;
  show();
  button("Duel", () => begin(false), "major");
  button("Private duel", multiplayer);
  button("Training", () => begin(true));
  button("Grimoire", grimoire, "minor");
  page.insertAdjacentHTML("beforeend", "<hr>");
  options();
}
function options() {
  button(
    live() ? "Microphone • Ready" : "Microphone Calibration",
    microphone,
    "minor",
  );
  button("Spellbook", spellbook, "minor");
  button("Settings", settings, "minor");
  button("Controls", controls, "minor");
}
function back() {
  inLobby ? lobby() : paused ? pause() : menu();
}
function spellbook() {
  show("Spellbook");
  const effects = [
    [
      "Ignite masonry. Wind spreads the blaze.",
      "Burn and disrupt focus.",
      "Thaw ice and dry stone.",
      "Longer burns.",
    ],
    [
      "Drench stone for Lightning or Frost.",
      "Soak for a stronger stun or slow.",
      "Douse flames. Leaves stone wet.",
      "Shorter burns, increased conductivity.",
    ],
    [
      "Freeze stone for Wind or Fire to shatter.",
      "Slow movement and chanting.",
      "Brace cracks with brittle ice.",
      "Slower burn damage, greater brittleness.",
    ],
    [
      "Strike iron through the shell.",
      "Interrupt a chant and stun.",
      "Ground charge before a Fire hit.",
      "Deeper arcs, increased conductivity.",
    ],
    [
      "Push rubble or fan a blaze.",
      "Knock the caster back.",
      "Dry wet masonry.",
      "Faster movement and steadier footing.",
    ],
    [
      "Drain strength to mend your tower.",
      "Suppress the rival’s affinity.",
      "Restore pillars and stone.",
      "Passively rebuild stone.",
    ],
  ];
  const text = (i: number) => {
    const id = book[i],
      s = spells[id],
      info = effects[i];
    page.innerHTML =
      "<h2>" +
      s.name +
      "</h2><small>" +
      s.words.replaceAll(" ", " · ") +
      "</small><p>" +
      (forms[id]
        ?.map((name, j) => name + " · " + descriptions[id][j])
        .join("<br>") || "Keep chanting to sustain. X ends the verse.") +
      "</p>" +
      ["Stone", "Wizard", "Shift · Home", "Affinity"]
        .map(
          (title, k) =>
            "<p><small>" + title + "</small><br>" + info[k] + "</p>",
        )
        .join("");
    button("‹ Previous", () => text((i + 5) % 6), "minor");
    button("Next school ›", () => text((i + 1) % 6), "minor");
    button("Back", back);
  };
  text(0);
}
function controls() {
  show("Controls");
  page.innerHTML +=
    "<p>Break the stone shell, then strike exposed pillars until the tower falls.</p><p>WASD · Move &nbsp; Wheel · Zoom<br>Q / E · Orbit in inspection<br>1 – 5 · Pick a school or say its name<br>Hold right mouse &nbsp; Start chanting<br>Speak each beat or tap / hold F<br>Repeat number / arrows · Cycle forms<br>Shift · Target home &nbsp; B · Wind direction<br>Hold V · Talk<br>M / N · Your voice / Rival audio<br>Q + VEK or F · Mirror for one second<br>E · Turn &nbsp; X · End channel<br>Mouse &nbsp; Aim &nbsp; · &nbsp; Left click &nbsp; Cast<br>Space &nbsp; Ward for 3 seconds<br>R &nbsp; Restart &nbsp; · &nbsp; Esc &nbsp; Pause<br>Backtick &nbsp; Tuning panel</p>";
  button("Back", back);
}
function settings() {
  show("Settings");
  function field(key: keyof typeof c, name: string, list?: string[], max = 1) {
    const l = document.createElement("label");
    l.textContent = name;
    const el = list
      ? document.createElement("select")
      : document.createElement("input");
    if (list)
      el.innerHTML = list.map((x) => "<option>" + x + "</option>").join("");
    if (el instanceof HTMLInputElement) {
      el.type = typeof c[key] === "boolean" ? "checkbox" : "range";
      el.min = "0";
      el.max = String(max);
      el.step = ".01";
      el.checked = !!c[key];
    }
    el.value = String(c[key]);
    el.oninput = () => {
      Object.assign(c, {
        [key]: list
          ? el.value
          : el instanceof HTMLInputElement && el.type === "checkbox"
            ? el.checked
            : +el.value,
      });
      save();
    };
    l.append(el);
    page.append(l);
  }
  field("difficulty", "Opponent", ["Novice", "Adept", "Archmage"]);
  field("bestOfThree", "Best of three");
  field("mode", "Chant assist", ["Forgiving", "Rhythmic", "Advanced"]);
  field("names", "Speak spell names");
  field("volume", "Master volume");
  field("shake", "Camera shake");
  field("sensitivity", "Mic sensitivity", undefined, 3);
  page.insertAdjacentHTML(
    "beforeend",
    "<small>Use headphones for monitoring</small>",
  );
  field("monitor", "Voice monitoring");
  field("reverb", "Reverb");
  field("echo", "Echo");
  field("pitch", "Lower voice");
  field("resonance", "Resonance");
  button("Back", back);
}
function microphone() {
  show("Microphone");
  page.innerHTML += `
  <p>Local processing. Casting audio is shared only when you opt in for a duel. Use headphones for voice monitoring.</p>
  <p id="msg">${live() ? "Mic connected. Speak to test the trigger." : "Choose Calibrate, then wait for the speaking prompt."}</p>
  <div id="signal" hidden>
  <div id="micbar"><div id="level"></div><i id="marker"></i></div>
  <small id="reading"></small>
  <label>Voice trigger <input id="trigger" type="range" min="-96" max="0" step="1"></label>
  <p id="guide">Set the gold line above room noise and below your voice. Choose Back when speech lights up.</p>
  </div>`;
  const slider = $("trigger") as HTMLInputElement;
  slider.value = String(threshold());
  slider.oninput = () => manual(+slider.value);
  button("Calibrate", async () => {
    if (calibrating) return;
    calibrating = true;
    slider.disabled = true;
    $("msg").textContent = "Connecting to microphone…";
    try {
      const clear = await calibrate((s) => ($("msg").textContent = s));
      slider.value = String(threshold());
      $("msg").textContent = clear
        ? "Ready · Try speaking, then choose Back."
        : "Mic connected. Speech was hard to separate from room noise. Adjust the trigger below or retry.";
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      $("msg").textContent =
        name === "NotAllowedError"
          ? "Microphone access blocked. Allow access for this site, then retry."
          : name === "NotFoundError"
            ? "No microphone found. Connect one and retry."
            : name === "NotReadableError"
              ? "Mic unavailable. Check your input device and retry."
              : "Could not start audio. Check your microphone connection and retry.";
    }
    slider.disabled = false;
    calibrating = false;
  });
  button("Use keyboard", () => {
    if (!calibrating) {
      silence();
      back();
    }
  });
  button("Back", () => {
    if (!calibrating) back();
  });
}
function lock() {
  if (document.pointerLockElement || !gui._hidden) return;
  try {
    canvas.requestPointerLock()?.catch(() => {});
  } catch {}
}
function play() {
  cards();

  start();
  g.home = false;
  paused = false;
  g.playing = true;
  shade.hidden = true;
  hud.hidden = false;
  $("regen").hidden = !g.training;
  $("regen").textContent = "T · Restore target";
  $("drill").hidden = !g.training;
  if (!link.active) lock();
}
function begin(training: boolean, keep = false) {
  if (!keep) score = [0, 0];
  g.training = training;
  reset();
  play();
}
function stop() {
  releaseTalk();
  g.playing = false;
  keys.clear();
  speech.enabled = false;
  speech.command = -1;
  g.key = false;
  document.exitPointerLock();
}
function pause() {
  if (link.active) {
    muteOutput();
    g.key = false;
    link.mode = 0;
    releaseTalk();
    keys.clear();
    onlineMenu = true;
    shade.hidden = false;
    show("Duel live");
    page.innerHTML += "<p>The match continues. Your voice is muted.</p>";
    button("Return", () => {
      onlineMenu = false;
      play();
      lock();
    });
    button("Leave duel", () => {
      leave();
      stop();
      reset();
      onlineMenu = false;
      menu();
    });
    return;
  }
  paused = true;
  stop();
  show("Paused");
  button("Resume", play, "major");
  button("Restart", () => begin(g.training));
  options();
  button("Main menu", () => {
    reset();
    menu();
  });
}
function report() {
  const missing = forts[1].sim.blocks.filter((b) => b.loose).length;
  const text =
    Math.round(g.t) +
    "s · " +
    me.uses +
    " casts · " +
    me.combos +
    " combos · " +
    missing +
    " rival stones lost";
  if (!g.training) {
    for (const id of schools)
      for (let i = 1; i < unlocked(me, id); i++)
        if (!collection.discoveries.includes(forms[id][i]))
          collection.discoveries.push(forms[id][i]);
    localStorage.lastDuel = text;
    remember();
  }
  return text;
}
function result() {
  stop();
  muteOutput();
  if (!g.training) {
    collection.rounds++;
    if (g.result === "Victory") collection.wins++;
    remember();
  }
  const summary = report();
  if (link.active) {
    if (g.result !== "Draw") score[g.result === "Victory" ? 0 : 1]++;
    onlineMenu = false;
    link.active = false;
    link.status =
      g.result +
      " · " +
      (link.best
        ? score.join(" – ") +
          (Math.max(...score) >= 2 ? " · Match over" : "") +
          " · "
        : "") +
      summary;
    inLobby = true;
    lobby();
    return;
  }
  if (g.result !== "Draw") score[g.result === "Victory" ? 0 : 1]++;
  const best = c.bestOfThree && !g.training,
    more = best && Math.max(...score) < 2;
  show(g.result);
  page.insertAdjacentHTML("beforeend", "<small>" + summary + "</small>");
  page.innerHTML +=
    "<p>" +
    (best
      ? score.join(" &nbsp; ✦ &nbsp; ")
      : g.result === "Victory"
        ? "The rival tower has fallen."
        : g.result === "Draw"
          ? "Both towers have fallen."
          : "Your tower has fallen.") +
    "</p>";
  button(
    more ? "Next round" : "Restart",
    () => begin(g.training, more),
    "major",
  );
  button("Main menu", () => {
    reset();
    menu();
  });
}
$("fs").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("regen").onclick = () => resetTower(1);
const gui = new GUI({ title: "Radbot • Tuning" });
gui.hide();
gui.add(rules, "all");
gui.add(rules, "energy");
gui.add(rules, "step", 1, 5, 1);
for (const [label, keys] of Object.entries({
  Chant:
    "sensitivity tolerance minimum pitchTolerance duration power monitor reverb echo pitch resonance",
  Structure: "stone bond support gravity mass threshold maxBodies",
  Opponent: "ai aggression accuracy frequency meteorChance",
  Scene: "distance shake slowMotion bloom particles light",
})) {
  const folder = gui.addFolder(label).close();
  for (const k of keys.split(" ")) {
    const ctrl = folder.add(c as any, k);
    if (k !== "ai")
      ctrl
        .min(
          [
            "duration",
            "mass",
            "bond",
            "stone",
            "support",
            "frequency",
            "aggression",
          ].includes(k)
            ? 0.1
            : k === "distance"
              ? 3
              : 0,
        )
        .max(
          (
            {
              maxBodies: 300,
              gravity: 40,
              threshold: 20,
              distance: 12,
              pitchTolerance: 12,
              slowMotion: 0.85,
            } as any
          )[k] || ("monitor minimum accuracy meteorChance".includes(k) ? 1 : 3),
        )
        .step(k === "maxBodies" ? 1 : 0.01);
  }
}
for (const s of spells) {
  const folder = gui.addFolder(s.name).close();
  for (const k of ["damage", "radius", "speed", "force", "cooldown", "time"])
    folder.add(
      s as any,
      k,
      k === "cooldown" ? 0 : 0.1,
      k === "time" ? 12 : 60,
      0.1,
    );
}
for (const k of Object.keys(debug)) gui.add(debug as any, k);
const actions = {
  player: () => resetTower(0),
  target: () => resetTower(1),
  restart: reset,
  charge: () => {
    me.chant = null;
    me.q = 1;
    me.ready = true;
  },
  exportJSON: () => {
    save();
    const a = document.createElement("a");
    a.href =
      "data:application/json," + encodeURIComponent(localStorage.wizardConfig);
    a.download = "tower.json";
    a.click();
  },
  importJSON: () => {
    const el = document.createElement("input");
    el.type = "file";
    el.onchange = async () => {
      try {
        restore(await el.files![0].text());
        save();
        gui.controllersRecursive().forEach((x) => x.updateDisplay());
      } catch {
        alert("Invalid configuration");
      }
    };
    el.click();
  },
};
for (const k of Object.keys(actions)) gui.add(actions as any, k);
gui.onChange(save);
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && g.playing && gui._hidden) pause();
};
let temporaryMic = false,
  requestingMic = false;
function releaseTalk() {
  if (!keys.delete("KeyV")) return;
  muteOutput();
  if (temporaryMic) {
    silence();
    temporaryMic = false;
  }
}
async function talk() {
  keys.add("KeyV");
  if (live() || requestingMic) return;
  requestingMic = true;
  try {
    await openMic(true);
    if (keys.has("KeyV") && link.active && g.playing && !onlineMenu)
      temporaryMic = true;
    else silence();
  } catch {
    keys.delete("KeyV");
    g.notice = "Microphone unavailable · Check browser permission";
    g.noticeTime = 4;
  } finally {
    requestingMic = false;
  }
}
document.onkeydown = (e) => {
  if (e.repeat || onlineMenu || e.target instanceof HTMLInputElement) return;
  if (link.active && g.playing && e.code === "KeyV") {
    void talk();
    return;
  }
  if (link.active && e.code === "KeyM") {
    releaseTalk();
    link.mode = link.mode ? 0 : live() ? 1 : 0;
    muteOutput();
    return;
  }
  if (link.active && e.code === "KeyN") {
    link.muted = !link.muted;
    return;
  }
  if (link.connected && ["Backquote", "KeyR"].includes(e.code)) return;
  if (e.code === "Backquote") {
    gui.show(gui._hidden);
    if (!gui._hidden) document.exitPointerLock();
    else if (g.playing) lock();
    return;
  }
  if (e.code === "KeyR" && (g.playing || g.result)) {
    begin(g.training, !!g.result && c.bestOfThree && Math.max(...score) < 2);
    return;
  }
  if (!g.playing) return;
  if (e.code === "Escape") {
    if (document.pointerLockElement) document.exitPointerLock();
    else pause();
    return;
  }
  keys.add(e.code);
  if (!g.zoom && e.code === "KeyQ") {
    arm();
    if (g.key) tapParry();
  }
  if (!g.zoom && e.code === "KeyE" && !me.stun) {
    select(6);
    g.auto = true;
  }
  if (+e.key >= 1 && +e.key <= slots().length) {
    const id = slots()[+e.key - 1];
    choose(
      id,
      undefined,
      g.expanded && g.openUntil > g.t && id === me.id ? 1 : 0,
    );
  }
  if (e.key.startsWith("Arrow"))
    choose(
      me.id,
      undefined,
      ["ArrowRight", "ArrowUp"].includes(e.key) ? 1 : -1,
    );
  if (e.code === "KeyB") g.angle = (g.angle + Math.PI / 2) % (Math.PI * 2);
  if (e.code === "KeyI") invoke(0);
  if (e.code === "KeyO") invoke(1);
  if (e.code === "KeyP") invoke(2);
  if (e.code === "KeyG") practice(false);
  if (e.code === "KeyH") practice(true);
  if (e.code === "KeyZ") {
    g.zoom = g.zoom ? 0 : 1;
    g.orbit = 0;
  }
  if (e.code === "KeyX" && me.chant) {
    finish();
  }
  if (e.code === "KeyT" && g.training) resetTower(1);
  if (e.code === "KeyF") {
    g.key = true;
    if (g.parry) {
      tapParry();
      return;
    }
    if (!g.parry && !me.chant && !me.ready) prepare();
  }
  if (e.code === "Space") ward();
};
canvas.onwheel = (e) => {
  if (g.playing) {
    e.preventDefault();
    g.zoom = Math.min(1, Math.max(0, g.zoom + Math.sign(e.deltaY) * 0.125));
    if (!g.zoom) g.orbit = 0;
  }
};
document.onkeyup = (e) => {
  if (e.code === "KeyV") releaseTalk();
  keys.delete(e.code);
  if (e.code === "KeyF") g.key = false;
};
window.onblur = () => {
  if (link.active) {
    g.key = false;
    releaseTalk();
    keys.clear();
    muteOutput();
    link.mode = 0;
  } else if (g.playing) pause();
};
document.oncontextmenu = (e) => e.preventDefault();
canvas.onmousedown = (e) => {
  if (!g.playing || onlineMenu) return;
  if (link.active && !document.pointerLockElement) lock();
  if (e.button === 2) prepare();
  if (e.button === 0) {
    if (g.zoom > 0.8) {
      g.zoom = g.orbit = 0;
      return;
    }
    cast();
  }
};
document.onmouseup = (e) => {
  if (g.playing && !onlineMenu && e.button === 2) finish();
};
document.onmousemove = (e) => {
  if (!g.playing) return;
  if (document.pointerLockElement) {
    g.x = Math.max(
      -0.98,
      Math.min(0.98, g.x + (e.movementX * 1.6) / innerWidth),
    );
    g.y = Math.max(
      -0.94,
      Math.min(0.94, g.y - (e.movementY * 1.6) / innerHeight),
    );
  } else if (e.target === canvas) {
    g.x = (e.clientX * 2) / innerWidth - 1;
    g.y = 1 - (e.clientY * 2) / innerHeight;
  }
};
const paths = [
  "M23 2Q26 13 34 20Q46 38 24 45Q1 41 9 21L15 26Q13 13 23 2ZM24 22Q11 40 24 43Q35 38 24 22",
  "M28 2L7 28H21L17 46L41 17H26Z",
  "M4 16H30C44 16 39 2 30 7M1 23H40M7 30H30C43 30 40 44 29 40",
  "M5 31L10 21L43 3L30 35L22 42H12ZM15 27L21 24L26 31L21 37H14L11 32ZM4 16L22 6M37 34L44 18",
  "M24 3V45M5 13L43 35M5 35L43 13M16 7L24 14L32 7M16 41L24 34L32 41M5 21L14 18L13 9M35 39L34 30L43 27",
  "M24 4L41 11V23Q40 36 24 44Q8 36 7 23V11ZM33 29V23H15M22 16L15 23L22 30",
  "M7 22A17 17 0 1 1 12 36M2 15L7 23L16 18M24 13L31 31L24 28L17 31Z",
  "M18 5H30V17H42V30H30V43H18V30H6V17H18Z",
  "M24 3Q6 22 9 32Q24 55 39 32Q42 22 24 3ZM15 27H22L25 18L29 31L33 26",
];
paths.push("M24 3Q15 15 10 24A15 15 0 1 0 38 24Q35 17 24 3ZM15 29Q15 36 23 37");
function cards() {
  const list = [...slots(), 5, 6];
  $("cards").innerHTML = list
    .map((id, i) => {
      const s = spells[id];
      return (
        '<div class="card"><b>' +
        (id === 5 ? "Q" : id === 6 ? "E" : i + 1) +
        '</b><svg viewBox="0 0 48 48"><path stroke-width="2.3" stroke="#' +
        s.color.toString(16) +
        '" fill="none" d="' +
        paths[id] +
        '"/></svg>' +
        s.name +
        "<i></i><em></em></div>"
      );
    })
    .join("");
}
const map = Array.from({ length: 75 }, () => {
  const el = document.createElement("i");
  $("map").append(el);
  return el;
});
let refresh = 0;
function towerPanel() {
  const f = forts[0].sim;
  const bins = map.map(() => ({
    total: 0,
    strength: 0,
    ice: false,
    burn: false,
    wet: false,
    charge: false,
  }));
  let lost = 0,
    cores = 0,
    total = 0,
    damage = 0;
  for (const b of f.blocks) {
    if (!b.row || b.row > 15) continue;
    const core = b.kind === "core";
    const quadrant =
      (Math.round((Math.atan2(b.p.x, -b.p.z) * 2) / Math.PI) + 4) % 4;
    const bin = bins[(15 - b.row) * 5 + (core ? 4 : quadrant)];
    bin.total++;
    bin.strength += b.loose ? 0 : b.health;
    bin.ice ||= !!b.frost;
    bin.burn ||= !!b.burn;
    bin.wet ||= !!b.wet;
    bin.charge ||= !!b.charge;
    if (b.loose) lost++;
    else if (b.health < 0.999) damage++;
    if (core) {
      total++;
      if (!b.loose) cores++;
    }
  }
  let worst = 1;
  for (let i = 0; i < 75; i++) {
    const b = bins[i],
      v = b.total ? b.strength / b.total : 1;
    map[i].style.background = b.burn
      ? "#ff561a"
      : b.charge
        ? "#ca9aff"
        : b.wet
          ? "#378eff"
          : b.ice
            ? "#60dfff"
            : v < 0.26
              ? "#e64238"
              : v < 0.6
                ? "#ef8840"
                : v < 0.96
                  ? "#ffcf76"
                  : "#83caba";
    if (i % 5 === 0) {
      const row = bins.slice(i, i + 5);
      worst = Math.min(
        worst,
        row.reduce((n, x) => n + x.strength, 0) /
          row.reduce((n, x) => n + x.total, 0),
      );
    }
  }
  $("condition").textContent =
    f.cut >= 0
      ? "Collapsing"
      : worst === 1
        ? "Intact"
        : "Weakest floor · " + Math.round(worst * 100) + "%";
  $("detail").innerHTML =
    lost +
    " lost · " +
    damage +
    " cracked<br>Supports " +
    cores +
    " / " +
    total +
    "<br>" +
    [
      bins.some((x) => x.burn) ? "Burning" : "",
      bins.some((x) => x.wet) ? "Wet" : "",
      bins.some((x) => x.charge) ? "Charged" : "",
      bins.some((x) => x.ice) ? "Frozen" : "",
    ]
      .filter(Boolean)
      .join(" · ");
}
const tips = [
  "Ignite stone · Wind spreads fire",
  "Pierce supports",
  "Push loose stones",
  "Crush a wide area",
  "Freeze stone for a stronger hit",
  "Reflect the next attack",
  "Rotate your tower 90°",
  "Drain stone · Shift to mend",
  "Keep chanting to steal masonry",
  "Soak · Follow with lightning or frost",
];
function statusPanel() {
  const list = forms[me.id] || [],
    max = unlocked(me, me.id);
  const b = inspect();
  const conditions = (bs: (typeof forts)[0]["sim"]["blocks"]) =>
    [
      ["burn", "Fire"],
      ["wet", "Wet"],
      ["frost", "Ice"],
      ["charge", "Charge"],
    ]
      .map(([key, label]) => {
        const values = bs
          .filter((x) => !x.loose)
          .map((x) => Number(x[key as keyof typeof x]))
          .filter((x) => x > 0);
        return values.length
          ? label + " " + Math.ceil(Math.max(...values)) + "s"
          : "";
      })
      .filter(Boolean)
      .join(" · ");
  const active = conditions(forts[1].sim.blocks);
  $("debuff").innerText = active ? "Rival · " + active : "";
  $("focus").innerText =
    b && !aimed() && !self() && !g.zoom
      ? (b.kind === "core"
          ? "Iron"
          : b.weight > 1.1
            ? "Heavy stone"
            : "Stone") +
        " " +
        Math.ceil(b.health * 100) +
        "% " +
        conditions([b]) +
        "\n" +
        (b.wet
          ? "Lightning / Frost"
          : b.burn
            ? "Wind spreads fire"
            : b.frost
              ? "Shatter · Fire / Wind"
              : b.charge
                ? "Overheat · Fire"
                : "")
      : "";
  $("focus").style.left = Math.min(80, 52 + g.x * 50) + "%";
  $("focus").style.top = Math.min(75, 49 - g.y * 50) + "%";
  $("evolve").innerHTML =
    g.expanded && g.openUntil > g.t
      ? list
          .map(
            (v, i) =>
              '<span class="' +
              (i === me.chosen - 1 ? "picked" : "") +
              '">' +
              v +
              "<small>" +
              (i >= max
                ? Math.ceil(i * rules.step - me.xp[me.id]) + " more"
                : (spells[me.id].time + [0, 0.94, 2.1, 4.15][i]).toFixed(1) +
                  "s") +
              "</small></span>",
          )
          .join("")
      : "";
  const wind = sky.wind.length();
  $("weather").innerText = [
    ...new Set(sky.fields.map((f) => f.name + " " + Math.ceil(f.life) + "s")),
    wind
      ? "Wind " +
        (Math.abs(sky.wind.x) > 1
          ? sky.wind.x > 0
            ? "→"
            : "←"
          : sky.wind.z > 0
            ? "↓"
            : "↑")
      : "",
    sky.heat > 0.2 ? "Hot" : sky.heat < -0.2 ? "Freezing" : "",
    sky.humidity > 0.3 ? "Humid" : "",
    sky.charge > 0.3 ? "Charged" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  $("rites").innerText = rituals
    .map((r, i) => {
      const state = ritualProgress(me, i);
      return state.every(Boolean) && r.req.every((id) => slots().includes(id))
        ? "IOP"[i] + " · " + r.name
        : "";
    })
    .filter(Boolean)
    .join(" · ");
  $("selected").innerText =
    form(me) +
    (rules.energy ? " · " + me.energy[me.id].toFixed(1) + " energy" : "") +
    (me.id === 2
      ? " · B " + ["↑", "→", "↓", "←"][Math.round((g.angle * 2) / Math.PI) % 4]
      : "");
  Array.from($("cards").children).forEach((el, i) => {
    const id = slots()[i];
    el.classList.toggle(
      "combo",
      !!(
        b &&
        ((b.burn && id === 2) ||
          (b.wet && (id === 1 || id === 4)) ||
          (b.frost && (id === 0 || id === 2)) ||
          (b.charge && id === 0))
      ),
    );
  });
}
function draw(broadcast = false) {
  if (performance.now() > refresh) {
    towerPanel();
    refresh = performance.now() + 120;
  }
  hud.classList.toggle("inspect", g.zoom > 0.8);
  const locked = aimed() && !self() && me.id !== 6;
  const lead = leading(me)[0],
    level = rank(me, lead);
  const passives = [
    "Longer burns",
    "Deeper arcs",
    "Faster movement",
    "",
    "Slower fire damage",
    "",
    "",
    "Passive repair",
    "",
    "Fire resistance",
  ];
  const opponent = leading(ai)[0];
  $("aim").classList.toggle("locked", locked);
  $("news").innerText = [
    level
      ? spells[lead].name +
        " " +
        ["", "I", "II", "III", "IV"][level] +
        " · " +
        passives[lead]
      : "Unattuned",
    rank(me, leading(me)[1])
      ? "Secondary · " +
        spells[leading(me)[1]].name +
        " " +
        rank(me, leading(me)[1])
      : "",
    rank(ai, opponent)
      ? "Rival · " + spells[opponent].name + " " + rank(ai, opponent)
      : "",
    me.slow ? "Slowed" : me.wet ? "Soaked" : me.burning ? "Disrupted" : "",
    g.mirror ? "Mirror · " + g.mirror.toFixed(1) + "s" : "",
    ai.stun ? "Rival stunned · " + ai.stun.toFixed(1) + "s" : "",
    g.noticeTime ? g.notice : "",
    g.zoom > 0.8
      ? "Z · Return to duel"
      : self() && me.id !== 6
        ? "Home · " +
          [
            "Thaw",
            "Ground charge",
            "Dry",
            "",
            "Bind stone",
            "",
            "",
            "Mend",
            "",
            "Extinguish",
          ][me.id]
        : locked
          ? "Wizard · " +
            [
              "Burn",
              "Interrupt",
              "Displace",
              "",
              "Slow",
              "",
              "",
              "Dispel",
              "",
              "Soak",
            ][me.id]
          : descriptions[me.id]?.[me.chosen - 1] || tips[me.id],
  ]
    .filter(Boolean)
    .join("\n");

  statusPanel();
  const ch = me.chant,
    s = spells[me.id];
  $("aim").style.left = (1 + g.x) * 50 + "%";
  $("aim").style.top = (1 - g.y) * 50 + "%";
  $("mode").textContent = link.active
    ? link.latency +
      " ms · " +
      (keys.has("KeyV")
        ? broadcast
          ? "V TALKING"
          : "Allow mic"
        : "Hold V to talk") +
      " · M " +
      (link.mode === 2 ? "Open mic" : link.mode ? "Cast voice" : "Off") +
      " · N " +
      (link.muted ? "Silent" : "Hear rival")
    : g.training
      ? "Training"
      : c.difficulty + " • Duel";
  $("ward").textContent = g.shield
    ? "Ward active"
    : g.ward
      ? "Ward · " + Math.ceil(g.ward) + "s"
      : "Space · Ward";
  $("warn").textContent = ai.chant
    ? "Rival summoning " +
      (forms[ai.id]?.[ai.goal - 1] || spells[ai.id].name) +
      "  •  " +
      Math.max(0, Math.ceil(ai.chant.duration - ai.chant.time))
    : "";
  if (g.mark)
    $("warn").textContent = "Move now · " + spells[ai.id].name + " targets you";
  if (g.impact) $("warn").textContent = g.impact + " · Q + VEK / F";
  if (me.stun) $("warn").textContent = "Stunned · " + me.stun.toFixed(1) + "s";
  $("hint").textContent = g.parry
    ? "VEK! · Speak or tap F now"
    : g.channel
      ? (self() ? "Mend" : locked ? "Dispel" : "Drain") +
        " · Sustain voice · X to stop"
      : me.ready
        ? "Left click  ·  Unleash " + form(me)
        : ch && me.tier
          ? form(me) +
            " · Click to cast or chant for " +
            forms[me.id]?.[me.tier]
          : ch
            ? (live() ? "Chant" : "Tap or hold F") + " on the beat"
            : !debug.free && me.cd[me.id]
              ? "Recovering  ·  Select another spell"
              : g.auto
                ? "Chant or hold F to begin"
                : "Hold right mouse  ·  Begin chant";
  $("words").innerHTML = phrase(me)
    .split(" ")
    .map(
      (w, i) =>
        '<span class="' +
        (me.ready || (ch?.score[i] || 0) > 0.35
          ? "hit"
          : ch && Math.floor(ch.beat) === i
            ? "now"
            : "") +
        '">' +
        w +
        (c.mode === "Advanced" ? (i % 2 ? " ↑" : " ↓") : "") +
        "</span>",
    )
    .join("");
  $("words").classList.toggle("flow", g.channel);
  if (g.channel && ch) {
    const phase = ch.time / 0.56;
    $("words").innerHTML = Array.from({ length: 9 }, (_, i) => {
      const n = Math.floor(phase) + i - 3,
        offset = n - phase;
      return (
        '<span class="' +
        (i === 3 ? "now" : "") +
        '" style="left:' +
        (50 + (offset + 0.5) * 17) +
        '%">' +
        (n < 0 ? "" : hymn[n % hymn.length]) +
        "</span>"
      );
    }).join("");
  }
  $("track").children[0].setAttribute("style", "width:" + me.q * 100 + "%");
  $("track").children[1].setAttribute(
    "style",
    "left:" +
      (g.channel ? 0.5 : ch ? ch.time / ch.duration : me.ready ? 1 : 0) * 100 +
      "%",
  );
  if ($("cards").childElementCount !== slots().length + 2) cards();
  Array.from($("cards").children).forEach((el, i) => {
    i = [...slots(), 5, 6][i];
    el.classList.toggle("selected", i === me.id || (i === 5 && !!g.parry));
    el.querySelector("em")!.style.cssText =
      "width:" +
      Math.min(100, me.xp[i] * 12.5) +
      "%;background:#" +
      spells[i].color.toString(16);
    const tag = el.querySelector("i")!;
    tag.hidden = !me.cd[i] || debug.free;
    tag.textContent = Math.ceil(me.cd[i]) + "s";
  });
  $("input").textContent =
    (live()
      ? (c.names ? speech.state + " · " : "") +
        "Mic " +
        "▮".repeat(Math.ceil(g.intensity * 8))
      : "F · Keyboard chant") +
    "   /   " +
    c.mode +
    "   /   Shift · Self   /   Esc · Pause";
}
let last = performance.now(),
  fps = 60;
function animate(t: number) {
  const delta = (t - last) / 1000;
  last = t;
  fps += 0.05 * (1 / Math.max(0.001, delta) - fps);
  frame(Math.min(0.09, delta));
  const broadcast =
    link.active &&
    g.playing &&
    !onlineMenu &&
    !!live() &&
    (keys.has("KeyV") ||
      (!!link.mode &&
        document.visibilityState === "visible" &&
        (link.mode === 2 || !!me.chant || g.parry > 0)));
  voiceFrame(broadcast, link.muted, me.q, me.id, -g.x);
  if (g.playing) {
    draw(broadcast);
    if (g.result) result();
  } else if ($("level")) {
    $("signal").hidden = !live();
    if (live()) {
      const { rms, intensity } = listen();
      const strength = db(rms),
        active = intensity >= c.minimum && rms > 0;
      $("level").style.width = ((96 + strength) * 100) / 96 + "%";
      $("level").style.background =
        active && !calibrating ? "#6bffc1" : "#a0a5bd";
      $("marker").style.left = ((96 + threshold()) * 100) / 96 + "%";
      $("reading").textContent =
        (rms === 0 ? "No input" : Math.round(strength) + " dB") +
        (calibrating ? "" : active ? " · Voice detected" : " · Below trigger");
      $("guide").textContent = calibrating
        ? "Measuring your microphone…"
        : rms === 0
          ? "If the bar stays empty while speaking, check mute and the browser’s input device."
          : "Set the gold line above room noise and below your voice. Choose Back when speech lights up.";
    }
  }
  $("stats").textContent = debug.stats
    ? Math.round(fps) +
      " FPS • " +
      forts.map((f) => f.sim.active).join(" / ") +
      " active"
    : "";
  requestAnimationFrame(animate);
}
if (import.meta.env.DEV)
  Object.assign(window, {
    lab: {
      me,
      ai,
      g,
      forts,
      frame,
      reset,
      cast,
      keys,
      arm,
      practice,
      select,
      prepare,
      finish,
      c,
      debug,
    },
  });
let inLobby = false,
  onlineMenu = false;
function multiplayer() {
  if (location.port === "4173" || location.port === "5178") {
    location.href = "http://127.0.0.1:4180/" + location.hash;
    return;
  }
  show("Private duel");
  page.innerHTML +=
    "<p>Create a room, then send the invitation to one friend. Keep this tab open during play.</p>";
  button(
    "Host duel",
    () => {
      inLobby = true;
      openRoom();
      lobby();
    },
    "major",
  );
  if (/^[0-9a-f]{32}$/.test(link.invited))
    button("Join invitation", () => {
      inLobby = true;
      openRoom(link.invited);
      lobby();
    });
  button("Back", menu);
}
function lobby() {
  show("Private duel");
  const label = document.createElement("p");
  label.textContent = link.status;
  page.append(label);
  if (link.url && !link.connected) {
    const box = document.createElement("input");
    box.className = "invite";
    box.value = link.url;
    box.readOnly = true;
    box.onclick = () => box.select();
    page.append(box);
    if (["127.0.0.1", "localhost"].includes(location.hostname))
      page.insertAdjacentHTML(
        "beforeend",
        "<small>Local invitation · Open on this computer only</small>",
      );
    button("Copy invitation", async () => {
      try {
        await navigator.clipboard.writeText(link.url);
        label.textContent = "Copied · Waiting for your friend";
      } catch {
        box.select();
      }
    });
  }
  if (link.host && !link.ready) {
    button(
      link.all ? "All forms unlocked" : "Earn forms in play",
      () => {
        link.all = !link.all;
        lobby();
      },
      "minor",
    );
    button(
      link.best ? "Best of three" : "Single round",
      () => {
        link.best = !link.best;
        lobby();
      },
      "minor",
    );
  }
  if (link.connected) {
    page.insertAdjacentHTML(
      "beforeend",
      "<small>" +
        (link.other ? "Rival ready" : "Waiting for rival") +
        "</small>",
    );
    if (!link.ready) button("Ready", ready, "major");
    else page.insertAdjacentHTML("beforeend", "<p>You are ready</p>");
  }
  page.insertAdjacentHTML(
    "beforeend",
    "<p>Headphones recommended. Voice goes directly to your rival with magical effects. Hold V to talk during play. M toggles casting audio. N mutes your rival.</p>",
  );
  button(
    live() ? "Microphone • Ready" : "Microphone Calibration",
    microphone,
    "minor",
  );
  if (live())
    button(
      [
        "Voice off · Enable casts",
        "Casts only · Enable open mic",
        "Open mic · Turn off",
      ][link.mode],
      () => {
        link.mode = (link.mode + 1) % 3;
        lobby();
      },
    );
  button("Leave room", () => {
    leave();
    inLobby = false;
    menu();
  });
}
hooks.refresh = () => {
  if (inLobby && !calibrating && !$("msg")) lobby();
};
hooks.begin = () => {
  inLobby = false;
  onlineMenu = false;
  gui.hide();
  begin(false, link.round > 1 && link.best && Math.max(...score) < 2);
};
hooks.lost = () => {
  stop();
  onlineMenu = false;
  inLobby = false;
  show("Connection ended");
  const p = document.createElement("p");
  p.textContent = link.status;
  page.append(p);
  button("Back", menu);
};
function grimoire() {
  show("Grimoire");
  const draft = [...collection.slots];
  const refresh = () => {
    show("Grimoire");
    page.innerHTML +=
      "<small>" +
      collection.wins +
      " wins · " +
      collection.discoveries.length +
      " discoveries</small><p>Choose five schools in slot order. Mirror and Turn are universal.</p>";
    const line = document.createElement("p");
    line.textContent = draft.map((i) => spells[i].name).join(" · ");
    page.append(line);
    for (const id of schools)
      button(
        (draft.includes(id) ? draft.indexOf(id) + 1 + "  " : "+  ") +
          spells[id].name,
        () => {
          if (draft.includes(id)) draft.splice(draft.indexOf(id), 1);
          else if (draft.length < 5) draft.push(id);
          refresh();
        },
        "minor",
      );
    const log = document.createElement("p");
    log.textContent = collection.discoveries.join(" · ");
    page.append(log);
    if (localStorage.lastDuel) {
      const last = document.createElement("small");
      last.textContent = localStorage.lastDuel;
      page.append(last, document.createElement("br"));
    }
    const box = document.createElement("input");
    box.placeholder = "Loadout name";
    box.maxLength = 20;
    page.append(box);
    if (["127.0.0.1", "localhost"].includes(location.hostname))
      page.insertAdjacentHTML(
        "beforeend",
        "<small>Local invitation · Open on this computer only</small>",
      );
    button("Save & equip", () => {
      if (draft.length !== 5) {
        line.textContent = "Choose five schools";
        return;
      }
      collection.slots = draft;
      if (box.value.trim()) collection.sets[box.value.trim()] = draft;
      remember();
      menu();
    });
    for (const [name, ids] of Object.entries(collection.sets))
      button(
        name,
        () => {
          draft.splice(0, 5, ...ids);
          refresh();
        },
        "minor",
      );
    button(
      "Ritual recipes",
      () => {
        show("Rituals");
        rituals.forEach((r, i) => {
          page.insertAdjacentHTML(
            "beforeend",
            "<p><small>" +
              "IOP"[i] +
              " · " +
              r.name +
              "</small><br>" +
              r.req
                .map((id, j) => spells[id].name + " " + r.level[j])
                .join(" + ") +
              " + " +
              r.condition +
              "<br>" +
              (collection.rounds > i
                ? "Learned"
                : "Complete " + (i + 1) + " duel(s)") +
              "</p>",
          );
        });
        page.insertAdjacentHTML(
          "beforeend",
          "<small>All recipes available in Training and private duels</small>",
        );
        button("Back", refresh);
      },
      "minor",
    );
    button("Back", menu, "minor");
  };
  refresh();
}
if (link.invited) multiplayer();
else menu();
requestAnimationFrame(animate);
