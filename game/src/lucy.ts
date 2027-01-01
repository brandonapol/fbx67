import type { Body } from './cast.ts'

// Lucy as the player, when the story's pov(state) says so: her model and clip set, her eye height (the pivot the
// camera arm hangs from) and her footstep voice. She is shorter than Wade and moves lighter and quicker, the tread of
// someone who knows how to cross a room without being heard.
export const lucy: Body = { cast: 'lucy', eye: 1.6, tread: { pitch: 1.3, weight: 0.7 } }
