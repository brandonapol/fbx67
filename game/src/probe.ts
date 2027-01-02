import type * as pc from 'playcanvas'
import type { SpaceId } from './levels.ts'
import { spaces } from './levels.ts'
import type { Brawl } from './barfight.ts'
import { WADE_STOOL, begin, play, roomOf, wade } from './barfight.ts'
import { idle } from './combat.ts'
import type { Game } from './prologue.ts'
import { beginCutscene, handoffCutscene, still, tick } from './prologue.ts'
import type { Shot, View } from './render.ts'
import type { Vec } from './world.ts'
import { vec } from './world.ts'
import { KNOT_SHOT } from './knot.ts'
import { LINE_MATCH_SHOT } from './curlysHangar.ts'
import { COUNTER_SHOT, startOf } from './recordsSearch.ts'
import { EYE } from './camera.ts'
import { OWEN_SEAT, planeAt, seatAt } from './flight.ts'
import type { RouteId } from './skiing.ts'
import { ROUTES, WRECK, heightAt } from './skiing.ts'

const FLIGHT_SHOT = 22

// heat, when set, overrides the story's heat for the frame, so one shot can show each moral-weather band; ride, when
// set, holds a boat at that many seconds into its ride, so the frame does not depend on how fast the page ran; flight,
// likewise, holds the plane that many seconds into the flight north (flight.ts); fight puts the barfight on, that many
// seconds after the shove (fightAt), and stands the player where it has Wade, whatever pos says; stop holds the roadside
// stop that many seconds into its stage (roadsideStop.ts); lit puts a cigarette in his hand; page opens the sign-out
// book where the player stands (recordsSearch.ts).
export type Pose = Readonly<{ space: SpaceId; pos: Vec; facing: number; t: number; shot: Shot; heat?: number; ride?: number; flight?: number; fight?: number; stop?: number; lit?: true; page?: number }>

// The barfight at its peak (#177): 16 s after the shove every patron has come in (barfight.ts, JOINERS) and none has
// had enough yet, so all ten men in the Pan are in it, Wade on his feet among them.
export const PEAK_FIGHT = 16

const FIGHT_DT = 1 / 30

// The fight that many seconds after Wade got up, played on its own clock with Wade standing idle: the same every time,
// however fast the page ran.
export const fightAt = (seconds: number): Brawl =>
  Array.from({ length: Math.round(seconds / FIGHT_DT) }).reduce<Brawl>(
    (b) => play(b, idle, FIGHT_DT),
    begin('gotUp', roomOf(spaces.pan.props, spaces.pan.figures)),
  )

// What Wade sees on a route's last leg, SHORT of the top of the slope, past the first smell of the fire: the wreck's
// smoke over the edge ahead (searchSmoke.ts). The player stands BEHIND the shot, out of it.
const SHORT = 11
const BEHIND = 4

const smokeFrom = (route: RouteId): Pose => {
  const [a, b] = ROUTES[route].slice(-2) as [(typeof ROUTES)[RouteId][number], (typeof ROUTES)[RouteId][number]]
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const back = (m: number): Vec => vec(b[0] + ((a[0] - b[0]) * m) / len, b[1] + ((a[1] - b[1]) * m) / len)
  const pos = back(SHORT + BEHIND)
  const eye = back(SHORT)
  return { space: 'search', pos, facing: Math.atan2(b[0] - a[0], b[1] - a[1]), t: 0, shot: { eye: [eye.x, heightAt(eye) + EYE, eye.z], at: [WRECK.x, 5, WRECK.z] } }
}

