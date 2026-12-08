// Core domain types. Pure TypeScript — no database or framework imports,
// so the rules engine can be tested in isolation (Build Spec v1.4, Stages 2, 5–8).

export type Pronoun = "she" | "he" | "they";

export interface CastMember {
  id: string;
  name: string;
  pronoun: Pronoun;
  /** Approved voice/character description, injected word for word (Stage 2 voice lock). */
  voiceLock: string;
  /** Short visual identity line used in the references line. */
  referenceLabel?: string;
}

export interface Point {
  x: number; // metres, scene-local: +x to the right when facing the far end
  y: number; // metres, +y towards the far end of the venue
}

export type CameraPreset =
  | "wide"
  | "main-ots"
  | "reverse-ots"
  | "single-cu"
  | "two-shot"
  | "insert";

export interface PlanActor {
  characterId: string;
  position: Point;
  /**
   * Other places this person stands in some panels (D19b), e.g. where they arrive from.
   * A shot picks one with ShotSpec.at; otherwise the person is at `position`.
   */
  marks?: { id: string; label: string; position: Point }[];
  /** Which way they face in this panel, in plan degrees (0 = +x, 90 = +y) (D35); set per shot. */
  facingDeg?: number;
  /** Where they walk to during this panel (D35); set per shot. */
  to?: Point;
  /** Standing, sitting, lying… in this panel (D37); set per shot. Standing if not said. */
  pose?: Pose;
  /** What they sit or lie on, in words ("the bed") (D37). */
  poseOn?: string;
  /** What they are doing in this panel (D80): riding, swimming, on the phone…; set per shot. */
  doing?: Doing;
}

/**
 * What someone is doing (D80), from a fixed list, so the stand-in, the request and the check
 * mean the same whatever the story: the panel writer picks from these words.
 */
export const ACTIONS = ["stand", "walk", "run", "sit", "lie", "kneel", "crouch", "ride", "drive", "swim", "dive", "jump", "fall", "climb", "dance", "fight", "throw", "kick", "catch", "phone", "read", "write", "type", "eat", "drink", "cook", "play"] as const;
export type ActionKind = (typeof ACTIONS)[number];

/** An action and what it's on or with ("ride", "skateboard"). */
export interface Doing { action: ActionKind; with?: string }

/** Kinds of area (D80): parts of the ground the story happens on or in that aren't flat floor. */
export const AREA_KINDS = ["raised", "lowered", "slope", "water", "steps", "marked", "barrier"] as const;
export type AreaKind = (typeof AREA_KINDS)[number];

/** How someone's body is (D37): it carries on from panel to panel until the words change it. */
export type Pose = "standing" | "sitting" | "lying" | "kneeling" | "crouching";

/** Someone's posture in one panel (D37). */
export interface PoseEntry {
  pose: Pose;
  /** What they sit or lie on, in words. */
  on?: string;
  /** "you" set it, "app" read it in this panel's words, "carried" kept from before. */
  by: "you" | "app" | "carried";
  /** The words it came from. */
  why?: string;
  /** Their posture in the panel before, when this panel changes it ("sits up" from lying). */
  from?: Pose;
  /** Walking in this panel, then ending like this ("walks to the sofa and sits down"). */
  end?: Pose;
}

/**
 * Where someone (or a prop) is in one panel (D35), set with the floor plan's panel stepper:
 * their spot, where they walk to during the panel (if they move), and which way they face.
 * People are keyed by character id, props by "prop:" and the prop's id. "you" is set on this
 * panel; "carried" follows on from an earlier panel until it is moved again.
 */
export interface PanelBlock {
  at: Point;
  to?: Point;
  facingDeg?: number;
  /** "you" set it on this panel; "app" worked it out from the panel's words (D36); "carried" follows on. */
  by: "you" | "app" | "carried";
  /** Set on this panel only: later panels go back to where they were before. */
  only?: boolean;
  /** A prop taken away, or a person who has left, from this panel on (or for this panel only). */
  gone?: boolean;
  /** A prop someone has in their hands (D36): the character's id. It goes where they go. */
  with?: string;
  /** What the app read in the panel's words to set it (D36), for the floor plan to show. */
  why?: string;
  /** A posture you set for someone on this panel (D37), keyed "pose:" and their id. */
  pose?: Pose;
  /** In the floor plan editor's unsaved "@camera" edit only (D44): the camera the app chose for this panel. */
  camera?: Partial<PlanCamera>;
}

