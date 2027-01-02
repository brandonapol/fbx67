import type { CacheSpot, State } from '../../text-game/src/types.ts'
import { initialState } from '../../text-game/src/state.ts'
import { menu, place, pov, send } from '../../text-game/src/story.ts'
import { prologueThreads, prologueTown } from '../../text-game/src/ambient/prologueTown.ts'
import { say, within } from '../../text-game/src/ambient/select.ts'
import { route, sceneSpace } from './router.ts'
import type { Interactable, Vec } from './world.ts'
import { add, angleBetween, angleTo, distance, length, move, normalize, pick, scale, sees, sub, vec } from './world.ts'
import type { Mark, SpaceId } from './levels.ts'
import { STAIR_FOOT, flooded, occluders, solids, spaces, standAt } from './levels.ts'
import type { Watch } from './curly.ts'
import { CAUGHT_LINE, CAUGHT_TIME, CURLY_HALF_ANGLE, CURLY_RANGE, calm, curlyFirePose, curlyPose, gaze, listen, notice } from './curly.ts'
import { groundY, surfaceAt } from './campGround.ts'
import type { HidePose } from './camp.ts'
import { FIRE_RING, FIRE_SEAT, hidePose, isCover } from './camp.ts'
import { doors, legs, spawnAt, yawOf } from './downtown.ts'
import { jailSpot, letOut } from './jail.ts'
import { tentSpot } from './hospital.ts'
import { LOT_SPAWN, hospitalSpot, lotSpot } from './winterHospital.ts'
import { officeSpot, takesIt } from './landoffice.ts'
import type { Letter as Home } from './letters.ts'
import { choose, finish as penDown, open as openHome, turn as turnPage, write, written } from './letters.ts'
import { riding } from './skiff.ts'
import { boatIn } from './cabinRide.ts'
import type { Look } from './knot.ts'
import { knotSpot } from './knot.ts'
import { searchSpot, onStreet } from './searchEli.ts'
import { entryFrom, walksUp } from './trail.ts'
import { wadeFooting, wadeSink, wash } from './hazards.ts'
import { isRoomThing, roomThingsOpen, useRoom } from './room.ts'
import type { Playing } from './jukebox.ts'
import { JUKEBOX_SPOT, jukeboxPanel, pickSong } from './jukebox.ts'
import { ORDER_STOOL } from './silverPan.ts'
import { SLEEP_TIME } from './boardingHouseSleep.ts'
import { POST_BOX, canMail, dockNote, morning } from './floatDock.ts'
import { FLIGHT_TIME, OWEN_SEAT, flying, legAt, seatAt, skipSpot } from './flight.ts'
import type { Brawl } from './barfight.ts'
import { FACING_HANK, STAND_UP_SPOT, STAY_SEATED_SPOT, begin, done as fought, hankSpot, noteOf, openedOf, play, rackHangs, roomOf, sceneNotes, starts, wade } from './barfight.ts'
import type { Intent } from './combat.ts'
import type { Lab } from './photoLab.ts'
import { DRAWERS, arrival, baseEntry, catcher, counterNotes, found as searched, labSpot, messy, pick as pickLab, restart as restartLab, scold as scoldLab, searchTime, step as labStep } from './photoLab.ts'
import { LAB_SPOT, beatSpot, indoors as eielsonIndoors } from './eielson.ts'
import { isTransitionSpace } from './actTransitions.ts'
import { GO, TABLE_SPOT, TAKE_GRID_SPOT, asks, tableSpot } from './kitchen.ts'
import type { Cabinet, Turn } from './majorsCabinet.ts'
import { AIRMAN, DESK_LOOK, DESK_SPOT, DIAL_SPOT, PRY_SPOT, arrival as cabinetArrival, cabinetSpot, dialText, held as cabinetHeld, look as lookDesk, pried, pry, restart as restartCabinet, scold as scoldCabinet, step as cabinetStep, tryHandle, turn as turnDial } from './majorsCabinet.ts'
import type { Bar } from './hotelBar.ts'
import { SPAWN as BAR_DOOR, SPAWN_FACING as BAR_FACING, arrival as barArrival, barSpot, finished as setDone, isSeat, restart as restartBar, seatOf, setNote, sit, stared, step as barStep, strum } from './hotelBar.ts'
import type { Search } from './recordsSearch.ts'
import { DRAWER_LOOK, PULL_SPOT, WATCHERS, arrival as recordsArrival, held as searchHeld, isRecordsMark, pageOf, recordsShows, restart as restartSearch, scold as scoldSearch, searchSpot as recordsSpot, startOf, step as searchStep } from './recordsSearch.ts'
import type { TieLook } from './bushStrip.ts'
import { isStripSpace, rollOut, stripSpot, useSpot } from './bushStrip.ts'
import type { HangarLook } from './curlysHangar.ts'
import { BENCH_SPOT as HANGAR_BENCH_SPOT, hangarSpot } from './curlysHangar.ts'
import { COUNTER_SPOT, counterSpot } from './dottiesCafe.ts'
import { OFFICER_SPOT } from './officerStop.ts'
import { CAB_FLOOR, WHEEL, highwaySpot, seatAt as wheelSeat, skipAt, stageTime, staged } from './roadsideStop.ts'
import type { Ski } from './skiing.ts'
import { ARRIVE_NOTE, ROUTE_NOTES, gradeAt, heightAt, routeOf, searchTrailSpot, setOff, skiFrame, terrainOf } from './skiing.ts'
import type { RouteId } from './skiing.ts'
import { signalled, smells } from './searchSmoke.ts'
import type { Night } from './survivalPlay.ts'
import type { Rash } from './rashPlans.ts'
import type { Dig } from './owensCamp.ts'
import { FAILED, JAKE, LETTER_TITLE, READ_HOLD, WARM_HANDS, arrival as digArrival, campFooting, campSpot, canWarm, digHoldTime, digging, dug as dugAt, exposure as digExposure, isDigSpot, letterLine, reread, saveProgress, spotProgress, step as digStep, warmHoldTime, warmed, workRate } from './owensCamp.ts'
import * as night from './survivalPlay.ts'
import * as rash from './rashPlans.ts'
import { burning, pace as footPace } from './survival.ts'
import { COME_TO, COME_TO_FACING, CRASH_TIME, crashSpot, crashing, gliding, lucySeat, skipSpot as skipCrash, standOf } from './engineOut.ts'
import { crossedLead, entryFor as iceJamEntry, fuseLit, iceJamSpot, useIceJamSpot } from './iceJam.ts'
import { hallNote, hallSpot, standFor } from './chiefsMeeting.ts'
import { confessing, confessionEntry, confessionSpot, isConfessionSpace, isFolderSpot } from './confession.ts'
import { OPEN_FOLDER, folderPanel, leafOf } from './folder.ts'
import { act4TownBack, act4TownSpot, isAct4TownSpace, jakePresent } from './act4Town.ts'
import type { Wreck, WreckLook } from './wreck.ts'
import { CLUE_DETAIL, JAKE_SPOT, WADE_FACING, WADE_SPAWN, allExamined, examine, freshWreck, isClue, wreckSpot } from './wreck.ts'
import type { Arm } from './brokenArm.ts'
import { COME_IN, COME_IN_FACING, REACH, afterFall, armSpot, atFall, atWreck, playing, skipSpot as skipArm, stanceOf, timeOf } from './brokenArm.ts'
import type { Scuffle } from './huntingCabin.ts'
import { CABIN_SPOT, beginScuffle, cabinPrompt, cabinSpot, playScuffle, scuffleDone, scuffleWade, shrouded, variantOf } from './huntingCabin.ts'

import { lightingFor } from './lighting.ts'
import type { Begun, Rash as RashNight } from './rashNight.ts'
import { CAR_SPOT, DOOR_SPOT, PATROL, UP_AT, answered, did, held as rashHeld, knocked, liftKit, rashSpots, stayIn, step as rashStep, walkOut } from './rashNight.ts'
import type { Body, ClipId, Motion } from './cast.ts'
import { INDOOR_PACE, JOG_SPEED, WALK_SPEED, clipFor, playbackRate } from './cast.ts'
import { bodyFor } from './pov.ts'
import type { FollowOptions } from './camera.ts'
import { FLOOR as CAMERA_FLOOR, PITCH_MAX, PITCH_MIN } from './camera.ts'
import type { CutsceneState } from './cutscene.ts'
import { getCutscene, isCutsceneDone, skipCutscene, startCutscene, stepCutscene } from './cutscene.ts'
import { act1ArrivalCutscene, act1SpotCutscene } from './cutscenes/act1.ts'
import { act2ArrivalCutscene, act2SpotCutscene } from './cutscenes/act2.ts'
import { act3ArrivalCutscene, act3SpotCutscene, curlyCutsceneId, skiSmellCutsceneId, wrongSpotCutsceneId } from './cutscenes/act3.ts'
import { act4SpotCutscene, epilogueCutsceneId, isAct4EpilogueCutscene } from './cutscenes/act4.ts'

export { ROUND_TIME } from './levels.ts'
export { HIDE_TIME } from './camp.ts'

export const WALK = WALK_SPEED
export const JOG = JOG_SPEED
export { INDOOR_PACE }
export const CROUCH_PACE = 0.65
export const ACCEL = 9
export const INDOOR_ACCEL = 7
export const DECEL = 12
export const TURN_RATE = 14
export const TURN_GO = 1.25

export type Button = Readonly<{ id: string; label: string }>

export type Panel = Readonly<{ kind: 'story' | 'talk' | 'letter' | 'home' | 'busted' | 'end' | 'error' | 'locked'; title: string; text: string; buttons: readonly Button[] }>

export type Holding = Readonly<{ id: string; note?: string; progress: number; time: number }>

export type Game = Readonly<{
  story: State
  path: readonly number[]
  space: SpaceId
  pos: Vec
  facing: number
  view: number
  vel: Vec
  t: number
  panel?: Panel
  holding?: Holding
  hidden?: CacheSpot
  busts: number
  handoff?: true
  // The letter at the desk: characters typed so far while its panel is open, and folded once it is by the door.
  typed?: number
  letter?: 'folded'
  // A letter home (letters.ts) while one is open: the view draws it, and its lines are the only choices.
  home?: Home
  // Seconds into the skiff ride, from the moment Owen climbs in (skiff.ts).
  ride?: number
  // What Wade has in his hands: a lit cigarette, a ledger. Lucy dropped the last cigarette in the water.
  lit?: true
  carrying?: 'ledger'
  doused?: true
  // What Wade is leaning over to look at close: the knot at the cabin (knot.ts), Curly's hands (bushStrip.ts), the
  // line match on the workbench in Curly's hangar (curlysHangar.ts), or a clue on the wrecked engine (wreck.ts),
  // while its panel is open.
  look?: Look | TieLook | HangarLook | WreckLook
  // Seconds since the current took Wade's feet on the search for Eli, while the screen fades (hazards.ts).
  swept?: number
  // The letter to Lucy is out of Owen's jacket and in the post box on Cushman; the dock's note says so (floatDock.ts).
  mailed?: true
  // Seconds into the flight north, from the moment Owen climbs in at the float (flight.ts).
  flight?: number
  // Seconds since Owen lay down in his room: the fade and the date card run, then the story moves to the morning.
  sleeping?: number
  // Curly at the survey camp: his routine's clock, the noise he turned to, how much of Owen he has seen (curly.ts).
  watch?: Watch
  // The barfight at the Silver Pan while it plays (barfight.ts): the fight, from the shove until the law is in.
  brawl?: Brawl
  // The photo lab run on the base, from Wade picking his way in at the counter to walking out with the prints
  // (photoLab.ts).
  lab?: Lab
  // The Major's cabinet after hours, from the hall outside his office to stepping out of it with the files photographed
  // (majorsCabinet.ts).
  cabinet?: Cabinet
  // Lucy's search of the land office after hours, from her desk to locking the back door (recordsSearch.ts).
  records?: Search
  // The hotel bar's set, from Wade coming in with his guitar to the last song (hotelBar.ts).
  bar?: Bar
  // The record Owen put on the Silver Pan's jukebox (jukebox.ts); before he picks one, the house tune plays.
  record?: Playing
  // Seconds into Barnette's roadside stop on the highway, or the quiet drive there (roadsideStop.ts); held at its end.
  stop?: number
  // Wade on skis on the search, from setting off on the route he picked to the top of the slope above the wreck
  // (skiing.ts); `pos` and `facing` are the skier's.
  ski?: Ski
  // Seconds into the crash, from the engine's first cough to Lucy coming to in the wreck (engineOut.ts).
  crash?: number
  // Lucy's long night at the wreck, from the order prompt to first light (survivalPlay.ts), played as a live panel over
  // the wreck's hillside, Lucy walking between its places as its tasks go (engineOut.ts).
  night?: Night
  // Lucy's dig at Owen's camp in winter, from stepping off Jake's plane to the bundle found (owensCamp.ts): the light,
  // her body, the spots dug and the checkpoints.
  dig?: Dig
  // Wade's rash plan lead-in (burn or gunpoint, rashPlans.ts): the one-handed staged beat and on-foot lead-in up to
  // Lucy's interception, played as a live panel over the story backdrop.
  rash?: Rash
  // Explicit stealth crouch state (input.ts, crouch).
  crouching?: boolean
  // The leaf of the Major's folder Wade is reading while Lucy holds it out (folder.ts).
  folder?: number
  // Wade's morning at the wreck (wreck.ts): which engine clues he has examined one-handed before waking Jake.
  wreck?: Wreck
  // Wade's fall at the wreck, or Lucy splinting his arm, and how far into it (brokenArm.ts); held at its end while the
  // scene's menu is up.
  arm?: Arm
  // The rash plan Wade is on, up to where Lucy stops him, or his night in the barracks up to her call (rashNight.ts).
  rashNight?: RashNight
  // Curly's fight to the cruiser at the hunting cabin on the confront path (huntingCabin.ts, #224).
  scuffle?: Scuffle
  // Active staged cutscene playback (cutscene.ts): overrides camera, actor marks, and non-modal captions until handoff.
  cutscene?: CutsceneState
  // Id of the setup cutscene just completed in the current scene/space, unlocking its diegetic world choices.
  staged?: string
}>

