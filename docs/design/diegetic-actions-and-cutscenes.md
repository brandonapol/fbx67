# Diegetic Actions and Staged Cutscenes

**Status: Adopted direction (design proposal for phased implementation).** This document specifies how the 3D engine
build (`game/`) transitions away from `#panel` word-choice decision boxes to staged in-engine cutscenes paired with
diegetic world actions.

Canon this document does not reopen: `text-game/` remains the single source of truth for plot, state, and ending gates
(`design.md`); the engine communicates with the story only through typed `note`s and read-only queries
([`docs/story-api.md`](../story-api.md)); the oil rule holds before Act 4; Eli and Lucy are written with their own
aims, never as props; getting busted is a retry the story never hears about (Rule 4).

## 1. Vision and Rule

**No `#panel` word-choice decision boxes in the 3D engine build.**

Today, `game/src/prologue.ts` renders most story beats and decisions through `storyPanel` / `menuPanel` into the
modal `#panel` overlay (`game/src/main.ts`), pausing the 3D scene and asking the player to click a numbered button.
That was the right scaffold to prove route parity across all four acts, and `notesRatchet.ts` now guarantees every
reachable story note can be sent.

The target presentation splits every story beat into two halves:

1. **Staged in-engine cutscene (setup).** The camera takes over briefly on scripted shots, actors hit blocking marks
   and play `cast.ts` clips, props and lighting cues fire, and spoken lines run in a non-modal bottom-third subtitle
   bar. The scene establishes the stakes visually and aurally without freezing behind a text box.
2. **Diegetic world action (choice).** The cutscene hands control cleanly back to the player in the live 3D space.
   The player's physical action—walking out a door vs. sitting down, picking up or pocketing an object vs. leaving it,
   approaching one character over another, stepping forward vs. hanging back—fires the exact existing `note:<id>` into
   `text-game` via `sendNote`.

### What stays outside cutscenes

- **Physical close-ups and diegetic artifacts** that are objects in Wade's or Lucy's hands—letters home (`letters.ts`,
  `letterView.ts`), Owen's survey maps (`room.ts`), the Major's combination dial (`majorsCabinet.ts`), the land-office
  sign-out book (`recordsSearch.ts`), and Lucy's folder (`folder.ts`)—remain tactile views rather than word-choice
  boxes, though their surrounding prose intros/outros move to cutscenes.
- **System overlays**—pause menu, settings (`settings.ts`), sound panel (`sound-panel.ts`), pocket map
  (`frontEndMapView.ts`), journal, and busted-retry prompts (Rule 4)—are UI tools, not story decision boxes.
- **Deliberate moral dilemmas (Rule 3).** Rule 3 says big moral moments are always deliberate choices, never accidents
  of clumsy stealth. Converting a moral dilemma to diegetic actions preserves deliberation: the room stays untimed,
  there is no accidental trigger on a stray step, and each physical action (e.g., walking to Barnette at the bars vs.
  pointing at Curly vs. stepping beside Eli; holding interact to commit) is clearly legible before it fires.

## 2. Cutscene Tech Stack

The cutscene layer is **pure data plus a deterministic evaluator**, with zero new runtime dependencies. It fits
PlayCanvas's engine-only setup and Node's erasable TypeScript syntax (no `enum`, no `namespace`, no parameter
properties; explicit `.ts` imports).

### Core module: `game/src/cutscene.ts`

A cutscene is a declarative `CutsceneSpec` evaluated purely from elapsed time `t` (in seconds):

