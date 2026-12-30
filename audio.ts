import { connect, disconnect } from "./speech";
import { c, clamp } from "./config";
let ac: AudioContext,
  out: GainNode,
  noise: AudioBuffer,
  an: AnalyserNode,
  stream: MediaStream,
  monitor: GainNode,
  wet: GainNode,
  echo: GainNode,
  low: GainNode,
  shift: GainNode;
let voiceBus: MediaStreamAudioDestinationNode | undefined,
  remote: GainNode | undefined,
  gateIn: GainNode | undefined,
  magic: GainNode | undefined,
  filterVoice: BiquadFilterNode | undefined,
  panVoice: StereoPannerNode | undefined,
  receiver: HTMLAudioElement | undefined;
export function outgoing() {
  start();
  voiceBus ??= ac.createMediaStreamDestination();
  const track = voiceBus.stream.getAudioTracks()[0];
  track.enabled = false;
  return track;
}
export function hear(track: MediaStreamTrack) {
  start();
  remote?.disconnect();
  const src = new MediaStream([track]);
  receiver = new Audio();
  receiver.muted = true;
  receiver.srcObject = src;
  receiver.play().catch(() => {});
  remote = ac.createGain();
  panVoice = ac.createStereoPanner();
  ac.createMediaStreamSource(src)
    .connect(panVoice)
    .connect(remote)
    .connect(out);
}
export function muteOutput() {
  if (voiceBus) voiceBus.stream.getAudioTracks()[0].enabled = false;
  if (gateIn) gateIn.gain.value = 0;
}
export function voiceFrame(
  transmit: boolean,
  muted: boolean,
  q: number,
  school: number,
  pan: number,
) {
  if (!ac) return;
  if (remote) remote.gain.value = muted ? 0 : 1.35;
  if (panVoice) panVoice.pan.value = Math.max(-0.65, Math.min(0.65, pan));
  const open = !!(live() && transmit && !measuring);
  if (voiceBus) voiceBus.stream.getAudioTracks()[0].enabled = open;
  if (gateIn) gateIn.gain.value = open ? 1 : 0;
  if (magic) magic.gain.value = 1 + 0.42 * q;
  if (filterVoice)
    filterVoice.frequency.value =
      [165, 360, 230, 135, 460, 300, 180, 260, 230, 195][school] || 220;
}
let measuring = false,
  gate = 0.006,
  span = 0.03,
  wind: GainNode;