// The fight's verbs, pressed this frame (fightControls.ts); only the barfight reads them.
export type Verbs = Readonly<{ shove: boolean; grab: boolean; use: boolean }>

export type Input = Readonly<{ dir: Vec; hold: boolean; run?: boolean; crouch?: boolean; limit?: number; view?: number; verbs?: Verbs }>

const zero = vec(0, 0)

export const still: Input = { dir: zero, hold: false }

const spotIds: readonly CacheSpot[] = ['stove', 'cache', 'marker']

const isSpot = (id: string): id is CacheSpot => (spotIds as readonly string[]).includes(id)

const noteButton = (note: string, label: string): Button => ({ id: `note:${note}`, label })

const storyPanel = (story: State, notes: readonly string[], extra: readonly Button[] = []): Panel => {
  const m = menu(story)
  return {
    kind: 'story',
    title: m.title,
    text: m.text,
    buttons: [...m.options.filter((o) => notes.includes(o.note)).map((o) => noteButton(o.note, o.label)), ...extra],
  }
}

const allNotes = (story: State): readonly string[] => menu(story).options.map((o) => o.note)

const close = (label: string): Button => ({ id: 'close', label })

const restart: Button = { id: 'restart', label: 'Start from the beginning' }

export const sendNote = (g: Game, note: string): Game => {
  const option = menu(g.story).options.find((o) => o.note === note)
  if (!option) throw new Error(`${g.story.scene} does not accept ${note}`)
  return { ...g, story: send(g.story, note), path: [...g.path, option.n], staged: undefined }
}

// Facing north, up the map: how a space that sets no spawnFacing is entered.
const NORTH = Math.PI

// Without a place of its own to arrive at, the player comes in at the space's spawn, facing its spawnFacing.
const enter = (g: Game, space: SpaceId, pos: Vec = spaces[space].spawn, facing: number = spaces[space].spawnFacing ?? NORTH): Game => ({
  ...g,
  space,
  pos,
  facing,
  view: facing,
  vel: zero,
  t: 0,
  panel: undefined,
  holding: undefined,
  typed: undefined,
  letter: undefined,
  home: undefined,
  sleeping: undefined,
  ride: undefined,
  lit: undefined,
  carrying: undefined,
  doused: undefined,
  look: undefined,
  flight: undefined,
  watch: undefined,
  brawl: undefined,
  lab: undefined,
  cabinet: undefined,
  records: undefined,
  bar: undefined,
  record: undefined,
  stop: undefined,
  ski: undefined,
  crash: undefined,
  night: undefined,
  dig: undefined,
  rash: undefined,
  crouching: undefined,
  folder: undefined,
  wreck: undefined,
  arm: undefined,
  rashNight: undefined,
  scuffle: undefined,
  cutscene: undefined,
  staged: undefined,
})

export const beginCutscene = (g: Game, id: string, opts?: Readonly<{ t?: number; preview?: true }>): Game => {
  const spec = getCutscene(id)
  const base = g.space === spec.space ? g : enter(g, spec.space)
  return {
    ...base,
    ...(spec.id === 'a3_crash_come_to' ? { crash: undefined } : {}),
    panel: undefined,
    holding: undefined,
    vel: zero,
    staged: undefined,
    cutscene: startCutscene(id, opts),
  }
}

export const handoffCutscene = (g: Game): Game => {
  if (!g.cutscene) return g
  const spec = getCutscene(g.cutscene.id)
  const keepPos = g.ski !== undefined || spec.id.startsWith('a3_wrong_spot_')
  const pos = keepPos ? g.pos : g.space === spec.space && distance(g.pos, spec.handoff.playerPos) < 0.5 ? g.pos : spec.handoff.playerPos
  const facing = keepPos ? g.facing : spec.handoff.playerFacing
  const handed: Game = {
    ...g,
    pos,
    facing,
    view: facing,
    vel: zero,
    t: spec.id === 'p_camp_arrival' ? 0 : g.t,
    cutscene: undefined,
    staged: spec.id,
  }
  if (spec.id === 'a3_curly_warn' || spec.id === 'a3_curly_confront' || spec.id === 'a3_curly_ignore') return menuPanel(handed)
  if (isAct4EpilogueCutscene(spec.id)) return menuPanel(handed, [restart])
  const note = spec.id === 'p_dock_greeting' ? dockNote(handed.mailed === true) : spec.handoff.note
  if (note && menu(handed.story).options.some((o) => o.note === note)) return press(handed, `note:${note}`)
  return handed
}

export const skipActiveCutscene = (g: Game): Game => {
  if (!g.cutscene) return g
  const next = skipCutscene(g.cutscene)
  return isCutsceneDone(next) ? handoffCutscene({ ...g, cutscene: next }) : g
}

export const start = (): Game =>
  beginCutscene(
    {
      story: initialState,
      path: [],
      space: 'bar',
      pos: spaces.bar.spawn,
      facing: Math.PI,
      view: Math.PI,
      vel: zero,
      t: 0,
      busts: 0,
    },
    'p_bar_intro',
  )

const backdrop = (story: State, path: readonly number[]): Game => ({
  story,
  path,
  space: 'story',
  pos: spaces.story.spawn,
  facing: Math.PI,
  view: Math.PI,
  vel: zero,
  t: 0,
  busts: 0,
})

export const failed = (text: string): Game => ({
  ...backdrop(initialState, []),
  panel: { kind: 'error', title: "Can't start there", text, buttons: [restart] },
})

// A door downtown opens when the story is at the place behind it.
const doorOpen = (g: Game, id: string): boolean => doors.some((d) => d.id === id && d.place === place(g.story))

const talked = (g: Game): boolean => g.story.scene.startsWith('p_talk_')

export const available = (g: Game): readonly Interactable[] =>
  g.cutscene || flying(g.flight) || crashing(g.crash) || g.brawl || g.scuffle ? [] : g.space === 'igloo' || g.space === 'rashBarracks' || g.space === 'cushman' ? (rashHeld(g.rashNight) ? [] : rashSpots(g.rashNight)) : spaces[g.space].spots.filter((i) => {
    if (g.space === 'bar') return i.id === 'door' ? talked(g) : i.id === 'hank' || i.id === 'wade' || i.id === 'munitions' ? g.story.scene === 'p_bar' : true
    if (g.space === 'camp') return i.id === 'plane' ? g.hidden !== undefined : g.hidden === undefined
    if (g.space === 'flood') return g.story.scene === 'p_end'
    if (g.space === 'downtown' && i.id === POST_BOX) return canMail(g.story, g.mailed === true)
    if (g.space === 'downtown') return doorOpen(g, i.id) || doors.some((d) => d.id === i.id && d.locked)
    if (g.space === 'line') return searchSpot(g.story, i.id, g.staged)
    if (g.space === 'jail') return jailSpot(g.story, i.id, g.staged)
    if (g.space === 'helpTent') return tentSpot(g.story, i.id, g.staged)
    if (g.space === 'hospital') return hospitalSpot(g.story, i.id, g.staged)
    if (g.space === 'hospitalLot') return lotSpot(g.story, i.id, g.staged)
    // In August the house is flooded: the only way is down the stair and out the front door.
    if (g.space === 'room') return flooded(g.story) ? i.id === 'downstairs' : i.id === 'bed' ? g.letter === 'folded' : i.id !== 'downstairs' && g.letter === undefined && (!isRoomThing(i.id) || roomThingsOpen(g.story))
    if (g.space === 'boarding') return (i.id === 'front') === flooded(g.story)
    if (g.space === 'office') return officeSpot(g.carrying === 'ledger', i.id, g.staged)
    if (g.space === 'cabin') return knotSpot(g.story, i.id, g.staged)
    if (g.space === 'pan') return hankSpot(g.story, g.brawl !== undefined, i.id, g.staged)
    if (g.space === 'eielson') return labSpot(g.story, g.lab, i.id, g.staged) || cabinetSpot(g.cabinet, i.id) || beatSpot(g.story, i.id)
    if (g.space === 'records') return recordsSpot(g.records, i.id)
    if (g.space === 'kitchen') return tableSpot(g.story, i.id, g.staged)
    if (g.space === 'hotelBar') return barSpot(g.story, g.bar, i.id)
    if (isStripSpace(g.space)) return stripSpot(g.story, g.space, i.id, g.staged)
    if (g.space === 'cafe') return counterSpot(g.story, i.id, g.staged)
    if (g.space === 'highway') return highwaySpot(i.id, g.staged)
    if (g.space === 'owensCamp') return campSpot(g.story, g.dig, i.id)
    if (g.space === 'curlysHangar') return hangarSpot(g.story, i.id)
    if (g.space === 'iceJam') return iceJamSpot(g.story, i.id, g.staged)
    if (g.space === 'hall') return hallSpot(g.story, i.id)
    if (g.space === 'search') return g.ski === undefined && searchTrailSpot(i.id, g.staged)
    if (isConfessionSpace(g.space)) return confessionSpot(g.story, i.id, g.staged)
    if (isAct4TownSpace(g.space)) return act4TownSpot(g.story, g.space, i.id, g.staged)
    if (g.space === 'wreck') return armSpot(g.story, g.arm, i.id) || crashSpot(i.id, g.staged) || (g.arm === undefined && wreckSpot(g.story, g.wreck, i.id, g.staged))
    if (g.space === 'huntingCabin') return cabinSpot(g.story, g.scuffle, i.id)
    return true
  })

// In the air the one thing to do is skip to the camp.
export const focus = (g: Game): Interactable | undefined =>
  g.panel || g.cutscene ? undefined : flying(g.flight) ? skipSpot(g.pos) : crashing(g.crash) ? skipCrash(g.pos) : playing(g.arm) ? skipArm(g.arm) : g.space === 'highway' && staged(g.story, g.stop) ? skipAt(g.pos) : pick(g.pos, g.view, g.facing, available(g))

export const label = (g: Game, i: Interactable): string =>
  g.space === 'huntingCabin' && i.id === CABIN_SPOT.id
    ? cabinPrompt(g.story)
    : (i.note ? menu(g.story).options.find((o) => o.note === i.note)?.label : i.prompt) ?? i.id

export const watchOf = (g: Game): Watch => g.watch ?? calm

// Curly as the camp's watcher: where he stands and looks, and whether he is looking at all (curly.ts). Once Owen has
// hidden the notes, Curly takes a coffee break seated by the fire ring.
export const curlyNow = (g: Game) => {
  if (g.space === 'camp' && g.hidden !== undefined) {
    const pose = curlyFirePose(g.t, FIRE_SEAT, angleTo(FIRE_SEAT, FIRE_RING), g.pos)
    return g.panel && g.panel.kind !== 'busted' && distance(g.pos, FIRE_SEAT) < 3.2 ? { ...pose, clip: 'sit' as const } : pose
  }
  const base = curlyPose(watchOf(g), g.t, g.pos)
  if (g.space === 'camp' && g.panel && g.panel.kind !== 'busted' && distance(g.pos, base.at) < 3.2) {
    return { ...base, heading: angleTo(base.at, g.pos), head: 0, clip: 'talk' as const, speed: 0 }
  }
  return base
}

