// D196: the Seedance pack. The walls come from the room's 360 by where everyone is, the people
// from their picture boards, the voices from their files, and the prompt names each by number.
// Visible failure: the shelves behind Grace changed between scenes 7 and 9.
import { describe, expect, it } from "vitest";
import type { ClipPanel } from "../src/lib/domain/clips";
import { seedancePack, SEEDANCE_CREDITS_PER_SEC } from "../src/lib/domain/seedance";

const views = [
  { name: "built-in shelving wall", directionDeg: 90 },
  { name: "glass partition", directionDeg: 270 },
  { name: "city windows", directionDeg: 0 },
  { name: "entrance door and coat cupboard", directionDeg: 180 },
];
const plan = {
  aspect: "9:16" as const, bounds: { minX: -4, maxX: 4, minY: 0, maxY: 8 }, views,
  actors: [{ characterId: "grace", position: { x: 0, y: 6 } }, { characterId: "gayle", position: { x: 0.4, y: 3.5 } }],
  furniture: [], cameras: [{ id: "cam", position: { x: 0, y: 6.4 }, lookAt: { x: 0, y: 2 }, fovDeg: 40, heightM: 1.2 }],
};
const cast = [{ id: "grace", name: "Grace Adeyemi" }, { id: "gayle", name: "Gayle" }];
const P = (order: number, description: string, dialogue: ClipPanel["dialogue"], visible = ["grace", "gayle"]): ClipPanel =>
  ({ order, durationSec: 4, description, dialogue, spec: { code: `P${order}`, visibleIds: visible, excludedIds: [], presentIds: visible, cameraId: "cam", shot: "medium", audioMode: "on", durationSec: 4, venueName: "v" } as never });
const base = {
  cast, plan: plan as never, venueName: "Finance director's office", aspect: "9:16",
  views: [{ name: "built-in shelving wall", assetId: "wall-shelves" }, { name: "glass partition", assetId: "wall-glass" }, { name: "city windows", assetId: "wall-windows" }, { name: "entrance door and coat cupboard", assetId: "wall-door" }],
  people: { grace: { front: "g-front", face: "g-face", wardrobe: "navy trouser suit" }, gayle: { front: "y-front", face: "y-face" } },
  voices: { grace: "g-voice", gayle: "y-voice" },
  props: [{ name: "notepad", assetId: "pad" }],
};

describe("Seedance pack (D196)", () => {
  const panels = [P(1, "Gayle grips her notepad.", [{ characterId: "gayle", text: "It was Chase." }]), P(2, "Grace leans forward.", [{ characterId: "grace", text: "And what?" }])];
  const pack = seedancePack({ ...base, panels, startFrame: "start" });

  it("numbers the start frame first, then the walls behind each person, then the people, then props", () => {
    expect(pack.images.map((x) => x.assetId)).toEqual(["start", "wall-shelves", "wall-glass", "g-front", "g-face", "y-front", "y-face", "pad"]);
  });
  it("names the 360 wall behind each person by its number, and holds every object on it", () => {
    expect(pack.prompt).toContain("behind Grace, the built-in shelving wall, exactly as in @Image2; behind Gayle, the glass partition, exactly as in @Image3");
    expect(pack.prompt).toContain("nothing added, moved, swapped or removed");
    expect(pack.prompt).not.toContain("city windows");
  });
  it("binds each person to their boards and each speaker to their own voice file", () => {
    expect(pack.prompt).toContain("Grace is the person in @Image4, with the face in @Image5, in navy trouser suit.");
    expect(pack.audios).toEqual([{ n: 1, assetId: "y-voice", what: "Gayle's voice" }, { n: 2, assetId: "g-voice", what: "Grace Adeyemi's voice" }]);
    expect(pack.prompt).toContain("Gayle speaks only in the voice of @Audio1; Grace speaks only in the voice of @Audio2.");
    expect(pack.prompt).toContain('"It was Chase."');
    expect(pack.prompt).toContain("These are the only 2 lines");
  });
  it("opens on the start frame, keeps Seedance's limits and prices the clip", () => {
    expect(pack.prompt).toContain("@Image1 is the first frame of this clip");
    expect(pack.seconds).toBeGreaterThanOrEqual(4);
    expect(pack.seconds).toBeLessThanOrEqual(30);
    expect(pack.credits).toBe(Math.round(pack.seconds * SEEDANCE_CREDITS_PER_SEC));
    expect(pack.missing).toEqual([]);
  });
  it("a shot of one person takes the walls its camera faces (D194)", () => {
    const one = seedancePack({ ...base, panels: [P(1, "Grace reads her screen.", [], ["grace"])] });
    expect(one.images.map((x) => x.assetId)).toContain("wall-glass");
    expect(one.images.map((x) => x.assetId)).not.toContain("wall-shelves");
    expect(one.prompt).toContain("the camera faces the glass partition, exactly as in @Image1");
  });
  it("keeps the clothes to a few words; the board holds the detail", async () => {
    const { shortWardrobe } = await import("../src/lib/domain/seedance");
    expect(shortWardrobe("Single-breasted navy two-piece trouser suit in medium-weight worsted wool with a structured shoulder; white silk blouse")).toBe("single-breasted navy two-piece trouser suit");
  });
  it("names a prop with no picture as missing", () => {
    const m = seedancePack({ ...base, panels, props: [{ name: "pile of creator invoices" }] });
    expect(m.missing).toContain("a picture of the pile of creator invoices");
  });
  it("says what is missing: a voice file or a wall picture", () => {
    const m = seedancePack({ ...base, panels, voices: { grace: "g-voice" }, views: base.views.filter((v) => v.assetId !== "wall-glass") });
    expect(m.missing).toEqual(["a 360 picture of the glass partition", "Gayle's voice file"]);
  });
});

