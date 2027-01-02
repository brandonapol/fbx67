import type { State } from '../../../text-game/src/types.ts'
import { barnetteStops } from '../../../text-game/src/logic.ts'
import { N } from '../../../text-game/src/names.ts'
import { officerTier } from '../../../text-game/src/scenes/act2.ts'
import type { CutsceneSpec } from '../cutscene.ts'
import type { SpaceId } from '../levels.ts'
import { angleTo, vec } from '../world.ts'
import { FLOOR as EIELSON_FLOOR } from '../eielson.ts'
import { TABLE_AT } from '../kitchen.ts'
import { QUIET_AT, QUIET_FACING, TOLLIVER_AT } from '../hotelBar.ts'
import { DOOR_AT as HALL_DOOR_AT, SPAWN as HALL_SPAWN, URN } from '../chiefsMeeting.ts'
import { BOOTH_AT, CURLY_AT, DOOR_AT as HANGAR_DOOR_AT, POST_AT, TIE_SHOT } from '../bushStrip.ts'
import { DESK_AT as RECORDS_DESK_AT, DESK_FACING as RECORDS_DESK_FACING } from '../recordsSearch.ts'
import { DOTTIE_AT, WADE_STOOL as CAFE_STOOL } from '../dottiesCafe.ts'
import { OFFICER, OFFICER_AT } from '../officerStop.ts'
import { CAB_FLOOR, TURNOUT, WINDOW_AT } from '../roadsideStop.ts'
import { SUPERVISOR_AT } from '../actTransitions.ts'

// Staged Act 2 cutscenes (#589), replacing modal #panel decision boxes across eielson, kitchen, hotelBar, hall,
// strip, steak, records, hangar, street, highway, cafe, and letGo while keeping text-game/src/scenes/act2.ts as
// plot canon.

const MAJOR_AT = vec(182, -71.2)
const MAJOR_STAND = vec(182, -68.2)
const LAB_STAND = vec(161.4, 36.8)
const DRAWERS_STAND = vec(167.6, 56.7)

const LUCY_KITCHEN = vec(TABLE_AT.x + 0.2, TABLE_AT.z + 0.75)
const ELI_KITCHEN = vec(TABLE_AT.x + 1.0, TABLE_AT.z)
const KITCHEN_STAND = vec(-0.5, -0.1)

const BOOTH_STOOL = vec(3.3, 4.1)
const DOOR_STOOL = vec(-2.4, -2.6)

const CURLY_STAND = vec(-0.5, 3.0)
const STEAK_STAND = vec(1.8, 0.8)
const CURLY_BOOTH = vec(BOOTH_AT.x, BOOTH_AT.z - 0.7)
const HANGAR_STAND = vec(0.2, -0.6)
const JAKE_AT = vec(HANGAR_DOOR_AT.x + 0.2, HANGAR_DOOR_AT.z + 0.7)

const CAFE_STAND = vec(-0.2, 0.8)
const STREET_STAND = vec(OFFICER_AT.x - 1.4, OFFICER_AT.z + 0.3)
const HIGHWAY_SEAT = vec(TURNOUT.x - 0.4, TURNOUT.z - 0.5)
const LET_GO_STAND = vec(0.95, 2.0)

// 1. The Major's office (a2_major): Dekker waves Wade to a chair and hints at what he reads.
export const a2MajorOffice: CutsceneSpec = {
  id: 'a2_major_office',
  space: 'eielson',
  duration: 7.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [180.0, EIELSON_FLOOR + 1.65, -67.0], at: [MAJOR_AT.x, EIELSON_FLOOR + 1.45, MAJOR_AT.z] }, fov: 36 },
    { at: 3.4, shot: { eye: [180.6, EIELSON_FLOOR + 1.55, -67.8], at: [MAJOR_AT.x, EIELSON_FLOOR + 1.48, MAJOR_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: MAJOR_STAND, y: EIELSON_FLOOR, facing: angleTo(MAJOR_STAND, MAJOR_AT), clip: 'idle', lookAt: 'major' },
    { at: 0, actor: 'major', pos: MAJOR_AT, y: EIELSON_FLOOR, facing: 0, clip: 'talk', lookAt: 'player' },
    { at: 6.8, actor: 'major', pos: MAJOR_AT, y: EIELSON_FLOOR, facing: 0, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.2,
      speaker: N.co,
      text: `Heard you've made some friends in town, ${N.wadeLast}. Good to get off base.`,
    },
    {
      at: 3.7,
      duration: 3.1,
      speaker: N.co,
      text: "Keep your nose clean. Two years and I'm fishing in the Keys.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: MAJOR_STAND,
    playerFacing: Math.PI,
    note: 'yesSir',
  },
}

// 2. Lucy asks for the aerial photos (a2_photos in kitchen).
export const a2PhotosAsk: CutsceneSpec = {
  id: 'a2_photos_ask',
  space: 'kitchen',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.4, 1.55, -0.8], at: [LUCY_KITCHEN.x, 1.25, LUCY_KITCHEN.z] }, fov: 36 },
    { at: 3.6, shot: { eye: [-0.9, 1.48, -0.4], at: [TABLE_AT.x, 0.95, TABLE_AT.z] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: KITCHEN_STAND, facing: angleTo(KITCHEN_STAND, LUCY_KITCHEN), clip: 'idle', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
    { at: 7.0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.4,
      speaker: N.lucy,
      text: `I need the aerial photographs ${N.owenShort} worked from. They're behind your base photo lab.`,
    },
    {
      at: 3.9,
      duration: 3.1,
      speaker: N.lucy,
      text: "You're the only one who can walk through that door. Will you get them?",
    },
  ],
  cues: [],
  handoff: {
    playerPos: KITCHEN_STAND,
    playerFacing: angleTo(KITCHEN_STAND, TABLE_AT),
  },
}

