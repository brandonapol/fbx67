import type { State } from '../../../text-game/src/types.ts'
import { councilmanFlips, curlyTalks, doubleAgentWorks, ending, iceJam as iceJamOutcome } from '../../../text-game/src/logic.ts'
import { N } from '../../../text-game/src/names.ts'
import type { CutsceneSpec } from '../cutscene.ts'
import type { SpaceId } from '../levels.ts'
import { angleTo, vec } from '../world.ts'
import {
  ASHBY_BOOTH_AT,
  ASHBY_BOOTH_SPOT,
  BARNETTE_AT,
  COURTHOUSE_STEPS_SPOT,
  CURLY_VISIT_SPOT,
  JAKE_VISIT_SPOT,
  NEWS_SPOT,
} from '../act4Town.ts'
import {
  AFTERMATH_SPOT,
  BLUFF_SPOT,
  CHARGES_AT,
  CHARGES_SPOT,
  CUTBANK_SPOT,
  ELI_BOAT,
  ELI_JAM,
  ELI_OVER,
  FUSE_TIP,
  JAM_SPOT,
  MAJOR_BANK,
  MAJOR_START,
  MAJOR_SPOT,
  SATCHEL_SPOT,
} from '../iceJam.ts'

// Staged Act 4 cutscenes (#591, final phase of Epic #585), replacing modal #panel decision boxes across breakupTown,
// hotelLunch, iceJam, courthouse, and the epilogue while keeping text-game/src/scenes/act4.ts and end.ts as canon.

// --- Breakup Town landmarks ---
const NEWS_TABLE_AT = vec(-5.5, -3.6)
const NEWS_COMPANION_AT = vec(-4.1, -3.6)
const NEWS_STAND = vec(-5.2, -2.5)

const VISITING_WINDOW_AT = vec(5.5, -3.6)
const CURLY_SEAT_AT = vec(5.5, -4.15)
const CURLY_STAND = vec(5.5, -2.5)

const JAKE_AT = vec(0.4, -3.4)
const JAKE_STAND = vec(0.4, -2.3)

// --- Hotel Dining Room landmarks ---
const ASHBY_SEAT_AT = vec(ASHBY_BOOTH_AT.x, ASHBY_BOOTH_AT.z - 0.85)
const HOTEL_BOOTH_STAND = vec(2.2, 0.2)

// --- Ice Jam landmarks ---
const JAM_STAND = vec(-4.0, 7.0)
const BLUFF_STAND = vec(-6.0, 9.0)
const CUTBANK_STAND = vec(1.6, -8.5)
const STRUGGLE_STAND = vec(1.2, -8.6)
const SATCHEL_STAND = vec(1.2, -9.2)
const DEFUSE_STAND = vec(-3.8, -4.5)
const CHARGES_STAND = vec(-4.2, -4.8)
const AFTERMATH_STAND = vec(1.4, -8.8)

// --- Courthouse landmarks ---
const COURT_LANDING_Y = 0.9
const COURT_STAND = vec(-0.6, -2.4)
const COURT_DOORS = vec(0, -4.2)

// 1a-c. Prudhoe Bay news & Owen's last reel (a4_news in breakupTown), keyed by who stands beside Wade.
const newsSpec = (id: string, companion: 'lucy' | 'dottie' | 'eli', speaker: string, line3: string): CutsceneSpec => ({
  id,
  space: 'breakupTown',
  duration: 9.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-6.4, 1.72, -1.0], at: [NEWS_TABLE_AT.x, 1.0, NEWS_TABLE_AT.z] }, fov: 36 },
    { at: 3.3, shot: { eye: [-6.0, 1.66, -1.2], at: [NEWS_TABLE_AT.x + 0.3, 1.05, NEWS_TABLE_AT.z] }, fov: 34, ease: 'smooth' },
    { at: 6.6, shot: { eye: [-5.8, 1.68, -1.4], at: [NEWS_COMPANION_AT.x, 1.55, NEWS_COMPANION_AT.z] }, fov: 35, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: NEWS_STAND, y: 0.14, facing: angleTo(NEWS_STAND, NEWS_TABLE_AT), clip: 'idle', lookAt: companion },
    { at: 0, actor: companion, pos: NEWS_COMPANION_AT, y: 0.14, facing: angleTo(NEWS_COMPANION_AT, NEWS_STAND), clip: 'idle', lookAt: 'player' },
    { at: 6.6, actor: companion, pos: NEWS_COMPANION_AT, y: 0.14, facing: angleTo(NEWS_COMPANION_AT, NEWS_STAND), clip: 'talk', lookAt: 'player' },
    { at: 9.4, actor: companion, pos: NEWS_COMPANION_AT, y: 0.14, facing: angleTo(NEWS_COMPANION_AT, NEWS_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: 'Radio',
      text: 'March 1968. Oil at Prudhoe Bay, on the Arctic coast. Nobody knows how big yet.',
    },
    {
      at: 3.4,
      duration: 3.0,
      speaker: `${N.owenShort}'s tape`,
      text: "He wants the data early. I'm starting to wonder who he's really working for.",
    },
    {
      at: 6.7,
      duration: 2.8,
      speaker,
      text: line3,
    },
  ],
  cues: [],
  handoff: {
    playerPos: NEWS_STAND,
    playerFacing: angleTo(NEWS_STAND, NEWS_TABLE_AT),
    note: 'continue',
  },
})