describe("Only the props are loose in the room (D198)", () => {
  it("lists the props as the only loose things and rules out extras", async () => {
    const { onlyTheseProps } = await import("../src/lib/domain/clips");
    const t = onlyTheseProps(["the desk", "the pile of creator invoices"]);
    expect(t).toContain("The only loose things in the room are: the desk; the pile of creator invoices.");
    expect(t).toContain("no extra cups, papers, brochures, magazines, folders, bags, mats or clothes, and no extra chairs");
  });
});

describe("Clothes words name the garment and anything worn on the face (D201)", () => {
  it("skips a style intro and keeps glasses", async () => {
    const { shortWardrobe } = await import("../src/lib/domain/seedance");
    expect(shortWardrobe("Contemporary, expensive-looking British smart-casual executive style. Beautifully tailored deep midnight-navy two-piece suit with a fitted jacket")).toBe("beautifully tailored deep midnight-navy two-piece suit");
    expect(shortWardrobe("Her usual navy two-piece trouser suit, white silk blouse, black pumps and watch, exactly as usual, plus dark rectangular-framed glasses (thin dark tortoiseshell-brown frames, as in scene 7), always worn. No bag.")).toBe("navy two-piece trouser suit, plus dark rectangular-framed glasses (thin dark tortoiseshell-brown frames, as in scene 7)");
  });
});

describe("Height, framing and feelings (D202)", () => {
  it("reads a height from the appearance words", async () => {
    const { heightOf } = await import("../src/lib/domain/seedance");
    expect(heightOf("Slim, lean build, approximately 5'7 (170 cm), always upright")).toBe("approximately 5'7 (170 cm)");
    expect(heightOf("Medium build, UK size 12, approximately 5 ft 6 (168 cm)")).toBe("approximately 5 ft 6 (168 cm)");
    expect(heightOf("no numbers here")).toBeUndefined();
  });
  it("rules out face-filling close-ups and unasked-for tears", () => {
    const pack = seedancePack({ ...base, panels: [P(1, "Grace speaks.", [{ characterId: "grace", text: "Sick." }])] });
    expect(pack.prompt).toContain("no shot closer than a medium close-up");
    expect(pack.prompt).toContain("nobody cries or has tears in their eyes unless a moment says so");
  });
});

describe("What is behind each person in a medium shot (D203)", () => {
  it("adds a closer 360 slice per person and names it in the prompt", () => {
    const panels = [P(1, "Gayle grips her notepad.", [{ characterId: "gayle", text: "It was Chase." }])];
    const pk = seedancePack({ ...base, panels, closeBehind: (id) => `/slice?lead=${id}` });
    expect(pk.images.filter((x) => x.href).map((x) => x.href)).toEqual(["/slice?lead=grace", "/slice?lead=gayle"]);
    expect(pk.prompt).toContain("In medium shots and closer, the background is: behind Grace, exactly as in @Image3");
  });
});