```ts
export type Ease = 'cut' | 'linear' | 'smooth' | 'inOut'

export type CameraKey = Readonly<{
  at: number
  shot: Shot               // reuses render.ts Shot ({ eye, at })
  fov?: number             // defaults to camera.ts FOV (36)
  ease?: Ease              // 'cut' jumps; 'smooth'/'inOut' interpolates from previous key
}>

export type ActorMark = Readonly<{
  at: number
  actor: string            // castId, figure id, or 'player'
  pos: Vec
  facing: number
  y?: number
  clip?: ClipId            // cast.ts clipIds: idle, walk, jog, run, sneak, sit, sitDrink, drink, talk, wave
  activity?: Activity
  lookAt?: V3 | string     // world point or another actor id for head look-at
  move?: 'cut' | 'walk'    // interpolate pos/facing from previous mark when 'walk'
}>

export type LineCue = Readonly<{
  at: number
  duration: number         // derived via talk.ts readTime(text) by default
  speaker: string          // actor id or display name
  text: string             // sourced from text-game scene text or ambient lines, never invented canon
  voice?: string           // optional future voice/audio clip key
}>

export type WorldCue = Readonly<{
  at: number
  kind: 'sfx' | 'fade' | 'prop' | 'light'
  id: string
  value?: number | boolean | string
}>

export type CutsceneSpec = Readonly<{
  id: string
  space: SpaceId
  duration: number
  skippable: boolean
  camera: readonly CameraKey[]
  actors: readonly ActorMark[]
  lines: readonly LineCue[]
  cues: readonly WorldCue[]
  handoff: Readonly<{
    playerPos: Vec
    playerFacing: number
    note?: string          // optional single-note auto-advance for non-choice beats
  }>
}>
```

`evaluateCutscene(spec, t, opts)` returns an immutable `CutsceneFrame` (current camera `Shot` and `fov`, every actor's
resolved pose/clip/look-at, active subtitle line if any, active fade alpha, prop overrides, and `done: boolean`).
Because it is a pure function of `(spec, t)`:

- **Headless unit tests** in Node can step any cutscene at arbitrary timestamps without WebGL or a DOM.
- **Smoke captures (`__prologue.pace(0)`)** stay deterministic: `pace(0)` freezes `t` while still rendering the frame,
  and higher pace multipliers advance `t` cleanly through `stepAtPace` (`game/src/pace.ts`).
- **Reduced motion** (`frontEnd.ts` / `prefers-reduced-motion`) is a single flag on `opts`: when enabled, eased camera
  moves snap to hard cuts at each keyframe's `at` time.

### Tracks and engine integration

- **Camera track:** Reuses `Shot` (`game/src/render.ts`) and `V3` (`game/src/camera.ts`). While a cutscene is active,
  `view.pose(frame.shot)` overrides the follow rig, just as `KNOT_SHOT` and `LINE_MATCH_SHOT` already do.
- **Actor track:** Drives `cast.ts` rigs and `periodFigure.ts` figures using existing `ClipId` clips (`idle`, `walk`,
  `sit`, `sitDrink`, `drink`, `talk`, `wave`), plus head look-at toward a world `V3` or another actor's eye height.
- **Subtitle/caption bar:** Replaces modal `#panel` text during cutscenes with a non-modal bottom-third bar (extending
  `#subtitle` or adding `#caption` in `game/index.html` and `game/src/style.css`). Respects `data-text` size and high
  contrast preferences from `settings.ts`, uses `aria-live="polite"`, and never dims or blocks the 3D viewport.
- **Cue track:** Fires one-shot edge-triggered cues when `prevT < cue.at <= t` for `soundscape.ts` / `audio.ts` SFX,
  fade-to-black transitions, lighting/moral-weather beats, and prop visibility/placement toggles.

### Player handoff and skip

- **Clean handoff:** When `t >= spec.duration` (or the player skips), the engine applies `spec.handoff.playerPos` and
  `spec.handoff.playerFacing`, snaps every actor to its final mark at `t = spec.duration`, calls `camera.ts` `place` so
  the follow camera settles behind the player without a snap-spin, releases `view.pose(undefined)`, and clears the
  cutscene state. If `handoff.note` is set (for single-option continuation beats), it fires `sendNote` immediately.
- **Skip support:** Holding interact (or pressing Escape/Space) during a skippable cutscene jumps directly to
  `t = spec.duration`, runs any state-affecting end cues (prop toggles, final actor marks), skips transient SFX, and
  executes the exact same handoff path.

### Preview and QA tooling

- **URL preview hook:** `?cutscene=<id>&t=<sec>` in `game/src/main.ts` (and `__prologue.cutscene(id, t)` in
  `game/src/probe.ts` when `?test=1`) loads the cutscene's space, pauses progression (`pace(0)`), and renders the exact
  frame at `t` seconds. Omitting `t` plays the cutscene live from `0`.
