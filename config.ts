export const spells = [
  {
    name: "Fire",
    words: "MOR KA THUL",
    color: 0xff6123,
    time: 1.8,
    cooldown: 2,
    radius: 2.65,
    damage: 1.42,
    force: 11,
    speed: 35,
  },
  {
    name: "Lightning",
    words: "VA RAK TI OR",
    color: 0xbda0ff,
    time: 1.45,
    cooldown: 4,
    radius: 1.87,
    damage: 2.7,
    force: 7,
    speed: 0,
  },
  {
    name: "Wind",
    words: "SUU RA MA",
    color: 0x45ffda,
    time: 2.2,
    cooldown: 4,
    radius: 6,
    damage: 0.115,
    force: 24,
    speed: 25,
  },
  {
    name: "Meteor",
    words: "OR MA KHA DUR IM THAL",
    color: 0xff3822,
    time: 6,
    cooldown: 24,
    radius: 5.2,
    damage: 1.36,
    force: 18,
    speed: 19,
  },
  {
    name: "Frost",
    words: "IS KA RIN",
    color: 0x75eaff,
    time: 1.55,
    cooldown: 5,
    radius: 3.25,
    damage: 0,
    force: 0,
    speed: 39,
  },
  {
    name: "Mirror",
    words: "VEK",
    color: 0xffd77b,
    time: 0.18,
    cooldown: 10,
    radius: 3,
    damage: 0,
    force: 0,
    speed: 32,
  },
  {
    name: "Turn",
    words: "SOL VEK",
    color: 0xd5abff,
    time: 1.4,
    cooldown: 9,
    radius: 3,
    damage: 0,
    force: 0,
    speed: 1,
  },
  {
    name: "Restoration",
    words: "AL MA RA",
    color: 0xffdf87,
    time: 2.1,
    cooldown: 6,
    radius: 3,
    damage: 0,
    force: 0,
    speed: 1,
  },
  {
    name: "Drain",
    words: "NEK RO VA",
    color: 0xe88bff,
    time: 2.35,
    cooldown: 8,
    radius: 2.35,
    damage: 0.45,
    force: 4,
    speed: 25,
  },
  {
    name: "Water",
    words: "NAI VE LUM",
    color: 0x279aff,
    time: 1.65,
    cooldown: 2,
    radius: 3.65,
    damage: 0.68,
    force: 3,
    speed: 36,
  },
];
export const schools = [0, 9, 4, 1, 2, 7];
export const book = [0, 9, 4, 1, 2, 7, 5, 6];
export const forms: Record<number, string[]> = {
  0: ["Fireball", "Flame Wave", "Inferno", "Meteor"],
  9: ["Water Bolt", "Rain", "Water Jet", "Tsunami"],
  4: ["Ice Lance", "Frost Nova", "Glacial Rupture", "Avalanche"],
  1: ["Lightning Bolt", "Chain Lightning", "Overload", "Wrath of the Heavens"],
  2: ["Gust", "Gale", "Tornado", "Hurricane"],
  7: ["Mend", "Stone Recall", "Reconstruction", "Rebirth"],
};
export const verses: Record<number, string[]> = {
  0: [
    "MOR KA THUL",
    "RA VUL SO LEN",
    "IGN OR VEL RA KHA",
    "OR MA KHA DUR IM THAL",
  ],
  9: [
    "NAI VE LUM",
    "EL SUU NA RAI",
    "VEH KOR MA JIN",
    "RAH MAR OTH VAL NAI LUM",
  ],
  4: [
    "IS KA RIN",
    "KA IS LO VA",
    "GOR TAH IS KU REN",
    "THUR MAH IS VEI DA RAN",
  ],
  1: [
    "VA RAK TI OR",
    "VA RAK EL ZEN",
    "TOR ZAI VA THUN OR",
    "VAH REN KAI ZOR EL THUN",
  ],
  2: [
    "SUU RA MA",
    "VEL SUU AER RA",
    "RA SUU MOR VEN KAI",
    "AER THUL OM VEL SUU RA",
  ],
  7: ["AL MA RA", "KOR EL MAH VA", "EL VA KOR MA THUL", "EL SOL RA VEN AL MA"],
};
export const descriptions: Record<number, string[]> = {
  0: [
    "Ignite a small area",
    "Sweep a band of masonry",
    "Detonate burning stone",
    "Crush from above",
  ],
  9: [
    "Batter and soak",
    "Rain over one tower",
    "Cut into stone in pulses",
    "Surge across lower floors",
  ],
  4: [
    "Impale and freeze",
    "Freeze a wide area",
    "Burst frozen blocks",
    "Bury a section in ice",
  ],
  1: [
    "Pierce iron · Interrupt",
    "Arc through wet stone",
    "Discharge stored energy",
    "Strike a region repeatedly",
  ],
  2: [
    "Push rubble",
    "Set a shared current",
    "Tear at one region",
    "Drive a battlefield storm",
  ],
  7: [
    "Sustain to mend · Aim to drain",
    "Recall lost stone",
    "Rebuild a damaged section",
    "Restore the whole tower",
  ],
};
export const collection = {
  slots: [0, 9, 1, 2, 7],
  rounds: 0,
  wins: 0,
  sets: {} as Record<string, number[]>,
  discoveries: [] as string[],
};
try {
  Object.assign(collection, JSON.parse(localStorage.grimoire3 || "{}"));
} catch {}
export function remember() {
  localStorage.grimoire3 = JSON.stringify(collection);
}
export const rules = { all: false, energy: false, step: 2 };
export const rituals = [
  {
    name: "Perfect Storm",
    req: [9, 1, 2],
    level: [2, 2, 2],
    condition: "Rain",
  },
  { name: "Absolute Zero", req: [4, 9], level: [3, 2], condition: "Wet" },
  { name: "Supernova", req: [0, 1], level: [3, 2], condition: "Heat" },
];

