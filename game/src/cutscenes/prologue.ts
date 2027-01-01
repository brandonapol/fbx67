import type { CutsceneSpec } from '../cutscene.ts'
import { N } from '../../../text-game/src/names.ts'
import { vec } from '../world.ts'
import { CURLY_ON_FLOAT, FLOAT_DECK } from '../floatDock.ts'
import { SPAWN as CAMP_SPAWN, SPAWN_FACING as CAMP_SPAWN_FACING } from '../camp.ts'
import { FLOOD_AT, FLOOD_FACING } from '../highwater.ts'
import { SKIFF } from '../skiff.ts'

// Staged Prologue cutscenes (#587), replacing modal #panel decision boxes across bar, boarding, room, floatDock,
// camp, and flood while keeping text-game/src/scenes/prologue.ts as plot canon.

const BAR_SPAWN = vec(0, 3.0)
const TABLE_HANDOFF = vec(1.5, 2.0)
const TABLE_HANDOFF_FACING = 2.6

// 1. Opening in The Silver Pan (p_bar): Owen steps in from the midnight sun; Curly waves him over and introduces Wade.
export const pBarIntro: CutsceneSpec = {
  id: 'p_bar_intro',
  space: 'bar',
  duration: 8.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.0, 1.95, 4.1], at: [2.6, 1.25, 1.4] }, fov: 38 },
    { at: 2.4, shot: { eye: [0.3, 1.6, 1.5], at: [3.2, 1.25, 1.5] }, fov: 36, ease: 'smooth' },
    { at: 5.4, shot: { eye: [0.9, 1.5, 1.3], at: [2.9, 1.22, 1.9] }, fov: 35, ease: 'inOut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: vec(-0.2, 4.0), facing: Math.PI, clip: 'walk', lookAt: 'curly' },
    { at: 1.4, actor: 'player', pos: vec(0.4, 3.2), facing: 1.85, move: 'walk', clip: 'idle', lookAt: 'curly' },
    { at: 5.4, actor: 'player', pos: vec(0.4, 3.2), facing: 1.65, clip: 'idle', lookAt: 'wade' },
    { at: 0, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 1.0, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 2.4, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 8.0, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 0, actor: 'wade', pos: vec(2.6, 2.3), facing: 2.9, activity: 'sit', lookAt: 'player' },
    { at: 5.4, actor: 'wade', pos: vec(2.6, 2.3), facing: -1.2, activity: 'sit', lookAt: 'player' },
    { at: 7.0, actor: 'wade', pos: vec(2.6, 2.3), facing: -1.2, activity: 'sit', lookAt: 'player' },
    { at: 0, actor: 'hank', pos: vec(-1.5, -4.0), facing: 0, activity: 'stand', lookAt: 'player' },
  ],
  lines: [
    {
      at: 2.5,
      duration: 3.1,
      speaker: N.curlyShort,
      text: `${N.owenShort}, this here's ${N.wade}. Texan, like me. Munitions out at Eielson.`,
    },
    {
      at: 5.8,
      duration: 2.2,
      speaker: N.curlyShort,
      text: 'Never seen snow in his life.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: BAR_SPAWN,
    playerFacing: Math.PI,
  },
}