export const watcher = (g: Game) => {
  const p = curlyNow(g)
  return { at: p.at, facing: gaze(p), range: CURLY_RANGE, halfAngle: CURLY_HALF_ANGLE, eyes: p.eyes }
}

export const seen = (g: Game): boolean => {
  if (g.space !== 'camp') return false
  const w = watcher(g)
  return w.eyes && sees(w, g.pos, occluders(spaces.camp))
}

const leftPrologue = (from: State, to: State): boolean => menu(from).act === 'Prologue' && menu(to).act !== 'Prologue'

// The walk between two rooms: the story has moved to a place downtown reaches on foot from the space Owen is in.
const walkFrom = (g: Game): Game | undefined => {
  const leg = legs.find((l) => l.from === g.space && l.place === place(g.story))
  if (!leg) return undefined
  const s = spawnAt(leg.spawn)
  return enter(g, 'downtown', vec(s.x, s.z), yawOf(s.facing))
}

const locked = (title: string): Panel => ({ kind: 'locked', title, text: 'The door is locked.', buttons: [close('Step back.')] })

// A letter home has no buttons of its own: the letter view offers its lines, so no key can pick one by default.
const homePanel = (l: Home): Panel => ({ kind: 'home', title: l.title, text: l.said, buttons: [] })

// The notes a menu offers: all of them, except at the float dock, where the walk down has already ended one way (the
// letter in the post box or still in Owen's jacket) and only that note is on offer (floatDock.ts).
const offered = (g: Game): readonly string[] => (morning(g.story) ? [dockNote(g.mailed === true)] : allNotes(g.story))

// The scene's whole menu: through the letter view where the story is writing home, else as its story panel.
const menuPanel = (g: Game, extra: readonly Button[] = []): Game => {
  const l = openHome(g.story)
  return l ? { ...g, home: l, panel: homePanel(l) } : { ...g, panel: storyPanel(g.story, offered(g), extra) }
}

// The pen moves on the picked line; once it is written the letter turns to the next topic or is done.
const pen = (g: Game, l: Home, dt: number): Game => {
  const at = write(l, dt)
  if (!written(at)) return { ...g, home: at }
  const next = turnPage(at, g.story)
  return next ? { ...g, home: next, panel: homePanel(next) } : arrive({ ...g, home: undefined, panel: undefined })
}

const arrive = (g: Game): Game => {
  const walking = walkFrom(g)
  if (walking) return walking
  const r = route(g.story, g.space)
  // Off the base or out of Lucy's kitchen to a place with no space yet, Wade leaves the space: the rest of Act 2 plays
  // over the story backdrop, as it did before those places had spaces, and goes on into Act 3 there rather than to the
  // text build.
  // The Major's cabinet plays on the base: in the hall outside his office, or at the cabinet already open.
  const cab = cabinetArrival(g.story)
  if (cab) return { ...enter(g, 'eielson', cab.at, cab.facing), cabinet: cab.cabinet }
  if (g.story.scene === 'end') return beginCutscene(g.space === 'courthouse' ? g : enter(g, 'courthouse'), epilogueCutsceneId(g.story))
  if (r.to !== 'space' && (g.space === 'eielson' || g.space === 'kitchen' || g.space === 'hotelBar' || isStripSpace(g.space) || g.space === 'cafe' || g.space === 'highway' || g.space === 'street' || g.space === 'search' || g.space === 'wreck' || g.space === 'owensCamp' || g.space === 'curlysHangar' || g.space === 'iceJam' || isConfessionSpace(g.space) || isAct4TownSpace(g.space) || g.space === 'hospital' || g.space === 'hospitalLot' || g.space === 'rashBarracks' || g.space === 'cushman' || isTransitionSpace(g.space) || g.space === 'huntingCabin')) return arrive(enter(g, 'story'))
  if (r.to === 'text') return { ...g, panel: undefined, holding: undefined, handoff: true }
  const rashScene = rash.beginsAtScene(g.story)
  if (rashScene) return withRash(g.space === 'story' ? g : enter(g, 'story'), rashScene)
  if (r.to === 'menu') return menuPanel(g, allNotes(g.story).length ? [] : [restart])
  // The flood is reached through the house: from anywhere else Owen starts in his room, rain on the window, and comes
  // out of the front door onto his porch, where the porch cutscene frames the waiting skiff.
  if (r.space === 'flood' && g.space !== 'flood') return g.space === 'boarding' ? beginCutscene(enter(g, 'flood'), 'p_end_porch') : enter(g, 'room')
  // In The Silver Pan, each table-talk branch plays as a staged cutscene instead of a modal panel.
  if (r.space === 'bar' && talked(g)) return beginCutscene(g.space === 'bar' ? g : enter(g, 'bar'), g.story.scene)
  // On the search for Eli, Wade wades up to the help tent from the street: the way up waits at the end of Cushman.
  if (walksUp(g.space, r.space, g.path)) return { ...g, panel: undefined }
  // To the cabin Wade goes by boat with Eli: in it from the first frame; at the end of the ride he leans to the knot.
  // Pointing out the knot plays Eli's reaction cutscene before lifting Owen into the boat.
  if (r.space === 'cabin' && g.space !== 'cabin') return board(enter(g, 'cabin'))
  const cabinCut = r.space === 'cabin' ? act1ArrivalCutscene('cabin', g.story.scene) : undefined
  if (cabinCut) return beginCutscene(g, cabinCut)
  // At the Silver Pan Wade comes in on his stool facing Hank, the bar going on around him; listening to Hank opens his
  // speech, which ends on the drunk's shove and the scene's prompt. A link straight into the fight's later scenes plays
  // them as their menus.
  if (r.space === 'pan') return starts(g.story) ? enter(g, 'pan') : menuPanel(enter(g, 'pan'))
  // The photo lab is Lucy's ask first: Wade comes into her kitchen, and her table asks whether he goes (kitchen.ts).
  if (r.space === 'eielson' && asks(g.story) && g.space !== 'kitchen') return enter(g, 'kitchen')
  // On the base each scene starts at its place's spawn: Wade walks to what it offers there, or its menu opens there.
  if (r.space === 'eielson') {
    const e = baseEntry(g.story)
    const into = { ...enter(g, 'eielson', e.at, e.facing), lab: arrival(g.story, e.at, e.facing) }
    return available(into).length ? into : menuPanel(into)
  }
  // With his guitar Wade comes in at the hotel bar's door, the stools to choose from (hotelBar.ts); what he heard
  // there plays as a staged cutscene whose handoff sends `tellLucy`.
  if (r.space === 'hotelBar') {
    const into = g.space === 'hotelBar' ? g : { ...enter(g, 'hotelBar'), bar: barArrival(g.story) }
    const barCut = act2ArrivalCutscene('hotelBar', into.story)
    if (barCut) return beginCutscene(into, barCut)
    return available(into).length ? into : menuPanel(into)
  }
  // Lucy is at her desk in the dark land office, or over the page (recordsSearch.ts): the opening cutscene hands off
  // into the live stealth search, which sends its notes as she locks up.
  const search = r.space === 'records' ? recordsArrival(g.story) : undefined
  if (search) {
    const into = { ...enter(g, 'records', search.at, search.facing), records: search.search }
    if (search.search.page !== undefined) return withPage(into, search.search)
    const recCut = act2ArrivalCutscene('records', into.story)
    return recCut ? beginCutscene(into, recCut) : into
  }
  // On Second Avenue Wade comes out of the café's door onto the walk, the officer at the curb (officerStop.ts).
  if (r.space === 'street' && g.space !== 'street') return enter(g, 'street')
  // At Owen's camp Lucy steps off Jake's plane onto the bar, three hours of grey light ahead (owensCamp.ts). In the camp
  // the story moving on (a wrong spot, the bundle found) opens nothing: she walks to the next spot, or back to Jake.
  if (r.space === 'owensCamp') return g.space === 'owensCamp' ? { ...g, panel: undefined } : { ...enter(g, 'owensCamp'), dig: digArrival(g.story) }
  // At the breakup ice jam Wade arrives on the ice pan and walks between the lead, the drift logs, the cutbank, and
  // the lit charges (iceJam.ts). Crossing the lead moves him onto the north pan.
  if (r.space === 'iceJam') {
    if (g.space !== 'iceJam') {
      const e = iceJamEntry(g.story)
      return enter(g, 'iceJam', e.at, e.facing)
    }
    if (crossedLead(g.story)) {
      const e = iceJamEntry(g.story)
      return { ...g, pos: e.at, facing: e.facing, view: e.facing, vel: zero, panel: undefined, holding: undefined }
    }
    return { ...g, panel: undefined }
  }
  // At Lucy's confession Wade is where his plan left him, or in her kitchen; after it, in his room or at the Troopers'
  // (confession.ts). Each scene has its own way in.
  const stopped = isConfessionSpace(r.space) ? confessionEntry(g.story) : undefined
  if (stopped) return enter(g, r.space, stopped.at, stopped.facing)
  // On the Richardson Highway Wade is at the wheel of the borrowed truck from the first frame: the stop, or the quiet
  // drive, plays before the scene's menu comes up (roadsideStop.ts).
  if (r.space === 'highway' && g.space !== 'highway') return atWheel(enter(g, 'highway'), 0)
  // A rash plan starts on Wade's shift in the munitions bunker; staying out of it, on his bunk (rashNight.ts).
  if (r.space === 'igloo') return rashTo(g, liftKit)
  if (r.space === 'rashBarracks') return rashTo(g, stayIn)
  // Engine out: at the night's start the crash plays from the engine's first cough, and Lucy comes to in the wreck to
  // the story's order prompt (engineOut.ts).
  if (r.space === 'wreck' && g.space !== 'wreck' && night.starts(g.story)) return inCrash({ ...enter(g, 'wreck'), crash: 0 }, 0)
  // Wade at the wreck: he comes in off the slope to reach for Lucy; after the fall's note she splints his arm
  // (brokenArm.ts), then he stands by the fire to examine the engine one-handed (wreck.ts).
  if (r.space === 'wreck' && atFall(g.story)) return enter(g, 'wreck', COME_IN, COME_IN_FACING)
  if (r.space === 'wreck' && afterFall(g.story)) return inArm(g.space === 'wreck' ? g : enter(g, 'wreck'), { beat: 'splint', t: 0 })
  // On the search the arrival cutscene introduces the split-up ridge and unlocks the two trailhead spots; once a route
  // is picked Wade is on skis where the team split, and the top of the slope sends the scene's `follow` (skiing.ts).
  if (r.space === 'search') {
    const into = g.space === 'search' ? g : enter(g, 'search')
    const way = routeOf(g.path)
    if (way) return skiOff(into, way)
    const searchCut = act3ArrivalCutscene('search', into.story)
    return searchCut ? beginCutscene(into, searchCut) : menuPanel(into)
  }
  // At the Chiefs meeting the staged cutscene introduces the hall and hands off to the diegetic spots in the room
  // (chiefsMeeting.ts).
  if (r.space === 'hall') {
    const into = g.space === 'hall' ? g : enter(g, 'hall')
    const at = standFor(g.story, g.space === 'hall' ? g.pos : undefined)
    const moved = at === into.pos ? into : { ...into, pos: at, vel: zero }
    const hallCut = act2ArrivalCutscene('hall', moved.story)
    return hallCut ? beginCutscene(moved, hallCut) : moved
  }
  // Leaning on Curly at steak night plays his walk-out cutscene directly in the booth.
  const steakCut = r.space === 'steak' && g.space === 'steak' ? act2ArrivalCutscene('steak', g.story) : undefined
  if (steakCut) return beginCutscene(g, steakCut)
  // Act 4 breakup town, hotel lunches, and courthouse steps: each scene starts at its space's spawn so Wade walks up
  // to the radio, Ashby's booth, the visiting window, Jake, or Barnette on the steps (act4Town.ts).
  if (isAct4TownSpace(r.space)) return enter(g, r.space)
  // In St. Joseph's parking lot at forty below Wade is smoking one-handed when Eli finds him (winterHospital.ts).
  if (r.space === 'hospitalLot' && g.space !== 'hospitalLot') return { ...enter(g, 'hospitalLot', LOT_SPAWN, 0), lit: true }
  // Eli's reply on the street plays right beside the boat where Wade found him (at Third or Fifth).
  const lineCut =
    r.space === 'line'
      ? act1ArrivalCutscene('line', g.story.scene, (g.space === 'line' && g.pos.z >= 120) || onStreet('eliFifth', g.story, g.path))
      : undefined
  if (lineCut) return beginCutscene(g.space === 'line' ? g : enter(g, 'line'), lineCut)
  if (r.space !== g.space) {
    // Back in a space with nothing to walk to, the scene plays as its menu. From the tent, Wade comes back down into
    // the town where he went up.
    const entry = entryFrom(g.space, r.space)
    const into = entry ? enter(g, r.space, entry.at, entry.facing) : enter(g, r.space)
    return available(into).length ? into : menuPanel(into)
  }
  // In the flooded town or Lucy's kitchen, staying in the space clears any panel and exposes the next scene's spot.
  if ((r.space === 'line' || r.space === 'kitchen') && available(g).length) return { ...g, panel: undefined }
  const out = letOut(g.story, g.pos)
  if (r.space === 'jail' && out) return enter(g, 'jail', out.at, out.facing)
  // At the help tent, askJoan plays Joan's quiet confession at the cot; on makeLaugh her line waits at the flap.
  const tentCut = r.space === 'helpTent' ? act1ArrivalCutscene('helpTent', g.story.scene) : undefined
  if (tentCut) return beginCutscene(g, tentCut)
  if (r.space === 'helpTent' && !tentSpot(g.story, 'joan', g.staged)) return { ...g, panel: undefined }
  const back = spaces[r.space].back
  if (back) return { ...g, panel: storyPanel(g.story, [], [close(back)]) }
  return menuPanel(g)
}

