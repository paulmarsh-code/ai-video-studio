// D188: the voice check's model, run on this computer. 3D-Speaker CAM++ (Apache 2.0) through
// sherpa-onnx-node (Apache 2.0). Its file (28 MB) is fetched once, checked against its fingerprint,
// and kept in data/models. No cost per take; well under a second each.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const MODEL = {
  url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/3dspeaker_speech_campplus_sv_zh_en_16k-common_advanced.onnx",
  sha256: "53cab20ba8f2eb2f6e2d89ecc18e88ef3222169b61b4419cbc13666744a4574b",
  file: "3dspeaker_campplus_16k.onnx",
};
export const VOICE_RATE = 16000;

let fetching: Promise<string> | undefined;
type Extractor = { createStream(): { acceptWaveform(w: { sampleRate: number; samples: Float32Array }): void }; compute(s: unknown): Float32Array };
let extractor: Promise<Extractor> | undefined;

async function modelFile(): Promise<string> {
  const target = path.join(process.cwd(), "data", "models", MODEL.file);
  if (fs.existsSync(target)) return target;
  fetching ??= (async () => {
    const res = await fetch(MODEL.url);
    if (!res.ok) throw new Error(`Couldn't fetch the voice model (${res.status}).`);
    const data = Buffer.from(await res.arrayBuffer());
    if (crypto.createHash("sha256").update(data).digest("hex") !== MODEL.sha256) throw new Error("The voice model's file isn't the expected one.");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(`${target}.part`, data);
    fs.renameSync(`${target}.part`, target);
    return target;
  })().finally(() => { fetching = undefined; });
  return fetching;
}

/** A voice print of some speech: 16 kHz mono samples in, a vector out. */
export async function voicePrint(samples: Float32Array): Promise<Float32Array> {
  extractor ??= (async () => {
    const model = await modelFile();
    const sherpa = (await import("sherpa-onnx-node")) as unknown as { SpeakerEmbeddingExtractor: new (c: { model: string; numThreads: number }) => Extractor };
    return new sherpa.SpeakerEmbeddingExtractor({ model, numThreads: 2 });
  })().catch((e) => { extractor = undefined; throw e; });
  const ex = await extractor;
  const s = ex.createStream();
  s.acceptWaveform({ sampleRate: VOICE_RATE, samples });
  return Float32Array.from(ex.compute(s));
}
