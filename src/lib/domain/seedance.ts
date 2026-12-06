// The Seedance pack for a clip (D196): every reference numbered, and a prompt that names each one.
// Seedance 2.5 (VidBudget) takes 4 to 30 s (Dec 2026), up to 30 pictures (@Image1…) and 10 voice files (@Audio1…) but no
// first frame, so everything that must stay the same has to arrive as a numbered reference.
//
// Visible failure it fixes: on scenes 7 and 9 the shelves behind Grace changed from scene to scene
// (a framed photo and a certificate on the second shelf in one, not the other), because each
// scene's start frames redrew the wall from words. The background now comes from the room's 360:
// the plan's positions and cameras pick which wall is behind each person, and that wall's one
// venue picture goes with every clip that sees it, with a line that nothing on it moves.
// Characters come from their picture boards, voices from their voice files.

import { behindEach, drinkLine, DRINK, SET_DRESSING, shotSeconds, type ClipPanel } from "./clips";
import { ringSectors, viewSlice, viewsInSlice } from "./panorama";
import type { CastMember, GeometryPlanData } from "./types";

export const SEEDANCE_MIN_SEC = 4;
export const SEEDANCE_MAX_SEC = 30;
export const SEEDANCE_MAX_IMAGES = 30;
export const SEEDANCE_MAX_AUDIO = 10;
/** VidBudget, Seedance 2.5 at 720P (December 2026): 30.4 credits a second, 200 credits = $1. */
export const SEEDANCE_CREDITS_PER_SEC = 30.4;

export interface SeedanceInput {
  panels: ClipPanel[];
  cast: Pick<CastMember, "id" | "name">[];
  /** The plan as the clip starts: everyone where its first panel puts them. */
  plan: GeometryPlanData;
  venueName: string;
  when?: string;
  positionsNote?: string;
  aspect: string;
  /** The venue's 360 pictures, one per wall, by view name. */
  views: { name: string; assetId: string }[];
  /** Each person's picture boards and clothes in this scene. */
  people: Record<string, { front?: string; face?: string; wardrobe?: string }>;
  /** Each person's voice file. */
  voices: Record<string, string>;
  startFrame?: string;
  props: { name: string; detail?: string; assetId?: string }[];
}

export interface SeedancePack {
  images: { n: number; assetId: string; what: string }[];
  audios: { n: number; assetId: string; what: string }[];
  prompt: string;
  seconds: number;
  credits: number;
  /** What the pack needs and hasn't got: a voice file, a wall picture, a picture board. */
  missing: string[];
}

const plainView = (v: string) => v.replace(/^the\s+/i, "");
const first = (n: string) => n.trim().split(/\s+/)[0];

/**
 * The clothes in a few words: the picture board holds the detail. A whole wardrobe description
 * (fabric weights, hem lengths, cufflinks) ran to 150 words a person and buried the clip's own lines.
 */
export function shortWardrobe(w: string): string {
  const head = w.trim().split(/\s+in\s+|\s+with\s+|[,;.]/)[0].trim();
  return head.split(/\s+/).slice(0, 10).join(" ").replace(/^./, (c) => c.toLowerCase());
}

/** Who a panel is on: whoever speaks, else whoever it is about, else the first person seen. */
function onWhom(p: ClipPanel): string | undefined {
  return p.dialogue[0]?.characterId ?? (p.spec as { subjectId?: string }).subjectId ?? p.spec.visibleIds[0];
}

/** The walls a panel's own camera faces, left to right, when it has one (inserts, one-person shots). */
function wallsFaced(plan: GeometryPlanData, p: ClipPanel): string[] {
  const cam = plan.cameras?.find((c) => c.id === p.spec.cameraId);
  const sectors = ringSectors(plan.views ?? []);
  if (!cam || sectors.length < 2) return [];
  return viewsInSlice(sectors, viewSlice(plan, cam)).filter((v) => v.share >= 0.25).map((v) => v.name);
}