export const poses: Readonly<Record<string, Pose>> = {
  bar: { space: 'bar', pos: vec(0, 3.9), facing: Math.PI, t: 0, shot: { eye: [0, 9.5, 9.5], at: [0, 0.9, 0] } },
  round: { space: 'bar', pos: vec(-1.5, -2.2), facing: Math.PI, t: 0, shot: { eye: [3.5, 5.5, 4.5], at: [-1.5, 1, -2.6] } },
  // From the hall through the parlor doorway: the landlady by the radio, the boarder, the sofa and the lamp.
  parlor: { space: 'boarding', pos: vec(-0.8, 4.0), facing: -Math.PI / 2, t: 0, shot: { eye: [0.7, 1.9, 3.7], at: [-5.5, 1.0, 3.3] } },
  letter: { space: 'room', pos: vec(0.6, -1.0), facing: Math.PI, t: 0, shot: { eye: [-1.8, 2.4, 2.4], at: [0.8, 1.0, -2.4] } },
  hidden: { space: 'camp', pos: vec(1.8, -7.5), facing: Math.PI, t: 1, shot: { eye: [-2, 4.6, -4.4], at: [1.8, 0.6, -8.4] } },
  // The survey camp's establishing shot, matched against docs/art/targets/survey-camp.webp: from up the bar at eye
  // height, Owen walking in past the cache, the cook tent, Curly at the cans by the floatplane, the creek and the cutbank.
  camp: { space: 'camp', pos: vec(13.2, 2.2), facing: -1.7, t: 1, shot: { eye: [16.2, 1.9, 1.6], at: [-6, 1.3, 5.6] } },
  // Owen at the steps of his flooded boarding house, the skiff waiting and the hooded man's back to the camera, which
  // stands over the east end of the walkway, behind his back (skiff.ts, faceSeen).
  skiff: { space: 'flood', pos: vec(135.2, 98.5), facing: 0, t: 0, shot: { eye: [147, 3.2, 98.8], at: [135.2, 0.9, 100.5] } },
  // The skiff shot at blue hour and at danger (heat at and past HEAT_LIMIT); 'skiff' itself is alpenglow.
  skiff_dusk: { space: 'flood', pos: vec(135.2, 98.5), facing: 0, t: 0, shot: { eye: [147, 3.2, 98.8], at: [135.2, 0.9, 100.5] }, heat: 2 },
  skiff_night: { space: 'flood', pos: vec(135.2, 98.5), facing: 0, t: 0, shot: { eye: [147, 3.2, 98.8], at: [135.2, 0.9, 100.5] }, heat: 4 },
  // Act 1's first frame: Wade on the sandbag line, the woman from Minto at his shoulder, the river past the bags.
  line: { space: 'line', pos: vec(3.4, 66.3), facing: Math.PI, t: 0, shot: { eye: [5.9, 2.6, 71.1], at: [2.7, 1.1, 64.3] } },
  // Act 1's morning in the drunk tank: Wade in the cell, Barnette at the bars, the desk beyond.
  cell: { space: 'jail', pos: vec(-3.6, 1.4), facing: Math.PI / 2, t: 0, shot: { eye: [-4.6, 2.4, 3.6], at: [-0.5, 1.1, -0.5] } },
  // Act 1's night at the help tent: Wade in from the flap, Joan at the tarp on the last cot, Eli at its foot.
  tent: { space: 'helpTent', pos: vec(0, 3.4), facing: Math.PI, t: 0, shot: { eye: [-2.6, 2.5, 3.9], at: [3.2, 0.8, -2.6] } },
  // The same hospital data in deep winter (#222): snow tracked in, frosted walls, heavy wool blankets and heaters.
  tent_winter: { space: 'helpTent', pos: vec(0, 3.4), facing: Math.PI, t: 0, shot: { eye: [-2.6, 2.5, 3.9], at: [3.2, 0.8, -2.6], clock: '1968-01-20T12:00' } },
  // Act 1's Saturday at the Silver Pan: Wade on his stool for Hank's speech, Eli on the next one, the drunk and his
  // friends behind them, the mud on the boards, from over the room toward the bar.
  pan: { space: 'pan', pos: vec(0.5, -2.35), facing: 0, t: 0, shot: { eye: [3.6, 3.2, 3.4], at: [-0.6, 1.0, -2.2] } },
  // The same Saturday mid-fight, at its peak: all ten in it along the bar and down to the card table, from high over
  // the door, as the prologue's bar is shot, so the whole room is in the frame.
  brawl: { space: 'pan', pos: WADE_STOOL, facing: 0, t: 0, fight: PEAK_FIGHT, shot: { eye: [0, 9, 8.5], at: [-0.2, 0.8, -0.3] } },
  // Act 1's land office: Wade in the water inside the door, Eli by him, Lucy at the foot of the stair with the ledgers.
  office: { space: 'office', pos: vec(0, -4.1), facing: 0, t: 0, shot: { eye: [-2.5, 2.6, -4.6], at: [3.5, 1.2, -1] } },
  downtown: { space: 'downtown', pos: vec(33, 50.5), facing: Math.PI / 2, t: 0, shot: { eye: [26, 4.5, 50.5], at: [70, 3, 53] } },
  // The same street from the same data on a flood day and late in freeze-up (snow down, cars plugged in, smoke up).
  downtown_flood: { space: 'downtown', pos: vec(33, 50.5), facing: Math.PI / 2, t: 0, shot: { eye: [26, 4.5, 50.5], at: [70, 3, 53], clock: '1967-08-15T12:00' } },
  downtown_freezeup: { space: 'downtown', pos: vec(33, 50.5), facing: Math.PI / 2, t: 0, shot: { eye: [26, 4.5, 50.5], at: [70, 3, 53], clock: '1967-10-28T12:30' } },
  // A street sign close up: the post on Second's south walk at Cushman, its two blades crossed over the corner, from
  // out on Second Avenue, Owen behind the camera. The names on the blades are the page's type (streetSignsView.ts), hidden with the rest of the HUD.
  sign: { space: 'downtown', pos: vec(14, 53), facing: -Math.PI / 2, t: 0, shot: { eye: [9.2, 2.1, 57.6], at: [5.2, 2.5, 61.2] } },
  // The base blockout: Wade on the gate road at the squadron lot, the squadron building and his dorm beyond.
  // Act 1's evening at the cabin: the ride over, Wade on the thwart, Eli in the bow, the body off to starboard with the
  // yellow line down to the drowned sawhorse, the cabin sunk to its eaves beyond.
  cabin: { space: 'cabin', pos: vec(1.91, -6.25), facing: 2.94, t: 0, ride: 17.1, shot: { eye: [-0.4, 3.2, -2.2], at: [4.1, 0.2, -9.2] } },
  // The knot close-up (knot.ts): Wade leaning over the gunwale at the end of the ride, the bowline's loop round the top
  // of Owen's shirt and the tail outside it; in each moral-weather band, as the skiff is (heat 0, 2 and 4).
  knot: { space: 'cabin', pos: vec(1.91, -6.25), facing: 2.94, t: 0, ride: 17.1, shot: KNOT_SHOT },
  knot_dusk: { space: 'cabin', pos: vec(1.91, -6.25), facing: 2.94, t: 0, ride: 17.1, shot: KNOT_SHOT, heat: 2 },
  knot_night: { space: 'cabin', pos: vec(1.91, -6.25), facing: 2.94, t: 0, ride: 17.1, shot: KNOT_SHOT, heat: 4 },
  base: { space: 'eielson', pos: vec(160, -7), facing: Math.PI, t: 0, shot: { eye: [175, 22, 12], at: [130, 0, -45] } },
  // The flight north in its climbing turn over the west end of town, lit low and gold: from off its left wingtip,
  // looking east past the plane to the town and the low morning sun.
  flight: { space: 'downtown', pos: seatAt(FLIGHT_SHOT, OWEN_SEAT).at, facing: planeAt(FLIGHT_SHOT).heading, t: 0, flight: FLIGHT_SHOT, shot: { eye: [-56, 31, -26], at: [-36, 24, -19] } },
  // Lucy's kitchen: Wade inside the door, Lucy at her table with the photos, the stove in the far corner.
  kitchen: { space: 'kitchen', pos: vec(-1.6, -1.8), facing: 0, t: 0, shot: { eye: [-2.4, 2.1, -2.0], at: [0.8, 0.8, 1.2] } },
  // The hotel bar: Wade in at the door with his guitar, the bar down the left, Tolliver's booth in the far corner.
  hotelBar: { space: 'hotelBar', pos: vec(-4, -4.2), facing: 0, t: 0, shot: { eye: [-4.6, 2.3, -4.6], at: [4.5, 0.9, 3.6] } },
  // The bush strip in November (bushStrip.ts): Wade on the snow, Curly at the tie-down post under the tarped wing.
  strip: { space: 'strip', pos: vec(-5, 6.5), facing: Math.PI / 2, t: 0, shot: { eye: [-7, 2.4, 9], at: [1.5, 1.2, 2] } },
  // The Silver Pan in Act 2: the booth, Curly at it, the counter beyond.
  steak: { space: 'steak', pos: vec(1.6, 0.8), facing: 0, t: 0, shot: { eye: [0, 2.3, 4.2], at: [3.2, 0.8, 0.2] } },
  // Outside the base hangar: Jake in the personnel door he has to duck under.
  hangar: { space: 'hangar', pos: vec(0.2, 1.5), facing: 0, t: 0, shot: { eye: [-2.5, 2.0, 4.5], at: [0.2, 1.3, -2.5] } },
  // Dottie's café: Wade in from the door off Second, the counter and his poured cup ahead, Dottie behind it.
  cafe: { space: 'cafe', pos: vec(-2.5, -2.7), facing: 0, t: 0, shot: { eye: [-3.8, 2.1, -3.0], at: [0.2, 1.0, 2.4] } },
  // The Richardson Highway at the end of the stage: the truck parked at the turnout and, where Barnette stops Wade,
  // the cruiser behind it with its lights going and Barnette at the window; from the road, looking north up it.
  highway: { space: 'highway', pos: vec(5, -18.5), facing: Math.PI, t: 0, stop: 30, shot: { eye: [-1.5, 3.2, 2.5], at: [5.2, 1.0, -15] } },
  // The ski search (skiing.ts): Wade where the team split at the top of the ridge, the run down it ahead between the
  // spruce, the flats and the creek's drainage beyond.
  search: { space: 'search', pos: vec(-40, 40), facing: Math.PI, t: 0, shot: { eye: [-37, 29.5, 47], at: [-38, 12, -10] } },
  // The thread of smoke from each route's last leg (the smoke frames, act3.test.ts).
  search_smoke_ridge: smokeFrom('ridge'),
  search_smoke_creek: smokeFrom('creek'),
  // The wreck's hillside (engineOut.ts): from up the slope past the fire ring, the fuselage on its side in the snow
  // below the stand of black spruce it went into, Lucy at the cabin door over Jake.
  wreck: { space: 'wreck', pos: vec(-0.4, 0.5), facing: Math.PI, t: 0, shot: { eye: [7.5, 3.4, 9.5], at: [-1.5, 0.8, -2.5] } },
  // Wade one-handed (oneHandPose.ts), once the story has broken his arm: the sling from close up, then a cigarette in
  // his left hand.
  sling: { space: 'wreck', pos: vec(3, 5), facing: 0, t: 0, shot: { eye: [2.1, 1.6, 7.3], at: [3, 1.15, 5] } },
  sling_smoke: { space: 'wreck', pos: vec(3, 5), facing: 0, t: 0, lit: true, shot: { eye: [2.1, 1.6, 7.3], at: [3, 1.15, 5] } },
  // Second Avenue at the officer's stop: out of the café's door, the cruiser at the curb ahead and the officer leaning
  // on its fender under the streetlight.
  // Owen's camp in winter (owensCamp.ts): Lucy up the snowed-over bar from Jake's plane, the slashed cook tent and its
  // kicked-over stove ahead, the cache on its stilts to the left, the plane on the creek ice behind her.
  owensCamp: { space: 'owensCamp', pos: vec(0.5, 4.0), facing: 2.6, t: 0, shot: { eye: [-2.5, 2.4, 6.5], at: [6.5, 0.9, -1.8] } },
  // Curly's hangar in December (curlysHangar.ts): Wade inside the door facing the workbench, the officer beside the
  // coil of yellow line, and the close-up of the two braids laid side by side in each moral-weather band.
  curlysHangar: { space: 'curlysHangar', pos: vec(0, 2.2), facing: Math.PI, t: 0, shot: { eye: [-1.8, 2.2, 2.6], at: [0.3, 1.0, -3.0] } },
  lineMatch: { space: 'curlysHangar', pos: vec(0.1, -1.6), facing: Math.PI, t: 0, shot: LINE_MATCH_SHOT },
  lineMatch_dusk: { space: 'curlysHangar', pos: vec(0.1, -1.6), facing: Math.PI, t: 0, shot: LINE_MATCH_SHOT, heat: 2 },
  lineMatch_night: { space: 'curlysHangar', pos: vec(0.1, -1.6), facing: Math.PI, t: 0, shot: LINE_MATCH_SHOT, heat: 4 },
  // St. Joseph's ward in winter: Wade in from the door, Eli by the beds, Joan at the desk with Mama's letter.
  hospital: { space: 'hospital', pos: vec(0, 3.0), facing: Math.PI, t: 0, shot: { eye: [-2.6, 2.4, 3.8], at: [1.4, 0.9, -1.8] } },
  // St. Joseph's parking lot at forty below: Wade outside the door smoking one-handed, Eli ahead under the lot lamp,
  // parked cars plugged in along the lot.
  hospitalLot: { space: 'hospitalLot', pos: vec(0, -4.5), facing: 0, t: 0, shot: { eye: [-3.5, 2.4, -6.2], at: [2.2, 1.0, 0.8] } },
  // Curly's end at the hunting cabin in deep winter (huntingCabin.ts): the broken-into log cabin in the snow, the
  // stolen left-handed bow on the porch, the cruiser on the clearing.
  huntingCabin: { space: 'huntingCabin', pos: vec(0, 4.5), facing: Math.PI, t: 0, shot: { eye: [-3.2, 2.6, 7.2], at: [0.2, 1.1, -2.5] } },
  street: { space: 'street', pos: vec(12, 61.6), facing: Math.PI / 2, t: 0, shot: { eye: [9.5, 2.0, 63.2], at: [17.5, 1.1, 59.6] } },
  // The land office after hours: the dark room from over the back wall, her desk, the counter and the streetlight in the
  // front window; and the sign-out book open on the counter, as she reads it.
  records: { space: 'records', pos: vec(-0.2, 3.1), facing: Math.PI, t: 0, shot: { eye: [-0.9, 2.1, 4.6], at: [0.9, 0.8, -2] } },
  records_page: { space: 'records', pos: startOf('read').at, facing: 0, t: 0, page: 0, shot: COUNTER_SHOT },
  // The breakup river ice jam (iceJam.ts): from the south ice pan past Eli's boat across the open black-water lead,
  // the drift logs, the heaved slabs with the charges, and the Major against the frozen north cutbank.
  iceJam: { space: 'iceJam', pos: vec(-8, 10), facing: Math.PI, t: 0, shot: { eye: [-9.5, 3.6, 13.5], at: [-1.0, 1.0, -5.5] } },
  // The Chiefs meeting's hall: from the back corner by the door, over the rows of chairs to the map and the front table.
  hall: { space: 'hall', pos: vec(-5.5, 4.6), facing: Math.PI, t: 0, shot: { eye: [-6.0, 2.6, 5.0], at: [-0.5, 0.9, -3.5] } },
  // Lucy's confession and after (confession.ts): Lucy out of the doorway short of Tolliver's office, the folder held out;
  // her kitchen with the curtains shut; Wade's room at four in the morning; Barnette at his desk.
  tollivers: { space: 'tollivers', pos: vec(-38.8, -2.0), facing: 0.35, t: 0, shot: { eye: [-41.6, 2.1, -4.2], at: [-37.9, 1.1, 0.6] } },
  winterKitchen: { space: 'winterKitchen', pos: vec(-0.7, -0.1), facing: 1.1, t: 0, shot: { eye: [-2.4, 2.2, -1.9], at: [0.8, 0.8, 0.9] } },
  barracks: { space: 'barracks', pos: vec(85, -49.6), facing: -Math.PI / 2, t: 0, shot: { eye: [88.6, 2.6, -52.6], at: [83.4, 0.9, -48.4] } },
  post: { space: 'post', pos: vec(0.5, 0.9), facing: Math.PI, t: 0, shot: { eye: [2.2, 2.2, 2.3], at: [-0.3, 0.9, -1.4] } },
  // Act 4 breakup town, hotel dining room for Ashby's lunches, and the Fairbanks courthouse steps (act4Town.ts).
  breakupTown: { space: 'breakupTown', pos: vec(0, 6.5), facing: Math.PI, t: 0, shot: { eye: [-3.0, 2.4, 8.2], at: [0.4, 1.1, -3.4] } },
  hotelLunch: { space: 'hotelLunch', pos: vec(0, 3.8), facing: Math.PI, t: 0, shot: { eye: [-2.4, 2.1, 4.4], at: [3.2, 0.9, -1.6] } },
  courthouse: { space: 'courthouse', pos: vec(0, 6.2), facing: Math.PI, t: 0, shot: { eye: [-3.2, 2.3, 8.0], at: [0.4, 1.6, -2.5] } },
  // The rash plans (rashNight.ts): Wade in at the bunker's door, the kit on its crate; his room in the barracks at night;
  // and Cushman from up the walk, the lamp at the alley and Tolliver's office on its corner.
  igloo: { space: 'igloo', pos: vec(0, 1.9), facing: Math.PI, t: 0, shot: { eye: [-2.6, 2.4, 2.4], at: [0.8, 0.8, -1.8] } },
  rashBarracks: { space: 'rashBarracks', pos: vec(85, -49.6), facing: Math.PI, t: 0, shot: { eye: [89.2, 2.5, -46.8], at: [84, 0.9, -51.5] } },
  // Staying out of it: Wade on his bunk, before the knock.
  bunk: { space: 'rashBarracks', pos: vec(83.3, -47.6), facing: Math.PI / 2, t: 0, shot: { eye: [86.6, 2.4, -50.6], at: [82.9, 0.9, -47.8] } },
  cushman: { space: 'cushman', pos: vec(5, 74), facing: 0, t: 0, shot: { eye: [1.2, 2.6, 66], at: [8, 1.6, 84] } },
  // The Act 2 beats between missions: the Major at his desk (eielson.ts) and Lucy's desk the day she is let go (actTransitions.ts).
  major: { space: 'eielson', pos: vec(182, -66.5), facing: Math.PI, t: 0, shot: { eye: [184.4, 2.5, -64.2], at: [181.6, 1.2, -71] } },
  letGo: { space: 'letGo', pos: vec(0, 3.6), facing: Math.PI, t: 0, shot: { eye: [2.6, 2.4, 3.3], at: [-1.1, 0.8, 2.8] } },
  story: { space: 'story', pos: vec(0, 0), facing: Math.PI, t: 0, shot: { eye: [0, 5, 6], at: [0, 0, 0] } },
}