export const a4NewsLucy = newsSpec(
  'a4_news_lucy',
  'lucy',
  N.lucy,
  `${N.jakeShort} spliced the last reel on crutches. Listen to ${N.owenShort} again.`,
)
export const a4NewsDottie = newsSpec(
  'a4_news_dottie',
  'dottie',
  N.gossipShort,
  `${N.lucy} won't speak to you. Heard ${N.owenShort}'s last reel had a man's name between the lines.`,
)
export const a4NewsEli = newsSpec(
  'a4_news_eli',
  'eli',
  N.eli,
  `${N.lucy} played ${N.owenShort}'s last tape three times. She didn't say who she thinks he meant.`,
)

// 2. The Offer (a4_offer in hotelLunch, Decision 6 — untimed, deliberate diegetic choice after handoff).
export const a4OfferAshby: CutsceneSpec = {
  id: 'a4_offer_ashby',
  space: 'hotelLunch',
  duration: 11.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.4, 1.52, -0.6], at: [ASHBY_SEAT_AT.x, 1.32, ASHBY_SEAT_AT.z] }, fov: 36 },
    { at: 3.6, shot: { eye: [1.9, 1.38, -1.1], at: [ASHBY_SEAT_AT.x, 1.28, ASHBY_SEAT_AT.z] }, fov: 34, ease: 'smooth' },
    { at: 7.4, shot: { eye: [1.6, 1.48, -0.4], at: [ASHBY_BOOTH_AT.x, 0.92, ASHBY_BOOTH_AT.z] }, fov: 35, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: HOTEL_BOOTH_STAND, facing: angleTo(HOTEL_BOOTH_STAND, ASHBY_SEAT_AT), clip: 'idle', lookAt: 'ashby' },
    { at: 0, actor: 'ashby', pos: ASHBY_SEAT_AT, facing: 0, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.9,
      speaker: N.ashby,
      text: "There's going to be a lot of money in this country now, Wade.",
    },
    {
      at: 3.4,
      duration: 2.9,
      speaker: N.ashby,
      text: 'Every stolen-charge sheet has your name on it. I can make those pages vanish.',
    },
    {
      at: 6.5,
      duration: 2.3,
      speaker: N.ashby,
      text: 'A parcel on the river, a future, that nice nurse. All you do is nothing.',
    },
    {
      at: 9.0,
      duration: 2.1,
      speaker: N.wade,
      text: `It was him. The lawyer helping the families. The man ${N.owenShort} trusted.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: HOTEL_BOOTH_STAND,
    playerFacing: angleTo(HOTEL_BOOTH_STAND, ASHBY_BOOTH_AT),
  },
}

// 3a-b. The Wire (a4_wire in hotelLunch): backed by Lucy & Eli vs unbacked solo recorder.
export const a4WireBacked: CutsceneSpec = {
  id: 'a4_wire_backed',
  space: 'hotelLunch',
  duration: 9.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.5, 1.5, -0.5], at: [ASHBY_SEAT_AT.x, 1.3, ASHBY_SEAT_AT.z] }, fov: 36 },
    { at: 3.2, shot: { eye: [1.9, 1.38, -1.0], at: [ASHBY_SEAT_AT.x, 1.28, ASHBY_SEAT_AT.z] }, fov: 34, ease: 'smooth' },
    { at: 6.6, shot: { eye: [1.6, 1.46, -0.4], at: [ASHBY_BOOTH_AT.x, 1.0, ASHBY_BOOTH_AT.z] }, fov: 35, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: HOTEL_BOOTH_STAND, facing: angleTo(HOTEL_BOOTH_STAND, ASHBY_SEAT_AT), clip: 'idle', lookAt: 'ashby' },
    { at: 0, actor: 'ashby', pos: ASHBY_SEAT_AT, facing: 0, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.7,
      speaker: N.lucy,
      text: `Recorder's taped inside your cast, mike up your sleeve. ${N.eli}'s across the street.`,
    },
    {
      at: 3.3,
      duration: 3.2,
      speaker: N.ashby,
      text: `Glad you're reasonable, Wade. Survey money, ${N.co}'s pension, ${N.curlyShort}, the plane—handled.`,
    },
    {
      at: 6.7,
      duration: 2.4,
      speaker: N.wade,
      text: 'The tape runs out just as he picks up the check.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: HOTEL_BOOTH_STAND,
    playerFacing: angleTo(HOTEL_BOOTH_STAND, ASHBY_BOOTH_AT),
    note: 'continue',
  },
}

export const a4WireAlone: CutsceneSpec = {
  id: 'a4_wire_alone',
  space: 'hotelLunch',
  duration: 9.0,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [1.5, 1.5, -0.5], at: [ASHBY_SEAT_AT.x, 1.3, ASHBY_SEAT_AT.z] }, fov: 36 },
    { at: 3.2, shot: { eye: [1.9, 1.38, -1.0], at: [ASHBY_SEAT_AT.x, 1.28, ASHBY_SEAT_AT.z] }, fov: 34, ease: 'smooth' },
    { at: 6.2, shot: { eye: [1.6, 1.46, -0.4], at: [ASHBY_BOOTH_AT.x, 1.0, ASHBY_BOOTH_AT.z] }, fov: 35, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: HOTEL_BOOTH_STAND, facing: angleTo(HOTEL_BOOTH_STAND, ASHBY_SEAT_AT), clip: 'idle', lookAt: 'ashby' },
    { at: 0, actor: 'ashby', pos: ASHBY_SEAT_AT, facing: 0, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: N.wade,
      text: 'Nobody left to wire you. You taped an Army-Navy recorder in your cast yourself.',
    },
    {
      at: 3.3,
      duration: 2.7,
      speaker: N.wade,
      text: 'He pats your cast, smiles, and talks about the weather for an hour.',
    },
    {
      at: 6.2,
      duration: 2.5,
      speaker: N.wade,
      text: "When you play the tape back, it's mostly silverware.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: HOTEL_BOOTH_STAND,
    playerFacing: angleTo(HOTEL_BOOTH_STAND, ASHBY_BOOTH_AT),
    note: 'continue',
  },
}

// 4a-c. Visiting Hours (a4_curly in breakupTown): Curly talks, Curly buried, or Curly refuses to come out.
export const a4CurlyTalks: CutsceneSpec = {
  id: 'a4_curly_talks',
  space: 'breakupTown',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [4.2, 1.68, -1.4], at: [CURLY_SEAT_AT.x, 1.38, CURLY_SEAT_AT.z] }, fov: 36 },
    { at: 3.6, shot: { eye: [4.8, 1.56, -2.0], at: [CURLY_SEAT_AT.x, 1.35, CURLY_SEAT_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CURLY_STAND, y: 0.14, facing: Math.PI, clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: 'curly', pos: CURLY_SEAT_AT, y: 0.14, facing: 0, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.2,
      speaker: N.curlyShort,
      text: `Your friend's tip kept me alive, Wade. ${N.ashby} paid me—for ${N.owenShort}, and the plane.`,
    },
    {
      at: 3.7,
      duration: 3.4,
      speaker: N.curlyShort,
      text: `I held ${N.owenShort} under myself. I'm going to hell, but I'm not going alone.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: CURLY_STAND,
    playerFacing: Math.PI,
    note: 'continue',
  },
}

const emptyVisitingSpec = (id: string, speaker: string, line1: string, line2: string): CutsceneSpec => ({
  id,
  space: 'breakupTown',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [4.2, 1.7, -1.4], at: [VISITING_WINDOW_AT.x, 1.4, VISITING_WINDOW_AT.z - 0.2] }, fov: 36 },
    { at: 3.2, shot: { eye: [4.6, 1.64, -1.8], at: [VISITING_WINDOW_AT.x, 1.35, VISITING_WINDOW_AT.z - 0.2] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CURLY_STAND, y: 0.14, facing: Math.PI, clip: 'idle' },
  ],
  lines: [
    { at: 0.3, duration: 2.8, speaker, text: line1 },
    { at: 3.3, duration: 2.8, speaker, text: line2 },
  ],
  cues: [],
  handoff: {
    playerPos: CURLY_STAND,
    playerFacing: Math.PI,
    note: 'continue',
  },
})

export const a4CurlyDead = emptyVisitingSpec(
  'a4_curly_dead',
  N.wade,
  'Birch Hill, a county plot. Nobody else came.',
  `Whatever ${N.curlyShort} knew about ${N.owenShort} and the plane is under the frozen ground.`,
)

export const a4CurlySilent = emptyVisitingSpec(
  'a4_curly_silent',
  'Jail guard',
  "He won't come out of his cell, airman.",
  "Told the Trooper he'd rather rot than talk to anybody.",
)

// 5a-b. Family (a4_jake in breakupTown): Jake on crutches, flipping Tolliver or believing the crash was his fault.
const jakeSpec = (id: string, line1: string, speaker2: string, line2: string): CutsceneSpec => ({
  id,
  space: 'breakupTown',
  duration: 7.0,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.1, 1.68, -1.2], at: [JAKE_AT.x, 1.52, JAKE_AT.z] }, fov: 36 },
    { at: 3.5, shot: { eye: [-0.6, 1.62, -1.5], at: [JAKE_AT.x, 1.5, JAKE_AT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: JAKE_STAND, y: 0.14, facing: Math.PI, clip: 'idle', lookAt: 'jake' },
    { at: 0, actor: 'jake', pos: JAKE_AT, y: 0.14, facing: 0, clip: 'talk', lookAt: 'player' },
    { at: 6.6, actor: 'jake', pos: JAKE_AT, y: 0.14, facing: 0, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    { at: 0.3, duration: 3.1, speaker: N.jakeShort, text: line1 },
    { at: 3.6, duration: 3.1, speaker: speaker2, text: line2 },
  ],
  cues: [],
  handoff: {
    playerPos: JAKE_STAND,
    playerFacing: Math.PI,
    note: 'continue',
  },
})

export const a4JakeFlips = jakeSpec(
  'a4_jake_flips',
  `I told Uncle ${N.tolliverFirst} somebody put water in my fuel. Told him I almost died.`,
  N.jakeShort,
  "He knew about the land, not the plane. He's going to talk to the Trooper.",
)

export const a4JakeSilent = jakeSpec(
  'a4_jake_silent',
  "Still think I missed that sump drain in the cold. Won't fly again this year.",
  N.wade,
  `Uncle ${N.tolliverFirst} sent flowers. Nobody ever told him what you saw.`,
)

// 6a-b. Breakup Ice Jam arrival (a4_icejam in iceJam): stopped vs blown.
export const a4IceJamStopped: CutsceneSpec = {
  id: 'a4_icejam_stopped',
  space: 'iceJam',
  duration: 8.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-7.2, 2.0, 9.6], at: [MAJOR_START.x, 1.5, MAJOR_START.z] }, fov: 36 },
    { at: 4.2, shot: { eye: [-5.8, 1.9, 8.2], at: [MAJOR_START.x, 1.5, MAJOR_START.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: JAM_STAND, y: 0.25, facing: angleTo(JAM_STAND, MAJOR_START), clip: 'idle', lookAt: 'major_start' },
    { at: 0, actor: 'eli_boat', pos: ELI_BOAT, y: 0.25, facing: angleTo(ELI_BOAT, MAJOR_START), clip: 'talk', lookAt: 'major_start' },
    { at: 8.0, actor: 'eli_boat', pos: ELI_BOAT, y: 0.25, facing: angleTo(ELI_BOAT, MAJOR_START), clip: 'idle', lookAt: 'major_start' },
    { at: 0, actor: 'major_start', pos: MAJOR_START, y: 0.28, facing: 0, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.6,
      speaker: N.eli,
      text: `That's ${N.co} out on the jam with a satchel of your charges.`,
    },
    {
      at: 3.1,
      duration: 2.7,
      speaker: N.wade,
      text: 'If the jam blows, the fish camp goes before the July examiner flies out.',
    },
    {
      at: 6.0,
      duration: 2.1,
      speaker: N.eli,
      text: "He's running for the charges he already set. Go!",
    },
  ],
  cues: [],
  handoff: {
    playerPos: JAM_STAND,
    playerFacing: angleTo(JAM_STAND, MAJOR_START),
    note: 'chase',
  },
}

