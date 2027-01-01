import type { CacheSpot, NightSignal, State } from '../../../text-game/src/types.ts'
import { nightSignal } from '../../../text-game/src/logic.ts'
import { N } from '../../../text-game/src/names.ts'
import { digLabels } from '../../../text-game/src/scenes/act3.ts'
import type { CutsceneSpec } from '../cutscene.ts'
import type { SpaceId } from '../levels.ts'
import { angleTo, vec } from '../world.ts'
import { JAKE_AT as CAMP_JAKE_AT, SPAWN as CAMP_SPAWN } from '../owensCamp.ts'
import { COME_TO, COME_TO_FACING, FIRE_AT } from '../engineOut.ts'
import { DOWN_AT } from '../brokenArm.ts'
import { CLUE_SHOTS, JAKE_SPOT as WRECK_JAKE_SPOT, LUCY_AT as WRECK_LUCY_AT, STAND_AT as WRECK_STAND_AT, WADE_SPAWN } from '../wreck.ts'
import { ROUTES, SLOPE_TOP, WRECK as SKI_WRECK, heightAt, startOf } from '../skiing.ts'
import { ELI_LOT_AT, ELI_WARD_AT } from '../winterHospital.ts'
import { BARNETTE_AT, BOW_AT, CURLY_AT as CABIN_CURLY_AT, OFFICER_AT as CABIN_OFFICER_AT, variantOf } from '../huntingCabin.ts'
import { BENCH_AT, LINE_MATCH_SHOT, OFFICER_AT as HANGAR_OFFICER_AT } from '../curlysHangar.ts'
import { DOTTIE_AT, WADE_STOOL as CAFE_STOOL } from '../dottiesCafe.ts'
import { FLOOR as EIELSON_FLOOR } from '../eielson.ts'
import { DOOR_SPOT as RASH_DOOR_SPOT, UP_AT as RASH_UP_AT } from '../rashNight.ts'
import { TABLE_AT } from '../kitchen.ts'
import { OFFICER } from '../officerStop.ts'

// Staged Act 3 cutscenes (#590), replacing modal #panel decision boxes across owensCamp, wreck, search, hospital,
// hospitalLot, huntingCabin, curlysHangar, cafe (a3_rash_gossip), rashBarracks, tollivers, winterKitchen, barracks,
// and post while keeping text-game/src/scenes/act3.ts as plot canon.

const CAMP_BOARD_STAND = vec(CAMP_JAKE_AT.x + 1.1, CAMP_JAKE_AT.z - 1.1)

const WRECK_JAKE_AT = vec(WRECK_JAKE_SPOT.x, WRECK_JAKE_SPOT.z)
const WRECK_JAKE_STAND = WRECK_STAND_AT.jake

const RIDGE_START = startOf('ridge')
const RIDGE_Y = heightAt(RIDGE_START.at)
const SKI_SMELL_POS = vec(ROUTES.ridge[3]![0], ROUTES.ridge[3]![1])
const SKI_SMELL_Y = heightAt(SKI_SMELL_POS)

const WARD_STAND = vec(ELI_WARD_AT.x - 0.6, ELI_WARD_AT.z + 1.1)
const LOT_STAND = vec(ELI_LOT_AT.x - 0.8, ELI_LOT_AT.z - 1.2)

const CABIN_STAND = vec(0.2, 1.0)
const HANGAR_STAND = vec(-0.45, -1.6)
const CAFE_STAND = vec(-0.2, 0.8)

const RASH_DOOR_STAND = vec(RASH_DOOR_SPOT.x, RASH_DOOR_SPOT.z + 0.6)
const RUNNER_AT = vec(86, -54.8)

const OFFICE_WADE = vec(-38.8, -3.2)
const OFFICE_LUCY = vec(-37.8, 0.3)
const CABIN_WADE = vec(40, -2.2)
const CABIN_LUCY = vec(40.8, 1.2)
const HOUSE_WADE = vec(0, -0.8)
const HOUSE_LUCY = vec(-2.4, -1.6)

const WINTER_KITCHEN_STAND = vec(-0.5, -0.1)
const LUCY_KITCHEN = vec(TABLE_AT.x + 0.2, TABLE_AT.z + 0.75)

const BARRACKS_STAND = vec(84.4, -49.0)
const POST_DESK = vec(0, -0.8)
const POST_BARNETTE = vec(POST_DESK.x, POST_DESK.z - 0.9)
const POST_STAND = vec(0.2, 0.7)

// 1a-c. Owen's camp wrong first dig (a3_wrong_spot in owensCamp): Lucy rereads Owen's second letter with mitts off.
const wrongSpotSpec = (cache: CacheSpot): CutsceneSpec => ({
  id: `a3_wrong_spot_${cache}`,
  space: 'owensCamp',
  duration: 6.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [0.2, 2.0, 5.8], at: [0.5, 1.2, 3.6] }, fov: 36 },
    { at: 3.1, shot: { eye: [-0.4, 1.85, 5.2], at: [0.5, 1.15, 3.8] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: vec(0.5, 4.0), facing: Math.PI, clip: 'idle' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.7,
      speaker: N.lucy,
      text: "Nothing. Fingers going white. Twenty minutes I didn't have.",
    },
    {
      at: 3.2,
      duration: 2.7,
      speaker: `${N.owenShort}'s letter`,
      text: digLabels[cache],
    },
  ],
  cues: [],
  handoff: {
    playerPos: vec(0.5, 4.0),
    playerFacing: Math.PI,
  },
})