// 2. Table talk — Texas (p_talk_texas): Wade talks about Lubbock; Owen mentions the gravel survey and Minto fish camps.
export const pTalkTexas: CutsceneSpec = {
  id: 'p_talk_texas',
  space: 'bar',
  duration: 15.3,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [0.4, 1.55, 1.0], at: [2.6, 1.22, 2.2] }, fov: 36 },
    { at: 4.0, shot: { eye: [0.2, 1.75, 3.7], at: [2.6, 1.35, 1.5] }, fov: 38, ease: 'cut' },
    { at: 12.1, shot: { eye: [0.9, 1.55, 1.2], at: [3.9, 1.25, 0.9] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: TABLE_HANDOFF, facing: 1.35, clip: 'idle', lookAt: 'wade' },
    { at: 4.2, actor: 'player', pos: TABLE_HANDOFF, facing: 1.55, clip: 'talk', lookAt: 'wade' },
    { at: 12.0, actor: 'player', pos: TABLE_HANDOFF, facing: 1.9, clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: 'wade', pos: vec(2.6, 2.3), facing: -1.1, activity: 'sit', lookAt: 'player' },
    { at: 4.0, actor: 'wade', pos: vec(2.6, 2.3), facing: -1.1, activity: 'sit', lookAt: 'player' },
    { at: 0, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'wade' },
    { at: 4.2, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 12.2, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 14.9, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.5,
      speaker: N.wade,
      text: "Grew up outside Lubbock. Water skiing behind my cousins' boat every summer.",
    },
    {
      at: 4.2,
      duration: 3.6,
      speaker: N.owenShort,
      text: 'I map where a road could cross the rivers north, and where the gravel is.',
    },
    {
      at: 8.1,
      duration: 3.8,
      speaker: N.owenShort,
      text: "Somebody's quietly asking about the Minto fish camps on the lower Chatanika.",
    },
    {
      at: 12.3,
      duration: 2.6,
      speaker: N.curlyShort,
      text: `Plane's ready for the morning, ${N.owenShort}.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: TABLE_HANDOFF,
    playerFacing: TABLE_HANDOFF_FACING,
  },
}

// 3. Table talk — Munitions (p_talk_munitions): Wade describes Eielson paperwork; Owen shares the survey stakes.
export const pTalkMunitions: CutsceneSpec = {
  id: 'p_talk_munitions',
  space: 'bar',
  duration: 18.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [0.4, 1.55, 1.0], at: [2.6, 1.22, 2.2] }, fov: 36 },
    { at: 7.4, shot: { eye: [0.2, 1.75, 3.7], at: [2.6, 1.35, 1.5] }, fov: 38, ease: 'cut' },
    { at: 15.4, shot: { eye: [0.9, 1.55, 1.2], at: [3.9, 1.25, 0.9] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: TABLE_HANDOFF, facing: 1.35, clip: 'idle', lookAt: 'wade' },
    { at: 7.6, actor: 'player', pos: TABLE_HANDOFF, facing: 1.55, clip: 'talk', lookAt: 'wade' },
    { at: 15.4, actor: 'player', pos: TABLE_HANDOFF, facing: 1.9, clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: 'wade', pos: vec(2.6, 2.3), facing: -1.1, activity: 'sit', lookAt: 'player' },
    { at: 7.4, actor: 'wade', pos: vec(2.6, 2.3), facing: -1.1, activity: 'sit', lookAt: 'player' },
    { at: 0, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'wade' },
    { at: 7.6, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 15.5, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 18.2, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.8,
      speaker: N.wade,
      text: 'Mostly counting things. Bombs, flares, charges. Counting them out, signing for them.',
    },
    {
      at: 4.4,
      duration: 2.8,
      speaker: N.wade,
      text: "You'd be amazed how much paper one bomb makes.",
    },
    {
      at: 7.6,
      duration: 3.6,
      speaker: N.owenShort,
      text: 'I map where a road could cross the rivers north, and where the gravel is.',
    },
    {
      at: 11.5,
      duration: 3.8,
      speaker: N.owenShort,
      text: "Somebody's quietly asking about the Minto fish camps on the lower Chatanika.",
    },
    {
      at: 15.6,
      duration: 2.6,
      speaker: N.curlyShort,
      text: `Plane's ready for the morning, ${N.owenShort}.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: TABLE_HANDOFF,
    playerFacing: TABLE_HANDOFF_FACING,
  },
}