- **Storyboard contact-sheet capture:** A headless Playwright script in `game/smoke/` (invoked via a Makefile target
  such as `make capture/cutscene ID=<id>`) steps through every camera keyframe and midpoint of a `CutsceneSpec`,
  captures frames via `?test=1&cutscene=<id>&t=<sec>`, and stitches them into a labeled contact sheet PNG. Reviewers
  and agents inspect the contact sheet to verify framing, 180-degree continuity, eye-line height, occlusion, and
  subtitle legibility before merging.

## 3. Act-by-Act Conversion Inventory

Every remaining `#panel` story/decision box in `game/src/` (audited at `main` `5c8f1de0`) is listed below, grouped by
act. Single-button prose panels (`continue`, `goodnight`, `walkOn`, etc.) become short cutscenes whose handoff sends
the note or opens the room's exit; multi-option decision panels become a setup cutscene followed by diegetic world
actions.

### Prologue (`Owen`)

| Scene(s) | Current space & file | Notes | Proposed cutscene + diegetic world action(s) |
| --- | --- | --- | --- |
| `p_bar` | `bar` (`prologue.ts`, `silverPan.ts`, `barTalk.ts`) | `texas`, `munitions`, `round` | Opening shot establishes Owen entering the Silver Pan and Curly waving him to the table. Diegetic choices: sit across from Wade to ask about Texas (tap on Wade's Texas cap/guitar), ask about munitions (inspect his Eielson patch/field manual on the table), or walk to Hank at the bar and buy a round (`talk.ts` Buy spot already exists). |
| `p_talk_texas`, `p_talk_munitions`, `p_talk_round` | `bar` (`prologue.ts`) | `goodnight` | Short table-talk cutscene delivering the exchange and Curly's mention of the lawyer; handoff leaves Owen free to linger in the bar or walk out the front door (`door` spot already sends `goodnight`). |
| `p_letter` | `room` (`prologue.ts`, `room.ts`, `letters.ts`) | `sleep` | Keep the tactile desk letter view; replace any closing `#panel` with a brief shot of Owen sealing the envelope before handing control back to walk to the bed (`bed` spot already sends `sleep`). |
| `p_dock` | `downtown` (`floatDock.ts`, `flight.ts`) | `fly`, `keep` | Post box on Cushman already toggles `owenLetter` diegetically. Replace the dock `#panel` with a short dockside greeting from Curly on the float; climbing onto the float/boarding the plane directly sends `fly` or `keep` based on whether the letter was mailed, transitioning straight into `flight.ts`. |
| `p_camp` | `camp` (`camp.ts`, `prologue.ts`) | `stove`, `cache`, `marker` | Arrival cutscene off the floatplane onto the gravel bar. Hiding spots (`stove`, `cache`, `marker`) are already hold-actions in `camp.ts`; replace any leftover intro/confirmation `#panel` with a brief hide animation and boarding the plane. |
| `p_end` | `flood` (`skiff.ts`, `prologue.ts`) | `continue` | Opening porch shot in the rain as the hooded man poles the skiff to the steps; stepping down into the skiff boards directly into `skiff.ts` without a `#panel` gate. |

### Act 1: Flood (`Wade`)

| Scene(s) | Current space & file | Notes | Proposed cutscene + diegetic world action(s) |
| --- | --- | --- | --- |
| `a1_flood` | `line` (`searchEli.ts`, `prologue.ts`) | `findEli`, `stayOnLine` | Opening cutscene on the sandbag line: the sergeant barking orders and the woman from Minto pleading at Wade's shoulder. Diegetic choices: walk off the line past the barricades toward Second (`findEli`) or pick up the next sandbag and keep passing on the line (`stayOnLine`). |
| `a1_track`, `a1_track_2`, `a1_couple`, `a1_eli`, `a1_errand`, `a1_trail`, `a1_delivered`, `a1_line` | `line`, `helpTent` (`searchEli.ts`, `hospital.ts`) | `lacey`, `drink`, `helpTent`, `sendSomebody`, `tellEli`, `envelope`, `waitBaby`, `wadeBack`, `passBags` | Each street stop plays a 2-shot cutscene with bottom-third subtitles instead of `#panel`. At `a1_couple`, the older couple holds out the medicine slip: take the slip and head up Cushman to the help tent (`helpTent`), or wave and head down Third toward Eli (`sendSomebody`). At `a1_errand`, taking the envelope from Joan at the supply table sends `envelope`. |
| `a1_body`, `a1_knot` | `cabin` (`cabinRide.ts`, `knot.ts`) | `pointOutKnot`, `cutKnot`, `liftBody` | Boat arrival transitions into a close-up cutscene on the yellow bowline (`KNOT_SHOT`). Diegetic choices: call Eli over / gesture to the knot (`pointOutKnot`) vs. draw Wade's pocketknife and cut both sides silently (`cutKnot`), then lift Owen into the skiff (`liftBody`). |
| `a1_ruling`, `a1_joan_ask`, `a1_joan_laugh` | `helpTent` (`hospital.ts`, `prologue.ts`) | `askJoan`, `makeLaugh`, `continue` | Cutscene of Barnette signing the accident ruling and leaving, plus the landlady's brief aside (`whichRoom` payoff). At Joan's cot, diegetic prompts on the tarp/clipboard (`askJoan`) vs. sharing a joke over the coffee pot (`makeLaugh`), then walking out the tent flap (`continue`). |
| `a1_lucy` | `office` (`landoffice.ts`, `prologue.ts`) | `offerPhotos`, `noIdea` | Cutscene of Lucy and Eli hauling wet allotment books up the stairs. Diegetic choices: step forward to Lucy at the ledger table and commit (`offerPhotos`) vs. hang back by the door/waterline (`noIdea`). |
| `a1_barfight`, `a1_tank_sat`, `a1_headlights`, `a1_whistle` | `pan` (`barfight.ts`, `prologue.ts`) | `shove`, `mooseRack`, `bottle`, `stayInSeat`, `clean`, `redHanded`, `stoodWithEli`, `leftEli` | Hank's tutorial speech plays as a seated cutscene over the bar, ending on the drunk's shove. Instead of `openingButtons` in `#panel`, Wade is live: stand up from the stool to enter the fight (choosing stove shove, moose rack on the wall, or bottle on the bar physically in `barfight.ts`) or stay seated on the stool (`stayInSeat`). Headlights and whistle resolve from physical position and held action (hands up vs. swinging; beside Eli vs. across the room). |
| `a1_tank`, `a1_ashby` | `jail` (`prologue.ts`) | `coverEli`, `blameEli`, `sideCurly`, `thankHim` | Decision 1: cutscene of Barnette pacing outside the bars demanding a name. Untimed diegetic room inside the cell: step to the front bars to take the rap (`coverEli`), gesture across the cell at Eli (`blameEli`), or nod toward Curly's bunk (`sideCurly`). Ashby's bail-out plays as a corridor cutscene ending at the desk (`thankHim`). |
| `a1_letter` | `eielson` (`letters.ts`, `prologue.ts`) | `honest`, `soft`, `lie` | Short barracks arrival shot onto Wade's desk; letter-writing continues on the tactile sheet (`letterView.ts`). |

### Act 2: Freeze-up (`Wade` and `Lucy`)

| Scene(s) | Current space & file | Notes | Proposed cutscene + diegetic world action(s) |
| --- | --- | --- | --- |
| `a2_major` | `eielson` (`eielson.ts`, `prologue.ts`) | `yesSir` | Office cutscene of Major Dekker casually quoting a line from Wade's letter to Mama; saluting/stepping out of the office sends `yesSir`. |
| `a2_photos`, `a2_photos_files`, `a2_photos_night` | `kitchen`, `eielson` (`kitchen.ts`, `photoLab.ts`) | `lunch`, `afterLockup`, `refuse`, `crossCheck`, `pullAll` | In `kitchen`, cutscene of Lucy laying out the need for aerial photos; taking her map grid commits to going, leaving out the door sends `refuse`. In `eielson`, the lab counter choices become physical world actions: wait on the bench for the clerk's lunch (`lunch`) vs. take the spare key from the pegboard after lockup (`afterLockup`). Inside the records room, inspect the map grid on the table first (`crossCheck`) vs. yank all three drawers directly (`pullAll`). |
| `a2_hotel`, `a2_hotel_set`, `a2_hotel_heard`, `a2_hotel_pieces` | `kitchen`, `hotelBar` (`kitchen.ts`, `hotelBar.ts`) | `guitar`, `skip`, `sitClose`, `sitFar`, `tellLucy` | In `kitchen`, pick up Wade's guitar case (`guitar`) vs. leave it and walk out (`skip`). `hotelBar.ts` already uses diegetic stools (`sitClose`, `sitFar`) and live strumming; replace the intro/outro `#panel` with a booth arrival cutscene (`gravelCash` payoff) and packing up the guitar at the door (`tellLucy`). |
| `a2_chiefs`, `a2_chiefs_spoke`, `a2_chiefs_after` | `hall` (`chiefsMeeting.ts`) | `listen`, `offerHelp`, `slipOut`, `continue` | `chiefsMeeting.ts` already uses diegetic spots (`BACK_SPOT` hold, `FLOOR_SPOT`, `DOOR_SPOT`, `OUT_SPOT`). Replace the entry `#panel` (`hallClose`) with a staged cutscene of Eli speaking at the front table with Ashby seated among the guests. |
| `a2_co_ask`, `a2_co_gossip`, `a2_co_heist`, `a2_co_found`, `a2_co_seen`, `a2_co_lucy` | `kitchen`, `cafe`, `eielson` (`kitchen.ts`, `dottiesCafe.ts`, `majorsCabinet.ts`) | `search`, `refuse`, `gossip`, `combo`, `forced`, `getOut`, `goNow`, `continue` | At Lucy's table: pick up the base pass/flashlight (`search`), leave it on the table (`refuse`), or walk down to the Northern Lights Café (`gossip`). At Dottie's counter, her read plays as a counter cutscene. In Dekker's office, `majorsCabinet.ts` already has the tactile dial (`combo`); picking up the screwdriver on the desk forces the lock (`forced`). At the hallway footsteps, step into the dark alcove (`getOut`) vs. bolt for the stair door (`goNow`). |
| `a2_curly`, `a2_steak` | `strip`, `steak` (`bushStrip.ts`) | `steak`, `excuse`, `continue` | Cutscene at the tarped wing showing Curly tying the backward bowline and flashing cash. Diegetic choices: walk to Curly's truck (`steak`) vs. head back toward the strip gate (`excuse`). The Silver Pan booth plays as a dinner cutscene (`hankRemembers` payoff). |
| `a2_minto` | `kitchen` (`kitchen.ts`, `prologue.ts`) | `leave` | Cutscene in Lucy's kitchen of Eli (or Lucy, by trust) recounting his trip to Minto and the elders' testimony; walking out the kitchen door sends `leave`. |
| `a2_records`, `a2_records_log` | `records` (`recordsSearch.ts`) | `streetlight`, `mapRoom`, `putBack` | `recordsSearch.ts` already plays as a live stealth search with the tactile sign-out book. Replace the opening desk `#panel` with a brief cutscene of Lucy unlocking the dark land office; carrying the ledger to the front counter (`streetlight`) vs. into the map room (`mapRoom`) is a physical move. Shelving the book and locking the front door sends `putBack`. |
| `a2_let_go` | `letGo` (`actTransitions.ts`) | `carryHome` | Cutscene of the supervisor's card on the blotter and Lucy's emptied desk; picking up the ribbon box and walking out the door sends `carryHome`. |
| `a2_jake`, `a2_confront`, `a2_confront_knot` | `strip`, `steak` (`bushStrip.ts`) | `warn`, `confront`, `ignore`, `letDrop`, `continue` | Decision 3: hangar cutscene of Jake passing on Curly's drunken getaway talk. Diegetic choices in the yard: head for the phone/Lucy's car (`warn`), walk straight toward town/the Silver Pan (`confront`), or walk back to the barracks shuttle (`ignore`). On `confront`, the booth showdown plays as a tense two-shot cutscene. |
| `a2_officer` | `street` (`officerStop.ts`) | `walkOn` | Street cutscene on Second Avenue of the officer reading Wade's heat back to him dryly; handoff resumes walking down the block (`walkOn`). |
| `a2_flight`, `a2_letter_work`, `a2_letter_friends` | `kitchen`, `eielson` (`kitchen.ts`, `letters.ts`) | `writeMama`, `honest`, `soft`, `lie` | Kitchen cutscene setting the December 12 flight date (`keyMissed` payoff if applicable); transition to the barracks desk for the tactile letter sheet (`letterView.ts`). |
| `a2_heat`, `a2_heat_gossip` | `highway`, `cafe` (`roadsideStop.ts`, `dottiesCafe.ts`) | `lieLow`, `keepDigging`, `gossip` | `roadsideStop.ts` already stages the highway drive and Barnette's pullover. Replace the steering-wheel `#panel` with a short roadside cutscene, then diegetic cab/street actions: pick up the guitar case on the passenger seat (`lieLow`), grab the notebook/map (`keepDigging`), or pull into the Northern Lights Café (`gossip`). |

### Act 3: Deep Winter (`Lucy` and `Wade`)

| Scene(s) | Current space & file | Notes | Proposed cutscene + diegetic world action(s) |
| --- | --- | --- | --- |
| `a3_camp`, `a3_wrong_spot`, `a3_found` | `owensCamp` (`owensCamp.ts`) | `stove`, `cache`, `marker`, `dig`, `home` | `owensCamp.ts` already uses live cold survival and hold-to-dig spots (`stove`, `cache`, `marker`). Replace the intro/wrong-spot/Jake `#panel` overlays with brief arrival, discovery, and boarding cutscenes. |
| `a3_crash`, `a3_survive_fire`, `a3_survive_jake` | `wreck` (`engineOut.ts`, `survivalPlay.ts`) | `fire`, `jake`, `smoke`, `stampX`, `saveFire` | `engineOut.ts` already plays the crash sequence. Replace the survival `#panel` (`withNight` / `comeTo`) with an in-world survival layout: Lucy physically walks to the kindling/fuel pile (`fire`) vs. Jake pinned in the cabin (`jake`), and later to the oil-soaked cowling (`smoke`), open snow slope (`stampX`), or firepit (`saveFire`). |
| `a3_search`, `a3_ski_down`, `a3_ski_up` | `search` (`skiing.ts`, `spotterPlane.ts`) | `downhill`, `climb`, `follow` | Opening ridge cutscene showing the smoke/plane/cold per `nightSignal`. Instead of `#panel` at the trailhead, Wade skis directly onto the ridge run (`downhill`) or turns up the creek drainage (`climb`); reaching the summit triggers `follow` seamlessly. |
| `a3_arm`, `a3_wreck` | `wreck` (`brokenArm.ts`, `wreck.ts`) | `yell`, `wakeJake`, `keepIt` | `brokenArm.ts` already stages the fall and splint; convert its end-of-fall `#panel` (`yell`) to a cutscene beat. After examining the three engine clues one-handed (`wreck.ts`, using short inspection shots + subtitles instead of `#panel`), Wade physically kneels by Jake and shakes his shoulder (`wakeJake`) vs. turns back to the fire/stretcher (`keepIt`). |
| `a3_home`, `a3_curly`, `a3_hangar` | `hospital`, `huntingCabin`, `curlysHangar` (`winterHospital.ts`, `huntingCabin.ts`, `curlysHangar.ts`) | `tellEli`, `police`, `continue`, `goInside` | Hospital ward cutscene with Eli: step to Eli's side (`tellEli`) vs. nod toward the hallway where Barnette passed (`police`). `huntingCabin.ts` keeps the combat scuffle on `confront` and plays arrest/discovery cutscenes on `warn`/`ignore`. `curlysHangar.ts` uses `LINE_MATCH_SHOT` as a cutscene of the officer laying Wade's cut line beside Curly's coil; stepping back through the hangar door sends `goInside`. |
| `a3_eli` | `hospitalLot` (`winterHospital.ts`) | `quiet`, `report`, `leverage` | Decision 4: parking-lot cutscene at forty below as Eli confesses the skiff and his trespass. Untimed diegetic room: drop the cigarette and stand beside Eli (`quiet`), walk toward the cruiser at the lot entrance (`report`), or hold eye contact and pocket the matchbook/key cue (`leverage`). |
| `a3_rash`, `a3_rash_gossip`, `a3_rash_safe`, `a3_rash_burn`, `a3_rash_gun`, `a3_rash_none` | `kitchen`, `cafe`, `igloo`, `rashBarracks`, `story` (`rashPlans.ts`, `rashNight.ts`) | `safe`, `burn`, `gunpoint`, `none`, `gossip`, `go`, `letHerIn` | At Lucy's table (or Dottie's counter), Wade physically picks a plan from props on the table/bench—blasting kit (`safe`), jerrycan/matches (`burn`), rifle rack (`gunpoint`), coat to head back to base (`none`), or café door (`gossip`). Convert `rashPlans.ts`'s live text panel for `burn`/`gunpoint` into physical 3D beats matching `rashNight.ts` (one-handed gear grind, unable to shoulder the rifle), ending with Lucy's headlight arrival cutscene. |
| `a3_confession_*`, `a3_walk`, `a3_turn` | `confession` spaces (`confession.ts`, `folder.ts`) | `stay`, `walk`, `turn`, `continue` | Decision 5: cutscene of Lucy intercepting Wade and handing over the Major's folder (`shortCount` payoff; trunk variant if `lucyLetGo`), keeping the tactile `folder.ts` close-up. Untimed diegetic room after closing the folder: step beside Lucy (`stay`), walk out toward the road/barracks (`walk`), or walk to the payphone/car toward the Troopers' post (`turn`). `a3_walk` and `a3_turn` play as short aftermath cutscenes. |
| `a3_joan` | `hospital` (`winterHospital.ts`, `letters.ts`) | `honest`, `soft`, `lie` | Cutscene of Joan pulling up a chair with pen and paper because of Wade's sling; continues on the tactile letter sheet (`letterView.ts`). |