export const a3WrongSpotStove = wrongSpotSpec('stove')
export const a3WrongSpotCache = wrongSpotSpec('cache')
export const a3WrongSpotMarker = wrongSpotSpec('marker')

// 2. Owen's camp bundle found (a3_found in owensCamp): Lucy boards Jake's ski plane into the last of the light.
export const a3FoundBoard: CutsceneSpec = {
  id: 'a3_found_board',
  space: 'owensCamp',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-5.2, 1.9, 5.8], at: [CAMP_JAKE_AT.x, 1.55, CAMP_JAKE_AT.z] }, fov: 36 },
    { at: 3.2, shot: { eye: [-5.8, 1.85, 6.4], at: [CAMP_JAKE_AT.x - 0.8, 1.4, CAMP_JAKE_AT.z + 1.2] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CAMP_BOARD_STAND, facing: angleTo(CAMP_BOARD_STAND, CAMP_JAKE_AT), clip: 'idle', lookAt: 'jake' },
    { at: 0, actor: 'jake', pos: CAMP_JAKE_AT, facing: angleTo(CAMP_JAKE_AT, CAMP_BOARD_STAND), clip: 'talk', lookAt: 'player' },
    { at: 6.0, actor: 'jake', pos: CAMP_JAKE_AT, facing: angleTo(CAMP_JAKE_AT, CAMP_BOARD_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: N.lucy,
      text: "Notebooks, claim maps, and four reels of tape in Owen's hand. Inside my parka.",
    },
    {
      at: 3.5,
      duration: 2.5,
      speaker: N.jakeShort,
      text: "Engine's warm. Climb in before the last of the light goes.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: CAMP_SPAWN,
    playerFacing: angleTo(CAMP_SPAWN, CAMP_JAKE_AT),
    note: 'home',
  },
}

// 3. Engine out come-to (a3_crash in wreck): Lucy comes to in the snow beside the overturned cabin.
export const a3CrashComeTo: CutsceneSpec = {
  id: 'a3_crash_come_to',
  space: 'wreck',
  duration: 6.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [2.6, 1.75, 3.6], at: [WRECK_JAKE_AT.x - 0.4, 0.9, WRECK_JAKE_AT.z - 0.4] }, fov: 36 },
    { at: 3.4, shot: { eye: [-1.8, 1.85, 4.4], at: [FIRE_AT.x, 0.8, FIRE_AT.z] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: COME_TO, facing: COME_TO_FACING, clip: 'idle', lookAt: 'jake' },
    { at: 0, actor: 'jake', pos: WRECK_JAKE_AT, facing: Math.PI, activity: 'sit' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.1,
      speaker: N.lucy,
      text: `${N.jakeShort} is pinned and bleeding. The cabin is on its side.`,
    },
    {
      at: 3.6,
      duration: 2.9,
      speaker: N.lucy,
      text: 'Dark for the next eighteen hours. Fire first, or get him free first.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: COME_TO,
    playerFacing: COME_TO_FACING,
  },
}

// 4a-c. Wade: The Search ridge split (a3_search in search), keyed by nightSignal(state).
const searchSpec = (signal: NightSignal, signalLine: string): CutsceneSpec => ({
  id: `a3_search_${signal === 'stampX' ? 'stamp_x' : signal === 'saveFire' ? 'save_fire' : 'smoke'}`,
  space: 'search',
  duration: 6.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [RIDGE_START.at.x + 3.0, RIDGE_Y + 2.4, RIDGE_START.at.z + 4.8], at: [RIDGE_START.at.x, RIDGE_Y + 1.2, RIDGE_START.at.z - 12] }, fov: 38 },
    { at: 3.4, shot: { eye: [RIDGE_START.at.x + 4.2, RIDGE_Y + 2.8, RIDGE_START.at.z + 3.6], at: [0, 8, -120] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: RIDGE_START.at, y: RIDGE_Y, facing: RIDGE_START.facing, clip: 'idle' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: N.wade,
      text: signalLine,
    },
    {
      at: 3.5,
      duration: 2.9,
      speaker: N.wade,
      text: 'The team splits up. Take the long ridge downhill, or climb the creek drainage.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: RIDGE_START.at,
    playerFacing: RIDGE_START.facing,
  },
})

export const a3SearchSmoke = searchSpec(
  'smoke',
  'A straight black column of smoke stands over the spruce to the north.',
)
export const a3SearchStampX = searchSpec(
  'stampX',
  'Overhead a spotter plane works the drainages, back and forth, finding nothing yet.',
)
export const a3SearchSaveFire = searchSpec(
  'saveFire',
  'No smoke, no sign. Just spruce, grey light, and frozen creek beds.',
)