// 3. The photo lab counter (a2_photos in eielson): clerk's lunch vs after lockup.
export const a2PhotosCounter: CutsceneSpec = {
  id: 'a2_photos_counter',
  space: 'eielson',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [159.6, EIELSON_FLOOR + 1.65, 34.4], at: [163.5, EIELSON_FLOOR + 1.15, 38.0] }, fov: 36 },
    { at: 3.2, shot: { eye: [163.8, EIELSON_FLOOR + 1.6, 35.6], at: [165.0, EIELSON_FLOOR + 1.35, 40.0] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: LAB_STAND, y: EIELSON_FLOOR, facing: angleTo(LAB_STAND, vec(163.5, 38.0)), clip: 'idle', lookAt: [165.0, EIELSON_FLOOR + 1.3, 40.0] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: N.wade,
      text: 'The lab clerk takes a long lunch at noon, leaving the front door open.',
    },
    {
      at: 3.3,
      duration: 2.7,
      speaker: N.wade,
      text: 'Or come back after the 1700 lockup with a borrowed key.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: LAB_STAND,
    playerFacing: angleTo(LAB_STAND, vec(163.5, 38.0)),
  },
}

// 4. The photo lab records room drawers (a2_photos_files / a2_photos_night).
export const a2PhotosDrawers: CutsceneSpec = {
  id: 'a2_photos_drawers',
  space: 'eielson',
  duration: 6.0,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [163.4, EIELSON_FLOOR + 1.72, 53.8], at: [168.2, EIELSON_FLOOR + 1.22, 57.4] }, fov: 40 },
    { at: 3.0, shot: { eye: [171.2, EIELSON_FLOOR + 1.68, 53.6], at: [167.8, EIELSON_FLOOR + 1.2, 57.4] }, fov: 38, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: DRAWERS_STAND, y: EIELSON_FLOOR, facing: angleTo(DRAWERS_STAND, vec(168.0, 57.5)), clip: 'idle', lookAt: [168.0, EIELSON_FLOOR + 1.2, 57.5] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.7,
      speaker: N.wade,
      text: 'The index card for the river north of town lists three drawers.',
    },
    {
      at: 3.2,
      duration: 2.5,
      speaker: N.wade,
      text: 'Cross-check the grid clean, or yank all three fast and leave a mess.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: DRAWERS_STAND,
    playerFacing: angleTo(DRAWERS_STAND, vec(168.0, 57.5)),
  },
}

// 5. The Hotel Bar ask (a2_hotel in kitchen).
export const a2HotelAsk: CutsceneSpec = {
  id: 'a2_hotel_ask',
  space: 'kitchen',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.4, 1.55, -0.8], at: [LUCY_KITCHEN.x, 1.25, LUCY_KITCHEN.z] }, fov: 36 },
    { at: 3.6, shot: { eye: [-0.8, 1.48, -0.3], at: [LUCY_KITCHEN.x, 1.28, LUCY_KITCHEN.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: KITCHEN_STAND, facing: angleTo(KITCHEN_STAND, LUCY_KITCHEN), clip: 'idle', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
    { at: 7.0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.4,
      speaker: N.lucy,
      text: `${N.councilman} drinks at the hotel bar with men from Outside. I need ears in that room.`,
    },
    {
      at: 3.9,
      duration: 3.1,
      speaker: N.lucy,
      text: 'A uniform with a guitar can sit in the corner. I cannot.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: KITCHEN_STAND,
    playerFacing: angleTo(KITCHEN_STAND, TABLE_AT),
  },
}

// 6. Half a Conversation — heard most (a2_hotel_heard in hotelBar).
// Camera stays strictly west of ALCOVE_X (4.3) so the quiet man's face is never visible.
export const a2HotelHeard: CutsceneSpec = {
  id: 'a2_hotel_heard_cut',
  space: 'hotelBar',
  duration: 7.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.4, 1.62, 2.45], at: [TOLLIVER_AT.x, 1.25, TOLLIVER_AT.z] }, fov: 36 },
    { at: 3.8, shot: { eye: [2.3, 1.54, 3.6], at: [QUIET_AT.x, 1.28, QUIET_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: BOOTH_STOOL, facing: Math.PI / 2, activity: 'sit', lookAt: 'tolliver' },
    { at: 0, actor: 'tolliver', pos: TOLLIVER_AT, facing: -Math.PI / 2, activity: 'sit', lookAt: 'quietMan' },
    { at: 3.6, actor: 'tolliver', pos: TOLLIVER_AT, facing: -Math.PI / 2, activity: 'sit', lookAt: 'quietMan' },
    { at: 0, actor: 'quietMan', pos: QUIET_AT, facing: QUIET_FACING, activity: 'sit', lookAt: 'tolliver' },
    { at: 3.8, actor: 'quietMan', pos: QUIET_AT, facing: QUIET_FACING, activity: 'sit', lookAt: 'tolliver' },
    { at: 7.2, actor: 'quietMan', pos: QUIET_AT, facing: QUIET_FACING, activity: 'sit', lookAt: 'tolliver' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.3,
      speaker: N.tolliverLast,
      text: "...my land, my title, been my land since '52...",
    },
    {
      at: 3.9,
      duration: 3.3,
      speaker: 'Man in gray suit',
      text: "...after the claims settle it won't matter whose title it is. Before is what counts.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: BOOTH_STOOL,
    playerFacing: Math.PI,
    note: 'tellLucy',
  },
}

// 7. Half a Conversation — heard pieces (a2_hotel_pieces in hotelBar).
export const a2HotelPieces: CutsceneSpec = {
  id: 'a2_hotel_pieces_cut',
  space: 'hotelBar',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.6, 1.68, 1.6], at: [TOLLIVER_AT.x, 1.25, TOLLIVER_AT.z] }, fov: 36 },
    { at: 3.2, shot: { eye: [-0.2, 1.62, 2.2], at: [QUIET_AT.x, 1.28, QUIET_AT.z] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: DOOR_STOOL, facing: Math.PI / 2, activity: 'sit', lookAt: 'tolliver' },
    { at: 0, actor: 'tolliver', pos: TOLLIVER_AT, facing: -Math.PI / 2, activity: 'sit', lookAt: 'quietMan' },
    { at: 5.8, actor: 'tolliver', pos: TOLLIVER_AT, facing: -Math.PI / 2, activity: 'sit', lookAt: 'quietMan' },
    { at: 0, actor: 'quietMan', pos: QUIET_AT, facing: QUIET_FACING, activity: 'sit', lookAt: 'tolliver' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: N.tolliverLast,
      text: "...my land... been my land since '52...",
    },
    {
      at: 3.3,
      duration: 2.7,
      speaker: N.wade,
      text: 'The other man never raises his voice. Two hours for a councilman complaining.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: DOOR_STOOL,
    playerFacing: Math.PI / 2,
    note: 'tellLucy',
  },
}