export const verse = ["VOR EN RA", "KHA DUR IM", "SOL MA THAL"];
export const hymn =
  "AL MA RA SOL VE THUL OR EL NA KA VI REN SUU LO VA MER DAH".split(" ");
export const c = {
  names: true,
  mode: "Forgiving",
  difficulty: "Adept",
  bestOfThree: false,
  sensitivity: 1,
  tolerance: 0.32,
  minimum: 0.18,
  pitchTolerance: 5,
  duration: 1,
  power: 1,
  monitor: 0,
  reverb: 0.52,
  echo: 0.25,
  pitch: 0.35,
  resonance: 0.4,
  stone: 1,
  bond: 1,
  support: 1.85,
  gravity: 16,
  mass: 1,
  threshold: 5,
  maxBodies: 155,
  aggression: 1,
  accuracy: 0.76,
  frequency: 1,
  meteorChance: 0.18,
  ai: true,
  distance: 6,
  shake: 0.6,
  slowMotion: 0.55,
  bloom: 1,
  particles: 1,
  light: 1,
  volume: 0.5,
};
export const debug = {
  freeze: false,
  free: false,
  links: false,
  damage: false,
  colliders: false,
  stats: false,
};
export const save = () =>
  (localStorage.wizardCombatV2 = JSON.stringify({ c, spells }));
export function restore(data: string) {
  const obj = JSON.parse(data);
  for (const [a, b] of [
    [c, obj.c],
    ...spells.map((s, i) => [s, obj.spells[i]]),
  ]) {
    for (const k in a)
      if (
        k !== "words" &&
        k !== "name" &&
        b &&
        Object.hasOwn(b, k) &&
        typeof b[k] === typeof a[k] &&
        (typeof a[k] !== "number" || (Number.isFinite(b[k]) && b[k] >= 0))
      )
        a[k] = b[k];
  }
}
try {
  restore(localStorage.wizardCombatV2);
} catch {}
c.monitor = 0;
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
