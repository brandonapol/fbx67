# Genie 4 interactive world prototyping protocol (Acts 1–4)

**Status: Protocol ready; interactive capture sessions pending.** Part of issue #462.

This document defines a runnable protocol for using Google DeepMind's **Genie 4** interactive world model to prototype
spatial feel, traversal pacing, camera sightlines, and moral-weather visibility across Acts 1–4 before committing
PlayCanvas level geometry and lighting passes. Style, camera, and lighting rules live in
[`docs/art/README.md`](../art/README.md#engine-look); downtown coordinates and flood depths live in
[`docs/town-map.md`](../town-map.md); plot canon lives in [`design.md`](../../design.md). Where this protocol and
those canon documents disagree, canon wins.

## 1. Purpose and scope

Genie 4 is used here strictly as a **spatial and visibility pre-visualization tool**—never to ship final game assets,
never to replace PlayCanvas procedural or CC0 geometry, and never to override [`docs/art/README.md`](../art/README.md).
Each interactive session answers concrete level-design questions that static concept stills cannot:

- Does a 1.7 m eye-height, 36° vertical FOV over-the-shoulder camera read water depth, wading routes, skiffs, and
  sandbag lines cleanly across Act 1's three flood fog bands?
- Do freeze-up snow banks, plug-in cords, and low-sun alpenglow vs. frost haze preserve street-level orientation on
  Second Avenue and Cushman in Act 2?
- Can the player read the distant smoke thread from both the northern ridge downhill and the creek drainage climb in
  Act 3, and does -40°F sodium ice fog (6–70 m) collapse sightlines to one block with ~4 m lamp halos in town and at
  St. Joseph's parking lot?
- Do shifting breakup ice pans, the 6 ft open lead, drift logs, and the cutbank read clearly during the Act 4 chase
  at 1.7 m eye height and 36° vertical FOV?

## 2. Seed provenance and content rules

Every Genie 4 session is strictly bound by these rules:

1. **Committed target frames only.** Image seeds MUST come exclusively from `docs/art/targets/*.webp` committed in
   this repository:
   - [`docs/art/targets/second-ave.webp`](../art/targets/second-ave.webp) (measured luma 1st/50th/99th: `32 / 88 / 205`,
     mean hue `22°`)
   - [`docs/art/targets/survey-camp.webp`](../art/targets/survey-camp.webp) (measured luma 1st/50th/99th: `33 / 78 / 196`,
     mean hue `32°`)
   - [`docs/art/targets/silver-pan.webp`](../art/targets/silver-pan.webp) (measured luma 1st/50th/99th: `28 / 68 / 193`,
     mean hue `27°`)
2. **Zero third-party imagery.** Do not upload stock photos, historical archive photos, screenshots from other games,
   or unreviewed web images as seeds or style references. All period and weather transformations are specified in text
   prompts on top of the three target frames above.
3. **No copied layouts or game references.** Describe spaces in plain physical terms (Fairbanks 1967 street widths,
   flood depths, spruce timber, river ice), never by naming other games.
4. **Canon rules apply to prompts.**
   - **No oil rush before Act 4:** Acts 1–3 prompts never depict oil rigs, pipeline equipment, or boomtown signage.
   - **Period and clothing:** Summer (Act 1) uses flannel, chambray, duck-canvas work jackets, and olive utility
     fatigues; Fall (Act 2) uses wool shirts, mackinaws, rubber-bottomed boots, knit caps; Deep Winter (Act 3) adds
     parkas with fur ruffs, N-3B parkas, and bunny boots (no parkas before freeze-up); Breakup (Act 4) uses rubber
     boots, mud to the shin, layers coming off, with Wade's upper arm in a sling.
   - **No real brands or logos:** Keep all storefronts and vehicles generic or fictional hand-painted signage.

## 3. Seed matrix (Acts 1–4)

Run each row as a dedicated Genie 4 interactive session (30–60 s of controlled movement and camera pans per run). Each
row pairs one committed target frame with a concrete weather band from
[`docs/art/README.md`](../art/README.md#moral-weather-act-1-on) and a traversal test script.

| ID | Act & space | Seed file | Weather band & lighting | Fog start–end | Traversal & sightline probe | Target ticket |
| --- | --- | --- | --- | --- | --- | --- |
| `A1-CLN` | Act 1: Flooded Second Ave & Cushman (`line`) | `docs/art/targets/second-ave.webp` | Clean: overcast August daylight, sun none | **10–120 m** | Start behind the sandbag line on Cushman south of Second (`z 64.8`, 0.59 m water). Wade north across Second (`0.72–0.86 m` toward Ptarmigan) and east toward Lacey (`0.63 m` coffee window). Confirm skiff silhouettes and upper-floor windows read at 60–100 m. | #113 |
| `A1-STR` | Act 1: Flooded Second Ave & Cushman (`line`) | `docs/art/targets/second-ave.webp` | Strained: overcast dusk, streetlights on, sun none | **8–80 m** | Repeat the sandbag-line-to-Third Avenue leg (`0.59 m` to `0.32 m` at Third). Verify streetlight reflections on brown floodwater do not blow out mid-tones and that the riverboat at Third reads within 50–70 m. | #113 |
| `A1-DNG` | Act 1: Flooded Second Ave & Cushman (`line`) | `docs/art/targets/second-ave.webp` | Danger: night in rain, streetlights on, sun none | **4–40 m** | Walk from the sandbag line north toward the deep-water boundary (Row A / First Ave, > 1.0 m moving current) and south toward Third. Confirm safe curb/sandbag edges remain readable at 10–30 m while > 40 m closes out cleanly without pure-black crush. | #113 |
| `A1-SKF` | Act 1: Flooded street skiff ride (`flood` / `cabin`) | `docs/art/targets/second-ave.webp` | Clean / Strained overcast flood water | **10–120 m** / **8–80 m** | Low seated/crouched skiff eye-line (~1.2 m above water surface) poling along Third (`0.32 m`) and north up Lacey toward the river (`1.06–1.40 m`). Check gunwale framing, floating debris/drift boards, and bridge crown clearance (`0.3 m` dry). | #113 |
| `A2-CLN` | Act 2: Freeze-up town (`downtown` + `freezeup.ts`) | `docs/art/targets/second-ave.webp` | Clean: alpenglow, sun **0 to +12°**, azimuth **160–230°**, sky `#7f8fb5` / `#f2b8a8` | **60–240 m** | Walk Second Ave and Cushman under October snow-on-lots / bare-roadways layer (`10 Oct`+): parked cars on headbolt plug-in cords, chimney smoke, bare birches, shelf ice at river (`25 Oct`). Verify low-sun shadows and warm/cool bounce without orange wash. | Town / Act 2 visual pass |
| `A2-STR` | Act 2: Freeze-up town (`downtown`) | `docs/art/targets/second-ave.webp` | Strained: blue hour, streetlights `#ffd9a0`, sun none, sky `#2f3d6b` / `#6d7fae` | **30–160 m** | Walk Second Ave past the hotel bar and land office at dusk. Verify sidewalk/curb contrast, warm window pools against `#4a5680` shade, and skyline-shell fade toward `#4f5f8a`. | Town / Act 2 visual pass |
| `A2-DNG` | Act 2: Freeze-up town (`downtown`) | `docs/art/targets/second-ave.webp` | Danger: night, sodium lamps `#ff9a3c` in frost haze, sun none | **15–100 m** | Walk Cushman toward Third under thinner fall frost haze (distinct from Act 3's -40°F ice fog). Confirm two-block landmark silhouettes remain faintly legible at 70–95 m while lamps show moderate haze bloom. | Town / Act 2 visual pass |
| `A3-RDG` | Act 3: Northern search — ridge route (`searchRidge`) | `docs/art/targets/survey-camp.webp` | Clean: winter alpenglow, sun **0 to +12°**, azimuth **160–220°** | **60–240 m** | Start on the upper open ridge above black spruce timber (1–2 km terrain scale). Ski fast downhill into the flats; pan horizon to test visibility of a thin vertical wood-smoke thread (`smoke` signal) vs. snow clearing (`stampX`) against `#f2b8a8` horizon and 5 km skyline shell. | #188 |
| `A3-CRK` | Act 3: Northern search — creek climb (`searchRidge`) | `docs/art/targets/survey-camp.webp` | Strained: blue hour twilight (late search / `saveFire`), sun none | **30–160 m** | Climb narrow frozen creek drainage flanked by black spruce and snow banks. Test sightline occlusion along winding banks, breath-plume clutter near the 36° lens, and late close-range recognition of wreck/fire glow through timber. | #188 |
| `A3-FOG` | Act 3: Downtown & St. Joseph's parking lot at -40°F (`hospitalLot`) | `docs/art/targets/second-ave.webp` | Danger: sodium lamps `#ff9a3c` in -40°F ice fog, sky `#1a1a20` / `#3a3026`, fog `#6b5a44`, sun none | **6–70 m** | Traverse snow-packed parking lot with parked cars on plug-in cords and heavy exhaust/ice-fog plumes. Verify sightlines collapse cleanly at one block (nothing past 70 m), each sodium lamp reads as a **~4 m halo**, and shadow floor stays ≥ 16 luma. | #222 |
| `A3-INT` | Act 3: St. Joseph's interior threshold (`hospital` / `silver-pan` control) | `docs/art/targets/silver-pan.webp` | Practical interior (`2700 K` `#ffb877`) + window key | **2–60 m** (indoor) | Cross exterior doorway into interior corridor/ward to test the **2.6 m → 1.8 m** boom pull-in (0.4 s blend) and confirm indoor haze veils far walls ~10–20% (never heavy smoke). | #222 |
| `A4-CLN` | Act 4: Breakup ice-jam chase (`iceJam`) | `docs/art/targets/survey-camp.webp` | Clean: clear spring breakup sun **15 to 40°**, azimuth **150–250°** | **80–240 m** | Sprint/step across heaved white ice slabs vs. grey candled rotten ice toward a **6 ft (1.8 m) open water lead**, then test the alternate drift-log crossing and frozen cutbank approach. Confirm color/texture separation between safe white slabs and rotten grey ice at 1.7 m eye height. | #5 / Act 4 (`act4-engine-plan.md`) |
| `A4-STR` | Act 4: Breakup ice-jam chase (`iceJam`) | `docs/art/targets/survey-camp.webp` | Strained / Danger: breakup dawn blue hour (`30–160 m`) and river mist (`10–80 m`), sodium/practical flares | **30–160 m** / **10–80 m** | Repeat the 50-yard chase across the jam under low-contrast river mist. Verify open-lead dark water contrast, Major's parka silhouette at 45 m, and burning fuse readability at arm's reach while Wade's arm is in a sling. | #5 / Act 4 (`act4-engine-plan.md`) |

### Prompt construction template

Every Genie 4 session uses a structured text prompt paired with its single seed from `docs/art/targets/*.webp`:

```text
Seed: <docs/art/targets/*.webp>
Setting: <Fairbanks 1967 location, geometry, surface state from town-map.md or design.md>
Season & Weather: <exact band row from docs/art/README.md: key light, sun elevation/azimuth or none, fog start-end m>
Camera: Third-person over-the-shoulder, 1.7 m eye height, level horizon, 36° vertical FOV (38 mm lens),
        0.5 m right offset, 2.6 m outdoor boom (or 1.8 m indoor boom). No overhead or wide security-camera angle.
Palette & Look: Grounded painterly realism, desaturated khaki/olive/denim/brown duck, warm practicals/sunlight only,
                neutral-to-cool shade, lifted shadow floor (no crushed black), no real brand names or modern signs.
Motion & Affordances: <specific traversal action: wading thigh-deep water, poling skiff, downhill ski, stepping across ice slabs>
```

## 4. Camera, framing, and look evaluation checklist

Every captured Genie 4 clip (and 1920×1080 representative keyframe still, UI-free) is scored against the quantitative
rules in [`docs/art/README.md`](../art/README.md#engine-look). Record Pass / Fail / Note for each item in the
session log (Section 6).

| # | Metric | Spec (`docs/art/README.md`) | Pass / calibration check |
| --- | --- | --- | --- |
| 1 | **Eye height & horizon** | Pivot at **1.7 m ± 0.2 m**; camera level (pitch `0°`) at rest | Horizon sits within **±5% of frame height** of vertical center; camera never looks down at the player at rest. |
| 2 | **Lateral offset** | **0.5 m** to player's right | Player figure sits on the **left third line** of a 16:9 frame, leaving the right two-thirds open for sightlines. |
| 3 | **Vertical FOV** | **36°** vertical (`33–38°` tolerance; 35–40 mm full-frame eq.) | No wide-angle edge stretch (reject ≥ 45° "security camera" distortion). |
| 4 | **Boom distance (outdoors)** | **2.6 m** outdoors (~1.69 m vertical span at player) | Standing figure crops around **mid-thigh** and fills **55–60%** of frame height. |
| 5 | **Boom distance (indoors)** | **1.8 m** indoors (~1.17 m vertical span at player); **0.4 s** door blend; **0.25 m** collision sphere; **0.05 m** near clip | Standing figure crops **waist-up** (~55–60% frame height); doorway crossings pull in smoothly with no wall or beam clipping. |
| 6 | **Orbit pitch clamp** | **-20° to +15°**, returns to `0°` on release | Steep slopes (ridge downhill, riverbank, ice-jam lead) remain readable within this clamp without needing an overhead view. |
| 7 | **Shadow floor (1st % luma)** | Rec.709 luma (`0.2126 R + 0.7152 G + 0.0722 B`) **≥ 16** at 1920×1080 without UI (targets measure `28–33`) | Measure keyframe still; reject any frame with crushed black shadows (`< 16`) even in Act 1 rain-night or Act 3 -40°F danger bands. |
| 8 | **Grade tolerances** | 1st / 50th / 99th percentile luma within **±10** and mean hue within **±8°** of the matching band/target | Check for accidental all-over orange cast; shade must stay neutral-to-cool (`#9aa5c4`, `#4a5680`, `#2a2622`). |
| 9 | **Fog & halo fidelity** | Linear fog (`FOG_LINEAR`) matching band start–end; **4 m** sodium halos at -40°F; indoor haze **10–20%** at ~11 m | Confirm distant landmarks vanish at the band's end distance (e.g., 70 m in `A3-FOG`, 40 m in `A1-DNG`) and skyline shell hides at danger. |
| 10 | **No-go list** | No roughness `< 0.3` (except water/ice/glass/brass), no HSV saturation `> 70%`, no unlit flat surfaces, no real brands/logos | Spot-check wet asphalt, snow glare, and shopfronts in each clip. |

## 5. PlayCanvas level handoff tables

Findings from each Genie 4 session translate directly into PlayCanvas level parameters for the downstream engine
tickets. Fill the **Prototype finding** column during the capture sessions before closing #462.

### 5.1 Ticket #113 — Act 1 flooded town (`line` / `flood`, sandbag line & riverboat)

Sources: `game/src/searchEli.ts`, `game/src/highwater.ts`, `game/src/lighting.ts`, `docs/town-map.md`.

| Parameter / question | Baseline canon value | Genie 4 sessions | PlayCanvas handoff target (`#113`) | Prototype finding |
| --- | --- | --- | --- | --- |
| Wading camera clearance & water plane | Eye 1.7 m above ground; water plane `y = 1.2` (`0.59 m` at sandbag line, `0.86 m` at Ptarmigan, `0.32 m` at Third) | `A1-CLN`, `A1-STR`, `A1-DNG` | Confirm whether 2.6 m boom clips floodwater surface at waist-deep (`1.0 m`) boundary or needs a water-surface clamp above `y = 1.2 + 0.15 m`. | _Pending session_ |
| Deep-current fail cue (Row A / First Ave) | Fail when wading past waist (`> 1.0 m` north of Second) | `A1-CLN`, `A1-DNG` | Define visual cues (foam streaks, tilted drums, darker current channel) that warn the player before the current takes Wade's feet at 4–40 m rain-night fog. | _Pending session_ |
| Sandbag line & trail stop readability | Sandbag wall `z 64.8` (`x -7..5`), gap `x 5..7`; stops at Ptarmigan `(6.2, 46.4)`, coffee window `(68, 62.2)`, porch `(6.3, 93.5)`, riverboat `(-1.6, 104)` | `A1-CLN`, `A1-STR`, `A1-DNG` | Verify each stop's silhouette (mattress, lowered coffee cup, porch slip, Eli's riverboat) reads along Cushman/Second without map markers across all three fog bands. | _Pending session_ |
| Flood fog ramp tuning | Linear fog: `10–120 m` (clean), `8–80 m` (strained), `4–40 m` (danger) | `A1-CLN`, `A1-STR`, `A1-DNG` | Log any fog-start adjustment needed so foreground wading ripples and curb edges stay sharp at 4–10 m while far blocks drop out on schedule. | _Pending session_ |
| Skiff ride framing | Flat-bottomed skiff poled on Third/Lacey; bridge crown `0.3 m` dry | `A1-SKF` | Confirm seated camera height and boom length in `cabinRide.ts` / `skiff.ts` so Eli's poling silhouette stays left-third without hiding floating debris ahead. | _Pending session_ |

### 5.2 Ticket #188 — Act 3 northern search terrain (`searchRidge`, ridge vs. creek & skyline)

Sources: `game/src/skiing.ts`, `game/src/skiView.ts`, `docs/acts/act3-missions.md` (section 3).

| Parameter / question | Baseline canon value | Genie 4 sessions | PlayCanvas handoff target (`#188`) | Prototype finding |
| --- | --- | --- | --- | --- |
| Terrain scale & skyline shell | 1–2 km playable terrain; 5 km skyline shell on background camera (`near 50 m`, `far 6000 m`) | `A3-RDG`, `A3-CRK` | Confirm ridge crest elevation and horizon placement within ±5% center so the 5 km shell reads as continuous Interior Alaska hills without z-fighting or hard seam at the playable edge. | _Pending session_ |
| Ridge downhill vs. flats pitch | Orbit pitch clamp `-20°` to `+15°`; downhill gravity run transitioning to flats | `A3-RDG` | Validate maximum playable slope angle where 1.7 m eye height and `-20°` pitch still show 25–40 m of runout ahead for snowplow/obstacle reading. | _Pending session_ |
| Creek drainage enclosure | Narrow frozen creek climb flanked by black spruce and snow banks | `A3-CRK` | Determine minimum corridor width and spruce-limb clearance so the 2.6 m boom and `0.25 m` collision sphere do not repeatedly snap in while herringbone climbing. | _Pending session_ |
| Smoke-thread visibility (`nightSignal`) | `smoke` visible from start; `stampX` via spotter plane; `saveFire` late/close only | `A3-RDG`, `A3-CRK` | Record smoke plume height, width, and contrast against `#f2b8a8` alpenglow (clean `60–240 m`) vs. `#4f5f8a` blue hour (strained `30–160 m`) so the smoke reads as a thin thread, not a bonfire. | _Pending session_ |
| Breath plume & cold-tell clearance | Breath fog and frost edge (`survivalPlay.ts`, #185) | `A3-RDG`, `A3-CRK` | Verify breath particles at 36° FOV do not obscure the center sightline during fast ridge skiing or creek climbing. | _Pending session_ |

### 5.3 Ticket #222 — Act 3 St. Joseph's in winter (`hospital` & `hospitalLot` at -40°F)

Sources: `game/src/lighting.ts`, `docs/art/README.md` (Act 3 danger row).

| Parameter / question | Baseline canon value | Genie 4 sessions | PlayCanvas handoff target (`#222`) | Prototype finding |
| --- | --- | --- | --- | --- |
| -40°F ice-fog sightline collapse | Linear fog **6–70 m**, color `#6b5a44`, sky `#1a1a20` / `#3a3026`; skyline shell hidden | `A3-FOG` | Confirm parking-lot layout (building facade, entrance canopy, parked cars, perimeter fence) keeps the player oriented when visibility ends at 70 m. | _Pending session_ |
| Sodium lamp halos & practical spacing | Sodium lamps `#ff9a3c`, **~4 m** halo diameter | `A3-FOG` | Set light-pole spacing (target ~25–30 m) so the next lamp's 4 m halo is always faintly visible from the previous pole without washing out the `#2a2622` shade. | _Pending session_ |
| Shadow floor at -40°F | 1st-percentile Rec.709 luma **≥ 16** (no crushed black) | `A3-FOG` | Record minimum snow-bounce ambient fill and plug-in cord / bumper specular cues so parked cars and cords read cleanly in shadow. | _Pending session_ |
| Exterior-to-interior threshold | Outdoor boom **2.6 m** → indoor **1.8 m** over **0.4 s**; indoor fog **2–60 m** (10–20% veil at 11 m) | `A3-INT` | Verify hospital vestibule doorway width and 2700 K (`#ffb877`) interior fill balance against the exterior sodium fog so entering feels warm without overexposing. | _Pending session_ |

### 5.4 Act 4 breakup ice-jam chase handoff (`#5` / `docs/design/act4-engine-plan.md`)

| Parameter / question | Baseline canon value | Genie 4 sessions | PlayCanvas handoff target (Act 4 ice jam) | Prototype finding |
| --- | --- | --- | --- | --- |
| Safe vs. rotten ice readability | White/heaved = holding; grey/candled = rotten (retry) | `A4-CLN`, `A4-STR` | Establish albedo/roughness contrast between white anchored slabs and grey candled ice at 1.7 m eye height under both clear spring sun (`15–40°`) and river mist (`10–80 m`). | _Pending session_ |
| Open lead & drift-log crossing | 50-yard chase, **6 ft (1.8 m)** open water lead vs. drift-log detour | `A4-CLN`, `A4-STR` | Verify whether a 1.8 m dark-water lead reads clearly at 36° FOV and 2.6 m boom from 10–15 m back without pitching the camera past `-20°`. | _Pending session_ |
| Cutbank struggle & fuse readability | Arm in sling (`oneHanded`); burning fuse (~40 s/ft, 2 ft left) | `A4-CLN`, `A4-STR` | Confirm camera pull-in distance for the satchel/fuse interaction so the burning spark and cut point stay legible in one-handed framing. | _Pending session_ |

## 6. Running a session and logging outputs

1. **Pre-flight.** Confirm the seed file hash matches `docs/art/targets/*.webp` on `main`. Do not load external images.
2. **Execute.** Run the session ID from Section 3 in Genie 4 using the Section 3 prompt template. Perform the scripted
   traversal maneuvers (walk/wade/ski/pan) for 30–60 s while holding level pitch (`0°`) at rest and testing `-20°/+15°`
   pitch limits on slopes.
3. **Capture.** Export:
   - One short interactive clip (`MP4` or `WebM`, 15–30 s) per session ID, archived with the PR or linked in issue #462
     (keep large binary captures out of git unless sized under the repo budget; commit lightweight annotated keyframes
     or log tables in `docs/design/`).
   - One UI-free 1920×1080 representative keyframe still per session ID to measure Rec.709 1st/50th/99th percentile
     luma and mean hue against Section 4.
4. **Log.** Fill the **Prototype finding** cells in Section 5 and append a dated row to the session log below. Issue
   #462 is ready to close once all core Act 1 (`A1-CLN`, `A1-STR`, `A1-DNG`, `A1-SKF`), Act 3 (`A3-RDG`, `A3-CRK`,
   `A3-FOG`), and Act 4 (`A4-CLN`, `A4-STR`) sessions are logged with verified Section 4 scores and handoff notes.

### Session capture log

| Session ID | Date | Seed file | Camera & FOV pass | 1st / 50th / 99th luma | Fog range check | Key takeaway for PlayCanvas |
| --- | --- | --- | --- | --- | --- | --- |
| `A1-CLN` | _TBD_ | `second-ave.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A1-STR` | _TBD_ | `second-ave.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A1-DNG` | _TBD_ | `second-ave.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A1-SKF` | _TBD_ | `second-ave.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A2-CLN` | _TBD_ | `second-ave.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A2-STR` | _TBD_ | `second-ave.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A2-DNG` | _TBD_ | `second-ave.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A3-RDG` | _TBD_ | `survey-camp.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A3-CRK` | _TBD_ | `survey-camp.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A3-FOG` | _TBD_ | `second-ave.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A3-INT` | _TBD_ | `silver-pan.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A4-CLN` | _TBD_ | `survey-camp.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
| `A4-STR` | _TBD_ | `survey-camp.webp` | _pending_ | _pending_ | _pending_ | _pending_ |
