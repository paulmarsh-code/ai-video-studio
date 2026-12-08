// What is behind one person in a closer shot (D203), cut from the room's approved 360: the
// over-the-shoulder camera on them from the positions plan, narrowed to a medium shot. Sent with
// the Seedance pack so a closer shot copies the right shelves instead of redrawing them.
// Visible failure (Paul, scene 10 clip 2): the medium shot of Grace had different shelves from
// the wide shot, because the only wall picture was the whole wall.

import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { sliceForCamera } from "@/lib/backgroundImage";
import { overShoulderCamera } from "@/lib/domain/clips";
import * as repo from "@/lib/repo";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const sceneId = u.searchParams.get("sceneId") ?? "";
  const lead = u.searchParams.get("lead") ?? "";
  const fov = Math.min(60, Math.max(10, Number(u.searchParams.get("fov") ?? 24)));
  const db = await getDb();
  const plan = repo.getScene(db, sceneId)?.plan?.data;
  if (!plan) return NextResponse.json({ error: "This scene has no floor plan." }, { status: 404 });
  const others = (plan.actors ?? []).map((a) => a.characterId).filter((id) => id !== lead);
  const cam = overShoulderCamera(plan, lead, others);
  if (!cam) return NextResponse.json({ error: "That person isn't on the plan." }, { status: 404 });
  const png = await sliceForCamera(db, sceneId, plan, { ...cam, fovDeg: fov });
  if (!png) return NextResponse.json({ error: "This venue has no 360 pictures." }, { status: 404 });
  return new NextResponse(new Uint8Array(png), { headers: { "content-type": "image/png", "content-disposition": `inline; filename="behind_${lead}_medium.png"`, "cache-control": "no-store" } });
}
