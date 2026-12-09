# Decisions log

Decisions made since Build Spec v1.4 was approved. Each one is folded into the next spec version.

| Date | # | Decision | By |
|---|---|---|---|
| 8 Nov 2026 | D1 | Build Spec v1.4 approved as the build baseline | Paul |
| 8 Nov 2026 | D2 | Builder: Claude Code, in a private Mind First GitHub repository | Paul |
| 8 Nov 2026 | D11 | **Animatic-to-rough-cut moves from "Later" into Phase 2** | Paul |
| 8 Nov 2026 | D12 | Database layer: **Drizzle ORM + better-sqlite3** instead of Prisma (still SQLite, still portable to PostgreSQL) | Claude (build), for Paul's review |
| 8 Nov 2026 | D13 | Database driver: **sql.js** (pure JavaScript and WebAssembly SQLite) instead of better-sqlite3, so it installs on any PC and any Node version with no C++ build tools | Claude (build), for Paul's review |
| 9 Nov 2026 | D14 | **The app directs:** once the storyboard, characters and setting are approved, the app proposes camera angles from established film grammar, suggests multi-shot clips where safe, and the user fine-tunes on the floor plan with impact warnings | Paul |

## D11: Animatic-to-rough-cut in Phase 2

When a Kling take is approved, it replaces its storyboard panel in the animatic timeline. The storyboard reel gradually becomes the finished episode, keeping the original timing and structure. Within the app, the workflow then runs continuously from story idea to final edit.

Requirements:

- **Slot replacement.** An approved take fills the picture slot of its linked panel through the panel ID and shot ID link (Stage 4A.3).
- **Length mismatch.** By default the take is trimmed, or its last frame held, so the episode timing stays locked. The user can choose to ripple the later clips instead. A take is never stretched or slowed without the user knowing.
- **Audio.** The slot switches from preview audio to the take's Kling native audio. Panels that have no approved take keep their placeholder or browser voice, so the reel always plays from start to end.
- **Versions.** The storyboard-only animatic is kept. A toggle switches between "Storyboard" and "Current cut". Each swap creates a new animatic version.
- **Progress.** The view shows, for example, "12 of 15 shots approved", with unapproved slots marked.
- **Export.** The MP4 export of the current cut uses the same ffmpeg pipeline as the animatic. The "ANIMATIC: NOT FINAL" watermark appears only while placeholder slots remain.

Acceptance tests (to be added to spec §6):

- **AT-21:** Approve a take for C4a. The C4a panel in the Scene 1 animatic is replaced by the take with its native audio. The total scene runtime does not change (trim/hold mode).
- **AT-22:** Switch to ripple mode with a take that is 0.4 s longer than its panel. Every later clip shifts by 0.4 s, and the scene runtime grows by 0.4 s.
- **AT-23:** Toggle between "Storyboard" and "Current cut". Both play correctly, and the storyboard-only version is unchanged.

Phase 2 exit evidence: each Paid On Time episode from 2 to 4 is shown progressing from a storyboard reel to the finished cut in the same timeline. This is also captured as marketing material.

## D12: Drizzle instead of Prisma

Prisma has to download engine binaries from binaries.prisma.sh. The cloud build environment blocks that site, so no Prisma code could be run or tested there. Drizzle is pure TypeScript and uses better-sqlite3, which installs from npm, so every database path now runs under the automated tests.

The intent of spec §2 is unchanged: structured SQLite persistence that can migrate to PostgreSQL (`drizzle-orm/pg-core`). Migrations are in `drizzle/` and are applied automatically on start. The domain layer has no dependency on the database library.

## D13: sql.js instead of better-sqlite3

On Paul's Windows PC (Node 26), better-sqlite3 tried to compile from source and failed because the Visual Studio C++ build tools are not installed. Most creators will not have those tools either.

sql.js is SQLite compiled to WebAssembly, so it needs no native code. The database is held in memory and written to `data/studio.db` after every change, using an atomic temp-file-and-rename. One database instance is shared per server process. This suits the single-user local app for Phases 1–2. Hosted multi-user use moves to PostgreSQL, which is the same route as before.

Test added: data survives closing and reopening the database file.

## D14: The app is the director

Paul's direction (9 Nov 2026):
1. When the storyboard, characters and setting are approved, the app chooses the camera angles for each shot. It uses proven film grammar: see `docs/CINEMA_RULES.md` for the rules and their sources (Arijon, Katz, Mascelli, Murch, Brown).
2. Where appropriate, it groups shots into Kling multi-shot clips: one speaker plus silent cutaways, or silent coverage, within 15 s and 6 cuts.
3. The user can adjust anything. The floor plan then shows the impact on every shot: screen side, shoulder, background, hidden faces, 180° line, and shots with approved takes that would need a re-shoot.
4. The rules library and the viewfinder comparisons are also sales and marketing material ("directed by a century of film grammar").

Implemented in `src/lib/domain/director.ts`, `impact.ts` and `geometry.ts` (occlusion), the Design shots page, and the floor plan's Impact panel.

## D15: Images come from GPT. Manual upload now, a direct link later

Paul's direction (9 Nov 2026): build the real Character, Venue and Storyboard steps now. For now he makes the images in ChatGPT and uploads them by hand. Later, an API or MCP link to GPT will automate it.

1. **The app writes every image prompt.** Prompts are built from approved data only, so the same inputs always give the same text (`src/lib/domain/imagePrompts.ts`):
   - character references: front, back and face;
   - venue views: one per named view, with no people;
   - storyboard panels: built from the approved characters, the venue, and the shot's camera framing on the floor plan, plus the genre's look.
   Each prompt lists the reference images to attach in ChatGPT.
2. **Manual route (now).** Copy GPT prompt, make the image in ChatGPT, upload. Character images narrower than 1:2 are rejected before upload, a lesson from testing.
3. **Automated route (later).** `src/lib/providers/images.ts` defines the `ImageProvider` interface. Setting `OPENAI_API_KEY`, and optionally `OPENAI_IMAGE_MODEL` (default `gpt-image-1`), turns on a "Generate with GPT" button beside every upload. An MCP connector can implement the same interface. With no provider configured, the app never claims an image was generated.
   - The OpenAI route has not been run against a live key yet. Test it with a real key before relying on it.
4. **Approval rules.**
   - Approved character versions are never edited. Any change, including a new reference image, creates a draft, and prompts keep using the approved version until the draft is approved.
   - Any venue change returns the venue to draft.
   - A storyboard dialogue change updates the shot's locked line, speaker and duration, and flags that panel in the animatic for a re-check.

## D16: Start from a picture or a one-line idea

Paul's direction (9 Nov 2026): writing detailed character and venue descriptions is a skill most creators don't have. The user should be able to give a picture, and the app turns it into a likeness (not an exact copy) that fills in the fields. The same applies to venues.

1. **Two ways in, for characters and venues:**
   - **From a picture:** a photo, sketch, mood board or AI image.
   - **From an idea:** one sentence.
   Both produce the same fields.
2. **The app writes a describe prompt** (`src/lib/domain/describe.ts`). It asks for a fixed labelled reply, which the app parses into the fields:
   - **Characters:** age, build, face, hair, skin, eyes, grooming, outfit, accessories, colour palette, identity anchors, mannerisms and a suggested voice.
   - **Venues:** setting, place, layout, materials, light, signature features and four named views with directions.
   The parser tolerates markdown, bullets and wrapped lines.
3. **Identity anchors** are the 3–5 features that must match in every image. They are a new character field and are written into every reference and panel prompt.
4. **Built-in rules:**
   - It is a likeness inspired by the picture, never a copy of a real person's face.
   - No names, brands, logos or known characters. ChatGPT flags known people or characters (`KNOWN: yes`), and the app warns the user.
   - Before using a picture, the user must say who is in it: "Inspiration only" (an invented character) or "A real person who has agreed". A real person needs a consent record, and approval is blocked without one.
5. **Manual route now:** copy the prompt into ChatGPT with the picture, paste the reply, and the fields fill in for checking.
   - **Automated route:** with `OPENAI_API_KEY` set, a "Describe with GPT" button calls `/api/describe` (`OPENAI_TEXT_MODEL`, default `gpt-4o`). This has not yet been tested with a live key.
6. **Proof test** (planned): rebuild the four Paid On Time characters from one image each, and from one sentence each. Make the three views in fresh chats and compare consistency against the hand-written descriptions.

### D16a: One prompt, one reference sheet (9 Nov 2026)

Paul's feedback: going picture → ChatGPT → app → ChatGPT was a step too many. Now the describe prompt also asks ChatGPT for **one reference-sheet image**: three panels for a character (front, back and face), or a 2×2 grid of the four views for a venue. The user pastes the text reply and uploads the sheet once, and the app cuts it into separate images.

- **ChatGPT doesn't draw equal panels.** On Paul's first real sheet the front, back and face panels took about 32%, 26% and 42% of the width. The app finds the joins by looking for edges that run the whole height of the image: it found 666 and 1193 px of 2048, against joins at about 665 and 1190 by eye (`src/lib/domain/sheet.ts`, tested on that sheet). The user can drag the cut lines before cutting.
- **Narrow pieces are padded, never cropped,** to the 1:2 minimum, using the sheet's own background.
- **The first sheet cropped the head off the front view,** and the face looked away from the camera. The prompt now requires a clear gap above the head and below the shoes, and eyes to camera.
- **If ChatGPT writes only the description,** a short "sheet request" can be copied and sent in the same chat.

### D16b: Asking for changes, personality, and a tidier page (9 Nov 2026)

Paul's feedback, all built:
- **Ask for a change, two ways.**
  - **For the whole character or venue:** "Change it" asks "Is there anything you want to change?" Yes opens guided boxes. For characters: how they look, what they're wearing, personality or mannerisms, anything else. For venues: the place itself, light and time of day, anything else. The answers become one change prompt. That prompt carries the saved description, says to change only this, and asks for the full labelled reply plus a new sheet. Paste the reply, fill in the fields and cut the sheet as before. The user attaches the current image so everything else stays the same.
  - **For a single image (a reference view, venue view or storyboard panel):** "Not right? Ask for a change" makes an edit prompt for that image. The current image is attached, only the change is made, and the original brief is repeated. Uploading the result replaces the image; the old one is kept as an earlier version.
- **Personality.** A picture can't show personality, so "From a picture" and "From an idea" have a Personality and mannerisms box. It drives the mannerisms, the suggested voice and the resting expression.
- **Tidier character page.** The front, back and face boxes stay hidden until the sheet is cut, or until "Or upload them one at a time" is chosen.
- **Buttons show their state.** Every action button shows when it is working and a ✓ when done, and stays done until something changes. Approved items show a ✓ badge.

### D16c: One Create button, a clean page (9 Nov 2026)

Paul's direction: the flow is **picture or idea → copy the prompt → in ChatGPT, paste it with the picture → paste the description and upload the 3-image board → Create**.
- **One Create button.** It fills in and saves the fields as a draft, cuts the board and attaches the images. The separate "Fill in the fields" and "Cut" buttons are gone. Venues work the same way: Create saves the description and the four views, then attaches the four board panels in order.
- **Nothing shows until there's something to show.** A new character or venue shows only its name and the open start panel. The description fields stay hidden (with an "Or fill in the details by hand" link), and the right-hand side is empty until Create has made the images.
- **Simple image boxes.** Each box has the image and "Need to change something?" only. Inside it, the user describes the change, copies the change prompt, attaches the current image and uploads the new one. The "Reference images…" text is gone.
- **The panel stays open after Create** to show the result, and offers "Change it" for further changes.

### D16d: Character creation, step by step (9 Nov 2026)

Paul's direction: too much on the screen. The Characters page is now **Character creation**:
- **One character at a time.** A row of names switches between characters, and **+ Add character** sits underneath.
- **A new character is built in three steps** (`CharacterWizard`):
  1. **Name, pronoun and role, and where the look comes from.** The options are an inspiration picture (an invented character with a similar look), a real person who has agreed, or no picture (describe an idea). A real person requires an **uploaded consent form** (PDF or image) before the picture can be uploaded, and the consent record is saved with the character. Then: Upload picture, "✓ Picture uploaded successfully", Next.
  2. **Personality and mannerisms,** then Next.
  3. **Copy [name]'s description** (the button shows "Copied"), with the message: "Go over to ChatGPT, paste the copied description and upload the picture you used". Then paste the reply, upload the image board and click **Create**.
- **After Create,** the page shows the full details on the left and front, back and face on the right. Later edits go through "Need to change this character?".

### D16e: Changing a character changes all three views and the description (9 Nov 2026)

Paul's test: he deliberately used a picture of someone dressed wrongly for a bartender role, then asked for a change to the outfit through the link under one image. ChatGPT made a good edit, but of that one image only. The other two views, and the saved description that every storyboard and Kling prompt uses, still showed the old outfit.
- **"Need to change something?" now sits directly under the three images** and changes the character. It produces an updated labelled description plus a new three-view board, and **Create** replaces the description and all three images together.
- **The per-image link is now a small "Fix just this image"**, for one-off problems with a single picture, such as a cropped head.

### D16f: Venues match characters, and change requests attach the current board (9 Nov 2026)

- **Venue creation page** (`/projects/[id]/venues`). It shows one venue at a time with a name switcher, and **+ Add venue** underneath. The old per-venue links redirect to it. A new venue is built in three steps (`VenueWizard`):
  1. Name, plus a picture of the place or an idea. Upload, then "✓ Picture uploaded successfully".
  2. **Describe the atmosphere:** indoors or outdoors, plus light, time of day and mood. This goes into the prompt.
  3. **Copy [venue]'s description**, then paste the reply, upload the 4-view board and click **Create**. The board labels use the view names from the reply.
  
  After Create, the details are on the left. The four views are on the right with no per-image links, and "Need to change something?" sits underneath them.
- **Change requests attach the current board.** Paul's second test of the bartender change still returned a single picture. The prompt had told him to attach the single front image, and ChatGPT copied that layout. Now the app builds the current board in the browser (front, back and face for a character; the 2×2 grid for a venue), offered as **Download current image board**. The prompt says to reply with "ONE new image board in exactly the same layout", and the board request says it "must be a three-panel board, not a single picture". If ChatGPT still returns one picture, **Copy board request** in the same chat asks again.

### D16g: Changes run as their own simple flow (9 Nov 2026)

Paul's direction: break the change flow down the same way as creation.
1. Click **Need to change something?** under the images, then **Yes**, fill in only what should change, and click **Submit changes**. The button shows "✓ Submitted".
2. **The page clears.** The fields and old images are hidden, as if starting again, and it shows "Your changes" plus the same final step as a new character or venue: **Copy [name]'s updated description**, an instruction to paste it into ChatGPT with the current image board (downloadable there), then paste the reply, upload the board and click **Create**. There's also a **Cancel changes** link.
3. **After Create,** the details and the new images return. The old images are kept as an earlier version.

New characters, new venues and changes now share one final-step component (`CreateStep`). The old combined panel (`StartFromPanel`) has been removed.

The one-click "Describe with GPT" button lived in that panel, so it is no longer on screen. The `/api/describe` connection point is unchanged and will be wired into the shared step when the GPT link is switched on.

### D16h: Changes that don't affect the look skip the image step (9 Nov 2026)

Paul's direction: if nothing changes what the person looks like, it should update differently.
- **Only "Personality or mannerisms?" answered:** **Submit changes** saves the new mannerisms straight away as a draft version. There's no ChatGPT step and no new board, the images stay, and the page doesn't clear. The message tells the user to check the voice lock still fits, then approve.
- **Anything about looks or clothes answered** (how they look, what they're wearing, anything else): the full change flow (D16g). Any personality change in the same request goes into that prompt too.
- **Venue questions are all about the look,** so venue changes always use the full flow.

## D17: Direct GPT link, one click from picture to finished character or venue (9 Nov 2026)

Paul's direction: when the user clicks Create, the app should talk to GPT itself. It sends the prompt and picture, gets back the description and the image board, and updates everything.

- **Create with GPT** (and **Recreate with GPT** for changes) appears in the shared final step when `OPENAI_API_KEY` is set. The manual ChatGPT route stays underneath as "Or do it by hand in ChatGPT", and is the only route when no key is set.
- **One click does three things** (`/api/gpt/create`):
  1. The text model writes the labelled description. It gets the description-only half of the prompt, everything before "Step 2", plus the picture where there is one.
  2. The image model draws the one-image board from that description (`characterBoardPrompt` / `venueBoardPrompt`), at 1536×1024.
  3. The board is stored, and the browser cuts and saves it exactly as for a manual upload: the same code, the same checks.
- **Which pictures go where** (likeness rules from D16):
  - **Inspiration picture:** sent to the text model only, to be described. The image model draws from the description, so a stranger's face is not copied.
  - **Real person with an uploaded consent form:** the photo is also sent to the image model, for the likeness.
  - **Place picture:** described, and used as the image reference.
  - **Changes:** the current views (front, back and face, or the four venue views) go as references, so it stays the same person or place.
- **If the board fails** (for example, the safety system refuses), GPT's description is kept in the reply box and the error is shown. The user can finish by hand with "Copy board request".
- **Settings** (`.env.local`):
  - `OPENAI_API_KEY` (required)
  - `OPENAI_IMAGE_MODEL`, default `gpt-image-2`
  - `OPENAI_IMAGE_QUALITY`, default `medium`
  - `OPENAI_TEXT_MODEL`, default `gpt-5-mini`
  - `OPENAI_BASE_URL`, used for tests
  
  The key is used only on the server and is never sent to the browser.
- **Cost.** OpenAI's guide, checked 9 Nov 2026, gives GPT Image 2 at 1536×1024 as about $0.005 (low), $0.041 (medium) and $0.165 (high) per image. A character or change is therefore one image plus one short text call: roughly 4–5p at medium quality. API use is billed separately from any ChatGPT subscription, and OpenAI may require organisation verification before GPT Image models can be used.
- **Testing.** Every check passed against a stand-in server that answers like the OpenAI API and logs each call (models, sizes, reference counts, and which pictures were sent where). **Not yet run against the real OpenAI API**: the first real run will confirm the model names and how OpenAI's policies treat real-person photos.

### D17a: Clean landing pages, and Create saves in one step (9 Nov 2026)

- **Characters and Venues open clean.** They show the breadcrumb, the row of names and **+ Add character** / **+ Add venue**, and nothing else. Choosing a name opens it, and the breadcrumb extends to "… / Characters / Jade". "Characters" in the breadcrumb returns to the clean page.
- **Bug fixed: a half-made character could be approved.** Create used to save the description first and then attach the images one by one. Saving made the page redraw and show Approve while the images were still attaching. Approving in that gap gave v2 approved, then a stray v3 draft from the late images. Now the board and the views are uploaded first, and the description and images are saved together in one step (`saveCharacterAction(..., refs)`, and `saveVenueAction` with `imageAssetId` on each view). This applies to new characters and venues and to both change flows.
- **Bug fixed: stale page after Create.** The builder asked for two reloads, and the older one could land last. It now does one (`goTo` in `src/lib/nav.ts`).

## D17b — Pictures to illustrate a change; replies cut at any drawing code (2026-11-09)

**Decision:** Each "looks" question in *Need to change something?* (character: how they look, what they wear, anything else; place: the place, light, anything else) takes an optional picture ("a jacket like this"). Personality has no picture. Pictures are stored as `change-reference` assets and listed in the change prompt after the current board: "use each reference picture only for what it illustrates; do not copy the face, body or identity of anyone in it" (places: leave out people, signs and text). By hand, the final step shows the pictures and offers them as downloads to attach after the board. With GPT, they go to the text model after the current front view and to the image model after the current views, and the board prompt says what the last N images are for.

**Also:** a text model added an SVG drawing after its description, which landed in the suggested voice. The text request now says "do not draw anything", and every reply (pasted or from GPT) is cut at the first sign of code (fenced block, `<?xml`, `<svg`, HTML) before it is read or sent to the image model.

## D18 — Tell the story, get the storyboard; projects and scenes from nothing (2026-11-09)

**Decision (Paul):** creators describe the video in their own words; the app supplies guide rails rather than forms. Built on his Glowvane scene as written (typos included).

1. **New project** is a three-step wizard. Step 1 asks what they're making (advert, mini drama, short film, series episode, social content, music video, other), how many parts, about how long each part is, and the shape (9:16 or 16:9), and shows a one-line summary such as "Mini drama, 4 parts of about 30 s, about 2 min in total". Step 2 asks who it's for (audience and where it's shown), the genre and the look. Step 3 is the story in outline. The brief is stored on the project (`briefOf` also reads the older episodes/episodeSec fields) and can be edited later.
2. **+ Add scene** takes a name, the venue and who is in the scene, using approved venues and characters only. The scene's target length starts from the brief's part length. Scenes gain `cast`, `story` and `target_sec` (migration 0002).
3. **The story step** is one big box with guide rails beside it:
   - target length (15, 30, 60 or 90 s);
   - Kling's 3 to 15 s clips, with one speaker per clip;
   - a live count of spoken lines found in quote marks and the time they take;
   - the time left for action;
   - lines too long for one clip;
   - "Show me an example" for the project's genre, or the advert example.

   **Library examples (planned, Paul 9 Nov):** "Show me an example" becomes a dropdown of finished library videos by title, filtered to the same genre and kind of video (for example a comedy-horror mini drama lists 'I lost my head' and 'Death becomes you'). Choosing one shows that video's material for the step the user is on (its scene story on the story step, its character description on the character step, and so on) with an option to watch the finished video. Built-in examples fill the list until the library has real ones. Each library video can be rated 1 to 5 stars by signed-in users: one rating per account, none on your own work. The dropdown shows the average and the number of ratings ("★ 4.6 (23)"), best rated first within the matching genre and kind. **Marketing rights (Paul 9 Nov):** submitting a video to the library also grants Mind First a non-exclusive, royalty-free licence to use it in its own promotion (YouTube, social, website), with optional credit to the creator. It is shown beside the submit button with its own tick box, not buried in the terms. A video showing a real person qualifies only if that person's consent form covers promotional use. Removing a video from the library stops new use; posts already published may stay. Wording to be checked by a solicitor. **Access (Paul 9 Nov):** only paying users can view library uploads or upload their own. Founding testers count as paying. The built-in examples stay open to everyone. Free-trial users can view the library but not upload (agreed). The website shows a public teaser: titles, genres, kinds of video and star ratings, with no videos or stories (agreed).
4. **Create the panels.** A single GPT call (or ChatGPT by hand) turns the story into labelled panels: ACTION, IN FRAME, SPEAKER, LINE, EMOTION and SECONDS. The project brief and the story are sent as written.
   - Quoted words are kept, with only spelling corrected.
   - Names that aren't in the scene are treated as background and shown to the user.
   - Spoken panels are sized to their line, and silent panels are clamped to 3 to 15 s.
5. **Check the panels.** The user can edit, reorder, add or delete panels. Every guide rail is checked live, and saving is blocked until the panels marked in red are fixed.
6. **Save storyboard.** Panels and their shots are created in one step: visible and excluded characters, speaker, locked line, length and audio. For a new scene, a first floor plan is also made from the story. The main talker faces the group, and the line of action runs between the two who talk most. With that plan, Design shots works straight away.
   - The storyboard can be rewritten from the story while no panel is approved.

**Next:** panel pictures after the app picks the cameras, made in one click for all panels with the same change flow as characters; then simplify the storyboard page.

## D18a — Storyboard pictures in three steps: cameras, pictures, approve (2026-11-09)

After the story is saved, the storyboard is one screen with three steps across the top and the panels as a picture grid below (portrait or landscape to match the project):

1. **Cameras.** One click picks every panel's camera. It uses the director's top-rated option from the film grammar rules, saves the result as a new floor plan version and assigns each shot. Design shots stays available for picking other options.
2. **Pictures.** "Create N pictures with GPT" draws every panel without a picture, one after another, at about 4p each. Each drawing uses the panel request: the chosen camera's framing, the approved characters' pictures (the back view for an over-the-shoulder foreground), and the venue view behind them. It waits until cameras are chosen, so each picture matches its shot. A failure is shown on that panel and the rest carry on. By hand: copy the picture request, attach the listed pictures in ChatGPT, then upload.
3. **Approve.** Approve each picture, or all of them at once. A new picture always returns its panel to draft.

**Need to change something?** on any picture asks two things, "What should change in this picture?" and "Anything else?", and accepts an optional reference picture. GPT redraws from the current picture, then the character and venue pictures, then the reference. By hand, it shows the change request to copy and the pictures to attach.

The old per-panel editor is tucked under "Edit the words on a panel", along with "Add a panel". Rewriting from the story is offered until any panel is approved.

## D18b — Sturdier GPT requests: smaller reference pictures, longer wait, one retry (2026-11-09)

Paul's first real storyboard run drew 7 of 11 panels. The other 4 failed every time with "fetch failed": the connection to OpenAI dropped, so the request never got an answer. The failures matched the panels with the most people, each sending four or five full-size reference pictures.

- Reference pictures are now sent at no more than 1024 px on the longest side, as JPEG, to both the image model and the text model. A full-size PNG board is several MB; the smaller version is about a tenth of that. This also cuts the input cost.
- The server now waits up to 10 minutes for OpenAI instead of Node's default 5.
- If the connection fails, the request is retried once. If it fails again, the error includes the network cause.
- Failures are explained in plain words in the summary and on each panel (safety check, account limit, timeout, refused request), and logged in the terminal with the number of reference pictures.
- `sharp` and `undici` are now direct dependencies.

## D18c — Scene setting and continuity: the same spot and crowd in every picture and clip (2026-11-09)

Paul's first real storyboard (11 panels) showed two problems. The group's cocktail table vanished after panel 2, and Chase ended up leaning on the bar. The launch event also had no other guests. This caught the problems for about 40p of pictures, before any Kling credits were spent.

- **Scene setting.** Each scene now stores where the characters are (for example around a tall round cocktail table) and who else is there (for example about 30 well-dressed guests mingling). The story request asks GPT for both first, in SPOT and BACKGROUND lines. A crowd rule makes GPT describe background people whenever the story is at an event, party, bar or other busy place, or mentions other people. Both lines can be edited when checking the panels, and on the storyboard. **Suggest from the story** fills them in for scenes saved before this existed, with a ChatGPT route as well.
- **Every shot carries the setting.** Saving the setting updates every shot in the scene.
  - Picture requests add "Where: …" and "Background: …". Background guests are out of focus, smaller than the main characters, never look at the camera and never look like the main characters. A single character is "the only one in the foreground", where before they were "the only one in frame".
  - **Kling prompts** add the spot and background people to the scene line. They no longer say "No other people visible" when the scene has a crowd, otherwise every clip would come out empty too.
- **Continuity picture.** The approved picture showing the most people is attached to every other panel's request as the "approved scene picture (panel N)". GPT is told to keep the same spot, furniture, background guests, light and clothes, and to change only the camera angle and the moment.
- **First floor plan.** When the setting names a table, bar, counter, sofa or similar, it is placed between the group.
- **Redraw the unapproved pictures** redraws, in one go, every picture not yet approved, using the new setting and the continuity picture.

## D18d — Group scenes: blocking around the spot, close-ups, people at the edge of frame (2026-11-09)

From Paul's second run on Jades Entrance. Panels 3, 4, 6, 9 and 11 were close to approval; 5, 8 and 10 were wrong. His data showed four causes:

1. **The setting was never saved.** He suggested it but didn't press Save. **Suggest from the story now saves straight away.** The Pictures step warns when the setting is empty.
2. **The first floor plan put Marcus and Nina between Chase and Jade.** In panel 10 the close-up on Chase was shot from Jade's side, so Marcus filled Jade's place. **The plan now places people around the spot:** the two main talkers face each other across the table, and everyone else stands on the far side, never between them. The table sits in the middle. Saving the setting rebuilds a floor plan the app made itself and clears its cameras, so the app chooses them again. A plan the user has edited is kept.
3. **People not named in a panel were banned from it.** In panels 5 and 8 the group vanished from the table. In a group scene, anyone with a setting spot is now *nearby*, not excluded. If the camera would see them, picture and Kling prompts show them partly at the edge of frame, out of focus and silent. Their reference pictures are attached.
4. **The foreground shoulder rule.** A foreground person "seen from behind over the shoulder" is now used only on over-the-shoulder cameras. A close-up shows only its subject, with "the others are out of frame".

Also:
- A venue view used as the background is described as an empty room to fill with the described guests.
- The continuity picture keeps the spot, furniture, light and clothes, but if it shows fewer guests than the setting, GPT adds them.

Checked by replaying Paul's own scene data with the fixes. Every request now carries the table and the crowd. Panels 5 and 8 include Marcus and Nina at the edge. Panel 10 shows the whole group, with Jade where she should be.

## D18e — Strict positions, posture and precise gestures in every request (2026-11-09)

From Paul's third run. Marcus and Nina swapped places (panels 3 and 7) or vanished (4, 5, 8 and 10), Chase leaned on the table, the table changed height, and a "dismissive wave" was drawn as a stop sign. These are general fixes, not fixes for this one scene.

- **Order and count.** Every multi-person picture now states "Exactly N people in this picture, from left to right: A, B, C and D. Keep this left-to-right order; do not swap anyone." The order comes from the camera's view of the floor plan.
- **Supporting people are never optional.** People at the spot whom the camera sees are "clearly in the picture… less prominent than [subject] but never left out". They used to be "partly visible, softly out of focus", which GPT treated as optional.
- **Place and posture.** The spot stays the same height and size, and everyone keeps their own place and posture: standing upright, unless the spot says they sit. No one leans on furniture unless the moment says so. The same rule goes into Kling prompts. The continuity picture keeps the furniture at the same height and size.
- **Gestures.** Common gestures are spelled out precisely in picture and Kling prompts: shoo-away, stop, shrug, eye-roll, pointing, facepalm and toast. The story request asks GPT to describe gestures precisely, and the setting request asks for the size, height and colour of what people gather around, and whether they stand or sit.

## D18f — Layout sketch: the geometry goes to GPT as a picture (2026-11-09)

Words like "frame-left" are read loosely, so positions drift even when the floor plan is right. For each panel with a camera, the app now draws a layout sketch from the floor plan through that camera:
- labelled figures where each person stands, nearer people drawn bigger;
- the furniture at its height;
- the eye line;
- the venue view behind.

The sketch is rendered as SVG, then turned into a PNG with sharp. It is attached last to every GPT picture request and change, with "use it for positions, sizes, angle and the table; copy nothing of its style". It can also be downloaded on the by-hand route from `/api/layout/[shotId]`.

The sketches also showed that the camera chooser places cameras badly for a group around a table: people stand in front of the subject in two-shots, and the wide shot is too far back. That, together with approving and locking positions and cameras and adding key props, is the next work (D19).

## D19 (part 1) — Camera chooser fixes for groups and portrait frames; sketches on the board (2026-11-10)

Paul's principles (general, for every project): positions and props are fixed by the geometry and approved once; cameras are approved once; pictures and clips only follow them.

Part 1 fixes the camera chooser, which the layout sketches showed was placing cameras badly for a group around a table:

- **Portrait lens angle.** A preset's lens angle now applies to the frame's long side. A 9:16 frame sees a narrower width (`horizontalFov`, from `plan.aspect`). Before, portrait "wide" shots were extreme wide-angles with tiny people. The project's shape is stored on new floor plans and added when cameras are chosen. Older plans without it count as landscape, so they behave as before.
- **People nearby block the view.** Face and body occlusion now count everyone standing there who isn't framed out, not just the panel's named people. A hidden face still rules a camera out.
- **Overlap is costly.** Any visible person covered by another costs more, especially in group and wide shots where everyone must be seen. The over-the-shoulder partner is exempt. A group or wide camera with someone much nearer the lens than the rest is penalised.
- **Group and wide distance fit the group.** Cameras stand far enough back for everyone to fit across the frame, and the ideal distance is scored the same way.
- **Sketches on the board.** Before a picture exists, each panel shows its camera view from the floor plan, so the angle can be checked before paying for a picture. Once a picture exists, there is a "See the layout" link.

Result on Jades Entrance: the over-the-shoulder shots and close-ups are correct, and four group shots show all four around the table, unblocked. The two-shots at panels 2 and 9 and the opening wide still overlap slightly.

**Part 2 (next):** key props in the scene build. Approve and lock positions, then cameras, with lock enforcement on the floor plan, Design shots and setting saves. Pictures only from approved geometry.

## D19 (part 2) — Key props, other people, approve-and-lock, and the picture check (2026-11-10)

Paul's expectations, for every project:
- Characters are never out of position, because positions are approved.
- Shots are never geometrically wrong, because cameras are approved.
- An important prop is in the shot and the same as in earlier shots.
- Other people expected at a busy event are always there.

**Scene elements.** The scene setting now holds four things:
- where the characters are, and whether they stand or sit;
- **key props** (name, plus size, height and colour);
- **other people** (none, a few or busy, plus a description).

GPT returns them first in the story reply (SPOT, PROP and OTHER PEOPLE lines), and they can be edited at both the check step and on the storyboard. Key props go on the floor plan. The prop the group gathers around stands in the middle of the group, the others a few metres away. Each gets a height taken from its words: "chest-high" or "110 cm" gives 1.1 m, "coffee table" 0.45 m, a desk 0.75 m. Every shot carries the props and the other people. Picture prompts list the key props as "identical in every picture" and name which props this camera sees ("In this picture: the cocktail table (left). It must be clearly visible."). Kling prompts list them too. The layout sketch draws props at their height and draws the other people as grey figures in fixed places behind the cast, the same in every camera view.

**Approve and lock.** The storyboard has four steps: Positions, Cameras, Pictures, Approve.
- Positions show a top-down view of people and props. Approving locks that plan version.
- The cameras can only be chosen once positions are approved. Approving them locks them, and every camera has to exist.
- Pictures can only be drawn once cameras are approved.
- The server enforces this:
  - The floor plan editor refuses to move, add or remove people or props while positions are locked, and refuses any camera change while cameras are locked.
  - Design shots and "choose cameras" refuse while cameras are locked.
  - A setting change never rebuilds a locked plan.
  - A new storyboard keeps the positions lock and drops the cameras lock.
- Unlocking is deliberate, with a confirmation. Unlocking positions also unlocks cameras.

**Close-ups follow the panel.** A close-up is only allowed when the panel shows one or two people, or for an emotional peak. A panel that lists the group gets a shot of the group.

**Picture check.** After each GPT picture, the vision model receives the picture, the layout sketch and the characters' front pictures. It reports who it sees left to right, the props it sees and whether there are background people. Pass or fail is decided by rule against the approved layout: everyone present, in the right order, the key props visible, and background people if the scene has them. On a fail, the app redraws once with the problems spelled out; if it still fails, it keeps the picture and the panel shows why. Results are saved on the panel. A check costs well under 1p.

Replay of Jades Entrance with the table and a busy crowd: every camera view shows the table and the guests behind the cast. The over-the-shoulder and close-up shots are correct, and most group shots show all four unblocked. Panels 1, 2 and 7 still have some overlap: approve-then-lock lets the user pick another option in Design shots before approving, and the picture check catches any picture that still comes out wrong.

## D19a — Fixes from the first locked run (2026-11-10)

Paul approved most pictures by mistake, moved Marcus on the floor plan, and asked a change to fix Marcus and the table size. His data showed four general faults:

1. **A move on a locked floor plan was refused quietly.** The plan page now shows a clear banner when positions or cameras are locked, explaining how to unlock them on the storyboard.
2. **Two prop lists drifted apart.** Props edited in the scene setting after positions were locked differed from the floor plan's, so the request named one set while the sketch and check used the other (hence "the branded backdrop is missing"). Once positions are approved, the floor plan's props are the only list. Approving positions or cameras copies them to the setting and every shot. Picture prompts read them from the plan. The setting card shows them read-only, and a setting save keeps them.
3. **A change edited the old picture, which never moves anyone.** Picture changes now start with "Is anyone or anything not where the layout sketch shows, or the wrong size?" A place or size answer redraws fresh from the panel's full request and the layout sketch, with the user's words as what the last attempt got wrong. Other changes still edit the current picture. The form explains that moving someone for every shot is done on the floor plan, after unlocking positions.
4. **There was no undo for an approval.** Approved pictures now have an "Undo" link.

Also:
- **Floor plans saved by hand are named "Floor plan edited by you".** Before, they inherited the app-made plan's name, so a later setting change could rebuild them and lose the user's edits.
- **Stale pictures.** Each picture remembers the floor plan version it was drawn from. Approving a new camera layout sends older pictures back to draft, marked "Drawn from an earlier layout", ready for "Redraw the unapproved".

## D19b — Props that stay the same, arrivals, and cameras that always fit (2026-11-10)

Paul's redraw of "Jade's Entrance" after D19a: the table was in every shot but lost its cream cover and changed its display; shot 1 looked as if Jade had already arrived and Chase was missing; Marcus was misplaced in shot 4; shot 10 had a screen right beside the group; shot 11 was a close-up where he wanted the wider shot. Replaying his saved scene through the code found these general causes and fixes:

1. **The prop list said "matte black top".** The picture followed the list, so the cover only appeared when GPT improvised. With positions locked, a prop's look (name and description) can now still be edited; its place can't. Every picture says to show each key prop "exactly as described, every time, with nothing extra on or around it".
2. **There was no "arriving" place.** The floor plan had one spot per person, so "Jade enters" was drawn with Jade at the table. Approving positions now adds movement marks from the story's wording: *arriving* (about 3 m out) and *approaching* (a step or two away). They come in from the camera's side of the group (people standing off the line of action are placed facing the camera), so a camera can stand behind the arriving person, inside the room, and see the group across the room. Arrival shots now use that framing.
3. **The background read as being right behind the group.** Pictures now say the background is "across the room several metres away. Nothing stands right behind them." On approving positions, a big flat prop (a backdrop, a screen) standing within 3.5 m of where the group gathers is moved back to about 4 m, as a new plan would place it. Props are drawn by kind in the layout sketch (table, flat panel, column), with heights and widths read from their descriptions; the name decides the kind first ("cocktail table … slim pedestal" is a table).
4. **An exit counted as an emotional peak.** Walking off now always counts as an exit and gets a wide or group shot.
5. **Cameras:** tall props that hide a face rule a camera out, and low props cost a little. A group too wide for the normal lens at a distance the room allows gets a wider lens (up to the wide angle), so the camera can face the group from inside the room. Everyone the panel needs must be wholly inside the frame. Someone else whose face is hidden behind another person costs heavily (the picture tends to drop or move them: Marcus in shots 4 and 8), and anyone cut by the frame edge costs a little. If nothing fits a moment, the app falls back to a wide shot, then to following the panel's main person. A panel is never left without a camera.

To apply on an existing scene: correct the table's description in the scene setting, then Change positions → Approve positions (adds the marks, refreshes prop sizes and the backdrop's place) → Let the app choose the cameras → Approve cameras → Redraw the unapproved.

## D19c — Prop pictures, faces, and layouts made under older rules (2026-11-10)

Paul redrew Jade's Entrance after D19b and saw little change. His saved data showed why, and each cause has a general fix:

1. **The layout was still the old one.** He edited the props but didn't re-approve positions or re-choose cameras, and the app gave no warning. Every plan now records the version of the layout rules that made it (`rules`). When the rules have improved since, the storyboard shows "The app's layout rules have improved" with one button, **Update the layout**. It keeps everyone's approved place, adds arrival spots, refreshes prop sizes, and chooses the cameras again for the user to check and approve.
2. **Prop pictures.** Each key prop in the scene setting can have a reference picture, including while positions are locked. It's stored with the floor plan and sent with every panel picture where the camera sees that prop, with the line "Use the attached … picture for exactly how it looks".
3. **What a prop is, is locked with the positions.** Renaming "branded backdrop" to "bar counter" while locked had put the bar where the backdrop stood. Now, once positions are approved, a prop's name is fixed; only its description and picture can change. When positions are not locked and the plan was edited by hand, edits in the setting are merged into the plan by name (places kept, new props placed, removed ones taken off), so nothing typed there is lost at approval.
4. **Prop height came from what stood on it.** "Chest-high at 110 cm … a glass 15 cm tall" read as 15 cm. The first height mentioned is now the prop's own. Long props (a bar, a counter) take their width from the description.
5. **Faces.** The camera chooser now knows which way people face: the two people on the line of action face each other, others face the spot they're gathered round, and someone arriving faces the group. The panel's main person is never filmed from behind, except someone still arriving, filmed walking in. Anyone else the panel needs costs heavily when seen from behind. Close-ups are placed in front of where the subject is looking.
6. **Arrivals start further back.** Up to 5 m from the group, on the path that leaves room behind the person for a camera. An opening shot is rewarded for showing the people already there: Jade in the foreground, Chase, Marcus and Nina across the room.
7. **Other camera fixes.** A bystander hidden behind an over-the-shoulder partner now counts as hidden. A prop right in front of the lens is penalised, and a camera can't stand inside a prop. Screen sides are kept for the two people on the line of action only: bystanders swap sides in a reverse angle, as in any film.
8. **General scenes in the tests.** `tests/scenes.test.ts` runs four made-up scenes through the same path: two friends at a bar (portrait), a dinner table of six (landscape), someone walking into an empty office, and a launch party. Every one must give every panel a camera inside the room, keep every needed person in frame with no hidden face, and never film the main person from behind (except an arrival). A change that only suits one scene fails here.

## D19d — Suggestions never overwrite, and pictures told how far away things are (2026-11-10)

From Paul's next redraw:

1. **"Suggest from the story" replaced his table description and picture.** It replaced the whole setting with GPT's reply, including the "matte black" table, and dropped the picture. Suggestions now only fill gaps. A spot or crowd is taken only where empty. A prop already listed keeps its description and picture (an empty description is filled from a same-named suggestion). New suggested props are added only when positions aren't locked. With positions locked, edits now reach the plan by prop name, never by list position: that's how "champagne flutes" had ended up with the display plinth's description.
2. **GPT lined everyone up like a group photo** (shots 1–3), and props drifted: the plinth stood in front of Jade in one shot and behind her in the next. A left-to-right list doesn't say how far away anyone is. Every picture now gets a "Distance and direction" line from the floor plan: each person's distance from the camera and whether they face the camera, are seen side-on or are seen from behind. When distances differ a lot it adds "whoever is further away is smaller and further back in the room, not lined up beside …". Each prop in view now has its distance too, and whether it stands among the people, in front of them or behind everyone, with "nothing else like it anywhere else in the picture".
3. **Approach shots.** Someone walking up to the group (the "approaching" mark) may now be filmed from behind as they walk, like an arrival, so the group stays in the picture. Before, the app had to choose between her face and the group in portrait and chose a lone shot of Jade.
4. **The picture check** no longer counts the over-the-shoulder foreground person as an extra.
5. Layout rules are now version 3, so existing scenes show "Update the layout".

On background changes: the background behind the group follows the camera direction. Shots 1–3 look towards the bar, the over-the-shoulder shot towards the lounge, and the group shots towards the screen wall, where the logo backdrop stands. That's correct for the floor plan. If a scene should keep one background, the floor plan is where to change it.

## D19e — Nobody drops out of the picture (2026-11-10)

Paul's next redraw: in shots 4 and 8 (over-the-shoulder) Marcus and Nina were missing; Nina was missing in 5; Jade was missing in 6. Shot 3 had Jade still short of the table though the panel says "as she reaches them". Shot 1 had her too close to the lens. Her bag changed hands, and the skirt's orange panel was lost from behind.

The picture check passed these shots because, by the plan, those people really were out of frame: the over-the-shoulder and two-shot framings had cropped them. Paul expects everyone standing together to stay in the picture. That's the general rule now:

1. **Everyone standing with the group stays in frame.** Each cast member present (not excluded) whom a camera leaves out, or sees only as a shoulder, costs 2.5. Close-ups are the exception, being chosen for a moment on purpose. In a small standing group, group shots now win over over-the-shoulder shots that crop people.
2. **"Reaches them" means at the table.** Wording like "as she reaches them", "joins the group" or "arrives at the table" means the person is in their place by the end of the panel, so no "approaching" mark is used.
3. **Arrivals are filmed from further back.** The camera stands 2–3 m behind the person walking in, not 1.5 m. The arrival mark leaves room behind it for that.
4. **Clothes and carried items.** The reference line now says every pattern, stripe and colour block is kept, and bags stay in the same hand or on the same shoulder.
5. Layout rules are now version 4, so existing scenes show "Update the layout".

Known trade-off: with everyone kept in frame, a scene of a small group gets similar-looking group shots. Variety comes from the moment and the close-ups.

Addendum (D19e): **approved pictures are kept when the cameras change.** Approving a new camera layout used to send every picture drawn on an earlier layout back to draft, including ones Paul had approved (shots 7, 9 and 10 were fine). An approved picture is the user's judgement, so it now stays approved with the note "Approved by you on an earlier layout and kept. Redraw it only if it no longer fits." Unapproved ones still go back to draft, marked to redraw.

## D19f — Backs of clothes, and the room keeps its order (2026-11-10)

1. **Jade's clothes changed when seen from behind** (the skirt's orange panel lost, the bag in the other hand). Only the over-the-shoulder figure got the back reference image. Anyone else seen from behind, like Jade walking in, got only the front image, so GPT invented the back. Now anyone whose back is to the camera by the floor plan gets their back image as well as the front one, with "copy the back of their clothes, hair and bag exactly from the attached back image".
2. **The room's layout swapped between shots** (banner then bar to the left of the screen wall in some shots, the other way round in others). Only the one venue view straight ahead was described. Each picture now also says which venue views lie to its left and right ("the bar is to the left of the screen wall; the lounge seating is to the right … stays on that side"), worked out from the views' directions and the camera's.

## D20 — The room as a 360° ring; places round the table; start and finish positions (2026-11-10)

Paul's direction: every camera should have a 360° reference of the room, and the camera's own position, angle and lens should decide which part is cut out as the background. Characters are fixed for a shot unless moving, in which case they have a start and a finish. Each frame should say where people stand relative to the table and which way they face. Props never move unless a panel says someone moves them.

1. **360° ring.** A venue's view pictures (screen wall, bar, lounge, entrance) are joined round a ring in compass order, each taking the ring halfway to its neighbours (`panorama.ts`, `backgroundImage.ts`). For each shot, rays through the frame's left and right edges are cast from the camera's position to the room's walls, and where they land is read as an angle from the middle of the room. That slice is cut from the ring and sent to GPT as the background, replacing the single nearest view. Turning the camera slides the room the right way, a longer lens cuts a narrower slice, and moving the camera gives parallax. With fewer than two view pictures the old single view is used. Served at `/api/background/[shotId]`. Later: a true 360° picture per venue (uploaded or generated) can replace the joined ring with no other change.
2. **Places round the table.** Every picture now has an "Around the table" line: each person in frame is either "at the table, on its left/right, behind/in front of it" or "about N m from the table, not at it", plus whom they face (their talking partner, the table, the group). It ends with "Nobody stands anywhere else."
3. **Start and finish.** Each person is where the previous panel left them. A panel that moves someone records where they start (`from`); the still picture shows where they end. "Reaches them" or "joins the group" starts from the last mark and ends at their place. The video prompt says "Jade walks from … to … during the shot". Positions are re-read from the panel text every time positions are approved, so editing the story changes them.
4. **Props stay put** unless a panel says someone moves one ("pushes the table aside", "knocks over the plinth"). The positions step lists those panels; the picture for that panel says the prop starts in its usual place, and every other prop stays where it is.
5. Layout rules are now version 5, so existing scenes show "Update the layout".

## D21 — Three things that must always hold, and the check that enforces them (2026-11-10)

Paul's three non-negotiables:

1. Characters are always consistent.
2. Moving the camera shows the venue in 360°, and a chosen shot (position, distance to the subject, lens) cuts its background from the 360° reference with the perspective kept.
3. Props, like characters, stay consistent and in place unless the scene moves them.

Where each stands:

1. **Characters.** Front, back and face references are attached: the back one whenever someone is seen from behind (D19f). Each picture says to copy every pattern, stripe and colour block, and which hand holds what. New: the automatic check now gets each character's front and back references and reports, per person, whether the clothes match and what differs. A difference fails the check and triggers the one automatic redraw with the difference named ("Jade's clothes differ from the reference: skirt has no orange panel").
2. **Venue in 360°.** The background is cut from the venue ring for each camera (D20). New: the floor plan's viewfinder shows the real venue ring behind the people and updates live as a camera is dragged, aimed or zoomed. A **Lens** slider (15°–90°) sets each camera's lens, and choosing a preset resets it. The ring is served small at `/api/venue-ring/[sceneId]`, with `?meta=1` giving where it starts, so the browser cuts the slice itself. The check now also asks which venue area is at the left and right of the background, and fails if they are the wrong way round. Backdrops and screens are drawn on the floor plan as panels facing the group, not as circles.
3. **Props.** Places come from the floor plan; looks come from the description and picture (D19c, D19d); props move only if a panel says so (D20). New: the check gets each prop's picture and reports each prop's side of the frame, its depth (among the people, behind everyone, in front of everyone) and whether it matches its picture. A prop on the wrong side, drawn beside the people when it belongs behind them, or not matching its picture fails the check.

Known limits: the 360° ring is joined from separate pictures, so its joins aren't seamless. Camera height and tilt aren't modelled yet (the camera is always at eye level, looking level). The check relies on a vision model, which can miss small differences.

## D21b — Who looks at whom; arrivals worked out afresh; props seen across their real extent (2026-11-10)

From Paul's next redraw (much better: geometry and positions right in shots 1–3, 5–8 and 10–11):

1. **Jade was nearer in shot 1 than in shot 2.** His floor plan still had the arrival spot from an earlier version, only 1.2 m from the wall. So no camera could stand behind her, and shots 1 and 2 got two different cameras, one of which saw only Jade (GPT added a table beside her). Arrival and approach spots are the app's own and are now worked out afresh from the story every time positions are approved, never kept from an older layout. Shots 1 and 2 now share one spot and one kind of shot: Jade in the foreground with the group across the room.
2. **Shot 4: a display next to Marcus, and Jade missing.** The 3 m logo backdrop was treated as a 1.5 m circle round its centre. A camera that only grazed its end counted it as "in front of everyone, 1 m from the camera". Props are now seen through points across their real extent: a long thing is a line facing the group, anything else a ring. Shot 4 is now a group shot with all four.
3. **Nobody looking at anyone** (shots 9–11). Bodies had a facing direction, but eyes had no instruction. Every picture and video prompt now has a "Who looks at whom" line, by general rules:
   - The panel text wins ("looks at", "turns to", "spots", "exchange glances").
   - The speaker looks at their partner on the line of action (or the group).
   - Everyone else looks at the speaker, or at the panel's main person when nobody speaks.
   - Someone still arriving goes unnoticed: the others keep talking among themselves.
   - Nobody looks at the camera.

   The check now fails a picture where a main character looks into the lens.
4. Layout rules are now version 6, so existing scenes show "Update the layout".

## D22 — Side navigation, finished projects in the library, deleting a project (2026-11-10)

Paul asked for easier navigation: the left-hand panel should list the projects being worked on, each opening like a folder in the order the work flows.

1. **Side panel tree** (`SideNav`). Projects → each live project → Overview, Brief, Characters, Venues (each venue), Scenes (each scene → Scene set-up, Floor plan & cameras, Storyboard, Shot design, Animatic, plus "+ New scene"), then "+ New project", and the Library. The project and scene you're in open by themselves. Anything opened or closed is remembered in the browser (per viewer, safe to lose).
2. **Save project to library.** A finished project moves off the live list into the library's "Finished projects", whole (`projects.archived_at`, migration 0006). It can be opened from there and brought back to live projects at any time.
3. **Delete project.** It deletes the project and all its characters, venues, scenes, shots and pictures (only picture files inside the studio's own `data` folder). You have to type the project's name to confirm, as it can't be undone.
4. The positions thumbnail now draws long props (backdrops, counters) as panels facing the group, as the floor plan does.

## D23 — The scene setting fills itself in (2026-11-10)

Paul found the scene setting's "Suggest from the story", "Or ask ChatGPT" and "Save setting" controls confusing. Now, when a scene opens on the storyboard with any empty box (where they are, key props, other people) and GPT is connected, the app fills the gaps from the story by itself, once, and says so. Nothing typed or attached is ever replaced. The user then corrects anything, adds prop pictures and clicks **Save changes**. "Fill the empty boxes from the story" shows only while a box is still empty. The ChatGPT copy-and-paste route shows only when GPT isn't connected.

## D24 — The storyboard in two parts, one button each (2026-11-10)

Paul found the storyboard confusing. If he did, others will. It's now two parts, with a switcher at the top and both listed under each scene in the side panel ("Scene setting", "Storyboard"):

1. **Scene setting.** Filled in from the story (D23). The user corrects it, adds prop pictures and clicks **Save scene**, which saves and moves on to part 2. A scene opens on part 1 until its positions are approved.
2. **Storyboard** (first called "Layout and pictures"; renamed at Paul's request). Check and approve the character and prop positions, then the cameras. Once both are approved, **Draw pictures** appears. There's no separate approve card: each picture is approved on its own, with a running count ("7 of 11 approved"); when all are approved it leads on to the animatic. Warnings and comments sit under each picture.

**Redraw pictures** shows while any picture isn't approved. It is only enabled for pictures whose inputs have changed since they were drawn: the scene setting, the words, the layout, a prop picture, or the approved pictures they follow. Each picture stores a fingerprint of its prompt and attachments (`check.drawnFrom`) to tell. With nothing changed it says what to change, since the same inputs give much the same picture. "Need to change something?" on a picture is the way to fix one picture.

## D25 — More ways of looking, shot effects, and cameras that go up and down (2026-11-10)

1. **Who looks at whom, from far more wording** (`gaze.ts`, `tests/gaze.test.ts`, 55 cases with made-up names):
   - Verbs: looks, glances, stares, glares, gazes, peers, peeks, squints, scowls, frowns, smiles, grins, smirks, winks, nods, sneers, points, waves, turns, rolls their eyes at, fixes their eyes on, and more.
   - Direct objects: spots, notices, watches, eyes, studies, scans, addresses, asks, tells, confronts, faces, sizes up.
   - Meeting or catching someone's gaze or eye; ignoring or avoiding them (looks away).
   - Pairs: exchange a look, look at each other, lock eyes, make eye contact.
   - "Everyone turns to …".
   - she/he/they carrying on from the clause before, and "her"/"him" as the person they're talking with.
   - Directions: down, up, away, around, back, left, right, behind, back over their shoulder (at someone).
   - Looking in or through things: mirrors (rear-view, wing, side, bathroom), windows, windscreens, doors and doorways, keyholes, peepholes, binoculars, telescopes, spyglasses, eyeglasses, periscopes, viewfinders, screens, blinds, gaps.
   - Their own reflection in a mirror, water or glass.
   - Looking out of a vehicle: "looks out of the car/taxi/bus/train/plane/helicopter/boat window", "out through the windscreen", "out of the porthole", "the window of the train".
2. **Shot effects.** Each thing looked through or into has its own look in the picture and video prompt:
   - binoculars: two overlapping circles;
   - a telescope or eyeglass: one round vignette;
   - a keyhole: its shape;
   - a peephole: a fish-eye view;
   - a rear-view or side mirror: a tight shot of the mirror and its reflection;
   - a window or doorway: a frame within the frame;
   - blinds or gaps: strips between dark edges;
   - a reflection in a mirror: over the shoulder into the mirror;
   - a reflection in water: a high angle down at a rippling reflection;
   - a reflection in glass: a faint see-through reflection;
   - out of a car or taxi: the side window frame and door, or through the windscreen with the dashboard along the bottom;
   - out of a plane: the small oval window, the wing or clouds outside;
   - out of a train, tram or bus: scenery blurred by speed past the window;
   - out of a ship or boat: a round porthole;
   - from a helicopter or cockpit: the curved canopy and the ground far below.
3. **Cameras that go up and down.** Cameras have a height and a tilt (`heightM`, `tiltDeg`; eye level and level by default).
   - Wording sets them automatically (`vertical.ts`). "Looks down", "over the edge", "the street below" or a reflection in water gives a high camera. "Looks into the hole/well/box" gives a steep overhead camera, moved to just behind and above the person. "Looks up", "up at the window", "overhead" or "towers over" gives a low camera.
   - The tilt is worked out from the camera's distance, so the person stays in frame.
   - Picture and video prompts say the angle ("high angle from about 2.8 m up, tilted down about 25°") instead of "eye level".
   - The layout sketch, the floor plan viewfinder and the 360° background cut all follow the height and tilt.
   - The floor plan has quick choices (eye level, high, low, overhead, ground level) plus height and tilt sliders.
4. Layout rules are now version 7, so existing scenes show "Update the layout".

Limit: the floor is flat in the floor plan. A cliff edge or a hole is described in words and shown by the camera's angle, but the ground below isn't modelled as lower.

## D26 — Lying down, falling and jumping (2026-11-10)

How a body is placed changes where the camera goes. Read from the panel's words, for any scene (`vertical.ts`, `bodyFor`, `bodyEffect`; tests in `tests/vertical.test.ts` with made-up names).

1. **Lying down and looking up** ("lies on her back on the grass looking at the stars", "lying in bed staring at the ceiling", "on the sofa looking up at Ben"): a top shot from directly above, looking straight down onto their face (camera moved right above them, tilt about −88°). The prompt says what they lie on fills the frame, and that what they see (the sky outdoors, the ceiling indoors or on a bed or sofa) is a different shot.
2. **Lying down otherwise** ("lay on the beach reading", "sprawls across the couch"): a low camera, level with them. Eyes are about 0.6 m up on a bed, sofa, bench or lounger, and about 0.3 m on grass, sand or a floor.
3. **Falling or jumping from a height** (off a cliff, roof, building, bridge, balcony, ledge, over the edge, pushed off): the camera stays at the top and looks almost straight down as they drop away. Jumping reads as leaping out, arms forward; falling as flailing. Motion blur, clothes and hair streaming upward, the ground or water far below.
4. **Free fall** (jumps out of a plane or helicopter, skydives, parachutes, base jumps): a camera falling alongside them at the same height, open sky and clouds, the ground spread far below, with no plane interior or floor in the picture.
5. **Falling to the floor** (collapses to the floor, trips onto the pavement, knocked to the ground): a camera at floor level, level.
6. Not triggered by "lies to him", "jumps for joy", "falls in love", "lay the table" or standing at an edge (that stays a looking-down high angle, D25).
7. Picture and video prompts get a "Body and angle" line, and the camera line says "top shot from directly above" or "low camera, level" where it applies.
8. Layout rules are now version 8, so existing scenes show "Update the layout".

Limit: still a flat floor. The drop, the sky and the plane are described in words and shown by the camera angle; the plan does not model height differences.

## D27 — Shot language: sizes, framings, angles, heights, Dutch, point of view, moves and lenses (2026-11-10)

Paul shared the standard shot vocabulary (camera angles, camera heights, and Adobe's guide to shot types). The app now reads these names from a panel's words, chooses the camera to match, and writes the shot and what it means into every picture and video prompt. All of it is general: wording and geometry only, nothing tied to one project (`shotLanguage.ts`, `vertical.ts`, `director.ts`; tests in `tests/shotLanguage.test.ts` with made-up names).

1. **Shot sizes**: extreme close-up, close-up, medium close-up, medium shot, cowboy, medium long, full, long and wide. A named size sets the lens so the subject fills that much of the frame from where the camera stands. A close-up comes out on a long lens (about 85–135 mm), as the guide recommends, with a soft background. Naming a close-up makes the moment a "peak", so a close-up camera is offered; naming a wide or establishing shot makes it an establishing moment. The floor plan has a Shot size choice that sets the lens the same way.
2. **Framings**:
   - Over-the-shoulder and reverse shots: the matching cameras go first.
   - Two-shot: a camera side-on to the pair, swung round up to 70° until no one else is in the picture.
   - Three-shot: the option that sees three people goes first.
   - Profile: a camera at right angles to the way the subject faces, on the side already chosen.
   - Establishing and master shots: wide.
   - Insert shots: the insert camera.
   - Reaction and single shots: a close-up.
   - "Looks back over her shoulder" is a look, not an over-the-shoulder shot.
3. **Point of view** ("Ben's POV", "through Ava's eyes", "what she sees"): the camera is at that person's eyes, looking at whoever they look at, or else at whoever the panel has in the picture. That person is left out of the picture and the clip (at most their hands at the bottom edge). Lying down and looking up gives a POV straight up.
4. **Angles and heights**:
   - Named in the panel, they win over everything else: eye level, shoulder level (1.45 m), hip level (1.0 m), knee level (0.5 m), ground level (on the floor), high angle, low angle, bird's-eye view (directly overhead, straight down), and worm's-eye or nadir (on the ground near their feet, looking steeply up).
   - Otherwise, the feeling of the moment sets a gentle angle, from strong words only, so ordinary conversation stays at eye level: vulnerable, helpless or begging gives a high angle; triumphant, menacing or standing tall gives a low angle; utterly alone or dwarfed gives a bird's-eye view.
   - Body and looking up or down (D25, D26) still come before mood.
5. **Dutch angle**: named ("Dutch angle", "canted", "tilted frame"), it gives a 20° roll; from the feeling (dizzy, drunk, panics, nightmare, chaos), a 15° roll. It combines with any height. Prompts say the frame is tilted and the horizon on a slant. The viewfinder and layout sketch draw the roll, and the floor plan has a Dutch angle slider.
6. **Lens**: every picture and video prompt now says the lens in millimetres and what it does to the picture:
   - wide: more of the space, people further apart, deep focus;
   - normal: as the eye sees;
   - long: background compressed and soft.
7. **Why this angle**: prompts add the guide's meaning:
   - high angle: smaller, more vulnerable;
   - low angle: taller, more in charge;
   - bird's-eye: small and isolated;
   - worm's-eye: towering;
   - Dutch: uneasy.
8. **Camera moves** named in the panel go into the video prompt in place of the genre's usual move: tracking, pan, tilt, dolly in and out, dolly zoom (vertigo effect), push-in and push-out, zoom in and out, handheld, crane, orbit, whip pan and static.
9. Layout rules are now version 9.

Limits: English wording only; the room is still a flat floor; a bird's-eye or crane height is described rather than checked against a ceiling.

## D28 — Suggested shots, which you can change (2026-11-10)

The app now suggests a named shot for every panel, using the guide's rules for building a scene (`shotSuggest.ts`, tests in `tests/shotSuggest.test.ts` with made-up names).

1. **The rules**:
   - the first shot is an establishing shot;
   - an arrival is a full shot that tracks them in;
   - a conversation starts on a two-shot (or a medium long shot for a group), then goes over the shoulder;
   - the big line or feeling is a close-up (with a slow push-in for strong feeling);
   - an object the moment turns on gets an insert shot;
   - seeing someone who isn't in the picture is a point of view;
   - a group is a medium long shot or three-shot, and two people a two-shot;
   - a lone reaction is a medium close-up or close-up;
   - someone leaving is a long shot.
2. **Angles** come from the feeling and the body (D25–D27): high, low, bird's-eye, worm's-eye or Dutch. **No two shots in a row are the same size** (the guide's progression), apart from over-the-shoulder shots in a conversation.
3. A panel whose words already name a shot keeps them.
4. When the app chooses the cameras, each panel's suggestion is saved on its shot (`ShotSpec.shot`, `shotBy: "app"`), and the camera chooser follows it like words in the panel (D27).
5. **On the storyboard**, each panel shows "Shot: … · suggested" and why. **Change** offers three lists: the shot, the angle and height, and the camera move for the video.
   - Choosing one saves it as your choice (`shotBy: "you"`, kept when the app suggests again) and chooses the cameras again, so the camera view sketch updates straight away.
   - "Back to the suggestion" undoes it.
   - Once the cameras are approved, the shot is locked with them.
6. Picture and video prompts start their camera lines with "Shot: …".

## D29 — Room size per venue, and raised and lowered floors (2026-11-10)

Two limits from D25–D28 are now fixed (`room.ts`, `levels.ts`; tests in `tests/roomLevels.test.ts` with made-up names; browser test `room.js`).

1. **Room size per venue.** Every floor plan used to be a 9 × 10 m room inherited from the first demo.
   - Each venue now has a size (`venues.room`, migration 0007). It is guessed from the venue's name first, then its description: tiny (lift, car, booth), small (bedroom, office), medium (café, living room, pub), large (bar, restaurant), hall (ballroom, warehouse, event space, launch), or outdoors (30 × 30 m). Unrecognised names stay 9 × 10.
   - The venue page shows the size and whether it was guessed or set, with width and depth boxes and quick sizes.
   - Saving a size brings every floor plan at that venue to it. Everyone, every mark, prop, camera and raised area moves together, so they keep the same place relative to the group. The group stands in the same place relative to the room whatever its size.
   - New plans use the venue's size, and "Update the layout" brings older plans to it.
   - In a small room, arrival marks and the space kept behind them for a camera shrink to fit.
   - The floor plan shows the room size with a link to change it, and draws big rooms smaller so they fit.
2. **Raised and lowered floors.** A plan can have areas (`GeometryPlanData.levels`) with a height above or below the floor: a stage (+1 m), a balcony (+4 m, railing), the top of some stairs (+3 m, steps), a pit, or the drop past a cliff (−30 m) or roof edge (−20 m).
   - Anyone, any prop and any camera standing in an area is at its height. A camera's own height counts from the floor it stands on.
   - They are made from the scene's words: where the group stands ("on the stage", "on the balcony looking down on the hall", "at the edge of the cliff", "on the rooftop", "at the top of the stairs", "by the pool"), or a balcony or stage the venue's description mentions (placed at the back).
   - On the floor plan they can be added, moved, sized, given a height and an edge, and removed.
3. **What changes with heights**:
   - The camera reading knows when someone is out of the top or bottom of the frame.
   - Cameras aim in 3D: a level camera whose subject is on a stage, balcony or in a pit tilts to their face (`R-LEVEL`), and high and low angles count from each person's own floor.
   - No camera can stand over a drop.
   - The layout sketch draws raised areas as blocks (only the sides facing the camera, and the top only from above, with a railing), and drops and pits as a dashed edge over empty space with the far floor below.
   - Background people stay off the cast's stage or balcony and away from any drop.
   - The viewfinder places heads and tables at their real heights.
   - Picture and video prompts say who is above or below the camera and by how much, that the camera is up there with them, any drop, balcony or stage in view, and that the crowd is down on the main floor.
4. Layout rules are now version 10.

Limits: areas are rectangles with flat tops (stairs are one step up to their top, not a slope); terrain that rises gradually isn't modelled.

## D30 — Why pictures went backwards after D27–D29, and the fix (2026-11-10)

Paul's run of Jade's Entrance (portrait, 9:16) lost people from shots: Chase was missing in 1, 2 and 11, and Marcus and Nina in 5. Jade was on the wrong side of the table in 3 and 9, Chase in the wrong place in 8, the screen changed in 7 and 10, and the background behind Marcus and Nina in 6 was wrong. Replaying his saved scene found these causes:

1. **The lens for a named shot size was wrong in portrait** (D27). A size says how tall a slice of the person fills the frame. A portrait lens angle is for the frame's height (D19), but the size was converted across the width, which made every lens about three times too narrow. Group shots came out at 8–27°, so the app's own reading of each camera had Chase, Jade, Marcus and the backdrop out of frame. Because the reading dropped them, the prompts dropped them too: the left-to-right order had only one or two people, the backdrop wasn't named (so GPT invented a screen), and the picture check passed pictures with Chase missing. Fixed in `fovForSize`; the built two-shot camera's lens is converted the same way.
2. **The app's suggested sizes (D28) narrowed the lens, and were applied to every option.** A suggested "medium close-up" landed on a group camera. Now only a size the user chose, in the panel's words or the shot list, may narrow the lens. A suggestion only widens it, and its words still go into the prompt.
3. **Suggestions ignored who is in frame.** Group moments now get group-sized shots. With three or more in frame, a continuing conversation is a medium shot (not over-the-shoulder) and a big moment is a medium shot with a push-in. The "not the same size twice" rule only steps closer for one or two people.
4. **The two-shot swung round to cut others out** (D27), which changed the background. It now stays square-on, with others nearby allowed at the edges ("some of Chase"); it swings only when that clearly helps.
5. **Gestures and walking away.** A gesture is now aimed at the person the subject is looking at ("Chase's gesture is aimed at Jade"). Someone walking away from a person they're still reacting to has their body walking away and their head turned back over the shoulder, with any gesture thrown back. A middle-finger gesture is spelt out. These go in picture and video prompts (`gestures.ts`, `aimDetail`).
6. **Lens millimetres** now come from the long-side angle in both orientations.
7. **Room size**: Paul's venue name ("launch-party venue") was read as a hall (18 × 22 m), which made the venue look bigger. That is the guess, not his venue; he can set the real size on the venue page.
8. Layout rules are now version 11. Tests: `tests/portraitShots.test.ts` (a portrait group scene keeps everyone in frame whatever the suggested size), plus updated two-shot tests.

Lesson: the D27–D28 tests were all landscape. Tests now cover portrait, and a replay of the user's saved scene is part of checking a change to cameras.

## D31 — Edge people, walking in, eye lines, light, and a portrait viewfinder (2026-11-10)

From Paul's second run of Jade's Entrance after D30 (replayed from his saved data).

1. **People partly in the frame.** The camera reading used each person's middle only. Nina, one degree outside the edge in panel 4, counted as out of the picture, and the prompt then said "Nobody stands anywhere else". The same happened to Chase in the panel 6 two-shot. A body is about half a metre wide, so someone whose middle is just past the edge now counts as partly in the picture (`SeenActor.partial`).
   - The prompt lists them in the left-to-right order "only partly in the picture, cut by the left/right edge", and adds "do not leave anyone out".
   - The picture check allows them but doesn't require them (`PictureExpectation.edge`, on its own line).
   - They are never chosen as the over-the-shoulder foreground.
2. **Walking in over several panels.** Panels 1 ("enters") and 2 ("walks through the crowd") both put Jade on the same arrival spot, at the same distance. Someone still arriving in the next panel now moves on along their path: entering, then a new "crossing" mark halfway to their place, then approaching. Cameras and gaze treat "crossing" like the other arrival marks.
3. **Eye lines.** "Looks at Jade" alone let GPT turn faces to the lens (the check caught this on 4 and 5). Prompts now add which side of the picture each look goes to, from the floor plan: "Chase looks to the right of the picture, at Jade". Panel 11's "Chase could look more to his right" is covered by the same line.
4. **The same light in every picture.** Panel 3 came out much darker. The venue description's lighting sentences (festoon lights, uplighting, haze; not time-of-day words or the screen) now go into every picture prompt: "Lighting, identical in every picture of this scene … not darker, not brighter."
5. **Bag hand.** The prompt now spells out the mirror: a bag in someone's left hand is on the right of the picture when they face the camera, and on the left when they are seen from behind.
6. **The viewfinder was landscape in a portrait project.** On the floor plan it drew 16:9, using the portrait lens's long-side angle as if it were the width. It showed about 70° of the room and the 360° view (bar on the left, screen on the right), while the pictures correctly get the narrower portrait slice (about 42°, screen wall). The viewfinder now has the video's shape and the real angle across its width, so it shows exactly what the pictures get.
7. Layout rules are now version 12. Tests: edge people, the crossing mark, lighting (`tests/portraitShots.test.ts`).

Explained to Paul rather than changed:
- In panels 9 and 10 the GLOWVANE banner behind Chase and Marcus is where the floor plan puts it (back-left from the front cameras); 3, 7 and 11 missed it, and the check flagged that.
- Looking at the screen wall, the bar is on the left (his venue description says so too).
- The prop named "champagne flutes" is described as a display plinth, which muddles the check's wording; renaming it fixes that.
- The room is still the guessed 18 × 22 m hall until he sets the real size.

## D32 — Props can be renamed or removed after positions are approved (2026-11-10)

Paul's floor plan had a prop named "champagne flutes" whose description was a display plinth, and a "GLOWVANE illuminated logo backdrop" his venue doesn't have. Both came from the auto-filled setting. Once positions were approved, prop names were read-only and props couldn't be removed, so there was no way to fix either. The picture check kept failing on both: it looked for flutes standing on their own, and for a logo banner that GPT, with no logo anywhere in the venue pictures, often didn't draw.

- Each prop in the setting now carries a reference to its floor plan item (`KeyProp.ref`).
- With positions approved, a prop can be renamed: the plan item keeps its place and takes the new name; a change of capitals alone keeps the plan's name.
- A prop can be removed: it leaves the floor plan. This only happens when the list carries plan references, so an older list can't remove anything by accident.
- The setting card's hint says so. Tests are in `tests/story.test.ts`; the browser test now expects renaming to be allowed.

## D33 — Bag hand, walking off towards the way out, eye contact over the shoulder, two-shots in a group (2026-11-10)

From Paul's third run of Jade's Entrance.

1. **Bag hand.** Jade's bag kept swapping hands (3 and 8), even with D31's mirror note. When a character's description says which hand (e.g. "carries a tan satchel in her left hand"), every picture now says which side of the frame the bag shows on, given which way they face: "Jade's satchel is in her left hand, so it shows on the right of the picture (facing us)" ("Carried: …; never swap hands between pictures"). Jade's description doesn't say which hand yet, so Paul needs to add it. This works for any item a character holds or wears on one side, not only bags, for every character: "phone in his right hand", "guitar over her left shoulder", "watch on his left wrist" (`carriedItems`, with tests). All D30–D33 fixes are general rules from the plan, the camera and the words; none are fitted to one project.
2. **Walking off.** In 11 Jade stood with crossed legs. Walking away now heads for the venue's way out (a view named entrance, exit, door, lobby or foyer), placed from this camera ("behind the camera, so walking towards the camera and past it"), caught mid-stride with legs apart and never crossed, with the head turned back (`exitFrom`, `aimDetail`).
3. **Eye contact with the over-the-shoulder person.** In 5 Chase didn't look at Jade. Looking at the foreground person is next to the lens, so the eye line now says so plainly: "Chase looks at Jade's face, Jade being the person in the foreground with their back to us: his eyes meet hers, to the right of the picture, never into the lens."
4. **Two-shots in a group.** In 6 the two-shot camera stood about 1.5 m from Jade, so she was just beside the lens and missing. The camera now steps back until nobody near it is left just out of frame, and anyone standing right by the pair (within 1.6 m) is kept at least at the edge. It prefers stepping back to a lens wider than 60°. In Paul's scene, panel 6 now has Chase at the left and Jade at the right edge.
5. **Panels 1 and 2 at the same distance**: panel 2 was still the approved picture from the old layout (drawn at the arrival spot); its new halfway-across camera needs a redraw. Nothing to change in the app.
6. Layout rules are now version 13.

## D34 — The blocking frame: GPT finishes the shot instead of imagining it (2026-11-10)

Paul: positions, direction of travel, held items (which hand) and the 360° background must be right every time; fixing them one picture at a time would never end. The cause was structural. GPT got the background, a separate layout sketch, character pictures and a long description, and had to compose the shot in its head, so position, direction and background were described rather than given.

1. **The blocking frame** (`blockingImage.ts`, `/api/blocking/[shotId]`) is the shot itself, built before anything is drawn:
   - the 360° background this camera sees, laid out at the picture's size with the horizon where the camera puts it (`backgroundForFrame`), and a soft blurred continuation beyond the view pictures' height;
   - a pale stand-in for each character at their exact place and size, labelled with their name and FACING CAMERA, BACK TO CAMERA or SIDE-ON facing left/right (a nose shows side-on, eyes show facing us). Far figures' tags sit above their heads, and tags never overlap;
   - an orange "walking this way" arrow on the floor for anyone moving: arrivals head for their place, someone walking off heads for the way out (`movesFor`);
   - a yellow tag on the correct side of the picture for anything held in a hand, on a shoulder or on an arm, mirrored for someone facing us;
   - the key props outlined in place;
   - the venue's own balconies and drops are left to the background; areas the cast stands on are outlined.
2. **Drawing** sends the blocking frame first, as the picture to finish, instead of the separate background and sketch. The prompt opens with `blockingInstruction`: image 1 is this shot; each stand-in becomes the named character exactly there, that size, facing that way; walk along the arrow; held items where the tags are; room, background, light, camera, angle and lens unchanged; remove every outline, label, arrow and tag; other images are only for how people and props look. On the by-hand route the frame is the first attachment.
3. **Held items from reference pictures** (`heldItemsServer.ts`). Which hand holds the bag, phone or drink is read once from each character's approved front picture with the text model's vision, and kept with that version (redone if the picture changes). The model only reports which side of the picture each item is on; the character's own side is worked out by rule, because a front picture is a mirror. Descriptions win where both name the item, and description parsing now finds the item however many words describe it.
4. **The check** compares with the blocking frame, and asks where each held item is in the picture. The side is judged by rule ("Jade's satchel is on the right of the picture; it belongs on the left").
5. **Targeted corrections.** A picture that fails its check is edited, not redrawn: image 1 is the failed picture, image 2 the blocking frame, then the references. "Fix ONLY these problems and change nothing else." Up to twice, then it's shown with what's still off (`correctionPrompt`).
6. All of this is general: geometry from the floor plan and camera, words from the venue, characters and panels. Without a 360° view (fewer than two venue pictures) the app falls back to the layout sketch as before. Tests: `tests/blocking.d34.test.ts`; the browser test now expects edit-based corrections.

Honest limit: an image model still can't be forced. This gives it the composition as a picture to keep rather than words to interpret, and catches and corrects what slips through.

### D34a — Held items: one answer per item, sides from positions (2026-11-11)

Paul's panel 1 still had Jade's bag in the wrong hand. The reading of her reference picture had said "tan leather handbag, right hand" (the model mixed up its own left and right), while her description says "satchel … in her left hand". Because the two names differed, both were kept, so the frame had tags on both sides and the check passed either way.
- Different words for the same kind of thing (bag/handbag/satchel/purse…, phone/smartphone, glass/flute/drink, watch/wristwatch…) now count as one item, and the description wins (`itemGroup`).
- The reference reading no longer asks for left or right. It asks for positions across the image (the item's and the face's, 0–100), and the character's own side is worked out by rule.
- Readings made the old way are ignored and redone (`HELD_READ_VERSION` 2).
- The check matches held items by kind of thing, so "handbag" on the wrong side fails a "satchel" expectation.

### D34b — The reference picture decides the hand; walking spelt out; corrections must show (2026-11-11)

Looking at Jade's reference picture: the satchel is on the left of the image, so it is in her RIGHT hand, since she faces us. Paul's description said "in her left hand", which is the side of the picture, not her hand. That mirror is what had been catching GPT, the check and the description alike. D34a made the description win, so the frames tagged the wrong side and GPT faithfully followed them (Paul: "GPT followed your image refs").
- The reference picture now wins on which side; it is also what GPT copies.
- Where a description disagrees, the storyboard shows a "Which hand holds what" warning with the correct wording (`heldConflicts`). Readings are made when the storyboard opens.
- Walking: a "Walking:" line in the prompt says which way across the picture and whether away from or towards the camera, and which side of them we see, because GPT turned the halfway-across walker to face the lens despite the frame.
- Corrections: a hand fix now says move it from this side of the picture to that side, into the other hand, leaving the first hand empty. Every correction must be visibly made; returning the same picture is not acceptable.

### D35 — Positions per panel: one floor plan, stepped panel by panel (2026-11-11)

The scene's floor plan says where everyone starts, but a scene moves: someone walks off in panel 4, a prop is taken away, someone turns. Paul wanted to set that per panel, in one place, stepping through like a music player: ‹ Scene plan › ‹ Panel 1 › ‹ Panel 2 ›…

- **The panel stepper** on the floor plan page (`PlanEditor.tsx`): arrows and numbered chips step from the scene plan through every panel. The address keeps the step (`?panel=4`), and each panel on the storyboard links straight to its own step ("Positions for this panel").
- **On a panel**, the plan shows that panel's positions and only that panel's camera, with its camera view and what it sees in words. Drag anyone to where they are in this panel; click someone and drag the blue handle to turn them (or use the facing slider; "auto" faces the others as before). "Walks during this panel" adds an orange arrow to a ring you drag to where the walk ends; "Walks off" aims it at the venue's way out (a view named entrance, exit, door…), or else sideways out of the camera's sight, up to 6 m. Props can be dragged for the panel, or taken away and brought back.
- **Carrying on.** Whatever is set on a panel carries on to the panels after it until it's set again ("this panel only" stops that). A walk carries its end spot; a set facing carries on, a walking direction doesn't. A panel whose own words move someone (an arrival or crossing mark, D19b) takes over from what was carried. Carried positions are worked out again from scratch whenever a panel is saved, moved or deleted, or gains a mark (`carryBlocking`, `recarry`), so clearing a placement clears what it carried. The ring shows where each placement comes from: black ring set here, dashed carried, amber the panel's words; faded people are in the room but not in the picture.
- **Data.** Each shot keeps `spec.blocking`: people by character id, props by `prop:` and the prop's id, each with `at`, optional `to`, `facingDeg`, `only`, `gone`, and `by` ("you" or "carried"). `planForShot` applies it, so the blocking frame (D34), the camera choice, the layout sketch, the picture prompt, the check and the video prompt all see the panel's positions. Changing the room size moves these positions with everything else.
- **Words.** The video prompt says how far someone walks during the clip and where the walk ends as this camera sees it ("…and out of the picture on the left", "away from the camera, ending on the right of the picture"). The picture prompt's props come from the panel's plan, so a prop taken away isn't asked for.
- **Locks.** Panel positions can be saved while the positions are approved (the cameras are then chosen again to see the new places), but not while the cameras are approved: use "Change cameras" first, as for changing a shot (D28).
- General for any scene: nothing here knows about any one story. Tests: `tests/blocking.d35.test.ts`; browser test: stepping, walk off, a prop taken away, carry to the next panel, save, storyboard links.

A different place is a different scene: the kitchen, the stairs and the bedroom are each a scene with its own venue, floor plan and props, and the characters' references keep them the same across all of them.

### D36 — The app sets each panel's positions from its words (2026-11-11)

Paul: the app does the heavy lifting. The user describes the scene; the app reads it and builds the storyboard, using the same scene planners the user can then adjust. And these tools only matter if they make the pictures consistent.

So the per-panel positions (D35) are now filled in by the app from each panel's words, the same way a user would set them on the panel stepper (`panelWords.ts`, `blockingFromWords`):
- **Leaving**: "walks off", "storms out", "leaves the kitchen", "heads for the door", "goes upstairs", "turns to leave". They walk to the venue's way out (a view named entrance, exit, door, hall, stairs…, or the one named: "heads for the stairs"), and are gone from later panels (not drawn, not in the frame, not in the prompts) until a panel shows them again.
- **Going somewhere**: "walks over to the window", "crosses to the sofa": a walk to beside the prop, or to near that wall of the room. "Walks over to Mia", "joins Ben": a walk to beside them. "Steps closer": half a metre towards their partner.
- **Being somewhere**: "sits on the sofa", "lies on his bed", "gets into bed" puts them on it; "stands by the window", "waits at the bar" beside it.
- **Turning**: "turns to Chase", "facing Chase", "turns to the window", "turns away (from Ben)". A walk always faces the way it goes.
- **Props in hand**: "picks up the glass", "takes out his phone" puts the prop in their hands: it goes where they go, in the frame, and the picture prompt says "has the phone in his right hand" (the free hand: the right, unless the right already holds something they always carry). "Puts it down on the bar" sets it down there.
- **Who does it**: the name just before the verb ("as Aron walks off"), else the name starting the sentence or clause ("Jade, fuming, gives Chase the finger and turns away": Jade), else whoever did the last thing (she, he, and).
- **Your changes win.** The app's placements (`by: "app"`, with what it read in `why`) are worked out again whenever the words change, the storyboard is saved, the positions are approved, or a panel's positions are saved, around anything you've set. On the floor plan they show with a teal ring and "from the words: walks off"; "Not this: keep them where they were" makes it yours. Arrival marks (D19b) still handle arriving.
- **Cameras**: no camera stands on, or within 0.9 m of, the path of someone walking during the panel, so nobody walks into the lens.
- **Existing scenes**: layout rules 14. The storyboard offers "Update the layout", which reads the words, approves the positions where they are and chooses the cameras again.

Everything feeds the blocking frame (D34): where each person stands, which way they face, the walk arrow, who isn't there, and what's in whose hand are drawn into image 1 for GPT to finish, and checked afterwards. That's how the plan makes the pictures consistent rather than just describing them. All rules are general; tests use made-up scenes (`tests/panelWords.d36.test.ts`), replayed on Paul's Jade's Entrance: Jade faces Chase in panel 4, steps closer in 7, walks off to the entrance in 11.

### D37 — Posture carries on from panel to panel (2026-11-11)

Paul: "Aron is lying on his bed… picks up his phone… re-reads the text." Next panel: "He is upset, puts his phone down and stares at the ceiling." Nothing says he moved, so he is still lying. But "Aron sits up…" changes it. Posture must carry on unless the words change it.

- **Read from the words** (`posturesFromWords`, `panelWords.ts`): lying ("lies on his bed", "is lying down", "lies back", "gets into bed", "curled up on the sofa"; not "lies to her"), sitting ("sits up", "sits on the edge of the bed", "seated at the table"), standing ("gets up", "stands up", "gets out of bed", "rises", "jumps to his feet"), kneeling and crouching. The last one in a panel wins for each person, worked out with the same who-does-it rules as D36. "The phone sits on the desk" is a thing, not a person.
- **Carried on** to the next panels until the words, or you, change it. What they lie or sit on is kept ("the single bed") and named in the prompts.
- **Walking means standing**: someone walking in a panel is on their feet in the picture; "walks to the sofa and sits down" ends sitting, and that carries on.
- **The scene setting** can start everyone off ("sitting round the kitchen table").
- **Stored per shot** (`spec.posture`, with by app/carried/you, where it came from, and the posture before when it changed), worked out with the per-panel positions (D36) every time the words or positions change. You can set a posture on any panel with the stepper's posture control; it carries on from there ("back to the words" undoes it).
- **Everything uses it**:
  - the blocking frame: seated, kneeling and crouching stand-ins are shorter, and someone lying is drawn flat on what they lie on, labelled "LYING ON SINGLE BED";
  - the picture prompt: "Posture: Aron is lying on the single bed, still lying as in the panel before: he has not got up" or "Aron has just sat up and is sitting on the single bed now (he was lying before)";
  - the video prompt: "Aron stays lying on the single bed throughout; he does not get up" or "Aron sits up on the single bed during the clip, from lying";
  - the camera: a carried "lying" counts, so "stares at the ceiling" while still lying gets the overhead camera (D26);
  - the floor plan's viewfinder draws seated and lying people;
  - the picture check asks each person's posture and a wrong one becomes a correction ("Aron is standing; Aron must be lying on the single bed").
- General for any scene; tests use Paul's two examples with made-up names (`tests/posture.d37.test.ts`).

### D38: Only what improves consistency, continuity or the finished video (2026-11-11)

Paul: "I want to be careful not to build complexity into the app that is not needed. We only want to add enhancements that improve consistency and continuity and improve the viewing experience of the end product." This is now the test for every change, written into `CLAUDE.md`. Each change must name the visible failure it fixes and how it reaches the generation: the blocking frame, a prompt line, the camera choice or the picture check.

### D39: Changing who stands where, in words, from "Need to change something?" (2026-11-11)

Paul: the app does the work, so the planner should only appear when the user needs to change something, inside "Need to change something?", and the user should be able to write the change and see the planner adjust: "move Jade closer to Nina and have Marcus walk off to the right".

The D38 test: the visible failure is a person in the wrong place, facing the wrong way or in the wrong posture in a picture; the fix reaches the generation through the blocking frame the picture is redrawn from.

- **On the storyboard**, "Need to change something?" now asks "Is anyone in the wrong place, facing the wrong way or in the wrong posture?". An answer opens that panel's floor plan with the words already applied: the plan, this panel's camera view and what it sees, and "Done: Jade: closer to Nina; Marcus: walks off to the right of the picture (this panel only)", or what wasn't understood. More can be typed there, or people dragged, then "Save and redraw the picture" saves the positions and redraws the picture fresh from the new blocking frame (with any other changes asked for). The separate "Positions for this panel" link on each card is gone.
- **The words** (`changeWords.ts`): move/put/bring someone closer to, next to, or further from someone; to the left or right, nearer the camera or further back (as the picture shows them, from the panel's camera); to the other side of a prop or person; swap two people; turn someone to face someone or something; someone should be sitting, lying…; walk off to the left or right (out of the picture on that side, for this panel only); take a prop away. Anything else goes through the panel-word readers (D36, D37): "sits on the sofa", "walks to the bar".
- **Carrying on**: a change carries on to the next panels unless "This panel only" is ticked, except a walk-off, which is for its panel only (later panels follow their own words).
- **Cameras stay as they are**: saving a panel's positions no longer re-chooses cameras and works while the cameras are approved, so fixing one picture never moves another panel's camera.
- **Simpler card** (D38): on each person, only "This panel only", "Undo this change" and, for the app's own placements, "Not this". The facing slider, walk checkbox and walk-off button are gone; words, dragging and the turn handle do those. The floor plan page keeps its panel stepper, with the same words box.
- Tests: `tests/changeWords.d39.test.ts`; browser test on a copy of Jade's Entrance: the change opens panel 5's plan with both changes applied, a second typed change, save, the picture redrawn, positions saved.

### D40: An ⓘ beside every box whose words the app reads (2026-11-11)

Paul: where the user writes something to get a result, put an information icon that shows the words the app recognises, so the words used are read correctly.

D38 test: words the app can't read leave people, postures, props or cameras wrong in the picture; the guides help the words reach the floor plan, and so the blocking frame and prompts.

- **The guides** live in one file (`wordGuides.ts`): who stands where (the change request and the planner's box), what happens in a panel (panel words, the draft panels and the story box), where they are (scene setting), describing a prop (sizes and kinds), describing the venue (kind of place for room size, light, balcony or stage, the way out) and which hand or shoulder (wardrobe). Each lists example phrases by group and a short tip.
- **Always true**: `tests/wordGuides.d40.test.ts` runs every example through the part of the app that reads it (the change reader, panel words, arrival marks, postures, gaze, gestures, camera words, setting levels, prop sizes, room kinds, lighting, exits, held items), plus phrases each check must reject. Change a reader and a guide that no longer matches fails the build.
- **The ⓘ** (`WordsHelp`): a small "i" beside the box's label; click for the note, Escape or clicking elsewhere closes it. Only on boxes the app itself reads, not on free-text changes that go straight to GPT, and not on the shot picker (fixed choices).
- **GPT writes panels in these words too**: the story-to-panels request now asks for plain wording of who moves, sits, lies down, gets up, turns or leaves, naming them each time, with examples, so panels made from a story are read correctly.
- Also: "put Ava on the sofa" now means sitting on it.

### D41: Fewer and lighter corrections (2026-11-11)

Paul's OpenAI spend was about $0.088 (7p) a picture and about 2.2 pictures a panel: a full run of Jade's Entrance cost around £1.60 rather than the 50p it used to. His week: image output 47% of spend, the reference pictures sent in 37%, prompt text 12%, checks 5%. The picture check and its automatic corrections (D34) made each panel up to three full-price image calls, each sending the blocking frame and every reference again.

- **One automatic correction**, not two. If the picture still doesn't match, the panel shows what's wrong with a **"Try one more fix"** button (about 7p); otherwise redraw it or change it.
- **A correction sends only what it needs**: the picture to fix, the blocking frame, and the references of the people and props its problems name (`correctionRefs`). "Jade's satchel is in the wrong hand" sends Jade's references; "the room is the wrong way round" sends none. The picture being fixed already shows everyone else correctly.
- Consistency: unchanged for anything the check finds. The check still runs after every picture and every fix, and the problem's own people still get their references.
- Expected saving, in Paul's numbers: a panel that fails its check now costs at most two pictures automatically instead of three, and each fix sends 2 to 3 pictures instead of 7 to 8. Roughly a third off a full run.
- Tests: `tests/corrections.d41.test.ts`; browser test: wrong once → one automatic fix sending 2 pictures instead of 4; wrong twice → stops at 2 pictures and offers "Try one more fix", which fixes it.

### D42: Nobody who belongs in the picture is moved out of it (2026-11-11)

Paul moved Jade to the right on panel 1's planner (via "Need to change something?"), and the redraw put her on the left. Cause: the drag took her out of the panel's camera view. The blocking frame had no stand-in for her, but the prompt still said she was in the picture, so GPT placed her where it liked, and the check passed because it only checks who the camera sees. His words, "direction wrong with jades approach", weren't understood.

D38 test: the visible failure was Jade on the wrong side; the fix reaches the camera choice and so the blocking frame.

- **The camera follows** (`aimToInclude`, `aimPanelCameras`): when a change leaves someone who must be in the picture outside the camera's view, or cut by its edge, that panel gets its own camera ("Wide (P1), turned"). It stays where it stands at the same height and tilt, and turns as little as will bring them in, keeping everyone still in the shot. If that can't be done, it uses a somewhat wider lens (up to 60° across). If even that isn't enough, it keeps just those who must be in the picture. Other panels' cameras, approved or not, are never touched. Someone near the edge but inside the frame doesn't move the camera.
- **You see it before saving**: the planner shows the turned camera and the camera view, and says "Jade is outside the camera's view here, so this panel's camera turns to keep everyone in the picture… To keep the camera, move them back into the blue area instead."
- **Words**: "Jade comes in from the right" (or left) places her well over on that side of the picture, inside the frame, at the same distance. "Move Ben to the left/right" now stops at the edge of the frame instead of pushing someone out. Changes are read against the panel's own camera, the one the picture was drawn with.
- Added to the ⓘ guide; tests in `tests/changeWords.d39.test.ts` and `tests/aim.d42.test.ts`; browser test of Paul's case on a copy of Jade's Entrance: drag out of view → warning and turned camera → saved with Jade in view, no warning after.

### D43: Move one panel's camera from its planner (2026-11-11)

Paul tried to move the camera in a panel's planner and couldn't: it was fixed, and the only way was the whole scene's cameras after "Change cameras", which unlocks every panel's camera at once.

D38 test: a camera in the wrong place for one picture is a visible failure; the fix reaches the camera and so the blocking frame.

- In a panel's planner (from "Need to change something?" or the floor plan's panel stepper), drag the camera to move it, or its white handle to aim it. The camera view follows as you drag. "(moved, not saved yet)" shows until it's saved.
- It's for this panel only: saving gives the panel its own camera ("Wide (P1), for this panel"), or changes the one it already has. A shared or approved camera is left exactly as it was, and no other panel changes (`panelCamera`, shared with D42's turned cameras).
- Anyone who must be in the picture is still kept in view (D42): if the moved camera leaves them out, it turns just enough, and the planner says so.
- The whole scene's cameras are still set on the floor plan page after "Change cameras", for re-shooting the scene.
- Tests: `tests/aim.d42.test.ts` (own camera where you put it; shared camera and other panels untouched; moving again reuses it); browser test on a copy of Jade's Entrance: drag panel 1's camera, view updates, saved as its own camera, panel 2 unchanged.

### D44: Seeing and changing someone's approach (2026-11-11)

Paul wanted Jade to approach the group from a different angle in panel 1. He moved Jade and the camera, typed "the angle jade approaches the group", got "Not understood", and felt "Show it on the plan" did nothing. The planner didn't show her path to the group at all, so the angle couldn't be seen, and the camera had to be placed by hand.

D38 test: an arrival from the wrong direction is a visible failure; the fixes reach the blocking frame (her start and walk arrow) and the camera choice.

- **Her path is drawn**: on a panel where someone arrives, crosses or approaches (D19b), an orange dashed arrow runs from where they start to their place with the others, labelled "Jade walks to the group". Dragging her start moves the arrow, so the angle of approach is what you see. This is the same walk the blocking frame draws for GPT.
- **"Let the app place the camera"** on the panel: the app chooses this panel's camera with the same film rules it uses for the whole scene, from where everyone is now (for example behind or beside someone arriving, on the scene's side of the line). It says what it chose and why. Saved as the panel's own camera (D43). Left and right in typed changes are as the picture shows them, so a camera placed afterwards can put the same person on the other side of the picture.
- **Words**: "Jade approaches the group from the left" (and "approaches Ben from the right") is understood.
- **When words change nothing**, the planner now says "Nothing changed. The app couldn't tell who should go where from …", and offers wording that works with the names used (e.g. "Jade comes in from the right", "Jade approaches the group from the left") as buttons that apply it.
- Tests: suggestions are all understood words (`tests/changeWords.d39.test.ts`); browser test on a copy of Jade's Entrance: Paul's words → "Nothing changed" with suggestions → suggestion applied → path drawn → app places the camera → saved as panel 1's own camera with Jade in view.

### D45: The path you can see, and nobody drops out unnoticed (2026-11-11)

On Paul's real panel 1 the orange path was drawn but he couldn't see it: thin, dashed, and running along the dashed amber line of action. Chase dropped out of the redrawn picture because the camera Paul moved left him just outside the frame; panel 1's "in frame" list is only Jade, so nothing kept or flagged him, and the check passed.

- **A path you can see**: arrivals' paths and walks are now a bold solid orange arrow ("Jade's path to the group"), and the line of action isn't drawn on a panel's planner, only on the scene plan.
- **Nobody drops out unnoticed**: if someone who was in the panel's original shot isn't in the picture with the camera as it is now (moved by you, or turned), the planner says so: "Chase was in this panel's original shot but isn't in the picture with this camera. Use “Let the app place the camera”, or move the camera so they're in the blue area."
- On Paul's own data, "Let the app place the camera" for his positions gives a wide shot with Chase, Marcus and Nina on the left and Jade on the right walking to them; the warning then goes. Browser test on a copy of his scene.

### D46: One form for changing a panel (2026-11-11)

To move Jade on panel 1, Paul had to type something into "Is anyone in the wrong place…" just to reach the planner, move her, then delete the words. He asked for "Need to change something?" to open one form with the planner showing and the other changes below it, and a single Submit.

D38 test: no new feature. The same planner (D39) and the same picture changes reach the generation as before (the blocking frame and the change prompt); this only takes away a step that made people type words they didn't mean.

- On a panel that has a camera, "Need to change something?" opens "Change panel N": that panel's planner on top (drag people, the camera or the path, or type a change into it), then "Anything else about the picture?" with the other questions (what else should change, anything else, pictures to show what you mean). The separate "who stands where" box is gone from this form, because the planner is it.
- One "Submit changes" bar at the bottom, pinned on screen as you scroll. It stays disabled until something changes. The planner's own Save and Cancel are hidden in this form.
- **Positions or camera changed**: they're saved for this panel (and carried on as before, D35), then the picture is redrawn fresh from the new layout, with any other changes added to the prompt ("follow the layout exactly, not any earlier picture").
- **Only a picture change**: the current picture is edited, as before.
- Cancel closes the form and draws nothing. Panels with no camera yet keep the plain form.
- Browser test on a copy of Paul's scene: one click opens the planner with no typing; no separate place box; Submit waits for a change; no planner Save inside; moved positions → one fresh redraw; picture-only change → edit of the current picture; Cancel → nothing drawn.

### D47: Nobody drops out of a panel's shot, and the scene's own logo is allowed (2026-11-11)

Paul redrew panel 1 with the new form. Jade came out where his layout put her, but Chase was missing again and the GLOWVANE logo was a new design (a white sunburst, where earlier pictures had a dark backdrop with a gold "G").

What happened, from his data:
- **Chase**: panel 1's own camera (the one Paul had moved) has Chase about 3° past the left edge. The planner warned, but nothing stopped it, so the request said "Exactly 3 people", and the check passed because panel 1's "in frame" list is only Jade.
- **The logo**: the last line of every picture request said "No text, no logos", while the props asked for a "GLOWVANE illuminated logo backdrop". The fresh picture left the backdrop out, the check flagged it, and the correction added one with a logo it made up. The backdrop has no picture and its words don't describe the logo, so every picture has had a different one (four different logos in five pictures).

D38 test: a person missing from the shot and a logo that changes between pictures are visible failures. The fixes reach the camera choice, the prompt's last line, and the prop's reference picture.

- **Keeping everyone in the shot**: whoever the panel's original camera has in the picture (where everyone is now) is kept in.
  - First the camera turns, keeping its place and lens, when a turn is enough. This shows live on the planner, as D42 does for the people who must be in it.
  - When a turn isn't enough, the app uses its own camera for the panel that has everyone in it, the one nearest where the camera was, so the angle chosen stays as close as it can (`nearestKeeping`). In the change form this happens as it opens, with a note: "Chase wasn't in the picture with this camera, so the app moved it to keep everyone in." On saving, it's applied to any panel still missing someone, and the panel card says what was done.
  - Only when they're just past the edge (in front of the camera, at most 15° outside the frame). A camera turned right round, with the group behind it, or framed tight on purpose is left as set. The planner says who isn't in the picture and offers "Keep everyone in".
- **The scene's own logo**: when a prop carries a logo or lettering (logo, sign, banner, poster, lettering, wordmark, billboard, placard, menu board), the last line of the picture and video prompts says "No other text or logos: the only lettering and logo are on the <prop>, exactly as described" (or "as in its attached picture"). Scenes without one keep "No text, no logos" (`signage.ts`).
- **A logo needs a picture**: a prop with a logo or lettering but no picture is flagged on the storyboard ("Logos and signs: … GPT makes it up and it comes out different in every picture") and next to the prop in the scene setting. The picture is sent with every panel picture the prop is in, as for any prop (D19c), and the check compares against it.
- Tests: `tests/signsAndKeep.d47.test.ts`. Browser tests on a copy of Paul's scene:
  - opening panel 1's form moves the camera to keep Chase in and says so, and the request has all four people;
  - the request no longer forbids the logo;
  - the sign notices show on the board and in the scene setting;
  - a camera turned round on purpose is left alone, with "Keep everyone in" offered;
  - D46's form test still passes.

### D48: The room at its real depth in every picture (2026-11-11)

On Paul's panel 1 the GLOWVANE backdrop came out much closer than the plan puts it, with the group drawn about 2.5 times bigger than their stand-ins.

What the app sent GPT, rebuilt from his data:
- **The far wall was drawn too near.** The 360° background puts each venue view on the ring as if it spanned 90° from the middle of the room. GPT drew the bar view from a few metres away with a narrower lens. In the frame, the bar's foot was where a wall about 9 m away would be, but the plan puts it 18 m away: right behind the group (8 m). The backdrop (11 m) had nowhere to be but in front of the bar, next to the group, and the bar view's own tables and bottles set a scale that made the group grow.
- **"Full shot" against a frame that cut her feet.** Paul's camera, about 2.5 m from Jade, cuts her at the ankles in the 2:3 picture (a 2:3 picture is a little shorter than the 9:16 frame it was designed for). The words said "the whole body head to toe", so GPT moved the camera back and tilted it down, and squeezed the room up behind her.

D38 test: things at the wrong distance are a visible failure in any scene with a 360° background. The fixes reach the blocking frame and prompt lines.

- **Each view measured once**: the vision model reads where each view picture's eye level is and where its floor meets the far wall (`calibrationPrompt`), kept on the venue with the picture it was measured on. This runs the first time the ring is built after a view changes, about 1p a picture.
- **At the room's scale**: a view whose far wall is drawn nearer than the room puts it is made smaller on the ring, around its eye level, so the wall's foot lands as far below eye level as the room's size says (`viewScale`).
  - It is only ever made smaller, never bigger (never below a third of the ordinary fit), so a doubtful reading can't blow a picture up.
  - Around it, and over the view's own open floor and the tables standing on it, a soft continuation of its colours, so the layout's people and props stand on a plain floor.
  - Without a GPT link, or when a reading can't be used, the ring is as before.
- **Sizes in words**: the request says how much of the picture's height each standing person fills ("head to toe about 17% of the picture's height", or "from the head down past the bottom edge"), and each prop 1.5 m or taller ("about 19% of the picture's height"), from the same geometry as the frame (`pictureShare`).
- **The shot the picture really gives**: when the shot is a full shot but the picture cuts the main person's feet, the request says so: "full shot, but the bottom edge cuts Jade at the ankles … do not move the camera back or tilt it down". When the picture cuts them higher, the size is named for what it is, for example "medium long shot" (`framedSize`, `withSize`). Video prompts are unchanged: the 9:16 frame does show the feet.
- Tests: `tests/backgroundDepth.d48.test.ts`. On a copy of Paul's scene:
  - the frame rebuilt with readings of his four views puts the bar's foot behind the backdrop, which is behind the group;
  - the four views are measured once and kept;
  - the request carries the sizes and the ankle-cut framing;
  - D47's browser test still passes.
- Still to judge on a real picture: whether GPT now keeps the depth. If not, the next step is to make the 2:3 picture show the full height of the 9:16 frame, rather than adding more words.

### D49: Measure the picture, one set of facts, and a way to test (2026-11-11)

An independent ChatGPT review of the picture pipeline (pack v1.1, `video-production/review`) concluded: keep all five consistency tools; give them an order of authority (plan and camera, then image 1, then references, then the room pictures, then words); stop the request contradicting itself; and make the app measure whether a picture matches the plan rather than adding instructions. Paul approved test plan v0.1 (B1 to B4) with ChatGPT's four refinements. D38 test: panel 1 was drawn with the group about 2.5 times too big and still passed as "matches the layout", and its request contradicted itself on the bag hand, the lighting and the logo. The fixes reach the picture check, the request text and the correction.

- **B1, a measured check.**
  - The vision model now also reports, for each main person, a box round their visible body, the top of their head, and their feet (or "hidden" or "below the bottom edge"). It also says whether the room's upright lines lean.
  - The app projects where each person should be from the plan, using the same geometry as image 1 (`pictureXY`), and compares:
    - **size:** head-to-feet height between 0.67 and 1.5 times the plan, for standing people whose whole height should show;
    - **place across:** within 20% of the picture's width;
    - **eye level:** everyone's heads shifted together by more than 10% of the height (6% if the upright lines lean) means the camera was tilted or moved;
    - **framing:** feet shown when the plan cuts them at the bottom edge means the camera moved back.
  - Anything it can't see (feet hidden, no heads) is listed as "not measured", never counted as a pass.
  - Results are given in three areas, **blocking**, **characters' look** and **room and props**, each passed or failed on its own. A geometry failure fails the picture however good it looks.
  - Replaying panel 1's oversized picture with measurements read off it, the check fails it. It finds Chase about 2.9 times too big, Nina 2.5 times, and heads 29% too high. A picture that follows the plan passes.
- **B2, a wrong composition is redrawn, not edited.** Size, eye level, framing and place-across failures are drawn again from image 1, with what went wrong added to the request. Edits stay for local things: a bag, clothes or a missing prop. The panel's button then says "Redraw it from the layout".
- **B3, one set of facts, a full or short request.**
  - The full and short requests are built in the same pass from the same values (`panelPrompt` returns both; the short one only when image 1 is a blocking frame).
  - The short one has image 1's job, what the references are for, who and in what order, walking, held items, sizes, props, what to keep, the moment, the camera, one light and the text rule. Panel 1's full request is about 10,200 characters; the short one about 4,000.
  - The setting `STORYBOARD_REQUEST=short` chooses the short one; full is the default.
  - Contradictions removed from both, by the order of authority:
    - which hand holds what is said once, from the reference picture, so the description's own "in her left hand" goes (`sceneDescription`);
    - instructions written for reference sheets go;
    - a prop with a picture is described by its picture alone;
    - the venue's lighting wins over the genre's "even lighting";
    - the moment is said once;
    - a still has no "tracking shot" (`withoutMove`);
    - "Exactly 4 main characters" rather than "people", since the guests are people too;
    - someone walking in isn't "around the table" yet;
    - no internal decision numbers.
  - `requestConflicts` scans each request before it's sent. Panel 1's full and short requests show none.
- **B4, test mode.** With `STORYBOARD_TEST=1`:
  - the automatic correction is off, so the first picture is the one scored;
  - each panel shows the request version, its length and any contradictions found;
  - each panel gets **Draw again from the layout** (about 7p) and **Check again** (about 1p);
  - every draw is saved in `data/tests/<time>_<panel>_<kind>_<picture>/`: the exact request, every input picture in the order sent (image 1 first), the model, quality, size and endpoint, the result and the check. The images API takes no seed, and the record says so;
  - every check adds a line to `data/tests/results.csv`: pass or fail by area, size against the plan per person, the eye-level shift, and what wasn't measured.
- Not done, as agreed: a 3D room, logo compositing, more locks, a compulsory second pass.
- Tests: `tests/measuredCheck.d49.test.ts`. Browser tests on a copy of Paul's scene, in test mode:
  - "Check again" fails the oversized panel 1 picture by area, with Marcus's size "not measured";
  - "Redraw it from the layout" draws fresh, not an edit, and records everything;
  - a draw from the change form with the short request makes no automatic fix;
  - D46's and D47's browser tests still pass.
- Next: Paul confirms the real check rejects panel 1's current picture ("Check again"), then runs T1 to T3 (test plan v0.2).

### D50: Read the measurements off a grid; venue scaling off (2026-11-11)

Paul ran "Check again" on panel 1's latest picture on his own machine. The check failed it on blocking, rightly: the group is about twice the planned size and the camera is tilted, with heads about 29% higher than planned. The numbers were off, though.

- **Feet misread.** The vision model read the heads well (within about 3% of the picture), but put the far group's feet about a quarter of the picture too low. It reported Chase at 60% of the height where he is about 37%. On a correct picture that error could fail it wrongly.
  - The check now also sends a copy of the picture with a numbered measuring grid (a line every 5% down and every 10% across), and says to read every position off it (`withGrid`). It also defines the head (hair included) and feet (the bottom of the shoes), and notes that people further back have their feet higher up the picture.
  - This adds one picture to each check, a fraction of a penny.
- **D48's venue scaling switched off.** The vision model read eye level very high in Paul's four venue pictures (36–38% from the top). The views were shrunk to about 40–55%, and image 1 became mostly blur. GPT still drew the group about twice too big, just as with the old frame, so the background wasn't the main cause of the squeezing.
  - The ordinary fit is back. `RING_CALIBRATION=1` turns the measured scale on again for testing.
  - Kept from D48: sizes in words, and the ankle-cut framing line.
- Next: Paul runs "Check again" once more (about 1p) to see that the grid brings the numbers close to a careful reading: Chase about 37%, Nina about 35%, Jade about 78%, heads about 20% from the top. Then T1 to T3.

### D51: Compare the picture with the plan drawn on it, instead of measuring (2026-11-11)

Paul ran "Check again" after D50. The verdict was right again (fails on blocking), but the grid didn't fix the numbers: the model put Chase at 66% of the picture's height (about 37% in fact) and Jade at 62% across (about 70%). The vision model can't be trusted to read exact positions. A check that mismeasures can pass a wrong picture or fail a right one. The check is what decides a redraw from the layout and what the redraw request says, and it is the score for tests T1 to T5.

- **Failure fixed (D38).** Panel 1's group is drawn about twice the planned size, with the camera tilted down. The check must say so reliably, and must not fail a correct picture. It reaches generation through the picture check: its verdict and wording go into the redraw.
- **The plan is drawn on the picture (`withPlan`, replacing `withGrid`).** Each main person gets a dashed, named box. The box runs from their planned head height to their planned feet, at their planned place across. A white dashed line marks the planned eye level, where the camera's height falls in the picture. When people stand close, the names are staggered so they don't overlap.
- **What the check asks.** It sends the picture, then the same picture with the plan drawn on it (image 2), then the approved shot (image 3), then the references. For each person the model answers one of:
  - fits;
  - bigger (with how many times taller);
  - smaller;
  - elsewhere;
  - hidden.
  It also says whether heads are on the line, well above it or well below it. Comparing a person with a box drawn beside them is a judgement the model can make; reading an exact percentage was not.
- **How the answers are judged.**
  - For a standing person, "bigger", "smaller" or "elsewhere" fails blocking and calls for a redraw.
  - Heads well above or below the line fail blocking.
  - Close-ups and people not in the shot are skipped.
  - "Hidden", or no answer, is listed under "Couldn't judge" and is never counted as a pass.
- **`OPENAI_CHECK_MODEL`.** This sets the model for the check alone. The default is unchanged (the text model, else gpt-5-mini). If the judgements still wobble, a stronger vision model can be tried on the check alone, at a higher cost per check.
- **Test records.**
  - Each check saves `check_plan_overlay.png`, so you can see what the model was comparing.
  - `results.csv` now has `size_vs_plan` (fit and times, for example "Chase bigger x2.1") and `eye_level`.
  - An older `results.csv` with different columns is kept as `results_before_<time>.csv`, not mixed in.
- **Tested.** This ran on a copy of Paul's scene with his real panel 1 picture.
  - The boxes and eye line sit where the plan puts the group: small, at the table, heads on the eye line. The drawn group is plainly about twice that height, with heads far above the line.
  - With a stand-in reply, the panel says Chase and Nina are about twice their planned height, heads are well above the planned eye level, and Marcus couldn't be judged. It offers "Redraw it from the layout".
  - The real model's judgement waits on Paul's run.
- **Next.** Paul pulls, restarts in test mode and clicks "Check again" (about 1p). He expects Chase and Nina "bigger" (about 2×), heads "well above", and Marcus probably hidden. Jade is drawn left of her box and taller, so "elsewhere" or "bigger" would be right for her. If the judgements match what can be seen, T1 to T3 follow.

### D52: The plan check is its own short request; heads read as numbers; a margin on size (2026-11-11)

Paul ran D51's "Check again" on panel 1. Only Jade was flagged (2× too tall). The model said Chase, Marcus and Nina "fit" their boxes and that heads were "on the line". Both were plainly wrong: the group is about twice its boxes, and everyone's heads are about a fifth of the way down the picture, where the plan has them halfway down. Paul saw the eye level was all wrong at a glance. He also pointed out that Jade, in the foreground, should look big. The dashed boxes, whose tops sit on the eye-level line, most likely led the model to judge the boxes instead of the people. The plan questions were also buried in one long request, with 8 pictures and a dozen other questions.

- **Failure fixed (D38).** A picture with the camera raised and tilted down, and the far group twice too big, passed on eye level and on the group's size. It reaches generation through the picture check, whose verdict and wording go into the redraw.
- **Its own request.** The plan questions are asked separately, at the same time as the main check. The request carries just the picture and the same picture with the plan drawn on it (D51). It names each main character with one line on how to recognise them: the first sentence of their clothes that names a colour (`lookLine`). It says the boxes are where people should be, not where they are. The main check no longer carries the plan. This adds well under 1p per check.
- **Heads as numbers, eye level decided here.**
  - The model gives the top of each person's head as a fraction of the picture's height. It read heads well before D51 (about 20% on panel 1, which is right); feet were the problem.
  - The eye level is judged by rule. It takes the middle of the differences between where the heads are and where the plan puts them, so one misread head doesn't decide it.
  - More than 8% of the picture's height above or below fails, with the numbers. On panel 1 that reads: "The camera is too high or tilted down: heads are about 19% of the way down the picture, but image 1 has them about 48% down, on the eye-level line."
  - The rule behind it: with a level camera at eye height, every standing person's head is on the eye-level line, near or far.
- **Size, with a margin.**
  - Each person is compared with their box: about the same, taller, shorter, away from it, or hidden.
  - Taller fails only at 1.5× or more; shorter only at two-thirds or less; away from it always fails.
  - Someone the plan cuts at the bottom edge (Jade here) isn't failed for looking taller. Their visible height runs from their head to the edge, so it follows where their head is, which the eye level already covers. Being shown whole when the plan cuts them still fails, because the camera has pulled back.
- **Test records.**
  - `check.json` keeps both raw answers (`replies.check`, `replies.plan`), so a wrong verdict can be traced to what the model actually said.
  - The `eye_level` column in `results.csv` reads, for example, "above: heads 19% down, planned 48%".
- **Tested.** This ran on a copy of Paul's scene with his real panel 1 picture and a stand-in answer like the one expected. The panel failed Chase and Nina at about twice their height and failed the camera with the head heights. It didn't fail Jade, listed Marcus (hidden) under "Couldn't judge", and offered "Redraw it from the layout". The real model's answer waits on Paul's run.
- **Next.** Paul pulls, restarts in test mode and clicks "Check again" (about 1p). If the verdict matches what he sees, T1 to T3 follow. If the heads come back wrong, `check.json` shows the model's numbers, and a stronger check model (`OPENAI_CHECK_MODEL`) is the next thing to try.

### D53: A person detector measures; the vision model only says who is who (2026-11-11)

Paul ran D52's "Check again". It caught the camera fault, but on numbers the model had made up. It put the group's heads 34–36% down the picture; the run before it said about 22%, and the real figure is about 20%. It also called a group twice its planned size "about the same". Four runs in a row, asked four different ways, the vision model guessed positions and sizes. Rewording won't make it measure.

- **Failure fixed (D38).** The check passed pictures whose people are twice their planned size. It also judged the eye level from numbers that change from run to run. It reaches generation through the picture check, whose verdict and wording go into the redraw.
- **The detector.** YOLOX-S (Apache 2.0, free for commercial use) runs through `onnxruntime-node` (MIT) on Paul's computer.
  - It costs nothing per picture and takes about a second.
  - Its 36 MB file is fetched from the YOLOX release the first time a check runs. It is checked against its SHA-256 fingerprint and kept in `data/models` (`PEOPLE_MODEL` can point elsewhere).
  - On Paul's panel 1 it outlined everyone exactly: Chase with his head 19% down and feet 58%; Nina 21% to 56%; Marcus cut off by the table; Jade 16% to 91%; the crowd's heads all about 23% down.
- **Who is who.** Everyone found is outlined and numbered left to right on a copy of the picture (`withMarks`). The vision model is asked only which number is each main character, with the one-line look from D52. Matching people is something it does well. A number can belong to one person only.
- **Measured by rule.** For each main character:
  - **Place across.** It fails when the outline's centre is further from the planned place than the larger of their planned width and 15% of the picture.
  - **Hidden.** An outline less than 1.9 times as tall as it is wide, and not cut by the bottom edge, is someone partly hidden (behind a table or another person). Their size isn't measured, and that is said.
  - **Size.** It is the outline's height against the planned height. 1.5× or more is too close, two-thirds or less too far. Someone the plan cuts at the bottom edge but who is shown whole means the camera has pulled back.
  - **Eye level.** It uses the middle of the head differences, 8% either way, as in D52.
  - Each problem carries the measured figures: "Chase Whitmore is drawn about 2.3 times the planned height (39% of the picture's height, planned 17%)".
- **Fallback.** If the detector can't run (no file and no internet, say), the check uses the D52 estimate. `measuredBy` in the result says which was used: "detector" or "estimate".
- **Test records.**
  - `check_people_found.png` is what the model was shown.
  - `check_plan_overlay.png` now shows each person's measured outline (solid) next to their planned box (dashed), in the same colour.
  - `check.json` has each person's outline number, head and place.
- **Paul's eye-level question.** The white line comes from the plan's camera (1.6 m, level), which puts every standing head on the middle line, near or far. GPT's picture points the camera about 30° down. Paul can keep the level camera, so this picture is redrawn. Or he can tilt that camera down in the layout to keep GPT's framing, and image 1, the request and the check all follow. The plan decides.
- **Tested.** Unit tests cover the detector's output decoding, keeping the surest guess, numbering, and the measured judgement on the detector's real outlines from Paul's picture. In the browser, in test mode, on a copy of Paul's scene with his real picture, the detector fetched and verified itself. The whole check took about 10 seconds. It failed Chase (2.3×) and Nina (1.9×), failed the camera (heads 19% down, planned 48%), passed Jade (1.4×, a little left but within her place), and listed Marcus as partly hidden.
- **On Paul's machine.** `git pull`, then `npm install` (adds onnxruntime-node; on Windows nothing extra downloads at install), then restart in test mode and click "Check again". The first check fetches the detector.
- **Follow-up (same day).** On Paul's computer the app wouldn't build ("Can't resolve 'onnxruntime-node'"): he had pulled but not yet run `npm install`. A missing package must not break the check.
  - The runtime is now loaded when a check runs, not when the app is built (`import(/* webpackIgnore: true */ ...)`). Without the package, the app builds and the check falls back to the estimate.
  - The panel then lists under "Couldn't judge" that exact sizes and heads are the vision model's estimate because the detector isn't running, with the fix: run `npm install` and restart.
  - Both ways were tested in the browser on Paul's picture.

### T1–T3 results (2026-11-11), panel 1, measured by D53

Nine draws were made: three per run, three runs. The check measured each one; the figures below leave out "looking at the camera" (see D54).

| Run | Model and request | Heads (planned 48% down) | Group's size (planned 17% of height) | Blocking passed |
| --- | --- | --- | --- | --- |
| T1 | gpt-image-2, full request | 21–25% down: camera pointed down in all 3 | up to 2.7× | 0 of 3 |
| T2 | gpt-image-2, short request | 22–27% down: all 3 | up to 2.8× | 0 of 3 |
| T3 | gpt-image-2.6-sunburst, short request (two were "Redraw it from the layout") | 45–49% down: right in all 3 | about 1.5–1.7× | see D54 |

- **The old model is the camera fault, not the request.** Full and short requests on gpt-image-2 gave the same result. The newer model follows image 1's camera every time.
- **What T3 still gets wrong** (Paul saw the second): it draws the group a little too close, and puts the table several metres in front of them instead of among them. D54 and D55 make the check see both.
- **Not yet known:** the newer model's price. Paul is to check the OpenAI usage page before it becomes the default.

### D54: Eye contact judged on face close-ups; numbers on chests; close-ups confirm the match (2026-11-11)

"Looking at the camera" failed 8 of the 9 draws. In the final one, Chase and Marcus face the camera (as the plan has them) but look at each other, and Paul could see it. The model took facing the camera for eye contact, on faces about 40 pixels tall. The close-ups made for this then showed a worse problem: in Paul's real check, the model had matched Chase and Marcus to two people standing just behind them. Each number sat at the corner of its outline, and where outlines overlapped, number 3 was beside Chase's face. So two of T3's "fits" had been measured on the wrong people.

- **Failure fixed (D38).** Pictures were failed for eye contact that isn't there, which would trigger needless redraws. People were also measured on the wrong outline, which can pass a wrong picture. Both reach generation through the picture check and its redraw.
- **Numbers on the chest.** Each person found is numbered in a circle on their chest, a fifth of the way down their outline, not at a corner. Outlines are drawn thinner.
- **Face close-ups.** Each matched main character is cropped head and shoulders from the picture (`headCrop`, at least 48 pixels) and enlarged. The close-ups go in one short request. For each, the model is given the character's one-line look and asked two things:
  - **is_them**: does the person in the middle fit the description?
  - **eyes**: into the lens, elsewhere, or can't tell. Facing the camera while looking at someone else is "elsewhere"; so is someone seen from behind or side-on.
- **The rules.**
  - A "no" on is_them means the outline was someone else's. That person isn't measured, and isn't judged for eye contact; the panel says so.
  - Only "into the lens" fails.
  - "Can't tell", and a face too small to crop, are listed under "Couldn't judge".
  - The main check no longer asks about eye contact when the close-ups are asked. If they couldn't be asked, it says eye contact wasn't judged.
- **Test records.** `check_faces.png` shows the close-ups, named, and `check.json` keeps the answer.
- **Tested.** This ran on Paul's final T3 picture in the browser, with the real detector and stand-in answers. The close-ups show Chase, Marcus and Nina each looking at the others, and Jade from behind. With them matched correctly, the group measures Chase 1.7×, Marcus 1.6× and Nina 1.5× (so blocking fails on size), and nobody is failed for eye contact.

### D55: Props the detector knows are measured against the plan (2026-11-11)

Paul pointed out that in all three T3 pictures the cocktail table is a long way in front of Chase, Marcus and Nina. The plan has it among them, under a metre from each. The check passed "Room and props". Its question only catches a prop that's clearly behind when it should be in front, or the other way round. "Among the people" against "well in front of them" slipped through.

- **Failure fixed (D38).** A table drawn several metres from the group it belongs with passed. It reaches generation through the picture check: the problem, with figures, goes into the redraw.
- **Measured like the people.** The detector already sees furniture: table, chair, sofa, bench, plant pot, bed and television. A key prop whose name says it's one of these (`detectorKind`: a "cocktail table" is a table; a bar counter, a plinth or a logo wall isn't) gets a planned place from the plan's projection: where its foot meets the floor in the picture, and where across. The nearest detected object of that kind is compared with it. If its foot is more than 8% of the picture's height lower, the prop is well in front; if higher, well behind. If it's more than 15% across, it's in the wrong place across. Each fails "Room and props" with the figures and asks for a redraw.
- **Only when the camera is right.** Props are judged only when the eye level passes. If the camera has moved, everything moves, and the camera problem already says so.
- **Not found** (nothing of that kind near its place) is listed under "Couldn't judge", never passed. Props the detector doesn't know stay with the vision model's description.
- **Tested.** On Paul's final T3 picture: "The cocktail table is well in front of where image 1 puts it: its foot is about 91% of the way down the picture, but image 1 has it about 67% down, among the people." The detector also found the table in the other T3 pictures and in T1.

### D56: Image 1 shows only the plan's furniture, and draws the plan's table solid (2026-11-11)

After D55 caught it, Paul redrew panel 1. The cocktail table was still well in front of the group. The cause was in image 1. Image 1's background is the venue picture for that direction, and the bar view has a real table in it, with a white cloth, flutes and hydrangeas, at the front centre of the frame. The plan's cocktail table was only a thin grey outline and pole among the stand-ins. GPT copied the solid, photographic table. The detector finds the venue picture's table exactly where all three T3 pictures put theirs.

- **Failure fixed (D38).** The plan's prop was drawn in the wrong place because the room picture held a different one. It reaches generation through image 1. It also follows the order of authority: the room pictures decide the room's look, not where anything stands.
- **Loose furniture is cleared from image 1's background.** The background is put through the person detector (`looseFurniture`). Furniture standing on the floor below the horizon that isn't near a plan prop of its kind is softened into the room: tables, chairs, sofas, benches, plant pots, beds. The patch reaches half its height again above it, so glasses and flowers on a table go too. The softening is the same blur image 1 already uses for the floor beyond the venue pictures. The plan's own props stay, and so does anything up on the walls (a screen, a sign). If the detector can't run, the background is used as it is.
- **The plan's table is drawn solid.** Instead of an outline and a pole, it's a draped table from its top to the floor, at its real size, with its label. Image 1 shows it as plainly as the people.
- **Tested.** Unit test for which furniture is cleared and kept. Paul's panel 1 image 1 was rendered before and after: the bar view's table at the front centre and a second one behind the stand-ins are gone, and the plan's cocktail table stands solid among Chase, Marcus and Nina.
- **Next.** Paul redraws panel 1 with the newer model; the check (D55) measures where the table lands. If GPT still moves it, the next step is the prop's own picture cut out in its place (T4's idea, for props).

### D57: Flat props are drawn as their own picture in image 1; back views aren't "someone else" (2026-11-11)

Paul redrew panel 1 twice after D56. The table was better: its foot at 81% and then 75% down against 67% planned, and the second draw passed. But the GLOWVANE screen was in the wrong place: centre-left in one, on the far right wall in the other. Image 1 has it right of centre, behind the group. There it was only a pale, see-through panel, while GPT got the logo as a separate reference with nothing tying it to that spot. That reference is also poor: 165 × 128 pixels, cut from an earlier picture, the name cut off and someone's head in the corner. Separately, Jade, seen from behind, was put down as "the outline picked was someone else" in every draw, because her close-up can't show the orange dress her description names.

- **Failure fixed (D38).** A sign or backdrop drawn somewhere other than its planned place. It reaches generation through image 1. Separately, a wrong "someone else" left Jade unmeasured, which reaches generation through the check.
- **Flat props as their own picture.** In the blocking frame, a flat prop with a picture (a sign, backdrop, screen, poster or banner) is now drawn as that picture, filling its planned rectangle at its real size and depth, with a thin outline and its label. People in front of it still cover it. Tables and other solid props keep their stand-ins (D56): a product picture of a three-dimensional thing wouldn't match the camera's angle. This only affects image 1, the input; nothing is pasted onto GPT's pictures.
- **Back views.** The close-up question now says that clothes the close-up can't show don't count against someone. A person seen from behind is "can't tell" unless their hair or what does show clearly differs.
- **For Paul.** A clean, full picture of the GLOWVANE logo would replace the poor crop, in both image 1 and the reference.
- **Tested.** Unit test: a sign with a picture is drawn as it, a table isn't, and the plain sketch has no pictures. Paul's panel 1 image 1 was rendered: the GLOWVANE sign is right of centre, behind Jade, where the plan puts it.
- **Not measured yet.** The detector doesn't know signs, so the check still relies on the vision model's left, centre or right. If the sign keeps moving with image 1 like this, measuring its place across is the next step.

### D58: A walker appears once, at their stand-in; the check catches doubles; who's who from hair and outer clothes (2026-11-11)

Paul drew panel 1 three times after D57.
- **The GLOWVANE sign** now landed where image 1 puts it every time: right of centre, behind Jade.
- **A second Jade** appeared in the last draw. Jade walked in the middle of the picture, and another Jade stood at the right edge, where her stand-in is in image 1. The request had given her two places. "Each pale stand-in becomes the person named on it" pointed to her stand-in, close to the camera at the right edge. "An orange arrow is a walk" and "Jade walks … along the orange arrow" pointed along the arrow towards the group. GPT drew both.
- **The close-up check said Jade was "someone else" in every draw**, even with only one Jade. Her one-line description named only her sleeveless orange dress. From behind, the close-up shows her bob and cream bouclé jacket, which the line didn't mention.

- **Failure fixed (D38).** A main character drawn twice; it reaches generation through the request's wording and through the check, which now fails it and asks for a redraw. Separately, a correctly matched person was thrown out as "someone else", which reaches generation through the check.
- **The wording.** "Each pale stand-in becomes the person named on it, exactly where it stands and turned as its label says; an orange arrow only shows which way a walker is heading from their stand-in, never a second place for them, so everyone appears once." The walking line now says they walk "from where their stand-in is, the way the orange arrow points", and the short request adds "(they appear once, at the stand-in)".
- **Doubles caught.** The which-outline question also asks for any second copy of a main character. A double fails blocking: "Jade appears twice in the picture; everyone appears once. Draw Jade only where their stand-in is in image 1."
- **Who's who.** The description used to match outlines and confirm close-ups is now `idLine`. It leads with the hair sentence from the character's appearance, which shows from behind, then the clothes sentences that name a colour, with what's worn on top first (a jacket before the dress under it), up to about 260 characters. For Jade it reads "Glossy, dark chocolate-brown chin-length bob … Cropped, structured cream bouclé jacket …".
- **Seen in the same draws:** the eye level slipped in two of the three (heads 34–37% down against 49%), and the group is still drawn about 1.7–2.1×. The likely cause is the venue picture's scale against the plan (the bar looks large beside the stand-ins); it's the next thing to look at.
- **Tested.** Unit tests cover doubles failing and being redrawn, and the who's-who line. The walking wording is checked in the short-request test.

### D58 follow-up: which camera panel 1 really uses, and the cost of clearing furniture (2026-11-11)

Paul showed the floor plan and the "Wide (P1)" viewfinder. There, the GLOWVANE backdrop is on the back wall, some distance behind the group, and he couldn't see why the pictures put it elsewhere.

- **Panel 1 doesn't use "Wide (P1)".** It uses "Wide (P1), for this panel", the panel's own copy of the camera, on the lounge-side wall about 5 m away and looking left across the room at the bar. The copy was made because Jade's walk in starts outside "Wide (P1)"'s view, and that camera can't see her. From the copy, the backdrop really is right of centre and only about 3 m behind the group, which is where image 1 and GPT put it. The app made the copy without making it obvious, and the floor plan shows the original camera, so the plan looked right while the pictures looked wrong. Panel 1's image 1 was rendered from both cameras for Paul to compare.
- **Decision for Paul:** keep the panel's own camera, or use "Wide (P1)" and start Jade's walk inside its view.
- **For the product:** a panel that uses its own copy of a camera must say so plainly where the panel and its camera are shown.
- **Clearing furniture (D56) is too costly to the room on a venue set for an event.** Paul's venue pictures have cocktail tables all over the floor. Every one the plan doesn't have becomes a large soft patch in image 1, taking parts of the bar and the screen wall with it. As a first limit, screens are never cleared, and nothing wider or taller than 35% of the picture is. The better fix is upstream: venue views of the empty room, with no loose furniture, so the plan's props are the only ones. That would be a one-off edit of each view picture (about 7p each), offered when the detector finds furniture in a view.

### D59: Each panel names its camera; "Empty the floor" for venues; prove on a second project before more fixes (2026-11-11)

Paul couldn't see why panel 1 put the GLOWVANE backdrop where it did, when his floor plan and "Wide (P1)" viewfinder showed it on the back wall behind the group. Panel 1 was using its own copy of the camera on the lounge-side wall (D58 follow-up), and nothing on the storyboard said so. Paul also said the work today felt fitted to Paid On Time, when every change must be general.

- **Failure fixed (D38).** A panel drawn from a camera the user doesn't know about looks wrong against the plan, and the user can't put it right. It reaches generation through the camera choice. Separately, loose furniture in the venue pictures ended up in shots in place of the scene's props (D55, D56). That reaches generation through image 1's background.
- **The panel names its camera.** Under "Shot", every panel card now says "Camera: <name>" (`panelCameraLabel`). When it's the panel's own copy, it adds: "this panel's own copy, moved from 'Wide (P1)' to suit this panel. The floor plan shows both: select 'Wide (P1), for this panel' there to see what this panel sees."
- **Empty the floor.** On the venue page, when the views have pictures, there's an "Empty the floor" box. It runs the existing change flow with a set change (`EMPTY_FLOOR_CHANGE`). Every free-standing table, chair, stool, sofa and pot plant comes out, with everything on them and any people. Everything built in stays as it is, in the same places and light. The description is kept as before, so requests don't call the room empty. It's one 2×2 picture, about 7p. Afterwards there's nothing loose for image 1 to clear (D56), and the scene's own props are the only furniture in a shot. No new machinery: it's a preset in the change flow every venue already has.
- **Rule from here (Paul, agreed).** Every fix since D53 was found on one scene, and the limits were set against one venue's pictures (1.5× for size, 8% for eye level, 15% across, 35% for clearing). Code that is general isn't proof that the fixes are general. **No more check or image 1 fixes until the check has been run on a second, different project:** a different venue, and a different kind of shot (outdoors, seated, or a two-person close-up). Fixes that only hold for Paid On Time will show up there. Paid On Time is a test case, not the product.
- **Tested.** Unit tests for the camera label and the preset's request. In the browser, on a copy of Paul's scene: panel 1 says it uses its own copy, moved from "Wide (P1)", and "Empty the floor" opens the change flow with the preset.
- **Follow-up (same evening): "Empty the floor" didn't work, so the button is gone.** Paul ran it on the GLOWVANE venue. GPT sent back the four views with every cocktail table still standing, and at 764 pixels wide instead of 1,672. Asked to edit an existing board, GPT redrew it almost unchanged. The next draw of panel 1 again put the table in the middle, at the spot where image 1 still had one from the venue picture. A button that doesn't reach the generation doesn't stay (D38), so it's removed. The preset text (`EMPTY_FLOOR_CHANGE`) is kept for the next try. The likely reliable route is to make venues empty from the start: the venue's creation request asks for the room with no loose furniture or people, since each scene's layout places its own. That's a change to an existing rule, and it's what the second-project test will try first.

### D60: Test B, image 1 as a grey-box room from the plan; new venues with an empty floor; the measure is Kling retakes (2026-11-12)

Paul shared a video of what Fable 5.2 builds: games, recreations and 3D models made in Blender or Godot first, then made to look good. The one idea that bears on our problem is to build the scene in 3D, where place, size and what the camera sees are right by construction. Every fault on 11 November came from image 1 mixing two sources: the plan's stand-ins and props, and the venue photo behind them, with its own tables and its own sense of scale. GPT trusted the photo. Our order of authority says the room pictures decide the room's look, not where anything stands; image 1 put the photo behind the plan and broke that rule. Paul's reminder: the point is fewer Kling 3.0 retakes at a reasonable cost. A wrong picture that reaches Kling costs a take.

- **Failure fixed (D38).** Props and people placed by the venue photo, not the plan: the table moved to where the photo had one, and people were sized to the bar. It reaches generation through image 1.
- **Test B (`STORYBOARD_FRAME=box`, test mode).**
  - Image 1 is drawn on a grey-box room from the plan (`greyBoxSvg`): the floor in one-metre cells for scale, walls 4.5 m high at the plan's bounds, in true perspective for the panel's camera, far surfaces first. Outdoors (a venue set as exterior), there's only the ground under a pale sky.
  - The stand-ins, props, arrows and tags are drawn over it as before.
  - The room's look from this camera (the ring background) goes to GPT as image 2.
  - The request says so: "Image 1 is this exact shot as a plain grey model of the room; image 2 shows how the room looks from this camera, so paint image 1's grey floor and walls to look like it, taking no furniture or people from image 2." The full request says the same at more length.
  - Version A (the photo behind the plan) stays the default.
  - `settings.json` records `frame`, and `results.csv` shows "short+box" in the request column.
- **New venues come with an empty floor.** The venue sheet request now asks for the room with its floor empty: no people and no free-standing furniture, because each scene places its own. Everything built in stays as described. Asking GPT to remove furniture from finished pictures didn't work (D59 follow-up); asking for an empty room from the start is the general route.
- **Walking wording in the full request**, to match D58: "An orange arrow on the floor shows which way someone is walking from their stand-in; it is never a second place for them, so each character appears once."
- **The measure.** The second-project test compares A and B on the check's measures. Then, for the panel pictures that pass, it records Kling takes per approved clip and credits per approved second: the number the studio exists to bring down.
- **Tested.** Unit tests cover the grey-box room (indoors and outdoors), the wording for B and A, and the empty-floor venue request. In the browser, against the stand-in API in test mode, a version B draw of panel 1 sent the grey-box image 1, then the room's look as image 2 (that was missing at first, and was fixed in the draw route), then the references. The request named them in that order, and the record says frame "box".

### D61: Venue views are four real directions, and venue descriptions leave out free-standing furniture (2026-11-12)

Paul made the T6 venue, a rooftop bar, with D60 in place. Two things came out wrong.
- **The same view four times.** GPT named the views after distant scenery (city skyline, river and bridge lights, neighbouring rooftops, the avenue below) and drew the same terrace four times, changing only the skyline. In the 360° ring, every camera would then see the same bar whichever way it pointed.
- **The floor wasn't empty.** Sofas, stools, tables and a fire pit stood on it. The description step asked for "surfaces, furniture, colours" and a layout of "what is where", so the description listed them. The picture request said "everything built in stays as described", so GPT kept them.

- **Failure fixed (D38).** Venue views that don't turn, so backgrounds are wrong for any camera not facing ahead. Furniture in the views that competes with the scene's props (D55, D56). Both reach generation through the ring: image 1's background in A, and the room's look in B.
- **The description step.**
  - LAYOUT now asks for what is *built in* where: walls, counters, railings, planters, doors, stairs, windows, screens. It leaves out free-standing furniture (tables, chairs, stools, sofas, fire pits, pot plants), because each scene places its own.
  - MATERIALS AND DECOR asks for surfaces, colours, textures and fixed fittings, with no free-standing furniture.
  - VIEWS are named after what is close at that side of the place itself, not only what is far off. For example: "bar: ahead", "railing over the river: left", "stairs and entrance: behind".
- **The picture step.** "The four panels are four quarter turns on the spot, so each shows a different side of the place: what is ahead in one panel is behind the viewpoint in another and does not appear in it. The near things (counters, railings, doors, walls, planters) change from panel to panel, not only the distant view. Never repeat one composition with a different background." The empty-floor sentence adds: "Free-standing furniture is left out even if the description mentions it."
- **Venues already made aren't touched.** The rooftop bar is made again for T6, about 7p. This is setup for T6, not one of the check or image 1 fixes paused by D59.
- **Tested.** A unit test on the venue request. Whether GPT follows it is seen on the next venue made.
- **Follow-up (D61, same morning):** the remade rooftop venue never saved. Only GPT's board picture was stored; the venue had no description and no views. GPT's text reply isn't kept, so the cause can't be seen. The most likely one is that the views came back as "ahead: the copper bar" rather than "copper bar: ahead", after the new example wording. The app then counted fewer than four and refused to save. Views are now read in either order (with or without "to the" or "side"), and trailing punctuation is dropped.

### D62: T6 fixes. Stand-ins in their clothes' colours, a seated camera for seated people, drinks on the table, divider bars trimmed, varied extras (2026-11-12)

T6, version A, one draw each, on the second venue (the rooftop bar) with two people sitting at a small table across three panels. The character pictures were good, but the panels weren't usable.
- Panels 1 and 2 swapped Nina and Jade.
- Panel 2 lost the drinks.
- Panel 3 changed the table.
- Background guests looked like copies of each other.
- Panel 1 had a white bar across the top.

Every cause below is general, and two venues now show them, not one. This is the second-project test D59 asked for, so these are the fixes it found.

- **Failures fixed (D38), and how each reaches generation.**
  - **Sides swapped.** Image 1's stand-ins were identical pale figures with small name tags. Each stand-in's body is now shaded in the colours of that character's clothes (blocking frame, plus a prompt line).
  - **Heads off from the plan.** The plan put the camera at standing height (1.6 m) over seated people. GPT shot at seated eye level anyway, so heads came out 30–49% down against 57% planned. A camera with no height of its own is now at seated eye level (1.2 m) when everyone in the picture sits (blocking frame and picture check).
  - **Drinks missing and the table changing.**
    - Prop words named the drinks "tall glasses", so the cocktails were treated as a 1.1 m table standing on the floor 2 m away.
    - The table itself was "chest-high at 110 cm", copied from the example in the staging request, with people sitting at it. GPT drew a different low table each time.
    - Fix: table-top things stand on their table, and a table everyone sits at is sitting height (blocking frame and prompt words).
  - **White bar.** The venue views kept 2–5 pixels of the sheet's white divider at their edges. It is now trimmed when the ring is built (blocking frame and room look).
  - **Clones.** The request now asks for background guests who are all different people (prompt line).
- **Coloured stand-ins (`outfitColours`).**
  - The colour comes from the wardrobe words. The outermost garment fills the body (jacket, coat, blazer, bomber, suit and so on). The dress or top under it, when it differs, is a band down the middle, like an open jacket.
  - Examples: Jade is cream with orange, Chase navy with white, Marcus green with black, Nina lilac.
  - Sentences about what they don't wear ("No jackets") are skipped. With no colour named, the stand-in stays pale.
  - The head stays pale, and the outline keeps its own colour.
  - The request says so only when there are colours: "a labelled stand-in for each character, its body shaded in the colours of their clothes so you can tell who is who".
- **Seated eye level.** `planForShot` puts any camera without its own height at 1.2 m when everyone visible is sitting, including people seated on the floor plan itself. A camera set high or low keeps its height. Image 1, the room behind and the check all read the same plan, so they agree. The words stay "eye level", which is right for seated people.
- **Eye-level message.** "Too high" had been said when GPT's camera was lower. The message now says what is seen and what to do. Heads higher in the picture than image 1 means the camera is pointed further down or set lower; the fix is to "match image 1's camera height and angle".
- **Table-top things.**
  - A new prop kind, "small", covers drinks, glasses, cups, bottles, plates, a laptop, a phone, candles, a vase, a menu, books and papers. It's decided by the prop's name, so a table whose words mention a glass is still a table, and a "bottle display" on a plinth is still a stand.
  - Its height is its own (centimetres from its words, else about 20 cm), never the 1.1 m a table gets from "tall".
  - For each shot, `planForShot` stands it on the nearest table, on the side it was on, and notes which (`onId`). Image 1 draws it as a small yellow outline on the table top. The request says "two cocktails (…), standing on the small round table".
  - New scenes place it on the gathering table when staged.
- **Sitting-height tables.**
  - A table or desk over 0.9 m, where everyone at it (within 1.3 m of its edge) is sitting and none on a stool, is 0.75 m for that shot. Its words follow: "chest-high at 110 cm" becomes "table height, about 75 cm".
  - The staging request's example now adds: "Give a table the height people use it at: chest-high, about 110 cm, for standing round it; about 75 cm for sitting at it."
  - The table's top is drawn for the camera's real height, not a fixed 1.6 m.
- **Divider trimming (`dividerBands`).** Whole lines of near-white starting within 3 pixels of an edge are trimmed, plus 2 pixels for the soft edge, never more than 8% of the picture. The measured eye level and floor line move to match. This is done when the ring is built, so venues already made are fixed without a redraw. All four rooftop views had such an edge (5 px at the top on two).
- **Continuity.** The approved picture with the most people already goes with every other panel (D18c). Its lines now include the things on the tables: "the same things on the tables (glasses, drinks, bags)". In the short request: "what stands on the tables … keep them all the same".
- **Background guests.** "Every background guest is a different person (varied faces, ages, builds, hair and clothes): no two alike, no one repeated."
- **Tested.**
  - Unit tests cover the seated camera, colour reading (on the real wardrobe words of all five characters), the coloured stand-ins and their wording, the extras line, the continuity line, divider trimming, the small kind and its height, drinks onto the table, sitting-height tables (not with stools or anyone standing), the drink drawn on the table, the request's words, and staging.
  - Image 1 was rendered for all three T6 panels, in A and B, from a copy of Paul's database and venue pictures.
  - Results: no white bar; Nina lilac and Jade cream with orange; the table at sitting height with the cocktails on it; the stand-ins seated and shorter.
- **Next.** Paul approves the T6 panel with the right sides (panel 3), so it goes with the others as the continuity picture. Then he redraws versions A and B twice each. The measure is still Kling takes per approved clip.

### D63: The approved picture gives looks, never the shot (2026-11-12)

T6 round 2: Paul approved panel 3, then redrew panels 1 and 2.
- Sides were right in both, and the drinks stayed the same.
- Panel 2's camera faces the raised decking, and round 1 drew that view correctly. In round 2 it came back with panel 3's skyline behind them.
- Both redraws copied panel 3's tall wooden pedestal table and bar stools. Paul found the table odd: a "wood plinth".

The continuity line (D18c, D62) asked GPT to keep "how the room, the furniture … look" the same as the approved picture. The full request added "the same furniture at the same height and size". GPT did exactly that, so a panel facing another side of the place got the approved picture's background. Panel 3 was drawn before D62, at the old chest-high table, and its table outranked image 1's sitting-height one.

- **Failure fixed (D38).** Wrong background for the camera, and a table that doesn't match the plan, carried from one approved picture to every other panel. It reaches generation through a prompt line.
- **Looks only.**
  - The approved picture now gives only the clothes, the furniture's colour and material, what stands on the tables, and the light.
  - In the short request: "Image 1 decides where everyone and everything is, how big and how high, and what is behind them; never copy the approved picture's framing, positions or furniture sizes."
  - The full request says the same, and no longer asks for "the same furniture at the same height and size" or "the same spot".
- **A turned camera is named.** The storyboard page now passes the venue view behind the people in the approved picture (`continuity.view`). When this panel's camera faces a different one, the request says so. For example: "This camera faces the raised decking and slatted windscreen, not the glass balustrade and skyline behind them in the approved scene picture (panel 3): take nothing behind the characters from it."
- **An approved picture drawn before a plan change carries the old plan.** Panel 3 was approved after D62, but drawn before it. Redrawing it puts it back to draft (`setPanelImage`), so the next draw has no continuity picture and follows image 1 alone. Approve the first picture drawn on the current plan, then redraw the others.
- **Not a fault.** Nina seen from behind in panel 2 is the panel's camera: "Over-the-shoulder on Jade (P2)", placed behind Nina. Identical drinks across panels is the continuity asked for.
- **Tested.**
  - Unit tests cover the looks-only wording in both requests and the turned-camera sentence (only when the sides differ).
  - On a copy of Paul's scene, panels 1 and 3 read "glass balustrade and skyline" and panel 2 reads "raised decking and slatted windscreen", so panel 2's request now carries the sentence.

### D64: References in image 1's left-to-right order; image 1 padded out without a blurred band (2026-11-12)

T6, round 3. Paul redrew panel 3 and got the sides and a normal-height table; the check passed it. Panel 2 kept its decking view and passed (D63). Panel 1 swapped Nina and Jade again, and had a thinner table base. Panels 1 and 3 had a blurred roof at the top.

- **Sides.**
  - Panels 1 and 3 share the same camera and the same image 1, yet the swaps all came in panels 1 and 2.
  - The test records show the difference is the order of the reference pictures. Panels 1 and 2 attached Jade's reference first, though Jade is on the right. Panel 3 attached Nina's first, and she's on the left.
  - With the right-hand person's reference first, the women swapped in 5 of 9 draws. With the left-hand person's first, they swapped in none of 2. GPT tends to put the first reference on the left.
- **Blurred roof.** Portrait frames see more height than the venue pictures hold. Above and below the ring, image 1 was filled with the whole strip stretched and heavily blurred. That made a hard-edged blurred band, which GPT copied as an out-of-focus pergola.
- **Failure fixed (D38).** People swapping sides, and a blurred band copied into the picture. These reach generation through the order of the attached pictures and through image 1.
- **Left to right.**
  - The character references are now attached in image 1's left-to-right order, the same order as the request's "left to right" line.
  - The short request adds "the people in image 1's left-to-right order" to its list of pictures.
  - It costs nothing per picture.
- **Padding (`paddedOut`).**
  - Above and at the sides, the picture is mirrored across its edge (repeated beyond its own size) and softened a little, with a short fade so there's no seam. More pergola above, more room at the sides.
  - Below, the floor's last band is drawn out and softened. Mirrored, it had shown the planters and their lights again under the people.
  - This is used in the frame and in each view's share of the ring.
- **Table base.** Panel 1 was drawn with no approved picture, so its table was its own. The fix is the existing one: approve panel 3, and every other panel takes its furniture's look from it (D63).
- **Tested.**
  - Unit tests check that the references come in the order named left to right, for a camera and its reverse, and that the reverse turns the order round. They also check that the padding fills to size, mirrored above and drawn out below.
  - Image 1 was rendered for panels 1 and 2 from a copy of Paul's scene. There's no blurred band; the pergola carries on above and the floor below.

### D65: Sides said outright for two; a bag stays with its owner when seated or side-on; the approved picture's guests not frozen (2026-11-12)

T6, round 4. Paul approved panel 3 and redrew panels 1 and 2 with D64 in place.
- **The blurred roof was still in panel 1.** Its image 1 was clean (the D64 padding worked), but panel 3 was drawn before D64 and has the blurred band. Panels 1 and 3 share a camera, so GPT copied panel 3's top. This needs no code change: redraw panel 3 on the current rules and approve it again.
- **Panel 2 swapped the pair again**, though its references now came in left-to-right order (Nina's back, then Jade). It's an over-the-shoulder shot, and the order alone still left GPT free to put the foreground back on the right. It has swapped in 3 of 5 draws.
- **Drinks swapped in panel 2.** That follows from the people swapping. Nothing asked for each drink to stay with its person.
- **Jade's satchel** is in panel 2 but in neither 1 nor 3. The request names a carried bag only for someone facing the camera or seen from behind. Side-on, or seated, the bag wasn't mentioned, so it came and went.
- **Background guests in panels 1 and 3 were the same, with the server in exactly the same place.** Paul's note: someone walking would have moved on.

- **Failures fixed (D38).** People swapped, a bag that comes and goes, drinks swapped between people, and a background frozen between panels. All reach generation through prompt lines.
- **Sides.** With exactly two main characters, both requests now add, for example: "Nina is on the left of the picture and Jade on the right, as in image 1."
- **Bags (`carriedItems`).**
  - Seated, a carried bag (not something on the wrist) is "with her, on her lap or on the seat beside her". In the short request: "Jade's satchel on her lap or the seat beside her". It's never in a hand while she sits.
  - Standing side-on, the bag is named in its hand, without the picture side, because which side it shows on depends on how she's turned.
  - Facing the camera or seen from behind, the D33 wording is unchanged.
- **The approved picture.**
  - "Each character keeps the same drink and things in front of them."
  - With a crowd: "A few seconds have passed: background guests have shifted a little and anyone walking is somewhere else; never copy their exact places."
- **Tested.** Unit tests cover the two-sides sentence in both requests, the seated bag wording (and no hand), and the drink and moved-on lines. The moved-on line appears only with a crowd and an approved picture.

### D66: Version C. Each camera's background made once as a finished plate, and pasted back after GPT draws the people and props (2026-11-12)

Paul's three standing problems after T6:
1. Characters and props not quite consistent.
2. Characters and props out of place: the table moved away from the group, geometry wrong against the background.
3. Camera angles not consistent in what they show behind the people.

His hope was that the 360° views, cut for each camera, would give each shot a fixed background, and that the floor plan would fix where everyone is. Both are built, and image 1 was right every time in T6. The faults all come after: GPT redraws the whole picture on every draw, treating image 1 as a strong hint. With about six things to get right per picture, the hit rate stays near a half however each one improves. Since D62, 2 of 9 first draws passed. OpenAI's own guidance is that its edit mask is guidance, not a boundary, and that anything that must stay exact should be pasted back after. Paul agreed to build and test version C, with one condition: the clarity must be the same across the whole picture.

- **Failures fixed (D38).** A background swapped for another panel's, or changed between draws from the same camera; a table or person drawn outside their planned place. These reach generation through image 1, the edit mask and pasting the plate back.
- **The plate (`ensurePlate`, `platePrompt`).**
  - Each camera's cut from the 360° ring is sent to GPT once and finished as one sharp photograph, the same clarity all over. Soft, blurred or mirrored parts are drawn sharp.
  - The open floor in the middle and front is left empty for the main characters and props. The background guests are at the back and sides.
  - The venue's light is applied.
  - It costs one picture (about 7p) per camera, not per panel.
  - It's kept in `data/plates`, named from its cut, its request and the model. Panels sharing a camera, room and crowd share it, which is why panels 1 and 3 get exactly the same background. Delete the file to have it made again.
  - The cut is low resolution: a medium shot is about 400 ring pixels stretched to 1,024. Pasting it back as it is would have made the background blurrier than the people. Making the plate with the same model and quality as the pictures is how the clarity matches.
- **Image 1** is drawn on the plate instead of the soft cut, so it is sharp too. The image 1 preview uses the plate once it has been made.
- **Where GPT may draw (`drawArea`, `maskExtras`).**
  - Image 1's stand-ins, props, arrows and tags, plus extra room so nothing gets cut off by the plate:
    - a box about a metre wide round each person, from the floor to 30 cm above their head, for hair, gestures and a chair (not for someone within 2 m of the lens, such as an over-the-shoulder back, whose own outline already fills the picture);
    - room round each person's feet and each prop's foot for shadows.
  - The whole area is grown by about 1% of the width.
- **Sending it.** The edit mask goes with the request (clear where GPT may draw), and image 1 is sent full size so the result lines up with it. If a model refuses the mask, the request is sent again without it; the plate goes back either way.
- **Pasted back (`onPlate`).** GPT's picture is kept inside the area and the plate is used everywhere else, joined over about 2% of the width so a small difference fades instead of showing as an edge.
- **The request.**
  - The full request adds: "Everything in image 1 outside the stand-ins and the outlined props is the finished background photograph, with its background guests: keep it exactly as it is, as sharp as it is, and add no one to it. Draw only the main characters, the props and their shadows, as sharp as the background."
  - The short request says the same.
  - The crowd lines and the "a few seconds have passed" line (D65) are left out, because the guests are already in the plate.
- **Test records.**
  - A plate is recorded as `Pn_plate_…`, with its request and cut.
  - Each draw also keeps `gpt_picture.png` (GPT's own picture), `draw_area.png`, `plate.png` and `pasted.json`. The numbers in `pasted.json` are:
    - how much of the picture GPT drew;
    - how far GPT's own background strayed from the plate (0 = not at all);
    - how sharp the drawn and pasted parts are (they should be close).
  - The panel's test line now names the version: A (venue photo), B (grey room) or C (background pasted back).
- **Run with** `STORYBOARD_FRAME=fill`. A and B are unchanged.
- **Tested.**
  - Unit tests cover the plate request, the extra draw areas (only for people in the shot), the C wording and the crowd left out, the paste-back (GPT's picture inside, the plate outside, and how much changed), and OpenAI's mask.
  - The draw route was run against the stand-in API on a copy of Paul's T6 scene. Panel 1 made the first camera's plate, panel 3 reused it, and panel 2 made its own: two plates for three panels. Every record had its mask, plate and numbers. GPT may draw about 32% of panel 1 and 58% of panel 2 (an over-the-shoulder shot, whose foreground back fills most of the picture).
- **Not yet known.** Whether GPT's people look pasted in (lighting at the join), and whether GPT keeps the framing with the mask. Paul's draws will show both, and `pasted.json` will put numbers on them.

### D67: Version C's first run. The paste-back is dropped; plates are checked against the venue; venue views made full size; image 1 sent full size (2026-11-12)

Paul ran version C (D66) on T6.
- **Hair and legs were cut off.** GPT drew the people a little bigger and lower than planned, so the pasted-back plate cut into them: Nina's hair in panel 2, legs and chairs in panel 1.
- **Both plates were a different place.** Asked to finish each camera's cut with its background guests, GPT invented the same long covered terrace with a bar for both cameras, not the rooftop's balustrade or decking. Measured against the cut, the plates scored 0.10 and -0.29, where a faithful redraw scores about 1.
- **The root cause of soft backgrounds.** The rooftop's four views are each 768 × 510 pixels, a quarter of one GPT sheet. A medium shot's background used about 300 pixels of one, stretched to the 1,024-pixel frame. Image 1 was also shrunk to 683 × 1,024 and sent as a JPEG with every draw. Every image 1 in A, B and C has had a soft background, and GPT re-imagines soft backgrounds.
- **What worked.**
  - With a sharp, finished background in image 1, GPT kept it. The top of the picture scored 0.997 against the plate, where two of the last three version A draws scored 0.21 and 0.31.
  - The people were as sharp as the background (11.6 against 10.9).
  - The sides were right in all 4 version C draws.

- **Failures fixed (D38).**
  - People cut by the paste.
  - A plate that isn't the venue.
  - Soft backgrounds that GPT re-imagines.
  - A check that failed a bag on a seated person's lap, which the request now asks for (D65).

  These reach generation through image 1 and the picture check.
- **No paste-back.** GPT's picture is the result. The people-and-props area is kept only for the record's numbers (`background.json`: how far GPT's background strayed from the plate, how sharp each part is, and how alike they are).
- **The plate is a clean-up of the real place, checked.**
  - The request is now: "Image 1 is a real photograph of the [venue] … Return the same photograph, sharp and clean. Change nothing in it … Add nothing and remove nothing … No people anywhere."
  - It's used only if it scores at least 0.6 against the cut (`structureMatch` on small blurred greyscale copies; `SAME_PLACE`).
  - If not, it's made once more. If that strays too, the cut is used (version A's background), and a `.strayed` note stops it being tried again for that camera.
  - Each attempt is recorded with its score.
  - The background guests are drawn in each picture again, as in A, so the D65 lines apply.
- **Full-size venue views (`fullSizeViews`).**
  - On the venue page, while any view picture is narrower than 1,200 pixels, a box offers "Make them full size (about 7p a view)".
  - GPT redraws each view at 1,536 × 1,024 with the same "change nothing" request, checked the same way (one more try, else the small one is kept).
  - The new pictures replace the old ones and the venue goes back to draft for the user to check and approve.
  - This is once per venue, and every camera in every version benefits.
- **The 360° ring keeps full-size views.** It's now 1,536 pixels for 90° (was 1,024), and 1,152 high. A medium shot's background is about 600 pixels before it fills the frame, instead of about 300.
- **Image 1 goes full size.** The blocking frame (or the picture being fixed) is sent as it is, PNG, not shrunk to 1,024 and made a JPEG. This applies in every version.
- **The check and seated bags.** For someone seated, the check no longer expects their bag in a hand on one side of the picture. Its look rule adds: "Someone seated may have their bag on their lap or on the seat beside them: that matches a bag carried in the reference; a bag nowhere to be seen does not."
- **The test line** reads "version C (finished background)".
- **Tested.**
  - Unit tests cover the clean-up and full-size requests, the same-place score (a sharpened copy above 0.95, a different layout below 0.6, correlation ±1), the people-and-props area, the record's numbers, and the C wording with the guests back in.
  - On Paul's two drifted plates, the score is 0.10 and -0.29 (a sharpened copy of each cut scores 0.996 and 0.999).
  - Against the stand-in API on a copy of Paul's scene, version C made one plate per camera, used it for the panel sharing the camera, and recorded each plate's score.
  - Full-size views made all four rooftop views and put the venue back to draft.
  - In the browser, the venue page shows "4 view pictures are small" with "Make them full size (about 28p)", and reports what was made. The panel's test line names version C.

### D68: Seated framing said as image 1 shows it; a table judged against its group; one plate per camera at a time (2026-11-12)

T6 version C, after D67. Paul: "a vast improvement".
- All three camera backgrounds matched the venue (0.86, 0.83, 0.84).
- GPT kept them: 6–8% colour change outside the people.
- The people and the background were about equally sharp.
- Panel 2 passed. Panels 1 and 3 failed only on "the small round table is well in front of where image 1 puts it": its foot was 92–98% down the picture, where image 1 has it 77%.

Looking at the pictures, the table is with the two women, and they too are drawn bigger, their feet near the bottom edge. The request named the two-shot "Medium shot … Framing: medium shot from the waist up". Image 1 shows two seated people whole and small, with the floor in front. GPT met the words halfway: everyone was drawn closer, with heads in place, and the table went with them.

- **Failure fixed (D38).** A framing that differs from image 1, reported as a table moved. It reaches generation through the prompt's framing words and the picture check.
- **Seated framing from image 1 (`framedSize`, seated).**
  - For someone sitting, the size image 1 gives them is read against a seated body: head about 1.3 m, knees about 0.5, waist about table height.
  - When it differs from the camera's named size, the words follow image 1. For example, "Shot: long shot, two-shot. Framing: long shot: the whole body small in the frame". This applies only when the camera isn't over someone's shoulder, where the words describe the shot's intent and panel 2 already passes.
  - For people standing, D48 is unchanged.
- **A table among the people is judged against them.**
  - The check now measures where each person's feet are against the plan, including feet at the bottom edge, which are at least that low.
  - When the group as a whole is drawn closer or further (median feet more than 8% off, heads on the eye line, no size fail already), it says so: "Everyone is drawn closer to the camera than in image 1: their feet are about 97% of the way down the picture, but image 1 has them about 77% down. Keep image 1's camera distance…"
  - A table among them is then judged against where the people are, not the frame. A table moved away from a group that is in place is still reported, as before.
- **One plate at a time per camera.** Panels 1 and 3 were drawn together and both made the same camera's plate (14p instead of 7p). Plates being made are now shared, so the second panel waits for the first.
- **Tested.**
  - Unit tests check seated framing: a long shot at 60°, a full shot at 40°, a cowboy shot at 20°.
  - "Medium shot, two-shot" becomes "long shot, two-shot" for two seated people whole in frame. The over-the-shoulder shot's words are left alone.
  - A group drawn closer is named, with no table fail. A table in front of a group that's in place still fails. A group and table where image 1 has them pass.
  - The D55 prop tests are unchanged.

### D69: An approved picture from the same camera keeps everything behind the characters (2026-11-12)

Paul noticed that panels 1 and 3 share a camera and its background plate, yet the handrail along the planters is much thinner in panel 3 than in panel 1. GPT keeps about 92–94% of image 1's background (D68), and a rail's thickness falls in what's left. Two pictures from one camera are the same view a few seconds apart, so any difference behind the people shows when they're cut together.

The approved picture already goes with every other panel (D18c). Since D63 it gives only looks, because a panel from another camera faces another side of the place. That was right for panel 2, but too little for a panel from the same camera.

- **Failure fixed (D38).** The background differing between two panels from the same camera. It reaches generation through a prompt line.
- **The storyboard page** now passes the approved picture's camera (`continuity.cameraId`).
- **When it's this panel's camera,** the short request says: "The approved scene picture (panel 3) is from this same camera: keep the clothes, the furniture, what stands on the tables, the light and everything behind the characters exactly as in it (railings, walls, planters, lights and the view, the same shapes, sizes and thickness), each character with the same drink and things in front of them. Image 1 decides where everyone is and how they are posed in this moment." The full request says the same. The background guests still move on (D65).
- **From another camera,** the request is unchanged (D63): looks only, and a turned camera is named.
- **Tested.** Unit tests cover the same-camera line in both requests (without the "never copy its framing" clause) and the other-camera line unchanged.

### D70: The newer image model is the default; spend measured (2026-11-12)

Paul's OpenAI usage page, by category, for 1 to 12 November:
- **gpt-image-2:** $13.83 for pictures out, $10.61 for pictures sent in, $3.40 for request text. Nearly all of it came on 10 and 11 November.
- **gpt-image-2.6-sunburst:** $1.39 out, $0.94 in, $0.17 text, all on 11 and 12 November.
- **gpt-5-mini** (the checks and the writing steps): $1.27 out and $0.58 in.

The days:
- **11 November ($8.59):** about $6.70 of it went on gpt-image-2. That was the T1 and T2 runs, with 8 pictures sent with every draw, plus the venue work done without the model setting.
- **12 November ($1.62):** about $1.47 for some 27 sunburst pictures, so about 5–6 US cents each with its check.
- **Sunburst on 11 November:** 14 draws, each sending 8 pictures, came to about $1, so about 7 cents each.

The older model, not the number of pictures sent, is what made the spend.

- **What's fixed.** The cost of every picture made without `OPENAI_IMAGE_MODEL` set: character sheets, venue sheets and any draw started with the plain command. The newer model also fixed the camera in T3 (heads 45–49% down against 48% planned, against 21–27% with gpt-image-2).
- **Change.** `OPENAI_IMAGE_MODEL` now defaults to `gpt-image-2.6-sunburst`, with quality still medium. Setting the variable still chooses another model. `.env.example` says so.
- **The "about 7p" labels stay** as a safe upper figure until more days are measured.
- **Tested.** All unit tests pass. Nothing else names the model.

### D71: A group drawn a little closer is recorded, not failed (2026-11-12)

With D68 in place, Paul drew all three T6 panels again on version C.
- The sides were right in all three, and panel 2 passed.
- Panels 1 and 3 failed only on D68's new line: "Everyone is drawn closer to the camera than in image 1: their feet are about 90–91% of the way down the picture, but image 1 has them about 77% down."
- In both, the heads are on the eye line, the women are at their places across, and the table is between them. GPT drew the group bigger, with less empty floor in front, the same way in both panels from that camera. Even with the framing words matching image 1 (D68), it composes two seated people this way.
- Paul pointed at the blocking messages: the pictures were right, and the fail would only have cost a redraw.

- **Failure fixed (D38).** A false fail on a picture whose blocking is right, which would have cost a redraw. It reaches generation through the picture check.
- **Change.** The group's feet against the plan (D68) are still measured and recorded (`groupFeetShift` in `check.json`; + means drawn closer), and props among the people are still judged against them. But it is no longer a fail: with heads on the eye line and everyone at their place across, it is a tighter framing of the right blocking. Standing people drawn 1.5× too tall or short still fail (D53), and so does a camera that is too high or low.
- **The handrail.** Panels 1 and 3 again differed (thin in 1 this time, thick in 3). None of the three was approved, so D69's same-camera line wasn't in play. Approve the panel with the right rail, then redraw the other.
- **Tested.** Unit tests: a group drawn about 14% closer, with its table, passes and records the shift; a table well in front of a group that is in place still fails.

### D72: A panel gets the approved picture from its own camera first (2026-11-12)

Paul approved panels 2 and 3, then redrew panel 1. Panel 1 came back with no handrail along the planters and a table with a thinner base.

Its record shows it was sent panel 2 as "the approved scene picture", not panel 3. The choice (D18c) was the approved picture with the most people, and both have two, so the lower panel number won. Panel 2 is the over-the-shoulder camera facing the decking, so the request gave looks only (D63). GPT took panel 2's table and chairs, and nothing told it to keep panel 3's background, though panel 3 shares panel 1's camera and was approved alongside it.

- **Failure fixed (D38).** The background and furniture of panels from the same camera not matching, though one of them was approved. It reaches generation through which approved picture goes with the panel, and so which prompt line (D69).
- **Change (`continuityFor`).** For each panel, the approved picture from the panel's own camera comes first. Among several, the one with the most people, then the lowest number, wins. With none from its camera, the choice is as before. It's never the panel's own picture. The storyboard page now chooses per panel instead of one picture for all.
- **Tested.** Unit tests: panel 1 gets panel 3 (same camera, skyline view) though panel 2 is approved with a lower number; panel 2, with no approved picture from its camera, gets panel 1; and a panel never gets its own picture.

### D73: Background guests as a real crowd, moved on by the time between panels (2026-11-12)

T6 version C, with panels 1–3 passing. Paul: "90% there". Two things, for any scene:
- **The background guests looked alike:** slim, young, similarly dressed. "They can't all be looking the same: different clothes, different sizes (not all thin model-like), different ages appropriate for the shot." The request already said "varied faces, ages, builds, hair and clothes"; GPT read "varied" narrowly.
- **The waitress was in the same place in panels 1 and 3.** These are the same camera, seven seconds apart (panel 1 is 3 s and panel 2 is 4 s). D69 told panel 1 to keep "everything behind the characters" exactly as in panel 3, which took the guests along with the rail. D65's "a few seconds have passed" line couldn't outweigh it. Kling animates the guests within each clip, but each clip starts from its own picture, so a waiter in the same spot in both start frames jumps back at the cut.

- **Failures fixed (D38).** Lookalike extras, and a background frozen across panels from one camera. Both reach generation through prompt lines.
- **A real crowd (`CROWD_MIX`, `CROWD_MIX_SHORT`).** "Background guests are ordinary, real-looking people, not models: a natural mix of ages that suits this crowd, younger and older; of heights and body shapes, some heavier, some shorter, some broader; and of faces and hair. Each is dressed differently, in their own colours and style for the occasion. No two alike, no one repeated." The short request says the same in one sentence. "Suits this crowd" keeps the ages right for the scene: a launch party, a school gate, a care home.
- **Same camera: the built background, not the guests.** D69's line now reads "everything built behind the characters … exactly as in it", and adds "not its background guests, who move on".
- **Time between panels (`continuityFor`, `secondsApart`).** Each panel's start is worked out from the lengths of the panels before it. With a crowd and an approved picture, the request says, for example: "This moment is about 7 seconds before the approved picture, and the background guests have moved in that time: those standing have shifted, turned or changed who they are talking to, and anyone walking (a server, say) is about 9 metres from where they are in it, or out of the picture. Never copy the guests' places from it." The distance is at about 1.3 m a second, at most 15 m. Without lengths, the D65 line stays.
- **Tested.** Unit tests cover the crowd wording in both requests, the same-camera line leaving the guests out, the 7-seconds-before wording (both requests), after, and the fallback, and the 7 seconds worked out from 3 s and 4 s panels.

### D74: An approved picture from the same camera is sent without its background guests (2026-11-12)

With D73's wording in place, Paul redrew panel 3. The crowd changed to a real mix, as asked, but the waitress stayed in the same spot as in panel 1, facing the same way. The request held the 7-seconds-after line and "not its background guests, who move on". The words lose to the picture: given an approved picture from the same camera, GPT copies the guests along with the rail.

- **Failure fixed (D38).** A background guest frozen in place across panels from one camera, so a walker jumps back at the cut. It reaches generation through the reference picture itself.
- **Change (`withoutGuests`).** In version C, when a reference is an approved panel picture from the drawing panel's own camera, the person detector (D53) finds everyone in it.
  - The main characters are kept: the n largest outlines, n being that panel's visible cast, and anyone at least 60% as tall as the tallest.
  - Every other outline, grown a little, is filled from the camera's plate (the same view with nobody in it), with a soft edge. The main characters' outlines are never touched, even where a guest's box overlaps them.
  - The picture then shows the rail, planters, lights, view, furniture, drinks and clothes, but no guests to copy.
  - It's only possible in version C, where the plate exists. If the detector can't run, the picture goes as it was.
- **The request says so** in version C: "It is sent without its background guests: draw them afresh, as described." The full request says the same.
- **Recorded.** `background.json` gives `guestsTakenOutOfTheApprovedPicture`.
- **Tested.**
  - Unit tests cover the wording, and a picture with no one in it left alone.
  - On Paul's panel 3, nine guests were taken out, the waitress among them. Nina and Jade were untouched, and a guest standing right behind a main character's head stays.
  - On the way, two faults were found and fixed. With the mask in the same chain as `removeAlpha`, sharp dropped the joined mask, so the whole picture was filled from the plate. Guest boxes overlapping a main character cut into her hair.

### D75: Generality check of D62–D74; scene-specific wording taken out (2026-11-12)

Paul: "again I want to make sure we are not making Paid On Time specific changes." The day's fixes were reviewed for anything that holds only for this project, this venue or this kind of scene.

- **General by construction** (they read the scene's own data, not this scene's):
  - Coloured stand-ins (D62) come from each character's wardrobe words.
  - Seated eye level (D62) applies to anyone sitting.
  - Table-top things and sitting-height tables (D62) are read from prop names and posture.
  - Divider trimming (D62) applies to any venue sheet.
  - Looks-only approved pictures, and a turned camera named (D63).
  - References in left-to-right order (D64) and sides said for any two (D65).
  - Seated bags and drinks staying with their person (D65).
  - Plates checked against the venue (D66, D67), full-size venue views and full-size image 1 (D67).
  - Seated framing (D68), which uses body proportions, not this cast.
  - Same-camera continuity (D69, D72), the default model (D70), the time between panels from panel lengths (D73), and guests taken out using the person detector (D74).
- **Shown so far on one scene type only** (two people seated at a table, one rooftop venue, the same project's characters):
  - The same-place threshold (0.6, from two good and two invented plates).
  - Not failing a group drawn closer (D71).
  - Taking guests out by size (the main characters are the largest outlines). A scene where background people stand nearer than the cast would need a different rule.
  - D59's rule asked for a second, different project before more check or image 1 fixes. T6 was a different venue and shot type, but the same project and two of the same characters. **The next test after the Kling takes should be a different project**: other characters, standing, more or fewer people, no table, indoors or outdoors.
- **Scene-specific wording, fixed now.**
  - Every request line said "background guests", "other guests" and "for the occasion". That fits a party but not a street, an office or a shop. It now says "background people" and "for the setting", in the picture requests, the version C cues and the Kling prompt.
  - The same-camera list "railings, walls, planters, lights and the view" was the rooftop's. It's now "walls, railings, counters, fittings, lights and the view".
  - "Anyone walking (a server, say)" is now "anyone walking".
  - The app's hints used the Paid On Time cast and story ("move Jade closer to Nina…", "e.g. Paid On Time", the Glowvane story). They now use neutral examples (Sam, Priya and Tom; a corner bakery).
- **Tested.** All unit tests pass, with their expected wording updated. Paid On Time names remain only in code comments and test fixtures.

### D76: A walker who would have crossed the whole picture since is put at an edge (2026-11-12)

**Failure (T6, panel 3 after D74).**
- The background crowd was new: different faces, older and heavier people, which was the point of D73 and D74.
- But a server with a tray stood in the same gap between the two characters, facing the same way, as in panel 1, which is 7 seconds earlier from the same camera.
- Run on Paul's screenshot, D74's guest removal takes her out of the reference (8 of the 10 background people found). So she was not copied.
- The request only said how far anyone walking had gone ("about 9 metres from where they are in it"). With her taken out, GPT couldn't see where that was. Image 1 is the same for both panels, so GPT made the same choice: the open gap in the middle.

**Fix (prompt line).** The continuity line now says where a walker is, not only how far they've gone, when the app can work it out.
- `walkAcross(plan, camera, seconds)` measures how many widths of this camera's picture someone walking crosses in the time between the panels. It uses walking pace (1.3 m/s) and the picture's width where background people stand: about 3 m behind the farthest character in view.
- When that's a whole width or more, from the same camera, the request says:
  - whoever was walking in the approved picture has left the picture;
  - anyone walking now is drawn only at the left or right edge, just coming in or going out and facing the way they walk;
  - never in the middle or between the characters.
- For T6, the two-shot sees about 3–4 m across there, so 7 seconds is 2–3 widths.
- Otherwise (a short gap, or a picture from another camera) the D73 wording stands.

**Generic.**
- It is worked out from the camera's lens, the plan's distances and the panels' lengths, so it holds in any scene, for anyone walking: staff, passers-by, a dog walker.
- It uses no word list, and applies only when the scene has background people.

**Limits.**
- It doesn't say which edge. The app doesn't know which way the walker was going, so two later panels from the same camera could both put a walker at the same edge.
- For a gap shorter than one crossing, GPT still can't see where the walker was (D74 took them out). That will only be worth solving if it shows up.
- People standing right behind a main character's head stay in the reference, because the main characters' boxes are kept whole so their hair isn't cut (D74). That only leaves standing people in place, which Paul has said is fine for a few seconds.

**Test.** Redraw T6 panel 3. The server should be at an edge or gone, not in the middle.

### D77: A background walker who has left the picture is left out of the panel's words (2026-11-12)

**Failure (T6 panel 3, after D76).**
- The request said whoever was walking had left the picture, and to draw anyone walking only at an edge, never between the characters.
- GPT still drew the server in black in the gap between the two women, 7 seconds on, from the same camera. That is the third time.
- The record shows D74 worked: 8 background people were taken out of the reference, the server among them.
- What put her back was the background words ("…a server in black moving between groups") together with an image 1 identical to panel 1's. Instructions about where not to draw her lost to words that described her.

**Tried and dropped.** A stand-in of her own in image 1, near the edge and heading out.
- Drawn on Paul's real panel 3 (from a copy of his data), the only floor at an edge was behind Jade. The rooftop drops away 1 m behind the table. The stand-in would have put the server behind Jade's head.

**Fix (prompt line).** When the approved picture is from the same camera and the walker would have crossed the whole picture since (D76), the walker is left out of this panel's background words.
- She has walked out by now, so she isn't described.
- The rest of the crowd is unchanged, and the continuity line says whoever was walking has walked out of the picture.
- For T6 panel 3 the background becomes "about 10 well-dressed industry guests mingling with drinks, some standing near the rooftop railing, a few seated at other tables".

**Finding the walker.** `walkerIn` picks out the one part of the background words about a single person moving through: "a server…", "a waiter carrying…", "a ground crew member walking out…".
- It ignores groups ("a few skaters…", "skiers coming off the chairlift") and anyone standing or sitting.
- The words are English, like the scene setting. Finding nothing changes nothing.
- A group moving, or a walker in a shorter gap, keeps the D76 wording.

**Also: the new scene page.** After "Next: tell the story", the button now reads "Saved: opening the story…". A link to open the scene shows too.
- Paul's new scene saved, but the page stayed put. The storyboard page compiles the first time it's opened after a restart, which on Windows can take a while.
- Reproduced here: save, then the story page opened in 6 seconds.

**Test.** Redraw T6 panel 3: no server in the background.

### D78: Four general fixes from the skate park (T7) (2026-11-12)

T7 (the skate park, the first generality test) gave four panels. Paul judged panels 1 and 4 fine. In 2 and 3 the bowl had gone and no trick was shown. The records and the plan show three causes:
- the bowl taken for a fruit bowl;
- no way to put Kai in the bowl or riding;
- cameras 2 and 3 facing the steps, away from it.

The last two need a design, set out below. Four plain faults also showed, each of which would hit any scene. They are fixed now.

1. **Framing words follow image 1 for people standing, as D68 did for seated.**
   - Panels 2 and 3 were named "medium shot, from the waist up" and "cowboy shot". The geometry (a 73° lens at 5.3 m) shows both people whole, about a quarter of the picture high.
   - GPT drew them about twice image 1's size, which the check failed.
   - The request now names the shot the geometry gives (long shot here), unless:
     - it is over-the-shoulder;
     - it is a full shot only just cut at the ankles (D48);
     - wide and long, both being the whole body small.
   - This fault has now shown in two scenes (T6 seated, T7 standing).
2. **A prop the words give to someone is theirs.** The staging said "phone … held by Rosa" and "skateboard … used by Kai". Neither was linked to its person:
   - the phone was stood on the ledge as a box;
   - the skateboard was a 75 cm block in front of Kai, as well as in his hand.

   Now "held / carried / used / ridden / worn / pushed / played by <name>" makes the prop that person's. It is in their hand, tagged on them, and left out of the floor props, the "Props" line and the props check. Any prop already given to someone (D36) is also left out of those.
3. **A metre or more across is never a table-top thing.** "Big concrete bowl, about 5 m diameter" matched "bowl" in the table-top words (D62) and was moved onto the ledge at 13 cm. A stated size of a metre or more now overrides the name.
4. **Above the picture is drawn out, not mirrored.** Where a portrait camera sees above the venue views, the views were mirrored upwards.
   - In panels 1 and 3, a brick building and its screen hung upside down in the sky, and the finished background kept them.
   - The top line is now drawn out and softened, as the floor below already was (D64), and the plate request finishes it sharp.
   - Cameras whose cut changes get a new plate the first time: one picture each.

**Not fixed yet: places and actions.** These need a design.
- A bowl, a pool, a slope or a stage is a place the story happens in, not a prop.
- A panel that says "drops into the bowl", "skis down", "jumps out" needs that person in that place, in that action, with a camera that sees the place.
- Today:
  - stand-ins only stand, sit, lie or walk;
  - a character's place doesn't change between panels unless a walk is set;
  - cameras frame the people, whatever is behind them.
- T8 (the ski slope) and T11 (the skydive) will show the same gap. Per the test rule (two scenes before a fix), it is designed once T8 confirms it.

**Tested.** All unit tests pass. On a copy of Paul's skate park scene, the phone and skateboard are now Rosa's and Kai's, and the floor props are the ledge and the bowl.

### D79: Plan for places, actions and things that move adopted (2026-11-12)

Paul approved `VP_Places_Actions_Movers_Plan_v0.2` (in the Project).
- **What it covers.** Paul's three lists:
  - people in cars, chases, swimming, sport, zoos, jungles and deserts;
  - 100 settings and the iconic scene types;
  - 100 short film ideas.
- **The building blocks:**
  1. setting kinds;
  2. areas;
  3. actions;
  4. where each person is per panel;
  5. things that move;
  6. groups;
  7. changes over time;
  8. cameras for action;
  - plus hands, screens and voices, and a few special shots.
- **Seven stages,** each tested on two scenes before the next:
  1. areas, actions, places per panel, cameras that see the action;
  2. hands, screens and voices;
  3. things that move;
  4. inside vehicles and one scene per place;
  5. groups and sport;
  6. changes over time;
  7. special shots.
- **Rules kept:**
  - no 3D room: areas are shapes with heights on the top-down plan (D29);
  - words come from the existing story-to-panels step, from fixed lists;
  - corrections stay on the floor plan.

### D80: Stage 1: areas, actions, places per panel, cameras that see the action (2026-11-12)

**Failure (T7, the skate park).** Panels 2 and 3 lost the bowl and the trick:
- the bowl was a 13 cm table-top "bowl";
- Kai stood beside Rosa, because image 1 said "standing";
- the cameras faced the steps.

**What's built.** Stage 1 of `VP_Places_Actions_Movers_Plan_v0.2` (D79), all from the words of the existing story-to-panels step:

1. **Areas (`AREA:` in the setting).**
   - **Kinds:** a part of the ground that's raised, lowered, a slope, steps, water or marked, with its size, depth, height or fall.
   - **Stored as** `PlanLevel`s (D29) with `kind`, `round`, `dropM` and `fallDeg` (slopes and tiers) and `waterM`.
   - **Placed at real size beside the group:** towards the venue view that names it (the "deep bowl and street section" view for a skate bowl), else behind the group; or centred on them when the spot puts them in it.
   - **The plan's bounds grow** to hold them, as a ski run outgrows any room.
   - **A prop of the same name gives way:** it was the area misread.
   - **Added to existing plans** when the setting or the story is saved, even with positions approved: nothing approved moves.
   - **Shown on the setting card,** where they can be removed.
2. **Actions (`DOING:` per person per panel),** from a fixed list of 27:
   - stand, walk, run, sit, lie, kneel, crouch;
   - ride, drive, swim, dive, jump, fall, climb, dance;
   - fight, throw, kick, catch;
   - phone, read, write, type, eat, drink, cook, play.

   Each has what it's on or with: "ride (skateboard)". With no DOING, clear verbs in the panel's words are read (English, with "runs her hand", "falls silent" and the like left out). Sitting, lying, kneeling and crouching set the posture (D37) too.
3. **Where each person is (`PLACE:` per person per panel).**
   - **Ways of placing:** in, at the edge, on the far lip, up the far wall, at the top or foot, beside someone.
   - **"Far"** is away from the others, not from where that person happens to be.
   - **New verbs** move people into areas too: drops into, dives into, rides, skates, swims, climbs.
   - **Carried on panel to panel** (D35, D36), and applied on save even with positions approved.
4. **Image 1.**
   - **Areas drawn at true size:** a hollow's rim and shaded hole, water in blue at its surface, a slope with an arrow down it, tiers with lines, a marked floor outlined. Labelled with depth, fall or height.
   - **A hollow's bottom isn't drawn:** the near rim hides it, and drawn it showed as a second ellipse.
   - **Stand-ins:** the label says the action ("RIDING SKATEBOARD"); a board or skis are drawn under the feet; a jumper is lifted, with a shadow; a swimmer is under blue to the shoulders.
5. **The request.**
   - A "Doing:" line.
   - The area lines (who is in it and how far below; what is in view), now in the short request too.
   - The legend names areas and label actions.
   - Something ridden isn't "in his right hand".
   - A prop held is said once, in the hand the profile already has it in.
6. **Cameras.**
   - A shot scores +2 when the area its people are in or by is in view, −2 when it isn't.
   - A shot of people on different floors aims between their faces.
   - A prop hides a face when its top rises above the line from the lens to that face, each from its own floor, so a knee-high ledge on the rim hides a skater down in the bowl. Named two-shots now avoid that too.
   - No camera stands in water or down in a hollow.
7. **Also:**
   - A height said against the body ("knee-high", "hip-high") is that height: "knee-high" had matched "high" and stood 1.1 m.
   - The stored height gives way to it.

**Checked on a copy of Paul's skate park**, re-run with a reply in the new format:
- **Panel 1:** both on the rim, the bowl in front, its outline on the real bowl in the venue picture.
- **Panel 2:** Kai in the bowl, riding, Rosa on the rim; the camera tilts down between them, clear of the ledge.
- **Panel 3:** Kai up the far wall.
- **Panel 4:** Kai on the far lip, over Rosa's shoulder, the bowl between them.
- Every camera has the bowl in view.

**Limits.**
- Fences and glass (barriers) are read but not yet placed.
- A person down in a hollow is drawn whole, through the rim.
- Over-the-shoulder framing words still don't follow image 1 (D78).
- Big areas (a pitch, a long ski run) grow the plan, but the venue's views are still a 10–15 m room (stage 5).

**Tests:** `tests/places.d80.test.ts`. All 664 tests pass.

### D81: The exercise: five scenes run through the app without drawing, and the general faults fixed (2026-11-12)

Paul: "rather than having to fix every scene we do, can you do an exercise on the five settings and see if general improvements can be made."

**The exercise.** `scripts/exercise.ts` sets up the five generality scenes (T7–T11) as a user would: characters, venue, story, and a reply in the app's own format. It saves the storyboard, approves positions and chooses cameras. For every panel it writes image 1 (as the grey-box room), the floor plan from above with the camera, and the picture request. No pictures are drawn, so it costs nothing and runs in seconds.

```
STORYBOARD_FRAME=box npx tsx scripts/exercise.ts <folder>
```

**It does not test** what GPT draws from image 1, or the venue pictures. Only real draws test those.

**Faults found and fixed (all general):**

| Fault | Seen in | Fix |
| --- | --- | --- |
| Two people sent to the same place stood on one point, and the camera stood there too | ski, skydive | The later one steps aside, a pace at a time |
| "Skis down the slope" left the skier at the top | ski | "Partway down", "down", "in the middle of" place someone out on an area |
| A prop whose description mentions a table-top thing became one (a DJ booth "with a laptop on it" was 20 cm tall) | boat | Only the prop's name makes it a table-top thing |
| Small things with no size were 75 cm tables (a kettle) | camp | More small things known by name; the setting step now asks for every prop's height and width, and for two of a thing as two lines |
| Small things were stood on the nearest prop, a campfire | camp | Only onto real surfaces |
| Someone falling was still "kneeling" from the panel before; labels read "KNEELING, KNEELING" | skydive, camp | Moving actions end a carried posture; a posture isn't said twice |
| Outdoor venues were sized from any word in their description ("flat green farmland" made an airfield a small room); a deck or clearing was 30 m square | skydive, boat, camp | Outdoors, only outdoor kinds are read; decks, boats, clearings, terraces and yards are 8 × 12 m |
| "At the rail" outdoors put someone 9 m away | boat | Outdoors, going to a named side is a few paces |
| "On the landing field" made a 4 m balcony | skydive | "Landing" followed by field, strip, zone or pad isn't a landing |
| "Stares down the slope" got a high angle from above | ski | Looking down a slope, road, corridor or the like isn't looking over an edge |
| Someone in a hollow was drawn whole, in front of it | skate | The stand-in is cut at the near rim, as the camera sees it; and the camera goes up to 3 m and tilts down to see in |
| "Leo is cooking the kettle" | camp | "Cooking with the kettle" |

**Left for their stages:**
- T11's three places in one scene, and two people strapped together (stage 4).
- Props are round in image 1, so a 2 m log is a 2 m drum.
- A two-shot of people 8 m apart shows them small.

**Tests:** `tests/exercise.d81.test.ts`. All 671 tests pass.

### D82: Older scenes brought up to date in one click (2026-11-12)

**Failure.** Paul redrew the skate park twice after D80 and got the old result: no bowl in the plan, Kai on the flat by the steps in panel 3. D80 only took effect after "Rewrite from the story", which is an extra step nobody should need (the app does the heavy lifting).

**Fix.** "Update the layout" (the amber notice a scene shows when the layout rules have moved on; rules are now 15) does it all from what the scene already has:
- **A prop that is really an area becomes one.** A thing a metre or more across whose name is a hollow, water, a slope, a stage, stands or a pitch, and isn't furniture ("big concrete bowl, about 5 m diameter"), moves from the props to the areas, in the setting, on every shot and in the plan.
- **The panels' existing words place people at parts of an area:** "at the near rim of the bowl", "on the far lip of the bowl", "toward the far lip", "to the top of the slope". "Drops into the bowl" puts the person in it in that panel, not walking towards it.
- **Cameras prefer the venue view that shows the area** (+3 with it behind, −3 without). The bowl is only in the venue's "deep bowl" picture; a camera facing the graffiti wall had the bowl outlined over a wall.

**Checked on a copy of Paul's scene, as saved:** the bowl is an area; panel 1 has Kai at the near rim and Rosa on the opposite edge; panel 2 has Kai in the bowl, riding, the camera at 3 m looking in; panel 4 has Kai on the far lip. All four cameras have the venue's bowl view behind.

**Limit.** The plan's bowl and the bowl in the venue's picture are not the same shape or place: the outline sits beyond the photo's bowl. GPT is told the outline is the bowl; it may follow the photo's instead. Making the plan's area match the picture is the next thing to solve if the draws show it.

### D83: An out-of-date layout updates itself (2026-11-12)

**Failure.** After D80 and D82, Paul drew the skate park three more times on the old layout. His database shows why: layout rules 14, no bowl area, the old cameras. The fix sat behind "Update the layout", a button he had no reason to press; and with his cameras approved it would have stopped with "the cameras are approved and locked". He should not have to know any of that.

**Fix.**
- Opening a storyboard whose layout is out of date updates it by itself when no picture is approved yet (nothing to protect): areas from the setting, places from the panels' words, cameras chosen again. A green note says it happened and that pictures need drawing again.
- With approved pictures the amber notice and its button stay, so nothing approved changes unasked.
- The update unlocks the cameras as well as the positions.

**Checked** on a copy of Paul's database as it stands, through the real page: first open updates (bowl area in, four cameras chosen, rules 15); second open does nothing.

**Working rule from tonight.** A fix isn't done until it works from Paul's saved scene with no extra steps, checked on a copy of his database through the page he'll open.

### D84: Joins between venue views fade into each other, and the plate is asked to close them (2026-11-13)

T7 panel 2 on the updated layout: the bowl and Kai's line were right, but on the right of the picture the bowl stopped at a hard vertical line and a second, different bowl wall began.
- **Cause.** A camera's background is cut from the 360° ring, which joined the venue's four views edge to edge. Panel 2's camera looks across the join between the "deep bowl" view and the "viaduct arches" view, 86% of the way across. The plate request says "change nothing", so GPT kept the line, and the picture kept the plate. The measured line in that plate is 2.6 times the picture's usual column change; ordinary edges are under 1.9.
- **Failure fixed (D38).** Any camera whose view crosses from one venue picture to the next: a wall, ramp, railing or floor breaking off at a line. It reaches generation through the plate, which is image 1's background.
- **Fix.**
  - The ring overlaps neighbouring views by 4° each side of a join and cross-fades them, instead of butting them together. On panel 2's cut the line drops from 2.4 to 1.4.
  - `frameJoins` works out where the joins fall across each camera's frame. The plate request names them: "image 1 is joined from photographs of the same place … they meet about 86% of the way across. Make it one continuous photograph there: every floor, ramp, rim, edge, wall, railing and roofline carries on smoothly across the join … with no line, step, break or double image." That is the one change the plate may make.
  - After each plate, `seamStrength` measures each join. Above 2.3 the plate is made once more; if the second is no better, the first that kept the place is used. `plate.json` records the joins and the measures.
  - `PLATE_RULES` is 3, so every camera's plate is made again once (about 7p each).
- **Checked** on a copy of Paul's database with his skate park views: the predicted join for panel 2 is 0.861, where the line sits in his picture (0.86). Joins for panels 1, 3 and 4 are at 0.72, 0.78 and 0.56, all now cross-faded.
- **Known limit.** The cross-fade leaves a short ghosted strip (two rims faintly overlapping) for the plate request to resolve; the check measures hard lines, not ghosting. The venue's views are still 768 pixels wide; "Make them full size" on the venue page would sharpen every background.

### D85: Two-shots keep the pair off the frame's edges; the check no longer fails someone drawn in from an edge (2026-11-13)

T7 after D84. Panel 1 redrawn and right, panel 2's bowl continuous, panel 3 passed or nearly. Panel 2 was still failed: "Kai is about 75% of the way across the picture; image 1 has them about 97% across." GPT's picture was the better framed of the two.
- **Cause.** A named two-shot sized its lens to the pair's spread plus 45 cm each side, so a pair five metres apart sat at the frame's very edges: Kai 97% across in panel 2, 101% in panel 3, Rosa 13–16%. GPT pulls people in from the edge, and the check then failed it.
- **Failures fixed (D38).** Image 1 with the main people squeezed against the sides, and good pictures failed for framing them better. These reach generation through the camera choice and the picture check.
- **Fix.**
  - The named two-shot's lens allows two-fifths of the pair's spread more, plus the 45 cm. On Paul's skate scene: panel 2 Kai 86% and Rosa 24%; panel 3 Kai 88% and Rosa 23%.
  - In the camera scoring, anyone the panel needs whose middle is beyond about 85% across costs 1.5, so a camera with room round them wins.
  - The check: someone image 1 puts within 12% of a side edge, drawn further in but still on that side, isn't marked out of place.
- **Not applied to existing layouts.** `LAYOUT_RULES` isn't raised: that would update the skate scene's cameras and mark its three drawn panels as out of date. New scenes, and "Update the layout", use it.

### D86: Down a slope from the words; someone's own gear goes with them; a plan grown for its areas keeps its size (2026-11-13)

T8, the ski resort, five panels. Paul: "ok, not great". Three faults:
- **A disc of ice** in front of the pair in panels 2, 3 and 5. The setting listed "Tom's skis" and "Elin's skis" as props. With no "held by", each stood on the snow as a drum 1.6 m across in front of them, and GPT drew a round slab.
- **Panel 5: Elin wasn't further down the slope.** Panel 4 says she "pushes off and starts down the slope", with PLACE "on the ski run". She was already standing in the run's area at its top, so the place counted as done and the verbs were never read. Panel 5's Tom "follows after Elin … down the slope" stayed at the top too.
- **Everything looks flat.** With nobody moved down the run, no camera was ever on the slope or looking along it.

Found while checking:
- "Update the layout" (and the D83 automatic update) would have wrecked this scene. `syncRoom` put the plan back to the venue's 30 × 30 m, cutting the 40 m ski run to 0.8 m and moving both skiers 13 m.

- **Failures fixed (D38).**
  - Gear drawn as an object on the ground.
  - People left standing when the words take them down a slope or after someone.
  - A layout update that shrinks the scene's areas.

  These reach generation through image 1's positions and props, and the camera choice.
- **Own gear (`settleProps`).** A prop named "Name's thing", where Name is in the cast, is that person's: in their hands or on them, not on the ground. Not for a car, van, boat, plane, bike, table, chair, sofa, tent, house and the like, which people don't carry.
- **Down a slope (`blockingFromWords`, rule "downhill").**
  - A move verb (or "starts", "pushes off", "sets off", "skis", "shuffles", "follows", "heads", "snowboards") followed within the sentence by "down the …" or "downhill" moves the person down the scene's slope along its fall line.
  - About 5 m for a proper start, or 2 m for slow words ("shuffles", "tentative", "inches", "careful", "walks", "steps").
  - Following someone puts them 2.2 m above that person on the slope.
  - Never past the foot of the slope.
  - Only where the scene has a slope area: "walks down the street" on the flat moves nobody.
  - A PLACE line that names the area someone is already in no longer stops their verbs being read.
- **Room kept (`syncRoom`).** A plan that has areas keeps at least its own size when brought to the venue's room.
- **`LAYOUT_RULES` = 16**, so a scene with nothing approved updates itself once.
- **Checked** on a copy of Paul's ski scene through the same update as the page:
  - the run is kept at 40 m, and both pairs of skis go with their owners;
  - panel 4: Elin is 5 m down the run;
  - panel 5: Tom is 2.2 m above her, following;
  - panels 1 to 3: cameras stand a few metres down the run, looking up at the pair.
- **Not fixed.**
  - Panel 5's shot has only Tom in it, as the panel was written, so Elin is out of frame. To show her turned to watch him, the panel needs Elin in the picture and words for it.
  - The venue's own pictures show a flat beginner area. Backgrounds come from them, so the slope shows only in where people stand and how the cameras look up at them.

### D87: Real action gets time to happen, and the writer shows every action a line reacts to (2026-11-13)

First video test: four clips from the approved skate park panels, using the app's own prompts and settings (Kling 3.0, 720p, one shot).
- Clips 2 and 4 were usable first time.
- Clip 1 (3 s): Kai crouched at the rim and the clip ended.
- Clip 3 (3 s): Rosa says "That was clean! Do it again!" but no clip shows a trick. It fell between panels 2 and 3.
- Kai, Rosa and the place were the same in all four clips.

- **Failures fixed (D38).**
  - A clip too short for its action.
  - A line reacting to something never shown.

  These reach generation through the clip length and the panel-writing request.
- **Length (`deriveDuration`, `panelSeconds`).**
  - A panel whose words have real physical action gets at least 5 seconds (`ACTION_MIN_SEC`). That covers dropping in, riding, a trick, a flip, a jump, a dive, swimming, running, chasing, kicking, throwing, catching, falling, climbing, skiing, pushing off, tackling, fighting, dancing, crashing, spinning, surfing and the like.
  - A spoken panel is still sized to its line, but never below that floor.
  - The check matches lower-case words only, so a name such as Chase isn't read as an action.
- **Writing (panel request).** Two new rules:
  - a panel with real physical action lasts at least 5 seconds;
  - every action the story depends on is shown in the panel where it happens, and anything someone reacts to is shown before the line, never left between panels.
- **Not changed.** The validator and the shot director use the same floor, so a 5-second action panel with a short line isn't flagged as too long.

### D88: An action from a standing start gets 3 seconds more (2026-11-13)

Paul re-ran the two short clips himself at 5 seconds (D87).
- Clip 3 (Kai already riding, ollie off the lip, then Rosa's line) was good.
- Clip 1 was still too short: Kai set his board on the coping, leaned, and the clip ended before he dropped in.

- **Failure fixed (D38).** An action that starts from standing still runs out of time while the person gets ready. It reaches generation through the clip length.
- **Rule (`actionFloor`).**
  - A panel with real physical action gets 5 seconds (D87).
  - If its words also have a build-up from stillness, it gets 3 more, so 8 seconds. Build-up words include: "ready to", "sets his board", "lines up", "gets set", "crouches", "steps onto", "puts his front foot", "positions himself", "winds up", "takes a run-up", "stands at the top / edge / rim / lip / start".
  - The panel-writing request says the same.

### D89: In a video clip the people shown stay to the end, and an action clip's background moves simply (2026-11-13)

Paul ran clip 1 at 9 seconds and clip 3 at 6 seconds (D88). Both actions now happen: the drop-in and carve, and the ride up with the landing. Two faults:
- **A stranger took over clip 1.** Kai dropped in and carved away from the middle of the picture. A young man in a black hoodie then rode in from the front, and Kai was gone for the last third.
- **Background people moved oddly.** One walked as if skating without a board.

- **Failures fixed (D38).** A main character replaced by someone new, and strange background movement during action. They reach generation through the video prompt's closing lines (`composeKlingPrompt`).
- **Lines added.**
  - "[Names] stay in the picture to the end of the clip; no one else comes into the foreground or takes their place." This is left out when the panel has someone walking off, leaving or going out of frame.
  - In a clip with real physical action (D87) and background people: "Background people stay in the distance and move simply: standing, talking or walking normally."
- **Not known yet.** Whether Kling keeps to these lines in long action clips. A re-run of clip 1 will show it.

### D90: During real action, background people stop and watch (2026-11-13)

Paul's 9-second drop-in (clip 1), background frame by frame:
- **The BMX group changed count.** One rider and a bike became two bikes, then one again, and the riders swapped places.
- **A skater walked.** A man in a blue cap "walked" with his legs while his board slid along under him.

The clip's prompt asked for "a few skaters and BMX riders … riding the street section". That asked Kling to animate several hard movements at once, in the background of a clip whose main subject was itself skating.

- **Failure fixed (D38).** Background people and things that multiply, swap or move impossibly while the main action plays. It reaches generation through the video prompt (`composeKlingPrompt`).
- **Rule.** When the panel has real physical action (D87) and background people:
  - the scene line keeps the setting's own description of them, but says that "during this moment they have stopped to watch, standing still", far off and out of focus;
  - the closing line (D89's second line, replaced) says: "Background people stay small, far off and still; nobody else rides, skates, cycles or crosses the picture, and every bike, board and person in the background stays one of each."
- **Clips without action** keep the background as written.

### D91: Silence around the line, and panels that join up (2026-11-13)

Paul's verdict on the cut scene: "they are all ok … they don't quite join up, but as individual clips they are ok." Two faults, and the cost:
- **Mumbling before the line.** In the 6-second clip 3, Rosa said something unintelligible early on. Her line comes at the end, after Kai lands. The prompt's guard said only that "Only Rosa has intelligible dialogue", which leaves room for unintelligible sound before it.
- **Clips don't join up.** The panels were written as separate moments, so where a clip ends isn't where the next one's picture starts.
- **Cost.** About 300 credits for the four usable clips (about 23 seconds), including the learning re-runs.

- **Failures fixed (D38).** Sound before or after the line, and cuts that jump. They reach generation through the video prompt and the panel-writing request.
- **Video prompt (`composeKlingPrompt`).** The speaker guard now reads: "Only [Name] has intelligible dialogue, and only the line above, once. Before and after it nobody speaks, mumbles, murmurs or makes any vocal sound; [Name] stays silent until the moment of the line. No repeated words or additional speech."
- **Panel writing.** A new rule: "Make the panels join up: each panel's action ends where the next panel's picture starts (the same people in the same places, doing what the next panel begins with). If someone moves somewhere, they get there within the panel."
- **Not done yet.** Using the next panel as Kling's end frame, which Kling 3.0 supports, would force the join. It's worth testing on the ski scene, where shots share a camera.

### D92: Who the product is for: frequent short-form producers, not cinema (2026-11-13)

Paul, after the first video test: "this product market are frequent content producers looking to post short reels, be that product demos or ads or mini drama. This is not for someone trying to create a hugely cinematic experience."

- **For:** people who post often: 15–60 second vertical reels, product demos, ads, mini-drama episodes. The same characters, presenters, products and places come back post after post.
- **What they need:** a usable reel quickly, in one or two passes; the same faces, products and places every time; low cost per reel. The skate park test showed the clips were good enough as individual clips, and cheap: about £2 for the scene on Kling 3.0 at 720p.
- **What this changes.**
  - **Speed over precision.** Panels are judged "right enough by eye". The layout guides the picture rather than acting as a pass/fail test, and no more effort goes into exact blocking.
  - **Reuse is the core.** The character and venue library, which worked from the start, is the main value. Products should join it: a product reference that looks the same in every clip.
  - **Real photos.** Uploaded photos of a real shop, product or place should come before any further invented-venue work.
  - **The finished reel.** Clips that join up (D91), and later captions, music and export at reel sizes, count under D38's "makes the finished video better to watch".
- **Not the aim:** feature-film cinematography, exact floor plans and fine 180-degree staging. The rules already built stay, but nothing more is added for these.

### D93: Lines framed on speaker and listener; Dutch angles only when asked for (2026-11-13)

Paid On Time scene 1, rewritten with the D87–D92 rules and drawn. Paul:
- "Shot director: the people are falling over." Panel 7's viewfinder was rolled 20°.
- Panel 6 "seems a far away shot for dialogue between Chase and Jade".
- Panel 7 "is all wrong".
- In panels 3 and 5, the table is a long way from the group.

- **Causes.**
  - The writer listed all four of the group as in frame for every line. So every spoken panel was a four-person group shot from 5–7 m, and the line between two people played as a wide group picture.
  - Panel 7's words had Marcus and Nina's "uneasy looks". The mood rule (D27) read "uneasy" as a reason for a Dutch angle, which tilted the frame and the stand-ins.
  - In the group shots, GPT pulled the cocktail table towards the camera, away from where image 1 has it. The check caught it (panel 3, "Room and props").
- **Failures fixed (D38, D92).** Dialogue shot too wide to read faces, and frames tilted without being asked for. They reach generation through the camera choice and the panel writing.
- **Closer for lines (`closerForLines`).** Applied when the writer's reply is read. A spoken panel with three or more people in frame keeps:
  - the speaker;
  - anyone the panel's words name, such as a described reaction;
  - if no one else is named, the last person who spoke before (the one being answered).

  The others are still present and can be seen at the edge. The panel-writing request asks for the same: the speaker, the person spoken to, and anyone whose reaction is described.
- **Dutch angle (`dutchFor`).** Only when the panel or the user names one. Mood words no longer tilt the frame (D27's mood rule removed).
- **Not fixed.** GPT moving the table forward in wide group shots. The check flags it and "Try one more fix" redraws it. Closer framing on lines should make it rarer.

### D94: Telling a lie isn't lying down; the writer's "stand" wins (2026-11-13)

Paid On Time scene 1, panels 8 and 9: Chase drawn lying flat on the floor of the launch party. Panel 8's words: "Chase scoffs, leans back a little … he lies and dismisses her while speaking in a bored tone." The posture rule (D37) read the bare "lies" as lying down. The posture then carried into panel 9, the image 1 stand-in was drawn lying, GPT drew him on the floor, and the check passed it because it matched the layout. The writer's own DOING line for Chase in both panels said "stand".

- **Failure fixed (D38).** A person drawn in a posture the story never meant, from a word with two senses. It reaches generation through image 1's stand-in and the posture words.
- **Rule (`posturesFromWords`).** "Lies", "lying" or "lay" means lying down only with a body word (down, back, flat, still, face up or down, on his back) or something to lie on (on the bed, in the grass). "Lies to her" and a bare "lies" are left alone.
- **Rule (`planForShot`).** When the panel writer's DOING line says someone stands or walks, a lying, sitting, kneeling or crouching posture read from the words is dropped. This works on saved scenes at once: Paul's panels 8 and 9 show Chase standing with no layout update.
- **Checked** on a copy of Paul's database: Chase is standing in every panel of scene 1.

### D95: A scene's fixed cameras, measured from the table; people stay put at it (2026-11-13)

Paul's pipeline, after the first video test and today's redraws ("we can't keep redrawing; we have to get some stuff fixed across the board"):
1. story and characters;
2. the venue with a locked 360 view;
3. key props fixed with pictures;
4. the layout fixed, with cameras placed from it and measured from one reference point (the table);
5. the storyboard drawn.

Steps 1, 2 and 5 were working. This decision is step 4. Step 3 comes next.

- **What was wrong, found on a copy of Paul's scene 1.**
  - **People moved round the table.** The writer's PLACE line "Chase - at the cocktail table" in every panel moved Chase to a new spot on each read: (−0.1, 9.8), (1.6, 9.1), (0.3, 9.4), (2.2, 9.9), (1.5, 11.2). Every camera saw a different layout, faces turned away, and someone else's shoulder filled an over-the-shoulder shot.
  - **Every panel got a camera of its own.** Nine panels had eight or nine set-ups, some 6–10 m from a two-person line, each needing a new background.
- **Failures fixed (D38).** A layout that changes between panels when nobody moves, and cameras that differ shot to shot and stand too far off. They reach generation through image 1 and the camera choice.
- **Staying put (`blockingFromWords`).** A PLACE line naming a prop someone is already at (within the prop's size plus 1.4 m) leaves them where they are. Their verbs can still move them.
- **The fixed set (`sceneAnchor`, `coverageFor`, `withCoverage`).**
  - **Anchor.** The point everything is measured from: the table, bar, counter, desk, bench, booth, fire, bed or sofa within 2.5 m of the group; otherwise the middle of the group.
  - **Side.** Every camera stands on the side of the line of action the scene's design chose (R-180).
  - **Set-ups.** They are built once, from where everyone stands in the layout:
    - a wide of everyone, about 4 m or more from the anchor;
    - a group shot, about 2.4 m or more;
    - an over-the-shoulder camera for each speaker, over the other's shoulder, 1 m behind;
    - a two-shot of a pair, when the panel or the genre (comedy) asks for one;
    - a close shot of one person, about 1.6 m away.
  - **Choosing.** Each panel takes one by who it shows: three or more, or an establishing or wide shot, takes the wide or group; two people takes an over-the-shoulder on the speaker; one person takes the close shot. The same set-up is reused whenever it still sees every needed face from where people stand in that panel, turning slightly to follow if someone has shifted. If it can't, the nearest variant that does (another angle, lens or distance) becomes the set-up.
  - **Left to the old rules.** Arrivals and exits (a mark, or a walk of more than 1.5 m), anyone more than 3.5 m from the anchor, and shots the panel names that the set doesn't hold: point of view, profile, insert, close-up and extreme close-up.
  - **Size words.** The panel's size word still goes on the camera, so the prompts say medium shot, cowboy shot and so on.
- **`LAYOUT_RULES` = 17**, so a scene with nothing approved updates itself once.
- **Checked** on a copy of Paul's scene 1 through the same update the page runs:
  - nobody moves between panels 2 and 8;
  - panels 2, 3 and 6 share one wide (about 5 m);
  - panels 4 and 7 share the over-the-shoulder on Jade;
  - panels 5 and 8 share the over-the-shoulder on Chase;
  - panels 1 (Jade arriving) and 9 (Jade walking off) keep their own;
  - that is five set-ups for nine panels, all on one side and none further than about 6 m.

### D96: A scene never changes by itself; saved scenes are snapshotted before changes ship (2026-11-14)

This is stage 0 of the fixed-set redesign agreed on 14 November (doc: "Storyboard redesign: a fixed set like a video game").
- **The failure.** On 13 November D83's automatic update rebuilt Paul's nearly finished launch-party scene when he opened it, and my rule changes ran on scenes they were never checked on.
- **Rule.**
  - The storyboard page no longer updates a layout by itself.
  - The out-of-date notice says newer rules are available, that this is optional, and that nothing changes unless Paul presses "Update the layout".
- **Check (`scripts/snapshot.ts`).** It records, for every panel of every saved scene, where each person stands, their posture and doing, and the camera, as the app works them out. Run before and after a change against a copy of Paul's database: any difference is listed, and a change that moves people or cameras in a scene it wasn't meant for doesn't ship.
- **Baseline** taken on Paul's restored database (5 scenes).

### D97: The fixed set: a 360° around each camera position, sliced per shot (2026-11-14)

Stages 1 and 2 of the fixed-set redesign, up to proof step 1. Paul's order of work: story, characters, props, basic venue views, a locked floor plan per scene (people, props, camera positions), then a 360° built around each camera position, and each shot cut from it by shot type.

- **Failures it fixes (D38).** The background and props changing between panels, and changing size between cameras. It reaches generation through image 1's background.
  - **The 360° had no depth.** There was one ring of views for the whole venue, centred nowhere, so a camera 5 m from the table and one 1 m away saw the back wall at the same size.
  - **Props were drawn by GPT every panel.**
- **The set (`src/lib/domain/setRender.ts`).**
  - **The room shell:** floor, walls at the floor plan's bounds and a ceiling (none outdoors). Each wall is covered by the venue view whose look direction faces it.
  - **Set pieces:** props that stand on the floor (not held, not on a table, 0.5 m or taller), each a picture at its fixed spot and real width and height. Flat things (backdrop, sign, screen, banner) face the scene's reference point; round things turn to the camera. Each has a soft shadow on the floor.
- **Rendering.**
  - `renderView` sees the set from a camera with the app's own camera model (`pictureXY` inverted), so a stand-in drawn by the layout picture lands on the floor spot the set shows. A test checks a set piece lands where `pictureXY` puts it.
  - `render360` is the full 360° around a camera position; `sliceIn360` marks where each shot falls on it.
  - Each shot is rendered fresh at full sharpness, which gives the same picture as cutting it from a stored 360°.
  - Two shots from one position with the same lens are identical, pixel for pixel.
- **Textures for now (`src/lib/setImage.ts`).**
  - **Walls:** the upper 60% of each venue view, above where its floor starts. The wall height comes from the pictures' shape (7.4 m for GLOWVANE).
  - **Floor and ceiling:** tiles from the nearest part of a view; the floor tile is blurred.
  - **Set pieces:** their reference pictures, cut out where the background is plain.
- **Proof step 1** (`scripts/set/proof.ts`, on a copy of Paul's restored launch-party scene with its fixed cameras): 9 camera positions, each with its 360° and the slices of its shots.
  - Panels 5 and 8 share a position and come out identical, as do panels 7 and 10.
  - The table, backdrop and plinth are the same objects at believable sizes from every position.
- **Not good enough yet.**
  - **Set pieces** use crops from other pictures, with the room still round them. They need proper cut-out pictures, made once with a clear background.
  - **Walls** are photos with their own depth, so they read like murals.
  - **The floor** is a blurred placeholder.

  Each of these is a picture made once per venue: wall elevations (straight-on, floor to ceiling) and cut-out set pieces. They need GPT, so they run from Paul's app, with his key, once he approves.
- **Saved scenes:** the snapshot (D96) shows no differences.

### D98: Build the set: the set's own pictures, made once per venue and approved (2026-11-14)

Stage 1's in-app part of the fixed-set redesign: a "Build the set" page for each scene (Scene → Build the set).

- **Failures it fixes (D38).** Proof step 1 showed three faults in the set:
  - walls covered by venue views read as murals: the views are in perspective, with tables in front;
  - set pieces carry their old background (the GLOWVANE backdrop picture has a person's head in it);
  - the floor is a blurred strip.

  It reaches generation through image 1's background once stage 3 draws the people on the set's view. Until then it changes no panel picture and no floor plan.
- **The pictures (`src/lib/domain/setPictures.ts`, `src/lib/setPictures.ts`).** One GPT picture each, about 7p:
  - **A wall:** for each venue view, the wall it looks at, straight on, floor to ceiling, without people or anything standing in front of it. Outdoors, the scenery as a flat backdrop, ground to sky.
  - **The floor:** seen from above, about 2 × 2 m, even enough to repeat.
  - **A set piece:** drawn alone on a plain colour the prop doesn't have (green, or magenta for green things), then cut out, the colour's rim pulled back and trimmed to the piece, so it fills its real width and height.
- **Approval.** A made picture is shown beside the one in use, with "Use this", "Discard" and "Try again". It is kept on the venue (new column `set_pictures`), so every scene at the venue shares it. Using one leaves the venue approved, and "Go back to the venue's picture" undoes it.
- **The set uses them (`sceneSet`).** A wall with its own picture uses all of it; a piece uses its cut-out; the floor its picture. Anything without one falls back as in D97.
- **Previews.** The page shows each camera position's 360° with its panels' slices framed, and what each panel sees, without people, rendered from the saved floor plan (no layout update).
- **Set pieces, two general fixes found on the page.**
  - A prop with no height set takes it from its words. Scene 1's table had none, so it wasn't in the set.
  - A set piece with no picture uses the same-named prop's picture from the scene setting or another scene at the same venue: one table, one picture, one cut-out.
  - Someone's own things aren't set pieces ("Elin's skis", "skateboard … used by Kai"), nor are table-top things (cocktails).
- **Checked.** Tests: 700 pass, including a stand-in GPT run from making to use. The page and previews were rendered on a copy of Paul's data; no scene, plan or panel is written by any of it.

### D99: The app clears its build cache when it starts (2026-11-14)

- **Failure.** Twice, after the app was stopped and its data file replaced (the restore on 13 November, the backdrop removal today), the first page failed with "ArrayBuffer is not detachable and could not be cloned" and the app showed nothing. Deleting `.next` fixed it each time. It doesn't happen on Node 22 here, so it is probably Next's cache on Paul's Node version.
- **Fix.** `npm run dev` now clears `.next` first (`scripts/clean-next.cjs`, run as `predev`), so Paul never needs that step. The cost is about 10 seconds on the first page load after starting.
- Not a picture fix (D38): it keeps the app usable after data changes.

### D100: Image 1's soft bands are named as unfinished (2026-11-14)

- **Failure.** Paul's redrawn panel 1 of Jade's Entrance had a blurred band across its top fifth, above the balcony. A tall portrait frame sees more ceiling and floor than the venue views hold. `backgroundForFrame` fills the rest by drawing the edge out and softening it (D64, D78), on the understanding that the plate request finishes it sharp. But a panel drawn without a plate (the default "photo" frame, or when a plate strays) sends that band straight to GPT. The request says "the room … stays exactly as in image 1", so GPT kept the blur. Across Paul's two launch-party scenes, 12 of 17 panels have such bands, up to a third of the frame at the top and again at the bottom.
- **Fix (a prompt line).** `framePadding` measures the bands for the shot's camera. When image 1 isn't on a finished plate, the request gets one more line (`softBandLine`): "the top 20% of image 1 is unfinished: a soft blur standing in for more of the place above. Draw it sharp and in focus … No blurred band anywhere in the picture." It does the same for the floor. Bands under 4% get no line.
- **Tried (Paul, 14 November).** Jade's Entrance panel 1 was redrawn with the line: the ceiling, beams and string lights above the balcony came out sharp, with no band, and there was no backdrop. Paul: "looks good". The picture check still flags the group as drawn about twice the planned size (closer to the camera than image 1).
- **Later.** The fixed set (D97, D98) has a real ceiling and floor, so stage 3's image 1 has no such bands.

### D101: The set takes the user's own pictures too (2026-11-14)

- **Why.** Paul made a cut-out of the cocktail table himself (a PNG with a clear background) and asked what else was needed. The page could only make pictures with GPT. A good picture he already has should go straight into the set: the table stands at its place in every camera's view and the 360°s.
- **What.** Each card on "Build the set" has "Use my own picture" beside "Make with GPT". The file becomes a candidate, with the same "Use this" and "Discard".
  - A set piece keeps its own clear background. A picture without one is cut out from a plain background, as GPT's are, and is then trimmed to the piece. If it can't be cut out, a note says it will stand as a rectangle.
  - Walls and the floor take the picture as it is.
- **Checked.** Paul's table PNG, sent to the page on a copy of his data, was kept with its clear background, trimmed, and stands at its place in the 360° from panel 2's camera.

### D102: Cameras close enough for the shot (2026-11-14)

- **Failure.** On the fixed set (D98), the wide shots of Jade's Entrance showed the group tiny and far off, because that is where the floor plan put the cameras. GPT had been quietly moving the cameras closer when it drew the pictures, and the picture check flagged it ("drawn about 2.2 times the planned height"). Paul: only Jade's approach should be wide; "the rest should be much closer showing group or even closer for some of the dialogue shots". This reaches generation through the camera choice: once only the people are drawn on the set (stage 3), the set's view decides the size.
- **Three causes, three general fixes.**
  - **On the way in, for that panel only (`panelWords.ts`).** An "arriving", "crossing" or "approaching" mark is where someone is in that panel only. The next panel without a mark has them at their place. Before, Jade's crossing spot, 4 m from the group, was carried into every later panel, after the panel in which she reached them. "Turns to Chase" then kept her there, so every two-shot of her and Chase had to stand back to fit 4 m of floor.
  - **A group measured across the view (`coverageFor`).** How far back a group shot stands now comes from how wide the people are across the picture from that direction, not from the widest gap on the floor plan. Seen at an angle a group overlaps, so the nearest working set-up is chosen first, with a small preference for square-on views.
  - **Close sizes in 9:16 group panels.** A panel with three or more people that names a medium close-up, medium shot or cowboy shot frames the subject and the one they're with (their line partner, else the nearest) whole. The rest of the group may be cut by the picture's edges.
- **Jade's Entrance on a copy of Paul's data, with the layout updated.** Panels 1, 2 and 11 stay wide (arriving, crossing, walking off). The group shots come in from 6–11 m to 2–4.5 m, and the over-the-shoulders from up to 11 m to about 3 m, with Jade at the table from panel 3 on.
- **Saved scenes don't change by themselves (D96).** The snapshot shows no differences until a scene's layout is updated, which is done only when Paul asks.

### D103: Drawing on the fixed set: pictures say what is seen, words say the moment (2026-11-14)

- **Failure.** Words and pictures disagreed, and GPT followed one or the other unpredictably.
  - The backdrop came back in panel 3 although it was no longer a prop: the scene's spot words still said "near the illuminated GLOWVANE product display".
  - The group came out twice the planned size: image 1 showed them small, while the words said "medium close-up".

  Paul: decide which is more reliable, give GPT the images (background, props, characters, floor plan), and keep the request to "the story and the behaviour and actions of the characters and other people, i.e. extras".
- **Image 1 is the set (`src/lib/onSet.ts`).** It is the fixed set (D98) as this panel's camera sees it, with the stand-ins from the floor plan. Set pieces are drawn in a key colour in the stand-in layer and cleared, so the set's own table stands in front of whoever is behind it (`keyPieces` in `layoutSketchSvg`). Only the people's reference pictures go with it. There is no earlier approved picture and no prop picture, either of which could disagree with image 1.
- **The request (`setInstruction`, `PanelPrompt.image`).** It says image 1 is finished except for the people, and what the stand-ins, arrows and tags mean. Then:
  - which reference is whom;
  - each character's keep-traits;
  - the moment and emotion;
  - what each person does, how they're posed, where they look and what they hold;
  - the background people and what they're doing;
  - no text.

  Nothing about the room, props, light, sizes, distances or left-to-right order. Only the number of main characters is said. Background people are no longer "out of focus" against a room that stays sharp.
- **The set goes back (`pasteSet`).** GPT's picture keeps the stand-ins' area and every person the detector finds in it (background people included), each with room for a shadow. The set is pasted, feathered, over everything else. If GPT has moved the room too far (`ROOM_MOVED`, 0.12, to be checked on real pictures), nothing is pasted, and the asset's note says so. GPT's own picture is kept beside it (`…_GPT`).
- **A switch per scene.** "Draw on the fixed set" on the storyboard is kept in the scene's setting (`staging.onSet`) and survives saving the setting. When it's off, nothing changes.
- **Cameras: the panel's subject faces the camera (`coverageFor`).** Except over a partner's shoulder, a camera from behind the speaker or subject is refused. Panel 7's cowboy shot was from behind Jade, for her own angry line.
- **Checked.** 707 tests pass. The snapshot shows no saved scene changes. On a copy of Paul's data, image 1 for panels 3, 5, 7 and 10 shows the real table in front of the people behind it. Panel 7 now sees Jade's face, and only panels 7 and 11's cameras change when the layout is updated.

### D104: First test on the set: room height, no venue name, framing held, one retry (2026-11-14)

- **Paul's first three pictures on the set.**
  - Panel 5 kept the room; the set went back, with the room moved 0.078. But the bar was huge, its bottles the size of people.
  - Panels 3 and 7 came out as a different room, wider than image 1, with a big GLOWVANE sign. The room had moved 0.177, so it wasn't pasted back.
  - In all three GPT drew the people at its own sizes and places, not image 1's.
- **The bar was huge.** Each wall picture was stretched along its wall, 18–22 m, so the walls came out 12 m tall. Indoors the walls are now as tall as the venue's words say: 7 m for a warehouse, hall, atrium, ballroom or the like; 5 m for "high ceilings" or "vaulted"; otherwise 3 m (`roomHeight`). Each wall picture keeps its own shape at that height, centred on its wall, and is carried on to the corners by mirroring a strip at each edge (`atWallShape`). Mirroring the whole picture brought half the screen back at both ends.
- **The sign came from the venue's name.** The set request no longer names the venue ("set in the GLOWVANE launch-party venue" was enough for GPT to put up a GLOWVANE sign); image 1 is the venue. One line now holds the framing: "Keep image 1's framing exactly: the same camera position, angle, zoom and crop… Add no signs, logos, screens, displays or furniture."
- **When GPT moves the room too far to paste back, it draws once more,** and the one that moved the room less is used.
- **Still open.** GPT drew people at its own sizes and places in all three. To be seen on the next test.

### D105: On the set, where people are is said against the fixed background (2026-11-14)

- **Paul's principle, restated.**
  - The background is fixed and reusable.
  - The props are as their uploaded pictures, fixed in look like the characters, so they're the same every time.
  - What changes is the camera view.
  - GPT adds the people (and small props) in the right perspective, and the request is relative to the fixed background.

  Nothing may be fitted to one story (D38).
- **The failure it fixes.** In the first test on the set (D104), GPT drew the people at its own sizes and places in all three panels. The set request said nothing about where anyone was, so the stand-ins alone had to carry it.
- **What changes.** The set request now says where each person is relative to the scene's own fixed things, worked out from the same floor plan as image 1's stand-ins, so the words and the picture can't disagree:
  - "Around the cocktail table: Chase at the cocktail table, on its left, facing Jade; …";
  - "Behind Chase: the bar, as in image 1."

  It still gives no sizes, metres from the camera, light, room description or left-to-right list.
- **General.** The anchor is whatever the scene's focal set piece is, and the background is whichever venue view is behind the subject. Every rule from D103–D104 is the same for any venue and story: room height from the venue's own words, no venue name, framing held, one retry.

### D106: On the set, GPT is guided by four pictures and told the shot (2026-11-14)

- **Paul's design.** GPT works from:
  - the background, with the camera position and shot the app chose deciding how much of it is seen and how big (a close-up on Chase shows a little of the bar, large; a wide shot of the group shows a lot of it, smaller);
  - the characters, consistent;
  - the props, which like the characters never change their look;
  - where people and props are, from the floor plan.

  The request describes the shot and what everyone, extras included, is doing. GPT creates only that; the rest comes from the pictures.
- **What changes from D103.**
  - Props' pictures go with image 1 again, like the characters' references. D103 had left them out for fear of disagreement, but they show only how a prop looks, never where it is, and the request says so ("never take positions, sizes or background from them").
  - The set request now names the shot: "Shot: …" with its framing, lens and angle lines. The size named is what this camera really frames (`framedSize`, D48), so it agrees with image 1. In a test, a panel named "medium shot" whose camera frames people head to toe is called a "full shot".
- **So, on the set:**
  - image 1 is the background from this camera, with the floor plan's stand-ins;
  - then the characters' and props' pictures;
  - then the words: the shot, where each person is relative to the scene's fixed set piece and background, the moment, what each person does and where they look, what they hold, and the extras.

### D107: The storyboard is the plan and preview for the clips: accurate, not perfect (2026-11-14)

- **Paul's direction.** The objective is Kling producing a consistent set of clips with no retakes, and we work back from what Kling needs. Kling 4.0 Omni-Ref takes:
  - up to 7 Elements, reusable characters and props with a fixed look;
  - up to 10 reference images, such as the set from the clip's camera;
  - up to 5 reference videos, such as the previous clip;
  - up to 30 s, several shots in one job.

  The clips get their consistency from those, not from a pixel-perfect storyboard picture. The storyboard's job is the plan and the cheap check before paying for video. What matters in it: venue consistency, characters, props and positions. It doesn't need to be perfect, but it must be accurate.
- **No paste-back by default (`STORYBOARD_PASTE=1` to test it).** GPT redraws the whole picture whatever image 1 is (as found in D66 and again in D104). Pasting the set back over a room GPT had shifted made a patchwork: Paul's panel 3. On the set, image 1 still guides GPT with the right venue, the stand-ins from the floor plan, and the characters' and props' pictures. The request is still the shot, where people are relative to the set, the moment, the action and the extras.
- **The picture check's tolerances (`pictureCheck.ts`).** A picture now fails for:
  - someone more than 1.8× or less than 1/1.8 of their planned height (was 1.5×);
  - heads more than 14% of the picture higher or lower on average (was 8%);
  - a person or prop more than 20% of the width from their place (was 15%).

  Order, who is in the picture, the props and the venue are checked as before.
- **The switch** is now called "Use the fixed set as the background", with that job explained beside it.
- **A plain "Redraw" on every panel** (about 7p, from the layout as it is now). Paul couldn't redraw panel 3: it had passed the check and nothing had changed, so the only way was "Need to change something?".
- **Paul on panels 5 and 7 drawn this way: "these are fine".** The table is GPT's version of it (close, not the cut-out itself), and panel 7's order still differs from the plan.

### D108: On the set: one look per fixed prop, the order of people said, the extras asked for (2026-11-14)

- **Paul's redraw of all 11 panels on the set.**
  - The venue changed from panel to panel, which he can live with.
  - The table kept changing: a base in panel 1, sizes differing, two candles or three.
  - In panel 7 Jade was drawn between Nina and Marcus.
  - Panel 1 had no extras.

  Paul: "venue look, characters, props and positions need to work."
- **Causes.**
  - The table had three looks in play. Its words said "2 tumbler candels". Its prop picture was the scene setting's. The set's own table was Paul's cut-out, with three votives. GPT mixed them.
  - On the set, the request no longer gave the order of people across the picture; only the stand-ins did.
  - The set instruction said the room in image 1 is finished and to keep it exactly, so GPT added no one to an empty room.
- **Fixes, for any scene.**
  - On the set, each set piece's reference picture is its approved cut-out from Build the set: one look, the same everywhere. The request says it once: "The cocktail table: exactly as in the cocktail table picture, every time: the same shape, cloth, colours and everything on it, the same number of each thing, nothing added or taken away." Its words aren't used, so a count in them can't disagree with the picture.
  - The left-to-right order is said again, from the same floor plan as image 1: "Exactly 4 main characters, left to right: …; keep this order;". The picture check already redraws once when the order is wrong.
  - When the scene has extras, the set instruction says the room in image 1 is empty and to add the background people described, standing and moving about on its floor.

### D109: Characters are never mixed up (2026-11-14)

- **Failure.** In Paul's panel 4 (Jade asks Chase about her promotion), GPT drew Nina in the middle, in Jade's place, delivering the line, and later Nina carried Jade's satchel. Paul: "we can't have mixed characters, this is a complete red line … we need a way to ensure characters with their names are linked."
- **Names on the references (`src/lib/namedRefs.ts`).** Every approved character's reference picture is sent with their first name in large capitals above it, the same name their stand-in in image 1 is labelled with. The request says so: "Each person's reference picture has their name written above it, the same name as on their stand-in in image 1: only that person has that face, hair, clothes and anything they carry. Never give one person's face, clothes, bag or jewellery to anyone else."
- **The speaker is tied to their place (on the set).** "Jade is the one speaking in this moment, mouth open mid-word: the stand-in labelled JADE in image 1, on the right of the picture, in … , with Jade's own face and clothes from Jade's reference. Nobody else in that place; the others listen with mouths closed."
- **The check looks for mix-ups (`pictureCheck.ts`).** It now asks for any case of one character drawn with another's face, hair, outfit, bag or jewellery, or in another's place. Any such case fails the picture with "Characters mixed up: …" and asks for a redraw, which the board does once by itself.
- **Never approvable.** A picture whose check found a mix-up shows a red note instead of Approve: "Characters are mixed up in this picture (…). It can't be approved: redraw it."
- **For the clips.** In Kling each character is an Element bound by name in the prompt (`<<<id>>>`), which is Kling's own way of keeping them apart.

### D110: The picture check compares a prop with the same picture the request used (2026-11-14)

- **Failure.** Paul's panel 8 failed with "The cocktail table doesn't look like its picture: … missing the two champagne flutes shown in the reference prop." The request (D108) had used the set's approved cut-out as the table's look, which has no flutes. The check still compared the table with the scene setting's older prop picture, which has them.
- **Fix (`pictureCheckServer.ts`).** On the fixed set, the check's prop reference is the same approved cut-out the request used, so the two can't disagree. Off the set, it's the prop picture as before.
- **Props are named like characters (`namedRefs.ts`).** Paul asked for the same lock for props as for characters ("who is who"). Each prop's reference picture (its approved cut-out on the set, else its prop picture) now carries the prop's name in capitals above it ("COCKTAIL TABLE"), as its outline in image 1 does. The request says that prop looks exactly like its picture and nothing from one picture goes on another.
- **General.** This works for any scene and project: every approved character and every key prop with a picture is named in the same way.

### D111: A set piece's approved picture is its one look, on the set or not (2026-11-14)

- **Paul:** the table in Build the set "is as it should be". It shouldn't matter whether a scene is drawn on the set: once a set piece has its own approved picture in Build the set, the storyboard's requests and the picture check use that picture for it in every scene at that venue. The prop picture in Scene setting is used only for a piece that has no approved picture.

### D112: First clip from Kling Elements: it worked (2026-11-14)

- **The test.** Jade's Entrance panels 3–5 as one 11 s multi-shot clip.
  - Settings: Kling 4.0 Omni-Ref, 9:16, 720p, sound on, one take, 110 credits (10 a second).
  - Elements: the venue set, made from the four wall pictures in Build the set; the table, Paul's cut-out plus three angles; Jade; Chase; Marcus; Nina.
  - No start frame and no storyboard picture.
  - The prompt: the venue and table by Element, who stands where around the table, then each shot with its time, size, over whose shoulder, the action and the one speaker's exact line, then the voices.
- **Result.** Paul: "it worked out really well." In the frames:
  - The table is his cut-out in all three shots (lavender hydrangeas, three gold votives, floor-length cream cloth).
  - The bar and balcony are those of the set.
  - Jade, Chase, Marcus and Nina are themselves, with nobody swapped.
  - The two over-the-shoulder shots are framed as asked.
- **What it means.** Working back from Kling (Paul): the clips' consistency comes from Elements (characters, props, venue) plus a prompt built from the plan. The storyboard is the plan and the cheap preview (D107). Next: the app builds these clip requests from a scene's panels and its Elements.

### D113: Make the clips: Kling Elements linked in the app, clip requests written from the plan (2026-11-14)

- **Why.** The first clip from Kling Elements worked (D112), but I wrote its request by hand. Paul: build it into the app, so any project works like that. The failure it prevents is clips that don't match each other (people, props and venue that change); it reaches the generation through the clip request.
- **Kling Elements per project (`projects.kling_elements`, migration 0009).** Each character, the venue and each key prop can be linked to its Kling Element: the name as it is in Kling, and optionally its id, which only the API needs. They're kept by what they stand for (`char:<slug>`, `venue:<id>`, `prop:<name>`).
- **Make the clips (`/scenes/[id]/clips`, `src/lib/domain/clips.ts`).**
  - The scene's panels are grouped into multi-shot clips of up to 15 s and 4 shots.
  - Each clip's request says, in order:
    - the venue (Element) and its extras;
    - who is who (each character's Element, once, so names can be used after);
    - the fixed props by Element, without their words: the Element is their look, and words like "2 tumbler candels" could disagree with it;
    - everyone's places left to right, the same for every clip of the scene (from its widest panel), with "nobody changes places";
    - each shot with its time range and size, and for an over-the-shoulder whose shoulder and on whom, then the action and feeling and the one speaker's exact line;
    - the speakers' voices in a sentence or two;
    - the closing rules: only the speaker talks, each person keeps their own face, clothes and things, the props stay the same, no text.
  - Each request comes in two forms: for the Kling web app with @Name, and for the API with `<<<id>>>`.
  - The page lists the Elements used and anything with no Element (drawn from words, so it may not match), and estimates the credits at 10 a second, the Kling 4.0 rate at 720p with sound (D112).
- **Not sent from the app.** The app has no Kling API key. The request is copied into Kling, or Claude sends it with Kling's own connection when asked.

### D114: Kling Elements picked from a list (2026-11-14)

- **Paul:** select the Elements from dropdowns rather than typing them. A typed name can be misspelt, and "jadefull" is not the Element "Jadefull".
- **The list.** The app has no Kling key, so Claude writes the list of the user's Kling Elements (name and id) from Kling's own connection into `data/kling_elements.json` whenever asked to "refresh my Kling Elements". It's a separate file, so it can be written while the app runs. The Make the clips page reads it each time it opens (`klingList.ts`) and shows when it was last refreshed.
- **Picking.** Each character, the venue and each prop has a dropdown of those Elements, saved as soon as one is picked, name and id together. A name typed before the list came in is matched to its Element in the list, ignoring case, so its id is filled in for the clip requests.

### D115: Clip requests: each line once, arrivals stay short of the group, quiet footsteps (2026-11-14)

- **Paul on clip 1 (panels 1–4, 15 s, from the app's request).** "It is good, I like the start." But:
  - Jade said her greeting and never asked about the promotion: two lines for one speaker in shots 3 and 4, and Kling used the first one twice.
  - In shot 2 she walks past Chase's group, then turns back to greet them.
  - Her shoes were loud.
- **Fixes, for any clip (`clips.ts`).**
  - When a clip has more than one line, each is numbered ("Line 2, Jade says: …"), and the closing rules say: "Each line is said once, in its own shot, word for word: N different lines in all."
  - A shot where someone has an arriving, crossing or approaching mark says they haven't reached the group or its table yet: "it is ahead of Jade, further into the room, and Jade walks towards it, never past."
  - Every clip asks for sound under the voices: "the room's low murmur and soft music under the voices; footsteps and movement quiet, never louder than speech."

### D116: Clip 1 redone: good; lines said with their feeling (2026-11-14)

- **Paul on clip 1 redone with D115:** "I think it is good … the clip overall is good."
  - The camera jumps angle to show the Jade–Chase exchange. That's acceptable, to be sorted in the edit.
  - Jade's second line was "a bit flat, robotic", where the two earlier clips had it better.
- **Fix (`clips.ts`).** Each line now carries its panel's feeling where it is said: "Line 2, Jade says, happy, confident, expectant, naturally, never flat: …". Before, the feeling sat only on the action before it. A speaker's voice is also kept to a little more of its voice lock (up to about 320 characters, was 240), so its rhythm and pitch notes survive.

### D117: Clip requests carry the floor plan itself; over-the-shoulders keep both people (2026-11-14)

- **Paul on clip 2 (panels 5–8):** "everything seems consistent", but "is the floor plan being used?"
  - Jade had the bar beside her where the plan puts the screen.
  - Chase seemed to have come round the table and to be leaning on it, where he and Jade face each other across it.
  - The exchange cut from one face to the other; Paul would rather have both in the shot.
- **Honest answer.** Only partly. The request gave the left-to-right order as seen from the room, nothing more.
- **Fixes, for any scene (`clips.ts`).**
  - Each clip now gives the floor plan, which no camera changes: "From the floor plan: Chase and Jade face each other across the cocktail table. Seen from across the cocktail table: behind Chase, the bar; behind Jade, the lounge seating; …". The pair is the scene's line of action. What's behind each person is the venue view in the direction from the scene's anchor to them, so each over-the-shoulder gets the right background.
  - An over-the-shoulder now says both people are in the picture: "over Jade's shoulder on Chase, both of them in the picture: Jade's shoulder and the side of their head in the foreground".

### D118: One circle round the table, one of each person, in every shot (2026-11-14)

- **Paul on clip 3 (panels 9–11):** "this is all wrong, there are 2 sets of Nina and Marcus there, not round the table."
  - In shots 1 and 2 (medium long, medium), Marcus and Nina stood behind Jade and Chase, with no table in sight.
  - In shot 3 (long), the table appeared with Chase and Jade at it. Marcus and Nina, or guests dressed like them, stood both beside it and in the crowd.
- **Why.**
  - The request listed the places "left to right as seen from the room: Chase, Marcus, Nina, Jade" next to "Chase and Jade face each other across the cocktail table". Together these read as a row, not a circle.
  - Nothing said that a closer shot is still the same group at the table, so Kling set up each shot afresh.
  - Nothing stopped the crowd of 60–80 from containing look-alikes.
- **Fixes, for any scene with an anchor (`clips.ts`).**
  - Places are said going round the anchor, from the floor plan (`roundOrder`): "Chase, Marcus, Nina and Jade stand together in one small circle round the cocktail table, each close enough to rest a hand on it, in this order going round it: …".
    - An empty side wider than a third of the way round is named (`openSide`): "the side … between Jade and Chase is open, nobody stands there".
    - A scene with no anchor keeps the left-to-right order.
  - Every clip now says that each person appears once, never twice, and that no guest looks or dresses like any of them.
  - Every clip now says: "Every shot is of this same group at the {anchor}: a closer shot frames part of it, and whoever is out of frame is still standing in their place."
- **Reaches the generation through:** the clip request (prompt lines). Tested in `clips.d113.test.ts`.

### D119: Each clip carries its storyboard pictures, one per shot (2026-11-14)

- **Paul:** "Can Kling adhere to the floor plans we give it in each shot?"
  - **Honest answer:** not reliably from words. Clip 1 followed the floor plan, clip 2 partly, clip 3 not at all. Kling holds looks with Elements, but takes written places as a suggestion and stages each shot of a multi-shot clip afresh.
  - **Why pictures:** a picture holds places far better than words. The storyboard panels are already drawn on the fixed set with everyone where the floor plan puts them (D103–D111), which is the storyboard's job (D107).
- **Fix, for any scene (`clips.ts`, clips page, `ClipsBoard`).**
  - Each clip lists its panels' storyboard pictures in shot order (`pictures`). The clips page shows each one, saveable, to add as images in Kling after the Elements.
  - The request names them and points each shot at its own: "图片1, 图片2, 图片3 are the storyboard pictures for shots 1, 2, 3 in turn: each shot keeps its picture's camera angle, framing, background and who stands where. Faces, clothes, the cocktail table and the venue come from their Elements, not from the pictures." Each shot reads "Shot 2 (3–7 s), medium shot, as in 图片2: …".
    - The web version says "picture 1, 2, …", in the order they are added.
  - A panel with no picture yet is staged from the words alone, and the page says so.
- **Limits.**
  - The pictures are references, not exact frames. Kling 4.0's frame-exact route (`image_to_video` first frame and keyframes) can't use Elements, so looks would come from the picture alone. That is the fallback if references aren't enough.
  - Kling 4.0 Omni-Ref takes up to 15 inputs: 7 Elements plus 4 pictures fits.
- **Reaches the generation through:** the clip's input images and its prompt lines. Tested in `clips.d113.test.ts`.
- **To test:** clip 3 (panels 9–11) with its three pictures.

### D120: Clip 3 with its pictures: places held; shots timed to what they need (2026-11-14)

- **Result of D119.** Paul ran clip 3 in the Kling app with the six Elements, the three storyboard pictures and the short request: "everything is ok … the added venue shots helped consistency".
  - Frame check: each shot matches its picture. Same circle and order, the table between Chase and Jade, the right backgrounds. Cuts at 3 s and 7 s, as asked.
  - Positions from pictures work where words alone did not (D118).
- **Two things Paul noticed.**
  - "It starts off ok but then switches camera which makes it look a bit odd." The three panels use three camera positions: towards the screen, the reverse from behind Jade, then a third spot with the windows and screen on the right. That's the storyboard's choice, followed faithfully. Proposed rule (D121) waiting for Paul's go-ahead.
  - "The clip is too long at 10 s; 8 s would flow better."
- **Fix, for any scene (`clips.ts`, `shotSeconds`).**
  - Panels were timed as clips of their own, each at least Kling's 3 s minimum. Inside a multi-shot clip a shot now takes only what it needs, never more than its panel:
    - a silent beat: 2 s;
    - a line: its speaking time (2.75 words a second) plus 0.5 s, rounded up, at least 2 s;
    - physical action: still its D87/D88 minimum.
  - A clip of one shot keeps its panel's time. A clip is never under 3 s.
  - Clip 3 is now 2 + 4 + 2 = 8 s (80 credits, was 100).
  - Grouping into clips still uses the panel times, so the clips stay as they are.
- **Reaches the generation through:** each shot's time range in the request, and the clip's length.

### D121: At most two camera angles in a clip; shots that work together (2026-11-14)

- **Paul:** "3 camera shots in 8–10 sec is too many, 2 or 1 should be maximum … we need to think about what shots work well together." Agreed to the rule below ("yes").
- **Shots that work together in one short clip:**
  - one angle: a wide, then closer along the same line (a punch-in);
  - shot and reverse: over one shoulder, then the other, on the same side of the line;
  - a wide, then a cut-in on the speaker from much the same side.
- **To avoid:** a third angle; coming back to a wide from a new spot; crossing the line.
- **What "the same angle" means.** Two cameras looking within 20° of each other, one standing within 0.75 m of the other's line of view.
  - Clip 3's last wide looked only 30° off the first but stood 1.6 m to the side. The background changed completely, and Paul saw it as a camera switch.
- **Fixes, for any scene.**
  - **Choosing the cameras** (`director.ts` → `clipCameras.ts`, `limitClipAngles`).
    - The scene's panels are grouped into clips as the clips page groups them.
    - A wide shot that would bring a third angle goes back to the clip's wide or group shot, at its own size, if that camera shows everyone it needs.
    - A closer shot (a line over a shoulder, a close-up) keeps its own angle: a wide would lose the face, and the other shoulder would show the wrong one.
    - Each change is given in the camera's reasons (R-CLIP-ANGLES).
  - **Making the clips** (`groupClips`, `groupByTime`).
    - A panel that would bring a third angle starts the next clip, so no clip ever holds three.
    - The clips page says so.
- **Paul's scenes, checked on copies of his data.** Nothing changes until he presses "Choose again" on the cameras.
  - **Jade's Entrance, as it is now:** the clips page splits at the third angles into [1,2] [3,4] [5,6] [7,8] [9,10] [11].
  - **Jade's Entrance after Choose again:** panel 3 goes back to panel 2's wide. Panel 11 goes back to panel 9's line, further back ("full shot, tracking shot", the suggestion for her walking off). Clips become [1,2,3] [4,5] [6,7] [8,9,10,11]. Panels 3 and 11 need redrawing.
  - **Jade joins the group and walks off, after Choose again:** panel 6 goes back to panel 4's wide. Clips become [1,2] [3,4,5,6]. Panel 6 needs redrawing.
- **Reaches the generation through:** the camera choice, hence the storyboard pictures Kling stages each shot from (D119), and the clip grouping. Tested in `clipCameras.d121.test.ts`.

### D122: A feeling held to the last frame (2026-11-14)

- **Paul on the clip of panels 9–11 made with storyboard pictures:** "it works ok; the only thing, at the very end she smiles, so would need to trim that out."
  - At about 7.7 s, Jade turns to walk off and smiles, where the panel has her furious.
  - Trimmed copy made ending at 7.7 s.
- **Fix, for any clip (`clips.ts`).** The closing rules now say: "Each person keeps the feeling their shot gives them to its very last frame, walking off included: nobody smiles or softens unless the shot says so."
- **Note.** That clip used the earlier panel 11 picture (the third angle, from before D121). The new clip 4 (panels 8–11) uses the redrawn one.
- **Reaches the generation through:** a prompt line.

### D123: Create the clips from the app; pictures picked per shot (2026-11-14)

- **Paul:** "the added pics made a difference. What I need is that after clicking create clips, the elements (all, incl. pics) are referenced in the prompt, and you then create from the set elements (dropdowns, incl. the 3 pics for that clip)."
- **Built, for any scene.**
  - **One builder for the clips** (`lib/sceneClips.ts`, `buildSceneClips`). The page shows exactly what is sent.
  - **Pictures per shot.** Each shot of each clip has a picture slot with a dropdown:
    - the storyboard's picture (the default);
    - one of that panel's last 8 versions;
    - "No picture (words only)".
    - Saved per panel in the scene's staging (`clipPictures`). The request's 图片N numbering follows what's picked.
  - **Create.** "Create this clip" and "Create all clips" write each clip's request (Elements as `<<<id>>>`, pictures as 图片N), Elements, pictures in order (with the file's path on Paul's computer), length, model (Kling 4.0, 720p, sound on) and credits to `data/kling_jobs.json` (`lib/klingJobs.ts`).
    - A clip asked for again with the same request keeps its result, so it isn't paid for twice. A changed one is ready to send again.
  - **Status.** Each clip shows how its job stands: waiting for Claude, being made, made (with the link), or failed with Kling's reason.
- **Claude's part.** When Paul says "make the clips", Claude:
  - reads the jobs file through the device bridge;
  - stages the pictures and uploads them to Kling through Kling's own connection;
  - submits each clip (Omni-Ref, the Elements, `image_1..n`);
  - writes back the status, generation id and video link.
- **Blocker.** Uploading the pictures to kling.ai from Claude's workspace is refused by its network allowlist (403). Until kling.ai is allowed in Claude's network settings, Claude can't attach the pictures, and the clips page's Copy plus the Kling app remain the way.
- **Reaches the generation through:** the clip's input images, Elements and prompt.

### D124: The app in the order that gives reliable clips (2026-11-14)

- **Paul:** "the flow should be: story (what it is, who it's for, media type), characters, venue, scenes/props, floor plan, storyboard, clips … order it in what will work best to give us reliable Kling output."
- **Worked back from Kling.** A clip needs:
  - Elements for the characters, the venue and the key props;
  - a picture per shot, drawn on the fixed set from the floor plan;
  - a request built from the plan.
- **So the order is:**
  1. Story brief: what it is, who it's for, the format and shape (9:16 or 16:9), the style.
  2. Characters: approved looks and voices, which become their Elements.
  3. Venues: their views, which become the venue Element and the set's walls.
  4. Each scene:
     1. Scene and props: the story moments in words; props with pictures, which become prop Elements.
     2. Floor plan and cameras: who stands where, then the cameras, two angles at most per clip.
     3. Build the set: walls, floor, and pieces from the approved prop pictures.
     4. Storyboard: pictures on the set, checked and approved.
     5. Make the clips: Elements linked, pictures per shot, created through Claude.
- **Nav.** The side menu now shows the scene's steps numbered in that order. Scene set-up, Shot design and Animatic sit below as extras. "Brief" is now "Story brief".
- **Not changed.** The pages themselves and their dependencies: the storyboard page still holds the positions and cameras approval steps.

### D125: The pictures upload from Paul's computer with Claude's Kling tickets (2026-11-14)

- **Problem.** Claude can't upload the storyboard pictures to Kling: its workspace's network allowlist refuses kling.ai. Paul couldn't find where to change the allowed domains for this session in his app's settings.
- **Fix: Paul's computer does the upload.** It can reach kling.ai, Claude's workspace can't, so the two split the job.
  - Claude gets a one-time upload ticket from Kling for each picture, through Kling's own connection, and writes it into `data/kling_jobs.json` on Paul's computer.
  - The clips page, while open, calls `/api/kling-uploads` every 5 seconds. That route uploads each picture with its ticket (multipart: `ticket`, `file`) and keeps Kling's address (`klingUrl`). A ticket that ran out, or a refused upload, is shown on the clip.
  - Claude then submits each clip with its Elements and the uploaded pictures, and writes the status and link back to the file. The page shows them.
- **No setting to change.** Allowing kling.ai in the cloud environment's network access would also work: Claude would then upload directly.
- **For Claude:** the steps are in `docs/KLING_CLIPS_RUNBOOK.md`, linked from `CLAUDE.md`. Tested in `klingUploads.d125.test.ts`.

### D126: Claude reaches Kling directly; finished clips saved on Paul's computer (2026-11-14)

- **Paul allowed Kling for Claude.** He added `kling.ai`, `*.kling.ai` and `*.klingai.com` under Claude's Settings → Capabilities → Allowed websites.
  - kling.ai answers from Claude's workspace (200).
  - A real picture upload worked: the reply was `{"data":{"url":"https://s15-kling.klingai.com/kimg/…"}}`, which matches what the app's upload route reads.
  - Kling's finished videos download too.
- **What changes.**
  - Claude uploads the pictures itself. The page upload (D125) stays as the fallback.
  - Each finished clip is downloaded and saved on Paul's computer in `data/clips/`. The job records it as `localFile`, and the clips page plays it through `/api/kling-clip/<name>`, so a clip outlives Kling's 24-hour link.
- **Steps for Claude:** `docs/KLING_CLIPS_RUNBOOK.md`.

### D127: Kling Elements made from the app's own approved pictures (2026-11-14)

- **Paul agreed** ("yes") to taking the hand-made Elements out of the flow.
  - Until now he made each Element in the Kling app by hand, from pictures he downloaded.
  - Now that Claude can upload to Kling (D126), the app has them made from the very pictures the storyboard is drawn from, so clips and storyboard can't disagree on a face, a wall or the table.
- **What each Element is made from** (`lib/klingElementRequests.ts`, `elementSources`):
  - **A character in the scene:** their approved front as the cover, then face, back and side. Tag Characters. The description is their appearance and wardrobe.
  - **The venue:** the set's own wall pictures (D98), else its views. Tag Scenes. The description is the venue's words.
  - **A key prop:** the set's cut-out as the cover, then the prop's own picture; one picture serves as both when there's only one. Tag Items. The description is the prop's detail.
  - **Names** fit Kling's 20-character box, cut at a word.
- **How.**
  - The clips page offers "Make the N missing Elements from the app's pictures", and per row "Make (again) from the app's pictures".
  - That writes `data/kling_element_requests.json`. Paul then says "make the elements".
  - Claude uploads the pictures, calls `element_create`, writes the id back and refreshes the Elements list (runbook).
  - The clips page links each made Element to its row as it opens, once, so a later pick in the dropdown stands.
- **Reaches the generation through:** the Elements bound to every clip.

### D128: Kling Elements grouped by project (2026-11-14)

- **Paul:** "is it possible to organise the elements into projects, i.e. History, POT, ski and skateboard?"
- **What Kling offers.** Its connection gives each Element only an id, a name, a description and tags from a fixed list (Characters, Scenes, Items…). There are no folders, so the name is what can carry the project.
- **Fix (`lib/klingNames.ts`).**
  - Elements the app has made start with the project's code, cut at a word to Kling's 20 characters: "POT Jade", "POT GLOWVANE", "SKA Kai".
  - Each Element dropdown on the clips page lists "This project (POT)" first: names starting with the project's code, followed by a space, `_`, `·`, `:` or `-`. Then "Other projects and unsorted".
- **Paul's 43 existing Elements** have mixed names: POT ones such as "Jadefull", "chase full", "Table"; History Prism ones such as "HP_Judge_V01", "Pross-Jury", "Judgefav3". Claude offered to rename them with prefixes. Renaming in Kling rewrites the whole Element, so each would be read first and written back with only the name changed. Ids don't change, so the app's links stand.
- **Reaches the generation through:** the right Element picked for each character, venue and prop.
- **Renaming done (Paul: "yes").** Kling's update rewrites an Element whole.
  - It wants a non-empty name on each extra picture and a description.
  - It accepts a voice only as an uploaded .mp3.
  - So only picture Elements whose voice, if any, is an .mp3 can be renamed safely through the connection.
- **Renamed (10):**
  - POT: Table, GLOWVANE set, Chase full, Marcus, Nina, Jade full, Venue (old), Jade (old);
  - HP: Pros-witness img, Pros-M-Jury.
- **Left as they are (31):**
  - POT: "Chaseupdated" (its voice is an .mp4), and the two video Elements "Chase" and "voice jade".
  - All the History Prism video Elements (judges, barristers, voices): they're video subjects whose voices are .mp4, and rewriting them would drop the voice. Paul can rename them in the Kling app.
  - The ones that already had a prefix.
- **Ids unchanged:** the app's links stand. The dropdowns show the new names after the next "refresh my Kling Elements".

### D129: The contract beat back in Jade's Entrance; the ice bucket on the table (2026-11-15)

- **Paul:** "When Jade says it's past 30 days we should get a shot of her taking out the contract and handing it to Chase, who puts it in an ice bucket and says 'you're wrong, it's 90 days' … we seem to have lost that part of the story."
  - The app followed the story as written. The scene's story text had no contract and no ice bucket, so the beat was lost in the story, before the storyboard.
  - Not an app rule, so no rule change.
- **Paul's choice:** the ice bucket stands on the table all scene, as part of the table. That keeps the table one Kling Element (clip 4 already uses 6 of 7), and the bucket never appears from nowhere.
- **Changes to Paul's data** (app closed; backup in `data/backups/studio_before_D129.db`; snapshot check showed no existing panel's positions or camera moved):
  - **Story:** "Jade takes the contract out of her handbag and hands it to Chase. Chase glances at it, drops it in the ice bucket on the table and lies: 'your wrong its 90 days love'".
  - **The table prop:**
    - New picture `PROP_COCKTAIL_TABLE_v06.png`: the same table, made with Kling image O1 from v05 (1 credit), with a silver champagne ice bucket and bottle added, cut out.
    - Its words say so too, so picture and words agree.
    - The plan's table carries the new picture.
  - **New panel 8** (code P12, 3 s, silent, panel 7's group shot): "Jade pulls the contract out of her handbag and holds it out to Chase, insisting he looks at it." Props: the table and the contract ("a few stapled white A4 pages of printed text").
  - **Panel 9** (code P8, 4 s): "Chase takes the contract, glances at it, drops it into the ice bucket on the table and delivers a smooth, dismissive retort." The line is unchanged. Props: the table and the contract.
- **Paul to do in the app:**
  1. Draw panels 8 and 9.
  2. Redraw the panels that show the table, now with the bucket.
  3. Approve.
  4. Remake the Table Element from the app's pictures ("make the elements").
  5. On Monday, the clips.

### D130: Keep a finished take; new clips carry on from it (2026-11-15)

- **Paul, in Premiere with his 7 November Kling clips** (`potv1`, 24 s: Jade walks through the atrium to the table, her lines over Chase's shoulder, Chase's "I've seen better"): "really good … the tables have the ice buckets on them … I want to use this and add to it."
- **Visible failure avoided.** Re-making good footage risks a worse take and spends credits. Footage added after it must match it: the same place, light, table with the ice bucket, people and positions.
- **Fix, for any scene.**
  - **Kept takes** (`KeptTakes` on the clips page, `/api/kept/[sceneId]`, the scene's `staging.keptTakes`).
    - Paul adds a finished clip and chooses the panels it covers.
    - He plays or drags it to the moment the next clip should follow from, and keeps it. The frame is taken in the browser, so it's exactly the picture he sees.
    - The default is the clip's end. Paul can pick an earlier moment, as for `potv1`, whose last shot (the Chase close-up) is against a different background.
  - **Clips** (`sceneClips`, `clipPrompt`).
    - The kept panels get no clip, and no clip runs across a kept take.
    - The first clip after one carries its frame as 图片1, in place of shot 1's storyboard picture, with: "图片1 is the last moment of the clip before this one, already made: this clip follows straight on from it, a moment later, with the same place, light, [table], people, clothes and positions. Where 图片1 and anything else here differ, 图片1 is right."
    - Shot 1 reads "following straight on from 图片1". The other shots keep their storyboard pictures.
  - The frame goes to Kling with the job's pictures (D123/D126).
- **Jade's Entrance with panels 1–5 kept:** clips [6, 7, 8] (10 s, opening from the kept frame) and [9, 10, 11, 12] (11 s), about 210 credits.
- **Reaches the generation through:** the clip's first input picture and a prompt line. Tested in `clips.d113.test.ts`.

### D131: No music in the clips; one music and room bed under the whole scene in the edit (2026-11-15)

- **Paul:** "the sound, both the music and background, need to continue throughout the whole scene … use the music and background we already have in Premiere Pro."
- **Visible (audible) failure.** Each Kling clip makes its own music and room sound, so both jump at every cut between clips: kept take to new clip, or clip to clip.
- **Fix, for any clip (`clips.ts`).** The sound line now reads: "Sound: the voices, clear, over a low, steady room murmur at the same level throughout; no music at all, it is added in the edit; footsteps and movement quiet, never louder than speech."
  - The music and the crowd bed are laid once in the edit, under the whole scene. For Paid On Time that's Paul's Adobe Stock party walla and music, already in his Premiere sequence.
  - Clips already made carry their own music. Separate their voices to use them over the bed.
- **Reaches the generation through:** a prompt line. Tested in `clips.d113.test.ts`.

### D132: Things change hands when a shot says so; nobody else at the group's table (2026-11-15)

- **Checked against Jack's Animation Prompt Engine V2** (Paul shared it). Its rule: give every held prop its state by shot, and the shot where it changes; say who does an action and who doesn't.
- **Visible failures, one seen and one coming.**
  - Seen: in the kept take, a stranger in a dark suit stood at the group's table as Jade arrived. It had to be cropped out in Premiere.
  - Coming: the contract beat (panels 8–9). Two of the clip request's own lines forbade it. "Each person keeps … anything they carry throughout" says Jade never hands the contract over. "The cocktail table and everything on it stay exactly the same throughout" says Chase can't drop it in the ice bucket.
- **Fix, for any clip (`clips.ts`).**
  - "Each person keeps their own face and clothes throughout; anything they carry stays in the same hand until a shot says it is handed over or put down, then stays where that shot leaves it."
  - "The {table} and everything on it stay exactly the same throughout, except what a shot puts on, takes off or drops in; that stays as the shot leaves it."
  - Added to the group line: "Only {the group} stand at the {table}; other guests stay at their own tables, a few metres away." It is worded as what we want, not what we don't: Jack's Realism Prompt Engine warns that naming the unwanted thing can anchor it.
- **Not taken from the skill:** 30-second, many-shot clips and draft mode are Seedance 2.5 features. Kling held together better at 6–8 s with one or two angles (D120, D121). Feelings described by face rather than by label stay a candidate, if smiles come back after D122.
- **Reaches the generation through:** prompt lines. Tested in `clips.d113.test.ts`.

### D133: Acting and the room, as in Paul's best take (2026-11-15)

- **Paul:** the Kling-website take of Jade's greeting (7 Nov, "Use Jade's approved character image…") is better than what the app has made.
- **Its prompt, compared with the app's.**
  - One shot, one line, about 1,100 characters.
  - It directs the acting: "spontaneous conversational rhythm and expressive but restrained facial movements. Accurate lip-sync." and "Natural subtle acting, no exaggerated gestures, no repeated words or additional speech."
  - "Only Jade has intelligible dialogue."
  - "Busy party guests move in soft focus behind them."
  - It said nothing about places. That's where it went wrong: strangers stood at the table instead of Marcus and Nina, and one had to be cropped out (D132).
- **Fix, for any clip (`clips.ts`).** The app keeps its places and pictures, and takes the acting and room lines:
  - Each line: "… says, {feeling}, naturally, never flat, in a spontaneous conversational rhythm, the face expressive but restrained, accurate lip-sync: "…""
  - "Only {speakers} has words anyone can make out; the guests' chatter stays a murmur. No repeated words, no extra speech."
  - "Natural, subtle acting, no exaggerated gestures. Guests behind the group stay in soft focus."
- **Reaches the generation through:** prompt lines. Tested in `clips.d113.test.ts`. To be judged on the next clips made; if the acting is no better, take the lines back out.

### D134: A two-shot named in a group panel is of the two it names (2026-11-16)

- **Visible failure.** Panel 8 (P12) read "Two-shot of Jade and Chase: Jade pulls the contract out of her handbag and holds it out to Chase". Both "Let the app place the camera" and the camera choices gave the group's fixed wide. All four were small, with Marcus and Nina between Chase and Jade, so the hand-over wouldn't read.
- **Cause.** The scene's fixed cameras (D95) come before a named shot, and a two-shot only counted as one when exactly two people were in the panel. The named two-shot's pair was the subject and whoever stands nearest them, not the two the words name.
- **Fix, for any scene (`director.ts`).**
  - A two-shot named in a panel with more than two people, naming two of them, gets its own camera instead of the fixed set.
  - The pair is the first two people the words name, in that order (`namedPair`).
- **Reaches the generation through:** the camera choice, so the blocking frame and the storyboard picture. Tested in `namedTwoShot.d134.test.ts`.

### D135: One place to change a panel, in words (2026-11-16)

- **Paul:** "for something that is supposed to make things easier this seems very complicated, no one is going to understand or want to understand this."
- **Visible failure.** Turning panel 8 into a two-shot for the contract hand-over took four pages: the panel's words, the camera chooser, the floor plan tabs (first in the wrong scene) and unlocking. On the way it was easy to re-pick every panel's camera and spoil approved pictures.
- **Fix, for any scene.**
  - Every storyboard panel has a **Change this panel** box. Type what should change, e.g. "two-shot of Jade and Chase", "closer on Chase", "Nina stands left of Marcus" or "she looks angrier", then click **Change it**.
  - `panelChange.ts` reads the words:
    - people moving, turning or sitting: D39's reader, saved for this panel only;
    - a named shot, a size, or nearer and further: the app places this panel's camera again, with the words leading, so a named two-shot is of the two named (D134).
  - It works with the cameras locked. No other panel's camera or picture changes.
  - The picture is then drawn again from the new layout. Words that moved nothing go to the picture as an instruction: an edit if there is a picture, a fresh draw if not.
  - "Need to change something?" becomes a small link, "More ways to change it", for the floor plan and reference pictures. The shot box no longer says to unlock the cameras.
- **Tested** in `panelChange.d135.test.ts`, and on a copy of Paul's scene. "Two-shot of Jade and Chase" on panel 8 gave "Two-shot on Jade and Chase Whitmore", with Chase on the left, Jade on the right and the table between them; the other panels' cameras were unchanged.
- **Reaches the generation through:** the camera choice and the positions, so the blocking frame and the picture.

### D136: A set piece's picture at its real size (2026-11-16)

- **Paul:** "the table looks too small … also the ice bucket is too small", and in panel 9 the bottle went missing from the ice bucket.
- **Cause.** On the fixed set (D97, D103), a piece's picture was stretched to the plan's size, 70 cm wide and 110 cm tall for the cocktail table. The picture also holds what stands on the table (the ice bucket, bottle and flowers, about a quarter of its height) and the cloth's flare to the floor. So the table's top was drawn at about 80 cm, narrower than 70 cm, and the bucket was a few centimetres tall. GPT copied that.
- **Fix, for any set piece with something on top (`setRender.ts`, `pieceFit`).**
  - The picture's top surface is found where its outline widens to the body.
  - That row is the plan's height, and the widest row of the top just below it is the plan's width.
  - The rest of the picture keeps the same scale: things on top stand above, and the flare spreads wider below.
  - On Paul's table picture, the piece is now 1.0 m wide at the floor and 1.45 m to the top of the flowers, with the table top 70 cm across at 110 cm.
  - Flat pieces (signs, screens) and pieces with nothing on top keep their size, as before.
- **Reaches the generation through:** the blocking frame (image 1).
- **The missing bottle:** the bigger table in image 1 should keep it. Otherwise "the bottle stays in the ice bucket" in Change this panel (D135) tells the picture.
- **Tested** in `setPieceFit.d136.test.ts`, and on Paul's two table pictures.

### D137: The product flow, as Paul set it out (2026-11-16)

This refines D124.

1. **Story brief.** The user writes what the story is about, who it's for and where it will be shown (TikTok, YouTube…). A template makes sure there's enough detail.
2. **Characters, props and venues** are built from the story. The user approves each.
3. **The app builds** the floor plans, the camera shots and the storyboard. Every line carries its feeling, expression and action, learning from the approved take of Jade walking to the table and delivering her lines.
4. **The user reviews the storyboard,** writes any changes in words (D135), including the speech, feeling and expression, and approves each frame.
5. **The clips are submitted** with their Elements: characters, props, venue, and the storyboard picture for each shot (pictures 1, 2, 3; D119). Those fix positions and camera angles, and Kling does the rest.
6. **The clips are reviewed like the storyboard frames:** for each clip, the user approves it, writes what should change, or asks for it to be made again. An approved clip becomes a kept take that the next clip follows on from (D130).

The user approves at every stage. Gaps found against the app on 16 Nov:
- no story template (stage 1);
- characters and venues aren't proposed from the story; only a scene's props and setting are (stage 2);
- a line has a feeling, but no written delivery, expression or action of its own (stage 3);
- a line's words and feeling are edited at the bottom of the storyboard page, not on the panel (stage 4).
- a made clip can only be watched: it can't be approved, changed in words or made again from the clips page (stage 6).

### D138: How each line is delivered (2026-11-16)

- **Visible failure.** A line had only a feeling ("angry, confrontational"). Line 2 of an early clip came out flat (D116), and the app's lines were weaker than Paul's best take of Jade's greeting. That take was directed like an actor: who she is in that moment, how the words come out, her face, and natural, restrained movement.
- **Fix, for any scene.**
  - Each spoken panel's line carries a **delivery**: who they are in the moment and what they want, how the words come out (tone, pace, rhythm), what the face does by its features, and one small physical action. It's at most 35 words, in British English.
  - The app writes it with GPT (`deliveries.ts`, `domain/delivery.ts`):
    - as the storyboard opens, for every line without one;
    - for all lines again with "Write them all again".
  - The user changes it on the panel ("How it's said: … Change"). It stays while the line's words stay the same; a new line gets a new one.
- **Reaches the generation through:** the clip request, which reads: "Jade: {delivery}. Jade says, {feeling}, naturally, never flat … accurate lip-sync: "…"". Tested in `delivery.d138.test.ts`.

### D139: Clips reviewed like storyboard frames (2026-11-16)

- **Paul:** "once clips are produced these are treated like storyboard in that the user approves or requests changes … and asks for redraw same as storyboard".
- **Fix, on the clips page.** Each made clip plays on its card, with three choices:
  - **Approve: keep it.** The page takes the clip's last moment as a picture and keeps the clip as a kept take for its panels (D130). The next clip follows on from it.
  - **Change it**, in words: the take so far is kept in the clip's earlier takes. The request gets "This is a new take of this clip. Change from the last take: …", and the clip waits for "make the clips". A second change replaces the first.
  - **Make it again as it is:** a new take of the same request.
- Earlier takes are listed on the card, each with its change. The runbook saves a new take as `_take<N>`, so no take is overwritten, and Claude tells Paul it's a new take and its cost before sending.
- **Tested** in `clipReview.d139.test.ts`, and in the browser on a copy of Paul's scene: approve became a kept take, and a change wrote the new request.

### D140: Time for things handled in a shot (2026-11-16)

- **Visible failure (coming).** Before Paul's contract clips were sent, two shots had too little time:
  - "Chase takes the contract, glances at it, drops it into the ice bucket" and his line were given the line's 3 s alone (D120);
  - Jade pulling the contract out of her bag and holding it out was a 2 s silent beat.
- **Fix, for any clip (`clips.ts`, `handlingSeconds`).** Each thing handled in the panel's words adds three quarters of a second, at most 3 s: taking, handing, pulling out, holding out, dropping in, putting down, picking up, glancing or looking at, reading, signing, pouring, opening, tossing. A shot is still never longer than its panel.
- On Paul's scene: the hand-over is now 3 s and Chase's shot 4 s.
- **Reaches the generation through:** the shot times in the clip request. Tested in `clipReview.d139.test.ts`.

### D141: A changed line gets its delivery without a reload (2026-11-16)

- **Paul:** "there is no reload, and once approved for any it should refresh the page." He changed panel 7's line, and its delivery wasn't written again until the page was opened afresh.
- **Fix (`StoryboardBoard.tsx`).** The storyboard asks for a delivery once for each line as it is, not once per page visit. When a line is saved, the page refreshes itself (as Save and Approve already do), and the new line's delivery is written straight away.

### D142: One "Change something" per storyboard panel (2026-11-16)

- **Paul:** "the storyboard with Change (box to write) and then at the bottom change what is being said is confusing; we should only have one … just have a button, Change something."
- **Fix.** Each panel card has one button, **Change something**. It opens one form with:
  - the panel's code, feeling, what happens, speaker and line;
  - how it's said (D138);
  - anything else to change in the picture (D135);
  - the panel's move up, move down and delete.

  One **Save changes** saves the words and the delivery. If the picture box has words, they move people or the camera for this panel only and the picture is drawn again. If what happens changed and there's a picture, it's drawn again from the layout.
- A changed line with no delivery typed gets a new one written by the app (D141). "More: the floor plan, reference pictures" opens the full change form for the rare case. The separate words list at the bottom of the page is gone; only **Add a panel** stays there.
- **Also, from Paul's first remake:**
  - The delivery GPT wrote for Jade's new line had her lift the contract before the panel where she takes it out. Deliveries now stay inside their own panel: no prop, hand-over or action its words don't have.
  - A made take replaced by a changed request is kept in the clip's earlier takes (D139).

### D143: One click, one request on the clips page (2026-11-16)

- **Paul:** "I clicked Create again; the button should change to stop you clicking twice."
- His click on **Create again** sent a fresh copy of clip 1's request, without the change he meant to ask for in the review box, and the panel's old delivery came back with it.
- **Fix (`ClipsBoard.tsx`).** A clip's Create button:
  - while the clip is waiting or being made, reads "Waiting for Claude: say "make the clips"" or "Being made in Kling…", and can't be pressed;
  - is hidden once the clip is made, because the review (Approve, Change it, Make it again) is the way to redo it;
  - shows again only when the request itself has changed, as "Create again: the request has changed", for example when a line is rewritten on the storyboard.

### D144: The app reviews each take and suggests the change (2026-11-16)

- **Paul:** "build in what you did: when the clip is created, give a summary and any suggested change … paste the prompt in what to change and create again."
- **Fix, for any clip.** As soon as a made take shows on the clips page, the app reviews it, as Claude did by hand for clip 1:
  - **It hears it.** OpenAI transcription, word by word with times (`transcribe`), compared with each shot's line (`speechChecks`). It reports words not heard or added, pauses of over half a second, a line running past its cut, and speech in a silent shot.
  - **It looks at it.** About one frame a second (at most 12), taken in the browser, is sent to the check model with the clip's own pictures: the frame it follows on from, and each shot's storyboard picture. The model also gets the shots asked for and, for a new take, the change that take was asked to make (`clipReviewPrompt`).
  - **It reports** a verdict ("Looks right" or "Worth changing"), a one-line summary, what's right, problems by shot, and the sound notes. It also gives **one suggested change** for the next take, with **Use this change**, which fills the Change it box. Then "Make it with this change" as before.
  - **Review again** runs it once more. A new take clears the old review.
- **Cost:** about 1–3p a take (the transcription and one check with pictures).
- **Tested** in `clipAiReview.d144.test.ts`, including the route end to end against a stand-in OpenAI. It hasn't yet been run against Paul's own key.

### D145: After two kept takes in a row, follow the later one (2026-11-16)

- **Visible failure (caught before sending).** With panels 1–6 kept and then take 4 of panels 7–8 approved, the next clip (panels 9–12) opened on the frame from panels 1–6, the older take. It would have jumped back in time, before Jade's line and the contract.
- **Fix (`clips.ts`).** When more than one kept take comes right before a clip, the clip follows the one that ends last. Tested in `clips.d113.test.ts`.

### D146: A character's voice is theirs, in every clip (2026-11-16)

- **Paul:** "both voices have changed and sound American … it is crucial the voice is consistent and tied to the character."
- **Cause.** Paul's earlier good takes used his own Kling Elements that carry a voice: "voice jade", and "Chase" / "Chaseupdated" with chase_voice_reference. The Elements the app made from its pictures (D127) have none. Kling 4.0 doesn't take a voice through an Element anyway, only through audio references (`audio_1`–`audio_3`, 5–30 s each). With no voice given, Kling made one up for each character, American, though the words asked for British.
- **Fix, for any project.**
  - **Each character has a voice sample**, kept with the character for the whole project (Kling Elements on the clips page: "add a voice sample"). It's a few seconds of them speaking, as mp3, wav, m4a or a video with sound.
  - **Every clip sends the sample of each speaker** as `audio_N`. The request says "Jade: exactly the voice in 音频1: the same person, accent, pitch and tone, saying this clip's words", plus the written voice.
  - **A clip with a speaker who has no voice sample can't be created.** The app says whose sample to add first, because a missing voice means a new voice every clip.
  - The runbook turns each sample into a 5–30 s mp3 and uploads it with the pictures.
- **Paul's voices:** Jade's is from his "voice jade" Element (5 s) and Chase's from "Chaseupdated" (chase_voice_reference, 8 s), made into `POT_voice_Jade.mp3` and `POT_voice_Chase.mp3`.
- **Reaches the generation through:** audio references and a prompt line. Tested in `clips.d113.test.ts`.

### D147: A new take goes from the clip's request as it is now (2026-11-16)

- **Visible failure (caught before sending).** After Jade's and Chase's voice samples were added, **Make it again** and **Change it** would still have sent the old request, made before the voices existed. That would mean the same made-up voices again.
- **Fix.** Asking for a new take rebuilds the clip's request from the storyboard as it is now: voices, lines, deliveries and pictures. The change words are then added to that. A new take can't go if someone speaking in it has no voice sample.

### D148: Walking off is seen in full (2026-11-16)

- **Visible failure.** Clip 2, take 2, shot 4: Jade's "turns away to walk off" got the 2 s of her one-word line, and the clip ended as she turned. Paul: "jade walks away and is cut short; we need her walking away more."
- **Fix (`clips.ts`), for any shot.** A shot whose action has someone walking, storming or heading off, away or out (or leaving, exiting) gets 2 s more (`exitSeconds`), even past the panel's own time, which was set by the line alone. Its shot also says "The walk away is seen in full: still walking away, in the picture, when the shot ends." A clip still never runs past 15 s: the longest shot gives way first.
- **Reaches the generation through:** the shot's time and a prompt line. Tested in `clipPaul.d148.test.ts`.

### D149: Eyes on the conversation (2026-11-16)

- **Visible failure.** Clip 2, take 2, shot 1: after "You're wrong, it's 90 days, love", Chase looked at Marcus, then vacantly off to the right. Paul: "they need to be removed."
- **Fix (`clips.ts`), for every clip.** The acting line (D133) now says: "Whoever speaks looks at the person they are speaking to and keeps looking at them after the line; the others watch the speaker. Nobody glances round at the others or stares blankly away unless the shot says so." A shot or delivery that asks for a look away still gets it.
- **Reaches the generation through:** a prompt line (an existing rule changed, not a new feature).

### D150: After a kept take, the room's look comes from the footage (2026-11-16) — WITHDRAWN 17 Nov

- **Visible failure.** Clip 2, take 2, shots 2 and 4 (the wides): the room had a brick wall and a big gradient screen with no balcony. Shots 1 and 3, and clip 1, had the balcony and string lights. The look came from the older storyboard pictures for those panels, which the request told Kling to follow for "background".
- **Fix (`clips.ts`), for any clip that follows a kept take.** The storyboard pictures now set only the camera angle, framing and who stands where. "The room itself, its walls, screens, lights and balcony, looks exactly as in 图片1 and the venue in every shot, wide shots included; where a storyboard picture shows the room differently, 图片1 is right." A first clip, with no footage before it, still takes the background from its pictures.
- **Reaches the generation through:** a prompt line (an existing rule changed). Tested in `clipPaul.d148.test.ts`.

- **Withdrawn, 17 Nov.** Checked against what was sent: the wides' pictures (P9 v30, P11 v29) show the venue's own screen wall, which is the cover picture of the GLOWVANE Element. It's the same room, seen facing the other way, and Kling followed the pictures as asked. Telling Kling the room looks like the kept frame "wherever the camera points" would have put the bar and balcony where the screen wall is. The rule is taken out. The real cause is the camera direction of the wides; see the next decision.

### D151: A clip's pictures must be drawn on the current floor plan (2026-11-17)

- **Visible failure.** Clip 2, take 2 (panels 9–12): the wides looked like another room, there was no ice bucket, and the group stood in a row. Its storyboard pictures for panels 10, 11 and 12 were drawn on 14 Nov, on floor plan versions 32 and 33. The plan was on 35, with the ice bucket, the bigger table and the closer cameras. They stayed on the storyboard because Paul had approved them earlier (D19e), marked only "Approved by you on an earlier layout and kept". Nothing on the clips page said so. Clip 1's pictures had been redrawn on version 35, and it came out right.
- **Paul:** each shot's picture is the floor plan, the camera and the venue put together, with the people, props and background in place. That's the point of sending it.
- **Fix, for any project.**
  - Before a clip is created, or a new take is asked for, the app checks each of its storyboard pictures.
  - A picture drawn on an earlier floor plan stops the clip: "Clip 2: the pictures for panels 10, 11, 12 were drawn on an earlier floor plan. Redraw them on the storyboard first…". The clips page shows it in red, with a link to the storyboard, and the Create button says "Redraw the pictures below first".
  - A picture that failed the app's picture check but was approved is shown in amber, without stopping the clip, because some failures are small (a satchel in the wrong hand).
  - Not checked: the frame from a kept take (it's the footage itself), and a version the user picked for the clip by hand, or "none" (their call).
- **Reaches the generation through:** the shot pictures Kling gets. Tested in `clipPictures.d151.test.ts`.

### D152 (planned, for the standalone app): confirm the cost, and offer choices when something needs deciding (2026-11-17)

- **Paul:** "when user clicks make clips it provides details of cost and Yes and Cancel buttons… If there is an issue or choice… that should show with options / guided actions."
- **Today** Claude does this in the chat: it gives the credits and balance before sending, and asks with options when a picture or request looks wrong (for example, "Fix wides first / Send it now").
- **In the standalone app**, Make the clips will:
  - open a confirmation with each clip, its seconds and credits, the total and the Kling balance, with **Yes, make them** and **Cancel**;
  - before that, show any problem found as a choice with guided actions, not as a dead end. Each choice says what will happen and what it costs, with the recommended one first. The problems include out-of-date pictures (D151), a missing voice sample (D146), and pictures that disagree with each other or with the clip before.
- **Not built yet:** it needs the app to hold its own Kling key. Recorded so it is designed in, not added later.

### D153: What a shot leaves somewhere stays there, by name, in every shot (2026-11-17)

- **Visible failure.** Clip 2, take 3: Chase drops the contract into the ice bucket in shot 1. By shot 3 the ice bucket had gone from the table, and the contract was gone by Jade's walk-off. The request only said "the cocktail table and everything on it stay the same". The storyboard pictures drawn before the drop show the bucket without the contract.
- **Fix (`clips.ts`), for any clip.**
  - The set-piece line lists what is on it, from the piece's own detail ("(2 tumbler candles, a small display of lilac flowers and a silver champagne ice bucket with a bottle in it)"). It also says "in every shot, wide shots included".
  - A shot that drops, puts, flicks or leaves something in or on something else (`leftIn`; "it" is the thing named before it) adds a line: "From shot 1 to the end of the clip, the contract stays in the ice bucket, in every shot, wide shots included, even where a storyboard picture doesn't show it."
- **Reaches the generation through:** prompt lines (the existing table rule, made specific). Tested in `clipPaul.d148.test.ts`.

### D154: A walk off that another shot follows carries on in it (2026-11-17)

- **Paul:** Jade "needs to continue walking or better it needs to pan back to Chase and group, with Chase shrugging… as if to say good riddance".
- **Fix (`clips.ts`), refining D148.** The 2 s extra for a walk off now goes only to a walk off that is the clip's last shot. When another shot follows, the walk-off shot says "The walk away carries on into the next shot." The next shot says "In the background, Jade carries on walking away, getting smaller, and doesn't come back." The walk is seen through the cut without padding the clip.
- **Reaches the generation through:** shot times and prompt lines.

### D155: A spoken panel's length can be corrected (2026-11-17)

- **Visible failure.** Clip 2, take 3, shot 1: the 7-word line had 4 s, and Kling filled it with a pause after "You're wrong" and a look to Marcus. Paul wanted it at 3 s, but a panel with a line had no length box. Only silent panels did.
- **Fix (`PanelEditor.tsx`).** Change something now shows the length on every panel. On a spoken panel it says, for example, "7 words: the app suggests 4s". The user's number stands until the line itself changes; a new line sets the suggestion again. This is a correction control: the app still sets the length by itself.
- **Reaches the generation through:** the shot's time in the clip request.

### D156: A panel added after the floor plan gets its camera by itself; a picture is out of date only if its own layout changed (2026-11-17)

- **Visible failure.** Paul added panel 13 (Chase shrugs to Marcus and Nina). It came up "no camera yet", with no way to draw it in the app, and a message to go and run Design shots on the floor plan. While fixing this, a second problem showed. Giving any panel a camera saves a new floor plan version, and D151 counted every picture drawn on an earlier version as out of date. One new camera would have blocked clip 2, whose pictures were all fine.
- **Fix.**
  - **Add a panel** places the new panel's camera straight away from what happens in it (`placeNewPanelCamera`), like a change in words. "Change something" on a panel with no camera gives it one too, for panels added before this. (The card had skipped a change on a panel with no camera; it no longer does.) `panelCamera` can now make a panel's own camera when it has none. Every other camera stays as it is.
  - **The D151 check** compares each picture against its own layout, not the plan's version number. The layout is the panel's camera, where everyone stands for it, and the set pieces with their detail (`panelLayoutKey`, taken from the plan version the picture was drawn on and from the current one). On Paul's scene, panels 9–12 drawn on plan 32 differ from plan 35, so they're caught. A new camera for panel 13 changes nothing for them.
- **Reaches the generation through:** the shot's camera and picture, and keeping up-to-date pictures in the clip. Tested in `newPanelCamera.d156.test.ts` and `clipPictures.d151.test.ts`.

### D157: Three misreadings of who does what, fixed in the words reader (2026-11-17)

- **Visible failure.** Panel 13's picture had Jade back at the table and walking towards the camera, and Chase on the wrong side. Paul: "she is walking off in the wrong direction." The panels' own positions showed three misreadings:
  1. "Back on Chase and the group … behind them, Jade carries on walking away" named Jade, so she counted as *back with the others*. "Carries on walking away" was also given to Nina, the last name after an "and".
  2. Panel 12's "turns away to walk off" sent Jade towards the entrance, which lies behind the wide camera. She walked straight at the lens, while Kling's clip had her walk away into the picture.
  3. Panel 8's "…looks at it.The silver ice bucket … stays on the cocktail table" put **Chase** "on the cocktail table", at its centre, carried through every later panel.
- **Fix (`panelWords.ts`), for any scene.**
  - Someone who has left and is named as still going ("carries on walking away", "keeps walking", "is still heading off", "walks away") stays gone. They are placed further off, still walking ("still walking away"), not back at their place.
  - The name before "carries on", "goes on", "continues" or "keeps on" is the one doing it.
  - A walk off with no destination named goes away from that panel's camera, when it has one (`cameraAt`). This matches how pictures and Kling show "walks off". Without a camera, it goes to the way out as before.
  - A clause whose subject is a thing ("The ice bucket stays…", "Its lid…") moves nobody, whatever name came earlier in the panel.
- **Read again on a change.** Changing a panel's words now reads every panel's own positions again, even with the positions approved, as adding a panel already did. Only the per-panel positions change; the approved floor plan stays.
- **Checked on Paul's scene.** Panel 8 has nobody on the table. Panel 12 has Jade walking away from the wide camera, towards the screen wall. Panel 13 has her still walking away in the background, and Nina stays put.
- **Reaches the generation through:** the panel's positions, which set the floor plan sketch, the picture and the clip. Tested in `panelWords.d157.test.ts`.

### D158: A panel added later gets the scene's crowd and setting, and shares a camera already standing there (2026-11-17)

- **Visible failure.** Panel 13's picture had no guests at all. Its room was also different from panel 12's and from the clip: an arched glass window over a door on the right, and no balcony across the screen wall. Panel 12, taken from the very same spot, matched the clip.
- **Causes.**
  - `addPanel` built the shot without the scene's staging: no crowd, no setting spot, no props. A spoken line also excluded everyone else, which a group scene never does.
  - Its camera was made as a new one ("Wide, for this panel"), identical to panel 12's wide. As a different camera, it wasn't matched to panel 12's approved picture (D69). So GPT drew the venue's own screen-wall picture instead, which has no balcony.
- **Fix, for any scene.**
  - A panel added later gets the scene's crowd, setting and props, like every other panel. A panel added before this gets them on its next change.
  - A new panel's camera that stands where another panel's camera does (within 15 cm, looking the same way, same lens) uses that camera (`placeNewPanelCamera`).
  - On a panel's change, an own camera identical to another panel's camera is switched to it (`shareSameCamera`). The same set-up then gets the same room as its approved picture.
- **Reaches the generation through:** the picture prompt (the crowd, matching the approved picture from the same camera) and so the clip's pictures. Tested in `newPanelSetup.d158.test.ts`.

### D159: Only the scene's people in a panel added later, and in any clip (2026-11-17)

- **Visible failure.** The clip request for panel 13 said "Only Jade, Chase, Marcus, Nina, Gary and Samantha stand at the cocktail table". Gary and Samantha Caulderwood are in the project's cast but not in this scene. `addPanel` listed the project's whole cast as present and seen.
- **Fix.**
  - A new panel lists only the people on its scene's floor plan.
  - A panel added before this is trimmed to them on its next change.
  - A clip request only names people on the scene's floor plan, whatever a panel lists.
  - The clips page's Kling Elements list shows only the scene's people, so it no longer offers to make Elements for people who aren't in it.
- **Reaches the generation through:** the clip prompt (who is in the clip and at the table) and the picture prompt. Tested in `clipPaul.d148.test.ts`.

### D160: Gestures are silent, no sounds after the last line, and a longer walk off (2026-11-17)

- **Visible and audible failure.** Clip 1 (panels 9–12), take 4, shot 4. Paul: Jade's raised finger came with "like a click of a finger"; "at 13 seconds Jade huffs", after her line, as she walks off; she "turns her head down oddly"; and "she needs to walk further out of the shot".
- **Fix (`clips.ts`), for every clip.**
  - The sound line now says: "Gestures make no sound: no clicks, snaps or claps unless a shot says so. A scoff, sigh or laugh a shot asks for comes with that person's line, never after it; once someone has said their last line, they make no more sounds."
  - A walk off at the end of a clip gets 3 s, not 2 (D148). Its shot says: "head up, eyes ahead, never looking down, still walking away and well on the way out of the picture when the shot ends."
- **Reaches the generation through:** prompt lines and the shot's time. Tested in `clipPaul.d148.test.ts`.

### D161: Script-style lines are exact spoken lines (2026-11-17)

- **Would-be failure.** Paul pasted scene 4's brief with its lines written as a script ("Chase: Bro, you're gonna love this…"). The Tell the story guide said "Spoken lines found: 1, about 2 s of talking", because only words in quote marks counted. The drafting request treats anything else as reported speech and writes "a short, natural line in their voice", so six of his seven lines would have been reworded. The voice and the lip-sync are locked to the exact words.
- **Fix (`story.ts`), for any project.** A line of its own that starts "Name:" (optionally numbered or in bold) counts as that person's exact line, the same as words in quote marks (`quoteScriptLines`). It counts in the guide's estimate, and it is sent to the drafting request as `Name says: "…"`.
  - Headings ("Where:", "Who's in it:", "Scene title:") and camera notes ("On Jade:", "Back on…") aren't speakers.
  - With the cast known, only a character's name is a speaker.
- **Reaches the generation through:** the panels' locked lines, so the clip's words, voice and lip-sync. Tested in `scriptLines.d161.test.ts`.

### D162: Leaning on something is beside it; "behind X among the guests" is a few metres behind them (2026-11-17)

- **Visible failure.** Scene 4 ("Chase is caught out"), first pictures. Jade was meant to be "a few metres behind him, half-hidden among guests". She stood in plain view beside him. Chase was away from the bar in every picture, and Jade appeared in shots meant to show only him. The floor plan showed why:
  - "Chase leans on the counter" put Chase **on** the bar counter, at its centre.
  - "behind Chase among guests" put Jade **beside** Chase, 0.3 m from him.
  - With the two of them on one spot, no closer camera could take one without the other.
- **Fix (`panelWords.ts`), for any scene.**
  - Leaning on or against something stands you beside it, not on top of it.
  - "Behind someone", with "a few metres", "among the guests or crowd", "half-hidden" or "out of their sight", places them about 3 m behind that person, away from what that person faces. That is the thing they're at, or else the group's middle. They are turned towards the person, and stay put in later panels that say the same.
  - Places given relative to someone else come after everyone's own.
- **Checked on Paul's scene 4.** Chase is beside the bar counter. Jade is 2 m behind him, out of his sight, until she walks up in panel 8.
- **Still open.** The bar counter is a round piece in the room's middle, not along the venue's bar wall. Pictures will show it as a free-standing counter with the venue's bar further behind. To check on the redrawn pictures before building a wall-side counter.
- **Reaches the generation through:** the panels' positions, so the cameras chosen and the pictures. Tested in `panelWords.d157.test.ts`.

### D163: Kling chooses the shots; the app gets the people, props, venue and positions right (2026-11-17, Paul)

- **Why.** For a week, each new scene hit a gap in the app's own camera and room model: slopes, walk-offs, and now a bar counter with someone behind. Each gap was patched as a "general" rule, and the next scene found the next one. Scene 4's cameras all came out wide because the model can't place a camera behind a bar. Paul: "we need something that works across multiple projects… let Kling decide on the camera shots; we just need to get the floor plan and positioning correct."
- **The flow from here:**
  1. **Characters:** reference sheets, Elements, voice samples.
  2. **Props:** pictures and Elements, and who holds what.
  3. **Venue:** its Element with three views.
  4. **Floor plan and positions:** who stands where, which way they face, who's behind whom. Set from the panel words, corrected by the user on the plan.
  5. **Scenes:** story → panels → exact lines → delivery.
  6. **Storyboard:** a picture per panel, drawn from its words, the references and the positions. The picture model frames the shot from the words; the app no longer chooses or approves cameras.
  7. **Clips:** Elements, the last kept frame, the storyboard pictures, the lines, voices and positions in words. Kling chooses the shots; the clip review checks them.
- **Goes:** shot design, camera choice and approval, and drawing pictures from app-placed cameras.
- **Stays:** everything else, including the picture check (who, props, background), the D151 out-of-date check (keyed to positions instead of cameras), and the clip rules D113–D162.
- **Status.** Agreed in principle; to be built and tried on scene 4.

### D164: Clips open on an approved start frame; Kling chooses the shots; what happens is changed on the clip (2026-11-18, Paul)

- **Why.** D163, and the scene 4 test of 17 Nov. With three scene pictures, the Elements and the voice, Kling chose good shots first time: side-on along the bar, then a close shot from behind it with Jade in the crowd behind Chase. The storyboard pictures kept drifting from the floor plan: round cocktail tables in panels 2, 4, 6 and 8 when the plan has a bar counter, and every clip blocked as "drawn on version 7".
- **Paul's flow:**
  1. Story, characters and props (approved).
  2. One floor plan per scene: who's where at the start (approved).
  3. The 360° set.
  4. No storyboard.
  5. Clips, each with a start frame (and an end frame if needed), and the change feature on the clip.
- **Built (stage 1).**
  - **Clip request (`framesPrompt`):**
    - Picture 1 is the start frame and the clip opens exactly on it. An end frame, if given, is the last picture and the clip ends on it.
    - The Elements: characters, venue, props.
    - "Where everyone is at the start", from the panels' own place words.
    - "Choose the camera shots yourself…".
    - What happens in time order ("0–4 s: …"), with each exact line, how it's said, and the voices.
    - The rules from D113–D162 that aren't about shots.
    - No storyboard pictures and no shot list.
  - **Start frame.** It is the last frame of the take before (offered, so clips chain), or one made for the clip (`framePrompt`) from:
    - the people's approved pictures, the props' pictures and the venue's views;
    - everyone where the panel words put them;
    - guests around and between people, so nobody stands alone on open floor (Paul).
    It can be made again with words saying what to change. **Nothing is spent until it's approved:** Create and new takes both need it.
  - **End frame:** optional, made the same way.
  - **What happens**, each line, how it's said and the length are changed on the clip card, with the panel editor and no picture step.
  - The D151 out-of-date check no longer applies: clips carry no storyboard pictures.
- **Still to come:** the floor plan set by the app and corrected in words (Paul: "explain what's wrong" rather than drag); the storyboard and camera steps removed from the scene's steps; props as Elements; the runbook.
- **Reaches the generation through:** the clip's pictures and request. Tested in `clipFrames.d164.test.ts`.

## D165: positions in the user's words; the storyboard and camera steps go (18 Nov 2026)

- **Visible failure.** Scene 4's pictures had Jade in plain sight of Chase, standing alone on open floor, and people away from the bar when the whole scene is at the bar. Dragging people on a plan didn't fix it. Paul: "App creates floor plan positions to approve or adjust… explain what's wrong, i.e. Jade needs to be close to Chase to hear his conversation but hidden from his view… make sure there are a few other people near her and Chase."
- **Decision.**
  - The app sets the starting positions; the user approves them or says in words what's wrong. One plan per scene (a new location means a new plan), locked once approved.
  - The **Positions box** on the clips page shows the starting plan and takes the words. Saving them:
    - keeps the words as the scene's positions note;
    - unlocks the positions if they were locked;
    - moves the people on the first panel where the words are clear (`movePeopleFromWords`, the D157 words reader, people only, no camera).
  - The note goes into every clip request ("Where everyone is: <words>. From the floor plan: …") and into every start and end frame's words. The user's words come first; the plan adds what they don't say.
  - The scene's steps are now: 1. Scene and props, 2. Floor plan (who is where), 3. Build the set, 4. Make the clips. The storyboard step and its picture tab are gone; "Save scene" leads to the floor plan. Story writing, the panel list and "Add a panel" stay on the scene page. The old picture board is still reachable at `?part=board` for earlier scenes, but isn't a step.
- **General, not fitted to one story:** any scene's positions can be described the same way; nothing names a character or a venue.
- **Reaches the generation through:** the clip request's positions line and the start frame's words (and so the start frame Kling opens on). Tested in `clipFrames.d164.test.ts` (D165 block).
- **Follow-up, same day (Paul: "on scene creation I could not access the story").** With the storyboard step gone there was no way back to the story. "1. The story" is now the first of the scene's steps (1. The story, 2. Scene and props, 3. Floor plan, 4. Build the set, 5. Make the clips). It opens the story writer while no panel is approved; once one is, it shows the story and points to the clips for changes, since the story can't replace approved panels.
- **Follow-up: the floor plan page is positions only (Paul's screenshot, "it still has this").** The page still showed the cameras, the panel stepper (1–12), the viewfinder, the line of action and the camera checks. It now opens in positions-only mode: the scene plan with people and props, the room and heights, and the Positions words box at the top. There are no cameras, no panel steps, no line of action and no impact or continuity checks. The cameras stay in the saved plan data for older scenes but aren't shown or used by the clips.
- **Still to come:** props as Kling Elements; the runbook for the frames flow.

## D166: the app places everyone from the positions words (18 Nov 2026)

- **Visible failure.** Paul's positions words for scene 4 were saved and reached the clip requests, but the plan didn't move: Chase stayed in the middle of the room, away from the bar, with Jade in plain view beside him and an "arriving" mark. The words reader (D157) only understands set phrases ("left of", "behind"), not a description like "close enough to hear but hidden from his view, his back to her, guests between".
- **Decision.** "Save and place everyone" sends the text model the room's size, which wall is which (bar, screen wall…), the raised areas, the props with their places and sizes, the people, the scene's story and the user's words. It returns where each person stands and what they face, and any prop it had to move. The rules it gets:
  - a fitting named after a wall goes along that wall;
  - leaning on or at something is within about 0.6 m of it;
  - hearing without being seen is 2–4 m away, out of sight, with room for guests between;
  - people keep apart and stay in the room;
  - move only what the words need.
- The reply is checked: unknown ids are dropped and everything is kept inside the room. Then:
  - the scene plan is saved as a new version ("placed from your words");
  - arrival marks are cleared;
  - the first panel takes the places as set by you, so the app's own reading of the panel words doesn't move them back.
- Without a text model, the words reader moves what it understands, as before.
- **General:** works from any room, walls, props and words; nothing is fitted to one story.
- **Reaches the generation through:** the plan the start frame and clip read ("From the floor plan: …"), alongside the words themselves. Tested in `placeFromWords.d166.test.ts`.

- **Fix, same day: the positions words vanished.** After "Save and place everyone" the words box was empty and clip requests fell back to the panel words. Rewriting the scene setting (syncing props from the plan, saving the setting, syncing areas) rebuilt the scene's stored setting from its known fields only, dropping the positions words. It could equally drop kept takes and clip start frames. Those rewrites now keep the extras: the set switch, kept takes, positions words, clip frames and clip pictures (`withStagingExtras`).

## D167: start frames follow the positions words for facing and hiding (18 Nov 2026)

- **Visible failure.** Scene 4's new start frame: Chase stood facing the camera at the bar with Jade at his shoulder in plain view, nobody between them. The words said Chase faces the bar with his back to Jade, and Jade is hidden with guests between them. The picture request also carried the panels' place words ("Jade beside the bar counter, just behind Chase"), which were drawn literally, and asked for nothing about facing.
- **Decision.**
  - When the scene has positions words, they replace the panels' place words in both the start/end frame request and the clip request. The two no longer contradict each other.
  - Every frame request now says: everyone faces where the words say, not the camera. Someone facing a counter or wall is seen side-on or from behind; a back to someone is really a back to them; the camera's side is chosen so this is clear; anyone hidden from someone has guests' heads and shoulders between them, partly covering them.
- **General:** wording about facing and hiding, for any scene.
- **Reaches the generation through:** the start frame's words, and so the frame Kling opens on. Tested in `clipFrames.d164.test.ts`.

## D168: a put-on voice is allowed where how it's said asks for one (18 Nov 2026)

- **Visible failure.** Scene 4 clip 1: Chase's "thirty days… thirty days" came out in his own voice. Paul wants him mimicking an agitated woman, mocking and condescending. The clip request told Kling to keep the voice "exactly" like the voice reference, "the same pitch and tone", which rules an impression out.
- **Decision.** When a line's "How it's said" asks for an impression (mimics, imitates, impression, impersonates, "in her voice", a put-on voice), the voice rule for that speaker adds: except the words said in a put-on voice as described, which are clearly in that other voice, then straight back to their own.
- **General:** any speaker, any impression, from the words in "How it's said".
- **Reaches the generation through:** the clip request's voice line. Tested in `clipFrames.d164.test.ts`.
- The same applies when the impression is asked for in a new take's change words (Paul wrote it there): the voice rule in that take's request gets the same exception.
- **Result (take 3).** Even with the exception in the request, Kling kept Chase's own voice: the voice sample binds the speaker's voice too strongly for an impression. The working route is the edit: the put-on words are raised in pitch over the kept take (about 8 semitones, ffmpeg rubberband), so no credits are spent. Until the app can do that itself, an impression is done in the edit, not by retaking.
- **Follow-up: old camera pages taken out of the way (Paul landed on the old shot page with its cameras, Kling 3.0 prompt and line-of-action warning).** The scene overview page now lists the five steps and what happens in each panel, with no shots table, cameras or checks. The "Shot design", "Cameras" and "Shots and prompts" links are gone from the side menu and the project page. Moments are changed, added or deleted on Make the clips. The old pages still exist for older scenes but nothing links to them.

## D169: a clip opening on the take before keeps that take's last people (18 Nov 2026)

- **Visible failure (caught before sending).** Scene 4 panels 6–7 are Chase alone, but the clip opens on the last frame of the panels 3–5 take, which is Jade's close-up. The request had no Jade Element and didn't name her, so Kling would have had an unnamed face in the first frame, free to drift or reappear as a stranger.
- **Decision.** When a clip opens on the last frame of the take before (not on a start frame of its own), the people in the last panel of that take join the clip's people. They get their Elements and the "each appear once" rule. A clip with its own start frame is unchanged.
- **General:** any scene, any people, from the panels.
- **Reaches the generation through:** the clip request's Elements and people. Tested in `clipFrames.d164.test.ts`.

## D170: someone on a phone call keeps the phone at their ear (18 Nov 2026)

- **Visible failure.** Scene 4 panels 6–7: Chase, on a call, put his phone down on the bar to lift his drink, then carried on talking with no phone. The general rule ("anything they carry stays in the same hand until what happens says it is put down") wasn't enough once the drink needed a hand.
- **Decision.** The app works out who is on a phone call during a clip from the panels: someone whose panel mentions the phone, the line or the call, carried on from earlier panels, until a panel says the call ends (cuts the call, hangs up, lowers the phone, "gotta go"…). For each, the clip request says they are on the call for the whole clip, or until the moment it ends: the phone stays at their ear in the same hand, never put down or lowered before then, they keep talking into it, and anything else (a drink, a gesture) is with the other hand.
- **General:** any character, any call, from the panel words.
- **Fix, same day:** a panel naming two people ("Chase, phone to his ear; Jade stands behind him") put both on the call. The caller is now the first person named in the clause that mentions the phone or the call.
- **Reaches the generation through:** a prompt line in the clip request. Tested in `clipFrames.d164.test.ts`.

## D171: never a line through a glass (18 Nov 2026)

- **Visible failure.** Scene 4 panels 6–7, retake: Chase said "You're right. What a nerve…" with the tumbler at his lips, so his mouth didn't move with the words. The panel and its delivery both asked for a sip around the line.
- **Decision.** When a clip's moments mention drinking or eating (sip, drink, swallow, eat, bite…), the request adds: nobody drinks or eats while saying a line; a sip comes before or after their words, never during them; while they speak the glass is away from their mouth and their lips move with every word.
- **General:** any character, any drink or food.
- **Reaches the generation through:** a prompt line in the clip request. Tested in `clipFrames.d164.test.ts`.

## D172: feelings readable on the faces (19 Nov 2026)

- **Visible failure.** Scene 4 panels 9–10: in two takes Jade looked mild, even pleasant, when she had just overheard Chase and should be cross, and Chase's surprise didn't land. Every clip request said "Natural, subtle acting", which pulled the faces towards neutral.
- **Decision.** Clip requests now say "Natural acting with every feeling clearly readable on the faces, without exaggerated gestures." Take 3, with this wording and the feelings spelled out on the face (brows, jaw, lips, stare), gave Paul the surprised-then-worried Chase and a visibly cross Jade; he accepted it.
- **General:** every clip request with start frames (the frames flow).
- **Reaches the generation through:** the clip request's acting line.

## D173: someone in a new place is only there (19 Nov 2026)

- **Visible failure.** Scene 4 panels 9–10: the clip opened on the last frame of panels 6–7, with Jade in the background behind Chase. When he turned, Jade was in front of him, but a second Jade stayed in the background of his close shot, seen in two places at once. In the scene assembly it was fixed by cropping that shot (POT_EP01_S04_clip4_panels9-10_take3_fixed.mp4).
- **Decision.** Clip requests in the frames flow now add, after "each appear once": when someone is somewhere new in a later shot (behind someone, then in front of them), they are only in the new place; the spot where they were in the start frame or an earlier shot is empty or taken by a guest who looks nothing like them.
- **General:** any person who moves between the start frame and a later shot.
- **Reaches the generation through:** a prompt line in the clip request. Tested in `clipFrames.d164.test.ts`.

## D174: clothes in this scene (19 Nov 2026)

- **Visible failure.** The café scene's start frame had Jade in her launch-party outfit (cream jacket, orange dress, heels). A week later, having coffee with a friend, she'd be casual: Paul wants her "dressed casually but still with a 60s-styled edge". A character had one set of clothes for every scene, and her Kling Element was made from them, so every clip would keep the launch outfit.
- **Decision.** A scene can dress a character differently.
  - "Clothes in this scene" on the clips page has a box per person; empty means their usual clothes.
  - "Dress them for this scene" draws the same person in the new clothes, front and back, whole body, from their own approved pictures (about 10p). It saves the words and pictures as the scene's look and asks Claude to make a Kling Element of it.
  - That Element is keyed to the character and the scene (`char:<slug>@<scene>`). In that scene's clips it takes the place of the usual one, and the start and end frames use the look's front picture.
  - New words need drawing again; "Back to their usual clothes" clears it.
- **General:** any character, any scene, any clothes.
- **Reaches the generation through:** the start frame's reference pictures and the clip's character Element. Tested in `sceneLooks.d174.test.ts`.

## D175: when the scene is (19 Nov 2026)

- **Visible failure.** Paul: clothes "need to fit with the café in terms of time of day and time of year; summer would be different to winter". Nothing in a scene said when it happened, so pictures and clips guessed the season, and outfits could be wrong for it.
- **Decision.** Each scene has "When is this scene?" (time of day, season, weather), on the clips page above the clothes. It reaches:
  - the start and end frame requests and every clip request: "It is <when>: the light, the weather through any window, and what everyone wears suit it";
  - the drawing of a scene look: "The clothes suit <when>: right for the season and the weather".
- **General:** any scene, any time of year.
- **Reaches the generation through:** prompt lines in the frame, look and clip requests. Tested in `sceneLooks.d174.test.ts`.

## D176: coats stay on or off as the clip starts (19 Nov 2026)

- **Visible failure.** Scene 5 clip 1, take 2: in the wide shot Jade's green coat hangs over her chair, as in the start frame, but in her close-up she is wearing it. Kling followed her Element, which shows her in the coat.
- **Decision.** Every clip request now says that coats, jackets, hats, scarves and bags stay as they are in the start frame (worn, or over a chair, on a hook or on the floor), in every shot and from every angle. They come off or go on only when what happens says so, for example "takes her coat off and puts it over the chair", or "stands, takes it off the chair and puts it on". Without a start frame, they stay on or off as the clip starts. Paul: "only move if prompt says do".
- **General:** any person and any outer clothing, in any scene.
- **Reaches the generation through:** a prompt line in the clip request (frames flow and shot flow). Tested in `coats.d176.test.ts`.

## D177: the voice is part of the character (19 Nov 2026)

- **Visible failure.** Scene 5, panels 6–7: Jade said her line in Samantha's voice. The clip had two separate voice files and the words "Jade is the voice in 音频1, Samantha in 音频2", and Kling swapped them. Paul: "voices need to be part of the character".
- **Decision.** A character's voice sample goes into their Kling Element. An image Element takes a voice as an mp3.
  - The Element request carries the voice. Claude uploads it as an mp3 and makes the Element with it, and the app records which voice the Element holds.
  - A clip sends no voice file for a person whose Element holds their current voice. It says "their own voice, the one that comes with <<<their Element>>>…, and never anyone else's voice".
  - "Create" accepts a speaker whose Element holds their voice, without a separate voice file. At first it asked for a voice sample, and Paul's Create did nothing.
  - An Element made before the voice, or with an older voice, falls back to the voice file. The clips page says "not in the Element yet: Make again puts it in".
- **General:** any speaking character, in any scene or look.
- **Reaches the generation through:** the character's Element, plus the clip request's voice line. Tested in `voiceWallsCoats.d177.test.ts`.

## D178: the venue all the way round in every clip (19 Nov 2026)

- **Visible failure.** Same clip: when Kling cut to an angle the start frame didn't show, the café's black-framed paned window behind Jade became a plain sheet of glass. Paul: "venue shots are supposed to be from 360".
- **Decision.** Every clip with a start frame also sends the venue's own picture of each wall, the same ones its Element is made from, after the start frame and before any end frame (10 pictures at most). The request labels each one, says they show the room only, and says that whatever is behind the people, from every angle, is the matching wall with the same windows, walls, fittings and light.
- **General:** any venue that has wall pictures.
- **Reaches the generation through:** reference pictures and a prompt line in the clip request. The clip review labels them as the room. Tested in `voiceWallsCoats.d177.test.ts`.

## D179: coat on, coat off (19 Nov 2026)

- **Visible failure.** Scene 5, clips 2 and 3: Samantha wore her camel coat and bag in close-ups, while the same coat hung over her chair and the bag sat on the floor. Her look's Element showed her wearing both. D176's prompt line fixed Jade, whose start frame showed her coat on the chair, but not Samantha. Paul: "we need to have more than one character ref… with coats and without".
- **Decision.** "Dress them for this scene" finds the outer layers in the clothes words (coats, jackets, hats, scarves, bags). When there are any, it also draws the person indoors without them (about 5p more) and asks for a second Element: "<name> (this scene, coat off)".
  - Each clip and start frame uses the coat-off look, unless what happens has them wearing or putting on their coat: arriving, leaving, outside, "puts it on".
  - Hanging it on a chair doesn't count.
  - Someone in their usual clothes with a coat or bag gets "Usual clothes, coat on and coat off": it draws the same two looks from their usual clothes. Paul found no "Draw again" for Samantha, who wore her usual clothes.
- **General:** any character, any outer clothing, any scene.
- **Reaches the generation through:** the character Element and the start frame's reference picture. Tested in `voiceWallsCoats.d177.test.ts`.

## D180: one speaker per clip (19 Nov 2026)

- **Visible failure.** Scene 5, panels 6–7 (Jade, then Samantha): Jade spoke in Samantha's voice twice. The first take sent the voices as two separate files. The second had each voice inside its character's Element (D177). Kling lists voice consistency for its 3.0 Omni model, not for 4.0. Every clip with one speaker kept the right voice.
- **Decision.** When the app splits a scene into clips, a panel where someone new speaks starts the next clip. Silent panels stay in the speaker's clip. Each clip sends one voice. Kling charges per second, so it costs about the same: just more, shorter clips. Voices stay in the Elements (D177), but the speaker's voice file goes with the clip again too, named as the same voice. That one-file way is what has kept voices right with 4.0.
- **General:** any scene with more than one speaker.
- **Reaches the generation through:** how the scene is split into clips, so there is one voice in each request. Tested in `voiceWallsCoats.d177.test.ts`.

## D181: one way to the voice, and only the walls behind the people (20 Nov 2026)

- **Visible failures.** Scene 5, panel 6, Jade alone: she had neither her own voice nor Samantha's. That clip sent her voice inside her Element and as a voice file too. Two 3 s tests on the same line: the voice inside the Element only, and the voice file only. Paul heard Jade's own voice in both. But in both tests the pictures went wrong. Kling turned the camera towards the front windows behind Jade, put in a plain full-glass window, and in one sat Samantha beside her. All four café walls had been sent.
- **Decisions.**
  - **Voice:** a speaker whose Element holds their voice gets no voice file as well. The request names only "their own voice, the one that comes with <<<Element>>>". A speaker without a voice in their Element still gets the voice file. One speaker per clip (D180) stays. This replaces D180's "voice file too" note.
  - **Walls:** a clip now sends only the walls seen behind the people. For each person, that's the wall straight on beyond them as seen from where each of the others sits, worked out from the floor plan and the walls' look directions. For two people across a table, that's two walls, not four. When the plan can't say, all walls go, as before. Paul: "the right shot added".
- **General:** any speaker; any venue with wall pictures and a floor plan.
- **Reaches the generation through:** the voice line and the audio inputs, and which reference pictures the clip request sends. Tested in `voiceWallsCoats.d177.test.ts`.

## D182: coats off said outright, and drinks get drunk (20 Nov 2026)

- **Visible failures.** Scene 5, panel 6, take 2: Samantha came into the last second in a cream coat. That was with her coat-off Element (D179), and she wasn't in the start frame. The season line said "what everyone wears suits" a wet autumn day. And the coffees on the table were never touched. Paul: "we need to make sure they actually drink their coffees… take sips and see the coffee go down".
- **Decisions.**
  - **Coats:** a clip using coat-off looks says so outright: "<names> have taken off their coats: in every shot, including any shot they first appear in, they wear exactly what their Elements show, with no coat, jacket or bag on".
  - **Season:** the season line now dresses only the guests and passers-by. The named people wear their Elements.
  - **Drinks:** when the scene has drinks (props or set-piece details, such as a coffee, a pint or a glass of wine), the clip asks for sips. In clips of 5 s or more it's "at least one sip in this clip", by whoever is listening and between lines. Each sip leaves visibly less, and the level never goes back up. The rule that nobody drinks while speaking (D171) is always added with it.
- **General:** any scene, any outer clothing, any drinks.
- **Reaches the generation through:** prompt lines in the clip request. Tested in `voiceWallsCoats.d177.test.ts`.

## D183: the voice goes as a file, not inside the Element (20 Nov 2026)

- **Visible failure.** Scene 5, panel 6, Jade alone: with her voice only inside her Element (D181), it was right in one test, then wrong in the next two takes. Her voice file alone, with Elements that have no voice, has been right every time: clip 1, and test B. The only failures with the file came when it was sent alongside a voice inside the Element (panel 6, first take), or with a second voice (panels 6–7 together).
- **Decision.** The voice stays part of the character in the app: one voice sample per person, set on their row. Kling gets it only as that person's voice file in each clip ("exactly the voice in 音频N"). Elements are made without a voice. Paul's Jade and Samantha café Elements have had their voices removed in Kling. One speaker per clip (D180) stays. This replaces D177's Element voice and D181's "Element voice alone".
- **General:** every speaking character.
- **Reaches the generation through:** the clip's audio input and voice line, and Elements without a voice. Tested in `voiceWallsCoats.d177.test.ts`.

## D184: back to the scene 4 recipe, plus coat-off looks (20 Nov 2026)

- **What we found.** Comparing what each clip sent Kling:
  - **Scene 4, which worked:** the start frame as the only picture; Elements for each character and for the venue, which holds the room all the way round; clean voice files; Chase and Jade both speaking in one clip, without trouble.
  - **The café scene went wrong from the second clip.** Samantha's voice sample, cut by Claude from clip 2, ran to 10.3 s, and Jade's laugh starts at 10.0 s. So "Samantha's voice" had Jade in it, which explains the first voice mix-up.
  - **The fixes that followed made it worse.** They added things scene 4 never had: voices inside Elements (D177), and wall pictures with every clip (D178/D181). The extra pictures loosened the start frame's hold: Kling moved the seats, turned the camera and invented a plain window. The café's room all the way round was already in its Element.
- **Decision.** Clips go back to the scene 4 recipe:
  - The start frame is the only picture, and the venue's Element carries the room. D178/D181's wall pictures are no longer sent; `venueWalls` stays for later use.
  - Two speakers may share a clip again; D180's split is undone.
  - Voices go as clean voice files only (D183).
  - Kept, because they answer something genuinely new: the coat-off looks (D179), the line saying who has their coat off and the season dressing only the guests (D182), the coat rule (D176) and the drinks line (D182).
  - Samantha's voice sample is re-cut to stop before Jade's laugh.
- **Process.** No new rule during a scene unless a single short test clip proves it first. Paul: "we need to understand why things have changed".

## D185: one speaker per clip, again (20 Nov 2026)

- **Visible failure.** Scene 5, panels 6–7 on the scene 4 recipe (D184), with Samantha's clean re-cut sample: the pictures were right, but Jade spoke in Samantha's voice. That's the third time two women speaking in one clip have swapped voices. Every clip with one speaker has had the right voice, and Paul approved scene 4, where Chase and Jade spoke in one clip, but their voices sound nothing alike.
- **Decision.** D180's split comes back: a panel with someone new speaking starts the next clip, and silent panels stay with the speaker. Everything else stays on the D184 recipe: the start frame is the only picture, the venue Element holds the room, clean voice files, coat-off looks.
- **General:** any scene with more than one speaker.
- **Reaches the generation through:** how the scene is split into clips. Tested in `voiceWallsCoats.d177.test.ts`.

## D186: two people talking go to Kling 3.0 Omni, with voiced Elements (20 Nov 2026)

- **Visible failure, and a test.** Kling 4.0 swapped Jade's and Samantha's voices whenever both spoke in one clip, with voice files or with voices inside Elements. With one speaker per clip, it lip-synced whichever face the start frame showed, so in panel 7 Jade mouthed Samantha's line. Kling's guide lists voice consistency only for 3.0 Omni. A 5 s test of panels 6–7 on 3.0 Omni, with each voice built into her Element, gave each line the right voice on the right face. Paul: "it works". It's kept as panels 6–7. Its weaker point: a plainer room behind Samantha.
- **Decisions.**
  - Two people may talk in one clip again (D185 replaced).
  - Such a clip goes to Kling 3.0 Omni when every speaker has a voiced copy of their Element. The request says each speaks in "their own voice, the one that comes with <<<their voiced Element>>>", and sends no voice files.
  - For each character Element (base, scene look and coat off), the app now also asks for a voiced copy: same pictures, plus the voice sample, key `…#voice`, name starting "V".
  - If a speaker has no voiced copy, the clip stays on 4.0 with voice files and says what's missing.
  - "Make again" on a character's row also asks for its voiced copy.
  - One speaker, or none, stays on Kling 4.0 with the voice file (D183), for its better rooms.
  - The clips page marks 3.0 clips. The runbook says how to send them, through `image_to_video`, model `kling-video-v3_0_omni`.
- **General:** any scene where two or more people talk.
- **Reaches the generation through:** the model, the Elements (voiced copies) and the voice lines in the request. Tested in `voiceWallsCoats.d177.test.ts`.

## D187: a clip opens on whoever acts or speaks first, and the camera is on whoever speaks (27 Nov 2026)

- **Visible failure, and a test.** Kling gives a clip's first action and first line to the face its start frame shows. In panel 7 (Kling 4.0), Jade mouthed Samantha's line. In take 2 of panels 10–12 (Kling 3.0), the clip opened on Jade's close-up (the last frame of panels 8–9), so Jade pulled Samantha's face and said Samantha's line. The names in the prompt didn't overrule the picture. Paul asked why "Jade (her picture) says, in Jade's voice" doesn't lock it: it locks the voice to the Element, not the Element to the face on screen. The fix was tested by hand on three clips of scene 5: panels 10–12 take 4 (opened on Samantha), panel 13 (on Jade) and panels 14–16 (on Samantha). The right person acted and spoke first in all three, and the camera cut to the other speaker for her line.
- **Decisions.**
  - The clip's lead is whoever acts or speaks first: the first panel's speaker, else the first of the clip's people its words name, else the clip's first speaker.
  - A start frame drawn for a clip with two or more people opens on the lead, seen past the other's shoulder. Behind the lead is only their side of the room, where the positions put everyone. Paul: the window is behind Jade, not Samantha.
  - When a clip would open on the last frame of the clip before and that frame ends on someone else, the clip card warns and the button reads "Make a start frame on <lead> · about 5p". Approving the old frame is still allowed.
  - The request says the clip opens on the lead, as framed in 图片1, and that whoever speaks is on screen facing the camera with the lip-sync on their own face, cutting to each other speaker's face for their line. With one speaker in a clip of two or more, the camera stays on the speaker's face.
- **General:** any clip with two or more people in it.
- **Reaches the generation through:** the start frame (who it opens on) and a prompt line (the camera on whoever speaks). Tested in `startOnLead.d187.test.ts`.

## D188: the voice check on every made take (27 Nov 2026)

- **Visible failure, and a test.** Jade spoke in Samantha's voice, and once in a third voice, and Paul only found out by listening after each take. The check compares each stretch of speech in a take with each speaker's voice sample, using CAM++ voice prints run on this computer (the idea from rea-video's `speakers.py`, Apache 2.0). It was tried on scene 5's takes:
  - Every take Paul approved matched: panels 6–7 on 3.0, 10–12 take 4, 13 and 14–16.
  - Panels 6–7 take 1 (Jade in Samantha's voice) and take 3 came out unclear, and so did voice test A (the third voice).
  - The right voice from the wrong face (panel 7, take 2 of 10–12) passes: it hears voices, not mouths. D187 prevents that one.
- **Decisions.**
  - Each clip job carries its speakers' voice samples.
  - When a take is on the clip card, the page decodes its sound and the samples to 16 kHz and sends them to `/api/voice-check`, which keeps the result on the job.
  - The card says "each voice matches its sample", or "listen before you approve" with the time of each stretch in no clear voice, or in the voice of someone with no line, or with the voices out of the lines' order.
  - Stretches under 0.6 s aren't judged. A voice is named only at a score of 0.35 or more, at least 0.08 ahead of the next. Jade's and Samantha's samples score 0.56 against each other, so treat it as a prompt to listen, not a verdict.
  - The model file (28 MB) is fetched once into `data/models` and checked against its fingerprint. No credits, no API cost.
- **General:** any take with speech, for any characters with voice samples.
- **Reaches the generation through:** the picture check (the take review) before a take is kept. Tested in `voiceCheck.d188.test.ts`.

## D189: the take review checks the sound of start-frame clips (27 Nov 2026)

- **Visible failure.** The app's review of panels 10–12 take 4 said "no audio is present", but the take has both lines. Since D164, requests list what happens as "0–2 s: …" rather than "Shot 1 (0–2 s) …". The review only read the old form, so it found no shots, had nothing to check the transcript against, and told the vision model "no transcript", which it reported as no audio.
- **Decisions.**
  - The review also reads "0–2 s: …" moments, each with its speaker and line, so missing words, extra words and lines in silent moments are checked again.
  - When there's no transcript, the review is told to say nothing about the sound, rather than that there is none.
- **General:** every clip made from a start frame.
- **Reaches the generation through:** the picture check (the take review). Tested in `clipShotsFrames.d189.test.ts`.

## D190: delete a scene that has no storyboard yet (29 Nov 2026)

- **What went wrong.** Paul made a duplicate scene 9, "Jade makes it formal", by mistake, and there was no way to remove it.
- **Decision.** A scene card with no panels has a "Delete this empty scene" link. It asks once, then removes the scene and its empty plan. A scene with panels or shots can't be deleted from here, so nothing made is ever lost this way.
- **D38 check:** this is a correction control that stays out of the way. It only shows on empty scenes. Tested in `deleteEmptyScene.d190.test.ts`.

## D191: Seedance 2.5 test, one reference picture per camera direction (5 Dec 2026)

- **What was tested.** Scene 5, panels 10–12 ("That slime ball guy you told me about?" / "Yes, him.") made again on Seedance 2.5 through VidBudget, by hand on its web form, with the same characters, café pictures, start frame and voice files as Kling's take 4. Four runs: test 1 (5 s, 480P, free credits), test 2 (8 s, 720P, 16:9), its retake, and the kept take (6 s, 720P, 9:16). About $3.10 in all.
- **What Seedance did better than Kling.**
  - Each line was said by the right person in their own voice on the first try. Seedance takes the voice files themselves as references (@Audio1, @Audio2), which matched more closely than Kling's voiced Elements.
  - It accepted our made-up, photo-real characters (no "real person" refusal).
  - It costs $0.152 a second at 720P, and failed jobs cost nothing.
- **What went wrong, and the fixes.**
  - **The background behind the second speaker.** Test 1 had only the opening start frame, so on the cut to Jade it invented a plain brick wall. Fix: Seedance takes up to 30 reference pictures, so give it **one picture for each camera direction** in the conversation: the opening shot on Samantha (@Image1) and a reverse shot on Jade past Samantha's shoulder (@Image8, drawn with the app's start-frame step), with "When the camera is on Jade, the shot looks exactly like @Image8". Jade's background then matched the room: glass door behind her, the window on her right. This is the 360-view idea working: a named view for every direction the camera faces.
  - **Small facial reactions get bigger the more they're described.** "A small, brief wrinkle of the nose" in 1 s was right; adding "and a slight curl of the upper lip" over 2 s made a grimace from the first frame. Paul dropped the reaction. Rule for prompts: one feature, under a second, starting from the calm face in the start frame; or leave it out.
  - **The frame shape was typed by hand and came out 16:9.** The show is 9:16. The shape must come from the project's own setting, never be chosen per clip.
  - **The cup and drink rule** was left out of the first hand-written prompt; the app's prompt already has it, and it held once added back.
- **Supplier note.** VidBudget takes only USDT, names no company and says it serves people who don't want an ID check. Fine for this test; not a supplier for Mind First or the product. If Seedance goes into the app, use a named, card-billed provider (Atlas Cloud, fal.ai or BytePlus ModelArk), keep each key on a daily spending cap, download results straight away (inputs and outputs are deleted after 72 hours), and poll for results (webhooks need a public address).
- **Not built yet.** Nothing in the app changed. Before building Seedance in as a second provider, or making "a reverse-angle picture for the second speaker" a general rule for Kling too, test it on one more two-person clip in a different room (scene 7, office). (D38: it reaches the generation through the reference pictures and a prompt line.)

## D192: Seedance scene 7 conversation; faces in background pictures get blanked (5 Dec 2026)

- **What was tested.** Scene 7, the Grace and Chase conversation (Paul's new lines: Chase asks about his bonus, Grace "No, Chase. It's not about your bonus", "...why you've been holding back Jade's invoices, and everyone else's", Chase "I... haven't"), 15 s, 720P, 9:16, on Seedance 2.5 with two voice files (Grace's new voice, Chase's own) and one picture per camera direction: the view on Chase past Grace's shoulder (glass wall and door behind him) and the view on Grace past Chase's shoulder (awards wall behind her). 456 credits.
- **Result.** The D191 rule held in a second room: both backgrounds stayed right on every cut, and the shot followed whoever spoke.
- **New fault: faces in background artwork are blanked.** Seedance put white boxes over the face of the model in the framed ad-campaign picture on Grace's shelf (its real-person protection works on pictures inside the picture). Fixed in the edit by blurring that frame for the Grace shots. Rule for all venues and start frames meant for Seedance: posters, photos and ad pictures in the set show products, places or people from behind or at a distance, not a clear human face. It reaches the generation through the venue pictures and the start frame.

## D193: Set dressing must agree with what people wear and which way things face (6 Dec 2026)

- **Visible failure (scene 7, Paul's review).** The office description asked for "a jacket on the back of Grace's chair" and "sticky notes along the monitor edge". The start frames drew both literally: Grace wore her suit jacket *and* a second jacket hung on her chair (in the reverse shot it looked to be in front of her), and the sticky notes were on the back of the monitor, facing the visitor.
- **Rules (general, any venue).**
  1. A character's own clothing is not set dressing while they are wearing it in the scene: no "jacket over the chair" for someone whose jacket is on.
  2. Anything stuck to or shown on a screen faces the person who uses it; from the other side only the plain back is seen.
  3. (from D192) Pictures and posters in a set used on Seedance show products, places or people at a distance, not a clear face.
- **How it reaches the generation.** Written into the start-frame request and the clip prompt (done by hand for the scene 7 remake: start frames CLIP1234 v03 and CLIP5 v02, both checked). To build: the venue's dressing list should be checked against the scene's clothes and the positions before a start frame is drawn.

## D194: Insert shots take their background from the 360 view the camera faces (6 Dec 2026)

- **Visible failure (scene 9, Paul's review).** The close-up of Grace's monitor is seen from Grace's seat, so behind the monitor should be what she faces: the glass partition and the open-plan office (the venue's "glass partition" view). The request I wrote said "shelves behind the monitor", so the picture showed the awards wall, which is behind *her*, not in front of her.
- **Rule (general).** Every shot, inserts and close-ups of objects included, names which way the camera looks and takes its background from the venue's named view for that direction (the 360 views). For an object close-up "from X's side", the background is the view X faces.
- **How it reaches the generation.** The start-frame request and the clip prompt say the direction and describe that view (done by hand for POT_HELDBACK_CLIP12_START_v03, checked against the four office views). To build: the app should choose the venue view for each start frame from the camera direction and pass that picture with the request, rather than relying on words.

## D195: The app writes in what is behind each person, and the set dressing rules (6 Dec 2026)

- **Visible failure.** D191–D194, all fixed by hand this week: a made-up wall behind the second speaker on a cut (scene 5, test 1), a second jacket on Grace's chair and sticky notes on the back of her monitor (scene 7), a blanked face in a framed advert (scene 7), and a close-up of Grace's monitor with the shelves behind her instead of the glass wall she faces (scene 9). Paul: these were prompt and reference faults that shouldn't have happened, on any model.
- **What the app now does.**
  1. **Behind each person, from the plan** (`behindEach` in `clips.ts`): for everyone in a clip, the camera is on the others' side of the room looking at them, so behind them is the venue view in that direction. The clip request says it outright: "What is behind each person, from every camera angle: behind Grace, the shelving wall; behind Gayle, the glass partition. A cut to another angle never puts a different wall, a window or a plain wall behind them."
  2. **The start frame names the wall behind whoever it opens on** (replacing D187's "only what is on that side of the room"), and that wall's venue picture goes in ahead of the props, so it is never the picture cut off.
  3. **A shot of one person or of a thing** (an insert, a close-up of a screen) is drawn with the views its panel camera faces, left to right (`viewSlice`/`viewsInSlice`, D20), and "nothing from the other side of the room" (D194).
  4. **Set dressing** (`SET_DRESSING`, D192/D193) in every start-frame request and every clip request: nobody's clothes hang anywhere while they wear them; a screen faces its user, notes on that side, plain back from behind; pictures in the room show products, places or certificates, never a clear face.
- **Already there.** The frame shape comes from the project for every Kling job and start frame (D19); the 16:9 slip in D191 was a hand-filled VidBudget form.
- **Not built yet.** Passing an earlier scene's filmed still as the picture for a camera direction it already used (D194's stronger form), and Seedance as a second provider. Both wait for the head-to-head test D191 asks for.
- **Tests.** `behindEach.d195.test.ts`; 821 pass.

## D196: Backgrounds are locked from the room's 360, and the app writes the Seedance pack (6 Dec 2026)

- **Visible failure (Paul, scenes 7 and 9).** The shelves behind Grace changed between scenes: a framed photo and a certificate on the second shelf in scene 7, not in scene 9. The office's 360 picture of the shelving wall matched neither: it had a globe, a framed photo of a woman's face, a jacket on Grace's chair and sticky notes on her monitor. Each scene's start frames had redrawn the wall from words and that picture, and the Seedance clips were put together by hand. Also, the 360 put the entrance door opposite Grace's desk and the glass partition on a side wall; both filmed scenes have the glass partition opposite her.
- **Rule (Paul, general).** Each shot's positions (people and props) and camera angle decide which slice of the 360 is behind it. The venue's wall pictures are the truth for every scene in that venue, the character picture boards and voice files hold the people, and the prompt pulls it all together by reference number.
- **What changed.**
  1. **The venue 360 follows what was filmed.** Finance director's office: shelving wall 90°, glass partition 270° (opposite the shelving, so opposite Grace), entrance door and coat cupboard 180°, windows 0°. Venue views and both office scenes' plans updated.
  2. **The shelving wall picture remade as the locked look** (v06): the scene 7 and 9 shelves (crystal awards, trailing plant, a certificate and a product photo, white and navy boxes, bottles, binders), no faces, no globe, no jacket on a chair, nothing stuck to the monitor, a clear desk (props come from each scene), plain wall at the left corner where the door wall is.
  3. **The Seedance pack** (`domain/seedance.ts`, shown on each clip card): pictures numbered in upload order (start frame; the 360 wall behind each person from `behindEach`, or for a one-person or insert shot the walls its camera faces; each person's picture board and face; props), voice files numbered per speaker, the seconds within 4–15 s and the credits (30.4 a second). The prompt names each reference: "behind Grace, the built-in shelving wall, exactly as in @Image2", "every wall, shelf and object in those room pictures stays exactly as it is there… nothing added, moved, swapped or removed", "Grace speaks only in the voice of @Audio2", the timed moments, the set dressing rules, no music. It lists what is missing (a wall picture, a voice file, a picture board).
  4. **Start-frame requests** now say the wall behind is "every object on it the same and in the same place (nothing added, moved or removed)".
- **How it reaches the generation.** The wall pictures and the prompt lines, in every start frame and every Seedance clip.
- **Not yet.** Scenes 7 and 9 already filmed keep their shelves; scenes made from now on in this office use v06. Test on the next office clip before adding more.

## D197: Every prop on screen has a picture (6 Dec 2026)

- **Visible failure (Paul, scene 9 clip B part 2).** The neat pile of invoices on Grace's desk became pages scattered across it between part 1 and part 2.
- **Cause.** The invoice pile had no picture in any reference: part 2's continuity still was a close-up of Gayle, so the pile was drawn from words.
- **Rule.** (1) The Seedance pack lists "a picture of the <prop>" as missing for any prop in the scene that has none. (2) A part that carries on from a kept take uses a still from that take showing the whole set-up (the people and the props), not a close-up.
- **How it reaches the generation.** The pack's missing list before spend; the continuity still as a reference.
- **Not changed.** I first blamed a missing necklace on the short clothes line; Paul pointed out the necklace is there, so the clothes line stays as D196 has it.
- **Tests.** `seedancePack.d196.test.ts` (8).

## D198: The props are the only loose things in the room (7 Dec 2026)

- **Visible failure (Paul, scene 10 start frames).** From frame to frame: cups appeared and moved, brochures and a desk mat moved, a handbag sat on a chair, a second chair appeared on Grace's side, a jacket hung over her chair, the phone moved, the monitor moved or faced away from her and once vanished.
- **Cause.** Each start frame dressed the desk afresh. The prompt listed the props but never said they were the only loose things, so the picture model added its own office clutter each time.
- **Rule.** Every start frame and Seedance prompt says the scene's props are the only loose things in the room: nothing else on any desk, table, chair or floor (no extra cups, papers, brochures, magazines, folders, bags, mats, clothes or chairs); each stays in the same place unless someone moves it; a screen keeps facing its user. Furniture and fittings come from the room pictures. A desk's fixed contents (monitor, phone) go in the desk's own description and picture.
- **How it reaches the generation.** A prompt line (`onlyTheseProps`) in `framePrompt` and the Seedance pack.
- **Also found.** "Fill in the setting from the story" listed the office's walls and door (glass partition, shelving wall, glass door) as props; they belong to the venue. Removed by hand for scene 10; to fix in the app.
- **Tests.** `seedancePack.d196.test.ts`.

## D199: Start frames are built on the approved 360 and the approved key props (7 Dec 2026)

- **Visible failure (Paul, scene 10).** Across the eight start frames the desk was redressed every time: the monitor and phone moved, turned and once vanished; cups, brochures, a mat and a bag came and went; a second chair appeared; the glass door moved. Grace's glasses changed between scenes 7 and 9 (dark, none, rimless). Paul: the environment is supposed to come from the approved 360 with each camera cutting out the right background, and key things like the desk (as the table in scene 1) should be approved props.
- **Cause.** Storyboard pictures already used the camera's slice of the 360 (D20), but clip start frames and Seedance packs sent whole wall pictures and let the model redraw the room. The desk had one undressed picture; its contents were words.
- **Rule.**
  1. **Background from the 360.** Each start frame has a camera placed from the positions plan (on the lead, past the others' shoulder; or the panel's own camera). Its exact slice of the approved 360 goes in as image 1, with "keep every wall, window, shelf and object exactly".
  2. **Key props, approved, from each side.** A key prop (the desk) has an approved picture from each side, dressed with everything that stays on it; each start frame uses the side its camera sees, and the Seedance pack sends each side. Grace's desk: monitor at her left with its screen to her, keyboard and mouse, phone facing her, pen holder, cream mug on a wooden coaster, leather desk mat, navy diary, brochures.
  3. **A prop someone handles is its own prop, never part of another's picture**, and exists once: the invoices are not in the desk pictures; when Grace picks them up their place is empty, never a second pile.
  4. **What a character wears is in the words as well as the pictures.** Grace's glasses were in her board but not her description, so Seedance drew whatever it liked. Scene 10 has her look with dark rectangular frames, written and drawn.
- **How it reaches the generation.** Image 1 and the props' pictures in every start frame; the Seedance pack's pictures and lines; the props line (D198) now says each prop exists once.
- **Office 360.** The shelving wall picture is now Grace's dressed desk (no invoices), since the desk and its contents stay in her office.
- **Tests.** `startFrame360.d199.test.ts`.
- **Still to build.** Uploading and approving a key prop's sides in the setting (done by data for scene 10).

## D200: A start frame with the same camera as an earlier one starts from that frame (7 Dec 2026)

- **Visible failure (Paul, scene 10 clip 8).** Chase walking out: the glass door moved and the room looked far deeper than in clip 7, though he was meant to be a couple of steps from the door, from the same camera.
- **Rule.** When a clip's start-frame camera (D199) is the same as an earlier clip's, its start frame is made from that earlier frame as picture 1: "keep everything exactly; change only the people, to this moment". The room, door, desk and distances are the same pixels.
- **How it reaches the generation.** Picture 1 and its line in the start-frame request.

## D201: A scene look has its own face picture (7 Dec 2026)

- **Visible failure (found checking scene 10's Seedance packs).** Grace's scene look (dark-framed glasses) went with her usual face picture (thin rimless glasses), so every pack and start frame carried both, and Seedance could pick either. The same mix gave her dark frames in scene 7 and rimless or none in scene 9.
- **Rule.** Dressing someone for a scene also draws their face for that scene, from the new front picture, wearing exactly what it shows on the head and face. The look's face replaces the usual one in that scene's frames, clips and packs.
- **How it reaches the generation.** The face reference in every start frame and Seedance pack.

## D202: Heights, shot sizes and feelings are in the Seedance prompt (7 Dec 2026)

- **Visible failure (Paul, scene 10 clip 1).** Grace looked small in her seat (she is tall); the close-up was so close her face filled the frame; she delivered "Sick… how could you betray my trust" tearful, where she should be cross and hurt.
- **Rule.** (1) Each person's height comes from their appearance words and goes in the prompt, "the same height in every shot, sitting or standing". (2) Each moment carries its panel's shot words, and no shot is closer than a medium close-up: head and shoulders with the room behind. (3) Feelings show in voice, face and body; nobody cries or has tears unless a moment says so.
- **How it reaches the generation.** Lines in every Seedance prompt.
- **Tests.** `seedancePack.d196.test.ts`.

## D203: A closer shot gets its own slice of the 360 (7 Dec 2026)

- **Visible failure (Paul, scene 10 clip 2).** In the medium shot of Grace the shelves behind her were different from the wide shot and from clip 1 (no bottles, different panels), though the start frame was right.
- **Cause.** The only wall picture in the pack was the whole wall. When Seedance cut closer, it redrew the small part of the shelves behind her at the new size.
- **Rule.** The Seedance pack adds, for each person, what is behind them in a medium shot: the over-the-shoulder camera on them from the positions plan, narrowed to about 24°, cut from the approved 360 (`/api/background-slice`). The prompt says closer shots use exactly that background, "the same shelves, objects and their sizes, not redrawn".
- **How it reaches the generation.** Two more pictures and a line in every Seedance prompt.
- **Paul:** clip 2 kept; its shelves will be dealt with in the edit.

## D204: Someone who has stood up stays standing in later clips (7 Dec 2026)

- **Visible failure (Paul, scene 10 clip 6).** Grace stands up in clip 5, but clip 6 opened with her seated and she gave "Now get out… GO!" sitting down. Clips 7 and 8's approved start frames had her seated too.
- **Cause.** Three gaps. (1) The positions words ("Grace sits behind the desk") went into every clip's start frame and Seedance prompt unchanged, whatever had happened since. (2) Postures started from the setting's one pose for everyone ("standing and sitting around the desk" made Chase seated too), and once someone was back to standing nothing was recorded, so the seated start was used again. (3) "As her voice rises" was read as Grace getting up.
- **Rule.** Each person's starting posture comes from the positions words, sentence by sentence. A person who started seated and has got up is recorded as still standing in every later panel. Each clip's start frame (and end frame) and Seedance prompt add a "By now: Grace is standing, still on her feet from earlier: she has not sat back down. This comes after the positions above and overrides them." line when their posture differs from the positions words. A start frame uses the posture before its first panel's change, so the clip where she stands still opens with her seated. "Rises" after "her voice" (or any "the/his/her + noun") is not getting up. The height words say "when seated".
- **How it reaches the generation.** A line in the start-frame request and in the Seedance prompt; the posture line in panel pictures.
- **Test.** `tests/postureCarried.d204.test.ts`.

## D205: A silent reaction after a line stays on the speaker (8 Dec 2026)

- **Visible failure (Paul, scene 10).** Each time a clip cut away from Grace's line to Chase reacting in silence, Seedance acted it big: a palm held up (clip 3), a falter and shrug (clip 2), a forced smirk (clip 4). Paul cut all three: "the shots with Chase shrugging and smirking don't work at all".
- **Rule.** In the Seedance prompt, a moment with no words that follows someone else's line, and that isn't someone moving (walking in or out, sitting down, standing up, picking something up), is shot on the speaker: "(on Grace): … The camera stays on Grace; Chase's reaction is seen only past Grace's shoulder, small and still, just in the face: no shrug, smirk, hand gesture, nod or head shake."
- **How it reaches the generation.** The moment's camera and a line in the Seedance prompt.
- **Test.** `tests/seedanceReaction.d205.test.ts`.

## D206: A change to a venue or character in words reaches the redrawn pictures (8 Dec 2026)

- **Visible failure (Paul, Chase's flat).** Asked to add sofas, a coffee table, a brick wall and a dining table, "Recreate with GPT" rewrote the description but redrew the four views almost unchanged: still an empty room.
- **Cause.** The picture step got the old views plus the rewritten description only. GPT's rewrite kept the old materials alongside the new ones, and the image model followed the attached pictures.
- **Rule.** When redrawing from the current pictures, the picture request starts with the change itself: "The first 4 input images are how this place looks now. Redraw it with this change made, clearly visible in every view where it applies: …; add, remove or move whatever the change names, even if the current pictures don't have it." For a character: keep the same person and face, change only what was named.
- **How it reaches the generation.** A line at the top of the venue or character board request.
- **Test.** `tests/changeOnBoard.d206.test.ts`.

## D207: A venue's four views agree on where things stand (8 Dec 2026)

- **Visible failure (Paul, Chase's flat).** The window view had the sofa facing the TV wall, but the TV wall view showed bare floor in front of it: "no sign of the elements".
- **Rule.** The venue board request says the panels agree: anything standing in the room in one panel is in every other panel that looks towards it, in the same place, seen from that side; something facing a wall is seen from behind in the panel looking at that wall. This matters whenever a room keeps furniture in its views (a change that adds it, or a regular set like Chase's flat).
- **How it reaches the generation.** A line in the venue board request, so the 360 every shot is cut from is consistent.
- **Test.** In `tests/changeOnBoard.d206.test.ts`.

## D208: A prop goes where the positions words put it (8 Dec 2026)

- **Visible failure (Paul's scene 11, Chase's flat).** The words "the desk stands right against the lamp and tall bookcase wall" left the desk in the middle of the room, with Chase standing on it. Only "Move the desk to stand flat against…" moved it.
- **Cause.** The placer's rule "move only what the words need" read as "leave the props alone".
- **Rule.** The place-from-words request now says: when the words say where a prop stands (against a wall, by a window, in a corner), move it there, flat against that wall where they say so, with what stands on it on top.
- **How it reaches the generation.** The floor plan every start frame and 360 slice is cut from.
- **Test.** In `tests/placeFromWords.d166.test.ts`.
