// GPT image prompts for character reference sheets, venue views and storyboard panels.
// Deterministic text built from approved data, so the same inputs always give the same
// prompt. Lessons applied: character crops no narrower than 1:2 (narrower images were
// rejected); images made in GPT, not Kling (better and cheaper); no text or logos.

import { outfitColours } from "./outfitColour";
import { PLATE_KEEP_FULL, PLATE_KEEP_SHORT } from "./plate";

/** Background people as a real crowd (D73): Paul's ask, for any scene. */
export const CROWD_MIX = "Background people are ordinary and real-looking, not models: a natural mix of ages that suits this crowd, younger and older; of heights and body shapes, some heavier, some shorter, some broader; and of faces and hair. Each is dressed differently, in their own colours and style for the setting. No two alike, no one repeated.";
export const CROWD_MIX_SHORT = "Ordinary real-looking people, not models: a natural mix of ages for this crowd, of heights and body shapes (some heavier, shorter or older), each dressed differently; no two alike.";
import { mainSubjectId } from "./composer";
import { crowdWithout, walkerGone } from "./continuity";
import { describeFrame, facingOf, framedSize, pictureShare, PRESET_FOV, planForShot, presetText, readCamera, readProps, WALK_MS, walkAcross } from "./geometry";
import { GENRE_PROFILES, type Genre } from "./genre";
import { aimDetail, exitFrom, gestureDetail } from "./gestures";
import { propMoves } from "./story";
import { gazeFor, gazeLine, shotEffect } from "./gaze";
import { bodyEffect, verticalOf } from "./vertical";
import { namedShot, shotLines, withoutMove, withSize } from "./shotLanguage";
import { levelAt, levelLines } from "./levels";
import { joinNames, stripQuotes } from "./text";
import { postureWords } from "./panelWords";
import { noTextRule } from "./signage";
import type { ActionKind, CastMember, Doing, GeometryPlanData, ShotSpec } from "./types";

export interface CharacterProfile {
  appearance?: string;
  wardrobe?: string;
  mannerisms?: string;
  /** 3–5 features that must match in every image (from "Start from a picture" or typed). */
  anchors?: string[];
  refs?: Partial<Record<RefView, string>>; // asset ids
}

export type RefView = "front" | "back" | "face";
export const REF_VIEWS: RefView[] = ["front", "back", "face"];

// The view comes first and is repeated last, so a long description can't bury it.
const REF_VIEW: Record<RefView, { title: string; framing: string; reminder: string }> = {
  front: {
    title: "FRONT VIEW",
    framing: "Full body, head to toe, standing naturally, arms relaxed, facing the camera.",
    reminder: "Front view: full body, facing the camera.",
  },
  back: {
    title: "BACK VIEW",
    framing: "Full body, head to toe, seen from directly behind, facing away from the camera. The face is not visible. Show the back of the hair, the back of the outfit, and how the bag and shoes look from behind.",
    reminder: "Back view only: the person faces away from the camera and the face must not be visible.",
  },
  face: {
    title: "FACE CLOSE-UP",
    framing: "Head and shoulders only, facing the camera straight on, neutral relaxed expression, eyes to camera. Face fills most of the frame.",
    reminder: "Face close-up: head and shoulders only, not full body.",
  },
};

/** Minimum width ÷ height for character reference images (narrower images were rejected by image models). */
export const MIN_REF_ASPECT = 0.5;