// 8. The Chiefs meeting (a2_chiefs in hall): Elder from Nenana, Eli speaking, Lucy at the back wall.
export const a2ChiefsMeeting: CutsceneSpec = {
  id: 'a2_chiefs_meeting',
  space: 'hall',
  duration: 10.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-3.0, 1.9, 3.8], at: [0.4, 1.4, -3.6] }, fov: 38 },
    { at: 3.8, shot: { eye: [-1.8, 1.62, -2.8], at: [-0.3, 1.48, -0.8] }, fov: 35, ease: 'cut' },
    { at: 7.4, shot: { eye: [-1.8, 1.58, 2.5], at: [-1.3, 1.48, 4.8] }, fov: 35, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: HALL_SPAWN, facing: Math.PI, clip: 'idle', lookAt: 'elder' },
    { at: 3.8, actor: 'player', pos: HALL_SPAWN, facing: Math.PI, clip: 'idle', lookAt: 'eli' },
    { at: 7.4, actor: 'player', pos: HALL_SPAWN, facing: Math.PI, clip: 'idle', lookAt: 'lucy' },
    { at: 0, actor: 'elder', pos: vec(0.6, -3.6), facing: 0, clip: 'talk' },
    { at: 3.6, actor: 'elder', pos: vec(0.6, -3.6), facing: 0, clip: 'idle', lookAt: 'eli' },
    { at: 0, actor: 'eli', pos: vec(-0.3, -0.8), facing: Math.PI, clip: 'idle', lookAt: 'elder' },
    { at: 3.8, actor: 'eli', pos: vec(-0.3, -0.8), facing: Math.PI, clip: 'talk' },
    { at: 7.2, actor: 'eli', pos: vec(-0.3, -0.8), facing: Math.PI, clip: 'idle' },
    { at: 0, actor: 'lucy', pos: vec(-1.3, 4.8), facing: Math.PI, clip: 'idle', lookAt: 'eli' },
    { at: 7.4, actor: 'lucy', pos: vec(-1.3, 4.8), facing: Math.PI, clip: 'talk', lookAt: 'player' },
    { at: 10.4, actor: 'lucy', pos: vec(-1.3, 4.8), facing: Math.PI, clip: 'idle', lookAt: 'eli' },
    { at: 0, actor: 'ashby', pos: vec(2.7, 3.4), facing: -2.4, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.3,
      speaker: 'Elder from Nenana',
      text: 'Judge Wickersham told us to take allotments. We have been filling out his papers for fifty years.',
    },
    {
      at: 4.0,
      duration: 3.2,
      speaker: N.eli,
      text: 'Our fish camp, the vanished application, the ban keeping us off our grandfather’s ground.',
    },
    {
      at: 7.6,
      duration: 2.8,
      speaker: N.lucy,
      text: 'Stand at the back wall and listen. This is their room.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: HALL_SPAWN,
    playerFacing: Math.PI,
  },
}