// 5a-c. First smell of smoke on skis (a3_ski_down / a3_ski_up in search), keyed by nightSignal(state).
const skiSmellSpec = (signal: NightSignal, smellLine: string): CutsceneSpec => ({
  id: `a3_ski_${signal === 'stampX' ? 'stamp_x' : signal === 'saveFire' ? 'save_fire' : 'smoke'}`,
  space: 'search',
  duration: 4.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [SKI_SMELL_POS.x + 3.0, SKI_SMELL_Y + 2.2, SKI_SMELL_POS.z + 5.0], at: [SKI_WRECK.x, 4.0, SKI_WRECK.z] }, fov: 36 },
    { at: 2.4, shot: { eye: [SLOPE_TOP.x + 2.0, 2.2, SLOPE_TOP.z + 18.0], at: [SKI_WRECK.x, 3.5, SKI_WRECK.z] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: SKI_SMELL_POS, y: SKI_SMELL_Y, facing: angleTo(SKI_SMELL_POS, SLOPE_TOP), clip: 'idle' },
  ],
  lines: [
    {
      at: 0.25,
      duration: 2.1,
      speaker: N.wade,
      text: 'Your toes go numb and stay that way.',
    },
    {
      at: 2.5,
      duration: 2.0,
      speaker: N.wade,
      text: smellLine,
    },
  ],
  cues: [],
  handoff: {
    playerPos: SKI_SMELL_POS,
    playerFacing: angleTo(SKI_SMELL_POS, SLOPE_TOP),
  },
})

export const a3SkiSmoke = skiSmellSpec('smoke', 'The black column is close now, and you smell woodsmoke.')
export const a3SkiStampX = skiSmellSpec('stampX', 'The spotter plane banks and circles one slope. Under it, smoke.')
export const a3SkiSaveFire = skiSmellSpec('saveFire', 'Then you smell it—just a thin thread of smoke, close.')

// 6. The broken arm yell (a3_arm in wreck): Wade sitting against the fuselage after the fall.
export const a3ArmYell: CutsceneSpec = {
  id: 'a3_arm_yell',
  space: 'wreck',
  duration: 5.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-3.6, 1.9, 3.6], at: [DOWN_AT.x, 0.75, DOWN_AT.z] }, fov: 35 },
    { at: 2.6, shot: { eye: [-3.2, 1.75, 3.0], at: [-0.2, 1.15, -0.6] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: DOWN_AT, facing: 0, activity: 'sit', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: vec(-0.2, -0.6), y: 0.6, facing: 0, clip: 'talk', lookAt: 'player' },
    { at: 5.0, actor: 'lucy', pos: vec(-0.2, -0.6), y: 0.6, facing: 0, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.2,
      speaker: N.wade,
      text: 'A crack like green wood. Then you feel it.',
    },
    {
      at: 2.7,
      duration: 2.3,
      speaker: N.lucy,
      text: "Stay still, Wade. I told you I can climb out myself.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: DOWN_AT,
    playerFacing: 0,
    note: 'yell',
  },
}

// 7a-c. One-handed engine clue close-ups (a3_wreck in wreck): hardware only, never naming the conclusion.
const clueSpec = (id: string, clue: 'fuelCap' | 'sumpBowl' | 'sumpDrain', line: string): CutsceneSpec => ({
  id,
  space: 'wreck',
  duration: 3.6,
  skippable: true,
  camera: [
    { at: 0, shot: CLUE_SHOTS[clue], fov: 34 },
  ],
  actors: [
    { at: 0, actor: 'player', pos: WRECK_STAND_AT[clue], facing: angleTo(WRECK_STAND_AT[clue], vec(CLUE_SHOTS[clue].at[0], CLUE_SHOTS[clue].at[2])), clip: 'idle' },
  ],
  lines: [
    {
      at: 0.25,
      duration: 3.1,
      speaker: N.wade,
      text: line,
    },
  ],
  cues: [],
  handoff: {
    playerPos: WRECK_STAND_AT[clue],
    playerFacing: angleTo(WRECK_STAND_AT[clue], vec(CLUE_SHOTS[clue].at[0], CLUE_SHOTS[clue].at[2])),
  },
})

export const a3WreckFuelCap = clueSpec(
  'a3_wreck_fuel_cap',
  'fuelCap',
  'The rubber gasket is parted clean through, a fresh cut edge across the lip.',
)
export const a3WreckSumpBowl = clueSpec(
  'a3_wreck_sump_bowl',
  'sumpBowl',
  'The glass sump bowl is packed solid with clear ice.',
)
export const a3WreckSumpDrain = clueSpec(
  'a3_wreck_sump_drain',
  'sumpDrain',
  'A sliver of spruce is wedged into the drain port, a turn of thin wire holding it flush.',
)

