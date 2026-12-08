// A scene's clips as the clips page shows them and as they are sent to Kling (D113, D123): one
// place, so what Paul sees is exactly what is sent.

import type { DB } from "@/db/client";
import { and, eq } from "drizzle-orm";
import * as t from "@/db/schema";
import { planForShot } from "./domain/geometry";
import { carryBlocking } from "./domain/blocking";
import type { GeometryPlanData, PlanCamera, ShotSpec } from "./domain/types";
export type { ClipFrames };
import * as repo from "./repo";
import * as studio from "./studioRepo";
import { SET_DRESSING, WEARS_OUTER, onlyTheseProps, overShoulderCamera, propSideFor, behindEach, clipKey, elementKey, leadOf, whenLine, sceneClips, type Clip, type ClipFrames, type ClipPanel } from "./domain/clips";
import { ringSectors, viewSlice, viewsInSlice } from "./domain/panorama";
import { isSetPiece } from "./domain/setRender";
import { heightOf, seedancePack, type SeedancePack } from "./domain/seedance";
import { posesFromPositions, postureSincePositions, posturesFromWords, startPose } from "./domain/panelWords";
import { asStaging } from "./domain/story";
import { withPiecePictures } from "./setImage";
import { setPicturesOf } from "./domain/setPictures";

/** The venue's picture towards each wall (D178): the set's own wall picture, else the view's. */
export function venueWalls(venue: { views?: unknown; setPictures?: unknown } | null | undefined): { name: string; assetId: string }[] {
  if (!venue) return [];
  const walls = setPicturesOf(venue.setPictures as never).walls ?? {};
  return ((venue.views ?? []) as { name: string; imageAssetId?: string }[]).flatMap((v) => { const id = walls[v.name] ?? v.imageAssetId; return id ? [{ name: v.name, assetId: id }] : []; });
}
import { klingElementList, type KlingListed } from "./klingList";

export interface PictureChoice {
  panelId: string;
  order: number;
  /** The picture Kling gets for this panel: the storyboard's, another version, or none. */
  chosen?: string;
  /** "storyboard" when it's the panel's own picture; "own" when picked; "none" when left out. */
  how: "storyboard" | "own" | "none";
  options: { assetId: string; label: string }[];
}

export interface SceneClipsView {
  clips: Clip[];
  rows: { key: string; what: string; kind: string; element?: { id: string; name: string }; voice?: { id: string; name: string } }[];
  listed: { elements: KlingListed[]; updatedAt?: string };
  pictures: PictureChoice[];
  aspect: "9:16" | "16:9";
  sceneTitle: string;
  /** Finished takes kept for some panels (D130). */
  kept: studio.KeptTakeRecord[];
  /** Every panel, for choosing what a kept take covers. */
  allPanels: { order: number; description: string }[];
  /** Each clip's pictures that are out of date (D151), in the clips' order. */
  issues: ClipPictureIssues[];
  /** For each clip, in order: the request for a start frame and for an end frame (D164). */
  frameRequests: { start: FrameRequest; end: FrameRequest }[];
  /** For each clip, in order: its Seedance references and prompt (D196). */
  seedance: SeedancePack[];
  /** The scene's positions (D165): the plan, who's who, the user's words, and whether approved. */
  when: string;
  people: { slug: string; name: string; usual: string; base: { front?: string; face?: string }; look?: import("./domain/clips").SceneLook }[];
  positions: { plan: GeometryPlanData; names: Record<string, string>; note: string; approved: boolean };
  /** Each panel's words, for changing them on its clip (D164), by order. */
  editors: Record<number, { panel: { id: string; code: string; description: string; emotion: string; speakerId?: string; line?: string; durationSec: number; status: string; version: number; hasImage: boolean }; delivery?: string; first: boolean; last: boolean }>;
}

/** A picture to draw (D164): its words and reference pictures, sent to the app's picture route. */
export interface FrameRequest { baseCode: string; prompt: string; refAssetIds: string[]; backgroundCamera?: { sceneId: string; camera: PlanCamera }; baseAssetId?: string }

