// D206: a change in words reaches the redrawn pictures, not only the description.
import { describe, expect, it } from "vitest";
import { changeOnBoard } from "../src/lib/domain/describe";

describe("D206 change on the board", () => {
  it("tells the picture step what to change", () => {
    const l = changeOnBoard("add a large grey sofa and a coffee table", 4, "place").join("\n");
    expect(l).toMatch(/first 4 input images are how this place looks now/);
    expect(l).toMatch(/add a large grey sofa and a coffee table/);
    expect(l).toMatch(/even if the current pictures don't have it/);
  });
  it("adds nothing for a new venue or no change", () => {
    expect(changeOnBoard("", 4, "place")).toEqual([]);
    expect(changeOnBoard("sofa", 0, "place")).toEqual([]);
  });
});

import { venueSheetRequest } from "../src/lib/domain/describe";
describe("D207 views agree", () => {
  it("asks for furniture to be seen from every panel that faces it", () => {
    expect(venueSheetRequest(["window", "media wall", "entry", "desk"])).toMatch(/seen from behind in the panel looking at that wall/);
  });
});