export const a4IceJamBlown: CutsceneSpec = {
  id: 'a4_icejam_blown',
  space: 'iceJam',
  duration: 6.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-8.5, 2.4, 11.5], at: [0, 0.8, -4.0] }, fov: 38 },
    { at: 3.4, shot: { eye: [-7.5, 2.6, 10.5], at: [0, 1.0, -6.0] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: BLUFF_STAND, y: 0.25, facing: Math.PI, clip: 'idle' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: N.wade,
      text: 'The jam goes up like artillery. Too late—a parka running for base plates.',
    },
    {
      at: 3.5,
      duration: 3.0,
      speaker: N.wade,
      text: `By morning the fish camp is under the river. By noon ${N.barnette} has your sign-outs.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: BLUFF_STAND,
    playerFacing: Math.PI,
    note: 'continue',
  },
}

// 7a-b. Crossing the lead (a4_chase_jump / a4_chase_logs in iceJam).
export const a4ChaseJumpCut: CutsceneSpec = {
  id: 'a4_chase_jump_cut',
  space: 'iceJam',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.5, 1.85, -1.0], at: [ELI_JAM.x, 1.2, ELI_JAM.z] }, fov: 36 },
    { at: 3.2, shot: { eye: [0.2, 1.8, -6.6], at: [MAJOR_BANK.x, 1.5, MAJOR_BANK.z] }, fov: 35, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CUTBANK_STAND, y: 0.26, facing: angleTo(CUTBANK_STAND, MAJOR_BANK), clip: 'idle', lookAt: 'major_bank' },
    { at: 0, actor: 'eli_jam', pos: ELI_JAM, y: 0.28, facing: angleTo(ELI_JAM, MAJOR_BANK), clip: 'idle', lookAt: 'player' },
    { at: 0, actor: 'major_bank', pos: MAJOR_BANK, y: 0.26, facing: 0, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: N.wade,
      text: 'One boot hits the black water to the knee—cold like a hammer.',
    },
    {
      at: 3.3,
      duration: 2.8,
      speaker: N.wade,
      text: `${N.eli} hauls you onto the slab by the collar. Twenty yards. Ten.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: CUTBANK_STAND,
    playerFacing: angleTo(CUTBANK_STAND, MAJOR_BANK),
    note: 'continue',
  },
}

