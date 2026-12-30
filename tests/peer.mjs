import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
const errors = [];
try {
  const players = [];
  for (let i = 0; i < 2; i++) {
    const p = await browser.newPage({ viewport: { width: 1050, height: 690 } });
    p.on("pageerror", (e) => {
      console.log(e);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 120));
    });
    p.setDefaultTimeout(12000);
    await p.addInitScript(() => {
      const Orig = window.RTCPeerConnection;
      window.RTCPeerConnection = class extends Orig {
        constructor(...args) {
          super(...args);
          if (!window.pc || !window.pc.getSenders().length) window.pc = this;
          this.addEventListener("track", (e) => {
            window.pc = this;
            window.inbound = e.track;
          });
        }
      };
      navigator.mediaDevices.getUserMedia = async () => {
        const ac = new AudioContext(),
          osc = ac.createOscillator(),
          gain = ac.createGain(),
          dest = ac.createMediaStreamDestination();
        osc.frequency.value = 180;
        osc.connect(gain).connect(dest);
        osc.start();
        gain.gain.value = 0;
        gain.gain.setValueAtTime(0.07, ac.currentTime + 1.8);
        window.mic = gain;
        return dest.stream;
      };
    });
    players.push(p);
  }
  const [host, guest] = players;
  const click = (p, name) =>
    p.locator("#page button").filter({ hasText: name }).first().click();
  await host.goto(process.env.GAME_URL || "http://127.0.0.1:4180");
  await click(host, "Private duel");
  await click(host, "Host duel");
  const url = await host.locator(".invite").inputValue();
  console.log("Room created");
  await guest.goto(url);
  await click(guest, "Join invitation");
  await Promise.all(
    players.map((p) => p.waitForSelector("text=Connected · choose Ready")),
  );
  console.log("Peers connected");
  await click(host, "Microphone Calibration");
  await click(host, "Calibrate");
  await host.waitForFunction(() =>
    document.querySelector("#msg").textContent.includes("Ready"),
  );
  await click(host, "Back");
  await click(host, "Voice off · Enable casts");
  await click(host, "Ready");
  await click(guest, "Ready");
  await Promise.all(
    players.map((p) => p.waitForSelector("#hud", { state: "visible" })),
  );

  await host.waitForTimeout(650);
  await guest.evaluate(() => {
    const ctx = new AudioContext(),
      a = ctx.createAnalyser(),
      d = new Float32Array(2048);
    window.audioPeak = 0;
    ctx.createMediaStreamSource(new MediaStream([inbound])).connect(a);
    setInterval(() => {
      a.getFloatTimeDomainData(d);
      audioPeak = Math.max(audioPeak, ...d);
    }, 50);
  });
  assert.equal(
    await host.evaluate(() => pc.getSenders()[0].track.enabled),
    false,
  );
  await host.bringToFront();
  await host.keyboard.down("v");
  await host.waitForFunction(() => pc.getSenders()[0].track.enabled);
  await guest.waitForFunction(() => audioPeak > 0.001);
  await host.keyboard.up("v");
  await host.waitForFunction(() => !pc.getSenders()[0].track.enabled);
  console.log("Push to talk received and released");
  await host.waitForTimeout(500);
  await guest.evaluate(() => {
    audioPeak = 0;
  });
  if (process.env.MIRROR) {
    await guest.bringToFront();
    await guest.keyboard.down("f");
    await guest.waitForFunction(() =>
      document.querySelector("#hint").textContent.includes("Unleash"),
    );
    await guest.keyboard.up("f");
    await guest.mouse.down();
    await guest.mouse.up();
    await host.bringToFront();
    await host.waitForTimeout(160);
    await host.keyboard.down("q");
    await host.keyboard.press("f");
    await host.keyboard.up("q");
    await guest.waitForFunction(() =>
      document.querySelector("#detail").textContent.includes("Burning"),
    );
    await host.waitForTimeout(1200);
    assert.ok(!(await host.locator("#detail").innerText()).includes("Burning"));
    console.log("Only original caster burned after host Mirror");
    await guest.bringToFront();
    await guest.keyboard.down("v");
    await guest.waitForFunction(() => pc.getSenders()[0].track.enabled);
    await guest.keyboard.up("v");
    await guest.waitForFunction(() => !pc.getSenders()[0].track.enabled);
    console.log("Uncalibrated guest push to talk released");
  } else {
    await host.keyboard.down("f");
    await host.waitForTimeout(850);

    await host.waitForFunction(() =>
      document.querySelector("#hint").textContent.includes("Unleash"),
    );
    await host.keyboard.up("f");
    await host.mouse.down();
    await host.mouse.up();
    await guest.waitForFunction(() =>
      document.querySelector("#detail").textContent.includes("Burning"),
    );
    const peak = await guest.evaluate(() => audioPeak);
    console.log("Decoded peak", peak);
    assert.ok(peak > 0.001);
    assert.equal(
      await host.evaluate(() => pc.getSenders()[0].track.enabled),
      false,
    );
    await guest.bringToFront();
    await guest.keyboard.down("f");
    await guest.waitForFunction(() =>
      document.querySelector("#hint").textContent.includes("Unleash"),
    );
    await guest.keyboard.up("f");
    await guest.mouse.down();
    await guest.mouse.up();
    await host.waitForFunction(() =>
      document.querySelector("#detail").textContent.includes("Burning"),
    );
    console.log(
      "Bidirectional damage",
      await host.locator("#detail").innerText(),
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
