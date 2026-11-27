// The voice check (D188): each stretch of speech in a made take is compared with each speaker's
// voice sample, so a line in the wrong voice is flagged before Paul approves the take. Tried on
// scene 5's takes (27 Nov 2026): every take Paul approved matched; the takes where he heard Jade
// in Samantha's voice, or a third voice, came out "unclear". It hears voices only: the right voice
// from the wrong face (panel 7) is for the start frame to prevent (D187).

/** Below this many seconds a stretch of speech is too short to judge ("Yes, him" is skipped). */
export const MIN_SPEECH_SEC = 0.6;
/** A stretch matches a voice when it scores at least this, and this far ahead of the next voice. */
export const MIN_SCORE = 0.35;
export const MIN_LEAD = 0.08;

export interface VoiceStretch { from: number; to: number; scores: Record<string, number>; best?: string }
export interface VoiceCheck { stretches: VoiceStretch[]; notes: string[] }

/**
 * Where people speak: frames of 30 ms louder than -30 dB, with gaps under a quarter of a second
 * bridged, the same as ffmpeg's silencedetect at n=-30dB:d=0.25.
 */
export function speechStretches(x: Float32Array, rate: number, minSec = MIN_SPEECH_SEC): { from: number; to: number }[] {
  const hop = Math.round(rate * 0.03);
  const loud: boolean[] = [];
  for (let k = 0; k + hop <= x.length; k += hop) {
    let s = 0;
    for (let j = k; j < k + hop; j++) s += x[j] * x[j];
    loud.push(Math.sqrt(s / hop) > 10 ** (-30 / 20));
  }
  const out: { from: number; to: number }[] = [];
  const gap = Math.ceil(0.25 / 0.03);
  let start = -1, quiet = 0;
  loud.forEach((l, k) => {
    if (l) { if (start < 0) start = k; quiet = 0; }
    else if (start >= 0 && ++quiet >= gap) { out.push({ from: start * 0.03, to: (k - quiet + 1) * 0.03 }); start = -1; quiet = 0; }
  });
  if (start >= 0) out.push({ from: start * 0.03, to: (loud.length - quiet) * 0.03 });
  return out.filter((s) => s.to - s.from >= minSec);
}

export function cosine(a: Float32Array | number[], b: Float32Array | number[]): number {
  let ab = 0, aa = 0, bb = 0;
  for (let k = 0; k < a.length; k++) { ab += a[k] * b[k]; aa += a[k] * a[k]; bb += b[k] * b[k]; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

/** Which voice each stretch is, when it clearly is one. */
export function bestVoice(scores: Record<string, number>): string | undefined {
  const r = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (!r.length || r[0][1] < MIN_SCORE) return undefined;
  return r.length < 2 || r[0][1] - r[1][1] >= MIN_LEAD ? r[0][0] : undefined;
}

/**
 * What to listen for: a stretch in no clear voice, or in the voice of someone with no line in the
 * clip, or the voices in a different order from the lines. `order` is who speaks, line by line.
 */
export function voiceNotes(stretches: VoiceStretch[], order: string[]): string[] {
  const notes: string[] = [];
  const t = (s: VoiceStretch) => `${s.from.toFixed(1)}–${s.to.toFixed(1)} s`;
  for (const s of stretches) {
    if (!s.best) notes.push(`Listen at ${t(s)}: the voice isn't clearly ${Object.keys(s.scores).join(" or ")}.`);
    else if (!order.includes(s.best)) notes.push(`Listen at ${t(s)}: it sounds like ${s.best}, who has no line in this clip.`);
  }
  const heard = stretches.map((s) => s.best).filter((b): b is string => !!b).filter((b, k, a) => k === 0 || a[k - 1] !== b);
  const said = order.filter((b, k, a) => k === 0 || a[k - 1] !== b);
  // Short lines are skipped, so what's heard need only come in the lines' order, not match them all.
  let k = 0;
  for (const h of said) if (h === heard[k]) k++;
  if (heard.length && k < heard.length && stretches.every((s) => s.best && order.includes(s.best))) {
    notes.push(`The voices come in the order ${heard.join(", ")}; the lines are ${said.join(", ")}. Check each line is in the right voice.`);
  }
  return notes;
}
