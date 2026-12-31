import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults } from './input.ts'
import type { Game } from './prologue.ts'
import { press, still, tick } from './prologue.ts'
import { FIGHT_KEYS, FIGHT_PAD, fightHelp, intent, restart } from './fightControls.ts'
import { checkpoint, restart as fromShove, restartsBrawl } from './barfight.ts'
import { DT, listen } from './barfightBot.ts'
import { PAD_BACK, PAD_START } from './frontEnd.ts'
import { startFrom } from './start.ts'

const b = defaults.bindings
const none = new Set<string>()
const pad = (buttons: readonly number[], axes: readonly number[] = [0, 0, 0, 0]) => ({
  id: 'Xbox Wireless Controller',
  axes,
  buttons: Array.from({ length: 16 }, (_, i) => buttons.includes(i)),
})

test('keyboard: walking is the game\'s bindings, up the screen is north; a verb fires on the frame its key goes down', () => {
  const i = intent(b, new Set(['KeyW', 'ShiftLeft', 'KeyF']), new Set(['KeyF']), undefined, [])
  assert.deepEqual(i.move, { x: 0, z: -1 })
  assert.ok(i.run && i.shove && !i.grab && !i.use)
  assert.ok(!intent(b, new Set(['KeyF']), none, undefined, []).shove)
  assert.ok(intent(b, none, new Set(['KeyE']), undefined, []).grab)
  assert.ok(intent(b, none, new Set(['KeyR']), undefined, []).use)
})

test('gamepad: the left stick walks, X shoves, A grabs, B uses, RB runs, each on the press only', () => {
  const i = intent(b, none, none, pad([FIGHT_PAD.shove, FIGHT_PAD.run], [1, 0, 0, 0]), [])
  assert.ok(i.move.x > 0.9 && i.shove && i.run)
  const held = pad([FIGHT_PAD.shove])
  assert.ok(!intent(b, none, none, held, held.buttons).shove)
  assert.ok(intent(b, none, none, pad([FIGHT_PAD.grab]), []).grab)
  assert.ok(intent(b, none, none, pad([FIGHT_PAD.use]), []).use)
})

test('restart: Backspace or the pad\'s Back button', () => {
  assert.ok(restart(new Set(['Backspace']), undefined, []))
  assert.ok(restart(none, pad([FIGHT_PAD.restart]), []))
  assert.ok(!restart(none, pad([]), []))
})

test('the help names the keys or the buttons for the device in hand', () => {
  assert.match(fightHelp('keyboard', b), /F shove, E grab/)
  assert.match(fightHelp('xbox', b), /X shove, A grab/)
  assert.match(fightHelp('playstation', b), /□ shove, ✕ grab/)
})

// #540: the help has always said Bksp restarts, and nothing in the game listened for it.
test('mid-brawl, Backspace or the pad\'s Back button takes the game back to the shove', () => {
  const opening = listen(startFrom(`#path=${Array.from({ length: 19 }, () => 1).join(',')}`, ''))
  const begun = press(opening, 'fight:gotUp')
  const shove = checkpoint<Game>(undefined, opening, begun)
  const g = Array.from({ length: Math.round(4 / DT) }).reduce<Game>((x) => tick(x, still, DT), begun)
  assert.ok(g.brawl && g.brawl.fight.t > 3.9)
  const back = new Set(['Backspace'])
  assert.ok(restartsBrawl(g, shove, false, back, undefined, []))
  assert.ok(restartsBrawl(g, shove, false, none, pad([FIGHT_PAD.restart]), []))
  assert.deepEqual(fromShove(g, shove), opening)
  const held = pad([FIGHT_PAD.restart])
  assert.ok(!restartsBrawl(g, shove, false, none, held, held.buttons), 'once per press')
  assert.ok(!restartsBrawl(g, shove, true, back, undefined, []), 'not under the settings or a panel')
  assert.ok(!restartsBrawl(opening, shove, false, back, undefined, []), 'not at the prompt, with no fight on')
  assert.ok(!restartsBrawl(g, undefined, false, back, undefined, []), 'not with nothing to go back to')
  assert.ok(!restartsBrawl(g, shove, false, new Set(['KeyF']), undefined, []))
})

test('the pad restarts on Back, so Start still pauses the fight, and the help names the button', () => {
  assert.equal(FIGHT_PAD.restart, PAD_BACK)
  assert.notEqual(FIGHT_PAD.restart, PAD_START)
  assert.deepEqual(FIGHT_KEYS.restart, ['Backspace'])
  assert.match(fightHelp('keyboard', b), /Bksp restarts/)
  assert.match(fightHelp('xbox', b), /View restarts/)
  assert.match(fightHelp('playstation', b), /Create restarts/)
})
