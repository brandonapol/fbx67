import type { Game } from './prologue.ts'
import type { Figure, Space } from './levels.ts'
import { spaces, standAt } from './levels.ts'
import { groundY } from './campGround.ts'
import { heightAt } from './skiing.ts'
import { SKIP as FLIGHT_SKIP } from './flight.ts'
import { SKIP as CRASH_SKIP } from './engineOut.ts'
import { WHEEL, staged } from './roadsideStop.ts'
import type { Interactable, Vec } from './world.ts'
import { vec } from './world.ts'

// World-space elevation and screen anchoring for the interact prompt (#549). Pure: main.ts projects with this.

// Clear space at the bottom of the viewport so a prompt never sits on top of #help (bottom: 16px, ~18px tall).
export const PROMPT_BOTTOM_CLEAR = 56

// Default height above the floor for non-figure spots (doors, desks, crates, post box).
const OBJECT_OFFSET = 1.4

// Clearance above a figure's head so the prompt pill (translated -100% in Y) sits cleanly above them.
const HEAD_CLEAR = 0.1

// Seated head height as a share of standing height: matches cast.ts's sit / sitDrink posture.
const SEATED_SHARE = 0.72

const isSeated = (f: Figure): boolean => f.activity === 'sit' || f.activity === 'sitDrink'

// Ground or deck height under a world point in a space.
export const surfaceY = (space: Space, at: Vec): number =>
  space.id === 'camp' || space.id === 'owensCamp'
    ? groundY(at.x, at.z)
    : space.id === 'search'
      ? heightAt(at)
      : standAt(space, at)

// Non-spatial cinematic skips (flight, crash glide, roadside stop stage) anchor to the HUD rather than world space.
export const isFixedPrompt = (g: Game, target: Pick<Interactable, 'id'>): boolean =>
  target.id === FLIGHT_SKIP || target.id === CRASH_SKIP || (target.id === WHEEL.id && g.space === 'highway' && staged(g.story, g.stop))

// World Y to project the interact prompt at, or undefined when the prompt belongs at the fixed HUD anchor above #help.
export const promptHeight = (
  g: Game,
  target: Pick<Interactable, 'id' | 'x' | 'z'>,
  extraFigures: readonly Figure[] = [],
): number | undefined => {
  if (isFixedPrompt(g, target)) return undefined
  const space = spaces[g.space]
  const base = surfaceY(space, vec(target.x, target.z))
  const fig = space.figures.find((f) => f.id === target.id) ?? extraFigures.find((f) => f.id === target.id)
  if (!fig) return base + OBJECT_OFFSET
  return base + fig.height * (isSeated(fig) ? SEATED_SHARE : 1) + HEAD_CLEAR
}

// Clamps a projected prompt position inside the viewport and above #help, or returns the centered HUD anchor when none.
export const promptScreenPos = (
  at: Readonly<{ x: number; y: number }> | undefined,
  size: Readonly<{ w: number; h: number }>,
  viewport: Readonly<{ w: number; h: number }>,
  bottomClear = PROMPT_BOTTOM_CLEAR,
  fallbackBottom = bottomClear,
): Readonly<{ x: number; y: number }> => ({
  x: at ? Math.max(16 + size.w / 2, Math.min(viewport.w - 16 - size.w / 2, at.x)) : viewport.w / 2,
  y: at ? Math.max(16 + size.h, Math.min(viewport.h - bottomClear, at.y)) : viewport.h - fallbackBottom,
})