/**
 * The words for a clip's start or end frame (D164): a still from the film, drawn from the
 * characters' and props' pictures and the venue's views, with everyone where the panel words put
 * them. The same kind of picture as scene 4's three scene pictures (17 Nov), which matched the
 * room, the clothes and the hands first time.
 */
export function framePrompt(o: { which: "start" | "end"; positions?: string; venue: string; venueDescription?: string; crowd?: string; aspect: "9:16" | "16:9"; people: { name: string; where?: string }[]; props: { name: string; detail?: string }[]; moment: string; change?: string; when?: string }): string {
  return [
    `A photorealistic still from a live-action film, ${o.aspect === "9:16" ? "9:16 portrait" : "16:9 landscape"}, natural cinematic lighting, at eye level: the ${o.which === "start" ? "first" : "last"} frame of a short clip.`,
    `The place: ${o.venue}${o.venueDescription ? `, ${o.venueDescription.replace(/\.$/, "")}` : ""}${o.crowd ? `; ${o.crowd.replace(/\.$/, "")}` : ""}. The attached venue pictures show this room: keep its look exactly.`,
    o.when?.trim() ? whenLine(o.when) : "",
    // The user's own positions words win (D167): the panels' place words ("just behind Chase")
    // were drawn literally beside them and put Jade at Chase's shoulder in plain view.
    o.people.length ? `The people, each exactly as in their attached picture (the same face, hair and clothes): ${o.people.map((p) => `${p.name}${p.where && !o.positions?.trim() ? `, ${p.where.replace(/\.$/, "")}` : ""}`).join("; ")}.` : "",
    o.props.length ? `Props, each as in its attached picture where there is one: ${o.props.map((p) => `${p.name}${p.detail ? ` (${p.detail.replace(/;\s*see (?:the )?reference image.*$/i, "")})` : ""}`).join("; ")}.` : "",
    o.positions?.trim() ? `Where everyone is: ${o.positions.trim().replace(/\.$/, "")}.` : "",
    // D198: the props are the only loose things; nothing is added or moved between frames.
    onlyTheseProps(o.props.map((p) => `the ${p.name}${p.detail ? ` (${p.detail.replace(/;\s*see (?:the )?reference image.*$/i, "").replace(/\.$/, "")})` : ""}`)),
    `${o.which === "start" ? "The moment the clip starts" : "The moment the clip ends"}: ${o.moment.trim().replace(/\.$/, "")}.`,
    "Frame it as a film would open on this moment, so everyone who matters is in the picture and where they stand relative to each other is clear.",
    // Facing and hiding as the words say, not posed for the camera (D167): Chase faced the
    // camera with Jade at his shoulder when he was meant to face the bar with his back to her.
    "Everyone faces where the words say, not the camera: someone facing a counter or a wall is seen side-on or from behind, and someone with their back to another person really has their back to them. Choose the camera's side so this is clear. Anyone hidden from someone stands where that person can't see them, with guests' heads and shoulders between them, partly covering them.",
    // Never alone on open floor (Paul, D164): Jade stood by herself in the open, in plain view,
    // where she was meant to be hidden among guests.
    o.crowd ? "Other guests stand around and between the people, as at a busy party: nobody stands alone on open floor, and anyone meant to be hidden or half-hidden has guests between them and whoever mustn't see them." : "",
    o.change?.trim() ? `Change from the last version: ${o.change.trim()}` : "",
    // D195: set dressing that agrees with the people and the camera (D192, D193).
    SET_DRESSING,
    `Exactly one of each person; no guest looks or dresses like any of them. No text, no logos.`,
  ].filter(Boolean).join("\n");
}

/**
 * A clip's storyboard pictures checked before it goes to Kling (D151). Clip 2 went out with three
 * pictures drawn on floor plan 32 and 33 when the plan was on 35: no ice bucket, the old small
 * table, the group in a row. Kept because Paul had approved them earlier (D19e), and nothing on
 * the clips page said so.
 */