// A part of a rash plan, where it starts.
const rashTo = (g: Game, b: Begun): Game => ({ ...enter(g, b.space, b.at, b.facing), rashNight: b.rash })

// One frame of a rash plan after Wade's step (rashNight.ts): the runner's knock gets him off his bunk; Lucy stopping him
// sends the scene's note; and the patrol car's lights on him are its line and then the retry, which the story never
// hears of (Rule 4).
const rashNight = (g: Game, dt: number): Game => {
  if (!g.rashNight) return g
  const next = rashStep(g.rashNight, g.pos, g.facing, solids(spaces[g.space], g.story, g.path), dt)
  if (next === 'up') return { ...g, rashNight: knocked, pos: UP_AT.at, facing: UP_AT.facing, view: UP_AT.facing, vel: zero }
  if (next === 'go') return press({ ...g, vel: zero }, 'note:go')
  if (next === 'busted') return { ...g, vel: zero, busts: g.busts + 1, panel: { kind: 'busted', title: PATROL.who, text: `"${PATROL.line}"`, buttons: [{ id: 'retry', label: 'Try again' }] } }
  return { ...g, rashNight: next, ...(rashHeld(next) ? { vel: zero, holding: undefined } : {}) }
}

const routeOfNote = (note: string): RouteId | undefined => (Object.keys(ROUTE_NOTES) as RouteId[]).find((r) => ROUTE_NOTES[r] === note)

const skiOff = (g: Game, way: RouteId): Game => {
  const sk = setOff(way)
  return { ...g, ski: sk.ski, pos: sk.pos, facing: sk.facing, view: sk.facing, vel: zero, panel: undefined, holding: undefined, cutscene: undefined, staged: undefined }
}

// One frame on skis: the walk's input moves him by the ski rules; reaching the top of the slope sends the scene's
// note. Frozen too long, he is back where the team split (skiFrame); the story never hears of it.
const skied = (g: Game, ski: Ski, input: Input, dt: number): Game => {
  const f = skiFrame({ pos: g.pos, facing: g.facing, ski }, input.dir, dt, solids(spaces[g.space], g.story, g.path))
  const next = { ...g, pos: f.skier.pos, facing: f.skier.facing, view: input.view ?? f.skier.facing, vel: f.vel, ski: f.skier.ski }
  if (f.outcome === 'arrived') return press({ ...next, ski: undefined }, `note:${ARRIVE_NOTE}`)
  return !f.skier.ski.smelled && smells(next.pos) ? smelled(next, f.skier.ski) : next
}

// The first smell of the fire: a brief staged cutscene on skis, sending nothing. Reaching the top of the slope sends
// `follow`.
const smelled = (g: Game, ski: Ski): Game =>
  beginCutscene({ ...g, vel: zero, ski: { ...ski, smelled: true } }, skiSmellCutsceneId(g.story))

// The night's panel. Its object is kept while its title and buttons are unchanged, so main.ts does not rebuild the
// buttons every frame; the text it shows is read live through panelText.
const sameButtons = (a: readonly Button[], b: readonly Button[]): boolean => a.length === b.length && a.every((x, i) => x.id === b[i]!.id && x.label === b[i]!.label)

// On the wreck's hillside Lucy stands where the night has her, or walks to her next place (engineOut.ts).
const withNight = (g: Game, n: Night): Game => {
  const p = night.panelOf(g.story, n)
  const kept = g.panel && g.night && g.panel.title === p.title && sameButtons(g.panel.buttons, p.buttons)
  const at = g.space === 'wreck' ? standOf(n) : undefined
  const stand = at ? { pos: at.at, facing: at.facing, view: at.facing, vel: at.vel } : { vel: zero }
  return { ...g, ...stand, night: n, panel: kept ? g.panel : { kind: 'story', title: p.title, text: p.text, buttons: p.buttons } }
}

// The crash `t` seconds in: Lucy in the right seat while the plane comes down; at the impact the screen goes black,
// and when she comes to, at the cabin over Jake, the order prompt is the story's own menu (engineOut.ts).
const inCrash = (g: Game, t: number): Game => {
  if (t >= CRASH_TIME) return comeTo(g)
  const seat = lucySeat(t)
  return { ...g, crash: t, pos: seat.at, facing: seat.heading, view: seat.heading, vel: zero, panel: undefined, holding: undefined }
}

const comeTo = (g: Game): Game =>
  beginCutscene({ ...g, crash: undefined, pos: COME_TO, facing: COME_TO_FACING, view: COME_TO_FACING, vel: zero }, 'a3_crash_come_to')

// The fall or the splint, so far in: Wade is where the beat has him, and at its end the yell cutscene plays (brokenArm.ts).
const inArm = (g: Game, a: Arm): Game => {
  const arm = { ...a, t: Math.min(a.t, timeOf(a.beat)) }
  if (a.beat === 'splint' && !playing(arm)) {
    return { ...g, arm: undefined, wreck: g.wreck ?? freshWreck(), pos: WADE_SPAWN, facing: WADE_FACING, view: WADE_FACING, vel: zero, panel: undefined, holding: undefined }
  }
  const s = stanceOf(arm)
  const at = { ...g, arm, pos: s.at, facing: s.facing, view: s.facing, vel: zero, panel: undefined, holding: undefined }
  return playing(arm) ? at : beginCutscene(at, 'a3_arm_yell')
}

// A night button: the verb, the signal or the retry. Faded back past the first checkpoint, the night is gone and the
// crash-site diegetic choices (`buildFire`, `freeJake`) are exposed again.
const nightPressed = (g: Game, n: Night, button: string): Game => {
  const next = night.press(n, button)
  if (next) return withNight(g, next)
  const back = g.space === 'wreck' ? { pos: COME_TO, facing: COME_TO_FACING, view: COME_TO_FACING, vel: zero } : {}
  return { ...g, ...back, night: undefined, panel: undefined, staged: 'a3_crash_come_to' }
}

// One frame of the night. At first light the mission's note goes as the scene notes it applies, one per menu, as the
// barfight's report does, and the search begins.
const nightTick = (g: Game, n: Night, dt: number): Game => {
  const next = night.step(n, dt)
  if (!night.dawned(next)) return withNight(g, next)
  return arrive(night.sceneNotes(g.story, night.noteOf(next)).reduce(sendNote, { ...g, night: undefined, panel: undefined }))
}

// The rash plan lead-in's live panel (burn or gunpoint, rashPlans.ts): keeps its object while its kind, title and
// buttons are unchanged, so main.ts does not rebuild the buttons every frame; the text is read live through panelText.
const withRash = (g: Game, r: Rash): Game => {
  const p = rash.panelOf(g.story, r)
  const kept = g.panel && g.rash && g.panel.kind === p.kind && g.panel.title === p.title && sameButtons(g.panel.buttons, p.buttons)
  const busts = r.busted && !g.rash?.busted ? g.busts + 1 : g.busts
  return { ...g, busts, vel: zero, rash: r, panel: kept ? g.panel : { kind: p.kind, title: p.title, text: p.text, buttons: p.buttons } }
}

const finishRash = (g: Game, r: Rash): Game =>
  arrive(rash.sceneNotes(g.story, r).reduce(sendNote, { ...g, rash: undefined, panel: undefined }))

const rashPressed = (g: Game, r: Rash, button: string): Game => {
  const next = rash.press(r, button)
  return rash.intercepted(next) ? finishRash(g, next) : withRash(g, next)
}

const rashTick = (g: Game, r: Rash, dt: number): Game => {
  const next = rash.step(r, dt)
  return rash.intercepted(next) ? finishRash(g, next) : withRash(g, next)
}

// The fight's player is Wade: the camera and his body follow where the fight has him.
const mirror = (g: Game, b: Brawl): Game => {
  const me = wade(b)
  return { ...g, brawl: b, pos: me.pos, facing: me.facing, view: me.facing, vel: me.vel }
}

// The law is in and the officer has stood in the door: the mission's note goes as the scene notes it applies, one per
// menu, in play order, and the story moves on to the cell.
const report = (g: Game, b: Brawl): Game => arrive(sceneNotes(g.story, noteOf(b)).reduce(sendNote, { ...g, brawl: undefined }))

const brawling = (g: Game, b: Brawl, input: Input, dt: number): Game => {
  const v = input.verbs
  const l = length(input.dir)
  const intent: Intent = { move: l > 1 ? scale(input.dir, 1 / l) : input.dir, run: input.run ?? false, shove: v?.shove ?? false, grab: v?.grab ?? false, use: v?.use ?? false }
  const next = play(b, intent, dt)
  return fought(next) ? report(g, next) : mirror(g, next)
}

const mirrorScuffle = (g: Game, sc: Scuffle): Game => {
  const me = scuffleWade(sc)
  return { ...g, scuffle: sc, pos: me.pos, facing: me.facing, view: me.facing, vel: me.vel }
}

const scuffling = (g: Game, sc: Scuffle, input: Input, dt: number): Game => {
  const v = input.verbs
  const l = length(input.dir)
  const intent: Intent = { move: l > 1 ? scale(input.dir, 1 / l) : input.dir, run: input.run ?? false, shove: v?.shove ?? false, grab: v?.grab ?? false, use: v?.use ?? false }
  const next = playScuffle(sc, g.story, intent, dt)
  return scuffleDone(next) ? beginCutscene({ ...g, scuffle: undefined, vel: zero }, curlyCutsceneId(g.story)) : mirrorScuffle(g, next)
}

export const resume = (story: State, path: readonly number[]): Game => (path.length ? arrive(backdrop(story, path)) : start())

// Smoking is a held action anywhere Wade is on his feet in the world: hold interact with nothing in front of him to
// light one. Not in a boat, where the ride ticks before any hold.
export const CIGARETTE = 'cigarette'
export const LIGHT_TIME = 1.5

// At Owen's camp, with nothing in front of her, Lucy can hold interact to read Owen's second letter, mitts off.
export const READ_LETTER = 'letter'

export const canRead = (g: Game): boolean => g.space === 'owensCamp' && !g.panel && !g.holding && digging(g.story) && !focus(g)

// With white fingers, the same held interact warms them inside her parka first (owensCamp.ts, lucyAid.ts).
export const canWarmHands = (g: Game): boolean => canRead(g) && g.dig !== undefined && canWarm(g.dig)

// Spaces where Wade cannot light a cigarette: wading in floodwater, the hospital triage tent, the drunk tank, or at
// the wheel of a truck on the highway.
const NO_SMOKE: ReadonlySet<SpaceId> = new Set(['flood', 'line', 'helpTent', 'jail', 'highway'])

export const canLight = (g: Game): boolean =>
  !g.brawl &&
  !rashHeld(g.rashNight) &&
  !g.scuffle &&
  !g.panel &&
  !g.holding &&
  !g.lit &&
  !g.ski &&
  !g.bar?.song &&
  !riding(g.ride) &&
  !NO_SMOKE.has(g.space) &&
  pov(g.story) === 'wade' &&
  inWorld(g) &&
  !lightingFor(spaces[g.space], g.story, g.path).rain &&
  !focus(g)

// Lucy takes a lit cigarette out of Wade's mouth as soon as he is near her, and drops it in the water.
const douse = (g: Game): Game => (g.space === 'office' && g.lit && takesIt(g.pos) ? { ...g, lit: undefined, doused: true } : g)