export const WARMUP_FRAMES = 5

// A moment budgeted on its own row in docs/perf.md, beside its space's: a capture pose held still and sampled, its
// frames counted under the moment's id and not its space's. The Pan at the barfight's peak is the bar at its densest.
export const moments = { panPeak: 'brawl' } as const satisfies Readonly<Record<string, keyof typeof poses>>

export type Moment = keyof typeof moments

export type Sample = Readonly<{
  space: SpaceId | Moment
  drawCalls: number
  triangles: number
  textureBytes: number
  vramBytes: number
  cpuMs: number
  frameMs: number
}>

// camera is the page's camera rig and the space it was placed for, kept whole through a capture so release puts it back:
// a capture taken before a space's first frame would otherwise leave the rig placed behind the pose, not the player.
export type Live = Readonly<{ get: () => Game; set: (g: Game) => void; camera: Readonly<{ get: () => unknown; set: (c: unknown) => void }> }>

export type AnimLayerLike = {
  readonly activeState: string | null
  readonly transitioning: boolean
  activeStateCurrentTime: number
  transition: (to: string, time?: number) => void
  update: (dt: number) => void
}

export type AnimLike = Readonly<{ enabled: boolean; layers: readonly AnimLayerLike[] }>

export const freezeAnims = (anims: readonly AnimLike[]): number => {
  const layers = anims.filter((a) => a.enabled).flatMap((a) => a.layers).filter((l) => l.activeState !== null)
  layers.forEach((l) => {
    if (l.transitioning && l.activeState !== null) l.transition(l.activeState, 0)
    l.activeStateCurrentTime = 0
    l.update(0)
  })
  return layers.length
}