export const a4ChaseLogsCut: CutsceneSpec = {
  id: 'a4_chase_logs_cut',
  space: 'iceJam',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [6.8, 2.0, 0.6], at: [8.5, 0.8, 2.0] }, fov: 36 },
    { at: 3.2, shot: { eye: [0.2, 1.8, -6.6], at: [MAJOR_BANK.x, 1.5, MAJOR_BANK.z] }, fov: 35, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CUTBANK_STAND, y: 0.26, facing: angleTo(CUTBANK_STAND, MAJOR_BANK), clip: 'idle', lookAt: 'major_bank' },
    { at: 0, actor: 'eli_jam', pos: ELI_JAM, y: 0.28, facing: angleTo(ELI_JAM, MAJOR_BANK), clip: 'idle', lookAt: 'major_bank' },
    { at: 0, actor: 'major_bank', pos: MAJOR_BANK, y: 0.26, facing: 0, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: N.wade,
      text: `Anchored drift logs, the way ${N.eli} taught you to read the river.`,
    },
    {
      at: 3.3,
      duration: 2.8,
      speaker: N.wade,
      text: 'The Major claws at the frozen cutbank, slips, and turns with his back to it.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: CUTBANK_STAND,
    playerFacing: angleTo(CUTBANK_STAND, MAJOR_BANK),
    note: 'continue',
  },
}

