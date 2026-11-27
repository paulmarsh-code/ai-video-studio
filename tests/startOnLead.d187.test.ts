// D187: a clip opens on whoever acts or speaks first, and the camera is on whoever speaks.
import { describe, expect, it } from "vitest";
import { elementKey, leadOf, sceneClips, type ClipPanel } from "../src/lib/domain/clips";

const plan = {
  aspect: "9:16" as const, bounds: { minX: -5, maxX: 5, minY: 0, maxY: 10 }, views: [], lineOfAction: ["ava", "bo"] as [string, string],
  actors: [{ characterId: "ava", position: { x: 1, y: 5 } }, { characterId: "bo", position: { x: -1, y: 5 } }],
  furniture: [{ id: "t", name: "small table", position: { x: 0, y: 5 }, radiusM: 0.4 }], cameras: [],
};
const cast = [{ id: "ava", name: "Ava Stone", pronoun: "she" as const }, { id: "bo", name: "Bo Lind", pronoun: "she" as const }];
const P = (order: number, description: string, dialogue: ClipPanel["dialogue"] = []): ClipPanel =>
  ({ order, durationSec: 4, description, dialogue, imageAssetId: `pic${order}`, spec: { code: `P${order}`, visibleIds: ["ava", "bo"], excludedIds: [], presentIds: ["ava", "bo"], cameraId: "cam", shot: "wide", audioMode: "on", durationSec: 4, venueName: "v" } as never });
const elements = { [elementKey.character("ava")]: { id: "1", name: "Ava" }, [elementKey.character("bo")]: { id: "2", name: "Bo" }, [elementKey.venue("v1")]: { id: "3", name: "Café" } };
const name = (id: string) => cast.find((c) => c.id === id)!.name;

describe("Open on whoever acts or speaks first (D187)", () => {
  it("the lead is the first speaker, else the first person the words name", () => {
    expect(leadOf(P(1, "Ava nods.", [{ characterId: "bo", text: "Hi." }]), ["ava", "bo"], name)).toBe("bo");
    expect(leadOf(P(1, "Bo pulls a face as Ava watches."), ["ava", "bo"], name)).toBe("bo");
    expect(leadOf(P(1, "They wait."), ["ava", "bo"], name, [P(2, "x", [{ characterId: "ava", text: "So?" }])])).toBe("ava");
  });
  it("warns when the clip before ends on someone else, and puts the camera on each speaker", () => {
    const panels = [P(1, "Ava talks.", [{ characterId: "ava", text: "I saw him." }]), P(2, "Bo pulls a face.", [{ characterId: "bo", text: "Him?" }]), P(3, "Ava nods.", [{ characterId: "ava", text: "Yes." }])];
    const clips = sceneClips({ panels, cast: cast as never, plan: plan as never, venue: { id: "v1", name: "Café" }, elements, frames: {} as never, kept: [{ from: 1, to: 1, frameAssetId: "last" }] as never });
    const c = clips.find((x) => x.panels[0] === 2)!;
    expect(c.start).toMatchObject({ from: "previous clip", on: "Bo", shows: "Ava" });
    expect(c.prompt).toContain("The clip opens on Bo, as framed in 图片1.");
    expect(c.prompt).toContain("Whoever speaks is on screen facing the camera, with the lip-sync on their own face: when Ava speaks, cut to Ava's face, seen from the front.");
  });
  it("no warning when the clip before ends on the same person", () => {
    const panels = [P(1, "Bo talks.", [{ characterId: "bo", text: "Look." }]), P(2, "Bo leans in.", [{ characterId: "bo", text: "Him." }]), P(3, "Ava nods.", [{ characterId: "ava", text: "Yes." }])];
    const clips = sceneClips({ panels, cast: cast as never, plan: plan as never, venue: { id: "v1", name: "Café" }, elements, frames: {} as never, kept: [{ from: 1, to: 1, frameAssetId: "last" }] as never });
    const c = clips.find((x) => x.panels[0] === 2)!;
    expect(c.start?.on).toBe("Bo");
    expect(c.start?.shows).toBeUndefined();
  });
});