export interface ClipPictureIssues {
  /** Drawn on an earlier floor plan: the clip can't be created until they're redrawn (or left out). */
  redraw: { panel: number; why: string }[];
  /** Failed the app's picture check but approved: shown, not blocking. */
  warn: { panel: number; why: string }[];
}

export function pictureIssues(clip: Pick<Clip, "pictures">, panels: { order: number; check?: unknown }[], how: (order: number) => PictureChoice["how"] | undefined, planVersion: number, sameLayout?: (order: number, drawnOnPlan: number) => boolean): ClipPictureIssues {
  const redraw: ClipPictureIssues["redraw"] = [], warn: ClipPictureIssues["warn"] = [];
  for (const x of clip.pictures) {
    // The frame from a kept take is the footage itself, and a version the user picked is theirs.
    if (x.continuity || how(x.panel) !== "storyboard") continue;
    const ck = (panels.find((p) => p.order === x.panel)?.check ?? {}) as { drawnOnPlan?: number; pass?: boolean; problems?: string[] };
    // A later floor plan that changed nothing this panel shows (another panel's camera, D156)
    // leaves its picture current.
    if (ck.drawnOnPlan === undefined || (ck.drawnOnPlan < planVersion && !sameLayout?.(x.panel, ck.drawnOnPlan))) redraw.push({ panel: x.panel, why: `Panel ${x.panel}'s picture was drawn on an earlier floor plan (${ck.drawnOnPlan === undefined ? "an unknown version" : `version ${ck.drawnOnPlan}`}; it's now on ${planVersion}), so people, props or the camera may not match. Redraw it on the storyboard first, or pick "none" for it below.` });
    else if (ck.pass === false) warn.push({ panel: x.panel, why: `Panel ${x.panel}'s picture didn't pass the app's picture check${ck.problems?.[0] ? `: ${ck.problems[0]}` : ""}.` });
  }
  return { redraw, warn };
}

/**
 * What one panel's picture is drawn from in the floor plan (D156): its camera, where everyone
 * stands for it, and the set pieces with their detail. Two plan versions with the same key look
 * the same in that panel.
 */
export function panelLayoutKey(plan: GeometryPlanData, spec: ShotSpec): string {
  const cam = plan.cameras.find((c) => c.id === spec.cameraId);
  const shot = planForShot(plan, spec);
  const r = (n: number | undefined) => (n === undefined ? null : Math.round(n * 100) / 100);
  return JSON.stringify({
    cam: cam ? [r(cam.position.x), r(cam.position.y), r(cam.lookAt.x), r(cam.lookAt.y), r(cam.fovDeg), r(cam.heightM), r(cam.tiltDeg), r(cam.rollDeg)] : null,
    actors: shot.actors.map((a) => [a.characterId, r(a.position.x), r(a.position.y), r((a as { facingDeg?: number }).facingDeg)]),
    furniture: (plan.furniture ?? []).map((f) => [f.id, r(f.position.x), r(f.position.y), r(f.radiusM), r(f.heightM), f.detail ?? ""]),
  });
}

/** The error that stops a clip with out-of-date pictures (D151), or nothing. */
export function outOfDateError(n: number, issues: ClipPictureIssues | undefined): string | null {
  if (!issues?.redraw.length) return null;
  const ps = issues.redraw.map((r) => r.panel);
  return `Clip ${n}: the picture${ps.length > 1 ? "s" : ""} for panel${ps.length > 1 ? "s" : ""} ${ps.join(", ")} ${ps.length > 1 ? "were" : "was"} drawn on an earlier floor plan. Redraw ${ps.length > 1 ? "them" : "it"} on the storyboard first, so Kling gets the people, props and camera as they are now.`;
}

