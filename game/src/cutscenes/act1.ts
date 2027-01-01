import type { SceneId } from '../../../text-game/src/types.ts'
import type { CutsceneSpec } from '../cutscene.ts'
import type { SpaceId } from '../levels.ts'
import { N } from '../../../text-game/src/names.ts'
import { angleTo, vec } from '../world.ts'
import { LINE_SPAWN, PORCH_AT, SERGEANT_AT, WOMAN_AT } from '../searchEli.ts'
import { cabinRide } from '../cabinRide.ts'
import { KNOT_SHOT, LOOP_AT } from '../knot.ts'
import { FLAP_AT, JOAN_AT, OWEN_COT_AT } from '../hospital.ts'
import { LUCY_AT } from '../landoffice.ts'
import { CURLY_STOOL, ELI_STOOL, HANK_AT, WADE_STOOL } from '../barfight.ts'
import { ASHBY_AT, BARNETTE_AT_BARS } from '../jail.ts'

// Staged Act 1 cutscenes (#588), replacing modal #panel decision boxes across line, cabin, helpTent, office, pan,
// and jail while keeping text-game/src/scenes/act1.ts as plot canon.

const CABIN_END = cabinRide.at(cabinRide.time)
const MATTRESS_STAND = vec(5.4, 47.9)
const WINDOW_STAND = vec(68, 62.2)
const PORCH_STAND = vec(4.4, 93.5)
const THIRD_STAND = vec(1.0, 104)
const FIFTH_STAND = vec(0.9, 137)
const SERGEANT_STAND = vec(-2.6, 70.3)
const JOAN_STAND = vec(3.0, -1.2)
const FLAP_STAND = vec(0, 3.0)
const OFFICE_STAND = vec(3.4, -2.4)
const CELL_STAND = vec(-2.3, 0.2)
const DESK_STAND = vec(0.9, 0.1)

// 1. Sandbag line plea (a1_flood): the woman from Minto stops at Wade while the sergeant watches the line.
export const a1FloodPlea: CutsceneSpec = {
  id: 'a1_flood_plea',
  space: 'line',
  duration: 9.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.8, 1.9, 68.5], at: [3.8, 1.35, 65.8] }, fov: 38 },
    { at: 2.8, shot: { eye: [2.4, 1.65, 67.4], at: [WOMAN_AT.x, 1.45, WOMAN_AT.z] }, fov: 35, ease: 'smooth' },
    { at: 7.4, shot: { eye: [1.8, 1.85, 68.0], at: [SERGEANT_AT.x, 1.5, SERGEANT_AT.z] }, fov: 36, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: LINE_SPAWN, facing: angleTo(LINE_SPAWN, WOMAN_AT), clip: 'idle', lookAt: 'woman' },
    { at: 7.4, actor: 'player', pos: LINE_SPAWN, facing: angleTo(LINE_SPAWN, SERGEANT_AT), clip: 'idle', lookAt: 'sergeant' },
    { at: 0, actor: 'woman', pos: WOMAN_AT, facing: angleTo(WOMAN_AT, LINE_SPAWN), clip: 'talk', lookAt: 'player' },
    { at: 7.2, actor: 'woman', pos: WOMAN_AT, facing: angleTo(WOMAN_AT, LINE_SPAWN), clip: 'idle', lookAt: 'player' },
    { at: 0, actor: 'sergeant', pos: SERGEANT_AT, facing: -Math.PI / 2, clip: 'idle', lookAt: [1.5, 1.4, 65.4] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.3,
      speaker: 'Woman from Minto',
      text: "My mother's stuck past where the trucks can go. Water's at her windows.",
    },
    {
      at: 3.8,
      duration: 3.3,
      speaker: 'Woman from Minto',
      text: `${N.eli} has a riverboat that can get in there. I can't leave her.`,
    },
    {
      at: 7.4,
      duration: 1.9,
      speaker: N.wade,
      text: 'The sergeant is looking the other way. For now.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: LINE_SPAWN,
    playerFacing: angleTo(LINE_SPAWN, vec(5.2, 65.2)),
  },
}