// Lucy's search of the land office holds its clock at its start, the custodian upstairs and the street empty.
const recordsAt = (g: Game, p: Pose): Pick<Game, 'records'> => (g.records ? { records: { ...g.records, clock: 0, page: p.page } } : {})

export const posed = (g: Game, p: Pose): Game => {
  if (g.space !== p.space) throw new Error(`pose is for ${p.space}, the game is in ${g.space}`)
  const story = p.heat === undefined ? g.story : { ...g.story, heat: p.heat }
  const held = { ...g, story, pos: p.pos, facing: p.facing, t: p.t, vel: vec(0, 0), holding: undefined, watch: undefined, cutscene: undefined, ...(p.ride === undefined ? {} : { ride: p.ride }), ...(p.flight === undefined ? {} : { flight: p.flight }), ...(p.stop === undefined ? {} : { stop: p.stop }), ...(p.lit ? { lit: p.lit } : {}), ...recordsAt(g, p) }
  if (p.fight === undefined) return held
  const brawl = fightAt(p.fight)
  return { ...held, brawl, pos: wade(brawl).pos, facing: wade(brawl).facing }
}

const triangles = (app: pc.AppBase): number =>
  (app.root.findComponents('render') as pc.RenderComponent[])
    .filter((r) => r.enabled && r.entity.enabled)
    .flatMap((r) => r.meshInstances.filter((mi) => mi.visible))
    .reduce((n, mi) => n + Math.floor((mi.mesh?.primitive[0]?.count ?? 0) / 3) * (mi.instancingData ? Math.max(1, mi.instancingCount) : 1), 0)