// 9. After the Chiefs meeting — Wade spoke up (a2_chiefs_spoke in hall).
export const a2ChiefsSpoke: CutsceneSpec = {
  id: 'a2_chiefs_spoke_cut',
  space: 'hall',
  duration: 6.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-3.6, 1.62, 3.4], at: [-1.3, 1.48, 4.8] }, fov: 35 },
    { at: 3.0, shot: { eye: [-3.2, 1.58, 3.8], at: [-1.3, 1.48, 4.8] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: HALL_DOOR_AT, facing: angleTo(HALL_DOOR_AT, vec(-1.3, 4.8)), clip: 'idle', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: vec(-1.3, 4.8), facing: angleTo(vec(-1.3, 4.8), HALL_DOOR_AT), clip: 'talk', lookAt: 'player' },
    { at: 5.8, actor: 'lucy', pos: vec(-1.3, 4.8), facing: angleTo(vec(-1.3, 4.8), HALL_DOOR_AT), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: N.lucy,
      text: "That wasn't your turn. Eli has waited years to say that in that room.",
    },
    {
      at: 3.3,
      duration: 2.5,
      speaker: N.lucy,
      text: 'You stood up and made it about the airman.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: HALL_DOOR_AT,
    playerFacing: Math.PI,
  },
}

// 10. After the Chiefs meeting — listened or slipped out (a2_chiefs_after in hall).
export const a2ChiefsAfter: CutsceneSpec = {
  id: 'a2_chiefs_after_cut',
  space: 'hall',
  duration: 6.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.2, 1.65, -1.2], at: [URN.x, 1.35, URN.z] }, fov: 36 },
    { at: 3.0, shot: { eye: [-3.2, 1.62, 3.6], at: [-1.3, 1.48, 4.8] }, fov: 35, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: HALL_SPAWN, facing: Math.PI, clip: 'idle', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: vec(-1.3, 4.8), facing: Math.PI, clip: 'idle' },
    { at: 3.0, actor: 'lucy', pos: vec(-1.3, 4.8), facing: 0, clip: 'talk' },
    { at: 5.8, actor: 'lucy', pos: vec(-1.3, 4.8), facing: 0, clip: 'idle' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.5,
      speaker: N.wade,
      text: 'The room breaks up around the coffee urn. Nobody rushes out.',
    },
    {
      at: 3.2,
      duration: 2.6,
      speaker: N.lucy,
      text: `${N.ashby} has been good to us. She watches the door he went out.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: HALL_SPAWN,
    playerFacing: Math.PI,
  },
}

// 11. The Major's Office ask (a2_co_ask in kitchen).
export const a2CoAskTable: CutsceneSpec = {
  id: 'a2_co_ask_table',
  space: 'kitchen',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.4, 1.55, -0.8], at: [LUCY_KITCHEN.x, 1.25, LUCY_KITCHEN.z] }, fov: 36 },
    { at: 3.6, shot: { eye: [-0.8, 1.48, -0.3], at: [LUCY_KITCHEN.x, 1.28, LUCY_KITCHEN.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: KITCHEN_STAND, facing: angleTo(KITCHEN_STAND, LUCY_KITCHEN), clip: 'idle', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
    { at: 7.0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.4,
      speaker: N.lucy,
      text: `Every report ${N.owenShort} filed went across ${N.co}'s desk. He keeps a locked cabinet.`,
    },
    {
      at: 3.9,
      duration: 3.1,
      speaker: N.lucy,
      text: "I'm not asking you to steal. I'm asking you to look.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: KITCHEN_STAND,
    playerFacing: angleTo(KITCHEN_STAND, TABLE_AT),
  },
}

