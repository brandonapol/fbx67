import type { Game } from './prologue.ts'

// Game ticks a drawn frame runs at `pace`: 0 suspends timed progression while still drawing frames (for multi-band
// captures in smoke runs), 1 is normal play, higher values speed up software-rendered runs when no panel or cutscene is open.
export const clampPace = (n: number): number => Math.max(0, Math.round(n))

export const stepAtPace = (g: Game, pace: number, step: (g: Game, first: boolean) => Game): Game => {
  const n = clampPace(pace)
  if (n === 0) return g
  let next = step(g, true)
  for (let k = n - 1; k > 0 && !next.panel && !next.cutscene; k--) next = step(next, false)
  return next
}
