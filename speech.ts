import { spells, c, forms } from "./config";
import type { Model, KaldiRecognizer } from "vosk-browser";
const specific = Object.entries(forms).flatMap(([k, v]) =>
  v.map((name, i) => ({ name: name.toLowerCase(), id: +k, tier: i + 1 })),
);
const names = spells.map((s) => s.name.toLowerCase());
const aliases: Record<string, number> = {
  "fire ball": 0,
  fireball: 0,
  ice: 4,
  gust: 2,
  mend: 7,
  lightening: 1,
  gusts: 2,
  rotate: 6,
  heal: 7,
  regenerate: 7,
  "life steal": 8,
};
let model: Promise<Model> | undefined, recognizer: KaldiRecognizer | undefined;
export const speech = { state: "", enabled: false, command: -1, tier: 0 };
let processor: ScriptProcessorNode | undefined;
export function disconnect() {
  if (processor) {
    processor.disconnect();
    processor.onaudioprocess = null;
    processor = undefined;
  }
  recognizer?.remove();
  recognizer = undefined;
  speech.command = -1;
  speech.state = "";
}
export async function connect(
  ac: AudioContext,
  input: MediaStreamAudioSourceNode,
) {
  const stream = input.mediaStream;
  speech.state = "Loading spell names";
  try {
    model ??= import("vosk-browser").then((v) =>
      v.createModel(new URL("./english.tar.gz", location.href).href, -1),
    );
    const loaded = await model;
    if (!stream.active) return;
    const rec = (recognizer = new loaded.KaldiRecognizer(
      ac.sampleRate,
      JSON.stringify([
        ...new Set([
          ...names,
          ...specific.map((s) => s.name),
          ...Object.keys(aliases),
          "next",
          "previous",
          "[unk]",
        ]),
      ]),
    ));
    rec.on("result", (msg) => {
      if (
        rec !== recognizer ||
        !speech.enabled ||
        msg.event !== "result" ||
        !c.names
      )
        return;
      const text = msg.result.text.trim().toLowerCase();
      const choice = specific.find((s) => s.name === text);
      speech.tier = choice?.tier || 0;
      if (choice) {
        speech.command = choice.id;
        return;
      }
      if (text === "next" || text === "previous") {
        speech.command = text === "next" ? 10 : 11;
        return;
      }
      const id = aliases[text] ?? names.indexOf(text);
      if (id >= 0) speech.command = id === 3 ? 0 : id === 8 ? 7 : id;
    });
    const node = (processor = ac.createScriptProcessor(4096, 1, 1));
    node.onaudioprocess = (e) => {
      if (rec === recognizer && stream.active && speech.enabled && c.names)
        rec.acceptWaveform(e.inputBuffer);
    };
    input.connect(node);
    node.connect(ac.destination);
    stream.getTracks()[0].addEventListener("ended", () => node.disconnect());
    speech.state = "Say a spell";
  } catch {
    model = undefined;
    speech.state = "Names unavailable · use keys";
  }
}