// 8. One Arm struggle setup (a4_struggle in iceJam — unlocks shoulderMajor & talkMajor).
export const a4StruggleIntro: CutsceneSpec = {
  id: 'a4_struggle_intro',
  space: 'iceJam',
  duration: 6.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-0.2, 1.75, -7.8], at: [MAJOR_BANK.x, 1.55, MAJOR_BANK.z] }, fov: 36 },
    { at: 3.3, shot: { eye: [0.3, 1.68, -8.2], at: [MAJOR_BANK.x, 1.55, MAJOR_BANK.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: STRUGGLE_STAND, y: 0.26, facing: angleTo(STRUGGLE_STAND, MAJOR_BANK), clip: 'idle', lookAt: 'major_bank' },
    { at: 0, actor: 'eli_jam', pos: ELI_JAM, y: 0.28, facing: angleTo(ELI_JAM, MAJOR_BANK), clip: 'idle', lookAt: 'major_bank' },
    { at: 0, actor: 'major_bank', pos: MAJOR_BANK, y: 0.26, facing: 0, clip: 'talk', lookAt: 'player' },
    { at: 6.2, actor: 'major_bank', pos: MAJOR_BANK, y: 0.26, facing: 0, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.9,
      speaker: N.wade,
      text: 'The satchel catches your cast—a white bolt of pain up into your shoulder.',
    },
    {
      at: 3.4,
      duration: 2.9,
      speaker: N.co,
      text: `Go home to Texas, ${N.wadeLast}. None of this was ever going to be yours.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: STRUGGLE_STAND,
    playerFacing: angleTo(STRUGGLE_STAND, MAJOR_BANK),
  },
}

// 9a-b. Struggle aftermath (a4_struggle_shoulder / a4_struggle_talk in iceJam).
const struggleDoneSpec = (id: string, line1: string, line2: string): CutsceneSpec => ({
  id,
  space: 'iceJam',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-0.4, 1.65, -8.4], at: [MAJOR_BANK.x, 1.15, MAJOR_BANK.z] }, fov: 36 },
    { at: 3.2, shot: { eye: [0.2, 1.5, -8.6], at: [MAJOR_BANK.x, 1.0, MAJOR_BANK.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: SATCHEL_STAND, y: 0.26, facing: angleTo(SATCHEL_STAND, MAJOR_BANK), clip: 'idle', lookAt: 'major_seated' },
    { at: 0, actor: 'eli_jam', pos: ELI_JAM, y: 0.28, facing: angleTo(ELI_JAM, MAJOR_BANK), clip: 'idle', lookAt: 'major_seated' },
    { at: 0, actor: 'major_seated', pos: MAJOR_BANK, y: 0.26, facing: 0, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    { at: 0.3, duration: 2.8, speaker: N.wade, text: line1 },
    { at: 3.3, duration: 2.8, speaker: N.wade, text: line2 },
  ],
  cues: [],
  handoff: {
    playerPos: SATCHEL_STAND,
    playerFacing: angleTo(SATCHEL_STAND, CHARGES_AT),
    note: 'continue',
  },
})

export const a4StruggleShoulderCut = struggleDoneSpec(
  'a4_struggle_shoulder_cut',
  'Your good shoulder drives him into the frozen mud. You pin the satchel strap.',
  'He slides down onto the ice and stops fighting all at once.',
)

export const a4StruggleTalkCut = struggleDoneSpec(
  'a4_struggle_talk_cut',
  "You've got a boat picked out in Florida, sir. You're the next Curly.",
  'The satchel slides off his shoulder. He sits down on the ice.',
)

// 10. Fuse lit setup (a4_defuse in iceJam — unlocks pullCap, cutFuse, freezeFuse).
export const a4DefuseIntro: CutsceneSpec = {
  id: 'a4_defuse_intro',
  space: 'iceJam',
  duration: 6.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-2.4, 1.55, -3.4], at: [CHARGES_AT.x, 0.55, CHARGES_AT.z] }, fov: 36 },
    { at: 3.0, shot: { eye: [-3.1, 1.15, -3.8], at: [FUSE_TIP[0], 0.4, FUSE_TIP[2]] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: DEFUSE_STAND, y: 0.28, facing: angleTo(DEFUSE_STAND, CHARGES_AT), clip: 'idle', lookAt: [CHARGES_AT.x, 0.4, CHARGES_AT.z] },
    { at: 0, actor: 'eli_jam', pos: ELI_JAM, y: 0.28, facing: angleTo(ELI_JAM, CHARGES_AT), clip: 'idle', lookAt: 'player' },
    { at: 0, actor: 'major_seated', pos: MAJOR_BANK, y: 0.26, facing: 0, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.5,
      speaker: N.co,
      text: "It's lit. I lit it before you got here.",
    },
    {
      at: 3.0,
      duration: 2.9,
      speaker: N.wade,
      text: 'Forty seconds a foot, two feet left. One good hand.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: DEFUSE_STAND,
    playerFacing: angleTo(DEFUSE_STAND, CHARGES_AT),
  },
}

// 11a-c. Fuse defused (a4_defuse_cap / a4_defuse_cut / a4_defuse_freeze in iceJam).
const defuseDoneSpec = (id: string, speaker1: string, line1: string, line2: string): CutsceneSpec => ({
  id,
  space: 'iceJam',
  duration: 6.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-3.0, 1.25, -3.6], at: [CHARGES_AT.x, 0.45, CHARGES_AT.z] }, fov: 35 },
    { at: 3.2, shot: { eye: [-2.2, 1.75, -2.8], at: [CHARGES_AT.x, 0.65, CHARGES_AT.z] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CHARGES_STAND, y: 0.28, facing: angleTo(CHARGES_STAND, CHARGES_AT), clip: 'idle', lookAt: [CHARGES_AT.x, 0.4, CHARGES_AT.z] },
    { at: 0, actor: 'eli_jam', pos: ELI_JAM, y: 0.28, facing: angleTo(ELI_JAM, CHARGES_AT), clip: 'idle', lookAt: 'player' },
    { at: 0, actor: 'major_seated', pos: MAJOR_BANK, y: 0.26, facing: 0, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    { at: 0.3, duration: 2.8, speaker: speaker1, text: line1 },
    { at: 3.3, duration: 2.8, speaker: N.wade, text: line2 },
  ],
  cues: [],
  handoff: {
    playerPos: CHARGES_STAND,
    playerFacing: angleTo(CHARGES_STAND, MAJOR_BANK),
    note: 'continue',
  },
})

export const a4DefuseCapCut = defuseDoneSpec(
  'a4_defuse_cap_cut',
  N.wade,
  'Knee on the charge, two fingers on the brass cap, slow and steady.',
  'You throw the cap over open water. It pops like a firecracker. That is all.',
)

export const a4DefuseCutCut = defuseDoneSpec(
  'a4_defuse_cut_cut',
  N.wade,
  "Pocketknife open with your teeth. One clean cut a hand's width ahead.",
  'The burning end dies in the snow. The charges and the river sit quiet.',
)

export const a4DefuseFreezeCut = defuseDoneSpec(
  'a4_defuse_freeze_cut',
  N.eli,
  'WADE! You count these things for a living. COUNT!',
  'Your hand remembers before you do. The cap pops between your fingers. Everything stays quiet.',
)

// 12. Ice jam aftermath (a4_aftermath in iceJam): Eli stands over the Major on the ice.
export const a4AftermathCut: CutsceneSpec = {
  id: 'a4_aftermath_cut',
  space: 'iceJam',
  duration: 7.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-0.8, 1.68, -8.0], at: [MAJOR_BANK.x, 1.1, MAJOR_BANK.z] }, fov: 36 },
    { at: 3.7, shot: { eye: [-0.2, 1.58, -8.3], at: [MAJOR_BANK.x, 1.05, MAJOR_BANK.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: AFTERMATH_STAND, y: 0.26, facing: angleTo(AFTERMATH_STAND, MAJOR_BANK), clip: 'idle', lookAt: 'major_seated' },
    { at: 0, actor: 'eli_aftermath', pos: ELI_OVER, y: 0.26, facing: angleTo(ELI_OVER, MAJOR_BANK), clip: 'idle', lookAt: 'major_seated' },
    { at: 0, actor: 'major_seated', pos: MAJOR_BANK, y: 0.26, facing: 0, activity: 'sit', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.3,
      speaker: N.co,
      text: `My handwriting on every sheet. ${N.ashby} said finish this, or ${N.barnette} gets a crooked officer.`,
    },
    {
      at: 3.8,
      duration: 3.3,
      speaker: N.co,
      text: 'The camp had to be gone before July. I just wanted a boat in Florida.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: AFTERMATH_STAND,
    playerFacing: angleTo(AFTERMATH_STAND, MAJOR_BANK),
    note: 'continue',
  },
}

// 13a-b. On the Record (a4_testify in courthouse, Decision 7 — untimed, deliberate diegetic choice after handoff).
const testifySpec = (id: string, speaker2: string, line2: string): CutsceneSpec => ({
  id,
  space: 'courthouse',
  duration: 8.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-2.2, 2.55, -0.6], at: [BARNETTE_AT.x, 2.38, BARNETTE_AT.z] }, fov: 36 },
    { at: 3.2, shot: { eye: [-1.6, 2.48, -1.1], at: [BARNETTE_AT.x, 2.42, BARNETTE_AT.z] }, fov: 34, ease: 'smooth' },
    { at: 6.2, shot: { eye: [-2.0, 2.6, -0.4], at: [COURT_DOORS.x, 2.1, COURT_DOORS.z] }, fov: 36, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: COURT_STAND, y: COURT_LANDING_Y, facing: angleTo(COURT_STAND, BARNETTE_AT), clip: 'idle', lookAt: 'barnette' },
    { at: 0, actor: 'barnette', pos: BARNETTE_AT, y: COURT_LANDING_Y, facing: angleTo(BARNETTE_AT, COURT_STAND), clip: 'talk', lookAt: 'player' },
    { at: 8.4, actor: 'barnette', pos: BARNETTE_AT, y: COURT_LANDING_Y, facing: angleTo(BARNETTE_AT, COURT_STAND), clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.6,
      speaker: N.barnette,
      text: `I've got the line match, the Major's files, and ${N.lucy}'s memo to ${N.ashby}.`,
    },
    {
      at: 4.1,
      duration: 4.3,
      speaker: speaker2,
      text: line2,
    },
  ],
  cues: [],
  handoff: {
    playerPos: COURT_STAND,
    playerFacing: angleTo(COURT_STAND, COURT_DOORS),
  },
})