// 2. Mattress man at the Ptarmigan corner (a1_track): points Wade east toward Lacey Street.
export const a1TrackMattress: CutsceneSpec = {
  id: 'a1_track_mattress',
  space: 'line',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [3.2, 1.8, 49.4], at: [6.0, 1.45, 46.5] }, fov: 36 },
    { at: 3.2, shot: { eye: [3.8, 1.7, 48.8], at: [6.2, 1.5, 46.4] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: MATTRESS_STAND, facing: angleTo(MATTRESS_STAND, vec(6.2, 46.4)), clip: 'idle', lookAt: 'mattressMan' },
    { at: 0, actor: 'mattressMan', pos: vec(6.2, 46.4), facing: angleTo(vec(6.2, 46.4), MATTRESS_STAND), clip: 'talk', lookAt: 'player' },
    { at: 6.0, actor: 'mattressMan', pos: vec(6.2, 46.4), facing: angleTo(vec(6.2, 46.4), MATTRESS_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: 'Man in hip waders',
      text: 'Went by twenty minutes ago with a load of kids. Toward Lacey.',
    },
    {
      at: 3.5,
      duration: 2.5,
      speaker: 'Man in hip waders',
      text: 'Hold this end onto the porch roof, would you?',
    },
  ],
  cues: [],
  handoff: {
    playerPos: MATTRESS_STAND,
    playerFacing: Math.PI / 2,
    note: 'lacey',
  },
}

// 3. Coffee on Second (a1_track_2): upstairs window lowers a paper cup on a string.
export const a1TrackWindow: CutsceneSpec = {
  id: 'a1_track_window',
  space: 'line',
  duration: 6.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [65.8, 1.85, 60.4], at: [68.0, 3.6, 63.7] }, fov: 38 },
    { at: 3.4, shot: { eye: [66.3, 1.75, 60.8], at: [68.1, 2.2, 63.4] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: WINDOW_STAND, facing: 0, clip: 'idle', lookAt: [68.0, 3.6, 63.7] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.2,
      speaker: 'Woman in the window',
      text: `${N.eli}? Dropped the kids at the school and went up Cushman toward Third.`,
    },
    {
      at: 3.7,
      duration: 2.5,
      speaker: 'Woman in the window',
      text: 'Drink that coffee before it floats away.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: WINDOW_STAND,
    playerFacing: -Math.PI / 2,
    note: 'drink',
  },
}

// 4. The porch on Third (a1_couple): the old couple holds out the heart-pill prescription slip.
export const a1CouplePorch: CutsceneSpec = {
  id: 'a1_couple_porch',
  space: 'line',
  duration: 9.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.4, 1.7, 94.8], at: [6.4, 1.25, 93.4] }, fov: 36 },
    { at: 3.4, shot: { eye: [3.2, 1.55, 94.2], at: [6.5, 1.22, 93.9] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: PORCH_STAND, facing: angleTo(PORCH_STAND, PORCH_AT), clip: 'idle', lookAt: 'oldMan' },
    { at: 3.4, actor: 'player', pos: PORCH_STAND, facing: angleTo(PORCH_STAND, vec(6.5, 94.0)), clip: 'idle', lookAt: 'oldWoman' },
    { at: 0, actor: 'oldMan', pos: vec(6.5, 93.0), facing: -Math.PI / 2, activity: 'sit', lookAt: 'player' },
    { at: 3.2, actor: 'oldMan', pos: vec(6.5, 93.0), facing: -Math.PI / 2, activity: 'sit', lookAt: 'player' },
    { at: 0, actor: 'oldWoman', pos: vec(6.5, 94.0), facing: -Math.PI / 2, activity: 'sit', lookAt: 'player' },
    { at: 3.4, actor: 'oldWoman', pos: vec(6.5, 94.0), facing: -Math.PI / 2, activity: 'sit', lookAt: 'player' },
    { at: 9.4, actor: 'oldWoman', pos: vec(6.5, 94.0), facing: -Math.PI / 2, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.9,
      speaker: 'Old man on the porch',
      text: `${N.eli}? Tied up right there on Third a few minutes ago, pulling the Sorensens out.`,
    },
    {
      at: 3.5,
      duration: 3.2,
      speaker: 'His wife',
      text: 'His heart pills went under with the kitchen. The help tent is up past Fifth.',
    },
    {
      at: 6.9,
      duration: 2.6,
      speaker: 'His wife',
      text: "The nurses from St. Joseph's are up there. We can't get there.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: PORCH_STAND,
    playerFacing: angleTo(PORCH_STAND, vec(6.0, 94.0)),
  },
}

