---
name: cutscene
description: Author, stage, preview, and test in-engine cutscenes paired with diegetic world actions in Second Rush (`game/`), replacing `#panel` decision boxes while keeping `text-game/` as plot canon.
---

# Cutscene & Diegetic Action Authoring

Use this skill when designing or implementing a staged in-engine cutscene and its paired diegetic world action(s) in
`game/`. Read [`docs/design/diegetic-actions-and-cutscenes.md`](../../../docs/design/diegetic-actions-and-cutscenes.md)
and [`docs/story-api.md`](../../../docs/story-api.md) first.

## 1. Story & Canon Checklist (before writing code)

Verify every item against `design.md` and `text-game/src/`:

- **Canon source:** Read the target scene in `text-game/src/scenes/` and its entry in `design.md`. Never invent new
  plot facts, new `State` fields, or dialogue that contradicts `design.md`.
- **The oil rule:** Never mention an oil rush or connect the land scheme to oil in any caption, prop label, or cue
  before Act 4.
- **Respect:** Eli and Lucy are Lower Tanana, from a Minto family with a fish camp on the lower Chatanika. Stage them
  with their own agency and aims, never as props waiting on Wade.
- **Story API parity (`docs/story-api.md`):**
  - Every player action fires an existing `note` from `menu(state).options` via `sendNote`. Never invent notes or bypass
    `text-game/`.
  - **Rule 3 (deliberate moral choices):** Decisions 1–7 and other major moral turns must be untimed and deliberate.
    Never bind a moral choice to an accidental walk-over trigger; require an explicit interact/hold or clear physical
    commitment (e.g., walking out a specific door or stepping up to a specific person).
  - **Rule 4 (busted is retry only):** Failure/busted states never send a story note.
- **Single source of truth:** Do not edit `text-game/src/` or `text-game/routes/` during a presentation conversion.
  `make check/routes` must stay clean.

## 2. Designing the Beat (Cutscene → Handoff → Diegetic Action)

Split each scene into:

1. **Setup cutscene (`CutsceneSpec`):** Delivers the dramatic framing, character blocking, and spoken lines in the
   non-modal bottom-third caption bar. Keep it brisk—only as long as the lines and blocking need.
2. **Clean handoff:** Returns camera and movement control to the player at `handoff.playerPos` and `handoff.playerFacing`
   with every actor settled on their final mark.
3. **Diegetic world action(s):** Map each `note` in `menu(state).options` to a legible physical action in the room:
   - *Spatial choice:* walk out the door vs. stay at the table; step to Eli vs. walk toward the patrol car.
   - *Object choice:* pick up the guitar case vs. leave it; take the medicine slip vs. wave it off.
   - *Posture/commitment choice:* stand up from the bar stool vs. stay seated; hold interact to commit.
   - *Single-note continuation:* either set `handoff.note` on the cutscene or bind the room's natural exit spot.

## 3. Authoring a `CutsceneSpec` (`game/src/cutscene.ts`)

Keep specs pure data and erasable TypeScript (no `enum`, no `namespace`, no parameter properties; `.ts` import
extensions).

### Camera framing & cinematography

- **Reuse `Shot` (`{ eye, at }`) and `FOV` (36 deg).** Avoid extreme FOV distortions unless a specific visual beat
  requires it.
- **180-degree rule:** Establish an invisible axis between the two primary speakers and keep all camera `eye` positions
  on the same side of that axis across consecutive cuts so screen direction and gaze direction never flip.
- **Eye-line height:** Match `camera.ts` / `cast.ts` eye heights (`owen`: 1.7 m, `wade`: 1.8 m, `lucy`: `lucy.ts`,
  seated actors ~1.25 m). Place `eye[1]` near speaker eye level for grounded over-the-shoulder and two-shots; reserve
  high angles for establishing shots only.
- **Clear sightlines:** Verify every `eye` sits inside interior room bounds (`ceilings.ts` / `camera.ts` `CEILING`,
  `MARGIN`) and never clips through walls, props, or another actor's torso.
- **Reduced motion:** Ensure every `ease: 'smooth' | 'inOut'` camera move still composes cleanly as a hard cut at its
  keyframe `at` timestamp when reduced motion is enabled.

### Actor marks & clips

- **Marks:** Place actors on walkable floor coordinates (`pos: Vec`, `facing: number`) outside solid prop boxes.
- **Clips (`game/src/cast.ts`):** Use only valid `ClipId` values (`idle`, `walk`, `jog`, `run`, `sneak`, `sit`,
  `sitDrink`, `drink`, `talk`, `wave`). Switch to `talk` only on the active speaker's line window; return to `idle` /
  `sit` when listening.
- **Head look-at:** Point `lookAt` at the active speaker or focal prop so listening characters feel present.
- **No teleport pops:** When an actor walks between marks (`move: 'walk'`), check that `distance / dt` stays near
  `WALK_SPEED` (1.4 m/s) or `INDOOR_PACE` (1.8 m/s).

### Subtitle pacing & cues

- **Line timing:** Size each `LineCue.duration` using `readTime(text)` (`game/src/talk.ts`) as a floor, with a small
  0.2–0.4 s breath between speakers. Break long paragraphs into short, readable beats (<= 120 chars per caption).
- **Cues:** Trigger `sfx`, `fade`, `prop`, and `light` cues at explicit `at` timestamps so `evaluateCutscene` remains
  deterministic and skip-safe.
- **Skip safety:** Skipping jumps `t` to `spec.duration`. Any prop or actor state that matters after the cutscene must
  be present in the final keyframe/cue state at `t = spec.duration`, not only in a transient mid-cutscene callback.

## 4. Visual Verification (Storyboard Contact Sheet)

Never merge a cutscene without visually checking its frames:

1. Preview interactively or at exact timestamps via `?test=1&cutscene=<id>&t=<sec>` (or `__prologue.cutscene(id, t)`).
2. Capture a storyboard contact sheet covering every camera keyframe, mid-move frame, and the final handoff frame.
3. Inspect the contact sheet for:
   - Framing and headroom (no clipped heads, no blocked faces).
   - 180-degree continuity and eye-line alignment across cuts.
   - Lighting readability across moral-weather bands (`clear`, `dusk`, `night`).
   - Bottom-third caption legibility (no overlap with interact prompts or HUD).

## 5. Deterministic Unit Tests

Every cutscene PR must add or update headless Node unit tests in `game/src/`:

1. **`evaluateCutscene` determinism:** Evaluating at `t = 0`, mid-shot, and `t = spec.duration` produces finite
   coordinates, valid `ClipId`s, and `done === true` at `t >= spec.duration`.
2. **Reduced-motion mode:** Evaluating with `reduced: true` snaps eased moves to cuts without NaN or out-of-bounds
   camera positions.
3. **Skip-to-handoff equivalence:** Skipping at any `t` lands the player at `handoff.playerPos` / `handoff.playerFacing`
   with the exact same end-of-cutscene actor marks and prop states as letting the cutscene play to `duration`.
4. **Handoff & story-note parity:** From the post-cutscene handoff state, every `note` in `menu(state).options` is
   reachable via its diegetic world action, lands on the exact same `State` as `text-game`, and keeps
   `notesRatchet.ts` passing.

## 6. Verification Commands

Run the cheap local checks before opening a PR:

- `make check/fast` (typecheck and unit tests for staged packages)
- Targeted test file: `cd game && node --test src/<your-test>.test.ts`
- `make check/routes` (confirm zero diff in `text-game/routes/`)
- `make check/markdown` (if docs changed)