// Caught hiding the notes: Curly turns to Owen and says so (the busted beat), and then the retry comes up. Neither is
// the story's: it never hears of it (Rule 4).
const caught = (g: Game): Game => ({ ...g, holding: undefined, vel: zero, watch: { ...watchOf(g), caught: 0 } })

const busted = (g: Game): Game => ({
  ...g,
  busts: g.busts + 1,
  panel: { kind: 'busted', title: 'Curly', text: `"${CAUGHT_LINE}"`, buttons: [{ id: 'retry', label: 'Try again' }] },
})

// How Owen looks while he hides the notes at a spot (camp.ts): lifting the floorboard, up the ladder, digging.
export const hiding = (g: Game, reduced = false): HidePose | undefined => {
  const h = g.holding
  return g.space === 'camp' && h && isSpot(h.id) ? hidePose(h.id, h.progress / h.time, reduced) : undefined
}

export const beingCaught = (g: Game): boolean => g.watch?.caught !== undefined

const scolded = (g: Game, dt: number): Game => {
  const w = watchOf(g)
  const at = (w.caught ?? 0) + dt
  return at >= CAUGHT_TIME ? busted({ ...g, vel: zero }) : { ...g, vel: zero, watch: { ...w, caught: at } }
}

// Curly's attention, once a frame at the camp: he hears Owen's steps, his alarm runs down, the indicator fills while
// he can see him.
const attend = (g: Game, dt: number): Game => {
  if (g.space !== 'camp') return g
  const crouching = g.crouching === true
  const heard = listen(watchOf(g), g.t, { pos: g.pos, vel: g.vel, surface: surfaceAt(g.pos), crouching })
  const next = { ...g, watch: heard }
  return { ...next, watch: notice(heard, seen(next), dt, crouching) }
}

// The photo lab run, once a frame after Wade's step (photoLab.ts): the way in goes as he steps into the records room,
// the drawers' note as he walks out with the prints, and a watcher who sees him where he has no business stops him.
const labWatch = (g: Game, dt: number): Game => {
  if (!g.lab || g.space !== 'eielson') return g
  const s = labStep(g.lab, g.pos, g.facing, g.holding, dt, g.crouching === true)
  if (s.send && s.lab.found) return press({ ...g, lab: s.lab }, `note:${s.send}`)
  const sent = s.send ? sendNote(g, s.send) : g
  return s.lab.caught !== undefined ? { ...sent, lab: s.lab, holding: undefined, vel: zero } : { ...sent, lab: s.lab }
}

// Caught in the photo lab: the watcher's line plays, then the retry. The story never hears of it (Rule 4).
const labScolded = (g: Game, lab: Lab, dt: number): Game => {
  const next = scoldLab(lab, dt)
  if (next !== 'busted') return { ...g, vel: zero, lab: next }
  const w = catcher(lab)
  return { ...g, vel: zero, busts: g.busts + 1, panel: { kind: 'busted', title: w.who, text: `"${w.line}"`, buttons: [{ id: 'retry', label: 'Try again' }] } }
}

const retryLab = (g: Game, lab: Lab): Game => {
  const c = lab.checkpoint
  return { ...g, pos: c.at, facing: c.facing, view: c.facing, vel: zero, panel: undefined, holding: undefined, lab: restartLab(lab) }
}

// The Major's cabinet, once a frame after Wade's step (majorsCabinet.ts): the getaway's note goes as he steps out of the
// office with everything back, and the duty airman's light, or his ear while the screwdriver works, stops him.
const cabinetWatch = (g: Game, dt: number): Game => {
  if (!g.cabinet || g.space !== 'eielson') return g
  const s = cabinetStep(g.cabinet, g.pos, g.holding?.id === PRY_SPOT.id, dt, g.crouching === true)
  if (s.send) return press({ ...g, cabinet: undefined }, `note:${s.send}`)
  return s.cabinet.caught !== undefined ? { ...g, cabinet: s.cabinet, holding: undefined, vel: zero } : { ...g, cabinet: s.cabinet }
}

const cabinetScolded = (g: Game, c: Cabinet, dt: number): Game => {
  const next = scoldCabinet(c, dt)
  if (next !== 'busted') return { ...g, vel: zero, cabinet: next }
  return { ...g, vel: zero, busts: g.busts + 1, panel: { kind: 'busted', title: AIRMAN.who, text: `"${AIRMAN.line}"`, buttons: [{ id: 'retry', label: 'Try again' }] } }
}

const retryCabinet = (g: Game, c: Cabinet): Game => {
  const at = c.checkpoint
  return { ...g, pos: at.at, facing: at.facing, view: at.facing, vel: zero, panel: undefined, holding: undefined, cabinet: restartCabinet(c) }
}

// Lucy's search of the land office, once a frame after her step (recordsSearch.ts): the custodian or the patrol car
// catching her stops her, their line plays, and then the retry, from her desk. The story never hears of it (Rule 4).
const searchWatch = (g: Game, dt: number): Game => {
  if (!g.records || g.panel || g.space !== 'records') return g
  const records = searchStep(g.records, g.pos, g.holding?.id, dt)
  return records.caught ? { ...g, records, holding: undefined, vel: zero } : { ...g, records }
}

const searchScolded = (g: Game, s: Search, caught: NonNullable<Search['caught']>, dt: number): Game => {
  const next = scoldSearch(s, caught.by, caught.t, dt)
  if (next !== 'busted') return { ...g, vel: zero, records: next }
  const w = WATCHERS[caught.by]
  return { ...g, vel: zero, busts: g.busts + 1, panel: { kind: 'busted', title: w.who, text: `"${w.line}"`, buttons: [{ id: 'retry', label: 'Try again' }] } }
}

const retrySearch = (g: Game, s: Search): Game => {
  const c = startOf(s.from)
  return { ...g, pos: c.at, facing: c.facing, view: c.facing, vel: zero, panel: undefined, holding: undefined, records: restartSearch(s) }
}

// The sign-out book open in front of her: she reads along the line, and closes the book at its end.
const withPage = (g: Game, s: Search): Game => {
  const p = pageOf(g.story, s)
  return { ...g, records: s, panel: p && { kind: 'story', title: p.title, text: p.text, buttons: [p.last ? { id: 'page:close', label: 'Close the book.' } : { id: 'page:on', label: 'Read on along the line.' }] } }
}

const searchDone = (g: Game, s: Search, id: string): Game => {
  const h = searchHeld(s, id)
  if (h.send) return arrive(h.send.reduce(sendNote, { ...g, records: undefined }))
  if (id === PULL_SPOT.id) return { ...g, records: h.search, panel: { kind: 'story', ...DRAWER_LOOK, buttons: [close('Close the folder.')] } }
  return withPage(g, h.search)
}

// The dial's panel: the wheels, the number his fingers are on, and giving up on it for the screwdriver.
const DIAL_BUTTONS: readonly Button[] = [
  { id: 'dial:next', label: 'Move to the next number' },
  { id: 'dial:up', label: 'Turn it up one' },
  { id: 'dial:down', label: 'Turn it down one' },
  { id: 'dial:up10', label: 'Turn it up ten' },
  { id: 'dial:down10', label: 'Turn it down ten' },
  { id: 'dial:try', label: 'Try the handle' },
  { id: 'dial:pry', label: 'Give up on the dial. Get the screwdriver.' },
  close('Step back.'),
]

const dialPanel = (c: Cabinet): Panel => ({ kind: 'story', title: "The Major's cabinet", text: dialText(c), buttons: DIAL_BUTTONS })

const dialed = (g: Game, c: Cabinet, button: string): Game => {
  if (button === 'dial:pry') return { ...g, panel: undefined, cabinet: pry(c) }
  if (button !== 'dial:try') {
    const next = turnDial(c, button.slice(5) as Turn)
    return { ...g, cabinet: next, panel: dialPanel(next) }
  }
  const t = tryHandle(c, g.pos, g.facing)
  return t.send ? { ...sendNote(g, t.send), panel: undefined, cabinet: t.cabinet } : { ...g, cabinet: t.cabinet, panel: dialPanel(t.cabinet) }
}

// The hotel bar's set, once a frame while a song is on (hotelBar.ts): Wade sits and plays, and when the last song ends
// the note his hearing earned goes, and the story says what he heard.
const played = (g: Game, bar: Bar, dt: number): Game => {
  const next = barStep(bar, dt)
  if (setDone(next)) return press({ ...g, vel: zero, bar: undefined }, `note:${setNote(g.story, next)}`)
  return { ...g, vel: zero, bar: next }
}

// Stared at in the hotel bar: Tolliver's look holds, then the retry from the start of the song. The story never hears
// of it (Rule 4).
const barStared = (g: Game, bar: Bar, dt: number): Game => {
  const next = stared(bar, dt)
  if (next !== 'busted') return { ...g, vel: zero, bar: next }
  return { ...g, vel: zero, busts: g.busts + 1, panel: { kind: 'busted', title: 'Busted', text: 'That was way too obvious.', buttons: [{ id: 'retry', label: 'Try again' }] } }
}

const retryBar = (g: Game, bar: Bar): Game => {
  const back = restartBar(bar)
  const s = back.seat ? seatOf(back.seat) : undefined
  return { ...g, pos: s?.at ?? BAR_DOOR, facing: s?.facing ?? BAR_FACING, view: s?.facing ?? BAR_FACING, vel: zero, panel: undefined, holding: undefined, bar: back }
}

const endCard: Panel = {
  kind: 'end',
  title: 'End of the prologue',
  text: 'Act 1 begins. From here you play Wade.',
  buttons: [{ id: 'continue', label: 'Continue as Wade' }],
}

// The landlady, from the prologue town's ambient data: her greeting for this hour, and on the night a man came asking
// which room was Owen's, that exchange with the boarder, word for word.
const townsperson = (id: string) => {
  const p = prologueTown.find((a) => a.id === id)
  if (!p) throw new Error(`no townsperson ${id}`)
  return p
}

const capital = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1)

export const landladyPanel = (story: State): Panel => {
  const her = townsperson('landlady')
  const greet = say(story, her, 'greet', {})?.bit.lines.map((l) => l.text).join(' ') ?? ''
  const thread = prologueThreads.filter((t) => t.id === 'whichRoom' && within(story)(t.at))
  const overheard = thread.flatMap((t) => t.lines.map((l) => `${capital(townsperson(l.who).name)}: ${l.text}`))
  return { kind: 'talk', title: capital(her.name), text: [greet, ...overheard].filter(Boolean).join('\n\n'), buttons: [close('Go on up.')] }
}

// The letter to Lucy is the room scene's text, typed out at TYPE_RATE characters a second.
export const TYPE_RATE = 60

const letterLength = (g: Game): number => menu(g.story).text.length

export const typing = (g: Game): boolean => g.panel?.kind === 'letter' && (g.typed ?? 0) < letterLength(g)

const letterPanel = (story: State, done: boolean): Panel => {
  const m = menu(story)
  return {
    kind: 'letter',
    title: m.title,
    text: m.text,
    buttons: [done ? { id: 'fold', label: 'Fold it and leave it by the door' } : { id: 'finish', label: 'Finish the letter' }],
  }
}

const typed = (g: Game, n: number): Game => {
  const all = letterLength(g)
  const at = Math.min(all, n)
  return at < all ? { ...g, typed: at } : { ...g, typed: at, panel: letterPanel(g.story, true) }
}

// The panel's text as shown: the letter as far as it is typed, any other panel whole.
export const panelText = (g: Game): string =>
  g.night && g.panel
    ? night.panelOf(g.story, g.night).text
    : g.rash && g.panel
      ? rash.panelOf(g.story, g.rash).text
      : g.panel?.kind === 'letter'
        ? g.panel.text.slice(0, Math.floor(g.typed ?? 0))
        : (g.panel?.text ?? '')

// Whether a prop that shows the letter's state, or the cigarette Lucy dropped, is drawn.
export const shows = (g: Game, w: Mark | undefined): boolean =>
  w === undefined ||
  (isRecordsMark(w)
    ? recordsShows(w, g.records, g.pos, g.holding?.id)
    : w === 'doused'
    ? g.doused === true
    : w === 'posting'
      ? g.holding?.id === POST_BOX
      : w === 'parked'
        ? !flying(g.flight)
        : w === 'mess'
          ? messy(g.lab, g.holding)
          : w === 'pried'
            ? pried(g.cabinet)
            : w === 'roll'
              ? rollOut(g.story)
              : w === 'wrecked'
                ? !gliding(g.crash)
                : w === 'burning'
                  ? atWreck(g.story) || (g.night?.run.fire !== undefined && burning(g.night.run.fire))
                  : w === 'charge'
                    ? g.rashNight?.phase === 'build'
                    : w === 'stamped'
                      ? g.night?.run.carried.signal === 'stampX' && g.night.run.carried.signalled
                      : w === 'fuseLit'
                        ? g.space === 'iceJam' && fuseLit(g.story)
                        : w === 'jakePresent'
                          ? g.space === 'breakupTown' && jakePresent(g.story)
                          : w === 'racked'
                          ? rackHangs(g.brawl)
                          : w === 'shroud'
                            ? shrouded(g.story)
                            : w === 'thread'
                              ? smells(g.pos)
                              : w === 'column'
                                ? signalled(g.story)
                                : (w === 'folded') === (g.letter === 'folded'))