// 8. Jake by the fire after examining all three clues (a3_wreck in wreck).
export const a3WreckJake: CutsceneSpec = {
  id: 'a3_wreck_jake',
  space: 'wreck',
  duration: 6.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.4, 1.55, 2.8], at: [WRECK_JAKE_AT.x, 0.95, WRECK_JAKE_AT.z] }, fov: 35 },
    { at: 3.4, shot: { eye: [-0.8, 1.62, 3.2], at: [WRECK_LUCY_AT.x, 1.35, WRECK_LUCY_AT.z] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: WRECK_JAKE_STAND, facing: angleTo(WRECK_JAKE_STAND, WRECK_JAKE_AT), clip: 'idle', lookAt: 'jake' },
    { at: 0, actor: 'jake', pos: WRECK_JAKE_AT, facing: Math.PI, activity: 'sit', lookAt: 'player' },
    { at: 0, actor: 'lucy', pos: WRECK_LUCY_AT, facing: angleTo(WRECK_LUCY_AT, WADE_SPAWN), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.1,
      speaker: N.jakeShort,
      text: `I drained those sumps, I swear I did. Uncle ${N.tolliverFirst} will never let me forget it.`,
    },
    {
      at: 3.6,
      duration: 2.9,
      speaker: N.wade,
      text: "Somebody plugged that drain. Wake him and show him, or keep it until you know who.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: WRECK_JAKE_STAND,
    playerFacing: angleTo(WRECK_JAKE_STAND, WRECK_JAKE_AT),
  },
}

// 9a-b. Back in Town at St. Joseph's ward (a3_home in hospital): leaked flight date vs clean.
const homeWardSpec = (id: string, line1: string, line2: string): CutsceneSpec => ({
  id,
  space: 'hospital',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [0.2, 1.65, 1.6], at: [ELI_WARD_AT.x, 1.5, ELI_WARD_AT.z] }, fov: 36 },
    { at: 3.6, shot: { eye: [0.6, 1.6, 1.0], at: [ELI_WARD_AT.x, 1.52, ELI_WARD_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: WARD_STAND, facing: angleTo(WARD_STAND, ELI_WARD_AT), clip: 'idle', lookAt: 'eli' },
    { at: 0, actor: 'eli', pos: ELI_WARD_AT, facing: angleTo(ELI_WARD_AT, WARD_STAND), clip: 'talk', lookAt: 'player' },
    { at: 7.0, actor: 'eli', pos: ELI_WARD_AT, facing: angleTo(ELI_WARD_AT, WARD_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    { at: 0.3, duration: 3.3, speaker: N.eli, text: line1 },
    { at: 3.8, duration: 3.2, speaker: N.eli, text: line2 },
  ],
  cues: [],
  handoff: {
    playerPos: WARD_STAND,
    playerFacing: angleTo(WARD_STAND, ELI_WARD_AT),
  },
})

export const a3HomeLeaked = homeWardSpec(
  'a3_home_leaked',
  "Your Major's staff car was parked by Jake's plane the night before they flew.",
  `Four people knew that date, ${N.wade}. Me, ${N.lucy}, ${N.jakeShort}, and you.`,
)

export const a3HomeClean = homeWardSpec(
  'a3_home_clean',
  `${N.curlyShort} was hanging around ${N.jakeShort}'s plane all week, watching him fuel and load it.`,
  "He knew when it was going. Nobody had to tell him.",
)

// 10a-c. Curly's end at the hunting cabin (a3_curly in huntingCabin): warn, confront, ignore.
export const a3CurlyWarn: CutsceneSpec = {
  id: 'a3_curly_warn',
  space: 'huntingCabin',
  duration: 7.0,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-2.2, 1.75, 2.8], at: [CABIN_CURLY_AT.x + 0.5, 1.45, CABIN_CURLY_AT.z] }, fov: 36 },
    { at: 3.4, shot: { eye: [-2.8, 1.55, 0.8], at: [BOW_AT.x, 0.9, BOW_AT.z] }, fov: 34, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CABIN_STAND, facing: angleTo(CABIN_STAND, CABIN_CURLY_AT), clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: OFFICER, pos: CABIN_OFFICER_AT, facing: angleTo(CABIN_OFFICER_AT, CABIN_CURLY_AT), clip: 'talk', lookAt: 'curly' },
    { at: 6.6, actor: OFFICER, pos: CABIN_OFFICER_AT, facing: angleTo(CABIN_OFFICER_AT, CABIN_CURLY_AT), clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: 'curly', pos: CABIN_CURLY_AT, facing: angleTo(CABIN_CURLY_AT, CABIN_OFFICER_AT), clip: 'idle', lookAt: OFFICER },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: N.cop,
      text: `${N.lucy} brought me ${N.jakeShort}'s tip. Waiting here when he broke in. Nobody hurt.`,
    },
    {
      at: 3.6,
      duration: 3.0,
      speaker: N.cop,
      text: "Stolen hunting bow on the porch—left-handed. Said it was for protection.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: CABIN_STAND,
    playerFacing: angleTo(CABIN_STAND, CABIN_CURLY_AT),
  },
}