// 5. The riverboat on Third (a1_eli): Wade catches the gunwale of Eli's freighter.
export const a1EliThird: CutsceneSpec = {
  id: 'a1_eli_third',
  space: 'line',
  duration: 4.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.8, 1.8, 106.2], at: [-1.4, 1.45, 105.8] }, fov: 36 },
    { at: 2.2, shot: { eye: [1.8, 1.7, 105.6], at: [-1.6, 1.5, 106.4] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: THIRD_STAND, facing: angleTo(THIRD_STAND, vec(-1.6, 106.6)), clip: 'talk', lookAt: 'eliThird' },
    { at: 4.4, actor: 'player', pos: THIRD_STAND, facing: angleTo(THIRD_STAND, vec(-1.6, 106.6)), clip: 'idle', lookAt: 'eliThird' },
    { at: 0, actor: 'eliThird', pos: vec(-1.6, 106.6), facing: angleTo(vec(-1.6, 106.6), THIRD_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 4.1,
      speaker: N.wade,
      text: "Woman from Minto on Cushman says her mother's stuck out past the trucks. Only your boat can reach her.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: THIRD_STAND,
    playerFacing: angleTo(THIRD_STAND, vec(-1.6, 106.6)),
    note: 'tellEli',
  },
}

// 6. The help tent errand (a1_errand): Joan counts out the heart pills and writes the dose in block letters.
export const a1ErrandJoan: CutsceneSpec = {
  id: 'a1_errand_joan',
  space: 'helpTent',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.0, 1.7, 0.4], at: [JOAN_AT.x, 1.45, JOAN_AT.z] }, fov: 36 },
    { at: 3.4, shot: { eye: [1.6, 1.6, -0.3], at: [JOAN_AT.x, 1.5, JOAN_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: JOAN_STAND, facing: angleTo(JOAN_STAND, JOAN_AT), clip: 'idle', lookAt: 'joan' },
    { at: 0, actor: 'joan', pos: JOAN_AT, facing: angleTo(JOAN_AT, JOAN_STAND), clip: 'talk', lookAt: 'player' },
    { at: 7.0, actor: 'joan', pos: JOAN_AT, facing: angleTo(JOAN_AT, JOAN_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.2,
      speaker: N.joan,
      text: "You walked up here for somebody else's prescription. In that water.",
    },
    {
      at: 3.7,
      duration: 3.3,
      speaker: N.joan,
      text: 'One in the morning, with food. Tell him the nurse said to stay off that porch.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: JOAN_STAND,
    playerFacing: 0,
    note: 'envelope',
  },
}

// 7. A block or two south (a1_trail): Eli hands a baby down into the riverboat on Fifth.
export const a1TrailFifth: CutsceneSpec = {
  id: 'a1_trail_fifth',
  space: 'line',
  duration: 5.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.8, 1.9, 139.2], at: [-1.8, 1.55, 138.6] }, fov: 38 },
    { at: 2.6, shot: { eye: [1.8, 1.7, 138.4], at: [-1.8, 1.5, 138.9] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: FIFTH_STAND, facing: angleTo(FIFTH_STAND, vec(-1.8, 138.9)), clip: 'talk', lookAt: 'eliFifth' },
    { at: 5.0, actor: 'player', pos: FIFTH_STAND, facing: angleTo(FIFTH_STAND, vec(-1.8, 138.9)), clip: 'idle', lookAt: 'eliFifth' },
    { at: 0, actor: 'eliFifth', pos: vec(-1.8, 138.9), facing: angleTo(vec(-1.8, 138.9), FIFTH_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.4,
      duration: 4.4,
      speaker: N.wade,
      text: "Once the baby's aboard, I tell him about the woman from Minto on Cushman.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: FIFTH_STAND,
    playerFacing: angleTo(FIFTH_STAND, vec(-1.8, 138.9)),
    note: 'waitBaby',
  },
}

// 8. Eli's reply at Third (a1_delivered): Eli turns the bow into the current without asking Wade's name.
export const a1DeliveredThird: CutsceneSpec = {
  id: 'a1_delivered_third',
  space: 'line',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.2, 1.7, 105.6], at: [-1.6, 1.5, 106.6] }, fov: 35 },
    { at: 3.0, shot: { eye: [1.6, 1.65, 104.8], at: [-1.6, 1.5, 106.6] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: THIRD_STAND, facing: angleTo(THIRD_STAND, vec(-1.6, 106.6)), clip: 'idle', lookAt: 'eliThird' },
    { at: 0, actor: 'eliThird', pos: vec(-1.6, 106.6), facing: angleTo(vec(-1.6, 106.6), THIRD_STAND), clip: 'talk', lookAt: 'player' },
    { at: 6.0, actor: 'eliThird', pos: vec(-1.6, 106.6), facing: Math.PI, clip: 'idle' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.4,
      speaker: N.eli,
      text: "Tell her I'm going.",
    },
    {
      at: 2.9,
      duration: 3.2,
      speaker: N.eli,
      text: "Get back to your line before they shoot you, Texas. I'll find you tonight.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: THIRD_STAND,
    playerFacing: Math.PI,
    note: 'wadeBack',
  },
}

