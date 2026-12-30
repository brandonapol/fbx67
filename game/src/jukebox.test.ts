import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prologueThings } from '../../text-game/src/ambient/prologueThings.ts'
import type { SongKey } from './jukebox.ts'
import { DANCE, JUKEBOX_SPOT, jukeboxPanel, reaction, songs } from './jukebox.ts'
import type { Game } from './prologue.ts'
import { focus, interact, press, start, still, tick } from './prologue.ts'
import { talk, walk } from './drive.ts'
import { JUKEBOX } from './silverPan.ts'
import { cueOf } from './soundscape.ts'
import { targets, visit } from './talk.ts'
import { angleTo, distance } from './world.ts'

const DT = 1 / 60

const to = (g: Game, first: readonly (readonly [number, number])[] = []): Game => {
  const near = walk(g, [...first, [4.6, -2.2], [4.6, -1.4]])
  return tick(near, { ...still, view: angleTo(near.pos, JUKEBOX_SPOT) }, DT)
}
const inBar = press(start(), 'close')
const open = interact(to(inBar))
const pick = (key: SongKey): Game => press(open, `song:${key}`)

test('walking up to the jukebox and using it offers the five records', () => {
  assert.ok(distance(JUKEBOX_SPOT, JUKEBOX) < 0.1, 'the spot is at the cabinet')
  assert.equal(focus(to(inBar))?.id, 'jukebox')
  assert.equal(open.panel, jukeboxPanel)
  assert.deepEqual(open.panel?.buttons.map((b) => b.id), [...songs.map((s) => `song:${s.key}`), 'close'])
  assert.equal(focus(to(talk(inBar, 'texas'), [[0, 1.5], [0, -2.2]]))?.id, 'jukebox', 'after the talk with Wade too')
})

test('picking a record is what the audio layer plays, and the story is untouched', () => {
  assert.equal(cueOf(open).record, undefined, 'the house tune until he picks')
  songs.forEach((s) => {
    const g = pick(s.key)
    assert.equal(cueOf(g).record, s.style)
    assert.deepEqual(g.story, inBar.story)
    assert.deepEqual(g.path, inBar.path)
    const closed = press(g, 'close')
    assert.equal(closed.panel, undefined)
    assert.equal(cueOf(closed).record, s.style, 'it plays on after he steps back')
  })
  assert.equal(press(inBar, 'song:B7'), inBar, 'not from across the room')
})

test("every jukebox record in the story has a song, and picking it says the story's aside", () => {
  // The records are the jukebox's use asides; the coin return is the machine failing, not a record.
  const records = prologueThings.find((a) => a.id === 'jukebox')!.lines.use!.filter((b) => b.id !== 'coinReturn')
  assert.deepEqual(records.map((r) => r.id).sort(), songs.map((s) => s.bit).sort())
  records.forEach((r) => assert.equal(pick(songs.find((s) => s.bit === r.id)!.key).panel?.text, r.lines.at(-1)!.text))
})

test('the room groans at the polka and dances to the rest, for a while', () => {
  assert.equal(reaction(open), undefined)
  assert.equal(reaction(pick('C3')), 'groan')
  const fiddle = pick('A1')
  assert.equal(reaction(fiddle), 'dance')
  assert.equal(reaction({ ...fiddle, t: fiddle.t + DANCE + 1 }), undefined, 'the dancing stops')
})

test('the jukebox is one target for the small interactions, not two', () => {
  assert.equal(targets(visit(inBar)).filter((t) => t.id === 'jukebox').length, 1)
})