export const a3CurlyConfront: CutsceneSpec = {
  id: 'a3_curly_confront',
  space: 'huntingCabin',
  duration: 6.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-2.0, 1.75, 3.2], at: [CABIN_CURLY_AT.x + 0.4, 1.45, CABIN_CURLY_AT.z] }, fov: 36 },
    { at: 3.4, shot: { eye: [-2.8, 1.55, 0.8], at: [BOW_AT.x, 0.9, BOW_AT.z] }, fov: 34, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CABIN_STAND, facing: angleTo(CABIN_STAND, CABIN_CURLY_AT), clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: OFFICER, pos: CABIN_OFFICER_AT, facing: angleTo(CABIN_OFFICER_AT, CABIN_CURLY_AT), clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: 'curly', pos: CABIN_CURLY_AT, facing: angleTo(CABIN_CURLY_AT, CABIN_STAND), clip: 'talk', lookAt: 'player' },
    { at: 6.4, actor: 'curly', pos: CABIN_CURLY_AT, facing: angleTo(CABIN_CURLY_AT, CABIN_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: N.curlyShort,
      text: `Fought the whole way to the cruiser, spitting at ${N.wade}'s name.`,
    },
    {
      at: 3.5,
      duration: 2.9,
      speaker: N.cop,
      text: "A stolen left-handed hunting bow on the porch. He's in a cell now.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: CABIN_STAND,
    playerFacing: angleTo(CABIN_STAND, CABIN_CURLY_AT),
  },
}

export const a3CurlyIgnore: CutsceneSpec = {
  id: 'a3_curly_ignore',
  space: 'huntingCabin',
  duration: 7.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-2.2, 1.8, 2.2], at: [0.2, 0.55, -2.2] }, fov: 36 },
    { at: 3.6, shot: { eye: [-0.4, 1.72, 4.8], at: [BARNETTE_AT.x, 1.5, BARNETTE_AT.z] }, fov: 35, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CABIN_STAND, facing: angleTo(CABIN_STAND, vec(0.2, -2.2)), clip: 'idle', lookAt: [0.2, 0.5, -2.2] },
    { at: 0, actor: OFFICER, pos: CABIN_OFFICER_AT, facing: angleTo(CABIN_OFFICER_AT, vec(0.2, -2.2)), clip: 'idle' },
    { at: 0, actor: 'barnette', pos: BARNETTE_AT, facing: angleTo(BARNETTE_AT, CABIN_STAND), clip: 'talk', lookAt: 'player' },
    { at: 6.8, actor: 'barnette', pos: BARNETTE_AT, facing: angleTo(BARNETTE_AT, CABIN_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.1,
      speaker: N.cop,
      text: 'Dead for days, shot with his own rifle. A stolen left-handed bow beside him.',
    },
    {
      at: 3.7,
      duration: 3.1,
      speaker: N.barnette,
      text: 'Hunting accident. Second accident this year.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: CABIN_STAND,
    playerFacing: angleTo(CABIN_STAND, vec(0.2, -2.2)),
  },
}

// 11. Curly's hangar line match (a3_hangar in curlysHangar): yellow braid and blue tracer side by side.
export const a3HangarMatch: CutsceneSpec = {
  id: 'a3_hangar_match',
  space: 'curlysHangar',
  duration: 8.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.55, 1.65, -0.4], at: [HANGAR_OFFICER_AT.x, 1.45, HANGAR_OFFICER_AT.z] }, fov: 36 },
    { at: 2.6, shot: LINE_MATCH_SHOT, fov: 34, ease: 'cut' },
    { at: 5.8, shot: { eye: [-1.35, 1.62, -0.6], at: [HANGAR_OFFICER_AT.x, 1.48, HANGAR_OFFICER_AT.z] }, fov: 35, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: HANGAR_STAND, facing: angleTo(HANGAR_STAND, BENCH_AT), clip: 'idle', lookAt: OFFICER },
    { at: 0, actor: OFFICER, pos: HANGAR_OFFICER_AT, facing: angleTo(HANGAR_OFFICER_AT, BENCH_AT), clip: 'idle', lookAt: [BENCH_AT.x, 0.9, BENCH_AT.z] },
    { at: 5.8, actor: OFFICER, pos: HANGAR_OFFICER_AT, facing: angleTo(HANGAR_OFFICER_AT, HANGAR_STAND), clip: 'talk', lookAt: 'player' },
    { at: 8.0, actor: OFFICER, pos: HANGAR_OFFICER_AT, facing: angleTo(HANGAR_OFFICER_AT, HANGAR_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.1,
      speaker: N.cop,
      text: 'Same yellow braid. Same blue tracer thread running through it.',
    },
    {
      at: 2.8,
      duration: 2.8,
      speaker: N.cop,
      text: `Where'd this piece come from, ${N.wadeLast}? Four months in your footlocker.`,
    },
    {
      at: 5.9,
      duration: 2.2,
      speaker: N.cop,
      text: 'Date across the flap, my name and yours. Spring. Grand jury.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: HANGAR_STAND,
    playerFacing: 0,
    note: 'goInside',
  },
}