// 9. Eli's reply at Fifth (a1_delivered after the help tent errand).
export const a1DeliveredFifth: CutsceneSpec = {
  id: 'a1_delivered_fifth',
  space: 'line',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.2, 1.7, 138.2], at: [-1.8, 1.5, 138.9] }, fov: 35 },
    { at: 3.0, shot: { eye: [1.6, 1.65, 137.4], at: [-1.8, 1.5, 138.9] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: FIFTH_STAND, facing: angleTo(FIFTH_STAND, vec(-1.8, 138.9)), clip: 'idle', lookAt: 'eliFifth' },
    { at: 0, actor: 'eliFifth', pos: vec(-1.8, 138.9), facing: angleTo(vec(-1.8, 138.9), FIFTH_STAND), clip: 'talk', lookAt: 'player' },
    { at: 6.0, actor: 'eliFifth', pos: vec(-1.8, 138.9), facing: Math.PI, clip: 'idle' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.4,
      speaker: N.eli,
      text: "Tell her I'm going.",
    },
    {
      at: 2.9,
      duration: 3.2,
      speaker: N.eli,
      text: "Get back to your line before they shoot you, Texas. I'll find you tonight.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: FIFTH_STAND,
    playerFacing: Math.PI,
    note: 'wadeBack',
  },
}

