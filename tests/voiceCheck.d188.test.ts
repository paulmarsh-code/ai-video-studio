// D188: the voice check flags a stretch of speech in no clear voice, or the wrong one.
import { describe, expect, it } from "vitest";
import { bestVoice, speechStretches, voiceNotes } from "../src/lib/domain/voiceCheck";

describe("Voice check (D188)", () => {
  it("finds speech between quiet gaps and skips stretches too short to judge", () => {
    const r = 16000, x = new Float32Array(r * 4);
    for (let k = r * 0.5; k < r * 1.5; k++) x[k] = 0.2 * Math.sin(k / 5);
    for (let k = r * 2.5; k < r * 2.8; k++) x[k] = 0.2 * Math.sin(k / 5);
    const s = speechStretches(x, r);
    expect(s).toHaveLength(1);
    expect(s[0].from).toBeCloseTo(0.5, 1);
    expect(s[0].to).toBeCloseTo(1.5, 1);
  });
  it("a voice is only named when it clearly leads", () => {
    expect(bestVoice({ Jade: 0.6, Samantha: 0.38 })).toBe("Jade");
    expect(bestVoice({ Jade: 0.59, Samantha: 0.59 })).toBeUndefined();
    expect(bestVoice({ Jade: 0.3, Samantha: 0.2 })).toBeUndefined();
  });
  it("says what to listen for", () => {
    const S = (from: number, best?: string) => ({ from, to: from + 1, scores: { Jade: 0.5, Samantha: 0.5 }, best });
    expect(voiceNotes([S(1, "Samantha"), S(3, "Jade")], ["Samantha", "Jade"])).toEqual([]);
    expect(voiceNotes([S(1, "Samantha")], ["Samantha", "Jade"])).toEqual([]);
    expect(voiceNotes([S(1)], ["Jade"])[0]).toMatch(/isn't clearly Jade or Samantha/);
    expect(voiceNotes([S(1, "Samantha")], ["Jade"])[0]).toMatch(/sounds like Samantha, who has no line/);
    expect(voiceNotes([S(1, "Jade"), S(3, "Samantha")], ["Samantha", "Jade"])[0]).toMatch(/order Jade, Samantha/);
  });
});