export interface PlanCamera {
  id: string;
  name: string;
  preset: CameraPreset;
  position: Point;
  lookAt: Point;
  /** Horizontal field of view in degrees; defaults by preset. */
  fovDeg?: number;
  /** If the camera intentionally crosses the line, the reason (override). */
  overrideReason?: string;
  /** Lens height above the floor in metres (D25); eye level, 1.6 m, when absent. */
  heightM?: number;
  /** Tilt in degrees (D25): negative looks down, positive looks up; level when absent. */
  tiltDeg?: number;
  /** Dutch angle (D27): the frame rolled this many degrees, clockwise positive; straight when absent. */
  rollDeg?: number;
  /** Point of view (D27): this camera is this character's eyes; they are not in the picture. */
  povId?: string;
  /** Shot size named for this camera (D27), e.g. "cu" or "cowboy"; sets the lens to frame it. */
  size?: import("./shotLanguage").ShotSize;
}

export interface PlanView {
  name: string; // e.g. "screen wall"
  directionDeg: number; // look direction that sees this view (0 = +x, 90 = +y)
}

export interface PlanFurniture {
  id: string;
  name: string; // e.g. "cocktail table"
  position: Point;
  radiusM: number;
  /** Height in metres (D19): drawn at this height in every camera view. */
  heightM?: number;
  /** Size, height and colour in words, kept identical in every picture and clip. */
  detail?: string;
  /** A reference picture of the prop (D19c): sent with every panel picture it appears in. */
  imageAssetId?: string;
  /**
   * A key prop's approved pictures from each side (D199), dressed with everything on it: each with
   * the direction the camera looks when it sees that side (0 = +x, 90 = +y). Every start frame and
   * clip uses the side its camera sees, so a desk and what is on it never move between shots.
   */
  sides?: { lookDeg: number; imageAssetId: string; approved?: boolean }[];
  /** In a panel's plan only (D36): the character holding it. */
  heldBy?: string;
  /** In a panel's plan only (D62): the table a drink, glass or the like stands on. */
  onId?: string;
}

/**
 * A raised or lowered area of the floor (D29): a stage, a balcony, the top of some stairs, a pit,
 * or the drop beyond a cliff edge. Anyone or anything standing in it is at its height.
 * x, y is the corner nearest the room's origin; w along x, d along y.
 */
export interface PlanLevel {
  id: string;
  name: string;
  /** Height of its floor above the room's floor in metres; negative is below (a pit, a drop). */
  heightM: number;
  x: number; y: number; w: number; d: number;
  /** How its edge looks: a railing (balcony), steps, or a sheer drop (cliff, roof edge). */
  edge?: "railing" | "steps" | "drop" | "plain";
  /** An area from the scene's setting (D80): what kind, from a fixed list. Older levels have none. */
  kind?: AreaKind;
  /** Round (a bowl, a round pool, a ring of stones): the ellipse inside its box. */
  round?: boolean;
  /** A slope (D80): `heightM` is its top; it falls `dropM` metres across the box towards `fallDeg`. */
  dropM?: number;
  fallDeg?: number;
  /** Water (D80): its depth above the area's floor; the surface is at `heightM + waterM`. */
  waterM?: number;
  /** The setting's own words for it: size, surface, colour. */
  detail?: string;
}

export interface GeometryPlanData {
  /** Room extent in metres (scene-local). */
  bounds?: { minX: number; maxX: number; minY: number; maxY: number };
  /** Raised and lowered areas (D29); everywhere else is the room's floor, height 0. */
  levels?: PlanLevel[];
  furniture?: PlanFurniture[];
  /** Which version of the app's layout rules made this plan (D19c); older plans can be updated. */
  rules?: number;
  actors: PlanActor[];
  cameras: PlanCamera[];
  views: PlanView[];
  /** Two character ids defining the 180° line of action. */
  lineOfAction?: [string, string];
  /** Camera id that sets the reference side of the line (normally the main camera). */
  referenceCameraId?: string;
  /**
   * The video's shape (D19). Lens angles are for the frame's long side, so a portrait (9:16)
   * frame sees a narrower width. Missing means landscape (older plans).
   */
  aspect?: "9:16" | "16:9";
}