// 10. The sergeant's chewing-out (a1_line): puts Wade on the heavy end of the sandbag line.
export const a1LineSergeant: CutsceneSpec = {
  id: 'a1_line_sergeant',
  space: 'line',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-0.8, 1.75, 71.4], at: [SERGEANT_AT.x, 1.55, SERGEANT_AT.z] }, fov: 36 },
    { at: 3.0, shot: { eye: [-1.2, 1.7, 70.9], at: [SERGEANT_AT.x, 1.55, SERGEANT_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: SERGEANT_STAND, facing: angleTo(SERGEANT_STAND, SERGEANT_AT), clip: 'idle', lookAt: 'sergeant' },
    { at: 0, actor: 'sergeant', pos: SERGEANT_AT, facing: angleTo(SERGEANT_AT, SERGEANT_STAND), clip: 'talk', lookAt: 'player' },
    { at: 6.0, actor: 'sergeant', pos: SERGEANT_AT, facing: angleTo(SERGEANT_AT, SERGEANT_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: 'Sergeant',
      text: 'Where were you, airman? You think this line holds itself?',
    },
    {
      at: 3.5,
      duration: 2.6,
      speaker: 'Sergeant',
      text: "Heavy end of the line. All afternoon. Don't move.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: SERGEANT_STAND,
    playerFacing: Math.PI,
    note: 'passBags',
  },
}

// 11. The cabin knot discovery (a1_body): close-up on the yellow backward bowline tied to the drowned sawhorse.
export const a1BodyKnot: CutsceneSpec = {
  id: 'a1_body_knot',
  space: 'cabin',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: KNOT_SHOT, fov: 34 },
    { at: 4.0, shot: { eye: [KNOT_SHOT.eye[0] - 0.15, 0.95, KNOT_SHOT.eye[2] + 0.15], at: [LOOP_AT.x, 0.08, LOOP_AT.z - 0.05] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CABIN_END.seat, y: 0.35, facing: CABIN_END.heading, activity: 'sit', lookAt: [LOOP_AT.x, 0.05, LOOP_AT.z] },
    { at: 0, actor: 'eli', pos: CABIN_END.bow, y: 0.35, facing: CABIN_END.heading, clip: 'idle', lookAt: [LOOP_AT.x, 0.05, LOOP_AT.z] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.2,
      speaker: N.wade,
      text: `It's ${N.owenShort}, the geologist from the bar. Held under by a yellow line.`,
    },
    {
      at: 3.7,
      duration: 3.3,
      speaker: N.wade,
      text: "A bowline tied backward, tail outside the loop. Nobody tangles into that.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: CABIN_END.seat,
    playerFacing: CABIN_END.heading,
  },
}

// 12. Eli looks at the knot (a1_knot): Eli studies the backward bowline before Wade cuts and pockets it.
export const a1KnotEli: CutsceneSpec = {
  id: 'a1_knot_eli',
  space: 'cabin',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: KNOT_SHOT, fov: 34 },
    { at: 2.4, shot: { eye: [CABIN_END.seat.x - 0.8, 1.55, CABIN_END.seat.z + 0.9], at: [CABIN_END.bow.x, 1.55, CABIN_END.bow.z] }, fov: 36, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CABIN_END.seat, y: 0.35, facing: CABIN_END.heading, activity: 'sit', lookAt: 'eli' },
    { at: 0, actor: 'eli', pos: CABIN_END.bow, y: 0.35, facing: angleTo(CABIN_END.bow, CABIN_END.seat), clip: 'idle', lookAt: [LOOP_AT.x, 0.05, LOOP_AT.z] },
    { at: 2.4, actor: 'eli', pos: CABIN_END.bow, y: 0.35, facing: angleTo(CABIN_END.bow, CABIN_END.seat), clip: 'talk', lookAt: 'player' },
    { at: 6.0, actor: 'eli', pos: CABIN_END.bow, y: 0.35, facing: angleTo(CABIN_END.bow, CABIN_END.seat), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 2.5,
      duration: 3.5,
      speaker: N.eli,
      text: "Nobody ties himself to a sawhorse. Don't untie that, Texas.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: CABIN_END.seat,
    playerFacing: CABIN_END.heading,
    note: 'liftBody',
  },
}

// 13. An Accident at the help tent (a1_ruling): Barnette's ruling, the landlady's aside, and Joan at the tarp.
export const a1RulingTarp: CutsceneSpec = {
  id: 'a1_ruling_tarp',
  space: 'helpTent',
  duration: 10.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.0, 1.7, -0.4], at: [OWEN_COT_AT.x, 0.9, OWEN_COT_AT.z] }, fov: 36 },
    { at: 3.8, shot: { eye: [0.8, 1.65, 1.6], at: [FLAP_AT.x, 1.45, FLAP_AT.z - 0.5] }, fov: 38, ease: 'cut' },
    { at: 7.4, shot: { eye: [1.4, 1.6, -0.5], at: [JOAN_AT.x, 1.48, JOAN_AT.z] }, fov: 34, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: JOAN_STAND, facing: angleTo(JOAN_STAND, OWEN_COT_AT), clip: 'idle', lookAt: [OWEN_COT_AT.x, 0.7, OWEN_COT_AT.z] },
    { at: 7.4, actor: 'player', pos: JOAN_STAND, facing: angleTo(JOAN_STAND, JOAN_AT), clip: 'idle', lookAt: 'joan' },
    { at: 0, actor: 'joan', pos: JOAN_AT, facing: angleTo(JOAN_AT, OWEN_COT_AT), clip: 'idle', lookAt: [OWEN_COT_AT.x, 0.7, OWEN_COT_AT.z] },
    { at: 7.4, actor: 'joan', pos: JOAN_AT, facing: angleTo(JOAN_AT, JOAN_STAND), clip: 'idle', lookAt: 'player' },
    { at: 0, actor: 'eli', pos: vec(5.1, -1.7), facing: -Math.PI * 0.85, clip: 'idle', lookAt: [OWEN_COT_AT.x, 0.7, OWEN_COT_AT.z] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.3,
      speaker: N.barnette,
      text: 'Tangled in a line in the current. Accident. Six drownings tonight.',
    },
    {
      at: 4.0,
      duration: 3.2,
      speaker: 'The landlady',
      text: "Bed's not slept in. Whoever came for him didn't ask which room this time.",
    },
    {
      at: 7.6,
      duration: 2.7,
      speaker: N.wade,
      text: `${N.joan} stays at the tarp after ${N.barnette} leaves, studying his neck.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: JOAN_STAND,
    playerFacing: angleTo(JOAN_STAND, JOAN_AT),
  },
}

// 14. Joan at the cot (a1_joan_ask): she lowers her voice about the left-hand bruises.
export const a1JoanAsk: CutsceneSpec = {
  id: 'a1_joan_ask_cot',
  space: 'helpTent',
  duration: 7.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.6, 1.58, -0.4], at: [JOAN_AT.x, 1.48, JOAN_AT.z] }, fov: 34 },
    { at: 3.6, shot: { eye: [1.8, 1.55, -0.8], at: [JOAN_AT.x, 1.48, JOAN_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: JOAN_STAND, facing: angleTo(JOAN_STAND, JOAN_AT), clip: 'idle', lookAt: 'joan' },
    { at: 0, actor: 'joan', pos: JOAN_AT, facing: angleTo(JOAN_AT, JOAN_STAND), clip: 'talk', lookAt: 'player' },
    { at: 6.8, actor: 'joan', pos: JOAN_AT, facing: angleTo(JOAN_AT, JOAN_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.4,
      speaker: N.joan,
      text: 'Bruises on his left shoulder and neck, like a left hand held him down from behind.',
    },
    {
      at: 3.9,
      duration: 2.9,
      speaker: N.joan,
      text: "Nobody asked me. So I didn't say.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: JOAN_STAND,
    playerFacing: 0,
    note: 'continue',
  },
}

// 15. Joan at the flap (a1_joan_laugh): she catches Wade's sleeve on his way out.
export const a1JoanLaugh: CutsceneSpec = {
  id: 'a1_joan_laugh_flap',
  space: 'helpTent',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.4, 1.6, 2.2], at: [0.6, 1.48, 3.0] }, fov: 35 },
    { at: 3.6, shot: { eye: [-1.1, 1.56, 2.5], at: [0.8, 1.48, 2.9] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: FLAP_STAND, facing: Math.PI / 2, clip: 'idle', lookAt: 'joan' },
    { at: 0, actor: 'joan', pos: vec(1.0, 2.9), facing: -Math.PI / 2, clip: 'talk', lookAt: 'player' },
    { at: 7.0, actor: 'joan', pos: vec(1.0, 2.9), facing: -Math.PI / 2, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.4,
      speaker: N.joan,
      text: 'Your friend from the cabin had bruises on his left shoulder and neck.',
    },
    {
      at: 3.9,
      duration: 3.1,
      speaker: N.joan,
      text: "Like a left hand held him down. Nobody asked—I thought somebody should know.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: FLAP_STAND,
    playerFacing: 0,
    note: 'continue',
  },
}

// 16. The flooded land office (a1_lucy): Lucy explains Owen's hidden notes and asks about the Eielson photo lab.
export const a1LucyOffice: CutsceneSpec = {
  id: 'a1_lucy_office',
  space: 'office',
  duration: 12.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.6, 1.7, -3.5], at: [LUCY_AT.x, 1.45, LUCY_AT.z] }, fov: 36 },
    { at: 4.2, shot: { eye: [2.2, 1.6, -1.2], at: [LUCY_AT.x, 1.48, LUCY_AT.z] }, fov: 34, ease: 'smooth' },
    { at: 8.4, shot: { eye: [1.8, 1.65, -3.2], at: [3.9, 1.45, -2.3] }, fov: 35, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: OFFICE_STAND, facing: angleTo(OFFICE_STAND, LUCY_AT), clip: 'idle', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: LUCY_AT, facing: angleTo(LUCY_AT, OFFICE_STAND), clip: 'talk', lookAt: 'player' },
    { at: 11.8, actor: 'lucy', pos: LUCY_AT, facing: angleTo(LUCY_AT, OFFICE_STAND), clip: 'idle', lookAt: 'player' },
    { at: 0, actor: 'eli', pos: vec(-1.8, -3.6), facing: 1.37, clip: 'idle', lookAt: 'lucy' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.6,
      speaker: N.lucy,
      text: `${N.owenShort} hid his real notes at his camp north of town. Nobody gets in until freeze-up.`,
    },
    {
      at: 4.1,
      duration: 3.9,
      speaker: N.lucy,
      text: `${N.ashby} took over our family's claim, but I need to know which crossings ${N.owenShort} meant.`,
    },
    {
      at: 8.2,
      duration: 3.6,
      speaker: N.lucy,
      text: "Your base photo lab kept the only full set of aerial prints. I can't get onto Eielson.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: OFFICE_STAND,
    playerFacing: angleTo(OFFICE_STAND, LUCY_AT),
  },
}