export const a4TestifyClean = testifySpec(
  'a4_testify_clean',
  N.barnette,
  "Testifying against your commander could get you court-martialed. It's your call.",
)

export const a4TestifyPaid = testifySpec(
  'a4_testify_paid',
  N.wade,
  `${N.ashby}'s money is already in a Seattle bank. Walk inside, or turn down the sidewalk.`,
)

// 14a-d. Epilogue montage on the courthouse steps (end in courthouse), keyed by ending(state).
const epilogueSpec = (id: string, line1: string, line2: string): CutsceneSpec => ({
  id,
  space: 'courthouse',
  duration: 8.0,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-2.0, 2.55, -0.6], at: [0, 2.35, -3.2] }, fov: 36 },
    { at: 4.0, shot: { eye: [-3.2, 2.8, 3.2], at: [0, 2.4, -3.6] }, fov: 38, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: COURT_STAND, y: COURT_LANDING_Y, facing: 0, clip: 'idle' },
    { at: 0, actor: 'barnette', pos: BARNETTE_AT, y: COURT_LANDING_Y, facing: 0, clip: 'idle' },
  ],
  lines: [
    { at: 0.4, duration: 3.4, speaker: 'Second Rush', text: line1 },
    { at: 4.1, duration: 3.5, speaker: 'Second Rush', text: line2 },
  ],
  cues: [],
  handoff: {
    playerPos: COURT_STAND,
    playerFacing: 0,
  },
})