export type DistancePreset = "conversational" | "social-group" | "across-room";
export type Intensity = "subtle" | "natural" | "big";
export type AudioMode = "native-on" | "off";

export interface ShotSpec {
  code: string;
  venueName: string;
  /** Story moment in plain words. Must not quote earlier dialogue. */
  sceneContext: string;
  presentIds: string[];
  visibleIds: string[];
  excludedIds: string[];
  /** Main subject of the shot (who the camera is about). Defaults to the speaker. */
  subjectId?: string;
  speakerId?: string;
  /** Exact approved dialogue for the speaker (locked field). */
  dialogue?: string;
  /** Dialogue entered for other characters — normally empty; any entry is flagged. */
  otherDialogue?: Record<string, string>;
  actions: string;
  /** The shot for this panel in film words (D28), e.g. "medium close-up, low angle, slow push-in". */
  shot?: string;
  /** Who chose it: the app's suggestion, or the user (kept when the app suggests again). */
  shotBy?: "app" | "you";
  emotion?: string;
  intensity?: Intensity;
  cameraId?: string;
  distance?: DistancePreset;
  durationSec: number;
  audioMode: AudioMode;
  startFrameAssetCode?: string;
  /** Any audio/voice reference files attached (should be none — v1.3 rule). */
  audioReferenceCodes?: string[];
  additionalInstructions?: string;
  /** From the scene setting (D18c): where the characters are, e.g. "around a tall cocktail table". */
  spot?: string;
  /** Background people, e.g. "about 30 guests mingling"; empty means no one else. */
  crowd?: string;
  /** Per-shot marks (D19b): character id → mark id, e.g. { jade: "arriving" }. */
  at?: Record<string, string>;
  /**
   * Where someone starts when the panel moves them (D20): mark id, or "place" for their own
   * spot. The picture shows where they end (`at`, or their place); the clip moves them across.
   */
  from?: Record<string, string>;
  /** Positions set for this panel on the storyboard (D35), character id → spot. */
  blocking?: Record<string, PanelBlock>;
  /** Everyone's posture in this panel (D37), worked out by the app from the words, carried on, or set by you. */
  posture?: Record<string, PoseEntry>;
  /** Where each person is in this panel, in the panel writer's words (D80): "in the skate bowl". */
  where?: Record<string, string>;
  /** What each person is doing in this panel (D80), from the fixed list. */
  doing?: Record<string, Doing>;
  /** Key props of the scene (D19), identical in every picture and clip. */
  props?: { name: string; detail: string; imageAssetId?: string }[];
}

export type Severity = "error" | "warning" | "info";

export interface Finding {
  code: string;
  severity: Severity;
  message: string;
  /** Plain-English fix suggestion. */
  fix?: string;
  field?: string;
}

export const FAILURE_CATEGORIES = [
  "wrong-speaker",
  "wrong-voice",
  "extra-dialogue",
  "unwanted-vocalisation",
  "missing-audio",
  "wrong-camera-angle",
  "extra-actor",
  "identity-drift",
  "wrong-venue",
  "failed-action",
  "lip-sync-mismatch",
  "duplicate-person",
  "wrong-distance-blocking",
  "wrong-background",
] as const;
export type FailureCategory = (typeof FAILURE_CATEGORIES)[number];

export interface ProviderPreset {
  id: string;
  label: string;
  maxPromptChars: number;
  minDurationSec: number;
  maxDurationSec: number;
  resolution: string;
}

/** Editable project preset — not a claim about every Kling model. */
export const KLING_OMNI_PRESET: ProviderPreset = {
  id: "kling-3.0-omni",
  label: "Kling 3.0 Omni (web app)",
  maxPromptChars: 2500,
  minDurationSec: 3,
  maxDurationSec: 15,
  resolution: "720p",
};