// 4. Table talk — Round bought (p_talk_round): Wade tunes up after the round; Owen shares the survey stakes.
export const pTalkRound: CutsceneSpec = {
  id: 'p_talk_round',
  space: 'bar',
  duration: 14.9,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [0.4, 1.55, 1.0], at: [2.6, 1.22, 2.2] }, fov: 36 },
    { at: 3.7, shot: { eye: [0.2, 1.75, 3.7], at: [2.6, 1.35, 1.5] }, fov: 38, ease: 'cut' },
    { at: 11.7, shot: { eye: [0.9, 1.55, 1.2], at: [3.9, 1.25, 0.9] }, fov: 35, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: TABLE_HANDOFF, facing: 1.35, clip: 'idle', lookAt: 'wade' },
    { at: 3.9, actor: 'player', pos: TABLE_HANDOFF, facing: 1.55, clip: 'talk', lookAt: 'wade' },
    { at: 11.7, actor: 'player', pos: TABLE_HANDOFF, facing: 1.9, clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: 'wade', pos: vec(2.6, 2.3), facing: -1.1, activity: 'sit', lookAt: 'player' },
    { at: 3.7, actor: 'wade', pos: vec(2.6, 2.3), facing: -1.1, activity: 'sit', lookAt: 'player' },
    { at: 0, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'wade' },
    { at: 3.9, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 11.8, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 14.5, actor: 'curly', pos: vec(3.9, 0.9), facing: -1.9, activity: 'sitDrink', lookAt: 'player' },
    { at: 0, actor: 'hank', pos: vec(-1.5, -4.0), facing: 0, activity: 'stand', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.2,
      speaker: N.wade,
      text: `Appreciate the round, ${N.owenShort}. Let me play you a slow Hank Williams tune.`,
    },
    {
      at: 3.9,
      duration: 3.6,
      speaker: N.owenShort,
      text: 'I map where a road could cross the rivers north, and where the gravel is.',
    },
    {
      at: 7.8,
      duration: 3.8,
      speaker: N.owenShort,
      text: "Somebody's quietly asking about the Minto fish camps on the lower Chatanika.",
    },
    {
      at: 11.9,
      duration: 2.6,
      speaker: N.curlyShort,
      text: `Plane's ready for the morning, ${N.owenShort}.`,
    },
  ],
  cues: [],
  handoff: {
    playerPos: TABLE_HANDOFF,
    playerFacing: TABLE_HANDOFF_FACING,
  },
}

// 5. Boarding house parlor (boarding): the landlady's greeting and the canon `whichRoom` exchange with the boarder.
export const pBoardingLandlady: CutsceneSpec = {
  id: 'p_boarding_landlady',
  space: 'boarding',
  duration: 23.4,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-1.5, 1.65, 4.4], at: [-4.5, 1.3, 3.2] }, fov: 36 },
    { at: 3.6, shot: { eye: [-1.6, 1.65, 4.5], at: [-3.8, 1.35, 2.2] }, fov: 38, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: vec(-1.8, 3.4), facing: -Math.PI / 2, clip: 'idle', lookAt: 'landlady' },
    { at: 0, actor: 'landlady', pos: vec(-4.5, 3.4), facing: Math.PI / 2, clip: 'talk', lookAt: 'player' },
    { at: 7.0, actor: 'landlady', pos: vec(-4.5, 3.4), facing: Math.PI / 2, clip: 'idle', lookAt: 'boarder' },
    { at: 9.0, actor: 'landlady', pos: vec(-4.5, 3.4), facing: Math.PI / 2, clip: 'talk', lookAt: 'boarder' },
    { at: 12.2, actor: 'landlady', pos: vec(-4.5, 3.4), facing: Math.PI / 2, clip: 'idle', lookAt: 'boarder' },
    { at: 14.5, actor: 'landlady', pos: vec(-4.5, 3.4), facing: Math.PI / 2, clip: 'talk', lookAt: 'player' },
    { at: 18.4, actor: 'landlady', pos: vec(-4.5, 3.4), facing: Math.PI / 2, clip: 'idle', lookAt: 'boarder' },
    { at: 20.8, actor: 'landlady', pos: vec(-4.5, 3.4), facing: Math.PI / 2, clip: 'talk', lookAt: 'boarder' },
    { at: 23.0, actor: 'landlady', pos: vec(-4.5, 3.4), facing: Math.PI / 2, clip: 'idle', lookAt: 'player' },
    { at: 0, actor: 'boarder', pos: vec(-3.0, 1.1), facing: -Math.PI / 2, clip: 'idle', lookAt: 'landlady' },
    { at: 7.0, actor: 'boarder', pos: vec(-3.0, 1.1), facing: -Math.PI / 2, clip: 'talk', lookAt: 'landlady' },
    { at: 8.9, actor: 'boarder', pos: vec(-3.0, 1.1), facing: -Math.PI / 2, clip: 'idle', lookAt: 'landlady' },
    { at: 12.3, actor: 'boarder', pos: vec(-3.0, 1.1), facing: -Math.PI / 2, clip: 'talk', lookAt: 'landlady' },
    { at: 14.4, actor: 'boarder', pos: vec(-3.0, 1.1), facing: -Math.PI / 2, clip: 'idle', lookAt: 'landlady' },
    { at: 18.5, actor: 'boarder', pos: vec(-3.0, 1.1), facing: -Math.PI / 2, clip: 'talk', lookAt: 'landlady' },
    { at: 20.6, actor: 'boarder', pos: vec(-3.0, 1.1), facing: -Math.PI / 2, clip: 'idle', lookAt: 'landlady' },
  ],
  lines: [
    {
      at: 0.2,
      duration: 3.2,
      speaker: 'The landlady',
      text: `Late again, Mr. ${N.owen.split(' ')[1]}. Friend of yours came by. Didn't leave a name.`,
    },
    {
      at: 3.7,
      duration: 3.0,
      speaker: 'The landlady',
      text: "Man came by after supper, asking which room was the geologist's.",
    },
    {
      at: 7.0,
      duration: 1.8,
      speaker: 'The boarder on the porch',
      text: 'You tell him?',
    },
    {
      at: 9.0,
      duration: 3.0,
      speaker: 'The landlady',
      text: "I don't give out rooms. He said he was a friend of his.",
    },
    {
      at: 12.3,
      duration: 2.0,
      speaker: 'The boarder on the porch',
      text: "Then he'd know the room.",
    },
    {
      at: 14.6,
      duration: 3.6,
      speaker: 'The landlady',
      text: 'That\'s what I said. He laughed. Talked slow, like he had all night. Kept his cap down.',
    },
    {
      at: 18.5,
      duration: 2.0,
      speaker: 'The boarder on the porch',
      text: 'Lock your door, then.',
    },
    {
      at: 20.8,
      duration: 2.2,
      speaker: 'The landlady',
      text: "I've never once locked that door.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: vec(-1.8, 3.4),
    playerFacing: Math.PI / 2,
  },
}