// 17. Saturday at the Silver Pan (a1_barfight): Hank's three-rules speech, ending on the drunk shoving Eli.
export const a1BarfightHank: CutsceneSpec = {
  id: 'a1_barfight_hank',
  space: 'pan',
  duration: 13.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.4, 1.55, -1.2], at: [HANK_AT.x, 1.48, HANK_AT.z] }, fov: 36 },
    { at: 4.8, shot: { eye: [1.0, 1.55, -1.5], at: [HANK_AT.x, 1.48, HANK_AT.z] }, fov: 35, ease: 'smooth' },
    { at: 10.6, shot: { eye: [2.2, 1.65, -2.1], at: [-0.5, 1.42, -1.3] }, fov: 38, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: WADE_STOOL, facing: angleTo(WADE_STOOL, HANK_AT), activity: 'sit', lookAt: 'hank' },
    { at: 10.6, actor: 'player', pos: WADE_STOOL, facing: -0.48, activity: 'sit', lookAt: 'eli' },
    { at: 0, actor: 'hank', pos: HANK_AT, facing: angleTo(HANK_AT, WADE_STOOL), clip: 'talk', lookAt: 'player' },
    { at: 10.4, actor: 'hank', pos: HANK_AT, facing: 0, clip: 'idle', lookAt: 'eli' },
    { at: 0, actor: 'eli', pos: ELI_STOOL, facing: 0, activity: 'sit', lookAt: 'drunk' },
    { at: 0, actor: 'curly', pos: CURLY_STOOL, facing: 0, activity: 'sitDrink', lookAt: 'eli' },
    { at: 0, actor: 'drunk', pos: vec(-0.5, -0.9), facing: Math.PI, clip: 'idle', lookAt: 'eli' },
    { at: 10.6, actor: 'drunk', pos: vec(-0.5, -1.4), facing: Math.PI, clip: 'talk', lookAt: 'eli' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.4,
      speaker: N.bartender,
      text: 'One: the law keeps score. Once a Trooper is done believing you, he is done.',
    },
    {
      at: 3.9,
      duration: 3.2,
      speaker: N.bartender,
      text: 'Two: people here remember who stood with them and who stayed seated.',
    },
    {
      at: 7.3,
      duration: 3.0,
      speaker: N.bartender,
      text: `Three: ${N.gossipShort} at the Northern Lights Café hears it all by morning.`,
    },
    {
      at: 10.7,
      duration: 2.6,
      speaker: 'Drunk at the bar',
      text: "Hey! Nobody asked you to sit here. Get off that stool.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: WADE_STOOL,
    playerFacing: -0.48,
  },
}