// 12a-b. What Eli Saw (a3_eli in hospitalLot, Decision 4): forty below outside St. Joseph's.
const eliLotSpec = (id: string, opening: string): CutsceneSpec => ({
  id,
  space: 'hospitalLot',
  duration: 10.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-0.8, 1.68, -1.6], at: [ELI_LOT_AT.x, 1.5, ELI_LOT_AT.z] }, fov: 36 },
    { at: 3.4, shot: { eye: [-0.2, 1.62, -1.0], at: [ELI_LOT_AT.x, 1.52, ELI_LOT_AT.z] }, fov: 34, ease: 'smooth' },
    { at: 7.0, shot: { eye: [-1.2, 1.66, -1.4], at: [ELI_LOT_AT.x - 0.3, 1.48, ELI_LOT_AT.z] }, fov: 36, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: LOT_STAND, facing: angleTo(LOT_STAND, ELI_LOT_AT), clip: 'idle', lookAt: 'eli' },
    { at: 0, actor: 'eli', pos: ELI_LOT_AT, facing: angleTo(ELI_LOT_AT, LOT_STAND), clip: 'talk', lookAt: 'player' },
    { at: 9.8, actor: 'eli', pos: ELI_LOT_AT, facing: angleTo(ELI_LOT_AT, LOT_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    { at: 0.3, duration: 2.9, speaker: N.eli, text: opening },
    {
      at: 3.5,
      duration: 3.3,
      speaker: N.eli,
      text: "The night of the flood I went back to our grandfather's fish camp for my father's things.",
    },
    {
      at: 7.1,
      duration: 2.8,
      speaker: N.eli,
      text: `Coming back, I saw a skiff tied up at ${N.owenShort}'s cabin. ${N.tolliverLast} has me banned off that land.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: LOT_STAND,
    playerFacing: angleTo(LOT_STAND, ELI_LOT_AT),
  },
})

export const a3EliLotTrust = eliLotSpec(
  'a3_eli_lot_trust',
  "I've been carrying something since August, Wade. You need to hear it.",
)

export const a3EliLotGuarded = eliLotSpec(
  'a3_eli_lot_guarded',
  "You're the last man I want to tell. But Lucy nearly died, and there's nobody else.",
)

// 13. Dottie's Café Act 3 gossip visit (a3_rash_gossip in cafe).
export const a3CafeRash: CutsceneSpec = {
  id: 'a3_cafe_rash',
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
      text: "Forty below makes men do foolish things, airman. Drink your coffee first.",
    },
    {
      at: 3.3,
      duration: 2.8,
      speaker: N.gossipShort,
      text: `${N.tolliverLast} has friends on the council. Pick your next step careful.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: CAFE_STAND,
    playerFacing: angleTo(CAFE_STAND, CAFE_STOOL),
  },
}

// 14. Barracks midnight knock (a3_rash_none in rashBarracks): CQ runner tells Wade Lucy is on the pay phone.
export const a3RashNoneKnock: CutsceneSpec = {
  id: 'a3_rash_none_knock',
  space: 'rashBarracks',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [84.6, EIELSON_FLOOR + 1.65, -51.6], at: [RUNNER_AT.x, EIELSON_FLOOR + 1.5, RUNNER_AT.z] }, fov: 36 },
    { at: 3.2, shot: { eye: [85.0, EIELSON_FLOOR + 1.62, -52.0], at: [RUNNER_AT.x, EIELSON_FLOOR + 1.52, RUNNER_AT.z] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: RASH_DOOR_STAND, y: EIELSON_FLOOR, facing: angleTo(RASH_DOOR_STAND, RUNNER_AT), clip: 'idle', lookAt: 'cqRunner' },
    { at: 0, actor: 'cqRunner', pos: RUNNER_AT, y: EIELSON_FLOOR, facing: 0, clip: 'talk', lookAt: 'player' },
    { at: 6.0, actor: 'cqRunner', pos: RUNNER_AT, y: EIELSON_FLOOR, facing: 0, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.7,
      speaker: 'CQ runner',
      text: 'Phone call at the desk, airman. A woman, says it cannot wait.',
    },
    {
      at: 3.2,
      duration: 2.9,
      speaker: N.lucy,
      text: "Come outside the main gate, Wade. I'm in my cousin's car.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: RASH_UP_AT.at,
    playerFacing: RASH_UP_AT.facing,
  },
}

// 15a-d. Lucy's Confession (a3_confession_* in tollivers & winterKitchen, Decision 5).
const tolliversConfessionSpec = (id: string, wade: typeof OFFICE_WADE, lucy: typeof OFFICE_LUCY, lucyId: string, eye1: readonly [number, number, number], eye2: readonly [number, number, number]): CutsceneSpec => ({
  id,
  space: 'tollivers',
  duration: 10.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: eye1, at: [lucy.x, 1.48, lucy.z] }, fov: 36 },
    { at: 3.6, shot: { eye: eye2, at: [lucy.x, 1.45, lucy.z] }, fov: 34, ease: 'smooth' },
    { at: 7.2, shot: { eye: eye1, at: [(wade.x + lucy.x) / 2, 1.42, (wade.z + lucy.z) / 2] }, fov: 36, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: wade, facing: angleTo(wade, lucy), clip: 'idle', lookAt: lucyId },
    { at: 0, actor: lucyId, pos: lucy, facing: angleTo(lucy, wade), clip: 'talk', lookAt: 'player' },
    { at: 10.2, actor: lucyId, pos: lucy, facing: angleTo(lucy, wade), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: N.lucy,
      text: 'Stop. Wade, stop. Anything you do tonight is exactly what they need.',
    },
    {
      at: 3.6,
      duration: 3.3,
      speaker: N.lucy,
      text: "The Major's folder—forged munitions sign-outs, short counts, copies of your letters. You're the fall guy.",
    },
    {
      at: 7.2,
      duration: 3.1,
      speaker: N.lucy,
      text: 'I talked about you all over town. Your name is in their hands because I put it there.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: wade,
    playerFacing: angleTo(wade, lucy),
  },
})

