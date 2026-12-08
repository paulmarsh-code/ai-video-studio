// D205: a silent reaction after a line stays on the speaker. Seedance acted Chase's reactions big
// (a palm held up, a shrug, a smirk) and Paul cut all three from scene 10.
import { describe, expect, it } from "vitest";
import type { ClipPanel } from "../src/lib/domain/clips";
import { seedancePack } from "../src/lib/domain/seedance";

const plan = { aspect: "9:16" as const, bounds: { minX: -4, maxX: 4, minY: 0, maxY: 8 }, views: [], actors: [{ characterId: "grace", position: { x: 0, y: 6 } }, { characterId: "chase", position: { x: 0, y: 3 } }], furniture: [], cameras: [] };
const P = (order: number, description: string, dialogue: ClipPanel["dialogue"], subjectId: string): ClipPanel =>
  ({ order, durationSec: 4, description, dialogue, spec: { code: `P${order}`, subjectId, visibleIds: ["grace", "chase"], excludedIds: [], presentIds: ["grace", "chase"], audioMode: "on", durationSec: 4, venueName: "v" } as never });
const base = { cast: [{ id: "grace", name: "Grace" }, { id: "chase", name: "Chase" }], plan: plan as never, venueName: "Office", aspect: "9:16", views: [], people: { grace: {}, chase: {} }, voices: { grace: "gv" }, props: [] };

describe("D205 silent reactions", () => {
  it("keeps the camera on the speaker, the reaction small", () => {
    const pack = seedancePack({ ...base, panels: [P(1, "Grace speaks sharply.", [{ characterId: "grace", text: "Your bonus." }], "grace"), P(2, "Chase lifts his hand in a defensive gesture.", [], "chase")] });
    expect(pack.prompt).toMatch(/\(on Grace\): Chase lifts his hand/);
    expect(pack.prompt).toMatch(/The camera stays on Grace; Chase's reaction is seen only past Grace's shoulder, small and still/);
  });
  it("leaves walking out alone", () => {
    const pack = seedancePack({ ...base, panels: [P(1, "Grace points at the door.", [{ characterId: "grace", text: "Go!" }], "grace"), P(2, "Chase turns sharply on his heel and storms out.", [], "chase")] });
    expect(pack.prompt).toMatch(/\(on Chase\): Chase turns sharply/);
    expect(pack.prompt).not.toMatch(/camera stays on/);
  });
});