// 6. Sealing the letter in Owen's room (p_letter): brief shot of the folded envelope by the door, framing the bed.
export const pLetterSeal: CutsceneSpec = {
  id: 'p_letter_seal',
  space: 'room',
  duration: 3.6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-0.8, 1.65, -0.4], at: [0.6, 1.0, -2.4] }, fov: 36 },
    { at: 1.6, shot: { eye: [1.1, 1.5, 0.8], at: [-1.2, 0.65, 2.3] }, fov: 36, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: vec(0.6, -1.4), facing: Math.PI, clip: 'idle', lookAt: [0.6, 0.9, -2.45] },
    { at: 1.6, actor: 'player', pos: vec(-0.4, 0.8), facing: -2.0, clip: 'idle', lookAt: [-1.2, 0.5, 2.5] },
  ],
  lines: [
    {
      at: 0.3,
      duration: 3.0,
      speaker: N.owenShort,
      text: `If anything happens out there, ${N.lucy} should know there is something to find.`,
    },
  ],
  cues: [
    { at: 0, kind: 'prop', id: 'unfolded', value: false },
    { at: 0, kind: 'prop', id: 'folded', value: true },
  ],
  handoff: {
    playerPos: vec(0.2, -0.4),
    playerFacing: -2.2,
  },
}