export const a3ConfessionOffice = tolliversConfessionSpec(
  'a3_confession_office',
  OFFICE_WADE,
  OFFICE_LUCY,
  'lucy:tolliversOffice',
  [-41.2, 1.68, -2.6],
  [-40.4, 1.58, -1.6],
)

export const a3ConfessionCabin = tolliversConfessionSpec(
  'a3_confession_cabin',
  CABIN_WADE,
  CABIN_LUCY,
  'lucy:tolliversCabin',
  [37.8, 1.68, -1.8],
  [38.5, 1.58, -0.8],
)

export const a3ConfessionHouse = tolliversConfessionSpec(
  'a3_confession_house',
  HOUSE_WADE,
  HOUSE_LUCY,
  'lucy:tolliversHouse',
  [-0.8, 1.68, -3.4],
  [-1.2, 1.58, -2.8],
)

export const a3ConfessionKitchen: CutsceneSpec = {
  id: 'a3_confession_kitchen',
  space: 'winterKitchen',
  duration: 10.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.4, 1.55, -0.8], at: [LUCY_KITCHEN.x, 1.25, LUCY_KITCHEN.z] }, fov: 36 },
    { at: 3.6, shot: { eye: [-0.8, 1.48, -0.3], at: [LUCY_KITCHEN.x, 1.28, LUCY_KITCHEN.z] }, fov: 34, ease: 'smooth' },
    { at: 7.2, shot: { eye: [-1.2, 1.52, -0.6], at: [TABLE_AT.x, 1.05, TABLE_AT.z] }, fov: 36, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: WINTER_KITCHEN_STAND, facing: angleTo(WINTER_KITCHEN_STAND, LUCY_KITCHEN), clip: 'idle', lookAt: 'lucy' },
    { at: 0, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
    { at: 10.2, actor: 'lucy', pos: LUCY_KITCHEN, facing: Math.PI, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: N.lucy,
      text: `${N.barnette} is building a case on you. Look at the Major's folder.`,
    },
    {
      at: 3.6,
      duration: 3.3,
      speaker: N.lucy,
      text: "Forged munitions sign-outs, short counts, typed copies of your letters. You're the fall guy.",
    },
    {
      at: 7.2,
      duration: 3.1,
      speaker: N.lucy,
      text: 'I told everybody about you in August. Your name is in their hands because I put it there.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: WINTER_KITCHEN_STAND,
    playerFacing: angleTo(WINTER_KITCHEN_STAND, TABLE_AT),
  },
}

// 16. Done — walked away from Lucy (a3_walk in barracks).
export const a3WalkBarracks: CutsceneSpec = {
  id: 'a3_walk_barracks',
  space: 'barracks',
  duration: 6.0,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [86.8, EIELSON_FLOOR + 1.85, -51.4], at: [83.2, EIELSON_FLOOR + 1.0, -49.0] }, fov: 36 },
    { at: 3.0, shot: { eye: [86.2, EIELSON_FLOOR + 1.72, -50.8], at: [83.2, EIELSON_FLOOR + 0.95, -49.0] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: BARRACKS_STAND, y: EIELSON_FLOOR, facing: -Math.PI / 2, clip: 'idle' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.6,
      speaker: N.wade,
      text: "You hand her the folder back and walk out into the dark. She doesn't call after you.",
    },
    {
      at: 3.1,
      duration: 2.6,
      speaker: N.wade,
      text: 'For the rest of the winter you work your shifts and keep your head down.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: BARRACKS_STAND,
    playerFacing: -Math.PI / 2,
    note: 'continue',
  },
}

