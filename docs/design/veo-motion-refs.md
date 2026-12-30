# Veo motion and atmosphere reference protocol

**Status: Protocol ready for Google Veo runs.** Part of #464. Feeds engine shader, particle, lighting, and winter
survival presentation work in #138, #185, #222, and #471.

This document defines a concrete, runnable Google Veo image-to-video protocol seeded strictly from our target frames in
[`docs/art/targets/`](../art/targets/). Generated clips are **reference material only**—they guide PlayCanvas shader,
particle, fog, and post-processing tuning and are never shipped as game video textures or committed as raw MP4 files.

## 1. Canon and guardrails

Every clip inherits the engine look rules in [`docs/art/README.md`](../art/README.md#engine-look) and the lighting
tables in [`game/src/lighting.ts`](../../game/src/lighting.ts):

- **Seed frames only:** Seed exclusively from `docs/art/targets/silver-pan.webp`, `docs/art/targets/second-ave.webp`,
  and `docs/art/targets/survey-camp.webp`. Never seed from external photographs or screenshots of other games.
- **Camera lock:** Eye height **1.7 m**, level (**0° pitch**), **36° vertical FOV** (35–40 mm full-frame equivalent),
  **16:9** aspect ratio. Use a locked tripod or a steady slow drift (**≤ 0.15 m/s**). Reject cuts, zooms, crane moves,
  handheld shake, or overhead/isometric angles.
- **Duration and cadence:** **5–8 s** at **24 fps**, steady continuous atmospheric motion suitable for extracting loop
  velocities and opacity curves.
- **Palette and shadow floor:** Grounded painterly realism; muted desaturated tones (albedo saturation ≤ 70% HSV).
  Warmth comes only from direct sun or motivated practical lamps (`#ffb877` 2700 K indoors, `#ffd9a0` blue-hour
  streetlights, `#ff9a3c` sodium lamps); shade stays neutral to cool. Rec.709 1st-percentile luma must hold **≥ 16**
  (targets measure 28–33) with no crushed black shadows.
- **Zero brand names and period accuracy:** No real brand names, logos, or legible modern signage. Keep all vehicles,
  clothing, and fixtures plausible for Fairbanks in 1967–1968 (no modern LEDs, contemporary cars, or synthetic winter
  gear). Never introduce oil-rush imagery before Act 4.

## 2. Shot specifications

Each shot uses Veo image-to-video at 16:9, 24 fps, low-to-medium motion strength so the seed frame's composition and
grade remain anchored.

### Shot A: Silver Pan cigarette smoke shafts (`veo-silver-pan-smoke`)

- **Seed frame:** [`docs/art/targets/silver-pan.webp`](../art/targets/silver-pan.webp)
- **Act / season / band:** Prologue & Act 1 interior (`summer`, indoor practicals; `game/src/lighting.ts` `INDOOR`)
- **Duration & camera:** 8 s; locked 1.7 m camera (or ≤ 0.05 m/s slow drift right), 0° pitch, 36° vertical FOV
- **Atmosphere & motion target:** Stratified cigarette smoke drifting lazily across diagonal low midnight-sun shafts
  (north-northwest, +3° elevation) from the window and through warm 2700 K (`#ffb877`) hanging lamp cones; faint dust
  motes in the beams; far wall at ~11 m veiled 10–20% (`fogStart: 2`, `fogEnd: 60`, `#4a3a2e`); warm wood-floor bounce
  holding darks open (p1 luma ≥ 16, target 28).
- **Veo prompt:**
  > Grounded painterly realism, 1967 Fairbanks Alaska neighborhood tavern interior at 11 pm in July. Locked eye-level
  > camera at 1.7 m height, 36 degree vertical FOV, no zoom, no cuts. Warm low midnight sunlight enters at a shallow
  > angle through the front window while 2700 K warm tungsten bar lamps cast soft pools over the worn wooden bar and
  > floor. Thin ribbons of cigarette smoke drift slowly sideways and curl gently upward through the diagonal sun shafts
  > and lamp cones. Subtle dust motes float in the light. Patrons and bartender make minimal natural idle movements.
  > Muted desaturated khaki, brown wood, and olive tones; warm brown shadows never crushed to black. Zero real brand
  > names, no legible logos or modern signs.
- **Negative / reject cues:** Camera pan/zoom, thick fire-like smoke obscuring the far wall (> 25% veil), orange color
  cast across the whole frame, readable brand labels on bottles or neon signs, glossy plastic surfaces.

### Shot B1–B3: Act 1 flooded Second Avenue across moral-weather bands

All three clips seed from [`docs/art/targets/second-ave.webp`](../art/targets/second-ave.webp) with the paved street
transformed into muddy brown Chena River floodwater (`#5b4b37`) flowing west past burlap sandbag berms, concrete
sidewalks, and parked 1950s–60s vehicles.

- **Duration & camera (all three):** 6 s; locked 1.7 m camera, 0° pitch, 36° vertical FOV, no cuts or zooms.
- **Zero brand names:** Storefronts, false fronts, and trucks carry weathered paint and blank or illegible fictional
  signage only.

#### Shot B1: Flood — Clean (`veo-flood-second-ave-clean`)

- **Band:** `alpenglow` / `flood` (`sunUp: false`, overcast daylight, `fogStart: 10`, `fogEnd: 120`, `#e7c4c0`)
- **Veo prompt:**
  > Grounded painterly realism, August 1967 Fairbanks Alaska flood on Second Avenue under flat overcast daylight, no
  > direct sun. Locked eye-level camera at 1.7 m, 36 degree vertical FOV. Muddy brown floodwater flows steadily along the
  > street around stacked burlap sandbags and brick storefronts, forming slow current eddies and wakes behind the bags.
  > Steady light rain falls across the frame, raising overlapping concentric ripples across the murky surface. Distant
  > buildings soften into damp overcast haze past 100 meters. Muted weathered tones, open shadow detail, zero brand
  > names or modern vehicles.

#### Shot B2: Flood — Strained (`veo-flood-second-ave-strained`)

- **Band:** `blueHour` / `flood` (`sunUp: false`, overcast dusk with streetlights `#ffd9a0`, `fogStart: 8`, `fogEnd: 80`,
  `#4f5f8a`)
- **Veo prompt:**
  > Grounded painterly realism, August 1967 Fairbanks Alaska flood on Second Avenue at cold blue-hour dusk in steady
  > rain. Locked eye-level camera at 1.7 m, 36 degree vertical FOV. Cool blue-slate sky and mist veil the street past
  > 80 meters. Warm pale-amber streetlights illuminate rain streaks and cast elongated shimmering vertical reflections
  > across muddy brown floodwater moving steadily around burlap sandbags. Overlapping rain ripples distort the wet
  > reflections. Muted palette, cool neutral shadows never pure black, zero brand names or modern signs.

#### Shot B3: Flood — Danger (`veo-flood-second-ave-danger`)

- **Band:** `sodium` / `flood` (`sunUp: false`, night in heavy rain, streetlights `#ff9a3c`, `fogStart: 4`, `fogEnd: 40`,
  `#6b5a44`)
- **Veo prompt:**
  > Grounded painterly realism, August 1967 Fairbanks Alaska flood on Second Avenue at night in heavy rain. Locked
  > eye-level camera at 1.7 m, 36 degree vertical FOV. Dense rain and low mist collapse visibility to one city block
  > around 40 meters. Warm amber-orange streetlights cut short pools through the rain, reflecting in broken streaks on
  > dark muddy floodwater surging past burlap sandbags. Dense rain ripples churn the surface. Deep atmospheric darks
  > retain readable mid-dark detail with no crushed pure black shadows. Zero brand names, no modern LEDs or vehicles.

### Shot C: Act 3 deep winter at -40°F (`veo-winter-icefog-sodium`)

- **Seed frame:** [`docs/art/targets/second-ave.webp`](../art/targets/second-ave.webp)
- **Act / season / band:** Act 3 deep winter (`winter`, `sodium` danger band; `sunUp: false`, `fogStart: 6`,
  `fogEnd: 70`, `#6b5a44`, sky zenith `#1a1a20` / horizon `#3a3026`, `ICE_FOG_HALO = 4` m, `breath: true`,
  `snowLoad: true`)
- **Duration & camera:** 8 s; locked 1.7 m camera (or ≤ 0.1 m/s slow drift), 0° pitch, 36° vertical FOV
- **Atmosphere & motion target:** -40°F ice fog collapsing visibility to ~70 m (one block); each amber sodium
  streetlight (`#ff9a3c`) wrapped in a soft ~4 m diameter volumetric halo; slow-drifting suspended ice crystals
  (diamond dust) catching the sodium light; heavy white breath vapor billowing and hanging slowly from a figure in a
  period fur-ruffed parka; snow piled on roofs and lots while the plowed roadway stays packed/bare; parked 1950s–60s
  cars plugged into headbolt-heater cords; light spindrift along the curb.
- **Veo prompt:**
  > Grounded painterly realism, deep winter night at forty below zero in 1967 Fairbanks Alaska on Second Avenue. Locked
  > eye-level camera at 1.7 m, 36 degree vertical FOV, no zoom. Dense freezing ice fog limits visibility to one block at
  > 70 meters, hiding the distant skyline. Warm amber sodium streetlights each glow inside a soft 4-meter spherical
  > halo of suspended ice fog. Fine ice crystals drift slowly through the amber light cones. Heavy snow rests on roofs
  > and curbs while the street remains plowed; 1950s and 1960s cars sit parked with plug-in heater cords. A figure in a
  > weathered period parka exhales thick white breath vapor that rises and lingers slowly in the still freezing air.
  > Subtle dark detail remains visible in shadows, never pure black. Zero brand names or modern fixtures.
- **Negative / reject cues:** Blown-out neon bloom > 6 m, heavy falling blizzard snow (forty-below ice fog is still and
  suspended, not a storm), modern vehicles or LED streetlights, pure black shadow clipping.

### Shot D: Act 4 breakup ice-jam pans (`veo-breakup-icejam-cutbank`)

- **Seed frame:** [`docs/art/targets/survey-camp.webp`](../art/targets/survey-camp.webp)
- **Act / season / band:** Act 4 spring 1968 breakup (`breakup`, `alpenglow` clean band: sun +15° to +40°, azimuth
  150–250°, `fogStart: 80`, `fogEnd: 240`; optional night river-mist variant at `sodium` `fogStart: 10`, `fogEnd: 80`)
- **Duration & camera:** 7 s; locked 1.7 m camera along the riverbank, 0° pitch, 36° vertical FOV
- **Atmosphere & motion target:** Heavy fractured river-ice pans grinding, tilting, and shifting slowly against a muddy
  thawing silt cutbank; dark open-lead river water surging and eddying between pans; thin cold river mist lifting off
  the open channel; leafless willow/alder brush and dark white spruce on the bank under high spring sun.
- **Veo prompt:**
  > Grounded painterly realism, spring river breakup in May 1968 near Fairbanks Alaska. Locked eye-level camera at 1.7 m
  > on a muddy thawing silt cutbank, 36 degree vertical FOV, no zoom. High clear spring sun lights pale fractured slabs
  > of river ice jammed and grinding slowly against the eroding bank. Heavy ice pans heave, scrape, and shift incrementally
  > as dark cold open-lead water surges and eddies between the gaps. Thin wisps of cold river mist lift lazily off the
  > dark water. Leafless willow brush and dark white spruce line the far bank under clear distant spring haze. Muted
  > earthy tones, natural water reflections, open shadows with no pure black. Zero brand names or modern equipment.
- **Negative / reject cues:** Tropical or bright cyan glacier ice (Interior river ice is grey-white, candled, and
  silt-stained), fast Hollywood rapids or explosions, camera shake or aerial drone framing.

## 3. Runnable execution and validation workflow

1. **Seed prep:** Use `docs/art/targets/*.webp` directly (or convert losslessly to PNG with `ffmpeg -i <target>.webp
   <target>.png` if the Veo endpoint requires PNG; do not resize, crop, or re-grade).
2. **Generate:** Run each shot in Google Veo image-to-video with 16:9 output, 24 fps, 5–8 s duration, and the exact
   prompt above. Generate up to 2–3 takes per shot if a take violates camera lock or brand-name rules.
3. **Contact-sheet extraction & luma check:** Extract 6 evenly spaced frames per accepted clip for review and shadow-floor
   verification (without committing raw MP4s):

   ```bash
   # Extract 6 frames across a 6–8 s clip into a 3x2 contact sheet (keep outside git or under a scratch dir)
   ffmpeg -i <clip>.mp4 -vf "fps=1,scale=640:-1,tile=3x2" <clip>-sheet.png

   # Extract 3 full-res PNG frames (start, mid, end) to verify Rec.709 p1 luma >= 16 using lookOf() in game/smoke/look.ts
   ffmpeg -i <clip>.mp4 -vf "select='eq(n,24)+eq(n,72)+eq(n,120)'" -vsync 0 <clip>-frame-%02d.png
   ```

4. **Measure and log:** Inspect the extracted frames and clip playback to confirm motion rates (smoke drift, water
   scroll, rain fall speed, halo diameter, breath rise/fade, ice-pan heave), record final tuned numbers in the target
   engine PRs, and log every executed Veo run (clip id, seed frame, Veo model/version, prompt, job/run id, date) in
   [`docs/art/assets.md`](../art/assets.md).

## 4. PlayCanvas shader and particle tuning extraction table

Each Veo clip maps directly to PlayCanvas engine parameters in [`game/src/lighting.ts`](../../game/src/lighting.ts),
[`game/src/render.ts`](../../game/src/render.ts), [`game/src/survivalPlay.ts`](../../game/src/survivalPlay.ts), and
[`game/smoke/look.ts`](../../game/smoke/look.ts). Values in **Current / Baseline** reflect `main`; **Target tuning
range** gives the initial shader/particle bounds to calibrate against the Veo clips.

| Veo clip | Issues | `fogStart` / `fogEnd` & `fog` hex | Particle velocity & opacity | Halo diameter & lamp params | Water / ice surface motion | Shadow floor & grade guardrail |
| --- | --- | --- | --- | --- | --- | --- |
| `veo-silver-pan-smoke` | #471 | `2` / `60` m, `#4a3a2e` (`INDOOR` in `lighting.ts`; 10–20% veil at 11 m) | Smoke ribbon billboards: drift `0.08–0.18 m/s` horizontal, `+0.03–0.07 m/s` rise; opacity `0.06–0.14` (fade near camera `< 1.5 m`). Sun-shaft cards: additive/soft opacity `0.04–0.10`. | Practicals `#ffb877` (2700 K), `intensity: 2.2`, `range: 14 m`; soft lamp cone halo `0.8–1.2 m` diameter; `CameraFrame` bloom `0.015`. | N/A (indoor wood floor roughness `0.35–0.55` for warm bounce). | Rec.709 `p1 ≥ 16` (target `silverPan`: `p1=28, p50=68, p99=193, hue=27°` ±10 luma / ±8° hue); `grades.summer`. |
| `veo-flood-second-ave-clean` | #471 | `10` / `120` m, `#e7c4c0` (`bandBySeason.flood.alpenglow`) | Rain streaks (replace 220 box entities in `render.ts`, currently `-11 m/s`): velocity `9–12 m/s` downward, slight wind slant `0.5–1.0 m/s`; opacity `0.18–0.28`. | `sunUp: false`, no street lamp key (`streetKey.alpenglow = undefined`). | Flood plane `#5b4b37`: west current UV scroll `0.35–0.65 m/s` (matches `highwater.ts` west current); ripple normal ring rate `1.8–2.6 Hz`, roughness `0.12–0.22` (wet specular). | Rec.709 `p1 ≥ 16`; `grades.alpenglow`; skyline shell `useFog = false` (background pass `near=50 m, far=6000 m`). |
| `veo-flood-second-ave-strained` | #471 | `8` / `80` m, `#4f5f8a` (`bandBySeason.flood.blueHour`) | Rain streaks: velocity `10–13 m/s` downward, wind slant `0.8–1.5 m/s`; opacity `0.22–0.34` (brighter inside streetlight cones). | Streetlight `#ffd9a0`, `intensity: 1.8`, `range: 16 m`; damp rain-mist halo `1.5–2.2 m` diameter. | Flood plane `#5b4b37`: UV scroll `0.40–0.70 m/s`; ripple normal rate `2.2–3.0 Hz`; elongated wet specular reflection of `#ffd9a0` lamps, roughness `0.08–0.18`. | Rec.709 `p1 ≥ 16`; `grades.blueHour` (`saturation: 0.72, vignette: 0.35`); skyline shell runtime fog-tinted. |
| `veo-flood-second-ave-danger` | #471 | `4` / `40` m, `#6b5a44` (`bandBySeason.flood.sodium`) | Heavy rain streaks: velocity `11–14 m/s` downward, wind slant `1.2–2.0 m/s`; opacity `0.28–0.42`. | Streetlight `#ff9a3c`, `intensity: 2.6`, `range: 16 m`; wet-mist halo `2.0–2.8 m` diameter. | Flood plane `#5b4b37`: UV scroll `0.50–0.85 m/s`; dense ripple normal rate `2.8–3.8 Hz`; broken amber specular streaks, roughness `0.08–0.15`. | Rec.709 `p1 ≥ 16` (critical check at `grades.sodium` `brightness: 0.7`); skyline shell hidden (`farClip = max(200, fogEnd * 1.2)`). |
| `veo-winter-icefog-sodium` | #138, #185, #222, #471 | `6` / `70` m, `#6b5a44` (`bandBySeason.winter.sodium`; `blueHour` `30/160`, `alpenglow` `60/240`) | **Ice crystals (diamond dust):** drift `0.05–0.15 m/s`, fall `0.05–0.12 m/s`, opacity `0.08–0.18`. **Breath vapor (`breath: true`):** exit velocity `0.35–0.55 m/s` forward, buoyancy `+0.18–0.30 m/s` up, lifetime `1.8–2.8 s`, peak opacity `0.22–0.65` scaled by `Tells.breath` (`0.3` warm → `1.0` freezing in `survivalPlay.ts`). **Spindrift:** low ground sheets `< 0.4 m` height, `0.6–1.4 m/s`, opacity `0.10–0.20`. | Sodium lamp `#ff9a3c`, `intensity: 2.6`, `range: 16 m`; **halo diameter `4.0 m`** (`ICE_FOG_HALO = 4` in `lighting.ts`, soft radial falloff `opacity 0.28–0.42` at core to `0` at `r = 2.0 m`). | Snow-load shader (`snowLoad: true`): roof/lot snow mask `y-normal > 0.65`, roadways/walks kept bare (`docs/art/README.md` freeze-up rule); hospital parking lot plug-in cords (#222). | Rec.709 `p1 ≥ 16` (`grades.sodium`); skyline shell hidden at danger; `farClip` capped to fog margin; within #222 parking-lot perf budget. |
| `veo-breakup-icejam-cutbank` | #471 | `80` / `240` m, `#e7c4c0` (`bandBySeason.breakup.alpenglow`; danger river mist `10` / `80` m, `#6b5a44`) | **River mist:** low wisps `< 1.2 m` above open leads, rise `0.06–0.14 m/s`, lateral drift `0.15–0.30 m/s`, opacity `0.08–0.18`. | Clean sun elevation `15–40°`, azimuth `150–250°` (`BREAKUP_NOON` `25° / 185°`); danger sodium `#ff9a3c` halo `2.0–2.5 m` in river mist. | **Open-lead water:** UV scroll `0.60–1.10 m/s`, eddy swirl normal `0.3–0.6 Hz`, roughness `0.10–0.20`. **Ice-jam pans:** incremental surge `0.05–0.20 m/s`, pitch/roll heave `±1.5–3.5°` at `0.15–0.35 Hz`. | Rec.709 `p1 ≥ 16`; `grades.alpenglow` (or `sodium` at danger); skyline shell `useFog = false` in clean, hidden in danger. |

### Winter survival & accessibility mapping (#138, #185)

When translating `veo-winter-icefog-sodium` into PlayCanvas particles and screen effects for #138 and #185, every
motion parameter must obey `tells(body, wet, access)` in [`game/src/survivalPlay.ts`](../../game/src/survivalPlay.ts):

- **Breath vapor (`Tells.breath`, `Tells.puffs`):** Scale particle emission opacity and plume lifetime linearly from
  `breath = 0.3` (`warm`) through `0.5` (`chilled`), `0.75` (`cold`), to `1.0` (`freezing`). When `access.reduced` is
  true (`puffs = false`), hold the breath cloud static with zero puff oscillation.
- **Frost haze (`Tells.frost`):** Edge frost opacity tracks `0 / 0.15 / 0.35 / 0.6` by warmth step; when
  `access.contrast` is true, force `frost = 0` so the pale frost veil never washes out contrast, relying on
  `Tells.words` instead.
- **Camera shiver (`Tells.shiver`):** Amplitude `0 / 0 / 0.004 / 0.01`; forced to `0` when `access.reduced` is true.

## 5. Verification criteria for downstream PRs

Any engine PR (#138, #185, #222, #471) that tunes shaders or particles from these Veo references must verify:

1. `game/src/lighting.test.ts` continues to match `docs/art/README.md#moral-weather-act-1-on` (`fogStart`, `fogEnd`,
   `ICE_FOG_HALO = 4`, sun arcs).
2. `game/smoke/look.ts` passes Rec.709 `p1 ≥ 16` across every moral-weather band and stays within ±10 luma / ±8° mean
   hue of the matching target frame.
3. Frame time, draw calls, and texture memory stay within the space budgets in [`docs/perf.md`](../perf.md) (replacing
   the 220 per-entity rain boxes in `game/src/render.ts` with instanced/GPU particles or batched quads).