/** End a user-written sentence with exactly one full stop. */
function sentence(text: string): string {
  const t = stripQuotes(text).trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

export function characterRefPrompt(name: string, profile: CharacterProfile, view: RefView, style = "photorealistic"): string {
  const v = REF_VIEW[view];
  const hasFront = view !== "front" && !!profile.refs?.front;
  const styleWord = style.charAt(0).toUpperCase() + style.slice(1);
  return [
    `${v.title}: ${styleWord} character reference image of ${name}. ${v.framing}`,
    hasFront ? `Use the attached front reference image: this is the same person, with identical face, hair, outfit, bag and shoes. Change only the camera view.` : "",
    profile.appearance ? `Appearance: ${sentence(profile.appearance)}` : "",
    profile.wardrobe ? `Outfit: ${sentence(profile.wardrobe)}` : "",
    profile.anchors?.length ? `Identity anchors, which must match exactly: ${profile.anchors.map(stripQuotes).join("; ")}.` : "",
    "Plain light-grey studio background, soft even lighting, sharp focus. Portrait orientation, 2:3 aspect ratio (not narrower than 1:2). Exactly one person. No text, no logos, no watermark.",
    `Reminder: ${v.reminder}`,
  ].filter(Boolean).join("\n\n");
}

export type VenueSetting = "interior" | "exterior";

/** One view of a location: works for any setting (a room, a street, a beach), not just party venues. */
export function venueViewPrompt(
  venue: { name: string; description: string; setting?: VenueSetting },
  viewName: string,
  genre: Genre = "neutral",
  style = "photorealistic",
): string {
  const kind = venue.setting === "exterior" ? "outdoor location" : "indoor location";
  const styleWord = style.charAt(0).toUpperCase() + style.slice(1);
  return [
    `VIEW TOWARDS THE ${viewName.toUpperCase()}: ${styleWord} location reference image of ${stripQuotes(venue.name)} (${kind}).`,
    venue.description.trim() ? `The place: ${sentence(venue.description)}` : "",
    `Camera at eye level near the middle of the space, looking towards the ${stripQuotes(viewName)}, wide lens, so the ${stripQuotes(viewName)} fills the background clearly. This is one of several views of the same place, so keep the layout, materials and light consistent with the description.`,
    `Lighting and mood: ${GENRE_PROFILES[genre].look}.`,
    "No people. Landscape 16:9. No text, no logos, no watermark.",
  ].filter(Boolean).join("\n\n");
}

export interface PanelPromptInput {
  description: string;
  emotion?: string;
  shot?: ShotSpec;
  cast: CastMember[];
  profiles: Record<string, CharacterProfile>;
  plan?: GeometryPlanData;
  venueName: string;
  /** The venue's description (D31): its lighting is held the same in every picture. */
  venueDescription?: string;
  /** Venue views with their approved reference images, so the background can be attached. */
  venueViews?: { name: string; imageAssetId?: string }[];
  aspect?: string; // e.g. "9:16"
  genre?: Genre;
  style?: string;
  /** The layout sketch for this shot (D18f): the floor plan seen through its camera. */
  layoutHref?: string;
  /** The background cut from the venue's 360° ring for this camera (D20), when the venue has one. */
  backgroundHref?: string;
  /**
   * The blocking frame (D34): the shot itself, with the 360° background and labelled stand-ins.
   * When given it goes first and replaces the separate background and layout sketch.
   */
  blockingHref?: string;
  /**
   * Image 1 over the venue photo ("photo", the default) or as a grey-box room from the plan
   * ("box", D60 test B): then the room's look from this camera goes as image 2.
   */
  frame?: "photo" | "box" | "fill" | "set";
  /**
   * An approved picture of this scene (D18c), attached so later panels keep the same spot,
   * furniture, background guests, light and clothes. Not used for the panel's own picture.
   */
  continuity?: { assetId: string; label: string; /** The venue view behind the people in it (D63). */ view?: string; /** Its camera (D69). */ cameraId?: string; /** Seconds from this panel's start to its start (D73): + it comes later. */ secondsApart?: number };
}

export interface PanelPrompt {
  text: string;
  /**
   * The same request, short (B3): built in the same pass from the same values, so the two can be
   * compared on equal terms. Only when image 1 is a blocking frame; otherwise the full request.
   */
  short?: string;
  /** The request on the fixed set (D103): image 1 holds everything seen, the words the moment. */
  image?: string;
  /** Reference images to attach in ChatGPT, in order. A generated one has an href instead of an asset. */
  attach: { label: string; assetId: string; href?: string }[];
}

/** References are named (D109): the names bind each look to one person. */
const NAMED_REFS = "Each person's reference picture has their name written above it, the same name as on their stand-in in image 1: only that person has that face, hair, clothes and anything they carry. Never give one person's face, clothes, bag or jewellery to anyone else. Each prop's picture is named the same way, as its outline in image 1 is: that prop looks exactly like its picture, and nothing from one picture goes on another.";

export function panelPrompt(i: PanelPromptInput): PanelPrompt {
  const genre = i.genre ?? "neutral";
  const shot = i.shot;
  const byId = (id: string) => i.cast.find((c) => c.id === id);
  const subjectId = shot ? mainSubjectId(shot) : undefined;
  const name = (id: string) => byId(id)?.name ?? id;

  // Read the shot's camera first: it decides who is seen from behind and which view is the background.
  const cam = shot && i.plan?.cameras.find((c) => c.id === shot.cameraId);
  const shotPlan = i.plan ? planForShot(i.plan, shot) : undefined; // anyone on a mark stands there (D19b)
  const reading = cam && shotPlan ? readCamera(shotPlan, cam) : undefined;
  // A close-up shows its subject only (D18d): anyone between the lens and the subject is out of frame.
  // A point of view (D27) is someone's eyes: they are not in their own picture.
  const povId = cam?.povId;
  const closeUp = !!cam && !povId && (cam.preset === "single-cu" || cam.preset === "insert") && !!subjectId;
  const shownIds = (closeUp ? [subjectId!] : (shot?.visibleIds ?? [])).filter((id) => id !== povId);
  const visible = shownIds.map(byId).filter((c): c is CastMember => !!c);
  // Over-the-shoulder foreground: only on an over-the-shoulder camera, a non-subject person,
  // and only when two or more are visible (same rule as the Kling prompt).
  const ots = !!cam && (cam.preset === "main-ots" || cam.preset === "reverse-ots");
  const fgId = ots && reading && shot && visible.length > 1
    ? reading.actors.find((a) => a.foreground && a.characterId !== subjectId && shot.visibleIds.includes(a.characterId))?.characterId
    : undefined;
  // Others at the same spot whom this camera would see (D18d): partly in frame, not banned.
  const edgeIds = reading && shot && !closeUp
    ? reading.actors.filter((a) => a.inView && !shownIds.includes(a.characterId) && !shot.excludedIds.includes(a.characterId) && shot.presentIds.includes(a.characterId)).map((a) => a.characterId)
    : [];
  const edge = edgeIds.map(byId).filter((c): c is CastMember => !!c);

  // Who this camera sees from behind (D19f): the over-the-shoulder figure, and anyone whose back
  // is to the camera by the floor plan (someone walking in, say). They get their back image, so
  // the back of their clothes is copied, not invented; the front image comes too, for colours.
  const fromBehind = new Set<string>(fgId ? [fgId] : []);
  if (cam && shotPlan) for (const a of shotPlan.actors) {
    const fwd = facingOf(shotPlan, a.characterId, shotPlan.lineOfAction);
    if (!fwd) continue;
    const vx = cam.position.x - a.position.x, vy = cam.position.y - a.position.y, l = Math.hypot(vx, vy) || 1;
    if ((fwd.x * vx + fwd.y * vy) / l < -0.35) fromBehind.add(a.characterId);
  }
  // Anyone walking in this panel (D20, D35): an arrival from the words, or a walk set on the plan.
  const walkerIds = shot && shotPlan ? [
    ...Object.entries(shot.at ?? {}).filter(([id, mark]) => ["arriving", "crossing", "approaching"].includes(mark) && !shotPlan.actors.find((x) => x.characterId === id)?.to).map(([id]) => id),
    ...shotPlan.actors.filter((x) => x.to).map((x) => x.characterId),
  ] : [];
  // The short request (B3), filled as the same values are worked out below.
  const S: Record<string, string[]> = { refs: [], people: [], props: [], moment: [], camera: [], keep: [], place: [], shot: [] };
  const attach: PanelPrompt["attach"] = [];
  // References in image 1's left-to-right order (D64). With them the other way round, GPT put the
  // first reference on the left: in T6 the two women swapped in 5 of 9 draws with the right-hand
  // one's reference first, and in none of 2 with the left-hand one's first.
  const across = new Map((reading?.actors ?? []).map((a) => [a.characterId, a.angleDeg]));
  const leftToRight = [...visible, ...edge].map((c, k) => ({ c, k })).sort((a, b) => (across.get(a.c.id) ?? 0) - (across.get(b.c.id) ?? 0) || a.k - b.k).map((x) => x.c);
  for (const c of leftToRight) {
    const refs = i.profiles[c.id]?.refs ?? {};
    if (fromBehind.has(c.id) && refs.back) {
      attach.push({ label: `${c.name} back`, assetId: refs.back });
      if (c.id !== fgId && refs.front) attach.push({ label: `${c.name} reference`, assetId: refs.front });
    } else {
      const pick = refs.front ?? refs.face ?? refs.back;
      if (pick) attach.push({ label: `${c.name} reference`, assetId: pick });
    }
  }
  const peopleCount = attach.length;
  // On the fixed set (D103) image 1 already holds the room, the props and the light: an earlier
  // picture or a prop picture could only disagree with it (an approved picture still showing a
  // backdrop that was taken out), so only the people's references go with it.
  const onSet = i.frame === "set" && !!i.blockingHref;
  if (i.continuity && !onSet) attach.push({ label: i.continuity.label, assetId: i.continuity.assetId });
  // Key props with a reference picture (D19c): the ones this camera sees, or all of them
  // without a camera, so the prop looks the same in every shot.
  // Props come from this panel's plan (D35): one taken away on an earlier panel isn't here.
  const seenProps = cam && shotPlan ? readProps(shotPlan, cam).filter((p) => p.inView).map((p) => p.name) : undefined;
  const propPics = ((shotPlan ?? i.plan)?.furniture ?? []).filter((f) => f.imageAssetId && (!seenProps || seenProps.includes(f.name)));
  // Props, like characters, keep one look (Paul, D106): their pictures go on the set too.
  for (const f of propPics) attach.push({ label: `${f.name} picture`, assetId: f.imageAssetId! });
  const bgView = reading?.backgroundView;
  // The ring background (D20) replaces the single nearest view: it is exactly what this camera
  // sees behind the people, from where it stands, at its angle and lens.
  const blocking = !!(i.blockingHref && reading);
  const ring = !blocking && !!(i.backgroundHref && reading);
  const bgImage = !ring && !blocking && bgView ? i.venueViews?.find((v) => v.name === bgView)?.imageAssetId : undefined;
  if (ring) attach.push({ label: "background", assetId: "", href: i.backgroundHref });
  if (bgImage) attach.push({ label: `${bgView} view`, assetId: bgImage });
  const layout = !blocking && !!(i.layoutHref && reading);
  if (layout) attach.push({ label: "layout sketch", assetId: "", href: i.layoutHref });
  // The blocking frame is image 1 (D34): the picture to finish. Everything else follows it.
  // In test B (D60) it's a grey-box room, and the room's look from this camera is image 2.
  const box = blocking && i.frame === "box" && !!i.backgroundHref;
  // Version C (D66): image 1 is drawn on the camera's finished plate, which goes back after.
  const fill = blocking && i.frame === "fill";
  if (box) attach.unshift({ label: "the room's look from this camera", assetId: "", href: i.backgroundHref });
  if (blocking) attach.unshift({ label: "blocking frame (the shot to finish)", assetId: "", href: i.blockingHref });
  const peopleFrom = blocking ? (box ? 2 : 1) : 0;

  const lines: string[] = [];
  lines.push(`${(i.style ?? "photorealistic").replace(/^./, (m) => m.toUpperCase())} storyboard frame for a ${i.aspect ?? "9:16"} video, set in the ${i.venueName}.`);
  // Stand-ins in their clothes' colours (D62), when the wardrobe words name any.
  const coloured = blocking && visible.some((c) => outfitColours(i.profiles[c.id]?.wardrobe).length > 0);
  if (blocking) lines.push(blockingInstruction(attach.slice(box ? 2 : 1).map((a) => a.label), box, coloured, fill));
  const people = attach.slice(peopleFrom, peopleFrom + peopleCount);
  if (people.length && blocking) lines.push(NAMED_REFS);
  if (people.length) lines.push(`Use the attached reference images for ${joinNames([...new Set(people.map((a) => a.label.replace(/ (reference|back)$/, "")))])}; keep their faces, hair and clothes identical, every pattern, stripe and colour block included. Bags and anything carried stay exactly as in the reference, in the same hand or on the same shoulder. Mind the mirror: a bag in someone's left hand is on the right of the picture when they face the camera, and on the left of the picture when they are seen from behind.`);
  const backs = people.filter((a) => a.label.endsWith(" back")).map((a) => a.label.replace(/ back$/, ""));
  if (blocking) S.refs.push(`The other images show only how people and props look (${attach.slice(box ? 2 : 1).map((a) => a.label).join(", ")}${leftToRight.length > 1 ? "; the people in image 1's left-to-right order" : ""}): copy faces, hair, clothes, carried things and props exactly; never take positions or background from them.`);
  if (backs.length) S.refs.push(`${joinNames(backs)} ${backs.length === 1 ? "is" : "are"} seen from behind: copy the back of the clothes, hair and bag from the back ${backs.length === 1 ? "image" : "images"}.`);
  // The approved picture gives looks, never the shot (D63). Asked to keep "the room" the same, GPT
  // kept its skyline behind a panel whose camera faces the other way, and its chest-high table
  // after the plan had made the table sitting height.
  const here = reading?.backgroundView;
  const otherSide = !!i.continuity?.view && !!here && i.continuity.view !== here;
  const turned = otherSide ? ` This camera faces the ${here}, not the ${i.continuity!.view} behind them in the ${i.continuity!.label}: take nothing behind the characters from it.` : "";
  // A few seconds on (D65): copied from an approved picture taken from the same camera, the
  // background guests were frozen in place, a server mid-stride in the same spot in both.
  // Time between this moment and the approved picture (D73), from the panels' lengths: a server
  // walking at about 1.3 m/s is several metres on, not where the approved picture has her.
  const apart = i.continuity?.secondsApart;
  // From the same camera (D69): everything behind them is to match the approved picture exactly.
  // Two panels from one camera came out with a handrail of a different thickness.
  const sameCamera = !!i.continuity?.cameraId && i.continuity.cameraId === shot?.cameraId;
  // Where a walker is now (D76). Told only how far they'd gone, with the approved picture's
  // people taken out (D74), GPT put a server back in the same gap between the characters, facing
  // the same way, 7 seconds later: the same image 1 invites the same choice. When a walker would
  // have crossed this whole picture since, they are told where to be instead: at an edge.
  const crossed = sameCamera && cam && shotPlan && apart !== undefined ? walkAcross(shotPlan, cam, apart) : 0;
  // The background's one walker, if they've walked out of this picture since (D77): left out of the words.
  const gone = walkerGone(i.plan, shot, i.continuity);
  const metres = apart !== undefined ? Math.round(Math.abs(apart) * WALK_MS) : 0;
  const when = apart !== undefined && Math.abs(apart) >= 1 ? `This moment is about ${Math.round(Math.abs(apart))} seconds ${apart > 0 ? "before" : "after"} the approved picture` : "";
  const movedOn = !i.continuity || !shot?.crowd?.trim() ? ""
    : when && crossed >= 1
      ? ` ${when}, and the background people have moved in that time: those standing have shifted, turned or changed who they are talking to, and anyone walking has gone ${metres > 15 ? "well over 15" : `about ${metres}`} metres, more than the whole width of this picture, so whoever was walking in it has walked out of the picture by now.${gone ? "" : " If the description has someone walking, draw them only at the left or right edge of the picture, just coming in or going out and facing the way they walk; never in the middle or between the characters."} Never copy the background people's places from it.`
      : when
        ? ` ${when}, and the background people have moved in that time: those standing have shifted, turned or changed who they are talking to, and anyone walking is about ${Math.min(15, metres)} metres from where they are in it, or out of the picture. Never copy the background people's places from it.`
        : " A few seconds have passed: background people have shifted a little and anyone walking is somewhere else; never copy their exact places.";
  const behind = "walls, railings, counters, fittings, lights and the view, the same shapes, sizes and thickness";
  if (i.continuity && sameCamera) S.refs.push(`The ${i.continuity.label} is from this same camera: keep the clothes, the furniture, what stands on the tables, the light and everything built behind the characters exactly as in it (${behind}), each character with the same drink and things in front of them; not its background people, who move on.${i.frame === "fill" ? " It is sent without its background people: draw them afresh, as described." : ""} Image 1 decides where everyone is and how they are posed in this moment.${movedOn}`);
  else if (i.continuity) S.refs.push(`The ${i.continuity.label} shows how the clothes, the furniture's colour and material, what stands on the tables and the light look: keep those the same, each character with the same drink and things in front of them. Image 1 decides where everyone and everything is, how big and how high, and what is behind them; never copy the approved picture's framing, positions or furniture sizes.${turned}${movedOn}`);
  if (backs.length) lines.push(`${joinNames(backs)} ${backs.length === 1 ? "is" : "are"} seen from behind: copy the back of their clothes, hair and bag exactly from the attached back ${backs.length === 1 ? "image" : "images"}.`);
  if (ring) lines.push(`Use the attached background picture as the room behind the characters: it is cut from the venue's 360° view for exactly this camera position, angle and lens, so what is on its left stays on the left and what is on its right stays on the right. Same place, layout and light, seen across the room several metres behind them.${shot?.crowd?.trim() ? " Fill it with the background people described below." : ""}`);
  if (bgImage) lines.push(`Use the attached ${bgView} image as the background, seen across the room several metres behind the characters: same place, layout and light.${shot?.crowd?.trim() ? " It shows the room empty; fill it with the background people described below." : ""}`);
  // The room keeps its order in every shot (D19f): what lies left and right of the background.
  const sides = reading?.sideViews;
  if (bgView && (sides?.left || sides?.right)) lines.push(`The room around it, never swapped: ${[sides.left ? `the ${sides.left} is to the left of the ${bgView}` : "", sides.right ? `the ${sides.right} is to the right of the ${bgView}` : ""].filter(Boolean).join("; ")}. Anything of ${sides.left && sides.right ? "them" : "it"} in the picture stays on that side.`);
  const spot = shot?.spot?.trim();
  const crowd = gone && shot?.crowd ? crowdWithout(shot.crowd, gone) || undefined : shot?.crowd?.trim();
  // An older approved picture may show an empty room: keep its spot and look, but add the crowd.
  if (i.continuity) lines.push(`Use the attached ${i.continuity.label} for continuity: the same clothes, the same colour and material of furniture, the same things on the tables (glasses, drinks, bags) and the same light${crowd ? ". If it shows fewer background people than described below, add them" : ", and the same kind of background people"}. Each character keeps the same drink and things in front of them. ${sameCamera ? `It is from this same camera: everything built behind the characters stays exactly as in it (${behind}), but not its background people${i.frame === "fill" ? ", who are taken out of it: draw them afresh, as described" : ""}. Where everyone is and how they are posed come from ${blocking ? "image 1" : "the layout"}.` : `Where everyone and everything is, how big and how high, and what is behind them come from ${blocking ? "image 1" : "the layout"}, not from it.${turned}`}${movedOn}`);
  // The same light in every picture (D31): one picture came out much darker than the rest.
  const light = lightingOf(i.venueDescription ?? "");
  if (light) lines.push(`Lighting, identical in every picture of this scene: ${light} Same brightness, colour and mood as the other pictures of the scene; not darker, not brighter.`);
  // Posture (D37): anyone not simply standing is said, so no one stands who should be lying.
  const posed = Object.entries(shot?.posture ?? {}).filter(([, e]) => e.pose !== "standing" || e.from || e.by === "carried");
  // Someone walking in isn't at the spot yet (B3): "everyone around the table" contradicted it.
  const walkingIn = walkerIds.filter((id) => shownIds.includes(id)).map(name);
  if (spot) lines.push(`Where: ${sentence(spot)} Keep it in the picture wherever the camera would see it, always the same height and size. ${walkingIn.length ? `Everyone else keeps their own place and posture around it (${joinNames(walkingIn)} ${walkingIn.length === 1 ? "is" : "are"} walking in, not there yet)` : "Everyone keeps their own place and posture around it"}${/\b(sit|sits|sitting|seated|sofa|couch|bench|lie|lies|lying|bed)\b/i.test(spot) || posed.length ? "" : ", standing upright"}; no one leans on it or on the bar unless the moment says so.`);
  // The floor plan's props are the approved list (D19a); the shot's copy is the fallback.
  const allFurniture = (shotPlan ?? i.plan)?.furniture ?? [];
  // A drink or glass says which table it stands on (D62).
  const planProps = allFurniture.map((f) => ({ name: f.name, detail: f.detail ?? "", pic: !!f.imageAssetId, on: allFurniture.find((x) => x.id === f.onId)?.name }));
  const props = planProps.length ? planProps : (shot?.props ?? []).map((p) => ({ ...p, pic: false }));
  // A prop with a picture is described by its picture alone (B3): its words had disagreed with it.
  const propWords = (p: { name: string; detail?: string; pic?: boolean; on?: string }) => (p.pic ? `${p.name} (exactly as in its picture)` : `${p.name}${p.detail ? ` (${stripQuotes(p.detail).replace(/[.]$/, "")})` : ""}`) + (p.on ? `, standing on the ${p.on}` : "");
  if (props.length) lines.push(`Key props, identical in every picture of this scene: ${props.map(propWords).join("; ")}. Show each exactly as described, every time, with nothing extra on or around it.`);
  if (propPics.length) lines.push(`Use the attached ${joinNames(propPics.map((f) => `${f.name} picture`))} for exactly how ${propPics.length === 1 ? "it looks" : "they look"}: same shape, colours, materials and everything on ${propPics.length === 1 ? "it" : "them"}. Only its place and size in the frame come from the layout.`);
  if (cam && i.plan) {
    // Where each prop is, including how far away (D19c): without a distance, a display stand
    // several metres behind the group got drawn right beside someone.
    const sp = shotPlan ?? i.plan;
    const seen = readProps(sp, cam).filter((p) => p.inView);
    const castDepths = cam ? readCamera(sp, cam).actors.filter((a) => a.inView && !a.foreground).map((a) => a.depthM) : [];
    const groupFar = castDepths.length ? Math.max(...castDepths) : undefined;
    const groupNear = castDepths.length ? Math.min(...castDepths) : undefined;
    const where = (p: { depthM: number }) => groupFar === undefined ? "" : p.depthM > groupFar + 1 ? `, behind everyone, about ${Math.round(p.depthM - groupFar)} m further back than the furthest person` : groupNear !== undefined && p.depthM < groupNear - 0.5 ? ", in front of everyone, nearer the camera" : ", among the people";
    // How big a tall prop is in the picture (D48): a backdrop well behind the group was drawn close.
    const tall = (p: { id: string; depthM: number }) => {
      const f = sp.furniture?.find((x) => x.id === p.id);
      if (!f || (f.heightM ?? 0) < 1.5) return "";
      const s0 = pictureShare(sp, cam, f.position, f.heightM!, p.depthM);
      return s0.share < 0.85 ? `, about ${Math.round(s0.share * 100)}% of the picture's height` : "";
    };
    if (seen.length) S.props.push(`Props, each where and as big as its outline in image 1: ${joinNames(seen.map((p) => { const pp = props.find((x) => x.name === p.name); const size = tall(p).replace(/^, /, ""); const w = pp ? propWords(pp) : p.name; return `the ${size ? (w.endsWith(")") ? `${w.slice(0, -1)}, ${size})` : `${w} (${size})`) : w}`; }))}. Nothing else like them anywhere in the picture.`);
    if (seen.length) lines.push(`In this picture: ${joinNames(seen.map((p) => `the ${p.name} (${p.frame === "centre" ? "centre" : p.frame.replace("frame-", "")}, about ${Math.max(1, Math.round(p.depthM))} m from the camera${where(p)}${tall(p)})`))}. ${seen.length === 1 ? "It must be" : "They must be"} clearly visible, at exactly that distance; nothing else like ${seen.length === 1 ? "it" : "them"} anywhere else in the picture.`);
  }
  if (posed.length) {
    const ws = posed.filter(([id]) => shownIds.includes(id) || !shot?.visibleIds?.length).map(([id, e]) => postureWords(name(id), e, byId(id)?.pronoun as "she" | "he" | "they" | undefined)).filter(Boolean);
    if (ws.length) lines.push(`Posture: ${ws.join("; ")}. Show exactly this; the body stays as it was unless this says it changed.`);
    if (ws.length) S.people.push(`Posture: ${ws.join("; ")}.`);
  }
  // What each person is doing (D80): riding, swimming, on the phone. Image 1's label says it too.
  {
    const dp = shotPlan ?? i.plan;
    const ds = (dp?.actors ?? []).filter((a) => a.doing && (shownIds.includes(a.characterId) || !shot?.visibleIds?.length)).map((a) => doingWords(name(a.characterId), a.doing!)).filter(Boolean);
    if (ds.length) {
      lines.push(`Doing: ${ds.join("; ")}. Show exactly this action in this moment, as its stand-in's label says.`);
      S.moment.push(`Doing: ${ds.join("; ")}.`);
    }
  }
  // Someone on a mark (D19b): say where they are, so the picture doesn't put them with the group.
  for (const [id, markId] of Object.entries(shot?.at ?? {})) {
    if (shot?.blocking?.[id]) continue; // placed on the floor plan for this panel (D35)
    const m = i.plan?.actors.find((a) => a.characterId === id)?.marks?.find((x) => x.id === markId);
    if (m) lines.push(`${name(id)} is ${m.label}.`);
  }
  // A prop this moment moves (D20): it starts where the floor plan puts it; otherwise props never move.
  const moved = propMoves(i.description, (i.plan?.furniture ?? []).map((f) => f.name));
  if (moved.length) lines.push(`In this moment the ${joinNames(moved)} ${moved.length === 1 ? "is" : "are"} being moved: ${moved.length === 1 ? "it starts" : "they start"} in ${moved.length === 1 ? "its" : "their"} usual place shown in the layout. Every other prop stays exactly where it is.`);
  // Moving in this panel (D20): where they started; the picture shows where they end up.
  for (const [id, fromId] of Object.entries(shot?.from ?? {})) {
    const m = i.plan?.actors.find((a) => a.characterId === id)?.marks?.find((x) => x.id === fromId);
    const end = shot?.at?.[id];
    if (m && !end && !shot?.blocking?.[id]) lines.push(`${name(id)} has just walked over from where they were (${m.label.split(",")[0]}) and is now in their own place with the others, not still on the way.`);
  }
  // Where everyone stands relative to the focal prop, and whom they face (D20): no one talking
  // to the group from metres away unless the plan puts them there.
  const focal = (shotPlan ?? i.plan)?.furniture?.find((f) => f.id === "spot") ?? (shotPlan ?? i.plan)?.furniture?.[0];
  if (focal && cam && shotPlan && reading) {
    const f = { x: cam.lookAt.x - cam.position.x, y: cam.lookAt.y - cam.position.y };
    const fl = Math.hypot(f.x, f.y) || 1;
    const fw = { x: f.x / fl, y: f.y / fl }, rt = { x: fw.y, y: -fw.x };
    const inFrame = reading.actors.filter((a) => a.inView && [...shownIds, ...edgeIds].includes(a.characterId));
    const parts = inFrame.map((a) => {
      const pos = shotPlan.actors.find((x) => x.characterId === a.characterId)!.position;
      const dx = pos.x - focal.position.x, dy = pos.y - focal.position.y;
      const gap = Math.max(0, Math.hypot(dx, dy) - focal.radiusM);
      const lat = dx * rt.x + dy * rt.y, dep = dx * fw.x + dy * fw.y;
      const side = Math.abs(lat) >= Math.abs(dep) ? (lat < 0 ? "on its left" : "on its right") : dep > 0 ? "behind it" : "in front of it";
      const where = gap <= 1.2 ? `at the ${focal.name}, ${side}` : `about ${Math.round(gap)} m from the ${focal.name}, not at it`;
      const fwd = facingOf(shotPlan, a.characterId, shotPlan.lineOfAction);
      let faces = "";
      if (fwd) {
        // Whom they face: the person or prop most nearly straight ahead of them.
        const targets = [...shotPlan.actors.filter((x) => x.characterId !== a.characterId).map((x) => ({ n: name(x.characterId), p: x.position })), { n: `the ${focal.name}`, p: focal.position }];
        const best = targets.map((t) => { const vx = t.p.x - pos.x, vy = t.p.y - pos.y, l = Math.hypot(vx, vy) || 1; return { n: t.n, c: (vx * fwd.x + vy * fwd.y) / l }; }).sort((x, y) => y.c - x.c)[0];
        if (best && best.c > 0.8) faces = `, facing ${best.n}`;
      }
      return `${name(a.characterId)} ${where}${faces}`;
    });
    if (parts.length) lines.push(`Around the ${focal.name}: ${parts.join("; ")}. Nobody stands anywhere else.`);
    if (parts.length) S.place.push(`Around the ${focal.name}: ${parts.join("; ")}.`);
  }
  // The cast up on a stage or balcony (D29): the crowd stays down on the main floor.
  const castUp = i.plan?.levels?.length ? i.plan.levels.find((l) => l.heightM > 0 && i.plan!.actors.some((a) => levelAt(i.plan!, a.position) === l)) : undefined;
  // Real people, not models (D73): "varied" alone still gave a row of slim, young, similarly
  // dressed extras.
  if (crowd) S.people.push(`Background: ${sentence(crowd).split(/(?<=[.!?])\s+/)[0]} ${CROWD_MIX_SHORT} Out of focus, smaller than the main characters, never looking at the camera, none like them.`);
  if (crowd) lines.push(`Background: ${sentence(crowd)}${castUp ? ` They are down on the main floor, not up on ${castUp.name} with the characters.` : ""}${layout ? " The grey figures in the layout sketch show where they stand." : ""} Background people are out of focus, smaller than the main characters and never look at the camera; none of them look like the main characters. ${CROWD_MIX}`);
  for (const c of visible) {
    const p = i.profiles[c.id];
    const parts = [p?.appearance, p?.wardrobe ? `wearing ${p.wardrobe}` : ""].filter(Boolean).map((x) => sceneDescription(stripQuotes(x!)).replace(/[.!?]+$/, "")).filter(Boolean);
    if (parts.length) lines.push(`${c.name}: ${parts.join("; ")}.`);
    if (p?.anchors?.length) lines.push(`${c.name} must keep: ${p.anchors.map((a) => sceneDescription(stripQuotes(a))).join("; ")}.`);
  }
  for (const c of edge) {
    const p = i.profiles[c.id];
    if (p?.anchors?.length) lines.push(`${c.name} must keep: ${p.anchors.map((a) => sceneDescription(stripQuotes(a))).join("; ")}.`);
  }
  // In the short request, only the "must keep" of anyone whose face we see (B3).
  for (const c of [...visible, ...edge]) {
    const a = i.profiles[c.id]?.anchors;
    if (a?.length && !fromBehind.has(c.id)) S.keep.push(`${c.name}: ${a.map((x) => sceneDescription(stripQuotes(x))).join("; ")}`);
  }
  lines.push(`Moment: ${sentence(i.description)}`);
  if (i.emotion) lines.push(`Emotion: ${sentence(i.emotion)}`);
  // The panel's actions are often its description again (B3): said once.
  const sameWords = (a: string, b: string) => a.toLowerCase().replace(/[^a-z]/g, "") === b.toLowerCase().replace(/[^a-z]/g, "");
  if (shot?.actions && !sameWords(shot.actions, i.description)) lines.push(sentence(shot.actions));
  S.moment.push(`Moment: ${sentence(i.description)}${i.emotion ? ` Emotion: ${sentence(i.emotion)}` : ""}${shot?.actions && !sameWords(shot.actions, i.description) ? ` ${sentence(shot.actions)}` : ""}`);
  const gestures = gestureDetail(i.description, shot?.actions);
  lines.push(...gestures);
  S.moment.push(...gestures);
  // Who looks at whom (D21b), for everyone in the picture.
  if (shot) {
    const inPic = reading ? reading.actors.filter((a) => a.inView && [...shownIds, ...edgeIds].includes(a.characterId) && a.characterId !== fgId).map((a) => a.characterId) : [...shownIds];
    const gz = gazeFor({ shot, description: i.description, people: i.cast.map((c) => ({ id: c.id, name: c.name })), line: (shotPlan ?? i.plan)?.lineOfAction });
    const gl = gazeLine(gz, name, inPic);
    if (gl) lines.push(gl);
    if (gl) S.people.push(gl);
    // Eye lines in the frame (D31): "looks at Jade" alone let GPT turn faces to the lens. Which
    // side of the picture each look goes to comes from the floor plan.
    if (reading) {
      const idOf = (n: string) => i.cast.find((c) => c.name === n || c.name.split(/\s+/)[0] === n)?.id;
      const eyes = gz.filter((g) => inPic.includes(g.id)).flatMap((g) => {
        const t = idOf(g.at);
        const L = reading.actors.find((a) => a.characterId === g.id), T = t ? reading.actors.find((a) => a.characterId === t) : undefined;
        if (!L || !T || T.depthM <= 0) return [];
        const d = T.angleDeg - L.angleDeg;
        const way = Math.abs(d) <= 3 ? (T.depthM < L.depthM ? "towards the camera's side but past the lens" : "straight ahead into the scene") : `to the ${d > 0 ? "right" : "left"} of the picture`;
        // At the over-the-shoulder person (D33): looking near the lens, so say plainly whose eyes.
        if (t === fgId) return [`${name(g.id)} looks at ${name(t!)}'s face, ${name(t!)} being the person in the foreground with their back to us: ${name(g.id)}'s eyes meet theirs, ${way === "straight ahead into the scene" ? "just past the lens" : way}, never into the lens`];
        return [`${name(g.id)} looks ${way}, at ${name(t!)}`];
      });
      if (eyes.length) lines.push(`Eye lines: ${eyes.join("; ")}. Eyes and head turned that way; no one looks into the lens.`);
    }
    // Looking through something has its own look (D25): binoculars, keyhole, mirror, window…
    const fx = shotEffect(gz, shot.speakerId ?? shot.subjectId ?? shot.visibleIds[0]);
    if (fx) lines.push(`Shot effect: ${fx}.`);
    if (fx) S.moment.push(`Shot effect: ${fx}.`);
    // Gestures aimed at the person they look at; walking away while looking back (D30).
    const mainId0 = shot.speakerId ?? shot.subjectId ?? shot.visibleIds[0];
    const tgt = gz.find((g) => g.id === mainId0)?.at;
    // The gaze names people by first name.
    const tgtPerson = tgt ? i.cast.find((c) => c.name === tgt || c.name.split(/\s+/)[0] === tgt) : undefined;
    if (mainId0 && tgtPerson) S.moment.push(...aimDetail(`${i.description} ${shot.actions ?? ""}`, name(mainId0), tgtPerson.name.split(/\s+/)[0], reading && i.plan ? exitFrom(i.plan.views, reading.forwardDeg) : undefined));
    if (mainId0 && tgtPerson) lines.push(...aimDetail(`${i.description} ${shot.actions ?? ""}`, name(mainId0), tgtPerson.name.split(/\s+/)[0], reading && i.plan ? exitFrom(i.plan.views, reading.forwardDeg) : undefined));
    // Lying down, falling, free fall (D26): how the body and the drop look.
    const mainId = shot.speakerId ?? shot.subjectId ?? shot.visibleIds[0];
    const bx = bodyEffect(`${i.description} ${shot.actions ?? ""}`, mainId ? name(mainId) : "they");
    if (bx) lines.push(`Body and angle: ${bx}.`);
    if (bx) S.moment.push(`Body and angle: ${bx}.`);
  }

  if (cam && reading && shot) {
    // The size the picture really gives the main person (D48): a "full shot" whose feet the
    // picture cuts is said as what it is, so GPT doesn't move the camera back to show them.
    const subjRead = subjectId ? reading.actors.find((a) => a.characterId === subjectId && a.inView) : undefined;
    const subjAt = subjRead ? (shotPlan ?? i.plan!).actors.find((a) => a.characterId === subjectId)?.position : undefined;
    const said = cam.size ?? namedShot(shot.shot ?? "").size;
    // Seated (D68): what image 1 frames of someone sitting. A two-shot named "medium shot, from the
    // waist up" showed two seated people whole, with the floor in front; GPT met the words halfway,
    // drew everyone closer than image 1, and the table came out "well in front" of its place.
    const seatedSubj = (shotPlan ?? i.plan!).actors.find((a) => a.characterId === subjectId)?.pose === "sitting";
    const framed = subjAt && subjRead ? framedSize(shotPlan ?? i.plan!, cam, subjAt, subjRead.depthM, { seated: seatedSubj }) : undefined;
    const cutFull = !!said && ["fs", "ls", "ws"].includes(said) && !!framed && framed.bottomM > 0;
    // Only just cut (at the ankles): still a full shot, said as the picture shows it; cut higher: named for what it is.
    // Seated and not over a shoulder: the words follow image 1's framing whichever way they differ.
    const seatedFix = seatedSubj && !ots && !!framed && !!said && framed.size !== said ? framed.size : undefined;
    // Standing too (D78): a skate-park two-shot named "medium shot, from the waist up" showed two
    // people whole at 5 m; GPT drew them about twice image 1's size. A wide or long shot that
    // frames them whole is left as named: both are the whole body, small.
    const whole = (x?: string) => x === "ws" || x === "ls" || x === "fs";
    const standingFix = !seatedSubj && !cutFull && !ots && !!framed && !!said && framed.size !== said && !(whole(said) && whole(framed.size)) ? framed.size : undefined;
    const fix = cutFull && framed!.bottomM > 0.3 ? framed!.size : seatedFix ?? standingFix;
    const camW = fix ? { ...cam, size: fix } : cam;
    const preset = presetText(camW).replace(", static camera", "").replace(" static camera,", "");
    lines.push(preset);
    // A still has no camera move (B3): "tracking shot" is for the video, not the picture.
    const shotWords = withoutMove(fix ? withSize(shot.shot?.trim() ?? "", fix) : shot.shot?.trim() ?? "");
    if (shotWords) lines.push(`Shot: ${shotWords}.`);
    if (shotWords) S.shot.push(`Shot: ${shotWords}.`);
    // Shot size, named framing, lens, point of view and what the angle means (D27).
    const camLines = shotLines({ cam: camW, kind: verticalOf(cam).kind, fovDeg: cam.fovDeg ?? PRESET_FOV[cam.preset], text: withoutMove(`${i.description} ${shot.actions ?? ""} ${shotWords}`), name })
      .map((l) => (cutFull && !fix && l.startsWith("Framing:") ? `Framing: full shot, but the bottom edge cuts ${name(subjectId!)} at the ankles, exactly as in the layout; do not move the camera back or tilt it down to show the feet.` : l));
    lines.push(...camLines);
    S.camera.push(preset, ...camLines.filter((l) => /^(Framing|Lens|Point of view|Angle):/.test(l)), "A level camera at image 1's height and angle: don't move, tilt or zoom it.");
    // Raised and lowered floors (D29): who is above or below the camera, and any drop in view.
    const lv = levelLines(shotPlan ?? i.plan!, cam, reading.actors.filter((a) => a.inView && [...shownIds, ...edgeIds].includes(a.characterId)).map((a) => a.characterId), name);
    lines.push(...lv);
    // In the short request too (D80): where the skate bowl or the pool is, and who is down in it.
    if ((shotPlan ?? i.plan!).levels?.some((l) => l.kind)) S.props.push(...lv);
    // A strict left-to-right order and head count (D18e): looser wording let GPT swap people or drop them.
    const order = reading.actors.filter((a) => a.inView && [...shownIds, ...edgeIds].includes(a.characterId)).sort((a, b) => a.angleDeg - b.angleDeg);
    if (order.length > 1) {
      const who = joinNames(order.map((a) => `${name(a.characterId)}${a.characterId === fgId ? " (in the foreground, seen from behind over the shoulder)" : a.partial ? ` (only partly in the picture, cut by the ${a.angleDeg < 0 ? "left" : "right"} edge: a shoulder, arm and part of the face or back)` : ""}`));
      // "Main characters", not "people" (B3): the background guests are people too.
      // Two people: each side said outright (D65). Order alone still let GPT swap an over-the-shoulder pair.
      const sides = order.length === 2 ? ` ${name(order[0].characterId)} is on the left of the picture and ${name(order[1].characterId)} on the right, as in image 1.` : "";
      lines.push(`Exactly ${order.length} main characters in this picture, from left to right: ${who}.${sides} Keep this left-to-right order; do not swap anyone, and do not leave anyone out.`);
      S.people.unshift(`Exactly ${order.length} main characters, left to right: ${who}; background people apart.${sides}`);
      if (reading.backgroundView && subjectId) lines.push(`Behind ${name(subjectId)}, across the room several metres away: the ${reading.backgroundView}. Nothing stands right behind them.`);
      if (reading.backgroundView && subjectId) S.place.push(`Behind ${name(subjectId)}: the ${reading.backgroundView}, as in image 1.`);
    } else {
      const frame = describeFrame(reading, i.cast, [...shownIds, ...edgeIds], subjectId);
      if (frame) lines.push(`Positions: ${frame}.`);
      if (fgId) lines.push(`${name(fgId)} in the soft foreground, seen from behind over the shoulder.`);
    }
    // Depth and facing (D19c): a left-to-right list alone let GPT line everyone up side by side
    // like a group photo. Each person's distance from the camera and which way they face come
    // from the floor plan.
    const placed = order.filter((a) => a.characterId !== fgId);
    // Walking (D34b): which way across the picture and whether away from or towards the camera,
    // in words as well as the frame's arrow. GPT turned an arriving walker to face the lens.
    if (shotPlan && i.plan) {
      const f0 = { x: cam.lookAt.x - cam.position.x, y: cam.lookAt.y - cam.position.y };
      const fl0 = Math.hypot(f0.x, f0.y) || 1;
      const fw = { x: f0.x / fl0, y: f0.y / fl0 }, rt = { x: fw.y, y: -fw.x };
      // Arrivals from the panel's words, and walks set on the storyboard (D35).
      const walkers = [
        ...Object.entries(shot.at ?? {}).filter(([id, mark]) => ["arriving", "crossing", "approaching"].includes(mark) && !shotPlan.actors.find((x) => x.characterId === id)?.to).map(([id]) => id),
        ...shotPlan.actors.filter((x) => x.to).map((x) => x.characterId),
      ];
      for (const id of walkers) {
        if (!order.some((a) => a.characterId === id)) continue;
        const me = shotPlan.actors.find((x) => x.characterId === id);
        const from = me?.position;
        const to = me?.to ?? i.plan.actors.find((x) => x.characterId === id)?.position;
        if (!from || !to) continue;
        const d = { x: to.x - from.x, y: to.y - from.y };
        const dl = Math.hypot(d.x, d.y) || 1;
        const across = (d.x * rt.x + d.y * rt.y) / dl, away = (d.x * fw.x + d.y * fw.y) / dl;
        const parts = [Math.abs(across) > 0.3 ? `towards the ${across > 0 ? "right" : "left"} of the picture` : "", away > 0.3 ? "away from the camera" : away < -0.3 ? "towards the camera" : ""].filter(Boolean);
        const seen = away > 0.5 ? "we see their back" : away < -0.5 ? "we see their front" : `we see their ${across > 0 ? "left" : "right"} side and the side of their face, not their face full-on`;
        lines.push(`Walking: ${name(id)} is mid-stride, walking ${parts.join(" and ") || "on"}, ${me?.to ? "from where their stand-in is, the way the orange arrow points" : "from where their stand-in is, heading for the group the way the orange arrow points"}; ${seen}. Body, feet and eyes all point the way they walk, never at the camera.`);
        S.people.push(`${name(id)} walks ${parts.join(" and ") || "on"}, mid-stride, from where their stand-in is, the way the orange arrow points (they appear once, at the stand-in); ${seen}; body, feet and eyes the way they walk.`);
      }
    }
    if (placed.length && shotPlan) {
      const parts = placed.map((a) => {
        const pos = shotPlan.actors.find((x) => x.characterId === a.characterId)?.position;
        const fwd = facingOf(shotPlan, a.characterId, shotPlan.lineOfAction);
        let face = "";
        if (pos && fwd) {
          const vx = cam.position.x - pos.x, vy = cam.position.y - pos.y, l = Math.hypot(vx, vy) || 1;
          const c = (fwd.x * vx + fwd.y * vy) / l;
          face = c > 0.5 ? ", facing the camera" : c > -0.35 ? ", seen side-on" : ", seen from behind";
        }
        const d = Math.max(0.5, Math.round(a.depthM * 2) / 2);
        // How big in the picture (D48), for anyone standing: in words as well as in the frame.
        const me = shotPlan.actors.find((x) => x.characterId === a.characterId);
        const big = pos && (!me?.pose || me.pose === "standing") ? pictureShare(shotPlan, cam, pos, 1.72, a.depthM) : undefined;
        const size = !big || big.share >= 0.85 ? "" : big.cut ? `, from the head down past the bottom edge of the picture` : `, head to toe about ${Math.round(big.share * 100)}% of the picture's height`;
        return { id: a.characterId, d, face, size, text: `${name(a.characterId)} about ${d} m from the camera${face}${size}` };
      });
      const near = Math.min(...parts.map((p) => p.d)), far = Math.max(...parts.map((p) => p.d));
      // Which side of the picture a carried bag is on (D33), when the character's description
      // says which hand: the left hand is on the right of the picture when they face us.
      // Seated or side-on (D65): the bag is still there. Left out for anyone not facing us or seen
      // from behind, it was in one panel and missing from the next.
      const sitting = (id: string) => shotPlan.actors.find((x) => x.characterId === id)?.pose === "sitting";
      const pronouns = (id: string) => { const pr = byId(id)?.pronoun; return pr === "she" ? ["her", "her"] : pr === "he" ? ["his", "him"] : ["their", "them"]; };
      const keptBy = parts.flatMap((p) => {
        const [poss, obj] = pronouns(p.id);
        const bagsOf = carriedNow(shotPlan, p.id, i.profiles[p.id]).filter((it) => it.where !== "wrist");
        if (sitting(p.id)) return bagsOf.map((it) => ({ full: `${name(p.id)}'s ${it.what} is with ${obj}, on ${poss} lap or on the seat beside ${obj}`, short: `${name(p.id)}'s ${itemNoun(it.what)} on ${poss} lap or the seat beside ${obj}` }));
        if (/facing the camera|seen from behind/.test(p.face)) return [];
        return bagsOf.map((it) => ({ full: `${name(p.id)}'s ${it.what} is ${it.where === "hand" ? "in" : "on"} ${poss} ${it.side} ${it.where}`, short: `${name(p.id)}'s ${itemNoun(it.what)} ${it.where === "hand" ? "in" : "on"} ${poss} ${it.side} ${it.where}` }));
      });
      const bags = parts.flatMap((p) => {
        if (!/facing the camera|seen from behind/.test(p.face)) return [];
        const facing = /facing the camera/.test(p.face);
        const pr = byId(p.id)?.pronoun;
        const poss = pr === "she" ? "her" : pr === "he" ? "his" : "their";
        return [...(sitting(p.id) ? [] : carriedNow(shotPlan, p.id, i.profiles[p.id])), ...heldProps(shotPlan, p.id, i.profiles[p.id])].map((it) => {
          const side = facing ? (it.side === "left" ? "right" : "left") : it.side;
          return `${name(p.id)}'s ${it.what} is ${it.where === "hand" ? "in" : "on"} ${poss} ${it.side} ${it.where}, so it shows on the ${side} of the picture (${facing ? "facing us, mirror-wise" : "seen from behind"})`;
        });
      });
      if (bags.length || keptBy.length) lines.push(`Carried: ${[...bags, ...keptBy.map((k) => k.full)].join("; ")}.${bags.length ? " Never swap hands between pictures." : ""}`);
      // Short request: what's carried in a hand or on a shoulder (wrist things are too small to matter).
      const bagsShort = parts.flatMap((p) => {
        if (!/facing the camera|seen from behind/.test(p.face)) return [];
        const facing = /facing the camera/.test(p.face);
        const pr = byId(p.id)?.pronoun;
        const poss = pr === "she" ? "her" : pr === "he" ? "his" : "their";
        if (sitting(p.id)) return [];
        return carriedNow(shotPlan, p.id, i.profiles[p.id]).filter((it) => it.where !== "wrist").map((it) => `${name(p.id)}'s ${itemNoun(it.what)} ${it.where === "hand" ? "in" : "on"} ${poss} ${it.side} ${it.where} (${facing ? (it.side === "left" ? "right" : "left") : it.side} of the picture)`);
      });
      if (bagsShort.length || keptBy.length) S.people.push(`Carried: ${[...bagsShort, ...keptBy.map((k) => k.short)].join("; ")}.`);
      // Picked up in this moment (D36): whoever has the prop holds it, whichever way they face.
      const holding = parts.flatMap((p) => heldProps(shotPlan, p.id, i.profiles[p.id]).map((it) => {
        const f = shotPlan.furniture?.find((x) => x.heldBy === p.id && x.name === it.what);
        const pr = byId(p.id)?.pronoun;
        return `${name(p.id)} has the ${it.what}${f?.detail ? ` (${stripQuotes(f.detail).replace(/[.]$/, "")})` : ""} in ${pr === "she" ? "her" : pr === "he" ? "his" : "their"} ${it.side} hand`;
      }));
      if (holding.length) lines.push(`Holding: ${holding.join("; ")}. It is in their hand, not on any table or surface.`);
      if (holding.length) S.people.push(`Holding: ${holding.join("; ")}.`);
      S.people.push(`Sizes: ${parts.map((p) => `${name(p.id)} about ${p.d} m from the camera${p.size}`).join("; ")}.`);
      lines.push(`Distance and direction: ${parts.map((p) => p.text).join("; ")}.${far >= near * 1.6 && parts.length > 1 ? ` Keep these distances: whoever is further away is smaller and further back in the room, not lined up beside ${parts.find((p) => p.d === near) ? name(parts.find((p) => p.d === near)!.id) : "the nearer people"}.` : ""}`);
    }
    if (layout) lines.push("Use the attached layout sketch, drawn from the floor plan through this camera, for where each person stands in the frame, how big they appear, the camera angle and the table's height and place. It is only a guide made of labelled shapes: draw real people in the real room and copy nothing of its style, shapes, colours or text.");
    if (edge.length) lines.push(`${joinNames(edge.map((c) => c.name))} ${edge.length === 1 ? "is" : "are"} clearly in the picture, standing in ${edge.length === 1 ? "their place" : "their places"} with the others and listening, less prominent than ${subjectId ? name(subjectId) : "the main characters"} but never left out.`);
    if (closeUp && (shot.visibleIds.length > 1)) lines.push(`Close on ${name(subjectId!)}; the others are out of frame.`);
    if (closeUp && (shot.visibleIds.length > 1)) S.camera.push(`Close on ${name(subjectId!)}; the others are out of frame.`);
  }
  // One light (B3): the venue's lighting wins; the genre's look keeps only what isn't lighting.
  const look = light ? GENRE_PROFILES[genre].look.split(/,\s*/).filter((x) => !/\blight/i.test(x)) : [GENRE_PROFILES[genre].look];
  if (look.length && (look.length > 1 || /\s/.test(look[0]))) lines.push(`Look: ${look.join(", ")}.`);
  if (visible.length === 1 && edge.length) lines.push(`Exactly one of each person: ${joinNames([...visible, ...edge].map((c) => c.name))}. ${visible[0].name} is the main subject.`);
  else if (visible.length === 1) lines.push(crowd ? `Only ${visible[0].name} in the foreground; other people only in the background.` : `Only ${visible[0].name} in frame.`);
  else if (visible.length > 1) lines.push(`Exactly one of each person: ${joinNames([...visible, ...edge].map((c) => c.name))}. No other people in the foreground.`);
  // A logo or sign that is part of the scene is the one exception (D47).
  const noText = noTextRule(props, ["no speech bubbles", "no watermark"], propPics.map((f) => f.name));
  lines.push(noText);
  // The short request (B3): image 1 holds where everything is, the pictures how it looks; the
  // words say only what neither shows. Same values as above, so the two never disagree.
  const short = blocking ? [
    lines[0],
    blockingShort(box, coloured, fill),
    ...S.refs,
    ...S.people,
    ...S.props,
    ...(S.keep.length ? [`Keep: ${S.keep.join("; ")}.`] : []),
    ...S.moment,
    ...S.camera,
    ...(light ? [`Light, the same in every picture of this scene: ${light.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ")}`] : []),
    noText,
  ].filter(Boolean).join("\n") : undefined;
  // On the fixed set (D103, Paul: "the prompt should be the story and the behaviour"): the pictures
  // say what is where and how it looks, the words only what no picture shows. Nothing about the
  // room, the props, the light, sizes, distances or order across the picture is said, so nothing
  // can contradict image 1.
  // Left to right, from the same floor plan as image 1 (Paul, D108: "positions need to work"; in
  // panel 7 Jade was drawn between Nina and Marcus with only image 1 to go on). Background people
  // aren't blurred against a room that stays sharp.
  const hasOrder = S.people.some((l) => /^Exactly \d+ main/.test(l));
  const setPeople = blocking ? [
    ...(hasOrder ? [] : [`Exactly ${visible.length + edge.length} main ${visible.length + edge.length === 1 ? "character" : "characters"}, one of each; background people apart.`]),
    ...S.people.filter((l) => !/^Sizes:/.test(l)).map((l) => l.replace(/\bOut of focus, smaller\b/, "Smaller").replace(/^(Exactly \d+ main characters, left to right: [^;]*;)/, "$1 keep this order;")),
  ] : [];
  // Who is speaking, tied to their stand-in and place in the picture (D109): in panel 4 GPT drew
  // Nina, in the middle facing the camera, delivering Jade's line, and Jade at the side.
  const spk = onSet && shot?.speakerId && shot.visibleIds.includes(shot.speakerId) ? shot.speakerId : undefined;
  const spkSeen = spk ? reading?.actors.find((a) => a.characterId === spk) : undefined;
  const spkCols = spk ? outfitColours(i.profiles[spk]?.wardrobe) : [];
  const speakerLine = spk && spkSeen?.inView ? [`${name(spk)} is the one speaking in this moment, mouth open mid-word: the stand-in labelled ${name(spk).split(/\s+/)[0].toUpperCase()} in image 1, ${spkSeen.frame === "centre" ? "in the middle of the picture" : spkSeen.frame === "frame-left" ? "on the left of the picture" : "on the right of the picture"}${spkCols.length ? `, in ${joinNames(spkCols)}` : ""}, with ${name(spk).split(/\s+/)[0]}'s own face and clothes from ${name(spk).split(/\s+/)[0]}'s reference. Nobody else in that place; the others listen with mouths closed.`] : [];
  // Each fixed prop exactly as its picture (D108): the table came out with a base, two candles or
  // three, from its words ("2 tumbler candles") against a picture with three. On the set its look
  // is its picture alone.
  const fixedProps = onSet ? propPics.map((f) => `The ${f.name}: exactly as in the ${f.name} picture, every time: the same shape, cloth, colours and everything on it, the same number of each thing, nothing added or taken away.`) : [];
  const image = blocking && onSet ? [
    // No venue name (D103): "GLOWVANE launch-party venue" was enough for GPT to put up a big
    // GLOWVANE sign the set doesn't have. Image 1 is the venue.
    `${(i.style ?? "photorealistic").replace(/^./, (m) => m.toUpperCase())} storyboard frame for a ${i.aspect ?? "9:16"} video.`,
    setInstruction(coloured, !!crowd),
    `The other images show only how each person and prop looks (${attach.slice(1).map((a) => a.label).join(", ")}${leftToRight.length > 1 ? "; the people in image 1's left-to-right order" : ""}): copy faces, hair, clothes, anything carried and every prop exactly; never take positions, sizes or background from them.`,
    NAMED_REFS,
    // The shot the app chose for this camera (Paul, D106): image 1 is that shot, so the size and
    // lens named here are what image 1 already frames.
    ...S.shot,
    ...S.camera,
    ...(S.keep.length ? [`Keep: ${S.keep.join("; ")}.`] : []),
    // Where people are, said against the fixed set (Paul, D105): from the same floor plan as image
    // 1's stand-ins, so the words and the picture agree.
    ...S.place,
    ...speakerLine,
    ...fixedProps,
    ...S.moment.filter((l) => !/^Shot effect:/.test(l)),
    ...setPeople,
    noText,
  ].filter(Boolean).join("\n") : undefined;
  return { text: lines.join("\n"), attach, ...(short ? { short } : {}), ...(image ? { image } : {}) };
}

/**
 * Change one image: attach the current image in ChatGPT and change only what the user asked.
 * The original brief is repeated so framing, background and rules stay the same.
 */
export function imageChangePrompt(change: string, originalPrompt: string): string {
  return [
    "Edit the attached image.",
    `Change only this: ${stripQuotes(change).trim() || "(describe the change here)"}`,
    "Keep everything else exactly the same: the same people, faces, hair, clothes, framing, camera angle, background and lighting. Same size and aspect ratio.",
    "",
    "For reference, the original brief for this image was:",
    originalPrompt,
  ].join("\n");
}

/** The lighting sentences of a venue description (D31), to hold the light the same in every picture. */
export function lightingOf(text: string): string {
  // Words about the light itself, not the time of day ("an evening launch party" is not lighting).
  const LIGHT = /\b(light|lights|lighting|lit|glow|glowing|lamp|lamps|candle|candles|candlelight|neon|uplighting|uplit|spotlights?|haze|daylight|sunlight|moonlight|dimly|brightly|festoon|shadows?)\b/i;
  const sentences = text.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).filter((x) => LIGHT.test(x) && !/screen|display|logo|banner/i.test(x));
  let out = "";
  for (const x of sentences) { if ((out + " " + x).length > 420) break; out = `${out} ${x}`.trim(); }
  return out;
}