export const a4EndBest = epilogueSpec(
  'a4_end_best',
  `${N.barnette} cuffs ${N.ashby} himself on the courthouse steps, in front of the press.`,
  "The elders' testimony wins the allotment claim. The fish camp is theirs again.",
)

export const a4EndGood = epilogueSpec(
  'a4_end_good',
  `Your testimony and ${N.lucy}'s paper trail make the front page. ${N.ashby} leaves Alaska for good.`,
  "The allotment claim is reopened and won on the elders' testimony. The fish camp is theirs again.",
)

export const a4EndMiddle = epilogueSpec(
  'a4_end_middle',
  `Some of them go down, but ${N.ashby} walks.`,
  'The oil money arrives anyway, and the claim grinds on.',
)

export const a4EndBad = epilogueSpec(
  'a4_end_bad',
  `The grand jury never sees a case. ${N.ashby} wins.`,
  'The river keeps running north, and the files stay locked away.',
)

export const ACT4_CUTSCENES: readonly CutsceneSpec[] = [
  a4NewsLucy,
  a4NewsDottie,
  a4NewsEli,
  a4OfferAshby,
  a4WireBacked,
  a4WireAlone,
  a4CurlyTalks,
  a4CurlyDead,
  a4CurlySilent,
  a4JakeFlips,
  a4JakeSilent,
  a4IceJamStopped,
  a4IceJamBlown,
  a4ChaseJumpCut,
  a4ChaseLogsCut,
  a4StruggleIntro,
  a4StruggleShoulderCut,
  a4StruggleTalkCut,
  a4DefuseIntro,
  a4DefuseCapCut,
  a4DefuseCutCut,
  a4DefuseFreezeCut,
  a4AftermathCut,
  a4TestifyClean,
  a4TestifyPaid,
  a4EndBest,
  a4EndGood,
  a4EndMiddle,
  a4EndBad,
]

