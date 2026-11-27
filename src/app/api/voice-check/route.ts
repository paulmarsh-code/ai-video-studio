// The voice check of a made take (D188). The clips page decodes the take's sound and each
// speaker's voice sample to 16 kHz in the browser and sends them here; each stretch of speech is
// compared with each sample, and what to listen for is kept on the clip's job.

import { NextResponse } from "next/server";
import { readJobs, writeJobs } from "@/lib/klingJobs";
import { bestVoice, cosine, speechStretches, voiceNotes, type VoiceStretch } from "@/lib/domain/voiceCheck";
import { VOICE_RATE, voicePrint } from "@/lib/voiceEmbed";

export const dynamic = "force-dynamic";

const samples = async (f: FormDataEntryValue | null) => (f instanceof File ? new Float32Array(await f.arrayBuffer()) : null);

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const id = String(form.get("id") ?? "");
    const job = readJobs().jobs.find((j) => j.id === id);
    if (!job?.localFile) throw new Error("That clip isn't saved on this computer yet.");
    const take = await samples(form.get("take"));
    if (!take?.length) throw new Error("The take's sound couldn't be read.");
    const refs: Record<string, Float32Array> = {};
    for (const v of job.voiceSamples ?? []) {
      const x = await samples(form.get(`voice:${v.name}`));
      if (x?.length) refs[v.name] = await voicePrint(x);
    }
    if (!Object.keys(refs).length) throw new Error("No voice samples to compare with: make the clip again to add them.");
    const stretches: VoiceStretch[] = [];
    for (const s of speechStretches(take, VOICE_RATE)) {
      const v = await voicePrint(take.subarray(Math.floor(s.from * VOICE_RATE), Math.floor(s.to * VOICE_RATE)));
      const scores = Object.fromEntries(Object.entries(refs).map(([n, r]) => [n, Math.round(cosine(v, r) * 100) / 100]));
      stretches.push({ ...s, scores, best: bestVoice(scores) });
    }
    // Who speaks, line by line, from the request: Jade says, …: "…".
    const order = [...job.prompt.matchAll(/\b([A-Z][\w'-]*) says\b[^"\n]*"/g)].map((m) => m[1]).filter((n) => n in refs);
    const notes = voiceNotes(stretches, order);
    const f = readJobs();
    const j = f.jobs.find((x) => x.id === id);
    if (j) { j.voiceCheck = { at: new Date().toISOString(), take: job.localFile, stretches, notes }; writeJobs(f); }
    return NextResponse.json({ ok: true, voiceCheck: j?.voiceCheck });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