// 12. The Airstrip (a2_curly in strip): Curly tying the backward yellow bowline and offering steak.
export const a2CurlyStrip: CutsceneSpec = {
  id: 'a2_curly_strip',
  space: 'strip',
  duration: 7.2,
  skippable: true,
  camera: [
    { at: 0, shot: TIE_SHOT, fov: 34 },
    { at: 3.2, shot: { eye: [-1.8, 1.65, 4.6], at: [CURLY_AT.x, 1.45, CURLY_AT.z] }, fov: 36, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CURLY_STAND, facing: angleTo(CURLY_STAND, CURLY_AT), clip: 'idle', lookAt: [POST_AT.x, 0.8, POST_AT.z] },
    { at: 3.2, actor: 'player', pos: CURLY_STAND, facing: angleTo(CURLY_STAND, CURLY_AT), clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: 'curly', pos: CURLY_AT, facing: Math.PI / 2, clip: 'idle', lookAt: [POST_AT.x, 0.8, POST_AT.z] },
    { at: 3.2, actor: 'curly', pos: CURLY_AT, facing: angleTo(CURLY_AT, CURLY_STAND), clip: 'talk', lookAt: 'player' },
    { at: 6.8, actor: 'curly', pos: CURLY_AT, facing: angleTo(CURLY_AT, CURLY_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.7,
      speaker: N.wade,
      text: 'Yellow braided line, tied backward without looking, tail outside the loop.',
    },
    {
      at: 3.4,
      duration: 3.4,
      speaker: N.curlyShort,
      text: `${N.wade}! Come by Saturday, we'll get a steak. My treat. Money's good this year.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: CURLY_STAND,
    playerFacing: angleTo(CURLY_STAND, CURLY_AT),
  },
}

// 13. Steak at the Pan (a2_steak in steak): Curly's roll of twenties and casual mention of Owen.
export const a2SteakPan: CutsceneSpec = {
  id: 'a2_steak_pan',
  space: 'steak',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.4, 1.5, 1.9], at: [BOOTH_AT.x, 1.15, BOOTH_AT.z - 0.3] }, fov: 36 },
    { at: 3.6, shot: { eye: [2.7, 1.42, 1.3], at: [CURLY_BOOTH.x, 1.25, CURLY_BOOTH.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: STEAK_STAND, facing: angleTo(STEAK_STAND, CURLY_BOOTH), clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: 'curly', pos: CURLY_BOOTH, facing: 0, activity: 'sit', lookAt: 'player' },
    { at: 7.0, actor: 'curly', pos: CURLY_BOOTH, facing: 0, activity: 'sit', lookAt: 'player' },
    { at: 0, actor: 'hank', pos: vec(-1.5, -4.0), facing: 0, clip: 'idle', lookAt: 'curly' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.2,
      speaker: N.curlyShort,
      text: "Two T-bones on me. I'm buying a boat in Texas before next winter.",
    },
    {
      at: 3.8,
      duration: 3.2,
      speaker: N.curlyShort,
      text: `${N.owenShort} was a good man. Shame what the water did.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: STEAK_STAND,
    playerFacing: angleTo(STEAK_STAND, BOOTH_AT),
    note: 'continue',
  },
}

// 14. Minto — Eli tells it (a2_minto in kitchen, eliTrust > 0).
export const a2MintoEli: CutsceneSpec = {
  id: 'a2_minto_eli',
  space: 'kitchen',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.4, 1.55, -0.8], at: [ELI_KITCHEN.x, 1.25, ELI_KITCHEN.z] }, fov: 36 },
    { at: 3.6, shot: { eye: [-0.9, 1.48, -0.3], at: [ELI_KITCHEN.x, 1.25, ELI_KITCHEN.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: KITCHEN_STAND, facing: angleTo(KITCHEN_STAND, ELI_KITCHEN), clip: 'idle', lookAt: 'eli' },
    { at: 0, actor: 'eli', pos: ELI_KITCHEN, facing: -Math.PI / 2, activity: 'sit', lookAt: 'player' },
    { at: 7.0, actor: 'eli', pos: ELI_KITCHEN, facing: -Math.PI / 2, activity: 'sit', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'eli' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.3,
      speaker: N.eli,
      text: 'Eleven statements from the elders in Minto. Each one signed, or marked with two witnesses.',
    },
    {
      at: 3.8,
      duration: 3.2,
      speaker: N.eli,
      text: 'The land office says the first application got lost. So we file a new one.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: KITCHEN_STAND,
    playerFacing: angleTo(KITCHEN_STAND, TABLE_AT),
    note: 'leave',
  },
}

// 15. Minto — Lucy tells it while Eli checks her typing (a2_minto in kitchen, eliTrust <= 0).
export const a2MintoLucy: CutsceneSpec = {
  id: 'a2_minto_lucy',
  space: 'kitchen',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.4, 1.55, -0.8], at: [LUCY_KITCHEN.x, 1.25, LUCY_KITCHEN.z] }, fov: 36 },
    { at: 3.6, shot: { eye: [-0.9, 1.48, -0.3], at: [ELI_KITCHEN.x, 1.25, ELI_KITCHEN.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: KITCHEN_STAND, facing: angleTo(KITCHEN_STAND, LUCY_KITCHEN), clip: 'idle', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
    { at: 7.0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'eli' },
    { at: 0, actor: 'eli', pos: ELI_KITCHEN, facing: -Math.PI / 2, activity: 'sit', lookAt: [TABLE_AT.x, 0.8, TABLE_AT.z] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.3,
      speaker: N.lucy,
      text: `${N.eli} rode the last barge to Minto. Eleven elders signed statements about our fish camp.`,
    },
    {
      at: 3.8,
      duration: 3.2,
      speaker: N.lucy,
      text: 'The land office says the first application got lost. So we file a new one.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: KITCHEN_STAND,
    playerFacing: angleTo(KITCHEN_STAND, TABLE_AT),
    note: 'leave',
  },
}

// 16. Lucy: After Hours (a2_records in records): opening shot in the dark land office.
export const a2RecordsDesk: CutsceneSpec = {
  id: 'a2_records_desk',
  space: 'records',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.8, 1.65, 2.2], at: [RECORDS_DESK_AT.x, 1.28, RECORDS_DESK_AT.z] }, fov: 36 },
    { at: 3.2, shot: { eye: [-1.4, 1.65, 2.6], at: [-4.4, 1.1, 3.8] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: RECORDS_DESK_AT, facing: RECORDS_DESK_FACING, clip: 'idle', lookAt: [-4.05, 1.1, 4.6] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: N.lucy,
      text: 'Lights off since five. The patrol car just made its pass on Second.',
    },
    {
      at: 3.3,
      duration: 2.8,
      speaker: N.lucy,
      text: 'Check the green drawers first, then the old sign-out books on the bottom shelf.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: RECORDS_DESK_AT,
    playerFacing: RECORDS_DESK_FACING,
  },
}

// 17. Lucy: The Key (a2_let_go in letGo): Barnette's card face down and Lucy's ribbon box.
export const a2LetGoDesk: CutsceneSpec = {
  id: 'a2_let_go_desk',
  space: 'letGo',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [0.3, 1.62, 1.35], at: [SUPERVISOR_AT.x, 1.38, SUPERVISOR_AT.z] }, fov: 40 },
    { at: 3.6, shot: { eye: [1.6, 1.58, 1.4], at: [-0.2, 1.1, 2.0] }, fov: 35, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: LET_GO_STAND, facing: angleTo(LET_GO_STAND, SUPERVISOR_AT), clip: 'idle', lookAt: 'supervisor' },
    { at: 0, actor: 'supervisor', pos: SUPERVISOR_AT, facing: Math.PI / 2, clip: 'talk', lookAt: 'player' },
    { at: 3.4, actor: 'supervisor', pos: SUPERVISOR_AT, facing: Math.PI / 2, clip: 'idle', lookAt: [-2.5, 0.8, 3.0] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.1,
      speaker: 'Supervisor',
      text: `${N.barnette}'s card is face down on his blotter. He says twice it isn't his decision.`,
    },
    {
      at: 3.8,
      duration: 3.2,
      speaker: N.lucy,
      text: 'Cardigan, pencils, the photograph of fish camp. I lay the back-door key beside the card.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: LET_GO_STAND,
    playerFacing: angleTo(LET_GO_STAND, vec(-0.2, 2.0)),
    note: 'carryHome',
  },
}

