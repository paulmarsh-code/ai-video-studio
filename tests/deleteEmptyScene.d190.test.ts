// D190: a scene with no panels can be deleted; one with panels can't.
import { describe, expect, it } from "vitest";

describe("Delete an empty scene (D190)", () => {
  it("removes a scene with no storyboard, and refuses one with panels", async () => {
    const { openDb } = await import("../src/db/client");
    const studio = await import("../src/lib/studioRepo");
    const repo = await import("../src/lib/repo");
    const db = await openDb(":memory:");
    const pid = studio.createProject(db, { name: "T", format: "Advert", audience: "", outline: "", parts: 1, partSec: 30, aspect: "9:16", style: "", genre: "comedy" });
    studio.addCharacter(db, pid, { name: "Jade", pronoun: "she", role: "lead" });
    const venueId = studio.addVenue(db, pid, "Kitchen");
    const empty = studio.addScene(db, pid, { title: "Oops", venueId, castIds: ["jade"] });
    const full = studio.addScene(db, pid, { title: "Real", venueId, castIds: ["jade"] });
    studio.saveStoryboard(db, full, { story: "x", targetSec: 15, panels: [{ action: "Jade sits at the table.", inFrame: ["jade"], line: "", emotion: "calm", seconds: 4 }] });
    studio.deleteEmptyScene(db, empty);
    expect(repo.getScene(db, empty)).toBeFalsy();
    expect(() => studio.deleteEmptyScene(db, full)).toThrow(/has panels/);
    expect(repo.getScene(db, full)).toBeTruthy();
  });
});