// Lucy's menu with the folder first, so no key picks decision 5 by default.
const confessionPanel = (story: State): Panel => {
  const p = storyPanel(story, allNotes(story))
  return { ...p, buttons: [OPEN_FOLDER, ...p.buttons] }
}

// Turning the folder's leaves, or handing it back to the live 3D room (or fallback menu). The story hears nothing of it.
const leafed = (g: Game, button: string): Game => {
  const folder = leafOf(button)
  return { ...g, folder, panel: folder === undefined ? (g.staged ? undefined : confessionPanel(g.story)) : folderPanel(folder) }
}

export const interact = (g: Game): Game => {
  if (g.cutscene) return g
  if (flying(g.flight)) return touchDown(g)
  if (crashing(g.crash)) return comeTo(g)
  if (playing(g.arm)) return inArm(g, { ...g.arm, t: timeOf(g.arm.beat) })
  // In the hotel bar, mid-song, interact is the strum (hotelBar.ts).
  if (g.space === 'hotelBar' && g.bar?.song) return { ...g, bar: strum(g.bar) }
  const target = focus(g)
  if (!target && canWarmHands(g)) return { ...g, vel: zero, holding: { id: WARM_HANDS, progress: 0, time: warmHoldTime() } }
  if (!target) return canRead(g) ? { ...g, vel: zero, holding: { id: READ_LETTER, progress: 0, time: READ_HOLD } } : canLight(g) ? { ...g, vel: zero, holding: { id: CIGARETTE, progress: 0, time: LIGHT_TIME } } : g
  const id = target.id
  // A dig at Owen's camp takes twice as long with white hands and resumes partial progress (owensCamp.ts).
  if (g.space === 'owensCamp' && g.dig && target.hold && isDigSpot(id)) {
    const time = digHoldTime(g.dig)
    return { ...g, vel: zero, holding: { id, progress: spotProgress(g.dig, id) * time, time } }
  }
  if (target.hold) return { ...g, vel: zero, holding: { id, note: target.note, progress: 0, time: target.hold } }
  if (g.space === 'bar') {
    if ((id === 'wade' || id === 'munitions') && target.note) return press(g, `note:${target.note}`)
    if (id === JUKEBOX_SPOT.id) return { ...g, vel: zero, panel: jukeboxPanel }
    if (id === 'door' && target.note) return arrive(sendNote(g, target.note))
  }
  if (g.space === 'boarding') {
    if (id === 'landlady') return beginCutscene(g, 'p_boarding_landlady')
    if (id === 'stair') return arrive(g)
    if (id === 'front') return arrive(g)
  }
  if (g.space === 'room') {
    if (id === 'desk') return { ...g, panel: letterPanel(g.story, false), typed: 0 }
    if (id === 'bed' && target.note) return { ...g, vel: zero, holding: undefined, sleeping: 0 }
    if (isRoomThing(id)) return useRoom(g, id) ?? g
    if (id === 'downstairs') return enter(g, 'boarding', STAIR_FOOT, 0)
  }
  if (g.space === 'camp' && id === 'plane') return arrive(g)
  if (g.space === 'downtown') {
    const door = doors.find((d) => d.id === id)
    if (door && doorOpen(g, id)) {
      if (door.id === 'floatDock' && g.story.scene === 'p_dock') return beginCutscene(g, 'p_dock_greeting')
      return door.via ? enter(g, door.via) : arrive(g)
    }
    if (door?.locked) return { ...g, panel: locked(door.title) }
  }
  // Act 1, Act 2 & Act 3 staged cutscenes and diegetic world actions.
  const act1Cut = act1SpotCutscene(g.space, g.story.scene, id)
  if (act1Cut) return beginCutscene(g.space === 'office' ? douse(g) : g, act1Cut)
  const act2Cut = act2SpotCutscene(g.space, g.story, id, g.lab?.method)
  if (act2Cut) return beginCutscene(g.space === 'highway' && id === WHEEL.id ? atWheel(g, stageTime(g.story)) : g, act2Cut)
  const act3Cut = act3SpotCutscene(g.space, g.story, id, allExamined(g.wreck))
  if (act3Cut) {
    const next = g.space === 'wreck' && g.wreck && isClue(id) ? { ...g, wreck: examine(g.wreck, id) } : g
    return beginCutscene(next, act3Cut)
  }
  const act4Cut = act4SpotCutscene(g.space, g.story, id)
  if (act4Cut) return beginCutscene(g, act4Cut)
  if (g.space === 'line') {
    if (id === 'tent') return enter(g, 'helpTent')
    if (target.note) return press(g, `note:${target.note}`)
  }
  if (g.space === 'jail' && target.note) return press(g, `note:${target.note}`)
  if (g.space === 'helpTent' && target.note) return press(g, `note:${target.note}`)
  // At St. Joseph's in winter Eli meets Wade in the ward (`a3_home`), and in the parking lot (`a3_eli`) decision 4 is
  // deliberate and untimed: diegetic spots send the story's notes directly after the setup cutscene.
  if (g.space === 'hospital' && target.note) return press(g, `note:${target.note}`)
  if (g.space === 'hospitalLot' && target.note) return press(g, `note:${target.note}`)
  if (g.space === 'hospital') return { ...g, panel: storyPanel(g.story, allNotes(g.story), [close('Step back.')]) }
  if (g.space === 'hospitalLot') return { ...g, vel: zero, panel: storyPanel(g.story, allNotes(g.story)) }
  if (g.space === 'office') {
    if (id === 'ledgers') return { ...g, carrying: 'ledger' }
    if (id === 'handLedger') return { ...g, carrying: undefined }
    if (target.note) return press(douse(g), `note:${target.note}`)
  }
  if (g.space === 'cabin' && target.note) return press(g, `note:${target.note}`)
  if (g.space === 'pan') {
    if (id === STAND_UP_SPOT.id && starts(g.story)) return mirror({ ...g, panel: undefined }, begin('gotUp', roomOf(spaces.pan.props, spaces.pan.figures)))
    if (id === STAY_SEATED_SPOT.id && starts(g.story)) return mirror({ ...g, panel: undefined }, begin('stayedSeated', roomOf(spaces.pan.props, spaces.pan.figures)))
  }
  // Diegetic world actions in Act 2 & Act 3 spaces (eielson, kitchen, strip/steak/hangar, cafe, highway, wreck, search).
  if (g.space === 'eielson' && target.note) return press(g, `note:${target.note}`)
  if (g.space === 'kitchen') {
    if (id === TAKE_GRID_SPOT.id) return press(g, GO.id)
    if (target.note) return press(g, `note:${target.note}`)
  }
  if (isStripSpace(g.space) && target.note) return press(g, `note:${target.note}`)
  if (g.space === 'cafe' && target.note) return press(g, `note:${target.note}`)
  if (g.space === 'highway' && target.note) return press(g, `note:${target.note}`)
  if (g.space === 'wreck' && target.note) return press(g, `note:${target.note}`)
  if (g.space === 'search' && target.note) return press(g, `note:${target.note}`)
  // In the photo lab the scene's own menu asks when Wade goes back to the records room; whether he does was Lucy's.
  if (g.space === 'eielson' && id === LAB_SPOT.id) return { ...g, panel: storyPanel(g.story, counterNotes(allNotes(g.story)), [close('Step back.')]) }
  // The Major at his desk, Wade's bunk, Lucy's desk the day she is let go, Barnette at his: the scene's own text and its
  // one note (Act 3 spaces not yet converted).
  if ((g.space === 'eielson' && beatSpot(g.story, id)) || isTransitionSpace(g.space)) return { ...g, vel: zero, panel: storyPanel(g.story, allNotes(g.story), [close('Not yet.')]) }
  // At the drawers the records room's menu asks how Wade searches them; once he has picked, holding searches them, and
  // letting go keeps what he has done.
  if (g.space === 'eielson' && id === DRAWERS.id && g.lab) {
    const l = g.lab
    return l.method ? { ...g, vel: zero, holding: { id, progress: l.searched, time: searchTime(l) } } : { ...g, panel: storyPanel(g.story, allNotes(g.story), [close('Step back.')]) }
  }
  // In the Major's dark office: the desk under the flashlight, and the dial.
  if (g.space === 'eielson' && id === DESK_SPOT.id && g.cabinet) return { ...g, cabinet: lookDesk(g.cabinet), panel: { kind: 'story', title: "The Major's desk", text: DESK_LOOK, buttons: [close('Step back.')] } }
  if (g.space === 'eielson' && id === DIAL_SPOT.id && g.cabinet) return { ...g, vel: zero, panel: dialPanel(g.cabinet) }
  // At the bush strip, the Pan's booth and the hangar door the scene's own menu opens; watching Curly work is only a
  // look, with no note and none of the scene's text (bushStrip.ts).
  if (isStripSpace(g.space)) {
    const u = useSpot(g.story, g.space, id)
    if (u?.quiet) return { ...g, vel: zero, look: u.look, panel: { kind: 'talk', title: menu(g.story).title, text: '', buttons: u.back ? [close(u.back)] : [] } }
    if (u) return { ...g, panel: storyPanel(g.story, u.notes, u.back ? [close(u.back)] : []) }
  }
  // At the café counter Dottie's read and the scene's menu come up (dottiesCafe.ts).
  if (g.space === 'cafe' && id === COUNTER_SPOT.id) return { ...g, panel: storyPanel(g.story, allNotes(g.story), [close('Step back.')]) }
  // Act 4 breakup town, Ashby's hotel lunches, and the courthouse steps: diegetic choice spots send notes directly.
  if (isAct4TownSpace(g.space)) {
    if (target.note) return press(g, `note:${target.note}`)
    const back = act4TownBack(g.story)
    return { ...g, vel: zero, panel: storyPanel(g.story, allNotes(g.story), back ? [close(back)] : []) }
  }
  // At Jake, once the bundle is found, the scene's own text and its way home come up.
  if (g.space === 'owensCamp' && id === JAKE) return { ...g, vel: zero, panel: storyPanel(g.story, allNotes(g.story), [close('Not yet.')]) }
  // Lucy says it, and decision 5 is Wade's: her folder opens tactilely via folderSpot, and diegetic spots send stay/walk/turn.
  if (isConfessionSpace(g.space)) {
    if (isFolderSpot(id)) return { ...g, vel: zero, folder: 0, panel: folderPanel(0) }
    if (target.note) return press(g, `note:${target.note}`)
    return { ...g, vel: zero, panel: confessing(g.story) ? confessionPanel(g.story) : storyPanel(g.story, allNotes(g.story), [close('Not yet.')]) }
  }
  // At the wreck's hatch Wade reaches down for Lucy, and the snow gives (brokenArm.ts).
  if (g.space === 'wreck' && id === REACH) return inArm(g, { beat: 'fall', t: 0 })
  // At the wreck, Wade examines each engine clue one-handed; once all three are examined, waking Jake opens a3_wreck's
  // own menu (wreck.ts).
  if (g.space === 'wreck' && g.wreck && isClue(id)) {
    const d = CLUE_DETAIL[id]
    return { ...g, vel: zero, look: id, wreck: examine(g.wreck, id), panel: { kind: 'story', title: d.title, text: d.text, buttons: [close('Step back.')] } }
  }
  if (g.space === 'wreck' && id === JAKE_SPOT.id && allExamined(g.wreck)) {
    return { ...g, vel: zero, panel: storyPanel(g.story, allNotes(g.story), [close('Not yet.')]) }
  }
  // At the hunting cabin: on the confront path, Curly fights to the car on the combat core; on warn or ignore, the
  // scene's own menu opens at once (huntingCabin.ts).
  if (g.space === 'huntingCabin' && id === CABIN_SPOT.id)
    return variantOf(g.story) === 'confront' ? mirrorScuffle({ ...g, panel: undefined }, beginScuffle(spaces.huntingCabin.props)) : menuPanel({ ...g, vel: zero })
  // At the officer the scene's own text is his read of Wade's heat, and its menu is walking on. He has his say whatever
  // Wade does: there is no stepping back from it.
  if (g.space === 'street' && id === OFFICER_SPOT.id) return { ...g, vel: zero, panel: storyPanel(g.story, allNotes(g.story)) }
  // In Curly's hangar the officer lays Wade's cut line beside the coil: the camera goes close on the two braids and
  // the scene's own text and its one note (`goInside`) come up (curlysHangar.ts).
  if (g.space === 'curlysHangar' && id === HANGAR_BENCH_SPOT.id) return { ...g, vel: zero, look: 'lineMatch', panel: storyPanel(g.story, allNotes(g.story)) }
  // At the wheel the scene's menu asks what Wade does now; during the stage, interact skips to its end first.
  if (g.space === 'highway' && id === WHEEL.id) return { ...atWheel(g, stageTime(g.story)), panel: storyPanel(g.story, allNotes(g.story), [close('Sit a minute.')]) }
  // At the breakup ice jam each staged spot sends its diegetic note or falls back to the scene's own menu (iceJam.ts).
  if (g.space === 'iceJam') {
    if (target.note) return press(g, `note:${target.note}`)
    const u = useIceJamSpot(g.story, id)
    if (u) return { ...g, vel: zero, panel: storyPanel(g.story, u.notes, u.back ? [close(u.back)] : []) }
  }
  // In the hall the meeting's spots are its notes: going out the door, walking up to the front; staying at the back is
  // held, and its note goes when the hold ends. After the meeting the door is the scene's way on.
  const hallSends = g.space === 'hall' ? (target.note ?? hallNote(g.story, id)) : undefined
  if (hallSends) {
    const next = sendNote(g, hallSends)
    return arrive({ ...next, pos: standFor(next.story, g.pos, hallSends), vel: zero })
  }
  // At the barracks door the runner's knock plays a brief cutscene, and Wade goes out to her; the car takes its note.
  if (g.rashNight && id === DOOR_SPOT.id) return beginCutscene({ ...g, vel: zero, rashNight: answered(g.rashNight) }, 'a3_rash_none_knock')
  if (g.rashNight && id === CAR_SPOT.id) return press(g, `note:${target.note}`)
  if (g.space === 'flood' && id === 'skiff') return press(g, 'note:continue')
  // A stool in the hotel bar: Wade sits and the next song starts.
  if (g.space === 'hotelBar' && g.bar && isSeat(id)) {
    const s = seatOf(id)
    return { ...g, pos: s.at, facing: s.facing, view: s.facing, vel: zero, bar: sit(g.bar, id) }
  }
  return g
}