// 7. Dockside greeting at the float dock (p_dock): Curly on the near float before taking off north.
export const pDockGreeting: CutsceneSpec = {
  id: 'p_dock_greeting',
  space: 'downtown',
  duration: 6.2,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [116.8, 1.9, -13.2], at: [CURLY_ON_FLOAT.x, 1.4, CURLY_ON_FLOAT.z] }, fov: 36 },
    { at: 2.6, shot: { eye: [117.6, 1.65, -15.6], at: [CURLY_ON_FLOAT.x, 1.55, CURLY_ON_FLOAT.z] }, fov: 34, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: vec(118.8, -16.8), facing: Math.PI / 2, clip: 'idle', lookAt: 'curly' },
    { at: 0, actor: 'curly', pos: CURLY_ON_FLOAT, y: FLOAT_DECK, facing: -Math.PI / 2, clip: 'talk', lookAt: 'player' },
    { at: 5.9, actor: 'curly', pos: CURLY_ON_FLOAT, y: FLOAT_DECK, facing: -Math.PI / 2, clip: 'idle', lookAt: 'player' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.6,
      speaker: N.curlyShort,
      text: `You look like you didn't sleep, ${N.owenShort}.`,
    },
    {
      at: 3.1,
      duration: 2.8,
      speaker: N.curlyShort,
      text: "Hand me your duffel. Float's pumped dry—let's get north.",
    },
  ],
  cues: [],
  handoff: {
    playerPos: vec(118.8, -16.8),
    playerFacing: Math.PI / 2,
  },
}

// 8. Arrival at the survey camp (p_camp): Curly heads to the jerry cans while Owen surveys the three hiding spots.
export const pCampArrival: CutsceneSpec = {
  id: 'p_camp_arrival',
  space: 'camp',
  duration: 6.9,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [-3.5, 2.2, 3.6], at: [-6.6, 1.3, 3.2] }, fov: 38 },
    { at: 3.4, shot: { eye: [-4.5, 2.8, 0.8], at: [5.5, 1.3, -2.2] }, fov: 40, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: CAMP_SPAWN, facing: CAMP_SPAWN_FACING, clip: 'idle', lookAt: 'curly' },
    { at: 3.4, actor: 'player', pos: CAMP_SPAWN, facing: CAMP_SPAWN_FACING, clip: 'idle', lookAt: [6, 1.4, -2.4] },
    { at: 0, actor: 'curly', pos: vec(-6.4, 5.4), facing: -Math.PI / 2, clip: 'talk', lookAt: 'player' },
    { at: 3.3, actor: 'curly', pos: vec(-6.4, 5.4), facing: -Math.PI / 2, clip: 'idle', lookAt: [-5.5, 0.8, 6.7] },
  ],
  lines: [
    {
      at: 0.4,
      duration: 2.8,
      speaker: N.curlyShort,
      text: `Give me ten minutes with these jerry cans, ${N.owenShort}.`,
    },
    {
      at: 3.6,
      duration: 3.0,
      speaker: N.owenShort,
      text: 'While he refuels, I need to hide the real notes and tapes.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: CAMP_SPAWN,
    playerFacing: CAMP_SPAWN_FACING,
  },
}

// 9. High water on the boarding-house porch (p_end): the Chena is over its banks and the hooded man waits at the steps.
// Every camera eye sits well north of SKIFF.bow.z (102.4) so the hooded man's face is never in view (skiff.ts faceSeen).
export const pEndPorch: CutsceneSpec = {
  id: 'p_end_porch',
  space: 'flood',
  duration: 6.8,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [139.2, 2.3, 97.6], at: [135.2, 1.2, 100.5] }, fov: 38 },
    { at: 3.4, shot: { eye: [138.0, 2.1, 98.0], at: [135.2, 1.3, 101.0] }, fov: 36, ease: 'smooth' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: FLOOD_AT, y: 0.6, facing: FLOOD_FACING, clip: 'idle', lookAt: 'hooded' },
    { at: 0, actor: 'hooded', pos: SKIFF.bow, y: 0.25, facing: SKIFF.heading, clip: 'idle' },
  ],
  lines: [
    {
      at: 0.3,
      duration: 2.8,
      speaker: N.owenShort,
      text: 'A month of rain, and the Chena is over its banks.',
    },
    {
      at: 3.4,
      duration: 3.0,
      speaker: N.owenShort,
      text: 'Someone I know is at the steps with a skiff, offering a ride.',
    },
  ],
  cues: [],
  handoff: {
    playerPos: FLOOD_AT,
    playerFacing: FLOOD_FACING,
  },
}

export const PROLOGUE_CUTSCENES: readonly CutsceneSpec[] = [
  pBarIntro,
  pTalkTexas,
  pTalkMunitions,
  pTalkRound,
  pBoardingLandlady,
  pLetterSeal,
  pDockGreeting,
  pCampArrival,
  pEndPorch,
]