/**
 * Anything a character holds, carries or wears on one side, when their description says which
 * (D33): "a satchel in her left hand", "phone in his right hand", "a guitar over her left
 * shoulder", "a watch on his left wrist". Any item, any character.
 */
/**
 * Props someone has picked up in this panel (D36), as held items: in the free hand, the right
 * unless the right already holds something they always carry. The same answer for the blocking
 * frame, the picture prompt and the check.
 */
export function heldProps(plan: Pick<GeometryPlanData, "furniture" | "actors"> | undefined, id: string, p: CharacterProfile | undefined): { side: "left" | "right"; what: string; where: string }[] {
  const mine = (plan?.furniture ?? []).filter((f) => f.heldBy === id && !isRidden(plan, id, f.name));
  if (!mine.length) return [];
  // The same thing they always carry (D80: a phone, a skateboard) stays in the hand it's in.
  const carried = carriedItems(p);
  const busy = new Set(carried.filter((x) => x.where === "hand" && !mine.some((f) => sameThing(x.what, f.name))).map((x) => x.side));
  const sides: ("left" | "right")[] = ["right", "left"].filter((x) => !busy.has(x as "left" | "right")) as ("left" | "right")[];
  return mine.map((f, k) => {
    const same = carried.find((x) => x.where === "hand" && sameThing(x.what, f.name));
    return { side: same?.side ?? sides[k] ?? (k % 2 ? "left" : "right"), what: f.name, where: "hand" };
  });
}

