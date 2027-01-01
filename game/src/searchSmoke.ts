import { nightSignal } from '../../text-game/src/logic.ts'
import type { State } from '../../text-game/src/types.ts'
import { WRECK, heightAt } from './skiing.ts'
import type { Vec } from './world.ts'
import { distance, vec } from './world.ts'

// What Wade follows to the wreck (docs/acts/act3-missions.md, section 3; issue #189): the smell of the fire first, then
// the thread of its smoke, then the wreck under it. The fire always burns, so the thread is there at the end on both
// routes whatever Lucy signalled. The black column off her rags stands over the spruce from where the team splits, and
// only when the story says she burned them (nightSignal). Pure data and rules: skiView.ts draws the plumes, prologue.ts
// asks what shows.

// This close to the wreck he smells the fire, and past here he can pick out its thread. Inside every band's fog
// (lighting.ts: the ice fog ends at 70 m), and short of the top of the slope on both routes.
export const SMELL = 60

export const smells = (p: Vec): boolean => distance(p, WRECK) <= SMELL

// Whether Lucy's rags are burning: the column over the trees.
export const signalled = (s: State): boolean => nightSignal(s) === 'smoke'

// A plume: straight up in the still cold, then sheared off east by the air over the trees, widening as it goes. `over`
// is whether it stands over the haze and is seen through it from anywhere on the search, as the column is.
export type Plume = Readonly<{
  mark: 'thread' | 'column'
  at: Vec
  tall: number
  foot: number
  head: number
  shear: number
  color: string
  opacity: number
  over: boolean
}>

export const THREAD: Plume = { mark: 'thread', at: vec(WRECK.x - 3, WRECK.z + 4), tall: 34, foot: 0.25, head: 1.6, shear: 7, color: '#34363c', opacity: 0.7, over: false }

export const COLUMN: Plume = { mark: 'column', at: vec(WRECK.x + 5, WRECK.z + 6), tall: 75, foot: 0.9, head: 6, shear: 16, color: '#121214', opacity: 0.85, over: true }

// How far the camera sees on the search in every band: past the column from the start of either route.
export const SIGHT = 260

export const plumes: readonly Plume[] = [THREAD, COLUMN]

// The plume's middle, its radius and how thick it is, a share `t` of the way up: densest at the foot, gone at the head.
export type Ring = Readonly<{ x: number; y: number; z: number; r: number; opacity: number }>

export const ringAt = (p: Plume, t: number): Ring => {
  const curl = p.head * 0.35 * t
  return {
    x: p.at.x + p.shear * t ** 2.5 + curl * Math.sin(t * 17),
    y: heightAt(p.at) + p.tall * t,
    z: p.at.z + curl * Math.cos(t * 13),
    r: (p.foot + (p.head - p.foot) * t) * (1 + 0.18 * Math.sin(t * 41)),
    opacity: p.opacity * Math.min(1, (1 - t) * 2),
  }
}