### Act 4: Breakup (`Wade`)

| Scene(s) | Current space & file | Notes | Proposed cutscene + diegetic world action(s) |
| --- | --- | --- | --- |
| `a4_news`, `a4_curly`, `a4_jake` | `breakupTown` (`act4Town.ts`) | `continue` | Replace the radio, visiting-window, and Jake-on-crutches `#panel` boxes with staged street/window cutscenes (Prudhoe announcement on the storefront radio, Jake splicing the last reel with `jakeFrostbitten` visual detail, Curly behind the glass or at his grave). Handoff walks Wade to the next street beat. |
| `a4_offer`, `a4_wire` | `hotelLunch` (`act4Town.ts`) | `take`, `refuse`, `fake`, `continue` | Decision 6: dining-room cutscene of Ashby sliding the envelope across the linen tablecloth. Untimed diegetic choices at the booth: pick up the envelope (`take`), stand up and walk out the dining-room door (`refuse`), or leave the envelope on the cloth and ask for a day (`fake`, tapping Wade's cast/chair). `a4_wire` plays as a tense second-lunch cutscene + playable wire sequence (issue #5). |
| `a4_icejam`, `a4_chase*`, `a4_struggle*`, `a4_defuse*`, `a4_aftermath` | `iceJam` (`iceJam.ts`, `iceJamView.ts`) | `continue`, `jump`, `logs`, `shoulder`, `talk`, `cap`, `cut`, `freeze` | `iceJam.ts` already places distinct spots (`LEAD_SPOT`, `LOGS_SPOT`, `MAJOR_SPOT`, `CHARGES_SPOT`, `AFTERMATH_SPOT`). Replace every `#panel` with short kinetic cutscenes + direct physical actions: run onto the open lead (`jump`) vs. sprint along the drift logs (`logs`); charge with the good shoulder (`shoulder`) vs. call out about the Florida boat (`talk`); pull the brass cap (`cap`), draw the pocketknife (`cut`), or hesitate until Eli yells (`freeze`); escort Dekker off the ice (`continue`). |
| `a4_testify` | `courthouse` (`act4Town.ts`) | `testify`, `silent` | Decision 7: courthouse-steps cutscene with Barnette waiting by the granite columns and Eli/Lucy/Ashby staged per route state. Untimed diegetic choice: climb the courthouse steps through the double doors (`testify`) vs. turn down the sidewalk away from the building (`silent`). |
| `end` | `story` (`prologue.ts`) | — | Epilogue montage cutscene (or styled end sequence) driven by `ending(state)` and `text-game`'s epilogue prose, replacing the plain `#panel` end card. |

## 4. Phased Rollout Plan

Each phase ships as small, reviewable PRs against `main`, keeping `make check` and `notesRatchet.ts` green at every
step. Golden routes in `text-game/routes/` must not change in any phase.

### Phase 0: Runtime, caption bar, and preview tooling

- Implement `game/src/cutscene.ts` (`CutsceneSpec`, `evaluateCutscene`, pure easing, reduced-motion mode, skip/handoff).
- Add the non-modal bottom-third subtitle/caption bar in `game/index.html`, `game/src/style.css`, and `game/src/main.ts`.
- Wire cutscene playback into `game/src/prologue.ts` (`Game.cutscene`) and `game/src/render.ts` (camera `Shot` override,
  actor mark placement, head look-at, prop/fade cues).
- Add `?cutscene=<id>&t=<sec>` and `__prologue.cutscene(id, t)` in `main.ts` and `probe.ts`, plus the storyboard
  contact-sheet capture script and Makefile target.
- Add headless unit tests (`game/src/cutscene.test.ts`) covering interpolation, cue edge-triggering, reduced-motion
  cuts, skip-to-end equivalence, and handoff state.

### Phase 1: Prologue conversion

- Convert `bar`, `room`, `floatDock`, `camp`, and `flood` beats (`p_bar` through `p_end`).
- Proves the full pattern end-to-end on the shortest act, updates `game/smoke/prologue.test.ts`, and validates the
  storyboard QA workflow before scaling to Acts 1–4.

### Phase 2: Act 1 conversion

- Convert `line` (`searchEli.ts`), `cabin` (`knot.ts`), `helpTent` (`hospital.ts`), `office` (`landoffice.ts`), `pan`
  (`barfight.ts`), and `jail` (Decision 1).
- Replace `barfight.ts` `openingButtons` with live stool stand-up / stay-seated handling.

### Phase 3: Act 2 conversion

- Convert `eielson` (`a2_major`, `photoLab.ts`, `majorsCabinet.ts`), `kitchen`, `hotelBar`, `hall` (`chiefsMeeting.ts`
  entry panel), `strip`/`steak` (`bushStrip.ts`), `records` (`recordsSearch.ts` entry panel), `letGo`, `cafe`,
  `street` (`officerStop.ts`), and `highway` (`roadsideStop.ts`).

### Phase 4: Act 3 conversion

- Convert `owensCamp`, `wreck` (`engineOut.ts`, `survivalPlay.ts`, `brokenArm.ts`, `wreck.ts`), `search` (`skiing.ts`),
  `hospital`/`hospitalLot` (`winterHospital.ts`, Decision 4), `huntingCabin`, `curlysHangar`, `rashPlans`/`rashNight`,
  and `confession` spaces (Decision 5).

### Phase 5: Act 4 conversion and `#panel` retirement

- Convert `breakupTown`, `hotelLunch` (Decision 6 + wire), `iceJam`, `courthouse` (Decision 7), and `end`.
- Remove `storyPanel` / `menuPanel` word-choice paths from `game/src/prologue.ts` and `game/src/main.ts`, keeping only
  diegetic tactile views (letters, maps, folder, dial, sign-out book) and system overlays (pause, settings, retry).

## 5. Invariants and Verification

Every conversion PR must hold these lines:

1. **Plot canon stays in `text-game/`.** No PR in this rollout modifies `text-game/src/` or `text-game/routes/` unless
   an explicit story change is approved separately. `make check/routes` must report zero diff.
2. **Note parity stays monotonic.** `game/src/notesRatchet.ts` and per-mission parity tests must continue to prove
   that every reachable `note` in `text-game` can be fired by a physical action in the engine build.
3. **Rule 3 holds for every moral decision.** Decisions 1–7 remain deliberate and untimed; no player triggers a major
   moral turn by brushing a hitbox while moving the camera.
4. **Rule 4 holds for every retry.** Busted retries reset to the mission checkpoint and never emit a story note.
5. **Every cutscene has automated tests and a visual storyboard check.** Headless unit tests verify `evaluateCutscene`
   monotonicity, skip-to-handoff parity, and actor bounds; the storyboard contact sheet confirms framing, 180-degree
   continuity, eye-lines, and caption legibility in headless Chromium.