// 17. Trade — turned on Lucy at the Troopers' office (a3_turn in post).
export const a3TurnPost: CutsceneSpec = {
  id: 'a3_turn_post',
  space: 'post',
  duration: 6.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.6, 1.62, 1.6], at: [POST_BARNETTE.x, 1.48, POST_BARNETTE.z] }, fov: 36 },
    { at: 3.4, shot: { eye: [1.2, 1.56, 1.2], at: [POST_DESK.x, 1.15, POST_DESK.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: POST_STAND, facing: angleTo(POST_STAND, POST_BARNETTE), clip: 'idle', lookAt: 'barnette' },
    { at: 0, actor: 'barnette', pos: POST_BARNETTE, facing: 0, clip: 'talk', lookAt: 'player' },
    { at: 6.4, actor: 'barnette', pos: POST_BARNETTE, facing: 0, clip: 'idle', lookAt: [POST_DESK.x, 0.8, POST_DESK.z] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: N.wade,
      text: `You tell ${N.barnette} everything. He writes it all down and never thanks you.`,
    },
    {
      at: 3.5,
      duration: 3.0,
      speaker: N.barnette,
      text: 'By noon her files are in an evidence locker.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: POST_STAND,
    playerFacing: angleTo(POST_STAND, POST_BARNETTE),
    note: 'continue',
  },
}

export const ACT3_CUTSCENES: readonly CutsceneSpec[] = [
  a3WrongSpotStove,
  a3WrongSpotCache,
  a3WrongSpotMarker,
  a3FoundBoard,
  a3CrashComeTo,
  a3SearchSmoke,
  a3SearchStampX,
  a3SearchSaveFire,
  a3SkiSmoke,
  a3SkiStampX,
  a3SkiSaveFire,
  a3ArmYell,
  a3WreckFuelCap,
  a3WreckSumpBowl,
  a3WreckSumpDrain,
  a3WreckJake,
  a3HomeLeaked,
  a3HomeClean,
  a3CurlyWarn,
  a3CurlyConfront,
  a3CurlyIgnore,
  a3HangarMatch,
  a3EliLotTrust,
  a3EliLotGuarded,
  a3CafeRash,
  a3RashNoneKnock,
  a3ConfessionOffice,
  a3ConfessionCabin,
  a3ConfessionHouse,
  a3ConfessionKitchen,
  a3WalkBarracks,
  a3TurnPost,
]

export const wrongSpotCutsceneId = (cache: CacheSpot | undefined): string =>
  cache === 'cache' ? a3WrongSpotCache.id : cache === 'marker' ? a3WrongSpotMarker.id : a3WrongSpotStove.id

export const searchArrivalCutsceneId = (story: State): string => {
  const sig = nightSignal(story)
  return sig === 'stampX' ? a3SearchStampX.id : sig === 'saveFire' ? a3SearchSaveFire.id : a3SearchSmoke.id
}

export const skiSmellCutsceneId = (story: State): string => {
  const sig = nightSignal(story)
  return sig === 'stampX' ? a3SkiStampX.id : sig === 'saveFire' ? a3SkiSaveFire.id : a3SkiSmoke.id
}

export const curlyCutsceneId = (story: State): string => {
  const v = variantOf(story)
  return v === 'confront' ? a3CurlyConfront.id : v === 'ignore' ? a3CurlyIgnore.id : a3CurlyWarn.id
}

// Cutscene triggered automatically upon arriving at an Act 3 scene/space.
export const act3ArrivalCutscene = (space: SpaceId, story: State): string | undefined => {
  if (space === 'search' && story.scene === 'a3_search') return searchArrivalCutsceneId(story)
  return undefined
}

// Cutscene triggered when interacting with an Act 3 intro spot.
export const act3SpotCutscene = (space: SpaceId, story: State, spotId: string, allCluesExamined = false): string | undefined => {
  if (space === 'owensCamp' && story.scene === 'a3_found' && spotId === 'jake') return a3FoundBoard.id
  if (space === 'wreck' && story.scene === 'a3_wreck') {
    if (spotId === 'fuelCap') return a3WreckFuelCap.id
    if (spotId === 'sumpBowl') return a3WreckSumpBowl.id
    if (spotId === 'sumpDrain') return a3WreckSumpDrain.id
    if (spotId === 'jake' && allCluesExamined) return a3WreckJake.id
  }
  if (space === 'hospital' && story.scene === 'a3_home' && spotId === 'eli') {
    return story.leakedFlightDate ? a3HomeLeaked.id : a3HomeClean.id
  }
  if (space === 'huntingCabin' && story.scene === 'a3_curly' && spotId === 'cabin') {
    const v = variantOf(story)
    if (v === 'warn') return a3CurlyWarn.id
    if (v === 'ignore') return a3CurlyIgnore.id
  }
  if (space === 'curlysHangar' && story.scene === 'a3_hangar' && spotId === OFFICER) return a3HangarMatch.id
  if (space === 'hospitalLot' && story.scene === 'a3_eli' && spotId === 'eli') {
    return story.eliTrust > 0 ? a3EliLotTrust.id : a3EliLotGuarded.id
  }
  if (space === 'cafe' && story.scene === 'a3_rash_gossip' && spotId === 'counter') return a3CafeRash.id
  if (space === 'tollivers') {
    if (story.scene === 'a3_confession_safe' && spotId === 'lucy:tolliversOffice') return a3ConfessionOffice.id
    if (story.scene === 'a3_confession_burn' && spotId === 'lucy:tolliversCabin') return a3ConfessionCabin.id
    if (story.scene === 'a3_confession_gun' && spotId === 'lucy:tolliversHouse') return a3ConfessionHouse.id
  }
  if (space === 'winterKitchen' && story.scene === 'a3_confession_none' && spotId === 'lucy') return a3ConfessionKitchen.id
  if (space === 'barracks' && story.scene === 'a3_walk' && spotId === 'bunk') return a3WalkBarracks.id
  if (space === 'post' && story.scene === 'a3_turn' && spotId === 'barnette') return a3TurnPost.id
  return undefined
}