export const press = (g: Game, button: string): Game => {
  if (g.night) return button.startsWith('night:') ? nightPressed(g, g.night, button) : g
  if (g.rash) return button.startsWith('rash:') ? rashPressed(g, g.rash, button) : g
  // The order prompt after the crash starts the night instead of sending the note: the night sends it at first light.
  const begun = button.startsWith('note:') ? night.begins(g.story, button.slice(5)) : undefined
  if (begun) return withNight({ ...g, panel: undefined, cutscene: undefined, staged: undefined }, begun)
  // Picking burn or gunpoint at a3_rash starts the lead-in instead of sending the note: Lucy's interception sends it.
  const begunRash = button.startsWith('note:') ? rash.begins(g.story, button.slice(5)) : undefined
  if (begunRash) return withRash({ ...g, panel: undefined }, begunRash)
  if (button === 'close') return g.cutscene ? skipActiveCutscene(g) : { ...g, panel: undefined, look: undefined }
  if (button === 'retry') return g.lab ? retryLab(g, g.lab) : g.cabinet ? retryCabinet(g, g.cabinet) : g.records ? retrySearch(g, g.records) : g.bar ? retryBar(g, g.bar) : g.rashNight ? rashTo(g, walkOut) : enter(g, g.space)
  if (button.startsWith('page:') && g.records?.page !== undefined) return withPage(g, { ...g.records, page: button === 'page:on' ? g.records.page + 1 : undefined })
  if (button.startsWith('dial:') && g.cabinet) return dialed(g, g.cabinet, button)
  if (button.startsWith('folder:') && confessing(g.story)) return leafed(g, button)
  if (button === 'restart') return start()
  const picked = pickSong(g, button)
  if (picked) return picked
  if (button === 'continue') return arrive(g)
  const opened = openedOf(button)
  if (opened && g.space === 'pan' && starts(g.story)) return mirror({ ...g, panel: undefined }, begin(opened, roomOf(spaces.pan.props, spaces.pan.figures)))
  if (g.home) {
    if (button === 'finish') return { ...g, home: penDown(g.home) }
    if (!button.startsWith('note:') || g.home.writing) return g
    const note = button.slice(5)
    return { ...sendNote(g, note), home: choose(g.home, note) }
  }
  if (button === 'finish') return typed(g, letterLength(g))
  if (button === 'fold') return beginCutscene({ ...g, panel: undefined, typed: undefined, letter: 'folded' }, 'p_letter_seal')
  if (button.startsWith('note:')) {
    // In the photo lab the way in and the drawers' method are the run's to play out; the notes go as it goes.
    const lab = g.space === 'eielson' ? pickLab(g.story, g.lab, button.slice(5), g.pos, g.facing) : undefined
    if (lab) return { ...g, panel: undefined, staged: undefined, lab }
    // The talk at the Silver Pan runs the record out, so the room is quiet for Wade's guitar (barTalk.ts).
    const next = sendNote(g.space === 'bar' ? { ...g, record: undefined } : g, button.slice(5))
    // Picking a way at the search's prompt puts Wade on skis on that route where the team split (skiing.ts).
    const way = g.space === 'search' ? routeOfNote(button.slice(5)) : undefined
    if (way) return skiOff(next, way)
    // Climbing into the plane at the float sends the story to the camp; the flight plays out before Owen is there.
    if (takesOff(g.story, next.story)) return takeOff(next)
    if (!leftPrologue(g.story, next.story)) return arrive(next)
    // Climbing into the skiff sends the story on; the ride plays out before the end card comes up.
    return g.space === 'flood' ? board(next) : { ...next, panel: endCard }
  }
  return g
}

const seated = (g: Game, ride: number): Game => {
  const r = boatIn(g.space).course.at(ride)
  return { ...g, ride, pos: r.seat, facing: r.heading, view: r.heading, vel: zero }
}

const board = (g: Game): Game => ({ ...seated(g, 0), panel: undefined, holding: undefined })

// The ride: the boat poles on along its course whatever the player does. At the end of the skiff's the end card comes
// up on the black; Eli's stops with the body off the bow, and Wade leans over to the knot (knot.ts).
const ride = (g: Game, dt: number): Game => {
  const course = boatIn(g.space).course
  const t = (g.ride ?? 0) + dt
  if (t < course.time) return seated(g, t)
  if (g.space === 'flood') return { ...seated(g, t), panel: endCard }
  // A link straight to a scene after the look (Eli looking at the knot) plays Eli's reaction cutscene.
  const end = seated(g, course.time)
  const endCut = act1ArrivalCutscene('cabin', end.story.scene)
  if (endCut) return beginCutscene(end, endCut)
  return available(end).length ? end : menuPanel(end)
}

// The flight north: the plane goes on along its course whatever the player does, over town and then down at the camp,
// and interact skips it. Owen steps out at the camp where the walk there always starts.
const takesOff = (from: State, to: State): boolean => place(from) === 'floatDock' && place(to) === 'surveyCamp'

const inFlight = (g: Game, t: number): Game => {
  const seat = seatAt(t, OWEN_SEAT)
  const leg = legAt(t)
  const here = leg === g.space ? g : enter(g, leg)
  return { ...here, flight: t, pos: seat.at, facing: seat.heading, view: seat.heading, vel: zero }
}

const takeOff = (g: Game): Game => inFlight({ ...g, panel: undefined, holding: undefined }, 0)

const touchDown = (g: Game): Game => beginCutscene(enter(g, 'camp'), 'p_camp_arrival')

const fly = (g: Game, dt: number): Game => {
  const t = (g.flight ?? 0) + dt
  return t >= FLIGHT_TIME ? touchDown(g) : inFlight(g, t)
}

// The roadside stop: Wade at the wheel `stop` seconds in, the truck going on along its track whatever the player does;
// at the end the scene's menu comes up.
const atWheel = (g: Game, stop: number): Game => {
  const seat = wheelSeat(g.story, stop)
  return { ...g, stop, pos: seat.at, facing: seat.heading, view: seat.heading, vel: zero }
}

const roadside = (g: Game, dt: number): Game => {
  const t = Math.min((g.stop ?? 0) + dt, stageTime(g.story))
  const at = atWheel(g, t)
  if (t < stageTime(g.story)) return at
  const heatCut = act2SpotCutscene('highway', at.story, WHEEL.id)
  return heatCut ? beginCutscene(at, heatCut) : menuPanel(at, [close('Sit a minute.')])
}

// Owen's second letter, read mitts off: the line about where he put things.
const owenLetterPanel = (story: State): Panel => ({ kind: 'story', title: LETTER_TITLE, text: letterLine(story), buttons: [close('Mitts back on.')] })

// A spot dug to the bottom (owensCamp.ts): its note, if the story takes one, goes. A wrong first spot plays the
// reread cutscene: twenty minutes of light mitts off for Owen's letter line.
const dugOut = (g: Game, d: Dig, spot: CacheSpot): Game => {
  const r = dugAt(g.story, d, spot, g.pos, g.facing)
  const sent = r.send ? sendNote({ ...g, dig: r.dig }, r.send) : { ...g, dig: r.dig }
  if (!r.send || !digging(sent.story)) return sent
  return beginCutscene({ ...sent, dig: reread(r.dig) }, wrongSpotCutsceneId(sent.story.owenCache))
}

// The cold and the light at Owen's camp, once a frame: mitts off while she digs or reads. Freezing too long or the
// light gone is a fade to the last checkpoint, with what she had dug then; the story never hears of it (Rule 4).
// While holding a winter camp action, the survival clock advances at workRate so real-time holds stay ergonomic while
// keeping the full in-world clock and cold cost intact.
const campCold = (g: Game, dt: number): Game => {
  if (g.space !== 'owensCamp' || !g.dig || !digging(g.story)) return g
  const working = g.holding !== undefined && g.holding.id !== WARM_HANDS
  const rate = workRate(g.holding?.id)
  const r = digStep(g.dig, digExposure(length(g.vel) > 0.1 || (working && g.holding?.id !== READ_LETTER), working), dt * rate)
  if (!r.failed) return { ...g, dig: r.dig }
  const c = r.dig.carried
  return { ...g, dig: r.dig, pos: c.at, facing: c.facing, view: c.facing, vel: zero, holding: undefined, busts: g.busts + 1, panel: { kind: 'busted', title: FAILED[r.failed], text: '', buttons: [close('Try again')] } }
}

const finish = (g: Game, h: Holding): Game => {
  const done = { ...g, holding: undefined }
  if (h.id === CIGARETTE) return { ...done, lit: true }
  if (h.id === POST_BOX) return { ...done, mailed: true }
  if (g.space === 'owensCamp' && g.dig && h.id === WARM_HANDS) return { ...done, dig: warmed(g.dig) }
  if (g.space === 'owensCamp' && g.dig) return h.id === READ_LETTER ? { ...done, panel: owenLetterPanel(g.story) } : dugOut(done, g.dig, h.id as CacheSpot)
  if (g.rashNight) {
    const next = did(g.rashNight, h.id)
    return 'space' in next ? rashTo(done, next) : { ...done, rashNight: next }
  }
  if (h.id === DRAWERS.id && g.lab) return { ...done, lab: searched(g.lab) }
  if (g.records) return searchDone(done, g.records, h.id)
  if (g.cabinet && cabinetSpot(g.cabinet, h.id)) {
    const t = cabinetHeld(g.cabinet, h.id, g.pos, g.facing)
    return t.send ? { ...sendNote(done, t.send), cabinet: t.cabinet } : { ...done, cabinet: t.cabinet }
  }
  if (!h.note) return done
  if (isSpot(h.id)) return { ...sendNote(done, h.note), hidden: h.id }
  return press(done, `note:${h.note}`)
}

export const inReach = (g: Game, id: string): boolean => {
  const spot = available(g).find((i) => i.id === id)
  return spot !== undefined && distance(g.pos, spot) <= spot.r
}

const hold = (g: Game, input: Input, dt: number): Game => {
  const h = g.holding
  if (!h) return g
  if (!input.hold || (h.id !== CIGARETTE && h.id !== READ_LETTER && h.id !== WARM_HANDS && !inReach(g, h.id))) {
    const dig = g.space === 'owensCamp' && g.dig && isDigSpot(h.id) ? saveProgress(g.dig, h.id, h.progress / h.time) : g.dig
    return { ...g, holding: undefined, dig }
  }
  if (isSpot(h.id) && watchOf(g).aware >= 1) return caught(g)
  const progress = h.progress + dt
  return progress < h.time ? { ...g, holding: { ...h, progress } } : finish(g, h)
}

