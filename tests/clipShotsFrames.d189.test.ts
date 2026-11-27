// D189: the take review reads "0–2 s: …" requests, so it checks the sound of start-frame clips.
import { describe, expect, it } from "vitest";
import { clipShots, speechChecks } from "../src/lib/domain/clipReview";

describe("Sound check on start-frame requests (D189)", () => {
  it("reads each timed moment and its line", () => {
    const prompt = 'What happens, in order:\n0–2 s: Samantha pulls a face. No one speaks.\n2–6 s: Samantha leans in. Samantha says, incredulous, naturally, accurate lip-sync: "That slime ball guy you told me about?"\n6–8 s: Jade nods. Jade says, terse: "Yes, him."\nVoices.';
    const s = clipShots(prompt);
    expect(s.map((x) => [x.n, x.from, x.to, x.speaker, x.line])).toEqual([[1, 0, 2, undefined, undefined], [2, 2, 6, "Samantha", "That slime ball guy you told me about?"], [3, 6, 8, "Jade", "Yes, him."]]);
    const heard = speechChecks(s, { text: "", words: [{ word: "Yes,", start: 6.3, end: 6.5 }, { word: "him.", start: 6.5, end: 6.8 }] });
    expect(heard[2].ok).toBe(true);
    expect(heard[1].notes).toContain("the line isn't heard in this shot");
  });
});