/** Two words for one thing (D80): "skateboard" and "green skateboard", "phone" and "smartphone". */
export function sameThing(a: string, b: string): boolean {
  const na = itemNoun(a).toLowerCase(), nb = itemNoun(b).toLowerCase();
  return na === nb || na.includes(nb) || nb.includes(na);
}

/** What someone is riding in this panel (D80): their skateboard is under their feet, not in a hand. */
export function isRidden(plan: Pick<GeometryPlanData, "actors"> | undefined, id: string, what: string): boolean {
  const d = plan?.actors?.find((a) => a.characterId === id)?.doing;
  return d?.action === "ride" && (!d.with || sameThing(d.with, what));
}

/**
 * What someone carries in this panel (D80): their usual things, less anything they're riding
 * or holding as a prop of the scene, which is said once, where it really is.
 */
export function carriedNow(plan: Pick<GeometryPlanData, "furniture" | "actors"> | undefined, id: string, p: CharacterProfile | undefined): { side: "left" | "right"; what: string; where: string }[] {
  const held = (plan?.furniture ?? []).filter((f) => f.heldBy === id);
  return carriedItems(p).filter((it) => !isRidden(plan, id, it.what) && !held.some((f) => sameThing(it.what, f.name)));
}

export function carriedItems(p: CharacterProfile | undefined): { side: "left" | "right"; what: string; where: string }[] {
  const text = `${p?.wardrobe ?? ""}. ${p?.appearance ?? ""}. ${(p?.anchors ?? []).join(". ")}`.replace(/\s+/g, " ");
  const out: { side: "left" | "right"; what: string; where: string }[] = [];
  const add = (what: string, side: string, where: string) => {
    // Only a phrase that names a thing (D34): "phone consistently" keeps "phone"; words that
    // name nothing are skipped rather than guessed.
    const words = what.trim().toLowerCase().replace(/[^a-z' -]/g, " ").split(/\s+/).filter(Boolean);
    const k = words.findIndex((x) => ITEM_NOUNS.test(x));
    if (k < 0) return;
    const w = words.slice(Math.max(0, k - 3), k + 1).filter((x) => !/^(?:a|an|the|her|his|their|and|with|always|usually|consistently|often|held|carried|worn)$/.test(x)).join(" ");
    if (!w || out.some((o) => itemGroup(o.what) === itemGroup(w))) return;
    out.push({ side: side.toLowerCase() as "left" | "right", what: w, where: where.toLowerCase() });
  };
  const SIDE = String.raw`(?:in|on|over|across|under)\s+(?:her|his|their|the)\s+(left|right)\s+(hand|arm|shoulder|wrist|hip|side)`;
  // "<item …> in her left hand": the last thing named earlier in the same clause, however many
  // words describe it ("satchel with a brass clasp and polished metal fittings in her left hand").
  for (const m of text.matchAll(new RegExp(String.raw`([^.;:!?]{0,200}?)\s+(?:held\s+|carried\s+|worn\s+|kept\s+|hanging\s+|slung\s+)?${SIDE}\b`, "gi"))) {
    const words = m[1].trim().split(/\s+/);
    // Back from the side phrase to the nearest thing named, then its describing words.
    let k = words.length - 1;
    while (k >= 0 && !ITEM_NOUNS.test(words[k].toLowerCase().replace(/[^a-z'-]/g, ""))) k--;
    if (k < 0) continue;
    let j = k;
    while (j > 0 && k - j < 4 && !/^(?:a|an|the|her|his|their|carries|carrying|holds|holding|wears|wearing|with|and)$/i.test(words[j - 1])) j--;
    add(words.slice(j, k + 1).join(" "), m[2], m[3]);
  }
  // "in her left hand, a tan satchel"
  for (const m of text.matchAll(new RegExp(String.raw`${SIDE}\s*,?\s+(?:she|he|they)?\s*(?:holds|carries|wears|has)?\s*((?:a|an|the)\s+(?:[\w'-]+\s+){0,4}[\w'-]+)`, "gi"))) add(m[3], m[1], m[2]);
  // What the reference picture itself shows (D34), read once and kept with the character; the
  // description wins where both name the same thing.
  const read = (p as { held?: { ref?: string; v?: number; items?: { side: "left" | "right"; what: string; where: string }[] } } | undefined)?.held;
  // Only a current reading of the current picture (older readings could mix up left and right).
  if (read?.items && read.ref === p?.refs?.front && (read.v ?? 1) >= 2) {
    // The same kind of thing counts once (a "satchel" in the description is the "handbag" in
    // the picture). The reference picture wins on which side (D34b): it is what GPT copies,
    // and a description easily gives the side of the picture instead of the person's own hand.
    for (const it of read.items) {
      const k = out.findIndex((o) => itemGroup(o.what) === itemGroup(it.what));
      if (k < 0) out.push(it);
      else out[k] = { ...out[k], side: it.side, where: it.where };
    }
  }
  return out.filter((o) => !/^(?:hand|arm|shoulder|wrist|hip|side|her|his|their)$/.test(o.what));
}

/** Things people hold, carry or wear on one side (D34), for picking the item out of a phrase. */
const ITEM_NOUNS = /^(?:wristwatch|bag|bags|handbag|satchel|clutch|purse|tote|briefcase|backpack|rucksack|holdall|suitcase|case|phone|smartphone|mobile|tablet|laptop|book|notebook|folder|clipboard|file|envelope|letter|card|cards|ticket|tickets|glass|flute|drink|cup|mug|coffee|bottle|can|cigarette|cigar|vape|umbrella|cane|stick|keys|key|lanyard|camera|microphone|mic|pen|watch|bracelet|bracelets|bangle|ring|rings|glove|guitar|flowers|bouquet|gift|box|tray|plate|newspaper|magazine|map|sword|gun|torch|lantern|leash|lead|dog|baby|child|coat|jacket|scarf|hat)$/;
/** The thing an item phrase names: "tan leather satchel" → "satchel". */
export function itemNoun(what: string): string {
  const words = what.toLowerCase().split(/\s+/);
  return [...words].reverse().find((x) => ITEM_NOUNS.test(x)) ?? words[words.length - 1];
}

/**
 * The first and governing instruction when a blocking frame is attached (D34). Image 1 is the
 * shot itself; GPT finishes it rather than composing its own. Written so each element of the
 * frame has one meaning and one job.
 */
/** "Kai is riding a skateboard" (D80): an action in words, for the request. Postures are said elsewhere. */
export function doingWords(who: string, d: Doing): string {
  const the = d.with ? ` the ${d.with}` : "";
  const a = d.with ? ` ${/^(a|an|the|his|her|their)\s/i.test(d.with) ? d.with : `${/^[aeiou]/i.test(d.with) ? "an" : "a"} ${d.with}`}` : "";
  const w: Partial<Record<ActionKind, string>> = {
    ride: `is riding${a}`, drive: `is driving${the}`, swim: "is swimming, only head and shoulders above the water", dive: "is diving, in mid-air",
    jump: "is in the air, mid-jump, feet off the ground", fall: "is falling", climb: `is climbing${the}`, run: "is running", dance: "is dancing",
    fight: "is fighting", throw: `is throwing${the}`, kick: `is kicking${the}`, catch: `is catching${the}`, phone: "is on the phone, holding it to the ear",
    read: `is reading${the}`, write: `is writing${d.with ? ` on${the}` : ""}`, type: `is typing${d.with ? ` on${the}` : ""}`, eat: `is eating${the}`,
    drink: `is drinking${the}`, cook: `is cooking${d.with ? ` with the ${d.with}` : ""}`, play: `is playing${the}`,
  };
  return w[d.action] ? `${who} ${w[d.action]}` : "";
}

export function blockingInstruction(refLabels: string[], box = false, coloured = false, fill = false): string {
  const standIns = coloured ? "a labelled stand-in for each character, its body shaded in the colours of their clothes so you can tell who is who" : "a pale labelled stand-in for each character";
  return [
    "IMAGE 1 IS THIS SHOT. Turn image 1 into the finished photograph; do not compose a new picture.",
    box
      ? `Image 1 was built from the approved layout: a plain grey model of the room exactly as this camera sees it (its floor and walls, with a one-metre grid on the floor for scale, and the props in place), with ${standIns}.`
      : `Image 1 was built from the approved layout: the real room exactly as this camera sees it, with ${standIns}.`,
    "- Each stand-in becomes the character named on it, standing exactly where the stand-in stands, the same size in the frame, and turned the way its label says (FACING CAMERA, BACK TO CAMERA, or SIDE-ON facing left or right), doing what its label says (RIDING, SWIMMING, ON THE PHONE and so on).",
    "- An orange arrow on the floor shows which way someone is walking from their stand-in; it is never a second place for them, so each character appears once.",
    "- A yellow tag beside a stand-in marks an item they hold: it is on that side of the picture, in that hand.",
    "- Outlined shapes marked with a prop's name are that prop, in that place, at that size.",
    "- A shaded area marked with its name (a hollow, water, a slope, steps, a raised or marked floor) is that part of the ground, in that place, at that size: draw it as part of the place.",
    box
      ? "- Image 2 shows how this room looks from this camera: paint image 1's grey floor and walls to look like it (its walls, bar, windows, lights, colours and materials). The camera position, angle, lens, floor, walls, positions and sizes stay exactly as in image 1; take no furniture and no people from image 2."
      : "- The room, the background, the light, the camera position, the angle and the lens stay exactly as in image 1. Do not move, swap, re-frame, zoom or re-imagine anything.",
    fill ? PLATE_KEEP_FULL : "",
    "- Remove every stand-in outline, label, arrow and tag: none of them appear in the finished picture.",
    refLabels.length ? `The other attached images are reference pictures (${refLabels.join(", ")}): use them only for how each character and prop looks, never for where anyone stands or what is behind them.` : "",
  ].filter(Boolean).join("\n");
}

/**
 * Image 1 on the fixed set (D103): the finished room with stand-ins, where only the people are
 * drawn. The room round them is pasted back afterwards, so this says plainly that nothing else
 * changes, and leaves where and how big to the picture.
 */
export function setInstruction(coloured = false, crowd = false): string {
  return [
    "IMAGE 1 IS THIS SHOT, ALREADY FINISHED EXCEPT FOR THE PEOPLE. The room, its light and everything standing in it are the final photograph: keep them exactly, as sharp as they are.",
    `${coloured ? "Each stand-in (shaded in the colours of that person's clothes)" : "Each pale stand-in"} becomes the person named on it, standing exactly where it stands, exactly as big, turned the way its label says and doing what it says. An orange arrow only shows which way a walker is heading, never a second place for them, so everyone appears once. A yellow tag marks something held, on that side of the picture.`,
    "Remove every stand-in, label, arrow and tag. Draw everyone in the room's own light, with their shadows on the floor, as sharp as the room.",
    crowd ? "The room in image 1 is empty: add the background people described below, standing and moving about on its floor, smaller the further away they are." : "",
    "Keep image 1's framing exactly: the same camera position, angle, zoom and crop, so every wall, light, shelf and table stays exactly where and as big as it is in image 1. Add no signs, logos, screens, displays or furniture.",
  ].filter(Boolean).join("\n");
}

/** Image 1's instruction in the short request (B3): the same meaning as `blockingInstruction`, said once. */
export function blockingShort(box = false, coloured = false, fill = false): string {
  return (box ? "Image 1 is this exact shot as a plain grey model of the room; image 2 shows how the room looks from this camera, so paint image 1's grey floor and walls to look like it, taking no furniture or people from image 2. " : "") + `Image 1 is this exact shot: keep its framing, eye level, perspective, positions and the size of everyone and everything in it. ${coloured ? "Each stand-in (shaded in the colours of that person's clothes) becomes" : "Each pale stand-in becomes"} the person named on it, exactly where it stands and turned as its label says; an orange arrow only shows which way a walker is heading from their stand-in, never a second place for them, so everyone appears once; a yellow tag marks something held, on that side of the picture; an outline is the named prop, and a shaded area the named part of the ground (a hollow, water, a slope), there and that size; a label's action is what they're doing. Remove every label, outline, arrow and tag.${fill ? ` ${PLATE_KEEP_SHORT}` : ""}`;
}

/**
 * A character's description as a scene picture needs it (B3). Which hand holds what is said once,
 * from the reference picture (D34b), so the description's own "in her left hand" goes; and
 * instructions written for making the reference sheets ("the facial close-up must…", "across
 * front, rear and facial reference views") mean nothing in a scene and go too.
 */
export function sceneDescription(text: string): string {
  const t = text.replace(/\.\s*,\s*/g, ". ")
    .replace(/,?\s*(?:held\s+|carried\s+|worn\s+)?(?:in|on|over|across)\s+(?:her|his|their|the)\s+(?:left|right)\s+(?:hand|shoulder|arm|wrist|hip)\b/gi, "");
  return t.split(/(?<=[.!?;])\s+/)
    .filter((x) => !/\b(?:reference|references)\b|\bfront,\s*rear\b|\brear and facial\b|\bfacial close-up\b|\bclose-up must\b/i.test(x))
    .join(" ").replace(/\s{2,}/g, " ").trim();
}

/**
 * Contradictions left in a request (B3), checked before it is sent: a hand stated both ways for
 * the same thing, the same line twice, an internal note, "no logos" beside a logo, "head to toe"
 * beside a cut at the bottom edge, or two lighting looks. Empty when it is consistent.
 */
export function requestConflicts(text: string): string[] {
  const out: string[] = [];
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const dup = lines.filter((l, k) => l.length > 20 && lines.indexOf(l) !== k);
  if (dup.length) out.push(`A line is repeated: "${dup[0].slice(0, 60)}…"`);
  if (/\(D\d+[a-z]?\)/.test(text)) out.push("An internal decision number is in the request.");
  if (/\bNo text, no logos\b/.test(text) && /\blogo\b/i.test(text.replace(/No text, no logos/g, ""))) out.push("It asks for a logo and also says \"no logos\".");
  if (/whole body head to toe/.test(text) && /(past the bottom edge|cuts \w[\w ]* at the ankles)/.test(text)) out.push("It says \"head to toe\" but the frame cuts the feet.");
  if (/^Look:.*\blight/im.test(text) && /^(Lighting|Light)\b/im.test(text)) out.push("It gives two different lighting looks.");
  // The same carried thing in both hands.
  for (const m of text.matchAll(/\b([A-Z][a-z]+)'s ([a-z][a-z -]*?) (?:is )?(?:in|on) (?:her|his|their) (left|right) (hand|shoulder)/g)) {
    const other = m[3] === "left" ? "right" : "left";
    const noun = m[2].trim().split(/\s+/).pop()!;
    if (new RegExp(`\\b${m[1]}[^.\\n]*\\b${noun}\\b[^.\\n]*\\bin (?:her|his|their) ${other} ${m[4]}`, "i").test(text) || new RegExp(`\\b${noun}\\b[^.\\n]{0,60}\\bin (?:her|his|their) ${other} ${m[4]}`, "i").test(text)) {
      out.push(`${m[1]}'s ${noun} is said to be in both hands.`);
      break;
    }
  }
  return out;
}

/** Kinds of carried thing (D34): different words for the same thing count as one item. */
const ITEM_GROUPS: [RegExp, string][] = [
  [/^(?:bag|bags|handbag|satchel|clutch|purse|tote|briefcase|backpack|rucksack|holdall|suitcase|case)$/, "bag"],
  [/^(?:phone|smartphone|mobile)$/, "phone"],
  [/^(?:glass|flute|drink|cup|mug|coffee|bottle|can)$/, "drink"],
  [/^(?:watch|wristwatch)$/, "watch"],
  [/^(?:bracelet|bracelets|bangle)$/, "bracelet"],
  [/^(?:book|notebook|folder|clipboard|file|tablet|laptop)$/, "document"],
];
export function itemGroup(what: string): string {
  const n = itemNoun(what);
  return ITEM_GROUPS.find(([re]) => re.test(n))?.[1] ?? n;
}

/**
 * Where a character's description and their reference picture disagree about which side
 * something is on (D34b), in plain words for the user. Pictures follow the reference.
 */
export function heldConflicts(name: string, p: CharacterProfile | undefined, pronoun: "she" | "he" | "they" = "they"): string[] {
  const read = (p as { held?: { ref?: string; v?: number; items?: { side: "left" | "right"; what: string; where: string }[] } } | undefined)?.held;
  if (!read?.items || read.ref !== p?.refs?.front || (read.v ?? 1) < 2) return [];
  const poss = pronoun === "she" ? "her" : pronoun === "he" ? "his" : "their";
  const desc = carriedItems({ ...p, held: undefined } as CharacterProfile);
  return desc.flatMap((d) => {
    const r = read.items!.find((x) => itemGroup(x.what) === itemGroup(d.what));
    if (!r || r.side === d.side) return [];
    return [`${name}: the description says the ${itemNoun(d.what)} is in ${poss} ${d.side} ${d.where}, but the reference picture shows it in ${poss} ${r.side} ${r.where} (on the ${r.side === "left" ? "right" : "left"} of the picture, as ${pronoun === "they" ? "they face" : `${pronoun} faces`} us). Pictures follow the reference; correct the description to match.`];
  });
}