const turn = (from: number, to: number, rate: number): number => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + Math.max(-rate, Math.min(rate, d))
}

const toward = (from: Vec, to: Vec, rate: number): Vec => {
  const d = sub(to, from)
  return length(d) <= rate ? to : add(from, scale(normalize(d), rate))
}

export const ahead = (facing: number): Vec => vec(Math.sin(facing), Math.cos(facing))

export const topSpeed = (input: Input, interior: boolean): number => (input.run ? (interior ? INDOOR_PACE : JOG) : WALK)

const walk = (g: Game, input: Input, dt: number): Game => {
  const push = Math.min(1, length(input.dir))
  const heading = push > 0 ? angleTo(zero, input.dir) : g.facing
  const facing = push > 0 ? turn(g.facing, heading, TURN_RATE * dt) : g.facing
  const off = angleBetween(facing, heading)
  const space = spaces[g.space]
  const interior = isIndoors(g)
  // At Owen's camp in winter the snow underfoot sets the pace and run; on the flooded street deep water does the same
  // (lucyFooting.ts, hazards.ts); numb feet slow it as they do the night's walks and the skis (survival.ts, pace).
  const foot =
    space.id === 'owensCamp'
      ? campFooting(pov(g.story), g.pos)
      : space.id === 'line'
        ? wadeFooting(g.pos, standAt(space, g.pos))
        : undefined
  const pace = (foot?.pace ?? 1) * (space.id === 'owensCamp' && g.dig ? footPace(g.dig.body) : 1)
  const crouching = input.crouch === true && !input.run
  const canRun = input.run === true && !crouching && (foot?.run ?? true)
  const speed = topSpeed({ ...input, run: canRun }, interior) * (crouching ? CROUCH_PACE : 1)
  const want = off <= TURN_GO ? speed * push * Math.cos(off) * pace : 0
  const vel = toward(g.vel, scale(ahead(facing), want), (want >= length(g.vel) ? (interior ? INDOOR_ACCEL : ACCEL) : DECEL) * dt)
  const arriving = push > 0 && input.limit !== undefined && length(vel) * dt >= input.limit
  const step = arriving ? scale(normalize(input.dir), input.limit ?? 0) : scale(vel, dt)
  const pos = length(step) > 0 ? move(g.pos, step, length(step), solids(space, g.story, g.path)) : g.pos
  return { ...g, pos, facing, vel: arriving ? zero : dt > 0 ? scale(sub(pos, g.pos), 1 / dt) : g.vel, crouching: crouching || undefined }
}

// On the flooded street the water has its turn after Wade's step: the current, debris, what's under it (hazards.ts).
const water = (g: Game, dt: number): Game => (g.space === 'line' ? wash(g, dt, standAt(spaces.line, g.pos), solids(spaces.line, g.story, g.path)) : g)

// Asleep: the screen fades and holds on the date card; at the end the night's note goes and the morning begins.
const slumber = (g: Game, dt: number): Game => {
  const sleeping = (g.sleeping ?? 0) + dt
  return sleeping < SLEEP_TIME ? { ...g, sleeping, vel: zero } : arrive(sendNote({ ...g, sleeping: undefined }, 'sleep'))
}

export const tick = (g: Game, input: Input, dt: number): Game => {
  const t = g.t + dt
  if (g.cutscene) {
    if (g.cutscene.preview) return { ...g, vel: zero }
    const next = stepCutscene(g.cutscene, dt)
    return isCutsceneDone(next) ? handoffCutscene({ ...g, cutscene: next, t }) : { ...g, cutscene: next, vel: zero, t }
  }
  if (g.sleeping !== undefined) return slumber({ ...g, t }, dt)
  if (g.home?.writing) return pen({ ...g, vel: zero, t }, g.home, dt)
  if (typing(g)) return typed({ ...g, vel: zero, t }, (g.typed ?? 0) + TYPE_RATE * dt)
  if (g.night) return nightTick({ ...g, t }, g.night, dt)
  if (g.rash) return rashTick({ ...g, t }, g.rash, dt)
  if (crashing(g.crash)) return inCrash({ ...g, t }, g.crash + dt)
  if (g.panel) return { ...g, vel: zero, t: g.space === 'camp' ? g.t : t }
  if (playing(g.arm)) return inArm({ ...g, t }, { ...g.arm, t: g.arm.t + dt })
  if (flying(g.flight)) return fly({ ...g, t }, dt)
  if (riding(g.ride)) return ride({ ...g, t }, dt)
  // On the highway Wade stays at the wheel: the stage plays, then he sits parked and only looks around.
  if (g.space === 'highway') return staged(g.story, g.stop) ? roadside({ ...g, t }, dt) : { ...g, t, vel: zero, view: input.view ?? g.view }
  if (g.swept !== undefined) return wash({ ...g, t }, dt, 0, [])
  if (beingCaught(g)) return scolded({ ...g, t }, dt)
  if (g.lab?.caught !== undefined) return labScolded({ ...g, t }, g.lab, dt)
  if (g.cabinet?.caught !== undefined) return cabinetScolded({ ...g, t }, g.cabinet, dt)
  if (g.records?.caught) return searchScolded({ ...g, t }, g.records, g.records.caught, dt)
  if (g.bar?.caught !== undefined) return barStared({ ...g, t }, g.bar, dt)
  if (g.bar?.song) return played({ ...g, t }, g.bar, dt)
  if (rashHeld(g.rashNight)) return rashNight({ ...g, t }, dt)
  if (g.brawl) return brawling({ ...g, t }, g.brawl, input, dt)
  if (g.scuffle) return scuffling({ ...g, t }, g.scuffle, input, dt)
  if (g.ski) return skied({ ...g, t }, g.ski, input, dt)
  const walked = attend(water(walk({ ...g, t }, input, dt), dt), dt)
  const after = hold({ ...walked, view: input.view ?? walked.facing }, input, dt)
  return rashNight(campCold(searchWatch(cabinetWatch(labWatch(douse(after), dt), dt), dt), dt), dt)
}

// The player is whoever the story's pov(state) says (pov.ts).
export const playerBody = (g: Game): Body => bodyFor(g.story, g.space === 'flood' && riding(g.ride))

// The player stands in the world only in a space of the story's act: not over the story backdrop, and not in the
// prologue's flood under the end card, where the story has already moved on to Wade.
export const inWorld = (g: Game): boolean =>
  riding(g.ride) ? !ended(g) : spaces[g.space].act === menu(g.story).act || sceneSpace(g.story) === g.space

// On the stool at the Silver Pan's counter, where ordering puts Owen (barTalk.ts), until he walks off it.
export const onStool = (g: Game): boolean => g.space === 'bar' && g.pos.x === ORDER_STOOL.x && g.pos.z === ORDER_STOOL.z

const sitting = (g: Game): boolean => onStool(g) || riding(g.ride) || flying(g.flight) || gliding(g.crash) || (g.arm !== undefined && stanceOf(g.arm).seated) || g.space === 'highway' || (g.space === 'pan' && (!g.brawl || wade(g.brawl).stance === 'seated')) || (g.space === 'hotelBar' && g.bar?.song !== undefined) || g.rashNight?.phase === 'bunk'

const skiSpeed = (g: Game): number => {
  if (!g.ski || g.ski.down > 0) return 0
  return terrainOf(gradeAt(g.pos, g.facing)) === 'down' ? 0 : Math.min(1.2, length(g.vel) * 0.4)
}

// At the survey camp Owen sneaks while moving in cover, closing in on a hide spot, or while Curly is glancing, looking
// or alarmed; on open gravel with Curly's back turned, or once the notes are hidden, he walks normally.
const sneakingInCamp = (g: Game): boolean => {
  if (g.space !== 'camp' || g.hidden !== undefined) return false
  if (isCover(g.pos)) return true
  const w = watchOf(g)
  const p = curlyNow(g)
  return p.eyes || p.beat === 'glance' || w.alarm !== undefined
}

const talkingInCamp = (g: Game): boolean =>
  g.space === 'camp' && g.panel !== undefined && g.panel.kind !== 'busted' && distance(g.pos, curlyNow(g).at) < 3.2

export const playerMotion = (g: Game): Motion => ({
  speed: g.ski ? skiSpeed(g) : length(g.vel),
  sneaking: g.crouching === true || sneakingInCamp(g),
  activity: sitting(g) ? 'sit' : 'stand',
  talking: talkingInCamp(g),
})

// The clip and playback rate for the player's body, uniting camp hiding poses with normal locomotion and reduced motion.
export const playerClip = (g: Game, reduced = false): Readonly<{ clip: ClipId; rate: number }> => {
  const hid = hiding(g, reduced)
  if (hid) return { clip: hid.clip, rate: hid.rate }
  const motion = playerMotion(g)
  const clip = clipFor(motion)
  const rate = playbackRate(clip, motion.speed)
  return { clip, rate: reduced && motion.speed <= 0.15 ? 0.6 : rate }
}

// How high Owen's feet are: on the plane's cabin floor in the air, on the skiff's floor while riding, on the pickup's cab
// floor on the highway, else on whatever deck he stands on (the flood's porch and walkway), else the ground (sunk into
// deep floodwater in line so WATER_Y reads at true depth).
export const footY = (g: Game): number =>
  flying(g.flight)
    ? seatAt(g.flight, OWEN_SEAT).y
    : gliding(g.crash)
      ? lucySeat(g.crash ?? 0).y
      : g.arm
        ? stanceOf(g.arm).y
        : riding(g.ride)
          ? boatIn(g.space).deck
          : g.space === 'highway'
            ? standAt(spaces.highway, g.pos) + CAB_FLOOR
            : g.space === 'camp' || g.space === 'owensCamp'
              ? groundY(g.pos.x, g.pos.z)
              : g.space === 'search'
                ? heightAt(g.pos)
                : g.space === 'line'
                  ? standAt(spaces.line, g.pos) - wadeSink(g.pos, standAt(spaces.line, g.pos))
                  : standAt(spaces[g.space], g.pos)

// Whether the player is inside a building: the space itself is interior, or Wade is inside one of Eielson's
// walkable buildings (eielson.ts).
export const isIndoors = (g: Game): boolean => spaces[g.space].interior || (g.space === 'eielson' && eielsonIndoors(g.pos))

// Resting camera pitch while skiing: looks slightly ahead along the slope grade so the pitch tracks the downhill
// right from the crest and levels out entering the flats, clamped to the camera's pitch bounds.
export const skiRestPitch = (pos: Vec, facing: number): number => {
  const lookAhead = add(pos, scale(ahead(facing), 1.5))
  return Math.max(PITCH_MIN, Math.min(PITCH_MAX, Math.atan(gradeAt(lookAhead, facing)) * 0.8))
}

// Per-situation camera framing: over-cab/over-wing chase on staged vehicles so solid hulls never block the view,
// downhill/uphill slope pitch on skis, and immediate smooth yaw alignment when sitting down on a hotel bar stool.
export const cameraOptions = (g: Game): FollowOptions | undefined => {
  if (g.space === 'highway') return { arm: 4.4, lift: 1.1, shoulder: 0, restPitch: (-6 * Math.PI) / 180 }
  if (gliding(g.crash)) return { arm: 7.0, lift: 1.8, shoulder: 0, restPitch: (-14 * Math.PI) / 180, floor: footY(g) + CAMERA_FLOOR }
  if (flying(g.flight)) return { arm: 7.0, lift: 1.8, shoulder: 0, restPitch: (-10 * Math.PI) / 180, floor: footY(g) + CAMERA_FLOOR }
  if (g.ski) return { restPitch: skiRestPitch(g.pos, g.facing), floor: footY(g) + CAMERA_FLOOR }
  if (g.space === 'hotelBar' && g.bar?.song !== undefined) return { recenterDelay: 0, recenterTime: 0.35 }
  return undefined
}

// The heading the camera is held behind on the ride and the flight (skiff.ts, keepBehind); none on foot.
export const heldBehind = (g: Game): number | undefined => (riding(g.ride) || flying(g.flight) || gliding(g.crash) || (g.space === 'highway' && staged(g.story, g.stop)) ? g.facing : undefined)

export const ended = (g: Game): boolean => g.panel?.kind === 'end'

export const handedOff = (g: Game): boolean => g.handoff === true

export const textBuildHash = (g: Game): string => `#path=${g.path.join(',')}`
