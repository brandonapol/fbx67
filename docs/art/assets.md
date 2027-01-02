# Asset log

Every generated or third-party asset in the game, where it came from and under what terms. The machine-readable
sources of truth are [`game/assets/characters.json`](../../game/assets/characters.json) for characters and clips, and
[`game/assets/environment.json`](../../game/assets/environment.json) for props, materials and procedural buildings,
which pins every CC0 file by MD5. How each route works is in [`pipeline.md`](pipeline.md).

## Props (CC0)

From [Poly Haven](https://polyhaven.com/), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): no
attribution required; credited here anyway. Rebuilt by `make generate/assets` into `game/public/props/`.

| Id | Asset | Author | License | Source | Changes |
| --- | --- | --- | --- | --- | --- |
| `crate` | [Wooden Crate 02](https://polyhaven.com/a/wooden_crate_02) | James Ray Cock (modeling), Jurita Burger (graphic design) | CC0-1.0 | glTF, 1k | KTX2 textures (1k ETC1S color, 512 px UASTC normal/ARM), meshopt |
| `jerrycan` | [Metal Jerrycan](https://polyhaven.com/a/metal_jerrycan) | Sean Buckley | CC0-1.0 | glTF, 1k | KTX2 textures (1k ETC1S color, 512 px UASTC normal/ARM), meshopt |

## Materials (CC0)

| Id | Asset | Author | License | Source | Used by |
| --- | --- | --- | --- | --- | --- |
| `siding` | [Weathered Plank Siding](https://polyhaven.com/a/weathered_plank_siding) | Dimitrios Savva | CC0-1.0 | diffuse, GL normal, ARM jpg, 1k | `storefront`, `powerPole`, at 512 px KTX2 |
| `brick` | [Red Brick 03](https://polyhaven.com/a/red_brick_03) | Poly Haven | CC0-1.0 | diffuse, GL normal, ARM jpg, 1k | `brickBlock`, at 512 px KTX2 |

## Procedural (ours)

Generated from parameters by committed code; no third-party content except the materials above.

| Id | Generator | Parameters |
| --- | --- | --- |
| `storefront` | `falseFrontPieces` in `game/tools/procedural.ts` | `buildings.storefront` in `environment.json` |
| `brickBlock` | `brickBlockPieces` in `game/tools/procedural.ts` | `buildings.brickBlock` in `environment.json` |
| `powerPole` | `powerPolePieces` in `game/tools/procedural.ts` | `buildings.powerPole` in `environment.json` |
| `curbBay` | `curbBayPieces` in `game/tools/procedural.ts` | `buildings.curbBay` in `environment.json` |
| `sedan50s` | `vehiclePieces` in `game/tools/procedural.ts` | `buildings.sedan50s` in `environment.json` |
| `pickup50s` | `vehiclePieces` in `game/tools/procedural.ts` | `buildings.pickup50s` in `environment.json` |
| `wagon50s` | `vehiclePieces` in `game/tools/procedural.ts` | `buildings.wagon50s` in `environment.json` |
| Silver Pan dressing | `pieces` in `game/src/silverPan.ts` | Gray-box primitives (box, cylinder, cone) in flat colors, no textures or meshes |
| Help tent dressing (St. Joseph's in the flood) | `pieces` and the furniture in `game/src/hospital.ts` | Grounded 1967 PBR primitives with Nano Banana albedos (`help-tent-canvas-albedo`, `wood-floor-albedo`, `plank-siding-albedo`) and practical 2700 K drop lamps (#469) |
| Land office dressing (Act 1, after the water) | `pieces` in `game/src/landoffice.ts` | Grounded 1967 PBR primitives with Nano Banana albedos (`flooded-linoleum-albedo`, `wood-floor-albedo`, `plank-siding-albedo`, `flood-concrete-albedo`, `land-office-plat`, `land-office-survey-photo`) and practical desk/counter lamps (#469) |

The Silver Pan's neon and tin signs advertise made-up brands and carry no lettering, logos or real trade dress. Its
framed photographs of a gold dredge and a sternwheeler riverboat now have original Nano Banana art in
`game/public/textures/` (#463); wiring them onto the room's frame meshes waits for #468.

The help tent's dressing is original, ours: the hospital's slatted crates, records boxes, medicine table, and crucifix
carry no lettering, names or marks, and its weathered olive canvas shell, plank floor, duckboards, and slatted crates
use Nano Banana textures in `game/public/textures/` with practical 2700 K bare-bulb drop lamps and cool flap fill (#463, #469).

The land office's dressing is original, ours: its ledgers, notices, filing cabinets, counter railing, and flags carry
no lettering, trademarks, seals or marks, and its framed survey photographs, township plats, silt-tracked linoleum
floor, wainscot wall paneling, upper wood stair/mezzanine, drafting table, and damp foundation trim use Nano Banana
textures in `game/public/textures/` (#463, #469).

## Characters

Generated with Higgsfield on the project owner's account from our own concept sheets (`docs/art/concepts/`).
Reference images: `gpt_image_2_6`. Models and rigs: `image_to_3d` (Meshy). Output belongs to the account holder
under Higgsfield's terms of service for paid plans.

| Id | Character | Source | Model job |
| --- | --- | --- | --- |
| `curly` | Curly Boone | image_to_3d from reference `7db03e5c-f796-4667-8a63-63b9179fb2ea` | `bc922d87-e0a2-40c7-8301-e6f796fdbc1e` |
| `owen` | Owen Marsh | image_to_3d from reference `3771fb58-c6d8-4252-8c9e-8cdf8ad03d73` | `3483ed5e-e7f9-416d-9fd6-af396ceacc51` |
| `wade` | Wade | image_to_3d from reference `f8c7e080-5262-4a2d-a32e-405017a08d05` | `b502c233-e9f8-4cee-8a49-3687c0b9b58e` |
| `hank` | Hank Lyle | image_to_3d from reference `abc304e0-fec0-4a76-9a74-1eb4b28b42c7` | `1d003f05-f141-4d03-9875-0078f048c190` |
| `wadeWinter` | Wade (winter parka) | image_to_3d from reference `fb3b3a92-4e0e-4d7d-8201-d9e7c8bcdab2` | `a4e25813-90d0-4b3a-b76f-65d56559a222` |
| `eli` | Eli | image_to_3d from reference `5818678d-bd06-4254-a9d3-dca3a33f8452` | `1e1972a4-02fa-45f4-afdf-3700d45d2976` |
| `joan` | Joan Halvorsen | image_to_3d from reference `0cfabe1b-5ad9-4cf6-a5f5-4e82e1329229` | `c4a36787-4457-4488-b884-f164a12df94c` |
| `lucy` | Lucy | image_to_3d from reference `1966e26b-9a12-4df8-953b-0056bd467353` | `294106aa-123d-42ae-b28b-36b32218bc49` |
| `barnette` | Investigator Vernon Barnette | image_to_3d from reference `56a204b5-a8cc-4b01-ba8c-5e2071b9ac3a` | `d82ab998-04a6-409f-abfd-c217184a6292` |
| `ashby` | Franklin Ashby | image_to_3d from reference `ad692887-10af-4376-a7fe-b81c8ee44aea` | `ab53b768-74d4-438c-8e9e-668a4c12fa55` |
| `jake` | Jake Bueller | image_to_3d from reference `82c527a9-4223-459b-919d-045231a1ba0b` | `06680270-4d4f-401f-88c2-b5789a096cbb` |
| `officer` | Officer Tom Peter | image_to_3d from reference `5c6769e9-ebae-40db-9faf-cfb5249fdf87` | `fef3f195-964c-48e4-a7bd-e0a21ee51e0b` |
| `dekker` | Major Dekker | image_to_3d from reference `49c0516c-88a3-4ae4-9954-aa723b29899d` | `c4e6707a-7e48-4e3c-95b7-30c23f1a43a1` |
| `lucyWinter` | Lucy (winter parka) | image_to_3d from reference `db080fdd-1633-4ebe-b01c-9b334ece9d3d` | `edd0d46c-605c-468e-93da-7d57eb2789e8` |
| `eliWinter` | Eli (winter parka) | image_to_3d from reference `e846dead-ad51-4ff4-9547-526d716af785` | `3caec149-a1ce-480b-8cbe-b89fae634cc6` |
| `curlyWinter` | Curly Boone (winter parka) | image_to_3d from reference `d8f732fa-05ee-4e17-85b4-33f1cf62c8a7` | `25169954-00ea-43ed-969a-97678baf8ac8` |

Eli (`eli`) and Lucy (`lucy`) are flagged for the Lower Tanana consultant review packet alongside their concept sheets in `docs/art/concepts/` (#232). Officer Tom Peter (`officer`) is flagged for consultant review alongside his concept sheet in `docs/art/concepts/` (#560). Major Dekker (`dekker`) omits pilot wings and real insignia per `docs/art/README.md`.

Wade (winter parka), `wadeWinter`: Higgsfield `image_to_3d`, job `a4e25813-90d0-4b3a-b76f-65d56559a222`, from reference image
`fb3b3a92-4e0e-4d7d-8201-d9e7c8bcdab2`. Prompt: winter-parka Wade, A-pose, plain grey background. Retargeted with the
shared clips like the rest of the cast. `winterRigs` in
`game/src/cast.ts` puts him in it when the story's `season(state)` is freeze-up or winter (#214); it loads then, not at
startup.

Winter cast rigs (`lucyWinter`, `eliWinter`, `curlyWinter`, #214): generated from the approved winter concept sheets
(`docs/art/concepts/{lucy,eli,curly}-winter.webp`) via `gpt_image_2_6` A-pose turnarounds and Higgsfield `image_to_3d`
(Meshy, A-pose, PBR, auto-rigged, 30k triangles), retargeted with all 10 shared clips and registered in `winterRigs` in
`game/src/cast.ts` so they lazy-load only in freeze-up and deep winter. `lucyWinter` and `eliWinter` are included in the
consultant review packet alongside their concept sheets.

Reference prompt pattern: "Character turnaround reference for 3D modeling, single figure, full body from head to
boots, straight-on front view, symmetrical A-pose with arms angled about 45 degrees away from the body, hands open
and clear of the hips … no props … realistic proportions, grounded painterly realism, soft even studio lighting,
plain light grey seamless background", followed by the character's description from `design.md`.

## Animation clips

Meshy's animation library through Higgsfield `3d_rigging`, applied to Curly's model, then retargeted per
character by `game/tools/characters.ts`.

| Id | Clip | Job |
| --- | --- | --- |
| `idle` | Idle (library #0) | `2500c02c-311b-4505-8cf7-38fdfe9cb8f6` |
| `walk` | Casual_Walk_inplace (library #613) | `c5826c9f-bbcf-424f-8874-27d92b5af4c6` |
| `run` | RunFast (library #16) | `f0111535-f8e5-4a85-a58a-a53fd2923a35` |
| `jog` | Run_02 (library #14) | `63144d3b-b6ff-4134-804f-8cc073d2fb53` |
| `sneak` | Sneaky_Walk_inplace (library #671) | `0e4e12e6-9a04-4984-af6a-78b47ac679d1` |
| `sit` | Chair_Sit_Idle_M (library #33) | `139e958c-90ae-4c9b-8038-0f94dc6b2fd2` |
| `sitDrink` | Sit_and_Drink (library #343) | `638cbd6a-abb2-4004-af84-5c5d2d4f4e20` |
| `drink` | Stand_and_Drink (library #342) | `fa54a431-1e37-4c87-936c-286319bf1ff2` |
| `talk` | Talk_with_Right_Hand_Open (library #314) | `26dc774f-7904-4612-a6ed-df62f387b243` |
| `wave` | Big_Wave_Hello (library #28) | `ee5f7e1a-ec2a-4baf-9459-7569a475e626` |

## Target frames (Act 1, #120)

Generated with Google Nano Banana (Gemini native image generation), seeded from our own Prologue target frames and
character concept sheets (`docs/art/targets/`, `docs/art/concepts/`), resized to 1344×752 WebP (`quality 88`, shadow
floor calibrated to Rec.709 1st-percentile luma ≥ 16). Reference art only; awaiting owner review in #120.

| File | Band / Scene | References | Prompt summary |
| --- | --- | --- | --- |
| `docs/art/targets/flood-second-ave-clean.webp` | Act 1 flood, clean (overcast daylight, fog 10–120 m) | `second-ave.webp`, `wade.webp` | Over-the-shoulder from Wade's sandbag line in summer olive fatigues, muddy Chena floodwater on 2nd Ave, stranded 1950s–60s cars, wooden skiff, cool overcast sky, no real brands. |
| `docs/art/targets/flood-second-ave-strained.webp` | Act 1 flood, strained (overcast dusk, fog 8–80 m) | `second-ave.webp`, `wade.webp` | Same 2nd Ave sandbag line at overcast dusk, warm 2700 K streetlights reflecting in muddy water, airmen and townspeople hauling sandbags, cool dusk fog. |
| `docs/art/targets/flood-second-ave-danger.webp` | Act 1 flood, danger (night in rain, fog 4–40 m) | `second-ave.webp`, `wade.webp` | Same 2nd Ave sandbag line at night in heavy rain, misty streetlight halos on rippled floodwater, dark skiff silhouette, short sightlines. |
| `docs/art/targets/help-tent.webp` | Act 1 flood, St. Joseph's help tent | `silver-pan.webp`, `wade.webp`, `joan.webp` | Wade entering canvas triage tent on left third, cots and unmarked crates, Nurse Joan Halvorsen at medicine table under 2700 K bare bulbs and cool overcast flap daylight. |
| `docs/art/targets/barfight-silver-pan.webp` | Act 1 after the water, Silver Pan barfight | `silver-pan.webp`, `wade.webp`, `curly.webp`, `hank.webp` | Same Silver Pan interior with flood mud on the floor, overturned stools, Wade braced on left third, Curly brawling center, Hank behind the bar, overcast August window light. |

## Target frames (Act 2, #133)

Generated with Google Nano Banana (Gemini native image generation), seeded from our own Prologue target frames and
character concept sheets (`docs/art/targets/`, `docs/art/concepts/`), resized to 1344×752 WebP (`quality 88`, shadow
floor calibrated to Rec.709 1st-percentile luma ≥ 16). Reference art only; awaiting owner review in #133.
`chiefs-meeting.webp` is also for the consultant review packet.

| File | Band / Scene | References | Prompt summary |
| --- | --- | --- | --- |
| `docs/art/targets/october-second-ave-clean.webp` | Act 2 freeze-up, clean (alpenglow, fog 60–240 m) | `second-ave.webp`, `wade.webp` | Over-the-shoulder past Wade in fall mackinaw (no parka) and guitar case, 2nd Ave with snow on roofs/curbs, bare street, bare birches, chimney smoke, cars plugged in, low pink-peach alpenglow sun. |
| `docs/art/targets/october-second-ave-strained.webp` | Act 2 freeze-up, strained (blue hour, fog 30–160 m) | `second-ave.webp`, `wade.webp` | Same October 2nd Ave at deep blue hour under warm streetlights and storefront glow, snow on roofs/curbs, cars on plug-in cords. |
| `docs/art/targets/october-second-ave-danger.webp` | Act 2 freeze-up, danger (night frost haze, fog 15–100 m) | `second-ave.webp`, `wade.webp` | Same October 2nd Ave at night under sodium streetlights in frost haze, empty snow-dusted curbs, cars plugged in. |
| `docs/art/targets/majors-office-night.webp` | Act 2 stealth, Major Dekker's office | `silver-pan.webp`, `wade.webp` | Wade crouched on left third shining a metal flashlight into an open steel filing cabinet drawer, circled wall calendar, cool night light through venetian blinds, no pilot wings. |
| `docs/art/targets/hotel-bar-corner.webp` | Act 2 eavesdropping, hotel bar corner | `silver-pan.webp`, `wade.webp`, `tolliver.webp`, `ashby.webp` | Wade with acoustic guitar in left foreground, Tolliver and Ashby in dim leather corner booth with a fold of crisp bills, gray-haired bush pilot at far bar. |
| `docs/art/targets/chiefs-meeting.webp` | Act 2 Tanana Chiefs meeting (consultant packet) | `silver-pan.webp`, `eli.webp`, `ashby.webp`, `wade.webp` | Timber community hall, Eli speaking at front table beside elders in everyday fall workwear, Alaska Native delegates in ordinary 1967 fall clothes, Ashby seated quietly by the right wall. |

## Target frames (Act 3, #149)

Generated with Google Nano Banana (Gemini native image generation), seeded from our own Prologue target frames and
character concept sheets (`docs/art/targets/`, `docs/art/concepts/`), resized to 1344×752 WebP (`quality 88`, Rec.709
1st-percentile luma ≥ 21 across all five frames). Reference art only; awaiting owner review in #149.

| File | Band / Scene | References | Prompt summary |
| --- | --- | --- | --- |
| `docs/art/targets/winter-survey-camp.webp` | Act 3 deep winter (-38°F), Owen's camp | `survey-camp.webp`, `lucy.webp` | Lucy in heavy winter bush gear with breath vapor looking over Owen's ransacked survey camp under snow and frozen river ice in flat cold grey light. |
| `docs/art/targets/crash-fire-night.webp` | Act 3 survival night (-38°F), crash site | `survey-camp.webp`, `lucy.webp` | Lucy tending a spruce-bough campfire beside injured Jake wrapped in a wool blanket in the lee of their crashed red-and-white ski plane under polar night shadows. |
| `docs/art/targets/ridge-smoke.webp` | Act 3 search, clean alpenglow (fog 60–240 m) | `survey-camp.webp`, `wade.webp` | Wade on wooden skis in N-3B parka, bunny boots, and pack with signal flares on a snow ridge spotting a thin vertical thread of woodsmoke in the spruce valley below. |
| `docs/art/targets/ice-fog-second-ave-danger.webp` | Act 3 deep winter (-40°F), danger sodium ice fog (6–70 m) | `second-ave.webp`, `wade.webp` | 2nd Avenue at -40°F in dense sodium ice fog with 4 m amber lamp halos, sightline collapse past one block, Wade in N-3B parka and bunny boots, plugged-in idling sedan. |
| `docs/art/targets/hospital-parking-lot.webp` | Act 3 deep winter (-40°F), strained blue hour | `second-ave.webp`, `wade.webp` | St. Joseph's Hospital snow-banked parking lot with plugged-in vehicles and pole-lamp halos, Wade with broken arm in a sling facing Eli beside his pickup. |

## Target frames (Act 4 breakup, #506)

Generated with Google Nano Banana (Gemini native image generation), seeded from our own Prologue target frames and
character concept sheets (`docs/art/targets/`, `docs/art/concepts/`), resized to 1344×752 WebP (`quality 88`, Rec.709
1st-percentile luma ≥ 21 across all three frames). Reference art only; awaiting owner review in #506.

| File | Band / Scene | References | Prompt summary |
| --- | --- | --- | --- |
| `docs/art/targets/breakup-second-ave-clean.webp` | Act 4 breakup, clean (spring sun 15–40°, fog 80–240 m) | `second-ave.webp`, `wade.webp` | 2nd Avenue at spring breakup with dirty melting snowbanks, muddy puddles, clear spring sun, Wade on left third in spring jacket and white arm sling. |
| `docs/art/targets/breakup-ice-jam.webp` | Act 4 breakup set piece, lower Chatanika ice jam | `survey-camp.webp`, `wade.webp`, `eli.webp`, `dekker.webp` | Piled river ice pans against thawing cutbank below fish camp, dark open lead, Wade leaping toward Eli on drift log while Major Dekker crouches by smoking demolition fuse. |
| `docs/art/targets/courthouse-steps-arrest.webp` | Act 4 best ending, Fairbanks Federal Building steps | `second-ave.webp`, `barnette.webp`, `ashby.webp`, `wade.webp` | Brick Federal Building steps in clear spring breakup sun, Barnette escorting Ashby down beside the officer while Wade (in sling), Lucy, and Eli watch. |

## Winter wardrobe concept sheets (#212)

Generated with Google Nano Banana (Gemini native image generation), seeded from each character's existing concept
sheet in `docs/art/concepts/`, resized to 1344×752 WebP (`quality 88`). Reference art only; awaiting owner approval
in #212. `lucy-winter.webp`, `eli-winter.webp`, and `officer-winter.webp` are also earmarked for the consultant
review packet.

| File | Character | Reference | Notes |
| --- | --- | --- | --- |
| `docs/art/concepts/wade-winter.webp` | Wade Pruett | `wade.webp` | Air Force N-3B fur-ruff parka, olive winter trousers, off-white winter boots, broken upper arm in white cloth sling (`a3_arm`, #88). |
| `docs/art/concepts/lucy-winter.webp` | Lucy | `lucy.webp` | Winter bush gear for Owen's camp and crash night (olive-tan fur-trimmed parka, ochre scarf, wool mittens, winter bush boots); consultant packet. |
| `docs/art/concepts/eli-winter.webp` | Eli | `eli.webp` | Lined brown duck-canvas winter work coat over red-and-black flannel, fur ear-flap cap, insulated work pants, rubber-bottomed pac boots; consultant packet. |
| `docs/art/concepts/jake-winter.webp` | Jake Bueller | `jake.webp` | Weathered rust-brown shearling/fur-hooded bush flight parka over orange coveralls and flannel, knit beanie, leather flight gloves, pac boots. |
| `docs/art/concepts/curly-winter.webp` | Curly Boone | `curly.webp` | Grease-stained navy/charcoal fur-collared winter parka over faded blue mechanic coveralls, red/cream cap, leather gloves, snow-scuffed boots. |
| `docs/art/concepts/barnette-winter.webp` | Investigator Vernon Barnette | `barnette.webp` | 1967 Alaska State Trooper deep-winter double-breasted navy wool coat with fur collar, fur trooper pile cap, gold-striped navy trousers (non-Army). |
| `docs/art/concepts/dekker-winter.webp` | Major Dekker | `dekker.webp` | 1967 USAF dark blue wool greatcoat with fur collar, gold major oak leaves, winter service cap; no pilot wings. |
| `docs/art/concepts/joan-winter.webp` | Joan Halvorsen | `joan.webp` | Muted slate-teal fur-collared wool winter coat over white nurse dress, knit scarf and gloves, lace-up winter boots, leather handbag. |
| `docs/art/concepts/dottie-winter.webp` | Dottie Vinson | `dottie.webp` | Camel-tan faux-fur-collared wool winter coat over dusty-rose diner dress, oatmeal wool headscarf, cat-eye glasses, mittens, snow boots. |
| `docs/art/concepts/officer-winter.webp` | Officer Tom Peter | `officer.webp` | 1967 Fairbanks PD dark navy fur-collared winter coat with blank silver shield badge, fur ear-flap cap, black leather gloves, winter boots; consultant packet. |

## 2D dressing art and painterly albedos (#463)

Generated with Google Nano Banana (Gemini native image generation), seeded from `docs/art/targets/silver-pan.webp`,
resized to WebP (`quality 86`) in `game/public/textures/`. Zero real brands, logos, or seals.

| File | Resolution | Use | Notes |
| --- | --- | --- | --- |
| `game/public/textures/silver-pan-dredge.webp` | 1024×576 | Silver Pan framed wall photo | Vintage monochrome Interior Alaska gold bucket-line dredge. |
| `game/public/textures/silver-pan-riverboat.webp` | 1024×576 | Silver Pan framed wall photo | Vintage monochrome wooden sternwheeler riverboat on a muddy riverbank. |
| `game/public/textures/land-office-plat.webp` | 1024×576 | Land office plat table / wall | Water-stained fictional Interior Alaska braided-river survey plat on aged vellum. |
| `game/public/textures/wood-floor-albedo.webp` | 1024×1024 | Interior floorboards albedo | Orthographic top-down weathered tongue-and-groove wood planks with painterly brushwork (<60% saturation). |
| `game/public/textures/help-tent-canvas-albedo.webp` | 1024×1024 | St. Joseph's help tent canvas | Seamless olive-drab military surplus twill canvas with subtle rain mottling and painterly breakup (<50% saturation). |
| `game/public/textures/flooded-linoleum-albedo.webp` | 1024×1024 | Silver Pan / office linoleum | Seamless cream-and-sage-grey checkered 1967 linoleum tiles with dried flood-silt seam grime (<50% saturation). |
| `game/public/textures/silver-pan-tin-sign.webp` | 1024×1024 | Silver Pan pictorial tin plaque | Chipped matte-enamel galvanized tin tavern emblem (gold pan, spruce, snowy ridge; zero text or brands). |
| `game/public/textures/land-office-survey-photo.webp` | 1024×1024 | Land office framed aerial photo | Vintage monochrome/sepia aerial survey photo of braided river bend & frontier town grid in walnut frame (zero text or seals). |
| `game/public/textures/plank-siding-albedo.webp` | 1024×1024 | False-front / cabin plank siding | Seamless horizontal weathered spruce clapboard planks with muted peeling paint and subtle water streaking (<50% saturation). |
| `game/public/textures/flood-concrete-albedo.webp` | 1024×1024 | Flooded sidewalk / foundation concrete | Seamless poured concrete with muted olive-brown glacial silt staining, hairline cracks, and painterly breakup (<45% saturation). |
| `game/public/textures/log-cabin-timber-albedo.webp` | 1024×1024 | Curly's hunting cabin log walls | Seamless weathered Interior Alaska spruce log wall with muted chinking and painterly grain breakup (14.4% mean HSV saturation, WebP q88). |
| `game/public/textures/corrugated-hangar-metal-albedo.webp` | 1024×1024 | Curly's hangar / Eielson siding | Seamless weathered galvanized corrugated steel panels with subtle oxidation and painterly breakup (5.1% mean HSV saturation, WebP q88). |
| `game/public/textures/courthouse-granite-albedo.webp` | 1024×1024 | Act 4 Fairbanks courthouse masonry | Seamless 1967 civic granite masonry blocks with subtle mortar weathering and painterly breakup (13.3% mean HSV saturation, WebP q88). |

## Sound

Every sound is procedural (ours, no third-party recordings) and ships 0 bytes of audio files. The per-sound log, with
where each plays and its license, is [`docs/audio/sources.md`](../audio/sources.md).
