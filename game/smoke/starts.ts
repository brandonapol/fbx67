import type { SceneId } from '../../text-game/src/types.ts'
import type { SpaceId } from '../src/levels.ts'
import { spaces } from '../src/levels.ts'

// Spaces budgeted by Prologue smoke (prologue.test.ts) vs Starts smoke (startsSmoke.test.ts): together they partition
// every non-story space in levels.ts so neither job fails with "no frames recorded" for the other's spaces.
export const prologuePlayed: readonly SpaceId[] = Object.values(spaces)
  .filter((sp) => sp.act === 'Prologue')
  .map((sp) => sp.id)

export const startsPlayed: readonly SpaceId[] = Object.values(spaces)
  .filter((sp) => sp.id !== 'story' && sp.act !== 'Prologue')
  .map((sp) => sp.id)

// Spaces with no ?path= start in `starts` that startsSmoke.test.ts visits directly via the probe.
export const startsVisited: readonly SpaceId[] = ['eielson', 'hotelBar', 'cushman']

// One engine start per act, and per Act 1 space past the line, from a text-build path. The smoke test opens each at /play/#path=…, records its perf
// samples and captures frame `<scene>.png` from the probe pose named `pose`. A later act ticket adds its scene here.
// A start whose scene has a space puts the player in it with no panel, or with only its scene's text to put away (the
// Chiefs meeting's hall); one without shows its menu over `story`.
// `menu` marks one whose scene's menu comes up in its space (Lucy on Cushman Street, at the end of a rash plan).
// `also` names more poses captured from the same start, each as frame `<pose>.png` (the knot close-up at the cabin, in
// each moral-weather band).
export type Start = Readonly<{ scene: SceneId; path: string; pose: string; menu?: true; also?: readonly string[] }>

export const starts: readonly Start[] = [
  { scene: 'a1_flood', path: '1,1,1,1,1,1', pose: 'line' },
  { scene: 'a1_body', path: '1,1,1,1,1,1,1,1,1,2,1,1,1', pose: 'cabin', also: ['knot', 'knot_dusk', 'knot_night'] },
  { scene: 'a1_ruling', path: '1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'tent' },
  { scene: 'a1_lucy', path: '1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'office' },
  { scene: 'a1_barfight', path: '1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'pan' },
  { scene: 'a1_tank', path: '1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'cell' },
  { scene: 'a2_major', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1', pose: 'major' },
  // The photo lab refused, straight on to Lucy's kitchen: the start the prologue run samples the kitchen from.
  { scene: 'a2_hotel', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3', pose: 'kitchen' },
  // On from the kitchen to the Chiefs meeting: the start the prologue run samples the hall from (chiefsMeeting.ts).
  { scene: 'a2_chiefs', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,1,1,1', pose: 'hall' },
  // Curly's November (bushStrip.ts), every choice the first: the starts the prologue run samples the bush strip, the
  // Pan's booth and the base hangar from.
  { scene: 'a2_curly', path: '1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'strip' },
  { scene: 'a2_steak', path: '1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'steak' },
  // Lucy's search of the land office (recordsSearch.ts), her first scene as the player: at her desk in the dark, and the
  // sign-out book open under her at the counter.
  { scene: 'a2_records', path: '1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'records', also: ['records_page'] },
  { scene: 'a2_jake', path: '1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'hangar' },
  // The same path to the officer's stop, on Second outside the café (officerStop.ts): the start the prologue run samples
  // the street from.
  { scene: 'a2_officer', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'street' },
  // Every choice the first on to a2_heat, at the wheel on the Richardson Highway, and from there the café: the starts
  // the prologue run samples the highway and Dottie's café from.
  { scene: 'a2_heat', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'highway' },
  { scene: 'a2_heat_gossip', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3', pose: 'cafe' },
  { scene: 'a3_camp', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1', pose: 'owensCamp' },
  // The same path on to the crash: the plane coming down onto the wreck's hillside, the start the prologue run samples
  // the wreck from (engineOut.ts).
  { scene: 'a3_crash', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1', pose: 'wreck' },
  // Every choice the first from there on to the search and down the ridge: Wade on skis on the slope, the start the
  // prologue run samples the search from (skiing.ts).
  { scene: 'a3_ski_down', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1', pose: 'search' },
  // Curly's hangar on the warn path (curlysHangar.ts): the officer lays Wade's cut line beside the coil, and its
  // close-up in each moral-weather band.
  {
    scene: 'a3_hangar',
    path: '1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1',
    pose: 'curlysHangar',
    also: ['lineMatch', 'lineMatch_dusk', 'lineMatch_night'],
  },
  // Lucy let go from the land office (the Major's cabinet refused, so she went herself; actTransitions.ts): the start the
  // prologue run samples that room from.
  { scene: 'a2_let_go', path: '1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3,2,1,1,2,1,2,1', pose: 'letGo' },
  // The same path to the rash plans (rashNight.ts), and on to Lucy's confession outside Tolliver's office, in her kitchen,
  // and to walking away and turning on her (confession.ts).
  { scene: 'a3_rash_safe', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'igloo' },
  { scene: 'a3_rash_none', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,4', pose: 'bunk' },
  { scene: 'a3_confession_safe', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'tollivers' },
  { scene: 'a3_confession_none', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,4,1', pose: 'winterKitchen' },
  { scene: 'a3_walk', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2', pose: 'barracks' },
  { scene: 'a3_turn', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3', pose: 'post' },
  // St. Joseph's in winter: back in town in the ward (`hospital`) and Eli in the parking lot (`hospitalLot`,
  // winterHospital.ts).
  { scene: 'a3_home', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1', pose: 'hospital' },
  { scene: 'a3_eli', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1', pose: 'hospitalLot' },
  // The same path on to Curly's end at the hunting cabin (huntingCabin.ts).
  { scene: 'a3_curly', path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1', pose: 'huntingCabin' },
  {
    scene: 'a4_news',
    path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,2,1,1,1',
    pose: 'breakupTown',
  },
  {
    scene: 'a4_offer',
    path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,2,1,1,1,1',
    pose: 'hotelLunch',
  },
  {
    scene: 'a4_testify',
    path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1',
    pose: 'courthouse',
  },
  // From Act 4's start, faking the offer to reach the breakup ice jam: the start the prologue run samples `iceJam` from (iceJam.ts).
  {
    scene: 'a4_icejam',
    path: '1,1,1,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,2,1,1,1,1,3,1,1,1',
    pose: 'iceJam',
  },
]
