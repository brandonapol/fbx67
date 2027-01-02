import type { Act, Place, SceneId } from '../../text-game/src/types.ts'
import { sceneIds } from '../../text-game/src/sceneIds.ts'
import { initialState } from '../../text-game/src/state.ts'
import { menu, offers, place } from '../../text-game/src/story.ts'
import type { Prop, Space } from './levels.ts'
import type { Interactable } from './world.ts'
import { angleTo, vec } from './world.ts'
import { pieces, room } from './landoffice.ts'

// The short Act 2 beat between missions that no built space fits: Lucy clearing her desk at the land office the day she
// is let go (a2_let_go). It is one spot to walk to, where the scene's own menu comes up; nothing here decides what a
// choice does. The beats set in rooms already built play there: the Major's office on the base (eielson.ts), Lucy's
// kitchen (kitchen.ts), and Wade's room and Barnette's desk after the confession (confession.ts).
// Local x east, z south, as every space.

// The scenes a beat plays, read off the story: those of the act, set at the place, whose menu offers the note.
export const scenesAt = (act: Act, at: Place, note: string): readonly SceneId[] =>
  sceneIds.filter((scene) => {
    const s = { ...initialState, scene }
    return place(s) === at && menu(s).act === act && offers(s, note)
  })

export type TransitionSpace = 'letGo'

// --- The land office, dried out ---

// What the river left in the room in August (landoffice.ts): gone by November. The line it left on the walls stays.
const WET: readonly string[] = ['sandbags', 'chairs', 'rug', 'mop', 'floating', 'counter', 'silt', 'dryingLine', 'carried', 'boots']

// The power is back: the ceiling globes are lit.
const lit = (p: Prop): Prop => ({ ...p, glow: true })

const dry: readonly Prop[] = Object.entries(pieces)
  .filter(([id]) => !WET.includes(id))
  .flatMap(([id, ps]) => (id === 'lights' ? ps.map(lit) : ps))

// Her desk is the second one, toward the counter gap; the supervisor's is the clerk's desk, the card on its blotter.
const DESK = vec(-0.2, 2.0)
const DESK_TOP = 0.76
const BLOTTER = vec(-2.5, 3.0)

export const HER_DESK_SPOT: Interactable = { id: 'herDesk', x: DESK.x, z: DESK.z, r: 1.5, prompt: 'Clear out your desk' }

const LET_GO_SPAWN = vec(1.5, 1.5)
// Standing beside the east end of his desk, clear of the clerk's chair backrest (-2.5, 3.69).
export const SUPERVISOR_AT = vec(-1.8, 3.6)

export const letGo: Space = {
  id: 'letGo',
  act: 'Act 2: Freeze-up',
  place: 'landOffice',
  scenes: scenesAt('Act 2: Freeze-up', 'landOffice', 'carryHome'),
  name: 'The land office',
  interior: true,
  size: { w: 12, d: 10 },
  ground: '#6b5a42',
  // At the back of the room, clear of the south wall so the camera's arm has room, her desk ahead.
  spawn: LET_GO_SPAWN,
  spawnFacing: angleTo(LET_GO_SPAWN, DESK),
  props: [
    ...room,
    ...dry,
    // The window onto Second, dark by five.
    { box: { x: 3.4, z: -4.8, w: 1.6, d: 0.08 }, h: 1.2, y: 0.9, color: '#26303f' },
    // The box the typewriter ribbons came in, open on her desk; the card on the supervisor's blotter.
    { box: { x: DESK.x, z: DESK.z - 0.15, w: 0.4, d: 0.32 }, h: 0.24, y: DESK_TOP, color: '#8a7556' },
    { box: { x: BLOTTER.x + 0.12, z: BLOTTER.z, w: 0.09, d: 0.05 }, h: 0.005, y: DESK_TOP + 0.016, color: '#efe9da' },
  ],
  figures: [{ id: 'supervisor', at: SUPERVISOR_AT, facing: Math.PI / 2, coat: '#4c4a44', skin: '#dcb394', hair: '#8c867c', height: 1.74, activity: 'stand' }],
  spots: [HER_DESK_SPOT],
}

const transitionSpaces: Readonly<Record<TransitionSpace, Space>> = { letGo }

export const isTransitionSpace = (id: string): id is TransitionSpace => id in transitionSpaces