const samples = new Float32Array(2048);
export function start() {
  if (ac) {
    ac.resume();
    return;
  }
  ac = new AudioContext({ latencyHint: "interactive" });
  out = ac.createGain();
  out.gain.value = measuring ? 0 : c.volume;
  out.connect(ac.createDynamicsCompressor()).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
  const a = noise.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  let src = ac.createBufferSource(),
    filter = ac.createBiquadFilter();
  src.buffer = noise;
  src.loop = true;
  filter.frequency.value = 420;
  wind = ac.createGain();
  wind.gain.value = 0.17;
  src.connect(filter).connect(wind).connect(out);
  src.start();
}
export function sound(
  freq: number,
  end: number,
  len: number,
  vol: number,
  hiss = false,
  pan = 0,
) {
  if (!ac) return;
  const g = ac.createGain(),
    t = ac.currentTime,
    st = ac.createStereoPanner();
  st.pan.value = pan;
  g.connect(st).connect(out);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.013);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  if (hiss) {
    const n = ac.createBufferSource(),
      f = ac.createBiquadFilter();
    n.buffer = noise;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(end, t + len);
    n.connect(f).connect(g);
    n.start(t, Math.random());
    n.stop(t + len);
  } else {
    const osc = ac.createOscillator();
    osc.type = freq < 150 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + len);
    osc.connect(g);
    osc.start();
    osc.stop(t + len);
  }
}
export function silence() {
  muteOutput();
  gateIn?.disconnect();
  disconnect();
  stream?.getTracks().forEach((t) => t.stop());
  if (monitor) monitor.gain.value = 0;
}
export function live() {
  return stream?.active && !!an;
}
export function updateAudio(q: number, enabled: boolean) {
  if (!ac) return;
  out.gain.value = c.volume;
  wind.gain.value = 0.15 + q * 0.31;
  if (monitor) {
    monitor.gain.setTargetAtTime(
      enabled && live() ? c.monitor * (0.55 + q * 0.45) : 0,
      ac.currentTime,
      0.025,
    );
    wet.gain.value = c.reverb * (1 + q);
    echo.gain.value = c.echo;
    low.gain.value = c.resonance;
    shift.gain.value = c.pitch;
  }
}
export function analyze(a: Float32Array, rate: number) {
  let energy = 0;
  for (const x of a) energy += x * x;
  const rms = Math.sqrt(energy / a.length);
  let best = 0.55,
    pitch = 0;
  if (rms > 0.002)
    for (
      let lag = Math.floor(rate / 420);
      lag < Math.min(rate / 70, 950);
      lag++
    ) {
      let corr = 0,
        s = 0;
      for (let i = 0; i < 1024; i += 3) {
        const x = a[i],
          y = a[i + lag];
        corr += 2 * x * y;
        s += x * x + y * y;
      }
      if (corr / s > best) {
        best = corr / s;
        pitch = rate / lag;
        if (best > 0.9999) break;
      }
    }
  return { rms, pitch };
}
export function listen() {
  if (!live()) return { intensity: 0, pitch: 0, rms: 0 };
  an.getFloatTimeDomainData(samples);
  const { pitch, rms } = analyze(samples, ac.sampleRate);
  return {
    pitch,
    rms,
    intensity: clamp(((rms - gate) * c.sensitivity) / span),
  };
}
export function db(rms: number) {
  return Math.max(-96, 20 * Math.log10(Math.max(1e-6, rms)));
}
export function threshold() {
  return db(gate + (span * c.minimum) / Math.max(0.01, c.sensitivity));
}
export function manual(value: number) {
  const target = 10 ** (value / 20);
  gate = target * 0.78;
  span =
    (target * 0.22 * Math.max(0.01, c.sensitivity)) / Math.max(0.01, c.minimum);
}
export function profile(ambient: number[], voice: number[]) {
  const sorted = (xs: number[]) => xs.slice().sort((a, b) => a - b);
  const quiet = sorted(ambient.slice(4)),
    spoken = sorted(voice);
  // Use the strongest sustained 150 ms, even when most of the prompt was silent.
  const peak = spoken[spoken.length - 3];
  const base = Math.min(
    quiet[Math.floor(quiet.length * 0.5)],
    spoken[Math.floor(spoken.length * 0.25)],
  );
  const noise = Math.min(quiet[Math.floor(quiet.length * 0.8)], base * 1.45);
  const low = Math.max(0.000025, base * 1.12, noise * 1.04);
  const clear = peak > low * 1.12;
  const gate = clear ? low : Math.max(0.000025, base * 1.15);
  return {
    gate,
    span: Math.max(0.000025, clear ? (peak - gate) * 0.72 : gate * 0.95),
    clear,
  };
}
export async function calibrate(message: (s: string) => void) {
  measuring = true;
  try {
    return await measure(message);
  } finally {
    measuring = false;
  }
}
export async function openMic(chatOnly = false) {
  start();
  await ac.resume();
  if (!live()) {
    silence();
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        autoGainControl: false,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });
    const input = ac.createMediaStreamSource(stream);
    if (!chatOnly) void connect(ac, input);
    an = ac.createAnalyser();
    an.fftSize = 2048;
    input.connect(an);
    monitor = ac.createGain();
    monitor.gain.value = 0;
    monitor.connect(out);
    input.connect(monitor);
    voiceBus ??= ac.createMediaStreamDestination();
    gateIn = ac.createGain();
    gateIn.gain.value = 0;
    input.connect(gateIn);
    const mix = ac.createGain(),
      dry = ac.createGain();
    dry.gain.value = 0.78;
    gateIn.connect(dry).connect(mix);
    magic = ac.createGain();
    mix.connect(magic).connect(ac.createDynamicsCompressor()).connect(voiceBus);
    filterVoice = ac.createBiquadFilter();
    filterVoice.type = "peaking";
    filterVoice.Q.value = 1.2;
    filterVoice.gain.value = 7;
    gateIn.connect(filterVoice);
    const ambience = ac.createGain();
    ambience.gain.value = 0.21;
    filterVoice.connect(ambience).connect(mix);
    for (const delayTime of [0.19, 0.36, 0.58]) {
      const echoLine = ac.createDelay();
      echoLine.delayTime.value = delayTime;
      const tail = ac.createGain();
      tail.gain.value = 0.16;
      gateIn.connect(echoLine).connect(tail).connect(mix);
    }
    const conv = ac.createConvolver(),
      buf = ac.createBuffer(2, ac.sampleRate * 3, ac.sampleRate);
    for (let i = 0; i < 2; i++) {
      const a = buf.getChannelData(i);
      for (let j = 0; j < a.length; j++)
        a[j] = (Math.random() * 2 - 1) * (1 - j / a.length) ** 3;
    }
    conv.buffer = buf;
    const room = ac.createConvolver(),
      space = ac.createGain();
    room.buffer = buf;
    space.gain.value = 0.39;
    gateIn.connect(room).connect(space).connect(mix);
    wet = ac.createGain();
    input.connect(conv).connect(wet).connect(monitor);
    echo = ac.createGain();
    echo.connect(monitor);
    for (const d of [0.22, 0.44, 0.72]) {
      const delay = ac.createDelay();
      delay.delayTime.value = d;
      input.connect(delay).connect(echo);
    }
    const f = ac.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 155;
    f.Q.value = 1.2;
    low = ac.createGain();
    input.connect(f).connect(low).connect(monitor);
    shift = ac.createGain();
    shift.connect(monitor);
    // Two crossfaded delay ramps lower the monitored voice.
    for (let i = 0; i < 2; i++) {
      const delay = ac.createDelay(),
        g = ac.createGain();
      input.connect(delay).connect(g).connect(shift);
      const lower = ac.createDelay(),
        blend = ac.createGain(),
        undertone = ac.createGain();
      undertone.gain.value = 0.51;
      gateIn.connect(lower).connect(blend).connect(undertone).connect(mix);
      for (const param of [delay.delayTime, g.gain]) {
        param.value = 0;
        const b = ac.createBuffer(
            1,
            Math.floor(ac.sampleRate * 0.1),
            ac.sampleRate,
          ),
          a = b.getChannelData(0);
        for (let j = 0; j < a.length; j++) {
          let u = (j / a.length + i * 0.5) % 1;
          a[j] = param === g.gain ? Math.sin(Math.PI * u) ** 2 : 0.029 * u;
        }
        const n = ac.createBufferSource();
        n.buffer = b;
        n.loop = true;
        const twin = param === g.gain ? blend.gain : lower.delayTime;
        twin.value = 0;
        n.connect(twin);
        n.connect(param);
        n.start();
      }
    }
  }
  if (c.sensitivity <= 0) c.sensitivity = 1;
}

