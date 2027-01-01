import { REACH_AT, playing } from './brokenArm.ts'
import type { Game } from './prologue.ts'
import { focus, interact, press, skipActiveCutscene, still, tick } from './prologue.ts'
import type { ChoiceNote, ClueId } from './wreck.ts'
import { JAKE_SPOT, STAND_AT, WRECK_SPOTS, YELL_NOTE, allExamined, atFall, remaining } from './wreck.ts'
import type { Interactable, Vec } from './world.ts'
import { angleTo, distance, sub, vec } from './world.ts'

// Wade's morning at the wreck played by a steady player (wreck.ts), for the parity ratchet, the Act 3 smoke run and
// the mission's tests: through the fall's yell, round the engine to examine all three clues one-handed, then back to
// Jake to pick wakeJake or keepIt.

const DT = 1 / 30

// A clear corner south-west of the engine cowling so walking to or from the drain clears the nose.
const SW_CORNER = vec(-4.2, 0.95)
const SOUTH_CLEAR = vec(-1.2, 1.15)

export const walkTo = (g: Game, to: Vec): Game => {
  let cur = g
  for (let n = 0; distance(cur.pos, to) >= 0.15; n++) {
    if (n > 30 * 60) throw new Error(`stuck at ${cur.pos.x.toFixed(2)},${cur.pos.z.toFixed(2)} on the way to ${to.x},${to.z}`)
    cur = tick(cur, { dir: sub(to, cur.pos), hold: false, limit: distance(to, cur.pos) }, DT)
    if (cur.panel) return cur
  }
  return cur
}

const along = (g: Game, way: readonly Vec[]): Game => way.reduce((cur, p) => (cur.panel ? cur : walkTo(cur, p)), g)

const turnTo = (g: Game, i: Interactable): Game => tick(g, { ...still, view: angleTo(g.pos, i) }, DT)

export const spotFor = (id: ClueId | 'jake'): Interactable => WRECK_SPOTS.find((s) => s.id === id)!

// The next target for a steady player at a3_wreck: the next unexamined clue, then Jake once all three are done.
export const nextWreckSpot = (g: Game): ClueId | 'jake' | undefined => {
  if (g.space !== 'wreck' || !g.wreck) return undefined
  const left = remaining(g.wreck)
  return left.length > 0 ? left[0] : allExamined(g.wreck) ? 'jake' : undefined
}

// Clear waypoints from `from` to a clue or Jake, skirting the engine nose when moving to or from the sump drain.
export const wayToWreck = (from: Vec, to: ClueId | 'jake'): readonly Vec[] => {
  const fromDrain = from.x < -3.5 && from.z < 0.3
  const leave = fromDrain ? [SW_CORNER] : []
  if (to === 'sumpDrain') return [...leave, SW_CORNER, STAND_AT.sumpDrain]
  if (to === 'jake') return [...leave, ...(from.x < -1.4 ? [SOUTH_CLEAR] : []), STAND_AT.jake]
  return [...leave, STAND_AT[to]]
}

export const lookAtClue = (g: Game, clue: ClueId): Game => {
  const walked = along(g, wayToWreck(g.pos, clue))
  const at = turnTo(walked, spotFor(clue))
  if (focus(at)?.id !== clue) throw new Error(`cannot focus ${clue} from ${at.pos.x.toFixed(2)},${at.pos.z.toFixed(2)}`)
  const looked = interact(at)
  return looked.cutscene ? skipActiveCutscene(looked) : press(looked, 'close')
}

// Play the whole wreck mission from a3_arm (or a3_wreck) through the fall, splint, all three clues and the choice at Jake.
export const wreckOut = (g: Game, choice: ChoiceNote, order: readonly ClueId[] = ['fuelCap', 'sumpBowl', 'sumpDrain']): Game => {
  let cur = g
  if (atFall(cur.story)) {
    if (!cur.panel && !cur.cutscene) {
      cur = walkTo(cur, REACH_AT)
      cur = interact(cur)
      if (playing(cur.arm)) cur = interact(cur)
    }
    cur = cur.cutscene ? skipActiveCutscene(cur) : press(cur, `note:${YELL_NOTE}`)
  }
  if (playing(cur.arm)) cur = interact(cur)
  for (const clue of order) cur = lookAtClue(cur, clue)
  const atJake = turnTo(along(cur, wayToWreck(cur.pos, 'jake')), JAKE_SPOT)
  if (focus(atJake)?.id !== JAKE_SPOT.id) throw new Error(`cannot focus jake from ${atJake.pos.x.toFixed(2)},${atJake.pos.z.toFixed(2)}`)
  const asked = interact(atJake)
  const ready = asked.cutscene ? skipActiveCutscene(asked) : asked
  return press(ready, `note:${choice}`)
}