const hudStyle = 'body[data-capture] > :not(#scene) { visibility: hidden !important; }'

export const installProbe = (view: View, live: Live): void => {
  const app = view.app
  const hold: { saved?: Game; camera?: unknown } = {}
  const rec: {
    on: boolean
    start: number
    age: number
    space?: Sample['space']
    moment?: Moment
    pending?: Pick<Sample, 'space' | 'triangles' | 'cpuMs'>
    samples: Sample[]
  } = { on: false, start: 0, age: 0, samples: [] }

  document.head.append(Object.assign(document.createElement('style'), { textContent: hudStyle }))

  const frames = (n: number): Promise<void> =>
    n <= 0 ? Promise.resolve() : new Promise((done) => app.once('frameend', () => done(frames(n - 1))))

  app.on('frameupdate', () => {
    const p = rec.pending
    if (rec.on && p) {
      rec.samples.push({
        ...p,
        drawCalls: app.stats.drawCallCount,
        textureBytes: app.stats.vramTextureBytes,
        vramBytes: app.stats.vramTotalBytes,
        frameMs: app.stats.frameTime,
      })
    }
    rec.pending = undefined
    rec.start = performance.now()
  })

  app.on('frameend', () => {
    if (!rec.on) return
    const cpuMs = performance.now() - rec.start
    const space = rec.moment ?? live.get().space
    rec.age = space === rec.space ? rec.age + 1 : 0
    rec.space = space
    if (rec.age >= WARMUP_FRAMES) rec.pending = { space, triangles: triangles(app), cpuMs }
  })

  // heat, when given, takes the frame in that moral-weather band whatever the pose says (the Act 1 run's bands).
  const capture = async (name: string, at: string = name, heat?: number): Promise<void> => {
    const found = poses[at]
    if (!found) throw new Error(`no capture pose named ${at}`)
    const pose = heat === undefined ? found : { ...found, heat }
    const saved = hold.saved ?? live.get()
    if (!hold.saved) hold.camera = live.camera.get()
    hold.saved = saved
    live.set(posed(saved, pose))
    app.timeScale = 0
    document.body.dataset.capture = name
    view.pose(pose.shot)
    view.reset()
    await frames(1)
    await view.ready()
    freezeAnims(app.root.findComponents('anim') as unknown as AnimLike[])
    await frames(2)
  }

  const release = (): Promise<void> => {
    if (hold.saved) live.set(hold.saved)
    if (hold.saved) live.camera.set(hold.camera)
    hold.saved = undefined
    hold.camera = undefined
    view.pose(undefined)
    app.timeScale = 1
    delete document.body.dataset.capture
    view.reset()
    return frames(1)
  }

  // Puts the player at a pose in its space, live, for a space no scene routes to yet (the base blockout), so the smoke
  // test can sample it and capture its frame.
  const visit = async (at: string): Promise<void> => {
    const pose = poses[at]
    if (!pose) throw new Error(`no pose named ${at}`)
    live.set({ ...live.get(), space: pose.space, pos: pose.pos, facing: pose.facing, view: pose.facing, panel: undefined, holding: undefined, cutscene: undefined })
    await frames(1)
    await view.ready()
  }

  // Plays the live game on for so many seconds with no input, ticked here rather than one tick a drawn frame: the long
  // night runs under its panel, where the page draws one tick a frame whatever its pace (survivalPlay.ts).
  const advance = (seconds: number): Promise<void> => {
    const dt = 1 / 30
    const n = Math.round(seconds / dt)
    const run = (g: Game, k: number): Game => (k <= 0 ? g : run(tick(g, still, dt), k - 1))
    live.set(run(live.get(), n))
    return frames(1)
  }

  const record = (on: boolean): void => {
    rec.on = on
    rec.age = 0
    rec.space = undefined
    rec.moment = undefined
    rec.pending = undefined
  }

  // Holds a moment's pose still and records n frames of it, past the warmup, under the moment's id; then puts the game
  // back and records as before.
  const sampleMoment = async (moment: string, n: number): Promise<void> => {
    if (!(moment in moments)) throw new Error(`no moment named ${moment}`)
    const id = moment as Moment
    const was = rec.on
    await capture(id, moments[id])
    record(true)
    rec.moment = id
    await frames(WARMUP_FRAMES + n + 1)
    record(was)
    await release()
  }

  const w = window as unknown as { __prologue: object }
  // Whether an entity by that name is in the scene and drawn (the camp's sight cone, campView.ts).
  const shown = (name: string): boolean => {
    return app.root.findByName(name)?.enabled ?? false
  }

  const cutscene = async (id: string | undefined, t?: number): Promise<void> => {
    if (id === undefined) {
      live.set(handoffCutscene(live.get()))
      app.timeScale = 1
      await frames(1)
      return
    }
    live.set(beginCutscene(live.get(), id, t !== undefined ? { t, preview: true } : undefined))
    app.timeScale = t !== undefined ? 0 : 1
    await frames(1)
    await view.ready()
    if (t !== undefined) freezeAnims(app.root.findComponents('anim') as unknown as AnimLike[])
    await frames(2)
  }

  w.__prologue = { ...w.__prologue, capture, release, visit, advance, record, sampleMoment, shown, cutscene, samples: () => rec.samples, poses: () => Object.keys(poses) }
}