async function measure(message: (s: string) => void) {
  await openMic();
  async function sample(s: string, n: number) {
    message(s);
    let data = [];
    for (let i = 0; i < n; i++) {
      await new Promise((r) => setTimeout(r, 50));
      data.push(listen().rms);
    }
    return data;
  }
  const ambient = await sample("Stay quiet for a moment…", 30);
  const voice = await sample(
    "Speak now · Say MOR — KA — THUL at your usual volume.",
    72,
  );
  if (!live()) throw Error("Disconnected");
  const result = profile(ambient, voice);
  gate = result.gate;
  span = result.span;
  return result.clear;
}
export class Chant {
  time = 0;
  score: number[];
  held = false;
  base = 0;
  constructor(
    public count: number,
    public duration: number,
  ) {
    this.score = Array(count).fill(0);
  }
  get beat() {
    return (this.time / this.duration) * this.count;
  }
  get power() {
    return this.score.reduce((a, b) => a + clamp(b), 0) / this.count;
  }
  tick(dt: number, intensity: number, pitch: number, keyboard: boolean) {
    const i = Math.floor(this.beat),
      phase = this.beat - i,
      active = intensity >= c.minimum;
    if (active && i < this.count) {
      if (!this.base && pitch) this.base = pitch;
      let onset = !this.held && phase < c.tolerance ? 0.53 : 0;
      let sustain = (dt * this.count) / this.duration;
      const contour =
        keyboard || c.mode !== "Advanced"
          ? 1
          : pitch &&
              Math.abs(12 * Math.log2(pitch / this.base) - (i % 2 ? 3 : 0)) <=
                c.pitchTolerance
            ? 1
            : 0.52;
      this.score[i] +=
        (c.mode === "Forgiving"
          ? sustain * 1.85 + (!this.held ? 0.45 : 0)
          : onset + sustain * 0.94) *
        contour *
        (0.78 + 0.22 * intensity);
    }
    this.held = active;
    this.time += dt;
  }
}
