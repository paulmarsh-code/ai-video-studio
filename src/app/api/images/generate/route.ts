// Generate an image through the configured provider (decision D15).
// Returns 501 when no provider is configured — the UI then offers manual upload only.

import fs from "node:fs";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { cleanBaseCode, storeAsset } from "@/lib/assetStore";
import { getImageProvider, imageSettings, SIZES } from "@/lib/providers/images";
import { frameVariant, recordDraw, testMode } from "@/lib/testRecords";
import { renderLayoutForShot } from "@/lib/layoutImage";
import { framePadding, renderBackgroundForShot, sliceForCamera } from "@/lib/backgroundImage";
import { softBandLine } from "@/lib/domain/plate";
import { drawsOnSet, pasteSet, renderBlockingOnSet } from "@/lib/onSet";
import sharp from "sharp";
import { renderBlockingForShot, renderBlockingOnPlate } from "@/lib/blockingImage";
import { ensurePlate, plateNumbers, withoutGuests } from "@/lib/plateImage";
import { ensureHeldItems } from "@/lib/heldItemsServer";
import * as repo from "@/lib/repo";
import { nameCharacterRefs } from "@/lib/namedRefs";
import type { PlanCamera } from "@/lib/domain/types";

export async function POST(req: Request) {
  const provider = getImageProvider();
  if (!provider) return NextResponse.json({ error: "No image provider is connected. Copy the prompt into ChatGPT and upload the image." }, { status: 501 });
  const body = (await req.json()) as { projectId?: string; baseCode?: string; kind?: string; prompt?: string; refAssetIds?: string[]; size?: "portrait" | "landscape" | "square"; layoutShotId?: string; backgroundShotId?: string; blockingShotId?: string; baseAssetId?: string; backgroundCamera?: { sceneId: string; camera: PlanCamera }; test?: { panelCode: string; kind: "draw" | "correction" | "redraw"; variant: string; conflicts?: string[] } };
  if (!body.projectId || !body.baseCode || !body.prompt) return NextResponse.json({ error: "projectId, baseCode and prompt are required" }, { status: 400 });
  const db = await getDb();
  const refs: { data: Buffer; mime: string; name: string }[] = (body.refAssetIds ?? []).map((id) => repo.getAsset(db, id)).filter((a) => a && fs.existsSync(a.path))
    .map((a) => ({ data: fs.readFileSync(a!.path), mime: a!.mime, name: a!.assetCode }));
  // Each character's reference carries their name across the top (D109), the same name their
  // stand-in in image 1 is labelled with, so a face and its clothes are bound to one name. Unnamed,
  // GPT drew Nina in Jade's place with Jade's satchel.
  const sceneOfShot = body.blockingShotId ? repo.getShot(db, body.blockingShotId)?.sceneId : undefined;
  await nameCharacterRefs(db, body.projectId, body.refAssetIds ?? [], refs, sceneOfShot);
  // A correction edits the picture itself (D34): it goes first, the shot to change.
  if (body.baseAssetId) {
    const a = repo.getAsset(db, body.baseAssetId);
    if (a && fs.existsSync(a.path)) refs.unshift({ data: fs.readFileSync(a.path), mime: a.mime, name: "picture_to_fix.png" });
  }
  // The blocking frame (D34) goes first, as the shot to finish; it already holds the
  // background and the layout, so those aren't sent separately.
  // Version C (D66, D67): image 1 on the camera's finished plate, checked against the venue's views.
  let onPlateOf: { plate: Buffer; area: Buffer; W: number; H: number } | undefined;
  let onSetOf: { set: Buffer; area: Buffer; W: number; H: number } | undefined;
  let imageOne = false;
  let guestsRemoved = 0;
  if (body.blockingShotId) {
    const shot = repo.getShot(db, body.blockingShotId);
    if (shot) await ensureHeldItems(db, body.projectId);
    let png: Buffer | null = null;
    // On the fixed set (D103): image 1 is the set from this camera with the stand-ins.
    if (shot && drawsOnSet(db, shot.sceneId)) {
      const r = await renderBlockingOnSet(db, body.blockingShotId);
      if (r) { png = r.png; onSetOf = { set: r.set, area: r.area, W: r.W, H: r.H }; }
    }
    if (!png && frameVariant() === "fill") {
      try {
        const plate = await ensurePlate(db, body.blockingShotId, provider, body.test ? { panelCode: body.test.panelCode, variant: body.test.variant } : undefined);
        const on = plate ? await renderBlockingOnPlate(db, body.blockingShotId, plate) : null;
        if (plate && on) { png = on.png; onPlateOf = { plate, area: on.area, W: on.W, H: on.H }; }
      } catch (e) {
        const error = e instanceof Error ? e.message : String(e);
        console.error(`[images/generate] background plate for ${body.baseCode}: ${error}`);
        return NextResponse.json({ error: `Couldn't make this camera's background: ${error}` }, { status: 502 });
      }
    }
    png ??= await renderBlockingForShot(db, body.blockingShotId);
    imageOne = !!png;
    // Not on a finished plate (D100): image 1's soft bands above and below the venue views are
    // unfinished, and the request says so, or GPT keeps them as a blurred roof.
    if (png && !onPlateOf && !onSetOf && frameVariant() !== "box") {
      const meta = await sharp(png).metadata();
      const pad = meta.width && meta.height ? framePadding(db, body.blockingShotId, meta.width, meta.height) : null;
      const venue = shot ? repo.getScene(db, shot.sceneId)?.venue : undefined;
      const line = pad ? softBandLine(pad, venue?.setting === "exterior") : "";
      if (line) body.prompt = `${body.prompt}\n${line}`;
    }
    // An approved picture from this same camera goes without its background guests (D74), so GPT
    // can't copy their places: they are filled from the camera's plate, the same empty view.
    if (onPlateOf && shot) {
      const scene = repo.getScene(db, shot.sceneId);
      for (const id of body.refAssetIds ?? []) {
        const panel = scene?.panels.find((x) => x.imageAssetId === id);
        const theirs = panel ? scene?.shots.find((x) => x.panelId === panel.id)?.spec : undefined;
        if (!theirs || theirs.cameraId !== shot.spec.cameraId) continue;
        const a = repo.getAsset(db, id);
        const k = refs.findIndex((r) => r.name === a?.assetCode);
        if (k < 0) continue;
        const clean = await withoutGuests(refs[k].data, onPlateOf.plate, theirs.visibleIds.length);
        if (clean.removed) { refs[k] = { ...refs[k], data: clean.png, mime: "image/png" }; guestsRemoved += clean.removed; }
      }
    }
    if (png) {
      const at = body.baseAssetId ? 1 : 0;
      refs.splice(at, 0, { data: Buffer.from(png), mime: "image/png", name: "blocking_frame.png" });
      // Test B (D60): image 1 is a grey-box room, so the room's look from this camera goes right
      // after it, as image 2, which is what the request says.
      if (frameVariant() === "box" && body.backgroundShotId) {
        const look = await renderBackgroundForShot(db, body.backgroundShotId);
        if (look) refs.splice(at + 1, 0, { data: Buffer.from(look), mime: "image/png", name: "room_look.png" });
      }
      body.backgroundShotId = undefined;
      body.layoutShotId = undefined;
    }
  }
  // A clip's start frame (D199): image 1 is what its camera sees behind everyone, cut from the
  // approved 360 at the camera the positions plan places, so the room is the same pixels for the
  // same angle in every frame and every scene. Before this, each frame redrew the walls from the
  // whole venue pictures and things moved.
  if (body.backgroundCamera && !body.baseAssetId) {
    const scene = repo.getScene(db, body.backgroundCamera.sceneId);
    const plan = scene?.plan?.data;
    const png = plan ? await sliceForCamera(db, body.backgroundCamera.sceneId, plan, body.backgroundCamera.camera).catch(() => null) : null;
    if (png) {
      refs.unshift({ data: Buffer.from(png), mime: "image/png", name: "background_from_360.png" });
      imageOne = true;
      body.prompt = `${body.prompt}\nImage 1 is the room behind everyone exactly as this camera sees it, cut from the room's approved 360 view: keep every wall, window, shelf and object in it exactly as it is and where it is, and draw the people and props in front of it.`;
    }
  }
  // The background this camera sees, cut from the room's 360° ring (D20).
  if (body.backgroundShotId) {
    const png = await renderBackgroundForShot(db, body.backgroundShotId);
    if (png) refs.push({ data: Buffer.from(png), mime: "image/png", name: "background.png" });
  }
  // The layout sketch from the floor plan goes last (D18f).
  if (body.layoutShotId) {
    const png = await renderLayoutForShot(db, body.layoutShotId);
    if (png) refs.push({ data: Buffer.from(png), mime: "image/png", name: "layout_sketch.png" });
  }
  try {
    // Image 1 (or the picture being fixed) goes full size (D67): GPT keeps a sharp background.
    let img = await provider.generate(body.prompt, refs, body.size ?? "portrait", { firstFullSize: imageOne || !!body.baseAssetId });
    // On the fixed set (D103): the set goes back over everything that isn't a person. If GPT moved
    // the room too far for that, it draws once more, and the closer of the two is used.
    // Not pasted back by default (D107): GPT redraws the whole picture, and the set pasted over a
    // shifted room made a patchwork. The storyboard is the plan and preview for the clips, so the
    // set guides GPT as image 1 and that is enough. STORYBOARD_PASTE=1 pastes it back, for tests.
    const pasteBack = !!onSetOf && /^(1|true|yes)$/i.test(process.env.STORYBOARD_PASTE ?? "");
    let pasted = onSetOf && pasteBack ? await pasteSet(img.data, onSetOf.set, onSetOf.area, onSetOf.W, onSetOf.H).catch(() => null) : null;
    if (onSetOf && pasteBack && pasted && !pasted.pasted) {
      const again = await provider.generate(body.prompt, refs, body.size ?? "portrait", { firstFullSize: true }).catch(() => null);
      const p2 = again ? await pasteSet(again.data, onSetOf.set, onSetOf.area, onSetOf.W, onSetOf.H).catch(() => null) : null;
      if (again && p2 && p2.moved < pasted.moved) { img = { ...again, providerNote: `${again.providerNote ?? ""} (second try; the first moved the room ${pasted.moved.toFixed(3)})`.trim() }; pasted = p2; }
    }
    const data = pasted?.png ?? img.data;
    // GPT's own picture is kept beside it, to see what the paste changed.
    if (pasted) storeAsset(db, { projectId: body.projectId, baseCode: cleanBaseCode(`${body.baseCode}_GPT`), kind: "image-raw", ext: "png", mime: img.mime, data: img.data, note: "before the set was pasted back" });
    const saved = storeAsset(db, {
      projectId: body.projectId, baseCode: cleanBaseCode(body.baseCode), kind: body.kind ?? "image", ext: "png", mime: pasted ? "image/png" : img.mime, data,
      note: pasted ? `${img.providerNote ?? ""} On the fixed set: ${pasted.pasted ? "room pasted back" : "room NOT pasted back (GPT moved it too far)"}, ${pasted.keptPeople} people kept, room moved ${pasted.moved.toFixed(3)}.`.trim() : img.providerNote,
    });
    const numbers = onPlateOf ? await plateNumbers(img.data, onPlateOf.plate, onPlateOf.area, onPlateOf.W, onPlateOf.H).catch(() => undefined) : undefined;
    // Test mode (B4): keep exactly what this picture was drawn from.
    if (testMode() && body.test) {
      const s = imageSettings();
      const ids = [...(body.baseAssetId ? [body.baseAssetId] : []), ...(body.refAssetIds ?? [])];
      recordDraw({
        panelCode: body.test.panelCode, kind: body.test.kind, variant: body.test.variant, prompt: body.prompt, conflicts: body.test.conflicts,
        inputs: refs.map((r) => { const a = ids.map((id) => repo.getAsset(db, id)).find((x) => x?.assetCode === r.name); return { name: r.name, data: r.data, mime: r.mime, assetId: a?.id, assetCode: a?.assetCode }; }),
        model: s.model, quality: s.quality, size: SIZES[body.size ?? "portrait"], endpoint: refs.length ? "images/edits" : "images/generations",
        output: { assetId: saved.id, data, note: img.providerNote },
        extras: onPlateOf && numbers ? [
          { name: "draw_area.png", data: onPlateOf.area },
          { name: "plate.png", data: onPlateOf.plate },
          { name: "background.json", data: JSON.stringify({ ...numbers, guestsTakenOutOfTheApprovedPicture: guestsRemoved }, null, 2) },
        ] : undefined,
      });
    }
    return NextResponse.json(saved);
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error(`[images/generate] ${body.baseCode} (${refs.length} reference pictures): ${error}`);
    return NextResponse.json({ error }, { status: 502 });
  }
}
