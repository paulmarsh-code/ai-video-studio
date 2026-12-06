// D195: what is behind each person comes from the floor plan and the venue's named views, and the
// set dressing agrees with the people and the camera (D191–D194, scenes 5, 7 and 9 by hand).
import { describe, expect, it } from "vitest";
import { SET_DRESSING, behindEach, behindWords, elementKey, sceneClips, type ClipPanel } from "../src/lib/domain/clips";
import { framePrompt } from "../src/lib/sceneClips";
import { ringSectors, viewSlice, viewsInSlice } from "../src/lib/domain/panorama";

// Grace's office: Grace at her desk on the shelving side (+y), Gayle on the visitor side (−y).
// Looking at Grace from Gayle is looking +y (90°): the shelving wall. Looking at Gayle is −y (270°):
// the glass partition. The windows (0°) and the door wall (180°) are behind neither.
const views = [
  { name: "shelving wall", directionDeg: 90 },
  { name: "glass partition", directionDeg: 270 },
  { name: "city windows", directionDeg: 0 },
  { name: "entrance door and coat cupboard", directionDeg: 180 },
];
const plan = {
  aspect: "9:16" as const, bounds: { minX: -4, maxX: 4, minY: 0, maxY: 8 }, views,
  actors: [{ characterId: "grace", position: { x: 0, y: 6 } }, { characterId: "gayle", position: { x: 0.4, y: 3.5 } }],
  furniture: [], cameras: [{ id: "cam", position: { x: 0, y: 6.4 }, lookAt: { x: 0, y: 2 }, fovDeg: 40, heightM: 1.2 }],
};
const cast = [{ id: "grace", name: "Grace Adeyemi", pronoun: "she" as const }, { id: "gayle", name: "Gayle", pronoun: "she" as const }];
const first = (id: string) => cast.find((c) => c.id === id)!.name.split(" ")[0];

describe("What is behind each person (D195)", () => {
  it("names the wall behind each person from where the others stand", () => {
    expect(behindEach(plan as never, ["grace", "gayle"])).toEqual({ grace: "shelving wall", gayle: "glass partition" });
    expect(behindWords(behindEach(plan as never, ["grace", "gayle"]), first)).toBe("behind Grace, the shelving wall; behind Gayle, the glass partition");
  });
  it("says nothing with one person, or without the venue's views", () => {
    expect(behindEach(plan as never, ["grace"])).toEqual({});
    expect(behindEach({ ...plan, views: [] } as never, ["grace", "gayle"])).toEqual({});
  });
  it("a camera at Grace's desk looking out sees the glass partition, not the shelves behind her (D194)", () => {
    const seen = viewsInSlice(ringSectors(views), viewSlice(plan as never, plan.cameras[0] as never)).filter((v) => v.share >= 0.15).map((v) => v.name);
    expect(seen).toContain("glass partition");
    expect(seen).not.toContain("shelving wall");
  });
  it("goes into the clip's request with the set dressing", () => {
    const P = (order: number, description: string, dialogue: ClipPanel["dialogue"]): ClipPanel =>
      ({ order, durationSec: 4, description, dialogue, spec: { code: `P${order}`, visibleIds: ["grace", "gayle"], excludedIds: [], presentIds: ["grace", "gayle"], cameraId: "cam", shot: "wide", audioMode: "on", durationSec: 4, venueName: "v" } as never });
    const panels = [P(1, "Grace looks up.", [{ characterId: "grace", text: "So why am I only hearing about this now?" }]), P(2, "Gayle grips her notepad.", [{ characterId: "gayle", text: "It was Chase." }])];
    const elements = { [elementKey.character("grace")]: { id: "1", name: "Grace" }, [elementKey.character("gayle")]: { id: "2", name: "Gayle" }, [elementKey.venue("v1")]: { id: "3", name: "Office" } };
    const [c] = sceneClips({ panels, cast: cast as never, plan: plan as never, venue: { id: "v1", name: "Office" }, elements, frames: { "1-2": { start: "s", startApproved: true } } as never });
    expect(c.prompt).toContain("What is behind each person, from every camera angle: behind Grace, the shelving wall; behind Gayle, the glass partition.");
    expect(c.prompt).toContain(SET_DRESSING);
  });
  it("every start frame is asked for with the set dressing", () => {
    const p = framePrompt({ which: "start", venue: "Office", aspect: "9:16", people: [{ name: "Grace" }], props: [{ name: "monitor" }], moment: "Grace reads." });
    expect(p).toContain("never a clear human face");
    expect(p).toContain("no jacket over a chair for someone in their jacket");
    expect(p).toContain("from behind, only its plain back is seen");
  });
});