// 18. The drunk tank (a1_tank, Decision 1): Barnette pacing outside the bars demanding a name.
export const a1TankBarnette: CutsceneSpec = {
  id: 'a1_tank_barnette',
  space: 'jail',
  duration: 8.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-3.4, 1.65, 1.6], at: [BARNETTE_AT_BARS.x, 1.5, BARNETTE_AT_BARS.z] }, fov: 36 },
    { at: 4.0, shot: { eye: [-2.8, 1.6, 1.3], at: [BARNETTE_AT_BARS.x, 1.55, BARNETTE_AT_BARS.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CELL_STAND, facing: angleTo(CELL_STAND, BARNETTE_AT_BARS), clip: 'idle', lookAt: 'barnette' },
    { at: 0, actor: 'barnette', pos: BARNETTE_AT_BARS, facing: -Math.PI / 2, clip: 'talk', lookAt: 'player' },
    { at: 8.0, actor: 'barnette', pos: BARNETTE_AT_BARS, facing: -Math.PI / 2, clip: 'idle', lookAt: 'player' },
    { at: 0, actor: 'eli', pos: vec(-2.6, -2.9), facing: Math.PI / 2, activity: 'sit', lookAt: 'barnette' },
    { at: 0, actor: 'curly', pos: vec(-4.3, -1.6), facing: Math.PI / 2, activity: 'sit', lookAt: 'barnette' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.6,
      speaker: N.barnette,
      text: `Who started it? And why is an Eielson airman running with ${N.curlyShort} and ${N.eli}?`,
    },
    {
      at: 4.2,
      duration: 3.6,
      speaker: N.barnette,
      text: 'Give me a name and you walk.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: CELL_STAND,
    playerFacing: Math.PI / 2,
  },
}

// 19. A friend in town (a1_ashby): Ashby talks Barnette down at the desk and hands Wade his card.
export const a1AshbyBail: CutsceneSpec = {
  id: 'a1_ashby_bail',
  space: 'jail',
  duration: 10.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-0.2, 1.68, 1.5], at: [ASHBY_AT.x, 1.5, ASHBY_AT.z] }, fov: 36 },
    { at: 4.6, shot: { eye: [0.3, 1.6, 0.9], at: [ASHBY_AT.x, 1.52, ASHBY_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: DESK_STAND, facing: angleTo(DESK_STAND, ASHBY_AT), clip: 'idle', lookAt: 'ashby' },
    { at: 0, actor: 'ashby', pos: ASHBY_AT, facing: angleTo(ASHBY_AT, DESK_STAND), clip: 'talk', lookAt: 'player' },
    { at: 10.0, actor: 'ashby', pos: ASHBY_AT, facing: angleTo(ASHBY_AT, DESK_STAND), clip: 'idle', lookAt: 'player' },
    { at: 0, actor: 'barnetteDesk', pos: vec(3.2, -2.4), facing: 0, clip: 'idle', lookAt: 'ashby' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.4,
      speaker: N.ashby,
      text: `Fine's paid, no record. ${N.owenShort} spoke well of you.`,
    },
    {
      at: 3.9,
      duration: 3.4,
      speaker: N.ashby,
      text: "I'm finishing what he started for the Native families. Timing is everything.",
    },
    {
      at: 7.5,
      duration: 2.5,
      speaker: N.ashby,
      text: 'Take my card. If you ever need anything, come see me.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: DESK_STAND,
    playerFacing: angleTo(DESK_STAND, ASHBY_AT),
    note: 'thankHim',
  },
}

export const ACT1_CUTSCENES: readonly CutsceneSpec[] = [
  a1FloodPlea,
  a1TrackMattress,
  a1TrackWindow,
  a1CouplePorch,
  a1EliThird,
  a1ErrandJoan,
  a1TrailFifth,
  a1DeliveredThird,
  a1DeliveredFifth,
  a1LineSergeant,
  a1BodyKnot,
  a1KnotEli,
  a1RulingTarp,
  a1JoanAsk,
  a1JoanLaugh,
  a1LucyOffice,
  a1BarfightHank,
  a1TankBarnette,
  a1AshbyBail,
]

// Cutscene triggered automatically upon arriving at an Act 1 scene/space.
export const act1ArrivalCutscene = (space: SpaceId, scene: SceneId, fifth = false): string | undefined => {
  if (space === 'line' && scene === 'a1_delivered') return fifth ? a1DeliveredFifth.id : a1DeliveredThird.id
  if (space === 'cabin' && scene === 'a1_knot') return a1KnotEli.id
  if (space === 'helpTent' && scene === 'a1_joan_ask') return a1JoanAsk.id
  return undefined
}

// Cutscene triggered when interacting with an Act 1 intro spot.
export const act1SpotCutscene = (space: SpaceId, scene: SceneId, spotId: string): string | undefined => {
  if (space === 'line') {
    if (spotId === 'woman') return a1FloodPlea.id
    if (spotId === 'mattress') return a1TrackMattress.id
    if (spotId === 'window') return a1TrackWindow.id
    if (spotId === 'porch') return a1CouplePorch.id
    if (spotId === 'boat') return a1EliThird.id
    if (spotId === 'fifth') return a1TrailFifth.id
    if (spotId === 'sergeant') return a1LineSergeant.id
  }
  if (space === 'cabin' && spotId === 'knot') return a1BodyKnot.id
  if (space === 'helpTent') {
    if (scene === 'a1_errand' && spotId === 'joan') return a1ErrandJoan.id
    if (scene === 'a1_ruling' && spotId === 'joan') return a1RulingTarp.id
    if (scene === 'a1_joan_ask' && spotId === 'joan') return a1JoanAsk.id
    if (scene === 'a1_joan_laugh' && spotId === 'flap') return a1JoanLaugh.id
  }
  if (space === 'office' && spotId === 'lucy') return a1LucyOffice.id
  if (space === 'pan' && spotId === 'hank') return a1BarfightHank.id
  if (space === 'jail') {
    if (spotId === 'barnette') return a1TankBarnette.id
    if (spotId === 'ashby') return a1AshbyBail.id
  }
  return undefined
}