// 18. Jake at the base hangar (a2_jake in hangar, Decision 3): Jake warns Wade about Curly.
export const a2JakeHangar: CutsceneSpec = {
  id: 'a2_jake_hangar',
  space: 'hangar',
  duration: 8.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.8, 1.75, 0.8], at: [JAKE_AT.x, 1.65, JAKE_AT.z] }, fov: 36 },
    { at: 4.2, shot: { eye: [-1.4, 1.72, 0.2], at: [JAKE_AT.x, 1.68, JAKE_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: HANGAR_STAND, facing: angleTo(HANGAR_STAND, JAKE_AT), clip: 'idle', lookAt: 'jake' },
    { at: 0, actor: 'jake', pos: JAKE_AT, facing: 0, clip: 'talk', lookAt: 'player' },
    { at: 8.2, actor: 'jake', pos: JAKE_AT, facing: 0, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.7,
      speaker: N.jakeShort,
      text: `${N.curlyShort} got drunk with me Thursday. Said he's got money coming to get out of Alaska for good.`,
    },
    {
      at: 4.3,
      duration: 3.9,
      speaker: N.jakeShort,
      text: "Whoever's paying him won't want him around long. Somebody ought to keep an eye on him.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: HANGAR_STAND,
    playerFacing: angleTo(HANGAR_STAND, JAKE_AT),
  },
}

// 19. Steak Night confrontation (a2_confront in steak): Curly's smile leaves his eyes.
export const a2ConfrontBooth: CutsceneSpec = {
  id: 'a2_confront_booth',
  space: 'steak',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.4, 1.5, 1.8], at: [CURLY_BOOTH.x, 1.25, CURLY_BOOTH.z] }, fov: 35 },
    { at: 3.2, shot: { eye: [2.7, 1.42, 1.2], at: [CURLY_BOOTH.x, 1.28, CURLY_BOOTH.z] }, fov: 33, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: STEAK_STAND, facing: angleTo(STEAK_STAND, CURLY_BOOTH), clip: 'talk', lookAt: 'curly' },
    { at: 2.8, actor: 'player', pos: STEAK_STAND, facing: angleTo(STEAK_STAND, CURLY_BOOTH), clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: 'curly', pos: CURLY_BOOTH, facing: 0, activity: 'sit', lookAt: 'player' },
    { at: 6.0, actor: 'curly', pos: CURLY_BOOTH, facing: 0, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.5,
      speaker: N.wade,
      text: 'Where is the money really coming from, Curly?',
    },
    {
      at: 3.1,
      duration: 2.9,
      speaker: N.curlyShort,
      text: `Texas boys stick together, ${N.wade}. Don't make me wonder about you.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: STEAK_STAND,
    playerFacing: angleTo(STEAK_STAND, BOOTH_AT),
  },
}

// 20. Steak Night — leaned on Curly about the knot (a2_confront_knot in steak).
export const a2ConfrontKnot: CutsceneSpec = {
  id: 'a2_confront_knot_cut',
  space: 'steak',
  duration: 6.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.3, 1.5, 1.2], at: [BOOTH_AT.x, 1.15, BOOTH_AT.z - 0.2] }, fov: 35 },
    { at: 3.2, shot: { eye: [0.6, 1.6, 2.2], at: [BOOTH_AT.x, 1.1, BOOTH_AT.z] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: STEAK_STAND, facing: angleTo(STEAK_STAND, BOOTH_AT), clip: 'idle', lookAt: [BOOTH_AT.x, 1.1, BOOTH_AT.z] },
    { at: 0, actor: 'hank', pos: vec(-1.5, -4.0), facing: 0, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: N.curlyShort,
      text: `Lot of men tie a knot like that, ${N.wade}.`,
    },
    {
      at: 3.3,
      duration: 2.5,
      speaker: N.wade,
      text: 'He picks up the check and leaves before his steak comes.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: STEAK_STAND,
    playerFacing: Math.PI,
    note: 'continue',
  },
}

// 21a-c. Second Avenue (a2_officer in street): the officer reads Wade's heat back to him, tiered by officerTier.
const officerSpec = (id: string, middleLine: string): CutsceneSpec => ({
  id,
  space: 'street',
  duration: 9.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [15.4, 1.72, 62.2], at: [OFFICER_AT.x, 1.5, OFFICER_AT.z] }, fov: 36 },
    { at: 3.4, shot: { eye: [16.2, 1.65, 61.6], at: [OFFICER_AT.x, 1.52, OFFICER_AT.z] }, fov: 34, ease: 'smooth' },
    { at: 7.0, shot: { eye: [15.8, 1.68, 62.0], at: [OFFICER_AT.x, 1.48, OFFICER_AT.z] }, fov: 35, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: STREET_STAND, facing: angleTo(STREET_STAND, OFFICER_AT), clip: 'idle', lookAt: OFFICER },
    { at: 0, actor: OFFICER, pos: OFFICER_AT, facing: -Math.PI / 2, clip: 'talk', lookAt: 'player' },
    { at: 9.4, actor: OFFICER, pos: OFFICER_AT, facing: -Math.PI / 2, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: N.cop,
      text: `${N.wadeLast}. The line on the geologist was cut on both sides. Neither of you asked where the middle went.`,
    },
    {
      at: 3.5,
      duration: 3.3,
      speaker: N.cop,
      text: middleLine,
    },
    {
      at: 7.0,
      duration: 2.5,
      speaker: N.cop,
      text: `And don't buy me a coffee. I gave ${N.curlyShort} his twenty back.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: STREET_STAND,
    playerFacing: Math.PI / 2,
    note: 'walkOn',
  },
})

