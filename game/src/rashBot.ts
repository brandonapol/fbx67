import type { Game } from './prologue.ts'
import { press, still, tick } from './prologue.ts'
import { nextPress } from './rashPlans.ts'

// A steady player for the rash plan lead-ins (burn and gunpoint) through the wired game (prologue.ts), for the
// headless runs (notesRatchet.ts and the tests): lets the one-handed staged beat play out, takes cover if the hazard
// sweeps, and walks forward until Lucy intercepts and sends the mission's notes. A game with no rash plan under way is
// returned as it is.
const DT = 1 / 30

export const rashOut = (g: Game, limit = 10000): Game => {
  let cur = g
  for (let k = 0; cur.rash && k < limit; k++) {
    const id = nextPress(cur.rash)
    cur = id ? press(cur, id) : tick(cur, still, DT)
  }
  return cur
}
