import type { State } from '../../../text-game/src/types.ts'
import { replay } from '../../../text-game/src/engine.ts'

// The story's state one choice back on the path, or none: the scene the player has just left.
const memo = new WeakMap<readonly number[], State | undefined>()

export const before = (path: readonly number[]): State | undefined => {
  if (memo.has(path)) return memo.get(path)
  const prior = (() => {
    try {
      return replay(path).at(-2)
    } catch {
      return undefined
    }
  })()
  memo.set(path, prior)
  return prior
}
