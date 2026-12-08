// D199: a start frame's background is its camera's slice of the approved 360, and a key prop goes
// in as the side that camera sees. Visible failure (Paul, scene 10): the desk, its monitor, phone,
// cups and brochures, and the glass door moved from frame to frame.
import { describe, expect, it } from "vitest";
import { onlyTheseProps, overShoulderCamera, propSideFor } from "../src/lib/domain/clips";

const plan = { aspect: "9:16", bounds: { minX: -2.25, maxX: 2.25, minY: 0, maxY: 5.5 }, views: [], furniture: [], cameras: [],
  actors: [{ characterId: "grace", position: { x: 0, y: 5 } }, { characterId: "chase", position: { x: 0, y: 2.6 } }] } as never;

describe("Start frame camera from the positions plan (D199)", () => {
  it("looks at the lead from behind the other person", () => {
    const cam = overShoulderCamera(plan, "grace", ["chase"])!;
    expect(cam.lookAt).toEqual({ x: 0, y: 5 });
    expect(cam.position.y).toBeLessThan(2.6);
  });
  it("picks the key prop's side the camera sees", () => {
    const desk = { imageAssetId: "a", sides: [{ lookDeg: 90, imageAssetId: "from-visitor" }, { lookDeg: 270, imageAssetId: "from-grace" }] };
    expect(propSideFor(desk, overShoulderCamera(plan, "grace", ["chase"]))).toBe("from-visitor");
    expect(propSideFor(desk, overShoulderCamera(plan, "chase", ["grace"]))).toBe("from-grace");
    expect(propSideFor({ imageAssetId: "only" }, undefined)).toBe("only");
  });
  it("a picked-up prop is never doubled", () => {
    expect(onlyTheseProps(["the pile of creator invoices"])).toContain("when someone picks one up, its place is left empty and there is never a second one");
  });
});