export const epilogueCutsceneId = (story: State): string => {
  const e = ending(story)
  if (e === 'best') return a4EndBest.id
  if (e === 'good') return a4EndGood.id
  if (e === 'bad') return a4EndBad.id
  return a4EndMiddle.id
}

export const isAct4EpilogueCutscene = (id: string): boolean =>
  id === a4EndBest.id || id === a4EndGood.id || id === a4EndMiddle.id || id === a4EndBad.id

// Cutscene triggered when interacting with an Act 4 intro spot.
export const act4SpotCutscene = (space: SpaceId, story: State, spotId: string): string | undefined => {
  if (space === 'breakupTown') {
    if (story.scene === 'a4_news' && spotId === NEWS_SPOT.id) {
      return story.afterConfession === 'stay' ? a4NewsLucy.id : story.afterConfession === 'turn' ? a4NewsDottie.id : a4NewsEli.id
    }
    if (story.scene === 'a4_curly' && spotId === CURLY_VISIT_SPOT.id) {
      if (curlyTalks(story)) return a4CurlyTalks.id
      return story.curlyPlan === 'ignore' ? a4CurlyDead.id : a4CurlySilent.id
    }
    if (story.scene === 'a4_jake' && spotId === JAKE_VISIT_SPOT.id) {
      return councilmanFlips(story) ? a4JakeFlips.id : a4JakeSilent.id
    }
  }
  if (space === 'hotelLunch' && spotId === ASHBY_BOOTH_SPOT.id) {
    if (story.scene === 'a4_offer') return a4OfferAshby.id
    if (story.scene === 'a4_wire') return doubleAgentWorks(story) ? a4WireBacked.id : a4WireAlone.id
  }
  if (space === 'iceJam') {
    if (story.scene === 'a4_icejam') {
      if (iceJamOutcome(story) === 'stopped' && spotId === JAM_SPOT.id) return a4IceJamStopped.id
      if (iceJamOutcome(story) !== 'stopped' && spotId === BLUFF_SPOT.id) return a4IceJamBlown.id
    }
    if (story.scene === 'a4_chase_jump' && spotId === CUTBANK_SPOT.id) return a4ChaseJumpCut.id
    if (story.scene === 'a4_chase_logs' && spotId === CUTBANK_SPOT.id) return a4ChaseLogsCut.id
    if (story.scene === 'a4_struggle' && spotId === MAJOR_SPOT.id) return a4StruggleIntro.id
    if (story.scene === 'a4_struggle_shoulder' && spotId === SATCHEL_SPOT.id) return a4StruggleShoulderCut.id
    if (story.scene === 'a4_struggle_talk' && spotId === SATCHEL_SPOT.id) return a4StruggleTalkCut.id
    if (story.scene === 'a4_defuse' && spotId === CHARGES_SPOT.id) return a4DefuseIntro.id
    if (story.scene === 'a4_defuse_cap' && spotId === CHARGES_SPOT.id) return a4DefuseCapCut.id
    if (story.scene === 'a4_defuse_cut' && spotId === CHARGES_SPOT.id) return a4DefuseCutCut.id
    if (story.scene === 'a4_defuse_freeze' && spotId === CHARGES_SPOT.id) return a4DefuseFreezeCut.id
    if (story.scene === 'a4_aftermath' && spotId === AFTERMATH_SPOT.id) return a4AftermathCut.id
  }
  if (space === 'courthouse' && story.scene === 'a4_testify' && spotId === COURTHOUSE_STEPS_SPOT.id) {
    return story.offer === 'take' ? a4TestifyPaid.id : a4TestifyClean.id
  }
  return undefined
}