export function buildSceneClips(db: DB, sceneId: string): SceneClipsView | null {
  const s = repo.getScene(db, sceneId);
  if (!s || !s.venue || !s.plan) return null;
  const projectId = s.scene.projectId;
  const project = repo.getProject(db, projectId)!;
  const cast = repo.getCast(db, projectId);
  const plan = withPiecePictures(db, sceneId, s.plan.data);
  // A name typed before the list came in is matched to its Element in the list, ignoring case (D114).
  const listed = klingElementList();
  const elements = Object.fromEntries(Object.entries(studio.getKlingElements(db, projectId)).map(([k, e]) => {
    const hit = listed.elements.find((x) => x.id === e.id) ?? listed.elements.find((x) => x.name.trim().toLowerCase() === e.name.trim().toLowerCase());
    return [k, hit ? { id: hit.id, name: hit.name, ...(e.voiceAssetId ? { voiceAssetId: e.voiceAssetId } : {}) } : e];
  }));
  // A character dressed differently in this scene (D174) uses that look's Element in its clips.
  const looks = studio.getSceneLooks(db, sceneId);
  for (const slug of Object.keys(looks)) {
    const own = elements[elementKey.look(slug, sceneId)];
    if (own) elements[elementKey.character(slug)] = own; else delete elements[elementKey.character(slug)];
  }
  // The same looks with coats and bags off (D179), used unless what happens has them wearing them.
  // Voiced copies of character Elements (D186), by the plain Element's id.
  const voicedOf = Object.fromEntries(Object.keys(elements).filter((k) => k.endsWith("#voice")).flatMap((k) => { const base = elements[k.slice(0, -"#voice".length)]; const v = elements[k]; return base?.id && v?.id ? [[base.id, v]] : []; }));
  const coatOff = Object.fromEntries(Object.keys(looks).flatMap((slug) => { const e = elements[elementKey.lookOff(slug, sceneId)]; return e?.id ? [[slug, e]] : []; }));
  // D184: no wall pictures with the clip (D178/D181 undone): the venue's Element already holds the
  // room all the way round, as in scene 4, and extra pictures loosened the start frame's hold.
  // Each panel's picture for Kling (D123): the storyboard's unless another version or none is picked.
  const picked = ((s.scene.staging ?? {}) as { clipPictures?: Record<string, string> }).clipPictures ?? {};
  const panelAssets = repo.listAssets(db, projectId, "panel");
  const sorted = [...s.panels].sort((a, b) => a.order - b.order);
  const pictures: PictureChoice[] = sorted.map((p) => {
    // The panel's versions share its picture's code up to "_v": POT_EP01_S02_P11_PANEL_v29.png.
    const own = panelAssets.find((a) => a.id === p.imageAssetId);
    const prefix = own ? own.assetCode.replace(/_v\d+(\.\w+)?$/, "_v") : `${project.code}_`;
    const versions = (own ? panelAssets.filter((a) => a.assetCode.startsWith(prefix) && new RegExp(`^${p.code}_PANEL_v`).test(a.assetCode.slice(a.assetCode.indexOf(`${p.code}_PANEL_v`)))) : [])
      .sort((a, b) => b.assetCode.localeCompare(a.assetCode, undefined, { numeric: true })).slice(0, 8);
    const options = versions.map((a) => ({ assetId: a.id, label: `Version ${a.assetCode.slice(prefix.length).replace(/\.\w+$/, "")}${a.id === p.imageAssetId ? " (on the storyboard)" : ""}` }));
    const want = picked[p.id];
    if (want === "none") return { panelId: p.id, order: p.order, how: "none", options };
    if (want && versions.some((a) => a.id === want) && want !== p.imageAssetId) return { panelId: p.id, order: p.order, chosen: want, how: "own", options };
    return { panelId: p.id, order: p.order, chosen: p.imageAssetId ?? undefined, how: "storyboard", options };
  });
  const panels: ClipPanel[] = sorted.flatMap((p) => {
    const shot = s.shots.find((x) => x.panelId === p.id);
    return shot ? [{ order: p.order, durationSec: p.durationSec, description: p.description, emotion: p.emotion, dialogue: (p.dialogue ?? []) as ClipPanel["dialogue"], spec: shot.spec, imageAssetId: pictures.find((x) => x.panelId === p.id)?.chosen }] : [];
  });
  const crowd = (s.scene.staging as { crowd?: string } | null)?.crowd;
  const kept = studio.getKeptTakes(db, sceneId);
  // Start and end frames (D164): Kling chooses the shots from them.
  const frames = studio.getClipFrames(db, sceneId);
  const positionsNote = studio.getPositionsNote(db, sceneId);
  const when = studio.getSceneWhen(db, sceneId);
  // Postures through the scene, worked out now from the words (D204), and each person's start
  // from the positions words: a later clip says who is up when the positions still say seated.
  const castPeople = cast.map((c) => ({ id: c.id, name: c.name }));
  const startEach = posesFromPositions(positionsNote, plan, castPeople);
  const livePoses = posturesFromWords(plan, panels.map((p) => ({ action: p.description, subjectId: p.spec.subjectId ?? p.spec.speakerId ?? p.spec.visibleIds[0], visibleIds: p.spec.visibleIds, at: p.spec.at, blocking: p.spec.blocking })), castPeople, startPose(asStaging(s.scene.staging ?? {}).spot, plan), startEach);
  const poseAt = Object.fromEntries(panels.map((p, k) => [p.order, livePoses[k]]));
  const pronounOf = (id: string) => (cast.find((c) => c.id === id) as { pronoun?: string } | undefined)?.pronoun as "she" | "he" | "they" | undefined;
  const nowNote = (order: number, ids: string[], at: "start" | "end") => [positionsNote, postureSincePositions(poseAt[order], startEach, ids, (id) => cast.find((c) => c.id === id)?.name.split(/\s+/)[0] ?? id, pronounOf, at)].filter(Boolean).join(" ");
  const clips = sceneClips({ panels, cast, plan, venue: { id: s.venue.id, name: s.venue.name }, crowd, elements, kept: kept.map((k) => ({ from: k.from, to: k.to, frameAssetId: k.frameAssetId })), frames, positionsNote, when, coatOff, voicedOf });
  const held = [...new Set(panels.flatMap((p) => (p.spec.props ?? []).map((x) => x.name)))];
  const pieces = (plan.furniture ?? []).filter(isSetPiece).map((f) => f.name);
  const rows = [
    // Only this scene's people (D159): Gary and Samantha, in the project but not the scene, showed
    // as "2 missing Elements" to make.
    ...cast.filter((c) => !plan.actors?.length || plan.actors.some((a) => a.characterId === c.id)).flatMap((c) => (looks[c.id] ? [{ key: elementKey.look(c.id, sceneId), what: `${c.name} (this scene's clothes)`, kind: "Character" }, ...(looks[c.id].off?.front ? [{ key: elementKey.lookOff(c.id, sceneId), what: `${c.name} (this scene, coat off)`, kind: "Character" }] : [])] : [{ key: elementKey.character(c.id), what: c.name, kind: "Character" }])),
    { key: elementKey.venue(s.venue.id), what: s.venue.name, kind: "Venue" },
    ...[...new Set([...pieces, ...held])].map((n) => ({ key: elementKey.prop(n), what: n, kind: "Prop" })),
  ].map((r) => ({ ...r, element: elements[r.key] ?? studio.getKlingElements(db, projectId)[r.key], ...(r.kind === "Character" ? { voice: elements[elementKey.voice(r.key.slice(5).split("@")[0])] } : {}) }));
  const planAt = new Map<number, GeometryPlanData | null>();
  const dataAt = (v: number) => {
    if (!planAt.has(v)) planAt.set(v, (db.select().from(t.plans).where(and(eq(t.plans.sceneId, sceneId), eq(t.plans.version, v))).get()?.data as GeometryPlanData | undefined) ?? null);
    return planAt.get(v)!;
  };
  const sameLayout = (order: number, drawn: number) => {
    const p = sorted.find((x) => x.order === order);
    const spec = s.shots.find((x) => x.panelId === p?.id)?.spec;
    const then = dataAt(drawn);
    return !!(spec && then && panelLayoutKey(then, spec) === panelLayoutKey(s.plan!.data, spec));
  };
  const issues = clips.map((c) => pictureIssues(c, sorted, (o) => pictures.find((x) => x.order === o)?.how, s.plan!.version, sameLayout));
  // The plan as the scene starts: everyone where the first panel puts them.
  const firstShot = sorted[0] ? s.shots.findIndex((x) => x.panelId === sorted[0].id) : -1;
  const startPlan = firstShot >= 0 ? planForShot(plan, carryBlocking(s.shots)[firstShot]) : plan;
  // The pictures a frame is drawn from: the people's own, the props', and the venue's views.
  const profiles = studio.getApprovedProfiles(db, projectId);
  const viewPics = ((s.venue.views ?? []) as { name: string; imageAssetId?: string }[]).filter((v) => v.imageAssetId);
  const sectors = ringSectors(startPlan.views ?? []);
  const propPics = (plan.furniture ?? []).filter((f) => f.imageAssetId).map((f) => ({ name: f.name, detail: f.detail, assetId: f.imageAssetId! }));
  const staged = ((s.scene.staging ?? {}) as { props?: { name: string; detail?: string; imageAssetId?: string }[] }).props ?? [];
  const nameOf = (id: string) => cast.find((c) => c.id === id)?.name ?? id;
  // D200: a clip whose start frame has the same camera as an earlier clip's starts from that
  // frame, changing only the people, so the room, desk and door are the same pixels.
  const camsSoFar: { key: string; cam: PlanCamera; frame?: string }[] = [];
  const sameCam = (a: PlanCamera, b: PlanCamera) => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y) < 0.05 && Math.hypot(a.lookAt.x - b.lookAt.x, a.lookAt.y - b.lookAt.y) < 0.05;
  const frameRequests = clips.map((c) => {
    const ps = c.panels.map((o) => panels.find((p) => p.order === o)!).filter(Boolean);
    const who = [...new Set(ps.flatMap((p) => [...p.spec.visibleIds, ...p.dialogue.map((d) => d.characterId)]))].filter((id) => !plan.actors?.length || plan.actors.some((a) => a.characterId === id));
    // Coat off unless what happens has them wearing it (D179), as in the clip.
    const wearing = WEARS_OUTER.test(ps.map((p) => p.description).join(" "));
    const refsOf = (id: string) => { if (!wearing && looks[id]?.off?.front) return [looks[id].off!.front!]; const r = looks[id]?.refs?.front ? looks[id].refs! : profiles[id]?.refs ?? {}; return [r.front ?? r.face ?? r.back].filter(Boolean) as string[]; };
    const props = [...propPics.map((x) => ({ name: x.name, detail: x.detail })), ...staged.filter((x) => !propPics.some((y) => y.name === x.name)).map((x) => ({ name: x.name, detail: x.detail }))];
    // The start frame opens on whoever acts or speaks first (D187), seen past the other's shoulder.
    const lead = who.length > 1 ? leadOf(ps[0], who, nameOf, ps) : undefined;
    const past = lead ? who.filter((id) => id !== lead).map((id) => nameOf(id).split(/\s+/)[0]) : [];
    // What is behind them (D195), named from the venue's views: the wall behind the lead, or for a
    // shot of one person or of a thing, the views the panel's camera faces, left to right (D194:
    // Grace's monitor close-up showed the shelves behind her instead of the glass wall she faces).
    const leadView = lead ? behindEach(startPlan, who)[lead] : undefined;
    const cam = startPlan.cameras?.find((c) => c.id === ps[0].spec.cameraId);
    const seen = !leadView && cam && sectors.length > 1 ? viewsInSlice(sectors, viewSlice(startPlan, cam)).filter((v) => v.share >= 0.15).map((v) => v.name) : [];
    const facing = leadView ? [leadView] : seen;
    const facingPics = viewPics.filter((v) => facing.includes(v.name)).map((v) => v.imageAssetId!);
    const otherPics = viewPics.filter((v) => !facing.includes(v.name)).map((v) => v.imageAssetId!);
    // The wall the camera faces goes in before the props, so it is never the one cut off.
    // D199: the start frame's camera, from the positions plan; its 360 slice is the background and
    // each key prop goes in as the side that camera sees.
    const frameCam = lead ? overShoulderCamera(startPlan, lead, who.filter((id) => id !== lead)) : cam;
    const sidePics = (plan.furniture ?? []).filter((f) => f.imageAssetId || f.sides?.length).map((f) => propSideFor(f, frameCam)).filter(Boolean) as string[];
    const refAssetIds = [...who.flatMap(refsOf), ...facingPics, ...sidePics, ...staged.flatMap((x) => (x.imageAssetId ? [x.imageAssetId] : [])), ...otherPics].slice(0, 14);
    const L = lead ? nameOf(lead).split(/\s+/)[0] : "";
    const onLead = lead ? ` The camera is on ${L}, who acts first: ${L}'s face towards the camera, seen past ${past.join(" and ")}'s shoulder at the edge of the frame. ${leadView ? `Behind ${L} is the room's ${leadView.replace(/^the\s+/i, "")}, exactly as in its attached venue picture, every object on it the same and in the same place (nothing added, moved or removed), and nothing else: no other wall, window or plain wall.` : `Behind ${L} is only what is on that side of the room, where the positions above put everyone (so a window someone else sits by is not behind ${L}).`}` : "";
    const onView = !lead && seen.length ? ` The camera faces the room's ${seen.map((n) => n.replace(/^the\s+/i, "")).join(", then ")}${seen.length > 1 ? " (left to right)" : ""}: that is what is behind, exactly as in the attached venue picture${seen.length > 1 ? "s" : ""}, every object on it the same and in the same place, and nothing from the other side of the room.` : "";
    const earlier = frameCam ? camsSoFar.slice().reverse().find((x) => x.frame && sameCam(x.cam, frameCam)) : undefined;
    if (frameCam) camsSoFar.push({ key: clipKey(c.panels), cam: frameCam, frame: frames[clipKey(c.panels)]?.start });
    const make = (which: "start" | "end", p: ClipPanel) => ({
      ...(which === "start" && earlier?.frame ? { baseAssetId: earlier.frame } : {}),
      ...(which === "start" && frameCam ? { backgroundCamera: { sceneId, camera: frameCam } } : {}),
      baseCode: `${project.code}_${(s.scene.title ?? "SCENE").replace(/[^A-Za-z0-9]+/g, "").slice(0, 12).toUpperCase()}_CLIP${clipKey(c.panels)}_${which.toUpperCase()}`,
      refAssetIds,
      prompt: (which === "start" && earlier?.frame ? "Picture 1 is the approved start frame of an earlier clip, from this same camera. Keep everything in it exactly as it is and where it is: the room, the walls and the door, the desk and every thing on it, the chairs, the light and the framing. Change only the people, to this clip's moment below.\n" : "") + framePrompt({ which, when, positions: nowNote(p.order, who, which), venue: s.venue!.name, venueDescription: s.venue!.description ?? undefined, crowd, aspect: studio.projectAspect(db, projectId), people: who.map((id) => ({ name: nameOf(id), where: (p.spec.where ?? {})[id] })), props, moment: `${p.description}${p.dialogue[0] ? ` (${nameOf(p.dialogue[0].characterId).split(/\s+/)[0]} is about to say: "${p.dialogue[0].text}")` : ""}${which === "start" ? onLead || onView : ""}` }),
    });
    return { start: make("start", ps[0]), end: make("end", ps[ps.length - 1]) };
  });
  // The Seedance pack for each clip (D196): the walls from the 360 by where everyone is, each
  // person's picture boards and voice file, the start frame, and a prompt naming every one.
  const seedance = clips.map((c) => {
    const ps = c.panels.map((o) => panels.find((p) => p.order === o)!).filter(Boolean);
    const who = [...new Set(ps.flatMap((p) => [...p.spec.visibleIds, ...p.dialogue.map((d) => d.characterId)]))];
    const wearing = WEARS_OUTER.test(ps.map((p) => p.description).join(" "));
    const people = Object.fromEntries(who.map((id) => {
      const look = looks[id];
      const base = (profiles[id] ?? {}) as { wardrobe?: string; refs?: Record<string, string> };
      const refs = look?.refs?.front ? look.refs : base.refs ?? {};
      const front = !wearing && look?.off?.front ? look.off.front : refs.front ?? refs.back;
      return [id, { front, face: refs.face, wardrobe: look?.wardrobe ?? base.wardrobe, height: heightOf((profiles[id] as { appearance?: string } | undefined)?.appearance) }];
    }));
    const voices = Object.fromEntries(who.flatMap((id) => { const e = elements[elementKey.voice(id)]; return e?.id ? [[id, e.id]] : []; }));
    // A key prop with pictures from each side (D199) goes in once per side, named by the wall the
    // camera faces when it sees that side, so a cut to the other angle keeps the same desk.
    const wallAt = (deg: number) => (startPlan.views ?? []).slice().sort((a, b) => Math.abs((((a.directionDeg - deg) % 360) + 540) % 360 - 180) - Math.abs((((b.directionDeg - deg) % 360) + 540) % 360 - 180))[0]?.name;
    const keyProps = (plan.furniture ?? []).filter((f) => f.sides?.length).flatMap((f) => f.sides!.map((sd) => ({ name: `${f.name}, with everything on it, seen with the ${(wallAt(sd.lookDeg) ?? "far wall").replace(/^the\s+/i, "")} behind it`, detail: f.detail, assetId: sd.imageAssetId })));
    const plainProps = propPics.filter((x) => !keyProps.some((k) => k.name.startsWith(`${x.name},`))).map((x) => ({ name: x.name, detail: x.detail, assetId: x.assetId }));
    const props = [...keyProps, ...plainProps, ...staged.filter((x) => !propPics.some((y) => y.name === x.name)).map((x) => ({ name: x.name, detail: x.detail, assetId: x.imageAssetId }))];
    return seedancePack({
      panels: ps, cast, plan: startPlan, venueName: s.venue!.name, when, positionsNote: nowNote(ps[0].order, who, "start"), aspect: studio.projectAspect(db, projectId),
      views: viewPics.map((v) => ({ name: v.name, assetId: v.imageAssetId! })), people, voices,
      startFrame: frames[clipKey(c.panels)]?.start, props,
      closeBehind: (id) => `/api/background-slice?sceneId=${sceneId}&lead=${encodeURIComponent(id)}&fov=24`,
    });
  });
  const editors: SceneClipsView["editors"] = Object.fromEntries(sorted.map((p, k) => { const d = (p.dialogue ?? [])[0] as { characterId: string; text: string; delivery?: string } | undefined; return [p.order, { first: k === 0, last: k === sorted.length - 1, delivery: d?.delivery, panel: { id: p.id, code: p.code, description: p.description, emotion: p.emotion ?? "", speakerId: d?.characterId, line: d?.text, durationSec: p.durationSec, status: p.status, version: p.version, hasImage: !!p.imageAssetId } }]; }));
  const positions = { plan: startPlan, names: Object.fromEntries(cast.map((c) => [c.id, c.name])), note: positionsNote, approved: !!studio.sceneLocks(db, sceneId).positions };
  // Each person's clothes in this scene (D174), with the pictures to make a new look from.
  const people = cast.filter((c) => !plan.actors?.length || plan.actors.some((a) => a.characterId === c.id)).map((c) => {
    const p = profiles[c.id] as { wardrobe?: string; refs?: Record<string, string> } | undefined;
    return { slug: c.id, name: c.name, usual: p?.wardrobe ?? "", base: { front: p?.refs?.front, face: p?.refs?.face }, look: looks[c.id] };
  });
  return { when, people, positions, frameRequests, seedance, editors, issues, clips, rows, listed, pictures, aspect: studio.projectAspect(db, projectId), sceneTitle: s.scene.title ?? "Scene", kept, allPanels: sorted.map((p) => ({ order: p.order, description: p.description })) };
}