export const a2OfficerCurious = officerSpec(
  'a2_officer_curious',
  "Clean sheet, yet every place that geologist's business turns up, there you are. Curious isn't a charge.",
)

export const a2OfficerCounting = officerSpec(
  'a2_officer_counting',
  `${N.barnette} has your name in his notebook. I'm only telling you somebody can count.`,
)

export const a2OfficerHanging = officerSpec(
  'a2_officer_hanging',
  `You're making yourself easy to hang, ${N.wadeLast}. A case ${N.barnette} can't bury needs you standing in court.`,
)

// 22. The Flight (a2_flight in kitchen): December 12th date set.
export const a2FlightDate: CutsceneSpec = {
  id: 'a2_flight_date',
  space: 'kitchen',
  duration: 7.0,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.4, 1.55, -0.8], at: [LUCY_KITCHEN.x, 1.25, LUCY_KITCHEN.z] }, fov: 36 },
    { at: 3.4, shot: { eye: [-0.8, 1.48, -0.3], at: [LUCY_KITCHEN.x, 1.28, LUCY_KITCHEN.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: KITCHEN_STAND, facing: angleTo(KITCHEN_STAND, LUCY_KITCHEN), clip: 'idle', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
    { at: 6.6, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.2,
      speaker: N.lucy,
      text: `The skis are on. ${N.jakeShort} flies me to ${N.owenShort}'s camp the first clear week: December 12th.`,
    },
    {
      at: 3.7,
      duration: 2.9,
      speaker: N.lucy,
      text: `Only three people know: ${N.eli}, ${N.jakeShort}, and you.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: KITCHEN_STAND,
    playerFacing: angleTo(KITCHEN_STAND, TABLE_AT),
    note: 'writeMama',
  },
}

// 23a-b. Before the Dark (a2_heat in highway): Barnette's stop vs quiet turnout.
export const a2HeatBarnette: CutsceneSpec = {
  id: 'a2_heat_barnette',
  space: 'highway',
  duration: 7.0,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.4, 1.72, -16.8], at: [WINDOW_AT.x, 1.48, WINDOW_AT.z] }, fov: 36 },
    { at: 3.6, shot: { eye: [3.2, 1.68, -17.4], at: [HIGHWAY_SEAT.x, 1.42, HIGHWAY_SEAT.z - 2.0] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: HIGHWAY_SEAT, y: CAB_FLOOR, facing: Math.PI, activity: 'sit', lookAt: 'barnette' },
    { at: 0, actor: 'barnette', pos: WINDOW_AT, facing: Math.PI / 2, clip: 'talk', lookAt: 'player' },
    { at: 6.6, actor: 'barnette', pos: WINDOW_AT, facing: Math.PI / 2, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.3,
      speaker: N.barnette,
      text: `Dead taillight. You and Boone and ${N.eli}'s sister—I'm watching all three of you.`,
    },
    {
      at: 3.8,
      duration: 2.8,
      speaker: N.wade,
      text: 'December is coming. Four hours of sun. Lie low, keep digging, or stop at the café.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: HIGHWAY_SEAT,
    playerFacing: Math.PI,
  },
}

export const a2HeatQuiet: CutsceneSpec = {
  id: 'a2_heat_quiet',
  space: 'highway',
  duration: 5.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.6, 1.85, -15.4], at: [TURNOUT.x, 1.3, TURNOUT.z - 4.0] }, fov: 38 },
    { at: 2.8, shot: { eye: [3.4, 1.72, -16.8], at: [HIGHWAY_SEAT.x, 1.4, HIGHWAY_SEAT.z - 1.5] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: HIGHWAY_SEAT, y: CAB_FLOOR, facing: Math.PI, activity: 'sit' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.4,
      speaker: N.wade,
      text: 'December is coming. The sun is barely up for four hours.',
    },
    {
      at: 2.9,
      duration: 2.2,
      speaker: N.wade,
      text: 'Lie low until the flight, keep digging, or stop by Dottie’s café.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: HIGHWAY_SEAT,
    playerFacing: Math.PI,
  },
}

// 24a-b. Dottie's Café gossip visits (a2_co_gossip, a2_heat_gossip in cafe).
const cafeSpec = (id: string, secondLine: string): CutsceneSpec => ({
  id,
  space: 'cafe',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.8, 1.58, 0.2], at: [DOTTIE_AT.x, 1.42, DOTTIE_AT.z] }, fov: 36 },
    { at: 3.2, shot: { eye: [-1.2, 1.52, 0.5], at: [DOTTIE_AT.x, 1.45, DOTTIE_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CAFE_STAND, facing: angleTo(CAFE_STAND, DOTTIE_AT), clip: 'idle', lookAt: 'dottie' },
    { at: 0, actor: 'dottie', pos: DOTTIE_AT, facing: Math.PI, clip: 'talk', lookAt: 'player' },
    { at: 6.0, actor: 'dottie', pos: DOTTIE_AT, facing: Math.PI, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: N.gossipShort,
      text: 'Coffee’s already poured, airman. Sit down before you freeze the door shut.',
    },
    {
      at: 3.3,
      duration: 2.8,
      speaker: N.gossipShort,
      text: secondLine,
    },
  ],
  cues: [],
  handoff: {
    playerPos: CAFE_STAND,
    playerFacing: angleTo(CAFE_STAND, CAFE_STOOL),
  },
})

export const a2CafeCo = cafeSpec(
  'a2_cafe_co',
  'People on Second talk when they think nobody is listening. Decide what you do tonight.',
)

export const a2CafeHeat = cafeSpec(
  'a2_cafe_heat',
  'Town remembers who has been asking around. Quiet gigs or keep digging—up to you.',
)

export const ACT2_CUTSCENES: readonly CutsceneSpec[] = [
  a2MajorOffice,
  a2PhotosAsk,
  a2PhotosCounter,
  a2PhotosDrawers,
  a2HotelAsk,
  a2HotelHeard,
  a2HotelPieces,
  a2ChiefsMeeting,
  a2ChiefsSpoke,
  a2ChiefsAfter,
  a2CoAskTable,
  a2CurlyStrip,
  a2SteakPan,
  a2MintoEli,
  a2MintoLucy,
  a2RecordsDesk,
  a2LetGoDesk,
  a2JakeHangar,
  a2ConfrontBooth,
  a2ConfrontKnot,
  a2OfficerCurious,
  a2OfficerCounting,
  a2OfficerHanging,
  a2FlightDate,
  a2HeatBarnette,
  a2HeatQuiet,
  a2CafeCo,
  a2CafeHeat,
]

// Cutscene triggered automatically upon arriving at an Act 2 scene/space.
export const act2ArrivalCutscene = (space: SpaceId, story: State): string | undefined => {
  if (space === 'hotelBar') {
    if (story.scene === 'a2_hotel_heard') return a2HotelHeard.id
    if (story.scene === 'a2_hotel_pieces') return a2HotelPieces.id
  }
  if (space === 'hall') {
    if (story.scene === 'a2_chiefs') return a2ChiefsMeeting.id
    if (story.scene === 'a2_chiefs_spoke') return a2ChiefsSpoke.id
    if (story.scene === 'a2_chiefs_after') return a2ChiefsAfter.id
  }
  if (space === 'steak' && story.scene === 'a2_confront_knot') return a2ConfrontKnot.id
  if (space === 'records' && story.scene === 'a2_records') return a2RecordsDesk.id
  return undefined
}

// Cutscene triggered when interacting with an Act 2 intro spot (or finishing the highway drive stage).
export const act2SpotCutscene = (space: SpaceId, story: State, spotId: string, labMethod?: string): string | undefined => {
  if (space === 'eielson') {
    if (story.scene === 'a2_major' && spotId === 'major') return a2MajorOffice.id
    if (story.scene === 'a2_photos' && spotId === 'recordsWay') return a2PhotosCounter.id
    if ((story.scene === 'a2_photos_files' || story.scene === 'a2_photos_night') && spotId === 'drawers' && !labMethod) return a2PhotosDrawers.id
  }
  if (space === 'kitchen' && spotId === 'table') {
    if (story.scene === 'a2_photos') return a2PhotosAsk.id
    if (story.scene === 'a2_hotel') return a2HotelAsk.id
    if (story.scene === 'a2_co_ask') return a2CoAskTable.id
    if (story.scene === 'a2_minto') return story.eliTrust > 0 ? a2MintoEli.id : a2MintoLucy.id
    if (story.scene === 'a2_flight') return a2FlightDate.id
  }
  if (space === 'strip' && story.scene === 'a2_curly' && spotId === 'curly') return a2CurlyStrip.id
  if (space === 'steak' && spotId === 'booth') {
    if (story.scene === 'a2_steak') return a2SteakPan.id
    if (story.scene === 'a2_confront') return a2ConfrontBooth.id
    if (story.scene === 'a2_confront_knot') return a2ConfrontKnot.id
  }
  if (space === 'hangar' && story.scene === 'a2_jake' && spotId === 'jake') return a2JakeHangar.id
  if (space === 'street' && story.scene === 'a2_officer' && spotId === OFFICER) {
    const tier = officerTier(story)
    return tier === 'curious' ? a2OfficerCurious.id : tier === 'counting' ? a2OfficerCounting.id : a2OfficerHanging.id
  }
  if (space === 'letGo' && story.scene === 'a2_let_go' && spotId === 'herDesk') return a2LetGoDesk.id
  if (space === 'cafe' && spotId === 'counter') {
    if (story.scene === 'a2_co_gossip') return a2CafeCo.id
    if (story.scene === 'a2_heat_gossip') return a2CafeHeat.id
  }
  if (space === 'highway' && story.scene === 'a2_heat' && spotId === 'wheel') {
    return barnetteStops(story) ? a2HeatBarnette.id : a2HeatQuiet.id
  }
  return undefined
}
