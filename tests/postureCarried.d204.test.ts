// D204: someone who stands up stays standing in later clips, though the positions words say seated.
import { describe, expect, it } from "vitest";
import { posesFromPositions, postureSincePositions, posturesFromWords, startPose } from "../src/lib/domain/panelWords";
import type { GeometryPlanData } from "../src/lib/domain/types";

const people = [{ id: "grace", name: "Grace Adeyemi" }, { id: "chase", name: "Chase" }];
const plan: GeometryPlanData = {
  aspect: "9:16", bounds: { minX: -3, maxX: 3, minY: 0, maxY: 7 },
  actors: [{ characterId: "grace", position: { x: 0, y: 5 } }, { characterId: "chase", position: { x: 0, y: 2.6 } }],
  furniture: [{ id: "desk", name: "desk", position: { x: 0, y: 4.2 }, radiusM: 0.8 }],
  cameras: [], lineOfAction: ["grace", "chase"], views: [],
};
const note = "The desk stands parallel to the shelving wall. Grace sits behind the desk, facing Chase. Chase stands on the other side of the desk, facing Grace.";
const panels = [
  "Grace simply watches Chase for a full beat, jaw tight.",
  "Grace leans forward, grips the pile of invoices and lifts it up toward Chase as her voice rises.",
  "Grace pushes her chair back with her left hand, stands up behind the desk.",
  "Grace points toward the glass door with her right index finger extended.",
].map((action) => ({ action, subjectId: "grace", visibleIds: ["grace", "chase"] }));
const name = (id: string) => (id === "grace" ? "Grace" : "Chase");
const pron = (id: string) => (id === "grace" ? "she" : "he") as "she" | "he";

describe("D204 posture carried past the positions words", () => {
  const each = posesFromPositions(note, plan, people);
  const poses = posturesFromWords(plan, panels, people, startPose("standing and sitting around the desk", plan), each);

  it("reads each person's start from the positions words", () => {
    expect(each.grace.pose).toBe("sitting");
    expect(each.chase.pose).toBe("standing");
  });
  it("her voice rising does not stand her up", () => {
    expect(poses[1].grace.pose).toBe("sitting");
    expect(poses[1].chase).toBeUndefined();
  });
  it("she stands, then stays standing", () => {
    expect(poses[2].grace).toMatchObject({ pose: "standing", from: "sitting" });
    expect(poses[3].grace).toMatchObject({ pose: "standing", by: "carried" });
  });
  it("a later clip says she is up, over the positions words", () => {
    const later = postureSincePositions(poses[3], each, ["grace", "chase"], name, pron, "start");
    expect(later).toMatch(/Grace is standing, still on her feet/);
    expect(later).toMatch(/overrides/);
    expect(later).not.toMatch(/Chase/);
    // The clip in which she stands still opens with her seated.
    expect(postureSincePositions(poses[2], each, ["grace"], name, pron, "start")).toBe("");
    expect(postureSincePositions(poses[2], each, ["grace"], name, pron, "end")).toMatch(/standing/);
  });
});