/** Each panel's seconds, fitted into Seedance's 4 to 30 s. */
export function seedanceTimes(panels: ClipPanel[]): number[] {
  const times = panels.map((p) => shotSeconds(p));
  while (times.reduce((a, b) => a + b, 0) < SEEDANCE_MIN_SEC) times[times.length - 1]++;
  while (times.reduce((a, b) => a + b, 0) > SEEDANCE_MAX_SEC) { const k = times.indexOf(Math.max(...times)); if (times[k] <= 2) break; times[k]--; }
  return times;
}

export function seedancePack(i: SeedanceInput): SeedancePack {
  const nameOf = (id: string) => i.cast.find((c) => c.id === id)?.name ?? id;
  const inScene = (id: string) => !i.plan.actors?.length || i.plan.actors.some((a) => a.characterId === id);
  const who = [...new Set(i.panels.flatMap((p) => [...p.spec.visibleIds, ...p.dialogue.map((d) => d.characterId)]))].filter((id) => i.cast.some((c) => c.id === id) && inScene(id));
  const missing: string[] = [];
  const images: SeedancePack["images"] = [];
  const add = (assetId: string | undefined, what: string): number | undefined => {
    if (!assetId) return undefined;
    const had = images.find((x) => x.assetId === assetId);
    if (had) return had.n;
    if (images.length >= SEEDANCE_MAX_IMAGES) return undefined;
    images.push({ n: images.length + 1, assetId, what });
    return images.length;
  };
  const img = (n: number | undefined) => (n ? `@Image${n}` : "");

  // 1. The start frame: Seedance has no first frame, so it goes in as picture 1 and the prompt opens on it.
  const start = add(i.startFrame, "Start frame: the clip opens on this");

  // 2. The walls, from the 360: behind each person (the camera on the others' side looking at them),
  //    and for a panel on one person or a thing, the walls its own camera faces.
  const behind = behindEach(i.plan, who);
  const facedBy = new Map<string, string[]>();
  for (const p of i.panels) if (!Object.keys(behind).length || who.length < 2) { const w = wallsFaced(i.plan, p); if (w.length) facedBy.set(String(p.order), w); }
  const walls = [...new Set([...Object.values(behind), ...[...facedBy.values()].flat()])];
  const wallN: Record<string, number | undefined> = {};
  for (const w of walls) {
    const v = i.views.find((x) => x.name === w);
    if (!v) missing.push(`a 360 picture of the ${plainView(w)}`);
    wallN[w] = add(v?.assetId, `The room's ${plainView(w)} (360 view)`);
  }

  // 3. The people: whole look, then face.
  const looks: string[] = [];
  for (const id of who) {
    const p = i.people[id] ?? {};
    const a = add(p.front, `${nameOf(id)}: picture board`);
    const b = add(p.face, `${nameOf(id)}: face`);
    if (!a && !b) { missing.push(`${nameOf(id)}'s picture board`); continue; }
    looks.push(`${first(nameOf(id))} is the person in ${img(a ?? b)}${a && b ? `, with the face in ${img(b)}` : ""}${p.wardrobe?.trim() ? `, in ${shortWardrobe(p.wardrobe)}` : ""}.`);
  }

  // 4. Props with a picture.
  const propN = i.props.map((x) => ({ ...x, n: add(x.assetId, `Prop: ${x.name}`) }));
  for (const x of i.props) if (!x.assetId) missing.push(`a picture of the ${x.name}`);

  // Voices: each speaker's own file.
  const speakers = [...new Set(i.panels.flatMap((p) => p.dialogue.map((d) => d.characterId)))];
  const audios: SeedancePack["audios"] = [];
  for (const id of speakers) {
    const v = i.voices[id];
    if (!v) { missing.push(`${nameOf(id)}'s voice file`); continue; }
    if (audios.length < SEEDANCE_MAX_AUDIO) audios.push({ n: audios.length + 1, assetId: v, what: `${nameOf(id)}'s voice` });
  }
  const aud = (id: string) => { const k = speakers.filter((s) => i.voices[s]).indexOf(id); return k >= 0 && k < audios.length ? `@Audio${k + 1}` : ""; };

  const times = seedanceTimes(i.panels);
  const seconds = times.reduce((a, b) => a + b, 0);
  const L: string[] = [];
  L.push(`${i.venueName}${i.when ? `, ${i.when.trim().replace(/\.$/, "")}` : ""}. Realistic, cinematic. ${i.aspect === "9:16" ? "Vertical 9:16 portrait" : `${i.aspect}`} framing throughout.`);
  if (start) L.push(`${img(start)} is the first frame of this clip: it opens exactly on it, with the same place, light, people, clothes, positions and props. Where ${img(start)} and anything else here differ, ${img(start)} is right.`);
  if (looks.length) L.push(looks.join(" "));
  if (i.positionsNote?.trim()) L.push(`Where everyone is: ${i.positionsNote.trim().replace(/\.$/, "")}.`);

  // The backgrounds, fixed from the 360.
  const wallRef = (w: string) => `the ${plainView(w)}${wallN[w] ? `, exactly as in ${img(wallN[w])}` : ""}`;
  const fixed = Object.entries(behind).map(([id, w]) => `behind ${first(nameOf(id))}, ${wallRef(w)}`);
  if (fixed.length) L.push(`What is behind each person, from every camera angle: ${fixed.join("; ")}. A cut to another angle never puts a different wall, a window or a plain wall behind them.`);
  for (const [order, w] of facedBy) {
    const k = i.panels.findIndex((p) => String(p.order) === order);
    if (k >= 0) L.push(`In the ${i.panels.length > 1 ? `shot at ${times.slice(0, k).reduce((a, b) => a + b, 0)} s` : "shot"}, the camera faces ${w.map(wallRef).join(", then ")}${w.length > 1 ? " (left to right)" : ""}, and nothing from the other side of the room.`);
  }
  if (walls.some((w) => wallN[w])) L.push(`Every wall, shelf and object in those room pictures stays exactly as it is there, in every shot: the same things on the same shelves in the same places, nothing added, moved, swapped or removed.`);

  // What happens, in order.
  L.push("What happens, in order:");
  let t = 0;
  i.panels.forEach((p, k) => {
    const on = onWhom(p);
    const wall = on ? behind[on] : undefined;
    const lines = p.dialogue.map((d) => `${first(nameOf(d.characterId))} says${p.emotion ? `, ${p.emotion.trim().replace(/\.$/, "")}` : ""}${d.delivery?.trim() ? ` (${d.delivery.trim().replace(/\.$/, "")})` : ""}, naturally, accurate lip-sync: "${d.text.trim()}"`).join(" Then ");
    L.push(`${t}–${t + times[k]} s${on ? ` (on ${first(nameOf(on))}${wall ? `, the ${plainView(wall)} behind` : ""})` : ""}: ${p.description.trim().replace(/\.$/, "")}.${lines ? ` ${lines}` : " No one speaks."}`);
    t += times[k];
  });

  // Voices.
  const lineCount = i.panels.reduce((n, p) => n + p.dialogue.length, 0);
  const voiceWords = speakers.map((id) => aud(id) ? `${first(nameOf(id))} speaks only in the voice of ${aud(id)}` : "").filter(Boolean);
  L.push([
    voiceWords.length ? `Voices: ${voiceWords.join("; ")}.` : "",
    lineCount ? `${lineCount > 1 ? `These are the only ${lineCount} lines, each said once, word for word, in this order` : "This is the only line, said once, word for word"}. Only the speaker talks; the others listen with mouths closed. Nobody else speaks.` : "Nobody speaks.",
  ].filter(Boolean).join(" "));

  // Props, drinks and the set dressing rules.
  const withPic = propN.filter((x) => x.n);
  if (withPic.length) L.push(`Props: ${withPic.map((x) => `the ${x.name} as in ${img(x.n)}`).join("; ")}. Each stays where it is unless someone moves it, then stays where they leave it.`);
  const drinks = i.props.map((x) => x.name).filter((n) => DRINK.test(n));
  L.push(drinks.length ? drinkLine(drinks, seconds) : "Nobody drinks; no cups or glasses appear that aren't already there.");
  L.push(SET_DRESSING);
  L.push("Sound: the voices, clear, over a quiet room murmur at the same level throughout; no music at all. No text, no logos.");

  return { images, audios, prompt: L.join("\n"), seconds, credits: Math.round(seconds * SEEDANCE_CREDITS_PER_SEC), missing };
}
